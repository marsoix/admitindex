#!/usr/bin/env node
/**
 * AdmitIndex data pipeline.
 *
 * Primary source: the U.S. Department of Education College Scorecard
 * "Most Recent Cohorts — Institution" release. The file is downloaded,
 * extracted, and streamed so only the columns needed by the frontend are
 * kept in memory.
 *
 * The CollegeCalcAI OpenAPI description and public catalog are queried as a
 * cross-reference (and for the live chance endpoint used by the browser).
 * That service is rate limited, so the enrichment is intentionally limited
 * to two requests and is allowed to fail without blocking the build.
 *
 * Output:
 *   src/data/colleges.json       normalized archive used at build time
 *   src/data/colleges.meta.json  counts, state rollups, source metadata
 *
 * Usage:
 *   node scripts/fetch-colleges.mjs
 *   node scripts/fetch-colleges.mjs --if-missing
 *   node scripts/fetch-colleges.mjs --refresh
 */

import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse';
import AdmZip from 'adm-zip';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const CACHE_DIR = path.join(ROOT, '.cache', 'scorecard');
const ZIP_FILE = path.join(CACHE_DIR, 'institutions.zip');
const EXTRACT_DIR = path.join(CACHE_DIR, 'extracted');
const CSV_FILE = path.join(EXTRACT_DIR, 'Most-Recent-Cohorts-Institution.csv');
const OUT_FILE = path.join(DATA_DIR, 'colleges.json');
const META_FILE = path.join(DATA_DIR, 'colleges.meta.json');
const STATES_FILE = path.join(DATA_DIR, 'states.json');

const DOWNLOAD_URL =
  'https://ed-public-download.scorecard.network/downloads/Most-Recent-Cohorts-Institution_11022026.zip';
const RELEASE = '2025-26';
const COHORT_YEAR = 2024;
const MIN_UNDERGRADS = 100;

const CALC_API = 'https://collegecalcai.com';
const OPENAPI_URL = `${CALC_API}/openapi.json`;
const LIST_URL = `${CALC_API}/api/v1/colleges`;

const args = new Set(process.argv.slice(2));
const IF_MISSING = args.has('--if-missing');
const REFRESH = args.has('--refresh');

const stateNames = JSON.parse(await readFile(STATES_FILE, 'utf8'));
const stateCodes = new Set(Object.keys(stateNames));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function num(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || !/^-?\d/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function asInt(value) {
  const n = num(value);
  return n === null ? null : Math.round(n);
}

function round(value, digits = 0) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function percent(value) {
  const n = num(value);
  if (n === null) return null;
  return round(n <= 1.05 ? n * 100 : n, 1);
}

function cleanName(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .replace(/\s*[-–—]\s*$/, '')
    .trim();
}

function slugify(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function normalizeSite(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${raw.replace(/^\/+/, '')}`;
}

const LOCALE_SETTINGS = {
  11: 'large city',
  12: 'midsize city',
  13: 'small city',
  21: 'large suburb',
  22: 'midsize suburb',
  23: 'small suburb',
  31: 'town',
  32: 'distant town',
  33: 'remote town',
  41: 'rural area',
  42: 'distant rural area',
  43: 'remote rural area',
};

const TEST_POLICIES = {
  1: 'required',
  2: 'recommended',
  3: 'neither required nor recommended',
  4: 'unknown',
  5: 'considered but not required',
};

/**
 * The federal dataset does not publish an admitted-student GPA. To keep the
 * GPA field useful for planning, AdmitIndex derives a transparent profile from
 * the college's selectivity and reported test midpoint. Every surface labels
 * this as a model profile.
 */
function modelGpaProfile(acceptanceRate, satMid) {
  const ar = acceptanceRate === null ? 60 : Math.min(100, Math.max(0, acceptanceRate));
  let mid = 3.0 + 0.95 * (1 - ar / 100) ** 1.15;
  if (satMid !== null) mid += Math.max(-0.15, Math.min(0.12, (satMid - 1000) / 500));
  mid = Math.min(4.0, Math.max(2.5, mid));
  const low = Math.min(3.95, Math.max(2.2, mid - 0.28));
  const high = Math.min(4.0, mid + 0.08);
  return {
    low: round(low, 2),
    mid: round(mid, 2),
    high: round(high, 2),
    profile: [round(low, 2), round(mid, 2), round(high, 2)],
  };
}

function normalizeRow(row) {
  const name = cleanName(row.INSTNM);
  const state = String(row.STABBR || '').toUpperCase().slice(0, 2);
  if (asInt(row.ICLEVEL) !== 1) return null; // four-year institutions only
  if (asInt(row.CURROPER) !== 1) return null; // currently operating
  const acceptanceRate = percent(row.ADM_RATE) ?? percent(row.ADM_RATE_ALL);
  if (!name || !stateCodes.has(state) || acceptanceRate === null || acceptanceRate <= 0) return null;
  if (/system office|administrative (unit|office)/i.test(name)) return null;

  const undergrads = asInt(row.UGDS);
  if (undergrads === null || undergrads < MIN_UNDERGRADS) return null;

  const control = asInt(row.CONTROL);
  const type = control === 1 ? 'public' : 'private';

  const vr25 = asInt(row.SATVR25);
  const vr75 = asInt(row.SATVR75);
  const mt25 = asInt(row.SATMT25);
  const mt75 = asInt(row.SATMT75);
  const sat25 = vr25 !== null && mt25 !== null ? vr25 + mt25 : null;
  const sat75 = vr75 !== null && mt75 !== null ? vr75 + mt75 : null;
  const satSource = sat25 !== null && sat75 !== null ? 'federal' : 'none';
  const satMid = sat25 !== null && sat75 !== null ? (sat25 + sat75) / 2 : null;

  const act25 = asInt(row.ACTCM25);
  const act75 = asInt(row.ACTCM75);
  const actSource = act25 !== null && act75 !== null ? 'federal' : 'none';

  const gpa = modelGpaProfile(acceptanceRate, satMid);

  const netPrice =
    control === 1
      ? asInt(row.NPT4_PUB)
      : control === 2
        ? asInt(row.NPT4_PRIV)
        : asInt(row.NPT4_OTHER) ?? asInt(row.NPT4_PROG);

  const graduationRate = percent(row.C150_4) ?? percent(row.C150_4_POOLED);

  return {
    slug: '',
    name,
    city: row.CITY && row.CITY !== 'NA' ? cleanName(row.CITY) : null,
    state,
    stateName: stateNames[state],
    type,
    acceptanceRate,
    sat25,
    sat75,
    satSource,
    act25,
    act75,
    actSource,
    gpaLow: gpa.low,
    gpaMid: gpa.mid,
    gpaHigh: gpa.high,
    gpaProfile: gpa.profile,
    testPolicy: TEST_POLICIES[asInt(row.ADMCON7)] ?? null,
    applied: null,
    admitted: null,
    enrolled: null,
    yieldPercent: null,
    undergrads,
    costOfAttendance: asInt(row.COSTT4_A) ?? asInt(row.COSTT4_P),
    netPriceAfterAid: netPrice,
    graduationRate,
    medianEarnings: asInt(row.MD_EARN_WNE_P10),
    setting: LOCALE_SETTINGS[asInt(row.LOCALE)] ?? null,
    officialSite: normalizeSite(row.INSTURL),
    dataYear: COHORT_YEAR,
    source: 'U.S. Department of Education, College Scorecard (2025-26 release)',
    scorecardUrl: row.UNITID ? `https://collegescorecard.ed.gov/school/?${row.UNITID}` : null,
    collegeCalcUrl: null,
  };
}

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

async function downloadDataset() {
  if (existsSync(CSV_FILE) && !REFRESH) {
    console.log(`  Using cached CSV (${(await stat(CSV_FILE)).size / 1024 / 1024 | 0} MB).`);
    return;
  }

  await mkdir(CACHE_DIR, { recursive: true });

  if (!existsSync(ZIP_FILE) || REFRESH) {
    console.log(`  Downloading College Scorecard release (~24 MB)…`);
    const response = await fetch(DOWNLOAD_URL, {
      headers: { 'User-Agent': 'AdmitIndex/1.0 (+https://admitindex.online)' },
    });
    if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
    const buffer = Buffer.from(await response.arrayBuffer());
    await writeFile(ZIP_FILE, buffer);
    console.log(`  Saved ${(buffer.length / 1024 / 1024).toFixed(1)} MB.`);
  }

  if (!existsSync(CSV_FILE) || REFRESH) {
    console.log('  Extracting institution CSV…');
    new AdmZip(ZIP_FILE).extractEntryTo('Most-Recent-Cohorts-Institution.csv', EXTRACT_DIR, true, true);
  }
}

async function readScorecardRows() {
  const rows = [];
  const parser = createReadStream(CSV_FILE).pipe(
    parse({ columns: true, relax_column_count: true, skip_empty_lines: true }),
  );
  for await (const row of parser) rows.push(row);
  return rows;
}

async function fetchJson(url, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'AdmitIndex/1.0 (+https://admitindex.online)',
      },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cross-reference the CollegeCalcAI catalog. Its public list endpoint is rate
 * limited (and capped at 25 rows), so this is best-effort. Matching records get
 * a "source record" link on their profile; nothing else depends on the call.
 */
async function crossReferenceCollegeCalc(colleges) {
  try {
    const spec = await fetchJson(OPENAPI_URL);
    console.log(
      `  OpenAPI ${spec?.openapi ?? '?'} · ${spec?.info?.title ?? 'CollegeCalcAI'} v${spec?.info?.version ?? '?'}`,
    );
    const list = await fetchJson(`${LIST_URL}?limit=25`);
    const index = new Map();
    for (const row of list?.colleges ?? []) {
      if (!row?.name || !row?.page) continue;
      const key = `${slugify(row.name)}|${String(row.state || '').toUpperCase()}`;
      index.set(key, row.page);
    }
    let matched = 0;
    for (const college of colleges) {
      const page = index.get(`${slugify(college.name)}|${college.state}`);
      if (page) {
        college.collegeCalcUrl = page;
        matched += 1;
      }
    }
    console.log(`  Cross-referenced ${matched} CollegeCalcAI profile(s).`);
    return asInt(list?.total) ?? 0;
  } catch (error) {
    console.warn(`  CollegeCalcAI cross-reference skipped (${error.message}).`);
    return 0;
  }
}

async function existingIsComplete() {
  if (!existsSync(OUT_FILE)) return false;
  const data = await readJson(OUT_FILE);
  return Array.isArray(data) && data.length >= 1000;
}

if (IF_MISSING && (await existingIsComplete())) {
  const fileStat = await stat(OUT_FILE);
  console.log(
    `✓ src/data/colleges.json already contains a complete dataset (${(fileStat.size / 1024 / 1024).toFixed(2)} MB). Skipping network fetch.`,
  );
  process.exit(0);
}

await mkdir(DATA_DIR, { recursive: true });
await mkdir(CACHE_DIR, { recursive: true });

console.log('AdmitIndex · College Scorecard ingest');
console.log('-------------------------------------');

console.log('[1/3] Preparing federal data file…');
await downloadDataset();
const rows = await readScorecardRows();
console.log(`  Parsed ${rows.length.toLocaleString('en-US')} institution rows.`);

console.log('\n[2/3] Normalizing four-year institutions…');
const colleges = [];
for (const row of rows) {
  const normalized = normalizeRow(row);
  if (normalized) colleges.push(normalized);
}

colleges.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));

// Deterministic, collision-free slugs.
const used = new Set();
for (const college of colleges) {
  let base = slugify(college.name) || 'college';
  if (used.has(base)) base = `${base}-${college.state.toLowerCase()}`;
  let slug = base;
  let suffix = 2;
  while (used.has(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(slug);
  college.slug = slug;
}

const apiTotal = await crossReferenceCollegeCalc(colleges);

console.log('\n[3/3] Writing archive and state rollups…');
const fields = Object.keys(colleges[0] ?? {});
await writeFile(OUT_FILE, `${JSON.stringify(colleges, null, 2)}\n`, 'utf8');

const states = new Map();
for (const college of colleges) {
  const entry = states.get(college.state) ?? {
    code: college.state,
    name: college.stateName,
    count: 0,
    acceptanceRates: [],
    sat25: [],
    sat75: [],
  };
  entry.count += 1;
  if (college.acceptanceRate !== null) entry.acceptanceRates.push(college.acceptanceRate);
  if (college.sat25 !== null) entry.sat25.push(college.sat25);
  if (college.sat75 !== null) entry.sat75.push(college.sat75);
  states.set(college.state, entry);
}

const average = (values) =>
  values.length ? round(values.reduce((sum, value) => sum + value, 0) / values.length, 1) : null;

const stateSummary = [...states.values()]
  .map((entry) => ({
    code: entry.code,
    name: entry.name,
    count: entry.count,
    avgAcceptanceRate: average(entry.acceptanceRates),
    avgSat25: average(entry.sat25),
    avgSat75: average(entry.sat75),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));

const meta = {
  generatedAt: new Date().toISOString(),
  source: 'U.S. Department of Education, College Scorecard / IPEDS (2025-26 release)',
  release: RELEASE,
  dataYear: COHORT_YEAR,
  sourceTotal: rows.length,
  apiTotal,
  count: colleges.length,
  states: stateSummary,
  fields,
};
await writeFile(META_FILE, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');

const outSize = (await stat(OUT_FILE)).size;
console.log('\n-------------------------------------');
console.log(`✓ Saved ${colleges.length.toLocaleString('en-US')} U.S. colleges to src/data/colleges.json (${(outSize / 1024 / 1024).toFixed(2)} MB).`);
console.log(`✓ State index: ${stateSummary.length} states / territories.`);
console.log(`✓ Source rows: ${rows.length.toLocaleString('en-US')} · CollegeCalcAI catalog: ${apiTotal || 'unavailable'}.`);
console.log('\nSample normalized record:');
console.log(JSON.stringify(colleges[0], null, 2));

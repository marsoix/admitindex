#!/usr/bin/env node
/**
 * Builds the small, lazy-loaded dataset used by the browser-side calculator
 * and college explorer. The full 1.5 MB archive stays at build time; this
 * public file contains only the fields needed for instant filtering.
 */
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SOURCE = path.join(ROOT, 'src', 'data', 'colleges.json');
const OUT_DIR = path.join(ROOT, 'public', 'data');
const OUT = path.join(OUT_DIR, 'colleges-index.json');

const colleges = JSON.parse(await readFile(SOURCE, 'utf8'));

const index = colleges.map((college) => ({
  slug: college.slug,
  name: college.name,
  city: college.city,
  state: college.state,
  stateName: college.stateName,
  type: college.type,
  acceptanceRate: college.acceptanceRate,
  sat25: college.sat25,
  sat75: college.sat75,
  satSource: college.satSource,
  act25: college.act25,
  act75: college.act75,
  gpaMid: college.gpaMid,
  gpaLow: college.gpaLow,
  gpaHigh: college.gpaHigh,
  costOfAttendance: college.costOfAttendance,
  netPriceAfterAid: college.netPriceAfterAid,
  undergrads: college.undergrads,
  graduationRate: college.graduationRate,
  medianEarnings: college.medianEarnings,
  setting: college.setting,
  testPolicy: college.testPolicy,
}));

await mkdir(OUT_DIR, { recursive: true });
await writeFile(OUT, JSON.stringify(index), 'utf8');
const size = (await stat(OUT)).size;
console.log(`✓ public/data/colleges-index.json · ${index.length} colleges · ${(size / 1024).toFixed(0)} KB raw`);

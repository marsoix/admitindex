import { createReadStream } from 'node:fs';
import { parse } from 'csv-parse';

const FILE = '.cache/scorecard/extracted/Most-Recent-Cohorts-Institution.csv';
const states = new Set(['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','PR','GU','VI','AS','MP']);

const num = (v) => (typeof v === 'string' && /^-?\d/.test(v) ? Number(v) : null);
const tally = { total: 0 };
const bump = (key) => { tally[key] = (tally[key] || 0) + 1; };
const preddeg = new Map();
const levels = new Map();
const controls = new Map();
let examples = [];

const parser = createReadStream(FILE).pipe(parse({ columns: true, relax_column_count: true, skip_empty_lines: true }));
for await (const row of parser) {
  tally.total += 1;
  const level = row.ICLEVEL;
  levels.set(level, (levels.get(level) || 0) + 1);
  if (level !== '1') continue;
  bump('level1');
  if (row.CURROPER !== '1') continue;
  bump('operating');
  if (!states.has(row.STABBR)) continue;
  bump('state');
  preddeg.set(row.PREDDEG, (preddeg.get(row.PREDDEG) || 0) + 1);
  controls.set(row.CONTROL, (controls.get(row.CONTROL) || 0) + 1);
  const ug = num(row.UGDS);
  if (!ug || ug < 1) continue;
  bump('ug1');
  if (ug >= 100) bump('ug100');
  if (ug >= 300) bump('ug300');
  if (row.ADM_RATE_ALL || row.ADM_RATE) bump('hasAdmRaw');
  if (num(row.ADM_RATE_ALL) !== null || num(row.ADM_RATE) !== null) bump('hasAdm');
  if ((num(row.ADM_RATE_ALL) !== null || num(row.ADM_RATE) !== null) && ug >= 100) {
    bump('finalCandidate');
    if (examples.length < 5) examples.push({ name: row.INSTNM, state: row.STABBR, ug, ar: row.ADM_RATE_ALL || row.ADM_RATE, pred: row.PREDDEG, level, locale: row.LOCALE, admcon7: row.ADMCON7 });
  }
}
console.log(tally);
console.log('levels', [...levels.entries()]);
console.log('preddeg', [...preddeg.entries()]);
console.log('control', [...controls.entries()]);
console.log(examples);

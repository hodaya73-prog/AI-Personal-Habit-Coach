#!/usr/bin/env node
/**
 * Mutation check: do the tests and evals actually notice when the rules break?
 *
 * Each mutation re-introduces a realistic bug (the kind the teacher's feedback was about)
 * into a temporary COPY of src/habit-core.js. The suite is "good" only if it fails for every one.
 * The real source is never modified.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');

const MUTATIONS = [
  { id: 'M1', bug: 'oldest check-in wins instead of the latest', from: 'e.sortKey > cur.sortKey ||', to: 'e.sortKey < cur.sortKey ||' },
  { id: 'M2', bug: 'week window includes the run day (off-by-one)', from: '-(dayOfWeek(runDate) + 1)', to: '-dayOfWeek(runDate)' },
  { id: 'M3', bug: 'missing days counted as zeros in the sleep average', from: 'avgSleep: round1(mean(inWeek.map((e) => e.sleep))),', to: 'avgSleep: round1(inWeek.reduce((s, e) => s + e.sleep, 0) / 7),' },
  { id: 'M4', bug: 'no 04:00 rollover for after-midnight check-ins', from: 'DAY_ROLLOVER_HOUR: 4', to: 'DAY_ROLLOVER_HOUR: 0' },
  { id: 'M5', bug: 'out-of-range values are accepted', from: 'if (n < lo || n > hi) {', to: 'if (false) {' },
  { id: 'M6', bug: 'trends are claimed from a single logged day', from: 'MIN_DAYS_FOR_TRENDS: 4', to: 'MIN_DAYS_FOR_TRENDS: 1' },
  { id: 'M7', bug: 'sleep goal jumps far above the current average', from: 'ceilHalf(s.avgSleep + 0.25)', to: 'ceilHalf(s.avgSleep + 2)' },
  { id: 'M8', bug: 'bad rows are not rejected before de-duplication', from: "if (Number.isNaN(n)) {", to: 'if (false) {' },
  { id: 'M9', bug: 'a mood of 0 is accepted although the scale starts at 1', from: 'mood: [1, 5]', to: 'mood: [0, 5]' },
  { id: 'M11', bug: 'the report labels a missing day as measured', from: "status: measured.has(date) ? 'measured' : 'missing'", to: "status: 'measured'" },
  { id: 'M10', bug: 'goal ties break in the wrong order', from: 'g.gap > b.gap + 1e-9 ? g : b', to: 'g.gap >= b.gap ? g : b' },
];

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const f of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, f.name);
    const d = path.join(dest, f.name);
    if (f.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

const original = fs.readFileSync(path.join(ROOT, 'src', 'habit-core.js'), 'utf8');
const rows = [];
let survived = 0;

for (const m of MUTATIONS) {
  if (!original.includes(m.from)) {
    rows.push({ ...m, status: 'SKIPPED (pattern not found)' });
    survived++;
    continue;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'habit-mut-'));
  for (const dir of ['src', 'evals', 'tests']) copyDir(path.join(ROOT, dir), path.join(tmp, dir));
  fs.writeFileSync(path.join(tmp, 'src', 'habit-core.js'), original.replace(m.from, m.to));

  const tests = spawnSync(process.execPath, ['--test', ...fs.readdirSync(path.join(tmp, 'tests')).filter((f) => f.endsWith('.test.js')).map((f) => path.join('tests', f))], { cwd: tmp, encoding: 'utf8' });
  const evals = spawnSync(process.execPath, ['evals/run-evals.js', '--quiet'], { cwd: tmp, encoding: 'utf8' });
  const killedBy = [tests.status !== 0 ? 'tests' : null, evals.status !== 0 ? 'evals' : null].filter(Boolean);
  rows.push({ ...m, status: killedBy.length ? `caught by ${killedBy.join(' + ')}` : 'SURVIVED' });
  if (!killedBy.length) survived++;
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('Mutation check (each line re-introduces one realistic bug):\n');
for (const r of rows) console.log(`${r.id.padEnd(4)} ${r.status.padEnd(26)} ${r.bug}`);
const caught = rows.length - survived;
console.log(`\n${caught}/${rows.length} injected bugs were caught`);

fs.mkdirSync(path.join(ROOT, 'evals', 'results'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'evals', 'results', 'mutation.json'), JSON.stringify({ total: rows.length, caught, rows }, null, 2) + '\n');
process.exit(survived === 0 ? 0 : 1);

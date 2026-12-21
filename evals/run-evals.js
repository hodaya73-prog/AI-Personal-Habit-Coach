#!/usr/bin/env node
/**
 * Local evals — no network, no paid services, no live automation.
 *
 *   node evals/run-evals.js            run everything, write evals/results/latest.json
 *   node evals/run-evals.js --quiet    only the summary
 *
 * Suites:
 *   window      the reporting week is the right Sunday–Saturday window
 *   gaps        missing days are named and never filled with zeros
 *   duplicates  the latest check-in of a day wins; bad rows never win
 *   numbers     averages, totals and week-over-week changes match hand-computed values
 *   goal        the single weekly goal is the one expected, with exact wording
 *   quality     every reference recommendation passes the quality gate
 *   controls    deliberately bad recommendations FAIL the gate (the gate can fail)
 *   hebrew      the gate also accepts well-formed Hebrew answers
 *   blueprint   the Make blueprint v2 carries the week / de-duplication contract
 *   privacy     the public export contains no personal identifiers
 */
'use strict';
const fs = require('fs');
const path = require('path');
const Core = require('../src/habit-core.js');
const { lint } = require('../src/rec-lint.js');
const cases = require('./cases.js');
const { negatives, hebrewPositives } = require('./controls.js');

const ROOT = path.join(__dirname, '..');
const results = [];
const record = (suite, id, ok, detail) => results.push({ suite, id, ok: !!ok, detail: detail || '' });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const show = (x) => JSON.stringify(x);

const analyses = new Map();
for (const c of cases) analyses.set(c.id, Core.analyzeWeek(c.rows, c.runDate));
const ctxOf = (id) => {
  const a = analyses.get(id);
  return { summary: a.summary, change: a.change };
};

for (const c of cases) {
  const a = analyses.get(c.id);
  const e = c.expect;
  const s = a.summary;

  record('window', c.id, s.week.start === e.start && s.week.end === e.end && s.week.end < c.runDate,
    `expected ${e.start}..${e.end}, got ${s.week.start}..${s.week.end}`);

  record('gaps', c.id, s.daysLogged === e.daysLogged && same(s.missingDates, e.missing) && s.sufficientData === e.sufficient,
    `days ${s.daysLogged}/${e.daysLogged}, missing ${show(s.missingDates)}, sufficient ${s.sufficientData}`);

  const wantStatus = Core.datesBetween(e.start, e.end).map((d) => (e.missing.includes(d) ? 'missing' : 'measured'));
  record('gaps', c.id + ':day-labels', same(a.dayStatus.days.map((x) => x.status), wantStatus) && a.dayStatus.measured === e.daysLogged,
    a.dayStatus.line);

  const dupOk = a.diagnostics.duplicatesCollapsed === e.duplicatesCollapsed
    && (e.collapsedDates === undefined || same(a.diagnostics.collapsedDates, e.collapsedDates))
    && a.diagnostics.rejected.length === e.rejected
    && (e.outsideWindow === undefined || a.diagnostics.outsideWindow === e.outsideWindow);
  record('duplicates', c.id, dupOk,
    `collapsed ${a.diagnostics.duplicatesCollapsed} ${show(a.diagnostics.collapsedDates)}, rejected ${a.diagnostics.rejected.length}, outside ${a.diagnostics.outsideWindow}`);

  const numOk = s.avgSleep === e.avgSleep && s.avgWater === e.avgWater && s.avgMood === e.avgMood
    && s.sportTotal === e.sportTotal && s.sportActiveDays === e.sportActiveDays
    && (e.change === undefined || same(a.change, e.change));
  record('numbers', c.id, numOk,
    `sleep ${s.avgSleep}, water ${s.avgWater}, mood ${s.avgMood}, sport ${s.sportTotal}/${s.sportActiveDays}${e.change ? `, change ${show(a.change)}` : ''}`);

  const g = a.insight.goal;
  const patOk = e.pattern === undefined || (() => {
    const p = Core.moodPattern(s.days);
    return p && p.id === e.pattern.id && p.nA === e.pattern.nA && p.nB === e.pattern.nB && p.meanA === e.pattern.meanA && p.meanB === e.pattern.meanB;
  })();
  record('goal', c.id, g.metric === e.goalMetric && g.goal === e.goal && patOk, `${g.metric}: ${g.goal}`);

  const q = lint(a.insight.text, { summary: s, change: a.change });
  record('quality', c.id, q.pass, q.pass ? 'all checks pass' : `failed: ${q.failed.join(', ')}`);
}

for (const n of negatives) {
  const r = lint(n.text, ctxOf(n.ctx));
  const caught = n.mustFail.every((id) => r.failed.includes(id));
  record('controls', n.id, caught && !r.pass, caught ? `correctly rejected (${n.mustFail.join(', ')})` : `expected ${n.mustFail.join(', ')} to fail; failed: ${r.failed.join(', ') || 'nothing'}`);
}

for (const h of hebrewPositives) {
  const r = lint(h.text, ctxOf(h.ctx));
  record('hebrew', h.id, r.pass, r.pass ? 'all checks pass' : `failed: ${r.checks.filter((c) => !c.ok).map((c) => `${c.id} (${c.detail})`).join('; ')}`);
}

// Optional suites run only when the artifact exists (they are added by later build steps).
for (const name of ['blueprint', 'privacy', 'demo']) {
  const file = path.join(__dirname, `suite-${name}.js`);
  if (fs.existsSync(file)) require(file)({ record, ROOT });
}

// ---- Report ---------------------------------------------------------------
const quiet = process.argv.includes('--quiet');
const suites = [...new Set(results.map((r) => r.suite))];
const total = results.length;
const passed = results.filter((r) => r.ok).length;

if (!quiet) {
  for (const r of results.filter((x) => !x.ok || process.argv.includes('--verbose'))) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.suite.padEnd(10)} ${r.id}  ${r.detail}`);
  }
}
console.log('\nSuite        pass/total');
for (const s of suites) {
  const rs = results.filter((r) => r.suite === s);
  console.log(`${s.padEnd(12)} ${rs.filter((r) => r.ok).length}/${rs.length}`);
}
console.log(`\n${passed}/${total} evals passed`);

fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
fs.writeFileSync(
  path.join(__dirname, 'results', 'latest.json'),
  JSON.stringify({ total, passed, suites: suites.map((s) => ({ suite: s, total: results.filter((r) => r.suite === s).length, passed: results.filter((r) => r.suite === s && r.ok).length })), results }, null, 2) + '\n'
);
process.exit(passed === total ? 0 : 1);

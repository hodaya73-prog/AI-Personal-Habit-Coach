#!/usr/bin/env node
/**
 * Runs unit tests, evals and the mutation check, then writes docs/TEST-REPORT.md and docs/test-summary.json.
 * Exit code is non-zero if anything fails. Everything is local; no network, no paid service.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const node = (args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });

const testFiles = fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => f.endsWith('.test.js')).map((f) => path.join('tests', f));
const t = node(['--test', ...testFiles]);
const num = (name) => Number((t.stdout.match(new RegExp(`ℹ ${name} (\\d+)`)) || [])[1] || 0);
const unit = { total: num('tests'), pass: num('pass'), fail: num('fail') };

const e = node(['evals/run-evals.js', '--quiet']);
const evals = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals', 'results', 'latest.json'), 'utf8'));
const m = node(['scripts/mutation-check.js']);
const mut = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals', 'results', 'mutation.json'), 'utf8'));

const ok = t.status === 0 && e.status === 0 && m.status === 0;
const today = new Date().toISOString().slice(0, 10);
const nodeVersion = process.version;

const suiteNote = {
  window: 'the reporting week is the last complete Sunday–Saturday week; the run day is never included',
  gaps: 'missing days are named, "n of 7" is reported, nothing is filled with zeros',
  duplicates: 'the latest check-in of a day wins; bad rows are rejected first; out-of-window rows are ignored',
  numbers: 'averages, totals and week-over-week changes equal hand-computed values',
  goal: 'exactly one measurable goal, with the expected wording',
  quality: 'every reference recommendation passes the quality gate',
  controls: 'deliberately bad recommendations FAIL the gate (the gate can fail)',
  hebrew: 'the gate accepts well-formed Hebrew answers',
  blueprint: 'Make blueprint v2 carries the week, de-duplication, coverage and prompt rules',
  privacy: 'no personal identifiers, ids or keys in anything public',
  demo: 'the interactive demo runs the same core, makes no network calls and carries the credit',
};

const lines = [];
lines.push('# Test report', '');
lines.push(`Generated ${today} on Node ${nodeVersion}. All data is fictional. Nothing was sent to a network, no paid service was used, no Make scenario was run or activated.`, '');
lines.push(`**Result: ${ok ? 'PASS' : 'FAIL'}**`, '');
lines.push('| Layer | Passed | Total |', '|---|---:|---:|');
lines.push(`| Unit tests (\`npm test\`) | ${unit.pass} | ${unit.total} |`);
lines.push(`| Evals (\`npm run eval\`) | ${evals.passed} | ${evals.total} |`);
lines.push(`| Mutation check (\`npm run mutation\`) — injected bugs caught | ${mut.caught} | ${mut.total} |`, '');
lines.push('## Evals by suite', '', '| Suite | Passed | What it proves |', '|---|---:|---|');
for (const s of evals.suites) lines.push(`| ${s.suite} | ${s.passed}/${s.total} | ${suiteNote[s.suite] || ''} |`);
lines.push('', '## Fictional scenarios', '');
const cases = require('../evals/cases.js');
lines.push('| Case | What it checks |', '|---|---|');
for (const c of cases) lines.push(`| ${c.id} | ${c.about} |`);
lines.push('', '## Mutation check', '', 'Each line re-introduces one realistic bug into a temporary copy of the core. The suite is only trustworthy if it fails every time.', '');
lines.push('| # | Injected bug | Result |', '|---|---|---|');
for (const r of mut.rows) lines.push(`| ${r.id} | ${r.bug} | ${r.status} |`);
lines.push('', '## What this report does NOT cover', '');
lines.push('- **Live Make behaviour.** The Make blueprint v2 is checked against a contract (structure, references, rules in the prompt, placeholders). It has not been imported into Make, validated by Make, or run; the live scenario is untouched and inactive.');
lines.push('- **The AI model\'s actual wording.** Answers of the Make AI step are not generated offline. The quality gate (`src/rec-lint.js`) is what a captured answer must pass; the reference coach in `src/habit-core.js` shows the intended output.');
lines.push('- **The sheet\'s date format.** Make parses column A as `DD/MM/YYYY HH:mm:ss` (Hebrew locale). A sheet in another locale needs the format in module 3 adjusted.');
lines.push('- **Empty weeks in Make.** If no row passes the week filter, the Make scenario sends nothing (the reference core would report "0 of 7").');
lines.push('- **Real users.** There are none: every row in every test is invented.');
fs.writeFileSync(path.join(ROOT, 'docs', 'TEST-REPORT.md'), lines.join('\n') + '\n');
fs.writeFileSync(path.join(ROOT, 'docs', 'test-summary.json'), JSON.stringify({ date: today, node: nodeVersion, pass: ok, unit, evals: { total: evals.total, passed: evals.passed }, mutation: { total: mut.total, caught: mut.caught } }, null, 2) + '\n');
console.log(`${ok ? 'PASS' : 'FAIL'}: unit ${unit.pass}/${unit.total}, evals ${evals.passed}/${evals.total}, mutation ${mut.caught}/${mut.total}`);
process.exit(ok ? 0 : 1);

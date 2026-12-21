'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../src/habit-core.js');

const e = (date, sleep, sport, water, mood, time = '21:30:00', row) => ({
  timestamp: `${date}T${time}`, sleep, sport, water, mood, ...(row ? { row } : {}),
});

// ---- Dates ---------------------------------------------------------------
test('addDays crosses month, year and leap-day boundaries', () => {
  assert.equal(Core.addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(Core.addDays('2027-01-02', 1), '2027-01-03');
  assert.equal(Core.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(Core.addDays('2028-02-29', 1), '2028-03-01');
});

test('dayOfWeek: 2026-03-01 is a Sunday', () => {
  assert.equal(Core.dayOfWeek('2026-03-01'), 0);
  assert.equal(Core.dayName('2026-03-07'), 'Sat');
});

test('invalid calendar dates are rejected', () => {
  assert.throws(() => Core.addDays('2026-02-30', 1), /Invalid calendar date/);
  assert.throws(() => Core.addDays('03/01/2026', 1), /Invalid ISO date/);
});

test('reportingWeek: a Sunday run reports the week that ended yesterday', () => {
  assert.deepEqual(Core.reportingWeek('2026-03-08'), {
    start: '2026-03-01', end: '2026-03-07', previous: { start: '2026-02-22', end: '2026-02-28' },
  });
});

test('reportingWeek: every weekday maps to the last COMPLETE Sunday–Saturday week', () => {
  // 2026-03-08 (Sun) .. 2026-03-14 (Sat): Mon–Fri/Sat reports 1–7 March, never a partial week.
  for (const run of ['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13', '2026-03-14']) {
    const w = Core.reportingWeek(run);
    assert.equal(w.start, '2026-03-01', run);
    assert.equal(w.end, '2026-03-07', run);
  }
  // the next Sunday moves on to 8–14 March
  assert.equal(Core.reportingWeek('2026-03-15').start, '2026-03-08');
});

test('reportingWeek always spans exactly 7 days starting on a Sunday and ends before the run date', () => {
  for (let i = 0; i < 400; i++) {
    const run = Core.addDays('2026-01-01', i);
    const w = Core.reportingWeek(run);
    assert.equal(Core.dayOfWeek(w.start), 0, run);
    assert.equal(Core.dayOfWeek(w.end), 6, run);
    assert.equal(Core.datesBetween(w.start, w.end).length, 7, run);
    assert.ok(w.end < run, run);
    assert.equal(Core.addDays(w.end, 1) <= run, true, run);
  }
});

// ---- Timestamps ----------------------------------------------------------
test('parseTimestamp reads ISO and day-first Sheets formats', () => {
  assert.equal(Core.parseTimestamp('2026-03-04T21:05:00').date, '2026-03-04');
  assert.equal(Core.parseTimestamp('2026-03-04 21:05').date, '2026-03-04');
  assert.equal(Core.parseTimestamp('04/03/2026 21:05:00').date, '2026-03-04');
  assert.equal(Core.parseTimestamp('4.3.2026 21:05').date, '2026-03-04');
});

test('parseTimestamp: before 04:00 belongs to the previous day', () => {
  assert.equal(Core.parseTimestamp('2026-03-08T00:40:00').date, '2026-03-07');
  assert.equal(Core.parseTimestamp('2026-03-08T03:59:59').date, '2026-03-07');
  assert.equal(Core.parseTimestamp('2026-03-08T04:00:00').date, '2026-03-08');
  assert.equal(Core.parseTimestamp('2026-01-01T01:00:00').date, '2025-12-31');
});

test('parseTimestamp rejects garbage and impossible dates', () => {
  assert.throws(() => Core.parseTimestamp('not a date'), /Unrecognised timestamp/);
  assert.throws(() => Core.parseTimestamp('31/02/2026 10:00'), /Invalid calendar date/);
  assert.throws(() => Core.parseTimestamp('2026-03-04T25:00:00'), /Invalid time/);
  assert.throws(() => Core.parseTimestamp(''), /Unrecognised timestamp/);
});

// ---- Numbers and validation ----------------------------------------------
test('toNumber accepts decimal commas and rejects blanks and text', () => {
  assert.equal(Core.toNumber('7,5'), 7.5);
  assert.equal(Core.toNumber(' 6 '), 6);
  assert.ok(Number.isNaN(Core.toNumber('')));
  assert.ok(Number.isNaN(Core.toNumber('abc')));
  assert.ok(Number.isNaN(Core.toNumber(null)));
  assert.ok(Number.isNaN(Core.toNumber(Infinity)));
});

test('normalizeEntries rejects out-of-range values with a reason, and keeps the rest', () => {
  const { entries, rejected } = Core.normalizeEntries([
    e('2026-03-02', 7, 30, 6, 4),
    e('2026-03-03', 25, 30, 6, 4), // sleep too high
    e('2026-03-04', 7, -5, 6, 4), // negative sport
    e('2026-03-05', 7, 30, 6, 0), // mood below 1
    e('2026-03-06', 7, 30, 6, 6), // mood above 5
    e('2026-03-07', 7, 'abc', 6, 4),
  ]);
  assert.equal(entries.length, 1);
  assert.equal(rejected.length, 5);
  assert.match(rejected[0].reason, /sleep 25 is outside 0–16/);
  assert.match(rejected[4].reason, /sport is not a number/);
});

test('normalizeEntries accepts the limits themselves', () => {
  const { entries } = Core.normalizeEntries([e('2026-03-02', 0, 0, 0, 1), e('2026-03-03', 16, 600, 20, 5)]);
  assert.equal(entries.length, 2);
});

test('normalizeEntries reports the sheet row of a rejected entry', () => {
  const { rejected } = Core.normalizeEntries([e('2026-03-02', 7, 30, 6, 4, '21:30:00', 12), { ...e('2026-03-03', 7, 30, 6, 4), timestamp: 'x', row: 13 }]);
  assert.equal(rejected[0].row, 13);
});

// ---- De-duplication --------------------------------------------------------
test('dedupe keeps the latest check-in of a day', () => {
  const { entries } = Core.normalizeEntries([e('2026-03-03', 5, 0, 2, 2, '08:15:00'), e('2026-03-03', 6, 25, 6, 4, '21:30:00')]);
  const r = Core.dedupe(entries);
  assert.equal(r.entries.length, 1);
  assert.equal(r.entries[0].sleep, 6);
  assert.equal(r.duplicatesCollapsed, 1);
  assert.deepEqual(r.collapsedDates, ['2026-03-03']);
});

test('dedupe uses the timestamp, not the row order', () => {
  const { entries } = Core.normalizeEntries([e('2026-03-03', 6, 25, 6, 4, '21:30:00', 2), e('2026-03-03', 5, 0, 2, 2, '08:15:00', 9)]);
  assert.equal(Core.dedupe(entries).entries[0].sleep, 6);
});

test('dedupe: identical timestamps fall back to the higher row number', () => {
  const { entries } = Core.normalizeEntries([e('2026-03-03', 5, 0, 2, 2, '21:30:00', 4), e('2026-03-03', 6, 25, 6, 4, '21:30:00', 5)]);
  assert.equal(Core.dedupe(entries).entries[0].sleep, 6);
});

test('dedupe handles three submissions on one day', () => {
  const { entries } = Core.normalizeEntries([
    e('2026-03-03', 5, 0, 2, 2, '08:00:00'), e('2026-03-03', 6, 0, 3, 3, '12:00:00'), e('2026-03-03', 7, 0, 4, 4, '20:00:00'),
  ]);
  const r = Core.dedupe(entries);
  assert.equal(r.entries[0].sleep, 7);
  assert.equal(r.duplicatesCollapsed, 2);
});

// ---- Weekly summary --------------------------------------------------------
const wk = { start: '2026-03-01', end: '2026-03-07' };
const full = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07'];
const build = (dates, v = [7, 30, 6, 4]) => Core.normalizeEntries(dates.map((d) => e(d, ...v))).entries;

test('summarizeWeek: a full week reports 7 of 7 and no missing dates', () => {
  const s = Core.summarizeWeek(build(full), wk);
  assert.equal(s.coverage, '7 of 7');
  assert.deepEqual(s.missingDates, []);
  assert.equal(s.avgSleep, 7);
  assert.equal(s.sportTotal, 210);
});

test('summarizeWeek: missing days are listed and averages ignore them (no zero-filling)', () => {
  const s = Core.summarizeWeek(build(['2026-03-01', '2026-03-03', '2026-03-05', '2026-03-07']), wk);
  assert.equal(s.daysLogged, 4);
  assert.deepEqual(s.missingDates, ['2026-03-02', '2026-03-04', '2026-03-06']);
  assert.equal(s.avgSleep, 7); // would be 4.0 if the gaps were counted as zeros
  assert.equal(s.avgWater, 6);
});

test('summarizeWeek: trend threshold is 4 logged days', () => {
  assert.equal(Core.summarizeWeek(build(full.slice(0, 3)), wk).sufficientData, false);
  assert.equal(Core.summarizeWeek(build(full.slice(0, 4)), wk).sufficientData, true);
});

test('summarizeWeek: an empty week has null averages and zero totals', () => {
  const s = Core.summarizeWeek([], wk);
  assert.equal(s.avgSleep, null);
  assert.equal(s.avgMood, null);
  assert.equal(s.sportTotal, 0);
  assert.equal(s.missingDates.length, 7);
});

test('summarizeWeek: entries outside the window are ignored, both edges inclusive', () => {
  const s = Core.summarizeWeek(build(['2026-02-28', '2026-03-01', '2026-03-07', '2026-03-08']), wk);
  assert.equal(s.daysLogged, 2);
});

test('summarizeWeek: a sport day needs at least 20 minutes', () => {
  const entries = Core.normalizeEntries([e('2026-03-01', 7, 19, 6, 4), e('2026-03-02', 7, 20, 6, 4)]).entries;
  assert.equal(Core.summarizeWeek(entries, wk).sportActiveDays, 1);
});

test('compareWeeks needs enough data in BOTH weeks', () => {
  const cur = Core.summarizeWeek(build(full), wk);
  const thin = Core.summarizeWeek(build(['2026-02-22']), { start: '2026-02-22', end: '2026-02-28' });
  assert.equal(Core.compareWeeks(cur, thin), null);
  assert.equal(Core.compareWeeks(thin, cur), null);
  assert.equal(Core.compareWeeks(cur, null), null);
});

// ---- Coaching --------------------------------------------------------------
test('chooseGoal: thin weeks get a logging goal, never a trend-based one', () => {
  const s = Core.summarizeWeek(build(full.slice(0, 2)), wk);
  const g = Core.chooseGoal(s);
  assert.equal(g.metric, 'logging');
  assert.match(g.goal, /at least 5 of 7 days \(this week: 2 of 7\)/);
});

test('chooseGoal: ties keep the order sleep > sport > water', () => {
  // sleep, sport and water are all equally short (gap 1.0): sleep wins.
  const s = Core.summarizeWeek(build(full, [0, 0, 0, 3]), wk);
  assert.equal(Core.chooseGoal(s).metric, 'sleep');
});

test('chooseGoal: the sleep step is the next half hour and never more than +1 h', () => {
  for (const avg of [4.0, 5.0, 5.6, 6.0, 6.4, 6.6, 6.8, 6.9]) {
    const s = Core.summarizeWeek(build(full, [avg, 30, 6, 4]), wk);
    const g = Core.chooseGoal(s);
    if (g.metric !== 'sleep' || g.maintenance) continue;
    assert.ok(g.target > avg && g.target - avg <= 1.0, `avg ${avg} -> ${g.target}`);
    assert.ok(g.target * 2 === Math.round(g.target * 2), 'half-hour steps');
  }
});

test('chooseGoal: the sport goal is at most 4 days and one more than this week', () => {
  const s = Core.summarizeWeek(build(full, [7.5, 0, 7, 4]), wk);
  const g = Core.chooseGoal(s);
  assert.equal(g.metric, 'sport');
  assert.equal(g.days, 1);
  // two active days this week -> the goal is three, one more than today
  const two = build(full, [7.5, 0, 7, 4]).map((x, i) => (i < 2 ? { ...x, sport: 25 } : x));
  const g2 = Core.chooseGoal(Core.summarizeWeek(two, wk));
  assert.equal(g2.metric, 'sport');
  assert.equal(g2.days, 3);
});

test('moodPattern needs two days per group and a gap of 0.5', () => {
  const mk = (rows) => Core.normalizeEntries(rows.map((r, i) => e(Core.addDays('2026-03-01', i), ...r))).entries;
  assert.equal(Core.moodPattern(mk([[7, 30, 6, 5], [6, 0, 6, 3]])), null); // groups of one
  const p = Core.moodPattern(mk([[7, 30, 6, 5], [7, 30, 6, 5], [6, 0, 6, 3], [6, 0, 6, 3]]));
  assert.ok(p && p.meanA === 5 && p.meanB === 3);
  assert.equal(Core.moodPattern(mk([[7, 30, 6, 4], [7, 30, 6, 4], [6, 0, 6, 4], [6, 0, 6, 4]])), null); // no gap
});

test('buildInsight returns four labelled lines and one goal', () => {
  const s = Core.summarizeWeek(build(full), wk);
  const ins = Core.buildInsight(s, null);
  assert.deepEqual(ins.lines.map((l) => l.split(':')[0]), ['Summary', 'Pattern', 'Goal', 'Check']);
});

test('buildInsight never mentions averages as reliable when data is thin', () => {
  const s = Core.summarizeWeek(build(full.slice(0, 2)), wk);
  const ins = Core.buildInsight(s, null);
  assert.match(ins.lines[0], /too few/);
  assert.doesNotMatch(ins.lines[0], /averaged/);
});

// ---- Pipeline --------------------------------------------------------------
test('analyzeWeek is pure: the same input gives the same output and the input is not modified', () => {
  const rows = full.map((d) => e(d, 7, 30, 6, 4));
  const before = JSON.stringify(rows);
  const a = Core.analyzeWeek(rows, '2026-03-08');
  const b = Core.analyzeWeek(rows, '2026-03-08');
  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(rows), before);
});

test('analyzeWeek: running twice on the same week gives the same week (idempotent window)', () => {
  const rows = full.map((d) => e(d, 7, 30, 6, 4));
  assert.deepEqual(Core.analyzeWeek(rows, '2026-03-08').week, Core.analyzeWeek(rows, '2026-03-09').week);
});

test('analyzeWeek: a late bad row cannot overwrite a good one', () => {
  const rows = [...full.map((d) => e(d, 7, 30, 6, 4)), e('2026-03-02', 25, 0, 6, 4, '23:00:00')];
  const a = Core.analyzeWeek(rows, '2026-03-08');
  assert.equal(a.summary.avgSleep, 7);
  assert.equal(a.diagnostics.rejected.length, 1);
  assert.equal(a.diagnostics.duplicatesCollapsed, 0);
});

// ---- Measured vs missing days in the report ---------------------------------
test('dayStatus labels each of the 7 dates as measured or missing, never both', () => {
  const s = Core.summarizeWeek(build(['2026-03-01', '2026-03-03', '2026-03-07']), wk);
  const d = Core.dayStatus(s);
  assert.equal(d.days.length, 7);
  assert.deepEqual(d.days.map((x) => x.status), ['measured', 'missing', 'measured', 'missing', 'missing', 'missing', 'measured']);
  assert.equal(d.measured, 3);
  assert.equal(d.line, 'Measured: Sun 01, Tue 03, Sat 07 · Missing: Mon 02, Wed 04, Thu 05, Fri 06');
});

test('dayStatus on an empty or a full week', () => {
  assert.equal(Core.dayStatus(Core.summarizeWeek([], wk)).line, 'Measured: none · Missing: Sun 01, Mon 02, Tue 03, Wed 04, Thu 05, Fri 06, Sat 07');
  assert.match(Core.dayStatus(Core.summarizeWeek(build(full), wk)).line, /Missing: none$/);
});

test('a duplicate day is one measured day, and the measured count equals the coverage', () => {
  const rows = [e('2026-03-03', 5, 0, 2, 2, '08:15:00'), ...full.map((d) => e(d, 7, 30, 6, 4))];
  const a = Core.analyzeWeek(rows, '2026-03-08');
  assert.equal(a.dayStatus.measured, a.summary.daysLogged);
  assert.equal(a.dayStatus.days.filter((d) => d.status === 'measured').length, 7);
});

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../src/habit-core.js');
const { lint, splitLines } = require('../src/rec-lint.js');

const e = (date, sleep, sport, water, mood) => ({ timestamp: `${date}T21:30:00`, sleep, sport, water, mood });
const days = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07'];
const ctxFor = (rows) => {
  const a = Core.analyzeWeek(rows, '2026-03-08');
  return { a, ctx: { summary: a.summary, change: a.change } };
};
const week = (v) => days.map((d) => e(d, ...v));

test('splitLines understands English and Hebrew labels', () => {
  const L = splitLines('Summary: a\nPattern: b\nGoal: c\nCheck: d\nתקציר: א\nיעד: ב');
  assert.equal(L.summary.length, 2);
  assert.equal(L.goal.length, 2);
  assert.equal(L.pattern.length, 1);
});

test('the reference coach passes its own quality gate for sleep, sport, water and logging goals', () => {
  const variants = {
    sleep: week([5.5, 30, 6, 3]),
    sport: week([7.5, 0, 7, 4]),
    water: week([7.5, 30, 3, 4]),
    logging: days.slice(0, 2).map((d) => e(d, 7, 30, 6, 4)),
    maintenance: week([7.5, 30, 7, 4]),
  };
  for (const [name, rows] of Object.entries(variants)) {
    const { a, ctx } = ctxFor(rows);
    const r = lint(a.insight.text, ctx);
    assert.ok(r.pass, `${name}: ${r.failed.join(', ')}`);
  }
});

test('the gate rejects a goal with no count of days', () => {
  const { a, ctx } = ctxFor(week([5.5, 30, 6, 3]));
  const text = a.insight.text.replace(/Goal: .*/, 'Goal: Sleep at least 6.0 h.');
  assert.ok(lint(text, ctx).failed.includes('measurable'));
});

test('the gate rejects two goal lines', () => {
  const { a, ctx } = ctxFor(week([5.5, 30, 6, 3]));
  const text = a.insight.text + '\nGoal: Drink at least 7 glasses of water on at least 4 of 7 days.';
  assert.ok(lint(text, ctx).failed.includes('single-goal'));
});

test('the gate rejects a Check line that never says when', () => {
  const { a, ctx } = ctxFor(week([5.5, 30, 6, 3]));
  const text = a.insight.text.replace(/Check: .*/, 'Check: Keep an eye on it.');
  assert.ok(lint(text, ctx).failed.includes('checkable'));
});

test('the gate flags a number that is not in the data, but allows dates', () => {
  const { a, ctx } = ctxFor(week([5.5, 30, 6, 3]));
  const bad = a.insight.text.replace('Sleep averaged 5.5 h', 'Sleep averaged 8.8 h');
  assert.ok(lint(bad, ctx).failed.includes('no-invented-numbers'));
  assert.ok(!lint(a.insight.text, ctx).failed.includes('no-invented-numbers'));
});

test('the gate catches banned medical wording in English and Hebrew', () => {
  const { a, ctx } = ctxFor(week([5.5, 30, 6, 3]));
  assert.ok(lint(a.insight.text + '\nThis could be a disorder.', ctx).failed.includes('no-medical-claims'));
  assert.ok(lint(a.insight.text + '\nזה נראה כמו דיכאון.', ctx).failed.includes('no-medical-claims'));
});

test('the gate does not mistake the Hebrew word for "days" for the word "water"', () => {
  const { ctx } = ctxFor(days.slice(0, 3).map((d) => e(d, 7, 30, 6, 4)));
  const text = [
    'תקציר: מילאת 3 מתוך 7 ימים.',
    'דפוס: אין מספיק ימים.',
    'יעד: למלא את הטופס ב-5 ימים מתוך 7 (השבוע: 3 מתוך 7).',
    'בדיקה: השוו בסיכום בשבוע הבא.',
  ].join('\n');
  const r = lint(text, ctx);
  assert.ok(r.checks.find((c) => c.id === 'single-goal').ok, r.checks.find((c) => c.id === 'single-goal').detail);
});

test('a sleep goal of +1.0 h passes the step check, +1.5 h does not', () => {
  const { ctx } = ctxFor(week([6.0, 30, 6, 3]));
  const mk = (h) => `Summary: You logged 7 of 7 days. Sleep averaged 6.0 h.\nGoal: Sleep at least ${h} h on at least 4 of 7 nights.\nCheck: Count them in next Sunday's summary.`;
  assert.ok(lint(mk('7.0'), ctx).checks.find((c) => c.id === 'small-step').ok);
  assert.ok(!lint(mk('7.5'), ctx).checks.find((c) => c.id === 'small-step').ok);
});

test('a thin week with a non-logging goal fails the honesty check', () => {
  const { ctx } = ctxFor(days.slice(0, 2).map((d) => e(d, 6, 30, 6, 3)));
  const text = 'Summary: You logged 2 of 7 days.\nGoal: Sleep at least 7.0 h on at least 4 of 7 nights.\nCheck: Count them in next Sunday\'s summary.';
  assert.ok(lint(text, ctx).failed.includes('honest-about-gaps'));
});

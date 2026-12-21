/**
 * Fictional test weeks. Every row is invented; nothing here comes from a real person.
 *
 * The expected values were worked out by hand from the rows below (not produced
 * by the code under test), so a regression cannot "agree with itself".
 *
 * Reference calendar: 2026-03-01 is a Sunday. A Sunday run on 2026-03-08 reports
 * Sun 2026-03-01 .. Sat 2026-03-07.
 */
'use strict';

const row = (ts, sleep, sport, water, mood) => ({ timestamp: ts, sleep, sport, water, mood });
const at = (date, [sleep, sport, water, mood], time = '21:30:00') => row(`${date}T${time}`, sleep, sport, water, mood);

// Week 2026-03-01 .. 2026-03-07  [sleep h, sport min, water glasses, mood 1-5]
const W = {
  '2026-03-01': [7.0, 30, 6, 4],
  '2026-03-02': [6.5, 0, 5, 3],
  '2026-03-03': [6.0, 25, 6, 4],
  '2026-03-04': [7.5, 0, 7, 4],
  '2026-03-05': [6.5, 40, 5, 5],
  '2026-03-06': [8.0, 0, 8, 5],
  '2026-03-07': [7.0, 20, 6, 4],
};
const week = (skip = []) => Object.entries(W).filter(([d]) => !skip.includes(d)).map(([d, v]) => at(d, v));

// Previous week 2026-02-22 .. 2026-02-28
const P = {
  '2026-02-22': [6.0, 0, 4, 3],
  '2026-02-23': [6.5, 20, 5, 3],
  '2026-02-24': [6.0, 0, 4, 2],
  '2026-02-25': [7.0, 0, 5, 4],
  '2026-02-26': [6.0, 25, 5, 3],
  '2026-02-27': [7.5, 0, 6, 4],
  '2026-02-28': [6.5, 30, 5, 4],
};
const prevWeek = () => Object.entries(P).map(([d, v]) => at(d, v));

const FULL = { avgSleep: 6.9, avgWater: 6.1, avgMood: 4.1, sportTotal: 115, sportActiveDays: 4 };
const FULL_GOAL = 'Keep sleep at 7.0 h or more on at least 5 of 7 nights (this week: 4 of 7; average 6.9 h).';

const CASES = [
  {
    id: 'C01-full-week',
    about: 'Seven clean days: everything is counted, nothing is missing.',
    runDate: '2026-03-08',
    rows: week(),
    expect: { start: '2026-03-01', end: '2026-03-07', daysLogged: 7, missing: [], sufficient: true, ...FULL, duplicatesCollapsed: 0, rejected: 0, goalMetric: 'sleep', goal: FULL_GOAL },
  },
  {
    id: 'C02-one-missing-day',
    about: 'Wednesday was not logged. Averages use the six logged days; the gap is named; nothing is filled with zeros.',
    runDate: '2026-03-08',
    rows: week(['2026-03-04']),
    expect: {
      start: '2026-03-01', end: '2026-03-07', daysLogged: 6, missing: ['2026-03-04'], sufficient: true,
      avgSleep: 6.8, avgWater: 6.0, avgMood: 4.2, sportTotal: 115, sportActiveDays: 4, duplicatesCollapsed: 0, rejected: 0,
      goalMetric: 'sleep', goal: 'Keep sleep at 7.0 h or more on at least 5 of 7 nights (this week: 3 of 7; average 6.8 h).',
    },
  },
  {
    id: 'C03-four-days-boundaries',
    about: 'Only Sunday, Tuesday, Thursday and Saturday: the first and last day of the window both count, and four days is enough for trends.',
    runDate: '2026-03-08',
    rows: week(['2026-03-02', '2026-03-04', '2026-03-06']),
    expect: {
      start: '2026-03-01', end: '2026-03-07', daysLogged: 4, missing: ['2026-03-02', '2026-03-04', '2026-03-06'], sufficient: true,
      avgSleep: 6.6, avgWater: 5.8, avgMood: 4.3, sportTotal: 115, sportActiveDays: 4, duplicatesCollapsed: 0, rejected: 0,
      goalMetric: 'sleep', goal: 'Sleep at least 7.0 h on at least 4 of 7 nights (this week: 2 of 7; average 6.6 h).',
    },
  },
  {
    id: 'C04-too-few-days',
    about: 'Three logged days: no trend claims, the goal is about logging.',
    runDate: '2026-03-08',
    rows: [at('2026-03-02', W['2026-03-02']), at('2026-03-05', W['2026-03-05']), at('2026-03-07', W['2026-03-07'])],
    expect: {
      start: '2026-03-01', end: '2026-03-07', daysLogged: 3, missing: ['2026-03-01', '2026-03-03', '2026-03-04', '2026-03-06'], sufficient: false,
      avgSleep: 6.7, avgWater: 5.3, avgMood: 4.0, sportTotal: 60, sportActiveDays: 2, duplicatesCollapsed: 0, rejected: 0,
      goalMetric: 'logging', goal: 'Log your check-in on at least 5 of 7 days (this week: 3 of 7).',
    },
  },
  {
    id: 'C05-empty-week',
    about: 'Nothing logged all week: say so, do not invent averages.',
    runDate: '2026-03-08',
    rows: [],
    expect: {
      start: '2026-03-01', end: '2026-03-07', daysLogged: 0,
      missing: ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07'], sufficient: false,
      avgSleep: null, avgWater: null, avgMood: null, sportTotal: 0, sportActiveDays: 0, duplicatesCollapsed: 0, rejected: 0,
      goalMetric: 'logging', goal: 'Log your check-in on at least 5 of 7 days (this week: 0 of 7).',
    },
  },
  {
    id: 'C06-duplicates-same-day',
    about: 'Tuesday and Saturday were submitted twice. The later submission of each day is the correction and wins.',
    runDate: '2026-03-08',
    rows: [
      at('2026-03-03', [5.0, 0, 2, 2], '08:15:00'),
      ...week(),
      at('2026-03-07', [9.0, 90, 9, 5], '12:00:00'),
    ],
    expect: { start: '2026-03-01', end: '2026-03-07', daysLogged: 7, missing: [], sufficient: true, ...FULL, duplicatesCollapsed: 2, collapsedDates: ['2026-03-03', '2026-03-07'], rejected: 0, goalMetric: 'sleep', goal: FULL_GOAL },
  },
  {
    id: 'C07-duplicates-out-of-order',
    about: 'The correction sits ABOVE the draft in the sheet (rows are not in time order). The timestamp decides, not the row position.',
    runDate: '2026-03-08',
    rows: [
      ...week(),
      // appended later in the sheet but earlier in time:
      at('2026-03-03', [5.0, 0, 2, 2], '08:15:00'),
      at('2026-03-06', [4.0, 0, 1, 1], '07:00:00'),
    ],
    expect: { start: '2026-03-01', end: '2026-03-07', daysLogged: 7, missing: [], sufficient: true, ...FULL, duplicatesCollapsed: 2, collapsedDates: ['2026-03-03', '2026-03-06'], rejected: 0, goalMetric: 'sleep', goal: FULL_GOAL },
  },
  {
    id: 'C08-after-midnight',
    about: 'A check-in at 00:40 on Sunday belongs to Saturday; one at 01:10 on 1 March belongs to the previous week.',
    runDate: '2026-03-08',
    rows: [
      row('2026-03-01T01:10:00', 6.5, 30, 5, 4),
      ...week(['2026-03-07']),
      row('2026-03-08T00:40:00', 7.0, 20, 6, 4),
    ],
    expect: { start: '2026-03-01', end: '2026-03-07', daysLogged: 7, missing: [], sufficient: true, ...FULL, duplicatesCollapsed: 0, rejected: 0, outsideWindow: 1, goalMetric: 'sleep', goal: FULL_GOAL },
  },
  {
    id: 'C09-other-weeks-ignored',
    about: 'Last week and the run day itself are outside the window. Last week is used only for the week-over-week comparison.',
    runDate: '2026-03-08',
    rows: [...prevWeek(), ...week(), at('2026-03-08', [6.0, 0, 3, 3], '20:00:00')],
    expect: {
      start: '2026-03-01', end: '2026-03-07', daysLogged: 7, missing: [], sufficient: true, ...FULL, duplicatesCollapsed: 0, rejected: 0, outsideWindow: 8,
      goalMetric: 'sleep', goal: FULL_GOAL,
      change: { sleep: 0.4, water: 1.2, mood: 0.8, sportPerLoggedDay: 5.7 },
    },
  },
  {
    id: 'C10-bad-rows-rejected',
    about: 'A sleep value of 25, text in a number field and a broken timestamp are rejected BEFORE de-duplication, so a bad late row cannot overwrite a good one. "7,5" with a decimal comma is accepted.',
    runDate: '2026-03-08',
    rows: [
      ...week(['2026-03-04']),
      row('2026-03-04T21:30:00', '7,5', 0, 7, 4),
      row('2026-03-02T22:00:00', 25, 0, 5, 3),
      row('2026-03-05T22:00:00', 6.5, 'abc', 5, 5),
      row('not a date', 7, 0, 6, 4),
    ],
    expect: { start: '2026-03-01', end: '2026-03-07', daysLogged: 7, missing: [], sufficient: true, ...FULL, duplicatesCollapsed: 0, rejected: 3, goalMetric: 'sleep', goal: FULL_GOAL },
  },
  {
    id: 'C11-run-on-wednesday',
    about: 'A manual run on Wednesday 11 March still reports the last COMPLETE week, 1–7 March.',
    runDate: '2026-03-11',
    rows: week(),
    expect: { start: '2026-03-01', end: '2026-03-07', daysLogged: 7, missing: [], sufficient: true, ...FULL, duplicatesCollapsed: 0, rejected: 0, goalMetric: 'sleep', goal: FULL_GOAL },
  },
  {
    id: 'C12-year-boundary',
    about: 'The week spans New Year: Sun 2026-12-27 .. Sat 2027-01-02.',
    runDate: '2027-01-03',
    rows: ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map((d) => at(d, [7.0, 30, 6, 4])),
    expect: {
      start: '2026-12-27', end: '2027-01-02', daysLogged: 7, missing: [], sufficient: true,
      avgSleep: 7.0, avgWater: 6.0, avgMood: 4.0, sportTotal: 210, sportActiveDays: 7, duplicatesCollapsed: 0, rejected: 0,
      goalMetric: 'sleep', goal: 'Keep sleep at 7.0 h or more on at least 7 of 7 nights (this week: 7 of 7; average 7.0 h).',
    },
  },
  {
    id: 'C13-leap-day',
    about: 'The week contains 29 February 2028. Low sport is the largest gap, so the goal is a small step in sport.',
    runDate: '2028-03-05',
    rows: [
      ['2028-02-27', [6.0, 0, 4, 3]], ['2028-02-28', [6.5, 0, 5, 3]], ['2028-02-29', [6.0, 0, 4, 3]],
      ['2028-03-01', [6.5, 0, 5, 4]], ['2028-03-02', [6.0, 0, 4, 3]], ['2028-03-03', [6.5, 0, 5, 3]], ['2028-03-04', [6.0, 0, 4, 3]],
    ].map(([d, v]) => at(d, v)),
    expect: {
      start: '2028-02-27', end: '2028-03-04', daysLogged: 7, missing: [], sufficient: true,
      avgSleep: 6.2, avgWater: 4.4, avgMood: 3.1, sportTotal: 0, sportActiveDays: 0, duplicatesCollapsed: 0, rejected: 0,
      goalMetric: 'sport', goal: 'Do at least 20 min of sport on at least 1 of 7 days (this week: 0 of 7; 0 min in total).',
    },
  },
  {
    id: 'C14-low-sleep',
    about: 'Sleep is the largest gap: one small step up, counted in nights.',
    runDate: '2026-03-08',
    rows: [
      ['2026-03-01', [5.5, 30, 6, 3]], ['2026-03-02', [5.5, 0, 6, 3]], ['2026-03-03', [6.0, 25, 7, 4]],
      ['2026-03-04', [5.5, 0, 5, 2]], ['2026-03-05', [5.5, 20, 6, 3]], ['2026-03-06', [6.0, 0, 6, 4]], ['2026-03-07', [5.5, 0, 6, 3]],
    ].map(([d, v]) => at(d, v)),
    expect: {
      start: '2026-03-01', end: '2026-03-07', daysLogged: 7, missing: [], sufficient: true,
      avgSleep: 5.6, avgWater: 6.0, avgMood: 3.1, sportTotal: 75, sportActiveDays: 3, duplicatesCollapsed: 0, rejected: 0,
      goalMetric: 'sleep', goal: 'Sleep at least 6.0 h on at least 4 of 7 nights (this week: 2 of 7; average 5.6 h).',
    },
  },
  {
    id: 'C15-pattern-and-water',
    about: 'Mood is clearly higher after 7+ h of sleep (4.5 vs 3.0). Water is the habit furthest below its reference.',
    runDate: '2026-03-08',
    rows: [
      ['2026-03-01', [7.5, 40, 6, 5]], ['2026-03-02', [6.0, 0, 5, 3]], ['2026-03-03', [7.0, 30, 6, 5]],
      ['2026-03-04', [6.0, 0, 4, 3]], ['2026-03-05', [7.5, 25, 6, 4]], ['2026-03-06', [6.5, 0, 5, 3]], ['2026-03-07', [7.0, 0, 6, 4]],
    ].map(([d, v]) => at(d, v)),
    expect: {
      start: '2026-03-01', end: '2026-03-07', daysLogged: 7, missing: [], sufficient: true,
      avgSleep: 6.8, avgWater: 5.4, avgMood: 3.9, sportTotal: 95, sportActiveDays: 3, duplicatesCollapsed: 0, rejected: 0,
      goalMetric: 'water', goal: 'Drink at least 7 glasses of water on at least 4 of 7 days (this week: 0 of 7; average 5.4).',
      pattern: { id: 'sleep', nA: 4, nB: 3, meanA: 4.5, meanB: 3 },
    },
  },
  {
    id: 'C16-gap-and-duplicate',
    about: 'Wednesday is missing AND Tuesday was sent twice (an early draft, then the real entry): the gap is named and the draft is dropped.',
    runDate: '2026-03-08',
    rows: [at('2026-03-03', [5.0, 0, 2, 2], '08:15:00'), ...week(['2026-03-04'])],
    expect: {
      start: '2026-03-01', end: '2026-03-07', daysLogged: 6, missing: ['2026-03-04'], sufficient: true,
      avgSleep: 6.8, avgWater: 6.0, avgMood: 4.2, sportTotal: 115, sportActiveDays: 4, duplicatesCollapsed: 1, collapsedDates: ['2026-03-03'], rejected: 0,
      goalMetric: 'sleep', goal: 'Keep sleep at 7.0 h or more on at least 5 of 7 nights (this week: 3 of 7; average 6.8 h).',
    },
  },
];

// Node: require('./cases.js'). Browser demo: window.HabitCases.
if (typeof module === 'object' && module.exports) module.exports = CASES;
else window.HabitCases = CASES;

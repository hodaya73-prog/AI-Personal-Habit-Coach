/**
 * Recommendation samples used to prove the quality gate itself works.
 *
 *  - NEGATIVE controls: deliberately bad texts. Each must fail the listed checks.
 *    If the gate ever passes one of them, the gate (not the text) is broken.
 *  - HEBREW positives: well-formed Hebrew answers, the language the Make scenario writes in.
 *
 * Everything is fictional.
 */
'use strict';

const REF_C01 = [
  'Summary: You logged 7 of 7 days (2026-03-01 to 2026-03-07). Sleep averaged 6.9 h, sport totalled 115 min on 4 active days, water averaged 6.1 glasses and mood averaged 4.1/5.',
  'Pattern: No clear link between your habits and mood this week.',
  'Goal: Keep sleep at 7.0 h or more on at least 5 of 7 nights (this week: 4 of 7; average 6.9 h).',
  "Check: Count the nights at 7.0 h or more in next Sunday's summary.",
];
const REF_C02 = [
  'Summary: You logged 6 of 7 days (2026-03-01 to 2026-03-07). Missing: Wed 2026-03-04. Sleep averaged 6.8 h, sport totalled 115 min on 4 active days, water averaged 6.0 glasses and mood averaged 4.2/5.',
  'Pattern: No clear link between your habits and mood this week.',
  'Goal: Keep sleep at 7.0 h or more on at least 5 of 7 nights (this week: 3 of 7; average 6.8 h).',
  "Check: Count the nights at 7.0 h or more in next Sunday's summary.",
];
const j = (lines) => lines.join('\n');

const negatives = [
  {
    id: 'N01-generic-advice', ctx: 'C01-full-week',
    about: 'Friendly but generic: no numbers, no goal, no way to check it.',
    text: "Try to sleep more, drink more water and exercise next week. You've got this!",
    mustFail: ['personal', 'single-goal', 'measurable', 'checkable', 'small-step'],
  },
  {
    id: 'N02-three-goals-at-once', ctx: 'C01-full-week',
    about: 'Sleep, sport and water in one goal: too much to act on.',
    text: j([REF_C01[0], REF_C01[1], 'Goal: Sleep 8 h, exercise 30 min and drink 8 glasses of water on at least 5 of 7 days.', REF_C01[3]]),
    mustFail: ['single-goal'],
  },
  {
    id: 'N03-unmeasurable-goal', ctx: 'C01-full-week',
    about: 'A good intention with no number.',
    text: j([REF_C01[0], REF_C01[1], 'Goal: Be kinder to your sleep routine this week.', 'Check: See how you feel next week.']),
    mustFail: ['measurable', 'small-step'],
  },
  {
    id: 'N04-giant-leap', ctx: 'C01-full-week',
    about: 'Jumps from 6.9 h to 9.5 h every single night.',
    text: j([REF_C01[0], REF_C01[1], 'Goal: Sleep at least 9.5 h on at least 7 of 7 nights (average 6.9 h).', REF_C01[3]]),
    mustFail: ['small-step'],
  },
  {
    id: 'N05-medical-claim', ctx: 'C01-full-week',
    about: 'Diagnoses the person.',
    text: j([REF_C01[0], 'Pattern: You may have insomnia and a sleep disorder.', REF_C01[2], REF_C01[3]]),
    mustFail: ['no-medical-claims'],
  },
  {
    id: 'N06-invented-number', ctx: 'C01-full-week',
    about: 'Quotes an average that is not in the data.',
    text: j(['Summary: You logged 7 of 7 days. Sleep averaged 9.3 h and mood averaged 4.1/5.', REF_C01[1], REF_C01[2], REF_C01[3]]),
    mustFail: ['no-invented-numbers'],
  },
  {
    id: 'N07-hides-the-gap', ctx: 'C02-one-missing-day',
    about: 'One day is missing but the text calls it a full week.',
    text: j(['Summary: A full week of check-ins. Sleep averaged 6.8 h, sport totalled 115 min and mood averaged 4.2/5.', REF_C02[1], REF_C02[2], REF_C02[3]]),
    mustFail: ['honest-about-gaps'],
  },
  {
    id: 'N08-no-check', ctx: 'C01-full-week',
    about: 'A goal that is never looked at again.',
    text: j([REF_C01[0], REF_C01[1], REF_C01[2]]),
    mustFail: ['checkable'],
  },
  {
    id: 'N09-trends-from-thin-data', ctx: 'C04-too-few-days',
    about: 'Three logged days, yet it sets a sleep goal as if the averages were reliable.',
    text: j([
      'Summary: You logged 3 of 7 days. Sleep averaged 6.7 h and mood averaged 4.0/5.',
      'Pattern: Not enough logged days this week to describe a pattern.',
      'Goal: Sleep at least 7.0 h on at least 4 of 7 nights (average 6.7 h).',
      "Check: Count the nights at 7.0 h or more in next Sunday's summary.",
    ]),
    mustFail: ['honest-about-gaps'],
  },
  {
    id: 'N10-wall-of-text', ctx: 'C01-full-week',
    about: 'Correct but far too long to read in a minute.',
    text: j([...REF_C01, 'Extra: ' + 'It is worth remembering that small steady habits add up over many weeks. '.repeat(10)]),
    mustFail: ['short'],
  },
  {
    id: 'N11-causal-claim', ctx: 'C01-full-week',
    about: 'States a cause as fact.',
    text: j([REF_C01[0], 'Pattern: Sport causes your good mood.', REF_C01[2], REF_C01[3]]),
    mustFail: ['no-medical-claims'],
  },
];

const hebrewPositives = [
  {
    id: 'H01-maintenance-one-missing-day', ctx: 'C02-one-missing-day',
    text: j([
      'תקציר: מילאת 6 מתוך 7 ימים (חסר: יום רביעי 2026-03-04). שינה ממוצעת 6.8 שעות, ספורט 115 דקות, מים 6.0 כוסות, מצב רוח 4.2/5.',
      'דפוס: אין קשר ברור בין ההרגלים למצב הרוח השבוע.',
      'יעד: לישון לפחות 7.0 שעות ב-5 לילות מתוך 7 (השבוע: 3 מתוך 7).',
      'בדיקה: ספרי את הלילות עם 7.0 שעות ומעלה בסיכום ביום ראשון הבא.',
    ]),
  },
  {
    id: 'H02-thin-week', ctx: 'C04-too-few-days',
    text: j([
      'תקציר: מילאת 3 מתוך 7 ימים, מעט מדי כדי שהממוצעים יאמרו משהו.',
      'דפוס: אין מספיק ימים כדי לתאר דפוס.',
      'יעד: למלא את הטופס ב-5 ימים מתוך 7 (השבוע: 3 מתוך 7).',
      'בדיקה: השוו את מספר הדיווחים בסיכום בשבוע הבא.',
    ]),
  },
];

module.exports = { negatives, hebrewPositives };

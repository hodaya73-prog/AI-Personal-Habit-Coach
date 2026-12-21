'use strict';
/**
 * Contract checks for make/habit-manager.v2.json. These do not run Make; they prove the file
 * carries the week / missing-day / duplicate rules and is safe to publish.
 */
const fs = require('fs');
const path = require('path');

module.exports = ({ record, ROOT }) => {
  const file = path.join(ROOT, 'make', 'habit-manager.v2.json');
  const raw = fs.readFileSync(file, 'utf8');
  const bp = JSON.parse(raw);
  const flow = bp.flow;
  const byId = Object.fromEntries(flow.map((m) => [m.id, m]));
  const check = (id, ok, detail) => record('blueprint', id, ok, detail);

  check('valid-shape', bp.name && bp.metadata && bp.metadata.version === 2 && Array.isArray(flow) && flow.length === 6, `modules: ${flow.length}`);
  check('unique-ids', new Set(flow.map((m) => m.id)).size === flow.length, 'module ids are unique');

  // every {{N.` reference points at an EARLIER module
  const bad = [];
  flow.forEach((m, i) => {
    const text = JSON.stringify(m);
    for (const ref of text.matchAll(/(?<![\w.])(\d+)\.(?:`|array|answer)/g)) {
      const target = Number(ref[1]);
      if (!byId[target] || target >= m.id) bad.push(`${m.id}->${target}`);
    }
  });
  check('references-point-backwards', bad.length === 0, bad.join(', ') || 'all references resolve to earlier modules');

  check('sunday-only', JSON.stringify(byId[2].filter).includes('Sunday') && JSON.stringify(byId[2].filter).includes('Asia/Jerusalem'), 'summary only runs on Sunday (Asia/Jerusalem)');
  check('reads-enough-rows', byId[2].mapper.sortOrder === 'desc' && byId[2].mapper.limit >= 30, `limit ${byId[2].mapper.limit}, sort ${byId[2].mapper.sortOrder}`);

  const f = JSON.stringify(byId[3].filter);
  check('week-window-filter', f.includes('date:greaterorequal') && f.includes('date:lessorequal') && f.includes('addDays(now; -7)') && f.includes('addDays(now; -1)'),
    'keeps only Sunday-7 .. Saturday-1 (the run day is never included)');
  check('rollover-04h', f.includes('addHours(') && f.includes('-4)'), 'check-ins before 04:00 count for the previous day');
  check('validation-ranges', ['16', '600', '20'].every((n) => f.includes(`"b":"${n}"`)) && f.includes('"b":"5"') && f.includes('"b":"1"'), 'sleep ≤16, sport ≤600, water ≤20, mood 1–5');

  const all = JSON.stringify([byId[4], byId[5], byId[6]]);
  check('dedupe-per-day', all.includes('distinct(3.array; \\"date\\")') && !/map\(3\.array;/.test(all), 'averages, totals and lines all use the de-duplicated array');
  check('coverage-reported', all.includes('length(distinct(3.array') && /of 7/.test(all) && /מתוך 7/.test(all), 'days logged "n of 7" in prompt, sheet row and email');
  check('missing-days-named', (byId[4].mapper.input.match(/contains\(map\(distinct/g) || []).length === 7, 'one missing-day test for each of the 7 dates');

  const prompt = byId[4].mapper.input;
  const rules = {
    'prompt-one-goal': /יעד אחד בלבד/,
    'prompt-measurable': /מתוך 7/,
    'prompt-small-step': /צעד קטן/,
    'prompt-no-invented-numbers': /אל תמציא/,
    'prompt-thin-week': /פחות מ-4 ימים/,
    'prompt-names-gaps': /ימים חסרים/,
    'prompt-no-medical': /בלי אבחנות/,
    'prompt-check-line': /ביום ראשון הבא/,
    'prompt-fixed-format': /תקציר:[\s\S]*דפוס:[\s\S]*יעד:[\s\S]*בדיקה:/,
    'prompt-length-cap': /130 מילים/,
  };
  for (const [id, re] of Object.entries(rules)) check(id, re.test(prompt), String(re));

  const mail = byId[6].mapper.content;
  check('email-day-table', (mail.match(/✓ נמדד/g) || []).length === 7 && (mail.match(/✗ חסר/g) || []).length === 7 && (mail.match(/<tr>/g) || []).length === 7
    && mail.includes('#2F6B3A') && mail.includes('#9B2C20'), 'e-mail lists all 7 days, each as measured (green) or missing (red)');
  check('sheet-row-has-missing-days', typeof byId[5].mapper.values['7'] === 'string' && byId[5].mapper.values['7'].includes('contains(map(distinct'), 'Weekly Summary row records the missing dates');
  check('summary-row-has-week-and-coverage', byId[5].mapper.values['0'].includes('addDays(now; -7)') && byId[5].mapper.values['6'].includes('of 7'), 'row starts with the week start and ends with days logged');

  const placeholders = ['<GMAIL_CONNECTION>', '<GOOGLE_SHEETS_CONNECTION>', '<MAKE_AI_CONNECTION>', '<SPREADSHEET_ID>', '<FORM_ID>', 'you@example.com'];
  check('placeholders-only', placeholders.every((p) => raw.includes(p)) && !/@gmail\.com|"__IMTCONN__":\s*\d/.test(raw), 'identifiers are placeholders');
};

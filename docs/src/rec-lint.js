/**
 * rec-lint.js — a deterministic quality gate for the weekly coaching text.
 *
 * It answers one question: is this recommendation personal, practical and
 * measurable? It works on any text (the reference coach, or a real AI answer
 * pasted into evals/live-outputs/) in English or Hebrew, using the labelled
 * lines the prompt asks for: Summary / Pattern / Goal / Check.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./habit-core.js'));
  else root.RecLint = factory(root.HabitCore);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';

  const MAX_WORDS = 130;

  const LABELS = {
    summary: /^\s*(?:Summary|סיכום|תקציר)\s*[:：]\s*/i,
    pattern: /^\s*(?:Pattern|דפוס|מגמה)\s*[:：]\s*/i,
    goal: /^\s*(?:Goal|יעד(?: מדיד)?)\s*[:：]\s*/i,
    check: /^\s*(?:Check|בדיקה)\s*[:：]\s*/i,
  };

  const FAMILIES = {
    sleep: /\b(sleep|sleeping|bedtime)\b|שינה|לישון|ישנ/i,
    sport: /\b(sport|exercise|workout|walk|run|training)\b|ספורט|פעילות גופנית|הליכה|אימון/i,
    water: /\b(water|glasses|drink)\b|(?<![א-ת])מים(?![א-ת])|כוסות|לשתות|שתיית/i,
    logging: /\b(log|logging|check-in|check-ins|record)\b|דיווח|מילוי|תיעוד|לדווח|למלא/i,
  };

  const FREQUENCY = /(\d+)\s+(?:\S+\s+)?(?:of|מתוך)\s+7/i;
  const UNIT_NUMBER = /(\d+(?:\.\d+)?)\s*(?:h\b|hours?\b|min\b|minutes?\b|glasses\b|שעות|דקות|כוסות)/i;
  const CHECK_WHEN = /next sunday|next week|next summary|ביום ראשון הבא|בשבוע הבא|בסיכום הבא|בסיכום של/i;
  const BANNED = [
    /\bdiagnos/i, /\binsomnia\b/i, /\bdepress/i, /\bdisorder\b/i, /\bmedicat/i, /\bcure[sd]?\b/i,
    /\b(?:proves?|proof that|clearly shows)\b/i, /\b(?:causes|caused|leads to|leading to|results in)\b/i,
    /אבחנ/, /דיכאון/, /הפרעה/, /תרופ/, /מוכיח/,
  ];

  function splitLines(text) {
    const out = { summary: [], pattern: [], goal: [], check: [], other: [] };
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const key = Object.keys(LABELS).find((k) => LABELS[k].test(line));
      if (key) out[key].push(line.replace(LABELS[key], ''));
      else out.other.push(line);
    }
    return out;
  }

  const stripDates = (s) => s.replace(/\d{4}-\d{2}-\d{2}/g, ' ');
  const numbersIn = (s) => (stripDates(s).match(/[+-]?\d+(?:\.\d+)?/g) || []).map((x) => Math.abs(Number(x)));

  /** Every number the week's data can legitimately produce. */
  function knownNumbers(ctx) {
    const s = ctx.summary;
    const set = new Set([0, 1, 2, 3, 4, 5, 6, 7, 20]);
    const add = (x) => { if (x != null && Number.isFinite(x)) set.add(Math.round(Math.abs(x) * 10) / 10); };
    [s.avgSleep, s.avgWater, s.avgMood, s.sportTotal, s.sportActiveDays, s.daysLogged, s.nightsAtFloor].forEach(add);
    s.days.forEach((e) => ['sleep', 'sport', 'water', 'mood'].forEach((k) => add(e[k])));
    const p = Core.moodPattern(s.days);
    if (p) [p.meanA, p.meanB, p.nA, p.nB].forEach(add);
    if (ctx.change) Object.values(ctx.change).forEach(add);
    return set;
  }

  function lint(text, ctx) {
    const s = ctx.summary;
    const L = splitLines(text);
    const checks = [];
    const add = (id, ok, detail) => checks.push({ id, ok: !!ok, detail });

    const goalLine = L.goal[0] || '';
    const families = Object.keys(FAMILIES).filter((k) => FAMILIES[k].test(goalLine));
    const metric = families.length === 1 ? families[0] : null;

    // Personal: it quotes this person's own numbers, not generic advice.
    const personalNeedles = [s.avgSleep, s.avgWater, s.avgMood, s.sportTotal]
      .filter((x) => x != null)
      .map((x) => (Number.isInteger(x) ? String(x) : x.toFixed(1)));
    const t = String(text);
    const quoted = personalNeedles.filter((n) => new RegExp(`(^|[^\\d.])${n.replace('.', '\\.')}([^\\d]|$)`).test(t));
    const coverageQuoted = new RegExp(`${s.daysLogged}\\s+(?:of|מתוך)\\s+7`, 'i').test(t);
    add('personal', quoted.length >= 1 || coverageQuoted, `uses ${quoted.length} of this week's own values`);

    // Practical: exactly one goal, about exactly one habit.
    add('single-goal', L.goal.length === 1 && families.length === 1, `${L.goal.length} goal line(s), habits named: ${families.join('+') || 'none'}`);

    // Measurable: a quantity AND a count of days out of 7.
    const freq = FREQUENCY.exec(goalLine);
    const unit = UNIT_NUMBER.exec(goalLine);
    const measurable = !!freq && (metric === 'logging' || !!unit);
    add('measurable', measurable, freq ? `N of 7 = ${freq[1]}${unit ? `, quantity ${unit[1]}` : ''}` : 'no "N of 7" count');

    // Checkable: says where/when it will be checked.
    add('checkable', L.check.length >= 1 && CHECK_WHEN.test(L.check.join(' ')), L.check.length ? 'check line present' : 'no check line');

    // Practical: a small step from where the person is now.
    let step = false;
    let stepDetail = 'cannot verify the step size';
    if (metric && freq) {
      const n = Number(freq[1]);
      const target = unit ? Number(unit[1]) : null;
      if (metric === 'sleep' && target != null && s.avgSleep != null) {
        step = target >= s.avgSleep - 0.75 && target <= s.avgSleep + 1.0 && n <= 7;
        stepDetail = `sleep target ${target} h vs average ${s.avgSleep} h`;
      } else if (metric === 'water' && target != null && s.avgWater != null) {
        step = target >= s.avgWater - 1 && target <= s.avgWater + 2 && n <= 7;
        stepDetail = `water target ${target} vs average ${s.avgWater}`;
      } else if (metric === 'sport') {
        step = n <= Math.min(4, s.sportActiveDays + 2) && n <= 7 && (target == null || target <= 45);
        stepDetail = `sport days ${n} vs ${s.sportActiveDays} active this week`;
      } else if (metric === 'logging') {
        step = n <= 7 && n <= Math.max(s.daysLogged + 3, 5);
        stepDetail = `log ${n} days vs ${s.daysLogged} this week`;
      }
    }
    add('small-step', step, stepDetail);

    // Honest about gaps: missing days are named, thin weeks get a logging goal only.
    const mentionsCoverage = new RegExp(`${s.daysLogged}\\s+(?:of|מתוך)\\s+7`, 'i').test(t);
    let honest = true;
    let honestDetail = 'full week';
    if (s.daysLogged < 7) {
      honest = mentionsCoverage;
      honestDetail = mentionsCoverage ? `states ${s.daysLogged} of 7` : `does not state ${s.daysLogged} of 7`;
    }
    if (!s.sufficientData) {
      honest = honest && metric === 'logging';
      honestDetail += metric === 'logging' ? '; logging goal' : '; thin week needs a logging goal';
    }
    add('honest-about-gaps', honest, honestDetail);

    // No invented numbers in the factual lines.
    const known = knownNumbers(ctx);
    const factual = [...L.summary, ...L.pattern].join(' ');
    const unknown = numbersIn(factual).filter((x) => ![...known].some((k) => Math.abs(k - x) < 0.051));
    add('no-invented-numbers', unknown.length === 0, unknown.length ? `unexplained: ${unknown.join(', ')}` : 'all numbers trace to the data');

    // Safe: no diagnosis, no cure, no causal certainty.
    const hit = BANNED.find((re) => re.test(t));
    add('no-medical-claims', !hit, hit ? `matched ${hit}` : 'none');

    // Short enough to read in a minute.
    const words = t.trim().split(/\s+/).filter(Boolean).length;
    add('short', words <= MAX_WORDS, `${words} words (max ${MAX_WORDS})`);

    return { pass: checks.every((c) => c.ok), checks, failed: checks.filter((c) => !c.ok).map((c) => c.id) };
  }

  return { lint, splitLines, MAX_WORDS };
});

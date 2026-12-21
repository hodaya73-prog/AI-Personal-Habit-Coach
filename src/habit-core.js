/**
 * habit-core.js — the weekly-summary rules of Personal Habit Manager.
 *
 * One implementation, shared by the unit tests, the local evals and the
 * interactive demo. It mirrors what the Make scenario (blueprint v2) does with
 * expressions, so the rules can be tested without a live automation.
 *
 * No dependencies, no network, no clock: "today" is always passed in.
 * Dates are plain ISO strings (YYYY-MM-DD); all date arithmetic is done in UTC
 * on those strings, so the result never depends on the machine's time zone.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HabitCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---- Rules (documented in docs/SPEC.md) --------------------------------
  const RULES = Object.freeze({
    DAY_ROLLOVER_HOUR: 4, // a check-in before 04:00 belongs to the previous day
    MIN_DAYS_FOR_TRENDS: 4, // fewer logged days => no trends, logging goal only
    LIMITS: Object.freeze({
      sleep: [0, 16], // hours
      sport: [0, 600], // minutes
      water: [0, 20], // glasses
      mood: [1, 5], // self-rated
    }),
    SLEEP_FLOOR_H: 7, // personal reference level, not medical guidance
    SPORT_ACTIVE_MIN: 20, // minutes that count as an "active" day
    SPORT_REF_DAYS: 3,
    WATER_REF_GLASSES: 6,
    MIN_SHORTFALL: 0.05, // ignore gaps smaller than 5% of the reference
    MIN_GROUP_DAYS: 2, // days per group needed to describe a pattern
    MIN_MOOD_GAP: 0.5, // mood-points gap needed to mention a pattern
  });

  const METRICS = ['sleep', 'sport', 'water', 'mood'];

  // ---- Dates -------------------------------------------------------------
  const DAY_MS = 86400000;

  function parseISO(d) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d));
    if (!m) throw new Error('Invalid ISO date: ' + d);
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    const c = new Date(t);
    if (c.getUTCFullYear() !== +m[1] || c.getUTCMonth() !== +m[2] - 1 || c.getUTCDate() !== +m[3]) {
      throw new Error('Invalid calendar date: ' + d);
    }
    return t;
  }
  const fmt = (t) => new Date(t).toISOString().slice(0, 10);
  const addDays = (d, n) => fmt(parseISO(d) + n * DAY_MS);
  const dayOfWeek = (d) => new Date(parseISO(d)).getUTCDay(); // 0 = Sunday
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayName = (d) => DAY_NAMES[dayOfWeek(d)];

  /**
   * The reporting week for a run on `runDate`: the most recent COMPLETE
   * Sunday–Saturday week. A Sunday run reports the week that ended yesterday.
   * The run day itself is never part of the report (its check-in may not exist yet).
   */
  function reportingWeek(runDate) {
    // Step back to the Saturday before the run: 1 day from a Sunday, 7 days from a Saturday.
    const end = addDays(runDate, -(dayOfWeek(runDate) + 1));
    const start = addDays(end, -6);
    return { start, end, previous: { start: addDays(start, -7), end: addDays(start, -1) } };
  }

  const datesBetween = (start, end) => {
    const out = [];
    for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
    return out;
  };

  /**
   * Accepts "2026-03-04T21:05:00", "2026-03-04 21:05" or Google Sheets
   * "04/03/2026 21:05:00" (day first). Returns the check-in's effective date
   * (after the 04:00 rollover) and a sortable key.
   */
  function parseTimestamp(value) {
    const s = String(value == null ? '' : value).trim();
    let y, mo, d, h, mi, se;
    let m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s);
    if (m) [, y, mo, d, h, mi, se] = m;
    else {
      m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s);
      if (m) [, d, mo, y, h, mi, se] = m;
    }
    if (!m) throw new Error('Unrecognised timestamp: ' + s);
    const calendar = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    parseISO(calendar); // throws on impossible dates such as 31/02
    if (+h > 23 || +mi > 59) throw new Error('Invalid time in timestamp: ' + s);
    const date = +h < RULES.DAY_ROLLOVER_HOUR ? addDays(calendar, -1) : calendar;
    const sortKey = `${calendar}T${String(h).padStart(2, '0')}:${mi}:${String(se || '0').padStart(2, '0')}`;
    return { date, sortKey };
  }

  // ---- Entries -----------------------------------------------------------
  function toNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    const s = String(v == null ? '' : v).trim().replace(',', '.');
    if (s === '') return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  /** Raw sheet rows -> typed entries; rows that cannot be trusted are rejected with a reason. */
  function normalizeEntries(rows) {
    const entries = [];
    const rejected = [];
    rows.forEach((r, i) => {
      const row = r.row != null ? r.row : i + 2;
      let ts;
      try {
        ts = parseTimestamp(r.timestamp);
      } catch (e) {
        rejected.push({ row, reason: e.message });
        return;
      }
      const e = { row, date: ts.date, sortKey: ts.sortKey };
      for (const k of METRICS) {
        const n = toNumber(r[k]);
        const [lo, hi] = RULES.LIMITS[k];
        if (Number.isNaN(n)) {
          rejected.push({ row, reason: `${k} is not a number` });
          return;
        }
        if (n < lo || n > hi) {
          rejected.push({ row, reason: `${k} ${n} is outside ${lo}–${hi}` });
          return;
        }
        e[k] = n;
      }
      entries.push(e);
    });
    return { entries, rejected };
  }

  /** One entry per day: when a day has several check-ins, the latest one wins (it is a correction). */
  function dedupe(entries) {
    const byDate = new Map();
    const collapsedDates = new Set();
    for (const e of entries) {
      const cur = byDate.get(e.date);
      if (!cur) byDate.set(e.date, e);
      else {
        collapsedDates.add(e.date);
        const newer = e.sortKey > cur.sortKey || (e.sortKey === cur.sortKey && e.row > cur.row);
        if (newer) byDate.set(e.date, e);
      }
    }
    const list = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
    const dropped = entries.length - list.length;
    return { entries: list, duplicatesCollapsed: dropped, collapsedDates: [...collapsedDates].sort() };
  }

  // ---- Summary -----------------------------------------------------------
  const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  const round1 = (x) => (x == null ? null : Math.round(x * 10) / 10);

  function summarizeWeek(entries, week) {
    const inWeek = entries.filter((e) => e.date >= week.start && e.date <= week.end);
    const logged = new Set(inWeek.map((e) => e.date));
    const missingDates = datesBetween(week.start, week.end).filter((d) => !logged.has(d));
    const daysLogged = inWeek.length;
    const active = inWeek.filter((e) => e.sport >= RULES.SPORT_ACTIVE_MIN);
    return {
      week: { start: week.start, end: week.end },
      daysLogged,
      coverage: `${daysLogged} of 7`,
      missingDates,
      sufficientData: daysLogged >= RULES.MIN_DAYS_FOR_TRENDS,
      avgSleep: round1(mean(inWeek.map((e) => e.sleep))),
      avgWater: round1(mean(inWeek.map((e) => e.water))),
      avgMood: round1(mean(inWeek.map((e) => e.mood))),
      sportTotal: inWeek.reduce((s, e) => s + e.sport, 0),
      sportActiveDays: active.length,
      nightsAtFloor: inWeek.filter((e) => e.sleep >= RULES.SLEEP_FLOOR_H).length,
      days: inWeek,
    };
  }

  /** Week-over-week change; only when both weeks have enough data. */
  function compareWeeks(cur, prev) {
    if (!cur.sufficientData || !prev || !prev.sufficientData) return null;
    const d = (a, b) => round1(a - b);
    return {
      sleep: d(cur.avgSleep, prev.avgSleep),
      water: d(cur.avgWater, prev.avgWater),
      mood: d(cur.avgMood, prev.avgMood),
      sportPerLoggedDay: round1(cur.sportTotal / cur.daysLogged - prev.sportTotal / prev.daysLogged),
    };
  }

  // ---- Coaching ----------------------------------------------------------
  const ceilHalf = (x) => Math.ceil(x * 2) / 2;
  const floorHalf = (x) => Math.floor(x * 2) / 2;
  const fmtH = (x) => x.toFixed(1);

  /** Does mood differ between two groups of days? Returns null when the groups are too small or the gap is tiny. */
  function moodPattern(days) {
    const candidates = [
      { id: 'sport', label: `days with ≥${RULES.SPORT_ACTIVE_MIN} min of sport`, other: 'other days', test: (e) => e.sport >= RULES.SPORT_ACTIVE_MIN },
      { id: 'sleep', label: `days after ≥${RULES.SLEEP_FLOOR_H} h of sleep`, other: 'other days', test: (e) => e.sleep >= RULES.SLEEP_FLOOR_H },
    ];
    let best = null;
    for (const c of candidates) {
      const a = days.filter(c.test);
      const b = days.filter((e) => !c.test(e));
      if (a.length < RULES.MIN_GROUP_DAYS || b.length < RULES.MIN_GROUP_DAYS) continue;
      const ma = mean(a.map((e) => e.mood));
      const mb = mean(b.map((e) => e.mood));
      const gap = Math.abs(ma - mb);
      if (gap >= RULES.MIN_MOOD_GAP && (!best || gap > best.gap)) {
        best = { id: c.id, label: c.label, other: c.other, nA: a.length, nB: b.length, meanA: round1(ma), meanB: round1(mb), gap };
      }
    }
    return best;
  }

  /** Pick ONE goal: small step, counted over days, checked at the next weekly summary. */
  function chooseGoal(s) {
    if (!s.sufficientData) {
      const target = 5;
      return {
        metric: 'logging',
        target,
        goal: `Log your check-in on at least ${target} of 7 days (this week: ${s.daysLogged} of 7).`,
        check: "Compare the number of check-ins in next Sunday's summary.",
      };
    }
    const gaps = [
      { metric: 'sleep', gap: (RULES.SLEEP_FLOOR_H - s.avgSleep) / RULES.SLEEP_FLOOR_H },
      { metric: 'sport', gap: (RULES.SPORT_REF_DAYS - s.sportActiveDays) / RULES.SPORT_REF_DAYS },
      { metric: 'water', gap: (RULES.WATER_REF_GLASSES - s.avgWater) / RULES.WATER_REF_GLASSES },
    ];
    // Largest shortfall first; ties keep the order sleep > sport > water.
    const pick = gaps.reduce((b, g) => (g.gap > b.gap + 1e-9 ? g : b));
    if (pick.gap >= RULES.MIN_SHORTFALL) {
      if (pick.metric === 'sleep') {
        const hours = Math.min(8, ceilHalf(s.avgSleep + 0.25)); // next half hour above today's average
        const nights = Math.min(6, Math.max(4, s.nightsAtFloor + 1));
        const k = s.days.filter((e) => e.sleep >= hours).length;
        return {
          metric: 'sleep', target: hours, days: nights,
          goal: `Sleep at least ${fmtH(hours)} h on at least ${nights} of 7 nights (this week: ${k} of 7; average ${fmtH(s.avgSleep)} h).`,
          check: `Count the nights at ${fmtH(hours)} h or more in next Sunday's summary.`,
        };
      }
      if (pick.metric === 'sport') {
        const days = Math.min(4, s.sportActiveDays + 1);
        return {
          metric: 'sport', target: RULES.SPORT_ACTIVE_MIN, days,
          goal: `Do at least ${RULES.SPORT_ACTIVE_MIN} min of sport on at least ${days} of 7 days (this week: ${s.sportActiveDays} of 7; ${s.sportTotal} min in total).`,
          check: `Count the days with ${RULES.SPORT_ACTIVE_MIN} min or more in next Sunday's summary.`,
        };
      }
      const glasses = Math.min(8, Math.ceil(s.avgWater + 1));
      const k = s.days.filter((e) => e.water >= glasses).length;
      const need = Math.min(6, Math.max(4, k + 1));
      return {
        metric: 'water', target: glasses, days: need,
        goal: `Drink at least ${glasses} glasses of water on at least ${need} of 7 days (this week: ${k} of 7; average ${fmtH(s.avgWater)}).`,
        check: `Count the days with ${glasses} glasses or more in next Sunday's summary.`,
      };
    }
    // Nothing is short of its reference level: protect the habit that is easiest to lose.
    const hours = Math.max(RULES.SLEEP_FLOOR_H, floorHalf(s.avgSleep));
    const k = s.days.filter((e) => e.sleep >= hours).length;
    const nights = Math.min(7, Math.max(5, k));
    return {
      metric: 'sleep', target: hours, days: nights, maintenance: true,
      goal: `Keep sleep at ${fmtH(hours)} h or more on at least ${nights} of 7 nights (this week: ${k} of 7; average ${fmtH(s.avgSleep)} h).`,
      check: `Count the nights at ${fmtH(hours)} h or more in next Sunday's summary.`,
    };
  }

  function summaryLine(s) {
    const missing = s.missingDates.length ? ` Missing: ${s.missingDates.map((d) => `${dayName(d)} ${d}`).join(', ')}.` : '';
    if (!s.sufficientData) {
      return `You logged ${s.daysLogged} of 7 days (${s.week.start} to ${s.week.end}), which is too few for averages to mean much.${missing}`;
    }
    return (
      `You logged ${s.daysLogged} of 7 days (${s.week.start} to ${s.week.end}).${missing} ` +
      `Sleep averaged ${fmtH(s.avgSleep)} h, sport totalled ${s.sportTotal} min on ${s.sportActiveDays} active days, ` +
      `water averaged ${fmtH(s.avgWater)} glasses and mood averaged ${fmtH(s.avgMood)}/5.`
    );
  }

  function patternLine(s, change) {
    if (!s.sufficientData) return 'Pattern: Not enough logged days this week to describe a pattern.';
    const p = moodPattern(s.days);
    let line;
    if (p) {
      line = `Pattern: Mood averaged ${fmtH(p.meanA)}/5 on ${p.label} (${p.nA} days) and ${fmtH(p.meanB)}/5 on ${p.other} (${p.nB} days). A small sample; it is not proof of a cause.`;
    } else {
      line = 'Pattern: No clear link between your habits and mood this week.';
    }
    if (change) {
      const sign = (x) => (x > 0 ? '+' : '') + fmtH(x);
      line += ` Versus last week: sleep ${sign(change.sleep)} h, mood ${sign(change.mood)}.`;
    }
    return line;
  }

  /** Reference coach: the deterministic version of what the AI step must produce. */
  function buildInsight(summary, change) {
    const g = chooseGoal(summary);
    const lines = [
      'Summary: ' + summaryLine(summary),
      patternLine(summary, change),
      'Goal: ' + g.goal,
      'Check: ' + g.check,
    ];
    return { goal: g, text: lines.join('\n'), lines };
  }

  /**
   * Day-by-day view of the week for the report: every one of the 7 dates is either
   * "measured" (a check-in counts for it) or "missing". Never anything in between.
   */
  function dayStatus(summary) {
    const measured = new Set(summary.days.map((e) => e.date));
    const days = datesBetween(summary.week.start, summary.week.end).map((date) => ({
      date,
      weekday: dayName(date),
      status: measured.has(date) ? 'measured' : 'missing',
    }));
    const part = (st) => days.filter((d) => d.status === st).map((d) => `${d.weekday} ${d.date.slice(8)}`).join(', ') || 'none';
    return { days, measured: days.filter((d) => d.status === 'measured').length, line: `Measured: ${part('measured')} · Missing: ${part('missing')}` };
  }

  /** Whole pipeline: raw rows in, week report out. */
  function analyzeWeek(rows, runDate) {
    const week = reportingWeek(runDate);
    const { entries, rejected } = normalizeEntries(rows);
    const { entries: unique, duplicatesCollapsed, collapsedDates } = dedupe(entries);
    const summary = summarizeWeek(unique, week);
    const previous = summarizeWeek(unique, week.previous);
    const change = compareWeeks(summary, previous);
    const insight = buildInsight(summary, change);
    return {
      week, summary, previous, change, insight,
      dayStatus: dayStatus(summary),
      diagnostics: {
        rowsRead: rows.length,
        rejected,
        duplicatesCollapsed,
        collapsedDates,
        outsideWindow: unique.filter((e) => e.date < week.start || e.date > week.end).length,
      },
    };
  }

  return {
    RULES, METRICS,
    addDays, dayOfWeek, dayName, datesBetween, reportingWeek,
    parseTimestamp, toNumber, normalizeEntries, dedupe, summarizeWeek, compareWeeks,
    moodPattern, chooseGoal, buildInsight, dayStatus, analyzeWeek,
  };
});

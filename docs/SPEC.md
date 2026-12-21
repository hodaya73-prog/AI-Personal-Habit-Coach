# Specification — Personal Habit Manager

Status: v2. All data in this repository is fictional.

## 1. Purpose

A person fills in a 30-second daily check-in on their phone (sleep, sport, water, mood). Once a week they receive a short, personal summary with **one measurable goal** for the next week. The summary must describe the **right week** and must stay honest when days are missing or were submitted twice.

## 2. Users and scope

- One user, one Google account, one Make scenario. No accounts, no public sign-up, no payments.
- In scope: daily reminder, weekly summary e-mail, a row per week in a sheet.
- Out of scope: charts (dropped by choice), medical advice, multi-user, mobile app.

## 3. Inputs

A Google Form feeds a sheet. One row per submission, columns:

| Col | Field | Valid range |
|---|---|---|
| A | Timestamp (`DD/MM/YYYY HH:mm:ss`, Asia/Jerusalem) | a real date and time |
| B | Sleep (hours) | 0–16 |
| C | Sport (minutes) | 0–600 |
| D | Water (glasses) | 0–20 |
| E | Mood (1–5) | 1–5 |

## 4. Rules (the contract that the tests check)

### 4.1 Which week
- **R1** The report covers the last **complete Sunday–Saturday** week, in `Asia/Jerusalem`.
- **R2** The run day is never part of the week. A run on Sunday 8 March reports Sunday 1 – Saturday 7 March. Running on any other weekday reports the same last complete week.
- **R3** A check-in made **before 04:00** belongs to the previous calendar day (night owls log "today" after midnight).
- **R4** Rows outside the week are ignored. The previous week is read only to compute a week-over-week change.

### 4.2 Missing days
- **R5** Averages use **logged days only**. A missing day is never counted as zero.
- **R6** Coverage is always stated as "n of 7", and the missing dates are named.
- **R7** With **fewer than 4 logged days** no trend or pattern is claimed; the single goal is to log on at least 5 of 7 days.
- **R8** A week-over-week change is shown only when **both** weeks have at least 4 logged days.
- **R9** An empty week is reported as "0 of 7", not as an average of nothing.
- **R9a** The weekly report shows each of the 7 days as either **measured** or **missing** — one label per day, in the e-mail (green ✓ / red ✗), the demo and the core (`dayStatus`). The *Weekly Summary* row also records the missing dates.

### 4.3 Duplicates and bad rows
- **R10** Several submissions on the same day: the **latest** one wins (it is the correction). The number collapsed is reported.
- **R11** Latest = latest timestamp; equal timestamps → the higher row number. Row order alone is never trusted.
- **R12** Rows with a value outside the valid range, a non-number, or an unreadable timestamp are **rejected before de-duplication**, so a late bad row can never overwrite a good one. Decimal commas ("7,5") are accepted.

### 4.4 The recommendation
Output is exactly four labelled lines — `Summary`, `Pattern`, `Goal`, `Check` (Hebrew: תקציר, דפוס, יעד, בדיקה) — and at most 130 words.

- **R13 Personal** — it uses this week's numbers, not generic advice.
- **R14 One goal** — exactly one habit is targeted: the one furthest below its reference (sleep 7 h, sport 3 days of ≥ 20 min, water 6 glasses; ties: sleep, then sport, then water; below 5 % shortfall → maintenance goal).
- **R15 Measurable** — the goal has a count out of 7 ("at least 5 of 7 nights") and a unit.
- **R16 Small step** — sleep +0.25–1 h over the average (half-hour steps); water +1–2 glasses; sport +1 active day (max 4); logging ≤ 5 days.
- **R17 Checkable** — the `Check` line says how it will be checked in next Sunday's summary.
- **R18 No invented numbers** — every number in `Summary`/`Pattern` traces to the data.
- **R19 No medical claims, no causal claims** — a link between habits and mood is "an observation, not proof of a cause" and is shown only with ≥ 2 days in each group and a gap ≥ 0.5 mood points.

## 5. Non-functional requirements
- **N1 Privacy** — no personal data leaves the user's own Google and Make accounts; the public repo holds fictional data only (see PRIVACY.md).
- **N2 Cost** — no paid service beyond the user's existing Make plan and Make's built-in AI. The tests and demos run offline.
- **N3 Safety** — no live automation is started by anything in this repository.
- **N4 Reproducibility** — `npm run check` reproduces every number in the test report.

## 6. Known limitations
1. In Make an **empty week sends nothing** (the aggregator never starts). The reference core defines the intended message.
2. The sheet locale is assumed to be Hebrew (`DD/MM/YYYY`).
3. Make de-duplicates by **row order** (form submissions are appended, so row order equals time order); the reference core uses timestamps. They differ only if rows are edited or re-sorted by hand.
4. The scenario has no idempotency guard: running it twice on a Sunday adds two summary rows.
5. The AI wording cannot be tested offline; the quality gate is applied to captured answers.

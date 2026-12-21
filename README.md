<p align="center"><img src="docs/assets/social-preview.png" alt="Personal Habit Coach — the right week, every week" width="720"></p>

# AI Personal Habit Coach

A weekly habit coach that **reports the right week**. A 30-second daily check-in on your phone (sleep, sport, water, mood) feeds a Google Sheet; once a week an automation writes a short, personal summary with **one measurable goal** for the next week.

**▶ [Try the interactive demo](https://hodaya73-prog.github.io/AI-Personal-Habit-Coach/)** · **🎬 [60–90 s video](docs/assets/personal-habit-coach.mp4)** · all data is fictional

## Why this project exists

The first version took "the last seven rows" of the sheet. That is wrong whenever a day is skipped, a form is sent twice, or the summary runs on a different day: the summary quietly describes the wrong week, or counts a day twice. This version fixes the week, says what is missing, and refuses to over-claim.

| Situation | What happens now |
|---|---|
| The summary runs on a Sunday | It reports the **last complete Sunday–Saturday week**. The run day is never included. Running on any other weekday reports the same week. |
| A day was skipped | Averages use the measured days only (a gap is never a zero). The report labels every one of the 7 days **measured** or **missing**, says **"6 of 7 days"** and names the missing date. |
| Fewer than 4 days logged | No trends. The only goal is to log on at least 5 of 7 days. |
| The form was sent twice on one day | The **latest** submission wins, and the summary says how many were collapsed. |
| A check-in at 00:40 | Before 04:00 counts for the previous day. |
| A bad value (25 h of sleep, text in a number field) | Rejected *before* de-duplication, so a late bad row can't replace a good one. |
| Last week's data | Used only for a week-over-week comparison, and only if both weeks have at least 4 days. |

## What a recommendation looks like

Always four lines, at most 130 words:

```
Summary: You logged 6 of 7 days (2026-03-01 to 2026-03-07). Missing: Wed 2026-03-04. Sleep averaged 6.8 h, sport totalled 115 min on 4 active days, water averaged 6.0 glasses and mood averaged 4.2/5.
Pattern: No clear link between your habits and mood this week.
Goal: Keep sleep at 7.0 h or more on at least 5 of 7 nights (this week: 3 of 7; average 6.8 h).
Check: Count the nights at 7.0 h or more in next Sunday's summary.
```

A recommendation must be **personal** (this week's numbers), **practical** (one small step, never three goals), and **measurable** (a count out of 7, checked next Sunday). A quality gate (`src/rec-lint.js`) enforces that, and also blocks medical claims, causal claims, invented numbers and hidden gaps.

## Architecture

```mermaid
flowchart LR
  A[Phone: Google Form] --> B[(Google Sheet)]
  S[Make scenario<br/>daily 21:00] --> R[Gmail reminder]
  S -->|Sundays only| C[Read newest rows]
  B --> C
  C --> D[Filter: right week,<br/>valid values, 04:00 rule]
  D --> E[Keep latest per day,<br/>count coverage]
  E --> F[AI coach: 4 lines,<br/>one measurable goal]
  F --> G[(Weekly Summary tab)]
  F --> H[Gmail weekly summary]
```

Make expressions can't be unit-tested, so the same rules also exist as a small dependency-free JavaScript module, [`src/habit-core.js`](src/habit-core.js). The **tests**, the **evals** and the **interactive demo** all run that one file, so the demo can't drift from what is tested. Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SPEC.md](docs/SPEC.md).

## Tests and evals (all local, no network)

```
npm test          # 47 unit tests
npm run eval      # 165 eval checks in 11 suites
npm run mutation  # re-introduces 11 realistic bugs; every one must be caught
npm run report    # runs everything and writes docs/TEST-REPORT.md
```

- **16 fictional weeks** with expected values worked out by hand (full week, one gap, four days, too few, empty, duplicates, out-of-order rows, after-midnight, other weeks, bad values, a Wednesday run, New Year, leap day, low sleep, mood pattern, a gap and a duplicate together).
- **Negative controls:** eleven deliberately bad recommendations (generic advice, three goals, no number, a giant leap, a medical claim, an invented number, a hidden gap, no check, trends from three days, a wall of text, a causal claim) must all be **rejected** by the gate.
- **Hebrew answers** are checked by the same gate, because the Make scenario writes in Hebrew.
- **Mutation check:** the suite is only trusted if it fails when the rules are broken on purpose.
- **Privacy scan:** no e-mail address, Google file id, connection id, key or token anywhere in the repo, plus a planted leak that the scanner must find.

Full results: [docs/TEST-REPORT.md](docs/TEST-REPORT.md) (generated). Acceptance criteria and which test proves each: [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md).

## Make blueprint

[`make/habit-manager.v2.json`](make/habit-manager.v2.json) is the corrected scenario (Gmail → Google Sheets → aggregator → Make AI → Google Sheets → Gmail) with the week filter, de-duplication, coverage and the new prompt. [`v1`](make/habit-manager.v1.json) is kept for comparison. Both contain placeholders only: import, then pick your own connections and replace `you@example.com`, `<SPREADSHEET_ID>` and `<FORM_ID>`. Add the headers **Days logged** (column G) and **Missing days** (column H) to the *Weekly Summary* tab first. The weekly e-mail lists all 7 days, each as a green ✓ *measured* or a red ✗ *missing*.

> **Status.** v2 is checked by a contract suite (structure, references, rules in the prompt, placeholders). It has not been run in Make: nothing in this repo starts a live automation or any paid service.

## Security and privacy

- Fictional data only; no personal data in the repo. See [docs/PRIVACY.md](docs/PRIVACY.md) and [docs/SECURITY.md](docs/SECURITY.md).
- The demo runs in your browser: no network calls, no cookies, no storage, no analytics.
- Not medical advice.

## Known limitations

1. In Make, an **empty week sends nothing**; the reference module defines the intended "0 of 7" message.
2. The sheet is assumed to use the Hebrew `DD/MM/YYYY HH:mm:ss` format.
3. Make keeps the *last row* of a day; the JavaScript reference keeps the *latest timestamp*. They agree unless rows are hand-edited or re-sorted.
4. Running the scenario twice on one Sunday adds two summary rows (no idempotency guard yet).
5. The AI's wording can't be tested offline; the quality gate is what a captured answer must pass.

## Repository map

| Path | What |
|---|---|
| `src/` | `habit-core.js` (rules) and `rec-lint.js` (recommendation quality gate) |
| `tests/` | unit tests (Node's built-in runner) |
| `evals/` | fictional weeks, negative controls, blueprint / demo / privacy suites |
| `scripts/` | mutation check and report generator |
| `make/` | sanitized Make blueprints |
| `docs/` | specification, architecture, acceptance criteria, security, privacy, test report, and the GitHub Pages demo |

Requires Node ≥ 20. No dependencies.

---

Created by **Hodaya Kakun | AI & Automation**

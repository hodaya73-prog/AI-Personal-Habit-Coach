# Architecture

```
 Phone ─▶ Google Form ─▶ Google Sheet  ◀──────────── 6 Weekly Summary tab
                              │                          ▲
                    Make scenario (daily 21:00)          │
                              │                          │
  1 Gmail reminder ─▶ 2 Read rows ─▶ 3 Filter + aggregate ─▶ 4 AI coach ─▶ 5 Add row ─▶ 6 Gmail summary
        (every day)     (Sunday only)   (week + validity)      (4 lines)
```

## Components

| # | Make module | Responsibility |
|---|---|---|
| 1 | `google-email:sendAnEmail` | Daily reminder with a link to the form. |
| 2 | `google-sheets:filterRows` | Runs **only on Sunday** (Asia/Jerusalem). Reads the 60 newest rows, newest first. |
| 3 | `builtin:BasicAggregator` + filter | Keeps rows whose **entry date** (timestamp − 4 h) lies in Sunday−7 … Saturday−1 and whose values are in range; adds the entry date to each row. |
| 4 | `ai-tools:Ask` v2 | Receives pre-computed facts (week, coverage, missing dates, duplicates collapsed, averages) and writes the four-line answer. |
| 5 | `google-sheets:addRow` | Appends the week to the *Weekly Summary* tab, including "n of 7". |
| 6 | `google-email:sendAnEmail` | Sends the summary. |

De-duplication is `distinct(array; "date")` over rows read newest-first: the first row of each day is the latest. Every average, total, line, row and e-mail value is computed from that de-duplicated array, never from the raw one.

## Why a reference implementation exists

Make expressions cannot be unit-tested. `src/habit-core.js` implements exactly the same rules in plain JavaScript (no dependencies, runs in Node and in the browser). It is used for

- **tests** (`tests/`): rules one by one;
- **evals** (`evals/`): 16 fictional weeks with hand-computed expectations;
- **the interactive demo** (public repo): the same code, so the demo cannot drift from the tests;
- **the quality gate** (`src/rec-lint.js`): checks any recommendation text, from the core or from Make's AI.

```
src/habit-core.js ──▶ tests/        (44 unit tests)
        │──────────▶ evals/         (147 checks in the public repo, 11 suites)
        │──────────▶ demo (docs/)   (same file, in the browser)
src/rec-lint.js  ──▶ evals/controls (bad texts must fail)
make/*.json      ──▶ evals/suite-blueprint (contract) + suite-privacy (no ids)
scripts/mutation-check.js: breaks the core on purpose; tests+evals must notice.
```

## Data flow and trust boundaries
- Everything stays inside the user's Google account and Make organisation. The AI step uses Make's built-in AI provider (no separate key).
- The repository never contains the raw Make export; `make/` holds a sanitized copy with placeholders.

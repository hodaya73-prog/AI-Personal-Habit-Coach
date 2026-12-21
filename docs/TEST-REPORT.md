# Test report

Generated 2026-12-21 on Node v24.19.0. All data is fictional. Nothing was sent to a network, no paid service was used, no Make scenario was run or activated.

**Result: PASS**

| Layer | Passed | Total |
|---|---:|---:|
| Unit tests (`npm test`) | 47 | 47 |
| Evals (`npm run eval`) | 165 | 165 |
| Mutation check (`npm run mutation`) — injected bugs caught | 11 | 11 |

## Evals by suite

| Suite | Passed | What it proves |
|---|---:|---|
| window | 16/16 | the reporting week is the last complete Sunday–Saturday week; the run day is never included |
| gaps | 32/32 | missing days are named, "n of 7" is reported, nothing is filled with zeros |
| duplicates | 16/16 | the latest check-in of a day wins; bad rows are rejected first; out-of-window rows are ignored |
| numbers | 16/16 | averages, totals and week-over-week changes equal hand-computed values |
| goal | 16/16 | exactly one measurable goal, with the expected wording |
| quality | 16/16 | every reference recommendation passes the quality gate |
| controls | 11/11 | deliberately bad recommendations FAIL the gate (the gate can fail) |
| hebrew | 2/2 | the gate accepts well-formed Hebrew answers |
| blueprint | 25/25 | Make blueprint v2 carries the week, de-duplication, coverage and prompt rules |
| privacy | 3/3 | no personal identifiers, ids or keys in anything public |
| demo | 12/12 | the interactive demo runs the same core, makes no network calls and carries the credit |

## Fictional scenarios

| Case | What it checks |
|---|---|
| C01-full-week | Seven clean days: everything is counted, nothing is missing. |
| C02-one-missing-day | Wednesday was not logged. Averages use the six logged days; the gap is named; nothing is filled with zeros. |
| C03-four-days-boundaries | Only Sunday, Tuesday, Thursday and Saturday: the first and last day of the window both count, and four days is enough for trends. |
| C04-too-few-days | Three logged days: no trend claims, the goal is about logging. |
| C05-empty-week | Nothing logged all week: say so, do not invent averages. |
| C06-duplicates-same-day | Tuesday and Saturday were submitted twice. The later submission of each day is the correction and wins. |
| C07-duplicates-out-of-order | The correction sits ABOVE the draft in the sheet (rows are not in time order). The timestamp decides, not the row position. |
| C08-after-midnight | A check-in at 00:40 on Sunday belongs to Saturday; one at 01:10 on 1 March belongs to the previous week. |
| C09-other-weeks-ignored | Last week and the run day itself are outside the window. Last week is used only for the week-over-week comparison. |
| C10-bad-rows-rejected | A sleep value of 25, text in a number field and a broken timestamp are rejected BEFORE de-duplication, so a bad late row cannot overwrite a good one. "7,5" with a decimal comma is accepted. |
| C11-run-on-wednesday | A manual run on Wednesday 11 March still reports the last COMPLETE week, 1–7 March. |
| C12-year-boundary | The week spans New Year: Sun 2026-12-27 .. Sat 2027-01-02. |
| C13-leap-day | The week contains 29 February 2028. Low sport is the largest gap, so the goal is a small step in sport. |
| C14-low-sleep | Sleep is the largest gap: one small step up, counted in nights. |
| C15-pattern-and-water | Mood is clearly higher after 7+ h of sleep (4.5 vs 3.0). Water is the habit furthest below its reference. |
| C16-gap-and-duplicate | Wednesday is missing AND Tuesday was sent twice (an early draft, then the real entry): the gap is named and the draft is dropped. |

## Mutation check

Each line re-introduces one realistic bug into a temporary copy of the core. The suite is only trustworthy if it fails every time.

| # | Injected bug | Result |
|---|---|---|
| M1 | oldest check-in wins instead of the latest | caught by tests + evals |
| M2 | week window includes the run day (off-by-one) | caught by tests + evals |
| M3 | missing days counted as zeros in the sleep average | caught by tests + evals |
| M4 | no 04:00 rollover for after-midnight check-ins | caught by tests + evals |
| M5 | out-of-range values are accepted | caught by tests + evals |
| M6 | trends are claimed from a single logged day | caught by tests + evals |
| M7 | sleep goal jumps far above the current average | caught by tests + evals |
| M8 | bad rows are not rejected before de-duplication | caught by tests + evals |
| M9 | a mood of 0 is accepted although the scale starts at 1 | caught by tests + evals |
| M11 | the report labels a missing day as measured | caught by tests + evals |
| M10 | goal ties break in the wrong order | caught by tests + evals |

## What this report does NOT cover

- **Live Make behaviour.** The Make blueprint v2 is checked against a contract (structure, references, rules in the prompt, placeholders). It has not been imported into Make, validated by Make, or run; the live scenario is untouched and inactive.
- **The AI model's actual wording.** Answers of the Make AI step are not generated offline. The quality gate (`src/rec-lint.js`) is what a captured answer must pass; the reference coach in `src/habit-core.js` shows the intended output.
- **The sheet's date format.** Make parses column A as `DD/MM/YYYY HH:mm:ss` (Hebrew locale). A sheet in another locale needs the format in module 3 adjusted.
- **Empty weeks in Make.** If no row passes the week filter, the Make scenario sends nothing (the reference core would report "0 of 7").
- **Real users.** There are none: every row in every test is invented.

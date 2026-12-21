# Acceptance criteria

Each criterion names the test or eval that proves it. `npm run check` runs them all.

| ID | Criterion | Proven by |
|---|---|---|
| AC-01 | A Sunday run reports Sunday–Saturday of the week that ended yesterday; the run day is excluded. | unit: *reportingWeek*; evals: window C01–C16 |
| AC-02 | Any weekday reports the last complete week; the window is always 7 days, Sunday to Saturday, over 400 consecutive run dates. | unit: *every weekday…*, *always spans exactly 7 days* |
| AC-03 | The week can span New Year and a leap day. | evals C12, C13; unit: *addDays crosses…* |
| AC-04 | Check-ins before 04:00 count for the previous day. | unit: *before 04:00*; eval C08 |
| AC-05 | Missing days are listed by date, coverage is "n of 7". | evals gaps C02–C05; unit: *summarizeWeek* |
| AC-06 | Averages ignore missing days (no zero-filling). | unit: *no zero-filling*; mutation M3 |
| AC-07 | Fewer than 4 logged days: no trends, goal is to log 5 of 7. | unit: *trend threshold*, *thin weeks*; evals C04, C05; mutation M6 |
| AC-08 | Same-day duplicates: the latest wins; the count is reported. | unit: *dedupe*; evals C06; mutation M1 |
| AC-09 | The timestamp, not the row position, decides which duplicate is latest. | unit: *not the row order*; eval C07 |
| AC-10 | Invalid rows are rejected before de-duplication and never overwrite good rows. | unit: *late bad row*; eval C10; mutations M5, M8, M9 |
| AC-11 | Other weeks are ignored; last week is used only for the comparison, and only when both weeks have ≥ 4 days. | eval C09; unit: *compareWeeks* |
| AC-12 | The recommendation is personal: its numbers come from this week. | evals quality ×16 (no-invented-numbers, personal) |
| AC-13 | Exactly one goal, measurable as "N of 7". | evals goal ×16; lint checks *single-goal*, *measurable*; controls N01–N03 |
| AC-14 | The goal is a small step from the current level. | lint *small-step*; control N04; mutation M7 |
| AC-15 | The recommendation says when it will be checked. | lint *checkable*; control N08 |
| AC-16 | No medical or causal claims; gaps are not hidden. | lint *no-medical-claims*, *honest-about-gaps*; controls N05, N07, N09, N11 |
| AC-17 | The quality gate can fail: all 11 deliberately bad texts are rejected. | evals controls ×11 |
| AC-18 | Hebrew answers pass the same gate. | evals hebrew ×2 |
| AC-19 | The Make blueprint v2 carries the week filter, 04:00 rule, validity ranges, de-duplication, coverage, and the prompt rules. | evals blueprint ×23 |
| AC-20 | No e-mail, Google file id, connection id, token or key in anything public; the raw export is git-ignored. | evals privacy ×3 |
| AC-21 | The tests notice real bugs: every injected bug is caught (11 of 11). | `npm run mutation` |
| AC-23 | The weekly report distinguishes measured days from missing days, for all 7 dates; the e-mail template and the Weekly Summary row carry it. | unit: *dayStatus* ×3; evals gaps (*day-labels*) ×16; blueprint *email-day-table*, *sheet-row-has-missing-days*; mutation M11 |
| AC-22 | Fictional data only; no paid service; no live automation. | SECURITY.md; manual review before approval |

## Manual acceptance (before publishing)
1. Read `docs/TEST-REPORT.md`; every layer passes.
2. Watch the video; check the credit line and that no real data appears.
3. Open the demo; try each fictional scenario; confirm the week range and "n of 7".
4. Approve (or not) applying blueprint v2 to the live, inactive Make scenario.

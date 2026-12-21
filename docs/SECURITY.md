# Security

## Threat model (small, honest)
The project is a personal automation. The assets are the owner's Google account (Form, Sheet, Gmail) and Make organisation. There is no server of ours, no database, no public endpoint.

| Risk | Control |
|---|---|
| Secrets or identifiers published by mistake | `habit-manager.json` (raw export) is git-ignored; `make/` holds placeholders only; `evals/suite-privacy.js` scans every public file for e-mails, Google file ids, Make connection ids, tokens and private keys, and proves it can detect a planted leak. |
| Over-broad credentials | Make uses OAuth connections the owner created; nothing in this repository stores or requests a password, API key or token. |
| Prompt injection through form answers | The form has numeric fields only; the AI prompt contains numbers and dates computed by Make, never free text from a respondent. |
| Garbage or hostile values | Values outside valid ranges are dropped in Make (filter) and rejected in the reference core before any average. |
| AI says something harmful or false | The prompt forbids medical claims and invented numbers, caps length at 130 words; the quality gate checks captured answers. |
| Accidental live runs | Nothing here calls Make, sends mail or edits a sheet. The scenario was left **inactive**; applying blueprint v2 to it needs the owner's explicit approval. |
| Paid services | None used. Video, music and images are rendered locally. |
| Dependencies | The code has **no runtime dependencies**. Dev tooling is Node's built-in test runner. |

## Operational notes
- Keep the Google Form's responses sheet private. Share nothing publicly.
- Remove the test rows currently in the sheet before real use.
- If a key or connection ID ever appears in a commit, rotate/re-authorise the connection and rewrite history before publishing.

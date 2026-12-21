'use strict';
/**
 * Privacy / secrets scan over everything that is meant to be public.
 * Fails on real e-mail addresses, Google file ids, Make connection numbers, tokens and keys.
 */
const fs = require('fs');
const path = require('path');

const PUBLIC_DIRS = ['demo', 'src', 'evals', 'tests', 'make', 'docs', 'scripts', 'video/src'];
const PUBLIC_FILES = ['README.md', 'package.json'];
const SKIP = new Set(['node_modules', 'results', 'renders', '.cache']);
const TEXT = /\.(js|json|md|html|css|svg|txt|yml|yaml)$/i;
const ALLOWED_EMAIL = /@(example\.com|example\.org|users\.noreply\.github\.com)$/i;

function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (TEXT.test(e.name)) out.push(p);
  }
}

const PATTERNS = [
  { id: 'real-email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, ok: (m) => ALLOWED_EMAIL.test(m) },
  { id: 'google-file-id', re: /\b1[A-Za-z0-9_-]{43}\b/g, ok: () => false },
  { id: 'make-connection-id', re: /"(?:__IMTCONN__|makeConnectionId)"\s*:\s*\d+/g, ok: () => false },
  { id: 'api-key-or-token', re: /\b(?:(?:ghp_|gho_|github_pat_|xox[bap]-)[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,})/g, ok: () => false },
  { id: 'private-key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g, ok: () => false },
  { id: 'form-or-sheet-url', re: /docs\.google\.com\/(?:forms|spreadsheets)\/d\/(?!<)[A-Za-z0-9_-]{20,}/g, ok: () => false },
];

module.exports = ({ record, ROOT }) => {
  const files = [];
  for (const d of PUBLIC_DIRS) walk(path.join(ROOT, d), files);
  for (const f of PUBLIC_FILES) if (fs.existsSync(path.join(ROOT, f))) files.push(path.join(ROOT, f));
  const hits = [];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    for (const p of PATTERNS) {
      for (const m of text.matchAll(p.re)) if (!p.ok(m[0])) hits.push(`${path.relative(ROOT, file)}: ${p.id}`);
    }
  }
  record('privacy', 'no-secrets-or-personal-ids', hits.length === 0, hits.length ? [...new Set(hits)].join('; ') : `${files.length} public files scanned, nothing found`);

  const ignore = fs.existsSync(path.join(ROOT, '.gitignore')) ? fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8') : '';
  record('privacy', 'raw-export-is-gitignored', /^\/habit-manager\.json$/m.test(ignore), 'habit-manager.json (real ids) is excluded from git');

  // the scanner must be able to see a leak: self-test with a planted, fictional one
  const planted = 'contact: someone' + '@' + 'gmail.com';
  const caught = PATTERNS.some((p) => [...planted.matchAll(p.re)].some((m) => !p.ok(m[0])));
  record('privacy', 'scanner-detects-a-planted-leak', caught, 'negative control');
};

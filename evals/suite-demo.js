'use strict';
/**
 * The interactive demo must run the SAME rules as the tests, stay offline, and carry the credit.
 * Looks at demo/index.html (private repo) or docs/index.html (public repo).
 */
const fs = require('fs');
const path = require('path');

module.exports = ({ record, ROOT }) => {
  const candidates = [path.join(ROOT, 'docs', 'index.html'), path.join(ROOT, 'demo', 'index.html')];
  const file = candidates.find((f) => fs.existsSync(f));
  if (!file) return;
  const html = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file);
  const check = (id, ok, detail) => record('demo', id, ok, detail);

  const urls = [...html.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map((m) => m[0]);
  const bad = urls.filter((u) => !u.startsWith('https://hodaya73-prog.github.io/AI-Personal-Habit-Coach/'));
  check('no-external-requests', bad.length === 0 && !/<script[^>]+src=["']https?:|<link[^>]+href=["']https?:/i.test(html), bad.join(', ') || `${rel}: only own-page meta URLs`);
  check('no-network-or-storage-apis', !/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB)\b|document\.cookie/.test(html), 'no fetch, storage or cookies');
  check('uses-shared-core', /src\/habit-core\.js/.test(html) && /src\/rec-lint\.js/.test(html) && /src\/cases\.js/.test(html) && /HabitCore/.test(html), 'loads the same core, lint and cases as the tests');
  check('credit-line', html.includes('Hodaya Kakun | AI &amp; Automation'), 'credit present');
  check('no-logo', !/<img\b/i.test(html) && !/sAImplicity/i.test(html), 'no image or logo element');
  check('fictional-notice', /fictional/i.test(html), 'says the data is fictional');
  check('social-meta', ['og:title', 'og:description', 'og:image', 'twitter:card'].every((k) => html.includes(k)), 'Open Graph + Twitter card');
  check('palette', ['#FBF4E4', '#C9A24B', '#141414'].every((c) => html.toUpperCase().includes(c.toUpperCase())), 'cream, gold, black');
  check('no-innerhtml', !/\.innerHTML\s*=/.test(html), 'editable text is never inserted as HTML');

  const copies = ['habit-core.js', 'rec-lint.js'];
  const dir = path.join(ROOT, 'docs', 'src');
  if (fs.existsSync(dir)) {
    for (const f of copies) check(`copy-identical-${f}`, fs.readFileSync(path.join(dir, f), 'utf8') === fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), `docs/src/${f} equals src/${f}`);
    check('copy-identical-cases.js', fs.readFileSync(path.join(dir, 'cases.js'), 'utf8') === fs.readFileSync(path.join(ROOT, 'evals', 'cases.js'), 'utf8'), 'docs/src/cases.js equals evals/cases.js');
  }
};

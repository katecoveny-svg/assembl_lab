// Fails when the homepage's index.html names a local file that the reviewed allowlist (public-files.json) does not ship,
// so a merge can never publish a homepage with missing pictures or scripts.
import { readFileSync } from 'node:fs';
import { agencyCopy } from './agency-copy.mjs';
const { files } = JSON.parse(readFileSync(new URL('./public-files.json', import.meta.url), 'utf8'));
// check agency-home/index.html, the page actually shipped as index.html, the showcase, the r12 journey kept at /journey2/ and its house embed
const pages = [...new Set(['agency-home/index.html', files['index.html'], files['showcase/index.html'], files['journey2/index.html'], files['journey2/house.html']].filter(Boolean))];
const html = pages.map(p => {
  const source = readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
  return p === files['index.html'] ? agencyCopy(source) : source;
}).join('\n');
const shipped = new Set(Object.keys(files));
const refs = [...html.matchAll(/\b(?:src|href|poster|data-src|srcset)="(?!https?:|\/\/|#|mailto:|tel:|data:)\.?\/?([^"?# ]+)/g)].map(m => m[1]).filter(r => r && !r.endsWith('/'));
const renamed = { 'home.css': 'agency.css', 'home.js': 'agency.js' };
const missing = [...new Set(refs)].filter(r => !shipped.has(renamed[r] ?? r) && !shipped.has(r));
if (missing.length) { console.error('Named by a shipped homepage page (' + pages.join(', ') + ') but not in public-files.json:\n  ' + missing.join('\n  ')); process.exit(1); }
console.log(`All ${new Set(refs).size} local files named by the homepage are shipped.`);

// Fails when the homepage's index.html names a local file that the reviewed allowlist (public-files.json) does not ship,
// so a merge can never publish a homepage with missing pictures or scripts.
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const { files } = JSON.parse(readFileSync(new URL('./public-files.json', import.meta.url), 'utf8'));
const shipped = new Set(Object.keys(files));
const refs = [...html.matchAll(/\b(?:src|href|poster|data-src)="(?!https?:|\/\/|#|mailto:|tel:|data:)\.?\/?([^"?#]+)/g)].map(m => m[1]).filter(r => r && !r.endsWith('/'));
const renamed = { 'home.css': 'agency.css', 'home.js': 'agency.js' };
const missing = [...new Set(refs)].filter(r => !shipped.has(renamed[r] ?? r) && !shipped.has(r));
if (missing.length) { console.error('Named in agency-home/index.html but not in public-files.json:\n  ' + missing.join('\n  ')); process.exit(1); }
console.log(`All ${new Set(refs).size} local files named by the homepage are shipped.`);

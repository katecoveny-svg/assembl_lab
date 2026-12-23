// Stops a broken homepage from being published.
//
// On 12 Dec 2026 two homepage branches each bumped the cache key. Git merged them into two copies of an import and of
// `const V` in showcase/main.js, and two main.js script tags in index.html. The file no longer parsed, so the 3D journey
// could not start, and that went live for about 80 minutes. This check runs first in cf-pages-build.mjs: if it fails the
// build fails, and Cloudflare keeps serving the last good version.
//
// It checks: every showcase module parses as an ES module; index.html loads main.js once and showcase.css once.
import { readFileSync, writeFileSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const show = resolve(here, '../showcase');
const problems = [];

// 1. every module parses (node --check reads a file as a module only when it ends in .mjs, so check a copy)
// tools.js is the page the homepage serves today, and moonrise/ is its opening scene: on 24 Dec 2026 a twice-declared name in tools.js
// passed this check because only main.js and world/ were read.
const modules = ['main.js', 'tools.js', ...readdirSync(join(show, 'world')).filter((f) => f.endsWith('.js')).map((f) => `world/${f}`), ...readdirSync(join(show, 'moonrise')).filter((f) => f.endsWith('.js') && !f.endsWith('.min.js')).map((f) => `moonrise/${f}`)];
const tmp = mkdtempSync(join(tmpdir(), 'assembl-home-syntax-'));
try {
  for (const rel of modules) {
    const copy = join(tmp, rel.replace(/[\\/]/g, '__').replace(/\.js$/, '.mjs'));
    writeFileSync(copy, readFileSync(join(show, rel)));
    try {
      execFileSync(process.execPath, ['--check', copy], { stdio: 'pipe' });
    } catch (e) {
      const msg = String(e.stderr || e.message).split('\n').filter((l) => l.trim()).slice(0, 6).join('\n    ').replaceAll(copy, `showcase/${rel}`);
      problems.push(`showcase/${rel} does not parse:\n    ${msg}`);
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// 2. the page loads the journey and its stylesheet exactly once
const html = readFileSync(join(show, 'index.html'), 'utf8');
const count = (re) => (html.match(re) || []).length;
const scripts = count(/<script\b[^>]*\bsrc="\/showcase\/main\.js[^"]*"/g);
const sheets = count(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="\/showcase\/showcase\.css[^"]*"/g);
if (scripts !== 1) problems.push(`showcase/index.html loads /showcase/main.js ${scripts} times (must be exactly 1)`);
if (sheets !== 1) problems.push(`showcase/index.html links /showcase/showcase.css ${sheets} times (must be exactly 1)`);

if (problems.length) {
  console.error('Homepage syntax check FAILED. Nothing is published.\n');
  for (const p of problems) console.error('  - ' + p + '\n');
  process.exit(1);
}
console.log(`Homepage syntax check passed: ${modules.length} modules parse; main.js and showcase.css are each loaded once.`);

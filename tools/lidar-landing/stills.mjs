#!/usr/bin/env node
// Step 4 of the LiDAR landing bake: render the flight's stills from the live page, so the posters match what the page
// draws. Serves the repo from disk on https://x.local (no web server, no network: every other host is refused) and
// opens the lab home in headless Chromium with a software GPU. Writes:
//   landing/still-wide.webp        1440 x 900, the opening view (the poster behind the 3D on wide screens, og:image)
//   landing/still-tall.webp        390 x 844 at 2x, the opening view on a phone
//   landing/pulse.webp             720 x 450, the explainer's pulse at the one tree (the "What is LiDAR?" panel's figure)
//   catalogue/shots/flight.webp    800 x 514, the catalogue card (over the Domain's canopy)
//
//   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node tools/lidar-landing/stills.mjs [repo] [only,...]
//
// Needs Playwright (an install outside the repo: set PLAYWRIGHT to its index.mjs) and python3 with Pillow (as pack.py).
// FONTS=<dir> serves the page's Google Fonts from a local copy (fonts.css plus each font file, named by its gstatic path
// with / as _); without it the words in the stills fall back to system fonts. A software GPU is slow: a minute or two each.
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
const ONLY = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const { chromium } = await import(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright/index.mjs');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.bin': 'application/octet-stream', '.svg': 'image/svg+xml' };
// the explainer's figure: the picture and the tree's own tags only
const XP_ONLY = `.top, .fl__title, .fl__tail, .fl__about-chip, .fl__live, .fl__src, .fl__readout, .fl__cue, .fl__pin::after { display: none !important; }`;

const JOBS = [
  { id: 'wide', out: 'landing/still-wide.webp', view: { width: 1440, height: 900 }, dpr: 1, url: '/?still=0&poster', q: 80 },
  { id: 'tall', out: 'landing/still-tall.webp', view: { width: 390, height: 844 }, dpr: 2, mobile: true, url: '/?still=0&poster', q: 78 },
  { id: 'pulse', out: 'landing/pulse.webp', view: { width: 1440, height: 900 }, dpr: 1, url: '/?still=1&pulse=99', css: XP_ONLY, crop: [470, 214, 1190, 664], size: [720, 450], q: 80 },
  { id: 'card', out: 'catalogue/shots/flight.webp', view: { width: 800, height: 514 }, dpr: 1, url: '/?still=0.5&poster', q: 76, maxBytes: 100 * 1024 },
];

const work = mkdtempSync(join(tmpdir(), 'lidar-stills-'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const job of JOBS) {
    if (ONLY && !ONLY.has(job.id)) continue;
    const ctx = await browser.newContext({ viewport: job.view, deviceScaleFactor: job.dpr, isMobile: !!job.mobile, hasTouch: !!job.mobile });
    await ctx.route('https://x.local/**', (route) => {
      let f = join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
      if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
      if (!existsSync(f)) return route.fulfill({ status: 404, body: 'not found' });
      route.fulfill({ status: 200, body: readFileSync(f), headers: { 'content-type': TYPES[extname(f)] || 'application/octet-stream' } });
    });
    const F = process.env.FONTS;
    if (F) {
      await ctx.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, body: readFileSync(join(F, 'fonts.css')), headers: { 'content-type': 'text/css', 'access-control-allow-origin': '*' } }));
      await ctx.route('https://fonts.gstatic.com/**', (r) => { const f = join(F, new URL(r.request().url()).pathname.slice(1).replace(/\//g, '_')); return existsSync(f) ? r.fulfill({ status: 200, body: readFileSync(f), headers: { 'content-type': 'font/woff2', 'access-control-allow-origin': '*' } }) : r.abort(); });
    }
    await ctx.route(F ? /^https?:\/\/(?!x\.local|fonts\.googleapis\.com|fonts\.gstatic\.com)/ : /^https?:\/\/(?!x\.local)/, (r) => r.abort());
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`https://x.local${job.url}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.stillReady, null, { timeout: 300000 });
    if (job.css) { await page.addStyleTag({ content: job.css }); await page.waitForTimeout(300); }
    const png = join(work, `${job.id}.png`);
    await page.screenshot({ path: png });
    await ctx.close();
    if (errors.length) console.warn(job.id, 'console errors:', errors.slice(0, 5));
    // encode with Pillow: crop and size if asked, then the quality that fits the byte limit
    const py = `import sys, os; from PIL import Image; null = None
im = Image.open(sys.argv[1]).convert('RGB'); crop = ${JSON.stringify(job.crop || null)}; size = ${JSON.stringify(job.size || null)}
if crop: im = im.crop(tuple(crop))
if size: im = im.resize(tuple(size), Image.LANCZOS)
q = ${job.q}; lim = ${job.maxBytes || 0}
while True:
    im.save(sys.argv[2], 'WEBP', quality=q, method=6)
    if not lim or os.path.getsize(sys.argv[2]) <= lim or q <= 40: break
    q -= 4
print(im.size, os.path.getsize(sys.argv[2]), 'q', q)`;
    const out = join(ROOT, job.out);
    console.log(job.id, execFileSync('python3', ['-I', '-c', py, png, out]).toString().trim(), '→', job.out);
  }
} finally {
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}

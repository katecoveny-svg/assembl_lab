// Shared by stills.mjs and verify.mjs: open the lab from this checkout in Playwright, served from disk at
// https://x.local/ (a secure context), with every other host refused. Fonts come from FONTS_DIR if set
// (InstrumentSans-VF.ttf, IBMPlexMono-Regular.ttf), otherwise the system fallbacks are used.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const PW = process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs';
const { chromium, webkit, devices } = await import(PW);
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mjs': 'text/javascript', '.bin': 'application/octet-stream' };
const FONTS = process.env.FONTS_DIR;
export async function open({ engine = 'chromium', phone = false, viewport = { width: 1400, height: 900 }, tz = 'Pacific/Auckland', reduce = false, js = true, dpr = 1 } = {}) {
  const browser = await (engine === 'webkit' ? webkit : chromium).launch({ args: engine === 'chromium' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [] });
  const ctx = await browser.newContext({ ...(phone ? devices['iPhone 15'] : { viewport, deviceScaleFactor: dpr }), timezoneId: tz, locale: 'en-NZ', reducedMotion: reduce ? 'reduce' : 'no-preference', javaScriptEnabled: js });
  await ctx.route('https://x.local/**', (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname);
    let f = p.startsWith('/__fonts/') && FONTS ? join(FONTS, p.slice(9)) : join(ROOT, p);
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) return route.fulfill({ status: 404, body: 'not found' });
    route.fulfill({ status: 200, body: readFileSync(f), headers: { 'content-type': TYPES[extname(f)] || 'application/octet-stream' } });
  });
  await ctx.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, headers: { 'content-type': 'text/css' }, body: FONTS ? "@font-face{font-family:'Instrument Sans';font-weight:400 700;src:url(https://x.local/__fonts/InstrumentSans-VF.ttf)}@font-face{font-family:'IBM Plex Mono';font-weight:400 500;src:url(https://x.local/__fonts/IBMPlexMono-Regular.ttf)}" : '' }));
  await ctx.route(/^https?:\/\/(?!x\.local|fonts\.googleapis\.com)/, (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return { browser, page, errors };
}

// Every tool opens on a picture of itself. The browser must ask for that picture before the 3D code, or the page is blank while a megabyte arrives.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('../../', import.meta.url).pathname, skip = /^(node_modules|agency-home-dist|\.git|tests|docs)$/;
const pages = []; (function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (skip.test(e.name)) continue; const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) { const s = fs.readFileSync(p, 'utf8'), h = s.match(/<html[^>]*>/)?.[0] ?? ''; if (/class="[^"]*\bquiet\b/.test(h) && /--still:/.test(h)) pages.push([path.relative(root, p), s, h]); } } })(root);

test('the opening picture is asked for first, in the shape of the screen', () => {
  assert.ok(pages.length >= 11, String(pages.length));
  for (const [name, s, h] of pages) {
    for (const [key, media] of [['still', 'min'], ['tall', 'max']]) {
      const url = h.match(new RegExp('--' + key + ':\\s*url\\(([^)]*)\\)'))?.[1]; if (!url) continue;
      assert.ok(fs.existsSync(path.join(root, url.split('?')[0])), name + ' ' + url);
      const link = '<link rel="preload" as="image" href="' + url + '" media="(' + media + '-aspect-ratio:4/5)" fetchpriority="high">', at = s.indexOf(link);
      assert.ok(at > 0, name + ' does not ask for ' + url);
      for (const later of ['rel="modulepreload"', '<script type="module"', '<script src=']) { const i = s.indexOf(later); assert.ok(i < 0 || i > at, name + ': ' + later + ' comes before the picture'); }
    }
  }
});

test('a tool asks for itself again when one of its files goes missing on the way, ahead of everything else, and only so often', async () => {
  const { tools, put, line } = await import('../../tools/quiet/again.mjs'), all = tools(); assert.ok(all.length >= 24, String(all.length));
  for (const p of all) { const s = fs.readFileSync(p, 'utf8'), at = s.indexOf(line()), name = path.relative(root, p); assert.ok(at > 0, name + ': run node tools/quiet/again.mjs'); assert.equal(put(s), s, name); for (const later of ['<script src', '<script type="module"', '<link ']) { const i = s.indexOf(later); assert.ok(i < 0 || i > at, name + ': ' + later); } }
  // played out: a missing script, a missing icon, a stranger's script, and the same page over and over
  const told = [], heard = {}, box = {}, run = () => new Function('window', 'location', 'sessionStorage', 'addEventListener', 'setTimeout', line().replace(/<\/?script>/g, ''))(win, { pathname: '/x/', origin: 'https://lab.assembl.co.nz', reload: () => told.push('again') }, box, (n, f) => { heard[n] = f; }, (f, ms) => { if (ms < 15000) { told.push(ms); f(); } }), win = {};
  run(); const lost = (tagName, src, rel) => heard.error({ target: { tagName, src, rel } }), here = 'https://lab.assembl.co.nz/a.js';
  lost('LINK', here, 'icon'); lost('SCRIPT', 'https://elsewhere.example/a.js'); lost('SCRIPT', 'https://lab.assembl.co.nz/cdn-cgi/a.js'); lost('IMG', here); assert.equal(told.length, 0);
  for (let i = 0; i < 6; i++) lost(i % 2 ? 'LINK' : 'SCRIPT', here, i % 2 ? 'stylesheet' : undefined); assert.deepEqual(told, [900, 'again', 3000, 'again', 9000, 'again']); assert.equal(win.again(), false);
});

test('old addresses open what took their place, and everything under them still answers', async () => {
  const { onRequest } = await import('../../functions/_middleware.js'), ask = async (p) => { const r = await onRequest({ request: new Request('https://lab.assembl.co.nz' + p), next: async () => new Response('here'), env: {} }); return r.status + ' ' + (r.headers.get('location')?.replace('https://lab.assembl.co.nz', '') ?? ''); };
  for (const p of ['/showrooms/coastal-house', '/showrooms/coastal-house/', '/showrooms/coastal-house/index.html', '/showrooms/coastal-house/?item=2']) assert.equal(await ask(p), '302 /showrooms/coastal-house/specification/', p);
  for (const p of ['/showrooms/coastal-house/specification/', '/showrooms/coastal-house/day.webp', '/showrooms/ridge/']) assert.equal(await ask(p), '200 ', p);
  assert.equal(await ask('/nothing-made-up/'), '302 /plan-studio/twins/drop/');
  assert.equal(await ask('/manu/hero/'), '302 /manu/tui/');
});

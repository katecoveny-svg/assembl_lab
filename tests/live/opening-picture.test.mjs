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

// Homepage review. These checks also run with no browser or network connection.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
const navLinks = ['#tools', '#field-guides', 'https://www.assembl.co.nz/#services'];
const toolCards = [
  '/auckland/live/?view=3d',
  '/roof-solar/',
  '/moss-and-rain/',
  '/manu/',
];
const previewCards = [
  '/plan-studio/twins/16a/',
  '/auckland/live/',
  '/roof-solar/',
  'https://assembl-waitemata-tides.pages.dev/',
];
const hrefs = markup => [...markup.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(match => match[1]);

test('the primary navigation and tool cards point to valid destinations', () => {
  const nav = html.match(/<nav aria-label="Main navigation">([\s\S]*?)<\/nav>/)?.[1];
  assert.deepEqual(hrefs(nav), navLinks);
  assert.deepEqual([...html.matchAll(/<a\b[^>]*class="tool"[^>]*href="([^"]+)"/g)].map(match => match[1]), toolCards);
  const articleTools = [...html.matchAll(/<article class="tool">[\s\S]*?<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(articleTools, previewCards);
  for (const href of hrefs(html).filter(url => url.startsWith('/'))) {
    const pathname = new URL(href, 'http://localhost/').pathname;
    const rel = pathname === '/' ? 'index.html' : '.' + pathname.replace(/\/?$/, '/') + 'index.html';
    assert.ok(fs.existsSync(new URL(rel, root)), pathname);
  }
});

test('the skip target, planting rail, and architecture entries remain usable without JavaScript', () => {
  assert.match(html, /class="skip" href="#main"/);
  assert.match(html, /<main\b[^>]*id="main"[^>]*tabindex="-1"/);
  for (const href of ['/architecture/#/planting', '#tools', '/plan-studio/twins/16a/', '/nz-planting-studio/']) {
    assert.ok(hrefs(html).includes(href), href);
  }
});

test('the lead and card images inside main have intrinsic dimensions and alternatives', () => {
  const mainHtml = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
  const images = mainHtml.match(/<img\b[^>]*>/g) ?? [];
  assert.equal(images.length, 10);
  for (const image of images) {
    const src = image.match(/src="([^"]+)"/)?.[1];
    assert.ok(src, 'image has src');
    if (src.startsWith('/')) {
      assert.ok(fs.statSync(new URL('.' + src, root)).size > 2000, src);
    }
    assert.match(image, /width="\d+"/);
    assert.match(image, /height="\d+"/);
    assert.match(image, /alt="[^"]+"/);
  }
  assert.ok(fs.statSync(new URL('./lab/v3/wordmark.png', root)).size > 500);
});

test('the front page pairs progressive module enhancements with static fallbacks and keeps the Manu entry', () => {
  assert.match(html, /src="\/lab\/v3\/planting-entry\.js[^"]*"\s+type="module"/);
  assert.match(html, /src="\/lab\/v3\/tide-choice\.mjs[^"]*"\s+type="module"/);
  assert.match(html, /<picture>[\s\S]*garden-walk-wide\.webp/);
  assert.match(html, /water-plate\.webp/);
  assert.ok(fs.existsSync(new URL('manu/index.html', root)));
});

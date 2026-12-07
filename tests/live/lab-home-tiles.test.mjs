// Homepage review. These checks also run with no browser or network connection.
// Since Dec 2026 the home is one short page: the LiDAR flight as a one-screen daylight hero (landing/flight.js over static
// files baked into /landing/), then ONE set of tool cards built from catalogue/tools.json by tools/catalogue/build.mjs
// (the generated rows between the index markers, given their card look by landing/landing.css), then a plum close with
// the credits folded away. The checks keep the earlier intent: every link valid, a working skip link, usable without
// JavaScript, every image with dimensions and an alternative, the Manu entry, the LINZ attribution the licence requires,
// and the old front page's doors kept open.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
const data = JSON.parse(fs.readFileSync(new URL('catalogue/tools.json', root), 'utf8'));
const meta = JSON.parse(fs.readFileSync(new URL('landing/meta.json', root), 'utf8'));
const mainHtml = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
const hrefs = markup => [...markup.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(match => match[1]);
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
const legacyDoors = [
  '/auckland/live/?view=3d', '/roof-solar/', '/manu/', '/plan-studio/twins/16a/', '/auckland/live/',
  'https://assembl-waitemata-tides.pages.dev/', '/nz-planting-studio/', '/architecture/#/planting', '/waitemata-tides/tables/',
];
const resolves = pathname => {
  const p = decodeURIComponent(pathname);
  const candidates = p === '/' ? ['index.html'] : p.endsWith('/') ? ['.' + p + 'index.html'] : ['.' + p, '.' + p + '.html', '.' + p + '/index.html'];
  return candidates.some(rel => fs.existsSync(new URL(rel, root)) && fs.statSync(new URL(rel, root)).isFile());
};

test('navigation and the tool cards point to valid destinations', () => {
  const nav = html.match(/<nav\b[^>]*aria-label="Main navigation"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.deepEqual(hrefs(nav), ['#index', '/catalogue/', 'https://www.assembl.co.nz/']);
  for (const href of hrefs(html).filter(url => url.startsWith('#'))) assert.ok(ids.has(href.slice(1)), `in-page target ${href}`);
  // one index row per tool in the shared list, in its order
  const rows = [...mainHtml.matchAll(/<a class="ix__link" href="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(rows, data.tools.map(tool => tool.url));
  // curated: only the best, ready tools are listed; the rest wait in the archive on /catalogue/
  assert.ok(rows.length >= 8 && rows.length <= 25, `the index lists a short curated set (${rows.length})`);
  assert.equal(new Set(rows).size, rows.length, 'no tool is listed twice');
  assert.ok(Array.isArray(data.archive) && data.archive.length > 0, 'archived pages are recorded');
  for (const a of data.archive) assert.ok(!rows.includes(a.url), `archived page not listed: ${a.url}`);
  const cat = fs.readFileSync(new URL('catalogue/index.html', root), 'utf8');
  for (const a of data.archive) assert.ok(cat.includes(`href="${a.url}"`), `archive keeps ${a.url} reachable`);
  // one bird card, one Auckland Live, one yacht at most
  assert.equal(rows.filter((u) => u.startsWith('/manu/')).length, 1, 'native birds listed once');
  assert.ok(!rows.includes('/auckland/live/bus-live-3d'), 'one Auckland Live entry');
  // one tool section only: the separate studios grid and the flight's tool callouts are gone, so nothing is shown twice
  assert.ok(!mainHtml.includes('hl__card') && !html.includes('highlights:start'), 'no second listing of the tools');
  assert.ok(!/<article class="co\b/.test(html), 'no tool callouts inside the flight');
  for (const u of new Set(hrefs(mainHtml).filter((h) => rows.includes(h)))) assert.equal(hrefs(mainHtml).filter((h) => h === u).length, 1, `one door to ${u} in main`);
  assert.ok(!html.includes('theatre.js'), 'the old four-tab theatre is gone');
  // the hero offers one primary button to the tools and one way back to assembl.co.nz; the close has one button
  const hero = html.match(/<div class="fl__title[^"]*">([\s\S]*?)<\/div>/)?.[1] ?? '';
  assert.deepEqual(hrefs(hero), ['#index', 'https://www.assembl.co.nz/']);
  assert.deepEqual(hrefs(html.match(/<div class="chap-actions close__go">([\s\S]*?)<\/div>/)?.[1] ?? ''), ['https://assembl.co.nz/#start']);
  // the flight ends at the one tree baked into meta.json
  assert.ok(meta.places.tree && meta.tree, 'the tree is baked');
  for (const door of legacyDoors) assert.ok(hrefs(html).includes(door), `old front page door kept: ${door}`);
  for (const href of hrefs(html).filter(url => url.startsWith('/'))) {
    assert.ok(resolves(new URL(href, 'http://localhost/').pathname), href);
  }
});

test('the skip target and the flight stay usable without JavaScript', () => {
  const skip = html.match(/<a class="skip" href="#([^"]+)"/)?.[1];
  assert.ok(skip && html.indexOf('class="skip"') < html.indexOf('<header'));
  assert.match(html, new RegExp(`<[a-z]+\\b[^>]*id="${skip}"[^>]*tabindex="-1"`));
  assert.match(html, /<main\b[^>]*id="main"/);
  for (const id of ['tools', 'field-guides', 'flight', 'index']) assert.ok(ids.has(id), `#${id}`);
  // the flight is enhanced only under .js, and a timer gives the page back if the module never runs
  assert.match(html, /classList\.add\('js'\)[^<]*flightReady[^<]*classList\.remove\('js'\)/);
  const css = fs.readFileSync(new URL('landing/landing.css', root), 'utf8');
  assert.match(css, /html:not\(\.js\) \.fl \{ height: auto; \}/);
  const start = html.indexOf('<!-- index:start -->'), end = html.indexOf('<!-- index:end -->');
  assert.ok(start > 0 && end > start, 'the static index is built into the page');
  // motion is scroll-tied on native scroll: no smooth-scroll library takes the wheel, and reduced motion gets one still screen
  assert.ok(!/lenis/i.test(html), 'native scroll only');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.fl \{ height: 100svh; \}/);
  const cards = fs.readFileSync(new URL('landing/cards.js', root), 'utf8');
  assert.match(cards, /prefers-reduced-motion: reduce/);
});

test('images in main have dimensions and alternatives; the posters and baked files exist', () => {
  const images = mainHtml.match(/<img\b[^>]*>/g) ?? [];
  assert.ok(images.length > 10);
  for (const image of images) {
    const src = image.match(/src="([^"]+)"/)?.[1];
    assert.ok(src, 'image has src');
    if (src.startsWith('/')) assert.ok(fs.statSync(new URL('.' + src, root)).size > 2000, src);
    assert.match(image, /width="\d+"/); assert.match(image, /height="\d+"/); assert.match(image, /alt="[^"]+"/);
  }
  assert.ok(html.indexOf('/lab/ui/assembl-lab.css') > 0 && html.indexOf('/lab/ui/assembl-lab.css') < html.indexOf('/landing/landing.css'), 'the shared lab stylesheet loads first');
  assert.ok(fs.statSync(new URL('lab/ui/assembl-lab.css', root)).size > 2000);
  for (const f of ['still-wide.webp', 'still-tall.webp', 'flight.js', 'cards.js', 'landing.css']) assert.ok(fs.statSync(new URL('landing/' + f, root)).size > 2000, f);
  for (const g of Object.keys(meta.grids)) for (const part of ['-h.bin', '-o.bin']) assert.ok(fs.existsSync(new URL(`landing/${g}${part}`, root)), g + part);
  assert.match(html, /<a class="brand[^"]*" href="\/"[^>]*>assembl<span class="dot">\.<\/span>/, 'the lowercase wordmark heads the page');
});

test('LINZ attribution (CC BY 4.0) is on the page, and Manu stays on the front page', () => {
  assert.match(html, /class="fl__src[^"]*">[^<]*LINZ[^<]*CC BY 4\.0/);
  assert.match(html, /Creative Commons Attribution 4\.0/);
  assert.match(html, /Toitū Te Whenua LINZ/);
  assert.match(html, /Drawn live in your browser\. Not a photograph\./);
  // the full credits sit in a collapsed "Data sources" fold in the close
  assert.match(html, /<details class="fold">\s*<summary[^>]*>Data sources<\/summary>[\s\S]*?Creative Commons Attribution 4\.0[\s\S]*?<\/details>/);
  assert.ok(hrefs(html).includes('/manu/'));
  assert.ok(data.tools.some(tool => tool.url === '/manu/' && tool.flagship));
});

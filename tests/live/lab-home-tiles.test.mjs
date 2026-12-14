import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { check, homePage, resolves, entries } from '../../tools/catalogue/library.mjs';

const root = new URL('../../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');
const html = read('index.html');
const catalogue = read('catalogue/index.html');
const js = read('lab/ui/home.js');
const data = JSON.parse(read('catalogue/tools.json'));
const hrefs = markup => [...markup.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(m => m[1]);

test('home opens with the real yacht, then the LINZ flight, without a gallery', () => {
  assert.equal(html, homePage(data));
  assert.deepEqual(check(root.pathname), []);
  const yacht = entries(data).find(t => t.slug === 'yacht');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.ok(html.includes('href="' + yacht.url + '"'));
  assert.ok(html.includes('All tools <span class="tool-total">' + entries(data).length + '</span>'));
  assert.ok(html.includes('src="' + yacht.poster + '"'));
  assert.match(html, /id="boat-view"[\s\S]*id="air-view"/);
  assert.doesNotMatch(html, /data-row|lib-tile|data-index|class="lib-row"/);
  assert.match(html, /<a class="lib-skip" href="\/catalogue\/"/);
  assert.match(html, /href="\/catalogue\/">All tools/);
  assert.match(html, /Pause motion/);
  assert.match(js, /architecture\/yacht\/src\/scene\.mjs/);
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /saveData/);
  for (const t of data.tools) {
    assert.ok(hrefs(catalogue).includes(t.url), t.url);
    for (const a of t.also || []) assert.ok(hrefs(catalogue).includes(a.url), a.url);
  }
  for (const g of data.groups) if (entries(data).some(t => t.group === g.id)) {
    assert.ok(hrefs(catalogue).includes('#shelf-' + g.id));
    assert.ok(catalogue.includes('data-filter="' + g.id + '"'));
  }
});

test('standalone flight, old bookmarks and direct links survive', () => {
  assert.match(html, /'#flight'[\s\S]*'#lidar-about'[\s\S]*location\.replace\('\/tamaki-from-the-air\/'/);
  assert.match(html, /location\.replace\('\/catalogue\/' \+ location\.search \+ location\.hash/);
  assert.ok(hrefs(html).includes('https://www.assembl.co.nz/'));
  for (const url of hrefs(html).filter(h => h.startsWith('/'))) assert.ok(resolves(root.pathname,url),url);
  for (const url of hrefs(html).filter(h => h.startsWith('#'))) assert.ok(html.includes('id="' + url.slice(1) + '"'),url);
  for (const url of ['/roof-solar/','/manu/','/plan-studio/twins/16a/','/auckland/live/','/waitemata-tides/tables/','/tamaki-from-the-air/','/catalogue/#archive'])
    assert.ok(hrefs(html + catalogue).includes(url), url);
  const fl = read('tamaki-from-the-air/index.html');
  assert.match(fl, /id="flight"/);
  assert.match(fl, /id="lidar-about"/);
  assert.match(fl, /\/landing\/flight\.js/);
  assert.match(fl, /LINZ[^<]*CC BY 4\.0/);
  assert.match(js, /\/landing\/\?embed=hero/);
  assert.match(js, /assembl-hero-scroll/);
  const meta = JSON.parse(read('landing/meta.json'));
  assert.equal(Math.round((meta.tree.top - meta.tree.ground)*10)/10, meta.tree.height);
  for (const value of [meta.tree.top,meta.tree.ground,meta.tree.height])
    assert.ok(html.includes(value + ' m'));
});

test('home and catalogue images have dimensions, alternatives and real assets', () => {
  const images = html.match(/<img\b[^>]*>/g);
  assert.match(images[0], /fetchpriority="high"/);
  for (const img of images) assert.match(img, /alt="[^"]+"/);
  for (const img of (html + catalogue).match(/<img\b[^>]*>/g)) {
    assert.match(img, /width="\d+"/);
    assert.match(img, /height="\d+"/);
    assert.match(img, /alt="[^"]*"/);
    assert.ok(fs.statSync(new URL('.' + img.match(/src="([^"]+)"/)[1], root)).size > 2000);
  }
  for (const tile of catalogue.match(/<div class="lib-tile"[^>]*>[\s\S]*?<\/div>/g)) {
    assert.equal((tile.match(/<img\b/g) || []).length, 1);
    assert.match(tile, /loading="lazy"/);
  }
  for (const v of catalogue.match(/<video\b[^>]*>/g) ?? []) {
    assert.match(v, /muted/); assert.match(v, /playsinline/);
    assert.match(v, /preload="none"/); assert.doesNotMatch(v, /autoplay/);
  }
});

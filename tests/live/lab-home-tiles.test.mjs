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

test('home is one journey: the yacht, four places to stop with a tool at each, then the rest as a list', () => {
  assert.equal(html, homePage(data));
  assert.deepEqual(check(root.pathname), []);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<h1 id="lab-h">assembl lab\.<\/h1>/);
  const stops = html.match(/<section class="stop"[\s\S]*?<\/section>/g) || [];
  assert.equal(stops.length, 4);
  // Every stop names its tool, links to it, and has a still for when the live scene can't run.
  for (const stop of stops) {
    assert.match(stop, /<h2 id="s\d">[^<]+<\/h2>/);
    assert.equal(hrefs(stop).length, 1);
    assert.match(stop, /<picture class="still">[\s\S]*<img\b[^>]*alt="[^"]+"/);
  }
  assert.doesNotMatch(html, /have a play/i);
  assert.match(html, /design by Chris Tate, approximate reconstruction/i);
  assert.doesNotMatch(html, /data-row|lib-tile|data-index|class="lib-row"/);
  assert.match(html, /<a class="lib-skip" href="\/catalogue\/"/);
  assert.match(html, /href="\/catalogue\/">All tools/);
  assert.match(html, /Pause motion/);
  assert.match(js, /agency-home\/showcase\/moonrise\/moonrise\.min\.js/);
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

test('the newest five come before the list, three of them films over their own first picture', () => {
  const part = html.match(/<section class="new"[\s\S]*?<\/section>/)[0], list = html.match(/<section class="more"[\s\S]*?<\/section>/)[0];
  assert.ok(html.indexOf(part) < html.indexOf(list));
  assert.match(html, /<a class="go" href="#new">/);
  assert.deepEqual(hrefs(part).sort(), ['/ask-the-house/', '/from-the-rain-up/', '/garden/', '/roof-solar/', '/year-thirty/']);
  for (const url of hrefs(part)) assert.ok(!hrefs(list).includes(url), url);
  const films = [...part.matchAll(/data-film="([a-z]+)"/g)].map(m => m[1]);
  assert.equal(films.length, 3);
  for (const f of films) for (const [end, most] of [['.webp', 3e5], ['-small.webp', 1.2e5], ['.hevc.mp4', 2.6e6], ['.mp4', 2.8e6], ['-small.mp4', 1.6e6]]) {
    const size = fs.statSync(new URL('lab/ui/new/' + f + end, root)).size;
    assert.ok(size > 2000 && size < most, f + end + ' ' + size);
  }
  // They play only while they are seen, never by themselves with reduced motion or on a data saver, and the pause button stops them.
  assert.doesNotMatch(html, /<video|autoplay/);
  assert.match(js, /if\(paused\|\|!f\.seen\)return f\.video\?\.pause\(\)/);
  assert.match(js, /!navigator\.connection\?\.saveData/);
  assert.match(read('lab/ui/home.css'), /\.on-paper:not\(\.films\) \.motion\{visibility:hidden\}/);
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
  assert.match(fl, /src=\"page\.js\?v=/);
  assert.match(fl, /LINZ[^<]*CC BY 4\.0/);
});

test('home and catalogue images have dimensions, alternatives and real assets', () => {
  const images = html.match(/<img\b[^>]*>/g);
  assert.match(images[0], /fetchpriority="high"/);
  // Pictures in the list only repeat the name beside them, so their alternative text is empty.
  for (const img of images.slice(0,5)) assert.match(img, /alt="[^"]+"/);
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

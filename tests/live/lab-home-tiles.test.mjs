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

test('home is one journey: the yacht, four places to stop with a tool at each, then the rest as pictures', () => {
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

test('under the journey is one wall of pictures: the newest nine, then more, each with its name on it and nothing else', () => {
  const wall = html.match(/<section class="wall"[\s\S]*?<\/section>/)[0], [fresh, more] = wall.match(/<ul role="list">[\s\S]*?<\/ul>/g);
  assert.match(html, /<a class="go" href="#new">/);
  assert.deepEqual(hrefs(fresh).sort(), ['/aquarium/', '/ask-the-house/', '/auckland/buses/', '/auckland/fireworks/', '/buttons/', '/garden/', '/manu/piwakawaka/', '/roof-solar/', '/slow-light/']);
  for (const url of hrefs(fresh)) assert.ok(!hrefs(more).includes(url), url);
  for (const li of (fresh + more).match(/<li\b[\s\S]*?<\/li>/g)) {
    assert.match(li, /<span class="film"[^>]*><img\b/);
    const words = li.match(/<strong>([\s\S]*?)<\/strong>/)[1].replace(/<small>[\s\S]*<\/small>/, '').replace(/<[^>]+>/g, '');
    assert.ok(words.split(/\s+/).length <= 5, words);
    assert.doesNotMatch(li, /<p\b/);
  }
  // Every row is full: the widths in each come to twelve.
  for (const ul of [fresh, more]) assert.equal([...ul.matchAll(/--s:(\d+)/g)].reduce((n, m) => n + +m[1], 0) % 12, 0);
  const films = [...wall.matchAll(/data-film="([a-z]+)"/g)].map(m => m[1]);
  assert.ok(films.length >= 3);
  // Everything on it moves, but for the mammograms, and the house whose film is still to come.
  for (const li of (fresh + more).match(/<li\b[\s\S]*?<\/li>/g)) if (!/\/health\/mammograms\/|house=tent/.test(li)) assert.match(li, /data-film="[a-z]+"/, li.slice(0, 90));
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

test('it ends where it began: the evening again behind one question, with a picture of the same view for when it can not be drawn', () => {
  const last = html.match(/<footer class="lib-close"[\s\S]*?<\/footer>/)[0];
  assert.match(last, /What would you like to assembl\?/);
  assert.ok(hrefs(last).includes('/brief/'));
  assert.match(last, /<picture class="still">[\s\S]*last-tall\.webp[\s\S]*last-wide\.webp/);
  assert.match(js, /sea\?0:at/);
  // The licences are on the page still.
  assert.match(html, /<summary>Data sources<\/summary>[\s\S]*CC BY 4\.0/);
});

test('standalone flight, old bookmarks and direct links survive', () => {
  assert.match(html, /'#flight'[\s\S]*'#lidar-about'[\s\S]*location\.replace\('\/tamaki-from-the-air\/'/);
  assert.match(html, /location\.replace\('\/catalogue\/' \+ location\.search \+ location\.hash/);
  assert.ok(hrefs(html).includes('https://www.assembl.co.nz/'));
  for (const url of hrefs(html).filter(h => h.startsWith('/'))) assert.ok(resolves(root.pathname,url),url);
  for (const url of hrefs(html).filter(h => h.startsWith('#'))) assert.ok(html.includes('id="' + url.slice(1) + '"'),url);
  for (const url of ['/roof-solar/','/manu/','/auckland/buses/','/auckland/live/?view=3d','/waitemata-tides/tables/','/tamaki-from-the-air/','/catalogue/#archive'])
    assert.ok(hrefs(html + catalogue).includes(url), url);
  // off the list, still there for anyone who kept the link
  for (const url of ['/plan-studio/twins/16a/','/architecture/house/site','/showrooms/coastal-house/']) assert.ok(resolves(root.pathname,url), url);
  const fl = read('tamaki-from-the-air/index.html');
  assert.match(fl, /id="flight"/);
  assert.match(fl, /id="lidar-about"/);
  assert.match(fl, /src=\"page\.js\?v=/);
  assert.match(fl, /LINZ[^<]*CC BY 4\.0/);
});

test('home and catalogue images have dimensions, alternatives and real assets', () => {
  const images = html.match(/<img\b[^>]*>/g);
  assert.match(images[0], /fetchpriority="high"/);
  // Pictures on the wall only repeat the name on them, so their alternative text is empty.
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

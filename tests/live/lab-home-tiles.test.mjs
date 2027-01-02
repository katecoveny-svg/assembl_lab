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

test('under the journey is one wall of big, sharp pictures, each with its name on it, and only of tools that look real', () => {
  const wall = html.match(/<section class="wall"[\s\S]*?<\/section>/)[0], [list] = wall.match(/<ul role="list">[\s\S]*?<\/ul>/g), {seen} = JSON.parse(read('catalogue/front.json'));
  assert.match(html, /<a class="go" href="#new">/);
  assert.ok(hrefs(list).length >= 10);
  // Nothing stands on a front page until someone has looked at it full size on a real screen (catalogue/front.json).
  const path = u => u.replace(/&amp;/g, '&').split(/[?#]/)[0];
  for (const url of [...hrefs(list), ...hrefs(html).filter(h => /^\/(showrooms|garden|architecture|plan-studio)\//.test(h))]) assert.ok(seen[path(url)], url);
  const home = read('agency-home/showcase/tools.html'), row = home.match(/<ul class="tools"[\s\S]*?<\/ul>/)[0];
  for (const url of hrefs(row).filter(h => h.startsWith('https://lab.'))) assert.ok(seen[path(url.replace('https://lab.assembl.co.nz', ''))], url);
  for (const li of list.match(/<li\b[\s\S]*?<\/li>/g)) {
    assert.match(li, /<span class="film"[^>]*><img\b/);
    const words = li.match(/<strong>([\s\S]*?)<\/strong>/)[1].replace(/<small>[\s\S]*<\/small>/, '').replace(/<[^>]+>/g, '');
    assert.ok(words.split(/\s+/).length <= 5, words);
    assert.doesNotMatch(li, /<p\b/);
  }
  // Every row is full: the widths come to twelve.
  assert.equal([...list.matchAll(/--s:(\d+)/g)].reduce((n, m) => n + +m[1], 0) % 12, 0);
  // A film is at least as sharp as the picture it covers, and small enough to come quickly.
  for (const f of [...wall.matchAll(/data-film="([a-z-]+)"/g)].map(m => m[1])) for (const [end, most] of [['.webp', 4e5], ['-s.webp', 1.6e5], ['.hevc.mp4', 6e6], ['.mp4', 6e6], ['-small.mp4', 2.2e6]]) {
    const size = fs.statSync(new URL('lab/ui/wall/' + f + end, root)).size;
    assert.ok(size > 2000 && size < most, f + end + ' ' + size);
  }
  // The tile as wide as the page has a sharper film for large screens.
  for (const f of [...wall.matchAll(/data-film="([a-z-]+)" data-wide/g)].map(m => m[1])) for (const [end, most] of [['-wide.webp', 5e5], ['-wide.hevc.mp4', 1e7]]) {
    const size = fs.statSync(new URL('lab/ui/wall/' + f + end, root)).size;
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
  assert.ok(hrefs(last).includes('https://www.assembl.co.nz/#ask'));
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
  for (const url of ['/roof-solar/','/manu/','/auckland/buses/','/auckland/live/?view=3d','/waitemata-tides/tables/','/tamaki-from-the-air/'])
    assert.ok(hrefs(html + catalogue).includes(url), url);
  // Earlier versions keep their addresses and are on no list, and an old link to the archive still lands on the page.
  assert.match(catalogue, /id="archive"/);
  for (const a of data.archive.filter(a => !data.more.some(m => m.url === a.url) && !data.tools.some(t => t.url === a.url || (t.also || []).some(x => x.url === a.url)))) assert.ok(!hrefs(catalogue).includes(a.url), a.url);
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

test('search engines and assistants are told about the same tools, at addresses that open', () => {
  const llms = read('llms.txt'), map = read('sitemap.xml'), site = 'https://lab.assembl.co.nz';
  for (const t of data.tools) { assert.ok(llms.includes('](' + site + t.url + ')'), t.url); assert.ok(map.includes('<loc>' + site + t.url.split(/[?#]/)[0] + '</loc>'), t.url); }
  for (const u of [...llms.matchAll(/https:\/\/lab\.assembl\.co\.nz(\/[^\s),]*)/g)].map(m => m[1].replace(/\.$/, '')).filter(u => !u.startsWith('/api/') && u !== '/llms.txt')) assert.ok(resolves(root.pathname, u), u);
  assert.doesNotMatch(llms + read('agency-home/preserved/llms.txt'), /vercel\.app|#faq/); assert.match(read('robots.txt'), /Sitemap: https:\/\/lab\.assembl\.co\.nz\/sitemap\.xml/);
});
test('everything the homepage offers opens something you can use', () => {
  const home = read('agency-home/showcase/tools.html'), list = home.match(/<ul class="tools"[\s\S]*?<\/ul>/)[0]; assert.equal(hrefs(list).length, 7);
  for (const u of hrefs(list)) { assert.ok(u.startsWith('https://lab.assembl.co.nz/'), u); assert.ok(resolves(root.pathname, u.replace('https://lab.assembl.co.nz', '').replace(/&amp;/g, '&')), u); }
  assert.match(list, /href="https:\/\/lab\.assembl\.co\.nz\/sign-off\/"/);
  // Kate, 2 January 2027: a full-service agentic agency, not a 3D studio. The first thing said, the first stop and the first line of the list all say so.
  const text = m => m[1].replace(/<[^>]+>/g, ''), arrival = text(home.match(/<h1[\s\S]*?<\/h1>\s*<p>([\s\S]*?)<\/p>/));
  for (const w of ['agentic agency', 'Strategy', 'campaigns', 'AI agents', '3D tools']) assert.ok(arrival.includes(w), w);
  assert.deepEqual([...home.matchAll(/<div class="say"><h2[^>]*>([^<]*)</g)].map(m => m[1]), ['AI agents.', '3D showrooms.', 'Strategy.', 'Campaigns.']);
  assert.deepEqual([...list.matchAll(/<strong>([^<]*)</g)].slice(0, 2).map(m => m[1]), ['AI agents', 'Campaigns']);
  assert.doesNotMatch(home, /\bAssembl\b/);
});
test('there is one enquiry form, on the homepage, and every way in leads to it', async () => {
  const ask = 'https://www.assembl.co.nz/#ask', { onRequest } = await import('../../functions/_middleware.js');
  for (const u of ['/brief/', '/brief', '/brief/index.html', '/brief/?service=pitch#plan']) {
    const r = await onRequest({ request: new Request('https://lab.assembl.co.nz' + u), next: () => new Response('the old page'), env: {} });
    assert.equal(r.status, 302, u); assert.equal(r.headers.get('location'), ask, u);
  }
  for (const f of ['index.html', 'catalogue/index.html', 'assistant/index.html', 'sign-off/index.html', 'playable-ad/index.html']) { assert.ok(hrefs(read(f)).includes(ask), f); assert.doesNotMatch(read(f), /href="\/brief\//, f); }
  const work = read('agency-home/preserved/work/index.html'); assert.ok(hrefs(work).includes('/#ask')); assert.doesNotMatch(work, /<textarea|mailto:/);
  assert.match(read('agency-home/showcase/tools.html'), /id="ask"[\s\S]{0,160}What should we assembl\?/);
  // They all land below a whole 3D scene, so the picture behind the form has to come first for them.
  assert.match(read('agency-home/showcase/tools.html'), /5-wide\.webp[^\n]*<\/picture>\n\s*<script>[^\n]*ask\|contact\|enquire[^\n]*loading='eager'/); assert.ok(hrefs(read('agency-home/preserved/404.html')).includes('/#ask'));
});

// Homepage review. These checks also run with no browser or network connection.
// Since 2 Dec 2026 the home is the catalogue of every working tool, built from catalogue/tools.json by
// tools/catalogue/build.mjs. The checks keep the earlier intent (every link valid, a working skip link, usable without
// JavaScript, every image with dimensions and an alternative, the Manu entry, enhancements with static fallbacks)
// against that structure, and they still hold the old front page's doors open.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
const data = JSON.parse(fs.readFileSync(new URL('catalogue/tools.json', root), 'utf8'));
const mainHtml = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
const hrefs = markup => [...markup.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(match => match[1]);
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
const navLinks = ['#catalogue', '#start-here', 'https://www.assembl.co.nz/#services'];
// every door the earlier front page had stays on the page
const legacyDoors = [
  '/auckland/live/?view=3d',
  '/roof-solar/',
  '/moss-and-rain/',
  '/manu/',
  '/plan-studio/twins/16a/',
  '/auckland/live/',
  'https://assembl-waitemata-tides.pages.dev/',
  '/nz-planting-studio/',
  '/architecture/#/planting',
  '/waitemata-tides/tables/',
];

// a lab address resolves to a folder's index.html, a page Cloudflare Pages serves without .html, or a file
const resolves = pathname => {
  const p = decodeURIComponent(pathname);
  const candidates = p === '/' ? ['index.html'] : p.endsWith('/') ? ['.' + p + 'index.html'] : ['.' + p, '.' + p + '.html', '.' + p + '/index.html'];
  return candidates.some(rel => fs.existsSync(new URL(rel, root)) && fs.statSync(new URL(rel, root)).isFile());
};

test('the primary navigation and tool cards point to valid destinations', () => {
  const nav = html.match(/<nav aria-label="Main navigation">([\s\S]*?)<\/nav>/)?.[1];
  assert.deepEqual(hrefs(nav), navLinks);
  for (const href of hrefs(html).filter(url => url.startsWith('#'))) assert.ok(ids.has(href.slice(1)), `in-page target ${href}`);
  // one card per tool in the shared list, in its order, each opening that tool
  const cards = [...mainHtml.matchAll(/<a class="card__link" href="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(cards, data.tools.map(tool => tool.url));
  assert.ok(cards.length >= 40, `the catalogue lists the lab's tools (${cards.length})`);
  for (const door of legacyDoors) assert.ok(hrefs(html).includes(door), `old front page door kept: ${door}`);
  for (const href of hrefs(html).filter(url => url.startsWith('/'))) {
    const pathname = new URL(href, 'http://localhost/').pathname;
    assert.ok(resolves(pathname), pathname);
  }
});

test('the skip target, planting rail, and architecture entries remain usable without JavaScript', () => {
  const skip = html.match(/<a class="skip" href="#([^"]+)"/)?.[1];
  assert.ok(skip, 'a skip link comes first');
  assert.ok(html.indexOf('class="skip"') < html.indexOf('<header'), 'the skip link is the first thing in the body');
  assert.match(html, new RegExp(`<[a-z]+\\b[^>]*id="${skip}"[^>]*tabindex="-1"`), 'the skip target takes focus');
  assert.match(html, /<main\b[^>]*id="main"/);
  // the old addresses of the home still land somewhere
  for (const id of ['tools', 'field-guides']) assert.ok(ids.has(id), `#${id} still lands on the page`);
  for (const href of ['/architecture/#/planting', '#tools', '/plan-studio/twins/16a/', '/nz-planting-studio/', '/nz-planting-studio/studio-v9.2']) {
    assert.ok(hrefs(html).includes(href) || ids.has(href.slice(1)), href);
  }
  // with no script every card and its Open link is plain HTML
  const start = html.indexOf('<!-- catalogue:start -->'), end = html.indexOf('<!-- catalogue:end -->');
  assert.ok(start > 0 && end > start, 'the static catalogue is built into the page');
  assert.equal((html.slice(start, end).match(/class="open"/g) || []).length, data.tools.length);
});

test('the lead and card images inside main have intrinsic dimensions and alternatives', () => {
  const images = mainHtml.match(/<img\b[^>]*>/g) ?? [];
  const withStill = data.tools.filter(tool => tool.still).length;
  const heroPlates = (mainHtml.match(/class="hero__plate /g) || []).length;
  assert.ok(heroPlates >= 1, 'the hero shows tools of the lab');
  assert.equal(images.length, withStill + heroPlates, 'one picture per tool still, plus the hero plates');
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
  // below the first screen, pictures wait until they are needed
  const lazy = images.filter(image => /loading="lazy"/.test(image)).length;
  assert.ok(lazy >= images.length - 2, `stills load lazily (${lazy} of ${images.length})`);
  assert.match(html, /<a class="brand" href="\/"[^>]*>assembl<span class="dot">\.<\/span>/, 'the lowercase wordmark heads the page');
});

test('the front page pairs progressive module enhancements with static fallbacks and keeps the Manu entry', () => {
  // the module that re-renders, searches and filters, over the list already in the page
  assert.match(html, /src="\/catalogue\/catalogue\.js[^"]*"\s+type="module"/);
  assert.ok(fs.existsSync(new URL('catalogue/catalogue.js', root)));
  assert.match(html, /class="search" data-needs-js hidden/, 'search appears only when script can run it');
  assert.match(html, /<!-- chips:start -->\s*<a class="chip" href="#/, 'with no script the group chips are jump links');
  // reveals hide cards only under .js, and a timer gives the page back if the module never runs
  assert.match(html, /classList\.add\('js'\)[^<]*catalogueReady[^<]*classList\.remove\('js'\)/);
  const css = fs.readFileSync(new URL('catalogue/catalogue.css', root), 'utf8');
  assert.match(css, /\.js \[data-reveal\]\{opacity:0/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\s*\.js \[data-reveal\]\{opacity:1;transform:none/);
  // the smooth-scroll library comes from a pinned CDN build with an integrity hash
  assert.match(html, /src="https:\/\/unpkg\.com\/lenis@\d+\.\d+\.\d+\/dist\/lenis\.min\.js" integrity="sha384-[^"]+" crossorigin="anonymous"/);
  // Manu stays on the front page
  assert.ok(hrefs(html).includes('/manu/'), 'Manu entry');
  assert.ok(data.tools.some(tool => tool.url === '/manu/' && tool.flagship), 'Manu is a flagship in the list');
  assert.ok(fs.existsSync(new URL('manu/index.html', root)));
});

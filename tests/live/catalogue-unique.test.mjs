import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolves } from '../../tools/catalogue/library.mjs';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const cat = readFileSync(new URL('../../catalogue/index.html', import.meta.url), 'utf8');
const data = JSON.parse(readFileSync(new URL('../../catalogue/tools.json', import.meta.url), 'utf8'));
const entries = data.tools.filter(t => !t.inside);
const escapeText = title => title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

test('the catalogue lists every public tool family once; the home feature is not another card', () => {
  assert.equal(new Set(data.tools.map(t => t.title)).size, data.tools.length, 'no title twice');
  assert.equal(new Set(data.tools.map(t => t.url)).size, data.tools.length, 'no destination twice');
  assert.doesNotMatch(cat, /class="lab-cover"/);
  assert.doesNotMatch(home, /data-row/);
  {
    const html = cat;
    const rows = [...html.matchAll(/<li class="lib-row" data-row\b[^>]*>([\s\S]*?)<\/li>/g)];
    assert.equal(rows.length, entries.length, 'card count');
    const cards = rows.map(([, row]) => {
      const names = [...row.matchAll(/class="lib-row__name"><a href="([^"]+)">([^<]+)<\/a>/g)];
      assert.equal(names.length, 1, 'one primary title link per card');
      return names[0].slice(1);
    });
    assert.deepEqual(cards, entries.map(t => [t.url, escapeText(t.title)]));
    assert.deepEqual([...html.matchAll(/data-count\b[^>]*>(\d+) tools<\/p>/g)].map(m => +m[1]), [rows.length]);
  }
});

test('shared library styles and page scripts have versioned assets', () => {
  for (const [page,files] of [[home,['library.css','home.css','home.js']], [cat,['library.css','library.js']]]) {
    for (const file of files) {
      const src = [...page.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(u => u.split('?')[0] === '/lab/ui/' + file);
      assert.equal(src.length, 1, file);
      const url = new URL('../..' + src[0], import.meta.url);
      assert.ok(url.searchParams.get('v')?.trim());
      assert.ok(readFileSync(url).length > 0);
    }
  }
});

test('the catalogue is the same index, in the same look, with earlier versions off the list but still at their addresses', () => {
  assert.match(cat, /<header class="lib-nav"/);
  assert.match(home, /href="\/catalogue\/">All tools/);
  assert.match(cat, /class="lib-word" href="\/"/);
  assert.match(cat, /<section class="lib-arch" id="archive"/);
  for (const bad of ['/waiheke-hero/', 'unseen-bloom', 'temporal-vision']) assert.ok(!cat.includes(bad), `archive does not link ${bad}`);
  assert.ok(data.archive.length > 50); for (const a of data.archive.filter(a => a.url)) assert.ok(resolves(new URL('../../', import.meta.url).pathname, a.url), `still there: ${a.url}`);
  assert.ok(!/Earlier versions|Before these/.test(cat));
  assert.ok(!/catalogue\.css|#180B18|#21121F/.test(cat), 'the old dark catalogue is gone');
});

test('the floor plan card keeps both room modes searchable and directly accessible', () => {
  const row = [...cat.matchAll(/<li class="lib-row" data-row\b[^>]*>[\s\S]*?<\/li>/g)]
    .map(([html]) => html).find(html => html.includes('href="/plan-studio/twins/drop/"'));
  assert.ok(row, 'floor plan card');
  for (const [label, url] of [['Room planner', '/ask-the-house/'], ['Room sunlight', '/slow-light/']]) {
    assert.ok(row.includes('<a href="' + url + '">' + label + '</a>'), label);
    assert.ok(row.match(/data-text="([^"]+)"/)?.[1].includes(label), 'search ' + label);
    assert.equal(cat.split('href="' + url + '"').length - 1, 1, 'single link for ' + label);
  }
});

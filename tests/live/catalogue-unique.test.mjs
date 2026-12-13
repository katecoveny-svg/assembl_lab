// Every tool appears once on the lab home and once in the full index (/catalogue/), and both are the library's own
// generated pages (tools/catalogue/library.mjs). Guards against re-merging an already squash-merged branch, which once
// left duplicate rows, and against /catalogue/ drifting back into a separate design.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const cat = readFileSync(new URL('../../catalogue/index.html', import.meta.url), 'utf8');
const data = JSON.parse(readFileSync(new URL('../../catalogue/tools.json', import.meta.url), 'utf8'));
const entries = data.tools.filter(t => !t.inside);
const escapeText = title => title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

test('both grids list every public tool family once; the home feature is not another card', () => {
  assert.equal(new Set(data.tools.map(t => t.title)).size, data.tools.length, 'no title twice');
  assert.equal(new Set(data.tools.map(t => t.url)).size, data.tools.length, 'no destination twice');
  assert.doesNotMatch(cat, /class="lab-cover"/);
  for (const html of [home, cat]) {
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

test('both pages load the same versioned gallery assets', () => {
  for (const ext of ['css', 'js']) {
    const file = '/lab/ui/library.' + ext;
    const attr = ext === 'css' ? /<link rel="stylesheet" href="([^"]+)"/g : /<script src="([^"]+)" defer/g;
    const sources = html => [...html.matchAll(attr)].map(m => m[1]).filter(src => src.split('?')[0] === file);
    const loaded = sources(home);
    assert.equal(loaded.length, 1, file);
    assert.deepEqual(sources(cat), loaded);
    const url = new URL('../..' + loaded[0], import.meta.url);
    assert.ok(url.searchParams.get('v')?.trim(), 'non-empty cache key: ' + file);
    assert.ok(readFileSync(url).length > 0, 'asset exists: ' + file);
  }
});

test('the catalogue is the same index, in the same look, with the archive kept reachable', () => {
  assert.match(cat, /<header class="lib-nav"/);
  const navOf = (h) => h.match(/<header class="lib-nav"[\s\S]*?<\/header>/)[0].replace(/href="\/?#/g, 'href="#').replace('href="/catalogue/"', 'href="#everything"');
  assert.equal(navOf(cat), navOf(home), 'one nav component on both views');
  assert.match(cat, /<section class="lib-arch" id="archive"/);
  for (const bad of ['/waiheke-hero/', 'unseen-bloom', 'temporal-vision']) assert.ok(!cat.includes(bad), `archive does not link ${bad}`);
  for (const a of data.archive) assert.ok(a.url ? cat.includes(`href="${a.url}"`) : cat.includes(a.title), `archive keeps ${a.url || a.title}`);
  assert.ok(!/catalogue\.css|#180B18|#21121F/.test(cat), 'the old dark catalogue is gone');
});

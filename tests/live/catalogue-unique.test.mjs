// Every tool appears once on the lab home and once in the full index (/catalogue/), and both are the library's own
// generated pages (tools/catalogue/library.mjs). Guards against re-merging an already squash-merged branch, which once
// left duplicate rows, and against /catalogue/ drifting back into a separate design.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const cat = readFileSync(new URL('../../catalogue/index.html', import.meta.url), 'utf8');
const data = JSON.parse(readFileSync(new URL('../../catalogue/tools.json', import.meta.url), 'utf8'));
const dupes = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

test('lab home lists each tool once on the shelves and once in Everything', () => {
  const scenes = [...home.matchAll(/class="lib-scene__link" href="([^"]+)"/g)].map((m) => m[1]);
  const rows = [...home.matchAll(/class="lib-row__name"><a href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scenes.length > 0);
  assert.deepEqual(dupes(scenes), []);
  assert.deepEqual(dupes(rows), []);
  assert.equal(new Set(data.tools.map((t) => t.title)).size, data.tools.length, 'no title twice');
  for (const m of home.matchAll(/(\d+) tools\b/g)) assert.equal(+m[1], rows.length, 'headline count matches');
});

test('the catalogue is the same index, in the same look, with the archive kept reachable', () => {
  const rows = [...cat.matchAll(/<li class="lib-row" data-row[^>]*>/g)];
  assert.equal(rows.length, data.tools.filter((t) => !t.inside).length);
  assert.match(cat, /href="\/lab\/ui\/library\.css"/);
  assert.match(cat, /<header class="lib-nav"/);
  const navOf = (h) => h.match(/<header class="lib-nav"[\s\S]*?<\/header>/)[0].replace(/href="\/?#/g, 'href="#').replace('href="/catalogue/"', 'href="#everything"');
  assert.equal(navOf(cat), navOf(home), 'one nav component on both views');
  assert.match(cat, /<section class="lib-arch" id="archive"/);
  for (const bad of ['/waiheke-hero/', 'unseen-bloom', 'temporal-vision']) assert.ok(!cat.includes(bad), `archive does not link ${bad}`);
  for (const a of data.archive) assert.ok(a.url ? cat.includes(`href="${a.url}"`) : cat.includes(a.title), `archive keeps ${a.url || a.title}`);
  assert.ok(!/catalogue\.css|#180B18|#21121F/.test(cat), 'the old dark catalogue is gone');
});

// Every tool appears once on the lab home and the catalogue page, and every catalogue card is whole.
// Guards against re-merging an already squash-merged branch, which once left duplicate rows and a half card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const cat = readFileSync(new URL('../../catalogue/index.html', import.meta.url), 'utf8');
const dupes = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

test('lab home lists each tool once', () => {
  const hrefs = [...home.matchAll(/class="ix__link" href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length > 0);
  assert.deepEqual(dupes(hrefs), []);
});

test('catalogue lists each tool once, and every card is whole', () => {
  const slugs = [...cat.matchAll(/<li class="card[^"]*"[^>]*data-slug="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(slugs.length > 0);
  assert.deepEqual(dupes(slugs), []);
  const lines = cat.split('\n');
  lines.forEach((l, i) => {
    if (/^<li class="card[ "]/.test(l)) assert.match(lines[i + 1] || '', /^<a class="card__link"/, `card at line ${i + 1} has no body`);
  });
});

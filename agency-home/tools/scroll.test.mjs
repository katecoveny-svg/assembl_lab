import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slowOpening } from '../showcase/world/first-light.js';
import { OUT_KEYS, followScroll, cameraTiming } from '../showcase/world/journey.js';

test('the independent walkthrough and the full journey reuse exactly one camera and motion controller', async () => {
  const { readFileSync } = await import('node:fs');
  const src = path => readFileSync(new URL('../showcase/' + path, import.meta.url), 'utf8');
  const address = src('index.html').match(/<script type="module" async src="\/showcase\/(entry\.js\?v=\w+)"/);
  assert.ok(address);
  assert.ok(src('main.js').includes("from './" + address[1] + "'"));
  for (const file of ['specification', 'coastal', 'decision']) {
    assert.ok(src('index.html').includes('rel="modulepreload" href="/showrooms/shared/' + file + '.mjs"'));
  }
  assert.ok(!src('entry.js').includes("from './world/"));
  assert.ok(!src('index.html').includes('walkthrough.mp4'));
  assert.ok(src('entry.js').includes('event.source!==frame.contentWindow||event.origin!==to'));
  assert.ok(src('entry.js').includes("type:'assembl-room-view'"));
  assert.match(src('showcase.css'), /html:not\(\[data-journey\]\) #walk-panel[^{]*\{ pointer-events: auto/);
});

test('retain the full world on steady 30–120 Hz screens and an isolated layout delay', () => {
  for (const hz of [30, 60, 90, 120]) {
    assert.equal(slowOpening(Array(8).fill(1000 / hz), 120), false);
  }
  assert.equal(slowOpening([16, 16, 183, 16, 16, 16, 16, 16], 20), false);
});

test('defer the world after repeated misses or costly setup followed by a slow frame', () => {
  assert.equal(slowOpening([65, 16, 80, 33, 16, 17, 16, 16], 12), true);
  assert.equal(slowOpening([45, 45, 45, 45, 45, 33, 16, 16], 23), true);
  assert.equal(slowOpening([60, 22, 14, 18, 13, 16, 16, 16], 65), true);
  assert.equal(slowOpening([16, 16, 348, 17, 16, 16, 16, 16], 24), true);
});

test('same travel at 30, 60, 90 and 120 Hz through every chapter', () => {
  for (const hz of [30, 60, 90, 120]) {
    let y = 0;
    for (let i = 0; i < hz / 10; i++) y = followScroll(y, 1000, 1 / hz);
    assert.ok(Math.abs(y - 1000 * (1 - Math.exp(-2))) < 1e-8);
    assert.ok(followScroll(y, 0, 1 / hz) < y);
    assert.equal(followScroll(999.9, 1000, 1 / hz), 1000);
  }
  assert.ok(followScroll(0, 1000, 1) < 500, 'stall does not skip the entire move');
});

for (const portrait of [false, true]) {
  const vector = a => ({ a, distanceTo: b => Math.hypot(...a.map((v,j) => v - b.a[j])) });
  const keys = OUT_KEYS.map(([p,x,y,,,phone]) => {
    const [pos,look] = portrait && phone ? phone : [x,y];
    return {p, pos:vector(pos), look:vector(look)};
  });
  for (const field of ['pos','look']) test('monotone ' + field + ' path, matching speeds at keys, portrait=' + portrait, () => {
    const timing = cameraTiming(keys,field);
    const n = keys.length - 1;
    const rate = i => Math.sqrt(keys[i][field].distanceTo(keys[i+1][field])) / (keys[i+1].p - keys[i].p);
    let last = 0;
    for (let j = 0; j <= n * 100; j++) {
      const u = timing(j / 100);
      assert.ok(Number.isFinite(u) && u >= last && u <= 1);
      last = u;
      if (j % 100 === 0) assert.equal(u,j / 100 / n);
    }
    const epsilon = 1e-7;
    for (let i = 1; i < n; i++) {
      const a = rate(i-1) * (timing(i) - timing(i-epsilon)) * n / epsilon;
      const b = rate(i) * (timing(i+epsilon) - timing(i)) * n / epsilon;
      assert.ok(Math.abs(a-b) < 0.001, 'velocity mismatch at key ' + i);
    }
  });
}

test('the interior seen on the way through the house ships with its local dependencies', async () => {
  const { readFileSync } = await import('node:fs');
  const { files } = JSON.parse(readFileSync(new URL('./public-files.json', import.meta.url), 'utf8'));
  const seen = new Set();
  function visit(path) {
    if (seen.has(path)) return;
    seen.add(path);
    assert.ok(files[path], 'Missing from the homepage build: ' + path);
    const src = readFileSync(new URL('../../' + files[path], import.meta.url), 'utf8');
    for (const [, spec] of src.matchAll(/^\s*import\s+(?:[^'";]*?\s+from\s*)?['"]([./][^'"]+)['"]/gm)) {
      visit(new URL(spec, 'https://example.org/' + path).pathname.slice(1));
    }
  }
  visit('showcase/world/interior.js');
});

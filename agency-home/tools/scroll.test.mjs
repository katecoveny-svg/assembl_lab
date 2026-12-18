import { agencyCopy } from './agency-copy.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slowOpening } from '../showcase/world/first-light.js';
import { OUT_KEYS, followScroll, cameraTiming } from '../showcase/world/journey.js';

test('the independent walkthrough and the full journey reuse exactly one camera and motion controller', async () => {
  const { readFileSync } = await import('node:fs');
  const src = path => readFileSync(new URL('../showcase/' + path, import.meta.url), 'utf8');
  const address = agencyCopy(src('index.html')).match(/<script type="module" async src="\/showcase\/(entry\.js\?v=\w+)"/);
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

test('the software renderer can load its local procedural grain module', async () => {
  const { readFileSync } = await import('node:fs');
  const { files } = JSON.parse(readFileSync(new URL('./public-files.json', import.meta.url), 'utf8'));
  assert.equal(files['showcase/world/grain.js'], 'agency-home/showcase/world/grain.js');
});

test('the cave, sky and shore share a small, seamless field without a texture download', async () => {
  const { makeGrain } = await import('../showcase/world/grain.js');
  const textures = [];
  class Texture {
    constructor(data, w, h, depth) {
      Object.assign(this, { data, w, h, depth });
      textures.push(this);
    }
  }
  const THREE = { DataTexture: Texture, Data3DTexture: Texture, RedFormat: 'red', LinearFilter: 'linear', RepeatWrapping: 'repeat' };
  const grain = await makeGrain(THREE, () => Promise.resolve());
  for (const method of ['plane', 'scalar', 'vector']) assert.equal(typeof grain[method], 'function');
  const [volume, plane] = textures;
  assert.equal(textures.length, 2);
  assert.ok(volume.data.length + plane.data.length <= 4 * 1024 * 1024);
  assert.equal(volume.data.length, volume.w * volume.h * volume.depth * 4);
  assert.equal(plane.data.length, plane.w * plane.h);
  assert.equal(volume.wrapR, 'repeat');
  assert.equal(plane.depth, THREE.RedFormat);
  for (const t of textures) {
    assert.equal(t.wrapS, 'repeat');
    assert.equal(t.wrapT, 'repeat');
    assert.equal(t.minFilter, 'linear');
    assert.equal(t.magFilter, 'linear');
    assert.ok(t.needsUpdate);
    let sum = 0, min = 255, max = 0;
    const stride = t === volume ? 4 : 1;
    for (let i = 0; i < t.data.length; i += stride) {
      const v = t.data[i];
      min = Math.min(min, v);
      max = Math.max(max, v);
      sum += v;
    }
    const mean = sum * stride / t.data.length;
    assert.ok(Math.abs(mean - 127.5) < 1);
    assert.ok(min < 50 && max > 205);
  }
});

test('the first room is complete on the homepage connection and full selections stay in Lab', async () => {
  const { readFileSync } = await import('node:fs');
  const { files } = JSON.parse(readFileSync(new URL('./public-files.json', import.meta.url)));
  const folder = 'showrooms/coastal-house/specification/';
  const source = path => {
    assert.equal(files[path], path, 'Missing or forked room file: ' + path);
    return readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  };
  const entry = readFileSync(new URL('../showcase/entry.js', import.meta.url), 'utf8');
  assert.match(entry, /const to=location\.origin/);
  // Warming the Studio must never include room or client state.
  assert.match(entry, /link\.href=target\.origin\+studioPath\s*\n/);
  assert.ok(entry.includes("link.referrerPolicy='no-referrer'"));
  assert.equal(files[folder + 'index.html'], undefined);
  assert.equal(files[folder + 'studio.mjs'], undefined);
  const page = source(folder + 'walk.html');
  const imports = JSON.parse(page.match(/<script type="importmap">(.+?)<\/script>/)[1]).imports;
  const seen = new Set();
  function visit(path, parent) {
    const file = new URL(path === 'three' ? imports.three : path.replace(/^three\/addons\//, imports['three/addons/']), 'https://www.assembl.co.nz/' + parent).pathname.slice(1);
    if (seen.has(file)) return;
    seen.add(file);
    const js = source(file);
    if (file.startsWith('assets/vendor/') || !/\.m?js$/.test(file)) return;
    for (const [, dep] of js.matchAll(/(?:^\s*(?:import|export)\s+(?:[^'";]*?\s+from\s*)?|\bimport\(\s*)['"]([^'"]+)['"]/gm)) visit(dep, file);
  }
  for (const [, dep] of page.matchAll(/(?:src|href)="([^"]+)"/g)) visit(dep, folder + 'walk.html');
  assert.ok(seen.has('showrooms/coastal-house/room.mjs'));
  assert.ok(seen.has('architecture/house/src/bentwood.mjs'));
  for (const name of ['saddle', 'marl', 'shale', 'estuary', 'tidal']) {
    const path = 'showrooms/coastal-house/interior/' + name + '.webp';
    assert.equal(files[path], path);
  }
  for (const name of ['oak_veneer_01', 'Travertine009']) {
    for (const kind of ['diff', 'nor', 'rough']) {
      const path = 'architecture/house/materials/' + name + '-' + kind + '.webp';
      assert.equal(files[path], path);
    }
  }
  for (const path of ['lab/v3/instrument.woff', 'shared/design/finishes.webp', 'showrooms/coastal-house/daylight.bin']) assert.equal(files[path], path);
});

test('the published page keeps the agency, sales brief, studio and enquiry together', async () => {
  const { readFileSync } = await import('node:fs')
  const source = readFileSync(new URL('../showcase/index.html', import.meta.url),'utf8')
  const html = agencyCopy(source)
  for(const marker of ['assembl what’s possible.', 'marketing &amp; advertising agency', 'AI agents', 'data-primary data-studio', 'id="services"', 'id="ask-text"']){
    assert.ok(html.includes(marker),marker)
  }
  assert.match(html, /id="pilot" href="\/work\/">Build a brief/)
  assert.equal((html.match(/id="pilot"/g)||[]).length,1)
  assert.ok(html.includes('Where do customers get stuck? What would help your team?'))
})

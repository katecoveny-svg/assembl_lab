// Google 3D tiles relay and Auckland Live hero path: the key never leaves the server; the page never asks for one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { onRequest, scrub, originAllowed, rewriteTileUris } from '../../functions/api/_google-tiles.js';
import { heroPose, HERO_EMBED_ORIGIN_OK, LOOK_END } from '../../auckland/live/hero-path.mjs';

const KEY = 'AIzaSyFAKE_TEST_KEY_000000000000000000';
const req = (path, origin) => new Request('https://lab.assembl.co.nz/api/google-tiles' + path, { headers: origin ? { Origin: origin } : {} });

test('status says not configured when the env var is absent, and leaks nothing', async () => {
  const r = await onRequest({ request: req('?status=1'), env: {} });
  assert.equal(r.status, 200); assert.deepEqual((await r.json()).configured, false);
  const t = await onRequest({ request: req('?path=/v1/3dtiles/root.json'), env: {} });
  assert.equal(t.status, 503);
});

test('tileset JSON is relayed with the key removed and Google cache headers kept', async () => {
  const real = globalThis.fetch;
  let asked = '';
  globalThis.fetch = async (u) => { asked = String(u); return new Response(JSON.stringify({ root: { children: [{ content: { uri: `/v1/3dtiles/datasets/x/files/a.json?session=S1&key=${KEY}` } }] }, note: `echo ${KEY}` }), { headers: { 'content-type': 'application/json', 'cache-control': 'private, max-age=60', etag: '"e1"' } }); };
  try {
    const r = await onRequest({ request: req('?path=/v1/3dtiles/root.json', 'https://lab.assembl.co.nz'), env: { GOOGLE_MAPS_API_KEY: KEY } });
    const body = await r.text();
    assert.ok(asked.includes('key='), 'server adds the key upstream');
    assert.ok(!body.includes(KEY) && !body.includes('AIza'), 'key never in the response');
    assert.match(body, /"\/api\/google-tiles\/v1\/3dtiles\/datasets\/x\/files\/a.json\?session=S1"/);
    assert.equal(r.headers.get('cache-control'), 'private, max-age=60');
    assert.equal(r.headers.get('etag'), '"e1"');
    assert.equal(r.headers.get('access-control-allow-origin'), 'https://lab.assembl.co.nz');
  } finally { globalThis.fetch = real; }
});

test('upstream errors are scrubbed; bad paths and foreign origins are refused', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(`bad key ${KEY} ?key=${KEY}`, { status: 403 });
  try {
    const r = await onRequest({ request: req('?path=/v1/3dtiles/root.json'), env: { GOOGLE_MAPS_API_KEY: KEY } });
    assert.ok(!(await r.text()).includes(KEY));
  } finally { globalThis.fetch = real; }
  assert.equal((await onRequest({ request: req('?path=/v1/../x'), env: { GOOGLE_MAPS_API_KEY: KEY } })).status, 400);
  assert.equal((await onRequest({ request: req('/maps/api/x.json'), env: { GOOGLE_MAPS_API_KEY: KEY } })).status, 400);
  assert.equal((await onRequest({ request: req('?path=/maps/api/geocode/json'), env: { GOOGLE_MAPS_API_KEY: KEY } })).status, 400);
  assert.equal((await onRequest({ request: req('?status=1', 'https://evil.example'), env: {} })).status, 403);
  assert.ok(originAllowed('https://feat-x.assembl-lab.pages.dev') && !originAllowed('https://assembl.co.nz.evil.com'));
  assert.equal(scrub('x AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ12 y'), 'x [key] y');
  const n = { uri: `https://tile.googleapis.com/v1/3dtiles/a.glb?key=${KEY}` }; rewriteTileUris(n); assert.ok(!n.uri.includes('key'));
});

test('no Google key, key box or key storage in the Auckland Live page code', () => {
  const dir = new URL('../../auckland/live/', import.meta.url);
  for (const f of readdirSync(dir).filter((f) => /\.(m?js|html)$/.test(f))) {
    const s = readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/AIza[0-9A-Za-z_\-]{20,}/.test(s), `${f}: literal key`);
    assert.ok(!/p3d-key|gkey|assembl_google_tiles_key|tile\.googleapis\.com\/v1\/3dtiles\/root\.json\?key/.test(s), `${f}: key entry or direct key URL`);
  }
});

test('hero path: harbour → city → ferry building, LiDAR look only at the start', () => {
  const views = { harbour: { t: [0, 0, 0], p: [0, 100, 0] }, city: { t: [10, 0, 0], p: [10, 50, 0] }, 'ferry-building': { t: [20, 0, 0], p: [20, 10, 0] } };
  assert.deepEqual(heroPose(0, views).p, [0, 100, 0]);
  assert.deepEqual(heroPose(0.5, views).p, [10, 50, 0]);
  assert.deepEqual(heroPose(1, views).p, [20, 10, 0]);
  assert.deepEqual(heroPose(7, views).p, [20, 10, 0]);
  assert.equal(heroPose(0, views).look, 0); assert.equal(heroPose(LOOK_END, views).look, 1);
  assert.ok(HERO_EMBED_ORIGIN_OK('https://assembl.co.nz') && HERO_EMBED_ORIGIN_OK('http://localhost:3000') && !HERO_EMBED_ORIGIN_OK('https://example.com'));
});

test('round 2: no Esri imagery requests, Google logo is the official asset, LiDAR grid decodes', async () => {
  const sub = readFileSync(new URL('../../auckland/live/suburb-detail.mjs', import.meta.url), 'utf8');
  assert.match(sub, /const ESRI_AERIALS = false;/);
  const logo = readFileSync(new URL('../../auckland/live/img/google-maps-logo.svg', import.meta.url), 'utf8');
  assert.match(logo, /<svg/); assert.ok(!/<script/i.test(logo));
  const html = readFileSync(new URL('../../auckland/live/index.html', import.meta.url), 'utf8');
  assert.match(html, /img\/google-maps-logo\.svg" alt="Google Maps"/);
  // delta-coded decimetres with a +5 m offset, rows cumulative (same format as landing/flight.js)
  const src = readFileSync(new URL('../../auckland/live/lidar-intro.mjs', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('export function decodeGrid'), src.indexOf('async function lidarPoints'));
  const decodeGrid = new Function(body.replace('export ', '') + '; return decodeGrid;')();
  const raw = new Int16Array([50, 10, -20, 100, 0, 5]);
  assert.deepEqual([...decodeGrid(new Uint8Array(raw.buffer), 3, 2)].map((v) => +v.toFixed(2)), [0, 1, -1, 5, 5, 5.5]);
});

test('path-style tile URLs keep their extension, so the 3D tiles loader can pick its glb loader', async () => {
  const real = globalThis.fetch; let asked = '';
  globalThis.fetch = async (u) => { asked = String(u); return new Response(new Uint8Array([103, 108, 84, 70]), { headers: { 'content-type': 'model/gltf-binary' } }); };
  try {
    const r = await onRequest({ request: req('/v1/3dtiles/datasets/x/files/b.glb?session=S1'), env: { GOOGLE_MAPS_API_KEY: KEY } });
    assert.equal(r.status, 200);
    assert.ok(asked.startsWith('https://tile.googleapis.com/v1/3dtiles/datasets/x/files/b.glb?session=S1&key='));
  } finally { globalThis.fetch = real; }
});

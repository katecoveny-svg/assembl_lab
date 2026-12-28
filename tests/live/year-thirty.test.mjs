import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { NOTES, NAMES, pick } from '../../year-thirty/src/notes.js';

const root = new URL('../../', import.meta.url), at = path => new URL(path, root), here = 'year-thirty/';
const read = path => fs.readFileSync(at(path), 'utf8'), html = read(here + 'index.html'), css = read(here + 'page.css');
const src = fs.readdirSync(at(here + 'src')).filter(f => f.endsWith('.js')).map(f => [f, read(here + 'src/' + f)]);
const KIND = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array };
// the same steps the page takes to open a file of numbers
const open = name => {
  const z = gunzipSync(fs.readFileSync(at(here + 'light/' + name + '.pack'))), b = new Uint8Array(z).buffer, h = new DataView(b).getUint32(0, true), { meta, arrays } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))), o = { meta };
  for (const [k, [t, n, m, from, delta]] of Object.entries(arrays)) {
    const K = KIND[t], s = K.BYTES_PER_ELEMENT, N = n * m, raw = new Uint8Array(b, 4 + h + from, N * s), flat = new K(N), by = new Uint8Array(flat.buffer), out = new K(N);
    for (let e = 0; e < s; e++) for (let i = 0; i < N; i++) by[i * s + e] = raw[e * N + i];
    for (let c = 0; c < n; c++) { let v = 0, hi = 0; for (let i = 0; i < m; i++) { const d = flat[c * m + i]; if (delta === 2) { v = hi - d; if (v === hi) hi++; out[i * n + c] = v } else if (delta) out[i * n + c] = v = (v + d) | 0; else out[i * n + c] = d } }
    o[k] = out;
  }
  return o;
};
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('Year thirty: there is something to say in every place, every year, whatever has been chosen, and it says how sure it is', () => {
  const used = new Set();
  for (const stand of ['garden', 'south', 'bed']) for (const clad of [0, 1, 2]) for (const kept of [0, 1]) for (const next of [0, 1]) for (let year = 0; year <= 30; year += .25) {
    const n = pick({ stand, clad, kept, next, year }); assert.ok(n, JSON.stringify({ stand, clad, kept, next, year })); used.add(n);
    assert.ok(NAMES[n.t]); assert.ok(n.s.length > 12);
  }
  assert.equal(used.size, NOTES.length, 'every note can turn up');
  // short enough for a phone: two lines of words and one of reasons
  for (const n of NOTES) { assert.ok(n.h.length <= 24, n.h); assert.ok(n.p.length <= 92, n.p); assert.ok(n.s.length <= 46, n.s); assert.doesNotMatch(n.h + n.p, /["—]|yacht|have a play/) }
  const radio = [...html.matchAll(/name="stand" value="(\w+)"/g)].map(m => m[1]); assert.deepEqual(radio, ['garden', 'south', 'bed']);
  for (const [f, t] of src) if (f === 'stands.js') for (const s of radio) assert.match(t, new RegExp('\\b' + s + ': \\{ eye:'));
});

test('Year thirty: the tree in the file grows the way the page says it does', () => {
  const f = open('plants'), [px, ground, pz] = f.meta.po, tops = y => { const t = []; for (const k of ['po_0', 'po_1']) { const m = f.meta.kinds[k]; for (let i = 0; i < m.n; i++) { const born = f['t_' + k][i * 6] / 65535 * 40 - 7, dies = f['t_' + k][i * 6 + 1] / 65535 * 110 - 7; if (born <= y && dies > y) t.push(m.lo[1] + f['i_' + k][i * 6 + 1] / 65535 * m.size[1]) } } return t.sort((a, b) => a - b).at(-5) };
  const tall = y => tops(y) - ground; assert.ok(px > 5 && pz > 11);
  assert.ok(tall(0) > 1 && tall(0) < 1.8, 'day one ' + tall(0));
  assert.ok(Math.abs(tall(20) / 20 - .45) < .04, 'about 45 cm a year ' + tall(20)); assert.ok(Math.abs(tall(30) - 12) < .6, 'twelve metres ' + tall(30));
  // the roof's high edge stands 3.83 m above the floor: the page has the tree over it from its ninth summer
  const over = [...Array(31).keys()].find(y => tops(y) > 3.83); assert.ok(over >= 8 && over <= 10, String(over));
  const keep = +read(here + 'src/grow.js').match(/const KEEP = ([\d.]+)/)[1]; assert.ok(Math.abs(tall(keep) - 4.2) < .4, 'held at about four metres ' + tall(keep));
});

test('Year thirty: the bed loses the light the page says it loses', () => {
  const f = open('house'), M = f.meta, n = M.n, cloth = M.mats.cloth, on = [], ages = M.ages; assert.deepEqual(ages, [0, 5, 11, 20, 30]);
  for (let i = 0; i < n; i++) { const x = M.lo[0] + f.pos[i * 3] / 65535 * M.size[0], z = M.lo[2] + f.pos[i * 3 + 2] / 65535 * M.size[2]; if (f.mark[i * 4] === cloth && x > 8 && z < 7.4 && f.nor[i * 3 + 1] > 63 && f.ly[i * 5]) on.push(i) }
  assert.ok(on.length > 500, String(on.length)); const light = a => on.reduce((s, i) => s + (f.ly[i * 5 + a] * 3 / 255) ** 2, 0) / on.length, left = ages.map((_, a) => light(a) / light(0));
  assert.ok(left[2] > .9, 'still light at eleven ' + left[2]); assert.ok(left[3] > .35 && left[3] < .62, 'about half at twenty ' + left[3]); assert.ok(left[4] > .12 && left[4] < .21, 'about a sixth at thirty ' + left[4]);
  assert.match(text, /about a sixth of the morning light it started with/);
});

test('Year thirty: everything it asks for is there, and small enough', () => {
  const files = new Set([...(html + css).matchAll(/(?:src="|href="|url\()((?:media|assets)\/[^"?)]+|page\.css)\?v=\d+/g)].map(m => m[1])); assert.ok(files.size >= 11, String(files.size));
  for (const f of files) assert.ok(fs.statSync(at(here + f)).size > 1500, f);
  const names = new Set(src.flatMap(([, t]) => [...t.matchAll(/(?:picture|load)\('([a-z0-9]+)'/g)].map(m => m[1]))); assert.ok(names.size > 18, String(names.size));
  for (const n of names) assert.ok(fs.existsSync(at(here + 'light/' + n + '.webp')) || fs.existsSync(at(here + 'light/' + n + '.pack')), n);
  const all = fs.readdirSync(at(here + 'light')); assert.ok(all.reduce((a, f) => a + fs.statSync(at(here + 'light/' + f)).size, 0) < 8.6e6);
  for (const f of all) assert.ok(names.has(f.split('.')[0]) || f === 'blue.pack', f + ' is not used');
  assert.ok(fs.statSync(at(here + 'assets/year.js')).size < 1.4e6); assert.ok(fs.statSync(at(here + 'media/share.jpg')).size < 400e3);
});

test('Year thirty: nothing in its shaders is named with a word the graphics language keeps for itself', () => {
  const kept = new Set('NULL Self abstract active alignas alignof as asm asm_fragment async attribute auto await become cast catch class co_await co_return co_yield coherent column_major common compile compile_fragment concept const_cast consteval constexpr constinit crate debugger decltype delete demote demote_to_helper do dynamic_cast enum explicit export extends extern external fallthrough filter final finally friend from fxgroup get goto groupshared highp impl implements import inline instanceof interface layout lowp macro macro_rules match mediump meta mod module move mut mutable namespace new nil noexcept noinline nointerpolation non_coherent noncoherent noperspective null nullptr of operator package packoffset partial pass patch pixelfragment precise precision premerge priv protected pub public readonly ref regardless register reinterpret_cast require resource restrict self set shared sizeof smooth snorm static static_assert static_cast std subroutine super target template this thread_local throw trait try type typedef typeid typename typeof union unless unorm unsafe unsized use using varying virtual volatile wgsl where with writeonly yield'.split(' '));
  for (const [f, t] of src) for (const m of t.matchAll(/(?:setAttribute|attribute)\('([^']+)'/g)) assert.ok(!kept.has(m[1]), f + ': ' + m[1]);
});

test('Year thirty: the years can be worked without a hand on the picture, and there are stills when it can’t be drawn', () => {
  assert.match(html, /<input type="range" id="year" min="0" max="30"[^>]+aria-label="Year"[^>]+aria-valuetext="2027, day one">/);
  assert.match(html, /<button class="play" id="play" type="button" aria-label="Play thirty years">/); assert.match(html, /id="note" aria-live="polite"/);
  assert.match(html, /<html lang="en-NZ" class="flat">/); assert.match(css, /\.flat \.stills\{display:grid/); const stills = html.match(/<ol class="stills"[\s\S]*?<\/ol>/)[0].match(/<li>/g); assert.equal(stills.length, 3);
  assert.equal((html.match(/<h1\b/g) || []).length, 1); const main = read(here + 'src/main.js'); assert.match(main, /prefers-reduced-motion/); assert.match(main, /webglcontextlost/);
});

test('Year thirty: it credits its sources, and does not say where the house is or whose it is', () => {
  assert.match(html, /LINZ Data Service<\/a> and licensed for reuse under CC BY 4\.0/); assert.match(html, /NASA POWER/); assert.match(html, /Poly Haven<\/a>, CC0/); assert.match(html, /tanestrees\.org\.nz/); assert.match(html, /branz\.co\.nz/); assert.match(html, /shown with the owner’s permission/);
  assert.doesNotMatch(text, /\b\d+ [A-Z][a-z]+ (?:Road|Street|Avenue|Lane|Way|Drive|Terrace|Place)\b|above sea|have a play|yacht/); assert.match(read(here + 'CREDITS.md'), /CC BY 4\.0/);
  const land = open('land').meta; assert.equal(land.sea, undefined);
  // the aerial photographs are kept too small to make anything out
  for (const f of ['near', 'far']) assert.ok(fs.statSync(at(here + 'light/' + f + '.webp')).size < 8000, f);
  for (const f of fs.readdirSync(at('year-thirty-tools'))) assert.doesNotMatch(read('year-thirty-tools/' + f), /-36\.\d{3}|17[45]\.\d{3}/, f);
});

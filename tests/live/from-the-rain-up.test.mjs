import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const root = new URL('../../', import.meta.url), at = path => new URL(path, root), here = 'from-the-rain-up/';
const read = path => fs.readFileSync(at(path), 'utf8'), html = read(here + 'index.html'), css = read(here + 'page.css');
const src = fs.readdirSync(at(here + 'src')).filter(f => f.endsWith('.js')).map(f => [f, read(here + 'src/' + f)]);
const rain = JSON.parse(read(here + 'src/rain.json'));
const open = name => gunzipSync(fs.readFileSync(at(here + 'light/' + name + '.pack')));

test('From the rain up: what the page says about the rain is what the record says', () => {
  const mm = rain; assert.equal(mm.length, 365); assert.ok(mm.every(v => Number.isFinite(v) && v >= 0));
  const day = i => new Date(Date.UTC(2025, 8, 15) + i * 864e5).toISOString().slice(0, 10);
  assert.equal(day(364), '2026-09-14');
  const top = mm.indexOf(Math.max(...mm)); assert.equal(day(top), '2025-10-22'); assert.equal(Math.round(mm[top]), 145);
  // About nine millimetres from the tip, on 90 mm of wool spread evenly over the year.
  assert.ok(Math.abs((top + .5) / 365 * 90 - 9) < .6);
  let run = 0, most = 0, end = 0; mm.forEach((v, i) => { run = v < 1 ? run + 1 : 0; if (run > most) { most = run; end = i } });
  assert.equal(most, 16); assert.equal(day(end), '2026-03-24');
  assert.match(html, /<h2>22 October\. 145 mm\.<\/h2>/); assert.match(html, /<h2>Sixteen dry days in March\.<\/h2>/);
  assert.match(html, /Daily totals from 15 September 2025 to 14 September 2026/);
});

test('From the rain up: every step says whether it is on record or typical, and has a picture for when nothing can be drawn', () => {
  const steps = html.match(/<li data-from[\s\S]*?<\/li>/g); assert.equal(steps.length, 11); let last = -1;
  for (const s of steps) {
    assert.match(s, /<p class="tag (?:rec"><b>On record|typ"><b>Typical)<\/b> [^<]+<\/p>/);
    const [, a, b] = s.match(/data-from="([\d.]+)" data-to="([\d.]+)"/).map(Number); assert.ok(a >= last && b > a, s.slice(0, 60)); last = b;
    assert.match(s, /<img src="media\/\d+\.webp\?v=\d+" width="1440" height="810" loading="lazy" alt="[^"]{12,}">/);
  }
  assert.match(html, /<html lang="en-NZ" class="flat">/); assert.match(css, /\.flat \.steps img\{display:block/);
});

test('From the rain up: everything it asks for is there, and small enough', () => {
  const files = new Set([...(html + css).matchAll(/(?:src="|href="|url\()((?:media|assets)\/[^"?)]+|page\.css)\?v=\d+/g)].map(m => m[1])); assert.ok(files.size >= 17, String(files.size));
  for (const f of files) assert.ok(fs.statSync(at(here + f)).size > 1500, f);
  const names = new Set(src.flatMap(([, t]) => [...t.matchAll(/(?:picture|pack)\('([a-z0-9]+)'/g)].map(m => m[1])).filter(n => n !== 'x'));
  for (const n of names) assert.ok(fs.existsSync(at(here + 'light/' + n + '.webp')) || fs.existsSync(at(here + 'light/' + n + '.pack')), n);
  const all = fs.readdirSync(at(here + 'light')), size = f => fs.statSync(at(here + 'light/' + f)).size, big = all.filter(f => !/-s\./.test(f)), small = all.filter(f => !all.includes(f.replace('.webp', '-s.webp')) || !f.endsWith('.webp'));
  assert.ok(big.reduce((a, f) => a + size(f), 0) < 9e6); assert.ok(small.reduce((a, f) => a + size(f), 0) < 5.6e6);
  assert.ok(fs.statSync(at(here + 'assets/rain.js')).size < 1.4e6);
  assert.ok(fs.statSync(at(here + 'media/share.jpg')).size < 400e3);
});

test('From the rain up: the packed shapes open to what the page expects', () => {
  assert.equal(open('stitch').length, 40 * 30 * 34 * 3);
  const mob = open('mob'), n = mob.readUInt32LE(0), t = mob.readUInt32LE(4), hero = mob.readUInt32LE(8);
  assert.equal(mob.length, 28 + n * 13 + t * 9); assert.ok(hero > 5e4 && hero < t);
  const tus = open('tussock'); assert.equal(tus.length, 4 + tus.readUInt32LE(0) * 5);
});

test('From the rain up: nothing in its shaders is named with a word the graphics language keeps for itself', () => {
  const kept = new Set('NULL Self abstract active alignas alignof as asm asm_fragment async attribute auto await become cast catch class co_await co_return co_yield coherent column_major common compile compile_fragment concept const_cast consteval constexpr constinit crate debugger decltype delete demote demote_to_helper do dynamic_cast enum explicit export extends extern external fallthrough filter final finally friend from fxgroup get goto groupshared highp impl implements import inline instanceof interface layout lowp macro macro_rules match mediump meta mod module move mut mutable namespace new nil noexcept noinline nointerpolation non_coherent noncoherent noperspective null nullptr of operator package packoffset partial pass patch pixelfragment precise precision premerge priv protected pub public readonly ref regardless register reinterpret_cast require resource restrict self set shared sizeof smooth snorm static static_assert static_cast std subroutine super target template this thread_local throw trait try type typedef typeid typename typeof union unless unorm unsafe unsized use using varying virtual volatile wgsl where with writeonly yield'.split(' '));
  for (const [f, t] of src) for (const m of t.matchAll(/(?:setAttribute|attribute)\('([^']+)'/g)) assert.ok(!kept.has(m[1]), f + ': ' + m[1]);
});

test('From the rain up: it credits its sources and names no farm, brand or person', () => {
  assert.match(html, /LINZ Data Service<\/a> and licensed for reuse under CC BY 4\.0/); assert.match(html, /NASA POWER/); assert.match(html, /Poly Haven<\/a>, CC0/);
  const words = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(words, /have a play|yacht|\bstation\b|Icebreaker|Untouched World|Allbirds/i);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(read(here + 'CREDITS.md'), /CC BY 4\.0/);
});

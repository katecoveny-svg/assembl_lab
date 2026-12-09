// Auckland fireworks (/auckland/fireworks/): the sums behind the viewing spots, the show programme and the page's promises.
// Offline: reads the baked heights, buildings and LiDAR grid from the repo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { makeGround, parseBuildings, decodeLidar } from '../../auckland/fireworks/terrain.mjs';
import * as S from '../../auckland/fireworks/spots.mjs';
import { buildShow, aliveAt, DURATION, MIDNIGHT, STRIDE } from '../../auckland/fireworks/show.mjs';
import { arrival, loudness, cutoffHz } from '../../auckland/fireworks/audio.mjs';

const root = new URL('../../', import.meta.url), read = (p) => fs.readFileSync(new URL(p, root));
const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const ground = makeGround(JSON.parse(read('auckland/live/data/ground-height.json')), ab(read('auckland/live/data/ground-height.bin')));
const terrain = { ...ground, buildings: parseBuildings(ab(read('auckland/live/data/buildings.bin'))),
  lidarAt: decodeLidar(new Uint8Array(zlib.gunzipSync(read('landing/ov-h.bin'))), JSON.parse(read('landing/meta.json')).grids.ov) };
const placed = S.SPOTS.map((s) => S.placeSpot(s, terrain));
const by = (id) => placed.find((s) => s.id === id);

test('ten real spots, with macrons, placed on the ground at plausible heights', () => {
  assert.equal(S.SPOTS.length, 10); assert.equal(new Set(S.SPOTS.map((s) => s.id)).size, 10);
  for (const n of ['Maungawhau / Mt Eden', 'Takarunga / Mt Victoria', 'Takaparawhau / Bastion Point', 'Ōkahu Bay', 'Maungauika / North Head', 'Te Wero']) assert.ok(S.SPOTS.some((s) => s.name === n), n);
  assert.ok(by('maungawhau').ground > 160 && by('maungawhau').ground < 200, 'Maungawhau summit (196 m; the 32 m grid rounds the top off)');
  assert.ok(by('takarunga').ground > 65 && by('takarunga').ground < 90); assert.ok(by('maungauika').ground > 40 && by('maungauika').ground < 70);
  for (const id of ['okahu', 'bayswater', 'te-wero', 'silo-park', 'northcote', 'queens-wharf']) assert.ok(by(id).ground < 12, id + ' is at the water');
  for (const s of placed) assert.ok(Math.abs(s.x) < 10700 && Math.abs(s.z) < 9500, s.id + ' inside the 3D area');
});

test('distance and sound delay follow from the coordinates', () => {
  const d = S.distanceTo(by('maungawhau')); assert.ok(d > 3000 && d < 3600, String(d));
  assert.ok(Math.abs(S.soundDelay(d) - d / 343) < 1e-9); assert.equal(S.soundDelay(343), 1);
  assert.ok(S.distanceTo(by('te-wero')) < 1000 && S.distanceTo(by('takaparawhau')) > 5000);
  assert.ok(Math.abs(S.bearingToTower(by('maungawhau')) - 358) < 6, 'the tower is due north of Maungawhau');
});

test('line of sight uses the ground, the buildings and the LiDAR surface', () => {
  const eden = S.sightline(by('maungawhau'), terrain), qw = S.sightline(by('queens-wharf'), terrain), nh = S.sightline(by('maungauika'), terrain);
  assert.ok(eden.fireShown === 1 && eden.bursts, 'Maungawhau sees every level the fireworks leave from');
  assert.ok(qw.lowest == null || qw.lowest > 150, 'downtown towers hide most of the tower from Queens Wharf');
  assert.ok(nh.lowest > 100, 'Takarunga stands between North Head and the lower tower');
  // a wall in the way hides the tower; nothing in the way shows it
  const open = { ...terrain, buildings: [], lidarAt: null, groundAt: () => 1 }, spot = { x: S.TOWER.x, z: S.TOWER.z + 2000, ground: 1, eye: 2.7 };
  assert.equal(S.visible(spot, 200, open), true);
  const wall = { ...open, buildings: [{ pts: [[S.TOWER.x - 200, S.TOWER.z + 1000], [S.TOWER.x + 200, S.TOWER.z + 1000], [S.TOWER.x + 200, S.TOWER.z + 1010], [S.TOWER.x - 200, S.TOWER.z + 1010]], h: 400, mh: 0, g: 1, minX: S.TOWER.x - 200, maxX: S.TOWER.x + 200, minZ: S.TOWER.z + 1000, maxZ: S.TOWER.z + 1010 }] };
  assert.equal(S.visible(spot, 200, wall), false);
});

test('wind: direction words, and the smoke goes downwind', () => {
  assert.equal(S.compass8(225), 'SW'); assert.equal(S.compass8(0), 'N'); assert.equal(S.compass8(359), 'N');
  const w = S.windVector(225, 36); assert.ok(Math.abs(w.x - 7.07) < 0.02 && Math.abs(w.z + 7.07) < 0.02, 'a south-westerly blows to the north-east (x east, z south)');
  const sw = S.windVector(225, 14), ne = S.windVector(45, 14);
  assert.ok(S.smokeIndex(by('takarunga'), sw) > 0.5, 'Devonport is under a south-westerly plume');
  assert.ok(S.smokeIndex(by('maungawhau'), sw) < 0.1, 'Maungawhau is upwind in a south-westerly');
  assert.ok(S.smokeIndex(by('takarunga'), ne) < 0.1 && S.smokeIndex(by('maungawhau'), ne) > S.smokeIndex(by('maungawhau'), sw));
  const clear = S.assess(by('takarunga'), terrain, ne), smoked = S.assess(by('takarunga'), terrain, sw);
  assert.ok(clear.score > smoked.score, 'smoke lowers the score'); assert.equal(smoked.smokeWord, 'smoked out');
  for (const s of placed) { const a = S.assess(s, terrain, sw); assert.ok(a.score >= 0 && a.score <= 100 && Number.isInteger(a.score)); }
});

test('the show is five minutes, repeatable, and opens with a ten second countdown', () => {
  const a = buildShow({ density: 0.5 }), b = buildShow({ density: 0.5 });
  assert.equal(DURATION, 300); assert.equal(MIDNIGHT, 10); assert.deepEqual(a.counts, b.counts);
  assert.ok(Buffer.from(a.stars[3].data.buffer, a.stars[3].data.byteOffset, 64).equals(Buffer.from(b.stars[3].data.buffer, b.stars[3].data.byteOffset, 64)), 'same seed, same stars');
  for (const set of [a.stars, a.dust]) for (const c of set) { assert.equal(c.data.length, c.count * STRIDE); for (let i = 0; i < c.count; i += 97) { const t = c.data[i * STRIDE + 6]; assert.ok(t >= c.t0 - 1e-3 && t < c.t0 + 6 + 1e-3 && Number.isFinite(c.data[i * STRIDE])); } }
  const before = a.bursts.filter((x) => x.t < MIDNIGHT).length; assert.equal(before, 10, 'one tower volley a second before midnight');
  assert.ok(a.bursts.at(-1).t < DURATION && a.sounds.every((s) => s.t >= 0 && s.t < DURATION));
  assert.ok(aliveAt(a, 287) > aliveAt(a, 40) * 4, 'the finale is the densest part');
  const tower = buildShow({ barges: false, density: 0.5 }); assert.equal(tower.barges.length, 0); assert.ok(tower.counts.stars < a.counts.stars && tower.counts.stars > 5000);
  assert.ok(aliveAt(tower, 287) > aliveAt(tower, 40) * 2.5, 'the tower-only finale is the densest part too');
  const full = buildShow({ density: 1.5 }); assert.ok(full.counts.stars + full.counts.dust > 300000, 'hundreds of thousands of particles on a desktop');
});

test('sound arrives late by distance at 343 m/s, quieter and duller further away', () => {
  assert.equal(arrival({ t: 10, x: 0, y: 0, z: 0 }, { x: 3430, y: 0, z: 0 }), 20);
  assert.ok(loudness(500) > loudness(5000)); assert.ok(cutoffHz(500) > cutoffHz(5000));
});

test('the show loops: the end of one run carries into the next without a gap', () => {
  const s = buildShow({ barges: false, density: 0.5 });
  // alive at t when (t - birth) mod DURATION is within the particle's life: the same rule as the shaders (uLoop)
  const aliveLooped = (t) => { let n = 0; for (const set of [s.stars, s.dust]) for (const c of set) for (let i = 0; i < c.count; i++) { const b = c.data[i * STRIDE + 6], l = c.data[i * STRIDE + 7], age = ((t - b) % DURATION + DURATION) % DURATION; if (age <= l) n++; } return n; };
  assert.ok(aliveLooped(1) > aliveAt(s, 1), 'stars from the end of the last run are still burning a second into the next');
  for (let t = 0; t < DURATION; t += 7.5) assert.ok(aliveLooped(t) > 0, 'never an empty sky at ' + t);
  const js = read('auckland/fireworks/fireworks.mjs').toString();
  assert.equal((js.match(/if \((age|head) < 0\.0\) \1 \+= uLoop;/g) || []).length, 3, 'stars, dust and smoke all wrap');
});

test('no NaN can black out the frame: shader inputs to pow() are clamped, and the post chain zeroes bad pixels', () => {
  const fw = read('auckland/fireworks/fireworks.mjs').toString(), app = read('auckland/fireworks/app.js').toString();
  assert.match(fw, /float tail01 = clamp\(1\.0 - vAlong \/ max\(vLen, 0\.001\), 0\.0, 1\.0\)/, 'the trail varying is clamped before pow()');
  // every pow() in the shaders takes a clamped, max()-ed or already clamped value
  for (const m of fw.matchAll(/[^a-z]pow\(([^,)]+),/g)) assert.ok(/^(clamp|max)\(|^tail01$/.test(m[1].trim()), 'pow() of an unclamped value: ' + m[1]);
  assert.ok(!/pow\(1\.0 - /.test(fw), 'no pow() of a difference that can go negative');
  assert.match(app, /isnan\(c\)/); assert.match(app, /isinf\(c\)/);
  assert.match(app, /new T\.WebGLRenderer\(/); assert.ok(!/WebGPURenderer/.test(app), 'plain WebGL 2, not the WebGPU renderer');
});

test('wind: live only when the feed gives a direction, otherwise a stated typical wind', () => {
  const app = read('auckland/fireworks/app.js').toString();
  assert.match(app, /Number\.isFinite\(v\.windFromDeg\)/); assert.match(app, /'typical, not live'/);
  assert.match(app, /'set for checking, not live'/);
});

test('the page keeps its promises: honest labels, LINZ credit, brand, no Google tiles, no keys', () => {
  const html = read('auckland/fireworks/index.html').toString(), css = read('auckland/fireworks/fireworks.css').toString();
  const js = ['app.js', 'city.mjs', 'fireworks.mjs', 'show.mjs', 'spots.mjs', 'terrain.mjs', 'audio.mjs'].map((f) => read('auckland/fireworks/' + f).toString()).join('\n');
  assert.match(html, /A simulation, not the official show programme/); assert.match(html, /Drawn live in your browser\. Not a photograph\./);
  assert.match(html, /class="sim[^"]*"[^>]*>Simulation/, 'labelled as a simulation at the top, always visible');
  assert.match(html, /official information/, 'real times and access: points to the organisers, gives none itself');
  assert.match(html, /<link rel="stylesheet" href="\/lab\/ui\/assembl-lab\.css">/, 'the shared lab chrome');
  // no crowd-safety claims, no real dates or times presented as confirmed
  const words = html.replace(/<[^>]+>/g, ' ') + js;
  assert.ok(!/\bsafe(ly|st|r|ty)?\b|uncrowded|less crowded|quieter spot|family[- ]friendly|accessible/i.test(words), 'no safety or crowd claims');
  assert.ok(!/December|\b31 Dec|\b\d{1,2}(:\d\d)?\s?(am|pm)\b|\bstarts at\b/i.test(html), 'no real date or time');
  assert.match(html, /class="credit">[^<]*LINZ[^<]*<a href="https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/"/);
  assert.match(html, /OpenStreetMap/); assert.match(html, /Weather data by Open-Meteo\.com/);
  assert.match(html, /<html lang="en-NZ">/); assert.match(html, />assembl <span>lab<\/span>/); assert.ok(!/Assembl\b/.test(html));
  for (const c of ['#240B21', '#654A4E', '#916A70', '#F5F1F2', '#FFFDFB']) assert.ok(css.includes(c), c);
  assert.match(css, /Instrument Sans/); assert.match(css, /IBM Plex Mono/); assert.match(css, /prefers-reduced-motion/);
  assert.ok(!/google-tiles|tile\.googleapis|maps\.googleapis|photomesh|api[_-]?key|AIza/i.test(js + html), 'no Google tiles and no keys');
  assert.match(js, /AudioContext/); assert.match(html, /id="sound"/); assert.match(js, /typical/);
  assert.match(js, /prefers-reduced-motion/); assert.match(html, /class="still-say"/);
  assert.match(js, /assembl-hero-ready/); assert.match(js, /assembl-hero-scroll/);
  for (const f of ['poster-wide.webp', 'poster-tall.webp', 'SOURCE.md']) assert.ok(fs.statSync(new URL('auckland/fireworks/' + f, root)).size > 1500, f);
});

test('showpiece pass: curved trails, crisp glow, phone budget, kinetic words from state, the #490 landmark models', () => {
  const fw = read('auckland/fireworks/fireworks.mjs').toString(), app = read('auckland/fireworks/app.js').toString(), city = read('auckland/fireworks/city.mjs').toString();
  const html = read('auckland/fireworks/index.html').toString();
  assert.match(fw, /export const SEG = \d+;/, 'trails are ribbons of several pieces, so they can bend with gravity');
  assert.match(app, /antialias: true/); assert.match(app, /phone \? 1\.5 : 1\.75/, 'pixel ratio capped');
  assert.match(app, /dprNow - 0\.25/, 'adaptive step-down of the pixel ratio'); assert.match(app, /phone \? 0\.5 : 1\.2/, 'a particle budget on phones');
  assert.match(app, /UnrealBloomPass\(new T\.Vector2\(256, 256\), 0\.5, 0\.04, 1\.25\)/, 'tight, high-threshold bloom');
  for (const s of ['peony', 'chrys', 'willow', 'crossette', 'ring']) assert.match(app, new RegExp(`${s}: \\['`), s + ' has words');
  assert.match(html, /id="kin"/); assert.match(html, /aria-live="polite"/);
  assert.match(city, /from '\.\.\/live\/landmarks-data\.mjs'/, 'the bridge and tower come from the shared landmark placements');
  assert.ok(!/BoxGeometry\(24, 2\.8/.test(city), 'the old box bridge is gone');
  const b = buildShow({ barges: false, density: 0.5 }); assert.ok(b.bursts.some((x) => x.style === 'willow') && b.bursts.some((x) => x.style === 'crossette') && b.bursts.some((x) => x.style === 'ring'));
});

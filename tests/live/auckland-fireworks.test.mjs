// Auckland fireworks (/auckland/fireworks/): the sums behind the places to watch from, the midnight show and what the page says.
// Offline: reads the baked heights, buildings and LiDAR grid from the repo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { makeGround, parseBuildings, decodeLidar } from '../../auckland/fireworks/terrain.mjs';
import * as S from '../../auckland/fireworks/spots.mjs';
import { encode, limits, link, restore } from '../../auckland/fireworks/wish.js';
import { midnight, LENGTH } from '../../auckland/fireworks/scene/show.js';
import { PLACES, TOWER } from '../../auckland/fireworks/scene/places.js';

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

test('the six places on the page say what the sums say', () => {
  const { places } = JSON.parse(read('auckland/fireworks/places.json'));
  assert.equal(places.length, 6);
  for (const p of places) {
    const s = by(p.id), d = S.distanceTo(s), l = S.sightline(s, terrain); assert.ok(s, p.id);
    assert.ok(s.name.startsWith(p.name), p.name); assert.ok(Math.abs(d / 1000 - p.km) < 0.006, p.id + ' ' + d); assert.ok(Math.abs(S.soundDelay(d) - p.late) < 0.051, p.id); assert.equal(l.lowest, p.seen, p.id);
    assert.ok(s.ground < 12, 'all at the water, none on a maunga');
  }
});

test('the tower in the scene is the tower in the sums, in the city\u2019s own map', () => {
  // the older map runs from E 1759296 N 5920704, the city from E 1757500 N 5920300
  assert.ok(Math.abs(TOWER.x - (S.TOWER.x + 1796)) < 1 && Math.abs(TOWER.z - (S.TOWER.z - 404)) < 1); assert.ok(Math.abs(TOWER.top - (S.TOWER.ground + S.TOWER.top)) < 1);
  for (const p of PLACES) for (const v of [p.view, p.tall]) { assert.ok([v.x, v.y, v.z, v.yaw, v.pitch, v.focal, v.line].every(Number.isFinite)); assert.ok(v.y > 2); }
});

test('midnight: in order, never more in the air than there is room for, and it ends on gold', () => {
  const L = midnight(); assert.deepEqual(L.map((x) => x.t), L.map((x) => x.t).slice().sort((a, b) => a - b)); assert.deepEqual(midnight(), L, 'the same every time');
  assert.ok(L.at(-1).t < LENGTH - 5); assert.ok(L.slice(-6).every((x) => x.kind === 'willow'));
  const parts = { pohutukawa: 3, willow: 2, palm: 2, peony: 3, crackle: 2, ring: 3, split: 2 }, lasts = { willow: 5.9 };
  for (const x of L) assert.ok(parts[x.kind], x.kind);
  let most = 0; for (let t = 0; t < LENGTH; t += 0.1) most = Math.max(most, L.reduce((n, x) => n + (t >= x.t && t < x.t + 1.2 + (lasts[x.kind] ?? 3.2) ? parts[x.kind] : 0), 0)); assert.ok(most <= 84, 'at most ' + most);
});

test('the page: plain about what is real, credits the survey, sends nothing anywhere', () => {
  const html = read('auckland/fireworks/index.html').toString(), js = read('auckland/fireworks/page.js').toString(), css = read('auckland/fireworks/page.css').toString();
  assert.match(html, /<html lang="en-NZ" class="quiet"/); assert.match(html, /This isn\u2019t the official show/); assert.match(html, /at midnight on Thursday 31 December/); assert.match(html, /skycityauckland\.co\.nz/);
  assert.match(html, /LINZ and Auckland Council/); assert.match(html, /CC BY 4\.0/); assert.match(html, /OpenStreetMap/); assert.match(html, /Open-Meteo\.com/);
  assert.match(js, /2027-01-01T01:00\+13:00/, 'the line about the real ones goes once they have gone');
  const words = html.replace(/<[^>]+>/g, ' '); assert.ok(!/\bsafe(ly|st|r|ty)?\b|uncrowded|quieter spot|family[- ]friendly|accessible/i.test(words), 'no safety or crowd claims'); assert.ok(!/Assembl\b|yacht/.test(words));
  const ui = read('auckland/fireworks/new-year.js').toString();
  assert.ok(!/api[_-]?key|AIza|fetch\([^)]*POST/i.test(js + html + ui)); assert.match(js, /prefers-reduced-motion/);
  assert.ok(!/innerHTML[^;]*(say|word|last)/.test(js), 'a name from a link is never put in the page as markup');
  assert.doesNotMatch(ui, /innerHTML[^;]*state\.(to|say|by)/);
  assert.match(ui, /querySelector\('blockquote'\)\.textContent\s*=\s*state\.say/);
  assert.match(css, /focus-visible/);
  for (const f of ['open.webp', 'open-tall.webp', 'share.jpg', 'pohutukawa.webp', 'willow.webp', 'palm.webp', 'peony.webp', 'crackle.webp']) assert.ok(fs.statSync(new URL('auckland/fireworks/img/' + f, root)).size > 900, f);
});

test('wishes preserve the camera and message in the fragment, with bounded text and legacy links', () => {
  const base = 'https://lab.assembl.co.nz/auckland/fireworks/';
  const legacy = restore(base + '?say=Kia+ora&from=water');
  assert.equal(legacy.say, 'Kia ora'); assert.equal(legacy.from, 'water');
  assert.deepEqual(limits, { to: 40, say: 240, by: 40 });
  const wish = { to: 'Māia', say: 'Happy 2027! <b>Two</b> + three & four #5 🥂', by: 'Aroha', sky: 'aurora', from: 'bridge', music: false };
  const url = new URL(link(base + '?say=old', wish));
  assert.equal(url.href, base + '#' + encode(wish));
  assert.deepEqual(restore(url), wish);
  const long = { ...wish, to: 'a'.repeat(41), say: '🥂'.repeat(241), by: 'b'.repeat(41) };
  const bounded = { ...wish, to: 'a'.repeat(40), say: '🥂'.repeat(240), by: 'b'.repeat(40) };
  assert.deepEqual(restore(link(base, long)), bounded);
  assert.deepEqual(restore(base + '#ny=2027&' + new URLSearchParams({ ...long, music: '0' })), bounded);
  assert.equal(restore(link(base, { ...wish, sky: 'photo' })).sky, 'auckland');
});

test('every take lies inside the sound file, and none over another', () => {
  const js = read('auckland/fireworks/page.js').toString(), cuts = new Function('return ' + js.match(/CUTS=(\{.*\})/)[1])(), all = Object.values(cuts).flat().sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < all.length; i++) assert.ok(all[i - 1][0] + all[i - 1][1] <= all[i][0] + 1e-6); assert.ok(all.at(-1)[0] + all.at(-1)[1] < fs.statSync(new URL('auckland/fireworks/sounds.mp3', root)).size * 8 / 96000 + 0.3);
});

test('a sent link: the card it makes keeps the name back, and nothing from the link is written into the page', async () => {
  const { onRequest } = await import('../../functions/_middleware.js'), seen = [], page = String(read('auckland/fireworks/index.html'));
  globalThis.HTMLRewriter = class { rules = []; on(sel, h) { this.rules.push([sel, h]); return this; } transform(res) { for (const [sel, h] of this.rules) h.element({ setAttribute: (k, v) => seen.push([sel, k, v]) }); return res; } };
  try {
    const ask = (q) => onRequest({ request: new Request('https://lab.assembl.co.nz/auckland/fireworks/' + q), next: async () => new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } }), env: {} });
    assert.equal((await ask('')).status, 200); assert.equal(seen.length, 0, 'the plain page is left alone');
    assert.equal((await ask('?say=' + encodeURIComponent('Mila"><script>'))).status, 200);
    assert.deepEqual(seen.map((x) => x[0]), ['meta[property="og:title"]', 'meta[property="og:description"]']); assert.doesNotMatch(JSON.stringify(seen), /Mila|<script/);
    for (const [sel] of seen) assert.ok(page.includes('<' + sel.replace('[', ' ').replace(']', '')), sel + ' is on the page');
  } finally { delete globalThis.HTMLRewriter; }
});

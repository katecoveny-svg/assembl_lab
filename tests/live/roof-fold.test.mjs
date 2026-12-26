import test from 'node:test';
import assert from 'node:assert/strict';
import { drawRoof, roofCap } from '../../roof-solar/look.mjs';
import { foldRoof } from '../../roof-solar/fold.mjs';
import { sheetTile } from '../../roof-solar/photo.mjs';
import { toNZTM } from '../../roof-solar/linz/nztm.js';
import fs from 'node:fs';

// Offline. The roofs are made up; the heights carry the few centimetres of scatter a laser survey has.
const E0 = 1750000, N0 = 5920000, N = 60;
const survey = (roof, inside) => { const data = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const e = i, n = 59 - j; data[j * N + i] = 10 + (inside(e, n) ? roof(e, n) + 0.03 * Math.sin(i * 12.9 + j * 78.2) : 0); } return { n: N, originE: E0, originN: N0 + 59, data }; };
const ring = (pts) => [[...pts, pts[0]].map(([e, n]) => [E0 + e, N0 + n])];
const fold = (dsm, rings) => { const rf = drawRoof(dsm, rings), cap = roofCap(dsm, rings, rf.planes, rf.grid); return foldRoof(dsm, rings, rf, { gs: 0.25, base: 10, cap }); };
const flat = (t) => Math.abs((t.p[1][0] - t.p[0][0]) * (t.p[2][1] - t.p[0][1]) - (t.p[1][1] - t.p[0][1]) * (t.p[2][0] - t.p[0][0])) / 2;

test('fold: a gable comes out as two flat faces that meet along one straight ridge, and covers its outline exactly', () => {
  // 20 m by 12 m, ridge down the middle at n = 26, eaves 3 m up, 25 degrees
  const k = Math.tan(25 * Math.PI / 180), roof = (e, n) => 3 + (6 - Math.abs(n - 26)) * k, rings = ring([[15, 20], [35, 20], [35, 32], [15, 32]]);
  const f = fold(survey(roof, (e, n) => e >= 15 && e <= 35 && n >= 20 && n <= 32), rings);
  assert.equal(f.faces.length, 2);
  assert.ok(Math.abs(f.tris.reduce((s, t) => s + flat(t), 0) - 240) < 0.5, 'plan area');
  for (const e of [17, 25, 33]) {
    assert.ok(Math.abs(f.at(E0 + e, N0 + 26).z - (13 + 6 * k)) < 0.12, 'ridge height');
    assert.ok(Math.abs(f.at(E0 + e, N0 + 21).z - (13 + 1 * k)) < 0.12, 'slope');
  }
  const top = Math.max(...f.tris.flatMap((t) => t.p.map((p) => p[2]))); assert.ok(top < 13 + 6 * k + 0.12, 'nothing stands above the ridge: ' + top);
  assert.ok(f.tris.every((t) => t.face), 'no steps in a plain gable');
});
test('fold: an outline at an angle is cut along its own edge, not in steps', () => {
  const rings = ring([[20, 16], [38, 25], [32, 37], [14, 28]]), inside = (e, n) => { const u = ((e - 20) * 18 + (n - 16) * 9) / 405, v = (-(e - 20) * 6 + (n - 16) * 12) / 180; return u >= -0.02 && u <= 1.02 && v >= -0.03 && v <= 1.03; };
  const f = fold(survey(() => 4, inside), rings), area = Math.abs([[20, 16], [38, 25], [32, 37], [14, 28]].reduce((s, p, i, a) => { const q = a[(i + 1) % 4]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  assert.ok(Math.abs(f.tris.reduce((s, t) => s + flat(t), 0) - area) < area * 0.004, 'plan area');
});
test('photo: names the LINZ sheet tile over a point, in the way LINZ counts at each scale', () => {
  const { e, n } = toNZTM(-41.27639, 174.78028); assert.equal(sheetTile(e, n, 1000).name, 'BQ31_1000_1936'); assert.match(sheetTile(e, n, 500).name, /^BQ31_500_\d{6}$/);
});
test('photo: the list of photo sets is complete: every set has a title, a licensor, a box and a scale LINZ uses', () => {
  const sets = JSON.parse(fs.readFileSync(new URL('../../roof-solar/photos.json', import.meta.url), 'utf8')); assert.ok(sets.length > 200);
  for (const s of sets) { assert.ok(s.t && s.by && s.b.length === 4 && s.b[0] < s.b[2] && s.b[1] < s.b[3] && [500, 1000, 2000, 5000, 10000].includes(s.s) && s.m <= 0.3 && s.y >= 2015, s.p); }
});

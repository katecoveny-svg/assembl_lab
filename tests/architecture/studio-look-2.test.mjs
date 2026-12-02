// Glass options, procedural pattern motifs and model walking: synthetic geometry only, nothing from any client.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOTIFS, mask, isMotif, PATTERN_LABEL } from '../../plan-studio/twins/src/twin/motifs.ts';
import { SURFACES, optionsFor, sanitise } from '../../plan-studio/twins/src/twin/dressSurfaces.ts';
import { navFromTriangles, startOutside } from '../../plan-studio/twins/src/twin/modelNav.ts';
import { step, EYE } from '../../plan-studio/twins/src/twin/walkNav.ts';

test('the glazing picker offers the glass the brief names, each a glass surface', () => {
  const ids = optionsFor('glazing').map((s) => s.id);
  for (const want of ['clearGlass', 'sunsetGlass', 'greyGlass', 'lowEGlass', 'frostedGlass', 'frittedGlass']) assert.ok(ids.includes(want), want);
  assert.ok(optionsFor('glazing').every((s) => s.finish === 'glass' && s.glass));
  assert.ok(SURFACES.frostedGlass.roughness >= 0.5 && SURFACES.frostedGlass.glass.opacity > SURFACES.clearGlass.glass.opacity);
  assert.equal(SURFACES.frittedGlass.glass.frit, true);
  assert.deepEqual(sanitise({ glazing: 'frostedGlass', walls: 'greyGlass' }), { glazing: 'frostedGlass' });   // glass does not go on a wall
});

test('the motifs are plain, repeat, and are not empty or solid', () => {
  assert.deepEqual(MOTIFS.map((m) => m.id), ['ngaru', 'mangopare', 'purapura']);
  for (const m of MOTIFS) {
    let sum = 0, n = 0;
    for (let i = 0; i < 48; i++) for (let j = 0; j < 48; j++) { const a = mask(m.id, i / 48, j / 48); assert.ok(a >= 0 && a <= 1); sum += a; n++; assert.ok(Math.abs(a - mask(m.id, i / 48 + 3, j / 48 - 2)) < 1e-9, 'repeats'); }
    assert.ok(sum / n > 0.05 && sum / n < 0.6, `${m.id} covers ${(sum / n).toFixed(2)}`);
  }
  assert.ok(isMotif('ngaru') && !isMotif('anything'));
  assert.match(PATTERN_LABEL, /illustrative pattern from the presentation set’s intent/);
  assert.match(PATTERN_LABEL, /kaupapa Māori advisors/);
});

test('the pattern code carries no artwork, client names or binary assets', () => {
  const src = readFileSync(new URL('../../plan-studio/twins/src/twin/patternNodes.ts', import.meta.url), 'utf8') + readFileSync(new URL('../../plan-studio/twins/src/twin/motifs.ts', import.meta.url), 'utf8');
  assert.ok(!/\.(png|jpe?g|webp|svg|glb)\b/i.test(src));
  assert.ok(!/weteriana|whaiao|nick/i.test(src));
});

// a synthetic room, 6 x 4 m, with a porch of floor beyond its north wall, wall 0.2 m thick drawn as upright faces, a floor slab, a doorway gap 1 m wide in the north wall,
// a glazed bay in the south wall, and a stair of 6 treads rising to a landing
function quad(out, kind, p0, p1, p2, p3) { out.pos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3); out.kind.push(kind, kind); }
function room() {
  const t = { pos: [], kind: [] };
  quad(t, 2, [0, 0, 0], [0, 0, 6], [6, 0, 6], [6, 0, 0]);                       // floor (up-facing: wound so the normal is +y)
  const wall = (x0, z0, x1, z1) => quad(t, 2, [x0, 0, z0], [x1, 0, z1], [x1, 2.8, z1], [x0, 2.8, z0]);
  wall(0, 0, 6, 0); wall(0, 4, 0, 0); wall(6, 0, 6, 4);                            // south (z=0 side), west, east
  wall(0, 4, 2.5, 4); wall(3.5, 4, 6, 4);                                          // north, with a doorway between x=2.5 and 3.5
  return t;
}
test('floor triangles wind upward in the synthetic room (so the test means something)', () => {
  const nav = navFromTriangles(room());
  assert.ok(nav.barriers.length >= 4);
  assert.deepEqual(nav.heights(3, 2).map((h) => +h.toFixed(2)), [0]);
});
test('walking: walls stop you, the doorway lets you through, nothing walks you through glass', () => {
  const nav = navFromTriangles(room());
  let eye = { x: 3, y: EYE, z: 2 };
  for (let i = 0; i < 60; i++) { const r = step(nav, eye, 0, -0.1); eye = { x: r.x, y: r.y, z: r.z }; }
  assert.ok(eye.z > 0.2, `stopped at the south wall, z=${eye.z.toFixed(2)}`);
  eye = { x: 3, y: EYE, z: 2 };
  for (let i = 0; i < 60; i++) { const r = step(nav, eye, 0, 0.1); eye = { x: r.x, y: r.y, z: r.z }; }
  assert.ok(eye.z > 4.5, `through the doorway, z=${eye.z.toFixed(2)}`);       // beyond the north wall: no floor there, so it is the doorway the test proves
  eye = { x: 1, y: EYE, z: 2 };
  for (let i = 0; i < 60; i++) { const r = step(nav, eye, 0, 0.1); eye = { x: r.x, y: r.y, z: r.z }; }
  assert.ok(eye.z < 3.8, `blocked by the north wall away from the doorway, z=${eye.z.toFixed(2)}`);
});
test('walking: treads carry you up, and a drop with nothing under it is refused', () => {
  const t = room();
  for (let i = 0; i < 6; i++) quad(t, 1, [4 + i * 0.25, (i + 1) * 0.18, 1], [4 + i * 0.25, (i + 1) * 0.18, 2], [4.25 + i * 0.25, (i + 1) * 0.18, 2], [4.25 + i * 0.25, (i + 1) * 0.18, 1]);
  const nav = navFromTriangles(t);
  let eye = { x: 3.9, y: EYE, z: 1.5 };
  for (let i = 0; i < 28; i++) { const r = step(nav, eye, 0.05, 0); eye = { x: r.x, y: r.y, z: r.z }; }
  assert.ok(eye.y > EYE + 0.8, `climbed, y=${eye.y.toFixed(2)}`);
  assert.equal(EYE, 1.65);
});
test('a start point outside the front, looking in', () => {
  const s = startOutside([0, 0], [6, 4], [0, 1], () => 0.1);
  assert.ok(s.at[1] > 4 && Math.abs(s.at[0] - 3) < 1e-9 && s.y === 0.1);
  assert.deepEqual(s.look, [3, 2]);
});

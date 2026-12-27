// The followed light in a building opened from a file (plan-studio/twins/src/twin/light/trace.ts, `deep`), which can stand several rooms
// high: eight by five metres, a room with no window at all below, and above it one with a window in its west wall and a partition half way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tracer } from '../../plan-studio/twins/src/twin/light/trace.ts';

const P = [], C = [], K = [], W = [204, 204, 204], w = 0.1, X = 8, Z = 5;
function box(x0, y0, z0, x1, y1, z1, c, k = 0) {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  for (const f of [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]]) { for (const i of f) P.push(...v[i]); C.push(...c); K.push(k); }
}
for (const [a, b] of [[-0.2, 0], [2.6, 2.9], [5.5, 5.8]]) box(-w, a, -w, X + w, b, Z + w, W);   // ground floor, the floor between, the roof
box(-w, 0, -w, X + w, 2.6, 0, W); box(-w, 0, Z, X + w, 2.6, Z + w, W); box(X, 0, 0, X + w, 2.6, Z, W); box(-w, 0, 0, 0, 2.6, Z, W);
box(-w, 2.9, -w, X + w, 5.5, 0, W); box(-w, 2.9, Z, X + w, 5.5, Z + w, W); box(X, 2.9, 0, X + w, 5.5, Z, W);
box(-w, 2.9, 0, 0, 3.7, Z, W); box(-w, 5, 0, 0, 5.5, Z, W); box(-w, 3.7, 0, 0, 5, 1, W); box(-w, 3.7, 4, 0, 5, Z, W); box(-0.05, 3.7, 1, -0.04, 5, 4, W, 2);   // the window, and its glass
box(4, 2.9, 0, 4.1, 5.5, Z, W); box(2, 3.6, 2, 3, 3.65, 3, W);   // the partition, and a table
box(-60, -1.2, -60, 60, -1, 60, [60, 70, 40]);
const trace = () => new Tracer({ pos: new Float32Array(P), rgb: new Uint8Array(C), kind: new Uint8Array(K), tris: K.length }, [{ x0: 0, x1: X, z0: 0, z1: Z, y: 0 }], { min: [-w, -0.2, -w], max: [X + w, 5.8, Z + w] }, { deep: 4 });
const tr = trace();
const SW = 128, SH = 64, lit = (o = {}, t = tr) => t.light({ sun: [0, 1, 0], sunE: [0, 0, 0], sky: new Float32Array(SW * SH * 3).fill(1), skyW: SW, skyH: SH, lamps: [], lampColour: [1, 1, 1], bounces: 6, ...o });
const level = (x, y, z) => tr.sh[tr.pointFor(x, y, z) * 12];

test('each storey is a room of its own: none of the light above reaches the shut room below', () => {
  lit();
  for (const at of [[1, 1.2, 2.5], [4, 2.4, 2.5], [7, 0.2, 1]]) assert.ok(level(...at) < 0.002, `below, ${at}: ${level(...at)}`);
  assert.ok(level(0.5, 4.1, 2.5) > 0.1, `by the window upstairs: ${level(0.5, 4.1, 2.5)}`);
  assert.ok(level(0.5, 4.1, 2.5) > level(3, 4.1, 2.5), 'and it falls away from the window');
});

test('a partition upstairs keeps the light on its own side, and the sky is bright outside', () => {
  lit();
  assert.ok(level(3.9, 4.1, 2.5) > 0.02, `in front: ${level(3.9, 4.1, 2.5)}`); assert.ok(level(4.3, 4.1, 2.5) < 0.004, `behind: ${level(4.3, 4.1, 2.5)}`);
  assert.ok(level(-2, 1, 2.5) > 0.4 && level(4, 8, 2.5) > 0.6);
});

test('a light is found a place in the ceiling of every room, on both floors, and they light the room below', () => {
  const at = []; for (let i = 0; i < tr.hang.length; i += 4) at.push([tr.hang[i], tr.hang[i + 1]]);
  assert.ok(at.some(([, y]) => Math.abs(y - 2.6) < 0.05), 'downstairs'); assert.ok(at.some(([x, y]) => Math.abs(y - 5.5) < 0.05 && x < 4) && at.some(([x, y]) => Math.abs(y - 5.5) < 0.05 && x > 4), 'and either side of the partition');
  lit({ sky: new Float32Array(SW * SH * 3), hung: 4 }); assert.ok(level(4, 1.2, 2.5) > 0.02, `lit below: ${level(4, 1.2, 2.5)}`);
});

test('a narrow shaft shut in between walls does not spread its dark over the wall outside', () => {
  // built round one of the points the light is held at out of doors, too small to be taken for a room
  const p = tr.pointFor(9.2, 1.2, 2.5), [x, , z] = tr.at.slice(p * 3, p * 3 + 3), r = 0.3; assert.ok(p >= tr.inner && tr.valid[p], 'an outdoor point to build round');
  box(x - r - w, -1, z - r - w, x + r + w, 5, z - r, W); box(x - r - w, -1, z + r, x + r + w, 5, z + r + w, W); box(x - r - w, -1, z - r, x - r, 5, z + r, W); box(x + r, -1, z - r, x + r + w, 5, z + r, W); box(x - r - w, 5, z - r - w, x + r + w, 5.1, z + r + w, W);
  const t = trace(); lit({}, t); let least = 1; for (let q = t.inner; q < t.count; q++) if (Math.hypot(t.at[q * 3] - x, t.at[q * 3 + 2] - z) < 0.4 && t.at[q * 3 + 1] > -0.5 && t.at[q * 3 + 1] < 4.6) least = Math.min(least, t.sh[q * 12]);
  assert.ok(least < 1 && least > 0.15, `the points in the shaft borrow from the open: ${least}`);
});

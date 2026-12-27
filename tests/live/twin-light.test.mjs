// The light on the plan page (plan-studio/twins/src/twin/light/trace.ts), checked against following paths one by one in a plain test room:
// five by four metres, 2.5 m high, white, one window, nothing but an even sky outside.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tracer } from '../../plan-studio/twins/src/twin/light/trace.ts';

const P = [], C = [], K = [], W = [204, 204, 204], w = 0.1;
function box(x0, y0, z0, x1, y1, z1, c, k = 0) {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  for (const f of [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]]) { for (const i of f) P.push(...v[i]); C.push(...c); K.push(k); }
}
box(-w, -0.2, -w, 5 + w, 0, 4 + w, W); box(-w, 2.5, -w, 5 + w, 2.7, 4 + w, W); box(-w, 0, -w, 5 + w, 2.5, 0, W); box(-w, 0, 4, 5 + w, 2.5, 4 + w, W); box(5, 0, 0, 5 + w, 2.5, 4, W);
box(-w, 0, 0, 0, 0.8, 4, W); box(-w, 2.1, 0, 0, 2.5, 4, W); box(-w, 0.8, 0, 0, 2.1, 1, W); box(-w, 0.8, 3, 0, 2.1, 4, W); box(-0.05, 0.8, 1, -0.04, 2.1, 3, W, 2);   // the window is glass
box(-60, -1.2, -60, 60, -1, 60, [60, 70, 40]);
const soup = { pos: new Float32Array(P), rgb: new Uint8Array(C), kind: new Uint8Array(K), tris: K.length };
const tr = new Tracer(soup, [{ x0: 0, x1: 5, z0: 0, z1: 4, y: 0 }], { min: [-w, -0.2, -w], max: [5 + w, 2.7, 4 + w] });
const SW = 128, SH = 64;
const lit = (o = {}) => tr.light({ sun: [0, 1, 0], sunE: [0, 0, 0], sky: new Float32Array(SW * SH * 3).fill(1), skyW: SW, skyH: SH, lamps: [], lampColour: [1, 1, 1], bounces: 8, ...o });
const level = (x, y, z) => tr.sh[tr.pointFor(x, y, z) * 12];

// a small generator with a fixed start, so the check gives the same answer every time
let seed = 7; const R = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function path(x, y, z, dx, dy, dz) {
  const B = tr.boxes; let th = 1;
  for (let d = 0; d < 24; d++) {
    const k = B.hit(x, y, z, dx, dy, dz, 500, false, false, 0); if (k < 0) return th;
    const i = B.order[k] * 3; let nx = B.nrm[k * 3], ny = B.nrm[k * 3 + 1], nz = B.nrm[k * 3 + 2]; if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; }
    x += dx * B.t + nx * 1e-3; y += dy * B.t + ny * 1e-3; z += dz * B.t + nz * 1e-3; th *= soup.rgb[i] / 255;
    const u = R() * 2 - 1, a = R() * 6.2832, s = Math.sqrt(1 - u * u); dx = nx + s * Math.cos(a); dy = ny + u; dz = nz + s * Math.sin(a); const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  }
  return 0;
}

test('in five places in a plain room it agrees with following paths one by one', () => {
  lit();
  for (const [x, y, z] of [[0.5, 1.2, 2], [2.5, 1.2, 2], [4.5, 1.2, 2], [2.5, 0.4, 0.5], [4.6, 0.4, 3.6]]) {
    // the point the page would read, not the place asked for: that is where the light was worked out
    const at = [...tr.at.slice(tr.pointFor(x, y, z) * 3, tr.pointFor(x, y, z) * 3 + 3)]; let sum = 0; const n = 30000;
    for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * 6.2832, q = Math.sqrt(1 - u * u); sum += path(...at, q * Math.cos(a), u, q * Math.sin(a)); }
    const real = sum / n, ours = level(x, y, z);
    assert.ok(Math.abs(ours - real) / real < 0.25, `at ${at.map((v) => v.toFixed(2))}: ${ours.toFixed(3)} beside ${real.toFixed(3)}`);
  }
});

test('it is brightest by the window, and a wall between keeps light out', () => {
  lit();
  assert.ok(level(0.5, 1.2, 2) > level(2.5, 1.2, 2) && level(2.5, 1.2, 2) > level(4.6, 0.4, 3.6));
  lit({ sky: new Float32Array(SW * SH * 3) });
  assert.ok(level(2.5, 1.2, 2) < 1e-6, 'no sky, no sun, no lamps: dark');
});

test('a lamp lights its room and hardly the ground outside', () => {
  lit({ sky: new Float32Array(SW * SH * 3), lamps: [{ p: [2.5, 2.2, 2], i: 10 }] });
  assert.ok(level(2.5, 0.8, 2) > 0.05); assert.ok(level(2.5, 0.8, 2) > level(8.5, 0.8, 2) * 20);
});

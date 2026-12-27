// Daylight let in slowly (plan-studio/twins/src/twin/light/slowday.ts), checked in a plain test room: five by four metres, 2.5 m high, white walls, a
// brown floor, a red box, and one window two metres wide in its west wall with the sun coming in by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tracer } from '../../plan-studio/twins/src/twin/light/trace.ts';
import { BINS, KEPT, KNEE, STEP } from '../../plan-studio/twins/src/twin/light/slowtrace.ts';
import { askDay, day, hour, lookDay, pane, standDay, windows } from '../../plan-studio/twins/src/twin/light/slowday.ts';

const W = [204, 204, 204], w = 0.1, names = ['the wall', 'the floor', 'the ceiling', 'the box', 'the ground'].map((n, i) => ({ up: n, down: n, side: n, wall: i === 0 }));
function room(floor = [120, 80, 50], gap = false, more = () => {}) {
  const P = [], C = [], K = [], Q = [], put = (x0, y0, z0, x1, y1, z1, c, k = 0, part = 0) => {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    for (const f of [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]]) { for (const i of f) P.push(...v[i]); C.push(...c); K.push(k); Q.push(part); }
  };
  put(-w, -0.2, -w, 5 + w, 0, 4 + w, floor, 0, 1); put(-w, 2.5, -w, 5 + w, 2.7, 4 + w, W, 0, 2); put(-w, 0, -w, 5 + w, 2.5, 0, W); put(-w, 0, 4, 5 + w, 2.5, 4 + w, W); put(5, 0, 0, 5 + w, 2.5, gap ? 3 : 4, W);
  put(-w, 0, 0, 0, 0.8, 4, W); put(-w, 2.1, 0, 0, 2.5, 4, W); put(-w, 0.8, 0, 0, 2.1, 1, W); put(-w, 0.8, 3, 0, 2.1, 4, W); put(-0.05, 0.8, 1, -0.04, 2.1, 3, W, 2); put(3.6, 0, 0.5, 4.4, 0.7, 1.3, [160, 40, 40], 0, 3); put(-60, -1.2, -60, 60, -1, 60, [60, 70, 40], 3, 4); more(put);
  const t = new Tracer({ pos: new Float32Array(P), rgb: new Uint8Array(C), kind: new Uint8Array(K), part: new Uint16Array(Q), tris: K.length }, [{ x0: 0, x1: 5, z0: 0, z1: 4, y: 0 }], { min: [-w, -0.2, -w], max: [5 + w, 2.7, 4 + w] }); return t;
}
const unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, S = unit([-1, 0.55, 0.12]), sky = new Float32Array(64 * 32 * 3); for (let j = 0; j < 32; j++) for (let i = 0; i < 64; i++) for (let c = 0; c < 3; c++) sky[(j * 64 + i) * 3 + c] = j < 16 ? [0.5, 0.7, 1][c] : 0.02;
const lights = { sun: S, sunE: [8, 7, 6], sky, skyW: 64, skyH: 32, lamps: [], lampColour: [1, 1, 1], bounces: 8 }, mid = [2.5, 2.4, 2];
const tr = room(); tr.light(lights); const d = day(tr, mid, 0, 128), N = tr.plan.inner.n, cells = new Map([...d.cell].map((c, i) => [c, i]));
const at = (p) => { const x = p % N[0], y = Math.floor(p / N[0]) % N[1], z = Math.floor(p / (N[0] * N[1])); return cells.get((z * tr.plan.tex.h + y) * tr.plan.tex.w + x); };

test('the window lets in all of this room’s light, and less of it where part of the wall is open', () => {
  assert.ok(d.share.length > 60); assert.ok(d.share.every((v) => v > 0.999)); const gap = room([120, 80, 50], true); gap.light(lights); const g = day(gap, mid, 0, 64); const v = [...g.share].filter((q) => q > 0); assert.ok(Math.max(...v) < 1 && Math.min(...v) < 0.9 && Math.min(...v) >= 0, `${Math.min(...v)} to ${Math.max(...v)}`);
});

test('nothing is lit before light could have come from the glass', () => {
  const bin = (j) => (j <= KNEE ? j : KNEE + (j - KNEE) * 2); for (let p = 0; p < tr.inner; p++) { const i = tr.valid[p] ? at(p) : undefined; if (i === undefined) continue; const near = tr.at[p * 3] + 0.04; let last = 0; for (let j = 0; j < KEPT; j++) { const v = d.time[(i * KEPT + j) * 4]; if (bin(j) * STEP < near - 1e-3) assert.ok(v < 1e-3, `${v}: ${near.toFixed(2)} m from the glass, lit after ${(bin(j) * STEP).toFixed(1)} m`); assert.ok(v >= last - 1e-6); last = v; } assert.ok(Math.abs(last - 1) < 1e-5); }
  assert.equal(d.curve.length, BINS); assert.equal(d.curve[0], 0); assert.ok(Math.abs(d.curve[BINS - 1] - 1) < 1e-6);
});

test('a patch of sun knows how far it has come since the glass', () => {
  const g = d.gate, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], read = (p) => { const o = (Math.floor(((dot(g.v, p) - g.min[1]) / g.size) * g.n) * g.n + Math.floor(((dot(g.u, p) - g.min[0]) / g.size) * g.n)) * 4, m = [...g.data.slice(o, o + 3)]; return (g.data[o + 3] - dot(m, p)) / dot(m, g.s); };
  let sunny = 0; for (let x = 0.3; x < 5; x += 0.2) for (let z = 0.3; z < 4; z += 0.2) { const p = [x, 0.01, z]; if (tr.boxes.hit(...p, ...S, 80, true, false, 0) >= 0) continue; const way = pane(tr, ...p, ...S, 80); assert.ok(way > 0); sunny++; const e = read(p); assert.ok(Number.isFinite(e), `no pane for ${p}`); assert.ok(Math.abs(e - way) < 0.03, `${e.toFixed(3)} m beside ${way.toFixed(3)} m`); } assert.ok(sunny > 30, `${sunny} places in the sun`);
});

test('the hour chosen is the one that sends the sun furthest in', () => {
  const suns = [[-1, 3, 0], [-1, 0.6, 0.1], [1, 0.5, 0], [0, 1, 1]].map((v, h) => ({ h, v: unit(v), e: 7 })), b = hour(tr, mid, 0, suns); assert.equal(b.h, 1); assert.ok(b.lit > 0.03 && b.deep > 2, JSON.stringify(b)); assert.equal(hour(tr, mid, 0, [suns[2]]), null, 'no window that way');
  const v = standDay(tr, mid, 0, 1.6, 52); assert.ok(v.eye[0] > 0.2 && v.eye[0] < 4.8 && v.eye[2] > 0.2 && v.eye[2] < 3.8, v.eye.join());
});

const toward = (a, b) => { const v = unit(b.map((q, i) => q - a[i])); return [...a, ...v]; };
test('a touch by day tells the sun from the sky and from what they came off, and what a black floor would cost', () => {
  const eye = [4.5, 1.5, 2.6], up = askDay(tr, toward(eye, [2.5, 2.5, 2]), names, [1, 0]); assert.equal(up.on, 'the ceiling'); assert.equal(up.own, 0); assert.ok(Math.abs(up.own + up.sky + up.parts.reduce((a, p) => a + p.share, 0) - 1) < 1e-6); assert.ok(up.parts[0].name === 'the floor', up.parts.map((p) => p.name + p.share.toFixed(2)).join()); assert.ok(up.parts.some((p) => p.name === 'the ground'));
  let lit = null; for (let x = 0.6; x < 4 && !lit; x += 0.2) if (tr.boxes.hit(x, 0.01, 2, ...S, 80, true, false, 0) < 0) lit = [x, 0, 2]; const f = askDay(tr, toward(eye, lit), names, null); assert.equal(f.on, 'the floor'); assert.ok(f.own > 0.6, f.own); assert.ok(Math.abs(f.first - pane(tr, ...lit, ...S, 80)) < 0.15);
  const said = up.parts[0].touch[0], dark = room([0, 0, 0]); dark.light(lights); const g = askDay(dark, toward(eye, [2.5, 2.5, 2]), names, null); assert.ok(Math.abs(g.all / up.all - said) < 0.06, `said ${said.toFixed(3)}, was ${(g.all / up.all).toFixed(3)}`);
  // the light that lands there, beside what the points of light round about hold
  const p = up.spot, m = tr.pointFor(p[0], p[1] - 0.15, p[2]), o = m * 12, LUM = [0.27, 0.6, 0.13]; let e = 0; for (let c = 0; c < 3; c++) e += LUM[c] * (Math.PI * tr.sh[o + c * 4] - 2 * Math.PI * tr.sh[o + c * 4 + 2]); assert.ok(Math.abs(e - up.all) / up.all < 0.25, `${e.toFixed(3)} beside ${up.all.toFixed(3)}`);
});

test('the eye is set by what is in the picture: the room, its brightest part, and what stands outside the window', () => {
  const eye = [4.5, 1.5, 2.6], to = lookDay(tr, eye, [0, 1.4, 2], 1.6, 52), away = lookDay(tr, [1, 1.5, 2], [5, 1.4, 2.4], 1.6, 52); assert.ok(to.share > 0.05 && to.share < 0.6, to.share); assert.ok(to.out > 0); assert.equal(away.share, 0); assert.equal(away.out, 0);
  for (const v of [to, away]) { assert.ok(v.mid > 0 && v.top > v.mid, JSON.stringify(v)); assert.ok(Math.abs(v.light[0] * 0.27 + v.light[1] * 0.6 + v.light[2] * 0.13 - 1) < 1e-3, v.light.join()); }
  // the window is 2 m by 1.3 m and 2.5 m away: about a thirtieth of all there is to see
  const seen = windows(tr, mid, 0); assert.ok(seen > 0.02 && seen < 0.045, seen);
});

test('a point shut in a bedside table takes its light from its own room, and not from the one next door', () => {
  const G = tr.plan.inner, x = G.n[0] - 1, z = G.n[2] - 1, c = [G.min[0] + (x + 0.5) * G.step[0], G.min[1] + 0.5 * G.step[1], G.min[2] + (z + 0.5) * G.step[2]], h = 0.24, e = 0.02;
  const t = room([120, 80, 50], false, (put) => { for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const lo = c.map((v) => v - h), hi = c.map((v) => v + h); if (s < 0) hi[a] = lo[a] + e; else lo[a] = hi[a] - e; put(...lo, ...hi, W); } }); t.light(lights);
  const p = z * G.n[1] * G.n[0] + x; assert.equal(t.valid[p], 0); const q = t.lend[p]; assert.ok(q !== p && t.valid[q]); assert.ok(t.sh[p * 12] > 0 && t.sh[p * 12] === t.sh[q * 12]);
});

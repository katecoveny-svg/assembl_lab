// Slow light in any building (plan-studio/twins/src/twin/light/slowtrace.ts), checked in a plain test room against following paths of light one by
// one: five by four metres, 2.5 m high, white walls, a brown floor, a red box in the middle, one window, one lamp under the ceiling.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tracer } from '../../plan-studio/twins/src/twin/light/trace.ts';
import { BINS, KEPT, KNEE, STEP, ask, bright, goes, inSight, slow, stand } from '../../plan-studio/twins/src/twin/light/slowtrace.ts';

const W = [204, 204, 204], w = 0.1, names = ['the wall', 'the floor', 'the ceiling', 'the box', 'the ground'].map((n, i) => ({ up: n, down: n, side: n, wall: i === 0 }));
function room(box = [160, 40, 40], ceiling = W) {
  const P = [], C = [], K = [], Q = [], put = (x0, y0, z0, x1, y1, z1, c, k = 0, part = 0) => {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    for (const f of [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]]) { for (const i of f) P.push(...v[i]); C.push(...c); K.push(k); Q.push(part); }
  };
  put(-w, -0.2, -w, 5 + w, 0, 4 + w, [120, 80, 50], 0, 1); put(-w, 2.5, -w, 5 + w, 2.7, 4 + w, ceiling, 0, 2); put(-w, 0, -w, 5 + w, 2.5, 0, W); put(-w, 0, 4, 5 + w, 2.5, 4 + w, W); put(5, 0, 0, 5 + w, 2.5, 4, W);
  put(-w, 0, 0, 0, 0.8, 4, W); put(-w, 2.1, 0, 0, 2.5, 4, W); put(-w, 0.8, 0, 0, 2.1, 1, W); put(-w, 0.8, 3, 0, 2.1, 4, W); put(-0.05, 0.8, 1, -0.04, 2.1, 3, W, 2); put(1.2, 0, 1.4, 2.2, 0.7, 2.6, box, 0, 3); put(-60, -1.2, -60, 60, -1, 60, [60, 70, 40], 3, 4);
  return new Tracer({ pos: new Float32Array(P), rgb: new Uint8Array(C), kind: new Uint8Array(K), part: new Uint16Array(Q), tris: K.length }, [{ x0: 0, x1: 5, z0: 0, z1: 4, y: 0 }], { min: [-w, -0.2, -w], max: [5 + w, 2.7, 4 + w] });
}
const L = { p: [2.5, 2.4, 2], i: 6, colour: [1, 1, 1], shape: [1, 0, 0, 0.26, 0.5, 0.16], ball: 0.04, own: 0.08, floor: 0, wide: 0.05 }, LUM = [0.27, 0.6, 0.13];
const tr = room(), s = slow(tr, L), N = tr.plan.inner.n, cells = new Map([...s.cell].map((c, i) => [c, i]));
const at = (p) => { const x = p % N[0], y = Math.floor(p / N[0]) % N[1], z = Math.floor(p / (N[0] * N[1])); return cells.get((z * tr.plan.tex.h + y) * tr.plan.tex.w + x); };
let seed = 11; const R = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function straight(p, n) { const v = L.p.map((q, i) => q - p[i]), d = Math.hypot(...v), c = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / d; if (c <= 0) return 0; const e = (L.i * goes(L.shape, v[1] / d) * c) / (d * d + L.wide ** 2); return tr.boxes.hit(...p, v[0] / d, v[1] / d, v[2] / d, d - L.own, true, false, 0) >= 0 ? 0 : e; }
function path(o, d) {
  const B = tr.boxes; let t = 1, sum = 0;
  for (let j = 0; j < 40; j++) {
    const k = B.hit(...o, ...d, 80, false, false, 0); if (k < 0) return sum; const far = B.t, c = B.order[k] * 3; let n = [B.nrm[k * 3], B.nrm[k * 3 + 1], B.nrm[k * 3 + 2]]; if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0) n = n.map((v) => -v);
    o = o.map((v, i) => v + d[i] * far + n[i] * 0.002); t *= LUM.reduce((a, l, i) => a + (l * tr.soup.rgb[c + i]) / 255, 0); sum += (t * straight(o, n)) / Math.PI;
    const u = R() * 2 - 1, a = R() * 6.2832, q = Math.sqrt(1 - u * u); d = [n[0] + q * Math.cos(a), n[1] + u, n[2] + q * Math.sin(a)]; const l = Math.hypot(...d); d = d.map((v) => v / l); if (j > 3) { if (R() > 0.8) return sum; t /= 0.8; }
  }
  return sum;
}

test('what has come off things in the end agrees with following paths one by one', () => {
  for (const m of [[2.5, 1.2, 2], [0.5, 0.4, 0.5], [2.5, 0.4, 3], [4.5, 2.2, 3.5]]) {
    const p = tr.pointFor(...m), from = [...tr.at.slice(p * 3, p * 3 + 3)]; let sum = 0; const n = 20000; for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * 6.2832, q = Math.sqrt(1 - u * u); sum += path(from, [q * Math.cos(a), u, q * Math.sin(a)]); }
    const i = at(p), ours = LUM.reduce((a, l, c) => a + l * s.rgb[i * 3 + c], 0), real = sum / n; assert.ok(Math.abs(ours - real) / real < 0.08, `at ${from.map((v) => v.toFixed(2))}: ${ours.toFixed(4)} beside ${real.toFixed(4)}`);
  }
});

test('light is never early, only ever grows, and is all there at the end', () => {
  const bin = (j) => (j <= KNEE ? j : KNEE + (j - KNEE) * 2); let seen = 0;
  for (let p = 0; p < tr.inner; p++) {
    const i = tr.valid[p] ? at(p) : undefined; if (i === undefined) continue; seen++; const near = Math.hypot(...[0, 1, 2].map((a) => tr.at[p * 3 + a] - L.p[a])); let last = 0;
    for (let j = 0; j < KEPT; j++) { const v = s.time[(i * KEPT + j) * 4]; if (bin(j) * STEP < near) assert.equal(v, 0, `light ${near.toFixed(2)} m off was there after ${(bin(j) * STEP).toFixed(1)} m`); assert.ok(v >= last - 1e-6); last = v; } assert.ok(Math.abs(last - 1) < 1e-5);
  }
  assert.ok(seen > 60); assert.equal(s.curve.length, BINS); assert.equal(s.curve[0], 0); assert.ok(Math.abs(s.curve[BINS - 1] - 1) < 1e-6);
});

const toward = (a, b) => { const v = b.map((q, i) => q - a[i]), l = Math.hypot(...v); return [...a, ...v.map((q) => q / l)]; };
test('a touch says what the light came off, and the shares add up', () => {
  const f = ask(tr, toward([4, 1.5, 3], [2.5, 2.5, 3]), names, [1, 0]); assert.equal(f.on, 'the ceiling'); assert.equal(f.own, 0, 'the lamp sends nothing up');
  assert.ok(Math.abs(f.own + f.parts.reduce((a, p) => a + p.share, 0) - 1) < 1e-6); for (const p of f.parts) assert.ok(Math.abs(p.touch.reduce((a, v) => a + v, 0) - 1) < 1e-6, p.name);
  assert.ok(f.parts.some((p) => p.name === 'the floor') && f.parts.some((p) => p.name === 'the north wall')); assert.ok(f.first > 2.4 && f.half > f.first);
  for (const p of f.paths) assert.deepEqual(p.points.slice(0, 3), L.p, 'every way starts at the lamp');
  const floor = ask(tr, toward([4, 1.5, 3], [3.2, 0, 2.2]), names, null); assert.equal(floor.on, 'the floor'); assert.ok(floor.own > 0.4); assert.ok(!floor.parts.some((p) => /north|south|east|west/.test(p.name)), 'no compass, no compass names');
});

test('what a spot would lose to a black ceiling is what it does lose', () => {
  const eye = toward([4, 1.4, 3], [5, 0.6, 2]), f = ask(tr, eye, names, null), c = f.parts.find((p) => p.name === 'the ceiling'), said = c.touch[0], dark = room([160, 40, 40], [0, 0, 0]); slow(dark, L); const g = ask(dark, eye, names, null); slow(tr, L);
  assert.ok(Math.abs(g.all / f.all - said) < 0.06, `said ${said.toFixed(3)}, was ${(g.all / f.all).toFixed(3)}`);
});

test('the place found to stand is in the room, sees the lamp, and is bright once it is on', () => {
  for (const [shape, fov] of [[1.6, 52], [0.5, 72]]) { const v = stand(tr, L, shape, fov); assert.ok(v.eye[0] > 0.2 && v.eye[0] < 4.8 && v.eye[2] > 0.2 && v.eye[2] < 3.8, v.eye.join()); assert.ok(inSight(tr, v.eye, L)); const b = bright(tr, v.eye, v.look, shape, fov); assert.ok(b.mid > 0.02 && b.top >= b.mid && b.before < b.mid / 100); }
  assert.ok(!inSight(tr, [1.7, 0.3, 2], L), 'not from inside the box');
});

test('getting surfaces ready leaves every picture its own lights: a lamp whose shadow sees no sun does not take the sun out of the room', async () => {
  // three.js keeps one set of lights for a scene, and a lamp's shadow is drawn by a camera that may see none of them. Read after that, a floor was made with no sun in it and stayed so
  const fs = await import('node:fs'), at = (p) => new URL('../../plan-studio/twins/' + p, import.meta.url), src = fs.readFileSync(at('src/twin/light/ready.ts'), 'utf8');
  assert.match(src, /seen: by\?\.getLights \? \[\.\.\.by\.getLights\(\)\] : null/); assert.match(src, /home\?\.setLights\(had\)/); assert.match(src, /r\.info\.calls = i\.turn; if \(i\.seen\) i\.lights\.setLights\(i\.seen\)/); assert.match(src, /r\.info\.calls = calls; if \(i\.seen\) i\.lights\.setLights\(had\)/);
  for (const page of ['drop', '16a']) { const f = fs.readdirSync(at(page + '/assets/')).filter((n) => /^light-.*\.js$/.test(n)); assert.equal(f.length, 1); const js = fs.readFileSync(at(page + '/assets/' + f[0]), 'utf8'); assert.ok(/info\.calls=/.test(js) && js.match(/\.setLights\(/g).length >= 3, page); }
});

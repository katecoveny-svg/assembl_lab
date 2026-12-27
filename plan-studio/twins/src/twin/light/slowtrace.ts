// Light with the brakes on. The tracer (trace.ts) knows what every ray from every point meets and how far off it is, so it can also say
// when a lamp's light gets there: straight to the first thing, off that to the next, and so on, a bin of distance at a time. Because light
// only ever goes forwards, one pass from the first bin to the last is every bounce there is.
//
// It also finds a good place to stand to watch a lamp, how bright what you see from there is, and, for a spot that is touched, what its
// light last came off, by which ways, and what it would lose or gain if that were painted another colour.
import { GLASS, LAND, LEAF, SLAB, type Tracer } from './trace.ts';

export interface SlowLamp {
  p: [number, number, number]; i: number; colour: [number, number, number];
  /** how much of it goes down, out to the sides and up; where one gives way to the next, as cosines from straight down and straight up; and how softly */
  shape: [number, number, number, number, number, number];
  /** its own size, and how far round it its fitting reaches, which is not in its way; the floor under it */
  ball: number; own: number; floor: number; /** how wide what glows is: a shade lights the wall beside it less than a bare point would */ wide: number;
}
/** what a part is called: from above, from below and from the side. `wall`: say which wall, where north is known */
export interface PartName { up: string; down: string; side: string; wall?: boolean }

/** metres to a bin, how many bins, and how many of the first are kept one by one (the rest are kept in twos) */
export const STEP = 0.4, BINS = 57, KNEE = 20, KEPT = KNEE + (BINS - 1 - KNEE) / 2 + 1;
const kept = (j: number) => (j <= KNEE ? j : KNEE + (j - KNEE) * 2);
export const LUM = [0.27, 0.6, 0.13], REACH = 15;

const soft = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** how much of a lamp goes one way: `down` is the cosine from straight down */
export function goes(s: SlowLamp['shape'], down: number) {
  const [d, o, u, a, b, h] = s, x = u + (o - u) * soft(-b - h, -b + h, down); return x + (d - x) * soft(a - h, a + h, down);
}

export interface Slowed { cell: Int32Array; step: Int32Array; rgb: Float32Array; time: Float32Array; curve: number[]; points: number }

/** what is known of the lamp followed last, for touching and for judging how bright a view is */
interface Kept { L: SlowLamp; id: Int32Array; fin: Float32Array; lum: Float32Array }
let last: Kept | null = null;

export function slow(t: Tracer, L: SlowLamp): Slowed {
  const B = t.boxes, N = t.count, rgb = t.soup.rgb, { hitK, hitP, flip, near, from, at } = t, [lx, ly, lz] = L.p;
  // only what is near enough to be lit by it
  const id = new Int32Array(N).fill(-1), who: number[] = [];
  for (let p = 0; p < N; p++) if (t.valid[p] && Math.hypot(at[p * 3] - lx, at[p * 3 + 1] - ly, at[p * 3 + 2] - lz) < REACH) { id[p] = who.length; who.push(p); }
  const A = who.length, start = new Int32Array(A + 1); let n = 0;
  for (let a = 0; a < A; a++) { start[a] = n; for (let q = from[who[a]]; q < from[who[a] + 1]; q++) if (hitK[q] >= 0) n++; } start[A] = n;
  // a ray: which way it goes, which way what it met faces, how much that sends on (grey, then red, green and blue), how many bins off it is, what lands
  // there straight from the lamp and when that is back here, and the point that stands for the rest
  const S = 15, R = new Float32Array(n * S); let o = 0;
  for (let a = 0; a < A; a++) {
    const p = who[a], x = at[p * 3], y = at[p * 3 + 1], z = at[p * 3 + 2], q0 = from[p], q1 = from[p + 1], D = t.dirs[p < t.inner ? 0 : 1], w = 1 / (255 * Math.PI * (q1 - q0));
    for (let q = q0; q < q1; q++) {
      const k = hitK[q]; if (k < 0) continue; const g = flip[q] ? -1 : 1, nx = B.nrm[k * 3] * g, ny = B.nrm[k * 3 + 1] * g, nz = B.nrm[k * 3 + 2] * g, r = (q - q0) * 3, slab = B.kind[k] === LAND && near[q] >= 0 && near[q] < t.inner, c = slab ? 0 : B.order[k] * 3, tone = slab ? SLAB : rgb;
      const px = hitP[q * 3], py = hitP[q * 3 + 1], pz = hitP[q * 3 + 2], dx = lx - px, dy = ly - py, dz = lz - pz, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), far = Math.hypot(px - x, py - y, pz - z);
      let e = 0; const cos0 = (nx * dx + ny * dy + nz * dz) / d, cos = B.kind[k] === LEAF ? Math.abs(cos0) * 0.75 : cos0;
      if (cos > 0 && d < REACH) { e = (L.i * goes(L.shape, dy / d) * cos) / (d2 + L.wide * L.wide); if (e < 1e-4 || B.hit(px, py, pz, dx / d, dy / d, dz / d, d - L.own, true, false, q % 61) >= 0) e = 0; }
      R[o] = D[r]; R[o + 1] = D[r + 1]; R[o + 2] = D[r + 2]; R[o + 3] = nx; R[o + 4] = ny; R[o + 5] = nz; R[o + 6] = (tone[c] * LUM[0] + tone[c + 1] * LUM[1] + tone[c + 2] * LUM[2]) * w; R[o + 7] = far / STEP;
      R[o + 8] = e; R[o + 9] = (far + d) / STEP; R[o + 10] = near[q] < 0 ? -1 : id[t.valid[near[q]] ? near[q] : t.lend[near[q]]]; R[o + 11] = tone[c] * w; R[o + 12] = tone[c + 1] * w; R[o + 13] = tone[c + 2] * w; o += S;
    }
  }
  // how much has come by the end of each bin, and from which side
  const C = new Float32Array(A * BINS * 4), PI = Math.PI, TAU = 2 * Math.PI;
  for (let k = 1; k < BINS; k++) for (let a = 0; a < A; a++) {
    let r0 = 0, r1 = 0, r2 = 0, r3 = 0; const end = start[a + 1] * S;
    for (let q = start[a] * S; q < end; q += S) {
      const d = k - R[q + 7]; if (d <= 0) continue; let E = 0; const x = k - R[q + 9]; if (x > 0) E = x < 1 ? R[q + 8] * x : R[q + 8];
      const m = R[q + 10]; if (m >= 0) {
        // a hop shorter than a bin reads the bin before
        let i = d | 0, f = d - i; if (i + 1 >= k) { i = k - 1; f = 0; } const c = (m * BINS + i) * 4, g = 1 - f;
        const l = PI * (C[c] * g + C[c + 4] * f) + TAU * ((C[c + 1] * g + C[c + 5] * f) * R[q + 3] + (C[c + 2] * g + C[c + 6] * f) * R[q + 4] + (C[c + 3] * g + C[c + 7] * f) * R[q + 5]); if (l > 0) E += l;
      }
      if (E === 0) continue; E *= R[q + 6]; r0 += E; r1 += E * R[q]; r2 += E * R[q + 1]; r3 += E * R[q + 2];
    }
    const c = (a * BINS + k) * 4; C[c] = r0; C[c + 1] = r1; C[c + 2] = r2; C[c + 3] = r3;
  }
  // and what colour it is in the end
  let was = new Float32Array(A * 12), now = new Float32Array(A * 12);
  for (let turn = 0; turn < 10; turn++) {
    now.fill(0);
    for (let a = 0; a < A; a++) { const u = a * 12, end = start[a + 1] * S; for (let q = start[a] * S; q < end; q += S) {
      const m = R[q + 10], e = R[q + 8]; if (m < 0 && e === 0) continue;
      for (let c = 0; c < 3; c++) { let E = e * L.colour[c]; if (m >= 0) { const v = m * 12 + c * 4, l = PI * was[v] + TAU * (was[v + 1] * R[q + 3] + was[v + 2] * R[q + 4] + was[v + 3] * R[q + 5]); if (l > 0) E += l; } E *= R[q + 11 + c]; const v = u + c * 4; now[v] += E; now[v + 1] += E * R[q]; now[v + 2] += E * R[q + 1]; now[v + 3] += E * R[q + 2]; }
    } }
    const s = was; was = now; now = s;
  }
  const out = laid(t, id, C, was);
  // how much of its light is in the room by each bin: what goes past each point straight from the lamp, and what has come off things
  const curve = new Array(BINS).fill(0);
  for (let a = 0; a < A; a++) {
    const p = who[a]; if (p >= t.inner) continue; const dx = lx - at[p * 3], dy = ly - at[p * 3 + 1], dz = lz - at[p * 3 + 2], d = Math.hypot(dx, dy, dz) || 1e-3; for (let k = 0; k < BINS; k++) curve[k] += C[(a * BINS + k) * 4];
    if (d < L.own || B.hit(at[p * 3], at[p * 3 + 1], at[p * 3 + 2], dx / d, dy / d, dz / d, d - L.own, true, false, 0) < 0) { const e = (L.i * goes(L.shape, dy / d)) / Math.max(0.3, d * d) / (4 * PI); for (let k = Math.ceil(d / STEP); k < BINS; k++) curve[k] += e; }
  }
  const top = curve[BINS - 1] || 1; const lum = new Float32Array(A * 4); for (let a = 0; a < A; a++) for (let q = 0; q < 4; q++) lum[a * 4 + q] = C[(a * BINS + BINS - 1) * 4 + q];
  last = { L, id, fin: was, lum }; return { ...out, curve: curve.map((v) => v / top), points: A };
}
/** for the 3D view: every place in its block of light that gets any, how far it is there from red to green to blue, its colour in the end, and how
    much of that has come, and from which side, by each bin */
export function laid(t: Tracer, id: Int32Array, C: Float32Array, was: Float32Array) {
  const { inner, outer, tex } = t.plan, cell: number[] = [], step: number[] = [], of: number[] = []; let base = 0, slab = 0;
  for (const G of [inner, outer]) {
    const [nx, ny, nz] = G.n;
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let p = base + z * ny * nx + y * nx + x; if (!t.valid[p]) p = t.lend[p]; const a = id[p]; if (a < 0 || C[(a * BINS + BINS - 1) * 4] < 1e-7) continue; cell.push(((slab + z) * tex.h + y) * tex.w + x); step.push(nz * tex.h * tex.w); of.push(a); }
    base += nx * ny * nz; slab += 3 * nz;
  }
  const n1 = cell.length, colour = new Float32Array(n1 * 3), time = new Float32Array(n1 * KEPT * 4);
  for (let i = 0; i < n1; i++) { const a = of[i], u = a * 12, all = C[(a * BINS + BINS - 1) * 4]; for (let q = 0; q < 3; q++) colour[i * 3 + q] = was[u + q * 4]; for (let j = 0; j < KEPT; j++) { const b = (a * BINS + kept(j)) * 4, v = (i * KEPT + j) * 4; for (let q = 0; q < 4; q++) time[v + q] = C[b + q] / all; } }
  return { cell: Int32Array.from(cell), step: Int32Array.from(step), rgb: colour, time };
}

/** what lands on a place straight from a lamp, at a point of the lamp picked by `u` and `v`; and how far that is */
function straight(t: Tracer, L: SlowLamp, p: number[], n: number[], u: number, v: number): number {
  const c = 2 * u - 1, s = Math.sqrt(Math.max(0, 1 - c * c)) * L.ball, f = v * Math.PI * 2, X = L.p[0] + s * Math.cos(f) - p[0], Y = L.p[1] + c * L.ball - p[1], Z = L.p[2] + s * Math.sin(f) - p[2], d = Math.hypot(X, Y, Z), cos = (X * n[0] + Y * n[1] + Z * n[2]) / d;
  if (cos <= 0) return 0; const e = (L.i * goes(L.shape, Y / d) * cos) / (d * d + L.wide * L.wide); if (e < 1e-6) return 0;
  return t.boxes.hit(p[0], p[1], p[2], X / d, Y / d, Z / d, d - L.own, true, false, 0) >= 0 ? 0 : e;
}
export const faces = (t: Tracer, k: number, dx: number, dy: number, dz: number) => { const m = t.boxes.nrm, s = m[k * 3] * dx + m[k * 3 + 1] * dy + m[k * 3 + 2] * dz > 0 ? -1 : 1; return [m[k * 3] * s, m[k * 3 + 1] * s, m[k * 3 + 2] * s]; };
/** the light on a place in the end, in grey: straight from the lamp, off everything else, and what was there before it came on */
function lands(t: Tracer, K: Kept, p: number[], n: number[]): [number, number, number] {
  const m = t.pointFor(p[0] + n[0] * t.slack, p[1] + n[1] * t.slack, p[2] + n[2] * t.slack), a = m < 0 ? -1 : K.id[t.valid[m] ? m : t.lend[m]]; let round = 0, before = 0;
  if (a >= 0) round = Math.max(0, Math.PI * K.lum[a * 4] + 2 * Math.PI * (K.lum[a * 4 + 1] * n[0] + K.lum[a * 4 + 2] * n[1] + K.lum[a * 4 + 3] * n[2]));
  if (m >= 0 && t.sh) for (let c = 0; c < 3; c++) before += LUM[c] * Math.max(0, Math.PI * t.sh[m * 12 + c * 4] + 2 * Math.PI * (t.sh[m * 12 + c * 4 + 1] * n[0] + t.sh[m * 12 + c * 4 + 2] * n[1] + t.sh[m * 12 + c * 4 + 3] * n[2]));
  return [straight(t, K.L, p, n, 0.5, 0), round, before];
}

// ---- where to stand to watch it --------------------------------------------------------------------------------------------------
/** rays across a view: `f` hears each direction, and how far across and up the picture it is (-1 to 1) */
export function across(yaw: number, pitch: number, aspect: number, fov: number, nx: number, ny: number, f: (d: [number, number, number], u: number, v: number) => void) {
  const T = Math.tan((fov * Math.PI) / 360), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), F = [cy * cp, sp, sy * cp], R = [-sy, 0, cy], U = [-cy * sp, cp, -sy * sp];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u = ((i + 0.5) / nx) * 2 - 1, v = 1 - ((j + 0.5) / ny) * 2, a = u * T * aspect, b = v * T, l = Math.hypot(1, a, b); f([(F[0] + R[0] * a + U[0] * b) / l, (F[1] + R[1] * a + U[1] * b) / l, (F[2] + R[2] * a + U[2] * b) / l], u, v); }
}
export interface Stand { eye: [number, number, number]; look: [number, number, number]; worth: number }
/** a place in the lamp's room, at the height of a person's eyes, that sees the lamp and as much else as it can */
export function stand(t: Tracer, L: SlowLamp, aspect: number, fov: number): Stand | null {
  const B = t.boxes, tall = 1.52, y = L.floor + tall, [lx, , lz] = L.p, spots: [number, number][] = []; let best: Stand | null = null;
  for (let a = 0; a < 20; a++) { const q = (a / 20) * Math.PI * 2 + 0.07, dx = Math.cos(q), dz = Math.sin(q), own = L.own + 0.02, h = B.hit(lx + dx * own, y, lz + dz * own, dx, 1e-5, dz, 12, false, true, 0), wall = own + (h >= 0 ? B.t : 12); for (const r of [wall - 0.42, wall * 0.72]) if (r > 0.9 && r < 7.5) spots.push([lx + dx * r, lz + dz * r]); }
  for (const [x, z] of spots) {
    // room to stand: indoors, nothing within reach, and the lamp's own floor underfoot
    let clear = t.indoors(x, y, z); for (let a = 0; a < 8 && clear; a++) { const q = (a * Math.PI) / 4, h = B.hit(x, y, z, Math.cos(q), 1e-5, Math.sin(q), 0.32, true, true, 0); if (h >= 0) clear = false; } if (!clear) continue;
    if (B.hit(x, y, z, 1e-5, -1, 1e-5, 3, false, true, 0) < 0 || B.t < tall - 1.1) continue;
    const to = Math.atan2(lz - z, lx - x), away = Math.hypot(lx - x, lz - z), pitch = -0.09;
    for (const turn of [-0.62, -0.42, -0.24, 0, 0.24, 0.42, 0.62]) {
      const yaw = to + turn * (aspect > 1 ? 1 : 0.55); let sum = 0, n = 0, out = 0, close = 0, lit = 0; const seen = new Set<number>();
      across(yaw, pitch, aspect, fov, 9, 7, (d) => { n++; const k = B.hit(x, y, z, d[0], d[1], d[2], 40, false, true, 0), s = k < 0 ? 40 : B.t; if (k < 0 || B.kind[k] === GLASS) out++; if (s < 1.05) close++; sum += Math.min(s, 7); if (k >= 0 && t.soup.part) seen.add(t.soup.part[B.order[k]]); if (k >= 0 && B.kind[k] !== GLASS) { const m = faces(t, k, d[0], d[1], d[2]); if (straight(t, L, [x + d[0] * s + m[0] * 0.01, y + d[1] * s + m[1] * 0.01, z + d[2] * s + m[2] * 0.01], m, 0.5, 0) > L.i * 0.03) lit++; } });
      // where the lamp is in the picture
      const T = Math.tan((fov * Math.PI) / 360), dy = L.p[1] - y, f = away * Math.cos(turn * (aspect > 1 ? 1 : 0.55)), up = (dy / Math.max(0.3, f) - Math.tan(pitch)) / T, side = Math.abs(Math.tan(turn * (aspect > 1 ? 1 : 0.55))) / (T * aspect);
      const shown = up > -0.8 && up < 0.86 && side < 0.82 && B.hit(x, y, z, (lx - x) / Math.hypot(away, dy), dy / Math.hypot(away, dy), (lz - z) / Math.hypot(away, dy), Math.hypot(away, dy) - L.own - 0.05, true, false, 0) < 0;
      const worth = (sum / n) * 0.7 + (lit / n) * 5 + Math.min(9, seen.size) * 0.5 + (shown ? 1.6 : 0) - Math.max(0, out / n - 0.3) * 6 - (close / n) * 9 - Math.max(0, 2.1 - away) * 0.8
        // the page's words stand at the foot of the picture, to the left on a wide one: the lamp is better clear of them
        - (up < (aspect > 1 ? 0.12 : -0.05) && (aspect <= 1 || turn > 0) ? 1.3 : 0);
      if (!best || worth > best.worth) best = { eye: [x, y, z], look: [x + Math.cos(yaw) * 3, y + Math.tan(pitch) * 3, z + Math.sin(yaw) * 3], worth };
    }
  }
  return best;
}
/** whether nothing stands between a place and a lamp */
export function inSight(t: Tracer, eye: number[], L: SlowLamp) { const dx = L.p[0] - eye[0], dy = L.p[1] - eye[1], dz = L.p[2] - eye[2], d = Math.hypot(dx, dy, dz); return t.boxes.hit(eye[0], eye[1], eye[2], dx / d, dy / d, dz / d, d - L.own - 0.05, true, false, 0) < 0; }
/** how bright a view is once the lamp has been on a while, and before: the middling part of it, and the brightest tenth */
export function bright(t: Tracer, eye: number[], look: number[], aspect: number, fov: number): { mid: number; top: number; before: number } | null {
  const K = last; if (!K) return null; const B = t.boxes, dx = look[0] - eye[0], dy = look[1] - eye[1], dz = look[2] - eye[2], all: number[] = [], was: number[] = [];
  across(Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), aspect, fov, 22, 16, (d) => {
    const k = B.hit(eye[0], eye[1], eye[2], d[0], d[1], d[2], 60, false, false, 0); if (k < 0) return; const n = faces(t, k, d[0], d[1], d[2]), s = B.t, c = B.order[k] * 3, r = t.soup.rgb, rho = (0.18 + 0.5 * (r[c] * LUM[0] + r[c + 1] * LUM[1] + r[c + 2] * LUM[2]) / 255) / Math.PI;
    const p = [eye[0] + d[0] * s + n[0] * 0.01, eye[1] + d[1] * s + n[1] * 0.01, eye[2] + d[2] * s + n[2] * 0.01], [a, b, e] = lands(t, K, p, n); all.push((a + b + e) * rho); was.push(e * rho);
  });
  if (all.length < 20) return null; const mean = (v: number[]) => Math.exp(v.reduce((s, x) => s + Math.log(x + 1e-5), 0) / v.length); all.sort((a, b) => a - b); return { mid: mean(all), top: all[Math.floor(all.length * 0.9)], before: mean(was) };
}

// ---- a spot that is touched ------------------------------------------------------------------------------------------------------
export interface Part { name: string; rgb: [number, number, number]; share: number; first: number; /** the light of ways that touch it no times, once, twice… */ touch: number[] }
export interface Found { spot: number[]; normal: number[]; on: string; all: number; own: number; parts: Part[]; first: number; half: number; curve: number[]; paths: { points: number[]; part: number }[]; /** by day: how much came straight from the sky, when that began, and how far outside the glass its ways are drawn from */ sky?: number; skyFirst?: number; lead?: number }
export const seq = (i: number, n: number, j: number): [number, number] => { const v = j + i * 0.6180339887498949; return [(i + 0.5) / n, v - Math.floor(v)]; };
export function basis(n: number[]) { const s = n[2] >= 0 ? 1 : -1, q = -1 / (s + n[2]), r = n[0] * n[1] * q; return [[1 + s * n[0] * n[0] * q, s * r, -s * n[0]], [r, s + n[1] * n[1] * q, -n[1]]]; }
/** `ray`: where the touch starts and which way it goes. `names`: what each part is called; `north`: which way north is, if that is known */
export function ask(t: Tracer, ray: number[], names: PartName[], north: [number, number] | null): Found | null {
  const K = last; if (!K) return null; const L = K.L, B = t.boxes, rgb = t.soup.rgb, part = t.soup.part, [x, y, z, dx, dy, dz] = ray, k0 = B.hit(x, y, z, dx, dy, dz, 80, false, false, 0); if (k0 < 0) return null;
  const list: { name: string; n: number; c: [number, number, number] }[] = [], known = new Map<string, number>();
  const indoors = (p: number[], n: number[]) => { const m = t.pointFor(p[0] + n[0] * t.slack, p[1] + n[1] * t.slack, p[2] + n[2] * t.slack); return m >= 0 && m < t.inner; };
  const called = (k: number, n: number[], slab: boolean) => {
    const p = names[part ? part[B.order[k]] : 0]; let name = slab ? 'the floor' : !p ? 'something' : n[1] > 0.7 ? p.up : n[1] < -0.6 ? p.down : p.side;
    if (p?.wall && north && Math.abs(n[1]) < 0.5) { const a = -(n[0] * north[0] + n[2] * north[1]), b = -(n[0] * -north[1] + n[2] * north[0]); name = `the ${Math.abs(a) > Math.abs(b) ? (a > 0 ? 'north' : 'south') : b > 0 ? 'east' : 'west'} wall`; }
    let i = known.get(name); if (i === undefined) { known.set(name, (i = list.length)); list.push({ name, n: 0, c: [0, 0, 0] }); } const o = B.order[k] * 3, e = list[i]; e.n++; for (let a = 0; a < 3; a++) e.c[a] += (slab ? SLAB[a] : rgb[o + a]) / 255; return i;
  };
  const n = faces(t, k0, dx, dy, dz), s0 = B.t, spot = [x + dx * s0 + n[0] * 0.004, y + dy * s0 + n[1] * 0.004, z + dz * s0 + n[2] * 0.004], on = called(k0, n, B.kind[k0] === LAND && indoors(spot, n)), grey = L.colour[0] * LUM[0] + L.colour[1] * LUM[1] + L.colour[2] * LUM[2];
  interface Way { way: number; part: number; light: number; at: number[]; by: number[] }
  const ways: Way[] = []; let own = 0; const straightWay = Math.hypot(spot[0] - L.p[0], spot[1] - L.p[1], spot[2] - L.p[2]);
  for (let i = 0; i < 64; i++) { const [u, v] = seq(i, 64, 0.13); own += (straight(t, L, spot, n, u, v) * grey) / 64; } if (own > 0) ways.push({ way: straightWay, part: -1, light: own, at: spot.slice(), by: [] });
  const N = 2600, [A, C] = basis(n);
  for (let i = 0; i < N; i++) {
    const [u, v] = seq(i, N, 0.37), r = Math.sqrt(u), f = v * Math.PI * 2, a = r * Math.cos(f), b = r * Math.sin(f), c = Math.sqrt(1 - u); let d = [0, 1, 2].map((e) => a * A[e] + b * C[e] + c * n[e]), o = spot, w = [1, 1, 1], far = 0; const at = [...spot], by: number[] = [];
    for (let j = 0; j < 18; j++) {
      const h = B.hit(o[0], o[1], o[2], d[0], d[1], d[2], 60, false, false, i + j); if (h < 0) break; const T = B.t, q = B.order[h] * 3, m = faces(t, h, d[0], d[1], d[2]);
      o = [o[0] + d[0] * T + m[0] * 0.003, o[1] + d[1] * T + m[1] * 0.003, o[2] + d[2] * T + m[2] * 0.003]; far += T; const slab = B.kind[h] === LAND && indoors(o, m); w = w.map((g, e) => (g * (slab ? SLAB[e] : rgb[q + e])) / 255); by.push(called(h, m, slab)); at.push(...o);
      const e = straight(t, L, o, m, Math.random(), Math.random()); if (e > 0) ways.push({ way: far + Math.hypot(o[0] - L.p[0], o[1] - L.p[1], o[2] - L.p[2]), part: by[0], light: (e * (w[0] * L.colour[0] * LUM[0] + w[1] * L.colour[1] * LUM[1] + w[2] * L.colour[2] * LUM[2])) / N, at: at.slice(), by: by.slice() });
      if (j > 0) { const p = Math.min(0.95, Math.max(...w) * 1.7); if (Math.random() > p) break; w = w.map((g) => g / p); }
      const [P, Q] = basis(m), s = Math.random(), g = Math.sqrt(s), G = Math.random() * Math.PI * 2, X = g * Math.cos(G), Y = g * Math.sin(G), Z = Math.sqrt(1 - s); d = [0, 1, 2].map((e2) => X * P[e2] + Y * Q[e2] + Z * m[e2]);
    }
  }
  const all = ways.reduce((s, p) => s + p.light, 0), shape = (i: number) => ({ name: list[i].name, rgb: list[i].c.map((c) => c / list[i].n) as [number, number, number] });
  if (!(all > 1e-7)) return { spot, normal: n, on: list[on].name, all: 0, own: 0, parts: [], first: 0, half: 0, curve: [], paths: [] };
  ways.sort((a, b) => a.way - b.way); const by = (f: number) => { let s = 0; for (const p of ways) { s += p.light; if (s >= all * f) return p.way; } return ways[ways.length - 1].way; };
  const curve: number[] = []; { let i = 0, s = 0; for (let m = 0; m <= 30; m += 0.25) { while (i < ways.length && ways[i].way <= m) s += ways[i++].light; curve.push(s / all); } }
  const parts: Part[] = list.map((_, i) => { const touch = new Array(19).fill(0) as number[]; let share = 0, s = 0, first = 99; for (const p of ways) { let c = 0; for (const b of p.by) if (b === i) c++; touch[c] += p.light / all; if (p.part === i) share += p.light; } for (const p of ways) if (p.part === i) { s += p.light; if (s >= share * 0.06) { first = p.way; break; } } return { ...shape(i), share: share / all, first, touch }; });
  // a few of the ways it came, picked in proportion to how much light took them
  const most = ways.filter((p) => p.part >= 0), sum = most.reduce((s, p) => s + p.light, 0), draw: Way[] = [], many = 22; let run = 0, next = (sum / many) * 0.5;
  for (const p of most.sort((a, b) => a.part - b.part || a.way - b.way)) { run += p.light; if (run >= next) { draw.push(p); next += (sum / many) * Math.ceil((run - next) / (sum / many) + 1e-9); } }
  if (own > 0) draw.unshift(ways.find((p) => p.part < 0)!);
  const line = (p: Way) => { const q = [...L.p]; for (let i = p.at.length - 3; i >= 0; i -= 3) q.push(p.at[i], p.at[i + 1], p.at[i + 2]); return q; }, order = parts.map((p, i) => [p, i] as [Part, number]).sort((a, b) => b[0].share - a[0].share), place = new Map(order.map(([, i], g) => [i, g]));
  return { spot, normal: n, on: list[on].name, all, own: own / all, parts: order.map(([p]) => p).filter((p) => p.share > 0 || p.touch[0] < 0.995), first: own > 0.004 * all ? Math.min(straightWay, by(0.002)) : by(0.004), half: by(0.5), curve, paths: draw.map((p) => ({ points: line(p), part: p.part < 0 ? -1 : place.get(p.part)! })) };
}

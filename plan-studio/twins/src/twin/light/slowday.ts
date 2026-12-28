// Daylight with the brakes on. Every blind is down; they go up, and the day comes in through the glass at a walk. The tracer (trace.ts) already
// knows the light there is in the end. Here the part of it that comes by way of a pane is followed in from the glass, a bin of distance at a time:
// the sun along its own line, the sky and what is outside along every ray that leaves by a window, and then off one thing after another indoors.
//
// It also finds the hour when the sun gets furthest into a room, where to stand to watch it, and, for a spot that is touched, what its daylight came
// off last and what it would lose or gain if that were painted another colour.
import { CLEAR, GLASS, LAND, LEAF, SLAB, SOLID, land, type Tracer } from './trace.ts';
import { BINS, LUM, REACH, STEP, across, basis, faces, laid, seq, type Found, type Part, type PartName, type Slowed, type Stand } from './slowtrace.ts';

/** how much light a blind lets through: thin pale linen, so the room behind it is hushed and not dark */
export const LEAK = 0.3;
/** whether there is a room straight behind a pane, on the side a ray comes out of it */
const behind = (t: Tracer, k: number, x: number, y: number, z: number, dx: number, dy: number, dz: number) => { const m = t.boxes.nrm, g = m[k * 3] * dx + m[k * 3 + 1] * dy + m[k * 3 + 2] * dz < 0 ? -0.3 : 0.3; return t.indoors(x + m[k * 3] * g, y + m[k * 3 + 1] * g, z + m[k * 3 + 2] * g); };
/** how far off the pane is that a way out of the house goes through, with outdoors beyond it; -1 if there is no pane on the way */
export function pane(t: Tracer, x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): number {
  const B = t.boxes; let s = 0, last = -1;
  for (let n = 0; n < 8; n++) {
    const k = B.hit(x + dx * s, y + dy * s, z + dz * s, dx, dy, dz, far - s, false, true, 0); if (k < 0 || B.kind[k] !== GLASS) break;
    s += B.t; last = s; if (!behind(t, k, x + dx * s, y + dy * s, z + dz * s, dx, dy, dz)) break; s += 0.004;
  }
  return last;
}
/** how much of what is round a place, at the height of someone sitting down, is a window */
export function windows(t: Tracer, p: [number, number, number], floor: number): number { const D = t.dirs[0]; let n = 0; for (let r = 0; r < D.length; r += 3) if (pane(t, p[0], floor + 1.25, p[2], D[r], D[r + 1], D[r + 2], 14) >= 0) n++; return (n * 3) / D.length; }
/** the point a third of a metre short of where a ray ends: a window's own reveal, or a corner, is still the room it is seen from */
const short = (t: Tracer, x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) => { const s = Math.max(far * 0.5, far - 0.35), m = t.pointFor(x + dx * s, y + dy * s, z + dz * s); return m >= 0 && m < t.inner ? (t.valid[m] ? m : t.lend[m]) : -1; };
const grey = (c: ArrayLike<number>, i = 0) => c[i] * LUM[0] + c[i + 1] * LUM[1] + c[i + 2] * LUM[2];
type V3 = [number, number, number];

/** the hour the room round `p` gets the most sun: how much of the room it falls on then, and how far in from the glass it gets. Null if it hardly gets any */
export function hour(t: Tracer, p: V3, floor: number, suns: { h: number; v: V3; e: number }[]): { h: number; lit: number; deep: number } | null {
  const B = t.boxes, D = t.dirs[0], y = Math.min(p[1] - 0.1, floor + 1.25), spots: number[] = [];
  for (let r = 0; r < D.length; r += 3) { const k = B.hit(p[0], y, p[2], D[r], D[r + 1], D[r + 2], 12, false, true, 0); if (k < 0 || B.kind[k] === GLASS) continue; const s = B.t, n = faces(t, k, D[r], D[r + 1], D[r + 2]); spots.push(p[0] + D[r] * s + n[0] * 0.02, y + D[r + 1] * s + n[1] * 0.02, p[2] + D[r + 2] * s + n[2] * 0.02, n[0], n[1], n[2]); }
  let best: { h: number; lit: number; deep: number } | null = null, most = 0; const N = spots.length / 6; if (!N) return null;
  for (const s of suns) {
    let c = 0, deep = 0; for (let i = 0; i < spots.length; i += 6) {
      const [x, y1, z, nx, ny, nz] = spots.slice(i, i + 6); if (nx * s.v[0] + ny * s.v[1] + nz * s.v[2] < 0.04 || B.hit(x, y1, z, s.v[0], s.v[1], s.v[2], 300, true, false, i % 61) >= 0) continue;
      const d = pane(t, x, y1, z, s.v[0], s.v[1], s.v[2], 60); if (d < 0) continue; c++; deep = Math.max(deep, d);
    }
    const worth = (c / N) * s.e; if (c / N > 0.012 && worth > most) { most = worth; best = { h: s.h, lit: c / N, deep }; }
  }
  return best;
}

/** a place in the room that sees the sun come in, a window it comes by, and as much else as it can */
export function standDay(t: Tracer, p: V3, floor: number, aspect: number, fov: number): Stand | null {
  const B = t.boxes, L = t.lit?.L, tall = 1.52, y = floor + tall, [lx, , lz] = p, S = L?.sun ?? [0, -1, 0], spots: [number, number][] = []; let best: Stand | null = null;
  for (let a = 0; a < 18; a++) { const q = (a / 18) * Math.PI * 2 + 0.07, dx = Math.cos(q), dz = Math.sin(q), h = B.hit(lx, y, lz, dx, 1e-5, dz, 12, false, true, 0), wall = h >= 0 ? B.t : 12; for (const r of [wall - 0.42, wall * 0.62]) if (r > 0.3 && r < 7.5) spots.push([lx + dx * r, lz + dz * r]); }
  for (const [x, z] of spots) {
    // (by an open door the next clear place can be out on the deck)
    let clear = t.indoors(x, y, z); for (let a = 0; a < 8 && clear; a++) { const q = (a * Math.PI) / 4, h = B.hit(x, y, z, Math.cos(q), 1e-5, Math.sin(q), 0.32, true, true, 0); if (h >= 0) clear = false; } if (!clear) continue;
    if (B.hit(x, y, z, 1e-5, -1, 1e-5, 3, false, true, 0) < 0 || B.t < tall - 1.1) continue;
    for (let a = 0; a < 16; a++) {
      const yaw = (a * Math.PI) / 8, pitch = -0.12; let sum = 0, n = 0, out = 0, close = 0, lit = 0; const seen = new Set<number>();
      across(yaw, pitch, aspect, fov, 10, 7, (d) => {
        n++; const k = B.hit(x, y, z, d[0], d[1], d[2], 40, false, true, 0), s = k < 0 ? 40 : B.t, m = k < 0 ? null : faces(t, k, d[0], d[1], d[2]);
        // (what is seen by an open door is out of doors as well)
        const room = m && B.kind[k] !== GLASS && (t.indoors(x + d[0] * s + m[0] * t.slack, y + d[1] * s + m[1] * t.slack, z + d[2] * s + m[2] * t.slack) || short(t, x, y, z, d[0], d[1], d[2], s) >= 0); if (!room) out++; if (s < 1.05) close++; sum += Math.min(s, 7); if (room && t.soup.part) seen.add(t.soup.part[B.order[k]]);
        if (room && S[1] > 0) { const X = x + d[0] * s + m[0] * 0.02, Y = y + d[1] * s + m[1] * 0.02, Z = z + d[2] * s + m[2] * 0.02; if (m[0] * S[0] + m[1] * S[1] + m[2] * S[2] > 0.04 && B.hit(X, Y, Z, S[0], S[1], S[2], 300, true, false, n % 61) < 0) lit++; }
      });
      const worth = (sum / n) * 0.6 + (lit / n) * 11 + Math.min(9, seen.size) * 0.45 + Math.min(out / n, 0.2) * 9 - Math.max(0, out / n - 0.34) * 9 - (close / n) * 9;
      if (!best || worth > best.worth) best = { eye: [x, y, z], look: [x + Math.cos(yaw) * 3, y + Math.tan(pitch) * 3, z + Math.sin(yaw) * 3], worth };
    }
  }
  return best;
}

/** how a room looks from where you stand, with the day all the way in: how bright what is indoors is, in the middle, in its brightest tenth and at its very brightest; what colour the light on it is; and how bright, and how much of the picture, is out of doors (what stands there, not the sky, which can take it) */
export interface Look { mid: number; top: number; peak: number; light: V3; out: number; share: number }
export function lookDay(t: Tracer, eye: V3, look: V3, aspect: number, fov: number): Look | null {
  if (!t.lit) return null; const B = t.boxes, { L, far } = t.lit, S = L.sun, rgb = t.soup.rgb, dx = look[0] - eye[0], dy = look[1] - eye[1], dz = look[2] - eye[2], room: number[] = [], out: number[] = [], open: number[] = [], light = [0, 0, 0], e3 = [0, 0, 0]; let n = 0;
  across(Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), aspect, fov, 30, 20, (d) => {
    n++; const k = B.hit(eye[0], eye[1], eye[2], d[0], d[1], d[2], 400, false, false, n % 61), s = B.t; e3[0] = e3[1] = e3[2] = 0; if (k < 0) { t.sky(L, d[0], d[1], d[2], e3, 0); open.push(grey(e3)); return; }
    const m = faces(t, k, d[0], d[1], d[2]), x = eye[0] + d[0] * s + m[0] * 0.01, y = eye[1] + d[1] * s + m[1] * 0.01, z = eye[2] + d[2] * s + m[2] * 0.01; let p = t.pointFor(x + m[0] * t.slack, y + m[1] * t.slack, z + m[2] * t.slack); if (p < 0 || p >= t.inner) { const q = short(t, eye[0], eye[1], eye[2], d[0], d[1], d[2], s); if (q >= 0) p = q; } if (p >= 0 && !t.valid[p]) p = t.lend[p];
    const mine = p >= 0 && p < t.inner, c = B.order[k] * 3, slab = mine && B.kind[k] === LAND; if (p < 0) for (let e = 0; e < 3; e++) e3[e] += far[e]; else land(t.sh, p * 12, m[0], m[1], m[2], e3);
    if (mine) { const g = grey(e3) || 1e-6; for (let e = 0; e < 3; e++) light[e] += e3[e] / g; } const cos = m[0] * S[0] + m[1] * S[1] + m[2] * S[2]; if (S[1] > 0 && cos > 0 && B.hit(x, y, z, S[0], S[1], S[2], 400, true, false, n % 61) < 0) for (let e = 0; e < 3; e++) e3[e] += L.sunE[e] * cos;
    let g = 0; for (let e = 0; e < 3; e++) g += (e3[e] * LUM[e] * (slab ? SLAB[e] : rgb[c + e])) / (255 * Math.PI); (mine ? room : out).push(g);
  });
  if (room.length < 20) return null; const at = (v: number[], f: number) => (v.length ? v.sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * f))] : 0);
  return { mid: Math.exp(room.reduce((s, x) => s + Math.log(x + 1e-5), 0) / room.length), top: at(room, 0.9), peak: at(room, 0.98), light: light.map((v) => v / room.length) as V3, out: out.length > open.length * 0.2 ? at(out, 0.75) : at(open, 0.5) * 0.3, share: (out.length + open.length) / n };
}

/** for the sun's own light: seen from the sun, which pane each line of it comes in by, as the flat that pane lies in (which way it faces, and how far along that), so a pixel can tell exactly how far its light has come since the glass */
export interface Gate { n: number; data: Float32Array; u: V3; v: V3; s: V3; min: [number, number]; size: number }
function gate(t: Tracer, n: number): Gate {
  const B = t.boxes, S = t.lit!.L.sun as V3, G = t.plan.inner, up = Math.abs(S[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], u0 = [up[1] * S[2] - up[2] * S[1], up[2] * S[0] - up[0] * S[2], up[0] * S[1] - up[1] * S[0]], l = Math.hypot(...u0), u = u0.map((q) => q / l) as V3, v: V3 = [S[1] * u[2] - S[2] * u[1], S[2] * u[0] - S[0] * u[2], S[0] * u[1] - S[1] * u[0]];
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, c1 = -1e9, c0 = 1e9; const dot = (q: V3, x: number, y: number, z: number) => q[0] * x + q[1] * y + q[2] * z;
  for (let i = 0; i < 8; i++) { const x = G.min[0] + (i & 1 ? G.n[0] * G.step[0] : 0), y = G.min[1] + (i & 2 ? G.n[1] * G.step[1] : 0), z = G.min[2] + (i & 4 ? G.n[2] * G.step[2] : 0), a = dot(u, x, y, z), b = dot(v, x, y, z), c = dot(S, x, y, z); a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
  const size = Math.max(a1 - a0, b1 - b0) + 0.4, min: [number, number] = [(a0 + a1 - size) / 2, (b0 + b1 - size) / 2], raw = new Float32Array(n * n * 4), start = c1 + 1.5, run = start - c0 + 1;
  if (S[1] > 0) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = min[0] + ((i + 0.5) / n) * size, b = min[1] + ((j + 0.5) / n) * size, x = u[0] * a + v[0] * b + S[0] * start, y = u[1] * a + v[1] * b + S[1] * start, z = u[2] * a + v[2] * b + S[2] * start; let s = 0;
    for (let q = 0; q < 24; q++) {
      const k = B.hit(x - S[0] * s, y - S[1] * s, z - S[2] * s, -S[0], -S[1], -S[2], run - s, false, true, q); if (k < 0 || B.kind[k] === SOLID || B.kind[k] === LAND) break; s += B.t;
      if (B.kind[k] === GLASS && behind(t, k, x - S[0] * s, y - S[1] * s, z - S[2] * s, -S[0], -S[1], -S[2])) { const m = B.nrm, o = (j * n + i) * 4; raw[o] = m[k * 3]; raw[o + 1] = m[k * 3 + 1]; raw[o + 2] = m[k * 3 + 2]; raw[o + 3] = m[k * 3] * (x - S[0] * s) + m[k * 3 + 1] * (y - S[1] * s) + m[k * 3 + 2] * (z - S[2] * s); break; } s += 0.004;
    }
  }
  // out over the edges a little, so the rim of a patch of sun knows which pane it came by
  const data = raw.slice(), some = (o: number) => raw[o] !== 0 || raw[o + 1] !== 0 || raw[o + 2] !== 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!some((j * n + i) * 4)) { let near = 99; for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) { const J = j + q, I = i + r, o = (J * n + I) * 4; if (J < 0 || I < 0 || J >= n || I >= n || !some(o)) continue; const d = q * q + r * r; if (d < near) { near = d; for (let e = 0; e < 4; e++) data[(j * n + i) * 4 + e] = raw[o + e]; } } }
  return { n, data, u, v, s: [...S] as V3, min, size };
}

export interface Day extends Omit<Slowed, 'rgb'> { gate: Gate; /** for each place, how much of its light comes by the glass and not by a gap with none in it */ share: Float32Array }
/** the light that comes by way of the glass, by how far it has come since: everything a lamp's light has (slowtrace.ts), and the sun's own */
export function day(t: Tracer, p0: V3, floor: number, n: number): Day {
  const B = t.boxes, N = t.count, rgb = t.soup.rgb, { hitK, hitP, flip, near, from, at, inner } = t, { L, direct, skyOf, far } = t.lit!, S = L.sun, D = t.dirs[0], R0 = D.length / 3;
  const id = new Int32Array(N).fill(-1), who: number[] = []; for (let p = 0; p < inner; p++) if (t.valid[p] && Math.hypot(at[p * 3] - p0[0], at[p * 3 + 1] - p0[1], at[p * 3 + 2] - p0[2]) < REACH) { id[p] = who.length; who.push(p); }
  const A = who.length, start = new Int32Array(A + 1), M = A * R0, W = 12; let holes = 0, R = new Float32Array(Math.max(W, Math.ceil(M * 0.8) * W)), o = 0; const e3 = [0, 0, 0], out = [0, 0, 0], w = 1 / (255 * Math.PI * R0);
  // a ray: which way it goes, which way what it met faces, how much that sends on (grey), how many bins off it is; what it brings straight from outdoors
  // or off a sunlit thing indoors (grey) and when (never, if it came by a gap with no pane in it); and the point that stands for the rest
  for (let a = 0; a < A; a++) {
    start[a] = o; const p = who[a], x = at[p * 3], y = at[p * 3 + 1], z = at[p * 3 + 2], q0 = from[p];
    for (let r = 0; r < R0; r++) {
      const q = q0 + r, k = hitK[q], dx = D[r * 3], dy = D[r * 3 + 1], dz = D[r * 3 + 2]; let m = near[q], d = -1, when = 0, home = -1, away = 0, nx = 0, ny = 0, nz = 0, a0 = 0, a1 = 0, a2 = 0; out[0] = out[1] = out[2] = 0;
      if (k >= 0) { const g = flip[q] ? -1 : 1; nx = B.nrm[k * 3] * g; ny = B.nrm[k * 3 + 1] * g; nz = B.nrm[k * 3 + 2] * g; away = Math.hypot(hitP[q * 3] - x, hitP[q * 3 + 1] - y, hitP[q * 3 + 2] - z); }
      if (k < 0 || m < 0 || m >= inner) { d = pane(t, x, y, z, dx, dy, dz, k < 0 ? 400 : away + 0.05); if (d < 0 && k >= 0) { const g = short(t, x, y, z, dx, dy, dz, away); if (g >= 0) m = g; } } else if (!t.valid[m]) m = t.lend[m];
      if (k >= 0) { const slab = B.kind[k] === LAND && m >= 0 && m < inner, c = slab ? 0 : B.order[k] * 3, tone = slab ? SLAB : rgb; a0 = tone[c] * w; a1 = tone[c + 1] * w; a2 = tone[c + 2] * w; }
      if (k >= 0 && m >= 0 && m < inner) {
        home = id[m]; const e = direct[q * 3] + direct[q * 3 + 1] + direct[q * 3 + 2];
        if (e > 1e-4) { const g = pane(t, hitP[q * 3], hitP[q * 3 + 1], hitP[q * 3 + 2], S[0], S[1], S[2], 80); when = g < 0 ? 1e9 : away + g; out[0] = direct[q * 3] * a0; out[1] = direct[q * 3 + 1] * a1; out[2] = direct[q * 3 + 2] * a2; }
      } else {
        when = d < 0 ? 1e9 : d;
        if (k < 0) { const f = CLEAR / R0; for (let c = 0; c < 3; c++) out[c] = skyOf[0][r * 3 + c] * f; }
        else { e3[0] = direct[q * 3]; e3[1] = direct[q * 3 + 1]; e3[2] = direct[q * 3 + 2]; if (m < 0) for (let c = 0; c < 3; c++) e3[c] += far[c]; else land(t.sh, m * 12, nx, ny, nz, e3); out[0] = e3[0] * a0; out[1] = e3[1] * a1; out[2] = e3[2] * a2; }
      }
      const g = grey(out); if (home < 0 && g <= 0) continue; if (g > 0 && when > 1e8) holes++; if (o + W > R.length) { const was = R; R = new Float32Array(R.length + W * M * 0.2); R.set(was); }
      R[o] = dx; R[o + 1] = dy; R[o + 2] = dz; R[o + 3] = nx; R[o + 4] = ny; R[o + 5] = nz; R[o + 6] = a0 * LUM[0] + a1 * LUM[1] + a2 * LUM[2]; R[o + 7] = away / STEP; R[o + 8] = g; R[o + 9] = when / STEP; R[o + 10] = home; o += W;
    }
  }
  start[A] = o;
  const C = new Float32Array(A * BINS * 4), PI = Math.PI, TAU = 2 * Math.PI;
  for (let k = 1; k < BINS; k++) for (let a = 0; a < A; a++) {
    let r0 = 0, r1 = 0, r2 = 0, r3 = 0; for (let q = start[a]; q < start[a + 1]; q += W) {
      let E = 0; const x = k - R[q + 9], m = R[q + 10], d = k - R[q + 7]; if (x > 0) E = x < 1 ? R[q + 8] * x : R[q + 8];
      if (m >= 0 && d > 0) { let i = d | 0, f = d - i; if (i + 1 >= k) { i = k - 1; f = 0; } const c = (m * BINS + i) * 4, g = 1 - f, l = PI * (C[c] * g + C[c + 4] * f) + TAU * ((C[c + 1] * g + C[c + 5] * f) * R[q + 3] + (C[c + 2] * g + C[c + 6] * f) * R[q + 4] + (C[c + 3] * g + C[c + 7] * f) * R[q + 5]); if (l > 0) E += l * R[q + 6]; }
      if (E === 0) continue; r0 += E; r1 += E * R[q]; r2 += E * R[q + 1]; r3 += E * R[q + 2];
    }
    const c = (a * BINS + k) * 4; C[c] = r0; C[c + 1] = r1; C[c + 2] = r2; C[c + 3] = r3;
  }
  // where some of it comes in by a gap with no glass in it, the blinds do not keep that part out: how much of each place's light is theirs to let in
  const share = new Float32Array(A).fill(1); if (holes) {
    const all = (every: boolean) => { let was = new Float32Array(A * 4), now = new Float32Array(A * 4); for (let turn = 0; turn < 7; turn++) { now.fill(0); for (let a = 0; a < A; a++) { const v = a * 4; for (let q = start[a]; q < start[a + 1]; q += W) { const m = R[q + 10] * 4; let E = every || R[q + 9] < 1e8 ? R[q + 8] : 0; if (m >= 0) { const l = PI * was[m] + TAU * (was[m + 1] * R[q + 3] + was[m + 2] * R[q + 4] + was[m + 3] * R[q + 5]); if (l > 0) E += l * R[q + 6]; } now[v] += E; now[v + 1] += E * R[q]; now[v + 2] += E * R[q + 1]; now[v + 3] += E * R[q + 2]; } } const s = was; was = now; now = s; } return was; };
    const mine = all(false), both = all(true); for (let a = 0; a < A; a++) share[a] = both[a * 4] > 1e-9 ? Math.min(1, mine[a * 4] / both[a * 4]) : 0;
  }
  // how much of the day is in this room by each bin: what has come off things and in from the sky, and the sun going by
  const curve = new Array(BINS).fill(0), mid: V3 = [p0[0], Math.min(p0[1] - 0.1, floor + 1.4), p0[2]], sun = grey(L.sunE) / (4 * PI);
  for (let a = 0; a < A; a++) {
    const p = who[a], x = at[p * 3], y = at[p * 3 + 1], z = at[p * 3 + 2], dx = x - mid[0], dy = y - mid[1], dz = z - mid[2], d = Math.hypot(dx, dy, dz) || 1e-3; if (d > 7 || (d > 0.4 && B.hit(mid[0], mid[1], mid[2], dx / d, dy / d, dz / d, d, true, true, 0) >= 0)) continue;
    for (let k = 0; k < BINS; k++) curve[k] += C[(a * BINS + k) * 4]; if (S[1] > 0 && B.hit(x, y, z, S[0], S[1], S[2], 300, true, false, 0) < 0) { const g = pane(t, x, y, z, S[0], S[1], S[2], 80); if (g >= 0) for (let k = Math.ceil(g / STEP); k < BINS; k++) curve[k] += sun; }
  }
  const top = curve[BINS - 1] || 1; const fin = new Float32Array(A * 12); for (let a = 0; a < A; a++) fin[a * 12] = share[a]; const { rgb: s3, ...out3 } = laid(t, id, C, fin), of = new Float32Array(s3.length / 3); for (let i = 0; i < of.length; i++) of[i] = s3[i * 3];
  return { ...out3, share: of, curve: curve.map((v) => v / top), points: A, gate: gate(t, n) };
}

/** a spot that is touched by day: the same as for a lamp, with the sun as part -1 and the sky as part -2; each way begins at the glass */
export function askDay(t: Tracer, ray: number[], names: PartName[], north: [number, number] | null): Found | null {
  if (!t.lit) return null; const { L, far: beyond } = t.lit, S = L.sun as V3, sunE = grey(L.sunE), B = t.boxes, rgb = t.soup.rgb, part = t.soup.part, [x, y, z, dx, dy, dz] = ray, k0 = B.hit(x, y, z, dx, dy, dz, 80, false, false, 0); if (k0 < 0) return null;
  const list: { name: string; n: number; c: V3 }[] = [], known = new Map<string, number>(), indoors = (p: number[], n: number[]) => t.indoors(p[0] + n[0] * t.slack, p[1] + n[1] * t.slack, p[2] + n[2] * t.slack);
  const called = (k: number, n: number[], slab: boolean) => {
    const p = names[part ? part[B.order[k]] : 0]; let name = slab ? 'the floor' : !p ? 'something' : n[1] > 0.7 ? p.up : n[1] < -0.6 ? p.down : p.side;
    if (p?.wall && north && Math.abs(n[1]) < 0.5) { const a = -(n[0] * north[0] + n[2] * north[1]), b = -(n[0] * -north[1] + n[2] * north[0]); name = `the ${Math.abs(a) > Math.abs(b) ? (a > 0 ? 'north' : 'south') : b > 0 ? 'east' : 'west'} wall`; }
    let i = known.get(name); if (i === undefined) { known.set(name, (i = list.length)); list.push({ name, n: 0, c: [0, 0, 0] }); } const o = B.order[k] * 3, e = list[i]; e.n++; for (let a = 0; a < 3; a++) e.c[a] += (slab ? SLAB[a] : rgb[o + a]) / 255; return i;
  };
  const n = faces(t, k0, dx, dy, dz), s0 = B.t, spot = [x + dx * s0 + n[0] * 0.004, y + dy * s0 + n[1] * 0.004, z + dz * s0 + n[2] * 0.004]; if (!indoors(spot, n)) return null;
  const on = called(k0, n, B.kind[k0] === LAND);
  interface Way { way: number; part: number; light: number; at: number[]; by: number[] }
  const ways: Way[] = [], sunAt = (p: number[], m: number[], u: number, v: number): [number, V3] => {
    // the sun is half a degree wide
    const r = Math.sqrt(u) * 0.0047, f = v * Math.PI * 2, [P, Q] = basis(S), s = [0, 1, 2].map((e) => S[e] + r * (Math.cos(f) * P[e] + Math.sin(f) * Q[e])) as V3, c = s[0] * m[0] + s[1] * m[1] + s[2] * m[2]; if (S[1] <= 0 || c <= 0.01 || B.hit(p[0], p[1], p[2], s[0], s[1], s[2], 300, true, false, Math.floor(v * 61)) >= 0) return [-1, s]; return [pane(t, p[0], p[1], p[2], s[0], s[1], s[2], 80), s];
  };
  let own = 0; for (let i = 0; i < 48; i++) { const [u, v] = seq(i, 48, 0.13), [d, s] = sunAt(spot, n, u, v); if (d >= 0) { const e = (sunE * (n[0] * s[0] + n[1] * s[1] + n[2] * s[2])) / 48; own += e; ways.push({ way: d, part: -1, light: e, at: [...spot, spot[0] + s[0] * d, spot[1] + s[1] * d, spot[2] + s[2] * d], by: [] }); } }
  const N = 2600, [A, C] = basis(n), e3 = [0, 0, 0]; let sky = 0;
  for (let i = 0; i < N; i++) {
    const [u, v] = seq(i, N, 0.37), r = Math.sqrt(u), f = v * Math.PI * 2, a = r * Math.cos(f), b = r * Math.sin(f), c = Math.sqrt(1 - u); let d = [0, 1, 2].map((e) => a * A[e] + b * C[e] + c * n[e]), o = spot, w = [1, 1, 1], far = 0; const at = [...spot], by: number[] = [];
    for (let j = 0; j < 18; j++) {
      const h = B.hit(o[0], o[1], o[2], d[0], d[1], d[2], 400, false, false, i + j), T = h < 0 ? 400 : B.t, m = h < 0 ? n : faces(t, h, d[0], d[1], d[2]), end = [0, 1, 2].map((e) => o[e] + d[e] * T + m[e] * 0.003);
      const g = h < 0 || !indoors(end, m) ? pane(t, o[0], o[1], o[2], d[0], d[1], d[2], T + 0.02) : -1;
      if (g >= 0 || h < 0 || (!indoors(end, m) && short(t, o[0], o[1], o[2], d[0], d[1], d[2], T) < 0)) {
        // out of doors: by a pane, or it does not count
        if (g < 0) break; const glass = [0, 1, 2].map((e) => o[e] + d[e] * g); let light = 0, p = -2; e3[0] = e3[1] = e3[2] = 0;
        if (h < 0) { t.sky(L, d[0], d[1], d[2], e3, 0); for (let e = 0; e < 3; e++) light += Math.PI * e3[e] * CLEAR * w[e] * LUM[e]; }
        else {
          const cos0 = m[0] * S[0] + m[1] * S[1] + m[2] * S[2], cos = B.kind[h] === LEAF ? Math.abs(cos0) * 0.75 : cos0, q = B.order[h] * 3, near = t.pointFor(end[0] + m[0] * t.slack, end[1] + m[1] * t.slack, end[2] + m[2] * t.slack); if (S[1] > 0 && cos > 0 && B.hit(end[0], end[1], end[2], S[0], S[1], S[2], 400, true, false, i % 61) < 0) for (let e = 0; e < 3; e++) e3[e] += L.sunE[e] * cos;
          if (near < 0) for (let e = 0; e < 3; e++) e3[e] += beyond[e]; else land(t.sh, (t.valid[near] ? near : t.lend[near]) * 12, m[0], m[1], m[2], e3); for (let e = 0; e < 3; e++) light += (e3[e] * w[e] * LUM[e] * rgb[q + e]) / 255; p = called(h, m, false); by.push(p);
        }
        if (j) p = by[0]; else if (h < 0) sky += light / N; if (light > 0) ways.push({ way: far + g, part: p, light: light / N, at: [...at, ...glass], by }); break;
      }
      const q = B.order[h] * 3, slab = B.kind[h] === LAND; o = end; far += T; w = w.map((g, e) => (g * (slab ? SLAB[e] : rgb[q + e])) / 255); by.push(called(h, m, slab)); at.push(...o);
      const [e, s] = sunAt(o, m, Math.random(), Math.random()); if (e >= 0) { const c = m[0] * s[0] + m[1] * s[1] + m[2] * s[2]; ways.push({ way: far + e, part: by[0], light: (c * (w[0] * L.sunE[0] * LUM[0] + w[1] * L.sunE[1] * LUM[1] + w[2] * L.sunE[2] * LUM[2])) / N, at: [...at, o[0] + s[0] * e, o[1] + s[1] * e, o[2] + s[2] * e], by: by.slice() }); }
      if (j > 0) { const p = Math.min(0.95, Math.max(...w) * 1.7); if (Math.random() > p) break; w = w.map((g) => g / p); }
      const [P, Q] = basis(m), s1 = Math.random(), g1 = Math.sqrt(s1), G = Math.random() * Math.PI * 2, X = g1 * Math.cos(G), Y = g1 * Math.sin(G), Z = Math.sqrt(1 - s1); d = [0, 1, 2].map((e2) => X * P[e2] + Y * Q[e2] + Z * m[e2]);
    }
  }
  const all = ways.reduce((s, p) => s + p.light, 0); if (!(all > 1e-7)) return { spot, normal: n, on: list[on].name, all: 0, own: 0, sky: 0, parts: [], first: 0, half: 0, curve: [], paths: [] };
  ways.sort((a, b) => a.way - b.way); const by = (f: number) => { let s = 0; for (const p of ways) { s += p.light; if (s >= all * f) return p.way; } return ways[ways.length - 1].way; }, begins = (i: number, share: number) => { let s = 0; for (const p of ways) if (p.part === i) { s += p.light; if (s >= share * 0.06) return p.way; } return 99; };
  const curve: number[] = []; { let i = 0, s = 0; for (let m = 0; m <= 30; m += 0.25) { while (i < ways.length && ways[i].way <= m) s += ways[i++].light; curve.push(s / all); } }
  const parts: Part[] = list.map((l, i) => { const touch = new Array(20).fill(0) as number[]; let share = 0; for (const p of ways) { let c = 0; for (const b of p.by) if (b === i) c++; touch[c] += p.light / all; if (p.part === i) share += p.light; } return { name: l.name, rgb: l.c.map((c) => c / l.n) as V3, share: share / all, first: begins(i, share), touch }; });
  const draw: Way[] = [], sorted = ways.filter((p) => p.part !== -1).sort((a, b) => a.part - b.part || a.way - b.way), sum = sorted.reduce((s, p) => s + p.light, 0), many = 14; let run = 0, next = (sum / many) * 0.5; for (const p of sorted) { run += p.light; if (run >= next) { draw.push(p); next += (sum / many) * Math.ceil((run - next) / (sum / many) + 1e-9); } }
  if (own > 0.004 * all) draw.unshift(...ways.filter((p) => p.part === -1).filter((_, i) => i % 16 === 0).slice(0, 3));
  // to the glass, and so to the spot; what comes straight from the sun or the sky, from a little way outside it
  const line = (p: Way) => { const q: number[] = [], k = p.at.length, e = [0, 1, 2].map((a) => p.at[k - 3 + a] - p.at[k - 6 + a]), l = Math.hypot(...e) || 1; for (let a = 0; a < 3; a++) q.push(p.at[k - 3 + a] + (e[a] / l) * (p.part < 0 ? LEAD : 0.01)); for (let i = k - 3; i >= 0; i -= 3) q.push(p.at[i], p.at[i + 1], p.at[i + 2]); return q; };
  const order = parts.map((p, i) => [p, i] as [Part, number]).sort((a, b) => b[0].share - a[0].share), place = new Map(order.map(([, i], g) => [i, g]));
  return { spot, normal: n, on: list[on].name, all, own: own / all, sky: sky / all, skyFirst: begins(-2, sky), lead: LEAD, parts: order.map(([p]) => p).filter((p) => p.share > 0 || p.touch[0] < 0.995), first: by(0.004), half: by(0.5), curve, paths: draw.map((p) => ({ points: line(p), part: p.part < 0 ? p.part : place.get(p.part)! })) };
}
/** how far outside the glass a way straight from the sun or the sky is drawn from, metres */
const LEAD = 1.6;

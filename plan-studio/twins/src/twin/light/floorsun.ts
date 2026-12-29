// Where the sun lands, all day. A grid is laid over a room's floor, and for every square of it the minutes the sun arrives and leaves are found,
// to within a minute or two: so the patch of sun at any time of the day, how long each spot has had, and how far in from the glass the sun gets
// are all known exactly, and none of them has to be guessed between one hour and the next.
import { GLASS, LAND, LEAF, type Tracer } from './trace.ts';
import { basis, faces, type PartName } from './slowtrace.ts';

export type Rect = [x0: number, z0: number, x1: number, z1: number];
/** a grid over a floor: across, down and the size of a square; how thick what lies flat on each square is (a rug), and how much room there is over it before something is in the way */
export interface Grid { x0: number; z0: number; cell: number; w: number; h: number; y: number; low: Float32Array; clear: Float32Array; /** 0 where a square is no part of the floor (a deck with a corner out of it, a wall) */ on: Uint8Array }
/** a few numbers for one time of the day: how much of the floor the sun is on, in square metres; how far it is from the glass at the furthest, where that is, and the foot of the glass straight across from there */
export interface Patch { h: number; area: number; deep: number; tip: [number, number]; foot: [number, number] }
export interface FloorDay extends Omit<Grid, 'clear'> { /** when the sun comes and goes at each square, up to three times over: [from, to, from, to, from, to], in hours; from 99 where it does not come */ spans: Float32Array; patches: Patch[]; size: number; from: number; to: number; most: { hours: number; at: [number, number] }; /** square metres of sun, by hours of it: what a room gets in a day */ sum: number }
export interface SunAt { h: number; v: [number, number, number] }

/** `within`: the outline of a floor that is not a plain rectangle, as corners [x, z]. `skip`: things to look past, by their numbers in the soup (`part`) */
export function grid(t: Tracer, r: Rect, y: number, cell: number, within?: [number, number][], skip: number[] = []): Grid {
  const w = Math.max(1, Math.round((r[2] - r[0]) / cell)), h = Math.max(1, Math.round((r[3] - r[1]) / cell)), n = w * h, low = new Float32Array(n), clear = new Float32Array(n), on = new Uint8Array(n).fill(1), B = t.boxes, inside = (x: number, z: number) => { if (!within) return true; let c = false; for (let i = 0, j = within.length - 1; i < within.length; j = i++) { const [a, b] = within[i], [d, e] = within[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, x = r[0] + (i + 0.5) * cell, z = r[1] + (j + 0.5) * cell; if (!inside(x, z)) { on[k] = 0; continue; }
    // looked down on from the height of a shoe: a rug, or the floor itself. And looked up from there: how tall a thing could stand here (what is to be taken out of the room is looked past)
    const got = B.hit(x, y + 0.055, z, 1e-5, -1, 1e-5, 0.4, false, false, k); low[k] = got >= 0 ? Math.max(0, 0.055 - B.t) : 0;
    let at = y + 0.045, up = -1; for (let n = 0; n < 40; n++) { up = B.hit(x, at, z, 1e-5, 1, 1e-5, 6, false, true, k); if (up < 0) break; at += B.t; if (!skip.length || !t.soup.part || !skip.includes(t.soup.part[B.order[up]])) break; at += 0.002; up = -1; } clear[k] = up >= 0 ? at - y : 9;
  }
  return { x0: r[0], z0: r[1], cell, w, h, y, low, clear, on };
}

/** the sun over one floor, from the first of `suns` to the last: they are a quarter of an hour or so apart, in order */
export function floorDay(t: Tracer, g: Grid, suns: SunAt[]): FloorDay {
  const B = t.boxes, { w, h, cell, y, low, on } = g, n = w * h, spans = new Float32Array(n * 6).fill(99), S = suns.length, v = [0, 1, 0]; let size = 0;
  /** the way to the sun at a time between two of them */
  const at = (time: number) => { let i = 0; while (i < S - 2 && suns[i + 1].h < time) i++; const a = suns[i], b = suns[Math.min(S - 1, i + 1)], f = b.h > a.h ? Math.max(0, Math.min(1, (time - a.h) / (b.h - a.h))) : 0; let l = 0; for (let e = 0; e < 3; e++) { v[e] = a.v[e] + (b.v[e] - a.v[e]) * f; l += v[e] * v[e]; } l = Math.sqrt(l); v[0] /= l; v[1] /= l; v[2] /= l; };
  const lit = (x: number, Y: number, z: number, d: ArrayLike<number>) => d[1] > 0.02 && B.hit(x, Y, z, d[0], d[1], d[2], 300, true, false, 7) < 0;
  const count = new Float32Array(S); let most = 0, where = 0, sum = 0;
  for (let k = 0; k < n; k++) {
    if (!on[k]) continue; size++; const x = g.x0 + ((k % w) + 0.5) * cell, z = g.z0 + (((k / w) | 0) + 0.5) * cell, Y = y + low[k] + 0.012; let was = false, c = 0, all = 0;
    for (let s = 0; s <= S; s++) {
      const now = s < S && lit(x, Y, z, suns[s].v); if (now) count[s]++; if (now === was) continue;
      // it came or went since the last look: halve the time between until it is known to a couple of minutes
      let a = s ? suns[s - 1].h : suns[0].h, b = s < S ? suns[s].h : suns[S - 1].h; if (s && s < S) for (let e = 0; e < 4; e++) { const m = (a + b) / 2; at(m); if (lit(x, Y, z, v) === was) a = m; else b = m; }
      const time = (a + b) / 2; if (now) { if (c < 6) spans[k * 6 + c] = time; } else if (c < 6) { spans[k * 6 + c + 1] = time; all += time - spans[k * 6 + c]; c += 2; } was = now;
    }
    sum += all; if (all > most) { most = all; where = k; }
  }
  // at each time: how much of the floor, and the furthest from the glass it comes in by. A few stray squares do not count
  const patches: Patch[] = [], few = Math.max(3, size * 0.004); let from = 99, to = -99;
  for (let s = 0; s < S; s++) {
    const p: Patch = { h: suns[s].h, area: count[s] * cell * cell, deep: 0, tip: [0, 0], foot: [0, 0] }; patches.push(p); if (count[s] < few) continue;
    const d = suns[s].v, far: [number, number, number, number][] = [];
    for (let k = 0; k < n; k++) {
      if (!on[k] || !held(spans, k, suns[s].h)) continue; const x = g.x0 + ((k % w) + 0.5) * cell, z = g.z0 + (((k / w) | 0) + 0.5) * cell, Y = y + low[k] + 0.012, q = B.hit(x, Y, z, d[0], d[1], d[2], 80, false, true, 7); if (q < 0 || B.kind[q] !== GLASS) continue;
      const nx = B.nrm[q * 3], nz = B.nrm[q * 3 + 2], l = Math.hypot(nx, nz); if (l < 0.5) continue; const off = (B.t * (d[0] * nx + d[2] * nz)) / l; far.push([Math.abs(off), k, (nx / l) * off, (nz / l) * off]);
    }
    if (!far.length) continue; far.sort((a, b) => a[0] - b[0]); const [deep, k, ox, oz] = far[Math.min(far.length - 1, Math.floor(far.length * 0.985))]; p.deep = deep; p.tip = [g.x0 + ((k % w) + 0.5) * cell, g.z0 + (((k / w) | 0) + 0.5) * cell]; p.foot = [p.tip[0] + ox, p.tip[1] + oz];
  }
  // the first and the last of it, to the minute: when enough of the floor has it to be noticed
  const ends = (rising: boolean) => { const all: number[] = []; for (let k = 0; k < n; k++) for (let c = 0; c < 6; c += 2) if (spans[k * 6 + c] < 98) all.push(spans[k * 6 + c + (rising ? 0 : 1)]); if (all.length < few) return rising ? 99 : -99; all.sort((a, b) => (rising ? a - b : b - a)); return all[Math.floor(few)] ?? all[all.length - 1]; };
  from = ends(true); to = ends(false);
  return { x0: g.x0, z0: g.z0, cell, w, h, y, low, on, spans, patches, size: size * cell * cell, from, to, most: { hours: most, at: [g.x0 + ((where % w) + 0.5) * cell, g.z0 + (((where / w) | 0) + 0.5) * cell] }, sum: sum * cell * cell };
}
/** whether the sun is on a square at a time */
export const held = (spans: Float32Array, k: number, h: number) => { for (let c = k * 6; c < k * 6 + 6; c += 2) if (h >= spans[c] && h <= spans[c + 1]) return spans[c] < 98; return false; };
/** how long it has been on a square, up to a time */
export const hadBy = (spans: Float32Array, k: number, h: number) => { let s = 0; for (let c = k * 6; c < k * 6 + 6; c += 2) if (spans[c] < h) s += Math.min(h, spans[c + 1]) - spans[c]; return s; };

export interface Spot { eye: [number, number, number]; look: [number, number, number]; worth: number }
/**
 * Somewhere to stand to see a floor: as much of it as will go in the picture, and `focus` above all. `also`: floors that open onto it, which are as good to
 * stand on. `low`: how much of the picture something else covers, from the bottom up.
 */
/** the same boxes to be looked through, with some of what is in them not there */
function past(B: Tracer['boxes'], out: (k: number) => boolean) {
  const q = { t: 0, kind: B.kind, order: B.order, hit(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, _any: boolean, glass: boolean, seed: number): number { let run = 0; for (let i = 0; i < 40; i++) { const k = B.hit(x + dx * run, y + dy * run, z + dz * run, dx, dy, dz, far - run, false, glass, seed); if (k < 0) return -1; if (!out(k)) { q.t = run + B.t; return k; } run += B.t + 2e-3; } return -1; } }; return q;
}
export function viewOf(t: Tracer, r: Rect, y: number, aspect: number, fov: number, focus: [number, number, number][], also: Rect[] = [], low = 0.3, skip: number[] = []): Spot | null {
  // (looked at past whatever is about to be taken out)
  const gone = skip.length ? new Set(skip) : null, part = t.soup.part, all = t.boxes, B = gone && part ? past(all, (k) => gone.has(part[all.order[k]])) : all, // a thing on the floor that has to be seen whole is looked down on
    whole = focus.length > 1, tall = whole ? 1.95 : 1.6, Y = y + tall, tan = Math.tan((fov * Math.PI) / 360), pts: [number, number, number, number][] = focus.map((f) => [...f, 9] as [number, number, number, number]), RAYS = 48; let best: Spot | null = null;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) pts.push([r[0] + ((r[2] - r[0]) * (i + 0.5)) / 9, y + 0.03, r[1] + ((r[3] - r[1]) * (j + 0.5)) / 9, 1]);
  const spots: [number, number][] = []; for (const q of [r, ...also]) { const nx = Math.max(1, Math.round((q[2] - q[0] - 0.7) / 0.45)), nz = Math.max(1, Math.round((q[3] - q[1] - 0.7) / 0.45)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = q[0] + 0.35 + ((q[2] - q[0] - 0.7) * i) / nx, z = q[1] + 0.35 + ((q[3] - q[1] - 0.7) * j) / nz; if (q !== r || i === 0 || j === 0 || i === nx || j === nz || Math.min(x - q[0], q[2] - x, z - q[1], q[3] - z) < 0.9) spots.push([x, z]); } }
  for (const [x, z] of spots) {
    let clear = t.indoors(x, Y, z); for (let a = 0; a < 8 && clear; a++) { const q = (a * Math.PI) / 4; if (B.hit(x, Y, z, Math.cos(q), 1e-5, Math.sin(q), 0.3, true, true, 0) >= 0) clear = false; } if (!clear) continue;
    if (B.hit(x, Y, z, 1e-5, -1, 1e-5, 3, false, true, 0) < 0 || B.t < tall - 1.05) continue;   // (over a sofa will do; over a bench will not)
    const seen = pts.map(([px, py, pz]) => { const dx = px - x, dy = py - Y, dz = pz - z, d = Math.hypot(dx, dy, dz); return B.hit(x, Y, z, dx / d, dy / d, dz / d, d - 0.12, true, false, 3) < 0; });
    const round = Array.from({ length: RAYS }, (_, a) => { const q = (a / RAYS) * Math.PI * 2, k = B.hit(x, Y - 0.25, z, Math.cos(q), 1e-5, Math.sin(q), 30, false, true, 0); return [k < 0 ? 12 : B.t, k >= 0 && B.kind[k] === GLASS ? 1 : 0]; });
    // what stands close by, up and down as well as round: a lamp at the end of one's nose hides a room
    const near: [number, number, number][] = []; for (let a = 0; a < 40; a++) for (const e of [-0.95, -0.7, -0.48, -0.28, -0.1, 0.08]) { const q = (a / 40) * Math.PI * 2, c = Math.cos(e), v: [number, number, number] = [Math.cos(q) * c, Math.sin(e), Math.sin(q) * c]; if (B.hit(x, Y, z, v[0], v[1], v[2], 1.05, true, false, 3) >= 0) near.push(v); }
    for (let a = 0; a < 32; a++) for (const pitch of whole ? [-0.22, -0.36, -0.5, -0.64, -0.8] : [-0.1, -0.22, -0.36]) {
      const yaw = (a / 32) * Math.PI * 2, c = Math.cos(pitch), f = [Math.cos(yaw) * c, Math.sin(pitch), Math.sin(yaw) * c], s = [-Math.sin(yaw), 0, Math.cos(yaw)], u = [-Math.cos(yaw) * Math.sin(pitch), c, -Math.sin(yaw) * Math.sin(pitch)]; let worth = 0;
      pts.forEach(([px, py, pz, w], i) => { if (!seen[i]) return; const dx = px - x, dy = py - Y, dz = pz - z, d = dx * f[0] + dy * f[1] + dz * f[2]; if (d < 0.4) return; const X = Math.abs(dx * s[0] + dz * s[2]) / d / tan / aspect, V = (dx * u[0] + dy * u[1] + dz * u[2]) / d / tan; if (X < 0.94 && V < 0.94 && V > -1 + 2 * low) worth += w * (w > 1 ? 1 - Math.max(0, X - 0.55) - Math.max(0, Math.abs(V - low) - 0.3) * 0.8 : 1); });
      const wide = Math.atan(tan * aspect); let far = 0, glass = 0, n = 0; for (let q = 0; q < RAYS; q++) { let e = Math.abs((q / RAYS) * Math.PI * 2 - yaw); e = Math.min(e, Math.PI * 2 - e); if (e < wide) { n++; far += Math.min(round[q][0], 6); glass += round[q][1]; if (round[q][0] < 0.9) far -= 5; } }
      let close = 0; for (const v of near) { const d = v[0] * f[0] + v[1] * f[1] + v[2] * f[2]; if (d < 0.2) continue; const X = Math.abs(v[0] * s[0] + v[2] * s[2]) / d / tan / aspect, V = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / d / tan; if (X < 1 && V < 1 && V > -1 + 2 * low) close++; } worth -= Math.max(0, close - 1) * 6; if (whole) worth -= Math.max(0, Math.hypot(focus[0][0] - x, focus[0][2] - z) - 3.6) * 7;
      worth += ((far / Math.max(1, n)) * 3) + Math.min(0.4, glass / Math.max(1, n)) * 26 - Math.abs(pitch + (whole ? 0.42 : 0.2)) * (whole ? 8 : 12); if (!best || worth > best.worth) best = { eye: [x, Y, z], look: [x + f[0] * 3, Y + f[1] * 3, z + f[2] * 3], worth };
    }
  }
  return best;
}

/** a spot that was touched: what it is called, where it is, which way it faces, and how much of the sun gets to it from each of the places asked about, 0 to 1 */
export interface Reach { on: string; spot: [number, number, number]; normal: [number, number, number]; lit: Float32Array }
/** `ray`: from the eye through the place touched. `suns`: the way to the sun from each place it could be, three numbers each. A few points close together are tried, so that the edge of a shadow comes out soft and one leaf does not count for a tree */
export function reach(t: Tracer, ray: number[], suns: Float32Array, names: PartName[], north: [number, number] | null, wide = 0.026): Reach | null {
  const B = t.boxes, [x, y, z, dx, dy, dz] = ray, k = B.hit(x, y, z, dx, dy, dz, 90, false, false, 0); if (k < 0) return null;
  const n = faces(t, k, dx, dy, dz) as [number, number, number], s = B.t, leaf = B.kind[k] === LEAF, spot: [number, number, number] = [x + dx * s + n[0] * 0.004, y + dy * s + n[1] * 0.004, z + dz * s + n[2] * 0.004], p = names[t.soup.part ? t.soup.part[B.order[k]] : 0];
  let on = B.kind[k] === LAND ? 'the ground' : !p ? 'this spot' : n[1] > 0.7 ? p.up : n[1] < -0.6 ? p.down : p.side;
  if (p?.wall && north && Math.abs(n[1]) < 0.5) { const a = -(n[0] * north[0] + n[2] * north[1]), b = -(n[0] * -north[1] + n[2] * north[0]); on = `the ${Math.abs(a) > Math.abs(b) ? (a > 0 ? 'north' : 'south') : b > 0 ? 'east' : 'west'} wall`; }
  const [P, Q] = basis(n), M = 9, at: number[] = []; for (let i = 0; i < M; i++) { const r = 0.04 * Math.sqrt(i / (M - 1)), a = i * 2.399963, c = Math.cos(a) * r, d = Math.sin(a) * r; at.push(spot[0] + P[0] * c + Q[0] * d, spot[1] + P[1] * c + Q[1] * d, spot[2] + P[2] * c + Q[2] * d); }
  // each of them looks a little to one side of the next, so that between them they see all of the piece of sky that a place in it stands for
  const N = suns.length / 3, lit = new Float32Array(N), d = [0, 0, 0];
  for (let j = 0; j < N; j++) {
    const s3 = [suns[j * 3], suns[j * 3 + 1], suns[j * 3 + 2]]; if (s3[1] < 0.012 || (!leaf && s3[0] * n[0] + s3[1] * n[1] + s3[2] * n[2] < 0.015)) continue; const [U, V] = basis(s3); let got = 0;
    for (let i = 0; i < M; i++) { const r = wide * Math.sqrt(i / (M - 1)), a = i * 2.399963 + j, c = Math.cos(a) * r, e3 = Math.sin(a) * r; let l = 0; for (let e = 0; e < 3; e++) { d[e] = s3[e] + U[e] * c + V[e] * e3; l += d[e] * d[e]; } l = Math.sqrt(l); if (B.hit(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], d[0] / l, d[1] / l, d[2] / l, 300, true, false, (i * 7 + 3) % 61) < 0) got++; }
    lit[j] = got / M;
  }
  return { on, spot, normal: n, lit };
}

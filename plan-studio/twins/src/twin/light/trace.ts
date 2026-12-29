// Light traced for real, for any building: rays are followed from a lattice of points through the rooms and round the outside,
// to the sky, the sun and the lamps, and on from surface to surface. No library: it runs in a worker, and in Node for its tests.
//
// What it keeps at each point is how much light arrives, its colour, and which way it comes from. The 3D view reads that back
// at every pixel (gi.ts) in place of an even glow from all round.

/** what light can meet: triangles, their own colour (linear, 0 to 255), and what they are made of */
export interface Soup { pos: Float32Array; rgb: Uint8Array; kind: Uint8Array; tris: number; /** which thing each belongs to, for saying what light came off (parts.ts) */ part?: Uint16Array }
/** solid; leaves, which let some light past; glass, which light passes and rooms end at */
export const SOLID = 0, LEAF = 1, GLASS = 2;
/** the ground a building stands on. Where a room has no floor of its own in the file, the ground in it is taken to be a plain concrete one */
export const LAND = 3, SLAB = [102, 98, 92];
export interface Lattice { min: [number, number, number]; step: [number, number, number]; n: [number, number, number] }
/** a floor to stand on: a rectangle in plan and its level */
export interface FloorRect { x0: number; x1: number; z0: number; z1: number; y: number }
export interface Plan { inner: Lattice; outer: Lattice; map: { x0: number; z0: number; cell: number; w: number; h: number; /** how many spaces, one above another, a square of the map may hold */ deep: number }; tex: { w: number; h: number; d: number } }
export interface Reach { inner?: number; outer?: number; margin?: number; raysIn?: number; raysOut?: number; most?: number; /** more than one for a building opened from a file, whose floors are found by looking (`spaces`) */ deep?: number }
export interface Lamp { p: [number, number, number]; i: number }
export interface Lights {
  /** towards the sun, and what it lands on a surface square to it */
  sun: [number, number, number]; sunE: [number, number, number];
  /** the sky all round, longitude across and latitude down, y up: `sky[(row * w + column) * 3]` */
  sky: Float32Array; skyW: number; skyH: number;
  lamps: Lamp[]; lampColour: [number, number, number];
  /** how bright the lights hung in the rooms of an opened building are, one for each place found for them (`hang`) */
  hung?: number;
  bounces?: number;
}

const PASS = 0.45;   // how much of a crown of leaves is gap
export const CLEAR = 0.86;  // what a pane lets through

// --- the tree of boxes that finds what a ray meets --------------------------------------------------------------------
export class Boxes {
  /** six numbers a box; and for each, where its triangles start or its first child is, and how many triangles (0: it has children) */
  box: Float32Array; link: Int32Array; order: Uint32Array; e: Float32Array; nrm: Float32Array; kind: Uint8Array;
  t = 0;
  private stack = new Int32Array(96);
  /** the same tree, from its numbers: for another worker, which has no use for the building it was made from */
  static of(q: Pick<Boxes, 'box' | 'link' | 'e' | 'nrm' | 'kind'>): Boxes { const b = Object.create(Boxes.prototype) as Boxes; b.stack = new Int32Array(96); b.t = 0; return Object.assign(b, q); }
  constructor(soup: Soup) {
    const { pos, tris: n } = soup, lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), mid = new Float32Array(n * 3), order = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      order[i] = i;
      for (let a = 0; a < 3; a++) {
        const p = pos[i * 9 + a], q = pos[i * 9 + 3 + a], r = pos[i * 9 + 6 + a], l = Math.min(p, q, r), h = Math.max(p, q, r);
        lo[i * 3 + a] = l; hi[i * 3 + a] = h; mid[i * 3 + a] = (l + h) * 0.5;
      }
    }
    const box = new Float32Array(Math.max(1, n * 2) * 6), link = new Int32Array(Math.max(1, n * 2) * 2), BINS = 12;
    const cnt = new Int32Array(BINS), bl = new Float32Array(BINS * 3), bh = new Float32Array(BINS * 3), rA = new Float32Array(BINS), rN = new Int32Array(BINS);
    const todo: number[] = [0, 0, n]; let used = 1;
    while (todo.length) {
      const c = todo.pop()!, s = todo.pop()!, nd = todo.pop()!, end = s + c;
      let lx = 1e9, ly = 1e9, lz = 1e9, hx = -1e9, hy = -1e9, hz = -1e9, ml0 = 1e9, ml1 = 1e9, ml2 = 1e9, mh0 = -1e9, mh1 = -1e9, mh2 = -1e9;
      for (let k = s; k < end; k++) {
        const i = order[k] * 3;
        if (lo[i] < lx) lx = lo[i]; if (lo[i + 1] < ly) ly = lo[i + 1]; if (lo[i + 2] < lz) lz = lo[i + 2];
        if (hi[i] > hx) hx = hi[i]; if (hi[i + 1] > hy) hy = hi[i + 1]; if (hi[i + 2] > hz) hz = hi[i + 2];
        const a = mid[i], b = mid[i + 1], d = mid[i + 2];
        if (a < ml0) ml0 = a; if (a > mh0) mh0 = a; if (b < ml1) ml1 = b; if (b > mh1) mh1 = b; if (d < ml2) ml2 = d; if (d > mh2) mh2 = d;
      }
      box.set([lx, ly, lz, hx, hy, hz], nd * 6);
      const ex = mh0 - ml0, ey = mh1 - ml1, ez = mh2 - ml2, ax = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2, m0 = [ml0, ml1, ml2][ax], w = [ex, ey, ez][ax];
      if (c <= 4 || w < 1e-6) { link[nd * 2] = s; link[nd * 2 + 1] = c; continue; }
      cnt.fill(0); bl.fill(1e9); bh.fill(-1e9);
      const k0 = (BINS * 0.9999) / w;
      for (let k = s; k < end; k++) {
        const i = order[k] * 3, b = ((mid[i + ax] - m0) * k0) | 0; cnt[b]++;
        for (let a = 0; a < 3; a++) { if (lo[i + a] < bl[b * 3 + a]) bl[b * 3 + a] = lo[i + a]; if (hi[i + a] > bh[b * 3 + a]) bh[b * 3 + a] = hi[i + a]; }
      }
      const area = (l: number[], h: number[]) => { const x = h[0] - l[0], y = h[1] - l[1], z = h[2] - l[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
      let L = [1e9, 1e9, 1e9], H = [-1e9, -1e9, -1e9], num = 0;
      for (let b = BINS - 1; b > 0; b--) { num += cnt[b]; for (let a = 0; a < 3; a++) { L[a] = Math.min(L[a], bl[b * 3 + a]); H[a] = Math.max(H[a], bh[b * 3 + a]); } rA[b] = area(L, H); rN[b] = num; }
      L = [1e9, 1e9, 1e9]; H = [-1e9, -1e9, -1e9]; num = 0; let best = 1e30, cut = -1;
      for (let b = 0; b < BINS - 1; b++) {
        num += cnt[b]; for (let a = 0; a < 3; a++) { L[a] = Math.min(L[a], bl[b * 3 + a]); H[a] = Math.max(H[a], bh[b * 3 + a]); }
        if (!num || !rN[b + 1]) continue;
        const cost = area(L, H) * num + rA[b + 1] * rN[b + 1]; if (cost < best) { best = cost; cut = b; }
      }
      let i = s, j = end - 1;
      while (i <= j) { const b = ((mid[order[i] * 3 + ax] - m0) * k0) | 0; if (b <= cut) i++; else { const q = order[i]; order[i] = order[j]; order[j] = q; j--; } }
      if (i === s || i === end) i = s + (c >> 1);
      const left = used; used += 2;
      link[nd * 2] = left; link[nd * 2 + 1] = 0;
      todo.push(left, s, i - s, left + 1, i, end - i);
    }
    // triangles in the order the boxes hold them: a corner and two edges each, and the way each faces
    const e = new Float32Array(n * 9), nrm = new Float32Array(n * 3), kind = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      const i = order[k] * 9; kind[k] = soup.kind[order[k]];
      for (let a = 0; a < 3; a++) { e[k * 9 + a] = pos[i + a]; e[k * 9 + 3 + a] = pos[i + 3 + a] - pos[i + a]; e[k * 9 + 6 + a] = pos[i + 6 + a] - pos[i + a]; }
      const o = k * 9, nx = e[o + 4] * e[o + 8] - e[o + 5] * e[o + 7], ny = e[o + 5] * e[o + 6] - e[o + 3] * e[o + 8], nz = e[o + 3] * e[o + 7] - e[o + 4] * e[o + 6], l = Math.hypot(nx, ny, nz) || 1;
      nrm[k * 3] = nx / l; nrm[k * 3 + 1] = ny / l; nrm[k * 3 + 2] = nz / l;
    }
    this.box = box.slice(0, used * 6); this.link = link.slice(0, used * 2); this.order = order; this.e = e; this.nrm = nrm; this.kind = kind;
  }
  /**
   * What a ray meets first within `far`: its place in the boxes' own order, or -1; how far is left in `t`. `any`: the first thing
   * found will do. `walls`: glass stops it too (for finding rooms). Leaves stop some rays and not others, by `salt`.
   */
  hit(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number, any: boolean, walls: boolean, salt: number): number {
    const box = this.box, link = this.link, e = this.e, kind = this.kind, st = this.stack, ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let sp = 0, nd = 0, best = far, got = -1;
    for (;;) {
      const c = link[nd * 2 + 1], f = link[nd * 2];
      if (c === 0) {
        // both children: how far to each box, the nearer first
        let o = f * 6, a = (box[o] - ox) * ix, b = (box[o + 3] - ox) * ix, n0 = a < b ? a : b, x0 = a < b ? b : a;
        a = (box[o + 1] - oy) * iy; b = (box[o + 4] - oy) * iy; if (a > b) { const q = a; a = b; b = q; } if (a > n0) n0 = a; if (b < x0) x0 = b;
        a = (box[o + 2] - oz) * iz; b = (box[o + 5] - oz) * iz; if (a > b) { const q = a; a = b; b = q; } if (a > n0) n0 = a; if (b < x0) x0 = b;
        const h0 = x0 >= (n0 > 0 ? n0 : 0) && n0 < best;
        o += 6; a = (box[o] - ox) * ix; b = (box[o + 3] - ox) * ix; let n1 = a < b ? a : b, x1 = a < b ? b : a;
        a = (box[o + 1] - oy) * iy; b = (box[o + 4] - oy) * iy; if (a > b) { const q = a; a = b; b = q; } if (a > n1) n1 = a; if (b < x1) x1 = b;
        a = (box[o + 2] - oz) * iz; b = (box[o + 5] - oz) * iz; if (a > b) { const q = a; a = b; b = q; } if (a > n1) n1 = a; if (b < x1) x1 = b;
        const h1 = x1 >= (n1 > 0 ? n1 : 0) && n1 < best;
        if (h0 && h1) { if (n0 <= n1) { st[sp++] = f + 1; nd = f; } else { st[sp++] = f; nd = f + 1; } continue; }
        if (h0) { nd = f; continue; } if (h1) { nd = f + 1; continue; }
      } else for (let k = f; k < f + c; k++) {
        const o = k * 9, ux = e[o + 3], uy = e[o + 4], uz = e[o + 5], vx = e[o + 6], vy = e[o + 7], vz = e[o + 8];
        const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
        if (det > -1e-10 && det < 1e-10) continue;
        const inv = 1 / det, tx = ox - e[o], ty = oy - e[o + 1], tz = oz - e[o + 2], u = (tx * px + ty * py + tz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const t = (vx * qx + vy * qy + vz * qz) * inv;
        if (t <= 1e-4 || t >= best) continue;
        const m = kind[k];
        if (m === GLASS) { if (!walls) continue; }
        else if (m === LEAF) { const r = k * 0.6180339887 + salt * 0.7548776662; if (r - Math.floor(r) < PASS) continue; }
        best = t; got = k; if (any) { this.t = t; return k; }
      }
      if (sp === 0) break;
      nd = st[--sp];
    }
    this.t = best; return got;
  }
}

// --- the points, and which of them a surface may read ------------------------------------------------------------------
const OPEN = 1e4, NONE = 9e3;
/** the most a coordinate may be and the least, among points along one line, so that nothing reads through a wall */
const first = (v: number, min: number, step: number) => Math.ceil((v - min) / step - 0.5 - 1e-3), last = (v: number, min: number, step: number) => Math.floor((v - min) / step - 0.5 + 1e-3);

// --- rays, which can be cast in any order and so by several at once (crew.ts) ----------------------------------------
/** where rays start: the points, which of them count, how many of those are indoors (they come first), and the ways the rays go from a point indoors and from one outdoors */
export interface From { at: Float32Array; valid: Uint8Array; inner: number; dirs: Float32Array[] }
/** for every ray of a share, in order: the triangle it meets, or -1, and how far off that is */
export interface Met { k: Int32Array; d: Float64Array }
/** the rays of every `of`th point, from the `i`th */
export function cast(B: Boxes, f: From, i = 0, of = 1): Met {
  const { at, valid, inner, dirs } = f, N = valid.length; let n = 0; for (let p = i; p < N; p += of) if (valid[p]) n += dirs[p < inner ? 0 : 1].length / 3; const k = new Int32Array(n), d = new Float64Array(n); let o = 0;
  for (let p = i; p < N; p += of) { if (!valid[p]) continue; const D = dirs[p < inner ? 0 : 1], m = D.length / 3, x = at[p * 3], y = at[p * 3 + 1], z = at[p * 3 + 2]; for (let r = 0; r < m; r++, o++) { k[o] = B.hit(x, y, z, D[r * 3], D[r * 3 + 1], D[r * 3 + 2], 400, false, false, r); d[o] = B.t; } }
  return { k, d };
}
/** what can be seen from the ends of those rays, a bit for each: the sun, if it is up, and then the lamps [x, y, z, how strong] */
export function sees(B: Boxes, f: From, m: Met, sun: ArrayLike<number> | null, lamps: ArrayLike<number>[], i = 0, of = 1): Uint32Array {
  const { at, valid, inner, dirs } = f, N = valid.length, out = new Uint32Array(m.k.length), { nrm, kind } = B, round = Math.fround; let o = 0, first = 0;
  for (let p = 0; p < N; p++) {
    if (!valid[p]) continue; const D = dirs[p < inner ? 0 : 1], n = D.length / 3, from = first; first += n; if (p % of !== i) continue; const x = at[p * 3], y = at[p * 3 + 1], z = at[p * 3 + 2];
    for (let r = 0; r < n; r++, o++) {
      const k = m.k[o]; if (k < 0) continue; const dx = D[r * 3], dy = D[r * 3 + 1], dz = D[r * 3 + 2], t = m.d[o], g = nrm[k * 3] * dx + nrm[k * 3 + 1] * dy + nrm[k * 3 + 2] * dz > 0 ? -1 : 1, nx = nrm[k * 3] * g, ny = nrm[k * 3 + 1] * g, nz = nrm[k * 3 + 2] * g;
      const px = round(x + dx * t + nrm[k * 3] * g * 0.02), py = round(y + dy * t + nrm[k * 3 + 1] * g * 0.02), pz = round(z + dz * t + nrm[k * 3 + 2] * g * 0.02); let bits = 0;
      // a leaf is lit whichever side the sun is on
      if (sun) { const c0 = nx * sun[0] + ny * sun[1] + nz * sun[2], c = kind[k] === LEAF ? Math.abs(c0) * 0.75 : c0; if (c > 0 && B.hit(px, py, pz, sun[0], sun[1], sun[2], 400, true, false, (from + r) % 61) < 0) bits = 1; }
      for (let l = 0; l < lamps.length; l++) { const L = lamps[l], ex = L[0] - px, ey = L[1] - py, ez = L[2] - pz, d2 = ex * ex + ey * ey + ez * ez; if (d2 > 40) continue; const d = Math.sqrt(d2), c = (nx * ex + ny * ey + nz * ez) / d; if (c <= 0 || (L[3] * c) / Math.max(0.09, d2) < 0.006) continue; if (B.hit(px, py, pz, ex / d, ey / d, ez / d, d - 0.3, true, false, 0) < 0) bits |= 2 << l; }
      out[o] = bits;
    }
  }
  return out;
}
/** others who will take a share of the rays (crew.ts): how many shares there are with this one's own, the first, and what each of the rest comes back with, or null if it did not */
export interface Hands { of: number; cast(B: Boxes, f: From): Promise<Met | null>[]; sees(sun: ArrayLike<number> | null, lamps: ArrayLike<number>[]): Promise<Uint32Array | null>[] }

export interface Box6 { min: [number, number, number]; max: [number, number, number] }

export class Tracer {
  boxes: Boxes; plan!: Plan;
  /** for each square of the map: the room's reach along x and z, counted in points of the inner lattice; whether it is a room */
  reach!: Uint8Array; room!: Uint8Array; low!: Float32Array; high!: Float32Array;
  /** in an opened building, the space a square was given its own from: itself, for one that a line dropped from above found */
  src!: Int32Array;
  at!: Float32Array; valid!: Uint8Array; rays: number[] = [0, 0]; dirs: Float32Array[] = [];
  /** how many points are indoors (they come first), and how many there are; for each ray what it met, the point that stands for the light there, whether it met its back, and where; and where each point's rays begin */
  inner = 0; count = 0;
  hitK!: Int32Array; near!: Int32Array; flip!: Uint8Array; hitP!: Float32Array; from!: Int32Array;
  /** eight numbers short of twenty: how much light, and which way, for red, green and blue: [r, rx, ry, rz, g, …] */
  sh!: Float32Array;
  /** the day it was last worked out for: what falls on the end of every ray straight from the sun, the sky along each, and open sky on what is further off */
  lit: { L: Lights; direct: Float32Array; skyOf: Float32Array[]; far: number[]; /** what each point has straight from the lamps */ own: Float32Array; /** the part of `direct` that is the lamps', for the rays out of the rooms */ glow: Float32Array } | null = null;
  readonly soup: Soup; readonly floors: FloorRect[]; readonly deep: number;
  /** whether the file's surfaces face outwards (1), are all inside out (-1), or face any way at all (0) */
  private out = 1; slack = 0.15;
  /** where a light would hang in each room found: x, ceiling, z and the floor below */
  hang: number[] = [];
  /** `later`: its rays are still to be cast, by `share` */
  constructor(soup: Soup, floors: FloorRect[], house: Box6, opt: Reach = {}, later = false) {
    this.soup = soup; this.floors = floors; this.deep = opt.deep ?? 1;
    this.boxes = new Boxes(soup);
    if (this.deep > 1) this.spaces(house, opt.inner ?? 0.8, opt.outer ?? 1.6, opt.margin ?? 5, opt.most ?? 5200); else this.layout(house, opt.inner ?? 0.8, opt.outer ?? 1.6, opt.margin ?? 5, opt.most ?? 5200);
    this.rays = [opt.raysIn ?? 384, opt.raysOut ?? 192];
    this.dirs = this.rays.map((n) => { const d = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653; d[i * 3] = Math.cos(a) * r; d[i * 3 + 1] = y; d[i * 3 + 2] = Math.sin(a) * r; } return d; });
    this.start = { at: this.at, valid: this.valid.slice(), inner: this.inner, dirs: this.dirs }; if (!later) this.keep([cast(this.boxes, this.start)]);
  }
  /** where its rays start, and what each share of them met, in the order they were shared out */
  private start!: From; private met: Met[] = [];
  /** its rays, cast by whoever there is to cast them */
  async share(hands: Hands) { const out = hands.cast(this.boxes, this.start), of = out.length + 1, mine = cast(this.boxes, this.start, 0, of); this.keep([mine, ...(await Promise.all(out)).map((m, i) => m ?? cast(this.boxes, this.start, i + 1, of))]); }
  private floorAt(x: number, z: number): FloorRect | null { for (const f of this.floors) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) return f; return null; }

  private layout(house: { min: [number, number, number]; max: [number, number, number] }, si: number, so: number, margin: number, most: number) {
    const B = this.boxes, F = this.floors, x0 = Math.min(...F.map((f) => f.x0)), x1 = Math.max(...F.map((f) => f.x1)), z0 = Math.min(...F.map((f) => f.z0)), z1 = Math.max(...F.map((f) => f.z1)), y0 = Math.min(...F.map((f) => f.y));
    const oMin = [house.min[0] - margin, house.min[1] - 0.4, house.min[2] - margin], oMax = [house.max[0] + margin, house.max[1] + 2.2, house.max[2] + margin];
    const cell = Math.max(0.15, Math.max(oMax[0] - oMin[0], oMax[2] - oMin[2]) / 250), w = Math.ceil((oMax[0] - oMin[0]) / cell), h = Math.ceil((oMax[2] - oMin[2]) / cell), map = { x0: oMin[0], z0: oMin[2], cell, w, h, deep: 1 };
    this.room = new Uint8Array(w * h); this.low = new Float32Array(w * h).fill(-OPEN); this.high = new Float32Array(w * h).fill(OPEN);
    // a room is where there is something overhead and, looking round, walls or glass nearly every way
    let top = y0 + 2.4; const by = new Uint8Array(w * h);
    // it goes from its floor to the top of its roof: a sofa is not the floor and a lampshade is not the ceiling
    const roofed = (x: number, z: number, f: FloorRect) => { let y = f.y + 10.9, hi = OPEN; for (let n = 0; n < 6; n++) { const g = B.hit(x, y, z, 1e-5, -1, 1e-5, 30, false, true, 0); if (g < 0) break; y -= B.t; if (B.kind[g] !== LEAF) { hi = y - 0.01; break; } y -= 0.01; } top = Math.max(top, Math.min(hi, f.y + 6)); return hi; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = map.x0 + (i + 0.5) * cell, z = map.z0 + (j + 0.5) * cell, f = this.floorAt(x, z), k = j * w + i, eye = (f ? f.y : y0) + 1.9;
      const up = B.hit(x, eye, z, 1e-5, 1, 1e-5, 9, false, true, 0); let hi = up >= 0 && B.kind[up] !== LEAF ? eye + B.t : OPEN;
      const dn = B.hit(x, eye, z, 1e-5, -1, 1e-5, 9, false, true, 0); let lo = dn >= 0 && B.kind[dn] !== LEAF ? eye - B.t : -OPEN;
      if (f && hi < OPEN) {
        let shut = 0;
        for (let a = 0; a < 16; a++) { const q = (a + 0.31) * (Math.PI / 8), g = B.hit(x, eye, z, Math.cos(q), 0.002, Math.sin(q), 24, false, true, 0); if (g >= 0 && B.kind[g] !== LEAF && this.floorAt(x + Math.cos(q) * Math.max(0, B.t - 0.4), z + Math.sin(q) * Math.max(0, B.t - 0.4))) shut++; }
        if (shut >= 12) { this.room[k] = 1; lo = f.y; hi = roofed(x, z, f); } else if (shut >= 9) by[k] = 1;
      }
      this.high[k] = hi;
      // a deck stands between what is over it and what is under it; the ground does not
      if (this.room[k]) this.low[k] = lo;
      else if (lo > -OPEN) { const under = B.hit(x, lo - 0.45, z, 1e-5, -1, 1e-5, 30, false, true, 0); this.low[k] = under >= 0 && B.t > 0.35 ? lo : -OPEN; }
    }
    // beside a door that stands open, half of what is round you is outdoors: it is still the room, if most of the ways in lead to more of it
    const more: number[] = []; for (let k = 0; k < by.length; k++) if (by[k]) {
      const x = map.x0 + ((k % w) + 0.5) * cell, z = map.z0 + (Math.floor(k / w) + 0.5) * cell, eye = this.floorAt(x, z)!.y + 1.9; let n = 0;
      for (let a = 0; a < 16; a++) { const q = (a + 0.31) * (Math.PI / 8), dx = Math.cos(q), dz = Math.sin(q), far = B.hit(x, eye, z, dx, 0.002, dz, 3.1, false, true, 0) >= 0 ? B.t : 3.1; for (let r = 0.6; r < far; r += 0.6) { const i = Math.floor((x + dx * r - map.x0) / cell), j = Math.floor((z + dz * r - map.z0) / cell); if (i >= 0 && j >= 0 && i < w && j < h && this.room[j * w + i]) { n++; break; } } }
      if (n >= 5) more.push(k);
    }
    for (const k of more) { const x = map.x0 + ((k % w) + 0.5) * cell, z = map.z0 + (Math.floor(k / w) + 0.5) * cell, f = this.floorAt(x, z)!; this.room[k] = 1; this.low[k] = f.y; this.high[k] = roofed(x, z, f); }
    // single squares that disagree with all round them are a post or a door frame
    for (let pass = 0; pass < 2; pass++) { const was = this.room.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i, s = was[k - 1] + was[k + 1] + was[k - w] + was[k + w]; if (s === 4 && !was[k]) { this.room[k] = 1; if (this.high[k] >= OPEN) { this.high[k] = this.high[k - 1]; } this.low[k] = this.low[k - 1]; } else if (s === 0) this.room[k] = 0; } }
    const rooms = this.room.reduce((a, b) => a + b, 0) * cell * cell, rise = Math.max(1.2, top - y0);
    // the lattice indoors, finer; the one outdoors, wider; both opened out if the building is so large that there would be too many
    let k = 1; const nIn = () => (rooms / (si * k) ** 2) * Math.ceil(rise / (0.72 * k)), nOut = () => ((oMax[0] - oMin[0]) * (oMax[2] - oMin[2]) * (oMax[1] - oMin[1])) / (so * k) ** 3;
    while (nIn() + nOut() > most) k *= 1.08;
    const fit = (a: number, b: number, s: number) => { const n = Math.max(1, Math.round((b - a) / s)); return [(b - a) / n, n]; };
    const [ix, nx] = fit(x0, x1, si * k), [iy, ny] = fit(y0, top, 0.72 * k), [iz, nz] = fit(z0, z1, si * k), [ox, mx] = fit(oMin[0], oMax[0], so * k), [oy, my] = fit(oMin[1], oMax[1], so * k * 0.86), [oz, mz] = fit(oMin[2], oMax[2], so * k);
    const inner: Lattice = { min: [x0, y0, z0], step: [ix, iy, iz], n: [nx, ny, nz] }, outer: Lattice = { min: oMin as [number, number, number], step: [ox, oy, oz], n: [mx, my, mz] };
    this.plan = { inner, outer, map, tex: { w: Math.max(nx, mx), h: Math.max(ny, my), d: 3 * (nz + mz) } };
    this.inner = nx * ny * nz; this.count = this.inner + mx * my * mz;
    // how far each square of floor can see before a wall, along x and along z, as the first and last point it may read
    this.reach = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const q = j * w + i; if (!this.room[q]) continue;
      // looked for at two heights: above a doorway there is wall, and below the ceiling there may be cupboards; the further of the two is the room
      const x = map.x0 + (i + 0.5) * cell, z = map.z0 + (j + 0.5) * cell, fl = this.floorAt(x, z)!.y, roof = this.high[q], go = (dx: number, dz: number) => { let far = 0; for (const y of [1.9, 2.34]) { if (y > 2 && fl + y > roof - 0.2) continue; const g = B.hit(x, fl + y, z, dx, 1e-5, dz, 30, false, true, 0); far = Math.max(far, g >= 0 ? B.t : 30); } return far; };
      const a = Math.max(0, first(x - go(-1, 1e-5), x0, ix)), b = Math.min(nx - 1, last(x + go(1, 1e-5), x0, ix)), c = Math.max(0, first(z - go(1e-5, -1), z0, iz)), d = Math.min(nz - 1, last(z + go(1e-5, 1), z0, iz));
      const mxi = Math.max(0, Math.min(nx - 1, Math.round((x - x0) / ix - 0.5))), mzi = Math.max(0, Math.min(nz - 1, Math.round((z - z0) / iz - 0.5)));
      this.reach.set(a <= b ? [a, b] : [mxi, mxi], q * 4); this.reach.set(c <= d ? [c, d] : [mzi, mzi], q * 4 + 2);
    }
    // where each point really stands: one that falls outside its own side of a wall is moved to the nearest place that is on it
    this.at = new Float32Array(this.count * 3); this.valid = new Uint8Array(this.count).fill(1);
    const nearest = (x: number, z: number, want: (k: number) => boolean, most2: number): [number, number] | null => {
      const ci = Math.floor((x - map.x0) / cell), cj = Math.floor((z - map.z0) / cell), R = Math.ceil(most2 / cell); let best = 1e9, out: [number, number] | null = null;
      for (let r = 0; r <= R && r * r <= best + 2; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i += j === cj - r || j === cj + r ? 1 : Math.max(1, 2 * r)) {
        if (i < 0 || j < 0 || i >= w || j >= h || !want(j * w + i)) continue; const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < best) { best = d; out = [map.x0 + (i + 0.5) * cell, map.z0 + (j + 0.5) * cell]; }
      }
      return out;
    };
    const sq = (x: number, z: number) => Math.max(0, Math.min(h - 1, Math.floor((z - map.z0) / cell))) * w + Math.max(0, Math.min(w - 1, Math.floor((x - map.x0) / cell)));
    for (let c = 0, p = 0; c < 2; c++) {
      const L = c ? outer : inner;
      for (let z = 0; z < L.n[2]; z++) for (let y = 0; y < L.n[1]; y++) for (let x = 0; x < L.n[0]; x++, p++) {
        let px = L.min[0] + (x + 0.5) * L.step[0], pz = L.min[2] + (z + 0.5) * L.step[2]; let py = L.min[1] + (y + 0.5) * L.step[1]; const k0 = sq(px, pz);
        if (!c) {
          if (!this.room[k0]) { const q = nearest(px, pz, (k) => this.room[k] === 1, Math.max(ix, iz) * 1.2); if (!q) { this.valid[p] = 0; continue; } [px, pz] = q; }
          const k1 = sq(px, pz), fl = this.low[k1], g = B.hit(px, fl + 1.3, pz, 1e-5, 1, 1e-5, 9, false, true, 0); py = Math.max(fl + 0.12, Math.min((g >= 0 ? fl + 1.3 + B.t : this.high[k1]) - 0.12, py));
        } else if (this.room[k0] && py > this.low[k0] - 0.3 && py < this.high[k0] + 0.3) {
          const q = nearest(px, pz, (k) => this.room[k] === 0, 2.6 * Math.max(ox, oz)); if (!q) { this.valid[p] = 0; continue; } [px, pz] = q;
        }
        this.at[p * 3] = px; this.at[p * 3 + 1] = py; this.at[p * 3 + 2] = pz;
      }
    }
  }

  /** 1 if walls or glass stand nearly every way from here, 0 if they do not, -1 if here is inside something solid */
  private shut(x: number, y: number, z: number, H: Box6): number {
    const B = this.boxes; let n = 0, shut = 0, back = 0;
    for (let a = 0; a < 16; a++) {
      if (a === 8 && (shut === 8 || shut < 4)) break;
      n++; const q = (((a * 2) % 16) + (a > 7 ? 1 : 0) + 0.31) * (Math.PI / 8), dx = Math.cos(q), dz = Math.sin(q), g = B.hit(x, y, z, dx, 0.002, dz, 120, false, true, 0); if (g < 0 || B.kind[g] === LEAF) continue;
      const hx = x + dx * B.t, hz = z + dz * B.t; if (hx < H.min[0] - 0.3 || hx > H.max[0] + 0.3 || hz < H.min[2] - 0.3 || hz > H.max[2] + 0.3) continue;
      shut++; if (B.kind[g] === SOLID && (B.nrm[g * 3] * dx + B.nrm[g * 3 + 2] * dz) * this.out > 0.2) back++;
    }
    return back > n * 0.6 ? -1 : shut >= n * 0.75 ? 1 : 0;
  }
  /** which of a square's spaces a height falls in, or the nearest to it; -1 where the square holds none */
  space(k: number, y: number): number {
    const D = this.deep; let best = 900, got = -1;
    for (let q = k * D; q < k * D + D; q++) { const d = Math.max(this.low[q] - y, y - this.high[q], 0); if (d < best) { best = d; got = q; } }
    return got;
  }
  /**
   * A building opened from a file does not say where its floors are. So every square of the map is looked down from above, like a plumb line
   * let through each storey, and every space tall enough to stand in is kept: its floor, its ceiling, and whether it is a room.
   */
  private spaces(H: Box6, si: number, so: number, margin: number, most: number) {
    const B = this.boxes, D = this.deep, pad = 1.5, [hx0, hy0, hz0] = H.min, [hx1, hy1, hz1] = H.max, oMin = [hx0 - margin, hy0 - 0.4, hz0 - margin], oMax = [hx1 + margin, hy1 + 2.2, hz1 + margin];
    const cell = Math.max(0.15, (Math.max(hx1 - hx0, hz1 - hz0) + 2 * pad) / 360), w = Math.ceil((hx1 - hx0 + 2 * pad) / cell), h = Math.ceil((hz1 - hz0 + 2 * pad) / cell), n = w * h, map = { x0: hx0 - pad, z0: hz0 - pad, cell, w, h, deep: D };
    const lo = (this.low = new Float32Array(n * D).fill(NONE)), hi = (this.high = new Float32Array(n * D).fill(NONE)), room = (this.room = new Uint8Array(n * D)), src = (this.src = new Int32Array(n * D).fill(-1)), X = (k: number) => map.x0 + ((k % w) + 0.5) * cell, Z = (k: number) => map.z0 + (Math.floor(k / w) + 0.5) * cell;
    this.slack = Math.max(0.15, cell * 0.75);
    // some files have their surfaces inside out, or every which way: the first thing met from above should face up
    { let up = 0, all = 0; for (let a = 0; a < 576; a++) { const g = B.hit(hx0 + ((a % 24) + 0.5) * (hx1 - hx0) / 24, hy1 + 1, hz0 + (Math.floor(a / 24) + 0.5) * (hz1 - hz0) / 24, 1e-5, -1, 1e-5, hy1 - hy0, false, true, 0); if (g >= 0 && B.kind[g] !== LEAF) { all++; if (B.nrm[g * 3 + 1] > 0) up++; } } this.out = all && up > all * 0.8 ? 1 : all && up < all * 0.2 ? -1 : 0; }
    const ys: number[] = [], spans: [number, number, number][] = [], over: number[] = [];
    for (let k = 0; k < n; k++) {
      const x = X(k), z = Z(k); ys.length = 0; spans.length = 0; let y = hy1 + 1;
      for (let m = 0; m < 80; m++) { const g = B.hit(x, y, z, 1e-5, -1, 1e-5, 1e3, false, true, 0); if (g < 0) break; y -= B.t; if (B.kind[g] !== LEAF) ys.push(y, B.nrm[g * 3 + 1] * this.out); y -= 2e-3; }
      spans.push([ys.length ? ys[0] : -OPEN, OPEN, 0]);
      for (let m = 0; m + 3 < ys.length; m += 2) {
        const top = ys[m], foot = ys[m + 2], tall = top - foot; if (tall < 0.12 || (ys[m + 1] > 0 && ys[m + 3] < 0)) continue;   // the inside of a wall
        if (tall < 1.4) { if (tall > 0.2) over.push(k, foot, top); continue; }   // too low to stand in: over a wardrobe, or a ceiling
        const r = this.shut(x, foot + Math.min(1.9, tall * 0.72), z, H); if (r >= 0) spans.push([foot, top, r]);
      }
      // no room for them all: the least of those that are not rooms goes first, never the sky
      while (spans.length > D) { let q = 1, v = 1e9; for (let a = 1; a < spans.length; a++) { const u = (spans[a][2] ? 10 : 0) + Math.min(6, spans[a][1] - spans[a][0]); if (u < v) { v = u; q = a; } } spans.splice(q, 1); }
      spans.sort((a, b) => a[0] - b[0]).forEach(([a, b, r], g) => { const q = k * D + g; lo[q] = a; hi[q] = b; room[q] = r; if (r) src[q] = q; });
    }
    const beside = [-1, 1, -w, w], lap = (a: number, b: number) => Math.min(hi[a], hi[b]) - Math.max(lo[a], lo[b]);
    /** the room beside space `q` in square `m`, if they are one and the same air */
    const next = (q: number, m: number) => { for (let g = m * D; g < m * D + D; g++) if (room[g] && lap(q, g) > 1) return g; return -1; };
    const inside = (f: (k: number) => void) => { for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) f(j * w + i); };
    /** the same, with no wall between the two: a partition can be thinner than a square and leave none of its own */
    const gate = new Uint8Array(n * D * 2), open = (q: number, m: number): number => {
      const k = Math.floor(q / D), g = next(q, m); if (g < 0) return -1; const a = m > k ? q : g, b = m > k ? g : q, on = a * 2 + (Math.abs(m - k) === 1 ? 0 : 1);
      if (!gate[on]) { const ka = Math.floor(a / D), foot = Math.max(lo[a], lo[b]), y = foot + Math.min(1.35, (Math.min(hi[a], hi[b]) - foot) * 0.55), dx = on & 1 ? 1e-6 : 1, dz = on & 1 ? 1 : 1e-6; gate[on] = B.hit(X(ka), y, Z(ka), dx, 1e-6, dz, cell, false, true, 0) >= 0 ? 2 : 1; }
      return gate[on] === 1 ? g : -1;
    };
    // a square that disagrees with all round it is a post or a door frame, or the hollow in a wall: that is part of the wall, and not out of doors
    for (let pass = 0; pass < 2; pass++) { const flip: number[] = []; inside((k) => { for (let q = k * D; q < k * D + D; q++) { if (lo[q] === NONE) continue; let s = 0; for (const b of beside) if (next(q, k + b) >= 0) s++; if ((room[q] && s === 0) || (!room[q] && s === 4 && hi[q] < OPEN)) flip.push(q); } }); for (const q of flip) { if (room[q]) lo[q] = hi[q] = NONE; room[q] ^= 1; src[q] = room[q] ? q : -1; } }
    // the hollow of a thick wall, or a duct, is shut in as well, but nowhere in it is there room for a person: that is part of the wall
    { const wide = Math.max(2, Math.floor(0.76 / cell)), run = new Uint16Array(n * D), keep = new Uint8Array(n * D);
      inside((k) => { for (let q = k * D; q < k * D + D; q++) if (room[q]) { const l = open(q, k - 1), u = open(q, k - w), c = l < 0 || u < 0 ? -1 : open(l, k - 1 - w); run[q] = 1 + (c < 0 ? 0 : Math.min(run[l], run[u], run[c])); } });
      for (let q = 0; q < n * D; q++) if (run[q] >= wide) for (let j = 0, r = q, kr = Math.floor(q / D); j < wide && r >= 0; j++, r = open(r, kr - w), kr -= w) for (let i = 0, g = r, kg = kr; i < wide && g >= 0; i++, g = open(g, kg - 1), kg--) keep[g] = 1;
      for (let q = 0; q < n * D; q++) if (room[q] && !keep[q]) { lo[q] = hi[q] = NONE; room[q] = 0; src[q] = -1; } }
    // a table is not the floor and a lampshade is not the ceiling: what stands clear of the level round it, and is no bigger than furniture, takes
    // that level, but never any of the space over or under it (a ceiling that slopes with its roof, or steps down over a hall, is neither)
    { const lo0 = lo.slice(), hi0 = hi.slice(), step = Math.max(0.2, cell * 1.35), seen = new Int32Array(n * D), under = (q: number) => { for (let g = q - 1; g >= q - (q % D); g--) if (lo0[g] !== NONE) return hi0[g] + 0.02; return -OPEN; }, over = (q: number) => { for (let g = q + 1; g < q - (q % D) + D; g++) if (lo0[g] !== NONE) return lo0[g] - 0.02; return OPEN; };
      let mark = 0; for (let pass = 0; pass < 2; pass++) for (const up of [false, true]) {
        const at = (up ? hi : lo).slice(), most = (up ? 2 : 8) / (cell * cell), far = up ? 0.9 : 1.15, set: [number, number][] = []; mark++;
        for (let s = 0; s < n * D; s++) {
          if (!room[s] || seen[s] === mark) continue; const all = [s]; seen[s] = mark; let level = NaN;
          for (let a = 0; a < all.length; a++) { const q = all[a], k = Math.floor(q / D); for (const d of beside) { const g = k + d < 0 || k + d >= n ? -1 : open(q, k + d); if (g < 0) continue; const by = at[g] - at[q]; if (Math.abs(by) < step) { if (seen[g] !== mark) { seen[g] = mark; all.push(g); } } else if (up ? by > 0 && by < far : by < 0 && by > -far) level = Number.isNaN(level) ? at[g] : up ? Math.max(level, at[g]) : Math.min(level, at[g]); } }
          if (all.length < most && !Number.isNaN(level)) for (const q of all) set.push([q, level]);
        }
        for (const [q, v] of set) if (up) hi[q] = Math.min(v, over(q)); else lo[q] = Math.max(v, under(q));
      } }
    /** gives square `k` the space `q` of another, if it has none of its own at that height and a place to keep it */
    const give = (k: number, q: number) => { let free = -1; for (let g = k * D; g < k * D + D; g++) { if (lo[g] === NONE) { if (free < 0) free = g; } else if (lap(g, q) > 0.3) return false; } if (free < 0) return false; lo[free] = lo[q]; hi[free] = hi[q]; room[free] = room[q]; src[free] = room[q] ? src[q] : -1; return true; };
    // a wardrobe or a run of cupboards stands in its room: the air over it is that room's, and so is the square it stands on
    for (let pass = 0, left = over; pass < 14 && left.length; pass++) {
      const rest: number[] = [], got: [number, number][] = [];
      for (let a = 0; a < left.length; a += 3) {
        const k = left[a], i = k % w, j = Math.floor(k / w); let q = -1; if (i < 1 || j < 1 || i > w - 2 || j > h - 2) continue;
        for (const d of beside) if (q < 0 && B.hit(X(k), (left[a + 1] + left[a + 2]) / 2, Z(k), Math.abs(d) === 1 ? d : 1e-6, 1e-6, Math.abs(d) === 1 ? 1e-6 : Math.sign(d), cell, false, true, 0) < 0) for (let g = (k + d) * D; g < (k + d) * D + D && q < 0; g++) if (room[g] && Math.min(hi[g], left[a + 2]) - Math.max(lo[g], left[a + 1]) > (left[a + 2] - left[a + 1]) * 0.6) q = g;
        if (q >= 0) got.push([k, q]); else rest.push(k, left[a + 1], left[a + 2]);
      }
      if (!got.length) break; for (const [k, q] of got) give(k, q); left = rest;
    }
    // a square whose middle is inside a wall belongs to the room on its nearest side
    { const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]], add: [number, number][] = []; inside((k) => {
      const mine: number[] = []; for (const d of beside) for (let g = (k + d) * D; g < (k + d) * D + D; g++) {
        if (!room[g]) continue; let has = false; for (let q = k * D; q < k * D + D; q++) if (lo[q] !== NONE && lap(q, g) > 0.6) has = true; if (has || mine.some((b) => lap(b, g) > 0.6)) continue;
        const x = X(k), z = Z(k), eye = lo[g] + Math.min(1.3, (hi[g] - lo[g]) / 2), away = dirs.map(([a, b]) => (B.hit(x, eye, z, a || 1e-6, 1e-6, b || 1e-6, 1, false, true, 0) >= 0 ? B.t : 1)), order = [0, 1, 2, 3].sort((a, b) => away[a] - away[b]);
        for (const o of order) { const i = Math.floor((x + dirs[o][0] * (away[o] + cell * 0.6) - map.x0) / cell), j = Math.floor((z + dirs[o][1] * (away[o] + cell * 0.6) - map.z0) / cell); if (i < 0 || j < 0 || i >= w || j >= h) continue; const q = this.space(j * w + i, eye); if (q < 0 || eye < lo[q] || eye > hi[q]) continue; add.push([k, q]); mine.push(q); break; }
      }
    }); for (const [k, q] of add) give(k, q); }
    // and the middle of a thicker one to whatever its neighbours have, so no square near a room is left without
    for (let pass = 0; pass < 5; pass++) { const add: [number, number][] = []; inside((k) => { const mine: number[] = []; for (const d of beside) for (let g = (k + d) * D; g < (k + d) * D + D; g++) { if (!room[g] || mine.some((b) => lap(b, g) > 0.3)) continue; let has = false; for (let q = k * D; q < k * D + D; q++) if (lo[q] !== NONE && lap(q, g) > 0.3) has = true; if (!has) { mine.push(g); add.push([k, g]); } } }); if (!add.length) break; for (const [k, q] of add) give(k, q); }
    // the lattice indoors, finer; the one outdoors, wider; each opened out if there would be too many
    let air = 0, y0 = 1e9, top = -1e9; for (let q = 0; q < n * D; q++) if (room[q]) { air += (hi[q] - lo[q]) * cell * cell; y0 = Math.min(y0, lo[q]); top = Math.max(top, hi[q]); } if (!air) { y0 = hy0; top = hy0 + 2.4; }
    let ki = 1, ko = 1; const high = () => Math.min(1.2, 0.72 * ki), nOut = () => ((oMax[0] - oMin[0]) * (oMax[2] - oMin[2]) * (oMax[1] - oMin[1])) / (0.86 * (so * ko) ** 3);
    while (air / ((si * ki) ** 2 * high()) > most * 0.65) ki *= 1.05; while (nOut() > most * 0.42) ko *= 1.05;
    const fit = (a: number, b: number, s: number) => { const c = Math.max(1, Math.min(250, Math.round((b - a) / s))); return [(b - a) / c, c]; };
    const [ix, nx] = fit(hx0, hx1, si * ki), [iy, ny] = fit(y0, top, high()), [iz, nz] = fit(hz0, hz1, si * ki), [ox, mx] = fit(oMin[0], oMax[0], so * ko), [oy, my] = fit(oMin[1], oMax[1], so * ko * 0.86), [oz, mz] = fit(oMin[2], oMax[2], so * ko);
    const inner: Lattice = { min: [hx0, y0, hz0], step: [ix, iy, iz], n: [nx, ny, nz] }, outer: Lattice = { min: oMin as [number, number, number], step: [ox, oy, oz], n: [mx, my, mz] };
    this.plan = { inner, outer, map, tex: { w: Math.max(nx, mx), h: Math.max(ny, my), d: 3 * (nz + mz) } }; this.inner = nx * ny * nz; this.count = this.inner + mx * my * mz;
    // how far each space can see before a wall, along x and along z, as the first and last point it may read
    this.reach = new Uint8Array(n * D * 4);
    for (const own of [true, false]) for (let q = 0; q < n * D; q++) {
      if (!room[q] || (src[q] === q) !== own) continue; if (!own) { this.reach.copyWithin(q * 4, src[q] * 4, src[q] * 4 + 4); continue; }
      const k = Math.floor(q / D), x = X(k), z = Z(k), up = [1.9, 2.34].map((v) => lo[q] + v).filter((v) => v < hi[q] - 0.15); if (!up.length) up.push((lo[q] + hi[q]) / 2);
      const go = (dx: number, dz: number) => { let far = 0; for (const y of up) { const g = B.hit(x, y, z, dx, 1e-5, dz, 60, false, true, 0); far = Math.max(far, g >= 0 ? B.t : 60); } return far; };
      const a = Math.max(0, first(x - go(-1, 1e-5), hx0, ix)), b = Math.min(nx - 1, last(x + go(1, 1e-5), hx0, ix)), c = Math.max(0, first(z - go(1e-5, -1), hz0, iz)), d = Math.min(nz - 1, last(z + go(1e-5, 1), hz0, iz)), mi = Math.max(0, Math.min(nx - 1, Math.round((x - hx0) / ix - 0.5))), mj = Math.max(0, Math.min(nz - 1, Math.round((z - hz0) / iz - 0.5)));
      this.reach.set(a <= b ? [a, b] : [mi, mi], q * 4); this.reach.set(c <= d ? [c, d] : [mj, mj], q * 4 + 2);
    }
    // where each point really stands: one that falls outside its own side of a wall is moved to the nearest place that is on it
    this.at = new Float32Array(this.count * 3); this.valid = new Uint8Array(this.count).fill(1);
    const sq = (x: number, z: number) => { const i = Math.floor((x - map.x0) / cell), j = Math.floor((z - map.z0) / cell); return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i; };
    const fits = (k: number, y: number, want: number) => { for (let q = k * D; q < k * D + D; q++) if (room[q] === want && y > lo[q] - 0.02 && y < hi[q] + 0.02) return q; return -1; };
    const nearest = (x: number, y: number, z: number, want: number, far: number): number => {
      const ci = Math.floor((x - map.x0) / cell), cj = Math.floor((z - map.z0) / cell), R = Math.ceil(far / cell); let best = 1e9, got = -1;
      for (let r = 1; r <= R && r * r <= best + 2; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i += j === cj - r || j === cj + r ? 1 : 2 * r) { if (i < 0 || j < 0 || i >= w || j >= h) continue; const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < best && fits(j * w + i, y, want) >= 0) { best = d; got = j * w + i; } }
      return got;
    };
    for (let c = 0, p = 0; c < 2; c++) {
      const L = c ? outer : inner;
      for (let z = 0; z < L.n[2]; z++) for (let y = 0; y < L.n[1]; y++) for (let x = 0; x < L.n[0]; x++, p++) {
        let px = L.min[0] + (x + 0.5) * L.step[0], pz = L.min[2] + (z + 0.5) * L.step[2], py = L.min[1] + (y + 0.5) * L.step[1], k = sq(px, pz);
        if (k >= 0 || !c) {
          let q = k < 0 ? -1 : fits(k, py, 1 - c);
          if (q < 0) { k = nearest(px, py, pz, 1 - c, c ? 2.6 * Math.max(ox, oz) : Math.max(ix, iz) * 1.2); if (k < 0) { this.valid[p] = 0; continue; } q = fits(k, py, 1 - c); px = X(k); pz = Z(k); }
          py = Math.max(lo[q] + 0.12, Math.min(hi[q] - 0.12, py));
        }
        this.at[p * 3] = px; this.at[p * 3 + 1] = py; this.at[p * 3 + 2] = pz;
      }
    }
    // a light for each room, and more than one for a big one: none within sight and `gap` metres of another
    const gap = Math.max(3.2, Math.sqrt(air / 2.6 / 90));
    for (let j = 4; j < h; j += Math.max(1, Math.round(0.9 / cell))) for (let i = 4; i < w; i += Math.max(1, Math.round(0.9 / cell))) for (let q = (j * w + i) * D; q < (j * w + i) * D + D; q++) {
      if (!room[q] || src[q] !== q || hi[q] - lo[q] < 2.1) continue; const eye = lo[q] + 1.9, side = (x: number, z: number, dx: number, dz: number) => (B.hit(x, eye, z, dx || 1e-6, 1e-6, dz || 1e-6, 60, false, true, 0) >= 0 ? B.t : 60);
      // evenly between the walls: one in the middle of a small room, a row in a long one
      let x = X(j * w + i), z = Z(j * w + i); const even = (at: number, a: number, b: number) => { const l = a + b, m = Math.max(1, Math.round(l / gap)); return at - a + ((Math.min(m - 1, Math.floor((a / l) * m)) + 0.5) * l) / m; };
      const a = side(x, z, -1, 0), b = side(x, z, 1, 0); if (a + b < 0.9) continue; x = even(x, a, b); const c = side(x, z, 0, -1), d = side(x, z, 0, 1); if (c + d < 0.9) continue; z = even(z, c, d);
      if (Math.min(side(x, z, -1, 0), side(x, z, 1, 0), side(x, z, 0, -1), side(x, z, 0, 1)) < 0.35) continue; let clear = true;
      for (let e = 0; e < this.hang.length && clear; e += 4) { const dx = this.hang[e] - x, dz = this.hang[e + 2] - z, l = Math.hypot(dx, dz); if (Math.abs(this.hang[e + 3] - lo[q]) > 1.2 || l > gap * 0.62) continue; if (l < 0.8 || B.hit(x, eye, z, dx / l, 1e-6, dz / l, l, true, true, 0) < 0) clear = false; }
      if (clear) this.hang.push(x, B.hit(x, eye, z, 1e-5, 1, 1e-5, 60, false, true, 0) >= 0 ? eye + B.t : hi[q], z, lo[q]);
    }
  }

  /** what every ray from every point met, once: it does not change with the hour */
  private keep(met: Met[]) {
    const B = this.boxes, N = this.count, [ri, ro] = this.rays, far = this.slack, of = met.length, next = new Int32Array(of); this.met = met; let total = 0; for (let p = 0; p < N; p++) if (this.valid[p]) total += p < this.inner ? ri : ro;
    this.hitK = new Int32Array(total).fill(-1); this.near = new Int32Array(total).fill(-1); this.flip = new Uint8Array(total); this.hitP = new Float32Array(total * 3); this.from = new Int32Array(N + 1);
    let o = 0;
    for (let p = 0; p < N; p++) {
      this.from[p] = o; const n = p < this.inner ? ri : ro, D = this.dirs[p < this.inner ? 0 : 1];
      if (!this.valid[p]) continue;
      const x = this.at[p * 3], y = this.at[p * 3 + 1], z = this.at[p * 3 + 2], M = met[p % of]; let back = 0, open = 0, close = 0, at = next[p % of]; next[p % of] += n;
      for (let r = 0; r < n; r++, at++) {
        const dx = D[r * 3], dy = D[r * 3 + 1], dz = D[r * 3 + 2], k = M.k[at], q = o + r;
        if (k < 0) { open++; continue; }
        const t = M.d[at], s = B.nrm[k * 3] * dx + B.nrm[k * 3 + 1] * dy + B.nrm[k * 3 + 2] * dz;
        if (s * this.out > 0 && B.kind[k] === SOLID) back++; if (t < 0.7) close++;
        this.hitK[q] = k; this.flip[q] = s > 0 ? 1 : 0;
        const g = s > 0 ? -1 : 1, hx = x + dx * t, hy = y + dy * t, hz = z + dz * t;
        this.hitP[q * 3] = hx + B.nrm[k * 3] * g * 0.02; this.hitP[q * 3 + 1] = hy + B.nrm[k * 3 + 1] * g * 0.02; this.hitP[q * 3 + 2] = hz + B.nrm[k * 3 + 2] * g * 0.02;
        this.near[q] = this.pointFor(hx + B.nrm[k * 3] * g * far, hy + B.nrm[k * 3 + 1] * g * far, hz + B.nrm[k * 3 + 2] * g * far);
      }
      // inside something, a bedside table or a drawer with walls of its own included; or, out of doors in an opened model, shut in a gap between two walls where no sky at all gets in
      if (back > n * 0.3 || (p < this.inner && close > n * 0.985) || (this.deep > 1 && p >= this.inner && open < n * 0.015)) this.valid[p] = 0;
      o += n;
    }
    this.from[N] = o;
    this.fillFrom();
  }
  /** points that stand in something solid borrow from the nearest that do not, on their own side */
  lend!: Int32Array;
  private fillFrom() {
    const { inner, outer } = this.plan; this.lend = new Int32Array(this.count); let base = 0;
    for (const L of [inner, outer]) {
      const [nx, ny, nz] = L.n;
      for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const p = base + z * ny * nx + y * nx + x; this.lend[p] = p; if (this.valid[p]) continue;
        let best = 1e9; const same = L === inner ? this.roomAt(L.min[0] + (x + 0.5) * L.step[0], L.min[1] + (y + 0.5) * L.step[1], L.min[2] + (z + 0.5) * L.step[2]) : null;
        for (let c = Math.max(0, z - 3); c <= Math.min(nz - 1, z + 3); c++) for (let b = Math.max(0, y - 2); b <= Math.min(ny - 1, y + 2); b++) for (let a = Math.max(0, x - 3); a <= Math.min(nx - 1, x + 3); a++) {
          const q = base + c * ny * nx + b * nx + a; if (!this.valid[q]) continue; let d = ((a - x) * L.step[0]) ** 2 + ((b - y) * L.step[1]) ** 2 * 1.5 + ((c - z) * L.step[2]) ** 2;
          if (same && (a < same[0] || a > same[1] || c < same[2] || c > same[3] || b < same[4] || b > same[5])) d += 1e3;
          if (d < best) { best = d; this.lend[p] = q; }
        }
      }
      base += nx * ny * nz;
    }
  }
  /** the points that a room may read, as the first and last along x, along z and up; null where there is no room */
  private roomAt(x: number, y: number, z: number): [number, number, number, number, number, number] | null {
    const { inner, map } = this.plan, i = Math.floor((x - map.x0) / map.cell), j = Math.floor((z - map.z0) / map.cell);
    if (this.deep === 1) { const k = j * map.w + i, r = this.reach; return i < 0 || j < 0 || i >= map.w || j >= map.h || !this.room[k] ? null : [r[k * 4], r[k * 4 + 1], r[k * 4 + 2], r[k * 4 + 3], 0, inner.n[1] - 1]; }
    const q = i < 0 || j < 0 || i >= map.w || j >= map.h ? -1 : this.space(j * map.w + i, y); if (q < 0 || !this.room[q]) return null;
    const a = first(this.low[q], inner.min[1], inner.step[1]), b = last(this.high[q], inner.min[1], inner.step[1]), r = this.reach, n = inner.n[1] - 1; return [r[q * 4], r[q * 4 + 1], r[q * 4 + 2], r[q * 4 + 3], Math.max(0, Math.min(n, a)), Math.max(0, Math.min(n, b))];
  }
  indoors(x: number, y: number, z: number) { const m = this.pointFor(x, y, z); return m >= 0 && m < this.inner; }
  /** the one point that stands for a place: the nearest on the same side of the walls, or -1 beyond both lattices */
  pointFor(x: number, y: number, z: number): number {
    const { inner, outer, map } = this.plan, i = Math.floor((x - map.x0) / map.cell), j = Math.floor((z - map.z0) / map.cell);
    if (this.deep > 1) {
      const off = i < 0 || j < 0 || i >= map.w || j >= map.h, q = off ? -1 : this.space(j * map.w + i, y), near = (v: number, a: number, s: number) => Math.round((v - a) / s - 0.5);
      if (q >= 0 && this.room[q]) {
        const [nx, ny] = inner.n, r = this.roomAt(x, y, z)!, a = Math.max(r[0], Math.min(r[1], near(x, inner.min[0], inner.step[0]))), c = Math.max(r[2], Math.min(r[3], near(z, inner.min[2], inner.step[2]))), b = Math.min(r[5], Math.max(r[4], near(y, inner.min[1], inner.step[1])));
        return c * ny * nx + b * nx + a;
      }
      const [nx, ny, nz] = outer.n, a = near(x, outer.min[0], outer.step[0]), c = near(z, outer.min[2], outer.step[2]); let b = near(y, outer.min[1], outer.step[1]);
      if (a < 0 || c < 0 || a >= nx || c >= nz || b < -1 || b > ny) return -1;
      if (q >= 0) { if (this.low[q] > -OPEN) b = Math.max(b, first(this.low[q], outer.min[1], outer.step[1])); if (this.high[q] < OPEN) b = Math.min(b, last(this.high[q], outer.min[1], outer.step[1])); }
      return this.inner + c * ny * nx + Math.max(0, Math.min(ny - 1, b)) * nx + a;
    }
    if (i < 0 || j < 0 || i >= map.w || j >= map.h) return -1;
    const k = j * map.w + i;
    if (this.room[k] && y > this.low[k] - 0.05 && y < this.high[k] + 0.05) {
      const [nx, ny] = inner.n, a = Math.max(this.reach[k * 4], Math.min(this.reach[k * 4 + 1], Math.round((x - inner.min[0]) / inner.step[0] - 0.5))), c = Math.max(this.reach[k * 4 + 2], Math.min(this.reach[k * 4 + 3], Math.round((z - inner.min[2]) / inner.step[2] - 0.5))), b = Math.max(0, Math.min(ny - 1, Math.round((y - inner.min[1]) / inner.step[1] - 0.5)));
      return c * ny * nx + b * nx + a;
    }
    const [nx, ny, nz] = outer.n, a = Math.round((x - outer.min[0]) / outer.step[0] - 0.5), c = Math.round((z - outer.min[2]) / outer.step[2] - 0.5); let b = (y - outer.min[1]) / outer.step[1] - 0.5;
    if (a < 0 || c < 0 || a >= nx || c >= nz || b < -1.5 || b > ny + 0.5) return -1;
    const lo = this.low[k], hi = this.high[k]; b = Math.round(b);
    if (y > hi) b = Math.max(b, first(hi, outer.min[1], outer.step[1])); else if (y < lo - 0.05) b = Math.min(b, last(lo, outer.min[1], outer.step[1])); else { if (hi < OPEN) b = Math.min(b, last(hi, outer.min[1], outer.step[1])); if (lo > -OPEN) b = Math.max(b, first(lo, outer.min[1], outer.step[1])); }
    b = Math.max(0, Math.min(ny - 1, b));
    return this.inner + c * ny * nx + b * nx + a;
  }

  /** the light at every point, for a sun, a sky and lamps; `each` hears after every bounce */
  light(L: Lights, each?: (bounce: number) => void): Float32Array { const { sun, seen } = this.asks(L); return this.lay(L, this.met.map((m, i) => sees(this.boxes, this.start, m, sun, seen, i, this.met.length)), each); }
  /** the same, with others to look along the rays */
  async lightBy(hands: Hands, L: Lights): Promise<Float32Array> {
    const { sun, seen } = this.asks(L), n = this.met.length; if (n < 2 || hands.of !== n) return this.light(L); const out = hands.sees(sun, seen), mine = sees(this.boxes, this.start, this.met[0], sun, seen, 0, n);
    return this.lay(L, [mine, ...(await Promise.all(out)).map((m, i) => m ?? sees(this.boxes, this.start, this.met[i + 1], sun, seen, i + 1, n))]);
  }
  /** what has to be seen for a sun and lamps to be let in: the sun, if there is one, and the lamps that are on; as many as there are bits for, which is more than a house has */
  private asks(L: Lights) {
    const lamps = L.lamps.filter((l) => l.i > 0); if ((L.hung ?? 0) > 0) for (let i = 0; i < this.hang.length; i += 4) lamps.push({ p: [this.hang[i], this.hang[i + 1] - 0.14, this.hang[i + 2]], i: L.hung! });
    return { lamps, sun: L.sunE[0] + L.sunE[1] + L.sunE[2] > 1e-6 && L.sun[1] > 0 ? L.sun : null, seen: lamps.slice(0, 31).map((l) => [...l.p, l.i]) };
  }
  private lay(L: Lights, seen: Uint32Array[], each?: (bounce: number) => void): Float32Array {
    const B = this.boxes, N = this.count, total = this.from[N], hitK = this.hitK, hitP = this.hitP, flip = this.flip, [sx, sy, sz] = L.sun, { lamps } = this.asks(L);
    // what lands on each place straight from the sun and the lamps
    const direct = new Float32Array(total * 3), mine = this.from[this.inner] * 3, glow = new Float32Array(mine), LR = L.lampColour, of = seen.length, next = new Int32Array(of);
    for (let p = 0; p < N; p++) for (let q = this.from[p], to = this.from[p + 1], S = seen[p % of]; q < to; q++) {
      const bits = S[next[p % of]++], k = hitK[q]; if (k < 0) continue;
      const g = flip[q] ? -1 : 1, nx = B.nrm[k * 3] * g, ny = B.nrm[k * 3 + 1] * g, nz = B.nrm[k * 3 + 2] * g, px = hitP[q * 3], py = hitP[q * 3 + 1], pz = hitP[q * 3 + 2];
      let r = 0, gr = 0, b = 0;
      if (bits & 1) { const c0 = nx * sx + ny * sy + nz * sz, c = B.kind[k] === LEAF ? Math.abs(c0) * 0.75 : c0; r = L.sunE[0] * c; gr = L.sunE[1] * c; b = L.sunE[2] * c; }
      const r9 = r, g9 = gr, b9 = b; for (let j = 0; j < lamps.length; j++) { const l = lamps[j]; if (j < 31 && !(bits & (2 << j))) continue;
        const dx = l.p[0] - px, dy = l.p[1] - py, dz = l.p[2] - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 40) continue;
        const d = Math.sqrt(d2), c = (nx * dx + ny * dy + nz * dz) / d; if (c <= 0) continue;
        const e = (l.i * c) / Math.max(0.09, d2); if (e < 0.006) continue;
        if (j >= 31 && B.hit(px, py, pz, dx / d, dy / d, dz / d, d - 0.3, true, false, 0) >= 0) continue;
        r += e * LR[0]; gr += e * LR[1]; b += e * LR[2];
      }
      direct[q * 3] = r; direct[q * 3 + 1] = gr; direct[q * 3 + 2] = b; if (q * 3 < mine) { glow[q * 3] = r - r9; glow[q * 3 + 1] = gr - g9; glow[q * 3 + 2] = b - b9; }
    }
    const skyOf = this.skyway(L), far = this.beyond(skyOf[1]);
    // the lamps as each point sees them
    const own = new Float32Array(N * 12);
    for (let p = 0; p < N; p++) { if (!this.valid[p]) continue; for (const l of lamps) {
      const x = this.at[p * 3], y = this.at[p * 3 + 1], z = this.at[p * 3 + 2], dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 100) continue;
      const d = Math.sqrt(d2) || 1e-3; if (d > 0.35 && B.hit(x, y, z, dx / d, dy / d, dz / d, d - 0.3, true, false, 0) >= 0) continue;
      const f = l.i / Math.max(0.2, d2) / (4 * Math.PI); for (let a = 0; a < 3; a++) { const e = f * LR[a], o = p * 12 + a * 4; own[o] += e; own[o + 1] += (e * dx) / d; own[o + 2] += (e * dy) / d; own[o + 3] += (e * dz) / d; }
    } }
    this.lit = { L, direct, skyOf, far, own, glow }; this.warm = this.lamplit = null; this.sh = this.follow(L.bounces ?? 4, N, new Float32Array(N * 12), each);
    return this.sh;
  }
  /** the light off one thing after another, `times` over, starting from what `was` holds, for the first `upto` points: the rest keep what they have */
  private follow(times: number, upto: number, was: Float32Array, each?: (bounce: number) => void): Float32Array {
    const B = this.boxes, N = this.count, rgb = this.soup.rgb, near = this.near, hitK = this.hitK, flip = this.flip, { direct, skyOf, far, own } = this.lit!, begun = was.some((v) => v !== 0); let now: Float32Array = new Float32Array(was); const e3 = [0, 0, 0];
    for (let bounce = 0; bounce <= times; bounce++) {
      const on = bounce > 0 || begun;
      for (let p = 0; p < upto; p++) {
        if (!this.valid[p]) continue;
        const c = p < this.inner ? 0 : 1, D = this.dirs[c], S = skyOf[c], n = D.length / 3, o = this.from[p], pane = c ? 1 : CLEAR; let r0 = 0, r1 = 0, r2 = 0, r3 = 0, g0 = 0, g1 = 0, g2 = 0, g3 = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0;
        for (let r = 0; r < n; r++) {
          const q = o + r, k = hitK[q], dx = D[r * 3], dy = D[r * 3 + 1], dz = D[r * 3 + 2]; let R: number, G: number, Bl: number;
          if (k < 0) { R = S[r * 3] * pane; G = S[r * 3 + 1] * pane; Bl = S[r * 3 + 2] * pane; }
          else {
            const m = near[q], i = B.order[k] * 3; e3[0] = direct[q * 3]; e3[1] = direct[q * 3 + 1]; e3[2] = direct[q * 3 + 2];
            if (m < 0) { if (on) { e3[0] += far[0]; e3[1] += far[1]; e3[2] += far[2]; } } else if (on) { const g = flip[q] ? -1 : 1; land(was, m * 12, B.nrm[k * 3] * g, B.nrm[k * 3 + 1] * g, B.nrm[k * 3 + 2] * g, e3); }
            const f = 1 / (255 * Math.PI); if (B.kind[k] === LAND && m >= 0 && m < this.inner) { R = e3[0] * SLAB[0] * f; G = e3[1] * SLAB[1] * f; Bl = e3[2] * SLAB[2] * f; } else { R = e3[0] * rgb[i] * f; G = e3[1] * rgb[i + 1] * f; Bl = e3[2] * rgb[i + 2] * f; }
          }
          r0 += R; r1 += R * dx; r2 += R * dy; r3 += R * dz; g0 += G; g1 += G * dx; g2 += G * dy; g3 += G * dz; b0 += Bl; b1 += Bl * dx; b2 += Bl * dy; b3 += Bl * dz;
        }
        const u = p * 12, f = 1 / n;
        now[u] = r0 * f + own[u]; now[u + 1] = r1 * f + own[u + 1]; now[u + 2] = r2 * f + own[u + 2]; now[u + 3] = r3 * f + own[u + 3];
        now[u + 4] = g0 * f + own[u + 4]; now[u + 5] = g1 * f + own[u + 5]; now[u + 6] = g2 * f + own[u + 6]; now[u + 7] = g3 * f + own[u + 7];
        now[u + 8] = b0 * f + own[u + 8]; now[u + 9] = b1 * f + own[u + 9]; now[u + 10] = b2 * f + own[u + 10]; now[u + 11] = b3 * f + own[u + 11];
      }
      for (let p = 0; p < upto; p++) if (!this.valid[p] && this.lend[p] !== p) now.copyWithin(p * 12, this.lend[p] * 12, this.lend[p] * 12 + 12);
      const q = was; was = now; now = q; each?.(bounce);
    }
    return was;
  }

  // --- the same hour with something painted, and other hours, soon enough to be dragged along ------------------------------------------------
  /** the light again after colours have changed (`soup.rgb`): what the sun lands on has not, so only the bounces are followed */
  again(): Float32Array { if (!this.lit) return this.sh; this.warm = this.lamplit = null; return (this.sh = this.follow(5, this.count, new Float32Array(this.count * 12))); }
  /** the rays that end on something indoors or just outside, which are asked after one by one; and for the rest, a few of those that end near each point, its leaves apart from its ground, which answer for all of them */
  private close: Int32Array | null = null; private few!: Int32Array[];
  /** what the last hour asked for came to without its lamps, for the next to start from; and what the lamps give by themselves, as bright as they were */
  private warm: Float32Array | null = null; private lamplit: Float32Array | null = null;
  /**
   * The light at another hour, in a fraction of the time `light` takes. Where the sun lands in the rooms and by the walls is found exactly; out in the
   * trees, where most of the work is, a few places answer for all those near them. `this.sh` and `this.lit` are left as they were.
   */
  quick(L: Lights): Float32Array {
    const from = this.lit!, B = this.boxes, { nrm } = B, { hitK, hitP, flip, near, inner, count: N } = this, [sx, sy, sz] = L.sun, G = this.plan.inner, F = 8, on = L.sunE[0] + L.sunE[1] + L.sunE[2] > 1e-6 && sy > 0, total = this.from[N], zero = () => new Float32Array(N * 12);
    // which few answer for a ray that ends out there: those by the same point, or all those further off than any point
    const with_ = (q: number) => { const m = near[q], leaf = B.kind[hitK[q]] === LEAF ? 1 : 0; return m < 0 ? N * 2 + leaf : m * 2 + leaf; };
    if (!this.close) {
      const x0 = G.min[0] - 1.6, z0 = G.min[2] - 1.6, x1 = G.min[0] + G.n[0] * G.step[0] + 1.6, z1 = G.min[2] + G.n[2] * G.step[2] + 1.6, all: number[] = [], seen = new Int32Array(N * 2 + 2), few: number[][] = Array.from({ length: N * 2 + 2 }, () => []);
      for (let q = 0; q < total; q++) { const k = hitK[q]; if (k < 0) continue; const m = near[q], x = hitP[q * 3], z = hitP[q * 3 + 2]; if ((m >= 0 && m < inner) || (B.kind[k] !== LEAF && x > x0 && x < x1 && z > z0 && z < z1)) { all.push(q); continue; } const g = with_(q), most = g < N * 2 ? F : 240, c = seen[g]++, i = c < most ? c : (q * 7919) % (c + 1); if (i < most) few[g][i] = q; }
      this.close = Int32Array.from(all); this.few = few.map((f) => Int32Array.from(f));
    }
    const sees = (q: number) => { const k = hitK[q], c0 = (nrm[k * 3] * sx + nrm[k * 3 + 1] * sy + nrm[k * 3 + 2] * sz) * (flip[q] ? -1 : 1), c = B.kind[k] === LEAF ? Math.abs(c0) * 0.75 : c0; return c <= 0 ? -1 : B.hit(hitP[q * 3], hitP[q * 3 + 1], hitP[q * 3 + 2], sx, sy, sz, 400, true, false, q % 61) < 0 ? c : 0; }, E = L.sunE, direct = new Float32Array(total * 3);
    if (on) {
      // how much of what each few stand for has the sun on it, of what faces it
      const sun = this.few.map((f) => { let a = 0, b = 0; for (const q of f) { const c = sees(q); if (c >= 0) { b++; if (c > 0) a++; } } return b ? a / b : -1; }), done = (this.done ??= new Uint8Array(total)); done.fill(0);
      for (const q of this.close) { done[q] = 1; const c = sees(q); if (c > 0) for (let a = 0; a < 3; a++) direct[q * 3 + a] = E[a] * c; }
      for (let q = 0; q < total; q++) { const k = hitK[q]; if (k < 0 || done[q]) continue; const g = with_(q), v = sun[g] >= 0 ? sun[g] : sun[N * 2 + (g & 1)]; if (v <= 0) continue; const c0 = (nrm[k * 3] * sx + nrm[k * 3 + 1] * sy + nrm[k * 3 + 2] * sz) * (flip[q] ? -1 : 1), c = (B.kind[k] === LEAF ? Math.abs(c0) * 0.75 : c0) * v; if (c > 0) { direct[q * 3] = E[0] * c; direct[q * 3 + 1] = E[1] * c; direct[q * 3 + 2] = E[2] * c; } }
    }
    const dark = this.dirs.map((d) => new Float32Array(d.length)), lamps = from.L.lamps[0]?.i > 0 ? (L.lamps[0]?.i ?? 0) / from.L.lamps[0].i : (from.L.hung ?? 0) > 0 ? (L.hung ?? 0) / from.L.hung! : 0;
    if (!this.lamplit) { const d = new Float32Array(total * 3); d.set(from.glow); this.lit = { ...from, direct: d, skyOf: dark, far: [0, 0, 0] }; this.lamplit = this.follow(6, N, zero()); }
    // the first of them starts from the whole of what is known, less the lamps
    if (!this.warm) { const s = (this.warm = new Float32Array(this.sh)); for (let i = 0; i < s.length; i++) s[i] -= this.lamplit[i]; }
    const skyOf = this.skyway(L); this.lit = { L, direct, skyOf, far: this.beyond(skyOf[1]), own: zero(), glow: from.glow }; this.warm = this.follow(4, N, new Float32Array(this.warm)); this.lit = from;
    const out = new Float32Array(this.warm); if (lamps > 0) for (let i = 0; i < out.length; i++) out[i] += this.lamplit[i] * lamps; return out;
  }
  private done: Uint8Array | null = null;
  /** every triangle of a thing by its name, or of the floors, walls or ceilings seen from the rooms; and the colour each had to begin with */
  private things = new Map<string, { of: Int32Array; was: Uint8Array }>();
  thing(what: string, names: { up: string; down: string; side: string; wall?: boolean }[]): { of: Int32Array; was: Uint8Array } {
    let got = this.things.get(what); if (got) return got; const { pos, part, rgb, tris } = this.soup, of: number[] = [], level = Math.min(...this.floors.map((f) => f.y));
    for (let i = 0; i < tris; i++) {
      const n = names[part ? part[i] : 0]; if (!n) continue; const o = i * 9, ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2], bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      if (what === 'floor' ? n.up !== 'the floor' || y < 0.7 : what === 'ceiling' ? n.down !== 'the ceiling' || y > -0.3 : what === 'walls' ? n.side !== 'the wall' || Math.abs(y) > 0.5 : n.side !== what) continue;
      if (/^(floor|ceiling|walls)$/.test(what)) { const cx = (pos[o] + pos[o + 3] + pos[o + 6]) / 3, cy = (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3, cz = (pos[o + 2] + pos[o + 5] + pos[o + 8]) / 3; if (what === 'floor' && Math.abs(cy - level) > 0.12) continue; if (what !== 'floor' && !this.indoors(cx + x * 0.12, cy + y * 0.12, cz + z * 0.12)) continue; }
      of.push(i);
    }
    got = { of: Int32Array.from(of), was: new Uint8Array(of.length * 3) }; of.forEach((i, k) => { for (let a = 0; a < 3; a++) got!.was[k * 3 + a] = rgb[i * 3 + a]; }); this.things.set(what, got); return got;
  }
  /** a thing in another colour (linear, 0 to 255), or in its own again. The light has still to be followed: `again` */
  paint(what: string, names: { up: string; down: string; side: string; wall?: boolean }[], rgb: ArrayLike<number> | null): number { const { of, was } = this.thing(what, names); of.forEach((i, k) => { for (let a = 0; a < 3; a++) this.soup.rgb[i * 3 + a] = rgb ? Math.max(2, Math.min(235, rgb[a])) : was[k * 3 + a]; }); return of.length; }
  /** what a thing's own colour is, one part with another by how big each is */
  colourOf(what: string, names: { up: string; down: string; side: string; wall?: boolean }[]): [number, number, number] | null {
    const { of, was } = this.thing(what, names), p = this.soup.pos, c = [0, 0, 0]; let all = 0; of.forEach((i, k) => { const o = i * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2], s = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx); all += s; for (let a = 0; a < 3; a++) c[a] += was[k * 3 + a] * s; }); return all > 0 ? [c[0] / all, c[1] / all, c[2] / all] : null;
  }
  /** how high the ceiling is over a floor, at its lowest and its highest: looked up at from above the furniture */
  heights(r: [number, number, number, number], y: number): [number, number] | null { const all: number[] = [], B = this.boxes; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const g = B.hit(r[0] + 0.12 + ((r[2] - r[0] - 0.24) * i) / 8, y + 2.05, r[1] + 0.12 + ((r[3] - r[1] - 0.24) * j) / 8, 1e-5, 1, 1e-5, 8, false, false, 0); if (g >= 0 && B.kind[g] === SOLID) all.push(2.05 + B.t); } if (all.length < 20) return null; all.sort((a, b) => a - b); return [all[2], all[all.length - 3]]; }
  /** how much light there is in part of the house, at the heights people sit and stand: red, green and blue, one place with another */
  light3(r: [number, number, number, number], y: number, sh = this.sh): [number, number, number] | null { const c = [0, 0, 0]; let n = 0; for (let p = 0; p < this.inner; p++) { const x = this.at[p * 3], h = this.at[p * 3 + 1] - y, z = this.at[p * 3 + 2]; if (!this.valid[p] || x < r[0] || x > r[2] || z < r[1] || z > r[3] || h < 0.3 || h > 2.1) continue; n++; for (let a = 0; a < 3; a++) c[a] += sh[p * 12 + a * 4]; } return n ? [c[0] / n, c[1] / n, c[2] / n] : null; }
  /** the sky along each ray, already through a pane or not (glass is not in the way of light, so its loss is taken off indoors) */
  private skyway(L: Lights) { return this.dirs.map((D) => { const n = D.length / 3, o = new Float32Array(n * 3); for (let r = 0; r < n; r++) this.sky(L, D[r * 3], D[r * 3 + 1], D[r * 3 + 2], o, r * 3); return o; }); }
  /** open sky as it lands on a surface beyond the lattice, under trees more often than not */
  private beyond(o: Float32Array) { const far = [0, 0, 0], D = this.dirs[1], n = D.length / 3; for (let r = 0; r < n; r++) { const u = Math.max(0, D[r * 3 + 1]); for (let a = 0; a < 3; a++) far[a] += (o[r * 3 + a] * u * 4 * Math.PI) / n; } for (let a = 0; a < 3; a++) far[a] *= 0.45; return far; }
  sky(L: Lights, x: number, y: number, z: number, out: Float32Array, o: number) {
    const u = (Math.atan2(z, x) / (2 * Math.PI) + 1) % 1, v = 0.5 - Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI, i = Math.min(L.skyW - 1, Math.floor(u * L.skyW)), j = Math.min(L.skyH - 1, Math.floor(v * L.skyH)), k = (j * L.skyW + i) * 3;
    out[o] = L.sky[k]; out[o + 1] = L.sky[k + 1]; out[o + 2] = L.sky[k + 2];
  }

  /** the light as the 3D view reads it: one block of half-precision numbers, red then green then blue along its depth, rooms first */
  pack(sh = this.sh): Uint16Array {
    const { inner, outer, tex } = this.plan, out = new Uint16Array(tex.w * tex.h * tex.d * 4); let base = 0, slab = 0;
    for (const L of [inner, outer]) {
      const [nx, ny, nz] = L.n;
      for (let a = 0; a < 3; a++) for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const p = (base + z * ny * nx + y * nx + x) * 12 + a * 4, o = ((slab + a * nz + z) * tex.h * tex.w + y * tex.w + x) * 4; for (let c = 0; c < 4; c++) out[o + c] = half(sh[p + c]); }
      base += nx * ny * nz; slab += 3 * nz;
    }
    return out;
  }
  /** the map as the 3D view reads it, two squares side by side: how far a room reaches; then the levels under and over, and whether it is a room */
  packMap(): Float32Array {
    const { w, h } = this.plan.map, D = this.deep;
    if (D > 1) {
      // squares one below another: first the spaces, two to a square of the picture (floor, ceiling, floor, ceiling; 5000 on a ceiling says it is no
      // room), then how far each may read
      const out = new Float32Array(w * h * D * 1.5 * 4);
      for (let k = 0; k < w * h; k++) for (let g = 0; g < D; g++) {
        const q = k * D + g, a = ((g >> 1) * w * h + k) * 4 + (g & 1) * 2, b = ((D / 2 + g) * w * h + k) * 4; out[a] = Math.max(-1e3, this.low[q]); out[a + 1] = Math.min(1e3, this.high[q]) + (this.room[q] ? 0 : 5000);
        for (let c = 0; c < 4; c++) out[b + c] = this.reach[q * 4 + c];
      }
      return out;
    }
    const out = new Float32Array(w * 2 * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, a = (j * w * 2 + i) * 4, b = a + w * 4; for (let c = 0; c < 4; c++) out[a + c] = this.reach[k * 4 + c]; out[b] = Math.max(-1e3, this.low[k]); out[b + 1] = Math.min(1e3, this.high[k]); out[b + 2] = this.room[k]; out[b + 3] = 1; }
    return out;
  }
}

/** adds to `out` what lands on a surface facing (x, y, z), from what a point holds */
export function land(sh: Float32Array, o: number, x: number, y: number, z: number, out: number[]) {
  for (let a = 0; a < 3; a++, o += 4) {
    const r0 = sh[o]; if (r0 <= 1e-7) continue;
    const bx = sh[o + 1], by = sh[o + 2], bz = sh[o + 3], l = Math.sqrt(bx * bx + by * by + bz * bz), f = Math.min(0.999, l / r0), q = l > 1e-9 ? 0.5 + (0.5 * (bx * x + by * y + bz * z)) / l : 0.5, p = 1 + 2 * f, k = (1 - f) / (1 + f);
    out[a] += Math.PI * r0 * (k + (1 - k) * (p + 1) * Math.pow(Math.max(0, q), p));
  }
}

const fv = new Float32Array(1), iv = new Uint32Array(fv.buffer);
export function half(v: number): number {
  fv[0] = v; const x = iv[0], s = (x >>> 16) & 0x8000, m = x & 0x7fffff; let e = ((x >>> 23) & 0xff) - 112;
  if (e <= 0) { if (e < -10) return s; return s | (((m | 0x800000) >> (1 - e)) + 0x1000) >> 13; }
  if (e >= 31) return s | 0x7bff;
  const r = (e << 10) + ((m + 0x1000) >> 13); return s | (r > 0x7bff ? 0x7bff : r);
}

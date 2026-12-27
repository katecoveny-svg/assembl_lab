// Light traced for real, for any building: rays are followed from a lattice of points through the rooms and round the outside,
// to the sky, the sun and the lamps, and on from surface to surface. No library: it runs in a worker, and in Node for its tests.
//
// What it keeps at each point is how much light arrives, its colour, and which way it comes from. The 3D view reads that back
// at every pixel (gi.ts) in place of an even glow from all round.

/** what light can meet: triangles, their own colour (linear, 0 to 255), and what they are made of */
export interface Soup { pos: Float32Array; rgb: Uint8Array; kind: Uint8Array; tris: number }
/** solid; leaves, which let some light past; glass, which light passes and rooms end at */
export const SOLID = 0, LEAF = 1, GLASS = 2;
export interface Lattice { min: [number, number, number]; step: [number, number, number]; n: [number, number, number] }
/** a floor to stand on: a rectangle in plan and its level */
export interface FloorRect { x0: number; x1: number; z0: number; z1: number; y: number }
export interface Plan { inner: Lattice; outer: Lattice; map: { x0: number; z0: number; cell: number; w: number; h: number }; tex: { w: number; h: number; d: number } }
export interface Lamp { p: [number, number, number]; i: number }
export interface Lights {
  /** towards the sun, and what it lands on a surface square to it */
  sun: [number, number, number]; sunE: [number, number, number];
  /** the sky all round, longitude across and latitude down, y up: `sky[(row * w + column) * 3]` */
  sky: Float32Array; skyW: number; skyH: number;
  lamps: Lamp[]; lampColour: [number, number, number];
  bounces?: number;
}

const PASS = 0.45;   // how much of a crown of leaves is gap
const CLEAR = 0.86;  // what a pane lets through

// --- the tree of boxes that finds what a ray meets --------------------------------------------------------------------
export class Boxes {
  /** six numbers a box; and for each, where its triangles start or its first child is, and how many triangles (0: it has children) */
  box: Float32Array; link: Int32Array; order: Uint32Array; e: Float32Array; nrm: Float32Array; kind: Uint8Array;
  t = 0;
  private stack = new Int32Array(96);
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
const OPEN = 1e4;
/** the most a coordinate may be and the least, among points along one line, so that nothing reads through a wall */
const first = (v: number, min: number, step: number) => Math.ceil((v - min) / step - 0.5 - 1e-3), last = (v: number, min: number, step: number) => Math.floor((v - min) / step - 0.5 + 1e-3);

export class Tracer {
  boxes: Boxes; plan!: Plan;
  /** for each square of the map: the room's reach along x and z, counted in points of the inner lattice; whether it is a room */
  reach!: Uint8Array; room!: Uint8Array; low!: Float32Array; high!: Float32Array;
  at!: Float32Array; valid!: Uint8Array; rays: number[] = [0, 0]; dirs: Float32Array[] = [];
  private inner = 0; count = 0;
  private hitK!: Int32Array; private near!: Int32Array; private flip!: Uint8Array; private hitP!: Float32Array; private from!: Int32Array;
  /** eight numbers short of twenty: how much light, and which way, for red, green and blue: [r, rx, ry, rz, g, …] */
  sh!: Float32Array;
  readonly soup: Soup; readonly floors: FloorRect[];
  constructor(soup: Soup, floors: FloorRect[], house: { min: [number, number, number]; max: [number, number, number] }, opt: { inner?: number; outer?: number; margin?: number; raysIn?: number; raysOut?: number; most?: number } = {}) {
    this.soup = soup; this.floors = floors;
    this.boxes = new Boxes(soup);
    this.layout(house, opt.inner ?? 0.8, opt.outer ?? 1.6, opt.margin ?? 5, opt.most ?? 5200);
    this.rays = [opt.raysIn ?? 384, opt.raysOut ?? 192];
    this.dirs = this.rays.map((n) => { const d = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653; d[i * 3] = Math.cos(a) * r; d[i * 3 + 1] = y; d[i * 3 + 2] = Math.sin(a) * r; } return d; });
    this.cast();
  }
  private floorAt(x: number, z: number): FloorRect | null { for (const f of this.floors) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) return f; return null; }

  private layout(house: { min: [number, number, number]; max: [number, number, number] }, si: number, so: number, margin: number, most: number) {
    const B = this.boxes, F = this.floors, x0 = Math.min(...F.map((f) => f.x0)), x1 = Math.max(...F.map((f) => f.x1)), z0 = Math.min(...F.map((f) => f.z0)), z1 = Math.max(...F.map((f) => f.z1)), y0 = Math.min(...F.map((f) => f.y));
    const oMin = [house.min[0] - margin, house.min[1] - 0.4, house.min[2] - margin], oMax = [house.max[0] + margin, house.max[1] + 2.2, house.max[2] + margin];
    const cell = Math.max(0.15, Math.max(oMax[0] - oMin[0], oMax[2] - oMin[2]) / 250), w = Math.ceil((oMax[0] - oMin[0]) / cell), h = Math.ceil((oMax[2] - oMin[2]) / cell), map = { x0: oMin[0], z0: oMin[2], cell, w, h };
    this.room = new Uint8Array(w * h); this.low = new Float32Array(w * h).fill(-OPEN); this.high = new Float32Array(w * h).fill(OPEN);
    // a room is where there is something overhead and, looking round, walls or glass nearly every way
    let top = y0 + 2.4;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = map.x0 + (i + 0.5) * cell, z = map.z0 + (j + 0.5) * cell, f = this.floorAt(x, z), k = j * w + i, eye = (f ? f.y : y0) + 1.9;
      const up = B.hit(x, eye, z, 1e-5, 1, 1e-5, 9, false, true, 0); let hi = up >= 0 && B.kind[up] !== LEAF ? eye + B.t : OPEN;
      const dn = B.hit(x, eye, z, 1e-5, -1, 1e-5, 9, false, true, 0); let lo = dn >= 0 && B.kind[dn] !== LEAF ? eye - B.t : -OPEN;
      if (f && hi < OPEN) {
        let shut = 0;
        for (let a = 0; a < 16; a++) { const q = (a + 0.31) * (Math.PI / 8), g = B.hit(x, eye, z, Math.cos(q), 0.002, Math.sin(q), 24, false, true, 0); if (g >= 0 && B.kind[g] !== LEAF && this.floorAt(x + Math.cos(q) * Math.max(0, B.t - 0.4), z + Math.sin(q) * Math.max(0, B.t - 0.4))) shut++; }
        if (shut >= 12) {
          // a room goes from its floor to the top of its roof: a sofa is not the floor and a lampshade is not the ceiling
          this.room[k] = 1; lo = f.y; let y = eye + 9; for (let n = 0; n < 6; n++) { const g = B.hit(x, y, z, 1e-5, -1, 1e-5, 30, false, true, 0); if (g < 0) break; y -= B.t; if (B.kind[g] !== LEAF) { hi = y - 0.01; break; } y -= 0.01; }
          top = Math.max(top, Math.min(hi, f.y + 6));
        }
      }
      this.high[k] = hi;
      // a deck stands between what is over it and what is under it; the ground does not
      if (this.room[k]) this.low[k] = lo;
      else if (lo > -OPEN) { const under = B.hit(x, lo - 0.45, z, 1e-5, -1, 1e-5, 30, false, true, 0); this.low[k] = under >= 0 && B.t > 0.35 ? lo : -OPEN; }
    }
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

  /** every ray from every point, once: what it meets does not change with the hour */
  private cast() {
    const B = this.boxes, N = this.count, [ri, ro] = this.rays, total = this.inner * ri + (N - this.inner) * ro;
    this.hitK = new Int32Array(total).fill(-1); this.near = new Int32Array(total).fill(-1); this.flip = new Uint8Array(total); this.hitP = new Float32Array(total * 3); this.from = new Int32Array(N + 1);
    let o = 0;
    for (let p = 0; p < N; p++) {
      this.from[p] = o; const n = p < this.inner ? ri : ro, D = this.dirs[p < this.inner ? 0 : 1];
      if (!this.valid[p]) { o += n; continue; }
      const x = this.at[p * 3], y = this.at[p * 3 + 1], z = this.at[p * 3 + 2]; let back = 0;
      for (let r = 0; r < n; r++) {
        const dx = D[r * 3], dy = D[r * 3 + 1], dz = D[r * 3 + 2], k = B.hit(x, y, z, dx, dy, dz, 400, false, false, r), q = o + r;
        if (k < 0) continue;
        const t = B.t, s = B.nrm[k * 3] * dx + B.nrm[k * 3 + 1] * dy + B.nrm[k * 3 + 2] * dz;
        if (s > 0 && B.kind[k] === SOLID) back++;
        this.hitK[q] = k; this.flip[q] = s > 0 ? 1 : 0;
        const g = s > 0 ? -1 : 1, hx = x + dx * t, hy = y + dy * t, hz = z + dz * t;
        this.hitP[q * 3] = hx + B.nrm[k * 3] * g * 0.02; this.hitP[q * 3 + 1] = hy + B.nrm[k * 3 + 1] * g * 0.02; this.hitP[q * 3 + 2] = hz + B.nrm[k * 3 + 2] * g * 0.02;
        this.near[q] = this.pointFor(hx + B.nrm[k * 3] * g * 0.15, hy + B.nrm[k * 3 + 1] * g * 0.15, hz + B.nrm[k * 3 + 2] * g * 0.15);
      }
      if (back > n * 0.3) this.valid[p] = 0;   // inside something
      o += n;
    }
    this.from[N] = o;
    this.fillFrom();
  }
  /** points that stand in something solid borrow from the nearest that do not, on their own side */
  private lend!: Int32Array;
  private fillFrom() {
    const { inner, outer } = this.plan; this.lend = new Int32Array(this.count); let base = 0;
    for (const L of [inner, outer]) {
      const [nx, ny, nz] = L.n;
      for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const p = base + z * ny * nx + y * nx + x; this.lend[p] = p; if (this.valid[p]) continue;
        let best = 1e9;
        for (let c = Math.max(0, z - 3); c <= Math.min(nz - 1, z + 3); c++) for (let b = Math.max(0, y - 2); b <= Math.min(ny - 1, y + 2); b++) for (let a = Math.max(0, x - 3); a <= Math.min(nx - 1, x + 3); a++) {
          const q = base + c * ny * nx + b * nx + a; if (!this.valid[q]) continue; const d = ((a - x) * L.step[0]) ** 2 + ((b - y) * L.step[1]) ** 2 * 1.5 + ((c - z) * L.step[2]) ** 2; if (d < best) { best = d; this.lend[p] = q; }
        }
      }
      base += nx * ny * nz;
    }
  }
  /** the one point that stands for a place: the nearest on the same side of the walls, or -1 beyond both lattices */
  pointFor(x: number, y: number, z: number): number {
    const { inner, outer, map } = this.plan, i = Math.floor((x - map.x0) / map.cell), j = Math.floor((z - map.z0) / map.cell);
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
  light(L: Lights, each?: (bounce: number) => void) {
    const B = this.boxes, N = this.count, total = this.from[N], rgb = this.soup.rgb, near = this.near, hitK = this.hitK, hitP = this.hitP, flip = this.flip, [sx, sy, sz] = L.sun, sunOn = L.sunE[0] + L.sunE[1] + L.sunE[2] > 1e-6 && sy > 0;
    // what lands on each place straight from the sun and the lamps
    const direct = new Float32Array(total * 3), LR = L.lampColour, lamps = L.lamps.filter((l) => l.i > 0);
    for (let q = 0; q < total; q++) {
      const k = hitK[q]; if (k < 0) continue;
      const g = flip[q] ? -1 : 1, nx = B.nrm[k * 3] * g, ny = B.nrm[k * 3 + 1] * g, nz = B.nrm[k * 3 + 2] * g, px = hitP[q * 3], py = hitP[q * 3 + 1], pz = hitP[q * 3 + 2];
      let r = 0, gr = 0, b = 0;
      if (sunOn) {
        // a leaf is lit whichever side the sun is on
        const c0 = nx * sx + ny * sy + nz * sz, c = B.kind[k] === LEAF ? Math.abs(c0) * 0.75 : c0;
        if (c > 0 && B.hit(px, py, pz, sx, sy, sz, 400, true, false, q % 61) < 0) { r = L.sunE[0] * c; gr = L.sunE[1] * c; b = L.sunE[2] * c; }
      }
      for (const l of lamps) {
        const dx = l.p[0] - px, dy = l.p[1] - py, dz = l.p[2] - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 40) continue;
        const d = Math.sqrt(d2), c = (nx * dx + ny * dy + nz * dz) / d; if (c <= 0) continue;
        const e = (l.i * c) / Math.max(0.09, d2); if (e < 0.006) continue;
        if (B.hit(px, py, pz, dx / d, dy / d, dz / d, d - 0.3, true, false, 0) >= 0) continue;
        r += e * LR[0]; gr += e * LR[1]; b += e * LR[2];
      }
      direct[q * 3] = r; direct[q * 3 + 1] = gr; direct[q * 3 + 2] = b;
    }
    // the sky along each ray, already through a pane or not (glass is not in the way of light, so its loss is taken off indoors)
    const skyOf = this.dirs.map((D) => { const n = D.length / 3, o = new Float32Array(n * 3); for (let r = 0; r < n; r++) this.sky(L, D[r * 3], D[r * 3 + 1], D[r * 3 + 2], o, r * 3); return o; });
    // open sky as it lands on a surface beyond the lattice, under trees more often than not
    const far = [0, 0, 0]; { const o = skyOf[1], D = this.dirs[1], n = D.length / 3; for (let r = 0; r < n; r++) { const u = Math.max(0, D[r * 3 + 1]); for (let a = 0; a < 3; a++) far[a] += (o[r * 3 + a] * u * 4 * Math.PI) / n; } for (let a = 0; a < 3; a++) far[a] *= 0.45; }
    // the lamps as each point sees them
    const own = new Float32Array(N * 12);
    for (let p = 0; p < N; p++) { if (!this.valid[p]) continue; for (const l of lamps) {
      const x = this.at[p * 3], y = this.at[p * 3 + 1], z = this.at[p * 3 + 2], dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 100) continue;
      const d = Math.sqrt(d2) || 1e-3; if (d > 0.35 && B.hit(x, y, z, dx / d, dy / d, dz / d, d - 0.3, true, false, 0) >= 0) continue;
      const f = l.i / Math.max(0.2, d2) / (4 * Math.PI); for (let a = 0; a < 3; a++) { const e = f * LR[a], o = p * 12 + a * 4; own[o] += e; own[o + 1] += (e * dx) / d; own[o + 2] += (e * dy) / d; own[o + 3] += (e * dz) / d; }
    } }
    let was = new Float32Array(N * 12), now = new Float32Array(N * 12); const times = L.bounces ?? 4, e3 = [0, 0, 0];
    for (let bounce = 0; bounce <= times; bounce++) {
      for (let p = 0; p < N; p++) {
        if (!this.valid[p]) continue;
        const c = p < this.inner ? 0 : 1, D = this.dirs[c], S = skyOf[c], n = D.length / 3, o = this.from[p], pane = c ? 1 : CLEAR; let r0 = 0, r1 = 0, r2 = 0, r3 = 0, g0 = 0, g1 = 0, g2 = 0, g3 = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0;
        for (let r = 0; r < n; r++) {
          const q = o + r, k = hitK[q], dx = D[r * 3], dy = D[r * 3 + 1], dz = D[r * 3 + 2]; let R: number, G: number, Bl: number;
          if (k < 0) { R = S[r * 3] * pane; G = S[r * 3 + 1] * pane; Bl = S[r * 3 + 2] * pane; }
          else {
            const m = near[q], i = B.order[k] * 3; e3[0] = direct[q * 3]; e3[1] = direct[q * 3 + 1]; e3[2] = direct[q * 3 + 2];
            if (m < 0) { if (bounce) { e3[0] += far[0]; e3[1] += far[1]; e3[2] += far[2]; } } else if (bounce) { const g = flip[q] ? -1 : 1; land(was, m * 12, B.nrm[k * 3] * g, B.nrm[k * 3 + 1] * g, B.nrm[k * 3 + 2] * g, e3); }
            const f = 1 / (255 * Math.PI); R = e3[0] * rgb[i] * f; G = e3[1] * rgb[i + 1] * f; Bl = e3[2] * rgb[i + 2] * f;
          }
          r0 += R; r1 += R * dx; r2 += R * dy; r3 += R * dz; g0 += G; g1 += G * dx; g2 += G * dy; g3 += G * dz; b0 += Bl; b1 += Bl * dx; b2 += Bl * dy; b3 += Bl * dz;
        }
        const u = p * 12, f = 1 / n;
        now[u] = r0 * f + own[u]; now[u + 1] = r1 * f + own[u + 1]; now[u + 2] = r2 * f + own[u + 2]; now[u + 3] = r3 * f + own[u + 3];
        now[u + 4] = g0 * f + own[u + 4]; now[u + 5] = g1 * f + own[u + 5]; now[u + 6] = g2 * f + own[u + 6]; now[u + 7] = g3 * f + own[u + 7];
        now[u + 8] = b0 * f + own[u + 8]; now[u + 9] = b1 * f + own[u + 9]; now[u + 10] = b2 * f + own[u + 10]; now[u + 11] = b3 * f + own[u + 11];
      }
      for (let p = 0; p < N; p++) if (!this.valid[p] && this.lend[p] !== p) now.copyWithin(p * 12, this.lend[p] * 12, this.lend[p] * 12 + 12);
      const q = was; was = now; now = q; this.sh = was; each?.(bounce);
    }
    return this.sh;
  }
  private sky(L: Lights, x: number, y: number, z: number, out: Float32Array, o: number) {
    const u = (Math.atan2(z, x) / (2 * Math.PI) + 1) % 1, v = 0.5 - Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI, i = Math.min(L.skyW - 1, Math.floor(u * L.skyW)), j = Math.min(L.skyH - 1, Math.floor(v * L.skyH)), k = (j * L.skyW + i) * 3;
    out[o] = L.sky[k]; out[o + 1] = L.sky[k + 1]; out[o + 2] = L.sky[k + 2];
  }

  /** the light as the 3D view reads it: one block of half-precision numbers, red then green then blue along its depth, rooms first */
  pack(): Uint16Array {
    const { inner, outer, tex } = this.plan, out = new Uint16Array(tex.w * tex.h * tex.d * 4); let base = 0, slab = 0;
    for (const L of [inner, outer]) {
      const [nx, ny, nz] = L.n;
      for (let a = 0; a < 3; a++) for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const p = (base + z * ny * nx + y * nx + x) * 12 + a * 4, o = ((slab + a * nz + z) * tex.h * tex.w + y * tex.w + x) * 4; for (let c = 0; c < 4; c++) out[o + c] = half(this.sh[p + c]); }
      base += nx * ny * nz; slab += 3 * nz;
    }
    return out;
  }
  /** the map as the 3D view reads it, two squares side by side: how far a room reaches; then the levels under and over, and whether it is a room */
  packMap(): Float32Array {
    const { w, h } = this.plan.map, out = new Float32Array(w * 2 * h * 4);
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

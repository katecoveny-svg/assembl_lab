// Walking through an opened model (IFC or GLB) at eye height: walls and glazing stop you, door openings let you through, and
// floors, stairs and ramps carry you up and down, all read from the model's own triangles.
//
// Pure module: no three.js, no browser. It takes triangles as flat arrays in world space (x, y up, z) with a kind per triangle:
//   0 solid   a surface that can stop a body (glazing, frames): only its upright faces are used;
//   1 floor   a surface a body can stand on (slabs, treads, ramps): only its up-facing faces are used;
//   2 both    walls, slabs and most building parts: each face is read by which way it points.
// Doors, furniture, roofs and planting are left out by the caller, so a door leaf never blocks its own opening.
//
// The result is a Nav (walkNav.ts) with a spatial index, so a step costs the same on a large model as on a small one.

import type { Barrier, Nav } from './walkNav.ts';
import type { Pt } from './freeformGeom.ts';

export interface TriSoup { pos: Float32Array | number[]; kind: ArrayLike<number> }   // pos: 9 numbers per triangle; kind: 0 solid, 1 floor, 2 both

const CELL = 1.0, FLOOR_CELL = 0.2, MAX_FLOOR_CELLS = 600_000;

/** build the navigation for a model; `maxSolidDy` ignores a vertical-ish face shorter than this (mouldings, steps' risers) */
export function navFromTriangles(t: TriSoup): Nav {
  const P = t.pos, n = Math.floor(P.length / 9);
  const solids = new Map<string, Barrier>();
  const floors = new Map<string, number[]>();
  let floorCells = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 9, ax = P[o], ay = P[o + 1], az = P[o + 2], bx = P[o + 3], by = P[o + 4], bz = P[o + 5], cx = P[o + 6], cy = P[o + 7], cz = P[o + 8];
    // the face normal
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz); if (nl < 1e-9) continue;
    nx /= nl; ny /= nl; nz /= nl;
    const kd = t.kind[i];
    if (kd !== 1 && Math.abs(ny) <= 0.45) {                               // upright (not leaning or flat): a wall
      // the horizontal run of the face: the farthest pair of its corners in plan
      const xs = [ax, bx, cx], zs = [az, bz, cz], ys = [ay, by, cy];
      let best = -1, i0 = 0, i1 = 1;
      for (const [p, q] of [[0, 1], [1, 2], [0, 2]] as const) { const d = Math.hypot(xs[p] - xs[q], zs[p] - zs[q]); if (d > best) { best = d; i0 = p; i1 = q; } }
      if (best < 0.03) continue;
      const y0 = Math.min(...ys), y1 = Math.max(...ys);
      // one barrier per run (rounded to 5 cm), its height range the union of the triangles that share it
      const r = (v: number) => Math.round(v * 20), ka = `${r(xs[i0])},${r(zs[i0])}`, kb = `${r(xs[i1])},${r(zs[i1])}`;
      const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`, e = solids.get(key);
      if (e) { e.y0 = Math.min(e.y0, y0); e.y1 = Math.max(e.y1, y1); }
      else solids.set(key, { a: [xs[i0], zs[i0]], b: [xs[i1], zs[i1]], half: 0.04, y0, y1, what: 'model' });
    } else if (kd !== 0 && ny >= 0.6) {                                    // only what faces up can be stood on
      // sample the triangle on a 20 cm grid, and always its middle, so a tread narrower than a cell still counts
      const minx = Math.min(ax, bx, cx), maxx = Math.max(ax, bx, cx), minz = Math.min(az, bz, cz), maxz = Math.max(az, bz, cz);
      const gx0 = Math.floor(minx / FLOOR_CELL), gx1 = Math.floor(maxx / FLOOR_CELL), gz0 = Math.floor(minz / FLOOR_CELL), gz1 = Math.floor(maxz / FLOOR_CELL);
      if ((gx1 - gx0 + 1) * (gz1 - gz0 + 1) > 40_000) continue;           // a site-sized slab: the ground reads through `support` instead
      const plane = (x: number, z: number) => ay - (nx * (x - ax) + nz * (z - az)) / ny;
      const put = (gx: number, gz: number, y: number) => {
        const k = `${gx},${gz}`; let l = floors.get(k);
        if (!l) { if (floorCells > MAX_FLOOR_CELLS) return; floors.set(k, (l = [])); floorCells++; }
        if (!l.some((h) => Math.abs(h - y) < 0.03)) l.push(y);
      };
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      let any = false;
      if (Math.abs(d) > 1e-9) {
        for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
          const x = (gx + 0.5) * FLOOR_CELL, z = (gz + 0.5) * FLOOR_CELL;
          const w1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w3 = 1 - w1 - w2;
          if (w1 >= -1e-6 && w2 >= -1e-6 && w3 >= -1e-6) { put(gx, gz, plane(x, z)); any = true; }
        }
      }
      if (!any) { const mx = (ax + bx + cx) / 3, mz = (az + bz + cz) / 3; put(Math.floor(mx / FLOOR_CELL), Math.floor(mz / FLOOR_CELL), (ay + by + cy) / 3); }
    }
  }
  const barriers = [...solids.values()];
  // a spatial hash of the barriers, a cell is 1 m; a barrier is listed in every cell it passes through
  const hash = new Map<string, Barrier[]>();
  for (const b of barriers) {
    const len = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]), steps = Math.max(1, Math.ceil(len / (CELL * 0.5))), seen = new Set<string>();
    for (let s = 0; s <= steps; s++) {
      const x = b.a[0] + ((b.b[0] - b.a[0]) * s) / steps, z = b.a[1] + ((b.b[1] - b.a[1]) * s) / steps, cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      const k = `${cx},${cz}`; if (seen.has(k)) continue; seen.add(k);
      let l = hash.get(k); if (!l) hash.set(k, (l = [])); l.push(b);
    }
  }
  const near = (x: number, z: number) => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), out: Barrier[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = hash.get(`${cx + i},${cz + j}`); if (l) for (const b of l) out.push(b); }
    return out;
  };
  const heights = (x: number, z: number) => floors.get(`${Math.floor(x / FLOOR_CELL)},${Math.floor(z / FLOOR_CELL)}`) ?? [];
  return { barriers, floors: [], ramps: [], near, heights };
}

/** a point a person could start from: just outside the model on the side that faces `front` (unit, in plan), looking in */
export function startOutside(min: Pt, max: Pt, front: Pt, ground: (x: number, z: number) => number | null, gap = 2.2) {
  const cx = (min[0] + max[0]) / 2, cz = (min[1] + max[1]) / 2, hx = (max[0] - min[0]) / 2, hz = (max[1] - min[1]) / 2;
  const reach = Math.abs(front[0]) * hx + Math.abs(front[1]) * hz + gap, at: Pt = [cx + front[0] * reach, cz + front[1] * reach];
  return { at, y: ground(at[0], at[1]) ?? 0, look: [cx, cz] as Pt };
}

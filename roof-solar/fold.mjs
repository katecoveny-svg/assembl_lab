// roof-solar · a roof drawn as the flat faces it is made of, meeting in straight ridges, hips and valleys. Plain arithmetic, drawing only:
// the sums never see any of it. The faces are the planes found in LINZ's 1 m LiDAR (roof.mjs, look.mjs); this file decides which face
// each part of the outline belongs to, and cuts neighbouring faces along the line where they really cross.
import { inRings, planeZ, fitPlane, heightAt } from "./roof.mjs";
import { nearestOnRings, ringsBox, roofSurface } from "./look.mjs";

const steep = (p) => Math.hypot(p.a, p.b);
const angle = (p, q) => Math.acos(Math.min(1, (p.a * q.a + p.b * q.b + 1) / (Math.hypot(p.a, p.b, 1) * Math.hypot(q.a, q.b, 1))));

/** planes that are one face found twice become one: the larger keeps its own fit, so panels still sit on it */
function faces(planes, N) {
  const list = planes.filter((p) => p.cells.length >= 5 && steep(p) < 2.4).map((p) => ({ a: p.a, b: p.b, c: p.c, e0: p.e0, n0: p.n0, cells: p.cells.slice() })).sort((a, b) => b.cells.length - a.cells.length), out = [];
  for (const p of list) {
    const has = new Set(p.cells), same = out.find((q) => {
      if (angle(p, q) > 0.14) return false; const [e, n] = p.mid ?? [0, 0]; void e; void n;
      let touch = false; for (const k of q.cells) { for (const d of [1, -1, N, -N, N + 1, N - 1, 1 - N, -1 - N, 2, -2, 2 * N, -2 * N]) if (has.has(k + d)) { touch = true; break; } if (touch) break; }
      return touch && Math.abs(planeZ(p, p.e0, p.n0) - planeZ(q, p.e0, p.n0)) < 0.35;
    });
    if (same) same.cells.push(...p.cells); else out.push(p);
  }
  return out;
}

/**
 * @param o { gs: metres between points, base: the foot of the walls, cap: the highest the roof may go }
 * @returns {{ tris: {p:number[][], face:object|null}[], at(e,n): {z, face}, faces }}  p: three [east, north, height]
 */
export function foldRoof(dsm, rings, rf, { gs, base, cap }) {
  const g = rf.grid, N = g.n, box = ringsBox(rings), sm = roofSurface(dsm, rings), F = faces(rf.planes, N), cellE = (k) => g.originE + (k % N), cellN = (k) => g.originN - Math.floor(k / N);
  if (!F.length) { // nothing flat was found: one plane through what was measured
    const pts = []; for (let k = 0; k < N * N; k++) { const e = cellE(k), n = cellN(k); if (inRings(e, n, rings)) { const z = heightAt(sm, e, n); if (z === z) pts.push([e, n, z]); } }
    pts.sort((a, b) => a[2] - b[2]); const mid = pts.slice(Math.floor(pts.length * 0.3), Math.ceil(pts.length * 0.95));
    const p = mid.length > 5 ? fitPlane(mid, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2) : null, z = mid.length ? mid[mid.length >> 1][2] : base + 3;
    F.push(p && steep(p) < 1 ? { ...p, cells: [] } : { a: 0, b: 0, c: z, e0: box[0], n0: box[1], cells: [] });
  }
  const own = new Int16Array(N * N).fill(-1); F.forEach((p, i) => { for (const k of p.cells) own[k] = i; });
  // which faces have a measured cell near each cell, and how near
  const REACH = 5, near = new Array(N * N);
  const nearby = (k) => { if (near[k]) return near[k]; const m = new Map(), i = k % N, j = (k / N) | 0; for (let dj = -REACH; dj <= REACH; dj++) for (let di = -REACH; di <= REACH; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const f = own[jj * N + ii]; if (f < 0) continue; const d = Math.hypot(di, dj); if (!(m.get(f) <= d)) m.set(f, d); } return (near[k] = [...m]); };
  const nx = Math.ceil((box[2] - box[0]) / gs) + 4, ny = Math.ceil((box[3] - box[1]) / gs) + 4, T = nx * ny, E = new Float64Array(T), Nn = new Float64Array(T), deep = new Float32Array(T), lab = new Int16Array(T).fill(-1), costs = new Array(T);
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    const k = iy * nx + ix, e = box[0] + (ix - 1) * gs, n = box[1] + (iy - 1) * gs, q = nearestOnRings(e, n, rings), inside = inRings(e, n, rings); if (!inside && q.d > gs * 1.5) continue;
    E[k] = e; Nn[k] = n; deep[k] = inside ? q.d : -q.d;
    // near the edge a laser cell is half roof and half ground, so the edge goes with the roof a little further in
    const pull = Math.max(0, 1.35 - deep[k]); let ie = e + q.inE * pull, im = n + q.inN * pull; if (pull && !inRings(ie, im, rings)) { ie = e; im = n; }
    const ci = Math.max(0, Math.min(N - 1, Math.round(ie - g.originE))), cj = Math.max(0, Math.min(N - 1, Math.round(g.originN - im))), seen = heightAt(sm, ie, im);
    let c = nearby(cj * N + ci); if (!c.length) c = F.map((p, i) => [i, 7 + Math.hypot(e - p.e0, n - p.n0) * 0.2]);
    const cost = c.map(([f, d]) => { const z = planeZ(F[f], ie, im), miss = seen === seen ? Math.min(1.6, Math.abs(z - seen)) : 0.5; return [f, miss + 0.13 * d + (F[f].cells.length < 10 ? 0.22 : 0) + (z > cap || z < base + 0.4 ? 3 : 0)]; }).sort((a, b) => a[1] - b[1]);
    costs[k] = cost; lab[k] = cost[0][0];
  }
  const around = [1, -1, nx, -nx, nx + 1, nx - 1, 1 - nx, -1 - nx], ok = (k, d) => k + d >= 0 && k + d < T && lab[k + d] >= 0 && Math.abs(((k + d) % nx) - (k % nx)) <= 1;
  // a point goes with its neighbours unless the measurements clearly say otherwise
  for (let pass = 0; pass < 7; pass++) for (let k = 0; k < T; k++) {
    if (lab[k] < 0 || costs[k].length < 2) continue; let best = lab[k], b = Infinity;
    for (const [f, c] of costs[k]) { let v = c; for (const d of around) if (ok(k, d) && lab[k + d] !== f) v += gs * 0.42; if (v < b) { b = v; best = f; } }
    lab[k] = best;
  }
  // a scrap of roof no bigger than a table top belongs to whatever lies round it
  const seenAt = new Uint8Array(T); for (let k0 = 0; k0 < T; k0++) {
    if (lab[k0] < 0 || seenAt[k0]) continue; const f = lab[k0], bit = [k0], beside = new Map(); seenAt[k0] = 1;
    for (let h = 0; h < bit.length; h++) for (const d of [1, -1, nx, -nx]) if (ok(bit[h], d)) { const q = bit[h] + d; if (lab[q] === f) { if (!seenAt[q]) { seenAt[q] = 1; bit.push(q); } } else beside.set(lab[q], (beside.get(lab[q]) || 0) + 1); }
    if (bit.length * gs * gs < 4 && beside.size) { const to = [...beside].sort((a, b) => b[1] - a[1])[0][0]; for (const k of bit) lab[k] = to; }
  }
  // two faces that meet: a ridge or hip where each is the lower on its own side, a valley where each is the higher
  const joins = new Map(), key = (a, b) => (a < b ? a * 1000 + b : b * 1000 + a);
  for (let round = 0; round < 2; round++) {
    joins.clear();
    for (let k = 0; k < T; k++) { if (lab[k] < 0) continue; for (const d of [1, nx]) if (ok(k, d) && lab[k + d] !== lab[k]) { const q = key(lab[k], lab[k + d]); let j = joins.get(q); if (!j) joins.set(q, (j = { a: Math.min(lab[k], lab[k + d]), b: Math.max(lab[k], lab[k + d]), at: [], gap: 0, vote: 0 })); j.at.push(k); j.gap += Math.abs(planeZ(F[j.a], E[k], Nn[k]) - planeZ(F[j.b], E[k], Nn[k])); } }
    for (const j of joins.values()) {
      const A = F[j.a], B = F[j.b], dx = A.a - B.a, dy = A.b - B.b, l = Math.hypot(dx, dy); j.gap /= j.at.length; j.meets = j.gap < 0.85 && l > 0.12; if (!j.meets) continue;
      const step = Math.round(1.3 / gs), ux = Math.round((dx / l) * step), uy = Math.round((dy / l) * step);
      for (const k of j.at) for (const s of [1, -1]) { const q = k + s * (uy * nx + ux); if (q < 0 || q >= T || Math.abs((q % nx) - (k % nx)) > step + 1) continue; if (lab[q] === (s > 0 ? j.b : j.a)) j.vote++; else if (lab[q] === (s > 0 ? j.a : j.b)) j.vote--; }
      j.low = j.vote >= 0; // the lower of the two is the one that shows
      const R = Math.round(2.2 / gs), mark = new Set(); for (const k of j.at) for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const q = k + v * nx + u; if (q >= 0 && q < T && Math.abs((q % nx) - (k % nx)) <= R && (lab[q] === j.a || lab[q] === j.b)) mark.add(q); }
      for (const q of mark) { const za = planeZ(A, E[q], Nn[q]), zb = planeZ(B, E[q], Nn[q]); lab[q] = za < zb === j.low ? j.a : j.b; }
    }
  }
  const meet = (a, b) => { const j = joins.get(key(a, b)); return j?.meets ? j : null; }, keep = (z) => Math.max(base + 0.4, Math.min(cap, z));
  const tris = [], add = (pts, f) => { for (let i = 1; i + 1 < pts.length; i++) tris.push({ p: [pts[0], pts[i], pts[i + 1]].map(([e, n]) => [e, n, keep(planeZ(F[f], e, n))]), face: F[f] }); };
  // the part of a flat piece where v is not below nothing; v is known at its corners and runs evenly between them
  const part = (pts, v) => { const out = []; for (let i = 0; i < pts.length; i++) { const q = (i + 1) % pts.length, u = v[i], w = v[q]; if (u >= 0) out.push(pts[i]); if (u >= 0 !== w >= 0) { const t = u / (u - w); out.push([pts[i][0] + (pts[q][0] - pts[i][0]) * t, pts[i][1] + (pts[q][1] - pts[i][1]) * t]); } } return out; };
  for (let iy = 0; iy < ny - 1; iy++) for (let ix = 0; ix < nx - 1; ix++) for (const t of [[0, 1, nx + 1], [0, nx + 1, nx]]) {
    const ks = t.map((d) => iy * nx + ix + d); if (ks.some((k) => lab[k] < 0) || ks.every((k) => deep[k] <= 0)) continue;
    const corners = ks.map((k) => [E[k], Nn[k]]), pts = ks.every((k) => deep[k] >= 0) ? corners : part(corners, ks.map((k) => deep[k])); if (pts.length < 3) continue;
    const L = [...new Set(ks.map((k) => lab[k]))]; if (L.length === 1) { add(pts, L[0]); continue; }
    const j = L.length === 2 && meet(L[0], L[1]);
    if (j) { // cut the piece along the line the two faces share
      const d = pts.map(([e, n]) => planeZ(F[j.b], e, n) - planeZ(F[j.a], e, n)), aLow = part(pts, d), bLow = part(pts, d.map((v) => -v));
      if (aLow.length > 2) add(aLow, j.low ? j.a : j.b); if (bLow.length > 2) add(bLow, j.low ? j.b : j.a);
    } else if (pts === corners) tris.push({ p: ks.map((k, i) => [pts[i][0], pts[i][1], keep(planeZ(F[lab[k]], E[k], Nn[k]))]), face: null }); // a step from one roof up to another
    else add(pts, L[0]);
  }
  /** the roof at any point of the outline, or just inside it */
  const at = (e, n) => {
    const ix = Math.max(0, Math.min(nx - 1, Math.round((e - box[0]) / gs) + 1)), iy = Math.max(0, Math.min(ny - 1, Math.round((n - box[1]) / gs) + 1)); let k = iy * nx + ix;
    if (lab[k] < 0) { let b = Infinity, w = -1; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const x = ix + u, y = iy + v; if (x < 0 || y < 0 || x >= nx || y >= ny || lab[y * nx + x] < 0) continue; const d = Math.hypot(E[y * nx + x] - e, Nn[y * nx + x] - n); if (d < b) { b = d; w = y * nx + x; } } k = w; if (k < 0) return { z: base + 3, face: null }; }
    let f = lab[k], z = planeZ(F[f], e, n); for (const d of around) if (ok(k, d) && lab[k + d] !== f) { const j = meet(f, lab[k + d]); if (j) { const y = planeZ(F[lab[k + d]], e, n); if (y < z === j.low) { z = y; f = lab[k + d]; } } }
    return { z: keep(z), face: F[f] };
  };
  return { tris, at, faces: F };
}

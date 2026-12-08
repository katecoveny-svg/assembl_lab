// Paint studios: lay out a bed the way a designer would, not by scatter. Each bed gets
//  - focal trees at fixed spots,
//  - drifts: the bed is split into organic patches (about 2 m across) and each patch is one species, tall ones
//    on the side away from the opening view, low ones at the front, no two neighbouring patches the same,
//  - a clean edge: a ribbon of one low species along the bed outline.
// Plants are added through the planting engine (so the plant list, the estimate, undo and rub out all work).
import { PLANT_MAP } from '../data/nzPlants.js';

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
function inside(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z + 1e-9) + a.x) c = !c;
  }
  return c;
}
function edgeDist(x, z, poly) {
  let d = 1e9;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], ux = b.x - a.x, uz = b.z - a.z, L = ux * ux + uz * uz;
    const t = L > 1e-9 ? Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / L)) : 0;
    d = Math.min(d, Math.hypot(x - a.x - ux * t, z - a.z - uz * t));
  }
  return d;
}

// plan: { focal: [[id, x, z], ...], back: [ids], mid: [ids], front: [ids], edge: id | null, edgeW, drift, fill }
// view: [x, z] of the opening camera (tall planting goes to the far side of each bed from it)
// footprint(id): the plant's real spread in metres (from its geometry), so masses knit together without gaps
export function designBed(engine, bed, plan, view, seed = 1, footprint = (id) => PLANT_MAP[id].radius) {
  const R = rng(seed * 7919 + 17), poly = bed.points;
  const rEff = (id) => Math.min(PLANT_MAP[id].radius, footprint(id));
  const placed = engine.plants.map((p) => ({ x: p.x, z: p.z, r: PLANT_MAP[p.speciesId].category === 'trees' ? 0.75 : rEff(p.speciesId) }));
  const free = (x, z, r, k = 0.98) => { for (const q of placed) { const m = (r + q.r) * k; if ((q.x - x) ** 2 + (q.z - z) ** 2 < m * m) return false; } return true; };
  const add = (id, x, z) => {
    engine._addPlant(id, x, z, bed.id);
    const s = PLANT_MAP[id], p = engine.plants[engine.plants.length - 1];
    // a planting at maturity: low plants fill out and knit together
    if (s.category !== 'trees' && s.matureHeight < 1.3) p.scale = 1.15 + R() * 0.3;
    placed.push({ x, z, r: s.category === 'trees' ? 0.75 : rEff(id) * p.scale });
  };
  for (const [id, x, z] of plan.focal || []) add(id, x, z);
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const p of poly) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  // depth in the bed along the line of sight: 0 at the edge nearest the view, 1 at the far edge behind it
  const depth = (x, z) => {
    let ux = view[0] - x, uz = view[1] - z; const L = Math.hypot(ux, uz) || 1; ux /= L; uz /= L;
    let a = 0, b = 0;
    while (a < 12 && inside(x + ux * (a + 0.15), z + uz * (a + 0.15), poly)) a += 0.15;
    while (b < 12 && inside(x - ux * (b + 0.15), z - uz * (b + 0.15), poly)) b += 0.15;
    return a / Math.max(0.3, a + b);
  };
  // drift centres: a jittered grid, thinned so patches stay about `drift` metres apart
  const D = plan.drift || 2.1, centres = [];
  for (let x = minX + D * 0.4; x < maxX; x += D * 0.62) for (let z = minZ + D * 0.4; z < maxZ; z += D * 0.62) {
    const cx = x + (R() - 0.5) * D * 0.5, cz = z + (R() - 0.5) * D * 0.5;
    if (!inside(cx, cz, poly) || centres.some((c) => Math.hypot(c.x - cx, c.z - cz) < D * 0.78)) continue;
    centres.push({ x: cx, z: cz, sp: null });
  }
  // species per drift: from the layer its depth asks for, avoiding the neighbours' species
  const layerOf = (t) => (t > 0.6 ? plan.back : t > 0.28 ? plan.mid : plan.front) || plan.mid || [];
  centres.sort((a, b) => depth(b.x, b.z) - depth(a.x, a.z));
  for (const c of centres) {
    const opts = layerOf(depth(c.x, c.z)); if (!opts.length) continue;
    const near = centres.filter((o) => o !== c && o.sp && Math.hypot(o.x - c.x, o.z - c.z) < D * 1.5).map((o) => o.sp);
    const fresh = opts.filter((id) => !near.includes(id));
    const pool = fresh.length ? fresh : opts;
    c.sp = pool[Math.floor(R() * pool.length)];
  }
  const driftAt = (x, z) => { let best = null, bd = 1e9; for (const c of centres) { if (!c.sp) continue; const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < bd) { bd = d; best = c; } } return best?.sp; };
  // the edge ribbon first, walked along the outline
  const edgeW = plan.edgeW ?? 0.42;
  if (plan.edge) {
    const s = PLANT_MAP[plan.edge], re = rEff(plan.edge), step = re * 1.75;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / step));
      // inward normal (bed outlines here run either way round: test which side is inside)
      let nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      if (!inside(mx + nx * 0.3, mz + nz * 0.3, poly)) { nx = -nx; nz = -nz; }
      // only the edges seen from the view (not the back edge against a fence)
      const vx = view[0] - mx, vz = view[1] - mz, vl = Math.hypot(vx, vz);
      if ((-nx * vx - nz * vz) / vl < -0.25) continue;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = a.x + (b.x - a.x) * t + nx * (re * 0.9 + 0.05) + (R() - 0.5) * 0.08, z = a.z + (b.z - a.z) * t + nz * (re * 0.9 + 0.05) + (R() - 0.5) * 0.08;
        if (inside(x, z, poly) && edgeDist(x, z, poly) > re * 0.5 && free(x, z, re, 0.9)) add(plan.edge, x, z);
      }
    }
  }
  // fill the drifts: a jittered grid, each point takes its patch's species if it has room
  const g = plan.grid || 0.32;
  for (let x = minX; x <= maxX; x += g) for (let z = minZ; z <= maxZ; z += g) {
    const px = x + (R() - 0.5) * g * 0.8, pz = z + (R() - 0.5) * g * 0.8;
    if (!inside(px, pz, poly)) continue;
    const e = edgeDist(px, pz, poly);
    if (e < (plan.edge ? edgeW : 0.18)) continue;
    const id = driftAt(px, pz); if (!id) continue;
    const r = rEff(id);
    if (e < r * 0.7) continue;
    if (free(px, pz, r, plan.fill ?? 0.8)) add(id, px, pz);
  }
}

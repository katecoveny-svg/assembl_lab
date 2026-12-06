// Procedural NZ plants for the assembl paint studios.
// Tree method follows the open-source ez-tree approach (recursive branch levels,
// sections, gnarliness, twist, taper, growth force, leaf cards, wind in the shader).
// ez-tree: Copyright (c) 2024 Daniel Greenheck, MIT licence — see CREDIT.md.
// This file is our own re-implementation; no ez-tree source is copied.
import * as THREE from 'three';

// Small seeded random, so the same plant id always grows the same shape.
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}

class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; }
  tri(a, b, d, col, sa, sb, sd) {
    const e1 = new THREE.Vector3().subVectors(b, a), e2 = new THREE.Vector3().subVectors(d, a);
    const nn = e1.cross(e2).normalize();
    for (const [v, s] of [[a, sa], [b, sb], [d, sd]]) {
      this.p.push(v.x, v.y, v.z); this.n.push(nn.x, nn.y, nn.z); this.c.push(col.r, col.g, col.b); this.s.push(s);
    }
  }
  quad(a, b, c2, d, col, s) { this.tri(a, b, c2, col, s[0], s[1], s[2]); this.tri(a, c2, d, col, s[0], s[2], s[3]); }
  // Tube along points with radii; smooth normals.
  tube(pts, radii, segs, col, sway, col2) {
    const rings = [];
    for (let i = 0; i < pts.length; i++) {
      const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
      const up = Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const u = new THREE.Vector3().crossVectors(t, up).normalize(), v = new THREE.Vector3().crossVectors(t, u).normalize();
      const ring = [];
      for (let k = 0; k <= segs; k++) {
        const a = (k / segs) * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(a)).add(v.clone().multiplyScalar(Math.sin(a)));
        ring.push([pts[i].clone().add(d.clone().multiplyScalar(radii[i])), d]);
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      const cc = col2 ? col.clone().lerp(col2, i / (rings.length - 1)) : col;
      for (let k = 0; k < segs; k++) {
        const A = rings[i][k], B = rings[i][k + 1], C = rings[i + 1][k + 1], D = rings[i + 1][k];
        for (const [V, sw] of [[A, sway[i]], [B, sway[i]], [C, sway[i + 1]], [A, sway[i]], [C, sway[i + 1]], [D, sway[i + 1]]]) {
          this.p.push(V[0].x, V[0].y, V[0].z); this.n.push(V[1].x, V[1].y, V[1].z); this.c.push(cc.r, cc.g, cc.b); this.s.push(sw);
        }
      }
    }
  }
  // A leaf: pointed oval, double sided via two windings, slight fold.
  leaf(base, dir, side, len, wid, col, sw) {
    const tip = base.clone().add(dir.clone().multiplyScalar(len));
    const mid = base.clone().add(dir.clone().multiplyScalar(len * 0.45));
    const nrm = new THREE.Vector3().crossVectors(dir, side).normalize();
    const l = mid.clone().add(side.clone().multiplyScalar(wid)).add(nrm.clone().multiplyScalar(wid * 0.25));
    const r = mid.clone().sub(side.clone().multiplyScalar(wid)).add(nrm.clone().multiplyScalar(wid * 0.25));
    const c2 = col.clone().multiplyScalar(0.82);
    this.tri(base, l, tip, col, sw, sw, sw + 0.05); this.tri(base, tip, r, c2, sw, sw + 0.05, sw);
  }
  // Strap leaf (flax, cabbage tree, grasses): curved ribbon.
  strap(base, dir, len, wid, droop, col, col2, segs = 5, sw0 = 0) {
    const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    let prevL = null, prevR = null, prevS = sw0;
    const d = dir.clone();
    let p = base.clone();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, w = wid * (1 - t * t) + 0.002;
      const L = p.clone().add(side.clone().multiplyScalar(w)), R = p.clone().sub(side.clone().multiplyScalar(w));
      const sw = sw0 + t * (1 - sw0);
      const cc = col.clone().lerp(col2, t);
      if (prevL) this.quad(prevL, prevR, R, L, cc, [prevS, prevS, sw, sw]);
      prevL = L; prevR = R; prevS = sw;
      d.y -= droop / segs; d.normalize();
      p = p.add(d.clone().multiplyScalar(len / segs));
    }
  }
  blob(center, r, col, sw, detail = 0) {
    const g0 = new THREE.IcosahedronGeometry(r, detail); const g = g0.index ? g0.toNonIndexed() : g0;
    const pos = g.attributes.position, nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      this.p.push(pos.getX(i) + center.x, pos.getY(i) + center.y, pos.getZ(i) + center.z);
      this.n.push(nor.getX(i), nor.getY(i), nor.getZ(i)); this.c.push(col.r, col.g, col.b); this.s.push(sw);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = h => new THREE.Color(h);

function rotateAround(dir, axis, ang) { return dir.clone().applyAxisAngle(axis.clone().normalize(), ang); }
function randPerp(dir, r) {
  const up = Math.abs(dir.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(dir, up).normalize();
  return rotateAround(u, dir, r() * Math.PI * 2);
}

// ez-tree style branching tree.
function branchingTree(B, F, o, r) {
  const tips = [];
  const grow = (start, dir, len, rad, level, swBase) => {
    const pts = [start.clone()], radii = [rad], sway = [swBase];
    let p = start.clone(), d = dir.clone();
    const n = o.sections[level];
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      d = rotateAround(d, randPerp(d, r), (r() - 0.5) * o.gnarl[level]);
      d.add(o.force.clone().multiplyScalar(o.forceK[level] / n)).normalize();
      p = p.clone().add(d.clone().multiplyScalar(len / n));
      pts.push(p); radii.push(rad * (1 - t * o.taper) + 0.004); sway.push(Math.min(1, swBase + t * o.swayK[level]));
    }
    B.tube(pts, radii, level === 0 ? 7 : level === 1 ? 5 : 3, o.bark, sway, o.bark2);
    if (level < o.levels) {
      const kids = o.children[level];
      for (let k = 0; k < kids; k++) {
        const t = o.start[level] + (1 - o.start[level]) * (k + r() * 0.6) / kids;
        const idx = Math.min(pts.length - 1, Math.round(t * (pts.length - 1)));
        const az = o.twist * level + k * 2.4 + r() * 0.6;
        const pd = pts[Math.min(idx + 1, pts.length - 1)].clone().sub(pts[Math.max(idx - 1, 0)]).normalize();
        let nd = rotateAround(pd, randPerp(pd, () => (az % 1 + 1) % 1), o.angle[level] * (0.8 + r() * 0.4));
        nd = rotateAround(nd, pd, az);
        grow(pts[idx], nd, len * o.lenK[level] * (0.75 + r() * 0.5) * (1 - t * 0.35), radii[idx] * o.radK, level + 1, sway[idx]);
      }
    } else {
      for (let i = Math.floor(pts.length * o.leafStart); i < pts.length; i++) tips.push([pts[i], sway[i], pts[i].clone().sub(pts[Math.max(0, i - 1)]).normalize()]);
    }
  };
  const trunks = o.trunks || 1;
  for (let t = 0; t < trunks; t++) {
    const lean = trunks > 1 ? (t / trunks) * Math.PI * 2 + r() : 0;
    const d = V(Math.cos(lean) * o.trunkLean, 1, Math.sin(lean) * o.trunkLean).normalize();
    grow(V(0, 0, 0), d, o.height * (trunks > 1 ? 0.85 : 1), o.radius / Math.sqrt(trunks), 0, 0);
  }
  // Leaves: clusters around each tip.
  for (const [p, sw, d] of tips) {
    for (let k = 0; k < o.leavesPer; k++) {
      const ld = rotateAround(d.clone().lerp(randPerp(d, r), 0.7).normalize(), V(0, 1, 0), r() * 6.28);
      ld.y += o.leafDroop; ld.normalize();
      const side = randPerp(ld, r);
      const col = o.leaf.clone().lerp(o.leafTip, r());
      const off = p.clone().add(V((r() - 0.5) * o.spread, (r() - 0.5) * o.spread * 0.6, (r() - 0.5) * o.spread));
      B.leaf(off, ld, side, o.leafLen * (0.7 + r() * 0.6), o.leafWid * (0.7 + r() * 0.6), col, Math.min(1, sw + 0.1));
    }
    if (F && r() < o.flowerChance) {
      const col = o.flower.clone().lerp(o.flower2, r());
      if (o.flowerShape === 'pendant') {
        for (let j = 0; j < 4; j++) F.leaf(p.clone().add(V((r() - 0.5) * 0.12, -0.02, (r() - 0.5) * 0.12)), V((r() - 0.5) * 0.4, -1, (r() - 0.5) * 0.4).normalize(), V(1, 0, 0), 0.06, 0.018, col, sw);
      } else F.blob(p.clone().add(V(0, 0.04, 0)), o.flowerSize * (0.7 + r() * 0.6), col, sw, 0);
    }
  }
}

const TREE = {
  pohutukawa: s => ({ height: 2.4, radius: 0.16, trunks: 3, trunkLean: 0.75, levels: 3, sections: [6, 5, 4, 3], gnarl: [0.5, 0.7, 0.8, 0.9], force: V(0, 1, 0), forceK: [0.1, -0.1, 0.05, 0.15], taper: 0.55, swayK: [0.15, 0.3, 0.4, 0.4], children: [4, 4, 3], start: [0.35, 0.3, 0.3], angle: [0.9, 0.8, 0.7], lenK: [0.9, 0.65, 0.6], radK: 0.55, twist: 1.3, leafStart: 0.1, leavesPer: 13, leafLen: 0.24, leafWid: 0.09, leafDroop: 0.25, spread: 0.5, bark: C('#5a4d43'), bark2: C('#6d6157'), leaf: C(s.foliageColor), leafTip: C(s.foliageTipColor), flower: C(s.flowerColor), flower2: C(s.flowerColor2), flowerChance: 0.55, flowerSize: 0.09 }),
  kowhai: s => ({ height: 2.2, radius: 0.09, trunks: 1, trunkLean: 0.1, levels: 3, sections: [6, 5, 4, 3], gnarl: [0.35, 0.6, 0.8, 0.9], force: V(0, -1, 0), forceK: [-0.1, 0.25, 0.4, 0.5], taper: 0.6, swayK: [0.2, 0.35, 0.45, 0.45], children: [5, 4, 3], start: [0.45, 0.3, 0.3], angle: [0.75, 0.7, 0.6], lenK: [0.75, 0.6, 0.55], radK: 0.55, twist: 1.1, leafStart: 0.1, leavesPer: 12, leafLen: 0.14, leafWid: 0.035, leafDroop: -0.3, spread: 0.32, bark: C('#5e5246'), bark2: C('#6b5f52'), leaf: C(s.foliageColor), leafTip: C(s.foliageTipColor), flower: C(s.flowerColor), flower2: C(s.flowerColor2), flowerChance: 0.7, flowerShape: 'pendant' }),
  manuka: s => ({ height: 1.1, radius: 0.04, trunks: 3, trunkLean: 0.35, levels: 2, sections: [5, 4, 3], gnarl: [0.5, 0.7, 0.8], force: V(0, 1, 0), forceK: [0.2, 0.2, 0.2], taper: 0.6, swayK: [0.3, 0.45, 0.45], children: [5, 4], start: [0.3, 0.3], angle: [0.6, 0.6], lenK: [0.6, 0.55], radK: 0.5, twist: 1.7, leafStart: 0.1, leavesPer: 6, leafLen: 0.05, leafWid: 0.012, leafDroop: 0.3, spread: 0.18, bark: C('#5b4a3e'), bark2: C('#6a584a'), leaf: C(s.foliageColor), leafTip: C(s.foliageTipColor), flower: C(s.flowerColor || '#ffffff'), flower2: C(s.flowerColor2 || '#f4dfe6'), flowerChance: 0.9, flowerSize: 0.03 }),
};

function cabbageTree(B, F, s, r) {
  const bark = C('#6b5e50'), bark2 = C('#7c6d5c');
  const heads = [];
  const fork = (start, dir, len, rad, depth, sw) => {
    const pts = [start], radii = [rad], sway = [sw];
    let p = start.clone(), d = dir.clone();
    for (let i = 1; i <= 4; i++) { d = rotateAround(d, randPerp(d, r), (r() - 0.5) * 0.15); p = p.clone().add(d.clone().multiplyScalar(len / 4)); pts.push(p); radii.push(rad * (1 - i * 0.06)); sway.push(sw + i * 0.06); }
    B.tube(pts, radii, 6, bark, sway, bark2);
    if (depth > 0) { const n = 2 + (r() < 0.4 ? 1 : 0); for (let k = 0; k < n; k++) { const nd = rotateAround(d, randPerp(d, r), 0.45 + r() * 0.2); fork(p, nd, len * 0.55, rad * 0.62, depth - 1, sway[4]); } }
    else heads.push([p, sway[4]]);
  };
  fork(V(0, 0, 0), V(0, 1, 0), 2.1, 0.13, 2, 0);
  const lc = C(s.foliageColor), lt = C(s.foliageTipColor);
  for (const [p, sw] of heads) {
    for (let k = 0; k < 80; k++) {
      const a = r() * Math.PI * 2, el = -0.5 + r() * 1.45;
      const d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).normalize();
      B.strap(p, d, 0.7 + r() * 0.25, 0.03, 0.35 + (el < 0 ? 0.2 : 0), lc, lt, 4, sw);
    }
    if (F && r() < 0.8) for (let j = 0; j < 14; j++) F.blob(p.clone().add(V((r() - 0.5) * 0.4, 0.1 + r() * 0.35, (r() - 0.5) * 0.4)), 0.035, C('#f1ead2'), sw, 0);
  }
}

function palm(B, F, s, r, fern) {
  const h = fern ? 2.2 : 3.4;
  const pts = [], radii = [], sway = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(V(Math.sin(t * 2) * 0.05, t * h, 0)); radii.push((fern ? 0.12 : 0.11) * (1 - t * 0.15)); sway.push(t * 0.25); }
  B.tube(pts, radii, 8, fern ? C('#3a2c22') : C('#77725f'), sway, fern ? C('#4a3626') : C('#8a8670'));
  if (!fern) { // crownshaft
    const cs = [V(0.05, h, 0), V(0.05, h + 0.55, 0)];
    B.tube(cs, [0.14, 0.1], 8, C('#5f7a4a'), [0.25, 0.3], C('#7b9a5c'));
  }
  const top = fern ? V(0.05, h, 0) : V(0.05, h + 0.5, 0);
  const lc = C(s.foliageColor), lt = C(s.foliageTipColor);
  const n = fern ? 12 : 9;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + r() * 0.3, el = fern ? 0.35 + r() * 0.3 : 0.55 + r() * 0.35;
    let d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).normalize();
    const len = fern ? 1.5 : 1.9, segs = 12;
    let p = top.clone();
    const side = new THREE.Vector3().crossVectors(d, V(0, 1, 0)).normalize();
    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      d.y -= (fern ? 0.13 : 0.11); d.normalize();
      const np = p.clone().add(d.clone().multiplyScalar(len / segs));
      B.tube([p, np], [0.012 * (1 - t) + 0.004, 0.012 * (1 - t - 1 / segs) + 0.004], 3, C('#556b3d'), [0.3 + t * 0.7, 0.3 + (t + 1 / segs) * 0.7]);
      const ll = (fern ? 0.32 : 0.55) * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.1));
      for (const sg of [1, -1]) {
        const ld = side.clone().multiplyScalar(sg).add(V(0, fern ? 0.05 : -0.25, 0)).add(d.clone().multiplyScalar(0.5)).normalize();
        B.strap(np, ld, ll, fern ? 0.03 : 0.022, fern ? 0.2 : 0.5, lc, lt, 3, 0.3 + t * 0.7);
      }
      p = np;
    }
  }
  if (!fern && F) for (let j = 0; j < 10; j++) F.blob(V(0.05 + (r() - 0.5) * 0.2, h - 0.05 - r() * 0.2, (r() - 0.5) * 0.2), 0.05, C('#c879b5'), 0.25, 0);
}

function strapClump(B, F, s, r, o) {
  const lc = C(s.foliageColor), lt = C(s.foliageTipColor);
  const H = s.matureHeight;
  for (let k = 0; k < o.blades; k++) {
    const a = r() * Math.PI * 2, el = o.elMin + r() * (o.elMax - o.elMin);
    const d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).normalize();
    const base = V(Math.cos(a) * o.base * r(), 0, Math.sin(a) * o.base * r());
    B.strap(base, d, H * o.len * (0.6 + r() * 0.5), o.wid, o.droop * (0.6 + r() * 0.8), lc.clone().multiplyScalar(0.8 + r() * 0.3), lt, o.segs || 5, 0);
  }
  if (F && o.stalks) {
    const fc = C(s.flowerColor || '#e8dcc0'), fc2 = C(s.flowerColor2 || s.flowerColor || '#f3ead2');
    for (let k = 0; k < o.stalks; k++) {
      const a = r() * 6.28, top = V(Math.cos(a) * 0.15, H * o.stalkH * (0.85 + r() * 0.3), Math.sin(a) * 0.15);
      const bend = V(top.x * 2, top.y, top.z * 2);
      B.tube([V(0, 0, 0), top.clone().multiplyScalar(0.5), bend], [0.012, 0.009, 0.004], 3, C(o.stalkCol || '#6e5a3a'), [0, 0.5, 1]);
      if (o.plume) for (let j = 0; j < 9; j++) F.strap(bend.clone().add(V(0, -j * 0.05, 0)), V((r() - 0.5) * 0.6, 0.35, (r() - 0.5) * 0.6).normalize(), 0.28, 0.03, 0.6, fc, fc2, 3, 1);
      else for (let j = 0; j < 5; j++) F.blob(bend.clone().add(V((r() - 0.5) * 0.12, -j * 0.06, (r() - 0.5) * 0.12)), o.bloomR || 0.035, fc.clone().lerp(fc2, r()), 1, 0);
    }
  }
}

function mound(B, F, s, r, o) {
  const lc = C(s.foliageColor), lt = C(s.foliageTipColor);
  const H = s.matureHeight, W = (s.matureSpread || H) * 0.5;
  for (let k = 0; k < o.leaves; k++) {
    const a = r() * 6.28, u = Math.sqrt(r());
    const p = V(Math.cos(a) * W * u, H * Math.sqrt(Math.max(0, 1 - u * u)) * (0.6 + r() * 0.4), Math.sin(a) * W * u);
    const d = V(Math.cos(a) * u, 0.6 + r() * 0.6, Math.sin(a) * u).normalize();
    B.leaf(p, d, randPerp(d, r), o.leafLen, o.leafWid, lc.clone().lerp(lt, r()).multiplyScalar(0.75 + 0.35 * (p.y / H)), Math.min(1, p.y / Math.max(0.3, H)));
    if (F && r() < o.bloom) F.blob(p.clone().add(V(0, o.leafLen * 0.6, 0)), o.flowerR, C(s.flowerColor || '#ffffff').lerp(C(s.flowerColor2 || s.flowerColor || '#ffffff'), r()), Math.min(1, p.y / Math.max(0.3, H)), o.flowerDetail || 0);
  }
  // a few stems for structure
  for (let k = 0; k < 5; k++) { const a = r() * 6.28; B.tube([V(0, 0, 0), V(Math.cos(a) * W * 0.4, H * 0.55, Math.sin(a) * W * 0.4)], [0.015, 0.006], 3, C('#4b3d30'), [0, 0.5]); }
}

export function buildPlant(s, seed = 1) {
  const r = rng(seed * 9301 + s.id.length * 77);
  const B = new Builder(), F = new Builder();
  const a = s.archetype;
  if (TREE[s.id]) branchingTree(B, F, TREE[s.id](s), r);
  else if (a === 'canopyTree') branchingTree(B, F, TREE.pohutukawa(s), r);
  else if (a === 'kowhaiTree') branchingTree(B, F, TREE.kowhai(s), r);
  else if (a === 'manukaShrub') branchingTree(B, F, TREE.manuka(s), r);
  else if (a === 'cabbageTree') cabbageTree(B, F, s, r);
  else if (a === 'nikauPalm') palm(B, F, s, r, false);
  else if (a === 'treeFern') palm(B, F, s, r, true);
  else if (a === 'flaxTall' || a === 'flaxArching' || a === 'flaxBroad') strapClump(B, F, s, r, { blades: a === 'flaxBroad' ? 26 : 34, elMin: 0.9, elMax: 1.45, base: 0.12, len: 1.0, wid: a === 'flaxBroad' ? 0.05 : 0.035, droop: a === 'flaxArching' ? 1.2 : 0.35, stalks: a === 'flaxTall' ? 4 : 2, stalkH: 1.35, stalkCol: '#3a2a22' });
  else if (a === 'tussockPlume') strapClump(B, F, s, r, { blades: 90, elMin: 0.7, elMax: 1.45, base: 0.1, len: 0.75, wid: 0.009, droop: 1.4, stalks: 9, stalkH: 1.6, plume: true, stalkCol: '#b9a47a' });
  else if (a === 'tussockFine' || a === 'oioiRush') strapClump(B, F, s, r, { blades: 80, elMin: 0.85, elMax: 1.5, base: 0.08, len: 1.0, wid: 0.006, droop: 0.9 });
  else if (a === 'sedgeCascading') strapClump(B, F, s, r, { blades: 70, elMin: 0.6, elMax: 1.3, base: 0.05, len: 1.4, wid: 0.007, droop: 2.2 });
  else if (a === 'rengarengaLily' || a === 'irisFan' || a === 'agapanthus') strapClump(B, F, s, r, { blades: 22, elMin: 0.6, elMax: 1.3, base: 0.08, len: 0.8, wid: 0.03, droop: 1.0, stalks: 4, stalkH: 1.25, stalkCol: '#5d6b3e', bloomR: 0.045 });
  else if (a === 'groundcover') mound(B, F, { ...s, matureHeight: 0.1, matureSpread: 0.9 }, r, { leaves: 260, leafLen: 0.05, leafWid: 0.025, bloom: 0.25, flowerR: 0.018 });
  else mound(B, F, s, r, { leaves: 340, leafLen: s.matureHeight > 1.2 ? 0.11 : 0.07, leafWid: 0.03, bloom: a === 'hydrangea' ? 0.12 : 0.22, flowerR: a === 'hydrangea' ? 0.12 : 0.035, flowerDetail: a === 'hydrangea' ? 1 : 0 });
  return { body: B.geometry(), flowers: F.p.length ? F.geometry() : null };
}

// Natural build height of each geometry, so instance scale = matureHeight / builtHeight.
export function builtHeight(g) { g.computeBoundingBox(); return Math.max(0.05, g.boundingBox.max.y); }

// One blade of grass (al-ro style idea: tip-weighted bend in the vertex shader).
export function grassBlade() {
  const B = new Builder();
  const base = C('#2f4a22'), tip = C('#8fae5a');
  B.strap(V(0, 0, 0), V(0, 1, 0.12).normalize(), 0.2, 0.016, 0.25, base, tip, 3, 0);
  return B.geometry();
}

// Wind + season tint, added to a standard material.
export function windMaterial(shared, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: opts.roughness ?? 0.78, metalness: 0, side: THREE.DoubleSide, ...opts.extra });
  m.userData.tint = { value: new THREE.Color(1, 1, 1) };
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = shared.uTime; sh.uniforms.uWind = shared.uWind; sh.uniforms.uTint = m.userData.tint;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway;\nuniform float uTime;\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = vec3(0.0);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xyz;
        #endif
        float ph = ip.x * 0.37 + ip.z * 0.23;
        float sw = aSway * aSway;
        float g = sin(uTime * 1.3 + ph) * 0.6 + sin(uTime * 2.9 + ph * 1.7) * 0.25 + sin(uTime * 5.1 + position.y * 3.0) * 0.08;
        transformed.x += g * sw * uWind * ${opts.amp ?? '0.12'};
        transformed.z += (sin(uTime * 1.1 + ph * 1.3) * 0.5) * sw * uWind * ${opts.amp ?? '0.12'} * 0.6;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= uTint;');
  };
  return m;
}

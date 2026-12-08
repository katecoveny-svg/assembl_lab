// Feature natives for the paint studios: pōhutukawa, ponga, tī kōuka and nīkau, each in two levels of detail
// (lod 0 near, lod 1 far), plus a generic far-detail reducer for the other species.
// Written against the small BotanicalMeshBuilder API (addVertex, addTri, addBlade, addBranch, addProfileTube) that
// the studio (geometry/botanicalBuilders.js) and the homepage (agency-home/hero/scene.js) share, so the same code
// runs in both. Parts: 0 bark, 1 foliage, 2 flowers. Tipness drives wind (0 at the root, about 0.6 at the twigs).
import * as THREE from 'three';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function basis(dir) {
  const ref = Math.abs(dir.y) > 0.92 ? V3(1, 0, 0) : V3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(dir, ref).normalize();
  return [u, new THREE.Vector3().crossVectors(dir, u).normalize()];
}

// One ovate leaf: 4 triangles near, 2 far. Colour runs base to tip.
function nzLeaf(b, at, dir, len, wid, c0, c1, tip, far) {
  const d = dir.clone().normalize(), [side] = basis(d);
  const up = new THREE.Vector3().crossVectors(side, d).normalize(), arch = up.multiplyScalar(len * 0.08);
  const tipP = at.clone().addScaledVector(d, len);
  if (far) {
    const m = at.clone().addScaledVector(d, len * 0.45).add(arch);
    const i0 = b.addVertex(at.x, at.y, at.z, 0, 1, 0, c0, tip, 1);
    const i1 = b.addVertex(m.x + side.x * wid, m.y + side.y * wid, m.z + side.z * wid, 0, 1, 0, c0, tip, 1);
    const i2 = b.addVertex(m.x - side.x * wid, m.y - side.y * wid, m.z - side.z * wid, 0, 1, 0, c1, tip, 1);
    const i3 = b.addVertex(tipP.x, tipP.y, tipP.z, 0, 1, 0, c1, tip, 1);
    b.addTri(i0, i1, i3); b.addTri(i0, i3, i2);
    return;
  }
  const pL = at.clone().addScaledVector(d, len * 0.3).add(arch), pH = at.clone().addScaledVector(d, len * 0.7).addScaledVector(arch, 0.8);
  const w1 = wid, w2 = wid * 0.78;
  const i0 = b.addVertex(at.x, at.y, at.z, 0, 1, 0, c0, tip, 1);
  const i1 = b.addVertex(pL.x + side.x * w1, pL.y + side.y * w1, pL.z + side.z * w1, 0, 1, 0, c0, tip, 1);
  const i2 = b.addVertex(pL.x - side.x * w1, pL.y - side.y * w1, pL.z - side.z * w1, 0, 1, 0, c0, tip, 1);
  const i3 = b.addVertex(pH.x + side.x * w2, pH.y + side.y * w2, pH.z + side.z * w2, 0, 1, 0, c1, tip, 1);
  const i4 = b.addVertex(pH.x - side.x * w2, pH.y - side.y * w2, pH.z - side.z * w2, 0, 1, 0, c1, tip, 1);
  const i5 = b.addVertex(tipP.x, tipP.y, tipP.z, 0, 1, 0, c1, Math.min(1, tip + 0.03), 1);
  b.addTri(i0, i1, i2); b.addTri(i1, i3, i2); b.addTri(i2, i3, i4); b.addTri(i3, i5, i4);
}

// A pōhutukawa flower head: a dome of crimson stamens (thin radiating blades with paler tips), the brush that
// reads as a red pom-pom from across the garden.
function stamenBrush(b, at, up, rad, n, cBase, cTip, cAnther, tip, rand, wk = 0.3) {
  const [u, v] = basis(up);
  const i0 = b.addVertex(at.x, at.y, at.z, up.x, up.y, up.z, cBase, tip, 2);
  for (let k = 0; k < n; k++) {
    const a = k * 2.39996 + rand() * 0.4, el = Math.acos(1 - (k + 0.5) / n * 0.95);
    const dir = up.clone().multiplyScalar(Math.cos(el)).addScaledVector(u, Math.sin(el) * Math.cos(a)).addScaledVector(v, Math.sin(el) * Math.sin(a)).normalize();
    const [s] = basis(dir), len = rad * (0.75 + rand() * 0.4), w = rad * wk;
    const end = at.clone().addScaledVector(dir, len);
    const i1 = b.addVertex(end.x + s.x * w, end.y + s.y * w, end.z + s.z * w, dir.x, dir.y, dir.z, k % 6 === 0 ? cAnther : cTip, tip, 2);
    const i2 = b.addVertex(end.x - s.x * w, end.y - s.y * w, end.z - s.z * w, dir.x, dir.y, dir.z, cTip, tip, 2);
    b.addTri(i0, i1, i2);
  }
}

// Branch skeleton grown towards a cloud of crown points: groups split by angle, limbs step part way to each
// group's centre, the radius follows the pipe model. Gives gnarled visible limbs that end exactly at the canopy.
function growToTargets(b, from, dirIn, r, targets, P, rand, tip0, depth, onTip) {
  if (targets.length <= P.twigGroup) {
    for (const t of targets) {
      const d = t.clone().sub(from), len = d.length(); d.normalize();
      const mid = from.clone().addScaledVector(d, len * 0.5).add(V3(0, len * 0.06, 0));
      if (!P.far) b.addBranch({ points: [from, mid, t], rStart: Math.max(P.rTip, r * 0.8), rEnd: P.rTip * 0.7, radialSegs: 3, color: P.bark2, part: 0, tipStart: tip0, tipEnd: Math.min(0.62, tip0 + 0.12) });
      onTip(t, d, Math.min(0.66, tip0 + 0.14));
    }
    return;
  }
  const c = new THREE.Vector3(); for (const t of targets) c.add(t); c.multiplyScalar(1 / targets.length);
  const axis = c.clone().sub(from).normalize(), [u, v] = basis(axis);
  const sorted = targets.map((t) => { const q = t.clone().sub(from); return [Math.atan2(q.dot(v), q.dot(u)), t]; }).sort((a, b2) => a[0] - b2[0]);
  // rotate the start so the split falls in the widest angular gap
  let gapAt = 0, gap = -1;
  for (let i = 0; i < sorted.length; i++) { const g = (sorted[(i + 1) % sorted.length][0] - sorted[i][0] + Math.PI * 2) % (Math.PI * 2); if (g > gap) { gap = g; gapAt = (i + 1) % sorted.length; } }
  const ring = sorted.slice(gapAt).concat(sorted.slice(0, gapAt)).map((s) => s[1]);
  const k = targets.length > 14 && depth < 2 ? 3 : 2, groups = [];
  for (let i = 0; i < k; i++) groups.push(ring.slice(Math.round(i * ring.length / k), Math.round((i + 1) * ring.length / k)));
  for (const g of groups) {
    if (!g.length) continue;
    const gc = new THREE.Vector3(); for (const t of g) gc.add(t); gc.multiplyScalar(1 / g.length);
    const d = gc.clone().sub(from), dist = d.length(); d.normalize();
    const blend = dirIn.clone().multiplyScalar(0.35).add(d).normalize();
    const step = dist * (depth === 0 ? P.firstStep : 0.5) * (0.9 + rand() * 0.2);
    const kink = V3(rand() - 0.5, (rand() - 0.5) * 0.4, rand() - 0.5).multiplyScalar(step * P.gnarl);
    const to = from.clone().addScaledVector(blend, step).add(kink);
    const mid = from.clone().lerp(to, 0.5).addScaledVector(kink, -0.6).add(V3(0, step * 0.05, 0));
    const rr = Math.max(P.rTip, P.rTip * Math.pow(g.length, 0.55));
    const segs = P.far ? (rr > 0.06 ? 5 : 4) : (rr > 0.08 ? 8 : rr > 0.04 ? 6 : 4);
    const tip1 = Math.min(0.5, tip0 + 0.1);
    b.addBranch({ points: [from, mid, to], rStart: Math.min(r, rr * 1.25), rEnd: rr, radialSegs: segs, color: rr > 0.05 ? P.bark : P.bark2, part: 0, tipStart: tip0, tipEnd: tip1 });
    growToTargets(b, to, to.clone().sub(mid).normalize(), rr, g, P, rand, tip1, depth + 1, onTip);
  }
}

// Pōhutukawa (Metrosideros excelsa), mature, in December: several gnarled grey-brown stems from the ground,
// spreading into a broad lumpy dome; leaves in rosettes at the twig ends (dark glossy above, felted silvery
// below); crimson stamen brushes over the outer canopy. Lower limbs stay visible under the crown.
export function buildPohutukawa(b, H, W, rand, lod = 0) {
  const far = lod > 0;
  const P = {
    far, twigGroup: far ? 4 : 3, rTip: 0.024, firstStep: 0.42, gnarl: 0.55,
    bark: new THREE.Color('#8f8376'), bark2: new THREE.Color('#786b5f')
  };
  const leaf0 = new THREE.Color('#2f4f28'), leaf1 = new THREE.Color('#66874a'), under = new THREE.Color('#b3bba8');
  const red0 = new THREE.Color('#8e0813'), red1 = new THREE.Color('#cc1121'), anther = new THREE.Color('#e3a845');
  const rx = W * 0.66, ry = H * 0.52, cy = H * 0.44;
  // crown points on a lumpy dome shell, densest over the top and outer face
  const N = far ? 120 : 190, targets = [];
  for (let i = 0; i < N; i++) {
    const yN = 1 - (i + 0.5) / N * 1.2, rr = Math.sqrt(Math.max(0, 1 - yN * yN)), a = i * 2.39996 + rand() * 0.3;
    if (yN < -0.18) continue;
    const lobe = 1 + 0.1 * Math.sin(a * 3 + 1.3) + 0.08 * Math.sin(a * 5 + yN * 4);
    const depth = 0.78 + rand() * 0.22;
    targets.push(V3(Math.cos(a) * rr * rx * lobe * depth, cy + yN * ry * depth * (0.95 + 0.1 * Math.sin(a * 2)), Math.sin(a) * rr * rx * lobe * depth));
  }
  // a few stems from the ground, each owning a sector of the crown
  const stems = 4, base = V3(0, -0.04, 0), bySector = Array.from({ length: stems }, () => []);
  const turn = rand() * Math.PI * 2;
  for (const t of targets) bySector[Math.floor(((Math.atan2(t.z, t.x) + turn + Math.PI * 4) % (Math.PI * 2)) / (Math.PI * 2) * stems)].push(t);
  const crownC = V3(0, cy, 0);
  // each twig end carries a leafy spray about 0.8 m across: leaves fanned over a half dome facing out of the crown
  const onTip = (at, dir, tip) => {
    const out = at.clone().sub(crownC).normalize(), [u, v] = basis(out);
    const n = far ? 9 : 16, len = far ? 0.32 : 0.22;
    for (let k = 0; k < n; k++) {
      const a = k * 2.39996 + rand() * 0.5, el = Math.acos(1 - (k + 0.5) / n * 1.1);
      const ld = out.clone().multiplyScalar(Math.cos(el)).addScaledVector(u, Math.sin(el) * Math.cos(a)).addScaledVector(v, Math.sin(el) * Math.sin(a)).add(V3(0, 0.25, 0)).normalize();
      const shade = 0.84 + rand() * 0.3, down = Math.max(0, -ld.y);
      const c0 = leaf0.clone().multiplyScalar(shade), c1 = leaf1.clone().multiplyScalar(shade).lerp(under, Math.min(1, down * 1.1 + (rand() < 0.18 ? 0.45 : 0)));
      const at2 = at.clone().addScaledVector(ld, 0.06 + rand() * 0.12);
      nzLeaf(b, at2, ld, len * (0.8 + rand() * 0.4), len * 0.22, c0, c1, tip, far);
    }
    // December: most twig ends carry several brushes, so the outer canopy reads crimson from across the garden
    if (rand() < 0.86) {
      const fl = far ? 3 : 4;
      for (let f = 0; f < fl; f++) {
        const a = rand() * Math.PI * 2, r = 0.12 + rand() * 0.22;
        const at2 = at.clone().addScaledVector(out, 0.07 + rand() * 0.08).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r);
        stamenBrush(b, at2, out.clone().add(V3(0, 0.9, 0)).normalize(), far ? 0.22 : 0.165, far ? 7 : 14, red0, red1, anther, Math.min(0.7, tip + 0.04), rand, far ? 0.32 : 0.18);
      }
    }
  };
  bySector.forEach((g, i) => {
    if (!g.length) return;
    const gc = new THREE.Vector3(); for (const t of g) gc.add(t); gc.multiplyScalar(1 / g.length);
    const lean = gc.clone().setY(0).normalize();
    const foot = base.clone().addScaledVector(lean, 0.08);
    // the stem: a gnarled profile tube from the ground, leaning out
    const top = foot.clone().addScaledVector(lean, rx * 0.3).add(V3(0, H * (0.26 + rand() * 0.08), 0));
    const pts = [], radii = [], cols = [], R0 = 0.17 - i * 0.012, rings = far ? 5 : 9;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings, wob = Math.sin(t * 5 + i) * 0.05 * t;
      pts.push(foot.clone().lerp(top, t).add(V3(wob, -Math.sin(t * Math.PI) * 0.06, -wob)));
      radii.push(R0 * (1 - t * 0.35) + (t < 0.15 ? (0.15 - t) * 0.35 : 0));
      cols.push(j % 2 ? P.bark : P.bark.clone().lerp(new THREE.Color('#a39a90'), 0.3));
    }
    b.addProfileTube({ points: pts, radii, colors: cols, radialSegs: far ? 6 : 10, part: 0, tipStart: 0, tipEnd: 0.14,
      barkDisplacement: far ? null : (k, a) => { const w = Math.sin(a * 7 + k * 1.3) * Math.cos(a * 3 - k); return { dr: w * 0.014, shade: w < -0.3 ? 0.82 : 1.06 }; } });
    growToTargets(b, top, top.clone().sub(foot).normalize(), radii[radii.length - 1], g, P, rand, 0.14, 0, onTip);
  });
}

// Kōwhai (Sophora), in leaf (December, after the spring flowers): one trunk forking low into an open, rounded,
// slightly weeping crown; fine pinnate leaves in drooping sprays at the twig ends, fresh yellow-green.
export function buildKowhai(b, H, W, rand, lod = 0) {
  const far = lod > 0;
  const P = { far, twigGroup: far ? 4 : 3, rTip: 0.016, firstStep: 0.38, gnarl: 0.45, bark: new THREE.Color('#7b6f5f'), bark2: new THREE.Color('#6c604f') };
  const leaf0 = new THREE.Color('#4a6a2c'), leaf1 = new THREE.Color('#8fb04e');
  const rx = W * 0.56, ry = H * 0.42, cy = H * 0.6, N = far ? 80 : 120, targets = [];
  for (let i = 0; i < N; i++) {
    const yN = 1 - (i + 0.5) / N * 1.35, rr = Math.sqrt(Math.max(0, 1 - yN * yN)), a = i * 2.39996 + rand() * 0.3;
    if (yN < -0.3) continue;
    const depth = 0.75 + rand() * 0.25;
    targets.push(V3(Math.cos(a) * rr * rx * depth, cy + yN * ry * depth, Math.sin(a) * rr * rx * depth));
  }
  const crownC = V3(0, cy, 0);
  const onTip = (at, dir, tip) => {
    const out = at.clone().sub(crownC).normalize();
    const sprays = far ? 2 : 3;
    for (let k = 0; k < sprays; k++) {
      // a drooping pinnate spray: a thin midrib with small paired leaflets
      const a = rand() * Math.PI * 2, d = out.clone().multiplyScalar(0.6).add(V3(Math.cos(a) * 0.5, -0.35 - rand() * 0.4, Math.sin(a) * 0.5)).normalize();
      const L = far ? 0.42 : 0.32, pairs = far ? 3 : 5, [side] = basis(d);
      for (let j = 0; j < pairs; j++) {
        const t = (j + 0.6) / pairs, base = at.clone().addScaledVector(d, L * t);
        for (const sg of [-1, 1]) {
          const ld = side.clone().multiplyScalar(sg).addScaledVector(d, 0.5).add(V3(0, -0.15, 0)).normalize();
          const c = leaf0.clone().lerp(leaf1, 0.3 + rand() * 0.6);
          nzLeaf(b, base, ld, (far ? 0.12 : 0.085) * (1.1 - t * 0.4), far ? 0.035 : 0.022, c, leaf1, tip, true);
        }
      }
    }
  };
  // trunk to a low fork, then the crown
  const fork = V3(0.05, H * 0.3, -0.03), pts = [], radii = [], cols = [];
  for (let j = 0; j <= (far ? 4 : 8); j++) { const t = j / (far ? 4 : 8); pts.push(V3(fork.x * t + Math.sin(t * 3) * 0.03, -0.04 + t * (fork.y + 0.04), fork.z * t)); radii.push(0.12 * (1 - t * 0.3) + (t < 0.12 ? (0.12 - t) * 0.4 : 0)); cols.push(P.bark.clone().multiplyScalar(j % 2 ? 0.95 : 1.05)); }
  b.addProfileTube({ points: pts, radii, colors: cols, radialSegs: far ? 6 : 9, part: 0, tipStart: 0, tipEnd: 0.14 });
  growToTargets(b, fork, V3(0, 1, 0), radii[radii.length - 1], targets, P, rand, 0.14, 0, onTip);
}

// Ponga (Cyathea dealbata), the silver fern: a warm brown trunk crusted with old frond bases, a flared root mantle,
// a few hanging dead fronds, then an arching crown of fronds, green above and silver-white beneath, with koru unrolling
// at the centre.
export function buildPonga(b, H, W, rand, lod = 0) {
  const far = lod > 0;
  const trunkH = H * 0.68, base = new THREE.Color('#4b3a2b'), mid = new THREE.Color('#6b543f'), knob = new THREE.Color('#3b2d22');
  const pts = [], radii = [], cols = [], rings = far ? 8 : 16;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    pts.push(V3(Math.sin(t * 2.2) * 0.07, t * trunkH, Math.sin(t * 1.7) * -0.05));
    radii.push(0.105 + (1 - t) * 0.035 + (t < 0.14 ? (0.14 - t) * 0.9 : 0) + (t > 0.9 ? (t - 0.9) * 0.4 : 0));
    cols.push(base.clone().lerp(mid, Math.min(1, t * 1.3)).multiplyScalar(i % 2 ? 0.92 : 1.06));
  }
  b.addProfileTube({ points: pts, radii, colors: cols, radialSegs: far ? 7 : 12, part: 0, tipStart: 0, tipEnd: 0.2,
    barkDisplacement: (i, a) => { const v = Math.sin(a * 6 + i * 2.1) * Math.cos(i * 1.7 - a * 2); return { dr: v * (far ? 0.01 : 0.02), shade: v > 0.35 ? 1.22 : v < -0.3 ? 0.78 : 1 }; } });
  // old stipe bases, in a loose spiral up the upper trunk: short pointed stubs angled up and out
  if (!far) for (let k = 0; k < 54; k++) {
    const t = 0.32 + 0.64 * (k / 54), y = t * trunkH, a = k * 2.39996, idx = Math.min(rings, Math.round(t * rings));
    const c = pts[idx], r = radii[idx] * 0.94, out = V3(Math.cos(a), 0.55 + rand() * 0.3, Math.sin(a)).normalize();
    const root = V3(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r), end = root.clone().addScaledVector(out, 0.05 + rand() * 0.04);
    const [s, s2] = basis(out), w = 0.022;
    const iA = b.addVertex(root.x + s.x * w, root.y + s.y * w, root.z + s.z * w, out.x, out.y, out.z, knob, 0.15, 0);
    const iB = b.addVertex(root.x - s.x * w, root.y - s.y * w, root.z - s.z * w, out.x, out.y, out.z, knob, 0.15, 0);
    const iC = b.addVertex(root.x + s2.x * w, root.y + s2.y * w, root.z + s2.z * w, out.x, out.y, out.z, knob, 0.15, 0);
    const iT = b.addVertex(end.x, end.y, end.z, out.x, out.y, out.z, mid.clone().multiplyScalar(1.25), 0.18, 0);
    b.addTri(iA, iB, iT); b.addTri(iB, iC, iT); b.addTri(iC, iA, iT);
  }
  const crown = pts[pts.length - 1].clone();
  const top = new THREE.Color('#2b5a25'), tipC = new THREE.Color('#6d9c47'), silver = new THREE.Color('#c6d0c9');
  const dead = new THREE.Color('#7a5a3a'), deadT = new THREE.Color('#9c7b52');
  // a short skirt of dead fronds hanging under the crown
  if (!far) for (let k = 0; k < 4; k++) fernFrond(b, crown.clone().add(V3(0, -0.08, 0)), k * 1.6 + rand(), W * 0.42, 2.0 + rand() * 0.25, dead, deadT, dead, rand, 10, true, 0.25);
  const F = far ? 10 : 15;
  for (let f = 0; f < F; f++) {
    const yaw = f * 2.39996 + (rand() - 0.5) * 0.2, tier = f % 3;
    fernFrond(b, crown, yaw, W * 0.78 * (0.86 + rand() * 0.22) * (tier === 0 ? 0.88 : 1), 0.5 + tier * 0.22 + rand() * 0.08, top, tipC, silver, rand, far ? 10 : 20, false, far ? 0 : 1, far ? 2.1 : 1.35);
  }
  // koru unrolling at the centre
  if (!far) for (let k = 0; k < 3; k++) koru(b, crown, k * 2.1 + 0.4, 0.3 + k * 0.06, rand);
}

function fernFrond(b, crown, yaw, fl, lift, cTop, cTip, cUnder, rand, pairs, drooping, layers, wMul = 1) {
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw), rx = -sinY, rz = cosY, rPts = [];
  for (let r = 0; r <= 8; r++) {
    const t = r / 8, ang = drooping ? lift + 0.6 * t : lift + 1.2 * Math.pow(t, 1.5);
    rPts.push(V3(crown.x + cosY * Math.sin(ang) * fl * t, crown.y + Math.cos(ang) * fl * t * (drooping ? 1 : 0.85), crown.z + sinY * Math.sin(ang) * fl * t));
  }
  b.addProfileTube({ points: rPts, radii: rPts.map((_, i) => 0.016 * (1 - i / 9)), colors: rPts.map(() => drooping ? cTop : new THREE.Color('#4d3c2a')), radialSegs: 3, part: 0, tipStart: drooping ? 0.2 : 0.3, tipEnd: drooping ? 0.4 : 0.7 });
  for (let k = 1; k <= pairs; k++) {
    const t = k / (pairs + 1), fi = t * 8, i0 = Math.min(7, Math.floor(fi)), pB = rPts[i0].clone().lerp(rPts[i0 + 1], fi - i0);
    const tang = rPts[i0 + 1].clone().sub(rPts[i0]).normalize();
    const env = Math.sin(Math.pow(t, 0.75) * Math.PI * 0.92 + 0.12), pLen = fl * 0.3 * env, pWid = (0.045 + env * 0.045) * wMul, tv = drooping ? 0.35 : 0.36 + t * 0.3;
    for (const side of [-1, 1]) {
      if (drooping && rand() < 0.35) continue;
      const outD = V3(rx * side * 0.92 + tang.x * 0.3, 0.1 + tang.y * 0.25 - (drooping ? 0.5 : 0), rz * side * 0.92 + tang.z * 0.3).normalize();
      const nrm = new THREE.Vector3().crossVectors(outD, tang).multiplyScalar(side).normalize(); if (nrm.y < 0) nrm.negate();
      for (let layer = 0; layer <= layers; layer++) {
        const off = layer ? -0.012 : 0, c0 = layer ? cUnder : cTop, c1 = layer ? cUnder : cTip;
        const o = (p) => p.clone().addScaledVector(nrm, off);
        const pM = o(pB.clone().addScaledVector(outD, pLen * 0.45)), pE = o(pB.clone().addScaledVector(outD, pLen).add(V3(0, -pLen * 0.14, 0))), w = tang.clone().multiplyScalar(pWid * 0.5), p0 = o(pB);
        const i0v = b.addVertex(p0.x, p0.y, p0.z, 0, 1, 0, c0, tv * 0.92, 1), i1 = b.addVertex(pM.x + w.x, pM.y + w.y, pM.z + w.z, 0, 1, 0, c1, tv, 1);
        const i2 = b.addVertex(pM.x - w.x, pM.y - w.y, pM.z - w.z, 0, 1, 0, c0, tv, 1), i3 = b.addVertex(pE.x, pE.y, pE.z, 0, 1, 0, c1, Math.min(1, tv + 0.05), 1);
        b.addTri(i0v, i1, i3); b.addTri(i0v, i3, i2);
      }
    }
  }
}

function koru(b, crown, yaw, h, rand) {
  const c = Math.cos(yaw), s = Math.sin(yaw), pts = [], radii = [], cols = [];
  const stem = new THREE.Color('#5d4a33'), head = new THREE.Color('#8d9a6a');
  for (let i = 0; i <= 4; i++) { const t = i / 4; pts.push(V3(crown.x + c * t * 0.06, crown.y + t * h, crown.z + s * t * 0.06)); radii.push(0.016 * (1 - t * 0.2)); cols.push(stem.clone().lerp(head, t * 0.5)); }
  const top = pts[pts.length - 1];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10, a = t * Math.PI * 2.1, r = 0.05 * (1 - t * 0.6);
    pts.push(V3(top.x + c * Math.sin(a) * r, top.y + (1 - Math.cos(a)) * r * 0.85 - t * 0.02, top.z + s * Math.sin(a) * r));
    radii.push(0.013 * (1 - t * 0.55)); cols.push(head.clone().multiplyScalar(0.9 + t * 0.2));
  }
  b.addProfileTube({ points: pts, radii, colors: cols, radialSegs: 4, part: 1, tipStart: 0.25, tipEnd: 0.35, capEnd: true });
}

// Tī kōuka (Cordyline australis), mature: ported from the homepage (agency-home/hero/scene.js buildCabbageTree) so
// the studios and the homepage grow the same tree. One pale, corky grey-brown trunk to under half height, then
// repeated forking into a broad rounded crown of separate heads, each a dense burst of long arching leaves over a
// short skirt of dry straw-coloured leaves. lod 1 keeps the form with fewer leaves.
export function buildCabbageTree(b, H, rand, lod = 0) {
  const far = lod > 0;
  const bark = new THREE.Color('#8c806d'), pale = new THREE.Color('#a89c88');
  const leafB = new THREE.Color('#4f6e2c'), leafT = new THREE.Color('#a7b86a'), dead = new THREE.Color('#b3a074'), deadT = new THREE.Color('#8f7b52');
  const fork = new THREE.Vector3(0.04, H * 0.42, -0.02);
  { const pts = [], rads = [], cols = [], R = far ? 8 : 18;
    for (let i = 0; i <= R; i++) { const t = i / R; pts.push(new THREE.Vector3(0.04 * t * t, -0.05 + t * (fork.y + 0.05), -0.02 * t)); rads.push(0.16 - t * 0.04 + (t < 0.1 ? (0.1 - t) * 0.8 : 0)); cols.push(i % 3 === 0 ? pale : bark); }
    b.addProfileTube({ points: pts, radii: rads, colors: cols, radialSegs: far ? 7 : 14, part: 0, tipStart: 0, tipEnd: 0.18, barkDisplacement: (i, a) => { const v = Math.sin(a * 11 + Math.sin(i * 0.7) * 0.8); return { dr: v * 0.013 + Math.sin(a * 29 + i) * 0.004, shade: v < -0.3 ? 0.72 : 1.06 }; } }); }
  // three limbs from the fork, each forking again: five to seven heads in a crown about half the height across
  const heads = [], limbs = 3, crownR = H * 0.27;
  for (let i = 0; i < limbs; i++) {
    const az = (i / limbs) * Math.PI * 2 + (rand() - 0.5) * 0.6;
    const knee = new THREE.Vector3(fork.x + Math.cos(az) * crownR * 0.42, H * (0.6 + rand() * 0.05), fork.z + Math.sin(az) * crownR * 0.42);
    b.addBranch({ points: [fork, fork.clone().lerp(knee, 0.55).add(new THREE.Vector3(0, 0.06, 0)), knee], rStart: 0.105, rEnd: 0.085, radialSegs: far ? 5 : 7, color: bark, part: 0, tipStart: 0.18, tipEnd: 0.3 });
    const n = i === 0 || rand() < 0.6 ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const a2 = az + (n === 1 ? 0 : (j ? 0.55 : -0.55)) + (rand() - 0.5) * 0.25, r2 = crownR * (0.82 + rand() * 0.28);
      const head = new THREE.Vector3(fork.x + Math.cos(a2) * r2, H * (0.8 + rand() * 0.1), fork.z + Math.sin(a2) * r2);
      b.addBranch({ points: [knee, knee.clone().lerp(head, 0.5).add(new THREE.Vector3(0, 0.08, 0)), head], rStart: 0.08, rEnd: 0.06, radialSegs: far ? 4 : 6, color: bark, part: 0, tipStart: 0.3, tipEnd: 0.42 });
      heads.push(head);
    }
  }
  for (const head of heads) {
    // dry skirt, hanging close under the head
    const K = far ? 5 : 12;
    for (let k = 0; k < K; k++) b.addBlade({ origin: head.clone().add(new THREE.Vector3(0, -0.03, 0)), yaw: rand() * Math.PI * 2, tilt: 2.55 + rand() * 0.35, arch: 0.1, length: 0.34 + rand() * 0.12, baseWidth: far ? 0.07 : 0.04, keel: far ? 0 : 0.004, segments: far ? 2 : 3, baseColor: dead, tipColor: deadT, part: 1, tipBase: 0.35, tipScale: 0.35, minY: -10 });
    // the living head: a dense round burst, spaced on a golden spiral from upright to drooping
    const N = far ? 34 : 92, lean = 0.06;
    for (let k = 0; k < N; k++) {
      const ring = Math.sqrt((k + 0.5) / N), yaw = k * 2.39996 + rand() * 0.2;
      b.addBlade({ origin: head, yaw, tilt: lean + ring * 1.55, arch: 0.18 + ring * 0.55, length: 0.74 + rand() * 0.26 - ring * 0.06, baseWidth: far ? 0.11 : 0.066, keel: far ? 0 : 0.008, segments: far ? 3 : 4, baseColor: leafB, tipColor: leafT, part: 1, tipBase: 0.45, tipScale: 0.5, minY: -10 });
    }
  }
}

// Far detail for any species: keep a share of the small leaf and flower pieces (scaled up about their own base so
// the plant keeps its fullness at a distance), drop the finest twigs, keep everything structural.
export function reduceFoliage(geom, keep = 0.35, grow = 1.45, seed = 1) {
  const idx = geom.index.array, nV = geom.attributes.position.count, pos = geom.attributes.position.array;
  const part = geom.attributes.aPartType?.array, parent = new Int32Array(nV);
  for (let i = 0; i < nV; i++) parent[i] = i;
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]), b2 = find(idx[t + 1]), c = find(idx[t + 2]); parent[b2] = a; parent[c] = a; }
  const isl = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const r = find(idx[t]); let e = isl.get(r);
    if (!e) { e = { tris: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], base: idx[t], part: part ? part[idx[t]] : 1 }; isl.set(r, e); }
    e.tris++;
    for (let k = 0; k < 3; k++) { const v = idx[t + k] * 3; for (let j = 0; j < 3; j++) { e.min[j] = Math.min(e.min[j], pos[v + j]); e.max[j] = Math.max(e.max[j], pos[v + j]); } }
  }
  let h = 0; for (const e of isl.values()) h = Math.max(h, e.max[1]);
  let s = seed >>> 0 || 1; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const scale = new Map();
  for (const [r, e] of isl) {
    const diag = Math.hypot(e.max[0] - e.min[0], e.max[1] - e.min[1], e.max[2] - e.min[2]);
    if (e.part < 0.5) { if (diag > Math.max(0.12, h * 0.07) || e.tris > 60) scale.set(r, 1); continue; }
    if (e.part < 1.5 && e.tris > 160) { scale.set(r, 1); continue; } // a whole frond or fan: keep
    const k = e.part > 1.5 ? Math.min(1, keep * 1.5) : keep;
    if (rnd() < k) scale.set(r, diag > h * 0.45 ? 1 : grow); // long blades keep their length
  }
  const remap = new Int32Array(nV).fill(-1), newIdx = [], order = [];
  for (let t = 0; t < idx.length; t += 3) {
    const r = find(idx[t]); if (!scale.has(r)) continue;
    for (let k = 0; k < 3; k++) { const v = idx[t + k]; if (remap[v] < 0) { remap[v] = order.length; order.push(v); } newIdx.push(remap[v]); }
  }
  const out = new THREE.BufferGeometry();
  for (const name in geom.attributes) {
    const src = geom.attributes[name], n = src.itemSize, arr = new Float32Array(order.length * n);
    for (let i = 0; i < order.length; i++) for (let j = 0; j < n; j++) arr[i * n + j] = src.array[order[i] * n + j];
    if (name === 'position' || name === 'aPetalOffset') {
      for (let i = 0; i < order.length; i++) {
        const v = order[i], r = find(v), g = scale.get(r); if (g === 1) continue;
        if (name === 'aPetalOffset') { for (let j = 0; j < 3; j++) arr[i * 3 + j] *= g; continue; }
        const b0 = isl.get(r).base * 3;
        for (let j = 0; j < 3; j++) arr[i * 3 + j] = pos[b0 + j] + (arr[i * 3 + j] - pos[b0 + j]) * g;
      }
    }
    out.setAttribute(name, new THREE.Float32BufferAttribute(arr, n));
  }
  out.setIndex(newIdx);
  out.computeBoundingSphere();
  return out;
}

// Paint studios: a low groundcover and flower layer drawn around painted plants, so a painted bed reads full
// and alive instead of plants dotted on bark. Instanced 3D blooms with wind sway.
// Flower geometry is lifted from the assembl homepage meadow (agency-home/hero/meadow.js, assembl's own code),
// re-tuned to a NZ palette: rengarenga sprays, koromiko spires, Chatham Island forget-me-not, pūrei/carex sedge,
// mikoikoi stars and a few pōhutukawa-crimson and coneflower accents.
// The layer is visual only. It is derived from engine.plants (so undo, rub out and reset keep it in step)
// and it is not part of the plant list or the cost.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Euler, Vector3, Group } from 'three';
import { LodSet } from './lodInstances.js';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, cameraPosition, clamp, dot, float, max, mix, normalize, positionLocal, positionWorld, pow, sin, smoothstep, time, uniform, vec3 } from 'three/tsl';

const SPECIES = [
  { id: 'rengarenga', kind: 'spray', colA: '#e2ded2', colB: '#fcfaf4', centre: '#e2bd4a', stem: '#335f26', h: [0.30, 0.48], r: 0.024, blooms: 5, leaves: 5, w: 0.15 },
  { id: 'koromiko', kind: 'spire', colA: '#7052a6', colB: '#c2a9ec', centre: '#ede4fa', stem: '#2b5023', h: [0.32, 0.52], r: 0.028, blooms: 3, leaves: 5, w: 0.12 },
  { id: 'koromiko-white', kind: 'spire', colA: '#d9d4e6', colB: '#fbf8ff', centre: '#ffffff', stem: '#2f5526', h: [0.30, 0.46], r: 0.026, blooms: 3, leaves: 5, w: 0.07 },
  { id: 'forgetmenot', kind: 'spray', colA: '#3f6fc4', colB: '#8db8f5', centre: '#f2d862', stem: '#366229', h: [0.18, 0.30], r: 0.022, blooms: 6, leaves: 4, w: 0.13 },
  { id: 'mikoikoi', kind: 'spray', colA: '#efece4', colB: '#ffffff', centre: '#f1c94a', stem: '#3b5f2a', h: [0.26, 0.42], r: 0.02, blooms: 5, leaves: 6, w: 0.09 },
  { id: 'coneflower', kind: 'cosmos', colA: '#c9538a', colB: '#f0a0c4', centre: '#7a3a12', stem: '#335f27', h: [0.38, 0.62], r: 0.04, blooms: 3, leaves: 3, w: 0.08 },
  { id: 'crimson', kind: 'poppy', colA: '#a8121c', colB: '#e2352f', centre: '#3a0a0c', stem: '#335c26', h: [0.32, 0.52], r: 0.038, blooms: 2, leaves: 3, w: 0.05 },
  { id: 'sedge', kind: 'sedge', colA: '#2a4f20', colB: '#6a8f3e', centre: '#9c6832', stem: '#355c25', h: [0.26, 0.44], r: 0.04, blooms: 0, leaves: 9, w: 0.2 },
  { id: 'sedge-bronze', kind: 'sedge', colA: '#5c4220', colB: '#a87a3c', centre: '#c48a40', stem: '#6a4a24', h: [0.26, 0.4], r: 0.04, blooms: 0, leaves: 9, w: 0.11 }
];

function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Geometry: from agency-home/hero/meadow.js (assembl), unchanged in method.
function buildFlower(sp, rand, lite = false) {
  const pos = [], col = [], idx = [];
  const stemC = new Color(sp.stem), leafDark = stemC.clone().multiplyScalar(0.84), leafTip = stemC.clone().lerp(new Color('#6f9640'), 0.46);
  const cA = new Color(sp.colA), cB = new Color(sp.colB), cC = new Color(sp.centre);
  const addV = (x, y, z, c, k) => { pos.push(x, y, z); col.push(c.r, c.g, c.b, k); return pos.length / 3 - 1; };
  const addPetal = (cx, cy, cz, fwd, side, up, len, wid, cup, baseCol, tipCol, droop = 0) => {
    const mid = 0.52, mLift = cup * len, tLift = (cup * 0.45 - droop) * len;
    const mx = cx + fwd.x * len * mid + up.x * mLift, my = cy + fwd.y * len * mid + up.y * mLift, mz = cz + fwd.z * len * mid + up.z * mLift;
    const tx = cx + fwd.x * len + up.x * tLift, ty = cy + fwd.y * len + up.y * tLift, tz = cz + fwd.z * len + up.z * tLift;
    const hw = wid * 0.5, ce = cup * len * 0.45;
    const i0 = addV(cx, cy, cz, baseCol, 1);
    const i1 = addV(mx - side.x * hw + up.x * ce, my - side.y * hw + up.y * ce, mz - side.z * hw + up.z * ce, tipCol, 1);
    const i2 = addV(mx + side.x * hw + up.x * ce, my + side.y * hw + up.y * ce, mz + side.z * hw + up.z * ce, tipCol, 1);
    const i3 = addV(tx, ty, tz, tipCol, 1);
    idx.push(i0, i1, i3, i0, i3, i2);
  };
  const addStem = (ex, ey, ez, r0) => {
    const segs = lite ? 2 : 3, base = pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, bx = ex * t + Math.sin(t * Math.PI) * ex * 0.14, by = ey * t, bz = ez * t + Math.sin(t * Math.PI) * ez * 0.14, r = r0 * (1 - t * 0.45);
      for (let k = 0; k < 3; k++) { const a = k * 2.094; addV(bx + Math.cos(a) * r, by, bz + Math.sin(a) * r, stemC, 0); }
    }
    for (let s = 0; s < segs; s++) for (let k = 0; k < 3; k++) { const a = base + s * 3 + k, b = base + s * 3 + (k + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3); }
  };
  const isSedge = sp.kind === 'sedge';
  const nLeaves = lite ? Math.ceil(sp.leaves * 0.5) : sp.leaves;
  for (let l = 0; l < nLeaves; l++) {
    const yaw = (l / nLeaves) * Math.PI * 2 + (rand() - 0.5) * 0.55;
    const L = isSedge ? 0.85 + rand() * 0.35 : 0.42 + rand() * 0.24, W = (isSedge ? 0.034 : 0.05) * (lite ? 1.6 : 1);
    const base = pos.length / 3, tip = isSedge && rand() < 0.35 ? cC : leafTip;
    for (let s = 0; s <= 3; s++) {
      const t = s / 3, out = Math.sin(t * 1.42) * L * (isSedge ? 0.92 : 0.78), up = t * L * (isSedge ? 0.72 : 0.62) - t * t * L * (isSedge ? 0.38 : 0.26);
      const cx = Math.cos(yaw) * out, cz = Math.sin(yaw) * out, w = W * Math.sin(Math.PI * (0.12 + t * 0.86));
      const px = -Math.sin(yaw) * w, pz = Math.cos(yaw) * w, lc = s === 0 ? leafDark : s === 1 ? (isSedge ? cA : stemC) : (isSedge ? cB.clone().lerp(tip, 0.4) : tip);
      addV(cx + px, up, cz + pz, lc, 0); addV(cx - px, up, cz - pz, lc, 0);
    }
    for (let s = 0; s < 3; s++) { const a = base + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const frame = (tx, tz) => { const up = new Vector3(tx, 1, tz).normalize(), ref = Math.abs(up.x) < 0.8 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1), tU = new Vector3().crossVectors(up, ref).normalize(), tV = new Vector3().crossVectors(up, tU).normalize(); return { up, tU, tV }; };
  const unitR = sp.r / Math.max(0.3, (sp.h[0] + sp.h[1]) * 0.5);
  if (sp.kind === 'cosmos' || sp.kind === 'poppy') {
    const poppy = sp.kind === 'poppy';
    for (let b = 0; b < sp.blooms; b++) {
      const bx = (rand() - 0.5) * 0.28, bz = (rand() - 0.5) * 0.28, by = 0.94 - b * 0.12, br = unitR * (0.9 + rand() * 0.22);
      addStem(bx, by - br * 0.1, bz, 0.008);
      const { up, tU, tV } = frame((rand() - 0.5) * 0.65, (rand() - 0.5) * 0.65), n = poppy ? 5 : 9;
      for (let p = 0; p < n; p++) {
        const a = (p / n) * Math.PI * 2, rad = tU.clone().multiplyScalar(Math.cos(a)).addScaledVector(tV, Math.sin(a));
        const fwd = rad.clone().addScaledVector(up, poppy ? 0.65 : 0.05).normalize(), side = new Vector3().crossVectors(up, rad).normalize(), pUp = new Vector3().crossVectors(side, fwd).normalize();
        addPetal(bx, by, bz, fwd, side, pUp, br, br * (poppy ? 0.85 : 0.4), poppy ? 0.28 : 0.06, cA, cB, poppy ? -0.05 : 0.22);
      }
      const cr = br * 0.3, top = addV(bx + up.x * cr * 0.9, by + up.y * cr * 0.9, bz + up.z * cr * 0.9, cC, 1), ring = [];
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2, rv = tU.clone().multiplyScalar(Math.cos(a) * cr).addScaledVector(tV, Math.sin(a) * cr); ring.push(addV(bx + up.x * cr * 0.15 + rv.x, by + up.y * cr * 0.15 + rv.y, bz + up.z * cr * 0.15 + rv.z, cC, 1)); }
      for (let k = 0; k < 5; k++) idx.push(top, ring[k], ring[(k + 1) % 5]);
    }
  } else if (sp.kind === 'spire') {
    for (let s = 0; s < sp.blooms; s++) {
      const ox = s === 0 ? 0.02 : (rand() - 0.5) * 0.3, oz = s === 0 ? 0.02 : (rand() - 0.5) * 0.3, topY = 0.98 - s * 0.14;
      addStem(ox, topY, oz, 0.009);
      const nf = lite ? 7 : 14;
      for (let f = 0; f < nf; f++) {
        const ft = f / (nf - 1), fy = topY * (0.55 + ft * 0.43), a = f * 2.39996, fl = unitR * (1.1 - ft * 0.55) * (lite ? 1.3 : 1);
        const rad = new Vector3(Math.cos(a), 0, Math.sin(a)), fwd = rad.clone().add(new Vector3(0, 0.35 + ft * 0.45, 0)).normalize(), side = new Vector3(-Math.sin(a), 0, Math.cos(a)), pUp = new Vector3().crossVectors(side, fwd).normalize();
        addPetal(ox * (fy / topY), fy, oz * (fy / topY), fwd, side, pUp, fl, fl * 0.72, 0.2, cA, cA.clone().lerp(cB, ft * 0.75 + 0.15), 0.04);
      }
    }
  } else if (sp.kind === 'spray') {
    for (let b = 0; b < sp.blooms; b++) {
      const bx = (rand() - 0.5) * 0.38, bz = (rand() - 0.5) * 0.38, by = 0.7 + rand() * 0.28, br = unitR * (0.85 + rand() * 0.3);
      addStem(bx, by, bz, 0.006);
      const { up, tU, tV } = frame((rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5);
      const np = lite ? 4 : 5;
      for (let p = 0; p < np; p++) {
        const a = (p / np) * Math.PI * 2, rad = tU.clone().multiplyScalar(Math.cos(a)).addScaledVector(tV, Math.sin(a));
        const fwd = rad.clone().addScaledVector(up, 0.25).normalize(), side = new Vector3().crossVectors(up, rad).normalize(), pUp = new Vector3().crossVectors(side, fwd).normalize();
        addPetal(bx, by, bz, fwd, side, pUp, br, br * (lite ? 0.75 : 0.55), 0.1, cC, cB, 0.02);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('aPart', new Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const n = geo.attributes.normal;
  for (let i = 0; i < n.count; i++) { const nx = n.getX(i) * 0.68, ny = n.getY(i) * 0.55 + 0.45, nz = n.getZ(i) * 0.68, il = 1 / Math.hypot(nx, ny, nz); n.setXYZ(i, nx * il, ny * il, nz * il); }
  return geo;
}

// shared: the studio's shared uniforms (uMonth, uYear, uSunDir, uWindStrength). opts.max: instances per species.
export function createBloomCarpet(scene, shared, { max: cap = 2600, perPlant = 7, nearMesh = true } = {}) {
  const group = new Group(); group.name = 'paint-bloom-carpet';
  const uReveal = uniform(1); // 0..1, the homepage embed grows the layer in
  const meshes = SPECIES.map((sp, si) => {
    const geo = buildFlower(sp, mulberry(31 + si * 31));
    const inst = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    geo.setAttribute('aInst', inst);
    const farGeo = buildFlower(sp, mulberry(31 + si * 31), true);
    farGeo.setAttribute('aInst', new InstancedBufferAttribute(new Float32Array(cap * 4), 4));
    const aInst = attribute('aInst', 'vec4'), aPart = attribute('aPart', 'vec4');
    const mat = new MeshStandardNodeMaterial({ roughness: 0.74, metalness: 0, side: DoubleSide });
    mat.positionNode = Fn(() => {
      const y = positionLocal.y, ph = aInst.z.mul(6.283);
      // season: full Sept to April, small in winter (petals only); growth by years after planting
      const m = shared.uMonth, winter = float(1).sub(smoothstep(float(1.4), float(3.2), m.sub(6.5).abs()));
      const bloomK = float(1).sub(winter.mul(0.85)).mul(aPart.w).add(float(1).sub(aPart.w));
      const grow = mix(float(0.42), float(1), clamp(shared.uYear.sub(1).div(4), 0, 1));
      const rev = smoothstep(aInst.z.mul(0.82), aInst.z.mul(0.82).add(0.18), uReveal);
      const k = grow.mul(rev).mul(bloomK);
      const gust = sin(time.mul(0.85).sub(aInst.x.mul(0.32)).sub(aInst.y.mul(0.2))).mul(0.5).add(0.5);
      const sway = sin(time.mul(1.85).add(ph)).mul(0.03).add(gust.mul(0.05)).mul(y.mul(y)).mul(shared.uWindStrength);
      // instanced already (three r187): scale about this flower's own spot, not the scene origin
      return vec3(positionLocal.x.sub(aInst.x).mul(k).add(aInst.x).add(sway), y.mul(max(k, float(0.001))), positionLocal.z.sub(aInst.y).mul(k).add(aInst.y).add(sway.mul(0.6)));
    })();
    mat.colorNode = Fn(() => {
      const j = aInst.w.mul(0.08), ao = mix(float(0.5), float(1), smoothstep(float(0), float(0.5), positionLocal.y));
      return mix(aPart.xyz.mul(ao), aPart.xyz.mul(vec3(float(1).add(j), float(1).add(j.mul(0.4)), float(1).sub(j))), aPart.w);
    })();
    mat.emissiveNode = Fn(() => {
      const v = normalize(cameraPosition.sub(positionWorld)), back = pow(clamp(dot(v, shared.uSunDir.negate()), 0, 1), float(2.6));
      return aPart.xyz.mul(aPart.w).mul(back.mul(0.18).add(0.03));
    })();
    const mesh = new InstancedMesh(geo, mat, cap);
    mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false;
    group.add(mesh);
    const far = new InstancedMesh(farGeo, mat, cap);
    far.count = 0; far.visible = false; far.frustumCulled = false; far.receiveShadow = true; far.castShadow = false;
    group.add(far);
    if (!nearMesh) { mesh.visible = false; group.remove(mesh); }
    return { sp, mesh, inst, lod: nearMesh ? new LodSet(mesh, far, ['aInst'], cap) : new LodSet(far, null, ['aInst'], cap) };
  });
  const totalW = SPECIES.reduce((a, s) => a + s.w, 0);
  const pickSpecies = r => { let acc = 0; for (let i = 0; i < SPECIES.length; i++) { acc += SPECIES[i].w / totalW; if (r < acc) return i; } return SPECIES.length - 1; };
  scene.add(group);
  const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), sc = new Vector3(), p = new Vector3();

  // plants: engine.plants; plantMap: PLANT_MAP; groundY(x,z); keep(x,z) → false where nothing should grow (paving, water)
  function rebuild(plants, plantMap, groundY, keep = () => true) {
    const counts = new Array(SPECIES.length).fill(0);
    for (const s of meshes) s.lod.clear();
    const v4 = [0, 0, 0, 0];
    for (const pl of plants) {
      const spec = plantMap[pl.speciesId];
      if (!spec) continue;
      const tree = spec.category === 'trees';
      const n = tree ? Math.min(3, perPlant) : perPlant;
      const rand = mulberry(pl.id * 7919 + 13);
      const reach = Math.min(1.15, Math.max(0.55, (spec.radius || 0.4) * (tree ? 0.9 : 1.5)));
      for (let k = 0; k < n; k++) {
        const a = rand() * Math.PI * 2, r = (0.3 + Math.sqrt(rand()) * 0.8) * reach;
        const x = pl.x + Math.cos(a) * r, z = pl.z + Math.sin(a) * r;
        if (!keep(x, z)) continue;
        // bias the mix by what the bed holds: flowers near flowers, sedges near grasses
        let si = pickSpecies(rand());
        if (spec.category === 'grasses' && rand() < 0.45) si = rand() < 0.6 ? 7 : 8;
        if (spec.category === 'flowers' && rand() < 0.35) si = rand() < 0.5 ? 5 : 3;
        const slot = meshes[si];
        if (counts[si] >= cap) continue;
        const i = counts[si]++;
        const h = slot.sp.h[0] + rand() * (slot.sp.h[1] - slot.sp.h[0]);
        e.set((rand() - 0.5) * 0.24, rand() * 6.283, (rand() - 0.5) * 0.24); q.setFromEuler(e);
        sc.set(h * (0.85 + rand() * 0.32), h, h * (0.85 + rand() * 0.32));
        const gy = groundY(x, z) - 0.02;
        m4.compose(p.set(x, gy, z), q, sc);
        v4[0] = x; v4[1] = z; v4[2] = rand(); v4[3] = rand() * 2 - 1;
        slot.lod.push(m4, [v4], x, gy + h * 0.5, z, h * 0.8, nearDist);
      }
    }
    // until the first camera pass, everything shows at full detail
    meshes.forEach((s) => s.lod.update(null, null, 1));
    return counts.reduce((a, b) => a + b, 0);
  }
  // full detail within a few metres, the lighter shape beyond; anything outside the view is skipped
  const nearDist = 7.5;
  function updateLOD(frustum, camPos, scale = 1) { for (const s of meshes) s.lod.update(frustum, camPos, scale); }
  return { group, rebuild, updateLOD, uReveal, setVisible: v => { group.visible = !!v; } };
}

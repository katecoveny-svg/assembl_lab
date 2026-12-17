// Chapter 3: the garden blooms in around the path, a wave that runs ahead of the walker from the jetty to the house.
// This is the seam to the planting studio: it grows whatever planting sits in the group it is given (today the house
// scene's own planting engine, meadow and moss; tomorrow the upgraded paint-studio engine from feat/paint-studios-r4)
// without knowing how that planting was made.
//
// It also owns the planting's frame budget. Whenever the camera or the bloom front has moved, each instanced plant is
// placed again: plants not yet grown, or outside the camera's view, are not drawn at all; trees (pōhutukawa about 17k
// triangles, kōwhai about 10k, since the paint studios' feature natives) switch to lighter copies with distance; dense meadow thins out with distance. The
// lighter trees keep every branch and a share of the leaves and blossoms, each kept one enlarged a little about its own
// centre so the canopy keeps its cover (stochastic leaf LOD).
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

// a lighter copy of a plant: pieces (connected triangles) of more than `keepAbove` triangles stay (trunk, limbs);
// smaller pieces (leaves, blossoms) are kept with probability k and scaled by s about their centre
export function lightPlant(geo, k, s, keepAbove = 8) {
  const idx = geo.index.array, nv = geo.attributes.position.count, nt = idx.length / 3;
  const par = new Int32Array(nv); for (let i = 0; i < nv; i++) par[i] = i;
  const f = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < nt; t++) { const a = f(idx[3 * t]), b = f(idx[3 * t + 1]); par[a] = b; const c = f(idx[3 * t + 2]); par[f(b)] = c; }
  const root = new Int32Array(nv); for (let i = 0; i < nv; i++) root[i] = f(i);
  const triN = new Map(); for (let t = 0; t < nt; t++) { const r = root[idx[3 * t]]; triN.set(r, (triN.get(r) || 0) + 1); }
  const P = geo.attributes.position.array, cen = new Map();
  for (let i = 0; i < nv; i++) { const r = root[i]; let c = cen.get(r); if (!c) cen.set(r, (c = [0, 0, 0, 0])); c[0] += P[3 * i]; c[1] += P[3 * i + 1]; c[2] += P[3 * i + 2]; c[3]++; }
  const keep = new Map(); let pi = 0;
  for (const [r, n] of triN) keep.set(r, n > keepAbove ? 1 : hash(pi++) < k ? s : 0);
  const remap = new Int32Array(nv).fill(-1); let m = 0;
  for (let i = 0; i < nv; i++) if (keep.get(root[i])) remap[i] = m++;
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) {
    if (attr.isInstancedBufferAttribute) continue;
    const sz = attr.itemSize, src = attr.array, dst = new src.constructor(m * sz);
    for (let i = 0; i < nv; i++) { const j = remap[i]; if (j < 0) continue; for (let q = 0; q < sz; q++) dst[j * sz + q] = src[i * sz + q]; }
    if (name === 'position') for (let i = 0; i < nv; i++) {
      const j = remap[i]; if (j < 0) continue; const r = root[i], sc = keep.get(r); if (sc === 1) continue;
      const c = cen.get(r); for (let q = 0; q < 3; q++) dst[j * 3 + q] = c[q] / c[3] + (dst[j * 3 + q] - c[q] / c[3]) * sc;
    }
    out.setAttribute(name, new THREE.BufferAttribute(dst, sz, attr.normalized));
  }
  const ni = []; for (let t = 0; t < nt; t++) { const a = remap[idx[3 * t]]; if (a >= 0) ni.push(a, remap[idx[3 * t + 1]], remap[idx[3 * t + 2]]); }
  out.setIndex(ni); out.computeBoundingSphere();
  return out;
}

export async function makeBloom(root, { width = 7, skip = () => false, inGarden = () => true, low = false, yieldTo = null } = {}) {
  // The coastal garden occupies the future pavilion pad only while the
  // visitor is approaching from the jetty. Keep it out of the room tour.
  const outlook = root.getObjectByName('coastal-outlook');
  const sets = [], singles = [], m4 = new THREE.Matrix4(), v = new THREE.Vector3(), box = new THREE.Box3();
  root.updateMatrixWorld(true);
  // count how many meshes use each per-instance attribute: a shared one (a plant and its leaf cards) keeps one order
  const users = new Map();
  root.traverse((o) => { if (o.isInstancedMesh) for (const a of Object.values(o.geometry.attributes)) if (a.isInstancedBufferAttribute) users.set(a, (users.get(a) || 0) + 1); });
  const meshes = []; root.traverse((o) => { if (o.isMesh && !skip(o)) meshes.push(o); });
  for (const o of meshes) {
    if (o === outlook) continue;
    if (!o.isInstancedMesh) {
      if (!o.geometry) continue;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const r = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z);
      if (r > 6) continue;                                // lawn, moss fields: the ground the planting grows on
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.copy(o.geometry.boundingBox);
      const c = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
      singles.push({ o, p0: o.position.clone(), s0: o.scale.clone(), c, z: c.clone().applyMatrix4(o.matrixWorld).z, last: -1 });
      continue;
    }
    const n = o.count, g = o.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const inst = Object.entries(g.attributes).filter(([, a]) => a.isInstancedBufferAttribute).map(([name, a]) => ({ name, a, base: a.array.slice(0, n * a.itemSize), size: a.itemSize }));
    const shared = inst.some((x) => users.get(x.a) > 1);
    const base = o.instanceMatrix.array.slice(0, n * 16), col = o.instanceColor ? o.instanceColor.array.slice(0, n * 3) : null;
    const pos = new Float32Array(n * 3), rad = new Float32Array(n), z = new Float32Array(n), rank = new Float32Array(n);
    const sc = new THREE.Vector3(), q = new THREE.Quaternion(), c = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      m4.fromArray(base, i * 16); m4.decompose(v, q, sc);
      c.copy(g.boundingSphere.center).applyMatrix4(m4).applyMatrix4(o.matrixWorld);
      pos[3 * i] = c.x; pos[3 * i + 1] = c.y; pos[3 * i + 2] = c.z; rad[i] = g.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z) * 1.15;
      v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); z[i] = inGarden(v.x, v.z) ? v.z : 1e6; rank[i] = hash(i * 7 + 3);
    }
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    // a heavy tree gets lighter copies; a dense small plant thins with distance; a plant sharing data with its cards keeps its order
    const kind = shared ? 'fixed' : tris > 9000 && g.index ? 'tree' : (n > 400 && tris < 600) ? 'meadow' : 'plain';
    const tiers = [o];
    if (kind === 'tree') {
      for (const [k, s] of low ? [[0.16, 2.1], [0.07, 2.9]] : [[0.3, 1.6], [0.12, 2.4]]) {
        if (yieldTo) await yieldTo('light plant');
        const lg = lightPlant(g, k, s);
        for (const x of inst) lg.setAttribute(x.name, new THREE.InstancedBufferAttribute(new Float32Array(x.a.array.length), x.size));
        const lm = new THREE.InstancedMesh(lg, o.material, o.instanceMatrix.count);
        lm.count = 0; lm.castShadow = o.castShadow; lm.receiveShadow = o.receiveShadow; lm.frustumCulled = false; lm.name = (o.name || 'plant') + '-light';
        if (o.instanceColor) lm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(o.instanceColor.array.length), 3);
        o.parent.add(lm); tiers.push(lm);
      }
    }
    for (const tier of tiers) {
      tier.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      tier.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    }
    sets.push({ o, n, kind, base, col, inst, pos, rad, z, rank, tiers, tris, drawn: 0 });
  }

  const grow = (zz, F) => sstep(F - width, F, zz);
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), camP = new THREE.Vector3(), lastCam = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(), dir = new THREE.Vector3();
  const SCALE = [0, 1, 2, 4, 5, 6, 8, 9, 10];
  let lastF = null, lastProj = 0;
  // tree tiers by distance (m); meadow: all within NEAR, a share further out (the kept ones a little larger)
  const T1 = low ? 7 : 9, T2 = low ? 16 : 22, NEAR = low ? 9 : 12, MID = low ? 18 : 25;
  return {
    stats: () => ({ sets: sets.length, instances: sets.reduce((a, b) => a + b.n, 0), trees: sets.filter((x) => x.kind === 'tree').length, meadow: sets.filter((x) => x.kind === 'meadow').length, fixed: sets.filter((x) => x.kind === 'fixed').length, singles: singles.length }),
    update(F, camera, force = false) {
      camera.updateMatrixWorld(); camP.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir);
      if (outlook) {
        const open = sstep(16.5,20.5,camP.z) * (1-sstep(37,49,camP.z));
        outlook.visible = open > .001;
        outlook.scale.y = Math.max(.001,open);
        outlook.position.y = -.35 - (1-open)*.19;
      }
      const projKey = camera.fov * 1000 + (camera.view && camera.view.enabled ? camera.view.offsetX * 7 + camera.view.offsetY * 13 : 0);
      const moved = camP.distanceToSquared(lastCam) > 0.25 || dir.dot(lastDir) < 0.9995 || Math.abs(projKey - lastProj) > 2;
      const grew = lastF === null || Math.abs(F - lastF) > 0.08;
      if (!force && !moved && !grew) return false;
      lastCam.copy(camP); lastDir.copy(dir); lastF = F; lastProj = projKey;
      fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const S of sets) {
        if (S.kind === 'fixed') {
          // per-instance data shared with leaf cards: the order must hold, so only sizes change (not grown = zero size)
          const A = S.o.instanceMatrix.array; let any = false;
          for (let i = 0; i < S.n; i++) { const gr = grow(S.z[i], F), g = gr < 0.002 ? 0.0001 : gr; any = any || gr >= 0.002; for (let j = 0; j < 16; j++) A[i * 16 + j] = S.base[i * 16 + j]; for (const j of SCALE) A[i * 16 + j] *= g; }
          S.o.count = S.n; S.o.instanceMatrix.needsUpdate = true; S.o.visible = any;
          continue;
        }
        const cnt = S.tiers.map(() => 0);
        for (let i = 0; i < S.n; i++) {
          const gr = grow(S.z[i], F);
          if (gr < 0.002) continue;
          sph.center.set(S.pos[3 * i], S.pos[3 * i + 1], S.pos[3 * i + 2]); sph.radius = S.rad[i];
          if (!fr.intersectsSphere(sph)) continue;
          let t = 0, mul = 1;
          const d = sph.center.distanceTo(camP) - S.rad[i] * 0.5;
          if (S.kind === 'tree') t = d < T1 ? 0 : d < T2 ? 1 : 2;
          else if (S.kind === 'meadow' && d > NEAR) { const keep = d < MID ? 0.5 : 0.22; if (S.rank[i] > keep) continue; mul = d < MID ? 1.12 : 1.3; }
          const M = S.tiers[t], k = cnt[t]++, A = M.instanceMatrix.array, g = gr * mul;
          for (let j = 0; j < 16; j++) A[k * 16 + j] = S.base[i * 16 + j];
          for (const j of SCALE) A[k * 16 + j] *= g;
          for (const x of S.inst) { const arr = t === 0 ? x.a.array : M.geometry.attributes[x.name].array; for (let qq = 0; qq < x.size; qq++) arr[k * x.size + qq] = x.base[i * x.size + qq]; }
          if (S.col) { const ca = M.instanceColor.array; ca[k * 3] = S.col[i * 3]; ca[k * 3 + 1] = S.col[i * 3 + 1]; ca[k * 3 + 2] = S.col[i * 3 + 2]; }
        }
        S.tiers.forEach((M, ti) => {
          M.count = cnt[ti]; M.visible = cnt[ti] > 0; M.instanceMatrix.needsUpdate = true;
          if (M.instanceColor) M.instanceColor.needsUpdate = true;
          for (const x of S.inst) (ti === 0 ? x.a : M.geometry.attributes[x.name]).needsUpdate = true;
        });
      }
      for (const e of singles) {
        const g = Math.max(0.0001, grow(e.z, F));
        if (Math.abs(g - e.last) < 1e-4) continue;
        e.last = g;
        e.o.scale.copy(e.s0).multiplyScalar(g);
        v.copy(e.c).multiply(e.s0).applyQuaternion(e.o.quaternion).multiplyScalar(1 - g);
        e.o.position.copy(e.p0).add(v);
        e.o.visible = g > 0.002;
      }
      return true;
    },
  };
}

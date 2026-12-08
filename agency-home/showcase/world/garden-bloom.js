// Chapter 3: the garden blooms in around the path, a wave that runs ahead of the walker from the jetty to the house.
// This is the seam to the planting studio: it grows whatever planting sits in the group it is given (today the house
// scene's own planting engine, meadow and moss; tomorrow the upgraded paint-studio engine from feat/paint-studios-r4)
// without knowing how that planting was made. Instanced plants grow one by one; single plants grow from their base.
// The lawn (anything broader than a few metres) is left as it is.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';

export function makeBloom(root, { width = 7, skip = () => false, inGarden = () => true } = {}) {
  const inst = [], singles = [], m4 = new THREE.Matrix4(), v = new THREE.Vector3(), box = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || skip(o)) return;
    if (o.isInstancedMesh) {
      const n = o.count, base = new Float32Array(o.instanceMatrix.array.subarray(0, n * 16)), z = new Float32Array(n);
      // planting outside the garden (the inlet banks) is always grown: it gets a z the front never reaches
      for (let i = 0; i < n; i++) { m4.fromArray(base, i * 16); v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); z[i] = inGarden(v.x, v.z) ? v.z : 1e6; }
      inst.push({ o, n, base, z, prev: new Float32Array(n).fill(-1) });
      return;
    }
    if (!o.geometry) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const r = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z);
    if (r > 6) return;                                   // lawn, moss fields, beds: the ground the planting grows on
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox);
    const c = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
    const wz = c.clone().applyMatrix4(o.matrixWorld).z;
    singles.push({ o, p0: o.position.clone(), s0: o.scale.clone(), c, z: wz, last: -1 });
  });
  const grow = (z, F) => { const t = Math.min(1, Math.max(0, (z - (F - width)) / width)); return t * t * (3 - 2 * t); };
  let lastF = null;
  return {
    stats: () => ({ instanced: inst.length, instances: inst.reduce((a, b) => a + b.n, 0), singles: singles.length }),
    update(F) {
      if (lastF !== null && Math.abs(F - lastF) < 0.01) return;
      lastF = F;
      for (const e of inst) {
        const arr = e.o.instanceMatrix.array; let changed = false;
        for (let i = 0; i < e.n; i++) {
          const g = Math.max(0.0001, grow(e.z[i], F));
          if (Math.abs(g - e.prev[i]) < 1e-4) continue;
          e.prev[i] = g; changed = true;
          const k = i * 16;
          for (const j of [0, 1, 2, 4, 5, 6, 8, 9, 10]) arr[k + j] = e.base[k + j] * g;
        }
        if (changed) { e.o.instanceMatrix.needsUpdate = true; let any = false; for (let i = 0; i < e.n && !any; i++) any = e.prev[i] > 0.002; e.o.visible = any; }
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
    },
  };
}

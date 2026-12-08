// Paint studios: two-level detail and per-plant culling for instanced plants.
// Each set owns a near and a far InstancedMesh with the same instanced attributes. Items are kept on the CPU; every
// time the camera moves (or the items change) each item is culled against a widened view frustum and written into
// the near mesh when close, the far one otherwise. Only the used part of each buffer is uploaded.
import { Frustum, Matrix4, Sphere, Vector3 } from 'three';

const _f = new Frustum(), _m = new Matrix4(), _s = new Sphere(), _lastP = new Vector3(), _lastQ = [0, 0, 0, 0, 0, 0];

export class LodSet {
  // near / far: InstancedMesh (far may be null: everything stays near). attrs: names of InstancedBufferAttributes on
  // both geometries, e.g. ['aInstVar', 'aInstRoot'].
  constructor(near, far, attrs, cap) {
    this.near = near; this.far = far; this.attrs = attrs; this.cap = cap;
    this.n = 0;
    this.mat = new Float32Array(cap * 16);
    this.data = attrs.map((a) => new Float32Array(cap * near.geometry.attributes[a].itemSize));
    this.sph = new Float32Array(cap * 5); // x, y, z, radius, near distance
  }
  clear() { this.n = 0; }
  // m: Matrix4; vals: arrays matching attrs; x,y,z,r: bounding sphere; nd: switch-to-far distance (0: always far)
  push(m, vals, x, y, z, r, nd) {
    if (this.n >= this.cap) return false;
    const i = this.n++;
    this.mat.set(m.elements, i * 16);
    for (let k = 0; k < this.attrs.length; k++) this.data[k].set(vals[k], i * vals[k].length);
    this.sph.set([x, y, z, r, nd], i * 5);
    return true;
  }
  update(frustum, cam, lodScale = 1) {
    const meshes = this.far ? [this.near, this.far] : [this.near], cnt = [0, 0];
    const outs = meshes.map((mesh) => ({ mat: mesh.instanceMatrix.array, data: this.attrs.map((a) => mesh.geometry.attributes[a].array) }));
    for (let i = 0; i < this.n; i++) {
      const o = i * 5;
      _s.center.set(this.sph[o], this.sph[o + 1], this.sph[o + 2]); _s.radius = this.sph[o + 3];
      if (frustum && !frustum.intersectsSphere(_s)) continue;
      const d = cam ? cam.distanceTo(_s.center) : 0;
      const w = this.far && d > this.sph[o + 4] * lodScale ? 1 : 0;
      const j = cnt[w]++, out = outs[w];
      out.mat.set(this.mat.subarray(i * 16, i * 16 + 16), j * 16);
      for (let k = 0; k < this.attrs.length; k++) {
        const sz = this.data[k].length / this.cap;
        out.data[k].set(this.data[k].subarray(i * sz, i * sz + sz), j * sz);
      }
    }
    meshes.forEach((mesh, w) => {
      mesh.count = cnt[w]; mesh.visible = cnt[w] > 0;
      const up = (attr, size) => { attr.clearUpdateRanges(); if (cnt[w]) attr.addUpdateRange(0, cnt[w] * size); attr.needsUpdate = true; };
      up(mesh.instanceMatrix, 16);
      for (const a of this.attrs) { const at = mesh.geometry.attributes[a]; up(at, at.itemSize); }
    });
    return cnt;
  }
}

// One widened frustum per frame, and a cheap "has the camera moved" test so sets only rebuild when needed.
export function cameraFrustum(camera, widen = 1) {
  camera.updateMatrixWorld(); camera.updateProjectionMatrix?.();
  _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _f.setFromProjectionMatrix(_m);
  if (widen) for (const p of _f.planes) p.constant += widen; // grow every plane outward by `widen` metres
  return _f;
}
export function cameraMoved(camera, eps = 0.02) {
  const q = camera.quaternion, p = camera.position, pm = camera.projectionMatrix.elements;
  const moved = p.distanceToSquared(_lastP) > eps * eps || Math.abs(q.x - _lastQ[0]) + Math.abs(q.y - _lastQ[1]) + Math.abs(q.z - _lastQ[2]) + Math.abs(q.w - _lastQ[3]) > 0.002 || pm[0] !== _lastQ[4] || pm[5] !== _lastQ[5];
  if (moved) { _lastP.copy(p); _lastQ[0] = q.x; _lastQ[1] = q.y; _lastQ[2] = q.z; _lastQ[3] = q.w; _lastQ[4] = pm[0]; _lastQ[5] = pm[5]; }
  return moved;
}

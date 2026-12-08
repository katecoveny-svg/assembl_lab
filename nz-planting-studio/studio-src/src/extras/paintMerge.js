// Paint studios: fewer draw calls. Static meshes that share a material are merged into one mesh (fence bays,
// prop parts). Small pieces stop casting shadows (the contact shadows and the ground read them well enough).
import { Matrix4, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const sig = (g) => Object.keys(g.attributes).sort().join(',') + (g.index ? '|i' : '|n');
// two plain materials with the same settings draw the same: merge across them (node materials: only themselves)
const hex = (c) => (c && c.isColor ? c.getHexString() : '');
const id = (t) => (t ? t.uuid : '');
function matKey(m) {
  if (m.isNodeMaterial || m.onBeforeCompile?.toString().length > 20) return m.uuid;
  return [m.type, hex(m.color), m.roughness, m.metalness, id(m.map), id(m.normalMap), id(m.roughnessMap), id(m.emissiveMap), hex(m.emissive), m.emissiveIntensity,
    m.transparent, m.opacity, m.side, m.vertexColors, m.envMapIntensity, m.alphaTest, m.depthWrite, m.polygonOffset, m.normalScale?.x, m.wireframe].join('|');
}

// Merge the meshes under `root` (relative to root) by material. Meshes with array materials, instanced meshes and
// anything in `keep` are left alone. Returns the number of meshes removed.
export function mergeByMaterial(root, { keep = () => false, minShadowRadius = 0.22 } = {}) {
  root.updateMatrixWorld(true);
  const inv = new Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const pieces = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || keep(o)) return;
    if (!Array.isArray(o.material)) { pieces.push({ o, mat: o.material, geo: o.geometry }); return; }
    // multi-material (e.g. a cylinder with bark sides and a sawn top): one piece per material group
    if (!o.geometry.index || !o.geometry.groups.length) return;
    for (const gr of o.geometry.groups) {
      const sub = o.geometry.clone(); sub.clearGroups();
      sub.setIndex(Array.from(o.geometry.index.array.slice(gr.start, gr.start + gr.count)));
      pieces.push({ o, mat: o.material[gr.materialIndex], geo: sub, split: true });
    }
  });
  for (const pc of pieces) {
    const k = matKey(pc.mat) + '|' + sig(pc.geo) + '|' + pc.o.castShadow + pc.o.receiveShadow;
    (buckets.get(k) || buckets.set(k, []).get(k)).push(pc);
  }
  let removed = 0;
  for (const raw of buckets.values()) {
    if (raw.length < 2 && !raw[0].split) continue;
    const list = raw.map((pc) => pc.o);
    const geos = raw.map((pc) => { const g = pc.geo.clone(); g.applyMatrix4(new Matrix4().multiplyMatrices(inv, pc.o.matrixWorld)); return g; });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    merged.computeBoundingSphere();
    const m = new Mesh(merged, raw[0].mat);
    m.castShadow = list[0].castShadow && merged.boundingSphere.radius > minShadowRadius; m.receiveShadow = list[0].receiveShadow;
    for (const o of list) o.parent?.remove(o);
    root.add(m);
    removed += list.length - 1;
  }
  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.castShadow) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < minShadowRadius) o.castShadow = false; } });
  return removed;
}

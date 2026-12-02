import { BufferAttribute, BufferGeometry, Color, Group, Matrix4, Mesh, MeshStandardMaterial, Scene } from 'three';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// iPhone / iPad AR Quick Look export (.usdz) at true 1:1 metre scale.
// Node and procedural materials are flattened to plain colours (no textures), which keeps
// the file small and avoids canvas/texture conversion failures. Instanced plants are capped.
// USDA is text (~110 bytes per vertex), so the budget keeps the file to roughly 10–15 MB.
const MAX_INSTANCES_PER_MESH = 40;
const MAX_VERTICES = 130000;

function flatColor(mat, obj) {
  if (obj?.userData?.arColor) return new Color(obj.userData.arColor);
  const m = Array.isArray(mat) ? mat[0] : mat;
  if (!m) return new Color(0x9a9a9a);
  if (m.color && m.color.isColor) return m.color.clone();
  return new Color(0x7c8a64);
}

function bakeGeometry(src, matrix) {
  const pos = src.getAttribute('position');
  if (!pos) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos.count * 3), 3));
  for (let i = 0; i < pos.count; i++) g.attributes.position.setXYZ(i, pos.getX(i), pos.getY(i), pos.getZ(i));
  const nrm = src.getAttribute('normal');
  if (nrm) {
    g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm.count * 3), 3));
    for (let i = 0; i < nrm.count; i++) g.attributes.normal.setXYZ(i, nrm.getX(i), nrm.getY(i), nrm.getZ(i));
  }
  const uv = src.getAttribute('uv');
  if (uv) {
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv.count * 2), 2));
    for (let i = 0; i < uv.count; i++) g.attributes.uv.setXY(i, uv.getX(i), uv.getY(i));
  }
  if (src.index) g.setIndex(Array.from(src.index.array));
  g.applyMatrix4(matrix);
  if (!nrm) g.computeVertexNormals();
  return g;
}

function isVisible(o) {
  for (let p = o; p; p = p.parent) if (p.visible === false) return false;
  return true;
}

export async function exportSceneUSDZ(roots) {
  const out = new Scene();
  const group = new Group();
  out.add(group);
  const mats = new Map();
  const matFor = (src, obj) => {
    const m = Array.isArray(src) ? src[0] : src;
    const c = flatColor(m, obj);
    const key = c.getHexString() + (m?.transparent ? 't' : '');
    if (!mats.has(key)) {
      mats.set(key, new MeshStandardMaterial({
        color: c,
        roughness: m?.roughness ?? 0.8,
        metalness: m?.metalness ?? 0,
        transparent: !!m?.transparent,
        opacity: m?.transparent ? Math.max(0.35, m.opacity ?? 1) : 1
      }));
    }
    return mats.get(key);
  };
  let vertices = 0, meshes = 0, skipped = 0;
  const tmp = new Matrix4();
  for (const root of roots.filter(Boolean)) {
    root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh || !isVisible(o) || !o.geometry) return;
      if (o.material && (o.material.isLineBasicMaterial || o.material.blending === 2)) return; // skip helpers and additive overlays
      const count = o.isInstancedMesh ? Math.min(o.count, MAX_INSTANCES_PER_MESH) : 1;
      const vPer = o.geometry.getAttribute('position')?.count || 0;
      const parts = [];
      for (let i = 0; i < count; i++) {
        if (vertices + vPer > MAX_VERTICES) { skipped++; continue; }
        let m = o.matrixWorld;
        if (o.isInstancedMesh) { o.getMatrixAt(i, tmp); m = new Matrix4().multiplyMatrices(o.matrixWorld, tmp); }
        const g = bakeGeometry(o.geometry, m);
        if (!g) continue;
        parts.push(g);
        vertices += vPer;
      }
      if (!parts.length) return;
      const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
      if (parts.length > 1) parts.forEach(p => p.dispose());
      if (!merged) { skipped++; return; }
      group.add(new Mesh(merged, matFor(o.material, o)));
      meshes++;
    });
  }
  const exporter = new USDZExporter();
  const data = await exporter.parseAsync(out, { quickLookCompatible: true });
  out.traverse(o => o.geometry?.dispose());
  return { blob: new Blob([data], { type: 'model/vnd.usdz+zip' }), meshes, vertices, skipped };
}

// A small invented building with NO texture coordinates, as an IFC or Revit export usually is, for the 3D page's world-metre
// UVs (plan-studio/twins/src/twin/worldUV.ts) and its stills: a 12 × 8 m brick box, 6 m tall, a concrete slab, a pale paved
// forecourt and a wide lawn. Nodes carry extras { ifc_class, ifc_name }, materials carry names, as IfcOpenShell writes them.
// Everything is invented. `brickBoxGLB()` returns the bytes; `node make-brick-box.mjs OUT.glb` writes a file for headless stills.
import { writeFileSync } from 'node:fs';

function box(w, h, d) {
  const P = [], N = [], I = [];
  const face = (o, u, v, n) => { const k = P.length / 3; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b); N.push(...n); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  face([x0, 0, z1], [w, 0, 0], [0, h, 0], [0, 0, 1]); face([x1, 0, z0], [-w, 0, 0], [0, h, 0], [0, 0, -1]);
  face([x1, 0, z1], [0, 0, -d], [0, h, 0], [1, 0, 0]); face([x0, 0, z0], [0, 0, d], [0, h, 0], [-1, 0, 0]);
  face([x0, h, z1], [w, 0, 0], [0, 0, -d], [0, 1, 0]); face([x0, 0, z0], [w, 0, 0], [0, 0, d], [0, -1, 0]);
  return { P, N, I };
}
export const BRICK_BOX = { w: 12, d: 8, h: 6 };
export function brickBoxGLB() {
  const meshes = [], nodes = [], materials = [], accessors = [], views = [], chunks = [];
  let offset = 0;
  const push = (arr, target) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4; chunks.push(b, Buffer.alloc(pad)); views.push({ buffer: 0, byteOffset: offset, byteLength: b.length, target }); offset += b.length + pad; return views.length - 1; };
  const mat = (name, rgba) => { materials.push({ name, pbrMetallicRoughness: { baseColorFactor: rgba, metallicFactor: 0, roughnessFactor: 0.8 }, doubleSided: true }); return materials.length - 1; };
  const part = (name, g, material, cls, t) => {
    const pos = new Float32Array(g.P), nor = new Float32Array(g.N), idx = new Uint32Array(g.I), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i + k]); hi[k] = Math.max(hi[k], pos[i + k]); }
    accessors.push({ bufferView: push(pos, 34962), componentType: 5126, count: pos.length / 3, type: 'VEC3', min: lo, max: hi });
    accessors.push({ bufferView: push(nor, 34962), componentType: 5126, count: nor.length / 3, type: 'VEC3' });
    accessors.push({ bufferView: push(idx, 34963), componentType: 5125, count: idx.length, type: 'SCALAR' });
    const a = accessors.length;
    meshes.push({ name, primitives: [{ attributes: { POSITION: a - 3, NORMAL: a - 2 }, indices: a - 1, material }] });   // no TEXCOORD_0, on purpose
    nodes.push({ name: `G${nodes.length}`, mesh: meshes.length - 1, translation: t, extras: { ifc_class: cls, ifc_name: name, ifc_guid: `0Brick${String(nodes.length).padStart(15, '0')}` } });
  };
  const { w, d, h } = BRICK_BOX;
  const brick = mat('Brick - Common', [0.6, 0.35, 0.28, 1]), conc = mat('Concrete - Cast-in-Place', [0.7, 0.7, 0.68, 1]), pave = mat('Paving - Herringbone Clay', [0.6, 0.48, 0.4, 1]);
  const lawn = mat('Lawn', [0.4, 0.5, 0.3, 1]), roof = mat('Metal - Standing Seam', [0.3, 0.3, 0.32, 1]);
  part('Topography: lawn', box(120, 0.02, 90), lawn, 'IFCSITE', [0, -0.02, 0]);
  part('Paving - forecourt', box(w + 6, 0.05, 6), pave, 'IFCBUILDINGELEMENTPROXY', [0, 0, d / 2 + 3]);
  part('Floor: ground', box(w, 0.3, d), conc, 'IFCSLAB', [0, -0.3, 0]);
  part('Basic Wall: brick', box(w, h, d), brick, 'IFCWALLSTANDARDCASE', [0, 0, 0]);
  part('Roof: standing seam', box(w + 0.6, 0.15, d + 0.6), roof, 'IFCROOF', [0, h, 0]);
  const bin = Buffer.concat(chunks);
  const json = { asset: { version: '2.0', generator: 'assembl brick box (invented, no UVs)' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] };
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const ch = (b, t) => { const x = Buffer.alloc(8); x.writeUInt32LE(b.length, 0); x.writeUInt32LE(t, 4); return Buffer.concat([x, b]); };
  return { glb: Buffer.concat([head, ch(js, 0x4e4f534a), ch(bin, 0x004e4942)]), json };
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const out = process.argv[2];
  if (!out) { console.error('usage: node make-brick-box.mjs OUT.glb'); process.exit(1); }
  writeFileSync(out, brickBoxGLB().glb); console.log(`${out} written`);
}

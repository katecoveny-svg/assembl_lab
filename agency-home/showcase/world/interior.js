// The pavilion's furniture on the homepage, taken from Astra's House studio (architecture/house/src) rather than
// rebuilt: interior.mjs gives the lounge (shaped linen sofa with pinched seams, pillows, a draped throw, a braided rug,
// a turned oak table with a stone top and books) and the honed-stone island counter with its real sink cut-out and
// mixer; bentwood.mjs gives the Coastal House bentwood counter stools. They replace the house kit's sofa, coffee table,
// rectangular rug, island top, sink, tap, three counter stools and lounge chair (Kate, 13 Dec 2026: "the furniture is
// broken": stools stacked against the island, the camera passing through the armchair). Franklin (the dog) is not
// loaded any more (main.js): "the dog isn't rigged correctly", and a broken dog is worse than none.
//
// Astra's modules import bare 'three'; the homepage's import map (showcase/index.html) points that at the page's own
// three (r180 WebGPU build), so these are the same classes as everything else on the page. Her MeshStandardMaterials
// become node materials in the WebGPU renderer as usual. Each piece is merged into one mesh per material (about 40
// draws for the lot instead of ~230), and every piece is a child of the house kit's interior group, so it grows in
// with the fit-out and is compiled by the page's background warm-up with the rest of the pavilion (main.js bgWarm).
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { mergeGeometries } from '/pavilion/vendor/BufferGeometryUtils.js';
import { interior } from '/architecture/house/src/interior.mjs?v=20261214r58';
import { coastalKitchen } from '/architecture/house/src/coastal-kitchen.mjs?v=20261213i1';
import { surfaces } from '/architecture/house/src/coastal-surfaces.mjs?v=20261213i1';

const FLOOR = 0.13;   // top of the pavilion's floor slab (house-kit: 12.2 x 0.26 x 6.2 box centred at y 0)
// where the house kit put things (archInteriorGroup space, which is world space)
const SOFA = [-1.75, -4.25], ISLAND = [2.65, -3.55], KITCHEN = [2.585, -3.9];

// a plain timber or painted surface for Astra's builders (the House studio passes its own; this is the same idea:
// a small procedural grain map used as colour and bump)
const finishes = new Map();
function finish(hex, timber = false) {
  const key = hex + ':' + timber;
  if (finishes.has(key)) return finishes.get(key);
  const n = 256, px = new Uint8Array(n * n * 4);
  let seed = 200; const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const t = y + Math.sin(x * 0.04 + y * 0.03) * 1.5 + Math.cos(x * 0.024) * 0.8;
    const g = timber ? Math.sin(t * 1.47) * 18 + Math.sin(t * 3.9) * 14 : Math.sin(x * 0.13 + Math.sin(y * 0.07)) * 6;
    const v = 216 + g + rand() * 35 - 17, i = 4 * (y * n + x);
    px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255;
  }
  const map = new THREE.DataTexture(px, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  if (timber) map.repeat.set(2, 2);
  const m = new THREE.MeshStandardMaterial({ color: hex, map, bumpMap: map, bumpScale: timber ? 0.00045 : 0.012, roughness: 0.76 });
  finishes.set(key, m);
  return m;
}

// one mesh per material: Astra's builders make a mesh per part (a stool is ~30); the page draws each piece in a few calls
function sig(m) {
  const h = (c) => (c ? c.getHexString() : '-'), u = (t) => (t ? t.uuid : '-');
  return [m.type, h(m.color), u(m.map), u(m.bumpMap), m.bumpScale, u(m.alphaMap), m.vertexColors, m.roughness, m.metalness, h(m.emissive), m.emissiveIntensity, m.side, m.transparent, m.opacity, m.depthWrite].join('|');
}
function mergePiece(src, name) {
  src.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(src.matrixWorld).invert(), m4 = new THREE.Matrix4();
  const groups = new Map();
  src.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const k = sig(o.material);
    if (!groups.has(k)) groups.set(k, { mat: o.material, geos: [] });
    const g = o.geometry.clone();
    m4.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(m4);
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a);
    if (!o.material.vertexColors && g.attributes.color) g.deleteAttribute('color');
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.index) { const n = g.attributes.position.count, idx = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
    groups.get(k).geos.push(g);
  });
  const out = new THREE.Group(); out.name = name;
  for (const { mat, geos } of groups.values()) {
    const g = mergeGeometries(geos, false); if (!g) continue;
    for (const x of geos) x.dispose();
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = !mat.transparent; mesh.receiveShadow = true;
    if (mat.transparent) mesh.renderOrder = -1;
    out.add(mesh);
  }
  // the unmerged parts are dropped here: free their buffers
  src.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  return out;
}

// a builder kit for one piece: Astra's add/box/rod, putting meshes into `root`
function kit(root) {
  const add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); root.add(o); return o; };
  const box = (x, y, z, w, h, d, m) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const rod = (a, b, r, m) => {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b);
    const mesh = add(new THREE.CylinderGeometry(r, r, p.distanceTo(q), 18), m, ...p.clone().lerp(q, 0.5).toArray());
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
    return mesh;
  };
  return { add, box, rod };
}
// a direct child of the interior group, placed at its own centre so the fit-out grows it in place
function place(group, piece, x, z) {
  const holder = new THREE.Group(); holder.name = piece.name; holder.position.set(x, FLOOR, z);
  piece.position.set(-x, 0, -z); holder.add(piece);
  group.add(holder);
  return holder;
}

const near = (o, x, y, z, t = 0.02) => Math.abs(o.position.x - x) < t && Math.abs(o.position.y - y) < t && Math.abs(o.position.z - z) < t;

export async function furnish({ H, yieldTo = async () => {}, low = false }) {
  const G = H.archInteriorGroup, stats = { removed: [], pieces: [] };
  // ---- take out the house kit's broken pieces (removed, not hidden: the fit-out assembly sets visibility each frame)
  const drop = (o, why) => { if (o && o.parent) { o.parent.remove(o); stats.removed.push(why); } };
  for (const o of [...G.children]) {
    if (o.isGroup && near(o, -1.75, 0.13, -4.25)) drop(o, 'sofa');
    else if (o.isGroup && near(o, -1.65, 0.15, -2.78)) drop(o, 'coffee table');
    else if (o.isGroup && near(o, 0.32, 0.145, -2.62)) drop(o, 'lounge chair');
    else if (o.isMesh && Math.abs(o.position.x + 1.65) < 0.02 && Math.abs(o.position.z + 3.25) < 0.02 && o.position.y > 0.14 && o.position.y < 0.17) drop(o, 'rug');
    else if (o.isMesh && Math.abs(o.position.y - 0.168) < 0.004 && (near(o, -1.75, 0.168, -4.25) || near(o, -1.65, 0.168, -2.78) || near(o, 0.32, 0.168, -2.62))) drop(o, 'contact shadow');
  }
  const island = G.children.find((o) => o.isGroup && near(o, ISLAND[0], 0.13, ISLAND[1]));
  drop(island, 'island (body, slats, pendant, top, mixer, stools)');
  for (const o of [...G.children]) if (o.isMesh && near(o, 2.65, 0.136, -3.55, 0.01)) drop(o, 'island contact shadow');
  await yieldTo('interior: Astra lounge');

  // ---- Astra's room kit (procedural linen, travertine, braided wool and timber maps, built once and shared)
  const S = { fabric: 'Ivory wool', stone: 'Travertine', timber: 'Oak', mixer: 'Concept' };
  const oak = finish(0xd1b48f, true);
  // the lounge from the Tent House settings (its warm braided rug suits the oak floor); the island from the Coastal
  // House settings (brass mixer)
  {
    const root = new THREE.Group(), k = kit(root);
    // The compact sofa needs the lumbar tucked into the blanket fold.
    // Adjust the parent as a whole so its sewn edge follows it.
    const add = (g, m, x, y, z) => {
      const o = k.add(g, m, x, y, z);
      if (y === .554 && Math.abs(z - SOFA[1] - .242) < .001) {
        o.position.y -= .012;
        o.position.x -= .058;
        o.position.z -= .061;
      }
      return o;
    };
    const room = interior({ ...S, type: 'Waiheke Tent House' }, { ...k, add, finish, oak });
    const b = 2.5, tz = SOFA[1] + 1.28;
    room.lounge(SOFA[0], SOFA[1], b, SOFA[0] - 0.16, tz, 1.22);
    // no cut stems on the table: no plants inside the house on the homepage
    root.traverse((o) => { if (o.name && /^Cut stems/.test(o.name)) o.visible = false; });
    // cushions in warm wool and linen (Kate: the charcoal ones on the ivory sofa looked wrong): the two charcoal
    // pillows become ochre (left) and rust (right) and the pale lumbar becomes oat; same flax weave, same shapes
    root.updateMatrixWorld(true);
    const INK = room.ink.color.getHex(), BONE = room.bone.color.getHex(), wp = new THREE.Vector3();
    root.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.color) return;
      const h = o.material.color.getHex();
      if (h !== INK && h !== BONE) return;
      o.getWorldPosition(wp);
      o.material = o.material.clone();
      o.material.color.setHex(h === BONE ? 0xd9ccb2 : wp.x < SOFA[0] ? 0xb98a45 : 0x9a4a2c);
    });
    stats.pieces.push(['lounge', root.children.length]);
    place(G, mergePiece(root, 'astra-lounge'), SOFA[0], SOFA[1] + 0.6);
  }
  await yieldTo('interior: Astra kitchen');
  {
    // Astra's whole Coastal House kitchen (#603): measured oak veneer joinery wall with tall units, ovens, a recessed
    // travertine splashback with its task-light strip, wall units, open counter styling, the waterfall island in honed
    // travertine with a real sink cut-out and mixer, the linear brass pendant and three bentwood stools. Its 5.44 m run
    // fits the pavilion's kitchen wall exactly (x -0.16 to 5.29, inner face z -6.10, floor to ceiling 3.17 m).
    const root = new THREE.Group(), k = kit(root);
    const KS = { ...S, type: 'Coastal house', width: 10, height: 3.17, length: 6.1675, lights: [1, 0.85, 0.45, 0.9], time: 'Golden hour', pendant: 'Linear', cut: false };
    const room = interior(KS, { ...k, finish, oak });
    const finishesK = surfaces(KS);
    coastalKitchen(KS, { root, room, add: k.add, rod: k.rod, x: KITCHEN[0], z: KITCHEN[1], finishes: finishesK });
    // taken out on the homepage: her area lights (the page keeps one fixed light set: main.js pinLights), the
    // full-width plaster lining and skirting (the pavilion has its own walls and the aquarium beside the kitchen),
    // the olive sprays (no plants inside the house), and the per-material room probe (the page's sky light is used)
    const out = [];
    root.traverse((o) => {
      if (o.isLight) out.push(o);
      else if (o.isMesh) {
        const g = o.geometry, w = g.parameters && g.parameters.width, m = o.material;
        if (g.type === 'RoundedBoxGeometry' && (Math.abs(w - (KS.width - 0.15)) < 1e-6 || Math.abs(w - (KS.width - 0.16)) < 1e-6)) out.push(o);
        else if (m && m.color && (m.color.getHex() === 0x544630 || (m.vertexColors && m.side === THREE.DoubleSide && m.color.getHex() === 0xffffff))) out.push(o);
      }
    });
    for (const o of out) o.parent.remove(o);
    root.traverse((o) => {
      const m = o.isMesh && o.material; if (!m) return;
      if (m.envMap) m.envMap = null;
      // her contact masks are WebGL shader patches (coastal-shade.mjs); the WebGPU renderer does not use them
      delete m.onBeforeCompile; delete m.customProgramCacheKey;
    });
    stats.pieces.push(['kitchen', root.children.length, 'taken out', out.length]);
    place(G, mergePiece(root, 'astra-kitchen'), KITCHEN[0], KITCHEN[1]);
  }
  let meshes = 0, tris = 0;
  for (const o of G.children) if (/^astra-/.test(o.name)) o.traverse((m) => { if (m.isMesh) { meshes++; tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } });
  stats.meshes = meshes; stats.triangles = Math.round(tris);
  return stats;
}

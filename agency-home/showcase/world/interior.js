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
import { RoundedBoxGeometry } from '/pavilion/vendor/RoundedBoxGeometry.js';
import { interior } from '/architecture/house/src/interior.mjs?v=20261215r93';
import { coastalKitchen } from '/architecture/house/src/coastal-kitchen.mjs?v=20261215r93';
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
  const n = 256, px = new Uint8ClampedArray(n * n * 4);
  let seed = 200; const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    // Whole cycles across the tile avoid the pale seam on long boards.
    // Grain flows around slower growth bands, with fine pores in the cut.
    const u = x * Math.PI * 2 / n, v = y * Math.PI * 2 / n;
    const t = v + .049 * Math.sin(2*u + v) + .021 * Math.cos(u - 3*v);
    const pores = Math.max(0, Math.sin(t * 73 + .54 * Math.sin(5*u))) ** 6;
    const g = timber ? Math.sin(13*t + .74*Math.sin(4*t))*11 + Math.sin(32*t)*6 - pores*14
      : Math.sin(5*u + Math.sin(3*v)) * 3;
    const tone = 216 + g + rand() * 35 - 17, i = 4 * (y * n + x);
    px[i] = px[i + 1] = px[i + 2] = tone; px[i + 3] = 255;
  }
  const map = new THREE.DataTexture(new Uint8Array(px.buffer), n, n);
  map.anisotropy = 4;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  if (timber) map.repeat.set(2, 2);
  const m = new THREE.MeshStandardMaterial({ color: hex, map, bumpMap: map, bumpScale: timber ? 0.00045 : 0.00023, roughness: timber ? 0.56 : 0.72 });
  finishes.set(key, m);
  return m;
}

// one mesh per material: Astra's builders make a mesh per part (a stool is ~30); the page draws each piece in a few calls
function sig(m) {
  const h = (c) => (c ? c.getHexString() : '-'), u = (t) => (t ? t.uuid : '-');
  return [m.type, h(m.color), u(m.map), u(m.bumpMap), m.bumpScale, u(m.alphaMap), m.vertexColors, m.roughness, m.metalness, h(m.emissive), m.emissiveIntensity, m.side, m.transparent, m.opacity, m.depthWrite].join('|');
}
// Bake soft ambient occlusion at the fixed contacts in the assembled room.
// The source kitchen uses WebGL-only shader patches. Vertex colour keeps
// the same relief on both backends without a screen-space pass or texture.
function roomContacts(g, mat, kitchen) {
  if (!mat.isMeshStandardMaterial || mat.transparent || mat.emissive?.getHex()) return mat;
  const {position:p,normal:n} = g.attributes;
  let c=g.attributes.color;
  // Upholstery already carries woven colour variation, including its seams.
  const supplied=!!c;
  if (!supplied) {
    if (!kitchen || mat.metalness>.6) return mat;
    // Four normalised bytes keep the vertex stride valid for WebGPU as well
    // as WebGL. Only RGB changes. The fourth byte stays fully opaque.
    c=new THREE.BufferAttribute(new Uint8Array(p.count*4).fill(255),4,true);
    g.setAttribute('color',c);
    mat=mat.clone();
    mat.vertexColors=true;
  }
  const fall=(d,reach)=>Math.max(0,1-Math.abs(d)/reach)**2;
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i), up=n.getY(i);
    let light=1;
    if(kitchen) {
      const x=p.getX(i)-KITCHEN[0], z=p.getZ(i)-KITCHEN[1];
      // Floor bounce dies out beneath plinths and the counter overhang.
      light*=1-.49*fall(y,.27);
      if(z< -1.45 && y<2.6) {
        const rear=z+2.2675;
        if(Math.abs(x)<1.55 && y>.907 && y<1.635 && rear<.62){
          light*=1-.41*fall(y-.92,.14);
          light*=1-.49*fall(1.61-y,.16);
          light*=1-.32*fall(1.5-Math.abs(x),.26);
        }
      } else if(Math.abs(x)<1.54 && z>-.52 && z<.95) {
        if(y<.871 && z<.237) {
          light*=1-.44*fall(.88-y,.23);
          if(z>.184)light*=1-.26*fall(1.48-Math.abs(x),.23);
        }
        if(y>.923 && y<1.04 && z<.49)light*=1-.38*fall(y-.92,.09);
        // Bentwood seat rolls into the darker timber ring under the pad.
        if(z>.41 && y>.505 && y<.682 && up<.45)
          light*=1-.35*fall(y-.573,.081);
      }
    } else {
      const x=p.getX(i)-SOFA[0], z=p.getZ(i)-SOFA[1];
      if(Math.abs(x)<1.267 && z>-.54 && z<.58) {
        light*=1-.27*fall(y-.28,.089);
        const onSeat=fall(y-.461,.122);
        const side=Math.abs(x);
        // Recess at the arm, the centre division and the cushion backs.
        light*=1-onSeat*(.42*fall(side-1.052,.13)+.28*fall(x,.064));
        light*=1-.36*onSeat*fall(z+.148,.32);
        if(y>.43 && z<.335 && side<1.072 && up<.65)
          light*=1-.39*fall(y-.476,.134);
        if(y>.5 && z<.01)light*=1-.28*fall(x,.068);
        if(y<.22)light*=1-.36*fall(y-.133,.095);
      }
    }
    c.setXYZ(i,light*(supplied?c.getX(i):1),light*(supplied?c.getY(i):1),light*(supplied?c.getZ(i):1));
  }
  return mat;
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
    const mesh = new THREE.Mesh(g, roomContacts(g,mat,name==='astra-kitchen'));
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
    // The table foot and the annular edge of the rug need a tighter contact
    // than the existing broad pool of shade. Reuse its shared alpha mask.
    room.shade(SOFA[0]-.16,.016,tz,.62,.62);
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
    // Overlapping penumbras below the toe kick and both stone returns.
    // All use the existing stool mask, so they merge into the same draw.
    const [cx,cz]=KITCHEN;
    for(const side of [-1,1]){
      room.shade(cx+side*1.493,0,cz,.35,1.47,.57);
      room.shade(cx+side*1.49,0,cz+.408,.308,.34,.57);
    }
    for(let j=-2;j<=2;j++)room.shade(cx+j*.552,0,cz+.125,1.73,.646,.57);
    for(let j=-1;j<=1;j++)room.shade(cx+.792*j+.065,0,cz+(j===0 ? .793 : .718),.91,.705,.57);
    // The stool's source footprint already follows its splay and rotation.
    // Stretch a second, slightly offset shadow away from the terrace light.
    for(const o of [...root.children]){
      const g=o.geometry;
      if(g?.type==='PlaneGeometry'&&g.parameters.width===.115&&g.parameters.height===.104)
        room.shade(o.position.x-.027,0,o.position.z-.042,.165,.217,.57);
    }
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

// Work in the finished pavilion's coordinates. Capture these once, *after*
// furnishing and the tank have joined, never from a halfway assembly pose.
const ease = (s, a, b) => {
  const u = Math.min(1, Math.max(0, (s - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

// Fixed pieces in one material share a single draw. Rows give the centre,
// dimensions and optional pitch. UV density stays constant across a run.
function joinery(parent, name, mat, rows, bevel = 0) {
  const parts = rows.map(([x, y, z, w, h, d, pitch = 0]) => {
    const g = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d);
    const { position, normal, uv } = g.attributes;
    for (let i = 0; i < position.count; ++i) {
      const side = Math.abs(normal.getX(i)) > .65, top = Math.abs(normal.getY(i)) > .65;
      const u = side ? z + position.getZ(i) : x + position.getX(i);
      const v = top ? z + position.getZ(i) : y + position.getY(i);
      uv.setXY(i, u * .32, v * .32);
    }
    return g.rotateX(pitch).translate(x, y, z);
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts, false), mat);
  for (const g of parts) g.dispose();
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Hinged back, timber bearer and two rails meet at a common pivot. A thin
// deck-level plane used to intersect both cushions and leave their ends
// hanging. Keep the contact on the terrace even as the backrest rotates.
function sunBeds(fit, wood, metal) {
  const beds = fit.children.filter(o => o.isGroup && Math.abs(o.position.x - 4.85) < .001);
  for (const bed of beds) {
    const linen = bed.children[1]?.material;
    if (!linen) continue;
    for (const part of [...bed.children]) { part.geometry?.dispose(); bed.remove(part); }
    bed.name = 'deck-chaise';
    bed.position.y = .12;
    const rails = [], feet = [];
    for (const x of [-.338, .338]) {
      rails.push([x,.173,0, .056,.083,1.96]);
      for (const z of [-.769,.769]) feet.push([x,.07,z, .045,.14,.072]);
      feet.push([x,.303,-.755, .028,.274,.041,.47]);
    }
    for (let i=0; i<14; i++) rails.push([0,.188,-.92+i*.141,.64,.031,.119]);
    joinery(bed,'deck-rails',wood,rails,.005);
    joinery(bed,'deck-feet',metal,feet,.003);
    const run = .67, hinge = -.273, pitch = .52;
    const z = hinge - Math.cos(pitch)*run/2, y = .26 + Math.sin(pitch)*run/2;
    // Include the back support directly under the linen instead of a plank
    // lying on the deck behind it.
    joinery(bed,'deck-recline',wood,[[0,y-.071,z-.038,.736,.045,run,pitch]],.008);
    joinery(bed,'deck-cushions',linen,[[0,.268,.35,.72,.117,1.23],[0,y,z,.72,.117,run,pitch]],.032);
  }
}

function detailPavilion(H) {
  const {archBaseGroup: base, archWallsGroup: walls, archGlassGroup: glass,
    archRoofGroup: roof, archInteriorGroup: fit} = H;
  const metal = glass.children[0].material;
  const glazing = glass.children.find(o => o.geometry?.type === 'PlaneGeometry').material;
  const wood = roof.children.find(o => o.geometry?.parameters?.height === .06).material;
  const stone = base.children.find(o => near(o, 4.95, -.01, 2.6)).material;
  const charcoal = walls.children.find(o => near(o, -6.65,1.65,-3.4)).material;

  // Ground both cantilevered edges. Extend below grade to meet the cut
  // through the headland, with a recessed charcoal reveal under the lip.
  joinery(base,'deck-plinth',charcoal,[
    [5.244,-.372,2.58,2.734,.51,8.972],[-.6,-.365,-3.4,12.04,.51,6.04],
    [-1.46,-.371,.798,10.415,.49,2.171]
  ]);
  joinery(base,'deck-treads',stone,[
    [5.344,-.004,7.39,2.694,.147,.391],[5.344,-.194,7.591,2.694,.247,.794],
    [5.344,-.429,7.791,2.694,.245,1.203]
  ],.008);
  const joints = [];
  for (let z = .075; z < 7.19; z += .79) {
    const x = z < 2.97 ? 5.637 : 4.958, w = z < 2.97 ? 2.068 : 3.42;
    joints.push([x,.1208,z,w,.001,.005]);
  }
  joinery(base,'deck-joints',charcoal,joints).castShadow = false;
  sunBeds(fit, wood, metal);

  // The east return previously stopped 1.75 m short of the front. Return
  // the glazing into a timber screen with real negative space at the corner.
  joinery(walls,'east-lining',charcoal,[[5.624,1.716,-4.292,.047,3.162,4.412]]);
  const fins = [];
  for (let i=0; i<40; ++i) fins.push([5.687,1.707,-6.391+i*.148,.107,3.126,.084]);
  joinery(walls,'east-screen',wood,fins,.004);
  joinery(glass,'east-jambs',metal,[
    [5.453,1.706,-2.078,.113,3.178,.079],[5.453,1.706,-.35,.113,3.178,.079],
    [5.453,3.271,-1.214,.113,.068,1.78],[5.453,.172,-1.214,.113,.076,1.78],
    [5.35,1.706,-.35,.16,3.178,.079]
  ]);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.67,3.07),glazing);
  pane.name='east-glass'; pane.rotation.y=Math.PI/2; pane.position.set(5.453,1.715,-1.214); glass.add(pane);
  // A folded edge, shadow gap, fascia and fine rain line, in profile.
  joinery(roof,'soffit-fascia',metal,[
    [-.4,3.592,1.365,14.242,.057,.045],[-.4,3.372,1.354,14.242,.041,.036],
    [6.706,3.592,-2.75,.052,.057,8.212],[6.706,3.372,-2.75,.043,.041,8.212]
  ],.004);
  joinery(roof,'soffit-edge',wood,[[-.4,3.318,1.072,13.594,.087,.059]]);

  // The pair on the inside track clears the camera before it crosses the
  // threshold. The open central span is 4.8 m between existing mullions.
  const doors = [];
  for (const side of [-1,1]) {
    const door = new THREE.Group(); door.name = 'sliding-door';
    const x = -.55 + side*1.2;
    door.position.set(x,.175,-.244);
    const light = new THREE.Mesh(new THREE.PlaneGeometry(2.34,3.042),glazing);
    light.position.y = 1.527; door.add(light);
    const grip = -side*1.076;
    joinery(door,'sliding-door-frame',metal,[
      [-1.179,1.532,0,.042,3.064,.071],[1.179,1.532,0,.042,3.064,.071],
      [0,.019,0,2.36,.038,.07],[0,3.045,0,2.36,.038,.07],
      [grip,.97,.059,.027,.41,.026],[grip,.783,.024,.027,.027,.067],
      [grip,1.157,.024,.027,.027,.067]
    ],.003);
    glass.add(door); doors.push({door,x,side});
  }
  return doors;
}

// The exposed kit has an embed mode in which it leaves the whole building
// visible. Play its finished parts here, on the shared native scroll clock.
export function assemblePavilion(H) {
  const {archBaseGroup: base, archWallsGroup: walls, archGlassGroup: glass,
    archRoofGroup: roof, archInteriorGroup: fit, pav} = H;
  const doors = detailPavilion(H);
  const motions = [];
  const schedule = (o, a, b, draw) => {
    const pos = o.position.clone(), scale = o.scale.clone();
    motions.push(s => {
      const t = ease(s,a,b);
      o.visible = t > .0001;
      o.position.copy(pos); o.scale.copy(scale);
      if (t < 1 && o.visible) draw(o,t);
    });
  };
  const rise = (item, t) => {
    item.position.y = .127 + (item.position.y-.127)*t;
    item.scale.y *= t;
  };
  const inPlace = (item,t) => item.scale.multiplyScalar(t);
  const spread = (x) => Math.min(1,Math.max(0,(x+6.9)/13.8));
  for (const item of base.children) {
    if (item.isLight) continue;
    const isPit = item.isGroup || near(item,4.95,.126,5.15);
    if (isPit) schedule(item,.442,.488,inPlace);
    else {
      const delay = .027*Math.min(1,Math.max(0,(item.position.z+3.4)/11.3));
      schedule(item,.112+delay,.169+delay,(o,t)=>{o.position.y -= .565*(1-t);});
    }
  }
  for (const item of walls.children) {
    if (item.isLight) continue;
    if (item.isGroup) {
      schedule(item,.403,.457,inPlace);
      continue;
    }
    const lag = item.name === 'east-screen' ? .092 : .068*spread(item.position.x);
    schedule(item,.169+lag,.258+lag,rise);
  }
  for (const item of glass.children) {
    const lag = .028*spread(item.position.x);
    schedule(item,.284+lag,.343+lag,rise);
  }
  for (const item of roof.children) {
    if (item.isLight) continue;
    const chimney = item.position.y > 3.82 || near(item,-4.65,3.50,-6.45);
    const lag = chimney ? .064 : .028*spread(item.position.x);
    schedule(item,.347+lag,.406+lag,(o,t)=>{
      // Timber and standing seams land in sequence, the flue seats last.
      o.position.y += (chimney ? .66 : 1.58)*(1-t);
      o.scale.x *= Math.min(1, t*2.1);
      o.scale.z *= Math.min(1, t*2.1);
    });
  }
  for (const item of fit.children) {
    if (item.isLight) continue;
    const lag = .035*spread(item.position.x);
    schedule(item,.423+lag,.465+lag,inPlace);
  }

  // A temporary site surface closes the cut below the pool before any
  // concrete arrives. Profile boards match the slab corners in metres.
  const site = new THREE.Group(); site.name='setout'; pav.add(site);
  const timber = walls.getObjectByName('east-screen').material;
  const posts = [], string = [];
  for (const x of [-6.7,5.5]) for (const z of [-6.5,-.3]) {
    const b = z === -.3 ? 1 : -1;
    for (const dx of [-.425,.425]) posts.push([x+dx,.357,z+.53*b,.068,.802,.068]);
    posts.push([x,.642,z+.5*b,.978,.132,.038]);
    string.push([x,.724,z+.5*b,.018,.018,1.03]);
  }
  for (const z of [-6.5,-.3]) string.push([-.6,.721,z,12.64,.024,.024]);
  for (const x of [-6.7,5.5]) string.push([x,.721,-3.4,.024,.024,7.25]);
  const boards=joinery(site,'setout-timber',timber,posts);
  const lines=joinery(site,'setout-lines',new THREE.MeshBasicMaterial({color:0xffe6ab}),string);
  // Carry the neighbouring turf and its exact UV projection over the cut,
  // including one ring of sloped edge vertices on both terrain grids.
  const turf = new THREE.PlaneGeometry(12.06,7.08,16,8)
    .rotateX(-Math.PI/2).translate(-1.51,-.343,4.51);
  const { position, uv } = turf.attributes;
  for (let i=0; i<position.count; i++) {
    uv.setXY(i, .5+position.getX(i)/84, .5-(position.getZ(i)-6)/72);
  }
  const cap = new THREE.Mesh(turf,H.headland.material);
  cap.name='setout-ground'; cap.receiveShadow=true; pav.add(cap);
  site.position.y=-.35;
  let previous = -1;
  return {
    count: motions.length,
    update(s,p) {
      if (s !== previous) {
        previous=s;
        site.visible=s>.075 && s<.233;
        site.scale.y = Math.max(.0001,ease(s,.075,.11)*(1-ease(s,.188,.233)));
        boards.visible=site.visible;
        lines.visible=s>.102 && s<.185;
        lines.scale.x=Math.max(.0001,ease(s,.102,.123));
        cap.visible=s<.149;
        cap.position.y=-3.15*ease(s,.127,.149);
        base.visible=s>.112; walls.visible=s>.169; glass.visible=s>.284;
        roof.visible=s>.347; fit.visible=s>.423;
        for (const motion of motions) motion(s);
      }
      const open=ease(p,.582,.659);
      for (const {door,x,side} of doors) door.position.x=x+side*2.404*open;
      return open;
    }
  };
}

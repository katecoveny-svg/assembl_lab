// Astra's planting on the homepage. The plants are the Garden & pool studio's own (lab /nz-planting-studio/garden-pool/):
// shared/garden/plants.mjs builds each specimen as one indexed mesh with vertex colours (real trunks with furrowed bark,
// folded leaves, flower racemes, no cut-out cards), and the studio's border.mjs adds the arching Carex sedge. They are
// imported, not copied: the import map in showcase/index.html points their bare 'three' at the homepage's own three.
//
// What this file adds for the homepage:
//   - node materials that reproduce the studio's GLSL touches (onBeforeCompile does not run in WebGPURenderer): the bark
//     grain and lichen on wood, the soft height shading on leaves, light through thin leaves toward the sun, wind
//   - one toetoe in the same style (the studio has none): a tussock of fine arching blades and feathery plumes
//   - levels of detail: each specimen at full detail near the eye, with leaves thinned by distance (whole leaves are
//     dropped, never cut), and the far level standing in for every plant in the water's mirror and the shadow pass
//   - instancing: one draw per species, per variant, per level; plants outside the view are skipped
//   - the camera corridor and the house keep-out, as world/flora-real.js does
//
// Used by main.js: createAstraFlora(), adopt() plants from the house scene's planting engine and the sandbox beds,
// clearCorridor(), update() each frame.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { plant } from '/shared/garden/plants.mjs';
import { borderStock } from '/nz-planting-studio/garden-pool/src/border.mjs';

const { Fn, If, attribute, vec2, vec3, float, fract, floor, dot, mix, smoothstep, clamp, max, min, pow, sin, normalize, positionLocal, positionWorld, cameraPosition, uniform } = THREE.TSL;

const MIRROR_LAYER = 4;   // world/water.js: the mirror's camera draws layer 4 only (the shadow cameras see it too)
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash1 = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const rnd = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

// ---------------------------------------------------------------- the studio's shading, in TSL
// plants.mjs: hashB / grainB, the same value noise in the plant's own frame
const hashB = Fn(([p]) => {
  const a0 = fract(vec3(p.x, p.y, p.x).mul(vec3(0.103, 0.113, 0.137)));
  const a = a0.add(dot(a0, vec3(a0.z, a0.x, a0.y).add(19.19)));
  return fract(a.x.add(a.y).mul(a.z));
});
const grainB = Fn(([p]) => {
  const i = floor(p), f0 = fract(p), f = f0.mul(f0).mul(float(3.0).sub(f0.mul(2.0)));
  const a = hashB(i), b = hashB(i.add(vec2(1, 0))), c = hashB(i.add(vec2(0, 1))), d = hashB(i.add(vec2(1, 1)));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
});

function plantMaterial(ru, U, { roughness = 0.79, sedge = false } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness, metalness: 0 });
  m.name = sedge ? 'astra-sedge' : 'astra-plant';
  const p = positionLocal;
  const wood = sedge ? float(0) : attribute('wood', 'float');
  // wind: the leaves move, the wood does not. Sedge blades carry their own flex (border.mjs), plants sway with height.
  m.positionNode = Fn(() => {
    const q = positionLocal.toVar();
    const ph = U.time.mul(1.55).add(positionWorld.x.mul(1.7)).add(positionWorld.z.mul(0.91));
    if (sedge) {
      const flex = attribute('flex', 'vec2');
      const o = flex.x.mul(sin(ph).mul(0.019).add(sin(ph.mul(2.9).add(flex.y)).mul(0.006)));
      q.x.addAssign(o); q.z.addAssign(o.mul(0.38));
    } else {
      const h = clamp(q.y.div(1.3), 0.0, 1.0);
      const o = float(1.0).sub(wood).mul(h.mul(h)).mul(sin(ph).mul(0.016).add(sin(ph.mul(2.3).add(q.x.mul(3.0))).mul(0.006))).mul(U.gust);
      q.x.addAssign(o); q.z.addAssign(o.mul(0.6));
    }
    return q;
  })();
  const col = attribute('color', 'vec3');
  m.colorNode = Fn(() => {
    const c = col.toVar();
    if (sedge) return c;
    If(wood.greaterThan(0.5), () => {
      // bark: blotches, furrow grain, flecks, dark fissures and pale lichen (plants.mjs, isBark branch)
      const uv0 = vec2(p.x.add(p.z.mul(0.66)), p.y.add(p.z.mul(0.27)));
      const blotch = grainB(uv0.mul(9.0)).mul(0.52).add(grainB(uv0.mul(27.0)).mul(0.31)).add(grainB(uv0.mul(97.0)).mul(0.17));
      const grain = grainB(uv0.mul(vec2(220.0, 53.0)).add(blotch.mul(3.0)));
      const fleck = grainB(uv0.mul(510.0));
      c.mulAssign(float(0.53).add(blotch.mul(0.69)).add(grain.mul(0.32)).add(fleck.mul(0.24)));
      c.mulAssign(float(1.0).sub(smoothstep(0.67, 0.78, blotch.add(grain.mul(0.08))).mul(0.49)));
      c.assign(mix(c, vec3(0.51, 0.54, 0.405), smoothstep(0.66, 0.77, float(1.0).sub(blotch)).mul(0.53)));
    }).Else(() => {
      c.mulAssign(float(0.75).add(clamp(p.y, 0.0, 1.0).mul(0.27)).add(grainB(vec2(p.x, p.z).mul(31.0)).mul(0.14)));
    });
    return c;
  })();
  // light through thin leaves, seen looking toward the sun (the studio's warm transmission lobe), never on wood
  const V = normalize(cameraPosition.sub(positionWorld));
  const g = pow(max(dot(V, ru.sunDir.negate()), 0.0), 3.0);
  const tissue = float(1.0).sub(wood).mul(min(float(1.0), p.y.mul(2.0)));
  m.emissiveNode = col.mul(vec3(0.85, 1.0, 0.47)).mul(g.mul(0.43).add(0.05)).mul(tissue).mul(ru.day).mul(sedge ? 0.5 : 0.62);
  return m;
}

// ---------------------------------------------------------------- toetoe, in the studio's style
// Austroderia: a tussock of long, narrow, arching blades (olive, paler at the margins and tips) and, in summer, tall
// culms with feathery cream plumes that lean and droop to one side. One indexed mesh, vertex colours, no cards.
function toetoe(seed) {
  const rand = rnd(Math.imul(seed + 71, 9301)), xyz = [], rgb = [], index = [], woody = [];
  const { sin, cos, PI } = Math;
  const vertex = (x, y, z, c, l) => { woody.push(0); xyz.push(x, y, z); rgb.push(c.r * l, c.g * l, c.b * l); return xyz.length / 3 - 1; };
  const join = (i, j, k, l) => index.push(i, j, k, k, j, l);
  // blades: integrated so each keeps its length as the tip falls
  for (let i = 0; i < 150; i++) {
    const u = i / 150, a = i * 2.39996 + rand() * 0.5, mature = Math.sqrt(rand());
    const reach = (1.05 + 0.6 * rand()) * (0.75 + 0.3 * mature), lean = 0.1 + 0.55 * mature + 0.15 * rand(), bend = 0.6 + 1.3 * mature + 0.4 * rand();
    const width = 0.0085 + 0.004 * rand(), root = 0.16 * mature;
    let x = root * cos(a), y = 0, z = root * sin(a);
    const base = new THREE.Color(0x4f6430).lerp(new THREE.Color(0x7d8a3c), rand() * 0.6), tip = new THREE.Color(rand() < 0.4 ? 0xb8a35a : 0x93a052);
    const fade = 0.62 + 0.55 * rand();
    for (let j = 0; j <= 10; j++) {
      const t = j / 10, th = lean + bend * t ** 1.4;
      if (j) { x += cos(a) * sin(th) * reach / 10; z += sin(a) * sin(th) * reach / 10; y = Math.max(0.01, y + cos(th) * reach / 10); }
      const w = width * (1 - t ** 2.6), sx = -sin(a) * w, sz = cos(a) * w;
      const c = base.clone().lerp(tip, t * t);
      const n = vertex(x - sx, y, z - sz, c, (0.22 + 0.86 * Math.sqrt(t)) * fade * 0.94);
      vertex(x + sx, y + w * 0.35, z + sz, c, (0.3 + 0.95 * Math.sqrt(t)) * fade);
      if (j) join(n - 2, n - 1, n, n + 1);
    }
  }
  // culms and plumes
  const side = rand() * PI * 2, culms = 5 + Math.floor(rand() * 3);
  const stalk = new THREE.Color(0xb9ad80), cream = new THREE.Color(0xeee3c4), blush = new THREE.Color(0xd9c3a0);
  for (let k = 0; k < culms; k++) {
    const a = side + (rand() - 0.5) * 1.6, h = 2.1 + 0.7 * rand(), lean = 0.18 + 0.2 * rand();
    const pt = (t) => new THREE.Vector3(cos(a) * lean * h * t * t * 0.5 + 0.05 * cos(k * 2.4), h * t, sin(a) * lean * h * t * t * 0.5 + 0.05 * sin(k * 2.4));
    // the culm: a thin tapered stem of 5 sides
    for (let j = 0; j < 8; j++) {
      const p0 = pt(j / 8 * 0.78), p1 = pt((j + 1) / 8 * 0.78), r0 = 0.0065 * (1 - j / 10), r1 = 0.0065 * (1 - (j + 1) / 10);
      const s = xyz.length / 3;
      for (let m = 0; m < 5; m++) {
        const b = m / 5 * PI * 2, dx = cos(b), dz = sin(b), l = 0.75 + 0.3 * dx;
        vertex(p0.x + dx * r0, p0.y, p0.z + dz * r0, stalk, l); vertex(p1.x + dx * r1, p1.y, p1.z + dz * r1, stalk, l);
        const i0 = s + m * 2, i1 = s + ((m + 1) % 5) * 2; join(i0, i0 + 1, i1, i1 + 1);
      }
    }
    // the plume: a nodding rachis with many fine drooping branchlets, denser and longer near the middle
    const top = pt(0.78), dir = new THREE.Vector3(cos(a), 0, sin(a)), len = 0.55 + 0.25 * rand();
    const rach = (t) => top.clone().addScaledVector(dir, len * 0.55 * t * t).add(new THREE.Vector3(0, len * (t - 0.62 * t * t), 0));
    const tone = cream.clone().lerp(blush, rand() * 0.5);
    for (let f = 0; f < 90; f++) {
      const t = 0.04 + 0.94 * (f / 90), o = rach(t), b = f * 2.39996 + rand() * 0.6;
      const L = (0.09 + 0.2 * Math.sin(PI * Math.min(1, t * 1.15)) ** 0.8) * (0.8 + 0.4 * rand());
      const out = new THREE.Vector3(cos(b) * 0.55, 0, sin(b) * 0.55).addScaledVector(dir, 0.6);
      const w = 0.0055 + 0.004 * rand(), lt = 0.85 + 0.35 * rand();
      let prev = -1;
      for (let s = 0; s <= 3; s++) {
        const u = s / 3, q = o.clone().addScaledVector(out, L * u).add(new THREE.Vector3(0, -L * (0.25 + 0.95 * u * u), 0));
        const ww = w * (1 - 0.6 * u), wx = -out.z * ww, wz = out.x * ww;
        const n = vertex(q.x - wx, q.y, q.z - wz, tone, lt * (0.62 + 0.45 * u));
        vertex(q.x + wx, q.y + ww * 0.6, q.z + wz, tone, lt * (0.7 + 0.5 * u));
        if (prev >= 0) join(prev, prev + 1, n, n + 1);
        prev = n;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.setAttribute('wood', new THREE.Float32BufferAttribute(woody, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- levels of detail: drop whole leaves, never cut them
// Each leaf, blade, floret and limb is its own connected piece of the index buffer. Far levels keep every woody piece
// and a share of the rest, chosen by a hash so the thinning is even across the crown.
function thin(geo, keep, seed = 1) {
  if (keep >= 1) return geo;
  const idx = geo.index.array, n = geo.attributes.position.count, parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]), b = find(idx[t + 1]), c = find(idx[t + 2]); parent[b] = a; parent[find(c)] = a; }
  const wood = geo.attributes.wood ? geo.attributes.wood.array : null;
  const out = [];
  for (let t = 0; t < idx.length; t += 3) {
    const r = find(idx[t]);
    if ((wood && wood[idx[t]] > 0.5) || hash1(r * 0.731 + seed, r * 0.137) < keep) out.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
  g.setIndex(out);
  return g;
}

// ---------------------------------------------------------------- species
// kind: how the stock is built; size: the studio's scale at maturity times this; lod: [near, mid] distances (m);
// thin: the share of leaves kept at the near, mid and far levels; cast: tall enough to show in the water's mirror and
// to throw a shadow anyone sees (low plants get no stand-in at all)
const SPECIES = {
  ti: { make: (s) => [plant('Tī kōuka', s, 7, 12)], seeds: [3, 14], lod: [18, 40], lodLow: [10, 26], thin: [1, 0.5, 0.22], mat: 'plant', cast: true },
  harakeke: { make: (s) => [plant('Harakeke', s, 7, 12)], seeds: [5, 9], lod: [9, 22], lodLow: [5, 14], thin: [1, 0.42, 0.15], mat: 'plant', cast: true },
  toetoe: { make: (s) => [{ geometry: toetoe(s), local: new THREE.Matrix4() }], seeds: [4, 11], lod: [9, 22], lodLow: [5, 14], thin: [1, 0.4, 0.14], mat: 'plant', cast: true },
  sedge: { make: (s) => borderStock('Carex testacea', s, 12, { value: 0 }), seeds: [12], lod: [7, 16], lodLow: [4, 10], thin: [0.55, 0.22, 0.08], mat: 'sedge', cast: false },
  hebe: { make: (s) => [plant('Hebe', s, 7, 12)], seeds: [13], lod: [7, 16], lodLow: [4, 10], thin: [0.5, 0.24, 0.1], mat: 'plant', cast: false },
};

export function createAstraFlora({ rig, low = false } = {}) {
  const group = new THREE.Group(); group.name = 'astra-flora';
  group.layers.set(1);   // water.js markMirror leaves this subtree alone: the stand-ins carry the mirror's layer themselves
  const U = { time: uniform(0), gust: uniform(1) };
  const MAT = { plant: plantMaterial(rig.u, U), sedge: plantMaterial(rig.u, U, { roughness: 0.78, sedge: true }) };
  const sets = new Map();
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), box = new THREE.Box3();

  // the studio's parts for one variant: geometry (at the studio's scale, its own transform folded into `local`)
  function stock(S, seed) {
    return S.make(seed).map((part) => {
      if (part.isMesh) { part.updateMatrix(); const out = { geometry: part.geometry, local: part.matrix.clone() }; part.material.dispose(); return out; }
      if (part.material && part.material.dispose) part.material.dispose();
      return { geometry: part.geometry, local: part.local.clone() };
    });
  }
  function makeMesh(geo, mat, cap, name) {
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.name = name; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = !low;
    mesh.userData.tris = geo.index.count / 3;
    group.add(mesh);
    return mesh;
  }
  function prepare(id, cap) {
    if (sets.has(id)) return sets.get(id);
    const S = SPECIES[id], mat = MAT[S.mat];
    const variants = S.seeds.slice(0, low ? 1 : S.seeds.length).map((seed, v) => {
      const parts = stock(S, seed);
      let r = 0, h = 0;
      for (const { geometry: g, local } of parts) { g.computeBoundingBox(); box.copy(g.boundingBox).applyMatrix4(local); h = Math.max(h, box.max.y); r = Math.max(r, box.max.x, -box.min.x, box.max.z, -box.min.z); }
      const tiers = S.thin.map((k, t) => (low && t === 0 ? [] : parts.map((pt, i) => ({ mesh: makeMesh(thin(pt.geometry, k, seed + i), mat, cap, `astra-${id}-${v}-${t}`), local: pt.local }))));
      const proxy = !S.cast ? [] : parts.map((pt, i) => {
        const mesh = makeMesh(thin(pt.geometry, Math.min(S.thin[2], 0.09), seed + 7 + i), mat, cap, `astra-${id}-${v}-standin`);
        mesh.layers.set(MIRROR_LAYER); mesh.castShadow = !low; mesh.receiveShadow = false;
        return { mesh, local: pt.local };
      });
      return { tiers, proxy, r, h };
    });
    const set = { id, S, variants, plants: [], cap, dirty: true };
    sets.set(id, set);
    return set;
  }

  let houseBox = null, ground = null;
  /** add a plant: x, y (ground), z, scale (studio size = 1), turn, variant */
  function add(id, x, y, z, sc, rot = hash1(x, z) * 6.2832, v = -1) {
    const set = sets.get(id); if (!set || set.plants.length >= set.cap) return false;
    const vi = v >= 0 ? v % set.variants.length : Math.floor(hash1(x + 3.1, z - 1.7) * set.variants.length) % set.variants.length;
    const V = set.variants[vi], r = V.r * sc, h = V.h * sc;
    // a crown may not reach into the house: a plant whose crown would is moved straight out from the nearest wall until
    // it clears (at most 2.5 m, standing on the ground there), or else left out
    const hit = (x, z) => houseBox && x + r * 0.8 > houseBox.min.x && x - r * 0.8 < houseBox.max.x && z + r * 0.8 > houseBox.min.z && z - r * 0.8 < houseBox.max.z;
    if (hit(x, z)) {
      const out = [[houseBox.max.x + r * 0.8 + 0.05 - x, 0], [houseBox.min.x - r * 0.8 - 0.05 - x, 0], [0, houseBox.max.z + r * 0.8 + 0.05 - z], [0, houseBox.min.z - r * 0.8 - 0.05 - z]]
        .sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
      if (!ground || Math.hypot(...out) > 2.5) { set.keptOut = (set.keptOut || 0) + 1; return false; }
      x += out[0]; z += out[1]; y = ground(x, z) - 0.03; set.moved = (set.moved || 0) + 1;
    }
    set.plants.push({ x, y, z, sc, rot, v: vi, r, h, cut: false });
    set.dirty = true;
    return true;
  }

  /**
   * Take plants over. from: 'planting' (the house scene's engine: its plants of these species and their meshes), or
   * 'sandbox' (world/garden-arrival.js beds: InstancedMeshes named sandbox-<species>-<variant>). map: their id -> [ours,
   * height]: for the planting engine, the height at its scale 1 (m); for the sandbox, a factor on the plant's own height
   */
  // the studio's plant at size 1, as a height: plants are sized to the height they replace
  const sizeFor = (id, target) => { const set = sets.get(id), h = set.variants.reduce((a, V) => a + V.h, 0) / set.variants.length; return Math.min(1.6, Math.max(0.45, target / h)); };
  function adoptPlanting(P, map) {
    const ids = Object.keys(map), mine = new Set(ids);
    const taken = P.plants.filter((p) => mine.has(p.speciesId));
    P.plants = P.plants.filter((p) => !mine.has(p.speciesId));
    for (const id of ids) prepare(map[id][0], 700);
    let n = 0;
    for (const p of taken) { const [to, H] = map[p.speciesId]; if (add(to, p.x, P.groundFn(p.x, p.z) - 0.03, p.z, sizeFor(to, H * p.scale), p.rotY)) n++; }
    for (const id of ids) { const pool = P.speciesMeshes.get(id); if (pool) { pool.mesh.count = 0; pool.mesh.removeFromParent(); for (const em of pool.extraMeshes) { em.count = 0; em.removeFromParent(); } } }
    // later additions (the paint tool) come here too
    const add0 = P.addFeatureGroup.bind(P);
    P.addFeatureGroup = (speciesId, positions, range) => {
      if (!mine.has(speciesId)) return add0(speciesId, positions, range);
      const [to, H] = map[speciesId];
      for (const [x, z, sc] of positions) add(to, x, P.groundFn(x, z) - 0.03, z, sizeFor(to, H * (sc || 1)));
    };
    return n;
  }
  function adoptSandbox(root, map) {
    const gone = [], e = new THREE.Vector3(), qq = new THREE.Quaternion(), ss = new THREE.Vector3(), eu = new THREE.Euler();
    root.traverse((o) => {
      if (!o.isInstancedMesh) return;
      const m = /^sandbox-(.+)-(\d)(-bloom)?$/.exec(o.name || ''); if (!m || !map[m[1]]) return;
      gone.push(o);
      if (m[3]) return;   // the bloom shares its foliage's matrices
      const [to, k] = map[m[1]];
      prepare(to, 700);
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const gh = o.geometry.boundingBox.max.y;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4); m4.decompose(e, qq, ss); eu.setFromQuaternion(qq, 'YXZ');
        if (ss.y < 1e-3) continue;
        add(to, e.x, e.y + 0.055, e.z, sizeFor(to, gh * ss.y * k), eu.y);
      }
    });
    for (const o of gone) { o.count = 0; o.removeFromParent(); }
    return gone.length;
  }

  /** leave out any tall plant the camera's path passes through (eye: Vector3 list; m: margin in metres) */
  function clearCorridor(eye, m = 0.35) {
    let cut = 0;
    for (const set of sets.values()) for (const pl of set.plants) {
      if (pl.h < 1.0 || pl.cut) continue;
      const r = pl.r + m, r2 = r * r, y0 = pl.y - m, y1 = pl.y + pl.h + m;
      for (const e of eye) {
        if (e.y < y0 || e.y > y1) continue; const dx = e.x - pl.x, dz = e.z - pl.z; if (dx * dx + dz * dz >= r2) continue;
        pl.cut = true; cut++; set.dirty = true; break;
      }
    }
    return cut;
  }

  // ---------------------------------------------------------------- per frame
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), camP = new THREE.Vector3(), lastCam = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(), dir = new THREE.Vector3();
  let lastKey = '', counts = { near: 0, mid: 0, far: 0, hidden: 0 };
  const write = (part, k, pl, g) => {
    q4.setFromAxisAngle(UP, pl.rot); p3.set(pl.x, pl.y, pl.z); s3.setScalar(pl.sc * g);
    m4.compose(p3, q4, s3).multiply(part.local); m4.toArray(part.mesh.instanceMatrix.array, k * 16);
  };
  const flush = (mesh, n) => { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = true; };
  function update({ camera, dt = 0, front = -1e9, width = 7, grows = null }) {
    U.time.value += dt;
    camera.updateMatrixWorld(); camP.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir);
    const projKey = camera.fov * 1000 + camera.aspect * 31 + (camera.view && camera.view.enabled ? camera.view.offsetX * 7 + camera.view.offsetY * 13 : 0);
    const key = `${Math.round(front * 8)}|${Math.round(projKey)}`;
    const moved = camP.distanceToSquared(lastCam) > 0.09 || dir.dot(lastDir) < 0.9997 || key !== lastKey;
    let dirty = false; for (const s of sets.values()) dirty = dirty || s.dirty;
    if (!moved && !dirty) return false;
    lastCam.copy(camP); lastDir.copy(dir); lastKey = key;
    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    counts = { near: 0, mid: 0, far: 0, hidden: 0 };
    for (const set of sets.values()) {
      const [D0, D1] = low ? set.S.lodLow : set.S.lod;
      const n = set.variants.map(() => [0, 0, 0]), np = set.variants.map(() => 0);
      for (const pl of set.plants) {
        if (pl.cut) continue;
        const g = grows && grows(pl.x, pl.z) ? sstep(front - width, front, pl.z) : 1;
        if (g < 0.002) continue;
        const V = set.variants[pl.v];
        for (const part of V.proxy) write(part, np[pl.v], pl, g);
        np[pl.v]++;
        sph.center.set(pl.x, pl.y + pl.h * 0.5 * g, pl.z); sph.radius = Math.max(pl.r, pl.h * 0.6) * g;
        if (!fr.intersectsSphere(sph)) { counts.hidden++; continue; }
        const d = sph.center.distanceTo(camP) - pl.r * 0.5;
        const t = d < D0 && V.tiers[0].length ? 0 : d < D1 ? 1 : 2;
        for (const part of V.tiers[t]) write(part, n[pl.v][t], pl, g);
        n[pl.v][t]++;
        counts[['near', 'mid', 'far'][t]]++;
      }
      set.variants.forEach((V, vi) => {
        V.tiers.forEach((parts, t) => { for (const part of parts) flush(part.mesh, n[vi][t]); });
        for (const part of V.proxy) flush(part.mesh, np[vi]);
      });
      set.dirty = false; set.drawn = n;
    }
    return true;
  }

  function stats() {
    let draws = 0, tris = 0, standin = 0; const by = {};
    for (const set of sets.values()) {
      let t = 0, d = 0;
      for (const V of set.variants) {
        for (const parts of V.tiers) for (const { mesh } of parts) if (mesh.visible) { d++; t += mesh.userData.tris * mesh.count; }
        for (const { mesh } of V.proxy) if (mesh.visible) standin += mesh.userData.tris * mesh.count;
      }
      by[set.id] = { plants: set.plants.length, keptOut: set.keptOut || 0, moved: set.moved || 0, cut: set.plants.filter((p) => p.cut).length, draws: d, tris: Math.round(t),
        perPlant: set.variants[0].tiers.map((parts) => parts.reduce((a, p) => a + p.mesh.userData.tris, 0)) };
      draws += d; tris += t;
    }
    return { draws, tris: Math.round(tris), standinTris: Math.round(standin), ...counts, by };
  }

  return { group, U, prepare, add, adoptPlanting, adoptSandbox, clearCorridor, update, stats, setHouseBox: (b, groundFn = null) => { houseBox = b; ground = groundFn; }, species: Object.keys(SPECIES) };
}

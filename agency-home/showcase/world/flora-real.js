// Real planting for the homepage: New Zealand natives built to the Manu standard (many small, correctly shaped,
// layered parts; true colour placement; crisp edges) and to a frame budget.
//
// How it is drawn
//   - each species is built once, at three levels of detail, as plain geometry (leaf parts are real 3D pieces; the
//     finest cut-out shapes, such as a fern's pinnules, come from tex/flora-atlas.webp, drawn by tools/make-flora-atlas.py)
//   - every plant of a species is an instance: one draw per species, per level of detail, per material (solid / cut-out)
//   - each plant picks its level by distance and is left out when outside the view (redone only when the camera moves)
//   - one extra draw per species, the far level for every plant, stands in for the planting in the water's mirror and
//     in the shadow pass (layer 4, never seen by the main camera), so neither pass pays for full detail
//   - the materials light themselves from the time-of-day rig (sun, sky, ground bounce, light through the blade, a
//     soft sheen): no per-pixel light loop, no shadow lookups, no environment map, and two programs for every species
//
// Used by main.js: createFlora(), takeOver() the species from the house scene's planting engine, update() each frame.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { SPECIES } from './flora-species.js?v=20261213r40';

const { Fn, uniform, attribute, varying, vec2, vec3, float, sin, mix, smoothstep, clamp, max, min, pow, dot, cross, normalize, step, sign, inverseSqrt, dFdx, dFdy,
  positionLocal, normalWorldGeometry, positionWorld, cameraPosition, frontFacing, select, texture, uv } = THREE.TSL;

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash1 = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const MIRROR_LAYER = 4;      // world/water.js: the mirror's camera draws layer 4 only

export function createFlora({ rig, low = false, tex = '/showcase/tex/' } = {}) {
  const group = new THREE.Group(); group.name = 'flora-real';
  group.layers.set(1);       // water.js markMirror leaves a subtree alone when its root is on layer 1 only: we set our own layers

  // ---------------------------------------------------------------- light from the rig, wind
  const U = {
    sun: uniform(new THREE.Vector3(0, 1, 0)), sunE: uniform(new THREE.Color(1, 1, 1)), sky: uniform(new THREE.Color(0.3, 0.4, 0.5)), gnd: uniform(new THREE.Color(0.1, 0.1, 0.08)),
    time: uniform(0), wind: uniform(new THREE.Vector2(0.82, 0.57)), gust: uniform(0.5),
  };
  const TL = new THREE.TextureLoader();
  const atlas = TL.load(tex + 'flora-atlas.webp');
  atlas.colorSpace = THREE.NoColorSpace; atlas.anisotropy = 4; atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
  // CC0 bark (ambientCG Bark001, see tex/CREDIT.md)
  const barkCol = TL.load(tex + 'bark-col.webp'), barkNrm = TL.load(tex + 'bark-nrm.webp');
  barkCol.colorSpace = THREE.SRGBColorSpace; barkNrm.colorSpace = THREE.NoColorSpace;
  for (const t of [barkCol, barkNrm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }

  // Per vertex:  color (upper face, linear), under (lower face), aP = (flex 0..1, occlusion 0..1, light through 0..1, kind)
  //              and aL = lift in metres (the trunk-height stretch). Kinds are listed in flora-species.js.
  // Per plant:   aI = (cos, sin of its turn, wind phase, trunk stretch), aJ = (tint -1..1, grown 0..1, 0, 0)
  function makeMaterial(card) {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: true });
    m.name = card ? 'flora-cutout' : 'flora-solid';
    const aP = attribute('aP', 'vec4'), aL = attribute('aL', 'float'), aI = attribute('aI', 'vec4'), aJ = attribute('aJ', 'vec4');
    m.positionNode = Fn(() => {
      const p = positionLocal.toVar();
      p.y.addAssign(aL.mul(aI.w.sub(1.0)));                       // taller or shorter trunk, the crown riding on top
      // wind, in the plant's own frame (the instance turn is undone so every plant leans the same way)
      const flex = aP.x.mul(aP.x);
      const wl = vec2(U.wind.x.mul(aI.x).sub(U.wind.y.mul(aI.y)), U.wind.x.mul(aI.y).add(U.wind.y.mul(aI.x)));
      const ph = aI.z.mul(6.2832);
      const s = sin(U.time.mul(0.9).add(ph)).mul(0.6).add(sin(U.time.mul(2.1).add(ph.mul(1.7)).add(p.x.mul(1.3)).add(p.z.mul(0.9))).mul(0.4));
      const amp = flex.mul(float(0.03).add(U.gust.mul(0.045)));
      p.x.addAssign(wl.x.mul(amp).mul(s.add(0.35)));
      p.z.addAssign(wl.y.mul(amp).mul(s.add(0.35)));
      p.y.subAssign(amp.mul(s.mul(0.5).add(0.5)).mul(0.5));
      return p;
    })();
    const vCol = varying(attribute('color', 'vec3')), vUnd = varying(attribute('under', 'vec3')), vP = varying(aP), vTint = varying(aJ.x);
    const tex = card ? texture(atlas, uv()) : null;
    m.colorNode = Fn(() => {
      const N0 = normalize(normalWorldGeometry), V = normalize(cameraPosition.sub(positionWorld));
      const kind = vP.w, crown = step(1.5, kind);
      // a blade is lit on whichever face is seen; a crown part is lit by the crown's own form, from the side the eye is on
      const N1 = select(frontFacing, N0, N0.negate()), N2 = N0.mul(sign(dot(N0, V).add(1e-4)));
      let N = mix(N1, N2, crown);
      const tint = vec3(1.0).add(vec3(0.07, 0.05, -0.06).mul(vTint));
      let albedo;
      if (card) {
        const two = crown.mul(float(1.0).sub(step(2.5, kind)));   // kind 2: stamens, the second colour on the anthers
        const faceCol = select(frontFacing, vCol, vUnd);
        albedo = mix(faceCol, mix(vCol, vUnd, smoothstep(0.86, 0.97, tex.r)), two).mul(min(tex.r.mul(2.0), 1.6)).mul(tint);
      } else {
        // wood (kind < 0): bark colour and relief from the CC0 bark set, laid along each limb
        const isWood = step(kind, -0.5), uvb = uv();
        const bc = texture(barkCol, uvb).rgb, bn = texture(barkNrm, uvb).xyz.mul(2.0).sub(1.0);
        const dpx = dFdx(positionWorld), dpy = dFdy(positionWorld), dux = dFdx(uvb), duy = dFdy(uvb);
        const p2 = cross(dpy, N), p1 = cross(N, dpx);
        const Tt = p2.mul(dux.x).add(p1.mul(duy.x)), Bt = p2.mul(dux.y).add(p1.mul(duy.y));
        const inv = inverseSqrt(max(max(dot(Tt, Tt), dot(Bt, Bt)), 1e-12));
        const Nb = normalize(Tt.mul(bn.x.mul(inv)).add(Bt.mul(bn.y.mul(inv))).add(N.mul(bn.z)));
        N = normalize(mix(N, Nb, isWood));
        albedo = select(frontFacing, vCol, vUnd).mul(mix(vec3(1.0), bc.mul(3.4), isWood)).mul(tint);
      }
      const L = U.sun;
      const ndl = dot(N, L), occ = vP.y;
      const sunVis = mix(float(0.12), float(1.0), occ);
      // crown parts: a soft terminator (leaves at every angle), blades: plain
      const diff = mix(max(ndl, 0.0), smoothstep(-0.45, 0.9, ndl).mul(0.9), crown);
      const thru = max(ndl.negate(), 0.0).mul(vP.z);              // sun through the blade, seen from the far side
      const amb = mix(U.gnd, U.sky, N.y.mul(0.5).add(0.5)).add(U.sky.mul(0.32)).mul(mix(float(0.5), float(1.0), occ));
      const sheen = clamp(kind, 0.0, 1.0).mul(float(1.0).sub(crown));
      const H = normalize(L.add(V));
      const spec = pow(max(dot(N, H), 0.0), 26.0).mul(sheen);
      const rim = pow(float(1.0).sub(max(dot(N, V), 0.0)), 4.0).mul(sheen).mul(0.5);
      const lit = albedo.mul(U.sunE.mul(diff.add(thru)).mul(sunVis).add(amb));
      return lit.add(U.sunE.mul(spec).mul(sunVis)).add(U.sky.mul(rim).mul(occ));
    })();
    if (card) { m.opacityNode = min(tex.a.mul(1.25), 1.0); m.alphaTest = 0.42; m.alphaToCoverage = true; }
    return m;
  }
  const MAT = { solid: makeMaterial(false), card: makeMaterial(true) };

  // ---------------------------------------------------------------- species sets
  const sets = new Map();     // id -> { S, plants, tiers: [[mesh...] near, mid, far], proxy: [mesh...], cap }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  function toGeometry(g) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(g.col, 3));
    geo.setAttribute('under', new THREE.Float32BufferAttribute(g.und, 3));
    geo.setAttribute('aP', new THREE.Float32BufferAttribute(g.ap, 4));
    geo.setAttribute('aL', new THREE.Float32BufferAttribute(g.lift, 1));
    geo.setIndex(g.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(g.idx, 1) : new THREE.Uint16BufferAttribute(g.idx, 1));
    return geo;
  }
  function makeMesh(g, kind, cap, name) {
    const geo = toGeometry(g);
    geo.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4));
    geo.setAttribute('aJ', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4));
    const mesh = new THREE.InstancedMesh(geo, MAT[kind], cap);
    mesh.name = name; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.userData.tris = g.idx.length / 3;
    return mesh;
  }

  /** build a species' meshes for up to `cap` plants (done once, behind the loader) */
  function prepare(id, cap) {
    const S = SPECIES[id];
    if (!S) throw new Error('flora-real: unknown species ' + id);
    const levels = low ? [null, S.build(1), S.build(2)] : [S.build(0), S.build(1), S.build(2)];
    const tiers = levels.map((lv, t) => {
      if (!lv) return [];
      const out = [];
      for (const kind of ['solid', 'card']) if (lv[kind] && lv[kind].idx.length) { const m = makeMesh(lv[kind], kind, cap, `flora-${id}-${t}-${kind}`); group.add(m); out.push(m); }
      return out;
    });
    // the stand-in for the mirror and the shadow pass: the far level, every plant, never in the main view
    const proxy = [];
    for (const kind of ['solid', 'card']) if (levels[2][kind] && levels[2][kind].idx.length) {
      const m = makeMesh(levels[2][kind], kind, cap, `flora-${id}-standin-${kind}`);
      m.layers.set(MIRROR_LAYER); m.castShadow = !low; group.add(m); proxy.push(m);
    }
    const set = { id, S, plants: [], tiers, proxy, cap, dirty: true };
    sets.set(id, set);
    return set;
  }

  let groundFn = () => 0;
  function addPlant(set, x, z, scale, rotY, phase, hue, grows) {
    if (set.plants.length >= set.cap) return false;
    const S = set.S, k = S.sizeAt ? S.sizeAt(x, z) : 1;
    const stretch = S.stretch ? S.stretch[0] + (S.stretch[1] - S.stretch[0]) * hash1(x * 3.1 + 7, z * 2.3) : 1;
    const sc = scale * k;
    set.plants.push({ x, y: groundFn(x, z) - 0.03, z, sc, rotY, phase, hue, stretch, grows, cut: false,
      r: S.radius * sc, h: (S.height + (stretch - 1) * (S.liftH || 0)) * sc });
    set.dirty = true;
    return true;
  }

  /**
   * Take these species over from the house scene's planting engine: its plants of each species become ours (same
   * spots, sizes and turns), its own meshes for them leave the scene, and anything added later (the paint tool)
   * comes to us instead.
   */
  function takeOver(P, ids, { grows = () => false, keepOut = null, spare = 48 } = {}) {
    groundFn = (x, z) => P.groundFn(x, z);
    const mine = new Set(ids);
    const taken = P.plants.filter((p) => mine.has(p.speciesId));
    P.plants = P.plants.filter((p) => !mine.has(p.speciesId));
    for (const id of ids) {
      const list = taken.filter((p) => p.speciesId === id);
      const set = prepare(id, list.length + spare);
      for (const p of list) {
        const S = set.S, r = S.radius * p.scale * (S.sizeAt ? S.sizeAt(p.x, p.z) : 1);
        if (keepOut && keepOut(p.x, p.z, r)) { set.keptOut = (set.keptOut || 0) + 1; continue; }
        addPlant(set, p.x, p.z, p.scale, p.rotY, p.phase, p.hue, grows(p.x, p.z));
      }
      const pool = P.speciesMeshes.get(id);
      if (pool) { pool.mesh.count = 0; pool.mesh.removeFromParent(); for (const em of pool.extraMeshes) { em.count = 0; em.removeFromParent(); } }
    }
    const add0 = P.addFeatureGroup.bind(P);
    P.addFeatureGroup = (speciesId, positions, range) => {
      if (!mine.has(speciesId)) return add0(speciesId, positions, range);
      const set = sets.get(speciesId);
      for (const [x, z, sc] of positions) addPlant(set, x, z, sc || 1, hash1(x, z) * 6.2832, hash1(z, x), hash1(x + 5, z) * 2 - 1, false);
      lastKey = '';
    };
    return taken.length;
  }

  /** take these species out of the house scene's planting altogether (their plants, their meshes, and any later additions) */
  function retire(P, ids) {
    const gone = new Set(ids), n0 = P.plants.length;
    P.plants = P.plants.filter((p) => !gone.has(p.speciesId));
    for (const id of ids) { const pool = P.speciesMeshes.get(id); if (pool) { pool.mesh.count = 0; pool.mesh.removeFromParent(); for (const em of pool.extraMeshes) { em.count = 0; em.removeFromParent(); } } }
    const add0 = P.addFeatureGroup.bind(P);
    P.addFeatureGroup = (speciesId, positions, range) => (gone.has(speciesId) ? undefined : add0(speciesId, positions, range));
    return n0 - P.plants.length;
  }

  /** leave out any plant the camera's path passes through (eye: Vector3 list; m: margin in metres) */
  function clearCorridor(eye, m = 0.35) {
    let cut = 0;
    for (const set of sets.values()) for (const pl of set.plants) {
      if (pl.h < 1.0) continue;
      const r = pl.r + m, r2 = r * r, y0 = pl.y - m, y1 = pl.y + pl.h + m, hit = set.S.hit, c = Math.cos(pl.rotY), s = Math.sin(pl.rotY), k = 1 / (pl.sc * 0.93);
      for (const e of eye) {
        if (e.y < y0 || e.y > y1) continue; const dx = e.x - pl.x, dz = e.z - pl.z; if (dx * dx + dz * dz >= r2) continue;
        // the species' own shape, in the plant's frame (a little oversized: the margin)
        if (hit && !hit((dx * c - dz * s) * k, (e.y - pl.y) * k, (dx * s + dz * c) * k)) continue;
        pl.cut = true; cut++; break;
      }
      if (pl.cut) set.dirty = true;
    }
    return cut;
  }

  // ---------------------------------------------------------------- per frame: who is drawn, at what level
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), camP = new THREE.Vector3(), lastCam = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(), dir = new THREE.Vector3();
  let lastKey = '', counts = { near: 0, mid: 0, far: 0, hidden: 0 };
  const write = (mesh, k, pl, g) => {
    q4.setFromAxisAngle(UP, pl.rotY); p3.set(pl.x, pl.y, pl.z); s3.setScalar(pl.sc * g);
    m4.compose(p3, q4, s3); m4.toArray(mesh.instanceMatrix.array, k * 16);
    const aI = mesh.geometry.attributes.aI.array, aJ = mesh.geometry.attributes.aJ.array, o = k * 4;
    aI[o] = Math.cos(pl.rotY); aI[o + 1] = Math.sin(pl.rotY); aI[o + 2] = pl.phase; aI[o + 3] = pl.stretch;
    aJ[o] = pl.hue; aJ[o + 1] = g;
  };
  const flush = (mesh, n) => {
    mesh.count = n; mesh.visible = n > 0;
    if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aI.needsUpdate = true; mesh.geometry.attributes.aJ.needsUpdate = true; }
  };

  /** camera: the main camera; front: the bloom front in world z (plants that grow in do so behind it); dt in seconds */
  function update({ camera, dt = 0, front = -1e9, width = 7 }) {
    const c = rig.cur, k = c.sunInt / Math.PI, h = (c.hemiInt / Math.PI) * 1.25;
    U.sun.value.copy(c.sun); U.sunE.value.copy(c.sunCol).multiplyScalar(k);
    U.sky.value.copy(c.hemiSky).multiplyScalar(h); U.gnd.value.copy(c.hemiGnd).multiplyScalar(h);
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
      const [D0, D1] = low ? set.S.lodLow : set.S.lod, n = [0, 0, 0];
      let np = 0;
      for (const pl of set.plants) {
        if (pl.cut) continue;
        const g = pl.grows ? sstep(front - width, front, pl.z) : 1;
        if (g < 0.002) continue;
        for (const m of set.proxy) write(m, np, pl, g);
        np++;
        sph.center.set(pl.x, pl.y + pl.h * 0.55 * g, pl.z); sph.radius = Math.max(pl.r, pl.h * 0.6) * g;
        if (!fr.intersectsSphere(sph)) { counts.hidden++; continue; }
        const d = sph.center.distanceTo(camP) - pl.r * 0.5;
        const t = d < D0 && set.tiers[0].length ? 0 : d < D1 ? 1 : 2;
        for (const m of set.tiers[t]) write(m, n[t], pl, g);
        n[t]++;
      }
      set.tiers.forEach((ms, t) => { for (const m of ms) flush(m, n[t]); });
      for (const m of set.proxy) flush(m, np);
      counts.near += n[0]; counts.mid += n[1]; counts.far += n[2];
      set.dirty = false; set.drawn = n;
    }
    return true;
  }

  function stats() {
    let draws = 0, tris = 0, standin = 0;
    const by = {};
    for (const set of sets.values()) {
      let t = 0, d = 0;
      for (const ms of set.tiers) for (const m of ms) if (m.visible) { d++; t += m.userData.tris * m.count; }
      for (const m of set.proxy) if (m.visible) standin += m.userData.tris * m.count;
      by[set.id] = { plants: set.plants.length, keptOut: set.keptOut || 0, cut: set.plants.filter((p) => p.cut).length, drawn: set.drawn, draws: d, tris: Math.round(t),
        perPlant: set.tiers.map((ms) => ms.reduce((a, m) => a + m.userData.tris, 0)) };
      draws += d; tris += t;
    }
    return { draws, tris: Math.round(tris), standinTris: Math.round(standin), ...counts, by };
  }

  // the stand-ins live on the mirror's layer: let every shadow camera see that layer too
  const shadowsFrom = (scene) => scene.traverse((o) => { if (o.isLight && o.shadow) { o.shadow.camera.layers.enable(MIRROR_LAYER); o.shadow.camera.layers.enable(1); } });

  /**
   * The water's mirror and the shadow pass each draw the planting again. Of the old planting only the tall plants
   * show in the rippled reflection, and only the taller ones throw a shadow anyone sees: the rest move to layer 1
   * (the main camera and the shadow cameras see it; the mirror does not) and the low ground plants stop casting.
   */
  function leanPasses(P, root, { reflect = ['harakeke', 'toetoe', 'tikouka', 'nikau'], reflectSandbox = /^sandbox-(harakeke|toetoe|nikau|ti-kouka|puka)/,
    flat = ['rengarenga', 'libertia', 'carex_testacea', 'panakenake', 'platts_black', 'silver_spear', 'oioi'] } = {}) {
    const out = new Set(), noCast = new Set();
    for (const [id, pool] of P.speciesMeshes) for (const m of [pool.mesh, ...pool.extraMeshes]) { if (!reflect.includes(id)) out.add(m.material); if (flat.includes(id)) noCast.add(m.material); }
    let moved = 0, stilled = 0;
    root.traverse((o) => {
      if (!o.isInstancedMesh || (o.name || '').startsWith('flora-')) return;
      if (out.has(o.material) || (/^sandbox-/.test(o.name) && !reflectSandbox.test(o.name))) { o.layers.set(1); moved++; }
      if (noCast.has(o.material) && o.castShadow) { o.castShadow = false; stilled++; }
    });
    return [moved, stilled];
  }

  return { group, U, takeOver, retire, leanPasses, clearCorridor, update, stats, prepare, shadowsFrom, addPlant: (id, ...a) => addPlant(sets.get(id), ...a), setGround: (f) => { groundFn = f; } };
}

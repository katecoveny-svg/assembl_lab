// Paint studios (nz-planting-studio/paint-studio.html, html.pui): the look, the finished opening designs, the
// bloom layer and the homepage embed (?embed=hero). The plain studio-v9.2.html page never runs this file.
import { Vector3 } from 'three';
import { NZ_COMPOSITIONS, PLANT_MAP } from '../data/nzPlants.js';
import { createBloomCarpet } from './bloomCarpet.js';
import { designBed } from './paintDesign.js';
import { mergeByMaterial } from './paintMerge.js';

const Q = new URLSearchParams(location.search);
const MIX = id => NZ_COMPOSITIONS.find(c => c.id === id) || NZ_COMPOSITIONS[0];
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
// Gentle organic outline through a few control points (closed Catmull-Rom), for beds that don't read as polygons.
function blob(ctrl, steps = 5) {
  const out = [], n = ctrl.length;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), z: f(p0[1], p1[1], p2[1], p3[1]) });
    }
  }
  return out;
}

// Opening cameras (pos, target). Phones get a wider, higher view so the design still fits a tall screen.
const OPEN = {
  landscape: [[12.5, 4.6, 15.5], [-0.5, 0.4, -3.6]],
  combined: [[14.5, 6.4, 15.5], [-0.6, 0.6, -6.2]],
  architecture: [[-3.4, 2.5, 7.4], [-5.6, 1.6, -8.6]]
};
// Homepage embed: camera keys over t (0..1). The finished design shows from t = 0; the scroll is one camera move
// from above the whole garden, to the opening view (t ≈ 0.6), down to eye level.
const PATH = {
  landscape: [[0, [14.5, 10.5, 18], [-0.4, 0.2, -3.6]], [0.6, [11.2, 4.2, 13.8], [-0.8, 0.5, -3.8]], [1, [4.2, 1.75, 8.6], [-2.6, 0.8, -4.8]]],
  combined: [[0, [16.5, 10.5, 17], [-0.5, 0.4, -6]], [0.6, [12.6, 5.6, 12.8], [-0.8, 0.8, -6.6]], [1, [10.6, 2.1, 0.8], [4.6, 0.8, -8]]],
  architecture: [[0, [2.4, 8.6, 12], [-5.4, 1.4, -8.8]], [0.6, [-3.4, 2.6, 7.6], [-5.6, 1.6, -8.6]], [1, [-4.3, 2.9, 3.4], [-6.2, 1.5, -8.8]]]
};

// The opening designs. Bed outlines (organic, through a few control points), what grows where (focal trees, tall
// drifts at the back, low ones at the front, an edge ribbon) and the camera they are designed to be seen from.
const DESIGN = {
  landscape: {
    view: [12.5, 15.5],
    showcase: {
      'Auckland Coastal Hero Bed': { focal: [['tikouka', 0.6, -2.3], ['tikouka', 2.6, -2.9], ['nikau', 5.0, -2.1]], back: ['harakeke', 'kakabeak', 'oioi'], mid: ['rengarenga', 'silver_spear', 'platts_black'], front: ['carex_testacea', 'panakenake', 'rengarenga'], edge: 'carex_testacea', drift: 1.9 },
      'Native Fern Glade': { focal: [['ponga', -8.6, -2.6], ['nikau', -9.5, 0.4], ['ponga', -7.0, 0.9]], back: ['silver_spear'], mid: ['rengarenga'], front: ['panakenake'], edge: 'panakenake', drift: 1.7 }
    },
    beds: [
      [[[-14.3, -14.2], [-6, -14.2], [2, -14.2], [14.2, -14.2], [14.2, -11.6], [8, -10.6], [3, -11.8], [-2.5, -10.8], [-8, -11.2], [-14.3, -10.9]], 'tui_sanctuary', 'Back border, bird garden',
        { focal: [['kowhai', -9.2, -12.8], ['pohutukawa', 2.2, -12.6], ['kowhai', 9.8, -12.7]], back: ['harakeke', 'kakabeak', 'manuka'], mid: ['koromiko', 'rengarenga', 'red_tussock'], front: ['libertia', 'carex_testacea'], edge: 'carex_testacea', drift: 2.3 }],
      [[[-14.3, -9.6], [-11.4, -9.6], [-11.2, -5.4], [-12.2, 0.2], [-11.4, 5.6], [-14.3, 6.2]], 'bush_understory', 'West border, fern glade',
        { focal: [['nikau', -13.0, -7.0], ['ponga', -13.1, -3.4], ['nikau', -12.9, 0.4], ['ponga', -13.0, 3.8]], back: ['silver_spear', 'harakeke'], mid: ['rengarenga'], front: ['panakenake'], edge: 'panakenake', drift: 1.9 }],
      [[[7.6, 3.6], [11.4, 2.4], [14.2, 4.6], [13.8, 9.6], [10.2, 10.6], [7.2, 8.2]], 'coastal_native', 'Front border, coastal',
        { focal: [['tikouka', 13.3, 4.7], ['tikouka', 12.2, 3.6], ['tikouka', 13.7, 6.5]], back: ['harakeke', 'oioi'], mid: ['koromiko', 'rengarenga', 'libertia'], front: ['carex_testacea', 'panakenake'], edge: 'carex_testacea', drift: 1.9, fill: 0.72 }],
      [[[-10.4, 5.2], [-6.6, 5.6], [-5.8, 8.8], [-8.6, 10.6], [-11, 8.6]], 'pollinator_border', 'Front bed, flowers',
        { focal: [['kowhai', -8.9, 8.2]], back: ['hydrangea', 'manuka'], mid: ['echinacea', 'lavender', 'agapanthus'], front: ['poa_cita'], edge: 'lavender', drift: 1.6 }],
      [[[6.2, -9.2], [10.8, -10], [13.6, -8.4], [13, -4.6], [9.2, -4.4], [6.6, -6.2]], 'otago_tussock', 'Tussock and grasses',
        { focal: [['pohutukawa', 10.6, -7.6]], back: ['oioi', 'red_tussock'], mid: ['platts_black', 'red_tussock'], front: ['poa_cita', 'carex_testacea'], edge: 'carex_testacea', drift: 1.8 }]
    ]
  },
  combined: {
    view: [14.5, 15.5],
    showcase: {
      'Auckland Coastal Hero Bed': { focal: [['tikouka', 0.6, -2.3], ['tikouka', 2.6, -2.9], ['nikau', 5.0, -2.1]], back: ['harakeke', 'kakabeak', 'oioi'], mid: ['rengarenga', 'silver_spear', 'platts_black'], front: ['carex_testacea', 'panakenake', 'rengarenga'], edge: 'carex_testacea', drift: 1.9 },
      'Native Fern Glade': { focal: [['ponga', -8.6, -2.6], ['nikau', -9.5, 0.4], ['ponga', -7.0, 0.9]], back: ['silver_spear'], mid: ['rengarenga'], front: ['panakenake'], edge: 'panakenake', drift: 1.7 }
    },
    beds: [
      [[[3.2, -14.2], [8, -14.2], [14.2, -14.2], [14.2, -11.2], [9, -11], [3.6, -11.4]], 'tui_sanctuary', 'Back border, bird garden',
        { focal: [['pohutukawa', 11.8, -12.7]], back: ['harakeke', 'kakabeak'], mid: ['koromiko', 'red_tussock'], front: ['carex_testacea'], edge: 'carex_testacea', drift: 2.2 }],
      [[[10.2, -10.4], [14.2, -10.6], [14.2, -3.2], [11.2, -2.6], [10, -5.6]], 'arch_subtropical', 'Pool planting',
        { focal: [['nikau', 12.7, -9.2], ['nikau', 13.3, -6.4], ['nikau', 12.4, -4.2]], back: ['silver_spear', 'platts_black'], mid: ['rengarenga'], front: ['carex_testacea'], edge: 'rengarenga', drift: 1.8 }],
      [[[-14.3, -3.6], [-12.2, -3.6], [-11.6, 0], [-12.4, 4.6], [-14.3, 5.4]], 'bush_understory', 'West border, fern glade',
        { focal: [['ponga', -13.1, -1.6], ['ponga', -13.0, 2.6]], back: ['silver_spear'], mid: ['rengarenga'], front: ['panakenake'], edge: 'panakenake', drift: 1.8 }],
      [[[7.6, 3.6], [11.4, 2.4], [14.2, 4.6], [13.8, 9.6], [10.2, 10.6], [7.2, 8.2]], 'pollinator_border', 'Front border, flowers',
        { focal: [['tikouka', 13.3, 4.7], ['tikouka', 12.2, 3.6], ['tikouka', 13.7, 6.5]], back: ['hydrangea', 'manuka'], mid: ['echinacea', 'lavender', 'agapanthus'], front: ['poa_cita'], edge: 'lavender', drift: 1.7 }],
      [[[-10.4, 5.2], [-6.6, 5.6], [-5.8, 8.8], [-8.6, 10.6], [-11, 8.6]], 'coastal_native', 'Front bed, coastal',
        { focal: [['kowhai', -8.9, 8.2]], back: ['harakeke', 'oioi'], mid: ['koromiko', 'libertia'], front: ['carex_testacea', 'panakenake'], edge: 'carex_testacea', drift: 1.8 }]
    ]
  },
  architecture: {
    view: [-3.4, 7.4],
    showcase: {
      'Auckland Coastal Hero Bed': { focal: [['tikouka', 0.6, -2.3], ['tikouka', 2.6, -2.9], ['nikau', 5.0, -2.1]], back: ['harakeke', 'kakabeak', 'oioi'], mid: ['rengarenga', 'silver_spear', 'platts_black'], front: ['carex_testacea', 'panakenake', 'rengarenga'], edge: 'carex_testacea', drift: 1.9 },
      'Native Fern Glade': { focal: [['ponga', -9.6, -3.0], ['nikau', -9.9, 0.2], ['ponga', -8.8, 1.6]], back: ['silver_spear'], mid: ['rengarenga'], front: ['panakenake'], edge: 'panakenake', drift: 1.7 }
    },
    beds: [
      [[[3.2, -14.2], [8, -14.2], [14.2, -14.2], [14.2, -10.8], [8, -9.8], [3.4, -10.6]], 'tui_sanctuary', 'Back border, bird garden',
        { focal: [['pohutukawa', 9.6, -12.4]], back: ['harakeke', 'kakabeak'], mid: ['koromiko', 'red_tussock'], front: ['carex_testacea'], edge: 'carex_testacea', drift: 2.2 }],
      [[[4.6, -8.6], [9.6, -9.2], [12.6, -6.4], [10.6, -3], [6.4, -3.6]], 'coastal_native', 'Coastal planting',
        { focal: [['tikouka', 8.8, -5.8], ['tikouka', 10.2, -7.0]], back: ['harakeke', 'oioi'], mid: ['koromiko', 'rengarenga'], front: ['libertia'], edge: 'carex_testacea', drift: 1.8 }],
      [[[-14.3, -3.6], [-12.2, -3.6], [-11.6, 0], [-12.4, 4.6], [-14.3, 5.4]], 'bush_understory', 'West border, fern glade',
        { focal: [['ponga', -13.1, -1.6], ['nikau', -13.0, 2.6]], back: ['silver_spear'], mid: ['rengarenga'], front: ['panakenake'], edge: 'panakenake', drift: 1.8 }]
    ]
  }
};

// Seeded Math.random while the design is laid out, so every load (and Reset) grows the same garden.
function seeded(fn, seed = 20261209) {
  const R = Math.random; let s = seed;
  Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { Math.random = R; }
}

export function initPaintShowpiece(ctx) {
  const { scene, camera, controls, renderer, sharedUniforms, engine, propsEngine, archEngine, poolEngine, terrainEngine, deckContext, hooks, birdFlock } = ctx;
  const studio = ['combined', 'architecture'].includes(Q.get('studio')) ? Q.get('studio') : 'landscape';
  const embed = document.documentElement.classList.contains('hero-embed');
  const phone = () => innerWidth / innerHeight < 0.8;

  // ---- look: hide edit handles (they read as debug dots); the horizon: a blue sea band under layered green hills,
  // the near hills a deep bush green and the far ridge bluer with distance (it read as one pale grey band)
  engine.handleGroup.visible = false;
  ctx.heroEnv?.ridgeMesh?.traverse(o => {
    if (!o.isMesh) return;
    if (o.material?.vertexColors) { o.material.color.setRGB(0.62, 0.82, 0.72); o.material.envMapIntensity = 0.04; }
    else if (o.geometry?.parameters?.innerRadius) { o.material.color.set('#3a7ea4'); o.material.roughness = 0.2; }
  });
  ctx.heroEnv?.boundary?.bushMesh?.traverse(o => { if (o.name === 'paint-hills') { o.material.color.set('#5f8a57'); } });

  // ---- lighter to draw: plants and the bloom layer switch detail with distance and skip what is out of view;
  // fence bays and prop parts merge by material; small pieces stop casting shadows
  const small = matchMedia('(pointer: coarse), (max-width: 740px)').matches;
  engine.lodScale = small ? 0.55 : 1;
  birdFlock?.group?.traverse(o => { o.castShadow = false; });
  const bushSets = ctx.heroEnv?.boundary?.lod || [];
  engine.lodListeners = [(f, p, k) => { carpet.updateLOD(f, p, k); for (const s of bushSets) s.update(f, p, k); }];
  const fenceRoot = ctx.heroEnv?.boundary?.group;
  // phones: only trees, the house and the bigger features cast shadows
  const shadowMin = small ? 1.2 : 0.35;
  const mergeFence = () => { if (fenceRoot) mergeByMaterial(fenceRoot, { minShadowRadius: small ? 1e9 : 0.22, keep: o => o.isInstancedMesh || o.name === 'paint-hills' || !!o.parent?.userData?.lod }); };
  if (small) { const edging = engine.rebuildEdgingMeshes.bind(engine); engine.rebuildEdgingMeshes = (...a) => { const r = edging(...a); engine.edgingGroup.traverse(o => { o.castShadow = false; }); return r; }; }
  // the house and deck: hundreds of parts, a handful of materials
  const mergeHouse = () => { mergeByMaterial(archEngine.group, { minShadowRadius: small ? 1.5 : 0.6 }); if (deckContext?.group) mergeByMaterial(deckContext.group, { minShadowRadius: shadowMin }); };
  const build = archEngine.buildPreset.bind(archEngine);
  archEngine.buildPreset = id => { const r = build(id); mergeHouse(); return r; };
  // the pool: coping, tiles and the glass fence (the water surface stays its own mesh: it is picked and rippled)
  const mergePool = () => mergeByMaterial(poolEngine.group, { minShadowRadius: shadowMin, keep: o => o === poolEngine.waterMesh });
  const rebuildPool = poolEngine.rebuild.bind(poolEngine);
  poolEngine.rebuild = (...a) => { const r = rebuildPool(...a); mergePool(); return r; };
  const mount = propsEngine._mountProp.bind(propsEngine);
  propsEngine._mountProp = item => {
    mount(item);
    const g = propsEngine._meshes.get(item.id);
    if (g && item.typeId !== 'bollard_light') mergeByMaterial(g, { minShadowRadius: shadowMin });
    else if (g) g.traverse(o => { o.castShadow = false; }); // bollard lights: too slim to need a shadow pass
  };

  // ---- bloom layer, derived from the planted list so undo / rub out / reset stay in step
  const lowQ = Q.get('quality') === 'low' || matchMedia('(pointer: coarse), (max-width: 740px)').matches;
  const carpet = createBloomCarpet(scene, sharedUniforms, { max: lowQ ? 1400 : 3000, perPlant: lowQ ? 5 : 11, nearMesh: !lowQ });
  const S = engine.splatRes, half = engine.terrainSize / 2;
  const soft = (x, z) => {
    const u = Math.floor((x + half) / engine.terrainSize * S), v = Math.floor((1 - (z + half) / engine.terrainSize) * S);
    if (u < 0 || v < 0 || u >= S || v >= S) return false;
    const i = (v * S + u) * 4, B = engine.splatDataB, C = engine.splatDataC;
    return B[i] + B[i + 1] + B[i + 2] + B[i + 3] + C[i] + C[i + 1] + C[i + 2] < 90; // not on paving, chip or deck
  };
  let carpetQueued = false;
  const rebuildCarpet = () => { carpetQueued = false; carpet.rebuild(engine.plants, PLANT_MAP, (x, z) => terrainEngine.getHeight(x, z), soft); engine._lodDirty = true; };
  const sync = engine.syncInstances.bind(engine);
  engine.syncInstances = (...a) => { const r = sync(...a); if (!carpetQueued) { carpetQueued = true; queueMicrotask(rebuildCarpet); } return r; };

  // ---- the finished opening designs: the showcase beds kept as outlines and replanted by design, plus the
  // studio's own beds. Bed density is set by the layout, not a scatter count: about 400 to 550 plants.
  function dress() {
    const D = DESIGN[studio];
    seeded(() => {
      if (studio === 'landscape') {
        // where the house and terrace stand in the other studios: a schist terrace with a fire and a lawn
        for (let z = -9.6; z <= -6.2; z += 0.5) for (let x = -9.8; x <= -3.6; x += 0.5) if (Math.hypot((x + 6.7) / 3.4, (z + 7.9) / 2) < 1) engine.paintSurfaceDisc(x, z, 0.62, 9, 0.95, 0.7);
      }
      // replant the showcase beds by design (their outlines, edging and surfaces stay)
      const redo = new Set(engine.beds.filter(b => D.showcase[b.name]).map(b => b.id));
      engine.plants = engine.plants.filter(p => !redo.has(p.bedId));
      for (const b of engine.beds) { const plan = D.showcase[b.name]; if (plan) designBed(engine, b, plan, D.view, b.id); }
      D.beds.forEach(([ctrl, mixId, name, plan], i) => {
        const b = engine.createBed(blob(ctrl), MIX(mixId), 'none', 0.2, 0.74, name);
        engine.plants = engine.plants.filter(p => p.bedId !== b.id);
        designBed(engine, b, plan, D.view, 101 + i);
      });
      if (studio === 'landscape') {
        propsEngine.addProp('outdoor_fireplace', -6.7, -8.4, 0, 5);
        propsEngine.addProp('stepping_rounds', -3.2, -6.4, 0.9, 7);
        propsEngine.addProp('boulders', 12.2, 2.2, 0.4, 19);
      }
    });
    engine.syncInstances();
    engine.undoStack.length = 0; engine.redoStack.length = 0; // the opening design is the starting point, not an edit
  }

  function openCamera() {
    let [p, t] = OPEN[studio];
    if (phone()) p = [t[0] + (p[0] - t[0]) * 1.55, t[1] + (p[1] - t[1]) * 1.9, t[2] + (p[2] - t[2]) * 1.55];
    ctx.setCamera(p[0], p[1], p[2], t[0], t[1], t[2]);
  }

  // ---- homepage embed: t drives the camera; everything is a pure function of t, so it reverses
  const goal = { p: new Vector3(), t: new Vector3() };
  function poseCamera(t) {
    const keys = PATH[studio];
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [ta, pa, ga] = keys[i], [tb, pb, gb] = keys[i + 1], k = smooth((t - ta) / (tb - ta));
    let p = pa.map((v, j) => lerp(v, pb[j], k)), g = ga.map((v, j) => lerp(v, gb[j], k));
    if (phone()) p = p.map((v, j) => g[j] + (v - g[j]) * (j === 1 ? 1.5 : 1.4));
    goal.p.set(...p); goal.t.set(...g);
  }
  function applyT(t) {
    t = Math.min(1, Math.max(0, t));
    // the finished design at every t (it used to start bare and grow in): full growth, December, pōhutukawa out
    carpet.uReveal.value = 1;
    sharedUniforms.uYear.value = 7;
    sharedUniforms.uMonth.value = 11.8;
    poseCamera(t);
  }
  function startEmbed() {
    const still = Q.has('still') ? +Q.get('still') : Q.has('t') ? +Q.get('t') : null;
    controls.enabled = false; controls.autoRotate = false;
    renderer.domElement.style.pointerEvents = 'none';
    let target = Number.isFinite(still) ? still : 0, shown = target, snap = true;
    if (still != null) { sharedUniforms.uWindStrength.value = 0; if (birdFlock?.group) birdFlock.group.visible = false; }
    const ok = o => /^https:\/\/([a-z0-9-]+\.)*assembl\.co\.nz$/.test(o) || /^https:\/\/([a-z0-9-]+\.)*pages\.dev$/.test(o) || /^https:\/\/([a-z0-9-]+\.)*assembl-studio\.workers\.dev$/.test(o) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o);
    addEventListener('message', e => {
      if (still != null || !ok(e.origin) || !e.data || e.data.type !== 'assembl-hero-scroll') return;
      const t = Number(e.data.t); if (!Number.isFinite(t)) return;
      target = Math.min(1, Math.max(0, t)); if (e.data.snap) snap = true;
    });
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    hooks.update.push(() => {
      // ease toward the parent's t so a fast scroll still reads as one slow, smooth move (and back)
      shown = snap || reduced ? target : shown + (target - shown) * 0.085;
      if (Math.abs(target - shown) < 0.0004) shown = target;
      applyT(shown);
      const f = snap ? 1 : 0.09;
      camera.position.lerp(goal.p, f); controls.target.lerp(goal.t, f); camera.lookAt(controls.target);
      snap = false;
    });
    let frames = 0;
    hooks.afterRender.push(() => {
      if (++frames !== 3) return;
      document.documentElement.classList.add('hero-drawn');
      if (window.parent !== window) window.parent.postMessage({ type: 'assembl-hero-ready', app: 'paint-studio', studio }, '*');
    });
  }

  let started = false;
  function start() {
    if (started) return; started = true;
    // the opening design is an established garden: seven years' growth (the Growth slider still goes 1 to 12)
    const ms = document.getElementById('maturity-slider');
    if (ms) { ms.value = 7; ms.dispatchEvent(new Event('input', { bubbles: true })); } else sharedUniforms.uYear.value = 7;
    dress();
    mergeFence();
    mergeHouse();
    mergePool();
    propsEngine.rebuildAll();
    rebuildCarpet();
    if (embed) startEmbed(); else openCamera();
    document.documentElement.classList.add('showpiece-ready');
  }
  // Reset: back to the opening design (clear, the showcase, dress again), kept as one undoable step.
  function reset() {
    engine.clearAll();
    const keep = engine.undoStack.slice();
    ctx.rebuildShowcase?.();
    if (studio === 'landscape') engine.paintSurfacePolygon([{ x: -11.9, z: -10.4 }, { x: -1.1, z: -10.4 }, { x: -1.1, z: -5 }, { x: -11.9, z: -5 }], 0, 0.3);
    dress();
    engine.undoStack.push(...keep);
    rebuildCarpet();
    openCamera();
  }
  return { start, reset, studio, carpet, applyT, openCamera };
}

// assembl configure / pool: an outdoor plunge pool on a timber deck, built with the shared configurator kit.
// Geometry and quantities come from geometry.js; the water from water.js; materials are CC0 photo-scanned sets from
// Poly Haven (see CREDITS.md) or plain procedural colour.
import * as THREE from 'three';
import { createConfigurator, softboxEnvironment, contactShadow, dissolveTo, tween } from '../../shared/configurator/index.js';
import { SHAPES, COPING_TOP, FREEBOARD, COPING_WIDTH, DECK_HEIGHT, outline, offset, edgeNormals, perimeter, quantities } from './geometry.js';
import { createWater, addCaustics } from './water.js';

const TEX = new URL('./textures/', import.meta.url).href;
const swatchImg = (name) => `url(${TEX}swatch-${name}.webp) center/cover`;

// ---- catalogue ------------------------------------------------------------------------------------------------
// scale: metres covered by one repeat of the texture. offY shifts a coping texture so a stone joint sits on the
// pool's inside edge. Colours multiply the photo (sRGB hex).
const SETS = {
  plaster: { scale: 2.2, normal: 0.45 },
  pebble: { scale: 0.85, normal: 0.75 },
  mosaic: { scale: 0.6, normal: 0.9 },
  basalt: { scale: 3.0, normal: 0.7, offY: 0.094 },
  limestone: { scale: 2.6, normal: 0.6, offY: 0.79 },
  terrazzo: { scale: 1.4, normal: 0.35 },
  timber: { scale: 2.2, normal: 0.8 },
};

const INTERIORS = [
  { value: 'white', label: 'White quartz plaster', note: 'Bright and clear; the water reads true aqua', set: 'plaster', color: '#f6f3ee', rough: 0.92, swatch: swatchImg('white') },
  { value: 'slate', label: 'Slate quartz plaster', note: 'Grey-blue plaster; deeper, moodier water', set: 'plaster', color: '#6a747b', rough: 0.85, swatch: swatchImg('slate') },
  { value: 'pebble', label: 'Sand pebble', note: 'Exposed fine aggregate; warm lagoon water', set: 'pebble', color: '#fff4e2', bright: 1.3, rough: 1, swatch: swatchImg('pebble') },
  { value: 'mosaic', label: 'Basalt mosaic', note: '25 mm tiles; a dark, mirror-like pool', set: 'mosaic', color: '#59616a', rough: 0.7, swatch: swatchImg('mosaic') },
];
const COPINGS = [
  { value: 'limestone', label: 'Warm limestone', note: 'Honey-toned stone in long pavers', set: 'limestone', color: '#ffffff', swatch: swatchImg('limestone') },
  { value: 'basalt', label: 'Honed basalt', note: 'Charcoal bluestone, 600 mm pavers', set: 'basalt', color: '#9a9896', swatch: swatchImg('basalt') },
  { value: 'terrazzo', label: 'Pale terrazzo', note: 'Precast, fine speckle, cool underfoot', set: 'terrazzo', color: '#ffffff', bright: 1.55, swatch: swatchImg('terrazzo') },
];
const DECKS = [
  { value: 'kwila', label: 'Oiled kwila', note: 'Rich red-brown hardwood', color: '#8c5a45', rough: 0.58, swatch: swatchImg('kwila') },
  { value: 'garapa', label: 'Garapa', note: 'Golden, fine-grained hardwood', color: '#cfa577', rough: 0.66, swatch: swatchImg('garapa') },
  { value: 'silvered', label: 'Silvered cedar', note: 'Left to weather to a soft grey', color: '#d2cdc5', rough: 0.85, swatch: swatchImg('silvered') },
];
// absorb: Beer–Lambert coefficients per metre (red, green, blue); scatter: in-water colour (linear)
const WATERS = [
  { value: 'clear', label: 'Clear', note: 'Crystal clear, true to the interior', absorb: [1.6, 0.2, 0.075], scatter: [0.02, 0.22, 0.38], swatch: 'radial-gradient(circle at 35% 30%, #c9eef0, #6cc3cc 60%, #2f8f9e)' },
  { value: 'lagoon', label: 'Lagoon', note: 'Green-aqua, like a sandy bay', absorb: [1.6, 0.22, 0.36], scatter: [0.04, 0.3, 0.24], swatch: 'radial-gradient(circle at 35% 30%, #cdeedd, #62bfa8 60%, #2d8c78)' },
  { value: 'deep', label: 'Deep blue', note: 'Saturated sapphire', absorb: [2.2, 0.7, 0.16], scatter: [0.01, 0.07, 0.28], swatch: 'radial-gradient(circle at 35% 30%, #b9d6f0, #3f7fbf 60%, #1d4c86)' },
  { value: 'mineral', label: 'Mineral', note: 'Soft and milky, like a magnesium pool', absorb: [1.2, 0.3, 0.24], scatter: [0.16, 0.32, 0.32], swatch: 'radial-gradient(circle at 35% 30%, #e6f2ef, #a9d0ca 60%, #78aaa3)' },
];
const LIGHTS = [{ value: 'day', label: 'Day' }, { value: 'dusk', label: 'Dusk' }];

const byValue = (list, v) => list.find((o) => o.value === v) || list[0];
const fmt = (n, d = 1) => n.toLocaleString('en-NZ', { minimumFractionDigits: d, maximumFractionDigits: d });

export const schema = {
  groups: [
    {
      id: 'shape', label: 'Shape and size', camera: 'plan',
      describe: (v) => `${byValue(SHAPES, v.shape).label} · ${v.length.toFixed(1)} × ${v.width.toFixed(1)} × ${v.depth.toFixed(2)} m`,
      controls: [
        { key: 'shape', type: 'segmented', label: 'Shape', options: SHAPES, default: 'rect' },
        { key: 'length', type: 'range', label: 'Length', min: 2.4, max: 7, step: 0.1, default: 4.5, unit: 'm', decimals: 1 },
        { key: 'width', type: 'range', label: 'Width', min: 2, max: 4, step: 0.1, default: 2.6, unit: 'm', decimals: 1 },
        { key: 'depth', type: 'range', label: 'Depth, floor to coping', min: 1.2, max: 1.8, step: 0.05, default: 1.4, unit: 'm', decimals: 2 },
      ],
    },
    { id: 'interior', label: 'Interior finish', camera: 'interior', controls: [{ key: 'interior', type: 'swatch', label: 'Interior finish', hideLabel: true, options: INTERIORS, default: 'pebble' }] },
    { id: 'coping', label: 'Coping stone', camera: 'coping', controls: [{ key: 'coping', type: 'swatch', label: 'Coping stone', hideLabel: true, options: COPINGS, default: 'limestone' }] },
    { id: 'deck', label: 'Decking timber', camera: 'deck', controls: [{ key: 'deck', type: 'swatch', label: 'Decking timber', hideLabel: true, options: DECKS, default: 'kwila' }] },
    { id: 'water', label: 'Water tone', camera: 'water', controls: [{ key: 'water', type: 'swatch', label: 'Water tone', hideLabel: true, options: WATERS, default: 'clear' }] },
    { id: 'light', label: 'Lighting', camera: 'hero', controls: [{ key: 'light', type: 'segmented', label: 'Time of day', hideLabel: true, showName: false, options: LIGHTS, default: 'day' }] },
  ],
};

// ---- day and dusk ---------------------------------------------------------------------------------------------
const MOODS = {
  day: {
    sun: new THREE.Color('#fff2e2'), sunI: 2.5, sunPos: new THREE.Vector3(-5.5, 10.5, 6.5), env: 0.95, exposure: 1.0,
    shadow: 0.17, contact: 0.65, caustic: 0.9, causticColor: new THREE.Color(1, 0.98, 0.92), scatter: 1.0, glint: 1, box: 1,
    zenith: new THREE.Color(0.45, 0.6, 0.78), horizon: new THREE.Color(0.8, 0.87, 0.92),
    fit: 0, fitI: 0, deckLight: 0,
    sky: 'radial-gradient(130% 95% at 50% 12%, #FFFDFB 0%, #F9F6F2 52%, #F1EAE9 100%)', stops: ['#FFFDFB', '#F9F6F2', '#F1EAE9'],
  },
  dusk: {
    sun: new THREE.Color('#ffb07a'), sunI: 0.45, sunPos: new THREE.Vector3(8, 2.8, -6), env: 0.38, exposure: 1.05,
    shadow: 0.1, contact: 0.32, caustic: 0.22, causticColor: new THREE.Color(0.75, 0.92, 1.0), scatter: 0.3, glint: 0.6, box: 0.25,
    zenith: new THREE.Color(0.09, 0.05, 0.09), horizon: new THREE.Color(0.62, 0.38, 0.36),
    fit: 9, fitI: 6, deckLight: 1.4,
    sky: 'linear-gradient(180deg, #24131F 0%, #3E2433 34%, #7A4E58 52%, #4A2F3D 64%, #2A1826 100%)', stops: ['#24131F', '#3E2433', '#7A4E58', '#4A2F3D', '#2A1826'],
  },
};

// ---- small geometry helpers -------------------------------------------------------------------------------------
const shapeFrom = (pts) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));

/** inward-facing pool walls, u along the perimeter, v up the wall (metres); smooth across gentle turns only */
function wallGeometry(pts, top, bottom) {
  const n = pts.length, out = edgeNormals(pts);
  const pos = [], nor = [], uv = [], idx = [];
  const turn = (a, b) => a[0] * b[0] + a[1] * b[1];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const e = out[i], ep = out[(i - 1 + n) % n], en = out[(i + 1) % n];
    const nA = turn(e, ep) > 0.82 ? [e[0] + ep[0], e[1] + ep[1]] : e;
    const nB = turn(e, en) > 0.82 ? [e[0] + en[0], e[1] + en[1]] : e;
    const la = Math.hypot(...nA), lb = Math.hypot(...nB);
    const b = pos.length / 3;
    pos.push(p[0], top, p[1], q[0], top, q[1], q[0], bottom, q[1], p[0], bottom, p[1]);
    for (const [v, l] of [[nA, la], [nB, lb], [nB, lb], [nA, la]]) nor.push(-v[0] / l, 0, -v[1] / l);
    uv.push(s, top, s + len, top, s + len, bottom, s, bottom);
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    s += len;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** a flat face from an outline at height y (normal up), uv = plan metres */
function capGeometry(pts, y) {
  const g = new THREE.ShapeGeometry(shapeFrom(pts), 1);
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return g;
}

/** the coping band: a chamfered nose over the water, a flat top, an outside face. u follows the inside edge. */
function copingGeometry(pts) {
  const rings = [ // [offset from inside edge, y]
    [-0.025, COPING_TOP - 0.045], [-0.025, COPING_TOP - 0.008], [-0.017, COPING_TOP], [COPING_WIDTH, COPING_TOP], [COPING_WIDTH, -0.035],
  ];
  const lines = rings.map(([d]) => offset(pts, d));
  const n = pts.length;
  const cum = [0];
  for (let i = 0; i < n; i++) cum.push(cum[i] + Math.hypot(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]));
  // v grows across the band, folding over the nose and down the outside so the texture runs on without a jump
  const vAt = [0, 0.037, 0.048, 0.048 + COPING_WIDTH + 0.017, 0.048 + COPING_WIDTH + 0.017 + 0.065];
  const pos = [], uv = [], idx = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, b = pos.length / 3;
      const A = lines[r][i], B = lines[r][j], C = lines[r + 1][j], D = lines[r + 1][i];
      const ya = rings[r][1], yb = rings[r + 1][1];
      pos.push(A[0], ya, A[1], B[0], ya, B[1], C[0], yb, C[1], D[0], yb, D[1]);
      uv.push(cum[i], vAt[r], cum[i + 1], vAt[r], cum[i + 1], vAt[r + 1], cum[i], vAt[r + 1]);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // faces point the right way when the triangle order matches the ring order; check one and flip if needed
  g.computeVertexNormals();
  const ny = g.attributes.normal.getY(idx[(rings.length - 3) * n * 6]);
  if (ny < 0) { const a = g.index.array; for (let k = 0; k < a.length; k += 3) { const t = a[k + 1]; a[k + 1] = a[k + 2]; a[k + 2] = t; } g.computeVertexNormals(); }
  return g;
}

/** project uvs from world position by each face's dominant axis (boxes, fascia, planters), metres */
function worldUV(g) {
  g = g.index ? g.toNonIndexed() : g;
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); }
    else if (ax >= az) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); }
    else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const box = (w, h, d, x, y, z) => worldUV(new THREE.BoxGeometry(w, h, d).translate(x, y, z));

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** harakeke (NZ flax): a fan of long keeled blades, a few with bronze tones; one geometry with vertex colours */
function harakeke(seed = 7) {
  const r = rng(seed), pos = [], col = [], idx = [];
  const greens = ['#2f4a2a', '#3b5530', '#465f34', '#5a6236', '#6b5a33'].map((c) => new THREE.Color(c));
  const blades = 38;
  for (let b = 0; b < blades; b++) {
    const fan = b % 2 ? 1 : -1;
    const yaw = (fan > 0 ? 0 : Math.PI) + (r() - 0.5) * 2.1;
    const lean = 0.08 + r() * 0.5;
    const len = 0.75 + r() * 0.75;
    const w0 = 0.035 + r() * 0.03;
    const bx = (r() - 0.5) * 0.5 + fan * 0.12, bz = (r() - 0.5) * 0.14;
    const dir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const base = col.length / 3;
    const c0 = greens[Math.floor(r() * greens.length)].clone();
    const seg = 9;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg;
      const out = Math.sin(lean) * len * Math.pow(t, 1.5) + (len > 1.2 ? 0.25 * Math.pow(t, 3) * len : 0);
      const up = Math.cos(lean) * len * t - (len > 1.2 ? 0.28 * Math.pow(t, 2.6) * len : 0);
      const cx = bx + dir.x * out, cy = up, cz = bz + dir.z * out;
      const w = w0 * (1 - Math.pow(t, 1.4)) + 0.002;
      const keel = w * 0.45;
      const tip = new THREE.Color().copy(c0).lerp(new THREE.Color('#8a7a45'), t * t * 0.35);
      // left, keel (pushed back along the lean), right
      pos.push(cx - side.x * w, cy, cz - side.z * w, cx - dir.x * keel, cy + keel * 0.4, cz - dir.z * keel, cx + side.x * w, cy, cz + side.z * w);
      for (let k = 0; k < 3; k++) col.push(tip.r * (k === 1 ? 0.8 : 1), tip.g * (k === 1 ? 0.8 : 1), tip.b * (k === 1 ? 0.8 : 1));
      if (s < seg) { const a = base + s * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---- the scene ----------------------------------------------------------------------------------------------------
async function setup({ stage, values }) {
  const { renderer, scene } = stage;
  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const setCache = new Map();
  function loadSet(name) {
    if (setCache.has(name)) return setCache.get(name);
    const spec = SETS[name];
    const load = (file, srgb) => loader.loadAsync(`${TEX}${name}_${file}.webp`).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1 / spec.scale, 1 / spec.scale);
      if (spec.offY) t.offset.set(0, spec.offY);
      t.anisotropy = maxAniso;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    });
    const p = Promise.all([load('col', true), load('nrm'), load('arm')]).then(([map, normalMap, arm]) => ({ map, normalMap, arm, spec }));
    setCache.set(name, p);
    return p;
  }

  const causticU = { uTime: { value: 0 }, uWaterY: { value: COPING_TOP - FREEBOARD }, uCaustic: { value: 0.9 }, uCausticColor: { value: new THREE.Color(1, 1, 1) } };
  stage.onFrame((dt, t) => (causticU.uTime.value = t));

  const matCache = new Map();
  async function material(kind, opt) {
    const key = `${kind}:${opt.value}`;
    if (matCache.has(key)) return matCache.get(key);
    const set = await loadSet(kind === 'deck' ? 'timber' : opt.set);
    const m = new THREE.MeshStandardMaterial({
      map: set.map, normalMap: set.normalMap, roughnessMap: set.arm, aoMap: set.arm, aoMapIntensity: 0.7,
      color: new THREE.Color(opt.color).multiplyScalar(opt.bright || 1), roughness: opt.rough ?? 1, metalness: 0,
      normalScale: new THREE.Vector2(set.spec.normal, set.spec.normal), envMapIntensity: 1,
    });
    if (kind === 'interior') addCaustics(m, causticU);
    matCache.set(key, m);
    return m;
  }

  // environments: the studio by day, a dim warm room at dusk
  const envDay = softboxEnvironment(renderer, { tint: '#fff5ea', room: '#e2d8cf', floor: '#efe6dc', level: 1 });
  const envDusk = softboxEnvironment(renderer, { tint: '#ffc796', room: '#5b3d4b', floor: '#4a3340', level: 0.6 });
  scene.environment = envDay;

  const water = createWater(stage);
  water.uniforms.uWaterY.value = COPING_TOP - FREEBOARD;
  const contact = contactShadow(stage, { size: 22, height: 0.9, darkness: 1.25, opacity: 0.5, y: -DECK_HEIGHT + 0.002 });
  stage.ground.position.y = -DECK_HEIGHT;

  // meshes (geometry filled in by build())
  const empty = () => new THREE.BufferGeometry();
  const walls = new THREE.Mesh(empty()), floor = new THREE.Mesh(empty());
  const coping = new THREE.Mesh(empty()), deckTop = new THREE.Mesh(empty()), fascia = new THREE.Mesh(empty());
  walls.receiveShadow = floor.receiveShadow = true;
  coping.castShadow = coping.receiveShadow = true;
  deckTop.castShadow = deckTop.receiveShadow = true;
  fascia.castShadow = fascia.receiveShadow = true;
  scene.add(walls, floor, coping, deckTop, fascia);

  // planter: a plum-grey rendered box, soil, harakeke
  const planter = new THREE.Group();
  const planterSet = await loadSet('plaster');
  const planterMat = new THREE.MeshStandardMaterial({ map: planterSet.map, normalMap: planterSet.normalMap, roughnessMap: planterSet.arm, color: '#9a8a90', roughness: 0.95, normalScale: new THREE.Vector2(0.5, 0.5) });
  const PL = { w: 1.35, d: 0.6, h: 0.62 };
  const planterBox = new THREE.Mesh(box(PL.w, PL.h, PL.d, 0, PL.h / 2, 0), planterMat);
  planterBox.castShadow = planterBox.receiveShadow = true;
  const soil = new THREE.Mesh(new THREE.BoxGeometry(PL.w - 0.07, 0.02, PL.d - 0.07).translate(0, PL.h - 0.05, 0), new THREE.MeshStandardMaterial({ color: '#2d2420', roughness: 1 }));
  const flax = new THREE.Mesh(harakeke(11), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 }));
  flax.position.y = PL.h - 0.05; flax.castShadow = true; flax.receiveShadow = true;
  planter.add(planterBox, soil, flax);
  scene.add(planter);

  // pool lights: two fittings on the back wall, each with a light in the water; an uplight on the planter
  const fittingMat = new THREE.MeshStandardMaterial({ color: '#cfcac2', emissive: new THREE.Color('#e9f6ff'), emissiveIntensity: 0, roughness: 0.25, metalness: 0.2 });
  const fittings = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.07, 32), fittingMat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.085, 32), new THREE.MeshStandardMaterial({ color: '#b9b4ab', metalness: 0.8, roughness: 0.3 }));
    m.add(ring);
    const light = new THREE.PointLight(0xe3f2ff, 0, 0, 2);
    scene.add(m, light);
    return { m, light };
  });
  const deckLight = new THREE.PointLight(0xffc98f, 0, 0, 2);
  scene.add(deckLight);

  // ---- build from values -----------------------------------------------------------------------------------------
  let current = null;
  function build(v) {
    const pts = outline(v.shape, v.length, v.width);
    const q = quantities(v);
    const floorY = COPING_TOP - v.depth, waterY = COPING_TOP - FREEBOARD;
    walls.geometry.dispose(); walls.geometry = wallGeometry(pts, COPING_TOP - 0.03, floorY);
    floor.geometry.dispose(); floor.geometry = capGeometry(pts, floorY);
    water.setGeometry(capGeometry(pts, waterY));
    coping.geometry.dispose(); coping.geometry = copingGeometry(pts);

    const r = q.deck;
    const shp = new THREE.Shape([new THREE.Vector2(r.minX, -r.minZ), new THREE.Vector2(r.maxX, -r.minZ), new THREE.Vector2(r.maxX, -r.maxZ), new THREE.Vector2(r.minX, -r.maxZ)]);
    shp.holes.push(new THREE.Path(offset(pts, COPING_WIDTH - 0.01).map(([x, z]) => new THREE.Vector2(x, -z))));
    const dg = new THREE.ExtrudeGeometry(shp, { depth: 0.04, bevelEnabled: false, curveSegments: 1 });
    dg.rotateX(-Math.PI / 2); dg.translate(0, -0.04, 0);
    deckTop.geometry.dispose(); deckTop.geometry = dg;

    const t = 0.03, H = DECK_HEIGHT, W = r.maxX - r.minX, D = r.maxZ - r.minZ, cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
    const parts = [
      box(W + 2 * t, H, t, cx, -H / 2, r.maxZ + t / 2), box(W + 2 * t, H, t, cx, -H / 2, r.minZ - t / 2),
      box(t, H, D, r.maxX + t / 2, -H / 2, cz), box(t, H, D, r.minX - t / 2, -H / 2, cz),
    ];
    fascia.geometry.dispose(); fascia.geometry = mergeGeometries(parts);

    planter.position.set(r.maxX - PL.w / 2 - 0.45, 0, r.minZ + PL.d / 2 + 0.4);
    deckLight.position.set(planter.position.x, 0.25, planter.position.z + PL.d / 2 + 0.35);

    // fittings on the back wall at a quarter and three quarters of the length
    const out = edgeNormals(pts);
    [-0.25, 0.25].forEach((fx, k) => {
      const want = [fx * v.length, -v.width / 2];
      let best = 0, bd = Infinity;
      pts.forEach((p, i) => { const nz = out[i][1]; const d = Math.hypot(p[0] - want[0], p[1] - want[1]); if (nz < -0.5 && d < bd) { bd = d; best = i; } });
      const p = pts[best], p2 = pts[(best + 1) % pts.length], nrm = out[best];
      const mx = (p[0] + p2[0]) / 2, mz = (p[1] + p2[1]) / 2;
      const px = pts.length === 4 ? want[0] : mx, pz = pts.length === 4 ? p[1] : mz;
      const y = waterY - 0.4;
      fittings[k].m.position.set(px - nrm[0] * 0.006, y, pz - nrm[1] * 0.006);
      fittings[k].m.lookAt(px - nrm[0], y, pz - nrm[1]);
      fittings[k].light.position.set(px - nrm[0] * 0.45, y, pz - nrm[1] * 0.45);
    });

    // the sun's shadow box follows the deck
    const half = Math.max(W, D) / 2 + 1.5;
    Object.assign(stage.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half });
    stage.sun.shadow.camera.updateProjectionMatrix();
    stage.sun.target.position.set(cx, 0, cz);
    current = { pts, q, r };
    stage.markShadows();
    requestAnimationFrame(() => contact.update());
  }

  // ---- mood (day / dusk) -------------------------------------------------------------------------------------------
  let moodTween = null, mood = { ...MOODS.day };
  function applyMood(m) {
    const s = stage.sun;
    s.color.copy(m.sun); s.intensity = m.sunI;
    const r = current?.r || { minX: -4, maxX: 4, minZ: -3, maxZ: 3 };
    s.position.copy(m.sunPos).add(new THREE.Vector3((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2));
    scene.environmentIntensity = m.env;
    renderer.toneMappingExposure = m.exposure;
    stage.ground.material.opacity = m.shadow;
    contact.opacity = m.contact;
    causticU.uCaustic.value = m.caustic; causticU.uCausticColor.value.copy(m.causticColor);
    const u = water.uniforms;
    u.uScatterLight.value = m.scatter; u.uGlint.value = m.glint; u.uBox.value = m.box;
    u.uSkyZenith.value.copy(m.zenith); u.uSkyHorizon.value.copy(m.horizon);
    u.uSunDir.value.copy(m.sunPos).normalize(); u.uSunColor.value.copy(m.sun);
    fittingMat.emissiveIntensity = m.fit;
    fittings.forEach((f) => (f.light.intensity = m.fitI));
    deckLight.intensity = m.deckLight;
    stage.markShadows();
  }
  function lerpMood(a, b, k) {
    const o = {};
    for (const key of Object.keys(a)) {
      const x = a[key], y = b[key];
      if (typeof x === 'number') o[key] = x + (y - x) * k;
      else if (x?.isColor) o[key] = x.clone().lerp(y, k);
      else if (x?.isVector3) o[key] = x.clone().lerp(y, k);
      else o[key] = k < 0.5 ? x : y;
    }
    return o;
  }
  function setMood(name, reduced) {
    moodTween?.cancel();
    const from = mood, to = MOODS[name];
    const envFrom = scene.environment, envTo = name === 'dusk' ? envDusk : envDay;
    stage.host.closest('.cfg').dataset.sky = name;
    moodTween = tween({
      duration: 1100, reduced,
      onUpdate: (k) => { mood = lerpMood(from, to, k); scene.environment = k < 0.5 ? envFrom : envTo; applyMood(mood); },
    });
  }

  // ---- water tone --------------------------------------------------------------------------------------------------
  let waterTween = null;
  function setWater(opt, reduced) {
    waterTween?.cancel();
    const u = water.uniforms, a0 = u.uAbsorb.value.clone(), s0 = u.uScatter.value.clone();
    const a1 = new THREE.Vector3(...opt.absorb), s1 = new THREE.Color(...opt.scatter);
    waterTween = tween({ duration: 600, reduced, onUpdate: (k) => { u.uAbsorb.value.copy(a0).lerp(a1, k); u.uScatter.value.copy(s0).lerp(s1, k); } });
  }

  // ---- first dress ------------------------------------------------------------------------------------------------
  build(values);
  const [mi, mc, md] = await Promise.all([
    material('interior', byValue(INTERIORS, values.interior)), material('coping', byValue(COPINGS, values.coping)), material('deck', byValue(DECKS, values.deck)),
  ]);
  walls.material = floor.material = mi; coping.material = mc; deckTop.material = fascia.material = md;
  setWater(byValue(WATERS, values.water), true);
  mood = { ...MOODS[values.light] };
  stage.host.closest('.cfg').dataset.sky = values.light;
  scene.environment = values.light === 'dusk' ? envDusk : envDay;
  applyMood(mood);
  contact.update();
  // warm the rest of the catalogue in the background so later changes are instant
  setTimeout(() => {
    for (const o of INTERIORS) material('interior', o);
    for (const o of COPINGS) material('coping', o);
    for (const o of DECKS) material('deck', o);
  }, 1200);

  const sizeKeys = ['shape', 'length', 'width', 'depth'];
  return {
    async update(v, changed, { reduced }) {
      if (changed.some((k) => sizeKeys.includes(k))) build(v);
      if (changed.includes('interior')) dissolveTo([walls, floor], await material('interior', byValue(INTERIORS, v.interior)), { reduced, dir: [0.9, -0.35, 0.3] });
      if (changed.includes('coping')) dissolveTo([coping], await material('coping', byValue(COPINGS, v.coping)), { reduced });
      if (changed.includes('deck')) dissolveTo([deckTop, fascia], await material('deck', byValue(DECKS, v.deck)), { reduced, dir: [1, 0, 0.5] });
      if (changed.includes('water')) setWater(byValue(WATERS, v.water), reduced);
      if (changed.includes('light')) setMood(v.light, reduced);
    },
    summary(v) {
      const q = quantities(v);
      return {
        title: `${byValue(SHAPES, v.shape).label} plunge pool`,
        rows: [
          { label: 'Size', value: `${fmt(v.length)} × ${fmt(v.width)} m, ${fmt(v.depth, 2)} m deep` },
          { label: 'Water volume', value: `${fmt(q.waterVolume)} m³ (${Math.round(q.waterVolume * 1000).toLocaleString('en-NZ')} L)`, strong: true },
          { label: 'Interior surface', value: `${fmt(q.interiorArea)} m²` },
          { label: 'Coping', value: `${fmt(q.copingLm)} lm` },
          { label: 'Deck', value: `${fmt(q.deckArea)} m²` },
          { label: 'Interior', value: byValue(INTERIORS, v.interior).label },
          { label: 'Coping stone', value: byValue(COPINGS, v.coping).label },
          { label: 'Decking', value: byValue(DECKS, v.deck).label },
          { label: 'Water', value: `${byValue(WATERS, v.water).label}, ${v.light === 'dusk' ? 'dusk' : 'day'}` },
        ],
        notes: [
          'Quantities are measured from the model: water to 150 mm below the coping; interior is floor plus walls; coping along the inside edge.',
          'Pricing comes from your supplier list. No prices are shown here.',
          'Barrier: check against F9/AS1 — this tool does not assess compliance.',
        ],
      };
    },
    cameras(v, ctx = { aspect: 1.5, fov: 30 }) {
      const q = quantities(v), r = q.deck;
      const vf = THREE.MathUtils.degToRad(ctx.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * ctx.aspect), f = Math.min(vf, hf);
      const fit = (radius) => (radius / Math.sin(f / 2)) * (ctx.aspect < 1.2 ? 1.07 : 1);
      const cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2, W = r.maxX - r.minX, D = r.maxZ - r.minZ;
      const R = 0.5 * Math.hypot(W, D, 1.2), Rp = 0.5 * Math.hypot(v.length, v.width) + 0.5;
      const at = (t, d, k) => { const n = new THREE.Vector3(...d).normalize().multiplyScalar(k); return { target: t, position: [t[0] + n.x, t[1] + n.y, t[2] + n.z] }; };
      // the front-right of the coping, wherever the shape puts it
      const pts = outline(v.shape, v.length, v.width);
      const corner = pts.reduce((best, p) => (0.8 * p[0] + p[1] > 0.8 * best[0] + best[1] ? p : best), pts[0]);
      return {
        hero: at([cx, -0.3, cz], [0.62, 0.52, 0.8], fit(R) * 1.06),
        plan: at([cx, -0.3, cz], [0.1, 1, 0.42], fit(R) * 1.0),
        interior: at([0, -v.depth * 0.4, 0], [0.32, 1, 0.82], fit(Rp) * 0.95),
        coping: at([corner[0] - 0.35, -0.1, corner[1] - 0.25], [0.7, 0.62, 1], fit(1.5)),
        deck: at([cx + 0.5, -0.2, cz], [-0.8, 0.5, 0.66], fit(R) * 0.7),
        water: at([0, -0.3, 0], [0.1, 0.58, 1], fit(Rp) * 0.95),
      };
    },
    sky: (v) => MOODS[v.light].sky,
    skyKeys: ['light'],
    skyStops: (v) => MOODS[v.light].stops,
    celebrate() {
      const u = water.uniforms.uRipple;
      tween({ duration: 1800, onUpdate: (k) => (u.value = 0.055 + Math.sin(k * Math.PI) * 0.09), reduced: stage.reduced });
    },
  };
}

/** merge plain geometries with the same attributes (position, normal, uv) */
function mergeGeometries(list) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const size = list[0].attributes[name].itemSize;
    const total = list.reduce((s, g) => s + g.attributes[name].count, 0);
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  list.forEach((g) => g.dispose());
  return out;
}

export function start(root) {
  return createConfigurator(root, {
    id: 'pool',
    title: 'Plunge pool',
    crumb: 'pool',
    eyebrow: 'configure · outdoor',
    intro: 'Shape it, dress it and light it. The numbers update from the model as you go.',
    reviewLabel: 'Review my pool',
    schema,
    setup,
  });
}

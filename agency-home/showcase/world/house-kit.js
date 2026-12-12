// GENERATED from agency-home/hero/scene.js (sha256 7551175fefdd8842) by agency-home/showcase/tools/derive-house.mjs.
// Do not edit by hand: change scene.js or the patch list, then re-run the script. 59 patches.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { GLTFLoader } from '/pavilion/vendor/GLTFLoader.js';
import { HDRLoader } from '/pavilion/vendor/HDRLoader.js';
import { RoundedBoxGeometry } from '/pavilion/vendor/RoundedBoxGeometry.js';
import { buildPhotorealAquarium } from '/hero/aquarium.js?v=20261210r22';
import { buildManuFlock } from '/hero/tui-manu.js?v=20261209b';
import { buildMeadow } from '/hero/meadow.js?v=20261207e';

const {
  Fn, vec2, vec3, float, sin, cos, pow, mix, clamp, smoothstep, max, dot,
  normalize, reflect, positionLocal, positionWorld, normalLocal, normalWorld, normalViewGeometry, cameraPosition,
  time, uv, texture, attribute, uniform, mx_noise_float, mx_worley_noise_float
} = THREE.TSL;

const ASSET_BASE = '/pavilion/assets/';
// Journey embed (/journey2/house.html?embed=journey): the parent page drives progress with postMessage (same origin only).
const EMBED = true;
const LAB_ORIGIN = 'https://' + 'lab.assembl.co.nz';
const SPECIES_CACHE = new Map();   // showcase: species built ahead in chunks
let PATH_Z = 20.0;   // showcase: how far the lawn path's tufts run from z 7.4

// Curated flagship live tools (only showcase-ready builds)
const LIVE_TOOLS = [
  { cat: 'arch', badge: 'Outdoor living', title: 'Landscape, Garden & Pool Pro', desc: 'Place pools, decks and NZ native planting on real sites with F9/AS1, HIRB and indicative NZD pricing.', img: '/pavilion/assets/garden-arrival-wide.webp', path: '/nz-planting-studio/assembl-landscape-pool-pro.html' },
  { cat: 'worlds', badge: 'Marine fleet', title: 'NZ Luxury Motor Yacht Fleet', desc: 'Four Australasian hulls on live Hauraki Gulf 3D ocean waves with cutaway interiors.', img: '/img/flagship-yacht.webp', path: '/architecture/yacht-configurator.html' },
  { cat: 'nature', badge: 'Coastal sanctuary', title: 'Mangawhai Spit & Tara iti', desc: 'Coastal sand dunes, fairy tern sanctuary and live browser ocean waves.', img: '/pavilion/assets/gemini-coastal-wide.webp', path: '/nz-planting-studio/mangawhai-spit-dunes.html' },
  { cat: 'nature', badge: 'Rigged plumage', title: 'Native NZ birds', desc: 'Rigged Tūī, Kōtare and Pīwakawaka with 2,500+ shingled feathers and iridescent plumage.', img: '/img/flagship-taonga.webp', path: '/manu/' },
  { cat: 'worlds', badge: 'Live civic twin', title: 'Auckland Live', desc: 'Real-time 3D digital twin of Tāmaki Makaurau harbour, ferries and Auckland Transport telemetry.', img: '/pavilion/assets/auckland-live.webp', path: '/auckland/live/' }
];

function initTools() {
  const grid = document.getElementById('tools-grid');
  const openNav = document.getElementById('open-lab-nav');
  const openFoot = document.getElementById('open-lab-foot');
  const openClose = document.getElementById('open-lab-close');
  const seeWork = document.getElementById('hero-see-work');
  if (openNav) openNav.href = LAB_ORIGIN + '/';
  if (openFoot) openFoot.href = LAB_ORIGIN + '/';
  if (openClose) openClose.addEventListener('click', (e) => { e.preventDefault(); document.getElementById('tools-showcase')?.scrollIntoView({ behavior: 'smooth' }); });
  if (seeWork) seeWork.addEventListener('click', (e) => { e.preventDefault(); document.getElementById('what-we-do')?.scrollIntoView({ behavior: 'smooth' }); });
  if (!grid) return;
  grid.innerHTML = '';
  for (const item of LIVE_TOOLS) {
    const a = document.createElement('a');
    a.className = 'tool-visual-card';
    a.dataset.cat = item.cat;
    a.href = LAB_ORIGIN + item.path;
    a.innerHTML = `<div class="tool-thumb-wrap"><img src="${item.img}" alt="${item.title}" loading="lazy"/><span class="tool-badge">${item.badge}</span></div><div class="tool-body"><strong>${item.title}</strong><span>${item.desc}</span></div>`;
    grid.appendChild(a);
  }
  const tabs = document.querySelectorAll('[data-tab]');
  const cards = grid.querySelectorAll('[data-cat]');
  tabs.forEach(btn => btn.addEventListener('click', () => {
    const cat = btn.dataset.tab;
    tabs.forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
    cards.forEach(c => { c.style.display = (cat === 'all' || c.dataset.cat === cat) ? 'flex' : 'none'; });
  }));
}

// === NZ NATIVE SPECIES DATA & COASTAL/DUNE COMPOSITIONS (from nz-planting-studio/studio-src/src/data/nzPlants.js) ===
const NZ_NATIVE_SPECIES = {
  kowhai: { id: 'kowhai', archetype: 'kowhaiTree', matureHeight: 4.2, matureSpread: 3.1, foliageColor: '#3f6a34', foliageTipColor: '#7ea852', flowerColor: '#e8b61e', flowerColor2: '#ffdf5e', trunkColor: '#4e463d', radius: 1.25, layer: 'canopy' },
  pohutukawa: { id: 'pohutukawa', archetype: 'pohutukawaTree', matureHeight: 4.4, matureSpread: 5.0, foliageColor: '#3a5236', foliageTipColor: '#7b8f6a', flowerColor: '#b3121e', flowerColor2: '#e0303a', trunkColor: '#5a4c40', radius: 2.1, layer: 'canopy' },
  tikouka: { id: 'tikouka', archetype: 'cabbageTree', matureHeight: 4.0, matureSpread: 2.0, foliageColor: '#5d7a35', foliageTipColor: '#a9b866', flowerColor: '#f2eee0', flowerColor2: '#e8e2cc', trunkColor: '#6b5a46', radius: 0.9, layer: 'canopy' },
  nikau: { id: 'nikau', archetype: 'nikauPalm', matureHeight: 4.0, matureSpread: 2.1, foliageColor: '#1d471d', foliageTipColor: '#48883c', flowerColor: '#d99bc4', flowerColor2: '#c92e2e', trunkColor: '#546b47', radius: 1.05, layer: 'canopy' },
  ponga: { id: 'ponga', archetype: 'treeFern', matureHeight: 2.75, matureSpread: 2.25, foliageColor: '#275721', foliageTipColor: '#669943', flowerColor: '#e8efe9', flowerColor2: '#dce6de', trunkColor: '#3f2f23', radius: 1.0, layer: 'structure' },
  harakeke: { id: 'harakeke', archetype: 'flaxTall', matureHeight: 1.85, matureSpread: 1.55, foliageColor: '#315223', foliageTipColor: '#699142', midribColor: '#6b2f20', flowerColor: '#c23a1a', flowerColor2: '#eb7824', trunkColor: '#3a2d24', radius: 0.70, layer: 'structure' },
  platts_black: { id: 'platts_black', archetype: 'flaxArching', matureHeight: 0.88, matureSpread: 0.88, foliageColor: '#211419', foliageTipColor: '#5c2c38', midribColor: '#6e2835', flowerColor: '#9c7d48', flowerColor2: '#bfa46b', trunkColor: '#1f1418', radius: 0.44, layer: 'structure' },
  silver_spear: { id: 'silver_spear', archetype: 'flaxBroad', matureHeight: 1.10, matureSpread: 1.20, foliageColor: '#7b9088', foliageTipColor: '#cfdcd5', flowerColor: '#e87c1e', flowerColor2: '#f5a13b', trunkColor: '#525e59', radius: 0.56, layer: 'structure' },
  rengarenga: { id: 'rengarenga', archetype: 'rengarengaLily', matureHeight: 0.72, matureSpread: 0.70, foliageColor: '#487835', foliageTipColor: '#8bbd64', flowerColor: '#ffffff', flowerColor2: '#f5e487', trunkColor: '#3d5d2c', radius: 0.36, layer: 'matrix' },
  libertia: { id: 'libertia', archetype: 'irisFan', matureHeight: 0.54, matureSpread: 0.48, foliageColor: '#9e5318', foliageTipColor: '#e68c28', midribColor: '#c96518', flowerColor: '#ffffff', flowerColor2: '#fff4cc', trunkColor: '#703d12', radius: 0.28, layer: 'matrix' },
  manuka: { id: 'manuka', archetype: 'floweringShrub', bloom: 3, matureHeight: 1.7, matureSpread: 1.5, foliageColor: '#2f4a26', foliageTipColor: '#5f7c45', flowerColor: '#fbf8f2', flowerColor2: '#9a5a3c', trunkColor: '#5a4636', radius: 0.7, layer: 'shrub' },
  hebe: { id: 'hebe', archetype: 'floweringShrub', bloom: 2, spike: true, matureHeight: 0.95, matureSpread: 1.1, foliageColor: '#2f5a2b', foliageTipColor: '#6a9a50', flowerColor: '#b48ad8', flowerColor2: '#e4d4f6', trunkColor: '#544637', radius: 0.55, layer: 'shrub' },
  koromiko: { id: 'koromiko', archetype: 'floweringShrub', bloom: 2, spike: true, matureHeight: 0.66, matureSpread: 0.90, foliageColor: '#2c5b29', foliageTipColor: '#639954', flowerColor: '#faf8ff', flowerColor2: '#d5c7f7', trunkColor: '#544637', radius: 0.46, layer: 'shrub' },
  toetoe: { id: 'toetoe', archetype: 'tussockPlume', matureHeight: 1.15, matureSpread: 1.12, foliageColor: '#3d5e27', foliageTipColor: '#96b358', flowerColor: '#f7eed2', flowerColor2: '#e6d093', trunkColor: '#4c422e', radius: 0.52, layer: 'matrix' },
  carex_testacea: { id: 'carex_testacea', archetype: 'sedgeCascading', matureHeight: 0.48, matureSpread: 0.58, foliageColor: '#526128', foliageTipColor: '#d97222', flowerColor: '#b88342', flowerColor2: '#b88342', trunkColor: '#523b20', radius: 0.30, layer: 'ground' },
  oioi: { id: 'oioi', archetype: 'oioiRush', matureHeight: 0.90, matureSpread: 0.80, foliageColor: '#52704b', foliageTipColor: '#d4752c', flowerColor: '#964f26', flowerColor2: '#c77b42', trunkColor: '#301e14', radius: 0.40, layer: 'matrix' },
  panakenake: { id: 'panakenake', archetype: 'groundcover', matureHeight: 0.09, matureSpread: 0.64, foliageColor: '#396e27', foliageTipColor: '#73b04e', flowerColor: '#ffffff', flowerColor2: '#e3f0ff', trunkColor: '#335922', radius: 0.26, layer: 'ground' }
};

const COASTAL_COMPOSITION = {
  id: 'aotearoa_coastal_drifts',
  density: 3.0,
  species: [
    { id: 'harakeke', weight: 0.16, layer: 'structure' },
    { id: 'platts_black', weight: 0.12, layer: 'structure' },
    { id: 'silver_spear', weight: 0.08, layer: 'structure' },
    { id: 'koromiko', weight: 0.10, layer: 'shrub' },
    { id: 'rengarenga', weight: 0.18, layer: 'matrix' },
    { id: 'toetoe', weight: 0.10, layer: 'matrix' },
    { id: 'oioi', weight: 0.08, layer: 'matrix' },
    { id: 'carex_testacea', weight: 0.10, layer: 'ground' },
    { id: 'libertia', weight: 0.08, layer: 'matrix' },
    { id: 'panakenake', weight: 0.14, layer: 'ground' }
  ]
};

// Garden in bloom (homepage journey): layered flowering natives either side of a lawn path
const BLOOM_COMPOSITION = {
  id: 'aotearoa_garden_in_bloom',
  density: 3.4,
  species: [
    { id: 'manuka', weight: 0.10, layer: 'shrub' },
    { id: 'hebe', weight: 0.05, layer: 'shrub' },
    { id: 'koromiko', weight: 0.03, layer: 'shrub' },
    { id: 'harakeke', weight: 0.24, layer: 'structure' },
    { id: 'rengarenga', weight: 0.20, layer: 'matrix' },
    { id: 'toetoe', weight: 0.07, layer: 'matrix' },
    { id: 'libertia', weight: 0.09, layer: 'matrix' },
    { id: 'panakenake', weight: 0.18, layer: 'ground' }
  ]
};

const LOW_BLOOM_COMPOSITION = {
  id: 'aotearoa_low_bloom',
  density: 3.6,
  species: [
    { id: 'rengarenga', weight: 0.32, layer: 'matrix' },
    { id: 'hebe', weight: 0.2, layer: 'shrub' },
    { id: 'libertia', weight: 0.16, layer: 'matrix' },
    { id: 'panakenake', weight: 0.32, layer: 'ground' }
  ]
};

const DUNE_DRIFT_COMPOSITION = {
  id: 'aotearoa_dune_drifts',
  density: 2.35,
  species: [
    { id: 'oioi', weight: 0.28, layer: 'matrix' },
    { id: 'toetoe', weight: 0.20, layer: 'matrix' },
    { id: 'carex_testacea', weight: 0.24, layer: 'ground' },
    { id: 'silver_spear', weight: 0.10, layer: 'structure' },
    { id: 'libertia', weight: 0.10, layer: 'matrix' },
    { id: 'rengarenga', weight: 0.08, layer: 'matrix' }
  ]
};

// === BOTANICAL 3D GEOMETRY BUILDER (from nz-planting-studio/studio-src/src/geometry/botanicalBuilders.js) ===
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 1831565813) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class BotanicalMeshBuilder {
  constructor() { this.positions = []; this.normals = []; this.colors = []; this.tipness = []; this.partType = []; this.indices = []; }
  addVertex(x, y, z, nx, ny, nz, col, tip, part) {
    const idx = this.positions.length / 3;
    this.positions.push(x, y, z); this.normals.push(nx, ny, nz); this.colors.push(col.r, col.g, col.b);
    this.tipness.push(tip); this.partType.push(part); return idx;
  }
  addTri(a, b, c) { this.indices.push(a, b, c); }
  addBlade({ origin = new THREE.Vector3(), yaw = 0, tilt = 0.45, arch = 0.65, length: len = 1, baseWidth = 0.08, keel = 0.015, segments = 4, baseColor, tipColor, midribColor = null, part = 1, tipBase = 0, tipScale = 1, minY = 0.008 }) {
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw), rings = [], cEdge = new THREE.Color(), cMid = new THREE.Color(), darkBase = baseColor.clone().multiplyScalar(0.78);
    for (let s = 0; s <= segments; s++) {
      const t = s / segments, pitch = tilt + arch * Math.pow(t, 1.35);
      const rDist = Math.sin(pitch) * len * t, yDist = Math.cos(pitch * 0.85) * len * t - arch * 0.16 * len * t * t;
      const cx = origin.x + cosY * rDist, cy = Math.max(minY, origin.y + yDist), cz = origin.z + sinY * rDist;
      const wF = s === segments ? 0 : Math.sin(Math.pow(t, 0.65) * Math.PI * 0.92 + 0.25);
      const hw = baseWidth * 0.5 * wF, kv = keel * wF, rx = -sinY, rz = cosY;
      cEdge.copy(darkBase).lerp(baseColor, Math.min(1, t * 2.1)).lerp(tipColor, Math.pow(t, 0.92));
      if (midribColor) cMid.copy(midribColor).lerp(cEdge, Math.pow(t, 1.25) * 0.65); else cMid.copy(cEdge).multiplyScalar(0.92);
      const tv = tipBase + t * tipScale;
      if (s === segments) rings.push([this.addVertex(cx, cy, cz, cosY * 0.4, 0.85, sinY * 0.4, cEdge, tv, part)]);
      else if (keel > 0.001) rings.push([
        this.addVertex(cx - rx * hw, cy + kv, cz - rz * hw, -rx * 0.4 + cosY * 0.2, 0.85, -rz * 0.4 + sinY * 0.2, cEdge, tv, part),
        this.addVertex(cx, cy, cz, cosY * 0.3, 0.92, sinY * 0.3, cMid, tv, part),
        this.addVertex(cx + rx * hw, cy + kv, cz + rz * hw, rx * 0.4 + cosY * 0.2, 0.85, rz * 0.4 + sinY * 0.2, cEdge, tv, part)
      ]);
      else rings.push([
        this.addVertex(cx - rx * hw, cy, cz - rz * hw, cosY * 0.3, 0.9, sinY * 0.3, cEdge, tv, part),
        this.addVertex(cx + rx * hw, cy, cz + rz * hw, cosY * 0.3, 0.9, sinY * 0.3, cEdge, tv, part)
      ]);
    }
    for (let s = 0; s < segments; s++) {
      const r0 = rings[s], r1 = rings[s + 1];
      if (r1.length === 1) { if (r0.length === 3) { this.addTri(r0[0], r0[1], r1[0]); this.addTri(r0[1], r0[2], r1[0]); } else this.addTri(r0[0], r0[1], r1[0]); }
      else if (r0.length === 3) { this.addTri(r0[0], r0[1], r1[0]); this.addTri(r0[1], r1[1], r1[0]); this.addTri(r0[1], r0[2], r1[1]); this.addTri(r0[2], r1[2], r1[1]); }
      else { this.addTri(r0[0], r0[1], r1[0]); this.addTri(r0[1], r1[1], r1[0]); }
    }
  }
  addBranch({ points, rStart, rEnd, radialSegs = 5, color, part = 0, tipStart = 0, tipEnd = 0.35 }) {
    const rings = [], c = new THREE.Color();
    for (let i = 0; i < points.length; i++) {
      const t = i / (points.length - 1), p = points[i], rad = rStart * (1 - t) + rEnd * t, tip = tipStart + (tipEnd - tipStart) * t;
      const tangent = (i < points.length - 1 ? points[i + 1].clone().sub(p) : p.clone().sub(points[i - 1])).normalize();
      const up = Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize(), bin = new THREE.Vector3().crossVectors(tangent, side).normalize();
      c.copy(color).multiplyScalar(0.84 + t * 0.2);
      const ring = [];
      for (let j = 0; j < radialSegs; j++) {
        const a = (j / radialSegs) * Math.PI * 2;
        const nx = side.x * Math.cos(a) + bin.x * Math.sin(a), ny = side.y * Math.cos(a) + bin.y * Math.sin(a), nz = side.z * Math.cos(a) + bin.z * Math.sin(a);
        ring.push(this.addVertex(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad, nx, ny, nz, c, tip, part));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < radialSegs; j++) { const jn = (j + 1) % radialSegs; this.addTri(rings[i][j], rings[i][jn], rings[i + 1][j]); this.addTri(rings[i][jn], rings[i + 1][jn], rings[i + 1][j]); }
  }
  addProfileTube({ points, radii, colors, radialSegs = 8, part = 0, tipStart = 0.12, tipEnd = 0.55, barkDisplacement = null, capEnd = false }) {
    const rings = [], c = new THREE.Color();
    for (let i = 0; i < points.length; i++) {
      const t = i / (points.length - 1), p = points[i], baseR = radii[i], baseC = colors[i], tip = tipStart + (tipEnd - tipStart) * t;
      const tangent = (i < points.length - 1 ? points[i + 1].clone().sub(p) : p.clone().sub(points[i - 1])).normalize();
      const up = Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize(), bin = new THREE.Vector3().crossVectors(tangent, side).normalize();
      const ring = [];
      for (let j = 0; j < radialSegs; j++) {
        const a = (j / radialSegs) * Math.PI * 2;
        const nx = side.x * Math.cos(a) + bin.x * Math.sin(a), ny = side.y * Math.cos(a) + bin.y * Math.sin(a), nz = side.z * Math.cos(a) + bin.z * Math.sin(a);
        let rad = baseR, shade = 1;
        if (barkDisplacement) { const d = barkDisplacement(i, a, t); rad = Math.max(0.001, baseR + d.dr); shade = d.shade; }
        c.copy(baseC).multiplyScalar(shade);
        ring.push(this.addVertex(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad, nx, ny, nz, c, tip, part));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < radialSegs; j++) { const jn = (j + 1) % radialSegs; this.addTri(rings[i][j], rings[i][jn], rings[i + 1][j]); this.addTri(rings[i][jn], rings[i + 1][jn], rings[i + 1][j]); }
    if (capEnd && rings.length) { const lp = points[points.length - 1], lr = rings[rings.length - 1], ti = this.addVertex(lp.x, lp.y, lp.z, 0, 1, 0, colors[colors.length - 1], tipEnd, part); for (let j = 0; j < radialSegs; j++) this.addTri(lr[j], lr[(j + 1) % radialSegs], ti); }
  }
  addBead({ center, rx = 0.008, ry = 0.011, rz = 0.008, dir = null, colorBase, colorTip = null, tipVal = 0.72, part = 0 }) {
    const cTip = colorTip || colorBase, up = dir ? dir.clone().normalize() : new THREE.Vector3(0, 1, 0);
    const ref = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const s1 = new THREE.Vector3().crossVectors(up, ref).normalize(), s2 = new THREE.Vector3().crossVectors(up, s1).normalize();
    const iT = this.addVertex(center.x + up.x * ry, center.y + up.y * ry, center.z + up.z * ry, up.x, up.y, up.z, cTip, tipVal, part);
    const iB = this.addVertex(center.x - up.x * ry, center.y - up.y * ry, center.z - up.z * ry, -up.x, -up.y, -up.z, colorBase, tipVal, part);
    const iA = this.addVertex(center.x + s1.x * rx, center.y + s1.y * rx, center.z + s1.z * rx, s1.x, s1.y, s1.z, colorBase, tipVal, part);
    const iC = this.addVertex(center.x + s2.x * rz, center.y + s2.y * rz, center.z + s2.z * rz, s2.x, s2.y, s2.z, colorBase, tipVal, part);
    const iD = this.addVertex(center.x - s1.x * rx, center.y - s1.y * rx, center.z - s1.z * rx, -s1.x, -s1.y, -s1.z, colorBase, tipVal, part);
    const iE = this.addVertex(center.x - s2.x * rz, center.y - s2.y * rz, center.z - s2.z * rz, -s2.x, -s2.y, -s2.z, colorBase, tipVal, part);
    this.addTri(iT, iA, iC); this.addTri(iT, iC, iD); this.addTri(iT, iD, iE); this.addTri(iT, iE, iA);
    this.addTri(iB, iC, iA); this.addTri(iB, iD, iC); this.addTri(iB, iE, iD); this.addTri(iB, iA, iE);
  }
  addStarFlower(center, faceDir, radius, petals, petalCol, centerCol, tipVal, part) {
    const fwd = faceDir.clone().normalize(), ref = Math.abs(fwd.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(fwd, ref).normalize(), v = new THREE.Vector3().crossVectors(fwd, u).normalize();
    const blush = this.blushOverride || new THREE.Color('#f7e8ed');
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const pDir = u.clone().multiplyScalar(ca).addScaledVector(v, sa), pSide = u.clone().multiplyScalar(-sa).addScaledVector(v, ca);
      const pLen = radius * (p % 2 === 0 ? 1.04 : 0.94), pWid = radius * (petals === 3 ? 0.42 : 0.24);
      const base = center.clone().addScaledVector(pDir, radius * 0.08);
      const mid = center.clone().addScaledVector(pDir, pLen * 0.52).addScaledVector(fwd, radius * 0.06);
      const tip = center.clone().addScaledVector(pDir, pLen).addScaledVector(fwd, -radius * 0.12);
      const i0 = this.addVertex(base.x, base.y, base.z, fwd.x, fwd.y, fwd.z, blush, tipVal, part);
      const iL = this.addVertex(mid.x - pSide.x * pWid, mid.y - pSide.y * pWid, mid.z - pSide.z * pWid, fwd.x, fwd.y, fwd.z, petalCol, tipVal, part);
      const iR = this.addVertex(mid.x + pSide.x * pWid, mid.y + pSide.y * pWid, mid.z + pSide.z * pWid, fwd.x, fwd.y, fwd.z, petalCol, tipVal, part);
      const iT = this.addVertex(tip.x, tip.y, tip.z, fwd.x, fwd.y, fwd.z, petalCol, tipVal, part);
      this.addTri(i0, iL, iT); this.addTri(i0, iT, iR);
    }
    this.addBead({ center: center.clone().addScaledVector(fwd, radius * 0.2), rx: radius * 0.2, ry: radius * 0.2, rz: radius * 0.2, dir: fwd, colorBase: centerCol, colorTip: new THREE.Color('#ffd014'), tipVal, part });
  }
  addBellCluster(center, radius, count, color1, color2, tipVal, rand) {
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, r = radius * (0.22 + rand() * 0.65), drop = -radius * (0.25 + rand() * 0.85);
      const bx = center.x + Math.cos(a) * r, by = center.y + drop, bz = center.z + Math.sin(a) * r;
      const bl = radius * 0.44, bw = radius * 0.22;
      c.copy(color1).lerp(color2, rand() * 0.8);
      const iTop = this.addVertex(bx, by + bl * 0.38, bz, 0, 1, 0, color1, tipVal, 2);
      const iA = this.addVertex(bx + bw, by - bl, bz, 0.6, -0.4, 0, c, tipVal, 2);
      const iB = this.addVertex(bx - bw * 0.6, by - bl, bz + bw * 0.8, -0.4, -0.4, 0.6, color2, tipVal, 2);
      const iC = this.addVertex(bx - bw * 0.6, by - bl, bz - bw * 0.8, -0.4, -0.4, -0.6, c, tipVal, 2);
      this.addTri(iTop, iA, iB); this.addTri(iTop, iB, iC); this.addTri(iTop, iC, iA);
    }
  }
  addLeafSpray({ center, count = 10, leafLen = 0.14, leafWidth = 0.065, baseColor, tipColor, part = 1, tipVal = 0.7, rand, droop = 0.15 }) {
    const cMid = new THREE.Color(), cTip = new THREE.Color(), cBase = baseColor.clone().multiplyScalar(0.78);
    for (let i = 0; i < count; i++) {
      const yaw = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.6, elev = (rand() - 0.3) * 1.1;
      const len = leafLen * (0.75 + rand() * 0.5), wid = leafWidth * (0.75 + rand() * 0.4);
      const dir = new THREE.Vector3(Math.cos(yaw) * Math.cos(elev), Math.sin(elev), Math.sin(yaw) * Math.cos(elev)).normalize();
      const side = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw)).normalize(), up = new THREE.Vector3().crossVectors(side, dir).normalize();
      const p0 = center.clone().addScaledVector(dir, len * 0.1), pMid = p0.clone().addScaledVector(dir, len * 0.52).addScaledVector(up, len * 0.12), pTip = p0.clone().addScaledVector(dir, len).addScaledVector(up, -len * droop);
      const shade = 0.84 + rand() * 0.3; cMid.copy(baseColor).lerp(tipColor, 0.38 + rand() * 0.35).multiplyScalar(shade); cTip.copy(tipColor).multiplyScalar(0.95 + rand() * 0.15);
      const i0 = this.addVertex(p0.x, p0.y, p0.z, up.x, up.y, up.z, cBase, tipVal * 0.82, part);
      const iL = this.addVertex(pMid.x - side.x * wid * 0.5, pMid.y - side.y * wid * 0.5, pMid.z - side.z * wid * 0.5, up.x, up.y, up.z, cMid, tipVal, part);
      const iR = this.addVertex(pMid.x + side.x * wid * 0.5, pMid.y + side.y * wid * 0.5, pMid.z + side.z * wid * 0.5, up.x, up.y, up.z, cMid, tipVal, part);
      const iT = this.addVertex(pTip.x, pTip.y, pTip.z, dir.x, dir.y, dir.z, cTip, Math.min(1, tipVal + 0.14), part);
      this.addTri(i0, iL, iT); this.addTri(i0, iT, iR);
    }
  }
  addPlume(center, radius, color1, color2, tipVal, rand) {
    const len = radius * 5.0, count = 34, archYaw = rand() * Math.PI * 2, ax = Math.cos(archYaw), az = Math.sin(archYaw), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const t = i / count, a = i * 2.39996, env = Math.sin(Math.pow(t, 0.68) * Math.PI) * 1.25, r = radius * Math.max(0.16, env);
      const yOff = t * len * 0.95 - t * t * len * 0.36, bend = t * t * len * 0.50;
      const cx = center.x + ax * bend, cz = center.z + az * bend, px = cx + Math.cos(a) * r, py = center.y + yOff, pz = cz + Math.sin(a) * r, fl = r * 1.8;
      c.copy(color1).lerp(color2, t * 0.55 + rand() * 0.45);
      const i0 = this.addVertex(cx, py, cz, 0, 1, 0, color1, tipVal, 2);
      const i1 = this.addVertex(px, py + fl * 0.35, pz, Math.cos(a), 0.7, Math.sin(a), c, tipVal, 2);
      const i2 = this.addVertex(px - Math.sin(a) * fl * 0.45, py - fl * 0.12, pz + Math.cos(a) * fl * 0.45, Math.cos(a), 0.4, Math.sin(a), color2, tipVal, 2);
      this.addTri(i0, i1, i2);
    }
  }
  build(bendStrength = 0.5) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('aTipness', new THREE.Float32BufferAttribute(this.tipness, 1));
    g.setAttribute('aPartType', new THREE.Float32BufferAttribute(this.partType, 1));
    g.setIndex(this.indices); g.computeVertexNormals(); g.computeBoundingBox();
    const midY = (g.boundingBox.min.y + g.boundingBox.max.y) * 0.38;
    const pos = g.attributes.position, norm = g.attributes.normal, part = g.attributes.aPartType;
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      if (part.getX(i) >= 0.5) {
        v.set(pos.getX(i), Math.max(0.05, pos.getY(i) - midY), pos.getZ(i)).normalize();
        n.set(norm.getX(i), norm.getY(i), norm.getZ(i)).lerp(v, bendStrength).normalize();
        norm.setXYZ(i, n.x, n.y, n.z);
      }
    }
    norm.needsUpdate = true; g.computeBoundingSphere(); return g;
  }
}

// === HIGH-RES 512x512 ALPHA-CUT BOTANICAL CARD TEXTURE GENERATORS (ZERO FLAT TRIANGLES) ===
function makeToetoePlumeCardTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 512, 512);
  const rand = mulberry32(9041);
  // Delicate arching central rachis
  ctx.strokeStyle = 'rgba(218, 198, 148, 0.88)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(256, 504); ctx.quadraticCurveTo(258, 280, 312, 42); ctx.stroke();
  // Hundreds of soft feathery translucent cream-gold silky strands
  for (let i = 0; i < 420; i++) {
    const t = Math.pow(rand(), 0.88);
    const sx = 256 + t * t * 56, sy = 480 - t * 432;
    const env = Math.sin(Math.pow(t, 0.62) * Math.PI);
    const side = rand() > 0.5 ? 1 : -1;
    const spread = (32 + rand() * 118) * (0.28 + env * 0.92);
    const rise = 28 + rand() * 68;
    const ex = sx + side * spread + t * 28, ey = sy - rise + t * 18;
    const cx1 = sx + side * spread * 0.45, cy1 = sy - rise * 0.88;
    const warm = rand();
    const r = Math.round(238 + warm * 16), g = Math.round(224 + warm * 20), b = Math.round(182 + warm * 34);
    ctx.strokeStyle = `rgba(${r},${g},${b},${(0.24 + env * 0.46 * rand()).toFixed(3)})`;
    ctx.lineWidth = 1.1 + rand() * 2.1;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cx1, cy1, ex, ey); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}

function makePongaFrondCardTex(underside = false) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 512, 512);
  // Central frond rachis
  ctx.strokeStyle = underside ? '#9ea89e' : '#2a3d1c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(256, 508); ctx.lineTo(256, 18); ctx.stroke();
  // 28 pairs of finely serrated bipinnate ponga pinnae tapering smoothly to the tip
  const pairs = 28;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = 486 - t * 452;
    const env = Math.sin(Math.pow(t, 0.64) * Math.PI * 0.95 + 0.14);
    const pinnaLen = (26 + env * 202) * (1 - t * 0.12);
    const pinnaW = 8 + env * 13;
    for (const side of [-1, 1]) {
      const ex = 256 + side * pinnaLen, ey = y - pinnaLen * (0.14 + t * 0.22);
      ctx.strokeStyle = underside ? '#b7c2b9' : '#355423'; ctx.lineWidth = Math.max(1.2, 2.4 * (1 - t * 0.6));
      ctx.beginPath(); ctx.moveTo(256, y); ctx.quadraticCurveTo(256 + side * pinnaLen * 0.5, y - pinnaLen * 0.05, ex, ey); ctx.stroke();
      const segs = Math.max(5, Math.round(pinnaLen / 13));
      for (let s = 0; s < segs; s++) {
        const st = s / segs;
        const lx = 256 + side * pinnaLen * st, ly = y - pinnaLen * (0.14 + t * 0.22) * st;
        const lw = pinnaW * (1 - st * 0.72) * 0.48, lh = 5.5 + (1 - st) * 5.2;
        const shade = 0.85 + 0.24 * Math.sin(i * 0.7 + s * 0.4);
        if (underside) {
          const g = Math.round(224 * shade), b = Math.round(228 * shade);
          ctx.fillStyle = `rgb(${Math.min(255, g - 4)},${Math.min(255, g + 6)},${Math.min(255, b)})`;
        } else {
          const r = Math.round((36 + t * 34) * shade), g = Math.round((86 + t * 48) * shade), b = Math.round((28 + t * 18) * shade);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
        }
        for (const sub of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(lx + side * 4, ly + sub * lw * 0.75, lh * 0.65, lw * 0.58, side * sub * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}

function makeKowhaiSprayCardTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 512, 512);
  const rand = mulberry32(4117);
  // Fine central branching twigs + 10 compound pinnate stems with tiny rounded NZ kōwhai leaflets
  const stems = 10;
  for (let s = 0; s < stems; s++) {
    const a = (s / stems) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const len = 138 + rand() * 88;
    const sx = 256 + Math.cos(a) * 14, sy = 266 + Math.sin(a) * 14;
    const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len + 18;
    ctx.strokeStyle = '#5a4d3c'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + ex) * 0.5, (sy + ey) * 0.5 - 14, ex, ey); ctx.stroke();
    const pairs = 9;
    for (let k = 1; k <= pairs; k++) {
      const t = k / (pairs + 0.5);
      const px = sx + (ex - sx) * t, py = sy + (ey - sy) * t - Math.sin(t * Math.PI) * 8;
      const nx = -Math.sin(a), ny = Math.cos(a);
      const lSize = (11 + (1 - Math.abs(t - 0.45)) * 7) * (0.85 + rand() * 0.3);
      for (const side of [-1, 1]) {
        const lx = px + nx * side * lSize * 0.95, ly = py + ny * side * lSize * 0.95;
        const g = Math.round(106 + t * 44 + rand() * 22);
        const r = Math.round(58 + t * 34 + rand() * 14);
        const b = Math.round(42 + rand() * 16);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.ellipse(lx, ly, lSize * 0.78, lSize * 0.48, a + side * 1.05, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Hanging golden tubular NZ kōwhai bell blossoms
  for (let fl = 0; fl < 6; fl++) {
    const fx = 155 + rand() * 202, fy = 175 + rand() * 195;
    const grad = ctx.createLinearGradient(fx, fy - 12, fx, fy + 38);
    grad.addColorStop(0, '#c69a18'); grad.addColorStop(0.55, '#f2c422'); grad.addColorStop(1, '#ffe468');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fx - 5, fy - 10);
    ctx.quadraticCurveTo(fx - 15, fy + 12, fx - 10, fy + 34);
    ctx.quadraticCurveTo(fx, fy + 40, fx + 10, fy + 32);
    ctx.quadraticCurveTo(fx + 14, fy + 10, fx + 5, fy - 10);
    ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}

class CardGeometryBuilder {
  constructor() { this.positions = []; this.normals = []; this.uvs = []; this.tipness = []; this.indices = []; }
  addCurvedCard({ origin, dir, side, up, length, width, arch = 0.22, droop = 0.16, segs = 4, tipBase = 0.35, tipEnd = 1.0, normalOffset = 0 }) {
    const baseIdx = this.positions.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const fwdDist = t * length;
      const yArc = Math.sin(t * Math.PI * 0.84) * length * arch - t * t * length * droop;
      const cx = origin.x + dir.x * fwdDist + up.x * (yArc + normalOffset);
      const cy = origin.y + dir.y * fwdDist + up.y * (yArc + normalOffset);
      const cz = origin.z + dir.z * fwdDist + up.z * (yArc + normalOffset);
      const hw = width * 0.5;
      const tv = tipBase + (tipEnd - tipBase) * t;
      this.positions.push(cx - side.x * hw, cy - side.y * hw, cz - side.z * hw, cx + side.x * hw, cy + side.y * hw, cz + side.z * hw);
      this.normals.push(up.x, up.y, up.z, up.x, up.y, up.z);
      this.uvs.push(0, t, 1, t);
      this.tipness.push(tv, tv);
    }
    for (let s = 0; s < segs; s++) {
      const i0 = baseIdx + s * 2, i1 = i0 + 1, i2 = i0 + 2, i3 = i0 + 3;
      this.indices.push(i0, i1, i2, i1, i3, i2);
    }
  }
  addCrossedCanopyCard(center, size, tipVal, rand) {
    for (let k = 0; k < 2; k++) {
      const yaw = rand() * Math.PI * 2 + k * Math.PI * 0.5;
      const pitch = (rand() - 0.5) * 0.52;
      const dir = new THREE.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)).normalize();
      const side = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw)).normalize();
      const up = new THREE.Vector3().crossVectors(side, dir).normalize();
      const orig = center.clone().addScaledVector(dir, -size * 0.5);
      this.addCurvedCard({ origin: orig, dir, side, up, length: size, width: size, arch: 0.14, droop: 0.14, segs: 2, tipBase: tipVal * 0.85, tipEnd: Math.min(1, tipVal + 0.12) });
    }
  }
  build(sphericalNormals = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute('aTipness', new THREE.Float32BufferAttribute(this.tipness, 1));
    g.setIndex(this.indices);
    if (sphericalNormals) {
      g.computeBoundingBox();
      const midY = (g.boundingBox.min.y + g.boundingBox.max.y) * 0.45;
      const pos = g.attributes.position, norm = g.attributes.normal, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.set(pos.getX(i), Math.max(0.08, pos.getY(i) - midY), pos.getZ(i)).normalize();
        norm.setXYZ(i, v.x, v.y, v.z);
      }
      norm.needsUpdate = true;
    }
    g.computeBoundingSphere(); return g;
  }
}

function makeSeededRand(seedInit) { let seed = seedInit >>> 0; return () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; }; }
function createBotanicalSprayTexture(species = "pohutukawa", withFlowers = false) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 512, 512);
  const rand2 = makeSeededRand(species === "pohutukawa" ? withFlowers ? 7711 : 7701 : withFlowers ? 8811 : 8801);
  const drawLeaf = (x, y, len, wid, ang, colDark, colMid, colLight, aoFactor) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = "rgba(8, 16, 8, 0.28)";
    ctx.beginPath();
    ctx.ellipse(len * 0.48 + 3, 4, len * 0.52, wid * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(0, -wid * 0.5, len, wid * 0.5);
    grad.addColorStop(0, colDark);
    grad.addColorStop(0.55, colMid);
    grad.addColorStop(1, colLight);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -wid * 0.65, len * 0.78, -wid * 0.52, len, 0);
    ctx.bezierCurveTo(len * 0.78, wid * 0.52, len * 0.25, wid * 0.65, 0, 0);
    ctx.closePath();
    ctx.fill();
    if (aoFactor > 0.05) {
      const aoGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.65);
      aoGrad.addColorStop(0, `rgba(10, 18, 9, ${aoFactor})`);
      aoGrad.addColorStop(1, "rgba(10, 18, 9, 0)");
      ctx.fillStyle = aoGrad;
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(155, 178, 118, 0.38)";
    ctx.lineWidth = Math.max(1, wid * 0.065);
    ctx.beginPath();
    ctx.moveTo(len * 0.06, 0);
    ctx.lineTo(len * 0.88, 0);
    ctx.stroke();
    ctx.restore();
  };
  const drawPohutukawaBloom = (cx, cy, radius) => {
    ctx.save();
    ctx.translate(cx, cy);
    const core = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 0.52);
    core.addColorStop(0, "rgba(110, 12, 18, 0.96)");
    core.addColorStop(1, "rgba(175, 22, 30, 0.0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
    ctx.fill();
    const count = 46;
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2 + (rand2() - 0.5) * 0.14;
      const r = radius * (0.58 + rand2() * 0.44);
      const ex = Math.cos(a) * r;
      const ey = Math.sin(a) * r;
      const cr = 175 + Math.floor(rand2() * 52);
      const cg = 18 + Math.floor(rand2() * 24);
      const cb = 24 + Math.floor(rand2() * 22);
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.94)`;
      ctx.lineWidth = 1.6 + rand2() * 1.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      ctx.quadraticCurveTo(ex * 0.5 + (rand2() - 0.5) * 8, ey * 0.5 + (rand2() - 0.5) * 8, ex, ey);
      ctx.stroke();
      ctx.fillStyle = "rgba(242, 198, 78, 0.92)";
      ctx.beginPath();
      ctx.arc(ex, ey, 1.5 + rand2() * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  const drawKowhaiRaceme = (cx, cy, scale2) => {
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 6; i++) {
      const ox = (rand2() - 0.5) * 28 * scale2;
      const oy = i * 9 * scale2 + rand2() * 6;
      const ang = Math.PI * 0.5 + (rand2() - 0.5) * 0.55;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(0, scale2 * -7, scale2 * 26, scale2 * 7);
      grad.addColorStop(0, "#9a6b08");
      grad.addColorStop(0.35, "#d89f12");
      grad.addColorStop(0.85, "#f2c629");
      grad.addColorStop(1, "#ffe168");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, scale2 * -4);
      ctx.bezierCurveTo(scale2 * 10, scale2 * -8, scale2 * 22, scale2 * -6, scale2 * 28, 0);
      ctx.bezierCurveTo(scale2 * 22, scale2 * 7, scale2 * 10, scale2 * 6, 0, scale2 * 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };
  const twigs = [{
    x0: 256,
    y0: 472,
    x1: 256,
    y1: 112,
    cx: 244,
    cy: 290
  }, {
    x0: 254,
    y0: 410,
    x1: 108,
    y1: 196,
    cx: 170,
    cy: 315
  }, {
    x0: 258,
    y0: 398,
    x1: 406,
    y1: 186,
    cx: 342,
    cy: 302
  }, {
    x0: 250,
    y0: 305,
    x1: 122,
    y1: 118,
    cx: 180,
    cy: 205
  }, {
    x0: 262,
    y0: 292,
    x1: 392,
    y1: 112,
    cx: 332,
    cy: 196
  }, {
    x0: 256,
    y0: 448,
    x1: 164,
    y1: 326,
    cx: 204,
    cy: 392
  }, {
    x0: 256,
    y0: 444,
    x1: 354,
    y1: 322,
    cx: 312,
    cy: 388
  }];
  ctx.lineCap = "round";
  for (let t = 0; t < twigs.length; t++) {
    const tw = twigs[t];
    ctx.strokeStyle = species === "pohutukawa" ? "#3d3025" : "#4a3d2d";
    ctx.lineWidth = t === 0 ? 7.5 : 4.5;
    ctx.beginPath();
    ctx.moveTo(tw.x0, tw.y0);
    ctx.quadraticCurveTo(tw.cx, tw.cy, tw.x1, tw.y1);
    ctx.stroke();
  }
  if (species === "pohutukawa") {
    for (let layer = 0; layer < 2; layer++) {
      for (const tw of twigs) {
        const pairs = layer === 0 ? 7 : 5;
        for (let i = 1; i <= pairs; i++) {
          const u = i / (pairs + 0.35);
          const inv = 1 - u;
          const px2 = inv * inv * tw.x0 + inv * 2 * u * tw.cx + u * u * tw.x1;
          const py2 = inv * inv * tw.y0 + inv * 2 * u * tw.cy + u * u * tw.y1;
          const tx = inv * 2 * (tw.cx - tw.x0) + u * 2 * (tw.x1 - tw.cx);
          const ty = inv * 2 * (tw.cy - tw.y0) + u * 2 * (tw.y1 - tw.cy);
          const baseAng = Math.atan2(ty, tx);
          for (const side of [-1, 1]) {
            const ang = baseAng + side * (0.62 + rand2() * 0.45) + (rand2() - 0.5) * 0.18;
            const len = (layer === 0 ? 54 : 44) + rand2() * 24;
            const wid = len * (0.42 + rand2() * 0.1);
            const shade = layer === 0 ? 0 : 0.25 + rand2() * 0.25;
            const dCol = layer === 0 ? "#142614" : "#1d341a";
            const mCol = layer === 0 ? "#223b1e" : shade > 0.38 ? "#365429" : "#2a4622";
            drawLeaf(px2, py2, len, wid, ang, dCol, mCol, layer === 0 ? "#314e27" : "#496836", layer === 0 ? 0.45 : 0.22);
          }
        }
        const tipAng = Math.atan2(tw.y1 - tw.cy, tw.x1 - tw.cx);
        drawLeaf(tw.x1, tw.y1, 46 + rand2() * 14, 21, tipAng + (rand2() - 0.5) * 0.35, "#1e361b", "#335228", "#4c6d38", 0.15);
      }
    }
    if (withFlowers) {
      const bloomAnchors = [[256, 128, 52], [134, 178, 46], [380, 172, 48], [182, 126, 42], [336, 124, 44], [256, 224, 40]];
      for (const [bx, by, br] of bloomAnchors) {
        drawPohutukawaBloom(bx + (rand2() - 0.5) * 18, by + (rand2() - 0.5) * 18, br * (0.88 + rand2() * 0.24));
      }
    }
  } else {
    for (let layer = 0; layer < 2; layer++) {
      for (const tw of twigs) {
        const rachisCount = layer === 0 ? 5 : 3;
        for (let i = 1; i <= rachisCount; i++) {
          const u = i / (rachisCount + 0.3);
          const inv = 1 - u;
          const px2 = inv * inv * tw.x0 + inv * 2 * u * tw.cx + u * u * tw.x1;
          const py2 = inv * inv * tw.y0 + inv * 2 * u * tw.cy + u * u * tw.y1;
          const baseAng = Math.atan2(tw.y1 - tw.y0, tw.x1 - tw.x0);
          for (const side of [-1, 1]) {
            const rAng = baseAng + side * (0.75 + rand2() * 0.35);
            const rLen = 46 + rand2() * 24;
            for (let k = 1; k <= 8; k++) {
              const f = k / 8.4;
              const lx = px2 + Math.cos(rAng) * rLen * f;
              const ly = py2 + Math.sin(rAng) * rLen * f;
              for (const ls of [-1, 1]) {
                const lAng = rAng + ls * 1.15;
                drawLeaf(lx, ly, 9 + rand2() * 4, 4.8 + rand2() * 1.8, lAng, layer === 0 ? "#1b3012" : "#264218", layer === 0 ? "#2b491c" : "#3d6124", layer === 0 ? "#3f6327" : "#567d31", layer === 0 ? 0.36 : 0.16);
              }
            }
          }
        }
      }
    }
    if (withFlowers) {
      const racemeAnchors = [[254, 150, 1.05], [148, 198, 0.95], [362, 192, 0.98], [195, 134, 0.9], [320, 138, 0.92]];
      for (const [bx, by, bs] of racemeAnchors) {
        drawKowhaiRaceme(bx + (rand2() - 0.5) * 16, by + (rand2() - 0.5) * 16, bs);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// === REAL BRANCHING NZ TREES (recursive limbs + layered leaf-spray clusters, studio spray textures) ===
// Spray textures are Kate's studio leaf sprays (nz-planting-studio/studio-src/src/engine/heroTree.js).
function addSprayCard(cards, at, outDir, size, tipVal, rand) {
  // A spray card hinges at its twig and fans outward + upward, rolled to a random angle so clusters read in 3D
  const dir = outDir.clone().add(new THREE.Vector3((rand() - 0.5) * 0.7, 0.35 + rand() * 0.5, (rand() - 0.5) * 0.7)).normalize();
  const ref = Math.abs(dir.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const side0 = new THREE.Vector3().crossVectors(dir, ref).normalize();
  const up0 = new THREE.Vector3().crossVectors(side0, dir).normalize();
  const roll = (rand() - 0.5) * 1.8;
  const side = side0.clone().multiplyScalar(Math.cos(roll)).addScaledVector(up0, Math.sin(roll));
  const up = new THREE.Vector3().crossVectors(side, dir).normalize();
  cards.addCurvedCard({ origin: at.clone().addScaledVector(dir, -size * 0.06), dir, side, up, length: size, width: size * 0.92, arch: 0.10, droop: 0.22 + rand() * 0.12, segs: 3, tipBase: tipVal * 0.8, tipEnd: Math.min(1, tipVal + 0.15) });
  // atlas: left half = leaves only, right half = flowering spray
  const half = rand() < (cards.flowerShare ?? 0.35) ? 0.5 : 0.0;
  for (let i = cards.uvs.length - 16; i < cards.uvs.length; i += 2) cards.uvs[i] = cards.uvs[i] * 0.5 + half;
}
function makeSprayAtlas(species) {
  const a = createBotanicalSprayTexture(species, false).image, b = createBotanicalSprayTexture(species, true).image;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d'); ctx.drawImage(a, 0, 0); ctx.drawImage(b, 512, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Individual botanical leaves (ovate/elliptic silhouette with crown-interior AO & rounded outward normals)
function addLeaf(b, at, dir, len, wid, col, colTip, crownC, tipVal) {
  const d = dir.clone().normalize(), ref = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(d, ref).normalize();
  const fromC = at.clone().sub(crownC);
  const n = fromC.clone().normalize().multiplyScalar(0.68).add(new THREE.Vector3(0, 0.42, 0)).normalize();
  // subtle crown-interior AO: deeper shade inside the crown, sunlit outer tips
  const crownAO = 0.62 + 0.38 * Math.min(1, fromC.length() / 2.2);
  const c0 = col.clone().multiplyScalar(crownAO * 0.92), c1 = colTip.clone().multiplyScalar(crownAO * 1.04);
  const pLow = at.clone().addScaledVector(d, len * 0.32), pHigh = at.clone().addScaledVector(d, len * 0.72), tip = at.clone().addScaledVector(d, len);
  const arch = n.clone().multiplyScalar(len * 0.09), w1 = wid * 0.92, w2 = wid * 0.74;
  const i0 = b.addVertex(at.x, at.y, at.z, n.x, n.y, n.z, c0, tipVal, 1);
  const i1 = b.addVertex(pLow.x + side.x * w1 + arch.x, pLow.y + side.y * w1 + arch.y, pLow.z + side.z * w1 + arch.z, n.x, n.y, n.z, c0, tipVal, 1);
  const i2 = b.addVertex(pLow.x - side.x * w1 + arch.x, pLow.y - side.y * w1 + arch.y, pLow.z - side.z * w1 + arch.z, n.x, n.y, n.z, c0, tipVal, 1);
  const i3 = b.addVertex(pHigh.x + side.x * w2 + arch.x * 0.8, pHigh.y + side.y * w2 + arch.y * 0.8, pHigh.z + side.z * w2 + arch.z * 0.8, n.x, n.y, n.z, c1, tipVal, 1);
  const i4 = b.addVertex(pHigh.x - side.x * w2 + arch.x * 0.8, pHigh.y - side.y * w2 + arch.y * 0.8, pHigh.z - side.z * w2 + arch.z * 0.8, n.x, n.y, n.z, c1, tipVal, 1);
  const i5 = b.addVertex(tip.x, tip.y, tip.z, n.x, n.y, n.z, c1, Math.min(1, tipVal + 0.05), 1);
  b.addTri(i0, i1, i2); b.addTri(i1, i3, i2); b.addTri(i2, i3, i4); b.addTri(i3, i5, i4);
}
// Drooping tubular kōwhai bell blossom (soft pendulous bell instead of spiky flat star-triangles)
function addBellFlower(b, at, dir, len, rad, colA, colB, tipVal) {
  const d = dir.clone().normalize(), ref = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(d, ref).normalize(), v = new THREE.Vector3().crossVectors(d, u).normalize();
  const iTop = b.addVertex(at.x, at.y, at.z, 0, 1, 0, colA, tipVal, 2);
  const mid = at.clone().addScaledVector(d, len * 0.55), mouth = at.clone().addScaledVector(d, len);
  const mIdx = [], eIdx = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const nx = u.x * ca + v.x * sa, ny = u.y * ca + v.y * sa, nz = u.z * ca + v.z * sa;
    mIdx.push(b.addVertex(mid.x + nx * rad, mid.y + ny * rad, mid.z + nz * rad, nx, ny + 0.3, nz, colA, tipVal, 2));
    eIdx.push(b.addVertex(mouth.x + nx * rad * 1.18, mouth.y + ny * rad * 1.18, mouth.z + nz * rad * 1.18, nx, ny - 0.2, nz, colB, Math.min(1, tipVal + 0.06), 2));
  }
  for (let k = 0; k < 5; k++) {
    const k2 = (k + 1) % 5;
    b.addTri(iTop, mIdx[k], mIdx[k2]);
    b.addTri(mIdx[k], eIdx[k], mIdx[k2]);
    b.addTri(mIdx[k2], eIdx[k], eIdx[k2]);
  }
}
function addLeafCluster(b, at, out, P, rand, crownC, tipVal) {
  const L = P.leaf, cA = new THREE.Color(), cB = new THREE.Color();
  for (let k = 0; k < P.leavesPerTip; k++) {
    const off = new THREE.Vector3((rand() - 0.5), (rand() - 0.35) * 0.8, (rand() - 0.5)).multiplyScalar(P.clusterR);
    const p = at.clone().add(off);
    const dir = out.clone().multiplyScalar(0.6).add(new THREE.Vector3((rand() - 0.5) * 1.55, 0.28 - P.weep * rand() * 1.55, (rand() - 0.5) * 1.55)).normalize();
    const v = 0.80 + rand() * 0.34;
    cA.copy(P.leafCol).multiplyScalar(v); cB.copy(P.leafTip).multiplyScalar(v);
    addLeaf(b, p, dir, L * (0.75 + rand() * 0.45), L * P.leafW, cA, cB, crownC, tipVal);
  }
  // flowers at the tips: pōhutukawa crimson brushes, kōwhai drooping golden bells
  if (rand() < P.flowerP) for (let f = 0; f < P.flowersPerTip; f++) {
    const q = at.clone().add(new THREE.Vector3((rand() - 0.5), P.bells ? -0.35 - rand() * 0.55 : rand() * 0.55, (rand() - 0.5)).multiplyScalar(P.clusterR * 0.88));
    if (P.bells) {
      addBellFlower(b, q, new THREE.Vector3((rand() - 0.5) * 0.35, -1, (rand() - 0.5) * 0.35), P.flowerR * 1.05, P.flowerR * 0.32, P.flowerCol, P.flowerCol2, Math.min(1, tipVal + 0.08));
    } else {
      b.blushOverride = P.flowerCol; b.addStarFlower(q, out.clone().add(new THREE.Vector3(0, 0.9, 0)).normalize(), P.flowerR, P.flowerPetals, P.flowerCol, P.flowerCol2, Math.min(1, tipVal + 0.08), 2); b.blushOverride = null;
    }
  }
}
function growTree(b, cards, P, rand) {
  const crownC = new THREE.Vector3(0, P.H * P.crownMid, 0);
  const grow = (p, dir, len, r, depth, tip0) => {
    const bend = new THREE.Vector3((rand() - 0.5) * P.gnarl, (rand() - 0.5) * P.gnarl * 0.5, (rand() - 0.5) * P.gnarl);
    const d2 = dir.clone().add(bend).add(new THREE.Vector3(0, -P.droop * (1 - depth / P.depth), 0)).normalize();
    const mid = p.clone().addScaledVector(dir, len * 0.5).addScaledVector(bend, len * 0.15);
    const end = mid.clone().addScaledVector(d2, len * 0.5);
    const tip1 = Math.min(0.98, tip0 + 0.18);
    b.addBranch({ points: [p, mid, end], rStart: r, rEnd: r * 0.62, radialSegs: depth >= P.depth - 1 ? 8 : depth > 1 ? 5 : 4, color: P.bark, part: 0, tipStart: tip0, tipEnd: tip1 });
    if (depth <= 0) {
      const out = end.clone().sub(crownC).setY(0).normalize();
      if (P.leafMode) { addLeafCluster(b, end, out, P, rand, crownC, tip1); return; }
      for (let k = 0; k < P.spraysPerTip; k++) addSprayCard(cards, end, out, P.spray * (0.8 + rand() * 0.45), tip1, rand);
      return;
    }
    if (P.leafMode) { if (depth <= 1) addLeafCluster(b, mid, mid.clone().sub(crownC).setY(0).normalize(), { ...P, leavesPerTip: Math.round(P.leavesPerTip * 0.6), flowerP: 0 }, rand, crownC, tip0 + 0.1); }
    else if (depth <= 2) { const out = mid.clone().sub(crownC).setY(0).normalize(); for (let k = 0; k < (depth <= 1 ? 2 : 1); k++) addSprayCard(cards, mid, out, P.spray * 0.9, tip0 + 0.1, rand); }
    const n = P.kids + (rand() < 0.4 ? 1 : 0);
    const base = rand() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const az = base + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.6;
      const perp = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
      const cd = d2.clone().multiplyScalar(Math.cos(P.spread)).addScaledVector(perp, Math.sin(P.spread)).add(new THREE.Vector3(0, P.rise, 0)).normalize();
      // keep limbs heading out of the crown, never back through the trunk
      const radial = end.clone().setY(0); if (radial.lengthSq() > 0.01) cd.addScaledVector(radial.normalize(), P.outward).normalize();
      grow(end, cd, len * P.lenRatio * (0.85 + rand() * 0.3), r * P.rRatio, depth - 1, tip1);
    }
  };
  // fill the crown volume so the canopy reads as one dense mass, not separate sprays on sticks
  // r9: a denser crown fill on wide screens (phones keep the lighter count)
  const fills = Math.round(P.H * (P.leafMode ? (matchMedia('(max-width: 820px)').matches ? 22 : 28) : 14));
  for (let k = 0; k < fills; k++) {
    const u = rand() * Math.PI * 2, v = Math.acos(2 * rand() - 1) * 0.75, rr = Math.pow(rand(), 0.4);
    const out = new THREE.Vector3(Math.sin(v) * Math.cos(u), Math.cos(v) * 0.6, Math.sin(v) * Math.sin(u));
    const cw = P.crownW || 0.55, at = crownC.clone().add(new THREE.Vector3(out.x * P.H * cw * rr, out.y * P.H * 0.3 * rr, out.z * P.H * cw * rr));
    if (P.leafMode) addLeafCluster(b, at, out.clone().setY(0).normalize(), P, rand, crownC, 0.7 + rr * 0.25);
    else addSprayCard(cards, at, out.clone().setY(0).normalize(), P.spray * (0.85 + rand() * 0.4), 0.7 + rr * 0.25, rand);
  }
  for (let s = 0; s < P.stems; s++) {
    const az = (s / P.stems) * Math.PI * 2 + rand() * 0.8;
    const d = new THREE.Vector3(Math.cos(az) * P.stemLean, 1, Math.sin(az) * P.stemLean).normalize();
    grow(new THREE.Vector3(Math.cos(az) * 0.05, -0.05, Math.sin(az) * 0.05), d, P.H * P.trunkFrac, P.r0, P.depth, 0);
  }
}
// Tī kōuka (Cordyline australis), mature: one pale, corky grey-brown trunk to under half height, then repeated forking
// into a broad rounded crown of separate heads. Each head is a dense burst of long, narrow, arching leaves (upright in
// the middle, bending outward and down at the edge) over a short skirt of dry straw-coloured leaves.
function buildCabbageTree(b, H, rand) {
  const bark = new THREE.Color('#8c806d'), pale = new THREE.Color('#a89c88');
  const leafB = new THREE.Color('#4f6e2c'), leafT = new THREE.Color('#a7b86a'), dead = new THREE.Color('#b3a074'), deadT = new THREE.Color('#8f7b52');
  const fork = new THREE.Vector3(0.04, H * 0.42, -0.02);
  { const pts = [], rads = [], cols = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push(new THREE.Vector3(0.04 * t * t, -0.05 + t * (fork.y + 0.05), -0.02 * t)); rads.push(0.16 - t * 0.04 + (t < 0.1 ? (0.1 - t) * 0.8 : 0)); cols.push(i % 3 === 0 ? pale : bark); }
    b.addProfileTube({ points: pts, radii: rads, colors: cols, radialSegs: 14, part: 0, tipStart: 0, tipEnd: 0.18, barkDisplacement: (i, a) => { const v = Math.sin(a * 11 + Math.sin(i * 0.7) * 0.8); return { dr: v * 0.013 + Math.sin(a * 29 + i) * 0.004, shade: v < -0.3 ? 0.72 : 1.06 }; } }); }
  // three limbs from the fork, each forking again: five to seven heads in a crown about half the height across
  const heads = [], limbs = 3, crownR = H * 0.27;
  for (let i = 0; i < limbs; i++) {
    const az = (i / limbs) * Math.PI * 2 + (rand() - 0.5) * 0.6;
    const knee = new THREE.Vector3(fork.x + Math.cos(az) * crownR * 0.42, H * (0.6 + rand() * 0.05), fork.z + Math.sin(az) * crownR * 0.42);
    b.addBranch({ points: [fork, fork.clone().lerp(knee, 0.55).add(new THREE.Vector3(0, 0.06, 0)), knee], rStart: 0.105, rEnd: 0.085, radialSegs: 7, color: bark, part: 0, tipStart: 0.18, tipEnd: 0.3 });
    const n = i === 0 || rand() < 0.6 ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const a2 = az + (n === 1 ? 0 : (j ? 0.55 : -0.55)) + (rand() - 0.5) * 0.25, r2 = crownR * (0.82 + rand() * 0.28);
      const head = new THREE.Vector3(fork.x + Math.cos(a2) * r2, H * (0.8 + rand() * 0.1), fork.z + Math.sin(a2) * r2);
      b.addBranch({ points: [knee, knee.clone().lerp(head, 0.5).add(new THREE.Vector3(0, 0.08, 0)), head], rStart: 0.08, rEnd: 0.06, radialSegs: 6, color: bark, part: 0, tipStart: 0.3, tipEnd: 0.42 });
      heads.push(head);
    }
  }
  for (const head of heads) {
    // dry skirt, hanging close under the head
    for (let k = 0; k < 12; k++) b.addBlade({ origin: head.clone().add(new THREE.Vector3(0, -0.03, 0)), yaw: rand() * Math.PI * 2, tilt: 2.55 + rand() * 0.35, arch: 0.1, length: 0.34 + rand() * 0.12, baseWidth: 0.04, keel: 0.004, segments: 3, baseColor: dead, tipColor: deadT, part: 1, tipBase: 0.35, tipScale: 0.35, minY: -10 });
    // the living head: a dense round burst, spaced on a golden spiral from upright to drooping
    const N = 92, lean = 0.06;
    for (let k = 0; k < N; k++) {
      const ring = Math.sqrt((k + 0.5) / N), yaw = k * 2.39996 + rand() * 0.2;
      b.addBlade({ origin: head, yaw, tilt: lean + ring * 1.55, arch: 0.18 + ring * 0.55, length: 0.74 + rand() * 0.26 - ring * 0.06, baseWidth: 0.066, keel: 0.008, segments: 4, baseColor: leafB, tipColor: leafT, part: 1, tipBase: 0.45, tipScale: 0.5, minY: -10 });
    }
  }
}
function buildFernFrond(b, crown, yaw, fl, lift, colTop, colTip, colUnder, rand) {
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw), rx = -sinY, rz = cosY;
  const rPts = [];
  for (let r = 0; r <= 8; r++) { const t = r / 8, ang = lift + 1.15 * Math.pow(t, 1.6); rPts.push(new THREE.Vector3(crown.x + cosY * Math.sin(ang) * fl * t, crown.y + Math.cos(ang) * fl * t * 0.9, crown.z + sinY * Math.sin(ang) * fl * t)); }
  b.addProfileTube({ points: rPts, radii: rPts.map((_, i) => 0.022 * (1 - i / 9)), colors: rPts.map(() => new THREE.Color('#4a3b2a')), radialSegs: 4, part: 0, tipStart: 0.4, tipEnd: 0.95 });
  for (let k = 1; k <= 22; k++) {
    const t = k / 23, fi = t * 8, i0 = Math.min(7, Math.floor(fi)), pB = rPts[i0].clone().lerp(rPts[i0 + 1], fi - i0);
    const tang = rPts[i0 + 1].clone().sub(rPts[i0]).normalize();
    const env = Math.sin(Math.pow(t, 0.8) * Math.PI * 0.92 + 0.1), pLen = fl * 0.30 * env, pWid = 0.05 + env * 0.03, tv = 0.5 + t * 0.5;
    for (const side of [-1, 1]) {
      const outD = new THREE.Vector3(rx * side * 0.9 + tang.x * 0.35, 0.12 + tang.y * 0.3, rz * side * 0.9 + tang.z * 0.35).normalize();
      const nrm = new THREE.Vector3().crossVectors(outD, tang).multiplyScalar(side).normalize(); if (nrm.y < 0) nrm.negate();
      for (const layer of [0, 1]) {
        const off = layer ? -0.012 : 0, c0 = layer ? colUnder : colTop, c1 = layer ? colUnder : colTip;
        const o = (v) => v.clone().addScaledVector(nrm, off);
        const pM = o(pB.clone().addScaledVector(outD, pLen * 0.5)), pE = o(pB.clone().addScaledVector(outD, pLen).add(new THREE.Vector3(0, -pLen * 0.12, 0))), w = tang.clone().multiplyScalar(pWid * 0.5), p0 = o(pB);
        const n = layer ? nrm.clone().negate() : nrm;
        const i0v = b.addVertex(p0.x, p0.y, p0.z, n.x, n.y, n.z, c0, tv * 0.9, 1), i1 = b.addVertex(pM.x + w.x, pM.y + w.y, pM.z + w.z, n.x, n.y, n.z, c1, tv, 1), i2 = b.addVertex(pM.x - w.x, pM.y - w.y, pM.z - w.z, n.x, n.y, n.z, c0, tv, 1), i3 = b.addVertex(pE.x, pE.y, pE.z, n.x, n.y, n.z, c1, Math.min(1, tv + 0.08), 1);
        b.addTri(i0v, i1, i3); b.addTri(i0v, i3, i2);
      }
    }
  }
}

// ---- feature natives (begin) ----
// Pōhutukawa, kōwhai and ponga shared with the paint studios: a verbatim copy of the builders in
// nz-planting-studio/studio-src/src/geometry/nativeTrees.js (lod 0 near, lod 1 far). Edit them there and re-copy.
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function basis(dir) {
  const ref = Math.abs(dir.y) > 0.92 ? V3(1, 0, 0) : V3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(dir, ref).normalize();
  return [u, new THREE.Vector3().crossVectors(dir, u).normalize()];
}

// One ovate leaf: 4 triangles near, 2 far. Colour runs base to tip.
function nzLeaf(b, at, dir, len, wid, c0, c1, tip, far) {
  const d = dir.clone().normalize(), [side] = basis(d);
  const up = new THREE.Vector3().crossVectors(side, d).normalize(), arch = up.multiplyScalar(len * 0.08);
  const tipP = at.clone().addScaledVector(d, len);
  if (far) {
    const m = at.clone().addScaledVector(d, len * 0.45).add(arch);
    const i0 = b.addVertex(at.x, at.y, at.z, 0, 1, 0, c0, tip, 1);
    const i1 = b.addVertex(m.x + side.x * wid, m.y + side.y * wid, m.z + side.z * wid, 0, 1, 0, c0, tip, 1);
    const i2 = b.addVertex(m.x - side.x * wid, m.y - side.y * wid, m.z - side.z * wid, 0, 1, 0, c1, tip, 1);
    const i3 = b.addVertex(tipP.x, tipP.y, tipP.z, 0, 1, 0, c1, tip, 1);
    b.addTri(i0, i1, i3); b.addTri(i0, i3, i2);
    return;
  }
  const pL = at.clone().addScaledVector(d, len * 0.3).add(arch), pH = at.clone().addScaledVector(d, len * 0.7).addScaledVector(arch, 0.8);
  const w1 = wid, w2 = wid * 0.78;
  const i0 = b.addVertex(at.x, at.y, at.z, 0, 1, 0, c0, tip, 1);
  const i1 = b.addVertex(pL.x + side.x * w1, pL.y + side.y * w1, pL.z + side.z * w1, 0, 1, 0, c0, tip, 1);
  const i2 = b.addVertex(pL.x - side.x * w1, pL.y - side.y * w1, pL.z - side.z * w1, 0, 1, 0, c0, tip, 1);
  const i3 = b.addVertex(pH.x + side.x * w2, pH.y + side.y * w2, pH.z + side.z * w2, 0, 1, 0, c1, tip, 1);
  const i4 = b.addVertex(pH.x - side.x * w2, pH.y - side.y * w2, pH.z - side.z * w2, 0, 1, 0, c1, tip, 1);
  const i5 = b.addVertex(tipP.x, tipP.y, tipP.z, 0, 1, 0, c1, Math.min(1, tip + 0.03), 1);
  b.addTri(i0, i1, i2); b.addTri(i1, i3, i2); b.addTri(i2, i3, i4); b.addTri(i3, i5, i4);
}

// A pōhutukawa flower head: a dome of crimson stamens (thin radiating blades with paler tips), the brush that
// reads as a red pom-pom from across the garden.
function stamenBrush(b, at, up, rad, n, cBase, cTip, cAnther, tip, rand, wk = 0.3) {
  const [u, v] = basis(up);
  const i0 = b.addVertex(at.x, at.y, at.z, up.x, up.y, up.z, cBase, tip, 2);
  for (let k = 0; k < n; k++) {
    const a = k * 2.39996 + rand() * 0.4, el = Math.acos(1 - (k + 0.5) / n * 0.95);
    const dir = up.clone().multiplyScalar(Math.cos(el)).addScaledVector(u, Math.sin(el) * Math.cos(a)).addScaledVector(v, Math.sin(el) * Math.sin(a)).normalize();
    const [s] = basis(dir), len = rad * (0.75 + rand() * 0.4), w = rad * wk;
    const end = at.clone().addScaledVector(dir, len);
    const i1 = b.addVertex(end.x + s.x * w, end.y + s.y * w, end.z + s.z * w, dir.x, dir.y, dir.z, k % 6 === 0 ? cAnther : cTip, tip, 2);
    const i2 = b.addVertex(end.x - s.x * w, end.y - s.y * w, end.z - s.z * w, dir.x, dir.y, dir.z, cTip, tip, 2);
    b.addTri(i0, i1, i2);
  }
}

// Branch skeleton grown towards a cloud of crown points: groups split by angle, limbs step part way to each
// group's centre, the radius follows the pipe model. Gives gnarled visible limbs that end exactly at the canopy.
function growToTargets(b, from, dirIn, r, targets, P, rand, tip0, depth, onTip) {
  if (targets.length <= P.twigGroup) {
    for (const t of targets) {
      const d = t.clone().sub(from), len = d.length(); d.normalize();
      const mid = from.clone().addScaledVector(d, len * 0.5).add(V3(0, len * 0.06, 0));
      if (!P.far) b.addBranch({ points: [from, mid, t], rStart: Math.max(P.rTip, r * 0.8), rEnd: P.rTip * 0.7, radialSegs: 3, color: P.bark2, part: 0, tipStart: tip0, tipEnd: Math.min(0.62, tip0 + 0.12) });
      onTip(t, d, Math.min(0.66, tip0 + 0.14));
    }
    return;
  }
  const c = new THREE.Vector3(); for (const t of targets) c.add(t); c.multiplyScalar(1 / targets.length);
  const axis = c.clone().sub(from).normalize(), [u, v] = basis(axis);
  const sorted = targets.map((t) => { const q = t.clone().sub(from); return [Math.atan2(q.dot(v), q.dot(u)), t]; }).sort((a, b2) => a[0] - b2[0]);
  // rotate the start so the split falls in the widest angular gap
  let gapAt = 0, gap = -1;
  for (let i = 0; i < sorted.length; i++) { const g = (sorted[(i + 1) % sorted.length][0] - sorted[i][0] + Math.PI * 2) % (Math.PI * 2); if (g > gap) { gap = g; gapAt = (i + 1) % sorted.length; } }
  const ring = sorted.slice(gapAt).concat(sorted.slice(0, gapAt)).map((s) => s[1]);
  const k = targets.length > 14 && depth < 2 ? 3 : 2, groups = [];
  for (let i = 0; i < k; i++) groups.push(ring.slice(Math.round(i * ring.length / k), Math.round((i + 1) * ring.length / k)));
  for (const g of groups) {
    if (!g.length) continue;
    const gc = new THREE.Vector3(); for (const t of g) gc.add(t); gc.multiplyScalar(1 / g.length);
    const d = gc.clone().sub(from), dist = d.length(); d.normalize();
    const blend = dirIn.clone().multiplyScalar(0.35).add(d).normalize();
    const step = dist * (depth === 0 ? P.firstStep : 0.5) * (0.9 + rand() * 0.2);
    const kink = V3(rand() - 0.5, (rand() - 0.5) * 0.4, rand() - 0.5).multiplyScalar(step * P.gnarl);
    const to = from.clone().addScaledVector(blend, step).add(kink);
    const mid = from.clone().lerp(to, 0.5).addScaledVector(kink, -0.6).add(V3(0, step * 0.05, 0));
    const rr = Math.max(P.rTip, P.rTip * Math.pow(g.length, 0.55));
    const segs = P.far ? (rr > 0.06 ? 5 : 4) : (rr > 0.08 ? 8 : rr > 0.04 ? 6 : 4);
    const tip1 = Math.min(0.5, tip0 + 0.1);
    b.addBranch({ points: [from, mid, to], rStart: Math.min(r, rr * 1.25), rEnd: rr, radialSegs: segs, color: rr > 0.05 ? P.bark : P.bark2, part: 0, tipStart: tip0, tipEnd: tip1 });
    growToTargets(b, to, to.clone().sub(mid).normalize(), rr, g, P, rand, tip1, depth + 1, onTip);
  }
}

// Pōhutukawa (Metrosideros excelsa), mature, in December. Built from the way the tree actually reads across a garden or
// an inlet: a few massive, gnarled grey-brown stems from a buttressed base that lean out and run near-level, carrying
// a broad dome far wider than it is tall, made of dense rounded clumps of foliage (dark glossy leaves in rosettes at the
// twig ends, felted silver-white beneath), each clump with a dark interior so the crown is solid, not see-through.
// Crimson brushes stand in clusters over the outer and upper faces of the clumps. Some aerial roots hang from the limbs.
function buildPohutukawa(b, H, W, rand, lod = 0) {
  const far = lod > 0;
  const P = { far, twigGroup: 2, rTip: 0.03, firstStep: 0.5, gnarl: 0.7, bark: new THREE.Color('#8a7d70'), bark2: new THREE.Color('#6e6156') };
  const leafD = new THREE.Color('#284a22'), leafM = new THREE.Color('#3e6432'), leafL = new THREE.Color('#729a4a'), under = new THREE.Color('#aab09c');
  const inner = new THREE.Color('#1b3214'), red0 = new THREE.Color('#7e0611'), red1 = new THREE.Color('#d0101f'), anther = new THREE.Color('#e9b84a');
  const root = new THREE.Color('#7a5242');
  const rx = W * 0.52, ry = H * 0.36, cy = H * 0.56, crownC = V3(0, cy - ry * 0.35, 0);
  // clump centres: a broad flattened dome, Poisson-ish spacing, densest over the top and outer face, none at the very
  // bottom so the limbs show beneath
  const NL = far ? 36 : 60, lobes = [], minD = rx * (far ? 0.36 : 0.27);
  for (let tries = 0; lobes.length < NL && tries < 6000; tries++) {
    const u = rand(), v = rand(), th = u * Math.PI * 2, yN = 1 - v * 1.45;
    if (yN < -0.42) continue;
    const rr = Math.sqrt(Math.max(0, 1 - yN * yN)), lobe = 1 + 0.12 * Math.sin(th * 3 + 0.7) + 0.08 * Math.sin(th * 5 + 2.1);
    const d = 0.86 + rand() * 0.14;
    const c = V3(Math.cos(th) * rr * rx * lobe * d, cy + yN * ry * d, Math.sin(th) * rr * rx * lobe * d);
    if (lobes.some((l) => l.c.distanceTo(c) < minD)) continue;
    lobes.push({ c, r: rx * (0.27 + rand() * 0.1) * (yN < 0.1 ? 0.85 : 1) });
  }
  // the clump: a dark, lumpy core (the shaded inside of the foliage) dressed with leaf rosettes over its lit outer face
  const ico = new THREE.IcosahedronGeometry(1, 1), ip = ico.attributes.position;
  // IcosahedronGeometry is unindexed: weld it once so the core shades smooth
  const weld = new Map(), uniq = [], tris = [];
  for (let i = 0; i < ip.count; i++) { const key = [ip.getX(i), ip.getY(i), ip.getZ(i)].map((v) => Math.round(v * 1e4)).join(','); if (!weld.has(key)) { weld.set(key, uniq.length); uniq.push(V3(ip.getX(i), ip.getY(i), ip.getZ(i))); } tris.push(weld.get(key)); }
  const clump = (L, tipAt) => {
    const c = L.c, r = L.r, out = c.clone().sub(crownC).normalize();
    // core: squashed, lumpy, dark; low tip so the shader's deep shading darkens it further towards the trunk
    const base = b.positions.length / 3;
    for (const p of uniq) {
      const k = 0.8 + 0.16 * Math.sin(p.x * 4.1 + c.x * 3) * Math.cos(p.z * 3.7 + c.z * 3) + 0.08 * Math.sin(p.y * 6 + c.y);
      const q = c.clone().add(V3(p.x * r * 0.88 * k, p.y * r * 0.68 * k, p.z * r * 0.88 * k));
      const sh = 0.7 + 0.4 * Math.max(0, p.dot(out) * 0.5 + p.y * 0.5);
      b.addVertex(q.x, q.y, q.z, p.x, p.y, p.z, inner.clone().lerp(leafM, 0.35 + Math.max(0, p.y) * 0.4).multiplyScalar(sh), 0.22 + 0.2 * Math.max(0, p.y), 1);
    }
    for (let i = 0; i < tris.length; i += 3) b.addTri(base + tris[i], base + tris[i + 1], base + tris[i + 2]);
    // rosettes over the upper and outer faces (and thinner below), each 5 to 7 leaves fanned round its own normal
    const n = far ? 34 : 92;
    for (let k = 0; k < n; k++) {
      const yN = 1 - (k + 0.5) / n * 1.7, a = k * 2.39996 + rand() * 0.6, rr = Math.sqrt(Math.max(0, 1 - Math.min(1, yN * yN)));
      let s = V3(Math.cos(a) * rr, Math.max(-0.6, yN), Math.sin(a) * rr).normalize();
      if (s.dot(out) < -0.35 && rand() < 0.75) continue;
      const at = c.clone().add(V3(s.x * r * (0.86 + rand() * 0.14), s.y * r * (0.66 + rand() * 0.12), s.z * r * (0.86 + rand() * 0.14)));
      const nrm = s.clone().add(V3(0, 0.35, 0)).normalize(), [u, v] = basis(nrm);
      const nl = far ? 6 : 7, len = (far ? 0.15 : 0.12) * (0.85 + rand() * 0.3), lit = Math.max(0, s.y * 0.6 + s.dot(out) * 0.4);
      for (let j = 0; j < nl; j++) {
        const t = j * Math.PI * 2 / nl + rand() * 0.6, el = 1.05 + rand() * 0.45;
        const ld = nrm.clone().multiplyScalar(Math.cos(el)).addScaledVector(u, Math.sin(el) * Math.cos(t)).addScaledVector(v, Math.sin(el) * Math.sin(t)).normalize();
        const shade = 0.85 + rand() * 0.3, down = Math.max(0, -ld.y);
        const c0 = leafD.clone().lerp(leafM, lit).multiplyScalar(shade);
        const c1 = leafM.clone().lerp(leafL, lit * 0.8 + (rand() < 0.12 ? 0.5 : 0)).multiplyScalar(shade).lerp(under, Math.min(0.7, down * 0.7 + (rand() < 0.06 ? 0.35 : 0)));
        nzLeaf(b, at, ld, len, len * 0.34, c0, c1, Math.min(0.9, tipAt + 0.1 + rand() * 0.1), true);
      }
    }
    // December: clusters of crimson brushes over the upper and outer face of most clumps
    const nf = (far ? 8 : 16) * (0.6 + rand() * 0.8);
    for (let f = 0; f < nf; f++) {
      const a = rand() * Math.PI * 2, yN = 0.15 + rand() * 0.85, rr = Math.sqrt(1 - yN * yN);
      let s = V3(Math.cos(a) * rr, yN, Math.sin(a) * rr).add(out.clone().multiplyScalar(0.5)).normalize();
      const at = c.clone().add(V3(s.x * r * 0.9, s.y * r * 0.72, s.z * r * 0.9));
      const up = s.clone().add(V3(0, 0.8, 0)).normalize(), [u, v] = basis(up);
      const heads = far ? 2 : 3;
      for (let h = 0; h < heads; h++) {
        const aa = rand() * Math.PI * 2, d = 0.05 + rand() * 0.06;
        const p = at.clone().addScaledVector(u, Math.cos(aa) * d).addScaledVector(v, Math.sin(aa) * d);
        stamenBrush(b, p, up.clone().addScaledVector(u, Math.cos(aa) * 0.7).addScaledVector(v, Math.sin(aa) * 0.7).normalize(), far ? 0.13 : 0.11, far ? 9 : 11, red0, red1, anther, Math.min(0.85, tipAt + 0.15), rand, 0.22);
      }
    }
  };
  // stems: 3 to 5 from a buttressed base, leaning well out and flattening as they go
  const stems = far ? 3 : 4 + (rand() < 0.4 ? 1 : 0), turn = rand() * Math.PI * 2, bySector = Array.from({ length: stems }, () => []);
  for (const L of lobes) bySector[Math.floor(((Math.atan2(L.c.z, L.c.x) + turn + Math.PI * 4) % (Math.PI * 2)) / (Math.PI * 2) * stems)].push(L);
  const lobeOf = new Map(); for (const L of lobes) lobeOf.set(L.c, L);
  const hangRoots = (at, len) => {
    if (far) return;
    for (let k = 0; k < 6; k++) {
      const o = V3((rand() - 0.5) * 0.12, 0, (rand() - 0.5) * 0.12), top = at.clone().add(o), l = len * (0.5 + rand() * 0.6);
      b.addBranch({ points: [top, top.clone().add(V3((rand() - 0.5) * 0.06, -l * 0.5, (rand() - 0.5) * 0.06)), top.clone().add(V3((rand() - 0.5) * 0.1, -l, (rand() - 0.5) * 0.1))], rStart: 0.006, rEnd: 0.003, radialSegs: 3, color: root, part: 0, tipStart: 0.2, tipEnd: 0.32 });
    }
  };
  bySector.forEach((g, i) => {
    if (!g.length) return;
    const gc = new THREE.Vector3(); for (const L of g) gc.add(L.c); gc.multiplyScalar(1 / g.length);
    const lean = gc.clone().setY(0).normalize();
    const foot = V3(0, -0.06, 0).addScaledVector(lean, 0.1);
    // the stem rises steeply, then bends out towards level (a pōhutukawa limb sweeps outwards, it does not climb)
    const elbow = foot.clone().addScaledVector(lean, rx * 0.22).add(V3(0, H * (0.22 + rand() * 0.06), 0));
    const top = elbow.clone().addScaledVector(lean, rx * 0.34).add(V3(0, H * (0.1 + rand() * 0.06), 0));
    const pts = [], radii = [], cols = [], R0 = 0.24 - i * 0.02, rings = far ? 6 : 12;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings, a = (1 - t) * (1 - t), bq = 2 * (1 - t) * t, cq = t * t;
      const p = foot.clone().multiplyScalar(a).addScaledVector(elbow, bq).addScaledVector(top, cq);
      const wob = Math.sin(t * 7 + i * 2) * 0.05 * t;
      pts.push(p.add(V3(wob, 0, -wob)));
      radii.push(R0 * (1 - t * 0.45) + (t < 0.12 ? (0.12 - t) * 0.9 : 0));
      cols.push(P.bark.clone().lerp(new THREE.Color(j % 3 ? '#9d958b' : '#6f6459'), 0.35));
    }
    b.addProfileTube({ points: pts, radii, colors: cols, radialSegs: far ? 6 : 12, part: 0, tipStart: 0, tipEnd: 0.12,
      barkDisplacement: far ? null : (k, a) => { const w = Math.sin(a * 6 + k * 1.7) * Math.cos(a * 2.6 - k * 0.8); return { dr: w * 0.02, shade: w < -0.35 ? 0.78 : 1.06 }; } });
    if (rand() < 0.6) hangRoots(elbow.clone().addScaledVector(lean, rx * 0.2).add(V3(0, H * 0.04, 0)), H * 0.22);
    // limbs to the clumps: grown to the clump centres, so every clump sits on a visible limb
    growToTargets(b, top, top.clone().sub(elbow).normalize(), radii[radii.length - 1], g.map((L) => L.c), P, rand, 0.12, 0, (t, d, tip) => clump(lobeOf.get(t), tip));
  });
}

// Kōwhai (Sophora), in leaf (December, after the spring flowers): one trunk forking low into an open, rounded,
// slightly weeping crown; fine pinnate leaves in drooping sprays at the twig ends, fresh yellow-green.
function buildKowhai(b, H, W, rand, lod = 0) {
  const far = lod > 0;
  const P = { far, twigGroup: far ? 4 : 3, rTip: 0.016, firstStep: 0.38, gnarl: 0.45, bark: new THREE.Color('#7b6f5f'), bark2: new THREE.Color('#6c604f') };
  const leaf0 = new THREE.Color('#4a6a2c'), leaf1 = new THREE.Color('#8fb04e');
  const rx = W * 0.56, ry = H * 0.42, cy = H * 0.6, N = far ? 80 : 120, targets = [];
  for (let i = 0; i < N; i++) {
    const yN = 1 - (i + 0.5) / N * 1.35, rr = Math.sqrt(Math.max(0, 1 - yN * yN)), a = i * 2.39996 + rand() * 0.3;
    if (yN < -0.3) continue;
    const depth = 0.75 + rand() * 0.25;
    targets.push(V3(Math.cos(a) * rr * rx * depth, cy + yN * ry * depth, Math.sin(a) * rr * rx * depth));
  }
  const crownC = V3(0, cy, 0);
  const onTip = (at, dir, tip) => {
    const out = at.clone().sub(crownC).normalize();
    const sprays = far ? 2 : 3;
    for (let k = 0; k < sprays; k++) {
      // a drooping pinnate spray: a thin midrib with small paired leaflets
      const a = rand() * Math.PI * 2, d = out.clone().multiplyScalar(0.6).add(V3(Math.cos(a) * 0.5, -0.35 - rand() * 0.4, Math.sin(a) * 0.5)).normalize();
      const L = far ? 0.42 : 0.32, pairs = far ? 3 : 5, [side] = basis(d);
      for (let j = 0; j < pairs; j++) {
        const t = (j + 0.6) / pairs, base = at.clone().addScaledVector(d, L * t);
        for (const sg of [-1, 1]) {
          const ld = side.clone().multiplyScalar(sg).addScaledVector(d, 0.5).add(V3(0, -0.15, 0)).normalize();
          const c = leaf0.clone().lerp(leaf1, 0.3 + rand() * 0.6);
          nzLeaf(b, base, ld, (far ? 0.12 : 0.085) * (1.1 - t * 0.4), far ? 0.035 : 0.022, c, leaf1, tip, true);
        }
      }
    }
  };
  // trunk to a low fork, then the crown
  const fork = V3(0.05, H * 0.3, -0.03), pts = [], radii = [], cols = [];
  for (let j = 0; j <= (far ? 4 : 8); j++) { const t = j / (far ? 4 : 8); pts.push(V3(fork.x * t + Math.sin(t * 3) * 0.03, -0.04 + t * (fork.y + 0.04), fork.z * t)); radii.push(0.12 * (1 - t * 0.3) + (t < 0.12 ? (0.12 - t) * 0.4 : 0)); cols.push(P.bark.clone().multiplyScalar(j % 2 ? 0.95 : 1.05)); }
  b.addProfileTube({ points: pts, radii, colors: cols, radialSegs: far ? 6 : 9, part: 0, tipStart: 0, tipEnd: 0.14 });
  growToTargets(b, fork, V3(0, 1, 0), radii[radii.length - 1], targets, P, rand, 0.14, 0, onTip);
}

// Ponga (Cyathea dealbata), the silver fern: a warm brown trunk crusted with old frond bases, a flared root mantle,
// a few hanging dead fronds, then an arching crown of fronds, green above and silver-white beneath, with koru unrolling
// at the centre.
function buildPonga(b, H, W, rand, lod = 0) {
  const far = lod > 0;
  const trunkH = H * 0.68, base = new THREE.Color('#4b3a2b'), mid = new THREE.Color('#6b543f'), knob = new THREE.Color('#3b2d22');
  const pts = [], radii = [], cols = [], rings = far ? 8 : 16;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    pts.push(V3(Math.sin(t * 2.2) * 0.07, t * trunkH, Math.sin(t * 1.7) * -0.05));
    radii.push(0.105 + (1 - t) * 0.035 + (t < 0.14 ? (0.14 - t) * 0.9 : 0) + (t > 0.9 ? (t - 0.9) * 0.4 : 0));
    cols.push(base.clone().lerp(mid, Math.min(1, t * 1.3)).multiplyScalar(i % 2 ? 0.92 : 1.06));
  }
  b.addProfileTube({ points: pts, radii, colors: cols, radialSegs: far ? 7 : 12, part: 0, tipStart: 0, tipEnd: 0.2,
    barkDisplacement: (i, a) => { const v = Math.sin(a * 6 + i * 2.1) * Math.cos(i * 1.7 - a * 2); return { dr: v * (far ? 0.01 : 0.02), shade: v > 0.35 ? 1.22 : v < -0.3 ? 0.78 : 1 }; } });
  // old stipe bases, in a loose spiral up the upper trunk: short pointed stubs angled up and out
  if (!far) for (let k = 0; k < 54; k++) {
    const t = 0.32 + 0.64 * (k / 54), y = t * trunkH, a = k * 2.39996, idx = Math.min(rings, Math.round(t * rings));
    const c = pts[idx], r = radii[idx] * 0.94, out = V3(Math.cos(a), 0.55 + rand() * 0.3, Math.sin(a)).normalize();
    const root = V3(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r), end = root.clone().addScaledVector(out, 0.05 + rand() * 0.04);
    const [s, s2] = basis(out), w = 0.022;
    const iA = b.addVertex(root.x + s.x * w, root.y + s.y * w, root.z + s.z * w, out.x, out.y, out.z, knob, 0.15, 0);
    const iB = b.addVertex(root.x - s.x * w, root.y - s.y * w, root.z - s.z * w, out.x, out.y, out.z, knob, 0.15, 0);
    const iC = b.addVertex(root.x + s2.x * w, root.y + s2.y * w, root.z + s2.z * w, out.x, out.y, out.z, knob, 0.15, 0);
    const iT = b.addVertex(end.x, end.y, end.z, out.x, out.y, out.z, mid.clone().multiplyScalar(1.25), 0.18, 0);
    b.addTri(iA, iB, iT); b.addTri(iB, iC, iT); b.addTri(iC, iA, iT);
  }
  const crown = pts[pts.length - 1].clone();
  const top = new THREE.Color('#2b5a25'), tipC = new THREE.Color('#6d9c47'), silver = new THREE.Color('#c6d0c9');
  const dead = new THREE.Color('#7a5a3a'), deadT = new THREE.Color('#9c7b52');
  // a short skirt of dead fronds hanging under the crown
  if (!far) for (let k = 0; k < 4; k++) fernFrond(b, crown.clone().add(V3(0, -0.08, 0)), k * 1.6 + rand(), W * 0.42, 2.0 + rand() * 0.25, dead, deadT, dead, rand, 10, true, 0.25);
  const F = far ? 10 : 15;
  for (let f = 0; f < F; f++) {
    const yaw = f * 2.39996 + (rand() - 0.5) * 0.2, tier = f % 3;
    fernFrond(b, crown, yaw, W * 0.78 * (0.86 + rand() * 0.22) * (tier === 0 ? 0.88 : 1), 0.5 + tier * 0.22 + rand() * 0.08, top, tipC, silver, rand, far ? 10 : 20, false, far ? 0 : 1, far ? 2.1 : 1.35);
  }
  // koru unrolling at the centre
  if (!far) for (let k = 0; k < 3; k++) koru(b, crown, k * 2.1 + 0.4, 0.3 + k * 0.06, rand);
}

function fernFrond(b, crown, yaw, fl, lift, cTop, cTip, cUnder, rand, pairs, drooping, layers, wMul = 1) {
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw), rx = -sinY, rz = cosY, rPts = [];
  for (let r = 0; r <= 8; r++) {
    const t = r / 8, ang = drooping ? lift + 0.6 * t : lift + 1.2 * Math.pow(t, 1.5);
    rPts.push(V3(crown.x + cosY * Math.sin(ang) * fl * t, crown.y + Math.cos(ang) * fl * t * (drooping ? 1 : 0.85), crown.z + sinY * Math.sin(ang) * fl * t));
  }
  b.addProfileTube({ points: rPts, radii: rPts.map((_, i) => 0.016 * (1 - i / 9)), colors: rPts.map(() => drooping ? cTop : new THREE.Color('#4d3c2a')), radialSegs: 3, part: 0, tipStart: drooping ? 0.2 : 0.3, tipEnd: drooping ? 0.4 : 0.7 });
  for (let k = 1; k <= pairs; k++) {
    const t = k / (pairs + 1), fi = t * 8, i0 = Math.min(7, Math.floor(fi)), pB = rPts[i0].clone().lerp(rPts[i0 + 1], fi - i0);
    const tang = rPts[i0 + 1].clone().sub(rPts[i0]).normalize();
    const env = Math.sin(Math.pow(t, 0.75) * Math.PI * 0.92 + 0.12), pLen = fl * 0.3 * env, pWid = (0.045 + env * 0.045) * wMul, tv = drooping ? 0.35 : 0.36 + t * 0.3;
    for (const side of [-1, 1]) {
      if (drooping && rand() < 0.35) continue;
      const outD = V3(rx * side * 0.92 + tang.x * 0.3, 0.1 + tang.y * 0.25 - (drooping ? 0.5 : 0), rz * side * 0.92 + tang.z * 0.3).normalize();
      const nrm = new THREE.Vector3().crossVectors(outD, tang).multiplyScalar(side).normalize(); if (nrm.y < 0) nrm.negate();
      for (let layer = 0; layer <= layers; layer++) {
        const off = layer ? -0.012 : 0, c0 = layer ? cUnder : cTop, c1 = layer ? cUnder : cTip;
        const o = (p) => p.clone().addScaledVector(nrm, off);
        const pM = o(pB.clone().addScaledVector(outD, pLen * 0.45)), pE = o(pB.clone().addScaledVector(outD, pLen).add(V3(0, -pLen * 0.14, 0))), w = tang.clone().multiplyScalar(pWid * 0.5), p0 = o(pB);
        const i0v = b.addVertex(p0.x, p0.y, p0.z, 0, 1, 0, c0, tv * 0.92, 1), i1 = b.addVertex(pM.x + w.x, pM.y + w.y, pM.z + w.z, 0, 1, 0, c1, tv, 1);
        const i2 = b.addVertex(pM.x - w.x, pM.y - w.y, pM.z - w.z, 0, 1, 0, c0, tv, 1), i3 = b.addVertex(pE.x, pE.y, pE.z, 0, 1, 0, c1, Math.min(1, tv + 0.05), 1);
        b.addTri(i0v, i1, i3); b.addTri(i0v, i3, i2);
      }
    }
  }
}

function koru(b, crown, yaw, h, rand) {
  const c = Math.cos(yaw), s = Math.sin(yaw), pts = [], radii = [], cols = [];
  const stem = new THREE.Color('#5d4a33'), head = new THREE.Color('#8d9a6a');
  for (let i = 0; i <= 4; i++) { const t = i / 4; pts.push(V3(crown.x + c * t * 0.06, crown.y + t * h, crown.z + s * t * 0.06)); radii.push(0.016 * (1 - t * 0.2)); cols.push(stem.clone().lerp(head, t * 0.5)); }
  const top = pts[pts.length - 1];
  for (let i = 1; i <= 10; i++) {
    const t = i / 10, a = t * Math.PI * 2.1, r = 0.05 * (1 - t * 0.6);
    pts.push(V3(top.x + c * Math.sin(a) * r, top.y + (1 - Math.cos(a)) * r * 0.85 - t * 0.02, top.z + s * Math.sin(a) * r));
    radii.push(0.013 * (1 - t * 0.55)); cols.push(head.clone().multiplyScalar(0.9 + t * 0.2));
  }
  b.addProfileTube({ points: pts, radii, colors: cols, radialSegs: 4, part: 1, tipStart: 0.25, tipEnd: 0.35, capEnd: true });
}
// ---- feature natives (end) ----

function buildSpeciesGeometry(plant) {
  const b = new BotanicalMeshBuilder();
  const rand = mulberry32(plant.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const H = plant.matureHeight, W = plant.matureSpread;
  const colLeaf = new THREE.Color(plant.foliageColor), colTip = new THREE.Color(plant.foliageTipColor);
  const colMid = plant.midribColor ? new THREE.Color(plant.midribColor) : null;
  const colFlw1 = new THREE.Color(plant.flowerColor), colFlw2 = new THREE.Color(plant.flowerColor2), colTrunk = new THREE.Color(plant.trunkColor);
  const extras = { cardGeo: null, underCardGeo: null, useBarkTex: false };

  if (plant.archetype === 'kowhaiTree' || plant.archetype === 'pohutukawaTree') {
    // the paint studios' trees (feature natives above): a gnarled multi-stem pōhutukawa with a crimson flowering
    // dome and visible limbs (about 100k triangles: solid foliage clumps of small leaves, r2 12 Dec 2026); a kōwhai in leaf with fine drooping sprays (about 10k).
    extras.useBarkTex = true; extras.canopy = true;
    if (plant.archetype === 'pohutukawaTree') buildPohutukawa(b, H, W, rand, 0);
    else buildKowhai(b, H, W, rand, 0);
  } else if (plant.archetype === 'cabbageTree') {
    buildCabbageTree(b, H, rand);
  } else if (plant.archetype === 'treeFern') {
    // Ponga (Cyathea dealbata), as in the paint studios: warm brown trunk crusted with old frond bases, a short skirt
    // of dead fronds, an arching crown green above and silver beneath, koru at the centre
    extras.useBarkTex = true; extras.canopy = true;
    buildPonga(b, H, W, rand, 0);
  } else if (plant.archetype === 'nikauPalm') {
    const trunkH = H * 0.46, tPts = [], tR = [], tC = [];
    const cScar = new THREE.Color('#4f4940'), cBark = new THREE.Color('#7c7669'), cLich = new THREE.Color('#8e8f7b');
    for (let i = 0; i <= 22; i++) { const t = i / 22; tPts.push(new THREE.Vector3(Math.sin(t * Math.PI) * -0.04, t * trunkH, Math.sin(t * Math.PI * 0.8) * 0.03)); const scar = i % 2 === 1 && i > 0 && i < 22; tR.push((1 - t * 0.14) * 0.10 + (t < 0.08 ? (0.08 - t) * 0.22 : 0) + (scar ? 0.006 : -0.002)); tC.push(scar ? cScar : i % 4 === 0 ? cLich : cBark); }
    b.addProfileTube({ points: tPts, radii: tR, colors: tC, radialSegs: 10, part: 0, tipStart: 0.14, tipEnd: 0.32 });
    const collar = tPts[tPts.length - 1].clone(), shH = 0.62, sPts = [], sR = [], sC = [];
    const cLime = new THREE.Color('#7fa339'), cBright = new THREE.Color('#98b84d'), cSilv = new THREE.Color('#a3aa93');
    for (let i = 0; i <= 10; i++) { const t = i / 10; sPts.push(new THREE.Vector3(collar.x, collar.y - 0.03 + t * shH, collar.z)); sR.push(0.095 + Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.072); sC.push(t < 0.45 ? cLime.clone().lerp(cBright, t / 0.45) : cBright.clone().lerp(cSilv, (t - 0.45) / 0.55)); }
    b.addProfileTube({ points: sPts, radii: sR, colors: sC, radialSegs: 12, part: 0, tipStart: 0.38, tipEnd: 0.52 });
    const crown = sPts[sPts.length - 1].clone(), cR1 = new THREE.Color('#9ea887'), cR2 = new THREE.Color('#687d48'), cL1 = new THREE.Color('#1c4a1d'), cL2 = new THREE.Color('#3f7832');
    for (let f = 0; f < 12; f++) {
      const tier = f % 3, yaw = (f / 12) * Math.PI * 2 + (rand() - 0.5) * 0.16, cosY = Math.cos(yaw), sinY = Math.sin(yaw), rx = -sinY, rz = cosY;
      const fl = H * 0.48 * (tier === 0 ? 0.92 : tier === 1 ? 1.04 : 0.98), lt = tier === 0 ? 0.2 : tier === 1 ? 0.38 : 0.56, ga = tier === 0 ? 0.24 : tier === 1 ? 0.36 : 0.46;
      const rPts = [], rR = [], rC = [];
      for (let r = 0; r <= 6; r++) { const t = r / 6, ang = lt + ga * Math.pow(t, 1.65); rPts.push(new THREE.Vector3(crown.x + cosY * (0.04 + Math.sin(ang) * fl * t), crown.y - 0.06 + Math.cos(ang * 0.92) * fl * t, crown.z + sinY * (0.04 + Math.sin(ang) * fl * t))); rR.push((1 - t * 0.8) * 0.025); rC.push(cR1.clone().lerp(cR2, t)); }
      b.addProfileTube({ points: rPts, radii: rR, colors: rC, radialSegs: 4, part: 0, tipStart: 0.42, tipEnd: 0.92 });
      for (let k = 2; k <= 18; k++) {
        const t = k / 18, fi = t * 6, i0 = Math.min(5, Math.floor(fi)), pB = rPts[i0].clone().lerp(rPts[i0 + 1], fi - i0), tang = rPts[Math.min(6, i0 + 1)].clone().sub(rPts[i0]).normalize();
        const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94 + 0.12), pLen = fl * 0.27 * env, pWid = (0.7 + env * 0.4) * 0.032, tv = 0.48 + t * 0.52, cT = cL1.clone().lerp(cL2, 0.35 + t * 0.65);
        for (const side of [-1, 1]) {
          const outD = new THREE.Vector3(rx * side * 0.74 + tang.x * 0.56 + cosY * 0.18, 0.48 + tang.y * 0.35, rz * side * 0.74 + tang.z * 0.56 + sinY * 0.18).normalize();
          const pM = pB.clone().addScaledVector(outD, pLen * 0.52).add(new THREE.Vector3(0, pLen * 0.08, 0)), pE = pB.clone().addScaledVector(outD, pLen).add(new THREE.Vector3(0, -pLen * 0.04, 0)), wV = tang.clone().multiplyScalar(pWid * 0.5);
          const iB = b.addVertex(pB.x, pB.y, pB.z, 0, 1, 0, cL1, tv * 0.9, 1), iW1 = b.addVertex(pM.x + wV.x, pM.y + wV.y, pM.z + wV.z, rx * side * 0.3, 0.9, rz * side * 0.3, cT, tv, 1), iW2 = b.addVertex(pM.x - wV.x, pM.y - wV.y, pM.z - wV.z, rx * side * 0.3, 0.9, rz * side * 0.3, cL1, tv, 1), iEnd = b.addVertex(pE.x, pE.y, pE.z, outD.x, 0.85, outD.z, cL2, Math.min(1, tv + 0.08), 1);
          b.addTri(iB, iW1, iEnd); b.addTri(iB, iEnd, iW2);
        }
      }
    }
  } else if (plant.archetype === 'flaxTall') {
    const cB = new THREE.Color('#385c22'), cT = new THREE.Color('#6c913a'), cG = new THREE.Color('#b5a333'), cM = colMid || new THREE.Color('#6b3322');
    for (let f = 0; f < 6; f++) {
      const fy = (f / 6) * Math.PI * 2 + (rand() - 0.5) * 0.25, fo = new THREE.Vector3(Math.cos(fy) * 0.08, 0, Math.sin(fy) * 0.08);
      for (let k = 0; k < 6; k++) {
        const side = k % 2 === 0 ? 1 : -1, dp = Math.floor(k / 2) / 3;
        b.addBlade({ origin: fo, yaw: fy + side * (0.14 + dp * 0.22), tilt: 0.2 + dp * 0.65, arch: 0.72 + dp * 0.45, length: (0.92 + (1 - dp * 0.25) * 0.36) * (0.9 + rand() * 0.18), baseWidth: 0.088, keel: 0.022, segments: 5, baseColor: cB, tipColor: (f % 3 === 0 && k === 5) ? cG : cT, midribColor: cM, part: 1, tipBase: 0.1, tipScale: 0.9 });
      }
    }
    const sDark = new THREE.Color('#2b1c18'), sMah = new THREE.Color('#422720');
    for (let s = 0; s < 2; s++) {
      const sy = s * 2.75 + 0.55, sH = s === 0 ? 1.85 : 1.55, lean = 0.24 + s * 0.08, pts = [], rads = [], cols = [];
      for (let k = 0; k <= 7; k++) { const t = k / 7; pts.push(new THREE.Vector3(Math.cos(sy) * lean * Math.pow(t, 1.45), sH * t, Math.sin(sy) * lean * Math.pow(t, 1.45))); rads.push((1 - t * 0.62) * 0.018); cols.push(sDark.clone().lerp(sMah, t)); }
      b.addProfileTube({ points: pts, radii: rads, colors: cols, radialSegs: 5, part: 0, tipStart: 0.22, tipEnd: 0.92 });
      for (let k = 4; k <= 7; k++) for (let j = 0; j < 3; j++) { const q = pts[k].clone().add(new THREE.Vector3((rand() - 0.5) * 0.09, (rand() - 0.5) * 0.05, (rand() - 0.5) * 0.09)); b.addStarFlower(q, new THREE.Vector3(rand() - 0.5, 0.2, rand() - 0.5).normalize(), 0.05, 4, colFlw1, colFlw2, 0.96, 2); }
    }
  } else if (plant.archetype === 'flaxArching' || plant.archetype === 'flaxBroad' || plant.archetype === 'irisFan') {
    const isIris = plant.archetype === 'irisFan', isBroad = plant.archetype === 'flaxBroad', fans = isIris ? 5 : isBroad ? 6 : 7;
    for (let f = 0; f < fans; f++) {
      const fy = (f / fans) * Math.PI * 2 + (rand() - 0.5) * 0.24, fo = new THREE.Vector3(Math.cos(fy) * W * 0.06, 0, Math.sin(fy) * W * 0.06);
      for (let k = 0; k < 5; k++) {
        const side = k % 2 === 0 ? 1 : -1, dp = Math.floor(k / 2) / 2.6;
        b.addBlade({ origin: fo, yaw: fy + side * (0.14 + dp * 0.24), tilt: isIris ? 0.1 + dp * 0.42 : 0.16 + dp * 0.80, arch: isIris ? 0.36 : 1.0, length: H * (0.76 + (1 - dp * 0.25) * 0.32) * (0.9 + rand() * 0.18), baseWidth: isIris ? 0.036 : isBroad ? 0.12 : 0.082, keel: isIris ? 0.008 : 0.022, segments: 5, baseColor: colLeaf, tipColor: colTip, midribColor: colMid, part: 1 });
      }
    }
  } else if (plant.archetype === 'rengarengaLily') {
    const cB = new THREE.Color('#3b6e24'), cT = new THREE.Color('#6ea342'), cM = new THREE.Color('#80b54c');
    for (let i = 0; i < 20; i++) {
      const ring = i / 20, yaw = i * 2.39996 + (rand() - 0.5) * 0.22;
      b.addBlade({ origin: new THREE.Vector3(Math.cos(yaw) * 0.04 * ring, 0, Math.sin(yaw) * 0.04 * ring), yaw, tilt: 0.24 + ring * 0.86, arch: 0.72 + ring * 0.58, length: (0.40 + (1 - Math.abs(ring - 0.45)) * 0.2) * (0.9 + rand() * 0.2), baseWidth: 0.092, keel: 0.015, segments: 5, baseColor: cB, tipColor: cT, midribColor: cM, part: 1, tipBase: 0.15, tipScale: 0.85 });
    }
    const cStem = new THREE.Color('#4a4236'), cWhite = new THREE.Color('#ffffff'), cGold = new THREE.Color('#f285a8');
    for (let p = 0; p < 3; p++) {
      const py = (p / 3) * Math.PI * 2 + 0.4, pH = 0.64 + rand() * 0.15, rch = 0.22 + rand() * 0.12, pts = [];
      for (let s = 0; s <= 4; s++) { const t = s / 4; pts.push(new THREE.Vector3(Math.cos(py) * rch * t * t, pH * Math.sin(t * Math.PI * 0.56), Math.sin(py) * rch * t * t)); }
      b.addBranch({ points: pts, rStart: 0.006, rEnd: 0.0025, radialSegs: 4, color: cStem, part: 0, tipStart: 0.3, tipEnd: 0.92 });
      for (let f = 2; f <= 4; f++) {
        const fp = pts[f].clone().add(new THREE.Vector3((rand() - 0.5) * 0.08, 0.02, (rand() - 0.5) * 0.08));
        b.addStarFlower(fp, new THREE.Vector3(Math.cos(py), 0.35, Math.sin(py)), 0.028, 6, cWhite, cGold, 0.95, 2);
      }
    }
  } else if (plant.archetype === 'tussockPlume' || plant.archetype === 'sedgeCascading') {
    const isPlume = plant.archetype === 'tussockPlume', count = 64;
    for (let i = 0; i < count; i++) {
      const ring = i / count, yaw = i * 2.39996 + (rand() - 0.5) * 0.32;
      b.addBlade({ origin: new THREE.Vector3(Math.cos(yaw) * W * 0.07 * ring, 0, Math.sin(yaw) * W * 0.07 * ring), yaw, tilt: 0.14 + ring * (isPlume ? 0.94 : 1.18), arch: isPlume ? 1.12 : 1.42, length: H * (0.78 + rand() * 0.34) * (isPlume ? 1.05 : 1.25), baseWidth: isPlume ? 0.030 : 0.017, keel: isPlume ? 0.005 : 0, segments: 5, baseColor: colLeaf, tipColor: colTip, part: 1 });
    }
    if (isPlume) {
      // Soft feathery alpha-cut toetoe plume cards (crossed curved quads, zero flat triangles)
      const plumeCards = new CardGeometryBuilder();
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2 + rand() * 0.4, pH = H * (1.18 + rand() * 0.24);
        const pts = [new THREE.Vector3(), new THREE.Vector3(Math.cos(a) * W * 0.14, pH * 0.55, Math.sin(a) * W * 0.14), new THREE.Vector3(Math.cos(a) * W * 0.38, pH, Math.sin(a) * W * 0.38)];
        b.addBranch({ points: pts, rStart: 0.008, rEnd: 0.0035, radialSegs: 4, color: colTip, part: 2, tipStart: 0.15, tipEnd: 0.92 });
        const tip = pts[2], plLen = 0.58 + rand() * 0.16, plWid = 0.26 + rand() * 0.06;
        for (let k = 0; k < 2; k++) {
          const ca = a + k * Math.PI * 0.5;
          const dir = new THREE.Vector3(Math.cos(a) * 0.34, 0.94, Math.sin(a) * 0.34).normalize();
          const side = new THREE.Vector3(-Math.sin(ca), 0, Math.cos(ca)).normalize();
          const up = new THREE.Vector3().crossVectors(side, dir).normalize();
          plumeCards.addCurvedCard({ origin: tip.clone().add(new THREE.Vector3(0, -0.05, 0)), dir, side, up, length: plLen, width: plWid, arch: 0.12, droop: 0.24, segs: 4, tipBase: 0.84, tipEnd: 1.0 });
        }
      }
      extras.cardGeo = plumeCards.build(true);
    }
  } else if (plant.archetype === 'oioiRush') {
    const cG = new THREE.Color('#52704b'), cM = new THREE.Color('#6b8552'), cC = new THREE.Color('#d4752c'), cN = new THREE.Color('#301e14');
    for (let i = 0; i < 72; i++) {
      const ring = Math.sqrt(i / 72), yaw = i * 2.39996 + (rand() - 0.5) * 0.3, sR = ring * W * 0.18, cH = (0.64 + (1 - ring * 0.3) * 0.38) * (H / 0.95), splay = 0.06 + ring * 0.36;
      const pts = [], rads = [], cols = [];
      for (let s = 0; s <= 6; s++) { const t = s / 6; pts.push(new THREE.Vector3(Math.cos(yaw) * (sR + Math.sin(splay) * cH * Math.pow(t, 1.15)), Math.cos(splay * 0.85) * cH * t, Math.sin(yaw) * (sR + Math.sin(splay) * cH * Math.pow(t, 1.15)))); rads.push(0.0046 * (1 - t * 0.45)); cols.push(s === 2 || s === 4 ? cN : t < 0.55 ? cG.clone().lerp(cM, t / 0.55) : cM.clone().lerp(cC, (t - 0.55) / 0.45)); }
      b.addProfileTube({ points: pts, radii: rads, colors: cols, radialSegs: 4, part: 1, tipStart: 0.12, tipEnd: 0.98, capEnd: true });
    }
  } else if (plant.archetype === 'floweringShrub') {
    const bloom = plant.bloom || 1, stems = Math.round(16 * (bloom > 2 ? 1.6 : 1));
    for (let i = 0; i < stems; i++) {
      const a = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.35, ring = 0.35 + (i % 3) * 0.28, r = W * 0.45 * ring, h = H * (0.62 + (1 - ring * 0.35) * 0.38);
      const tip = new THREE.Vector3(Math.cos(a) * r, h, Math.sin(a) * r);
      b.addBranch({ points: [new THREE.Vector3(), tip.clone().multiplyScalar(0.55), tip], rStart: 0.016, rEnd: 0.006, radialSegs: 4, color: colTrunk, part: 0, tipStart: 0, tipEnd: 0.45 });
      b.addLeafSpray({ center: tip.clone().multiplyScalar(0.88), count: 12, leafLen: 0.16, leafWidth: 0.068, baseColor: colLeaf, tipColor: colTip, part: 1, tipVal: 0.72, rand, droop: 0.14 });
      b.addStarFlower(tip.clone().add(new THREE.Vector3(0, 0.05, 0)), new THREE.Vector3(0, 1, 0), 0.036, 5, colFlw1, colFlw2, 0.94, 2);
      if (plant.spike) for (let k = 1; k <= 4; k++) b.addStarFlower(tip.clone().add(new THREE.Vector3(0, 0.05 + k * 0.032, 0)), new THREE.Vector3(Math.cos(a), 0.6, Math.sin(a)), 0.045 * (1 - k * 0.12), 5, k % 2 ? colFlw1 : colFlw2, colFlw1, 0.96, 2);
      // mānuka: small white flowers scattered right through the foliage, so the whole shrub reads as blossom
      if (bloom > 2) for (let k = 0; k < 7; k++) { const q = tip.clone().multiplyScalar(0.55 + rand() * 0.45).add(new THREE.Vector3((rand() - 0.5) * 0.22, (rand() - 0.2) * 0.12, (rand() - 0.5) * 0.22)); b.addStarFlower(q, new THREE.Vector3((rand() - 0.5), 1, (rand() - 0.5)).normalize(), 0.032, 5, colFlw1, colFlw2, 0.9, 2); }
    }
  } else {
    for (let i = 0; i < 20; i++) {
      const a = i * 2.39996, r = Math.sqrt(i / 20) * W * 0.48, cPos = new THREE.Vector3(Math.cos(a) * r, 0.022 + rand() * 0.02, Math.sin(a) * r);
      b.addLeafSpray({ center: cPos, count: 7, leafLen: 0.11, leafWidth: 0.065, baseColor: colLeaf, tipColor: colTip, part: 1, tipVal: 0.35, rand, droop: 0.05 });
      if (i % 2 === 0) b.addStarFlower(cPos.clone().add(new THREE.Vector3(0, 0.036, 0)), new THREE.Vector3(0, 1, 0), 0.022, 3, colFlw1, colFlw2, 0.52, 2);
    }
  }
  return { geom: b.build(0.52), ...extras };
}

// === KATE'S PLANTING ENGINE (createBed + _pickDriftSpecies at clumping ~0.72 + height layering) ===
function hash2D(ix, iz) { const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123; return n - Math.floor(n); }
function noise2D(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - fx * 2), uz = fz * fz * (3 - fz * 2);
  const a = hash2D(ix, iz), b = hash2D(ix + 1, iz), c = hash2D(ix, iz + 1), d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, zi = poly[i].z, xj = poly[j].x, zj = poly[j].z;
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi) inside = !inside;
  }
  return inside;
}
function polygonArea(poly) { let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j].x + poly[i].x) * (poly[j].z - poly[i].z); return Math.abs(a * 0.5); }
function distToPolyEdge(x, z, poly) {
  let best = 1e9;
  for (let n = 0, i = poly.length - 1; n < poly.length; i = n++) {
    const ax = poly[i].x, az = poly[i].z, bx = poly[n].x, bz = poly[n].z, ux = bx - ax, uz = bz - az, d2 = ux * ux + uz * uz;
    const f = Math.max(0, Math.min(1, d2 > 1e-9 ? ((x - ax) * ux + (z - az) * uz) / d2 : 0));
    const dx = x - (ax + ux * f), dz = z - (az + uz * f), dist2 = dx * dx + dz * dz;
    if (dist2 < best) best = dist2;
  }
  return Math.sqrt(best);
}

class CoastalPlantingEngine {
  constructor(parent, groundFn, sunDirVec, barkTex = null, barkNorm = null, enableShadows = true) {
    this.parent = parent;
    this.groundFn = groundFn;
    this.plants = [];
    this.beds = [];
    this.rand = mulberry32(8421);
    const windDir = uniform(new THREE.Vector2(0.82, 0.57));
    const sunDirU = uniform(sunDirVec.clone());
    this.speciesMeshes = new Map();
    const MAX_INST = 340;

    // pōhutukawa, kōwhai and ponga are all geometry now (feature natives): only the toetoe plume keeps a card
    const cardTextures = {
      toetoe: makeToetoePlumeCardTex()
    };

    const makeWindPosNode = (aTip, aVar) => Fn(() => {
      const flex = aTip.mul(aTip).mul(0.75);
      const ph = aVar.z.mul(6.2831);
      const xz = vec2(aVar.x, aVar.y);
      const gust = mx_noise_float(xz.mul(0.18).sub(windDir.mul(time.mul(0.55)))).mul(0.5).add(0.5);
      const primary = sin(time.mul(1.75).add(ph).add(xz.x.mul(0.45))).mul(0.05);
      const dx = windDir.x.mul(gust.mul(0.07).add(primary)).mul(flex);
      const dz = windDir.y.mul(gust.mul(0.07).add(primary)).mul(flex);
      return vec3(positionLocal.x.add(dx), max(float(-0.015), positionLocal.y.sub(dx.mul(dx).add(dz.mul(dz)).mul(0.22))), positionLocal.z.add(dz));
    })();

    const makeAlphaCardMat = (cardTex, alphaCutoff, backGlow, sideMode = THREE.DoubleSide) => {
      const cMat = new THREE.MeshStandardNodeMaterial({ map: cardTex, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.18, alphaTest: alphaCutoff, side: sideMode });
      cMat.alphaToCoverage = true;
      const aTip = attribute('aTipness', 'float'), aVar = attribute('aInstVar', 'vec4');
      cMat.positionNode = makeWindPosNode(aTip, aVar);
      cMat.colorNode = Fn(() => {
        const hue = aVar.w;
        const shift = vec3(float(1).add(hue.mul(0.05)), float(1).add(hue.mul(0.03)), float(1).sub(hue.mul(0.04)));
        return texture(cardTex, uv()).rgb.mul(shift);
      })();
      // colorNode returns rgb only, so feed the card's alpha back in, or alphaTest sees 1 and the cut-out area renders black
      cMat.opacityNode = texture(cardTex, uv()).a;
      cMat.emissiveNode = Fn(() => {
        const vDir = normalize(cameraPosition.sub(positionWorld));
        const back = pow(clamp(dot(vDir, sunDirU.negate()), 0.0, 1.0), float(2.4));
        const wrap = clamp(dot(normalWorld, sunDirU).mul(0.45).add(0.45), 0.0, 1.0);
        const under = clamp(normalWorld.y.negate(), 0.0, 1.0).mul(0.05).add(0.015); // lighter canopy undersides, sky-filled
        return texture(cardTex, uv()).rgb.mul(vec3(0.95, 0.98, 0.72)).mul(back.mul(backGlow).add(wrap.mul(0.04)).add(under));
      })();
      return cMat;
    };

    for (const plant of Object.values(NZ_NATIVE_SPECIES)) {
      const built = SPECIES_CACHE.get(plant.id) || buildSpeciesGeometry(plant);
      const geom = built.geom;
      const instVarArr = new Float32Array(MAX_INST * 4);
      const instVarAttr = new THREE.InstancedBufferAttribute(instVarArr, 4);
      geom.setAttribute('aInstVar', instVarAttr);

      const mat = new THREE.MeshStandardNodeMaterial({ roughness: built.useBarkTex ? 0.90 : 0.78, metalness: 0.0, envMapIntensity: 0.14, side: THREE.DoubleSide });
      // (no normal map: these geometries carry no uv; bark relief comes from the bark colour below)
      const aColor = attribute('color', 'vec3'), aTip = attribute('aTipness', 'float'), aPart = attribute('aPartType', 'float'), aVar = attribute('aInstVar', 'vec4');
      mat.positionNode = makeWindPosNode(aTip, aVar);
      mat.colorNode = Fn(() => {
        const hue = aVar.w;
        const shift = vec3(float(1).add(hue.mul(0.06)), float(1).add(hue.mul(0.03)), float(1).sub(hue.mul(0.05)));
        const deepAO = mix(float(0.48), float(1.0), smoothstep(0.0, 0.42, aTip));
        // feature natives: the wood keeps its own colour (the deep root shading turned their trunks black)
        const baseAO = built.canopy ? mix(deepAO, mix(float(0.8), float(1.0), smoothstep(0.0, 0.25, aTip)), float(1).sub(smoothstep(0.2, 0.6, aPart))) : deepAO;
        if (built.useBarkTex && barkTex) {
          const bUV = vec2(positionLocal.x.add(positionLocal.z).mul(2.4), positionLocal.y.mul(1.6));
          const barkSample = texture(barkTex, bUV).rgb;
          // bark only on the wood (part 0); leaves and flowers keep their own colour
          const bark = aColor.mul(barkSample.mul(1.1).add(0.5));
          return mix(bark, aColor.mul(shift), smoothstep(0.4, 0.6, aPart)).mul(baseAO);
        }
        return aColor.mul(shift).mul(baseAO);
      })();
      mat.emissiveNode = Fn(() => {
        // feature natives: the glow is for leaves only (on the crimson brushes it read as salmon)
        const isFol = built.canopy ? smoothstep(0.4, 0.85, aPart).mul(float(1).sub(smoothstep(1.5, 1.9, aPart))) : smoothstep(0.4, 0.85, aPart);
        const vDir = normalize(cameraPosition.sub(positionWorld));
        const back = pow(clamp(dot(vDir, sunDirU.negate()), 0.0, 1.0), float(2.8));
        const wrap = clamp(dot(normalWorld, sunDirU).mul(0.45).add(0.45), 0.0, 1.0);
        return aColor.mul(vec3(0.88, 0.96, 0.54)).mul(back.mul(0.14).add(wrap.mul(0.025)).mul(aTip.mul(0.65).add(0.35)).mul(isFol));
      })();

      // feature natives: leaves lit from whichever side faces the camera (soft canopies, no black backs); the geometry
      // normals already lean out of the crown
      if (built.canopy) mat.normalNode = normalViewGeometry;
      const mesh = new THREE.InstancedMesh(geom, mat, MAX_INST);
      mesh.count = 0; mesh.castShadow = enableShadows; mesh.receiveShadow = true; mesh.frustumCulled = false;
      parent.add(mesh);

      const extraMeshes = [];
      if (built.cardGeo && cardTextures[plant.id]) {
        built.cardGeo.setAttribute('aInstVar', instVarAttr);
        const isPonga = plant.id === 'ponga';
        const isToetoe = plant.id === 'toetoe';
        const cMat = makeAlphaCardMat(cardTextures[plant.id], isToetoe ? 0.24 : 0.36, isToetoe ? 0.30 : 0.18, isPonga ? THREE.FrontSide : THREE.DoubleSide);
        const cMesh = new THREE.InstancedMesh(built.cardGeo, cMat, MAX_INST);
        cMesh.count = 0; cMesh.castShadow = enableShadows && !isToetoe; cMesh.receiveShadow = true; cMesh.frustumCulled = false;
        parent.add(cMesh); extraMeshes.push(cMesh);
      }
      if (built.underCardGeo && plant.id === 'ponga') {
        built.underCardGeo.setAttribute('aInstVar', instVarAttr);
        const uMat = makeAlphaCardMat(cardTextures.pongaUnder, 0.36, 0.10, THREE.BackSide);
        const uMesh = new THREE.InstancedMesh(built.underCardGeo, uMat, MAX_INST);
        uMesh.count = 0; uMesh.castShadow = false; uMesh.receiveShadow = true; uMesh.frustumCulled = false;
        parent.add(uMesh); extraMeshes.push(uMesh);
      }
      this.speciesMeshes.set(plant.id, { mesh, extraMeshes, instVarArr, instVarAttr });
    }
  }
  _hasCollision(x, z, r, factor = 0.60) {
    for (const p of this.plants) {
      const spec = NZ_NATIVE_SPECIES[p.speciesId];
      const md = (r + spec.radius) * factor, dx = p.x - x, dz = p.z - z;
      if (dx * dx + dz * dz < md * md) return true;
    }
    return false;
  }
  _pickDriftSpecies(x, z, composition, clumping, seed) {
    const list = composition.species, freq = 0.3 + (1 - clumping) * 0.42;
    let bestId = list[0].id, bestVal = -1e9;
    for (let i = 0; i < list.length; i++) {
      const s = list[i], n = noise2D(x * freq + i * 19.3 + seed * 7.1, z * freq + i * 31.7 + seed * 11.3);
      const val = Math.log(Math.max(0.01, s.weight)) * 0.45 + n * (0.95 + clumping * 0.9) + this.rand() * (0.42 - clumping * 0.28);
      if (val > bestVal) { bestVal = val; bestId = s.id; }
    }
    return bestId;
  }
  addFeatureGroup(speciesId, positions, scaleRange = [0.92, 1.12]) {
    for (const [x, z, sc] of positions) {
      this.plants.push({ speciesId, x, z, rotY: this.rand() * Math.PI * 2, scale: sc || (scaleRange[0] + this.rand() * (scaleRange[1] - scaleRange[0])), phase: this.rand(), hue: (this.rand() - 0.5) * 2 });
    }
  }
  createBed(points, composition, densityMult = 1.0, clumping = 0.72, seed = 41) {
    this.beds.push({ points });
    const area = polygonArea(points);
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const p of points) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    const target = Math.min(200, Math.max(18, Math.round(area * composition.density * densityMult)));
    const zSpan = Math.max(0.5, maxZ - minZ), radEff = Math.max(1.2, Math.sqrt(area / Math.PI));
    const tallSp = composition.species.filter(s => s.layer === 'structure' || s.layer === 'shrub');
    const lowSp = composition.species.filter(s => s.layer === 'matrix' || s.layer === 'ground');
    const frontComp = lowSp.length ? { ...composition, species: lowSp } : composition;
    let placed = 0;

    const anchorTarget = tallSp.length ? Math.max(3, Math.round(target * 0.20)) : 0;
    for (let a = 0; a < anchorTarget * 16 && placed < anchorTarget; a++) {
      const rx = minX + this.rand() * (maxX - minX), rz = minZ + Math.pow(this.rand(), 1.25) * zSpan * 0.72;
      if (!pointInPolygon(rx, rz, points) || distToPolyEdge(rx, rz, points) < Math.min(0.75, radEff * 0.22)) continue;
      const chosen = tallSp[Math.floor(this.rand() * tallSp.length)], spec = NZ_NATIVE_SPECIES[chosen.id];
      if (spec && !this._hasCollision(rx, rz, spec.radius, 0.62)) {
        this.plants.push({ speciesId: spec.id, x: rx, z: rz, rotY: this.rand() * Math.PI * 2, scale: 0.88 + this.rand() * 0.28, phase: this.rand(), hue: (this.rand() - 0.5) * 2 });
        placed++;
      }
    }
    for (let i = 0; i < target * 14 && placed < target; i++) {
      const rx = minX + this.rand() * (maxX - minX), rz = minZ + this.rand() * (maxZ - minZ);
      if (!pointInPolygon(rx, rz, points)) continue;
      const edgeD = distToPolyEdge(rx, rz, points), frontFrac = (rz - minZ) / zSpan;
      const isFront = edgeD < Math.min(0.95, radEff * 0.26) || frontFrac > 0.72;
      const spId = this._pickDriftSpecies(rx, rz, isFront ? frontComp : composition, clumping, seed);
      const spec = NZ_NATIVE_SPECIES[spId];
      if (!spec || (isFront && spec.matureHeight > 1.05)) continue;
      const ov = spec.radius < 0.42 ? 0.45 : 0.56;
      if (!this._hasCollision(rx, rz, spec.radius, ov)) {
        this.plants.push({ speciesId: spId, x: rx, z: rz, rotY: this.rand() * Math.PI * 2, scale: 0.84 + this.rand() * 0.34, phase: this.rand(), hue: (this.rand() - 0.5) * 2 });
        placed++;
      }
    }
  }
  syncInstances() {
    const counts = new Map(), dummy = new THREE.Object3D();
    for (const id of this.speciesMeshes.keys()) counts.set(id, 0);
    for (const p of this.plants) {
      const pool = this.speciesMeshes.get(p.speciesId); if (!pool) continue;
      const idx = counts.get(p.speciesId); if (idx >= pool.mesh.instanceMatrix.count) continue;
      const gy = this.groundFn(p.x, p.z);
      dummy.position.set(p.x, gy - 0.03, p.z); dummy.rotation.set(0, p.rotY, 0); dummy.scale.setScalar(p.scale); dummy.updateMatrix();
      pool.mesh.setMatrixAt(idx, dummy.matrix);
      for (const em of pool.extraMeshes) em.setMatrixAt(idx, dummy.matrix);
      const o4 = idx * 4; pool.instVarArr[o4] = p.x; pool.instVarArr[o4 + 1] = p.z; pool.instVarArr[o4 + 2] = p.phase; pool.instVarArr[o4 + 3] = p.hue;
      counts.set(p.speciesId, idx + 1);
    }
    for (const [id, pool] of this.speciesMeshes.entries()) {
      const cnt = counts.get(id) || 0;
      pool.mesh.count = cnt;
      pool.mesh.instanceMatrix.needsUpdate = true;
      for (const em of pool.extraMeshes) { em.count = cnt; em.instanceMatrix.needsUpdate = true; }
      pool.instVarAttr.needsUpdate = true;
    }
  }
}

// === VELVETY MULTI-BLADE COASTAL LAWN (10 finely arched tapered blades per tuft, upward normals = zero dark spikes, 1 draw call!) ===
function buildFineGrassField(parent, groundFn, isExcluded, sunDirVec, maxTufts = 4600) {
  const pos = [], nrm = [], tip = [], idx = [];
  const tRand = mulberry32(9137);
  const BLADES = 10;
  for (let b = 0; b < BLADES; b++) {
    const a = (b / BLADES) * Math.PI * 2 + (tRand() - 0.5) * 0.50;
    const ox = Math.cos(a) * (0.015 + tRand() * 0.085), oz = Math.sin(a) * (0.015 + tRand() * 0.085);
    const yaw = a + (tRand() - 0.5) * 1.1, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const rx = -sy, rz = cy;
    const h = 0.042 + tRand() * 0.048, w0 = 0.0082 + tRand() * 0.0030, arch = 0.022 + tRand() * 0.032;
    const base = pos.length / 3;
    const segs = [[0, 1.0, 0, 0], [0.50, 0.68, arch * 0.38, 0.52], [1.0, 0.0, arch, 1.0]];
    for (let s = 0; s < segs.length; s++) {
      const [fy, fw, fa, ft] = segs[s];
      const cx = ox + cy * fa, cz = oz + sy * fa, y = h * fy, hw = w0 * fw;
      // Pure terrain-matched upward normal (0, 1, 0) prevents harsh dark-blade noise and yields soft velvety turf!
      if (s < 2) {
        pos.push(cx - rx * hw, y, cz - rz * hw, cx + rx * hw, y, cz + rz * hw);
        nrm.push(0, 1, 0, 0, 1, 0);
        tip.push(ft, ft);
      } else {
        pos.push(cx, y, cz);
        nrm.push(0, 1, 0);
        tip.push(ft);
      }
    }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('aBladeTip', new THREE.Float32BufferAttribute(tip, 1));
  geo.setIndex(idx);

  const windDir = uniform(new THREE.Vector2(0.82, 0.57)), sunU = uniform(sunDirVec.clone());
  const aTip = attribute('aBladeTip', 'float'), aVar = attribute('aGrassVar', 'vec4');
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0, envMapIntensity: 0.06, side: THREE.DoubleSide });
  mat.positionNode = Fn(() => {
    const flex = aTip.mul(aTip).mul(0.80), ph = aVar.z.mul(6.2831), xz = vec2(aVar.x, aVar.y);
    const gust = mx_noise_float(xz.mul(0.24).sub(windDir.mul(time.mul(0.85)))).mul(0.5).add(0.5);
    const wave = sin(time.mul(2.1).add(xz.x.mul(0.55)).add(xz.y.mul(0.35)).add(ph)).mul(0.016);
    const bend = gust.mul(0.036).add(wave).mul(flex);
    return vec3(positionLocal.x.add(windDir.x.mul(bend)), positionLocal.y.sub(bend.mul(bend).mul(0.45)), positionLocal.z.add(windDir.y.mul(bend)));
  })();
  mat.colorNode = Fn(() => {
    const patch = mx_noise_float(vec2(aVar.x, aVar.y).mul(0.22)).mul(0.5).add(0.5);
    const rootCol = mix(vec3(0.115, 0.215, 0.056), vec3(0.145, 0.26, 0.068), patch);
    const midCol = mix(vec3(0.165, 0.295, 0.078), vec3(0.215, 0.345, 0.098), patch);
    const tipCol = mix(vec3(0.24, 0.385, 0.115), vec3(0.32, 0.46, 0.15), clamp(aVar.w.add(0.5), 0, 1));
    return mix(mix(rootCol, midCol, smoothstep(0.0, 0.50, aTip)), tipCol, smoothstep(0.45, 1.0, aTip));
  })();
  mat.emissiveNode = Fn(() => {
    const vDir = normalize(cameraPosition.sub(positionWorld));
    const back = pow(clamp(dot(vDir, sunU.negate()), 0, 1), float(3.0));
    return vec3(0.26, 0.40, 0.13).mul(aTip.mul(back.mul(0.11).add(0.025)));
  })();

  const rand = mulberry32(48271), mats = [], vars = [], dummy = new THREE.Object3D();
  const pathCenter = (z) => 0.35 + Math.sin(z * 0.16) * 0.72;
  // Pack 80% of tufts densely along the curving stone lawn corridor all the way to the shoreline bank (z = 7.4..27.4)
  const pathQuota = EMBED ? Math.floor(maxTufts * 0.82) : 0;
  for (let i = 0; i < pathQuota * 4 && mats.length < pathQuota; i++) {
    const z = 7.4 + rand() * PATH_Z;
    const x = pathCenter(z) + (rand() - 0.5) * 5.6;
    if (isExcluded(x, z)) continue;
    const y = groundFn(x, z);
    if (y < -0.52) continue;
    // Smoothly feather tuft height down near z = 7.4..8.6 so the lawn blends seamlessly into the mown site pad
    const fadeZ = Math.min(1, Math.max(0.42, (z - 7.4) / 1.4));
    dummy.position.set(x, y - 0.010, z);
    dummy.rotation.set((rand() - 0.5) * 0.12, rand() * Math.PI * 2, (rand() - 0.5) * 0.12);
    const sc = 0.88 + rand() * 0.52;
    dummy.scale.set(sc, (0.76 + rand() * 0.48) * fadeZ, sc);
    dummy.updateMatrix();
    mats.push(dummy.matrix.clone()); vars.push(x, z, rand(), rand() - 0.5);
  }
  for (let i = 0; i < maxTufts * 4 && mats.length < maxTufts; i++) {
    const x = -13.5 + rand() * 27.0, z = -10.5 + rand() * 19.0;
    if (isExcluded(x, z)) continue;
    const y = groundFn(x, z);
    if (y < -1.2) continue;
    dummy.position.set(x, y - 0.010, z);
    dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    const sc = 0.88 + rand() * 0.52;
    dummy.scale.set(sc, 0.78 + rand() * 0.50, sc);
    dummy.updateMatrix();
    mats.push(dummy.matrix.clone()); vars.push(x, z, rand(), rand() - 0.5);
  }
  geo.setAttribute('aGrassVar', new THREE.InstancedBufferAttribute(new Float32Array(vars), 4));
  const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
  for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
  mesh.instanceMatrix.needsUpdate = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  parent.add(mesh);
}

// === KATE'S 3D CUSHION MOSS ENGINE ===
function buildCushionMoss(parent, groundFn, clusters) {
  const GREENS = [0x4f7a2e, 0x5e8a34, 0x3f6a2a, 0x6d9440, 0x46722c].map(c => new THREE.Color(c));
  const rand = mulberry32(3191), mounds = [];
  for (const [cx, cz, rad, count] of clusters) {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * rad;
      mounds.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, s: 0.09 + rand() * 0.16, h: 0.34 + rand() * 0.26, c: Math.floor(rand() * GREENS.length) });
    }
  }
  const geo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 }), mounds.length);
  const d = new THREE.Object3D();
  mounds.forEach((m, i) => {
    d.position.set(m.x, groundFn(m.x, m.z) - 0.012, m.z); d.scale.set(m.s, m.s * m.h, m.s); d.rotation.set(0, (i * 1.7) % 6.28, 0); d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, GREENS[m.c]);
  });
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true; mesh.frustumCulled = false; parent.add(mesh);
}

// Tailored sewn-panel linen cushion with piped welt
function makeTailoredCushion(width, height, depth, seed) {
  const vertices = [], uvs = [], indices = [], seam = [], rings = 16, longitude = 72;
  function pt(t, r, face) {
    const c = Math.cos(t), s = Math.sin(t), X = Math.sign(c) * Math.pow(Math.abs(c), 0.37), Y = Math.sign(s) * Math.pow(Math.abs(s), 0.37);
    const x = r * X, y = r * Y, edge = 1 - r, edgeRoll = 0.10 + 0.9 * Math.sqrt(Math.max(0, 1 - Math.pow(r, 3.7)));
    const crease = Math.exp(-edge * 6) * Math.sin(edge * 29 + 0.8 * Math.sin(t * 7 + seed)) * Math.pow(0.5 + 0.5 * Math.cos(t * 14 + seed), 7);
    const dart = (Math.exp(-Math.pow(Math.abs(x) - 0.75 + 0.12 * y, 2) / 0.007) * Math.sin(y * 9 + seed) * 0.014 + Math.exp(-Math.pow(Math.abs(y) - 0.76 + 0.10 * x, 2) / 0.009) * Math.cos(x * 14 + seed) * 0.009) * r;
    const full = depth * 0.5 * edgeRoll * (1 - 0.12 * x * y + 0.06 * Math.sin(t * 3 + seed) * r * r), sag = 0.038 * (1 - x * x) * (y * 0.5 + 0.5);
    const pinch = 0.019 * Math.exp(-Math.pow((x + 0.23) * 4, 2) - Math.pow((y - 0.79) * 4, 2)) + 0.014 * Math.exp(-Math.pow((x - 0.61) * 6, 2) - Math.pow((y - 0.74) * 6, 2));
    return new THREE.Vector3(x * width * 0.5 + 0.013 * y * y * Math.sin(seed), y * height * 0.5 - sag, face * Math.max(0.005, full - 0.027 * crease * r - pinch - dart) + 0.009 * x * y - 0.004 * Math.cos(t * 3 + seed) * r * r);
  }
  for (const face of [1, -1]) {
    const offset = vertices.length / 3;
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= longitude; i++) {
      const p = pt((i / longitude) * Math.PI * 2, j / rings, face);
      vertices.push(p.x, p.y, p.z); uvs.push(p.x / 1.15 + 0.5, p.y / 1.15 + 0.5);
      if (j && i) { const a = offset + j * (longitude + 1) + i, b = a - 1, c = a - longitude - 1, d = c - 1; if (face === 1) indices.push(d, b, a, d, a, c); else indices.push(d, a, b, d, c, a); }
    }
  }
  const outer = rings * (longitude + 1), back = (rings + 1) * (longitude + 1) + outer;
  for (let i = 0; i < longitude; i++) { indices.push(outer + i, back + i, outer + i + 1, outer + i + 1, back + i, back + i + 1); const p = pt((i / longitude) * Math.PI * 2, 1, 1); p.z -= depth * 0.045; seam.push(p); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); geo.computeVertexNormals();
  return { geo, welt: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam, true), 72, 0.0022, 4, true) };
}

// === ARCHITECTURAL FLOOR PLAN LINEWORK (House-Builds-Itself Moment) ===
function buildFloorPlanLinework() {
  const segs = [];
  const line = (x1, z1, x2, z2) => segs.push(x1, 0.155, z1, x2, 0.155, z2);
  const rect = (cx, cz, w, d) => { const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2; line(x0, z0, x1, z0); line(x1, z0, x1, z1); line(x1, z1, x0, z1); line(x0, z1, x0, z0); };
  rect(-0.6, -3.4, 12.2, 6.2);
  rect(-0.4, 1.35, 12.8, 3.2);
  rect(4.9, 2.2, 3.4, 8.2);
  rect(-1.65, 4.65, 9.4, 4.5);
  rect(-1.75, -4.25, 2.48, 0.85);
  rect(-1.65, -2.78, 1.48, 0.76);
  rect(2.65, -3.55, 2.96, 1.06);
  for (const gx of [-6.7, -2.95, 1.85, 5.5]) line(gx, -7.2, gx, 0.5);
  for (const gz of [-6.5, -3.4, -0.3]) line(-7.4, gz, 6.4, gz);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xf6e6ee, transparent: true, opacity: 0.92, depthWrite: false });
  return { mesh: new THREE.LineSegments(geo, mat), mat, geo, count: segs.length / 3 };
}

// === SHARED REALISTIC VOLUMETRIC TSL FLAME MATERIAL ===
function makeVolumetricFlameMaterial() {
  const flameMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  flameMat.positionNode = Fn(() => {
    const h = clamp(positionLocal.y.div(0.72), 0.0, 1.0);
    const n1 = mx_noise_float(vec3(positionLocal.x.mul(4.5), positionLocal.y.mul(3.4).sub(time.mul(5.8)), positionLocal.z.mul(4.5)));
    const n2 = mx_noise_float(vec3(positionLocal.x.mul(9.0).add(3.1), positionLocal.y.mul(7.0).sub(time.mul(9.2)), positionLocal.z.mul(9.0)));
    const sway = h.mul(h).mul(0.20);
    return vec3(positionLocal.x.add(n1.mul(sway)).add(n2.mul(sway.mul(0.4))), positionLocal.y.add(n2.mul(h).mul(0.06)), positionLocal.z.add(n2.mul(sway)).sub(n1.mul(sway.mul(0.35))));
  })();
  flameMat.colorNode = Fn(() => {
    const st = uv(), h = clamp(st.y, 0.0, 1.0);
    const n1 = mx_noise_float(vec3(st.x.mul(6.5), st.y.mul(4.2).sub(time.mul(6.8)), float(1.7))).mul(0.5).add(0.5);
    const n2 = mx_noise_float(vec3(st.x.mul(13.0).add(2.3), st.y.mul(8.5).sub(time.mul(10.5)), float(4.1))).mul(0.5).add(0.5);
    const licks = pow(n1.mul(0.65).add(n2.mul(0.35)), float(1.4));
    const hot = mix(vec3(2.2, 1.65, 0.72), vec3(1.65, 0.58, 0.06), smoothstep(0.06, 0.48, h));
    const tip = mix(hot, vec3(1.15, 0.16, 0.015), smoothstep(0.45, 0.94, h));
    return tip.mul(licks.mul(1.15).add(0.35));
  })();
  flameMat.opacityNode = Fn(() => {
    const st = uv(), h = clamp(st.y, 0.0, 1.0);
    const edge = float(1.0).sub(st.x.sub(0.5).abs().mul(2.0)).clamp(0.0, 1.0);
    const turb = mx_noise_float(vec3(st.x.mul(7.2), st.y.mul(5.2).sub(time.mul(7.8)), float(3.4))).mul(0.5).add(0.5);
    const mask = smoothstep(0.0, 0.14, h).mul(float(1.0).sub(smoothstep(0.28, 0.96, h.add(turb.mul(0.42).sub(0.14)))));
    return clamp(mask.mul(pow(edge, 1.15)).mul(1.15), 0.0, 0.92);
  })();
  return flameMat;
}

// === SCULPTURAL OUTDOOR FIRE PIT (ZERO square sparks — uses tiny smooth glowing ember spheres!) ===
function buildOutdoorFirePit(parent, pos, flameMat) {
  const g = new THREE.Group(); g.position.copy(pos); parent.add(g);
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x2d3034, roughness: 0.84, metalness: 0.08 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.42, metalness: 0.78 });
  const logMat = new THREE.MeshStandardMaterial({ color: 0x221914, roughness: 0.96, emissive: 0x5c1404, emissiveIntensity: 0.45 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.34, 32), basaltMat);
  plinth.position.y = 0.17; plinth.castShadow = plinth.receiveShadow = true; g.add(plinth);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 14, 32), steelMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.34; g.add(rim);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.42, 0.14, 24), steelMat);
  bowl.position.y = 0.29; g.add(bowl);

  const emberMat = new THREE.MeshBasicNodeMaterial();
  emberMat.colorNode = Fn(() => {
    const p = positionLocal.xz.mul(8.5);
    const n = mx_noise_float(vec3(p.x, p.y, time.mul(1.2))).mul(0.5).add(0.5);
    const pulse = sin(time.mul(3.4).add(n.mul(6.0))).mul(0.22).add(0.78);
    const radial = clamp(float(1.0).sub(positionLocal.xz.length().div(0.46)), 0.0, 1.0);
    return mix(vec3(0.22, 0.03, 0.01), vec3(1.85, 0.58, 0.08), n.mul(pulse).mul(radial));
  })();
  const embers = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), emberMat);
  embers.rotation.x = -Math.PI / 2; embers.position.y = 0.365; g.add(embers);

  for (const [rx, ry, rz, px, pz] of [[1.42, 0.4, 0.25, -0.06, 0.02], [1.46, 1.85, -0.22, 0.05, -0.04], [1.38, 3.1, 0.18, 0.0, 0.08], [1.5, 4.6, -0.15, -0.04, -0.06]]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.054, 0.56, 9), logMat);
    log.position.set(px, 0.42, pz); log.rotation.set(rx, ry, rz); log.castShadow = true; g.add(log);
  }

  const flameGeo = new THREE.ConeGeometry(0.24, 0.92, 16, 18, true); flameGeo.translate(0, 0.46, 0);
  for (const [fx, fz, sc, ry] of [[0, 0, 1.05, 0], [0.11, 0.06, 0.78, 1.3], [-0.10, 0.08, 0.82, 2.6], [0.05, -0.11, 0.72, 4.1], [-0.08, -0.07, 0.66, 5.2]]) {
    const fm = new THREE.Mesh(flameGeo, flameMat); fm.position.set(fx, 0.36, fz); fm.scale.set(sc, sc * (0.9 + (ry % 1) * 0.25), sc); fm.rotation.y = ry; g.add(fm);
  }

  const sparkCount = 18, sparkGeo = new THREE.IcosahedronGeometry(0.007, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffa638, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount), rand = mulberry32(7719), spData = [], spDummy = new THREE.Object3D();
  for (let i = 0; i < sparkCount; i++) spData.push({ a: rand() * 6.28, r: 0.05 + rand() * 0.20, ph: rand(), sp: 0.36 + rand() * 0.32 });
  sparks.frustumCulled = false; g.add(sparks);

  const fireLight = new THREE.PointLight(0xff7b24, 5.6, 10.0, 1.65);
  fireLight.position.set(0, 0.88, 0); g.add(fireLight);

  return (t) => {
    fireLight.intensity = 5.0 + Math.sin(t * 11.3) * 0.85 + Math.cos(t * 19.7) * 0.5;
    fireLight.position.x = Math.sin(t * 7.2) * 0.04;
    fireLight.position.z = Math.cos(t * 8.4) * 0.04;
    for (let i = 0; i < sparkCount; i++) {
      const s = spData[i], life = (s.ph + t * s.sp) % 1.0;
      const rad = s.r + life * 0.22, ang = s.a + life * 2.2;
      spDummy.position.set(Math.cos(ang) * rad, 0.42 + life * 1.45, Math.sin(ang) * rad);
      spDummy.scale.setScalar((1.0 - life) * 1.05);
      spDummy.updateMatrix(); sparks.setMatrixAt(i, spDummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  };
}

// === SLEEK ARCHITECTURAL INDOOR FIREPLACE (recessed into the concrete chimney breast!) ===
function buildIndoorFireplace(parent, pos, travertineMat, blackSteelMat, flameMat) {
  const g = new THREE.Group(); g.position.copy(pos); parent.add(g);
  const hearth = new THREE.Mesh(new RoundedBoxGeometry(1.76, 0.24, 0.72, 3, 0.015), travertineMat);
  hearth.position.set(0, 0.12, 0.14); hearth.castShadow = hearth.receiveShadow = true; g.add(hearth);
  const fireboxMat = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.65, metalness: 0.55 });
  const surround = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.86, 0.44), blackSteelMat);
  surround.position.set(0, 0.68, -0.02); g.add(surround);
  const cavity = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.70, 0.42), fireboxMat);
  cavity.position.set(0, 0.66, 0.04); g.add(cavity);

  const emberMat = new THREE.MeshBasicNodeMaterial();
  emberMat.colorNode = Fn(() => {
    const p = positionLocal.xz.mul(10.0);
    const n = mx_noise_float(vec3(p.x, p.y, time.mul(1.1))).mul(0.5).add(0.5);
    const pulse = sin(time.mul(3.1).add(n.mul(5.5))).mul(0.20).add(0.80);
    return mix(vec3(0.24, 0.03, 0.01), vec3(1.9, 0.60, 0.08), n.mul(pulse));
  })();
  const emberBed = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.30), emberMat);
  emberBed.rotation.x = -Math.PI / 2; emberBed.position.set(0, 0.34, 0.06); g.add(emberBed);

  const logMat = new THREE.MeshStandardMaterial({ color: 0x1e1612, roughness: 0.96, emissive: 0x5c1404, emissiveIntensity: 0.48 });
  for (const [lx, lz, ry, rz] of [[-0.26, 0.07, 0.24, Math.PI / 2 + 0.08], [0.22, 0.08, -0.28, Math.PI / 2 - 0.06], [-0.02, 0.05, 0.06, Math.PI / 2 + 0.14], [0.06, 0.10, -0.45, Math.PI / 2 - 0.16]]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.048, 0.54, 9), logMat);
    log.position.set(lx, 0.41, lz); log.rotation.set(0, ry, rz); g.add(log);
  }

  const flameGeo = new THREE.ConeGeometry(0.12, 0.56, 14, 16, true); flameGeo.translate(0, 0.28, 0);
  for (const [fx, fz, sc, ry] of [[-0.30, 0.07, 0.78, 0.4], [-0.14, 0.05, 1.04, 1.6], [0.02, 0.08, 1.15, 2.7], [0.18, 0.06, 0.96, 3.9], [0.32, 0.07, 0.74, 5.1], [-0.06, 0.10, 0.86, 0.9]]) {
    const fm = new THREE.Mesh(flameGeo, flameMat); fm.position.set(fx, 0.36, fz); fm.scale.set(sc * 0.9, sc * 1.05, sc * 0.9); fm.rotation.y = ry; g.add(fm);
  }
  const spCount = 12, spGeo = new THREE.IcosahedronGeometry(0.006, 0);
  const spMat = new THREE.MeshBasicMaterial({ color: 0xffb848, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const spMesh = new THREE.InstancedMesh(spGeo, spMat, spCount), spRand = mulberry32(4117), spData = [], spDummy = new THREE.Object3D();
  for (let i = 0; i < spCount; i++) spData.push({ x: (spRand() - 0.5) * 0.62, z: 0.04 + spRand() * 0.10, ph: spRand(), sp: 0.48 + spRand() * 0.42 });
  spMesh.frustumCulled = false; g.add(spMesh);

  const hearthLight = new THREE.PointLight(0xff8430, 4.6, 8.0, 1.6);
  hearthLight.position.set(0, 0.78, 0.46); g.add(hearthLight);

  return (t) => {
    hearthLight.intensity = 4.1 + Math.sin(t * 10.4) * 0.75 + Math.cos(t * 17.8) * 0.42;
    for (let i = 0; i < spCount; i++) {
      const s = spData[i], life = (s.ph + t * s.sp) % 1.0;
      spDummy.position.set(s.x + Math.sin(t * 4.5 + i) * 0.04, 0.38 + life * 0.54, s.z);
      spDummy.scale.setScalar((1.0 - life) * 1.1);
      spDummy.updateMatrix(); spMesh.setMatrixAt(i, spDummy.matrix);
    }
    spMesh.instanceMatrix.needsUpdate = true;
  };
}

// Procedural hand-laid teak deck texture (warm golden-brown slats + crisp dark Sikaflex caulk seams)
function makeTeakDeckTexture(repeatX = 3, repeatY = 8) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#9b6f42'; g.fillRect(0, 0, 512, 512);
  const planks = 14, pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 0.88 + Math.sin(i * 4.7) * 0.08 + Math.cos(i * 11.3) * 0.05;
    g.fillStyle = `rgb(${Math.round(166 * shade)},${Math.round(118 * shade)},${Math.round(70 * shade)})`;
    g.fillRect(i * pw + 2, 0, pw - 3, 512);
    // subtle longitudinal grain
    g.fillStyle = 'rgba(72,44,18,0.14)';
    for (let k = 0; k < 5; k++) g.fillRect(i * pw + 4 + k * (pw / 6), 0, 1.5, 512);
    // crisp dark Sikaflex caulk seam
    g.fillStyle = '#1b1510';
    g.fillRect(i * pw, 0, 2.5, 512);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// Procedural glossy book-matched Riva mahogany deck texture (deep lacquered mahogany + fine white holly pinstripes)
function makeMahoganyDeckTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#5a1e10'); grad.addColorStop(0.5, '#7e2f18'); grad.addColorStop(1, '#5a1e10');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  const strips = 12, sw = 512 / strips;
  for (let i = 0; i < strips; i++) {
    const sh = 0.86 + Math.sin(i * 3.9 + 1.1) * 0.12;
    g.fillStyle = `rgb(${Math.round(126 * sh)},${Math.round(46 * sh)},${Math.round(23 * sh)})`;
    g.fillRect(i * sw + 2.5, 0, sw - 3.5, 512);
    // warm amber figure & fine grain streaks
    g.fillStyle = 'rgba(210,120,62,0.13)';
    for (let k = 0; k < 7; k++) g.fillRect(i * sw + 4 + k * (sw / 7), 0, 1.4, 512);
    g.fillStyle = 'rgba(42,12,6,0.22)';
    for (let k = 0; k < 4; k++) g.fillRect(i * sw + 7 + k * (sw / 4), 0, 1.0, 512);
    // crisp ivory-white holly deck caulking pinstripe
    g.fillStyle = '#efe5d0';
    g.fillRect(i * sw, 0, 2.2, 512);
  }
  // king plank centre accent
  g.fillStyle = '#efe5d0';
  g.fillRect(253, 0, 2, 512); g.fillRect(258, 0, 2, 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// === SCULPTED 20M AOTEAROA 64 SMY LUXURY MOTOR YACHT ON THE HAURAKI GULF (clickable -> yacht-configurator.html!) ===
function buildLuxuryMotorYacht(scene, pos, yaw) {
  const root = new THREE.Group();
  root.name = 'showcase-yacht';
  root.position.copy(pos);
  root.rotation.y = yaw;
  scene.add(root);

  const yacht = new THREE.Group();
  root.add(yacht);

  const hullPearl = new THREE.MeshPhysicalMaterial({ color: 0xf6f3ec, roughness: 0.11, metalness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.06 });
  const hullNavy = new THREE.MeshPhysicalMaterial({ color: 0x122134, roughness: 0.14, metalness: 0.28, clearcoat: 1.0, clearcoatRoughness: 0.07 });
  const champagneAccent = new THREE.MeshPhysicalMaterial({ color: 0xcab99b, roughness: 0.22, metalness: 0.65, clearcoat: 0.8 });
  const carbonMat = new THREE.MeshPhysicalMaterial({ color: 0x1e2126, roughness: 0.26, metalness: 0.38, clearcoat: 0.65 });
  const glassTinted = new THREE.MeshPhysicalMaterial({ color: 0x162636, roughness: 0.04, metalness: 0.16, clearcoat: 1.0, envMapIntensity: 1.8, transparent: true, opacity: 0.34, depthWrite: false });
  const teakMat = new THREE.MeshStandardMaterial({ map: makeTeakDeckTexture(2, 6), color: 0xdab68c, roughness: 0.54 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x6b3f24, roughness: 0.38 });
  const oakLightMat = new THREE.MeshStandardMaterial({ color: 0xd4b68c, roughness: 0.45 });
  const leatherCream = new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.52 });
  const cognacTrim = new THREE.MeshStandardMaterial({ color: 0x9b5a34, roughness: 0.50 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xedf2f8, roughness: 0.10, metalness: 0.96 });
  const warmCoveMat = new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: new THREE.Color(0xffc878), emissiveIntensity: 1.5, roughness: 0.2 });
  const navScreenMat = new THREE.MeshStandardMaterial({ color: 0x1a3848, emissive: new THREE.Color(0x45d2ff), emissiveIntensity: 1.1, roughness: 0.15 });
  const portlightMat = new THREE.MeshStandardMaterial({ color: 0xffe6ba, emissive: new THREE.Color(0xffba64), emissiveIntensity: 1.2, roughness: 0.15 });
  const uwGlowMat = new THREE.MeshBasicMaterial({ color: 0x38e2ff, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending });

  // True multi-station lofted flared V-hull (Waitematā Navy lower hull + sculpted bow flare + hydrodynamic chine)
  // Stations from sharp raked bow (z=+10.0) to wide beach-club transom (z=-9.0)
  const stations = [
    { z: 10.0, wKeel: 0.00, yKeel: -0.15, wChine: 0.02, yChine: 0.55, wSheer: 0.04, ySheer: 2.05 },
    { z:  8.2, wKeel: 0.04, yKeel: -0.58, wChine: 0.62, yChine: 0.34, wSheer: 1.08, ySheer: 1.94 },
    { z:  5.6, wKeel: 0.08, yKeel: -0.68, wChine: 1.42, yChine: 0.24, wSheer: 1.92, ySheer: 1.82 },
    { z:  2.2, wKeel: 0.10, yKeel: -0.70, wChine: 2.02, yChine: 0.18, wSheer: 2.38, ySheer: 1.72 },
    { z: -2.6, wKeel: 0.10, yKeel: -0.68, wChine: 2.18, yChine: 0.16, wSheer: 2.44, ySheer: 1.66 },
    { z: -6.8, wKeel: 0.10, yKeel: -0.62, wChine: 2.10, yChine: 0.18, wSheer: 2.32, ySheer: 1.64 },
    { z: -9.0, wKeel: 0.08, yKeel: -0.55, wChine: 1.96, yChine: 0.22, wSheer: 2.16, ySheer: 1.62 }
  ];
  const hPos = [], hIdx = [];
  // 5 cross-section points per station: port sheer, port chine, keel, stbd chine, stbd sheer
  for (const st of stations) {
    hPos.push(
      -st.wSheer, st.ySheer, st.z,
      -st.wChine, st.yChine, st.z,
       0,         st.yKeel,  st.z,
       st.wChine, st.yChine, st.z,
       st.wSheer, st.ySheer, st.z
    );
  }
  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * 5, b = (i + 1) * 5;
    for (let k = 0; k < 4; k++) {
      hIdx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
    }
  }
  // Close transom cleanly
  const last = (stations.length - 1) * 5;
  hIdx.push(last, last + 1, last + 2, last, last + 2, last + 4, last + 2, last + 3, last + 4);
  const loftHullGeo = new THREE.BufferGeometry();
  loftHullGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
  loftHullGeo.setIndex(hIdx);
  loftHullGeo.computeVertexNormals();
  const hullMesh = new THREE.Mesh(loftHullGeo, hullNavy);
  hullMesh.castShadow = true; hullMesh.receiveShadow = true;
  yacht.add(hullMesh);

  // Flush hull-contoured deck & pearl-white sheer cap (following the exact lofted sheer stations!)
  const deckShape = new THREE.Shape();
  deckShape.moveTo(0, 9.92);
  for (let i = 1; i < stations.length; i++) deckShape.lineTo(stations[i].wSheer, stations[i].z);
  for (let i = stations.length - 1; i >= 0; i--) deckShape.lineTo(-stations[i].wSheer, stations[i].z);
  const sheerCapGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3 });
  sheerCapGeo.rotateX(Math.PI / 2);
  const sheerCap = new THREE.Mesh(sheerCapGeo, hullPearl); sheerCap.position.y = 1.88; yacht.add(sheerCap);

  const teakDeckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.05, bevelEnabled: false });
  teakDeckGeo.rotateX(Math.PI / 2);
  { const p = teakDeckGeo.attributes.position, uvA = teakDeckGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uvA.setXY(i, (p.getX(i) + 2.5) / 5.0, (p.getZ(i) + 9.5) / 19.5); }
  // Sit cleanly proud of the sheerCap top bevel (1.88 + 0.06 = 1.94) so zero z-fighting ever occurs
  const teakDeck = new THREE.Mesh(teakDeckGeo, teakMat); teakDeck.position.set(0, 1.985, 0); teakDeck.scale.set(0.91, 1, 0.93); yacht.add(teakDeck);

  // Helper to sample exact lofted hull half-beam & flare angle at any (z, y) so portlights sit 100% flush
  const sampleHull = (z, y) => {
    let i = 0;
    while (i < stations.length - 2 && stations[i + 1].z > z) i++;
    const a = stations[i], b = stations[i + 1];
    const t = Math.max(0, Math.min(1, (a.z - z) / Math.max(0.001, a.z - b.z)));
    const wC = a.wChine + (b.wChine - a.wChine) * t, yC = a.yChine + (b.yChine - a.yChine) * t;
    const wS = a.wSheer + (b.wSheer - a.wSheer) * t, yS = a.ySheer + (b.ySheer - a.ySheer) * t;
    const f = Math.max(0, Math.min(1, (y - yC) / Math.max(0.001, yS - yC)));
    return { w: wC + (wS - wC) * f, flare: Math.atan2(wS - wC, yS - yC) };
  };

  // Metallic champagne waterline stripe & flush recessed hull-side cabin portlights (port & starboard)
  for (const s of [-1, 1]) {
    const stripeCurve = new THREE.CatmullRomCurve3(stations.map(st => new THREE.Vector3(s * (st.wChine + 0.03), st.yChine + 0.14, st.z)));
    yacht.add(new THREE.Mesh(new THREE.TubeGeometry(stripeCurve, 32, 0.045, 8, false), champagneAccent));
    const rubCurve = new THREE.CatmullRomCurve3(stations.map(st => new THREE.Vector3(s * (st.wSheer + 0.04), st.ySheer + 0.04, st.z)));
    yacht.add(new THREE.Mesh(new THREE.TubeGeometry(rubCurve, 32, 0.032, 8, false), chromeMat));
    // 3 flush sculpted lower-deck master/guest cabin hull windows hugging the lofted hull curvature
    for (const [wz, wl] of [[2.8, 1.30], [-0.8, 2.20], [-4.6, 1.35]]) {
      const hs = sampleHull(wz, 1.05);
      const wFrm = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.40, wl + 0.12, 2, 0.02), carbonMat);
      wFrm.position.set(s * (hs.w - 0.01), 1.05, wz); wFrm.rotation.z = -s * hs.flare; yacht.add(wFrm);
      const wGlw = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.27, wl), portlightMat);
      wGlw.position.set(s * (hs.w - 0.005), 1.05, wz); wGlw.rotation.z = -s * hs.flare; yacht.add(wGlw);
    }
  }

  // Hydraulic teak beach-club swim platform + fold-down teak side terraces
  const swimPlat = new THREE.Mesh(new RoundedBoxGeometry(4.35, 0.18, 2.05, 2, 0.05), teakMat); swimPlat.position.set(0, 0.48, -9.85); yacht.add(swimPlat);
  const transomSteps = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.85, 0.72, 2, 0.04), hullPearl); transomSteps.position.set(1.55, 1.05, -8.85); yacht.add(transomSteps);
  const uwGlow = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.6), uwGlowMat); uwGlow.rotation.x = -Math.PI / 2; uwGlow.position.set(0, 0.08, -10.8); yacht.add(uwGlow);

  // Foredeck luxury sunpad, cognac bolster, low teak table & tapered stainless bow pulpit with vertical stanchions
  const forePad = new THREE.Mesh(new RoundedBoxGeometry(2.15, 0.18, 2.65, 3, 0.06), leatherCream); forePad.position.set(0, 2.04, 4.9); yacht.add(forePad);
  const forePillow = new THREE.Mesh(new RoundedBoxGeometry(2.08, 0.20, 0.44, 3, 0.07), cognacTrim); forePillow.position.set(0, 2.18, 3.78); forePillow.rotation.x = 0.28; yacht.add(forePillow);
  const bowTable = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.05, 0.56, 2, 0.02), teakMat); bowTable.position.set(0, 2.28, 6.75); yacht.add(bowTable);
  for (const s of [-1, 1]) {
    const ptsR = [new THREE.Vector3(s * 0.18, 2.58, 9.35), new THREE.Vector3(s * 1.18, 2.48, 6.4), new THREE.Vector3(s * 2.16, 2.38, 2.2)];
    yacht.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsR), 24, 0.028, 8, false), chromeMat));
    for (const pt of ptsR) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.58, 8), chromeMat);
      st.position.set(pt.x, pt.y - 0.29, pt.z); yacht.add(st);
    }
  }

  // Swept architectural saloon superstructure + open, sunlit luxury interior visible right through panoramic glass
  const saloonBase = new THREE.Mesh(new RoundedBoxGeometry(3.75, 0.44, 9.0, 3, 0.14), hullPearl); saloonBase.position.set(0, 2.15, -1.6); yacht.add(saloonBase);
  const saloonRoof = new THREE.Mesh(new RoundedBoxGeometry(3.72, 0.24, 8.9, 3, 0.12), hullPearl); saloonRoof.position.set(0, 3.32, -1.7); saloonRoof.castShadow = true; yacht.add(saloonRoof);
  // Visible luxury interior: light oak floor, low helm console with glowing twin navigation MFDs, cream leather lounge sofas, walnut table, aft gallery bar & glowing LED ceiling cove
  const intFloor = new THREE.Mesh(new THREE.BoxGeometry(3.30, 0.06, 7.6), oakLightMat); intFloor.position.set(0, 2.38, -1.6); yacht.add(intFloor);
  const helmDash = new THREE.Mesh(new RoundedBoxGeometry(2.15, 0.34, 0.58, 3, 0.08), walnutMat); helmDash.position.set(0, 2.58, 1.45); yacht.add(helmDash);
  for (const sx of [-0.42, 0.42]) {
    const mfd = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.05), navScreenMat); mfd.position.set(sx, 2.74, 1.40); mfd.rotation.x = -0.35; yacht.add(mfd);
  }
  const intHelmSeat = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.50, 0.52, 3, 0.09), cognacTrim); intHelmSeat.position.set(0, 2.66, 0.65); yacht.add(intHelmSeat);
  const intSofaL = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.44, 4.1, 3, 0.09), leatherCream); intSofaL.position.set(-1.18, 2.60, -2.0); yacht.add(intSofaL);
  const intSofaR = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.44, 3.6, 3, 0.09), leatherCream); intSofaR.position.set(1.18, 2.60, -1.8); yacht.add(intSofaR);
  const intTable = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.32, 1.65, 2, 0.04), walnutMat); intTable.position.set(0, 2.55, -2.0); yacht.add(intTable);
  const intAftBar = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.52, 0.42, 2, 0.05), oakLightMat); intAftBar.position.set(0, 2.66, -4.4); yacht.add(intAftBar);
  const intCove = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.05, 6.4), warmCoveMat); intCove.position.set(0, 3.19, -1.6); yacht.add(intCove);
  // Slender carbon architectural mullions framing the panoramic saloon
  for (const sx of [-1.72, 1.72]) {
    for (const mz of [2.1, -0.4, -3.0, -5.2]) {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.94, 0.14), carbonMat);
      mul.position.set(sx, 2.78, mz); if (mz === 2.1) mul.rotation.x = 0.32; yacht.add(mul);
    }
  }
  // Crystal-smoke panoramic glazing wrapping the saloon
  const saloonGlass = new THREE.Mesh(new RoundedBoxGeometry(3.66, 0.94, 7.5, 2, 0.08), glassTinted); saloonGlass.position.set(0, 2.78, -1.4); yacht.add(saloonGlass);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.96, 0.06), glassTinted); windshield.position.set(0, 2.80, 2.38); windshield.rotation.x = -0.54; yacht.add(windshield);
  // Aft cockpit teak dining lounge + glass transom balustrade
  const aftSofa = new THREE.Mesh(new RoundedBoxGeometry(2.90, 0.48, 0.72, 3, 0.08), leatherCream); aftSofa.position.set(0, 2.22, -7.45); yacht.add(aftSofa);
  const aftTable = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.07, 0.76, 2, 0.02), teakMat); aftTable.position.set(0, 2.44, -6.5); yacht.add(aftTable);

  // Swept flybridge deck, twin helm chairs, lounge sofa, carbon-trimmed hardtop, twin radar domes & navigation mast
  const flyDeck = new THREE.Mesh(new RoundedBoxGeometry(3.05, 0.34, 6.0, 3, 0.12), hullPearl); flyDeck.position.set(0, 3.52, -2.0); yacht.add(flyDeck);
  const flySofa = new THREE.Mesh(new RoundedBoxGeometry(2.35, 0.40, 2.1, 3, 0.08), leatherCream); flySofa.position.set(0, 3.82, -3.5); yacht.add(flySofa);
  for (const hx of [-0.52, 0.52]) {
    const hChair = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.56, 0.48, 3, 0.08), cognacTrim); hChair.position.set(hx, 3.92, -0.75); yacht.add(hChair);
  }
  const flyGlass = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.46, 0.92), glassTinted); flyGlass.position.set(0, 3.84, 0.65); flyGlass.rotation.x = 0.56; yacht.add(flyGlass);
  const hardtop = new THREE.Mesh(new RoundedBoxGeometry(3.15, 0.16, 5.2, 3, 0.07), hullPearl); hardtop.position.set(0, 4.86, -2.2); yacht.add(hardtop);
  const hardtopTrim = new THREE.Mesh(new RoundedBoxGeometry(2.88, 0.06, 4.6, 2, 0.03), carbonMat); hardtopTrim.position.set(0, 4.96, -2.2); yacht.add(hardtopTrim);
  const flyCove = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 3.6), warmCoveMat); flyCove.position.set(0, 4.76, -2.2); yacht.add(flyCove);
  for (const sx of [-1.34, 1.34]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.32, 0.42), carbonMat); pillar.position.set(sx, 4.20, -3.6); pillar.rotation.x = -0.35; yacht.add(pillar);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.32, 10), chromeMat); mast.position.set(0, 5.52, -2.6); mast.rotation.x = -0.25; yacht.add(mast);
  for (const dx of [-0.46, 0.46]) {
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.24, 16), hullPearl); dome.position.set(dx, 5.10, -2.0); yacht.add(dome);
  }

  // Subtle animated foam V-wake behind transom
  const wakeMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  wakeMat.colorNode = vec3(0.92, 0.96, 0.98);
  wakeMat.opacityNode = Fn(() => {
    const st = uv();
    const centerD = st.x.sub(0.5).abs().mul(2.0);
    const vEdge = smoothstep(0.0, 0.85, st.y);
    const ripple = mx_noise_float(vec3(st.x.mul(10.0), st.y.mul(8.0).add(time.mul(2.4)), float(1.0))).mul(0.5).add(0.5);
    return float(1.0).sub(smoothstep(0.05, 0.55, centerD.sub(st.y.mul(0.42)).abs())).mul(float(1.0).sub(vEdge)).mul(ripple).mul(0.38);
  })();
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 19.0), wakeMat);
  wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.05, -18.5); root.add(wake);

  return {
    root, materials: { hullPearl, hullNavy, champagneAccent, carbonMat, teakMat, glassTinted },
    setDusk: (duskAmt) => {
      warmCoveMat.emissiveIntensity = 1.2 + duskAmt * 2.6;
      portlightMat.emissiveIntensity = 0.8 + duskAmt * 2.4;
      uwGlowMat.opacity = duskAmt * 0.52;
    },
    update: (t) => {
      yacht.position.y = Math.sin(t * 1.15) * 0.14;
      yacht.rotation.z = Math.sin(t * 0.92 + 0.8) * 0.028;
      yacht.rotation.x = Math.cos(t * 1.05) * 0.018;
    }
  };
}

// === SOFT VOLUMETRIC GOLDEN-HOUR LIGHT SHAFTS (ZERO flat square motes!) ===
function buildGoldenLightShafts(scene) {
  const shaftMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  shaftMat.colorNode = vec3(1.0, 0.88, 0.68);
  shaftMat.opacityNode = Fn(() => {
    const st = uv();
    const across = sin(st.x.mul(Math.PI));
    const along = smoothstep(0.0, 0.25, st.y).mul(float(1.0).sub(smoothstep(0.45, 1.0, st.y)));
    const shimmer = mx_noise_float(vec3(st.x.mul(3.5), st.y.mul(1.8), time.mul(0.18))).mul(0.35).add(0.65);
    return pow(across, 2.2).mul(along).mul(shimmer).mul(0.055);
  })();
  for (const [sx, sy, sz, w, h, ry] of [[6.4, 4.4, 2.2, 3.6, 11.5, 0.38], [2.4, 4.6, 1.8, 3.2, 11.0, 0.42], [-5.2, 4.6, 1.5, 3.8, 11.5, 0.35]]) {
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shaftMat);
    sm.position.set(sx, sy, sz); sm.rotation.set(0.36, ry, 0.44); scene.add(sm);
  }
}

// === MANGAWHAI OFFSHORE SEA STACK + BREACHING NZ BOTTLENOSE DOLPHIN ===
function buildMangawhaiStackAndDolphin(scene, rockTex, rockNorm) {
  // Pale striated offshore volcanic sea stack topped with dark olive coastal canopy
  const stack = new THREE.Group(); stack.position.set(-48, -5.2, -28); if (!EMBED) scene.add(stack); // reads as a floating rock from the journey's build vantage
  const cliffGeo = new THREE.IcosahedronGeometry(1, 3), cp = cliffGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const strata = 1 + 0.14 * Math.sin(x * 8.5 + z * 6.2) + 0.08 * Math.cos(y * 12.0);
    cp.setXYZ(i, x * 5.8 * strata, y * 4.4 * (y < 0 ? 0.6 : 1.0), z * 4.6 * strata);
  }
  cliffGeo.computeVertexNormals();
  const cliffMat = new THREE.MeshStandardMaterial({ map: rockTex, normalMap: rockNorm, color: 0xb2aea4, roughness: 0.92 });
  const cliff = new THREE.Mesh(cliffGeo, cliffMat); cliff.position.y = 2.0; stack.add(cliff);
  const capGeo = new THREE.IcosahedronGeometry(4.4, 2); capGeo.scale(1.18, 0.52, 0.96);
  const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0x263822, roughness: 0.96 }));
  cap.position.y = 5.4; stack.add(cap);

  // Sculpted breaching NZ Bottlenose Dolphin arcing through the cobalt swell near the yacht
  const dolGroup = new THREE.Group(); scene.add(dolGroup);
  const bodyPts = [[0, -1.05], [0.05, -0.82], [0.14, -0.45], [0.22, 0.05], [0.20, 0.48], [0.13, 0.80], [0.06, 0.98], [0.0, 1.12]].map(([r, y]) => new THREE.Vector2(r, y));
  const bodyGeo = new THREE.LatheGeometry(bodyPts, 16); bodyGeo.rotateX(Math.PI / 2);
  const dolMat = new THREE.MeshPhysicalMaterial({ color: 0x4c5f70, roughness: 0.16, metalness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.08 });
  const dolMesh = new THREE.Mesh(bodyGeo, dolMat); dolGroup.add(dolMesh);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), dolMat); fin.position.set(0, 0.24, -0.05); fin.rotation.x = -0.45; fin.scale.set(0.35, 1, 1.2); dolGroup.add(fin);
  const fluke = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.22), dolMat); fluke.position.set(0, 0, -1.02); dolGroup.add(fluke);

  const splashMat = new THREE.MeshBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.52, depthWrite: false, side: THREE.DoubleSide });
  const splash = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.95, 24), splashMat); splash.rotation.x = -Math.PI / 2; scene.add(splash);

  return (t) => {
    const cycle = (t * 0.22) % 1.0;
    const arc = Math.sin(cycle * Math.PI);
    const active = cycle < 0.42;
    const u = active ? cycle / 0.42 : 0;
    const jumpY = active ? Math.sin(u * Math.PI) * 1.35 - 0.55 : -1.8;
    const px = -19.2 + (u - 0.5) * 4.8;
    const pz = 11.4 - (u - 0.5) * 2.6;
    dolGroup.visible = active;
    dolGroup.position.set(px, -4.95 + jumpY, pz);
    dolGroup.rotation.set((0.5 - u) * 1.15, 2.08, 0);
    splash.visible = active && (u < 0.22 || u > 0.78);
    splash.position.set(px, -4.92, pz);
    splash.scale.setScalar(0.75 + Math.sin(u * Math.PI * 4) * 0.35);
    splashMat.opacity = active ? (1.0 - Math.abs(arc)) * 0.45 : 0;
  };
}

// === ORIGINAL AOTEAROA SCULPTURAL OAK & LINEN LOUNGE CHAIR (modelled cleanly in code, replaces external GLB) ===
function buildOriginalLoungeChair(timberMat, linenMat, weltMat, brassMat, hit) {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true; m.userData.showcase = hit; g.add(m); return m;
  };
  // Sculpted solid-oak side frames with splayed legs & boomerang armrests
  for (const s of [-1, 1]) {
    const sx = s * 0.34;
    add(new THREE.CylinderGeometry(0.024, 0.017, 0.56, 12), timberMat, sx, 0.28, 0.24, -0.10, 0, s * 0.04);
    add(new THREE.CylinderGeometry(0.024, 0.017, 0.52, 12), timberMat, sx, 0.25, -0.28, 0.24, 0, s * 0.04);
    add(new RoundedBoxGeometry(0.042, 0.036, 0.62, 3, 0.010), timberMat, sx, 0.31, -0.02, 0.14);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.55, 0.28), new THREE.Vector3(sx, 0.56, 0.06),
      new THREE.Vector3(sx, 0.52, -0.18), new THREE.Vector3(sx, 0.44, -0.34)
    ]);
    add(new THREE.TubeGeometry(armCurve, 18, 0.022, 10, false), timberMat, 0, 0, 0);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), brassMat, sx, 0.32, 0.23, 0, 0, Math.PI / 2);
  }
  // Cross-rails and raked timber backrest slats
  add(new RoundedBoxGeometry(0.66, 0.042, 0.045, 2, 0.008), timberMat, 0, 0.34, 0.23);
  add(new RoundedBoxGeometry(0.66, 0.042, 0.045, 2, 0.008), timberMat, 0, 0.26, -0.27);
  for (let i = -2; i <= 2; i++) {
    add(new RoundedBoxGeometry(0.055, 0.48, 0.016, 2, 0.005), timberMat, i * 0.125, 0.54, -0.29, -0.28);
  }
  // Tailored natural linen seat & raked back cushions
  const seatPad = makeTailoredCushion(0.62, 0.60, 0.135, 31);
  const cMat = linenMat.clone(); cMat.color.setHex(0xe5d8c4);
  add(seatPad.geo, cMat, 0, 0.37, 0.02, -Math.PI / 2 + 0.14, 0, 0);
  add(seatPad.welt, weltMat, 0, 0.37, 0.02, -Math.PI / 2 + 0.14, 0, 0);
  const backPad = makeTailoredCushion(0.60, 0.44, 0.13, 47);
  add(backPad.geo, cMat, 0, 0.60, -0.21, -0.28, 0, 0);
  add(backPad.welt, weltMat, 0, 0.60, -0.21, -0.28, 0, 0);
  return g;
}

// === VOLUMETRIC TSL PROCEDURAL FUR ON FRANKLIN (normal-extruded strands + comb droop + silky sheen) ===
function applyFranklinVolumetricFur(dogRoot, sunVec, shells = 10) {
  const furLen = 0.024;
  const meshes = [];
  dogRoot.traverse((n) => { if (n.isMesh && n.geometry) meshes.push(n); });
  for (const baseMesh of meshes) {
    const baseCol = baseMesh.material?.color ? baseMesh.material.color.clone() : new THREE.Color(0x2a1d17);
    const baseMap = baseMesh.material?.map || null;
    for (let s = 1; s <= shells; s++) {
      const h = s / shells;
      const fMat = new THREE.MeshStandardNodeMaterial({
        map: baseMap,
        roughness: 0.72 - h * 0.22,
        metalness: 0.04,
        alphaTest: 0.24,
        side: THREE.DoubleSide
      });
      const hF = float(h);
      const comb = vec3(float(0), hF.mul(hF).mul(-0.0085), float(0));
      const rustle = sin(time.mul(2.4).add(positionLocal.x.mul(18.0))).mul(0.0008).mul(hF);
      fMat.positionNode = positionLocal.add(normalLocal.mul(hF.mul(furLen))).add(comb).add(vec3(rustle, float(0), float(0)));
      fMat.colorNode = Fn(() => {
        const p = positionLocal.mul(95.0);
        const strand = mx_noise_float(p).mul(0.5).add(0.5);
        const ao = mix(float(0.32), float(1.06), pow(hF, 0.65));
        const src = baseMap ? texture(baseMap, uv()).rgb : vec3(baseCol.r, baseCol.g, baseCol.b);
        return src.mul(ao).mul(strand.mul(0.28).add(0.86));
      })();
      fMat.opacityNode = Fn(() => {
        const p1 = positionLocal.mul(110.0);
        const p2 = positionLocal.mul(240.0).add(vec3(3.1, 7.4, 2.2));
        const n = mx_noise_float(p1).mul(0.62).add(mx_noise_float(p2).mul(0.38)).mul(0.5).add(0.5);
        const taper = float(1.0).sub(hF.mul(0.76));
        return smoothstep(hF.mul(0.58), hF.mul(0.58).add(0.28), n.mul(taper).add(0.18));
      })();
      fMat.emissiveNode = Fn(() => {
        const V = normalize(cameraPosition.sub(positionWorld));
        const rim = pow(float(1.0).sub(max(dot(normalWorld, V), 0.0)), 3.2);
        const back = pow(clamp(dot(V, sunVec.negate()), 0.0, 1.0), 3.0);
        return vec3(0.46, 0.30, 0.18).mul(rim.mul(0.26).add(back.mul(0.16))).mul(hF);
      })();
      const shellMesh = new THREE.Mesh(baseMesh.geometry, fMat);
      shellMesh.position.copy(baseMesh.position);
      shellMesh.rotation.copy(baseMesh.rotation);
      shellMesh.scale.copy(baseMesh.scale);
      shellMesh.userData.showcase = baseMesh.userData.showcase;
      if (baseMesh.parent) baseMesh.parent.add(shellMesh);
    }
  }
}

export async function boot(HOST) {
  initTools();
  const isMobile = HOST.isMobile;
  if (HOST.garden) PATH_Z = HOST.garden.pathZ;
  const canvas = HOST.eventTarget;   // detached: the scene's hover and click picking stays off on the homepage
  const QS = new URLSearchParams(location.search);
  const renderer = HOST.renderer;

  const scene = HOST.root;
  const isPortrait = () => window.innerWidth / window.innerHeight < 0.85;
  const camera = HOST.camera;

  // Reactive lighting mood uniforms (Morning / Golden Hour / Dusk — smoothly interpolated in the render loop with zero shader recompiles!)
  const MOODS = {
    morning: {
      sun: new THREE.Vector3(0.46, 0.58, 0.67).normalize(), sunCol: new THREE.Color(0xfff4e0), sunInt: 3.15,
      hemiSky: new THREE.Color(0xaed4ff), hemiGnd: new THREE.Color(0x645b48), hemiInt: 0.92,
      rimCol: new THREE.Color(0xdceeff), rimInt: 0.65, fog: new THREE.Color(0xd6e2ec), exp: 1.06,
      skyH: new THREE.Color(0.96, 0.93, 0.88), skyM: new THREE.Color(0.32, 0.62, 0.94), skyZ: new THREE.Color(0.12, 0.38, 0.78),
      haze: new THREE.Color(0.86, 0.90, 0.94), cldW: new THREE.Color(1.0, 0.98, 0.95), cldS: new THREE.Color(0.54, 0.60, 0.68),
      dusk: 0.0
    },
    golden: {
      sun: (EMBED ? new THREE.Vector3(0.76, 0.34, -0.55) : new THREE.Vector3(0.58, 0.34, -0.74)).normalize(), sunCol: new THREE.Color(EMBED ? 0xffcf96 : 0xffdfb0), sunInt: EMBED ? 3.45 : 2.95,
      hemiSky: new THREE.Color(EMBED ? 0x99bfe8 : 0xb8cfe6), hemiGnd: new THREE.Color(EMBED ? 0x5c4732 : 0x5c4f3e), hemiInt: EMBED ? 0.78 : 0.88,
      rimCol: new THREE.Color(EMBED ? 0xffe4c2 : 0xffd29e), rimInt: EMBED ? 0.78 : 0.72, fog: new THREE.Color(EMBED ? 0xdecbb5 : 0xdccfc0), exp: 1.02,
      skyH: new THREE.Color(1.0, 0.84, 0.62), skyM: new THREE.Color(0.34, 0.58, 0.88), skyZ: new THREE.Color(0.11, 0.33, 0.70),
      haze: new THREE.Color(0.92, 0.85, 0.76), cldW: new THREE.Color(1.0, 0.93, 0.82), cldS: new THREE.Color(0.42, 0.42, 0.52),
      dusk: 0.0
    },
    dusk: {
      sun: new THREE.Vector3(0.84, 0.09, -0.53).normalize(), sunCol: new THREE.Color(0xff9b4a), sunInt: 1.25,
      hemiSky: new THREE.Color(0x2e4e72), hemiGnd: new THREE.Color(0x1a1c22), hemiInt: 0.46,
      rimCol: new THREE.Color(0x5c7ea0), rimInt: 0.38, fog: new THREE.Color(0x101c28), exp: 1.06,
      skyH: new THREE.Color(0.95, 0.56, 0.22), skyM: new THREE.Color(0.07, 0.16, 0.28), skyZ: new THREE.Color(0.015, 0.035, 0.095),
      haze: new THREE.Color(0.38, 0.32, 0.26), cldW: new THREE.Color(1.0, 0.72, 0.38), cldS: new THREE.Color(0.08, 0.12, 0.18),
      dusk: 1.0
    }
  };
  if (HOST.onMoods) HOST.onMoods(MOODS);
  const initMoodParam = null;
  let targetMood = (initMoodParam && MOODS[initMoodParam]) ? initMoodParam : 'golden';
  const initM = MOODS[targetMood];
  const curMood = {
    sun: initM.sun.clone(), sunCol: initM.sunCol.clone(), sunInt: initM.sunInt,
    hemiSky: initM.hemiSky.clone(), hemiGnd: initM.hemiGnd.clone(), hemiInt: initM.hemiInt,
    rimCol: initM.rimCol.clone(), rimInt: initM.rimInt, fog: initM.fog.clone(), exp: initM.exp,
    skyH: initM.skyH.clone(), skyM: initM.skyM.clone(), skyZ: initM.skyZ.clone(),
    haze: initM.haze.clone(), cldW: initM.cldW.clone(), cldS: initM.cldS.clone(), dusk: initM.dusk
  };
  const sunDir = curMood.sun.clone();
  const sunVec = uniform(curMood.sun.clone());
  const skyHorizU = uniform(curMood.skyH.clone()), skyMidU = uniform(curMood.skyM.clone()), skyZenithU = uniform(curMood.skyZ.clone());
  const hazeColU = uniform(curMood.haze.clone()), cloudWarmU = uniform(curMood.cldW.clone()), cloudShadowU = uniform(curMood.cldS.clone());
  const duskU = uniform(curMood.dusk);

  const sunLight = new THREE.DirectionalLight(curMood.sunCol.getHex(), curMood.sunInt);
  sunLight.position.copy(curMood.sun).multiplyScalar(36);
  sunLight.castShadow = !isMobile; sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -18; sunLight.shadow.camera.right = 18; sunLight.shadow.camera.top = 18; sunLight.shadow.camera.bottom = -18;
  sunLight.shadow.camera.near = 2; sunLight.shadow.camera.far = 75;
  sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  const hemiLight = new THREE.HemisphereLight(curMood.hemiSky.getHex(), curMood.hemiGnd.getHex(), curMood.hemiInt);
  scene.add(hemiLight);
  const rimLight = new THREE.DirectionalLight(curMood.rimCol.getHex(), curMood.rimInt);
  rimLight.position.set(-12, 8, 14); scene.add(rimLight);

  await HOST.yield("// === VOLUMETRIC MOVING CLOUDS SKY DOME (reacti");
  // === VOLUMETRIC MOVING CLOUDS SKY DOME (reactive to Morning / Golden Hour / Dusk) ===
  const skyMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  skyMat.colorNode = Fn(() => {
    const sd = normalize(positionLocal), sh = clamp(sd.y, 0.0, 1.0);
    let skyCol = mix(skyHorizU, skyMidU, pow(sh, 0.28));
    skyCol = mix(skyCol, skyZenithU, pow(sh, 0.55));
    skyCol = mix(vec3(0.22, 0.28, 0.36), skyCol, smoothstep(float(-0.10), float(0.03), sd.y));
    const sdot = max(dot(sd, sunVec), 0.0);
    skyCol = skyCol.add(vec3(1.0, 0.68, 0.38).mul(pow(sdot, 7.0)).mul(0.46))
      .add(vec3(1.0, 0.92, 0.78).mul(pow(sdot, 72.0)).mul(0.82))
      .add(vec3(1.0, 0.98, 0.92).mul(smoothstep(0.9985, 0.9994, sdot)).mul(2.8));

    const cPlane = sd.xz.div(max(sd.y, float(0.08))).mul(0.52);
    const drift = vec2(time.mul(0.016), time.mul(0.007));
    const n1 = mx_noise_float(vec3(cPlane.x.add(drift.x), cPlane.y.add(drift.y), float(0.4)));
    const n2 = mx_noise_float(vec3(cPlane.x.mul(2.3).add(drift.x.mul(1.6)).add(4.1), cPlane.y.mul(2.3).sub(drift.y), float(1.9)));
    const n3 = mx_noise_float(vec3(cPlane.x.mul(5.1).add(drift.x.mul(2.2)), cPlane.y.mul(5.1).add(7.3), float(3.2)));
    const fbm = n1.mul(0.56).add(n2.mul(0.29)).add(n3.mul(0.15));
    const horizonFade = smoothstep(0.02, 0.22, sd.y).mul(float(1.0).sub(smoothstep(0.75, 0.98, sd.y)).mul(0.35).add(0.65));
    const cirrus = smoothstep(0.25, 0.7, mx_noise_float(vec3(cPlane.x.mul(0.6).add(drift.x.mul(3.0)), cPlane.y.mul(3.2), float(5.5)))).mul(0.35);
    const cumulus = smoothstep(0.30, 0.72, fbm.add(n3.mul(0.12)));
    const cloudDens = max(cumulus, cirrus).mul(horizonFade);
    const litRim = pow(sdot, 4.0).mul(0.65).add(0.35);
    const cloudCol = mix(cloudShadowU, cloudWarmU, smoothstep(-0.15, 0.45, n2.add(litRim.mul(0.45))));
    const withClouds = mix(skyCol, cloudCol, clamp(cloudDens.mul(0.8), 0.0, 0.82));
    const haze = float(1.0).sub(smoothstep(0.0, 0.07, sd.y.abs())).mul(0.48);
    return mix(withClouds, hazeColU, haze);
  })();
  skyMat.fog = false;
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(340, 48, 32), skyMat));

  await HOST.yield("// === DISTANT NATIVE BUSH RIDGES: layered canop");
  // === DISTANT HAURAKI GULF COASTAL HEADLANDS: low irregular silhouettes with maritime aerial perspective ===
  {
    const hazeTop = hazeColU.mul(vec3(0.76, 0.84, 0.92));
    const hash1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const vnoise1 = (x, s) => {
      const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
      return hash1(i + s * 57.3) * (1 - u) + hash1(i + 1 + s * 57.3) * u;
    };
    const fbmRidge = (x, s) => {
      let v = 0, amp = 0.52, freq = 1.0;
      for (let o = 0; o < 5; o++) {
        const n = vnoise1(x * freq, s + o * 13.7);
        v += (o < 2 ? n : 1.0 - Math.abs(n * 2.0 - 1.0) * 0.72) * amp;
        freq *= 2.13; amp *= 0.48;
      }
      return v;
    };
    const ridgeLayers = [
      { r: 168, h: 5.8, base: -5.1, haze: 0.46, seed: 2.3, scale: 5.4, islands: [[0.14, 0.16, 0.72], [0.48, 0.22, 0.88], [0.84, 0.18, 0.78]] },
      { r: 224, h: 9.6, base: -5.2, haze: 0.64, seed: 8.9, scale: 4.2, islands: [[0.24, 0.24, 0.85], [0.68, 0.26, 0.96]] },
      { r: 282, h: 13.2, base: -5.3, haze: 0.78, seed: 15.1, scale: 3.6, islands: [[0.34, 0.30, 0.80], [0.78, 0.28, 0.70]] }
    ];
    for (const L of ridgeLayers) {
      const seg = 320, a0 = -Math.PI * 0.96, a1 = Math.PI * 0.16;
      const pos = [], uvs = [], idx = [];
      for (let i = 0; i <= seg; i++) {
        const f = i / seg, a = a0 + (a1 - a0) * f;
        // Broad coastal island masses separated by natural harbour channels (no periodic sine humps)
        let env = 0.12;
        for (const [cx, cw, ch] of L.islands) {
          const d = (f - cx) / cw;
          env = Math.max(env, ch * Math.exp(-d * d * 1.45));
        }
        const detail = fbmRidge(f * L.scale + L.seed, L.seed);
        const micro = (vnoise1(f * 58.0, L.seed + 4.1) - 0.5) * 0.08;
        const elev = Math.max(0.02, env * (0.42 + detail * 0.78) + micro * env);
        const top = L.base + L.h * elev;
        const x = Math.cos(a) * L.r, z = Math.sin(a) * L.r;
        pos.push(x, L.base - 4.5, z, x, top, z);
        uvs.push(f, 0, f, 1);
        if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
      m.fog = false;
      m.colorNode = Fn(() => {
        const g2 = uv();
        const crowns = mx_noise_float(vec3(positionWorld.x.mul(0.24), positionWorld.y.mul(0.65), positionWorld.z.mul(0.24))).mul(0.5).add(0.5);
        const fine = mx_noise_float(positionWorld.mul(1.25)).mul(0.5).add(0.5);
        const forest = mix(vec3(0.048, 0.078, 0.060), vec3(0.115, 0.162, 0.112), crowns.mul(0.68).add(fine.mul(0.32)));
        const slopeShade = smoothstep(0.05, 0.95, g2.y).mul(0.38).add(0.68);
        const lit = forest.mul(slopeShade).mul(HOST.rig.u.day.mul(0.84).add(0.16));
        const baseMist = float(1.0).sub(smoothstep(0.0, 0.42, g2.y)).mul(0.22);
        const hz = float(L.haze).add(baseMist);
        return mix(lit, hazeTop, clamp(hz, 0.0, 0.90));
      })();
      const mesh = new THREE.Mesh(g, m);
      mesh.renderOrder = -1;
      scene.add(mesh);
    }
  }

  // Skip 1.37 MB HDRI on mobile; lazy-load on desktop after first paint so arrival is instant
  HOST.envReady = isMobile ? Promise.resolve() : new Promise((done) => {
    {
      new HDRLoader().loadAsync(ASSET_BASE + 'kloofendal_38d_partly_cloudy_puresky.hdr').then((hdr) => {
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        HOST.scene.environment = hdr;
        HOST.scene.environmentIntensity = 0.94;
        if (HOST.scene.environmentRotation) HOST.scene.environmentRotation.y = 0.52;
      }).catch(() => {}).then(done);
    }
  });

  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const loadTex = (name, rx = 1, ry = 1, srgb = true) => {
    const t = texLoader.load(ASSET_BASE + name); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };

  await HOST.yield("// === SHARP WIND-SCULPTED MANGAWHAI SAND DUNES ");
  // === SHARP WIND-SCULPTED MANGAWHAI SAND DUNES + PALE STRIATED HEADLAND TERRAIN ===
  const groundHeight = (x, z) => (HOST.ground ? HOST.ground(x, z, groundHeight0(x, z)) : groundHeight0(x, z));
  const groundHeight0 = (x, z) => {
    if (x > -7.2 && x < 3.9 && z > 1.8 && z < 7.6) return -3.2; // Pool basin
    if (x > -7.5 && x < 6.5 && z > -7.2 && z < 2.2) return -0.35; // House pad
    let y = -0.35;
    // Crisp Akella-style asymmetric wind-sculpted coastal sand dune crests (z > 7.8)
    if (z > 7.8 && EMBED) {
      // garden in bloom: soft lawn swales instead of dunes
      const gz = Math.min(1, (z - 7.8) / 5.2);
      y += gz * (Math.sin(x * 0.35 + z * 0.21) * 0.12 + Math.cos(z * 0.27 - x * 0.12) * 0.1);
      y -= Math.max(0, (z - 27.0) * 0.42);
    } else if (z > 7.8) {
      const duneZone = Math.min(1, (z - 7.8) / 5.2);
      const ph1 = x * 0.16 + z * 0.28 + Math.sin(x * 0.09) * 1.4;
      const crest1 = Math.pow(1.0 - Math.abs(Math.sin(ph1)), 1.55) * 1.85;
      const ph2 = x * 0.11 - z * 0.19 + Math.cos(z * 0.12) * 1.1;
      const crest2 = Math.pow(1.0 - Math.abs(Math.sin(ph2)), 1.45) * 1.05;
      y += duneZone * (crest1 + crest2 - 0.85);
      y -= Math.max(0, (z - 27.0) * 0.42);
    }
    if (x < -12.5) y -= Math.min(5.2, (-12.5 - x) * 0.48);
    if (x > 16.5) y -= Math.max(0, (x - 16.5) * 0.32);
    if (z < -11.5) y -= Math.max(0, (-11.5 - z) * 0.38);
    return y;
  };

  const hGeo = new THREE.PlaneGeometry(84, 72, 112, HOST.headRows || 96); hGeo.rotateX(-Math.PI / 2);
  const hp = hGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const gx = hp.getX(i), gz = hp.getZ(i) + 6.0;
    hp.setXYZ(i, gx, HOST.headY ? HOST.headY(gx, gz, groundHeight(gx, gz)) : groundHeight(gx, gz), gz);
  }
  hGeo.computeVertexNormals();

  // TSL terrain: golden sunlit Mangawhai dunes with wind ripples + pale striated coastal cliff face + olive headland turf
  const rockTex = loadTex('rock_face_03.webp', 12, 12, true);
  const rockNorm = loadTex('rock_face_03-normal.webp', 12, 12, false);
  const terrainMat = new THREE.MeshStandardNodeMaterial({ normalMap: rockNorm, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.92 });
  terrainMat.colorNode = Fn(() => {
    const wp = positionWorld, nW = normalWorld;
    const baseRock = texture(rockTex, wp.xz.mul(0.18)).rgb;
    const turf = baseRock.mul(vec3(0.36, 0.45, 0.28));
    const strata = sin(wp.x.mul(2.4).add(wp.z.mul(1.8)).add(mx_noise_float(wp.xz.mul(0.8)).mul(2.0))).mul(0.08);
    const paleCliff = baseRock.mul(vec3(0.86, 0.85, 0.80)).add(strata);
    const cliffMask = smoothstep(float(0.88), float(0.64), nW.y);
    const ripple = sin(wp.x.mul(4.2).add(wp.z.mul(7.2)).add(mx_noise_float(wp.xz.mul(0.55)).mul(2.4))).mul(0.042);
    const grain = mx_noise_float(wp.xz.mul(5.2)).mul(0.04);
    const sunFace = clamp(dot(nW, sunVec).mul(0.55).add(0.55), 0.0, 1.0);
    const duneSand = mix(vec3(0.54, 0.50, 0.48), vec3(0.86, 0.76, 0.58), sunFace).add(vec3(ripple, ripple.mul(0.88), ripple.mul(0.68))).add(grain);
    const sandBlend = smoothstep(float(7.2), float(11.8), wp.z.add(mx_noise_float(wp.xz.mul(0.22)).mul(2.0)));
    const lawn = mix(vec3(0.055, 0.125, 0.032), vec3(0.145, 0.255, 0.068), sunFace)
      .mul(mx_noise_float(wp.xz.mul(1.2)).mul(0.14).add(0.93))
      .mul(mx_noise_float(wp.xz.mul(14.0)).mul(0.09).add(0.96));
    let landCol = mix(mix(turf, paleCliff, cliffMask), EMBED ? lawn : duneSand, sandBlend);
    if (EMBED) {
      // the house site: rich coastal turf with subtle mown stripes on the pad and dark organic mulch under flanking beds
      const inX = smoothstep(float(-8.1), float(-7.6), wp.x).mul(float(1.0).sub(smoothstep(float(6.6), float(7.1), wp.x)));
      const inZ = smoothstep(float(-7.8), float(-7.3), wp.z).mul(float(1.0).sub(smoothstep(float(8.0), float(8.5), wp.z)));
      const speck = mx_noise_float(wp.xz.mul(36.0)).mul(0.08).add(mx_noise_float(wp.xz.mul(6.5)).mul(0.05));
      const padLawn = mix(vec3(0.085, 0.185, 0.052), vec3(0.175, 0.305, 0.085), sunFace).mul(sin(wp.x.mul(1.8)).mul(0.045).add(0.975)).add(speck.mul(0.22));
      const siteLawn = mix(vec3(0.068, 0.155, 0.042), vec3(0.155, 0.275, 0.075), sunFace).mul(mx_noise_float(wp.xz.mul(8.0)).mul(0.10).add(0.95));
      landCol = mix(mix(landCol, siteLawn, smoothstep(float(9.5), float(7.5), wp.z).mul(float(1.0).sub(cliffMask))), padLawn, inX.mul(inZ));
      // dark rich soil/mulch grounding beneath the planting beds away from the curved central lawn path
      const pathX = float(0.35).add(sin(wp.z.mul(0.16)).mul(0.72));
      const inBedZone = smoothstep(float(1.3), float(2.5), wp.x.sub(pathX).abs()).mul(smoothstep(float(7.6), float(9.2), wp.z));
      const mulch = vec3(0.065, 0.052, 0.036).mul(mx_noise_float(wp.xz.mul(11.0)).mul(0.22).add(0.88));
      landCol = mix(landCol, mulch, inBedZone.mul(0.55));
    }
    const wetEdge = smoothstep(float(-4.8), float(-2.8), wp.y);
    if (HOST.groundColor) return HOST.groundColor(mix(vec3(0.36, 0.39, 0.36), landCol, wetEdge), wp, nW);
    return mix(vec3(0.36, 0.39, 0.36), landCol, wetEdge);
  })();
  const headland = new THREE.Mesh(hGeo, terrainMat);
  headland.receiveShadow = true;
  headland.userData.showcase = { label: 'Mangawhai Spit & Coastal Dunes', path: '/nz-planting-studio/mangawhai-spit-dunes.html' };
  scene.add(headland);

  // Pale striated Mangawhai coastal rock outcrops
  const outcropMat = new THREE.MeshStandardMaterial({ map: loadTex('rock_face_03.webp', 2, 2, true), normalMap: loadTex('rock_face_03-normal.webp', 2, 2, false), normalScale: new THREE.Vector2(1.15, 1.15), color: 0xa6a298, roughness: 0.90 });
  const rockGeo = new THREE.IcosahedronGeometry(1, 2), rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) { const vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i), n = 1 + 0.16 * Math.sin(vx * 3.1 + vy * 2.4) * Math.cos(vz * 2.9 - vx * 1.7); rPos.setXYZ(i, vx * n, vy * n, vz * n); }
  rockGeo.computeVertexNormals();
  if (!HOST.garden) for (const [rx, rz, sx, sy, sz, rot] of [[7.2, 4.9, 1.35, 0.52, 1.15, 0.4], [8.1, 3.6, 0.90, 0.38, 0.80, 1.7], [-9.8, 2.5, 1.45, 0.56, 1.20, 0.9], [-8.2, 5.4, 0.98, 0.40, 0.88, 2.1]]) {
    const rm = new THREE.Mesh(rockGeo, outcropMat); rm.position.set(rx, groundHeight(rx, rz) - 0.12, rz); rm.scale.set(sx, sy, sz); rm.rotation.y = rot; rm.castShadow = rm.receiveShadow = true; scene.add(rm);
  }

  // Real Hauraki Gulf Distant Landforms (pulled back across the bay in EMBED so sparkling sea & lush coastal bush frame the pavilion)
  const addGeoUV = (g, ox = 0, oz = 0) => {
    const a = g.attributes.position, uvBuf = new Float32Array(a.count * 2);
    for (let i = 0; i < a.count; i++) { uvBuf[2 * i] = ((a.getX(i) + ox) * 17 + 9800) / 27700; uvBuf[2 * i + 1] = 1 - ((a.getZ(i) + oz) * 17 + 11500) / 22100; }
    g.setAttribute('uv', new THREE.BufferAttribute(uvBuf, 2));
  };
  const landcoverTex = texLoader.load(ASSET_BASE + 'gulf-landcover.webp'); landcoverTex.colorSpace = THREE.SRGBColorSpace;
  gltfLoader.loadAsync(ASSET_BASE + 'gulf-terrain.glb').then((terrain) => {
    const land = terrain.scene.children[0]; if (!land || !land.geometry) return;
    land.geometry.computeVertexNormals(); addGeoUV(land.geometry);
    const vegMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.96 }), W = positionWorld, cover = texture(landcoverTex).rgb;
    const crown = mx_noise_float(vec3(W.x.mul(0.28), W.y.mul(0.42), W.z.mul(0.28))).mul(0.5).add(0.5);
    const patch = mx_noise_float(W.xz.mul(0.08)).mul(0.5).add(0.5);
    const bushCol = mix(vec3(0.055, 0.115, 0.055), vec3(0.18, 0.27, 0.12), crown.mul(0.65).add(patch.mul(0.35)));
    const vegBase = mix(bushCol, cover.mul(vec3(0.55, 0.68, 0.48)), 0.35);
    const cliffFace = smoothstep(float(0.86), float(0.62), normalWorld.y);
    const coastalSlope = mix(vegBase, vec3(0.42, 0.39, 0.33), cliffFace.mul(0.65));
    const vegHaze = smoothstep(float(28.0), float(145.0), cameraPosition.sub(W).length()).mul(0.55);
    vegMat.colorNode = mix(coastalSlope, hazeColU.mul(vec3(0.43, 0.54, 0.64)), clamp(vegHaze, 0.0, 0.62));
    land.material = vegMat;
    if (EMBED) land.position.set(-28, -9.2, -92);
    else land.position.set(0, -0.35, -18);
    scene.add(land);
  }).catch(() => {});

  await HOST.yield("// === CALM HARBOUR WATER: low rolling swell, sk");
  // === CALM HARBOUR WATER: low rolling swell, sky reflection, fine sparkle, soft surf only at the shore ===
  // (r9: the tall regular swell and crest foam read as hard white stripes from the garden; both are gone)
  const oceanNormalTex = loadTex('harbour-water-normals.jpg', 48, 48, false);
  const seaGeom = new THREE.PlaneGeometry(520, 520, 128, 128);
  seaGeom.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshBasicNodeMaterial();
  const wpO = positionWorld;
  const g1 = sin(wpO.x.mul(0.14).add(wpO.z.mul(0.11)).add(time.mul(0.62))).mul(0.085);
  const g2 = cos(wpO.x.mul(0.23).sub(wpO.z.mul(0.19)).add(time.mul(0.80))).mul(0.05);
  const g3 = sin(wpO.z.mul(0.38).add(wpO.x.mul(0.16)).sub(time.mul(1.05))).mul(0.03);
  const g4 = cos(wpO.x.mul(0.55).add(wpO.z.mul(0.42)).add(time.mul(1.30))).mul(0.014);
  const waveH = g1.add(g2).add(g3).add(g4);
  oceanMat.positionNode = positionLocal.add(vec3(0, waveH, 0));
  oceanMat.colorNode = Fn(() => {
    const nUV1 = wpO.xz.mul(0.06).add(vec2(time.mul(0.018), time.mul(0.012)));
    const nUV2 = wpO.xz.mul(0.11).sub(vec2(time.mul(0.014), time.mul(0.022)));
    const nMap = texture(oceanNormalTex, nUV1).rgb.add(texture(oceanNormalTex, nUV2).rgb).sub(1.0);
    const camDist = cameraPosition.sub(wpO).length();
    // ripple strength eases off with distance so far water stays smooth (no moire, no banding at the horizon)
    const ripple = mix(float(0.20), float(0.035), smoothstep(float(18.0), float(150.0), camDist));
    const sx = cos(wpO.x.mul(0.14).add(wpO.z.mul(0.11)).add(time.mul(0.62))).mul(0.022).add(nMap.x.mul(ripple));
    const sz = sin(wpO.z.mul(0.38).add(wpO.x.mul(0.16)).sub(time.mul(1.05))).mul(-0.020).add(nMap.y.mul(ripple));
    const N = normalize(vec3(sx.negate(), float(1.0), sz.negate()));
    const V = normalize(cameraPosition.sub(wpO));
    const F = float(0.03).add(float(0.97).mul(pow(float(1.0).sub(max(dot(N, V), 0.0)), 4.6)));
    const R = reflect(V.negate(), N);
    const skyRefl = mix(mix(skyHorizU, skyMidU, clamp(R.y.mul(2.4), 0.0, 1.0)), skyZenithU, clamp(R.y.sub(0.45).mul(1.4), 0.0, 0.6));
    const H = normalize(sunVec.add(V));
    const ndh = max(dot(N, H), 0.0);
    const spec = pow(ndh, 64.0).mul(0.16).add(pow(ndh, 420.0).mul(1.5));
    const shallow = smoothstep(float(-32.0), float(-15.5), wpO.x).mul(smoothstep(float(-18.0), float(14.0), wpO.z));
    const cobalt = mix(vec3(0.020, 0.235, 0.50), vec3(0.03, 0.30, 0.58), clamp(waveH.mul(3.0).add(0.5), 0.0, 1.0));
    const turquoise = vec3(0.06, 0.48, 0.54);
    const waterCol = mix(cobalt, turquoise, shallow).mul(float(1.0).sub(duskU.mul(0.58)));
    const surfBand = smoothstep(float(-22.5), float(-18.5), wpO.x).mul(float(1.0).sub(smoothstep(float(-18.5), float(-14.5), wpO.x))).mul(smoothstep(float(-12.0), float(2.0), wpO.z));
    const surfWave = sin(wpO.x.mul(1.4).add(time.mul(1.6)).add(nMap.x.mul(3.0))).mul(0.5).add(0.5);
    const foam = surfBand.mul(pow(surfWave, 2.2)).mul(0.34);
    const lit = mix(waterCol, skyRefl, clamp(F.mul(0.80), 0.10, 0.80)).add(cloudWarmU.mul(spec)).add(mix(vec3(0.92, 0.96, 0.98), skyHorizU, duskU.mul(0.55)).mul(clamp(foam, 0.0, 0.6)));
    const distFade = smoothstep(float(95.0), float(260.0), camDist).mul(0.72);
    return mix(lit, hazeColU, distFade);
  })();
  const ocean = new THREE.Mesh(seaGeom, oceanMat);
  ocean.position.set(-18, -5.05, -16); scene.add(ocean);
  const updateStackDolphin = buildMangawhaiStackAndDolphin(scene, rockTex, rockNorm);

  await HOST.yield("// === AOTEAROA 64 SMY LUXURY MOTOR YACHT IN THE");
  // === AOTEAROA 64 SMY LUXURY MOTOR YACHT IN THE BAY (framed in the open Hauraki Gulf bay left of the pavilion -> Yacht Configurator!) ===
  const yachtPos = EMBED ? new THREE.Vector3(-36.0, -5.58, -11.5) : new THREE.Vector3(-26.5, -5.45, 6.5);
  const yacht = buildLuxuryMotorYacht(scene, yachtPos, EMBED ? 0.62 : 0.58);
  if (EMBED) yacht.root.scale.setScalar(0.94);
  const yachtHit = { label: 'Aotearoa 64 SMY · Yacht Configurator', path: '/architecture/yacht-configurator.html' };
  yacht.root.traverse(n => { if (n.isMesh) n.userData.showcase = yachtHit; });

  await HOST.yield("// === PAVILION ARCHITECTURE ===");
  // === PAVILION ARCHITECTURE ===
  const pav = new THREE.Group(); scene.add(pav);
  const archBaseGroup = new THREE.Group(), archWallsGroup = new THREE.Group(), archGlassGroup = new THREE.Group(), archRoofGroup = new THREE.Group(), archInteriorGroup = new THREE.Group();
  pav.add(archBaseGroup, archWallsGroup, archGlassGroup, archRoofGroup, archInteriorGroup);
  const floorPlan = buildFloorPlanLinework();
  // Floor-plan linework is no longer added to the scene: it drew through the deck and pool as stray white lines.
  // The homepage shows the plan as a clean drawing beside the model instead.
  // Journey embed: the plan draws itself on the bare site first (nothing else is there yet), then the house assembles over it.
  if (false) { floorPlan.mesh.position.y = -0.47; floorPlan.mesh.renderOrder = 3; floorPlan.mat.color.setHex(0xfffdfb); scene.add(floorPlan.mesh); }

  // r9 · Site set-out (journey embed): before the plan draws, the bare site is pegged out the way a builder would:
  // corner profile boards, string lines along the building lines, level bands on the pegs, a staff and a dumpy level.
  // It stands up as the garden chapter ends, so the architecture chapter never opens on bare lawn, and is struck
  // once the walls are up. Timings live in BUILD_T below.
  let setout = null;
  await HOST.yield("if (EMBED) {");
  if (false) {
    const g = new THREE.Group(), GY = -0.35, o3 = new THREE.Object3D();
    const timberMat = new THREE.MeshStandardMaterial({ color: 0xd2b184, roughness: 0.86 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x916a70, roughness: 0.7 });
    const pegAt = [], bandAt = [], railAt = [];
    const peg = (x, z, h = 0.78) => { pegAt.push([x, z, h]); bandAt.push([x, z, h]); };
    const X0 = -6.7, X1 = 5.5, Z0 = -6.5, Z1 = -0.3, OFF = 0.9, TOP = 0.62;
    for (const [cx, cz, dx, dz] of [[X0, Z0, -1, -1], [X1, Z0, 1, -1], [X0, Z1, -1, 1], [X1, Z1, 1, 1]]) {
      const bx = cx + dx * OFF, bz = cz + dz * OFF;
      railAt.push([cx + dx * 0.15, bz, 0], [bx, cz + dz * 0.15, Math.PI / 2]);
      peg(bx, bz); peg(cx - dx * 0.55, bz); peg(bx, cz - dz * 0.55);
    }
    // low pegs at the corners of the pool and terrace
    for (const [x, z] of [[-6.35, 2.4], [3.05, 2.4], [-6.35, 6.9], [3.05, 6.9], [6.6, 6.3], [6.6, -1.9]]) peg(x, z, 0.46);
    const inst = (geo, mat, list, place) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => { place(it); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); }); m.castShadow = true; g.add(m); return m; };
    inst(new THREE.BoxGeometry(0.075, 1, 0.075), timberMat, pegAt, ([x, z, h]) => { o3.position.set(x, h / 2 - 0.08, z); o3.rotation.set(0, 0.3, 0); o3.scale.set(1, h + 0.16, 1); });
    inst(new THREE.BoxGeometry(0.086, 0.07, 0.086), bandMat, bandAt, ([x, z, h]) => { o3.position.set(x, h - 0.07, z); o3.rotation.set(0, 0.3, 0); o3.scale.set(1, 1, 1); });
    inst(new THREE.BoxGeometry(1.6, 0.14, 0.035), timberMat, railAt, ([x, z, ry]) => { o3.position.set(x, TOP - 0.07, z); o3.rotation.set(0, ry, 0); o3.scale.set(1, 1, 1); });
    // string lines: the four building lines run out to the profile boards, plus the low pool and terrace lines
    const sp = [], str = (x1, y1, z1, x2, y2, z2) => sp.push(x1, y1, z1, x2, y2, z2);
    str(X0 - OFF, TOP, Z0, X1 + OFF, TOP, Z0); str(X0 - OFF, TOP, Z1, X1 + OFF, TOP, Z1);
    str(X0, TOP, Z0 - OFF, X0, TOP, Z1 + OFF); str(X1, TOP, Z0 - OFF, X1, TOP, Z1 + OFF);
    str(-6.35, 0.34, 2.4, 3.05, 0.34, 2.4); str(3.05, 0.34, 2.4, 3.05, 0.34, 6.9); str(3.05, 0.34, 6.9, -6.35, 0.34, 6.9); str(-6.35, 0.34, 6.9, -6.35, 0.34, 2.4);
    str(6.6, 0.34, -1.9, 6.6, 0.34, 6.3); str(6.6, 0.34, 6.3, 3.05, 0.34, 6.9);
    const strGeo = new THREE.BufferGeometry(); strGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const strMat = new THREE.LineBasicMaterial({ color: 0xffd9e6, transparent: true, opacity: 0.95 });
    const strings = new THREE.LineSegments(strGeo, strMat); g.add(strings);
    // surveyor's staff (banded) by the house corner, and a dumpy level on its tripod on the front lawn
    const staffA = new THREE.MeshStandardMaterial({ color: 0xf5f1f2, roughness: 0.6 }), staffB = new THREE.MeshStandardMaterial({ color: 0x654a4e, roughness: 0.6 });
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.25, 0.03), i % 2 ? staffA : staffB); m.position.set(-7.05, 0.125 + i * 0.25, 0.75); m.castShadow = true; g.add(m); }
    const tri = new THREE.Group(), legMat = new THREE.MeshStandardMaterial({ color: 0xd2b184, roughness: 0.8 }), kitMat = new THREE.MeshStandardMaterial({ color: 0x240b21, roughness: 0.45, metalness: 0.2 });
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.5, 6), legMat); leg.position.set(Math.cos(a) * 0.27, 0.7, Math.sin(a) * 0.27); leg.rotation.set(-Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36); leg.castShadow = true; tri.add(leg); }
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.07, 12), kitMat); head.position.y = 1.42; tri.add(head);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 12), new THREE.MeshStandardMaterial({ color: 0xf5f1f2, roughness: 0.5 })); scope.rotation.z = Math.PI / 2; scope.rotation.y = 0.9; scope.position.y = 1.53; scope.castShadow = true; tri.add(scope);
    tri.position.set(2.4, 0, -2.3); g.add(tri);
    g.position.y = GY; g.visible = false; scene.add(g);
    setout = { group: g, strings, strGeo, strMat, count: sp.length / 3 };
  }

  const oakFloorMat = new THREE.MeshStandardMaterial({ map: loadTex('brown_planks_08.webp', 3.5, 3.5, true), normalMap: loadTex('brown_planks_08-n.webp', 3.5, 3.5, false), normalScale: new THREE.Vector2(0.85, 0.85), color: 0xdccab4, roughness: 0.52, metalness: 0.04 });
  const plasterMat = new THREE.MeshStandardMaterial({ map: loadTex('plastered_wall_04.webp', 3, 2, true), normalMap: loadTex('plastered_wall_04-n.webp', 3, 2, false), normalScale: new THREE.Vector2(0.65, 0.65), color: 0xeae2d4, roughness: 0.90 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: loadTex('concrete_wall_006.webp', 2.5, 2, true), normalMap: loadTex('concrete_wall_006-n.webp', 2.5, 2, false), normalScale: new THREE.Vector2(0.95, 0.95), color: 0xb7b1a6, roughness: 0.78 });
  const travertineMat = new THREE.MeshStandardMaterial({ map: loadTex('studio-limestone.webp', 2.5, 2.5, true), color: 0xe6dfd2, roughness: 0.48, metalness: 0.04 });
  const cedarMat = new THREE.MeshStandardMaterial({ map: loadTex('cedar.webp', 3.2, 2.0, true), color: 0xd6b08a, roughness: 0.68 });
  const charredMat = new THREE.MeshStandardMaterial({ map: loadTex('charred.webp', 2.4, 2.4, true), color: 0x4c4038, roughness: 0.84 });
  const deckMat = new THREE.MeshStandardMaterial({ map: loadTex('deck.webp', 4.5, 2.8, true), color: 0xb48c66, roughness: 0.68 });
  const linenNorm = loadTex('rough_linen-n.webp', 3, 3, false);
  const linenMat = new THREE.MeshStandardMaterial({ map: loadTex('rough_linen.webp', 3, 3, true), normalMap: linenNorm, normalScale: new THREE.Vector2(0.75, 0.75), color: 0xefe6d6, roughness: 0.94 });
  const woolMap = loadTex('studio-wool.webp', 5.2, 3.6, true);
  const blackSteelMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.34, metalness: 0.82 });
  const brushedBrassMat = new THREE.MeshStandardMaterial({ color: 0xc8a972, roughness: 0.28, metalness: 0.88 });

  const addTo = (grp, geo, mat, x, y, z, cast = true, recv = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv; grp.add(m); return m; };
  const addBoxTo = (grp, w, h, d, mat, x, y, z) => addTo(grp, new THREE.BoxGeometry(w, h, d), mat, x, y, z);

  // Directional Fresnel architectural low-iron glazing (Room at Dawn: clear head-on, warm sky reflection at grazing angles)
  const lowIronGlassMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  lowIronGlassMat.colorNode = Fn(() => {
    const V = normalize(cameraPosition.sub(positionWorld));
    const N = normalWorld;
    const ndv = dot(N, V).abs();
    const fres = pow(float(1.0).sub(clamp(ndv, 0.0, 1.0)), float(3.4));
    const skyTint = mix(vec3(0.56, 0.72, 0.84), vec3(0.96, 0.86, 0.72), fres);
    const glint = pow(clamp(dot(reflect(V.negate(), N), sunVec), 0.0, 1.0), float(48.0)).mul(0.85);
    return skyTint.add(vec3(1.0, 0.94, 0.82).mul(glint));
  })();
  lowIronGlassMat.opacityNode = Fn(() => {
    const V = normalize(cameraPosition.sub(positionWorld));
    const ndv = dot(normalWorld, V).abs();
    const fres = pow(float(1.0).sub(clamp(ndv, 0.0, 1.0)), float(3.2));
    return clamp(float(0.06).add(fres.mul(0.36)), 0.06, 0.42);
  })();
  const downlightMat = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: new THREE.Color(0xffdfaa), emissiveIntensity: 2.0, roughness: 0.2 });

  // Soft Room-at-Dawn contact-shadow helper (zero shadow-map cost, grounds furniture, firepit & loungers cleanly)
  const contactMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  contactMat.colorNode = vec3(0.05, 0.04, 0.035);
  contactMat.opacityNode = Fn(() => {
    const q = uv().sub(0.5).mul(2.0);
    const d = q.x.mul(q.x).add(q.y.mul(q.y)).clamp(0.0, 1.0);
    return float(1.0).sub(smoothstep(float(0.12), float(1.0), d)).mul(0.34);
  })();
  const addContactShadow = (grp, w, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), contactMat);
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 1; grp.add(m); return m;
  };

  addTo(archBaseGroup, new RoundedBoxGeometry(12.2, 0.26, 6.2, 2, 0.015), oakFloorMat, -0.6, 0.0, -3.4);
  // Deck ends cleanly at z = 2.95, flush with the pool coping (zero overlap / Z-fighting with pool water)
  addTo(archBaseGroup, new RoundedBoxGeometry(12.8, 0.24, 3.2, 2, 0.015), deckMat, -0.4, -0.02, 1.35);
  addTo(archBaseGroup, new RoundedBoxGeometry(3.5, 0.26, 9.2, 2, 0.015), travertineMat, 4.95, -0.01, 2.6);

  addBoxTo(archWallsGroup, 3.55, 3.3, 0.36, plasterMat, -4.92, 1.65, -6.28);
  addBoxTo(archWallsGroup, 5.68, 3.3, 0.36, plasterMat, 2.68, 1.65, -6.28);
  addBoxTo(archWallsGroup, 2.98, 1.08, 0.36, plasterMat, -1.65, 2.76, -6.28);
  addBoxTo(archWallsGroup, 2.98, 1.04, 0.38, concreteMat, -1.65, 0.52, -6.27);
  addBoxTo(archWallsGroup, 0.32, 3.3, 6.2, charredMat, -6.65, 1.65, -3.4);
  // Warm interior cedar-lined wall face on the left living-room wall (replaces flat dark grey slab)
  addBoxTo(archWallsGroup, 0.06, 3.22, 5.95, plasterMat, -6.47, 1.65, -3.4);
  for (let i = 0; i < 18; i++) addBoxTo(archWallsGroup, 0.032, 3.12, 0.045, cedarMat, -6.43, 1.65, -5.95 + i * 0.30);
  addBoxTo(archWallsGroup, 0.32, 3.3, 4.4, plasterMat, 5.45, 1.65, -4.3);
  for (let i = 0; i < 20; i++) addBoxTo(archWallsGroup, 0.055, 3.16, 0.055, cedarMat, -6.83, 1.65, -6.2 + i * 0.30);
  // Board-formed concrete chimney breast (anchors the indoor architectural fireplace!)
  addTo(archWallsGroup, new RoundedBoxGeometry(1.95, 3.45, 1.45, 2, 0.02), concreteMat, -4.65, 1.72, -6.45);
  addBoxTo(archRoofGroup, 2.04, 0.14, 1.54, blackSteelMat, -4.65, 3.50, -6.45);
  addTo(archRoofGroup, new RoundedBoxGeometry(1.92, 1.38, 1.40, 2, 0.02), concreteMat, -4.65, 4.24, -6.45);
  addBoxTo(archRoofGroup, 2.02, 0.09, 1.50, blackSteelMat, -4.65, 4.94, -6.45);
  addTo(archRoofGroup, new THREE.CylinderGeometry(0.14, 0.14, 0.92, 16), blackSteelMat, -4.65, 5.36, -6.45);
  addTo(archRoofGroup, new THREE.CylinderGeometry(0.24, 0.24, 0.05, 16), blackSteelMat, -4.65, 5.84, -6.45);

  for (const mx of [-6.45, -4.70, -2.95, 1.85, 3.55, 5.25]) addBoxTo(archGlassGroup, 0.06, 3.22, 0.085, blackSteelMat, mx, 1.72, -0.35);
  addBoxTo(archGlassGroup, 11.9, 0.07, 0.10, blackSteelMat, -0.6, 3.28, -0.35);
  addBoxTo(archGlassGroup, 11.9, 0.05, 0.10, blackSteelMat, -0.6, 0.15, -0.35);
  addTo(archGlassGroup, new THREE.PlaneGeometry(3.48, 3.08), lowIronGlassMat, -4.70, 1.72, -0.35, false, false);
  addTo(archGlassGroup, new THREE.PlaneGeometry(3.38, 3.08), lowIronGlassMat, 3.55, 1.72, -0.35, false, false);

  addTo(archRoofGroup, new RoundedBoxGeometry(14.2, 0.26, 8.2, 2, 0.02), blackSteelMat, -0.4, 3.48, -2.75);
  for (let rx = -7.2; rx <= 6.4; rx += 0.55) addBoxTo(archRoofGroup, 0.032, 0.048, 8.05, blackSteelMat, rx, 3.63, -2.75);
  addBoxTo(archRoofGroup, 13.6, 0.06, 7.6, cedarMat, -0.4, 3.33, -2.75);
  for (let i = 0; i < 19; i++) addBoxTo(archRoofGroup, 0.055, 0.075, 7.45, cedarMat, -6.7 + i * 0.70, 3.27, -2.75);
  const puckGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12);
  for (let i = 0; i < 6; i++) addTo(archRoofGroup, puckGeo, downlightMat, -5.8 + i * 2.15, 3.24, 0.55, false, false);
  const coveMat = new THREE.MeshBasicMaterial({ color: 0xffe4be });
  addTo(archRoofGroup, new THREE.BoxGeometry(10.8, 0.025, 0.06), coveMat, -0.5, 3.24, -6.02, false, false);

  const sharedFlameMat = makeVolumetricFlameMaterial();
  // journey start: the boat comes out of the cave onto glassy rippled garden water, then you step off at the mossy stone bank
  let rideBoat = null, rideWater = null;
  await HOST.yield("if (EMBED) {");
  if (EMBED) {
    const wg = new THREE.PlaneGeometry(70, 26); wg.rotateX(-Math.PI / 2);
    const rwMat = new THREE.MeshBasicNodeMaterial();
    rwMat.colorNode = Fn(() => {
      const p = positionWorld;
      const nUV1 = p.xz.mul(0.28).add(vec2(time.mul(0.022), time.mul(0.014)));
      const nUV2 = p.xz.mul(0.52).sub(vec2(time.mul(0.016), time.mul(0.026)));
      const nm = texture(oceanNormalTex, nUV1).rgb.add(texture(oceanNormalTex, nUV2).rgb).sub(1.0);
      const N = normalize(vec3(nm.x.mul(0.18), float(1.0), nm.y.mul(0.18)));
      const V = normalize(cameraPosition.sub(p));
      const F = float(0.05).add(float(0.95).mul(pow(float(1.0).sub(max(dot(N, V), 0.0)), 3.8)));
      const deep = vec3(0.03, 0.11, 0.11);
      const refl = mix(vec3(0.14, 0.28, 0.24), vec3(0.76, 0.80, 0.82), clamp(F.mul(1.25), 0.0, 1.0));
      const H = normalize(sunVec.add(V));
      const spec = pow(max(dot(N, H), 0.0), 140.0).mul(1.8);
      return mix(deep, refl, clamp(F.mul(0.76), 0.14, 0.86)).add(vec3(1.0, 0.92, 0.78).mul(spec));
    })();
    rideWater = new THREE.Mesh(wg, rwMat);
    rideWater.position.set(0, -0.56, 40.5); scene.add(rideWater);
    // Natural coastal bank boulders nestled along the water edge so the shoreline reads organically
    if (!HOST.garden) for (const [bx, bz, sx, sy, sz, ry] of [[-2.6, 27.6, 0.95, 0.32, 0.72, 0.4], [3.6, 27.4, 1.15, 0.36, 0.80, 1.2], [-5.2, 27.9, 1.30, 0.42, 0.88, 2.1], [6.0, 27.8, 1.05, 0.35, 0.75, 0.8]]) {
      const bm = new THREE.Mesh(rockGeo, outcropMat); bm.position.set(bx, groundHeight(bx, bz) - 0.08, bz); bm.scale.set(sx, sy, sz); bm.rotation.y = ry; bm.receiveShadow = true; scene.add(bm);
    }
    // Warm honed stone stepping pads curving organically from the water bank up to the pool terrace, grounded with soft turf AO
    const stepGeo = new RoundedBoxGeometry(0.92, 0.055, 0.56, 2, 0.016);
    if (!HOST.garden) for (let z = 25.2; z >= 9.6; z -= 1.35) {
      const sx = 0.35 + Math.sin(z * 0.16) * 0.72, gy = groundHeight(sx, z), ry = Math.cos(z * 0.16) * -0.14;
      const st = new THREE.Mesh(stepGeo, travertineMat);
      st.position.set(sx, gy + 0.012, z); st.rotation.y = ry; st.receiveShadow = true; scene.add(st);
      const ao = addContactShadow(scene, 1.18, 0.78, sx, gy + 0.004, z); ao.rotation.z = -ry;
    }
    // Bespoke Riva Aquarama-style Luxury Mahogany & Quilted Ivory Leather Launch
    rideBoat = new THREE.Group();
    const mahogTex = makeMahoganyDeckTexture();
    const teakSoleTex = makeTeakDeckTexture(2, 3);
    const mahogGloss = new THREE.MeshPhysicalMaterial({ map: mahogTex, color: 0xe6c8b4, roughness: 0.10, metalness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.75 });
    const mahogSolid = new THREE.MeshPhysicalMaterial({ color: 0x5c2010, roughness: 0.12, metalness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.65 });
    const hullDark = new THREE.MeshPhysicalMaterial({ color: 0x162230, roughness: 0.15, metalness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.07, side: THREE.DoubleSide });
    const teakSoleMat = new THREE.MeshStandardMaterial({ map: teakSoleTex, color: 0xdab892, roughness: 0.52 });
    const leatherIvory = new THREE.MeshStandardMaterial({ map: loadTex('rough_linen.webp', 4, 4, true), color: 0xf4ede1, roughness: 0.50, metalness: 0.03 });
    const leatherCognac = new THREE.MeshStandardMaterial({ color: 0x8f4e28, roughness: 0.46, metalness: 0.04 });
    const chrome = new THREE.MeshStandardMaterial({ color: isMobile ? 0xdde5ee : 0xf0f4f8, roughness: isMobile ? 0.22 : 0.08, metalness: isMobile ? 0.52 : 0.98, envMapIntensity: 1.9 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd8b672, roughness: 0.20, metalness: 0.92 });
    const windGlass = new THREE.MeshPhysicalMaterial({ color: 0x9ec8dc, roughness: 0.03, metalness: 0.12, clearcoat: 1.0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });

    // Classic marine instrument dial canvas texture (vintage ivory dial, navy ticks & red needle)
    const makeDialTex = (needleAng) => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
      g.fillStyle = '#f6efe2'; g.beginPath(); g.arc(64, 64, 60, 0, 6.283); g.fill();
      g.strokeStyle = '#1b2638'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 54, 0, 6.283); g.stroke();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        g.beginPath(); g.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); g.lineTo(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51); g.stroke();
      }
      g.strokeStyle = '#c8241e'; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(needleAng) * 38, 64 + Math.sin(needleAng) * 38); g.stroke();
      g.fillStyle = '#1b2638'; g.beginPath(); g.arc(64, 64, 7, 0, 6.283); g.fill();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };

    // Classic flared runabout sheer curve (bow at z = -2.38, cockpit opens back toward viewer at z = +0.65)
    const pts = [[-0.84, 0.65], [-0.82, -0.20], [-0.70, -1.05], [-0.42, -1.82], [0, -2.38], [0.42, -1.82], [0.70, -1.05], [0.82, -0.20], [0.84, 0.65]].map(([x, z]) => new THREE.Vector3(x, 0.44, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const N = 80, pos = [], idx = [], uvs = [];
    for (let i = 0; i <= N; i++) {
      const q = curve.getPointAt(i / N), bowLift = Math.max(0, (-q.z - 1.1) * 0.075);
      pos.push(q.x, 0.43 + bowLift, q.z, q.x * 0.80, -0.08, q.z * 0.96);
      uvs.push((i / N) * 4, 0, (i / N) * 4, 1);
    }
    for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    const hullGeo = new THREE.BufferGeometry();
    hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    hullGeo.setIndex(idx); hullGeo.computeVertexNormals();
    rideBoat.add(new THREE.Mesh(hullGeo, hullDark));

    // Cambered glossy lacquered mahogany foredeck with clean symmetric planar UVs (straight holly pinstripes!)
    const fShape = new THREE.Shape();
    fShape.moveTo(-0.74, -0.82);
    fShape.quadraticCurveTo(-0.62, -1.62, 0, -2.36);
    fShape.quadraticCurveTo(0.62, -1.62, 0.74, -0.82);
    fShape.quadraticCurveTo(0, -0.94, -0.74, -0.82);
    const foreGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 28 });
    foreGeo.rotateX(Math.PI / 2);
    const fp = foreGeo.attributes.position, fuv = foreGeo.attributes.uv;
    for (let i = 0; i < fp.count; i++) {
      const fx = fp.getX(i), fz = fp.getZ(i);
      const camber = Math.max(0, 1 - (fx * fx) / 0.62) * 0.065 + Math.max(0, (-fz - 1.1) * 0.07);
      fp.setY(i, fp.getY(i) + camber);
      fuv.setXY(i, (fx + 0.80) / 1.60, (fz + 2.38) / 1.60);
    }
    foreGeo.computeVertexNormals();
    const foreDeck = new THREE.Mesh(foreGeo, mahogGloss); foreDeck.position.y = 0.455; rideBoat.add(foreDeck);

    // Glossy solid mahogany coaming rails & mirror-chrome rub-rail
    const coamRail = new THREE.TubeGeometry(curve, 80, 0.044, 10, false); coamRail.scale(1, 0.62, 1);
    const coamMesh = new THREE.Mesh(coamRail, mahogSolid); coamMesh.position.y = 0.025; rideBoat.add(coamMesh);
    const rubRail = new THREE.TubeGeometry(curve, 80, 0.015, 8, false);
    const rubMesh = new THREE.Mesh(rubRail, chrome); rubMesh.scale.set(1.035, 1, 1.015); rubMesh.position.y = 0.01; rideBoat.add(rubMesh);

    // Hand-laid golden teak & black-caulked cockpit sole (open down the centre!)
    const sole = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.04, 1.68, 2, 0.01), teakSoleMat);
    sole.position.set(0, 0.04, -0.08); rideBoat.add(sole);

    // Curved varnished mahogany helm dashboard (z = -0.82) + stitched cream-leather binnacle brow + recessed brass-bezel marine dials
    const dashPanel = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.28, 0.14, 4, 0.03), mahogSolid);
    dashPanel.position.set(0, 0.36, -0.86); rideBoat.add(dashPanel);
    const dashPad = new THREE.Mesh(new RoundedBoxGeometry(1.46, 0.062, 0.23, 4, 0.026), leatherIvory);
    dashPad.position.set(0, 0.532, -0.84); rideBoat.add(dashPad);
    const dashPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.40, 10), leatherCognac);
    dashPipe.rotation.z = Math.PI / 2; dashPipe.position.set(0, 0.506, -0.735); rideBoat.add(dashPipe);
    // 3 classic chrome-bezel marine gauges (speed, tach, compass) recessed on the starboard helm dash
    for (const [gx, ang] of [[-0.13, -1.9], [0.0, -0.6], [0.13, -2.5]]) {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.022, 18), chrome);
      bezel.rotation.x = Math.PI / 2 - 0.16; bezel.position.set(0.28 + gx * 0.92, 0.415, -0.785); rideBoat.add(bezel);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.035, 18), new THREE.MeshBasicMaterial({ map: makeDialTex(ang) }));
      face.position.set(0.28 + gx * 0.92, 0.417, -0.772); face.rotation.x = -0.16; rideBoat.add(face);
    }
    // Port-side mahogany glovebox trim + chrome Riva-style grab bar for the co-pilot
    const portPlate = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.14, 0.025, 2, 0.008), leatherCognac);
    portPlate.position.set(-0.34, 0.39, -0.785); rideBoat.add(portPlate);
    const portGrab = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.56, 0.44, -0.77), new THREE.Vector3(-0.52, 0.44, -0.71), new THREE.Vector3(-0.18, 0.44, -0.71), new THREE.Vector3(-0.14, 0.44, -0.77)]);
    rideBoat.add(new THREE.Mesh(new THREE.TubeGeometry(portGrab, 16, 0.009, 8, false), chrome));

    // Classic 3-spoke varnished mahogany & mirror-chrome steering wheel on angled column + chrome throttle lever
    const helmGrp = new THREE.Group();
    helmGrp.position.set(0.28, 0.36, -0.60); helmGrp.rotation.x = -0.42; rideBoat.add(helmGrp);
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.24, 14), chrome);
    colShaft.rotation.x = Math.PI / 2; colShaft.position.z = -0.11; helmGrp.add(colShaft);
    helmGrp.add(new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.014, 12, 32), mahogSolid));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.03, 16), chrome);
    hub.rotation.x = Math.PI / 2; helmGrp.add(hub);
    for (const sa of [Math.PI * 0.5, -Math.PI * 0.16, -Math.PI * 0.84]) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.14, 0.008), chrome);
      sp.position.set(Math.cos(sa) * 0.072, Math.sin(sa) * 0.072, 0); sp.rotation.z = sa - Math.PI / 2; helmGrp.add(sp);
    }
    // Chrome throttle stalk with varnished mahogany ball knob on starboard coaming
    const thStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.14, 8), chrome);
    thStalk.position.set(0.62, 0.42, -0.56); thStalk.rotation.x = -0.35; rideBoat.add(thStalk);
    const thKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), mahogSolid);
    thKnob.position.set(0.62, 0.485, -0.585); rideBoat.add(thKnob);

    // Fluted stitched cream marine leather side bolsters & low twin-cockpit lounge cushions with cognac piping
    for (const s of [-1, 1]) {
      const bolster = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.22, 1.24, 3, 0.045), leatherIvory);
      bolster.position.set(s * 0.72, 0.30, -0.10); rideBoat.add(bolster);
      const bTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.20, 8), leatherCognac);
      bTrim.rotation.x = Math.PI / 2; bTrim.position.set(s * 0.665, 0.40, -0.10); rideBoat.add(bTrim);
      // Side coaming chrome grab rail
      const grab = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.74, 0.48, -0.42), new THREE.Vector3(s * 0.76, 0.53, -0.22), new THREE.Vector3(s * 0.76, 0.53, 0.18), new THREE.Vector3(s * 0.74, 0.48, 0.36)]);
      rideBoat.add(new THREE.Mesh(new THREE.TubeGeometry(grab, 16, 0.010, 8, false), chrome));
    }
    // Sculpted low cream leather cockpit bench edge tucked cleanly below camera sightline (port + starboard)
    for (let p = 0; p < 5; p++) {
      const px = -0.44 + p * 0.22;
      const seatP = new THREE.Mesh(new RoundedBoxGeometry(0.205, 0.09, 0.42, 3, 0.03), leatherIvory);
      seatP.position.set(px, 0.15, -0.14); rideBoat.add(seatP);
    }

    // Swept chrome-framed wrap-around low Riva windscreen
    const wsCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.74, 0.50, -0.42), new THREE.Vector3(-0.66, 0.67, -0.90), new THREE.Vector3(0, 0.73, -1.14), new THREE.Vector3(0.66, 0.67, -0.90), new THREE.Vector3(0.74, 0.50, -0.42)]);
    const wsBaseCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.74, 0.46, -0.42), new THREE.Vector3(-0.68, 0.49, -0.90), new THREE.Vector3(0, 0.525, -1.06), new THREE.Vector3(0.68, 0.49, -0.90), new THREE.Vector3(0.74, 0.46, -0.42)]);
    rideBoat.add(new THREE.Mesh(new THREE.TubeGeometry(wsCurve, 36, 0.013, 8, false), chrome));
    rideBoat.add(new THREE.Mesh(new THREE.TubeGeometry(wsBaseCurve, 36, 0.012, 8, false), chrome));
    const wsN = 32, wsPos = [], wsIdx = [];
    for (let i = 0; i <= wsN; i++) {
      const a = wsBaseCurve.getPointAt(i / wsN), b = wsCurve.getPointAt(i / wsN);
      wsPos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    for (let i = 0; i < wsN; i++) { const k = i * 2; wsIdx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    const wsGeo = new THREE.BufferGeometry(); wsGeo.setAttribute('position', new THREE.Float32BufferAttribute(wsPos, 3)); wsGeo.setIndex(wsIdx); wsGeo.computeVertexNormals();
    rideBoat.add(new THREE.Mesh(wsGeo, windGlass));
    const wsStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.22, 8), chrome);
    wsStrut.position.set(0, 0.625, -1.10); wsStrut.rotation.x = 0.36; rideBoat.add(wsStrut);

    // Sculpted chrome bow stem cap, twin-horn classic bow cleat, fairleads & red/green chrome nav light
    const stemCap = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.045, 0.34, 2, 0.015), chrome);
    stemCap.position.set(0, 0.585, -2.22); stemCap.rotation.x = 0.08; rideBoat.add(stemCap);
    const cleatBase = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.09), chrome); cleatBase.position.set(0, 0.57, -1.86); rideBoat.add(cleatBase);
    const cleatHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.20, 10), chrome); cleatHorn.rotation.x = Math.PI / 2; cleatHorn.position.set(0, 0.595, -1.86); rideBoat.add(cleatHorn);
    const navHood = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.048, 14), chrome); navHood.position.set(0, 0.58, -2.06); rideBoat.add(navHood);
    const navPort = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2f })); navPort.position.set(-0.022, 0.582, -2.075); rideBoat.add(navPort);
    const navStbd = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), new THREE.MeshBasicMaterial({ color: 0x2de068 })); navStbd.position.set(0.022, 0.582, -2.075); rideBoat.add(navStbd);

    rideBoat.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.castShadow = true; });
    rideBoat.position.set(1.2, -0.56, 28.75); rideBoat.lookAt(1.2, -0.56, 29.75);
    scene.add(rideBoat);
  }
  // pool basin lid: bare site turf over the pool cut until the base assembles (journey embed only)
  let poolLid = null;
  if (false) { const lg = new THREE.PlaneGeometry(14.4, 8.2); lg.rotateX(-Math.PI / 2); poolLid = new THREE.Mesh(lg, terrainMat); poolLid.position.set(-1.68, -0.338, 5.0); poolLid.receiveShadow = true; scene.add(poolLid); }
  await HOST.yield("const updateOutdoorFire = buildOutdoorFirePit(ar");
  const updateOutdoorFire = buildOutdoorFirePit(archBaseGroup, new THREE.Vector3(4.95, 0.12, 5.15), sharedFlameMat);
  addContactShadow(archBaseGroup, 2.25, 2.25, 4.95, 0.126, 5.15);
  const updateIndoorFire = buildIndoorFireplace(archWallsGroup, new THREE.Vector3(-4.65, 0.13, -5.72), travertineMat, blackSteelMat, sharedFlameMat);

  const loungeWarmLight = new THREE.PointLight(0xffdfb2, 4.0, 12.0, 1.45); loungeWarmLight.position.set(-1.1, 2.92, -3.2); archInteriorGroup.add(loungeWarmLight);
  const cedarWashLight = new THREE.PointLight(0xffd6a6, 2.2, 7.5, 1.6); cedarWashLight.position.set(-4.8, 2.55, -2.8); archInteriorGroup.add(cedarWashLight);
  const kitchenWarmLight = new THREE.PointLight(0xffddb0, 2.4, 9.5, 1.6); kitchenWarmLight.position.set(2.65, 2.75, -3.55); archInteriorGroup.add(kitchenWarmLight);
  const deckWarmLight = new THREE.PointLight(0xffd49e, 0.4, 11.0, 1.5); deckWarmLight.position.set(-0.5, 3.05, 1.2); archRoofGroup.add(deckWarmLight);
  const poolGlowLight = new THREE.PointLight(0x3ce0f0, 0.2, 11.0, 1.4); poolGlowLight.position.set(-1.65, -0.55, 4.65); archBaseGroup.add(poolGlowLight);

  await HOST.yield("// === REAL PLUSH PILED WOOL RUG (multi-shell tu");
  // === REAL PLUSH PILED WOOL RUG (multi-shell tufted wool pile + double-line architectural border, matching pavilion/interior.js) ===
  const interiorHit = { label: 'Interior & Textiles Studio', path: '/architecture/interior-textiles-studio.html' };
  const rugBaseMat = new THREE.MeshStandardNodeMaterial({ normalMap: linenNorm, normalScale: new THREE.Vector2(0.58, 0.58), roughness: 0.98 });
  rugBaseMat.colorNode = Fn(() => {
    const ruv = uv(), wp = positionWorld.xz;
    const border = ruv.x.min(float(1.0).sub(ruv.x)).mul(4.24).min(ruv.y.min(float(1.0).sub(ruv.y)).mul(2.80));
    const borderInk = border.greaterThan(0.042).and(border.lessThan(0.064)).or(border.greaterThan(0.084).and(border.lessThan(0.094)));
    const weave = texture(woolMap, wp.mul(2.4)).rgb;
    const tuft = mx_noise_float(vec3(wp.x.mul(52.0), wp.y.mul(52.0), float(0.5))).mul(0.14).add(0.92);
    return weave.mul(vec3(0.84, 0.79, 0.71)).mul(tuft).mul(borderInk.select(float(0.62), float(1.0)));
  })();
  const rugBase = addTo(archInteriorGroup, new RoundedBoxGeometry(4.24, 0.022, 2.80, 3, 0.010), rugBaseMat, -1.65, 0.143, -3.25, false, true);
  rugBase.userData.showcase = interiorHit;

  // 3 plush micro-pile wool shells for genuine soft carpet depth
  for (let s = 1; s <= 3; s++) {
    const frac = s / 3;
    const pileMat = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.99 });
    pileMat.colorNode = Fn(() => {
      const wp = positionWorld.xz;
      const weave = texture(woolMap, wp.mul(2.4)).rgb;
      return weave.mul(vec3(0.88, 0.83, 0.75)).mul(0.86 + frac * 0.18);
    })();
    pileMat.opacityNode = Fn(() => {
      const wp = positionWorld.xz;
      const n = mx_noise_float(vec3(wp.x.mul(96.0), wp.y.mul(96.0), float(s * 2.1))).mul(0.5).add(0.5);
      return smoothstep(float(0.28 + frac * 0.28), float(0.72 + frac * 0.20), n).mul(0.58 * (1.1 - frac * 0.4));
    })();
    const shell = new THREE.Mesh(new THREE.PlaneGeometry(4.18, 2.74), pileMat);
    shell.rotation.x = -Math.PI / 2; shell.position.set(-1.65, 0.155 + s * 0.0045, -3.25); shell.receiveShadow = true;
    archInteriorGroup.add(shell);
  }

  // Tailored Linen Sofa (clean, crisp — weird draped throw REMOVED!)
  const sofaGroup = new THREE.Group(); sofaGroup.position.set(-1.75, 0.13, -4.25); archInteriorGroup.add(sofaGroup);
  const sMesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.userData.showcase = interiorHit; sofaGroup.add(m); return m; };
  const sofaTimber = oakFloorMat.clone(); sofaTimber.color.setHex(0xb89068);
  const weltMat = new THREE.MeshStandardMaterial({ color: 0xc2b7a2, roughness: 0.96 });
  sMesh(new RoundedBoxGeometry(2.48, 0.095, 0.80, 4, 0.022), sofaTimber, 0, 0.20, 0);
  for (const dx of [-1.06, 1.06]) for (const dz of [-0.31, 0.31]) { const leg = sMesh(new THREE.CylinderGeometry(0.032, 0.022, 0.155, 16), sofaTimber, dx, 0.12, dz); leg.rotation.z = -Math.sign(dx) * 0.065; }
  sMesh(new RoundedBoxGeometry(2.38, 0.125, 0.82, 4, 0.035), linenMat, 0, 0.285, 0);
  sMesh(new RoundedBoxGeometry(2.40, 0.56, 0.125, 4, 0.048), linenMat, 0, 0.59, -0.365);
  for (const sign of [-1, 1]) {
    const rail = new RoundedBoxGeometry(0.19, 0.44, 0.87, 5, 0.078), rp2 = rail.attributes.position;
    for (let i = 0; i < rp2.count; i++) { const t = rp2.getZ(i) / 0.87 + 0.5, y = rp2.getY(i); rp2.setY(i, y + (0.10 - 0.20 * t) * (y / 0.44 + 0.5)); rp2.setX(i, rp2.getX(i) + sign * 0.02 * Math.sin(t * Math.PI)); }
    rail.computeVertexNormals(); sMesh(rail, linenMat, sign * 1.17, 0.475, 0.002);
  }
  const addPad = (x, y, z, w, h, d, rot, hex, seed) => { const mat = linenMat.clone(); mat.color.setHex(hex); const p = makeTailoredCushion(w, h, d, seed); sMesh(p.geo, mat, x, y, z).rotation.set(...rot); sMesh(p.welt, weltMat, x, y, z).rotation.set(...rot); };
  for (const [i, dx] of [-0.72, 0, 0.72].entries()) addPad(dx, 0.395, 0.035, 0.73, 0.78, 0.185, [-Math.PI / 2, 0, (i - 1) * 0.008], 0xe6dac6, 8 + i * 11);
  for (const [dx, tilt, seed] of [[-0.72, -0.035, 3], [-0.01, 0.012, 18], [0.71, 0.048, 12]]) addPad(dx, 0.68, -0.19, 0.745, 0.525, 0.225, [-0.196, tilt * 0.45, tilt], 0xe8dcc4, seed);
  addPad(0.83, 0.635, -0.008, 0.41, 0.40, 0.17, [-0.35, -0.25, -0.21], 0x9c5a3e, 22);
  addPad(-0.68, 0.57, 0.025, 0.50, 0.26, 0.145, [-0.37, 0.17, 0.05], 0x626d54, 11);

  const tShape = new THREE.Shape(), tw = 0.74, td = 0.38, tr = 0.24;
  tShape.moveTo(-tw + tr, -td); tShape.lineTo(tw - tr, -td); tShape.quadraticCurveTo(tw, -td, tw, -td + tr); tShape.lineTo(tw, td - tr); tShape.quadraticCurveTo(tw, td, tw - tr, td); tShape.lineTo(-tw + tr, td); tShape.quadraticCurveTo(-tw, td, -tw, td - tr); tShape.lineTo(-tw, -td + tr); tShape.quadraticCurveTo(-tw, -td, -tw + tr, -td);
  const topGeo = new THREE.ExtrudeGeometry(tShape, { depth: 0.055, bevelEnabled: true, bevelSize: 0.013, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 24 }); topGeo.rotateX(-Math.PI / 2);
  const coffeeGroup = new THREE.Group(); coffeeGroup.position.set(-1.65, 0.15, -2.78); coffeeGroup.rotation.y = -0.10; archInteriorGroup.add(coffeeGroup);
  const cTop = new THREE.Mesh(topGeo, travertineMat); cTop.position.set(0, 0.34, 0); cTop.castShadow = cTop.receiveShadow = true; coffeeGroup.add(cTop);
  for (const ox of [-0.42, 0.42]) { const foot = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.33, 0.46, 4, 0.028), travertineMat); foot.position.set(ox, 0.165, 0); coffeeGroup.add(foot); }
  const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.06, 0.014], [0.095, 0.032], [0.14, 0.056], [0.152, 0.072], [0.146, 0.078], [0.132, 0.066], [0.075, 0.038], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 48), new THREE.MeshPhysicalMaterial({ color: 0x868074, roughness: 0.42, clearcoat: 0.18, clearcoatRoughness: 0.32 }));
  bowl.position.set(0.28, 0.398, 0.02); coffeeGroup.add(bowl);
  const book = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.038, 0.22, 3, 0.004), new THREE.MeshStandardMaterial({ color: 0x3b3832, roughness: 0.85 })); book.position.set(-0.26, 0.415, 0.04); book.rotation.y = 0.18; coffeeGroup.add(book);

  const islandGroup = new THREE.Group(); islandGroup.position.set(2.65, 0.13, -3.55); archInteriorGroup.add(islandGroup);
  const iBody = new THREE.Mesh(new RoundedBoxGeometry(2.85, 0.88, 0.96, 3, 0.012), charredMat); iBody.position.set(0, 0.44, 0); islandGroup.add(iBody);
  for (let i = 0; i < 34; i++) { const slat = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.84, 0.025), cedarMat); slat.position.set(-1.36 + i * 0.082, 0.44, 0.485); islandGroup.add(slat); }
  const iTop = new THREE.Mesh(new RoundedBoxGeometry(2.96, 0.065, 1.06, 4, 0.015), travertineMat); iTop.position.set(0, 0.91, 0); islandGroup.add(iTop);
  const sinkBasinMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.38, metalness: 0.55 });
  const sinkRimMat = new THREE.MeshStandardMaterial({ color: 0x7a8086, roughness: 0.28, metalness: 0.78 });
  const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.032, 0.42), sinkBasinMat); sinkBasin.position.set(0.45, 0.934, 0.06); islandGroup.add(sinkBasin);
  const sinkRim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.008, 0.46), sinkRimMat); sinkRim.position.set(0.45, 0.946, 0.06); islandGroup.add(sinkRim);
  const sinkDrain = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.004, 16), blackSteelMat); sinkDrain.position.set(0.45, 0.951, 0.06); islandGroup.add(sinkDrain);
  const tapCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.024, 16), brushedBrassMat); tapCollar.position.set(0.45, 0.955, -0.20); islandGroup.add(tapCollar);
  const tapBody = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.09, 14), brushedBrassMat); tapBody.position.set(0.45, 1.00, -0.20); islandGroup.add(tapBody);
  islandGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.45, 1.02, -0.20), new THREE.Vector3(0.45, 1.26, -0.20), new THREE.Vector3(0.45, 1.32, -0.07), new THREE.Vector3(0.45, 1.19, 0.04)]), 24, 0.011, 10, false), brushedBrassMat));
  const tapAerator = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.018, 12), brushedBrassMat); tapAerator.position.set(0.45, 1.185, 0.042); islandGroup.add(tapAerator);
  const tapLever = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.085, 8), brushedBrassMat); tapLever.rotation.z = -Math.PI / 2.2; tapLever.position.set(0.505, 1.015, -0.20); islandGroup.add(tapLever);
  // Architectural bronze linear pendant with solid suspension rods into the cedar soffit
  const pendBar = new THREE.Mesh(new RoundedBoxGeometry(2.20, 0.048, 0.068, 2, 0.01), blackSteelMat); pendBar.position.set(0, 2.18, 0); islandGroup.add(pendBar);
  const pendTrim = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.016, 0.056), brushedBrassMat); pendTrim.position.set(0, 2.155, 0); islandGroup.add(pendTrim);
  const pendGlow = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.012, 0.034), coveMat); pendGlow.position.set(0, 2.145, 0); islandGroup.add(pendGlow);
  for (const sx of [-0.82, 0.82]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.04, 8), blackSteelMat); w.position.set(sx, 2.71, 0); islandGroup.add(w); }
  // 3 sleek oak & saddle-leather counter stools along the front of the island
  const stoolLeatherMat = new THREE.MeshStandardMaterial({ color: 0x6c4a32, roughness: 0.62 });
  for (const sx of [-0.84, 0.0, 0.84]) {
    const st = new THREE.Group(); st.position.set(sx, 0, 0.72); islandGroup.add(st);
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.055, 0.36, 3, 0.022), stoolLeatherMat); seat.position.y = 0.66; st.add(seat);
    const back = new THREE.Mesh(new RoundedBoxGeometry(0.40, 0.16, 0.045, 3, 0.018), stoolLeatherMat); back.position.set(0, 0.77, 0.16); st.add(back);
    for (const lx of [-0.15, 0.15]) for (const lz of [-0.13, 0.13]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.65, 8), sofaTimber); leg.position.set(lx, 0.325, lz); st.add(leg);
    }
    const footBar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.31, 8), blackSteelMat); footBar.rotation.z = Math.PI / 2; footBar.position.set(0, 0.22, -0.12); st.add(footBar);
  }

  // Sculpted architectural floor lamp with grounded dark-bronze plinth, solid stem, brass collar & closed linen drum
  const lampGroup = new THREE.Group(); lampGroup.position.set(-3.35, 0.13, -4.05); archInteriorGroup.add(lampGroup);
  const bronzeStemMat = new THREE.MeshStandardMaterial({ color: 0x221d18, roughness: 0.36, metalness: 0.76 });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.048, 28), bronzeStemMat); lampBase.position.y = 0.024; lampGroup.add(lampBase);
  const lampPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.08, 20), brushedBrassMat); lampPlinth.position.y = 0.08; lampGroup.add(lampPlinth);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 1.38, 16), bronzeStemMat); stem.position.y = 0.77; lampGroup.add(stem);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 16), brushedBrassMat); collar.position.y = 1.33; lampGroup.add(collar);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0xddd2c0, emissive: 0xdca058, emissiveIntensity: 0.14, roughness: 0.94 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.32, 28, 1, false), shadeMat); shade.position.y = 1.50; lampGroup.add(shade);
  const lampDiffuser = new THREE.Mesh(new THREE.CircleGeometry(0.23, 24), new THREE.MeshBasicMaterial({ color: 0xffe4b8 })); lampDiffuser.rotation.x = Math.PI / 2; lampDiffuser.position.y = 1.345; lampGroup.add(lampDiffuser);
  const lampPool = new THREE.PointLight(0xffcb8c, 1.4, 4.5, 1.8); lampPool.position.y = 1.28; lampGroup.add(lampPool);

  // Original sculpted NZ oak & natural linen lounge chair (zero external GLB)
  const originalChair = buildOriginalLoungeChair(sofaTimber, linenMat, weltMat, brushedBrassMat, interiorHit);
  originalChair.position.set(0.32, 0.145, -2.62);
  originalChair.rotation.y = -2.18;
  archInteriorGroup.add(originalChair);
  // Subtle Room-at-Dawn contact grounding beneath primary interior pieces
  addContactShadow(archInteriorGroup, 2.95, 1.35, -1.75, 0.168, -4.25);
  addContactShadow(archInteriorGroup, 1.65, 1.02, -1.65, 0.168, -2.78);
  addContactShadow(archInteriorGroup, 1.15, 1.15, 0.32, 0.168, -2.62);
  addContactShadow(archInteriorGroup, 3.35, 1.45, 2.65, 0.136, -3.55);

  // Lazy-load Franklin (3.6 MB) only when the camera nears the pavilion interior
  let franklinGroup = null, franklinBaseScale = 1, franklinBaseY = 0.16, franklinLoading = false;
  const ensureFranklinLoaded = () => {
    if (franklinLoading) return franklinLoading;
    franklinLoading = gltfLoader.loadAsync(ASSET_BASE + 'living-room-dog.glb').then((dogGltf) => {
      const dog = dogGltf.scene, dbb = new THREE.Box3().setFromObject(dog), dScale = 0.34 / Math.max(0.01, dbb.getSize(new THREE.Vector3()).y);
      const franklinHit = { label: 'Franklin · WebGPU Fur Showcase', path: '/manu/franklin-dachshund-fur.html' };
      dog.traverse(n => { if (n.isMesh) { n.castShadow = !isMobile; n.receiveShadow = true; n.userData.showcase = franklinHit; } });
      applyFranklinVolumetricFur(dog, sunVec, isMobile ? 4 : 10);
      dog.scale.setScalar(dScale); dog.rotation.y = 0.65; franklinBaseY = 0.165 - dbb.min.y * dScale;
      dog.position.set(-2.55, franklinBaseY, -2.35); archInteriorGroup.add(dog);
      franklinGroup = dog; franklinBaseScale = dScale;
    }).catch(() => {});
    return franklinLoading;
  };

  // Lazy-load Hyper-Realistic Nature Aquascape after Frame 1 (or when scrolling toward pavilion)
  let aquarium = { update: () => {} }, aquariumLoading = false;
  const aqHit = { label: 'Nature Aquascape Studio', path: '/nz-planting-studio/assembl-amano-aquarium-studio.html' };
  const ensureAquariumLoaded = () => {
    if (aquariumLoading) return aquariumLoading;
    aquariumLoading = true;
    if (false) {
      // journey: the wall tank shows a still of the planted aquarium; the page hands over to the live tank as the camera pushes in
      const g = new THREE.Group(); g.position.set(-1.65, 1.62, -6.04);
      const W = 2.85, H = 1.18, tex = new THREE.TextureLoader().load('/journey2/tank.webp'); tex.colorSpace = THREE.SRGBColorSpace;
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, color: 0xf2f6ff }));
      pic.position.z = 0.36; g.add(pic);
      const trim = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.4, metalness: 0.8 });
      for (const [w, h, x, y] of [[W + 0.08, 0.04, 0, H / 2 + 0.02], [W + 0.08, 0.04, 0, -H / 2 - 0.02], [0.04, H, -W / 2 - 0.02, 0], [0.04, H, W / 2 + 0.02, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), trim); b.position.set(x, y, 0.37); g.add(b); }
      const sheen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.08, roughness: 0.03, metalness: 0.1, depthWrite: false }));
      sheen.position.z = 0.385; g.add(sheen);
      archWallsGroup.add(g); g.traverse(n => { if (n.isMesh) n.userData.showcase = aqHit; });
      return;
    }
    return (aquariumLoading = buildPhotorealAquarium(archWallsGroup, new THREE.Vector3(-1.65, 1.62, -6.04)).then((aq) => {
      aquarium = aq;
      aq.group.traverse(n => { if (n.isMesh) n.userData.showcase = aqHit; });
    }).catch((e) => console.warn('Aquarium load:', e)));
  };
  if (!isMobile) setTimeout(ensureAquariumLoaded, 2200);

  await HOST.yield("// === INFINITY POOL WITH KATE'S WORLEY CAUSTICS");
  // === INFINITY POOL WITH KATE'S WORLEY CAUSTICS (clickable -> Pool Configurator!) ===
  const poolHit = { label: 'Architectural Pool Configurator', path: '/nz-planting-studio/assembl-pool-configurator.html' };
  // Pool sits cleanly in front of deck (z = 3.33..7.43, coping flush at z = 2.97..3.33, ZERO overlap with deck!)
  const poolX = -1.65, poolZ = 5.38, poolW = 9.4, poolD = 4.10, poolDepth = 1.48;
  const tileMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.24, metalness: 0.14 });
  const pw = positionWorld;
  const grout = sin(pw.x.mul(54.0)).abs().smoothstep(0.05, 0.14).mul(sin(pw.z.mul(54.0)).abs().smoothstep(0.05, 0.14));
  const depth = clamp(float(-0.10).sub(pw.y), 0.0, 1.6);
  const absorb = vec3(float(1.0).sub(depth.mul(0.50)).clamp(0.12, 1.0), float(1.0).sub(depth.mul(0.20)).clamp(0.46, 1.0), float(1.0).sub(depth.mul(0.08)).clamp(0.72, 1.0));
  tileMat.colorNode = mix(vec3(0.010, 0.048, 0.075), vec3(0.022, 0.155, 0.215), grout).mul(absorb);

  const causticMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  causticMat.colorNode = Fn(() => {
    const st = uv().mul(vec2(poolW, poolD).mul(2.55));
    const a = mx_worley_noise_float(vec3(st.x, st.y, time.mul(0.32)));
    const b = mx_worley_noise_float(vec3(st.x.mul(1.37).add(3.1), st.y.mul(1.37).sub(1.7), time.mul(0.41).add(5.0)));
    const ca = smoothstep(0.38, 0.80, a), cb = smoothstep(0.38, 0.80, b);
    const c = pow(ca.mul(cb), 1.8).mul(1.35).add(ca.add(cb).mul(0.06));
    return vec3(0.48, 0.86, 0.96).mul(c).mul(0.55);
  })();

  const poolFloor = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD), tileMat);
  poolFloor.rotation.x = -Math.PI / 2; poolFloor.position.set(poolX, -poolDepth, poolZ); poolFloor.userData.showcase = poolHit; archBaseGroup.add(poolFloor);
  const causticFloor = new THREE.Mesh(new THREE.PlaneGeometry(poolW * 0.97, poolD * 0.95), causticMat);
  causticFloor.rotation.x = -Math.PI / 2; causticFloor.position.set(poolX, -poolDepth + 0.015, poolZ); causticFloor.renderOrder = 2; causticFloor.userData.showcase = poolHit; archBaseGroup.add(causticFloor);
  const addPoolWall = (w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tileMat); m.position.set(x, y, z); m.rotation.y = ry; m.userData.showcase = poolHit; archBaseGroup.add(m); };
  addPoolWall(poolW, poolDepth, poolX, -poolDepth / 2, poolZ - poolD / 2, 0);
  addPoolWall(poolW, poolDepth, poolX, -poolDepth / 2, poolZ + poolD / 2, Math.PI);
  addPoolWall(poolD, poolDepth, poolX - poolW / 2, -poolDepth / 2, poolZ, Math.PI / 2);
  addPoolWall(poolD, poolDepth, poolX + poolW / 2, -poolDepth / 2, poolZ, -Math.PI / 2);
  for (let s = 0; s < 3; s++) { const st = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 0.38), tileMat); st.position.set(poolX + poolW / 2 - 1.12, -0.34 - s * 0.26, poolZ - poolD / 2 + 0.24 + s * 0.38); st.userData.showcase = poolHit; archBaseGroup.add(st); }
  // Elite Pool features: submerged Baja sun-shelf, honed basalt zero-edge infinity weir, recessed cyan underwater LED strip
  const bajaShelf = addBoxTo(archBaseGroup, 2.20, 1.10, poolD - 0.16, tileMat, poolX - poolW / 2 + 1.15, -0.93, poolZ); bajaShelf.userData.showcase = poolHit;
  const basaltWeirMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.18, metalness: 0.12 });
  addBoxTo(archBaseGroup, poolW + 0.72, 0.14, 0.36, travertineMat, poolX, -0.02, poolZ - poolD / 2 - 0.18).userData.showcase = poolHit;
  addBoxTo(archBaseGroup, 0.36, 0.14, poolD + 0.36, travertineMat, poolX - poolW / 2 - 0.18, -0.02, poolZ).userData.showcase = poolHit;
  addBoxTo(archBaseGroup, 0.36, 0.14, poolD + 0.36, travertineMat, poolX + poolW / 2 + 0.18, -0.02, poolZ).userData.showcase = poolHit;
  addBoxTo(archBaseGroup, poolW + 0.32, 1.55, 0.22, basaltWeirMat, poolX, -0.88, poolZ + poolD / 2 + 0.10).userData.showcase = poolHit;
  const ledStripMat = new THREE.MeshBasicMaterial({ color: 0x3ad8e8 });
  const poolLed = new THREE.Mesh(new THREE.BoxGeometry(poolW - 0.24, 0.024, 0.032), ledStripMat); poolLed.position.set(poolX, -0.18, poolZ - poolD / 2 + 0.03); poolLed.userData.showcase = poolHit; archBaseGroup.add(poolLed);
  // Fill the gap between the pool shell and the terrain cut cleanly
  {
    const x0 = -7.3, x1 = 3.95, z0 = 2.6, z1 = 7.9, top = -0.05, hgt = 3.3, cy = top - hgt / 2;
    const px0 = poolX - poolW / 2 - 0.01, px1 = poolX + poolW / 2 + 0.01, pz0 = poolZ - poolD / 2 - 0.01, pz1 = poolZ + poolD / 2 + 0.01;
    addBoxTo(archBaseGroup, px0 - x0, hgt, z1 - z0, travertineMat, (x0 + px0) / 2, cy, (z0 + z1) / 2);
    addBoxTo(archBaseGroup, x1 - px1, hgt, z1 - z0, travertineMat, (px1 + x1) / 2, cy, (z0 + z1) / 2);
    addBoxTo(archBaseGroup, px1 - px0, hgt, pz0 - z0, travertineMat, poolX, cy, (z0 + pz0) / 2);
    addBoxTo(archBaseGroup, px1 - px0, hgt, z1 - pz1, travertineMat, poolX, cy, (pz1 + z1) / 2);
  }

  const waterMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const rip1 = sin(pw.x.mul(3.4).add(pw.z.mul(2.2)).add(time.mul(2.1))).mul(0.009);
  const rip2 = cos(pw.z.mul(4.1).sub(pw.x.mul(2.7)).add(time.mul(1.75))).mul(0.006);
  waterMat.positionNode = positionLocal.add(vec3(0, 0, rip1.add(rip2)));
  const wdx = cos(pw.x.mul(3.4).add(pw.z.mul(2.2)).add(time.mul(2.1))).mul(0.036).add(sin(pw.z.mul(6.8).sub(pw.x.mul(4.3)).add(time.mul(2.8))).mul(0.022));
  const wdz = sin(pw.z.mul(4.1).sub(pw.x.mul(2.7)).add(time.mul(1.75))).mul(-0.036).add(cos(pw.x.mul(6.2).add(pw.z.mul(5.1)).sub(time.mul(2.4))).mul(0.022));
  const wN = normalize(vec3(wdx.negate(), float(1.0), wdz.negate())), wV = normalize(cameraPosition.sub(pw));
  const wF = float(0.05).add(float(0.95).mul(pow(float(1.0).sub(max(dot(wN, wV), 0.0)), 4.0)));
  const wR = reflect(wV.negate(), wN), wSky = mix(skyHorizU, skyMidU, clamp(wR.y.mul(1.6), 0.0, 1.0));
  const wH = normalize(sunVec.add(wV)), wSpec = pow(max(dot(wN, wH), 0.0), 200.0).mul(3.0);
  const poolBase = mix(vec3(0.02, 0.22, 0.30), vec3(0.03, 0.32, 0.42), duskU);
  waterMat.colorNode = mix(poolBase, wSky, clamp(wF.mul(0.88), 0.12, 0.90)).add(cloudWarmU.mul(wSpec)).add(vec3(0.06, 0.42, 0.54).mul(duskU.mul(0.24)));
  waterMat.opacityNode = clamp(float(0.24).add(wF.mul(0.62)).add(wSpec.mul(0.24)), 0.24, 0.88);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD, 64, 36), waterMat);
  waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.set(poolX, -0.11, poolZ); waterMesh.userData.showcase = poolHit; archBaseGroup.add(waterMesh);

  const fenceGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xdff4fa, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const spigotMat = new THREE.MeshStandardMaterial({ color: 0xcfd4d8, roughness: 0.22, metalness: 0.92 });
  for (let i = 0; i < 3; i++) {
    const gz = 2.95 + i * 1.48;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.015, 1.22, 1.42), fenceGlassMat); panel.position.set(3.45, 0.62, gz); archGlassGroup.add(panel);
    for (const dz of [-0.46, 0.46]) { const spig = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.045), spigotMat); spig.position.set(3.45, 0.08, gz + dz); archBaseGroup.add(spig); }
  }
  for (const lz of [1.95, 3.35]) {
    const lg = new THREE.Group(); lg.position.set(4.85, 0.13, lz); lg.rotation.y = -Math.PI / 2; archInteriorGroup.add(lg);
    lg.add(new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.08, 1.92, 3, 0.02), sofaTimber));
    const matL = new THREE.Mesh(new RoundedBoxGeometry(0.70, 0.09, 1.32, 4, 0.03), linenMat); matL.position.set(0, 0.08, 0.26); lg.add(matL);
    const backL = new THREE.Mesh(new RoundedBoxGeometry(0.70, 0.09, 0.62, 4, 0.03), linenMat); backL.position.set(0, 0.24, -0.64); backL.rotation.x = 0.52; lg.add(backL);
    addContactShadow(archInteriorGroup, 2.25, 1.05, 4.85, 0.126, lz);
  }

  await HOST.yield("// === KATE'S DESIGNED NZ NATIVE COASTAL & DUNE ");
  // === KATE'S DESIGNED NZ NATIVE COASTAL & DUNE PLANTING (clickable -> Landscape, Garden & Pool Pro!) ===
  // Delicate Kōwhai framing trees + Nīkau + Ponga (kept cleanly outside camera & pool sightline corridors!)
  const gardenGroup = new THREE.Group(); scene.add(gardenGroup);
  const gardenHit = { label: 'Landscape, Garden & Pool Pro', path: '/nz-planting-studio/assembl-landscape-pool-pro.html' };
  const barkTex = loadTex('pohutukawa-bark.webp', 2, 2, true);
  const barkNorm = loadTex('pohutukawa-bark-n.webp', 2, 2, false);
  for (const plant of Object.values(NZ_NATIVE_SPECIES)) { SPECIES_CACHE.set(plant.id, buildSpeciesGeometry(plant)); await HOST.yield('species ' + plant.id); }
  await HOST.yield("const planting = new CoastalPlantingEngine(garde");
  const planting = new CoastalPlantingEngine(gardenGroup, groundHeight, sunDir, barkTex, barkNorm, !isMobile);
  // Back layer: broad pōhutukawa and nīkau; mid layer: kōwhai, tī kōuka, ponga; the beds below fill the front with low drifts
  planting.addFeatureGroup('pohutukawa', [[11.0, -3.6, 1.12], [-10.6, -4.2, 1.08], [3.8, -9.0, 0.98]]);
  planting.addFeatureGroup('kowhai', [[9.7, 1.8, 1.12], [-9.7, -0.6, 1.08], [10.9, 5.4, 0.96]]);
  planting.addFeatureGroup('tikouka', [[8.0, -1.0, 1.05], [-8.3, 3.8, 0.98], [-4.6, -8.6, 1.02], [-0.6, -9.2, 0.9], [6.4, -8.4, 0.95]]);
  planting.addFeatureGroup('ponga', [[8.3, -4.2, 1.0], [-8.4, -2.6, 0.98], [8.9, 3.9, 0.9]]);
  planting.addFeatureGroup('nikau', [[9.6, -6.0, 1.04], [7.6, -6.6, 0.92], [-9.0, -6.0, 1.00]]);
  // Coastal sanctuary beds framing house flanks & rear
  planting.createBed([{ x: 6.8, z: -5.4 }, { x: 12.2, z: -5.0 }, { x: 12.0, z: 7.4 }, { x: 6.9, z: 7.2 }], COASTAL_COMPOSITION, 1.0, 0.72, 19);
  planting.createBed([{ x: -11.6, z: -5.4 }, { x: -7.0, z: -5.2 }, { x: -7.0, z: 7.4 }, { x: -11.4, z: 7.2 }], COASTAL_COMPOSITION, 1.0, 0.72, 37);
  planting.createBed([{ x: -8.0, z: -10.2 }, { x: 7.2, z: -10.2 }, { x: 7.0, z: -6.9 }, { x: -7.8, z: -6.9 }], COASTAL_COMPOSITION, 0.95, 0.72, 71);
  await HOST.yield("if (EMBED) {");
  if (EMBED) {
    // Garden in bloom along the approach: pōhutukawa and kōwhai framing both flanks cleanly clear of the pool & camera path
    planting.addFeatureGroup('pohutukawa', [[-7.6, 12.8, 1.14], [11.2, 17.6, 1.16], [-8.6, 21.0, 1.06]]);
    planting.addFeatureGroup('kowhai', [[10.6, 10.2, 0.92], [-6.6, 17.0, 1.08], [7.2, 22.0, 1.06], [-7.4, 10.4, 1.02]]);
    planting.addFeatureGroup('tikouka', [[5.6, 20.2, 1.0]]);
    planting.addFeatureGroup('ponga', [[-9.8, 15.2, 1.05], [10.6, 12.6, 1.0]]);
    // r9: more trees framing the view. The light species (tī kōuka, nīkau, ponga) go everywhere;
    // the leaf-heavy pōhutukawa and kōwhai extras are for wide screens only, so phones stay light.
    planting.addFeatureGroup('tikouka', [[-4.2, 19.6, 1.08], [-5.1, 20.7, 0.86], [6.7, 18.8, 0.84], [8.6, 14.6, 1.02], [-10.4, 9.4, 0.95]]);
    planting.addFeatureGroup('nikau', [[-10.2, 18.2, 1.02], [9.4, 20.6, 0.96], [-10.6, 12.2, 0.92], [12.0, 14.8, 0.98]]);
    planting.addFeatureGroup('ponga', [[6.2, 15.8, 0.92], [-4.8, 14.4, 0.88], [-3.6, 22.4, 0.9]]);
    if (!isMobile) {
      planting.addFeatureGroup('kowhai', [[-10.6, 23.0, 1.06], [11.8, 22.6, 1.0]]);
      planting.addFeatureGroup('pohutukawa', [[12.2, 11.8, 0.98]]);
    }
    planting.createBed([{ x: -11.2, z: 8.6 }, { x: -2.2, z: 8.6 }, { x: -1.8, z: 23.5 }, { x: -11.0, z: 23.5 }], BLOOM_COMPOSITION, 0.52, 0.72, 53);
    planting.createBed([{ x: 3.4, z: 8.8 }, { x: 12.6, z: 8.8 }, { x: 12.4, z: 23.5 }, { x: 3.6, z: 23.5 }], BLOOM_COMPOSITION, 0.52, 0.72, 89);
  } else {
  planting.createBed([{ x: -10.5, z: 8.2 }, { x: 11.5, z: 8.2 }, { x: 12.0, z: 14.5 }, { x: -10.0, z: 14.5 }], DUNE_DRIFT_COMPOSITION, 1.05, 0.75, 53);
  planting.createBed([{ x: -9.5, z: 15.2 }, { x: 10.5, z: 15.2 }, { x: 10.0, z: 22.5 }, { x: -9.0, z: 22.5 }], DUNE_DRIFT_COMPOSITION, 0.82, 0.78, 89);
  }
  await HOST.yield("planting.syncInstances();");
  planting.syncInstances();
  await HOST.yield("if (EMBED) {");
  if (EMBED) {
    // instanced dahlia & wildflower coastal meadow along the curving stone path, optimised counts for silky 60fps
    const pathX = (z) => 0.35 + Math.sin(z * 0.16) * 0.72;
    const md = buildMeadow({ region: { x0: -13, x1: 13.5, z0: -9.5, z1: 27.0 }, groundFn: groundHeight, sunDir, seed: 11, count: isMobile ? 3800 : 7500,
      keep: (x, z) => !(HOST.garden && z > 8.6) && !(x > -8.0 && x < 7.2 && z > -7.6 && z < 8.6) && !(Math.abs(x - pathX(z)) < 1.15 && z > 8.4) && groundHeight(x, z) > -0.5 });
    gardenGroup.add(md.group);
  }
  gardenGroup.traverse(n => { if (n.isMesh) n.userData.showcase = gardenHit; });

  // Exclude grass directly on stepping pads so blades never poke through the honed stone
  const stepPads = [];
  if (EMBED && !HOST.garden) { for (let z = 25.2; z >= 9.6; z -= 1.35) stepPads.push([0.35 + Math.sin(z * 0.16) * 0.72, z]); }
  const isGrassExcluded = (x, z) => {
    if (x > -7.0 && x < 6.9 && z > -6.8 && z < 7.6) return true;
    if (z > 9.5 && !EMBED) return true;
    if (HOST.garden && HOST.garden.noGrass(x, z)) return true; // Keep foreground coastal dunes pure golden sand + native dune drifts!
    if (EMBED && z > 8.2 && Math.abs(x - (0.35 + Math.sin(z * 0.16) * 0.72)) > 2.6) return true;
    for (const [sx, sz] of stepPads) if (Math.abs(x - sx) < 0.54 && Math.abs(z - sz) < 0.34) return true;
    for (const b of planting.beds) if (pointInPolygon(x, z, b.points)) return true;
    return false;
  };
  await HOST.yield("buildFineGrassField(gardenGroup, groundHeight, i");
  buildFineGrassField(gardenGroup, groundHeight, isGrassExcluded, sunDir, isMobile ? (EMBED ? 1800 : 1000) : (EMBED ? 3200 : 2000));
  await HOST.yield("buildCushionMoss(gardenGroup, groundHeight, HOST");
  buildCushionMoss(gardenGroup, groundHeight, HOST.garden ? [] : [[7.2, 4.9, 1.5, 30], [8.1, 3.6, 1.1, 20], [-9.8, 2.5, 1.6, 30], [-8.2, 5.4, 1.2, 22]]);

  // Proper Meshed, Rigged Manu Birds (Tūī, Kōtare, Pīwakawaka) flying gracefully over the coastal dunes & pavilion!
  const perchPoint = new THREE.Vector3(8.5, 2.55, 2.2);
  const manuHit = { label: 'Native NZ birds', path: '/manu/' };
  let flock = { update: () => {} };
  try {
    if (HOST.birds) flock = buildManuFlock(perchPoint);
    if (flock.root) { flock.root.traverse(n => { if (n.isMesh) n.userData.showcase = manuHit; }); scene.add(flock.root); }
  } catch (e) { console.warn('Flock init:', e); }

  buildGoldenLightShafts(scene);

  await HOST.yield("// === INTERACTIVE 3D SHOWCASE HOTSPOT PINS + RA");
  // === INTERACTIVE 3D SHOWCASE HOTSPOT PINS + RAYCASTING ===
  const hotspotLayer = document.getElementById('scene-hotspots');
  const hoverTip = document.getElementById('scene-hover-tip');
  const HOTSPOTS = [
    { label: 'Coastal Dunes', path: '/nz-planting-studio/mangawhai-spit-dunes.html', pos: new THREE.Vector3(-1.5, 1.2, 14.5), minS: 0.0, maxS: 0.28 },
    { label: 'Garden & Planting', path: '/nz-planting-studio/assembl-landscape-pool-pro.html', pos: new THREE.Vector3(8.6, 1.4, 2.8), minS: 0.14, maxS: 0.74 },
    { label: 'Pool Configurator', path: '/nz-planting-studio/assembl-pool-configurator.html', pos: new THREE.Vector3(-1.65, 0.45, 4.65), minS: 0.36, maxS: 0.78 },
    { label: 'Yacht Configurator', path: '/architecture/yacht-configurator.html', pos: new THREE.Vector3(-26.5, -1.8, 6.5), minS: 0.0, maxS: 0.72 },
    { label: 'Nature Aquascape', path: '/nz-planting-studio/assembl-amano-aquarium-studio.html', pos: new THREE.Vector3(-1.65, 1.75, -5.85), minS: 0.74, maxS: 1.0 },
    { label: 'Interiors & Textiles', path: '/architecture/interior-textiles-studio.html', pos: new THREE.Vector3(-1.75, 0.78, -3.5), minS: 0.74, maxS: 1.0 }
  ];
  const pinEls = HOTSPOTS.map((h) => {
    const a = document.createElement('a');
    a.className = 'scene-pin';
    a.href = LAB_ORIGIN + h.path;
    a.target = '_blank';
    a.rel = 'noopener';
    a.innerHTML = `<span>${h.label}</span><span class="pin-arrow">↗</span>`;
    if (hotspotLayer) hotspotLayer.appendChild(a);
    return { ...h, el: a };
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hoveredShowcase = null, pointerDownPos = { x: 0, y: 0 };
  const findShowcase = (obj) => { let o = obj; while (o) { if (o.userData && o.userData.showcase) return o.userData.showcase; o = o.parent; } return null; };
  const pickTargets = [yacht.root, archBaseGroup, archWallsGroup, archInteriorGroup, gardenGroup];

  canvas.addEventListener('pointerdown', (e) => { pointerDownPos = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointermove', (e) => {
    px = (e.clientX / window.innerWidth - 0.5) * 2;
    py = (e.clientY / window.innerHeight - 0.5) * 2;
    ndc.set(px, -py);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickTargets, true);
    hoveredShowcase = hits.length ? findShowcase(hits[0].object) : null;
    canvas.style.cursor = hoveredShowcase ? 'pointer' : 'default';
    if (hoverTip) {
      if (hoveredShowcase) {
        hoverTip.textContent = `${hoveredShowcase.label} ↗`;
        hoverTip.style.left = `${e.clientX}px`;
        hoverTip.style.top = `${e.clientY}px`;
        hoverTip.style.opacity = '1';
      } else {
        hoverTip.style.opacity = '0';
      }
    }
  }, { passive: true });
  canvas.addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 8) return;
    if (hoveredShowcase) window.open(LAB_ORIGIN + hoveredShowcase.path, '_blank', 'noopener');
  });

  await HOST.yield("// === SCROLL CHOREOGRAPHY: Coastal Sand Dunes F");
  // === SCROLL CHOREOGRAPHY: Coastal Sand Dunes Fly-In -> Flying Manu & Delicate Kōwhai -> House Builds Itself -> Pool, Garden & Yacht -> Interior, Fireplace & Aquascape ===
  const camPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.8, 3.3, 24.5),    // Opening low over golden coastal sand dunes / garden approach
    new THREE.Vector3(-2.4, 3.8, 15.2),   // Gliding past coastal drifts & framing kōwhai/pōhutukawa
    new THREE.Vector3(6.6, 4.9, 9.8),     // Elevated architectural reveal (house builds itself from floor plan)
    new THREE.Vector3(5.6, 2.35, 9.2),    // Clean hero angle: fire pit terrace, turquoise caustic pool, deck & pavilion
    new THREE.Vector3(1.55, 1.55, -0.45)  // Inside the pavilion: indoor fireplace, piled wool rug, Franklin & aquascape
  ], false, 'centripetal');

  const lookPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.4, 1.5, 3.5),
    new THREE.Vector3(-1.4, 2.0, 1.2),
    new THREE.Vector3(-0.6, 1.3, -2.8),
    new THREE.Vector3(-1.1, 0.95, 2.4),
    new THREE.Vector3(-2.15, 1.22, -4.8)
  ], false, 'centripetal');

  // Review-only camera override: ?shot=x,y,z,lx,ly,lz (used by the still-capture harness)
  const SHOT_CAM = (() => { const v = new URLSearchParams(location.search).get('shot'); if (!v) return null; const n = v.split(',').map(Number); return n.length === 6 && n.every(Number.isFinite) ? [n.slice(0, 3), n.slice(3)] : null; })();
  if (SHOT_CAM) { ensureAquariumLoaded(); }
  let targetScroll = 0, smoothScroll = 0, px = 0, py = 0, spx = 0, spy = 0;
  const readScroll = () => Math.max(0, Math.min(1, (window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)) / 0.80));
  let embedPaused = false;
  await HOST.yield("if (EMBED) {");
  if (EMBED) {
    window.addEventListener('message', (e) => {
      if (e.origin !== location.origin || !e.data) return;
      if (e.data.type === 'assembl-house-t') { const v = Number(e.data.t); if (Number.isFinite(v)) targetScroll = Math.max(0, Math.min(1, v)); if (e.data.jump) smoothScroll = targetScroll; }
      if (e.data.type === 'assembl-house-pause') { const was = embedPaused; embedPaused = !!e.data.paused; if (was && !embedPaused) smoothScroll = targetScroll; }   // back from a pause: start where the page is, no catching up
      if (e.data.type === 'assembl-house-mood' && MOODS[e.data.mood]) {
        targetMood = e.data.mood;
        if (e.data.jump) {
          const Mj = MOODS[targetMood];
          curMood.sun.copy(Mj.sun); curMood.sunCol.copy(Mj.sunCol); curMood.sunInt = Mj.sunInt;
          curMood.hemiSky.copy(Mj.hemiSky); curMood.hemiGnd.copy(Mj.hemiGnd); curMood.hemiInt = Mj.hemiInt;
          curMood.rimCol.copy(Mj.rimCol); curMood.rimInt = Mj.rimInt; curMood.fog.copy(Mj.fog); curMood.exp = Mj.exp;
          curMood.skyH.copy(Mj.skyH); curMood.skyM.copy(Mj.skyM); curMood.skyZ.copy(Mj.skyZ);
          curMood.haze.copy(Mj.haze); curMood.cldW.copy(Mj.cldW); curMood.cldS.copy(Mj.cldS); curMood.dusk = Mj.dusk;
        }
      }
    });
  } else window.addEventListener('scroll', () => { targetScroll = readScroll(); }, { passive: true });


  const heroOv = document.getElementById('hero-overlay'), beatCan = document.getElementById('beat-canopy'), beatBuild = document.getElementById('beat-build'), beatPool = document.getElementById('beat-pool'), beatInt = document.getElementById('beat-interior'), progFill = document.getElementById('scroll-progress-fill'), hint = document.getElementById('scroll-hint');
  const chapterBtns = [...document.querySelectorAll('.chapter-btn')];
  chapterBtns.forEach(btn => btn.addEventListener('click', () => {
    const frac = parseFloat(btn.dataset.scroll || '0');
    const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: frac * 0.80 * maxY, behavior: 'smooth' });
  }));
  const jump = document.getElementById('nav-tools-btn');
  if (jump) jump.addEventListener('click', e => { e.preventDefault(); document.getElementById('tools-showcase')?.scrollIntoView({ behavior: 'smooth' }); });

  const rng = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const beatWin = (v, inA, inB, outA, outB) => easeOut(rng(v, inA, inB)) * (1 - rng(v, outA, outB));
  const setBeat = (el, v) => { if (!el) return; const c = Math.max(0, Math.min(1, v)); el.style.opacity = c.toFixed(3); el.style.transform = `translate3d(0,${((1 - c) * 18).toFixed(1)}px,0)`; el.style.pointerEvents = c > 0.35 ? 'auto' : 'none'; };

  await HOST.yield("// === ASSEMBLY (journey embed): every piece of ");
  // === ASSEMBLY (journey embed): every piece of the house has its own staggered, eased move into place ===
  // Everything here is a pure function of s (the page's scroll position), so it runs backwards exactly as it runs forwards.
  // BUILD_T is the one timetable, in s. The page's build meter (journey2/journey.js, BUILD) reads the same numbers: change both.
  // The stages overlap, so something is always moving: slab half down as the chapter opens (s 0.16), built by s 0.50.
  const BUILD_T = { pegs: [0.075, 0.115], strings: [0.09, 0.13], plan: [0.10, 0.155], base: [0.115, 0.20], walls: [0.16, 0.35], strike: [0.28, 0.34], planOut: [0.31, 0.39], glass: [0.29, 0.41], roof: [0.35, 0.48], inside: [0.42, 0.50] };
  const easeIO = (t) => t * t * (3 - 2 * t);
  const settle = (t) => 1 - Math.pow(1 - t, 3);   // glide in fast, settle slowly
  let assembly = null;
  // spread: how far the pieces' starts are staggered across the stage (each piece then takes the remaining 1 - spread,
  // so neighbours overlap). Pieces grow from nothing as they start to move, so none pops in whole.
  const makeAssembly = (group, mode, dist, key, spread = 0.55) => {
    const kids = [], known = new Set();
    const add = (c, k) => { known.add(c); kids.push({ o: c, p: c.position.clone(), sc: c.scale.clone(), k, i: 1 }); };
    for (const c of group.children) if (!c.isLight) add(c, key(c));
    kids.sort((a, b) => a.k - b.k);
    kids.forEach((c, i) => { c.i = kids.length > 1 ? i / (kids.length - 1) : 0; });
    return (T) => {
      // pieces that load later (aquarium, Franklin) join as the last pieces of their stage
      if (group.children.length > known.size) for (const o of group.children) if (!known.has(o) && !o.isLight) add(o, 1e9);
      for (const c of kids) {
        const x = rng(T, c.i * spread, c.i * spread + (1 - spread)), e = settle(x);
        c.o.visible = x > 0.002;
        if (!c.o.visible) continue;
        if (mode === 'grow') c.o.scale.copy(c.sc).multiplyScalar(Math.max(0.001, e));
        else {
          c.o.position.y = c.p.y + (mode === 'below' ? -1 : 1) * dist * (1 - e);
          // rising from under the ground hides itself; a piece landing from above grows as it comes down
          if (mode === 'above') c.o.scale.copy(c.sc).multiplyScalar(Math.max(0.001, easeIO(rng(x, 0, 0.5))));
        }
      }
    };
  };
  const makeAssemblies = () => ({
    base: makeAssembly(archBaseGroup, 'below', 1.4, (m) => m.position.z * -1, 0.45),
    walls: makeAssembly(archWallsGroup, 'below', 3.6, (m) => m.position.x + m.position.z * 0.15),
    glass: makeAssembly(archGlassGroup, 'below', 3.4, (m) => m.position.x),
    roof: makeAssembly(archRoofGroup, 'above', 2.6, (m) => m.position.x + m.position.y * 0.4),
    inside: makeAssembly(archInteriorGroup, 'grow', 0, (m) => m.position.x, 0.5)
  });

  const waterPos = new THREE.Vector3(), waterLook = new THREE.Vector3(), fwdH = new THREE.Vector3(), boatLookV = new THREE.Vector3();
  const buildPos = new THREE.Vector3(), buildLook = new THREE.Vector3(), gardenLook = new THREE.Vector3(), tankPos = new THREE.Vector3(-1.65, 1.62, isPortrait() ? -2.2 : -4.0), tankLook = new THREE.Vector3(-1.65, 1.62, -6.04);
  const clock = new THREE.Clock(), camPos = new THREE.Vector3(), lookPos = new THREE.Vector3(), projV = new THREE.Vector3();
  const heroPoster = document.getElementById('hero-poster');
  let firstFramePainted = false;
  targetScroll = EMBED ? Math.max(0, Math.min(1, Number(new URLSearchParams(location.search).get('t')) || 0)) : readScroll(); smoothScroll = targetScroll;

  const embedHotspots = EMBED ? [
    { id: 'garden', label: 'Landscape & Pool Studio', url: LAB_ORIGIN + '/nz-planting-studio/assembl-landscape-pool-pro.html', pos: new THREE.Vector3(-4.2, 1.0, 15.0), minS: 0.04, maxS: 0.22 },
    { id: 'yacht', label: 'Aotearoa 64 SMY · Yacht', url: LAB_ORIGIN + '/architecture/yacht-configurator.html', pos: new THREE.Vector3(-38.5, -0.2, -13.0), minS: 0.25, maxS: 0.72 },
    { id: 'pool', label: 'Pool Configurator', url: LAB_ORIGIN + '/nz-planting-studio/assembl-pool-configurator.html', pos: new THREE.Vector3(0.4, 0.25, 5.2), minS: 0.44, maxS: 0.74 },
    { id: 'arch', label: 'Plan-to-3D Architecture', url: LAB_ORIGIN + '/plan-studio/twins/drop/', pos: new THREE.Vector3(-0.6, 2.35, -2.5), minS: 0.38, maxS: 0.86 },
    { id: 'tank', label: 'Nature Aquascape', url: LAB_ORIGIN + '/nz-planting-studio/assembl-amano-aquarium-studio.html', pos: new THREE.Vector3(-1.65, 1.62, -5.6), minS: 0.74, maxS: 0.90 }
  ] : [];
  let lastPinSent = 0;

  // Journey embed: compile and upload every piece of the house, the set-out and the plan before the first frame. The page prewarms
  // this scene while the visitor is still in the cave, so walls, glazing, roof and fit-out do not stall the build the
  // first time each one comes into view. Compiled from the build vantage; visibility and camera are put back after.
  // Skip blocking 7-pass compileAsync pre-loop so the cave never stalls while the house loads

  HOST.expose({ yacht, rideBoat, rideWater, gardenGroup, planting, pav, archBaseGroup, archWallsGroup, archGlassGroup, archRoofGroup, archInteriorGroup, groundHeight, headland, ocean, sunLight, hemiLight, rimLight, setout, floorPlan, BUILD_T, ensureAquariumLoaded, ensureFranklinLoaded, sunVec, duskU, skyHorizU, skyMidU, skyZenithU, hazeColU, cloudWarmU, cloudShadowU });
  HOST.setUpdate(() => {
    const rawDt = clock.getDelta(), dt = Math.min(0.05, rawDt), t = clock.getElapsedTime();
    // Pause live 3D rendering when tab is hidden or hero is scrolled off screen
    // Smoothly interpolate live lighting mood (Morning / Golden Hour / Dusk)
    HOST.rig.fill(curMood);
    sunVec.value.copy(curMood.sun);
    skyHorizU.value.copy(curMood.skyH); skyMidU.value.copy(curMood.skyM); skyZenithU.value.copy(curMood.skyZ);
    hazeColU.value.copy(curMood.haze); cloudWarmU.value.copy(curMood.cldW); cloudShadowU.value.copy(curMood.cldS);
    duskU.value = curMood.dusk;
    sunLight.position.copy(curMood.sun).multiplyScalar(36);
    sunLight.color.copy(curMood.sunCol); sunLight.intensity = curMood.sunInt;
    hemiLight.color.copy(curMood.hemiSky); hemiLight.groundColor.copy(curMood.hemiGnd); hemiLight.intensity = curMood.hemiInt;
    rimLight.color.copy(curMood.rimCol); rimLight.intensity = curMood.rimInt;
    // Dusk architectural glow: warm interior lights, timber soffit wash, underwater turquoise pool illumination & superyacht saloon glow!
    const dAmt = curMood.dusk;
    loungeWarmLight.intensity = 4.0 + dAmt * 6.5;
    cedarWashLight.intensity = 2.2 + dAmt * 4.2;
    kitchenWarmLight.intensity = 2.4 + dAmt * 4.8;
    deckWarmLight.intensity = 0.4 + dAmt * 5.2;
    poolGlowLight.intensity = 0.2 + dAmt * 9.5;
    downlightMat.emissiveIntensity = 2.0 + dAmt * 3.5;
    if (yacht.setDusk) yacht.setDusk(dAmt);

    // journey embed: follow the page's scroll closely and in real time (a slow frame still lands where the scroll is),
    // so the build is tied to the scroll rather than trailing it; each piece's own easing gives the glide
    smoothScroll = HOST.houseS;
    spx += (px - spx) * (1 - Math.exp(-4 * dt)); spy += (py - spy) * (1 - Math.exp(-4 * dt));

    // Trigger lazy loads for interior aquarium and Franklin as user scrolls toward the house
    const s = smoothScroll;
    if (s > 0.30) ensureAquariumLoaded();
    if (s > 0.56) ensureFranklinLoaded();
    if (EMBED) {
      floorPlan.mesh.visible = false;
      if (setout) setout.group.visible = false;
      if (poolLid) poolLid.visible = false;
    } else {
    const planAlpha = beatWin(s, 0.28, 0.34, 0.48, 0.54);
    floorPlan.mat.opacity = planAlpha * 0.92;
    floorPlan.mesh.visible = planAlpha > 0.01;
    const inBuild = s > 0.29 && s < 0.54;
    const wallT = inBuild ? easeOut(rng(s, 0.34, 0.44)) : 1.0;
    const glassT = inBuild ? easeOut(rng(s, 0.39, 0.47)) : 1.0;
    const roofT = inBuild ? easeOut(rng(s, 0.43, 0.51)) : 1.0;
    archWallsGroup.scale.y = Math.max(0.001, wallT);
    archGlassGroup.scale.y = Math.max(0.001, glassT);
    archRoofGroup.position.y = (1 - roofT) * 2.2;
    archRoofGroup.visible = roofT > 0.02;
    archInteriorGroup.visible = wallT > 0.45;
    }

    // Gentle living idle animation on Franklin (breathing + soft head/body sway)
    if (franklinGroup) {
      const breath = 1.0 + Math.sin(t * 2.6) * 0.018;
      franklinGroup.scale.set(franklinBaseScale, franklinBaseScale * breath, franklinBaseScale);
      franklinGroup.rotation.y = 0.65 + Math.sin(t * 0.85) * 0.08;
    }

    flock.update(dt, t);
    aquarium.update(t);
    yacht.update(t);
    updateStackDolphin(t);
    updateOutdoorFire(t);
    updateIndoorFire(t);

    // Project interactive 3D showcase pins smoothly
    const vw = window.innerWidth, vh = window.innerHeight;
    for (const pin of pinEls) {
      const inRange = s >= pin.minS && s <= pin.maxS;
      projV.copy(pin.pos).project(camera);
      const onScreen = projV.z < 1.0 && Math.abs(projV.x) < 0.88 && Math.abs(projV.y) < 0.82;
      if (inRange && onScreen) {
        pin.el.style.left = `${(projV.x * 0.5 + 0.5) * vw}px`;
        pin.el.style.top = `${(-projV.y * 0.5 + 0.5) * vh}px`;
        pin.el.style.opacity = '1';
        pin.el.style.pointerEvents = 'auto';
      } else {
        pin.el.style.opacity = '0';
        pin.el.style.pointerEvents = 'none';
      }
    }

    setBeat(heroOv, 1 - rng(s, 0.06, 0.15));
    setBeat(beatCan, beatWin(s, 0.16, 0.22, 0.29, 0.35));
    setBeat(beatBuild, beatWin(s, 0.35, 0.41, 0.49, 0.55));
    setBeat(beatPool, beatWin(s, 0.56, 0.63, 0.72, 0.78));
    setBeat(beatInt, beatWin(s, 0.79, 0.85, 0.95, 1.00));

    const activeCh = s < 0.16 ? 0 : s < 0.55 ? 1 : s < 0.78 ? 2 : 3;
    chapterBtns.forEach((b, i) => b.classList.toggle('active', i === activeCh));
    if (hint) hint.style.opacity = String(Math.max(0, 1 - s * 10));
    if (progFill) progFill.style.transform = `scaleX(${Math.max(0.03, s).toFixed(4)})`;
    // Send projected interactive 3D tool hotspots to the parent homepage (at ~20Hz to stay ultra-lightweight)
    if (EMBED && window.parent !== window && t - lastPinSent > 0.05) {
      lastPinSent = t;
      const outPins = [];
      for (const hp of embedHotspots) {
        if (s < hp.minS || s > hp.maxS) continue;
        projV.copy(hp.pos).project(camera);
        if (projV.z < 1.0 && Math.abs(projV.x) < 0.84 && Math.abs(projV.y) < 0.78) {
          outPins.push({ id: hp.id, label: hp.label, url: hp.url, x: (projV.x * 0.5 + 0.5) * 100, y: (-projV.y * 0.5 + 0.5) * 100 });
        }
      }
      window.parent.postMessage({ type: 'assembl-house-pins', pins: outPins }, location.origin);
    }

    if (!firstFramePainted) {
      firstFramePainted = true;
      if (heroPoster) heroPoster.classList.add('is-live');
      if (EMBED && window.parent !== window) window.parent.postMessage({ type: 'assembl-house-ready' }, location.origin);
    }
  });
}


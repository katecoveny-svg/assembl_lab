import * as THREE from '../pavilion/vendor/three.webgpu.min.js';
import { GLTFLoader } from '../pavilion/vendor/GLTFLoader.js';
import { HDRLoader } from '../pavilion/vendor/HDRLoader.js';
import { RoundedBoxGeometry } from '../pavilion/vendor/RoundedBoxGeometry.js';
import { buildPhotorealAquarium } from './aquarium.js';
import { buildManuFlock } from './tui-manu.js';

const {
  Fn, vec2, vec3, float, sin, cos, pow, mix, clamp, smoothstep, max, dot,
  normalize, reflect, positionLocal, positionWorld, normalWorld, cameraPosition,
  time, uv, texture, attribute, uniform, mx_noise_float, mx_worley_noise_float
} = THREE.TSL;

const ASSET_BASE = '/pavilion/assets/';
const LAB_ORIGIN = 'https://' + 'lab.assembl.co.nz';

const LIVE_TOOLS = [
  { cat: 'arch', badge: 'Flagship · Outdoor Living', title: 'Landscape, Garden & Pool Pro', desc: 'Place pools, decks and sculpted NZ native planting on real sites with F9/AS1, HIRB & 2026 NZD pricing.', img: '/pavilion/assets/garden-arrival-wide.webp', path: '/nz-planting-studio/assembl-landscape-pool-pro.html' },
  { cat: 'arch', badge: 'Architecture v5', title: 'NZ Architectural House & Interiors', desc: 'Test cladding, roof profiles, sunlit room views and sloped-site framing with live LINZ parcels & HIRB.', img: '/img/flagship-arch.webp', path: '/architecture/nz-architecture-configurator.html' },
  { cat: 'worlds', badge: 'Marine Fleet', title: 'NZ Luxury Motor Yacht Fleet', desc: '4 Australasian hulls on live Open-Meteo Hauraki Gulf 3D Gerstner waves with cutaway interiors.', img: '/img/flagship-yacht.webp', path: '/architecture/yacht-configurator.html' },
  { cat: 'nature', badge: 'WebGPU TSL Plumage', title: 'Aotearoa Taonga WebGPU Atlas', desc: '10 native fauna specimens with 2,800+ shingled feathers, micro-scales and iridescent Pāua nacre.', img: '/img/flagship-taonga.webp', path: '/manu/taonga-atlas.html' },
  { cat: 'arch', badge: 'Pool Studio', title: 'Architectural Pool Configurator', desc: 'Custom pool geometry, LINZ land-fit, 35,000 L Building Act consent check and Worley caustics.', img: '/img/flagship-pool.webp', path: '/nz-planting-studio/assembl-pool-configurator.html' },
  { cat: 'nature', badge: 'Coastal Sanctuary', title: 'Mangawhai Spit & Tara iti', desc: 'Coastal dunes, fairy tern sanctuary and live WebGPU ocean waves.', img: '/pavilion/assets/gemini-coastal-wide.webp', path: '/nz-planting-studio/mangawhai-spit-dunes.html' },
  { cat: 'arch', badge: '2D → 3D · LINZ LiDAR', title: 'Plan Studio', desc: 'Drop a 2D PDF, PNG or IFC floor plan to land a 3D twin on LINZ 1 m LiDAR ground with NZBC checks.', img: '/img/flagship-plan-studio.webp', path: '/plan-studio/studio/' },
  { cat: 'worlds', badge: 'Live Civic Twin', title: 'Auckland Live', desc: 'Real-time 3D digital twin of Tāmaki Makaurau harbour, ferries and Auckland Transport telemetry.', img: '/pavilion/assets/auckland-live.webp', path: '/auckland/live/' }
];

function initTools() {
  const grid = document.getElementById('tools-grid');
  const openNav = document.getElementById('open-lab-nav');
  const openFoot = document.getElementById('open-lab-foot');
  if (openNav) openNav.href = LAB_ORIGIN + '/';
  if (openFoot) openFoot.href = LAB_ORIGIN + '/';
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

// === NZ NATIVE SPECIES DATA & COASTAL COMPOSITIONS (from nz-planting-studio/studio-src/src/data/nzPlants.js) ===
const NZ_NATIVE_SPECIES = {
  nikau: { id: 'nikau', archetype: 'nikauPalm', matureHeight: 4.1, matureSpread: 2.2, foliageColor: '#1d471d', foliageTipColor: '#48883c', flowerColor: '#d99bc4', flowerColor2: '#c92e2e', trunkColor: '#546b47', radius: 1.05, layer: 'canopy' },
  ponga: { id: 'ponga', archetype: 'treeFern', matureHeight: 2.9, matureSpread: 2.35, foliageColor: '#275721', foliageTipColor: '#669943', flowerColor: '#e8efe9', flowerColor2: '#dce6de', trunkColor: '#3f2f23', radius: 1.02, layer: 'structure' },
  harakeke: { id: 'harakeke', archetype: 'flaxTall', matureHeight: 1.95, matureSpread: 1.6, foliageColor: '#315223', foliageTipColor: '#699142', midribColor: '#6b2f20', flowerColor: '#c23a1a', flowerColor2: '#eb7824', trunkColor: '#3a2d24', radius: 0.70, layer: 'structure' },
  platts_black: { id: 'platts_black', archetype: 'flaxArching', matureHeight: 0.92, matureSpread: 0.92, foliageColor: '#211419', foliageTipColor: '#5c2c38', midribColor: '#6e2835', flowerColor: '#9c7d48', flowerColor2: '#bfa46b', trunkColor: '#1f1418', radius: 0.44, layer: 'structure' },
  silver_spear: { id: 'silver_spear', archetype: 'flaxBroad', matureHeight: 1.15, matureSpread: 1.25, foliageColor: '#7b9088', foliageTipColor: '#cfdcd5', flowerColor: '#e87c1e', flowerColor2: '#f5a13b', trunkColor: '#525e59', radius: 0.58, layer: 'structure' },
  rengarenga: { id: 'rengarenga', archetype: 'rengarengaLily', matureHeight: 0.74, matureSpread: 0.72, foliageColor: '#487835', foliageTipColor: '#8bbd64', flowerColor: '#ffffff', flowerColor2: '#f5e487', trunkColor: '#3d5d2c', radius: 0.36, layer: 'matrix' },
  libertia: { id: 'libertia', archetype: 'irisFan', matureHeight: 0.54, matureSpread: 0.48, foliageColor: '#9e5318', foliageTipColor: '#e68c28', midribColor: '#c96518', flowerColor: '#ffffff', flowerColor2: '#fff4cc', trunkColor: '#703d12', radius: 0.28, layer: 'matrix' },
  koromiko: { id: 'koromiko', archetype: 'floweringShrub', matureHeight: 0.68, matureSpread: 0.92, foliageColor: '#2c5b29', foliageTipColor: '#639954', flowerColor: '#faf8ff', flowerColor2: '#d5c7f7', trunkColor: '#544637', radius: 0.46, layer: 'shrub' },
  toetoe: { id: 'toetoe', archetype: 'tussockPlume', matureHeight: 1.12, matureSpread: 1.10, foliageColor: '#3d5e27', foliageTipColor: '#96b358', flowerColor: '#f7eed2', flowerColor2: '#e6d093', trunkColor: '#4c422e', radius: 0.52, layer: 'matrix' },
  carex_testacea: { id: 'carex_testacea', archetype: 'sedgeCascading', matureHeight: 0.48, matureSpread: 0.58, foliageColor: '#526128', foliageTipColor: '#d97222', flowerColor: '#b88342', flowerColor2: '#b88342', trunkColor: '#523b20', radius: 0.30, layer: 'ground' },
  oioi: { id: 'oioi', archetype: 'oioiRush', matureHeight: 0.90, matureSpread: 0.80, foliageColor: '#52704b', foliageTipColor: '#d4752c', flowerColor: '#964f26', flowerColor2: '#c77b42', trunkColor: '#301e14', radius: 0.40, layer: 'matrix' },
  panakenake: { id: 'panakenake', archetype: 'groundcover', matureHeight: 0.09, matureSpread: 0.64, foliageColor: '#396e27', foliageTipColor: '#73b04e', flowerColor: '#ffffff', flowerColor2: '#e3f0ff', trunkColor: '#335922', radius: 0.26, layer: 'ground' }
};

const COASTAL_COMPOSITION = {
  id: 'aotearoa_coastal_drifts',
  density: 3.1,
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

const CLIFF_DRIFT_COMPOSITION = {
  id: 'cliff_low_drifts',
  density: 3.6,
  species: [
    { id: 'platts_black', weight: 0.14, layer: 'structure' },
    { id: 'rengarenga', weight: 0.24, layer: 'matrix' },
    { id: 'oioi', weight: 0.18, layer: 'matrix' },
    { id: 'carex_testacea', weight: 0.22, layer: 'ground' },
    { id: 'libertia', weight: 0.12, layer: 'matrix' },
    { id: 'panakenake', weight: 0.24, layer: 'ground' }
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
    const blush = new THREE.Color('#f7e8ed');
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

function buildSpeciesGeometry(plant) {
  const b = new BotanicalMeshBuilder();
  const rand = mulberry32(plant.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const H = plant.matureHeight, W = plant.matureSpread;
  const colLeaf = new THREE.Color(plant.foliageColor), colTip = new THREE.Color(plant.foliageTipColor);
  const colMid = plant.midribColor ? new THREE.Color(plant.midribColor) : null;
  const colFlw1 = new THREE.Color(plant.flowerColor), colFlw2 = new THREE.Color(plant.flowerColor2), colTrunk = new THREE.Color(plant.trunkColor);

  if (plant.archetype === 'treeFern') {
    // Ponga (Cyathea dealbata) — scaly trunk, koru fiddleheads, 15 fronds with silver undersides!
    const trunkH = H * 0.70, pts = [], rads = [], cols = [], darkT = colTrunk.clone().multiplyScalar(0.75);
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector3(Math.sin(t * Math.PI) * 0.06, t * trunkH, Math.sin(t * Math.PI * 0.8) * -0.04)); rads.push((1 - t * 0.3) * 0.16 + (t < 0.12 ? (0.12 - t) * 0.24 : 0)); cols.push(i % 2 === 0 ? colTrunk : darkT); }
    b.addProfileTube({ points: pts, radii: rads, colors: cols, radialSegs: 9, part: 0, tipStart: 0, tipEnd: 0.26, barkDisplacement: (i, a) => { const v = Math.sin(a * 6 + i * 1.45) * Math.cos(i * 2.2 - a * 3); return { dr: v * 0.015, shade: v < -0.15 ? 0.68 : 1.12 }; } });
    const crown = pts[pts.length - 1], silverUnder = new THREE.Color('#e8efe9');
    for (let f = 0; f < 15; f++) {
      const yaw = (f / 15) * Math.PI * 2 + (rand() - 0.5) * 0.18, fl = W * 0.62 * (0.88 + rand() * 0.22), lift = 0.26 + (f % 2) * 0.24;
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw), rx = -sinY, rz = cosY, rPts = [];
      for (let r = 0; r <= 5; r++) { const t = r / 5; rPts.push(new THREE.Vector3(crown.x + cosY * t * fl, crown.y + Math.sin(t * Math.PI * 0.78) * fl * lift - t * t * fl * 0.24, crown.z + sinY * t * fl)); }
      b.addBranch({ points: rPts, rStart: 0.019, rEnd: 0.004, radialSegs: 4, color: colTrunk, part: 1, tipStart: 0.25, tipEnd: 0.95 });
      for (let k = 1; k <= 14; k++) {
        const t = k / 14, dist = t * fl, yOff = Math.sin(t * Math.PI * 0.78) * fl * lift - t * t * fl * 0.24;
        const cx = crown.x + cosY * dist, cy = crown.y + yOff, cz = crown.z + sinY * dist;
        const pLen = fl * 0.28 * Math.sin(t * Math.PI * 0.92 + 0.16), cTop = colLeaf.clone().lerp(colTip, t * 0.82), tv = 0.35 + t * 0.65;
        for (const side of [-1, 1]) {
          const pT = new THREE.Vector3(cx + rx * side * pLen + cosY * pLen * 0.26, cy - pLen * 0.12, cz + rz * side * pLen + sinY * pLen * 0.26);
          const pF = new THREE.Vector3(cx + cosY * (fl / 14) * 0.86, cy + 0.014, cz + sinY * (fl / 14) * 0.86);
          const i0 = b.addVertex(cx, cy + 0.004, cz, 0, 1, 0, colLeaf, tv * 0.9, 1);
          const i1 = b.addVertex(pT.x, pT.y + 0.004, pT.z, rx * side * 0.3, 0.92, rz * side * 0.3, cTop, tv, 1);
          const i2 = b.addVertex(pF.x, pF.y + 0.004, pF.z, 0, 1, 0, colTip, tv, 1);
          b.addTri(i0, i1, i2);
          const u0 = b.addVertex(cx, cy - 0.004, cz, 0, -1, 0, silverUnder, tv * 0.9, 1);
          const u1 = b.addVertex(pT.x, pT.y - 0.004, pT.z, rx * side * 0.2, -0.95, rz * side * 0.2, silverUnder, tv, 1);
          const u2 = b.addVertex(pF.x, pF.y - 0.004, pF.z, 0, -1, 0, silverUnder, tv, 1);
          b.addTri(u0, u2, u1);
        }
      }
    }
  } else if (plant.archetype === 'nikauPalm') {
    // Nīkau Palm (Rhopalostylis sapida) — ringed trunk, bulbous green crownshaft, 12 pinnate fronds!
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
      const sy = s * 2.75 + 0.55, sH = s === 0 ? 1.95 : 1.65, lean = 0.26 + s * 0.08, pts = [], rads = [], cols = [];
      for (let k = 0; k <= 7; k++) { const t = k / 7; pts.push(new THREE.Vector3(Math.cos(sy) * lean * Math.pow(t, 1.45), sH * t, Math.sin(sy) * lean * Math.pow(t, 1.45))); rads.push((1 - t * 0.62) * 0.018); cols.push(sDark.clone().lerp(sMah, t)); }
      b.addProfileTube({ points: pts, radii: rads, colors: cols, radialSegs: 5, part: 0, tipStart: 0.22, tipEnd: 0.92 });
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
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2 + rand() * 0.4, pH = H * (1.2 + rand() * 0.25);
        const pts = [new THREE.Vector3(), new THREE.Vector3(Math.cos(a) * W * 0.14, pH * 0.55, Math.sin(a) * W * 0.14), new THREE.Vector3(Math.cos(a) * W * 0.38, pH, Math.sin(a) * W * 0.38)];
        b.addBranch({ points: pts, rStart: 0.008, rEnd: 0.0035, radialSegs: 4, color: colTip, part: 2, tipStart: 0.15, tipEnd: 0.92 });
        b.addPlume(pts[2], 0.11, colFlw1, colFlw2, 1.0, rand);
      }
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
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.35, ring = 0.35 + (i % 3) * 0.28, r = W * 0.45 * ring, h = H * (0.62 + (1 - ring * 0.35) * 0.38);
      const tip = new THREE.Vector3(Math.cos(a) * r, h, Math.sin(a) * r);
      b.addBranch({ points: [new THREE.Vector3(), tip.clone().multiplyScalar(0.55), tip], rStart: 0.016, rEnd: 0.006, radialSegs: 4, color: colTrunk, part: 0, tipStart: 0, tipEnd: 0.45 });
      b.addLeafSpray({ center: tip.clone().multiplyScalar(0.88), count: 12, leafLen: 0.16, leafWidth: 0.068, baseColor: colLeaf, tipColor: colTip, part: 1, tipVal: 0.72, rand, droop: 0.14 });
      b.addStarFlower(tip.clone().add(new THREE.Vector3(0, 0.05, 0)), new THREE.Vector3(0, 1, 0), 0.036, 5, colFlw1, colFlw2, 0.94, 2);
    }
  } else {
    // Groundcover Pānakenake (Lobelia angulata)
    for (let i = 0; i < 20; i++) {
      const a = i * 2.39996, r = Math.sqrt(i / 20) * W * 0.48, cPos = new THREE.Vector3(Math.cos(a) * r, 0.022 + rand() * 0.02, Math.sin(a) * r);
      b.addLeafSpray({ center: cPos, count: 7, leafLen: 0.11, leafWidth: 0.065, baseColor: colLeaf, tipColor: colTip, part: 1, tipVal: 0.35, rand, droop: 0.05 });
      if (i % 2 === 0) b.addStarFlower(cPos.clone().add(new THREE.Vector3(0, 0.036, 0)), new THREE.Vector3(0, 1, 0), 0.022, 3, colFlw1, colFlw2, 0.52, 2);
    }
  }
  return b.build(0.52);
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
  constructor(scene, groundFn, sunDirVec) {
    this.scene = scene;
    this.groundFn = groundFn;
    this.plants = [];
    this.beds = [];
    this.rand = mulberry32(8421);
    const windDir = uniform(new THREE.Vector2(0.82, 0.57));
    const sunDirU = uniform(sunDirVec.clone());
    this.speciesMeshes = new Map();
    const MAX_INST = 260;

    for (const plant of Object.values(NZ_NATIVE_SPECIES)) {
      const geom = buildSpeciesGeometry(plant);
      const instVarArr = new Float32Array(MAX_INST * 4);
      const instVarAttr = new THREE.InstancedBufferAttribute(instVarArr, 4);
      geom.setAttribute('aInstVar', instVarAttr);

      // Kate's TSL procedural botanical material (root AO + backlit subsurface glow + wind sway)
      const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, metalness: 0.0, envMapIntensity: 0.14, side: THREE.DoubleSide });
      const aColor = attribute('color', 'vec3'), aTip = attribute('aTipness', 'float'), aPart = attribute('aPartType', 'float'), aVar = attribute('aInstVar', 'vec4');
      mat.positionNode = Fn(() => {
        const flex = aTip.mul(aTip).mul(0.75);
        const ph = aVar.z.mul(6.2831);
        const xz = vec2(aVar.x, aVar.y);
        const gust = mx_noise_float(xz.mul(0.18).sub(windDir.mul(time.mul(0.55)))).mul(0.5).add(0.5);
        const primary = sin(time.mul(1.75).add(ph).add(xz.x.mul(0.45))).mul(0.05);
        const dx = windDir.x.mul(gust.mul(0.07).add(primary)).mul(flex);
        const dz = windDir.y.mul(gust.mul(0.07).add(primary)).mul(flex);
        return vec3(positionLocal.x.add(dx), max(float(-0.015), positionLocal.y.sub(dx.mul(dx).add(dz.mul(dz)).mul(0.22))), positionLocal.z.add(dz));
      })();
      mat.colorNode = Fn(() => {
        const hue = aVar.w;
        const shift = vec3(float(1).add(hue.mul(0.06)), float(1).add(hue.mul(0.03)), float(1).sub(hue.mul(0.05)));
        const baseAO = mix(float(0.48), float(1.0), smoothstep(0.0, 0.42, aTip));
        return aColor.mul(shift).mul(baseAO);
      })();
      mat.emissiveNode = Fn(() => {
        const isFol = smoothstep(0.4, 0.85, aPart);
        const vDir = normalize(cameraPosition.sub(positionWorld));
        const back = pow(clamp(dot(vDir, sunDirU.negate()), 0.0, 1.0), float(2.8));
        const wrap = clamp(dot(normalWorld, sunDirU).mul(0.45).add(0.45), 0.0, 1.0);
        return aColor.mul(vec3(0.88, 0.96, 0.54)).mul(back.mul(0.14).add(wrap.mul(0.025)).mul(aTip.mul(0.65).add(0.35)).mul(isFol));
      })();

      const mesh = new THREE.InstancedMesh(geom, mat, MAX_INST);
      mesh.count = 0; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      this.speciesMeshes.set(plant.id, { mesh, instVarArr, instVarAttr });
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
    const target = Math.min(180, Math.max(18, Math.round(area * composition.density * densityMult)));
    const zSpan = Math.max(0.5, maxZ - minZ), radEff = Math.max(1.2, Math.sqrt(area / Math.PI));
    const tallSp = composition.species.filter(s => s.layer === 'structure' || s.layer === 'shrub');
    const lowSp = composition.species.filter(s => s.layer === 'matrix' || s.layer === 'ground');
    const frontComp = lowSp.length ? { ...composition, species: lowSp } : composition;
    let placed = 0;

    // 1. Structure/tall anchors toward back & interior of bed
    const anchorTarget = tallSp.length ? Math.max(3, Math.round(target * 0.22)) : 0;
    for (let a = 0; a < anchorTarget * 16 && placed < anchorTarget; a++) {
      const rx = minX + this.rand() * (maxX - minX), rz = minZ + Math.pow(this.rand(), 1.25) * zSpan * 0.72;
      if (!pointInPolygon(rx, rz, points) || distToPolyEdge(rx, rz, points) < Math.min(0.75, radEff * 0.22)) continue;
      const chosen = tallSp[Math.floor(this.rand() * tallSp.length)], spec = NZ_NATIVE_SPECIES[chosen.id];
      if (spec && !this._hasCollision(rx, rz, spec.radius, 0.62)) {
        this.plants.push({ speciesId: spec.id, x: rx, z: rz, rotY: this.rand() * Math.PI * 2, scale: 0.88 + this.rand() * 0.28, phase: this.rand(), hue: (this.rand() - 0.5) * 2 });
        placed++;
      }
    }
    // 2. Coherent drifts (_pickDriftSpecies at clumping ~0.72), low groundcover at front/edges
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
      const o4 = idx * 4; pool.instVarArr[o4] = p.x; pool.instVarArr[o4 + 1] = p.z; pool.instVarArr[o4 + 2] = p.phase; pool.instVarArr[o4 + 3] = p.hue;
      counts.set(p.speciesId, idx + 1);
    }
    for (const [id, pool] of this.speciesMeshes.entries()) {
      pool.mesh.count = counts.get(id) || 0;
      pool.mesh.instanceMatrix.needsUpdate = true;
      pool.instVarAttr.needsUpdate = true;
    }
  }
}

// === KATE'S FINE DENSE GRASS FIELD (from nz-planting-studio/studio-src/src/engine/grassField.js) ===
function buildFineGrassField(scene, groundFn, isExcluded, sunDirVec) {
  const pos = [-0.024, 0, 0, 0.024, 0, 0, -0.015, 0.075, 0.018, 0.015, 0.075, 0.018, 0, 0.145, 0.052];
  const nrm = [-0.26, 0.76, 0.6, 0.26, 0.76, 0.6, -0.26, 0.76, 0.6, 0.26, 0.76, 0.6, 0, 0.58, 0.81];
  const tip = [0, 0, 0.55, 0.55, 1];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('aBladeTip', new THREE.Float32BufferAttribute(tip, 1));
  geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);

  const windDir = uniform(new THREE.Vector2(0.82, 0.57)), sunU = uniform(sunDirVec.clone());
  const aTip = attribute('aBladeTip', 'float'), aVar = attribute('aGrassVar', 'vec4');
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.84, metalness: 0, envMapIntensity: 0.04, side: THREE.DoubleSide });
  mat.positionNode = Fn(() => {
    const flex = aTip.mul(aTip).mul(0.85), ph = aVar.z.mul(6.2831), xz = vec2(aVar.x, aVar.y);
    const gust = mx_noise_float(xz.mul(0.22).sub(windDir.mul(time.mul(0.82)))).mul(0.5).add(0.5);
    const wave = sin(time.mul(2.2).add(xz.x.mul(0.55)).add(xz.y.mul(0.35)).add(ph)).mul(0.032);
    const bend = gust.mul(0.07).add(wave).mul(flex);
    return vec3(positionLocal.x.add(windDir.x.mul(bend)), positionLocal.y.sub(bend.mul(bend).mul(0.45)), positionLocal.z.add(windDir.y.mul(bend)));
  })();
  mat.colorNode = Fn(() => {
    const patch = mx_noise_float(vec2(aVar.x, aVar.y).mul(0.18)).mul(0.5).add(0.5);
    const low = mix(vec3(0.095, 0.16, 0.06), mix(vec3(0.17, 0.26, 0.10), vec3(0.21, 0.30, 0.12), patch), smoothstep(0.0, 0.48, aTip));
    return mix(low, mix(vec3(0.26, 0.36, 0.15), vec3(0.33, 0.42, 0.19), clamp(aVar.w.add(0.5), 0, 1)), smoothstep(0.45, 1.0, aTip));
  })();
  mat.emissiveNode = Fn(() => {
    const vDir = normalize(cameraPosition.sub(positionWorld));
    const back = pow(clamp(dot(vDir, sunU.negate()), 0, 1), float(3.2));
    return vec3(0.34, 0.44, 0.19).mul(aTip.mul(aTip).mul(back.mul(0.075)));
  })();

  const rand = mulberry32(48271), mats = [], vars = [], dummy = new THREE.Object3D(), MAX_BLADES = 4200;
  for (let i = 0; i < 12000 && mats.length < MAX_BLADES; i++) {
    const x = -14.5 + rand() * 29.0, z = -11.5 + rand() * 23.0;
    if (isExcluded(x, z)) continue;
    const y = groundFn(x, z);
    if (y < -2.2) continue;
    dummy.position.set(x, y - 0.015, z);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.set(0.8 + rand() * 0.5, 0.72 + rand() * 0.78, 0.8 + rand() * 0.5);
    dummy.updateMatrix();
    mats.push(dummy.matrix.clone()); vars.push(x, z, rand(), rand() - 0.5);
  }
  geo.setAttribute('aGrassVar', new THREE.InstancedBufferAttribute(new Float32Array(vars), 4));
  const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
  for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
  mesh.instanceMatrix.needsUpdate = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  scene.add(mesh);
}

// === KATE'S 3D CUSHION MOSS ENGINE (from nz-planting-studio/studio-src/src/extras/mossEngine.js) ===
function buildCushionMoss(scene, groundFn, clusters) {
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
  mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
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

// === FULL SCULPTURAL COASTAL PŌHUTUKAWA + ORGANIC FORKED PERCH BOUGH ===
function buildFloweringSprays(sites) {
  const verts = [], col = [], idx = [], silhouettes = [], uvArr = [];
  let seed = 2331; const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const red = new THREE.Color(0xbc241b), warm = new THREE.Color(0xd53420), anther = new THREE.Color(0xd1a45b), base = new THREE.Color(0x652923);
  function tri(a, b, c, t) { const k = verts.length / 3; for (const p of [a, b, c]) { verts.push(...p); col.push(t.r, t.g, t.b); } idx.push(k, k + 1, k + 2); }
  for (const site of sites) {
    if (rnd() > 0.36) continue;
    const [px, py, pz] = site, tilt = rnd() * Math.PI, span = 0.11 + rnd() * 0.04;
    for (let k = 0; k < 2; k++) {
      const a = tilt + k * Math.PI / 2, dx = Math.cos(a) * span, dz = Math.sin(a) * span;
      const quad = [[px - dx, py - 0.015, pz - dz], [px + dx, py - 0.015, pz + dz], [px + dx, py + span * 1.4, pz + dz], [px - dx, py + span * 1.4, pz - dz]];
      for (const i of [0, 1, 2, 0, 2, 3]) { silhouettes.push(...quad[i]); uvArr.push(...[[0, 0], [1, 0], [1, 1], [0, 1]][i]); }
    }
    const clump = 4 + Math.floor(rnd() * 3);
    for (let fl = 0; fl < clump; fl++) {
      const dir = rnd() * 6.283, reach = rnd() * 0.09, x = px + Math.cos(dir) * reach, y = py + rnd() * 0.028, z = pz + Math.sin(dir) * reach, sp = 0.036 + rnd() * 0.025;
      for (let k = 0; k < 21; k++) {
        const a = k * 2.3999 + rnd() * 0.26, r = sp * Math.sqrt((k + 0.5) / 21), dx = Math.cos(a) * r, dz = Math.sin(a) * r, up = 0.025 + 0.032 * (1 - r / sp) + rnd() * 0.01;
        const w = 0.0024, sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
        const root = [x + dx * 0.08, y, z + dz * 0.08], mid = [x + dx * 0.49, y + up * 0.72, z + dz * 0.49], end = [x + dx, y + up, z + dz];
        tri(root, [mid[0] + sx, mid[1], mid[2] + sz], [mid[0] - sx, mid[1], mid[2] - sz], base);
        tri([mid[0] + sx, mid[1], mid[2] + sz], [mid[0] - sx, mid[1], mid[2] - sz], end, k % 3 ? red : warm);
        if (k % 4 === 0) tri([end[0] - sx, end[1], end[2] - sz], [end[0] + sx, end[1], end[2] + sz], [end[0], end[1] + 0.0027, end[2]], anther);
      }
    }
  }
  const group = new THREE.Group();
  if (idx.length) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide })));
  }
  if (silhouettes.length) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 192; const ctx = c.getContext('2d');
    for (const [ox, oy, rad] of [[88, 145, 66], [154, 122, 84], [55, 124, 47], [185, 145, 54]]) {
      for (let k = 0; k < 94; k++) {
        const a = -Math.PI * 0.99 + rnd() * Math.PI * 0.99, l = rad * (0.41 + 0.59 * Math.sqrt(rnd())), x = ox + Math.cos(a) * l, y = oy + Math.sin(a) * l;
        const t = rnd(); ctx.strokeStyle = t < 0.26 ? '#81251f' : t < 0.74 ? '#bf2421' : '#de4031'; ctx.lineWidth = 1.8 + rnd() * 1.5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo(ox + (x - ox) * 0.34, oy + (y - oy) * 0.9, x, y); ctx.stroke();
        if (k % 3 === 0) { ctx.fillStyle = '#d78f58'; ctx.fillRect(x, y, 1.55, 1.45); }
      }
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const fans = new THREE.BufferGeometry(); fans.setAttribute('position', new THREE.Float32BufferAttribute(silhouettes, 3)); fans.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2)); fans.computeVertexNormals();
    group.add(new THREE.Mesh(fans, new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.26, side: THREE.DoubleSide, roughness: 0.78 })));
  }
  return group;
}

function buildCoastalPohutukawa(seed, woodMat, sprayMat, foreground = false, clearZones = []) {
  let state = seed; const random = () => ((state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296);
  const between = (a, b) => a + (b - a) * random(), pt = (x, y, z) => new THREE.Vector3(x, y, z), upVec = pt(0, 1, 0);
  const terminals = [], woodTones = [], trunk = [], woodUV = [], woodIndex = [], blades = [], leafUV = [], leafIndex = [], tones = [], lamina = [], laminaColor = [], laminaUV = [], laminaIndex = [];
  const isBlocked = (p) => clearZones.some(([c, r]) => p.distanceTo(c) < r);
  const makeGeo = (v, u, idx, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };

  function limb(points, r0, r1) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const rings = r0 < 0.011 ? 2 : r0 > 0.16 ? 26 : 8, sides = r0 < 0.011 ? 4 : r0 > 0.16 ? 24 : 8, frames = curve.computeFrenetFrames(rings, false);
    const start = trunk.length / 3, len = curve.getLength(), phase = between(0, 6.28);
    for (let i = 0; i <= rings; i++) {
      const f = i / rings, c = curve.getPointAt(f), r = THREE.MathUtils.lerp(r0, r1, f);
      for (let j = 0; j <= sides; j++) {
        const ang = (j / sides) * 2 * Math.PI, twist = ang + phase + f * 0.55;
        const groove = Math.pow(0.5 + 0.5 * Math.cos(twist * 7 + 0.9 * Math.sin(5 * f + phase)), 6);
        const ridge = 0.115 * Math.cos(3 * twist) + 0.085 * Math.sin(5 * twist - f * 0.35) - 0.11 * groove;
        const radial = frames.normals[i].clone().multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[i], Math.sin(ang));
        const v = c.clone().addScaledVector(radial, r * (1 + ridge));
        trunk.push(v.x, v.y, v.z); woodUV.push((j / sides) * Math.max(0.5, r0 * 2.2), (f * len) / 1.6);
        const patina = 0.94 - 0.28 * groove + 0.07 * Math.sin(4 * twist + f * 9), upMoss = Math.max(0, radial.y - 0.2) * (0.16 + 0.08 * Math.sin(twist * 3 + f * 7));
        woodTones.push(patina * (0.95 - upMoss * 0.35), patina * (0.99 + upMoss * 0.28), patina * (0.93 - upMoss * 0.42));
        if (i < rings && j < sides) { const a = start + i * (sides + 1) + j, b = a + sides + 1; woodIndex.push(a, b + 1, b, a, a + 1, b + 1); }
      }
    }
    return curve;
  }
  function leafPair(root, heading) {
    if (isBlocked(root)) return;
    const tangent = pt(Math.cos(heading), 0.36, Math.sin(heading)).normalize(), cross = pt(-tangent.z, 0, tangent.x).normalize();
    for (const side of [-1, 1]) {
      const tip = tangent.clone().addScaledVector(cross, side * 0.82).normalize(), across = pt(-tip.z, 0.24 * side, tip.x).normalize();
      const length = between(0.082, 0.125), width = length * 0.25, start = lamina.length / 3;
      for (const [along, apart, ridge] of [[0, 0, 0], [0.44, -1, 0], [0.48, 0, 0.006], [0.51, 1, 0], [1, 0, -0.012]]) {
        const position = root.clone().addScaledVector(tip, length * along).addScaledVector(across, width * apart);
        lamina.push(position.x, position.y + ridge, position.z); laminaUV.push(along, (apart + 1) / 2);
        const tint = 0.72 + 0.42 * along + 0.08 * Math.cos(heading); laminaColor.push(0.10 * tint, 0.19 * tint, 0.095 * tint);
      }
      for (const n of [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]) laminaIndex.push(start + n);
    }
  }
  function spray(root, direction, size) {
    if (isBlocked(root)) return;
    const F = direction.normalize(), right = pt(1, 0, 0).cross(F).normalize().applyAxisAngle(F, between(-1.45, 1.45)), normal = F.clone().cross(right).normalize();
    const col = Math.floor(random() * 4), u = (col % 2) * 0.5, v = Math.floor(col / 2) * 0.5, k = blades.length / 3, shade = between(0.74, 1.18);
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [-0.5, 0.52], [0.5, 0.52], [-0.5, 1], [0.5, 1]]) {
      const pos = root.clone().addScaledVector(F, y * size).addScaledVector(right, x * size).addScaledVector(normal, 0.085 * Math.sin(y * Math.PI) * size);
      blades.push(pos.x, pos.y, pos.z); leafUV.push(u + (x + 0.5) * 0.497 + 0.001, v + y * 0.497 + 0.001);
      const a = shade * (0.69 + y * 0.31); tones.push(a, a, a);
    }
    leafIndex.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4, k + 4, k + 3, k + 5);
  }
  function twigs(start, heading, length, radius, level) {
    const axis = pt(Math.cos(heading), 0, Math.sin(heading)), side = pt(-axis.z, 0, axis.x);
    const rise = length * between(0.37, 0.94), end = start.clone().addScaledVector(axis, length).addScaledVector(upVec, rise);
    const mid = start.clone().lerp(end, 0.48).addScaledVector(side, between(-0.32, 0.32) * length).addScaledVector(upVec, between(-0.22, 0.17) * length);
    const curve = limb([start, mid, end], radius, radius * 0.49);
    if (level > 0) {
      const count = level === 2 ? 3 : 2;
      for (let i = 0; i < count; i++) twigs(curve.getPoint(i === 0 ? 0.99 : between(0.5, 0.88)), heading + (i === 0 ? between(-0.45, 0.45) : (i === 1 ? 1 : -1) * between(0.54, 1.52)), length * between(0.62, 0.83), radius * between(0.44, 0.62), level - 1);
    } else {
      for (let j = 0; j < 15; j++) {
        const t = between(0.20, 1), p = curve.getPoint(t), az = heading + between(-2.1, 2.1), shoot = pt(Math.cos(az), between(0.15, 1.24), Math.sin(az)).normalize();
        if (foreground) {
          const size = between(0.40, 0.68), tip = p.clone().addScaledVector(shoot, size);
          if (!isBlocked(tip)) {
            limb([p, p.clone().lerp(tip, 0.5), tip], 0.0085, 0.0028);
            if (j % 3 === 0) terminals.push(tip.toArray());
            for (let n = 1; n <= 7; n++) leafPair(p.clone().addScaledVector(shoot, (size * n) / 7), az + n * 0.57);
            if (j % 2 === 0) spray(p, shoot, size * 0.92);
          }
        } else {
          const tPos = p.clone().addScaledVector(shoot, 0.23);
          if (j % 3 === 0 && !isBlocked(tPos)) terminals.push(tPos.toArray());
          spray(p, shoot, between(0.52, 0.88));
          spray(p.clone().addScaledVector(shoot, 0.27), pt(shoot.x + 0.45, between(0.15, 1.1), shoot.z - 0.35), between(0.48, 0.76));
        }
      }
    }
  }
  const base = pt(0, -0.22, 0), joint = pt(-0.27, 1.18, 0.04);
  limb([base, pt(-0.04, 0.38, 0.08), joint], 0.56, 0.40);
  for (let j = 0; j < 7; j++) { const h = j * 0.9 + between(-0.22, 0.22), d = pt(Math.cos(h), 0, Math.sin(h)); limb([pt(0, 0.36, 0), d.clone().multiplyScalar(0.62).add(pt(0, 0.06, 0)), d.clone().multiplyScalar(between(0.95, 1.28)).add(pt(0, -0.24, 0))], 0.24, 0.048); }
  for (const [x, y, z, spread, girth] of [[-2.75, 2.50, 0.24, 1.92, 0.35], [0.68, 3.48, -0.59, 1.42, 0.31], [1.95, 2.68, 1.05, 1.72, 0.30], [-1.21, 3.07, -1.64, 1.44, 0.26], [-0.63, 2.26, 1.92, 1.62, 0.25]]) {
    const end = pt(x + between(-0.25, 0.2), y + between(-0.16, 0.28), z), start = joint.clone().add(pt(between(-0.15, 0.08), between(-0.61, 0.05), between(-0.1, 0.1)));
    const curve = limb([start, start.clone().add(pt(x * 0.31, 0.32, z * 0.17)), start.clone().lerp(end, 0.61).add(pt(-0.25, 0.14, 0.26)), end.clone().add(pt(-0.18, -0.52, 0.16)), end], girth, girth * 0.49);
    const h = Math.atan2(z, x); for (const d of [-0.86, 0.26, 1.12]) twigs(curve.getPoint(d === 0.26 ? 1 : between(0.62, 0.88)), h + d + between(-0.22, 0.22), spread * between(0.84, 1.18), girth * 0.49, 2);
  }
  const group = new THREE.Group();
  const trunkMesh = new THREE.Mesh(makeGeo(trunk, woodUV, woodIndex, woodTones), woodMat); trunkMesh.castShadow = trunkMesh.receiveShadow = true; group.add(trunkMesh);
  if (leafIndex.length) { const sm = new THREE.Mesh(makeGeo(blades, leafUV, leafIndex, tones), sprayMat); sm.castShadow = sm.receiveShadow = true; group.add(sm); }
  if (laminaIndex.length) { const lm = new THREE.Mesh(makeGeo(lamina, laminaUV, laminaIndex, laminaColor), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.56 })); lm.castShadow = lm.receiveShadow = true; group.add(lm); }
  group.add(buildFloweringSprays(terminals));
  return group;
}

// Organic curved, forked mossy perch bough with side-twigs, real 3D leaves & crimson blossoms (NO straight stick!)
function buildOrganicPerchBough(barkMat) {
  const g = new THREE.Group();
  function gnarledLimb(points, r0, r1, rings, sides, phase) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const frames = curve.computeFrenetFrames(rings, false), len = curve.getLength();
    const pos = [], uvs = [], cols = [], idx = [];
    for (let i = 0; i <= rings; i++) {
      const f = i / rings, c = curve.getPointAt(f), r = THREE.MathUtils.lerp(r0, r1, f) * (1 + 0.08 * Math.sin(f * 15 + phase));
      for (let j = 0; j <= sides; j++) {
        const ang = (j / sides) * Math.PI * 2, twist = ang + phase + f * 0.9;
        const groove = Math.pow(0.5 + 0.5 * Math.cos(twist * 7 + 0.9 * Math.sin(6 * f + phase)), 5);
        const ridge = 0.14 * Math.cos(3 * twist) + 0.09 * Math.sin(5 * twist - f * 0.5) - 0.14 * groove;
        const radial = frames.normals[i].clone().multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[i], Math.sin(ang));
        const v = c.clone().addScaledVector(radial, r * (1 + ridge));
        pos.push(v.x, v.y, v.z); uvs.push((j / sides) * 1.4, (f * len) / 0.30);
        const patina = 0.88 - 0.34 * groove + 0.08 * Math.sin(4 * twist + f * 9), upMoss = Math.max(0, radial.y - 0.12) * 0.28;
        cols.push(patina * (0.93 - upMoss * 0.32), patina * (0.98 + upMoss * 0.34), patina * (0.86 - upMoss * 0.36));
        if (i < rings && j < sides) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, b + 1, b, a, a + 1, b + 1); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, barkMat); m.castShadow = m.receiveShadow = true; g.add(m);
    return curve;
  }
  const mainCurve = gnarledLimb([
    new THREE.Vector3(6.25, 1.48, 4.55),
    new THREE.Vector3(5.15, 1.88, 4.24),
    new THREE.Vector3(4.02, 1.94, 3.84),
    new THREE.Vector3(2.96, 2.09, 3.66),
    new THREE.Vector3(2.12, 2.02, 3.52),
    new THREE.Vector3(1.22, 2.26, 3.28)
  ], 0.068, 0.013, 56, 20, 1.4);

  // Forking natural side-twigs framing the left tip & back shoulder (never straight!)
  const f1 = gnarledLimb([mainCurve.getPointAt(0.78), new THREE.Vector3(1.85, 2.26, 3.35), new THREE.Vector3(1.38, 2.54, 3.12)], 0.018, 0.005, 18, 10, 3.1);
  const f2 = gnarledLimb([mainCurve.getPointAt(0.32), new THREE.Vector3(4.35, 2.28, 3.88), new THREE.Vector3(3.85, 2.66, 3.55)], 0.028, 0.008, 20, 12, 0.7);
  const f3 = gnarledLimb([mainCurve.getPointAt(0.88), new THREE.Vector3(1.42, 2.08, 3.18), new THREE.Vector3(1.02, 2.15, 2.95)], 0.014, 0.004, 14, 8, 4.8);

  // Add real 3D glossy Pōhutukawa leaves & crimson flowers on the outer twigs (clear of Tūī at t=0.56!)
  const leafVerts = [], leafCols = [], leafIdx = [], flwSites = [];
  const addTwigLeaves = (curve, count) => {
    for (let i = 1; i <= count; i++) {
      const root = curve.getPointAt(0.32 + (i / count) * 0.65), h = i * 1.15;
      if (i === count) flwSites.push(root.toArray());
      const tang = new THREE.Vector3(Math.cos(h), 0.35, Math.sin(h)).normalize(), cr = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
      for (const side of [-1, 1]) {
        const tip = tang.clone().addScaledVector(cr, side * 0.82).normalize(), acr = new THREE.Vector3(-tip.z, 0.22 * side, tip.x).normalize();
        const len = 0.095, wid = 0.025, st = leafVerts.length / 3;
        for (const [al, ap, ri] of [[0, 0, 0], [0.45, -1, 0], [0.48, 0, 0.006], [0.52, 1, 0], [1, 0, -0.01]]) {
          const p = root.clone().addScaledVector(tip, len * al).addScaledVector(acr, wid * ap);
          leafVerts.push(p.x, p.y + ri, p.z); const t = 0.72 + 0.38 * al; leafCols.push(0.09 * t, 0.19 * t, 0.09 * t);
        }
        for (const n of [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]) leafIdx.push(st + n);
      }
    }
  };
  addTwigLeaves(f1, 7); addTwigLeaves(f2, 8); addTwigLeaves(f3, 5);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(leafVerts, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(leafCols, 3));
  lg.setIndex(leafIdx); lg.computeVertexNormals();
  const lm = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.54 }));
  lm.castShadow = lm.receiveShadow = true; g.add(lm);
  g.add(buildFloweringSprays(flwSites));

  const perchPoint = mainCurve.getPointAt(0.56).clone();
  perchPoint.y += 0.015;
  return { group: g, perchPoint };
}

// === ARCHITECTURAL FLOOR PLAN LINEWORK (House-Builds-Itself Moment) ===
function buildFloorPlanLinework() {
  const segs = [];
  const line = (x1, z1, x2, z2) => segs.push(x1, 0.155, z1, x2, 0.155, z2);
  const rect = (cx, cz, w, d) => { const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2; line(x0, z0, x1, z0); line(x1, z0, x1, z1); line(x1, z1, x0, z1); line(x0, z1, x0, z0); };
  // Main pavilion perimeter, deck, terrace, pool outline, sofa/island plan marks & 1m drafting ticks
  rect(-0.6, -3.4, 12.2, 6.2);
  rect(-0.4, 1.35, 12.8, 3.2);
  rect(4.9, 2.2, 3.4, 8.2);
  rect(-1.65, 4.65, 9.4, 4.5);
  rect(-1.75, -4.25, 2.48, 0.85);
  rect(-1.65, -2.78, 1.48, 0.76);
  rect(2.65, -3.55, 2.96, 1.06);
  // Structural grid lines & dimension extensions
  for (const gx of [-6.7, -2.95, 1.85, 5.5]) line(gx, -7.2, gx, 0.5);
  for (const gz of [-6.5, -3.4, -0.3]) line(-7.4, gz, 6.4, gz);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xf6e6ee, transparent: true, opacity: 0.92, depthWrite: false });
  return { mesh: new THREE.LineSegments(geo, mat), mat };
}

// === SCULPTURAL OUTDOOR ARCHITECTURAL FIRE PIT WITH REALISTIC TSL VOLUMETRIC FLAMES ===
function buildOutdoorFirePit(parent, pos) {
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

  const flameMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  flameMat.positionNode = Fn(() => {
    const h = clamp(positionLocal.y.div(0.95), 0.0, 1.0);
    const n1 = mx_noise_float(vec3(positionLocal.x.mul(3.5), positionLocal.y.mul(2.8).sub(time.mul(4.8)), positionLocal.z.mul(3.5)));
    const n2 = mx_noise_float(vec3(positionLocal.x.mul(7.0).add(3.1), positionLocal.y.mul(5.5).sub(time.mul(7.4)), positionLocal.z.mul(7.0)));
    const sway = h.mul(h).mul(0.24);
    return vec3(positionLocal.x.add(n1.mul(sway)).add(n2.mul(sway.mul(0.35))), positionLocal.y, positionLocal.z.add(n2.mul(sway)).sub(n1.mul(sway.mul(0.3))));
  })();
  flameMat.colorNode = Fn(() => {
    const st = uv(), h = clamp(st.y, 0.0, 1.0);
    const n = mx_noise_float(vec3(st.x.mul(4.5), st.y.mul(3.2).sub(time.mul(5.2)), float(1.7))).mul(0.5).add(0.5);
    const core = mix(vec3(2.4, 1.85, 0.95), vec3(1.8, 0.62, 0.06), smoothstep(0.05, 0.58, h));
    const tip = mix(core, vec3(0.95, 0.14, 0.02), smoothstep(0.50, 0.96, h));
    return tip.mul(n.mul(0.75).add(0.45));
  })();
  flameMat.opacityNode = Fn(() => {
    const st = uv(), h = clamp(st.y, 0.0, 1.0);
    const edge = float(1.0).sub(st.x.sub(0.5).abs().mul(2.0)).clamp(0.0, 1.0);
    const turb = mx_noise_float(vec3(st.x.mul(5.2), st.y.mul(4.0).sub(time.mul(6.1)), float(3.4))).mul(0.5).add(0.5);
    const mask = smoothstep(0.0, 0.18, h).mul(float(1.0).sub(smoothstep(0.42, 0.98, h.add(turb.mul(0.28)))));
    return clamp(mask.mul(pow(edge, 1.35)).mul(1.35), 0.0, 0.95);
  })();

  const flameGeo = new THREE.ConeGeometry(0.24, 0.92, 16, 18, true); flameGeo.translate(0, 0.46, 0);
  for (const [fx, fz, sc, ry] of [[0, 0, 1.05, 0], [0.11, 0.06, 0.78, 1.3], [-0.10, 0.08, 0.82, 2.6], [0.05, -0.11, 0.72, 4.1], [-0.08, -0.07, 0.66, 5.2]]) {
    const fm = new THREE.Mesh(flameGeo, flameMat); fm.position.set(fx, 0.36, fz); fm.scale.set(sc, sc * (0.9 + (ry % 1) * 0.25), sc); fm.rotation.y = ry; g.add(fm);
  }

  const sparkCount = 28, sparkGeo = new THREE.PlaneGeometry(0.018, 0.018);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffa638, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount), rand = mulberry32(7719), spData = [], spDummy = new THREE.Object3D();
  for (let i = 0; i < sparkCount; i++) spData.push({ a: rand() * 6.28, r: 0.05 + rand() * 0.22, ph: rand(), sp: 0.38 + rand() * 0.35 });
  sparks.frustumCulled = false; g.add(sparks);

  const fireLight = new THREE.PointLight(0xff7b24, 5.8, 10.5, 1.65);
  fireLight.position.set(0, 0.88, 0); g.add(fireLight);

  return (t, cam) => {
    fireLight.intensity = 5.2 + Math.sin(t * 11.3) * 0.9 + Math.cos(t * 19.7) * 0.55;
    fireLight.position.x = Math.sin(t * 7.2) * 0.04;
    fireLight.position.z = Math.cos(t * 8.4) * 0.04;
    for (let i = 0; i < sparkCount; i++) {
      const s = spData[i], life = (s.ph + t * s.sp) % 1.0;
      const rad = s.r + life * 0.26, ang = s.a + life * 2.4;
      spDummy.position.set(Math.cos(ang) * rad, 0.42 + life * 1.65, Math.sin(ang) * rad);
      spDummy.quaternion.copy(cam.quaternion);
      spDummy.scale.setScalar((1.0 - life) * 1.2);
      spDummy.updateMatrix(); sparks.setMatrixAt(i, spDummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  };
}

// === GOLDEN-HOUR FLOATING MOTES & VOLUMETRIC LIGHT SHAFTS (inspired by Akella 24-nest) ===
function buildGoldenAtmosphere(scene) {
  const count = 90, geo = new THREE.PlaneGeometry(0.032, 0.032);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe4b8, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const mesh = new THREE.InstancedMesh(geo, mat, count), rand = mulberry32(2409), seeds = [], dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) seeds.push({ x: -7 + rand() * 16, y: 0.5 + rand() * 3.8, z: -2 + rand() * 10, ph: rand() * 6.28, sp: 0.35 + rand() * 0.45 });
  mesh.frustumCulled = false; scene.add(mesh);

  const shaftMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  shaftMat.colorNode = vec3(1.0, 0.86, 0.62);
  shaftMat.opacityNode = Fn(() => {
    const st = uv();
    const across = sin(st.x.mul(Math.PI));
    const along = smoothstep(0.0, 0.25, st.y).mul(float(1.0).sub(smoothstep(0.45, 1.0, st.y)));
    const shimmer = mx_noise_float(vec3(st.x.mul(3.5), st.y.mul(1.8), time.mul(0.18))).mul(0.35).add(0.65);
    return pow(across, 2.2).mul(along).mul(shimmer).mul(0.075);
  })();
  for (const [sx, sy, sz, w, h, ry] of [[6.2, 4.2, 2.2, 3.6, 11.5, 0.38], [2.4, 4.5, 1.8, 3.2, 11.0, 0.42], [-5.2, 4.6, 1.5, 3.8, 11.5, 0.35]]) {
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shaftMat);
    sm.position.set(sx, sy, sz); sm.rotation.set(0.36, ry, 0.44); scene.add(sm);
  }
  return (t, cam) => {
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      dummy.position.set(s.x + Math.sin(t * s.sp + s.ph) * 0.35, s.y + Math.cos(t * s.sp * 0.8 + s.ph) * 0.22, s.z + Math.sin(t * s.sp * 0.6 + s.ph) * 0.28);
      dummy.quaternion.copy(cam.quaternion);
      dummy.scale.setScalar(0.6 + 0.5 * Math.sin(t * 1.4 + s.ph));
      dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

async function boot() {
  initTools();
  const canvas = document.getElementById('stage-canvas');
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  await renderer.init();

  const scene = new THREE.Scene();
  // Golden-hour coastal aerial perspective haze
  scene.fog = new THREE.FogExp2(0xd8cfc4, 0.0022);
  const isPortrait = () => window.innerWidth / window.innerHeight < 0.85;
  const camera = new THREE.PerspectiveCamera(isPortrait() ? 48 : 38, window.innerWidth / window.innerHeight, 0.05, 420);

  // Golden-hour coastal sunlight
  const sunDir = new THREE.Vector3(0.58, 0.34, -0.74).normalize();
  const sunVec = vec3(sunDir.x, sunDir.y, sunDir.z);

  const sunLight = new THREE.DirectionalLight(0xffdfb0, 2.95);
  sunLight.position.set(24, 16, -24);
  sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -16; sunLight.shadow.camera.right = 16; sunLight.shadow.camera.top = 16; sunLight.shadow.camera.bottom = -16;
  sunLight.shadow.camera.near = 2; sunLight.shadow.camera.far = 70;
  sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0xb8cfe6, 0x52463a, 0.85));
  const rimLight = new THREE.DirectionalLight(0xffd29e, 0.72);
  rimLight.position.set(-10, 7, 12); scene.add(rimLight);

  // === VOLUMETRIC MOVING CLOUDS GOLDEN-HOUR SKY DOME (TSL fBm clouds + silver-gold sun scattering) ===
  const skyMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  skyMat.colorNode = Fn(() => {
    const sd = normalize(positionLocal), sh = clamp(sd.y, 0.0, 1.0);
    let skyCol = mix(vec3(0.96, 0.80, 0.66), vec3(0.42, 0.62, 0.82), pow(sh, 0.38));
    skyCol = mix(skyCol, vec3(0.11, 0.27, 0.52), pow(sh, 0.82));
    skyCol = mix(vec3(0.28, 0.36, 0.44), skyCol, smoothstep(float(-0.10), float(0.03), sd.y));
    const sdot = max(dot(sd, sunVec), 0.0);
    skyCol = skyCol.add(vec3(1.0, 0.68, 0.38).mul(pow(sdot, 7.0)).mul(0.48))
      .add(vec3(1.0, 0.92, 0.78).mul(pow(sdot, 72.0)).mul(0.85))
      .add(vec3(1.0, 0.98, 0.92).mul(smoothstep(0.9985, 0.9994, sdot)).mul(3.0));

    const cPlane = sd.xz.div(max(sd.y, float(0.08))).mul(0.52);
    const drift = vec2(time.mul(0.016), time.mul(0.007));
    const n1 = mx_noise_float(vec3(cPlane.x.add(drift.x), cPlane.y.add(drift.y), float(0.4)));
    const n2 = mx_noise_float(vec3(cPlane.x.mul(2.3).add(drift.x.mul(1.6)).add(4.1), cPlane.y.mul(2.3).sub(drift.y), float(1.9)));
    const n3 = mx_noise_float(vec3(cPlane.x.mul(5.1).add(drift.x.mul(2.2)), cPlane.y.mul(5.1).add(7.3), float(3.2)));
    const fbm = n1.mul(0.56).add(n2.mul(0.29)).add(n3.mul(0.15));
    const horizonFade = smoothstep(0.02, 0.22, sd.y).mul(float(1.0).sub(smoothstep(0.75, 0.98, sd.y)).mul(0.35).add(0.65));
    const cloudDens = smoothstep(0.04, 0.56, fbm).mul(horizonFade);
    const litRim = pow(sdot, 4.0).mul(0.65).add(0.35);
    const cloudShadow = vec3(0.42, 0.42, 0.52);
    const cloudWarm = mix(vec3(0.95, 0.80, 0.74), vec3(1.0, 0.94, 0.84), litRim);
    const cloudCol = mix(cloudShadow, cloudWarm, smoothstep(-0.15, 0.45, n2.add(litRim.mul(0.45))));
    return mix(skyCol, cloudCol, clamp(cloudDens.mul(0.86), 0.0, 0.88));
  })();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(340, 48, 32), skyMat);
  scene.add(skyDome);

  new HDRLoader().loadAsync(ASSET_BASE + 'kloofendal_38d_partly_cloudy_puresky.hdr').then((hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = hdr;
    scene.environmentIntensity = 0.94;
    if (scene.environmentRotation) scene.environmentRotation.y = 0.52;
  }).catch(() => {});

  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const loadTex = (name, rx = 1, ry = 1, srgb = true) => {
    const t = texLoader.load(ASSET_BASE + name); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };

  // Continuous Headland Height Function (excavated cleanly under the infinity pool basin)
  const groundHeight = (x, z) => {
    if (x > -7.2 && x < 3.9 && z > 1.8 && z < 7.6) return -3.2;
    const dC = Math.hypot(x * 0.70, (z + 1.4) * 0.90);
    let y = -0.35 - Math.max(0, (z - 7.1) * 0.55) - Math.max(0, (dC - 11.8) * 0.34);
    y += 0.12 * Math.sin(x * 0.42 + z * 0.31) * Math.min(1, Math.max(0, (dC - 7.5) * 0.25));
    if (x > -7.5 && x < 6.5 && z > -7.2 && z < 2.2) y = Math.min(y, -0.35);
    return y;
  };

  const hGeo = new THREE.PlaneGeometry(66, 52, 72, 56); hGeo.rotateX(-Math.PI / 2);
  const hp = hGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) hp.setY(i, groundHeight(hp.getX(i), hp.getZ(i)));
  hGeo.computeVertexNormals();
  const headland = new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({
    map: loadTex('rock_face_03.webp', 9, 9, true), normalMap: loadTex('rock_face_03-normal.webp', 9, 9, false),
    normalScale: new THREE.Vector2(1.2, 1.2), color: 0x4b5741, roughness: 0.94
  }));
  headland.receiveShadow = true; scene.add(headland);

  // Coastal volcanic rock outcrops anchoring the Pōhutukawa roots & cushion moss
  const outcropMat = new THREE.MeshStandardMaterial({ map: loadTex('rock_face_03.webp', 2, 2, true), normalMap: loadTex('rock_face_03-normal.webp', 2, 2, false), normalScale: new THREE.Vector2(1.1, 1.1), color: 0x62665e, roughness: 0.92 });
  const rockGeo = new THREE.IcosahedronGeometry(1, 2), rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) { const vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i), n = 1 + 0.16 * Math.sin(vx * 3.1 + vy * 2.4) * Math.cos(vz * 2.9 - vx * 1.7); rPos.setXYZ(i, vx * n, vy * n, vz * n); }
  rockGeo.computeVertexNormals();
  for (const [rx, rz, sx, sy, sz, rot] of [[6.9, 4.9, 1.45, 0.58, 1.25, 0.4], [7.8, 3.8, 0.95, 0.42, 0.85, 1.7], [6.2, 6.2, 0.92, 0.36, 0.82, 2.5], [-10.6, 2.5, 1.65, 0.64, 1.35, 0.9], [-8.4, 5.2, 1.05, 0.44, 0.92, 2.1]]) {
    const rm = new THREE.Mesh(rockGeo, outcropMat); rm.position.set(rx, groundHeight(rx, rz) - 0.12, rz); rm.scale.set(sx, sy, sz); rm.rotation.y = rot; rm.castShadow = rm.receiveShadow = true; scene.add(rm);
  }

  // Real Hauraki Gulf Terrain + Real Harbour Water
  const addGeoUV = (g, ox = 0, oz = 0) => {
    const a = g.attributes.position, uvBuf = new Float32Array(a.count * 2);
    for (let i = 0; i < a.count; i++) { uvBuf[2 * i] = ((a.getX(i) + ox) * 17 + 9800) / 27700; uvBuf[2 * i + 1] = 1 - ((a.getZ(i) + oz) * 17 + 11500) / 22100; }
    g.setAttribute('uv', new THREE.BufferAttribute(uvBuf, 2));
  };
  const landcoverTex = texLoader.load(ASSET_BASE + 'gulf-landcover.webp'); landcoverTex.colorSpace = THREE.SRGBColorSpace;
  gltfLoader.loadAsync(ASSET_BASE + 'gulf-terrain.glb').then((terrain) => {
    const land = terrain.scene.children[0]; if (!land || !land.geometry) return;
    land.geometry.computeVertexNormals(); addGeoUV(land.geometry);
    const vegMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.98 }), W = positionWorld, cover = texture(landcoverTex).rgb;
    const crown = W.x.mul(0.97).add(W.z.mul(0.62)).sin().mul(W.z.mul(0.77).sub(W.x.mul(0.29)).sin()).mul(0.052);
    const patch = W.x.mul(0.24).add(W.z.mul(0.105).sin().mul(2.1)).sin().mul(W.z.mul(0.43).sin()).mul(0.079);
    vegMat.colorNode = cover.mul(vec3(0.84, 0.88, 0.82)).mul(crown.add(patch).add(1.0));
    land.material = vegMat; land.position.set(0, -0.35, -16); scene.add(land);
  }).catch(() => {});

  // === REALISTIC 3D ROLLING GERSTNER SEA (4-wave swells + harbour-water-normals + Fresnel + sun glitter + crest foam) ===
  const oceanNormalTex = loadTex('harbour-water-normals.jpg', 48, 48, false);
  const seaGeom = new THREE.PlaneGeometry(520, 520, 128, 128);
  seaGeom.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshBasicNodeMaterial();
  const wpO = positionWorld;
  const g1 = sin(wpO.x.mul(0.14).add(wpO.z.mul(0.11)).add(time.mul(1.05))).mul(0.34);
  const g2 = cos(wpO.x.mul(0.23).sub(wpO.z.mul(0.19)).add(time.mul(1.42))).mul(0.20);
  const g3 = sin(wpO.z.mul(0.38).add(wpO.x.mul(0.16)).sub(time.mul(1.85))).mul(0.10);
  const g4 = cos(wpO.x.mul(0.55).add(wpO.z.mul(0.42)).add(time.mul(2.35))).mul(0.05);
  const waveH = g1.add(g2).add(g3).add(g4);
  oceanMat.positionNode = positionLocal.add(vec3(0, waveH, 0));
  oceanMat.colorNode = Fn(() => {
    const nUV1 = wpO.xz.mul(0.055).add(vec2(time.mul(0.018), time.mul(0.012)));
    const nUV2 = wpO.xz.mul(0.095).sub(vec2(time.mul(0.014), time.mul(0.021)));
    const nMap = texture(oceanNormalTex, nUV1).rgb.add(texture(oceanNormalTex, nUV2).rgb).sub(1.0);
    const sx = cos(wpO.x.mul(0.14).add(wpO.z.mul(0.11)).add(time.mul(1.05))).mul(0.095).add(nMap.x.mul(0.26));
    const sz = sin(wpO.z.mul(0.38).add(wpO.x.mul(0.16)).sub(time.mul(1.85))).mul(-0.085).add(nMap.y.mul(0.26));
    const N = normalize(vec3(sx.negate(), float(1.0), sz.negate()));
    const V = normalize(cameraPosition.sub(wpO));
    const F = float(0.03).add(float(0.97).mul(pow(float(1.0).sub(max(dot(N, V), 0.0)), 4.6)));
    const R = reflect(V.negate(), N);
    const skyRefl = mix(vec3(0.94, 0.80, 0.68), vec3(0.16, 0.36, 0.60), clamp(R.y.mul(1.8), 0.0, 1.0));
    const H = normalize(sunVec.add(V));
    const spec = pow(max(dot(N, H), 0.0), 48.0).mul(0.58).add(pow(max(dot(N, H), 0.0), 380.0).mul(3.8));
    const deepSea = mix(vec3(0.02, 0.11, 0.17), vec3(0.05, 0.22, 0.28), clamp(waveH.mul(0.8).add(0.45), 0.0, 1.0));
    const foam = smoothstep(0.36, 0.62, waveH.add(nMap.x.mul(0.24))).mul(0.38);
    const lit = mix(deepSea, skyRefl, clamp(F.mul(0.88), 0.10, 0.92)).add(vec3(1.0, 0.90, 0.72).mul(spec)).add(vec3(0.88, 0.92, 0.94).mul(foam));
    const distFade = smoothstep(float(75.0), float(240.0), cameraPosition.sub(wpO).length()).mul(0.76);
    return mix(lit, vec3(0.88, 0.82, 0.76), distFade);
  })();
  const ocean = new THREE.Mesh(seaGeom, oceanMat);
  ocean.position.set(10, -5.05, -24); scene.add(ocean);

  // === PAVILION (Structured into Assembly Groups for House-Builds-Itself Scroll Choreography!) ===
  const pav = new THREE.Group(); scene.add(pav);
  const archBaseGroup = new THREE.Group(), archWallsGroup = new THREE.Group(), archGlassGroup = new THREE.Group(), archRoofGroup = new THREE.Group(), archInteriorGroup = new THREE.Group();
  pav.add(archBaseGroup, archWallsGroup, archGlassGroup, archRoofGroup, archInteriorGroup);
  const floorPlan = buildFloorPlanLinework();
  pav.add(floorPlan.mesh);

  const oakFloorMat = new THREE.MeshStandardMaterial({ map: loadTex('brown_planks_08.webp', 3.5, 3.5, true), normalMap: loadTex('brown_planks_08-n.webp', 3.5, 3.5, false), normalScale: new THREE.Vector2(0.85, 0.85), color: 0xdccab4, roughness: 0.52, metalness: 0.04 });
  const plasterMat = new THREE.MeshStandardMaterial({ map: loadTex('plastered_wall_04.webp', 3, 2, true), normalMap: loadTex('plastered_wall_04-n.webp', 3, 2, false), normalScale: new THREE.Vector2(0.65, 0.65), color: 0xeae2d4, roughness: 0.90 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: loadTex('concrete_wall_006.webp', 2.5, 2, true), normalMap: loadTex('concrete_wall_006-n.webp', 2.5, 2, false), normalScale: new THREE.Vector2(0.95, 0.95), color: 0xb7b1a6, roughness: 0.78 });
  const travertineMat = new THREE.MeshStandardMaterial({ map: loadTex('studio-limestone.webp', 2.5, 2.5, true), color: 0xe6dfd2, roughness: 0.48, metalness: 0.04 });
  const cedarMat = new THREE.MeshStandardMaterial({ map: loadTex('cedar.webp', 3.2, 2.0, true), color: 0xd6b08a, roughness: 0.68 });
  const charredMat = new THREE.MeshStandardMaterial({ map: loadTex('charred.webp', 2.4, 2.4, true), color: 0x3b3531, roughness: 0.86 });
  const deckMat = new THREE.MeshStandardMaterial({ map: loadTex('deck.webp', 4.5, 2.8, true), color: 0xb48c66, roughness: 0.68 });
  const linenNorm = loadTex('rough_linen-n.webp', 3, 3, false);
  const linenMat = new THREE.MeshStandardMaterial({ map: loadTex('rough_linen.webp', 3, 3, true), normalMap: linenNorm, normalScale: new THREE.Vector2(0.75, 0.75), color: 0xefe6d6, roughness: 0.94 });
  const woolMap = loadTex('studio-wool.webp', 4.5, 3.2, true);
  const blackSteelMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.34, metalness: 0.82 });
  const brushedBrassMat = new THREE.MeshStandardMaterial({ color: 0xc8a972, roughness: 0.28, metalness: 0.88 });

  const addTo = (grp, geo, mat, x, y, z, cast = true, recv = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv; grp.add(m); return m; };
  const addBoxTo = (grp, w, h, d, mat, x, y, z) => addTo(grp, new THREE.BoxGeometry(w, h, d), mat, x, y, z);

  // === LUXURY NZ COASTAL PAVILION ARCHITECTURE (upgraded from architectureEngine.js) ===
  const lowIronGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xd4edf7, roughness: 0.05, metalness: 0.08, clearcoat: 1.0, envMapIntensity: 1.45, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide });
  const downlightMat = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: new THREE.Color(0xffdfaa), emissiveIntensity: 2.0, roughness: 0.2 });

  addTo(archBaseGroup, new RoundedBoxGeometry(12.2, 0.26, 6.2, 2, 0.015), oakFloorMat, -0.6, 0.0, -3.4);
  addTo(archBaseGroup, new RoundedBoxGeometry(12.8, 0.24, 3.2, 2, 0.015), deckMat, -0.4, -0.02, 1.35);
  addTo(archBaseGroup, new RoundedBoxGeometry(12.2, 0.10, 0.48, 2, 0.012), deckMat, -0.4, -0.14, 3.05);
  addTo(archBaseGroup, new RoundedBoxGeometry(3.5, 0.26, 8.6, 2, 0.015), travertineMat, 4.95, -0.01, 2.3);

  addBoxTo(archWallsGroup, 3.55, 3.3, 0.36, plasterMat, -4.92, 1.65, -6.28);
  addBoxTo(archWallsGroup, 5.68, 3.3, 0.36, plasterMat, 2.68, 1.65, -6.28);
  addBoxTo(archWallsGroup, 2.98, 1.08, 0.36, plasterMat, -1.65, 2.76, -6.28);
  addBoxTo(archWallsGroup, 2.98, 1.04, 0.38, concreteMat, -1.65, 0.52, -6.27);
  addBoxTo(archWallsGroup, 0.32, 3.3, 6.2, charredMat, -6.65, 1.65, -3.4);
  addBoxTo(archWallsGroup, 0.32, 3.3, 4.4, plasterMat, 5.45, 1.65, -4.3);
  for (let i = 0; i < 20; i++) addBoxTo(archWallsGroup, 0.055, 3.16, 0.055, cedarMat, -6.83, 1.65, -6.2 + i * 0.30);
  addTo(archWallsGroup, new RoundedBoxGeometry(1.95, 3.45, 1.45, 2, 0.02), concreteMat, -4.65, 1.72, -6.45);
  addBoxTo(archRoofGroup, 1.85, 0.12, 1.35, blackSteelMat, -4.65, 3.50, -6.45);
  addTo(archRoofGroup, new RoundedBoxGeometry(1.92, 1.38, 1.40, 2, 0.02), concreteMat, -4.65, 4.24, -6.45);
  addTo(archRoofGroup, new THREE.CylinderGeometry(0.14, 0.14, 0.92, 16), blackSteelMat, -4.65, 5.32, -6.45);
  addTo(archRoofGroup, new THREE.CylinderGeometry(0.24, 0.24, 0.05, 16), blackSteelMat, -4.65, 5.80, -6.45);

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

  const updateFire = buildOutdoorFirePit(archBaseGroup, new THREE.Vector3(4.95, 0.12, 5.15));

  const loungeWarmLight = new THREE.PointLight(0xffdfb2, 4.6, 12.0, 1.4); loungeWarmLight.position.set(-1.1, 2.92, -3.2); archInteriorGroup.add(loungeWarmLight);
  const kitchenWarmLight = new THREE.PointLight(0xffe2ba, 3.2, 10.0, 1.5); kitchenWarmLight.position.set(2.8, 2.85, -3.6); archInteriorGroup.add(kitchenWarmLight);

  // Woven wool rug + Tailored Linen Sofa + Travertine Coffee Table + Kitchen Island + Floor Lamp
  const rugMat = new THREE.MeshStandardNodeMaterial({ map: woolMap, normalMap: linenNorm, normalScale: new THREE.Vector2(0.45, 0.45), color: 0xd8cfc0, roughness: 0.98 });
  const ruv = uv(), rEdge = ruv.x.min(float(1.0).sub(ruv.x)).mul(4.2).min(ruv.y.min(float(1.0).sub(ruv.y)).mul(2.8));
  rugMat.colorNode = mix(vec3(0.76, 0.72, 0.65), vec3(0.42, 0.39, 0.35), rEdge.greaterThan(0.05).and(rEdge.lessThan(0.085)).select(float(1.0), float(0.0)));
  addTo(archInteriorGroup, new RoundedBoxGeometry(4.2, 0.018, 2.8, 3, 0.008), rugMat, -1.65, 0.142, -3.25, false, true);

  const sofaGroup = new THREE.Group(); sofaGroup.position.set(-1.75, 0.13, -4.25); archInteriorGroup.add(sofaGroup);
  const sMesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; sofaGroup.add(m); return m; };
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

  const throwProfile = new THREE.CatmullRomCurve3([[1.00, 0.035], [1.08, 0.060], [1.16, 0.064], [1.23, 0.051], [1.274, 0.006], [1.284, -0.10], [1.286, -0.27], [1.29, -0.36]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const throwGeo = new THREE.PlaneGeometry(1, 1, 36, 42), tp = throwGeo.attributes.position, tuv = throwGeo.attributes.uv;
  for (let k = 0; k < tp.count; k++) { const u = tuv.getX(k), v = 1 - tuv.getY(k), dp = throwProfile.getPoint(v), z = 0.115 + (u - 0.5) * 0.42, armTop = 0.696 - 0.20 * z / 0.87, fold = 0.009 * Math.sin(u * 19 + v * 0.8) + 0.005 * Math.sin(u * 34 - v * 3), out = THREE.MathUtils.smoothstep(v, 0.36, 0.74); tp.setXYZ(k, dp.x + out * (0.012 + fold), armTop + dp.y + (1 - out) * fold, z + 0.009 * Math.sin(v * 6 + u)); }
  throwGeo.computeVertexNormals();
  sMesh(throwGeo, new THREE.MeshStandardMaterial({ map: woolMap, normalMap: linenNorm, normalScale: new THREE.Vector2(0.55, 0.55), color: 0x8e7c67, side: THREE.DoubleSide, roughness: 0.98 }), 0, 0, 0);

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
  islandGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.45, 0.94, -0.18), new THREE.Vector3(0.45, 1.24, -0.18), new THREE.Vector3(0.45, 1.32, -0.06), new THREE.Vector3(0.45, 1.20, 0.05)]), 24, 0.014, 10, false), brushedBrassMat));
  const pendBar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.035, 0.045), brushedBrassMat); pendBar.position.set(0, 2.15, 0); islandGroup.add(pendBar);
  const pendGlow = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.012, 0.03), coveMat); pendGlow.position.set(0, 2.125, 0); islandGroup.add(pendGlow);
  for (const sx of [-0.78, 0.78]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1.05, 6), blackSteelMat); w.position.set(sx, 2.68, 0); islandGroup.add(w); }

  const lampGroup = new THREE.Group(); lampGroup.position.set(-3.35, 0.13, -4.05); archInteriorGroup.add(lampGroup);
  lampGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.03, 24), travertineMat));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 1.52, 12), brushedBrassMat); stem.position.y = 0.76; lampGroup.add(stem);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.34, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xf6ebd8, emissive: 0xffd298, emissiveIntensity: 0.45, roughness: 0.9, side: THREE.DoubleSide })); shade.position.y = 1.48; lampGroup.add(shade);

  Promise.all([gltfLoader.loadAsync(ASSET_BASE + 'mid_century_lounge_chair.glb'), gltfLoader.loadAsync(ASSET_BASE + 'living-room-dog.glb')]).then(([chairGltf, dogGltf]) => {
    const chair = chairGltf.scene, cbb = new THREE.Box3().setFromObject(chair), cScale = 0.84 / Math.max(0.01, cbb.getSize(new THREE.Vector3()).y);
    chair.traverse(n => { if (n.isMesh) { n.castShadow = n.receiveShadow = true; if (n.material) { n.material = n.material.clone(); n.material.roughness = n.material.metalness > 0.38 ? 0.32 : 0.52; } } });
    chair.scale.setScalar(cScale); chair.rotation.y = -2.18; chair.position.set(0.32, 0.145 - cbb.min.y * cScale, -2.62); archInteriorGroup.add(chair);
    const dog = dogGltf.scene, dbb = new THREE.Box3().setFromObject(dog), dScale = 0.34 / Math.max(0.01, dbb.getSize(new THREE.Vector3()).y);
    dog.traverse(n => { if (n.isMesh) { n.castShadow = n.receiveShadow = true; } });
    dog.scale.setScalar(dScale); dog.rotation.y = 0.65; dog.position.set(-2.55, 0.155 - dbb.min.y * dScale, -2.35); archInteriorGroup.add(dog);
  }).catch(() => {});

  // Non-blocking Aquarium (Nachat standard: dark deep-blue, 112 tetras, red/blue discus, porous grey rock, swords)
  let aquarium = { update: () => {} };
  buildPhotorealAquarium(archWallsGroup, new THREE.Vector3(-1.65, 1.62, -6.04)).then((aq) => { aquarium = aq; }).catch((e) => console.warn('Aquarium load:', e));

  // === INFINITY POOL WITH KATE'S LANDSCAPE & POOL PRO v8 WORLEY CAUSTICS (extras/caustics.js) ===
  const poolX = -1.65, poolZ = 4.65, poolW = 9.4, poolD = 4.5, poolDepth = 1.48;
  const tileMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.30, metalness: 0.08 });
  const pw = positionWorld;
  const grout = sin(pw.x.mul(36.0)).abs().smoothstep(0.06, 0.16).mul(sin(pw.z.mul(36.0)).abs().smoothstep(0.06, 0.16));
  const depth = clamp(float(-0.08).sub(pw.y), 0.0, 1.6);
  const absorb = vec3(float(1.0).sub(depth.mul(0.42)).clamp(0.18, 1.0), float(1.0).sub(depth.mul(0.16)).clamp(0.55, 1.0), float(1.0).sub(depth.mul(0.06)).clamp(0.78, 1.0));
  tileMat.colorNode = mix(vec3(0.015, 0.09, 0.13), vec3(0.04, 0.24, 0.32), grout).mul(absorb);

  // Kate's exact v8 Dual-Drifting Worley Pool Floor Caustics (additive sunlight plane)
  const causticMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  causticMat.colorNode = Fn(() => {
    const st = uv().mul(vec2(poolW, poolD).mul(1.55));
    const a = mx_worley_noise_float(vec3(st.x, st.y, time.mul(0.32)));
    const b = mx_worley_noise_float(vec3(st.x.mul(1.37).add(3.1), st.y.mul(1.37).sub(1.7), time.mul(0.41).add(5.0)));
    const ca = pow(float(1).sub(a), float(5)), cb = pow(float(1).sub(b), float(5));
    const c = ca.add(cb).mul(0.55).add(ca.mul(cb).mul(1.6));
    return vec3(0.72, 0.93, 1.0).mul(c).mul(0.68);
  })();

  const poolFloor = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD), tileMat);
  poolFloor.rotation.x = -Math.PI / 2; poolFloor.position.set(poolX, -poolDepth, poolZ); archBaseGroup.add(poolFloor);
  const causticFloor = new THREE.Mesh(new THREE.PlaneGeometry(poolW * 0.97, poolD * 0.95), causticMat);
  causticFloor.rotation.x = -Math.PI / 2; causticFloor.position.set(poolX, -poolDepth + 0.015, poolZ); causticFloor.renderOrder = 2; archBaseGroup.add(causticFloor);
  const addPoolWall = (w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tileMat); m.position.set(x, y, z); m.rotation.y = ry; archBaseGroup.add(m); };
  addPoolWall(poolW, poolDepth, poolX, -poolDepth / 2, poolZ - poolD / 2, 0);
  addPoolWall(poolW, poolDepth, poolX, -poolDepth / 2, poolZ + poolD / 2, Math.PI);
  addPoolWall(poolD, poolDepth, poolX - poolW / 2, -poolDepth / 2, poolZ, Math.PI / 2);
  addPoolWall(poolD, poolDepth, poolX + poolW / 2, -poolDepth / 2, poolZ, -Math.PI / 2);
  for (let s = 0; s < 3; s++) { const st = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.42), tileMat); st.position.set(poolX + poolW / 2 - 1.15, -0.32 - s * 0.26, poolZ - poolD / 2 + 0.26 + s * 0.42); archBaseGroup.add(st); }

  addBoxTo(archBaseGroup, poolW + 0.72, 0.14, 0.36, travertineMat, poolX, -0.02, poolZ - poolD / 2 - 0.18);
  addBoxTo(archBaseGroup, 0.36, 0.14, poolD + 0.36, travertineMat, poolX - poolW / 2 - 0.18, -0.02, poolZ);
  addBoxTo(archBaseGroup, 0.36, 0.14, poolD + 0.36, travertineMat, poolX + poolW / 2 + 0.18, -0.02, poolZ);
  addBoxTo(archBaseGroup, poolW + 0.32, 1.55, 0.18, concreteMat, poolX, -0.88, poolZ + poolD / 2 + 0.08);

  const waterMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const rip1 = sin(pw.x.mul(3.4).add(pw.z.mul(2.2)).add(time.mul(2.1))).mul(0.011);
  const rip2 = cos(pw.z.mul(4.1).sub(pw.x.mul(2.7)).add(time.mul(1.75))).mul(0.008);
  waterMat.positionNode = positionLocal.add(vec3(0, 0, rip1.add(rip2)));
  const wdx = cos(pw.x.mul(3.4).add(pw.z.mul(2.2)).add(time.mul(2.1))).mul(0.04).add(sin(pw.z.mul(6.8).sub(pw.x.mul(4.3)).add(time.mul(2.8))).mul(0.026));
  const wdz = sin(pw.z.mul(4.1).sub(pw.x.mul(2.7)).add(time.mul(1.75))).mul(-0.04).add(cos(pw.x.mul(6.2).add(pw.z.mul(5.1)).sub(time.mul(2.4))).mul(0.026));
  const wN = normalize(vec3(wdx.negate(), float(1.0), wdz.negate())), wV = normalize(cameraPosition.sub(pw));
  const wF = float(0.04).add(float(0.96).mul(pow(float(1.0).sub(max(dot(wN, wV), 0.0)), 4.2)));
  const wR = reflect(wV.negate(), wN), wSky = mix(vec3(0.88, 0.86, 0.84), vec3(0.24, 0.56, 0.84), clamp(wR.y.mul(1.6), 0.0, 1.0));
  const wH = normalize(sunVec.add(wV)), wSpec = pow(max(dot(wN, wH), 0.0), 180.0).mul(2.8);
  waterMat.colorNode = mix(vec3(0.04, 0.40, 0.48), wSky, clamp(wF.mul(0.86), 0.06, 0.88)).add(vec3(1.0, 0.94, 0.84).mul(wSpec));
  waterMat.opacityNode = clamp(float(0.16).add(wF.mul(0.60)).add(wSpec.mul(0.24)), 0.16, 0.84);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD, 64, 36), waterMat);
  waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.set(poolX, -0.09, poolZ); archBaseGroup.add(waterMesh);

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
  }

  // === FRAMING PŌHUTUKAWA + ORGANIC FORKED PERCH BOUGH ===
  const bot = new THREE.Group(); scene.add(bot);
  const barkTex = loadTex('pohutukawa-bark.webp', 1, 1, true), barkNorm = loadTex('pohutukawa-bark-n.webp', 1, 1, false);
  const spraysTex = texLoader.load(ASSET_BASE + 'pohutukawa-sprays.webp'); spraysTex.colorSpace = THREE.SRGBColorSpace; spraysTex.anisotropy = 6;
  const localPos = positionLocal, wHeight = localPos.y.sub(0.48).max(0.0);
  const wPhase = time.mul(0.88).add(localPos.x.mul(0.37)).add(localPos.z.mul(0.24));
  const wSway = wHeight.mul(wHeight).mul(0.0024).mul(wPhase.sin().add(wPhase.mul(1.79).sin().mul(0.23)));
  const windBend = localPos.add(vec3(wSway, wSway.mul(0.035), wSway.mul(0.43)));

  const barkMatStatic = new THREE.MeshStandardMaterial({ map: barkTex, normalMap: barkNorm, normalScale: new THREE.Vector2(1.25, 1.25), vertexColors: true, roughness: 0.94, side: THREE.DoubleSide });
  const sprayMatStatic = new THREE.MeshStandardMaterial({ map: spraysTex, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.72, vertexColors: true });

  // Framing Coastal Pōhutukawa moved back to the flanks (NOT blocking the foreground!)
  const heroRootPos = new THREE.Vector3(9.4, -0.54, 1.5), heroRotY = 0.28, heroScale = new THREE.Vector3(1.06, 1.10, 1.06);
  const perchPoint = new THREE.Vector3(6.75, 2.18, 1.92);
  const heroTree = buildCoastalPohutukawa(257, barkMatStatic, sprayMatStatic, true, []);
  heroTree.position.copy(heroRootPos); heroTree.rotation.y = heroRotY; heroTree.scale.copy(heroScale);
  const flankTree = buildCoastalPohutukawa(501, barkMatStatic, sprayMatStatic, false, []);
  flankTree.position.set(-10.8, -0.78, 2.2); flankTree.rotation.y = 1.92; flankTree.scale.set(0.96, 1.0, 0.96);

  const dynamicMats = new Map();
  for (const tree of [heroTree, flankTree]) {
    tree.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (!dynamicMats.has(o.material)) {
        const src = o.material;
        const m = new THREE.MeshStandardNodeMaterial({ color: src.color, map: src.map, normalMap: src.normalMap, normalScale: src.normalScale, alphaTest: src.alphaTest, roughness: src.roughness, vertexColors: src.vertexColors, side: src.side });
        m.positionNode = windBend; dynamicMats.set(o.material, m);
      }
      o.material = dynamicMats.get(o.material);
    });
    bot.add(tree);
  }

  // === KATE'S DESIGNED NZ NATIVE COASTAL PLANTING ENGINE ===
  const planting = new CoastalPlantingEngine(scene, groundHeight, sunDir);
  planting.addFeatureGroup('ponga', [[8.6, -2.4, 1.08], [9.4, -0.6, 0.94], [8.8, 3.6, 1.02], [-8.8, -2.2, 1.05], [-9.6, -0.4, 0.92], [-8.5, 1.4, 1.0]]);
  planting.addFeatureGroup('nikau', [[9.6, -4.6, 1.06], [8.2, -5.8, 0.92], [-9.2, -5.2, 1.02]]);
  planting.createBed([{ x: 6.8, z: -5.4 }, { x: 12.2, z: -5.0 }, { x: 12.0, z: 7.4 }, { x: 6.9, z: 7.2 }], COASTAL_COMPOSITION, 1.0, 0.72, 19);
  planting.createBed([{ x: -12.4, z: -5.4 }, { x: -7.0, z: -5.2 }, { x: -7.0, z: 7.4 }, { x: -12.2, z: 7.2 }], COASTAL_COMPOSITION, 1.0, 0.72, 37);
  planting.createBed([{ x: -8.2, z: 7.5 }, { x: 7.4, z: 7.5 }, { x: 6.8, z: 10.6 }, { x: -7.6, z: 10.6 }], CLIFF_DRIFT_COMPOSITION, 1.15, 0.74, 53);
  planting.createBed([{ x: -8.0, z: -10.2 }, { x: 7.2, z: -10.2 }, { x: 7.0, z: -6.9 }, { x: -7.8, z: -6.9 }], COASTAL_COMPOSITION, 0.95, 0.72, 71);
  planting.syncInstances();

  const isGrassExcluded = (x, z) => {
    if (x > -7.0 && x < 6.7 && z > -6.8 && z < 7.3) return true;
    for (const b of planting.beds) if (pointInPolygon(x, z, b.points)) return true;
    return false;
  };
  buildFineGrassField(scene, groundHeight, isGrassExcluded, sunDir);

  buildCushionMoss(scene, groundHeight, [
    [6.9, 4.9, 1.7, 36], [7.8, 3.8, 1.2, 24], [6.2, 6.2, 1.2, 24],
    [-10.6, 2.5, 1.8, 36], [-8.4, 5.2, 1.3, 26], [6.9, 1.5, 1.1, 20], [-7.2, 1.8, 1.1, 20]
  ]);

  // Proper Meshed, Rigged Manu Birds (Tūī, Kōtare, Pīwakawaka) flying around the scene!
  let flock = { update: () => {} };
  try { flock = buildManuFlock(perchPoint); scene.add(flock.root); } catch (e) { console.warn('Flock init:', e); }

  const updateMotes = buildGoldenAtmosphere(scene);

  // === SCROLL CHOREOGRAPHY: Golden-Hour Sea Arrival -> Flying Manu & Coast -> House Builds Itself -> Fire Pit & Pool -> Interior & Aquarium ===
  const camPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.6, 4.6, 17.8),
    new THREE.Vector3(6.8, 3.6, 11.4),
    new THREE.Vector3(7.4, 5.2, 8.8),
    new THREE.Vector3(4.6, 2.1, 9.2),
    new THREE.Vector3(1.55, 1.55, -0.55)
  ], false, 'centripetal');

  const lookPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, 1.5, -1.2),
    new THREE.Vector3(0.5, 2.2, 2.6),
    new THREE.Vector3(-0.6, 1.3, -2.8),
    new THREE.Vector3(0.8, 0.35, 4.6),
    new THREE.Vector3(-1.65, 1.28, -4.8)
  ], false, 'centripetal');

  let targetScroll = 0, smoothScroll = 0, px = 0, py = 0, spx = 0, spy = 0;
  const readScroll = () => Math.max(0, Math.min(1, (window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)) / 0.80));
  window.addEventListener('scroll', () => { targetScroll = readScroll(); }, { passive: true });
  window.addEventListener('pointermove', e => { px = (e.clientX / window.innerWidth - 0.5) * 2; py = (e.clientY / window.innerHeight - 0.5) * 2; }, { passive: true });
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.fov = isPortrait() ? 48 : 38; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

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

  const clock = new THREE.Clock(), camPos = new THREE.Vector3(), lookPos = new THREE.Vector3();
  targetScroll = readScroll(); smoothScroll = targetScroll;

  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta()), t = clock.getElapsedTime();
    smoothScroll += (targetScroll - smoothScroll) * (1 - Math.exp(-6.5 * dt));
    spx += (px - spx) * (1 - Math.exp(-4 * dt)); spy += (py - spy) * (1 - Math.exp(-4 * dt));
    camPath.getPointAt(smoothScroll, camPos); lookPath.getPointAt(smoothScroll, lookPos);
    if (isPortrait()) {
      const tuiW = beatWin(smoothScroll, 0.14, 0.22, 0.30, 0.38);
      camPos.z += 0.55 * tuiW + 0.35; camPos.x += 0.14 * tuiW; lookPos.x += 0.12 * tuiW;
    }
    const par = 0.05 + smoothScroll * 0.18;
    camPos.x += spx * par; camPos.y -= spy * par * 0.42;
    camera.position.copy(camPos); camera.lookAt(lookPos);

    // === HOUSE-BUILDS-ITSELF ANIMATION (Floor plan linework -> Walls -> Glass -> Roof) ===
    // Full house visible at opening & after beat; reveals cleanly from floorplan across 0.32..0.52!
    const s = smoothScroll;
    const planAlpha = beatWin(s, 0.28, 0.34, 0.48, 0.54);
    floorPlan.mat.opacity = planAlpha * 0.92;
    floorPlan.mesh.visible = planAlpha > 0.01;
    // During the architectural reveal window (0.30..0.52), walls/glass/roof assemble sequentially!
    const inBuild = s > 0.29 && s < 0.54;
    const wallT = inBuild ? easeOut(rng(s, 0.34, 0.44)) : 1.0;
    const glassT = inBuild ? easeOut(rng(s, 0.39, 0.47)) : 1.0;
    const roofT = inBuild ? easeOut(rng(s, 0.43, 0.51)) : 1.0;
    archWallsGroup.scale.y = Math.max(0.001, wallT);
    archGlassGroup.scale.y = Math.max(0.001, glassT);
    archRoofGroup.position.y = (1 - roofT) * 2.2;
    archRoofGroup.visible = roofT > 0.02;
    archInteriorGroup.visible = wallT > 0.45;

    flock.update(dt, t);
    aquarium.update(t);
    updateFire(t, camera);
    updateMotes(t, camera);

    setBeat(heroOv, 1 - rng(s, 0.06, 0.15));
    setBeat(beatCan, beatWin(s, 0.16, 0.22, 0.29, 0.35));
    setBeat(beatBuild, beatWin(s, 0.35, 0.41, 0.49, 0.55));
    setBeat(beatPool, beatWin(s, 0.56, 0.63, 0.72, 0.78));
    setBeat(beatInt, beatWin(s, 0.79, 0.85, 0.95, 1.00));

    const activeCh = s < 0.16 ? 0 : s < 0.55 ? 1 : s < 0.78 ? 2 : 3;
    chapterBtns.forEach((b, i) => b.classList.toggle('active', i === activeCh));
    if (hint) hint.style.opacity = String(Math.max(0, 1 - s * 10));
    if (progFill) progFill.style.transform = `scaleX(${Math.max(0.03, s).toFixed(4)})`;
    renderer.render(scene, camera);
  });
}

boot();

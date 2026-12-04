import * as THREE from '../pavilion/vendor/three.webgpu.min.js';
import { GLTFLoader } from '../pavilion/vendor/GLTFLoader.js';
import { HDRLoader } from '../pavilion/vendor/HDRLoader.js';
import { RoundedBoxGeometry } from '../pavilion/vendor/RoundedBoxGeometry.js';
import { buildPhotorealAquarium, opticalCausticNode } from './aquarium.js';
import { buildManuTui } from './tui-manu.js';

const {
  vec2, vec3, float, sin, cos, pow, mix, clamp, smoothstep, max, dot,
  normalize, reflect, positionLocal, positionWorld, cameraPosition, time, uv, texture
} = THREE.TSL;

const ASSET_BASE = '/pavilion/assets/';
const LAB_ORIGIN = 'https://' + 'lab.assembl.co.nz';

const LIVE_TOOLS = [
  { cat: 'arch', badge: 'Flagship · Outdoor Living', title: 'Landscape, Garden & Pool Pro', desc: 'Place pools, decks and sculpted NZ native planting on real sites with F9/AS1, HIRB & 2026 NZD pricing.', img: '/pavilion/assets/garden-arrival-wide.webp', path: '/nz-planting-studio/assembl-landscape-pool-pro.html' },
  { cat: 'arch', badge: 'Architecture v5', title: 'NZ Architectural House & Interiors', desc: 'Test cladding, roof profiles, sunlit room views and sloped-site framing with live LINZ parcels & HIRB.', img: '/img/flagship-arch.webp', path: '/architecture/nz-architecture-configurator.html' },
  { cat: 'worlds', badge: 'Marine Fleet', title: 'NZ Luxury Motor Yacht Fleet', desc: '4 Australasian hulls on live Open-Meteo Hauraki Gulf 3D Gerstner waves with cutaway interiors.', img: '/img/flagship-yacht.webp', path: '/architecture/yacht-configurator.html' },
  { cat: 'nature', badge: 'WebGPU TSL Plumage', title: 'Aotearoa Taonga WebGPU Atlas', desc: '10 native fauna specimens with 2,800+ shingled feathers, micro-scales and iridescent Pāua nacre.', img: '/img/flagship-taonga.webp', path: '/manu/taonga-atlas.html' },
  { cat: 'arch', badge: 'Pool Studio', title: 'Architectural Pool Configurator', desc: 'Custom pool geometry, LINZ land-fit, 35,000 L Building Act consent check and Voronoi caustics.', img: '/img/flagship-pool.webp', path: '/nz-planting-studio/assembl-pool-configurator.html' },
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
    a.className = 'tool-visual-card liquid-glass-dark';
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

// Tailored sewn-panel linen cushion with piped welt & natural corner creases
function makeTailoredCushion(width, height, depth, seed) {
  const vertices = [], uvs = [], indices = [], seam = [];
  const rings = 16, longitude = 72;
  function pt(t, r, face) {
    const c = Math.cos(t), s = Math.sin(t);
    const X = Math.sign(c) * Math.pow(Math.abs(c), 0.37);
    const Y = Math.sign(s) * Math.pow(Math.abs(s), 0.37);
    const x = r * X, y = r * Y, edge = 1 - r;
    const edgeRoll = 0.10 + 0.9 * Math.sqrt(Math.max(0, 1 - Math.pow(r, 3.7)));
    const crease = Math.exp(-edge * 6) * Math.sin(edge * 29 + 0.8 * Math.sin(t * 7 + seed)) *
      Math.pow(0.5 + 0.5 * Math.cos(t * 14 + seed), 7);
    const dart = (
      Math.exp(-Math.pow(Math.abs(x) - 0.75 + 0.12 * y, 2) / 0.007) * Math.sin(y * 9 + seed) * 0.014 +
      Math.exp(-Math.pow(Math.abs(y) - 0.76 + 0.10 * x, 2) / 0.009) * Math.cos(x * 14 + seed) * 0.009
    ) * r;
    const full = depth * 0.5 * edgeRoll * (1 - 0.12 * x * y + 0.06 * Math.sin(t * 3 + seed) * r * r);
    const sag = 0.038 * (1 - x * x) * (y * 0.5 + 0.5);
    const pinch = 0.019 * Math.exp(-Math.pow((x + 0.23) * 4, 2) - Math.pow((y - 0.79) * 4, 2)) +
      0.014 * Math.exp(-Math.pow((x - 0.61) * 6, 2) - Math.pow((y - 0.74) * 6, 2));
    return new THREE.Vector3(
      x * width * 0.5 + 0.013 * y * y * Math.sin(seed),
      y * height * 0.5 - sag,
      face * Math.max(0.005, full - 0.027 * crease * r - pinch - dart) + 0.009 * x * y - 0.004 * Math.cos(t * 3 + seed) * r * r
    );
  }
  for (const face of [1, -1]) {
    const offset = vertices.length / 3;
    for (let j = 0; j <= rings; j++) {
      for (let i = 0; i <= longitude; i++) {
        const t = (i / longitude) * Math.PI * 2, p = pt(t, j / rings, face);
        vertices.push(p.x, p.y, p.z);
        uvs.push(p.x / 1.15 + 0.5, p.y / 1.15 + 0.5);
        if (j && i) {
          const a = offset + j * (longitude + 1) + i, b = a - 1, c = a - longitude - 1, d = c - 1;
          if (face === 1) indices.push(d, b, a, d, a, c); else indices.push(d, a, b, d, c, a);
        }
      }
    }
  }
  const outer = rings * (longitude + 1), back = (rings + 1) * (longitude + 1) + outer;
  for (let i = 0; i < longitude; i++) {
    indices.push(outer + i, back + i, outer + i + 1, outer + i + 1, back + i, back + i + 1);
    const p = pt((i / longitude) * Math.PI * 2, 1, 1); p.z -= depth * 0.045; seam.push(p);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices); geo.computeVertexNormals();
  const welt = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam, true), 72, 0.0022, 4, true);
  return { geo, welt };
}

// === REAL COASTAL PŌHUTUKAWA SPECIMEN (from pavilion/pohutukawa.js + coastal-finish.js + Akella 05-moss patina) ===
function buildFloweringSprays(sites) {
  const verts = [], col = [], idx = [], silhouettes = [], uvArr = [];
  let seed = 2331;
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const red = new THREE.Color(0xbc241b), warm = new THREE.Color(0xd53420), anther = new THREE.Color(0xd1a45b), base = new THREE.Color(0x652923);
  function tri(a, b, c, t) {
    const k = verts.length / 3;
    for (const p of [a, b, c]) { verts.push(...p); col.push(t.r, t.g, t.b); }
    idx.push(k, k + 1, k + 2);
  }
  for (const site of sites) {
    if (rnd() > 0.34) continue;
    const [px, py, pz] = site;
    const tilt = rnd() * Math.PI, span = 0.105 + rnd() * 0.04;
    for (let k = 0; k < 2; k++) {
      const a = tilt + k * Math.PI / 2, dx = Math.cos(a) * span, dz = Math.sin(a) * span;
      const quad = [[px - dx, py - 0.015, pz - dz], [px + dx, py - 0.015, pz + dz], [px + dx, py + span * 1.4, pz + dz], [px - dx, py + span * 1.4, pz - dz]];
      for (const i of [0, 1, 2, 0, 2, 3]) { silhouettes.push(...quad[i]); uvArr.push(...[[0, 0], [1, 0], [1, 1], [0, 1]][i]); }
    }
    const clump = 4 + Math.floor(rnd() * 3);
    for (let fl = 0; fl < clump; fl++) {
      const dir = rnd() * 6.283, reach = rnd() * 0.09, x = px + Math.cos(dir) * reach, y = py + rnd() * 0.028, z = pz + Math.sin(dir) * reach, sp = 0.034 + rnd() * 0.025;
      for (let k = 0; k < 21; k++) {
        const a = k * 2.3999 + rnd() * 0.26, r = sp * Math.sqrt((k + 0.5) / 21), dx = Math.cos(a) * r, dz = Math.sin(a) * r, up = 0.025 + 0.032 * (1 - r / sp) + rnd() * 0.010;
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
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide })));
  }
  if (silhouettes.length) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 192; const ctx = c.getContext('2d');
    for (const [ox, oy, rad] of [[88, 145, 66], [154, 122, 84], [55, 124, 47], [185, 145, 54]]) {
      for (let k = 0; k < 94; k++) {
        const a = -Math.PI * 0.99 + rnd() * Math.PI * 0.99, l = rad * (0.41 + 0.59 * Math.sqrt(rnd())), x = ox + Math.cos(a) * l, y = oy + Math.sin(a) * l;
        const t = rnd(); ctx.strokeStyle = t < 0.26 ? '#81251f' : t < 0.74 ? '#bf2421' : '#de4031';
        ctx.lineWidth = 1.8 + rnd() * 1.5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo(ox + (x - ox) * 0.34, oy + (y - oy) * 0.90, x, y); ctx.stroke();
        if (k % 3 === 0) { ctx.fillStyle = '#d78f58'; ctx.fillRect(x, y, 1.55, 1.45); }
      }
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const fans = new THREE.BufferGeometry();
    fans.setAttribute('position', new THREE.Float32BufferAttribute(silhouettes, 3));
    fans.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    fans.computeVertexNormals();
    group.add(new THREE.Mesh(fans, new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.26, side: THREE.DoubleSide, roughness: 0.78 })));
  }
  return group;
}

function buildCoastalPohutukawa(seed, woodMat, sprayMat, foreground = false, clearZones = []) {
  let state = seed;
  const random = () => ((state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296);
  const between = (a, b) => a + (b - a) * random();
  const pt = (x, y, z) => new THREE.Vector3(x, y, z);
  const upVec = pt(0, 1, 0);
  const terminals = [], woodTones = [], trunk = [], woodUV = [], woodIndex = [];
  const blades = [], leafUV = [], leafIndex = [], tones = [];
  const lamina = [], laminaColor = [], laminaUV = [], laminaIndex = [];

  function isBlocked(p) {
    for (const [center, rad] of clearZones) {
      if (p.distanceTo(center) < rad) return true;
    }
    return false;
  }

  function makeGeo(v, u, idx, c) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  function limb(points, r0, r1) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const rings = r0 < 0.011 ? 1 : r0 > 0.16 ? 25 : 6;
    const sides = r0 < 0.011 ? 3 : r0 > 0.16 ? 23 : 6;
    const frames = curve.computeFrenetFrames(rings, false);
    const start = trunk.length / 3, len = curve.getLength(), phase = between(0, 6.28);
    for (let i = 0; i <= rings; i++) {
      const f = i / rings, c = curve.getPointAt(f), r = THREE.MathUtils.lerp(r0, r1, f);
      for (let j = 0; j <= sides; j++) {
        const ang = (j / sides) * 2 * Math.PI, twist = ang + phase + f * 0.48;
        const groove = Math.pow(0.5 + 0.5 * Math.cos(twist * 7 + 0.9 * Math.sin(5 * f + phase)), 6);
        const ridge = 0.105 * Math.cos(3 * twist) + 0.079 * Math.sin(5 * twist - f * 0.35) - 0.1 * groove;
        const ridged = r * (1 + ridge);
        const radial = frames.normals[i].clone().multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[i], Math.sin(ang));
        const v = c.clone().addScaledVector(radial, ridged);
        trunk.push(v.x, v.y, v.z);
        woodUV.push((j / sides) * Math.max(0.45, r0 * 2.15), (f * len) / 1.7);
        // Subtle Akella 05-moss upward-facing coastal lichen/moss patina on sheltered bark surfaces
        const patina = 0.95 - 0.25 * groove + 0.07 * Math.sin(4 * twist + f * 9);
        const upMoss = Math.max(0, radial.y - 0.22) * (0.14 + 0.08 * Math.sin(twist * 3 + f * 7));
        woodTones.push(patina * (0.96 - upMoss * 0.35), patina * (0.99 + upMoss * 0.28), patina * (0.94 - upMoss * 0.42));
        if (i < rings && j < sides) {
          const a = start + i * (sides + 1) + j, b = a + sides + 1;
          woodIndex.push(a, b + 1, b, a, a + 1, b + 1);
        }
      }
    }
    return curve;
  }

  function leafPair(root, heading) {
    if (isBlocked(root)) return;
    const tangent = pt(Math.cos(heading), 0.36, Math.sin(heading)).normalize();
    const cross = pt(-tangent.z, 0, tangent.x).normalize();
    for (const side of [-1, 1]) {
      const tip = tangent.clone().addScaledVector(cross, side * 0.82).normalize();
      const across = pt(-tip.z, 0.24 * side, tip.x).normalize();
      const length = between(0.075, 0.115), width = length * 0.23, start = lamina.length / 3;
      for (const [along, apart, ridge] of [[0, 0, 0], [0.44, -1, 0], [0.48, 0, 0.006], [0.51, 1, 0], [1, 0, -0.012]]) {
        const position = root.clone().addScaledVector(tip, length * along).addScaledVector(across, width * apart);
        lamina.push(position.x, position.y + ridge, position.z);
        laminaUV.push(along, (apart + 1) / 2);
        const tint = 0.70 + 0.42 * along + 0.08 * Math.cos(heading);
        laminaColor.push(0.10 * tint, 0.19 * tint, 0.095 * tint);
      }
      for (const n of [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]) laminaIndex.push(start + n);
    }
  }

  function spray(root, direction, size) {
    if (isBlocked(root)) return;
    const F = direction.normalize();
    const right = pt(1, 0, 0).cross(F).normalize().applyAxisAngle(F, between(-1.45, 1.45));
    const normal = F.clone().cross(right).normalize();
    const col = Math.floor(random() * 4), u = (col % 2) * 0.5, v = Math.floor(col / 2) * 0.5, k = blades.length / 3;
    const shade = between(0.74, 1.18);
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [-0.5, 0.52], [0.5, 0.52], [-0.5, 1], [0.5, 1]]) {
      const pos = root.clone().addScaledVector(F, y * size).addScaledVector(right, x * size).addScaledVector(normal, 0.085 * Math.sin(y * Math.PI) * size);
      blades.push(pos.x, pos.y, pos.z);
      leafUV.push(u + (x + 0.5) * 0.497 + 0.001, v + y * 0.497 + 0.001);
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
      for (let i = 0; i < count; i++) {
        const t = i === 0 ? 0.99 : between(0.5, 0.88);
        twigs(curve.getPoint(t), heading + (i === 0 ? between(-0.45, 0.45) : (i === 1 ? 1 : -1) * between(0.54, 1.52)), length * between(0.62, 0.83), radius * between(0.44, 0.62), level - 1);
      }
    } else {
      for (let j = 0; j < 13; j++) {
        const t = between(0.22, 1), p = curve.getPoint(t), az = heading + between(-2.1, 2.1);
        const shoot = pt(Math.cos(az), between(0.15, 1.24), Math.sin(az)).normalize();
        if (foreground) {
          const size = between(0.36, 0.63);
          const tip = p.clone().addScaledVector(shoot, size);
          if (!isBlocked(tip)) {
            limb([p, p.clone().lerp(tip, 0.5), tip], 0.008, 0.0025);
            if (j % 3 === 0) terminals.push(tip.toArray());
            for (let n = 1; n <= 6; n++) leafPair(p.clone().addScaledVector(shoot, (size * n) / 6), az + n * 0.57);
            if (j % 3 === 0) spray(p, shoot, size * 0.83);
          }
        } else {
          const tPos = p.clone().addScaledVector(shoot, 0.23);
          if (j % 3 === 0 && !isBlocked(tPos)) terminals.push(tPos.toArray());
          spray(p, shoot, between(0.46, 0.82));
          spray(p.clone().addScaledVector(shoot, 0.27), pt(shoot.x + 0.45, between(0.15, 1.1), shoot.z - 0.35), between(0.44, 0.70));
        }
      }
    }
  }

  // Sculptural gnarled trunk + 7 anchoring coastal buttress roots
  const base = pt(0, -0.22, 0), joint = pt(-0.27, 1.18, 0.04);
  limb([base, pt(-0.04, 0.38, 0.08), joint], 0.54, 0.39);
  for (let j = 0; j < 7; j++) {
    const h = j * 0.9 + between(-0.22, 0.22), d = pt(Math.cos(h), 0, Math.sin(h));
    limb([pt(0, 0.36, 0), d.clone().multiplyScalar(0.62).add(pt(0, 0.06, 0)), d.clone().multiplyScalar(between(0.92, 1.23)).add(pt(0, -0.22, 0))], 0.23, 0.045);
  }
  // 5 unequal low coastal forks (sweeping seaward arm + high sheltered crown)
  for (const [x, y, z, spread, girth] of [[-2.75, 2.50, 0.24, 1.86, 0.34], [0.68, 3.48, -0.59, 1.34, 0.31], [1.95, 2.68, 1.05, 1.66, 0.30], [-1.21, 3.07, -1.64, 1.37, 0.25], [-0.63, 2.26, 1.92, 1.58, 0.24]]) {
    const end = pt(x + between(-0.25, 0.2), y + between(-0.16, 0.28), z);
    const start = joint.clone().add(pt(between(-0.15, 0.08), between(-0.61, 0.05), between(-0.1, 0.1)));
    const curve = limb([start, start.clone().add(pt(x * 0.31, 0.32, z * 0.17)), start.clone().lerp(end, 0.61).add(pt(-0.25, 0.14, 0.26)), end.clone().add(pt(-0.18, -0.52, 0.16)), end], girth, girth * 0.49);
    const h = Math.atan2(z, x);
    for (const d of [-0.86, 0.26, 1.12]) {
      twigs(curve.getPoint(d === 0.26 ? 1 : between(0.62, 0.88)), h + d + between(-0.22, 0.22), spread * between(0.82, 1.17), girth * 0.49, 2);
    }
  }

  const group = new THREE.Group();
  const trunkMesh = new THREE.Mesh(makeGeo(trunk, woodUV, woodIndex, woodTones), woodMat);
  trunkMesh.castShadow = trunkMesh.receiveShadow = true; group.add(trunkMesh);
  if (leafIndex.length) {
    const sprayMesh = new THREE.Mesh(makeGeo(blades, leafUV, leafIndex, tones), sprayMat);
    sprayMesh.castShadow = sprayMesh.receiveShadow = true; group.add(sprayMesh);
  }
  if (laminaIndex.length) {
    const lamMesh = new THREE.Mesh(makeGeo(lamina, laminaUV, laminaIndex, laminaColor), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.56 }));
    lamMesh.castShadow = lamMesh.receiveShadow = true; group.add(lamMesh);
  }
  group.add(buildFloweringSprays(terminals));
  return group;
}

// Slender natural mossy perch twig branching off the seaward Pōhutukawa arm
function buildPerchTwig(points, r0, r1, rings, sides, phase) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const frames = curve.computeFrenetFrames(rings, false);
  const len = curve.getLength();
  const pos = [], uvs = [], cols = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const f = i / rings, c = curve.getPointAt(f), r = THREE.MathUtils.lerp(r0, r1, f);
    for (let j = 0; j <= sides; j++) {
      const ang = (j / sides) * Math.PI * 2, twist = ang + phase + f * 0.65;
      const groove = Math.pow(0.5 + 0.5 * Math.cos(twist * 7 + 0.9 * Math.sin(5 * f + phase)), 5);
      const ridge = 0.11 * Math.cos(3 * twist) + 0.08 * Math.sin(5 * twist - f * 0.45) - 0.12 * groove;
      const radial = frames.normals[i].clone().multiplyScalar(Math.cos(ang)).addScaledVector(frames.binormals[i], Math.sin(ang));
      const v = c.clone().addScaledVector(radial, r * (1.0 + ridge));
      pos.push(v.x, v.y, v.z);
      uvs.push((j / sides) * 1.4, (f * len) / 0.34);
      const patina = 0.90 - 0.32 * groove + 0.08 * Math.sin(4 * twist + f * 9);
      const upMoss = Math.max(0, radial.y - 0.15) * 0.22;
      cols.push(patina * (0.94 - upMoss * 0.3), patina * (0.97 + upMoss * 0.32), patina * (0.88 - upMoss * 0.35));
      if (i < rings && j < sides) {
        const a = i * (sides + 1) + j, b = a + sides + 1;
        idx.push(a, b + 1, b, a, a + 1, b + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return { geo, curve };
}

// Ponga / silver fern (Cyathea dealbata): fibrous trunk, arching fronds, silver-white undersides. Built in code.
function buildPonga(seed, height) {
  let sd = seed; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.98 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, height, 10, 6), trunkMat);
  const tp = trunk.geometry.attributes.position;
  for (let i = 0; i < tp.count; i++) { const k = 1 + 0.06 * Math.sin(tp.getY(i) * 23 + Math.atan2(tp.getZ(i), tp.getX(i)) * 5); tp.setX(i, tp.getX(i) * k); tp.setZ(i, tp.getZ(i) * k); }
  trunk.geometry.computeVertexNormals();
  trunk.position.y = height / 2; trunk.castShadow = true; g.add(trunk);
  const pos = [], col = [], idx = [];
  const top = new THREE.Color(0x2c4a1f), under = new THREE.Color(0xc9d2c4), rach = new THREE.Color(0x4a3a22);
  const quad = (a, b, c, d, cl) => { const i0 = pos.length / 3; for (const v of [a, b, c, d]) { pos.push(v.x, v.y, v.z); col.push(cl.r, cl.g, cl.b); } idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); };
  const fronds = 11 + Math.floor(rnd() * 4);
  for (let f = 0; f < fronds; f++) {
    const az = (f / fronds) * Math.PI * 2 + rnd() * 0.3;
    const len = 1.7 + rnd() * 0.7, lift = 0.55 + rnd() * 0.35;
    const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), side = new THREE.Vector3(-dir.z, 0, dir.x);
    const P = (t) => dir.clone().multiplyScalar(t * len).add(new THREE.Vector3(0, height + lift * Math.sin(t * Math.PI * 0.62) - t * t * 0.9, 0));
    const N = 22;
    for (let k = 0; k < N; k++) {
      const t0 = k / N, t1 = (k + 1) / N, a = P(t0), b = P(t1);
      quad(a.clone().addScaledVector(side, -0.012), b.clone().addScaledVector(side, -0.008), b.clone().addScaledVector(side, 0.008), a.clone().addScaledVector(side, 0.012), rach);
      if (t0 < 0.08) continue;
      const pl = 0.36 * Math.sin(Math.PI * Math.min(1, (t0 - 0.04) / 0.98)) + 0.03;
      for (const sgn of [-1, 1]) {
        const tip = a.clone().addScaledVector(side, sgn * pl).addScaledVector(dir, pl * 0.35); tip.y -= pl * 0.28;
        const w = (b.clone().sub(a)).multiplyScalar(0.45);
        quad(a, a.clone().add(w), tip, tip.clone().sub(w.clone().multiplyScalar(0.3)), top);
        const ua = a.clone(), ub = a.clone().add(w), ut = tip.clone(); ua.y -= 0.004; ub.y -= 0.004; ut.y -= 0.004;
        quad(ut, ub, ua, tip.clone().sub(w.clone().multiplyScalar(0.3)).add(new THREE.Vector3(0, -0.004, 0)), under);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const crown = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
  crown.castShadow = crown.receiveShadow = true; g.add(crown);
  return g;
}

// Sculpted 3D Rengarenga lily drifts (Arthropodium cirratum, from pavilion/landscape.js)
function buildRengarengaDrifts(parent, beds) {
  const vertices = [], colors = [], indices = [];
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  function addPt(p, c) { vertices.push(p.x, p.y, p.z); colors.push(...c); return vertices.length / 3 - 1; }
  const green = [0.11, 0.28, 0.115], light = [0.20, 0.37, 0.16], white = [0.94, 0.90, 0.79], pollen = [0.81, 0.56, 0.12];
  function stalk(a, b, r) {
    const d = b.clone().sub(a).normalize(), u = d.clone().cross(v(0.31, 0.05, 0.91)).normalize(), w = d.clone().cross(u);
    const start = vertices.length / 3;
    for (const p of [a, b]) for (let i = 0; i < 5; i++) {
      const t = (i * 2 * Math.PI) / 5;
      addPt(p.clone().addScaledVector(u, r * Math.cos(t)).addScaledVector(w, r * Math.sin(t)), green);
    }
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; indices.push(start + i, start + j, start + 5 + i, start + j, start + 5 + j, start + 5 + i); }
  }
  for (let i = 0; i < 15; i++) {
    const angle = i * 2.39996, len = 0.34 + 0.24 * (0.5 + 0.5 * Math.sin(i * 1.73)), dx = Math.cos(angle), dz = Math.sin(angle);
    const base = vertices.length / 3;
    for (let j = 0; j <= 9; j++) {
      const t = j / 9, reach = len * Math.pow(t, 1.42), width = 0.037 * Math.pow(Math.sin(Math.PI * (0.05 + 0.95 * t)), 0.65);
      for (const k of [-1, 0, 1]) addPt(v(dx * reach + dz * width * k, len * (1.57 * t - 1.09 * t * t) + width * (k === 0 ? 0.42 : 0), dz * reach - dx * width * k), k === 0 ? light : green);
      if (j) { const n = base + j * 3; indices.push(n - 3, n - 2, n, n - 2, n + 1, n, n - 2, n - 1, n + 1, n - 1, n + 2, n + 1); }
    }
  }
  for (let stem = 0; stem < 3; stem++) {
    const a = stem * 2.39996, tip = v(0.15 * Math.cos(a), 0.66 + 0.085 * Math.cos(stem), 0.15 * Math.sin(a));
    stalk(v(0, -0.025, 0), tip, 0.0038);
    for (let i = 0; i < 9; i++) {
      const t = 0.54 + 0.048 * i, ang = i * 2.4 + a, root = tip.clone().multiplyScalar(t);
      const end = root.clone().add(v(0.13 * Math.cos(ang) * (1 - 0.55 * i / 9), 0.07, 0.13 * Math.sin(ang) * (1 - 0.55 * i / 9)));
      stalk(root, end, 0.0016);
      for (let petal = 0; petal < 6; petal++) {
        const d = ang + (petal * Math.PI) / 3, dx = Math.cos(d), dz = Math.sin(d);
        const start = addPt(end, pollen);
        addPt(end.clone().add(v(0.010 * dx + 0.004 * dz, -0.003, 0.010 * dz - 0.004 * dx)), white);
        addPt(end.clone().add(v(0.021 * dx, -0.010, 0.021 * dz)), white);
        addPt(end.clone().add(v(0.010 * dx - 0.004 * dz, -0.003, 0.010 * dz + 0.004 * dx)), white);
        indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices); g.computeVertexNormals();
  const total = beds.reduce((n, b) => n + b[3], 0);
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.65 }), total);
  const obj = new THREE.Object3D(); let idxM = 0;
  for (const [cx, cy, cz, count] of beds) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + cx * 0.64, r = 0.42 * Math.sqrt(i);
      obj.position.set(cx + Math.cos(a) * r, cy, cz + 0.65 * Math.sin(a) * r);
      obj.rotation.y = a; obj.scale.setScalar(0.85 + 0.28 * Math.sin(i * 3.63 + cx));
      obj.updateMatrix(); mesh.setMatrixAt(idxM++, obj.matrix);
    }
  }
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

async function boot() {
  initTools();
  const canvas = document.getElementById('stage-canvas');
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  await renderer.init();

  const scene = new THREE.Scene();
  // Crisp coastal daylight aerial perspective matching kloofendal_38d_partly_cloudy_puresky.hdr
  scene.fog = new THREE.FogExp2(0xcbd9e4, 0.0021);
  const isPortrait = () => window.innerWidth / window.innerHeight < 0.85;
  const camera = new THREE.PerspectiveCamera(isPortrait() ? 48 : 38, window.innerWidth / window.innerHeight, 0.05, 420);

  const sunDir = new THREE.Vector3(0.56, 0.44, -0.70).normalize();
  const sunVec = vec3(sunDir.x, sunDir.y, sunDir.z);

  const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.85);
  sunLight.position.set(24, 19, -22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -15;
  sunLight.shadow.camera.right = 15;
  sunLight.shadow.camera.top = 15;
  sunLight.shadow.camera.bottom = -15;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 68;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0xb6d6f2, 0x4c483d, 0.82));
  const rimLight = new THREE.DirectionalLight(0xffe4c2, 0.65);
  rimLight.position.set(-10, 7, 12); scene.add(rimLight);

  // Instant-first-frame Rayleigh daylight sky (automatically replaced by real photographic Polyhaven HDRI on load!)
  const skyMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  const sd = normalize(positionLocal), sh = clamp(sd.y, 0.0, 1.0);
  let skyCol = mix(vec3(0.82, 0.88, 0.93), vec3(0.42, 0.64, 0.86), pow(sh, 0.42));
  skyCol = mix(skyCol, vec3(0.14, 0.36, 0.66), pow(sh, 0.85));
  skyCol = mix(vec3(0.45, 0.56, 0.65), skyCol, smoothstep(float(-0.12), float(0.02), sd.y));
  const sdot = max(dot(sd, sunVec), 0.0);
  skyCol = skyCol.add(vec3(1.0, 0.92, 0.80).mul(pow(sdot, 14.0)).mul(0.32))
    .add(vec3(1.0, 0.97, 0.90).mul(smoothstep(0.9985, 0.9994, sdot)).mul(2.4));
  skyMat.colorNode = skyCol;
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(320, 40, 24), skyMat);
  scene.add(skyDome);

  // REAL Photographic Partly-Cloudy Sky HDRI (background + physical IBL reflections!)
  new HDRLoader().loadAsync(ASSET_BASE + 'kloofendal_38d_partly_cloudy_puresky.hdr').then((hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = hdr;
    scene.environment = hdr;
    scene.backgroundIntensity = 1.0;
    scene.backgroundBlurriness = 0.0;
    scene.environmentIntensity = 0.92;
    if (scene.backgroundRotation) scene.backgroundRotation.y = 0.52;
    if (scene.environmentRotation) scene.environmentRotation.y = 0.52;
    skyDome.visible = false;
  }).catch(() => {});

  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const loadTex = (name, rx = 1, ry = 1, srgb = true) => {
    const t = texLoader.load(ASSET_BASE + name);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4; return t;
  };

  // Headland terrain cleanly excavated underneath pool basin
  const hGeo = new THREE.PlaneGeometry(66, 52, 72, 56); hGeo.rotateX(-Math.PI / 2);
  const hp = hGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), z = hp.getZ(i);
    if (x > -7.2 && x < 3.9 && z > 1.8 && z < 7.6) { hp.setY(i, -3.2); continue; }
    const dC = Math.hypot(x * 0.72, (z + 1.5) * 0.92);
    let y = -0.35 - Math.max(0, (z - 6.8) * 0.62) - Math.max(0, (dC - 11.2) * 0.36);
    y += 0.14 * Math.sin(x * 0.42 + z * 0.31) * Math.min(1, Math.max(0, (dC - 7.5) * 0.25));
    if (x > -7.5 && x < 6.5 && z > -7.2 && z < 2.2) y = Math.min(y, -0.35);
    hp.setY(i, y);
  }
  hGeo.computeVertexNormals();
  const headland = new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({
    map: loadTex('rock_face_03.webp', 9, 9, true), normalMap: loadTex('rock_face_03-normal.webp', 9, 9, false),
    normalScale: new THREE.Vector2(1.25, 1.25), color: 0x56604d, roughness: 0.94
  }));
  headland.receiveShadow = true; scene.add(headland);

  // Coastal basalt rock outcrops anchoring the Pōhutukawa roots
  const outcropMat = new THREE.MeshStandardMaterial({
    map: loadTex('rock_face_03.webp', 2, 2, true), normalMap: loadTex('rock_face_03-normal.webp', 2, 2, false),
    normalScale: new THREE.Vector2(1.1, 1.1), color: 0x676b62, roughness: 0.92
  });
  const rockGeo = new THREE.IcosahedronGeometry(1, 2);
  const rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i);
    const n = 1 + 0.16 * Math.sin(vx * 3.1 + vy * 2.4) * Math.cos(vz * 2.9 - vx * 1.7);
    rPos.setXYZ(i, vx * n, vy * n, vz * n);
  }
  rockGeo.computeVertexNormals();
  for (const [rx, ry, rz, sx, sy, sz, rot] of [
    [6.9, -0.52, 4.9, 1.45, 0.58, 1.25, 0.4], [7.8, -0.58, 3.8, 0.95, 0.42, 0.85, 1.7],
    [6.1, -0.55, 5.9, 0.88, 0.36, 0.78, 2.5], [-10.6, -0.68, 2.5, 1.65, 0.64, 1.35, 0.9],
    [-8.4, -0.48, 5.2, 1.05, 0.44, 0.92, 2.1]
  ]) {
    const rm = new THREE.Mesh(rockGeo, outcropMat);
    rm.position.set(rx, ry, rz); rm.scale.set(sx, sy, sz); rm.rotation.y = rot;
    rm.castShadow = rm.receiveShadow = true; scene.add(rm);
  }

  // === REAL HAURAKI GULF TERRAIN (gulf-terrain.glb + gulf-landcover.webp) & REAL HARBOUR WATER ===
  const addGeoUV = (g, ox = 0, oz = 0) => {
    const a = g.attributes.position, uvBuf = new Float32Array(a.count * 2);
    for (let i = 0; i < a.count; i++) {
      uvBuf[2 * i] = ((a.getX(i) + ox) * 17 + 9800) / 27700;
      uvBuf[2 * i + 1] = 1 - ((a.getZ(i) + oz) * 17 + 11500) / 22100;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvBuf, 2));
  };

  const landcoverTex = texLoader.load(ASSET_BASE + 'gulf-landcover.webp');
  landcoverTex.colorSpace = THREE.SRGBColorSpace;
  gltfLoader.loadAsync(ASSET_BASE + 'gulf-terrain.glb').then((terrain) => {
    const land = terrain.scene.children[0];
    if (!land || !land.geometry) return;
    land.geometry.computeVertexNormals();
    addGeoUV(land.geometry);
    const vegMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.98 });
    const W = positionWorld;
    const cover = texture(landcoverTex).rgb;
    const crown = W.x.mul(0.97).add(W.z.mul(0.62)).sin().mul(W.z.mul(0.77).sub(W.x.mul(0.29)).sin()).mul(0.052);
    const patch = W.x.mul(0.24).add(W.z.mul(0.105).sin().mul(2.1)).sin().mul(W.z.mul(0.43).sin()).mul(0.079);
    vegMat.colorNode = cover.mul(vec3(0.84, 0.88, 0.82)).mul(crown.add(patch).add(1.0));
    land.material = vegMat;
    land.position.set(0, -0.35, -16);
    land.castShadow = false; land.receiveShadow = false;
    scene.add(land);
  }).catch(() => {});

  // Real Hauraki Gulf Ocean with harbour-water-normals.jpg + HDRI sky Fresnel reflections
  const oceanNormalTex = loadTex('harbour-water-normals.jpg', 42, 42, false);
  const seaPhotoTex = texLoader.load(ASSET_BASE + 'gulf-water.webp');
  seaPhotoTex.colorSpace = THREE.SRGBColorSpace;
  const seaGeom = new THREE.PlaneGeometry(760, 760, 1, 1);
  seaGeom.rotateX(-Math.PI / 2);
  addGeoUV(seaGeom, 40, -16);
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x7fa9b8,
    map: seaPhotoTex,
    normalMap: oceanNormalTex,
    normalScale: new THREE.Vector2(0.32, 0.26),
    roughness: 0.16,
    metalness: 0.06,
    envMapIntensity: 1.18,
    clearcoat: 0.55,
    clearcoatRoughness: 0.14
  });
  const ocean = new THREE.Mesh(seaGeom, oceanMat);
  ocean.position.set(40, -5.05, -24);
  scene.add(ocean);

  // === PAVILION & REAL INTERIOR ===
  const pav = new THREE.Group(); scene.add(pav);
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

  const addMesh = (geo, mat, x, y, z, cast = true, recv = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv; pav.add(m); return m; };
  const addBox = (w, h, d, mat, x, y, z) => addMesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

  addBox(12.2, 0.26, 6.2, oakFloorMat, -0.6, 0.0, -3.4);
  addBox(12.8, 0.24, 3.2, deckMat, -0.4, -0.02, 1.35);
  addBox(3.4, 0.26, 8.2, travertineMat, 4.9, -0.01, 2.2);
  addBox(13.6, 0.16, 7.6, blackSteelMat, -0.4, 3.44, -2.9);
  addBox(13.2, 0.06, 7.2, cedarMat, -0.4, 3.33, -2.9);
  for (let i = 0; i < 18; i++) addBox(0.055, 0.075, 7.1, cedarMat, -6.5 + i * 0.72, 3.27, -2.9);

  // Rear plaster wall with clean recessed opening for aquarium (zero z-fighting!)
  addBox(3.55, 3.3, 0.36, plasterMat, -4.92, 1.65, -6.28);
  addBox(5.68, 3.3, 0.36, plasterMat, 2.68, 1.65, -6.28);
  addBox(2.98, 1.08, 0.36, plasterMat, -1.65, 2.76, -6.28);
  addBox(2.98, 1.04, 0.38, concreteMat, -1.65, 0.52, -6.27);
  addBox(0.32, 3.3, 6.2, charredMat, -6.65, 1.65, -3.4);
  addBox(0.32, 3.3, 4.4, plasterMat, 5.45, 1.65, -4.3);
  for (const mx of [-6.45, -2.95, 1.85, 5.25]) addBox(0.065, 3.22, 0.085, blackSteelMat, mx, 1.72, -0.35);
  addBox(11.9, 0.07, 0.09, blackSteelMat, -0.6, 3.28, -0.35);

  const coveMat = new THREE.MeshBasicMaterial({ color: 0xffe4be });
  addMesh(new THREE.BoxGeometry(10.8, 0.025, 0.06), coveMat, -0.5, 3.24, -6.02, false, false);
  const loungeWarmLight = new THREE.PointLight(0xffdfb2, 4.6, 12.0, 1.4); loungeWarmLight.position.set(-1.1, 2.92, -3.2); pav.add(loungeWarmLight);
  const kitchenWarmLight = new THREE.PointLight(0xffe2ba, 3.2, 10.0, 1.5); kitchenWarmLight.position.set(2.8, 2.85, -3.6); pav.add(kitchenWarmLight);

  // Woven wool rug + Tailored Linen Sofa + Travertine Coffee Table + Kitchen Island + Floor Lamp
  const rugMat = new THREE.MeshStandardNodeMaterial({ map: woolMap, normalMap: linenNorm, normalScale: new THREE.Vector2(0.45, 0.45), color: 0xd8cfc0, roughness: 0.98 });
  const ruv = uv(), rEdge = ruv.x.min(float(1.0).sub(ruv.x)).mul(4.2).min(ruv.y.min(float(1.0).sub(ruv.y)).mul(2.8));
  rugMat.colorNode = mix(vec3(0.76, 0.72, 0.65), vec3(0.42, 0.39, 0.35), rEdge.greaterThan(0.05).and(rEdge.lessThan(0.085)).select(float(1.0), float(0.0)));
  addMesh(new RoundedBoxGeometry(4.2, 0.018, 2.8, 3, 0.008), rugMat, -1.65, 0.142, -3.25, false, true);

  const sofaGroup = new THREE.Group(); sofaGroup.position.set(-1.75, 0.13, -4.25); pav.add(sofaGroup);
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
  const coffeeGroup = new THREE.Group(); coffeeGroup.position.set(-1.65, 0.15, -2.78); coffeeGroup.rotation.y = -0.10; pav.add(coffeeGroup);
  const cTop = new THREE.Mesh(topGeo, travertineMat); cTop.position.set(0, 0.34, 0); cTop.castShadow = cTop.receiveShadow = true; coffeeGroup.add(cTop);
  for (const ox of [-0.42, 0.42]) { const foot = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.33, 0.46, 4, 0.028), travertineMat); foot.position.set(ox, 0.165, 0); coffeeGroup.add(foot); }
  const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.06, 0.014], [0.095, 0.032], [0.14, 0.056], [0.152, 0.072], [0.146, 0.078], [0.132, 0.066], [0.075, 0.038], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 48), new THREE.MeshPhysicalMaterial({ color: 0x868074, roughness: 0.42, clearcoat: 0.18, clearcoatRoughness: 0.32 }));
  bowl.position.set(0.28, 0.398, 0.02); coffeeGroup.add(bowl);
  const book = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.038, 0.22, 3, 0.004), new THREE.MeshStandardMaterial({ color: 0x3b3832, roughness: 0.85 }));
  book.position.set(-0.26, 0.415, 0.04); book.rotation.y = 0.18; coffeeGroup.add(book);

  const islandGroup = new THREE.Group(); islandGroup.position.set(2.65, 0.13, -3.55); pav.add(islandGroup);
  const iBody = new THREE.Mesh(new RoundedBoxGeometry(2.85, 0.88, 0.96, 3, 0.012), charredMat); iBody.position.set(0, 0.44, 0); islandGroup.add(iBody);
  for (let i = 0; i < 34; i++) { const slat = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.84, 0.025), cedarMat); slat.position.set(-1.36 + i * 0.082, 0.44, 0.485); islandGroup.add(slat); }
  const iTop = new THREE.Mesh(new RoundedBoxGeometry(2.96, 0.065, 1.06, 4, 0.015), travertineMat); iTop.position.set(0, 0.91, 0); islandGroup.add(iTop);
  islandGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.45, 0.94, -0.18), new THREE.Vector3(0.45, 1.24, -0.18), new THREE.Vector3(0.45, 1.32, -0.06), new THREE.Vector3(0.45, 1.20, 0.05)]), 24, 0.014, 10, false), brushedBrassMat));
  const pendBar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.035, 0.045), brushedBrassMat); pendBar.position.set(0, 2.15, 0); islandGroup.add(pendBar);
  const pendGlow = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.012, 0.03), coveMat); pendGlow.position.set(0, 2.125, 0); islandGroup.add(pendGlow);
  for (const sx of [-0.78, 0.78]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1.05, 6), blackSteelMat); w.position.set(sx, 2.68, 0); islandGroup.add(w); }

  const lampGroup = new THREE.Group(); lampGroup.position.set(-3.35, 0.13, -4.05); pav.add(lampGroup);
  lampGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.03, 24), travertineMat));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 1.52, 12), brushedBrassMat); stem.position.y = 0.76; lampGroup.add(stem);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.34, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xf6ebd8, emissive: 0xffd298, emissiveIntensity: 0.45, roughness: 0.9, side: THREE.DoubleSide })); shade.position.y = 1.48; lampGroup.add(shade);

  // Real Photorealistic GLB Furniture + Franklin
  Promise.all([gltfLoader.loadAsync(ASSET_BASE + 'mid_century_lounge_chair.glb'), gltfLoader.loadAsync(ASSET_BASE + 'living-room-dog.glb')]).then(([chairGltf, dogGltf]) => {
    const chair = chairGltf.scene, cbb = new THREE.Box3().setFromObject(chair), cScale = 0.84 / Math.max(0.01, cbb.getSize(new THREE.Vector3()).y);
    chair.traverse(n => { if (n.isMesh) { n.castShadow = n.receiveShadow = true; if (n.material) { n.material = n.material.clone(); n.material.roughness = n.material.metalness > 0.38 ? 0.32 : 0.52; } } });
    chair.scale.setScalar(cScale); chair.rotation.y = -2.18; chair.position.set(0.32, 0.145 - cbb.min.y * cScale, -2.62); pav.add(chair);

    const dog = dogGltf.scene, dbb = new THREE.Box3().setFromObject(dog), dScale = 0.34 / Math.max(0.01, dbb.getSize(new THREE.Vector3()).y);
    dog.traverse(n => { if (n.isMesh) { n.castShadow = n.receiveShadow = true; } });
    dog.scale.setScalar(dScale); dog.rotation.y = 0.65; dog.position.set(-2.55, 0.155 - dbb.min.y * dScale, -2.35); pav.add(dog);
  }).catch(() => {});

  // Non-blocking Aquarium load (never blocks Frame 1!)
  let aquarium = { update: () => {} };
  buildPhotorealAquarium(pav, new THREE.Vector3(-1.65, 1.62, -6.04)).then((aq) => { aquarium = aq; }).catch((e) => console.warn('Aquarium load:', e));

  // === INFINITY POOL WITH BEER-LAMBERT DEPTH & AKELLA OPTICAL HESSIAN CAUSTICS ===
  const poolX = -1.65, poolZ = 4.65, poolW = 9.4, poolD = 4.5, poolDepth = 1.48;
  const tileMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.32, metalness: 0.08 });
  const pw = positionWorld;
  const grout = sin(pw.x.mul(36.0)).abs().smoothstep(0.06, 0.16).mul(sin(pw.z.mul(36.0)).abs().smoothstep(0.06, 0.16));
  const depth = clamp(float(-0.08).sub(pw.y), 0.0, 1.6);
  const absorb = vec3(float(1.0).sub(depth.mul(0.42)).clamp(0.18, 1.0), float(1.0).sub(depth.mul(0.16)).clamp(0.55, 1.0), float(1.0).sub(depth.mul(0.06)).clamp(0.78, 1.0));
  const caustRaw = opticalCausticNode(pw.xz.add(vec2(pw.y.mul(0.42), pw.y.mul(-0.32))), 1.45, 0.92);
  const caust = clamp(caustRaw.sub(0.82).max(0.0).div(3.8), 0.0, 1.8);
  tileMat.colorNode = mix(vec3(0.015, 0.09, 0.13), vec3(0.04, 0.24, 0.32), grout).mul(absorb);
  tileMat.emissiveNode = mix(vec3(0.02, 0.22, 0.30), vec3(0.68, 0.98, 1.0), clamp(caust.mul(0.9), 0.0, 1.0)).mul(caust.mul(1.25));

  const poolFloor = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD), tileMat);
  poolFloor.rotation.x = -Math.PI / 2; poolFloor.position.set(poolX, -poolDepth, poolZ); pav.add(poolFloor);
  const addPoolWall = (w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tileMat); m.position.set(x, y, z); m.rotation.y = ry; pav.add(m); };
  addPoolWall(poolW, poolDepth, poolX, -poolDepth / 2, poolZ - poolD / 2, 0);
  addPoolWall(poolW, poolDepth, poolX, -poolDepth / 2, poolZ + poolD / 2, Math.PI);
  addPoolWall(poolD, poolDepth, poolX - poolW / 2, -poolDepth / 2, poolZ, Math.PI / 2);
  addPoolWall(poolD, poolDepth, poolX + poolW / 2, -poolDepth / 2, poolZ, -Math.PI / 2);
  for (let s = 0; s < 3; s++) { const st = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.42), tileMat); st.position.set(poolX + poolW / 2 - 1.15, -0.32 - s * 0.26, poolZ - poolD / 2 + 0.26 + s * 0.42); pav.add(st); }

  addBox(poolW + 0.72, 0.14, 0.36, travertineMat, poolX, -0.02, poolZ - poolD / 2 - 0.18);
  addBox(0.36, 0.14, poolD + 0.36, travertineMat, poolX - poolW / 2 - 0.18, -0.02, poolZ);
  addBox(0.36, 0.14, poolD + 0.36, travertineMat, poolX + poolW / 2 + 0.18, -0.02, poolZ);
  addBox(poolW + 0.32, 1.55, 0.18, concreteMat, poolX, -0.88, poolZ + poolD / 2 + 0.08);

  const waterMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const rip1 = sin(pw.x.mul(3.4).add(pw.z.mul(2.2)).add(time.mul(2.1))).mul(0.012);
  const rip2 = cos(pw.z.mul(4.1).sub(pw.x.mul(2.7)).add(time.mul(1.75))).mul(0.009);
  waterMat.positionNode = positionLocal.add(vec3(0, 0, rip1.add(rip2)));
  const wdx = cos(pw.x.mul(3.4).add(pw.z.mul(2.2)).add(time.mul(2.1))).mul(0.042).add(sin(pw.z.mul(6.8).sub(pw.x.mul(4.3)).add(time.mul(2.8))).mul(0.028));
  const wdz = sin(pw.z.mul(4.1).sub(pw.x.mul(2.7)).add(time.mul(1.75))).mul(-0.042).add(cos(pw.x.mul(6.2).add(pw.z.mul(5.1)).sub(time.mul(2.4))).mul(0.028));
  const wN = normalize(vec3(wdx.negate(), float(1.0), wdz.negate())), wV = normalize(cameraPosition.sub(pw));
  const wF = float(0.04).add(float(0.96).mul(pow(float(1.0).sub(max(dot(wN, wV), 0.0)), 4.2)));
  const wR = reflect(wV.negate(), wN), wSky = mix(vec3(0.84, 0.90, 0.95), vec3(0.24, 0.56, 0.84), clamp(wR.y.mul(1.6), 0.0, 1.0));
  const wH = normalize(sunVec.add(wV)), wSpec = pow(max(dot(wN, wH), 0.0), 180.0).mul(2.8);
  waterMat.colorNode = mix(vec3(0.04, 0.42, 0.50), wSky, clamp(wF.mul(0.88), 0.06, 0.88)).add(vec3(1.0, 0.96, 0.88).mul(wSpec));
  waterMat.opacityNode = clamp(float(0.16).add(wF.mul(0.62)).add(wSpec.mul(0.25)), 0.16, 0.86);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD, 64, 36), waterMat);
  waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.set(poolX, -0.09, poolZ); pav.add(waterMesh);

  const fenceGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xdff4fa, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const spigotMat = new THREE.MeshStandardMaterial({ color: 0xcfd4d8, roughness: 0.22, metalness: 0.92 });
  for (let i = 0; i < 3; i++) {
    const gz = 2.95 + i * 1.48;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.015, 1.22, 1.42), fenceGlassMat); panel.position.set(3.45, 0.62, gz); pav.add(panel);
    for (const dz of [-0.46, 0.46]) { const spig = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.045), spigotMat); spig.position.set(3.45, 0.08, gz + dz); pav.add(spig); }
  }

  for (const lz of [1.95, 3.35]) {
    const lg = new THREE.Group(); lg.position.set(4.85, 0.13, lz); lg.rotation.y = -Math.PI / 2; pav.add(lg);
    lg.add(new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.08, 1.92, 3, 0.02), sofaTimber));
    const matL = new THREE.Mesh(new RoundedBoxGeometry(0.70, 0.09, 1.32, 4, 0.03), linenMat); matL.position.set(0, 0.08, 0.26); lg.add(matL);
    const backL = new THREE.Mesh(new RoundedBoxGeometry(0.70, 0.09, 0.62, 4, 0.03), linenMat); backL.position.set(0, 0.24, -0.64); backL.rotation.x = 0.52; lg.add(backL);
  }

  // === FULL SCULPTURAL COASTAL PŌHUTUKAWA SPECIMENS + NATIVE COASTAL GARDEN ===
  const bot = new THREE.Group(); scene.add(bot);
  const barkTex = loadTex('pohutukawa-bark.webp', 1, 1, true);
  const barkNorm = loadTex('pohutukawa-bark-n.webp', 1, 1, false);
  const spraysTex = texLoader.load(ASSET_BASE + 'pohutukawa-sprays.webp');
  spraysTex.colorSpace = THREE.SRGBColorSpace; spraysTex.anisotropy = 6;

  // Continuous TSL wind sway anchored at roots (exact pavilion/pohutukawa.js physics)
  const localPos = positionLocal;
  const wHeight = localPos.y.sub(0.48).max(0.0);
  const wPhase = time.mul(0.88).add(localPos.x.mul(0.37)).add(localPos.z.mul(0.24));
  const wSway = wHeight.mul(wHeight).mul(0.0024).mul(wPhase.sin().add(wPhase.mul(1.79).sin().mul(0.23)));
  const windBend = localPos.add(vec3(wSway, wSway.mul(0.035), wSway.mul(0.43)));

  const barkMatStatic = new THREE.MeshStandardMaterial({ map: barkTex, normalMap: barkNorm, normalScale: new THREE.Vector2(1.15, 1.15), vertexColors: true, roughness: 0.94, side: THREE.DoubleSide });
  const sprayMatStatic = new THREE.MeshStandardMaterial({ map: spraysTex, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.72, vertexColors: true });

  // Natural mossy perch twig branching cleanly from the hero Pōhutukawa trunk into the hero frame
  const perchBough = buildPerchTwig([
    new THREE.Vector3(4.10, 1.92, 3.92),
    new THREE.Vector3(3.75, 2.02, 3.82),
    new THREE.Vector3(2.48, 2.08, 3.58),
    new THREE.Vector3(1.38, 2.18, 3.38)
  ], 0.024, 0.009, 40, 16, 1.8);
  const perchMesh = new THREE.Mesh(perchBough.geo, barkMatStatic);
  perchMesh.castShadow = perchMesh.receiveShadow = true;
  bot.add(perchMesh);

  // Seat verbatim 2,500-feather Manu Tūī directly around the perch twig (ZERO floating!)
  const perchPoint = perchBough.curve.getPointAt(0.57).clone();
  perchPoint.y += 0.012;

  // Convert hero clear zones into hero-tree local space so ZERO foliage pokes through the Tūī or camera lens
  const heroRootPos = new THREE.Vector3(6.75, -0.58, 4.82);
  const heroRotY = 0.22;
  const heroScale = new THREE.Vector3(1.08, 1.12, 1.08);
  const toHeroLocal = (worldPt) => {
    const v = worldPt.clone().sub(heroRootPos);
    v.applyAxisAngle(new THREE.Vector3(0, 1, 0), -heroRotY);
    v.divide(heroScale);
    return v;
  };
  const camSightCenter = perchPoint.clone().add(new THREE.Vector3(-0.08, 0.22, 0.72));
  const heroClearZones = [
    [toHeroLocal(perchPoint), 0.78],
    [toHeroLocal(camSightCenter), 1.18]
  ];

  // Hero Coastal Pōhutukawa (full multi-forked gnarled tree with 3D leaves + crimson bottlebrush umbels!)
  const heroTree = buildCoastalPohutukawa(257, barkMatStatic, sprayMatStatic, true, heroClearZones);
  heroTree.position.copy(heroRootPos);
  heroTree.rotation.y = heroRotY;
  heroTree.scale.copy(heroScale);

  // Second Coastal Pōhutukawa flanking the far-left rocky headland
  const flankTree = buildCoastalPohutukawa(501, barkMatStatic, sprayMatStatic, false, []);
  flankTree.position.set(-10.8, -0.78, 2.5);
  flankTree.rotation.y = 1.92;
  flankTree.scale.set(0.94, 0.98, 0.94);

  // Upgrade all Pōhutukawa tree materials (wood, 3D lamina, sprays, crimson flowers) to shared continuous TSL wind sway
  const dynamicMats = new Map();
  for (const tree of [heroTree, flankTree]) {
    tree.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (!dynamicMats.has(o.material)) {
        const src = o.material;
        const m = new THREE.MeshStandardNodeMaterial({
          color: src.color, map: src.map, normalMap: src.normalMap, normalScale: src.normalScale,
          alphaTest: src.alphaTest, roughness: src.roughness, vertexColors: src.vertexColors, side: src.side
        });
        m.positionNode = windBend;
        dynamicMats.set(o.material, m);
      }
      o.material = dynamicMats.get(o.material);
    });
    bot.add(tree);
  }

  // Real 3D Rengarenga coastal lily drifts along rocky borders outside the pool
  buildRengarengaDrifts(bot, [
    [7.4, -0.40, 3.1, 8], [7.3, -0.42, 5.7, 7],
    [-7.6, -0.40, 3.4, 8], [-7.8, -0.44, 6.1, 7]
  ]);

  // NZ ponga (silver fern) on the headland edges, clear of the pool and deck
  for (const [x, y, z, h, sd, ry] of [[9.6, -0.42, 2.2, 2.3, 11, 0.3], [10.4, -0.45, 6.0, 2.9, 23, 1.4], [-10.0, -0.42, 3.1, 2.6, 37, 2.2], [-9.4, -0.46, 7.4, 2.1, 51, 0.8]]) {
    const pg = buildPonga(sd, h); pg.position.set(x, y, z); pg.rotation.y = ry; bot.add(pg);
  }

  // Real 3D Ferns, Shrubs & Grasses — STRICTLY outside the pool basin & timber deck
  Promise.all([
    Promise.resolve(null),
    gltfLoader.loadAsync(ASSET_BASE + 'shrub_03.glb'),
    gltfLoader.loadAsync(ASSET_BASE + 'grass_medium_01.glb')
  ]).then(([fernGltf, shrubGltf, grassGltf]) => {
    const placeClones = (srcScene, spots) => {
      for (const [x, y, z, s, ry] of spots) {
        const o = srcScene.clone(true); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry;
        o.traverse(n => { if (n.isMesh && n.material) { n.material.side = THREE.DoubleSide; n.material.alphaTest = 0.25; } });
        bot.add(o);
      }
    };
    placeClones(shrubGltf.scene, [
      [8.4, -0.40, 1.2, 3.4, 0.3], [8.6, -0.40, 4.8, 3.8, 1.7], [8.0, -0.45, 6.8, 3.3, 2.8],
      [-8.5, -0.38, 1.6, 3.4, 0.8], [-8.8, -0.42, 5.0, 3.8, 2.1], [-8.3, -0.45, 7.0, 3.1, 1.1]
    ]);
    placeClones(grassGltf.scene, [
      [6.4, -0.35, 8.1, 8.5, 0.4], [5.0, -0.40, 8.3, 7.8, 1.8], [-6.4, -0.35, 8.1, 8.4, 0.9],
      [-4.8, -0.40, 8.4, 7.8, 2.5], [7.8, -0.35, 3.0, 7.4, 1.2], [-8.0, -0.35, 3.4, 7.6, 0.5]
    ]);
  }).catch(() => {});

  let tui = { update: () => {} };
  try {
    tui = buildManuTui(perchPoint);
    scene.add(tui.root);
  } catch (e) { console.warn('Tui init warning:', e); }

  // Scroll-Driven Cinematic Camera Spline (Tūī -> Pōhutukawa Canopy -> Pool Caustics -> Real Interior & Aquarium -> Gulf)
  const p = perchPoint;
  const camPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(p.x - 0.35, p.y + 0.34, p.z + 1.95),
    new THREE.Vector3(p.x + 1.15, p.y + 0.62, p.z + 3.25),
    new THREE.Vector3(2.85, 2.65, 8.85),
    new THREE.Vector3(1.65, 1.55, -0.45),
    new THREE.Vector3(-1.4, 5.8, 14.5)
  ], false, 'centripetal');

  const lookPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(p.x - 0.14, p.y + 0.16, p.z - 0.04),
    new THREE.Vector3(1.2, 1.65, 1.8),
    new THREE.Vector3(-1.6, -0.45, 4.4),
    new THREE.Vector3(-1.65, 1.22, -4.6),
    new THREE.Vector3(2.0, 0.2, -32.0)
  ], false, 'centripetal');

  let targetScroll = 0, smoothScroll = 0, px = 0, py = 0, spx = 0, spy = 0;
  const readScroll = () => Math.max(0, Math.min(1, (window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)) / 0.78));
  window.addEventListener('scroll', () => { targetScroll = readScroll(); }, { passive: true });
  window.addEventListener('pointermove', e => { px = (e.clientX / window.innerWidth - 0.5) * 2; py = (e.clientY / window.innerHeight - 0.5) * 2; }, { passive: true });
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.fov = isPortrait() ? 48 : 38; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

  const heroOv = document.getElementById('hero-overlay'), beatCan = document.getElementById('beat-canopy'), beatPool = document.getElementById('beat-pool'), beatInt = document.getElementById('beat-interior'), progFill = document.getElementById('scroll-progress-fill'), hint = document.getElementById('scroll-hint');
  // Scrolltide single-loop BEATS progress windows
  const rng = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const beatWin = (v, inA, inB, outA, outB) => easeOut(rng(v, inA, inB)) * (1 - rng(v, outA, outB));
  const setBeat = (el, v) => { if (!el) return; const c = Math.max(0, Math.min(1, v)); el.style.opacity = c.toFixed(3); el.style.transform = `translate3d(0,${((1 - c) * 20).toFixed(1)}px,0)`; el.style.pointerEvents = c > 0.35 ? 'auto' : 'none'; };
  const jump = document.getElementById('nav-tools-btn');
  if (jump) jump.addEventListener('click', e => { e.preventDefault(); document.getElementById('tools-showcase')?.scrollIntoView({ behavior: 'smooth' }); });

  const clock = new THREE.Clock(), camPos = new THREE.Vector3(), lookPos = new THREE.Vector3();
  targetScroll = readScroll(); smoothScroll = targetScroll;

  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta()), t = clock.getElapsedTime();
    smoothScroll += (targetScroll - smoothScroll) * (1 - Math.exp(-6.5 * dt));
    spx += (px - spx) * (1 - Math.exp(-4 * dt)); spy += (py - spy) * (1 - Math.exp(-4 * dt));
    camPath.getPointAt(smoothScroll, camPos); lookPath.getPointAt(smoothScroll, lookPos);
    if (isPortrait()) { const hw = Math.max(0, 1 - smoothScroll * 3.5); camPos.z += 0.52 * hw + 0.35; camPos.x += 0.14 * hw; lookPos.x += 0.16 * hw; lookPos.y -= 0.08 * hw; }
    const par = 0.05 + smoothScroll * 0.2;
    camPos.x += spx * par; camPos.y -= spy * par * 0.45;
    camera.position.copy(camPos); camera.lookAt(lookPos);

    // Gentle Hauraki Gulf surface ripple drift
    oceanNormalTex.offset.x = (t * 0.011) % 1;
    oceanNormalTex.offset.y = (t * 0.007) % 1;

    tui.update(dt, t);
    aquarium.update(t);
    const s = smoothScroll;
    setBeat(heroOv, 1 - rng(s, 0.05, 0.16));
    setBeat(beatCan, beatWin(s, 0.16, 0.24, 0.38, 0.46));
    setBeat(beatPool, beatWin(s, 0.46, 0.54, 0.66, 0.74));
    setBeat(beatInt, beatWin(s, 0.72, 0.80, 0.92, 0.99));
    if (hint) hint.style.opacity = String(Math.max(0, 1 - s * 10));
    if (progFill) progFill.style.transform = `scaleX(${Math.max(0.03, s).toFixed(4)})`;
    renderer.render(scene, camera);
  });
}

boot();

import * as THREE from '../pavilion/vendor/three.webgpu.min.js';
import { GLTFLoader } from '../pavilion/vendor/GLTFLoader.js';
import { HDRLoader } from '../pavilion/vendor/HDRLoader.js';
import { RoundedBoxGeometry } from '../pavilion/vendor/RoundedBoxGeometry.js';
import { buildPhotorealAquarium, opticalCausticNode } from './aquarium.js';
import { buildManuTui } from './tui-manu.js';

const {
  vec2, vec3, float, sin, cos, pow, mix, clamp, smoothstep, max, dot,
  normalize, reflect, length, positionLocal, positionWorld, cameraPosition, time, uv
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

// Tailored sewn-panel linen cushion with piped welt & natural corner creases (from upholstery.js)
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

function poolCausticNode(xz) {
  const a = xz.mul(3.2).add(vec2(time.mul(0.45), time.mul(-0.35)));
  const b = xz.mul(4.9).add(vec2(time.mul(-0.38), time.mul(0.52)));
  const c = xz.mul(7.1).add(vec2(time.mul(0.62), time.mul(0.44)));
  const f1 = sin(a.x.add(sin(a.y.mul(1.4).add(time.mul(0.8))))).abs();
  const f2 = sin(a.y.sub(cos(a.x.mul(1.3).sub(time.mul(0.7))))).abs();
  const f3 = sin(b.x.add(b.y).mul(0.85).add(sin(b.x.sub(b.y).mul(0.95).add(time.mul(1.1))))).abs();
  const f4 = cos(c.x.sub(c.y).mul(0.75).add(sin(c.x.add(c.y).mul(0.65).sub(time.mul(1.3))))).abs();
  const web1 = pow(float(1.0).sub(f1.min(f2)), 5.5);
  const web2 = pow(float(1.0).sub(f3.min(f4)), 6.0);
  return clamp(web1.mul(1.65).add(web2.mul(1.25)), 0.0, 2.2);
}

function buildFlutedLimb(points, r0, r1, rings, sides, phase) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const frames = curve.computeFrenetFrames(rings, false);
  const len = curve.getLength();
  const pos = [], uvs = [], cols = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const f = i / rings, c = curve.getPointAt(f), r = THREE.MathUtils.lerp(r0, r1, f);
    for (let j = 0; j <= sides; j++) {
      const ang = (j / sides) * Math.PI * 2, twist = ang + phase + f * 0.65;
      const groove = Math.pow(0.5 + 0.5 * Math.cos(twist * 7 + 0.9 * Math.sin(5 * f + phase)), 5);
      const ridge = 0.125 * Math.cos(3 * twist) + 0.088 * Math.sin(5 * twist - f * 0.45) - 0.13 * groove;
      const gnarl = 0.045 * Math.sin(f * 14.0 + ang * 2.0 + phase);
      const ridged = r * (1.0 + ridge + gnarl);
      const v = c.clone().addScaledVector(frames.normals[i], Math.cos(ang) * ridged).addScaledVector(frames.binormals[i], Math.sin(ang) * ridged);
      pos.push(v.x, v.y, v.z);
      uvs.push((j / sides) * Math.max(1.2, r0 * 8.0), (f * len) / Math.max(0.28, r0 * 6.5));
      const patina = 0.92 - 0.34 * groove + 0.08 * Math.sin(4 * twist + f * 9);
      const moss = Math.max(0, Math.sin(ang) * 0.5 + 0.35) * 0.16;
      cols.push(patina * 0.92, patina * (0.94 + moss), patina * 0.86);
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

function buildPohutukawaBlossom(pos, radius = 0.086) {
  const g = new THREE.Group(); g.position.copy(pos);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 0.36, 8, 6), new THREE.MeshStandardMaterial({ color: 0x7a0d16, roughness: 0.72 })));
  const stamMat = new THREE.MeshStandardMaterial({ color: 0xd91c2b, emissive: 0x3b0409, emissiveIntensity: 0.28, roughness: 0.45 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xf4c842, roughness: 0.4 });
  for (let i = 0; i < 24; i++) {
    const phi = Math.acos(1 - 2 * ((i + 0.5) / 24)), theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi) * 0.75 + 0.25, Math.sin(phi) * Math.sin(theta)).normalize();
    const len = radius * (0.85 + (i % 3) * 0.18);
    const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0028, len, 4), stamMat);
    fil.position.copy(dir).multiplyScalar(len * 0.5);
    fil.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.add(fil);
    if (i % 2 === 0) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 4, 4), tipMat);
      tip.position.copy(dir).multiplyScalar(len); g.add(tip);
    }
  }
  return g;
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
  scene.fog = new THREE.FogExp2(0xe2ceb8, 0.0032);
  const isPortrait = () => window.innerWidth / window.innerHeight < 0.85;
  const camera = new THREE.PerspectiveCamera(isPortrait() ? 48 : 38, window.innerWidth / window.innerHeight, 0.05, 360);

  const sunDir = new THREE.Vector3(0.55, 0.34, -0.76).normalize();
  const sunVec = vec3(sunDir.x, sunDir.y, sunDir.z);

  const sunLight = new THREE.DirectionalLight(0xffe0b5, 2.4);
  sunLight.position.set(22, 16, -24); sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0x98c2e6, 0x524436, 0.88));
  const rimLight = new THREE.DirectionalLight(0xffcf94, 1.05);
  rimLight.position.set(-8, 6, 12); scene.add(rimLight);

  // Sky Dome + Real Polyhaven HDRI IBL
  const skyMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  const sd = normalize(positionLocal), sh = clamp(sd.y, 0.0, 1.0);
  let skyCol = mix(vec3(0.95, 0.78, 0.58), vec3(0.48, 0.66, 0.82), pow(sh, 0.38));
  skyCol = mix(skyCol, vec3(0.14, 0.36, 0.62), pow(sh, 0.84));
  skyCol = mix(vec3(0.12, 0.22, 0.30), skyCol, smoothstep(float(-0.18), float(0.02), sd.y));
  const sdot = max(dot(sd, sunVec), 0.0);
  skyCol = skyCol.add(vec3(1.0, 0.66, 0.32).mul(pow(sdot, 9.0)).mul(0.45))
    .add(vec3(1.0, 0.90, 0.72).mul(pow(sdot, 88.0)).mul(0.90))
    .add(vec3(1.0, 0.98, 0.90).mul(smoothstep(0.9986, 0.9994, sdot)).mul(3.2));
  skyMat.colorNode = skyCol;
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(260, 40, 24), skyMat));

  try {
    const hdr = await new HDRLoader().loadAsync(ASSET_BASE + 'kloofendal_38d_partly_cloudy_puresky.hdr');
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = hdr;
    scene.environmentIntensity = 0.74;
  } catch (_) {}

  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const loadTex = (name, rx = 1, ry = 1, srgb = true) => {
    const t = texLoader.load(ASSET_BASE + name);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4; return t;
  };

  // Headland terrain cleanly excavated underneath pool basin
  const hGeo = new THREE.PlaneGeometry(60, 46, 64, 48); hGeo.rotateX(-Math.PI / 2);
  const hp = hGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), z = hp.getZ(i);
    if (x > -7.2 && x < 3.9 && z > 1.8 && z < 7.6) { hp.setY(i, -3.2); continue; }
    const dC = Math.hypot(x * 0.75, (z + 1.5) * 0.95);
    let y = -0.35 - Math.max(0, (z - 6.8) * 0.65) - Math.max(0, (dC - 10.5) * 0.38);
    if (x > -7.5 && x < 6.5 && z > -7.2 && z < 2.2) y = Math.min(y, -0.35);
    hp.setY(i, y);
  }
  hGeo.computeVertexNormals();
  const headland = new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({
    map: loadTex('rock_face_03.webp', 8, 8, true), normalMap: loadTex('rock_face_03-normal.webp', 8, 8, false),
    normalScale: new THREE.Vector2(1.2, 1.2), color: 0x4d5844, roughness: 0.94
  }));
  headland.receiveShadow = true; scene.add(headland);

  // Rangitoto + Hauraki Gulf Gerstner Ocean
  const rGeo = new THREE.ConeGeometry(46, 13.5, 48, 8);
  const rp = rGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const nr = Math.hypot(rp.getX(i), rp.getZ(i)) / 46;
    let ny = (1 - Math.pow(nr, 1.35)) * 11.8; if (nr < 0.08) ny -= (0.08 - nr) * 14.0;
    rp.setY(i, Math.max(-2, ny));
  }
  rGeo.computeVertexNormals();
  const rangi = new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({ color: 0x2a3942, roughness: 0.95 }));
  rangi.position.set(18, -5.8, -118); rangi.scale.set(1.6, 1.0, 0.9); scene.add(rangi);

  const oceanMat = new THREE.MeshBasicNodeMaterial();
  const wp = positionWorld;
  const ow1 = sin(wp.x.mul(0.16).add(wp.z.mul(0.12)).add(time.mul(0.95))).mul(0.24);
  const ow2 = cos(wp.x.mul(0.28).sub(wp.z.mul(0.22)).add(time.mul(1.35))).mul(0.12);
  oceanMat.positionNode = positionLocal.add(vec3(0, 0, ow1.add(ow2)));
  const odx = cos(wp.x.mul(0.22).add(wp.z.mul(0.14)).add(time.mul(1.1))).mul(0.07).add(cos(wp.x.mul(0.85).sub(wp.z.mul(0.62)).add(time.mul(2.1))).mul(0.045));
  const odz = sin(wp.z.mul(0.24).sub(wp.x.mul(0.12)).add(time.mul(0.95))).mul(-0.07).add(sin(wp.z.mul(0.92).add(wp.x.mul(0.55)).sub(time.mul(1.8))).mul(0.045));
  const oN = normalize(vec3(odx.negate(), float(1.0), odz.negate())), oV = normalize(cameraPosition.sub(wp));
  const oF = float(0.03).add(float(0.97).mul(pow(float(1.0).sub(max(dot(oN, oV), 0.0)), 4.6)));
  const oR = reflect(oV.negate(), oN), oSky = mix(vec3(0.96, 0.78, 0.58), vec3(0.22, 0.46, 0.70), clamp(oR.y.mul(1.7), 0.0, 1.0));
  const oH = normalize(sunVec.add(oV)), oSpec = pow(max(dot(oN, oH), 0.0), 42.0).mul(0.52).add(pow(max(dot(oN, oH), 0.0), 320.0).mul(3.4));
  const oBase = mix(vec3(0.025, 0.15, 0.22), vec3(0.05, 0.28, 0.34), clamp(float(1.0).sub(length(vec2(wp.x, wp.z)).div(95.0)), 0.0, 1.0));
  oceanMat.colorNode = mix(mix(oBase, oSky, clamp(oF.mul(0.86), 0.08, 0.90)).add(vec3(1.0, 0.88, 0.66).mul(oSpec)), vec3(0.94, 0.82, 0.68), smoothstep(float(55.0), float(210.0), length(cameraPosition.sub(wp))).mul(0.76));
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(460, 460, 110, 110), oceanMat);
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(0, -5.2, -30); scene.add(ocean);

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
  try {
    const [chairGltf, dogGltf] = await Promise.all([gltfLoader.loadAsync(ASSET_BASE + 'mid_century_lounge_chair.glb'), gltfLoader.loadAsync(ASSET_BASE + 'living-room-dog.glb')]);
    const chair = chairGltf.scene, cbb = new THREE.Box3().setFromObject(chair), cScale = 0.84 / Math.max(0.01, cbb.getSize(new THREE.Vector3()).y);
    chair.traverse(n => { if (n.isMesh) { n.castShadow = n.receiveShadow = true; if (n.material) { n.material = n.material.clone(); n.material.roughness = n.material.metalness > 0.38 ? 0.32 : 0.52; } } });
    chair.scale.setScalar(cScale); chair.rotation.y = -2.18; chair.position.set(0.32, 0.145 - cbb.min.y * cScale, -2.62); pav.add(chair);

    const dog = dogGltf.scene, dbb = new THREE.Box3().setFromObject(dog), dScale = 0.34 / Math.max(0.01, dbb.getSize(new THREE.Vector3()).y);
    dog.traverse(n => { if (n.isMesh) { n.castShadow = n.receiveShadow = true; } });
    dog.scale.setScalar(dScale); dog.rotation.y = 0.65; dog.position.set(-2.55, 0.155 - dbb.min.y * dScale, -2.35); pav.add(dog);
  } catch (_) {}

  // Nachat's Real Photorealistic Aquarium Recessed in Feature Wall
  const aquarium = await buildPhotorealAquarium(pav, new THREE.Vector3(-1.65, 1.62, -6.04));

  // === INFINITY POOL WITH BEER-LAMBERT DEPTH & CRISP VORONOI CAUSTICS ===
  const poolX = -1.65, poolZ = 4.65, poolW = 9.4, poolD = 4.5, poolDepth = 1.48;
  const tileMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.32, metalness: 0.08 });
  const pw = positionWorld;
  const grout = sin(pw.x.mul(36.0)).abs().smoothstep(0.06, 0.16).mul(sin(pw.z.mul(36.0)).abs().smoothstep(0.06, 0.16));
  const depth = clamp(float(-0.08).sub(pw.y), 0.0, 1.6);
  const absorb = vec3(float(1.0).sub(depth.mul(0.42)).clamp(0.18, 1.0), float(1.0).sub(depth.mul(0.16)).clamp(0.55, 1.0), float(1.0).sub(depth.mul(0.06)).clamp(0.78, 1.0));
  // Akella (codevember-2026/17-kelp/src/web.ts) Physical Optical Hessian-Determinant Pool Caustics!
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
  const wR = reflect(wV.negate(), wN), wSky = mix(vec3(0.95, 0.80, 0.62), vec3(0.24, 0.56, 0.82), clamp(wR.y.mul(1.6), 0.0, 1.0));
  const wH = normalize(sunVec.add(wV)), wSpec = pow(max(dot(wN, wH), 0.0), 180.0).mul(2.8);
  waterMat.colorNode = mix(vec3(0.04, 0.42, 0.50), wSky, clamp(wF.mul(0.88), 0.06, 0.88)).add(vec3(1.0, 0.94, 0.82).mul(wSpec));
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

  // === GNARLED PŌHUTUKAWA & STRICTLY OFF-POOL NATIVE BOTANICALS ===
  const bot = new THREE.Group(); scene.add(bot);
  const barkMat = new THREE.MeshStandardMaterial({ map: loadTex('pohutukawa-bark.webp', 1, 1, true), normalMap: loadTex('pohutukawa-bark-n.webp', 1, 1, false), normalScale: new THREE.Vector2(1.85, 1.85), vertexColors: true, roughness: 0.94, metalness: 0.02 });
  const spraysTex = texLoader.load(ASSET_BASE + 'pohutukawa-sprays.webp'); spraysTex.colorSpace = THREE.SRGBColorSpace; spraysTex.anisotropy = 6;
  const sprayMat = new THREE.MeshStandardNodeMaterial({ map: spraysTex, alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.68, vertexColors: true });
  const pLoc = positionLocal, breeze = time.mul(1.15).add(pLoc.x.mul(0.8)).add(pLoc.z.mul(0.6)).sin().mul(0.012);
  sprayMat.positionNode = pLoc.add(vec3(breeze, breeze.mul(0.25), breeze.mul(0.6)));

  const trunk = buildFlutedLimb([new THREE.Vector3(6.8, -1.2, 4.9), new THREE.Vector3(6.2, 0.3, 4.5), new THREE.Vector3(5.6, 1.5, 4.1), new THREE.Vector3(5.1, 2.3, 3.8)], 0.42, 0.24, 34, 24, 0.4);
  bot.add(new THREE.Mesh(trunk.geo, barkMat));

  // Slender natural mossy-bark Pōhutukawa perch twig (real ~3.8 cm perch thickness, zero stretched log!)
  const perchBough = buildFlutedLimb([new THREE.Vector3(5.55, 1.68, 4.08), new THREE.Vector3(4.55, 1.92, 3.92), new THREE.Vector3(3.45, 2.04, 3.72), new THREE.Vector3(2.35, 2.08, 3.55), new THREE.Vector3(1.35, 2.18, 3.38)], 0.044, 0.014, 48, 22, 1.8);
  bot.add(new THREE.Mesh(perchBough.geo, barkMat));

  // Seat verbatim Manu Tūī claws directly around the slender perch twig (ZERO floating!)
  const perchPoint = perchBough.curve.getPointAt(0.56).clone();
  perchPoint.y += 0.012;

  const branches = [
    [[5.15, 2.25, 3.85], [4.45, 3.05, 3.25], [3.55, 3.45, 2.75], [2.55, 3.55, 2.55]],
    [[5.20, 2.22, 3.82], [5.85, 3.05, 3.15], [6.65, 3.48, 2.45]],
    [[2.10, 2.09, 3.50], [1.55, 2.48, 3.25], [1.05, 2.78, 3.05]]
  ];
  const sprayAnchors = [], blossomAnchors = [];
  for (const [bi, pts] of branches.entries()) {
    const br = buildFlutedLimb(pts.map(p => new THREE.Vector3(...p)), 0.12 - bi * 0.015, 0.025, 22, 16, bi * 2.1);
    bot.add(new THREE.Mesh(br.geo, barkMat));
    for (let s = 0; s < 12; s++) { const p = br.curve.getPointAt(0.35 + (s / 12) * 0.65); sprayAnchors.push(p); if (s % 4 === 1) blossomAnchors.push(p.clone().add(new THREE.Vector3((s % 3 - 1) * 0.16, 0.12, -0.10))); }
  }
  for (const t of [0.22, 0.82, 0.94]) { const p = perchBough.curve.getPointAt(t); sprayAnchors.push(p.clone().add(new THREE.Vector3(0, 0.04, -0.18))); blossomAnchors.push(p.clone().add(new THREE.Vector3(0, 0.13, -0.06))); }

  const camSightCenter = perchPoint.clone().add(new THREE.Vector3(-0.08, 0.25, 0.62));
  const bPos = [], bUV = [], bCol = [], bIdx = [];
  let seed = 4219; const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  for (const anchor of sprayAnchors) {
    for (let k = 0; k < 4; k++) {
      const root = anchor.clone().add(new THREE.Vector3((rand() - 0.5) * 0.22, (rand() - 0.5) * 0.14, (rand() - 0.5) * 0.22));
      if (root.distanceTo(camSightCenter) < 1.15 || root.distanceTo(perchPoint) < 0.72) continue;
      const az = rand() * Math.PI * 2, dir = new THREE.Vector3(Math.cos(az), 0.22 + rand() * 0.85, Math.sin(az)).normalize();
      const right = new THREE.Vector3(1, 0, 0).cross(dir).normalize().applyAxisAngle(dir, (rand() - 0.5) * 2.0), norm = dir.clone().cross(right).normalize();
      const size = 0.38 + rand() * 0.30, col = Math.floor(rand() * 4), u0 = (col % 2) * 0.5, v0 = Math.floor(col / 2) * 0.5, shade = 0.74 + rand() * 0.36, baseV = bPos.length / 3;
      for (const [x, y] of [[-0.5, 0], [0.5, 0], [-0.5, 0.52], [0.5, 0.52], [-0.5, 1], [0.5, 1]]) {
        const pt = root.clone().addScaledVector(dir, y * size).addScaledVector(right, x * size).addScaledVector(norm, 0.085 * Math.sin(y * Math.PI) * size);
        bPos.push(pt.x, pt.y, pt.z); bUV.push(u0 + (x + 0.5) * 0.496 + 0.002, v0 + y * 0.496 + 0.002);
        const a = shade * (0.72 + y * 0.28); bCol.push(a, a, a);
      }
      bIdx.push(baseV, baseV + 1, baseV + 2, baseV + 2, baseV + 1, baseV + 3, baseV + 2, baseV + 3, baseV + 4, baseV + 4, baseV + 3, baseV + 5);
    }
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  sprayGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUV, 2));
  sprayGeo.setAttribute('color', new THREE.Float32BufferAttribute(bCol, 3));
  sprayGeo.setIndex(bIdx); sprayGeo.computeVertexNormals();
  bot.add(new THREE.Mesh(sprayGeo, sprayMat));
  for (const bp of blossomAnchors.slice(0, 14)) bot.add(buildPohutukawaBlossom(bp, 0.086));

  // Real 3D Ferns, Shrubs & Grasses — STRICTLY outside the pool basin & timber deck (zero clipping!)
  try {
    const [fernGltf, shrubGltf, grassGltf] = await Promise.all([
      gltfLoader.loadAsync(ASSET_BASE + 'fern_02.glb'),
      gltfLoader.loadAsync(ASSET_BASE + 'shrub_03.glb'),
      gltfLoader.loadAsync(ASSET_BASE + 'grass_medium_01.glb')
    ]);
    const placeClones = (srcScene, spots) => {
      for (const [x, y, z, s, ry] of spots) {
        const o = srcScene.clone(true); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry;
        o.traverse(n => { if (n.isMesh && n.material) { n.material.side = THREE.DoubleSide; n.material.alphaTest = 0.25; } });
        bot.add(o);
      }
    };
    // Strictly outside deck (x in [-6.8, 6.6], z in [-0.25, 2.95]) and pool (x in [-6.5, 3.2], z in [2.3, 7.1])!
    placeClones(fernGltf.scene, [
      [7.6, -0.35, 1.8, 2.6, 0.4], [7.8, -0.35, 4.2, 3.0, 1.5], [7.4, -0.35, 6.2, 2.8, 2.3],
      [-7.9, -0.35, 2.4, 2.8, 1.2], [-8.1, -0.35, 4.5, 3.2, 2.7], [-7.8, -0.35, 6.5, 2.8, 0.2],
      [4.5, -0.45, 8.2, 2.6, 1.9], [-5.2, -0.45, 8.2, 2.6, 0.6]
    ]);
    placeClones(shrubGltf.scene, [
      [8.4, -0.40, 1.2, 3.4, 0.3], [8.6, -0.40, 4.8, 3.8, 1.7], [8.0, -0.45, 6.8, 3.3, 2.8],
      [-8.5, -0.38, 1.6, 3.4, 0.8], [-8.8, -0.42, 5.0, 3.8, 2.1], [-8.3, -0.45, 7.0, 3.1, 1.1]
    ]);
    placeClones(grassGltf.scene, [
      [6.4, -0.35, 8.1, 8.5, 0.4], [5.0, -0.40, 8.3, 7.8, 1.8], [-6.4, -0.35, 8.1, 8.4, 0.9],
      [-4.8, -0.40, 8.4, 7.8, 2.5], [7.8, -0.35, 3.0, 7.4, 1.2], [-8.0, -0.35, 3.4, 7.6, 0.5]
    ]);
  } catch (_) {}

  // Grounded 2,800+ Feather Manu Tūī gripping the gnarled Pōhutukawa bough!
  const tui = buildManuTui(perchPoint);
  scene.add(tui.root);

  // Scroll-Driven Cinematic Camera Spline (Tūī -> Canopy -> Pool Caustics -> Real Interior & Aquarium -> Gulf)
  const p = perchPoint;
  const camPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(p.x - 0.12, p.y + 0.21, p.z + 1.12),
    new THREE.Vector3(p.x + 1.05, p.y + 0.56, p.z + 3.05),
    new THREE.Vector3(2.85, 2.65, 8.85),
    new THREE.Vector3(1.65, 1.55, -0.45),
    new THREE.Vector3(-1.4, 5.8, 14.5)
  ], false, 'centripetal');

  const lookPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(p.x - 0.14, p.y + 0.16, p.z - 0.04),
    new THREE.Vector3(0.4, 1.3, 1.2),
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
  // Scrolltide single-loop BEATS progress windows (patterns/engine.md)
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

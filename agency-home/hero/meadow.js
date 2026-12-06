// Instanced Dahlia & Wildflower Coastal Meadow for the assembl homepage garden.
// One InstancedMesh (one draw call) per species: lush green basal foliage + slender curving stems +
// sculpted 3D dahlia pompon rosettes & airy wildflower heads painted in a high-res procedural botanical atlas.
// Rooted wind sway and smooth distance LOD run in the vertex stage for silky 60fps on desktop and phone.
import * as THREE from '../pavilion/vendor/three.webgpu.min.js';

const { Fn, vec3, float, sin, mix, clamp, smoothstep, dot, pow, normalize, positionLocal, positionWorld, cameraPosition, time, uv, texture, attribute, max } = THREE.TSL;

// 12-species jewel-toned Dahlia, Wildflower & Aotearoa Coastal Palette
// Atlas cells (0..7): 0=Dahlia rosette, 1=Hebe/Salvia spire, 2=Forget-me-not cluster, 3=Cosmos saucer,
//                     4=Poppy cup, 5=Rengarenga/star spray, 6=Harakeke spike, 7=Carex sedge tuft
const SPECIES = [
  // Sculptural Coloured Dahlias (luminous jewel & summer cutting-garden tones, full 3D multi-plane rosette heads)
  { id: 'dahlia-crimson', cell: 0, dahlia: true, head: '#d91e48', centre: '#6e0b22', stem: '#2c5422', h: [0.44, 0.72], heads: 2, size: 0.135, leaf: 0.42 },
  { id: 'dahlia-coral',   cell: 0, dahlia: true, head: '#ff8a6b', centre: '#d9482e', stem: '#325c26', h: [0.42, 0.70], heads: 2, size: 0.132, leaf: 0.42 },
  { id: 'dahlia-magenta', cell: 0, dahlia: true, head: '#eb3d96', centre: '#85124e', stem: '#2d5623', h: [0.42, 0.70], heads: 2, size: 0.132, leaf: 0.40 },
  { id: 'dahlia-gold',    cell: 0, dahlia: true, head: '#ffbe26', centre: '#d46212', stem: '#355f27', h: [0.42, 0.68], heads: 2, size: 0.128, leaf: 0.40 },
  // Painterly Wildflowers (airy swaying stems & varied heights)
  { id: 'cosmos-pink',    cell: 3, dahlia: false, head: '#f599c2', centre: '#f2c738', stem: '#3c6b2d', h: [0.44, 0.76], heads: 3, size: 0.105, leaf: 0.34 },
  { id: 'cosmos-cream',   cell: 3, dahlia: false, head: '#faf6eb', centre: '#edb932', stem: '#3e6e2e', h: [0.38, 0.66], heads: 3, size: 0.098, leaf: 0.34 },
  { id: 'poppy-scarlet',  cell: 4, dahlia: false, head: '#e43d26', centre: '#1f1614', stem: '#3b662b', h: [0.34, 0.58], heads: 2, size: 0.102, leaf: 0.30 },
  { id: 'delphinium',     cell: 1, dahlia: false, head: '#5d56cf', centre: '#b6b0fa', stem: '#305626', h: [0.54, 0.88], heads: 3, size: 0.115, leaf: 0.32 },
  // Aotearoa Coastal Heartbeat
  { id: 'hebe-lavender',  cell: 1, dahlia: false, head: '#936ec9', centre: '#d5c3f2', stem: '#2f5625', h: [0.34, 0.54], heads: 3, size: 0.100, leaf: 0.32 },
  { id: 'rengarenga',     cell: 5, dahlia: false, head: '#f4f0e4', centre: '#e5c158', stem: '#386428', h: [0.34, 0.52], heads: 3, size: 0.102, leaf: 0.46 },
  { id: 'forgetmenot',    cell: 2, dahlia: false, head: '#5c91e0', centre: '#f0d668', stem: '#3d6b2d', h: [0.18, 0.30], heads: 3, size: 0.088, leaf: 0.24 },
  { id: 'carex-bronze',   cell: 7, dahlia: false, head: '#8e5a2b', centre: '#5c3919', stem: '#4a4c22', h: [0.22, 0.36], heads: 2, size: 0.108, leaf: 0.36 }
];

const CELLS = 8;

function makeAtlas() {
  const S = 256, c = document.createElement('canvas'); c.width = S * CELLS; c.height = S;
  const g = c.getContext('2d');
  const disc = (cx, cy, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill(); };

  // 0: Sculpted Decorative / Pompon Dahlia Rosette (4 concentric rings of shaded scalloped petals)
  {
    const cx = S * 0.5, cy = S * 0.5;
    const rings = [
      { n: 16, r: 78, rx: 32, ry: 17, shade: '#ffffff' },
      { n: 14, r: 58, rx: 28, ry: 15, shade: '#e0e0e0' },
      { n: 11, r: 38, rx: 22, ry: 13, shade: '#b5b5b5' },
      { n: 8,  r: 20, rx: 15, ry: 10, shade: '#686868' },
    ];
    for (let ri = 0; ri < rings.length; ri++) {
      const R = rings[ri];
      for (let p = 0; p < R.n; p++) {
        const a = (p / R.n) * Math.PI * 2 + ri * 0.27;
        const px = cx + Math.cos(a) * R.r, py = cy + Math.sin(a) * R.r;
        const gr = g.createRadialGradient(px - Math.cos(a) * 10, py - Math.sin(a) * 10, 2, px, py, R.rx);
        gr.addColorStop(0, ri >= 2 ? '#5a5a5a' : '#d2d2d2');
        gr.addColorStop(0.65, R.shade);
        gr.addColorStop(1, '#ffffff');
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(px, py, R.rx, R.ry, a, 0, 6.283);
        g.fill();
      }
    }
    disc(cx, cy, 14, '#181818');
  }

  // 1: Delphinium / Salvia / Hebe floral spire — tapered stack of delicate florets
  {
    const ox = S * 1;
    for (let k = 0; k < 17; k++) {
      const t = k / 16, y = S * 0.92 - t * S * 0.84, w = 58 * (1 - t * 0.72);
      for (let j = -2; j <= 2; j++) {
        if ((k + j) % 2 === 0 && Math.abs(j) === 2) continue;
        const fx = ox + S * 0.5 + j * w * 0.27 + Math.sin(k * 3.1) * 5, fy = y + (j & 1) * 5;
        disc(fx, fy, 11.5 * (1 - t * 0.38), '#ffffff');
        disc(fx, fy, 4.2 * (1 - t * 0.35), '#555555');
      }
    }
  }

  // 2: Chatham Forget-Me-Not clusters — airy spray of five-lobed small blossoms
  {
    const ox = S * 2;
    for (let k = 0; k < 10; k++) {
      const a = k * 2.4, rr = Math.sqrt(k) * 33, cx = ox + S * 0.5 + Math.cos(a) * rr, cy = S * 0.5 + Math.sin(a) * rr;
      for (let p = 0; p < 5; p++) disc(cx + Math.cos(p * 1.2566) * 9.5, cy + Math.sin(p * 1.2566) * 9.5, 8.5, '#ffffff');
      disc(cx, cy, 4.8, '#000000');
    }
  }

  // 3: Cosmos / Wildflower Saucer (8 delicate notched petals around a warm golden button)
  {
    const ox = S * 3, cx = ox + S * 0.5, cy = S * 0.5;
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2 + 0.15;
      const px = cx + Math.cos(a) * 54, py = cy + Math.sin(a) * 54;
      const gr = g.createRadialGradient(cx, cy, 16, px, py, 52);
      gr.addColorStop(0, '#c8c8c8');
      gr.addColorStop(0.5, '#ffffff');
      gr.addColorStop(1, '#f4f4f4');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(px, py, 44, 24, a, 0, 6.283);
      g.fill();
    }
    disc(cx, cy, 24, '#080808');
  }

  // 4: Silky Meadow Poppy Cup (4 broad overlapping tissue-like petals + dark stamen heart)
  {
    const ox = S * 4, cx = ox + S * 0.5, cy = S * 0.5;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + 0.3;
      const px = cx + Math.cos(a) * 44, py = cy + Math.sin(a) * 44;
      const gr = g.createRadialGradient(cx, cy, 12, px, py, 58);
      gr.addColorStop(0, '#444444');
      gr.addColorStop(0.35, '#d8d8d8');
      gr.addColorStop(1, '#ffffff');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(px, py, 48, 38, a, 0, 6.283);
      g.fill();
    }
    disc(cx, cy, 22, '#000000');
  }

  // 5: Rengarenga Lily Star Spray (airy branching spray of six-petal stars)
  {
    const ox = S * 5;
    g.strokeStyle = 'rgba(130,150,110,0.45)'; g.lineWidth = 3;
    for (let k = 0; k < 6; k++) {
      const a = k * 2.4, rr = k ? 66 : 0, cx = ox + S * 0.5 + Math.cos(a) * rr, cy = S * 0.5 + Math.sin(a) * rr * 0.78, R = 26;
      if (k) { g.beginPath(); g.moveTo(ox + S * 0.5, S * 0.85); g.quadraticCurveTo(ox + S * 0.5 + Math.cos(a) * rr * 0.3, S * 0.55, cx, cy); g.stroke(); }
      for (let p = 0; p < 5; p++) { const pa = p * 1.2566 + k; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx + Math.cos(pa) * R * 0.56, cy + Math.sin(pa) * R * 0.56, R * 0.48, R * 0.24, pa, 0, 6.283); g.fill(); }
      disc(cx, cy, 6.5, '#000000');
    }
  }

  // 6: Harakeke flower stalk
  {
    const ox = S * 6;
    for (let k = 0; k < 11; k++) {
      const y = 34 + k * 17, x = ox + S * 0.5 + (k & 1 ? 18 : -18);
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, 8, 19, (k & 1 ? 0.58 : -0.58), 0, 6.283); g.fill();
    }
  }

  // 7: Arching Carex / Sedge tuft
  {
    const ox = S * 7;
    g.strokeStyle = '#ffffff'; g.lineCap = 'round';
    for (let k = 0; k < 36; k++) {
      const bx = ox + S * 0.5 + (k - 18) * 2.6, a = (k - 18) * 0.065;
      g.lineWidth = 4.5; g.beginPath(); g.moveTo(bx, S); g.quadraticCurveTo(bx + Math.sin(a) * 115, S * 0.36, bx + Math.sin(a) * 205, S * 0.14 + Math.abs(a) * 115); g.stroke();
    }
  }

  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function flowerGeometry(sp, rand) {
  const pos = [], uvs = [], col = [], idx = [];
  const stemC = new THREE.Color(sp.stem);
  const leafTipC = stemC.clone().lerp(new THREE.Color('#6f9b42'), 0.42);
  const v = (x, y, z, u, w, c, kind) => { pos.push(x, y, z); uvs.push(u, w); col.push(c.r, c.g, c.b, kind); return pos.length / 3 - 1; };

  // slender organic stem
  const R = sp.dahlia ? 0.011 : 0.0085, segs = 3, lean = 0.065;
  for (let s = 0; s <= segs; s++) {
    const y = s / segs, bend = y * y * lean;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094;
      v(Math.cos(a) * R * (1 - y * 0.5) + bend, y * 0.90, Math.sin(a) * R * (1 - y * 0.5), 0.99, 0.99, stemC, 0);
    }
  }
  for (let s = 0; s < segs; s++) for (let k = 0; k < 3; k++) { const a = s * 3 + k, b = s * 3 + (k + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3); }

  // lush 3-blade arching green basal foliage anchoring every bloom
  if (sp.leaf > 0) for (let l = 0; l < 3; l++) {
    const yaw = l * 2.094 + rand() * 0.7, L = sp.leaf * 1.95, W = sp.dahlia ? 0.078 : 0.060, base = pos.length / 3;
    for (let s = 0; s <= 3; s++) {
      const t = s / 3, out = Math.sin(t * 1.35) * L * 0.84, up = t * L * 0.58 - t * t * L * 0.26;
      const cx = Math.cos(yaw) * out, cz = Math.sin(yaw) * out, w = W * Math.sin(Math.PI * (0.14 + t * 0.84));
      const px = -Math.sin(yaw) * w, pz = Math.cos(yaw) * w;
      const lc = s >= 2 ? leafTipC : stemC;
      v(cx + px, up, cz + pz, 0.99, 0.99, lc, 0); v(cx - px, up, cz - pz, 0.99, 0.99, lc, 0);
    }
    for (let s = 0; s < 3; s++) { const a = base + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }

  const u0 = sp.cell / CELLS, u1 = (sp.cell + 1) / CELLS, hc = new THREE.Color(1, 1, 1);
  for (let hI = 0; hI < sp.heads; hI++) {
    const hy = 0.88 - hI * 0.14, hx = (rand() - 0.5) * 0.18 + lean * 0.75, hz = (rand() - 0.5) * 0.18;
    const s = sp.size * (1 - hI * 0.14) / Math.max(0.28, sp.h[1]);
    if (sp.dahlia || sp.cell === 3 || sp.cell === 4) {
      // Sculpted 3-plane 3D blossom (angled top rosette + two tilted cupping planes so blooms look round from eye-level AND overhead!)
      const tilt = (rand() - 0.5) * 0.45, yaw0 = rand() * Math.PI * 2;
      const addDisc = (rx, ry, rz, scaleM, dy) => {
        const base = pos.length / 3, r = s * scaleM;
        const e = new THREE.Euler(rx, ry, rz), q = new THREE.Quaternion().setFromEuler(e);
        const corners = [[-r, 0, -r, u0, 0], [r, 0, -r, u1, 0], [-r, 0, r, u0, 1], [r, 0, r, u1, 1]];
        const tmp = new THREE.Vector3();
        for (const [cx, cy, cz, uu, vv] of corners) {
          tmp.set(cx, cy, cz).applyQuaternion(q);
          v(hx + tmp.x, hy + dy + tmp.y, hz + tmp.z, uu, vv, hc, 1);
        }
        idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      };
      // primary upward-facing sunlit bloom face
      addDisc(0.28 + tilt * 0.4, yaw0, tilt * 0.4, 1.12, s * 0.35);
      // two angled side-cupping planes give full sculptural pompon volume from low camera angles
      addDisc(Math.PI * 0.44, yaw0, 0, sp.dahlia ? 0.98 : 0.82, s * 0.24);
      addDisc(Math.PI * 0.44, yaw0 + Math.PI * 0.5, 0, sp.dahlia ? 0.98 : 0.82, s * 0.24);
    } else {
      const tall = sp.cell === 1 || sp.cell === 6 || sp.cell === 7 ? 1.38 : 0.96;
      for (let q = 0; q < 2; q++) {
        const a = q * Math.PI / 2 + rand(), dx = Math.cos(a) * s, dz = Math.sin(a) * s, base = pos.length / 3;
        v(hx - dx, hy - s * 0.38 * tall, hz - dz, u0, 0, hc, 1); v(hx + dx, hy - s * 0.38 * tall, hz + dz, u1, 0, hc, 1);
        v(hx - dx, hy + s * 1.45 * tall, hz - dz, u0, 1, hc, 1); v(hx + dx, hy + s * 1.45 * tall, hz + dz, u1, 1, hc, 1);
        idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx); geo.computeVertexNormals();
  const n = geo.attributes.normal;
  for (let i = 0; i < n.count; i++) { const y = n.getY(i) * 0.35 + 0.65; n.setXYZ(i, n.getX(i) * 0.55, y, n.getZ(i) * 0.55); }
  return geo;
}

function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function vnoise(x, z) { const s = Math.sin(x * 0.61 + Math.sin(z * 0.37) * 1.7) + Math.sin(z * 0.53 + Math.cos(x * 0.29) * 2.1) + Math.sin((x + z) * 0.23) * 0.8; return s / 3.6; }

export function buildMeadow({ region, groundFn, keep, count = 25000, sunDir, seed = 7 }) {
  const rand = mulberry(seed), atlas = makeAtlas(), group = new THREE.Group();
  const buckets = SPECIES.map(() => []);
  const sunU = sunDir ? vec3(sunDir.x, sunDir.y, sunDir.z) : vec3(0.6, 0.35, 0.4);
  const pathCenter = (z) => 0.35 + Math.sin(z * 0.16) * 0.72;

  // Painterly colour-drift map: low wildflowers & forget-me-nots along the stone path verge,
  // stepping up into jewel-toned dahlia drifts (crimson, coral, magenta, sunset gold), pink/white cosmos,
  // scarlet poppies, indigo delphiniums, and Aotearoa rengarenga & lavender hebe.
  const drift = (x, z) => {
    const along = z * 0.20 + vnoise(x * 0.34, z * 0.34) * 1.9, side = Math.abs(x - pathCenter(z));
    if (side < 2.9) {
      const r = (vnoise(x * 0.9 + 9, z * 0.9) + 1) / 2;
      if (r < 0.17) return 10; // forget-me-not blue
      if (r < 0.33) return 4;  // blush-pink cosmos
      if (r < 0.47) return 2;  // vibrant berry-magenta dahlia
      if (r < 0.60) return 0;  // velvet crimson dahlia
      if (r < 0.72) return 1;  // luminous coral-peach dahlia
      if (r < 0.84) return 3;  // golden marigold dahlia
      if (r < 0.93) return 6;  // scarlet meadow poppy
      return 5;                // white cosmos
    }
    const band = Math.floor(along + side * 0.24 + 60) % 12;
    return [0, 4, 7, 1, 5, 2, 8, 3, 6, 0, 9, 2][band];
  };

  let placed = 0, tries = 0;
  while (placed < count && tries < count * 5) {
    tries++;
    const x = region.x0 + rand() * (region.x1 - region.x0), z = region.z0 + rand() * (region.z1 - region.z0);
    if (!keep(x, z)) continue;
    if (z > 8.4) {
      const edge = Math.abs(x - pathCenter(z)) - 1.15;
      if (edge < 0.85 && rand() > Math.max(0.08, edge / 0.85)) continue;
    }
    let si = drift(x + (rand() - 0.5) * 3.0, z + (rand() - 0.5) * 3.0);
    // Natural wildflower interweaving so every drift feels hand-planted rather than monochrome blocks
    const r2 = rand();
    if (r2 < 0.08) si = 10;      // sky-blue forget-me-nots threaded low
    else if (r2 < 0.15) si = 4;  // airy pink cosmos dancing through drifts
    else if (r2 < 0.21) si = 6;  // scarlet poppy flecks
    else if (r2 < 0.27) si = 11; // warm bronze carex grass weaver
    else if (r2 < 0.33) si = 3;  // sunlit golden dahlia pops
    buckets[si].push(x, z); placed++;
  }

  const meshes = [];
  SPECIES.forEach((sp, si) => {
    const pts = buckets[si], n = pts.length / 2; if (!n) return;
    const geo = flowerGeometry(sp, mulberry(seed + si * 31));
    const inst = new Float32Array(n * 4);
    const mesh = new THREE.InstancedMesh(geo, null, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const x = pts[i * 2], z = pts[i * 2 + 1];
      const verge = z > 8.4 ? Math.min(1, Math.max(0.62, (Math.abs(x - pathCenter(z)) - 0.9) / 2.0)) : 1.0;
      const h = (sp.h[0] + rand() * (sp.h[1] - sp.h[0])) * verge;
      e.set((rand() - 0.5) * 0.28, rand() * 6.283, (rand() - 0.5) * 0.28); q.setFromEuler(e);
      sc.set(h * (0.86 + rand() * 0.34), h, h * (0.86 + rand() * 0.34));
      m.compose(p.set(x, groundFn(x, z) - 0.025, z), q, sc); mesh.setMatrixAt(i, m);
      inst[i * 4] = x; inst[i * 4 + 1] = z; inst[i * 4 + 2] = rand(); inst[i * 4 + 3] = rand() * 2 - 1;
    }
    geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    const aInst = attribute('aInst', 'vec4'), aPart = attribute('aPart', 'vec4');
    const head = new THREE.Color(sp.head), centre = new THREE.Color(sp.centre);
    const mat = new THREE.MeshStandardNodeMaterial({ roughness: sp.dahlia ? 0.74 : 0.82, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.42 });
    mat.alphaToCoverage = true;
    mat.positionNode = Fn(() => {
      const y = positionLocal.y, ph = aInst.z.mul(6.283);
      const gust = sin(time.mul(0.85).sub(aInst.x.mul(0.32)).sub(aInst.y.mul(0.20))).mul(0.5).add(0.5);
      const sway = sin(time.mul(1.85).add(ph)).mul(0.030).add(gust.mul(0.052)).mul(y.mul(y));
      const d = positionWorld.sub(cameraPosition).length();
      const fade = float(1).sub(smoothstep(float(46), float(62), d));
      return vec3(positionLocal.x.add(sway), y.mul(max(fade, float(0.001))), positionLocal.z.add(sway.mul(0.6)));
    })();
    mat.colorNode = Fn(() => {
      const isHead = aPart.w, tex = texture(atlas, uv());
      const jitter = aInst.w.mul(0.09);
      const baseAO = mix(float(0.64), float(1.0), smoothstep(float(0.0), float(0.55), positionLocal.y));
      const hc = mix(vec3(centre.r, centre.g, centre.b), vec3(head.r, head.g, head.b), tex.r).mul(vec3(float(1).add(jitter), float(1), float(1).sub(jitter)));
      return mix(aPart.xyz.mul(baseAO), hc.mul(1.02), isHead);
    })();
    mat.opacityNode = Fn(() => mix(float(1), texture(atlas, uv()).a, aPart.w))();
    mat.emissiveNode = Fn(() => {
      const vDir = normalize(cameraPosition.sub(positionWorld));
      const back = pow(clamp(dot(vDir, sunU.negate()), 0.0, 1.0), float(2.8));
      return vec3(head.r, head.g, head.b).mul(aPart.w).mul(back.mul(0.14).add(0.035));
    })();
    mesh.material = mat;
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    group.add(mesh); meshes.push(mesh);
  });
  return { group, meshes, count: placed };
}

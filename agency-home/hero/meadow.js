// Instanced flower meadow for the homepage garden. Method after memoryfloater's instanced flowers: one InstancedMesh
// (one draw call) per species; each flower is a small real mesh (thin stem + arching foliage + crossed alpha petal heads);
// a shared canvas atlas for the heads; per-instance values (position, scale, lean, hue jitter, wind phase) in an
// instanced attribute; rooted wind sway and smooth distance LOD in the vertex stage.
// Species are painted as organic coastal drifts with lush green structural foliage as the visual anchor.
import * as THREE from '../pavilion/vendor/three.webgpu.min.js';

const { Fn, vec3, float, sin, mix, clamp, smoothstep, dot, pow, normalize, positionLocal, positionWorld, cameraPosition, time, uv, texture, attribute, max } = THREE.TSL;

// Natural Aotearoa coastal palette — lush botanical foliage with restrained, realistic floral scale
const SPECIES = [
  { id: 'rengarenga', cell: 0, head: '#f3efe4', centre: '#e5c158', stem: '#3b6629', h: [0.34, 0.54], heads: 3, size: 0.105, leaf: 0.48 },
  { id: 'hebe', cell: 1, head: '#8a68bd', centre: '#c6b3e6', stem: '#315726', h: [0.34, 0.56], heads: 3, size: 0.105, leaf: 0.30 },
  { id: 'forgetmenot', cell: 2, head: '#5c8bd6', centre: '#eed56e', stem: '#3d6b2d', h: [0.16, 0.28], heads: 3, size: 0.09, leaf: 0.22 },
  { id: 'libertia', cell: 0, head: '#f5f2e8', centre: '#dfc98b', stem: '#446b2f', h: [0.30, 0.46], heads: 2, size: 0.085, leaf: 0.44 },
  { id: 'kowhai-gold', cell: 3, head: '#e4b31c', centre: '#f5d778', stem: '#426829', h: [0.26, 0.44], heads: 2, size: 0.095, leaf: 0.26 },
  { id: 'harakeke-red', cell: 4, head: '#b8351c', centre: '#df6c24', stem: '#423626', h: [0.76, 1.08], heads: 1, size: 0.085, leaf: 0.42 },
  { id: 'carex', cell: 5, head: '#9a5a26', centre: '#6e3d18', stem: '#4d4d22', h: [0.20, 0.34], heads: 2, size: 0.11, leaf: 0.36 },
  { id: 'manuka', cell: 0, head: '#f5efe6', centre: '#8f5238', stem: '#3a4f28', h: [0.44, 0.68], heads: 4, size: 0.08, leaf: 0.28 }
];

function makeAtlas() {
  const S = 256, c = document.createElement('canvas'); c.width = S * 6; c.height = S;
  const g = c.getContext('2d');
  const disc = (cx, cy, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill(); };
  // 0: airy spray of delicate five-petal stars (rengarenga / libertia / mānuka)
  g.strokeStyle = 'rgba(130,150,110,0.45)'; g.lineWidth = 3;
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4, rr = k ? 66 : 0, cx = S / 2 + Math.cos(a) * rr, cy = S / 2 + Math.sin(a) * rr * 0.78, R = 27;
    if (k) { g.beginPath(); g.moveTo(S / 2, S * 0.85); g.quadraticCurveTo(S / 2 + Math.cos(a) * rr * 0.3, S * 0.55, cx, cy); g.stroke(); }
    for (let p = 0; p < 5; p++) { const pa = p * 1.2566 + k; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx + Math.cos(pa) * R * 0.56, cy + Math.sin(pa) * R * 0.56, R * 0.50, R * 0.25, pa, 0, 6.283); g.fill(); }
    disc(cx, cy, 7, '#000000');
  }
  // 1: hebe raceme — airy tapered spike of tiny individual florets
  for (let k = 0; k < 15; k++) {
    const t = k / 14, y = S * 0.90 - t * S * 0.80, w = 54 * (1 - t * 0.72);
    for (let j = -2; j <= 2; j++) {
      if ((k + j) % 2 === 0 && Math.abs(j) === 2) continue;
      disc(S + S / 2 + j * w * 0.27 + Math.sin(k * 3.1) * 5, y + (j & 1) * 5, 11 * (1 - t * 0.42), '#ffffff');
    }
  }
  // 2: Chatham forget-me-not clusters — small delicate five-lobed blossoms
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4, rr = Math.sqrt(k) * 34, cx = 2 * S + S / 2 + Math.cos(a) * rr, cy = S / 2 + Math.sin(a) * rr;
    for (let p = 0; p < 5; p++) disc(cx + Math.cos(p * 1.2566) * 9.5, cy + Math.sin(p * 1.2566) * 9.5, 8.5, '#ffffff');
    disc(cx, cy, 4.5, '#000000');
  }
  // 3: drooping golden bell clusters
  for (let k = 0; k < 7; k++) {
    const cx = 3 * S + 58 + (k % 3) * 68, cy = 62 + Math.floor(k / 3) * 68;
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx, cy, 15, 28, 0.28, 0, 6.283); g.fill();
  }
  // 4: slender harakeke flower spike: tubular nectar florets along upper stalk
  for (let k = 0; k < 11; k++) {
    const y = 34 + k * 17, x = 4 * S + S / 2 + (k & 1 ? 18 : -18);
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, 8, 19, (k & 1 ? 0.58 : -0.58), 0, 6.283); g.fill();
  }
  // 5: bronze carex / pīngao arching sedge blades
  g.strokeStyle = '#ffffff'; g.lineCap = 'round';
  for (let k = 0; k < 36; k++) {
    const bx = 5 * S + S / 2 + (k - 18) * 2.6, a = (k - 18) * 0.065;
    g.lineWidth = 4.5; g.beginPath(); g.moveTo(bx, S); g.quadraticCurveTo(bx + Math.sin(a) * 115, S * 0.36, bx + Math.sin(a) * 205, S * 0.14 + Math.abs(a) * 115); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function flowerGeometry(sp, rand) {
  const pos = [], uvs = [], col = [], idx = [];
  const stemC = new THREE.Color(sp.stem);
  const leafTipC = stemC.clone().lerp(new THREE.Color('#7ca14a'), 0.42);
  const v = (x, y, z, u, w, c, kind) => { pos.push(x, y, z); uvs.push(u, w); col.push(c.r, c.g, c.b, kind); return pos.length / 3 - 1; };
  // slender natural stem (3-sided tapered tube with gentle organic curve)
  const R = sp.id === 'harakeke-red' ? 0.009 : 0.0085, segs = 3;
  const lean = sp.id === 'harakeke-red' ? 0.11 : 0.06;
  for (let s = 0; s <= segs; s++) {
    const y = s / segs, bend = y * y * lean;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094;
      v(Math.cos(a) * R * (1 - y * 0.55) + bend, y * 0.90, Math.sin(a) * R * (1 - y * 0.55), 0.99, 0.99, stemC, 0);
    }
  }
  for (let s = 0; s < segs; s++) for (let k = 0; k < 3; k++) { const a = s * 3 + k, b = s * 3 + (k + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3); }
  // lush basal rosette leaves (3 arching blades so green botanical structure anchors every drift)
  if (sp.leaf > 0) for (let l = 0; l < 3; l++) {
    const yaw = l * 2.094 + rand() * 0.7, L = sp.leaf * 2.0, W = 0.062, base = pos.length / 3;
    for (let s = 0; s <= 3; s++) {
      const t = s / 3, out = Math.sin(t * 1.35) * L * 0.84, up = t * L * 0.56 - t * t * L * 0.26;
      const cx = Math.cos(yaw) * out, cz = Math.sin(yaw) * out, w = W * Math.sin(Math.PI * (0.14 + t * 0.84));
      const px = -Math.sin(yaw) * w, pz = Math.cos(yaw) * w;
      const lc = s >= 2 ? leafTipC : stemC;
      v(cx + px, up, cz + pz, 0.99, 0.99, lc, 0); v(cx - px, up, cz - pz, 0.99, 0.99, lc, 0);
    }
    for (let s = 0; s < 3; s++) { const a = base + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  // airy crossed alpha floral heads
  const u0 = sp.cell / 6, u1 = (sp.cell + 1) / 6, hc = new THREE.Color(1, 1, 1);
  for (let hI = 0; hI < sp.heads; hI++) {
    const hy = 0.88 - hI * 0.11, hx = (rand() - 0.5) * 0.14 + lean * 0.7, hz = (rand() - 0.5) * 0.14;
    const s = sp.size * (1 - hI * 0.12) / Math.max(0.24, sp.h[1]);
    const tall = sp.cell === 1 || sp.cell === 4 || sp.cell === 5 ? 1.35 : 0.95;
    for (let q = 0; q < 2; q++) {
      const a = q * Math.PI / 2 + rand(), dx = Math.cos(a) * s, dz = Math.sin(a) * s, base = pos.length / 3;
      v(hx - dx, hy - s * 0.38 * tall, hz - dz, u0, 0, hc, 1); v(hx + dx, hy - s * 0.38 * tall, hz + dz, u1, 0, hc, 1);
      v(hx - dx, hy + s * 1.45 * tall, hz - dz, u0, 1, hc, 1); v(hx + dx, hy + s * 1.45 * tall, hz + dz, u1, 1, hc, 1);
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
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

export function buildMeadow({ region, groundFn, keep, count = 24000, sunDir, seed = 7 }) {
  const rand = mulberry(seed), atlas = makeAtlas(), group = new THREE.Group();
  const buckets = SPECIES.map(() => []);
  const sunU = sunDir ? vec3(sunDir.x, sunDir.y, sunDir.z) : vec3(0.6, 0.35, 0.4);
  const pathCenter = (z) => 0.35 + Math.sin(z * 0.16) * 0.72;
  const drift = (x, z) => {
    const along = z * 0.16 + vnoise(x * 0.32, z * 0.32) * 1.7, side = Math.abs(x - pathCenter(z));
    if (side < 3.0) {
      const r = (vnoise(x * 0.85 + 9, z * 0.85) + 1) / 2;
      return r < 0.28 ? 6 : r < 0.54 ? 2 : r < 0.76 ? 0 : r < 0.90 ? 3 : 4;
    }
    const band = Math.floor(along + side * 0.22 + 40) % 8;
    return [6, 0, 1, 7, 6, 3, 1, 4][band];
  };
  let placed = 0, tries = 0;
  while (placed < count && tries < count * 5) {
    tries++;
    const x = region.x0 + rand() * (region.x1 - region.x0), z = region.z0 + rand() * (region.z1 - region.z0);
    if (!keep(x, z)) continue;
    // soft feathering near the curved lawn path so beds spill organically instead of forming a hard wall
    if (z > 8.4) {
      const edge = Math.abs(x - pathCenter(z)) - 1.1;
      if (edge < 0.9 && rand() > Math.max(0.08, edge / 0.9)) continue;
    }
    let si = drift(x + (rand() - 0.5) * 3.4, z + (rand() - 0.5) * 3.4);
    const r2 = rand();
    if (r2 < 0.12) si = 6;       // warm bronze carex sedge weaves drifts gently without dominating
    else if (r2 < 0.26) si = 2;  // low forget-me-not understorey
    else if (r2 < 0.30) si = 5;  // occasional harakeke stalk accents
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
      // gently taper height down right along the path verge
      const verge = z > 8.4 ? Math.min(1, Math.max(0.55, (Math.abs(x - pathCenter(z)) - 0.85) / 2.2)) : 1.0;
      const h = (sp.h[0] + rand() * (sp.h[1] - sp.h[0])) * verge;
      e.set((rand() - 0.5) * 0.32, rand() * 6.283, (rand() - 0.5) * 0.32); q.setFromEuler(e);
      sc.set(h * (0.85 + rand() * 0.35), h, h * (0.85 + rand() * 0.35));
      m.compose(p.set(x, groundFn(x, z) - 0.025, z), q, sc); mesh.setMatrixAt(i, m);
      inst[i * 4] = x; inst[i * 4 + 1] = z; inst[i * 4 + 2] = rand(); inst[i * 4 + 3] = rand() * 2 - 1;
    }
    geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    const aInst = attribute('aInst', 'vec4'), aPart = attribute('aPart', 'vec4');
    const head = new THREE.Color(sp.head), centre = new THREE.Color(sp.centre);
    const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.84, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.44 });
    mat.alphaToCoverage = true;
    mat.positionNode = Fn(() => {
      const y = positionLocal.y, ph = aInst.z.mul(6.283);
      const gust = sin(time.mul(0.85).sub(aInst.x.mul(0.32)).sub(aInst.y.mul(0.20))).mul(0.5).add(0.5);
      const sway = sin(time.mul(1.9).add(ph)).mul(0.032).add(gust.mul(0.055)).mul(y.mul(y));
      const d = positionWorld.sub(cameraPosition).length();
      const fade = float(1).sub(smoothstep(float(44), float(60), d));
      return vec3(positionLocal.x.add(sway), y.mul(max(fade, float(0.001))), positionLocal.z.add(sway.mul(0.6)));
    })();
    mat.colorNode = Fn(() => {
      const isHead = aPart.w, tex = texture(atlas, uv());
      const jitter = aInst.w.mul(0.08);
      const baseAO = mix(float(0.60), float(1.0), smoothstep(float(0.0), float(0.55), positionLocal.y));
      const hc = mix(vec3(centre.r, centre.g, centre.b), vec3(head.r, head.g, head.b), tex.r).mul(vec3(float(1).add(jitter), float(1), float(1).sub(jitter)));
      return mix(aPart.xyz.mul(baseAO), hc.mul(0.88), isHead);
    })();
    mat.opacityNode = Fn(() => mix(float(1), texture(atlas, uv()).a, aPart.w))();
    // restrained golden-hour petal transmission only when backlit by the sun
    mat.emissiveNode = Fn(() => {
      const vDir = normalize(cameraPosition.sub(positionWorld));
      const back = pow(clamp(dot(vDir, sunU.negate()), 0.0, 1.0), float(3.0));
      return vec3(head.r, head.g, head.b).mul(aPart.w).mul(back.mul(0.11).add(0.025));
    })();
    mesh.material = mat;
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    group.add(mesh); meshes.push(mesh);
  });
  return { group, meshes, count: placed };
}

// Instanced flower meadow for the homepage garden. Method after memoryfloater's instanced flowers: one InstancedMesh
// (one draw call) per species; each flower is a small real mesh (thin stem + two leaves + crossed alpha petal heads,
// ~60–160 triangles); a shared canvas atlas for the heads; per-instance values (position, scale, lean, hue jitter,
// bloom phase, wind phase) in an instanced attribute; wind sway and distance fade in the vertex stage.
// Species are painted as a coarse drift map along the garden path, then scattered densely with dithered edges.
import * as THREE from '../pavilion/vendor/three.webgpu.min.js';

const { Fn, vec3, float, sin, mix, clamp, smoothstep, positionLocal, positionWorld, cameraPosition, time, uv, texture, attribute, max } = THREE.TSL;

// NZ palette (head colour, centre colour, stem colour); atlas cell = head shape
const SPECIES = [
  { id: 'rengarenga', cell: 0, head: '#fbfaf4', centre: '#f1d36a', stem: '#4c7a32', h: [0.42, 0.62], heads: 3, size: 0.16, leaf: 0.34 },
  { id: 'hebe', cell: 1, head: '#9b74d6', centre: '#d9c8f4', stem: '#3f6a2e', h: [0.38, 0.6], heads: 4, size: 0.15, leaf: 0.12 },
  { id: 'forgetmenot', cell: 2, head: '#5d8fe0', centre: '#f6e27a', stem: '#4f7d38', h: [0.18, 0.3], heads: 3, size: 0.12, leaf: 0.1 },
  { id: 'libertia', cell: 0, head: '#ffffff', centre: '#f6efcf', stem: '#567d3c', h: [0.34, 0.5], heads: 2, size: 0.12, leaf: 0.3 },
  { id: 'kowhai-gold', cell: 3, head: '#f2c21c', centre: '#ffe48a', stem: '#557b33', h: [0.3, 0.48], heads: 2, size: 0.14, leaf: 0.12 },
  { id: 'harakeke-red', cell: 4, head: '#c8321c', centre: '#f07a2a', stem: '#3a2a22', h: [0.9, 1.3], heads: 1, size: 0.12, leaf: 0.0 },
  { id: 'carex', cell: 5, head: '#d9762a', centre: '#b55a1e', stem: '#7a6a2a', h: [0.2, 0.3], heads: 2, size: 0.11, leaf: 0.0 },
  { id: 'manuka', cell: 0, head: '#fffdf8', centre: '#9a5a3c', stem: '#4a3e2c', h: [0.5, 0.75], heads: 5, size: 0.1, leaf: 0.06 }
];

function makeAtlas() {
  const S = 256, c = document.createElement('canvas'); c.width = S * 6; c.height = S;
  const g = c.getContext('2d');
  const disc = (cx, cy, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill(); };
  // 0: cluster of five-petal stars (white flowers); tinted per species
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4, rr = k ? 62 : 0, cx = S / 2 + Math.cos(a) * rr, cy = S / 2 + Math.sin(a) * rr * 0.8, R = 34;
    for (let p = 0; p < 5; p++) { const pa = p * 1.2566 + k; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx + Math.cos(pa) * R * 0.55, cy + Math.sin(pa) * R * 0.55, R * 0.55, R * 0.3, pa, 0, 6.283); g.fill(); }
    disc(cx, cy, 8, '#000000');
  }
  // 1: hebe spike, tapering stack of florets
  for (let k = 0; k < 16; k++) { const t = k / 15, y = S * 0.92 - t * S * 0.84, w = 70 * (1 - t * 0.7); for (let j = -2; j <= 2; j++) disc(S + S / 2 + j * w * 0.28 + Math.sin(k * 3.1) * 6, y + (j & 1) * 6, 14 * (1 - t * 0.4), '#ffffff'); }
  // 2: forget-me-not clusters, small round five-lobed flowers
  for (let k = 0; k < 11; k++) { const a = k * 2.4, rr = Math.sqrt(k) * 34, cx = 2 * S + S / 2 + Math.cos(a) * rr, cy = S / 2 + Math.sin(a) * rr; for (let p = 0; p < 5; p++) disc(cx + Math.cos(p * 1.2566) * 11, cy + Math.sin(p * 1.2566) * 11, 10, '#ffffff'); disc(cx, cy, 5, '#000000'); }
  // 3: pea-flower clusters (kōwhai-like), drooping bells
  for (let k = 0; k < 9; k++) { const cx = 3 * S + 50 + (k % 3) * 75, cy = 60 + Math.floor(k / 3) * 70; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx, cy, 20, 34, 0.3, 0, 6.283); g.fill(); }
  // 4: harakeke flower spike: tubular flowers along an upper stalk
  for (let k = 0; k < 14; k++) { const y = 30 + k * 15, x = 4 * S + S / 2 + (k & 1 ? 22 : -22); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, 10, 22, (k & 1 ? 0.6 : -0.6), 0, 6.283); g.fill(); }
  // 5: grass/sedge tuft (carex, pīngao): arching blades
  g.strokeStyle = '#ffffff'; g.lineCap = 'round';
  for (let k = 0; k < 40; k++) { const bx = 5 * S + S / 2 + (k - 20) * 2.5, a = (k - 20) * 0.06; g.lineWidth = 5; g.beginPath(); g.moveTo(bx, S); g.quadraticCurveTo(bx + Math.sin(a) * 120, S * 0.35, bx + Math.sin(a) * 210, S * 0.12 + Math.abs(a) * 120); g.stroke(); }
  // the black centres are drawn as 'centre' colour in the shader: red channel carries petal, a separate mask is not needed —
  // we use luminance: white = head colour, black-with-alpha = centre colour
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function flowerGeometry(sp, rand) {
  // unit flower: stem up +y to 1, heads near the top; scaled per instance
  const pos = [], uvs = [], col = [], idx = [];
  const stemC = new THREE.Color(sp.stem);
  const v = (x, y, z, u, w, c, kind) => { pos.push(x, y, z); uvs.push(u, w); col.push(c.r, c.g, c.b, kind); return pos.length / 3 - 1; };
  // stem: 3-sided tube, 3 segments, slight curve
  const R = 0.012, segs = 3;
  for (let s = 0; s <= segs; s++) { const y = s / segs, bend = y * y * 0.06; for (let k = 0; k < 3; k++) { const a = k * 2.094; v(Math.cos(a) * R * (1 - y * 0.5) + bend, y * 0.92, Math.sin(a) * R * (1 - y * 0.5), 0.99, 0.99, stemC, 0); } }
  for (let s = 0; s < segs; s++) for (let k = 0; k < 3; k++) { const a = s * 3 + k, b = s * 3 + (k + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3); }
  // two leaves: bent quads from the base
  if (sp.leaf > 0) for (let l = 0; l < 2; l++) {
    const yaw = l * Math.PI + rand() * 0.6, L = sp.leaf * 2.2, W = 0.05, base = pos.length / 3;
    for (let s = 0; s <= 3; s++) { const t = s / 3, out = Math.sin(t * 1.3) * L * 0.8, up = t * L * 0.55 - t * t * L * 0.25; const cx = Math.cos(yaw) * out, cz = Math.sin(yaw) * out, w = W * Math.sin(Math.PI * (0.15 + t * 0.85)); const px = -Math.sin(yaw) * w, pz = Math.cos(yaw) * w; v(cx + px, up, cz + pz, 0.99, 0.99, stemC, 0); v(cx - px, up, cz - pz, 0.99, 0.99, stemC, 0); }
    for (let s = 0; s < 3; s++) { const a = base + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  // heads: crossed alpha quads (two planes at 90°) at the top, each picking the species' atlas cell
  const u0 = sp.cell / 6, u1 = (sp.cell + 1) / 6, hc = new THREE.Color(1, 1, 1);
  for (let hI = 0; hI < sp.heads; hI++) {
    const hy = 0.92 - hI * 0.09, hx = (rand() - 0.5) * 0.12, hz = (rand() - 0.5) * 0.12, s = sp.size * (1 - hI * 0.12) / Math.max(0.2, sp.h[1]);
    const tall = sp.cell === 1 || sp.cell === 4 || sp.cell === 5 ? 1.8 : 1.0;
    for (let q = 0; q < 2; q++) {
      const a = q * Math.PI / 2 + rand(), dx = Math.cos(a) * s, dz = Math.sin(a) * s, base = pos.length / 3;
      v(hx - dx, hy - s * 0.4 * tall, hz - dz, u0, 0, hc, 1); v(hx + dx, hy - s * 0.4 * tall, hz + dz, u1, 0, hc, 1);
      v(hx - dx, hy + s * 1.6 * tall, hz - dz, u0, 1, hc, 1); v(hx + dx, hy + s * 1.6 * tall, hz + dz, u1, 1, hc, 1);
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx); geo.computeVertexNormals();
  // soften normals toward up so the flowers catch the low sun like a meadow, not flat cards
  const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) { const y = n.getY(i) * 0.4 + 0.6; n.setXYZ(i, n.getX(i) * 0.6, y, n.getZ(i) * 0.6); }
  return geo;
}

function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function vnoise(x, z) { const s = Math.sin(x * 0.61 + Math.sin(z * 0.37) * 1.7) + Math.sin(z * 0.53 + Math.cos(x * 0.29) * 2.1) + Math.sin((x + z) * 0.23) * 0.8; return s / 3.6; }

/**
 * Build the meadow. region: {x0,x1,z0,z1}; groundFn(x,z) -> y; keep(x,z) -> bool (false = no flowers here);
 * count: total flowers. Returns { group, meshes }.
 */
export function buildMeadow({ region, groundFn, keep, count = 60000, sunDir, seed = 7 }) {
  const rand = mulberry(seed), atlas = makeAtlas(), group = new THREE.Group();
  const buckets = SPECIES.map(() => []);
  // coarse drift map: bands sweeping along the path, each band a species, edges dithered by jitter
  const drift = (x, z) => {
    const along = z * 0.18 + vnoise(x * 0.35, z * 0.35) * 1.6, side = Math.abs(x - 0.4);
    if (side < 3.2) { const r = (vnoise(x * 0.9 + 9, z * 0.9) + 1) / 2; return r < 0.34 ? 2 : r < 0.62 ? 0 : r < 0.8 ? 3 : 4; } // path edges: low forget-me-not, rengarenga, libertia, gold
    const band = Math.floor(along + side * 0.25 + 40) % 7;
    return [0, 1, 7, 3, 1, 4, 0][band];
  };
  let placed = 0, tries = 0;
  while (placed < count && tries < count * 4) {
    tries++;
    const x = region.x0 + rand() * (region.x1 - region.x0), z = region.z0 + rand() * (region.z1 - region.z0);
    if (!keep(x, z)) continue;
    // dithered boundaries: sample the map at a jittered point so neighbouring drifts interleave at their edges
    let si = drift(x + (rand() - 0.5) * 3.2, z + (rand() - 0.5) * 3.2);
    // companions: a share of each drift is threaded with low groundcover and grasses, as in a real planting
    const r2 = rand(); if (r2 < 0.12) si = 2; else if (r2 < 0.17) si = 6; else if (r2 < 0.19) si = 5;
    buckets[si].push(x, z); placed++;
  }
  const meshes = [];
  SPECIES.forEach((sp, si) => {
    const pts = buckets[si], n = pts.length / 2; if (!n) return;
    const geo = flowerGeometry(sp, mulberry(seed + si * 31));
    const inst = new Float32Array(n * 4), hueA = new Float32Array(n);
    const mesh = new THREE.InstancedMesh(geo, null, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const x = pts[i * 2], z = pts[i * 2 + 1], h = sp.h[0] + rand() * (sp.h[1] - sp.h[0]);
      e.set((rand() - 0.5) * 0.35, rand() * 6.283, (rand() - 0.5) * 0.35); q.setFromEuler(e);
      sc.set(h * (0.8 + rand() * 0.4), h, h * (0.8 + rand() * 0.4));
      m.compose(p.set(x, groundFn(x, z) - 0.02, z), q, sc); mesh.setMatrixAt(i, m);
      inst[i * 4] = x; inst[i * 4 + 1] = z; inst[i * 4 + 2] = rand(); inst[i * 4 + 3] = rand() * 2 - 1;
    }
    geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    const aInst = attribute('aInst', 'vec4'), aPart = attribute('aPart', 'vec4');
    const head = new THREE.Color(sp.head), centre = new THREE.Color(sp.centre);
    const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.45 });
    mat.alphaToCoverage = true;
    // wind: tips sway with a travelling gust; far flowers shrink away (distance LOD) so the drift edge never pops
    mat.positionNode = Fn(() => {
      const y = positionLocal.y, ph = aInst.z.mul(6.283);
      const gust = sin(time.mul(0.9).sub(aInst.x.mul(0.35)).sub(aInst.y.mul(0.22))).mul(0.5).add(0.5);
      const sway = sin(time.mul(2.1).add(ph)).mul(0.04).add(gust.mul(0.07)).mul(y.mul(y));
      const d = positionWorld.sub(cameraPosition).length();
      const fade = float(1).sub(smoothstep(float(46), float(62), d));
      return vec3(positionLocal.x.add(sway), y.mul(max(fade, float(0.001))), positionLocal.z.add(sway.mul(0.6)));
    })();
    mat.colorNode = Fn(() => {
      const isHead = aPart.w, tex = texture(atlas, uv());
      const jitter = aInst.w.mul(0.07);
      const hc = mix(vec3(centre.r, centre.g, centre.b), vec3(head.r, head.g, head.b), tex.r).mul(vec3(float(1).add(jitter), float(1), float(1).sub(jitter)));
      return mix(aPart.xyz.mul(float(0.85).add(positionLocal.y.mul(0.3))), hc, isHead);
    })();
    mat.opacityNode = Fn(() => mix(float(1), texture(atlas, uv()).a, aPart.w))();
    // a touch of sun through the petals (golden hour back light)
    mat.emissiveNode = Fn(() => vec3(head.r, head.g, head.b).mul(aPart.w).mul(0.08))();
    mesh.material = mat;
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    group.add(mesh); meshes.push(mesh);
  });
  return { group, meshes, count: placed };
}

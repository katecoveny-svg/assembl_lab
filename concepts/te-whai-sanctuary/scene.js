// assembl lab · Te Whai Sanctuary, an imagined overwater retreat in a Pēwhairangi (Bay of Islands) cove. A DESIGN CONCEPT:
// not a real or planned resort. The cove, headland, island and bush are shaped in code; the villa is the lab's own Blender
// model (villa.glb, from architecture/assets/whai-villa-hero.glb), placed along a curved kwila boardwalk.
// Units are metres; x is east, y is up, -z is north. Water level is y = 0.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h2 = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123; return n - Math.floor(n); };
function vnoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz); return lerp(lerp(h2(ix, iz), h2(ix + 1, iz), ux), lerp(h2(ix, iz + 1), h2(ix + 1, iz + 1), ux), uz); }
const fbm = (x, z, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s / (1 - Math.pow(0.5, o)); };

// the boardwalk: an S-curve from the beach (north) out over the sand shelf
export const walkX = (z) => Math.sin(z * 0.022) * 18;
const WALK_Z0 = 70, WALK_Z1 = -150;
function blob(x, z, cx, cz, rx, rz, h, p = 1.3) { const dx = (x - cx) / rx, dz = (z - cz) / rz, d = dx * dx + dz * dz; return Math.pow(Math.max(0, 1 - d), p) * h; }
export function ground(x, z) {
  // the sand shelf under the walk, falling to a deep channel away from it
  const shelf = -1.7 - sstep(18, 110, Math.abs(x - walkX(z))) * 12 + Math.sin(x * 0.08) * Math.cos(z * 0.07) * 0.35;
  const n = fbm(x * 0.012, z * 0.012, 4);
  // land: a bush ridge behind the beach, a headland to the west, an island to the south-east
  const back = sstep(52, 120, z + 30 * (n - 0.5)) * (6 + 55 * Math.pow(fbm(x * 0.006 + 3, z * 0.006, 4), 1.4) * sstep(110, 330, z));
  const head = blob(x, z, -88, 20, 70 + 20 * n, 95, 34 * (0.7 + 0.5 * n), 1.1) + blob(x, z, -150, 120, 90, 120, 30, 1.0);
  const isle = blob(x, z, 120, -150, 58 + 14 * n, 44, 24 * (0.75 + 0.4 * n), 1.25);
  const land = Math.max(back, head, isle) + (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 2.2 * sstep(1, 6, Math.max(back, head, isle));
  return Math.max(shelf, land - 2.4);
}

export function buildScene(canvas, opts) {
  const phone = opts.phone;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.capture });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 2 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 9000);
  const LOOK = {
    day: { sun: new THREE.Vector3(-0.35, 0.72, 0.6).normalize(), sunC: '#fff3e0', sunI: 2.7, hemiS: '#dbe9f6', hemiG: '#b8a888', hemiI: 1.0, zen: [0.40, 0.62, 0.86], hor: [0.88, 0.92, 0.95], haze: '#dbe5ec', exp: 1.0 },
    gold: { sun: new THREE.Vector3(0.75, 0.16, -0.64).normalize(), sunC: '#ffc68a', sunI: 2.4, hemiS: '#e7d3c4', hemiG: '#8a7058', hemiI: 0.75, zen: [0.43, 0.55, 0.74], hor: [0.98, 0.82, 0.66], haze: '#ead6c6', exp: 1.05 },
  };
  const U = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3() }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: U.uSun, uZen: U.uZen, uHor: U.uHor },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun, uZen, uHor;
      void main(){ float h = clamp(vD.y, 0.0, 1.0); vec3 c = mix(uHor, uZen, pow(h, 0.5));
        float s = max(dot(normalize(vD), uSun), 0.0); c += vec3(1.0, 0.9, 0.75) * (pow(s, 700.0) * 1.4 + pow(s, 10.0) * 0.18);
        float w = sin(vD.x * 7.0 + vD.z * 2.0) * sin(vD.z * 6.0 - vD.x * 3.0 + 1.3); c = mix(c, vec3(1.0, 0.98, 0.96), smoothstep(0.6, 0.98, w) * smoothstep(0.04, 0.2, h) * 0.3);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  scene.fog = new THREE.FogExp2('#dbe5ec', 0.00042);
  const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const sun = new THREE.DirectionalLight(); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); sun.shadow.bias = -0.0001; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { near: 1, far: 700 });

  // ---- ground (with sand caustics under the water)
  const S = 1400, N = phone ? 280 : 420;
  const gg = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2);
  { const p = gg.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    const sand = new THREE.Color('#e9dcc0'), wet = new THREE.Color('#cdbb98'), rock = new THREE.Color('#6d655a'), grass = new THREE.Color('#7c8f55'), bush = new THREE.Color('#44583a'), bush2 = new THREE.Color('#5b6d3f');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = ground(x, z); p.setY(i, y);
      const n = fbm(x * 0.03, z * 0.03, 3);
      c.copy(sand).lerp(wet, sstep(0.6, -0.5, y));
      if (y < -0.5) c.lerp(new THREE.Color('#d8cfb4'), 0.5);
      const reef = sstep(0.55, 0.72, fbm(x * 0.05 + 4, z * 0.05, 3)) * sstep(-1.2, -3.5, y); c.lerp(new THREE.Color('#77806c'), reef * 0.6);
      const land = sstep(1.4, 3.2, y); c.lerp(rock, land * sstep(4.5, 1.8, y) * 0.8);
      c.lerp(n > 0.5 ? bush : bush2, sstep(3.0, 6.5, y)); c.lerp(grass, sstep(3, 6, y) * sstep(0.62, 0.75, n) * 0.6);
      col.set([c.r, c.g, c.b], i * 3);
    }
    gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.computeVertexNormals(); }
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  groundMat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uTime;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 q = vW.xz * 0.42; float c = 0.0;
        for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.9 + uTime * 0.5 + float(i) * 1.7), cos(q.x * 1.7 - uTime * 0.43 + float(i) * 2.3)) * 0.42; c += 1.0 / (1.0 + 26.0 * abs(sin(q.x * 2.2) * sin(q.y * 2.4))); }
        c = pow(c / 3.0, 2.6) * 2.0; float slope = length(vec2(dFdx(vW.y), dFdy(vW.y))) / max(1e-4, length(dFdx(vW.xz)) + length(dFdy(vW.xz)));
        float under = smoothstep(0.05, -0.4, vW.y) * smoothstep(-9.0, -1.0, vW.y) * smoothstep(0.5, 0.15, slope);
        totalEmissiveRadiance += vec3(0.55, 0.85, 0.8) * c * under * 0.35; }`);
  };
  const groundMesh = new THREE.Mesh(gg, groundMat); groundMesh.receiveShadow = true; scene.add(groundMesh);

  // ---- water: depth from a baked map of the ground
  const MW = 256, map = new Uint16Array(MW * MW * 4);
  for (let j = 0; j < MW; j++) for (let i = 0; i < MW; i++) { const x = (i / (MW - 1) - 0.5) * S, z = (j / (MW - 1) - 0.5) * S, o = (j * MW + i) * 4; map[o] = THREE.DataUtils.toHalfFloat(ground(x, z)); map[o + 3] = THREE.DataUtils.toHalfFloat(1); }
  const depthTex = new THREE.DataTexture(map, MW, MW, THREE.RGBAFormat, THREE.HalfFloatType); depthTex.magFilter = depthTex.minFilter = THREE.LinearFilter; depthTex.needsUpdate = true;
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uMap: { value: null }, uS: { value: S }, uSun: { value: new THREE.Vector3() }, uTime: { value: 0 }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() } }]),
    vertexShader: 'varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `uniform sampler2D uMap; uniform float uS, uTime; uniform vec3 uSun, uZen, uHor; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      void main(){
        float g = texture2D(uMap, vW.xz / uS + 0.5).r; vec2 uvb = abs(vW.xz / uS); if (max(uvb.x, uvb.y) > 0.5) g = -14.0;
        float depth = vW.y - g; if (depth < -0.02) discard;
        vec2 p = vW.xz; float t = uTime;
        float dx = cos(p.x * 0.28 + p.y * 0.16 + t) * 0.045 + cos(p.x * 0.64 - p.y * 0.42 + t * 2.3) * 0.026 + cos(p.x * 1.32 + p.y * 1.1 - t * 4.7) * 0.014;
        float dz = sin(p.y * 0.26 - p.x * 0.18 + t) * 0.045 + sin(p.y * 0.6 + p.x * 0.38 - t * 2.3) * 0.026 + sin(p.y * 1.28 - p.x * 0.96 + t * 4.7) * 0.014;
        vec3 N = normalize(vec3(-dx * 0.7, 1.0, -dz * 0.7)); vec3 V = normalize(cameraPosition - vW);
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 shal = vec3(0.30, 0.78, 0.74), mid = vec3(0.04, 0.48, 0.56), deep = vec3(0.02, 0.2, 0.34);
        vec3 c = mix(shal, mid, smoothstep(0.8, 4.0, depth)); c = mix(c, deep, smoothstep(4.5, 13.0, depth));
        vec3 R = reflect(-V, N); vec3 skyC = mix(uHor, uZen, clamp(R.y * 1.8, 0.0, 1.0));
        c = mix(c, skyC, fres * 0.6 * smoothstep(0.0, 1.5, depth));
        vec3 H = normalize(uSun + V); c += vec3(1.0, 0.92, 0.8) * pow(max(dot(N, H), 0.0), 300.0) * 2.5 * smoothstep(0.0, 0.2, uSun.y);
        float foam = smoothstep(0.12, 0.0, depth) * (0.6 + 0.4 * sin(depth * 30.0 - t * 2.0));
        c = mix(c, vec3(0.97), foam * 0.7);
        float a = mix(smoothstep(0.0, 2.2, depth) * 0.72 + 0.22, 1.0, foam * 0.7);
        gl_FragColor = vec4(c, a * smoothstep(-0.02, 0.06, depth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  waterMat.uniforms.uMap.value = depthTex;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), waterMat); water.renderOrder = 2; scene.add(water);

  // distant islands of the bay (illustrative)
  { const m = new THREE.MeshStandardMaterial({ color: '#7d9297', roughness: 1 }); for (const [x, z, s, h] of [[1500, -2400, 500, 90], [-900, -2900, 700, 120], [2600, -1200, 300, 60]]) { const g = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), m); g.scale.set(s, h, s * 0.55); g.position.set(x, -3, z); scene.add(g); } }

  // ---- the boardwalk (kwila decking on dark piles, low bollard lights)
  const walk = new THREE.CatmullRomCurve3(Array.from({ length: 23 }, (_, i) => { const z = WALK_Z0 - (i / 22) * (WALK_Z0 - WALK_Z1); return new THREE.Vector3(walkX(z), 1.3, z); }));
  const kwila = new THREE.MeshStandardMaterial({ color: '#94603a', roughness: 0.72 }), dark = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.6, metalness: 0.3 });
  const glow = new THREE.MeshStandardMaterial({ color: '#fff3d8', emissive: '#ffd9a0', emissiveIntensity: 0.6 });
  const L = walk.getLength(), boardN = Math.round(L / 1.2), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.16, 1.12), kwila, boardN);
  const pileList = [], postList = [];
  for (let i = 0; i < boardN; i++) { const t = i / boardN, p = walk.getPointAt(t), tn = walk.getTangentAt(t); Q.setFromAxisAngle(Y, Math.atan2(tn.x, tn.z)); boards.setMatrixAt(i, M4.compose(p, Q, one)); boards.setColorAt(i, new THREE.Color().setHSL(0.07, 0.42, 0.38 + h2(i, 3) * 0.08));
    if (i % 5 === 0) { const r = new THREE.Vector3(tn.z, 0, -tn.x).normalize(); for (const s of [-1, 1]) { const q = p.clone().addScaledVector(r, s * 1.55); pileList.push(q); if (i % 10 === 0) postList.push(q); } } }
  boards.castShadow = boards.receiveShadow = true; scene.add(boards);

  // ---- the villas: the Blender model, merged by material and drawn once per material for all villas
  const villas = [], VN = 10, boardsExtra = [];
  for (let i = 0; i < VN; i++) {
    const t = 0.1 + (i / (VN - 1)) * 0.76, side = i % 2 ? -1 : 1, p = walk.getPointAt(t), tn = walk.getTangentAt(t);
    const r = new THREE.Vector3(-tn.z, 0, tn.x).normalize().multiplyScalar(side), bridge = 9;
    const pos = p.clone().addScaledVector(r, bridge + 6.2); pos.y = 0;
    villas.push({ pos, yaw: Math.atan2(-r.x, -r.z), from: p.clone(), dir: r.clone(), bridge });
    // the short bridge from the walk to the villa deck
    for (let b = 0; b < bridge; b += 1.2) { const q = p.clone().addScaledVector(r, 1.7 + b); Q.setFromAxisAngle(Y, Math.atan2(r.x, r.z)); boardsExtra.push(new THREE.Matrix4().compose(new THREE.Vector3(q.x, 1.28, q.z), Q, one)); if (Math.round(b / 1.2) % 3 === 0) { const sd = new THREE.Vector3(r.z, 0, -r.x); for (const s of [-1, 1]) pileList.push(q.clone().addScaledVector(sd, s * 0.95)); } }
  }
  function boardsExtraMesh() { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.16, 1.12), kwila, boardsExtra.length); boardsExtra.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; scene.add(m); }
  boardsExtraMesh();
  const piles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.15, 1, 7), dark, pileList.length);
  pileList.forEach((q, i) => { const gy = ground(q.x, q.z), hgt = 1.25 - gy; piles.setMatrixAt(i, M4.compose(new THREE.Vector3(q.x, gy + hgt / 2, q.z), new THREE.Quaternion(), new THREE.Vector3(1, hgt, 1))); });
  piles.castShadow = true; scene.add(piles);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 6).translate(0, 0.35, 0), dark, postList.length), lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 6), glow, postList.length);
  postList.forEach((q, i) => { posts.setMatrixAt(i, M4.makeTranslation(q.x, 1.38, q.z)); lamps.setMatrixAt(i, M4.makeTranslation(q.x, 2.12, q.z)); }); scene.add(posts, lamps);

  const villaParts = [];
  const ready = new GLTFLoader().loadAsync(opts.villaUrl).then((gltf) => {
    const root = gltf.scene; root.updateMatrixWorld(true);
    const byMat = new Map();
    root.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); const key = o.material.name || o.material.uuid; if (!byMat.has(key)) byMat.set(key, { mat: o.material, geos: [] }); byMat.get(key).geos.push(g.index ? g : g); });
    for (const { mat, geos } of byMat.values()) {
      const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false); if (!merged) continue;
      const m = mat.clone(); if (m.transparent) { m.depthWrite = false; } m.envMapIntensity = 1;
      if (/Halo|WarmGlow/i.test(mat.name)) { m.emissive = new THREE.Color('#ffdcae'); m.emissiveIntensity = 0.5; }
      const im = new THREE.InstancedMesh(merged, m, villas.length);
      villas.forEach((v, i) => im.setMatrixAt(i, M4.compose(v.pos, Q.setFromAxisAngle(Y, v.yaw), one)));
      im.castShadow = !m.transparent; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); villaParts.push(im);
    }
  });

  // ---- pōhutukawa along the headland shore (in flower, as in December) and bush on the hills
  function treeGeometry(seed, flowers) {
    const r = rng(seed), parts = [], c = new THREE.Color();
    const trunkC = new THREE.Color('#5b4a3c');
    for (let b = 0; b < 5; b++) { const a = (b / 5) * Math.PI * 2 + r(), len = 3 + r() * 2.5, g = new THREE.CylinderGeometry(0.12, 0.3, len, 6).translate(0, len / 2, 0); g.rotateZ(0.5 + r() * 0.4); g.rotateY(a); paint(g, trunkC); parts.push(g); }
    for (let k = 0; k < 9; k++) { const a = r() * Math.PI * 2, rad = 2 + r() * 3.4, g = new THREE.IcosahedronGeometry(1.8 + r() * 1.4, 1); g.scale(1.25, 0.6, 1.25); g.translate(Math.cos(a) * rad, 3.6 + r() * 2.4, Math.sin(a) * rad);
      const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { const red = flowers && h2(Math.round(pos.getX(i) * 3 + seed), Math.round(pos.getZ(i) * 3 + pos.getY(i) * 2)) > 0.78 && pos.getY(i) > 4.2; c.set(red ? '#9a1c28' : (h2(i, seed) > 0.5 ? '#34482c' : '#3f5433')); col.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g); }
    const m = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }), false); m.computeVertexNormals(); return m;
  }
  function paint(g, c) { const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const rt = rng(5), shoreTrees = [], bushTrees = [];
  for (let i = 0; i < 6000 && (shoreTrees.length < (phone ? 50 : 110) || bushTrees.length < (phone ? 380 : 900)); i++) {
    const x = (rt() - 0.5) * 900, z = (rt() - 0.5) * 900 + 40, y = ground(x, z);
    if (y > 2.2 && y < 6.5 && shoreTrees.length < (phone ? 50 : 110)) shoreTrees.push([x, y, z]);
    else if (y > 6.5 && bushTrees.length < (phone ? 380 : 900)) bushTrees.push([x, y, z]);
  }
  const plantTrees = (geo, pts, smin, smax) => { const im = new THREE.InstancedMesh(geo, leafMat, pts.length), rr = rng(pts.length); pts.forEach(([x, y, z], i) => { const s = lerp(smin, smax, rr()); im.setMatrixAt(i, M4.compose(new THREE.Vector3(x, y - 0.3, z), Q.setFromAxisAngle(Y, rr() * 6.28), new THREE.Vector3(s, s * lerp(0.85, 1.15, rr()), s))); }); im.castShadow = true; im.receiveShadow = true; scene.add(im); };
  plantTrees(treeGeometry(11, true), shoreTrees, 0.8, 1.35);
  const bushGeo = mergeGeometries([[0, 0, 0, 2.2], [1.6, -0.3, 0.6, 1.6], [-1.3, -0.2, -0.8, 1.7], [0.3, 0.9, -1.2, 1.4]].map(([x, y, z, r]) => { const g = new THREE.IcosahedronGeometry(r, phone ? 1 : 2); g.deleteAttribute('uv'); g.scale(1, 0.78, 1); g.translate(x, y + 2.2, z); return g; }), false); { const n = bushGeo.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(); for (let i = 0; i < n; i++) { c.set(h2(i, 2) > 0.5 ? '#3d5232' : '#4d6238'); col.set([c.r, c.g, c.b], i * 3); } bushGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  plantTrees(bushGeo, bushTrees, 0.6, 1.25);

  // ---- whai (rays) gliding over the sand shelf
  const rayShape = new THREE.Shape(); rayShape.moveTo(0, 0.7); rayShape.quadraticCurveTo(0.5, 0.35, 1.2, -0.05); rayShape.quadraticCurveTo(0.45, -0.2, 0, -0.55); rayShape.quadraticCurveTo(-0.45, -0.2, -1.2, -0.05); rayShape.quadraticCurveTo(-0.5, 0.35, 0, 0.7);
  const rayG = new THREE.ShapeGeometry(rayShape, 10).rotateX(-Math.PI / 2); const tailG = new THREE.CylinderGeometry(0.015, 0.03, 1.6, 4).rotateX(Math.PI / 2).translate(0, 0, 1.3);
  const rayMat = new THREE.MeshStandardMaterial({ color: '#3d3e3c', roughness: 0.6, side: THREE.DoubleSide });
  const rays = []; for (let i = 0; i < 6; i++) { const g = new THREE.Group(); const body = new THREE.Mesh(rayG, rayMat); g.add(body, new THREE.Mesh(tailG, rayMat)); g.userData = { body, ph: i * 1.7, r: 14 + i * 6, cx: walkX(-40 - i * 14) + (i % 2 ? 22 : -20), cz: -40 - i * 14 }; g.scale.setScalar(0.9 + (i % 3) * 0.25); scene.add(g); rays.push(g); }

  // ---- looks, camera, views
  let lookName = opts.look === 'gold' ? 'gold' : 'day';
  function applyLook() {
    const L2 = LOOK[lookName]; U.uSun.value.copy(L2.sun); U.uZen.value.setRGB(...L2.zen); U.uHor.value.setRGB(...L2.hor);
    waterMat.uniforms.uSun.value.copy(L2.sun); waterMat.uniforms.uZen.value.copy(U.uZen.value); waterMat.uniforms.uHor.value.copy(U.uHor.value);
    if (scene.environment) scene.environment.dispose();
    scene.environment = pmrem.fromScene(envScene, 0.02, 1, 8000).texture; scene.environmentIntensity = 0.55;
    sun.color.set(L2.sunC); sun.intensity = L2.sunI; hemi.color.set(L2.hemiS); hemi.groundColor.set(L2.hemiG); hemi.intensity = L2.hemiI; scene.fog.color.set(L2.haze); renderer.toneMappingExposure = L2.exp;
  }
  applyLook();
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07; controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 2; controls.maxDistance = 1500;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const hv = villas[4];
  const VIEWS = {
    overview: () => ({ pos: V3(120, 48, -250), target: V3(-10, 2, -10), fov: 42 }),
    villa: () => { const p = hv.from.clone().addScaledVector(hv.dir, 2.5); return { pos: V3(p.x, 2.95, p.z).addScaledVector(new THREE.Vector3(hv.dir.z, 0, -hv.dir.x), 3.5), target: hv.pos.clone().setY(3.2), fov: 52 }; },
    headland: () => ({ pos: V3(-118, 46, -20), target: V3(20, 0, -70), fov: 46 }),
  };
  const PHONE = {
    overview: () => ({ pos: V3(100, 80, -300), target: V3(-10, 0, -40), fov: 58 }),
    villa: () => { const v = VIEWS.villa(); const d = v.pos.clone().sub(v.target); return { pos: v.target.clone().add(d.multiplyScalar(1.25)), target: v.target, fov: 66 }; },
    headland: () => ({ pos: V3(-125, 52, -10), target: V3(15, 0, -60), fov: 62 }),
  };
  const portrait = () => (canvas.clientHeight || innerHeight) > (canvas.clientWidth || innerWidth) * 1.1;
  let tween = null, viewName = 'overview';
  function go(name, instant) {
    viewName = name; const v = (portrait() ? PHONE : VIEWS)[name]();
    if (instant) { camera.position.copy(v.pos); controls.target.copy(v.target); camera.fov = v.fov; camera.updateProjectionMatrix(); tween = null; return; }
    tween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, v };
  }
  go(VIEWS[opts.view] ? opts.view : 'overview', true);
  function resize() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  resize(); addEventListener('resize', resize);

  const clock = new THREE.Clock(); let t = 4;
  function frame(dt) {
    t += dt; U.uTime.value = t; waterMat.uniforms.uTime.value = t;
    if (tween) { tween.t = Math.min(1, tween.t + dt / 2.4); const e = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - (-2 * tween.t + 2) ** 3 / 2;
      camera.position.lerpVectors(tween.p0, tween.v.pos, e); controls.target.lerpVectors(tween.t0, tween.v.target, e); camera.fov = lerp(tween.f0, tween.v.fov, e); camera.updateProjectionMatrix(); if (tween.t >= 1) tween = null; }
    const gy = Math.max(ground(camera.position.x, camera.position.z), 0) + 1.2; if (camera.position.y < gy) camera.position.y = gy;
    const tg = controls.target, span = clamp(camera.position.distanceTo(tg) * 1.1, 20, 260);
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span }); sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(tg); sun.position.copy(tg).addScaledVector(U.uSun.value, 320);
    rays.forEach((g) => { const u = g.userData, a = t * 0.12 + u.ph; const rx = u.cx + Math.cos(a) * u.r, rz = u.cz + Math.sin(a) * u.r * 0.7; g.position.set(rx, Math.min(-0.5, ground(rx, rz) + 0.5), rz); g.rotation.y = Math.atan2(-Math.sin(a), -Math.cos(a) * 0.7) + Math.PI; u.body.rotation.z = Math.sin(t * 1.6 + u.ph) * 0.12; });
    controls.update(); renderer.render(scene, camera);
  }
  let running = false, raf = 0;
  function loop() { raf = requestAnimationFrame(loop); frame(Math.min(clock.getDelta(), 0.05)); }
  return {
    ready, renderer, controls, go, get view() { return viewName; },
    setLook(name) { lookName = name; applyLook(); if (!running) frame(0); },
    start() { if (running) return; running = true; clock.getDelta(); loop(); },
    stop() { running = false; cancelAnimationFrame(raf); },
    renderOnce(dt = 0) { frame(dt); },
    stats() { const i = renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures }; },
  };
}

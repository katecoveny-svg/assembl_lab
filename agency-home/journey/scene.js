// assembl.co.nz home: the journey world. One continuous camera path from high above misty bush, down through
// nīkau, ponga and pōhutukawa, through a glowing tunnel of fronds, into a lit bush pavilion and out to a pool garden
// at dusk, where the tools stand as glowing doorways. Everything is modelled and textured in code here; no downloaded
// models or photographs. three.js (MIT) is the only dependency. WebGL 2.
//
// createJourney(canvas, {tier}) -> { frame(t, time), resize(), doorways(), setPointer(x, y), dispose() }
//   t     0..1  position on the journey (scroll drives it)
//   time  seconds, for wind, water and motes (the loop video passes a fixed clock so frames are deterministic)
import * as THREE from "three";

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- deterministic noise ---------- */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }

/* ---------- the land ---------- */
// The valley runs along -z. The walk follows x = meander(z). The clearing, pavilion and garden sit at z -30..-110.
const meander = (z) => Math.sin(z * 0.006) * 18 * sstep(40, 260, z) + Math.sin(z * 0.013 + 1.3) * 6 * sstep(60, 200, z);
function groundH(x, z) {
  const xm = x - meander(z);
  const ax = Math.abs(xm);
  const n = fbm(x * 0.004 + 3.1, z * 0.004 - 1.7, 5);
  const hills = Math.pow(sstep(18, 460, ax), 1.3) * (60 + 110 * n);
  const far = sstep(-250, -1400, z) * (70 + 230 * fbm(x * 0.0016 + 8.0, z * 0.0019, 4)); // ridges beyond the garden, toward the sun
  const back = sstep(700, 1300, z) * 120;                                                      // behind the opening view
  const rough = (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 3.5 * sstep(8, 40, ax);
  let h = hills + far + back + rough + (fbm(x * 0.012, z * 0.012, 3) - 0.5) * 2.0;
  // the walk: a gentle floor
  const floor = 1 - sstep(6, 30, ax);
  h = lerp(h, (fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.6, floor * sstep(-140, -20, z) * (1 - sstep(330, 420, z)) + floor * 0);
  // the clearing (house platform at 0) and the garden terrace (-2.2) behind it
  const cx = Math.abs(x), dz = z;
  const clear = (1 - sstep(26, 58, cx)) * sstep(-150, -120, dz) * (1 - sstep(-34, -18, dz));
  const terrace = sstep(-57, -61, dz) * -2.2;
  h = lerp(h, terrace, clear);
  return h;
}

/* ---------- canvas textures (generated, nothing downloaded) ---------- */
function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function tex(c, srgb = true, rep = false) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// a pinnate frond, base at the bottom, tip at the top. kind: "ponga" | "nikau" | "fern"
function frondTexture(kind) {
  const W = 256, H = 1024, [c, g] = canvas(W, H), r = rng(kind.length * 977);
  g.clearRect(0, 0, W, H);
  const cx = W / 2, base = H - 8, tip = 10;
  const n = kind === "nikau" ? 46 : 52;
  for (let i = 0; i < n; i++) {
    const a = i / (n - 1);                      // 0 base .. 1 tip
    const y = lerp(base - 40, tip + 20, a);
    const env = kind === "nikau" ? Math.sin(Math.min(1, a * 1.05 + 0.08) * Math.PI) ** 0.6 : Math.sin(Math.min(1, a * 0.95 + 0.06) * Math.PI) ** 0.8 * (1 - a * 0.35);
    const len = (W * 0.47) * env;
    for (const side of [-1, 1]) {
      const droop = kind === "nikau" ? 0.42 : 0.18;
      const ex = cx + side * len, ey = y - len * (kind === "nikau" ? -droop : 0.35);
      const shade = 0.82 + r() * 0.25;
      if (kind === "nikau") {
        // long strap leaflets
        g.strokeStyle = `rgb(${(70 * shade) | 0},${(118 * shade) | 0},${(52 * shade) | 0})`;
        g.lineCap = "round"; g.lineWidth = 9 * (0.7 + env * 0.5);
        g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + side * len * 0.55, y - 6, ex, ey); g.stroke();
        g.strokeStyle = `rgba(190,215,120,${0.35})`; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + side * len * 0.55, y - 6, ex, ey); g.stroke();
      } else {
        // a pinna made of lobed pinnules
        const steps = Math.max(3, (len / 6.5) | 0);
        for (let k = 0; k < steps; k++) {
          const b = k / steps, px = cx + side * len * b, py = y - len * 0.35 * b;
          const s = (1 - b * 0.7) * (kind === "fern" ? 6.0 : 5.0) * (0.75 + env * 0.35);
          const tipK = a * 0.6 + b * 0.4;
          const col = `rgb(${(52 + 70 * tipK) * shade | 0},${(98 + 70 * tipK) * shade | 0},${(30 + 22 * tipK) * shade | 0})`;
          g.fillStyle = col;
          g.beginPath(); g.ellipse(px, py - s * 0.6, s * 0.75, s * 1.3, side * 0.5, 0, TAU); g.fill();
        }
        g.strokeStyle = "rgba(70,90,40,0.9)"; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(cx, y); g.lineTo(ex, y - len * 0.35); g.stroke();
      }
    }
  }
  // the rachis
  g.strokeStyle = kind === "nikau" ? "rgb(120,140,80)" : "rgb(70,78,40)"; g.lineWidth = kind === "nikau" ? 4 : 2.5;
  g.beginPath(); g.moveTo(cx, base); g.lineTo(cx, tip); g.stroke();
  return tex(c);
}
// a cluster of pōhutukawa leaves, some sprays in flower
function pohuTexture() {
  const S = 512, [c, g] = canvas(S, S), r = rng(91);
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 150; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * S * 0.42;
    const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.85;
    const sh = 0.7 + r() * 0.4;
    g.fillStyle = `rgb(${46 * sh | 0},${78 * sh | 0},${40 * sh | 0})`;
    g.beginPath(); g.ellipse(x, y, 9 + r() * 5, 22 + r() * 8, r() * TAU, 0, TAU); g.fill();
    g.fillStyle = `rgba(150,170,120,${0.25})`;
    g.beginPath(); g.ellipse(x + 2, y - 2, 4, 14, r() * TAU, 0, TAU); g.fill();
  }
  for (let i = 0; i < 9; i++) {            // stamens: crimson brushes
    const a = r() * TAU, d = Math.sqrt(r()) * S * 0.36, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.8;
    for (let k = 0; k < 34; k++) {
      const aa = r() * TAU, ll = 6 + r() * 12;
      g.strokeStyle = `rgb(${190 + r() * 50 | 0},${20 + r() * 25 | 0},${30 + r() * 20 | 0})`; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(aa) * ll, y + Math.sin(aa) * ll); g.stroke();
    }
  }
  return tex(c);
}
function timberTexture(dark) {
  const W = 512, H = 512, [c, g] = canvas(W, H), r = rng(dark ? 7 : 8);
  const boards = dark ? 8 : 6;
  for (let b = 0; b < boards; b++) {
    const x0 = (b / boards) * W, bw = W / boards, sh = 0.85 + r() * 0.3;
    g.fillStyle = dark ? `rgb(${34 * sh | 0},${26 * sh | 0},${22 * sh | 0})` : `rgb(${176 * sh | 0},${128 * sh | 0},${84 * sh | 0})`;
    g.fillRect(x0, 0, bw, H);
    for (let k = 0; k < 60; k++) {
      const x = x0 + r() * bw;
      g.strokeStyle = dark ? `rgba(0,0,0,${0.15 + r() * 0.2})` : `rgba(110,70,40,${0.12 + r() * 0.15})`;
      g.lineWidth = 0.6 + r() * 1.6;
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 8, H * 0.3, x + (r() - 0.5) * 8, H * 0.7, x + (r() - 0.5) * 6, H); g.stroke();
    }
    g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(x0, 0, 2.5, H);
  }
  return tex(c, true, true);
}
function noiseNormal() {
  const S = 256, [c, g] = canvas(S, S), img = g.createImageData(S, S);
  const h = (x, y) => fbm(x / S * 8, y / S * 8, 4) * 0.6 + fbm(x / S * 23 + 3, y / S * 23, 3) * 0.4;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (h((x + 1) % S, y) - h((x - 1 + S) % S, y)) * 6, dy = (h(x, (y + 1) % S) - h(x, (y - 1 + S) % S)) * 6;
    const i = (y * S + x) * 4; img.data[i] = 128 + dx * 127; img.data[i + 1] = 128 + dy * 127; img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, false, true);
}
function glowSprite() {
  const S = 128, [c, g] = canvas(S, S), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return tex(c, false);
}

/* ---------- shared atmosphere: height fog with sun in-scatter, patchy valley mist ---------- */
const G = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
  uSunCol: { value: new THREE.Color(1, 0.7, 0.4) },
  uFogCol: { value: new THREE.Color(0.6, 0.65, 0.55) },
  uFogDen: { value: 0.012 },
  uFogFall: { value: 0.035 },
  uFogBase: { value: 0 },
  uHaze: { value: 0.0006 },
  uWind: { value: 1 },
  uTrans: { value: 1 },
  uWarmPos: { value: new THREE.Vector3(0, 2, 20) },
  uWarmCol: { value: new THREE.Color(1, 0.6, 0.3) },
};
const NOISE_GLSL = /* glsl */`
float jh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float jn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(jh(i), jh(i+vec2(1,0)), u.x), mix(jh(i+vec2(0,1)), jh(i+vec2(1,1)), u.x), u.y); }
float jfbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a*jn(p); p *= 2.03; a *= 0.5; } return s; }
`;
const ATMOS_GLSL = /* glsl */`
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uFogCol; uniform float uFogDen; uniform float uFogFall; uniform float uFogBase; uniform float uHaze; uniform float uTime;
${NOISE_GLSL}
vec3 fogTint(vec3 v){
  float s = max(dot(v, uSunDir), 0.0);
  return uFogCol + uSunCol * (pow(s, 5.0) * 0.55 + pow(s, 32.0) * 1.1);
}
vec3 atmos(vec3 col, vec3 wp){
  vec3 d = wp - cameraPosition; float dist = length(d); vec3 v = d / max(dist, 1e-3);
  float k = uFogFall;
  float h0 = cameraPosition.y - uFogBase;
  float dy = d.y * k;
  float integ = abs(dy) > 1e-3 ? (1.0 - exp(-dy)) / dy : 1.0;
  float mist = 0.55 + 0.9 * jfbm(wp.xz * 0.006 + vec2(uTime * 0.004, -uTime * 0.002));
  float fogI = uFogDen * mist * exp(-k * h0) * dist * integ + uHaze * dist;
  float f = 1.0 - exp(-max(fogI, 0.0));
  return mix(col, fogTint(v), f);
}`;
// add the atmosphere (and optionally wind + backlight) to a built-in material
function atmosMat(mat, opts = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, G);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>
varying vec3 vWP; uniform float uTime; uniform float uWind;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
${opts.wind ? `
  #ifdef USE_INSTANCING
  vec3 ip = vec3(instanceMatrix[3]);
  #else
  vec3 ip = vec3(modelMatrix[3]);
  #endif
  float ph = dot(ip, vec3(0.31, 0.17, 0.23));
  float along = ${opts.wind === "frond" ? "uv.y" : "clamp(position.y / 6.0, 0.0, 1.0)"};
  float gust = 0.6 + 0.4 * sin(uTime * 0.37 + ip.x * 0.02 + ip.z * 0.015);
  float sway = (sin(uTime * 1.25 + ph) * 0.6 + sin(uTime * 2.9 + ph * 1.7) * 0.25) * gust * uWind;
  transformed.y += sway * along * along * ${opts.wind === "frond" ? "0.09" : "0.02"};
  transformed.x += sin(uTime * 1.7 + ph * 2.3 + along * 2.5) * along * along * ${opts.wind === "frond" ? "0.05" : "0.03"} * gust * uWind;
` : ""}`)
      .replace("#include <project_vertex>", `#include <project_vertex>
  vWP = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vWP; uniform float uTrans; uniform vec3 uWarmPos; uniform vec3 uWarmCol;
${ATMOS_GLSL}`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
${opts.trans ? `
  {
    vec3 V = normalize(vWP - cameraPosition);
    float bl = pow(max(dot(V, uSunDir), 0.0), 3.0) * 1.6 + 0.12;
    vec3 tr = diffuseColor.rgb * vec3(1.05, 1.15, 0.6);
    reflectedLight.indirectDiffuse += tr * uSunCol * bl * uTrans * ${opts.trans.toFixed(2)};
    vec3 L = uWarmPos - vWP; float dl = length(L);
    float wv = pow(max(dot(V, L / dl), 0.0), 2.0) * 0.8 + 0.25;
    reflectedLight.indirectDiffuse += tr * uWarmCol * wv * 40.0 / (1.0 + dl * dl * 0.12);
  }` : ""}
${opts.detail ? `
  {
    float dn = jfbm(vWP.xz * 0.35) * 0.6 + jfbm(vWP.xz * 2.1) * 0.4;
    reflectedLight.directDiffuse *= 0.72 + 0.55 * dn;
    reflectedLight.indirectDiffuse *= 0.72 + 0.55 * dn;
  }` : ""}`)
      .replace("#include <fog_fragment>", `gl_FragColor.rgb = atmos(gl_FragColor.rgb, vWP);`);
    if (opts.ao) sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
  diffuseColor.rgb *= mix(0.42, 1.08, smoothstep(0.0, 0.75, vMapUv.y)) * (0.8 + 0.2 * smoothstep(0.0, 0.35, abs(vMapUv.x - 0.5)));`);
  };
  mat.customProgramCacheKey = () => "atmos" + JSON.stringify(opts) + (mat.alphaTest > 0 ? "a" : "");
  return mat;
}

/* ---------- geometry helpers ---------- */
// a frond strip: base at origin, along +z, arching up then drooping; V-folded across its width.
function frondGeo(segs = 10, arch = 0.32, droop = 0.75, width = 0.42) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const a = i / segs, z = a, y = arch * a - droop * a * a;
    for (let j = 0; j < 3; j++) {
      const s = j - 1, x = s * width * 0.5 * (1 - a * 0.15);
      pos.push(x, y + (s === 0 ? 0.03 : -0.02) * (1 - a), z);
      uv.push(j / 2, a);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < 2; j++) {
    const a = i * 3 + j, b = a + 1, c = a + 3, d = a + 4;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// a strap leaf (harakeke): tall, folded, tip bending outwards
function strapGeo() {
  const pos = [], idx = [], uv = [], segs = 8;
  for (let i = 0; i <= segs; i++) {
    const a = i / segs, y = a * 1.0, z = a * a * 0.35, w = 0.05 * (1 - a * 0.85);
    pos.push(-w, y, z, 0, y, z - 0.012, w, y, z); uv.push(0, a, 0.5, a, 1, a);
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 1, c = a + 3, d = a + 4; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// three crossed cards and a flat one: a leaf cluster with volume from any side
function clusterGeo() {
  const parts = [];
  for (const [rx, ry] of [[0, 0], [0, Math.PI / 3], [0, -Math.PI / 3], [-Math.PI / 2, 0]]) {
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(rx); g.rotateY(ry); parts.push(g);
  }
  const pos = [], nor = [], uv = [], idx = []; let o = 0;
  for (const g of parts) {
    pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array);
    // normals bent outward from the cluster centre: soft, rounded shading
    const pa = g.attributes.position.array;
    for (let i = 0; i < pa.length; i += 3) { const v = new THREE.Vector3(pa[i], pa[i + 1] + 0.35, pa[i + 2]).normalize(); nor.push(v.x, v.y, v.z); }
    idx.push(...[...g.index.array].map((i) => i + o)); o += g.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function lumpGeo(seed) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, r = rng(seed), v = new THREE.Vector3();
  const o = [r() * 9, r() * 9, r() * 9];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.9 + o[0], v.z * 1.9 + v.y * 1.3 + o[1], 4), n2 = fbm(v.x * 6 + o[2], v.z * 6 + v.y * 6, 2);
    v.multiplyScalar(0.6 + n * 0.8 + n2 * 0.07); v.y = v.y * 0.55 + 0.1;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}

/* ---------- the camera path ---------- */
// Each key: [t, position, look-at]. t windows line up with the beats in page.js.
const KEYS = [
  [0.00, [-26, 150, 560], [10, 78, -420]],
  [0.07, [-16, 128, 470], [6, 50, -300]],
  [0.15, [-4, 72, 330], [0, 6, 40]],
  [0.22, [4, 24, 215], [2, 4, 90]],
  [0.28, [2, 5.5, 150], [0, 3.6, 80]],
  [0.33, [0.4, 2.6, 104], [0, 2.4, 40]],
  [0.38, [0, 2.2, 74], [0, 2.2, 20]],
  [0.43, [0, 2.1, 46], [0, 2.1, 0]],
  [0.48, [0, 2.3, 18], [0, 2.4, -40]],
  [0.53, [0.6, 2.4, -14], [0, 2.2, -56]],
  [0.58, [0.2, 1.75, -42], [0, 1.6, -60]],
  [0.625, [0, 1.65, -53.5], [0, 1.55, -70]],
  [0.665, [-0.8, 1.65, -56.5], [-1.5, 1.4, -74]],
  [0.71, [0, 1.75, -61.5], [0, 0.4, -80]],
  [0.77, [3.5, 2.6, -67], [-2, -0.8, -82]],
  [0.84, [-1.5, 3.4, -70], [1.5, -0.6, -88]],
  [0.91, [0, 5.0, -66.0], [0, 1.0, -94]],
  [1.00, [0, 5.6, -64.6], [0, 1.2, -95]],
];
const posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[1])), false, "centripetal");
const lookCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[2])), false, "centripetal");
function pathAt(t, outP, outL) {
  t = clamp(t);
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const a = KEYS[i][0], b = KEYS[i + 1][0];
  const f = clamp((t - a) / (b - a));
  const u = (i + f) / (KEYS.length - 1);
  posCurve.getPoint(u, outP); lookCurve.getPoint(u, outL);
}

/* ---------- light through the day: golden hour -> dusk ---------- */
const DAY_OLD = [
  // t, sun elevation (deg), azimuth (deg from -z towards -x), sun colour, sun intensity, fog colour, zenith, fog density
  [0.0, 9, 18, [1.0, 0.72, 0.42], 3.2, [0.70, 0.66, 0.50], [0.34, 0.45, 0.52], 0.010],
  [0.3, 13, 22, [1.0, 0.78, 0.5], 3.4, [0.56, 0.62, 0.42], [0.36, 0.48, 0.55], 0.016],
  [0.5, 8, 26, [1.0, 0.62, 0.32], 2.6, [0.60, 0.55, 0.38], [0.33, 0.40, 0.50], 0.014],
  [0.66, 3, 30, [1.0, 0.48, 0.24], 1.6, [0.58, 0.45, 0.36], [0.26, 0.30, 0.42], 0.011],
  [0.82, -1.5, 32, [0.95, 0.38, 0.28], 0.5, [0.42, 0.33, 0.36], [0.16, 0.18, 0.30], 0.010],
  [1.0, -3.5, 34, [0.8, 0.32, 0.32], 0.25, [0.30, 0.24, 0.30], [0.10, 0.11, 0.21], 0.010],
];
const DAY = [
  [0.0, 7.5, -14, [1.3, 0.84, 0.45], 4.2, [0.40, 0.48, 0.33], [0.28, 0.42, 0.54], 0.008],
  [0.3, 13, -20, [1.2, 0.86, 0.52], 4.2, [0.44, 0.52, 0.34], [0.32, 0.46, 0.56], 0.008],
  [0.5, 9, -24, [1.2, 0.72, 0.38], 3.6, [0.52, 0.50, 0.36], [0.30, 0.40, 0.52], 0.008],
  [0.66, 3.5, -26, [1.15, 0.55, 0.28], 2.4, [0.52, 0.42, 0.34], [0.24, 0.28, 0.42], 0.008],
  [0.82, -1.5, -28, [1.0, 0.42, 0.3], 0.6, [0.34, 0.27, 0.31], [0.14, 0.15, 0.27], 0.005],
  [1.0, -3.5, -30, [0.8, 0.34, 0.34], 0.3, [0.22, 0.18, 0.24], [0.08, 0.09, 0.18], 0.005],
];
function dayAt(t) {
  let i = 0; while (i < DAY.length - 2 && t > DAY[i + 1][0]) i++;
  const A = DAY[i], B = DAY[i + 1], f = sstep(A[0], B[0], t);
  const L = (a, b) => (Array.isArray(a) ? a.map((v, k) => lerp(v, b[k], f)) : lerp(a, b, f));
  return { elev: L(A[1], B[1]), az: L(A[2], B[2]), sun: L(A[3], B[3]), sunI: L(A[4], B[4]), fog: L(A[5], B[5]), zen: L(A[6], B[6]), den: L(A[7], B[7]) };
}

/* ---------- full-screen passes ---------- */
const FS_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
function fsMat(frag, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
}

export async function createJourney(canvasEl, opts = {}) {
  const tier = opts.tier || "high";
  const hi = tier === "high";
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.capture });
  if (!renderer.capabilities.isWebGL2) throw new Error("WebGL 2 needed");
  renderer.setPixelRatio(opts.dpr || 1);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = hi;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.08, 6000);
  const R = rng(20261203);
  const sprite = glowSprite();

  /* sky dome */
  const skyU = { uZen: { value: new THREE.Color() }, uSunDir: G.uSunDir, uSunCol: G.uSunCol, uFogCol: G.uFogCol, uTime: G.uTime, uSunI: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: /* glsl */`varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uZen, uSunDir, uSunCol, uFogCol; uniform float uTime, uSunI; varying vec3 vD;
      ${NOISE_GLSL}
      void main(){
        vec3 v = normalize(vD); float s = max(dot(v, uSunDir), 0.0);
        float h = max(v.y, 0.0);
        vec3 col = mix(uFogCol + uSunCol * pow(s, 5.0) * 0.55, uZen, pow(h, 0.55));
        col += uSunCol * (pow(s, 32.0) * 1.1 + pow(s, 400.0) * 6.0) * mix(0.6, 1.0, uSunI);
        col += uSunCol * smoothstep(0.99955, 0.9998, s) * 30.0 * uSunI;
        // high thin cloud, lit from below at golden hour
        vec2 cp = v.xz / max(v.y + 0.08, 0.04) * 0.8 + vec2(uTime * 0.003, 0.0);
        float c = smoothstep(0.48, 0.85, jfbm(cp * 1.2) * 0.75 + jfbm(cp * 4.0) * 0.35);
        vec3 cc = mix(uFogCol * 1.05, uSunCol * 1.4 + uFogCol * 0.3, pow(s, 3.0) * 0.8 + 0.2);
        col = mix(col, cc, c * smoothstep(0.0, 0.18, v.y) * 0.55);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);

  /* light */
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = hi;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 400 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xbfd3e0, 0x3a3a22, 0.5);
  scene.add(hemi);

  /* terrain */
  {
    const W = 3600, D = 4200, sx = hi ? 300 : 160, sz = hi ? 360 : 190;
    const geo = new THREE.PlaneGeometry(W, D, sx, sz); geo.rotateX(-Math.PI / 2);
    // denser near the walk: squash grid toward x=0 and z in the walk range
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), z = p.getZ(i);
      const ux = x / (W / 2), uz = z / (D / 2);
      x = Math.sign(ux) * Math.pow(Math.abs(ux), 1.9) * (W / 2);
      z = 150 + Math.sign(uz) * Math.pow(Math.abs(uz), 1.6) * (D / 2);
      const h = groundH(x, z);
      p.setXYZ(i, x, h, z);
      const slope = Math.abs(groundH(x + 2, z) - h) + Math.abs(groundH(x, z + 2) - h);
      const n = fbm(x * 0.02, z * 0.02, 3);
      // bush green on the hills, moss and leaf litter on the walk
      let c = [0.09 + n * 0.05, 0.16 + n * 0.08, 0.05 + n * 0.02];
      const near = 1 - sstep(10, 60, Math.abs(x - meander(z)));
      c = c.map((v, k) => lerp(v, [0.16, 0.15, 0.07][k] + n * 0.05, near * 0.7));
      if (slope > 2.2) c = c.map((v, k) => lerp(v, [0.17, 0.15, 0.11][k], 0.4));
      // lawn in the garden
      if (z < -62 && z > -140 && Math.abs(x) < 40) c = [0.13 + n * 0.04, 0.24 + n * 0.06, 0.08];
      col.set(c, i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const m = atmosMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), { detail: true });
    const terrain = new THREE.Mesh(geo, m); terrain.receiveShadow = true;
    scene.add(terrain);
  }

  /* bush canopy across the hills: lumps of canopy, thousands, instanced */
  const lumpMat = atmosMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: false }), { detail: true, trans: 0.18 });
  {
    const count = hi ? 12000 : 3600, geo = lumpGeo(3);
    const im = new THREE.InstancedMesh(geo, lumpMat, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    let n = 0, guard = 0;
    while (n < count && guard++ < count * 20) {
      const far = R() < 0.3, x = (R() - 0.5) * (far ? 2400 : 1500), z = far ? -1500 + R() * 800 : -800 + R() * 1350;
      const ax = Math.abs(x - meander(z));
      if (ax < 26 && z > -160) continue;                       // keep the walk and clearing open
      if (ax < 46 && z > -170 && z < 320) continue;            // the near forest is modelled frond by frond
      if (Math.abs(x) < 60 && z < -20 && z > -150) continue;
      const dist = Math.hypot(x + 30, z - 560);
      if (R() > 0.3 + 0.7 * sstep(1400, 250, dist)) continue;
      const h = groundH(x, z);
      const sc = ((ax < 80 ? 5 : 8) + R() * (ax < 80 ? 5 : 8)) * (far ? 2.2 : 1);
      p.set(x, h - sc * 0.25, z); q.setFromEuler(new THREE.Euler((R() - 0.5) * 0.5, R() * TAU, (R() - 0.5) * 0.5));
      s.set(sc * (0.8 + R() * 0.7), sc * (0.6 + R() * 0.8), sc * (0.8 + R() * 0.7));
      im.setMatrixAt(n, m.compose(p, q, s));
      const k = R();
      const k2 = R();
      c.setRGB(lerp(0.05, 0.16, k) + k2 * 0.05, lerp(0.11, 0.25, k), lerp(0.03, 0.06, k));
      im.setColorAt(n, c); n++;
    }
    im.count = n; im.frustumCulled = false;
    scene.add(im);
  }

  /* near bush: ponga, nīkau and pōhutukawa along the walk, plus ground ferns */
  const pongaTex = frondTexture("ponga"), nikauTex = frondTexture("nikau"), fernTex = frondTexture("fern");
  const frondMat = (map, trans) => atmosMat(new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62, alphaToCoverage: hi }), { wind: "frond", trans, ao: true });
  const fGeo = frondGeo(hi ? 10 : 6);
  const fronds = { ponga: [], nikau: [], fern: [] };
  const trunks = { ponga: [], nikau: [] };
  const pohu = [];
  const harakeke = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
  const pushFrond = (list, x, y, z, yaw, pitch, len, roll = 0) => {
    E.set(-pitch, yaw, roll, "YXZ"); Q.setFromEuler(E); S.set(len, len, len); P.set(x, y, z);
    list.push(new THREE.Matrix4().compose(P, Q, S));
  };
  const crown = (kind, x, y, z, n, len, pitchBase) => {
    const off = R() * TAU;
    for (let i = 0; i < n; i++) {
      const yaw = off + (i / n) * TAU + (R() - 0.5) * 0.4;
      const pitch = pitchBase + (R() - 0.5) * 0.5 + (i % 3 === 0 ? 0.35 : 0);
      pushFrond(fronds[kind], x, y, z, yaw, pitch, len * (0.8 + R() * 0.35), (R() - 0.5) * 0.4);
    }
  };
  const nearCount = hi ? 1 : 0.45;
  // the forest the descent drops into, and its edges around the clearing
  const plant = (n, zmin, zmax, xmin, xmax, fn) => {
    let k = 0, g = 0;
    while (k < n && g++ < n * 30) {
      const z = lerp(zmin, zmax, R()), side = R() < 0.5 ? -1 : 1, x = meander(z) + side * lerp(xmin, xmax, Math.pow(R(), 1.3));
      if (z < 25 && z > -125 && Math.abs(x) < 34 && !(Math.abs(x) > 26)) continue;  // clearing and garden open
      if (z > 20 && z < 76 && Math.abs(x) < 4.5) continue;                          // the tunnel is its own planting
      fn(x, groundH(x, z), z); k++;
    }
  };
  plant(Math.round(800 * nearCount), -150, 300, 3.5, 60, (x, y, z) => {           // ponga
    const h = 1.6 + R() * 3.6;
    trunks.ponga.push(new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set((R() - 0.5) * 0.15, 0, (R() - 0.5) * 0.15)), S.set(0.16 + R() * 0.06, h, 0.16 + R() * 0.06)));
    crown("ponga", x, y + h, z, 11 + (R() * 5 | 0), 2.8 + R() * 1.4, 0.42);
  });
  plant(Math.round(320 * nearCount), -150, 300, 4, 60, (x, y, z) => {             // nīkau
    const h = 5 + R() * 6;
    trunks.nikau.push(new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set((R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.12)), S.set(0.13, h, 0.13)));
    crown("nikau", x, y + h + 0.9, z, 9 + (R() * 4 | 0), 3.2 + R() * 1.0, 0.75);
  });
  plant(Math.round(2600 * nearCount), -150, 300, 1.8, 50, (x, y, z) => {          // ground ferns
    const n = 5 + (R() * 4 | 0), len = 0.8 + R() * 1.1, off = R() * TAU;
    for (let i = 0; i < n; i++) pushFrond(fronds.fern, x, y, z, off + (i / n) * TAU, 0.9 + R() * 0.4, len);
  });
  // the clearing and garden are held in a ring of bush
  for (let i = 0; i < Math.round(260 * nearCount); i++) {
    const a = R() * TAU, rr = 30 + Math.pow(R(), 0.8) * 38, x = Math.cos(a) * rr * 1.1, z = -72 + Math.sin(a) * rr * 1.25;
    if (z > -40 && Math.abs(x) < 24) continue;          // keep the way in and the front lawn open
    const y = groundH(x, z);
    if (R() < 0.6) { const h = 2.5 + R() * 5; trunks.ponga.push(new THREE.Matrix4().compose(P.set(x, y, z), Q.identity(), S.set(0.17, h, 0.17))); crown("ponga", x, y + h, z, 11 + (R() * 4 | 0), 2.6 + R(), 0.3); }
    else { const h = 5 + R() * 6; trunks.nikau.push(new THREE.Matrix4().compose(P.set(x, y, z), Q.identity(), S.set(0.13, h, 0.13))); crown("nikau", x, y + h + 0.9, z, 10, 3.4 + R(), 0.75); }
    const n = 5, off = R() * TAU; for (let k = 0; k < n; k++) pushFrond(fronds.fern, x + (R() - 0.5) * 3, y, z + (R() - 0.5) * 3, off + k / n * TAU, 0.9, 0.7 + R() * 0.6);
  }
  // ferns along the garden's edge and between the doorways
  for (let i = 0; i < Math.round(160 * nearCount); i++) {
    const a = Math.PI * (1.05 + R() * 0.9), rr = 19 + R() * 8, x = Math.cos(a) * rr, z = -76 + Math.sin(a) * rr * 1.0;
    const y = groundH(x, z), n = 6, off = R() * TAU;
    for (let k = 0; k < n; k++) pushFrond(fronds.fern, x, y, z, off + k / n * TAU, 0.8 + R() * 0.4, 0.8 + R() * 0.7);
  }
  // big pōhutukawa leaning over the edges of the clearing and the garden
  const pohuSpots = [[-24, -40], [27, -30], [-31, -95], [30, -105], [-12, 6], [16, 14], [-40, -70], [44, -72], [0, -140], [-22, -130]];
  for (const [x, z] of pohuSpots) pohu.push([x, groundH(x, z), z, 0.9 + R() * 0.4]);
  for (let i = 0; i < Math.round(60 * nearCount); i++) {
    const z = lerp(-120, 260, R()), x = meander(z) + (R() < 0.5 ? -1 : 1) * lerp(12, 60, R());
    if (z < 25 && z > -125 && Math.abs(x) < 34) continue;
    pohu.push([x, groundH(x, z), z, 0.7 + R() * 0.5]);
  }

  /* the portal: a tunnel of fronds arching over the walk, z 76 -> 22 */
  const TUN = { z0: 78, z1: 22 };
  {
    const rings = hi ? 46 : 26;
    for (let r = 0; r < rings; r++) {
      const z = lerp(TUN.z0, TUN.z1, r / (rings - 1)) + (R() - 0.5) * 0.6;
      const per = hi ? 22 : 13;
      const rad = 3.0 + Math.sin(r * 0.7) * 0.25;
      for (let i = 0; i < per; i++) {
        const a = Math.PI * (-0.08 + 1.16 * (i + R() * 0.6) / per);        // a half ring, over the top
        const x = Math.cos(a) * rad * 1.15, y = Math.sin(a) * rad + 0.2;
        const g = groundH(x, z);
        // fronds rooted at the wall, pointing in and forward along the walk
        const yaw = Math.atan2(-x * 0.45, -1.8) + (R() - 0.5) * 0.4;
        pushFrond(R() < 0.75 ? fronds.ponga : fronds.fern, x, g + y, z, yaw, 0.2 - 0.75 * (y / rad) + (R() - 0.5) * 0.3, 1.3 + R() * 1.1, (R() - 0.5) * 1.2);
      }
      // the walls are thick with fern
      for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
        const x = side * (2.6 + R() * 1.6), y = groundH(x, z);
        pushFrond(fronds.fern, x, y + R() * 0.6, z + (R() - 0.5), side < 0 ? 1.4 + (R() - 0.5) : -1.4 + (R() - 0.5), 0.6 + R() * 0.5, 0.7 + R() * 0.8);
      }
      if (r % 4 === 0) for (const side of [-1, 1]) {
        const x = side * (3.6 + R()), y = groundH(x, z), h = 3 + R() * 2;
        trunks.ponga.push(new THREE.Matrix4().compose(P.set(x, y, z), Q.identity(), S.set(0.17, h, 0.17)));
        crown("ponga", x, y + h, z, 11, 2.6 + R(), 0.15);
      }
    }
  }

  const frondMeshes = [];
  for (const [kind, map, trans] of [["ponga", pongaTex, 1.0], ["nikau", nikauTex, 0.9], ["fern", fernTex, 1.0]]) {
    const list = fronds[kind]; if (!list.length) continue;
    const im = new THREE.InstancedMesh(fGeo, frondMat(map, trans), list.length);
    const c = new THREE.Color();
    list.forEach((m, i) => { im.setMatrixAt(i, m); const k = R(); c.setRGB(0.85 + k * 0.3, 0.9 + k * 0.2, 0.8 + k * 0.2); im.setColorAt(i, c); });
    im.castShadow = hi; im.receiveShadow = hi; im.frustumCulled = false;
    scene.add(im); frondMeshes.push(im);
  }
  // trunks: ponga shaggy brown, nīkau ringed grey-green
  {
    const tg = new THREE.CylinderGeometry(1, 1.25, 1, 10, 6, true); tg.translate(0, 0.5, 0);
    const pm = atmosMat(new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 1 }), { detail: true });
    const nm = atmosMat(new THREE.MeshStandardMaterial({ color: 0x6c6f58, roughness: 0.9 }), { detail: true });
    for (const [list, mat] of [[trunks.ponga, pm], [trunks.nikau, nm]]) {
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(tg, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = hi; im.frustumCulled = false; scene.add(im);
    }
    // nīkau crownshafts: a smooth green bulge under the crown
    const cs = new THREE.CylinderGeometry(0.2, 0.17, 1, 10); cs.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(cs, atmosMat(new THREE.MeshStandardMaterial({ color: 0x4f6a3a, roughness: 0.6 })), trunks.nikau.length);
    const tmp = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3();
    trunks.nikau.forEach((m, i) => { m.decompose(tmp, tq, ts); tmp.y += ts.y; im.setMatrixAt(i, new THREE.Matrix4().compose(tmp, tq, new THREE.Vector3(1.05, 1.0, 1.05))); });
    im.frustumCulled = false; scene.add(im);
  }
  // pōhutukawa: gnarled limbs (tubes) and clusters of leaf cards
  {
    const barkMat = atmosMat(new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 1 }), { detail: true });
    const leafMat = atmosMat(new THREE.MeshStandardMaterial({ map: pohuTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7, alphaToCoverage: hi }), { wind: "frond", trans: 0.8 });
    const cards = [], limbs = new THREE.Group();
    const cardM = clusterGeo();
    for (const [x, y, z, s] of pohu) {
      const limbsN = 5 + (R() * 3 | 0);
      for (let l = 0; l < limbsN; l++) {
        const a = (l / limbsN) * TAU + R() * 0.6, reach = (6 + R() * 6) * s, up = (4 + R() * 4) * s;
        const pts = [new THREE.Vector3(x, y - 0.3, z), new THREE.Vector3(x + Math.cos(a) * reach * 0.25, y + up * 0.45, z + Math.sin(a) * reach * 0.25),
          new THREE.Vector3(x + Math.cos(a) * reach * 0.7, y + up * 0.95, z + Math.sin(a) * reach * 0.7), new THREE.Vector3(x + Math.cos(a + 0.3) * reach, y + up * 0.9 + R() * 1.5, z + Math.sin(a + 0.3) * reach)];
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.35 * s, 6), barkMat);
        tube.castShadow = hi; limbs.add(tube);
        // leaf clusters around the outer half of each limb
        for (let k = 0; k < 22; k++) {
          const f = 0.45 + R() * 0.55, c = new THREE.CatmullRomCurve3(pts).getPoint(f);
          c.x += (R() - 0.5) * 3 * s; c.y += 0.4 + R() * 1.6 * s; c.z += (R() - 0.5) * 3 * s;
          E.set((R() - 0.5) * 0.4, R() * TAU, (R() - 0.5) * 0.4); Q.setFromEuler(E);
          const sz = (2.2 + R() * 1.4) * s;
          cards.push(new THREE.Matrix4().compose(c, Q.clone(), S.set(sz, sz, sz).clone()));
        }
      }
    }
    scene.add(limbs);
    const im = new THREE.InstancedMesh(cardM, leafMat, cards.length);
    const c = new THREE.Color();
    cards.forEach((m, i) => { im.setMatrixAt(i, m); const k = R(); c.setRGB(0.85 + k * 0.3, 0.85 + k * 0.25, 0.85 + k * 0.2); im.setColorAt(i, c); });
    im.castShadow = hi; im.receiveShadow = hi; im.frustumCulled = false; scene.add(im);
  }

  /* the pavilion: a long dark-timber bar, cantilevered over the drop to the garden, lit warm from inside */
  const PAV = { x0: -12, x1: 12, zf: -52, zb: -60, floor: 0.35, h: 3.1 };
  const pav = new THREE.Group(); scene.add(pav);
  const doors = [];
  const warmLights = [];
  {
    const dark = timberTexture(true); dark.repeat.set(6, 1.2);
    const oak = timberTexture(false); oak.repeat.set(1, 8); oak.rotation = Math.PI / 2;
    const clad = atmosMat(new THREE.MeshStandardMaterial({ map: dark, roughness: 0.82, color: 0xffffff }));
    const slab = atmosMat(new THREE.MeshStandardMaterial({ color: 0x8d877e, roughness: 0.9 }), { detail: true });
    const floorM = atmosMat(new THREE.MeshStandardMaterial({ map: oak, roughness: 0.45, color: 0xffffff }));
    const ceilM = atmosMat(new THREE.MeshStandardMaterial({ map: oak.clone(), roughness: 0.6, color: 0xd8c4b0 }));
    const glass = atmosMat(new THREE.MeshStandardMaterial({ color: 0x1a2224, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.22, envMapIntensity: 1.4, depthWrite: false }));
    const frameM = atmosMat(new THREE.MeshStandardMaterial({ color: 0x1d1815, roughness: 0.5, metalness: 0.4 }));
    const box = (w, h, d, mat, x, y, z, cast = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = cast && hi; m.receiveShadow = hi; pav.add(m); return m; };
    const W = PAV.x1 - PAV.x0, D = PAV.zf - PAV.zb, cz = (PAV.zf + PAV.zb) / 2, f = PAV.floor, H = PAV.h;
    // plinth (set back, so the bar reads as floating), floor, roof with deep overhang
    box(W - 6, 1.6, D - 3.2, slab, 0, f - 0.85, cz + 1.2);
    box(W, 0.3, D, slab, 0, f - 0.15, cz);
    box(W - 0.1, 0.02, D - 0.1, floorM, 0, f + 0.01, cz, false);
    box(W + 3.2, 0.42, D + 3.0, clad, 0, f + H + 0.21, cz - 0.2);
    box(W - 0.2, 0.02, D - 0.2, ceilM, 0, f + H - 0.01, cz, false);
    // solid end walls in dark timber, and solid wall segments at the outer bays
    box(0.3, H, D, clad, PAV.x0 + 0.15, f + H / 2, cz); box(0.3, H, D, clad, PAV.x1 - 0.15, f + H / 2, cz);
    for (const z of [PAV.zf, PAV.zb]) {
      box(4.2, H, 0.28, clad, PAV.x0 + 2.1, f + H / 2, z); box(4.2, H, 0.28, clad, PAV.x1 - 2.1, f + H / 2, z);
      // glazing: fixed panes either side, sliding doors in the middle
      for (const [x0, x1] of [[PAV.x0 + 4.2, -2.4], [2.4, PAV.x1 - 4.2]]) {
        const w = x1 - x0, g = new THREE.Mesh(new THREE.PlaneGeometry(w, H - 0.1), glass); g.position.set((x0 + x1) / 2, f + H / 2, z); pav.add(g);
        for (let k = 0; k <= Math.round(w / 2.4); k++) box(0.06, H, 0.12, frameM, x0 + (k / Math.round(w / 2.4)) * w, f + H / 2, z);
      }
      for (const s of [-1, 1]) {
        const d = new THREE.Group();
        const g = new THREE.Mesh(new THREE.PlaneGeometry(2.36, H - 0.12), glass); d.add(g);
        const fr = new THREE.Mesh(new THREE.BoxGeometry(2.4, H - 0.05, 0.08), frameM); fr.scale.set(1, 1, 1);
        const edge = [[-1.18, 0, 0.05, H], [1.18, 0, 0.05, H], [0, (H - 0.1) / 2, 2.4, 0.05], [0, -(H - 0.1) / 2, 2.4, 0.05]];
        for (const [ex, ey, ew, eh] of edge) { const e = new THREE.Mesh(new THREE.BoxGeometry(ew, eh, 0.07), frameM); e.position.set(ex, ey, 0); d.add(e); }
        d.position.set(s * 1.2, f + H / 2, z + (s > 0 ? 0.06 : -0.06));
        pav.add(d); doors.push({ g: d, s, z });
      }
    }
    // deck out the back, over the drop, and steps down to the garden
    const deck = atmosMat(new THREE.MeshStandardMaterial({ map: (() => { const t = timberTexture(false); t.repeat.set(10, 1); return t; })(), color: 0x9c8a78, roughness: 0.8 }));
    box(9, 0.18, 4.2, deck, 0, f - 0.05, PAV.zb - 2.1);
    for (let s = 0; s < 6; s++) box(4, 0.18, 0.5, slab, 0, f - 0.4 - s * 0.42, PAV.zb - 4.4 - s * 0.5);
    // posts under the cantilever, slim and dark
    for (const x of [-9, -3, 3, 9]) box(0.18, 3, 0.18, frameM, x, f - 1.6, PAV.zb + 0.6);
    // interior: rug, sofa, coffee table, dining table, kitchen island, shelves, art, plants
    const fab = (c) => atmosMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
    const ivory = fab(0xe9e1d6), rose = fab(0xb88f96), plum = fab(0x654a4e), stone = atmosMat(new THREE.MeshStandardMaterial({ color: 0xd9d4cc, roughness: 0.35 }));
    const walnut = atmosMat(new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.5 }));
    box(5.4, 0.02, 3.6, fab(0x8e7a70), -5.2, f + 0.03, cz, false);
    box(3.2, 0.42, 1.0, ivory, -5.6, f + 0.25, cz - 1.6); box(3.2, 0.5, 0.25, ivory, -5.6, f + 0.6, cz - 2.05);
    box(1.0, 0.42, 1.0, rose, -3.2, f + 0.25, cz + 0.2); box(1.4, 0.32, 0.8, walnut, -5.4, f + 0.18, cz + 0.1);
    box(2.6, 0.06, 1.0, walnut, 3.6, f + 0.76, cz + 0.6); for (const dx of [-1.1, 1.1]) for (const dz of [-0.4, 0.4]) box(0.05, 0.74, 0.05, walnut, 3.6 + dx, f + 0.38, cz + 0.6 + dz);
    for (let k = 0; k < 4; k++) box(0.45, 0.45, 0.45, plum, 2.6 + k * 0.7, f + 0.24, cz + (k % 2 ? 1.3 : -0.15));
    box(3.4, 0.95, 1.0, stone, 7.0, f + 0.48, cz - 0.9);
    // a tall shelf of books along the east end wall
    box(0.4, 2.6, 5.2, walnut, PAV.x1 - 0.5, f + 1.3, cz);
    for (let k = 0; k < 40; k++) box(0.25, 0.25 + R() * 0.12, 0.05 + R() * 0.05, fab([0x654a4e, 0xd9bacb, 0xe3d0d2, 0x3d3330, 0x8a6a50][k % 5]), PAV.x1 - 0.62, f + 0.4 + (k % 5) * 0.52, cz - 2.3 + (k / 40) * 4.6, false);
    // art on the west wall
    box(0.04, 1.4, 2.0, rose, PAV.x0 + 0.33, f + 1.7, cz);
    // warm light: ceiling strips and pendants (these bloom), and a few real lights
    const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.62, 0.32).multiplyScalar(5) });
    for (const x of [-7, -2.5, 2.5, 7]) box(3.2, 0.03, 0.08, glowM, x, f + H - 0.04, cz + 1.8, false);
    for (const x of [2.8, 3.6, 4.4]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), glowM); p.position.set(x, f + 1.75, cz + 0.6); pav.add(p); }
    for (const [x, z, i] of [[-5, cz, 36], [3.6, cz + 0.5, 34], [7, cz - 0.6, 22]]) {
      const L = new THREE.PointLight(0xffa25a, i, 14, 2); L.position.set(x, f + 2.4, z); pav.add(L); warmLights.push(L);
    }
    // indoor plants: a few fronds in a pot
    const pot = box(0.6, 0.6, 0.6, plum, -9.6, f + 0.3, cz + 2.4);
    crown("nikau", -9.6, f + 0.6, cz + 2.4, 7, 1.2, 0.9);
    // wall lights along the deck edge, path lights to the garden
    for (const x of [-4, 4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.12), glowM); p.position.set(x, f + 0.1, PAV.zb - 4.1); pav.add(p); }
  }
  // the late interior nīkau crown was pushed after the frond meshes were built: build it alone
  {
    const extra = fronds.nikau.slice(-7);
    const im = new THREE.InstancedMesh(fGeo, frondMat(nikauTex, 0.4), extra.length);
    extra.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; scene.add(im);
  }

  /* the garden: pool, pavers, harakeke, and the tool doorways at dusk */
  const GARDEN_Y = -2.2;
  const water = { mat: null };
  {
    const nrm = noiseNormal(); nrm.repeat.set(3, 1);
    const pm = atmosMat(new THREE.MeshStandardMaterial({ color: 0x061416, roughness: 0.03, metalness: 0.0, normalMap: nrm, normalScale: new THREE.Vector2(0.25, 0.25), emissive: new THREE.Color(0.02, 0.09, 0.1), emissiveIntensity: 0.0, envMapIntensity: 2.4 }));
    water.mat = pm; water.nrm = nrm;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.2), pm); pool.rotation.x = -Math.PI / 2; pool.position.set(0, GARDEN_Y + 0.02, -77); pool.receiveShadow = hi; scene.add(pool);
    const paver = atmosMat(new THREE.MeshStandardMaterial({ color: 0xbdb4a6, roughness: 0.85 }), { detail: true });
    const edge = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), paver); m.position.set(x, GARDEN_Y + 0.04, z); m.receiveShadow = hi; scene.add(m); };
    edge(16, 0.9, 0, -74.45); edge(16, 0.9, 0, -79.55); edge(0.9, 4.2, -7.45, -77); edge(0.9, 4.2, 7.45, -77);
    for (let k = 0; k < 7; k++) edge(1.2, 0.6, (k % 2 ? 0.3 : -0.3), -66 - k * 1.1);
    for (let k = 0; k < 16; k++) { const z = -18 - k * 2.0, m = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.7), paver); m.position.set((k % 2 ? 0.25 : -0.25), groundH(0, z) + 0.03, z); m.receiveShadow = hi; scene.add(m); }
    // pool light: a soft aqua glow pad under the water surface (blooms gently at dusk)
    const glowPad = new THREE.Mesh(new THREE.PlaneGeometry(13.4, 3.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.5, 0.52), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glowPad.rotation.x = -Math.PI / 2; glowPad.position.set(0, GARDEN_Y + 0.03, -77); scene.add(glowPad); water.pad = glowPad;
    // harakeke clumps around the garden
    const sg = strapGeo(), list = [];
    const spots = [[-10, -70], [10, -70], [-11, -84], [11, -84], [-5, -86], [5, -86], [-16, -76], [16, -76], [-3, -68.5], [3.6, -68.5], [-20, -90], [20, -90], [0, -96]];
    for (const [x, z] of spots) {
      const n = 22 + (R() * 10 | 0), y = groundH(x, z);
      for (let i = 0; i < n; i++) { E.set((R() - 0.5) * 0.5, R() * TAU, 0); Q.setFromEuler(E); const h = 1.2 + R() * 1.1; list.push(new THREE.Matrix4().compose(P.set(x + (R() - 0.5) * 0.4, y, z + (R() - 0.5) * 0.4), Q, S.set(h * 1.2, h, h))); }
    }
    // grass tufts over the lawn
    const grass = [];
    for (let i = 0; i < (hi ? 4200 : 1400); i++) {
      const front = R() < 0.45, x = (R() - 0.5) * (front ? 50 : 44), z = front ? -14 - R() * 36 : -64 - R() * 40;
      if (Math.abs(z + 77) < 3.2 && Math.abs(x) < 8.3) continue;
      if (front && Math.abs(x) < 1.6) continue;
      const y = groundH(x, z), n = 5;
      for (let k = 0; k < n; k++) { E.set((R() - 0.5) * 0.9, R() * TAU, 0); Q.setFromEuler(E); const h = 0.25 + R() * 0.3; grass.push(new THREE.Matrix4().compose(P.set(x + (R() - 0.5) * 0.3, y, z + (R() - 0.5) * 0.3), Q, S.set(h * 0.8, h, h))); }
    }
    const gmM = atmosMat(new THREE.MeshStandardMaterial({ color: 0x5f7a32, roughness: 0.8, side: THREE.DoubleSide }), { wind: "frond", trans: 0.5 });
    const gim = new THREE.InstancedMesh(sg, gmM, grass.length); grass.forEach((m, i) => gim.setMatrixAt(i, m)); gim.frustumCulled = false; gim.receiveShadow = hi; scene.add(gim);
    const hm = atmosMat(new THREE.MeshStandardMaterial({ color: 0x4a5a2a, roughness: 0.7, side: THREE.DoubleSide }), { wind: "frond", trans: 0.6 });
    const im = new THREE.InstancedMesh(sg, hm, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = hi; im.frustumCulled = false; scene.add(im);
  }
  const DOORS = [
    { id: "arch", x: -12.4, z: -90.5 }, { id: "studio", x: -7.5, z: -93.6 }, { id: "taonga", x: -2.5, z: -95.2 },
    { id: "live", x: 2.5, z: -95.2 }, { id: "yacht", x: 7.5, z: -93.6 }, { id: "pbr", x: 12.4, z: -90.5 },
  ];
  const doorU = { uTime: G.uTime, uOn: { value: 0 } };
  {
    const frameM = atmosMat(new THREE.MeshStandardMaterial({ color: 0x2a1f22, roughness: 0.4, metalness: 0.6 }));
    const glowMat = new THREE.ShaderMaterial({
      uniforms: { ...doorU, uSeed: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform float uTime, uOn, uSeed; varying vec2 vUv; ${NOISE_GLSL}
        void main(){
          float cx = abs(vUv.x - 0.5) * 2.0;
          float core = (1.0 - smoothstep(0.0, 1.0, cx)) * smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y) * 0.5);
          float sh = jfbm(vec2(vUv.x * 3.0 + uSeed, vUv.y * 2.5 - uTime * 0.1));
          vec3 ivory = vec3(1.0, 0.95, 0.88), rose = vec3(0.85, 0.62, 0.72), plum = vec3(0.40, 0.29, 0.31);
          vec3 c = mix(plum * 0.9, rose * 1.15, smoothstep(0.0, 0.55, core + sh * 0.25));
          c = mix(c, ivory * 1.5, smoothstep(0.6, 1.0, core) * (0.45 + 0.3 * sh));
          c += vec3(1.0, 0.85, 0.8) * smoothstep(0.1, 0.0, vUv.y) * 0.6;
          gl_FragColor = vec4(c * (0.3 + uOn * 0.75), 0.92);
        }`,
    });
    const beamMat = new THREE.ShaderMaterial({ uniforms: { uOn: doorU.uOn }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`uniform float uOn; varying vec2 vUv; void main(){ float a = pow(sin(vUv.x * 3.14159), 3.0) * (1.0 - vUv.y) * (1.0 - vUv.y);
        gl_FragColor = vec4(vec3(0.9, 0.7, 0.8) * a * 0.35 * uOn, 1.0); }` });
    const halo = new THREE.MeshBasicMaterial({ map: sprite, color: new THREE.Color(0.9, 0.62, 0.74), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
    DOORS.forEach((d, i) => {
      const y = groundH(d.x, d.z), g = new THREE.Group();
      // an arched doorway: a slim bronze frame around a pane of soft light
      const W = 1.5, H = 3.7, r = W / 2, hs = H - r;
      const arch = (w, inset) => { const sh = new THREE.Shape(), rr = w / 2; sh.moveTo(-rr, 0); sh.lineTo(-rr, hs); sh.absarc(0, hs, rr, Math.PI, 0, true); sh.lineTo(rr, 0); sh.lineTo(-rr, 0); return sh; };
      const outer = arch(W + 0.14), inner = arch(W);
      outer.holes.push(new THREE.Path(inner.getPoints(24).reverse()));
      const fg = new THREE.ExtrudeGeometry(outer, { depth: 0.16, bevelEnabled: false, curveSegments: 24 }); fg.translate(0, 0, -0.08);
      const fm = new THREE.Mesh(fg, frameM); fm.castShadow = hi; g.add(fm);
      const gm = glowMat.clone(); gm.uniforms = { uTime: G.uTime, uOn: doorU.uOn, uSeed: { value: i * 3.7 } };
      const pg = new THREE.ShapeGeometry(inner, 24); const pa = pg.attributes.position, uvs = [];
      for (let k = 0; k < pa.count; k++) uvs.push(pa.getX(k) / W + 0.5, pa.getY(k) / H);
      pg.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      const pane = new THREE.Mesh(pg, gm); g.add(pane);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5), halo); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.05, 0.9); g.add(pool);
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 14), beamMat); beam.position.set(0, H + 7, 0); g.add(beam);
      g.position.set(d.x, y, d.z); g.lookAt(0, y, -66);
      scene.add(g); d.group = g; d.anchor = new THREE.Vector3(d.x, y + H + 0.45, d.z);
      d.foot = new THREE.Vector3(d.x, y, d.z);
    });
    doorU.halo = halo;
  }

  /* light shafts in the canopy: soft additive slabs along the sun */
  const shafts = [];
  {
    const sg = new THREE.PlaneGeometry(1, 1); sg.translate(0, -0.5, 0);
    const sm = new THREE.ShaderMaterial({
      uniforms: { uTime: G.uTime, uSunCol: G.uSunCol, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`uniform float uTime, uK; uniform vec3 uSunCol; varying vec2 vUv; varying float vD; ${NOISE_GLSL}
        void main(){ float a = sin(vUv.x * 3.14159); a = pow(a, 2.0) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
          a *= 0.5 + 0.5 * jn(vec2(vUv.x * 6.0, vUv.y * 2.0 + uTime * 0.05));
          a *= smoothstep(2.0, 14.0, vD);
          gl_FragColor = vec4(uSunCol * a * 0.09 * uK, 1.0); }`,
    });
    for (let i = 0; i < (hi ? 26 : 0); i++) {
      const z = lerp(80, 250, R()), x = meander(z) + (R() - 0.5) * 30;
      const m = new THREE.Mesh(sg, sm); m.position.set(x, groundH(x, z) + 22, z);
      m.scale.set(2 + R() * 4, 34, 1); shafts.push(m); scene.add(m);
    }
    // a big warm glow at the end of the tunnel
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite, color: new THREE.Color(1.0, 0.72, 0.42).multiplyScalar(2.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    g.position.set(0, 2.4, TUN.z1 - 6); g.scale.set(16, 12, 1); scene.add(g); shafts.glow = g;
    // two warm lights inside the tunnel
    for (const z of [56, 34]) { const L = new THREE.PointLight(0xffb36b, 20, 18, 2); L.position.set(0, 3.4, z); scene.add(L); warmLights.push(L); }
  }

  /* motes: dust in the light, then fireflies at dusk */
  const motes = (() => {
    const n = hi ? 2600 : 900, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const z = lerp(-100, 240, Math.pow(R(), 0.9)), x = meander(z) + (R() - 0.5) * (z < 80 && z > 18 ? 6 : 26);
      pos.set([x, groundH(x, z) + 0.3 + R() * (z < 80 && z > 18 ? 4 : 9), z], i * 3); seed[i] = R();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: G.uTime, uMap: { value: sprite }, uPx: { value: 1 }, uDusk: { value: 0 }, uSunCol: G.uSunCol },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute float seed; uniform float uTime, uPx, uDusk; varying float vA; varying float vS;
        void main(){ vec3 p = position; float t = uTime * (0.15 + seed * 0.2) + seed * 40.0;
          p += vec3(sin(t) * 0.6, sin(t * 1.3 + 2.0) * 0.4, cos(t * 0.8) * 0.6);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z;
          vA = smoothstep(0.3, 2.0, d) * (1.0 - smoothstep(30.0, 60.0, d)) * (0.55 + 0.45 * sin(uTime * (1.0 + seed * 2.0) + seed * 30.0));
          vS = seed;
          gl_PointSize = uPx * (seed > 0.85 ? 2.2 : 1.0) * clamp(6.0 / d, 0.35, 3.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`uniform sampler2D uMap; uniform float uDusk; uniform vec3 uSunCol; varying float vA; varying float vS;
        void main(){ float a = texture2D(uMap, gl_PointCoord).r * vA;
          vec3 dust = vec3(1.0, 0.86, 0.6) * (0.6 + uSunCol.r * 0.6), fly = mix(vec3(1.0, 0.85, 0.5), vec3(0.95, 0.75, 0.85), vS);
          gl_FragColor = vec4(mix(dust, fly * 2.2, uDusk) * a * 1.6, 1.0); }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
    return m;
  })();

  /* environment light for glass and water: a pre-filtered copy of the sky */
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envT = -1;
  function refreshEnv(t) {
    const envScene = new THREE.Scene(); const s2 = sky.clone(); s2.position.set(0, 0, 0); envScene.add(s2);
    const rt = pmrem.fromScene(envScene, 0.04, 1, 3000);
    if (scene.environment) scene.environment.dispose?.();
    scene.environment = rt.texture; scene.environmentIntensity = 0.55; envT = t;
  }

  /* post: HDR scene -> bloom chain + sun rays -> ACES, grade, grain */
  const size = new THREE.Vector2();
  const hdr = { type: THREE.HalfFloatType };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: hi ? 4 : 0 });
  const levels = hi ? 6 : 5, down = [], up = [];
  for (let i = 0; i < levels; i++) { down.push(new THREE.WebGLRenderTarget(4, 4, hdr)); up.push(new THREE.WebGLRenderTarget(4, 4, hdr)); }
  const rtRay = [new THREE.WebGLRenderTarget(4, 4, hdr), new THREE.WebGLRenderTarget(4, 4, hdr)];
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const fs = new THREE.Mesh(fsGeo, null); fs.frustumCulled = false; const fsScene = new THREE.Scene(); fsScene.add(fs);
  const pass = (mat, target) => { fs.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); };
  const downMat = fsMat(/* glsl */`uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; uniform float uThr; varying vec2 vUv;
    vec3 pre(vec3 c){ if (uFirst < 0.5) return c; float l = max(c.r, max(c.g, c.b)); float k = max(l - uThr, 0.0) / max(l, 1e-4); return min(c * k, vec3(60.0)); }
    void main(){ vec2 o = uTexel;
      vec3 c = pre(texture2D(tSrc, vUv).rgb) * 0.5;
      c += pre(texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb) * 0.125; c += pre(texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb) * 0.125;
      c += pre(texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb) * 0.125; c += pre(texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb) * 0.125;
      gl_FragColor = vec4(c, 1.0); }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uThr: { value: 1.0 } });
  const upMat = fsMat(/* glsl */`uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 uTexel; uniform float uW; varying vec2 vUv;
    void main(){ vec2 o = uTexel; vec3 c = vec3(0.0);
      c += texture2D(tSrc, vUv + vec2(-o.x, 0.0)).rgb * 2.0; c += texture2D(tSrc, vUv + vec2(o.x, 0.0)).rgb * 2.0;
      c += texture2D(tSrc, vUv + vec2(0.0, -o.y)).rgb * 2.0; c += texture2D(tSrc, vUv + vec2(0.0, o.y)).rgb * 2.0;
      c += texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb; c += texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb;
      c += texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb; c += texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb;
      gl_FragColor = vec4(c / 12.0 + texture2D(tBase, vUv).rgb * uW, 1.0); }`, { tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uW: { value: 1 } });
  const rayMat = fsMat(/* glsl */`uniform sampler2D tSrc; uniform vec2 uSun; uniform float uFirst; uniform float uLen; varying vec2 vUv;
    void main(){ vec2 d = (uSun - vUv) * uLen / 36.0; vec2 p = vUv; vec3 acc = vec3(0.0); float w = 1.0;
      for (int i = 0; i < 36; i++){ vec3 c = texture2D(tSrc, p).rgb;
        if (uFirst > 0.5) { float l = dot(c, vec3(0.299, 0.587, 0.114)); c *= smoothstep(1.6, 4.0, l); }
        acc += c * w; w *= 0.955; p += d; }
      gl_FragColor = vec4(acc / 14.0, 1.0); }`, { tSrc: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uFirst: { value: 1 }, uLen: { value: 0.6 } });
  const outMat = fsMat(/* glsl */`uniform sampler2D tScene, tBloom, tRay; uniform float uBloom, uRay, uExp, uTime, uGrain, uVig; uniform vec3 uRayCol; varying vec2 vUv;
    vec3 aces(vec3 x){ mat3 m1 = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      mat3 m2 = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      vec3 v = m1 * x; vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(m2 * (a / b), 0.0, 1.0); }
    vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tScene, vUv).rgb;
      c += texture2D(tBloom, vUv).rgb * uBloom;
      c += texture2D(tRay, vUv).rgb * uRayCol * uRay;
      c *= uExp;
      c = aces(c);
      // grade: a little warmth in the highlights, plum in the deepest shadows
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.14);
      c = mix(c, c * vec3(1.03, 1.0, 0.95), smoothstep(0.4, 1.0, l));
      c += vec3(0.022, 0.008, 0.02) * (1.0 - smoothstep(0.0, 0.25, l));
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * uVig;
      c = srgb(c);
      c += (h(vUv * 1000.0 + uTime) - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0); }`, {
    tScene: { value: null }, tBloom: { value: null }, tRay: { value: null }, uBloom: { value: 0.09 }, uRay: { value: 0.5 }, uExp: { value: 1.0 },
    uTime: { value: 0 }, uGrain: { value: 0.022 }, uVig: { value: 0.9 }, uRayCol: { value: new THREE.Color(1, 0.8, 0.6) } });

  function resize() {
    const w = canvasEl.clientWidth || innerWidth, h = canvasEl.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(size);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 62 : w / h < 1.2 ? 52 : 44;
    camera.updateProjectionMatrix();
    rtScene.setSize(size.x, size.y);
    let w2 = size.x, h2 = size.y;
    for (let i = 0; i < levels; i++) { w2 = Math.max(1, w2 >> 1); h2 = Math.max(1, h2 >> 1); down[i].setSize(w2, h2); up[i].setSize(w2, h2); }
    rtRay.forEach((r) => r.setSize(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2)));
    motes.uniforms.uPx.value = size.y / 900 * 2.2;
  }
  resize();

  /* per-frame state */
  const camP = new THREE.Vector3(), camL = new THREE.Vector3(), tmp = new THREE.Vector3();
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const proj = new THREE.Vector3();

  function setLight(t) {
    const d = dayAt(t);
    const el = THREE.MathUtils.degToRad(d.elev), az = THREE.MathUtils.degToRad(d.az);
    G.uSunDir.value.set(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    G.uSunCol.value.setRGB(...d.sun).multiplyScalar(1.0);
    G.uFogCol.value.setRGB(...d.fog);
    skyU.uZen.value.setRGB(...d.zen);
    skyU.uSunI.value = clamp(d.elev / 4 + 0.6);
    G.uFogDen.value = d.den;
    G.uFogBase.value = lerp(6, -4, sstep(0.18, 0.4, t));      // mist lies in the valleys, then thins at the clearing
    G.uFogFall.value = lerp(0.028, 0.05, sstep(0.18, 0.5, t));
    G.uHaze.value = lerp(0.00012, 0.0005, sstep(0.25, 0.45, t));
    sun.color.setRGB(...d.sun);
    const under = sstep(0.35, 0.39, t) * (1 - sstep(0.47, 0.5, t));
    sun.intensity = d.sunI * clamp(d.elev / 2 + 0.6, 0.05, 1) * (1 - under * 0.7);
    hemi.intensity = lerp(0.55, 0.3, sstep(0.6, 1.0, t)) * (1 - under * 0.55);
    G.uTrans.value = 1;
    hemi.color.setRGB(...d.zen.map((v) => v * 1.4 + 0.1));
    hemi.groundColor.setRGB(0.2, 0.18, 0.1);
    const dusk = sstep(0.62, 0.9, t);
    G.uWarmCol.value.setRGB(1.0, 0.58, 0.3).multiplyScalar(sstep(0.3, 0.37, t) * (1 - sstep(0.49, 0.54, t)));
    G.uTrans.value = lerp(1, 0.35, dusk) * (1 - under * 0.6);
    for (const L of warmLights) L.userData.base ??= L.intensity;
    warmLights.forEach((L) => (L.intensity = L.userData.base * lerp(0.75, 1.5, dusk)));
    motes.uniforms.uDusk.value = dusk;
    water.mat.emissiveIntensity = lerp(0.05, 0.9, dusk);
    water.pad.material.opacity = dusk * 0.12;
    doorU.uOn.value = sstep(0.82, 0.95, t);
    doorU.halo.opacity = 0.15 + doorU.uOn.value * 0.6;
    shafts.forEach((s) => (s.material.uniforms.uK.value = sstep(0.12, 0.22, t) * (1 - sstep(0.36, 0.44, t))));
    shafts.glow.material.opacity = sstep(0.3, 0.4, t) * (1 - sstep(0.5, 0.56, t));
    outMat.uniforms.uExp.value = lerp(1.0, 1.2, dusk) * lerp(1.0, 1.08, sstep(0.3, 0.45, t));
    outMat.uniforms.uBloom.value = lerp(0.07, 0.14, dusk);
    // the sliding doors open as you approach, front then back
    for (const d of doors) {
      const open = d.z === PAV.zf ? sstep(0.55, 0.6, t) : sstep(0.64, 0.69, t);
      d.g.position.x = d.s * (1.2 + open * 2.3);
    }
    return d;
  }

  function frame(t, time, opts2 = {}) {
    G.uTime.value = time; outMat.uniforms.uTime.value = opts2.still ? 0 : time;
    const d = setLight(t);
    if (envT < 0 || Math.abs(t - envT) > 0.08) refreshEnv(t);
    water.nrm.offset.set(time * 0.01, time * 0.006);
    // camera on the path, with a slow breath when idle and a little parallax toward the pointer
    pathAt(t, camP, camL);
    G.uWarmPos.value.set(0, 2.6, Math.max(TUN.z1 - 2, camP.z - 12));
    pointer.sx += (pointer.x - pointer.sx) * 0.06; pointer.sy += (pointer.y - pointer.sy) * 0.06;
    const inside = sstep(0.36, 0.42, t) * (1 - sstep(0.76, 0.82, t));
    const amp = (opts2.calm ? 0 : 1) * lerp(1.0, 0.25, inside);
    const ry = Math.max(0.5, camP.y * 0.03);
    camP.x += (Math.sin(time * 0.21) * 0.5 * ry + pointer.sx * 0.6 * ry) * amp;
    camP.y += (Math.sin(time * 0.17 + 1) * 0.3 * ry - pointer.sy * 0.25 * ry) * amp;
    camL.x += pointer.sx * 2.0 * amp; camL.y += -pointer.sy * 1.2 * amp;
    camera.position.copy(camP); camera.lookAt(camL);
    sky.position.copy(camP);
    // the sun's shadow box follows what the camera looks at, snapped so shadows don't swim
    tmp.copy(camL).sub(camP).setLength(Math.min(30, camP.distanceTo(camL) * 0.6)).add(camP);
    tmp.set(Math.round(tmp.x), Math.round(tmp.y), Math.round(tmp.z));
    sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(G.uSunDir.value, 150);
    sun.castShadow = hi && camP.y < 40;

    // render the world into HDR
    renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
    // bloom: threshold + downsample chain, then tent upsample
    downMat.uniforms.uThr.value = 1.15;
    let src = rtScene.texture;
    for (let i = 0; i < levels; i++) {
      downMat.uniforms.tSrc.value = src; downMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
      const tw = i === 0 ? size.x : down[i - 1].width, th = i === 0 ? size.y : down[i - 1].height;
      downMat.uniforms.uTexel.value.set(1 / tw, 1 / th);
      pass(downMat, down[i]); src = down[i].texture;
    }
    let acc = down[levels - 1].texture;
    for (let i = levels - 2; i >= 0; i--) {
      upMat.uniforms.tSrc.value = acc; upMat.uniforms.tBase.value = down[i].texture; upMat.uniforms.uW.value = 1;
      upMat.uniforms.uTexel.value.set(1 / up[i + 1].width, 1 / up[i + 1].height);
      pass(upMat, up[i]); acc = up[i].texture;
    }
    // sun rays, when the sun is ahead of us
    proj.copy(camera.position).addScaledVector(G.uSunDir.value, 1000).project(camera);
    const ahead = tmp.subVectors(camL, camP).normalize().dot(G.uSunDir.value);
    const onScreen = ahead > 0 ? sstep(1.6, 0.9, Math.max(Math.abs(proj.x), Math.abs(proj.y))) : 0;
    let rayK = hi ? onScreen * clamp(d.elev / 3 + 0.3) : 0;
    if (rayK > 0.01) {
      rayMat.uniforms.uSun.value.set(proj.x * 0.5 + 0.5, proj.y * 0.5 + 0.5);
      rayMat.uniforms.tSrc.value = rtScene.texture; rayMat.uniforms.uFirst.value = 1; rayMat.uniforms.uLen.value = 0.7; pass(rayMat, rtRay[0]);
      rayMat.uniforms.tSrc.value = rtRay[0].texture; rayMat.uniforms.uFirst.value = 0; rayMat.uniforms.uLen.value = 0.25; pass(rayMat, rtRay[1]);
    } else rayK = 0;
    outMat.uniforms.tScene.value = rtScene.texture; outMat.uniforms.tBloom.value = acc; outMat.uniforms.tRay.value = rtRay[1].texture;
    outMat.uniforms.uRay.value = rayK * 0.55; outMat.uniforms.uRayCol.value.copy(G.uSunCol.value);
    pass(outMat, null);
  }

  // screen positions of the doorways, for the HTML links laid over them
  function doorways() {
    const w = canvasEl.clientWidth, h = canvasEl.clientHeight;
    return DOORS.map((d) => {
      proj.copy(d.anchor).project(camera);
      const f = tmp.copy(d.foot).project(camera);
      return { id: d.id, x: (proj.x * 0.5 + 0.5) * w, y: (-proj.y * 0.5 + 0.5) * h, fy: (-f.y * 0.5 + 0.5) * h, vis: proj.z < 1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1 };
    });
  }
  function setPointer(x, y) { pointer.x = x; pointer.y = y; }
  function dispose() { renderer.dispose(); }
  return { frame, resize, doorways, setPointer, dispose, renderer };
}

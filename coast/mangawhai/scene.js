// assembl lab · Mangawhai coast. The 3D scene: a sand spit between the open surf beach and the calm harbour, foredunes
// planted with pīngao and spinifex, a roped-off nesting area with tara iti, the heads to the north. Everything here is
// ILLUSTRATIVE: the ground is shaped in code to read like the spit, not measured. No erosion rate, date or hazard line
// is modelled. Units are metres; x is east (the sea), y is up, -z is north (the harbour entrance and the heads).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h2 = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123; return n - Math.floor(n); };
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  return lerp(lerp(h2(ix, iz), h2(ix + 1, iz), ux), lerp(h2(ix, iz + 1), h2(ix + 1, iz + 1), ux), uz);
}
const fbm = (x, z, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s / (1 - Math.pow(0.5, o)); };

// monotone cubic through (x, y) points, x increasing
function monotone(P) {
  const n = P.length, xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2); m.push(d[n - 2]);
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
// across the spit: d < 0 harbour side, d > 0 ocean side. Foredune crest about 9 m, a wide surf beach, a gentle harbour shore.
const PROFILE = monotone([[-700, -3.2], [-260, -2.4], [-130, -1.3], [-75, -0.35], [-52, 0.45], [-34, 1.7], [-18, 3.8], [-6, 7.2], [8, 11.5], [17, 8.6], [27, 3.6], [38, 2.3], [52, 1.75], [72, 0.7], [92, -0.5], [125, -2.0], [240, -4.8], [700, -11], [3000, -20]]);
export const spitCx = (z) => 40 * Math.sin(z * 0.0021) + 0.00009 * (z + 200) * (z + 200) * 0.25;
export const TIP_Z = -430;                                   // the spit's northern tip; the harbour entrance lies north of it

export function ground(x, z) {
  const c = spitCx(z), d = x - c;
  let h = PROFILE(d);
  // dune hummocks and small blowouts on the dune belt, softer ripples on the beach
  const belt = sstep(-46, -22, d) * sstep(36, 22, d);
  h += (fbm(x * 0.018 + 3, z * 0.018, 4) - 0.5) * 9.0 * belt + (fbm(x * 0.06, z * 0.06, 3) - 0.5) * 2.2 * belt;
  h += (fbm(x * 0.012, z * 0.012, 3) - 0.5) * 0.5;
  // the spit tapers to a low sandy tip at the entrance
  const along = sstep(TIP_Z - 70, TIP_Z + 140, z);
  const tip = lerp(-4.2 + 2.6 * sstep(-280, 0, d) * sstep(260, 120, d) * sstep(TIP_Z - 160, TIP_Z - 60, z), h, along);
  h = lerp(tip, h, along);
  // the heads: a green headland north of the entrance, cliffs to the sea
  const hz = -720 - 70 * Math.sin(x * 0.004) - 60 * fbm(x * 0.006, 3.1, 3), ex = x + 160 * (fbm(z * 0.004, 7.7, 3) - 0.5);
  const head = sstep(hz + 70, hz - 70, z) * sstep(420, 160, ex);
  if (head > 0) { const hill = 8 + 62 * Math.pow(fbm(x * 0.0035 + 4, z * 0.0035, 5), 1.6) * sstep(hz - 20, hz - 260, z) + 10 * fbm(x * 0.02, z * 0.02, 3); h = Math.max(h, lerp(h, hill, head)); }
  // the far harbour shore: low farmland hills behind the village side
  const w = sstep(-520, -760, d);
  if (w > 0) h = Math.max(h, lerp(h, 6 + 38 * fbm(x * 0.003 + 9, z * 0.003, 4) * sstep(-560, -1200, d), w));
  return h;
}
// ocean-facing water (surf) versus the sheltered harbour, 0..1
export const oceanness = (x, z) => clamp(sstep(20, 160, x - spitCx(z)) + sstep(TIP_Z - 40, TIP_Z - 260, z) * sstep(-200, 200, x - spitCx(z)));

// ------------------------------------------------------------------------------------------------ build
export function buildScene(canvas, opts) {
  const phone = opts.phone;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.capture });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 2 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const HAZE = new THREE.Color('#dfe7ec');
  scene.fog = new THREE.FogExp2(HAZE, 0.00042);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.08, 9000);
  const U = { uTime: { value: 0 }, uStorm: { value: 0 }, uWind: { value: 0.5 }, uLevel: { value: 0 } };

  // sky: a soft gradient dome with the sun's glow
  const sunDir = new THREE.Vector3(0.55, 0.62, -0.56).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir }, uStorm: U.uStorm },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uStorm;
      void main(){ float h = clamp(vD.y, 0.0, 1.0);
        vec3 zen = mix(vec3(0.42,0.62,0.84), vec3(0.55,0.6,0.66), uStorm), hor = mix(vec3(0.89,0.92,0.94), vec3(0.78,0.8,0.82), uStorm);
        vec3 c = mix(hor, zen, pow(h, 0.55));
        float s = max(dot(normalize(vD), uSun), 0.0); c += vec3(1.0,0.93,0.8) * (pow(s, 600.0) * 1.2 + pow(s, 12.0) * 0.12) * (1.0 - uStorm * 0.8);
        // a few high wisps
        float w = sin(vD.x * 9.0 + vD.z * 3.0) * sin(vD.z * 7.0 - vD.x * 2.0); c = mix(c, vec3(0.97), smoothstep(0.55, 0.95, w) * smoothstep(0.05, 0.25, h) * 0.25);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xdde9f5, 0xc9b48f, 1.05); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.copy(sunDir).multiplyScalar(400); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 }); sun.shadow.bias = -0.00005; sun.shadow.normalBias = 0.02;

  // ---- ground: one big mesh, denser where the views are
  const X0 = -1500, X1 = 1300, Z0 = -1400, Z1 = 1300;
  const nx = phone ? 260 : 420, nz = phone ? 320 : 520;
  const gx = (i) => { const t = i / nx; const u = t < 0.5 ? 0.5 * Math.pow(t * 2, 0.6) : 1 - 0.5 * Math.pow((1 - t) * 2, 0.6); return lerp(X0, X1, u) ; };
  const gz = (j) => { const t = j / nz; const u = t < 0.5 ? 0.5 * Math.pow(t * 2, 0.6) : 1 - 0.5 * Math.pow((1 - t) * 2, 0.6); return lerp(Z0, Z1, u); };
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array(pos.length);
  const C = { dry: new THREE.Color('#eadcc2'), pale: new THREE.Color('#f3ead8'), wet: new THREE.Color('#bba98b'), sub: new THREE.Color('#c7b48f'),
    scrub: new THREE.Color('#6f7a4f'), grass: new THREE.Color('#8f9661'), farm: new THREE.Color('#7f9a5a'), bush: new THREE.Color('#4f6440'), cliff: new THREE.Color('#9a8a72'), fore: new THREE.Color('#c4ad72') };
  const tmp = new THREE.Color();
  let k = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const z = gz(j), x = gx(i);
    const y = ground(x, z);
    pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
    const d = x - spitCx(z), n = fbm(x * 0.05, z * 0.05, 3);
    // sand: pale dry on the dunes, damp and darker near the water line
    tmp.copy(C.dry).lerp(C.pale, clamp(n * 1.2 - 0.2) * 0.6);
    if (y < 1.2) tmp.lerp(C.wet, sstep(1.2, 0.15, y) * 0.75);
    if (y < -0.2) tmp.copy(C.sub);
    // foredune: the golden and silver of pīngao and spinifex read from afar
    const fore = sstep(-16, -4, d) * sstep(33, 24, d) * sstep(2.4, 3.4, y) * sstep(TIP_Z + 40, TIP_Z + 120, z) * sstep(0.36, 0.6, fbm(x * 0.03 + 11, z * 0.03, 3));
    tmp.lerp(C.fore, fore * 0.45);
    // backdune: grass and low scrub, thicker away from the sea
    const veg = sstep(-8, -26, d) * sstep(-58, -40, d) * sstep(TIP_Z + 40, TIP_Z + 160, z) * clamp(0.55 + (n - 0.5) * 1.6);
    tmp.lerp(n > 0.5 ? C.scrub : C.grass, veg * 0.85);
    const far = Math.max(sstep(-540, -720, d), sstep(-680, -760, z) * sstep(4, 14, y));
    if (far > 0) { tmp.lerp(fbm(x * 0.01, z * 0.01, 3) > 0.52 ? C.bush : C.farm, far * sstep(0.8, 3, y)); }
    col[k] = tmp.r; col[k + 1] = tmp.g; col[k + 2] = tmp.b; k += 3;
  }
  const idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.setIndex(idx); gg.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  // fine wind ripples and grain in the sand, as a normal tweak in the shader (no textures to load)
  groundMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;
      float gH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gN(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f); return mix(mix(gH(i), gH(i+vec2(1,0)), u.x), mix(gH(i+vec2(0,1)), gH(i+vec2(1,1)), u.x), u.y); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float sandy = smoothstep(14.0, 4.0, vW.y) * step(-0.3, vW.y);
        vec2 q = vW.xz; float r = q.x * 1.9 + q.y * 0.35 + gN(q * 0.12) * 6.0;
        float rip = cos(r) * 0.5 + 0.5; float dist = length(vW - cameraPosition);
        float fade = smoothstep(160.0, 20.0, dist) * sandy;
        vec3 bump = vec3(-sin(r) * 0.3, 0.0, -sin(r) * 0.06) + vec3(gN(q * 9.0) - 0.5, 0.0, gN(q * 9.0 + 7.0) - 0.5) * 0.25;
        normal = normalize(normal + (viewMatrix * vec4(bump, 0.0)).xyz * fade);
        diffuseColor.rgb *= 1.0 - (1.0 - rip) * 0.09 * fade;
        diffuseColor.rgb *= 0.94 + 0.12 * gN(q * 0.05); }`);
  };
  const groundMesh = new THREE.Mesh(gg, groundMat); groundMesh.receiveShadow = true; scene.add(groundMesh);

  // ---- water: one plane; depth and ocean exposure come from a baked half-float map of the ground
  const MW = 256, MH = 256, map = new Uint16Array(MW * MH * 4);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const x = lerp(X0, X1, i / (MW - 1)), z = lerp(Z0, Z1, j / (MH - 1)), o = (j * MW + i) * 4;
    map[o] = THREE.DataUtils.toHalfFloat(ground(x, z)); map[o + 1] = THREE.DataUtils.toHalfFloat(oceanness(x, z));
    map[o + 2] = THREE.DataUtils.toHalfFloat(x - spitCx(z)); map[o + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const depthTex = new THREE.DataTexture(map, MW, MH, THREE.RGBAFormat, THREE.HalfFloatType); depthTex.magFilter = depthTex.minFilter = THREE.LinearFilter; depthTex.needsUpdate = true;
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uMap: { value: null }, uBox: { value: new THREE.Vector4(X0, Z0, X1 - X0, Z1 - Z0) }, uSun: { value: sunDir }, uTime: { value: 0 }, uStorm: { value: 0 }, uLevel: { value: 0 } }]),
    vertexShader: `varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n'),
    fragmentShader: `uniform sampler2D uMap; uniform vec4 uBox; uniform vec3 uSun; uniform float uTime, uStorm, uLevel; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      float wH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wN(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f); return mix(mix(wH(i), wH(i+vec2(1,0)), u.x), mix(wH(i+vec2(0,1)), wH(i+vec2(1,1)), u.x), u.y); }
      void main(){
        vec4 m = texture2D(uMap, (vW.xz - uBox.xy) / uBox.zw);
        float depth = vW.y - m.r, ocean = m.g, d = m.b;
        if (depth < -0.02) discard;
        float t = uTime, amp = mix(0.35, 1.0, ocean) * (1.0 + uStorm * 1.4);
        // small waves: a few moving noise layers for the normal
        vec2 p = vW.xz; float e = 0.6;
        float n0 = wN(p * 0.09 + vec2(t * 0.11, t * 0.05)) + 0.5 * wN(p * 0.31 - vec2(t * 0.17, -t * 0.08)) + 0.25 * wN(p * 1.1 + vec2(t * 0.3, t * 0.21));
        float nx = wN((p + vec2(e, 0.0)) * 0.09 + vec2(t * 0.11, t * 0.05)) + 0.5 * wN((p + vec2(e, 0.0)) * 0.31 - vec2(t * 0.17, -t * 0.08)) + 0.25 * wN((p + vec2(e, 0.0)) * 1.1 + vec2(t * 0.3, t * 0.21));
        float nz = wN((p + vec2(0.0, e)) * 0.09 + vec2(t * 0.11, t * 0.05)) + 0.5 * wN((p + vec2(0.0, e)) * 0.31 - vec2(t * 0.17, -t * 0.08)) + 0.25 * wN((p + vec2(0.0, e)) * 1.1 + vec2(t * 0.3, t * 0.21));
        // swell lines rolling in to the surf beach (x is toward the sea)
        float sw = d * 0.16 + t * 1.25;         vec3 N = normalize(vec3(-(nx - n0) * 0.9 * amp - cos(sw) * 0.18 * ocean * smoothstep(400.0, 60.0, d), 1.0, -(nz - n0) * 0.9 * amp));
        vec3 V = normalize(cameraPosition - vW);
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 deep = mix(vec3(0.05, 0.27, 0.36), vec3(0.16, 0.3, 0.34), uStorm), mid = mix(vec3(0.12, 0.52, 0.56), vec3(0.32, 0.42, 0.4), uStorm), shal = vec3(0.55, 0.8, 0.74);
        vec3 c = mix(shal, mid, smoothstep(0.2, 2.2, depth)); c = mix(c, deep, smoothstep(2.5, 11.0, depth));
        c = mix(c, vec3(0.83, 0.77, 0.64), smoothstep(0.35, 0.0, depth) * 0.6);           // sand seen through the thin edge
        vec3 skyC = mix(vec3(0.86, 0.9, 0.93), vec3(0.55, 0.68, 0.82), clamp(reflect(-V, N).y * 2.0, 0.0, 1.0));
        c = mix(c, skyC, fres * 0.85);
        vec3 H = normalize(uSun + V); c += vec3(1.0, 0.95, 0.85) * pow(max(dot(N, H), 0.0), 260.0) * 2.2 * (1.0 - uStorm * 0.7);
        // foam: breaking lines over the bar, the swash at the water's edge, and storm whitecaps
        float brk = smoothstep(0.6, 0.97, sin(sw + wN(p * 0.05) * 2.5)) * smoothstep(0.35, 0.7, wN(p * vec2(0.012, 0.03) + vec2(0.0, t * 0.02))) * smoothstep(3.2 + uStorm * 3.0, 0.9, depth) * smoothstep(0.2, 0.8, depth + 0.3) * ocean;
        float swash = smoothstep(0.32 + 0.25 * ocean + uStorm * 0.4, 0.0, depth) * (0.55 + 0.45 * wN(p * 0.7 + t * 0.4));
        float caps = smoothstep(0.78, 0.95, wN(p * 0.06 + t * 0.07) * wN(p * 0.4 - t * 0.2) * 1.6) * uStorm * ocean;
        float foam = clamp(max(max(brk * (0.6 + 0.6 * wN(p * 0.8 + t)), swash), caps), 0.0, 1.0);
        c = mix(c, vec3(0.97, 0.98, 0.97), foam * 0.9);
        float a = mix(smoothstep(0.0, 0.35, depth) * 0.86 + 0.14, 1.0, foam);
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * smoothstep(-0.02, 0.05, depth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  waterMat.uniforms.uMap.value = depthTex;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 9000, Z1 - Z0 + 9000, 1, 1).rotateX(-Math.PI / 2), waterMat);
  water.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2); water.renderOrder = 2; scene.add(water);
  // beyond the baked box: plain open sea
  waterMat.uniforms.uMap.value.wrapS = waterMat.uniforms.uMap.value.wrapT = THREE.ClampToEdgeWrapping;

  // distant islands on the north-east horizon (illustrative shapes)
  const isl = new THREE.MeshStandardMaterial({ color: '#8ea1a8', roughness: 1, fog: true });
  for (const [x, z, s, h] of [[3600, -3900, 520, 110], [4300, -3500, 260, 70], [3100, -4300, 180, 40]]) {
    const g = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2); const m = new THREE.Mesh(g, isl); m.scale.set(s, h, s * 0.6); m.position.set(x, -2, z); scene.add(m);
  }

  // ---- dune plants: pīngao (golden-orange, curling) and spinifex (silver-green, straighter); backdune scrub
  function clumpGeometry(blades, len, curl, root, tipC, seed) {
    const r = rng(seed), P = [], Cc = [], I = []; let v = 0;
    const cR = new THREE.Color(root), cT = new THREE.Color(tipC), cc = new THREE.Color();
    for (let b = 0; b < blades; b++) {
      const ang = r() * Math.PI * 2, lean = 0.2 + r() * 0.8, L = len * (0.45 + r() * 0.7), w = 0.03 + r() * 0.03, segs = 3;
      const dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs, bend = lean * t * t * (1 + curl), x = dx * bend * L * 0.8, z = dz * bend * L * 0.8, y = L * t * (1 - 0.35 * lean * t), ww = w * (1 - t * 0.92);
        P.push(x - px * ww, y, z - pz * ww, x + px * ww, y, z + pz * ww);
        cc.copy(cR).lerp(cT, Math.pow(t, 0.8)); const sh = 0.85 + r() * 0.15; Cc.push(cc.r * sh, cc.g * sh, cc.b * sh, cc.r * sh, cc.g * sh, cc.b * sh);
        if (s < segs) I.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 2;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); g.computeVertexNormals();
    { const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) { const v = new THREE.Vector3(nn.getX(i) * 0.3, Math.abs(nn.getY(i)) * 0.3 + 0.8, nn.getZ(i) * 0.3).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } }
    return g;
  }
  const swayMat = (opts2) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, ...opts2 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = U.uTime; s.uniforms.uWind = U.uWind; s.uniforms.uStorm = U.uStorm;
      s.vertexShader = 'uniform float uTime, uWind, uStorm;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]); float k = position.y * position.y;
          float g = sin(uTime * (1.7 + uStorm) + ip.x * 0.35 + ip.z * 0.2) * 0.5 + 0.5; float w = (0.05 + 0.1 * uWind + 0.12 * uStorm) * k * (0.6 + 0.8 * g);
          transformed.x -= w; transformed.z += w * 0.25; }`);
    };
    // normals of thin blades: light them mostly from above so both faces read the same
    return m;
  };
  const r = rng(7);
  const place = (n, test, minY = 1.0) => {
    const out = []; let guard = 0;
    while (out.length < n && guard++ < n * 40) {
      const near = r() < 0.55, z = near ? lerp(-40, 110, r()) : lerp(TIP_Z + 40, 520, r()), d = lerp(-60, 40, r()), x = spitCx(z) + d, y = ground(x, z);
      if (y < minY) continue; if (!test(d, y, x, z)) continue; out.push([x, y, z]);
    }
    return out;
  };
  const dens = (x, z) => fbm(x * 0.03 + 11, z * 0.03, 3);
  const nG = phone ? 1500 : 3600;
  const pingaoPts = place(Math.round(nG * 0.45), (d, y, x, z) => d > -4 && d < 30 && y > 2.6 && dens(x, z) > 0.42 && r() < sstep(0.42, 0.62, dens(x, z)) + 0.15);
  const spinPts = place(Math.round(nG * 0.55), (d, y, x, z) => d > -14 && d < 33 && y > 2.2 && dens(x + 50, z) > 0.38);
  const plant = (pts, geom, mat, scaleMin, scaleMax, seed) => {
    const rr = rng(seed), im = new THREE.InstancedMesh(geom, mat, pts.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    pts.forEach(([x, y, z], i) => { Q.setFromAxisAngle(Y, rr() * Math.PI * 2); const s = lerp(scaleMin, scaleMax, rr()); S.set(s, s * lerp(0.8, 1.2, rr()), s); M.compose(new THREE.Vector3(x, y - 0.04, z), Q, S); im.setMatrixAt(i, M); });
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im;
  };
  const pingao = plant(pingaoPts, clumpGeometry(26, 0.85, 1.1, '#8a5a1c', '#eab65a', 3), swayMat(), 0.8, 1.7, 21);
  const spin = plant(spinPts, clumpGeometry(18, 0.5, 0.8, '#8f977c', '#eef0e2', 5), swayMat({ roughness: 0.7 }), 0.8, 1.5, 22);
  // backdune scrub mounds
  const scrubPts = place(phone ? 260 : 700, (d, y, x, z) => d < -12 && d > -48 && dens(x, z + 40) > 0.5, 1.2);
  const sg = new THREE.IcosahedronGeometry(1, 2); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 0.75 + 0.5 * h2(Math.round(x * 3), Math.round(y * 3 + z * 7)); p.setXYZ(i, x * n, Math.max(y, -0.2) * n * 0.7, z * n); } sg.computeVertexNormals(); }
  const scrub = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: '#8f9a68', roughness: 0.95 }), scrubPts.length);
  { const M = new THREE.Matrix4(), rr = rng(9), C2 = new THREE.Color(); scrubPts.forEach(([x, y, z], i) => { const s = lerp(0.8, 2.4, rr()); M.makeScale(s * lerp(0.8, 1.4, rr()), s * 0.8, s); M.setPosition(x, y - 0.25, z); scrub.setMatrixAt(i, M); scrub.setColorAt(i, C2.set(rr() > 0.5 ? '#8f9a68' : '#a2a874').multiplyScalar(lerp(0.85, 1.1, rr()))); }); }
  scrub.castShadow = scrub.receiveShadow = true; scene.add(scrub);

  // ---- the roped-off nesting area on the upper beach near the tip (illustrative place) with tara iti
  const NEST = (() => { const z = TIP_Z + 120, d = 47; return { x: spitCx(z) + d, z, y: ground(spitCx(z) + d, z) }; })();
  const fence = new THREE.Group(); scene.add(fence);
  const postG = new THREE.CylinderGeometry(0.035, 0.045, 1.1, 6).translate(0, 0.55, 0), postM = new THREE.MeshStandardMaterial({ color: '#8a7357', roughness: 0.9 });
  const ring = []; const RX = 15, RZ = 24;
  for (let a = 0; a < 26; a++) { const t = a / 26 * Math.PI * 2, x = NEST.x + Math.cos(t) * RX, z = NEST.z + Math.sin(t) * RZ; ring.push(new THREE.Vector3(x, ground(x, z), z)); }
  const posts = new THREE.InstancedMesh(postG, postM, ring.length); ring.forEach((p, i) => posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y - 0.1, p.z))); posts.castShadow = true; fence.add(posts);
  const ropeP = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; for (const hgt of [0.55, 0.95]) ropeP.push(p.x, p.y + hgt - 0.1, p.z, q.x, q.y + hgt - 0.1, q.z); });
  fence.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ropeP, 3)), new THREE.LineBasicMaterial({ color: '#e8e2d6' })));
  for (const i of [3, 16]) { const p = ring[i]; const sgn = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.03), [postM, postM, postM, postM, new THREE.MeshStandardMaterial({ color: '#f4efe2' }), new THREE.MeshStandardMaterial({ color: '#f4efe2' })]); sgn.position.set(p.x, p.y + 1.05, p.z); sgn.lookAt(p.x + 10, p.y + 1.05, p.z); sgn.castShadow = true; fence.add(sgn); }

  // shell fragments on the upper beach: the kind of open shelly sand terns and dotterels nest on
  { const n = phone ? 500 : 1400, rr = rng(55), g = new THREE.IcosahedronGeometry(0.02, 0), im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, emissive: '#6d665c' }), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), cc = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = rr() * Math.PI * 2, rad = Math.sqrt(rr()) * 22, x = NEST.x + Math.cos(a) * rad * 0.8, z = NEST.z + Math.sin(a) * rad * 1.3, s = lerp(0.4, 1.6, rr());
      Q.setFromEuler(E.set(rr() * 3, rr() * 3, rr() * 3)); M.compose(new THREE.Vector3(x, ground(x, z) + 0.004, z), Q, new THREE.Vector3(s, s * 0.35, s * 1.3)); im.setMatrixAt(i, M); im.setColorAt(i, cc.set(['#f3efe6', '#d9d2c4', '#b9b0a2', '#efe3d0'][i % 4])); }
    im.receiveShadow = true; scene.add(im); }
  // a tara iti: a small, slim white tern, pale grey wings folded past the tail, black cap that stops short of the bill
  // (a white forehead), orange-yellow bill and legs. About 25 cm long.
  const TM = {
    white: new THREE.MeshStandardMaterial({ color: '#fbfbf8', roughness: 0.7 }), grey: new THREE.MeshStandardMaterial({ color: '#cdd5d9', roughness: 0.65, side: THREE.DoubleSide }),
    black: new THREE.MeshStandardMaterial({ color: '#121212', roughness: 0.45 }), bill: new THREE.MeshStandardMaterial({ color: '#f2a91f', roughness: 0.35 }),
  };
  const bodyG = new THREE.LatheGeometry([[0.001, -0.105], [0.014, -0.08], [0.03, -0.035], [0.037, 0.0], [0.035, 0.04], [0.024, 0.075], [0.001, 0.09]].map(([r, y]) => new THREE.Vector2(r, y)), 20).rotateX(-Math.PI / 2);
  const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.quadraticCurveTo(0.03, 0.01, 0.028, 0.07); wingShape.quadraticCurveTo(0.02, 0.15, 0.004, 0.2); wingShape.quadraticCurveTo(-0.004, 0.1, 0, 0);
  const wingG = new THREE.ShapeGeometry(wingShape, 8).rotateX(Math.PI / 2);
  const tailG = new THREE.ConeGeometry(0.006, 0.07, 5).rotateX(Math.PI / 2).translate(0, 0, 0.035);
  function tern() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(bodyG, TM.white); body.scale.set(1, 0.9, 1); body.position.set(0, 0.07, 0); g.add(body);
    const head = new THREE.Group(); head.position.set(0, 0.098, -0.085); g.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), TM.white); skull.scale.set(0.9, 0.95, 1.15); head.add(skull);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0232, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), TM.black); cap.scale.set(1.02, 1.0, 1.22); cap.rotation.x = 0.3; cap.position.set(0, -0.003, 0.005); head.add(cap);
    for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), TM.black); eye.position.set(sx * 0.0185, 0.001, -0.012); head.add(eye); }
    const bill = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.038, 10).rotateX(-Math.PI / 2), TM.bill); bill.position.set(0, -0.004, -0.042); bill.rotation.x = 0.12; head.add(bill);
    const wings = [];
    for (const sx of [-1, 1]) {
      const flap = new THREE.Group(); flap.position.set(sx * 0.03, 0.088, -0.035); g.add(flap);
      const arm = new THREE.Group(); flap.add(arm);
      const w = new THREE.Mesh(wingG, TM.grey); w.scale.set(sx, 1, 1); arm.add(w);
      arm.rotation.y = sx * -0.05; flap.rotation.z = sx * -0.35;
      wings.push({ flap, arm, sx });
    }
    for (const sx of [-1, 1]) { const t = new THREE.Mesh(tailG, TM.white); t.position.set(sx * 0.006, 0.075, 0.075); t.rotation.y = sx * 0.12; g.add(t); }
    for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.04, 5), TM.bill); leg.position.set(sx * 0.012, 0.02, 0.0); g.add(leg); const foot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.002, 0.02), TM.bill); foot.position.set(sx * 0.012, 0.001, -0.006); g.add(foot); }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.userData = { wings, head };
    return g;
  }
  const spread = (b) => b.userData.wings.forEach(({ arm, flap, sx }) => { arm.rotation.y = sx * 1.45; flap.rotation.z = 0; });
  const birds = [], rb = rng(31);
  for (let i = 0; i < 3; i++) { const b = tern(); const x = NEST.x + (rb() - 0.5) * 10, z = NEST.z + (rb() - 0.5) * 16; b.position.set(x, ground(x, z), z); b.rotation.y = rb() * Math.PI * 2; b.scale.setScalar(1.15); scene.add(b); birds.push(b); }
  // the close view's bird, nearer the camera spot
  const hero = tern(); { const x = NEST.x - 4, z = NEST.z + 6; hero.position.set(x, ground(x, z), z); hero.rotation.y = -1.98; hero.scale.setScalar(1.15); scene.add(hero); birds.push(hero); }
  const fliers = []; for (let i = 0; i < 2; i++) { const b = tern(); b.scale.setScalar(1.3); spread(b); scene.add(b); fliers.push(b); }

  // ---- blown sand: grains skipping inland over the foredune with the wind
  const NS = phone ? 900 : 2200, sp = new Float32Array(NS * 3), seeds = new Float32Array(NS);
  const rs = rng(77); for (let i = 0; i < NS; i++) seeds[i] = rs();
  const sandG = new THREE.BufferGeometry(); sandG.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const sand = new THREE.Points(sandG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: { value: renderer.getPixelRatio() } },
    vertexShader: 'uniform float uPx; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.05 * 900.0 / -mv.z, 0.6, 2.2) * uPx; }',
    fragmentShader: 'void main(){ vec2 c = gl_PointCoord - 0.5; if (dot(c, c) > 0.25) discard; gl_FragColor = vec4(0.95, 0.9, 0.8, 0.7); }' })); sand.frustumCulled = false; scene.add(sand);
  let sandOn = 1;
  function updateSand(t) {
    const w = U.uWind.value * (1 + U.uStorm.value), cz = camera.position.z;
    for (let i = 0; i < NS; i++) {
      const s = seeds[i], ph = (s * 37.1 + t * (0.05 + 0.08 * w)) % 1, z = cz - 70 + ((s * 9301.7) % 1) * 140;
      const d = lerp(55, -25, ph), x = spitCx(z) + d, hop = Math.abs(Math.sin((ph * 60 + s * 9) * Math.PI)) * 0.25 * (0.4 + w);
      sp[i * 3] = x; sp[i * 3 + 1] = ground(x, z) + 0.03 + hop * sandOn * (w > 0.05 ? 1 : 0); sp[i * 3 + 2] = z;
      if (w < 0.08 || !sandOn) sp[i * 3 + 1] = -50;
    }
    sandG.attributes.position.needsUpdate = true;
  }

  // ---- camera and views
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07; controls.maxPolarAngle = Math.PI * 0.485; controls.minDistance = 0.6; controls.maxDistance = 2600; controls.screenSpacePanning = false;
  const at = (d, z, up = 0) => { const x = spitCx(z) + d; return new THREE.Vector3(x, ground(x, z) + up, z); };
  const VIEWS = {
    spit: () => ({ pos: at(105, 250, 30), target: at(-12, -170, 2), fov: 44 }),
    dunes: () => ({ pos: at(30, 60, 2.2), target: at(-2, 20, 1.0), fov: 46 }),
    tara: () => ({ pos: new THREE.Vector3(hero.position.x - 0.72, hero.position.y + 0.3, hero.position.z + 0.8), target: new THREE.Vector3(hero.position.x, hero.position.y + 0.1, hero.position.z), fov: 34 }),
  };
  // portrait phones: wider lenses, the horizon kept in the upper third
  const PHONE = {
    spit: () => ({ pos: at(75, 300, 52), target: at(-12, -40, 0), fov: 58 }),
    dunes: () => ({ pos: at(30, 62, 2.4), target: at(-2, 22, 0.6), fov: 62 }),
    tara: () => ({ pos: new THREE.Vector3(hero.position.x - 0.62, hero.position.y + 0.38, hero.position.z + 0.7), target: new THREE.Vector3(hero.position.x, hero.position.y + 0.03, hero.position.z), fov: 44 }),
  };
  const portrait = () => (canvas.clientHeight || innerHeight) > (canvas.clientWidth || innerWidth) * 1.1;
  const phoneAdj = (v, name) => (portrait() ? PHONE[name]() : v);
  let tween = null, viewName = 'spit';
  function go(name, instant) {
    viewName = name; const v = phoneAdj(VIEWS[name](), name);
    if (instant) { camera.position.copy(v.pos); controls.target.copy(v.target); camera.fov = v.fov; camera.updateProjectionMatrix(); tween = null; return; }
    tween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), f0: camera.fov, v };
  }
  go(opts.view && VIEWS[opts.view] ? opts.view : 'spit', true);

  function resize() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  resize(); addEventListener('resize', resize);

  let storm = 0, stormGoal = opts.storm ? 1 : 0; if (opts.storm) storm = 1;
  const clock = new THREE.Clock(); let t = opts.time ?? 6;
  function frame(dt) {
    t += dt;
    storm += (stormGoal - storm) * Math.min(1, dt * 1.2);
    U.uTime.value = t; U.uStorm.value = storm; waterMat.uniforms.uTime.value = t; waterMat.uniforms.uStorm.value = storm;
    water.position.y = U.uLevel.value + storm * 0.85 + Math.sin(t * 0.05) * 0.05;
    hemi.intensity = 1.05 - storm * 0.3; sun.intensity = 2.6 * (1 - storm * 0.65); scene.fog.density = 0.00042 + storm * 0.0007; scene.fog.color.copy(HAZE).lerp(new THREE.Color('#c9d0d3'), storm);
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 2.2); const e = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - (-2 * tween.t + 2) ** 3 / 2;
      camera.position.lerpVectors(tween.p0, tween.v.pos, e); controls.target.lerpVectors(tween.t0, tween.v.target, e); camera.fov = lerp(tween.f0, tween.v.fov, e); camera.updateProjectionMatrix();
      if (tween.t >= 1) tween = null;
    }
    // keep the camera above the sand
    const gy = ground(camera.position.x, camera.position.z) + 0.25; if (camera.position.y < gy) camera.position.y = gy;
    // the shadow box follows what is being looked at
    const tg = controls.target; const span = clamp(camera.position.distanceTo(tg) * 0.9, 6, 140);
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = span * 0.0012;
    sun.target.position.copy(tg); sun.position.copy(tg).addScaledVector(sunDir, 200);
    // birds: heads turn, the odd wing stretch; two fly over the spit
    birds.forEach((b, i) => { b.userData.head.rotation.y = Math.sin(t * 0.7 + i * 2) * 0.5; });
    fliers.forEach((b, i) => { const a = t * 0.22 + i * Math.PI, R = 26 + i * 9; b.position.set(NEST.x - 8 + Math.cos(a) * R, NEST.y + 9 + i * 3 + Math.sin(t * 0.9 + i) * 1.5, NEST.z + Math.sin(a) * R * 1.4); b.rotation.set(0, Math.atan2(Math.sin(a) * R, -Math.cos(a) * R * 1.4), 0);
      const f = Math.sin(t * 9 + i) * 0.6; b.userData.wings.forEach(({ flap, sx }) => { flap.rotation.z = sx * f; }); });
    updateSand(t);
    controls.update();
    renderer.render(scene, camera);
  }
  let running = false, raf = 0;
  function loop() { raf = requestAnimationFrame(loop); frame(Math.min(clock.getDelta(), 0.05)); }
  return {
    renderer, scene, camera, controls,
    go, get view() { return viewName; },
    setStorm(on) { stormGoal = on ? 1 : 0; if (!running) { storm = stormGoal; frame(0); } },
    setWind(v) { U.uWind.value = v; if (!running) frame(0); },
    setSand(on) { sandOn = on ? 1 : 0; },
    start() { if (running) return; running = true; clock.getDelta(); loop(); },
    stop() { running = false; cancelAnimationFrame(raf); },
    renderOnce(dt = 0) { frame(dt); },
    settle() { if (tween) { const v = tween.v; camera.position.copy(v.pos); controls.target.copy(v.target); camera.fov = v.fov; camera.updateProjectionMatrix(); tween = null; } frame(0); },
    stats() { const i = renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures }; },
  };
}

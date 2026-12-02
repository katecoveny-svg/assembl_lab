// assembl lab home · the LiDAR flight. Real Tāmaki Makaurau from LINZ open 1 m LiDAR (surface heights) under LINZ aerial
// photos, baked into /landing/ by tools/lidar-landing. Scrolling flies the camera from the Waitematā down to one tree in
// Auckland Domain; the lab's tools appear where they belong.
//
// One requestAnimationFrame loop (tools/scroll-kit/patterns/engine.md): Lenis first, then the stage reads its own progress
// and writes styles and the camera. It draws only while the stage is on screen and only when something moved.
// WebGL 2 through three.js r170. If WebGL or the data fail, the designed still stays in place and the copy still works.
import * as THREE from 'three';

const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const range = (v, a, b) => clamp((v - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const ease = (t) => 1 - (1 - t) ** 3;

const stage = $('#flight');
const pin = $('.fl__pin', stage);
const canvas = $('.fl__canvas', stage);
const still = $('.fl__still', stage);
const svg = $('.fl__lines', stage);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth < 760;

// ── scroll engine ─────────────────────────────────────────────────────────────────────────────────────────────────
const subs = new Set();
let lenis = null;
function startScroll() {
  if (!reduced && window.Lenis) lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
  const loop = (t) => { lenis?.raf(t); subs.forEach((f) => f(t)); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'); const el = id.length > 1 && document.querySelector(id);
    if (!el || !lenis) return; e.preventDefault(); lenis.scrollTo(el, { duration: 1.4 }); history.replaceState(null, '', id);
  }));
}
const pinProgress = (el) => { const r = el.getBoundingClientRect(), vh = innerHeight; return { p: clamp(-r.top / Math.max(1, r.height - vh)), r, vh }; };

// ── the beats ─────────────────────────────────────────────────────────────────────────────────────────────────────
// Each beat: where the camera looks (scene metres: x east, z south, y up, from NZTM 1758000 E, 5920100 N), how far,
// from which bearing (az: degrees, 0 = camera south of the target looking north), how high (el), and the frame the
// picture sits in (inset from top, right, bottom, left: v = viewport height, w = viewport width).
const E0 = 1758000, N0 = 5920100;
const BEATS = [
  { id: 'open', look: [-150, 30, 250], dist: 4300, az: 192, el: 36, frame: ['10v', '3w', '8v', '37w'], mframe: ['64', '0', '40v', '0'] },
  { id: 'harbour', look: [-60, 0, -1260], dist: 1150, az: 168, el: 19, frame: ['14v', '36w', '10v', '3w'], mframe: ['64', '0', '44v', '0'] },
  { id: 'ferry', look: [-470, 20, -1010], dist: 820, az: 150, el: 33, frame: ['5v', '3w', '5v', '47w'], mframe: ['64', '0', '42v', '0'] },
  { id: 'city', look: [-890, 150, -388], dist: 1750, az: 218, el: 17, frame: ['18v', '40w', '7v', '6w'], mframe: ['64', '0', '42v', '0'] },
  { id: 'bush', look: [150, 35, 420], dist: 950, az: 196, el: 23, frame: ['8v', '6w', '14v', '42w'], mframe: ['64', '0', '42v', '0'] },
  { id: 'section', look: [1035, 66, 790], dist: 640, az: 226, el: 50, frame: ['12v', '38w', '9v', '3w'], mframe: ['64', '0', '44v', '0'] },
  { id: 'backyard', look: [1075, 49, 589], dist: 430, az: 200, el: 58, frame: ['9v', '3w', '12v', '40w'], mframe: ['64', '0', '42v', '0'] },
  { id: 'museum', look: [478, 92, 1010], dist: 430, az: 150, el: 40, frame: ['10v', '41w', '10v', '4w'], mframe: ['64', '0', '44v', '0'] },
  { id: 'tree', look: [401.5, 80, 1087.5], dist: 190, az: 214, el: 30, frame: ['0v', '0w', '0v', '36w'], mframe: ['0', '0', '46v', '0'] },
];
const LAST = BEATS.length - 1;
const SPAN = LAST + 0.9; // the final 0.9 descends to the crown
// progress u (0..SPAN) → beat index and travel t; each beat holds for its first 42% and travels for the rest
function beatAt(u) {
  if (u >= LAST) return { i: LAST, j: LAST, t: 0, hold: 1, tail: clamp((u - LAST) / (SPAN - LAST)) };
  const i = Math.floor(u), f = u - i;
  const t = reduced ? (f < 0.7 ? 0 : 1) : smooth(range(f, 0.42, 1));
  return { i, j: i + 1, t, hold: 1 - range(f, 0.34, 0.5), tail: 0 };
}

// ── text: words that unmask ──────────────────────────────────────────────────────────────────────────────────────
for (const el of stage.querySelectorAll('[data-words]')) {
  const parts = el.innerHTML.split(/(<[^>]+>|\s+)/).filter((s) => s !== '');
  let out = '', depth = 0;
  for (const p of parts) {
    if (p.startsWith('<')) { out += p; continue; }
    if (/^\s+$/.test(p)) { out += ' '; continue; }
    out += `<span class="w"><span>${p}</span></span>`;
  }
  el.innerHTML = out;
}
const words = (el) => [...el.querySelectorAll('.w > span')];

// ── renderer ──────────────────────────────────────────────────────────────────────────────────────────────────────
let renderer, scene, camera, sun, sky, water, terrain = {}, meta, dirty = true, ready = false, onScreen = true;
const U = { rose: new THREE.Color('#D9BACB'), haze: new THREE.Color('#dde5ea') };
const shared = { uTime: { value: 0 }, uTree: { value: new THREE.Vector4(0, 0, 13, 0) }, uRose: { value: U.rose.clone() }, uHaze: { value: U.haze.clone() }, uBox: { value: new THREE.Vector4(-1700, -1700, 1700, 1700) } };

function frameRect(beat, W, H) {
  const f = phone() ? beat.mframe : beat.frame;
  const px = (s) => (s.endsWith('v') ? (parseFloat(s) * H) / 100 : s.endsWith('w') ? (parseFloat(s) * W) / 100 : parseFloat(s));
  return f.map(px);
}

async function gunzip(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const ds = r.body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(ds).arrayBuffer());
}
async function loadGrid(name) {
  const g = meta.grids[name];
  const [hb, ob] = await Promise.all([gunzip(`/landing/${name}-h.bin`), gunzip(`/landing/${name}-o.bin`)]);
  const d = new Int16Array(hb.buffer, hb.byteOffset, g.w * g.h), h = new Float32Array(g.w * g.h);
  for (let j = 0; j < g.h; j++) { let v = 0; for (let i = 0; i < g.w; i++) { v += d[j * g.w + i]; h[j * g.w + i] = v / 10 - 5; } }
  return { ...g, name, hgt: h, obj: ob };
}
const texLoader = new THREE.TextureLoader();
const loadTex = (file) => new Promise((ok, no) => texLoader.load(`/landing/${file}`, (t) => {
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; ok(t);
}, undefined, no));

function terrainMaterial(tex, clip) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.93, metalness: 0 });
  m.userData.clip = { value: clip || new THREE.Vector4(0, 0, 0, 0) }; m.userData.clip2 = { value: new THREE.Vector4(0, 0, 0, 0) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uClip: m.userData.clip, uClip2: m.userData.clip2 });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aObj;\nvarying float vObj;\nvarying vec3 vW;\nvarying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvObj = aObj;\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vObj; varying vec3 vW; varying vec3 vWN; uniform vec4 uClip; uniform vec4 uClip2; uniform vec4 uTree; uniform vec3 uRose; uniform vec3 uHaze; uniform vec4 uBox;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (uClip.z > uClip.x && vW.x > uClip.x && vW.x < uClip.z && vW.z > uClip.y && vW.z < uClip.w) discard;
      if (uClip2.z > uClip2.x && vW.x > uClip2.x && vW.x < uClip2.z && vW.z > uClip2.y && vW.z < uClip2.w) discard;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float hObj = vObj < 1.5 ? 0.0 : (vObj - 2.0) / 4.0;
      vec3 c0 = diffuseColor.rgb;
      float green = smoothstep(0.0, 0.035, c0.g - max(c0.r, c0.b) * 0.9);
      float isTree = smoothstep(1.5, 4.0, hObj) * green;
      vec3 ramp = mix(vec3(0.035, 0.075, 0.03), vec3(0.11, 0.17, 0.05), smoothstep(3.0, 28.0, hObj));
      diffuseColor.rgb = mix(c0, mix(c0, ramp, 0.45) * 1.05, isTree * 0.55);
      // walls: an aerial photo only sees roofs, so a steep face gets a quiet facade tone with floor lines, not a smear
      float steep = 1.0 - smoothstep(0.32, 0.72, vWN.y);
      float built = smoothstep(2.5, 5.0, hObj) * (1.0 - green);
      float lum = dot(c0, vec3(0.299, 0.587, 0.114));
      vec3 facade = mix(vec3(lum) * 0.9 + vec3(0.05, 0.045, 0.04), vec3(0.42, 0.41, 0.39), 0.55);
      float floors = smoothstep(0.08, 0.16, abs(fract(vW.y / 3.6) - 0.5)) ;
      facade *= mix(0.72, 1.0, floors);
      diffuseColor.rgb = mix(diffuseColor.rgb, facade, steep * built * 0.85);
      diffuseColor.rgb *= mix(1.0, 0.9, steep * (1.0 - built) * isTree);
      float dT = length(vW.xz - uTree.xy);
      float sel = (1.0 - smoothstep(uTree.z * 0.75, uTree.z, dT)) * smoothstep(1.5, 3.0, hObj) * uTree.w;
      float lumT = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = mix(diffuseColor.rgb, uRose * (0.35 + lumT * 2.6), sel * 0.7);`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
      vec2 e2 = min(vW.xz - uBox.xy, uBox.zw - vW.xz);
      float edge = 1.0 - smoothstep(0.0, 420.0, min(e2.x, e2.y));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, edge * 0.92);`);
  };
  return m;
}

function buildTerrain(g, tex, stride, clip) {
  const w = Math.floor((g.w - 1) / stride) + 1, h = Math.floor((g.h - 1) / stride) + 1;
  const pos = new Float32Array(w * h * 3), uv = new Float32Array(w * h * 2), ob = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const gi = Math.min(g.w - 1, i * stride), gj = Math.min(g.h - 1, j * stride), k = j * w + i, src = gj * g.w + gi;
    pos[k * 3] = g.west + (gi + 0.5) * g.cell - E0; pos[k * 3 + 1] = g.hgt[src]; pos[k * 3 + 2] = N0 - (g.north - (gj + 0.5) * g.cell);
    uv[k * 2] = (gi + 0.5) / g.w; uv[k * 2 + 1] = 1 - (gj + 0.5) / g.h; ob[k] = g.obj[src];
  }
  const idx = new Uint32Array((w - 1) * (h - 1) * 6);
  let n = 0;
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aObj', new THREE.BufferAttribute(ob, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals(); geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, terrainMaterial(tex, clip));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
const rectOf = (g) => new THREE.Vector4(g.west - E0 + g.cell, N0 - g.north + g.cell, g.east - E0 - g.cell, N0 - g.south - g.cell);

function buildWater() {
  const geo = new THREE.PlaneGeometry(60000, 60000, 1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...shared, uSun: { value: new THREE.Vector3() }, uDeep: { value: new THREE.Color('#123c44') }, uSky: { value: new THREE.Color('#a9c6e0') } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uSun; uniform vec3 uDeep; uniform vec3 uSky; uniform vec3 uHaze; uniform vec4 uBox; varying vec3 vW;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), u.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), u.x), u.y); }
      float hgt(vec2 p){ float t = uTime;
        return vn(p * 0.045 + vec2(t * 0.05, t * 0.03)) * 0.6 + vn(p * 0.11 - vec2(t * 0.08, -t * 0.05)) * 0.3 + vn(p * 0.31 + vec2(t * 0.16, t * 0.1)) * 0.12; }
      void main(){
        vec2 p = vW.xz; float dist = length(cameraPosition - vW);
        float k = clamp(260.0 / dist, 0.0, 1.0);
        float e = 0.6; vec2 g = vec2(hgt(p + vec2(e, 0.0)) - hgt(p - vec2(e, 0.0)), hgt(p + vec2(0.0, e)) - hgt(p - vec2(0.0, e))) / (2.0 * e);
        g *= 1.6 * k;
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(cameraPosition - vW);
        float fr = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 R = reflect(-V, N);
        vec3 skyc = mix(uHaze, uSky, clamp(R.y * 2.0, 0.0, 1.0));
        float spec = pow(max(dot(R, normalize(uSun)), 0.0), 380.0) * 5.0 + pow(max(dot(R, normalize(uSun)), 0.0), 40.0) * 0.12;
        vec3 col = mix(uDeep, skyc, fr) + vec3(1.0, 0.97, 0.9) * spec;
        float a = clamp(mix(0.42, 0.96, fr) + spec, 0.0, 1.0);
        float haze = 1.0 - exp(-dist * 0.00018);
        // the harbour runs on past the square to the north, east and west; south of the square's top half is land
        float south = smoothstep(-900.0, -400.0, vW.z) * (1.0 - step(abs(vW.x), uBox.z) * step(vW.z, uBox.w));
        haze = max(haze, south);
        // outside the baked square there is no sea floor under the surface: the water is opaque there
        float inside = step(abs(vW.x), uBox.z) * step(abs(vW.z), uBox.w);
        col = mix(mix(uDeep * 1.15, col, 0.55 + 0.45 * inside), col, inside); a = mix(1.0, a, inside);
        col = mix(col, uHaze, haze); a = mix(a, 1.0, haze);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.position.y = (meta?.sea ?? -1.14) + 0.35; m.renderOrder = 2;
  return m;
}

async function start() {
  meta = await (await fetch('/landing/meta.json')).json();
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  } catch (e) { throw new Error('WebGL unavailable'); }
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL 2 unavailable');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(U.haze.getHex(), 0.00016);
  camera = new THREE.PerspectiveCamera(30, 1, 1, 60000);

  // sun from the north-north-west, as in the photos (taken around midday in summer); soft sky fill from above
  const sunDir = new THREE.Vector3(-0.32, 0.78, -0.54).normalize();
  sun = new THREE.DirectionalLight(0xfff4e6, 2.1); sun.castShadow = true;
  sun.shadow.mapSize.set(phone() ? 1024 : 2048, phone() ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xdfe9f3, 0x6b6a58, 1.05));
  // the sky: a clear Auckland day, deep blue overhead, pale and warm at the horizon, a soft glow round the sun
  sky = new THREE.Mesh(new THREE.SphereGeometry(40000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir }, uZen: { value: new THREE.Color('#5f8fc4') }, uMid: { value: new THREE.Color('#a9c6e0') }, uHor: { value: U.haze.clone() } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uSun, uZen, uMid, uHor; varying vec3 vD;
      void main(){ float y = max(vD.y, 0.0); vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.1, y)); c = mix(c, uZen, smoothstep(0.08, 0.6, y));
        float g = max(dot(normalize(vD), normalize(uSun)), 0.0); c += vec3(1.0, 0.93, 0.8) * (pow(g, 10.0) * 0.18 + pow(g, 600.0) * 1.5);
        if (vD.y < 0.0) c = uHor;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  sky.frustumCulled = false; sky.renderOrder = -1;
  scene.add(sky);
  sun.userData.dir = sunDir;

  const g0 = await loadGrid('ov');
  const t0 = await loadTex('ov-1k.webp');
  terrain.ov = buildTerrain(g0, t0, phone() ? 2 : 1);
  scene.add(terrain.ov);
  water = buildWater(); water.material.uniforms.uSun.value.copy(sunDir); scene.add(water);
  resize(); ready = true; dirty = true;
  // the rest streams in behind the first picture: sharper photo, then the Domain and Parnell at 2 m, then the tree at 1 m
  (async () => {
    const t2 = await loadTex('ov-2k.webp'); terrain.ov.material.map = t2; terrain.ov.material.needsUpdate = true; t0.dispose(); dirty = true;
    const [gd, td] = await Promise.all([loadGrid('dt'), loadTex('dt.webp')]);
    terrain.dt = buildTerrain(gd, td, phone() ? 2 : 1); scene.add(terrain.dt); terrain.ov.material.userData.clip.value.copy(rectOf(gd)); dirty = true;
    const [gc, tc] = await Promise.all([loadGrid('ct'), loadTex('ct.webp')]);
    terrain.ct = buildTerrain(gc, tc, phone() ? 2 : 1); scene.add(terrain.ct); terrain.ov.material.userData.clip2.value.copy(rectOf(gc)); dirty = true;
    const [gt, tt] = await Promise.all([loadGrid('tr'), loadTex('tr.webp')]);
    terrain.tr = buildTerrain(gt, tt, 1); scene.add(terrain.tr); terrain.dt.material.userData.clip.value.copy(rectOf(gt)); dirty = true;
    stage.dataset.detail = 'loaded';
  })().catch((e) => console.warn('detail tiles', e));
}

function resize() {
  if (!renderer) return;
  const dpr = Math.min(window.devicePixelRatio || 1, phone() ? 1 : 1.5);
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); dirty = true;
}

// ── per frame ─────────────────────────────────────────────────────────────────────────────────────────────────────
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
let slow = false, slowN = 0, lastT = 0;
let lastKey = '', curFrame = [0, 0, 0, 0], curBeat = -1;
const callouts = [...stage.querySelectorAll('.co')];
const rail = [...stage.querySelectorAll('.fl__rail li')];
const readout = $('.fl__readout', stage);
const title = $('.fl__title', stage);
const titleWords = words(title);
const tail = $('.fl__tail', stage);
const tailWords = tail ? words(tail) : [];
const lat = (x, z) => { const a = meta.places.tree, b = meta.places.city; return a.lat + ((N0 - z - a.n) * (b.lat - a.lat)) / (b.n - a.n); };
const lon = (x, z) => { const a = meta.places.tree, b = meta.places.city; return a.lon + ((E0 + x - a.e) * (b.lon - a.lon)) / (b.e - a.e); };

function camState(u) {
  const { i, j, t, tail: tl } = beatAt(u), A = BEATS[i], B = BEATS[j];
  const look = A.look.map((v, k) => lerp(v, B.look[k], t));
  // travel lifts the camera a little between distant beats, then settles
  const span = Math.hypot(A.look[0] - B.look[0], A.look[2] - B.look[2]);
  let dist = Math.exp(lerp(Math.log(A.dist), Math.log(B.dist), t)) * (1 + Math.sin(Math.PI * t) * clamp(span / 2500) * 0.9);
  let daz = ((B.az - A.az + 540) % 360) - 180, az = A.az + daz * t, el = lerp(A.el, B.el, t);
  if (tl > 0) { const s = reduced ? 1 : ease(tl); dist = lerp(BEATS[LAST].dist, 78, s); el = lerp(BEATS[LAST].el, 19, s); az = BEATS[LAST].az + 26 * s; look[1] = lerp(80, 82.5, s); }
  return { look, dist, az, el, i, j, t };
}

function frameAt(u, W, H) {
  const { i, j, t } = beatAt(u);
  const a = frameRect(BEATS[i], W, H), b = frameRect(BEATS[j], W, H);
  return a.map((v, k) => lerp(v, b[k], ease(t)));
}

function update(time) {
  const { p, r, vh } = pinProgress(stage);
  const visible = r.bottom > 0 && r.top < vh;
  if (!visible) return;
  const W = innerWidth, H = innerHeight, u = p * SPAN;
  const key = `${u.toFixed(5)}|${W}|${H}`;
  const moved = key !== lastKey; lastKey = key;
  if (moved) {
    // frame
    curFrame = frameAt(u, W, H);
    const [T, R, B, L] = curFrame;
    pin.style.setProperty('--ft', `${T}px`); pin.style.setProperty('--fr', `${R}px`); pin.style.setProperty('--fb', `${B}px`); pin.style.setProperty('--fl', `${L}px`);
    // title: words rise in on arrival, leave as the first travel starts
    const out = range(u, 0.25, 0.55);
    titleWords.forEach((w, k) => { const s = reduced ? 1 : ease(range(u, -0.12 + k * 0.012, 0.02 + k * 0.012)) ; w.style.transform = `translate3d(0, ${(1 - s) * 105 + out * -105}%, 0)`; });
    title.style.opacity = String(1 - out);
    // callouts: one per beat, in its hold window
    const { i, hold, tail: tl } = beatAt(u);
    callouts.forEach((c, k) => {
      const on = k + 1 === i ? hold : 0;
      c.style.opacity = String(on); c.style.visibility = on > 0.02 ? 'visible' : 'hidden';
      c.style.transform = `translate3d(0, ${(1 - on) * 18}px, 0)`;
      c.classList.toggle('is-on', on > 0.5);
    });
    if (tail) { const s = range(u, LAST - 0.15, LAST + 0.5); tail.style.opacity = String(s > 0 ? 1 : 0); tail.style.visibility = s > 0 ? 'visible' : 'hidden'; tailWords.forEach((w, k) => { const q = reduced ? (s > 0 ? 1 : 0) : ease(range(s, k * 0.05, 0.4 + k * 0.05)); w.style.transform = `translate3d(0, ${(1 - q) * 105}%, 0)`; }); }
    const bi = Math.round(Math.min(u, LAST));
    if (bi !== curBeat) { curBeat = bi; rail.forEach((li, k) => li.classList.toggle('is-on', k === bi)); stage.dataset.beat = BEATS[bi].id; }
  }
  if (!ready) return;
  const animate = !reduced && onScreen && !slow;
  if (!moved && !animate && !dirty) return;
  shared.uTime.value = time / 1000;
  const c = camState(u);
  const azr = (c.az * Math.PI) / 180, elr = (c.el * Math.PI) / 180;
  camera.position.set(c.look[0] + Math.sin(azr) * Math.cos(elr) * c.dist, c.look[1] + Math.sin(elr) * c.dist, c.look[2] + Math.cos(azr) * Math.cos(elr) * c.dist);
  camera.lookAt(c.look[0], c.look[1], c.look[2]);
  camera.near = Math.max(0.5, c.dist * 0.02); camera.far = 60000;
  // centre the picture in its frame
  const [T, R, B, L] = curFrame, cx = (L + (W - R)) / 2, cy = (T + (H - B)) / 2;
  camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  camera.updateProjectionMatrix();
  // haze thins as we come down
  scene.fog.density = 0.00028 * clamp(900 / (c.dist + 400), 0.18, 1);
  // shadows follow the focus
  const sd = sun.userData.dir, half = clamp(c.dist * 0.9, 50, 2600);
  sun.target.position.set(c.look[0], c.look[1], c.look[2]);
  sun.position.copy(sun.target.position).addScaledVector(sd, half * 2.5 + 400);
  const sc = sun.shadow.camera; sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = half * 5 + 1200; sc.updateProjectionMatrix();
  // the tree, in rose, once we are on our way down to it
  const tw = clamp(range(u, LAST - 0.35, LAST)); shared.uTree.value.set(meta.places.tree.e - E0, N0 - meta.places.tree.n, meta.tree.crownWidth * 0.62, tw);
  const r0 = performance.now();
  renderer.render(scene, camera);
  // a device that needs more than ~45 ms a frame keeps the picture but drops the water's idle motion
  if (!moved) { slowN = performance.now() - r0 > 45 || (lastT && time - lastT > 70) ? slowN + 1 : Math.max(0, slowN - 1); if (slowN > 6) slow = true; }
  lastT = time;
  dirty = false;
  if (!stage.classList.contains('is-live')) { stage.classList.add('is-live'); }
  // leader lines from each place to its callout
  drawLines(W, H);
  readout.textContent = `${Math.abs(lat(c.look[0], c.look[2])).toFixed(4)}° S  ${lon(c.look[0], c.look[2]).toFixed(4)}° E  ·  ${Math.round(camera.position.y)} m up  ·  heading ${String(Math.round((360 - c.az + 360) % 360)).padStart(3, '0')}°`;
}

function drawLines(W, H) {
  const [T, R, B, L] = curFrame;
  let html = '';
  for (const c of callouts) {
    if (c.style.visibility !== 'visible') continue;
    const pl = meta.places[c.dataset.place]; if (!pl) continue;
    const y = c.dataset.anchor === 'ground' ? pl.ground : pl.top;
    tmpA.set(pl.e - E0, y, N0 - pl.n).project(camera);
    if (tmpA.z > 1) continue;
    const x = (tmpA.x * 0.5 + 0.5) * W, yy = (-tmpA.y * 0.5 + 0.5) * H;
    if (x < L - 2 || x > W - R + 2 || yy < T - 2 || yy > H - B + 2) continue;
    const box = c.getBoundingClientRect();
    const ex = box.left > x ? box.left - 14 : box.right + 14, ey = clamp(yy, box.top + 18, box.top + 40);
    const o = c.style.opacity;
    html += `<g opacity="${o}"><path d="M${x.toFixed(1)} ${yy.toFixed(1)} L${(ex + (box.left > x ? -40 : 40)).toFixed(1)} ${ey.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="#7E5570" stroke-width="1"/><circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="9" fill="none" stroke="#FFFDFB" stroke-width="1.5"/><circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="4.5" fill="#D9BACB" stroke="#7E5570" stroke-width="1"/></g>`;
  }
  svg.innerHTML = html;
}

// ── go ────────────────────────────────────────────────────────────────────────────────────────────────────────────
startScroll();
subs.add(update);
addEventListener('resize', () => { resize(); lastKey = ''; });
new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }, { rootMargin: '100px' }).observe(stage);
stage.classList.add('is-js'); window.flightReady = true; document.documentElement.classList.add('js');
start().catch((e) => { console.warn('LiDAR flight fell back to its still:', e); stage.classList.add('is-still'); ready = false; });

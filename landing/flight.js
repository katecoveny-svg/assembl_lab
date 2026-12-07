// assembl lab home · the LiDAR flight. Real Tāmaki Makaurau from LINZ open 1 m LiDAR (surface heights) under LINZ aerial
// photos, baked into /landing/ by tools/lidar-landing. It is the lab home's living backdrop: it drifts gently on its own,
// and about one screen of native scroll flies the camera from above the Waitematā down to one tree in Auckland Domain.
//
// One requestAnimationFrame loop. Native scroll only: the stage reads its own progress, damps it, and writes the camera.
// It draws only while the stage is on screen. WebGL 2 through three.js r170. If WebGL or the data fail, the designed
// still stays in place and the copy still works.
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
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth < 760;

// ── scroll engine ─────────────────────────────────────────────────────────────────────────────────────────────────
const subs = new Set();
function startScroll() {
  const loop = (t) => { subs.forEach((f) => f(t)); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
// embed mode (/landing/?embed=hero): the parent page drives the flight with postMessage; see landing/EMBED.md
const EMBED = new URLSearchParams(location.search).get('embed') === 'hero';
let embedT = 0;
const ORIGIN_OK = (o) => { try { const h = new URL(o).hostname; return h === 'localhost' || h === '127.0.0.1' || h === 'assembl.co.nz' || h.endsWith('.assembl.co.nz') || h.endsWith('.pages.dev') || h.endsWith('.assembl-studio.workers.dev'); } catch { return false; } };
if (EMBED) addEventListener('message', (e) => { if (!ORIGIN_OK(e.origin) || !e.data || e.data.type !== 'assembl-hero-scroll') return; const t = Number(e.data.t); if (Number.isFinite(t)) embedT = clamp(t); });
const pinProgress = (el) => { if (EMBED) return { p: embedT, r: { top: 0, bottom: innerHeight }, vh: innerHeight };
  const r = el.getBoundingClientRect(), vh = innerHeight, travel = r.height - vh; return { p: travel < 8 ? 0 : clamp(-r.top / travel), r, vh }; };

// ── the path ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Four keys along one short descent. Each: progress p, where the camera looks (scene metres: x east, z south, y up, from
// NZTM 1758000 E, 5920100 N), how far, from which bearing (az: degrees, 0 = camera south of the target looking north),
// how high (el), and the frame the picture sits in (inset from top, right, bottom, left: v = viewport height, w = width).
const E0 = 1758000, N0 = 5920100;
const KEYS = [
  { id: 'harbour', p: 0, look: [-230, 30, -400], dist: 3900, az: 190, el: 32, frame: ['4v', '0w', '0v', '16w'], mframe: ['96', '0', '26v', '0'] },
  { id: 'domain', p: 0.46, look: [170, 40, 560], dist: 1500, az: 200, el: 29, frame: ['4v', '0w', '0v', '16w'], mframe: ['96', '0', '26v', '0'] },
  { id: 'tree', p: 0.8, look: [401.5, 80, 1087.5], dist: 250, az: 214, el: 30, frame: ['0v', '0w', '0v', '12w'], mframe: ['96', '0', '26v', '0'] },
  { id: 'crown', p: 1, look: [401.5, 82.5, 1087.5], dist: 84, az: 238, el: 20, frame: ['0v', '0w', '0v', '12w'], mframe: ['96', '0', '26v', '0'] },
];
// progress p (0..1) → the two keys around it and the travel between them, eased a little so the keys are not stops
function keyAt(p) {
  let i = 0; while (i < KEYS.length - 2 && p >= KEYS[i + 1].p) i++;
  const A = KEYS[i], B = KEYS[i + 1], x = clamp((p - A.p) / (B.p - A.p));
  return { A, B, i, t: lerp(x, smooth(x), 0.55) };
}

// ── renderer ──────────────────────────────────────────────────────────────────────────────────────────────────────
// The look: daylight, to sit with the assembl homepage. The aerial photo's own colours on the LiDAR relief, lit by a soft
// north-west sun; a pale sky and light haze; harbour water in blue-green. Every tree the laser found stands up as a field
// of points, greener and lighter the taller it is. On load the canopy rises once, north to south.
const Q = new URLSearchParams(location.search);
const STILL = Q.has('still') ? clamp(parseFloat(Q.get('still')) || 0) : null;
const POSTER = Q.has('poster');
let renderer, scene, camera, sky, water, terrain = {}, points = {}, blocks = {}, meta, dirty = true, ready = false, onScreen = true;
const HAZE = new THREE.Color('#E3E8EB');
const shared = {
  uTime: { value: 0 }, uTree: { value: new THREE.Vector4(0, 0, 13, 0) }, uRose: { value: new THREE.Color('#F4CFE0') },
  uFog: { value: HAZE.clone() }, uFogD: { value: 0.00022 }, uBox: { value: new THREE.Vector4(-1700, -1700, 1700, 1700) },
  uCurtain: { value: -2200 }, uScale: { value: 600 }, uDpr: { value: 1 },
};
let curtainT0 = 0, curtain = 0;
const CURTAIN_FROM = -1950, CURTAIN_TO = 1950;

function frameRect(key, W, H) {
  const f = phone() ? key.mframe : key.frame;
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
// a photo, as a texture for the ground and as pixels to tell trees (green) from roofs
async function loadPhoto(file, wantPixels) {
  const blob = await (await fetch(`/landing/${file}`)).blob();
  const bmp = await createImageBitmap(blob, { imageOrientation: 'flipY' });
  const t = new THREE.Texture(bmp); t.flipY = false; t.needsUpdate = true;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  let px = null;
  if (wantPixels) {
    const S = Math.min(2048, bmp.width), c = new OffscreenCanvas(S, S), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(bmp, 0, 0, S, S); px = { w: S, d: x.getImageData(0, 0, S, S).data };
  }
  return { tex: t, px };
}

const FOG_GLSL = `
  vec3 fogit(vec3 col, vec3 w) {
    float dist = length(cameraPosition - w);
    float f = 1.0 - exp(-dist * uFogD);
    vec2 e2 = min(w.xz - uBox.xy, uBox.zw - w.xz);
    float edge = 1.0 - smoothstep(0.0, 380.0, min(e2.x, e2.y));
    vec3 haze = vec3(0.80, 0.86, 0.91);
    col = mix(col, haze, clamp(f * 0.75, 0.0, 0.34));
    return mix(col, uFog, clamp(max((f - 0.35) * 1.3, edge), 0.0, 1.0));
  }`;
const CLIP_GLSL = `bool clipped(vec3 w){ return (uClip.z > uClip.x && w.x > uClip.x && w.x < uClip.z && w.z > uClip.y && w.z < uClip.w) || (uClip2.z > uClip2.x && w.x > uClip2.x && w.x < uClip2.z && w.z > uClip2.y && w.z < uClip2.w); }`;

// which cells are trees: tall enough, green in the photo, and rough on top (a flat green roof is a roof)
// hand mask: roofs the photo sees as green (Auckland Museum's copper roof), NZTM centre and half-width in metres
const ROOFS = [[1758462, 5919185, 128]];
const inRoofMask = (ex, nx) => ROOFS.some(([e, n, r]) => Math.abs(ex - e) < r && Math.abs(nx - n) < r);
function classify(g, px) {
  const m = new Uint8Array(g.w * g.h), H = g.hgt, W = g.w, G = new Float32Array(g.w * g.h);
  for (let j = 0; j < g.h; j++) for (let i = 0; i < W; i++) {
    const pxI = Math.min(px.w - 1, Math.floor(((i + 0.5) / W) * px.w)), pxJ = Math.min(px.w - 1, Math.floor((1 - (j + 0.5) / g.h) * px.w));
    const q = (pxJ * px.w + pxI) * 4; G[j * W + i] = px.d[q + 1] / 255 - Math.max(px.d[q], px.d[q + 2]) / 255 * 0.92;
  }
  for (let j = 1; j < g.h - 1; j++) for (let i = 1; i < W - 1; i++) {
    const k = j * W + i, o = g.obj[k]; if (o < 2) continue;
    const hc = (o - 2) / 4; if (hc < 1.5 || hc > 45) continue;
    const ex = g.west + (i + 0.5) * g.cell, nx = g.north - (j + 0.5) * g.cell;
    if (inRoofMask(ex, nx)) continue;
    // standing on the water (moored boats, wharf sheds over the sea): not trees, drawn apart
    if (H[k] - hc < 1.2 && g.obj[k] >= 10) { m[k] = 2; continue; }
    // the one tree's own crown, as baked (bake-heights.mjs found its crown cells)
    const T = meta.places.tree; if (Math.hypot(ex - T.e, nx - T.n) < meta.tree.crownWidth * 0.55) { m[k] = 1; continue; }
    const green = G[k];
    if (hc > 20 && green < 0.04) continue;
    let higherRoof = 0, water = 0;
    for (const d of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) {
      if (g.obj[k + d] === 0) water++;
      if (H[k + d] - H[k] > 6 && g.obj[k + d] > 40 && G[k + d] < -0.02) higherRoof++;
    }
    if (green < 0.05 && (higherRoof > 0 || water > 0)) continue;
    const rough = Math.max(Math.abs(H[k] - H[k - 1]), Math.abs(H[k] - H[k + 1]), Math.abs(H[k] - H[k - W]), Math.abs(H[k] - H[k + W])) / g.cell;
    if ((green > 0.018 && rough > 0.22) || (green > -0.01 && rough > 0.45 && green > -0.01)) m[k] = 1;
  }
  // tall, rough, not obviously a roof: a tree the photo missed (shade, autumn colour). Flat tall cells stay buildings.
  for (let j = 2; j < g.h - 2; j++) for (let i = 2; i < W - 2; i++) {
    const k = j * W + i; if (m[k] || g.obj[k] < 12) continue;
    if (inRoofMask(g.west + (i + 0.5) * g.cell, g.north - (j + 0.5) * g.cell)) continue;
    let dev = 0, n = 0, mean = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { mean += H[k + dj * W + di]; n++; }
    mean /= n; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) dev += Math.abs(H[k + dj * W + di] - mean);
    dev /= n;
    if (dev > 0.3 * g.cell && G[k] > -0.07 && (g.obj[k] - 2) / 4 < 30) m[k] = 1;
  }
  return m;
}

function terrainMaterial(tex) {
  const clip = new THREE.Vector4(0, 0, 0, 0), clip2 = new THREE.Vector4(0, 0, 0, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...shared, map: { value: tex }, uClip: { value: clip }, uClip2: { value: clip2 } },
    vertexShader: `attribute float aObj; varying float vObj; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      void main(){ vUv = uv; vObj = aObj; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; uniform vec4 uClip, uClip2, uBox, uTree; uniform vec3 uFog, uRose; uniform float uFogD, uCurtain, uTime;
      varying float vObj; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      ${FOG_GLSL}
      ${CLIP_GLSL}
      void main(){
        if (clipped(vW)) discard;
        vec3 ph = texture2D(map, vUv).rgb;
        vec3 N = normalize(vN);
        float h = vObj < -1.5 ? (-vObj - 2.0) / 4.0 : vObj < 1.5 ? 0.0 : (vObj - 2.0) / 4.0;
        float green = vObj < -1.5 ? 0.0 : smoothstep(0.0, 0.03, ph.g - max(ph.r, ph.b) * 0.92);
        float tree = smoothstep(1.5, 3.0, h) * green;
        float built = smoothstep(2.5, 4.5, h) * (1.0 - green);
        // hillshade: a low light from the north-west, a softer one from the north-east, sky from above
        float hs = max(dot(N, normalize(vec3(-0.55, 0.62, -0.56))), 0.0);
        float hs2 = max(dot(N, normalize(vec3(0.6, 0.7, -0.4))), 0.0);
        float sh = clamp(hs * 0.85 + hs2 * 0.25 + N.y * 0.12, 0.0, 1.4);
        float lum = dot(ph, vec3(0.2126, 0.7152, 0.0722));
        // daylight: the photo's own colour, lit by a soft sun over the LiDAR relief and a pale sky
        vec3 sunC = vec3(1.0, 0.95, 0.86), skyC = vec3(0.64, 0.73, 0.84);
        // the aerial photo is flat and a little grey: give it back some depth and colour before it is lit
        ph = mix(vec3(lum), ph, 1.28); ph = clamp(pow(max(ph, 0.0), vec3(1.12)) * 1.16, 0.0, 1.0);
        vec3 light = sunC * hs * 1.22 + skyC * (0.24 + 0.12 * N.y);
        vec3 ground = ph * light * 1.08;
        // roofs keep their photo colour too; steep faces between a roof and the street fall into shade
        float steep = 1.0 - smoothstep(0.35, 0.75, N.y);
        vec3 roof = ph * (sunC * (0.3 + 0.8 * sh) + skyC * 0.3) * 1.06;
        roof = mix(roof, roof * vec3(0.62, 0.66, 0.74), steep);
        vec3 lidar = mix(ground, roof, built);
        // under the canopy points: deep bush green, so the standing trees read against it
        lidar = mix(lidar, vec3(0.05, 0.10, 0.05) * (0.7 + 0.5 * hs), tree * 0.85);
        // before the canopy has risen the ground is the photo alone
        float s = vW.z - uCurtain;
        float rev = 1.0 - smoothstep(-2.0, 2.0, s);
        vec3 col = mix(mix(ground, roof, built), lidar, rev);
        col = fogit(col, vW);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  m.userData.clip = { value: clip }; m.userData.clip2 = { value: clip2 };
  return m;
}

function buildTerrain(g, tex, stride) {
  const w = Math.floor((g.w - 1) / stride) + 1, h = Math.floor((g.h - 1) / stride) + 1;
  const pos = new Float32Array(w * h * 3), uv = new Float32Array(w * h * 2), ob = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const gi = Math.min(g.w - 1, i * stride), gj = Math.min(g.h - 1, j * stride), k = j * w + i, src = gj * g.w + gi;
    const isTree = g.tree && (g.tree[src] === 1 || (g.built && g.built[src]));
    pos[k * 3] = g.west + (gi + 0.5) * g.cell - E0; pos[k * 3 + 1] = isTree ? g.hgt[src] - (g.obj[src] - 2) / 4 : g.hgt[src]; pos[k * 3 + 2] = N0 - (g.north - (gj + 0.5) * g.cell);
    uv[k * 2] = (gi + 0.5) / g.w; uv[k * 2 + 1] = 1 - (gj + 0.5) / g.h; ob[k] = isTree ? 1 : inRoofMask(g.west + (gi + 0.5) * g.cell, g.north - (gj + 0.5) * g.cell) ? -g.obj[src] : g.obj[src];
  }
  const idx = new Uint32Array((w - 1) * (h - 1) * 6);
  let n = 0;
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aObj', new THREE.BufferAttribute(ob, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals(); geo.computeBoundingSphere();
  return new THREE.Mesh(geo, terrainMaterial(tex));
}
// buildings: the surface heights over built cells, as flat-topped blocks with clean vertical walls, instead of the
// sloped curtains a single height mesh draws between a roof and the street. Same LiDAR heights, cut honestly at the edges.
function markBuilt(g, skip = []) {
  const b = new Uint8Array(g.w * g.h);
  for (let k = 0; k < b.length; k++) { const o = g.obj[k]; if (o >= 12 && g.tree[k] === 0) b[k] = 1; }
  // trees: a lone cell, or a cell leaning on a roof at about the roof's height, is not a crown
  const T = g.tree, W0 = g.w;
  for (let j = 1; j < g.h - 1; j++) for (let i = 1; i < W0 - 1; i++) {
    const k = j * W0 + i; if (T[k] !== 1) continue;
    let nt = 0, roofs = 0;
    for (const d of [-1, 1, -W0, W0, -W0 - 1, -W0 + 1, W0 - 1, W0 + 1]) { if (T[k + d] === 1) nt++; if (b[k + d] && Math.abs(g.hgt[k + d] - g.hgt[k]) < 2) roofs++; }
    if (roofs >= 5) { T[k] = 0; b[k] = 1; continue; }
    if (nt < 2) T[k] = 3;
  }
  // roofs: cells joined where their heights differ by under 1.6 m become one roof at the group's median height,
  // so a pitched or noisy roof reads as one flat footprint and walls only stand where the height really steps
  const R = new Float32Array(g.w * g.h), seen = new Uint8Array(g.w * g.h), W = g.w;
  for (let s0 = 0; s0 < b.length; s0++) {
    if (!b[s0] || seen[s0]) continue;
    const stack = [s0], comp = []; seen[s0] = 1;
    while (stack.length) { const k = stack.pop(); comp.push(k); const i = k % W;
      for (const d of [-1, 1, -W, W]) { const n = k + d; if (n < 0 || n >= b.length || seen[n] || !b[n]) continue; if ((d === -1 && i === 0) || (d === 1 && i === W - 1)) continue;
        if (Math.abs(g.hgt[n] - g.hgt[k]) < 1.6) { seen[n] = 1; stack.push(n); } } }
    const hs = comp.map((k) => g.hgt[k]).sort((a, c) => a - c), med = hs[hs.length >> 1];
    for (const k of comp) R[k] = comp.length >= 3 ? med : g.hgt[k];
    if (comp.length < 3 && Math.max(...hs) - g.hgt[comp[0]] < 99) for (const k of comp) if ((g.obj[k] - 2) / 4 < 4) b[k] = 0; // specks: sheds, cars, noise
  }
  g.roofH = R;
  // cells a finer grid will draw anyway
  for (const r of skip) for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const e = g.west + (i + 0.5) * g.cell, n = g.north - (j + 0.5) * g.cell; if (e > r.west && e < r.east && n > r.south && n < r.north) b[j * g.w + i] = 0; }
  return b;
}
function buildBlocks(g, tex, clipFrom) {
  const W = g.w, Hh = g.h, H = g.roofH, B = g.built, P = [], U = [], E = [], I = [];
  const X = (i) => g.west + i * g.cell - E0, Z = (j) => N0 - (g.north - j * g.cell);
  const ground = (k) => g.hgt[k] - (g.obj[k] - 2) / 4;
  let v = 0;
  const quad = (a, b, c, d, e) => { for (const p of [a, b, c, d]) { P.push(p[0], p[1], p[2]); U.push(p[3], p[4]); E.push(p[5] ?? e); } I.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4; };
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i; if (!B[k]) continue;
    const y = H[k], x0 = X(i), x1 = X(i + 1), z0 = Z(j), z1 = Z(j + 1), u0 = i / W, u1 = (i + 1) / W, v0 = 1 - j / Hh, v1 = 1 - (j + 1) / Hh;
    quad([x0, y, z0, u0, v0], [x1, y, z0, u1, v0], [x0, y, z1, u0, v1], [x1, y, z1, u1, v1], 0);
    // a wall on each side where the neighbour is lower: down to its roof, or to the ground
    const side = (nk, ax, az, bx, bz, ua, va, ub, vb) => {
      const ny = nk < 0 ? -1e9 : B[nk] ? H[nk] : ground(nk), base = Math.max(ny, ground(k));
      if (y - base < 0.3) return;
      quad([ax, y, az, ua, va, y - base], [bx, y, bz, ub, vb, y - base], [ax, base, az, ua, va, 0], [bx, base, bz, ub, vb, 0]);
    };
    side(j > 0 ? k - W : -1, x1, z0, x0, z0, u1, v0, u0, v0);
    side(j < Hh - 1 ? k + W : -1, x0, z1, x1, z1, u0, v1, u1, v1);
    side(i > 0 ? k - 1 : -1, x0, z0, x0, z1, u0, v0, u0, v1);
    side(i < W - 1 ? k + 1 : -1, x1, z1, x1, z0, u1, v1, u1, v0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1));
  geo.setIndex(I); geo.computeVertexNormals(); geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared, map: { value: tex }, uClip: clipFrom ? clipFrom.userData.clip : { value: new THREE.Vector4() }, uClip2: clipFrom ? clipFrom.userData.clip2 : { value: new THREE.Vector4() } },
    vertexShader: `attribute float aE; varying float vE; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      void main(){ vUv = uv; vE = aE; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; uniform vec4 uClip, uClip2, uBox; uniform vec3 uFog; uniform float uFogD;
      varying float vE; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      ${FOG_GLSL}
      ${CLIP_GLSL}
      void main(){
        if (clipped(vW)) discard;
        vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
        vec3 ph = texture2D(map, vUv).rgb; float lum = dot(ph, vec3(0.2126, 0.7152, 0.0722));
        float hs = max(dot(N, normalize(vec3(-0.55, 0.62, -0.56))), 0.0), hs2 = max(dot(N, normalize(vec3(0.6, 0.7, -0.4))), 0.0);
        float sh = clamp(hs * 0.85 + hs2 * 0.3 + N.y * 0.1, 0.0, 1.4);
        bool wall = abs(N.y) < 0.5;
        // soft sun from the north-west, warm; pale sky fill from above; walls darken toward their feet
        vec3 sunC = vec3(1.0, 0.95, 0.86), skyC = vec3(0.64, 0.73, 0.84);
        ph = mix(vec3(lum), ph, 1.28); ph = clamp(pow(max(ph, 0.0), vec3(1.12)) * 1.16, 0.0, 1.0);
        vec3 light = sunC * hs * 1.15 + skyC * (0.3 + 0.22 * max(N.y, 0.0)) + vec3(0.3, 0.34, 0.4) * hs2 * 0.3;
        float ao = wall ? mix(0.55, 1.0, smoothstep(0.0, 5.0, vE)) : 1.0;
        // roofs in their photo colour; walls a warm stone grey that takes on the colour of what stands above them
        vec3 base = wall ? mix(vec3(0.58, 0.56, 0.55), ph, 0.55) : ph * 1.06;
        vec3 col = fogit(base * light * ao, vW);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geo, mat);
}
const rectOf = (g) => new THREE.Vector4(g.west - E0 + g.cell, N0 - g.north + g.cell, g.east - E0 - g.cell, N0 - g.south - g.cell);

// the canopy: fine points through every tree cell the laser returned, many small ones rather than few big ones. Each
// point is shaded by the slope of the crown surface under it against the sun, so crowns read as textured 3D canopy.
const SUN = [-0.55, 0.62, -0.56];
function buildCanopy(g, clipFrom, per, size) {
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const P = [], A = [], W = g.w, H = g.hgt, sl = Math.hypot(...SUN);
  for (let j = 1; j < g.h - 1; j++) for (let i = 1; i < W - 1; i++) {
    const k = j * W + i, cls = g.tree[k]; if (!cls || cls === 3) continue;
    const hc = (g.obj[k] - 2) / 4;
    const top = H[k], x0 = g.west + (i + 0.5) * g.cell - E0, z0 = N0 - (g.north - (j + 0.5) * g.cell);
    // crown surface normal from the surface heights around it
    const nx = -(H[k + 1] - H[k - 1]) / (2 * g.cell), nz = -(H[k + W] - H[k - W]) / (2 * g.cell), nl = Math.hypot(nx, 1, nz);
    const lam = Math.max(0, (nx * SUN[0] + SUN[1] + nz * SUN[2]) / (nl * sl));
    const n = cls === 2 ? 2 : per;
    for (let L = 0; L < n; L++) {
      const r1 = hash(i * 7 + L, j * 3 - L), r2 = hash(j * 5 + L * 11, i + L * 3), r3 = hash(i + L * 17, j * 13 + L);
      // most points sit in the top metre or two of the crown; a few go deeper for depth
      const depth = cls === 2 ? 0 : Math.min(hc * 0.7, r3 < 0.6 ? r3 * 2.2 : (r3 - 0.6) * hc * 1.6);
      const f = 1 - depth / Math.max(hc, 1);
      P.push(x0 + (r1 - 0.5) * g.cell * 1.05, top - depth, z0 + (r2 - 0.5) * g.cell * 1.05);
      A.push(hc * f, cls === 2 ? -1 : hc, f, lam * (0.9 + 0.2 * hash(i * 3 + L, j * 5)));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('aH', new THREE.Float32BufferAttribute(A, 4));
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    transparent: false, depthWrite: true,
    uniforms: { ...shared, uClip: clipFrom ? clipFrom.userData.clip : { value: new THREE.Vector4() }, uClip2: clipFrom ? clipFrom.userData.clip2 : { value: new THREE.Vector4() }, uCell: { value: size } },
    vertexShader: `attribute vec4 aH; uniform vec4 uClip, uClip2, uTree; uniform float uCurtain, uScale, uCell, uTime, uDpr;
      varying vec3 vC; varying vec3 vW; varying float vSel; varying float vRot;
      ${CLIP_GLSL}
      vec3 ramp(float h){
        vec3 c = mix(vec3(0.07, 0.17, 0.08), vec3(0.10, 0.25, 0.09), smoothstep(1.5, 8.0, h));
        c = mix(c, vec3(0.15, 0.33, 0.10), smoothstep(7.0, 15.0, h));
        c = mix(c, vec3(0.25, 0.42, 0.12), smoothstep(14.0, 23.0, h));
        return mix(c, vec3(0.40, 0.53, 0.17), smoothstep(22.0, 32.0, h));
      }
      void main(){
        vec3 p = position;
        if (clipped(p)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        // the curtain raises each tree from the ground as it passes
        float rise = 1.0 - smoothstep(-160.0, 0.0, p.z - uCurtain);
        p.y -= aH.x * (1.0 - rise);
        float dT = length(p.xz - uTree.xy);
        // lower points of the one tree draw in toward its trunk, in uneven lobes, so the crown reads as a crown
        float selw = (1.0 - smoothstep(uTree.z * 0.8, uTree.z, dT)) * uTree.w;
        float ang = atan(p.z - uTree.y, p.x - uTree.x);
        float lobe = 0.75 + 0.25 * sin(ang * 5.0 + 1.3) * sin(ang * 3.0 - 0.4);
        float pull = selw * (1.0 - aH.x / max(aH.y, 1.0)) * 0.55 * (2.0 - lobe);
        p.xz = mix(p.xz, uTree.xy, clamp(pull, 0.0, 0.8));
        p.xz = uTree.xy + (p.xz - uTree.xy) * mix(1.0, lobe, selw * 0.6);
        dT = length(p.xz - uTree.xy);
        vSel = (1.0 - smoothstep(uTree.z * 0.8, uTree.z, dT)) * uTree.w;
        // the key's colour for the tree's height, lit by the crown's slope to the sun, darker deeper in
        float lit = 0.72 + 0.68 * aH.w;
        vC = aH.y < 0.0 ? vec3(0.90, 0.91, 0.92) : ramp(aH.y) * mix(0.42, 1.0, aH.z * aH.z) * lit;
        vC += ramp(aH.y) * smoothstep(0.93, 1.0, aH.z) * smoothstep(0.7, 1.1, aH.w) * 0.12;
        vRot = fract(aH.w * 17.0);
        // the one tree: its own points lit from within, rose at the crown; everything else steps back a little
        float fr = aH.x / max(aH.y, 1.0);
        // its colour stays the key's colour for its height; only the rest of the scene steps back
        vC = mix(vC * (1.0 - uTree.w * 0.16), ramp(aH.y) * mix(0.5, 1.0, fr) * lit * 1.22, vSel);
        vec4 mv = viewMatrix * vec4(p, 1.0); vW = p;
        gl_Position = projectionMatrix * mv;
        // a small, nearly constant world size, held between 1 and 3.2 CSS pixels whatever the screen's density
        float sz = uCell * uScale / -mv.z * mix(0.8, 1.0, aH.z);
        gl_PointSize = rise < 0.01 ? 0.0 : clamp(sz, 1.8 * uDpr, 3.4 * uDpr);
      }`,
    fragmentShader: `uniform vec3 uFog; uniform float uFogD; uniform vec4 uBox; varying vec3 vC; varying vec3 vW; varying float vSel; varying float vRot;
      ${FOG_GLSL}
      void main(){
        // a square-ish speck, turned a little per point, soft at its edge
        vec2 d = gl_PointCoord - 0.5; float c = cos(vRot * 1.2), s = sin(vRot * 1.2); d = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
        float q = max(abs(d.x), abs(d.y)) * 0.75 + length(d) * 0.25;
        if (q > 0.5) discard;
        vec3 col = vC * (1.05 - smoothstep(0.3, 0.5, q) * 0.35);
        col = fogit(col, vW);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return pts;
}

// a hint of trunk and limbs inside the one crown: drawn, not measured (the laser saw the crown from above), so muted
function buildTrunk() {
  const t = meta.tree, pl = meta.places.tree, cx = pl.e - E0, cz = N0 - pl.n, g0 = t.ground, top = t.top;
  const base = g0 + (top - g0) * 0.32, P = [];
  const rnd = (k) => { const s = Math.sin(k * 91.7) * 43758.5; return s - Math.floor(s); };
  for (let y = g0; y < base; y += 0.18) for (let a = 0; a < 6; a++) P.push(cx + Math.cos(a) * 0.35, y, cz + Math.sin(a) * 0.35);
  for (let b = 0; b < 9; b++) {
    const ang = rnd(b) * 6.283, r = t.crownWidth * (0.22 + 0.18 * rnd(b + 5)), y1 = g0 + (top - g0) * (0.62 + 0.2 * rnd(b + 9));
    for (let s = 0; s <= 1; s += 0.025) { const q = s * s; P.push(cx + Math.cos(ang) * r * s, base + (y1 - base) * Math.sqrt(s), cz + Math.sin(ang) * r * s); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const m = new THREE.PointsMaterial({ color: 0x5c4a3c, size: 0.42, sizeAttenuation: true, transparent: true, opacity: 0 });
  const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.onBeforeRender = () => { m.opacity = shared.uTree.value.w * 0.85; };
  return pts;
}

function buildWater() {
  const geo = new THREE.PlaneGeometry(60000, 60000, 1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...shared, uDeep: { value: new THREE.Color('#2c6f84') }, uSky: { value: new THREE.Color('#d6e6f0') } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uFogD; uniform vec3 uDeep, uSky, uFog; uniform vec4 uBox; varying vec3 vW;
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
        vec3 skyc = mix(uFog, uSky, clamp(R.y * 2.0, 0.0, 1.0));
        float spec = pow(max(dot(R, normalize(vec3(0.3, 0.35, -1.0))), 0.0), 200.0) * 0.5;
        vec3 col = mix(uDeep, skyc, fr * 0.8) + vec3(1.0, 0.97, 0.9) * spec;
        float rip = hgt(p * 0.6); col += vec3(0.10, 0.13, 0.13) * smoothstep(0.55, 0.75, rip) * k * 0.8;
        float a = clamp(mix(0.78, 0.98, fr) + spec, 0.0, 1.0);
        float haze = 1.0 - exp(-dist * uFogD);
        float inside = step(abs(vW.x), uBox.z) * step(abs(vW.z), uBox.w);
        a = mix(1.0, a, inside);
        // past the survey's south, east and west edges is land this page has no data for: let it go to mist, not sea
        float beyond = smoothstep(-260.0, 120.0, max(abs(vW.x) - uBox.z, vW.z - uBox.w));
        col = mix(col, uFog, beyond);
        col = mix(col, uFog, clamp(haze * 0.95, 0.0, 1.0)); a = mix(a, 1.0, haze);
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
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: STILL !== null });
  } catch (e) { throw new Error('WebGL unavailable'); }
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL 2 unavailable');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(HAZE);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 1, 60000);

  // a daylight sky over the survey: soft blue overhead, paling to warm haze along the horizon
  sky = new THREE.Mesh(new THREE.SphereGeometry(40000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uZen: { value: new THREE.Color('#7FA8D0') }, uMid: { value: new THREE.Color('#BCD3E4') }, uHor: { value: new THREE.Color('#ECEAE8') } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uZen, uMid, uHor; varying vec3 vD;
      void main(){ float y = max(vD.y, 0.0); vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.16, y)); c = mix(c, uZen, smoothstep(0.1, 0.6, y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  sky.frustumCulled = false; sky.renderOrder = -1;
  scene.add(sky);

  const g0 = await loadGrid('ov');
  const p0 = await loadPhoto('ov-2k.webp', true);
  g0.tree = classify(g0, p0.px); g0.built = markBuilt(g0, [meta.grids.dt, meta.grids.ct]);
  terrain.ov = buildTerrain(g0, p0.tex, phone() ? 2 : 1);
  scene.add(terrain.ov); blocks.ov = buildBlocks(g0, p0.tex, terrain.ov.material); scene.add(blocks.ov);
  points.ov = buildCanopy(g0, terrain.ov.material, phone() ? 3 : 4, 1.9); scene.add(points.ov);
  water = buildWater(); scene.add(water);
  resize(); ready = true; dirty = true; curtainT0 = performance.now();
  // the rest streams in behind the first picture: the Domain and Parnell, the city at 2 m, then the tree at 1 m
  const detail = (async () => {
    const [gd, pd] = await Promise.all([loadGrid('dt'), loadPhoto('dt.webp', true)]);
    gd.tree = classify(gd, pd.px); gd.built = markBuilt(gd, [meta.grids.tr]);
    terrain.dt = buildTerrain(gd, pd.tex, phone() ? 2 : 1); scene.add(terrain.dt); blocks.dt = buildBlocks(gd, pd.tex, terrain.dt.material); scene.add(blocks.dt); terrain.ov.material.userData.clip.value.copy(rectOf(gd));
    points.dt = buildCanopy(gd, terrain.dt.material, phone() ? 3 : 4, 1.1); scene.add(points.dt); dirty = true;
    const [gc, pc] = await Promise.all([loadGrid('ct'), loadPhoto('ct.webp', true)]);
    gc.tree = classify(gc, pc.px); gc.built = markBuilt(gc);
    terrain.ct = buildTerrain(gc, pc.tex, phone() ? 2 : 1); scene.add(terrain.ct); blocks.ct = buildBlocks(gc, pc.tex, terrain.ct.material); scene.add(blocks.ct); terrain.ov.material.userData.clip2.value.copy(rectOf(gc));
    points.ct = buildCanopy(gc, null, phone() ? 3 : 4, 1.1); scene.add(points.ct); dirty = true;
    const [gt, pt] = await Promise.all([loadGrid('tr'), loadPhoto('tr.webp', true)]);
    gt.tree = classify(gt, pt.px); gt.built = markBuilt(gt);
    terrain.tr = buildTerrain(gt, pt.tex, 1); scene.add(terrain.tr); blocks.tr = buildBlocks(gt, pt.tex, terrain.tr.material); scene.add(blocks.tr); terrain.dt.material.userData.clip.value.copy(rectOf(gt));
    points.tr = buildCanopy(gt, null, 14, 0.42); scene.add(points.tr);
    points.trunk = buildTrunk(); scene.add(points.trunk); dirty = true;
    stage.dataset.detail = 'loaded';
    if (EMBED && parent !== window) parent.postMessage({ type: 'assembl-hero-ready' }, '*');
  })();
  detail.catch((e) => console.warn('detail tiles', e));
  if (STILL !== null) await detail;
}

function resize() {
  if (!renderer) return;
  const dpr = Math.min(window.devicePixelRatio || 1, phone() ? 2 : 1.75);
  shared.uDpr.value = dpr;
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); dirty = true;
  shared.uScale.value = (innerHeight * dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360));
}

// ── per frame ─────────────────────────────────────────────────────────────────────────────────────────────────────
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
let slow = false, slowN = 0, lastT = 0;
let lastKey = '', curFrame = [0, 0, 0, 0], curKey = '', pNow = -1, lastFrameT = 0;
const readout = $('.fl__readout', stage);
const title = $('.fl__title', stage);
const cue = $('.fl__cue', stage);
const tail = $('.fl__tail', stage);
const lat = (x, z) => { const a = meta.places.tree, b = meta.places.city; return a.lat + ((N0 - z - a.n) * (b.lat - a.lat)) / (b.n - a.n); };
const lon = (x, z) => { const a = meta.places.tree, b = meta.places.city; return a.lon + ((E0 + x - a.e) * (b.lon - a.lon)) / (b.e - a.e); };

function camState(p, time) {
  const { A, B, t } = keyAt(p);
  const look = A.look.map((v, k) => lerp(v, B.look[k], t));
  let dist = Math.exp(lerp(Math.log(A.dist), Math.log(B.dist), t));
  let az = A.az + (((B.az - A.az + 540) % 360) - 180) * t, el = lerp(A.el, B.el, t);
  // at rest the picture is never quite still: a slow, small drift around what it is looking at
  if (!reduced && STILL === null) { const s = time / 1000; az += Math.sin(s * 0.11) * 2.4; el += Math.sin(s * 0.083 + 1.3) * 0.7; dist *= 1 + Math.sin(s * 0.067 + 0.6) * 0.02; }
  return { look, dist, az, el };
}

function frameAt(p, W, H) {
  const { A, B, t } = keyAt(p);
  const a = frameRect(A, W, H), b = frameRect(B, W, H);
  return a.map((v, k) => lerp(v, b[k], t));
}

function update(time) {
  const { p: target, r, vh } = pinProgress(stage);
  const visible = r.bottom > 0 && r.top < vh;
  document.documentElement.classList.toggle('past-flight', r.bottom < 70);
  if (!visible) { lastFrameT = 0; return; }
  // damped: the camera eases after the scroll position, so a wheel notch or a flick reads as one fluid move, both ways
  const dt = lastFrameT ? Math.min(0.1, (time - lastFrameT) / 1000) : 0.016; lastFrameT = time;
  if (pNow < 0 || reduced || STILL !== null) pNow = target; else { pNow += (target - pNow) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(target - pNow) < 0.0004) pNow = target; }
  const W = innerWidth, H = innerHeight, p = pNow;
  const key = `${p.toFixed(5)}|${W}|${H}`;
  const moved = key !== lastKey; lastKey = key;
  if (moved) {
    curFrame = frameAt(p, W, H);
    // words: the cue leaves as soon as the flight starts; the tree's own caption arrives at the end
    if (cue) cue.style.opacity = String(1 - range(p, 0.02, 0.12));
    if (readout) readout.style.opacity = String(1 - range(p, 0.5, 0.7));
    if (tail) { const s = smooth(range(p, 0.8, 0.94)); tail.style.opacity = String(s); tail.style.visibility = s > 0.01 ? 'visible' : 'hidden'; tail.style.transform = `translate3d(0, ${(1 - s) * 14}px, 0)`; }
    const k = keyAt(Math.min(p + 0.12, 1)).A.id;
    if (k !== curKey) { curKey = k; stage.dataset.beat = k; }
  }
  if (!ready) return;
  if (window.stillReady) return;
  const animate = STILL === null && ((!reduced && onScreen && !slow) || (curtain > 0 && curtain < 1));
  if (!moved && !animate && !dirty) return;
  shared.uTime.value = STILL !== null ? 12 : time / 1000;
  const c = camState(p, time);
  const azr = (c.az * Math.PI) / 180, elr = (c.el * Math.PI) / 180;
  camera.position.set(c.look[0] + Math.sin(azr) * Math.cos(elr) * c.dist, c.look[1] + Math.sin(elr) * c.dist, c.look[2] + Math.cos(azr) * Math.cos(elr) * c.dist);
  camera.lookAt(c.look[0], c.look[1], c.look[2]);
  camera.near = Math.max(0.5, c.dist * 0.02); camera.far = 60000;
  // centre the picture in its frame
  const [T, R, B, L] = curFrame, cx = (L + (W - R)) / 2, cy = (T + (H - B)) / 2;
  camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  camera.updateProjectionMatrix();
  // haze thins as we come down
  shared.uFogD.value = 0.0003 * clamp(900 / (c.dist + 400), 0.16, 1);
  // the canopy rises once, north to south, a moment after the city appears (or as soon as the scroll moves on)
  const ct = STILL !== null ? (Q.has('curtain') ? parseFloat(Q.get('curtain')) : 1)
    : reduced ? 1 : Math.max(clamp((performance.now() - curtainT0 - 500) / 4200), range(p, 0.04, 0.2));
  if (ct !== curtain) { curtain = ct; dirty = true; }
  shared.uCurtain.value = curtain >= 1 ? 99999 : lerp(CURTAIN_FROM, CURTAIN_TO, smooth(curtain));
  // the one tree, picked out from its neighbours once we are on our way down to it
  const tw = smooth(range(p, 0.6, 0.86)); shared.uTree.value.set(meta.places.tree.e - E0, N0 - meta.places.tree.n, meta.tree.crownWidth * 0.62, tw);
  const r0 = performance.now();
  renderer.render(scene, camera);
  // a device that needs more than ~45 ms a frame keeps the picture but drops the water's idle motion
  if (!moved) { slowN = performance.now() - r0 > 45 || (lastT && time - lastT > 70) ? slowN + 1 : Math.max(0, slowN - 1); if (slowN > 6) slow = true; }
  lastT = time;
  dirty = false;
  if (!stage.classList.contains('is-live')) { stage.classList.add('is-live'); }
  if (readout) readout.textContent = `${Math.abs(lat(c.look[0], c.look[2])).toFixed(4)}° S  ${lon(c.look[0], c.look[2]).toFixed(4)}° E  ·  ${Math.round(camera.position.y)} m up  ·  heading ${String(Math.round((360 - c.az + 360) % 360)).padStart(3, '0')}°`;
}

// ── go ────────────────────────────────────────────────────────────────────────────────────────────────────────────
// ?still=<0..1> holds the flight at that point, with every tile loaded, for checks and posters (?poster hides the words)
if (STILL !== null) {
  document.documentElement.classList.add('is-stillshot'); if (POSTER) document.documentElement.classList.add('is-poster');
  history.scrollRestoration = 'manual';
  subs.add(update);
  const loop = (t) => { subs.forEach((f) => f(t)); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  const place = () => { const top = stage.getBoundingClientRect().top + scrollY; scrollTo({ top: top + STILL * (stage.offsetHeight - innerHeight), behavior: 'instant' }); };
  stage.classList.add('is-js'); window.flightReady = true; document.documentElement.classList.add('js');
  place();
  start().then(() => { place(); lastKey = ''; dirty = true; setTimeout(() => { window.stillReady = true; }, 900); })
    .catch((e) => { console.warn('LiDAR flight fell back to its still:', e); stage.classList.add('is-still'); window.stillReady = true; });
} else {
  if (!EMBED) startScroll(); else { const loop = (t) => { subs.forEach((f) => f(t)); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  subs.add(update);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }, { rootMargin: '100px' }).observe(stage);
  stage.classList.add('is-js'); window.flightReady = true; document.documentElement.classList.add('js');
  start().catch((e) => { console.warn('LiDAR flight fell back to its still:', e); stage.classList.add('is-still'); ready = false; });
}
addEventListener('resize', () => { resize(); lastKey = ''; });

// assembl lab home · the LiDAR flight. Real Tāmaki Makaurau from LINZ open 1 m LiDAR (surface heights) under LINZ aerial
// photos, baked into /landing/ by tools/lidar-landing. It is the lab home's living backdrop: it drifts gently on its own,
// and about one screen of native scroll flies the camera from above the Waitematā down to one tree in Auckland Domain.
//
// At the tree, lidar-explainer.js shows what LiDAR is: one laser pulse, its first return off the crown and its last off
// the ground, the tree's height between them, a few timed captions and a "What is LiDAR?" panel with the sources.
//
// One requestAnimationFrame loop. Native scroll only: the stage reads its own progress, damps it, and writes the camera.
// It draws only while the stage is on screen. WebGL 2 through three.js r170 (WebGLRenderer, antialias on; no WebGPU). If
// WebGL or the data fail, the designed still stays in place and the copy, the panel and its sources still work.
import * as THREE from 'three';
import { createExplainer, wireAbout } from './lidar-explainer.js';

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
  { id: 'crown', p: 0.92, look: [401.5, 82.5, 1087.5], dist: 84, az: 238, el: 20, frame: ['0v', '0w', '0v', '12w'], mframe: ['96', '0', '26v', '0'] },
];
// progress p (0..1) → the two keys around it and the travel between them, eased a little so the keys are not stops
function keyAt(p) {
  let i = 0; while (i < KEYS.length - 2 && p >= KEYS[i + 1].p) i++;
  const A = KEYS[i], B = KEYS[i + 1], x = clamp((p - A.p) / (B.p - A.p));
  return { A, B, i, t: lerp(x, smooth(x), 0.55) };
}

// ── renderer ──────────────────────────────────────────────────────────────────────────────────────────────────────
// The look: daylight, to sit with the assembl homepage: a pale sky and light haze, harbour water in calm blue-green. On
// load a scan line sweeps the survey north to south. Behind it the city reads as a LiDAR point cloud: every tree the
// laser found stands up as glowing green-gold points (warmer the taller), roofs take a cooler, quieter point tone, the
// bare ground keeps fine faint returns, and the aerial photo's colour goes quiet so the canopy's light leads. The points
// shimmer gently, and a soft band of light passes over them every few seconds (none of that for reduced motion).
const Q = new URLSearchParams(location.search);
const STILL = Q.has('still') ? clamp(parseFloat(Q.get('still')) || 0) : null;
const POSTER = Q.has('poster');
// for stills: ?pulse=<seconds> holds the explainer's pulse at that moment (default: after it has landed); ?scan=<0..1> holds
// an idle scan pass at that point across the view
const PULSE = STILL !== null ? (Q.has('pulse') ? parseFloat(Q.get('pulse')) || 0 : 99) : null;
const SCAN = STILL !== null && Q.has('scan') ? clamp(parseFloat(Q.get('scan')) || 0) : null;
let renderer, scene, camera, sky, water, terrain = {}, points = {}, blocks = {}, meta, dirty = true, ready = false, onScreen = true, explainer = null;
const HAZE = new THREE.Color('#E3E8EB');
const shared = {
  uTime: { value: 0 }, uTree: { value: new THREE.Vector4(0, 0, 13, 0) }, uRose: { value: new THREE.Color('#F4CFE0') },
  uFog: { value: HAZE.clone() }, uFogD: { value: 0.00022 }, uBox: { value: new THREE.Vector4(-1700, -1700, 1700, 1700) },
  uCurtain: { value: -2200 }, uScale: { value: 600 }, uDpr: { value: 1 },
  // the scan: x = where the line is (scene z, metres south), y = its half-width in metres, z = strength (0 when no scan
  // is passing), w = 1 while the first, reveal sweep is running (the line is drawn on the ground then; later passes only
  // brighten the points). uLineW: the drawn line's width in metres, scaled to the camera's distance so it stays fine.
  uScan: { value: new THREE.Vector4(-99999, 40, 0, 0) }, uLineW: { value: 6 }, uMotion: { value: reduced ? 0 : 1 },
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
// Fine LiDAR returns drawn into a surface (ground and roofs) rather than as geometry, so they cost no vertices: one small
// dot per cell of a jittered lattice `s` metres apart. Dots that would be smaller than about a pixel fade out instead of
// shimmering (moiré), so from far away the surface is calm and up close it reads as a scan.
const DOTS_GLSL = `
  vec2 dhash(vec2 c){ return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }
  float lidarDots(vec2 xz, float s, float r){
    vec2 q = xz / s, c = floor(q), f = fract(q) - 0.5;
    vec2 j = (dhash(c) - 0.5) * 0.7;
    float d = length(f - j);
    float px = max(fwidth(q.x), fwidth(q.y));          // lattice cells per screen pixel
    float rr = max(r, px * 0.75);                       // never smaller than about a pixel and a half across
    float a = 1.0 - smoothstep(rr - px * 0.6, rr + px * 0.6, d);
    // fade where the dots would be closer than ~5 px (moiré), and soften big near ones
    return a * (1.0 - smoothstep(0.12, 0.24, px)) * mix(1.0, 0.6, smoothstep(0.08, 0.2, rr));
  }
  // the scan line: drawn on the ground only during the first, reveal sweep
  float scanLine(vec3 w){ float d = (w.z - uScan.x) / max(uLineW, 0.05); return exp(-d * d) * uScan.w; }`;

// Which cells are trees. The bake has, for every cell, the height of whatever stands on the ground: LINZ's surface model
// minus its bare-ground model (DSM − DEM). It has no building outlines, so trees and buildings are told apart here by a
// rule, not by a survey classification (the page says so in "What is LiDAR?"):
//   over 2 m above the ground, green in the aerial photo and uneven on top → a tree (vegetation);
//   over 2.5 m and not a tree (flat on top, or not green) → a building;  under 2 m → ground.
// hand mask: roofs the photo sees as green (Auckland Museum's copper roof), NZTM centre and half-width in metres
const VEG_MIN = 2.0;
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
    const hc = (o - 2) / 4; if (hc < VEG_MIN || hc > 45) continue;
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
    vertexShader: `attribute float aObj; attribute float aTree; varying float vObj; varying float vTree; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      void main(){ vUv = uv; vObj = aObj; vTree = aTree; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; uniform vec4 uClip, uClip2, uBox, uTree, uScan; uniform vec3 uFog, uRose; uniform float uFogD, uCurtain, uTime, uLineW;
      varying float vObj; varying float vTree; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      ${FOG_GLSL}
      ${CLIP_GLSL}
      ${DOTS_GLSL}
      void main(){
        if (clipped(vW)) discard;
        vec3 ph = texture2D(map, vUv).rgb;
        vec3 N = normalize(vN);
        float h = vObj < -1.5 ? (-vObj - 2.0) / 4.0 : vObj < 1.5 ? 0.0 : (vObj - 2.0) / 4.0;
        float green = vObj < -1.5 ? 0.0 : smoothstep(0.0, 0.03, ph.g - max(ph.r, ph.b) * 0.92);
        float tree = smoothstep(2.0, 3.0, h) * green;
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
        // once scanned, the ground and roofs go quiet (most of their colour taken out, a touch lighter and cooler), so the
        // canopy's light is the colour in the picture
        vec3 gq = mix(vec3(dot(ground, vec3(0.2126, 0.7152, 0.0722))), ground, 0.4) * vec3(1.02, 1.02, 1.03) + 0.03;
        vec3 rq = mix(vec3(dot(roof, vec3(0.2126, 0.7152, 0.0722))), roof, 0.35) * vec3(0.96, 0.99, 1.05) + 0.03;
        vec3 lidar = mix(gq, rq, built);
        // under the glowing canopy: deep bush shade, so the tree points read as light against it
        float under = max(tree, vTree);
        // (deeper from far away, where the points are pixel-sized and need it; lighter close up, where they stand apart)
        float mpp = max(fwidth(vW.x), fwidth(vW.z));
        lidar = mix(lidar, vec3(0.07, 0.13, 0.08) * (0.75 + 0.45 * hs), under * mix(0.42, 0.8, smoothstep(0.08, 0.7, mpp)));
        // fine returns off the bare ground: pale and faint (none under the canopy, on roofs or on the water)
        float gd = lidarDots(vW.xz, 0.9, 0.04) * (1.0 - under) * (1.0 - built) * step(0.5, vObj);
        lidar = mix(lidar, vec3(1.0, 0.985, 0.95), gd * 0.2);
        // before the scan has passed the ground is the photo alone
        float s = vW.z - uCurtain;
        float rev = 1.0 - smoothstep(-2.0, 2.0, s);
        vec3 col = mix(mix(ground, roof, built), lidar, rev);
        // the reveal sweep: a fine bright line, and a short afterglow on the ground it has just passed
        float behind = uScan.x - vW.z;
        col += vec3(1.0, 0.97, 0.88) * (scanLine(vW) * 1.0 + uScan.w * step(0.0, behind) * exp(-max(behind, 0.0) / max(uLineW * 14.0, 1.0)) * 0.1);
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
  const pos = new Float32Array(w * h * 3), uv = new Float32Array(w * h * 2), ob = new Float32Array(w * h), tr = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const gi = Math.min(g.w - 1, i * stride), gj = Math.min(g.h - 1, j * stride), k = j * w + i, src = gj * g.w + gi;
    const isTree = g.tree && (g.tree[src] === 1 || (g.built && g.built[src]));
    pos[k * 3] = g.west + (gi + 0.5) * g.cell - E0; pos[k * 3 + 1] = isTree ? g.hgt[src] - (g.obj[src] - 2) / 4 : g.hgt[src]; pos[k * 3 + 2] = N0 - (g.north - (gj + 0.5) * g.cell);
    uv[k * 2] = (gi + 0.5) / g.w; uv[k * 2 + 1] = 1 - (gj + 0.5) / g.h; ob[k] = isTree ? 1 : inRoofMask(g.west + (gi + 0.5) * g.cell, g.north - (gj + 0.5) * g.cell) ? -g.obj[src] : g.obj[src];
    tr[k] = g.tree && g.tree[src] === 1 ? 255 : 0;
  }
  const idx = new Uint32Array((w - 1) * (h - 1) * 6);
  let n = 0;
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aObj', new THREE.BufferAttribute(ob, 1));
  geo.setAttribute('aTree', new THREE.BufferAttribute(tr, 1, true));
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
  // and the other way: a small "building" patch (up to 16 cells) mostly ringed by tree cells is a tree the photo saw as
  // grey (shade, a dark or bare crown). Without this, bush is dotted with grey pillars.
  {
    const seen0 = new Uint8Array(b.length), N8 = [-1, 1, -W0, W0, -W0 - 1, -W0 + 1, W0 - 1, W0 + 1];
    for (let s0 = W0; s0 < b.length - W0; s0++) {
      if (!b[s0] || seen0[s0]) continue;
      const stack = [s0], comp = []; seen0[s0] = 1;
      while (stack.length && comp.length <= 16) { const k = stack.pop(); comp.push(k);
        for (const d of [-1, 1, -W0, W0]) { const n = k + d; if (n < W0 || n >= b.length - W0 || seen0[n] || !b[n]) continue; seen0[n] = 1; stack.push(n); } }
      if (comp.length > 16 || stack.length) { for (const k of stack) seen0[k] = 1; continue; }
      const inComp = new Set(comp); let border = 0, trees = 0;
      for (const k of comp) for (const d of N8) { const n = k + d; if (inComp.has(n)) continue; border++; if (T[n] === 1) trees++; }
      if (border && trees / border >= 0.6) for (const k of comp) { b[k] = 0; T[k] = 1; }
    }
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
    fragmentShader: `uniform sampler2D map; uniform vec4 uClip, uClip2, uBox, uScan; uniform vec3 uFog; uniform float uFogD, uCurtain, uLineW;
      varying float vE; varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      ${FOG_GLSL}
      ${CLIP_GLSL}
      ${DOTS_GLSL}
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
        vec3 photo = wall ? mix(vec3(0.58, 0.56, 0.55), ph, 0.55) : ph * 1.06;
        // once the scan has passed, buildings step back: their colour cooled and quietened, so the glowing trees lead,
        // and every roof carries fine cool returns (the laser's points off the roof), quieter than the trees'
        float l2 = dot(ph, vec3(0.2126, 0.7152, 0.0722));
        vec3 cool = vec3(0.79, 0.84, 0.91) * (0.6 + 0.5 * l2);
        vec3 lid = wall ? mix(vec3(0.60, 0.64, 0.70), ph, 0.3) : mix(ph * 1.02, cool, 0.45);
        float rev = 1.0 - smoothstep(-2.0, 2.0, vW.z - uCurtain);
        vec3 col = mix(photo, lid, rev) * light * ao;
        if (!wall) col = mix(col, vec3(0.86, 0.92, 1.0), lidarDots(vW.xz, 0.8, 0.05) * 0.34 * rev);
        col += vec3(1.0, 0.97, 0.88) * scanLine(vW) * 0.6;
        col = fogit(col, vW);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geo, mat);
}
const rectOf = (g) => new THREE.Vector4(g.west - E0 + g.cell, N0 - g.north + g.cell, g.east - E0 - g.cell, N0 - g.south - g.cell);

// The canopy: fine points through every tree cell the laser returned (crown top from the surface model, the crown's
// height from DSM − DEM), many small ones rather than few big ones. Two draws share one set of points:
//   core: small solid specks, luminous green-gold, warmer the taller the tree, lit a little by the crown's slope to the
//         sun so each crown keeps its shape and height;
//   glow: a share of the crown-top points drawn again as larger soft sprites added onto the picture, so the canopy gives
//         off light. Its strength is evened out for how densely the sprites overlap on screen, so near and far crowns
//         glow alike and dense bush does not burn out to white.
// Both shimmer gently (each point on its own slow beat), brighten as a scan passes, and flare as the first scan reveals
// them. Boats and wharf sheds standing on the water keep a quiet pale point. Budget: ~4 points a tree cell (3 on phones);
// the glow draw re-uses the same buffers through an index, about one crown-top point in four (one in six on phones).
const SUN = [-0.55, 0.62, -0.56];
const CANOPY_GLSL = `attribute vec4 aH; uniform vec4 uClip, uClip2, uTree, uScan, uBox; uniform float uCurtain, uScale, uCell, uTime, uDpr, uMotion, uFogD;
  varying vec3 vC; varying vec3 vW; varying float vSel; varying float vRot; varying float vA;
  ${CLIP_GLSL}
  // luminous canopy colour for a crown's height: soft green low down, green-gold through the middle, warm gold for the tallest
  vec3 glowRamp(float h){
    vec3 c = mix(vec3(0.26, 0.60, 0.24), vec3(0.40, 0.76, 0.26), smoothstep(2.0, 8.0, h));
    c = mix(c, vec3(0.62, 0.86, 0.28), smoothstep(8.0, 17.0, h));
    return mix(c, vec3(0.96, 0.84, 0.36), smoothstep(17.0, 30.0, h));
  }
  float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float rise, flare, shimmer, lit, fr;
  vec3 canopyPlace(){
    vec3 p = position;
    // the first scan raises each tree from the ground as it passes
    rise = 1.0 - smoothstep(-160.0, 0.0, p.z - uCurtain);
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
    // the reveal: points flare as the line uncovers them and settle behind it
    float behind = uCurtain - p.z;
    flare = uScan.w * step(0.0, behind) * exp(-max(behind, 0.0) / 380.0) * 1.4;
    // later passes: a soft band of extra light travelling across
    float d = (p.z - uScan.x) / max(uScan.y, 0.5);
    flare += uScan.z * exp(-d * d) * (1.0 - uScan.w);
    // a gentle shimmer, each point on its own slow beat
    float ph = h1(position.xz);
    shimmer = 1.0 + uMotion * 0.13 * sin(uTime * (0.7 + ph * 0.9) + ph * 6.283);
    lit = 0.72 + 0.42 * aH.w;
    fr = aH.x / max(aH.y, 1.0);
    vRot = fract(aH.w * 17.0);
    return p;
  }`;
function buildCanopy(g, clipFrom, per, size, glowEvery, skip = []) {
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const W = g.w, H = g.hgt, sl = Math.hypot(...SUN);
  // two runs: cells outside any finer tile first, then the cells a finer tile will draw. Once the finer tiles have
  // loaded, trim() stops drawing the second run (the shader clips those points anyway), so they cost nothing after that.
  // Counted first, then written straight into typed arrays (a phone has little memory to spare for a few million points).
  const inner = (x0, z0) => skip.some((r) => x0 > r.x + g.cell && x0 < r.z - g.cell && z0 > r.y + g.cell && z0 < r.w - g.cell);
  const cellAt = (i, j) => [g.west + (i + 0.5) * g.cell - E0, N0 - (g.north - (j + 0.5) * g.cell)];
  const cnt = [0, 0];
  for (let j = 1; j < g.h - 1; j++) for (let i = 1; i < W - 1; i++) {
    const cls = g.tree[j * W + i]; if (!cls || cls === 3) continue;
    cnt[inner(...cellAt(i, j)) ? 1 : 0] += cls === 2 ? 2 : per;
  }
  const n0 = cnt[0], N = cnt[0] + cnt[1];
  const P = new Float32Array(N * 3), A = new Float32Array(N * 4), Gi = [new Uint32Array(cnt[0]), new Uint32Array(cnt[1])];
  const at = [0, n0], gn = [0, 0];
  for (let j = 1; j < g.h - 1; j++) for (let i = 1; i < W - 1; i++) {
    const k = j * W + i, cls = g.tree[k]; if (!cls || cls === 3) continue;
    const hc = (g.obj[k] - 2) / 4;
    const [x0, z0] = cellAt(i, j), top = H[k], run = inner(x0, z0) ? 1 : 0;
    // crown surface normal from the surface heights around it
    const nx = -(H[k + 1] - H[k - 1]) / (2 * g.cell), nz = -(H[k + W] - H[k - W]) / (2 * g.cell), nl = Math.hypot(nx, 1, nz);
    const lam = Math.max(0, (nx * SUN[0] + SUN[1] + nz * SUN[2]) / (nl * sl));
    const n = cls === 2 ? 2 : per;
    for (let L = 0; L < n; L++) {
      const r1 = hash(i * 7 + L, j * 3 - L), r2 = hash(j * 5 + L * 11, i + L * 3), r3 = hash(i + L * 17, j * 13 + L);
      // most points sit in the top metre or two of the crown; a few go deeper for depth
      const depth = cls === 2 ? 0 : Math.min(hc * 0.7, r3 < 0.6 ? r3 * 2.2 : (r3 - 0.6) * hc * 1.6);
      const f = 1 - depth / Math.max(hc, 1), q = at[run]++;
      if (cls !== 2 && f > 0.6 && hash(i * 13 + L * 5, j * 7 + L) < 1 / glowEvery) Gi[run][gn[run]++] = q;
      P[q * 3] = x0 + (r1 - 0.5) * g.cell * 1.05; P[q * 3 + 1] = top - depth; P[q * 3 + 2] = z0 + (r2 - 0.5) * g.cell * 1.05;
      A[q * 4] = hc * f; A[q * 4 + 1] = cls === 2 ? -1 : hc; A[q * 4 + 2] = f; A[q * 4 + 3] = lam * (0.9 + 0.2 * hash(i * 3 + L, j * 5));
    }
  }
  const g0n = gn[0], G = new Uint32Array(gn[0] + gn[1]); G.set(Gi[0].subarray(0, gn[0])); G.set(Gi[1].subarray(0, gn[1]), gn[0]);
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(P, 3), aH = new THREE.BufferAttribute(A, 4);
  geo.setAttribute('position', pos); geo.setAttribute('aH', aH);
  geo.computeBoundingSphere();
  const clipU = () => ({ uClip: clipFrom ? clipFrom.userData.clip : { value: new THREE.Vector4() }, uClip2: clipFrom ? clipFrom.userData.clip2 : { value: new THREE.Vector4() } });
  const core = new THREE.ShaderMaterial({
    transparent: false, depthWrite: true,
    uniforms: { ...shared, ...clipU(), uCell: { value: size }, uSpace: { value: g.cell / Math.sqrt(per) } },
    vertexShader: `${CANOPY_GLSL}
      uniform float uSpace;
      void main(){
        if (clipped(position)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        vec3 p = canopyPlace();
        // luminous: the key's colour for the crown's height, brightest at the crown's top, darker deeper in
        vec3 c = glowRamp(aH.y) * mix(0.26, 1.0, pow(aH.z, 1.8)) * lit;
        c *= shimmer * (1.0 + 0.75 * flare);
        // the one tree: its own points a touch brighter; everything else steps back a little as we come down to it
        c = mix(c * (1.0 - uTree.w * 0.18), glowRamp(aH.y) * mix(0.5, 1.08, fr) * lit * shimmer * 1.18, vSel);
        vC = aH.y < 0.0 ? vec3(0.86, 0.89, 0.93) : c;
        vec4 mv = viewMatrix * vec4(p, 1.0); vW = p;
        // far away, keep a share of the points so each still reads as a lit point with a little shade between
        float keep = clamp(uSpace * uScale / -mv.z / 2.4, 0.5, 1.0);
        if (vSel < 0.5 && h1(position.zx * 1.37 + 0.5) > keep) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        vC *= mix(1.0, 1.15, 1.0 - keep);
        gl_Position = projectionMatrix * mv;
        // a small, nearly constant world size, held between 1.8 and 3.4 CSS pixels whatever the screen's density
        float sz = uCell * uScale / -mv.z * mix(0.8, 1.0, aH.z);
        gl_PointSize = rise < 0.01 ? 0.0 : clamp(sz, 1.4 * uDpr, 3.4 * uDpr);
      }`,
    fragmentShader: `uniform vec3 uFog; uniform float uFogD; uniform vec4 uBox; varying vec3 vC; varying vec3 vW; varying float vSel; varying float vRot;
      ${FOG_GLSL}
      void main(){
        // a square-ish speck, turned a little per point, a little hotter at its middle
        vec2 d = gl_PointCoord - 0.5; float c = cos(vRot * 1.2), s = sin(vRot * 1.2); d = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
        float q = max(abs(d.x), abs(d.y)) * 0.75 + length(d) * 0.25;
        if (q > 0.5) discard;
        vec3 col = vC * (1.22 - smoothstep(0.05, 0.5, q) * 0.5);
        col = fogit(col, vW);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // glow points per square metre, for evening out the overlap of the soft sprites
  const dens = (per / glowEvery) * 0.55 / (g.cell * g.cell);
  const glow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, ...clipU(), uCell: { value: size }, uDens: { value: dens }, uGlowMin: { value: phone() ? 3.5 : 4.5 } },
    vertexShader: `${CANOPY_GLSL}
      uniform float uDens, uGlowMin;
      void main(){
        if (clipped(position) || aH.y < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        vec3 p = canopyPlace();
        vec4 mv = viewMatrix * vec4(p, 1.0); vW = p;
        gl_Position = projectionMatrix * mv;
        float pxm = uScale / -mv.z;                       // device pixels per metre at this point
        float core = clamp(uCell * pxm, 1.4 * uDpr, 3.4 * uDpr);
        float s = clamp(core * 2.8, uGlowMin * uDpr, 16.0 * uDpr);
        gl_PointSize = rise < 0.01 ? 0.0 : s;
        // how many sprites overlap one pixel here, so the summed glow stays about the same near and far
        float overlap = max(uDens / (pxm * pxm) * s * s * 0.32, 1.0);
        float dist = length(cameraPosition - p);
        float f = 1.0 - exp(-dist * uFogD);
        vec2 e2 = min(p.xz - uBox.xy, uBox.zw - p.xz);
        float edge = 1.0 - smoothstep(0.0, 380.0, min(e2.x, e2.y));
        float clear = 1.0 - clamp(max((f - 0.22) * 1.5, edge), 0.0, 1.0);
        float b = pow(aH.z, 2.0) * lit * shimmer * (1.0 + 1.3 * flare) * (1.0 + vSel * 0.6) * (1.0 - uTree.w * 0.2 * (1.0 - vSel));
        vA = clamp(0.15 / overlap, 0.0, 0.16) * b * clear;
        if (vA < 0.004) gl_PointSize = 0.0;          // too faint to see: not drawn at all
        vC = glowRamp(aH.y) * vec3(0.92, 1.0, 0.7);
      }`,
    fragmentShader: `varying vec3 vC; varying float vA;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0;
        if (r2 > 1.0) discard;
        float a = exp(-r2 * 3.2) - 0.04;
        gl_FragColor = vec4(vC, vA * max(a, 0.0));
        #include <colorspace_fragment>
      }`,
  });
  const ptsCore = new THREE.Points(geo, core); ptsCore.frustumCulled = false;
  const ggeo = new THREE.BufferGeometry(); ggeo.setAttribute('position', pos); ggeo.setAttribute('aH', aH); ggeo.setIndex(new THREE.BufferAttribute(G, 1));
  const ptsGlow = new THREE.Points(ggeo, glow); ptsGlow.frustumCulled = false; ptsGlow.renderOrder = 3;
  const group = new THREE.Group(); group.add(ptsCore, ptsGlow);
  group.userData.count = { core: N, glow: G.length };
  group.userData.trim = () => { geo.setDrawRange(0, n0); ggeo.setDrawRange(0, g0n); group.userData.count = { core: n0, glow: g0n }; };
  return group;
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
  points.ov = buildCanopy(g0, terrain.ov.material, phone() ? 3 : 4, 1.9, phone() ? 6 : 4, [rectOf(meta.grids.dt), rectOf(meta.grids.ct)]); scene.add(points.ov);
  water = buildWater(); scene.add(water);
  resize(); ready = true; dirty = true; curtainT0 = performance.now();
  // the rest streams in behind the first picture: the Domain and Parnell, the city at 2 m, then the tree at 1 m
  const detail = (async () => {
    const [gd, pd] = await Promise.all([loadGrid('dt'), loadPhoto('dt.webp', true)]);
    gd.tree = classify(gd, pd.px); gd.built = markBuilt(gd, [meta.grids.tr]);
    terrain.dt = buildTerrain(gd, pd.tex, phone() ? 2 : 1); scene.add(terrain.dt); blocks.dt = buildBlocks(gd, pd.tex, terrain.dt.material); scene.add(blocks.dt); terrain.ov.material.userData.clip.value.copy(rectOf(gd));
    points.dt = buildCanopy(gd, terrain.dt.material, phone() ? 3 : 4, 1.1, phone() ? 6 : 4, [rectOf(meta.grids.tr)]); scene.add(points.dt); dirty = true;
    const [gc, pc] = await Promise.all([loadGrid('ct'), loadPhoto('ct.webp', true)]);
    gc.tree = classify(gc, pc.px); gc.built = markBuilt(gc);
    terrain.ct = buildTerrain(gc, pc.tex, phone() ? 2 : 1); scene.add(terrain.ct); blocks.ct = buildBlocks(gc, pc.tex, terrain.ct.material); scene.add(blocks.ct); terrain.ov.material.userData.clip2.value.copy(rectOf(gc));
    points.ct = buildCanopy(gc, null, phone() ? 3 : 4, 1.1, phone() ? 6 : 4); scene.add(points.ct); points.ov.userData.trim(); dirty = true;
    const [gt, pt] = await Promise.all([loadGrid('tr'), loadPhoto('tr.webp', true)]);
    gt.tree = classify(gt, pt.px); gt.built = markBuilt(gt);
    terrain.tr = buildTerrain(gt, pt.tex, 1); scene.add(terrain.tr); blocks.tr = buildBlocks(gt, pt.tex, terrain.tr.material); scene.add(blocks.tr); terrain.dt.material.userData.clip.value.copy(rectOf(gt));
    points.tr = buildCanopy(gt, null, 14, 0.42, 5); scene.add(points.tr); points.dt.userData.trim();
    points.trunk = buildTrunk(); scene.add(points.trunk); dirty = true;
    if (!EMBED) explainer = createExplainer({ scene, meta, E0, N0, stage, reduced, still: PULSE, embed: EMBED, dpr: shared.uDpr.value });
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
let slow = false, slowN = 0, lastT = 0, xpLive = false, scanT0 = 0;
const SCAN_EVERY = 14, SCAN_RUN = 6.5;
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
    // on a phone there is room for one panel: near the tree the lab's panel steps aside for the tree's notes (scrolling
    // on brings the tools; scrolling back brings the panel back)
    const ph = phone();
    if (title) { const o = ph ? 1 - smooth(range(p, 0.76, 0.84)) : 1; title.style.opacity = String(o); title.style.visibility = o > 0.01 ? 'visible' : 'hidden'; }
    if (tail) { const s = smooth(ph ? range(p, 0.84, 0.92) : range(p, 0.8, 0.94)); tail.style.opacity = String(s); tail.style.visibility = s > 0.01 ? 'visible' : 'hidden'; tail.style.transform = `translate3d(0, ${(1 - s) * 14}px, 0)`; }
    const k = keyAt(Math.min(p + 0.12, 1)).A.id;
    if (k !== curKey) { curKey = k; stage.dataset.beat = k; }
  }
  if (!ready) return;
  if (window.stillReady) return;
  const animate = STILL === null && ((!reduced && onScreen && !slow) || (curtain > 0 && curtain < 1) || xpLive);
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
  // the scan. First the reveal: a fine bright line crosses the survey north to south and the points flare as it uncovers
  // them. After that, while the picture idles, a soft band of extra light passes over the canopy every SCAN_EVERY seconds,
  // across whatever is in view (so it reads the same high over the city and down at the tree). Less motion: no passes.
  const sc = shared.uScan.value;
  shared.uLineW.value = clamp(c.dist * 0.0032, 0.2, 14);
  if (curtain > 0 && curtain < 1) { sc.set(shared.uCurtain.value, 40, 0, 1); scanT0 = time + 2500; }
  else {
    const k = SCAN !== null ? SCAN : reduced || STILL !== null || time < scanT0 ? -1 : (((time - scanT0) / 1000) % SCAN_EVERY) / SCAN_RUN;
    const span = Math.max(70, c.dist * 1.1);
    if (k >= 0 && k <= 1) sc.set(c.look[2] - span + 2 * span * k, span * 0.12, Math.sin(Math.PI * k) * 0.75, 0); else sc.set(-99999, 40, 0, 0);
  }
  // the one tree, picked out from its neighbours once we are on our way down to it
  const tw = smooth(range(p, 0.6, 0.86)); shared.uTree.value.set(meta.places.tree.e - E0, N0 - meta.places.tree.n, meta.tree.crownWidth * 0.62, tw);
  // the explainer at the tree (lidar-explainer.js): placed for this frame's camera
  xpLive = explainer ? explainer.update(p, time, camera, W, H) : false;
  const r0 = performance.now();
  renderer.render(scene, camera);
  // a device that needs more than ~45 ms a frame keeps the picture but drops the water's idle motion
  if (!moved) { slowN = performance.now() - r0 > 45 || (lastT && time - lastT > 70) ? slowN + 1 : Math.max(0, slowN - 1); if (slowN > 6) slow = true; }
  lastT = time;
  dirty = false;
  if (!stage.classList.contains('is-live')) { stage.classList.add('is-live'); }
  if (readout) readout.textContent = `${Math.abs(lat(c.look[0], c.look[2])).toFixed(4)}° S  ${lon(c.look[0], c.look[2]).toFixed(4)}° E  ·  ${Math.round(camera.position.y)} m up  ·  heading ${String(Math.round((360 - c.az + 360) % 360)).padStart(3, '0')}°`;
}

// for checks: what one frame costs (draw calls, triangles, points) and how many canopy points were built
window.__flightStats = () => renderer && {
  calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points,
  canopy: Object.fromEntries(Object.entries(points).filter(([, g]) => g.userData.count).map(([k, g]) => [k, g.userData.count])),
  dpr: shared.uDpr.value, webgl2: renderer.capabilities.isWebGL2, antialias: renderer.getContextAttributes().antialias,
};

// ── go ────────────────────────────────────────────────────────────────────────────────────────────────────────────
// ?still=<0..1> holds the flight at that point, with every tile loaded, for checks and posters (?poster hides the words)
if (STILL !== null) {
  document.documentElement.classList.add('is-stillshot'); if (POSTER) document.documentElement.classList.add('is-poster');
  history.scrollRestoration = 'manual';
  subs.add(update);
  const loop = (t) => { subs.forEach((f) => f(t)); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  const place = () => { const top = stage.getBoundingClientRect().top + scrollY; scrollTo({ top: top + STILL * (stage.offsetHeight - innerHeight), behavior: 'instant' }); };
  stage.classList.add('is-js'); window.flightReady = true; document.documentElement.classList.add('js');
  if (!EMBED) wireAbout(stage);
  place();
  start().then(() => { place(); lastKey = ''; dirty = true; setTimeout(() => { window.stillReady = true; }, 900); })
    .catch((e) => { console.warn('LiDAR flight fell back to its still:', e); stage.classList.add('is-still'); window.stillReady = true; });
} else {
  if (!EMBED) startScroll(); else { const loop = (t) => { subs.forEach((f) => f(t)); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  subs.add(update);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }, { rootMargin: '100px' }).observe(stage);
  stage.classList.add('is-js'); window.flightReady = true; document.documentElement.classList.add('js');
  if (!EMBED) wireAbout(stage);
  start().catch((e) => { console.warn('LiDAR flight fell back to its still:', e); stage.classList.add('is-still'); ready = false; });
}
addEventListener('resize', () => { resize(); lastKey = ''; });

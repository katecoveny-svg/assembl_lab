// assembl lab · Auckland fireworks: the city at night. Built from the same baked open data as /auckland/live/ (LINZ
// heights, Auckland Council aerial photos via LINZ, OSM outlines and street map; see ../live/SOURCE.md), with its own
// night materials: lit windows, street glow, a floodlit Sky Tower, a star field and a harbour that mirrors the scene.
// Every surface is also lit by the fireworks themselves (uFlash*: the brightest bursts in the air right now).
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { WM, HM, X0, Z0, LAND_MIN } from './terrain.mjs';
import { TOWER } from './spots.mjs';
import { LANDMARKS, bridgeDeckAt } from '../live/landmarks-data.mjs';

export const FLASHES = 6;
const NOISE = `
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p*=2.03; a*=0.5; } return s; }`;
// light from the bursts: inverse-square with a soft core, coloured
const FLASH = `
uniform vec3 uFlashPos[${FLASHES}]; uniform vec3 uFlashCol[${FLASHES}];
vec3 flashLight(vec3 p, vec3 n) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < ${FLASHES}; i++) { vec3 d = uFlashPos[i] - p; float r2 = dot(d, d); s += uFlashCol[i] * (0.35 + 0.65 * max(0.0, dot(n, d * inversesqrt(r2 + 1.0)))) * 26000.0 / (r2 + 26000.0); }
  return s;
}`;
const LINZ = `
uniform sampler2D uOv; uniform float uHasOv; uniform sampler2D uCt; uniform float uHasCt;
float linzEdge(vec2 uv, float f) { vec2 e = min(uv, 1.0 - uv); return smoothstep(0.0, f, min(e.x, e.y)); }
vec4 linzPhoto(vec2 xz) {
  vec4 o = vec4(0.0);
  vec2 ou = vec2((xz.x + 2996.0) / 3400.0, (xz.y + 1097.0) / 3400.0);
  if (uHasOv > 0.5 && min(ou.x, ou.y) > 0.0 && max(ou.x, ou.y) < 1.0) { o = vec4(texture2D(uOv, vec2(ou.x, 1.0 - ou.y)).rgb, linzEdge(ou, 0.06)); }
  vec2 cu = vec2((xz.x + 2796.0) / 1250.0, (xz.y + 446.0) / 1250.0);
  if (uHasCt > 0.5 && min(cu.x, cu.y) > 0.0 && max(cu.x, cu.y) < 1.0) { float w = linzEdge(cu, 0.08); o = vec4(mix(o.rgb, texture2D(uCt, vec2(cu.x, 1.0 - cu.y)).rgb, w), max(o.a, w)); }
  float present = smoothstep(.004, .018, max(o.r, max(o.g, o.b)));
  return vec4(o.rgb, o.a * present);
}`;

// a tileable map of wave slopes: many small sine waves with whole-number wave counts, summed (r = dh/dx, g = dh/dz)
function waveMap(size = 256) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const waves = []; for (let i = 0; i < 46; i++) { const kx = Math.round((rnd() - 0.5) * 22), kz = Math.round((rnd() - 0.5) * 22); if (!kx && !kz) continue; waves.push([kx, kz, rnd() * 6.283, 1 / Math.pow(Math.hypot(kx, kz), 0.35)]); }
  const sx = new Float32Array(size * size), sz = new Float32Array(size * size); let max = 0;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { let a = 0, b = 0; for (const [kx, kz, ph, amp] of waves) { const c = Math.cos((kx * i + kz * j) / size * 6.283185 + ph) * amp; a += c * kx; b += c * kz; } sx[j * size + i] = a; sz[j * size + i] = b; max = Math.max(max, Math.abs(a), Math.abs(b)); }
  const d = new Uint8Array(size * size * 4); for (let i = 0; i < size * size; i++) { d[i * 4] = 127.5 + sx[i] / max * 127.5; d[i * 4 + 1] = 127.5 + sz[i] / max * 127.5; d[i * 4 + 3] = 255; }
  const t = new T.DataTexture(d, size, size, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export function createCity({ renderer, scene, terrain, phone = false, reflect = true }) {
  const flash = { uFlashPos: { value: Array.from({ length: FLASHES }, () => new T.Vector3(0, -9999, 0)) }, uFlashCol: { value: Array.from({ length: FLASHES }, () => new T.Vector3()) } };
  // the shells still burning in the air (slower to fade than the flash of the break): their glitter path on the water
  const glade = { uGladePos: { value: Array.from({ length: FLASHES }, () => new T.Vector3(0, -9999, 0)) }, uGladeCol: { value: Array.from({ length: FLASHES }, () => new T.Vector3()) } };
  const uTime = { value: 0 }, uCloud = { value: 0.2 }, uGlow = { value: new T.Vector3() }, uTower = { value: new T.Vector3(1, 0.9, 0.88) };
  const aniso = Math.min(phone ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const load = (url, slot, flag) => new T.TextureLoader().load(url, (t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; slot.value = t; flag.value = 1; }, undefined, () => {});
  const ov = { value: null }, hasOv = { value: 0 }, ct = { value: null }, hasCt = { value: 0 };
  load('/landing/' + (phone ? 'ov-1k.webp' : 'ov-2k.webp'), ov, hasOv); if (!phone) load('/landing/ct.webp', ct, hasCt);
  const DATA = new URL('../live/data/', import.meta.url).href;
  const lights = new T.TextureLoader().load(DATA + 'ground-lights.webp'); lights.anisotropy = aniso;
  const map = new T.Texture(terrain.image); map.colorSpace = T.SRGBColorSpace; map.anisotropy = aniso; map.needsUpdate = true;

  // ------------------------------------------------------------------------------------------ sky: stars, a low city glow, cloud
  const sky = new T.Mesh(new T.SphereGeometry(120000, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime, uCloud, uGlow, uCity: { value: new T.Vector3(-1900, 0, 100) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; uniform float uTime; uniform float uCloud; uniform vec3 uGlow; uniform vec3 uCity; ${NOISE}
      float starLayer(vec3 d, float scale, float density) {
        // cells on a cube map: stable stars with no polar pinch
        vec3 a = abs(d); vec2 uv; float face;
        if (a.x > a.y && a.x > a.z) { uv = d.yz / a.x; face = d.x > 0.0 ? 1.0 : 2.0; } else if (a.y > a.z) { uv = d.xz / a.y; face = d.y > 0.0 ? 3.0 : 4.0; } else { uv = d.xy / a.z; face = d.z > 0.0 ? 5.0 : 6.0; }
        vec2 g = uv * scale, id = floor(g) + face * 71.0; vec2 f = fract(g) - 0.5;
        float h = hash12(id); if (h > density) return 0.0;
        vec2 o = vec2(hash12(id + 3.1), hash12(id + 7.7)) - 0.5; float r = length(f - o * 0.7);
        float mag = pow(hash12(id + 11.3), 6.0) * 1.6 + 0.12;
        return mag * 0.7 * (1.0 - smoothstep(0.0, 0.045, r)) * (0.82 + 0.18 * sin(uTime * (1.5 + h * 30.0) + h * 90.0));
      }
      void main(){
        vec3 d = normalize(vD); float h = d.y;
        // deep night: near-black blue-plum overhead, a warm sodium-and-LED glow low over the city
        // a long-exposure night: deep blue overhead, a clear blue-grey band low over the harbour, no brown haze
        vec3 zen = vec3(0.0018, 0.0036, 0.011), hor = vec3(0.012, 0.022, 0.045);
        vec3 c = mix(hor, zen, pow(clamp(h, 0.0, 1.0), 0.38));
        c += vec3(0.02, 0.028, 0.045) * exp(-max(h, 0.0) * 9.0);
        // the city centre's own dome of light, seen from wherever you stand
        vec3 toCity = uCity - cameraPosition; float cd = length(toCity.xz); vec2 cdir = toCity.xz / max(cd, 1.0);
        float az = max(0.0, dot(normalize(d.xz + vec2(0.0001)), cdir)); float dome = pow(az, 6.0 + cd * 0.004) * exp(-max(h, 0.0) * (5.0 + cd * 0.0012)) * (4000.0 / (cd + 4000.0));
        c += vec3(0.07, 0.065, 0.075) * dome;
        float st = starLayer(d, 70.0, 0.16) * 0.8 + starLayer(d, 170.0, 0.14) * 0.35;
        // the Milky Way: a soft band, high in the summer sky
        float band = exp(-pow(dot(d, normalize(vec3(0.42, 0.55, -0.72))), 2.0) * 9.0);
        c += vec3(0.010, 0.011, 0.016) * band * (0.5 + fbm(d.xz * 9.0 + d.y * 4.0));
        st *= (1.0 + band * 0.8) * (1.0 - min(1.0, dome * 1.6));
        // cloud: thin stratocumulus drifting, lit from below by the city and by the bursts
        vec2 cp = d.xz / max(0.06, h) * 0.9 + vec2(uTime * 0.004, uTime * 0.002);
        float cl = smoothstep(1.0 - uCloud * 0.95, 1.25 - uCloud * 0.55, fbm(cp) * 0.75 + fbm(cp * 2.7) * 0.4) * smoothstep(0.0, 0.12, h);
        vec3 cloudCol = vec3(0.028, 0.022, 0.025) * (0.5 + exp(-h * 3.0)) + uGlow * 0.05 * (0.4 + exp(-h * 2.0));
        c = mix(c + vec3(0.92, 0.95, 1.0) * st * smoothstep(-0.01, 0.1, h), cloudCol, cl * 0.92);
        c += uGlow * 0.004 * (1.0 - cl) * exp(-max(h, 0.0) * 2.0);
        gl_FragColor = vec4(c, 1.0);
      }` }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  // ------------------------------------------------------------------------------------------ ground
  const stride = phone ? 2 : 1, sx = Math.floor((terrain.GW - 1) / stride), sz = Math.floor((terrain.GH - 1) / stride);
  const gGeo = new T.PlaneGeometry(WM, HM, sx, sz); gGeo.rotateX(-Math.PI / 2); gGeo.translate(X0 + WM / 2, 0, Z0 + HM / 2);
  { const p = gGeo.attributes.position; for (let j = 0; j <= sz; j++) for (let i = 0; i <= sx; i++) p.setY(j * (sx + 1) + i, Math.max(LAND_MIN, terrain.rawH(i * stride, j * stride))); gGeo.computeVertexNormals(); }
  const ground = new T.Mesh(gGeo, new T.ShaderMaterial({
    uniforms: { uMap: { value: map }, uLights: { value: lights }, uOv: ov, uHasOv: hasOv, uCt: ct, uHasCt: hasCt, ...flash },
    vertexShader: 'varying vec2 vUv; varying vec3 vW; varying vec3 vN; void main(){ vUv = uv; vN = normal; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vW; varying vec3 vN; uniform sampler2D uMap; uniform sampler2D uLights; ${NOISE} ${LINZ} ${FLASH}
      void main(){
        vec4 base = texture2D(uMap, vUv); if (base.a < 0.5) discard;
        vec3 col = base.rgb * (0.86 + 0.28 * fbm(vW.xz / 3.5));
        vec4 ph = linzPhoto(vW.xz); col = mix(col, ph.rgb, ph.a);
        vec3 n = normalize(vN);
        // moonless night: a little sky light, plus whatever the bursts throw down
        vec3 lit = col * (vec3(0.010, 0.012, 0.02) + flashLight(vW, n) * 0.5);
        // street lights from the OSM road map: the lamp line itself, and a pool of light around it
        float road = texture2D(uLights, vUv).r, pool = texture2D(uLights, vUv, 2.5).r, wide = texture2D(uLights, vUv, 4.5).r;
        vec3 lamp = mix(vec3(1.0, 0.58, 0.24), vec3(0.95, 0.86, 0.72), step(0.55, hash12(floor(vW.xz / 160.0))));
        // lamps are points along the road, not a painted line
        float bead = smoothstep(0.55, 1.0, vnoise(vW.xz / 9.0)); float hsharp0 = clamp(1.2 - (fwidth(vW.x) + fwidth(vW.z)) / 9.0, 0.0, 1.0);
        lit += lamp * road * mix(0.34, 0.25 + 1.6 * bead, hsharp0) * 0.5;
        lit += col * lamp * pool * 0.5 + lamp * pool * 0.03 + lamp * wide * 0.012;
        // houses: sparse warm windows where streets are close
        vec2 hc = floor(vW.xz / 11.0); float hh = hash12(hc);
        vec2 hf = fract(vW.xz / 11.0) - 0.5 - (vec2(hash12(hc + 5.0), hash12(hc + 9.0)) - 0.5) * 0.6;
        float hpx = fwidth(vW.x / 11.0) + fwidth(vW.z / 11.0); float hsharp = clamp(1.2 - hpx * 1.4, 0.0, 1.0);
        lit += vec3(1.0, 0.7, 0.4) * mix(wide * 0.035, step(1.0 - wide * 0.5, hh) * (1.0 - smoothstep(0.02, 0.16, length(hf))) * 1.3, hsharp) * (1.0 - road);
        gl_FragColor = vec4(lit, 1.0);
      }` }));
  ground.name = 'ground_LINZ_heights'; scene.add(ground);

  // ------------------------------------------------------------------------------------------ buildings (OSM outlines and heights)
  const P = [], N = [], C = [], F = [], I = []; let vtx = 0, srcIndex = 0;
  const pushV = (x, y, z, nx, ny, nz, c, fu, fv, seed) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(c[0], c[1], c[2]); F.push(fu, fv, seed); return vtx++; };
  const WALLS = ['#a29989', '#a78e6b', '#865c4a', '#c2bbb1', '#858e91', '#8f8674', '#afa497', '#697176'].map((c) => new T.Color(c).toArray());
  const TOWERS = ['#556775', '#6d8792', '#a49b8b', '#414f59', '#808d87', '#ada799'].map((c) => new T.Color(c).toArray());
  for (const b of terrain.buildings) {
    const seed = (++srcIndex * 0.61803) % 1, { pts, h, mh, g } = b, n = pts.length;
    const bx = (b.minX + b.maxX) / 2, bz = (b.minZ + b.maxZ) / 2;
    if (b.tier === 1 && phone && !(bx > -2540 && bx < -1180 && bz > -550 && bz < 210)) continue;
    if (Math.hypot(bx - TOWER.x, bz - TOWER.z) < 14 && h > 100) continue; // the tower is modelled from its own parts
    const wall = (h > 40 ? TOWERS : WALLS)[Math.floor(seed * 997) % (h > 40 ? TOWERS.length : WALLS.length)];
    const y0 = g + mh - (mh > 0 ? 0 : 2), y1 = g + h;
    let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], c = pts[(i + 1) % n]; area += a[0] * c[1] - c[0] * a[1]; }
    const sgn = area > 0 ? 1 : -1, fz = Math.floor(h) + seed * 0.99;
    for (let i = 0; i < n; i++) {
      const a = pts[i], c = pts[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.3) continue;
      const nx = (dz / L) * sgn, nz = (-dx / L) * sgn;
      const v0 = pushV(a[0], y0, a[1], nx, 0, nz, wall, 0, y0 - g, fz), v1 = pushV(c[0], y0, c[1], nx, 0, nz, wall, L, y0 - g, fz);
      const v2 = pushV(c[0], y1, c[1], nx, 0, nz, wall, L, h, fz), v3 = pushV(a[0], y1, a[1], nx, 0, nz, wall, 0, h, fz);
      if (sgn > 0) I.push(v0, v2, v1, v0, v3, v2); else I.push(v0, v1, v2, v0, v2, v3);
    }
    const tri = T.ShapeUtils.triangulateShape(pts.map(([x, z]) => new T.Vector2(x, z)), []), base = vtx;
    for (const [x, z] of pts) pushV(x, y1, z, 0, 1, 0, [0.2, 0.2, 0.2], x, z, -1);
    for (const t of tri) { const [a, c, d] = t.map((q) => pts[q]), up = (c[1] - a[1]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[1] - a[1]); if (up > 0) I.push(base + t[0], base + t[1], base + t[2]); else I.push(base + t[0], base + t[2], base + t[1]); }
  }
  const bGeo = new T.BufferGeometry();
  bGeo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); bGeo.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  bGeo.setAttribute('color', new T.Float32BufferAttribute(C, 3)); bGeo.setAttribute('facade', new T.Float32BufferAttribute(F, 3)); bGeo.setIndex(I);
  const buildings = new T.Mesh(bGeo, new T.ShaderMaterial({
    uniforms: { uOv: ov, uHasOv: hasOv, uCt: ct, uHasCt: hasCt, ...flash },
    vertexShader: `attribute vec3 color; attribute vec3 facade; varying vec3 vC; varying vec3 vF; varying vec3 vW; varying vec3 vN; varying float vDist;
      void main(){ vC = color; vF = facade; vN = normal; vW = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying vec3 vF; varying vec3 vW; varying vec3 vN; varying float vDist; ${NOISE} ${LINZ} ${FLASH}
      void main(){
        vec3 n = normalize(vN); vec3 fl = flashLight(vW, n); fl = fl / (1.0 + max(fl.r, max(fl.g, fl.b)) * 0.9); // near the tower the flash saturates gently, never paints a wall white
        if (vF.z < 0.0) { // roof: the aerial photo where we have it, dark otherwise
          vec4 ph = linzPhoto(vW.xz); vec3 col = mix(vec3(0.2), ph.rgb, ph.a);
          gl_FragColor = vec4(col * (vec3(0.010, 0.012, 0.02) + fl * 0.5), 1.0); return;
        }
        float hgt = floor(vF.z), seed = fract(vF.z);
        // windows: 3.4 m bays, 3.6 m floors (offices) or 3 m (low buildings); some floors and some whole buildings are dark
        float bayW = hgt > 40.0 ? 3.2 : 3.6, flH = hgt > 40.0 ? 3.8 : 3.0;
        vec2 g = vec2(vF.x / bayW, vF.y / flH), cell = floor(g), f = fract(g);
        float occupied = mix(0.1, 0.62, pow(hash12(vec2(seed * 91.0, 3.0)), 1.2));          // share of lit windows in this building
        occupied *= hgt > 40.0 ? 1.0 : 0.6;
        float fh = hash12(vec2(cell.y, seed * 57.0));
        float on = max(step(1.0 - occupied, hash12(cell + seed * 113.0)) * step(0.25, fh), step(0.94, fh) * step(40.0, hgt)); // a few floors lit end to end
        float win = smoothstep(0.08, 0.16, f.x) * (1.0 - smoothstep(0.84, 0.92, f.x)) * smoothstep(0.2, 0.3, f.y) * (1.0 - smoothstep(0.76, 0.86, f.y));
        // far away a window is smaller than a pixel: fade to the wall's average glow instead of shimmering
        float px = fwidth(g.x) + fwidth(g.y); float aa = clamp(1.5 - px * 1.25, 0.0, 1.0);
        float lit = mix(occupied * 0.17, on * win, aa) * step(1.5, vF.y) * step(vF.y, hgt - 0.6);
        float warm = hash12(vec2(seed * 31.0, 7.0)); vec3 wc = mix(vec3(1.0, 0.7, 0.38), vec3(0.78, 0.9, 1.0), step(0.5, warm));
        wc = mix(wc, mix(vec3(1.0, 0.86, 0.62), vec3(0.6, 0.8, 1.0), hash12(cell + 3.3)), 0.35); // a few tenants with their own lamps
        wc *= 0.45 + 0.9 * hash12(cell * 1.7 + seed);
        vec3 wall = vC * 0.8;
        // a crown light on the tallest roofs' edges
        float top = smoothstep(hgt - 1.6, hgt - 0.5, vF.y) * step(70.0, hgt) * step(0.6, hash12(vec2(seed, 2.0)));
        float ch = hash12(vec2(seed * 7.0, 5.0)); vec3 crown = ch < 0.6 ? vec3(0.95, 0.92, 0.88) : vec3(1.0, 0.72, 0.42);
        // street light climbing the lowest floors
        float foot = exp(-max(vF.y, 0.0) / 9.0);
        vec3 col = wall * (vec3(0.022, 0.026, 0.04) + vec3(0.14, 0.09, 0.05) * foot + fl * 0.5) + wc * lit * 1.05 + crown * top * 0.45;
        // glass towers pick up the bursts as a sheen
        col += fl * 0.3 * step(40.0, hgt) * (1.0 - lit);
        gl_FragColor = vec4(col, 1.0);
      }` }));
  buildings.name = 'buildings_OSM'; scene.add(buildings);

  // ------------------------------------------------------------------------------------------ Sky Tower (mapped parts; the cone is tapered)
  const tower = new T.Group(); tower.name = 'Sky_Tower'; const landmarks = { loaded: [], failed: [] };
  const towerMat = new T.ShaderMaterial({
    uniforms: { uTower, uTime, ...flash },
    vertexShader: 'attribute float part; varying float vPart; varying vec3 vW; varying vec3 vN; void main(){ vPart = part; vN = normal; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: `varying float vPart; varying vec3 vW; varying vec3 vN; uniform vec3 uTower; uniform float uTime; ${NOISE} ${FLASH}
      void main(){
        vec3 n = normalize(vN); float h = vW.y - ${TOWER.ground.toFixed(1)};
        vec3 fl = flashLight(vW, n);
        vec3 col;
        if (vPart < 0.5) { // concrete shaft, floodlit from the base: brightest low down, falling off up the shaft
          float flood = 0.16 + 0.5 * exp(-h / 70.0) + 0.36 * smoothstep(120.0, 182.0, h);
          float rib = 0.82 + 0.18 * sin(atan(vW.z - ${TOWER.z.toFixed(1)}, vW.x - (${TOWER.x.toFixed(1)})) * 8.0);
          col = vec3(0.78, 0.77, 0.74) * (uTower * flood * rib * 0.8 + fl * 0.35 + 0.012);
        } else if (vPart < 1.5) { // glazed pod floors: warm interior bands
          float band = smoothstep(0.25, 0.4, fract(h / 3.6)) * (1.0 - smoothstep(0.8, 0.95, fract(h / 3.6)));
          float seg = 0.55 + 0.45 * step(0.3, hash12(vec2(floor(atan(vW.z - ${TOWER.z.toFixed(1)}, vW.x - (${TOWER.x.toFixed(1)})) * 14.0), floor(h / 3.6))));
          col = vec3(1.0, 0.8, 0.55) * band * seg * 0.72 + vec3(0.2, 0.26, 0.3) * (fl * 0.8 + 0.02) + uTower * 0.1;
        } else if (vPart < 2.5) { // collars and crown: washed in the tower's colour
          col = vec3(0.8, 0.82, 0.83) * (uTower * 0.41 + fl * 0.4 + 0.015);
        } else { // mast: lattice, lit along its length
          col = vec3(0.86, 0.87, 0.86) * (uTower * 0.7 + fl * 0.4 + 0.02);
        }
        gl_FragColor = vec4(col, 1.0);
      }` });
  const beacon = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([TOWER.x, TOWER.ground + 329, TOWER.z], 3)),
    new T.ShaderMaterial({ uniforms: { uTime }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(2600.0 / -mv.z, 3.0, 14.0); }',
      fragmentShader: 'uniform float uTime; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 5.0) * (0.35 + 0.65 * step(0.5, fract(uTime * 0.5))); gl_FragColor = vec4(vec3(3.0, 0.12, 0.06) * a, a); }' }));
  beacon.frustumCulled = false; tower.add(beacon);
  const partsTower = () => fetch('/auckland/3d/skytower-parts.json').then((r) => r.json()).then((st) => {
    const s = st.scale, toM = (v) => v / s, g0 = (st.ground - 0.018) / s;
    for (const b of st.parts) {
      const span = Math.max(0.5, b.height - b.minHeight), pts = b.points.map(([x, z]) => [toM(x), toM(z)]);
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const isGlass = b.minHeight >= 165 && b.minHeight <= 224 && span >= 4 && span <= 8 && pts.length >= 30 && b.minHeight !== 179;
      const isMast = b.minHeight >= 290 || (b.minHeight === 182 && b.height >= 285), isCollar = !isGlass && !isMast && b.minHeight >= 154;
      const taper = b.roofShape === 'pyramidal' ? 0.22 : 1; // the crown narrows to the mast instead of standing as a drum
      const pos = [], idx = [], n = pts.length;
      for (let i = 0; i < n; i++) { const [x, z] = pts[i]; pos.push(x, g0 + b.minHeight, z, cx + (x - cx) * taper, g0 + b.minHeight + span, cz + (z - cz) * taper); }
      for (let i = 0; i < n; i++) { const a = i * 2, c = ((i + 1) % n) * 2; idx.push(a, a + 1, c, c, a + 1, c + 1); }
      const top = pos.length / 3; pos.push(cx, g0 + b.minHeight + span, cz); for (let i = 0; i < n; i++) idx.push(top, ((i + 1) % n) * 2 + 1, i * 2 + 1);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      g.setAttribute('part', new T.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(isGlass ? 1 : isMast ? 3 : isCollar ? 2 : 0), 1)); g.computeVertexNormals();
      const m = new T.Mesh(g, towerMat); m.material.side = T.DoubleSide; tower.add(m);
    }
  }).catch(() => {});
  scene.add(tower);

  // ------------------------------------------------------------------------------------------ landmark models: Harbour Bridge and Sky Tower
  // The same models and placements as Auckland Live (../live/landmarks-data.mjs, PR #490): the bridge on the axis fitted to
  // the mapped OSM motorway between St Marys Bay and Northcote Point, the tower on its mapped parts. Built in code, not
  // photographs. Here they get night materials: floodlight on the tower, and every burst lights both of them.
  const towerY = TOWER.ground; // the fireworks leave the tower at heights above this ground (spots.mjs)
  const lmUniforms = { uTower, uTime, ...flash };
  const nightMat = (base, kind) => new T.ShaderMaterial({
    uniforms: { ...lmUniforms, uBase: { value: new T.Color(base[0], base[1], base[2]) }, uKind: { value: kind } },
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; varying vec3 vN; uniform vec3 uBase; uniform float uKind; uniform vec3 uTower; uniform float uTime; ${NOISE} ${FLASH}
      void main(){
        vec3 n = normalize(vN); vec3 fl = flashLight(vW, n); float h = vW.y - ${towerY.toFixed(1)}; vec3 col;
        if (uKind < 0.5) {        // tower concrete and ribs: floodlit from the base and under the pod, plus the bursts
          float flood = 0.14 + 0.5 * exp(-h / 70.0) + 0.34 * smoothstep(120.0, 182.0, h) * (1.0 - smoothstep(200.0, 240.0, h)) + 0.22 * smoothstep(240.0, 330.0, h);
          col = uBase * (uTower * flood * (0.29 + 0.44 * max(dot(n,normalize(vec3(-0.7,0.18,0.55))),0.0)) + fl * 0.55 + 0.012);
        } else if (uKind < 1.5) { // pod glazing: warm floors behind glass, and the bursts' sheen on it
          float band = smoothstep(0.25, 0.4, fract(h / 3.6)) * (1.0 - smoothstep(0.8, 0.95, fract(h / 3.6)));
          col = vec3(1.0, 0.8, 0.55) * band * (0.16 + 0.59 * step(0.38, hash12(floor(vec2(atan(n.z,n.x)*12.0,h/3.6))))) + uBase * (fl * 0.9 + 0.03) + uTower * 0.05;
        } else if (uKind < 2.5) { // bridge steel, piers and roadway: night, lamp spill from the deck, and the bursts
          col = uBase * (vec3(0.02, 0.024, 0.034) + vec3(0.16, 0.11, 0.06) * exp(-max(vW.y - 8.0, 0.0) / 26.0) * 0.6 + fl * 0.85);
        } else {                  // aviation beacons
          col = vec3(3.0, 0.12, 0.06) * (0.3 + 0.7 * step(0.5, fract(uTime * 0.5)));
        }
        gl_FragColor = vec4(col, 1.0);
      }` });
  const KIND_OF = (name, key) => /beacon/i.test(name) ? 3 : key === 'bridge' ? 2 : /glass/i.test(name) ? 1 : /mullion/i.test(name) ? 2 : 0;
  (async () => {
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), base = new URL('../live/data/landmarks/', import.meta.url).href;
      await Promise.all(Object.entries(LANDMARKS).map(async ([key, spec]) => {
        try {
          const g = await loader.loadAsync(base + spec.file), root = g.scene; root.name = spec.name;
          root.position.set(spec.x, key === 'bridge' ? 0 : towerY, spec.z); root.rotation.y = spec.rotY;
          root.traverse((o) => { if (!o.isMesh || !o.material) return; const c = o.material.color ? o.material.color.toArray() : [0.5, 0.5, 0.5]; o.material = nightMat(c, KIND_OF(o.material.name || '', key)); });
          (key === 'skytower' ? tower : scene).add(root); landmarks.loaded.push(key);
        } catch (e) { landmarks.failed.push(key); console.warn('Landmark model unavailable:', key, e?.message || e); if (key === 'skytower') partsTower(); }
      }));
    } catch (e) { console.warn('Landmark loader unavailable', e?.message || e); partsTower(); }
  })();
  // road lamps along the bridge deck, on the model's own axis (bridgeDeckAt gives the roadway height)
  {
    const b = LANDMARKS.bridge, ux = Math.cos(b.rotY), uz = -Math.sin(b.rotY), lp = [];
    for (let s = -500; s <= 500; s += 11) for (const t of [-15.5, 15.5]) { const x = b.x + s * ux - t * uz, z = b.z + s * uz + t * ux, y = bridgeDeckAt(b.x + s * ux, b.z + s * uz); if (y != null) lp.push(x, y + 8.5, z); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3));
    const lm = new T.Points(lg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(1800.0 / -mv.z, 1.5, 7.0); }',
      fragmentShader: 'void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 5.0); gl_FragColor = vec4(vec3(2.6, 1.7, 0.85) * a, a); }' }));
    lm.frustumCulled = false; lm.name = 'harbour_bridge_lamps'; scene.add(lm);
  }

  // ------------------------------------------------------------------------------------------ lamps along the water's edge, red lights on tall roofs
  {
    const lp = [], lk = []; let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // wharves, marinas and the shore road: any land within a step of the sea, across the inner harbour
    for (let x = -6200; x < 5200; x += 26) for (let z = -3600; z < 1200; z += 26) {
      if (!terrain.isLand(x, z)) continue;
      if (terrain.isLand(x + 26, z) && terrain.isLand(x - 26, z) && terrain.isLand(x, z + 26) && terrain.isLand(x, z - 26)) continue;
      if (rnd() > (x > -3400 && x < -700 && z > -1100 && z < 300 ? 0.75 : 0.3)) continue;
      lp.push(x + (rnd() - 0.5) * 14, terrain.groundAt(x, z) + 7 + rnd() * 3, z + (rnd() - 0.5) * 14); lk.push(rnd() < 0.72 ? 0 : 1);
    }
    for (const b of terrain.buildings) if (b.h > 85) { lp.push((b.minX + b.maxX) / 2, b.g + b.h + 3, (b.minZ + b.maxZ) / 2); lk.push(2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(lp, 3)); g.setAttribute('kind', new T.Float32BufferAttribute(lk, 1));
    const lamps = new T.Points(g, new T.ShaderMaterial({ uniforms: { uTime }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute float kind; varying float vK; varying float vS; void main(){ vK = kind; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float px = 900.0 / -mv.z; vS = min(1.0, px / 1.4); gl_PointSize = clamp(px, 1.4, 7.0); }',
      fragmentShader: 'uniform float uTime; varying float vK; varying float vS; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 4.0) * vS; vec3 c = vK < 0.5 ? vec3(2.6, 1.7, 0.8) : vK < 1.5 ? vec3(1.9, 2.1, 2.5) : vec3(2.6, 0.12, 0.08) * (0.4 + 0.6 * step(0.5, fract(uTime * 0.45))); gl_FragColor = vec4(c * a, a); }' }));
    lamps.frustumCulled = false; lamps.name = 'waterfront_lamps'; scene.add(lamps);
  }

  // ------------------------------------------------------------------------------------------ the Waitematā: a mirror broken by waves
  // The scene is drawn once more from below the surface (three's Reflector); the water shader then looks that picture up
  // through moving wave slopes. At a low viewing angle a small slope moves the reflection a long way up or down, which is
  // what pulls every light into a long shimmering streak, as on real water.
  const waterUniforms = { color: { value: new T.Color('#05090f') }, tDiffuse: { value: null }, textureMatrix: { value: new T.Matrix4() }, uTime, uFov: { value: 0.7 }, uWind: { value: new T.Vector2(1, 0) }, uRough: { value: 1 }, uMirror: { value: reflect ? 1 : 0 }, uWaves: { value: waveMap() }, ...flash, ...glade };
  const waterShader = {
    name: 'HarbourMirror', uniforms: waterUniforms,
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; vUv = textureMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform float uTime; uniform float uFov; uniform vec2 uWind; uniform float uRough; uniform float uMirror; uniform sampler2D uWaves; varying vec4 vUv; varying vec3 vW; ${NOISE} ${FLASH}
      uniform vec3 uGladePos[${FLASHES}]; uniform vec3 uGladeCol[${FLASHES}];
      // wave slope (dh/dx, dh/dz) from a tileable slope map laid down at four sizes, each drifting downwind at its own pace
      vec2 slope(vec2 p, float t, float fine) {
        vec2 w = normalize(uWind + vec2(0.001, 0.0)), c = vec2(-w.y, w.x);
        vec2 s = (texture2D(uWaves, p / 190.0 + w * t * 0.012).xy - 0.5) * 0.05;
        s += (texture2D(uWaves, p / 61.0 + (w + c * 0.3) * t * 0.03).xy - 0.5) * 0.07;
        s += (texture2D(uWaves, p.yx / 17.0 + (w - c * 0.4) * t * 0.07).xy - 0.5) * 0.06 * mix(0.35, 1.0, fine);
        s += (texture2D(uWaves, p / 4.3 - w * t * 0.16).xy - 0.5) * 0.03 * fine;
        return s * uRough;
      }
      void main(){
        vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam / dist;
        float fine = 1.0 / (1.0 + dist * 0.004);
        vec2 s = slope(vW.xz, uTime, fine);
        vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
        float cosT = clamp(dot(n, V), 0.0, 1.0), fres = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
        // slope along the view direction lifts or drops the mirrored picture; slope across it shifts it sideways
        vec2 vh = normalize(V.xz + vec2(0.0001)); float along = dot(s, vh), across = dot(s, vec2(-vh.y, vh.x));
        vec3 refl = vec3(0.0); float wsum = 0.0;
        for (int i = 0; i < 5; i++) {
          // neighbouring facets a metre or so apart: together they draw the streak instead of a speckle
          float k = float(i) - 2.0; vec2 sj = slope(vW.xz + vh * k * (1.1 + dist * 0.002) + vec2(k * 0.7, -k * 0.4), uTime, fine);
          float al = dot(sj, vh), ac = dot(sj, vec2(-vh.y, vh.x));
          vec4 uv = vUv; uv.y += al * 2.4 / uFov * uv.w; uv.x += ac * 0.35 / uFov * uv.w;
          vec2 p = uv.xy / uv.w; float inside = step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0);
          refl += texture2D(tDiffuse, clamp(p, 0.001, 0.999)).rgb * mix(0.3, 1.0, inside); wsum += 1.0;
        }
        refl /= wsum;
        // deep water: almost black, with the faint spill of the bursts on the surface
        vec3 deep = color * (1.0 + 2.0 * vnoise(vW.xz * 0.02));
        vec3 spill = vec3(0.0);
        for (int i = 0; i < ${FLASHES}; i++) { vec3 d = uFlashPos[i] - vW; spill += uFlashCol[i] * 30000.0 / (dot(d, d) + 30000.0); }
        // each burning shell draws its own column of glitter on the water below it, the way fireworks do on a harbour:
        // the sharp highlight of every wave facet that tips its light towards you (a Blinn-Phong lobe on the wave normal)
        vec3 glit = vec3(0.0);
        for (int i = 0; i < ${FLASHES}; i++) {
          vec3 L = uGladePos[i] - vW; float dl = length(L) + 1.0; vec3 H = normalize(L / dl + V);
          glit += uGladeCol[i] * pow(max(dot(n, H), 0.0), 420.0) * 2.2e6 / (dl * dl + 2.2e6);
        }
        vec3 col = deep + spill * 0.03 + refl * max(fres, 0.08) * uMirror * 1.7 + glit * (0.5 + fres) * 1.4;
        // a touch of sky sheen where the mirror is off (phones)
        col += (1.0 - uMirror) * (vec3(0.02, 0.02, 0.03) * fres + spill * 0.06 * fres);
        gl_FragColor = vec4(col, 1.0);
      }`,
  };
  const seaGeo = new T.PlaneGeometry(120000, 120000);
  let sea;
  if (reflect) {
    sea = new Reflector(seaGeo, { textureWidth: phone ? 512 : 1024, textureHeight: phone ? 512 : 1024, clipBias: 0.5, color: '#05090f', shader: waterShader, multisample: 0 });
    for (const k of Object.keys(waterUniforms)) if (k !== 'tDiffuse' && k !== 'textureMatrix' && k !== 'color') sea.material.uniforms[k] = waterUniforms[k]; // share, do not clone
  } else {
    sea = new T.Mesh(seaGeo, new T.ShaderMaterial({ uniforms: { ...waterUniforms, tDiffuse: { value: new T.Texture() } }, vertexShader: waterShader.vertexShader, fragmentShader: waterShader.fragmentShader }));
  }
  sea.rotation.x = -Math.PI / 2; sea.position.y = 0; sea.name = 'Waitemata'; scene.add(sea);

  return {
    flash, glade, uTime, uCloud, uGlow, uTower, sky, ground, buildings, tower, landmarks, sea, water: sea.material.uniforms,
    setCamera(camera) { sky.position.copy(camera.position); sea.material.uniforms.uFov.value = camera.fov * Math.PI / 180; },
  };
}

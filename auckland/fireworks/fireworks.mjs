// assembl lab · Auckland fireworks: drawing the show. Every star's position is a closed-form function of time (see
// show.mjs), so the timeline can be scrubbed freely and the show can loop: with uLoop = the show's length, a particle
// is alive when (t - birth) mod uLoop is within its life, so the end of one run carries straight into the next.
// Stars are thin streaks from where they were a moment ago to where they are now; dust is single points; smoke is soft
// billboards that drift with the wind and are lit, dimly, by whatever is bursting near them.
//
// Shader rule (the black-frame bug of round 2): every value a fragment shader feeds to pow() or smoothstep() is clamped
// first. With multisampling, varyings are extrapolated past a triangle's edge, so a 0..1 varying can arrive as 1.0001;
// pow() of a negative number is NaN, one NaN pixel survives additive blending, and the bloom pass smears it over the
// whole frame. The post chain also zeroes any NaN or infinite pixel before the bloom (app.js).
import * as T from 'three';
import { STRIDE, FIELDS, KIND } from './show.mjs';
import { puffWeight, TOWER, ALOFT } from './spots.mjs';
import { FLASHES } from './city.mjs';

const VERT = `
attribute float aTrail;
attribute vec3 aOrigin; attribute vec3 aVel; attribute vec2 aTime; attribute vec3 aCol1; attribute vec3 aCol2; attribute vec4 aPhys; attribute vec2 aKind; attribute vec2 aParent;
uniform float uT; uniform float uScale; uniform float uTrail; uniform vec3 uWind; uniform float uHaze; uniform float uPx; uniform float uLoop;
varying vec3 vCol; varying float vSoft;
float hash(float n){ return fract(sin(n) * 43758.5453123); }
void main(){
  float kind = aKind.x, seed = aKind.y, life = aTime.y;
  float head = uT - aTime.x; if (head < 0.0) head += uLoop;     // born near the end of the previous run
  float age = head - aTrail * aPhys.w;
  bool off = age < 0.0 || head > life || (aTrail > 0.5 && aPhys.w <= 0.0);
  if (off) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vCol = vec3(0.0); vSoft = 0.0; return; }
  float k = aPhys.x;
  vec3 vt = uWind + vec3(0.0, -9.81 * aPhys.y / k, 0.0);
  float e = (1.0 - exp(-k * age)) / k;
  // born from a moving parent: the wind had already carried the parent this far
  vec3 carried = uWind * (aParent.x - (1.0 - exp(-aParent.y * aParent.x)) / aParent.y);
  vec3 p = aOrigin + carried + (aVel - vt) * e + vt * age;
  float x = clamp(age / life, 0.0, 1.0);
  float tr = 1.0 - aTrail / uTrail;                         // 1 at the head, falling along the trail
  vec3 col = mix(aCol1, aCol2, smoothstep(0.25, 1.0, x));
  float b = 1.0 - x * x * x * x;                            // stars burn evenly, then go out quickly
  b *= (1.0 + 0.7 * exp(-age * 9.0)) * smoothstep(0.0, 0.14, age + aParent.x * 0.0 + step(4.5, kind) * 0.2); // lit a moment after the break, so a fresh shell is not one white dot
  float size = aPhys.z;
  if (kind > 4.5) { b *= 0.85 + 0.3 * hash(seed * 91.0 + floor(uT * 40.0)); }                                     // comet: a restless head
  else if (kind > 3.5) { b = exp(-age * 22.0); size *= 1.0 + age * 5.0; }                                         // flash
  else if (kind > 2.5) { b = exp(-x * 3.2) * (0.55 + 0.45 * hash(seed * 17.0 + floor(uT * 24.0))); }              // ember
  else if (kind > 1.5) { float ph = fract(uT * (5.0 + seed * 3.0) + seed * 7.0); b = (1.0 - x * x) * smoothstep(0.82, 0.9, ph); size *= 1.25; } // strobe
  else if (kind > 0.5) { float g = hash(seed * 53.0 + floor(uT * 26.0 + seed * 9.0)); b = (1.0 - x * x) * step(0.62, g) * 1.9; } // glitter
  b *= tr * tr * mix(1.0, 0.55, step(0.5, aTrail));
  size *= mix(0.55, 1.0, tr);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(1.0, -mv.z);
  // seen through smoke: dimmer, warmer, spread into a halo
  float haze = uHaze;
  col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(1.0, 0.82, 0.66), haze * 0.6) * (1.0 - haze * 0.86);
  float px = size * uScale / d * (1.0 + haze * 0.7);
  float lo = 1.0 * uPx;
  // a star smaller than a pixel keeps its total light: draw it one pixel wide and dimmer
  b *= min(1.0, pow(max(px / lo, 0.0), 1.3));
  // close up a star is not a dinner plate: its glare grows more slowly than its disc
  float hi = 3.2 * uPx; if (px > hi) { b *= (hi * hi) / (px * px) * (px / hi); px = hi + (px - hi) * 0.25; }
  gl_PointSize = clamp(px, lo, 64.0 * uPx);
  vCol = col * b * mix(mix(0.42, 0.75, step(0.5, kind) * step(kind, 3.5)), 0.3, step(3.5, kind) * step(kind, 4.5)); // glitter and embers: the hanging sparkle of a willow's tail vSoft = kind > 3.5 && kind < 4.5 ? 1.0 : 0.0;
}`;
const FRAG = `
varying vec3 vCol; varying float vSoft;
void main(){
  vec2 q = gl_PointCoord - 0.5; float r2 = dot(q, q) * 4.0; if (r2 > 1.0) discard;
  float a = mix(exp(-r2 * 7.5), exp(-r2 * 2.6) * max(0.0, 1.0 - r2), clamp(vSoft, 0.0, 1.0)); // crisp points
  gl_FragColor = vec4(vCol * a, 1.0);
}`;


// Stars are drawn as curved trails: a ribbon of SEG pieces that follows the star's own closed-form path back in time, so
// a trail bends where the star slows and gravity takes it (willows droop, peonies stay straight). The head is a small
// hot core, the trail behind it tapers, cools and sparkles. Widths are in real screen pixels, never smeared: the glow
// comes from a tight bloom on HDR values, not from fat sprites.
export const SEG = 8;
const STREAK_VERT = `
attribute vec3 aOrigin; attribute vec3 aVel; attribute vec2 aTime; attribute vec3 aCol1; attribute vec3 aCol2; attribute vec4 aPhys; attribute vec2 aKind; attribute vec2 aParent;
uniform float uT; uniform float uScale; uniform vec3 uWind; uniform float uHaze; uniform float uPx; uniform vec2 uRes; uniform float uLoop; uniform float uTrailK;
varying vec3 vCol; varying float vAlong; varying float vAcross; varying float vTaper; varying float vLen; varying float vCore; varying float vSeed; varying float vKind; varying float vTW;
float hash(float n){ return fract(sin(n) * 43758.5453123); }
vec3 place(float age, float k, vec3 vt, vec3 carried) { float e = (1.0 - exp(-k * age)) / k; return aOrigin + carried + (aVel - vt) * e + vt * age; }
vec2 scr(vec4 c) { return c.xy / c.w * uRes * 0.5; }
void main(){
  float kind = aKind.x, seed = aKind.y, life = aTime.y, age = uT - aTime.x;
  if (age < 0.0) age += uLoop;                                // born near the end of the previous run
  vCol = vec3(0.0); vAlong = 0.0; vAcross = 0.0; vTaper = 1.0; vLen = 1.0; vCore = 1.0; vSeed = seed; vKind = kind; vTW = 0.0;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float k = aPhys.x; vec3 vt = uWind + vec3(0.0, -9.81 * aPhys.y / k, 0.0);
  vec3 carried = uWind * (aParent.x - (1.0 - exp(-aParent.y * aParent.x)) / aParent.y);
  mat4 pv = projectionMatrix * viewMatrix;
  float back = min(age * 0.62, aPhys.w * uTrailK);            // how far back in time the trail reaches (never back to the break: a shell opens hollow)
  vec4 cH = pv * vec4(place(age, k, vt, carried), 1.0), cT = pv * vec4(place(age - back, k, vt, carried), 1.0);
  if (cH.w < 1.0 || cT.w < 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 sH = scr(cH), sT = scr(cT); float len = max(length(sH - sT), 0.001);
  // this vertex: s = 0 at the tail end, 1 at the head; the cap column (position.z = 1) reaches past the head
  float s = clamp(position.x, 0.0, 1.0), cap = position.z;
  float ts = age - back * (1.0 - s), dt = max(back / ${SEG}.0, 0.004);
  vec4 c0 = pv * vec4(place(ts, k, vt, carried), 1.0), c1 = pv * vec4(place(s > 0.5 ? ts - dt : ts + dt, k, vt, carried), 1.0);
  vec2 p0 = scr(c0), p1 = scr(c1); vec2 dir = s > 0.5 ? p0 - p1 : p1 - p0; float dl = length(dir); dir = dl > 0.0005 ? dir / dl : normalize(sH - sT + vec2(0.0, 0.0001));
  vec2 nrm = vec2(-dir.y, dir.x);
  float x = clamp(age / life, 0.0, 1.0);
  // colour: white-hot at the break, settling to the star's own colour, then towards its ember colour
  float peak = max(aCol1.r, max(aCol1.g, aCol1.b));
  vec3 col = mix(mix(aCol1, vec3(1.0, 0.95, 0.86) * peak, 0.3), aCol1, smoothstep(0.03, 0.2, age));
  col = mix(col, aCol2, smoothstep(0.5, 1.0, x));
  float b = (1.0 - x * x * x) * smoothstep(0.04, 0.32, age + step(4.5, kind) * 0.3); // lit as the shell opens: no white disc at the break
  // a fresh shell's stars all sit in one small ball: hold them back until they have spread, so a break never reads as a disc
  float spreadF = 1.0 - exp(-k * age); b *= mix(1.0, smoothstep(0.16, 0.62, spreadF), step(kind, 0.5) * step(30.0, length(aVel)));
  float low = min(aCol1.r, min(aCol1.g, aCol1.b)); b *= mix(0.42, 1.0, clamp((peak - low) / max(peak, 0.001) * 1.6, 0.0, 1.0)); // white and silver stars are the brightest: hold them back so a silver shell stays a shell of points
  b *= 0.62 + 0.76 * hash(seed * 7.31);                       // no two stars burn alike
  b *= 0.84 + 0.32 * hash(seed * 31.0 + floor(uT * 30.0));    // and each one flickers
  if (kind > 4.5) { b *= 0.8 + 0.4 * hash(seed * 91.0 + floor(uT * 40.0)); }
  else if (kind > 1.5 && kind < 2.5) { float ph = fract(uT * (5.0 + seed * 3.0) + seed * 7.0); b = (1.0 - x * x) * smoothstep(0.8, 0.9, ph); }
  float d = cH.w, raw = aPhys.z * uScale / d * 0.5, lo = 0.8 * uPx, w = clamp(raw, lo, 2.4 * uPx);
  b *= min(1.0, pow(clamp(raw / lo, 0.0, 1.0), 1.3));        // smaller than a pixel: keep its light, not its size
  // seen through smoke: dimmer, warmer, a little wider
  col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(1.0, 0.8, 0.62), uHaze * 0.65) * (1.0 - uHaze * 0.8); w *= 1.0 + uHaze * 0.6;
  float taper = w * (0.28 + 0.72 * s * s), hw = cap > 0.5 || s > 0.999 ? w * 2.6 : max(taper * 1.6, w * 0.9 * s);
  vec2 p = p0 + nrm * position.y * hw + dir * cap * w * 2.6;
  vAlong = (1.0 - s) * len - cap * w * 2.6; vAcross = position.y * hw; vTaper = taper; vLen = len; vCore = w * 0.95;
  vTW = clamp((len - w) / (w * 3.0), 0.0, 1.0); // a star barely moving has no trail to draw: only its core (no box of ribbon)
  float cw = mix(cT.w, cH.w, s), cz = c0.z / c0.w;
  gl_Position = vec4(p / (uRes * 0.5) * cw, cz * cw, cw);
  // the same light spread along a long trail: a long trail is fainter per pixel
  vCol = col * b * (0.55 + 0.9 / (1.0 + len / (w * 10.0)));
}`;
const STREAK_FRAG = `
uniform float uT;
varying vec3 vCol; varying float vAlong; varying float vAcross; varying float vTaper; varying float vLen; varying float vCore; varying float vSeed; varying float vKind; varying float vTW;
float hash(float n){ return fract(sin(n) * 43758.5453123); }
void main(){
  // every value fed to pow() is clamped first (see the shader rule at the top)
  float tail01 = clamp(1.0 - vAlong / max(vLen, 0.001), 0.0, 1.0);
  float across = clamp(abs(vAcross) / max(vTaper, 0.05), 0.0, 8.0);
  float ahead = step(0.0, vAlong);
  float trail = ahead * exp(-across * across * 2.2) * pow(tail01, 1.6) * clamp(vTW, 0.0, 1.0);
  // sparkle: bright grains that run down the trail (stronger on glitter and comet tails)
  float g = hash(floor(vAlong / 2.6) + floor(vSeed * 997.0) + floor(uT * 22.0) * 13.0);
  float spark = mix(0.7, 0.35 + 1.5 * step(0.62, g), clamp(step(0.5, vKind) + 0.35, 0.0, 1.0));
  float r = length(vec2(vAlong, vAcross)) / max(vCore, 0.3);
  float core = exp(-r * r * 1.6);
  float hot = core * core;
  vec3 c = vCol * (trail * 0.7 * spark + core * 1.5) + vec3(1.0, 0.97, 0.92) * hot * max(vCol.r, max(vCol.g, vCol.b)) * 0.25;
  gl_FragColor = vec4(c, 1.0);
}`;

const SMOKE_VERT = `
attribute vec3 aPos; attribute vec4 aInfo; // birth, life, size, seed
uniform float uT; uniform vec3 uWind; uniform float uSmoke; uniform float uLoop;
uniform vec3 uFlashPos[${FLASHES}]; uniform vec3 uFlashCol[${FLASHES}];
varying vec2 vUv; varying vec3 vLight; varying float vA; varying float vSeed;
void main(){
  float age = uT - aInfo.x, life = aInfo.y; if (age < 0.0) age += uLoop;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float x = age / life, seed = aInfo.w;
  // carried by the wind, rising a little, wandering
  vec3 p = aPos + uWind * age * (0.72 + 0.56 * fract(seed * 13.7)) + vec3(sin(seed * 40.0 + age * 0.21) * 6.0, age * (0.5 + seed * 0.7), cos(seed * 31.0 + age * 0.17) * 6.0);
  float size = aInfo.z * (0.6 + 2.2 * sqrt(x)) + age * 1.6;
  vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += position.xy * size;
  gl_Position = projectionMatrix * mv; vUv = position.xy; vSeed = seed;
  vA = smoothstep(0.0, 0.03, x) * (1.0 - smoothstep(0.25, 1.0, x)) * mix(0.34, 0.12, sqrt(x)) * uSmoke;
  // grey smoke is seen by the light that falls on it: the city's sodium-and-LED glow from below (more on the low puffs),
  // and for a moment the colour of a burst inside or beside it. It never glows by itself.
  float low = exp(-max(p.y - 120.0, 0.0) / 380.0);
  vec3 l = vec3(0.034, 0.028, 0.026) + vec3(0.05, 0.03, 0.018) * low;
  for (int i = 0; i < ${FLASHES}; i++) { vec3 d = uFlashPos[i] - p; l += uFlashCol[i] * 0.06 * 14000.0 / (dot(d, d) + 14000.0); }
  vLight = min(l, vec3(0.3));
}`;
const SMOKE_FRAG = `
varying vec2 vUv; varying vec3 vLight; varying float vA; varying float vSeed;
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f); return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
void main(){
  float r = length(vUv); if (r > 1.0) discard;
  vec2 q = vUv * 2.2 + vSeed * 37.0;
  float n = vnoise(q) * 0.6 + vnoise(q * 2.3) * 0.3 + vnoise(q * 5.1) * 0.1;
  // billows: a soft disc broken up by two octaves of noise, thicker in the middle
  float a = (1.0 - smoothstep(0.05, 1.0, r + (n - 0.5) * 0.95)) * vA * (0.55 + 0.9 * n);
  gl_FragColor = vec4(vec3(0.72, 0.7, 0.7) * vLight * (0.65 + 0.7 * n), clamp(a, 0.0, 1.0));
}`;

// the ribbon: SEG + 1 columns along the trail and one cap column past the head, two vertices across each
const RIBBON = (() => {
  const pos = [], idx = [], cols = SEG + 2;
  for (let i = 0; i < cols; i++) { const cap = i === cols - 1 ? 1 : 0, s = cap ? 1 : i / SEG; pos.push(s, -1, cap, s, 1, cap); }
  for (let i = 0; i < cols - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
  return { pos, idx };
})();

export function createFireworks(show, { scene, cityFlash, glade = null, trail = 8, trailK = 12 }) {
  // uLoop: the show's length when it loops (0 to play it once)
  const u = { uT: { value: 0 }, uScale: { value: 800 }, uTrail: { value: trail }, uWind: { value: new T.Vector3() }, uHaze: { value: 0 }, uPx: { value: 1 }, uLoop: { value: show.duration } };
  u.uRes = { value: new T.Vector2(1, 1) }; u.uTrailK = { value: trailK };
  const starMat = new T.ShaderMaterial({ uniforms: u, vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const dustMat = new T.ShaderMaterial({ uniforms: { ...u, uTrail: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const group = new T.Group(); group.name = 'fireworks';
  function build(chunks, quad, mat) {
    return chunks.map((c) => {
      const g = new T.InstancedBufferGeometry(); g.instanceCount = c.count;
      if (quad) { g.setAttribute('position', new T.Float32BufferAttribute(RIBBON.pos, 3)); g.setIndex(RIBBON.idx); }
      else { g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(3), 3)); g.setAttribute('aTrail', new T.Float32BufferAttribute(new Float32Array(1), 1)); }
      const ib = new T.InstancedInterleavedBuffer(c.data, STRIDE, 1);
      const A = (name, size, off) => g.setAttribute(name, new T.InterleavedBufferAttribute(ib, size, off));
      A('aOrigin', 3, FIELDS.origin); A('aVel', 3, FIELDS.vel); A('aTime', 2, FIELDS.time); A('aCol1', 3, FIELDS.col1); A('aCol2', 3, FIELDS.col2); A('aPhys', 4, FIELDS.phys); A('aKind', 2, FIELDS.kind); A('aParent', 2, FIELDS.parent);
      const m = quad ? new T.Mesh(g, mat) : new T.Points(g, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; group.add(m);
      return { t0: c.t0, t1: c.t1, mesh: m };
    });
  }
  const sets = [...build(show.stars, true, starMat), ...build(show.dust, false, dustMat)];

  // smoke
  const sg = new T.InstancedBufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]);
  const n = show.smoke.length, sp = new Float32Array(n * 3), si = new Float32Array(n * 4);
  show.smoke.forEach((s, i) => { sp.set([s.x, s.y, s.z], i * 3); si.set([s.t, s.life, s.size, s.seed], i * 4); });
  sg.setAttribute('aPos', new T.InstancedBufferAttribute(sp, 3)); sg.setAttribute('aInfo', new T.InstancedBufferAttribute(si, 4)); sg.instanceCount = n;
  const smoke = new T.Mesh(sg, new T.ShaderMaterial({ uniforms: { uT: u.uT, uWind: u.uWind, uLoop: u.uLoop, uSmoke: { value: 1 }, ...cityFlash }, vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false }));
  smoke.frustumCulled = false; smoke.renderOrder = 4; group.add(smoke);
  scene.add(group);

  const bursts = show.bursts, glow = new T.Vector3();
  let lastHazeAt = -1, hazeSpot = null, hazeVal = 0;
  return {
    group, uniforms: u, smoke,
    /** wind at 10 m in m/s (world x east, z south); the shader gets the wind aloft */
    setWind(w) { u.uWind.value.set(w.x * ALOFT, 0, w.z * ALOFT); },
    /** the viewer's place decides how much smoke lies across the sight line */
    setViewer(p) { hazeSpot = p; lastHazeAt = -1; },
    setTime(t) {
      const L = u.uLoop.value;
      u.uT.value = t;
      // a chunk is drawn while any of its particles can be alive, in this run or (looping) carried over from the last
      for (const s of sets) s.mesh.visible = (t >= s.t0 && t <= s.t1) || (L > 0 && t + L >= s.t0 && t + L <= s.t1);
      // the brightest bursts in the air become lights for the city, the smoke and the water
      const live = [], burning = []; glow.set(0, 0, 0);
      const addWindow = (tt) => {
        let lo = 0, hi = bursts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (bursts[m].t < tt - 3.5) lo = m + 1; else hi = m; }
        for (let i = lo; i < bursts.length && bursts[i].t <= tt; i++) {
          const b = bursts[i], a = tt - b.t;
          // the shell keeps burning for a few seconds after the flash of its break: that is what the water mirrors
          const G = b.power * Math.exp(-a * 0.75) * Math.min(1, a * 12); if (G > 0.01) burning.push([G, b]);
          if (a > 1.6) continue;
          const I = b.power * Math.exp(-a * 3.2) * (a < 0.05 ? 2.2 : 1); if (I > 0.004) live.push([I, b]); glow.x += b.c[0] * I; glow.y += b.c[1] * I; glow.z += b.c[2] * I;
        }
      };
      addWindow(t); if (L > 0 && t < 3.5) addWindow(t + L);
      live.sort((a, b) => b[0] - a[0]);
      for (let i = 0; i < FLASHES; i++) {
        const l = live[i];
        if (l) { cityFlash.uFlashPos.value[i].set(l[1].x, l[1].y, l[1].z); cityFlash.uFlashCol.value[i].set(l[1].c[0], l[1].c[1], l[1].c[2]).multiplyScalar(l[0] * 2.4); }
        else { cityFlash.uFlashPos.value[i].set(0, -9999, 0); cityFlash.uFlashCol.value[i].set(0, 0, 0); }
      }
      if (glade) {
        burning.sort((a, b) => b[0] - a[0]);
        for (let i = 0; i < FLASHES; i++) {
          const l = burning[i];
          if (l) { glade.uGladePos.value[i].set(l[1].x, l[1].y, l[1].z); glade.uGladeCol.value[i].set(l[1].c[0], l[1].c[1], l[1].c[2]).multiplyScalar(l[0]); }
          else { glade.uGladePos.value[i].set(0, -9999, 0); glade.uGladeCol.value[i].set(0, 0, 0); }
        }
      }
      // smoke across the sight line (the same rule as the spots list), refreshed a few times a second
      if (hazeSpot && Math.abs(t - lastHazeAt) > 0.25) {
        lastHazeAt = t; const w = u.uWind.value, wind = { x: w.x, z: w.z };
        const ux = hazeSpot.x - TOWER.x, uz = hazeSpot.z - TOWER.z, L = Math.hypot(ux, uz) || 1, dir = { x: ux / L, z: uz / L };
        let depth = 0; for (const b of bursts) { let age = t - b.t; if (age < 0) { if (!(L > 0)) break; age += L; } if (age > 200 || b.power < 0.45) continue; depth += puffWeight(age, wind, dir) * Math.min(1.4, b.power); }
        hazeVal = L < 150 ? 0 : 1 - Math.exp(-depth * 0.2);
      }
      u.uHaze.value += (hazeVal - u.uHaze.value) * 0.15;
      // downwind the smoke lies between you and the bursts, so it is drawn over them; elsewhere behind them
      smoke.renderOrder = hazeVal > 0.3 ? 6 : 4; smoke.material.uniforms.uSmoke.value = 1 + hazeVal * 0.8;
      return glow;
    },
    get haze() { return hazeVal; },
  };
}

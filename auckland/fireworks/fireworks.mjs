// assembl lab · Auckland fireworks: drawing the show. Every star is a closed-form ballistic function of time
// (see show.mjs), so the timeline can be scrubbed freely. Burst stars and comets are drawn as continuous, razor-sharp
// screen-space tapered streak quads (from head p(age) to tail p(age - trailDur)) so every burst reads as hundreds of
// crisp separate streaks rather than blurry dots or smoke clouds. Dust (glitter, crackle, strobes, spark flash) is
// drawn as sharp single points; smoke is subtle atmospheric plumes that drift downwind after bursts open.
import * as T from 'three';
import { STRIDE, FIELDS } from './show.mjs';
import { puffWeight, TOWER, ALOFT } from './spots.mjs';
import { FLASHES } from './city.mjs';

// Continuous screen-space ballistic streak quad for burst stars, rings, chrysanthemums, willows, and comets
const STREAK_VERT = `
attribute vec2 aQuad; // x: along (0 = head, 1 = tail), y: side (-1..+1)
attribute vec3 aOrigin; attribute vec3 aVel; attribute vec2 aTime; attribute vec3 aCol1; attribute vec3 aCol2; attribute vec4 aPhys; attribute vec2 aKind; attribute vec2 aParent;
uniform float uT; uniform float uScale; uniform float uTrail; uniform vec3 uWind; uniform float uHaze; uniform float uPx; uniform vec2 uRes;
varying vec3 vCol; varying vec2 vUV; varying float vHead;
float hash(float n){ return fract(sin(n) * 43758.5453123); }
vec3 posAt(float age, float k, vec3 vt, vec3 carried) {
  float e = (1.0 - exp(-k * age)) / k;
  return aOrigin + carried + (aVel - vt) * e + vt * age;
}
void main(){
  float kind = aKind.x, seed = aKind.y, life = aTime.y;
  float age = uT - aTime.x;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); vUV = vec2(0.0); vHead = 0.0; return; }
  float k = aPhys.x;
  vec3 vt = uWind + vec3(0.0, -9.81 * aPhys.y / k, 0.0);
  vec3 carried = uWind * (aParent.x - (1.0 - exp(-aParent.y * aParent.x)) / aParent.y);

  // Continuous streak from current head position back along the exact curved ballistic arc
  float trailDur = aPhys.w > 0.0 ? min(age, aPhys.w * uTrail) : 0.0;
  vec3 pHead = posAt(age, k, vt, carried);
  vec3 pTail = posAt(max(0.0, age - trailDur), k, vt, carried);

  vec4 cHead = projectionMatrix * viewMatrix * vec4(pHead, 1.0);
  vec4 cTail = projectionMatrix * viewMatrix * vec4(pTail, 1.0);
  if (cHead.w <= 0.1 || cTail.w <= 0.1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); vUV = vec2(0.0); vHead = 0.0; return; }

  vec2 nHead = cHead.xy / cHead.w;
  vec2 nTail = cTail.xy / cTail.w;
  vec2 deltaPx = (nHead - nTail) * (uRes * 0.5);
  float lenPx = length(deltaPx);
  vec2 dir = lenPx > 0.25 ? deltaPx / lenPx : vec2(0.0, 1.0);
  vec2 perp = vec2(-dir.y, dir.x);

  // Fine, razor-sharp streak width in pixels (wider at crisp pinpoint head, tapering along tail)
  float d = max(1.0, cHead.w);
  float basePx = clamp(aPhys.z * uScale / d * 0.55, 1.25 * uPx, 3.6 * uPx);
  float widthPx = mix(basePx, basePx * 0.36, aQuad.x);
  // Ensure even very short/strobe/early stars have at least a crisp pinpoint length
  float minLen = basePx * 1.4;
  vec2 endHead = nHead + dir * (basePx * 0.6) / (uRes * 0.5);
  vec2 endTail = lenPx < minLen ? nHead - dir * minLen / (uRes * 0.5) : nTail;
  vec2 ndc = mix(endHead, endTail, aQuad.x) + perp * (aQuad.y * widthPx) / (uRes * 0.5);
  float zNdc = mix(cHead.z / cHead.w, cTail.z / cTail.w, aQuad.x);
  gl_Position = vec4(ndc, zNdc, 1.0);

  float x = clamp(age / life, 0.0, 1.0);
  vec3 baseCol = mix(aCol1, aCol2, smoothstep(0.25, 1.0, x));
  // White-hot at the break, then settling rapidly into strong saturated pyrotechnic colour
  float hot = exp(-age * 11.0);
  float peak = max(baseCol.r, max(baseCol.g, baseCol.b));
  vec3 col = mix(baseCol, vec3(1.0, 0.97, 0.92) * max(peak, 1.0), hot * 0.65);

  float b = (1.0 - pow(x, 3.6)) * smoothstep(0.0, 0.06, age + step(4.5, kind) * 0.12);
  if (kind > 4.5) { b *= 0.88 + 0.24 * hash(seed * 91.0 + floor(uT * 40.0)); }                                    // comet
  else if (kind > 1.5 && kind < 2.5) { float ph = fract(uT * (5.0 + seed * 3.0) + seed * 7.0); b = (1.0 - x * x) * smoothstep(0.78, 0.90, ph) * 1.3; } // strobe

  // Subtle attenuation through downwind smoke
  float haze = uHaze;
  col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(1.0, 0.84, 0.68), haze * 0.45) * (1.0 - haze * 0.65);
  vCol = col * b;
  vUV = aQuad;
  vHead = aPhys.w > 0.0 ? 1.0 : 0.0;
}`;

const STREAK_FRAG = `
varying vec3 vCol; varying vec2 vUV; varying float vHead;
void main(){
  float along = vUV.x; // 0 = bright head, 1 = tail end
  float side = abs(vUV.y);
  // Razor-sharp Gaussian across the streak width
  float across = exp(-side * side * 6.5);
  // Blazing crisp pinpoint head + smooth fine tapered streak
  float head = exp(-along * along * 38.0) * 1.35;
  float tail = vHead * pow(1.0 - along, 1.65) * 0.82 * smoothstep(1.0, 0.88, along);
  float a = across * (head + tail);
  if (a < 0.005) discard;
  // Tiny white-hot core only at the very tip of the head, pure rich colour down the entire streak
  vec3 c = mix(vCol, vec3(1.0, 0.98, 0.94) * max(vCol.r, max(vCol.g, vCol.b)), clamp(head * across * 0.35, 0.0, 0.55));
  gl_FragColor = vec4(c * a, 1.0);
}`;

// Sharp pinpoint points for dust (willow glitter, crackle sparks, comet embers, brief break flash)
const DUST_VERT = `
attribute vec3 aOrigin; attribute vec3 aVel; attribute vec2 aTime; attribute vec3 aCol1; attribute vec3 aCol2; attribute vec4 aPhys; attribute vec2 aKind; attribute vec2 aParent;
uniform float uT; uniform float uScale; uniform vec3 uWind; uniform float uHaze; uniform float uPx;
varying vec3 vCol; varying float vSoft;
float hash(float n){ return fract(sin(n) * 43758.5453123); }
void main(){
  float kind = aKind.x, seed = aKind.y, life = aTime.y;
  float age = uT - aTime.x;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vCol = vec3(0.0); vSoft = 0.0; return; }
  float k = aPhys.x;
  vec3 vt = uWind + vec3(0.0, -9.81 * aPhys.y / k, 0.0);
  float e = (1.0 - exp(-k * age)) / k;
  vec3 carried = uWind * (aParent.x - (1.0 - exp(-aParent.y * aParent.x)) / aParent.y);
  vec3 p = aOrigin + carried + (aVel - vt) * e + vt * age;
  float x = clamp(age / life, 0.0, 1.0);
  vec3 col = mix(aCol1, aCol2, smoothstep(0.28, 1.0, x));
  float b = 1.0 - pow(x, 3.2);
  float size = aPhys.z;
  if (kind > 3.5 && kind < 4.5) { b = exp(-age * 32.0) * 0.45; size *= 0.65 + age * 1.6; }                       // tiny crisp spark flash
  else if (kind > 2.5) { b = exp(-x * 3.0) * (0.55 + 0.45 * hash(seed * 17.0 + floor(uT * 24.0))); }              // ember
  else if (kind > 1.5) { float ph = fract(uT * (5.0 + seed * 3.0) + seed * 7.0); b = (1.0 - x * x) * smoothstep(0.80, 0.90, ph); } // strobe
  else if (kind > 0.5) { float g = hash(seed * 53.0 + floor(uT * 26.0 + seed * 9.0)); b = (1.0 - x * x) * step(0.62, g) * 1.35; } // glitter
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(1.0, -mv.z);
  float haze = uHaze;
  col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(1.0, 0.84, 0.68), haze * 0.45) * (1.0 - haze * 0.65);
  float px = size * uScale / d;
  float lo = 1.0 * uPx;
  b *= min(1.0, pow(px / lo, 1.25));
  float hi = 4.2 * uPx; if (px > hi) { b *= (hi / px); px = hi + (px - hi) * 0.15; }
  gl_PointSize = clamp(px, lo, 12.0 * uPx);
  vCol = col * b * 0.85; vSoft = kind > 3.5 && kind < 4.5 ? 1.0 : 0.0;
}`;
const DUST_FRAG = `
varying vec3 vCol; varying float vSoft;
void main(){
  vec2 q = gl_PointCoord - 0.5; float r2 = dot(q, q) * 4.0; if (r2 > 1.0) discard;
  float a = mix(exp(-r2 * 9.0), exp(-r2 * 3.5) * (1.0 - r2), vSoft);
  gl_FragColor = vec4(vCol * a, 1.0);
}`;

// Subtle atmospheric smoke: only blooms in AFTER a burst opens (age > 1.0s) and drifts downwind — never turns bursts into fog clouds
const SMOKE_VERT = `
attribute vec3 aPos; attribute vec4 aInfo; // birth, life, size, seed
uniform float uT; uniform vec3 uWind;
uniform vec3 uFlashPos[${FLASHES}]; uniform vec3 uFlashCol[${FLASHES}];
varying vec2 vUv; varying vec3 vLight; varying float vA; varying float vSeed;
void main(){
  float age = uT - aInfo.x, life = aInfo.y;
  if (age < 0.8 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float x = age / life, seed = aInfo.w;
  vec3 p = aPos + uWind * age + vec3(sin(seed * 40.0 + age * 0.21) * 6.0, age * (0.5 + seed * 0.6), cos(seed * 31.0 + age * 0.17) * 6.0);
  float size = aInfo.z * (0.5 + 1.5 * sqrt(x)) + age * 0.9;
  vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += position.xy * size;
  gl_Position = projectionMatrix * mv; vUv = position.xy; vSeed = seed;
  vA = smoothstep(0.8, 3.2, age) * (1.0 - smoothstep(0.38, 1.0, x)) * mix(0.085, 0.045, x);
  vec3 l = vec3(0.045, 0.052, 0.072);
  for (int i = 0; i < ${FLASHES}; i++) { vec3 d = uFlashPos[i] - p; l += uFlashCol[i] * 0.032 * 16000.0 / (dot(d, d) + 16000.0); }
  vLight = min(l, vec3(0.18));
}`;
const SMOKE_FRAG = `
varying vec2 vUv; varying vec3 vLight; varying float vA; varying float vSeed;
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f); return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
void main(){
  float r = length(vUv); if (r > 1.0) discard;
  vec2 q = vUv * 2.2 + vSeed * 37.0;
  float n = vnoise(q) * 0.6 + vnoise(q * 2.3) * 0.3 + vnoise(q * 5.1) * 0.1;
  float a = (1.0 - smoothstep(0.15, 1.0, r + (n - 0.5) * 0.72)) * vA;
  gl_FragColor = vec4(vec3(0.62, 0.65, 0.70) * vLight * (0.7 + 0.6 * n), a);
}`;

export function createFireworks(show, { scene, cityFlash, trail = 10 }) {
  const u = { uT: { value: 0 }, uScale: { value: 800 }, uTrail: { value: trail }, uWind: { value: new T.Vector3() }, uHaze: { value: 0 }, uPx: { value: 1 }, uRes: { value: new T.Vector2(1400, 900) } };
  const streakMat = new T.ShaderMaterial({ uniforms: u, vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending });
  const dustMat = new T.ShaderMaterial({ uniforms: u, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const group = new T.Group(); group.name = 'fireworks';

  // Build continuous streak quads for all burst stars & comets
  const quadPos = new T.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3);
  const quadUv = new T.Float32BufferAttribute([0, -1, 0, 1, 1, -1, 1, 1], 2);
  const quadIdx = [0, 1, 2, 2, 1, 3];
  const starSets = show.stars.map((c) => {
    const g = new T.InstancedBufferGeometry(); g.instanceCount = c.count;
    g.setAttribute('position', quadPos); g.setAttribute('aQuad', quadUv); g.setIndex(quadIdx);
    const ib = new T.InstancedInterleavedBuffer(c.data, STRIDE, 1);
    const A = (name, size, off) => g.setAttribute(name, new T.InterleavedBufferAttribute(ib, size, off));
    A('aOrigin', 3, FIELDS.origin); A('aVel', 3, FIELDS.vel); A('aTime', 2, FIELDS.time); A('aCol1', 3, FIELDS.col1); A('aCol2', 3, FIELDS.col2); A('aPhys', 4, FIELDS.phys); A('aKind', 2, FIELDS.kind); A('aParent', 2, FIELDS.parent);
    const m = new T.Mesh(g, streakMat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; group.add(m);
    return { t0: c.t0, t1: c.t1, mesh: m };
  });

  // Build sharp pinpoint points for dust (glitter, embers, crackle, flash)
  const ptDummy = new T.Float32BufferAttribute([0, 0, 0], 3);
  const dustSets = show.dust.map((c) => {
    const g = new T.InstancedBufferGeometry(); g.instanceCount = c.count;
    g.setAttribute('position', ptDummy);
    const ib = new T.InstancedInterleavedBuffer(c.data, STRIDE, 1);
    const A = (name, size, off) => g.setAttribute(name, new T.InterleavedBufferAttribute(ib, size, off));
    A('aOrigin', 3, FIELDS.origin); A('aVel', 3, FIELDS.vel); A('aTime', 2, FIELDS.time); A('aCol1', 3, FIELDS.col1); A('aCol2', 3, FIELDS.col2); A('aPhys', 4, FIELDS.phys); A('aKind', 2, FIELDS.kind); A('aParent', 2, FIELDS.parent);
    const m = new T.Points(g, dustMat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; group.add(m);
    return { t0: c.t0, t1: c.t1, mesh: m };
  });
  const sets = [...starSets, ...dustSets];

  // Subtle downwind-drifting smoke
  const sg = new T.InstancedBufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]);
  const n = show.smoke.length, sp = new Float32Array(n * 3), si = new Float32Array(n * 4);
  show.smoke.forEach((s, i) => { sp.set([s.x, s.y, s.z], i * 3); si.set([s.t, s.life, s.size, s.seed], i * 4); });
  sg.setAttribute('aPos', new T.InstancedBufferAttribute(sp, 3)); sg.setAttribute('aInfo', new T.InstancedBufferAttribute(si, 4)); sg.instanceCount = n;
  const smoke = new T.Mesh(sg, new T.ShaderMaterial({ uniforms: { uT: u.uT, uWind: u.uWind, ...cityFlash }, vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false }));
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
      u.uT.value = t;
      for (const s of sets) s.mesh.visible = t >= s.t0 && t <= s.t1;
      // the brightest bursts in the air become lights for the city, the smoke and the water
      const live = []; let lo = 0, hi = bursts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (bursts[m].t < t - 1.6) lo = m + 1; else hi = m; }
      glow.set(0, 0, 0);
      for (let i = lo; i < bursts.length && bursts[i].t <= t; i++) { const b = bursts[i], a = t - b.t, I = b.power * Math.exp(-a * 3.2) * (a < 0.05 ? 2.0 : 1); if (I > 0.004) live.push([I, b]); glow.x += b.c[0] * I; glow.y += b.c[1] * I; glow.z += b.c[2] * I; }
      live.sort((a, b) => b[0] - a[0]);
      for (let i = 0; i < FLASHES; i++) {
        const l = live[i];
        if (l) { cityFlash.uFlashPos.value[i].set(l[1].x, l[1].y, l[1].z); cityFlash.uFlashCol.value[i].set(l[1].c[0], l[1].c[1], l[1].c[2]).multiplyScalar(l[0] * 2.2); }
        else { cityFlash.uFlashPos.value[i].set(0, -9999, 0); cityFlash.uFlashCol.value[i].set(0, 0, 0); }
      }
      if (hazeSpot && Math.abs(t - lastHazeAt) > 0.25) {
        lastHazeAt = t; const w = u.uWind.value, wind = { x: w.x, z: w.z };
        const ux = hazeSpot.x - TOWER.x, uz = hazeSpot.z - TOWER.z, L = Math.hypot(ux, uz) || 1, dir = { x: ux / L, z: uz / L };
        let depth = 0; for (const b of bursts) { if (b.t > t) break; if (t - b.t > 200 || b.power < 0.45) continue; depth += puffWeight(t - b.t, wind, dir) * Math.min(1.4, b.power); }
        hazeVal = L < 150 ? 0 : 1 - Math.exp(-depth * 0.2);
      }
      u.uHaze.value += (hazeVal - u.uHaze.value) * 0.15;
      return glow;
    },
    get haze() { return hazeVal; },
  };
}

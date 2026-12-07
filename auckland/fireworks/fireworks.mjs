// assembl lab · Auckland fireworks: drawing the show. Every star is a GPU point whose position is a closed-form
// function of time (see show.mjs), so the timeline can be scrubbed freely. Stars are drawn with a trail of their own
// earlier positions; dust is single points; smoke is soft billboards that drift with the live wind and are lit by
// whatever is bursting near them.
import * as T from 'three';
import { STRIDE, FIELDS, KIND } from './show.mjs';
import { puffWeight, TOWER, ALOFT } from './spots.mjs';
import { FLASHES } from './city.mjs';

const VERT = `
attribute float aTrail;
attribute vec3 aOrigin; attribute vec3 aVel; attribute vec2 aTime; attribute vec3 aCol1; attribute vec3 aCol2; attribute vec4 aPhys; attribute vec2 aKind; attribute vec2 aParent;
uniform float uT; uniform float uScale; uniform float uTrail; uniform vec3 uWind; uniform float uHaze; uniform float uPx;
varying vec3 vCol; varying float vSoft;
float hash(float n){ return fract(sin(n) * 43758.5453123); }
void main(){
  float kind = aKind.x, seed = aKind.y, life = aTime.y;
  float head = uT - aTime.x;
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
  vec3 baseCol = mix(aCol1, aCol2, smoothstep(0.28, 1.0, x));
  // white-hot at the break, then quickly settling into strong pyrotechnic colour
  float hot = exp(-age * 9.5) * step(aTrail, 0.5) * (1.0 - step(3.5, kind));
  float peak = max(baseCol.r, max(baseCol.g, baseCol.b));
  vec3 col = mix(baseCol, vec3(1.0, 0.97, 0.92) * max(peak, 1.0), hot * 0.65);
  float b = 1.0 - pow(x, 3.6);                              // stars burn crisply, then fade cleanly
  b *= (1.0 + 0.45 * exp(-age * 10.0)) * smoothstep(0.0, 0.09, age + step(4.5, kind) * 0.18);
  float size = aPhys.z;
  if (kind > 4.5) { b *= 0.85 + 0.3 * hash(seed * 91.0 + floor(uT * 40.0)); }                                     // comet: a restless head
  else if (kind > 3.5) { b = exp(-age * 28.0) * 0.65; size *= 0.75 + age * 2.2; }                                 // brief spark flash, never a flat white disc
  else if (kind > 2.5) { b = exp(-x * 3.0) * (0.55 + 0.45 * hash(seed * 17.0 + floor(uT * 24.0))); }              // ember
  else if (kind > 1.5) { float ph = fract(uT * (5.0 + seed * 3.0) + seed * 7.0); b = (1.0 - x * x) * smoothstep(0.80, 0.90, ph); size *= 1.1; } // strobe
  else if (kind > 0.5) { float g = hash(seed * 53.0 + floor(uT * 26.0 + seed * 9.0)); b = (1.0 - x * x) * step(0.60, g) * 1.45; } // glitter
  b *= pow(tr, 2.2) * mix(1.0, 0.44, step(0.5, aTrail));
  size *= mix(0.45, 0.88, tr);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(1.0, -mv.z);
  // seen through smoke: dimmer, warmer, spread into a halo
  float haze = uHaze;
  col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(1.0, 0.82, 0.66), haze * 0.6) * (1.0 - haze * 0.82);
  float px = size * uScale / d * (1.0 + haze * 0.6);
  float lo = 1.0 * uPx;
  // a star smaller than a pixel keeps its total light: draw it one pixel wide and dimmer
  b *= min(1.0, pow(px / lo, 1.25));
  // keep every star a sharp fine point rather than a blown-out disc
  float hi = 5.5 * uPx; if (px > hi) { b *= (hi / px); px = hi + (px - hi) * 0.18; }
  gl_PointSize = clamp(px, lo, 16.0 * uPx);
  vCol = col * b * 0.92; vSoft = kind > 3.5 && kind < 4.5 ? 1.0 : 0.0;
}`;
const FRAG = `
varying vec3 vCol; varying float vSoft;
void main(){
  vec2 q = gl_PointCoord - 0.5; float r2 = dot(q, q) * 4.0; if (r2 > 1.0) discard;
  float a = mix(exp(-r2 * 8.5), exp(-r2 * 3.0) * (1.0 - r2), vSoft);
  gl_FragColor = vec4(vCol * a, 1.0);
}`;

const SMOKE_VERT = `
attribute vec3 aPos; attribute vec4 aInfo; // birth, life, size, seed
uniform float uT; uniform vec3 uWind;
uniform vec3 uFlashPos[${FLASHES}]; uniform vec3 uFlashCol[${FLASHES}];
varying vec2 vUv; varying vec3 vLight; varying float vA; varying float vSeed;
void main(){
  float age = uT - aInfo.x, life = aInfo.y;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float x = age / life, seed = aInfo.w;
  // carried by the wind, rising a little, wandering
  vec3 p = aPos + uWind * age + vec3(sin(seed * 40.0 + age * 0.21) * 6.0, age * (0.6 + seed * 0.8), cos(seed * 31.0 + age * 0.17) * 6.0);
  float size = aInfo.z * (0.65 + 2.1 * sqrt(x)) + age * 1.25;
  vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += position.xy * size;
  gl_Position = projectionMatrix * mv; vUv = position.xy; vSeed = seed;
  vA = smoothstep(0.0, 0.04, x) * (1.0 - smoothstep(0.42, 1.0, x)) * mix(0.34, 0.18, x);
  vec3 l = vec3(0.085, 0.095, 0.125); // city glow on the underside of the drifting plume
  for (int i = 0; i < ${FLASHES}; i++) { vec3 d = uFlashPos[i] - p; l += uFlashCol[i] * 0.14 * 24000.0 / (dot(d, d) + 24000.0); }
  vLight = min(l, vec3(0.68));
}`;
const SMOKE_FRAG = `
varying vec2 vUv; varying vec3 vLight; varying float vA; varying float vSeed;
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f); return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
void main(){
  float r = length(vUv); if (r > 1.0) discard;
  vec2 q = vUv * 2.2 + vSeed * 37.0;
  float n = vnoise(q) * 0.6 + vnoise(q * 2.3) * 0.3 + vnoise(q * 5.1) * 0.1;
  float a = (1.0 - smoothstep(0.12, 1.0, r + (n - 0.5) * 0.72)) * vA;
  gl_FragColor = vec4(vec3(0.68, 0.70, 0.74) * vLight * (0.72 + 0.58 * n), a);
}`;

export function createFireworks(show, { scene, cityFlash, trail = 8 }) {
  const u = { uT: { value: 0 }, uScale: { value: 800 }, uTrail: { value: trail }, uWind: { value: new T.Vector3() }, uHaze: { value: 0 }, uPx: { value: 1 } };
  const material = (K) => new T.ShaderMaterial({ uniforms: { ...u, uTrail: { value: K } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const starMat = material(trail), dustMat = material(1);
  const group = new T.Group(); group.name = 'fireworks';
  const trailAttr = (K) => new T.Float32BufferAttribute(Float32Array.from({ length: K }, (_, i) => i), 1);
  const dummy = (K) => new T.Float32BufferAttribute(new Float32Array(K * 3), 3);
  function build(chunks, K, mat) {
    return chunks.map((c) => {
      const g = new T.InstancedBufferGeometry(); g.instanceCount = c.count;
      g.setAttribute('position', dummy(K)); g.setAttribute('aTrail', trailAttr(K));
      const ib = new T.InstancedInterleavedBuffer(c.data, STRIDE, 1);
      const A = (name, size, off) => g.setAttribute(name, new T.InterleavedBufferAttribute(ib, size, off));
      A('aOrigin', 3, FIELDS.origin); A('aVel', 3, FIELDS.vel); A('aTime', 2, FIELDS.time); A('aCol1', 3, FIELDS.col1); A('aCol2', 3, FIELDS.col2); A('aPhys', 4, FIELDS.phys); A('aKind', 2, FIELDS.kind); A('aParent', 2, FIELDS.parent);
      const m = new T.Points(g, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; group.add(m);
      return { t0: c.t0, t1: c.t1, mesh: m };
    });
  }
  const sets = [...build(show.stars, trail, starMat), ...build(show.dust, 1, dustMat)];

  // smoke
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
      for (let i = lo; i < bursts.length && bursts[i].t <= t; i++) { const b = bursts[i], a = t - b.t, I = b.power * Math.exp(-a * 3.2) * (a < 0.05 ? 2.2 : 1); if (I > 0.004) live.push([I, b]); glow.x += b.c[0] * I; glow.y += b.c[1] * I; glow.z += b.c[2] * I; }
      live.sort((a, b) => b[0] - a[0]);
      for (let i = 0; i < FLASHES; i++) {
        const l = live[i];
        if (l) { cityFlash.uFlashPos.value[i].set(l[1].x, l[1].y, l[1].z); cityFlash.uFlashCol.value[i].set(l[1].c[0], l[1].c[1], l[1].c[2]).multiplyScalar(l[0] * 2.4); }
        else { cityFlash.uFlashPos.value[i].set(0, -9999, 0); cityFlash.uFlashCol.value[i].set(0, 0, 0); }
      }
      // smoke across the sight line (the same rule as the spots list), refreshed a few times a second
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

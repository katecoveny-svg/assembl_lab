// Titiwai — Waitomo glow-worm caves. assembl lab. Plain three.js (WebGL2).
// Lens gather (golden-angle spiral, per-pixel spin) ported to GLSL from Akella codevember 2026 24-nest/src/lens.ts.
// Wet-rock shading, shell-free procedural limestone and the drip ripples are written for this piece; see CREDIT.md.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const Q = new URLSearchParams(location.search);
const STILL = Q.has('still') ? Math.min(1, Math.max(0, parseFloat(Q.get('still')) || 0)) : null;
const coarse = matchMedia('(pointer:coarse)').matches;
const LOW = Q.get('quality') === 'low' || (Q.get('quality') !== 'high' && coarse && Math.min(innerWidth, innerHeight) < 820);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (STILL !== null) document.body.classList.add('still');
const EMBED = Q.get('embed') === 'hero';
// path=ride (homepage): first-person boat ride out of the grotto, facing forward over the bow, through the mouth
const RIDE = Q.get('path') === 'ride';
const EXIT = Q.get('path') === 'exit' || RIDE;
if (EMBED) document.body.classList.add('embed');
const ORIGIN_OK = o => /^https:\/\/([a-z0-9-]+\.)*assembl\.co\.nz$/.test(o) || /^https:\/\/([a-z0-9-]+\.)*pages\.dev$/.test(o) || /^https:\/\/([a-z0-9-]+\.)*assembl-studio\.workers\.dev$/.test(o) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
let parentOrigin = null;
try { const ro = document.referrer ? new URL(document.referrer).origin : null; if (ro && ORIGIN_OK(ro)) parentOrigin = ro; } catch (e) {}
if (Q.get('dark') === '1') document.body.classList.add('dark');

const canvas = document.getElementById('c');
var basePitch = 0.07;
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: STILL !== null }); }
catch (e) { document.getElementById('fallback').style.display = 'grid'; throw e; }
const DPR = LOW ? Math.min(devicePixelRatio, 1.25) : Math.min(devicePixelRatio, 1.75);
renderer.setPixelRatio(DPR);
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

// ---------- noise (CPU) ----------
function h3(x, y, z) { let n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), xf), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), xf), yf),
           l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), xf), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), xf), yf), zf) * 2 - 1;
}
function fbm(x, y, z, o = 4) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; }
let seed = 0x9e3779b9; const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // mulberry32

// ---------- the cave path ----------
const path = new THREE.CatmullRomCurve3([
  [0, 0, 8], [0, 0, 0], [1.8, 0, -14], [-1.6, 0, -30], [1.2, 0, -46], [3.5, 0, -62], [0.5, 0, -80], [-2.5, 0, -96], [0, 0, -112], [2, 0, -128],
].map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
const LEN = path.getLength();
const grotto = s => smooth(0.2, 0.36, s) * (1 - smooth(0.95, 1.0, s));
function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
const UP = new THREE.Vector3(0, 1, 0);
function frame(s) {
  const c = path.getPointAt(s), t = path.getTangentAt(s);
  const r = new THREE.Vector3().crossVectors(t, UP).normalize();
  return { c, t, r };
}
// surface point of the cave at path s and angle th (0 = right waterline, PI/2 = roof, PI = left waterline)
function surface(s, th, F) {
  F = F || frame(s);
  const g = grotto(s);
  const W = 3.2 + 8.5 * g + 1.2 * fbm(s * 9, 1.3, 0.2, 2);
  const H = 3.0 + 2.6 * g + 1.0 * fbm(s * 7, 4.1, 2.2, 2);
  const cs = Math.cos(th), sn = Math.sin(th);
  const x = W * Math.sign(cs) * Math.pow(Math.abs(cs), 0.55);
  const y = sn > 0 ? H * Math.pow(sn, 0.7) : 1.8 * sn;
  const p = F.c.clone().addScaledVector(F.r, x).addScaledVector(UP, y);
  const out = new THREE.Vector3().addScaledVector(F.r, x / W).addScaledVector(UP, Math.max(y, -1) / H).normalize();
  let d = 1.25 * fbm(p.x * 0.22, p.y * 0.3, p.z * 0.22, 4) + 1.4 * fbm(p.x * 0.07 + th * 0.8, p.y * 0.1, p.z * 0.07, 3) + 0.35 * fbm(p.x * 1.1, p.y * 1.3, p.z * 1.1, 3);
  // flowstone flutes: vertical ridges on the walls
  const wall = Math.abs(cs);
  d += wall * 0.10 * Math.sin(p.x * 3.1 + p.z * 1.7 + 4 * fbm(p.x * 0.5, p.y * 0.15, p.z * 0.5, 2));
  // scalloped roof pockets
  d += Math.max(0, sn) * 0.4 * Math.abs(fbm(p.x * 0.6, 0, p.z * 0.6, 3));
  return p.addScaledVector(out, d);
}

// ---------- cave mesh ----------
const NS = LOW ? 260 : 460, NT = LOW ? 64 : 110;
const TH0 = -0.35, TH1 = Math.PI + 0.35;
function buildCave() {
  const pos = new Float32Array((NS + 1) * (NT + 1) * 3), cen = new Float32Array((NS + 1) * (NT + 1) * 4);
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, F = frame(s), g = grotto(s);
    for (let j = 0; j <= NT; j++) {
      const th = TH0 + (TH1 - TH0) * j / NT, p = surface(s, th, F), k = i * (NT + 1) + j;
      pos.set([p.x, p.y, p.z], k * 3);
      cen.set([F.c.x, F.c.y + 2.2 + 3 * g, F.c.z, s], k * 4);
    }
  }
  const idx = [];
  for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) {
    const a = i * (NT + 1) + j, b = a + NT + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCen', new THREE.BufferAttribute(cen, 4));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
// stalactites hanging from the roof
function buildStalactites() {
  const parts = [];
  const N = LOW ? 160 : 420;
  for (let n = 0; n < N; n++) {
    const s = 0.03 + rnd() * 0.94, th = Math.PI / 2 + (rnd() - 0.5) * 2.2, F = frame(s);
    const p = surface(s, th, F);
    const big = rnd() < 0.12 * grotto(s);
    const len = big ? 0.8 + rnd() * 2.2 : 0.12 + rnd() * 0.7 * rnd();
    const rad = len * (0.09 + rnd() * 0.08) + (big ? 0.08 : 0.01);
    const cone = new THREE.ConeGeometry(rad, len, 11, 6, true);
    cone.rotateX(Math.PI); cone.translate(0, -len / 2 + 0.15, 0);
    const pa = cone.attributes.position;
    for (let v = 0; v < pa.count; v++) {
      const x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v), w = 1 + 0.35 * vnoise(x * 9 + n, y * 5, z * 9);
      pa.setXYZ(v, x * w, y, z * w);
    }
    cone.translate(p.x, p.y, p.z);
    const F2 = frame(s);
    const cen = new Float32Array(pa.count * 4);
    for (let v = 0; v < pa.count; v++) cen.set([F2.c.x, F2.c.y + 2.2 + 3 * grotto(s), F2.c.z, s], v * 4);
    cone.setAttribute('aCen', new THREE.BufferAttribute(cen, 4));
    cone.deleteAttribute('uv');
    parts.push(cone);
  }
  const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}

const NOISE_GLSL = /* glsl */`
float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p*=2.07; a*=.5;} return s; }
`;

const U = {
  uTime: { value: 0 }, uEntr: { value: new THREE.Vector3(0, 2.5, 9) }, uDark: { value: 0 },
  uGlowCol: { value: new THREE.Color(0.20, 0.72, 1.0) }, uDist: { value: new THREE.Vector4(0, -99, 0, -99) },
};
const rockMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: /* glsl */`
    attribute vec4 aCen; varying vec3 vP; varying vec3 vN; varying vec4 vCen;
    void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; vN = normalize(mat3(modelMatrix)*normal); vCen = aCen;
      gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uTime, uDark; uniform vec3 uEntr, uGlowCol;
    varying vec3 vP; varying vec3 vN; varying vec4 vCen;
    ${NOISE_GLSL}
    void main(){
      vec3 n = normalize(vN); if (any(isnan(n))) n = vec3(0.,-1.,0.);
      // micro relief: perturb the normal with noise gradient
      float e = .04; vec3 q = vP*3.1;
      float b0 = fbm(q); vec3 gr = vec3(fbm(q+vec3(e,0,0))-b0, fbm(q+vec3(0,e,0))-b0, fbm(q+vec3(0,0,e))-b0)/e;
      n = normalize(n - gr*.09);
      // limestone albedo: pale strata, flowstone streaks, dark mud at the waterline
      float strata = .5+.5*sin(vP.y*5.0 + fbm(vP*.45)*11.0); strata = mix(.5, strata, .45);
      float streak = fbm(vec3(vP.x*4., vP.y*.35, vP.z*4.));
      vec3 lime = mix(vec3(.50,.47,.42), vec3(.66,.62,.55), strata);
      lime = mix(lime, vec3(.78,.70,.58), smoothstep(.55,.75,streak)*.6);     // calcite flowstone
      lime *= .65+.5*fbm(vP*1.7);
      float wl = smoothstep(1.1, .0, vP.y);
      lime = mix(lime, vec3(.07,.065,.055), wl*.85);
      float mossy = smoothstep(16., 3., length(vP - uEntr)) * smoothstep(.35,.6,fbm(vP*2.3));
      lime = mix(lime, vec3(.12,.30,.05), mossy*.95);                          // mud and tide mark
      float wet = clamp(.35 + .9*smoothstep(.45,.7,streak) + wl, 0., 1.);
      vec3 V = normalize(cameraPosition - vP);
      float s = vCen.w;
      float glow = smoothstep(.12,.34,s)*(1.-smoothstep(.95,1.,s))*.85 + .15;
      // light from the glow-worm field above the channel
      vec3 Lg = normalize(vCen.xyz - vP);
      float dg = length(vCen.xyz - vP);
      float diff = max(dot(n,Lg),0.)*.75 + .25*max(-n.y,0.);
      vec3 col = lime * uGlowCol * diff * glow * (0.075 / (1. + dg*.08)) * (1.-.5*uDark);
      vec3 Hh = normalize(Lg+V); float sp = pow(max(dot(n,Hh),0.), mix(18.,140.,wet));
      col += uGlowCol * sp * wet * glow * .10;
      float rim = pow(1.-max(dot(n,V),0.), 4.) * smoothstep(-.2,.6,dot(n,Lg));
      col += uGlowCol * rim * glow * (.3+wet) * .09;
      // daylight spilling in from the entrance
      vec3 Le = uEntr - vP; float de = length(Le); Le/=de;
      float ent = 0.7 / (1. + de*de*.09) * exp(-de*.045);
      vec3 dayc = vec3(.85,.92,.86);
      col += lime * dayc * ent * (max(dot(n,Le),0.)*.85+.15) * (1.-uDark);
      vec3 He = normalize(Le+V); col += dayc * ent * pow(max(dot(n,He),0.), mix(20.,160.,wet)) * wet * .35 * (1.-uDark);
      // dark haze: blue-green where the glow is, falling to black with distance
      float d = length(cameraPosition - vP);
      float fog = 1. - exp(-d*.065);
      vec3 haze = uGlowCol*.00025*glow + dayc*ent*.003;
      col = mix(col, haze, fog);
      if (any(isnan(col)) || any(isinf(col))) col = vec3(0.);
      gl_FragColor = vec4(min(col, vec3(20.)), 1.);
    }`,
});

// ---------- glow-worms, threads and droplets ----------
function buildGlow() {
  const N = LOW ? 26000 : 40000;
  const P = [], A = [], TH = [], TA = [], BP = [], BA = [];
  let placed = 0, guard = 0;
  // fractures in the roof: short random-walk cracks; larvae cluster along them
  let crack = null;
  while (placed < N && guard++ < N * 20) {
    if (!crack || crack.left <= 0) {
      let s0; do { s0 = 0.06 + rnd() * 0.94; } while (rnd() > 0.05 + grotto(s0) + 0.3 * smooth(0.3, 0.5, s0) + 0.4 * smooth(0.7, 0.9, s0));
      crack = { s: s0, th: Math.PI / 2 + (rnd() - 0.5) * 2.7, a: rnd() * 6.2832, left: 3 + Math.floor(rnd() * 8) };
    }
    crack.left--;
    crack.a += (rnd() - 0.5) * 2.4;
    const step = 0.08 + rnd() * 0.2;
    crack.s += Math.cos(crack.a) * step / LEN; crack.th += Math.sin(crack.a) * step / 7;
    if (crack.s < 0.05 || crack.s > 0.999 || crack.th < 0.25 || crack.th > Math.PI - 0.25) { crack.left = 0; continue; }
    if (rnd() < 0.2) continue; // gaps along the crack
    const s = crack.s, th = crack.th, F = frame(s);
    crack.pc = null;
    const cl = Math.floor(rnd() * 97);
    const k = 1 + Math.floor(Math.pow(rnd(), 2) * 7);
    for (let c = 0; c < k && placed < N; c++) {
      const gr = Math.sqrt(-2 * Math.log(1 - rnd() * 0.999)) * 0.14, ga = rnd() * 6.2832;
      // isotropic 3D scatter around the cluster centre (no surface-parameter stretching)
      const s2 = s;
      const p = (c === 0 || !crack.pc) ? (crack.pc = surface(s, th, F)).clone() : crack.pc.clone();
      const u = rnd() * 2 - 1, phi = rnd() * 6.2832, sq = Math.sqrt(1 - u * u);
      p.x += sq * Math.cos(phi) * gr; p.y += u * gr * 0.5; p.z += sq * Math.sin(phi) * gr;
      if (p.y < 1.2) continue;
      // nudge out of the rock a little toward the channel
      const inward = new THREE.Vector3(F.c.x, p.y - 0.5, F.c.z).sub(p).normalize();
      p.addScaledVector(inward, 0.06);
      const br = 0.35 + 0.65 * Math.pow(rnd(), 1.6);
      P.push(p.x, p.y, p.z); A.push(br, (cl % 97) / 97, rnd(), s2);
      // threads: a few per larva, hanging straight down
      const nt = rnd() < (LOW ? 0.15 : 0.3) ? 1 : 0;
      for (let t = 0; t < nt; t++) {
        const ox = (rnd() - 0.5) * 0.05, oz = (rnd() - 0.5) * 0.05, L = 0.03 + 0.22 * Math.pow(rnd(), 2.2);
        const x = p.x + ox, z = p.z + oz;
        TH.push(x, p.y, z, x, p.y - L, z); TA.push(0, br, 1, br);
        const nb = 1 + Math.floor(L * 14);
        for (let b = 0; b < nb; b++) { const f = (b + 0.5 + (rnd() - 0.5) * 0.6) / nb; BP.push(x, p.y - L * f, z); BA.push(f, br * (0.6 + rnd() * 0.6), rnd()); }
      }
      placed++;
    }
  }
  // scattered singles between the clusters, anywhere on the roof and upper walls
  const NS1 = Math.floor(N * 0.35);
  for (let n = 0, g2 = 0; n < NS1 && g2 < NS1 * 20; g2++) {
    const s = 0.12 + rnd() * 0.88; if (rnd() > 0.1 + grotto(s)) continue;
    const th = Math.PI / 2 + (rnd() - 0.5) * 2.9, F = frame(s), p = surface(s, th, F);
    if (p.y < 1.0) continue;
    const inward = new THREE.Vector3(F.c.x, p.y - 0.5, F.c.z).sub(p).normalize(); p.addScaledVector(inward, 0.06);
    P.push(p.x, p.y, p.z); A.push(0.25 + 0.6 * rnd(), rnd(), rnd(), s); n++; placed++;
  }
  return { P, A, TH, TA, BP, BA, placed };
}
const G = buildGlow();
const glowGeo = new THREE.BufferGeometry();
glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3));
glowGeo.setAttribute('aA', new THREE.Float32BufferAttribute(G.A, 4));
const GLOW_FN = /* glsl */`
  uniform float uTime, uDark; uniform vec4 uDist;
  float worm(vec3 p, vec4 a){
    // slow breathing per cluster
    float br = .72 + .28*sin(uTime*(.18+.1*a.y) + a.y*40. + a.z*1.5);
    // dimming when disturbed: fade over a couple of seconds, return over ~25 s
    float dt = uTime - uDist.w;
    float near = exp(-pow(length(p - uDist.xyz)/3.2, 2.));
    float dim = (dt > 0.) ? (1. - exp(-dt*1.6)) * exp(-dt/14.) : 0.;
    return a.x * br * (1. - .93*near*clamp(dim*1.4,0.,1.));
  }`;
const glowMat = new THREE.ShaderMaterial({
  defines: { GLOWCLAMP: LOW ? '4.0' : '5.0' },
  uniforms: { ...U, uPx: { value: 1 }, uCap: { value: 9 } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    attribute vec4 aA; uniform float uPx, uCap; varying float vB; varying float vSz;
    ${GLOW_FN}
    void main(){
      vec4 mv = viewMatrix*modelMatrix*vec4(position,1.);
      vB = worm((modelMatrix*vec4(position,1.)).xyz, aA);
      float d = -mv.z;
      d = max(d, 0.05); float sz0 = uPx * (0.05*400.) / d; float sz = min(sz0, uCap);
      vSz = sz;
      vB *= exp(-d*.028) * smoothstep(.5, 2.0, d) * mix(.55, 1., smoothstep(3., 10., d)) * min(1., pow(uCap/sz0, 1.2));
      vB = clamp(vB, 0., 4.);
      gl_PointSize = max(sz, 2.8);
      vB *= min(1., sz*sz/(1.6*1.6) + .0) ;       // energy-conserving when sub-pixel
      vB *= clamp(sz/2.2, .3, 1.);
      gl_Position = projectionMatrix*mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uGlowCol; uniform float uDark; varying float vB; varying float vSz;
    void main(){
      vec2 c = gl_PointCoord*2.-1.; float r2 = dot(c,c); if(r2>1.) discard;
      float core = exp(-r2*12.); float halo = exp(-r2*4.)*.16;
      vec3 col = mix(uGlowCol, vec3(.55,.9,1.), core*.25);
      gl_FragColor = vec4(min(col*(core*150.0+halo*1.6*2.*(1.-.5*uDark))*vB*(1.+.5*uDark), vec3(GLOWCLAMP)), 1.);
    }`,
});
const glowPts = new THREE.Points(glowGeo, glowMat);
glowPts.frustumCulled = false;

// silk threads as soft camera-facing ribbons (at least ~1.8 px wide, so they blur instead of aliasing)
const thrPos = [], thrA = [], thrIdx = [];
for (let i = 0, q = 0; i < G.TH.length; i += 6, q++) {
  const br = G.TA[q * 4 + 1];
  for (const [o, f] of [[0, 0], [3, 1]]) for (const side of [-1, 1]) { thrPos.push(G.TH[i + o], G.TH[i + o + 1], G.TH[i + o + 2]); thrA.push(f, br, side); }
  const k = q * 4; thrIdx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
}
const thrGeo = new THREE.BufferGeometry();
thrGeo.setAttribute('position', new THREE.Float32BufferAttribute(thrPos, 3));
thrGeo.setAttribute('aT', new THREE.Float32BufferAttribute(thrA, 3));
thrGeo.setIndex(thrIdx);
const thrMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uPx: glowMat.uniforms.uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 aT; uniform float uPx; varying vec3 vT; varying float vD; varying float vW;
    void main(){ vT=aT; vec4 mv=viewMatrix*modelMatrix*vec4(position,1.); vD=-mv.z;
      float pxPerM = uPx*400./vD; float wPx = max(1.8, 0.0012*pxPerM); vW = 1.8/wPx;
      mv.x += aT.z * 0.5 * wPx / pxPerM; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 uGlowCol; uniform float uDark; varying vec3 vT; varying float vD; varying float vW;
    void main(){ float a = 1.-vT.x; a = a*a*.85+.15; float prof = exp(-vT.z*vT.z*2.5);
      gl_FragColor = vec4(uGlowCol*a*vT.y*prof*min(1.,vW*1.4)*.06*smoothstep(8.,2.,vD)*(1.+.5*uDark),1.); }`,
});
const threads = new THREE.Mesh(thrGeo, thrMat); threads.frustumCulled = false;

const beadGeo = new THREE.BufferGeometry();
beadGeo.setAttribute('position', new THREE.Float32BufferAttribute(G.BP, 3));
beadGeo.setAttribute('aB', new THREE.Float32BufferAttribute(G.BA, 3));
const beadMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uPx: glowMat.uniforms.uPx, uCap: glowMat.uniforms.uCap }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 aB; uniform float uPx, uTime, uCap; varying float vB;
    void main(){ vec4 mv=viewMatrix*modelMatrix*vec4(position,1.); float d=-mv.z;
      float sz = min(uPx*(0.014*400.)/d, uCap*.6); gl_PointSize=max(sz,1.8); 
      // droplets catch the larva's light above them, and glint as the eye moves
      float glint = .35+.65*pow(.5+.5*sin(aB.z*60. + d*3.0 + uTime*.3), 6.);
      vB = smoothstep(.6,1.8,d)*aB.y*(1.-aB.x*.75)*glint*clamp(sz/1.2,.2,1.)*smoothstep(12.,3.,d);
      gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 uGlowCol; uniform float uDark; varying float vB;
    void main(){ vec2 c=gl_PointCoord*2.-1.; float r2=dot(c,c); if(r2>1.) discard;
      gl_FragColor=vec4(mix(uGlowCol,vec3(.8,1.,1.),.4)*exp(-r2*7.)*vB*4.5*(1.+.6*uDark),1.); }`,
});
const beads = new THREE.Points(beadGeo, beadMat); beads.frustumCulled = false;

// drifting motes in the air near the boat (dim, glow-lit)
const MN = LOW ? 250 : 700, mp = new Float32Array(MN * 3);
for (let i = 0; i < MN; i++) mp.set([(rnd() - .5) * 14, 0.3 + rnd() * 5, (rnd() - .5) * 14], i * 3);
const moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
const moteMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uEye: { value: new THREE.Vector3() }, uPx: glowMat.uniforms.uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `uniform vec3 uEye; uniform float uTime, uPx; varying float vA;
    void main(){ vec3 p = position + vec3(sin(uTime*.07+position.y)*.4, sin(uTime*.05+position.x)*.2, cos(uTime*.06+position.z)*.4);
      p.xz = uEye.xz + mod(p.xz - uEye.xz + 7., 14.) - 7.;
      vec4 mv = viewMatrix*vec4(p,1.); float d=-mv.z; gl_PointSize = max(uPx*(0.006*400.)/d, 1.); vA = clamp(1.-d/7.,0.,1.)*clamp(d-.3,0.,1.)*smoothstep(1.,3.,p.y);
      gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 uGlowCol; varying float vA; void main(){ vec2 c=gl_PointCoord*2.-1.; gl_FragColor=vec4(uGlowCol*exp(-dot(c,c)*4.)*vA*.10,1.); }`,
});
const motes = new THREE.Points(moteGeo, moteMat); motes.frustumCulled = false;

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0, 0, 0);
const cave = new THREE.Mesh(buildCave(), rockMat); cave.frustumCulled = false;
const stal = new THREE.Mesh(buildStalactites(), rockMat); stal.frustumCulled = false;
scene.add(cave, stal, glowPts, threads, beads, motes);
// entrance: a soft daylight opening behind the boat at the start
const entr = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.ShaderMaterial({
  uniforms: U, depthWrite: true,
  vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: `uniform float uDark; varying vec2 vUv; varying vec3 vP;
    ${NOISE_GLSL}
    void main(){ // soft overcast daylight; a hazy, distant treeline
      vec2 q = vP.xy;
      vec3 skyc = mix(vec3(1.08,1.04,.88), vec3(.92,1.0,1.08), smoothstep(2.,12.,q.y))*1.35;
      float tl = 2.6 + 1.6*fbm(vec3(q.x*.18, 0., 1.)) + .5*fbm(vec3(q.x*.9, 0., 2.));
      float tree = smoothstep(tl+.25, tl-.25, q.y);
      vec3 col = mix(skyc, vec3(.20,.36,.14)*(.8+.5*fbm(vec3(q*1.5,3.))), tree*.95);
      gl_FragColor = vec4(col*(1.-uDark),1.); }`,
}));
entr.position.set(0, 4, 24); entr.rotation.y = Math.PI; scene.add(entr);

// ---------- boat bow, guide rope, daylight shaft ----------
const darkMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `varying vec3 vP; varying vec3 vN; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: `uniform vec3 uGlowCol, uEntr; uniform float uDark; varying vec3 vP; varying vec3 vN;
    void main(){ vec3 n=normalize(vN); vec3 V=normalize(cameraPosition-vP); if(dot(n,V)<0.) n=-n;
      vec3 L=normalize(vec3(0.,1.,0.)+n*.2); float up=max(n.y,0.);
      float sp=pow(max(dot(reflect(-V,n),vec3(0.,1.,0.)),0.),30.);
      float rim=pow(1.-max(dot(n,V),0.),3.);
      vec3 Le=uEntr-vP; float de=length(Le); float ent=1.3/(1.+de*de*.09)*exp(-de*.045)*(1.-uDark);
      vec3 col = vec3(.5,.45,.4)*uGlowCol*(up*.08+.01) + uGlowCol*(sp*.25+rim*.08) + vec3(.06,.055,.05)*ent*max(dot(n,normalize(Le)),0.)*.6;
      ${RIDE ? 'float grain = .72 + .28*sin(vP.x*37.+vP.z*2.3+sin(vP.z*9.)); col = col*.3 + vec3(.34,.21,.12)*grain*(vec3(.16,.2,.2)*(.3+up*.7) + vec3(1.,.9,.75)*ent*1.4 + uGlowCol*rim*.15);' : ''}
      if (any(isnan(col))) col = vec3(0.); gl_FragColor=vec4(col,1.); }`,
});
function buildBoat() {
  // the open bow of a punt-like boat: two gunwales meeting at the prow, hull sides down to the water
  const pts = [[-0.62, 0.5], [-0.6, -0.3], [-0.5, -1.1], [-0.28, -1.75], [0, -2.1], [0.28, -1.75], [0.5, -1.1], [0.6, -0.3], [0.62, 0.5]].map(([x, z]) => new THREE.Vector3(x, 0.36, z));
  const curve = new THREE.CatmullRomCurve3(pts);
  const rail = new THREE.TubeGeometry(curve, 80, 0.035, 8, false); rail.scale(1, 0.7, 1);
  const N = 80, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const p = curve.getPointAt(i / N); pos.push(p.x, 0.34, p.z, p.x * 0.88, -0.05, p.z * 0.97); }
  for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx);
  rail.deleteAttribute('uv'); hull.computeVertexNormals();
  const g = new THREE.Group();
  g.add(new THREE.Mesh(rail, darkMat), new THREE.Mesh(hull, darkMat));
  // a thwart (seat) across the bow
  const th = new THREE.BoxGeometry(1.1, 0.04, 0.22); th.translate(0, 0.25, -0.35); g.add(new THREE.Mesh(th, darkMat));
  g.traverse(o => (o.frustumCulled = false));
  return g;
}
const boat = buildBoat();
// guide rope strung along the channel, sagging between anchors
function buildRope() {
  const pts = [];
  for (let s = 0.02; s <= 0.99; s += 0.0015) {
    const F = frame(s), seg = (s * LEN) / 7, f = seg - Math.floor(seg);
    pts.push(F.c.clone().addScaledVector(F.r, 1.15).addScaledVector(UP, 2.15 + 0.6 * grotto(s) - 0.28 * Math.sin(Math.PI * f)));
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, 0.011, 5, false); g.deleteAttribute('uv');
  const m = new THREE.Mesh(g, darkMat); m.frustumCulled = false; return m;
}
const rope = buildRope();
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 1.6, 18, 32, 1, true), new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vP; varying vec2 vUv; varying vec3 vN; void main(){ vUv=uv; vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: `uniform float uTime, uDark; varying vec3 vP; varying vec2 vUv; varying vec3 vN;
    ${NOISE_GLSL}
    void main(){ vec3 V=normalize(cameraPosition-vP); float edge=pow(abs(dot(normalize(vN),V)),1.5);
      float n=fbm(vec3(vP.x*1.2, vP.y*.3+uTime*.03, vP.z*.25));
      float a = edge * smoothstep(0.,.35,vUv.y) * (.4+.9*n) * (1.-uDark);
      gl_FragColor=vec4(vec3(1.,.98,.9)*a*.9,1.); }`,
}));
shaft.rotation.x = -Math.PI / 2 - 0.32; shaft.position.set(0.6, 2.6, 2.0); shaft.frustumCulled = false;
scene.add(boat, rope, shaft);

// ---------- ponga and hanging ferns at the cave mouth (ponga builder from Kate's agency-home/hero/scene.js) ----------
const silMat = new THREE.ShaderMaterial({
  uniforms: U, vertexColors: true, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vC; varying vec3 vP; void main(){ vC=color; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: `uniform float uDark; varying vec3 vC; varying vec3 vP;
    void main(){ float d=length(cameraPosition-vP); float f=(1.-exp(-max(d-11.,0.)*.03))*.6;
      vec3 sil = vC*1.1 * (.6 + .8*fract(sin(dot(floor(vP*vec3(40.,9.,40.)),vec3(12.9,78.2,37.7)))*43758.5)); gl_FragColor=vec4(mix(sil, vec3(.92,.97,.93)*1.3, f)*(1.-uDark),1.); }`,
});
function buildPonga(seed, height) {
  let sd = seed; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const pos = [], col = [], idx = [];
  const top = new THREE.Color(0x3f7a24), under = new THREE.Color(0x8aa870), rach = new THREE.Color(0x5a4426), bark = new THREE.Color(0x4a3220);
  const quad = (a, b, c, d, cl) => { const i0 = pos.length / 3; for (const v of [a, b, c, d]) { pos.push(v.x, v.y, v.z); col.push(cl.r, cl.g, cl.b); } idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); };
  // trunk as a ribbon pair
  for (const [sx, sz] of [[1, 0], [0, 1]]) quad(new THREE.Vector3(-0.26 * sx, 0, -0.26 * sz), new THREE.Vector3(-0.17 * sx, height, -0.17 * sz), new THREE.Vector3(0.17 * sx, height, 0.17 * sz), new THREE.Vector3(0.26 * sx, 0, 0.26 * sz), bark);
  const fronds = 11 + Math.floor(rnd() * 4);
  for (let f = 0; f < fronds; f++) {
    const az = (f / fronds) * Math.PI * 2 + rnd() * 0.3;
    const len = 1.7 + rnd() * 0.7, lift = 0.55 + rnd() * 0.35;
    const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), side = new THREE.Vector3(-dir.z, 0, dir.x);
    const P = (t) => dir.clone().multiplyScalar(t * len).add(new THREE.Vector3(0, height + lift * Math.sin(t * Math.PI * 0.62) - t * t * 0.9, 0));
    const N = 22;
    for (let k = 0; k < N; k++) {
      const t0 = k / N, t1 = (k + 1) / N, a = P(t0), b = P(t1);
      quad(a.clone().addScaledVector(side, -0.012), b.clone().addScaledVector(side, -0.008), b.clone().addScaledVector(side, 0.008), a.clone().addScaledVector(side, 0.012), rach);
      if (t0 < 0.08) continue;
      const pl = 0.36 * Math.sin(Math.PI * Math.min(1, (t0 - 0.04) / 0.98)) + 0.03;
      for (const sgn of [-1, 1]) {
        const tip = a.clone().addScaledVector(side, sgn * pl).addScaledVector(dir, pl * 0.35); tip.y -= pl * 0.28;
        const w = (b.clone().sub(a)).multiplyScalar(0.45);
        quad(a, a.clone().add(w), tip, tip.clone().sub(w.clone().multiplyScalar(0.3)), sgn > 0 ? top : under);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, silMat); m.frustumCulled = false; return m;
}
// hanging vines and small ferns over the lip: drooping strands with leaflets
function buildDrapes() {
  const pos = [], col = [], idx = [], c0 = new THREE.Color(0x24331c);
  const quad = (a, b, c, d) => { const i0 = pos.length / 3; for (const v of [a, b, c, d]) { pos.push(v.x, v.y, v.z); col.push(c0.r, c0.g, c0.b); } idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); };
  const F0 = frame(0.0);
  for (let n = 0; n < 34; n++) {
    const side = rnd() < 0.5 ? 0 : 1, th = side ? Math.PI - 0.3 - Math.pow(rnd(), 1.6) * 1.2 : 0.3 + Math.pow(rnd(), 1.6) * 1.2;
    const top = surface(0.0, th, F0); top.z += 0.6 + rnd() * 0.8;
    const L = 0.2 + 3.0 * Math.pow(rnd(), 2.5), sway = (rnd() - 0.5) * 0.4;
    let prev = top.clone();
    const segs = 6 + Math.floor(rnd() * 12);
    for (let k = 1; k <= segs; k++) {
      const t = k / segs, p = top.clone().add(new THREE.Vector3(sway * t * t, -L * t, 0.15 * Math.sin(t * 3 + n)));
      quad(prev.clone().add(new THREE.Vector3(-0.008, 0, 0)), p.clone().add(new THREE.Vector3(-0.006, 0, 0)), p.clone().add(new THREE.Vector3(0.006, 0, 0)), prev.clone().add(new THREE.Vector3(0.008, 0, 0)));
      // leaflets
      for (const sg of [-1, 1]) {
        if (rnd() < 0.3) continue; const lw = 0.04 + 0.14 * (1 - t) * rnd();
        const tip = p.clone().add(new THREE.Vector3(sg * lw, -lw * 0.6, 0));
        quad(p, p.clone().add(new THREE.Vector3(0, -0.04, 0)), tip, tip.clone().add(new THREE.Vector3(0, 0.03, 0)));
      }
      prev = p;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, silMat); m.frustumCulled = false; return m;
}
const mouth = new THREE.Group();
[[-4.2, 0, 11.5, 4.2, 11], [3.6, 0, 12.5, 5.0, 23], [-1.5, 0, 17, 5.6, 37], [5.8, 0, 16, 4.4, 51], [-6.5, 0, 15, 5.2, 67], [1.2, 0, 21, 6, 79]]
  .forEach(([x, y, z, h, sd]) => { const pg = buildPonga(sd, h); pg.position.set(x, y - 0.3, z); pg.rotation.y = sd; pg.rotation.z = (Math.sin(sd) * 0.12); pg.rotation.x = Math.cos(sd * 1.7) * 0.08; mouth.add(pg); });
mouth.add(buildDrapes()); scene.add(mouth);
// ---------- still black water: planar mirror with drip rings ----------
const DRIPS = 6;
const waterShader = {
  name: 'CaveWater',
  uniforms: { color: { value: new THREE.Color() }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uTime: U.uTime, uDrips: { value: Array.from({ length: DRIPS }, () => new THREE.Vector4(0, 0, -99, 0)) }, uGlowCol: U.uGlowCol },
  vertexShader: /* glsl */`uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform float uTime; uniform vec4 uDrips[${DRIPS}]; uniform vec3 uGlowCol;
    varying vec4 vUv; varying vec3 vW;
    ${NOISE_GLSL}
    void main(){
      vec2 g = vec2(0.); float crest = 0.;
      for(int i=0;i<${DRIPS};i++){ vec4 d = uDrips[i]; float t = uTime - d.z; if(t<0.||t>7.) continue;
        vec2 dv = vW.xz - d.xy; float r = length(dv)+1e-4; float R = t*.42;
        for(int k=0;k<3;k++){ float rr = R - float(k)*.11; if(rr<0.) continue;
          float env = exp(-pow((r-rr)/.05,2.)) * exp(-t*.55) * d.w / (1.+rr*3.);
          float w = cos((r-rr)*55.)*env; g += dv/r * w; crest += max(w,0.); } }
      // a whisper of surface movement so the mirror is not glass
      vec2 m = vec2(noise(vec3(vW.xz*1.3, uTime*.05)), noise(vec3(vW.xz*1.3+9., uTime*.05)))-.5;
      vec4 uv = vUv; uv.xy += (g*.028 + m*.003)*uv.w;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 V = normalize(cameraPosition - vW);
      vec3 nW = normalize(vec3(-g.x*.6, 1., -g.y*.6));
      float fres = .02 + .98*pow(1.-max(dot(V,nW),0.),5.); fres = .6 + .4*fres;
      vec3 col = refl*fres*.92*mix(.45, 1., smoothstep(2., 12., length(cameraPosition - vW))) + uGlowCol*crest*.025;
      gl_FragColor = vec4(col,1.);
    }`,
};
const water = new Reflector(new THREE.PlaneGeometry(60, 180), {
  shader: waterShader, clipBias: 0.002, multisample: LOW ? 0 : 2,
  textureWidth: 512, textureHeight: 512,
});
water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -60);
scene.add(water);

// ---------- camera ----------
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 200);
// ---------- post: HDR target -> bloom -> lens + grade ----------
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4), samples: LOW ? 0 : 0 });
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.3, 0.25);
// clamp what feeds the bloom so stacked near points can't bloom into soft orbs
bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('gl_FragColor = mix( outputColor, texel, alpha );', 'vec4 o_ = mix( outputColor, texel, alpha ); if (any(isnan(o_)) || any(isinf(o_))) o_ = vec4(0.); gl_FragColor = clamp(o_, 0., 0.25);');
bloom.materialHighPassFilter.needsUpdate = true;
// keep bloom tight: only the small mips, so single bright points never become wide soft orbs
bloom.compositeMaterial.uniforms.bloomFactors.value = [1.0, 0.55, 0.15, 0.0, 0.0];
const finalMat = new THREE.ShaderMaterial({
  defines: { TAPS: (LOW || Q.has('nodof')) ? 0 : 28 },
  uniforms: { tC: { value: rt.texture }, tD: { value: rt.depthTexture }, uRes: { value: new THREE.Vector2() },
    uNear: { value: camera.near }, uFar: { value: camera.far }, uFocus: { value: 3 }, uAp: { value: 1.5 }, uMax: { value: 14 },
    uExp: { value: 1.6 }, uTime: { value: 0 }, uDark: U.uDark },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tC, tD; uniform vec2 uRes; uniform float uNear, uFar, uFocus, uAp, uMax, uExp, uTime, uDark; varying vec2 vUv;
    float lin(float z){ float n = z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-n*(uFar-uNear)); }
    float coc(vec2 uv){ float z = lin(texture2D(tD,uv).x); return clamp(min(0., uAp*(z-uFocus)/z), -uMax, 0.); }
    vec3 aces(vec3 x){ x*=.6; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
    void main(){
      vec3 col = texture2D(tC,vUv).rgb;
      #if TAPS > 0
      // thin lens gather: golden-angle spiral, per-pixel spin; a farther sample may reach no further than our own disc
      float mine = coc(vUv); float am = abs(mine);
      if (am > .8 || true) {
        vec4 sum = vec4(col,1.);
        float spin = fract(fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))*52.9829189)*6.2832;
        for (int i=0;i<TAPS;i++){
          float fi = float(i)+.5; float d = sqrt(fi/float(TAPS))*uMax; float a = fi*2.39996323+spin;
          vec2 suv = vUv + vec2(cos(a),sin(a))*d/uRes;
          float sc = coc(suv); float its = abs(sc);
          float reach = sc < mine ? its : min(its, am);
          float w = smoothstep(d-1., d+.5, reach);
          sum += vec4(texture2D(tC,suv).rgb,1.)*w;
        }
        col = sum.rgb/sum.a;
      }
      #endif
      // chromatic fringe toward the edges
      vec2 cc = vUv-.5; float r2 = dot(cc,cc);
      
      
      col *= uExp * (1.+ .25*uDark);
      col = aces(col);
      col *= mix(1.-r2*1.25, 1.-r2*1.8, uDark);  // vignette
      col = pow(max(col,0.), vec3(1./2.2));
      col = max(col - vec3(.035), 0.) / .965;
      float gr = h12(gl_FragCoord.xy + fract(uTime*7.3)*917.) - .5;
      col += gr * (.022 + .012*uDark) * (.35 + col);
      gl_FragColor = vec4(max(col,0.),1.);
    }`,
  depthTest: false, depthWrite: false,
});
const fsq = new FullScreenQuad(finalMat);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  const pw = Math.floor(w * DPR), ph = Math.floor(h * DPR);
  rt.setSize(pw, ph);
  const bs = LOW ? 0.35 : 0.5;
  bloom.setSize(Math.floor(pw * bs), Math.floor(ph * bs));
  finalMat.uniforms.uRes.value.set(pw, ph);
  const rs = LOW ? 0.4 : 0.6;
  water.getRenderTarget().setSize(Math.floor(pw * rs), Math.floor(ph * rs));
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 74 : 58; basePitch = w / h < 0.8 ? 0.36 : 0.2;
  camera.updateProjectionMatrix();
  glowMat.uniforms.uPx.value = ph / 1000 * (60 / camera.fov) * (w / h < 0.8 ? 1.5 : 1);
  glowMat.uniforms.uCap.value = 5.5 * DPR;
  finalMat.uniforms.uMax.value = (LOW ? 5 : 8) * DPR;
}
addEventListener('resize', resize); resize();

// ---------- motion and input ----------
const S0 = 0.035, S1 = 0.86;
const R0 = 0.56; // ride starts here, in the glow-worm grotto
const R1 = 0.075; // ride ends just inside the lip, the bright mouth filling the view ahead (the homepage cuts to the garden from here)
const rideS = (t) => R0 - (R0 - R1) * t;
let sTarget = STILL !== null ? (RIDE ? rideS(STILL) : EXIT ? S1 - (S1 - S0) * STILL : S0 + (S1 - S0) * STILL) : (RIDE ? R0 : EXIT ? S1 : S0), sNow = sTarget;
let yaw = 0, pitch = basePitch, yawT = 0, pitchT = basePitch;
let lastInput = performance.now();
if (!EMBED) addEventListener('wheel', e => { sTarget += e.deltaY * 0.00012; lastInput = performance.now(); }, { passive: true });
addEventListener('message', e => {
  if (!ORIGIN_OK(e.origin) || !e.data || e.data.type !== 'assembl-hero-scroll') return;
  parentOrigin = e.origin;
  const t = Math.min(1, Math.max(0, +e.data.t || 0));
  sTarget = RIDE ? rideS(t) : EXIT ? S1 - (S1 - S0) * t : S0 + (S1 - S0) * t; lastInput = performance.now() + 1e9;
});
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), yaw: yawT, pitch: pitchT }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (drag) {
    const dx = (e.clientX - drag.x) / innerWidth, dy = (e.clientY - drag.y) / innerHeight;
    yawT += dx * 2.2; pitchT += dy * 1.4;
    if (e.pointerType === 'touch' && !EMBED) sTarget -= dy * 0.03;
    drag.x = e.clientX; drag.y = e.clientY; lastInput = performance.now();
  } else if (e.pointerType === 'mouse') {
    yawT = -(e.clientX / innerWidth - 0.5) * 0.9; pitchT = basePitch - (e.clientY / innerHeight - 0.5) * 0.5;
  }
});
canvas.addEventListener('pointerup', e => {
  if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8 && performance.now() - drag.t < 400) disturb(e.clientX, e.clientY);
  drag = null;
});
addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === ' ') sTarget += 0.02;
  if (e.key === 'ArrowUp') sTarget -= 0.02;
  if (e.key === 'Escape' && document.body.classList.contains('dark')) setDark(false);
});
const ray = new THREE.Raycaster();
function disturb(cx, cy) {
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1), camera);
  const hit = ray.intersectObject(cave, false)[0];
  const p = hit ? hit.point : ray.ray.at(6, new THREE.Vector3());
  U.uDist.value.set(p.x, p.y, p.z, clock);
  sound.drip(0.5);
}

// ---------- sound (only after a tap): a hush of water and drips, all synthesised ----------
const sound = (() => {
  let ctx = null, master = null, on = false;
  function start() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = 0.35;
    src.connect(lp).connect(g).connect(master); src.start();
  }
  return {
    toggle() { if (!ctx) start(); on = !on; master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.8); if (on) ctx.resume(); return on; },
    drip(v = 0.25) {
      if (!on || !ctx) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; const f = 900 + Math.random() * 1300; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.05);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.12, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.4);
    },
  };
})();

// ---------- UI ----------
const $ = id => document.getElementById(id);
$('bInfo').onclick = () => { const o = $('info').classList.toggle('open'); $('bInfo').setAttribute('aria-expanded', o); };
$('bSound').onclick = () => $('bSound').setAttribute('aria-pressed', sound.toggle());
let wake = null;
async function setDark(on) {
  document.body.classList.toggle('dark', on);
  $('bDark').setAttribute('aria-pressed', on);
  $('info').classList.remove('open');
  try {
    if (on) {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      if ('wakeLock' in navigator) wake = await navigator.wakeLock.request('screen');
    } else {
      if (document.fullscreenElement) await document.exitFullscreen();
      if (wake) { wake.release(); wake = null; }
    }
  } catch (e) { /* fullscreen or wake lock refused: the mode still works */ }
}
$('bDark').onclick = () => setDark(true);
$('exitDark').onclick = () => setDark(false);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('dark') && !Q.has('dark')) setDark(false); });

// ---------- drips ----------
let dripI = 0, nextDrip = 1;
function addDrip(t) {
  const s = sNow + 0.004 + Math.random() * 0.03, F = frame(Math.min(0.99, s));
  const p = F.c.clone().addScaledVector(F.r, (Math.random() - 0.5) * 5);
  water.material.uniforms.uDrips.value[dripI++ % DRIPS].set(p.x, p.z, t, 0.6 + Math.random() * 0.6);
  sound.drip();
}

// ---------- loop ----------
let clock = STILL !== null ? 40 : 0, prev = performance.now(), darkK = document.body.classList.contains('dark') ? 1 : 0;
const look = new THREE.Vector3();
if (STILL !== null) { // seed a few rings for the still
  for (let i = 0; i < 4; i++) { const F = frame(Math.min(.99, sNow + 0.008 + i * 0.006)); water.material.uniforms.uDrips.value[i].set(F.c.x + (i - 1.5) * 1.3, F.c.z, clock - 0.6 - i * 1.1, 1); }
}
function frameLoop(now) {
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
  if (STILL === null) {
    clock += dt;
    if (!REDUCED && !EMBED && now - lastInput > 2500) sTarget += dt * 0.0016;
    if (clock > nextDrip) { addDrip(clock); nextDrip = clock + 0.8 + Math.random() * 2.2; }
  }
  sTarget = Math.min(S1, Math.max(S0, sTarget));
  sNow += (sTarget - sNow) * (STILL !== null ? 1 : Math.min(1, dt * 1.6));
  yaw += (yawT - yaw) * Math.min(1, dt * 3); pitch += (pitchT - pitch) * Math.min(1, dt * 3);
  pitchT = Math.max(-0.4, Math.min(0.9, pitchT)); yawT = Math.max(-1.6, Math.min(1.6, yawT));
  const F = frame(sNow);
  const bob = REDUCED ? 0 : Math.sin(clock * 0.6) * (RIDE ? 0.02 : 0.012);
  camera.position.copy(F.c).addScaledVector(UP, 1.05 + bob);
  if (EXIT && !RIDE) sNow = Math.max(sNow, 0.075);
  const back = RIDE ? Math.PI : EXIT ? Math.PI * (1 - smooth(S0 + 0.02, 0.32, sNow)) : Math.PI * (1 - smooth(S0, 0.1, sNow));
  const fwd = F.t.clone().applyAxisAngle(UP, yaw + back);
  look.copy(camera.position).add(fwd).addScaledVector(UP, Math.tan(pitch) - (RIDE ? 0.2 : 0));
  camera.lookAt(look);
  camera.rotateZ(REDUCED ? 0 : Math.sin(clock * 0.4) * (RIDE ? 0.014 : 0.006));
  if (RIDE) {
    // the bow sits ahead of the camera, prow toward the mouth, rocking gently with the water
    boat.position.copy(F.c).addScaledVector(F.t, -0.15);
    boat.lookAt(boat.position.clone().add(F.t)); boat.position.y += bob * 0.8;
    boat.rotateZ(REDUCED ? 0 : Math.sin(clock * 0.4 + 0.6) * 0.02); boat.rotateX(REDUCED ? 0 : Math.sin(clock * 0.6) * 0.008);
  } else {
  boat.position.copy(F.c).addScaledVector(UP, 0.0).addScaledVector(F.t, 0.5);
  boat.lookAt(boat.position.clone().sub(F.t)); boat.position.y += bob * 0.6;
  }
  moteMat.uniforms.uEye.value.copy(camera.position);
  shaft.visible = mouth.visible = entr.visible = sNow < 0.2;

  darkK += ((document.body.classList.contains('dark') ? 1 : 0) - darkK) * Math.min(1, dt * 1.2 + (STILL !== null ? 1 : 0));
  U.uDark.value = darkK; U.uTime.value = clock; finalMat.uniforms.uTime.value = clock;
  // focus on the roof ahead; near threads go soft
  ray.set(camera.position, camera.getWorldDirection(new THREE.Vector3()));
  const hit = ray.intersectObject(cave, false)[0];
  const fd = hit ? Math.min(4, Math.max(2.2, hit.distance * 0.5)) : 3;
  finalMat.uniforms.uFocus.value += (fd - finalMat.uniforms.uFocus.value) * (STILL !== null ? 1 : Math.min(1, dt * 2));
  bloom.strength = 0.35 + 0.25 * darkK; bloom.radius = 0.0;
  const adapt = smooth(S0, 0.11, sNow); // eye adapting from daylight to the dark
  finalMat.uniforms.uExp.value = 1.25 * (EXIT ? 1.0 + 0.5 * adapt : 0.3 + 1.2 * adapt);
  bloom.strength *= 0.25 + 0.75 * adapt;

  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
  if (!Q.has("nobloom")) bloom.render(renderer, null, rt, dt, false);
  renderer.setRenderTarget(null); fsq.render(renderer);
  if (!window.__shown && (window.__f2 = (window.__f2 || 0) + 1) > 2) {
    window.__shown = true; document.body.classList.add('live');
    if (EMBED && window.parent !== window && parentOrigin) window.parent.postMessage({ type: 'assembl-hero-ready' }, parentOrigin);
  }
  if (STILL !== null) { window.__frames = (window.__frames || 0) + 1; if (window.__frames > 2) window.__ready = true; }
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
window.__glow = { count: G.placed, low: LOW };
(Q.get('hide') || '').split(',').forEach(k => { const o = { glow: glowPts, beads, threads, motes, rope, boat, stal, mouth, shaft }[k]; if (o) o.visible = false; });

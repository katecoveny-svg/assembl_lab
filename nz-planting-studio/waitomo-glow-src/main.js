// Titiwai — Waitomo glow-worm caves. assembl lab. Plain three.js on WebGL2 (no WebGPU path: see agent rules).
// Cave geometry, glow-worm colonies and long beaded snares follow the homepage cave (agency-home/showcase/world/cave.js),
// re-expressed here in GLSL. Limestone: ambientCG Rock023 (CC0), triplanar. See waitomo-glow/CREDIT.md.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sharpness, cardWork } from '../../shared/sharp/sharp.mjs?v=1';

const TEX_COL = new URL('./tex/limestone-col.webp', import.meta.url).href;
const TEX_NRM = new URL('./tex/limestone-nrm.webp', import.meta.url).href;

const Q = new URLSearchParams(location.search);
const STILL = Q.has('still') ? Math.min(1, Math.max(0, parseFloat(Q.get('still')) || 0)) : null;
const coarse = matchMedia('(pointer:coarse)').matches;
const LOW = Q.get('quality') === 'low' || (Q.get('quality') !== 'high' && coarse && Math.min(innerWidth, innerHeight) < 820);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.get('motion') === 'reduce';
if (STILL !== null) document.body.classList.add('still');
if (REDUCED) document.body.classList.add('rm');
const EMBED = Q.get('embed') === 'hero';
// path=ride (homepage): first-person boat ride out of the grotto, facing forward over the bow, through the mouth
const RIDE = Q.get('path') === 'ride';
const EXIT = Q.get('path') === 'exit' || RIDE;
const TOOL = !EMBED && !EXIT;               // the lab tool page itself
if (EMBED) document.body.classList.add('embed');
const ORIGIN_OK = o => /^https:\/\/([a-z0-9-]+\.)*assembl\.co\.nz$/.test(o) || /^https:\/\/([a-z0-9-]+\.)*pages\.dev$/.test(o) || /^https:\/\/([a-z0-9-]+\.)*assembl-studio\.workers\.dev$/.test(o) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
let parentOrigin = null;
try { const ro = document.referrer ? new URL(document.referrer).origin : null; if (ro && ORIGIN_OK(ro)) parentOrigin = ro; } catch (e) {}
if (Q.get('dark') === '1') document.body.classList.add('dark');

const canvas = document.getElementById('c');
var basePitch = 0.2;
// WebGL2 only: check first, so older browsers get the poster and a plain line instead of a broken page
let renderer;
try {
  // Only the HDR scene needs multisampling. The screen pass is a full quad.
  const options = {antialias:false, powerPreference:'high-performance', preserveDrawingBuffer:STILL!==null};
  const context = canvas.getContext('webgl2',options);
  if (!context) throw new Error('no webgl2');
  renderer = new THREE.WebGLRenderer({canvas, context, ...options});
} catch (e) { document.getElementById('fallback').style.display = 'grid'; document.body.classList.add('nogl'); throw e; }
// pixel ratio: the screen's own up to 2 (a small machine up to 1.5); steps down only if the card cannot keep up, see shared/sharp
const DPR_MAX = Math.min(devicePixelRatio, LOW ? 1.5 : 2);
let DPR = DPR_MAX;          // what a saved still is drawn at; saveStill raises it for a moment
renderer.setPixelRatio(DPR);
const pace = sharpness({ full: DPR_MAX, card: cardWork(renderer), onChange: () => resize() });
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
  // a lower stretch of roof where the ride begins in the lab tool: the colonies hang within a couple of metres of the boat
  const low = smooth(0.40, 0.46, s) * (1 - smooth(0.58, 0.67, s));
  const H = (3.0 + 2.6 * g) * (1 - 0.3 * low) + 1.0 * fbm(s * 7, 4.1, 2.2, 2);
  const cs = Math.cos(th), sn = Math.sin(th);
  const x = W * Math.sign(cs) * Math.pow(Math.abs(cs), 0.55);
  const y = sn > 0 ? H * Math.pow(sn, 0.7) : 1.8 * sn;
  const p = F.c.clone().addScaledVector(F.r, x).addScaledVector(UP, y);
  const out = new THREE.Vector3().addScaledVector(F.r, x / W).addScaledVector(UP, Math.max(y, -1) / H).normalize();
  let d = 1.25 * fbm(p.x * 0.22, p.y * 0.3, p.z * 0.22, 4) + 1.4 * fbm(p.x * 0.07 + th * 0.8, p.y * 0.1, p.z * 0.07, 3) + 0.35 * fbm(p.x * 1.1, p.y * 1.3, p.z * 1.1, 3);
  const wall = Math.abs(cs);
  d += wall * 0.10 * Math.sin(p.x * 3.1 + p.z * 1.7 + 4 * fbm(p.x * 0.5, p.y * 0.15, p.z * 0.5, 2)); // flowstone flutes
  d += Math.max(0, sn) * 0.4 * Math.abs(fbm(p.x * 0.6, 0, p.z * 0.6, 3));                          // scalloped roof pockets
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
      // surface() raises the horizontal radius to .55. Uniform angle steps
      // left nearly 3 m between vertices at the crown on phones, cutting
      // straight across the pockets where the colonies hang. Redistribute
      // these same vertices, preserving both edges and the original shape.
      const a = j * 2 / NT - 1;
      const th = Math.PI / 2 + (TH1 - TH0) * .5 * Math.sign(a) * Math.pow(Math.abs(a), 1/.55);
      const p = surface(s, th, F), k = i * (NT + 1) + j;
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
    const collar = Math.min(.15, len*.23);
    cone.rotateX(Math.PI); cone.translate(0, -len / 2 + collar, 0);
    const pa = cone.attributes.position;
    // A bell-shaped deposit at the roof runs into a thinner, fluted tip.
    // The drift follows gravity, easing off below the irregular collar.
    for (let v = 0; v < pa.count; v++) {
      const x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v);
      const h = Math.max(0,Math.min(1,(collar-y)/len));
      const angle = Math.atan2(z,x);
      const flute = .12*Math.cos(5*angle+n+.56*h) + .06*Math.sin(3*angle+n);
      const w = (.71 + .72*Math.exp(-6*h) + flute) * (1 + .31*vnoise(x*9+n,y*5,z*9));
      const bend = rad*.36*(1-Math.exp(-4*h));
      pa.setXYZ(v, x*w+bend*Math.cos(n*7), y, z*w+bend*Math.sin(n*7));
    }
    cone.translate(p.x, p.y, p.z);
    const cen = new Float32Array(pa.count * 4);
    for (let v = 0; v < pa.count; v++) cen.set([F.c.x, F.c.y + 2.2 + 3 * grotto(s), F.c.z, s], v * 4);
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
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.07; a*=.5;} return s; }
`;

// limestone textures (ambientCG Rock023, CC0): colour + OpenGL normal, triplanar in the rock shader
const tl = new THREE.TextureLoader();
let texReady = 0;
function textureReady() { texReady++; invalidate(); }
const texCol = tl.load(TEX_COL, textureReady), texNrm = tl.load(TEX_NRM, textureReady);
for (const t of [texCol, texNrm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
texCol.colorSpace = THREE.NoColorSpace; // the shader works in its own (roughly linear) units, as the homepage cave does

const U = {
  uTime: { value: 0 }, uEntr: { value: new THREE.Vector3(0, 2.5, 9) }, uDark: { value: 0 },
  uGlowCol: { value: new THREE.Color(0.16, 0.86, 0.95) }, uDist: { value: new THREE.Vector4(0, -99, 0, -99) },
  uLamp: { value: new THREE.Vector3() }, uLampK: { value: 1 }, uLampCol: { value: new THREE.Color(1.0, 0.8, 0.58) },
  uBreathA: { value: REDUCED ? 0 : 0.16 },
  tCol: { value: texCol }, tNrm: { value: texNrm },
};
const rockMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: /* glsl */`
    attribute vec4 aCen; attribute float aSpill; varying float vSpill; varying vec3 vP; varying vec3 vN; varying vec4 vCen;
    void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; vN = normalize(mat3(modelMatrix)*normal); vCen = aCen; vSpill = aSpill;
      gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uTime, uDark, uLampK; uniform vec3 uEntr, uGlowCol, uLamp, uLampCol; uniform sampler2D tCol, tNrm;
    uniform vec4 uDist; varying float vSpill;
    varying vec3 vP; varying vec3 vN; varying vec4 vCen;
    ${NOISE_GLSL}
    void main(){
      vec3 n = normalize(vN); if (any(isnan(n))) n = vec3(0.,-1.,0.);
      // triplanar CC0 limestone: colour breaks up the strata, the normal map gives the grain
      vec3 w0 = pow(abs(n), vec3(4.)); vec3 w = w0/(w0.x+w0.y+w0.z);
      float S = .42;
      vec3 tc = texture2D(tCol, vP.zy*S).rgb*w.x + texture2D(tCol, vP.xz*S).rgb*w.y + texture2D(tCol, vP.xy*S).rgb*w.z;
      vec3 tX = texture2D(tNrm, vP.zy*S).rgb*2.-1., tY = texture2D(tNrm, vP.xz*S).rgb*2.-1., tZ = texture2D(tNrm, vP.xy*S).rgb*2.-1.;
      n = normalize(n + (vec3(0., tX.y, tX.x)*w.x + vec3(tY.x, 0., tY.y)*w.y + vec3(tZ.x, tZ.y, 0.)*w.z)*.6);
      // limestone albedo: pale strata, calcite flowstone streaks, dark mud at the waterline
      float strata = .5+.5*sin(vP.y*5.0 + fbm(vP*.45)*11.0); strata = mix(.5, strata, .45);
      float streak = fbm(vec3(vP.x*4., vP.y*.35, vP.z*4.));
      vec3 lime = mix(vec3(.50,.47,.42), vec3(.66,.62,.55), strata);
      lime = mix(lime, vec3(.78,.70,.58), smoothstep(.55,.75,streak)*.6);
      lime *= .65+.5*fbm(vP*1.7);
      float tl = dot(tc, vec3(.33)); lime *= mix(vec3(tl), tc, .35)*1.7+.1;   // greyed: Waitomo limestone reads cream-grey, not brown
      // Locally dark pores under the calcite and an uneven wet margin.
      float pore = smoothstep(.19,.55,tl);
      float vein = smoothstep(.49,.67,streak) * (.42+.58*pore);
      lime *= .64 + .53*pore;
      lime = mix(lime, vec3(.65,.59,.52)*(.6+.62*tl), vein*.6);
      float wl = 1.-smoothstep(.05, .86, vP.y + .24*(streak-.5));
      lime = mix(lime, vec3(.07,.065,.055), wl*.85);
      float wet = clamp(.18 + .82*vein + wl*1.15, 0., 1.);
      // Gently pool water in runnels. Keep the rock grain on their edges.
      if(!any(isnan(vN))) n=normalize(mix(n,vN,.26*wet));
      vec3 V = normalize(cameraPosition - vP);
      float s = vCen.w;
      float glow = smoothstep(.12,.34,s)*(1.-smoothstep(.95,1.,s))*.85 + .15;
      // blue-green light from the glow-worm field above the channel
      vec3 Lg = normalize(vCen.xyz - vP); float dg = length(vCen.xyz - vP);
      float diff = max(dot(n,Lg),0.)*.75 + .25*max(-n.y,0.);
      float gk = mix(1., 1.35, uDark);
      vec3 col = lime * uGlowCol * diff * glow * (0.05 / (1. + dg*.09)) * mix(1., .6, uDark);
      vec3 Hh = normalize(Lg+V); float sp = pow(max(dot(n,Hh),0.), mix(18.,140.,wet));
      col += uGlowCol * sp * wet * wet * glow * .14 * gk;
      float rim = pow(1.-clamp(dot(n,V),0.,1.), 4.) * smoothstep(-.2,.6,dot(n,Lg));
      col += uGlowCol * rim * glow * (.3+wet) * .09 * gk;
      // the guide's lamp on the bow: warm, close, and the wet sheen it raises on the rock
      vec3 Ll = uLamp - vP; float dl = length(Ll); Ll /= dl;
      float la = uLampK * .55 / (1. + dl*dl*1.5);
      col += lime * uLampCol * la * (max(dot(n,Ll),0.)*.9 + .06);
      vec3 Hl = normalize(Ll+V); col += uLampCol * la * pow(max(dot(n,Hl),0.), mix(24.,220.,wet)) * wet * 1.2;
      // daylight spilling in from the entrance (only near the mouth, for the homepage ride)
      vec3 Le = uEntr - vP; float de = length(Le); Le/=de;
      float ent = 0.7 / (1. + de*de*.09) * exp(-de*.045);
      vec3 dayc = vec3(.85,.92,.86);
      col += lime * dayc * ent * (max(dot(n,Le),0.)*.85+.15) * (1.-uDark);
      vec3 He = normalize(Le+V); col += dayc * ent * pow(max(dot(n,He),0.), mix(20.,160.,wet)) * wet * .35 * (1.-uDark);
      // Broader undercoat beneath the sharp returns on wet limestone.
      float coat = wet * (.25 + .75*pow(1.-clamp(dot(n,V),0.,1.),3.));
      col += coat*(uGlowCol*glow*pow(max(dot(n,Hh),0.),9.)*.053
        + uLampCol*la*pow(max(dot(n,Hl),0.),12.)*.54);
      float bounce = (1.-smoothstep(.05,1.55,vP.y))*(.45+.55*max(-n.y,0.));
      col += bounce * lime * (.013*uGlowCol*glow + uLampCol*la*.26);
      col *= mix(.75,1.13,pore);
      // Indirect light is strongest directly around a colony. The same
      // disturbance as the larvae dims this light where the visitor taps.
      float dt = max(0., uTime-uDist.w);
      vec3 away = vP-uDist.xyz;
      float recovery = (1.-exp(-dt*1.2))*exp(-dt/16.);
      float spill = vSpill*(1.-.94*exp(-dot(away,away)/6.76)*min(1.,1.4*recovery));
      // Cool light reaches farther along wet calcite than dry limestone.
      vec3 spillTint = mix(uGlowCol,vec3(.43,.84,.96),.32);
      col += spillTint*spill*(.017+.053*lime)*(.71+.49*wet);
      // The lamp grazes the meniscus where the flowstone meets the pool.
      float film = (1.-smoothstep(.01,.125,abs(vP.y)))*(.36+.64*pore);
      col += film*(uLampCol*la*.31 + spillTint*(.003+.013*spill))*wet;
      // lights out: the rock falls away to near black, only what the glow-worms light remains
      col *= mix(1., .6, uDark);
      float d = length(cameraPosition - vP);
      float fog = 1. - exp(-d*.06);
      col = mix(col, uGlowCol*.0002*glow + dayc*ent*.003, fog);
      if (any(isnan(col)) || any(isinf(col))) col = vec3(0.);
      gl_FragColor = vec4(min(col, vec3(20.)), 1.);
    }`,
});

// ---------- glow-worms, snares and droplets (placement as the homepage cave) ----------
// Anchor each larva to the same triangle the rasteriser sees. Evaluating
// the smooth cave function independently buried whole patches between
// the coarser phone vertices, especially along the central roof.
const shell = buildCave();
function anchor(s, th) {
  const u = s * NS;
  const angle = (th - Math.PI/2) * 2 / (TH1 - TH0);
  const v = NT * .5 * (1 + Math.sign(angle) * Math.pow(Math.abs(angle), .55));
  const i = Math.floor(u), j = Math.floor(v), stride = NT + 1;
  const a = i * stride + j, x = u - i, y = v - j;
  const { position, normal } = shell.attributes;
  const p = new THREE.Vector3(), n = new THREE.Vector3(), tmp = new THREE.Vector3();
  function blend(index, weight) {
    p.addScaledVector(tmp.fromBufferAttribute(position, index), weight);
    n.addScaledVector(tmp.fromBufferAttribute(normal, index), weight);
  }
  // The two triangles meet on (a+1, a+stride).
  if (x+y <= 1) {
    blend(a,1-x-y); blend(a+1,y); blend(a+stride,x);
  } else {
    blend(a+1,1-x); blend(a+stride,1-y); blend(a+stride+1,x+y-1);
  }
  return p.addScaledVector(n.normalize(), .021);
}
const PATCHES = []; // colony patch centres, for the close-up view
function buildGlow() {
  const N = LOW ? 11000 : 30000, NC = LOW ? 13000 : 36000;
  const P = [], A = [], TH = [], TA = [], BP = [], BA = [];
  let placed = 0, guard = 0, crack = null;
  const snare = (p, br, L, nbK) => {
    const ox = (rnd() - 0.5) * 0.028, oz = (rnd() - 0.5) * 0.028, x = p.x + ox, z = p.z + oz;
    TH.push(x, p.y, z, x, p.y - L, z); TA.push(br, L);
    const nb = 2 + Math.floor(L * nbK);
    for (let b = 0; b < nb; b++) { const f = (b + 0.5 + (rnd() - 0.5) * 0.6) / nb; BP.push(x, p.y - L * f, z); BA.push(f, br * (0.6 + rnd() * 0.6), rnd(), L); }
  };
  // fractures in the roof: short random-walk cracks; larvae cluster along them
  while (placed < N && guard++ < N * 20) {
    if (!crack || crack.left <= 0) {
      let s0; do { s0 = 0.06 + rnd() * 0.94; } while (rnd() > 0.05 + grotto(s0) + 0.3 * smooth(0.3, 0.5, s0) + 0.4 * smooth(0.7, 0.9, s0));
      crack = { s: s0, th: Math.PI / 2 + (rnd() - 0.5) * 2.2, a: rnd() * 6.2832, left: 3 + Math.floor(rnd() * 8) };
    }
    crack.left--;
    crack.a += (rnd() - 0.5) * 2.4;
    const step = 0.08 + rnd() * 0.2;
    crack.s += Math.cos(crack.a) * step / LEN; crack.th += Math.sin(crack.a) * step / 7;
    if (crack.s < 0.05 || crack.s > 0.999 || crack.th < 0.45 || crack.th > Math.PI - 0.45) { crack.left = 0; continue; }
    if (rnd() < 0.2) continue;
    const s = crack.s, th = crack.th;
    const cl = Math.floor(rnd() * 97);
    const k = 1 + Math.floor(Math.pow(rnd(), 2) * 7);
    for (let c = 0; c < k && placed < N; c++) {
      const gr = Math.sqrt(-2 * Math.log(1 - rnd() * 0.999)) * 0.14;
      const u = rnd() * 2 - 1, phi = rnd() * 6.2832, sq = Math.sqrt(1 - u * u);
      const p = anchor(THREE.MathUtils.clamp(s + sq * Math.sin(phi) * gr / LEN, 0, .99999),
        th + sq * Math.cos(phi) * gr / 8);
      if (p.y < 1.2) continue;
      const br = (0.2 + 0.8 * Math.pow(rnd(), 2.4)) * (0.7 + 0.6 * h3(cl, 3, 7));
      P.push(p.x, p.y, p.z); A.push(br, (cl % 97) / 97, rnd(), s);
      // snares: up to ~40 cm in the still cave air (Te Ara: cave lines reach half a metre)
      const near = smooth(0.36, 0.5, s) * (1 - smooth(0.66, 0.76, s));
      const nt = rnd() < (LOW ? 0.22 + 0.4 * near : 0.4 + 0.45 * near) ? 1 + Math.floor(rnd() * (LOW ? 1.6 : 2.6) * (0.5 + near)) : 0;
      for (let t = 0; t < nt; t++) snare(p, br, 0.04 + (0.16 + 0.26 * near) * Math.pow(rnd(), 1.5), LOW ? 8 : 11);
      placed++;
    }
  }
  // Sample patch offsets across the physical span, not the polar angle.
  // The fractional power in surface() otherwise leaves the centre bare.
  const acrossRoof = offset => Math.PI/2 + .75 * Math.sign(offset) * Math.pow(Math.abs(offset)/.75,1/.55);
  // the colonies: crowded patches along the damp seams of the grotto roof, each larva with its curtain of snares
  for (let pc = 0, made = 0; made < NC && pc < 700; pc++) {
    const s0 = 0.43 + rnd() * 0.19, th0 = (rnd() - 0.5) * 1.5, ang = rnd() * 6.2832, k = 30 + Math.floor(rnd() * 90);
    PATCHES.push({ s: s0, th: acrossRoof(th0), k });
    for (let m = 0; m < k && made < NC; m++) {
      const rr = Math.sqrt(rnd()), aa = rnd() * 6.2832, along = Math.cos(aa) * rr * 0.9, across = Math.sin(aa) * rr * 0.55;
      const s = s0 + (Math.cos(ang) * along - Math.sin(ang) * across) / LEN, th = acrossRoof(th0 + (Math.sin(ang) * along + Math.cos(ang) * across) / 12);
      if (th < 0.4 || th > Math.PI - 0.4) continue;
      const p = anchor(s,th);
      if (p.y < 1.6) continue;
      const br = (0.3 + 0.7 * Math.pow(rnd(), 2.0)) * (0.75 + 0.5 * h3(pc, 5, 1));
      P.push(p.x, p.y, p.z); A.push(br, (pc % 97) / 97, rnd(), s); placed++; made++;
      const nt = rnd() < (LOW ? 0.5 : 0.75) ? 1 + Math.floor(rnd() * (LOW ? 2 : 3)) : 0;
      for (let t = 0; t < nt; t++) snare(p, br, 0.06 + 0.36 * Math.pow(rnd(), 1.4), LOW ? 7 : 10);
    }
  }
  // scattered singles between the clusters
  const NS1 = Math.floor(N * 0.35);
  for (let n = 0, g2 = 0; n < NS1 && g2 < NS1 * 20; g2++) {
    const s = 0.12 + rnd() * 0.88; if (rnd() > 0.1 + grotto(s)) continue;
    const th = Math.PI / 2 + (rnd() - 0.5) * 2.3, p = anchor(s, th);
    if (p.y < 1.4) continue;
    P.push(p.x, p.y, p.z); A.push(0.12 + 0.5 * Math.pow(rnd(), 2), rnd(), rnd(), s); n++; placed++;
  }
  return { P, A, TH, TA, BP, BA, placed };
}
const G = buildGlow();
const glowGeo = new THREE.BufferGeometry();
glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3));
glowGeo.setAttribute('aA', new THREE.Float32BufferAttribute(G.A, 4));
const GLOW_FN = /* glsl */`
  uniform float uTime, uDark, uBreathA; uniform vec4 uDist;
  float disturbance(vec3 p){
    vec3 delta = p-uDist.xyz;
    float dt = max(0.,uTime-uDist.w);
    float dim = min(1.,1.4*(1.-exp(-dt*1.2))*exp(-dt/16.));
    return 1. - .94*exp(-dot(delta,delta)/6.76)*dim;
  }
  float worm(vec3 p, vec4 a){
    // a slow breathing pulse rolling along the roof, plus each cluster's own slow drift
    float wave = 1. + uBreathA*sin(uTime*.9 - p.z*.16 + p.x*.21);
    float br = .8 + .2*sin(uTime*(.18+.1*a.y) + a.y*40. + a.z*1.5)*step(.001,uBreathA);
    // dimming when disturbed (sped up here; Te Ara notes a real larva takes several minutes to shut its light off)
    return a.x * br * wave * disturbance(p);
  }`;
const glowMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uPx: { value: 1 }, uCap: { value: 9 }, uGain: { value: 1 } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    attribute vec4 aA; uniform float uPx, uCap, uGain; varying float vB; varying float vHot; varying float vSpectral;
    ${GLOW_FN}
    void main(){
      vec3 wp = (modelMatrix*vec4(position,1.)).xyz;
      vec4 mv = viewMatrix*vec4(wp,1.);
      float d = max(-mv.z, .05);
      vB = worm(wp, aA) * uGain;
      vSpectral = .54 * aA.z + .46 * aA.y;
      // world size of the light ~5 cm of glow: sharp at any distance, never a soft orb up close
      float sz0 = uPx*20./d, sz = min(sz0, uCap);
      vB *= exp(-d*.02) * smoothstep(.2, .9, d) * min(1., pow(uCap/sz0, .45));
      float ps = max(sz, 2.2);
      vB *= min(1., sz*sz/(2.2*2.2));          // energy kept when the light is smaller than a pixel
      vHot = smoothstep(2., 7., sz);           // close ones show a white-hot core
      gl_PointSize = ps;
      gl_Position = projectionMatrix*mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uGlowCol; uniform float uDark; varying float vB; varying float vHot; varying float vSpectral;
    void main(){
      vec2 c = gl_PointCoord*2.-1.; float r2 = dot(c,c); if(r2>1.) discard;
      float core = exp(-r2*7.), hot = exp(-r2*26.), halo = exp(-r2*2.6)*.07;
      // A blue-green fringe, a narrower luminous core and subtle variation
      // across neighbouring clusters. Preserve the colour in bright areas.
      vec3 light = mix(vec3(.08,.48,1.), vec3(.17,1.,.81), vSpectral);
      vec3 col = light*(core*.91 + halo*1.58) + vec3(.61,.90,1.)*hot*(.22+.58*vHot);
      gl_FragColor = vec4(min(col*vB*(1.+.45*uDark)*4.6, vec3(8.)), 1.);
    }`,
});
const glowPts = new THREE.Points(glowGeo, glowMat);
glowPts.frustumCulled = false;

// silk snares: thin camera-facing ribbons, lit by their own larva above and by the lamp
const thrPos = [], thrA = [], thrIdx = [];
for (let i = 0, q = 0; i < G.TH.length; i += 6, q++) {
  const br = G.TA[q * 2], L = G.TA[q * 2 + 1];
  for (const [o, f] of [[0, 0], [3, 1]]) for (const side of [-1, 1]) { thrPos.push(G.TH[i + o], G.TH[i + o + 1], G.TH[i + o + 2]); thrA.push(f, br, side, L); }
  const k = q * 4; thrIdx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
}
const thrGeo = new THREE.BufferGeometry();
thrGeo.setAttribute('position', new THREE.Float32BufferAttribute(thrPos, 3));
thrGeo.setAttribute('aT', new THREE.Float32BufferAttribute(thrA, 4));
thrGeo.setIndex(thrIdx);
const thrMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uPx: glowMat.uniforms.uPx, uGain: glowMat.uniforms.uGain }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
  vertexShader: /* glsl */`${GLOW_FN}
    attribute vec4 aT; uniform float uPx; varying vec4 vT; varying float vD; varying float vW; varying vec3 vP;
    void main(){ vT=aT; vec3 p = position;
      vT.y *= disturbance(p + vec3(0.,aT.x*aT.w,0.));
      // a faint sway down the thread (the air is still, so barely)
      p.x += sin(uTime*.5 + position.z*3. + position.x*2.)*.006*aT.x*aT.w*step(.001,uBreathA);
      vP = (modelMatrix*vec4(p,1.)).xyz;
      vec4 mv=viewMatrix*vec4(vP,1.); vD=-mv.z;
      float pxPerM = uPx*400./vD; float wPx = max(1.15, 0.0009*pxPerM); vW = 1.15/wPx;
      mv.x += aT.z * 0.5 * wPx / pxPerM; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: /* glsl */`uniform vec3 uGlowCol, uLamp, uLampCol; uniform float uDark, uLampK, uGain; varying vec4 vT; varying float vD; varying float vW; varying vec3 vP;
    void main(){ float a = 1.-vT.x; a = a*a*a*.85+.15; float prof = exp(-vT.z*vT.z*2.2);
      float dl = length(uLamp - vP); float lamp = uLampK*.9/(1.+dl*dl*.5);
      float var = .35 + .65*fract(sin(dot(floor(vP*37.), vec3(12.9898,78.233,37.719)))*43758.5453);
      vec3 c = uGlowCol*a*vT.y*(.045+.03*uDark)*uGain*var + uLampCol*lamp*.1*(.4+.6*a);
      gl_FragColor = vec4(c*prof*min(1.,vW*1.3)*(1.-smoothstep(1.2,6.5,vD)), 1.); }`,
});
const threads = new THREE.Mesh(thrGeo, thrMat); threads.frustumCulled = false;

const beadGeo = new THREE.BufferGeometry();
beadGeo.setAttribute('position', new THREE.Float32BufferAttribute(G.BP, 3));
beadGeo.setAttribute('aB', new THREE.Float32BufferAttribute(G.BA, 4));
const beadMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uPx: glowMat.uniforms.uPx, uCap: glowMat.uniforms.uCap, uGain: glowMat.uniforms.uGain }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`${GLOW_FN}
    attribute vec4 aB; uniform float uPx, uCap, uLampK, uGain; uniform vec3 uLamp; varying float vB; varying float vL;
    void main(){
      vec3 p=position;
      p.x += sin(uTime*.5 + p.z*3. + p.x*2.)*.006*aB.x*aB.w*step(.001,uBreathA);
      vec3 wp=(modelMatrix*vec4(p,1.)).xyz;
      vec4 mv=viewMatrix*vec4(wp,1.); float d=max(-mv.z,.05);
      float sz = min(uPx*(0.016*400.)/d, uCap*.7); gl_PointSize=max(sz,1.6);
      // droplets catch the larva's light above them, and glint as the eye moves
      float glint = .4+.6*pow(.5+.5*sin(aB.z*60. + d*3.0 + uTime*.3), 6.);
      vB = smoothstep(.4,1.4,d)*aB.y*(1.-aB.x*.7)*glint*clamp(sz/1.2,.25,1.)*(1.-smoothstep(1.5,8.,d))*uGain;
      vB *= disturbance(position + vec3(0.,aB.x*aB.w,0.));
      float dl = length(uLamp-wp);
      vL = uLampK*glint/(1.+dl*dl*.6)*clamp(sz/1.2,.25,1.)*(1.-smoothstep(6.,9.,dl));
      gl_Position=projectionMatrix*mv; }`,
  fragmentShader: /* glsl */`uniform vec3 uGlowCol, uLampCol; uniform float uDark; varying float vB; varying float vL;
    void main(){
      vec2 c=gl_PointCoord*2.-1.;
      // A meniscus, a small lamp catchlight and the dimmer opposing caustic.
      vec2 p=c*vec2(1.17-c.y*.22,1.);
      float pixel=fwidth(c.x); float r2=dot(p,p); if(r2>1.) discard;
      float a=length(p+vec2(.26,.29)), b=length(p-vec2(.23,.42));
      float lens=exp(-a*a*28.)+exp(-b*b*14.)*.52+.084*smoothstep(.42,.83,r2);
      float k=mix(lens,exp(-r2*8.),smoothstep(.3,.68,pixel));
      gl_FragColor=vec4((mix(uGlowCol,vec3(.8,1.,1.),.45)*vB*3.6*(1.+.6*uDark) + uLampCol*vL*1.6)*k,1.); }`,
});
const beads = new THREE.Points(beadGeo, beadMat); beads.frustumCulled = false;

// Bucket the tiny close-range detail by metre of channel. One static
// index per mesh, one contiguous draw per view, including the mirror.
// The roof lights themselves always render across the whole chamber.
function indexChannel(geo, width, step) {
  const z = geo.attributes.position;
  const primitiveCount = z.count / step;
  const bins = new Uint32Array(161);
  const bucket = i => THREE.MathUtils.clamp(Math.floor(16 - z.getZ(i*step)),0,159);
  for (let i=0;i<primitiveCount;i++) bins[bucket(i)+1] += width;
  for (let i=1;i<bins.length;i++) bins[i] += bins[i-1];
  const cursor = bins.slice();
  const idx = new Uint32Array(primitiveCount * width);
  const src = geo.index?.array;
  for (let i=0;i<primitiveCount;i++) {
    const bin=bucket(i);
    for (let j=0;j<width;j++) idx[cursor[bin]++] = src ? src[i*width+j] : i;
  }
  geo.setIndex(new THREE.BufferAttribute(idx,1));
  return (eyeZ, range) => {
    const start=bins[Math.max(0,Math.floor(16-eyeZ-range))];
    const end=bins[Math.min(160,Math.ceil(16-eyeZ+range))];
    geo.setDrawRange(start,end-start);
  };
}
const trimThreads=indexChannel(thrGeo,6,4), trimBeads=indexChannel(beadGeo,1,1);

// drifting motes near the boat (dim, glow-lit and lamp-lit)
const MN = LOW ? 250 : 700, mp = new Float32Array(MN * 3);
for (let i = 0; i < MN; i++) mp.set([(rnd() - .5) * 14, 0.3 + rnd() * 5, (rnd() - .5) * 14], i * 3);
const moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
const moteMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uEye: { value: new THREE.Vector3() }, uPx: glowMat.uniforms.uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `uniform vec3 uEye, uLamp; uniform float uTime, uPx, uLampK; varying float vA; varying float vL;
    void main(){ vec3 p = position + vec3(sin(uTime*.07+position.y)*.4, sin(uTime*.05+position.x)*.2, cos(uTime*.06+position.z)*.4);
      p.xz = uEye.xz + mod(p.xz - uEye.xz + 7., 14.) - 7.;
      vec4 mv = viewMatrix*vec4(p,1.); float d=-mv.z; gl_PointSize = max(uPx*(0.006*400.)/d, 1.); vA = clamp(1.-d/7.,0.,1.)*clamp(d-.3,0.,1.)*smoothstep(1.,3.,p.y);
      float dl = length(uLamp-p); vL = uLampK/(1.+dl*dl*.8);
      gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 uGlowCol, uLampCol; varying float vA; varying float vL; void main(){ vec2 c=gl_PointCoord*2.-1.; gl_FragColor=vec4((uGlowCol*.08+uLampCol*vL*.5)*exp(-dot(c,c)*4.)*vA,1.); }`,
});
const motes = new THREE.Points(moteGeo, moteMat); motes.frustumCulled = false;

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0, 0, 0);
const cave = new THREE.Mesh(shell, rockMat); cave.frustumCulled = false;
const stal = new THREE.Mesh(buildStalactites(), rockMat); stal.frustumCulled = false;

// Bake the short throw of the actual points onto both limestone meshes.
// Deposit and sample trilinearly, so neighbouring tiles share the glow.
// One temporary 1.3 MiB grid at startup, no GPU textures or extra passes.
function lightColonies(geometries) {
  const nx=64, ny=22, nz=232, plane=nx*ny;
  const field=new Float32Array(plane*nz);
  const pitch=.65;
  function scatter(x,y,z,amount) {
    x=x/pitch+nx/2; y=y/pitch+4; z=(12-z)/pitch;
    const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
    if(i<0||j<0||k<0||i+1>=nx||j+1>=ny||k+1>=nz) return 0;
    x-=i; y-=j; z-=k;
    const base=i+nx*j+plane*k;
    let sum=0;
    for(let dz=0;dz<2;dz++) for(let dy=0;dy<2;dy++) {
      const a=base+dz*plane+dy*nx;
      const weight=(dy?y:1-y)*(dz?z:1-z);
      if(amount>0) {
        field[a]+=amount*weight*(1-x);
        field[a+1]+=amount*weight*x;
      } else sum+=weight*(field[a]*(1-x)+field[a+1]*x);
    }
    return sum;
  }
  for(let i=0;i<G.placed;i++) scatter(G.P[i*3],G.P[i*3+1],G.P[i*3+2],G.A[i*4]*(LOW?2.7:1));
  for(const geo of geometries) {
    const p=geo.attributes.position;
    const spill=new Float32Array(p.count);
    for(let i=0;i<p.count;i++) {
      const intensity=scatter(p.getX(i),p.getY(i),p.getZ(i),0);
      spill[i]=intensity/(intensity+5);
    }
    geo.setAttribute('aSpill',new THREE.BufferAttribute(spill,1));
  }
}
lightColonies([cave.geometry,stal.geometry]);
scene.add(cave, stal, glowPts, threads, beads, motes);
// entrance: a soft daylight opening behind the boat at the start (homepage ride only)
const entr = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.ShaderMaterial({
  uniforms: U, depthWrite: true,
  vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: `uniform float uDark; varying vec2 vUv; varying vec3 vP;
    ${NOISE_GLSL}
    void main(){ vec2 q = vP.xy;
      vec3 skyc = mix(vec3(1.08,1.04,.88), vec3(.92,1.0,1.08), smoothstep(2.,12.,q.y))*1.35;
      float tl = 2.6 + 1.6*fbm(vec3(q.x*.18, 0., 1.)) + .5*fbm(vec3(q.x*.9, 0., 2.));
      float tree = 1.-smoothstep(tl-.25, tl+.25, q.y);
      vec3 col = mix(skyc, vec3(.20,.36,.14)*(.8+.5*fbm(vec3(q*1.5,3.))), tree*.95);
      gl_FragColor = vec4(col*(1.-uDark),1.); }`,
}));
entr.position.set(0, 4, 24); entr.rotation.y = Math.PI; scene.add(entr);

// ---------- boat bow, guide rope, the lamp, daylight shaft ----------
const darkMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `varying vec3 vTimber; varying vec3 vP; varying vec3 vN; void main(){ vTimber=position; vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: `varying vec3 vTimber; uniform vec3 uGlowCol, uEntr, uLamp, uLampCol; uniform float uDark, uLampK; varying vec3 vP; varying vec3 vN;
    void main(){ vec3 n=normalize(vN); vec3 V=normalize(cameraPosition-vP); if(dot(n,V)<0.) n=-n;
      float up=max(n.y,0.);
      float rim=pow(1.-max(dot(n,V),0.),3.);
      vec3 Le=uEntr-vP; float de=length(Le); float ent=1.3/(1.+de*de*.09)*exp(-de*.045)*(1.-uDark);
      vec3 Ll=uLamp-vP; float dl=length(Ll); Ll/=dl; float la=uLampK*.5/(1.+dl*dl*1.5);
      // Grain follows the bow while the punt travels.
      float ring = (vTimber.x+vTimber.y)*73.+vTimber.z*2.3+sin(vTimber.z*9.);
      float grain=.77+.14*sin(ring)+.09*sin(4.3*ring+sin(vTimber.z*23.))*(1.-smoothstep(.2,.9,fwidth(ring)));
      vec3 timber = vec3(.2,.13,.08)*grain;
      vec3 col = timber*(vec3(.16,.2,.2)*(.3+up*.7)*.25 + vec3(1.,.9,.75)*ent*1.4 + uLampCol*la*(max(dot(n,Ll),0.)*.8+.2)*1.2) + uGlowCol*(rim*.05+up*.01);
      col += uLampCol*la*pow(max(dot(n,normalize(Ll+V)),0.),40.)*.25;
      if (any(isnan(col))) col = vec3(0.); gl_FragColor=vec4(col,1.); }`,
});
function buildBoat() {
  // the open bow of a punt: two gunwales meeting at the prow, hull sides down to the water
  const pts = [[-0.62, 0.5], [-0.6, -0.3], [-0.5, -1.1], [-0.28, -1.75], [0, -2.1], [0.28, -1.75], [0.5, -1.1], [0.6, -0.3], [0.62, 0.5]].map(([x, z]) => new THREE.Vector3(x, 0.36, z));
  const curve = new THREE.CatmullRomCurve3(pts);
  // Flatten the gunwale itself, without lowering it into the hull.
  const rail = new THREE.TubeGeometry(curve, 96, 0.035, 12, false);
  rail.scale(1, .75, 1); rail.translate(0,.071,0);
  const N = 80, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const p = curve.getPointAt(i / N); pos.push(p.x, 0.34, p.z, p.x * 0.88, -0.05, p.z * 0.97); }
  for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx);
  rail.deleteAttribute('uv'); hull.computeVertexNormals();
  const g = new THREE.Group();
  g.add(new THREE.Mesh(rail, darkMat), new THREE.Mesh(hull, darkMat));
  const thwart = new THREE.Shape();
  thwart.moveTo(-.547,-.014);
  thwart.lineTo(.547,-.014); thwart.lineTo(.547,.014);
  thwart.lineTo(-.547,.014); thwart.closePath();
  // Twin narrow boards with eased edges catch the guide lamp separately.
  for(const z of [-.46,-.345]){
    const th = new THREE.ExtrudeGeometry(thwart,{depth:.096,bevelThickness:.005,bevelSize:.005,bevelSegments:3});
    th.translate(0,.25,z); g.add(new THREE.Mesh(th,darkMat));
  }
  g.traverse(o => (o.frustumCulled = false));
  return g;
}
const boat = buildBoat();
// the lamp: the guide's warm light low on the bow. Only its light is drawn; it is what "Lights out" switches off.
const lamp = new THREE.Object3D();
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

// ---------- ponga and hanging ferns at the cave mouth (homepage ride only; builder from agency-home/hero/scene.js) ----------
const silMat = new THREE.ShaderMaterial({
  uniforms: U, vertexColors: true, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vC; varying vec3 vP; void main(){ vC=color; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  fragmentShader: `uniform float uDark; varying vec3 vC; varying vec3 vP;
    void main(){ float d=length(cameraPosition-vP); float f=(1.-exp(-max(d-11.,0.)*.03))*.6;
      vec3 sil = vC*1.1 * (.6 + .8*fract(sin(dot(floor(vP*vec3(40.,9.,40.)),vec3(12.9,78.2,37.7)))*43758.5)); gl_FragColor=vec4(mix(sil, vec3(.92,.97,.93)*1.3, f)*(1.-uDark),1.); }`,
});
function buildPonga(seed0, height) {
  let sd = seed0; const rnd2 = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const pos = [], col = [], idx = [];
  const top = new THREE.Color(0x3f7a24), under = new THREE.Color(0x8aa870), rach = new THREE.Color(0x5a4426), bark = new THREE.Color(0x4a3220);
  const quad = (a, b, c, d, cl) => { const i0 = pos.length / 3; for (const v of [a, b, c, d]) { pos.push(v.x, v.y, v.z); col.push(cl.r, cl.g, cl.b); } idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); };
  for (const [sx, sz] of [[1, 0], [0, 1]]) quad(new THREE.Vector3(-0.26 * sx, 0, -0.26 * sz), new THREE.Vector3(-0.17 * sx, height, -0.17 * sz), new THREE.Vector3(0.17 * sx, height, 0.17 * sz), new THREE.Vector3(0.26 * sx, 0, 0.26 * sz), bark);
  const fronds = 11 + Math.floor(rnd2() * 4);
  for (let f = 0; f < fronds; f++) {
    const az = (f / fronds) * Math.PI * 2 + rnd2() * 0.3;
    const len = 1.7 + rnd2() * 0.7, lift = 0.55 + rnd2() * 0.35;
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
    uTime: U.uTime, uDrips: { value: Array.from({ length: DRIPS }, () => new THREE.Vector4(0, 0, -99, 0)) }, uGlowCol: U.uGlowCol, uDark: U.uDark },
  vertexShader: /* glsl */`uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform float uTime, uDark; uniform vec4 uDrips[${DRIPS}]; uniform vec3 uGlowCol;
    varying vec4 vUv; varying vec3 vW;
    ${NOISE_GLSL}
    void main(){
      vec2 g = vec2(0.); float crest = 0.;
      for(int i=0;i<${DRIPS};i++){ vec4 d = uDrips[i]; float t = uTime - d.z; if(t<0.||t>7.) continue;
        vec2 dv = vW.xz - d.xy; float r = length(dv)+1e-4; float R = t*.42;
        // Skip all three Gaussian rings outside four standard widths.
        if(abs(r-R+.11)>.31) continue;
        for(int k=0;k<3;k++){ float rr = R - float(k)*.11; if(rr<0.) continue;
          float delta=(r-rr)/.05;
          float env = exp(-delta*delta) * exp(-t*.55) * d.w / (1.+rr*3.);
          float w = cos((r-rr)*55.)*env; g += dv/r * w; crest += max(w,0.); } }
      // the water is still: only the faintest movement, so the mirror stays sharp
      vec2 m = vec2(noise(vec3(vW.xz*1.3, uTime*.04)), noise(vec3(vW.xz*1.3+9., uTime*.04)))-.5;
      // Spread the planar reflection along the face of each moving ring.
      float wav = sin(vW.z*11. + vW.x*4. - uTime*.72 + m.x*3.);
      vec2 slope = g + m*.052 + vec2(.002,.004)*wav;
      vec2 uv = vUv.xy/vUv.w + slope*.028;
      vec2 spread = slope*min(.006,crest*.015);
      vec3 refl = texture2D(tDiffuse, uv).rgb;
      if(crest>.004) refl = .62*refl + .19*(texture2D(tDiffuse,uv+spread).rgb+texture2D(tDiffuse,uv-spread).rgb);
      vec3 V = normalize(cameraPosition - vW);
      vec3 nW = normalize(vec3(-slope.x*.6, 1., -slope.y*.6));
      float fres = .02 + .98*pow(1.-max(dot(V,nW),0.),5.); fres = .41 + .59*fres;
      // Submerged light disappears first at steep viewing angles. Ripples
      // retain colour as individual reflected points break across the ring.
      float breakUp = clamp(crest*.83,0.,1.);
      vec3 col = refl*fres*mix(vec3(.84,.98,1.),vec3(.985),fres);
      col += uGlowCol*breakUp*(.006+.022*fres+.021*dot(refl,vec3(.17,.66,.17)));
      gl_FragColor = vec4(col,1.);
    }`,
};
const water = new Reflector(new THREE.PlaneGeometry(60, 180), {
  shader: waterShader, clipBias: 0.002, multisample: LOW ? 0 : 4,
  textureWidth: 512, textureHeight: 512,
});
// Reflector clones its uniforms. Relink time to keep the drip ages and
// fine current in sync with the ride, pause, and reduced-motion controls.
water.material.uniforms.uTime = U.uTime;
water.material.uniforms.uDark = U.uDark;
water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -60);
scene.add(water);

// ---------- camera ----------
const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 200);
// ---------- post: HDR target (MSAA) -> tight bloom -> grade. No depth-of-field: every light stays sharp. ----------
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: LOW ? 2 : 4 });
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.0, 0.25);
// clamp what feeds the bloom so stacked near points can't bloom into soft orbs
bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('gl_FragColor = mix( outputColor, texel, alpha );', 'vec4 o_ = mix( outputColor, texel, alpha ); if (any(isnan(o_)) || any(isinf(o_))) o_ = vec4(0.); gl_FragColor = clamp(o_, 0., 0.3);');
bloom.materialHighPassFilter.needsUpdate = true;
// keep bloom tight: only the two smallest mips, so a light gets a halo, never a smear
bloom.compositeMaterial.uniforms.bloomFactors.value = [0.6, 0.16, 0.0, 0.0, 0.0];
// Radius is fixed at zero. The final three levels have no weight, so
// avoid their six full-screen passes and bind a valid texture in their slots.
bloom.nMips = 2;
for (let n=3;n<=5;n++) bloom.compositeMaterial.uniforms['blurTexture'+n].value = bloom.renderTargetsVertical[1].texture;
let useBloom = !Q.has('nobloom');
const finalMat = new THREE.ShaderMaterial({
  uniforms: { tC: { value: rt.texture }, uExp: { value: 1.6 }, uTime: { value: 0 }, uDark: U.uDark, uGrain: { value: STILL !== null ? 0.006 : 0.01 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tC; uniform float uExp, uTime, uDark, uGrain; varying vec2 vUv;
    vec3 aces(vec3 x){ x*=.6; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
    void main(){
      vec3 col = texture2D(tC,vUv).rgb;
      vec2 cc = vUv-.5; float r2 = dot(cc,cc);
      col *= uExp;
      col = aces(col);
      col *= mix(1.-r2*1.1, 1.-r2*1.6, uDark);   // vignette
      col = pow(max(col,0.), vec3(1./2.2));
      col = max(col - vec3(.02), 0.) / .98;        // true blacks
      float gr = h12(gl_FragCoord.xy + fract(uTime*7.3)*917.) - .5;
      col += gr * uGrain * (.3 + col);
      gl_FragColor = vec4(max(col,0.),1.);
    }`,
  depthTest: false, depthWrite: false,
});
const fsq = new FullScreenQuad(finalMat);

// A paused view, a still and the notes page need no idle frames. Collect
// input, resize, texture and export requests into a single pending frame.
let pending = 0, paused = TOOL && REDUCED && STILL === null;
function invalidate() {
  if (!pending) pending = requestAnimationFrame(frameLoop);
}
function resize(exporting=false) {
  invalidate();
  const w = Math.max(1,innerWidth), h = Math.max(1,innerHeight);
  // Bound all dependent HDR/mirror allocations together, never the still export.
  const full = exporting===true || STILL!==null || Q.get('quality')==='high';
  if (!full) pace.limit(Math.min(DPR_MAX, Math.sqrt((LOW?1250000:5300000)/(w*h))));
  const ratio = full ? DPR : pace.ratio;
  renderer.setDrawingBufferSize(w,h,ratio);
  const pw = Math.max(1,Math.floor(w * ratio)), ph = Math.max(1,Math.floor(h * ratio));
  rt.setSize(pw, ph);
  const bs = LOW ? 0.35 : 0.5;
  bloom.setSize(Math.max(2,Math.floor(pw * bs)), Math.max(2,Math.floor(ph * bs)));
  const rs = LOW ? 0.5 : 0.75;
  water.getRenderTarget().setSize(Math.max(1,Math.floor(pw * rs)), Math.max(1,Math.floor(ph * rs)));
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 72 : 58; basePitch = w / h < 0.8 ? 0.42 : 0.3;
  camera.updateProjectionMatrix();
  glowMat.uniforms.uPx.value = ph / 1000 * (60 / camera.fov) * (w / h < 0.8 ? 1.35 : 1);
  glowMat.uniforms.uCap.value = 6.5 * ratio;
}
addEventListener('resize', resize); resize();

// ---------- motion and input ----------
const S0 = 0.035, S1 = 0.86;
const SA = 0.42;            // the tool starts in the grotto, under the colonies (the mouth is for the homepage ride)
const ST = 0.47;
const R0 = 0.56, R1 = 0.075;
const rideS = (t) => R0 - (R0 - R1) * t;
const SMIN = TOOL ? SA : S0;
let sTarget = STILL !== null ? (RIDE ? rideS(STILL) : EXIT ? S1 - (S1 - S0) * STILL : TOOL ? ST + (S1 - ST) * STILL : S0 + (S1 - S0) * STILL) : (RIDE ? R0 : EXIT ? S1 : TOOL ? ST : S0), sNow = sTarget;
let yaw = 0, pitch = basePitch, yawT = 0, pitchT = basePitch;
let lastInput = performance.now();
// close-up: the camera rises from the boat to just under a colony, threads and droplets in reach
const VIEW_CLOSE = Q.get('view') === 'close';
let closeK = (TOOL && STILL === null && !REDUCED) || VIEW_CLOSE ? 1 : 0, closeT = VIEW_CLOSE ? 1 : 0;
let introHold = TOOL && STILL === null && !REDUCED ? 2.2 : 0; // seconds held close before the opening glide down
function wake(user = true) { invalidate(); lastInput = performance.now(); if (user && introHold > 0) introHold = 0; }
function selectClose(on) {
  closeT = on ? 1 : 0;
  if (paused) closeK = closeT;
  introHold = 0;
  $('bClose').setAttribute('aria-pressed', !!closeT);
  wake(false);
}
if (!EMBED) addEventListener('wheel', e => { if (foldOpen) return; sTarget += e.deltaY * 0.00012; selectClose(false); }, { passive: true });
addEventListener('message', e => {
  if (!ORIGIN_OK(e.origin) || !e.data || e.data.type !== 'assembl-hero-scroll') return;
  parentOrigin = e.origin;
  const t = Math.min(1, Math.max(0, +e.data.t || 0));
  sTarget = RIDE ? rideS(t) : EXIT ? S1 - (S1 - S0) * t : S0 + (S1 - S0) * t; lastInput = performance.now() + 1e9;
});
let drag = null;
canvas.addEventListener('pointerdown', e => { if (!e.isPrimary) return; drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), moved: false }; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
canvas.addEventListener('pointermove', e => {
  if (drag && e.isPrimary) {
    const dx = (e.clientX - drag.x) / innerWidth, dy = (e.clientY - drag.y) / innerHeight;
    yawT += dx * 2.2; pitchT += dy * 1.4;
    if (e.pointerType === 'touch' && !EMBED && closeT === 0) sTarget -= dy * 0.03;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 8) drag.moved = true;
    drag.x = e.clientX; drag.y = e.clientY; wake();
  } else if (e.pointerType === 'mouse' && !paused) {
    yawT = -(e.clientX / innerWidth - 0.5) * 0.9; pitchT = basePitch - (e.clientY / innerHeight - 0.5) * 0.5;
    document.documentElement.style.setProperty('--px', ((e.clientX / innerWidth - 0.5) * 2).toFixed(3));
    document.documentElement.style.setProperty('--py', ((e.clientY / innerHeight - 0.5) * 2).toFixed(3));
  }
});
canvas.addEventListener('pointerup', e => {
  if (drag && !drag.moved && performance.now() - drag.t < 400) {
    if (document.body.classList.contains('dark')) document.body.classList.toggle('peek');
    disturb(e.clientX, e.clientY);
  }
  drag = null;
});
canvas.addEventListener('pointercancel', () => { drag = null; });
addEventListener('keydown', e => {
  if (foldOpen && e.key !== 'Escape') return;
  if (TOOL && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    yawT += e.key === 'ArrowLeft' ? .14 : -.14; wake();
  }
  if (e.target && /INPUT|TEXTAREA|BUTTON|A/.test(e.target.tagName) && e.key === ' ') return;
  if (e.key === 'ArrowDown' || e.key === ' ') { sTarget += 0.02; selectClose(false); }
  if (e.key === 'ArrowUp') { sTarget -= 0.02; selectClose(false); }
  if (e.key === 'Escape') { if (foldOpen) setFold(false); else if (document.body.classList.contains('dark')) setDark(false); }
});
const ray = new THREE.Raycaster();
function disturb(cx, cy) {
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1), camera);
  const hit = ray.intersectObject(cave, false)[0];
  const p = hit ? hit.point : ray.ray.at(6, new THREE.Vector3());
  U.uDist.value.set(p.x, p.y, p.z, paused ? clock-2 : clock);
  invalidate();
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
    click() {
      if (!on || !ctx) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(140, t);
      g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.08);
    },
  };
})();

// ---------- kinetic type: words rise in letter by letter, hold, and fall away ----------
const $ = id => document.getElementById(id);
const kin = $('kin');
let kinTimer = null;
function say(word, sub, src, hold = 4200) {
  if (!kin || EMBED) return;
  clearTimeout(kinTimer);
  const build = () => {
    kin.className = 'kin';
    let i = 0;
    const letters = word.split(' ').map(w => `<span class="w">${[...w].map(ch => `<span class="l" style="--i:${i++}">${ch}</span>`).join('')}</span>`).join(' ');
    kin.innerHTML = `<h2 aria-label="${word}">${letters}</h2>` + (sub ? `<p class="sub" style="--i:${i}">${sub}${src ? ` <span class="src">${src}</span>` : ''}</p>` : '');
    void kin.offsetWidth; kin.classList.add('in');
    if (hold > 0) kinTimer = setTimeout(() => { kin.classList.add('out'); kinTimer = setTimeout(() => { kin.className = 'kin'; kin.innerHTML = ''; }, 1200); }, hold);
  };
  if (kin.classList.contains('in') && !kin.classList.contains('out')) { kin.classList.add('out'); kinTimer = setTimeout(build, 650); } else build();
}
// beats along the drift (each says its line once, the first time the boat passes)
const BEATS = [
  [0.535, 'Arachnocampa luminosa', 'The larva of a fungus gnat, found throughout New Zealand.', 'Te Ara'],
  [0.61, 'Silk snares', 'In the still air of caves, a single line can reach half a metre.', 'Te Ara'],
  [0.69, 'Quiet. Torch off.', 'The advice for anyone visiting glow-worms.', 'Tourism New Zealand'],
  [0.77, 'Lights out', 'Switch off the lamp and let the glow carry the cave.', ''],
];
let beatI = 0;

// ---------- UI ----------
let foldOpen = false;
function setFold(on) {
  foldOpen = on; prev = performance.now();
  if (on && window.__shown && !saveReq) { cancelAnimationFrame(pending); pending = 0; }
  else invalidate();
  document.body.classList.toggle('fold', on);
  $('bInfo').setAttribute('aria-expanded', on);
  if (on) { $('fold').scrollTop = 0; $('foldClose').focus({ preventScroll: true }); } else $('bInfo').focus({ preventScroll: true });
}
let wakeLock = null, darkAt = -99;
async function setDark(on) {
  if (document.body.classList.contains('dark') === on) return;
  document.body.classList.toggle('dark', on);
  document.body.classList.remove('peek');
  $('bDark').setAttribute('aria-pressed', on);
  if (foldOpen) setFold(false);
  darkAt = paused ? -99 : clock; invalidate();
  sound.click();
  if (on) say('Lights out', 'Titiwai: lights reflected in water.', 'Te Ara', 3800);
  else say('Lights on', '', '', 1600);
  try {
    if (on) {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement && !Q.has('dark')) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    } else {
      if (document.fullscreenElement) await document.exitFullscreen();
      if (wakeLock) { wakeLock.release(); wakeLock = null; }
    }
  } catch (e) { /* fullscreen or wake lock refused: the mode still works */ }
}
if (!EMBED) {
  $('bInfo').onclick = () => setFold(!foldOpen);
  $('foldClose').onclick = () => setFold(false);
  $('bSound').onclick = () => $('bSound').setAttribute('aria-pressed', sound.toggle());
  $('bDark').onclick = () => setDark(!document.body.classList.contains('dark'));
  $('exitDark').onclick = () => setDark(false);
  $('bClose').setAttribute('aria-pressed', !!closeT);
  $('bClose').onclick = () => selectClose(!closeT);
  if (TOOL && STILL === null) {
    const pauseButton = $('bPause');
    pauseButton.hidden = false;
    pauseButton.textContent = paused ? 'Play' : 'Pause';
    pauseButton.onclick = () => {
      paused = !paused;
      if (paused) { sTarget = sNow; yawT = yaw; pitchT = pitch; }
      prev = performance.now();
      pauseButton.textContent = paused ? 'Play' : 'Pause';
      if (paused && window.__shown && !saveReq && texReady >= 2) {
        cancelAnimationFrame(pending); pending = 0;
      } else wake(false);
    };
  }
  for (const b of document.querySelectorAll('[data-save]')) b.onclick = () => { saveReq = true; invalidate(); };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('dark') && !Q.has('dark')) setDark(false); });
}

// ---------- photo mode: save a still at up to ~3200 px wide, with a small truthful caption ----------
let saveReq = false;
function saveStill() {
  const w0 = innerWidth, dpr0 = DPR;
  const scale = Math.min(3200 / w0, LOW ? 2 : 2.5);
  DPR = scale; resize(true);
  const was = camera.fov;
  renderFrame(0);
  const W = canvas.width, H = canvas.height;
  const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
  const g = c2.getContext('2d');
  g.drawImage(canvas, 0, 0);
  const fs = Math.round(H * 0.016);
  g.font = `500 ${fs}px "IBM Plex Mono", ui-monospace, monospace`; g.fillStyle = 'rgba(245,241,242,.55)';
  g.textBaseline = 'bottom';
  g.fillText('TITIWAI · DRAWN LIVE IN YOUR BROWSER, NOT A PHOTOGRAPH · LAB.ASSEMBL.CO.NZ', Math.round(fs * 1.6), H - Math.round(fs * 1.4));
  DPR = dpr0; resize(); camera.fov = was;
  c2.toBlob(b => {
    if (!b) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(b);
    a.download = `titiwai-${new Date().toISOString().slice(0, 10)}.png`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
  window.__saved = (window.__saved || 0) + 1;
  say('Saved', 'A still of this view, at ' + W + ' × ' + H + '.', '', 2200);
}

// ---------- drips ----------
let dripI = 0, nextDrip = 1;
function addDrip(t) {
  const s = sNow + 0.004 + Math.random() * 0.03, F = frame(Math.min(0.99, s));
  const p = F.c.clone().addScaledVector(F.r, (Math.random() - 0.5) * 5);
  water.material.uniforms.uDrips.value[dripI++ % DRIPS].set(p.x, p.z, t, 0.6 + Math.random() * 0.6);
  sound.drip();
}

// ---------- the close-up target: the densest colony near the start, seen from the side so the snares hang as curtains ----------
const closeCam = new THREE.Vector3(), closeLook = new THREE.Vector3();
{
  const cands = PATCHES.filter(p => p.s > 0.455 && p.s < 0.53 && Math.abs(p.th - Math.PI / 2) > 0.25 && Math.abs(p.th - Math.PI / 2) < 0.7).slice(0, 80);
  let best = null, bn = -1;
  for (const p of cands) {
    const c = anchor(p.s, p.th); let n = 0;
    for (let i = 0; i < G.P.length; i += 3) { const dx = G.P[i] - c.x, dy = G.P[i + 1] - c.y, dz = G.P[i + 2] - c.z; if (dx * dx + dy * dy + dz * dz < 0.5) n++; }
    if (n > bn) { bn = n; best = { p, c }; }
  }
  if (!best) best = { p: PATCHES[0], c: surface(PATCHES[0].s, PATCHES[0].th) };
  const F = frame(best.p.s), c = best.c;
  const toward = new THREE.Vector3(F.c.x - c.x, 0, F.c.z - c.z).normalize();   // from the colony out over the channel
  closeLook.copy(c).addScaledVector(UP, -0.18);
  closeCam.copy(c).addScaledVector(toward, 1.25).addScaledVector(F.t, 0.35).addScaledVector(UP, -0.62);
  window.__closeN = bn;
}

// ---------- loop ----------
let clock = STILL !== null ? 40 : 0, prev = performance.now(), darkK = document.body.classList.contains('dark') ? 1 : 0, lampK = 1 - darkK;
const look = new THREE.Vector3(), eye = new THREE.Vector3(), tmp = new THREE.Vector3();
if (STILL !== null) { // seed a few rings for the still
  for (let i = 0; i < 4; i++) { const F = frame(Math.min(.99, sNow + 0.008 + i * 0.006)); water.material.uniforms.uDrips.value[i].set(F.c.x + (i - 1.5) * 1.3, F.c.z, clock - 0.6 - i * 1.1, 1); }
}
const ease = t => t * t * (3 - 2 * t);
function renderFrame(dt) {
  const dark = document.body.classList.contains('dark');
  sTarget = Math.min(S1, Math.max(SMIN, sTarget));
  sNow += (sTarget - sNow) * (STILL !== null || paused ? 1 : Math.min(1, dt * 1.6));
  yaw += (yawT - yaw) * Math.min(1, dt * 3); pitch += (pitchT - pitch) * Math.min(1, dt * 3);
  pitchT = Math.max(-0.4, Math.min(0.95, pitchT)); yawT = Math.max(-1.6, Math.min(1.6, yawT));
  if (STILL !== null || paused) { yaw = yawT; pitch = pitchT; }
  const F = frame(sNow);
  const bob = REDUCED ? 0 : Math.sin(clock * 0.6) * (RIDE ? 0.02 : 0.012);
  eye.copy(F.c).addScaledVector(UP, 1.05 + bob);
  if (EXIT && !RIDE) sNow = Math.max(sNow, 0.075);
  const back = RIDE ? Math.PI : EXIT ? Math.PI * (1 - smooth(S0 + 0.02, 0.32, sNow)) : TOOL ? 0 : Math.PI * (1 - smooth(S0, 0.1, sNow));
  const fwd = F.t.clone().applyAxisAngle(UP, yaw + back);
  look.copy(eye).add(fwd).addScaledVector(UP, Math.tan(pitch) - (RIDE ? 0.2 : 0));
  // close-up blend (tool only): hold under the colony, then glide down to the boat
  if (TOOL) {
    if (STILL === null && !paused) { if (introHold > 0) introHold -= dt; else closeK += (closeT - closeK) * Math.min(1, dt * (closeT ? 0.9 : 0.42)); }
    else if (STILL !== null) closeK = closeT;
    const k = ease(Math.min(1, Math.max(0, closeK)));
    if (k > 0.0005) {
      const cl = tmp.copy(closeLook).add(new THREE.Vector3(Math.sin(yaw) * 0.6, (pitch - basePitch) * 0.8, 0));
      eye.lerp(closeCam, k); look.lerp(cl, k);
    }
  }
  camera.position.copy(eye);
  camera.lookAt(look);
  camera.rotateZ(REDUCED ? 0 : Math.sin(clock * 0.4) * (RIDE ? 0.014 : 0.006));
  if (RIDE) {
    boat.position.copy(F.c).addScaledVector(F.t, -0.15);
    boat.lookAt(boat.position.clone().add(F.t)); boat.position.y += bob * 0.8;
    boat.rotateZ(REDUCED ? 0 : Math.sin(clock * 0.4 + 0.6) * 0.02); boat.rotateX(REDUCED ? 0 : Math.sin(clock * 0.6) * 0.008);
  } else {
    boat.position.copy(F.c).addScaledVector(UP, 0.0).addScaledVector(F.t, 0.5);
    boat.lookAt(boat.position.clone().sub(F.t)); boat.position.y += bob * 0.6;
  }
  // the lamp sits on a post at the prow
  lamp.position.copy(F.c).addScaledVector(F.t, 1.2).addScaledVector(F.r, 0.35).addScaledVector(UP, 0.55 + bob * 0.6);
  U.uLamp.value.copy(lamp.position);
  moteMat.uniforms.uEye.value.copy(camera.position);
  shaft.visible = mouth.visible = entr.visible = sNow < 0.2;

  // lights out: the lamp flickers and goes, the eye adapts, the glow carries the scene
  const tgt = dark ? 1 : 0;
  if (STILL !== null || paused) darkK = tgt; else darkK += (tgt - darkK) * Math.min(1, dt * (REDUCED ? 3 : 0.55));
  const since = clock - darkAt;
  let lk = TOOL ? 1 - tgt : 0;
  if (dark && !paused && !REDUCED && STILL === null && since < 0.9) lk = since < 0.12 ? 1 : since < 0.2 ? 0.25 : since < 0.34 ? 0.8 : since < 0.5 ? 0.1 : 0;
  lampK += (lk - lampK) * (STILL !== null || paused ? 1 : Math.min(1, dt * (dark ? 18 : 2.5)));
  U.uLampK.value = lampK;
  U.uDark.value = darkK; U.uTime.value = clock; finalMat.uniforms.uTime.value = clock;
  glowMat.uniforms.uGain.value = 1 + 0.35 * darkK;
  bloom.strength = 0.3 + 0.1 * darkK; bloom.radius = 0.0;
  const adaptEye = smooth(S0, 0.11, sNow);
  let ex = 1.25 * (EXIT ? 1.0 + 0.5 * adaptEye : 0.3 + 1.2 * adaptEye);
  if (TOOL) ex = 2.3 * (1 + 0.3 * darkK);
  finalMat.uniforms.uExp.value = ex;
  bloom.strength *= 0.25 + 0.75 * adaptEye;

  // Bound the visible channel length by the farthest corner of the
  // detail frustum. Reflection across y=0 doesn't change its z extent.
  const halfHeight = Math.tan(camera.fov * Math.PI / 360);
  const corner = Math.hypot(1,halfHeight,halfHeight*camera.aspect);
  trimThreads(eye.z, 6.6 * corner);
  trimBeads(eye.z, Math.max(8.1 * corner, Math.abs(lamp.position.z-eye.z)+9.1));
  // Looking up can put the whole water plane below the lowest frustum
  // ray. Skip the mirror render only when even that ray points upward.
  camera.updateMatrix();
  const m = camera.matrix.elements;
  water.visible = -m[9] < halfHeight*(Math.abs(m[5])+Math.abs(m[1])*camera.aspect)+.001;
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
  if (useBloom) bloom.render(renderer, null, rt, dt, false);
  renderer.setRenderTarget(null); fsq.render(renderer);
}
// at the bottom step and still behind with a moving picture, the bloom goes too
let behind = 0;
function keepPace(now, drawMs) {
  const moving = !paused && !foldOpen;
  if (!moving) { pace.still(); return; }
  pace.frame(now);
  behind = pace.ratio <= pace.floor + 0.001 && (pace.last.work ?? pace.last.gap ?? 0) > 45 ? behind + 1 : 0;
  if (behind > 120) useBloom = false;
  window.__glow.dpr = renderer.getPixelRatio(); window.__glow.bloom = useBloom; window.__glow.ms = Math.round(pace.last.work ?? pace.last.gap ?? drawMs);
}
function frameLoop(now) {
  pending = 0;
  const dms = now - prev, dt = Math.min(0.05, dms / 1000); prev = now;
  if (STILL === null && !paused && !foldOpen) {
    clock += dt;
    if (!REDUCED && !EMBED && !foldOpen && now - lastInput > 2500 && introHold <= 0 && closeK < 0.3) sTarget += dt * 0.0016;
    if (clock > nextDrip) { addDrip(clock); nextDrip = clock + 0.8 + Math.random() * 2.2; }
    if (TOOL && beatI < BEATS.length && sNow > BEATS[beatI][0] && !document.body.classList.contains('dark')) { const b = BEATS[beatI++]; say(b[1], b[2], b[3]); }
  }
  pace.begin(); renderFrame(dt); pace.end();
  if (STILL === null) keepPace(now, dms);
  if (saveReq) { saveReq = false; saveStill(); }
  if (!window.__shown && (window.__f2 = (window.__f2 || 0) + 1) > 2) {
    window.__shown = true; document.body.classList.add('live');
    if (TOOL && STILL === null) setTimeout(() => say('Titiwai', 'Lights reflected in water.', 'Te Ara', REDUCED ? 6000 : 5200), 300);
    if (EMBED && window.parent !== window && parentOrigin) window.parent.postMessage({ type: 'assembl-hero-ready' }, parentOrigin);
  }
  if (STILL !== null) { window.__frames = (window.__frames || 0) + 1; if (window.__frames > 2 && texReady >= 2) window.__ready = true; }
  if (!window.__shown || (STILL === null && !paused && !foldOpen)) invalidate();
}
window.__glow = { count: G.placed, threads: G.TH.length / 6, beads: G.BP.length / 3, low: LOW, dpr: renderer.getPixelRatio(), reduced: REDUCED, webgl2: renderer.capabilities.isWebGL2 };
window.__save = () => { saveReq = true; invalidate(); };
(Q.get('hide') || '').split(',').forEach(k => { const o = { glow: glowPts, beads, threads, motes, rope, boat, stal, mouth, shaft, lamp }[k]; if (o) o.visible = false; });
if (Q.has('yaw')) yawT = yaw = +Q.get('yaw');
if (Q.has('pitch')) pitchT = pitch = +Q.get('pitch');
invalidate();

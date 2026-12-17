// Chapter 1: Titiwai, the Waitomo glow-worm cave.
// Geometry code copied from the lab cave, nz-planting-studio/waitomo-glow-src/main.js (path, surface(), cave mesh,
// stalactites, glow-worm crack placement, threads, beads, punt, ponga and drapes at the mouth), unchanged except that it
// runs in this module. The lab's GLSL shaders are re-expressed in TSL so the cave shares the one WebGPU/WebGL2 renderer.
// The black-mirror water is the cave mirrored under the water plane (the lab used a second render pass).
// In cave space the water is y = 0 and the mouth is near z = +8, the grotto far down -z. index.js places the group.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { mergeGeometries } from '/pavilion/vendor/BufferGeometryUtils.js';
const {
  Fn, uniform, attribute, instancedBufferAttribute, float, vec3, vec4, positionLocal, normalLocal, uv, sin, cos, mix, max, min, clamp,
  smoothstep, exp, pow, length, normalize, dot, abs, mx_noise_float, mx_noise_vec3, time, fract, texture
} = THREE.TSL;

// Existing callers get the synchronous builder. A caller providing a
// scheduler can instead interleave input between courses of the same mesh.
export function buildCave(options = {}) {
  const work = caveParts(options);
  if (!options.pause) return work.next().value;
  return (async () => {
    let step = work.next();
    while (!step.done) {
      await options.pause();
      step = work.next();
    }
    return step.value;
  })();
}

function* caveParts({ low = false, tex = null, pause, grain }) {
  // Yield without consuming any random samples between rock courses
  // and clusters. The same seed still gives the same set of threads.
  let since=performance.now();
  const due=()=>pause && performance.now()-since>10;
  // ---------- noise (CPU), from main.js ----------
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
  let seed = 0x9e3779b9; const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ---------- the cave path, from main.js ----------
  const path = new THREE.CatmullRomCurve3([
    [0, 0, 8], [0, 0, 0], [1.8, 0, -14], [-1.6, 0, -30], [1.2, 0, -46], [3.5, 0, -62], [0.5, 0, -80], [-2.5, 0, -96], [0, 0, -112], [2, 0, -128],
  ].map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
  const LEN = path.getLength();
  function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  const grotto = s => smooth(0.2, 0.36, s) * (1 - smooth(0.95, 1.0, s));
  const UP = new THREE.Vector3(0, 1, 0);
  function frame(s) { const c = path.getPointAt(s), t = path.getTangentAt(s); const r = new THREE.Vector3().crossVectors(t, UP).normalize(); return { c, t, r }; }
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
    const wall = Math.abs(cs);
    d += wall * 0.10 * Math.sin(p.x * 3.1 + p.z * 1.7 + 4 * fbm(p.x * 0.5, p.y * 0.15, p.z * 0.5, 2));
    d += Math.max(0, sn) * 0.4 * Math.abs(fbm(p.x * 0.6, 0, p.z * 0.6, 3));
    // Preserve an open passage when displacements peak at the arch.
    return p.addScaledVector(out, Math.max(d, -.38 - .65 * g));
  }

  // ---------- cave mesh and stalactites, from main.js ----------
  const NS = low ? 220 : 400, NT = low ? 56 : 96;
  const TH0 = -0.35, TH1 = Math.PI + 0.35;
  function* buildCaveGeo() {
    const pos = new Float32Array((NS + 1) * (NT + 1) * 3), cen = new Float32Array((NS + 1) * (NT + 1) * 4);
    for (let i = 0; i <= NS; i++) {
      if ((i & 7)===0 && due()) { yield; since=performance.now(); }
      const s = i / NS, F = frame(s), g = grotto(s);
      for (let j = 0; j <= NT; j++) {
        const th = TH0 + (TH1 - TH0) * j / NT, p = surface(s, th, F), k = i * (NT + 1) + j;
        pos.set([p.x, p.y, p.z], k * 3);
        cen.set([F.c.x, F.c.y + 2.2 + 3 * g, F.c.z, s], k * 4);
      }
    }
    const idx = [];
    for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const a = i * (NT + 1) + j, b = a + NT + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aCen', new THREE.BufferAttribute(cen, 4));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }
  function* buildStalactites() {
    const parts = [];
    const N = low ? 160 : 380;
    for (let n = 0; n < N; n++) {
      if ((n & 7)===0 && due()) { yield; since=performance.now(); }
      const s = 0.03 + rnd() * 0.94, th = Math.PI / 2 + (rnd() - 0.5) * 2.2, F = frame(s);
      const p = surface(s, th, F);
      const big = rnd() < 0.12 * grotto(s);
      const drip = big ? .6 + rnd() * 1.12 : .1 + rnd() * .48 * rnd();
      if (p.y < 2.45 || s < .074) continue;
      const len = Math.min(drip, p.y - 2.32);
      const rad = len * (0.09 + rnd() * 0.08) + (big ? 0.08 : 0.01);
      const cone = new THREE.ConeGeometry(rad, len, 10, 10, true);
      cone.rotateX(Math.PI); cone.translate(0, -len / 2 + 0.15, 0);
      const pa = cone.attributes.position;
      // dripstone grows in lumpy rings and flutes, not as a clean cone: bulges along its length, ribs around it, a crooked tip
      for (let v = 0; v < pa.count; v++) {
        const x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v), ang = Math.atan2(z, x);
        const ring = 1 + 0.28 * Math.sin(y / len * 19 + n * 1.7 + 2.5 * vnoise(n, y * 3, 0)) * (0.5 + 0.5 * vnoise(n * 3.1, y * 2, 1));
        const flute = 1 + 0.16 * Math.sin(ang * (3 + (n % 4)) + n) ;
        const w = (1 + 0.42 * vnoise(x * 9 + n, y * 5, z * 9)) * ring * flute;
        const bend = (y / len) * (y / len) * 0.18 * len;
        pa.setXYZ(v, x * w + bend * Math.cos(n), y, z * w + bend * Math.sin(n));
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

  // ---------- glow-worms, threads and droplets, from main.js ----------
  function* buildGlow() {
    const N = low ? 10000 : 22000;
    const P = [], A = [], TH = [], TA = [], BP = [], BA = [];
    let placed = 0, guard = 0, crack = null;
    while (placed < N && guard++ < N * 20) {
      if ((guard & 63)===0 && due()) { yield; since=performance.now(); }
      if (!crack || crack.left <= 0) {
        let s0; do { s0 = 0.04 + rnd() * 0.95; } while (rnd() > 0.44 + grotto(s0) + 0.32 * smooth(0.14, 0.42, s0) + 0.3 * smooth(0.68, 0.9, s0));
        crack = { s: s0, th: Math.PI / 2 + (rnd() - 0.5) * 2.7, a: rnd() * 6.2832, left: 3 + Math.floor(rnd() * 8) };
      }
      crack.left--;
      crack.a += (rnd() - 0.5) * 2.4;
      const step = 0.08 + rnd() * 0.2;
      crack.s += Math.cos(crack.a) * step / LEN; crack.th += Math.sin(crack.a) * step / 7;
      if (crack.s < 0.05 || crack.s > 0.999 || crack.th < 0.25 || crack.th > Math.PI - 0.25) { crack.left = 0; continue; }
      if (rnd() < 0.2) continue;
      const s = crack.s, th = crack.th, F = frame(s);
      crack.pc = null;
      const cl = Math.floor(rnd() * 97);
      const k = 1 + Math.floor(Math.pow(rnd(), 2) * 7);
      for (let c = 0; c < k && placed < N; c++) {
        const gr = Math.sqrt(-2 * Math.log(1 - rnd() * 0.999)) * 0.056;
        const p = (c === 0 || !crack.pc) ? (crack.pc = surface(s, th, F)).clone() : crack.pc.clone();
        const u = rnd() * 2 - 1, phi = rnd() * 6.2832, sq = Math.sqrt(1 - u * u);
        p.x += sq * Math.cos(phi) * gr; p.y += u * gr * 0.5; p.z += sq * Math.sin(phi) * gr;
        if (p.y < 1.86 || (s < .18 && p.y < 2.38)) continue;
        const inward = new THREE.Vector3(F.c.x, p.y - 0.5, F.c.z).sub(p).normalize();
        p.addScaledVector(inward, 0.074);
        const br = 0.35 + 0.65 * Math.pow(rnd(), 1.6);
        P.push(p.x, p.y, p.z); A.push(br, (cl % 97) / 97, rnd(), s);
        // snares: each larva lets down a curtain of silk threads beaded with droplets (Waitomo threads run to ~40 cm).
        // Densest over the opening stretch of the ride, where the first frame looks up into the colony.
        const near = smooth(0.08, 0.22, s) * (1 - smooth(0.66, 0.80, s));
        const nt = rnd() < (low ? 0.22 + 0.38 * near : 0.36 + 0.42 * near) ? 1 + Math.floor(rnd() * (low ? 1.5 : 2.2) * (0.55 + near)) : 0;
        for (let t = 0; t < nt; t++) {
          const ox = (rnd() - 0.5) * 0.07, oz = (rnd() - 0.5) * 0.07, L = 0.04 + (0.16 + 0.26 * near) * Math.pow(rnd(), 1.5);
          const x = p.x + ox, z = p.z + oz;
          TH.push(x, p.y, z, x, p.y - L, z); TA.push(0, br, 1, br);
          const nb = 1 + Math.floor(L * (low ? 12 : 18));
          for (let b = 0; b < nb; b++) { const f = (b + 0.5 + (rnd() - 0.5) * 0.6) / nb; BP.push(x, p.y - L * f, z); BA.push(f, br * (0.6 + rnd() * 0.6), rnd(), 0); }
        }
        placed++;
      }
    }
    // the opening colony: the grotto roof over the first frame is crowded, as in the real Waitomo grotto, in patches that
    // follow the damp seams, every larva with its curtain of snares
    const NC = low ? 4200 : 8000;
    for (let pc = 0, made = 0; made < NC && pc < 400; pc++) {
      if ((pc & 15)===0 && due()) { yield; since=performance.now(); }
      const s0 = 0.10 + rnd() * 0.52, th0 = Math.PI / 2 + (rnd() - 0.5) * 1.55, ang = rnd() * 6.2832, k = 18 + Math.floor(rnd() * 55);
      for (let m = 0; m < k && made < NC; m++) {
        const along = (rnd() - 0.5) * 1.6, across = (rnd() - 0.5) * 0.35 * (0.4 + rnd());
        const s = s0 + (Math.cos(ang) * along - Math.sin(ang) * across) / LEN, th = th0 + (Math.sin(ang) * along + Math.cos(ang) * across) / 6;
        if (th < 0.4 || th > Math.PI - 0.4) continue;
        const F = frame(s), p = surface(s, th, F);
        if (p.y < 1.6) continue;
        const inward = new THREE.Vector3(F.c.x, p.y - 0.5, F.c.z).sub(p).normalize(); p.addScaledVector(inward, 0.074);
        const br = 0.45 + 0.55 * Math.pow(rnd(), 1.4);
        P.push(p.x, p.y, p.z); A.push(br, (pc % 97) / 97, rnd(), s); placed++; made++;
        const nt = rnd() < (low ? 0.5 : 0.75) ? 1 + Math.floor(rnd() * (low ? 2 : 3)) : 0;
        for (let t = 0; t < nt; t++) {
          const ox = (rnd() - 0.5) * 0.06, oz = (rnd() - 0.5) * 0.06, L = 0.06 + 0.36 * Math.pow(rnd(), 1.4), x = p.x + ox, z = p.z + oz;
          TH.push(x, p.y, z, x, p.y - L, z); TA.push(0, br, 1, br);
          const nb = 2 + Math.floor(L * (low ? 10 : 16));
          for (let b = 0; b < nb; b++) { const f = (b + 0.5 + (rnd() - 0.5) * 0.6) / nb; BP.push(x, p.y - L * f, z); BA.push(f, br * (0.6 + rnd() * 0.6), rnd(), 0); }
        }
      }
    }
    // two layers: the whole lit stretch of the ride, then the roof right over the ride (s 0.28 to 0.58), where the
    // eye looks up into it from the punt and it must read as a sky of lights (s 0.28 to 0.58 is the whole in-cave ride)
    const NR = low ? 6000 : 14000, NO = low ? 14000 : 42000, NH = low ? 12000 : 48000;
    for (let made = 0, g3 = 0; made < NR + NO + NH && g3 < (NR + NO + NH) * 30; g3++) {
      if ((g3 & 127)===0 && due()) { yield; since=performance.now(); }
      const open = made >= NR, hero = made >= NR + NO;
      // the hero frame (the title over the grotto, p 0 to 0.03) looks up at the roof between s 0.45 and 0.56
      const s = hero ? 0.45 + rnd() * 0.11 : open ? 0.28 + rnd() * 0.30 : 0.06 + rnd() * 0.62, th = Math.PI / 2 + (rnd() - 0.5) * (open ? 2.2 : 2.5);
      const F = frame(s), p = surface(s, th, F);
      if (p.y < 1.4) continue;
      const field = fbm(p.x * 0.35, p.y * 0.35, p.z * 0.35, 3) + 0.25 * fbm(p.x * 1.4, p.y * 1.4, p.z * 1.4, 2);
      if (field < (open ? -0.12 : -0.02) + rnd() * 0.18) continue;
      const inward = new THREE.Vector3(F.c.x, p.y - 0.5, F.c.z).sub(p).normalize(); p.addScaledVector(inward, 0.074);
      P.push(p.x, p.y, p.z); A.push(0.34 + 0.66 * Math.pow(rnd(), 2.0), rnd(), rnd(), s); placed++; made++;
    }
    const NS1 = Math.floor(N * 0.25);
    for (let n = 0, g2 = 0; n < NS1 && g2 < NS1 * 20; g2++) {
      if ((g2 & 63)===0 && due()) { yield; since=performance.now(); }
      const s = 0.05 + rnd() * 0.94; if (rnd() > 0.42 + grotto(s)) continue;
      const th = Math.PI / 2 + (rnd() - 0.5) * 2.9, F = frame(s), p = surface(s, th, F);
      if (p.y < 1.0) continue;
      const inward = new THREE.Vector3(F.c.x, p.y - 0.5, F.c.z).sub(p).normalize(); p.addScaledVector(inward, 0.06);
      P.push(p.x, p.y, p.z); A.push(0.25 + 0.6 * rnd(), rnd(), rnd(), s); n++; placed++;
    }
    return { P, A, TH, TA, BP, BA, placed };
  }

  // ---------- uniforms ----------
  const U = {
    cam: uniform(new THREE.Vector3()),                 // camera in cave space
    entr: uniform(new THREE.Vector3(0, 2.5, 9)),       // the daylight at the mouth, cave space
    glow: uniform(new THREE.Color(0.10, 0.60, 1.0)),    // titiwai light: Arachnocampa luminosa peaks near 487 nm, blue-green leaning blue
    day: uniform(new THREE.Color(0.85, 0.92, 0.86)),   // daylight colour at the mouth (from the rig)
    dayK: uniform(1), gain: uniform(1), px: uniform(1), cap: uniform(9), fade: uniform(1), dpr: uniform(1),
  };

  // ---------- rock (main.js rockMat, in TSL) ----------
  // The water copy uses the same limestone shader. Only the reflected
  // eye height, attenuation and daylight at the opening differ.
  const noise3 = grain?.vector || mx_noise_vec3;
  const noise1 = grain?.scalar || mx_noise_float;
  const rockColor = (mirror) => Fn(() => {
    const pass=uniform(new THREE.Vector3(mirror ? -1 : 1, mirror ? .36 : 1, mirror ? .82 : 0));
    // the mirror copy shows each point as seen from the camera's reflection in the water
    const P = positionLocal, cen = attribute('aCen', 'vec4'), cam = U.cam.mul(vec3(1, pass.x, 1));
    let n = normalize(normalLocal);
    // limestone is knobbly at every scale: broad lumps and pockets, then grain (the smooth look was a single fine octave)
    n = normalize(n.sub(noise3(P.mul(0.85)).mul(0.32)).sub(noise3(P.mul(3.1)).mul(0.09)).sub(noise3(P.mul(9.0)).mul(0.04)));
    const lumA = attribute('aLum', 'float');
    // CC0 limestone (ambientCG Rock023), triplanar: its colour breaks up the strata and its normal map gives the rock grain
    let texCol = vec3(1.0);
    if (tex) {
      const w0 = pow(abs(n), vec3(4.0)), w = w0.div(w0.x.add(w0.y).add(w0.z));
      const S = 0.85;
      const tri = (t) => texture(t, P.zy.mul(S)).rgb.mul(w.x).add(texture(t, P.xz.mul(S)).rgb.mul(w.y)).add(texture(t, P.xy.mul(S)).rgb.mul(w.z));
      texCol = tri(tex.col);
      const tX = texture(tex.nrm, P.zy.mul(S)).rgb.mul(2.0).sub(1.0), tY = texture(tex.nrm, P.xz.mul(S)).rgb.mul(2.0).sub(1.0), tZ = texture(tex.nrm, P.xy.mul(S)).rgb.mul(2.0).sub(1.0);
      n = normalize(n.add(vec3(0.0, tX.y, tX.x).mul(w.x).add(vec3(tY.x, 0.0, tY.y).mul(w.y)).add(vec3(tZ.x, tZ.y, 0.0).mul(w.z)).mul(0.9)));
    }
    const f01 = (v) => v.mul(0.5).add(0.5);
    const strata = mix(float(0.5), sin(P.y.mul(5.0).add(f01(noise1(P.mul(0.45))).mul(11.0))).mul(0.5).add(0.5), 0.16);
    const streak = f01(noise1(vec3(P.x.mul(4.0), P.y.mul(0.35), P.z.mul(4.0))));
    let lime = mix(vec3(0.50, 0.47, 0.42), vec3(0.66, 0.62, 0.55), strata);
    lime = mix(lime, vec3(0.78, 0.70, 0.58), smoothstep(0.55, 0.75, streak).mul(0.6));
    lime = lime.mul(f01(noise1(P.mul(1.7))).mul(0.5).add(0.65));
    lime = lime.mul(texCol.mul(1.6).add(0.12));
    const wl = smoothstep(1.15, 0.0, P.y);
    lime = mix(lime, vec3(0.20, 0.22, 0.19), wl.mul(0.58));
    const mossy = smoothstep(18.0, 2.5, length(P.sub(U.entr))).mul(smoothstep(0.32, 0.62, f01(noise1(P.mul(2.3)))));
    lime = mix(lime, vec3(0.14, 0.21, 0.11), mossy.mul(0.68));
    const wet = clamp(smoothstep(0.45, 0.7, streak).mul(0.9).add(0.35).add(wl.mul(1.2)), 0.0, 1.0);
    const V = normalize(cam.sub(P));
    const s = cen.w;
    const glow = smoothstep(0.08, 0.28, s).mul(float(1.0).sub(smoothstep(0.95, 1.0, s))).mul(0.85).add(0.14);
    const Lg = normalize(cen.xyz.sub(P)), dg = length(cen.xyz.sub(P));
    const diff = max(dot(n, Lg), 0.0).mul(0.75).add(max(n.y.negate(), 0.0).mul(0.25));
    // a whisper of fill from the whole roof (so silhouettes exist), then each patch lit by its own colony
    let col = lime.mul(U.glow).mul(diff).mul(glow).mul(float(0.012).div(dg.mul(0.085).add(1.0)));
    const self = lumA.mul(lumA);
    col = col.add(lime.mul(U.glow).mul(self).mul(max(dot(n, V), 0.0).mul(0.6).add(0.4)).mul(0.24));
    // wet limestone: glints of the colony's light on the damp skin, strongest at grazing angles
    const Hh = normalize(Lg.add(V));
    const sp = pow(max(dot(n, Hh), 0.0), mix(30.0, 180.0, wet));
    col = col.add(U.glow.mul(sp).mul(wet).mul(lumA.mul(0.9).add(0.04)).mul(0.16));
    const rim = pow(float(1.0).sub(max(dot(n, V), 0.0)), 3.0);
    col = col.add(U.glow.mul(rim).mul(wet).mul(lumA).mul(0.05));
    const LeV = U.entr.sub(P), de = length(LeV), Le = LeV.div(de);
    const ent = float(0.82).div(de.mul(de).mul(0.08).add(1.0)).mul(exp(de.mul(-0.042))).mul(U.dayK);
    const wrap = max(dot(n, Le), 0.0).mul(0.65).add(0.35);
    const bounce = max(n.y.negate(), 0.0).mul(0.28).add(max(n.y, 0.0).mul(0.22));
    col = col.add(lime.mul(U.day).mul(ent).mul(wrap.add(bounce)));
    const He = normalize(Le.add(V));
    col = col.add(U.day.mul(ent).mul(pow(max(dot(n, He), 0.0), mix(18.0, 140.0, wet))).mul(wet).mul(0.42));
    const waterFresnel = pow(float(1.0).sub(max(dot(n, V), 0.0)), 3.0).mul(wet).mul(ent).mul(0.22);
    col = col.add(U.day.mul(vec3(0.75, 0.92, 0.94)).mul(waterFresnel));
    const d = length(cam.sub(P));
    const fog = float(1.0).sub(exp(d.mul(-0.042)));
    col = mix(col, U.day.mul(ent).mul(0.003), fog);
    const mouthFade = float(1.0).sub(smoothstep(3.5, 8.2, P.z).mul(pass.z));
    return min(col.mul(U.gain).mul(pass.y).mul(mouthFade), vec3(20.0));
  })();
  const rockMat = (mirror) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }); m.colorNode = rockColor(mirror); return m; };

  // ---------- glow-worms as instanced sprites (main.js glowMat, in TSL); sizes in device pixels ----------
  const G = yield* buildGlow();
  const glowPos = new THREE.InstancedBufferAttribute(new Float32Array(G.P), 3);
  const glowA = new THREE.InstancedBufferAttribute(new Float32Array(G.A), 4);
  const glowSprites = (mirror) => {
    const ip = instancedBufferAttribute(glowPos), ia = instancedBufferAttribute(glowA);
    const m = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    m.alphaToCoverage = false;
    // in the black water each reflected light trembles a little with the slow swell (more the further it is reflected)
    const rip = mirror ? vec3(sin(time.mul(0.55).add(ip.z.mul(1.7)).add(ip.x.mul(0.9))), 0.0, cos(time.mul(0.47).add(ip.x.mul(1.3)).add(ip.z.mul(0.6)))).mul(ip.y.mul(0.012).add(0.004)) : vec3(0.0);
    m.positionNode = ip.add(rip);
    const wpos = mirror ? ip.add(rip).mul(vec3(1, -1, 1)) : ip;
    const d = max(length(wpos.sub(U.cam)), 0.05);
    const sz0 = U.px.mul(8.0).div(d), sz = min(sz0, U.cap.mul(0.42));
    m.sizeNode = max(sz, 3.0).div(U.dpr);        // sizes worked in device px (as main.js); the node wants CSS px
    const br = sin(time.mul(ia.y.mul(1.8).add(1.4)).add(ia.y.mul(47.0)).add(ia.z.mul(19.0))).mul(0.38).add(0.76);
    const spark = pow(sin(time.mul(ia.z.mul(3.4).add(2.2)).add(ia.y.mul(91.0))).mul(0.5).add(0.5), 5.0).mul(0.75);
    let vB = ia.x.mul(br.add(spark)).mul(exp(d.mul(-0.026))).mul(smoothstep(0.5, 2.0, d)).mul(mix(0.85, 1.0, smoothstep(3.0, 10.0, d))).mul(min(1.0, pow(U.cap.div(sz0), 1.2)));
    vB = clamp(vB, 0.0, 4.5).mul(clamp(sz.div(1.6), 0.55, 1.0));
    m.colorNode = Fn(() => {
      const c = uv().mul(2.0).sub(1.0), r2 = dot(c, c);
      const core = exp(r2.mul(-16.0)), halo = exp(r2.mul(-3.6)).mul(0.20);
      const col = mix(U.glow, vec3(0.78, 0.99, 1.0), core.mul(0.48));
      return min(col.mul(core.mul(26.0).add(halo.mul(5.2))).mul(vB), vec3(6.5)).mul(smoothstep(1.0, 0.78, r2)).mul(U.fade).mul(U.gain).mul(mirror ? 0.72 : 1.0);
    })();
    const sp = new THREE.Sprite(m); sp.count = G.placed; sp.frustumCulled = false;
    return sp;
  };

  const hazeSprites = (mirror) => {
    const ip = instancedBufferAttribute(glowPos), ia = instancedBufferAttribute(glowA);
    const m = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    m.alphaToCoverage = false;
    m.positionNode = ip;
    const wpos = mirror ? ip.mul(vec3(1, -1, 1)) : ip;
    const d = max(length(wpos.sub(U.cam)), 0.05);
    m.sizeNode = clamp(U.px.mul(96.0).div(d), 6.0, 48.0).div(U.dpr);
    const vB = ia.x.mul(exp(d.mul(-0.028))).mul(smoothstep(1.0, 4.0, d));
    m.colorNode = Fn(() => { const c = uv().mul(2.0).sub(1.0), r2 = dot(c, c); return U.glow.mul(exp(r2.mul(-3.0))).mul(smoothstep(1.0, 0.58, r2)).mul(vB).mul(0.30).mul(U.fade).mul(U.gain).mul(mirror ? 0.70 : 1.0); })();
    const sp = new THREE.Sprite(m); sp.count = Math.floor(G.placed / 5); sp.frustumCulled = false;
    return sp;
  };

  // ---------- silk threads (1 px lines, additive) and droplets ----------
  const thrGeo = new THREE.BufferGeometry();
  thrGeo.setAttribute('position', new THREE.Float32BufferAttribute(G.TH, 3));
  // G.TA is already one (along, brightness) pair per thread end, the same count as the positions. Halving it made the
  // draw read past the buffer: WebGPU (iPhones) then drops the whole frame, so the cave went black.
  thrGeo.setAttribute('aT', new THREE.Float32BufferAttribute(G.TA, 2));
  const thrMat = new THREE.LineBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  thrMat.colorNode = Fn(() => {
    const a = attribute('aT', 'vec2'), d = length(U.cam.sub(positionLocal));
    const f = float(1.0).sub(a.x), w = f.mul(f).mul(0.85).add(0.15);
    return U.glow.mul(w).mul(a.y).mul(0.30).mul(smoothstep(5.0, 0.9, d)).mul(U.fade).mul(U.gain.mul(0.58));
  })();
  const threads = new THREE.LineSegments(thrGeo, thrMat); threads.frustumCulled = false;
  const beadPos = new THREE.InstancedBufferAttribute(new Float32Array(G.BP), 3);
  const beadA = new THREE.InstancedBufferAttribute(new Float32Array(G.BA), 4);
  const beadMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  beadMat.alphaToCoverage = false;
  { const ip = instancedBufferAttribute(beadPos), ia = instancedBufferAttribute(beadA), d = max(length(ip.sub(U.cam)), 0.05);
    const sz = min(U.px.mul(7.2).div(d), U.cap.mul(0.78));
    beadMat.positionNode = ip; beadMat.sizeNode = max(sz, 2.0).div(U.dpr);
    const glint = pow(sin(ia.z.mul(60.0).add(d.mul(3.0)).add(time.mul(0.3))).mul(0.5).add(0.5), 6.0).mul(0.65).add(0.35);
    const vB = smoothstep(0.6, 1.8, d).mul(ia.y).mul(float(1.0).sub(ia.x.mul(0.75))).mul(glint).mul(clamp(sz.div(1.2), 0.2, 1.0)).mul(smoothstep(5.5, 1.2, d)).mul(0.6);
    beadMat.colorNode = Fn(() => { const c = uv().mul(2.0).sub(1.0), r2 = dot(c, c); return mix(U.glow, vec3(0.84, 1.0, 1.0), 0.45).mul(exp(r2.mul(-6.2))).mul(vB).mul(6.8).mul(U.fade); })(); }
  const beads = new THREE.Sprite(beadMat); beads.count = G.BP.length / 3; beads.frustumCulled = false;

  // ---------- the punt (main.js buildBoat), shaded by glow above and daylight from the mouth ----------
  const puntMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
  const uPuntWorld = uniform(new THREE.Vector3());   // the punt's position in cave space (for the mouth light)
  const uOut = uniform(0);                            // 0 in the cave, 1 out in the day (lit by the sky)
  const uSun = uniform(new THREE.Vector3(0, 1, 0)), uSky = uniform(new THREE.Color(0.6, 0.7, 0.8)), uSunCol = uniform(new THREE.Color(1, 0.8, 0.6));
  puntMat.colorNode = Fn(() => {
    const P = positionLocal, n0 = normalize(normalLocal);
    const grain = sin(P.x.mul(37.0).add(P.z.mul(2.3)).add(sin(P.z.mul(9.0)))).mul(0.28).add(0.72);
    const timber = vec3(0.34, 0.21, 0.12).mul(grain);
    const up = max(n0.y, 0.0);
    const LeV = U.entr.sub(uPuntWorld), de = length(LeV);
    const ent = float(1.3).div(de.mul(de).mul(0.09).add(1.0)).mul(exp(de.mul(-0.045))).mul(U.dayK);
    const cave = timber.mul(vec3(0.16, 0.2, 0.2).mul(up.mul(0.7).add(0.3)).mul(0.25).add(vec3(1.0, 0.9, 0.75).mul(ent).mul(1.4))).add(U.glow.mul(0.012));
    const day = timber.mul(uSky.mul(up.mul(0.5).add(0.35)).add(uSunCol.mul(max(dot(n0, uSun), 0.0)).mul(0.9)));
    return mix(cave, day, uOut);
  })();
  function buildPunt() {
    const pts = [[-0.62, 0.5], [-0.6, -0.3], [-0.5, -1.1], [-0.28, -1.75], [0, -2.1], [0.28, -1.75], [0.5, -1.1], [0.6, -0.3], [0.62, 0.5]].map(([x, z]) => new THREE.Vector3(x, 0.36, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const rail = new THREE.TubeGeometry(curve, 80, 0.035, 8, false); rail.scale(1, 0.7, 1);
    const N = 80, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const p = curve.getPointAt(i / N); pos.push(p.x, 0.34, p.z, p.x * 0.88, -0.05, p.z * 0.97); }
    for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx);
    rail.deleteAttribute('uv'); hull.computeVertexNormals();
    const g = new THREE.Group();
    g.add(new THREE.Mesh(rail, puntMat), new THREE.Mesh(hull, puntMat));
    const th = new THREE.BoxGeometry(1.1, 0.04, 0.22); th.translate(0, 0.25, -0.35); g.add(new THREE.Mesh(th, puntMat));
    g.traverse(o => (o.frustumCulled = false));
    return g;
  }

  // ---------- ponga and hanging ferns at the mouth (main.js buildPonga / buildDrapes), lit by the day ----------
  const silMat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  function buildPonga(sd0, height) {
    let sd = sd0; const rnd2 = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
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
    geo.setIndex(idx); geo.computeVertexNormals();
    return new THREE.Mesh(geo, silMat);
  }
  function buildDrapes() {
    const pos = [], col = [], idx = [], c0 = new THREE.Color(0x24331c);
    const quad = (a, b, c, d) => { const i0 = pos.length / 3; for (const v of [a, b, c, d]) { pos.push(v.x, v.y, v.z); col.push(c0.r, c0.g, c0.b); } idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); };
    const F0 = frame(0.0);
    for (let n = 0; n < 34; n++) {
      const side = rnd() < 0.5 ? 0 : 1, th = side ? Math.PI - 0.3 - Math.pow(rnd(), 1.6) * 0.75 : 0.3 + Math.pow(rnd(), 1.6) * 0.75;   // ferns hang from the sides of the lip, clear of the punt's line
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
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    return new THREE.Mesh(geo, silMat);
  }

  // ---------- colony light ----------
  // Deep in the cave the only light is the glow-worms themselves, hanging a few centimetres off the rock. Each rock vertex
  // sums the larvae within about 1.6 m (gaussian falloff, brightness-weighted), so rock shows only as a faint blue sheen
  // around the colonies and is black everywhere else, instead of being lit evenly from the tunnel's centreline.
  function* colonyLight(geo) {
    const CELL = 1.6, grid = new Map(), key = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
    // every third larva, weighted three times: the light is the same to the eye and the build three times quicker
    for (let i = 0; i < G.placed; i += 3) {
      const x = G.P[i * 3], y = G.P[i * 3 + 1], z = G.P[i * 3 + 2];
      const k = key(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL));
      let c = grid.get(k); if (!c) grid.set(k, (c = [])); c.push(i);
    }
    const pa = geo.attributes.position, lum = new Float32Array(pa.count);
    for (let v = 0; v < pa.count; v++) {
      if ((v & 511)===0 && due()) { yield; since=performance.now(); }
      const x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v);
      const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL);
      let L = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const cell = grid.get(key(cx + a, cy + b, cz + c)); if (!cell) continue;
        for (const i of cell) {
          const dx = G.P[i * 3] - x, dy = G.P[i * 3 + 1] - y, dz = G.P[i * 3 + 2] - z, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 2.56) L += 3 * G.A[i * 4] * Math.exp(-d2 * 2.2);
        }
      }
      lum[v] = 1 - Math.exp(-L * 0.11);
    }
    geo.setAttribute('aLum', new THREE.BufferAttribute(lum, 1));
  }

  // ---------- assemble ----------
  const group = new THREE.Group(); group.name = 'cave';
  const caveGeo = yield* buildCaveGeo(), stalGeo = yield* buildStalactites();
  yield* colonyLight(caveGeo); yield* colonyLight(stalGeo);
  const real = new THREE.Group(), mirror = new THREE.Group(); mirror.scale.y = -1; real.name = 'cave-real'; mirror.name = 'cave-mirror';
  const rockR = new THREE.Mesh(caveGeo, rockMat(false)), stalR = new THREE.Mesh(stalGeo, rockMat(false)); rockR.name = 'rock'; stalR.name = 'stalactites';
  real.add(rockR, stalR, hazeSprites(false), glowSprites(false), threads, beads);
  mirror.add(new THREE.Mesh(caveGeo, rockMat(true)), new THREE.Mesh(stalGeo, rockMat(true)), hazeSprites(true), glowSprites(true));
  for (const o of mirror.children) o.renderOrder = -1;
  group.add(real, mirror);
  // the mouth: clean rocky arch without hanging stick drapes
  const mouth = new THREE.Group(); mouth.name = 'cave-mouth';
  group.add(mouth);
  const punt = buildPunt();
  group.traverse(o => { o.frustumCulled = false; });

  // cave-space surface sampler for the cliff face around the mouth (inlet.js), and the ride frame
  return {
    group, mirror, real, mouth, punt, U, frame, surface, grotto, path, LEN,
    punt_u: { uPuntWorld, uOut, uSun, uSky, uSunCol },
    stats: { glow: G.placed, threads: G.TH.length / 6, beads: G.BP.length / 3 },
  };
}

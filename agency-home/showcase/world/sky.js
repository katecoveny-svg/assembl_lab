// Chapter 6: night over the harbour, Matariki rising, and the flight out into the cluster.
// Real code and data from the lab's Matariki sky: matariki-sky/astro.js (the horizon frame, through Astronomy Engine),
// matariki-sky/milkyway.js (Te Ikaroa), matariki-sky/data/stars.json (Gaia DR3 cluster members, HYG v4.4 sky to mag 6.5),
// and its star colour and star shading (sky.js tRGB, bvT, bprpT, starVS / starFS, mwVS / mwFS), re-expressed in TSL.
// Cultural hold (matariki-sky/SOURCE.md): the cluster is named as a whole; no name is tied to any star; nothing added.
// Stars are instanced sprites whose sizes are worked in device pixels; the page renders at devicePixelRatio up to 2.
const DEG = Math.PI / 180;
const PLACE = { name: 'Tāmaki Makaurau Auckland', lat: -36.8485, lon: 174.7633 };   // the lab's default place
const CLUSTER_RA = 56.75, CLUSTER_DEC = 24.1167, CLUSTER_PC = 136.2;
// the night runs from 03:30 to 06:15 NZST on the lab's default date (27 June 2027): Matariki clears the horizon in the
// east-north-east about 04:50 and stands near 11 degrees up by 06:15, with the Sun 15 degrees below the horizon
const T0 = Date.UTC(2027, 5, 26, 15, 30), T1 = Date.UTC(2027, 5, 26, 18, 15);
const K = 6.6;                 // world units per parsec for the cluster in 3D (it sits about 900 units out)
const R_SKY = 1500;            // background stars and Te Ikaroa are drawn on this sphere around the camera

// star colour (approximate), from matariki-sky/sky.js
const bvT = bv => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
function bprpT(c, teff) {
  if (c == null) return teff || 6500;
  if (c < 0.35) { if (teff) return teff; const p = [[-0.3, 20000], [-0.1, 13000], [0, 10000], [0.35, 7300]]; for (let i = 1; i < p.length; i++) if (c <= p[i][0]) { const [a, ta] = p[i - 1], [b, tb] = p[i]; return ta + (tb - ta) * (Math.max(c, a) - a) / (b - a); } }
  return 5040 / (0.4929 + 0.5092 * c - 0.0353 * c * c);
}
function tRGB(T) {
  const t = Math.min(40000, Math.max(1500, T)) / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = [r, g, b].map(v => Math.min(255, Math.max(0, v)) / 255);
  const m = Math.max(...c), mean = (c[0] + c[1] + c[2]) / 3;
  return c.map(v => Math.min(1, Math.max(0.10, (mean + (v - mean) * 1.72) / m)));
}
const eqVec = (ra, dec) => [Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG)];

function loadScript(src) {
  return new Promise((res, rej) => { if (window.Astronomy) return res(); const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => res(); s.onerror = rej; document.head.appendChild(s); });
}

export async function buildSky({ THREE, low, rig, grain }) {
  const {
    Fn, uniform, instancedBufferAttribute, float, vec2, vec3, uv, mix, max, min, clamp, smoothstep, exp, pow, log, length, normalize, dot, abs, sin, cos, fract, step, cameraPosition, time, mx_noise_float
  } = THREE.TSL;
  await loadScript('/assets/vendor/astronomy-engine/astronomy.browser.min.js');
  const A = window.Astronomy;
  const [{ horizonBasis, altAz }, { milkyWay }, D] = await Promise.all([
    import('/matariki-sky/astro.js'), import('/matariki-sky/milkyway.js'), fetch('/matariki-sky/data/stars.json').then((r) => r.json())]);

  // ---- the world's compass: turned so Matariki at 06:15 stands over the harbour as seen from the deck
  const VIEW_DIR = new THREE.Vector3(-0.72, 0, -0.69).normalize();
  const bEnd = horizonBasis(A, new Date(T1), PLACE.lat, PLACE.lon), mEnd = altAz(bEnd, eqVec(CLUSTER_RA, CLUSTER_DEC));
  const phi = Math.atan2(VIEW_DIR.z, VIEW_DIR.x) - mEnd.az * DEG;
  const nW = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi)), eW = new THREE.Vector3(-Math.sin(phi), 0, Math.cos(phi)), uW = new THREE.Vector3(0, 1, 0);
  // equatorial (J2000) to world rotation at time t: world = eW (v.east) + uW (v.zen) + nW (v.north)
  const rot = new THREE.Matrix3(), rotAt = (ms) => {
    const b = horizonBasis(A, new Date(ms), PLACE.lat, PLACE.lon);
    // columns are the images of the equatorial x, y, z axes
    const col = (i) => new THREE.Vector3().addScaledVector(eW, b.east[i]).addScaledVector(uW, b.zen[i]).addScaledVector(nW, b.north[i]);
    const cx = col(0), cy = col(1), cz = col(2);
    rot.set(cx.x, cy.x, cz.x, cx.y, cy.y, cz.y, cx.z, cy.z, cz.z);
    return rot;
  };

  const U = {
    rot: uniform(new THREE.Matrix3()), O: uniform(new THREE.Vector3()), k: uniform(K), sky: uniform(1), limit: uniform(7.2), gain: uniform(1),
    vis: uniform(0), dpr: uniform(1), close: uniform(0), capNear: uniform(46), ground: uniform(1), calm: uniform(1), twinkle: uniform(1), mwAlpha: uniform(low ? 0.56 : 0.44), fovK: uniform(1), Rs: uniform(R_SKY),
    fwVis: uniform(0),
    // still harbour water under the deck (house world: the ocean plane at y -5.05) and how strongly it mirrors the sky
    waterY: uniform(-4.85), mirror: uniform(0), neb: uniform(0),
  };

  // shared star shading (matariki-sky/sky.js starVS / starFS)
  function starMaterial({ pos, absMag, color, seed, isBg, mirror = false }) {
    const m = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    m.alphaToCoverage = false;
    const ip = instancedBufferAttribute(pos), im = instancedBufferAttribute(absMag), ic = instancedBufferAttribute(color), is = instancedBufferAttribute(seed);
    // background: a direction drawn on a sphere around the camera; cluster: a place in parsecs, scaled into the world
    const world = isBg ? cameraPosition.add(U.rot.mul(ip).mul(U.Rs)) : U.O.add(U.rot.mul(ip).mul(U.k));
    const dir = isBg ? U.rot.mul(ip) : normalize(world.sub(cameraPosition));
    let mirK = float(1.0);
    if (mirror) {
      // the reflection: the ray to the star turned down at the water, met where it leaves the surface; a slow swell makes
      // each reflected star tremble and stretch a little, more the nearer the horizon
      const dy = max(dir.y, 0.0025);
      const t = min(cameraPosition.y.sub(U.waterY).div(dy), 1400.0);
      const sw = sin(time.mul(0.9).add(is.mul(60.0))).mul(0.0018).add(sin(time.mul(1.7).add(is.mul(23.0))).mul(0.0009));
      const dm = normalize(vec3(dir.x.add(sw), dir.y.negate(), dir.z.add(sw.mul(0.6))));
      m.positionNode = cameraPosition.add(dm.mul(t));
      // fresnel-weighted (about 4 % straight down, more at grazing angles) and faded where the swell breaks it up
      mirK = mix(float(0.22), float(0.55), smoothstep(0.35, 0.03, dir.y)).mul(smoothstep(0.004, 0.03, dir.y)).mul(U.mirror);
    } else m.positionNode = world;
    const dpc = isBg ? float(1) : max(length(world.sub(cameraPosition)).div(U.k), 0.02);
    let mag = isBg ? im : im.add(log(dpc.div(10.0)).mul(5.0 / Math.LN10));
    const s = dir.y, altD = clamp(s, -1.0, 1.0).asin().mul(180 / Math.PI);
    const am = min(float(1.0).div(max(s, 0.0).add(pow(max(altD, 0.0).add(6.07995), -1.6364).mul(0.50572))), 38.0);
    const skyK = U.sky.mul(U.ground);
    const x = clamp(am.sub(1.0).div(9.0), 0.0, 1.0).mul(skyK);
    mag = mag.add(skyK.mul(0.2).mul(am.sub(1.0)));
    if (isBg) mag = mag.add(float(4.6).mul(float(1.0).sub(U.sky)));
    const rel = U.limit.sub(mag);
    const amp = skyK.mul(U.twinkle).mul(x.mul(0.55).add(0.07));
    const tw = sin(time.mul(is.mul(6.0).add(4.0)).add(is.mul(40.0))).mul(0.6).add(sin(time.mul(is.mul(5.0).add(9.7)).add(is.mul(91.0))).mul(0.4)).mul(amp).add(1.0);
    const horizon = smoothstep(-0.012, 0.02, s).mul(U.ground).add(float(1.0).sub(U.ground));   // once the ground is gone, the whole sphere
    const vAlpha = clamp(rel.div(1.35).add(0.48), 0.0, 1.0).mul(tw).mul(isBg ? U.gain : U.gain.mul(U.calm)).mul(horizon).mul(U.vis).mul(mirK);
    const bg = isBg ? 1.0 : 0.0;
    const rs = max(rel, 0.0).mul(mix(float(mix(0.68, 0.22, bg)), float(0.96), U.sky));
    const vRel = min(rel, rs);
    const rCluster = rs.mul(2.35).add(2.0).add(rs.mul(rs).mul(0.22)), rBg = rs.mul(1.35).add(1.15).add(rs.mul(rs).mul(0.08));
    const kb = float(bg).mul(float(1.0).sub(U.sky));
    const r = min(mix(rCluster, rBg, kb), mix(mix(float(9.0), U.capNear, U.close), float(5.5), kb));
    const vR = r.mul(U.dpr);                                    // radius in device pixels
    m.sizeNode = step(-0.6, rel).mul(r).mul(2.0);              // diameter in CSS px (the renderer multiplies by DPR)
    let c = ic.mul(vec3(1.0, float(1.0).sub(x.mul(x).mul(0.10)), float(1.0).sub(x.mul(x).mul(0.26))));
    m.colorNode = Fn(() => {
      const p = uv().mul(2.0).sub(1.0), rr = length(p);
      const px = rr.mul(vR), b = max(vRel, 0.0);
      // Hold the central image around a pixel on high-density screens.
      // Only the very brightest cluster members have broad cores.
      const sig = b.mul(isBg ? .068 : .087).add(.43).add(b.mul(b).mul(.0038))
        .mul(pow(max(U.dpr,1.0),.55));
      const core = exp(px.mul(px).negate().div(sig.mul(sig).mul(2.0))).mul(1.42);
      const glow = smoothstep(1.6, 5.4, vRel);
      const halo = glow.mul(0.21).mul(exp(px.negate().div(vR.mul(0.16)))).add(glow.mul(0.039).mul(exp(px.negate().div(vR.mul(0.4)))));
      const sp = smoothstep(5.4, 8.6, vRel).mul(.16).mul(exp(abs(p.y).negate().mul(vR).div(0.72)).mul(exp(abs(p.x).mul(-2.1))).add(exp(abs(p.x).negate().mul(vR).div(0.72)).mul(exp(abs(p.y).mul(-2.1)))));
      const a = core.add(halo).add(sp).mul(vAlpha).mul(smoothstep(1.0, 0.7, rr));
      return mix(c, vec3(1.0), clamp(core.mul(0.48), 0.0, 0.85)).mul(a);
    })();
    return m;
  }
  const makeSprites = (n, mat) => { const s = new THREE.Sprite(mat); s.count = n; s.frustumCulled = false; s.renderOrder = 5; return s; };

  // ---- cluster members, in parsecs (Gaia DR3), and the sky to magnitude 6.5 (HYG v4.4), without the cluster
  const cen = new THREE.Vector3(...eqVec(CLUSTER_RA, CLUSTER_DEC));
  const M = D.members, nM = M.length;
  const mPos = new Float32Array(nM * 3), mMag = new Float32Array(nM), mCol = new Float32Array(nM * 3), mSeed = new Float32Array(nM);
  M.forEach((m, i) => { const v = eqVec(m.ra, m.dec); mPos.set([v[0] * m.d, v[1] * m.d, v[2] * m.d], i * 3); mMag[i] = m.g - 5 * Math.log10(m.d / 10); mCol.set(tRGB(bprpT(m.bpRp, m.teff)), i * 3); mSeed[i] = (i * 0.618034) % 1; });
  const S = D.sky, bg = [];
  for (let i = 0; i < S.ra.length; i++) { const v = eqVec(S.ra[i], S.dec[i]); if (v[0] * cen.x + v[1] * cen.y + v[2] * cen.z > Math.cos(1.6 * DEG)) continue; bg.push(i); }
  const nB = bg.length, bPos = new Float32Array(nB * 3), bMag = new Float32Array(nB), bCol = new Float32Array(nB * 3), bSeed = new Float32Array(nB);
  bg.forEach((i, j) => { bPos.set(eqVec(S.ra[i], S.dec[i]), j * 3); bMag[j] = S.mag[i]; bCol.set(tRGB(S.ci[i] == null ? 6500 : bvT(S.ci[i])), j * 3); bSeed[j] = (j * 0.7548777) % 1; });
  const IB = (a, n) => new THREE.InstancedBufferAttribute(a, n);
  const members = makeSprites(nM, starMaterial({ pos: IB(mPos, 3), absMag: IB(mMag, 1), color: IB(mCol, 3), seed: IB(mSeed, 1), isBg: false }));
  const background = makeSprites(nB, starMaterial({ pos: IB(bPos, 3), absMag: IB(bMag, 1), color: IB(bCol, 3), seed: IB(bSeed, 1), isBg: true }));
  // their reflections in the still harbour (drawn on the water plane, so the headlands and the deck hide them as they should)
  const membersR = makeSprites(nM, starMaterial({ pos: IB(mPos, 3), absMag: IB(mMag, 1), color: IB(mCol, 3), seed: IB(mSeed, 1), isBg: false, mirror: true }));
  const backgroundR = makeSprites(nB, starMaterial({ pos: IB(bPos, 3), absMag: IB(bMag, 1), color: IB(bCol, 3), seed: IB(bSeed, 1), isBg: true, mirror: true }));
  membersR.renderOrder = backgroundR.renderOrder = 3;

  // ---- the blue reflection nebulosity around the cluster's bright stars (matariki-sky/sky.js nebVS / nebFS, in TSL):
  // soft streaked wisps, drawn, not measured; one billboard per bright star plus a wide faint veil, sized in parsecs
  const NEB = [['Merope', 1.9, 1.0], ['Maia', 1.5, 0.8], ['Alcyone', 1.7, 0.75], ['Electra', 1.4, 0.65], ['Taygeta', 1.1, 0.5], ['Atlas', 1.0, 0.4], ['Celaeno', 0.8, 0.35], [null, 4.2, 0.3]];
  const f01 = (v) => v.mul(0.5).add(0.5);
  const noise1 = grain?.scalar || mx_noise_float;
  const nfbm = (p) => f01(noise1(vec3(p, 0.0))).mul(0.5).add(f01(noise1(vec3(p.mul(2.03), 1.7))).mul(0.25)).add(f01(noise1(vec3(p.mul(4.1), 3.1))).mul(0.125)).add(f01(noise1(vec3(p.mul(8.3), 5.3))).mul(0.0625));
  const nebulae = NEB.map(([name, rad, str], b) => {
    const mi = name ? M.findIndex((x) => x.iau === name) : -1;
    const at = new THREE.Vector3(...(mi >= 0 ? [mPos[mi * 3], mPos[mi * 3 + 1], mPos[mi * 3 + 2]] : [cen.x * CLUSTER_PC, cen.y * CLUSTER_PC, cen.z * CLUSTER_PC]));
    const seedN = (b * 0.137 + 0.21) % 1;
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false });
    const shape=uniform(new THREE.Vector4(Math.cos(seedN*6.283), Math.sin(seedN*6.283), seedN, str));
    m.colorNode = Fn(() => {
      const pp = uv().mul(2.0).sub(1.0), r = length(pp);
      const q = vec2(pp.x.mul(shape.x).sub(pp.y.mul(shape.y)), pp.x.mul(shape.y).add(pp.y.mul(shape.x)));
      const wq = q.add(vec2(nfbm(q.mul(2.4).add(4.0)), nfbm(q.mul(2.4).add(11.0))).mul(0.22));
      const w = nfbm(wq.mul(vec2(2.2, 11.0)).add(shape.z.mul(31.0))), w2 = nfbm(wq.mul(vec2(5.0, 23.0)).add(shape.z.mul(57.0)));
      const fall = pow(max(float(1.0).sub(r), 0.0), 2.5);
      const v = fall.mul(smoothstep(0.30, 0.80, w).mul(0.60).add(smoothstep(0.38, 0.80, w2).mul(0.32)).add(0.16)).mul(shape.w.mul(0.63)).mul(U.neb);
      return vec3(0.26, 0.56, 1.0).mul(v).add(vec3(0.54, 0.82, 1.0).mul(v.mul(v)).mul(0.5));
    })();
    const sp = new THREE.Sprite(m); sp.frustumCulled = false; sp.renderOrder = 4; sp.userData = { at, rad };
    return sp;
  });

  // ---- Te Ikaroa (matariki-sky/milkyway.js), soft points on the same sphere (sky.js mwVS / mwFS)
  const nMW = low ? 40000 : 90000, gen = milkyWay(nMW);
  while (!gen.next(40)) await new Promise((r) => setTimeout(r, 0));
  const mwMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  mwMat.alphaToCoverage = false;
  {
    const ip = instancedBufferAttribute(IB(gen.pos, 3)), ic = instancedBufferAttribute(IB(gen.col, 3)), ia = instancedBufferAttribute(IB(gen.aux, 2));
    const dir = U.rot.mul(ip);
    mwMat.positionNode = cameraPosition.add(dir.mul(U.Rs.mul(0.995)));
    const s = dir.y, altD = clamp(s, -1.0, 1.0).asin().mul(180 / Math.PI);
    const am = min(float(1.0).div(max(s, 0.0).add(pow(max(altD, 0.0).add(6.07995), -1.6364).mul(0.50572))), 38.0);
    const wash = clamp(U.limit.sub(2.4).div(3.2), 0.0, 1.0);
    const ext = mix(float(1.0), exp(am.sub(1.0).mul(-0.14)), U.sky.mul(U.ground));
    const spaceDim = mix(float(0.24), float(1.0), U.sky);
    const big = step(fract(ia.y.mul(91.3)), 0.125);
    const horizon = smoothstep(-0.01, 0.03, s).mul(U.ground).add(float(1.0).sub(U.ground));
    const vAlpha = U.mwAlpha.mul(spaceDim).mul(ia.x.mul(0.62).add(0.38)).mul(wash).mul(ext).mul(U.gain).mul(mix(float(1.0), float(0.09), big))
      .mul(mix(float(0.4), float(1.0), smoothstep(0.66, 0.9, ic.z))).mul(horizon).mul(U.vis);
    mwMat.sizeNode = mix(ia.x.mul(1.5).add(1.2).add(fract(ia.y.mul(37.0)).mul(0.8)), ia.x.mul(6.0).add(7.0), big).mul(U.fovK);
    mwMat.colorNode = Fn(() => { const p = uv().mul(2.0).sub(1.0), r2 = dot(p, p); return ic.mul(exp(r2.mul(-2.4))).mul(vAlpha).mul(smoothstep(1.0, 0.8, r2)); })();
  }
  const mw = makeSprites(nMW, mwMat); mw.renderOrder = 4;

  // ---- Harbour fireworks: crisp 3D aerial spark streaks + pinpoint tips (ZERO blurry blobs)
  const fwRight = new THREE.Vector3().crossVectors(VIEW_DIR, uW).normalize();
  const SHELLS = [
    { dist: 92, side: -22, alt: 24, period: 4.5, phase: 0.08, rad: 13.5, col: [1.0, 0.82, 0.34] },   // champagne gold
    { dist: 106, side: 14, alt: 30, period: 5.0, phase: 0.42, rad: 14.8, col: [0.30, 0.92, 1.0] },   // harbour cyan
    { dist: 86, side: 28, alt: 22, period: 4.2, phase: 0.72, rad: 12.2, col: [1.0, 0.36, 0.28] },    // pōhutukawa crimson
    { dist: 112, side: -6, alt: 34, period: 5.3, phase: 0.26, rad: 15.0, col: [1.0, 0.96, 0.86] },   // warm silver willow
    { dist: 96, side: -34, alt: 26, period: 4.7, phase: 0.60, rad: 13.0, col: [0.38, 1.0, 0.66] },   // emerald spark
    { dist: 90, side: 4, alt: 23, period: 4.4, phase: 0.86, rad: 12.6, col: [1.0, 0.68, 0.20] },     // marigold gold
  ];
  const perShell = low ? 72 : 128, nFW = SHELLS.length * perShell;
  const fwOrig = new Float32Array(nFW * 3), fwVel = new Float32Array(nFW * 3), fwCol = new Float32Array(nFW * 3), fwMeta = new Float32Array(nFW * 3);
  let fwSeed = 1337;
  const fwRand = () => { fwSeed = (fwSeed * 16807) % 2147483647; return (fwSeed - 1) / 2147483646; };
  SHELLS.forEach((sh, si) => {
    const ox = VIEW_DIR.x * sh.dist + fwRight.x * sh.side;
    const oy = sh.alt;
    const oz = VIEW_DIR.z * sh.dist + fwRight.z * sh.side;
    for (let k = 0; k < perShell; k++) {
      const i = si * perShell + k;
      const y0 = 1 - ((k + 0.5) / perShell) * 2;
      const r0 = Math.sqrt(Math.max(0, 1 - y0 * y0));
      const a0 = k * 2.39996 + (fwRand() - 0.5) * 0.22;
      const spd = sh.rad * (0.48 + 0.56 * Math.pow(fwRand(), 0.4));
      fwOrig.set([ox, oy, oz], i * 3);
      fwVel.set([Math.cos(a0) * r0 * spd, y0 * spd, Math.sin(a0) * r0 * spd], i * 3);
      const warmTip = 0.90 + fwRand() * 0.20;
      fwCol.set([Math.min(1, sh.col[0] * warmTip), Math.min(1, sh.col[1] * warmTip), Math.min(1, sh.col[2] * warmTip)], i * 3);
      fwMeta.set([sh.period, sh.phase, fwRand()], i * 3);
    }
  });
  // 1) Crisp glowing 3D willow spark trails (LineSegments updated cleanly per frame: 1 draw call, razor-sharp!)
  const trailPos = new Float32Array(nFW * 6), trailCol = new Float32Array(nFW * 6);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  const trailMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const fireworksTrails = new THREE.LineSegments(trailGeo, trailMat);
  fireworksTrails.frustumCulled = false; fireworksTrails.renderOrder = 6;
  const updateFireworksTrails = (tSec, vis) => {
    fireworksTrails.visible = vis > 0.005;
    if (!fireworksTrails.visible) return;
    const ox0 = O.x, oy0 = O.y, oz0 = O.z;
    for (let i = 0; i < nFW; i++) {
      const i3 = i * 3, i6 = i * 6;
      const period = fwMeta[i3], phase = fwMeta[i3 + 1], seed = fwMeta[i3 + 2];
      let cyc = (tSec / period + phase) % 1; if (cyc < 0) cyc += 1;
      if (cyc < 0.14) {
        if (seed < 0.90) { trailPos[i6] = trailPos[i6 + 3] = 0; trailPos[i6 + 1] = trailPos[i6 + 4] = -999; trailPos[i6 + 2] = trailPos[i6 + 5] = 0; continue; }
        const lt = cyc / 0.14, lt0 = Math.max(0, lt - 0.08);
        const bx = ox0 + fwOrig[i3], by = oy0 + fwOrig[i3 + 1], bz = oz0 + fwOrig[i3 + 2];
        trailPos[i6] = bx; trailPos[i6 + 1] = by + (lt0 - 1) * 26; trailPos[i6 + 2] = bz;
        trailPos[i6 + 3] = bx; trailPos[i6 + 4] = by + (lt - 1) * 26; trailPos[i6 + 5] = bz;
        const a = Math.min(1, lt * 3) * vis * 0.75;
        trailCol[i6] = 0.3 * a; trailCol[i6 + 1] = 0.2 * a; trailCol[i6 + 2] = 0.08 * a;
        trailCol[i6 + 3] = 1.0 * a; trailCol[i6 + 4] = 0.85 * a; trailCol[i6 + 5] = 0.55 * a;
      } else {
        const bt = (cyc - 0.14) / 0.86;
        const bt0 = Math.max(0, bt - 0.075);
        const d1 = 1 - Math.exp(-3.4 * bt), d0 = 1 - Math.exp(-3.4 * bt0);
        const bx = ox0 + fwOrig[i3], by = oy0 + fwOrig[i3 + 1], bz = oz0 + fwOrig[i3 + 2];
        const vx = fwVel[i3], vy = fwVel[i3 + 1], vz = fwVel[i3 + 2];
        trailPos[i6] = bx + vx * d0; trailPos[i6 + 1] = by + vy * d0 - 9.5 * bt0 * bt0; trailPos[i6 + 2] = bz + vz * d0;
        trailPos[i6 + 3] = bx + vx * d1; trailPos[i6 + 4] = by + vy * d1 - 9.5 * bt * bt; trailPos[i6 + 5] = bz + vz * d1;
        const fade = bt < 0.28 ? 1 : Math.max(0, 1 - (bt - 0.28) / 0.68);
        const twinkle = 0.65 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(tSec * 28 + seed * 137), 3);
        const a = fade * twinkle * vis;
        const cr = fwCol[i3], cg = fwCol[i3 + 1], cb = fwCol[i3 + 2];
        trailCol[i6] = cr * a * 0.10; trailCol[i6 + 1] = cg * a * 0.10; trailCol[i6 + 2] = cb * a * 0.10;
        trailCol[i6 + 3] = Math.min(1, cr * 1.15) * a; trailCol[i6 + 4] = Math.min(1, cg * 1.15) * a; trailCol[i6 + 5] = Math.min(1, cb * 1.15) * a;
      }
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.color.needsUpdate = true;
  };
  // 2) Razor-sharp pinpoint spark tips at the head of each streak (tiny 1.8..3.4px points, NO fuzzy blobs)
  const fwMat = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  fwMat.alphaToCoverage = false;
  {
    const iO = instancedBufferAttribute(IB(fwOrig, 3));
    const iV = instancedBufferAttribute(IB(fwVel, 3));
    const iC = instancedBufferAttribute(IB(fwCol, 3));
    const iM = instancedBufferAttribute(IB(fwMeta, 3));
    const cyc = fract(time.div(iM.x).add(iM.y));
    const launchT = clamp(cyc.div(0.14), 0.0, 1.0);
    const burstT = clamp(cyc.sub(0.14).div(0.86), 0.0, 1.0);
    const isBurst = step(0.14, cyc);
    const drag = float(1.0).sub(exp(burstT.mul(-3.4)));
    const launchPos = U.O.add(iO).add(vec3(0.0, float(-1.0).add(launchT).mul(26.0), 0.0));
    const burstPos = U.O.add(iO).add(iV.mul(drag)).add(vec3(0.0, burstT.mul(burstT).mul(-9.5), 0.0));
    fwMat.positionNode = mix(launchPos, burstPos, isBurst);
    const flash = exp(burstT.mul(-14.0)).mul(0.95);
    const fade = float(1.0).sub(smoothstep(0.28, 0.94, burstT));
    const glint = pow(sin(time.mul(32.0).add(iM.z.mul(137.0))).mul(0.5).add(0.5), float(6.0));
    const launchA = smoothstep(0.0, 0.25, launchT).mul(step(0.90, iM.z)).mul(0.85);
    const burstA = fade.mul(float(0.55).add(glint.mul(0.95))).add(flash);
    const fwAlpha = mix(launchA, burstA, isBurst).mul(U.fwVis);
    const sz = mix(float(2.2), float(2.0).add(flash.mul(2.4)).add(glint.mul(1.6)).mul(float(0.55).add(fade.mul(0.55))), isBurst);
    fwMat.sizeNode = sz.mul(step(0.01, fwAlpha));
    fwMat.colorNode = Fn(() => {
      const p = uv().mul(2.0).sub(1.0), r2 = dot(p, p);
      const core = exp(r2.mul(-18.0)).mul(2.4);
      const col = mix(iC, vec3(1.0, 0.99, 0.95), clamp(core.mul(0.55), 0.0, 0.92));
      return col.mul(core).mul(fwAlpha).mul(smoothstep(1.0, 0.5, r2));
    })();
  }
  const fireworks = makeSprites(nFW, fwMat); fireworks.renderOrder = 7;

  const group = new THREE.Group(); group.name = 'sky';
  group.add(mw, background, members, backgroundR, membersR, ...nebulae, fireworksTrails, fireworks);
  group.visible = false;

  // ---- the night, the rise, the flight (p from journey.js: night 0.86, risen 0.905, flight to 0.968, then the turn)
  const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a))), sm = (t) => t * t * (3 - 2 * t);
  const C = new THREE.Vector3(), O = new THREE.Vector3(), tmp = new THREE.Vector3();
  let haveO = false;
  const NIGHT = [0.858, 0.905], FLY = [0.905, 0.968];
  const timeAt = (p) => T0 + (T1 - T0) * sm(ramp(p, NIGHT[0], NIGHT[1]));
  const clusterWorld = (out) => out.copy(cen).multiplyScalar(CLUSTER_PC).applyMatrix3(rot).multiplyScalar(K).add(O);

  return {
    group, stats: { members: nM, background: nB, milkyWay: nMW, fireworks: nFW, rise: mEnd },
    lookAtCluster(from, out, dist = 20, p = FLY[0]) {
      rotAt(timeAt(p)); O.copy(from); haveO = true;
      clusterWorld(C); return out.copy(C).sub(from).normalize().multiplyScalar(dist).add(from);
    },
    // camera during the flight: out along the line of sight from the deck, then a slow turn among the stars
    flyPose(p, pose) {
      if (!haveO || p <= FLY[0]) return false;
      const q = sm(ramp(p, FLY[0], FLY[1])), turn = sm(ramp(p, FLY[1], 1.0));
      clusterWorld(C);
      const dist = C.distanceTo(O), end = 10.5 * K;                     // stop about 10 pc from the centre, as the lab does
      tmp.subVectors(C, O).normalize();
      const f = 1 - Math.pow(1 - q, 2.6);
      pose.pos.copy(O).addScaledVector(tmp, (dist - end) * f);
      // a gentle turn about the cluster's centre once there (56 degrees in the lab, a little less here)
      if (turn > 0) { const a = turn * 44 * DEG, rel = pose.pos.clone().sub(C); rel.applyAxisAngle(uW, a); pose.pos.copy(C).add(rel); }
      // The camera travels hundreds of metres. A ground target 20 metres
      // ahead would pass behind it and pitch the lens back at the terrain.
      pose.look.copy(C);
      pose.fov = pose.fov + (52 - pose.fov) * q;
      return true;
    },
    update(p, camera, rigRef, { dpr, flying }) {
      const vis = rigRef.u.stars.value;
      group.visible = vis > 0.003 || p > 0.8;
      if (!group.visible) return;
      rotAt(timeAt(p));
      U.rot.value.copy(rot);
      if (p <= FLY[0] || !haveO) { O.copy(camera.position); haveO = p >= FLY[0] - 0.02; }
      U.O.value.copy(O);
      const q = ramp(p, FLY[0], FLY[1]);
      U.sky.value = 1 - sm(ramp(q, 0.05, 0.7));
      U.limit.value = mix1(6.55, 10.9, sm(ramp(q, 0.1, 0.9))) - 2.2 * (1 - vis);
      U.gain.value = mix1(.9,1.05,sm(q));
      U.mwAlpha.value = low ? 0.68 : 0.62;
      U.vis.value = Math.max(vis, sm(ramp(p, 0.855, 0.878)));
      const fwFadeIn = sm(ramp(p, 0.815, 0.838));
      const fwFadeOut = 1 - sm(ramp(p, 0.858, 0.872));
      U.fwVis.value = flying ? 0 : fwFadeIn * fwFadeOut;
      fireworks.visible = U.fwVis.value > 0.005;
      updateFireworksTrails(performance.now() * 0.001, U.fwVis.value);
      U.ground.value = 1 - sm(ramp(p,.896,.922));
      U.calm.value = 1 - 0.45 * sm(ramp(p, 0.95, 0.975));
      U.dpr.value = dpr; U.capNear.value = Math.min(14, 8 + 6 * Math.min(1, innerWidth / 1100));   // crisp points close in, not soft discs (12 Dec)
      clusterWorld(C); const dC = camera.position.distanceTo(C) / K; U.close.value = Math.min(1, Math.max(0, (60 - dC) / 45)) ** 1.5;
      // nebulosity: a faint blue breath round the cluster from the deck once the lens has settled on it, full among the stars
      const ppd = innerHeight / camera.fov, smo = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
      U.neb.value = Math.max(.51 * smo(12, 28, ppd) * smo(.866, .903, p) * (1-sm(ramp(q,.35,.85))), smo(70,18,dC)) * U.vis.value;
      for (const sp of nebulae) { sp.visible = U.neb.value > 0.003; if (!sp.visible) continue; sp.position.copy(sp.userData.at).applyMatrix3(rot).multiplyScalar(K).add(O); sp.scale.setScalar(sp.userData.rad * 2 * K); }
      U.mirror.value = U.vis.value * .3 * (1 - sm(ramp(p,.861,.881)));
      membersR.visible = backgroundR.visible = U.mirror.value > 0.003;
      const pxPerDeg = innerHeight / camera.fov;
      U.fovK.value = Math.min(2.2, Math.max(1, Math.sqrt(pxPerDeg / 15)));
    },
  };
  function mix1(a, b, t) { return a + (b - a) * t; }
}

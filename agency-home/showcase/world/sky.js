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

export async function buildSky({ THREE, low, rig }) {
  const {
    Fn, uniform, instancedBufferAttribute, float, vec3, uv, mix, max, min, clamp, smoothstep, exp, pow, log, length, normalize, dot, abs, sin, fract, step, cameraPosition, time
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
  };

  // shared star shading (matariki-sky/sky.js starVS / starFS)
  function starMaterial({ pos, absMag, color, seed, isBg }) {
    const m = new THREE.PointsNodeMaterial({ sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    m.alphaToCoverage = false;
    const ip = instancedBufferAttribute(pos), im = instancedBufferAttribute(absMag), ic = instancedBufferAttribute(color), is = instancedBufferAttribute(seed);
    // background: a direction drawn on a sphere around the camera; cluster: a place in parsecs, scaled into the world
    const world = isBg ? cameraPosition.add(U.rot.mul(ip).mul(U.Rs)) : U.O.add(U.rot.mul(ip).mul(U.k));
    m.positionNode = world;
    const dir = isBg ? U.rot.mul(ip) : normalize(world.sub(cameraPosition));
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
    const vAlpha = clamp(rel.div(1.35).add(0.48), 0.0, 1.0).mul(tw).mul(isBg ? U.gain : U.gain.mul(U.calm)).mul(horizon).mul(U.vis);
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
      const sig = b.mul(0.19).add(0.68).add(b.mul(b).mul(0.02));
      const core = exp(px.mul(px).negate().div(sig.mul(sig).mul(2.0))).mul(1.65);
      const glow = smoothstep(0.9, 3.8, vRel);
      const halo = glow.mul(0.62).mul(exp(px.negate().div(vR.mul(0.19)))).add(glow.mul(0.22).mul(exp(px.negate().div(vR.mul(0.48)))));
      const sp = smoothstep(2.2, 5.5, vRel).mul(1.05).mul(exp(abs(p.y).negate().mul(vR).div(0.72)).mul(exp(abs(p.x).mul(-2.1))).add(exp(abs(p.x).negate().mul(vR).div(0.72)).mul(exp(abs(p.y).mul(-2.1)))));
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
    const vAlpha = U.mwAlpha.mul(spaceDim).mul(ia.x.mul(0.62).add(0.38)).mul(wash).mul(ext).mul(U.gain).mul(mix(float(1.0), float(0.2), big))
      .mul(mix(float(0.4), float(1.0), smoothstep(0.66, 0.9, ic.z))).mul(horizon).mul(U.vis);
    mwMat.sizeNode = mix(ia.x.mul(1.5).add(1.2).add(fract(ia.y.mul(37.0)).mul(0.8)), ia.x.mul(11.0).add(12.0), big).mul(U.fovK);
    mwMat.colorNode = Fn(() => { const p = uv().mul(2.0).sub(1.0), r2 = dot(p, p); return ic.mul(exp(r2.mul(-2.4))).mul(vAlpha).mul(smoothstep(1.0, 0.8, r2)); })();
  }
  const mw = makeSprites(nMW, mwMat); mw.renderOrder = 4;

  const group = new THREE.Group(); group.name = 'sky';
  group.add(mw, background, members);
  group.visible = false;

  // ---- the night, the rise, the flight (p from journey.js: night 0.86, risen 0.905, flight to 0.968, then the turn)
  const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a))), sm = (t) => t * t * (3 - 2 * t);
  const C = new THREE.Vector3(), O = new THREE.Vector3(), tmp = new THREE.Vector3(), lookA = new THREE.Vector3();
  let haveO = false;
  const NIGHT = [0.862, 0.905], FLY = [0.905, 0.968];
  const timeAt = (p) => T0 + (T1 - T0) * sm(ramp(p, NIGHT[0], NIGHT[1]));
  const clusterWorld = (out) => out.copy(cen).multiplyScalar(CLUSTER_PC).applyMatrix3(rot).multiplyScalar(K).add(O);

  return {
    group, stats: { members: nM, background: nB, milkyWay: nMW, rise: mEnd },
    lookAtCluster(from, out, dist = 20) { clusterWorld(C); return out.copy(C).sub(from).normalize().multiplyScalar(dist).add(from); },
    // camera during the flight: out along the line of sight from the deck, then a slow turn among the stars
    flyPose(p, pose) {
      if (!haveO || p <= FLY[0]) return false;
      const q = sm(ramp(p, FLY[0], FLY[1])), turn = sm(ramp(p, FLY[1], 1.0));
      clusterWorld(C);
      const dist = C.distanceTo(O), end = 10.5 * K;                     // stop about 10 pc from the centre, as the lab does
      lookA.copy(pose.look);                                             // where the deck view was looking
      tmp.subVectors(C, O).normalize();
      const f = 1 - Math.pow(1 - q, 2.6);
      pose.pos.copy(O).addScaledVector(tmp, (dist - end) * f);
      // a gentle turn about the cluster's centre once there (56 degrees in the lab, a little less here)
      if (turn > 0) { const a = turn * 44 * DEG, rel = pose.pos.clone().sub(C); rel.applyAxisAngle(uW, a); pose.pos.copy(C).add(rel); }
      pose.look.copy(lookA).lerp(C, sm(Math.min(1, q * 2.2)));
      pose.fov = pose.fov + (52 - pose.fov) * q;
      return q > 0.02;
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
      U.limit.value = mix1(7.2, 11.2, sm(ramp(q, 0.1, 0.9))) - 2.4 * (1 - vis);
      U.vis.value = Math.max(vis, sm(ramp(p, 0.86, 0.9)));
      U.ground.value = flying ? 0 : 1;
      U.calm.value = 1 - 0.45 * sm(ramp(p, 0.95, 0.975));
      U.dpr.value = dpr; U.capNear.value = Math.min(46, 10 + 36 * Math.min(1, innerWidth / 1100));
      clusterWorld(C); const dC = camera.position.distanceTo(C) / K; U.close.value = Math.min(1, Math.max(0, (60 - dC) / 45)) ** 1.5;
      const pxPerDeg = innerHeight / camera.fov;
      U.fovK.value = Math.min(2.2, Math.max(1, Math.sqrt(pxPerDeg / 15)));
    },
  };
  function mix1(a, b, t) { return a + (b - a) * t; }
}

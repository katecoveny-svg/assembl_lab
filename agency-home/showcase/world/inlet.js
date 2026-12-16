// The inlet between the cave and the garden: the cliff the cave opens out of, the hill over it, the banks, the water
// (black mirror inside the cave, dawn-lit outside), dawn mist and the jetty at the garden bank.
// Written for the showcase. The water shading follows the house scene's garden water (hero/scene.js rideWater) and
// the cliff stone the lab cave's limestone; both read the time-of-day rig.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
const {
  Fn, If, uniform, float, vec2, vec3, positionWorld, positionLocal, normalWorld, cameraPosition, mix, max, min, clamp, smoothstep, exp, pow,
  length, normalize, dot, reflect, sin, cos, abs, mx_noise_float, mx_noise_vec3, mx_worley_noise_float, time, texture, uv, vec4, transformNormalToView
} = THREE.TSL;
import { arrivalGround, Z1 } from './garden-arrival.js?v=20261215r98';
import { bankColumns,bankX,plantBanks } from './headland.js?v=20261215banks3';
import { makeInletWater } from './water.js?v=20261216lens1';
import { buildShoreRock } from './rocks.js?v=20261215r96';

export const WL = -0.56;          // water level of the inlet (the house scene's garden water)
export const ZC = 80;             // the cave group's origin: cave space z = 8 (the mouth) lands at world z = 72
export const MOUTH_Z = 72;
// path of the stone stepping pads in the house garden (hero/scene.js), so the jetty lines up with them
export const pathX = (z) => 0.35 + Math.sin(z * 0.16) * 0.72;
// half-width of the open water channel at world z
export const channelW = (z) => {
  const t = Math.min(1, Math.max(0, (z - 27) / 10)), u = Math.min(1, Math.max(0, (z - 58) / 12));
  // a narrow bush-lined inlet (it was opened wide for the yacht, which left the banks out of the view)
  return 8.5 + 0.5 * t * t * (3 - 2 * t) - 2.0 * u * u * (3 - 2 * u) + 0.9 * Math.sin(z * 0.21);
};

function hash(x, z) { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z); let xf = x - xi, zf = z - zi; xf = xf * xf * (3 - 2 * xf); zf = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return (a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf) * 2 - 1;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fbm2 = (x, z, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, z); x *= 2.03; z *= 2.03; a *= 0.5; } return s; };

// height of the banks either side of the channel (world space), before they meet the garden
export function bankRaw(x,z) {
  const flank=Math.abs(x),sign=x<0?-1:1;
  if(flank<5.3)return -3.2;
  // Windward toes run out as tilted ledges, divided by two small gullies.
  // Leave the mooring and the original landing approach in open water.
  const reach=sstep(16,32,z), toe=channelW(z)+2.54 + reach*(
    1.13*vnoise(.108*z+sign*8,1.87)+.46*vnoise(.35*z,sign*13)+.29*Math.sin(.5*z+sign));
  const d=flank-toe;
  if(d<-4.1)return -3.2;
  const flankNoise=vnoise(x*.163,z*.184);
  const seam=vnoise(x*.48+z*.1,z*.53+sign*2);
  const cut=d+.38*seam+.45*flankNoise;
  let y=-3.2+2.78*sstep(-4,.26,cut);
  y+=.49*sstep(-.08,1.01,cut)+1.44*sstep(.85,3.61,d+.53*seam);
  y+=sstep(1,6,d)*(1.29+1.05*flankNoise+.4*seam);
  // Asymmetric ridges, with lower saddles between the headlands. The
  // pavilion remains on its original pad. No isolated peak behind its roof.
  const fold=Math.sin(z*.161+sign*.98+x*.066)+.39*Math.sin(z*.58-x*.086);
  const divide=1.34*vnoise(x*.068+8,z*.081+2.21)+.85*flankNoise+.29*seam;
  y+=sstep(2.1,9.4,d)*(1.24+fold*.67+divide);
  y+=sstep(5.6,17.8,d)*(4.86+2.7*fold+divide*1.47)*sstep(12,26,z);
  y-=Math.max(0,flank-40)*.45;
  return y;
}
// the ground of the inlet and the garden arrival together: the banks ease down into the garden's shore and beach
// (world/garden-arrival.js), one landform the water, the planting and the house world all read
export const bankHeight = (x, z) => arrivalGround(x, z, bankRaw);

export function buildInlet({ rig, cave, low = false, loadTex, rock = null, moss = null, grain }) {
  const noise3 = grain?.vector || mx_noise_vec3;
  const noise1 = grain?.scalar || mx_noise_float;
  const group = new THREE.Group(); group.name = 'inlet';
  const ru = rig.u;

  // ---------- stone (cliff, banks, hill) ----------
  // CC0 rock textures (ambientCG Rock023 limestone on the faces, Rock051 mossy rock low and on ledges), triplanar, with
  // their normal maps; native bush on the gentler slopes (layered canopy clumps); sunlit caustics on the rock under the
  // shallows (the Worley caustics of the lab's pool studio, studio-src/src/extras/caustics.js).
  const stone = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0.0 });
  const f01 = (v) => v.mul(0.5).add(0.5);
  const triW = (n) => { const w0 = pow(abs(n), vec3(4.0)); return w0.div(w0.x.add(w0.y).add(w0.z)); };
  const tri = (t, p, w, S) => texture(t, p.zy.mul(S)).rgb.mul(w.x).add(texture(t, p.xz.mul(S)).rgb.mul(w.y)).add(texture(t, p.xy.mul(S)).rgb.mul(w.z));
  const triN = (t, p, n, w, S) => {
    const tX = texture(t, p.zy.mul(S)).rgb.mul(2.0).sub(1.0), tY = texture(t, p.xz.mul(S)).rgb.mul(2.0).sub(1.0), tZ = texture(t, p.xy.mul(S)).rgb.mul(2.0).sub(1.0);
    return normalize(n.add(vec3(0.0, tX.y, tX.x).mul(w.x).add(vec3(tY.x, 0.0, tY.y).mul(w.y)).add(vec3(tZ.x, tZ.y, 0.0).mul(w.z))));
  };
  // how much of a point is bush (gentle slopes above the tide line), with a ragged edge
  const bushK = (p, n) => smoothstep(0.45, 0.8, n.y.add(noise1(p.mul(0.3)).mul(0.18))).mul(smoothstep(WL + .45, WL + 1.84, p.y.add(noise1(p.mul(0.86)).mul(0.73))));
  const makeStoneColor = () => Fn(() => {
    const p = positionWorld, n = normalWorld, w = triW(n);
    const lime = rock ? tri(rock.col, p, w, 0.42).mul(vec3(.52,.56,.53)) : vec3(0.42, 0.40, 0.36);
    const mossy = moss ? tri(moss.col, p, w, 0.38) : vec3(0.16, 0.21, 0.10);
    const strata = sin(p.y.mul(13.5).add(p.x.mul(1.53)).add(p.z.mul(.37)).add(noise1(p.mul(.79)).mul(2.7))).mul(0.5).add(0.5);
    const crevice = smoothstep(0.25, 0.78, f01(noise1(p.mul(0.85))));
    let col = lime.mul(mix(0.68, 1.06, strata)).mul(mix(0.74, 1.12, crevice));
    // moss and lichen on ledges and low on the faces
    col = mix(col, mossy.mul(vec3(0.72, 0.88, 0.62)), smoothstep(0.35, 0.75, n.y).mul(smoothstep(0.32, 0.65, f01(noise1(p.mul(0.35))))).mul(0.85));
    // native planting: three scales of canopy clumps, dark under-canopy between them, lighter new growth on top
    const c1 = f01(noise1(p.mul(0.55))), c2 = f01(noise1(p.mul(1.9))), c3 = f01(noise1(p.mul(6.0)));
    const canopy = c1.mul(0.5).add(c2.mul(0.35)).add(c3.mul(0.15));
    let bush = mix(vec3(.008,.014,.009), vec3(.041,.055,.025), smoothstep(0.32, 0.7, canopy));
    bush = mix(bush, vec3(.077,.092,.032), smoothstep(0.68, 0.86, canopy).mul(0.55));
    bush = mix(bush, vec3(.039,.055,.036), smoothstep(0.62, 0.8, c2).mul(smoothstep(0.5, 0.8, c1)).mul(0.32));   // silver-fern undersides and kānuka grey
    col = mix(col, bush, bushK(p, n));
    // rich wet dark intertidal band at the waterline, then clear underwater rock dappled with sunlit Worley caustics
    const depth = float(WL).sub(p.y);
    const wetBand = smoothstep(WL + 0.85, WL + 0.02, p.y);
    col = mix(col, col.mul(0.32), wetBand);
    // under the water only (Worley noise is the costly part, so above the waterline it is not evaluated at all)
    const out = col.toVar();
    If(depth.greaterThan(0.0), () => {
      const st = p.xz.mul(1.35);
      const a = mx_worley_noise_float(vec3(st.x, st.y, time.mul(0.36))), b = mx_worley_noise_float(vec3(st.x.mul(1.37).add(3.1), st.y.mul(1.37).sub(1.7), time.mul(0.45).add(5.0)));
      const ca = smoothstep(0.28, 0.82, a), cb = smoothstep(0.28, 0.82, b);
      const caust = pow(ca.mul(cb), 1.35).mul(2.1).add(ca.add(cb).mul(0.14));
      const under = smoothstep(0.0, 0.06, depth);
      const att = exp(depth.mul(-0.62));
      const uw = mix(vec3(0.012, 0.065, 0.085), col.mul(vec3(0.56, 0.86, 0.82)).add(vec3(0.74, 0.96, 1.0).mul(caust).mul(0.88).mul(ru.day)), att);
      out.assign(mix(col, uw, under));
    });
    return out;
  })();
  const makeStoneNormal = () => Fn(() => {
    const p = positionWorld, n = normalWorld, w = triW(n);
    let nn = rock ? triN(rock.nrm, p, n, w, 0.42) : n;
    // canopy: lumpy, so the low sun picks out each crown
    const bk = bushK(p, n);
    nn = normalize(mix(nn, normalize(n.add(noise3(p.mul(1.4)).mul(0.55)).add(noise3(p.mul(4.0)).mul(0.25))), bk));
    return transformNormalToView(nn);
  })();
  const makeStoneRoughness = () => Fn(() => { const p = positionWorld; return mix(float(0.92), float(0.49), smoothstep(WL + 0.4, WL, p.y)); })();
  stone.colorNode = makeStoneColor();
  stone.normalNode = makeStoneNormal();
  stone.roughnessNode = makeStoneRoughness();

  // ---------- the cliff face around the cave mouth, in cave space (it joins the tunnel's first ring) ----------
  {
    const NT = low ? 48 : 80, NR = low ? 18 : 30, F0 = cave.frame(0.0);
    const TH0 = -0.35, TH1 = Math.PI + 0.35;
    const pos = [], idx = [];
    const ctr = new THREE.Vector3(0, 2.0, F0.c.z);
    for (let j = 0; j <= NT; j++) {
      const th = TH0 + (TH1 - TH0) * j / NT, inner = cave.surface(0.0, th, F0);
      // outward to a broad cliff outline: wide along the water, high over the roof
      const dx = Math.cos(th), dy = Math.sin(th);
      const ex = dx === 0 ? 1e9 : 46 / Math.abs(dx), ey = dy > 0 ? 24 / dy : dy < 0 ? 3.2 / -dy : 1e9;
      const reach = Math.min(ex, ey);
      const outer = new THREE.Vector3(ctr.x + dx * reach, ctr.y + dy * reach, F0.c.z);
      for (let i = 0; i <= NR; i++) {
        const r = Math.pow(i / NR, 1.35), p = inner.clone().lerp(outer, r);
        // the face leans back as it rises, bulges and fractures; it stays on the tunnel ring at r = 0
        const k = Math.min(1, r * 3);
        p.z += k * (1.6 * fbm2(p.x * 0.18, p.y * 0.22, 4) + 0.7 * fbm2(p.x * 0.7, p.y * 0.8, 3) - Math.max(0, p.y - 4) * 0.22 + 0.8);
        p.x += k * 0.6 * fbm2(p.y * 0.3, p.z * 0.3, 2);
        pos.push(p.x, p.y, p.z);
      }
    }
    for (let j = 0; j < NT; j++) for (let i = 0; i < NR; i++) { const a = j * (NR + 1) + i, b = a + NR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const cliff = new THREE.Mesh(g, stone); cliff.name = 'cliff'; cliff.receiveShadow = true;
    // the hill over the cave: from the cliff top back over the tunnel (cave space z from +10 down to -140)
    const NX = low ? 40 : 64, NZ = low ? 40 : 70, hp = [], hi = [];
    for (let iz = 0; iz <= NZ; iz++) {
      const z = 12 - 152 * iz / NZ;
      for (let ix = 0; ix <= NX; ix++) {
        const x = -70 + 140 * ix / NX;
        const ridge = 21 + 6 * fbm2(x * 0.03, z * 0.03, 4) + 2.2 * fbm2(x * 0.11, z * 0.11, 3) - Math.max(0, Math.abs(x) - 44) * 0.55;
        const lip = z > 6 ? (z - 6) * 3.0 : 0;   // drops behind the cliff face so it never shows in front of it
        hp.push(x, ridge - lip, z);
      }
    }
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) { const a = iz * (NX + 1) + ix, b = a + NX + 1; hi.push(a, a + 1, b, b, a + 1, b + 1); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setIndex(hi); hg.computeVertexNormals();
    const hill = new THREE.Mesh(hg, stone); hill.name = 'hill';
    cave.group.add(cliff, hill);
  }

  let shoreGrid;
  // ---------- the banks either side of the inlet (world space) ----------
  {
    // from the garden arrival's far edge (its ground mesh shares this first row) to the cliff
    const NX = bankColumns(low), NZ = low ? 35 : 55, pos = [], idx = [];
    const Z0 = Z1, ZE = 74;
    for (let iz = 0; iz <= NZ; iz++) {
      const z = Z0 + (ZE - Z0) * iz / NZ;
      for (let ix = 0; ix <= NX; ix++) {
        // denser near the channel edge (same spacing as world/garden-arrival.js)
        const u = ix / NX * 2 - 1, x = bankX(u);
        const y = bankHeight(x, z);
        pos.push(x, y, z);
      }
    }
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) { const a = iz * (NX + 1) + ix, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const banks = new THREE.Mesh(g, stone); banks.name = 'banks'; banks.receiveShadow = true;
    group.add(banks);
    shoreGrid = g;
  }

  // ---------- shore rock: broken, weathered boulders along both banks, in the shallows and at the foot of the banks ----------
  // (world/rocks.js; one draw call per shape, sharing the stone shader with its wet band and underwater caustics)
  group.add(buildShoreRock({ stone, low, wl: WL, channelW, bankHeight }));

  // ---------- water ----------
  const normTex = loadTex('harbour-water-normals.jpg', 1, 1, false);
  normTex.wrapS = normTex.wrapT = THREE.RepeatWrapping;
  const uCave = uniform(1);   // 1 while the camera is in the cave: the inlet water nearest the mouth darkens with it
  // water depth under the inlet (from the bank shape), so the shallows are clear over the rock and the deep water dark
  const DX0 = -64, DX1 = 64, DZ0 = 24, DZ1 = 76, DW = 256, DH = 128, dd = new Uint8Array(DW * DH * 4);
  for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) {
    const x = DX0 + (DX1 - DX0) * (i + 0.5) / DW, z = DZ0 + (DZ1 - DZ0) * (j + 0.5) / DH;
    dd[(j * DW + i) * 4] = Math.round(255 * Math.min(1, Math.max(0, (WL - bankHeight(x, z)) / 4))); dd[(j * DW + i) * 4 + 3] = 255;
  }
  const depthTex = new THREE.DataTexture(dd, DW, DH, THREE.RGBAFormat); depthTex.magFilter = depthTex.minFilter = THREE.LinearFilter; depthTex.needsUpdate = true;
  const depthAt = (p) => texture(depthTex, vec2(p.x.sub(DX0).div(DX1 - DX0), p.z.sub(DZ0).div(DZ1 - DZ0))).r.mul(4.0);

  const waterCol = (inside) => Fn(() => {
    const p = positionWorld;
    // 3-octave scrolling wave normals: broad harbour swell + mid chop + crisp capillary ripples
    const n1 = texture(normTex, p.xz.mul(0.075).add(vec2(time.mul(0.011), time.mul(0.007)))).rgb;
    const n2 = texture(normTex, p.xz.mul(0.19).sub(vec2(time.mul(0.014), time.mul(0.019)))).rgb;
    const n3 = texture(normTex, p.xz.mul(0.46).add(vec2(time.mul(-0.022), time.mul(0.016)))).rgb;
    const nm = n1.mul(0.46).add(n2.mul(0.36)).add(n3.mul(0.18)).mul(2.0).sub(1.0);
    const N = normalize(vec3(nm.x.mul(inside ? 0.05 : 0.19), 1.0, nm.y.mul(inside ? 0.05 : 0.19)));
    const V = normalize(cameraPosition.sub(p));
    const ndv = max(dot(N, V), 0.0);
    // Calibrated Schlick Fresnel (capped so grazing views keep rich coastal water depth instead of turning milky white)
    const F = float(0.02).add(float(0.98).mul(pow(float(1.0).sub(ndv), 5.0)));
    const R = reflect(V.negate(), N);
    const sky = mix(mix(ru.skyH, ru.skyM, clamp(R.y.mul(2.4), 0.0, 1.0)), ru.skyZ, clamp(R.y.sub(0.35).mul(1.5), 0.0, 0.75));
    const H = normalize(ru.sunDir.add(V));
    const spec = pow(max(dot(N, H), 0.0), 220.0).mul(2.8).mul(ru.day).add(pow(max(dot(N, H), 0.0), 32.0).mul(0.12).mul(ru.day));

    // True Beer-Lambert depth tint + shimmering underwater Worley caustics in the clear shallows
    const d = depthAt(p);
    const shallowCol = mix(vec3(0.02, 0.09, 0.09), vec3(0.07, 0.34, 0.32), ru.day);
    const deepCol = mix(vec3(0.006, 0.028, 0.042), vec3(0.012, 0.088, 0.125), ru.day);
    const depthMix = exp(d.mul(-0.88));
    let body = mix(deepCol, shallowCol, depthMix);

    // Dual-layer animated Worley sun caustics refracted onto the shallow seabed & submerged boulders
    const cUv = p.xz.mul(1.25).add(nm.xy.mul(0.35));
    const ca1 = mx_worley_noise_float(vec3(cUv.x, cUv.y, time.mul(0.34)));
    const ca2 = mx_worley_noise_float(vec3(cUv.x.mul(1.37).add(3.1), cUv.y.mul(1.37).sub(1.7), time.mul(0.43).add(5.0)));
    const net1 = smoothstep(0.30, 0.82, ca1), net2 = smoothstep(0.30, 0.82, ca2);
    const caust = pow(net1.mul(net2), 1.35).mul(2.0).add(net1.add(net2).mul(0.12));
    const distFade = smoothstep(42.0, 10.0, length(cameraPosition.sub(p)));
    const shallowCaust = caust.mul(exp(d.mul(-0.78))).mul(smoothstep(0.02, 0.18, d)).mul(distFade).mul(ru.day);
    body = body.add(vec3(0.36, 0.66, 0.64).mul(shallowCaust).mul(0.58));

    // Reflected dark coastal headland & pōhutukawa canopy shadow along both shores
    const bankShadow = smoothstep(4.2, 11.5, abs(p.x)).mul(smoothstep(0.38, 0.02, R.y));
    const bankTint = mix(vec3(0.022, 0.055, 0.032), vec3(0.065, 0.115, 0.058), ru.day);
    const mirror = mix(sky.mul(0.84), bankTint, bankShadow.mul(0.76));
    const reflK = clamp(F.mul(0.56).add(0.04), 0.04, 0.56);
    let lit = mix(body, mirror, reflK).add(ru.sunCol.mul(spec));

    // Soft organic shoreline foam / lap line where water kisses rock & sand (d < 0.26 m)
    const foamNoise = noise1(vec3(p.x.mul(2.4), p.z.mul(2.4), time.mul(0.55))).mul(0.5).add(0.5);
    const foamEdge = smoothstep(0.28, 0.03, d).mul(smoothstep(0.32, 0.72, foamNoise)).mul(0.42).mul(ru.day.mul(0.75).add(0.25));
    lit = mix(lit, vec3(0.84, 0.90, 0.90), foamEdge);

    if (inside) return vec3(0.0);   // the cave water itself is a black mirror: what shows is the mirrored cave under it
    const nearMouth = smoothstep(MOUTH_Z - 16, MOUTH_Z - 1, p.z);
    return mix(lit, lit.mul(0.25), nearMouth.mul(uCave).mul(0.7));
  })();
  // inside: drawn before the mirrored cave, without depth, so the mirror shows "under" it
  const caveWaterMat = new THREE.MeshBasicNodeMaterial({ fog: false, depthWrite: false, transparent: false });
  caveWaterMat.colorNode = waterCol(true);
  const cwGeo = new THREE.PlaneGeometry(70, 150); cwGeo.rotateX(-Math.PI / 2);
  const caveWater = new THREE.Mesh(cwGeo, caveWaterMat); caveWater.position.set(0, WL, MOUTH_Z + 1 + 75); caveWater.renderOrder = -3; caveWater.name = 'caveWater';
  group.add(caveWater);

  // outside: one channel-shaped sheet extending smoothly into the cave mouth so there is zero horizontal seam.
  // Shaded by world/water.js: a real mirror of the world over clear, caustic-lit shallows (phones: sky reflection only).
  let inletWater = null, mirror = null;
  {
    const NZ = 68, pos = [], idx = [];
    for (let i = 0; i <= NZ; i++) {
      const z = 25 + (MOUTH_Z + 14.0 - 25) * i / NZ, W = channelW(Math.min(z, MOUTH_Z)) + 9;
      pos.push(-W, 0, z, W, 0, z);
    }
    for (let i = 0; i < NZ; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const made = makeInletWater({ ru, normTex, depthAt, low, wl: WL, mouthZ: MOUTH_Z, uCave });
    if (made.refl) group.add(made.refl.target);
    mirror = made.mirror;
    const water = new THREE.Mesh(g, made.mat); water.position.y = WL; water.name = 'inletWater';
    inletWater = water;
    group.add(water);
  }
  caveWater.layers.set(1);   // the cave's black mirror water stays out of the open water's reflection
  let keepOutTick = 0;
  // the mirror pass starts where the cave's mouth first shows the open water (the ride's last bend), not at the lip
  const MIRROR_FROM = 0.04;
  // points on the open water (where the bed is under the surface), to tell whether any of it is on screen
  const waterPts = [], _wp = new THREE.Vector3();
  for (let z = 30; z <= 72; z += 3) for (let x = -15; x <= 15; x += 3) if (bankHeight(x, z) < WL - 0.04) waterPts.push(new THREE.Vector3(x, WL, z));

  // ---------- dawn mist: subtle atmospheric wisps over the water ----------
  const uMist = uniform(1);
  {
    const mistMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    mistMat.colorNode = ru.haze.mul(1.02);
    mistMat.opacityNode = Fn(() => {
      const p = positionWorld, q = uv();
      const n = noise1(vec3(p.x.mul(0.08).add(time.mul(0.02)), p.y.mul(0.25), p.z.mul(0.05))).mul(0.5).add(0.5);
      const band = smoothstep(0.0, 0.35, q.y).mul(smoothstep(1.0, 0.3, q.y)).mul(smoothstep(0.0, 0.3, q.x)).mul(smoothstep(1.0, 0.7, q.x));
      const dc = length(cameraPosition.sub(p));
      return band.mul(n.mul(n)).mul(smoothstep(3.0, 14.0, dc)).mul(0.012).mul(uMist);
    })();
    const sheets = low ? 6 : 10;
    for (let i = 0; i < sheets; i++) {
      const z = 39 + i * (21 / sheets) + (hash(i, 3) - 0.5) * 3, W = channelW(z) + 10;   // clear of the garden's shore
      const g = new THREE.PlaneGeometry(W * 2, 4.5 + hash(i, 7) * 3);
      const m = new THREE.Mesh(g, mistMat); m.layers.set(1); m.position.set((hash(i, 9) - 0.5) * 6, WL + 1.6 + hash(i, 11) * 0.6, z); m.renderOrder = 2;
      group.add(m);
    }
  }

  return {
    group, stone, stoneBuilders: { vegetation: ground => plantBanks(group, rig, low, ground, shoreGrid, stone), makeStoneColor, makeStoneNormal, makeStoneRoughness }, water: inletWater, uCave, uMist, mirror,
    // camera: the main camera (it also sees layer 1, the things kept out of the reflection); p: scroll progress
    update({ camera, scene = null, p, inCave = uCave.value, mirrorSkip = null }) {
      uCave.value = inCave;
      if (camera) { camera.layers.enable(1); mirror.sync(camera); }
      // The open water is the same mirror water wherever it can be seen: through the cave mouth, at the lip and down
      // the inlet. (The mirror used to switch on at p 0.128, at the lip: from inside the cave the water outside was a
      // flat grey sheet that jumped to the teal mirror as the punt left. Kate, 13 Dec: "the water changes colour and
      // flicks from one scene to the next".) The pass itself is drawn only while open water is on screen.
      mirror.mix = Math.max(0, Math.min(1, (0.4 - p) / .036));   // past p 0.4 the inlet is behind the eye for good
      let on = p > MIRROR_FROM && p < 0.4;
      if (on && camera) {
        on = false;
        for (let i = 0; i < waterPts.length && !on; i++) { const q = _wp.copy(waterPts[i]).project(camera); on = q.z > -1 && q.z < 1 && Math.abs(q.x) < 1.1 && Math.abs(q.y) < 1.1; }
      }
      mirror.enabled = on;
      // mark what can show in the reflection (re-checked every 90 frames: the house world arrives after the reveal)
      if (scene && mirror.enabled && (keepOutTick++ % 90) === 0) mirror.markMirror(scene, mirrorSkip);
    },
  };
}

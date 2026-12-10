// The inlet between the cave and the garden: the cliff the cave opens out of, the hill over it, the banks, the water
// (black mirror inside the cave, dawn-lit outside), dawn mist and the jetty at the garden bank.
// Written for the showcase. The water shading follows the house scene's garden water (hero/scene.js rideWater) and
// the cliff stone the lab cave's limestone; both read the time-of-day rig.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
const {
  Fn, uniform, float, vec2, vec3, positionWorld, positionLocal, normalWorld, cameraPosition, mix, max, min, clamp, smoothstep, exp, pow,
  length, normalize, dot, reflect, sin, cos, abs, mx_noise_float, mx_noise_vec3, mx_worley_noise_float, time, texture, uv, vec4, transformNormalToView
} = THREE.TSL;
import { arrivalGround, Z1 } from './garden-arrival.js?v=20261210r26';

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
export function bankRaw(x, z) {
  const W = channelW(z), ax = Math.abs(x);
  const bankUp = sstep(W - 1.5, W + 7, ax);
  let y = -3.2 + bankUp * (8.2 + 5.5 * fbm2(x * 0.05, z * 0.05, 4) + 1.6 * fbm2(x * 0.2, z * 0.2, 3));
  y -= Math.max(0, ax - 78) * 0.35;                                        // falls away to the coast far out
  return y;
}
// the ground of the inlet and the garden arrival together: the banks ease down into the garden's shore and beach
// (world/garden-arrival.js), one landform the water, the planting and the house world all read
export const bankHeight = (x, z) => arrivalGround(x, z, bankRaw);

export function buildInlet({ rig, cave, low = false, loadTex, rock = null, moss = null }) {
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
  const bushK = (p, n) => smoothstep(0.22, 0.55, n.y.add(mx_noise_float(p.mul(0.3)).mul(0.18))).mul(smoothstep(WL + 1.1, WL + 2.4, p.y.add(mx_noise_float(p.mul(0.5)).mul(0.8))));
  const makeStoneColor = () => Fn(() => {
    const p = positionWorld, n = normalWorld, w = triW(n);
    const lime = rock ? tri(rock.col, p, w, 0.16).mul(1.15) : vec3(0.5, 0.48, 0.44);
    const mossy = moss ? tri(moss.col, p, w, 0.22) : vec3(0.2, 0.24, 0.12);
    const strata = sin(p.y.mul(2.3).add(f01(mx_noise_float(p.mul(0.2))).mul(6.0))).mul(0.5).add(0.5);
    let col = lime.mul(mix(0.82, 1.08, strata)).mul(f01(mx_noise_float(p.mul(0.6))).mul(0.3).add(0.85));
    // moss and lichen on ledges and low on the faces
    col = mix(col, mossy.mul(vec3(0.8, 0.95, 0.7)), smoothstep(0.35, 0.75, n.y).mul(smoothstep(0.35, 0.65, f01(mx_noise_float(p.mul(0.35))))).mul(0.85));
    // native planting: three scales of canopy clumps, dark under-canopy between them, lighter new growth on top
    const c1 = f01(mx_noise_float(p.mul(0.55))), c2 = f01(mx_noise_float(p.mul(1.9))), c3 = f01(mx_noise_float(p.mul(6.0)));
    const canopy = c1.mul(0.5).add(c2.mul(0.35)).add(c3.mul(0.15));
    let bush = mix(vec3(0.018, 0.04, 0.016), vec3(0.075, 0.13, 0.045), smoothstep(0.32, 0.7, canopy));
    bush = mix(bush, vec3(0.16, 0.22, 0.07), smoothstep(0.68, 0.86, canopy).mul(0.6));
    bush = mix(bush, vec3(0.09, 0.12, 0.08), smoothstep(0.62, 0.8, c2).mul(smoothstep(0.5, 0.8, c1)).mul(0.35));   // silver-fern undersides and kānuka grey
    col = mix(col, bush, bushK(p, n));
    // wet dark band at the waterline, then under water: the rock seen through clear water, with sun caustics
    const depth = float(WL).sub(p.y);
    const wetBand = smoothstep(WL + 0.7, WL + 0.02, p.y);
    col = mix(col, col.mul(0.38), wetBand);
    const st = p.xz.mul(0.9);
    const a = mx_worley_noise_float(vec3(st.x, st.y, time.mul(0.32))), b = mx_worley_noise_float(vec3(st.x.mul(1.37).add(3.1), st.y.mul(1.37).sub(1.7), time.mul(0.41).add(5.0)));
    const ca = pow(float(1.0).sub(a), 5.0), cb = pow(float(1.0).sub(b), 5.0);
    const caust = ca.add(cb).mul(0.55).add(ca.mul(cb).mul(1.6));
    const under = smoothstep(0.0, 0.06, depth);
    const att = exp(depth.mul(-0.55));
    const uw = mix(vec3(0.02, 0.07, 0.07), col.mul(vec3(0.62, 0.86, 0.8)).add(vec3(0.72, 0.93, 1.0).mul(caust).mul(0.55).mul(ru.day)), att);
    return mix(col, uw, under);
  })();
  const makeStoneNormal = () => Fn(() => {
    const p = positionWorld, n = normalWorld, w = triW(n);
    let nn = rock ? triN(rock.nrm, p, n, w, 0.16) : n;
    // canopy: lumpy, so the low sun picks out each crown
    const bk = bushK(p, n);
    nn = normalize(mix(nn, normalize(n.add(mx_noise_vec3(p.mul(1.4)).mul(0.55)).add(mx_noise_vec3(p.mul(4.0)).mul(0.25))), bk));
    return transformNormalToView(nn);
  })();
  const makeStoneRoughness = () => Fn(() => { const p = positionWorld; return mix(float(0.92), float(0.35), smoothstep(WL + 0.6, WL, p.y)); })();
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

  // ---------- the banks either side of the inlet (world space) ----------
  {
    // from the garden arrival's far edge (its ground mesh shares this first row) to the cliff
    const NX = low ? 116 : 230, NZ = low ? 22 : 33, pos = [], idx = [];
    const X1 = 120, Z0 = Z1, ZE = 74;
    for (let iz = 0; iz <= NZ; iz++) {
      const z = Z0 + (ZE - Z0) * iz / NZ;
      for (let ix = 0; ix <= NX; ix++) {
        // denser near the channel edge (same spacing as world/garden-arrival.js)
        const u = ix / NX * 2 - 1, x = Math.sign(u) * (Math.pow(Math.abs(u), 1.9)) * X1;
        const y = bankHeight(x, z);
        pos.push(x, y, z);
      }
    }
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) { const a = iz * (NX + 1) + ix, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const banks = new THREE.Mesh(g, stone); banks.name = 'banks'; banks.receiveShadow = true;
    group.add(banks);
  }

  // ---------- water ----------
  const normTex = loadTex('harbour-water-normals.jpg', 1, 1, false);
  normTex.wrapS = normTex.wrapT = THREE.RepeatWrapping;
  const uCave = uniform(1);   // 1 while the camera is in the cave: the inlet water nearest the mouth darkens with it
  const waterCol = (inside, refl = null) => Fn(() => {
    const p = positionWorld;
    const nm = texture(normTex, p.xz.mul(0.09).add(vec2(time.mul(0.012), time.mul(0.008)))).rgb.add(texture(normTex, p.xz.mul(0.21).sub(vec2(time.mul(0.009), time.mul(0.015)))).rgb).sub(1.0);
    const N = normalize(vec3(nm.x.mul(inside ? 0.05 : 0.14), 1.0, nm.y.mul(inside ? 0.05 : 0.14)));
    const V = normalize(cameraPosition.sub(p));
    const F = float(0.03).add(float(0.97).mul(pow(float(1.0).sub(max(dot(N, V), 0.0)), 4.2)));
    const R = reflect(V.negate(), N);
    const sky = mix(mix(ru.skyH, ru.skyM, clamp(R.y.mul(2.6), 0.0, 1.0)), ru.skyZ, clamp(R.y.sub(0.4).mul(1.4), 0.0, 0.7));
    const H = normalize(ru.sunDir.add(V));
    const spec = pow(max(dot(N, H), 0.0), 180.0).mul(2.2).mul(ru.day).add(pow(max(dot(N, H), 0.0), 24.0).mul(0.08).mul(ru.day));
    const deep = mix(vec3(0.01, 0.045, 0.06), vec3(0.02, 0.13, 0.15), ru.day);
    let mirror = sky;
    if (refl) {
      // planar reflection of the banks, trees and sky (TSL reflector), rippled by the water normals
      refl.uvNode = refl.uvNode.add(nm.xy.mul(0.018));
      mirror = mix(sky, refl.rgb, 0.92);
    }
    const lit = mix(deep, mirror, clamp(F.mul(refl ? 0.95 : 0.85).add(refl ? 0.12 : 0.0), 0.08, 0.92)).add(ru.sunCol.mul(spec));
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
  // water depth under the inlet (from the bank shape), so the shallows are clear over the rock and the deep water dark
  const DX0 = -64, DX1 = 64, DZ0 = 24, DZ1 = 76, DW = 256, DH = 128, dd = new Uint8Array(DW * DH * 4);
  for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) {
    const x = DX0 + (DX1 - DX0) * (i + 0.5) / DW, z = DZ0 + (DZ1 - DZ0) * (j + 0.5) / DH;
    dd[(j * DW + i) * 4] = Math.round(255 * Math.min(1, Math.max(0, (WL - bankHeight(x, z)) / 4))); dd[(j * DW + i) * 4 + 3] = 255;
  }
  const depthTex = new THREE.DataTexture(dd, DW, DH, THREE.RGBAFormat); depthTex.magFilter = depthTex.minFilter = THREE.LinearFilter; depthTex.needsUpdate = true;
  const depthAt = (p) => texture(depthTex, vec2(p.x.sub(DX0).div(DX1 - DX0), p.z.sub(DZ0).div(DZ1 - DZ0))).r.mul(4.0);
  // outside: one channel-shaped sheet extending smoothly into the cave mouth so there is zero horizontal seam
  let inletWater = null;
  {
    const NZ = 68, pos = [], idx = [];
    for (let i = 0; i <= NZ; i++) {
      const z = 25 + (MOUTH_Z + 14.0 - 25) * i / NZ, W = channelW(Math.min(z, MOUTH_Z)) + 9;
      pos.push(-W, 0, z, W, 0, z);
    }
    for (let i = 0; i < NZ; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    let refl = null;
    { refl = THREE.TSL.reflector({ resolutionScale: low ? 0.35 : 0.55 }); refl.target.rotateX(-Math.PI / 2); refl.target.position.y = WL; group.add(refl.target); }
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true }); m.colorNode = waterCol(false, refl);
    // clear in the shallows, seamless soft dissolve into the black cave mirror inside the arch
    m.opacityNode = Fn(() => {
      const p = positionWorld, V = normalize(cameraPosition.sub(p));
      const F = pow(float(1.0).sub(max(V.y, 0.0)), 3.0);
      const caveFade = smoothstep(MOUTH_Z + 12.5, MOUTH_Z - 2.5, p.z);
      const baseOp = clamp(mix(float(0.22), float(0.96), smoothstep(0.05, 2.2, depthAt(p))).add(F.mul(0.55)), 0.0, 1.0);
      return baseOp.mul(caveFade);
    })();
    const water = new THREE.Mesh(g, m); water.position.y = WL; water.name = 'inletWater';
    inletWater = water;
    group.add(water);
  }

  // ---------- dawn mist: soft standing sheets over the water, facing along the inlet ----------
  const uMist = uniform(1);
  {
    const mistMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    mistMat.colorNode = ru.haze.mul(1.05);
    mistMat.opacityNode = Fn(() => {
      const p = positionWorld, q = uv();
      const n = mx_noise_float(vec3(p.x.mul(0.08).add(time.mul(0.02)), p.y.mul(0.25), p.z.mul(0.05))).mul(0.5).add(0.5);
      const band = smoothstep(0.0, 0.35, q.y).mul(smoothstep(1.0, 0.3, q.y)).mul(smoothstep(0.0, 0.3, q.x)).mul(smoothstep(1.0, 0.7, q.x));
      const dc = length(cameraPosition.sub(p));
      return band.mul(n.mul(n)).mul(smoothstep(3.0, 14.0, dc)).mul(0.032).mul(uMist);
    })();
    const sheets = low ? 6 : 10;
    for (let i = 0; i < sheets; i++) {
      const z = 39 + i * (21 / sheets) + (hash(i, 3) - 0.5) * 3, W = channelW(z) + 10;   // clear of the garden's shore
      const g = new THREE.PlaneGeometry(W * 2, 4.5 + hash(i, 7) * 3);
      const m = new THREE.Mesh(g, mistMat); m.position.set((hash(i, 9) - 0.5) * 6, WL + 1.6 + hash(i, 11) * 0.6, z); m.renderOrder = 2;
      group.add(m);
    }
  }

  return {
    group, stone, stoneBuilders: { makeStoneColor, makeStoneNormal, makeStoneRoughness }, water: inletWater, uCave, uMist,
    update({ camWorld, inCave }) {
      uCave.value = inCave;
    },
  };
}

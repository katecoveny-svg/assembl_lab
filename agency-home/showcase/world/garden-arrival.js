// The garden arrival (journey p 0.28 to 0.44): where the inlet meets the garden.
// One landform carries the inlet's banks into the garden: a softly shaped shore with a small landing beach in front of
// the path, coves either side, the bush banks easing down into planting, and sand that runs on under the water so the
// shallows show the sunlit caustics through the inlet's clear water (world/inlet.js). The planting along the water and
// in the beds is Kate's Aotearoa Garden Sandbox v3 (world/sandbox-flora.js), with its wind and sun-through shading.
//
// The ground is one mesh from the house garden (z 11) to the inlet banks (z 41), and it never hides, so the garden
// under the house world's planting stays put in the later chapters. The house world's own ground (hero/scene.js, via
// HOST.ground / HOST.headY / HOST.groundColor in showcase/tools/derive-house.mjs) follows the same landform and colour.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { bankColumns, bankX } from './headland.js?v=shore2';
import { floraVariants, FLORA } from './sandbox-flora.js?v=20261210st';
import { makeRockGeometry } from './rocks.js?v=20261215r96';
import { buildWaterfront } from './waterfront.js?v=20261215r96';
const {
  Fn, float, vec2, vec3, positionWorld, positionLocal, normalWorld, cameraPosition, mix, max, clamp, smoothstep, exp, pow, abs,
  If, normalize, dot, sin, cos, select, mx_noise_float, mx_noise_vec3, mx_worley_noise_float, time, uv, attribute, transformNormalToView,
} = THREE.TSL;

export const WL = -0.56;
// the house scene's lawn path line (hero/scene.js), carried on to the landing
export const pathX = (z) => 0.35 + Math.sin(z * 0.16) * 0.72;
export const Z0 = 11.0, Z1 = 41.0;   // the arrival ground's extent; the inlet banks mesh starts at Z1

function hash(x, z) { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z); let xf = x - xi, zf = z - zi; xf = xf * xf * (3 - 2 * xf); zf = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return (a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf) * 2 - 1;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fbm2 = (x, z, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, z); x *= 2.03; z *= 2.03; a *= 0.5; } return s; };
const smax = (a, b, k) => { const h = Math.min(1, Math.max(0, 0.5 + 0.5 * (b - a) / k)); return a + (b - a) * h + k * h * (1 - h) * 0.5; };

// where the water meets the land, as a z for each x: a sheltering coastal bay with a landing beach in front of
// the path and rising headlands sweeping outward on both flanks (never a floating island)
export function shoreZ(x) {
  const ax = Math.abs(x);
  return 33.4 - 2.6 * sstep(1.4, 7.2, ax) + 1.8 * sstep(7.2, 13.5, ax) + 5.5 * sstep(14.0, 28.0, ax)
    + 0.8 * fbm2(x * 0.19 + 3.7, 1.3, 3) + 0.32 * Math.sin(x * 0.83 + 0.6) + 0.5 * Math.sin(x * 0.37 - 1.1);
}
// the house scene's garden swales (hero/scene.js groundHeight, journey layout) without the old straight drop into the water
function baseSwale(x, z, drop) {
  let y = -0.35; const gz = Math.min(1, Math.max(0, (z - 7.8) / 5.2));
  y += gz * (Math.sin(x * 0.35 + z * 0.21) * 0.12 + Math.cos(z * 0.27 - x * 0.12) * 0.1);
  if (drop) y -= Math.max(0, (z - 27.0) * 0.42);
  // sheltering coastal headlands framing both sides of the bay continuously from the pavilion out to the inlet
  if (x < -9.5) y += Math.min(1.68, (-9.5 - x) * 0.22) * sstep(0, 14, z);
  if (x > 10.5) y += Math.min(1.91, (x - 10.5) * 0.25) * sstep(0, 14, z);
  return y;
}
// the garden alone (no banks): beach, a low rise to the lawn, the shallows shelving off to the channel floor
function gardenOnly(x, z) {
  const d = shoreZ(x) - z, ax = Math.abs(x);
  let g;
  if (d >= 0) {
    const land = WL + 0.04 + 0.36 * sstep(0, 3.4, d) + 0.05 * fbm2(x * 0.9, z * 0.9, 2) * sstep(0.6, 2.2, d);
    g = land + (baseSwale(x, z, false) - land) * sstep(3.5, 10, d);
  } else {
    const e = -d;
    g = Math.max(-3.2, WL + 0.04 - 0.17 * e - 0.05 * e * e + 0.06 * fbm2(x * 0.6, z * 0.6, 2) * sstep(0, 1.2, e));
  }
  return g + (baseSwale(x, z, true) - g) * sstep(14, 22, ax);
}
// the inlet banks (world/inlet.js bankRaw) sweep continuously down into the cove shoulders so land frames both sides
const bankFade = (z) => (1 - sstep(9, 26, z)) * 5.2;
export function arrivalGround(x, z, bankRaw) {
  const g = gardenOnly(x, z), b = bankRaw(x, z) - bankFade(z);
  return smax(g, b, 1.8);
}
// how much of a point is garden (1) rather than the bush bank (0), for the colour
export function gardenWeight(x, z, bankRaw) {
  const g = gardenOnly(x, z), b = bankRaw(x, z) - bankFade(z);
  // End the garden mulch at the beds. Only wild scrub continues uphill.
  return (1 - sstep(-0.5, 0.7, b - g)) * (1 - sstep(10.85, 14.8, Math.abs(x)));
}

// ---------------------------------------------------------------- colour
// TSL: the garden ground (lawn path, bark mulch beds, beach sand, wet sand, the sand under the clear water with the
// pool studio's Worley caustics). The lawn uses the house scene's own lawn colours so the two grounds meet unseen.
export function makeGardenColor(ru, grain) {
  const noise2 = grain?.plane || mx_noise_float;
  const f01 = (v) => v.mul(0.5).add(0.5);
  // shore: distance inland from the waterline (m), where known (the arrival ground carries it per vertex)
  return (p, n, shore = null) => {
    const sunFace = clamp(dot(n, ru.sunDir).mul(0.55).add(0.55), 0.0, 1.0);
    const lawn = mix(vec3(.062,.122,.048), vec3(.172,.273,.103), sunFace)
      .mul(noise2(p.xz.mul(1.2)).mul(0.14).add(0.93))
      .mul(noise2(p.xz.mul(14.0)).mul(0.09).add(0.96));
    // bark mulch (the sandbox's beds): warm chips, darker between them, a little leaf litter
    const chips = f01(noise2(p.xz.mul(9.0))), fine = f01(noise2(p.xz.mul(38.0)));
    let mulch = mix(vec3(0.075, 0.05, 0.032), vec3(0.2, 0.135, 0.085), chips.mul(0.6).add(fine.mul(0.4)));
    mulch = mix(mulch, vec3(0.16, 0.15, 0.07), smoothstep(0.72, 0.9, f01(noise2(p.xz.mul(3.1)))).mul(0.5));
    mulch = mulch.mul(sunFace.mul(0.5).add(0.72));
    // the path: a soft mown band along the house scene's path line, ragged at its edges
    const px = float(0.35).add(sin(p.z.mul(0.16)).mul(0.72));
    const edge = abs(p.x.sub(px)).add(noise2(p.xz.mul(0.8)).mul(0.45)).add(noise2(p.xz.mul(4.0)).mul(0.12));
    const verge = smoothstep(10.1, 11.5, p.z).mul(float(1).sub(smoothstep(22,24,p.z)));
    const bed = smoothstep(1.35, 2.1, edge.add(verge.mul(.53))).mul(smoothstep(8.6, 10.2, p.z));
    // patches of low groundcover (panakenake, moss) in the beds
    const patch = f01(noise2(p.xz.mul(.91).add(7.0)));
    // Feather the ground carpet into the mow line. Keep exposed chips
    // below the older shrubs without a continuous strip of brown earth.
    const cover = smoothstep(.26,.66,patch.mul(.75).add(chips.mul(.25))).mul(.57).add(.32);
    const creeping = mix(vec3(.065,.107,.041), vec3(.18,.237,.077),fine)
      .mul(sunFace.mul(.46).add(.61)).mul(patch.mul(.52).add(.76));
    let land = mix(lawn, mix(mulch, creeping, cover), bed);
    // beach: fine grey-gold sand and shell grit from the waterline up the first few hand-widths
    const grit = f01(noise2(p.xz.mul(26.0))), pebble = smoothstep(0.8, 0.95, f01(noise2(p.xz.mul(11.0))));
    const sand = mix(vec3(0.42, 0.38, 0.31), vec3(0.66, 0.6, 0.49), sunFace).mul(grit.mul(0.16).add(0.9)).mul(float(1.0).sub(pebble.mul(0.35)));
    if (shore) {
      // a narrow strip of beach, wider at the landing in front of the path, its top edge ragged into the planting
      const landing = smoothstep(2.6, 0.6, abs(p.x.sub(px)));
      const sandK = smoothstep(float(1.0).add(landing.mul(1.1)), float(0.35).add(landing.mul(0.5)), shore.add(noise2(p.xz.mul(1.7)).mul(0.35)).add(noise2(p.xz.mul(6.0)).mul(0.1)));
      land = mix(land, sand, sandK);
      // wet sand just above the water, darker
      land = mix(land, sand.mul(0.5), smoothstep(WL + 0.07, WL + 0.005, p.y).mul(sandK));
    }
    // under the water: the sand seen through clear water, the sun's caustics on it (lab pool studio caustics)
    const depth = float(WL).sub(p.y);
    // the pool studio's two drifting Worley layers (studio-src/src/extras/caustics.js), read as the bright net along the
    // cell edges at a finer, real-pool scale, so the sand carries thin moving lines rather than blobs; faded with distance
    // (only under the water: Worley noise is costly, so dry ground skips it)
    const out = land.toVar();
    If(depth.greaterThan(0.0), () => {
      const st = p.xz.mul(1.9);
      const a = mx_worley_noise_float(vec3(st.x, st.y, time.mul(0.32))), b = mx_worley_noise_float(vec3(st.x.mul(1.37).add(3.1), st.y.mul(1.37).sub(1.7), time.mul(0.41).add(5.0)));
      const ca = smoothstep(0.32, 0.78, a), cb = smoothstep(0.32, 0.78, b);
      const caust = pow(ca.mul(cb), 1.6).mul(1.5).add(ca.add(cb).mul(0.12)).mul(smoothstep(26.0, 7.0, cameraPosition.sub(p).length()));
      const att = exp(depth.mul(-0.6));
      const uw = mix(vec3(0.018, 0.06, 0.06), sand.mul(vec3(0.36, 0.56, 0.5)).add(vec3(0.72, 0.93, 1.0).mul(caust).mul(0.5).mul(ru.day).mul(smoothstep(0.0, 0.2, depth))), att);
      out.assign(mix(land, uw, smoothstep(0.0, 0.05, depth)));
    });
    return out;
  };
}

// ---------------------------------------------------------------- the ground mesh
export function buildArrivalGround({ rig, low, stone, stoneBuilders = null, bankRaw, grain }) {
  const noise3 = grain?.vector || mx_noise_vec3;
  const noise1 = grain?.scalar || mx_noise_float;
  const ru = rig.u, gardenColor = makeGardenColor(ru, grain);
  // same x spacing as the inlet banks (world/inlet.js) so the two meshes share their seam row at Z1
  const NX = bankColumns(low);
  const zs = []; for (let z = Z0; z < Z1 - 1e-6; z += low ? 0.6 : 0.3) zs.push(z); zs.push(Z1);
  const pos = [], gw = [], sh = [], idx = [];
  for (const z of zs) for (let ix = 0; ix <= NX; ix++) {
    const u = ix / NX * 2 - 1, x = bankX(u);
    pos.push(x, arrivalGround(x, z, bankRaw), z); gw.push(gardenWeight(x, z, bankRaw)); sh.push(Math.max(-4, Math.min(8, shoreZ(x) - z)));
  }
  for (let iz = 0; iz < zs.length - 1; iz++) for (let ix = 0; ix < NX; ix++) { const a = iz * (NX + 1) + ix, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aGarden', new THREE.Float32BufferAttribute(gw, 1)); g.setAttribute('aShore', new THREE.Float32BufferAttribute(sh, 1));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.90, metalness: 0 });
  const wG = attribute('aGarden', 'float');
  // Rich Aotearoa coastal greywacke/limestone, dark wet intertidal rock, underwater Worley caustics & native canopy
  m.colorNode = Fn(() => {
    const p = positionWorld, n = normalWorld;
    const f01 = (v) => v.mul(0.5).add(0.5);
    const strata = sin(p.y.mul(13.5).add(p.x.mul(1.53)).add(p.z.mul(.37)).add(noise1(p.mul(.79)).mul(2.7))).mul(0.5).add(0.5);
    const crevice = smoothstep(0.22, 0.78, f01(noise1(p.mul(0.95))));
    const micro = f01(noise1(p.mul(4.5))).mul(0.18).add(0.88);
    let rockCol = mix(vec3(.068,.067,.061), vec3(.161,.151,.135), strata).mul(mix(0.68, 1.08, crevice)).mul(micro);
    // moss & coastal lichen on gentler rock ledges
    const mossMask = smoothstep(0.38, 0.72, n.y).mul(smoothstep(0.38, 0.68, f01(noise1(p.mul(0.42)))));
    rockCol = mix(rockCol, vec3(.044,.063,.031), mossMask.mul(0.75));
    // multi-scale native coastal canopy (deep pōhutukawa/kānuka greens, never flat pastel)
    const c1 = f01(noise1(p.mul(0.55))), c2 = f01(noise1(p.mul(2.1))), c3 = f01(noise1(p.mul(6.2)));
    const canopy = c1.mul(0.5).add(c2.mul(0.35)).add(c3.mul(0.15));
    let bush = mix(vec3(.008,.014,.009), vec3(.041,.055,.025), smoothstep(0.30, 0.74, canopy));
    bush = mix(bush, vec3(.077,.092,.032), smoothstep(0.70, 0.88, canopy).mul(0.45));
    const bushMix = smoothstep(.45,.8,n.y.add(noise1(p.mul(.32)).mul(.18))).mul(smoothstep(WL+.45,WL+1.84,p.y.add(noise1(p.mul(.86)).mul(.73))));
    let cove = mix(rockCol, bush, bushMix);
    // dark glossy wet intertidal band + underwater sunlit Worley caustics
    const depth = float(WL).sub(p.y);
    const wetBand = smoothstep(WL + 0.82, WL + 0.02, p.y);
    cove = mix(cove, cove.mul(0.34), wetBand);
    // under the water only, and only where the garden does not cover it (Worley noise is costly)
    // The far ridge is a separate, cooler silhouette through the sea haze.
    const air = smoothstep(34,115,p.z.negate());
    const coveOut = mix(cove, cove.mul(vec3(.68,.79,.89)).add(ru.haze.mul(.124)), air).toVar();
    If(depth.greaterThan(0.0).and(wG.lessThan(0.999)), () => {
      const st = p.xz.mul(1.5);
      const a = mx_worley_noise_float(vec3(st.x, st.y, time.mul(0.34))), b = mx_worley_noise_float(vec3(st.x.mul(1.37).add(3.1), st.y.mul(1.37).sub(1.7), time.mul(0.43).add(5.0)));
      const ca = smoothstep(0.28, 0.82, a), cb = smoothstep(0.28, 0.82, b);
      const caust = pow(ca.mul(cb), 1.35).mul(2.0).add(ca.add(cb).mul(0.14));
      const att = exp(depth.mul(-0.65));
      const uwCove = mix(vec3(0.012, 0.062, 0.082), cove.mul(vec3(0.54, 0.86, 0.82)).add(vec3(0.72, 0.96, 1.0).mul(caust).mul(0.85).mul(ru.day)), att);
      coveOut.assign(mix(cove, uwCove, smoothstep(0.0, 0.06, depth)));
    });
    // the garden's own ground colour only where the garden covers this ground (it is the heaviest part of the shader)
    const res = coveOut.toVar();
    If(wG.greaterThan(0.001), () => { res.assign(mix(coveOut, gardenColor(p, n, attribute('aShore', 'float')), wG)); });
    return res;
  })();
  m.normalNode = Fn(() => {
    const p = positionWorld, n = normalWorld;
    const bump = noise3(p.mul(1.8)).mul(0.24).add(noise3(p.mul(7.5)).mul(0.10));
    return transformNormalToView(normalize(n.add(bump)));
  })();
  m.roughnessNode = Fn(() => {
    const p = positionWorld;
    return mix(float(0.92), float(.49), smoothstep(WL+.4, WL, p.y));
  })();
  const ground = new THREE.Mesh(g, m); ground.name = 'gardenArrivalGround'; ground.receiveShadow = true;
  stoneBuilders?.vegetation?.(g);
  // Two interlocking, asymmetrical promontories. Keep a channel between
  // them for the farther islands, and the whole skirt submerged.
  const rx = low?92:154, rz = low?8:11, rPos=[],rGw=[],rSh=[],rIdx=[];
  for(let layer=0;layer<2;layer++){
    const start=rGw.length;
    for(let k=0;k<=rz;k++){
      const t=k/rz,arch=Math.sin(Math.PI*Math.pow(t,layer?.81:.66));
      for(let i=0;i<=rx;i++){
        const u=i/rx*2-1,x=148*u;
        const z=-33-(layer?43:0)-t*(layer?62:51)-(6*Math.sin(.10*x+layer)+3.6*fbm2(x*.077,layer,3));
        const hump=(x0,spread,height)=>height*Math.exp(-((x-x0)**2)/(spread*spread));
        const profile=layer?hump(-56,28,12.4)+hump(24,24,7)+hump(63,22,9.8):
          hump(-69,23,10.7)+hump(-34,15,5.7)+hump(45,17,5.3)+hump(88,28,10.6);
        const shoulder=fbm2(x*.082+layer*2.6,z*.086,3);
        const rise=arch*profile*(1+.39*shoulder+.12*vnoise(x*.6,z*.58));
        // The offshore ocean sits at −5.05 ± 0.179 m. Bury the skirt in it.
        const y=WL-1.6+rise-4*(1-sstep(.35,2.3,rise));
        rPos.push(x,y,z);rGw.push(0);rSh.push(8);
        if(k===rz||i===rx)continue;
        const a=start+k*(rx+1)+i,b=a+rx+1;
        rIdx.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  rg.setAttribute('aGarden', new THREE.Float32BufferAttribute(rGw, 1));
  rg.setAttribute('aShore', new THREE.Float32BufferAttribute(rSh, 1));
  rg.setIndex(rIdx); rg.computeVertexNormals();
  const ridgeMesh = new THREE.Mesh(rg, m); ridgeMesh.name = 'coastalHeadlandRidge'; ridgeMesh.receiveShadow = false;
  ground.add(ridgeMesh);
  return { ground, gardenColor, tris: (idx.length + rIdx.length) / 3 };
}

// ---------------------------------------------------------------- the planting (Garden Sandbox v3)
// the sandbox's foliage material: vertex colour with its warm lift of greens, wind that grows toward the leaf tips
// (uv.y carries each part's wind weight), and sun showing through the leaves when you look toward the sun
function floraMaterial(ru, bloom) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: bloom ? 0.54 : 0.72, metalness: 0, side: THREE.DoubleSide });
  const s = clamp(uv().y, 0.0, 1.2), i = s.mul(s);
  const n = positionLocal.x.mul(0.72).add(positionLocal.z.mul(0.54));
  const r = sin(time.mul(1.45).add(n)).mul(0.65).add(sin(time.mul(2.95).add(n.mul(1.85))).mul(0.35));
  const a = float(0.02).add(r.mul(0.055)).mul(i), l = float(0.015).add(cos(time.mul(1.2).add(n.mul(1.3))).mul(0.038)).mul(i), c = abs(r).mul(-0.012).mul(i);
  m.positionNode = positionLocal.add(vec3(a, c, l));
  const u = attribute('color', 'vec3'), h = max(u.g.sub(max(u.r, u.b)), 0.0);
  const col = vec3(u.r.add(h.mul(0.14)), u.g, u.b.mul(float(1.0).sub(h.mul(0.08))));
  m.colorNode = bloom ? col : col.mul(vec3(1.09,1.04,1.13));
  const V = normalize(cameraPosition.sub(positionWorld)), g = pow(max(dot(V, ru.sunDir.negate()), 0.0), 3.0);
  m.emissiveNode = col.mul(vec3(1.12, 1.02, 0.72)).mul(g.add(bloom ? .02 : .19)).mul(smoothstep(0.08, .78, s)).mul(bloom ? .34 : .31).mul(ru.day);
  return m;
}

// layers by distance from the path; drifts of one species, as the sandbox's mixes plant them
const LAYERS = {
  edge: ['oioi', 'carex', 'harakeke', 'carex', 'oioi', 'libertia', 'toetoe', 'dianella'],
  front: ['rengarenga', 'rengarenga', 'libertia', 'carex', 'chatham-fmn', 'dianella', 'hebe'],
  mid: ['hebe', 'harakeke', 'toetoe', 'red-tussock', 'hebe', 'manuka', 'kakabeak', 'dianella'],
  back: ['nikau', 'manuka', 'hebe', 'manuka', 'ti-kouka', 'harakeke', 'kowhai', 'pohutukawa'],
};
// A low, spreading carpet underneath the taller fans. The whole rosette
// shares the existing wind/foliage material and the same bloom culling.
function coastalVerge(group, groundFn, material, low) {
  const p=[],rgb=[],uvs=[],index=[];
  let seed=8034;
  const rnd=()=>((seed= Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const v=(x,y,z,hue,lit,u,flex)=>{
    p.push(x,y,z);rgb.push(hue.r*lit,hue.g*lit,hue.b*lit);uvs.push(u,flex);
  };
  const hues=[0x627448,0x738749,0x81905d,0x617f55].map(c=>new THREE.Color(c));
  for(let j=0;j<(low?11:16);j++){
    const a=j*2.39996+.27*rnd(),dx=Math.cos(a),dz=Math.sin(a),age=Math.sqrt(rnd());
    const reach=.073+.168*age, lift=.074+.072*(1-age), fold=.012+.011*rnd();
    const hue=hues[j%4],bias=.84+.32*rnd(),twist=(rnd()-.5)*.027;
    let last;
    for(let k=0;k<=3;k++){
      const t=k/3, r=reach*t, height=lift*Math.sin(1.47*t)+.043*Math.sin(t*Math.PI);
      const w=[.003,.019,.039,.007][k]*(.89+.17*age);
      const base=p.length/3;
      for(let s=-1;s<=1;s++){
        const across=w*s, rolled=twist*t*s+(s?0:fold*Math.sin(t*3.14));
        v(dx*r-dz*across,height+rolled,dz*r+dx*across,hue,bias*(.32+.75*t)*(s?1:1.21),.5+.5*s,t*.39);
      }
      if(k) for(let i=0;i<2;i++) index.push(last+i,last+i+1,base+i,base+i,last+i+1,base+i+1);
      last=base;
    }
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,data,n] of [['position',p,3],['color',rgb,3],['uv',uvs,2]])geo.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
  geo.setIndex(index);geo.computeVertexNormals();
  const drifts=low?15:24,plants=low?4:6;
  const mesh=new THREE.InstancedMesh(geo,material,drifts*plants*2);
  const pose=new THREE.Object3D();let n=0;
  for(const side of [-1,1]) for(let i=0;i<drifts;i++){
    const z0=11.9+(i+rnd())*10.4/drifts, offset=.98+rnd()**1.8*1.87;
    for(let j=0;j<plants;j++){
      const z=z0+(rnd()-.5)*.93, x=pathX(z)+side*Math.max(.845,offset+(rnd()-.5)*.67);
      const y=groundFn(x,z);if(y<WL+.035)continue;
      pose.position.set(x,y-.026,z);pose.rotation.y=rnd()*6.283;
      const size=.83+.58*rnd();
      pose.scale.set(size,.82+.53*rnd(),size);
      pose.updateMatrix();mesh.setMatrixAt(n++,pose.matrix);
    }
  }
  mesh.name='sandbox-verge-0';mesh.count=n;mesh.frustumCulled=false;
  mesh.receiveShadow=true;mesh.castShadow=false;group.add(mesh);
  return {n,tris:index.length/3*n};
}

// Extend the stepping stones into a sheltered lookout. The profile rolls
// away either side of a tapering mown walk. Ground, grass and shelter plants
// share the existing foliage shader and one indexed draw, including the wind.
function coastalOutlook(group, material, low, groundFn) {
  let seed=1759;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,abs,max}=Math;
  const p=[],rgb=[],uvs=[],idx=[],colours=new Map();
  function v(x,y,z,c,k=1,s=0) {
    if(!colours.has(c)) colours.set(c,new THREE.Color(c));
    const a=colours.get(c), n=p.length/3;
    p.push(x,y,z); rgb.push(a.r*k,a.g*k,a.b*k); uvs.push(0,s);
    return n;
  }
  const quad=(a,b,c,d)=>idx.push(a,b,c,c,b,d);
  const centre=z=>pathX(z)-1.58*sstep(9,1,z)+1.95*sstep(1,-9,z);
  const width=z=>1.35+.41*sin(z*.56+1.7)+1.35*sstep(-4,-9,z);
  const margin=(x,z)=>abs(x-centre(z))-width(z);
  function height(x,z) {
    if(z>10.95) return groundFn(x,z)+.35;
    const damp=sstep(11,8.3,z);
    const crest=sstep(-.65,2.2,margin(x,z));
    const rise=.45+.15*sin(x*.75+z*.52)+.13*cos(z*.78-x*.63)+.11*vnoise(x*1.8,z*1.8);
    return .045 + damp*(.08+.026*sin(x+z*.7)+crest*rise) - .31*sstep(-9,-12,z);
  }
  // Irregular soil edge and short turf. Keep the top of each dune below
  // the sea horizon, except for the two off-axis shelter belts.
  const nx=low?42:59, nz=low?38:56;
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++) {
    const x=(i/nx-.5)*21, z=-11.6+22.48*j/nz;
    const rim=margin(x,z), grain=vnoise(x*2,z*2);
    const turf=rim+grain*.46<.17;
    const c=turf ? (grain>0?0x87914f:0x869457) : (grain>.18?0x566039:0x3b4b2e);
    const k=.79+.11*grain+.09*cos(z+x*.64)-.18*max(0,1-abs(rim-.1));
    const edge=sstep(9.4,10.5,abs(x))+.5*sstep(10.24,10.88,z);
    const n=v(x,height(x,z)-.53*edge,z,c,k);
    if(i&&j) quad(n-nx-2,n-1,n-nx-1,n);
  }
  function clump(x,z,r,h,c) {
    const y=height(x,z)-.075;
    const top=v(x,y+h*.77,z,c,.88,.22), base=v(x,y-.12,z,c,.28);
    for(let i=0;i<8;i++) {
      const a=.785398*i, radius=r*(.53+.22*rnd());
      const q=v(x+radius*cos(a),y+h*(.22+.27*rnd()),z+.8*radius*sin(a),c,.39+.48*rnd(),.11);
      const next=i===7?base+1:q+1;
      idx.push(q,top,next,base,q,next);
    }
    for(let i=0;i<(low?39:62);i++){
      const a=i*2.39996, f=Math.sqrt(rnd()), dx=cos(a),dz=sin(a);
      const xx=x+r*dx*f,zz=z+.76*r*dz*f, yy=y+h*(.8-.59*f*f);
      const q=v(xx,yy-.09,zz,c,.33,.13);
      v(xx+.15*dz,yy+.16,zz-.15*dx,c,.79,.28);
      v(xx+dx*.19,yy+.14+.22*rnd(),zz+dz*.19,c,1.4,.36);
      idx.push(q,q+1,q+2);
    }
  }
  function tuft(x,z,h,colour) {
    const y=height(x,z)-.042;
    for(let j=0;j<(low?7:11);j++) {
      const a=j*2.39996+2*rnd(), c=cos(a),s=sin(a);
      const radius=h*(.27+.86*rnd()), w=.012+.022*rnd();
      const lift=h*(.55+.43*rnd())-.55*radius;
      const q=v(x-.05*s,y,z+.05*c,colour,.22);
      v(x+.05*s,y,z-.05*c,colour,.3);
      const u=x+c*radius*.38, b=z+s*radius*.38;
      v(u-w*s,y+.79*lift+.36*radius,b+w*c,colour,.87,.19);
      v(u+w*s,y+.79*lift+.36*radius,b-w*c,colour,.63,.19);
      v(x+c*radius,y+lift,z+s*radius,colour,1.31,.48);
      quad(q,q+1,q+2,q+3);
      idx.push(q+2,q+3,q+4);
    }
  }
  const straw=[0xbda46a,0x9e753e,0x78813f,0x80844b,0x586636,0x96985a];
  for(const side of [-1,1]) {
    // Keep a view slot open between the curving shoulders of the bed.
    for(let j=0;j<(low?22:34);j++){
      const z=-8.3+17.9*rnd();
      const x=centre(z)+side*(width(z)+1.04+4.55*rnd());
      const h=.46+.75*sstep(2,6,abs(x))*(.65+.47*cos(.48*z+side))+.25*rnd();
      clump(x,z,.57+.63*rnd(),h,[0x4e633e,0x485937,0x637749,0x2c483c][j%4]);
    }
    for(let k=0;k<(low?65:101);k++) {
      const z=-8.6+18.97*rnd();
      const x=centre(z)+side*(width(z)-.07+Math.pow(rnd(),2)*4.1);
      tuft(x,z,.38+rnd()*.46,straw[(k+3)%straw.length]);
    }
    // Low groundcover near each stepping stone leaves room for the brush.
    for(let k=0;k<(low?52:90);k++) {
      const z=10.96+10.44*rnd(), x=pathX(z)+side*(.94+3.23*rnd());
      tuft(x,z,.16+.33*rnd(),straw[k%straw.length]);
    }
  }
  // Lower skirt along the sunlit bank. Irregularly spaced pockets fill
  // the gaps between the flax and the taller rounded forms behind.
  for(const side of [-1,1]) for(let k=0;k<12;k++){
    const z=3.35+6.4*rnd(),x=centre(z)+side*(width(z)+.82+2.78*rnd());
    clump(x,z,.34+.36*rnd(),.25+.29*rnd(),[0x76893d,0x395441,0x727842][k%3]);
  }
  const geo=new THREE.BufferGeometry();
  for(const [key,data,n] of [['position',p,3],['color',rgb,3],['uv',uvs,2]])geo.setAttribute(key,new THREE.Float32BufferAttribute(data,n));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);
  mesh.name='coastal-outlook';mesh.position.y=-.35;
  mesh.receiveShadow=true;
  group.add(mesh);
  return idx.length/3;
}

export function plantArrival({ group, groundFn, rig, low, rock, moss, grain }) {
  const noise1 = grain?.scalar || mx_noise_float;
  let seed = 977; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const spots = new Map(), taken = [];
  const cell = 0.5, grid = new Map(), key = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  const free = (x, z, rad) => {
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell), k = Math.ceil(1.6 / cell);
    for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) { const l = grid.get(`${cx + i},${cz + j}`); if (l) for (const [px, pz, pr] of l) if ((px - x) ** 2 + (pz - z) ** 2 < (pr + rad) ** 2) return false; }
    return true;
  };
  const put = (sp, x, z, scale) => {
    const f = FLORA[sp], rad = f.s * 0.3 * scale;
    if (!free(x, z, rad)) return false;
    const k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z, rad]);
    if (!spots.has(sp)) spots.set(sp, []);
    spots.get(sp).push([x, z, scale, r() * Math.PI * 2, r() < 0.5 ? 0 : 1]); taken.push(sp);
    return true;
  };
  const drift = (list, x, z, salt) => {
    const v = (fbm2(x * 0.22 + salt, z * 0.22 - salt, 2) + 1) * 0.5;
    const j = r() < 0.22 ? r() : v;
    return list[Math.min(list.length - 1, Math.floor(j * list.length))];
  };
  const tries = low ? 2000 : 5200, cap = low ? 92 : 520;
  // 1. along the dry upper beach & dune edge: rushes and flax firmly rooted on dry land (never floating in water)
  for (let t = 0; t < tries && taken.length < cap * 0.4; t++) {
    const x = -12.5 + r() * 25, zsh = shoreZ(x), d = 0.55 + r() * 2.3, z = zsh - d;
    if (Math.abs(x - pathX(zsh)) < 2.15) continue;
    const y = groundFn(x, z); if (y < WL + 0.14 || y > WL + 1.2) continue;
    const sp = d < 1.1 ? (r() < 0.55 ? 'oioi' : r() < 0.6 ? 'harakeke' : 'carex') : drift(LAYERS.edge, x, z, 1.3);
    put(sp, x, z, .71 + r() * .51);
  }
  // 2. the beds either side of the path, front to back, from the house garden's beds down to the shore
  for (let t = 0; t < tries * 2 && taken.length < cap; t++) {
    const z = 20.5 + r() * 14.5, x = -12 + r() * 24, zsh = shoreZ(x);
    if (z > zsh - 1.1) continue;
    const off = Math.abs(x - pathX(z)); if (off < 1.75) continue;
    const y = groundFn(x, z); if (y > 1.4) continue;
    const bank = off + 1.42 * fbm2(x * .29,z * .27,2);
    const layer = bank < 2.94 ? LAYERS.front : bank < 5.24 ? LAYERS.mid : LAYERS.back;
    const sp = drift(layer, x, z, layer === LAYERS.front ? 4.1 : layer === LAYERS.mid ? 8.7 : 13.3);
    // phones (0.7 M triangle budget): the lighter species only at the back
    if (low && ['kowhai', 'pohutukawa', 'manuka', 'kakabeak', 'puka', 'nikau'].includes(sp)) continue;
    const height = layer === LAYERS.back ? .82 : sp==='rengarenga' ? .56 : .72;
    put(sp, x, z, height + r() * .53);
  }
  // 3. low groundcover between them, so the bark mulch shows only in glimpses (desktop)
  if (!low) for (let t = 0; t < tries && taken.length < cap + 160; t++) {
    const z = 21 + r() * 13, x = -11.5 + r() * 23, zsh = shoreZ(x);
    if (z > zsh - 0.9 || Math.abs(x - pathX(z)) < 1.6) continue;
    if (groundFn(x, z) > 1.2) continue;
    put(drift(['carex', 'chatham-fmn', 'libertia', 'rengarenga', 'dianella'], x, z, 21.7), x, z, 0.85 + r() * 0.3);
  }
  // Fold the planting back towards the walk in three drifts. Leave
  // pockets between the taller plants clear for the garden brush.
  // Let the inlet remain visible above the flower bed. The palms sit
  // deeper in the shelter belt away from the walking line.
  put('toetoe',-2.01,15.96,.89);
  put('hebe',-2.81,13.95,1.04);
  for (const side of [-1,1]) {
    const edge=['carex','rengarenga','libertia','carex','libertia','rengarenga','carex','chatham-fmn'];
    for (let k=0;k<18;k++) {
      const z=11.52+k*.626+r()*.17;
      const x=pathX(z)+side*(1.12+r()*.25+.19*Math.sin(k*1.13+side));
      put(edge[(k+(side<0?2:0))%edge.length],x,z,.78+r()*.28);
      if (k%3===1) {
        const outer=pathX(z)+side*(1.72+r()*.20);
        const sp=['toetoe','harakeke','hebe','harakeke','hebe','toetoe'];
        put(sp[(Math.floor(k/3)+(side<0?2:0))%sp.length],outer,z+.32,.72+r()*.17);
      }
    }
  }
  // Repeat a small palette in uneven pockets behind the front ribbon.
  for (const side of [-1,1]) for(let i=0;i<(low?4:7);i++){
    const z=12.4+i*(low?2.22:1.34)+r()*.61;
    const x=pathX(z)+side*(2.05+1.11*r());
    const sp=['rengarenga','chatham-fmn','libertia','dianella'][(i+(side<0?1:0))%4];
    for(let j=0;j<(low?1:3);j++)put(sp,x+(r()-.5)*1.18,z+(r()-.5)*1.11,.73+r()*.38);
  }
  // build: per species, two sandbox variants, foliage and bloom as instanced meshes sharing one set of matrices
  const folMat = floraMaterial(rig.u, false), blmMat = floraMaterial(rig.u, true);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let tris = 0, count = 0;
  for (const [sp, list] of spots) {
    const f = FLORA[sp], vars = floraVariants(sp, 2);
    for (let v = 0; v < 2; v++) {
      const mine = list.filter((s) => s[4] === v); if (!mine.length) continue;
      const fg = vars[v].foliageGeo; fg.computeBoundingBox();
      // the sandbox draws a seven-year garden at about the size of its sheet; mature homepage planting stands a little taller
      const grow = Math.min(1.5, Math.max(1.0, f.h / Math.max(0.2, fg.boundingBox.max.y)));
      const meshes = [new THREE.InstancedMesh(fg, folMat, mine.length)];
      if (f.dec > (low ? 0.5 : 0.04)) {
        const l = Math.pow(f.dec, 0.65), bg = vars[v].bloomGeo.clone();
        bg.scale(0.45 + 0.55 * l, 0.25 + 0.75 * l, 0.45 + 0.55 * l); bg.computeBoundingSphere();
        meshes.push(new THREE.InstancedMesh(bg, blmMat, mine.length));
      }
      mine.forEach(([x, z, s, rot], k) => {
        const S = s * grow;
        m4.compose(pv.set(x, groundFn(x, z) - 0.085, z), q.setFromAxisAngle(up, rot), sc.set(S, S, S));
        for (const M of meshes) M.setMatrixAt(k, m4);
      });
      for (const M of meshes) {
        M.name = `sandbox-${sp}-${v}${M.material === blmMat ? '-bloom' : ''}`; M.receiveShadow = true; M.castShadow = false; M.frustumCulled = false;
        M.instanceMatrix.needsUpdate = true; group.add(M);
        tris += (M.geometry.index.count / 3) * mine.length;
      }
      count += mine.length;
    }
  }
  const cover=coastalVerge(group,groundFn,folMat,low);
  count+=cover.n;tris+=cover.tris;
  tris+=coastalOutlook(group,folMat,low,groundFn);
  // 4. Lightweight architectural coastal arrival (6 InstancedMeshes total, ~1k tris, zero dynamic lights):
  //    low Kwila timber jetty, honed stone retaining steps, boardwalk sleepers, bronze coastal bollards & basalt boulders
  const propsGroup = new THREE.Group(); propsGroup.name = 'coastal-arrival-craft';
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const addInstanced = (name, geo, mat, mats, cast = false) => {
    if (!mats.length) return;
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    im.name = name;
    mats.forEach((mm, idx) => im.setMatrixAt(idx, mm));
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = true; im.castShadow = cast && !low; im.frustumCulled = false;
    propsGroup.add(im);
    tris += ((geo.index ? geo.index.count : geo.attributes.position.count) / 3) * mats.length;
  };
  const composeM = (x, y, z, rx, ry, rz, sx, sy, sz) => {
    const mm = new THREE.Matrix4(), qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
    return mm.compose(new THREE.Vector3(x, y, z), qq, new THREE.Vector3(sx, sy, sz));
  };

  // A-D. The jetty, its concrete landing, the path boards and the bollard lights: world/waterfront.js (one draw)
  const wf = buildWaterfront({ groundFn, rig, wl: WL, pathX, low });
  propsGroup.add(wf.group); tris += wf.tris;

  // E. Jointed shore stone. Project the existing CC0 rock captures in
  // metres on all three axes so the flanks keep their grain. The damp
  // edge follows the water surface even when a stone is tilted or scaled.
  const { texture } = THREE.TSL;
  const basaltMat = new THREE.MeshStandardNodeMaterial({ roughness: .87, metalness: 0 });
  const weights = (n) => {
    const w = pow(abs(n),vec3(4));
    return w.div(w.x.add(w.y).add(w.z));
  };
  const tri = (tile,p,w) => texture(tile,p.zy).rgb.mul(w.x)
    .add(texture(tile,p.xz).rgb.mul(w.y)).add(texture(tile,p.xy).rgb.mul(w.z));
  const dry = (p) => smoothstep(WL+.017,WL+.235,p.y.add(noise1(p.mul(6)).mul(.085)));
  basaltMat.colorNode = Fn(() => {
    const p=positionWorld, n=normalWorld, w=weights(n);
    const coarse=noise1(p.mul(2.65)), fleck=noise1(p.mul(21.7));
    const surface=tri(rock.col,p.mul(.83),w);
    const grain = surface.mul(vec3(.52,.546,.553))
      .mul(coarse.mul(.34).add(fleck.mul(.18)).add(.94));
    const open = smoothstep(-.36,.86,n.y.add(coarse.mul(.25)));
    const cap = smoothstep(.12,.47,coarse.add(fleck.mul(.42)))
      .mul(smoothstep(.18,.74,n.y)).mul(dry(p));
    const lichen = low ? grain.mul(vec3(.96,1.08,.64)) : tri(moss.col,p.mul(.72),w).mul(.63);
    const sun = mix(grain,lichen,cap.mul(.76)).mul(open.mul(.39).add(.62));
    const c = sun.mul(dry(p).mul(.52).add(.48));
    const d = float(WL).sub(p.y);
    const lit = c.toVar();
    If(d.greaterThan(0), () => {
      const st = p.xz.mul(2.1);
      const ca = smoothstep(.56,.85,mx_worley_noise_float(vec3(st.x,st.y,time.mul(.32))));
      const through = c.mul(vec3(.54,.86,.8)).mul(ca.mul(.78).mul(rig.u.day).add(.98));
      const water = mix(vec3(.008,.036,.044),through,exp(d.mul(-1.45)));
      lit.assign(mix(c,water,smoothstep(0,.09,d)));
    });
    return lit;
  })();
  basaltMat.normalNode = Fn(() => {
    const p = positionWorld.mul(.83), n = normalWorld, w=weights(n);
    const tex = (uv) => texture(rock.nrm,uv).rg.mul(2).sub(1);
    const a=tex(p.zy), b=tex(p.xz), c=tex(p.xy);
    const relief=vec3(0,a.y,a.x).mul(w.x).add(vec3(b.x,0,b.y).mul(w.y))
      .add(vec3(c.x,c.y,0).mul(w.z));
    const tangent=relief.sub(n.mul(dot(n,relief)));
    return transformNormalToView(normalize(n.add(tangent.mul(1.38))));
  })();
  basaltMat.roughnessNode = Fn(() => clamp(dry(positionWorld).mul(.36).add(.51)
    .add(noise1(positionWorld.mul(8.2)).mul(.095)),.43,.98))();

  // Separate outcrops, each with its own bedding angle and an apron of
  // smaller fragments on the seaward side. Keep the ladder approach clear.
  const bGeos = [307,331,359,503].map((sd)=>makeRockGeometry(sd,low?5:10).scale(.72,.72,.72));
  const boulderSpots = [
    [-2.96,32.75,1.38],[-4.02,32.36,.82],[-5.66,33.97,1.03],[-7.95,32.19,1.68],
    [-10.54,32.75,1.55],[-9.32,34.86,1.19],[-7.00,32.35,.66],
    [3.03,32.94,1.07],[3.79,32.46,.76],[5.63,33.31,1.44],[6.87,33.23,1.12],
    [8.85,31.83,1.58],[11.2,33.2,1.88],[9.46,34.86,1.21]
  ];
  const bits=[];
  const seat=(x,z,s,angle,small=false)=>{
    const wide = s*(.91+r()*.31), height=s*(small?.62+r()*.42:.78+r()*.27);
    return composeM(x,groundFn(x,z)-.086*height,z,(r()-.5)*.33,angle,(r()-.5)*.37,
      wide,height,s*(.72+r()*.34));
  };
  const blocks=boulderSpots.map(([x,z,s])=>{
    const angle=r()*Math.PI;
    const block=seat(x,z,s,angle);
    for(let i=0;i<(low?3:7);i++){
      const a=(r()-.08)*Math.PI*1.15, off=(.46+r()*.68)*s;
      const bx=x+Math.cos(a)*off, bz=z+Math.sin(a)*off;
      if(Math.abs(bx-pathX(bz))<2.08 || bz>35.5)continue;
      bits.push(seat(bx,bz,s*(.095+.287*r()**2),angle+(r()-.5)*1.75,true));
    }
    return block;
  });
  bGeos.forEach((g,i)=>addInstanced('coastal-basalt-boulders'+(i||''),g,basaltMat,
    blocks.filter((_,k)=> k%bGeos.length===i),!low));
  addInstanced('basalt-shingle',makeRockGeometry(703,low?1:2),basaltMat,bits,false);

  group.add(propsGroup);
  return { count, tris, species: [...spots.keys()] };
}

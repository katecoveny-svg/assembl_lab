import * as THREE from '../pavilion/vendor/three.webgpu.min.js';
import { GLTFLoader } from '../pavilion/vendor/GLTFLoader.js';

const {
  Fn, vec2, vec3, float, sin, cos, pow, mix, clamp, smoothstep, exp, max, dot,
  normalize, positionLocal, positionWorld, normalWorld, cameraPosition,
  mx_noise_float, texture, uv, time
} = THREE.TSL;

// Nachat's CC0 aquarium assets, vendored on the homepage (agency-home/aquarium/nachat/CREDIT.md)
const AQ_BASE = '/aquarium/nachat/';
const TAU = Math.PI * 2;
// Underwater light loss: the tank sits in a sunlit room, so everything inside is tinted and dimmed like real water
const WATER_TINT = [0.34, 0.47, 0.46];

// Physical optical Hessian-determinant caustics (brightness = 1 / sqrt(det(I - d * H)^2 + eps))
const CAUSTIC_WAVES = (() => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const list = Array.from({ length: 9 }, (_, i) => {
    const turn = rnd() * TAU;
    const k = 1.4 + 3.8 * Math.pow(i / 8, 1.25);
    const kx = Math.round(Math.cos(turn) * k) || 1;
    const ky = Math.round(Math.sin(turn) * k);
    const kk = Math.hypot(kx, ky);
    return { kx, ky, a: Math.pow(kk, -1.55), speed: (0.42 + 0.36 * Math.sqrt(kk)) * (rnd() < 0.5 ? -1 : 1), at: rnd() * TAU };
  });
  const rms = Math.sqrt(list.reduce((s, w) => s + 0.5 * Math.pow(w.a * (w.kx * w.kx + w.ky * w.ky), 2), 0));
  return list.map(w => ({ ...w, wA: w.a / rms }));
})();

export function opticalCausticNode(xz, tileScale = 1.15, focusDepth = 0.85) {
  const p = xz.div(tileScale);
  let xx = float(0), yy = float(0), xy = float(0);
  for (const w of CAUSTIC_WAVES) {
    const s = sin(p.x.mul(w.kx * TAU).add(p.y.mul(w.ky * TAU)).add(time.mul(w.speed)).add(w.at)).mul(w.wA);
    xx = xx.add(s.mul(w.kx * w.kx));
    yy = yy.add(s.mul(w.ky * w.ky));
    xy = xy.add(s.mul(w.kx * w.ky));
  }
  const d = float(focusDepth);
  const area = float(1).sub(xx.mul(d)).mul(float(1).sub(yy.mul(d))).sub(xy.mul(xy).mul(d).mul(d));
  return float(1).div(area.mul(area).add(0.045).sqrt()).min(5.5);
}

function makeSwimmingFishMaterial(srcMat, lengthMeters, phaseVal, freqVal, ampVal, tintHex = 0xffffff, iriTint = null) {
  const mat = new THREE.MeshStandardNodeMaterial({
    map: srcMat.map || null,
    normalMap: srcMat.normalMap || null,
    roughnessMap: srcMat.roughnessMap || null,
    color: srcMat.color ? srcMat.color.clone().multiply(new THREE.Color(tintHex)) : new THREE.Color(tintHex),
    roughness: 0.22,
    metalness: 0.18,
    alphaTest: 0.08,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide
  });
  const p = positionLocal;
  const invLen = float(1.0 / Math.max(0.01, lengthMeters));
  const bodyT = p.x.mul(invLen).negate().add(0.5).clamp(0.0, 1.0);
  const tailWeight = pow(bodyT, 1.85);
  const wave = sin(time.mul(freqVal).add(phaseVal).sub(bodyT.mul(5.8))).mul(ampVal).mul(tailWeight);
  mat.positionNode = p.add(vec3(0.0, 0.0, wave));
  if (iriTint) {
    const vDir = normalize(cameraPosition.sub(positionWorld));
    const fres = pow(float(1.0).sub(max(dot(normalWorld, vDir), 0.0)), 3.2);
    mat.emissiveNode = vec3(iriTint[0], iriTint[1], iriTint[2]).mul(fres.mul(0.32).add(0.04));
  }
  return mat;
}

export async function buildPhotorealAquarium(parentGroup, position) {
  const group = new THREE.Group();
  group.name = 'showcase-aquarium';
  group.position.copy(position);
  parentGroup.add(group);

  const W = 2.85, H = 1.18, D = 0.72;
  const texLoader = new THREE.TextureLoader();
  texLoader.setCrossOrigin('anonymous');
  const gltfLoader = new GLTFLoader();
  gltfLoader.setCrossOrigin('anonymous');

  const loadTex = (rel, srgb = true, repX = 1, repY = 1) => {
    const t = texLoader.load(AQ_BASE + rel);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  // Architectural matte-black recessed rimless bezel + subtle interior silicone seams
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.32, metalness: 0.82 });
  const bezelT = 0.052;
  const addFrame = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
    m.position.set(x, y, z);
    group.add(m);
  };
  addFrame(W + bezelT * 2, bezelT, D + 0.08, 0, H / 2 + bezelT / 2, 0);
  addFrame(W + bezelT * 2, bezelT, D + 0.08, 0, -H / 2 - bezelT / 2, 0);
  addFrame(bezelT, H, D + 0.08, -W / 2 - bezelT / 2, 0, 0);
  addFrame(bezelT, H, D + 0.08, W / 2 + bezelT / 2, 0, 0);

  // Dark deep-blue Beer-Lambert backlit nature-aquarium water volume (deep oceanic navy, zero cartoon cyan)
  const backMat = new THREE.MeshBasicNodeMaterial();
  backMat.colorNode = Fn(() => {
    const buv = uv();
    const waterDepth = float(1.0).sub(buv.y).mul(4.5);
    const beer = exp(vec3(0.46, 0.20, 0.08).mul(waterDepth).negate());
    const baseDepthCol = mix(vec3(0.02, 0.07, 0.08), vec3(0.10, 0.26, 0.27), smoothstep(0.05, 0.95, buv.y)).mul(beer.mul(0.5).add(0.5));
    // Soft ADA backlit mist glow behind the scape horizon
    const glow = exp(buv.y.sub(0.58).mul(buv.y.sub(0.58)).mul(-7.5)).mul(0.08);
    const shaftWeb = opticalCausticNode(vec2(buv.x.mul(2.4), buv.y.mul(0.30)), 1.48, 0.70).div(5.5);
    const shafts = shaftWeb.mul(smoothstep(0.18, 1.0, buv.y)).mul(0.18);
    return baseDepthCol.add(vec3(0.16, 0.30, 0.28).mul(shafts.add(glow)));
  })();
  const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), backMat);
  backPlane.position.set(0, 0, -D / 2 + 0.015);
  group.add(backPlane);

  const sideMat = new THREE.MeshBasicMaterial({ color: 0x02060e });
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), sideMat);
    side.position.set(s * (W / 2 - 0.008), 0, 0);
    side.rotation.y = -s * Math.PI / 2;
    group.add(side);
  }

  // Real Rippling Water Surface Meniscus with Total-Internal-Reflection Specular Shimmer
  const surfMat = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  surfMat.positionNode = Fn(() => {
    const spw = positionWorld;
    const w1 = sin(spw.x.mul(14.0).add(time.mul(2.5))).mul(0.0045);
    const w2 = cos(spw.z.mul(18.0).sub(spw.x.mul(9.0)).add(time.mul(3.1))).mul(0.0032);
    return positionLocal.add(vec3(0, 0, w1.add(w2)));
  })();
  surfMat.colorNode = Fn(() => {
    const sCaust = opticalCausticNode(positionWorld.xz, 0.68, 0.82).div(5.5);
    return mix(vec3(0.03, 0.08, 0.17), vec3(0.72, 0.86, 0.98), pow(sCaust, 1.15));
  })();
  surfMat.opacityNode = Fn(() => {
    const sCaust = opticalCausticNode(positionWorld.xz, 0.68, 0.82).div(5.5);
    return clamp(float(0.30).add(sCaust.mul(0.46)), 0.24, 0.78);
  })();
  const waterTop = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, D - 0.02, 48, 16), surfMat);
  waterTop.rotation.x = Math.PI / 2;
  waterTop.position.set(0, H / 2 - 0.040, 0);
  group.add(waterTop);

  // Sculpted ADA Cosmetic Sand + Aquasoil Substrate with Crisp Optical Caustics
  const sandTex = loadTex('aquarium/sand_top.webp', true, 5, 2.5);
  const sandHeight = (x, z) => {
    const backSlope = z < 0.05 ? (0.05 - z) * 0.22 : 0;
    const leftMound = Math.exp(-((x + 0.72) ** 2) * 2.2 - ((z + 0.08) ** 2) * 5.0) * 0.11;
    const rightMound = Math.exp(-((x - 0.92) ** 2) * 2.8 - ((z + 0.10) ** 2) * 5.5) * 0.09;
    return Math.sin(x * 3.4 + 0.8) * 0.016 + Math.cos(z * 6.2) * 0.010 + backSlope + leftMound + rightMound;
  };
  const sandGeo = new THREE.PlaneGeometry(W - 0.02, D - 0.02, 56, 24);
  sandGeo.rotateX(-Math.PI / 2);
  const sp = sandGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) sp.setY(i, sandHeight(sp.getX(i), sp.getZ(i)));
  sandGeo.computeVertexNormals();
  const sandMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.94, envMapIntensity: 0.08 });
  {
    const pz = positionLocal.z, px = positionLocal.x;
    const centre = sin(pz.mul(4.0).add(0.6)).mul(0.13).add(0.06);
    const half = clamp(pz.add(0.30).div(0.62), 0.0, 1.0).mul(0.10).add(0.05);
    const pathM = float(1.0).sub(smoothstep(half.mul(0.75), half.mul(1.12), px.sub(centre).abs()));
    const grain = texture(sandTex, uv()).rgb;
    const soil = vec3(0.09, 0.07, 0.05).mul(mx_noise_float(positionLocal.mul(120.0)).mul(0.3).add(0.85));
    const white = vec3(0.70, 0.68, 0.62).mul(grain.r.mul(0.25).add(0.80));
    sandMat.colorNode = mix(soil, white, pathM).mul(vec3(...WATER_TINT)).mul(1.4);
  }
  const sandCaust = opticalCausticNode(positionWorld.xz, 0.62, 0.90).sub(0.82).max(0.0).div(4.4);
  sandMat.emissiveNode = vec3(0.24, 0.42, 0.50).mul(sandCaust).mul(0.30);
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.position.set(0, -H / 2 + 0.048, 0);
  group.add(sand);

  // === IWAGUMI HARDSCAPE: tall layered Seiryu stones (Amano style) ===
  const hash3 = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
  const vnoise = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
    const sm = (t) => t * t * (3 - 2 * t), ux = sm(fx), uy = sm(fy), uz = sm(fz);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), ux), l(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), ux), uy),
             l(l(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), ux), l(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), ux), uy), uz) * 2 - 1;
  };
  const rockMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0.0, envMapIntensity: 0.12 });
  {
    const pl = positionLocal;
    const strata = sin(pl.y.mul(90.0).add(mx_noise_float(pl.mul(6.0)).mul(3.0))).mul(0.5).add(0.5);
    const blotch = mx_noise_float(pl.mul(9.0)).mul(0.5).add(0.5);
    const grit = mx_noise_float(pl.mul(70.0)).mul(0.5).add(0.5);
    const baseGrey = mix(vec3(0.11, 0.12, 0.13), vec3(0.30, 0.31, 0.31), blotch);
    const layered = baseGrey.mul(mix(float(0.84), float(1.04), smoothstep(0.2, 0.8, strata))).mul(grit.mul(0.22).add(0.86));
    const topW = smoothstep(0.55, 0.95, normalWorld.y);
    // faint algae/moss film collects on upward faces near the base
    const film = topW.mul(smoothstep(0.35, 0.0, pl.y)).mul(0.45);
    rockMat.colorNode = mix(layered, vec3(0.16, 0.26, 0.12), film).mul(vec3(...WATER_TINT));
    const rc = opticalCausticNode(positionWorld.xz, 0.55, 0.90).sub(0.82).max(0.0).div(4.6);
    rockMat.emissiveNode = vec3(0.20, 0.34, 0.40).mul(rc).mul(topW.mul(0.9).add(0.12));
  }
  const rockObstacles = [];
  function buildSeiryuStone(rx, rz, height, width, depth, rotY, lean, seed) {
    const geo = new THREE.SphereGeometry(1, 40, 28);
    const pos = geo.attributes.position;
    // cleavage planes: random tilted cuts give the crisp broken faces of real seiryu
    const cuts = [];
    for (let c = 0; c < 4; c++) { const a = seed * 2.3 + c * 1.9; cuts.push({ n: new THREE.Vector3(Math.cos(a), 0.35 + 0.5 * Math.sin(seed + c), Math.sin(a)).normalize(), d: 0.32 + 0.28 * Math.abs(Math.sin(seed * 3.1 + c)) }); }
    const tv = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const h = (y + 1) * 0.5;                                   // 0 base .. 1 summit
      const taper = Math.pow(1 - h, 0.55) * 0.92 + 0.08;          // pointed, jagged summit
      const facets = 1 + 0.38 * vnoise(x * 1.3 + seed, y * 1.1, z * 1.3) + 0.12 * vnoise(x * 3.5, y * 3 + seed, z * 3.5) + 0.08 * Math.sign(vnoise(x * 4 + seed, y * 3, z * 4)) * Math.abs(vnoise(x * 6, y * 5 + seed, z * 6));
      const ledge = 1 - 0.07 * Math.abs(Math.sin(h * 19 + vnoise(x * 3, seed, z * 3) * 2.5));   // horizontal strata ledges
      const r = taper * facets * ledge;
      tv.set(x * r, y, z * r);
      for (const c of cuts) { const k = tv.dot(c.n) - c.d; if (k > 0) tv.addScaledVector(c.n, -k); }
      const hh = Math.max(0, (tv.y + 1) * 0.5), yy = hh * height;
      // peak pulled off-centre for an asymmetric, wind-carved silhouette
      pos.setXYZ(i, tv.x * width + yy * lean + hh * hh * width * 0.35 * Math.sin(seed), yy, tv.z * depth + hh * hh * depth * 0.3 * Math.cos(seed));
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rockMat);
    m.position.set(rx, -H / 2 + 0.03 + sandHeight(rx, rz), rz);
    m.rotation.y = rotY;
    group.add(m);
    rockObstacles.push({ x: rx, y: -H / 2 + height * 0.5, z: rz, r: Math.max(width, depth) * 1.1, top: height });
  }
  // Oyaishi (main), Fukuishi, Soeishi and Suteishi on the golden third, tall back to front
  buildSeiryuStone(-0.62, -0.10, 0.78, 0.26, 0.17, 0.3, 0.10, 1.7);
  buildSeiryuStone(-0.24, -0.02, 0.46, 0.18, 0.13, -0.5, -0.05, 4.3);
  buildSeiryuStone(-0.94, 0.06, 0.32, 0.16, 0.12, 0.9, 0.12, 8.9);
  buildSeiryuStone(0.62, -0.14, 0.56, 0.20, 0.15, -0.3, -0.12, 7.1);
  buildSeiryuStone(0.90, 0.02, 0.28, 0.14, 0.11, 0.6, 0.05, 11.4);
  buildSeiryuStone(0.30, 0.14, 0.12, 0.10, 0.08, 1.4, 0.0, 13.2);
  buildSeiryuStone(-0.44, 0.20, 0.10, 0.09, 0.07, 2.1, 0.0, 17.5);

  // Fine spider-wood twigs reaching from behind the main stone
  const woodMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0.0 });
  woodMat.colorNode = mix(vec3(0.10, 0.07, 0.05), vec3(0.26, 0.19, 0.13), mx_noise_float(positionLocal.mul(vec3(40.0, 6.0, 40.0))).mul(0.5).add(0.5)).mul(vec3(...WATER_TINT));
  function addDriftwoodBranch(pts, r0, r1) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, (r0 + r1) * 0.4, 6, false), woodMat));
  }
  const by = -H / 2 + 0.10;
  let wSeed = 77; const wr = () => ((wSeed = (wSeed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 7; i++) {
    const x0 = -0.75 + wr() * 0.25, z0 = -0.24;
    const ang = -0.9 + i * 0.32 + (wr() - 0.5) * 0.2, len = 0.45 + wr() * 0.35;
    const p1 = new THREE.Vector3(x0 + Math.sin(ang) * len * 0.25 + (wr() - 0.5) * 0.12, by + Math.cos(ang) * len * 0.5, z0 + (wr() - 0.5) * 0.08);
    const p2 = new THREE.Vector3(x0 + Math.sin(ang) * len, by + Math.cos(ang) * len * 0.95 + 0.1, z0 + (wr() - 0.5) * 0.12);
    const pm = new THREE.Vector3().lerpVectors(p1, p2, 0.5).add(new THREE.Vector3((wr() - 0.5) * 0.1, 0.03, (wr() - 0.5) * 0.06));
    addDriftwoodBranch([new THREE.Vector3(x0, by, z0), p1, pm, p2], 0.012, 0.003);
  }

  // === PLANTS: dense carpet, white sand path, red rotala accent, green stem background ===
  const vD = new THREE.Object3D(), tmpC = new THREE.Color();
  let pSeed = 4021; const vrnd = () => ((pSeed = (pSeed * 16807) % 2147483647) - 1) / 2147483646;
  const pathCentre = (z) => 0.06 + 0.13 * Math.sin(z * 4.0 + 0.6);
  const pathHalf = (z) => 0.05 + 0.10 * THREE.MathUtils.clamp((z + 0.30) / 0.62, 0, 1);
  const onPath = (x, z) => Math.abs(x - pathCentre(z)) < pathHalf(z);
  const underRock = (x, z) => rockObstacles.some(r => Math.hypot(x - r.x, z - r.z) < r.r * 0.75);
  const sway = (amp) => Fn(() => {
    const h = positionLocal.y.max(0.0);
    const s = sin(time.mul(1.3).add(positionWorld.x.mul(4.0)).add(positionWorld.z.mul(2.5))).mul(h).mul(amp);
    return positionLocal.add(vec3(s, 0.0, s.mul(0.5)));
  })();

  // Carpet: thousands of short glossy blades (dwarf hairgrass / Monte Carlo mix)
  const bladeGeo = new THREE.PlaneGeometry(0.0055, 0.032, 1, 2); bladeGeo.translate(0, 0.016, 0);
  { const bp = bladeGeo.attributes.position; for (let i = 0; i < bp.count; i++) if (bp.getY(i) > 0.03) bp.setX(i, 0); }
  const carpetMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, side: THREE.DoubleSide });
  carpetMat.positionNode = sway(0.25);
  carpetMat.colorNode = vec3(...WATER_TINT).mul(1.15);
  const cc = opticalCausticNode(positionWorld.xz, 0.62, 0.90).sub(0.82).max(0.0).div(4.4);
  carpetMat.emissiveNode = vec3(0.10, 0.22, 0.08).mul(cc).add(vec3(0.02, 0.05, 0.01).mul(smoothstep(0.0, 0.045, positionLocal.y)));
  const carpetN = 14000, carpet = new THREE.InstancedMesh(bladeGeo, carpetMat, carpetN);
  let cn = 0;
  for (let tries = 0; tries < carpetN * 4 && cn < carpetN; tries++) {
    const x = (vrnd() - 0.5) * (W - 0.08), z = (vrnd() - 0.5) * (D - 0.10);
    if (onPath(x, z) || underRock(x, z)) continue;
    vD.position.set(x, -H / 2 + 0.045 + sandHeight(x, z), z);
    vD.rotation.set((vrnd() - 0.5) * 0.7, vrnd() * TAU, (vrnd() - 0.5) * 0.7);
    const back = (0.36 - z) / 0.72; vD.scale.set(1, 0.45 + vrnd() * 0.5 + back * 0.5, 1);
    vD.updateMatrix(); carpet.setMatrixAt(cn, vD.matrix);
    carpet.setColorAt(cn, tmpC.setHSL(0.28 + vrnd() * 0.05, 0.50 + vrnd() * 0.2, 0.10 + vrnd() * 0.10));
    cn++;
  }
  carpet.count = cn; carpet.instanceMatrix.needsUpdate = true; if (carpet.instanceColor) carpet.instanceColor.needsUpdate = true; group.add(carpet);

  // Stem plants: whorls of small leaves up thin stems; colour graded by height (green -> red for rotala)
  const leafGeo = new THREE.PlaneGeometry(0.016, 0.032, 1, 1); leafGeo.translate(0, 0.016, 0);
  const stemMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, side: THREE.DoubleSide });
  stemMat.positionNode = sway(0.10);
  stemMat.colorNode = vec3(...WATER_TINT).mul(1.5);
  function stemBush(cx, cz, spreadX, stems, hMin, hMax, colBase, colTop, maxLeaves) {
    const inst = new THREE.InstancedMesh(leafGeo, stemMat, maxLeaves);
    let n = 0;
    for (let s = 0; s < stems && n < maxLeaves; s++) {
      const sx = cx + (vrnd() - 0.5) * spreadX, sz = cz + (vrnd() - 0.5) * 0.10, sh = hMin + vrnd() * (hMax - hMin);
      const lean = (vrnd() - 0.5) * 0.12, y0 = -H / 2 + 0.04 + sandHeight(sx, sz);
      for (let k = 0; k < 26 && n < maxLeaves; k++) {
        const t = k / 25, y = y0 + t * sh;
        for (let w = 0; w < 3 && n < maxLeaves; w++) {
          const a = w * TAU / 3 + k * 0.9;
          vD.position.set(sx + lean * t, y, sz);
          vD.rotation.set(1.25 + (1 - t) * 0.3, a, 0);
          const sc = 0.7 + 0.5 * Math.sin(t * Math.PI * 0.9 + 0.2); vD.scale.set(sc, sc, sc);
          vD.updateMatrix(); inst.setMatrixAt(n, vD.matrix);
          inst.setColorAt(n, tmpC.copy(colBase).lerp(colTop, Math.pow(t, 1.4)).multiplyScalar(0.85 + vrnd() * 0.3));
          n++;
        }
      }
    }
    inst.count = n; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; group.add(inst);
  }
  stemBush(0.98, -0.24, 0.38, 40, 0.38, 0.62, new THREE.Color('#2f5a22'), new THREE.Color('#a8382a'), 3200);   // Rotala rotundifolia red accent
  stemBush(-1.08, -0.25, 0.42, 40, 0.45, 0.72, new THREE.Color('#1f441a'), new THREE.Color('#5c9a34'), 3200);  // green stem background
  stemBush(0.18, -0.29, 0.50, 26, 0.30, 0.50, new THREE.Color('#20461a'), new THREE.Color('#6fa53c'), 2100);   // soft mid-back fill

  // === REAL GLASS CO2 DIFFUSER & PEARLING MICRO-BUBBLE STREAM (from Amano Aquarium Studio) ===
  const diffGlass = new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, roughness: 0.06, transparent: true, opacity: 0.35, clearcoat: 1.0 });
  const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.045, 16), diffGlass);
  diffuser.position.set(1.24, -H / 2 + 0.15, -0.06); group.add(diffuser);
  const diffDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.008, 16), new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.9 }));
  diffDisc.position.set(1.24, -H / 2 + 0.172, -0.06); group.add(diffDisc);

  const vDummy = vD;
  const bubGeo = new THREE.SphereGeometry(0.0028, 6, 5);
  const bubMat = new THREE.MeshBasicMaterial({ color: 0xd4ecff, transparent: true, opacity: 0.42 });
  const bubCount = 68;
  const bubInst = new THREE.InstancedMesh(bubGeo, bubMat, bubCount);
  const bubbles = [];
  for (let i = 0; i < bubCount; i++) {
    const fromDiff = i < 42;
    const bx = fromDiff ? (1.24 + (vrnd() - 0.5) * 0.03) : (vrnd() * (W - 0.36) - (W - 0.36) / 2);
    const bz = fromDiff ? (-0.06 + (vrnd() - 0.5) * 0.03) : (vrnd() * (D - 0.24) - (D - 0.24) / 2);
    bubbles.push({ bx, bz, by0: vrnd(), speed: fromDiff ? (0.14 + vrnd() * 0.08) : (0.05 + vrnd() * 0.04), phase: vrnd() * TAU, sc: fromDiff ? (0.5 + vrnd() * 0.65) : (0.45 + vrnd() * 0.45), fromDiff });
  }
  bubInst.frustumCulled = false; group.add(bubInst);

  // Crisp 6500K ADA overhead aquascape LED lightbar + low-iron Starphire front glass
  const ledStrip = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.20, 0.055), new THREE.MeshBasicMaterial({ color: 0xe2f0ff }));
  ledStrip.rotation.x = Math.PI / 2; ledStrip.position.set(0, H / 2 - 0.014, 0.04); group.add(ledStrip);
  const tankLight = new THREE.PointLight(0xcfe6ee, 1.0, 3.8, 1.7); tankLight.position.set(-0.25, H / 2 - 0.12, 0.16); group.add(tankLight);
  const tankPlantLight = new THREE.PointLight(0xd8efe0, 0.8, 3.4, 1.7); tankPlantLight.position.set(0.68, H / 2 - 0.12, 0.14); group.add(tankPlantLight);
  // Low-iron front glass: faint room reflection streaks + brighter edges (fresnel at the bezel)
  const glassMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  glassMat.colorNode = vec3(0.92, 0.96, 1.0);
  glassMat.opacityNode = Fn(() => {
    const g = uv();
    const diag = g.x.mul(0.8).add(g.y);
    const streak = smoothstep(0.0, 0.05, diag.sub(0.95)).mul(float(1).sub(smoothstep(0.05, 0.16, diag.sub(0.95)))).mul(0.10);
    const streak2 = smoothstep(0.0, 0.02, diag.sub(1.22)).mul(float(1).sub(smoothstep(0.02, 0.06, diag.sub(1.22)))).mul(0.06);
    const edge = smoothstep(0.03, 0.0, g.x.min(g.y).min(float(1).sub(g.x)).min(float(1).sub(g.y))).mul(0.18);
    return streak.add(streak2).add(edge).add(0.015);
  })();
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glassMat);
  frontGlass.position.set(0, 0, D / 2); group.add(frontGlass);
  // Soft god rays from the light bar, drifting slowly
  const rayMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  rayMat.colorNode = vec3(0.55, 0.78, 0.72);
  rayMat.opacityNode = Fn(() => {
    const g = uv();
    const across = sin(g.x.mul(3.1416)).mul(sin(g.x.mul(9.0).add(time.mul(0.25))).mul(0.3).add(0.7));
    return across.mul(smoothstep(0.0, 0.9, g.y)).mul(0.07);
  })();
  for (let i = 0; i < 5; i++) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.22 + i * 0.03, H * 0.95), rayMat);
    ray.position.set(-1.0 + i * 0.5, 0.0, -0.05 + (i % 2) * 0.1);
    ray.rotation.z = 0.22; ray.rotation.y = (i % 2 ? 0.3 : -0.2);
    group.add(ray);
  }

  // === REALISTIC SCHOOLING FISH (112 Cardinal/Neon Tetras + 4 Natural Wild-Type Blue/Red-Turquoise Discus — ZERO toy orange!) ===
  const swimmers = [];
  let tetraInst = null;
  const tetraSchool = [];
  const tetraDummy = new THREE.Object3D();

  const loadFishGLB = async (rel) => {
    const gltf = await gltfLoader.loadAsync(AQ_BASE + rel);
    let mesh = null;
    gltf.scene.traverse((n) => { if (n.isMesh && !mesh) mesh = n; });
    return mesh;
  };
  try {
    const [cardinalMesh] = await Promise.all([loadFishGLB('fish/v2/cardinal_lo.glb')]);
    if (cardinalMesh) {
      const cardMat = makeSwimmingFishMaterial(cardinalMesh.material, 0.04, 0.0, 12.5, 0.004, 0xeef6ff, [0.10, 0.65, 1.0]);
      const count = 150;
      tetraInst = new THREE.InstancedMesh(cardinalMesh.geometry, cardMat, count);
      tetraInst.frustumCulled = false;
      group.add(tetraInst);
      let sSeed = 9187;
      const rnd = () => ((sSeed = (sSeed * 16807) % 2147483647) - 1) / 2147483646;
      for (let i = 0; i < count; i++) {
        const lag = rnd() * 0.8;
        // gaussian-ish ellipsoid cloud: dense core, loose edges, like a real tetra school
        const g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
        const spreadY = g() * 0.09;
        const spreadR = g() * 0.14;
        const spreadZ = g() * 0.09;
        const scale = 1.7 + rnd() * 0.3;
        tetraSchool.push({ lag, spreadY, spreadR, spreadZ, scale, bobPhase: rnd() * TAU });
      }
    }
  } catch (err) { console.warn('Aquarium fish GLB load issue:', err); }

  function update(t) {
    if (tetraInst && tetraSchool.length) {
      // One tight school following a slow wandering leader through the open water above the carpet
      const lead = (tt) => [Math.sin(tt * 0.19) * 0.78 + Math.sin(tt * 0.07) * 0.18, 0.06 + Math.sin(tt * 0.31 + 1.0) * 0.09, Math.sin(tt * 0.27) * 0.10];
      for (let i = 0; i < tetraSchool.length; i++) {
        const f = tetraSchool[i];
        const tt = t - f.lag * 0.9;
        const p0 = lead(tt), p1 = lead(tt + 0.05);
        let x = p0[0] + f.spreadR * 1.6, y = p0[1] + f.spreadY * 1.1 + Math.sin(t * 2.5 + f.bobPhase) * 0.006, z = p0[2] + f.spreadZ * 1.6;
        for (const ro of rockObstacles) {
          const top = -H / 2 + ro.top + 0.06;
          if (Math.hypot(x - ro.x, z - ro.z) < ro.r && y < top) y += (top - y) * 0.8;
        }
        const vx = p1[0] - p0[0], vz = p1[2] - p0[2], vy = p1[1] - p0[1];
        tetraDummy.position.set(x, y, z);
        tetraDummy.rotation.set(0, Math.atan2(-vz, vx), Math.atan2(vy, Math.hypot(vx, vz)) * 0.6);
        tetraDummy.scale.setScalar(f.scale);
        tetraDummy.updateMatrix();
        tetraInst.setMatrixAt(i, tetraDummy.matrix);
      }
      tetraInst.instanceMatrix.needsUpdate = true;
    }
    for (const s of swimmers) {
      const a = s.angle0 + t * s.speed * s.dir;
      const cx = s.cx || 0, cz = s.cz || 0;
      s.holder.position.set(cx + Math.cos(a) * s.rx, s.yBase + Math.sin(t * 1.05 + s.phase) * s.bobAmp, cz + Math.sin(a) * s.rz);
      const vx = -Math.sin(a) * s.rx * s.dir, vz = Math.cos(a) * s.rz * s.dir;
      s.holder.rotation.y = Math.atan2(-vz, vx);
    }
    for (let i = 0; i < bubCount; i++) {
      const b = bubbles[i];
      const yFrac = (b.by0 + t * b.speed) % 1.0;
      const driftX = b.fromDiff ? (-yFrac * 0.24 + Math.sin(t * 3.1 + b.phase) * 0.012) : (Math.sin(t * 2.0 + b.phase) * 0.014);
      vDummy.position.set(b.bx + driftX, -H / 2 + 0.17 + yFrac * (H - 0.22), b.bz + Math.cos(t * 2.6 + b.phase) * 0.010);
      vDummy.rotation.set(0, 0, 0);
      vDummy.scale.setScalar(b.sc * (0.65 + yFrac * 0.55));
      vDummy.updateMatrix(); bubInst.setMatrixAt(i, vDummy.matrix);
    }
    bubInst.instanceMatrix.needsUpdate = true;
  }
  update(0.6);
  return { group, update };
}

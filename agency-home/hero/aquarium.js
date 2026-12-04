import * as THREE from '../pavilion/vendor/three.webgpu.min.js';
import { GLTFLoader } from '../pavilion/vendor/GLTFLoader.js';

const {
  Fn, vec2, vec3, float, sin, cos, pow, mix, clamp, smoothstep, exp, max, dot,
  normalize, positionLocal, positionWorld, normalWorld, cameraPosition,
  mx_noise_float, texture, uv, time
} = THREE.TSL;

const AQ_BASE = 'https://' + 'cda-social.github.io/aquarium/';
const TAU = Math.PI * 2;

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
    const baseDepthCol = vec3(0.014, 0.048, 0.115).mul(beer).add(vec3(0.003, 0.009, 0.022));
    // Soft ADA backlit mist glow behind the scape horizon
    const glow = exp(buv.y.sub(0.58).mul(buv.y.sub(0.58)).mul(-7.5)).mul(0.08);
    const shaftWeb = opticalCausticNode(vec2(buv.x.mul(2.4), buv.y.mul(0.30)), 1.48, 0.70).div(5.5);
    const shafts = shaftWeb.mul(smoothstep(0.18, 1.0, buv.y)).mul(0.18);
    return baseDepthCol.add(vec3(0.10, 0.24, 0.42).mul(shafts.add(glow)));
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
  const sandMat = new THREE.MeshStandardNodeMaterial({ map: sandTex, color: 0x6a645a, roughness: 0.94, envMapIntensity: 0.08 });
  const sandCaust = opticalCausticNode(positionWorld.xz, 0.62, 0.90).sub(0.82).max(0.0).div(4.4);
  sandMat.emissiveNode = vec3(0.24, 0.42, 0.62).mul(sandCaust).mul(0.75);
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.position.set(0, -H / 2 + 0.048, 0);
  group.add(sand);

  // === HYPER-REALISTIC FACETED SEIRYU STONE HARDSCAPE (Sharp strata + quartz veins + 4-octave micro-pitting + crevice moss) ===
  const rockTopTex = loadTex('aquarium/rock_r0_top.webp', true, 2.2, 2.2);
  const rockFrontTex = loadTex('aquarium/rock_r0_front.webp', true, 2.2, 2.2);
  const rockMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.86, metalness: 0.05, envMapIntensity: 0.14 });
  const at = positionLocal.mul(3.8);
  const broad = mx_noise_float(at.mul(2.2));
  const mid = mx_noise_float(at.mul(9.6).add(11.0));
  const fine = mx_noise_float(at.mul(30.0).add(23.0));
  const grit = mx_noise_float(at.mul(78.0).add(5.0));
  const topW = smoothstep(0.26, 0.74, normalWorld.y);
  const photoRock = mix(texture(rockFrontTex, positionWorld.xy.mul(1.6)).rgb, texture(rockTopTex, positionWorld.xz.mul(1.5)).rgb, topW);
  const pitShade = smoothstep(-0.74, 0.22, mid.add(fine.mul(0.55))).mul(0.48).add(0.52).mul(grit.mul(0.18).add(1.0));
  // Subtle pale calcite/quartz veins characteristic of real Amano Seiryu stone
  const vein = smoothstep(0.86, 0.97, sin(positionLocal.x.mul(18.0).add(positionLocal.y.mul(12.0)).add(broad.mul(4.5))).abs());
  const greyStone = mix(vec3(0.14, 0.16, 0.18), photoRock.mul(vec3(0.82, 0.86, 0.90)), smoothstep(-0.55, 0.45, broad.add(mid.mul(0.35)))).mul(pitShade);
  const veinedStone = mix(greyStone, vec3(0.68, 0.71, 0.74), vein.mul(0.26));
  const creviceMoss = smoothstep(0.42, 0.88, normalWorld.y.add(broad.mul(0.30))).mul(0.24);
  rockMat.colorNode = mix(veinedStone, vec3(0.14, 0.28, 0.12), creviceMoss);
  const rockCaust = opticalCausticNode(positionWorld.xz, 0.62, 0.90).sub(0.82).max(0.0).div(4.8);
  rockMat.emissiveNode = vec3(0.16, 0.30, 0.46).mul(rockCaust).mul(topW.mul(0.82).add(0.10));

  const rockObstacles = [];
  function buildSeiryuStone(rx, ry, rz, sx, sy, sz, rotY, tiltZ, seed) {
    // Faceted angular rock geometry with diagonal cleavage planes (zero blobby potatoes!)
    const geo = new THREE.IcosahedronGeometry(1, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      // Angular ridge & cleavage stratification
      const ridge = 1.0 - Math.abs(Math.sin(x * 3.6 + y * 2.4 + seed)) * 0.24;
      const strata = Math.sin(y * 14.0 + x * 6.5 - z * 4.0 + seed) * 0.068;
      const chisel = Math.abs(Math.cos(x * 7.2 - z * 6.8 + seed * 1.4)) * 0.11;
      const micro = Math.sin(x * 22.0 + y * 19.0 + z * 17.0) * 0.025;
      // Taper slightly toward summit for authentic Iwagumi Oyaishi / Fukuishi peak silhouette
      const taper = y > 0 ? 1.0 - y * 0.28 : 1.0;
      const flatBot = y < -0.32 ? 0.42 : 1.0;
      const sc = ridge + strata - chisel + micro;
      pos.setXYZ(i, x * sx * sc * taper, y * sy * sc * flatBot, z * sz * sc * taper);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rockMat);
    m.position.set(rx, ry, rz);
    m.rotation.set(0, rotY, tiltZ);
    group.add(m);
    rockObstacles.push({ x: rx, y: ry, z: rz, r: Math.max(sx, sy, sz) * 0.85 });
  }
  // Golden-ratio Iwagumi composition: Oyaishi primary stone + Fukuishi secondary + Soeishi accents
  buildSeiryuStone(-0.74, -H / 2 + 0.25, -0.08, 0.56, 0.44, 0.24, 0.28, -0.22, 1.7);
  buildSeiryuStone(-0.24, -H / 2 + 0.15, -0.14, 0.34, 0.24, 0.19, -0.45, 0.18, 4.3);
  buildSeiryuStone(-1.08, -H / 2 + 0.13, 0.06, 0.26, 0.17, 0.15, 0.65, -0.14, 8.9);
  buildSeiryuStone(0.88, -H / 2 + 0.21, -0.12, 0.44, 0.32, 0.22, -0.32, 0.26, 7.1);
  buildSeiryuStone(0.46, -H / 2 + 0.11, 0.04, 0.22, 0.14, 0.14, 0.52, -0.10, 11.4);

  // === ORGANIC BRANCHING MANZANITA / SPIDER DRIFTWOOD (arching naturally from the Seiryu stone) ===
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.86, metalness: 0.02 });
  function addDriftwoodBranch(pts, r0, r1) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const rings = 20, sides = 8, frames = curve.computeFrenetFrames(rings, false);
    const pos = [], idx = [];
    for (let i = 0; i <= rings; i++) {
      const f = i / rings, c = curve.getPointAt(f), r = THREE.MathUtils.lerp(r0, r1, Math.pow(f, 0.8));
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * TAU;
        const rad = frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
        const v = c.clone().addScaledVector(rad, r * (1 + 0.12 * Math.sin(a * 3 + f * 8)));
        pos.push(v.x, v.y, v.z);
        if (i < rings && j < sides) { const a0 = i * (sides + 1) + j, b0 = a0 + sides + 1; idx.push(a0, b0 + 1, b0, a0, a0 + 1, b0 + 1); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, woodMat));
  }
  const baseY = -H / 2 + 0.12;
  addDriftwoodBranch([new THREE.Vector3(-0.92, baseY, -0.14), new THREE.Vector3(-0.56, baseY + 0.34, -0.06), new THREE.Vector3(-0.08, baseY + 0.54, -0.02), new THREE.Vector3(0.36, baseY + 0.64, -0.08)], 0.042, 0.008);
  addDriftwoodBranch([new THREE.Vector3(-0.52, baseY + 0.32, -0.06), new THREE.Vector3(-0.22, baseY + 0.56, 0.04), new THREE.Vector3(0.08, baseY + 0.72, 0.08)], 0.026, 0.006);
  addDriftwoodBranch([new THREE.Vector3(-0.74, baseY + 0.24, -0.10), new THREE.Vector3(-0.98, baseY + 0.48, -0.04), new THREE.Vector3(-1.18, baseY + 0.66, 0.02)], 0.024, 0.006);
  addDriftwoodBranch([new THREE.Vector3(0.92, baseY + 0.08, -0.16), new THREE.Vector3(0.68, baseY + 0.34, -0.10), new THREE.Vector3(0.42, baseY + 0.48, -0.05)], 0.030, 0.007);

  // === REAL AQUASCAPE FLORA: Amazon Swords + Undulating Vallisneria + Hairgrass Carpet ===
  const swordTex = loadTex('plants/sword_leaf.webp', true, 1, 1);
  const swordNorm = loadTex('plants/sword_leaf_n.webp', false, 1, 1);
  swordTex.wrapS = swordTex.wrapT = THREE.ClampToEdgeWrapping;
  swordNorm.wrapS = swordNorm.wrapT = THREE.ClampToEdgeWrapping;
  const swordMat = new THREE.MeshStandardNodeMaterial({
    map: swordTex, normalMap: swordNorm, normalScale: new THREE.Vector2(1.4, 1.4),
    color: 0x2f6a24, roughness: 0.42, metalness: 0.02, envMapIntensity: 0.14, side: THREE.DoubleSide
  });
  const leafSway = sin(time.mul(1.35).add(positionWorld.x.mul(3.0)).add(positionWorld.z.mul(2.1))).mul(positionLocal.y.max(0.0).mul(0.042));
  swordMat.positionNode = positionLocal.add(vec3(leafSway, 0.0, leafSway.mul(0.45)));
  const leafTop = smoothstep(0.10, 0.45, positionLocal.y);
  const leafCaust = opticalCausticNode(positionWorld.xz, 0.68, 0.82).sub(0.82).max(0.0).div(5.2);
  swordMat.emissiveNode = vec3(0.04, 0.15, 0.025).mul(leafTop.mul(0.42).add(0.10)).add(vec3(0.09, 0.25, 0.10).mul(leafCaust));

  function makeOrganicSwordLeaf(maxW, len, twistSign) {
    const geo = new THREE.PlaneGeometry(1, 1, 8, 20);
    const lp = geo.attributes.position, luv = geo.attributes.uv;
    for (let k = 0; k < lp.count; k++) {
      const u = luv.getX(k), v = luv.getY(k);
      const widthEnv = v < 0.24 ? 0.05 + (v / 0.24) * 0.045 : Math.pow(Math.sin(((v - 0.18) / 0.82) * Math.PI), 0.78);
      const x = (u - 0.5) * maxW * Math.max(0.022, widthEnv);
      const y = v * len * 0.88;
      const archZ = Math.pow(v, 1.75) * len * 0.46;
      const midrib = Math.abs(u - 0.5) * maxW * 0.22 * widthEnv;
      const waveEdge = Math.sin(v * 16.0 + u * 2.5) * 0.010 * Math.abs(u - 0.5) * widthEnv;
      const twistX = twistSign * Math.sin(v * 2.4) * 0.028 * v;
      lp.setXYZ(k, x + twistX, y, archZ + midrib + waveEdge);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function addSwordRosette(cx, cz, scale, leafCount) {
    const rGroup = new THREE.Group();
    rGroup.position.set(cx, -H / 2 + 0.04 + sandHeight(cx, cz), cz);
    for (let i = 0; i < leafCount; i++) {
      const ring = i < leafCount * 0.42 ? 0 : 1;
      const ang = (i / leafCount) * TAU + ring * 0.42;
      const lh = (0.38 + (i % 4) * 0.075 + ring * 0.075) * scale;
      const lw = lh * 0.21;
      const leaf = new THREE.Mesh(makeOrganicSwordLeaf(lw, lh, i % 2 ? 1 : -1), swordMat);
      leaf.rotation.y = ang;
      leaf.rotation.x = ring === 0 ? 0.10 + (i % 3) * 0.08 : 0.25 + (i % 3) * 0.13;
      rGroup.add(leaf);
    }
    group.add(rGroup);
  }
  addSwordRosette(0.58, -0.06, 1.04, 20);
  addSwordRosette(1.06, -0.14, 0.86, 16);
  addSwordRosette(-1.14, -0.18, 0.80, 14);

  // Undulating background Vallisneria ribbons + foreground Dwarf Hairgrass (Eleocharis) tufts
  const valGeo = new THREE.PlaneGeometry(0.018, 0.62, 1, 10);
  valGeo.translate(0, 0.31, 0);
  const valMat = new THREE.MeshStandardNodeMaterial({ color: 0x265c26, roughness: 0.46, side: THREE.DoubleSide });
  valMat.positionNode = Fn(() => {
    const h = clamp(positionLocal.y.div(0.62), 0.0, 1.0);
    const sway = sin(time.mul(1.8).add(positionWorld.x.mul(5.5)).sub(h.mul(3.2))).mul(h.mul(h).mul(0.085));
    return positionLocal.add(vec3(sway, float(0), sway.mul(0.35)));
  })();
  const valCount = 46;
  const valInst = new THREE.InstancedMesh(valGeo, valMat, valCount);
  const vDummy = new THREE.Object3D();
  let vSeed = 4021; const vrnd = () => ((vSeed = (vSeed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < valCount; i++) {
    const vx = i < 26 ? (-1.28 + vrnd() * 0.95) : (0.38 + vrnd() * 0.92);
    const vz = -0.27 + vrnd() * 0.11;
    vDummy.position.set(vx, -H / 2 + 0.04 + sandHeight(vx, vz), vz);
    vDummy.rotation.set((vrnd() - 0.5) * 0.15, vrnd() * TAU, (vrnd() - 0.5) * 0.18);
    vDummy.scale.set(0.8 + vrnd() * 0.5, 0.65 + vrnd() * 0.65, 1);
    vDummy.updateMatrix(); valInst.setMatrixAt(i, vDummy.matrix);
  }
  valInst.instanceMatrix.needsUpdate = true; group.add(valInst);

  // Fine foreground Dwarf Hairgrass tufts hugging the Seiryu stone bases
  const grassGeo = new THREE.ConeGeometry(0.004, 0.085, 3); grassGeo.translate(0, 0.042, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3a7a28, roughness: 0.72 });
  const gCount = 180, gInst = new THREE.InstancedMesh(grassGeo, grassMat, gCount);
  const tuftCenters = [[-0.95, 0.12], [-0.46, 0.08], [-0.14, 0.02], [0.42, 0.10], [0.76, 0.06], [1.14, 0.04]];
  for (let i = 0; i < gCount; i++) {
    const tc = tuftCenters[i % tuftCenters.length];
    const a = vrnd() * TAU, r = Math.sqrt(vrnd()) * 0.16;
    const gx = tc[0] + Math.cos(a) * r, gz = tc[1] + Math.sin(a) * r;
    vDummy.position.set(gx, -H / 2 + 0.045 + sandHeight(gx, gz), gz);
    vDummy.rotation.set((vrnd() - 0.5) * 0.55, vrnd() * TAU, (vrnd() - 0.5) * 0.55);
    vDummy.scale.set(1, 0.55 + vrnd() * 0.95, 1);
    vDummy.updateMatrix(); gInst.setMatrixAt(i, vDummy.matrix);
  }
  gInst.instanceMatrix.needsUpdate = true; group.add(gInst);

  // === REAL GLASS CO2 DIFFUSER & PEARLING MICRO-BUBBLE STREAM (from Amano Aquarium Studio) ===
  const diffGlass = new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, roughness: 0.06, transparent: true, opacity: 0.35, clearcoat: 1.0 });
  const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.045, 16), diffGlass);
  diffuser.position.set(1.24, -H / 2 + 0.15, -0.06); group.add(diffuser);
  const diffDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.008, 16), new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.9 }));
  diffDisc.position.set(1.24, -H / 2 + 0.172, -0.06); group.add(diffDisc);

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
  const tankLight = new THREE.PointLight(0xa4cdf5, 2.6, 3.8, 1.7); tankLight.position.set(-0.25, H / 2 - 0.12, 0.16); group.add(tankLight);
  const tankPlantLight = new THREE.PointLight(0xc8ebd8, 2.2, 3.4, 1.7); tankPlantLight.position.set(0.68, H / 2 - 0.12, 0.14); group.add(tankPlantLight);
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshPhysicalMaterial({ color: 0x9ec6e8, transparent: true, opacity: 0.045, roughness: 0.04, clearcoat: 1.0, depthWrite: false }));
  frontGlass.position.set(0, 0, D / 2); group.add(frontGlass);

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
    const [cardinalMesh, discusRedMesh, discusBlueMesh] = await Promise.all([
      loadFishGLB('fish/v2/cardinal_lo.glb'),
      loadFishGLB('fish/v2/discus_red_lo.glb'),
      loadFishGLB('fish/v2/discus_blue_lo.glb')
    ]);
    if (cardinalMesh) {
      const cardMat = makeSwimmingFishMaterial(cardinalMesh.material, 0.04, 0.0, 12.5, 0.004, 0xeef6ff, [0.10, 0.65, 1.0]);
      const count = 112;
      tetraInst = new THREE.InstancedMesh(cardinalMesh.geometry, cardMat, count);
      tetraInst.frustumCulled = false;
      group.add(tetraInst);
      let sSeed = 9187;
      const rnd = () => ((sSeed = (sSeed * 16807) % 2147483647) - 1) / 2147483646;
      for (let i = 0; i < count; i++) {
        const lag = (i / count) * 1.48 + (rnd() - 0.5) * 0.10;
        const spreadY = (rnd() - 0.5) * 0.16;
        const spreadR = (rnd() - 0.5) * 0.10;
        const spreadZ = (rnd() - 0.5) * 0.08;
        const scale = 1.58 + rnd() * 0.30;
        tetraSchool.push({ lag, spreadY, spreadR, spreadZ, scale, bobPhase: rnd() * TAU });
      }
    }
    if (discusRedMesh) {
      // Muted wild-type Heckel / Red-Turquoise tone (NO garish cartoon orange!)
      const mat = makeSwimmingFishMaterial(discusRedMesh.material, 0.15, 1.2, 4.0, 0.0085, 0xc8b4a6, [0.18, 0.42, 0.62]);
      for (const [cx, cz, yB, a0, dir, sc] of [[-0.52, 0.08, -0.10, 0.4, 1, 1.72], [-0.12, -0.04, 0.10, 3.6, -1, 1.54]]) {
        const m = new THREE.Mesh(discusRedMesh.geometry, mat); m.scale.setScalar(sc);
        const holder = new THREE.Group(); holder.add(m); group.add(holder);
        swimmers.push({ holder, cx, cz, rx: 0.28, rz: 0.085, yBase: yB, angle0: a0, speed: 0.12, dir, bobAmp: 0.020, phase: a0 });
      }
    }
    if (discusBlueMesh) {
      const mat = makeSwimmingFishMaterial(discusBlueMesh.material, 0.16, 2.7, 3.8, 0.0085, 0xd4e2ee, [0.12, 0.48, 0.78]);
      for (const [cx, cz, yB, a0, dir, sc] of [[0.18, 0.08, -0.08, 2.5, -1, 1.74], [0.52, -0.02, 0.12, 5.1, 1, 1.56]]) {
        const m = new THREE.Mesh(discusBlueMesh.geometry, mat); m.scale.setScalar(sc);
        const holder = new THREE.Group(); holder.add(m); group.add(holder);
        swimmers.push({ holder, cx, cz, rx: 0.26, rz: 0.08, yBase: yB, angle0: a0, speed: 0.11, dir, bobAmp: 0.018, phase: a0 + 1.2 });
      }
    }
  } catch (err) { console.warn('Aquarium fish GLB load issue:', err); }

  function update(t) {
    if (tetraInst && tetraSchool.length) {
      const lead = t * 0.42;
      for (let i = 0; i < tetraSchool.length; i++) {
        const f = tetraSchool[i];
        const a = lead - f.lag;
        const rx = 0.86 + f.spreadR;
        const rz = 0.14 + f.spreadZ;
        let x = Math.cos(a) * rx;
        let z = Math.sin(a) * rz + Math.sin(a * 2.0) * 0.035;
        let y = 0.16 + Math.sin(a * 1.5) * 0.075 + f.spreadY + Math.sin(t * 2.5 + f.bobPhase) * 0.010;
        // Subtle obstacle lift over Seiryu peaks
        for (const ro of rockObstacles) {
          const d = Math.hypot(x - ro.x, y - ro.y, z - ro.z);
          if (d < ro.r + 0.06) y += (ro.r + 0.06 - d) * 0.65;
        }
        const vx = -Math.sin(a) * rx;
        const vz = Math.cos(a) * rz + Math.cos(a * 2.0) * 0.07;
        tetraDummy.position.set(x, y, z);
        tetraDummy.rotation.set(0, Math.atan2(-vz, vx), 0);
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

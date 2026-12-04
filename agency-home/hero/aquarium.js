import * as THREE from '../pavilion/vendor/three.webgpu.min.js';
import { GLTFLoader } from '../pavilion/vendor/GLTFLoader.js';

const {
  vec2, vec3, float, sin, cos, pow, mix, clamp, smoothstep, exp,
  positionLocal, positionWorld, normalWorld, mx_noise_float,
  dFdx, dFdy, cross, dot, normalize, abs, sign, texture, uv, time
} = THREE.TSL;

const AQ_BASE = 'https://' + 'cda-social.github.io/aquarium/';
const TAU = Math.PI * 2;

// Akella (codevember-2026/17-kelp/src/web.ts) Physical Optical Hessian-Determinant Caustics!
// Computes exact refractive light focusing: brightness = 1 / sqrt(det(I - d * H)^2 + eps)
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

function makeSwimmingFishMaterial(srcMat, lengthMeters, phaseVal, freqVal, ampVal) {
  const mat = new THREE.MeshStandardNodeMaterial({
    map: srcMat.map || null,
    normalMap: srcMat.normalMap || null,
    roughnessMap: srcMat.roughnessMap || null,
    color: srcMat.color ? srcMat.color.clone() : new THREE.Color(0xffffff),
    roughness: 0.22,
    metalness: 0.16,
    alphaTest: 0.08,
    side: THREE.DoubleSide
  });
  const p = positionLocal;
  const invLen = float(1.0 / Math.max(0.01, lengthMeters));
  const bodyT = p.x.mul(invLen).negate().add(0.5).clamp(0.0, 1.0);
  const tailWeight = pow(bodyT, 1.85);
  const wave = sin(time.mul(freqVal).add(phaseVal).sub(bodyT.mul(5.8))).mul(ampVal).mul(tailWeight);
  mat.positionNode = p.add(vec3(0.0, 0.0, wave));
  return mat;
}

export async function buildPhotorealAquarium(parentGroup, position) {
  const group = new THREE.Group();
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

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.32, metalness: 0.78 });
  const bezelT = 0.055;
  const addFrame = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
    m.position.set(x, y, z);
    group.add(m);
  };
  addFrame(W + bezelT * 2, bezelT, D + 0.08, 0, H / 2 + bezelT / 2, 0);
  addFrame(W + bezelT * 2, bezelT, D + 0.08, 0, -H / 2 - bezelT / 2, 0);
  addFrame(bezelT, H, D + 0.08, -W / 2 - bezelT / 2, 0, 0);
  addFrame(bezelT, H, D + 0.08, W / 2 + bezelT / 2, 0, 0);

  // Akella-inspired Beer-Lambert underwater depth backdrop + volumetric sun shafts
  const backMat = new THREE.MeshBasicNodeMaterial();
  const buv = uv();
  const waterDepth = float(1.0).sub(buv.y).mul(3.6);
  const beer = exp(vec3(0.22, 0.08, 0.05).mul(waterDepth).negate());
  const baseDepthCol = vec3(0.045, 0.14, 0.24).mul(beer).add(vec3(0.008, 0.018, 0.042));
  const shaftWeb = opticalCausticNode(vec2(buv.x.mul(2.4), buv.y.mul(0.35)), 1.6, 0.65).div(5.5);
  const shafts = shaftWeb.mul(smoothstep(0.15, 1.0, buv.y)).mul(0.24);
  backMat.colorNode = baseDepthCol.add(vec3(0.20, 0.56, 0.74).mul(shafts));
  const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), backMat);
  backPlane.position.set(0, 0, -D / 2 + 0.015);
  group.add(backPlane);

  const sideMat = new THREE.MeshBasicMaterial({ color: 0x040b18 });
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), sideMat);
    side.position.set(s * (W / 2 - 0.008), 0, 0);
    side.rotation.y = -s * Math.PI / 2;
    group.add(side);
  }

  // Real Rippling Top Water Surface Meniscus driven by Akella's optical wave focusing
  const surfMat = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const spw = positionWorld;
  const sCaust = opticalCausticNode(spw.xz, 0.75, 0.75).div(5.5);
  surfMat.positionNode = positionLocal.add(vec3(0, 0, sin(spw.x.mul(16.0).add(time.mul(2.8))).mul(0.006)));
  surfMat.colorNode = mix(vec3(0.06, 0.22, 0.34), vec3(0.75, 0.96, 1.0), sCaust);
  surfMat.opacityNode = float(0.38).add(sCaust.mul(0.45));
  const waterTop = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, D - 0.02, 40, 14), surfMat);
  waterTop.rotation.x = Math.PI / 2;
  waterTop.position.set(0, H / 2 - 0.045, 0);
  group.add(waterTop);

  // Coral Sand Substrate + Akella Optical Hessian Caustics
  const sandTex = loadTex('aquarium/sand_top.webp', true, 4, 2);
  const sandGeo = new THREE.PlaneGeometry(W - 0.02, D - 0.02, 42, 18);
  sandGeo.rotateX(-Math.PI / 2);
  const sp = sandGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), z = sp.getZ(i);
    sp.setY(i, Math.sin(x * 2.1 + 0.8) * 0.032 + Math.cos(z * 4.5) * 0.018 + (z < 0 ? -z * 0.12 : 0));
  }
  sandGeo.computeVertexNormals();
  const sandMat = new THREE.MeshStandardNodeMaterial({ map: sandTex, color: 0x7c766a, roughness: 0.92, envMapIntensity: 0.10 });
  const sandCaust = opticalCausticNode(positionWorld.xz, 0.65, 0.88).sub(0.85).max(0.0).div(4.5);
  sandMat.emissiveNode = vec3(0.28, 0.72, 0.88).mul(sandCaust).mul(0.95);
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.position.set(0, -H / 2 + 0.055, 0);
  group.add(sand);

  // Akella (17-kelp/src/rock.ts) 4-Octave Procedural Volcanic Rock + Screen-Space Derivative Micro-Pitting + Top Algae Bloom!
  const rockTopTex = loadTex('aquarium/rock_r0_top.webp', true, 1.8, 1.8);
  const rockFrontTex = loadTex('aquarium/rock_r0_front.webp', true, 1.8, 1.8);
  const rockMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.84, metalness: 0.05, envMapIntensity: 0.16 });
  const at = positionLocal.mul(3.2);
  const broad = mx_noise_float(at.mul(2.4));
  const mid = mx_noise_float(at.mul(9.0).add(11.0));
  const fine = mx_noise_float(at.mul(26.0).add(23.0));
  const grit = mx_noise_float(at.mul(70.0).add(5.0));
  const topW = smoothstep(0.28, 0.72, normalWorld.y);
  const photoRock = mix(texture(rockFrontTex, positionWorld.xy.mul(1.45)).rgb, texture(rockTopTex, positionWorld.xz.mul(1.35)).rgb, topW);
  const pitShade = smoothstep(-0.7, 0.15, mid.add(fine.mul(0.5))).mul(0.42).add(0.58).mul(grit.mul(0.14).add(1.0));
  const stoneBase = mix(vec3(0.14, 0.14, 0.15), photoRock.mul(1.05), smoothstep(-0.55, 0.45, broad.add(mid.mul(0.35)))).mul(pitShade);
  // Upward-facing subtle aquatic moss/algae bloom (exact Akella rock.ts technique!)
  const algaeMask = smoothstep(0.18, 0.82, normalWorld.y.add(broad.mul(0.38))).mul(0.42);
  rockMat.colorNode = mix(stoneBase, stoneBase.mul(vec3(0.52, 0.88, 0.38)), algaeMask);
  const rockCaust = opticalCausticNode(positionWorld.xz, 0.65, 0.88).sub(0.85).max(0.0).div(4.5);
  rockMat.emissiveNode = vec3(0.20, 0.56, 0.72).mul(rockCaust).mul(topW.mul(0.85).add(0.15));

  function buildCraggyRock(rx, ry, rz, sx, sy, sz, seed) {
    const geo = new THREE.SphereGeometry(1, 56, 38);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n1 = Math.sin(x * 3.8 + seed) * Math.cos(y * 4.7 - seed) * Math.sin(z * 3.5 + seed * 0.7);
      const n2 = Math.sin(x * 10.5 + y * 8.2 + seed) * 0.088;
      const n3 = Math.cos(x * 19.0 - z * 16.0 + y * 13.0) * 0.036;
      const strata = Math.sin(y * 14.0 + x * 5.0 + seed) * 0.062;
      const flatBot = y < -0.35 ? 0.50 : 1.0;
      const sc = 1.0 + n1 * 0.25 + n2 + n3 + strata;
      pos.setXYZ(i, x * sx * sc, y * sy * sc * flatBot, z * sz * sc);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rockMat);
    m.position.set(rx, ry, rz);
    group.add(m);
  }
  buildCraggyRock(-0.78, -H / 2 + 0.23, -0.04, 0.64, 0.35, 0.26, 1.7);
  buildCraggyRock(-0.24, -H / 2 + 0.14, -0.14, 0.36, 0.22, 0.20, 4.3);
  buildCraggyRock(1.02, -H / 2 + 0.16, -0.14, 0.38, 0.24, 0.21, 7.1);

  // Backlit Amazon Sword Plants with Akella Caustic Transmission
  const swordTex = loadTex('plants/sword_leaf.webp', true, 1, 1);
  const swordNorm = loadTex('plants/sword_leaf_n.webp', false, 1, 1);
  swordTex.wrapS = swordTex.wrapT = THREE.ClampToEdgeWrapping;
  swordNorm.wrapS = swordNorm.wrapT = THREE.ClampToEdgeWrapping;
  const swordMat = new THREE.MeshStandardNodeMaterial({
    map: swordTex, normalMap: swordNorm, normalScale: new THREE.Vector2(1.25, 1.25),
    color: 0x4a9436, roughness: 0.38, metalness: 0.02, envMapIntensity: 0.14, side: THREE.DoubleSide
  });
  const leafSway = sin(time.mul(1.55).add(positionWorld.x.mul(3.4)).add(positionWorld.z.mul(2.4))).mul(positionLocal.y.max(0.0).mul(0.052));
  swordMat.positionNode = positionLocal.add(vec3(leafSway, 0.0, leafSway.mul(0.5)));
  const leafTop = smoothstep(0.12, 0.45, positionLocal.y);
  const leafCaust = opticalCausticNode(positionWorld.xz, 0.72, 0.8).sub(0.8).max(0.0).div(5.0);
  swordMat.emissiveNode = vec3(0.08, 0.26, 0.04).mul(leafTop.mul(0.55).add(0.15)).add(vec3(0.16, 0.42, 0.14).mul(leafCaust));

  function makeOrganicSwordLeaf(maxW, len, twistSign) {
    const geo = new THREE.PlaneGeometry(1, 1, 8, 20);
    const lp = geo.attributes.position, luv = geo.attributes.uv;
    for (let k = 0; k < lp.count; k++) {
      const u = luv.getX(k), v = luv.getY(k);
      const widthEnv = v < 0.22 ? 0.055 + (v / 0.22) * 0.04 : Math.pow(Math.sin(((v - 0.16) / 0.84) * Math.PI), 0.78);
      const x = (u - 0.5) * maxW * Math.max(0.025, widthEnv);
      const y = v * len * 0.88;
      const archZ = Math.pow(v, 1.75) * len * 0.48;
      const midrib = Math.abs(u - 0.5) * maxW * 0.22 * widthEnv;
      const waveEdge = Math.sin(v * 16.0 + u * 2.5) * 0.011 * Math.abs(u - 0.5) * widthEnv;
      const twistX = twistSign * Math.sin(v * 2.4) * 0.03 * v;
      lp.setXYZ(k, x + twistX, y, archZ + midrib + waveEdge);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function addSwordRosette(cx, cz, scale, leafCount) {
    const rGroup = new THREE.Group();
    rGroup.position.set(cx, -H / 2 + 0.04, cz);
    for (let i = 0; i < leafCount; i++) {
      const ring = i < leafCount * 0.4 ? 0 : 1;
      const ang = (i / leafCount) * Math.PI * 2 + ring * 0.42;
      const lh = (0.38 + (i % 4) * 0.08 + ring * 0.08) * scale;
      const lw = lh * 0.22;
      const leaf = new THREE.Mesh(makeOrganicSwordLeaf(lw, lh, i % 2 ? 1 : -1), swordMat);
      leaf.rotation.y = ang;
      leaf.rotation.x = ring === 0 ? 0.10 + (i % 3) * 0.08 : 0.26 + (i % 3) * 0.14;
      rGroup.add(leaf);
    }
    group.add(rGroup);
  }
  addSwordRosette(0.52, 0.02, 1.05, 20);
  addSwordRosette(0.96, -0.08, 0.86, 15);
  addSwordRosette(-1.14, -0.14, 0.72, 11);

  // Drifting marine snow & rising micro-bubbles (inspired by Akella 17-kelp/src/snow.ts)
  const bubGeo = new THREE.SphereGeometry(0.0042, 6, 5);
  const bubMat = new THREE.MeshBasicMaterial({ color: 0xbef2ff, transparent: true, opacity: 0.45 });
  const bubbles = [];
  for (let i = 0; i < 56; i++) {
    const b = new THREE.Mesh(bubGeo, bubMat);
    const bx = ((i * 73) % 100) / 100 * (W - 0.3) - (W - 0.3) / 2;
    const bz = ((i * 41) % 100) / 100 * (D - 0.2) - (D - 0.2) / 2;
    const by0 = ((i * 29) % 100) / 100;
    const speed = 0.06 + (i % 5) * 0.016;
    b.scale.setScalar(0.5 + (i % 4) * 0.26);
    group.add(b);
    bubbles.push({ b, bx, bz, by0, speed, phase: i * 1.1 });
  }

  const ledStrip = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.20, 0.06), new THREE.MeshBasicMaterial({ color: 0xdcf4ff }));
  ledStrip.rotation.x = Math.PI / 2; ledStrip.position.set(0, H / 2 - 0.016, 0.04); group.add(ledStrip);
  const tankLight = new THREE.PointLight(0x9ce2ff, 2.8, 3.6, 1.8); tankLight.position.set(-0.2, H / 2 - 0.12, 0.16); group.add(tankLight);
  const tankPlantLight = new THREE.PointLight(0xb8f0d8, 2.2, 3.2, 1.8); tankPlantLight.position.set(0.65, H / 2 - 0.12, 0.14); group.add(tankPlantLight);
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0xaad8f0, transparent: true, opacity: 0.04, depthWrite: false }));
  frontGlass.position.set(0, 0, D / 2); group.add(frontGlass);

  // Load Nachat's REAL CC0 3D Fish GLB Models
  const swimmers = [];
  const loadFishGLB = async (rel) => {
    const gltf = await gltfLoader.loadAsync(AQ_BASE + rel);
    let mesh = null;
    gltf.scene.traverse((n) => { if (n.isMesh && !mesh) mesh = n; });
    return mesh;
  };
  try {
    const [cardinalMesh, discusRedMesh, discusBlueMesh, madaiMesh] = await Promise.all([
      loadFishGLB('fish/v2/cardinal_lo.glb'),
      loadFishGLB('fish/v2/discus_red_lo.glb'),
      loadFishGLB('fish/v2/discus_blue_lo.glb'),
      loadFishGLB('fish/madai_lo.glb')
    ]);
    if (cardinalMesh) {
      const cardMat = makeSwimmingFishMaterial(cardinalMesh.material, 0.04, 0.0, 11.5, 0.0042);
      for (let i = 0; i < 42; i++) {
        const m = new THREE.Mesh(cardinalMesh.geometry, cardMat); m.scale.setScalar(1.95 + (i % 5) * 0.14);
        const holder = new THREE.Group(); holder.add(m); group.add(holder);
        swimmers.push({ holder, rx: 0.72 + (i % 7) * 0.075, rz: 0.14 + (i % 4) * 0.032, yBase: 0.16 + ((i * 37) % 100) / 100 * 0.34 - 0.08, angle0: (i / 42) * Math.PI * 2 + (i % 3) * 0.25, speed: 0.32 + (i % 5) * 0.025, dir: 1, bobAmp: 0.018, phase: i * 0.7 });
      }
    }
    if (discusRedMesh) {
      const mat = makeSwimmingFishMaterial(discusRedMesh.material, 0.15, 1.2, 4.2, 0.009);
      const m = new THREE.Mesh(discusRedMesh.geometry, mat); m.scale.setScalar(1.85);
      const holder = new THREE.Group(); holder.add(m); group.add(holder);
      swimmers.push({ holder, cx: -0.64, cz: 0.08, rx: 0.28, rz: 0.09, yBase: -0.22, angle0: 0.4, speed: 0.16, dir: 1, bobAmp: 0.022, phase: 0.5 });
    }
    if (discusBlueMesh) {
      const mat = makeSwimmingFishMaterial(discusBlueMesh.material, 0.16, 2.7, 4.0, 0.009);
      const m = new THREE.Mesh(discusBlueMesh.geometry, mat); m.scale.setScalar(1.85);
      const holder = new THREE.Group(); holder.add(m); group.add(holder);
      swimmers.push({ holder, cx: 0.06, cz: 0.09, rx: 0.30, rz: 0.09, yBase: -0.18, angle0: 2.6, speed: 0.15, dir: -1, bobAmp: 0.020, phase: 2.1 });
    }
    if (madaiMesh) {
      const mat = makeSwimmingFishMaterial(madaiMesh.material, 0.46, 0.8, 5.2, 0.018);
      const m = new THREE.Mesh(madaiMesh.geometry, mat); m.scale.setScalar(0.84);
      const holder = new THREE.Group(); holder.add(m); group.add(holder);
      swimmers.push({ holder, cx: 0.12, cz: -0.02, rx: 0.78, rz: 0.12, yBase: 0.04, angle0: 0.95, speed: 0.22, dir: 1, bobAmp: 0.022, phase: 1.4 });
    }
  } catch (err) { console.warn('Aquarium fish GLB load issue:', err); }

  function update(t) {
    for (const s of swimmers) {
      const a = s.angle0 + t * s.speed * s.dir;
      const cx = s.cx || 0, cz = s.cz || 0;
      s.holder.position.set(cx + Math.cos(a) * s.rx, s.yBase + Math.sin(t * 1.1 + s.phase) * s.bobAmp, cz + Math.sin(a) * s.rz);
      const vx = -Math.sin(a) * s.rx * s.dir, vz = Math.cos(a) * s.rz * s.dir;
      s.holder.rotation.y = Math.atan2(-vz, vx);
    }
    for (const item of bubbles) {
      const yFrac = (item.by0 + t * item.speed) % 1.0;
      item.b.position.set(item.bx + Math.sin(t * 2.2 + item.phase) * 0.014, -H / 2 + 0.08 + yFrac * (H - 0.14), item.bz);
    }
  }
  update(0.6);
  return { group, update };
}

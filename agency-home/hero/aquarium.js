// The wall tank in the house: Kate's Iwagumi nature aquarium (the lab's /aquarium/, aquarium/tank.js), set into the
// living-room wall. Her scene is built in her own 120 x 50 x 50 cm tank space and scaled up to the 2.85 m niche; the
// parts come from hero/amano-parts.js (derived from her file by showcase/tools/derive-amano.mjs). Changes for the
// homepage's one renderer: lighter densities (phones lighter again), no shadows, one instanced school of her
// rummy-nose tetras (3 draws instead of 340 meshes), and the dense planting only drawn when the camera is near.
import * as THREE from '../pavilion/vendor/three.webgpu.min.js';
import {
  setDensity, TANK, uTime, uOrigin, uScale, hardscapeColliders, clampVal, mulberry32, getSubstrateHeight, computeCaustics,
  uSunTint, createFishTextures, createAnatomicalBody, createForkedTailGeo, createFinGeo, buildSubstrate, buildHardscape,
  buildAquaticFlora, buildWaterAndParticles
} from './amano-parts.js?v=20261209l';

const { Fn, vec3, float, sin, clamp, pow, max, normalize, uv, mix, smoothstep, abs, positionLocal, positionWorld, normalWorld } = THREE.TSL;

const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const LOW = typeof innerWidth === 'number' && (new URLSearchParams(location.search).get('quality') === 'low' || (new URLSearchParams(location.search).get('quality') !== 'high' && (innerWidth <= 760 || (coarse && Math.min(screen.width, screen.height) < 820))));
const pause = () => new Promise((r) => setTimeout(r, 0));   // the build gives the browser the main thread between parts

// merge indexed or plain geometries that share position, normal and uv
function mergeGeos(list) {
  const pos = [], nor = [], uvs = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    uvs.push(...(g.attributes.uv ? g.attributes.uv.array : new Float32Array(g.attributes.position.count * 2)));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return out;
}

export async function buildPhotorealAquarium(parentGroup, position) {
  const group = new THREE.Group();
  group.name = 'showcase-aquarium';
  group.position.copy(position);
  parentGroup.add(group);

  const W = 2.85, H = 1.18, D = 0.72;
  const S = new THREE.Vector3(W / TANK.W, H / TANK.H, D / TANK.D);   // Kate's tank space → the wall niche
  setDensity(LOW
    ? { hedge: 0.62, ar: 0.7, mc: 0.36, grass: 0.42, stoneSeg: 48, tex: 384, fishTex: 512, water: [40, 16], soil: [48, 22], bubbles: 60 }
    : { hedge: 0.9, ar: 1, mc: 0.62, grass: 0.7, stoneSeg: 64, tex: 512, fishTex: 1024, water: [64, 26], soil: [72, 32], bubbles: 110 });

  // the niche: matte-black recessed bezel
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.32, metalness: 0.82 });
  const bezelT = 0.052;
  const addFrame = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat); m.position.set(x, y, z); group.add(m); };
  addFrame(W + bezelT * 2, bezelT, D + 0.08, 0, H / 2 + bezelT / 2, 0);
  addFrame(W + bezelT * 2, bezelT, D + 0.08, 0, -H / 2 - bezelT / 2, 0);
  addFrame(bezelT, H, D + 0.08, -W / 2 - bezelT / 2, 0, 0);
  addFrame(bezelT, H, D + 0.08, W / 2 + bezelT / 2, 0, 0);

  // Deep planted-aquarium backdrop: rich dark teal-midnight gradient with subtle underwater LED light shafts
  const screenMat = new THREE.MeshBasicNodeMaterial();
  screenMat.colorNode = Fn(() => {
    const g = uv(), t = g.y, vx = abs(g.x.sub(0.5)).mul(2.0);
    const vig = float(1.0).sub(pow(vx, float(2.0)).mul(0.32));
    const rays = sin(g.x.mul(19.0).add(t.mul(3.0)).add(uTime.mul(0.45))).mul(0.5).add(0.5)
      .mul(sin(g.x.mul(31.0).sub(t.mul(2.0)).sub(uTime.mul(0.32))).mul(0.5).add(0.5))
      .mul(smoothstep(float(0.22), float(0.96), t)).mul(0.085);
    const base = mix(vec3(0.022, 0.062, 0.088), vec3(0.065, 0.172, 0.218), smoothstep(float(0.04), float(0.96), t));
    return base.add(vec3(0.14, 0.34, 0.38).mul(rays)).mul(vig);
  })();
  const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), screenMat);
  backPlane.position.set(0, 0, -D / 2 + 0.004);
  group.add(backPlane);
  // the niche's side walls: deep aquatic charcoal-teal so the planted aquascape and fish glow
  const sideMat = new THREE.MeshBasicNodeMaterial();
  sideMat.colorNode = Fn(() => mix(vec3(0.015, 0.042, 0.058), vec3(0.048, 0.122, 0.156), smoothstep(float(0.0), float(1.0), uv().y)))();
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), sideMat);
    side.position.set(s * (W / 2 - 0.004), 0, 0);
    side.rotation.y = -s * Math.PI / 2;
    group.add(side);
  }

  // Kate's tank, in her own space: origin at the middle of the tank floor
  const kate = new THREE.Group();
  kate.name = 'amano-120p';
  kate.position.set(0, -H / 2, 0);
  kate.scale.copy(S);
  group.add(kate);
  await pause();
  buildSubstrate(kate);
  await pause();
  buildHardscape(kate);
  await pause();
  const flora = new THREE.Group(); flora.name = 'amano-flora'; kate.add(flora);
  buildAquaticFlora(flora);
  await pause();
  const { waterMesh, updateParticles } = buildWaterAndParticles(kate);
  waterMesh.castShadow = waterMesh.receiveShadow = false;
  kate.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });

  // overhead 6500 K lightbar and two soft lights under it (the scene's light count stays what it was: two points)
  const ledStrip = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.20, 0.055), new THREE.MeshBasicMaterial({ color: 0xfff8ec }));
  ledStrip.rotation.x = Math.PI / 2; ledStrip.position.set(0, H / 2 - 0.014, 0.04); group.add(ledStrip);
  const tankLight = new THREE.PointLight(0xfff6ea, 1.5, 3.6, 1.6); tankLight.position.set(-0.55, H / 2 - 0.10, 0.18); group.add(tankLight);
  const tankPlantLight = new THREE.PointLight(0xf4fbf6, 1.25, 3.4, 1.6); tankPlantLight.position.set(0.75, H / 2 - 0.10, 0.16); group.add(tankPlantLight);

  // low-iron front glass: faint streaks and brighter edges
  const glassMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  glassMat.colorNode = vec3(0.92, 0.96, 1.0);
  glassMat.opacityNode = Fn(() => {
    const g = uv(), diag = g.x.mul(0.8).add(g.y);
    const streak = smoothstep(0.0, 0.05, diag.sub(0.95)).mul(float(1).sub(smoothstep(0.05, 0.16, diag.sub(0.95)))).mul(0.08);
    const edge = smoothstep(0.03, 0.0, g.x.min(g.y).min(float(1).sub(g.x)).min(float(1).sub(g.y))).mul(0.16);
    return streak.add(edge).add(0.012);
  })();
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glassMat);
  frontGlass.position.set(0, 0, D / 2); group.add(frontGlass);
  await pause();

  // ---- Iridescent Cardinal Tetras: sleek, naturally proportioned shoaling school glowing against deep planted water
  const cfg = { count: LOW ? 28 : 38, len: 0.036, hw: 0.0034, hh: 0.0056, tLen: 0.0115, tSp: 0.0068, speed: 0.145 };
  const halfLen = cfg.len * 0.5;
  const tex = createFishTextures('cardinal');
  const swimPosNode = Fn(() => {
    const p = positionLocal.toVar();
    const tailFactor = clamp(float(halfLen * 0.45).sub(p.z).div(float(halfLen * 1.65)), float(0.0), float(1.3));
    p.x.addAssign(sin(uTime.mul(15.0).add(p.z.mul(120.0))).mul(0.0026).mul(pow(tailFactor, float(1.7))));
    return p;
  });
  const bodyMat = new THREE.MeshPhysicalNodeMaterial({ map: tex.map, bumpMap: tex.bumpMap, bumpScale: 0.002, roughnessMap: tex.roughnessMap, roughness: 0.18, metalness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.05, iridescence: 0.95, iridescenceIOR: 1.45, iridescenceThicknessRange: [180, 440] });
  bodyMat.positionNode = swimPosNode();
  bodyMat.emissiveNode = Fn(() => uSunTint.mul(computeCaustics(positionWorld)).mul(max(normalize(normalWorld).y, float(0.0))).mul(0.18))();
  bodyMat.color.setHex(0xffffff);
  const tailMat = new THREE.MeshPhysicalNodeMaterial({ map: tex.tailMap, transparent: true, roughness: 0.20, side: THREE.DoubleSide });
  tailMat.positionNode = swimPosNode();
  const finMat = new THREE.MeshPhysicalNodeMaterial({ color: 0xeaf6f8, roughness: 0.24, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
  finMat.positionNode = swimPosNode();
  const bodyGeo = createAnatomicalBody(cfg.len, cfg.hw, cfg.hh, 'tetra');
  const tailGeo = createForkedTailGeo(cfg.tLen, cfg.tSp, -halfLen * 0.92, false);
  const finGeo = mergeGeos([
    createFinGeo([[cfg.len * 0.14, 0], [-cfg.len * 0.06, cfg.hh * 1.12], [-cfg.len * 0.26, cfg.hh * 0.45], [-cfg.len * 0.20, 0]], cfg.hh * 0.72, 0.0),
    createFinGeo([[0, 0], [-cfg.len * 0.14, -cfg.hh * 0.60], [-cfg.len * 0.22, -cfg.hh * 0.12], [-cfg.len * 0.18, 0]], -cfg.hh * 0.62, -cfg.len * 0.14),
    createFinGeo([[0, 0], [-cfg.len * 0.18, -cfg.hh * 0.34], [-cfg.len * 0.12, 0]], -cfg.hh * 0.24, cfg.len * 0.12, cfg.hw * 0.85, -Math.PI / 2 + 0.35),
    createFinGeo([[0, 0], [-cfg.len * 0.18, -cfg.hh * 0.34], [-cfg.len * 0.12, 0]], -cfg.hh * 0.24, cfg.len * 0.12, -cfg.hw * 0.85, -Math.PI / 2 - 0.35),
  ]);
  // the school swims in a uniformly scaled group (fish keep their shape); depth and height are mapped into the niche
  const school = new THREE.Group(); school.name = 'amano-school';
  school.position.set(0, -H / 2, 0); school.scale.setScalar(S.x); group.add(school);
  const zMap = S.z / S.x, yMap = S.y / S.x;
  const insts = [new THREE.InstancedMesh(bodyGeo, bodyMat, cfg.count), new THREE.InstancedMesh(tailGeo, tailMat, cfg.count), new THREE.InstancedMesh(finGeo, finMat, cfg.count)];
  for (const m of insts) { m.frustumCulled = false; school.add(m); }

  const rand = mulberry32('rummynose'.length * 9137 + 77);
  const boids = [];
  for (let i = 0; i < cfg.count; i++) {
    const pos = new THREE.Vector3(0.05 + (rand() - 0.5) * 0.52, 0.29 + (rand() - 0.5) * 0.10, (rand() - 0.5) * 0.16);
    boids.push({ pos, vel: new THREE.Vector3((rand() - 0.5) * cfg.speed, 0, (rand() - 0.5) * cfg.speed * 0.4), acc: new THREE.Vector3(), s: 0.88 + rand() * 0.24 });
  }
  // Kate's boids (separation, alignment, cohesion, a slow cruise, stone avoidance, the water volume), unchanged
  const diff = new THREE.Vector3(), sep = new THREE.Vector3(), ali = new THREE.Vector3(), coh = new THREE.Vector3();
  const dummy = new THREE.Object3D(), look = new THREE.Vector3();
  const maxPitchSin = Math.sin(THREE.MathUtils.degToRad(12));
  function updateBoids(dt, elapsed) {
    const cDt = Math.min(dt, 0.04);
    for (let i = 0; i < boids.length; i++) {
      const b = boids[i];
      sep.set(0, 0, 0); ali.set(0, 0, 0); coh.set(0, 0, 0);
      let n = 0;
      for (let j = 0; j < boids.length; j++) {
        if (i === j) continue;
        const o = boids[j];
        diff.subVectors(b.pos, o.pos);
        const dSq = diff.lengthSq();
        if (dSq < 0.042 && dSq > 0.00001) { const d = Math.sqrt(dSq); if (d < 0.068) sep.addScaledVector(diff, 1.0 / (d * d + 0.001)); ali.add(o.vel); coh.add(o.pos); n++; }
      }
      b.acc.set(0, 0, 0);
      if (n > 0) { ali.divideScalar(n).sub(b.vel).multiplyScalar(1.75); coh.divideScalar(n).sub(b.pos).multiplyScalar(1.25); b.acc.addScaledVector(sep, 0.022); b.acc.add(ali); b.acc.add(coh); }
      b.acc.x += (Math.sin(elapsed * 0.34) * 0.30 + 0.04 - b.pos.x) * 0.45;
      b.acc.y += (0.30 + Math.cos(elapsed * 0.38) * 0.04 - b.pos.y) * 0.55;
      b.acc.z += (0.01 - b.pos.z) * 0.52;
      for (const col of hardscapeColliders) if (b.pos.y < col.topY + 0.05) { diff.subVectors(b.pos, col.center); const d = diff.length(); if (d < col.radius + 0.075) b.acc.addScaledVector(diff.normalize(), 2.5); }
      const minY = getSubstrateHeight(b.pos.x, b.pos.z) + 0.04, maxY = 0.41;
      if (b.pos.x > 0.53) b.acc.x -= (b.pos.x - 0.53) * 18.0;
      if (b.pos.x < -0.53) b.acc.x -= (b.pos.x + 0.53) * 18.0;
      if (b.pos.z > 0.20) b.acc.z -= (b.pos.z - 0.20) * 18.0;
      if (b.pos.z < -0.20) b.acc.z -= (b.pos.z + 0.20) * 18.0;
      if (b.pos.y > maxY) b.acc.y -= (b.pos.y - maxY) * 20.0;
      if (b.pos.y < minY) b.acc.y += (minY - b.pos.y) * 20.0;
      b.vel.addScaledVector(b.acc, cDt);
      const horizSp = Math.hypot(b.vel.x, b.vel.z), maxVy = horizSp * maxPitchSin;
      b.vel.y = clampVal(b.vel.y, -maxVy, maxVy);
      const sp = b.vel.length(), minSp = cfg.speed * 0.42;
      if (sp > cfg.speed) b.vel.multiplyScalar(cfg.speed / sp); else if (sp < minSp && sp > 0.0001) b.vel.multiplyScalar(minSp / sp);
      b.pos.addScaledVector(b.vel, cDt);
      b.pos.set(clampVal(b.pos.x, -0.53, 0.53), clampVal(b.pos.y, minY, maxY), clampVal(b.pos.z, -0.20, 0.20));
      dummy.position.set(b.pos.x, b.pos.y * yMap, b.pos.z * zMap);
      look.set(b.pos.x + b.vel.x, (b.pos.y + b.vel.y) * yMap, (b.pos.z + b.vel.z) * zMap);
      dummy.lookAt(look);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix();
      for (const m of insts) m.setMatrixAt(i, dummy.matrix);
    }
    for (const m of insts) m.instanceMatrix.needsUpdate = true;
  }

  // ---- frame budget: from across the room (or outside) the planting is thinned to a quarter and the bubbles and fish rest
  const camAt = new THREE.Vector3(), centre = new THREE.Vector3();
  let camSeen = false;
  backPlane.onBeforeRender = (r, s, cam) => { camAt.setFromMatrixPosition(cam.matrixWorld); camSeen = true; };
  const wp = new THREE.Vector3(), ws = new THREE.Vector3();
  let last = null, elapsed = 0, framesSinceOrigin = 99, wasNear = true;
  // Kate places each species mound by mound: shuffle the instances once so any first part of them is spread over the tank
  const floraFull = [], shuf = mulberry32(911), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), cA = new THREE.Color(), cB = new THREE.Color();
  flora.traverse((o) => {
    if (!o.isInstancedMesh) return;
    for (let i = o.count - 1; i > 0; i--) {
      const j = Math.floor(shuf() * (i + 1));
      o.getMatrixAt(i, mA); o.getMatrixAt(j, mB); o.setMatrixAt(i, mB); o.setMatrixAt(j, mA);
      if (o.instanceColor) { o.getColorAt(i, cA); o.getColorAt(j, cB); o.setColorAt(i, cB); o.setColorAt(j, cA); }
    }
    o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true;
    floraFull.push([o, o.count]);
  });

  function update(t) {
    const dt = last === null ? 1 / 60 : Math.min(0.05, Math.max(0, t - last));
    last = t; elapsed += dt;
    uTime.value = elapsed;
    // Kate's caustics are computed in her tank space: tell them where that space is in the world
    if (++framesSinceOrigin > 30) { framesSinceOrigin = 0; kate.updateWorldMatrix(true, false); kate.getWorldPosition(wp); kate.getWorldScale(ws); uOrigin.value.copy(wp); uScale.value.copy(ws); group.getWorldPosition(centre); }
    const near = !camSeen || camAt.distanceTo(centre) < (LOW ? 6.5 : 8.5);
    if (near !== wasNear) { wasNear = near; for (const [m, n] of floraFull) m.count = near ? n : Math.max(1, Math.round(n * 0.25)); }
    if (!group.visible || !near) return;
    updateParticles(elapsed);
    updateBoids(dt, elapsed);
  }
  update(0.6);
  return { group, update };
}

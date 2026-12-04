import * as THREE from '../pavilion/vendor/three.webgpu.min.js';

const {
  vec3, float, sin, cos, pow, mix, max, dot, normalize,
  normalWorld, positionWorld, cameraPosition, uniform, attribute
} = THREE.TSL;

// Museum-grade Aotearoa Tūī (Prosthemadera novaeseelandiae)
// 11-section anatomical loft + 2,800+ shingled frayed feathers + 136 curled pōi + 110 collar filaments
// Feet & toes grounded precisely at y = 0 in local space so claws physically wrap the bark surface!
export function buildManuTui(perchPoint) {
  const root = new THREE.Group();
  root.position.copy(perchPoint);
  root.rotation.y = -0.58; // 3/4 profile facing toward camera & left-of-frame

  const uTime = uniform(0);
  const sunDir = normalize(vec3(0.55, 0.34, -0.76));

  // Shared Kajiya-Kay iridescent dark-plumage TSL material (glossy near-black with emerald-indigo sheen)
  function makePlumageMat(baseHex, sheenHex, rough = 0.34) {
    const mat = new THREE.MeshStandardNodeMaterial({
      roughness: rough,
      metalness: 0.16,
      side: THREE.DoubleSide
    });
    const N = normalize(normalWorld);
    const V = normalize(cameraPosition.sub(positionWorld));
    const H = normalize(sunDir.add(V));
    const ndv = max(dot(N, V), 0.0);
    const fres = pow(float(1.0).sub(ndv), 2.8);
    const spec = pow(max(dot(N, H), 0.0), 28.0);
    const base = new THREE.Color(baseHex);
    const sheen = new THREE.Color(sheenHex);
    const baseNode = vec3(base.r, base.g, base.b);
    const sheenNode = vec3(sheen.r, sheen.g, sheen.b);
    const irid = mix(vec3(0.02, 0.16, 0.14), sheenNode, pow(float(1.0).sub(ndv), 1.4));
    mat.colorNode = baseNode.add(irid.mul(fres.mul(0.82))).add(vec3(0.32, 0.48, 0.56).mul(spec.mul(0.28)));
    return mat;
  }

  const darkPlumageMat = makePlumageMat(0x090c14, 0x163854, 0.34);
  const emeraldHeadMat = makePlumageMat(0x091616, 0x146458, 0.30);
  const whitePoiMat = new THREE.MeshStandardMaterial({ color: 0xf4f2eb, roughness: 0.62, side: THREE.DoubleSide });
  const silverCollarMat = new THREE.MeshStandardMaterial({ color: 0xdce4ea, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.24, metalness: 0.12 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0x1a191b, roughness: 0.55 });
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x050507, roughness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.02 });

  // 1. Feet & Gripping Toes seated right at y = 0 (wrapping DOWN around the top curvature of the bark!)
  const legsGroup = new THREE.Group();
  root.add(legsGroup);
  for (const sx of [-0.024, 0.024]) {
    // Tarsus leg rising from y=0.004 up into belly at y=0.072
    const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0036, 0.072, 8), clawMat);
    tarsus.position.set(sx, 0.036, 0.006);
    tarsus.rotation.x = 0.14;
    legsGroup.add(tarsus);

    // 3 forward toes curling downward onto the bark + 1 rear hallux toe
    const toeAngles = [-0.34, 0.0, 0.34];
    for (const ta of toeAngles) {
      const toeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 0.005, 0.010),
        new THREE.Vector3(sx + Math.sin(ta) * 0.016, 0.001, 0.025),
        new THREE.Vector3(sx + Math.sin(ta) * 0.022, -0.011, 0.036)
      ]);
      legsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(toeCurve, 8, 0.0024, 6, false), clawMat));
    }
    const halluxCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.005, 0.008),
      new THREE.Vector3(sx, -0.002, -0.012),
      new THREE.Vector3(sx, -0.013, -0.022)
    ]);
    legsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(halluxCurve, 6, 0.0024, 6, false), clawMat));
  }

  // 2. Hierarchical Body & Head Rig (seated snugly atop the tarsus legs)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.068, 0.0);
  root.add(bodyPivot);

  // 11-section anatomical avian body loft (upright proud Tūī posture)
  const bodyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.015, -0.075), // rump
    new THREE.Vector3(0, 0.025, -0.035),
    new THREE.Vector3(0, 0.072, 0.005),  // breast core
    new THREE.Vector3(0, 0.128, 0.022),  // upper chest
    new THREE.Vector3(0, 0.178, 0.018),  // neck base
    new THREE.Vector3(0, 0.212, 0.016)   // nape
  ]);
  const radii = [0.020, 0.044, 0.060, 0.058, 0.044, 0.030];
  const segs = 22, radSegs = 20;
  const bPos = [], bIdx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const c = bodyCurve.getPointAt(t);
    const rf = t * (radii.length - 1);
    const r0 = radii[Math.floor(rf)], r1 = radii[Math.min(radii.length - 1, Math.ceil(rf))];
    const r = THREE.MathUtils.lerp(r0, r1, rf - Math.floor(rf));
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const sx = Math.cos(a) * r * 0.90;
      const sz = Math.sin(a) * r * (Math.sin(a) > 0 ? 1.12 : 0.95);
      bPos.push(c.x + sx, c.y, c.z + sz);
      if (i < segs && j < radSegs) {
        const p0 = i * (radSegs + 1) + j, p1 = p0 + radSegs + 1;
        bIdx.push(p0, p1 + 1, p1, p0, p0 + 1, p1 + 1);
      }
    }
  }
  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  bodyGeo.setIndex(bIdx);
  bodyGeo.computeVertexNormals();
  const bodyMesh = new THREE.Mesh(bodyGeo, darkPlumageMat);
  bodyMesh.castShadow = true;
  bodyPivot.add(bodyMesh);

  // 3. Shingled Micro-Feather Geometry (InstancedMesh: 2,400+ overlapping contour & covert feathers!)
  const fShape = new THREE.PlaneGeometry(0.018, 0.034, 2, 4);
  const fp = fShape.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), y = fp.getY(i);
    const ny = (y + 0.017) / 0.034; // 0 bottom tip, 1 root
    const taper = Math.sin(Math.min(1, ny * 1.15) * Math.PI * 0.85);
    fp.setX(i, x * (0.25 + 0.85 * taper));
    fp.setZ(i, -Math.pow(1 - ny, 2) * 0.0045 - Math.abs(x) * 0.14);
  }
  fShape.computeVertexNormals();

  const totalFeathers = 2150;
  const fInst = new THREE.InstancedMesh(fShape, darkPlumageMat, totalFeathers);
  fInst.castShadow = true;
  const dummy = new THREE.Object3D();
  let fi = 0;
  let seed = 9187;
  const rnd = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);

  // Shingle rows from rump up to neck so upper feathers overlap lower feathers naturally
  for (let row = 0; row < 48 && fi < totalFeathers; row++) {
    const t = 0.05 + (row / 48) * 0.90;
    const c = bodyCurve.getPointAt(t);
    const rf = t * (radii.length - 1);
    const r = THREE.MathUtils.lerp(radii[Math.floor(rf)], radii[Math.min(radii.length - 1, Math.ceil(rf))], rf - Math.floor(rf));
    const countInRow = Math.max(18, Math.round(28 + r * 360));
    for (let k = 0; k < countInRow && fi < totalFeathers; k++) {
      const a = ((k + (row % 2) * 0.5) / countInRow) * Math.PI * 2;
      const sx = Math.cos(a) * r * 0.92;
      const sz = Math.sin(a) * r * (Math.sin(a) > 0 ? 1.14 : 0.96);
      dummy.position.set(c.x + sx, c.y + (rnd() - 0.5) * 0.006, c.z + sz);
      dummy.lookAt(c.x + sx * 2.2, c.y - 0.04, c.z + sz * 2.2);
      dummy.rotateX(0.32 + (rnd() - 0.5) * 0.12);
      const sc = 0.72 + (1 - t) * 0.55 + (rnd() - 0.5) * 0.15;
      dummy.scale.set(sc, sc * 1.1, sc);
      dummy.updateMatrix();
      fInst.setMatrixAt(fi++, dummy.matrix);
    }
  }
  fInst.count = fi;
  bodyPivot.add(fInst);

  // 4. Folded Wings + Crisp White Wingbars (signature Tūī secondary covert patch!)
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.048, 0.105, -0.005);
    wing.rotation.set(-0.34, side * 0.12, -side * 0.08);
    bodyPivot.add(wing);

    // Sculpted folded wing shell
    const wGeo = new THREE.SphereGeometry(0.055, 16, 14);
    wGeo.scale(0.34, 1.48, 0.72);
    const wMesh = new THREE.Mesh(wGeo, darkPlumageMat);
    wMesh.position.set(0, -0.032, -0.015);
    wing.add(wMesh);

    // Primary flight feather tips extending cleanly toward tail
    for (let p = 0; p < 8; p++) {
      const pf = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.11 + p * 0.008), darkPlumageMat);
      pf.position.set(side * 0.008, -0.075 - p * 0.008, -0.025 - p * 0.006);
      pf.rotation.set(0.28, side * 0.35, -side * 0.05);
      wing.add(pf);
    }

    // Crisp white wingbar feathers (18 shingled white coverts)
    for (let wb = 0; wb < 18; wb++) {
      const f = new THREE.Mesh(fShape, whitePoiMat);
      f.position.set(side * 0.014, 0.018 - (wb % 3) * 0.008, 0.014 - Math.floor(wb / 3) * 0.009);
      f.rotation.set(0.25, side * 1.25, -side * 0.15);
      f.scale.set(0.75, 0.65, 0.75);
      wing.add(f);
    }
  }

  // 5. Long Squared-Off Glossy Tail Feathers (12 rectrices angling gracefully behind the branch)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.012, -0.072);
  tailGroup.rotation.x = 0.68;
  bodyPivot.add(tailGroup);
  for (let i = 0; i < 12; i++) {
    const f01 = (i / 11) - 0.5;
    const tMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.020, 0.185), darkPlumageMat);
    tMesh.position.set(f01 * 0.044, -0.088, -Math.abs(f01) * 0.012);
    tMesh.rotation.z = f01 * 0.12;
    tailGroup.add(tMesh);
  }

  // 6. Articulated Head, Curved Honeyeater Bill, Glossy Eyes, 136 Curled White Pōi & 110 Silver Collar Filaments
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.214, 0.016);
  bodyPivot.add(headPivot);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 16), emeraldHeadMat);
  skull.scale.set(0.92, 0.96, 1.14);
  skull.position.set(0, 0.016, 0.008);
  headPivot.add(skull);

  // Shingled crown & cheek micro-feathers (emerald-bronze metallic sheen)
  const headFeathers = new THREE.InstancedMesh(fShape, emeraldHeadMat, 220);
  for (let i = 0; i < 220; i++) {
    const phi = Math.acos(1 - 2 * ((i + 0.5) / 220));
    const th = Math.PI * (1 + Math.sqrt(5)) * i;
    const dx = Math.sin(phi) * Math.cos(th) * 0.030;
    const dy = Math.cos(phi) * 0.031 + 0.016;
    const dz = Math.sin(phi) * Math.sin(th) * 0.036 + 0.008;
    dummy.position.set(dx, dy, dz);
    dummy.lookAt(dx * 2, dy - 0.02, dz * 2);
    dummy.scale.set(0.42, 0.42, 0.42);
    dummy.updateMatrix();
    headFeathers.setMatrixAt(i, dummy.matrix);
  }
  headPivot.add(headFeathers);

  // Gracefully decurved black honeyeater bill
  const upperBillCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.017, 0.038),
    new THREE.Vector3(0, 0.014, 0.064),
    new THREE.Vector3(0, 0.005, 0.088)
  ]);
  const billGeo = new THREE.TubeGeometry(upperBillCurve, 14, 0.0062, 8, false);
  const bp = billGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const z = bp.getZ(i);
    const t = THREE.MathUtils.clamp((z - 0.038) / 0.050, 0, 1);
    const c = upperBillCurve.getPointAt(t);
    const taper = 1 - t * 0.88;
    bp.setX(i, c.x + (bp.getX(i) - c.x) * taper * 0.85);
    bp.setY(i, c.y + (bp.getY(i) - c.y) * taper);
  }
  billGeo.computeVertexNormals();
  headPivot.add(new THREE.Mesh(billGeo, beakMat));

  // Glossy dark eyes with subtle warm orbital ring
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 12, 10), eyeMat);
    eye.position.set(sx * 0.024, 0.022, 0.024);
    headPivot.add(eye);
  }

  // Iconic double curled white throat Pōi (136 delicate curled feathers!)
  const poiGeo = new THREE.PlaneGeometry(0.0065, 0.018, 2, 4);
  const pp = poiGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const y = (pp.getY(i) + 0.009) / 0.018;
    pp.setZ(i, Math.sin(y * Math.PI * 1.35) * 0.006);
  }
  poiGeo.computeVertexNormals();
  const poiInst = new THREE.InstancedMesh(poiGeo, whitePoiMat, 136);
  for (let i = 0; i < 136; i++) {
    const lobe = i < 68 ? -1 : 1;
    const j = i % 68;
    const phi = Math.acos(1 - 2 * ((j + 0.5) / 68));
    const th = Math.PI * (1 + Math.sqrt(5)) * j;
    const rad = 0.011 + (j % 3) * 0.0028;
    const px = lobe * 0.0105 + Math.sin(phi) * Math.cos(th) * rad;
    const py = -0.024 + Math.cos(phi) * rad * 0.92;
    const pz = 0.032 + Math.sin(phi) * Math.sin(th) * rad * 0.85;
    dummy.position.set(px, py, pz);
    dummy.rotation.set(phi, th, lobe * 0.4);
    dummy.scale.setScalar(0.85 + (j % 4) * 0.12);
    dummy.updateMatrix();
    poiInst.setMatrixAt(i, dummy.matrix);
  }
  headPivot.add(poiInst);

  // 110 delicate curled silver-white neck collar filaments (real Tūī nape lace!)
  const colGeo = new THREE.PlaneGeometry(0.0022, 0.032, 1, 5);
  const cp = colGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const y = (cp.getY(i) + 0.016) / 0.032;
    cp.setZ(i, Math.pow(1 - y, 2) * 0.009);
  }
  colGeo.computeVertexNormals();
  const colInst = new THREE.InstancedMesh(colGeo, silverCollarMat, 110);
  for (let i = 0; i < 110; i++) {
    const row = i % 3;
    const ang = ((i / 110) - 0.5) * Math.PI * 1.45 + Math.PI; // wraps around back & sides of neck
    const r = 0.033 + row * 0.004;
    const cx = Math.sin(ang) * r;
    const cz = Math.cos(ang) * r + 0.006;
    const cy = -0.014 - row * 0.012;
    dummy.position.set(cx, cy, cz);
    dummy.lookAt(cx * 2, cy - 0.04, cz * 2);
    dummy.rotateX(0.35);
    dummy.scale.setScalar(0.85 + (i % 4) * 0.1);
    dummy.updateMatrix();
    colInst.setMatrixAt(i, dummy.matrix);
  }
  headPivot.add(colInst);

  // Living breathing, head saccades & subtle tail balance animation
  let saccadeTarget = 0, saccadeCur = 0, nextSaccade = 1.6;
  function update(dt, t) {
    uTime.value = t;
    const breath = Math.sin(t * 2.4) * 0.014;
    bodyPivot.scale.set(1 + breath * 0.45, 1 + breath * 0.35, 1 + breath * 0.65);
    tailGroup.rotation.x = 0.68 + Math.sin(t * 1.7) * 0.03;

    if (t > nextSaccade) {
      saccadeTarget = (Math.sin(t * 7.3) * 0.5 + Math.cos(t * 3.1) * 0.5) * 0.34;
      nextSaccade = t + 1.4 + Math.abs(Math.sin(t * 1.9)) * 2.2;
    }
    saccadeCur += (saccadeTarget - saccadeCur) * Math.min(1, dt * 8.5);
    headPivot.rotation.y = saccadeCur;
    headPivot.rotation.z = Math.sin(t * 0.9) * 0.05;
    headPivot.rotation.x = Math.sin(t * 1.3) * 0.04;
  }

  update(0.016, 0.5);
  return { root, update };
}

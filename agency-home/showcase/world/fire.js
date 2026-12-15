// The pavilion's wood fire (Kate, 13 Dec 2026: "the fire still looks fake"). The house kit's fireplace drew its cone
// flames, logs and embers inside a solid box (its "cavity" was a closed block standing proud of the surround), so all
// anyone saw was a dark box with an orange glow. This replaces everything but its travertine hearth and its light with
// an open steel firebox: a glowing ember bed with charcoal lumps, three split logs with glowing cracks, and layered
// flame tongues drawn by a shader (a teardrop flame body broken up by rising noise, hot white-yellow core to orange to
// deep red tips, soft edges, additive), a few rising sparks, and one flicker that drives the flames, the embers, the
// glow on the firebox walls and the hearth light together. Five draws in place of the old fourteen.
import * as THREE from '/pavilion/vendor/three.webgpu.min.js';
import { mergeGeometries } from '/pavilion/vendor/BufferGeometryUtils.js';

const { Fn, uniform, uv, time, vec3, float, mx_noise_float: noise, smoothstep, mix, abs, pow, max, attribute, positionLocal, positionWorld, normalLocal, length, clamp } = THREE.TSL;

// a calm, irregular flicker (no single obvious period), 0.7 to 1.05
const flickerAt = (t) => 0.86 + 0.07 * Math.sin(t * 7.3 + Math.sin(t * 2.1) * 1.7) + 0.05 * Math.sin(t * 13.7 + 1.3) + 0.04 * Math.sin(t * 23.1 + Math.sin(t * 5.7) * 2.0);

let seed = 4117; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

export function buildFire({ H }) {
  // the house kit's fireplace group: a child of the walls at (-4.65, 0.13, -5.72), its back against the chimney breast
  const g = H.archWallsGroup.children.find((o) => o.isGroup && Math.abs(o.position.x + 4.65) < 0.02 && Math.abs(o.position.z + 5.72) < 0.02);
  if (!g) return { stats: { fire: 'fireplace not found' } };
  let hearthLight = null; const removed = [];
  for (const o of [...g.children]) {
    if (o.isLight) { hearthLight = o; continue; }
    if (o.isMesh && o.geometry && o.geometry.type === 'RoundedBoxGeometry') continue;   // the travertine hearth stays
    g.remove(o); removed.push(o.geometry ? o.geometry.type : o.type);
  }
  const Y0 = 0.24;                                  // hearth top (house kit: 0.24 tall slab from the floor)
  const W = 1.14, HT = 0.58, D = 0.40, T = 0.07;    // the opening and the steel thickness
  const fireC = new THREE.Vector3();                // world centre of the fire bed, for the wall glow
  const flick = uniform(1), fireCU = uniform(new THREE.Vector3());

  // ---- the firebox: blackened steel walls, lit from inside by the fire
  const box = [];
  const slab = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); box.push(b); };
  slab(W + 2 * T, HT + T, 0.04, 0, Y0 + (HT + T) / 2, 0.02);            // back
  for (const s of [-1, 1]) slab(T, HT, D, s * (W / 2 + T / 2), Y0 + HT / 2, D / 2 + 0.02);   // sides
  slab(W + 2 * T, T, D, 0, Y0 + HT + T / 2, D / 2 + 0.02);              // top
  slab(W, 0.02, D, 0, Y0 + 0.01, D / 2 + 0.02);                          // firebrick floor
  slab(W + 2 * T + 0.04, 0.035, 0.03, 0, Y0 + HT + T + 0.0175, D + 0.035);   // a thin steel lip over the opening
  const boxMat = new THREE.MeshStandardNodeMaterial({ color: 0x100e0d, roughness: 0.85, metalness: 0.5 });
  boxMat.emissiveNode = Fn(() => {
    const d = length(positionWorld.sub(fireCU));
    const soot = noise(positionWorld.mul(22.0)).mul(0.25).add(0.75);
    return vec3(1.0, 0.34, 0.08).mul(flick).mul(soot).mul(float(0.3).div(d.mul(d).mul(16.0).add(1.0)));
  })();
  const fbox = new THREE.Mesh(mergeGeometries(box, false), boxMat); fbox.name = 'fire-box'; fbox.receiveShadow = true;
  g.add(fbox);

  // ---- the ember bed: a crust of ash and charcoal with live heat breathing through it
  const bedGeo = new THREE.PlaneGeometry(W - 0.12, D - 0.12, 1, 1); bedGeo.rotateX(-Math.PI / 2); bedGeo.translate(0, Y0 + 0.022, D / 2 + 0.02);
  const bedMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  bedMat.colorNode = Fn(() => {
    const p = positionLocal.xz.mul(13.0);
    const n = noise(vec3(p.x, p.y, time.mul(0.45))).mul(0.5).add(0.5), n2 = noise(vec3(p.x.mul(2.7), p.y.mul(2.7), time.mul(1.1).add(4.0))).mul(0.5).add(0.5);
    const edge = smoothstep(0.0, 0.12, float(0.5).sub(abs(positionLocal.x.div(W - 0.12)))).mul(smoothstep(0.0, 0.18, float(0.5).sub(abs(positionLocal.z.sub(D / 2 + 0.02).div(D - 0.12)))));
    const heat = smoothstep(0.42, 0.88, n.mul(0.7).add(n2.mul(0.3))).mul(edge).mul(flick);
    return mix(vec3(0.045, 0.03, 0.025), vec3(1.5, 0.38, 0.05), heat).add(vec3(2.0, 0.95, 0.25).mul(pow(heat, float(3.0))));
  })();
  const bed = new THREE.Mesh(bedGeo, bedMat); bed.name = 'fire-embers'; g.add(bed);

  // ---- charcoal lumps and three split logs (charred bark, cracks glowing from below)
  const wood = [];
  for (let i = 0; i < 46; i++) {
    const c = new THREE.IcosahedronGeometry(0.018 + rnd() * 0.022, 0);
    c.scale(1, 0.55 + rnd() * 0.3, 1); c.rotateY(rnd() * 6.28);
    c.translate((rnd() - 0.5) * (W - 0.22), Y0 + 0.03, D / 2 + 0.02 + (rnd() - 0.5) * (D - 0.18)); wood.push(c);
  }
  const log = (len, r, x, y, z, ry, rz) => {
    const c = new THREE.CylinderGeometry(r * 0.92, r, len, 14, 8);
    const p = c.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.sin(a * 5 + p.getY(i) * 9) + 0.04 * Math.sin(a * 11 - p.getY(i) * 17); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    c.computeVertexNormals(); c.rotateZ(rz); c.rotateY(ry); c.translate(x, y, z); wood.push(c);
  };
  log(0.66, 0.052, -0.02, Y0 + 0.07, D / 2 - 0.05, 0.08, Math.PI / 2);    // back log
  log(0.62, 0.046, 0.04, Y0 + 0.062, D / 2 + 0.09, -0.12, Math.PI / 2);   // front log
  log(0.50, 0.04, -0.06, Y0 + 0.15, D / 2 + 0.03, 0.9, Math.PI / 2 + 0.28);   // across the two, leaning
  const woodMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0.0 });
  woodMat.colorNode = Fn(() => {
    const n = noise(positionLocal.mul(vec3(26.0, 26.0, 26.0))).mul(0.5).add(0.5);
    return mix(vec3(0.035, 0.028, 0.024), vec3(0.16, 0.15, 0.14), smoothstep(0.55, 0.9, n));   // char with grey ash
  })();
  woodMat.emissiveNode = Fn(() => {
    const p = positionWorld.mul(vec3(58.0, 20.0, 58.0));
    const crack = smoothstep(0.66, 0.78, noise(p).mul(0.5).add(0.5));
    const low = smoothstep(Y0 + 0.10, Y0 + 0.025, positionLocal.y).mul(0.6).add(smoothstep(0.0, -0.7, normalLocal.y).mul(0.8)).clamp(0.0, 1.0);
    const breathe = noise(vec3(positionWorld.x.mul(8.0), positionWorld.z.mul(8.0), time.mul(0.9))).mul(0.3).add(0.85);
    return vec3(1.8, 0.42, 0.05).mul(crack.mul(low).mul(breathe).mul(flick)).add(vec3(0.5, 0.11, 0.02).mul(low.mul(flick).mul(0.12)));
  })();
  const woods = new THREE.Mesh(mergeGeometries(wood.map((x) => x.index ? x.toNonIndexed() : x), false), woodMat); woods.name = 'fire-wood'; woods.castShadow = false;
  g.add(woods);

  // ---- the flame tongues: one merged mesh of upright quads, turned each frame to face the camera
  const tongues = [];
  const lay = [[-0.20, 0.06, 0.20, 0.34], [-0.07, 0.03, 0.27, 0.50], [0.07, 0.05, 0.25, 0.46], [0.20, 0.07, 0.19, 0.31], [0.0, 0.09, 0.32, 0.40], [-0.13, 0.10, 0.17, 0.27], [0.13, 0.11, 0.17, 0.25], [-0.30, 0.04, 0.13, 0.19], [0.29, 0.05, 0.13, 0.18]];
  lay.forEach(([x, z, w, h], i) => {
    const q = new THREE.PlaneGeometry(w, h, 1, 1); q.translate(x, h / 2, z - 0.06);
    const s = new Float32Array(q.attributes.position.count).fill((i * 0.6180339 + 0.13) % 1);
    q.setAttribute('seed', new THREE.BufferAttribute(s, 1)); tongues.push(q);
  });
  const flameMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  flameMat.colorNode = Fn(() => {
    const st = uv(), y = st.y, s = attribute('seed', 'float');
    const t = time.mul(float(0.9).add(s.mul(0.4)));
    const n1 = noise(vec3(st.x.mul(2.6).add(s.mul(13.1)), y.mul(2.1).sub(t.mul(2.3)), s.mul(7.0)));
    const n2 = noise(vec3(st.x.mul(5.4).add(s.mul(3.7)), y.mul(4.5).sub(t.mul(3.9)), s.mul(3.0).add(5.0)));
    const n3 = noise(vec3(st.x.mul(11.0).add(s.mul(9.0)), y.mul(9.0).sub(t.mul(6.1)), s.mul(2.0).add(9.0)));
    const sway = smoothstep(0.04, 0.9, y);
    const x = st.x.sub(0.5).add(n1.mul(0.15).add(n2.mul(0.06)).mul(sway));
    const w = pow(float(1.0).sub(y), float(0.8)).mul(0.36).mul(smoothstep(0.0, 0.2, y).mul(0.4).add(0.6));
    const d = abs(x).div(max(w, 0.002));
    const breakup = n2.mul(0.5).add(0.5).mul(0.5).add(n3.mul(0.14)).mul(y);
    const body = float(1.0).sub(smoothstep(0.45, 1.0, d.add(breakup)));
    const vfade = smoothstep(0.0, 0.06, y).mul(float(1.0).sub(smoothstep(0.55, 0.97, y.add(n1.mul(0.2)))));
    const shape = body.mul(vfade);
    const temp = clamp(shape.mul(float(1.0).sub(d.mul(0.5))).mul(float(1.05).sub(y.mul(0.65))).mul(flick), 0.0, 1.0);
    const c1 = mix(vec3(0.5, 0.05, 0.008), vec3(1.0, 0.28, 0.03), smoothstep(0.06, 0.36, temp));
    const c2 = mix(c1, vec3(1.0, 0.62, 0.17), smoothstep(0.32, 0.66, temp));
    const c3 = mix(c2, vec3(1.0, 0.92, 0.72), smoothstep(0.66, 0.95, temp));
    return c3.mul(shape).mul(temp.mul(1.5).add(0.35)).mul(1.7);
  })();
  const flamesGroup = new THREE.Group(); flamesGroup.position.set(0, Y0 + 0.05, D / 2 + 0.06); g.add(flamesGroup);
  const flames = new THREE.Mesh(mergeGeometries(tongues, false), flameMat); flames.name = 'fire-flames'; flames.renderOrder = 6; flames.frustumCulled = false;
  flamesGroup.add(flames);

  // Share the hearth's flame geometry, shader, flicker and clock. The
  // terrace is seen almost end-on, so re-lay the split logs in two courses.
  const pit = H.archBaseGroup.children.find(o => o.isGroup &&
    Math.abs(o.position.x-4.95)<.001 && Math.abs(o.position.z-5.15)<.001);
  let terrace;
  if (pit) {
    let i=0;
    for (const part of [...pit.children]) {
      const geom=part.geometry;
      if (geom?.type === 'ConeGeometry') pit.remove(part);
      if (geom?.type === 'CylinderGeometry' && geom.parameters.radiusTop===.042) {
        const cross=i>1, offset=i%2 ? .122 : -.122;
        part.rotation.set(Math.PI/2, cross ? Math.PI/2 : 0, 0, 'YXZ');
        part.position.set(cross ? 0 : offset, cross ? .506 : .413, cross ? offset : 0);
        i++;
      }
    }
    terrace=flames.clone();
    terrace.position.y=.416; terrace.name='deck-fire';
    terrace.scale.set(1.03,1.23,1); terrace.frustumCulled=true;
    pit.add(terrace);
  }

  // ---- a few sparks lifting off the fire
  const nS = 14, spGeo = new THREE.IcosahedronGeometry(0.0045, 0);
  const spMat = new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const sparks = new THREE.InstancedMesh(spGeo, spMat, nS); sparks.frustumCulled = false; sparks.name = 'fire-sparks'; g.add(sparks);
  const sp = Array.from({ length: nS }, () => ({ x: (rnd() - 0.5) * 0.5, z: D / 2 + (rnd() - 0.3) * 0.16, ph: rnd(), v: 0.35 + rnd() * 0.35, w: rnd() * 6.28 }));
  const dm = new THREE.Object3D(), camL = new THREE.Vector3();

  // the hearth light sits in front of the opening, low, and flickers with the flames
  if (hearthLight) hearthLight.position.set(0, Y0 + 0.32, D + 0.18);

  return {
    stats: { removed: removed.length, draws: terrace ? 6 : 5, light: !!hearthLight },
    // after the house kit's own update, before the page copies the light (main.js render)
    tick(t, camera) {
      const f = flickerAt(t);
      flick.value = f;
      if (hearthLight) hearthLight.intensity = 4.4 * f;
      g.updateWorldMatrix(true, false);
      fireC.set(0, Y0 + 0.12, D / 2 + 0.02).applyMatrix4(g.matrixWorld); fireCU.value.copy(fireC);
      camL.copy(camera.position); g.worldToLocal(camL);
      const yaw = Math.atan2(camL.x - flamesGroup.position.x, camL.z - flamesGroup.position.z);
      flamesGroup.rotation.y = Math.max(-1.1, Math.min(1.1, yaw));
      if (terrace && pit.visible) {
        pit.worldToLocal(camL.copy(camera.position));
        terrace.rotation.y=Math.atan2(camL.x,camL.z);
      }
      for (let i = 0; i < nS; i++) {
        const s = sp[i], life = (s.ph + t * s.v * 0.6) % 1;
        dm.position.set(s.x + Math.sin(t * 3.1 + s.w) * 0.03 * life, Y0 + 0.08 + life * 0.5, s.z + Math.cos(t * 2.3 + s.w) * 0.02 * life);
        dm.scale.setScalar(life < 0.85 ? 1 - life * 0.6 : 0.001); dm.updateMatrix(); sparks.setMatrixAt(i, dm.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// @ts-ignore planting studio builders (plain JS)
import { buildSpeciesGeometry } from '@plant/geometry/botanicalBuilders.js';
// @ts-ignore
import { NZ_PLANTS } from '@plant/data/nzPlants.js';
import { height, coastZ, fbm } from './terrain';
import { tex } from './assets';

export function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const wind = { value: 0 };
export const floraTime = wind;
function windy(m: THREE.Material, amt: number, attr = '') {
  m.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uWind;${attr}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wp = modelMatrix * vec4(transformed,1.0);
        float k = ${amt.toFixed(3)} * max(transformed.y, 0.0);
        transformed.x += sin(uWind*1.3 + wp.x*0.4 + wp.z*0.2) * k;
        transformed.z += cos(uWind*1.1 + wp.z*0.4) * k * 0.6; }`);
  };
  return m;
}
// ---------- leaf + flower textures (canvas, drawn once) ----------
function leafTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d')!;
  x.clearRect(0, 0, 128, 256);
  const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, '#2c4526'); g.addColorStop(0.5, '#3d5a31'); g.addColorStop(1, '#2a4024');
  x.fillStyle = g; x.beginPath(); x.moveTo(64, 4); x.bezierCurveTo(118, 60, 116, 190, 64, 252); x.bezierCurveTo(12, 190, 10, 60, 64, 4); x.fill();
  x.strokeStyle = 'rgba(190,200,160,0.55)'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 8); x.lineTo(64, 250); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function stamenTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d')!; const r = rng(7);
  for (let i = 0; i < 140; i++) {
    const a = r() * Math.PI * 2, l = 30 + r() * 30;
    const ex = 64 + Math.cos(a) * l, ey = 64 + Math.sin(a) * l;
    x.strokeStyle = `rgb(${190 + r() * 40 | 0},${10 + r() * 20 | 0},${24 + r() * 20 | 0})`; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(64 + Math.cos(a) * 6, 64 + Math.sin(a) * 6); x.lineTo(ex, ey); x.stroke();
    x.fillStyle = r() < 0.7 ? '#f2c94a' : '#e0383a'; x.beginPath(); x.arc(ex, ey, 1.8, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// ---------- pōhutukawa: low, wide, many-stemmed, leaning seaward; domed crown of leaf sprays, crimson in December ----------
function tube(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, seg = 7) {
  const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), seg, 1, true);
  g.translate(0, a.distanceTo(b) / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q); g.translate(a.x, a.y, a.z);
  return g;
}
let leafMat: THREE.Material | null = null, flowerMat: THREE.Material | null = null, barkMat: THREE.Material | null = null;
function sprayGeometry() {
  // one twig tip: 16 leaves in a loose rosette, cupped
  const parts: THREE.BufferGeometry[] = [];
  const r = rng(3);
  for (let i = 0; i < 16; i++) {
    const g = new THREE.PlaneGeometry(0.11, 0.22, 1, 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k); pos.setZ(k, -Math.abs(pos.getX(k)) * 0.4 + (y + 0.11) * (y + 0.11) * 0.8); }
    g.translate(0, 0.11, 0);
    g.rotateX(-0.5 - r() * 0.9);
    g.rotateY(i * 2.4 + r() * 0.4);
    g.translate((r() - 0.5) * 0.12, (r() - 0.5) * 0.1 + i * 0.006, (r() - 0.5) * 0.12);
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}
export function pohutukawa(seed: number, scale = 1, flowering = 0.55) {
  const r = rng(seed);
  if (!leafMat) {
    leafMat = windy(new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }), 0.0);
    flowerMat = new THREE.MeshStandardMaterial({ map: stamenTexture(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6, emissive: 0x3a0306 });
    barkMat = new THREE.MeshStandardMaterial({ color: 0x4f4339, roughness: 0.95 });
  }
  const segs: THREE.BufferGeometry[] = [];
  const tips: { p: THREE.Vector3; d: THREE.Vector3 }[] = [];
  const grow = (o: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    let p = o.clone(), d = dir.clone().normalize(), R = rad;
    const steps = depth === 0 ? 5 : 3;
    for (let s = 0; s < steps; s++) {
      d.x += (r() - 0.5) * 0.35; d.z += (r() - 0.5) * 0.35; d.y += (r() - 0.55) * 0.2; d.y = Math.max(d.y, depth > 1 ? 0.05 : 0.18); d.normalize();
      const q = p.clone().addScaledVector(d, len / steps); const R2 = R * 0.86;
      segs.push(tube(p, q, R, R2, depth === 0 ? 9 : 6)); p = q; R = R2;
    }
    if (depth >= 3) { tips.push({ p, d }); return; }
    const n = depth === 0 ? 3 : 2 + (r() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const nd = new THREE.Vector3(d.x * 0.6 + Math.cos(a) * 0.8, d.y * 0.5 + 0.15 + r() * 0.2, d.z * 0.6 + Math.sin(a) * 0.8);
      grow(p, nd, len * (0.62 + r() * 0.12), R * 0.78, depth + 1);
    }
    tips.push({ p, d });
  };
  const stems = 3 + Math.floor(r() * 2);
  for (let i = 0; i < stems; i++) {
    const a = i / stems * Math.PI * 2 + r();
    grow(new THREE.Vector3(Math.cos(a) * 0.2, -0.3, Math.sin(a) * 0.2), new THREE.Vector3(Math.cos(a) * 0.9, 0.7, Math.sin(a) * 0.9 + 0.35), 3.2, 0.26, 0);
  }
  const group = new THREE.Group();
  const bark = new THREE.Mesh(mergeGeometries(segs)!, barkMat!); bark.castShadow = true; bark.receiveShadow = true; group.add(bark);
  // sprays fill a dome shell over the tips
  const spray = sprayGeometry();
  const mats: THREE.Matrix4[] = []; const fl: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
  for (const t of tips) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const off = new THREE.Vector3((r() - 0.5) * 1.3, (r() - 0.2) * 0.6, (r() - 0.5) * 1.3);
      const p = t.p.clone().add(off);
      e.set((r() - 0.5) * 0.9, r() * 6.28, (r() - 0.5) * 0.9); q.setFromEuler(e);
      const k = 1.6 + r() * 1.2; s.set(k, k, k);
      m.compose(p, q, s); mats.push(m.clone());
      if (r() < flowering && off.y > -0.05) { const fp = p.clone().add(new THREE.Vector3(0, 0.28 * k, 0)); fl.push(new THREE.Matrix4().compose(fp, new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + (r() - 0.5) * 0.8, 0, r() * 6)), new THREE.Vector3(0.2, 0.2, 0.2).multiplyScalar(0.8 + r() * 0.5))); }
    }
  }
  const leaves = new THREE.InstancedMesh(spray, leafMat!, mats.length);
  mats.forEach((mm, i) => leaves.setMatrixAt(i, mm));
  const cr = new THREE.Color();
  for (let i = 0; i < mats.length; i++) { cr.setHSL(0.27 + r() * 0.04, 0.3, 0.55 + r() * 0.35); leaves.setColorAt(i, cr); }
  leaves.castShadow = true; leaves.receiveShadow = true; group.add(leaves);
  if (fl.length) {
    const fg = new THREE.PlaneGeometry(1, 1);
    const fls = new THREE.InstancedMesh(fg, flowerMat!, fl.length); fl.forEach((mm, i) => fls.setMatrixAt(i, mm));
    // second crossed card so tufts read from the side
    const fls2 = new THREE.InstancedMesh(fg, flowerMat!, fl.length); fl.forEach((mm, i) => fls2.setMatrixAt(i, mm.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))));
    group.add(fls, fls2);
  }
  group.scale.setScalar(scale);
  return group;
}
// ---------- nīkau + harakeke from the Landscape & Pool Studio's botanical builders ----------
const plantCache: Record<string, THREE.BufferGeometry> = {};
let plantMat: THREE.Material | null = null;
export function studioPlant(id: string) {
  if (!plantCache[id]) plantCache[id] = buildSpeciesGeometry(NZ_PLANTS.find((p: any) => p.id === id));
  if (!plantMat) plantMat = windy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }), 0.012);
  const mesh = new THREE.Mesh(plantCache[id], plantMat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
// ---------- rocks: greywacke boulders, flattened and fractured ----------
let rockMat: THREE.Material | null = null;
export function rock(seed: number, size: number) {
  const r = rng(seed);
  const g = new THREE.IcosahedronGeometry(1, 3);
  const p = g.attributes.position as THREE.BufferAttribute; const v = new THREE.Vector3();
  const cut = new THREE.Vector3(r() - 0.5, 0.6, r() - 0.5).normalize();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let k = 1 + (fbm(v.x * 2 + seed, v.z * 2 + v.y * 1.7, 4) - 0.5) * 0.7;
    v.multiplyScalar(k);
    const dd = v.dot(cut) - 0.55; if (dd > 0) v.addScaledVector(cut, -dd * 0.85); // a fracture face
    v.y *= 0.55;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  if (!rockMat) rockMat = new THREE.MeshStandardMaterial({ map: tex('rock_face_03.webp', 2, 2), normalMap: tex('rock_face_03-normal.webp', 2, 2, false), normalScale: new THREE.Vector2(1.2, 1.2), color: 0x8a8378, roughness: 0.92 });
  const mesh = new THREE.Mesh(g, rockMat); mesh.scale.setScalar(size); mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
export function placeOnGround(o: THREE.Object3D, x: number, z: number, sink = 0) { o.position.set(x, height(x, z) - sink, z); return o; }
export function buildCoastFlora(lowQ: boolean) {
  const root = new THREE.Group();
  const r = rng(11);
  // pōhutukawa along the bluff top and clinging to the slope
  const pts: [number, number, number][] = [[-28, -22, 1.05], [-14, -19, 0.9], [20, -20, 1.1], [33, -14, 1.0], [-40, -12, 0.95], [48, -4, 1.0], [-55, -6, 1.1], [8, -16, 0.75], [62, 6, 0.9], [-70, 2, 1.0]];
  for (const [x, z, s] of ([] as typeof pts)) {
    const t = pohutukawa(Math.floor(x * 13 + z * 7), s);
    t.rotation.y = r() * 0.6 - 0.3;
    root.add(placeOnGround(t, x, z, 0.3));
  }
  // nīkau groves either side of the house
  const nik: [number, number][] = [[-22, -38], [-24, -42], [-20, -45], [24, -50], [27, -46], [29, -52], [-31, -30], [36, -32], [40, -36]];
  for (const [x, z] of ([] as typeof nik)) { const n = studioPlant('nikau'); n.scale.setScalar(1.3 + r() * 0.7); n.rotation.y = r() * 6; root.add(placeOnGround(n, x, z, 0.1)); }
  // harakeke drifts on the bluff and at the beach head
  const nH = 0;
  for (let i = 0; i < nH; i++) {
    const x = (r() - 0.5) * 120; const z = -6 - r() * 30;
    const d = coastZ(x) - z; if (d < 14 || d > 46) continue;
    if (Math.abs(x) < 20 && z < -30) continue;
    const h = studioPlant('harakeke'); h.scale.setScalar(0.9 + r() * 0.6); h.rotation.y = r() * 6;
    root.add(placeOnGround(h, x, z, 0.05));
  }
  // boulders: headland toes and the beach ends
  const nR = lowQ ? 50 : 110;
  for (let i = 0; i < nR; i++) {
    const side = r() < 0.5 ? 1 : -1;
    const x = side > 0 ? 55 + r() * 70 : -70 - r() * 70;
    const z = coastZ(x) + (r() - 0.35) * 7;
    const rr = rock(i * 17 + 3, 0.6 + r() * r() * 3.2); rr.rotation.y = r() * 6;
    const gx = x, gz = z; rr.position.set(gx, Math.max(height(gx, gz), -1.2) - 0.35 * rr.scale.y, gz);
    root.add(rr);
  }
  return root;
}

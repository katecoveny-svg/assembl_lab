import * as THREE from 'three';
import { tex } from './assets';
// One analytic landform: a bay with a beach, a bluff up to a house terrace, headlands both sides.
export const SEA = 0;
export const FLOOR = 10; // house floor level
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(x: number, z: number) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, z: number, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; }
export function coastZ(x: number) {
  return 14 + 5 * Math.sin(x * 0.031 + 0.6) + 70 * Math.exp(-(((x - 105) / 38) ** 2)) + 48 * Math.exp(-(((x + 120) / 34) ** 2));
}
export function height(x: number, z: number) {
  const d = coastZ(x) - z; // metres inland of the waterline
  let h: number;
  if (d < 0) h = Math.max(-22, d * 0.16);
  else h = Math.min(d, 22) * 0.055;
  // bluff up to the terrace
  h += sstep(18, 44, d) * 8.6;
  // the headlands: high ground that runs out to sea, cliffs where it meets the water
  const ridgeE = 34 * Math.exp(-(((x - 112) / 34) ** 2)) * sstep(-30, 10, d);
  const ridgeW = 22 * Math.exp(-(((x + 128) / 30) ** 2)) * sstep(-30, 10, d);
  h += ridgeE + ridgeW;
  // hills behind
  h += sstep(40, 140, d) * 14 * (0.6 + 0.8 * fbm(x * 0.008, z * 0.008, 3));
  h += (fbm(x * 0.05, z * 0.05, 4) - 0.5) * (d > 2 ? 1.6 : 0.5);
  // gully under the cantilever (east end of the house)
  h -= 3.2 * Math.exp(-(((x - 22) / 7) ** 2) - (((z + 40) / 9) ** 2));
  // the house terrace: level ground
  const pad = sstep(1, 0, Math.max(Math.abs(x + 1) - 17, 0) / 4 + Math.max(Math.abs(z + 46) - 12, 0) / 3);
  h = h + (FLOOR - 0.45 - h) * pad;
  return h;
}
export function buildTerrain(lowQ: boolean) {
  const size = 900, seg = lowQ ? 260 : 420;
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -150);
  const p = g.attributes.position as THREE.BufferAttribute;
  // warp the grid to be denser near the scene centre
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i) + 150;
    const w = (v: number) => Math.sign(v) * Math.pow(Math.abs(v) / 450, 1.6) * 450;
    x = w(x); z = w(z) - 150 + 0;
    p.setXYZ(i, x, height(x, z), z);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  const sand = new THREE.Color(0xcdb38c), wetSand = new THREE.Color(0x8a7458), rock = new THREE.Color(0x5b5249), grass = new THREE.Color(0x5d6a3c), scrub = new THREE.Color(0x2f3f26), dry = new THREE.Color(0x8a8a55);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const slope = 1 - n.getY(i);
    const d = coastZ(x) - z;
    const nn = fbm(x * 0.08, z * 0.08, 3);
    if (d < 1.5) c.copy(wetSand).lerp(sand, sstep(-2, 1.5, d));
    else if (d < 15 && y < 2.2) c.copy(sand);
    else { c.copy(grass).lerp(scrub, sstep(0.4, 0.6, fbm(x * 0.25, z * 0.25, 3))).lerp(dry, sstep(0.62, 0.85, fbm(x * 0.02, z * 0.02, 2)) * 0.5); c.lerp(sand, sstep(2.6, 1.6, y) * sstep(30, 10, d)); }
    if (y < -0.2) c.copy(wetSand).multiplyScalar(0.8);
    c.lerp(rock, sstep(0.28, 0.5, slope + (nn - 0.5) * 0.15));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, map: tex('aerial_grass_rock.webp', 160, 160), normalMap: tex('aerial_grass_rock-n.webp', 160, 160, false) });
  m.color.setScalar(1.25);
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}
// heightmap for the ocean (depth, foam): covers x in [-300,300], z in [-200,400]
export const HM = { x0: -300, z0: -200, size: 600, res: 256 };
export function heightTexture() {
  const r = HM.res, data = new Uint16Array(r * r);
  for (let j = 0; j < r; j++) for (let i = 0; i < r; i++) {
    const x = HM.x0 + (i + 0.5) / r * HM.size, z = HM.z0 + (j + 0.5) / r * HM.size;
    data[j * r + i] = THREE.DataUtils.toHalfFloat(height(x, z));
  }
  const t = new THREE.DataTexture(data, r, r, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

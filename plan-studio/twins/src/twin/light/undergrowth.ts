// What grows at ankle height round a generated home: rough grass where it has been cleared, and piupiu, crown fern, under the trees.
// Proposed, like the rest of the planting; the drawings and the survey say nothing about it.
import * as THREE from 'three/webgpu';
import { frond } from '../nativeTrees';
import { leafOf } from './surfaces';

const rng = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** one tuft of grass: blades from one root, each bending over its own way, dark at the foot and dry at the tip */
function tuft(seed: number, blades: number, rows: number) {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.283, lean = 0.12 + r() * 0.62, len = 0.16 + r() * r() * 0.34, w = 0.0035 + r() * 0.004, x0 = Math.cos(a) * r() * 0.075, z0 = Math.sin(a) * r() * 0.075, dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx, dry = r(), base = pos.length / 3;
    for (let k = 0; k <= rows; k++) {
      const t = k / rows, th = lean * (0.35 + 1.25 * t), out = Math.sin(th) * len * t, up = Math.cos(th * 0.8) * len * t, hw = w * (1 - t * 0.92), sh = 0.32 + 0.68 * t;
      const c = [0.1 + 0.16 * dry * t, 0.135 + 0.075 * dry * t, 0.045 + 0.035 * dry * t];
      for (const s of [-1, 1]) { pos.push(x0 + dx * out + sx * hw * s, up - 0.015, z0 + dz * out + sz * hw * s); nor.push(-dx * Math.sin(th) * 0.35, 1, -dz * Math.sin(th) * 0.35); col.push(c[0] * sh, c[1] * sh, c[2] * sh); }
      if (k < rows) { const i = base + k * 2; idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

export function undergrowth(o: { at: { x: number; z: number }; groundAt: (x: number, z: number) => number; cover: (x: number, z: number) => number; blocked: (x: number, z: number) => boolean; few: boolean; /** a lawn: short, close and green, all over */ mown?: boolean; /** how much further out a large building pushes it all */ out?: number }) {
  const out = o.out ?? 0;
  const g = new THREE.Group(); g.name = 'undergrowth'; const r = rng(77), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const leaf = leafOf(new THREE.MeshStandardMaterial({ name: 'grass_leaf', vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
  const mown = !!o.mown, want = o.few ? (mown ? 5000 : 3000) : mown ? 26000 : 13000, kinds = 3, spots: [number, number, number, number][][] = [[], [], []], ferns: [number, number, number][] = [];
  for (let i = 0; i < want * 3 && spots[0].length + spots[1].length + spots[2].length < want; i++) {
    const d = mown ? 2 + (40 + out) * r() : 4 + out * 0.6 + (26 + out * 0.5) * Math.sqrt(r()) * Math.sqrt(0.3 + 0.7 * r()), a = r() * 6.283, x = o.at.x + Math.cos(a) * d, z = o.at.z + Math.sin(a) * d; if (o.blocked(x, z)) continue;
    const k = o.cover(x, z); if (r() < k * 1.7) continue;
    // grass comes in patches, thinner towards the trees
    const p = Math.sin(x * 0.7 + 1.3) * Math.cos(z * 0.63) + Math.sin(x * 0.31 - z * 0.42 + 2) * 0.8; if (!mown && r() > 0.7 + p * 0.26) continue;
    spots[Math.floor(r() * kinds)].push([x, z, (0.75 + r() * 0.75) * (mown ? 0.2 : 1), 0.75 + 0.5 * r()]);
  }
  for (let i = 0; i < 6000 && ferns.length < (o.few ? 60 : 210); i++) { const d = 7 + out + 30 * Math.sqrt(r()), a = r() * 6.283, x = o.at.x + Math.cos(a) * d, z = o.at.z + Math.sin(a) * d; if (!o.blocked(x, z) && o.cover(x, z) > 0.34 && Math.sin(x * 0.45 + 2) * Math.cos(z * 0.5) > -0.25) ferns.push([x, z, 0.62 + r() * 0.5]); }
  spots.forEach((list, k) => {
    if (!list.length) return; const im = new THREE.InstancedMesh(tuft(11 + k * 7, o.few ? 8 : mown ? 11 : 13, mown ? 1 : o.few ? 2 : 3), leaf, list.length);
    list.forEach(([x, z, h, tone], i) => { m.compose(v.set(x, o.groundAt(x, z), z), q.setFromEuler(e.set((r() - 0.5) * 0.25, r() * 6.283, (r() - 0.5) * 0.25)), mown ? s.set(h * 2.6, h, h * 2.6) : s.set(h * 1.15, h, h * 1.15)); im.setMatrixAt(i, m); im.setColorAt(i, mown ? c.setRGB(tone * (0.68 + r() * 0.16), tone * 1.12, tone * 0.72) : c.setRGB(tone * (0.95 + r() * 0.25), tone, tone * 0.9)); });
    im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true; im.receiveShadow = true; im.frustumCulled = false; im.name = 'grass'; im.raycast = () => {}; g.add(im);
  });
  if (ferns.length) {
    const each = 9, im = new THREE.InstancedMesh(frond(45, 15, 1, false, 9).geo(), leafOf(new THREE.MeshStandardMaterial({ name: 'piupiu_frond', vertexColors: true, roughness: 0.62 })), ferns.length * each); let n = 0;
    ferns.forEach(([x, z, L], f) => { const y = o.groundAt(x, z); for (let k = 0; k < each; k++) { const az = (k / each) * 6.283 + f + r() * 0.35, up = 0.95 - r() * 0.4, len = L * (0.8 + r() * 0.35); m.compose(v.set(x, y + 0.03, z), q.setFromEuler(e.set(-up, -az + Math.PI / 2, (r() - 0.5) * 0.3, 'YXZ')), s.set(len, len, len)); im.setMatrixAt(n, m); const t = 0.8 + r() * 0.45; im.setColorAt(n++, c.setRGB(t, t * 1.06, t * 0.86)); } });
    im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.name = 'piupiu'; im.raycast = () => {}; g.add(im);
  }
  g.userData = { kind: 'planting', name: 'Ground cover', source: 'proposed', note: mown ? 'A lawn, and piupiu (crown fern) under the trees: proposed, modelled in code.' : 'Rough grass, and piupiu (crown fern) under the trees: proposed, modelled in code.' };
  return g;
}

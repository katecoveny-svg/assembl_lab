// Lines drawn on the house itself: a size marked along a floor, the edge of a patch of sun. They are flat strokes a few millimetres off whatever
// they lie on, so a sofa stands in front of them and they get smaller with distance like everything else. Whatever is in front only dims them.
import * as THREE from 'three/webgpu';
import { attribute, float, uniform, vec3 } from 'three/tsl';

type N = ReturnType<typeof float> & Record<string, any>;
/** how a colour has to be drawn to come out the same however wide the eye is open (app.ts sets it each frame) */
export const eye = uniform(1);
/** plum, and the white of paper, as this film shows them */
export const PLUM = [0.036, 0.013, 0.031], PAPER = [1.9, 1.86, 1.78];

export class Ink {
  readonly group = new THREE.Group(); private pos: THREE.BufferAttribute; private much: THREE.BufferAttribute; private n = 0; private geo = new THREE.BufferGeometry(); private most: number;
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private s = new THREE.Vector3(); private u = new THREE.Vector3();
  /** `through`: how much of it shows through what stands in front of it; `order`: what is drawn over what */
  constructor(most = 5000, colour = PLUM, through = 0.17, order = 7) {
    this.most = most; this.pos = new THREE.BufferAttribute(new Float32Array(most * 18), 3); this.much = new THREE.BufferAttribute(new Float32Array(most * 6), 1); this.pos.setUsage(THREE.DynamicDrawUsage); this.much.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.pos); this.geo.setAttribute('much', this.much); this.geo.setDrawRange(0, 0); this.group.name = 'ink';
    for (const behind of [false, true]) {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: !behind, side: THREE.DoubleSide, fog: false }) as any; m.name = behind ? 'ink_behind' : 'ink'; m.userData.ours = true;
      m.colorNode = vec3(...(colour as [number, number, number])).div(eye as any); m.opacityNode = (attribute('much', 'float') as unknown as N).mul(behind ? through : 1); if (!behind) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
      const o = new THREE.Mesh(this.geo, m); o.frustumCulled = false; o.renderOrder = order + (behind ? 1 : 0); o.raycast = () => {}; o.castShadow = o.receiveShadow = false; this.group.add(o);
    }
  }
  clear() { this.n = 0; return this; }
  /** one stroke from a to b, `wide` across, lying in the surface that faces `up` */
  line(ax: number, ay: number, az: number, bx: number, by: number, bz: number, wide: number, up: ArrayLike<number> = [0, 1, 0], much = 1) {
    if (this.n >= this.most || much <= 0.003) return this; const { a, b, s, u } = this; a.set(ax, ay, az); b.set(bx, by, bz); s.subVectors(b, a); if (s.lengthSq() < 1e-10) return this; u.set(up[0], up[1], up[2]); s.cross(u).normalize().multiplyScalar(wide / 2);
    const p = this.pos.array as Float32Array, o = this.n * 18, q = this.much.array as Float32Array, k = [ax - s.x, ay - s.y, az - s.z, bx - s.x, by - s.y, bz - s.z, bx + s.x, by + s.y, bz + s.z, ax + s.x, ay + s.y, az + s.z]; for (const [i, c] of [0, 1, 2, 0, 2, 3].entries()) for (let e = 0; e < 3; e++) p[o + i * 3 + e] = k[c * 3 + e]; q.fill(much, this.n * 6, this.n * 6 + 6); this.n++; return this;
  }
  done() { this.pos.clearUpdateRanges(); this.much.clearUpdateRanges(); if (this.n) { this.pos.addUpdateRange(0, this.n * 18); this.much.addUpdateRange(0, this.n * 6); } this.pos.needsUpdate = this.much.needsUpdate = true; this.geo.setDrawRange(0, this.n * 6); this.group.visible = this.n > 0; }
  get many() { return this.n; }
}

/** where a level is crossed on a grid of numbers, as pairs of ends [x, z, x, z, …] in squares; `edge` stands for what is off the grid */
export function contour(v: Float32Array, w: number, h: number, level: number, edge = -9): number[] {
  const out: number[] = [], at = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? edge : v[j * w + i]), cut = (a: number, b: number) => (Math.abs(b - a) < 1e-9 ? 0.5 : (level - a) / (b - a));
  for (let j = -1; j < h; j++) for (let i = -1; i < w; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), k = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0); if (k === 0 || k === 15) continue;
    const T = [i + cut(a, b), j], R = [i + 1, j + cut(b, c)], B = [i + cut(d, c), j + 1], L = [i, j + cut(a, d)], put = (p: number[], q: number[]) => out.push(p[0], p[1], q[0], q[1]);
    if (k === 1 || k === 14) put(L, T); else if (k === 2 || k === 13) put(T, R); else if (k === 3 || k === 12) put(L, R); else if (k === 4 || k === 11) put(R, B); else if (k === 6 || k === 9) put(T, B); else if (k === 7 || k === 8) put(L, B); else if (k === 5) { put(L, T); put(R, B); } else { put(T, R); put(L, B); }
  }
  return out;
}
/** those ends joined up into runs, each a list of [x, z], and the corners taken off */
export function runs(ends: number[], smooth = 2): [number, number][][] {
  const key = (x: number, z: number) => `${Math.round(x * 512)},${Math.round(z * 512)}`, at = new Map<string, number[]>(), n = ends.length / 4, used = new Uint8Array(n); for (let i = 0; i < n; i++) for (const e of [0, 2]) { const k = key(ends[i * 4 + e], ends[i * 4 + e + 1]); const l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
  const out: [number, number][][] = [], follow = (p: [number, number][]) => { for (;;) { const [x, z] = p[p.length - 1], i = at.get(key(x, z))?.find((q) => !used[q]); if (i === undefined) return; used[i] = 1; const a = key(ends[i * 4], ends[i * 4 + 1]) === key(x, z); p.push(a ? [ends[i * 4 + 2], ends[i * 4 + 3]] : [ends[i * 4], ends[i * 4 + 1]]); } };
  for (let i = 0; i < n; i++) { if (used[i]) continue; used[i] = 1; const p: [number, number][] = [[ends[i * 4], ends[i * 4 + 1]], [ends[i * 4 + 2], ends[i * 4 + 3]]]; follow(p); p.reverse(); follow(p); out.push(p); }
  return out.filter((p) => p.length > 5).map((p) => { let q = p; const shut = key(...p[0]) === key(...p[p.length - 1]); for (let s = 0; s < smooth; s++) { const m = q.map((c, i) => { const a = q[i - 1] ?? (shut ? q[q.length - 2] : c), b = q[i + 1] ?? (shut ? q[1] : c); return [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4] as [number, number]; }); q = m; } return q; });
}

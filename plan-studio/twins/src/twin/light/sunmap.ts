// Where the sun has been, laid over the floor it has been on, in bands like the heights on a map: a deeper gold for every so many hours of it. The gold is
// a stain and not a paint: what light there is on the boards is kept, and so is their grain, in the sun as in the shade. The lines between bands lie on top.
import * as THREE from 'three/webgpu';
import { abs, clamp, float, fwidth, mix, smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl';
import { hadBy, type FloorDay } from './floorsun';
import { eye } from './ink';

type N = ReturnType<typeof float> & Record<string, any>;
export class SunMap {
  private meshes: THREE.Mesh[] = []; private tex: THREE.DataTexture | null = null; private data: Uint16Array | null = null; day: FloorDay | null = null;
  /** how strongly it shows; how deep the gold is (dark red boards out of doors take less of it than a pale floor); the most any place has; and how many hours from one line to the next */
  much = uniform(0); deep = uniform(1); private most = uniform(1); private each = uniform(1);
  private mats: THREE.MeshBasicNodeMaterial[]; private slot = texture(new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType)); private size = uniform(new THREE.Vector2(1, 1));
  constructor(readonly into: THREE.Object3D) {
    const make = (name: string) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }) as any; m.name = name; m.userData.ours = true; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; return m; }, stain = make('sun_map'), line = make('sun_lines'); this.mats = [stain, line];
    stain.blending = THREE.CustomBlending; stain.blendEquation = THREE.AddEquation; stain.blendSrc = THREE.DstColorFactor; stain.blendDst = THREE.ZeroFactor; stain.blendSrcAlpha = THREE.ZeroFactor; stain.blendDstAlpha = THREE.OneFactor;
    // read smoothly between the squares: four looks, each between four of them
    const size = this.size as unknown as N, p = (uv() as unknown as N).mul(size).sub(0.5) as N, i = p.floor() as N, f = p.sub(i) as N, f2 = f.mul(f) as N, f3 = f2.mul(f) as N, w0 = f3.mul(-1).add(f2.mul(3)).sub(f.mul(3)).add(1).div(6) as N, w1 = f3.mul(3).sub(f2.mul(6)).add(4).div(6) as N, w3 = f3.div(6) as N, w2 = float(1).sub(w0 as any).sub(w1 as any).sub(w3 as any) as unknown as N, g0 = w0.add(w1) as N, g1 = w2.add(w3) as N, h0 = i.sub(1).add(w1.div(g0)).add(0.5).div(size) as N, h1 = i.add(1).add(w3.div(g1)).add(0.5).div(size) as N;
    const s = (x: N, y: N) => ((this.slot as any).sample(vec2(x as any, y as any)).level(0).x as N), had = s(h0.x, h0.y).mul(g0.x).add(s(h1.x, h0.y).mul(g1.x)).mul(g0.y).add(s(h0.x, h1.y).mul(g0.x).add(s(h1.x, h1.y).mul(g1.x)).mul(g1.y)).toVar() as N;
    // one band ends and the next begins within a pixel, however near or far off: the first is anything up to half a step, and then one for each step
    const q = had.div(this.each as any) as N, w = fwidth(q as any).clamp(1e-4, 0.5) as unknown as N, near = q.add(0.5).floor() as N, edge = q.sub(near) as N, band = near.sub(1).add(smoothstep(w.negate(), w, edge as any) as any) as unknown as N, t = clamp(band.div((this.most as unknown as N).div(this.each as any).floor().max(1)), 0, 1) as unknown as N;
    const lip = float(1).sub(smoothstep(0.7, 1.7, abs(edge as any).div(w) as any)).mul(smoothstep(0.5, 0.7, q as any)).mul(smoothstep(0.42, 0.2, w as any)) as unknown as N;
    const gold = mix(vec3(1.06, 0.93, 0.62), vec3(1.16, 0.62, 0.17), t as any); stain.colorNode = mix(vec3(1), gold, smoothstep(0.015, 0.12, had as any).mul(this.much as any).mul(this.deep as any) as any);
    line.colorNode = vec3(2.1, 1.9, 1.5).div(eye as any); line.opacityNode = lip.mul(0.85).mul(this.much as any);
  }
  /** takes a floor's day */
  set(day: FloorDay) {
    this.drop(); this.day = day; const { w, h, cell, x0, z0, y, low } = day, g = new THREE.PlaneGeometry(w * cell, h * cell, w, h); g.rotateX(-Math.PI / 2); const p = g.getAttribute('position'), u = g.getAttribute('uv');
    // it lies on a rug as well as on the boards
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const k = j * (w + 1) + i; let up = 0; for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) if (a >= 0 && b >= 0 && a < w && b < h) up = Math.max(up, low[b * w + a]); p.setXYZ(k, x0 + i * cell, y + up + 0.004, z0 + j * cell); u.setXY(k, i / w, j / h); }
    g.computeVertexNormals(); this.data = new Uint16Array(w * h * 4); this.tex = new THREE.DataTexture(this.data, w, h, THREE.RGBAFormat, THREE.HalfFloatType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true; (this.slot as any).value = this.tex; (this.size.value as THREE.Vector2).set(w, h);
    this.most.value = Math.max(0.5, day.most.hours); this.each.value = day.most.hours > 5.2 ? 2 : day.most.hours > 2.6 ? 1 : day.most.hours > 1.3 ? 0.5 : 0.25; this.meshes = this.mats.map((k, i) => { const m = new THREE.Mesh(g, k); m.name = k.name; m.frustumCulled = false; m.renderOrder = 5 + i; m.raycast = () => {}; this.into.add(m); return m; }); this.at(-1);
  }
  get step() { return this.each.value as number; }
  /** as it stands at an hour of that day */
  at(hour: number) {
    const f = this.day; if (!f || !this.data || !this.tex) return; const half = THREE.DataUtils.toHalfFloat, n = f.w * f.h, v = new Float32Array(n); for (let k = 0; k < n; k++) v[k] = f.on[k] ? hadBy(f.spans, k, hour) : 0; this.calm(v, f);
    for (let k = 0; k < n; k++) { this.data[k * 4] = half(v[k]); this.data[k * 4 + 3] = 15360; }
    this.tex.needsUpdate = true;
  }
  /** takes the fret out of the edges, a hand's width of it, and more where the sun comes dappled through trees and an hour of it is a lot. Only between places that are floor */
  private calm(v: Float32Array, f: FloorDay) {
    const { w, h, on } = f, r = Math.max(1, Math.round((this.step >= 2 ? 0.14 : this.step >= 1 ? 0.055 : this.step >= 0.5 ? 0.09 : 0.13) / f.cell)), t = (this.spare = this.spare?.length === v.length ? this.spare : new Float32Array(v.length));
    for (let turn = 0; turn < 2; turn++) for (const along of [true, false]) { const n = along ? w : h, m = along ? h : w, a = along ? 1 : w, b = along ? w : 1; for (let j = 0; j < m; j++) { let sum = 0, c = 0; const at = (i: number) => j * b + i * a; for (let i = 0; i < Math.min(r, n); i++) if (on[at(i)]) { sum += v[at(i)]; c++; } for (let i = 0; i < n; i++) { if (i + r < n && on[at(i + r)]) { sum += v[at(i + r)]; c++; } if (i - r - 1 >= 0 && on[at(i - r - 1)]) { sum -= v[at(i - r - 1)]; c--; } t[at(i)] = on[at(i)] && c ? sum / c : 0; } } v.set(t); }
  }
  private spare?: Float32Array;
  drop() { for (const m of this.meshes) m.removeFromParent(); this.meshes[0]?.geometry.dispose(); this.meshes = []; this.tex?.dispose(); this.tex = null; this.day = null; }
}

// The light that is not the sun's own: from the sky, off the ground, through leaves. Traced for five ages of the garden and kept as a
// grid of places, each knowing how much arrives and from which side. A leaf asks for the light where it is, in the year it is.
import * as THREE from 'three/webgpu'
import { Fn, texture3D, uniform, vec3, vec4, float, mix, max, dot, clamp, smoothstep, abs, length, cameraPosition } from 'three/tsl'
import { load, MIST } from './kit.js'
export async function air () {
  let f = null; try { f = await load('air') } catch (e) { /* not traced yet: an even sky */ }
  if (!f) return { ages: [0, 30], set () {}, at: (pos, n) => { const k = n.y.mul(.5).add(.5), h = smoothstep(-6, 9, pos.y).mul(.45).add(.55); return mix(vec3(.20, .175, .12), vec3(.62, .74, .95), k).mul(h) } }
  const M = f.meta, box = (b, d, e) => { const [nx, ny, nz] = b.n, n = nx * ny * nz, mk = src => { const t = new THREE.Data3DTexture(src, nx, ny, nz); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t }, out = []
    for (let a = 0; a < d.length / (n * 3); a++) { const A = new Uint8Array(n * 4), B = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { A[i * 4 + c] = d[(a * n + i) * 3 + c]; B[i * 4 + c] = e[(a * n + i) * 3 + c] + 128 } A[i * 4 + 3] = B[i * 4 + 3] = 255 } out.push([mk(A), mk(B)]) } return out }
  const near = box(M.near, f.n0, f.n1), wide = box(M.wide, f.w0, f.w1), t0 = near[0].map(t => texture3D(t)), t1 = near[Math.min(1, near.length - 1)].map(t => texture3D(t)), k = uniform(0), tw = wide[0].map(t => texture3D(t))
  const V = b => ({ lo: vec3(...b.lo), size: vec3(...b.n.map((n, i) => b.cell[i] * n)) }), vn = V(M.near), vw = V(M.wide)
  if (f.m) { const b = M.mist, [nx, ny, nz] = b.n, t = new THREE.Data3DTexture(f.m, nx, ny, nz); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true
    const T = texture3D(t), v = V(b); MIST.take = p => Fn(() => { const w = p.sub(cameraPosition), d = length(w), u = w.div(d.max(.01)), far = d.sub(9).max(.5); let s = float(0); for (let i = 0; i < 7; i++) s = s.add(T.sample(cameraPosition.add(u.mul(far.mul((i + .5) / 7).add(9))).sub(v.lo).div(v.size)).level(0).r); return s.div(7) })() }
  const read = (A, B, p, n) => { const a = A.sample(p).level(0).rgb, b = B.sample(p).level(0).rgb.mul(255).sub(128).div(127), e = a.mul(a).mul(M.top); return { e, b } }
  return { ages: M.ages,
    set (y) { const a = M.ages; let i = 0; while (i < a.length - 2 && y >= a[i + 1]) i++; near[i].forEach((t, j) => { t0[j].value = t }); near[Math.min(i + 1, a.length - 1)].forEach((t, j) => { t1[j].value = t }); k.value = Math.min(1, Math.max(0, (y - a[i]) / (a[i + 1] - a[i]))) },
    // light arriving at a place on a side facing n, over pi
    at: (pos, n) => Fn(() => {
      const p = pos.sub(vn.lo).div(vn.size), q = pos.sub(vw.lo).div(vw.size), a = read(t0[0], t0[1], p), b = read(t1[0], t1[1], p), w = read(tw[0], tw[1], q), o = max(max(abs(p.x.sub(.5)), abs(p.y.sub(.5))), abs(p.z.sub(.5))), out = smoothstep(.44, .495, o)
      const e = mix(mix(a.e, b.e, k), w.e, out), d = mix(mix(a.b, b.b, k), w.b, out); return e.add(vec3(.012, .016, .017)).mul(max(float(1).add(dot(d, n)), .10)) })() }
}

// The light that is not the sun's own, traced once through the empty garden and kept as a grid of places: how much comes straight from the sky, how much
// off the lawn, the boards and the fence, and from which side. What is planted shades it: the page keeps a small map of how tall and how thick the planting
// is, and works out from that how much of the light gets down to a place. When the view is still the sky's part is measured properly instead.
import * as THREE from 'three/webgpu'
import { Fn, texture, texture3D, vec2, vec3, float, mix, max, min, dot, clamp, smoothstep, abs, exp } from 'three/tsl'
import { load, U, LAWN } from './kit.js'
export const BOX = { x0: -5, z0: -3, w: 20, d: 32, c: .25 } // the part of the section that can be planted, and how fine its maps are
export async function air () {
  const f = await load('air'), M = f.meta, box = (b, d, e) => { const [nx, ny, nz] = b.n, n = nx * ny * nz, mk = src => { const t = new THREE.Data3DTexture(src, nx, ny, nz); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return texture3D(t) }
    const A = new Uint8Array(n * 4), B = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { A[i * 4 + c] = d[i * 3 + c]; B[i * 4 + c] = e[i * 3 + c] + 128 } A[i * 4 + 3] = B[i * 4 + 3] = 255 } return { a: mk(A), b: mk(B), lo: vec3(...b.lo), size: vec3(...b.n.map((n, i) => b.cell[i] * n)) } }
  const S = box(M.near, f.s0, f.s1), B = box(M.near, f.b0, f.b1), W = box(M.wide, f.w0, f.w1)
  // A leaf needs both sides of the same light sample. The radiance is
  // common to both and only the projection changes sign on the underside.
  const probe = (q, pos, n) => {
    const p = pos.sub(q.lo).div(q.size), a = q.a.sample(p).level(0).rgb
    const b = q.b.sample(p).level(0).rgb.mul(255).sub(128).div(127).mul(2)
    const rgb = a.mul(a).mul(M.top), facing = dot(b, n)
    return back => rgb.mul(max(back ? float(1).sub(facing) : float(1).add(facing), .06))
  }
  const read = (q, pos, n) => probe(q, pos, n)(false)
  const out = pos => { const p = pos.sub(S.lo).div(S.size), o = max(max(abs(p.x.sub(.5)), abs(p.y.sub(.5))), abs(p.z.sub(.5))); return smoothstep(.45, .495, o) }
  // how tall and how thick the planting is
  const nx = BOX.w / BOX.c, nz = BOX.d / BOX.c, data = new Uint8Array(nx * nz * 4), over = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat); over.minFilter = over.magFilter = THREE.LinearFilter; over.colorSpace = THREE.NoColorSpace; over.needsUpdate = true; const cover = texture(over)
  const shade = pos => { const u = vec2(pos.x.sub(BOX.x0).div(BOX.w), pos.z.sub(BOX.z0).div(BOX.d)), c = cover.sample(u).level(0), tall = c.r.mul(8), low = c.b.mul(2), h = pos.y.sub(LAWN), a = clamp(tall.sub(h).div(max(tall, .4)), 0, 1).mul(c.g).mul(1.6), b = clamp(low.sub(h).div(max(low, .12)), 0, 1).mul(c.a).mul(2.4); return exp(a.add(b).negate()) }
  return { over, data, nx, nz, shade,
    leaf: (pos, n) => {
      const near = probe(S, pos, n), wide = probe(W, pos, n), ground = probe(B, pos, n), edge = out(pos)
      return back => ({ sky: mix(near(back), wide(back), edge), bounce: ground(back).mul(edge.oneMinus()) })
    },
    sky: (pos, n) => Fn(() => mix(read(S, pos, n), read(W, pos, n), out(pos)))(), bounce: (pos, n) => Fn(() => read(B, pos, n).mul(out(pos).oneMinus()))(),
    at: (pos, n) => Fn(() => mix(read(S, pos, n).add(read(B, pos, n)), read(W, pos, n), out(pos)))() }
}

// The tips of the staples on the sheep we land on: a few thousand small pointed locks, each a handful of fibres drawn together,
// so that close to the back has a nap and a soft edge against the hill, not a hard one.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, varying, vec3, vec4, float, mix, smoothstep, normalize, dot, cross, max, clamp, pow, length, fract, floor, sin, abs, positionLocal, cameraPosition, cameraViewMatrix, cameraProjectionMatrix } from 'three/tsl'
import { U } from './shared.js'
// one lock: fibres from round its foot, drawn together towards the tip
export const lock = (K, R, rnd) => {
  const T = [], O = [], J = [], g = new THREE.InstancedBufferGeometry()
  for (let k = 0; k < K; k++) { const a = (k + .5 * rnd()) / K * 6.2832 * 2.4, r = Math.sqrt((k + .5) / K), h = .72 + .5 * rnd(), o = O.length / 4; for (let i = 0; i <= R; i++) for (const s of [-1, 1]) { T.push(i / R, s, h); O.push(Math.cos(a) * r, Math.sin(a) * r, rnd(), k / K) } for (let i = 0; i < R; i++) { const p = o + i * 2; J.push(p, p + 1, p + 2, p + 1, p + 3, p + 2) } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); g.setAttribute('foot', new THREE.Float32BufferAttribute(O, 4)); g.setIndex(J); return g
}
// where a point of it is, which way the fibre runs there, and which way is outwards
export const rise = ({ n, e1, e2, lean, wide, tall }) => {
  const t = positionLocal.x, foot = attribute('foot', 'vec4'), out = e1.mul(foot.x).add(e2.mul(foot.y))
  return { out, loc: out.mul(wide).mul(float(1).sub(t.mul(.70))).add(n.mul(tall.mul(t.sub(.34).sub(t.mul(t).mul(.18))))).add(lean.mul(tall.mul(t.mul(t)).mul(.62))), dir: normalize(out.mul(wide.mul(-.70)).add(n.mul(tall.mul(float(1).sub(t.mul(.36))))).add(lean.mul(tall.mul(t).mul(1.24)))) }
}
export const chance = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export function locks ({ P, C, I, nh, air, wool, px, small }) {
  const rnd = chance(4127)
  // ---- where they stand: spread evenly over the wool that can be seen on the way down
  const gap = small ? .0098 : .0066, eye = [0, .743, .669], A = [], sum = []; let all = 0
  for (let i = 0; i < nh; i++) {
    const a = I[i * 3] * 3, b = I[i * 3 + 1] * 3, c = I[i * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz)
    all += l > 0 && nx * eye[0] + ny * eye[1] + nz * eye[2] > -.32 * l ? l : 0; sum.push(all)
  }
  const lo3 = [9, 9, 9], hi3 = [-9, -9, -9]; for (let i = 0; i < nh * 3; i++) for (let k = 0; k < 3; k++) { const v = P[I[i] * 3 + k]; if (v < lo3[k]) lo3[k] = v; if (v > hi3[k]) hi3[k] = v }
  const [gx, gy, gz] = lo3.map((v, k) => Math.ceil((hi3[k] - v) / gap) + 3), grid = new Uint16Array(gx * gy * gz), tries = Math.round(all / 2 / (gap * gap) * 3.2), col = [0, 0, 0, 0]
  for (let q = 0; q < tries; q++) {
    const want = rnd() * all; let lo = 0, hi = nh - 1; while (lo < hi) { const m = lo + hi >> 1; if (sum[m] < want) lo = m + 1; else hi = m }
    const a = I[lo * 3], b = I[lo * 3 + 1], c = I[lo * 3 + 2]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v } const w = 1 - u - v, at = k => P[a * 3 + k] * w + P[b * 3 + k] * u + P[c * 3 + k] * v, x = at(0), y = at(1), z = at(2), X = Math.floor((x - lo3[0]) / gap) + 1, Y = Math.floor((y - lo3[1]) / gap) + 1, Z = Math.floor((z - lo3[2]) / gap) + 1, cell = (Z * gy + Y) * gx + X
    let near = false; for (let k = -1; k < 2 && !near; k++) for (let j = -1; j < 2 && !near; j++) for (let i = -1; i < 2; i++) { const o = grid[cell + (k * gy + j) * gx + i]; if (o) { const a = (o - 1) * 12, dx = A[a] - x, dy = A[a + 1] - y, dz = A[a + 2] - z; if (dx * dx + dy * dy + dz * dz < gap * gap) { near = true; break } } }
    if (near) continue; for (let k = 0; k < 4; k++) col[k] = (C[a * 4 + k] * w + C[b * 4 + k] * u + C[c * 4 + k] * v) / 255; if (col[3] < .6) continue
    grid[cell] = A.length / 12 + 1; const e = k => [P[b * 3 + k] - P[a * 3 + k], P[c * 3 + k] - P[a * 3 + k]], [ux, vx] = e(0), [uy, vy] = e(1), [uz, vz] = e(2); let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
    A.push(x, y, z, rnd(), nx, ny, nz, rnd(), col[0], col[1], col[2], rnd())
  }
  const g = lock(small ? 7 : 18, 2, rnd)
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(A), 12); ['spot', 'way', 'tint'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = A.length / 12
  const V = { up: uniform(1), len: uniform(.0105), wide: uniform(.0043) }, m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide
  const spot = attribute('spot', 'vec4'), way = attribute('way', 'vec4'), tint = attribute('tint', 'vec4'), foot = attribute('foot', 'vec4'), t = positionLocal.x, n = way.xyz, e1 = normalize(cross(n, vec3(.12, .2, .97))), e2 = cross(n, e1)
  // neighbours flop the same way, more or less
  const wind = spot.xyz.mul(26), lean = e1.mul(wind.x.add(wind.z.mul(.7)).sin().mul(.55).add(spot.w.sub(.5).mul(.9))).add(e2.mul(wind.z.mul(1.3).sub(wind.x.mul(.6)).add(1.7).sin().mul(.45).add(way.w.sub(.35).mul(.9))))
  const { out, loc, dir } = rise({ n, e1, e2, lean, wide: V.wide, tall: V.len.mul(positionLocal.z).mul(tint.w.mul(.5).add(.75)).mul(V.up) })
  const p = spot.xyz.add(loc), eye_ = cameraPosition.sub(p), far = length(eye_), side = normalize(cross(dir, eye_.div(far))), width = max(float(small ? .0022 : .00086).mul(float(1).sub(t.mul(t).mul(.30))), far.mul(px).mul(.5))
  m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(p.add(side.mul(positionLocal.y.mul(width).mul(.5))), 1))
  const vc = varying(tint.rgb.mul(tint.rgb).mul(1.2)), vo = varying(out.mul(.85).add(n.mul(.62)).add(lean.mul(t).mul(.8))), vn = varying(n), vt = varying(vec3(t, foot.z, spot.w)), vp = varying(p), vs = varying(vec4(positionLocal.y.mul(.5).add(.5), foot.w, way.w, smoothstep(1.5, .75, far)))
  m.fragmentNode = Fn(() => {
    const q = vs.x.mul(2), id = floor(q), f = fract(q), own = fract(sin(id.mul(12.7).add(vs.y.mul(91.3)).add(vs.z.mul(47.1))).mul(4375.5)), own2 = fract(own.mul(57.3)), split = abs(f.sub(.5)).mul(2)
    vt.x.greaterThan(mix(1.2, own.mul(.36).add(.64), vs.w)).or(split.greaterThan(mix(1.2, float(1.12).sub(smoothstep(.25, 1, vt.x).mul(own2.mul(.40).add(.22))), vs.w))).discard()
    const sun = vec3(U.sun), flat_ = clamp(dot(vec3(vn), sun).mul(.72).add(.34), .16, 1), lit = clamp(dot(normalize(vo), sun).mul(.86).add(.30), .04, 1.2), k = lit.div(flat_), high = smoothstep(.10, .95, vt.x)
    const c = vec3(vc).mul(vec3(1.13, 1.09, 1.04)).mul(mix(float(1), clamp(k, .25, 1.9), .72)).mul(mix(.50, 1.22, high)).mul(vt.y.mul(.30).add(.86)).mul(mix(1, own2.mul(.36).add(.82).sub(split.mul(split).mul(.22)), vs.w)).mul(mix(vec3(1.02, .98, .92), vec3(1.0, 1.0, 1.0), high))
    return vec4(air(c.mul(wool), vp), 1)
  })()
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false
  return { mesh, V, count: A.length / 12, show: L => { const k = Math.min(1, Math.max(0, (5.5 - L) / 3)); mesh.visible = k > .02; V.up.value = k * k * (3 - 2 * k) } }
}

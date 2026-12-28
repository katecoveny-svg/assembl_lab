// The last hundred metres: tussock where the photograph has it, short grass between, and a made-up mob of merinos.
// The light on the sheep and their shadows on the ground were traced once; everything here is real shapes, metres, same axes as the hill.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, varying, texture, uv, vec2, vec3, vec4, float, mix, smoothstep, exp, normalize, dot, cross, max, min, clamp, pow, sin, cos, length, abs, fract, floor, sqrt, sign, select, positionLocal, positionWorld, normalWorld, cameraPosition, cameraViewMatrix, cameraProjectionMatrix } from 'three/tsl'
import { pack, picture, U, noise, fbm, blocks, outside } from './shared.js'
import { LAND, SLOPE } from './top.js'
import { locks } from './locks.js'
const rng = s => () => (s = Math.imul(s ^ s >>> 15, 1 | s), s = s + Math.imul(s ^ s >>> 7, 61 | s) ^ s, ((s ^ s >>> 14) >>> 0) / 4294967296)
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r())
function leaves (n, seg, seed, culms) { // one tussock: fine leaves out of a crown, each a bent line
  const r = rng(seed), P = [], T = [], K = [], I = []; let v = 0
  for (let i = 0; i < n; i++) {
    const cul = i < culms, u = Math.sqrt(r()), a = r() * 6.2832, out = a + gauss(r) * .55, L = cul ? .48 + .18 * r() : (.24 + .26 * r()) * (1 - .12 * u), th = Math.max(0, cul ? .04 + .26 * r() : .10 + .75 * u ** 1.4 + .1 * gauss(r)), bend = cul ? .1 + .4 * r() : .9 + 2.2 * r(), tone = r()
    let x = Math.cos(a) * u * .075, y = 0, z = Math.sin(a) * u * .075; const pts = [[x, y, z]], dx = Math.cos(out), dz = Math.sin(out)
    for (let j = 0; j < seg; j++) { const q = Math.min(th + bend * L * (j + .5) / seg * 1.5, 2.5); x += Math.sin(q) * dx * L / seg; y = Math.max(y + Math.cos(q) * L / seg, .012 * (j + 1) * .6); z += Math.sin(q) * dz * L / seg; pts.push([x, y, z]) }
    for (let j = 0; j <= seg; j++) { const p = pts[j], a = pts[Math.max(0, j - 1)], b = pts[Math.min(seg, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1; for (const s of [-1, 1]) { P.push(...p); T.push((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l, s); K.push(j / seg, tone, cul ? 1 : 0) } if (j < seg) { const k = v + j * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) } }
    v += (seg + 1) * 2
  }
  return { P, T, K, I }
}
export async function flock (H, { small = false } = {}) {
  const [tips, mob, tus, mat, g26, g60] = await Promise.all([picture('tips' + (small ? '-s' : ''), { srgb: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), pack('mob', Uint8Array), pack('tussock', Uint8Array), picture('mat' + (small ? '-s' : ''), { srgb: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, aniso: 8 }), picture('ground26', { srgb: false }), picture('ground60', { srgb: false })])
  const V = { grow: uniform(1), px: uniform(.001), gain: uniform(1), wool: uniform(1), nap: uniform(0) }, group = new THREE.Group()
  // ---- the ground close to: the photograph gives the colour of each patch, the tile what a camera nearer the ground would see
  const ground = Fn(([pos, uvAt]) => {
    const far = length(pos.sub(cameraPosition)), k = smoothstep(190, 60, far).toVar(), p = pos.xz
    const a = texture(mat, p.div(3)).rgb, b = texture(mat, vec2(p.x.mul(.62).add(p.y.mul(.78)), p.y.mul(.62).sub(p.x.mul(.78))).div(4.1).add(.37)).rgb, w = smoothstep(.42, .60, noise(p.div(2.3)).mul(.7).add(noise(p.div(.8)).mul(.3))), t = mix(a.mul(a), b.mul(b), w).mul(6.5)
    const photo = texture(H.disc, uvAt).rgb, soft = texture(H.disc, uvAt).bias(2.2).rgb
    const r = max(abs(p.x), abs(p.y)), s1 = texture(g26, p.div(26).add(.5)).rgb, s2 = texture(g60, p.div(60).add(.5)).rgb, sh = mix(s1.mul(s1), s2.mul(s2), smoothstep(12.0, 12.8, r)).mul(1.6)
    const shade = mix(sh, vec3(1), smoothstep(26, 29.5, r))
    return mix(photo, soft.mul(mix(vec3(1), t, .92)), k).mul(mix(vec3(1), shade, smoothstep(420, 160, far)))
  })
  H.setNear(ground)
  // ---- tussock, in three rings: every leaf close to, broader and fewer leaves further off
  const n = new DataView(tus.buffer).getUint32(0, true), B = tus.subarray(4), X = i => { let v = B[i] | B[i + n] << 8; return (v > 32767 ? v - 65536 : v) / 250 }, Z = i => { let v = B[i + 2 * n] | B[i + 3 * n] << 8; return (v > 32767 ? v - 65536 : v) / 250 }
  const rings = small ? [[0, 5, 120, 4, .0034, 3], [5, 15, 34, 3, .0085, 0], [15, 38, 9, 2, .024, 0]] : [[0, 6.5, 300, 5, .0026, 6], [6.5, 20, 84, 3, .0062, 2], [20, 56, 14, 2, .020, 0]]
  const rand = rng(77), at = []; for (let i = 0; i < n; i++) at.push([X(i), Z(i), B[4 * n + i] / 150, rand() * 6.2832])
  const tall = rings.map(([r0, r1, count, seg, wide, culms], ring) => {
    const L = leaves(count, seg, 40 + ring, culms), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.P, 3)); g.setAttribute('along', new THREE.BufferAttribute(new Int8Array(L.T.map(v => Math.round(v * 127))), 4, true)); g.setAttribute('leaf', new THREE.Float32BufferAttribute(L.K, 3)); g.setIndex(L.I)
    const A = []; for (const [x, z, s, a] of at) { const r = Math.hypot(x, z); if (r >= r0 && r < r1) A.push(x, H.height(x, z) - .02, z, a, s * (r1 === rings[2][1] ? Math.min(1, (r1 - r) / 9) : 1)) }
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(A), 5); g.setAttribute('standing', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('size', new THREE.InterleavedBufferAttribute(buf, 1, 4)); g.instanceCount = A.length / 5
    const m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide
    const w = attribute('standing', 'vec4'), s = attribute('size', 'float').mul(V.grow), T0 = attribute('along', 'vec4'), K = attribute('leaf', 'vec3'), c = cos(w.w), sn = sin(w.w), turn = v => vec3(v.x.mul(c).sub(v.z.mul(sn)), v.y, v.x.mul(sn).add(v.z.mul(c)))
    const loc = turn(positionLocal).mul(s), t = K.x, blow = sin(U.time.mul(1.3).add(w.x.mul(.35)).add(w.z.mul(.22)).add(K.y.mul(2.2))).mul(.5).add(sin(U.time.mul(2.9).add(w.x.mul(.9)).add(K.y.mul(6))).mul(.22)).add(.35), p = w.xyz.add(loc).add(vec3(-.045, -.008, -.025).mul(blow).mul(t.mul(t)).mul(s)), Tw = normalize(turn(T0.xyz)), eye = cameraPosition.sub(p), far = length(eye), side = normalize(cross(Tw, eye.div(far)))
    const width = max(float(wide).mul(s).mul(float(1).sub(t.mul(t).mul(.72))), far.mul(V.px).mul(.42)).mul(smoothstep(0, .05, s))
    m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(p.add(side.mul(T0.w.mul(width).mul(.5))), 1))
    const col = varying(texture(H.disc, w.xz.div(H.HALF * 2).add(.5)).level(2.6).rgb), vl = varying(loc.div(max(s, .01))), vk = varying(K), vt = varying(Tw), vw = varying(w.xyz.add(loc))
    m.fragmentNode = Fn(() => {
      const l = vec3(vl), t = clamp(vk.x, 0, 1), T = normalize(vt), sun = vec3(U.sun), out = normalize(vec3(l.x, .13, l.z)), lit = clamp(dot(out, sun).mul(.72).add(.42), 0, 1), deep = smoothstep(.02, .30, length(l)), high = smoothstep(-.02, .20, l.y), TL = dot(T, sun), across = sqrt(max(float(1).sub(TL.mul(TL)), 0))
      const r = max(abs(vw.x), abs(vw.z)), s2 = texture(g60, vw.xz.div(60).add(.5)).level(1.5).rgb, sh = mix(s2.mul(s2).mul(1.6), vec3(1), smoothstep(24, 28, r)), shade = mix(sh, vec3(1), high.mul(.45))
      const tone = mix(vec3(.55, .50, .42), vec3(1.06, 1.03, 1.0), pow(max(t, 1e-4), .7)).mul(vk.y.mul(.55).add(.72)).mul(mix(vec3(1), vec3(1.12, 1.02, .86), vk.z))
      const k = lit.mul(across.mul(.6).add(.4)).mul(deep.mul(.8).add(.2)).mul(high.mul(.55).add(.45)).mul(2.45).add(deep.mul(.36).add(.06))
      return vec4(H.air(vec3(col).mul(tone).mul(k).mul(V.gain).mul(shade), vw), 1)
    })()
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; group.add(mesh); return mesh
  })
  // ---- the mob
  const clumps = blocks(small ? 256 : 512)
  const D = new DataView(mob.buffer), np = D.getUint32(0, true), nt = D.getUint32(4, true), nh = D.getUint32(8, true), lo = [0, 1, 2].map(i => D.getFloat32(12 + i * 4, true)), step = D.getFloat32(24, true), F = mob.subarray(28), P = new Float32Array(np * 3), C = new Uint8Array(np * 4), I = new Uint32Array(nt * 3)
  { const N = np * 3; for (let k = 0; k < 3; k++) { let v = 0; for (let i = 0; i < np; i++) { const q = k * np + i, u = F[q] | F[q + N] << 8 | F[q + 2 * N] << 16; v += (u >>> 1) ^ -(u & 1); P[i * 3 + k] = lo[k] + v * step } } let o = N * 3; for (let k = 0; k < 4; k++) { let v = 0; for (let i = 0; i < np; i++) { v = v + F[o++] & 255; C[i * 4 + k] = v } } const M = nt * 3; let hi = -1; for (let i = 0; i < M; i++) { const u = F[o + i] | F[o + i + M] << 8 | F[o + i + 2 * M] << 16, j = hi + 1 - u; I[i] = j; if (j > hi) hi = j } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('coat', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals()
  const wool = new THREE.MeshBasicNodeMaterial(), coat = attribute('coat', 'vec4')
  wool.colorNode = Fn(() => {
    const pos = positionWorld, c = coat.rgb.mul(coat.rgb).mul(1.2).toVar(), q = pos.sub(vec3(LAND.x, LAND.y, LAND.z)), N = normalWorld, cs = Math.cos(SLOPE), sn = Math.sin(SLOPE)
    // staple by staple when we are near: laid on from above over the back, from the side down the flanks
    const over = vec2(q.x, q.z.mul(cs).sub(q.y.mul(sn)))  .mul(1000 / 60).add(.5), side = vec2(q.x, q.y).mul(1000 / 60).add(.5), up = smoothstep(.25, .6, N.y.mul(cs).add(N.z.mul(sn)))
    const far = length(pos.sub(cameraPosition)), k = smoothstep(.5, .9, coat.a).mul(smoothstep(14, 5, far)), fine = smoothstep(.55, .10, far), sun = U.sun, low = max(dot(N, sun), .22)
    const soft = mix(outside(tips, clumps, side, vec2(sun.x, sun.y).div(low), fine), outside(tips, clumps, over, vec2(sun.x, sun.z.mul(cs).sub(sun.y.mul(sn))).div(low), fine), up)
    c.mulAssign(mix(vec3(1), soft, k)); c.mulAssign(mix(1, .58, V.nap.mul(k))); c.mulAssign(vec3(1.13, 1.09, 1.04)); c.addAssign(vec3(.020, .0165, .0125).mul(k)); return vec4(H.air(c.mul(V.wool), pos), 1) })()
  const sheep = new THREE.Mesh(g, wool); sheep.frustumCulled = false; group.add(sheep)
  const nap = locks({ P, C, I, nh, air: H.air, wool: V.wool, px: V.px, small }); group.add(nap.mesh)
  // show: how far we still are from the sheep's back, and how many metres a pixel covers at one metre
  const show = (L, px) => { V.px.value = px; const k = Math.min(1, Math.max(0, (150 - L) / 85)); V.grow.value = k * k * (3 - 2 * k); group.visible = L < 460; nap.show(L); V.nap.value = nap.mesh.visible ? nap.V.up.value : 0; tall[0].visible = L < 60; tall[1].visible = L < 110; tall[2].visible = L < 150 && L > 9 }
  return { group, V, tall, sheep, nap, show, tips, clumps, hero: nh }
}

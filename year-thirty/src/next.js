// Next door, if it builds: poles and tape at the height the plan allows, the way a proposed building is staked out so that neighbours can see it coming.
import * as THREE from 'three/webgpu'
import { Fn, vec3, float, uniform, attribute, varying, max, dot, normalize, positionGeometry, normalGeometry, sin } from 'three/tsl'
import { U, SUN, SUNLIGHT, haze } from './kit.js'
export const LOT = { x0: 14.97, x1: 23.4, z0: -1.4, z1: 12.4, up: 8 } // a metre and a half inside the line
export function next (sun, air, high) {
  const P = [], N = [], C = [], I = [], S = vec3(...SUN.toArray()), L = vec3(...SUNLIGHT.toArray()), group = new THREE.Group(), v = (x, y, z) => new THREE.Vector3(x, y, z)
  const bar = (a, b, r, c, sides = 6) => { const d = b.clone().sub(a).normalize(), u = Math.abs(d.y) > .9 ? v(1, 0, 0) : v(0, 1, 0), s = u.clone().cross(d).normalize(), t = d.clone().cross(s); const q = P.length / 3; for (const e of [a, b]) for (let i = 0; i < sides; i++) { const w = i / sides * 6.2832, o = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(t, Math.sin(w)); P.push(e.x + o.x * r, e.y + o.y * r, e.z + o.z * r); N.push(o.x, o.y, o.z); C.push(...c) } for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; I.push(q + i, q + sides + i, q + sides + j, q + i, q + sides + j, q + j) } }
  const tape = (a, b, c) => { const q = P.length / 3, m = 14; for (let i = 0; i <= m; i++) { const p = a.clone().lerp(b, i / m); p.y -= Math.sin(i / m * Math.PI) * .10; for (const s of [-1, 1]) { P.push(p.x, p.y + s * .045, p.z); N.push(.3, .6, .7); C.push(...c) } } for (let i = 0; i < m; i++) I.push(q + i * 2, q + i * 2 + 2, q + i * 2 + 3, q + i * 2, q + i * 2 + 3, q + i * 2 + 1) }
  const xs = [LOT.x0, LOT.x1], zs = [LOT.z0, (LOT.z0 + LOT.z1) / 2, LOT.z1], top = (x, z) => v(x, high(x, z) + LOT.up, z), pole = [.62, .56, .46], rose = [.72, .30, .36]
  for (const x of xs) for (const z of zs) { const t = top(x, z); bar(v(x, high(x, z) - .3, z), v(t.x, t.y + .25, t.z), .038, pole) }
  for (const x of xs) for (let i = 0; i < 2; i++) tape(top(x, zs[i]), top(x, zs[i + 1]), rose); for (const z of zs) tape(top(xs[0], z), top(xs[1], z), rose)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I)
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), p = varying(positionGeometry), n = varying(normalGeometry); m.fog = false; m.colorNode = Fn(() => haze(attribute('col', 'vec3').mul(air.at(p, normalize(n)).add(L.mul(max(dot(normalize(n), S), .25)).mul(sun.at(p, normalize(n), { taps: 1, lift: .05 })))), p))()
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; group.add(o); group.visible = false; return { group }
}

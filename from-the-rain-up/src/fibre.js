// One fibre, eighteen and a half thousandths of a millimetre through, with its scales. Millimetres, like the wool round it.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, varying, texture, vec2, vec3, vec4, float, mix, smoothstep, exp, normalize, dot, cross, max, min, clamp, pow, sin, cos, length, abs, sqrt, sign, reflect, refract, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, modelWorldMatrix, positionLocal } from 'three/tsl'
import { SUNLIGHT, noise, picture } from './shared.js'
export const R = .00925
export async function fibre ({ round = 72, centre } = {}) {
  const map = await picture('scales', { srgb: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, aniso: 8 })
  const V = { sun: uniform(new THREE.Vector3(.80, .10, .55).normalize()), light: uniform(1), lo: uniform(new THREE.Color(.27, .205, .12)), hi: uniform(new THREE.Color(.92, .82, .64)), show: uniform(1) }
  const ys = []; for (let y = 0; y < .9; y += Math.max(.0009, (y - .05) * .06)) ys.push(y); const all = [...ys.slice(1).reverse().map(v => -v), ...ys], P = [], I = [], w = round + 1
  for (const y of all) for (let i = 0; i <= round; i++) P.push(i / round, y, 0)
  for (let j = 0; j < all.length - 1; j++) for (let i = 0; i < round; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I)
  const m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide
  const wave = Fn(([y]) => vec3(sin(y.mul(3.6)).mul(.22), y, cos(y.mul(3.6)).sub(1).mul(.10))), C = centre || wave
  const y = positionLocal.y, th = positionLocal.x.mul(Math.PI * 2), c0 = C(y), c1 = C(y.add(.004)), T = normalize(c1.sub(c0)).toVar(), B = normalize(cross(T, vec3(0, 0, 1))), Nn = cross(B, T), at = vec2(positionLocal.x, y.div(.2).add(.31))
  const dent = texture(map, at).level(1).z, rad = Nn.mul(cos(th)).add(B.mul(sin(th))).toVar(), pos = c0.add(rad.mul(float(R).sub(dent.oneMinus().mul(.00048)))), world = modelWorldMatrix.mul(vec4(pos, 1)).xyz.toVar()
  m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1))
  const turnW = v => normalize(modelWorldMatrix.mul(vec4(v, 0)).xyz), vN = varying(turnW(rad)), vT = varying(turnW(T)), vW = varying(world), vU = varying(at)
  m.fragmentNode = Fn(() => {
    const s = texture(map, vU).rgb, d = s.xy.mul(2).sub(1), lean = d.mul(abs(d)).mul(1.6), T = normalize(vT), N0 = normalize(vN), A = normalize(cross(N0, T)), E = normalize(cameraPosition.sub(vW)), L = normalize(modelWorldMatrix.mul(vec4(V.sun, 0)).xyz)
    const bump = k => normalize(N0.sub(A.mul(lean.x.mul(-k))).sub(T.mul(lean.y.mul(k)))), N = bump(.85).toVar(), Ns = bump(.45)
    const right = normalize(cross(vec3(0, 1, 0), E)), top = cross(E, right)
    // the wool behind, far out of focus: brighter towards the sun, deeper the other way, with a soft bright patch in it
    const behind = Fn(([v]) => { const x = dot(v, right), q = dot(v, top), l = smoothstep(-.85, .75, x.mul(.9).add(q.mul(.35))); return mix(vec3(V.lo), vec3(V.hi), l).add(vec3(V.hi).mul(exp(x.sub(.45).mul(x.sub(.45)).mul(5).add(q.sub(.1).mul(q.sub(.1)).mul(3)).negate()).mul(.55))) })
    const front = Fn(([v]) => { const l = clamp(dot(v, L).mul(.5).add(.5), 0, 1), q = clamp(dot(v, top).mul(.5).add(.55), 0, 1); return mix(vec3(.22, .19, .155), vec3(.46, .49, .54), q).add(vec3(1.7, 1.45, 1.1).mul(pow(l, 14))) })
    // in through the near side and out through the far one, as through a rod of clear horn
    const nv = clamp(dot(Ns, E), 0, 1), into = refract(E.negate(), Ns, float(1 / 1.55)), flat = normalize(N0.sub(T.mul(dot(N0, T)))), ac = into.sub(T.mul(dot(into, T))), a2 = max(length(ac), 1e-3), dA = ac.div(a2), chord = max(dot(flat, dA).mul(-2), 0)
    const far = normalize(flat.add(dA.mul(chord))), out = refract(into, far.negate(), float(1.55)), gone = smoothstep(0, .02, length(out)), thru = mix(vec3(V.lo).mul(.55), behind(normalize(mix(into, out, gone))), gone)
    // fine streaks along it: the long cells it is made of
    const q = vec2(vU.x.mul(46), vU.y.mul(5.5)), cells = noise(q).mul(.6).add(noise(q.mul(vec2(2.3, 1.7))).mul(.4)).sub(.5)
    const col = thru.mul(pow(vec3(.90, .84, .70), vec3(chord.mul(1.0).add(.15)))).mul(cells.mul(.34).add(.94)).toVar()
    const lit = clamp(dot(N, L), 0, 1), wrap = clamp(dot(N, L).mul(.5).add(.5), 0, 1)
    col.assign(mix(col, vec3(SUNLIGHT).mul(vec3(.92, .84, .69)).div(Math.PI).mul(wrap).add(vec3(.30, .29, .27)).mul(.95), .34)) // and some of the light turns back inside
    col.mulAssign(mix(.36, 1, s.z))
    const fr = pow(float(1).sub(nv), 5).mul(.954).add(.046); col.assign(mix(col, front(reflect(E.negate(), N)), fr.mul(mix(.3, 1, s.z))))
    const H = normalize(L.add(E)), nh = clamp(dot(N, H), 0, 1); col.addAssign(vec3(SUNLIGHT).mul(pow(nh, 180).mul(.85).add(pow(nh, 26).mul(.075))).mul(lit).mul(s.z.mul(s.z)))
    return vec4(max(col.mul(V.light), 0), 1)
  })()
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 50; m.depthTest = false; m.side = THREE.FrontSide; return { mesh, V, R }
}

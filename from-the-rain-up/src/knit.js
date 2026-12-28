// The same fibre, spun and knitted. Millimetres: x along a row of stitches, y up the cloth, z out of its face.
// Two plies of about ninety-five fibres each, twisted one way and then together the other; plain knit, drawn from its loops.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, varying, texture3D, vec2, vec3, vec4, float, mix, smoothstep, exp, normalize, dot, cross, max, min, clamp, pow, sin, cos, length, abs, fract, floor, sqrt, sign, select, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, modelWorldMatrix, positionLocal } from 'three/tsl'
import { SUNLIGHT, noise, VEIL, shy } from './shared.js'
export const K = { W: 1.62, H: 1.17, tall: 2.14, lean: .225, deep: .262, yarn: .285, ply: .132, tube: .158, long: 6.35, fold: .19, spin: .35, r: .00925 }
const TAU = Math.PI * 2, h1 = Fn(([n]) => fract(sin(n.mul(12.9898).add(4.137)).mul(43758.5453)))
// one loop, t from 0 (bottom left) through .5 (its head) to 1 (bottom right)
export const loop = t => { const T = (t - .5) * TAU; return [K.W * (T / TAU + K.lean * Math.sin(2 * T)), K.tall / 2 * Math.cos(T), -K.deep * Math.cos(2 * T)] }
const loopT = Fn(([t]) => { const T = t.sub(.5).mul(TAU); return vec3(T.div(TAU).add(sin(T.mul(2)).mul(K.lean)).mul(K.W), cos(T).mul(K.tall / 2), cos(T.mul(2)).mul(-K.deep)) })
export const SUNK = new THREE.Vector3(.743, .294, .601).normalize()
// how much sun and how much open sky reaches each place among the loops; one stitch, repeated for ever. worked out beforehand (light/stitch.pack)
const shade = d => { const X = 40, Y = 30, Z = 34, z0 = -.70, z1 = .70, n = X * Y * Z, out = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { out[i * 4] = d[i]; out[i * 4 + 1] = d[n + i]; out[i * 4 + 2] = d[2 * n + i]; out[i * 4 + 3] = 255 }
  const t = new THREE.Data3DTexture(out, X, Y, Z); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; t.unpackAlignment = 1; return { t, z0, z1 } }
export function knit (dark, { close = { n: 190, seg: 96, cols: 5, rows: 6 }, wide = { n: 96, seg: 40, cols: 18, rows: 16 } } = {}) {
  const S = shade(dark), V = { twist: uniform(1), soft: uniform(1), thin: uniform(1), sun: uniform(SUNK.clone()), sky: uniform(new THREE.Color(.32, .335, .355)), back: uniform(new THREE.Color(.20, .175, .14)), cx: uniform(0), cy: uniform(0), veil: uniform(0), clear: uniform(0) }
  const make = ({ n, seg, cols, rows }, half) => {
    const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let i = 0; i <= seg; i++) P.push(-1, i / seg, 0, 1, i / seg, 0); for (let i = 0; i < seg; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
    const id = new Float32Array(n * cols * rows * 4); let q = 0; const lo = -Math.floor(cols / 2), lr = -Math.floor(rows / 2)
    for (let c = 0; c < rows; c++) for (let w = 0; w < cols; w++) for (let f = 0; f < n; f++) { id[q++] = lo + w; id[q++] = lr + c; const F = half ? f * 2 : f; id[q++] = F; id[q++] = F % 2 }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.setAttribute('who', new THREE.InstancedBufferAttribute(id, 4)); g.instanceCount = n * cols * rows
    const m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide
    const who = attribute('who', 'vec4'), t = positionLocal.y, W = who.x.add(V.cx), C = who.y.add(V.cy), f = who.z
    const row = h1(C.mul(3.71).add(9.1)), fs = h1(f.mul(1.37).add(C.mul(17.3))), fa = h1(f.mul(2.91).add(C.mul(5.9)).add(31)), fb = h1(f.mul(7.13).add(C.mul(3.3)).add(77)), ply = floor(fract(f.mul(.25)).mul(2))
    // Fn cannot hand back several things, so the pieces are worked out in line
    const piece = tt => { const a = loopT(tt), b = loopT(tt.add(.004)), T = normalize(b.sub(a)), along = W.add(tt).mul(K.long), slack = h1(W.add(C.mul(13.7))).sub(.5), N = normalize(vec3(0, 0, 1).sub(T.mul(T.z))), B = cross(T, N), o = vec3(W.mul(K.W).add(slack.mul(.0)), C.mul(K.H), 0)
      const pa = along.mul(K.fold * TAU).add(ply.mul(Math.PI)).add(row.mul(TAU)), migrate = sin(along.mul(fa.mul(.5).add(.35)).add(fb.mul(TAU))).mul(.26).add(.80), hair = smoothstep(.915, .935, fs).mul(V.soft), puff = pow(max(sin(along.mul(fa.mul(.5).add(.35)).add(fb.mul(40))), 0), 2).mul(hair).mul(fa.mul(fa).mul(.30).add(.05))
      const ra = sqrt(fb.mul(.86).add(.14)).mul(K.tube).mul(migrate).mul(V.thin).add(puff), fang = along.mul(-K.spin * TAU).mul(V.twist).add(fa.mul(TAU)).add(sin(along.mul(.9).add(fs.mul(30))).mul(.30))
      const q = vec2(cos(pa), sin(pa)).mul(K.ply).add(vec2(cos(fang), sin(fang)).mul(ra)).add(vec2(sin(along.mul(fs.mul(1.6).add(2.9)).add(fs.mul(50))), cos(along.mul(fa.mul(1.5).add(2.6)).add(fa.mul(50)))).mul(fb.mul(.016).add(.012))).add(vec2(sin(along.mul(7.7).add(fa.mul(90))), cos(along.mul(6.9).add(fb.mul(90)))).mul(.0055))
      // on the inside of a bend there is only so much room: a fibre may not come so far in that it would have to turn back on itself
      const Q = tt.sub(.5).mul(TAU), s2 = sin(Q.mul(2)), c2 = cos(Q.mul(2)), v = vec3(c2.mul(2 * K.lean).add(1 / TAU).mul(K.W), sin(Q).mul(-K.tall / 2), s2.mul(2 * K.deep)), w2 = vec3(s2.mul(-4 * K.W * K.lean), cos(Q).mul(-K.tall / 2), c2.mul(4 * K.deep)), vv = dot(v, v), kn = w2.sub(v.mul(dot(v, w2).div(vv))).div(vv)
      const off = N.mul(q.x).add(B.mul(q.y)), s = dot(off, kn), room = select(s.greaterThan(.55), float(.55).add(float(1).sub(exp(float(.55).sub(s).div(.27))).mul(.27)).div(max(s, .1)), float(1)), out = off.mul(room)
      return { p: a.add(o).add(out), out, mid: a.add(o) } }
    const A = piece(t), Bn = piece(t.add(.006)), p = A.p.toVar(), T = normalize(Bn.p.sub(p)).toVar()
    const wide_ = float(K.r).mul(fs.mul(.34).add(.83)).mul(half ? float(1.42) : mix(mix(float(1.42), float(1), V.close), mix(float(0), float(1), V.close), who.w))
    const world = shy(modelWorldMatrix.mul(vec4(p, 1)).xyz, V.clear).toVar(), Tw = normalize(modelWorldMatrix.mul(vec4(T, 0)).xyz).toVar(), eye = normalize(cameraPosition.sub(world)).toVar(), side = normalize(cross(Tw, eye)).toVar(), sc = length(modelWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz)
    m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world.add(side.mul(positionLocal.x.mul(wide_).mul(sc))), 1))
    const vT = varying(Tw), vS = varying(side), vE = varying(eye), vq = varying(positionLocal.x), vp = varying(p), vo = varying(A.out), vs = varying(fs), vf = varying(fb)
    m.fragmentNode = Fn(() => {
      const T = normalize(vT), E = normalize(vE), S0 = normalize(vS), c = clamp(vq, -1, 1), up = sqrt(max(float(1).sub(c.mul(c)), 0)), Up = cross(S0, T), N = normalize(S0.mul(c).add(Up.mul(sign(dot(Up, E))).mul(up)))
      const L = normalize(modelWorldMatrix.mul(vec4(V.sun, 0)).xyz), l = texture3D(S.t, vec3(vp.x.div(K.W), vp.y.div(K.H), vp.z.sub(S.z0).div(S.z1 - S.z0)))
      const ro = length(vo), n = normalize(modelWorldMatrix.mul(vec4(vo, 0)).xyz) // out from the middle of the yarn
      const TL = dot(T, L), sinL = sqrt(max(float(1).sub(TL.mul(TL)), 0)), wrap = clamp(dot(n, L).mul(.66).add(.34), 0, 1), own = clamp(dot(N, L).mul(.5).add(.5), 0, 1), loose = smoothstep(K.yarn, K.yarn + .08, ro)
      const beam = mix(l.r, max(l.r, .8), loose), sky = mix(l.g, max(l.g, .75), loose), inside = smoothstep(K.yarn * 1.02, K.yarn * .45, ro)
      const wool = vec3(.90, .838, .735).mul(vs.mul(.12).add(.92)), glow = pow(wool, vec3(float(1).sub(sky).mul(.75).add(1).add(inside.mul(.3)))), rim = mix(float(.50), float(1), smoothstep(1, .4, abs(c)))
      const sun = vec3(SUNLIGHT), col = glow.mul(sun).mul(beam.mul(.92).add(.03)).mul(sinL.mul(.75).add(.25)).mul(mix(wrap, float(.75), loose).mul(.62).add(own.mul(.38))).div(Math.PI).mul(1.6).toVar()
      col.addAssign(glow.mul(vec3(V.sky)).mul(sky.mul(sky).mul(.6).add(sky.mul(.4))).mul(N.y.mul(.2).add(.85))); col.addAssign(glow.mul(vec3(V.back)).mul(sky.mul(.7).add(.12)))
      col.mulAssign(rim)
      const TE = dot(T, E), lob = (shift, w) => { const a = TL.add(TE).add(shift); return exp(a.mul(a).div(-2 * w * w)) }, fres = pow(float(1).sub(abs(dot(N, E))), 5).mul(.9).add(.05)
      col.addAssign(sun.mul(beam).mul(lob(.10, .14).mul(fres).mul(.6).add(lob(-.16, .26).mul(vec3(.055, .046, .032)))).mul(own)); return vec4(mix(max(col, 0), VEIL(), V.veil), 1)
    })()
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh
  }
  V.close = uniform(1)
  const near = make(close, false), far = make(wide, true), group = new THREE.Group(); group.add(near, far)
  return { group, near, far, V, K, loop, leg: (() => { const [x, y] = loop(.25); return [x, y] })(), show (width, high = 0) { const c = Math.min(1, Math.max(0, Math.min((7.4 - width) / 1.6, (6.6 - high) / 1.2))); V.close.value = c; near.visible = c > 0; far.visible = c <= 0 } }
}

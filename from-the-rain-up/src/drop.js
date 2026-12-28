// The raindrop we ride. Four millimetres across, and the shape drops that size really are: a bun, flatter underneath.
// It is a lens: every ray is bent on the way in and again on the way out, each colour by its own amount, so the hill hangs in it
// upside down. Millimetres, with the axes of the hill and the eye at the origin.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, varying, texture, vec2, vec3, vec4, float, mix, smoothstep, exp, normalize, dot, max, min, clamp, pow, sin, cos, length, abs, fract, floor, sqrt, sign, select, reflect, refract, cameraViewMatrix, cameraProjectionMatrix, positionLocal, If } from 'three/tsl'
import { U, SUNLIGHT, settle } from './shared.js'
const AXIS = d => .9951 + .0251 * d - .03644 * d * d + .005303 * d ** 3 - .0002492 * d ** 4 // how flat a drop d millimetres across falls
export function drop (H, { n = 34, seg = 72 } = {}) {
  const V = { a: uniform(2.16), top: uniform(1.86), low: uniform(1.56), at: uniform(new THREE.Vector3(0, 0, -14)), lens: uniform(new THREE.Vector2()), ap: uniform(.55), focus: uniform(14), show: uniform(1), wide: uniform(Math.tan(Math.PI / 3)), drift: uniform(0), glint: uniform(1), burst: uniform(0), land: uniform(new THREE.Vector3()) }
  const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }
  const round = new THREE.RenderTarget(768, 768, { ...o, samples: 4, depthBuffer: true }), eyeWide = new THREE.PerspectiveCamera(120, 1, .5, 2.2e5), view = texture(round.texture)
  // what lies in a direction: the hill as it is drawn this moment, and past the edge of that the sky behind us
  const env = Fn(([dir, blur]) => {
    const v = cameraViewMatrix.mul(vec4(dir, 0)).xyz.toVar(), z = max(v.z.negate(), .02), q = v.xy.div(z).div(V.wide).toVar(), m = max(abs(q.x), abs(q.y)), inside = smoothstep(.985, .90, m).mul(smoothstep(0, .12, v.z.negate()))
    const at = clamp(q, -.985, .985).mul(vec2(.5, -.5)).add(.5), c = view.sample(at).level(blur).rgb, e = view.sample(at).level(5).rgb
    const sky = H.skyAt(normalize(vec3(dir.x, max(dir.y, .02), dir.z))), past = mix(e, sky, smoothstep(-.02, .10, dir.y))
    return mix(past, c, inside)
  })
  const sunAt = Fn(([dir, sharp]) => { const k = max(dot(dir, vec3(U.sun)), 0); return pow(k, sharp) })
  const make = (many, burst) => {
    const g = many ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), s = new THREE.SphereGeometry(1, many ? 24 : seg, many ? 16 : Math.round(seg * .7)); g.setAttribute('position', s.attributes.position); g.setIndex(s.index)
    let a = V.a, top = V.top, low = V.low, mid = V.at, k = float(1)
    if (burst) { // what flies up when it lands: beads thrown out of the wool, slowing and falling back
      const r = (() => { let q = 91; return () => (q = (q * 16807) % 2147483647) / 2147483647 })(), N = 54, A = new Float32Array(N * 4); for (let i = 0; i < N; i++) { // most go outwards; some come straight up at us and past
        const a = r() * 6.2832, u = .35 + .65 * r(), up = i % 2 === 0, v = up ? 190 + 330 * r() : 46 + 100 * r(), wide = up ? .10 + .34 * r() : 0, size = up ? 1.3 + 1.9 * r() ** 2 : .8 + 1.5 * r() ** 2
        A[i * 4] = up ? Math.cos(a) * wide * v : Math.cos(a) * u * v; A[i * 4 + 1] = up ? (.743 + Math.sin(a) * wide * .669) * v : (1.15 - u * .55) * v * (.8 + .5 * r()); A[i * 4 + 2] = up ? (.669 - Math.sin(a) * wide * .743) * v : Math.sin(a) * u * v; A[i * 4 + 3] = size }
      g.setAttribute('standing', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = N; const e = attribute('standing', 'vec4'), t = V.burst; a = e.w.mul(smoothstep(0, .04, t)); top = a.mul(1); low = a.mul(1); mid = V.land.add(e.xyz.mul(t)).add(vec3(0, -118, 0).mul(t.mul(t)))
    } else if (many) {
      const r = (() => { let q = 11; return () => (q = (q * 16807) % 2147483647) / 2147483647 })(), P = []
      for (let i = 0; i < n; i++) { const d = 40 + 560 * r() ** 1.5, u = (r() - .5) * 1.25, w = r(), size = 1.1 + 2.4 * r() ** 2; P.push({ d, x: u * d * 1.35, y: w, size, f: 9 * size * .45 }) }
      P.sort((p, q) => q.d - p.d); const A = new Float32Array(n * 4); P.forEach((p, i) => { A[i * 4] = p.x; A[i * 4 + 1] = p.y; A[i * 4 + 2] = p.d; A[i * 4 + 3] = p.size })
      g.setAttribute('standing', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n; const e = attribute('standing', 'vec4'), d = e.w, ax = float(.9951).add(d.mul(.0251)).sub(d.mul(d).mul(.03644)).add(d.pow(3).mul(.005303)).sub(d.pow(4).mul(.0002492))
      a = d.mul(.5).div(pow(ax, 1 / 3)); top = a.mul(ax).mul(1.09); low = a.mul(ax).mul(.91)
      const tall = e.z.mul(1.25), rise = fract(e.y.add(V.drift.mul(float(4.6).sub(d)).mul(34).div(tall))) // the smaller the slower, so they climb past us
      mid = V.right_.mul(e.x).add(V.up_.mul(rise.sub(.5).mul(tall))).add(V.ahead_.mul(e.z))
    }
    const l = positionLocal.mul(vec3(a, select(positionLocal.y.greaterThan(0), top, low), a)), w = mid.add(l), v0 = cameraViewMatrix.mul(vec4(w, 0)).xyz, v = many ? v0.add(vec3(V.lens.mul(V.ap).mul(float(1).sub(v0.z.negate().div(V.focus))).negate(), 0)) : v0
    const m = new THREE.NodeMaterial(); m.side = THREE.FrontSide; m.depthTest = false; m.depthWrite = false; m.transparent = !!many
    m.vertexNode = Fn(() => { const c = cameraProjectionMatrix.mul(vec4(v, 1)).toVar(); return vec4(c.xy, c.w.mul(.001), c.w) })()
    const vl = varying(l), vm = varying(mid), va = varying(a), vt = varying(top), vb = varying(low)
    m.fragmentNode = Fn(() => {
      const l = vec3(vl).toVar(), D = normalize(vm.add(l)).toVar(), ax = q => vec3(va, select(q.y.greaterThan(0), vt, vb), va)
      const normal = q => normalize(q.div(ax(q).mul(ax(q)))), n0 = normal(l).toVar()
      const hit = (p, d) => { const one = b => { const s = vec3(va, b, va), x = p.div(s), y = d.div(s), A = dot(y, y), B = dot(x, y), C = dot(x, x).sub(1); return p.add(d.mul(sqrt(max(B.mul(B).sub(A.mul(C)), 0)).sub(B).div(A))) }; const u = one(vt), w = one(vb); return select(u.y.greaterThan(0), u, w) }
      const c0 = clamp(dot(D, n0).negate(), 0, 1), F = pow(float(1).sub(c0), 5).mul(.98).add(.02)
      const col = vec3(0).toVar()
      const path = (eta, ch) => { const t = refract(D, n0, float(1 / eta)), p = hit(l, t).toVar(), n1 = normal(p).toVar(), out = refract(t, n1.negate(), float(eta)).toVar(), lost = smoothstep(.0, .02, length(out)), back = reflect(t, n1.negate()).toVar(), dir = normalize(mix(back, out, lost))
        const c1 = clamp(dot(t, n1), 0, 1), edge = pow(float(1).sub(c1), 5)
        const e = env(dir, float(0)).toVar(); let r = e.dot(ch).mul(mix(.86, 1, lost))
        if (!many) { const p2 = hit(p, back).toVar(), n2 = normal(p2), o2 = refract(back, n2.negate(), float(eta)), ok = smoothstep(0, .02, length(o2)), g = sunAt(normalize(o2.add(vec3(1e-5))), float(900)); r = r.add(g.mul(ok).mul(V.glint).mul(9)) } // the light that turns back inside is what makes a rainbow
        return r }
      if (many) { const t = refract(D, n0, float(1 / 1.334)), p = hit(l, t), out = refract(t, normal(p).negate(), float(1.334)); col.assign(env(normalize(out.add(vec3(1e-5))), float(1.2))) } else col.assign(vec3(path(1.3305, vec3(1, 0, 0)), path(1.3338, vec3(0, 1, 0)), path(1.3395, vec3(0, 0, 1))))
      const R = reflect(D, n0), sky = env(R, float(2)); col.assign(mix(col, sky, F))
      col.addAssign(vec3(SUNLIGHT).mul(sunAt(R, float(burst ? 160 : many ? 700 : 2600)).mul(burst ? 60 : many ? 5 : 26).add(sunAt(R, float(60)).mul(.12))).mul(F.mul(6).add(.4)))
      const body = many ? smoothstep(.0, .10, c0) : smoothstep(0, .05, c0); return vec4(col, many ? body.mul(V.show) : 1)
    })()
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = many ? 90 : 91; return mesh
  }
  V.right_ = uniform(new THREE.Vector3(1, 0, 0)); V.up_ = uniform(new THREE.Vector3(0, 1, 0)); V.ahead_ = uniform(new THREE.Vector3(0, 0, -1))
  const hero = make(false), rest = make(true), beads = make(true, true), group = new THREE.Group(); group.add(rest, hero, beads); beads.visible = false
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3()
  // tick: the camera, where in the picture the drop hangs (-1 to 1 each way), how far off it is, and the time
  const tick = (cam, sx, sy, d, t) => {
    cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(x, y, z); z.negate(); V.right_.value.copy(x); V.up_.value.set(0, 1, 0); V.ahead_.value.copy(z)
    const ty = Math.tan(cam.fov * Math.PI / 360); V.at.value.copy(z).multiplyScalar(d).addScaledVector(x, sx * ty * cam.aspect * d).addScaledVector(y, sy * ty * d); V.focus.value = d
    const q = AXIS(4) * (1 + .022 * Math.sin(t * 5.1) + .012 * Math.sin(t * 8.3 + 1)), a = 2 / Math.cbrt(q); V.a.value = a; V.top.value = a * q * 1.09; V.low.value = a * q * .91; V.drift.value = t * .055
  }
  // look round: the hill once more, very wide, for the drops to bend
  const around = (r, world, cam) => { const seen = group.visible; group.visible = false; eyeWide.position.copy(cam.position); eyeWide.quaternion.copy(cam.quaternion); eyeWide.near = cam.near; eyeWide.far = cam.far; eyeWide.updateProjectionMatrix(); eyeWide.updateMatrixWorld(); H.coarse(true); r.setRenderTarget(round); r.render(world, eyeWide); settle(r, round); H.coarse(false); group.visible = seen }
  return { group, hero, rest, beads, V, tick, around, round, env, size (k) { if (round.width !== k) round.setSize(k, k) } }
}

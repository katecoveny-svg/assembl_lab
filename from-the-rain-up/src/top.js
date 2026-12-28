// The outside of the fleece where the drop lands, and how it parts. Millimetres. x along the sheep's back; the other two axes are
// the camera's own, so that when the wool has opened its far side stands square to us: y up the staple, z towards us.
import * as THREE from 'three/webgpu'
import { Fn, uniform, texture, attribute, cross, length, cameraPosition, uv, vec2, vec3, vec4, float, mix, smoothstep, exp, normalize, dot, max, min, clamp, pow, sin, cos, abs, positionLocal, varying, cameraViewMatrix, cameraProjectionMatrix, modelWorldMatrix } from 'three/tsl'
import { noise, outside } from './shared.js'
import { lock, rise, chance } from './locks.js'
export const VIEW = 48 * Math.PI / 180, SLOPE = 25.6 * Math.PI / 180, STEEP = VIEW + SLOPE, LEAN = 35 * Math.PI / 180, DEEP = 90 // how far down we look; how the back slopes there; so how steeply we look onto the wool; and how far its far side leans once open, which is where we come round to
const SIDE = vec2(1.80, .626) // the sun along the back there, over how squarely it falls
export const LAND = new THREE.Vector3(0, .681, .070) // on the sheep, in metres
export function top (tips, clumps, sheet, { small = false } = {}) {
  const V = { steep: uniform(STEEP), far: uniform(0), near: uniform(0), px: uniform(.0008), fine: uniform(1), half: uniform(2000), stray: uniform(0), blur: uniform(0), nap: uniform(1), strip: uniform(new THREE.Vector4(1e4, 1e4, 0, 0)), sun: uniform(new THREE.Vector3(.836, .214, .505).normalize()) }, group = new THREE.Group(), A_ = 60, meshes = []
  const C = cos(V.steep), S = sin(V.steep), place = (m, p) => { m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(modelWorldMatrix).mul(vec4(p, 1)) }
  // it opens where the drop went in and runs out both ways from there, and never along a ruled line
  const here = x => smoothstep(1, .30, abs(x).div(V.half)), stray = x => sin(x.mul(.031).add(.6)).mul(2.6).add(sin(x.mul(.083).add(2.1)).mul(1.3)).add(sin(x.mul(.21)).mul(.5)).mul(V.stray)
  const add = (g, m) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; group.add(mesh); meshes.push(mesh); return mesh }
  // how the outside lies d mm from the parting: leaning back from it, more the nearer
  const lie = (side, x, d) => { const lean = (side < 0 ? V.far : V.near).mul(here(x)).mul(exp(d.div(side < 0 ? -85 : -120))), shut = smoothstep(.03, .2, abs(lean)); return { lean, shut, curve: d.mul(d).div(460).negate(), tuck: exp(d.div(-7)).mul(shut).mul(side < 0 ? 11 : 6), set: shut.mul(side < 0 ? 4.6 : 1.5) } }
  const eyeward = (wy, wz) => [wy.mul(C).sub(wz.mul(S)), wy.mul(S).add(wz.mul(C))], sunny = vec3(.836, .465, .291)
  // the tips of the staples standing on it
  const nap = side => {
    const rnd = chance(side < 0 ? 71 : 72), gap = small ? 6.6 : 4.5, D = side < 0 ? 235 : 130, W = 225, A = [], cells = new Map(), key = (i, j) => i * 4096 + j
    for (let q = 0, N = Math.round(2 * W * D / (gap * gap) * 3); q < N; q++) { const x = (rnd() * 2 - 1) * W, d = (side < 0 ? 2 : 8) + rnd() * D, i = Math.floor((x + W) / gap) + 2, j = Math.floor(d / gap) + 2; let near = false; for (let a = -1; a < 2 && !near; a++) for (let b = -1; b < 2; b++) { const o = cells.get(key(i + a, j + b)); if (o && Math.hypot(o[0] - x, o[1] - d) < gap) { near = true; break } } if (near) continue; cells.set(key(i, j), [x, d]); A.push(x, d, rnd(), rnd()) }
    const g = lock(small ? 12 : 30, small ? 2 : 3, rnd); g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.instanceCount = A.length / 4
    const m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide
    const spot = attribute('spot', 'vec4'), foot = attribute('foot', 'vec4'), t = positionLocal.x, x = spot.x, d = spot.y, { lean, shut, curve, tuck, set } = lie(side, x, d), high = float(DEEP - 3).sub(tuck), n = vec3(0, cos(lean), sin(lean).mul(side)), e1 = vec3(1, 0, 0), e2 = vec3(0, sin(lean).mul(-side), cos(lean))
    const flop = e1.mul(sin(x.mul(.027).add(d.mul(.019 * side))).mul(.55).add(spot.z.sub(.5).mul(.9))).add(e2.mul(sin(d.mul(.034 * side).sub(x.mul(.016)).add(1.7)).mul(.45).add(spot.w.sub(.35).mul(.9)))), { out, loc, dir } = rise({ n, e1, e2, lean: flop, wide: float(4.1), tall: float(9.6).mul(positionLocal.z).mul(spot.w.mul(.5).add(.75)) })
    const crimp = e1.mul(sin(t.mul(17).add(foot.z.mul(6))).mul(small ? 0 : .22)), q = vec3(x, curve.add(high.mul(cos(lean))), d.add(set).add(high.mul(sin(lean))).mul(side).add(stray(x))).add(loc).add(crimp), [py, pz] = eyeward(q.y, q.z), [dy, dz] = eyeward(dir.y, dir.z), p = vec3(q.x, py, side < 0 ? min(pz, mix(float(400), float(-.5), smoothstep(.55, 1, V.far.div(LEAN)))) : pz), eye = cameraPosition.sub(p), across = normalize(cross(vec3(dir.x, dy, dz), eye))
    place(m, p.add(across.mul(positionLocal.y.mul(max(float(small ? .95 : .44).mul(float(1).sub(t.mul(t).mul(.45))), length(eye).mul(V.px).mul(.5))).mul(.5))))
    const vo = varying(out.mul(.85).add(n.mul(.62)).add(flop.mul(t).mul(.8))), vt = varying(vec4(t, foot.z, spot.z, shut)), vx = varying(vec2(x, d.mul(side)).div(A_).add(.5)), vs = varying(positionLocal.y)
    m.fragmentNode = Fn(() => {
      vt.x.greaterThan(vt.y.mul(.30).add(.72)).discard()
      const lit = clamp(dot(normalize(vo), sunny).mul(.86).add(.30), .04, 1.2).div(.675), up = smoothstep(.10, .95, vt.x), big = noise(vx.mul(1.7)).mul(.3).add(noise(vx.mul(.6).add(9)).mul(.4)).add(.65)
      return vec4(vec3(.205, .160, .112).add(vec3(.020, .0165, .0125)).mul(mix(1, clamp(lit, .40, 1.8), .66)).mul(mix(.62, 1.2, up)).mul(vt.y.mul(.42).add(.80)).mul(big).mul(float(1).sub(vs.mul(vs).mul(.18))), 1)
    })()
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; group.add(mesh); return mesh
  }
  const lip = side => { // side -1: beyond the parting, 1: this side of it
    const nx = small ? 90 : 170, nz = small ? 60 : 110, P = [], I = [], W = 330, D = 250
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) P.push((i / nx * 2 - 1) * W, 0, D * (j / nz) ** 1.6)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1; I.push(a, b, c, b, c + 1, c) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I)
    const m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide
    const x = positionLocal.x, d = positionLocal.z, at = vec2(x, d.mul(side)).div(A_).add(.5), h = texture(tips, at).level(side < 0 ? 3.2 : 2).a
    const { lean, curve, tuck, set } = lie(side, x, d)
    const tall = float(DEEP - 5).add(h.mul(9)).sub(tuck), wy = curve.add(tall.mul(cos(lean))), wz = d.add(set).add(tall.mul(sin(lean))).mul(side).add(stray(x))
    place(m, vec3(x, wy.mul(C).sub(wz.mul(S)), wy.mul(S).add(wz.mul(C))))
    const vu = varying(at), vd = varying(d), vl = varying(lean)
    m.fragmentNode = Fn(() => { const big = noise(vu.mul(1.7)).mul(.3).add(noise(vu.mul(.6).add(9)).mul(.4)).add(.65), edge = smoothstep(0, 9, vd).mul(.5).add(.5); return vec4(mix(outside(tips, clumps, vu, SIDE, V.fine), vec3(.86), max(V.blur, V.nap.mul(.45))).mul(mix(1, .74, V.nap)).mul(vec3(.1375, .111, .081)).mul(vec3(1.13, 1.09, 1.04)).add(vec3(.020, .0165, .0125)).mul(big).mul(mix(1, edge, smoothstep(.02, .3, abs(vl)))), 1) })()
    return add(g, m)
  }
  const far = lip(-1), near = lip(1), tufts = [nap(-1), nap(1)], X = sheet.W, Y = sheet.tall, at = (x, y) => vec2(x.div(X).add(.5), float(1).sub(y.sub(sheet.low).div(Y)))
  // the inside of the wool beyond the parting: the kept picture, with more of the same a little deeper so nothing shows through
  const wall = (back, shift, dim) => {
    const g = new THREE.PlaneGeometry(700, Y, small ? 60 : 120, 1); g.translate(0, Y / 2 + sheet.low, 0); const m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide; m.alphaTest = .5
    const y = positionLocal.y, a = V.steep.sub(V.far.mul(here(positionLocal.x))), off = stray(positionLocal.x); m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(modelWorldMatrix).mul(vec4(positionLocal.x, y.mul(cos(a)).add(sin(a).mul(back)).sub(off.mul(S)), y.mul(sin(a)).sub(cos(a).mul(back)).add(off.mul(C)), 1))
    const vp = varying(positionLocal.xy)
    m.fragmentNode = Fn(() => { const c = texture(sheet.texture, at(vp.x.add(shift), vp.y)).toVar(); c.a.lessThan(.5).discard(); const L = V.sun, hit = vp.add(L.xy.div(L.z).mul(1.9)), r = V.strip, under = smoothstep(r.x.sub(.5), r.x.add(.5), hit.x).mul(smoothstep(r.y.add(.5), r.y.sub(.5), hit.x)).mul(smoothstep(r.z.sub(.5), r.z.add(.5), hit.y)).mul(smoothstep(r.w.add(.5), r.w.sub(.5), hit.y)); return vec4(c.rgb.div(max(c.a, .5)).mul(dim).mul(mix(vec3(1), vec3(.40, .43, .48), under)), 1) })()
    return add(g, m)
  }
  const inside = wall(1.0, 0, 1), deeper = wall(2.4, 23.1, .62), deepest = wall(3.6, 49.5, .42)
  // the inside of the near lip, which falls towards us and goes soft
  const lap = (() => {
    const g = new THREE.PlaneGeometry(700, 90, small ? 60 : 120, 24); g.translate(0, 45, 0); const m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide
    const y = positionLocal.y, a = V.near.mul(here(positionLocal.x)), wy = y.mul(cos(a)), wz = y.mul(sin(a)).add(1.2).add(stray(positionLocal.x)); place(m, vec3(positionLocal.x, wy.mul(C).sub(wz.mul(S)), wy.mul(S).add(wz.mul(C)))); const vp = varying(positionLocal.xy)
    m.fragmentNode = Fn(() => { const c = texture(sheet.texture, at(vp.x.add(31), vp.y)).bias(3.2); return vec4(mix(vec3(.36, .315, .235), c.rgb, clamp(c.a, 0, 1).mul(.75)).mul(mix(.34, .66, smoothstep(4, 80, vp.y))).mul(vec3(1.02, .97, .90)), 1) })(); return add(g, m) })()
  // the skin, where the two sides part: a thin pink line
  const skin = (() => { const g = new THREE.PlaneGeometry(700, 1, small ? 60 : 120, 4), m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide; const u = positionLocal.y, z = u.mul(5.5).mul(here(positionLocal.x)).add(.6).add(stray(positionLocal.x)), y = u.mul(u).mul(5).sub(.6); place(m, vec3(positionLocal.x, y.mul(C).sub(z.mul(S)), y.mul(S).add(z.mul(C)))); const vx = varying(positionLocal.x), vu = varying(u); m.fragmentNode = Fn(() => { const n = noise(vec2(vx.mul(.55), vu.mul(6))).mul(.35).add(noise(vec2(vx.mul(2.6), vu.mul(19))).mul(.25)).add(.55); return vec4(vec3(.60, .355, .27).mul(n).mul(smoothstep(.52, .1, abs(vu)).mul(.6).add(.25)), 1) })(); return add(g, m) })()
  const open = (o, steep) => { V.steep.value = steep; V.far.value = LEAN * o; V.near.value = 1.08 * o; V.half.value = 55 + 1000 * o + 4000 * Math.max(0, o - .5); V.stray.value = 1 - Math.min(1, Math.max(0, (o - .25) / .6)); const on = o > .01; inside.visible = deeper.visible = deepest.visible = lap.visible = skin.visible = on }
  return { group, far, near, inside, deeper, deepest, lap, tufts, V, open }
}

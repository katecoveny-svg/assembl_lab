// The wool, grown fibre by fibre. Millimetres: x across, y up the staple from the skin (0) to the tip, z out towards us.
// However close we come there are always about as many fibres on the screen as it can show: every fibre has a fixed place on a
// fine ladder of positions, and the ladder is drawn a rung finer each time we come twice as near.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, varying, vec2, vec3, vec4, float, int, mix, smoothstep, exp, normalize, dot, cross, max, min, clamp, pow, sin, cos, length, abs, fract, floor, sqrt, sign, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, modelWorldMatrix, positionLocal, If } from 'three/tsl'
import { U, SUNLIGHT, noise, VEIL, settle, shy } from './shared.js'
const h1 = Fn(([n]) => fract(sin(n.mul(12.9898).add(4.137)).mul(43758.5453)))
const h2 = Fn(([a, b]) => fract(sin(a.mul(127.1).add(b.mul(311.7)).add(1.7)).mul(43758.5453)))
const TAU = Math.PI * 2
export const WOOL = { r: .00925, crimp: 1.75, staple: 6.6, lock: .74, tall: 90 }
export function fleece ({ across = 1300, layers = 3, up = 132 } = {}) {
  // strip: a slip of paper lying on the wool (left, right, foot, head, height off it), for the shadow it throws
  const V = { gap: uniform(.026), next: uniform(0), at: uniform(0), low: uniform(20), span: uniform(20), px: uniform(.02), sun: uniform(new THREE.Vector3(.80, .43, .42).normalize()), amb: uniform(1), open: uniform(1), strip: uniform(new THREE.Vector4(1e4, 1e4, 0, 0)), veil: uniform(0), clear: uniform(0) }
  const g = new THREE.InstancedBufferGeometry(), n = across * layers, P = [], I = []
  for (let i = 0; i <= up; i++) P.push(-1, i / up, 0, 1, i / up, 0)
  for (let i = 0; i < up; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I)
  const id = new Float32Array(n * 2); let q = 0; for (let l = layers - 1; l >= 0; l--) for (let i = 0; i < across; i++) { id[q++] = i - across / 2; id[q++] = l } // far layers first
  g.setAttribute('fibre', new THREE.InstancedBufferAttribute(id, 2)); g.instanceCount = n
  const m = new THREE.NodeMaterial(); m.side = THREE.DoubleSide
  const f = attribute('fibre', 'vec2'), pos = positionLocal
  // where along x this fibre is rooted. V.at is a whole number of gaps, so the ladder never slides
  const k = f.x.add(V.at), odd = abs(fract(k.mul(.5)).mul(2)), key = k.mul(V.gap)
  const layer = f.y, seed = h2(floor(key.mul(4096).add(.5)), layer)
  const root = key.add(seed.sub(.5).mul(V.gap).mul(.9)).add(layer.mul(.137))
  // the line of a fibre: staple, then lock, then its own wander
  const line = Fn(([y, root, layer, seed]) => {
    const st = floor(root.div(WOOL.staple).add(sin(root.mul(.9)).mul(.05))), a = h1(st), b = h1(st.add(57.3)), xs = st.add(.5).mul(WOOL.staple), us = root.sub(xs).div(WOOL.staple * .5)
    const lk = floor(root.div(WOOL.lock)), c = h1(lk.add(11.1)), d = h1(lk.add(203.7)), xl = lk.add(.5).mul(WOOL.lock), ul = root.sub(xl).div(WOOL.lock * .5)
    const ph = y.mul(TAU / WOOL.crimp).mul(a.sub(.5).mul(.12).add(1)).add(b.mul(TAU)).add(c.sub(.5).mul(.55)).add(seed.sub(.5).mul(.5)).add(sin(y.mul(.31).add(c.mul(9))).mul(.28)).add(sin(root.mul(.8).add(y.mul(.09))).mul(.6)).toVar()
    const A = d.mul(.10).add(.21).mul(seed.mul(.35).add(.82)), s2 = fract(seed.mul(91.7)), s3 = fract(seed.mul(733.1)), wild = smoothstep(.955, .97, s2)
    const drift = sin(y.mul(.17).add(a.mul(20))).mul(.45).add(sin(y.mul(.43).add(c.mul(17))).mul(.12)).add(sin(y.mul(.83).add(seed.mul(40))).mul(.05)).add(sin(y.mul(2.1).add(s3.mul(60))).mul(.018)).add(wild.mul(sin(y.mul(.55).add(s3.mul(30))).mul(.9)))
    const x = xl.add(root.sub(xl).mul(mix(float(.66), float(.24), smoothstep(79, 90, y)))).add(drift).add(sin(ph).mul(A))
    const z = us.mul(us).mul(-1.5).sub(ul.mul(ul).mul(.13)).add(cos(ph).mul(A).mul(.42)).sub(layer.mul(.12).add(layer.mul(layer).mul(.05))).add(d.sub(.5).mul(.22)).add(sin(y.mul(.23).add(d.mul(12))).mul(.10)).add(wild.mul(s3.mul(.55).add(.12))).sub(s3.mul(s3).mul(.13)).add(sin(y.mul(s2.mul(1.7).add(.6)).add(s3.mul(50))).mul(.028))
    return vec3(x, y, z)
  })
  const tipOf = (() => { const st = floor(root.div(WOOL.staple).add(sin(root.mul(.9)).mul(.05))), us = root.sub(st.add(.5).mul(WOOL.staple)).div(WOOL.staple * .5), lk = floor(root.div(WOOL.lock)), ul = root.sub(lk.add(.5).mul(WOOL.lock)).div(WOOL.lock * .5); return float(90.4).sub(abs(ul).pow(1.4).mul(2.6)).sub(us.mul(us).mul(2.4)).add(h1(lk.add(31.7)).sub(.5).mul(3.4)).add(h1(st.add(91.3)).sub(.5).mul(2.2)).add(seed.sub(.5).mul(1.2)) })()
  const y = min(V.low.add(pos.y.mul(V.span)), tipOf), e = V.span.div(up)
  const p = line(y, root, layer, seed).toVar(), pn = line(y.add(e.mul(.6)), root, layer, seed), T = normalize(pn.sub(p)).toVar()
  const wide = max(float(WOOL.r).mul(seed.mul(.36).add(.82)), V.gap.mul(.66)).mul(mix(1, V.next, odd)).mul(smoothstep(0, .9, tipOf.sub(y)).mul(.8).add(.2)).mul(smoothstep(-.001, .02, tipOf.sub(y))).toVar() // the finer rung grows in from nothing; each fibre thins to its end
  const world = shy(modelWorldMatrix.mul(vec4(p, 1)).xyz, V.clear).toVar(), Tw = normalize(modelWorldMatrix.mul(vec4(T, 0)).xyz).toVar(), eye = normalize(cameraPosition.sub(world)).toVar(), side = normalize(cross(Tw, eye)).toVar()
  const scale = length(modelWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz)
  m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world.add(side.mul(pos.x.mul(wide).mul(scale))), 1))
  // ---- light
  const vT = varying(Tw), vS = varying(side), vE = varying(eye), vq = varying(pos.x), vy = varying(y), vx = varying(p.x), vseed = varying(seed), vl = varying(layer)
  const lkv = floor(root.div(WOOL.lock)), ulv = varying(root.sub(lkv.add(.5).mul(WOOL.lock)).div(WOOL.lock * .5)), stv = floor(root.div(WOOL.staple).add(sin(root.mul(.9)).mul(.05))), usv = varying(root.sub(stv.add(.5).mul(WOOL.staple)).div(WOOL.staple * .5)), vz = varying(p.z), vlock = varying(h1(lkv.add(77.7)))
  m.fragmentNode = Fn(() => {
    const T = normalize(vT), E = normalize(vE), S = normalize(vS), c = clamp(vq, -1, 1), up = sqrt(max(float(1).sub(c.mul(c)), 0)), N = normalize(S.mul(c).add(normalize(cross(S, T)).mul(sign(dot(cross(S, T), E))).mul(up)))
    const Lw = normalize(modelWorldMatrix.mul(vec4(V.sun, 0)).xyz)
    // the bundle's own roundness, seen across it, and the staple's
    const nl = normalize(S.mul(ulv.mul(.85).add(usv.mul(.55))).add(E.mul(.9))), hang = vz.add(usv.mul(usv).mul(1.5))
    const thick = smoothstep(.034, .016, V.gap).toVar(), own2 = fract(vseed.mul(733.1))
    const deep = clamp(vl.mul(.36).add(own2.mul(own2).mul(.55).mul(thick)).add(abs(ulv).pow(3).mul(.75)).add(smoothstep(.72, 1, abs(usv)).mul(1.5)).sub(hang.mul(.5)), 0, 3)
    const TL = dot(T, Lw), sinL = sqrt(max(float(1).sub(TL.mul(TL)), 0)), wrap = clamp(dot(nl, Lw).mul(.62).add(.38), 0, 1), own = clamp(dot(N, Lw).mul(.5).add(.5), 0, 1)
    const sun = vec3(SUNLIGHT.x, SUNLIGHT.y, SUNLIGHT.z), beam = exp(deep.mul(-1.05)).toVar(), sky = exp(deep.mul(-.62)).toVar()
    const rim = mix(float(1), mix(float(.42), float(1), smoothstep(1, .35, abs(c))), thick).toVar() // where one fibre lies against the next
    const age = smoothstep(74, 90, vy), base = smoothstep(16, 0, vy)
    const clean = vec3(.90, .835, .72).mul(vseed.mul(.10).add(.93)).mul(vlock.mul(.10).add(.95)), dust = vec3(.36, .29, .215).mul(vseed.mul(.5).add(.75)), yolk = vec3(.93, .80, .55)
    const wool = mix(mix(clean, yolk, base.mul(.55)), dust, age.mul(vseed.mul(.45).add(.55)))
    const glow = pow(wool, vec3(deep.mul(.55).add(1))) // light that has been round more fibres comes out warmer
    const Lm = V.sun, hitAt = vec2(vx.add(Lm.x.div(Lm.z).mul(float(1.7).sub(vz))), vy.add(Lm.y.div(Lm.z).mul(float(1.7).sub(vz)))), r_ = V.strip, under = smoothstep(r_.x.sub(.35), r_.x.add(.35), hitAt.x).mul(smoothstep(r_.y.add(.35), r_.y.sub(.35), hitAt.x)).mul(smoothstep(r_.z.sub(.35), r_.z.add(.35), hitAt.y)).mul(smoothstep(r_.w.add(.35), r_.w.sub(.35), hitAt.y)); beam.mulAssign(float(1).sub(under.mul(.86))); sky.mulAssign(float(1).sub(under.mul(.35)))
    const col = glow.mul(sun.mul(beam).mul(sinL.mul(.75).add(.25)).mul(wrap.mul(.62).add(own.mul(.38))).div(Math.PI).mul(1.55)).toVar()
    col.addAssign(glow.mul(vec3(.31, .325, .365).mul(sky).mul(V.amb).mul(N.y.mul(.18).add(.82))))
    col.addAssign(glow.mul(vec3(.44, .36, .26)).mul(sky.mul(.46))) // what the other side of the parting throws back
    col.mulAssign(rim)
    // the shine: off the scales, tilted a little towards the root, and once through and back
    const TE = dot(T, E), sinE = sqrt(max(float(1).sub(TE.mul(TE)), 0)), lob = (shift, w) => { const a = TL.add(TE).add(shift); return exp(a.mul(a).div(-2 * w * w)) }
    const fres = pow(float(1).sub(abs(dot(N, E))), 5).mul(.9).add(.05)
    col.addAssign(sun.mul(beam).mul(lob(.10, .11).mul(fres.mul(1.1)).add(lob(-.16, .22).mul(vec3(.11, .092, .062)))).mul(own))
    return vec4(mix(col, VEIL(), V.veil), 1)
  })()
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false
  // show: the middle of the view (x, y), its width and height, how many millimetres a pixel covers
  const show = (x, y, w, h, px) => {
    const want = Math.max(px * .72, WOOL.r * 1.6), top = .4096, l = Math.max(0, Math.log2(top / want)), r = Math.floor(l), gap = top / 2 ** (r + 1); V.gap.value = gap; V.next.value = Math.min(1, Math.max(0, (l - r)))
    let k = Math.round(x / gap); V.at.value = k; const s = Math.min(98, h * 1.12 + 3); V.span.value = s; V.low.value = Math.max(-1, Math.min(91 - s, y - s / 2)); V.px.value = px; return { gap, cover: across * gap }
  }
  // sheet: the same wool, eighteen staples wide and the whole staple tall, drawn once at its finest and kept as a picture. it lies behind
  // the live fibres, and stands in for them when there are too many to draw. where there is no wool it is clear
  const sheet = (r, wide) => {
    const W = WOOL.staple * 18, tall = 96, high = Math.round(wide * tall / W), rt = new THREE.RenderTarget(wide, high, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4, depthBuffer: true })
    rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.anisotropy = 8
    const s = new THREE.Scene(), home = mesh.parent; s.add(mesh); const c = new THREE.OrthographicCamera(-W / 2, W / 2, tall - 2, -2, 1, 60); c.position.set(0, 0, 30); c.updateMatrixWorld(); const auto = r.autoClear, bands = 5, cc = new THREE.Color(); r.getClearColor(cc); const ca = r.getClearAlpha()
    r.setClearColor(0x5a4630, 0); r.setRenderTarget(rt); r.clear(); r.autoClear = false; const strip = V.strip.value.clone(); V.strip.value.set(1e4, 1e4, 0, 0)
    const px = W / wide, fine = Math.max(px * .72, WOOL.r * 1.6), gap = .2048 / 2 ** Math.floor(Math.max(0, Math.log2(.4096 / fine))), cols = Math.ceil((W + 4) / (across * gap - 3)), cell = W / cols
    for (let i = 0; i < bands; i++) for (let j = 0; j < cols; j++) {
      const a = i * tall / bands - 2, b = (i + 1) * tall / bands - 2; show(-W / 2 + (j + .5) * cell, (a + b) / 2, cell, b - a, px); V.low.value = a - .1; V.span.value = b - a + .2; r.render(s, c)
    }
    r.autoClear = auto; settle(r, rt); r.setClearColor(cc, ca); r.setRenderTarget(null); V.strip.value.copy(strip); if (home) home.add(mesh); return { texture: rt.texture, W, tall, low: -2 }
  }
  const covers = px => across * .2048 / 2 ** Math.floor(Math.max(0, Math.log2(.4096 / Math.max(px * .72, WOOL.r * 1.6))))
  return { mesh, V, show, WOOL, sheet, covers }
}

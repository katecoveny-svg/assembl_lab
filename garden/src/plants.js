// Everything that grows. Each kind of plant is drawn once, leaf by leaf, and stood wherever it has been planted; what year it is decides how big.
// Trees are grown rather than scaled: a shoot opens where the tree had got to that season, and falls when the crown has moved on past it.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, texture, uv, vec2, vec3, vec4, float, int, instanceIndex, mix, smoothstep, exp, max, min, clamp, pow, abs, sin, cos, dot, normalize, cross, length, varying, vertexStage, positionGeometry, normalGeometry, cameraPosition, dFdx, dFdy, step, screenCoordinate, fract } from 'three/tsl'
import { load, picture, table, look, turn, U, SUN, SUNLIGHT, LAWN, haze, through } from './kit.js'
export const SPAN = 16
// The two ground fern meshes in plants.pack have five rows of three points
// along each frond. Their outer tips curled up to 21 cm below the mulch.
// Rotate each whole frond at its own base. The old outer ones hang close to
// the ground and the younger ones form a raised centre.
function openFern (g) {
  const { position, normal, uv } = g.attributes
  if (position.count % 15 || g.index.count !== position.count / 15 * 48) return
  const axis = new THREE.Vector3(), v = new THREE.Vector3()
  for (let i = 0; i < position.count; i += 15) {
    // The centre of the last row lies on the midrib.
    let tip = i + 12
    while (tip < i + 15 && uv.getY(tip) !== .5) tip++
    if (tip === i + 15) continue
    v.fromBufferAttribute(position, tip)
    const angle = .34 + v.y * .32 + .07 * Math.sin(i * .76)
    axis.set(-v.z, 0, v.x).normalize()
    for (let j = i; j < i + 15; j++) {
      v.fromBufferAttribute(position, j).applyAxisAngle(axis, angle)
      position.setXYZ(j, v.x, v.y, v.z)
      v.set(normal.getX(j), normal.getY(j), normal.getZ(j)).applyAxisAngle(axis, angle).normalize()
      normal.setXYZ(j, v.x, v.y, v.z)
    }
  }
  // Compact uses fewer fronds. End on a whole tip, not partway along a stalk.
  const n = g.drawRange.count
  if (Number.isFinite(n)) g.setDrawRange(0, Math.floor(n / 48) * 48)
}
// The broad Chatham Island forget-me-not leaves share a mesh with the
// blossoms. Find the fan at each leaf centre, then follow its four rings
// out to the margin. The petals and stems keep their painted colours.
function forgetLeaves (g, small) {
  const { position, col } = g.attributes, indices = g.index.array
  const colour = col.clone(), coords = small ? null : new Float32Array(position.count * 2).fill(-2)
  for (let j = 0; j + 378 <= indices.length; j += 3) {
    const i = indices[j]
    if (indices[j + 3] !== i + 3 || indices[j + 4] !== i + 2 || indices[j + 53] !== i + 36 ||
        indices[j + 377] !== i + 74 || indices[j + 376] !== i + 93) continue
    // Slightly cooler mature leaves, pale folded outer edges on young ones.
    const age = .5 + .5 * Math.sin(i * .58)
    const point = (v, x, y, r) => {
      const t = i + v
      if (coords) { coords[2 * t] = x; coords[2 * t + 1] = y }
      colour.setXYZ(t, col.getX(t) * (.82 + .26 * age + .08 * r),
        col.getY(t) * (.95 + .12 * age + .05 * r), col.getZ(t) * (1.18 - .23 * age))
    }
    for (let a = 0; a < 18; a++) point(a ? 2 * a + 1 : 0, 0, 0, 0)
    for (let a = 0; a <= 18; a++) {
      const theta = (a - 9) * Math.PI / 9.5, x = Math.sin(theta), y = Math.cos(theta)
      point(a ? 2 * a : 1, x * .25, y * .25, .25)
      point(37 + a, x * .5, y * .5, .5)
      point(56 + a, x * .75, y * .75, .75)
      point(75 + a, x, y, 1)
    }
    j += 378 - 3
  }
  g.setAttribute('col', colour)
  if (coords) g.setAttribute('uv', new THREE.BufferAttribute(coords, 2))
}
export async function plants (sun, air, { small = false } = {}) {
  const [f, bark, fibre, flower, frond, spray] = await Promise.all([load('plants'), picture('bark'), picture('fibre'), picture('flower', { repeat: false }), picture('ponga', { repeat: false }), picture('kanuka', { repeat: false })])
  const group = new THREE.Group(), M = f.meta, S = vec3(...SUN.toArray()), L = vec3(...SUNLIGHT.toArray()), px = uniform(.001), sets = {}, shapes = {}
  const shape = (k, part = 1) => { const id = k + part; if (shapes[id]) return shapes[id]; const m = M.kinds[k], n = m.v, g = new THREE.BufferGeometry(), F = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) F[i] = f['p_' + k][i] / 32767 * m.k; const four = s => { const o = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) o[i * 4 + c] = s[i * 3 + c]; return new THREE.BufferAttribute(o, 4, true) }
    g.setAttribute('position', new THREE.BufferAttribute(F, 3)); g.setAttribute('normal', four(f['n_' + k])); g.setAttribute('col', new THREE.BufferAttribute(f['c_' + k], 4, true)); if (f['u_' + k]) { const u = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) u[i] = f['u_' + k][i] / 16384; g.setAttribute('uv', new THREE.BufferAttribute(u, 2)) } if (f['s_' + k]) g.setAttribute('side', four(f['s_' + k])); g.setIndex(new THREE.BufferAttribute(f['x_' + k], 1)); if (part < 1) g.setDrawRange(0, Math.round(m.t * part) * 3)
    if (k.startsWith('fn_')) openFern(g)
    if (k.startsWith('fm_')) forgetLeaves(g, small)
    return shapes[id] = g }
  // where each one stands: x, z, which way it is turned, how big / when it went in, when it came out, a number of its own
  const spots = cap => { const w = 128, h = Math.ceil(cap * 2 / w), d = new Float32Array(w * h * 4), t = table(d, w, h); return { cap, d, t } }
  const pop = b => { const k = clamp(U.clock.sub(b.x).div(.85), 0, 1).sub(1), up = k.mul(k).mul(k).mul(2.4).add(k.mul(k).mul(1.4)).add(1); return up.mul(smoothstep(.32, 0, U.clock.sub(b.y))) }
  const yaw = (v, a) => { const c = cos(a), s = sin(a); return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))) }
  // ---- how a leaf looks. k: which shape. put: where its corners go
  const leaf = (k, put, shadow, { gloss = .16, tight = 18, tone = null } = {}) => {
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); mat.fog = false; const { p, n0, root, rel, own, pick, young } = put, hairy = !!f['s_' + k], worn = /^(fn|pf)/.test(k), drawn = k.startsWith('mk'), fl = k === 'fl'
    // A broad pulse passes through neighbouring crowns. A faster ripple
    // travels down individual fronds and rolls the highlight as they flex.
    const ph = root.x.mul(.37).sub(root.z.mul(.28)), reach = length(rel)
    const eddy = dot(rel, vec3(1.42, -.64, -.95)).add(pick.mul(2.7))
    const gust = sin(U.time.mul(.86).sub(ph)).mul(.68).add(sin(U.time.mul(1.94).sub(ph.mul(2.4)).add(eddy)).mul(.32))
    const flick = sin(U.time.mul(3.1).sub(ph.mul(4)).add(eddy.mul(2.15)))
    const bend = vec3(gust, gust.mul(.14).add(flick.mul(worn ? .48 : .22)), gust.mul(-.53).add(flick.mul(.19))).mul(U.wind).mul(hairy ? .052 : worn ? .036 : .026)
    const way = bend.mul(reach)
    let q = p.add(way); if (hairy) { const far = length(cameraPosition.sub(root)), wide = shadow ? float(.0012) : max(far.mul(px).mul(.5).sub(.0020), 0); q = q.add(put.turn(attribute('side', 'vec4').xyz).mul(wide)) } mat.positionNode = q
    const cut = (tex, w, h, bias, top) => { const c = uv().mul(vec2(w, h)); return texture(tex, uv()).level(max(length(dFdx(c)), length(dFdy(c))).max(1).log2().sub(bias).clamp(0, top)) }
    let t = null; if (fl) t = cut(flower, 512, 256, 0, 4.4); else if (worn) t = cut(frond, 768, 256, .6, 5); else if (drawn) t = cut(spray, 768, 768, .7, 4.5)
    if (t) { const solid = worn ? step(attribute('col', 'vec4').w, .02) : drawn ? step(uv().x, -.5) : float(0); if (shadow) mat.alphaTest = .34; else mat.alphaToCoverage = true; mat.opacityNode = max(shadow ? t.a : through(clamp(t.a.sub(.5).mul(1.6).add(.58), 0, 1)), solid) }
    if (shadow) { mat.colorNode = vec3(0); mat.colorWrite = false; return mat }
    const vn = varying(n0.sub(rel.mul(dot(n0, bend).div(max(reach, .06))))), vp = varying(q)
    const light = air.leaf(q, n0), upper = light(false), lower = light(true)
    const shade = air.shade(q), cover = shade.mul(own), reflected = shade.mul(own.mul(.6).add(.4))
    const bf = upper.bounce.mul(reflected), bb = lower.bounce.mul(reflected)
    const here = vertexStage(upper.sky.mul(cover).add(bf)), back = vertexStage(lower.sky.mul(cover).add(bb))
    const hb = vertexStage(bf), kb = vertexStage(bb), pk = varying(pick), yg = varying(young || float(0))
    mat.colorNode = Fn(() => {
      const v = normalize(cameraPosition.sub(vp)), n = normalize(vn).toVar(), tt = dot(n, v).toVar(), front = tt.greaterThan(0); n.assign(front.select(n, n.negate()))
      // Offset the receiver towards the light even when the viewer sees the
      // underside. Otherwise a sunlit leaf can block its own transmitted light.
      const nl = dot(n, S), h = normalize(v.add(S)), w = dot(n, U.way)
      const toward = d => d.lessThan(0).select(n.negate(), n)
      const sh = sun.at(vp, toward(nl), { lift: .018, taps: small ? 1 : 4 })
      const S_ = U.sky.mul(sun.open(vp, toward(w), { lift: .016 }))
      const amb = mix(front.select(here, back), S_.mul(max(w, 0)).add(front.select(hb, kb)), U.still), thr = mix(front.select(back, here), S_.mul(max(w.negate(), 0)).add(front.select(kb, hb)), U.still)
      if (fl) { const c = t.rgb.mul(mix(.9, 1.25, pk)); return haze(c.mul(amb.add(thr.mul(.5)).add(L.mul(sh).mul(abs(nl).mul(.55).add(.35)))), vp) }
      const cc = attribute('col', 'vec4'), c = cc.rgb.mul(cc.rgb).mul(mix(.84, 1.18, pk)).toVar(); let soft = vec3(1.45, 1.40, .55), much = .60
      if (worn) {
        const x = t.rgb.mul(1.82), l = dot(x, vec3(.3, .6, .1))
        const tone = mix(vec3(.46, .57, .82), vec3(.97, .93, .84), cc.a)
        const green = mix(vec3(l), x, .75).mul(tone)
        const dry = vec3(l).mul(vec3(1.28, .72, .42))
        c.mulAssign(cc.a.lessThan(.02).select(vec3(1), k === 'pfd' ? dry : green))
        soft = vec3(1.27, 1.15, .5)
        much = k === 'pfd' ? .32 : .60
      }
      if (drawn) { const x = t.rgb, white = smoothstep(.16, .42, min(x.r, x.b)); c.assign(uv().x.lessThan(-.5).select(c, mix(x.mul(mix(vec3(1.10, .86, .72), vec3(1.35, .82, .74), pk)), mix(vec3(.62, .030, .060), vec3(.70, .060, .110), pk).mul(x.g.mul(.7).add(.55)), white))) }
      if (/^p[os]/.test(k)) { c.assign(mix(c, vec3(.235, .255, .20), front.select(float(0), float(.62)))); c.assign(mix(c, c.mul(vec3(1.25, 1.3, 1.1)).add(vec3(.02, .025, .012)), yg)) }
      if (tone) c.mulAssign(tone)
      if (!small && k.startsWith('fm_')) {
        // Fade fine veins before they get narrower than a pixel.
        const side = abs(uv().x), width = max(length(dFdx(uv())), length(dFdy(uv())))
        const detail = smoothstep(.035, .13, width).oneMinus().mul(step(-1, uv().y))
        const rib = smoothstep(.004, .047, side).oneMinus()
        const branch = abs(fract(uv().y.mul(4.7).sub(side.mul(side.mul(-.66).add(2.52)))).sub(.5))
        const veins = rib.mul(.46).add(smoothstep(.012, .088, branch).oneMinus().mul(.24))
        c.mulAssign(vec3(1).add(vec3(1.32, 1, .76).mul(veins).mul(detail)))
      }
      // A waxy leaf catches a small patch of sky. Keep the glancing reflection
      // restrained so shaded fronds stay deep green instead of turning grey.
      const rim = pow(float(1).sub(clamp(abs(tt), 0, 1)), 5)
      const sheen = pow(max(dot(n, h), 0), worn ? 28 : tight).mul(worn ? .24 : gloss)
      const sunlit = c.add(sheen.mul(rim.mul(.37).add(.34))).mul(max(nl, 0))
      const throughLeaf = c.mul(soft).mul(max(nl.negate(), 0).mul(much))
      const diffuse = c.mul(amb.add(thr.mul(vec3(.36, .39, .22))))
      const skyGlint = amb.mul(rim.mul(.17).add(gloss > .3 ? .023 : .014))
      return haze(diffuse.add(sunlit.add(throughLeaf).mul(L).mul(sh)).add(skyGlint), vp) })()
    return mat }
  const add = (scene, g, m) => { const o = new THREE.Mesh(g, m); o.count = 0; o.visible = false; o.frustumCulled = false; scene.add(o); return o }
  // ---- plants that are one shape, and swell to their full size in a few summers
  const LOOK = { rr: { gloss: .30, tight: 26 }, fm: { gloss: .42, tight: 34 }, hk: { gloss: .30, tight: 22 }, hb: { gloss: .28, tight: 22 }, rd: { gloss: .34, tight: 30 }, he: { gloss: .22, tight: 24 }, mt: { gloss: .34, tight: 34 } }
  const thin = { he: [.62, .34], mk: [1, .7], fm: [1, .8], rd: [1, .8], cx: [1, .6], tu: [1, .6], tt: [1, .6], lb: [1, .8] }
  const low = (id, k, { s0 = .42, s1 = 1, tau = 1.5, cap = 512 } = {}) => {
    const sp = spots(cap), fam = k.slice(0, 2), [a_, b_] = thin[fam] || [1, 1], from = uniform(new THREE.Vector3(s0, s1, tau)), make = shadow => {
      const i = int(instanceIndex).mul(2), a = look(sp.t, i).toVar(), b = look(sp.t, i.add(1)).toVar(), age = U.year.add(.35), size = mix(from.x, from.y, float(1).sub(exp(age.div(from.z).negate()))).mul(a.w).mul(pop(b)), root = vec3(a.x, LAWN - .01, a.y), rel = yaw(positionGeometry, a.z).mul(size)
      return leaf(k, { p: root.add(rel), n0: normalize(yaw(normalGeometry, a.z)), root, rel, own: attribute('col', 'vec4').w.mul(.85).add(.15), pick: b.z, turn: v => yaw(v, a.z) }, shadow, LOOK[fam]) }
    const s = sets[id] = { id, sp, n: 0, seen: [add(group, shape(k, small ? a_ * .6 : a_), make(false))], cast: [add(sun.scene, shape(k, small ? b_ * .6 : b_), make(true))], size: y => s0 + (s1 - s0) * (1 - Math.exp(-(y + .35) / tau)), tris: M.kinds[k].t * a_ }; return s }
  // Existing trees belong to the neighbouring land. Share the actual species
  // meshes and draw calls, but keep their slots separate from every customer
  // tree. They never enter Beds, the saved strokes, the undo stack or prices.
  const boundary = {
    nikau: [[-7.4, 1.2, 2.8, 1.36], [-8.1, 3.1, .3, .97], [16.92, 7.1, 4.6, 1.23]],
    mamaku: [[14, -5.4, 1, .78], [-4.8, -5.8, 3, .95], [17.2, 15.6, 2.3, .77]],
    tikouka: [[-1.4, -7.8, .73, 1.29], [11.1, -6.9, 4.8, 1.03]]
  }
  // ---- trees
  const tree = (id, name, { cap = 32, gloss = {} } = {}) => {
    const existing = boundary[id] || []
    const sp = spots(cap + existing.length), T = M.trees[name], g3 = name.slice(0, 3), s = sets[id] = { id, sp, n: 0, seen: [], cast: [], parts: [], tris: 0 }
    s.offset = existing.length
    existing.forEach((row, i) => sp.d.set([...row, -10, 1e9, .6, 15], i * 8))
    s.n = s.offset
    const stand = i => { const a = look(sp.t, i.mul(2)).toVar(), b = look(sp.t, i.mul(2).add(1)).toVar(); return { a, b, age: max(b.w, U.year), k: a.w.mul(pop(b)), put: v => vec3(a.x, LAWN, a.y).add(yaw(v, a.z).mul(a.w).mul(pop(b))) } }
    for (const [k, m] of Object.entries(T.parts)) {
      const g = g3 + '_' + k, A = f['i_' + g], Q = f['q_' + g], t_ = f['t_' + g], ao = f['a_' + g], n = m.n, W = 5 * 200, D = new Float32Array(W * Math.ceil(n * 5 / W) * 4), born = new Float32Array(n), dies = new Float32Array(n)
      for (let i = 0; i < n; i++) { const o = i * 20, v = c => m.lo[c] + A[i * 6 + c] / 65535 * m.size[c]; D[o] = v(0); D[o + 1] = v(1); D[o + 2] = v(2); D[o + 3] = t_[i * 6 + 2] / 65535 * 3; for (let c = 0; c < 4; c++) D[o + 4 + c] = Q[i * 4 + c] / 127; const l = Math.hypot(D[o + 4], D[o + 5], D[o + 6], D[o + 7]); for (let c = 0; c < 4; c++) D[o + 4 + c] /= l
        D[o + 8] = v(3); D[o + 9] = v(4); D[o + 10] = v(5); D[o + 11] = t_[i * 6 + 3] / 65535 * 3; born[i] = D[o + 12] = t_[i * 6] / 65535 * 40 - 7; dies[i] = D[o + 13] = t_[i * 6 + 1] / 65535 * 110 - 7; D[o + 14] = t_[i * 6 + 4] / 65535 * 20; D[o + 15] = t_[i * 6 + 5] / 65535 * 26 - 6; D[o + 16] = ao[i] / 200; D[o + 17] = ((i + 1) * .61803398875) % 1 }
      const tab = table(D, W, D.length / 4 / W), first = uniform(0, 'int'), span = uniform(1, 'int'), every = uniform(1, 'int'), spread = uniform(1), many = /^(po|kw|fl)/.test(k), plain = many && k !== 'fl' ? (k.startsWith('po') ? 'ps' : 'ks') : k, make = (shape_, shadow) => {
        const nth = int(instanceIndex), treeIndex = nth.div(span), W_ = stand(treeIndex)
        // Sample distinct shoots on neighbouring kōwhai, using the same
        // index in the visible and shadow meshes.
        const offset = name === 'kowhai' ? treeIndex.mod(every) : int(0)
        const row = nth.mod(span).mul(every).add(first).add(offset)
        const tap = q => look(tab, row.mul(5).add(q)), a = tap(0).toVar(), q = tap(1).toVar(), b = tap(2).toVar(), c = tap(3).toVar(), d = tap(4).toVar(), age = W_.age.sub(c.x), u = clamp(W_.age.sub(c.w).div(max(float(SPAN).sub(c.w), .5)), 0, 1), full = c.z.greaterThan(.01).select(float(1).sub(exp(age.max(0).div(max(c.z, .01)).negate())), u), size = mix(a.w, b.w, full).mul(smoothstep(0, .35, age)).mul(smoothstep(0, .5, c.y.sub(W_.age))).mul(many ? spread : float(1))
        const lr = turn(q, positionGeometry).mul(size), ro = a.xyz.add(b.xyz.mul(u)), root = W_.put(ro), rel = yaw(lr, W_.a.z).mul(W_.k), n0 = normalize(yaw(turn(q, normalGeometry), W_.a.z)); return leaf(shape_, { p: root.add(rel), n0, root, rel, own: many ? d.x.mul(attribute('col', 'vec4').w.mul(.4).add(.6)) : attribute('col', 'vec4').w.max(.3), pick: d.y, young: k.startsWith('po') ? smoothstep(1.1, .1, age) : null, turn: v => yaw(turn(q, v), W_.a.z) }, shadow, k.startsWith('po') ? { gloss: .55, tight: 38 } : k === 'tk' ? { gloss: .26, tight: 20 } : {}) }
      const sh = many && small && k !== 'fl' ? plain : k, seen = add(group, shape(sh), make(sh, false)), cast = k === 'fl' ? null : add(sun.scene, shape(plain), make(plain, true)); s.seen.push(seen); if (cast) s.cast.push(cast); s.parts.push({ k, n, born, dies, first, span, every, spread, many, seen, cast, tris: M.kinds[sh].t }) }
    // wood: rings of a branch, one after another. each knows the ring before it and the year both were reached
    { const R = T.ring, rn = f['rn_' + g3], rp = f['rp_' + g3], rr = f['rr_' + g3], ry = f['ry_' + g3], N = rr.length, C = i => new THREE.Vector3(R.lo[0] + rp[i * 3] / 65535 * R.size[0], R.lo[1] + rp[i * 3 + 1] / 65535 * R.size[1], R.lo[2] + rp[i * 3 + 2] / 65535 * R.size[2]), rad = i => (rr[i] / 65535) ** 2 * .5, yr = i => ry[i] / 65535 * 40 - 7
      const P = [], Pr = [], Of = [], G = [], Uv = [], I = [], d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), kind = rn[1]; for (let j = 0, s0 = 0; j < rn.length / 2; j++) { const n = rn[j * 2]; let most = 0; for (let i = 0; i < n; i++) most = Math.max(most, rad(s0 + i)); const sides = most > .06 ? small ? 9 : 14 : most > .025 ? 8 : most > .014 ? 5 : 4; let along = 0
        for (let i = 0; i < n; i++) { const c = C(s0 + i), pv = C(s0 + Math.max(0, i - 1)), nx = C(s0 + Math.min(n - 1, i + 1)); d.copy(nx).sub(pv).normalize(); if (!i) a.set(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0); a.addScaledVector(d, -a.dot(d)).normalize(); b.copy(d).cross(a); along += i ? c.distanceTo(pv) : 0; const base = P.length / 3
          for (let w_ = 0; w_ <= sides; w_++) { const w = w_ / sides * Math.PI * 2, x = Math.cos(w), y = Math.sin(w); P.push(c.x, c.y, c.z); Pr.push(pv.x, pv.y, pv.z); Of.push(a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y); G.push(yr(s0 + Math.max(0, i - 1)), yr(s0 + i), rad(s0 + i), 0); Uv.push(w_ / sides * Math.max(1, Math.round(most * 6.28 / .34)), along / .55); if (i && w_ < sides) { const q = base + w_, p0 = q - sides - 1; I.push(p0, q, q + 1, p0, q + 1, p0 + 1) } } } s0 += n }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('prev', new THREE.Float32BufferAttribute(Pr, 3)); g.setAttribute('rim', new THREE.Float32BufferAttribute(Of, 3)); g.setAttribute('grow', new THREE.Float32BufferAttribute(G, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setIndex(I)
      const make = shadow => { const m = new THREE.MeshBasicNodeMaterial(), W_ = stand(int(instanceIndex)), w = attribute('grow', 'vec4'), o = attribute('rim', 'vec3'), y = W_.age, t = clamp(y.sub(w.x).div(max(w.y.sub(w.x), .02)), 0, 1), c = mix(attribute('prev', 'vec3'), positionGeometry, t), old = clamp(y.sub(max(w.y, -2.4)).add(.25).div(max(float(SPAN + .6).sub(max(w.y, -2.4)), .5)), 0, 1), r = w.z.mul(name === 'pohutukawa' || name === 'kowhai' ? old.mul(.93).add(.07) : pow(old, .3)).mul(y.greaterThan(w.x).select(float(1), float(0))), p = W_.put(c.add(o.mul(r))), n = normalize(yaw(o, W_.a.z)); m.positionNode = p; m.side = THREE.DoubleSide; m.fog = false
        if (shadow) { m.colorNode = vec3(0); m.colorWrite = false; return m }
        const vn = varying(n), vp = varying(p), k_ = air.shade(p), bounce = air.bounce(p, n).mul(k_), bn = vertexStage(bounce), here = vertexStage(air.sky(p, n).mul(k_).add(bounce)), skin = kind === 1 ? fibre : bark
        m.colorNode = Fn(() => { const n = normalize(vn), c = texture(skin, uv()).rgb.mul(kind === 1 ? vec3(.62, .52, .44) : kind === 2 ? vec3(1.05, .98, .88) : vec3(1.15, 1.08, 1.0)), nl = max(dot(n, S), 0), amb = mix(here, U.sky.mul(max(dot(n, U.way), 0)).mul(sun.open(vp, n, { lift: .03 })).add(bn), U.still); return haze(c.mul(amb.add(L.mul(nl).mul(sun.at(vp, n, { lift: .03 })))), vp) })(); return m }
      s.wood = [add(group, g, make(false)), add(sun.scene, g, make(true))]; s.woodTris = I.length / 3 }
    return s }
  // ---- put a list of plants in a set: rows of eight numbers
  const put = (id, rows) => { const s = sets[id], start = s.offset || 0, n = Math.min(rows.length, s.sp.cap - start)
    for (let i = 0; i < n; i++) s.sp.d.set(rows[i], (start + i) * 8)
    s.sp.t.needsUpdate = true
    s.n = start + n }
  const year = (y, still) => { let tris = 0; for (const s of Object.values(sets)) { if (!s.parts) { for (const o of [...s.seen, ...s.cast]) { o.count = s.n; o.visible = s.n > 0 } tris += s.n * s.tris; continue }
    for (const p of s.parts) { let a = 0, b = p.n; if (p.many) { while (a < p.n && p.dies[a] <= y) a++; let lo = a, hi = p.n; while (lo < hi) { const m = (lo + hi) >> 1; if (p.born[m] <= y) lo = m + 1; else hi = m } b = lo }
      // The full kōwhai sprays carry up to 1,076 triangles each. In groves,
      // distribute fewer complete sprays through the crown and compensate
      // their projected area. Keep the original detail for single trees.
      const grove = s.id === 'kowhai' && s.n >= 3
      const stride = grove ? (s.n >= 12 ? (small ? 12 : 6) : s.n >= 6 ? (small ? 9 : 4) : (small ? 6 : 2))
        : p.many ? (small ? 3 : 1) * (s.n > 5 ? 2 : 1) : 1
      if (grove) a -= a % stride
      const c = Math.max(0, Math.floor((b - a) / stride))
      p.first.value = a; p.span.value = Math.max(1, c); p.every.value = stride
      p.spread.value = stride ** (grove ? .45 : .42)
      for (const o of [p.seen, p.cast]) if (o) { o.count = c * s.n; o.visible = c * s.n > 0 } tris += c * s.n * p.tris }
    for (const o of s.wood) { o.count = s.n; o.visible = s.n > 0 } tris += s.n * s.woodTris } return tris }
  return { group, px, low, tree, put, year, sets, M }
}

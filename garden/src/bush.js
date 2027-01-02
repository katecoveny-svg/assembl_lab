// The trees over the fence: kānuka in flower, as it is in December.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, texture, uv, vec2, vec3, vec4, float, int, instanceIndex, mix, smoothstep, max, min, clamp, pow, abs, sin, cos, dot, normalize, length, varying, vertexStage, positionGeometry, normalGeometry, cameraPosition, dFdx, dFdy, screenCoordinate, fract, hash as rnd } from 'three/tsl'
import { load, picture, table, look, U, SUN, SUNLIGHT, haze, through } from './kit.js'
export async function bush (sun, air, { small = false } = {}) {
  const [f, leaves, bark] = await Promise.all([load('bush'), picture('kanuka', { repeat: false }), picture('stringy')]), group = new THREE.Group(), S = vec3(...SUN.toArray()), L = vec3(...SUNLIGHT.toArray()), M = f.meta
  margins(group, small, sun)
  // Broaden the crowns in distinct stands, retaining the baked roots.
  for (let i = 0; i < M.old * 8; i += 8) {
    const x = f.old[i], z = f.old[i + 2]
    const patch = Math.sin(.56 * x + .35 * z) * Math.sin(.47 * z - .31 * x)
    const near = z > -7 && z < 27.5 && Math.abs(x - 5) < 14
    f.old[i + 4] *= near ? .99 : 1.21 + .24 * patch
    // Keep even the expanded low foliage clear of the board faces.
    if (near && Math.abs(x - 5) > 9.7) {
      const room = 9.7 + f.old[i + 4] * 1.6 + .34
      f.old[i] = 5 + Math.sign(x - 5) * Math.max(Math.abs(x - 5), room)
    }
    if (Math.abs(x - 5) > 10 || z < -5) f.old[i + 3] *= 1 + .16 * patch
  }
  // how near a tree is decides how many of its shoots are drawn; those that are left are larger
const rings = small ? [[80, .34, 1.55], [900, .09, 2.9]] : [[80, .85, 1.1], [900, .26, 1.85]], jobs = []; let s = 0
  for (const [to, part, big] of rings) { jobs.push({ src: f.old, a: s, b: Math.min(to, M.old), part, big, old: true }); s = Math.min(to, M.old) }
  const cards = M.kinds.map((n, j) => { const g = new THREE.BufferGeometry(), P = new Float32Array(n * 18), N = new Int8Array(n * 24), I = []; for (let i = 0; i < n * 18; i++) P[i] = f['cp' + j][i] / 32767 * 1.3; for (let i = 0; i < n * 6; i++) for (let c = 0; c < 3; c++) N[i * 4 + c] = f['cn' + j][i * 3 + c]; const m = new Float32Array(n * 24)
    for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; for (let k = 0; k < 6; k++) { x += P[(i * 6 + k) * 3] / 6; y += P[(i * 6 + k) * 3 + 1] / 6; z += P[(i * 6 + k) * 3 + 2] / 6 } for (let k = 0; k < 6; k++) { const o = (i * 6 + k) * 4; m[o] = x; m[o + 1] = y; m[o + 2] = z; m[o + 3] = i / n } const b = i * 6; I.push(b, b + 1, b + 4, b, b + 4, b + 3, b + 1, b + 2, b + 5, b + 1, b + 5, b + 4) }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(f['cu' + j], 2, true)); g.setAttribute('mid', new THREE.BufferAttribute(m, 4)); g.setIndex(I); return g })
  const wood = M.kinds.map((_, j) => { const P = [], N = [], T = [], I = [], C = f['wp' + j], rad = f['wr' + j], v = i => new THREE.Vector3(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]).multiplyScalar(1.3 / 32767), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(); let at = 0
    for (const n of f['wn' + j]) { const sides = 5; let al = 0; for (let i = 0; i < n; i++) { const c = v(at + i), pv = v(at + Math.max(0, i - 1)), nx = v(at + Math.min(n - 1, i + 1)); d.copy(nx).sub(pv).normalize(); if (!i) a.set(1, 0, 0); a.addScaledVector(d, -a.dot(d)).normalize(); b.copy(d).cross(a); al += c.distanceTo(pv); const r = rad[at + i] / 2e6, base = P.length / 3; for (let k = 0; k <= sides; k++) { const w = k / sides * 6.2832, x = Math.cos(w), y = Math.sin(w), o = new THREE.Vector3().addScaledVector(a, x).addScaledVector(b, y); P.push(c.x + o.x * r, c.y + o.y * r, c.z + o.z * r); N.push(o.x, o.y, o.z); T.push(k / sides, al * 14 / .5); if (i && k < sides) { const q = base + k, p = q - sides - 1; I.push(p, q, q + 1, p, q + 1, p + 1) } } } at += n }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g })
  const all = []
  for (const q of jobs) for (let j = 0; j < M.kinds.length; j++) {
    const pick = []; for (let i = q.a; i < q.b; i++) if (q.src[i * 8 + 6] === j) pick.push(i); if (!pick.length) continue
    // one table for the sun, which needs every tree, and one for us, which holds only those before our eyes
    const W = Math.min(1024, pick.length * 2), rows = Math.ceil(pick.length * 2 / W), row = i => { const o = i * 8, a = q.src[o + 5]; return [q.src[o], q.src[o + 1], q.src[o + 2], q.src[o + 3], Math.cos(a), Math.sin(a), q.src[o + 4] / .29, i] }, fill = () => { const D = new Float32Array(W * rows * 4); pick.forEach((i, n) => D.set(row(i), n * 8)); return D }, whole = table(fill(), W, rows), mine = table(fill(), W, rows), seen_ = []
    const big = uniform(q.big), tag = uniform(j * 977, 'uint'), dark = uniform(j === 4 ? .5 : 1)
    const place = (pos, nor, tab) => { const a = look(tab, instanceIndex.mul(2)).toVar(), b = look(tab, instanceIndex.mul(2).add(1)).toVar(), g = float(1), wide = b.z.mul(g), tall = a.w.mul(g), r = v => vec3(v.x.mul(b.x).add(v.z.mul(b.y)), v.y, v.z.mul(b.x).sub(v.x.mul(b.y))); return { p: a.xyz.add(r(pos).mul(vec3(wide, tall, wide))), n: normalize(r(nor)), a, b, g, put: x => a.xyz.add(r(x).mul(vec3(wide, tall, wide))) } }
    const g = cards[j].clone(); g.setIndex(cards[j].index); g.setDrawRange(0, Math.round(M.kinds[j] * q.part) * 12)
    const leaf = (shadow, wide = false) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), mid = attribute('mid', 'vec4'), pos = mid.xyz.add(positionGeometry.sub(mid.xyz).mul(big)), o = place(pos, normalGeometry, shadow ? whole : mine), px = uv().mul(768), lod = max(length(dFdx(px)), length(dFdy(px))).max(1).log2(), t = texture(leaves, uv()).level(lod.sub(.95).clamp(0, 4.5)); m.fog = false
      const ph = o.a.x.mul(.31).add(o.a.z.mul(.27)), gust = sin(U.time.mul(.8).add(ph)).mul(.6).add(sin(U.time.mul(1.9).add(ph.mul(2.7)).add(pos.y.mul(9))).mul(.4)); m.positionNode = o.p.add(vec3(gust, 0, gust.mul(-.5)).mul(pos.y.max(0).pow2().mul(.10)).mul(U.wind)); if (shadow) { // seen small, a shoot lets part of the light through: some rays pass and some do not, and it evens out as the frames add up
        const h = fract(sin(dot(screenCoordinate.xy.add(U.turn.mul(vec2(17.3, 9.1))), vec2(12.9898, 78.233))).mul(43758.5453)).mul(.8).add(.1), cut = wide ? h : mix(float(.32), h, U.turn.min(1)); m.opacityNode = t.a.sub(cut).add(.5); m.alphaTest = .5; m.colorNode = vec3(0); m.colorWrite = false; return m }
      m.alphaToCoverage = true; m.opacityNode = through(clamp(t.a.mul(1.25), 0, 1))
      const c0 = o.put(mid.xyz), vn = varying(o.n), vp = varying(o.p), here = vertexStage(air.at(c0, o.n)), back = vertexStage(air.at(c0, o.n.negate())), tint = varying(rnd(o.b.w.toUint().add(tag))), one = varying(rnd(mid.w.mul(9973).toInt()))
      m.colorNode = Fn(() => { const v = normalize(cameraPosition.sub(vp)), n = normalize(vn).toVar(), nl = dot(n, S), sh = sun.at(vp, n, { lift: .05 }), c = t.rgb.mul(mix(vec3(.56, .74, .81), vec3(.97, .92, .61), tint)).mul(mix(.69, 1.09, one)).mul(smoothstep(.08, .94, varying(pos.y)).mul(.38).add(.56)), wrap = clamp(nl.mul(.62).add(.38), 0, 1), thr = clamp(nl.negate().mul(.5).add(.22), 0, 1)
        return haze(c.mul(here.add(back.mul(.35)).add(L.mul(sh).mul(wrap.add(vec3(1.25, 1.25, .50).mul(thr).mul(.85))))), vp) })(); return m }
    const bole = shadow => { const m = new THREE.MeshBasicNodeMaterial(), o = place(positionGeometry, normalGeometry, shadow ? whole : mine); m.positionNode = o.p; if (shadow) { m.colorNode = vec3(0); m.colorWrite = false; return m } const vn = varying(o.n), vp = varying(o.p), here = vertexStage(air.at(o.p, o.n)); m.colorNode = Fn(() => { const n = normalize(vn); return haze(texture(bark, uv()).rgb.mul(vec3(1.7, 1.55, 1.4)).add(vec3(.018, .015, .012)).mul(dark).mul(here.add(L.mul(max(dot(n, S), 0)).mul(sun.at(vp, n, { lift: .05, taps: 1 })))), vp) })(); return m }
    const put = (scene, g, m) => { const o = new THREE.Mesh(g, m); o.count = pick.length; o.frustumCulled = false; scene.add(o); if (scene === group) seen_.push(o); return o }
    const w = wood[j].clone(); w.setDrawRange(0, Math.round(wood[j].index.count / 30 * (q.part === 1 ? j === 4 ? .12 : .7 : q.part > .2 ? .12 : .03)) * 30); put(group, g, leaf(false)); put(group, w, bole(false)); if (q.old) { put(sun.wide, g, leaf(true, true)); put(sun.wide, w, bole(true)); if (q.a === 0) { put(sun.scene, g, leaf(true)); put(sun.scene, w, bole(true)) } } else { put(sun.scene, g, leaf(true)); put(sun.scene, w, bole(true)) }
    all.push(test => { let n = 0; const D = mine.image.data; for (const i of pick) if (test(q.src[i * 8], q.src[i * 8 + 2])) D.set(row(i), n++ * 8); mine.needsUpdate = true; for (const o of seen_) { o.count = n; o.visible = n > 0 } return n }) }
  return { group, look: test => all.reduce((n, f) => n + f(test), 0) }
}
// Harakeke at the bush edge. Each clump has several fans, with folded,
// tapered leaves that bend at different heights. Only their tips move.
function margins (group, small, sun) {
  let state = 859
  const rand = () => (state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296
  const P = [], C = [], I = [], S = vec3(...SUN.toArray())
  const fan = (x, z, a, h, count) => {
    for (let i = 0; i < count; i++) {
      const side = (i % 2 ? -1 : 1), r = i / count, angle = a + (rand() - .5) * .95
      const vx = Math.cos(angle) * side, vz = Math.sin(angle) * side, H = h * (.84 + rand() * .42)
      const fold = .14 + .80 * r, w = H * (.022 + .012 * rand()), sag = r * (.33 + rand() * .54)
      const ochre = rand() < .13 && r > .45, k = .56 + rand() * .65, bend = .28 + .22 * rand()
      const rgb = ochre ? [.26, .158, .052] : [.065 + r * .065, .153 + r * .022, .047 - r * .016]
      const steps = small ? 4 : 6
      for (let j = 0; j <= steps; j++) {
        const t = j / steps, e = (fold * (.41 * t + .59 * t * t) + .036) * H
        const y = -.45 + (t - sag * t * t * t) * H
        const width = w * (1 - Math.pow(t, 3)), twist = angle + bend * t
        const at = P.length / 3
        for (const s of [-1, 0, 1]) {
          const d = e + (s === 0 ? 0 : width * .44)
          const X = x + vx * d - s * width * Math.sin(twist)
          const edge = Math.min(1, Math.max(0, (y - 1.5) * 2))
          const safe = x < 5 ? Math.min(X, -4.99) : Math.max(X, 14.99)
          P.push(z < -6 ? X : safe + (X - safe) * edge, y, z + vz * d + s * width * Math.cos(twist))
          const tone = k * (.13 + .87 * Math.sqrt(t)) * (s === -1 ? .53 : s === 1 ? 1.1 : .72)
          C.push(rgb[0] * tone, rgb[1] * tone, rgb[2] * tone, t * t * (.62 + r * .38))
        }
        if (j) I.push(at - 3, at, at + 1, at - 3, at + 1, at - 2, at - 2, at + 1, at + 2, at - 2, at + 2, at - 1)
      }
    }
  }
  for (const [X, Z, size] of [[-6.4, 4, 2.5], [-7, 10, 3.1], [-6.7, 17, 2.4], [-7, 21, 2.2],
    [16.9, 1, 2.7], [17, 9, 2.6], [16.8, 13, 2.2], [16.8, 20, 2.9], [-4.8, -8, 2.1], [11, -7, 1.9], [14.7, -8, 3.1]]) {
    const count = small ? 5 : 9
    for (let i = 0; i < count; i++) {
      const a = rand() * 6.283, spread = i / count
      const x = X + .74 * Math.sin(a) * spread, z = Z + Math.cos(a) * spread * 2.5
      fan(x, z, a, size * (1 - .43 * spread), small ? 9 : 13)
    }
  }
  const g = new THREE.BufferGeometry(), m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('bladeTint', new THREE.Float32BufferAttribute(C, 4))
  g.setIndex(I)
  const leaf = attribute('bladeTint', 'vec4')
  const phase = positionGeometry.x.mul(.54).add(positionGeometry.z.mul(.48))
  const gust = sin(phase.add(U.time.mul(1.24))).add(sin(phase.mul(3.3).add(U.time.mul(2.2))).mul(.36))
  m.positionNode = positionGeometry.add(vec3(.083, -.012, -.042).mul(gust).mul(leaf.w).mul(U.wind))
  m.colorNode = Fn(() => {
    const p = varying(positionGeometry)
    const access = sun.at(p, vec3(0, 1, 0), { lift: .07, taps: 1 })
    return haze(varying(leaf.rgb).mul(access.mul(1.22).add(.53)), p)
  })()
  group.add(new THREE.Mesh(g, m))
}

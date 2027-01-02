// The trees over the fence: kānuka in flower, as it is in December.
import * as THREE from 'three/webgpu'
import { shelter } from './sun.js'
import { Fn, uniform, attribute, texture, uv, vec2, vec3, vec4, float, int, instanceIndex, mix, smoothstep, max, min, clamp, pow, abs, sin, cos, dot, normalize, length, varying, vertexStage, positionGeometry, normalGeometry, cameraPosition, dFdx, dFdy, screenCoordinate, fract, hash as rnd } from 'three/tsl'
import { load, picture, table, look, U, SUN, SUNLIGHT, haze, through } from './kit.js'
// Kānuka throws small sprays into the gaps between other branches. Measure
// how deep each spray sits under its neighbours once per species, in local
// space, so the pockets of shade stay attached as the whole tree moves.
function skylight (m, n) {
  const heights = new Float32Array(24 * 24)
  const cell = i => (Math.floor(m[i] * 20) + 12) + (Math.floor(m[i + 2] * 20) + 12) * 24
  for (let i = 0; i < n * 24; i += 24) {
    const k = cell(i)
    heights[k] = Math.max(heights[k], m[i + 1])
  }
  for (let i = 0; i < n * 24; i += 24) {
    const k = cell(i), y = m[i + 1]
    let depth = 0
    for (let dz = -24; dz <= 24; dz += 24) for (let dx = -1; dx <= 1; dx++) {
      depth += Math.min(1, Math.max(0, (heights[k + dz + dx] - y) * 5))
    }
    const open = 1 - .63 * depth / 9
    for (let j = 3; j < 24; j += 4) m[i + j] = open
  }
}

export async function bush (sun, air, { small = false } = {}) {
  const [f, leaves, bark] = await Promise.all([load('bush'), picture('kanuka', { repeat: false }), picture('stringy')]), group = new THREE.Group(), S = vec3(...SUN.toArray()), L = vec3(...SUNLIGHT.toArray()), M = f.meta
  margins(group, small, sun)
  // Broaden the crowns in distinct stands, retaining the baked roots.
  for (let i = 0; i < M.old * 8; i += 8) {
    const x = f.old[i], z = f.old[i + 2]
    const patch = Math.sin(.56 * x + .35 * z) * Math.sin(.47 * z - .31 * x)
    const near = z > -7 && z < 29 && Math.abs(x - 5) < 14
    f.old[i + 4] *= near ? 1.02 + .05 * patch : 1.24 + .28 * patch
    // Keep even the expanded low foliage clear of the board faces.
    if (near && Math.abs(x - 5) > 9.7) {
      const room = 9.7 + f.old[i + 4] * 1.71 + .38
      f.old[i] = 5 + Math.sign(x - 5) * Math.max(Math.abs(x - 5), room)
    }
    if (Math.abs(x - 5) > 10 || z < -5) f.old[i + 3] *= 1 + .16 * patch
  }
  const original = M.old
  shelter(f)
  const nearEnd = 80 + (M.old - original)
  // how near a tree is decides how many of its shoots are drawn; those that are left are larger
  const rings = small ? [[nearEnd, .30, 1.92], [900, .082, 3.35]] : [[nearEnd, .77, 1.34], [900, .22, 2.23]], jobs = []; let s = 0
  for (const [to, part, big] of rings) { jobs.push({ src: f.old, a: s, b: Math.min(to, M.old), part, big, old: true }); s = Math.min(to, M.old) }
  const cards = M.kinds.map((n, j) => { const g = new THREE.BufferGeometry(), P = new Float32Array(n * 18), N = new Int8Array(n * 24), I = []; for (let i = 0; i < n * 18; i++) P[i] = f['cp' + j][i] / 32767 * 1.3; for (let i = 0; i < n * 6; i++) for (let c = 0; c < 3; c++) N[i * 4 + c] = f['cn' + j][i * 3 + c]; const m = new Float32Array(n * 24)
    for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; for (let k = 0; k < 6; k++) { x += P[(i * 6 + k) * 3] / 6; y += P[(i * 6 + k) * 3 + 1] / 6; z += P[(i * 6 + k) * 3 + 2] / 6 } for (let k = 0; k < 6; k++) { const o = (i * 6 + k) * 4; m[o] = x; m[o + 1] = y; m[o + 2] = z } const b = i * 6; I.push(b, b + 1, b + 4, b, b + 4, b + 3, b + 1, b + 2, b + 5, b + 1, b + 5, b + 4) }
    skylight(m, n)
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
    const place = (pos, nor, tab) => { const a = look(tab, instanceIndex.mul(2)).toVar(), b = look(tab, instanceIndex.mul(2).add(1)).toVar(), g = float(1), wide = b.z.mul(g), tall = a.w.mul(g), r = v => vec3(v.x.mul(b.x).add(v.z.mul(b.y)), v.y, v.z.mul(b.x).sub(v.x.mul(b.y))); return { p: a.xyz.add(r(pos).mul(vec3(wide, tall, wide))), n: normalize(r(nor).mul(vec3(tall, wide, tall))), a, b, g, put: x => a.xyz.add(r(x).mul(vec3(wide, tall, wide))) } }
    const g = cards[j].clone(); g.setIndex(cards[j].index); g.setDrawRange(0, Math.round(M.kinds[j] * q.part) * 12)
    const leaf = (shadow, wide = false) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), mid = attribute('mid', 'vec4'), pos = mid.xyz.add(positionGeometry.sub(mid.xyz).mul(big)), o = place(pos, normalGeometry, shadow ? whole : mine), px = uv().mul(768), lod = max(length(dFdx(px)), length(dFdy(px))).max(1).log2(), t = texture(leaves, uv()).level(lod.sub(.95).clamp(0, 4.5)); m.fog = false
      // The broad sway is rooted at the trunk. A softer ripple runs through
      // the tips, with the same deformation in the sun and camera views.
      const ph = o.a.x.mul(.31).add(o.a.z.mul(.27))
      const gust = sin(U.time.mul(.84).add(ph)).mul(.72)
        .add(sin(U.time.mul(1.85).add(ph.mul(2.7)).add(pos.y.mul(8))).mul(.28))
      const ripple = sin(U.time.mul(3.7).add(mid.x.mul(26)).add(mid.z.mul(23)).add(ph))
      const lean = pos.y.max(0).pow2().mul(U.wind)
      m.positionNode = o.p.add(vec3(gust.mul(.116), ripple.mul(.018), gust.mul(-.066)).mul(lean))
      if (shadow) { // seen small, a shoot lets part of the light through: some rays pass and some do not, and it evens out as the frames add up
        const h = fract(sin(dot(screenCoordinate.xy.add(U.turn.mul(vec2(17.3, 9.1))), vec2(12.9898, 78.233))).mul(43758.5453)).mul(.8).add(.1), cut = wide ? h : mix(float(.32), h, U.turn.min(1)); m.opacityNode = t.a.sub(cut).add(.5); m.alphaTest = .5; m.colorNode = vec3(0); m.colorWrite = false; return m }
      m.alphaToCoverage = true; m.opacityNode = through(clamp(t.a.mul(small ? 1.48 : 1.36), 0, 1))
      const c0 = o.put(mid.xyz), vn = varying(o.n), vp = varying(o.p)
      const here = vertexStage(air.at(c0, o.n)), back = vertexStage(air.at(c0, o.n.negate()))
      const tint = varying(rnd(o.b.w.toUint().add(tag)))
      const one = varying(rnd(mid.x.add(.6).mul(21973).toUint())), open = varying(mid.w)
      m.colorNode = Fn(() => {
        const v = normalize(cameraPosition.sub(vp)), n = normalize(vn)
        const front = dot(n, v).greaterThan(0), face = front.select(n, n.negate())
        const nl = dot(face, S), sh = sun.at(vp, face, { lift: .045, taps: small || q.a ? 1 : 4 })
        const base = t.rgb.mul(mix(vec3(.56, .73, .87), vec3(.98, .94, .57), tint))
        const c = base.mul(mix(.66, 1.12, one)).mul(open.mul(.48).add(.54))
        const ambient = front.select(here, back).add(front.select(back, here).mul(.26)).mul(open)
        const wrap = clamp(nl.mul(.78).add(.24), 0, 1)
        const trans = vec3(1.08, 1.03, .43).mul(nl.negate().max(0)).mul(.72)
        const gloss = dot(face, normalize(v.add(S))).max(0).pow(20).mul(.018).mul(nl.max(0))
        const lit = c.mul(wrap.add(trans)).add(gloss).mul(L).mul(sh)
        return haze(c.mul(ambient).add(lit), vp)
      })()
      return m }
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
  const fan = (x, z, a, h, count, rear) => {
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
          const Z = z + vz * d + s * width * Math.cos(twist)
          const lip = Math.min(Z, -6.22)
          P.push(rear ? X : safe + (X - safe) * edge, y, rear ? lip + (Z - lip) * edge : Z)
          const tone = k * (.13 + .87 * Math.sqrt(t)) * (s === -1 ? .53 : s === 1 ? 1.1 : .72)
          C.push(rgb[0] * tone, rgb[1] * tone, rgb[2] * tone, t * t * (.62 + r * .38))
        }
        if (j) I.push(at - 3, at, at + 1, at - 3, at + 1, at - 2, at - 2, at + 1, at + 2, at - 2, at + 2, at - 1)
      }
    }
  }
  for (const [X, Z, size] of [[-6.4, 4, 2.5], [-7, 10, 3.1], [-6.7, 17, 2.4], [-7, 21, 2.2],
    [16.9, 1, 2.7], [17, 9, 2.6], [16.8, 13, 2.2], [16.8, 20, 2.9], [-4.8, -8, 2.1], [11, -7, 1.9], [14.7, -8, 3.1]]) {
    const count = small ? 4 : 7
    for (let i = 0; i < count; i++) {
      const a = rand() * 6.283, spread = i / count
      const x = X + .74 * Math.sin(a) * spread, z = Z + Math.cos(a) * spread * 2.5
      fan(x, z, a, size * (1 - .43 * spread), small ? 7 : 11, Z < -6)
    }
  }
  // Ponga at different ages along the shaded edge of the bush. Fronds and
  // flax share one draw. No alpha cards or extra image requests.
  ponga(P, C, I, small)
  const g = new THREE.BufferGeometry(), m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('bladeTint', new THREE.Float32BufferAttribute(C, 4))
  g.setIndex(I)
  g.computeVertexNormals()
  const leaf = attribute('bladeTint', 'vec4')
  const phase = positionGeometry.x.mul(.54).add(positionGeometry.z.mul(.48))
  const gust = sin(phase.add(U.time.mul(1.24))).add(sin(phase.mul(3.3).add(U.time.mul(2.2))).mul(.36))
  m.positionNode = positionGeometry.add(vec3(.083, -.012, -.042).mul(gust).mul(leaf.w).mul(U.wind))
  m.colorNode = Fn(() => {
    const p = varying(positionGeometry), v = normalize(cameraPosition.sub(p))
    const n = normalize(varying(normalGeometry).add(vec3(0, .0001, 0)))
    const face = dot(n, v).greaterThan(0).select(n, n.negate())
    const access = sun.at(p, face, { lift: .024, taps: 1 })
    const nl = dot(face, S), c = varying(leaf.rgb)
    const direct = c.mul(nl.max(0).mul(.82).add(.16))
    const trans = c.mul(vec3(.78, .82, .44)).mul(nl.negate().max(0))
    const wax = dot(face, normalize(v.add(S))).max(0).pow(24).mul(.03).mul(nl.max(0))
    const ambient = c.mul(vec3(.47, .58, .64)).mul(face.y.mul(.19).add(.81))
    return haze(ambient.add(direct.add(trans).add(wax).mul(vec3(...SUNLIGHT.toArray())).mul(access)), p)
  })()
  const cast = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
  cast.positionNode = m.positionNode
  cast.colorNode = vec3(0)
  cast.colorWrite = false
  sun.scene.add(new THREE.Mesh(g, cast))
  group.add(new THREE.Mesh(g, m))
}

// Each frond curls out of a central crown. The young ones stand upright,
// while the broad lower fronds droop with age. Opposite rows of pinnae
// turn toward the tip and fold down from the midrib.
function ponga (P, C, I, small) {
  let state = 2039
  const rand = () => (state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296
  const pairs = small ? 14 : 22, count = small ? 12 : 17
  for (const [x, z, h, reach] of [
    [-6.83, 12.7, 3.4, 2.12], [-6.51, 15.8, 2.32, 1.53], [-6.95, 6.7, 2.68, 1.93],
    [16.93, 10.8, 3.58, 2.13], [16.43, 13.4, 2.28, 1.44], [17.39, 2.9, 3.05, 1.99],
    [16.64, 19.3, 2.46, 1.64], [-7.23, 21.5, 2.52, 1.98]
  ]) {
    const az = rand() * 6.283
    const start = P.length / 3
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI / 3, dx = .105 * Math.cos(a), dz = .105 * Math.sin(a)
      P.push(x + dx * 1.37 - .16, -.45, z + dz * 1.37, x + dx, h, z + dz)
      C.push(.021, .013, .009, 0, .058, .033, .014, 0)
      const k = start + i * 2
      if (i) I.push(k - 2, k, k + 1, k - 2, k + 1, k - 1)
    }
    for (let i = 0; i < count; i++) {
      const age = (i + .15) / count, angle = az + i * 2.4 + .25 * rand()
      const dx = Math.cos(angle), dz = Math.sin(angle), length = reach * (.84 + .16 * rand())
      const out = length * (.30 + .70 * Math.sin(age * 2.65))
      const rise = length * (.80 - age * .68), bend = length * (.25 + age * .47)
      const tone = (1.06 - age * .52) * (.8 + .3 * rand()), hue = .054 + .034 * rand()
      const steps = pairs + 3
      let prior
      for (let j = 0; j <= steps; j++) {
        const t = j / steps, root = P.length / 3
        const u = t * out, y = h + t * (rise - bend * t)
        const width = .013 - .009 * t, flex = t * t * (.45 + .42 * age)
        const X = x + dx * u, Z = z + dz * u
        P.push(X - dz * width, y, Z + dx * width, X + dz * width, y, Z - dx * width)
        for (let b = 0; b < 2; b++) C.push(.043, .053, .016, flex)
        // Each row adds pinnae after the pair of central vertices.
        // Keep the previous pair explicit so the spine never joins a tip.
        const prev = prior
        prior = root
        if (j) I.push(prev, root, root + 1, prev, root + 1, prev + 1)
        if (j < 3 || j === steps) continue
        const span = Math.sin(Math.PI * (j - 2) / (pairs + 1)) ** .74 * length * .167
        for (const side of [-1, 1]) {
          const k = P.length / 3, w = span * (.84 + .23 * rand())
          const sweep = (.22 + .44 * t) * w, drop = (.14 + .22 * rand()) * w
          const light = tone * (.91 + rand() * .19)
          // Base, shoulder and tip. Each joins the midrib at both ends.
          const tipX = X - side * dz * w + dx * sweep, tipZ = Z + side * dx * w + dz * sweep
          P.push(X + .68 * (tipX - X) - dx * out * .47 / steps, y - drop * .24, Z + .68 * (tipZ - Z) - dz * out * .47 / steps,
            tipX, y - drop, tipZ)
          C.push(hue * light, .146 * light, .052 * light, flex,
            .121 * light, .18 * light, .072 * light, flex)
          if (side > 0) I.push(prev, k, root, k, k + 1, root)
          else I.push(prev + 1, root + 1, k, k, root + 1, k + 1)
        }
      }
    }
  }
}

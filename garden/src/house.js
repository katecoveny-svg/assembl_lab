// The house, board by board, let down to the ground, and the fence round the garden. The light on each corner was followed through its bounces once, for an empty garden.
import * as THREE from 'three/webgpu'
import { Fn, attribute, texture, uniform, vertexIndex, vec2, vec3, vec4, float, int, ivec2, textureLoad, mix, smoothstep, max, min, clamp, pow, abs, dot, normalize, length, exp, fract, floor, sin, cos, varying, vertexStage, positionGeometry, normalGeometry, cameraPosition, reflect, step, select, dFdx, dFdy, cross, positionWorld, atan, asin, frontFacing, If, Discard } from 'three/tsl'
import { load, picture, noise, fbm, hash, U as K, SUN, SUNLIGHT, haze } from './kit.js'
const U = { ...K, year: float(.3), kept: float(1), clad: uniform(0) } // newly built, and looked after
export async function house (sun, air, sky, { small = false } = {}) {
  const [f, cedar, silver, oak, moss, mirror_] = await Promise.all([load('yard'), picture('cedar'), picture('silver', { mirror: true }), picture('oak'), picture('moss'), picture('mirror', { srgb: false, mips: false, aniso: 1 })]), M = f.meta, id = M.mats, n = M.n, group = new THREE.Group(), S = vec3(...SUN.toArray()), L = vec3(...SUNLIGHT.toArray()), V = { k: uniform(0), a: uniform(0, 'int'), b: uniform(0, 'int'), lamp: uniform(0), eye: uniform(1) }
  const four = (K, src) => { const c = new K(n * 4); for (let i = 0; i < n; i++) { c[i * 4] = src[i * 3]; c[i * 4 + 1] = src[i * 3 + 1]; c[i * 4 + 2] = src[i * 3 + 2] } return c }, A = { position: new THREE.BufferAttribute(four(Uint16Array, f.pos), 4, true), normal: new THREE.BufferAttribute(four(Int8Array, f.nor), 4, true), uv: new THREE.BufferAttribute(f.uv, 2, true), col: new THREE.BufferAttribute(four(Uint8Array, f.col), 4, true), mark: new THREE.BufferAttribute(f.mark, 4, true) }, mark = attribute('mark', 'vec4').mul(255)
  // light at every corner, for each age it was traced at; and how much sun, rain and damp it gets, new and at thirty
  const W = 2048, rows = Math.ceil(n / W), ages = M.ages || [0], grid = (src, per, count, order) => { const d = new Uint8Array(W * rows * count * 4); for (let a = 0; a < count; a++) for (let i = 0; i < n; i++) { const o = (a * rows * W + i) * 4; for (let c = 0; c < 3; c++) d[o + c] = src[i * per + a * 3 + c] } const t = new THREE.DataTexture(d, W, rows * count, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t }
  // brightness is kept finely and colour coarsely
  if (f.ly) { const a = ages.length, L_ = f.light = new Uint8Array(n * a * 3); for (let i = 0; i < n * a; i++) { const y = f.ly[i] * 3, u = Math.max(y, 3.06) / 32, r = y + f.lr[i] * u, b = y + f.lb[i] * u, g = (4 * y - r - b) / 2; L_[i * 3] = Math.max(0, Math.min(255, r)); L_[i * 3 + 1] = Math.max(0, Math.min(255, g)); L_[i * 3 + 2] = Math.max(0, Math.min(255, b)) } }
  if (f.wear) for (let i = 0; i < f.wear.length; i++) f.wear[i] *= 3
  const lt = f.light && grid(f.light, ages.length * 3, ages.length), wt = f.wear && grid(f.wear, 6, 2), get = (t, a) => { const i = int(vertexIndex); return textureLoad(t, ivec2(i.mod(W), i.div(W).add(a.mul(rows)))).rgb }
  const pos = positionGeometry.mul(vec3(...M.size)).add(vec3(...M.lo)), nor = normalize(normalGeometry), place = attribute('uv', 'vec2').mul(vec2(M.uv[2], M.uv[3])).add(vec2(M.uv[0], M.uv[1]))
  const base = side => { const m = new THREE.MeshBasicNodeMaterial(); m.fog = false; m.positionNode = pos; if (side) m.side = side; return m }
  // read inside the edge of each piece: read outside it, a thin edge picks up light from the air in front of the wall
  const within = v => varying(v).setInterpolation(THREE.InterpolationSamplingType.PERSPECTIVE, THREE.InterpolationSamplingMode.CENTROID)
  const from = () => { const p = within(pos), nn = within(nor), q = within(place), rn = within(mark.y.mul(256).add(mark.z).div(65535)), kind = within(mark.x), tint = within(attribute('col', 'vec4').rgb), amb = lt ? within(mix(get(lt, V.a), get(lt, V.b), V.k).toVar().mul(1)) : null
    const am = amb && clamp(amb, 0, 1), E = lt ? am.mul(am).mul(M.light).mul(air.shade(p.add(normalize(nn).mul(.22)))) : varying(air.at(pos.add(nor.mul(.3)), nor)), w0 = wt ? within(get(wt, int(0))) : vec3(.7, .6, .4), w1 = wt ? within(get(wt, int(1))) : vec3(.5, .5, .5); return { p, n: normalize(nn), q, rn, kind, tint: tint.mul(tint), E, w0, w1 } }
  const is = (k, name) => abs(k.sub(id[name])).lessThan(.5), either = (k, ...a) => a.map(x => is(k, x)).reduce((x, y) => x.or(y)), mirror = uniform(0)
  const around = d => sky.soft(d)
  // what stands round the deck, traced at each age, as the glass sees it from where it is
  const seenIn = Fn(([p, r0]) => { const r = p.z.lessThan(7.65).select(vec3(r0.x, r0.y, abs(r0.z)), r0), c = p.sub(vec3(4.6, 1.6, 9.6)).mul(p.z.lessThan(7.65).select(float(.3), float(1))), b = dot(c, r), t = b.negate().add(b.mul(b).sub(dot(c, c)).add(13 * 13).max(0).sqrt()), d = normalize(c.add(r.mul(t))), u = atan(d.x, d.z).div(6.2831853).add(.5), v = float(1.5707963).sub(asin(clamp(d.y, -1, 1))).div(2.4434610).clamp(.004, .996), one = a => { const q = texture(mirror_, vec2(u, v)).level(0); return vec4(q.rgb.mul(q.rgb).mul(2.2), q.a) }, m = mix(one(V.a), one(V.b), V.k).toVar(); return mix(m.rgb, sky.from(r), m.a) })
  // the look of a lit surface: what it scatters, and what it mirrors
  const lit = (o, alb, { rough = float(.7), f0 = float(.04), n = o.n, shade = float(1), taps = 4 } = {}) => { const v = normalize(cameraPosition.sub(o.p)), h = normalize(v.add(S)), nl = max(dot(n, S), 0), sh = sun.at(o.p, o.n, { lift: .016, taps }).mul(shade), a = rough.mul(rough), nh = max(dot(n, h), 0), d = nh.mul(nh).mul(a.mul(a).sub(1)).add(1), spec = a.mul(a).div(d.mul(d).mul(3.1416).max(1e-5)).mul(.25), fr = f0.add(f0.oneMinus().mul(pow(float(1).sub(max(dot(n, v), 0)), 5)).mul(rough.oneMinus())), r = reflect(v.negate(), n), occ = clamp(dot(o.E, vec3(.33)).mul(1.25), 0, 1)
    return haze(alb.mul(o.E.add(L.mul(nl).mul(sh))).add(L.mul(nl).mul(sh).mul(spec).mul(f0.mul(2.2))).add(around(r).mul(fr).mul(occ).mul(rough.mul(.55).oneMinus())), o.p) }
  // ---- cedar, or paint, on the walls
  const years = (o, i) => { const y = U.year, a = o.w0[i], b = o.w1[i]; return a.mul(y).add(b.sub(a).mul(y.mul(y)).div(60)) }
  const m1 = base(THREE.DoubleSide); m1.colorNode = Fn(() => {
    const o = from(), y = U.year, board = floor(o.rn.mul(977)).toVar(), r1 = fract(o.rn.mul(7.31)), r2 = fract(o.rn.mul(23.7)), r3 = fract(o.rn.mul(61.9)), x = clamp(o.q.x.div(.135), 0, 1), h = o.q.y
    const col = floor(r2.mul(6.99)), cu = vec2(col.add(x.mul(.94).add(.03)).mul(146 / 1024), h.div(1.9).add(r3.mul(3))), grain = texture(cedar, cu).rgb.div(.40), so = floor(fract(o.rn.mul(37.1)).mul(3.99)), su = vec2(so.add(x.mul(.96).add(.02)).div(4), h.div(.81).add(r1.mul(5))), old = texture(silver, su).rgb.div(.36)
    const door = is(o.kind, 'door')
    // no two boards of new cedar are the same: straw, honey, tea and chocolate off one log
    const fresh = mix(mix(vec3(.345, .182, .098), vec3(.445, .285, .170), r1), vec3(.205, .100, .053), smoothstep(.72, .98, r3)).mul(mix(vec3(1), grain, .95))
    const sunny = years(o, 0), rain = years(o, 1), damp = years(o, 2), wander = noise(vec2(o.rn.mul(311), h.mul(1.7))).sub(.5), streak = noise(vec2(o.q.x.mul(46).add(o.rn.mul(91)), h.mul(1.1)))
    const kept = U.kept, use = sunny.mul(2.25).mul(mix(.72, 1.30, r2)).mul(wander.mul(.7).add(1)), brown = float(1).sub(exp(use.mul(-3.4))), grey = float(1).sub(exp(max(use.sub(.12), 0).mul(-1.05)))
    const tea = fresh.mul(vec3(.66, .56, .47)), ash = vec3(.275, .268, .252).mul(mix(.80, 1.16, r1)).mul(mix(vec3(1), old, .85)).mul(mix(.9, 1.08, streak)), aged = mix(mix(fresh, tea, brown), ash, grey.mul(.97)).toVar()
    // damp and out of the sun: first a black bloom along the grain, then green, then lichen
    const wet = damp.mul(mix(.7, 1.3, streak)).mul(mix(.75, 1.25, noise(vec2(o.p.x.add(o.p.z).mul(1.9), h.mul(1.3))))), bloom = smoothstep(1.0, 10, wet).mul(mix(.35, 1, smoothstep(.30, .75, streak))), green = smoothstep(4.5, 15, wet.add(noise(vec2(o.p.x.add(o.p.z).mul(6), h.mul(4))).sub(.5).mul(7)))
    aged.assign(mix(aged, aged.mul(vec3(.42, .42, .40)), bloom.mul(.72))); aged.assign(mix(aged, texture(moss, vec2(o.p.x.add(o.p.z), h).mul(1.6)).rgb.mul(vec3(.62, .62, .55)), green.mul(.66)))
    const cell = vec2(o.p.x.add(o.p.z), h).mul(17), ci = floor(cell), cf = fract(cell).sub(.5), rr = hash(ci), spot = length(cf.add(vec2(hash(ci.add(5.1)), hash(ci.add(9.7))).sub(.5).mul(.45))).add(noise(cell.mul(5)).sub(.5).mul(.16)), li = smoothstep(.30, .22, spot.div(clamp(y.sub(rr.mul(18)).sub(7).div(16), .001, 1))).mul(step(.80, rr)).mul(smoothstep(1.2, 5, damp)).mul(smoothstep(18, 8, damp).mul(.6).add(.4)); aged.assign(mix(aged, mix(vec3(.36, .39, .31), vec3(.42, .32, .10), step(.95, rr)).mul(noise(cell.mul(9)).mul(.5).add(.7)), li.mul(.7).mul(smoothstep(.011, .004, max(length(dFdx(o.p)), length(dFdy(o.p)))))))
    // washed every year and oiled again every third: it never gets far
    const since = fract(y.div(3)).mul(3), oiled = mix(fresh.mul(vec3(.90, .84, .76)), fresh.mul(vec3(.74, .66, .58)).add(vec3(.02, .02, .02)), smoothstep(0, 3, since.mul(sunny.div(max(y, .5))).mul(1.6))), wood = mix(aged, mix(fresh, oiled, smoothstep(.0, 1.5, y)), kept)
    // paint, for those who would rather. eight or nine good years, and then it lets go
    const coat = vec3(.70, .675, .62), age = mix(y, fract(y.div(8.5)).mul(8.5), kept), chalk = smoothstep(3, 14, age.mul(sunny.div(max(y, .5)).add(.3))), dirt = bloom.mul(kept.oneMinus()).mul(.8), flake = smoothstep(.0, .05, smoothstep(7.5, 26, age.mul(sunny.div(max(y, .5)).mul(1.3).add(.52))).mul(1.10).sub(noise(vec2(o.p.x.add(o.p.z).mul(8), h.mul(2.3))).mul(.55).add(streak.mul(.45)))), paint = mix(mix(coat, coat.mul(.93).add(.035), chalk).mul(mix(1, .80, dirt)), ash, flake).mul(mix(vec3(1), vec3(.86, .93, .74), green.mul(kept.oneMinus()).mul(.8)))
    const alb = mix(wood, mix(vec3(.028, .036, .034), vec3(.034, .040, .038), grain.r), door.select(float(1), float(0))), c = mix(alb, door.select(alb, paint), smoothstep(.5, 1.5, U.clad).mul(smoothstep(2.5, 1.5, U.clad)))
    // worn: the soft wood goes first and leaves the hard rings standing
    const lum = dot(old, vec3(.33)).sub(dot(grain, vec3(.33)).mul(.6)), dx = dFdx(lum), dy = dFdy(lum), px = dFdx(o.p), py = dFdy(o.p), bump = grey.mul(.0011).mul(kept.oneMinus()), r1_ = cross(py, o.n), r2_ = cross(o.n, px), det = dot(px, r1_), gr = r1_.mul(dx).add(r2_.mul(dy)).mul(det.sign()).mul(bump), nn = normalize(o.n.mul(abs(det)).sub(gr.mul(smoothstep(.004, .0012, length(px)))))
    return frontFacing.select(lit(o, c, { rough: mix(float(.62), float(.9), grey), n: nn }), vec3(.006, .005, .004)) })()
  // ---- wood underfoot and under the house
  const m2 = base(); m2.colorNode = Fn(() => {
    // from beyond the far fence you look over it, not at the back of it
    If(positionWorld.z.greaterThan(27.15).and(U.over.greaterThan(.5)), () => { Discard() })
    const o = from(), y = U.year, k = o.kind, r1 = fract(o.rn.mul(7.31)), r2 = fract(o.rn.mul(23.7)), r3 = fract(o.rn.mul(61.9)), along = o.q.x, across = o.q.y, round = is(k, 'soffit').and(is(k, 'deck')), soff = is(k, 'soffit')
    const gu = round.or(soff).select(vec2(o.q.x.div(1.0).add(r1), o.q.y.div(1.9)), vec2(floor(r2.mul(6.99)).add(fract(across.div(.15)).mul(.94).add(.03)).mul(146 / 1024), along.div(1.9).add(r3.mul(3)))), grain = texture(cedar, gu).rgb.div(.40), old = texture(silver, vec2(gu.x.mul(1.75), gu.y.mul(1.9 / .81))).rgb.div(.36)
    const deck = is(k, 'deck'), pine = is(k, 'fence'), teak = is(k, 'teak'), new_ = deck.select(mix(vec3(.335, .175, .085), vec3(.42, .245, .125), r1), teak.select(vec3(.34, .185, .092).mul(mix(.85, 1.15, r1)), vec3(.44, .27, .15))).mul(mix(vec3(1), grain, .9))
    const st = noise(vec2(o.p.x.mul(7).add(o.p.z.mul(5)), o.p.z.mul(7).sub(o.p.x.mul(5))))
    // The original horizontal boards include their own eased edges. Give them
    // a silvered face, a rain-shadow under the cap and damp lower courses.
    const cap = smoothstep(1.418, 1.422, o.p.y)
    const timber = mix(vec3(.108, .071, .045), vec3(.165, .134, .104), r1)
      .mul(mix(.87, 1.07, r2)).mul(mix(vec3(1), grain, .42)).mul(mix(vec3(1), old, .46))
    const patina = smoothstep(-.42, .14, o.p.y.add(st.mul(.09))).mul(.39).add(.61)
      .mul(smoothstep(1.28, 1.414, o.p.y).mul(-.36).add(1))
    const pineFace = mix(timber.mul(patina), vec3(.052, .042, .035).mul(grain), cap)
    const al = pine.select(pineFace, new_), seam = soff.select(smoothstep(.0, .012, abs(fract(o.p.z.div(.14)).sub(.5)).sub(.470).negate()).mul(.55).add(.45), float(1))
    return lit(o, al.mul(seam), { rough: float(.75) }) })()
  // Cover battens over the board ends, with an eased arris to catch the sun.
  // Inside the cap overhang, clear of the editable beds. One mesh for all bays.
  {
    const P = [], N = [], Q = [], I = []
    const batten = (x, z, vx, vz) => {
      const section = [[-.045, -.003], [-.045, .018], [-.041, .022], [.041, .022], [.045, .018], [.045, -.003]]
      for (let j = 1; j < section.length; j++) {
        const [u, v] = section[j - 1], [s, t] = section[j], l = Math.hypot(s - u, t - v)
        const k = P.length / 3
        for (const [w, d] of [[u, v], [s, t]]) for (const y of [-.41, 1.423]) {
          P.push(x + d * vx - w * vz, y, z + d * vz + w * vx)
          N.push(((s - u) * vx + (t - v) * vz) / l, 0, ((s - u) * vz - (t - v) * vx) / l)
          Q.push(w + z * .7, y * .43 + x * .24)
        }
        I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
      }
    }
    for (let i = 0; i <= 14; i++) {
      const z = -6 + 33.4 * i / 14 + (i === 0 ? .045 : i === 14 ? -.045 : 0)
      batten(-4.7, z, 1, 0)
      batten(14.7, z, -1, 0)
    }
    for (let i = 1; i < 9; i++) batten(-4.7 + 19.4 * i / 9, 27.4, 0, -1)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2))
    geometry.setIndex(I)
    const face = new THREE.MeshBasicNodeMaterial()
    face.colorNode = Fn(() => {
      If(positionWorld.z.greaterThan(27.15).and(U.over.greaterThan(.5)), () => { Discard() })
      const p = varying(positionGeometry), n = varying(normalGeometry)
      const E = vertexStage(air.at(positionGeometry, normalGeometry))
      const grain = texture(silver, attribute('uv', 'vec2')).rgb.div(.36)
      return lit({ p, n, E }, vec3(.072, .052, .036).mul(mix(vec3(1), grain, .62)), { taps: 1 })
    })()
    group.add(new THREE.Mesh(geometry, face))
  }
  // ---- steel
  const m3 = base(THREE.DoubleSide); m3.colorNode = Fn(() => { const o = from(), y = U.year, k = o.kind, roof = either(k, 'roof', 'flash', 'ribs'), sunny = years(o, 0), damp = years(o, 2), base_ = roof.select(vec3(.0275, .0295, .0320), o.tint), left = U.kept.oneMinus(), chalk = smoothstep(4, 32, sunny.mul(1.1)).mul(left.mul(.7).add(.3)), st = noise(vec2(o.p.x.mul(9), o.p.z.mul(.7).add(o.p.y.mul(.9)))), big = fbm(o.p.xz.mul(.9).add(o.p.y))
    const c = mix(base_, base_.mul(1.25).add(vec3(.006, .0065, .007)), roof.select(chalk.mul(.8), float(0))).toVar(), li = smoothstep(.66, .78, noise(o.p.xz.mul(23).add(o.p.y.mul(17))).mul(.5).add(big.mul(.6)).add(clamp(y.sub(8).div(150), 0, .15))).mul(smoothstep(8, 22, y)).mul(left).mul(roof.select(float(1), float(0))).mul(smoothstep(.6, .9, o.n.y)); c.assign(mix(c, vec3(.25, .26, .225), li.mul(.34))); c.assign(mix(c, vec3(.075, .10, .035), smoothstep(7, 24, damp.mul(mix(.6, 1.4, st))).mul(left).mul(roof.select(float(.8), float(0)))))
    return lit(o, c, { rough: mix(roof.select(float(.42), float(.38)), float(.8), chalk), f0: float(.06), taps: small ? 1 : 4 }) })()
  // ---- the rooms
  const m4 = base(); m4.colorNode = Fn(() => { const o = from(), k = o.kind, wood = is(k, 'oak'), floor_ = wood.and(o.n.y.greaterThan(.9)).and(o.p.y.lessThan(.02)), bw = float(.19), row = floor(o.p.z.div(bw)), off = hash(vec2(row, 3.1)).mul(2.2), bl = floor(o.p.x.add(off).div(2.2)), br = hash(vec2(row, bl)), gu = floor_.select(vec2(o.p.x.div(1.6).add(br.mul(7)), o.p.z.div(.75).add(br.mul(3))), o.q.div(1.1).add(o.rn)), g = texture(oak, gu).rgb.div(.42), ez = abs(fract(o.p.z.div(bw)).sub(.5)), ex = abs(fract(o.p.x.add(off).div(2.2)).sub(.5)), gap = floor_.select(smoothstep(.4955, .4915, ez).mul(smoothstep(.4995, .4988, ex)).mul(.55).add(.45), float(1))
    const cloth = either(k, 'cloth', 'rug'), weave = noise(o.q.mul(310)).mul(.5).add(noise(o.q.mul(120)).mul(.5)).mul(.42).add(.79), nub = is(k, 'rug').select(sin(o.p.x.mul(520)).mul(.08).add(1), float(1)), c = wood.select(vec3(.40, .265, .150).mul(mix(.86, 1.12, br)).mul(g).mul(gap), o.tint.mul(cloth.select(weave.mul(nub), float(1))))
    return lit(o, c, { rough: wood.select(float(.42), cloth.select(float(.96), either(k, 'stone', 'tile', 'lacquer').select(float(.35), float(.6)))), f0: cloth.select(float(.015), float(.04)), taps: small ? 1 : 4 }) })()
  let at = 0; const mats = { boards: m1, wood: m2, steel: m3, ribs: m3, inside: m4 }, meshes = {}, dark = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); dark.positionNode = U.over.greaterThan(.5).and(pos.z.greaterThan(27.15)).select(vec3(5, -60, 5), pos); dark.colorNode = vec3(0); dark.colorWrite = false
  for (const [k, c] of Object.entries(M.groups)) { const g = new THREE.BufferGeometry(); for (const a in A) g.setAttribute(a, A[a]); g.setIndex(new THREE.BufferAttribute(f.idx.slice(at, at + c * 3), 1)); at += c * 3; const o = new THREE.Mesh(g, mats[k]); o.frustumCulled = false; group.add(o); meshes[k] = [o]; for (const s of k === 'inside' ? [sun.scene] : [sun.scene, sun.wide]) { const q = new THREE.Mesh(g, dark); q.frustumCulled = false; s.add(q); meshes[k].push(q) } }
  // ---- the packing round each window, between the lining and the boards: without it, daylight shows through the join
  { const P = [], I = [], box = (a, b) => { const q = P.length / 3; for (const z of [a[2], b[2]]) for (const y of [a[1], b[1]]) for (const x of [a[0], b[0]]) P.push(x, y, z); for (const [i, j, k, l] of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) I.push(q + i, q + j, q + k, q + i, q + k, q + l) }
    for (const [across, a, b, open] of [['x', 7.582, 7.677, [[.87, 4.47, 0, 2.08], [5.97, 7.06, 0, 2.08], [8.11, 10.94, 0, 2.1]]], ['x', .023, .118, [[1.39, 3.8, 1, 2.2], [5.19, 6.05, 0, 2.15], [8.11, 10.94, 0, 2.1]]], ['z', .023, .118, [[.98, 2.98, 0, 2.2], [3.48, 4.39, 0, 2.2], [4.79, 6.79, 0, 2.2]]], ['z', 11.302, 11.397, [[.32, .72, 0, 2], [2.44, 2.84, 0, 2], [4.81, 5.2, 0, 2], [6.92, 7.32, 0, 2]]]])
      for (const [u, v, y0, y1] of open) for (const [p0, p1, q0, q1] of [[u - .07, u + .004, y0 - .05, y1 + .07], [v - .004, v + .07, y0 - .05, y1 + .07], [u, v, y1 - .004, y1 + .07], [u, v, y0 - .05, y0 + .004]]) across === 'x' ? box([p0, q0, a], [p1, q1, b]) : box([a, q0, p0], [b, q1, p1])
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), c = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; m.colorNode = vec3(.010, .0098, .0095); c.colorNode = vec3(0); c.colorWrite = false; for (const [w, n_] of [[group, m], [sun.scene, c]]) { const o = new THREE.Mesh(g, n_); o.frustumCulled = false; w.add(o) } }
  // ---- glass
  const pane = (p, rail) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeVertexNormals(); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }); m.fog = false; const vp = positionWorld, v = normalize(cameraPosition.sub(vp)), n0 = normalize(varying(attribute('normal', 'vec3'))), n = dot(n0, v).greaterThan(0).select(n0, n0.negate()), c = max(dot(n, v), 0), fr = float(.05).add(float(.95).mul(pow(c.oneMinus(), 5))).mul(rail ? 1.15 : 1.7).min(rail ? .62 : .9), r = reflect(v.negate(), n), dust = noise(vp.xy.add(vp.z).mul(7)).mul(.5).add(.5).mul(smoothstep(0, 9, U.year)).mul(U.kept.oneMinus())
    const indoors = cameraPosition.z.lessThan(7.6).and(cameraPosition.x.greaterThan(.1)).and(cameraPosition.x.lessThan(11.3)).and(cameraPosition.z.greaterThan(.1)), film = dust.mul(rail ? .020 : .012).mul(indoors.select(float(.16), float(1))), back = indoors.select(vec3(.085, .075, .065).mul(mix(1, .2, smoothstep(11, 30, U.year))), seenIn(vp, r)); m.colorNode = Fn(() => { const a = clamp(fr.add(film), 0, 1); return back.mul(fr).add(vec3(.62, .64, .58).mul(film).mul(sun.at(vp, n, { taps: 1 }).mul(.9).add(.5))).div(a) })(); m.opacityNode = clamp(fr.add(film), 0, 1); const o = new THREE.Mesh(g, m); o.renderOrder = rail ? 6 : 5; o.frustumCulled = false; group.add(o); return o }
  const panes = () => { pane(f.gwall, false) }
  return { group, V, panes, meshes, M }
}

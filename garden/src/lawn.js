// The ground: a mown lawn, the beds cut into it, and paving. What has been painted is kept as a map; the ground and every blade of grass look themselves up in it.
import * as THREE from 'three/webgpu'
import { Fn, uniform, attribute, texture, vec2, vec3, vec4, float, instanceIndex, mix, smoothstep, max, min, clamp, pow, abs, sin, cos, dot, normalize, length, floor, fract, varying, vertexStage, positionGeometry, normalGeometry, cameraPosition, reflect, step, If, Discard } from 'three/tsl'
import { load, picture, smooth, wild, noise, fbm, hash, U, SUN, SUNLIGHT, LAWN, haze } from './kit.js'
import { BOX } from './air.js'
// where nothing can be planted: the house, its deck and the steps
export const HARD = [[-.05, -9, 11.47, 7.75], [-1.23, -9, 0, 11.64], [-.05, 7.7, 5.09, 11.64], [5, 7.7, 11.4, 9.18], [-.36, 11.6, 4.26, 12.05], [6.09, 9.1, 10.91, 9.6]], EDGE = { x0: -4.7, x1: 14.7, z0: -3, z1: 27.4 }
export const blocked = (x, z, m = 0) => x < EDGE.x0 + m || x > EDGE.x1 - m || z > EDGE.z1 - m || z < EDGE.z0 || HARD.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m)
const rand = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
// One fixed lattice for all scales. Reuse its corners rather than hashing
// the neighbours for every 5 cm sample on a phone.
function pastureNoise () {
  const grid = new Float32Array(256 * 256)
  for (let k = 0; k < grid.length; k++) grid[k] = rand(k & 255, k >> 8)
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j
    const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b)
    const left = i & 255, right = (i + 1) & 255, top = (j & 255) * 256, bottom = ((j + 1) & 255) * 256
    return (grid[top + left] * (1 - u) + grid[top + right] * u) * (1 - v) +
      (grid[bottom + left] * (1 - u) + grid[bottom + right] * u) * v
  }
}
// A tile of flattened leaves beneath the standing blades. Draw into a single byte
// per texel once, wrapping the strokes at both edges. Mips preserve their average
// brightness when a whole tuft fits in a pixel, including at grazing angles.
function undergrowth () {
  const n = 512, bits = new Uint8Array(n * n).fill(65)
  let seed = 8162
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const at = (x, y) => (x & (n - 1)) + (y & (n - 1)) * n
  for (let i = 0; i < 14500; i++) {
    const x = random() * n, y = random() * n, lay = random() * Math.PI * 2
    for (let j = 0; j < 4; j++) {
      const a = lay + (random() - .5) * 3.8, dx = Math.cos(a), dy = Math.sin(a)
      const reach = 4 + random() * 10, tone = 59 + random() * 121
      for (let t = 0; t < reach; t++) {
        const u = Math.floor(x + dx * t), v = Math.floor(y + dy * t), h = t / reach
        const k = at(u + 1, v - 1)
        bits[k] *= .78
        bits[at(u, v)] = tone * (.78 + .58 * h)
      }
    }
  }
  const tile = new THREE.DataTexture(bits, n, n, THREE.RedFormat)
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  tile.minFilter = THREE.LinearMipmapLinearFilter
  tile.magFilter = THREE.LinearFilter
  tile.generateMipmaps = true
  tile.anisotropy = 4
  tile.needsUpdate = true
  return texture(tile)
}

export async function lawn (sun, air, { small = false } = {}) {
  const [lit, bark, soil] = await Promise.all([load('lawn'), picture('mulch'), picture('soil')]), S = vec3(...SUN.toArray()), L = vec3(...SUNLIGHT.toArray()), group = new THREE.Group()
  // ---- what is painted: how far inside a bed each place is, how far inside the paving, and whether there is a deck over it
  const C = .05, nx = Math.round(BOX.w / C), nz = Math.round(BOX.d / C), map = new Uint8Array(nx * nz * 4), sheet = new THREE.DataTexture(map, nx, nz, THREE.RGBAFormat); sheet.minFilter = sheet.magFilter = THREE.LinearFilter; sheet.colorSpace = THREE.NoColorSpace
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k += 4) { map[k] = 255; map[k + 1] = 255; map[k + 2] = blocked(BOX.x0 + (i + .5) * C, BOX.z0 + (j + .5) * C, -.02) ? 255 : 0; map[k + 3] = 255 } sheet.needsUpdate = true
  // From above, the eye resolves the lay of the cut and changes in the
  // sward long before it can distinguish the blades. Encode dryness, light,
  // signed lean and growth together for the ground and all standing tufts.
  const tint = new Uint8Array(nx * nz * 4), leaves = undergrowth(), field = pastureNoise()
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k += 4) {
    const x = BOX.x0 + (i + .5) * C, z = BOX.z0 + (j + .5) * C
    // Warp the larger patches around neighbouring tufts. Rotate the scales
    // independently to avoid a visible grid in the plan view.
    const tuft = field(x * 5.4 + z * 3.9, z * 5.4 - x * 3.9)
    const patch = field(x * 1.4 - z * .72 + tuft * .22, z * 1.4 + x * .72 + 37)
    const curl = field(x * .71 + z * .3, z * .71 - x * .3 + 54) - .5
    const u = x + .91 * curl + .35 * patch, v = z + .8 * patch + .17 * tuft
    const bank = field(u * .12 - v * .21 + 75, v * .12 + u * .21)
    const broad = field(u * .38 + v * .14, v * .38 - u * .14 + 61)
    const toFence = Math.min(x - EDGE.x0, EDGE.x1 - x, EDGE.z1 - z)
    const fringe = Math.max(0, 1 - Math.abs(toFence) / (.12 + .21 * patch + .08 * tuft)) ** 2
    let distance = 4
    for (const [x0, z0, x1, z1] of HARD) {
      const dx = Math.max(0, x0 - x, x - x1), dz = Math.max(0, z0 - z, z - z1)
      distance = Math.min(distance, dx * dx + dz * dz)
    }
    const skirt = Math.exp(-distance * 22)
    // Overlapping sweeps, followed by a pass around the deck and perimeter.
    // The cutter wanders a few centimetres. In short or worn grass the lay fades.
    const edge = Math.min(toFence, Math.sqrt(distance))
    const drift = field(x * .52 + 7, z * .23)
    const cross = x * .96 + (z - 18) * .26 + .016 * (z - 18) ** 2 + .19 * drift
    const swath = cross / .74 + .24 * field(cross * .41, 31) + .075 * (patch - .5)
    const turn = smooth(.57, 1.23, edge + curl * .23)
    const lane = Math.tanh(1.65 * Math.sin(swath * Math.PI)) * turn +
      .65 * Math.sin((edge + patch * .075) * Math.PI / .61) * (1 - turn)
    // Worn threshold, pockets of seeding rye and longer damp fence edges.
    const feet = Math.exp(-((x - 2.6 + .5 * curl) ** 2 * .95 + (z - 12.05) ** 2 * .87))
    const wear = feet * (.49 + .51 * patch)
    const dry = smooth(.20, .92, .35 * bank + .27 * broad + .21 * patch + .17 * tuft +
      .17 * curl + .37 * wear - .18 * fringe - .11 * (1 - smooth(0, 2, toFence)))
    const light = (1 + .21 * (bank - .5) + .19 * (broad - .5) + .20 * (patch - .5) + .36 * (tuft - .5)) *
      (1 - fringe * .34) * (1 - skirt * .53)
    const lean = lane * (.58 + .54 * drift + .37 * curl) * (1 - dry * .31 - fringe * .65) * (1 - wear)
    tint[k] = dry * 255 + .5
    tint[k + 1] = light * 150 + .5
    tint[k + 2] = 128 + 111 * Math.min(1, Math.max(-1, lean))
    tint[k + 3] = Math.min(255, Math.max(18, 92 + 69 * patch + 52 * tuft + 162 * fringe - dry * 78 - wear * 43))
  }
  const green = new THREE.DataTexture(tint, nx, nz, THREE.RGBAFormat); green.minFilter = THREE.LinearMipmapLinearFilter; green.magFilter = THREE.LinearFilter; green.generateMipmaps = true; green.anisotropy = 8; green.colorSpace = THREE.NoColorSpace; green.needsUpdate = true
  const [gx, gz, gc, gn, gm] = lit.meta.grid, two = src => { const d = new Uint8Array(gn * gm * 4); for (let i = 0; i < gn * gm; i++) { d[i * 4] = src[i * 3]; d[i * 4 + 1] = src[i * 3 + 1]; d[i * 4 + 2] = src[i * 3 + 2]; d[i * 4 + 3] = 255 } const t = new THREE.DataTexture(d, gn, gm, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return texture(t) }, tS = two(lit.s), tB = two(lit.b), at = p => p.xz.sub(vec2(gx, gz)).div(vec2(gn * gc, gm * gc)), sq = c => c.mul(c).mul(lit.meta.top)
  const uvOf = p => p.xz.sub(vec2(BOX.x0, BOX.z0)).div(vec2(BOX.w, BOX.d)), painted = texture(sheet), greens = texture(green), UP = vec3(0, 1, 0)
  // Under a high camera most contrast comes from the sun. Looking along
  // the grass, the flattened blades catch light differently on opposing passes.
  const turfColour = (g, eye) => {
    const dry = g.r, lay = g.b.sub(128 / 255).mul(255 / 111)
    const light = g.g.mul(255 / 150).mul(lay.mul(eye.z.mul(.046).add(.106)).add(1))
    return mix(vec3(.048, .085, .039), vec3(.094, .112, .041), dry)
      .add(vec3(.042, .024, .012).mul(smoothstep(.72, 1, dry))).mul(light)
  }
  // light on the flat: what the sky and the walls give it, less what the planting keeps off
  const level = (p, vary) => { const inn = smoothstep(.5, .48, max(abs(at(p).x.sub(.5)), abs(at(p).y.sub(.5)))), s = mix(vec3(.46, .54, .78), sq(tS.sample(at(p)).level(0).rgb), inn), b = mix(vec3(.03, .03, .02), sq(tB.sample(at(p)).level(0).rgb), inn), k = air.shade(p); return { quick: s.add(b).mul(k), back: b.mul(k) } }
  const hole = uniform(new THREE.Vector4(0, -400, 0, 0)), m = new THREE.MeshBasicNodeMaterial(); m.fog = false; const vp = varying(positionGeometry)
  m.colorNode = Fn(() => {
    If(abs(vp.x.sub(hole.x)).lessThan(hole.z).and(abs(vp.z.sub(hole.y)).lessThan(hole.w)), () => { Discard() })
    const p = vp, q = p.xz, u = uvOf(p), inside = step(max(abs(u.x.sub(.5)), abs(u.y.sub(.5))), .4995), d = painted.sample(u).level(0), bed = d.r.sub(.5).mul(.8), g = greens.sample(u), n = UP.toVar(), l = level(p)
    const mu = wild(bark, q.div(1.15)).rgb, so = wild(soil, q.div(1.5)).rgb
    // Cross the weave at two unrelated scales to break up repeat. Use the
    // same bed under the sparse distant blades and the dense near ones.
    const down = leaves.sample(q.mul(.69)).r, across = leaves.sample(vec2(q.x.add(q.y), q.y.sub(q.x)).mul(.347)).r
    // Ragged thatch still reads at the normal elevated camera distance.
    const fleck = leaves.sample(vec2(q.x.mul(.164).add(q.y.mul(.037)), q.y.mul(.228))).r
    const speck = noise(q.mul(28).add(q.yx.mul(5.7))).sub(.5)
    const grain = down.mul(.73).add(across.mul(.52)).add(fleck.mul(1.26)).add(speck.mul(.48))
    const dye = turfColour(g, normalize(cameraPosition.sub(p)))
    const thatch = mix(dye.mul(grain), so.mul(vec3(.32, .36, .31)), .09)
    const off = mix(vec3(.050, .088, .027), vec3(.123, .165, .048), smoothstep(.28, .70, fbm(q.mul(.13)))).mul(fbm(q.mul(1.1)).mul(.8).add(.60)).mul(grain)
    // Blend to the unmown grass behind the open cutaway. The planting
    // mask remains hard-edged and paint never crosses the boundary.
    const margin = noise(q.mul(1.7)).mul(.83)
    const apron = smoothstep(26.9, 28.94, p.z.add(margin)).mul(U.over)
    const verge = vec3(.067, .101, .033).mul(grain)
    const yard = mix(off, thatch, inside)
    const c = mix(yard, mix(verge, off, smoothstep(29, 36, p.z)), apron).toVar()
    // a clean spaded edge, and bark inside it
    const e = bed.add(noise(q.mul(14)).sub(.5).mul(.022)), inbed = smoothstep(.006, -.010, e).mul(inside), mulch = mu.mul(vec3(.47, .52, .60)).mul(mix(.75, 1.15, noise(q.mul(2.2)))); c.assign(mix(c, mulch, inbed)); const cut = smoothstep(-.085, -.012, e).mul(inbed); c.mulAssign(cut.mul(.62).oneMinus())
    const V = sun.open(p, n, { lift: .03, taps: 4 }), amb = mix(l.quick, U.sky.mul(max(U.way.y, 0)).mul(V).add(l.back), U.still), nl = S.y, sh = sun.at(p, n, { lift: .03 })
    return haze(c.mul(amb.add(L.mul(nl).mul(sh))), p) })()
  const X = [-420, -260, -170, -120, -90, -66, -48, -34, -24, -14, -8, 0, 10, 18, 24, 34, 44, 58, 76, 100, 130, 180, 270, 430], g = new THREE.BufferGeometry(), V_ = [], I_ = []; for (const z of X) for (const x of X) { const d = Math.max(0, Math.hypot(x - 5, z - 9) - 34); V_.push(x, LAWN - Math.min(34, d * .13 + d * d * .0009), z) } for (let j = 0; j < X.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const a = j * X.length + i; I_.push(a, a + X.length, a + X.length + 1, a, a + X.length + 1, a + 1) } g.setAttribute('position', new THREE.Float32BufferAttribute(V_, 3)); g.setIndex(I_); const o = new THREE.Mesh(g, m); o.frustumCulled = false; group.add(o)
  // ---- the grass itself: tufts of cut blades, curved and splayed from a common base
  const step_ = small ? .052 : .036, areas = [[EDGE.x0 + .03, 9.1, EDGE.x1 - .03, EDGE.z1 - .02], [EDGE.x0 + .03, -2.6, -1.22, 9.1], [11.42, -2.6, EDGE.x1 - .03, 9.1]], cells = []
  const B = 5, P = [], I = [], bl = []; for (let b = 0; b < B; b++) { const r = k => rand(b * 7.3 + k, 3.7 + k * 1.9), a = r(1) * 6.283, le = .18 + .62 * r(2), h = .031 + .019 * r(3), ox = (r(4) - .5) * .040, oz = (r(5) - .5) * .040, tw = r(6) * 6.283, q = P.length / 3; for (const [t, w] of [[0, 1], [.55, .82], [1, 0]]) for (const s of w ? [-1, 1] : [0]) { const y = h * t * Math.cos(le * .8), x = h * t * t * Math.sin(le); P.push(ox + Math.cos(a) * x, y, oz + Math.sin(a) * x); bl.push(Math.cos(tw) * s * w, Math.sin(tw) * s * w, t, r(7)) } I.push(q, q + 1, q + 3, q, q + 3, q + 2, q + 2, q + 3, q + 4) }
  const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('blade', new THREE.Float32BufferAttribute(bl, 4)); G.setIndex(I)
  const TILE = 1.6; for (const [x0, z0, x1, z1] of areas) for (let z = z0; z < z1; z += TILE) for (let x = x0; x < x1; x += TILE) { const a = [], xe = Math.min(x1, x + TILE), ze = Math.min(z1, z + TILE); for (let j = z; j < ze; j += step_) for (let i = x; i < xe; i += step_) { const u = i + (rand(i * 91, j * 57) - .5) * step_, v = j + (rand(i * 33, j * 71) - .5) * step_; if (!blocked(u, v, -.015) && u > EDGE.x0 + .02 && u < EDGE.x1 - .02) a.push([u, v]) } for (let k = a.length - 1; k > 0; k--) { const s = Math.floor(rand(k, x + z * 3) * (k + 1)); [a[k], a[s]] = [a[s], a[k]] } if (a.length) cells.push({ x: (x + xe) / 2, z: (z + ze) / 2, at: new Float32Array(a.flat()) }) }
  const total = cells.reduce((n, c) => n + c.at.length / 2, 0), spots = new THREE.InstancedBufferAttribute(new Float32Array(total * 2), 2); spots.setUsage(THREE.DynamicDrawUsage); G.setAttribute('spot', spots); G.instanceCount = total
  const px = uniform(.001), gm_ = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); gm_.fog = false
  {
    const s = attribute('spot', 'vec2'), b = attribute('blade', 'vec4'), root = vec3(s.x, LAWN, s.y)
    const u = uvOf(root), d = painted.sample(u).level(0), turf = greens.sample(u).level(0)
    const clear = min(d.r, d.g).sub(.5).mul(.8), tall = smoothstep(0, .055, clear).mul(d.b.lessThan(.5).select(float(1), float(0)))
    const r = hash(s.mul(17.3)), r2 = hash(s.mul(31.7).add(4)), a = r.mul(6.2832), ca = cos(a), sa = sin(a)
    const v = positionGeometry, x = v.x.mul(ca).sub(v.z.mul(sa)), z = v.x.mul(sa).add(v.z.mul(ca))
    const scale = r2.mul(.47).add(.41).add(turf.a.mul(.83)), cut = tall.mul(scale)
    const wide = clamp(length(cameraPosition.sub(root)).mul(px).mul(.13), .0019, .0034)
    // Neighbouring leaves share a low gust. Individual tips flutter out of
    // phase. Roots stay fixed, and both waves stop with the garden's wind.
    const wave = sin(U.time.mul(1.65).sub(s.x.mul(1.3)).add(s.y.mul(.84)))
    const ripple = sin(U.time.mul(3.7).sub(s.x.mul(4.9)).sub(s.y.mul(2.9)).add(r2.mul(1.8)))
    const breeze = wave.mul(.0052).add(ripple.mul(.002)).mul(U.wind)
    const lay = turf.b.sub(128 / 255).mul(255 / 111)
    const tip = b.z.mul(b.z).mul(cut)
    const p = root.add(vec3(
      x.add(b.x.mul(ca).sub(b.y.mul(sa)).mul(wide)).add(tip.mul(breeze.add(.005))),
      v.y.mul(cut),
      z.add(b.x.mul(sa).add(b.y.mul(ca)).mul(wide)).add(tip.mul(breeze.mul(.43).add(turf.a.sub(.45).mul(.020)).add(lay.mul(.010))))
    ))
    gm_.positionNode = mix(root.sub(vec3(0, .3, 0)), p, step(.02, tall))
    const face = normalize(vec3(sa.mul(b.w.sub(.5)).mul(1.16).add(breeze.mul(b.z).mul(19)), 1, ca.mul(b.w.sub(.5)).mul(1.16).add(lay.mul(.10))))
    const l = level(root), quick = vertexStage(l.quick), back = vertexStage(l.back)
    const g_ = vertexStage(turf), vq = varying(p), vn = varying(face), t = varying(b.z), one = varying(hash(s.mul(53.1).add(b.w.mul(9))))
    gm_.colorNode = Fn(() => {
      const n = normalize(vn), v_ = normalize(cameraPosition.sub(vq))
      const straw = smoothstep(.91, 1, one).mul(t).mul(g_.a.oneMinus())
      const c = turfColour(g_, v_).mul(mix(.61, 1.44, one)).mul(mix(vec3(1), vec3(2.20, 1.30, .92), straw))
      const dep = mix(.32, 1.39, t), V = sun.open(vq, UP, { lift: .02 })
      const amb = mix(quick, U.sky.mul(max(dot(n, U.way), 0)).mul(V).add(back), U.still)
      const sh = sun.at(vq, UP, { lift: .02, taps: small ? 1 : 4 }), nl = max(dot(n, S), 0)
      const thr = pow(max(dot(v_.negate(), S), 0), 3).mul(.9).add(.16), h = normalize(v_.add(S)), sheen = pow(max(dot(n, h), 0), 22).mul(.032)
      return haze(c.mul(amb).mul(dep).add(c.mul(nl.add(vec3(1.10, 1.08, .52).mul(thr).mul(.42))).add(sheen).mul(L).mul(sh).mul(dep)), vq)
    })()
  }
  const grass = new THREE.Mesh(G, gm_); grass.frustumCulled = false; group.add(grass)
  // A single finish throughout. A switch only changes the material uniform.
  const finishes = ['sandstone', 'limestone', 'charcoal'], finish = uniform(0)
  const setPaving = key => {
    finish.value = Math.max(0, finishes.indexOf(key))
    return finishes[finish.value]
  }
  // The previous 700 slots could hide slabs included in the estimate.
  // Budget one instance per 600 mm square, even before excluding the house.
  const PN = Math.ceil((EDGE.x1 - EDGE.x0) / .6) * Math.ceil((EDGE.z1 - EDGE.z0) / .6)
  const stones = new THREE.InstancedBufferAttribute(new Float32Array(PN * 4), 4); stones.setUsage(THREE.DynamicDrawUsage); const pg = new THREE.InstancedBufferGeometry(), slab = (() => { const h = .297, b = .004, y = .030, P = [], N = [], I = [], face = (v, n) => { const q = P.length / 3; for (const p of v) { P.push(...p); N.push(...n) } I.push(q, q + 1, q + 2, q, q + 2, q + 3) }; face([[-h + b, y, h - b], [h - b, y, h - b], [h - b, y, -h + b], [-h + b, y, -h + b]], [0, 1, 0]); for (const [c, s] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const R = (x, z) => [x * c - z * s, x * s + z * c], t = (x, y_, z) => { const [a, b_] = R(x, z); return [a, y_, b_] }, n = R(1, 0), k = Math.SQRT1_2; face([t(h - b, y, h - b), t(h, y - b, h), t(h, y - b, -h), t(h - b, y, -h + b)], [n[0] * k, k, n[1] * k]); face([t(h, y - b, h), t(h, -.05, h), t(h, -.05, -h), t(h, y - b, -h)], [n[0], 0, n[1]]) } return { P, N, I } })(); pg.setAttribute('position', new THREE.Float32BufferAttribute(slab.P, 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(slab.N, 3)); pg.setIndex(slab.I); pg.setAttribute('stone', stones); pg.instanceCount = 0
  const pmesh = shadow => { const s = attribute('stone', 'vec4'), k = clamp(U.clock.sub(s.z).div(.34), 0, 1), up = k.oneMinus().mul(k.oneMinus()).mul(.55), gone = s.w.greaterThan(.5).select(smoothstep(0, .3, U.clock.sub(s.w)), float(0)), r1 = hash(s.xy.mul(3.1)), r2 = hash(s.xy.mul(5.7).add(3)), on = step(.001, k).mul(gone.oneMinus()), p = mix(vec3(s.x, -30, s.y), positionGeometry.add(vec3(s.x, up.add(r1.mul(.0025)).add(LAWN + .001), s.y)), on), m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; m.positionNode = p; if (shadow) { m.colorNode = vec3(0); m.colorWrite = false; return m }
    const vq = varying(p), vn = varying(normalGeometry), a = varying(r1), b = varying(r2), l = level(p), quick = vertexStage(l.quick), back = vertexStage(l.back)
    m.colorNode = Fn(() => {
      // Stable cut and orientation per slab. Share the same seven noise
      // samples across the finishes. Charcoal has a finer grain.
      const n = normalize(vn), t = b.greaterThan(.5).select(vq.xz, vq.zx.mul(vec2(1, -1))).add(vec2(a.mul(31), b.mul(17)))
      const dark = finish.greaterThan(1.5)
      const warp = noise(t.mul(1.7)).mul(1.4).toVar()
      const band = fbm(vec2(t.x.mul(dark.select(2.7, 1.3)), t.y.mul(5.5).add(warp))).toVar()
      const fine = noise(t.mul(420)), grain = noise(t.mul(150)).toVar(), grit = fine.mul(.5).add(grain.mul(.5)).toVar()
      const c = vec3(0).toVar(), sheen = float(0).toVar()
      If(finish.lessThan(.5), () => {
        c.assign(mix(vec3(.405, .325, .235), vec3(.520, .440, .335), band).mul(mix(.88, 1.10, a)).mul(grit.mul(.16).add(.92)).mul(mix(vec3(1), vec3(1.02, .93, .82), smoothstep(.62, .80, band).mul(.7))))
      }).Else(() => {
        // Keep pores and mineral flecks quiet when a pixel spans several
        // grains, without flattening the broader variation in each slab.
        const eye = cameraPosition.sub(vq), detail = smoothstep(2, 9, length(eye)).oneMinus()
        If(dark, () => {
          const matrix = mix(vec3(.061, .065, .070), vec3(.115, .120, .124), band).mul(mix(.91, 1.08, a))
          const fleck = smoothstep(.74, .91, grit).mul(.038), pit = smoothstep(.72, .89, grain.oneMinus()).mul(.023)
          c.assign(matrix.add(fleck.sub(pit).mul(detail)))
          const half = normalize(normalize(eye).add(S))
          sheen.assign(pow(max(dot(n, half), 0), 18).mul(.019).mul(mix(.9, 1.1, b)))
        }).Else(() => {
          const base = mix(vec3(.53, .476, .392), vec3(.76, .71, .618), band).mul(mix(.94, 1.04, a))
          const seam = smoothstep(.017, .065, abs(band.sub(.38))).oneMinus().mul(smoothstep(.32, .68, warp))
          const grainTone = grit.sub(.5).mul(.16).sub(smoothstep(.76, .94, grain).mul(.092))
          c.assign(base.sub(vec3(.050, .065, .081).mul(seam)).add(grainTone.mul(detail)))
        })
      })
      const nl = max(dot(n, S), 0), amb = mix(quick.mul(mix(.55, 1, n.y)), U.sky.mul(max(dot(n, U.way), 0)).mul(sun.open(vq, n, { lift: .012, taps: 4 })).add(back), U.still)
      const light = L.mul(nl).mul(sun.at(vq, n, { lift: .014 }))
      return haze(c.mul(amb.add(light)).add(light.mul(sheen)), vq)
    })()
    return m
  }
  const pave = new THREE.Mesh(pg, pmesh(false)), paveCast = new THREE.Mesh(pg, pmesh(true)); for (const [o, w] of [[pave, group], [paveCast, sun.scene]]) { o.frustumCulled = false; o.visible = false; w.add(o) }
  const lay = list => { let n = 0; for (const p of list) if (n < PN) stones.array.set([p.x, p.z, p.born, p.gone || 0], n++ * 4); stones.needsUpdate = true; pg.instanceCount = n; pave.visible = paveCast.visible = n > 0 }
  // which tufts to draw, by how near each square of lawn is
  const v = new THREE.Vector3(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.35)
  const watch = (cam, most = 1) => {
    fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem)
    let n = 0
    for (const c of cells) {
      ball.center.set(c.x, LAWN, c.z)
      if (!fr.intersectsSphere(ball)) continue
      const d = v.set(c.x, LAWN, c.z).distanceTo(cam.position)
      // Fade the number of actual blades smoothly. Keep a stable prefix of
      // each shuffled cell so turning the camera doesn't reseed the lawn.
      const k = most / (1 + Math.max(0, (d - 5) / 9) ** 2), m = Math.floor(c.at.length / 2 * k)
      spots.array.set(c.at.subarray(0, m * 2), n * 2)
      n += m
    }
    G.instanceCount = n
    spots.clearUpdateRanges()
    spots.addUpdateRange(0, n * 2)
    spots.needsUpdate = true
    return n
  }
  return { group, map, nx, nz, C, sheet, level, watch, px, grass, painted, uvOf, lay, setPaving, hole, tsl: { attribute } }
}

// The Lindis Pass: real heights and photographs from LINZ, lit once and wrapped round the place where the drop lands.
import * as THREE from 'three/webgpu'
import { Fn, uniform, texture, attribute, uv, vec2, vec3, vec4, float, positionWorld, positionLocal, cameraPosition, mix, smoothstep, exp, normalize, dot, max, min, clamp, pow, sin, cos, atan, asin, acos, length, abs, fract, floor, sqrt, If, select } from 'three/tsl'
import { pack, picture, halfTex, SUN, LAMP, U, noise, fbm } from './shared.js'
import BOW from './bow.json'
const DEG = Math.PI / 180, PANEL = 1.05
export async function hill ({ small = false } = {}) {
  const s = small ? '-s' : ''
  const [land, axes, slope, dome, map, disc, lit, sky] = await Promise.all([pack('land', Uint8Array), pack('axes', Float32Array), pack('slope', Uint8Array), pack('dome', Uint16Array), picture('hill' + s), picture('disc' + s), picture('sunlit', { srgb: false }), picture('sky' + s, { srgb: false, aniso: 2 })])
  map.wrapS = lit.wrapS = THREE.RepeatWrapping
  // ---- the ground
  const W = 1024, H = 768, w1 = W + 1, h1 = H + 1, turn = axes.subarray(0, w1), out = axes.subarray(w1, w1 + h1), lo = axes.subarray(w1 + h1, w1 + 2 * h1), hi = axes.subarray(w1 + 2 * h1), n = w1 * h1
  const step = small ? 2 : 1, cw = W / step + 1, ch = H / step + 1, P = new Float32Array(cw * ch * 3), T = new Float32Array(cw * ch * 2), row = new Float32Array(w1), tall = new Float32Array(w1 * h1)
  for (let j = 0; j < h1; j++) { let v = 0; const k = (hi[j] - lo[j]) / 65535; for (let i = 0; i < w1; i++) { const q = j * w1 + i; v = (v + (land[q] | land[q + n] << 8)) & 65535; tall[q] = lo[j] + v * k } }
  let p = 0, t = 0; for (let j = 0; j < h1; j += step) { const r = out[j]; for (let i = 0; i < w1; i += step) { const a = turn[i] * DEG; P[p++] = Math.sin(a) * r; P[p++] = tall[j * w1 + i]; P[p++] = -Math.cos(a) * r; T[t++] = i / W; T[t++] = j / H } }
  const I = []; for (let j = 0; j < ch - 1; j++) for (let i = 0; i < cw - 1; i++) { if (Math.abs(turn[i * step]) > 118 && j > 40 / step) continue; const a = j * cw + i, b = a + 1, c = a + cw, d = c + 1; I.push(a, b, c, b, d, c) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2e5)
  const view = { wet: uniform(1), bow: uniform(1), clouds: uniform(.75) }
  const domeT = halfTex(dome, 256, 128, { wrapS: THREE.RepeatWrapping }), bowT = halfTex(new Uint16Array(BOW.flatMap(c => [...c.map(v => THREE.DataUtils.toHalfFloat(Math.max(0, v))), 15360])), BOW.length, 1)
  // ---- what the air does. dir is the way we look, from the eye
  const panelAt = Fn(([dir, blur]) => { const d = atan(dir.x, dir.z.negate()).div(DEG), e = asin(clamp(dir.y, -1, 1)).div(DEG); const c = texture(sky, vec2(d.add(100).div(200), float(60).sub(e).div(64))).level(blur); return c.rgb.mul(c.rgb).mul(PANEL) })
  const skyAt = Fn(([dir]) => {
    const d = atan(dir.x, dir.z.negate()).div(DEG), e = asin(clamp(dir.y, -1, 1)).div(DEG), front = smoothstep(98, 88, abs(d)).mul(smoothstep(59, 50, e)).mul(smoothstep(-4, -3, e))
    const far = texture(domeT, vec2(fract(d.add(308).div(360)), float(90).sub(e).div(180))).level(0).rgb
    return mix(far, panelAt(dir, 0), front)
  })
  const rain = Fn(([dir, reach]) => {
    // showers stand between two and nine kilometres off, to the left; what we see is how much of them lies in front of whatever we are looking at
    const d = atan(dir.x, dir.z.negate()).div(DEG).toVar(), e = asin(clamp(dir.y, -1, 1)).div(DEG).toVar(), lean = d.add(e.mul(.16))
    const place = smoothstep(-78, -52, lean).mul(smoothstep(-6, -30, lean)).mul(.95).add(smoothstep(24, 31, lean).mul(smoothstep(47, 38, lean)).mul(.42))
    const shafts = fbm(vec2(lean.mul(.33), e.mul(.012).add(U.time.mul(.004)))).mul(1.5).add(fbm(vec2(lean.mul(1.7), e.mul(.03).add(U.time.mul(.02)))).mul(.6)).sub(.35)
    const through = clamp(reach.sub(2200).div(6800), 0, 1), high = smoothstep(15, 5, e)
    return max(place.mul(clamp(shafts, .12, 1.4)).mul(through).mul(high), 0).mul(view.wet)
  })
  const bow = Fn(([dir, reach]) => {
    const a = acos(clamp(dot(dir, vec3(U.sun).negate()), -1, 1)).div(DEG), c = texture(bowT, vec2(a.sub(30).div(30), .5)).level(0).rgb
    const d = atan(dir.x, dir.z.negate()).div(DEG), e = asin(clamp(dir.y, -1, 1)).div(DEG), k = smoothstep(29.5, 34, a).mul(smoothstep(60, 57, a))
    // the drops that make it can be close by, so it stands in front of the nearer hills too, fainter
    return c.mul(k).mul(clamp(reach.sub(350).div(2600), 0, 1).mul(.72).add(clamp(reach.sub(200).div(500), 0, 1).mul(.28))).mul(smoothstep(17, 9, e)).mul(smoothstep(-24, -12, e)).mul(view.bow)
  })
  const BETA = vec3(1.05e-5, 1.75e-5, 3.6e-5)
  const air = Fn(([col, pos]) => {
    const to = pos.sub(cameraPosition), far = length(to), dir = to.div(far), T = exp(BETA.mul(far).negate())
    const haze = panelAt(normalize(vec3(dir.x, max(dir.y, .035), dir.z)), 5).mul(vec3(.86, .93, 1.0))
    const c = mix(haze, col, T).toVar(), w = rain(dir, far)
    c.assign(mix(c, haze.mul(.86).add(.05), float(1).sub(exp(w.mul(-1.15))))); c.addAssign(bow(dir, far).mul(.135)); return c
  })
  // cloud shadows going over, slow and wide; the near slope stays in the sun
  const shade = Fn(([pos]) => { const q = pos.xz.div(2300).add(vec2(U.time.mul(.0055), U.time.mul(-.0022))), n = fbm(q); return smoothstep(.5, .63, n).mul(smoothstep(500, 1900, length(pos.xz))).mul(view.clouds) })
  const groundMat = new THREE.MeshBasicNodeMaterial(); groundMat.side = THREE.DoubleSide
  groundMat.colorNode = Fn(() => {
    const u = uv(), c = texture(map, u).rgb.div(LAMP), s = texture(lit, u).r, k = shade(positionWorld)
    return vec4(air(c.mul(float(1).sub(s.mul(k).mul(.93))).mul(mix(vec3(1), vec3(.93, .97, 1.08), k)), positionWorld), 1)
  })()
  const ground = new THREE.Mesh(g, groundMat); ground.frustumCulled = false
  // the same land with every third point, for the wide view inside the drops
  const I2 = [], z3 = small ? 3 : 4; for (let j = 0; j < ch - 1; j += z3) for (let i = 0; i < cw - 1; i += z3) { const e = Math.min(cw - 1, i + z3), f = Math.min(ch - 1, j + z3); if (Math.abs(turn[i * step]) > 118 && j > 40 / step) continue; const a = j * cw + i, b = j * cw + e, c = f * cw + i, d = f * cw + e; I2.push(a, b, c, b, d, c) }
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', g.attributes.position); g2.setAttribute('uv', g.attributes.uv); g2.setIndex(new THREE.BufferAttribute(new Uint32Array(I2), 1)); g2.boundingSphere = g.boundingSphere
  const rough = new THREE.Mesh(g2, groundMat); rough.frustumCulled = false; rough.visible = false
  // ---- the slope we come down to: 140 m either way, from the same photographs, finer
  const HALF = 140, N = 281, fine = new Float32Array(N * N)
  for (let j = 0; j < N; j++) { let v = 0; for (let i = 0; i < N; i++) { const q = j * N + i; v = (v + (slope[q] | slope[q + N * N] << 8)) & 65535; fine[q] = v / 65535 * 160 - 80 } }
  const cub = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  const height = (x, z) => { // metres above the landing place; smooth through the survey's one-metre points
    const u = Math.min(N - 3, Math.max(1, x + HALF)), v = Math.min(N - 3, Math.max(1, z + HALF)), i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, r = k => cub(fine[k - 1], fine[k], fine[k + 1], fine[k + 2], p), k = j * N + i
    return cub(r(k - N), r(k), r(k + N), r(k + 2 * N), q) }
  const M = small ? 140 : 280, dp = new Float32Array((M + 1) ** 2 * 3), dt = new Float32Array((M + 1) ** 2 * 2), di = []
  { let p = 0, t = 0; for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const c = v => { const s = v * 2 - 1; return s * (.35 + .65 * s * s) * HALF }, x = c(i / M), z = c(j / M); dp[p++] = x; dp[p++] = height(x, z); dp[p++] = z; dt[t++] = x / HALF / 2 + .5; dt[t++] = z / HALF / 2 + .5 }
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i, b = a + 1, c = a + M + 1, d = c + 1; di.push(a, c, b, b, c, d) } }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('uv', new THREE.BufferAttribute(dt, 2)); dg.setIndex(new THREE.BufferAttribute(new Uint32Array(di), 1))
  const slopeMat = new THREE.MeshBasicNodeMaterial(); slopeMat.side = THREE.DoubleSide
  const lay = f => { slopeMat.colorNode = Fn(() => { const r = length(positionLocal.xz); r.greaterThan(120.6).discard(); return vec4(air(f ? f(positionWorld, uv()) : texture(disc, uv()).rgb.div(LAMP), positionWorld), 1) })(); slopeMat.needsUpdate = true }; lay()
  const near = new THREE.Mesh(dg, slopeMat); near.frustumCulled = false
  const skyMat = new THREE.MeshBasicNodeMaterial(); skyMat.side = THREE.BackSide; skyMat.depthWrite = false
  skyMat.colorNode = Fn(() => { const dir = normalize(positionWorld.sub(cameraPosition)), c = skyAt(dir).toVar(), w = rain(dir, float(1e5)), haze = panelAt(normalize(vec3(dir.x, .05, dir.z)), 5); c.assign(mix(c, haze.mul(.86).add(.05), float(1).sub(exp(w.mul(-1.15))))); c.addAssign(bow(dir, float(1e5)).mul(.135)); return vec4(c, 1) })()
  const heaven = new THREE.Mesh(new THREE.SphereGeometry(1.5e5, 48, 32), skyMat); heaven.frustumCulled = false; heaven.renderOrder = -10
  const group = new THREE.Group(); group.add(heaven, ground, rough, near)
  return { group, ground, near, heaven, view, map, disc, lit, skyAt, panelAt, air, height, HALF, bow, setNear: lay, tex: { sky, domeT }, coarse (on) { rough.visible = on; ground.visible = !on }, tick (eye) { heaven.position.copy(eye) } }
}

// The ground, as the LiDAR found it: bare clay and bark the week the builders leave, grass by the first summer, and a floor of leaves once the trees have closed over.
import * as THREE from 'three/webgpu'
import { Fn, uniform, texture, uv, vec2, vec3, vec4, float, mix, smoothstep, max, min, clamp, pow, abs, dot, normalize, length, exp, varying, vertexStage, positionGeometry, positionWorld, normalWorld, attribute, cameraPosition, screenUV } from 'three/tsl'
import { load, picture, table, wild, noise, fbm, U, SUN, SUNLIGHT, haze } from './kit.js'
export async function ground (sun, air, { small = false } = {}) {
  const [f, mulch, litter, soil, sprout, near, far, lit] = await Promise.all([load('land'), picture('mulch'), picture('litter'), picture('soil'), picture('sprout'), picture('near', { repeat: false }), picture('far', { repeat: false }), load('floor').catch(() => null)]), M = f.meta, group = new THREE.Group()
  const H = (A, [x0, z0, c, n]) => (x, z) => { const u = Math.min(n - 1.001, Math.max(0, (x - x0) / c)), v = Math.min(n - 1.001, Math.max(0, (z - z0) / c)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = k => A[k] / 400 - 80, w = t => [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (t * t * t - t * t) / 2], wx = w(a), wz = w(b); let s = 0; for (let m = 0; m < 4; m++) for (let k = 0; k < 4; k++) s += wx[k] * wz[m] * q(Math.min(n - 1, Math.max(0, j + m - 1)) * n + Math.min(n - 1, Math.max(0, i + k - 1))); return s }
  const hn = H(f.near, M.near), hf = H(f.far, M.far), high = (x, z) => { const e = Math.max(Math.abs(x - 5.7) - 88, Math.abs(z - 3.85) - 88); if (e >= 10) return hf(x, z); const a = hn(x, z); if (e <= 0) return a; const k = e / 10; return a + (hf(x, z) - a) * k }
  // lines close together by the house and further apart the further off
  const line = (c, half, step, out, n) => { const L = []; for (let x = -half; x <= half + 1e-6; x += step) L.push(c + x); let a = half, s = step; const R = []; for (let i = 0; i < n; i++) { s *= 1.11; a += s; if (a > out) break; R.push(a) } return [...R.map(v => c - v).reverse(), ...L, ...R.map(v => c + v)] }
  const X = line(3, 18, small ? .36 : .24, 470, 90), Z = line(9, 18, small ? .36 : .24, 470, 90), w = X.length, h = Z.length, P = new Float32Array(w * h * 3), N = new Float32Array(w * h * 3), I = new Uint32Array((w - 1) * (h - 1) * 6)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = X[i], z = Z[j], y = high(x, z), o = (j * w + i) * 3, e = Math.max(.25, Math.hypot(x - 3, z - 9) * .02), gx = (high(x + e, z) - high(x - e, z)) / (2 * e), gz = (high(x, z + e) - high(x, z - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gz); P[o] = x; P[o + 1] = y; P[o + 2] = z; N[o] = -gx * l; N[o + 1] = l; N[o + 2] = -gz * l }
  for (let j = 0, k = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; I.set([a, c, d, a, d, b], k); k += 6 }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000)
  const S = vec3(...SUN.toArray()), L = vec3(...SUNLIGHT.toArray()), k = uniform(0)
  let floor_ = null; if (lit) { const [x0, z0, c, nx, nz] = lit.meta.grid, n = nx * nz, tex = lit.meta.ages.map((_, a) => { const d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) d[i * 4 + q] = lit.e[(a * n + i) * 3 + q]; d[i * 4 + 3] = lit.open[i] } const t = new THREE.DataTexture(d, nx, nz, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }), a = texture(tex[0]), b = texture(tex[1]); floor_ = { a, b, tex, ages: lit.meta.ages, uv: p => p.xz.sub(vec2(x0, z0)).div(vec2(nx * c, nz * c)), top: lit.meta.top } }
  const m = new THREE.MeshBasicNodeMaterial(); m.fog = false
  const vp = varying(positionGeometry), vn = varying(attribute('normal', 'vec3')), around = vertexStage(air.at(positionGeometry.add(attribute('normal', 'vec3').mul(.35)), attribute('normal', 'vec3')))
  m.colorNode = Fn(() => {
    const p = vp, n = normalize(vn).toVar(), d = length(p.xz.sub(vec2(3, 9))), y = U.year, q = p.xz, big = fbm(q.mul(.22)), mid = noise(q.mul(1.3)), fine = noise(q.mul(5.1))
    let E = around, open = smoothstep(17.5, 14.5, max(abs(q.x.sub(1)), abs(q.y.sub(9))))
    if (floor_) { const u = floor_.uv(p), a = floor_.a.sample(u), b = floor_.b.sample(u), inn = smoothstep(.5, .47, max(abs(u.x.sub(.5)), abs(u.y.sub(.5)))), e = mix(a.rgb.mul(a.rgb), b.rgb.mul(b.rgb), k).mul(floor_.top); E = mix(around, e, inn); open = a.a.mul(inn) }
    // what lies on it, by how long it has been left
    const mu = wild(mulch, q.div(1.7)).rgb, so = wild(soil, q.div(1.9)).rgb, li = wild(litter, q.div(1.35)).rgb, sp = wild(sprout, q.div(1.6)).rgb, dim = clamp(dot(E, vec3(.33)).div(.85), 0, 1)
    const first = mix(mu.mul(vec3(.46, .66, .92)), so.mul(vec3(.74, .84, .98)), smoothstep(.60, .74, big.add(mid.mul(.12)))), grass = mix(sp.mul(vec3(.72, 1.02, .70)), vec3(.062, .092, .030).mul(fine.mul(.9).add(.55)), .55), old = li.mul(vec3(1.0, .92, .78)).mul(mix(.75, 1.15, mid))
    const up = smoothstep(.12, 1.7, y.add(big.sub(.5).mul(1.6))), shut = smoothstep(4, 15, y.add(big.sub(.5).mul(9)).add(dim.oneMinus().mul(5))), c = mix(mix(first, grass, up.mul(smoothstep(.12, .45, dim))), old, max(shut, open.oneMinus())).toVar()
    // moss, where it is shaded and has had years to spread
    const moss = smoothstep(.52, .70, fbm(q.mul(1.1).add(31)).add(shut.mul(.16)).sub(dim.mul(.18))).mul(smoothstep(6, 20, y)).mul(open); c.assign(mix(c, vec3(.056, .078, .022).mul(fine.mul(.8).add(.55)).mul(mix(.7, 1.3, noise(q.mul(23)))).add(c.mul(.22)), moss.mul(.66)))
    // further off, the ground is what the aerial photograph shows
    const a = texture(near, q.sub(vec2(M.near[0], M.near[1])).div(200)).rgb, b = texture(far, q.sub(vec2(M.far[0], M.far[1])).div(1000)).rgb, e = max(abs(q.x.sub(5.7)), abs(q.y.sub(3.85))), photo = mix(a, b, smoothstep(88, 99, e)); c.assign(mix(c, photo.mul(vec3(.95, 1.0, .82)), smoothstep(26, 60, d)))
    const lum = dot(c, vec3(.3, .6, .1)), nl = max(dot(n, S), 0), sh = sun.at(p, n, { lift: .05 }), o = c.mul(E.add(L.mul(nl).mul(sh))).toVar()
    return haze(o, p) })()
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; group.add(o)
  const cast = new THREE.MeshBasicNodeMaterial(); cast.colorNode = vec3(0); cast.colorWrite = false; cast.side = THREE.DoubleSide; for (const s of [sun.scene, sun.wide]) { const c = new THREE.Mesh(g, cast); c.frustumCulled = false; s.add(c) }
  return { group, high, set (y) { if (!floor_) return; const a = floor_.ages; let i = 0; while (i < a.length - 2 && y >= a[i + 1]) i++; floor_.a.value = floor_.tex[i]; floor_.b.value = floor_.tex[i + 1]; k.value = Math.min(1, Math.max(0, (y - a[i]) / (a[i + 1] - a[i]))) } }
}

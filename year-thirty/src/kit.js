// What every part of the scene shares: files, the clock, the sun, and the noise that stands in for grain.
import * as THREE from 'three/webgpu'
import { Fn, fract, sin, dot, vec2, vec3, float, floor, mix, uniform, texture, dFdx, dFdy, pow, select, max, cross, textureLoad, ivec2, int, length, exp, cameraPosition } from 'three/tsl'
export const ISSUE = '1', HERE = new URL('../light/', document.currentScript?.src || import.meta.url), at = n => new URL(n, HERE).href + '?v=' + ISSUE
const KIND = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array }
// asks again if a file does not come: a phone between towers, or the minute after a release when a copy of it has not arrived yet
export async function get (url) { for (let i = 0; ; i++) { try { const r = await fetch(url, i ? { cache: 'reload' } : undefined); if (r.ok) return r; throw new Error(r.status + ' ' + url) } catch (e) { if (i > 2) throw e } await new Promise(d => setTimeout(d, 600 + i * 1400)) } }
// a file of numbers: each kind of number apart, small steps from one to the next
export async function load (name) {
  const r = await get(at(name + '.pack'))
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), h = new DataView(b).getUint32(0, true), { meta, arrays } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))), o = { meta }
  for (const [k, [t, n, m, from, delta]] of Object.entries(arrays)) {
    const K = KIND[t], z = K.BYTES_PER_ELEMENT, N = n * m, raw = new Uint8Array(b, 4 + h + from, N * z), flat = new K(N), by = new Uint8Array(flat.buffer), out = new K(N)
    if (z === 1) by.set(raw); else for (let e = 0; e < z; e++) { const s = raw.subarray(e * N, (e + 1) * N); for (let i = 0, q = e; i < N; i++, q += z) by[q] = s[i] }
    for (let c = 0; c < n; c++) { let v = 0, q = c; const s = c * m; if (delta === 2) { let hi = 0; for (let i = 0; i < m; i++, q += n) { const v_ = hi - flat[s + i]; out[q] = v_; if (v_ === hi) hi++ } } else if (delta) for (let i = 0; i < m; i++, q += n) out[q] = v = (v + flat[s + i]) | 0; else for (let i = 0; i < m; i++, q += n) out[q] = flat[s + i] }
    if (delta === 1 && t === 'u4') { let v = 0; for (let i = 0; i < N; i++) { v = (v + flat[i]) >>> 0; out[i] = v } }
    o[k] = out
  }
  return o
}
export async function picture (name, { srgb = true, repeat = true, mirror = false, aniso = 8, mips = true } = {}) {
  const r = await get(at(name + '.webp'))
  const t = new THREE.Texture(await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter
  t.wrapS = t.wrapT = repeat ? mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t
}
// numbers a shader looks up by row and column. How wide a table is goes in as a number the shader is handed, not one written into it:
// shaders that read the same, word for word, are only made ready once
export const table = (data, w, h, type = THREE.FloatType, format = THREE.RGBAFormat) => { const t = new THREE.DataTexture(data, w, h, format, type); t.wide = uniform(w, 'int'); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t }
export const look = (t, i) => { const k = int(i); return textureLoad(t, ivec2(k.mod(t.wide), k.div(t.wide))) }
// the same morning every year: 21 December, ten o'clock. x along the house to the north, y up, z to the east side; north lies at (.8956, .4448)
const AZ = 87 * Math.PI / 180, EL = 45.4 * Math.PI / 180, N = [.8956, .4448], E = [-.4448, .8956]
export const SUN = new THREE.Vector3((N[0] * Math.cos(AZ) + E[0] * Math.sin(AZ)) * Math.cos(EL), Math.sin(EL), (N[1] * Math.cos(AZ) + E[1] * Math.sin(AZ)) * Math.cos(EL)).normalize()
export const SUNLIGHT = new THREE.Vector3(3.05, 2.80, 2.36)
export const U = { time: uniform(0), year: uniform(0), exposure: uniform(1.), sun: uniform(SUN.clone()), wind: uniform(1), kept: uniform(0), clad: uniform(0), turn: uniform(0), next: uniform(0) }
export const hash = Fn(([p]) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)))
export const noise = Fn(([p]) => { const i = floor(p), f = fract(p), u = f.mul(f).mul(float(3).sub(f.mul(2))); return mix(mix(hash(i), hash(i.add(vec2(1, 0))), u.x), mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), u.x), u.y) })
export const fbm = Fn(([p]) => { const q = p.toVar(), s = float(0).toVar(); s.addAssign(noise(q).mul(.5)); q.assign(q.mul(2.03).add(17.1)); s.addAssign(noise(q).mul(.25)); q.assign(q.mul(2.01).add(9.7)); s.addAssign(noise(q).mul(.125)); q.assign(q.mul(2.02).add(3.3)); s.addAssign(noise(q).mul(.0625)); return s.div(.9375) })
export const turn = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2))
// the morning's own haze: thin, but enough of it between the trees to part the near from the far, and brighter where the sun comes through it.
// how much sun there is in the air on the way to a place was traced once; mist() adds it up along the way
export const MIST = { take: null }, mist = pos => MIST.take ? MIST.take(pos) : float(.5)
export const haze = (c, pos, m = null) => { const d = max(length(pos.sub(cameraPosition)).sub(9), 0), k = float(1).sub(exp(d.mul(-.0031))); return mix(c, vec3(.32, .42, .53).add(vec3(.86, .80, .62).mul(m || mist(pos))), k.mul(.94)) }
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const lerp = (a, b, t) => a + (b - a) * t
// a tile laid down without its repeat showing
export const wild = (tex, uv, soft = 1) => Fn(() => {
  const p = uv.mul(1.35), k = vec2(p.x.sub(p.y.mul(.57735)), p.y.mul(1.1547)), i = floor(k), f = fract(k), up = f.x.add(f.y).lessThan(1), gx = dFdx(uv).mul(soft), gy = dFdy(uv).mul(soft)
  const a = select(up, i, i.add(1)), b = i.add(vec2(1, 0)), c = i.add(vec2(0, 1)), wa = select(up, float(1).sub(f.x).sub(f.y), f.x.add(f.y).sub(1)), wb = select(up, f.x, float(1).sub(f.y)), wc = select(up, f.y, float(1).sub(f.x))
  const w = pow(max(vec3(wa, wb, wc), 1e-4), vec3(5)).toVar(), off = q => vec2(hash(q.add(3.7)), hash(q.mul(1.3).add(11.1))), take = q => texture(tex, uv.add(off(q))).grad(gx, gy)
  w.divAssign(w.x.add(w.y).add(w.z)); return take(a).mul(w.x).add(take(b).mul(w.y)).add(take(c).mul(w.z))
})()
export const NONE = new THREE.Scene(), NOEYE = new THREE.Camera()

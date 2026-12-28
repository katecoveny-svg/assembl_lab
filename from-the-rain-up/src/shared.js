// What every part of the journey shares: files, the sun, and the noise that stands in for grain.
import * as THREE from 'three/webgpu'
import { Fn, fract, sin, dot, vec2, vec3, float, floor, mix, uniform, screenUV, smoothstep, exp, texture, dFdx, dFdy, pow, abs, select, max, clamp, vec4, cameraPosition, cameraViewMatrix, uv } from 'three/tsl'
const HERE = new URL('../light/', document.currentScript?.src || import.meta.url)
export const BASE = { url: HERE }
export const at = n => new URL(n, BASE.url).href + '?v=' + ISSUE
export const ISSUE = '1'
// asks again if a file does not come: a phone between towers, or the minute after a release when a copy of it has not arrived yet
export async function get (url) { for (let i = 0; ; i++) { try { const r = await fetch(url, i ? { cache: 'reload' } : undefined); if (r.ok) return r; throw new Error(r.status + ' ' + url) } catch (e) { if (i > 2) throw e } await new Promise(d => setTimeout(d, 600 + i * 1400)) } }
export async function pack (name, Kind) {
  const r = await get(at(name + '.pack'))
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return new Kind(b)
}
export async function picture (name, { srgb = true, mips = true, wrapS, wrapT, aniso = 8, flip = false } = {}) {
  const r = await get(at(name + '.webp'))
  const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: flip ? 'flipY' : 'none' })
  const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter
  t.wrapS = wrapS || THREE.ClampToEdgeWrapping; t.wrapT = wrapT || THREE.ClampToEdgeWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t
}
export const halfTex = (data, w, h, opts = {}) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = opts.wrapS || THREE.ClampToEdgeWrapping; t.wrapT = opts.wrapT || THREE.ClampToEdgeWrapping; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t }
// the morning: 14 September, sun in the east-north-east, seventeen degrees up. x right, y up, z towards us; we face north-west
export const SUN = new THREE.Vector3(.8360, .2940, .4634).normalize()
export const SUNLIGHT = new THREE.Vector3(3.05, 2.72, 2.16), LAMP = 1 // how the light is written into the pictures
export const U = { time: uniform(0), exposure: uniform(4.2), sun: uniform(SUN.clone()) }
export const hash = Fn(([p]) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)))
export const noise = Fn(([p]) => { const i = floor(p), f = fract(p), u = f.mul(f).mul(float(3).sub(f.mul(2))); return mix(mix(hash(i), hash(i.add(vec2(1, 0))), u.x), mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), u.x), u.y) })
export const fbm = Fn(([p]) => { const q = p.toVar(), s = float(0).toVar(); s.addAssign(noise(q).mul(.5)); q.assign(q.mul(2.03).add(17.1)); s.addAssign(noise(q).mul(.25)); q.assign(q.mul(2.01).add(9.7)); s.addAssign(noise(q).mul(.125)); q.assign(q.mul(2.02).add(3.3)); s.addAssign(noise(q).mul(.0625)); return s.div(.9375) })
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const lerp = (a, b, t) => a + (b - a) * t
// a tile laid down without its repeat showing: each patch of ground takes its own piece of it, and neighbours meet along soft edges
export const wild = (tex, at, size = 1.35, grid = null, soft = 1) => Fn(() => { // grid: only shift by whole steps, so that a pattern still meets itself
  const p = at.mul(size), k = vec2(p.x.sub(p.y.mul(.57735)), p.y.mul(1.1547)), i = floor(k), f = fract(k), up = f.x.add(f.y).lessThan(1), gx = dFdx(at).mul(soft), gy = dFdy(at).mul(soft)
  const a = select(up, i, i.add(1)), b = i.add(vec2(1, 0)), c = i.add(vec2(0, 1)), wa = select(up, float(1).sub(f.x).sub(f.y), f.x.add(f.y).sub(1)), wb = select(up, f.x, float(1).sub(f.y)), wc = select(up, f.y, float(1).sub(f.x))
  const w = pow(max(vec3(wa, wb, wc), 1e-4), vec3(5)).toVar(), off = q => { const o = vec2(hash(q.add(3.7)), hash(q.mul(1.3).add(11.1))); return grid ? floor(o.mul(grid)).div(grid) : o }, take = q => texture(tex, at.add(off(q))).grad(gx, gy)
  w.divAssign(w.x.add(w.y).add(w.z)); return take(a).mul(w.x).add(take(b).mul(w.y)).add(take(c).mul(w.z))
})()
// how a fleece breaks up seen from outside: blocks of staples a centimetre or so across, gathered in bigger ones, with cracks between. 240 mm across. r, g: which way the ground tips. b: how open. a: how the grease and dust vary
export const blocks = (n = 512) => {
  const D = new Uint8Array(n * n * 4), H = new Float32Array(n * n), K = new Float32Array(n * n), T = new Float32Array(n * n), kept = new Map()
  const chance = (m, s) => { const k = m * 64 + s; let t = kept.get(k); if (!t) { t = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; t[y * m + x] = v - Math.floor(v) } kept.set(k, t) } return t }
  const val = (x, y, m, t) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = ((i % m) + m) % m, b = (a + 1) % m, c = (((j % m) + m) % m) * m, d = (((j + 1) % m + m) % m) * m, p = t[c + a], q = t[d + a]; return (p + (t[c + b] - p) * u) * (1 - v) + (q + (t[d + b] - q) * u) * v }
  for (const [m, high, open, s] of [[23, .55, .8, 1], [8, 1, 1, 2]]) { const w5 = chance(m * 2, s + 5), w6 = chance(m * 2, s + 6), w8 = chance(m * 5, s + 8), w9 = chance(m * 5, s + 9), cx_ = chance(m, s), cy_ = chance(m, s + 3), whom = chance(m, s + 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / n * m, v = j / n * m, x = u + (val(u * 2, v * 2, m * 2, w5) - .5) * .55 + (val(u * 5, v * 5, m * 5, w8) - .5) * .22, y = v + (val(u * 2, v * 2, m * 2, w6) - .5) * .55 + (val(u * 5, v * 5, m * 5, w9) - .5) * .22, X = Math.floor(x), Y = Math.floor(y); let a = 9, b = 9, who = 0
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const cx = X + p, cy = Y + q, at = (((cy % m) + m) % m) * m + ((cx % m) + m) % m, dx = cx + .15 + .7 * cx_[at] - x, dy = cy + .15 + .7 * cy_[at] - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; who = whom[at] } else if (d < b) b = d }
    const e = Math.sqrt(b) - Math.sqrt(a), o = j * n + i, dome = 1 - (1 - Math.min(1, e / .75)) ** 2.4; H[o] += dome * high * 240 / m * (m > 10 ? .26 : .11); K[o] = Math.max(K[o], open * Math.max(0, 1 - e / (m > 10 ? .17 : .085))); T[o] += (who - .5) * .5
  } }
  const k = n / 240 / 2; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, gx = (H[j * n + (i + 1) % n] - H[j * n + (i + n - 1) % n]) * k, gy = (H[((j + 1) % n) * n + i] - H[((j + n - 1) % n) * n + i]) * k; D[o * 4] = 128 + 90 * Math.max(-1.4, Math.min(1.4, gx)); D[o * 4 + 1] = 128 + 90 * Math.max(-1.4, Math.min(1.4, gy)); D[o * 4 + 2] = 255 * K[o]; D[o * 4 + 3] = 128 + 120 * Math.max(-1, Math.min(1, T[o])) }
  const t = new THREE.DataTexture(D, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t
}
// the outside of the wool, by how close we are: mm / 60 across the back. sun: which way along it the light comes from. fine: 0 far, 1 close
export const outside = (tips, clumps, at, sun, fine) => Fn(() => {
  const n = wild(tips, at).rgb, q = n.mul(n).mul(8), near = vec3(q.x.mul(.5).add(q.y.mul(.5)), q.y, q.y.mul(.6).add(q.z.mul(.4))), b = texture(clumps, at.mul(.25)), g = b.xy.mul(255).sub(128).div(90), relief = clamp(float(1).sub(dot(g, sun).mul(1.15)), .30, 2.1), tone = b.w.mul(255).sub(128).div(120)
  return mix(vec3(1), near, mix(.42, .80, fine)).mul(mix(1, relief, mix(.40, .45, fine))).mul(mix(vec3(1), vec3(.52, .47, .42), b.z.mul(mix(.5, .8, fine)))).mul(tone.mul(.20).add(1))
})()
// a fibre that comes up between us and what we are looking at is moved back along the line of sight, to just short of it: it stays where it was in the picture and never looms
export const shy = (world, d) => { const v = world.sub(cameraPosition), z = cameraViewMatrix.mul(vec4(world, 1)).z.negate(), least = d.mul(.84), h = max(d.mul(.16).sub(abs(z.sub(least))), 0).div(max(d.mul(.16), 1e-6)), to = max(z, least).add(h.mul(h).mul(d.mul(.04))); return cameraPosition.add(v.mul(mix(float(1), to.div(max(z, d.mul(.05))), d.greaterThan(1e-5).select(float(1), float(0))))) }
// three's WebGL 2 path makes a target's smaller copies before the picture itself has arrived; drawing nothing over it once more puts that right
const NONE = new THREE.Scene(), NOEYE = new THREE.Camera()
export const settle = (r, target) => { if (!r.backend.isWebGLBackend || !target.samples || !target.texture.generateMipmaps) return; const a = r.autoClear; r.autoClear = false; r.setRenderTarget(target); r.render(NONE, NOEYE); r.autoClear = a }
// a picture that will not change is kept as a plain copy, and the four-times-finer one it was drawn in is let go
export const plain = (r, t) => {
  const o = new THREE.RenderTarget(t.width, t.height, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: t.texture.wrapS, wrapT: t.texture.wrapT, anisotropy: t.texture.anisotropy, depthBuffer: false }), m = new THREE.NodeMaterial(), a = r.autoClear
  m.fragmentNode = texture(t.texture, uv()); m.depthTest = m.depthWrite = false; m.blending = THREE.NoBlending; const q = new THREE.QuadMesh(m); r.autoClear = true; r.setRenderTarget(o); q.render(r); r.setRenderTarget(null); r.autoClear = a; m.dispose(); t.dispose(); return o
}
// wool so far out of focus that it is only light: what lies behind the one fibre at the closest
export const VEIL = Fn(() => { const p = screenUV, x = p.x.sub(.5), y = float(.5).sub(p.y), l = smoothstep(-.55, .5, x.mul(.9).add(y.mul(.35))), b = x.sub(.24), c = y.sub(.08); return mix(vec3(.30, .235, .145), vec3(.80, .70, .54), l).add(vec3(.42, .37, .28).mul(exp(b.mul(b).mul(16).add(c.mul(c).mul(11)).negate()))) })

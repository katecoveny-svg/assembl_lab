// A real summer sky, photographed whole and turned so that its sun stands behind ours. Its broad light is kept in full range, the cloud laid over it.
import * as THREE from 'three/webgpu'
import { Fn, texture, vec2, vec3, float, fract, atan, asin, clamp, mix, smoothstep, max, positionWorld, positionLocal, cameraPosition, normalize, uniform } from 'three/tsl'
import { at, get, picture, U } from './kit.js'
export async function sky () {
  const [b, cloud] = await Promise.all([get(at('blue.pack')).then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), picture('cloud', { srgb: false, aniso: 2, mips: false })])
  const t = new THREE.DataTexture(new Uint16Array(b), 128, 32, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; cloud.wrapT = THREE.ClampToEdgeWrapping
  const from = Fn(([d]) => { const u = fract(atan(d.x, d.z.negate()).div(6.2831853).add(1.91983)), e = asin(clamp(d.y, 0, 1)).div(1.5707963), p = vec2(u, float(1).sub(e)), c = texture(cloud, p).level(0).rgb, q = texture(t, p).level(0).rgb.mul(c.mul(c).mul(4)); return mix(vec3(.50, .52, .46).mul(.55), q, smoothstep(-.06, .002, d.y)) })
  const soft = Fn(([d]) => { const u = fract(atan(d.x, d.z.negate()).div(6.2831853).add(1.91983)), e = asin(clamp(d.y, 0, 1)).div(1.5707963); return mix(vec3(.30, .33, .22), texture(t, vec2(u, float(1).sub(e))).level(0).rgb, smoothstep(-.25, .15, d.y)) })
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false }); m.fog = false; m.colorNode = Fn(() => { const d = normalize(positionLocal), c = from(d); return mix(c.mul(vec3(1.04, 1.12, 1.20)).add(vec3(.02, .035, .045)), vec3(.66, .90, 1.16), smoothstep(.62, .10, d.y).mul(.50)) })(); const g = new THREE.SphereGeometry(1500, 48, 24), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10
  // the same light, for the page's own sums: how bright the sky is one way
  const half = new Uint16Array(b), H = v => { const e = (v >> 10) & 31, m = v & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * m / 1024 }
  const read = d => { const u = ((Math.atan2(d.x, -d.z) / (2 * Math.PI) + 1.91983) % 1 + 1) % 1 * 128 - .5, v = (1 - Math.asin(Math.min(1, Math.max(0, d.y))) / (Math.PI / 2)) * 32 - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, c = v - j, o = [0, 0, 0]; for (const [p, q, w] of [[i, j, (1 - a) * (1 - c)], [i + 1, j, a * (1 - c)], [i, j + 1, (1 - a) * c], [i + 1, j + 1, a * c]]) { const k = (Math.min(31, Math.max(0, q)) * 128 + (p + 128) % 128) * 4; for (let n = 0; n < 3; n++) o[n] += H(half[k + n]) * w } return o }
  return { mesh: o, from, soft, read }
}

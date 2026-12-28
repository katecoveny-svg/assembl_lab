// A real summer sky, photographed whole and turned so that its sun stands where the sun stands here at ten on 21 December. Its broad light is kept in full range, the cloud laid over it.
import * as THREE from 'three/webgpu'
import { Fn, texture, vec2, vec3, float, fract, atan, asin, clamp, mix, smoothstep, max, positionWorld, positionLocal, cameraPosition, normalize, uniform } from 'three/tsl'
import { at, get, picture, U } from './kit.js'
export async function sky () {
  const [b, cloud] = await Promise.all([get(at('blue.pack')).then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), picture('cloud', { srgb: false, aniso: 2, mips: false })])
  const t = new THREE.DataTexture(new Uint16Array(b), 128, 32, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; cloud.wrapT = THREE.ClampToEdgeWrapping
  const from = Fn(([d]) => { const u = fract(atan(d.x, d.z.negate()).div(6.2831853).add(1)), e = asin(clamp(d.y, 0, 1)).div(1.5707963), p = vec2(u, float(1).sub(e)), c = texture(cloud, p).level(0).rgb, q = texture(t, p).level(0).rgb.mul(c.mul(c).mul(4)); return mix(vec3(.50, .52, .46).mul(.55), q, smoothstep(-.06, .002, d.y)) })
  const soft = Fn(([d]) => { const u = fract(atan(d.x, d.z.negate()).div(6.2831853).add(1)), e = asin(clamp(d.y, 0, 1)).div(1.5707963); return mix(vec3(.30, .33, .22), texture(t, vec2(u, float(1).sub(e))).level(0).rgb, smoothstep(-.25, .15, d.y)) })
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false }); m.fog = false; m.colorNode = Fn(() => { const d = normalize(positionLocal), c = from(d); return mix(c.mul(1.12).add(vec3(.03, .035, .035)), vec3(.80, .92, 1.02), smoothstep(.62, .12, d.y).mul(.42)) })(); const g = new THREE.SphereGeometry(1500, 48, 24), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10
  return { mesh: o, from, soft }
}

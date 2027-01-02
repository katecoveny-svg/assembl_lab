// Where the sun gets to, and what the sky can see. Two pictures taken from the sun: a fine one of the garden, drawn again whenever something is planted,
// and a broad one of the trees round about, drawn once. While the view is still the fine one is taken again from other parts of the sun's face, so that
// shadows go soft with distance; and a third picture is taken from one place after another across the sky, so that every leaf gets the light it really would.
import * as THREE from 'three/webgpu'
import { Fn, texture, uniform, vec2, vec3, vec4, float, mix, smoothstep, max, abs, fract, dot, sin, cos, screenCoordinate, normalize } from 'three/tsl'
import { SUN, U } from './kit.js'
const eye = () => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
export class Sun {
  constructor (r, { fine = 4096, broad = 2048, dome = 2048 } = {}) {
    this.r = r; this.scene = new THREE.Scene(); this.wide = new THREE.Scene(); const map = (n, half, mid, deep) => {
      const d = new THREE.DepthTexture(n, n); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; d.type = THREE.FloatType
      const t = new THREE.RenderTarget(n, n, { depthTexture: d, depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false }), c = eye(); c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 0; c.far = deep; c.coordinateSystem = r.coordinateSystem; c.updateProjectionMatrix()
      return { d, t, c, n, half, mid: new THREE.Vector3(...mid), deep, m: uniform(new THREE.Matrix4()) } }
    this.near = map(fine, 18.5, [5, 0, 12.5], 110); this.far = map(broad, 92, [2, 0, 4], 320); this.dome = map(dome, 17.5, [5, .6, 13.2], 90); this.aim(0, 0); this.look(this.dome, new THREE.Vector3(0, 1, 0)); this.old = true
  }
  look (q, s) { q.c.position.copy(q.mid).addScaledVector(s, q.deep * .5); q.c.up.set(0, Math.abs(s.y) > .98 ? 0 : 1, Math.abs(s.y) > .98 ? -1 : 0); q.c.lookAt(q.mid); q.c.updateMatrixWorld(); const gl = this.r.coordinateSystem === THREE.WebGLCoordinateSystem, m = q.m.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, gl ? .5 : 1, gl ? .5 : 0, 0, 0, 0, 1); m.multiply(q.c.projectionMatrix).multiply(q.c.matrixWorldInverse) }
  aim (a, b) {
    // a point on the sun's face, a quarter of a degree out at most, and rather more for the haze round it
    const s = SUN.clone(), u = new THREE.Vector3(SUN.z, 0, -SUN.x).normalize(), v = u.clone().cross(s); s.addScaledVector(u, a * .0074).addScaledVector(v, b * .0074).normalize(); this.look(this.near, s); if (this.old !== false) this.look(this.far, SUN) }
  // one more place in the sky, and how bright it is there
  part (i, n, sky) { const g = .7548776662466927, h = .5698402909980532, a = 2 * Math.PI * ((i + 1) * g % 1), y = .035 + .965 * ((.5 + (i + 1) * h) % 1), s = Math.sqrt(1 - y * y), d = new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a)); U.way.value.copy(d); const c = sky(d); U.sky.value.set(c[0] * 2 * .965, c[1] * 2 * .965, c[2] * 2 * .965); this.look(this.dome, d); this.draw(this.dome, this.scene) }
  draw (q, scene) { const r = this.r, t = r.getRenderTarget(), a = r.autoClear; r.autoClear = true; r.setRenderTarget(q.t); r.render(scene, q.c); r.setRenderTarget(t); r.autoClear = a }
  take () { this.draw(this.near, this.scene); if (this.old) { this.draw(this.far, this.wide); this.old = false } }
  one (q, pos, nor, lift, along, wide, taps) { const p = q.m.mul(vec4(pos.add(nor.mul(lift)).add(vec3(along).mul(wide)), 1)), uv = vec2(p.x, p.y.oneMinus()), px = 1 / q.n; const a = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453)).mul(6.2832), s = sin(a), c = cos(a); let sum = float(0)
    const P = taps === 1 ? [[0, 0]] : [[-.62, -.28], [.32, -.68], [.66, .30], [-.30, .64]]; for (const [x, y] of P) sum = sum.add(texture(q.d, uv.add(vec2(c.mul(x).sub(s.mul(y)), s.mul(x).add(c.mul(y))).mul(px * 1.3))).compare(p.z)); return { v: sum.div(P.length), p } }
  // how much of the sun reaches a place. taps: how many looks. lift: stands a surface off itself
  at (pos, nor, { lift = .02, taps = 4 } = {}) {
    return Fn(() => { const a = this.one(this.near, pos, nor, lift, U.sun, lift * .6, taps), b = this.one(this.far, pos, nor, lift * 6, U.sun, .12, 1), e = max(abs(a.p.x.sub(.5)), abs(a.p.y.sub(.5))), f = max(abs(b.p.x.sub(.5)), abs(b.p.y.sub(.5))); return mix(a.v, mix(b.v, float(1), smoothstep(.47, .495, f)), smoothstep(.455, .49, e)) })() }
  // and whether it can see the piece of sky we are looking from just now
  open (pos, nor, { lift = .02, taps = 1 } = {}) { return Fn(() => { const a = this.one(this.dome, pos, nor, lift, U.way, lift * .8, taps), e = max(max(abs(a.p.x.sub(.5)), abs(a.p.y.sub(.5))), abs(a.p.z.sub(.5))); return mix(a.v, float(1), smoothstep(.485, .497, e)) })() }
}

// Mature trees on the sunny boundary. The extra trunks stay behind the
// fence. Their crowns enter the near shadow batch even when the camera is
// turned away, so overlapping sprays shade the actual grass, beds and deck.
// Use the existing kānuka meshes, atlas and instanced draw calls.
export function shelter (f) {
  const stand = [
    // x, ground, z, height, spread, rotation, species, age marker
    [-9.5, -.40, 12.7, 10.6, 3.05, 2.1, 1, -99],
    [-8.6, -.40, 19.8, 10.3, 3.01, 5.9, 0, -99],
    [-9.7, -.40, 23.1, 8.5, 2.48, 4.5, 3, -99],
    [-8.3, -.40, 29.8, 12.7, 3.44, 1.0, 2, -99],
    [-6.9, -.40, 32.3, 10.4, 3.20, 2.2, 1, -99]
  ]
  const rows = new Float32Array(f.old.length + 8 * stand.length)
  stand.forEach((row, i) => rows.set(row, 8 * i))
  rows.set(f.old, stand.length * 8)
  f.old = rows
  f.meta.old += stand.length
}

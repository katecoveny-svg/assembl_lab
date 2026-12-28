// Where the sun gets to. Two pictures taken from the sun: a fine one of the house and what grows round it, drawn again whenever the year moves,
// and a broad one of the whole hillside, drawn once. While the view is still each one is taken again from a slightly different part of the
// sun's disc, so that shadows go soft with distance the way they do.
import * as THREE from 'three/webgpu'
import { Fn, texture, uniform, vec2, vec3, vec4, float, mix, smoothstep, max, abs, min, select, fract, dot, sin, cos, screenCoordinate, normalize } from 'three/tsl'
import { SUN, U, NONE } from './kit.js'
const eye = () => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
export class Sun {
  constructor (r, { fine = 4096, broad = 4096 } = {}) {
    this.r = r; this.scene = new THREE.Scene(); this.wide = new THREE.Scene(); const map = (n, half, mid, deep) => {
      const d = new THREE.DepthTexture(n, n); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; d.type = THREE.FloatType
      const t = new THREE.RenderTarget(n, n, { depthTexture: d, depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false }), c = eye(); c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 0; c.far = deep; c.coordinateSystem = r.coordinateSystem; c.updateProjectionMatrix()
      return { d, t, c, n, half, mid: new THREE.Vector3(...mid), deep, m: uniform(new THREE.Matrix4()) } }
    this.near = map(fine, 19, [4.5, -.5, 9], 120); this.far = map(broad, 92, [2, 0, 4], 320); this.aim(0, 0); this.old = true
  }
  aim (a, b) {
    // a point on the sun's face, a quarter of a degree out at most, and rather more for the haze round it
    const s = SUN.clone(), u = new THREE.Vector3(SUN.z, 0, -SUN.x).normalize(), v = u.clone().cross(s); s.addScaledVector(u, a * .0072).addScaledVector(v, b * .0072).normalize()
    for (const q of [this.near, this.far]) { q.c.position.copy(q.mid).addScaledVector(s, q.deep * .5); q.c.up.set(0, 1, 0); q.c.lookAt(q.mid); q.c.updateMatrixWorld(); const gl = this.r.coordinateSystem === THREE.WebGLCoordinateSystem, m = q.m.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, gl ? .5 : 1, gl ? .5 : 0, 0, 0, 0, 1); m.multiply(q.c.projectionMatrix).multiply(q.c.matrixWorldInverse) }
  }
  draw (q, scene) { const r = this.r, t = r.getRenderTarget(), a = r.autoClear; r.autoClear = true; r.setRenderTarget(q.t); r.render(scene, q.c); r.setRenderTarget(t); r.autoClear = a }
  take (wideToo) { this.draw(this.near, this.scene); if (wideToo || this.old) { this.draw(this.far, this.wide); this.old = false } }
  // how much of the sun reaches a place. soft: how many looks. lift: stands a surface off itself
  at (pos, nor, { lift = .02, taps = 4 } = {}) {
    const one = (q, wide) => { const p = q.m.mul(vec4(pos.add(nor.mul(lift * (wide ? 6 : 1))).add(vec3(U.sun).mul(wide ? .12 : lift * .6)), 1)), uv = vec2(p.x, p.y.oneMinus()), px = 1 / q.n; const a = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453)).mul(6.2832), s = sin(a), c = cos(a); let sum = float(0)
      const P = taps === 1 ? [[0, 0]] : [[-.62, -.28], [.32, -.68], [.66, .30], [-.30, .64]]; for (const [x, y] of P) sum = sum.add(texture(q.d, uv.add(vec2(c.mul(x).sub(s.mul(y)), s.mul(x).add(c.mul(y))).mul(px * 1.3))).compare(p.z)); return { v: sum.div(P.length), p } }
    return Fn(() => { const a = one(this.near, false), b = one(this.far, true), e = max(abs(a.p.x.sub(.5)), abs(a.p.y.sub(.5))), f = max(abs(b.p.x.sub(.5)), abs(b.p.y.sub(.5))); return mix(a.v, mix(b.v, float(1), smoothstep(.47, .495, f)), smoothstep(.455, .49, e)) })()
  }
}

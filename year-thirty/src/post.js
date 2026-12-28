// One picture out of many: every frame is drawn in full light range, and once the view is still the frames are added up,
// each from a slightly different place on the lens, until the edges are clean and the far and near fall softly out of focus.
import * as THREE from 'three/webgpu'
import { Fn, select, uniform, texture, uv, vec2, vec3, vec4, float, mix, smoothstep, max, min, clamp, pow, dot, length, exp } from 'three/tsl'
import { U, hash } from './kit.js'
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }
export class Post {
  constructor (r, { samples = 4 } = {}) {
    this.r = r; const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }
    this.now = new THREE.RenderTarget(4, 4, { ...o, samples, depthBuffer: true }); this.then = new THREE.RenderTarget(4, 4, { ...o, samples, depthBuffer: true }); this.both = uniform(0); this.a = new THREE.RenderTarget(4, 4, { ...o, depthBuffer: false }); this.b = new THREE.RenderTarget(4, 4, { ...o, depthBuffer: false })
    this.glow = [1, 2, 3, 4].map(() => new THREE.RenderTarget(4, 4, { ...o, depthBuffer: false }))
    this.n = 0; this.weight = uniform(1); this.sharp = uniform(new THREE.Vector2(1, 1)); this.bloom = uniform(.05); this.vig = uniform(.12); this.fade = uniform(0); this.white = uniform(new THREE.Vector3(1, 1, 1))
    const quad = f => { const m = new THREE.NodeMaterial(); m.fragmentNode = f; m.depthTest = m.depthWrite = false; m.blending = THREE.NoBlending; return new THREE.QuadMesh(m) }
    this.tNow = texture(this.now.texture); this.tThen = texture(this.then.texture); this.tOld = texture(this.a.texture); this.tIn = texture(this.a.texture); this.tGlow = this.glow.map(g => texture(g.texture)); this.step = uniform(new THREE.Vector2())
    const st = uv()
    this.add = quad(Fn(() => { const c = mix(this.tNow.sample(st).rgb, this.tThen.sample(st).rgb, this.both).toVar(), ok = c.x.greaterThanEqual(0).and(c.y.greaterThanEqual(0)).and(c.z.greaterThanEqual(0)).and(c.x.lessThan(4000)).and(c.y.lessThan(4000)).and(c.z.lessThan(4000)); return vec4(mix(this.tOld.sample(st).rgb, select(ok, min(c, vec3(24)), vec3(.2)), this.weight), 1) })())
    this.tDown = texture(this.now.texture)
    this.down = quad(Fn(() => { const s = this.step, c = vec3(0).toVar(); for (const [x, y, w] of [[-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1], [0, 0, 4]]) c.addAssign(this.tDown.sample(st.add(s.mul(vec2(x, y)))).rgb.mul(w / 8)); return vec4(c, 1) })())
    const tone = Fn(([x0]) => { // a gentle film curve that keeps whites white and does not lift the blacks
      const x = max(x0, 0), a = 2.51, b = .03, c = 2.43, d = .59, e = .14; return clamp(x.mul(x.mul(a).add(b)).div(x.mul(x.mul(c).add(d)).add(e)), 0, 1) })
    this.out = quad(Fn(() => {
      const c = this.tIn.sample(st).rgb.toVar(), g = this.tGlow[0].sample(st).rgb.mul(.4).add(this.tGlow[1].sample(st).rgb.mul(.3)).add(this.tGlow[2].sample(st).rgb.mul(.2)).add(this.tGlow[3].sample(st).rgb.mul(.1))
      c.assign(mix(c, g, this.bloom)); const q = st.sub(.5); c.mulAssign(float(1).sub(dot(q, q).mul(this.vig).mul(2)))
      c.assign(tone(c.mul(this.white).mul(U.exposure).mul(.62))); const l = dot(c, vec3(.2126, .7152, .0722)); c.assign(clamp(mix(vec3(l), c, 1.10), 0, 1)); c.assign(mix(c, c.mul(c).mul(float(3).sub(c.mul(2))), .15))
      c.assign(mix(c, vec3(.976, .965, .949).pow(2.2), this.fade))
      const s = mix(c.mul(12.92), pow(max(c, 1e-5), vec3(1 / 2.4)).mul(1.055).sub(.055), smoothstep(.003, .0033, c)); return vec4(s.add(hash(st.mul(971.3).add(U.time.fract())).sub(.5).div(255)), 1)
    })())
  }
  size (w, h) { if (this.w === w && this.h === h) return; this.w = w; this.h = h; for (const t of [this.now, this.a, this.b]) t.setSize(w, h); this.glow.forEach((g, i) => g.setSize(Math.max(2, w >> (i * 1.5 + 2)), Math.max(2, h >> (i * 1.5 + 2)))); this.n = 0 }
  // draw: a function that puts the scene into the target it is given, with a nudge across the lens and across the pixel. next: another to dissolve to, k of the way
  frame (draw, still, most = 48, next = null, k = 0) {
    if (!still) this.n = 0; else if (this.n >= most) return false
    const both = next && k > .001; if (both) { this.idle = 0; if (this.then.width !== this.w || this.then.height !== this.h) this.then.setSize(this.w, this.h) } else if (this.then.width > 4 && ++this.idle > 120) this.then.setSize(4, 4) // the second picture is only kept while one scene is giving way to another
    const i = this.n, j = still ? [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5] : [0, 0], a = 2 * Math.PI * halton(i + 1, 5), q = Math.sqrt(halton(i + 1, 7)), r = this.r
    const l = still ? [Math.cos(a) * q, Math.sin(a) * q] : [0, 0], two = next && k > .001; if (!two || k < .999) draw(this.now, j, l); if (two) next(this.then, j, l); this.both.value = two ? k : 0
    this.weight.value = 1 / (i + 1); this.tNow.value = this.now.texture; this.tOld.value = this.a.texture; r.setRenderTarget(this.b); this.add.render(r); [this.a, this.b] = [this.b, this.a]; this.n++
    this.show(); return true
  }
  show () { const r = this.r; let from = this.a; for (const g of this.glow) { this.tDown.value = from.texture; this.step.value.set(1.2 / from.width, 1.2 / from.height).multiplyScalar(from.width / g.width * .5); r.setRenderTarget(g); this.down.render(r); from = g } this.tIn.value = this.a.texture; r.setRenderTarget(null); this.out.render(r) }
}

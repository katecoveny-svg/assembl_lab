// Where you are looking from: over the garden like a photographer on a ladder, straight down like a plan, or standing in it.
import * as THREE from 'three/webgpu'
import { LAWN, lerp } from './kit.js'
const D = Math.PI / 180
export const VIEWS = { garden: { at: [5, LAWN, 16.2], turn: 0, tip: 20.5, far: 18.4, up: 42, low: -.12 }, above: { at: [5, LAWN, 16.6], turn: 0, tip: 78, far: 21, up: 40, low: 0 }, stand: { at: [4.6, 1.02, 12], turn: -6, tip: 2.5, far: 11.5, up: 47, low: -.10 } }
const TALL = { garden: { at: [5, LAWN, 16.4], turn: 0, tip: 27, far: 38.5, up: 56, low: .034 }, above: { at: [5, LAWN, 13.6], turn: 0, tip: 84, far: 39, up: 56, low: .10 }, stand: { at: [4.6, 1.0, 12], turn: -6, tip: 2, far: 11, up: 62, low: -.06 } }
export class View {
  constructor () { this.cam = new THREE.PerspectiveCamera(40, 1.6, .12, 14000); this.name = 'garden'; this.v = null; this.to = null; this.lean = [0, 0]; this.aspect = 1.6 }
  best (name) { const b = (this.aspect < .8 ? TALL : VIEWS)[name]; return { ...b, at: [...b.at] } }
  go (name, now = false) { this.name = name; this.to = this.best(name); if (now || !this.v) this.v = this.best(name) }
  size (w, h) { const a = w / h, was = this.aspect < .8; this.aspect = a; if (!this.v || was !== a < .8) this.go(this.name, true) }
  nudge ({ turn = 0, tip = 0, far = 1, x = 0, z = 0 }) {
    const t = this.to || (this.to = { ...this.v, at: [...this.v.at] }), out = () => { const a = t.turn * D, p = t.tip * D; return [Math.sin(a) * Math.cos(p) * t.far, Math.sin(p) * t.far, Math.cos(a) * Math.cos(p) * t.far] }, was = out()
    if (this.name === 'stand') { // turning your head, not walking round
      t.turn += turn; t.tip = Math.min(30, Math.max(-22, t.tip + tip)); const now = out(); for (let i = 0; i < 3; i++) t.at[i] += was[i] - now[i]; if (far !== 1) { const s = Math.log(far) * 6, a = t.turn * D; const nx = Math.min(12.6, Math.max(-2.6, t.at[0] + now[0] + Math.sin(a) * s)) - now[0], nz = Math.min(25.4, Math.max(12.8, t.at[2] + now[2] + Math.cos(a) * s)) - now[2]; t.at[0] = nx; t.at[2] = nz } return }
    const c = Math.cos(t.turn * D), s = Math.sin(t.turn * D); t.turn += turn; t.tip = Math.min(86, Math.max(9, t.tip + tip)); t.far = Math.min(40, Math.max(3.5, t.far * far)); t.at[0] = Math.min(13, Math.max(-3, t.at[0] + x * c + z * s)); t.at[2] = Math.min(25, Math.max(8, t.at[2] + z * c - x * s)) }
  step (dt) { const v = this.v, t = this.to; if (!t) return false; const k = 1 - Math.exp(-dt * 5.2); let left = 0; for (const q of ['turn', 'tip', 'far', 'up', 'low']) { v[q] += (t[q] - v[q]) * k; left += Math.abs(t[q] - v[q]) } for (let i = 0; i < 3; i++) { v.at[i] += (t.at[i] - v.at[i]) * k; left += Math.abs(t.at[i] - v.at[i]) } if (left < .004) { Object.assign(v, t, { at: [...t.at] }); this.to = null } return true }
  // the picture is slid up and down behind the lens, so that walls and trunks stay upright
  place () { const { v, cam } = this, tip = v.tip * D, half = Math.tan(v.up * D / 2), eye = v.far, a = v.turn * D, look = tip > 62 * D ? tip : tip * lerp(.30, 1, Math.max(0, (tip / D - 40) / 22)), ce = Math.cos(tip), se = Math.sin(tip); cam.fov = v.up; cam.aspect = this.aspect; cam.position.set(v.at[0] + Math.sin(a) * ce * eye, v.at[1] + se * eye, v.at[2] + Math.cos(a) * ce * eye); if (cam.position.y < LAWN + .5) cam.position.y = LAWN + .5; cam.rotation.set(-look, a, 0, 'YXZ'); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); this.shift = -Math.tan(tip - look) / half - v.low; cam.projectionMatrix.elements[9] += this.shift; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); return cam }
}

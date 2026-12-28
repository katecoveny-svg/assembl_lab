// Where to stand. Each place has an eye, what it looks at and a lens (the angle across the shorter side for a tall screen, up and down for a wide one),
// and may move a little as the garden grows: back, and up. An eye gets used to a darker room, so a place can open up as its light goes.
import * as THREE from 'three/webgpu'
import { lerp, smooth } from './kit.js'
// rise slides the picture up or down behind the lens, as a view camera does: it keeps the walls upright, and the house clear of the board. [wide, tall]
export const STANDS = {
  garden: { eye: [-7.2, 1.75, 21.0], to: [4.35, 1.75, 8.6], up: 50, rise: [-.05, -.27], tall: [[-7.6, 1.6, 21.6], [2.7, 1.6, 9.3], 56], late: [-1.2, .7, 1.4], turn: .20, tip: .07, ex: 1.25, white: [.99, 1, 1.02] },
  south: { eye: [-3.9, 1.65, 9.9], to: [-.1, 1.45, 3.4], up: 56, rise: [-.18, -.26], tall: [[-4.3, 1.65, 10.2], [-.1, 1.4, 4.1], 58], late: [0, 0, 0], turn: .22, tip: .08, ex: 1.62, white: [.97, 1, 1.05] },
  bed: { eye: [10.8, 1.05, 5.6], to: [9.2, 1.06, 9.6], up: 60, rise: [-.17, -.22], tall: [[10.85, 1.12, 5.4], [9.35, 1.10, 9.6], 62], late: [0, 0, 0], turn: .26, tip: .10, ex: [2.1, 5.8], white: [.93, 1, 1.12], dim: [1.03, 1, .98] }
}
export class Eye {
  constructor () { this.cam = new THREE.PerspectiveCamera(34, 1.6, .06, 2400); this.a = 0; this.b = 0; this.p = new THREE.Vector3(); this.t = new THREE.Vector3() }
  // name, or two names and how far between them
  set (one, two, k, year, w, h, dim = year) {
    const tall = w / h < .85, at = s => { const S = STANDS[s], [e, t, u] = tall ? S.tall : [S.eye, S.to, S.up], g = smooth(6, 28, year); return { e: new THREE.Vector3(...e).add(new THREE.Vector3(...S.late).multiplyScalar(g)), t: new THREE.Vector3(...t), u, S } }
    const A = at(one); let { e, t, u } = A, ex, turn = A.S.turn, tip = A.S.tip, open = S => Array.isArray(S.ex) ? lerp(S.ex[0], S.ex[1], smooth(13, 30, dim)) : S.ex, tone = S => S.dim ? S.white.map((v, i) => lerp(v, S.dim[i], smooth(13, 30, dim))) : S.white, white = tone(A.S); ex = open(A.S); if (two && k > 0) { const B = at(two), q = k * k * (3 - 2 * k); e.lerp(B.e, q); t.lerp(B.t, q); u = lerp(u, B.u, q); turn = lerp(turn, B.S.turn, q); tip = lerp(tip, B.S.tip, q); ex = lerp(ex, open(B.S), q); white = white.map((v, i) => lerp(v, tone(B.S)[i], q)); if (this.via) e.addScaledVector(this.via, Math.sin(Math.PI * q)) }
    this.ex = ex; this.white = white; this.rise = lerp(A.S.rise[+tall], STANDS[two && k > 0 ? two : one].rise[+tall], k * k * (3 - 2 * k)); const d = t.clone().sub(e), r = d.length(), yaw = Math.atan2(d.x, d.z), pit = Math.asin(d.y / r); this.p.copy(e); this.t.copy(t)
    // looking about: round what is being looked at out of doors, from where you sit indoors
    const inn = one === 'bed', y2 = yaw + this.a * turn * (inn ? 1.6 : 1), p2 = pit + this.b * tip; if (inn) this.t.set(e.x + Math.sin(y2) * Math.cos(p2) * r, e.y + Math.sin(p2) * r, e.z + Math.cos(y2) * Math.cos(p2) * r); else { this.p.set(t.x - Math.sin(y2) * Math.cos(p2) * r, t.y - Math.sin(p2) * r, t.z - Math.cos(y2) * Math.cos(p2) * r) }
    const c = this.cam; c.position.copy(this.p); c.up.set(0, 1, 0); c.lookAt(this.t); c.aspect = w / h; c.fov = tall ? 2 * Math.atan(Math.tan(u * Math.PI / 360) / Math.max(.62, w / h) * .62) * 180 / Math.PI : w / h > 1.78 ? 2 * Math.atan(Math.tan(u * Math.PI / 360) * 1.78 / Math.max(1.78, Math.min(w / h, 2.3))) * 180 / Math.PI * (1 + .0) : u * Math.min(1.25, 1.78 / (w / h)) ** .6; c.updateProjectionMatrix(); c.updateMatrixWorld(); return c
  }
}

// The journey: one number, how far down the page we are, places the camera, the light and everything that moves.
import * as THREE from 'three/webgpu'
import { U, SUN } from './shared.js'
import { track, ltrack, ramp } from './track.js'
import { VIEW, STEEP, LEAN, LAND } from './top.js'
import { YAW, toCloth } from './room.js'
const DEG = Math.PI / 180
export const LOOKS = {
  L: ltrack([[0, 480], [.02, 474], [.10, 210], [.17, 60], [.225, 13], [.262, 2.1], [.285, .56], [.305, .2594]]), // metres still to go
  open: s => ramp(.312, .388, s), steep: s => STEEP + (LEAN - STEEP) * ramp(.318, .398, s), fov: track([[.30, 52], [.395, 34]]),
  exposure: ltrack([[.305, 4.2], [.385, 1.75], [.835, 1.75], [.93, 2.4], [1, 2.4]]),
  // the wool: height of the view, and its middle, in millimetres
  wide: { tall: ltrack([[.305, 253], [.315, 236], [.345, 176], [.40, 116], [.425, 112], [.475, 34], [.50, 34], [.565, 27], [.60, 5], [.632, .5], [.66, .056]]), x: track([[.34, 0], [.40, 5], [.43, 6], [.475, 8], [.565, 7], [.592, 0]]), y: track([[.315, 90], [.40, 45], [.43, 46], [.475, 80.4], [.49, 80.4], [.565, 11], [.60, 8]]) },
  high: { tall: ltrack([[.305, 253], [.315, 236], [.345, 180], [.40, 124], [.425, 120], [.475, 62], [.50, 62], [.565, 54], [.60, 5], [.632, .5], [.66, .10]]), x: track([[.34, 0], [.40, 8], [.43, 8], [.565, 8], [.592, 0]]), y: track([[.315, 90], [.40, 45], [.43, 46], [.475, 70], [.49, 70], [.565, 22], [.60, 8]]) },
  rise: track([[.30, 0], [.40, .10]]),
  // spun, plied and knitted
  cloth: ltrack([[.655, .056], [.665, .056], [.70, .8], [.735, 2.6], [.795, 12.5], [.825, 32], [.865, 210], [.905, 760], [.95, 1440], [1, 1500]]), clothHigh: ltrack([[.655, .10], [.665, .10], [.70, 1.4], [.735, 4.2], [.795, 14], [.825, 40], [.865, 260], [.905, 860], [.95, 1560], [1, 1620]]), twist: s => ramp(.672, .725, s), thin: s => 1.75 - .75 * ramp(.672, .735, s)
}
export const tiltOf = L => -48 + 37 * ramp(Math.log(40), Math.log(430), Math.log(L))
export class Trip {
  constructor (kit) { Object.assign(this, kit); this.lens = { d: 1, r: 0 }; this.s = 0; this.nudge = new THREE.Vector2(); this.cams = { hill: new THREE.PerspectiveCamera(52, 1, .5, 2.2e5), wool: new THREE.PerspectiveCamera(34, 1, 1, 1e4), cloth: new THREE.PerspectiveCamera(34, 1, 1, 1e4) }; this.rest = toCloth(new THREE.Vector3(0, 1290, 0)); this.wide = 1 }
  // set everything for place s. w, h: the picture in pixels. returns which scenes to draw and how they dissolve
  set (s, w, h, t) {
    this.s = s; const tall = h > w, asp = w / h, A = tall ? LOOKS.high : LOOKS.wide, C = this.cams, n = this.nudge
    U.exposure.value = LOOKS.exposure(s); const out = { a: null, b: null, k: 0 }
    if (s < .317) { // ---- falling
      const c = C.hill, D = this.D; c.aspect = asp; c.fov = tall ? 60 : 52; const L = s < .305 ? LOOKS.L(s) : A.tall(s) / 2000 / Math.tan(c.fov * DEG / 2)
      const a = VIEW, turn = (tall ? -9 * ramp(Math.log(60), Math.log(430), Math.log(L)) : 0) + n.x * 1.6 * ramp(.5, 40, L), tilt = tiltOf(L) + n.y * -1.1 * ramp(.5, 40, L)
      c.position.set(LAND.x, LAND.y + Math.sin(a) * L, LAND.z + Math.cos(a) * L); const p = tilt * DEG, y = turn * DEG; c.up.set(0, 1, 0); c.lookAt(c.position.x + Math.sin(y) * Math.cos(p), c.position.y + Math.sin(p), c.position.z - Math.cos(y) * Math.cos(p)); c.near = Math.max(.02, L * .03); c.far = 2.2e5; c.updateProjectionMatrix(); c.updateMatrixWorld()
      if (this.M) this.M.show(L, 2 * Math.tan(c.fov * DEG / 2) / h)
      const off = ramp(Math.log(8), Math.log(430), Math.log(L)), land = Math.min(1, Math.max(0, (s - .262) / (.286 - .262))), dd = 11 * Math.pow(L * 1000 / 11, land * land), after = Math.max(0, (s - .286) / .022)
      D.tick(c, (tall ? 0 : .36) * off, (tall ? .16 : -.02) * off * (1 - land), dd, t); D.V.ap.value = .5; D.group.visible = true; D.hero.visible = after <= 0; D.rest.visible = L > 1.2; D.beads.visible = after > 0 && after < 1.6; D.V.burst.value = after; D.V.land.value.copy(D.V.ahead_.value).multiplyScalar(L * 1000)
      this.wide = 2 * L * Math.tan(c.fov * DEG / 2) * asp; out.a = 'hill'
    }
    if (s >= .305 && s < .67) { // ---- in the wool
      const c = C.wool, H = A.tall(s) * 1, W = H * asp, x = A.x(s), o = LOOKS.open(s), steep = LOOKS.steep(s), up = A.y(s), y = up * Math.cos(steep - LEAN * o), z = up * Math.sin(steep - LEAN * o), fov = tall && s < .40 ? LOOKS.fov(s) + 8 * (1 - ramp(.30, .395, s)) : LOOKS.fov(s), d = H / 2 / Math.tan(fov * DEG / 2)
      const zf = z + (.06 + .02 * ramp(.632, .66, s) + .0085) * ramp(1.2, .2, H); const lift = (LOOKS.rise(s) - n.y * .05 * o) * d, aside = n.x * .06 * o * d; c.aspect = asp; c.fov = fov; c.position.set(x + aside, y + lift, zf + d); c.up.set(0, 1, 0); c.lookAt(x, y, zf); c.near = d * .04; c.far = d * 30 + 400; c.updateProjectionMatrix(); c.updateMatrixWorld()
      this.lens.d = d; this.lens.r = d * (s < .47 ? .04 * o * ramp(30, 90, H) + .022 : .022); const k = ramp(.632, .66, s)
      this.T.V.fine.value = ramp(.55, .10, d / 1000); this.T.V.blur.value = .85 * ramp(110, 62, H); { const on = 1 - this.T.V.blur.value / .85; this.T.V.nap.value = on; this.T.V.px.value = 2 * Math.tan(fov * DEG / 2) / h; for (const m of this.T.tufts) m.visible = on > .5 } this.T.open(o, steep); this.T.group.visible = H > 3; this.T.near.visible = this.T.far.visible = this.T.lap.visible && H > 30 || o < .01; this.near.value = ramp(20, 6, H); const px = W / w, live = o > .97 && 1900 * .6 * Math.max(px * .72, .0148) > 0 && this.F.covers(px) > W * 1.04; this.F.mesh.visible = live; this.F.show(x, Math.min(88, Math.max(2, y)), W, H * (o < 1 ? 1.5 : 1), W / w)
      const P = this.P, on = ramp(.392, .422, s), g = P.mesh; g.visible = on > .001 && H > 6; g.position.set((tall ? 9 : 11) + (1 - on) * (W * .75), 0, .2); g.rotation.z = -.012 - (1 - on) * .10; const q = g.position.x; this.F.V.strip.value.set(q, q + P.W, P.LOW, P.LOW + P.H); if (!g.visible) this.F.V.strip.value.set(1e4, 1e4, 0, 0); this.T.V.strip.value.copy(this.F.V.strip.value)
      const one = this.one.mesh; this.F.V.veil.value = ramp(.42, .10, H); this.F.V.clear.value = H < 9 ? d : 0; one.visible = H < 1.4; one.position.set(x, y, .06 + .02 * k); one.rotation.z = .4147
      if (s < .317) { out.b = 'wool'; out.k = ramp(.3065, .3165, s) } else out.a = 'wool'
      if (s >= .317 || out.k > .5) this.wide = W / 1000
    }
    if (s >= .655) { // ---- spun, knitted, and out into the room
      const c = C.cloth, N = this.N, p = N.leg; let H = (tall ? LOOKS.clothHigh : LOOKS.cloth)(s); if (!tall) H = Math.min(H, 2740 / asp)
      const W = H * asp, d = H / 2 / Math.tan(17 * DEG), l = Math.log(H), back = ramp(Math.log(60), Math.log(1250), l), yaw = YAW * back - n.x * .055 * (1 - back * .45), z0 = .2 * (1 - back)
      const x = p[0] + (this.rest.x - p[0]) * back, y = p[1] + (this.rest.y - p[1]) * back, z = z0 + (this.rest.z - z0) * back, rise = (.04 * (1 - back) - n.y * .045 * (1 - back * .5)) * d; c.aspect = asp; c.fov = 34
      c.position.set(x - Math.sin(yaw) * d, y + rise, z + Math.cos(yaw) * d); c.up.set(0, 1, 0); c.lookAt(x, y, z); c.near = d * .04; c.far = Math.max(d * 40 + 50, back > 0 || H > 9 ? 9000 : 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.lens.d = d; this.lens.r = Math.min(d * .02, 2.4 + d * .0002)
      N.V.twist.value = LOOKS.twist(s); N.V.thin.value = LOOKS.thin(s); N.V.soft.value = ramp(.5, 1.7, H); N.V.veil.value = ramp(1.15, .22, H); N.V.clear.value = H < 6 ? d : 0; N.show(W, H); const two = this.two.mesh, k = ramp(.70, .72, s); two.visible = H < 1.6 && k < 1; two.position.set(p[0], p[1], .20 - .0085 - .16 * k); two.rotation.z = .4147
      const r = this.R ? ramp(Math.log(10.5), Math.log(tall ? 13.5 : 12.2), l) : 0; if (this.R) this.R.V.match.value = this.R.match + (1 - this.R.match) * ramp(Math.log(20), Math.log(500), l)
      if (s < .67) { out.b = 'cloth'; out.k = ramp(.658, .667, s) } else if (r >= 1) out.a = 'room'; else { out.a = 'cloth'; if (r > 0) { out.b = 'room'; out.k = r } }
      if (s >= .67) this.wide = W / 1000
    }
    return out
  }
}

// The sun you can take hold of. It rides its real path over the roof: across for the time of day, up and down for the time of year.
import * as THREE from 'three/webgpu'
import { sunPosition, sunVector, nzClock, nzDayLabel } from '../sun.mjs'
const YEAR = new Date().getFullYear(), D = Math.PI / 180, q3 = new THREE.Vector3()
export class Dial {
  constructor ({ ball, tag, today, edges, hours }) { Object.assign(this, { ball, tag, today, edges, hours }); this.lat = -36.8; this.lon = 174.8; this.day = 363; this.min = 600; this.mid = new THREE.Vector3(); this.r = 20; this.up = 1; this.memo = new Map() }
  // minutes are counted by the sun itself, from its own midnight, so that daylight saving never makes it jump
  when (day = this.day, min = this.min) { return new Date(Date.UTC(YEAR, 0, 1) + (day - 1) * 864e5 - this.lon * 240e3 + min * 6e4) }
  dir (day = this.day, min = this.min) { const v = sunVector(sunPosition(this.when(day, min), this.lat, this.lon)); return [v[0], v[2], -v[1]] }
  // when it comes up and goes down, a little inside both
  span (day) { const k = Math.round(day); let s = this.memo.get(k); if (s) return s; const f = 23.45 * D * Math.sin(2 * Math.PI * (284 + k) / 365), h = Math.acos(Math.max(-1, Math.min(1, (Math.sin(3.2 * D) - Math.sin(this.lat * D) * Math.sin(f)) / (Math.cos(this.lat * D) * Math.cos(f))))) / D * 4; this.memo.set(k, s = [720 - h, 720 + h]); return s }
  put (day, min) { this.day = ((day - 1) % 365 + 365) % 365 + 1; const [a, b] = this.span(this.day); this.min = Math.min(b, Math.max(a, min)) }
  to (d) { return q3.set(this.mid.x + d[0] * this.r, this.mid.y + d[1] * this.r, this.mid.z + d[2] * this.r) }
  spot (p, cam, w, h) { p.project(cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h] }
  // the place in the day and the year whose sun lies nearest a finger
  near (x, y, cam, w, h) { let day = this.day, min = this.min; const cost = (d, m) => { const [a, b] = this.span(d); if (m < a || m > b) return 1e9; const s = this.spot(this.to(this.dir(d, m)), cam, w, h), far = Math.min(Math.abs(d - this.day), 365 - Math.abs(d - this.day)); return (s[0] - x) ** 2 + (s[1] - y) ** 2 + far * far * .035 + Math.abs(m - this.min) * .02 }; let best = cost(day, min); if (best >= 1e9) best = Infinity
    for (const [dd, dm] of [[18, 45], [18, 45], [9, 20], [9, 20], [4, 8], [2, 3], [1, 1]]) { let bd = day, bm = min; for (const a of [-2, -1, 0, 1, 2]) for (const b of [-2, -1, 0, 1, 2]) { let d = day + a * dd; d = ((d - 1) % 365 + 365) % 365 + 1; const c = cost(d, min + b * dm); if (c < best) { best = c; bd = d; bm = min + b * dm } } day = bd; min = bm } return [day, min] }
  draw (cam, w, h, hidden) {
    const path = (day, n) => { const [a, b] = this.span(day); let d = '', on = false; for (let i = 0; i <= n; i++) { const p = this.to(this.dir(day, a + (b - a) * i / n)), hide = hidden(p), [x, y] = this.spot(p, cam, w, h); if (hide) { on = false; continue } d += (on ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); on = true } return d }
    this.today.forEach(e => e.setAttribute('d', '')); const d = path(this.day, 72); this.today.forEach(e => e.setAttribute('d', d)); this.edges.setAttribute('d', path(355, 48) + path(172, 40))
    let dots = ''; const [a, b] = this.span(this.day); for (let m = Math.ceil(a / 60) * 60; m < b; m += 60) { const p = this.to(this.dir(this.day, m)); if (hidden(p)) continue; const [x, y] = this.spot(p, cam, w, h); dots += `M${x.toFixed(1)} ${y.toFixed(1)}h.01` } this.hours.setAttribute('d', dots)
    const p = this.to(this.dir()), hide = hidden(p), [x, y] = this.spot(p, cam, w, h); this.x = x; this.y = y; this.ball.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; { const side = Math.min(w - 78, Math.max(78, x)) - x, lift = y > h - 130 ? -124 : 0; this.tag.style.transform = Math.abs(side) > 120 ? '' : `translate(${side.toFixed(1)}px,${lift}px)` } this.ball.classList.toggle('behind', hide); const t = this.when(), c = nzClock(t).split(':'), hr = +c[0], say = `${hr % 12 || 12}:${c[1]} ${hr < 12 ? 'am' : 'pm'}`; if (say !== this.said) { this.said = say; this.tag.firstChild.textContent = say } const on = nzDayLabel(t); if (on !== this.on) { this.on = on; this.tag.lastChild.textContent = on } this.ball.setAttribute('aria-valuetext', say + ', ' + on) }
}

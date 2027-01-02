// Mixed brushes arrange plants in drifts. A named species instead puts a
// particular specimen under the pointer. Both use the same stock and meshes.
import { BOX } from './air.js'
import { LAWN } from './kit.js'
import { blocked, EDGE } from './lawn.js'
const rand = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }, soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (rand(i, j) * (1 - u) + rand(i + 1, j) * u) * (1 - v) + (rand(i, j + 1) * (1 - u) + rand(i + 1, j + 1) * u) * v }
// wide: how much room each takes. tall: how high it gets. thick: how much light it keeps off what is under it. size: when it goes in, when it is grown, and how many years that takes
export const KINDS = {
  fern: { sets: ['fn_0', 'fn_1'], wide: .56, tall: .62, thick: .8, size: [.46, 1.12, 1.6] }, coprosma: { sets: ['mt_0', 'mt_1'], wide: .62, tall: .16, thick: .9, size: [.55, 1.75, 1.7] }, rengarenga: { sets: ['rr_0', 'rr_1'], wide: .48, tall: .55, thick: .8, size: [.52, 1.10, 1.5] },
  forget: { sets: ['fm_0', 'fm_1'], wide: .62, tall: .50, thick: .9, size: [.48, 1.08, 1.5] }, libertia: { sets: ['lb_0', 'lb_1'], wide: .42, tall: .55, thick: .6, size: [.55, 1.05, 1.4] }, daisy: { sets: ['rd_0', 'rd_1'], wide: .64, tall: .45, thick: .9, size: [.50, 1.08, 1.8] },
  hebe: { sets: ['he_0', 'he_1'], wide: .60, tall: .80, thick: .9, size: [.46, 1.25, 1.7] }, manuka: { sets: ['mk_0', 'mk_1'], wide: .66, tall: 1.7, thick: .7, size: [.42, 1.15, 2.4] },
  wharariki: { sets: ['hk_0', 'hk_1'], wide: .72, tall: 1.5, thick: .7, size: [.36, .86, 2.2] }, purple: { sets: ['hb_0', 'hb_1'], wide: .72, tall: 1.5, thick: .7, size: [.36, .92, 2.2] },
  carex: { sets: ['cx_0', 'cx_1'], wide: .48, tall: .45, thick: .7, size: [.55, 1.15, 1.2] }, tussock: { sets: ['tu_0', 'tu_1'], wide: .64, tall: .80, thick: .7, size: [.50, 1.06, 1.6] }, oioi: { sets: ['oi_0', 'oi_1'], wide: .46, tall: 1.0, thick: .6, size: [.55, 1.02, 1.4] }, toetoe: { sets: ['tt_0', 'tt_1'], wide: .95, tall: 2.6, thick: .5, size: [.42, .96, 2.0] },
  pohutukawa: { tree: true, wide: .55, tall: y => .9 + 20 * (1 - Math.exp(-.0445 * y)) ** 1.55, crown: y => .37 * (.9 + 20 * (1 - Math.exp(-.0445 * y)) ** 1.55), thick: .8 }, kowhai: { tree: true, wide: .5, tall: y => 1.05 + 4.6 * (1 - Math.exp(-.105 * y)) ** 1.15, crown: y => .36 * (1.05 + 4.6 * (1 - Math.exp(-.105 * y)) ** 1.15), thick: .5 },
  mamaku: { tree: true, wide: .5, tall: y => .9 + Math.max(0, y - 1.8) / 14.2 * 4.3, crown: y => 1 + 1.3 * (1 - Math.exp(-y / 3.4)), thick: .55 }, nikau: { tree: true, wide: .55, tall: y => 1 + 2 * (1 - Math.exp(-y / 7)), crown: y => .6 + 1 * (1 - Math.exp(-y / 7)), thick: .4 }, tikouka: { tree: true, wide: .4, tall: y => 1.2 + .33 * y, crown: y => .6 + .06 * y, thick: .45 } }
// For a specimen use the model spread, with a little more space between
// tall plants. These are drawing distances in metres, not growing advice.
export const SPECIES = Object.keys(KINDS).filter(k => !KINDS[k].tree)
export const speciesRadius = id => Math.max(.26, KINDS[id].wide * .52, KINDS[id].tall * .31)

export const MIXES = {
  ferns: { low: [['fern', .52], ['rengarenga', .20], ['coprosma', .28]], mid: [['forget', .55], ['rengarenga', .45]], tall: [['mamaku', 1]] },
  flax: { low: [['carex', .42], ['libertia', .30], ['coprosma', .28]], mid: [['wharariki', .58], ['purple', .42]], tall: [['tikouka', 1]] },
  flowers: { low: [['forget', .26], ['daisy', .24], ['rengarenga', .28], ['libertia', .22]], mid: [['hebe', .58], ['manuka', .42]], tall: [['kowhai', 1]] },
  grasses: { low: [['carex', .50], ['tussock', .28], ['oioi', .22]], mid: [['tussock', .46], ['toetoe', .54]], tall: [] } }
const NAMES = Object.keys(MIXES), PAVE = .6
export class Beds {
  constructor (land, plants, air) {
    Object.assign(this, { land, plants, air }); this.nx = land.nx; this.nz = land.nz; this.C = land.C; this.edge = new Float32Array(this.nx * this.nz).fill(9); this.what = new Uint8Array(this.nx * this.nz).fill(255); this.trees = []; this.specimens = []; this.pool = null; this.pavers = new Map(); this.gone = []; this.now = 0; this.last = [5, 14]; this.busy = 0; this.changed = null
    for (const [k, v] of Object.entries(KINDS)) if (v.tree) plants.tree(k, k); else for (const s of v.sets) plants.low(s, s, { s0: v.size[0], s1: v.size[1], tau: v.size[2] })
    // places where something could go: evenly spread and never in rows
    const spread = (gap, seed) => { const o = [], c = gap / Math.SQRT2, w = Math.ceil(BOX.w / c), h = Math.ceil(BOX.d / c), g = new Int32Array(w * h).fill(-1); let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }; for (let t = 0; t < 46 * w * h / 2; t++) { const x = BOX.x0 + rnd() * BOX.w, z = BOX.z0 + rnd() * BOX.d, i = Math.floor((x - BOX.x0) / c), j = Math.floor((z - BOX.z0) / c); let ok = !blocked(x, z, .16); for (let b = Math.max(0, j - 2); ok && b <= Math.min(h - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(w - 1, i + 2); a++) { const q = g[b * w + a]; if (q >= 0 && (o[q].x - x) ** 2 + (o[q].z - z) ** 2 < gap * gap) { ok = false; break } } if (ok) { g[j * w + i] = o.length; o.push({ x, z, r: rnd(), q: rnd(), a: rnd() * 6.283, s: rnd(), is: null, born: 0 }) } } return o }
    this.low = spread(.41, 1234567); this.mid = spread(1.02, 7654321); this.tall = spread(3.1, 424242)
    this.dw = Math.round(BOX.w / .2); this.dh = Math.round(BOX.d / .2); this.deep = new Float32Array(this.dw * this.dh) }
  cell (x, z) { const i = Math.floor((x - BOX.x0) / this.C), j = Math.floor((z - BOX.z0) / this.C); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i }
  capacity (id) {
    const set = this.plants.sets[id]
    return set?.sp ? set.sp.cap - (set.offset || 0) : Infinity
  }
  // A tap plants one. Sample drags at short intervals so fast movement
  // still makes a row, but never put two crowns in the same planting space.
  specimensAlong (kind, ax, az, bx, bz) {
    const radius = speciesRadius(kind), length = Math.hypot(bx - ax, bz - az)
    const n = length < .02 ? 0 : Math.ceil(length / (.2 * radius))
    let hit = false
    for (let i = 0; i <= n; i++) {
      const t = n ? i / n : 0, x = ax + (bx - ax) * t, z = az + (bz - az) * t
      const k = this.cell(x, z)
      if (k < 0 || blocked(x, z, radius) || z < EDGE.z0 + radius || this.inPool(x, z, radius) ||
          !this.land.map[k * 4 + 1] || this.trees.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (.25 + radius) ** 2)) continue
      if (this.specimens.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.radius + radius) ** 2)) continue

      // Use both existing mesh variants. Respect their instance limits even
      // if somebody paints the entire site in a single species.
      const left = KINDS[kind].sets.map(id => this.capacity(id))
      for (const p of this.specimens) if (p.is === kind) left[p.r * 7 % 1 < .5 ? 0 : 1]--
      let r = rand(x * 3, z * 5)
      if (!left[r * 7 % 1 < .5 ? 0 : 1]) {
        if (!left[0] && !left[1]) break
        r = left[0] ? .25 / 7 : .75 / 7
      }
      // A small bare mulch pocket suppresses the automatic companions.
      this.stroke('bare', x, z, x, z, radius)
      this.specimens.push({ x, z, radius, is: kind, born: this.now, r,
        q: rand(x + 31, z - 13), a: rand(z, x) * 6.283, s: rand(x, z) })
      this.news = (this.news || 0) + 1
      hit = this.stale = true
    }
    return hit
  }
  // Remove a plant from both the drawing and the bill, including when
  // several tool actions are replayed before the first frame.
  clearSpecimens (covers) {
    if (!this.specimens.length) return
    this.specimens = this.specimens.filter(p => {
      if (!covers(p)) return true
      this.gone.push({ kind: p.is, v: p.r, row: this.row(p, this.now), till: this.now + .5 })
      return false
    })
  }
  // one stroke of a brush from a to b
  stroke (tool, ax, az, bx, bz, r) {
    if (SPECIES.includes(tool)) return this.specimensAlong(tool, ax, az, bx, bz)
    const wob = tool === 'rub' ? 0 : .13, R = r * (1 + wob) + .42, C = this.C, i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R - BOX.x0) / C)), i1 = Math.min(this.nx - 1, Math.ceil((Math.max(ax, bx) + R - BOX.x0) / C)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - R - BOX.z0) / C)), j1 = Math.min(this.nz - 1, Math.ceil((Math.max(az, bz) + R - BOX.z0) / C)), dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, m = NAMES.indexOf(tool), M = this.land.map; let hit = false
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = BOX.x0 + (i + .5) * C, z = BOX.z0 + (j + .5) * C, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / L)), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - r * (1 + wob * (soft(x * 1.15 + 9, z * 1.15) - .5) * 2), k = j * this.nx + i
      if (tool === 'rub') { if (-d > this.edge[k]) { this.edge[k] = -d; if (d < 0) this.what[k] = 255; hit = true } } else { if (d < this.edge[k]) { this.edge[k] = d; hit = true } if (d < 0 && this.what[k] !== m) { this.what[k] = m; hit = true } if (this.pool && this.inPool(x, z)) { this.edge[k] = Math.max(this.edge[k], .4); this.what[k] = 255 } }
      M[k * 4] = Math.max(0, Math.min(255, (.5 + this.edge[k] / .8) * 255 + .5)) }
    if (tool === 'rub') { const near = (x, z) => { const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / L)); return Math.hypot(x - ax - dx * t, z - az - dz * t) < r }; for (const t of this.trees.filter(t => near(t.x, t.z))) this.drop(t); for (const [k, p] of this.pavers) if (!p.gone && near(p.x, p.z)) { p.gone = this.now || Number.EPSILON; this.lifting = this.now + .6; hit = true; this.square(p, 255) } }
    if (hit && tool !== 'bare') this.clearSpecimens(p => {
      const k = this.cell(p.x, p.z)
      return this.edge[k] >= 0 || this.what[k] !== 255
    })
    this.last = [bx, bz]; if (hit) this.stale = true; return hit }
  square (p, v) { const M = this.land.map, a = this.cell(p.x - PAVE / 2 + .01, p.z - PAVE / 2 + .01), n = Math.round(PAVE / this.C); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (a >= 0) M[(a + j * this.nx + i) * 4 + 1] = v; this.stale = true }
  pave (ax, az, bx, bz, r = .5) { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .2)); let c = 0; for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (let j = Math.floor((z - r - 9.6) / PAVE); j <= (z + r - 9.6) / PAVE; j++) for (let i = Math.floor((x - r + 4.7) / PAVE); i <= (x + r + 4.7) / PAVE; i++) { const px = -4.7 + (i + .5) * PAVE, pz = 9.6 + (j + .5) * PAVE, id = i + ',' + j; if (Math.hypot(px - x, pz - z) > r || this.trees.some(t => Math.abs(t.x - px) < PAVE / 2 && Math.abs(t.z - pz) < PAVE / 2) || this.inPool(px, pz, .27) || [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([a, b]) => blocked(px + a * .29, pz + b * .29, .005))) continue; const q = this.pavers.get(id); if (q && !q.gone) continue; const p = { x: px, z: pz, born: this.now + c * .035, gone: 0, r: rand(i * 3.1, j * 7.7) }; this.pavers.set(id, p); this.square(p, 0); c++ } }
    if (c) this.clearSpecimens(p => !this.land.map[4 * this.cell(p.x, p.z) + 1])
    this.last = [bx, bz]; return c }
  tree (kind, x, z) {
    if (!KINDS[kind]?.tree || this.trees.filter(t => t.kind === kind).length >= this.capacity(kind)) return null
    if (blocked(x, z, .35) || !this.land.map[4 * this.cell(x, z) + 1] || this.inPool(x, z, .3) || this.specimens.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (.25 + p.radius) ** 2) || this.trees.some(t => Math.hypot(t.x - x, t.z - z) < 1.1)) return null; const t = { kind, x, z, a: rand(x, z) * 6.283, s: .92 + .16 * rand(z, x), born: this.now, gone: 1e9, r: rand(x * 3, z * 5) }; this.trees.push(t); const k = this.cell(x, z); if (this.edge[k] > -.3) { const w = this.what[k]; this.stroke(w < NAMES.length ? NAMES[w] : 'bare', x, z, x + .01, z, .46) } this.last = [x, z]; this.stale = true; return t }
  // a pool: three metres wide and as long as you like up to seven. Everything it lands on goes
  sink (x, z, long = 6, across = true) { const hx = across ? long / 2 : 1.5, hz = across ? 1.5 : long / 2, r = .34, X0 = EDGE.x0 + .35 + hx + r, X1 = EDGE.x1 - .35 - hx - r, Z1 = EDGE.z1 - .35 - hz - r; x = Math.min(X1, Math.max(X0, x)); z = Math.min(Z1, z)
    // Test the final candidate too. Never accept a position just because the search ended.
    for (let k = 0; k <= 60; k++) { let bad = false; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [-.5, -1], [.5, -1]]) if (blocked(x + a * (hx + r), z + b * (hz + r), .25)) bad = true; if (!bad) break; if (k === 60) return null; z += .15 } if (z > Z1) return null
    const p = { x, z, long, across, hx, hz, born: this.pool ? this.pool.born : this.now }; this.pool = p; const M = this.land.map, C = this.C; for (let j = 0, k = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++, k++) { const d = Math.max(Math.abs(BOX.x0 + (i + .5) * C - x) - hx - r, Math.abs(BOX.z0 + (j + .5) * C - z) - hz - r); if (d < .5 && -d > this.edge[k]) { this.edge[k] = -d; if (d < 0) this.what[k] = 255; M[k * 4] = Math.max(0, Math.min(255, (.5 + this.edge[k] / .8) * 255 + .5)) } }
    this.clearSpecimens(p => this.inPool(p.x, p.z, p.radius))
    for (const t of this.trees.filter(t => Math.abs(t.x - x) < hx + r + .3 && Math.abs(t.z - z) < hz + r + .3)) this.drop(t); for (const q of this.pavers.values()) if (!q.gone && Math.abs(q.x - x) < hx + r + .28 && Math.abs(q.z - z) < hz + r + .28) { q.gone = this.now || Number.EPSILON; this.lifting = this.now + .6 } this.flags(); this.last = [x, z]; this.stale = true; return p }
  fill () { this.pool = null; this.flags(); this.stale = true }
  // which places are under stone or water
  flags () { const M = this.land.map; for (let k = 1; k < M.length; k += 4) M[k] = 255; for (const p of this.pavers.values()) if (!p.gone) this.square(p, 0); const p = this.pool; if (p) for (let j = 0, k = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++, k++) if (Math.abs(BOX.x0 + (i + .5) * this.C - p.x) < p.hx + .34 && Math.abs(BOX.z0 + (j + .5) * this.C - p.z) < p.hz + .34) M[k * 4 + 1] = 0; this.land.hole.value.set(p ? p.x : 0, p ? p.z : -400, p ? p.hx + .02 : 0, p ? p.hz + .02 : 0); this.stale = true }
  inPool (x, z, m = 0) { const p = this.pool; return !!p && Math.abs(x - p.x) < p.hx + .34 + m && Math.abs(z - p.z) < p.hz + .34 + m }
  // ---- taking a step back
  copy () { return { specimens: this.specimens.slice(), edge: this.edge.slice(), what: this.what.slice(), trees: this.trees.map(t => ({ ...t })), pavers: [...this.pavers].filter(e => !e[1].gone).map(([k, p]) => [k, { ...p }]), pool: this.pool && { ...this.pool } } }
  back (s) { this.specimens = s.specimens.slice(); this.edge.set(s.edge); this.what.set(s.what); const was = new Set(s.trees.map(t => t.x + ',' + t.z)); for (const t of this.trees) if (!was.has(t.x + ',' + t.z)) this.gone.push({ kind: t.kind, row: [t.x, t.z, t.a, t.s, t.born, this.now, t.r, 0], till: this.now + .5 }); this.trees = s.trees; this.pavers = new Map(s.pavers); this.pool = s.pool; const M = this.land.map; for (let k = 0; k < this.edge.length; k++) M[k * 4] = Math.max(0, Math.min(255, (.5 + this.edge[k] / .8) * 255 + .5)); this.flags(); this.stale = true }
  drop (t) { t.gone = this.now; this.trees = this.trees.filter(q => q !== t); this.gone.push({ kind: t.kind, row: [t.x, t.z, t.a, t.s, t.born, this.now, t.r, 0], till: this.now + .5 }); this.stale = true }
  // how far each place is from the nearest grass or paving. a fence or a wall is not an edge
  measure () { const { dw, dh, deep, edge } = this, big = 99; for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) { const x = BOX.x0 + (i + .5) * .2, z = BOX.z0 + (j + .5) * .2, k = this.cell(x, z); deep[j * dw + i] = (edge[k] < 0 && this.land.map[4 * k + 1]) || blocked(x, z, .02) ? big : 0 } const a = .2, b = .2828; for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) { const k = j * dw + i; if (!deep[k]) continue; let m = deep[k]; if (i) m = Math.min(m, deep[k - 1] + a); if (j) { m = Math.min(m, deep[k - dw] + a); if (i) m = Math.min(m, deep[k - dw - 1] + b); if (i < dw - 1) m = Math.min(m, deep[k - dw + 1] + b) } deep[k] = m } for (let j = dh - 1; j >= 0; j--) for (let i = dw - 1; i >= 0; i--) { const k = j * dw + i; if (!deep[k]) continue; let m = deep[k]; if (i < dw - 1) m = Math.min(m, deep[k + 1] + a); if (j < dh - 1) { m = Math.min(m, deep[k + dw] + a); if (i < dw - 1) m = Math.min(m, deep[k + dw + 1] + b); if (i) m = Math.min(m, deep[k + dw - 1] + b) } deep[k] = m } }
  depth (x, z) { const i = Math.floor((x - BOX.x0) / .2), j = Math.floor((z - BOX.z0) / .2); return this.deep[j * this.dw + i] || 0 }
  choose (list, x, z, r, m) { if (!list.length) return null; let v = (soft(x * .62 + m * 17.3, z * .62 + 5) * .60 + soft(x * 1.5 + 3, z * 1.5 + m * 9) * .40 - .5) * 1.55; v = .5 + .5 * Math.sign(v) * Math.min(1, Math.abs(v) * 1.35) ** .82; v = Math.min(.999, Math.max(0, v * .84 + r * .16)); for (const [k, w] of list) { if (v < w) return k; v -= w } return list.at(-1)[0] }
  // work out what is planted where, and say what is new
  plant () {
    this.measure()
    const at = (p, need) => {
      const k = this.cell(p.x, p.z)
      if (k < 0 || this.edge[k] >= -.07 || this.what[k] >= NAMES.length ||
          !this.land.map[4 * k + 1] || this.depth(p.x, p.z) <= need) return -1
      if (this.specimens.some(q => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < (q.radius + Math.max(.23, need)) ** 2)) return -1
      return this.what[k]
    }
    // Explicit selections have priority over automatic companions. Never
    // charge for plants omitted by the renderer when a mesh batch fills up.
    const slots = Object.create(null)
    const reserve = (name, p) => {
      const id = KINDS[name].tree ? name : KINDS[name].sets[p.r * 7 % 1 < .5 ? 0 : 1]
      slots[id] ??= this.capacity(id)
      if (!slots[id]) return false
      slots[id]--
      return true
    }
    for (const p of this.specimens) reserve(p.is, p)
    for (const t of this.trees) reserve(t.kind, t)
    const put = (p, kind) => {
      if (kind && !reserve(kind, p)) kind = null
      if (p.is === kind) return
      if (p.is) { this.gone.push({ kind: p.is, v: p.r, row: this.row(p, this.now), till: this.now + .5 }) } p.is = kind; if (kind) { p.born = this.now + Math.min(.9, Math.hypot(p.x - this.last[0], p.z - this.last[1]) * .16) + p.s * .16; this.news = (this.news || 0) + 1 } }
    const far = (list, x, z, d) => { for (const t of list) if (t.is !== null && (t.x - x) ** 2 + (t.z - z) ** 2 < d * d) return false; return true }, mine = this.trees.map(t => ({ x: t.x, z: t.z, is: t.kind }))
    for (const p of this.tall) { const m = at(p, .78); put(p, m >= 0 && MIXES[NAMES[m]].tall.length && far(mine, p.x, p.z, 2.2) ? this.choose(MIXES[NAMES[m]].tall, p.x, p.z, p.r, m) : null) }
    const tall = this.tall.filter(p => p.is).concat(mine); for (const p of this.mid) { const m = at(p, .42); put(p, m >= 0 && far(tall, p.x, p.z, .95) ? this.choose(MIXES[NAMES[m]].mid, p.x, p.z, p.r, m) : null) }
    const mid = this.mid.filter(p => p.is), grid = new Map(); for (const q of mid) { const k = Math.floor(q.x) + ',' + Math.floor(q.z); (grid.get(k) || grid.set(k, []).get(k)).push(q) }
    const set = new Map(); for (const p of this.low) { const m = at(p, .10); let kind = null; if (m >= 0 && far(tall, p.x, p.z, .42)) { kind = this.choose(MIXES[NAMES[m]].low, p.x, p.z, p.r, m); const i = Math.floor(p.x), j = Math.floor(p.z), w = KINDS[kind].wide; for (let b = j - 1; kind && b <= j + 1; b++) for (let a = i - 1; kind && a <= i + 1; a++) { const k = a + ',' + b; for (const q of grid.get(k) || []) if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (KINDS[q.is].wide * .74) ** 2) { kind = null; break } if (kind) for (const q of set.get(k) || []) if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < ((q.w + w) * .46) ** 2) { kind = null; break } } if (kind) { const k = i + ',' + j; (set.get(k) || set.set(k, []).get(k)).push({ x: p.x, z: p.z, w }) } } put(p, kind) } }
  row (p, gone = 1e9) { return [p.x, p.z, p.a, .86 + .28 * p.q, p.born, gone, p.s, 0] }
  // called every frame: sets out whatever has changed
  tend (now) {
    this.now = now; if (this.stale) { this.land.sheet.needsUpdate = true; this.plant(); this.stale = false; this.out = true; this.busy = now + 1.9; this.changed?.() }
    if (this.lifting && now > this.lifting) { this.lifting = 0; this.out = true } const n = this.gone.length; if (n) { this.gone = this.gone.filter(g => g.till > now); if (this.gone.length !== n) this.out = true }
    if (this.out) { this.out = false; const R = {}; for (const k in this.plants.sets) R[k] = []; const add = (kind, r, row) => { const K = KINDS[kind]; R[K.tree ? kind : K.sets[r < .5 ? 0 : 1]].push(row) }; for (const l of [this.specimens, this.low, this.mid, this.tall]) for (const p of l) if (p.is) add(p.is, p.r * 7 % 1, this.row(p)); for (const t of this.trees) add(t.kind, 0, [t.x, t.z, t.a, t.s, t.born, 1e9, t.r, 0]); for (const g of this.gone) add(g.kind, (g.v || 0) * 7 % 1, g.row); for (const k in R) this.plants.put(k, R[k]); for (const [k, p] of this.pavers) if (p.gone && now - p.gone > .5) this.pavers.delete(k); this.land.lay(this.pavers.values()); this.cover = true; return true } return false }
  // the page's small map of what stands where, for shading by
  shade (y) {
    const { data, nx, nz, over } = this.air, c = BOX.c; data.fill(0); const disc = (x, z, r, h, t, high) => { const i0 = Math.max(0, Math.floor((x - r - BOX.x0) / c)), i1 = Math.min(nx - 1, Math.floor((x + r - BOX.x0) / c)), j0 = Math.max(0, Math.floor((z - r - BOX.z0) / c)), j1 = Math.min(nz - 1, Math.floor((z + r - BOX.z0) / c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(BOX.x0 + (i + .5) * c - x, BOX.z0 + (j + .5) * c - z) / r; if (d > 1) continue; const k = (j * nx + i) * 4, w = 1 - d * d; if (high) { data[k] = Math.max(data[k], h / 8 * 255 * (.55 + .45 * w)); data[k + 1] = Math.min(255, data[k + 1] + t * 255 * w) } else { data[k + 2] = Math.max(data[k + 2], h / 2 * 255 * (.6 + .4 * w)); data[k + 3] = Math.min(255, data[k + 3] + t * 235 * w) } } }
    for (const l of [this.specimens, this.low, this.mid, this.tall]) for (const p of l) if (p.is) { const K = KINDS[p.is]; if (K.tree) disc(p.x, p.z, K.crown(y), K.tall(y), K.thick, true); else { const s = (K.size[0] + (K.size[1] - K.size[0]) * (1 - Math.exp(-(y + .35) / K.size[2]))) / K.size[1] * (.86 + .28 * p.q); disc(p.x, p.z, K.wide * 1.02 * s, Math.min(1.99, K.tall * s), K.thick * s, false) } } for (const t of this.trees) { const K = KINDS[t.kind]; disc(t.x, t.z, K.crown(y) * t.s, K.tall(y) * t.s, K.thick, true) } over.needsUpdate = true }
  count () { const n = {}; for (const l of [this.specimens, this.low, this.mid, this.tall]) for (const p of l) if (p.is) n[p.is] = (n[p.is] || 0) + 1; for (const t of this.trees) n[t.kind] = (n[t.kind] || 0) + 1; let a = 0; for (let k = 0; k < this.edge.length; k++) if (this.edge[k] < 0 && this.land.map[k * 4 + 1] && !this.land.map[k * 4 + 2]) a++; let p = 0; for (const q of this.pavers.values()) if (!q.gone) p++; return { plants: n, bed: a * this.C * this.C, pavers: p, pool: this.pool ? this.pool.long : 0 } }
}

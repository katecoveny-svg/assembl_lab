// roof-solar · the shapes the picture is made of, worked out from LINZ's heights and outlines: the lie of the land, every building near by with its roof as the
// flat faces it really has, the trees, the panels, and how much of the sky each spot can see. Plain arithmetic, so it can run off to one side (work.mjs).
// The sums (plan.mjs) never see any of it. x is east, y up, z south, in metres from the point.
import { heightAt, planeZ, inRings, PANEL } from './roof.mjs'
import { drawRoof, roofCap, ringsBox, canopyTrees, buildingMask, canopyHeight } from './look.mjs'
import { foldRoof } from './fold.mjs?v=1'
// how near a tree stands to the sea, where a place says which way that is: pōhutukawa are mostly along the shore
const shore = (site, x, z) => { const c = site.coast; if (!c) return 1; const t = Math.min(1, Math.max(0, (x * c[0] + z * c[1] - c[2] + 55) / 65)); return .10 + .90 * t * t * (3 - 2 * t) }
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

export function origin (site) { const { e, n } = site.point; let z = heightAt(site.dem, e, n); if (z !== z) z = heightAt(site.dsm, e, n); return { e, n, z: z === z ? z : 0 } }

/** the land close by, a metre at a time */
export function ground (site, o, R) {
  const { dem, dsm } = site, M = 2 * R + 1, pos = new Float32Array(M * M * 3), nor = new Float32Array(M * M * 3), H = new Float32Array(M * M), sea = o.z < 80 ? Math.min(o.z, 0) : o.z
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { const e = o.e - R + i, n = o.n + R - j; let z = heightAt(dem, e, n); if (z !== z) z = heightAt(dsm, e, n); H[k] = (z === z ? z : sea) - o.z }
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { const a = H[k - (i ? 1 : 0)], b = H[k + (i < M - 1 ? 1 : 0)], c = H[k - (j ? M : 0)], d = H[k + (j < M - 1 ? M : 0)], x = (a - b) / 2, z = (c - d) / 2, l = Math.hypot(x, 1, z); pos.set([i - R, H[k], j - R], k * 3); nor.set([x / l, 1 / l, z / l], k * 3) }
  const idx = new Uint32Array((M - 1) * (M - 1) * 6); let t = 0; for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const a = j * M + i; idx[t++] = a; idx[t++] = a + M; idx[t++] = a + 1; idx[t++] = a + 1; idx[t++] = a + M; idx[t++] = a + M + 1 }
  return { pos, nor, idx }
}

/** how much of the sky can be seen from the ground, and from the top of whatever stands there: 0 to 1 */
export function skyMap (site, o, R) {
  const { dsm, dem } = site, M = 2 * R + 1, S = new Float32Array(M * M), G = new Float32Array(M * M), out = new Uint8Array(M * M * 4), dirs = 12, steps = [1, 2, 3, 4.5, 6.5, 9, 13, 18, 26]
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { const e = o.e - R + i, n = o.n + R - j; let g = heightAt(dem, e, n), s = heightAt(dsm, e, n); if (g !== g) g = s === s ? s : 0; if (s !== s) s = g; S[k] = s; G[k] = g }
  const off = []; for (let a = 0; a < dirs; a++) off.push(steps.map(d => [Math.round(Math.cos(a / dirs * 6.2832) * d), Math.round(Math.sin(a / dirs * 6.2832) * d)]))
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { let a = 0, b = 0
    for (const line of off) { let p = 0, q = 0; for (let s = 0; s < line.length; s++) { const x = i + line[s][0], y = j + line[s][1]; if (x < 0 || y < 0 || x >= M || y >= M) break; const h = S[y * M + x], d = steps[s], u = (h - G[k] - .3) / d, v = (h - S[k] - .3) / d; if (u > p) p = u; if (v > q) q = v } a += 1 / (1 + p * p); b += 1 / (1 + q * q) }
    out[k * 4] = a / dirs * 255; out[k * 4 + 1] = b / dirs * 255; out[k * 4 + 3] = 255 }
  let high = -1e9; const tops = new Float32Array(M * M); for (let k = 0; k < M * M; k++) { tops[k] = S[k] - o.z; if (tops[k] > high) high = tops[k] } return { n: M, R, data: out, tops, high }
}

/** every building near by: walls standing in a little from the edge of the roof, the roof's own faces, and the board along its edge */
export function buildings (site, plan, o, R) {
  const { dsm, dem } = site, W = { p: [], n: [], w: [], s: [] }, E = { p: [], n: [] }, roofs = { p: [], n: [], d: [] }, mine = { p: [], n: [], d: [] }, list = []
  const X = (e, n, z) => [e - o.e, z - o.z, -(n - o.n)], face = (t, A, B, C, d) => { const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-8) return; x /= l; y /= l; z /= l; if (t.d && y < 0) { [B, C] = [C, B]; x = -x; y = -y; z = -z } t.p.push(...A, ...B, ...C); for (let i = 0; i < 3; i++) { t.n.push(x, y, z); if (d) t.d.push(...d) } }
  site.buildings.forEach((b, id) => {
    const box = ringsBox(b.rings); if (Math.max(Math.abs((box[0] + box[2]) / 2 - o.e), Math.abs((box[1] + box[3]) / 2 - o.n)) > R - 5) return
    const own = b === site.chosen, rf = own ? drawRoof(dsm, b.rings, plan.planes, dsm) : drawRoof(dsm, b.rings), cap = roofCap(dsm, b.rings, rf.planes, rf.grid), seed = rnd((typeof b.id === 'number' ? b.id : id * 31 + 7) % 9973)
    let base = Infinity; for (const r of b.rings) for (const [x, y] of r) { const z = heightAt(dem, x, y); if (z === z && z < base) base = z } if (!isFinite(base)) base = o.z; base -= .3
    const fold = foldRoof(dsm, b.rings, rf, { gs: own ? .25 : .5, base, cap }), T = own ? mine : roofs
    for (const { p, face: f } of fold.tris) { const g = f ? Math.hypot(f.a, f.b) : 0; face(T, X(...p[0]), X(...p[1]), X(...p[2]), [g > .004 ? f.a / g : 0, g > .004 ? -f.b / g : 1, g > .004 ? 1 : 0, id]) }
    // along a straight line the roof's height only turns where one face gives way to the next
    const along = (x1, y1, x2, y2, step) => { const L = Math.hypot(x2 - x1, y2 - y1), m = Math.max(1, Math.ceil(L / step)), pt = t => { const e = x1 + (x2 - x1) * t, n = y1 + (y2 - y1) * t; return { t, e, n, ...fold.at(e, n) } }, out = []; let from = pt(0), last = from
      for (let i = 1; i <= m; i++) { const q = pt(i / m); if (q.face !== last.face) { let t = (last.t + q.t) / 2; if (last.face && q.face) { const u = planeZ(last.face, last.e, last.n) - planeZ(q.face, last.e, last.n), v = planeZ(last.face, q.e, q.n) - planeZ(q.face, q.e, q.n); if (u < 0 !== v < 0 && u !== v) t = last.t + (q.t - last.t) * (u / (u - v)) } const e = x1 + (x2 - x1) * t, n = y1 + (y2 - y1) * t, lim = z => Math.max(base + .4, Math.min(cap, z)); out.push([from, { t, e, n, z: last.face ? lim(planeZ(last.face, e, n)) : last.z }]); from = { t, e, n, z: q.face ? lim(planeZ(q.face, e, n)) : q.z } } last = q } out.push([from, last]); return out }
    const SET = .42
    for (const ring of b.rings) {
      const Q = ring.slice(0, -1).filter((p, i, a) => Math.hypot(p[0] - a[(i + 1) % a.length][0], p[1] - a[(i + 1) % a.length][1]) > .05), m = Q.length; if (m < 3) continue
      const inw = Q.map((p, i) => { const q = Q[(i + 1) % m], L = Math.hypot(q[0] - p[0], q[1] - p[1]); let x = -(q[1] - p[1]) / L, y = (q[0] - p[0]) / L; if (!inRings((p[0] + q[0]) / 2 + x * .05, (p[1] + q[1]) / 2 + y * .05, b.rings)) { x = -x; y = -y } return [x, y] })
      const inner = Q.map((p, i) => { const [ax, ay] = inw[(i + m - 1) % m], [bx, by] = inw[i], d = Math.max(.45, 1 + ax * bx + ay * by); return [p[0] + (ax + bx) * SET / d, p[1] + (ay + by) * SET / d] })
      for (let i = 0; i < m; i++) {
        const p = Q[i], q = Q[(i + 1) % m], [ix, iy] = inw[i], ox = -ix, oy = -iy
        for (const [f, t] of along(p[0] + ix * .03, p[1] + iy * .03, q[0] + ix * .03, q[1] + iy * .03, own ? .25 : .5)) { const v = (s, a, dy) => X(s.e + ox * a, s.n + oy * a, s.z + dy), quad = (A, B, C, D) => { face(E, A, B, C); face(E, A, C, D) }
          quad(v(f, .02, .03), v(t, .02, .03), v(t, .09, .03), v(f, .09, .03)); quad(v(f, .09, .03), v(t, .09, .03), v(t, .09, -.18), v(f, .09, -.18)); quad(v(f, .09, -.18), v(t, .09, -.18), v(t, -.42, -.20), v(f, -.42, -.20)) }
        const c = inner[i], d = inner[(i + 1) % m]; if ((d[0] - c[0]) * (q[0] - p[0]) + (d[1] - c[1]) * (q[1] - p[1]) <= 0) continue
        const L = Math.hypot(d[0] - c[0], d[1] - c[1]), s = rnd(seed * 977 + i * 13.7)
        for (const [f, t] of along(c[0], c[1], d[0], d[1], own ? .25 : .5)) { const zf = f.z - .04, zt = t.z - .04, A = X(f.e, f.n, base), B = X(t.e, t.n, base), C = X(t.e, t.n, zt), D = X(f.e, f.n, zf); for (const [P, u, top] of [[A, f.t, zf], [C, t.t, zt], [B, t.t, zt], [A, f.t, zf], [D, f.t, zf], [C, t.t, zt]]) { W.p.push(...P); W.n.push(ox, 0, -oy); W.w.push(u * L, L, base - o.z, top - o.z); W.s.push(seed, s) } }
      }
    }
    list.push(id)
  })
  const f = a => new Float32Array(a); return { walls: { p: f(W.p), n: f(W.n), w: f(W.w), s: f(W.s) }, edge: { p: f(E.p), n: f(E.n) }, roofs: { p: f(roofs.p), n: f(roofs.n), d: f(roofs.d) }, mine: { p: f(mine.p), n: f(mine.n), d: f(mine.d) }, list }
}

/** trees. The laser has measured the top of the leaves metre by metre, so the crowns are that surface: clumps of leaves set all over it, and down the outside
 *  wherever it falls away. The leaves themselves, and the limbs that hold them up, are drawn */
export function trees (site, o, R, budget = 100000) {
  const { dsm, dem, buildings } = site, N = dsm.n, mask = buildingMask(dsm, buildings, .6), raw = canopyHeight(dsm, dem, mask), ok = site.plants, C = new Float32Array(N * N), at = [], quat = [], crown = [], tone = [], wood = []
  if (ok) for (let k = 0; k < N * N; k++) if (!ok[k]) raw[k] = 0
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (raw[k] < 1) continue; let sum = 0, w = 0, m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const v = raw[k + b * N + a], q = a || b ? 1 : 2; if (v > .8) { sum += v * q; w += q; m++ } } C[k] = m > 2 ? sum / w : 0 }
  const h = (e, n) => { const x = e - dsm.originE, y = dsm.originN - n, i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0; const a = x - i, b = y - j, k = j * N + i; return (C[k] * (1 - a) + C[k + 1] * a) * (1 - b) + (C[k + N] * (1 - a) + C[k + N + 1] * a) * b }
  // clumps over the top, spaced by their own size, big ones first
  const spots = []; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, c = C[k]; if (c < 1) continue; const e = dsm.originE + i, n = dsm.originN - j; if (Math.max(Math.abs(e - o.e), Math.abs(n - o.n)) > R - 4) continue; for (let t = 0; t < 2; t++) spots.push([e + rnd(k * 1.31 + t * 7) - .5, n + rnd(k * 2.17 + t * 5) - .5, rnd(k * 3.7 + t * 3)]) } spots.sort((a, b) => a[2] - b[2])
  const G = new Map(), cell = 2, key = (x, y) => Math.floor(x / cell) * 73856093 ^ Math.floor(y / cell) * 19349663, near = (x, y, f) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of G.get(key(x + a * cell, y + b * cell)) || []) if (f(q)) return true; return false }, puffs = []
  const put = (e, n, z, r, nx, ny, nz, low, high) => { const q = [e - o.e, z - o.z, -(n - o.n), r, nx, ny, nz, low - o.z, high - o.z]; puffs.push(q); const k = key(q[0], q[2]); G.has(k) ? G.get(k).push(q) : G.set(k, [q]) }
  for (const [e, n, u] of spots) { const c = h(e, n); if (c < 1) continue; const r = Math.min(1.45, .36 + c * .10) * (.80 + .42 * rnd(u * 917)); if (near(e - o.e, -(n - o.n), q => q[9] !== 1 && Math.hypot(q[0] - e + o.e, q[2] + n - o.n) < (q[3] + r) * .56)) continue
    const g = heightAt(dem, e, n), gx = (h(e + 1.6, n) - h(e - 1.6, n)) / 3.2, gn = (h(e, n + 1.6) - h(e, n - 1.6)) / 3.2, l = Math.hypot(gx, 1.1, gn), low = g + c * (c > 3.5 ? .27 + .10 * rnd(Math.floor(e / 6) * 3.1 + Math.floor(n / 6) * 7.7) : .05), top = g + c + .12 * r; put(e, n, top - r * .62, r, -gx / l, 1.1 / l, gn / l, low, top)
    // where the canopy drops away, hang more of it down the outside
    for (let a = 0; a < 6; a++) { const t = a / 6 * 6.2832 + u * 6, dx = Math.cos(t), dn = Math.sin(t), out = h(e + dx * r * 1.5, n + dn * r * 1.5); if (out > c * .45) continue; let z = top - r * 1.45, k = 0; while (z > low + r * .35 && k < 6) { const v = (z - low) / Math.max(.5, top - low), push = r * (.30 + .35 * Math.sin(Math.min(1, v * 1.15) * Math.PI) - .45 * (v < .2 ? 1 : 0)), rr = r * (.70 + .30 * rnd(u * 331 + k * 3 + a)); put(e + dx * push, n + dn * push, z, rr, dx * .9, .22, -dn * .9, low, top); puffs[puffs.length - 1][9] = 1; z -= rr * 1.05; k++ } }
  }
  // leaves on the outsides of the clumps
  const turnTo = (x, y, z, s) => { let q = [-y, x, 0, 1 + z]; const l = Math.hypot(...q); q = l < 1e-5 ? [1, 0, 0, 0] : q.map(v => v / l); const a = Math.sin(s / 2), c = Math.cos(s / 2); return [q[0] * c + q[1] * a, q[1] * c - q[0] * a, q[2] * c + q[3] * a, q[3] * c - q[2] * a] }
  const far = q => 1 / (1 + Math.max(0, Math.hypot(q[0], q[2]) - 50) / 40), size = q => Math.min(.34, .15 + q[3] * .14) / Math.sqrt(Math.max(.34, far(q))), want = q => 9.5 * q[3] * q[3] / (size(q) ** 2) * 1.25, share = Math.min(1, budget / Math.max(1, puffs.reduce((s, q) => s + want(q), 0)))
  puffs.forEach((q, i) => { const k = i * 1.93 + 11, sz = size(q) * Math.min(1.8, 1 / Math.sqrt(Math.max(.30, share))), n = Math.max(6, Math.round(want(q) * share)), [X, Y, Z, r, ax, ay, az, low, top] = q, hue = rnd(Math.floor(X / 7) * 31.7 + Math.floor(Z / 7) * 17.3 + 5) * shore(site, X, Z)
    for (let j = 0, made = 0; made < n && j < n * 4; j++) { const y = 1 - 1.72 * rnd(k + j * 1.13), th = rnd(k * 2.3 + j * 2.71) * 6.2832, rr = Math.sqrt(Math.max(0, 1 - y * y)), dx = rr * Math.cos(th), dz = rr * Math.sin(th), lift = r * (.74 + .42 * rnd(k + j * 3.1)), x = X + dx * lift, h_ = Y + y * lift * .9, z = Z + dz * lift; if (near(x, z, w => w !== q && (x - w[0]) ** 2 + (h_ - w[1]) ** 2 + (z - w[2]) ** 2 < (w[3] * .72) ** 2)) continue
      made++; const c = sz * (.70 + .60 * rnd(j * 11 + k)); at.push(x, Math.max(h_, low - .15), z, c); let vx = dx + (rnd(j + k * 3) - .5) * 1.3, vy = y + .25 + (rnd(j * 3 + k) - .5) * 1.1, vz = dz + (rnd(j * 5 + k) - .5) * 1.3; const l = Math.hypot(vx, vy, vz); quat.push(...turnTo(vx / l, vy / l, vz / l, rnd(j * 7 + k) * 6.283))
      const v = Math.min(1, Math.max(0, (h_ - low) / Math.max(.6, top - low))), sky = Math.min(1, Math.max(0, .10 + .50 * v + .30 * (y * .5 + .5) + .20 * (rnd(j * 13 + k) - .5))), nx = dx * .75 + ax * .45 + (rnd(j * 19 + k) - .5) * .7, ny = y * .75 + ay * .45 + .10 + (rnd(j * 23 + k) - .5) * .5, nz = dz * .75 + az * .45 + (rnd(j * 29 + k) - .5) * .7, nl = Math.hypot(nx, ny, nz) || 1; crown.push(nx / nl, ny / nl, nz / nl, sky); tone.push(X, Z, hue, rnd(j * 17 + k)) } })
  // limbs: several from the ground, leaning out to the clumps they carry
  const list = canopyTrees({ ...dsm, data: Float32Array.from(raw, (v, k) => v + dem.data[k]) }, dem, buildings, { maxTrees: 700, minHeight: 3, centre: o, radius: R * 1.35 }).filter(t => Math.max(Math.abs(t.e - o.e), Math.abs(t.n - o.n)) < R - 5)
  list.forEach((t, i) => { const X = t.e - o.e, Z = -(t.n - o.n), Y = t.ground - .15 - o.z, w = Math.max(.06, Math.min(.34, .0125 * t.height ** 1.15)), mine = puffs.filter(q => Math.hypot(q[0] - X, q[2] - Z) < Math.max(1.4, t.radius * 1.15)); if (!mine.length) return; const k = i * 7.7 + 3, m = t.height > 6 ? 7 : 4, a0 = rnd(k) * 6.28
    for (let j = 0; j < m; j++) { const a = a0 + j * 2.39996; let best = null, s = -1e9; for (const q of mine) { const v = (q[0] - X) * Math.cos(a) + (q[2] - Z) * Math.sin(a) - Math.abs(q[1] - Y - t.height * (.42 + .3 * rnd(k + j))) * .8; if (v > s) { s = v; best = q } } const c = .10 + .22 * rnd(k + j * 3), bx = X + Math.cos(a) * w * 1.3, bz = Z + Math.sin(a) * w * 1.3, mx = bx + (best[0] - bx) * (.26 + c * .5) + (rnd(k + j * 5) - .5) * .6, my = Y + (best[1] - Y) * (.40 + c * .6), mz = bz + (best[2] - bz) * (.26 + c * .5) + (rnd(k + j * 9) - .5) * .6, th = w * (.46 + .30 * rnd(k + j * 2)); wood.push(bx, Y, bz, th * 1.25, mx, my, mz, th * .74); wood.push(mx, my, mz, th * .74, best[0], best[1], best[2], th * .26) } })
  return { n: at.length / 4, count: list.length, at: new Float32Array(at), quat: new Float32Array(quat), crown: new Float32Array(crown), tone: new Float32Array(tone), wood: new Float32Array(wood) }
}

/** the trees beyond the street, from a list of clumps made beforehand: fewer leaves, and bigger ones the further off they are */
export function woods (list, o, site, most = 1e9) {
  const n = Math.min(most, list.length / 5), at = [], quat = [], crown = [], tone = [], spin = (x, y, z, s) => { let q = [-y, x, 0, 1 + z]; const l = Math.hypot(...q); q = l < 1e-5 ? [1, 0, 0, 0] : q.map(v => v / l); const a = Math.sin(s / 2), c = Math.cos(s / 2); return [q[0] * c + q[1] * a, q[1] * c - q[0] * a, q[2] * c + q[3] * a, q[3] * c - q[2] * a] }
  for (let i = 0; i < n; i++) { const X = list[i * 5] / 20, Z = list[i * 5 + 1] / 20, Y = list[i * 5 + 2] / 20 - o.z, r = list[i * 5 + 3] / 100, low = list[i * 5 + 4] / 20 - o.z, d = Math.hypot(X, Z), m = d < 200 ? 26 : d < 320 ? 15 : 9, c = r * (d < 200 ? .27 : d < 320 ? .36 : .47), k = i * 1.71 + 3, hue = rnd(Math.floor(X / 11) * 31.7 + Math.floor(Z / 11) * 17.3) * shore(site, X, Z)
    for (let j = 0; j < m; j++) { const y = 1 - 1.45 * ((j + rnd(k + j)) / m), t = j * 2.39996 + k, q = Math.sqrt(Math.max(0, 1 - y * y)), dx = Math.cos(t) * q, dz = Math.sin(t) * q, l = r * (.80 + .30 * rnd(k * 1.3 + j * 2.7)), h = Y + y * l * .92; at.push(X + dx * l, h, Z + dz * l, c * (.75 + .5 * rnd(k + j * 5.1))); let a = dx + (rnd(j + k * 3) - .5) * 1.2, b = y + .25 + (rnd(j * 3 + k) - .5), e = dz + (rnd(j * 5 + k) - .5) * 1.2; const w = Math.hypot(a, b, e) || 1; quat.push(...spin(a / w, b / w, e / w, rnd(j * 7 + k) * 6.28)); const nx = dx + (rnd(j * 19 + k) - .5) * .6, ny = y + .15 + (rnd(j * 23 + k) - .5) * .5, nz = dz + (rnd(j * 29 + k) - .5) * .6, nl = Math.hypot(nx, ny, nz) || 1, v = Math.min(1, Math.max(0, (h - low) / Math.max(1, Y + r - low))); crown.push(nx / nl, ny / nl, nz / nl, Math.min(1, .16 + .52 * v + .30 * (y * .5 + .5))); tone.push(X, Z, hue, rnd(j * 17 + k)) } }
  return { n: at.length / 4, at: new Float32Array(at), quat: new Float32Array(quat), crown: new Float32Array(crown), tone: new Float32Array(tone) }
}

/** the houses beyond the street, unpacked: each is its outline, a few points inside it, and the faces that join them up */
export function suburb (buf) {
  const v = new DataView(buf), N = v.getUint16(0, true), R = { p: [], n: [], d: [] }, W = { p: [], n: [], w: [], s: [] }, homes = []; let k = 4
  for (let h = 0; h < N; h++) { const a = v.getUint8(k), q = v.getUint8(k + 1), f = v.getUint8(k + 2), base = v.getInt16(k + 4, true) / 20; k += 6; const P = []; for (let i = 0; i < a; i++, k += 6) P.push([v.getInt16(k, true) / 20, v.getInt16(k + 2, true) / 20, v.getInt16(k + 4, true) / 20]); homes.push({ rings: [[...P.slice(0, q), P[0]].map(p => [p[0], p[2]])] })
    for (let i = 0; i < f; i++) { const [A, B, C] = [0, 1, 2].map(j => P[v.getUint8(k + i * 3 + j)]), u = B.map((c, j) => c - A[j]), w = C.map((c, j) => c - A[j]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map(c => c / l * (n[1] < 0 ? -1 : 1)); const g = Math.hypot(n[0], n[2]); for (const p of [A, B, C]) { R.p.push(...p); R.n.push(...n); R.d.push(g > .06 ? -n[0] / g : 0, g > .06 ? -n[2] / g : 1, g > .06 ? 1 : 0, 256 + h) } } k += f * 3 + (f * 3) % 2
    let area = 0; for (let i = 0; i < q; i++) { const A = P[i], B = P[(i + 1) % q]; area += A[0] * B[2] - B[0] * A[2] } const side = area > 0 ? 1 : -1, seed = rnd(h * 3.3 + 1)
    for (let i = 0; i < q; i++) { const A = P[i], B = P[(i + 1) % q], x = B[0] - A[0], z = B[2] - A[2], l = Math.hypot(x, z); if (l < .3) continue; const n = [z / l * side, 0, -x / l * side], T = [A[0] - n[0] * .35, A[1] - .06, A[2] - n[2] * .35], U = [B[0] - n[0] * .35, B[1] - .06, B[2] - n[2] * .35], D = [T[0], base, T[2]], E = [U[0], base, U[2]], s = rnd(h * 7.7 + i * 3.1); for (const [p, t, top] of [[D, 0, T[1]], [E, l, U[1]], [U, l, U[1]], [D, 0, T[1]], [U, l, U[1]], [T, 0, T[1]]]) { W.p.push(...p); W.n.push(...n); W.w.push(t, l, base, top); W.s.push(seed, s) } } }
  const f = a => new Float32Array(a); return { homes, roofs: { p: f(R.p), n: f(R.n), d: f(R.d) }, walls: { p: f(W.p), n: f(W.n), w: f(W.w), s: f(W.s) } }
}

/** the panels: where each lies and which way it is turned */
export function panels (plan, o) {
  const n = plan.panels.length, at = new Float32Array(n * 4), quat = new Float32Array(n * 4)
  plan.panels.forEach((p, i) => { const a = p.azimuth * Math.PI / 180, Y = [p.normal[0], p.normal[2], -p.normal[1]]; let X = [Math.cos(a), 0, Math.sin(a)]; const cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], un = v => { const l = Math.hypot(...v); return v.map(c => c / l) }; let Z = un(cr(X, Y)); X = un(cr(Y, Z)); if (p.landscape) { const t = X; X = Z; Z = t.map(c => -c) }
    const [m00, m10, m20] = X, [m01, m11, m21] = Y, [m02, m12, m22] = Z, tr = m00 + m11 + m22; let q
    if (tr > 0) { const s = .5 / Math.sqrt(tr + 1); q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, .25 / s] } else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); q = [.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s] } else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); q = [(m01 + m10) / s, .25 * s, (m12 + m21) / s, (m02 - m20) / s] } else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); q = [(m02 + m20) / s, (m12 + m21) / s, .25 * s, (m10 - m01) / s] }
    at.set([p.e - o.e, p.z - o.z + .0175, -(p.n - o.n), 1], i * 4); quat.set(q, i * 4) })
  return { n, at, quat, w: PANEL.w, l: PANEL.l }
}

/** all of it */
export function shape (site, plan, { R, budget } = {}) { const r = Math.min(R || 200, Math.floor(site.dsm.n / 2) - 2), o = origin(site); const sky = skyMap(site, o, r); return { o, R: r, tops: sky.tops, high: sky.high, ground: ground(site, o, r), sky: { n: sky.n, data: sky.data }, ...buildings(site, plan, o, r), trees: trees(site, o, r, budget), panels: panels(plan, o) } }
/** only what changes when another roof is chosen on the same street */
export function reshape (site, plan, o, R) { return { ...buildings(site, plan, o, R), panels: panels(plan, o) } }

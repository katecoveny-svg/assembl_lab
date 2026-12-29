// roof-solar · the reading and the sums, off to one side so that the picture never stops: a place's heights, outlines and sunlight from open sources (site.mjs),
// its roof and a year of sun (plan.mjs), and the shapes to draw (shapes.mjs)
import { loadSite, pickBuilding } from './site.mjs'
import { analyse } from './plan.mjs'
import { shape, reshape, woods, suburb } from './shapes.mjs'
let site = null, o = null, R = 0, far = null
const got = async (u, n = 0) => { try { const x = await fetch(u, n ? { cache: 'reload' } : {}); if (x.ok) return x; throw new Error('The example could not be read.') } catch (e) { if (n > 3) throw e; await new Promise(k => setTimeout(k, 500 * 2 ** n)); return got(u, n + 1) } }
const grid = g => { const d = new Float32Array(g.n * g.n); let v = 0; for (let i = 0; i < d.length; i++) { const q = g.d[i]; if (q === null) { d[i] = NaN; continue } v += q; d[i] = v / 100 } return { n: g.n, originE: g.originE, originN: g.originN, data: d } }
// nobody would put one panel up on its own, so any that has not two others beside it comes off
const neat = plan => { for (let k = 0; k < 2; k++) { const by = p => plan.panels.filter(q => q !== p && q.plane === p.plane && Math.hypot(q.e - p.e, q.n - p.n) < 1.95).length, n = {}; for (const p of plan.panels) n[p.plane] = (n[p.plane] || 0) + 1; plan.panels = plan.panels.filter(p => n[p.plane] < 8 || by(p) > 1) } plan.monthly = plan.monthly.map((_, m) => plan.panels.reduce((s, p) => s + p.year.monthly[m], 0)); return plan }
// what is a plant: tall, and green or dark in the photograph. Without a photograph anything taller than a car will do
let colours = null, seen_ = () => {}
const plants = (site, c) => { const { dsm, dem } = site, N = dsm.n, m = new Uint8Array(N * N); let tall = 0, yes = 0, d = c?.data, n = c?.n
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, h = dsm.data[k] - dem.data[k]; if (!(h > 1)) continue; if (!d) { m[k] = h > 2.3 ? 1 : 0; continue } const x = Math.floor((dsm.originE + i - c.at.e + c.half) / (2 * c.half) * n), y = Math.floor((c.at.n + c.half - dsm.originN + j) / (2 * c.half) * n); if (x < 2 || y < 2 || x >= n - 2 || y >= n - 2) { m[k] = h > 2.3 ? 1 : 0; continue } let r = 0, g = 0, b = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const o = ((y + v) * n + x + u) * 4; r += d[o]; g += d[o + 1]; b += d[o + 2] } r /= 9; g /= 9; b /= 9; const q = .3 * r + .6 * g + .1 * b, green = g >= r * 1.005 && g > b && q < 130, dark = h > 2.6 && g >= r * .955 && g > b * .97 && q < 125; m[k] = green || dark ? 1 : 0; if (h > 4) { tall++; yes += m[k] } }
  return m }
const short = plan => ({ totals: plan.totals, monthly: plan.monthly, bounds: plan.bounds, tilt: plan.best.tilt, planes: plan.planes.map(p => ({ pitch: p.pitch, azimuth: p.azimuth, area: p.areaRoofM2, n: p.panels.length })), panels: plan.panels.map(p => ({ e: p.e, n: p.n, z: p.z, normal: p.normal, plane: p.plane, kwh: p.year.kwh, monthly: p.year.monthly })) })
const about = s => ({ point: s.point, survey: s.surface?.values?.survey ?? s.survey, climate: { version: s.climate.version, period: s.climate.period, accessed: s.climate.accessed }, outlinesAsOf: s.outlinesAsOf, sun: s.sun, tones: s.tones, coast: s.coast, homes: s.buildings.map(b => ({ rings: b.rings.map(r => r.map(([e, n]) => [e - s.point.e, s.point.n - n])) })), chosen: s.buildings.indexOf(s.chosen) })
const moved = x => { const t = []; const go = v => { if (!v || typeof v !== 'object') return; if (ArrayBuffer.isView(v)) t.push(v.buffer); else Object.values(v).forEach(go) }; go(x); return [...new Set(t)] }
self.onmessage = async ({ data: q }) => {
  if (q.kind === 'colours') { colours = q; return seen_() }
  const say = text => self.postMessage({ id: q.id, say: text })
  try {
    if (q.kind === 'home') { const [r, w] = await Promise.all([got(q.url), got(q.woods).then(x => x.arrayBuffer())]); far = new Int16Array(w); const j = await r.json(); site = { ...j, dsm: grid(j.dsm), dem: grid(j.dem), chosen: j.buildings[j.chosen] }; if (j.plants) { const m = new Uint8Array(site.dsm.n ** 2); let k = 0, v = 0; for (const c of j.plants) { m.fill(v, k, k += c); v ^= 1 } site.plants = m } }
    if (q.kind === 'place') { const photo = new Promise(ok => { seen_ = () => ok(colours); setTimeout(() => ok(null), 12000) }); site = await loadSite(q.lat, q.lon, { radius: q.radius || 100, onStage: () => {} , fetch: (...a) => { say('Reading your street'); return fetch(...a) } }); if (!site.chosen) throw new Error('There’s no building on the map within 40 m of that address.'); site.plants = plants(site, await photo) }
    if (q.kind === 'suburb') { const d = suburb(await got(q.url).then(x => x.arrayBuffer())); return self.postMessage({ id: q.id, done: d }, moved(d)) }
    if (q.kind === 'roof') { site.chosen = q.at != null ? site.buildings[q.at] : pickBuilding(site.buildings, site.point.e + q.x, site.point.n - q.z, 1)?.building; if (!site.chosen) throw new Error('There’s no roof there.') }
    say('Following the sun for a year')
    const plan = neat(await analyse({ dsm: site.dsm, point: site.point, climate: site.climate, rings: site.chosen.rings })); let out
    if (q.kind === 'roof') out = reshape(site, plan, o, R); else { out = shape(site, plan, { R: q.R, budget: q.budget }); o = out.o; R = out.R; if (q.kind === 'home') out.woods = woods(far, o, site, q.most) }
    self.postMessage({ id: q.id, done: { kind: q.kind, shapes: out, plan: short(plan), about: about(site) } }, moved(out))
  } catch (e) { self.postMessage({ id: q.id, fail: e instanceof TypeError ? 'The map data didn’t answer. Try again in a minute.' : String(e.message || e) }) }
}

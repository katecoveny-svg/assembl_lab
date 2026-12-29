// roof-solar · the shapes the live scene is drawn from (shapes.mjs) and the example it opens on. The small street is invented; the example's files are the real ones.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { shape, suburb, woods, origin } from '../../roof-solar/shapes.mjs'
import { inRings } from '../../roof-solar/roof.mjs'
const at = p => new URL('../../roof-solar/' + p, import.meta.url), read = p => fs.readFileSync(at(p)), N = 61, E = 1000, Q = 2000
const grid = f => ({ n: N, originE: E - 30, originN: Q + 30, data: Float32Array.from({ length: N * N }, (_, k) => f(k % N - 30, 30 - Math.floor(k / N))) }), rings = [[[E - 5, Q - 4], [E + 5, Q - 4], [E + 5, Q + 4], [E - 5, Q + 4], [E - 5, Q - 4]]]
const tree = (x, y) => Math.hypot(x - 18, y - 12) < 4.2, car = (x, y) => Math.abs(x + 18) < 2.5 && Math.abs(y + 12) < 1.5, ground = x => 10 + x * .02, dem = grid(x => ground(x)), dsm = grid((x, y) => ground(x) + (Math.abs(x) <= 5 && Math.abs(y) <= 4 ? 5 - Math.abs(y) * .4 : tree(x, y) ? 7 : car(x, y) ? 1.6 : 0))
const site = plants => ({ point: { e: E, n: Q }, dem, dsm, buildings: [{ id: 1, rings }], chosen: null, plants }), plan = { panels: [], planes: [] }, fine = a => a.every(Number.isFinite)

test('a street: every number is a number, the house stands on the ground, and the leaves are where the laser saw a tree', () => {
  const marks = new Uint8Array(N * N).map((_, k) => tree(k % N - 30, 30 - Math.floor(k / N)) ? 1 : 0), s = shape(site(marks), plan, { R: 28, budget: 4000 })
  for (const a of [s.ground.pos, s.ground.nor, s.roofs.p, s.walls.p, s.walls.w, s.edge.p, s.trees.at, s.trees.quat, s.trees.crown, s.trees.wood]) assert.ok(a.length && fine(a))
  assert.ok(s.trees.n > 300 && s.trees.n < 6000, String(s.trees.n)); for (let i = 0; i < s.trees.n; i++) { const [x, y, z] = s.trees.at.subarray(i * 4, i * 4 + 3); assert.ok(Math.hypot(x - 18, -z - 12) < 7.5, `a leaf at ${x} ${z}`); assert.ok(y > -1 && y < 9.5, `a leaf ${y} up`) }
  let top = -9, low = 9; for (let i = 1; i < s.walls.p.length; i += 3) { top = Math.max(top, s.walls.p[i]); low = Math.min(low, s.walls.p[i]) } assert.ok(low < 0 && low > -1 && top > 2.5 && top < 5.2, `${low} ${top}`)
})
test('a parked car is not a bush when the photograph says it is not a plant', () => {
  const none = shape(site(new Uint8Array(N * N)), plan, { R: 28, budget: 4000 }); assert.equal(none.trees.n, 0)
})
test('the example: the far houses unpack, look up, and fit the colour table', () => {
  const b = read('light/houses.bin'), s = suburb(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); assert.ok(s.homes.length > 600 && s.homes.length <= 768); assert.ok(fine(s.roofs.p) && fine(s.walls.p) && fine(s.walls.n))
  for (let i = 1; i < s.roofs.n.length; i += 9) assert.ok(s.roofs.n[i] >= 0); for (let i = 3; i < s.roofs.d.length; i += 4) assert.ok(s.roofs.d[i] >= 256 && s.roofs.d[i] < 1024); for (let i = 0; i < s.roofs.p.length; i += 3) assert.ok(Math.abs(s.roofs.p[i]) < 660 && Math.abs(s.roofs.p[i + 2]) < 660)
})
test('the example: cars stand on the road and not in a building, and the trees beyond the street stay beyond it', () => {
  const home = JSON.parse(read('light/home.json')), t = JSON.parse(read('light/things.json')), { e, n } = home.point; assert.ok(t.cars.length > 80)
  for (const [x, z] of [...t.cars, ...t.boats]) assert.ok(!home.buildings.some(b => inRings(e + x, n - z, b.rings)), `something parked in a building at ${x} ${z}`)
  const w = read('light/woods.bin'), list = new Int16Array(w.buffer.slice(w.byteOffset, w.byteOffset + w.length)), o = { z: 5 }, a = woods(list, o, { coast: home.coast }, 500); assert.equal(a.at.length, a.n * 4); assert.ok(fine(a.at) && fine(a.quat)); for (let i = 0; i < list.length; i += 5) assert.ok(Math.max(Math.abs(list[i]), Math.abs(list[i + 1])) / 20 >= 119, 'a tree drawn twice')
  assert.equal(home.tones.length, home.buildings.length); assert.ok(home.plants.reduce((s, v) => s + v, 0) <= home.dsm.n ** 2)
})
test('the page: one line, sources behind the number, old links still answered, light files', () => {
  const page = read('index.html').toString(), re = page.match(/if\((\/.*?\/)\.test\(location\.search\)\)/)[1], old = new RegExp(re.slice(1, -1)); for (const q of ['?study=pavilion&studyHour=14&tier=low', '?view=plate', '?hero=1']) assert.ok(old.test(q), q); for (const q of ['', '?lat=-36.8&lon=174.8', '?debug=1']) assert.ok(!old.test(q), q)
  const body = page.replace(/<aside[\s\S]*<\/aside>/, '').replace(/<script[\s\S]*?<\/script>|<head>[\s\S]*<\/head>|<noscript>[\s\S]*<\/noscript>|<[^>]+>/g, ' ').split(/\s+/).filter(Boolean); assert.ok(body.length < 14, body.join(' ')); assert.match(page, /CC BY 4\.0/); assert.match(page, /NASA/); assert.match(page, /estimate, not a quote/); assert.match(page, /classic\.html#method/); assert.match(read('classic.html').toString(), /id="method"/)
  let sum = 0; for (const f of fs.readdirSync(at('light'))) sum += fs.statSync(at('light/' + f)).size; assert.ok(sum < 1.45e6, `light files ${sum}`)
  for (const [f, most] of [['media/open-wide.webp', 4.2e5], ['media/open-tall.webp', 3.6e5], ['media/share.jpg', 3e5]]) { const s = fs.statSync(at(f)).size; assert.ok(s > 2e4 && s < most, `${f} ${s}`) }
})

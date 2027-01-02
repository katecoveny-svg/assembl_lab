import test from 'node:test'
import assert from 'node:assert/strict'
import { line } from '../../functions/api/plant-prices.js'
import { stock, shells } from '../../garden/stock.mjs'
import { defaults, preferences } from '../../garden/src/choices.js'
import { readBook, schedule, sumCents, priceText, csv } from '../../garden/src/estimate.mjs'

const now = Date.parse('2027-01-02T02:00:00Z')
const guide = readBook(null, now)
const count = { plants: { manuka: 8 }, bed: 7.05, pavers: 21, pool: 5 }

test('only verified retailer products carry their availability and online limits', () => {
  const p = stock.mamaku
  const f = { id: p.id, sku: p.sku, name: 'Cyathea medullaris', permalink: p.url, type: 'simple',
    prices: { price: '5995', currency_code: 'NZD', currency_minor_unit: 2 }, add_to_cart: { maximum: 2 } }
  assert.deepEqual(line(f, p), { cents: 5995, stock: 'unknown', maximum: 2 })
  assert.equal(line({ ...f, permalink: p.url + 'elsewhere' }, p), null)
  assert.equal(priceText(line(f, p), 2), '')
  assert.match(priceText(line(f, p), 3), /limit 2/)
  assert.match(priceText(line({ ...f, is_in_stock: false }, p)), /Out of stock/)
  assert.match(priceText(line({ ...f, is_on_backorder: true }, p)), /backorder/)
})

test('partial prices keep independent guide dates and reject malformed or stale input', () => {
  const data = { checked: now, items: { carex: { cents: 750 }, manuka: { cents: '3995' } },
    pools: { 5: 3000000 }, poolAsOf: now - 21600001 }
  const b = readBook(data, now)
  assert.equal(b.carex.each, 750)
  assert.equal(b.carex.source, 'Feed')
  assert.deepEqual(b.manuka, guide.manuka)
  assert.deepEqual(b.fern, guide.fern)
  assert.deepEqual(b.pool5, guide.pool5)
  assert.equal(readBook({ ...data, poolAsOf: now }, now).pool5.each, 3000000)
  assert.deepEqual(readBook(data, now + 86400001), guide)
  for (const cents of [null, -1, 0, 1.5, 1e9, Infinity]) {
    assert.deepEqual(readBook({ checked: now, items: { carex: { cents } } }, now), guide)
  }
})

test('a design converts surface, depth and spare percentage into purchase quantities', () => {
  const prefs = { ...defaults(), paving: 'limestone', spare: 10, kit: true, extra: 220000 }
  const rows = schedule(count, guide, prefs)
  assert.deepEqual(rows.map(r => [r.k, r.n]), [['manuka', 8], ['bark', 1], ['limestone', 12], ['pool5', 1], ['kit', 1], ['extra', 1]])
  assert.equal(sumCents(rows), 3956000)
  assert.match(rows[2].detail, /7.56 m².*24 ordered/)
  const file = csv(rows)
  assert.ok(file.startsWith('\uFEFF"Item"'))
  for (const text of ['"Mānuka, Electric Red"', stock.manuka.sku, '39560.00', 'https://www.tiledepot.co.nz/', 'excluded']) assert.ok(file.includes(text))
})

test('mulch and paving round once per order, with no charge for absent materials', () => {
  const order = (bed, pavers, changes = {}) => schedule({ plants: {}, bed, pavers }, guide, { ...defaults(), ...changes }).map(r => r.n)
  assert.deepEqual(order(0, 0, { kit: true }), [])
  assert.deepEqual(order(20, 3, { depth: 50 }), [1, 3])
  assert.deepEqual(order(20.01, 3, { depth: 50, paving: 'charcoal' }), [2, 2])
  assert.deepEqual(order(0, 20, { spare: 5 }), [21])
  assert.deepEqual(order(0, 20, { spare: 10, paving: 'limestone' }), [11])
})

test('all five shells exclude equipment until selected and user amounts stay separate', () => {
  for (const [length, cents] of Object.entries(shells)) {
    const design = { plants: {}, pool: +length }
    assert.equal(sumCents(schedule(design, guide, defaults())), cents)
    assert.equal(sumCents(schedule(design, guide, { ...defaults(), kit: true, extra: 123 })), cents + 600123)
  }
  assert.deepEqual(preferences({ paving: 'constructor', finish: 'other', spare: -1, depth: 7, kit: 'yes', extra: -10 }), defaults())
})

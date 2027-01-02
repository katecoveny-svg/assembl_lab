// The scene works in metres. Supplier prices and all monetary arithmetic
// use integer NZ cents. Each line owns its source, pack and retrieval date.
import { stock, shells, shellFrom, READ } from '../stock.mjs'

const depot = 'https://www.tiledepot.co.nz/browse/2cm-'
export const tiles = {
  limestone: { name: 'French Limestone Ivory', url: depot + 'french-limestone-ivory-600-x-600' },
  charcoal: { name: 'Sandstone Charcoal', url: depot + 'sandstone-charcoal-paver-600-x-600' }
}
const poolSite = 'https://www.thermasplash.co.nz/our-pools'
const format = new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', day: 'numeric', month: 'short', year: 'numeric' })
const nzDate = value => format.format(new Date(value))
export const money = c => '$' + (c / 100).toLocaleString('en-NZ', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })
export const priceText = (row, qty = 1) => {
  if (row.stock === 'out') return 'Out of stock'
  if (row.stock === 'back') return 'On backorder'
  if (row.maximum && qty > row.maximum) return 'Online limit ' + row.maximum + ' · confirm supply'
  return ''
}
const recent = (value, now, limit) => Number.isSafeInteger(value) && value <= now + 60000 && now - value <= limit
const valid = (v, ref) => Number.isSafeInteger(v) && v >= ref / 4 && v <= ref * 4
export function readBook (data, now = Date.now()) {
  const checked = recent(data?.checked, now, 86400000)
  const saved = { source: 'Guide', date: nzDate(READ) }
  const items = {}
  for (const [key, p] of Object.entries(stock)) {
    const r = data?.items?.[key]
    const base = { name: p.name, size: p.pot, sku: p.sku, from: p.from, url: p.url }
    items[key] = checked && valid(r?.cents, p.cents)
      ? { ...base, each: r.cents, source: 'Feed', date: nzDate(data.checked), stock: r.stock, maximum: Number.isSafeInteger(r.maximum) && r.maximum > 0 ? r.maximum : null }
      : { ...base, each: p.cents, ...saved }
  }
  for (const [k, t] of Object.entries(tiles)) items[k] = { ...t, each: 7920, size: 'Porcelain · 600 × 600 × 20 mm', from: 'Tile Depot', ...saved }
  for (const [length, cents] of Object.entries(shells)) {
    const v = data?.pools?.[length]
    const use = checked && recent(data.poolAsOf, now, 6 * 3600000) && valid(v, cents)
    items['pool' + length] = { name: 'Pool shell · ' + length + ' × 3 m', from: shellFrom, url: poolSite, each: use ? v : cents,
      ...(use ? { source: 'Feed', date: nzDate(data.poolAsOf) } : saved) }
  }
  items.kit = { name: 'Pool installation kit', from: shellFrom, url: poolSite, each: 600000, ...saved }
  return items
}
export function schedule (c, items, prefs) {
  const rows = []
  const append = (key, n, unit, detail = '') => {
    const p = items[key], each = p.each
    rows.push({ ...p, k: key, n, unit, detail, cents: Math.round(n * each), warning: priceText(p, n) })
  }
  for (const [k, n] of Object.entries(c.plants)) if (n > 0) append(k, n, 'plant')
  rows.sort((a, b) => b.cents - a.cents)
  if (c.bed > 0) {
    const volume = c.bed * prefs.depth / 1000
    append('bark', Math.ceil(volume - 1e-9), 'm³', c.bed.toFixed(2) + ' m² × ' + prefs.depth + ' mm · ' + volume.toFixed(2) + ' m³ required, rounded up to whole m³')
  }
  if (c.pavers) {
    const key = prefs.paving, boxes = Object.hasOwn(tiles, key)
    const need = Math.ceil(c.pavers * (100 + prefs.spare) / 100)
    const quantity = boxes ? Math.ceil(need / 2) : need
    append(boxes ? key : 'paver', quantity, boxes ? 'box' : 'paver',
      c.pavers + ' laid · ' + (c.pavers * .36).toFixed(2) + ' m²' + (prefs.spare ? ' + ' + prefs.spare + '% spare' : '') +
        (boxes ? ' · 2 per box, ' + quantity * 2 + ' ordered' : ' · 600 × 600 mm'))
  }
  if (c.pool) {
    append('pool' + c.pool, 1, 'shell', 'Indicative size comparison · ' + (3 * c.pool) + ' m²')
    if (prefs.kit) append('kit', 1, 'kit', 'Excludes installation labour')
  }
  if (prefs.extra > 0) rows.push({ k: 'extra', name: 'Project allowance', source: 'Your amount', from: '', date: '', each: prefs.extra, cents: prefs.extra, n: 1, unit: 'allowance', detail: 'Labour, freight or other costs' })
  return rows
}
export const sumCents = rows => rows.reduce((sum, row) => sum + row.cents, 0)
export const scope = 'Indicative NZD supply prices. Check stock, local rates and GST with suppliers. Delivery, labour, groundworks, paving base, pool surrounds, barriers, services and consents are excluded unless allowed for separately.'
export function csv (rows) {
  const out = [['Item', 'Size', 'SKU', 'Quantity', 'Unit', 'Unit NZD', 'Subtotal NZD', 'Supplier', 'Source', 'Date', 'Supply notes', 'Calculation', 'Product URL']]
  for (const r of rows) out.push([r.name, r.size, r.sku, r.n, r.unit, (r.each / 100).toFixed(2), (r.cents / 100).toFixed(2), r.from, r.source, r.date, r.warning, r.detail, r.url])
  out.push(['Estimated total', '', '', '', '', '', (sumCents(rows) / 100).toFixed(2)], [scope])
  return '\uFEFF' + out.map(line => line.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n')
}

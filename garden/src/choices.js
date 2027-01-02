// The picker uses the same IDs as the planting geometry and estimate.
import { stock, shells } from '../stock.mjs'
import { money, priceText, scope, csv, sumCents } from './estimate.mjs'

const $ = id => document.getElementById(id)
const groups = {
  flowers: ['Flowers & shrubs', 'forget', 'libertia', 'daisy', 'hebe', 'manuka'],
  ferns: ['Ferns & groundcovers', 'fern', 'rengarenga', 'coprosma'],
  flax: ['Flax', 'wharariki', 'purple'],
  grasses: ['Grasses & rushes', 'carex', 'tussock', 'oioi', 'toetoe'],
  trees: ['Trees', 'pohutukawa', 'kowhai', 'mamaku', 'nikau', 'tikouka']
}
const surfaces = { sandstone: ['Natural sandstone', '#c8a980'], limestone: ['Ivory limestone', '#e2d8c1'], charcoal: ['Charcoal', '#494a4e'] }
const colours = { blue: ['Pool blue', '#78b6ca'], pumice: ['Pumice', '#c3c5ba'], storm: ['Storm grey', '#666e73'] }
const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const el = (tag, text) => { const v = document.createElement(tag); v.textContent = text; return v }
const select = (b, checked) => b.setAttribute('aria-pressed', String(checked))
const swatch = color => { const v = el('i', ''); v.style.backgroundColor = color; return v }
const set = (element, text) => { if (element.textContent !== text) element.textContent = text }
const ref = row => row.source + ' · ' + row.date
export const defaults = () => ({ paving: 'sandstone', finish: 'blue', depth: 75, spare: 0, kit: false, extra: 0 })
export function preferences (raw) {
  const p = defaults()
  if (!raw) return p
  if (Object.hasOwn(surfaces, raw.paving)) p.paving = raw.paving
  if (Object.hasOwn(colours, raw.finish)) p.finish = raw.finish
  if ([50, 75, 100].includes(raw.depth)) p.depth = raw.depth
  if ([0, 5, 10, 15].includes(raw.spare)) p.spare = raw.spare
  if (Number.isSafeInteger(raw.extra) && raw.extra >= 0 && raw.extra <= 1e9) p.extra = raw.extra
  p.kit = raw.kit === true
  return p
}

export function choices (api) {
  const dlg = $('options'), button = $('configure'), query = $('query'), varieties = $('varieties')
  const length = $('length'), orientation = $('orientation'), coloursBox = $('colours')
  let finish = 'blue'
  const chip = () => {
    const { tool, tree, species, prefs, long, across } = api.current()
    button.hidden = tool === 'rub'
    if (button.hidden) return
    const key = tool === 'trees' ? tree : species
    const price = k => money(api.book()[k].each)
    const text = tool === 'pool' ? long + ' × 3 m · ' + (across ? 'Across' : 'Along') + ' · Pool options'
      : tool === 'paving' ? surfaces[prefs.paving][0] + ' · Paving options'
        : key ? stock[key].name + ' · ' + price(key) : 'Choose individual plants'
    set(button.firstElementChild, text)
  }
  const choose = (box, label, value, detail, checked, go, colour) => {
    const b = el('button', ''), name = el('span', label)
    if (colour) name.prepend(swatch(colour))
    b.type = 'button'
    b.append(name, el('b', value), el('small', detail))
    select(b, checked)
    b.addEventListener('click', () => { go(); dlg.close() })
    box.append(b)
  }
  const plants = () => {
    const { tool, tree, species } = api.current()
    const search = fold(query.value.trim())
    varieties.replaceChildren()
    if (!search && tool !== 'trees') choose(varieties, 'Mixed planting', '', 'Paint a bed with the current mix', !species, () => api.pick(tool))
    for (const group of [tool, ...Object.keys(groups).filter(g => g !== tool)]) {
      const [title, ...all] = groups[group]
      const ids = all.filter(k => fold([stock[k].name, stock[k].match, stock[k].sku, title, k].join(' ')).includes(search))
      if (!ids.length) continue
      varieties.append(el('h3', title))
      for (const k of ids) {
        const p = api.book()[k]
        choose(varieties, p.name, money(p.each), [p.size || 'Size unlisted', ref(p), priceText(p)].filter(Boolean).join(' · '),
          (tool === 'trees' ? tree : species) === k, () => api.pick(group, k))
      }
    }
    if (!varieties.children.length) varieties.append(el('p', 'No matching plants. Try a common or botanical name.'))
  }
  const stones = () => {
    const box = $('stones')
    box.replaceChildren()
    for (const [k, [label, color]] of Object.entries(surfaces)) {
      const p = api.book()[k === 'sandstone' ? 'paver' : k]
      choose(box, label, money(p.each), (k === 'sandstone' ? 'Per paver' : 'Porcelain · box of two') + ' · ' + p.from + ' · ' + ref(p),
        api.current().prefs.paving === k, () => api.surface(k), color)
    }
  }
  const shell = () => {
    const p = api.book()['pool' + length.value]
    set($('shell-price'), money(p.each) + ' · ' + p.from + ' · ' + ref(p))
    orientation.disabled = length.value === '3'
  }
  for (const n of Object.keys(shells)) {
    const option = el('option', n + ' × 3 m')
    option.value = n
    length.append(option)
  }
  for (const [key, [label, color]] of Object.entries(colours)) {
    const b = el('button', label)
    b.type = 'button'; b.prepend(swatch(color)); b.dataset.finish = key
    b.addEventListener('click', () => { finish = key; for (const r of coloursBox.children) select(r, b === r) })
    coloursBox.append(b)
  }
  length.addEventListener('change', shell)
  $('pool-options').addEventListener('submit', e => {
    e.preventDefault()
    if (api.pool(+length.value, orientation.value === 'wide', finish)) dlg.close()
    else set($('shell-price'), 'There isn’t room here. Move the pool first.')
  })
  $('remove-pool').addEventListener('click', () => { api.remove(); dlg.close() })
  query.addEventListener('input', plants)
  const refresh = () => {
    chip()
    if (!dlg.open) return
    const t = api.current().tool
    if (t === 'paving') stones()
    else if (t === 'pool') shell()
    else plants()
  }
  button.addEventListener('click', () => {
    api.interact()
    const { tool, prefs, long, across, placed } = api.current()
    const paving = tool === 'paving', pool = tool === 'pool'
    $('option-title').textContent = paving ? 'Paving finishes' : pool ? 'Pool options' : 'Choose plants'
    $('catalogue').hidden = paving || pool
    $('surfaces').hidden = !paving
    $('pool-options').hidden = !pool
    if (pool) {
      length.value = long; orientation.value = across ? 'wide' : 'deep'; finish = prefs.finish
      for (const b of coloursBox.children) select(b, b.dataset.finish === finish)
      $('apply-pool').textContent = placed ? 'Update pool' : 'Choose pool'
      $('remove-pool').hidden = !placed
    } else query.value = ''
    dlg.showModal()
    refresh()
    dlg.scrollTop = 0
  })
  dlg.addEventListener('click', e => {
    if (e.target === dlg) {
      const r = dlg.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close()
    }
  })
  $('dismiss').addEventListener('click', () => dlg.close())
  // Only numbers and fixed catalogue IDs are stored, on this device.
  for (const k of ['extra', 'kit', 'depth', 'spare']) $(k).addEventListener('change', () => {
    const input = $(k)
    if (!input.validity.valid) { input.reportValidity(); return }
    const value = k === 'kit' ? input.checked : k === 'extra' ? Math.round(Number(input.value) * 100) : Number(input.value)
    api.allow(k, value)
  })
  $('export').addEventListener('click', () => {
    if (!$('extra').reportValidity()) return
    const data = csv(api.rows())
    const a = el('a', '')
    a.download = 'assembl-garden-estimate.csv'
    a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }))
    document.body.append(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  })
  const bill = (rows, prefs, count) => {
    set($('cost'), 'NZ' + money(sumCents(rows)))
    $('export').disabled = !rows.length
    const n = Object.values(count.plants).reduce((a, b) => a + b, 0)
    set($('coverage'), [n + (n === 1 ? ' plant' : ' plants'), count.bed.toFixed(1) + ' m² of beds', (count.pavers * .36).toFixed(1) + ' m² paved'].join(' · '))
    for (const k of ['extra', 'depth', 'spare']) if (document.activeElement !== $(k)) $(k).value = k === 'extra' ? prefs.extra / 100 || '' : prefs[k]
    $('kit-label').hidden = !count.pool
    $('kit').checked = prefs.kit
    const parts = rows.map(r => {
      const li = el('li', ''), title = el(r.url ? 'a' : 'strong', r.name)
      if (r.url) { title.href = r.url; title.target = '_blank'; title.rel = 'noopener noreferrer' }
      li.append(title, el('b', money(r.cents)))
      const unit = r.unit === 'box' && r.n > 1 ? 'boxes' : r.n > 1 && ['paver', 'plant'].includes(r.unit) ? r.unit + 's' : r.unit
      li.append(el('span', [r.n + ' ' + unit + ' × ' + money(r.each), r.size].filter(Boolean).join(' · ')))
      if (r.detail) li.append(el('span', r.detail))
      if (r.from) li.append(el('span', r.from + ' · ' + ref(r)))
      if (r.warning) { const warn = el('span', r.warning); warn.className = 'warning'; li.append(warn) }
      return li
    })
    $('list').replaceChildren(...(parts.length ? parts : [el('li', 'Choose a plant or material to begin.')]))
    set($('note'), 'Feed prices come from supplier listings. Guide prices use a saved listing. ' + scope + ' Plant growth and flowering are illustrative.')
  }
  return { refresh, bill, chip }
}

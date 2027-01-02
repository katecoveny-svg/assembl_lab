// Playable ad: photos in, a touchable ad out. ad.mjs writes the ad; the one on the screen is the one in the download. Nothing leaves the browser.
import { quiet } from '/shared/quiet/quiet.mjs?v=2'
import { ad, zip, SIZES, LIMIT, address } from '/playable-ad/ad.mjs?v=2'
import { find, fitted, steady, relit, shapeOf, colourIn } from '/playable-ad/shape.mjs?v=1'
const $ = id => document.getElementById(id), hold = $('hold'), stage = $('stage'), MOST = 6
const BOAT = [['Pearl', '#efe9e0', 'pearl'], ['Pōhutukawa', '#b3202b', 'red'], ['Midnight', '#16283c', 'midnight'], ['Deep jade', '#0c5b56', 'jade'], ['Kauri bronze', '#a27a58', 'bronze']]
// Her outline comes with her: she is a 3D model, so it is exact. Anyone else's is worked out from their photos (shape.mjs).
const OUTLINE = { bounds: [.1275, .5217, .8975, .7561], pop: true, lined: true }, phone = matchMedia('(max-width:860px)').matches
let shades = [], size = phone ? 'phone' : 'half', made = null, turn = 0, timer = 0, drawn = null, found = null
quiet({ name: 'Playable ad', more: ['#more'] })
const node = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e }
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That picture could not be opened')); i.src = src })
async function boat () {
  const [list, shape, plate] = await Promise.all([Promise.all(BOAT.map(async ([name, colour, f]) => ({ name, colour, mine: false, img: await load('/playable-ad/img/boat-' + f + '.jpg?v=2') }))), load('/playable-ad/img/boat-shape.png?v=2'), load('/playable-ad/img/boat-plate.jpg?v=2')]); shades = list; drawn = { ...OUTLINE, shape, plate }; found = null; $('reset').hidden = true; rows(); make()
}
/** the colour of the thing in the middle of the photo */
function colourOf (img) {
  const c = node('canvas', { width: 24, height: 24 }), g = c.getContext('2d', { willReadFrequently: true }), w = img.naturalWidth, h = img.naturalHeight; g.drawImage(img, w * .3, h * .35, w * .4, h * .35, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data, n = [0, 0, 0, 0]
  for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), k = .15 + (hi - Math.min(d[i], d[i + 1], d[i + 2])) / (hi + 1); for (let j = 0; j < 3; j++) n[j] += d[i + j] * k; n[3] += k } return '#' + n.slice(0, 3).map(x => Math.round(x / n[3]).toString(16).padStart(2, '0')).join('')
}
const named = f => f.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 24)
async function add (files) {
  const list = [...files].filter(f => f.type.startsWith('image/')); if (!list.length) return; const mine = shades.filter(s => s.mine), fresh = [], lost = []
  for (const f of list.slice(0, MOST - mine.length)) { try { const img = await load(URL.createObjectURL(f)); fresh.push({ name: /^(img|dsc|image|photo|screenshot)?[\s_\d]*$/i.test(named(f.name)) ? 'Colour ' + (mine.length + fresh.length + 1) : named(f.name), colour: colourOf(img), mine: true, img }) } catch { lost.push(f.name) } }
  if (fresh.length) { shades = [...mine, ...fresh]; drawn = found = null; $('reset').hidden = false; rows(); make() } if (lost.length) $('weight').textContent = 'This browser can’t open ' + lost.join(', ') + '. Try a JPG or PNG.'
}
function rows () {
  $('shades').replaceChildren(...shades.map((s, i) => { const name = node('input', { type: 'text', value: s.name, maxLength: 24 }), dot = node('input', { type: 'color', value: s.colour }), del = node('button', { type: 'button', textContent: '×' }); name.setAttribute('aria-label', 'Name of colour ' + (i + 1)); dot.setAttribute('aria-label', 'Colour ' + (i + 1)); del.setAttribute('aria-label', 'Take out ' + s.name); del.disabled = shades.length < 3
    name.oninput = () => { s.name = name.value; soon() }; dot.oninput = () => { s.colour = dot.value; s.chosen = true; soon() }; del.onclick = () => { shades.splice(i, 1); found = null; rows(); make() }; return node('li', {}, node('img', { src: s.img.src, alt: '' }), dot, name, del) }))
  $('add').textContent = shades[0]?.mine ? 'Add more photos' : 'Use my own photos'; $('add').hidden = shades[0]?.mine && shades.length >= MOST
}
const blob = (c, type, q) => new Promise(ok => c.toBlob(async b => ok(new Uint8Array(await b.arrayBuffer())), type, q))
const link = (b, type) => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([b], { type })) })
const words = () => ({ size, headline: $('headline').value, button: $('button').value, link: $('link').value }), write = h => new TextEncoder().encode(h)
async function make () {
  const mine = ++turn, tall = shapeOf(shades[0].img), cut = w => shades.map((s, i) => relit(fitted(s.img, w, Math.round(w * tall), found?.moves?.[i], found?.room), found?.gains?.[i]))
  if (!drawn && !found) { const first = cut(480), moves = steady(first.map(c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data), 480, first[0].height), room = Math.max(...moves.flat().map(Math.abs)); found = { moves, room }; const small = cut(480); found = { ...find(small), moves, room }; for (const [i, s] of shades.entries()) if (found.lined && !s.chosen) s.colour = colourIn(small[i], found.shape) || s.colour; rows(); said() }
  const it = drawn || found, [w, h] = [480, Math.round(480 * tall)], shape = await blob(fitted(it.shape, drawn ? 720 : w, drawn ? Math.round(720 * tall) : h), 'image/png'), plate = await blob(fitted(it.plate, w, h), 'image/jpeg', .6), product = { tall, bounds: it.bounds, pop: it.pop }; if (mine !== turn) return
  let pics, bundle, last = 0, cuts
  // Finer until it is too heavy for an ad, then a little lighter until it fits
  for (const [wide, q] of [[960, .8], [900, .74], [820, .7], [760, .64], [700, .58], [620, .5], [540, .42]]) {
    if (wide !== last) cuts = cut(last = wide); pics = await Promise.all(cuts.map(c => blob(c, 'image/jpeg', q))); if (mine !== turn) return
    bundle = zip([['index.html', write(ad({ ...words(), product: { ...product, shape: 'shape.png', plate: 'plate.jpg' }, shades: shades.map((s, i) => ({ ...s, src: i + 1 + '.jpg' })) }))], ...pics.map((p, i) => [i + 1 + '.jpg', p]), ['shape.png', shape], ['plate.jpg', plate]]); if (!SIZES[size].w || bundle.length <= LIMIT - 4096) break
  }
  const [srcs, a, b] = await Promise.all([Promise.all(pics.map(p => link(p, 'image/jpeg'))), link(shape, 'image/png'), link(plate, 'image/jpeg')]); if (mine !== turn) return
  made = { bundle, whole: ad({ ...words(), product: { ...product, shape: a, plate: b }, shades: shades.map((s, i) => ({ ...s, src: srcs[i] })) }) }; draw()
}
function said () { $('seen').textContent = !found ? '' : found.pop ? 'Found your product. Only it gets painted, and it stands out of the frame.' : found.lined ? 'Found your product. Only it gets painted.' : 'These photos don’t line up, so the paint covers the whole picture. Take each colour from the same spot and only your product will change.' }
const soon = () => { clearTimeout(timer); timer = setTimeout(make, 260) }
let frame = null
function draw () {
  const s = SIZES[size], w = s.w || 390, h = s.h || 780, f = node('iframe', { title: 'Your ad', width: w, height: h, srcdoc: made.whole }); f.setAttribute('sandbox', 'allow-scripts allow-popups'); hold.replaceChildren(f); frame = f; hold.style.width = w + 'px'; hold.style.height = h + 'px'; fit()
  const kb = Math.ceil((s.w ? made.bundle.length : made.whole.length) / 1024), to = address($('link').value)
  $('weight').textContent = (s.w ? `${kb} KB, ${made.bundle.length <= LIMIT ? 'inside' : 'over'} Google’s 600 KB limit.` : `${kb} KB, as one page.`) + ($('button').value && !to ? ' Add a web address for the button.' : ''); $('save').textContent = s.w ? 'Download the ad' : 'Download the page'
}
function fit () { const s = SIZES[size], w = s.w || 390, h = s.h || 780, W = stage.clientWidth, H = stage.clientHeight, top = phone ? 72 : 84, k = Math.min((W - 32) / w, (H - top - (phone ? 40 : 26)) / h, 1.9); hold.style.transform = `translate(${-w * k / 2}px,${-h * k / 2 + (top - 26) / 2}px) scale(${k})`; hold.style.setProperty('--r', (s.w ? 3 : 26) + 'px') }
$('sizes').replaceChildren(...Object.entries(SIZES).map(([k, s]) => { const b = node('button', { type: 'button', className: 'chip', textContent: s.name + (s.w ? ` ${s.w} × ${s.h}` : '') }); b.setAttribute('aria-pressed', String(k === size)); b.onclick = () => { size = k; for (const x of $('sizes').children) x.setAttribute('aria-pressed', String(x === b)); make() }; return b }))
for (const id of ['headline', 'button', 'link']) $(id).addEventListener('input', soon)
const give = (blob, name) => { const u = URL.createObjectURL(blob), a = node('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000) }
$('save').onclick = () => { if (!made) return; const s = SIZES[size]; s.w ? give(new Blob([made.bundle], { type: 'application/zip' }), `playable-ad-${s.w}x${s.h}.zip`) : give(new Blob([made.whole], { type: 'text/html' }), 'playable-ad.html') }
$('open').onclick = () => { if (!made) return; const u = URL.createObjectURL(new Blob([made.whole], { type: 'text/html' })); open(u, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(u), 60000) }
$('add').onclick = () => $('file').click(); $('file').onchange = e => { add(e.target.files); e.target.value = '' }; $('reset').onclick = boat
for (const t of ['dragenter', 'dragover']) addEventListener(t, e => { e.preventDefault(); stage.classList.add('over') }); addEventListener('dragleave', e => { if (!e.relatedTarget) stage.classList.remove('over') }); addEventListener('drop', e => { e.preventDefault(); stage.classList.remove('over'); add(e.dataTransfer?.files || []) })
// Lean: the mouse anywhere beside the ad, or the phone in your hand. An ad on somebody else's page can't ask for the phone's tilt, so here the page does, and passes it on.
const lean = (x, y) => frame?.contentWindow?.postMessage({ lean: [x, y] }, '*'); let flat = null, tilting = false
stage.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const b = stage.getBoundingClientRect(); lean((e.clientX - b.left) / b.width * 2 - 1, (e.clientY - b.top) / b.height * 2 - 1) } })
const tilted = e => { if (e.gamma == null) return; $('tilt').hidden = true; flat ??= [e.gamma, e.beta]; flat[0] += (e.gamma - flat[0]) * .01; flat[1] += (e.beta - flat[1]) * .01; lean((e.gamma - flat[0]) / 16, (e.beta - flat[1]) / 16) }
const listen = () => { if (tilting) return; tilting = true; addEventListener('deviceorientation', tilted) }, asks = window.DeviceOrientationEvent?.requestPermission
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
if (asks && !still && matchMedia('(pointer:coarse)').matches) { $('tilt').hidden = false; $('tilt').onclick = async () => { try { if (await asks.call(DeviceOrientationEvent) === 'granted') listen() } catch {} $('tilt').hidden = true } } else if (!still) listen()
new ResizeObserver(fit).observe(stage); boat(); window.playable = { get made () { return made }, add, get shades () { return shades } }

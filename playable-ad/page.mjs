// Playable ad: photos in, a touchable ad out. ad.mjs writes the ad; the one on the screen is the one in the download. Nothing leaves the browser.
import { quiet } from '/shared/quiet/quiet.mjs?v=2'
import { ad, zip, SIZES, LIMIT, photoSize, address } from '/playable-ad/ad.mjs?v=1'
const $ = id => document.getElementById(id), hold = $('hold'), stage = $('stage'), MOST = 6
const BOAT = [['Pearl', '#efe9e0', 'pearl'], ['Silver', '#a3a8ab', 'silver'], ['Midnight', '#16283c', 'midnight'], ['Deep jade', '#0c5b56', 'jade'], ['Kauri bronze', '#a27a58', 'bronze']]
let shades = [], size = 'half', made = null, turn = 0, timer = 0
quiet({ name: 'Playable ad', more: ['#more'] })
const node = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e }
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That picture could not be opened')); i.src = src })
async function boat () { shades = await Promise.all(BOAT.map(async ([name, colour, f]) => ({ name, colour, y: 41, mine: false, img: await load('/playable-ad/img/boat-' + f + '.jpg?v=1') }))); $('reset').hidden = true; rows(); make() }
/** the colour of the thing in the middle of the photo */
function colourOf (img) {
  const c = node('canvas', { width: 24, height: 24 }), g = c.getContext('2d', { willReadFrequently: true }), w = img.naturalWidth, h = img.naturalHeight; g.drawImage(img, w * .3, h * .35, w * .4, h * .35, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data, n = [0, 0, 0, 0]
  for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), k = .15 + (hi - Math.min(d[i], d[i + 1], d[i + 2])) / (hi + 1); for (let j = 0; j < 3; j++) n[j] += d[i + j] * k; n[3] += k } return '#' + n.slice(0, 3).map(x => Math.round(x / n[3]).toString(16).padStart(2, '0')).join('')
}
const named = f => f.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 24)
async function add (files) {
  const list = [...files].filter(f => f.type.startsWith('image/')); if (!list.length) return; const mine = shades.filter(s => s.mine), fresh = [], lost = []
  for (const f of list.slice(0, MOST - mine.length)) { try { const img = await load(URL.createObjectURL(f)); fresh.push({ name: /^(img|dsc|image|photo|screenshot)?[\s_\d]*$/i.test(named(f.name)) ? 'Colour ' + (mine.length + fresh.length + 1) : named(f.name), colour: colourOf(img), y: 50, mine: true, img }) } catch { lost.push(f.name) } }
  if (fresh.length) { shades = [...mine, ...fresh]; $('reset').hidden = false; rows(); make() } if (lost.length) $('weight').textContent = 'This browser can’t open ' + lost.join(', ') + '. Try a JPG or PNG.'
}
function rows () {
  $('shades').replaceChildren(...shades.map((s, i) => { const name = node('input', { type: 'text', value: s.name, maxLength: 24 }), dot = node('input', { type: 'color', value: s.colour }), del = node('button', { type: 'button', textContent: '×' }); name.setAttribute('aria-label', 'Name of colour ' + (i + 1)); dot.setAttribute('aria-label', 'Colour ' + (i + 1)); del.setAttribute('aria-label', 'Take out ' + s.name); del.disabled = shades.length < 3
    name.oninput = () => { s.name = name.value; soon() }; dot.oninput = () => { s.colour = dot.value; soon() }; del.onclick = () => { shades.splice(i, 1); rows(); make() }; return node('li', {}, node('img', { src: s.img.src, alt: '' }), dot, name, del) }))
  $('add').textContent = shades[0]?.mine ? 'Add more photos' : 'Use my own photos'; $('add').hidden = shades[0]?.mine && shades.length >= MOST
}
/** each photo, cut to the ad's shape */
function cut (s, [w, h], q) { const c = node('canvas', { width: w, height: h }), g = c.getContext('2d'), W = s.img.naturalWidth, H = s.img.naturalHeight, k = Math.max(w / W, h / H); g.imageSmoothingQuality = 'high'; g.fillStyle = '#f9f6f2'; g.fillRect(0, 0, w, h); g.drawImage(s.img, (w - W * k) / 2, (h - H * k) * s.y / 100, W * k, H * k); return new Promise(ok => c.toBlob(async b => ok(new Uint8Array(await b.arrayBuffer())), 'image/jpeg', q)) }
const link = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([b], { type: 'image/jpeg' })) })
const words = () => ({ size, headline: $('headline').value, button: $('button').value, link: $('link').value })
async function make () {
  const mine = ++turn, dims = photoSize(size); let pics, bundle
  // Finer until it is too heavy for an ad, then a little lighter until it fits
  for (const q of [.86, .78, .7, .6, .5, .4, .3]) { pics = await Promise.all(shades.map(s => cut(s, dims, q))); if (mine !== turn) return; const html = ad({ ...words(), shades: shades.map((s, i) => ({ ...s, y: 50, src: i + 1 + '.jpg' })) }); bundle = zip([['index.html', new TextEncoder().encode(html)], ...pics.map((p, i) => [i + 1 + '.jpg', p])]); if (!SIZES[size].w || bundle.length <= LIMIT - 4096) break }
  const srcs = await Promise.all(pics.map(link)); if (mine !== turn) return; const whole = ad({ ...words(), shades: shades.map((s, i) => ({ ...s, y: 50, src: srcs[i] })) }); made = { bundle, whole }; draw()
}
const soon = () => { clearTimeout(timer); timer = setTimeout(make, 260) }
function draw () {
  const s = SIZES[size], w = s.w || 390, h = s.h || 780, f = node('iframe', { title: 'Your ad', width: w, height: h, srcdoc: made.whole }); f.setAttribute('sandbox', 'allow-scripts allow-popups'); hold.replaceChildren(f); hold.style.width = w + 'px'; hold.style.height = h + 'px'; fit()
  const kb = Math.ceil((s.w ? made.bundle.length : made.whole.length) / 1024), to = address($('link').value)
  $('weight').textContent = (s.w ? `${kb} KB, ${made.bundle.length <= LIMIT ? 'inside' : 'over'} Google’s 600 KB limit.` : `${kb} KB, as one page.`) + ($('button').value && !to ? ' Add a web address for the button.' : ''); $('save').textContent = s.w ? 'Download the ad' : 'Download the page'
}
function fit () { const s = SIZES[size], w = s.w || 390, h = s.h || 780, W = stage.clientWidth, H = stage.clientHeight, top = 84, k = Math.min((W - 40) / w, (H - top - 26) / h, 1.9); hold.style.transform = `translate(${-w * k / 2}px,${-h * k / 2 + (top - 26) / 2}px) scale(${k})`; hold.style.setProperty('--r', (s.w ? 3 : 26) + 'px') }
$('sizes').replaceChildren(...Object.entries(SIZES).map(([k, s]) => { const b = node('button', { type: 'button', className: 'chip', textContent: s.name + (s.w ? ` ${s.w} × ${s.h}` : '') }); b.setAttribute('aria-pressed', String(k === size)); b.onclick = () => { size = k; for (const x of $('sizes').children) x.setAttribute('aria-pressed', String(x === b)); make() }; return b }))
for (const id of ['headline', 'button', 'link']) $(id).addEventListener('input', soon)
const give = (blob, name) => { const u = URL.createObjectURL(blob), a = node('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000) }
$('save').onclick = () => { if (!made) return; const s = SIZES[size]; s.w ? give(new Blob([made.bundle], { type: 'application/zip' }), `playable-ad-${s.w}x${s.h}.zip`) : give(new Blob([made.whole], { type: 'text/html' }), 'playable-ad.html') }
$('open').onclick = () => { if (!made) return; const u = URL.createObjectURL(new Blob([made.whole], { type: 'text/html' })); open(u, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(u), 60000) }
$('add').onclick = () => $('file').click(); $('file').onchange = e => { add(e.target.files); e.target.value = '' }; $('reset').onclick = boat
for (const t of ['dragenter', 'dragover']) addEventListener(t, e => { e.preventDefault(); stage.classList.add('over') }); addEventListener('dragleave', e => { if (!e.relatedTarget) stage.classList.remove('over') }); addEventListener('drop', e => { e.preventDefault(); stage.classList.remove('over'); add(e.dataTransfer?.files || []) })
new ResizeObserver(fit).observe(stage); boat(); window.playable = { get made () { return made }, add, get shades () { return shades } }

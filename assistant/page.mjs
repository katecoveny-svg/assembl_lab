// Enquiry assistant: a message comes in, the boat becomes the one they asked for, and a reply is drafted for a person to approve.
// read.mjs reads the message straight away, here in the page; /api/enquiry reads it again and writes a better reply when it is free. Nothing is sent from here.
import { quiet } from '/shared/quiet/quiet.mjs?v=2'
import { tool, until, pause, copy, clock } from '/shared/desk/desk.mjs?v=1'
import { HULLS, COVERS, VIEW_WORDS, ASKS, read, draft, stops, letter, boatLink, check } from '/assistant/read.mjs?v=1'
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches
const EXAMPLES = [
  'Hi there,\n\nDo you have this in navy with tan seats? We’d love to see what it looks like from the helm. And roughly how much is it?\n\nCheers,\nSam',
  'Kia ora,\n\nWe like the dark green one. Could we see the back deck, and could it be ready by summer?\n\nThanks,\nAroha',
  'Hello,\n\nIs there a white hull with pink covers? My wife would like to see inside before we come and see it in person.\n\nRegards,\nTom',
  'Hi,\n\nNot navy please. Something bronze, with olive cushions. How many does it sleep?\n\nThanks,\nMei',
]
const SWATCH = { hull: ['#efe9e0', '#a3a8ab', '#16283c', '#0c5b56', '#a27a58'], covers: ['#dccfb8', '#9a6242', '#2b4560', '#6f7650', '#c08f92'] }
const mail = $('mail'), reply = $('reply'), paper = $('paper'); let eg = 0, boat = null, was = { hull: 0, covers: 0 }, turn = 0, now = null, picture = ''
mail.value = EXAMPLES[0]
const ui = quiet({ name: 'Enquiry assistant', more: ['#more'] })

// ---- the boat, worked from here
const up = tool($('stage'), { src: '/architecture/yacht/?debug', title: 'The boat, drawn live', up: w => w.boat?.scene && w.document.getElementById('hold')?.classList.contains('live') }).then(async w => { await pause(500); boat = w; return w }).catch(e => { console.warn('The boat is a picture here', e); return null })
const still = () => until(() => !boat?.boat.trip, 7000)
/** Walks the boat the way you would show somebody: the paint from outside, then aboard with the covers under your eyes, then where they asked to stand. A picture is taken at each. */
async function show (r, mine) {
  await up; const b = boat?.boat; if (!b || mine !== turn) return []
  const hull = r.hull ?? 0, covers = r.covers ?? 0, shots = [], gone = () => mine !== turn
  if (hull !== was.hull && b.where !== 'out') { b.go('out'); await still(); if (gone()) return [] }
  for (const place of stops(r)) {
    if (b.where !== place) { b.go(place); await still(); if (gone()) return [] }
    if (place === 'out' && hull !== was.hull) { b.paint(hull); was.hull = hull; await pause(calm ? 90 : 2100) }
    if (place !== 'out' && covers !== was.covers) { b.dress(covers); was.covers = covers; await pause(calm ? 90 : 1600) }
    await pause(350); if (gone()) return []; const c = photo(); if (c) shots.push(c)
  }
  if (covers !== was.covers) { b.dress(covers); was.covers = covers }
  return shots
}
/** The boat as it stands, as a picture. */
function photo () {
  const b = boat?.boat, c = boat?.document.querySelector('#hold canvas'); if (!b?.scene || !c?.width) return null
  try {
    b.scene.draw(performance.now() / 1000, 1, 0, 0, 1); const R = 1.5, w = c.width, h = c.height, cw = Math.min(w, h * R), ch = cw / R, o = document.createElement('canvas'); o.width = 1200; o.height = 800
    o.getContext('2d').drawImage(c, (w - cw) / 2, (h - ch) * (b.where === 'out' ? .56 : .5), cw, ch, 0, 0, 1200, 800); return o
  } catch (e) { console.warn('No picture', e); return null }
}
/** One picture for the email: the first across the top, any others side by side under it. */
function sheet (shots) {
  if (!shots.length) return ''; const gap = 12, [first, ...rest] = shots, o = document.createElement('canvas'), w = rest.length ? (1200 - gap * (rest.length - 1)) / rest.length : 0, h = rest.length ? Math.round(w / 1.5) : 0; o.width = 1200; o.height = 800 + (h ? gap + h : 0)
  const g = o.getContext('2d'); g.fillStyle = '#fffdfb'; g.fillRect(0, 0, o.width, o.height); g.imageSmoothingQuality = 'high'; g.drawImage(first, 0, 0); rest.forEach((c, i) => g.drawImage(c, i * (w + gap), 800 + gap, w, h)); return o.toDataURL('image/jpeg', .88)
}

// ---- the paper
const node = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e }
function marked (text, marks) {
  const out = []; let at = 0; for (const [a, b, k] of marks) { if (a < at) continue; out.push(text.slice(at, a)); const m = node('mark', {}, text.slice(a, b)); m.dataset.k = k; m.style.animationDelay = out.length * .09 + 's'; out.push(m); at = b } out.push(text.slice(at)); $('seen').replaceChildren(...out)
}
function told (r) {
  const items = []; if (r.hull != null) items.push([node('i', { style: 'background:' + SWATCH.hull[r.hull] }), HULLS[r.hull] + ' hull']); if (r.covers != null) items.push([node('i', { style: 'background:' + SWATCH.covers[r.covers] }), COVERS[r.covers] + ' covers'])
  if (r.view) items.push([node('img', { src: '/architecture/yacht/dusk/dock/' + r.view + '.webp?v=1', alt: '', width: 42, height: 42 }), 'Seen ' + (r.view === 'out' ? 'from outside' : VIEW_WORDS[r.view])])
  $('got').replaceChildren(...items.map(([a, b], i) => { const li = node('li', {}, a, b); li.style.animationDelay = i * .12 + 's'; return li })); $('got').hidden = !items.length
  $('owed').replaceChildren(...r.asks.map(a => node('li', {}, ASKS[a]))); $('left').hidden = !r.asks.length
}
const write = (r, text) => { reply.value = letter(r.name, text, boatLink(r)); fit() }
const fit = () => { if (!CSS.supports('field-sizing', 'content')) for (const t of [mail, reply]) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px' } }
const unsign = () => { $('after').hidden = true; $('ask').hidden = false }
const busy = on => { const b = $('go'); b.disabled = on; b.replaceChildren(on ? node('span', { className: 'busy' }, node('i'), node('i'), node('i')) : 'Read it'); b.setAttribute('aria-label', on ? 'Reading' : 'Read it') }
async function live (message) {
  try { const r = await fetch('/api/enquiry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message }), signal: AbortSignal.timeout(22000) }); if (!r.ok) return null; const c = check((await r.json()).read, message); return c?.reply ? c : null } catch { return null }
}
async function go () {
  const text = mail.value.trim(); if (text.length < 8) { mail.focus(); return } mail.value = text
  const mine = ++turn; busy(true); unsign(); $('done').hidden = true; picture = ''; const first = read(text)
  $('tell').textContent = 'Reading the message.'; marked(text, first.marks); $('seen').hidden = false; mail.hidden = true
  const asked = live(text), moving = show(first, mine), better = await asked; if (mine !== turn) return
  const r = now = better ? { ...better, name: better.name || first.name, marks: better.marks.length ? [...better.marks, ...first.marks.filter(m => m[2] === 'ask' && !better.marks.some(b => m[0] < b[1] && m[1] > b[0]))].sort((a, b) => a[0] - b[0]) : first.marks } : first
  if (better) marked(text, r.marks); told(r); write(r, better ? better.reply : draft(r))
  $('how').textContent = better ? 'The assistant wrote this draft. Check it before you use it.' : 'The live assistant is busy, so this draft comes from the page’s own simple rules. Check it before you use it.'
  $('first').hidden = true; $('edit').hidden = false; $('shot').hidden = true; $('done').hidden = false; fit(); busy(false); $('tell').textContent = 'The reply is ready to check.'
  let shots = await moving; if (mine !== turn) return
  if (better && ['hull', 'covers', 'view'].some(k => (better[k] ?? null) !== (first[k] ?? null))) shots = await show(r, mine); if (mine !== turn) return
  picture = sheet(shots || []); if (picture) { const im = $('shot').querySelector('img'); im.src = picture; im.alt = 'The boat they asked for: ' + [...$('got').children].map(l => l.textContent).join(', '); $('shot').hidden = false }
}
function again (next = false) {
  turn++; if (next) mail.value = EXAMPLES[eg = (eg + 1) % EXAMPLES.length]; mail.hidden = false; $('seen').hidden = true; $('done').hidden = true; $('edit').hidden = true; $('first').hidden = false; busy(false); unsign(); fit(); paper.scrollTo({ top: 0 }); if (!next) mail.focus()
}
$('go').onclick = go; $('edit').onclick = () => again(); document.querySelector('[data-eg]').onclick = () => again(true)
mail.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) go() })
reply.addEventListener('input', () => { unsign(); fit() })
$('yes').onclick = () => {
  const subject = 'Your boat' + (now.hull != null ? ' in ' + HULLS[now.hull] : ''); $('okd').lastChild.textContent = 'You approved this at ' + clock() + '.'; $('send').href = 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(reply.value); $('pic').hidden = !picture; $('ask').hidden = true; $('after').hidden = false; $('tell').textContent = 'Approved. Nothing has been sent.'; $('send').focus({ preventScroll: true })
}
$('copy').onclick = async e => { const b = e.currentTarget; b.textContent = await copy(reply.value) ? 'Copied' : 'Select and copy'; setTimeout(() => { b.textContent = 'Copy it' }, 1800) }
$('pic').onclick = () => { const a = node('a', { href: picture, download: 'your-boat.jpg' }); document.body.append(a); a.click(); a.remove() }
fit(); window.desk = { go, again, read: () => now, get boat () { return boat }, photo }

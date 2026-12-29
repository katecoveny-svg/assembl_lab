// one.js  one bird, the whole screen. Touch a dot and go in close to that part, with one line about it. The facts, the quiz and the sources are behind the i.
import { quiet } from '/shared/quiet/quiet.mjs?v=2'
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n }
const stage = $('[data-manu-stage]'), plate = $('.mt-plate'), canvas = $('canvas', plate), id = stage.dataset.bird, name = $('#bird-name').textContent.trim(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches
const birds = $$('.mt-switch a[lang]').map(a => [a.pathname.split('/')[2], a.textContent.trim()])
const CLOSE = { eye: 3.1, forehead: 2.7, crown: 2.6, bill: 2.6, ear: 2.8, throat: 2.6, breast: 2, shoulder: 2.1, wing: 1.8, tail: 1.6, feet: 2.8 }
const parts = $$('.mt-legend [data-anchor]').map(li => { const d = $('div', li).cloneNode(true), b = $('b', d), t = b.textContent.replace(/\.$/, ''); b.remove(); $('.mt-refs', d)?.remove(); return { at: li.dataset.anchor, title: t, text: d.textContent.replace(/\s*\([^()]*[Ww]ing shape is shared[^()]*\)/, '').replace(/\s+/g, ' ').trim() } })

// everything that was on the page, folded away: the short facts first, then a row each for the rest
const told = el('div', 'one-told'), head = el('h2', '', name), sub = $('.mt-names').cloneNode(true); head.lang = 'mi'; told.append(head, sub, $('.mt-glance'))
for (const s of $$('.mt-body > .mt-sec')) { const h = $('h2', s), f = el('details'), m = el('summary', '', h.textContent); f.id = s.id + '-fold'; h.remove(); f.append(m, ...s.childNodes); if (s.id) f.id = s.id; s.remove(); told.append(f) }
const ways = el('div', 'q-acts'); for (const [t, u] of [['All eight', '/manu/'], ['Beside another bird', '/manu/compare/?a=' + id + '&b=' + (id === 'kereru' ? 'tui' : 'kereru')], ['Other native animals', '/manu/taonga-atlas']]) { const a = el('a', '', t); a.href = u; ways.append(a) } told.append(ways)

const ui = quiet({ name: name + ' up close', line: 'Touch a dot.', more: [told], home: '/', dock: birds.map(([b, n]) => ({ label: n, hush: 1, pic: '/manu/stills/' + b + '-tab.webp?v=2', is: () => b === id, go: () => { if (b === id) near(-1); else location.href = '/manu/' + b + '/' } })) })
// a link to one of the facts opens it
const jump = () => { const t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (!t || !told.contains(t)) return; ui.open(true); for (let p = t; p && p !== told; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true; t.scrollIntoView({ block: 'start' }) }; addEventListener('hashchange', jump); jump()

const card = el('div', 'q one-card'), cb = el('b'), ct = el('span'); card.setAttribute('role', 'status'); card.append(cb, ct); document.body.append(card)
const spots = el('div', 'q q-spots'); parts.forEach((p, i) => { const b = el('button', 'q-spot'); b.type = 'button'; b.setAttribute('aria-label', p.title); b.style.setProperty('--n', i); b.hidden = true; b.onclick = () => near(on === i ? -1 : i); p.b = b; spots.append(b) }); document.body.append(spots)

const mix = (a, b, k) => a + (b - a) * k
let on = -1, v = null, z = 1, cx = 0, cy = 0, off = { x: 0, y: 0, z: 1 }, last = 0, W = 0, H = 0
const home = (w, h) => w > h ? [1.12, w / 2, h * .548] : [1, w / 2, h * .565] // the whole bird, a little up from the row of buttons (its still is set the same way in one.css)
function near(i) {
  if (i === on) return; on = i; parts.forEach((p, k) => p.b.setAttribute('aria-pressed', String(k === i))); document.documentElement.classList.toggle('one-near', i >= 0)
  if (i >= 0) { cb.textContent = parts[i].title; ct.textContent = parts[i].text; ui.touch(); ui.sound?.('pop') } else ui.sound?.('off'); card.classList.toggle('on', i >= 0); v?.wake()
}
const step = () => {
  const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; const w = canvas.clientWidth, h = canvas.clientHeight; if (w !== W || h !== H) { W = w; H = h; if (on < 0) [z, cx, cy] = home(w, h) }
  const A = v.anchors([...parts.map(p => p.at), 'eye']), full = A.map(a => ({ x: off.x + a.x / off.z, y: off.y + a.y / off.z, front: a.front })), wide = w > h, [hz, hx, hy] = home(w, h), Z = on < 0 ? hz : (CLOSE[parts[on].at] || 2.2) * (wide ? 1 : .86), at = on < 0 ? null : parts[on].at, eye = full[parts.length], f = on < 0 ? null : at === 'bill' ? { x: mix(full[on].x, eye.x, wide ? .4 : .62), y: mix(full[on].y, eye.y, .4) } : full[on], tx = f ? f.x : hx, ty = f ? f.y + h / Z * (at === 'tail' ? .1 : .07) : hy, k = calm ? 1 : 1 - Math.exp(-dt * 4.6)
  z = Math.exp(Math.log(z) + (Math.log(Z) - Math.log(z)) * k); cx += (tx - cx) * k; cy += (ty - cy) * k; const far = Math.abs(z - Z) > .002 || Math.hypot(tx - cx, ty - cy) > .4
  off = { x: cx - w / z / 2, y: cy - h / z / 2, z }; v.camera.setViewOffset(w, h, off.x, off.y, w / z, h / z)
  if (far) v.wake()
  parts.forEach((p, i) => { const f = full[i], x = (f.x - off.x) * off.z, y = (f.y - off.y) * off.z; p.x = x; p.y = y; p.b.hidden = false; p.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; p.b.classList.toggle('back', !f.front || x < 0 || x > w || y < 0 || y > h) })
  const q = v.camera.position; plate.style.setProperty('--turn', Math.atan2(q.x, q.z).toFixed(3))
}
// and the bird answers: it turns its head to show a bill, puts out its tongue, fans its tail, opens a wing, sings
const K = parts.map(() => 0); let beat = 0
const DO = {
  side (p, k) { const t = Math.atan2(v.camera.position.x, v.camera.position.z), y = (t < 0 ? 1 : -1) * (Math.PI / 2 - .3) + t; if (Math.abs(t) < 2.2) { p.headYaw = mix(p.headYaw, Math.max(-1.3, Math.min(1.3, y)), k); p.headPitch = mix(p.headPitch, .06, k); p.headRoll = mix(p.headRoll, 0, k) } },
  face (p, k) { const t = Math.atan2(v.camera.position.x, v.camera.position.z); if (Math.abs(t) < 2.2) { p.headYaw = mix(p.headYaw, Math.max(-1.1, Math.min(1.1, t * .72)), k); p.headPitch = mix(p.headPitch, .16, k); p.headRoll = mix(p.headRoll, 0, k) } },
  bill (p, k, m, q) { DO.side(p, k); if (/tongue/i.test(q.title)) { p.jaw = Math.max(p.jaw, k * .42); if (m.t > beat && k > .8) { beat = m.t + 1.9; v.bird.lick(1, 3) } } else p.jaw = Math.max(p.jaw, k * (.5 + .4 * Math.sin(m.t * 2.2))) },
  forehead (p, k, m) { DO.side(p, k); p.crest = Math.max(p.crest, k * (.35 + .25 * Math.sin(m.t * 2.4))) }, crown (p, k, m) { DO.forehead(p, k, m) }, ear (p, k, m) { DO.side(p, k); p.crest = Math.max(p.crest, k * .3) }, eye (p, k) { DO.side(p, k) },
  throat (p, k, m) { DO.face(p, k); p.gorget = Math.max(p.gorget, k * .5); if (m.t > beat && k > .8) { beat = m.t + 3.6; v.bird.sing(1.9) } },
  breast (p, k, m) { p.addLift(.38, .2, k * (.16 + .08 * Math.sin(m.t * 1.7))) },
  wing (p, k, m) { if (id === 'piwakawaka') DO.tail(p, k * .85, m); if (m.t > beat && k > .7) { beat = m.t + 2.3; v.bird.layer('wings').shuffle(m) } }, shoulder (p, k) { const w = p.wing[v.camera.position.x > 0 ? 'L' : 'R']; w.lift += k * .14; w.droop += k * .12 },
  tail (p, k, m) { const fan = id === 'piwakawaka'; p.tailFan = Math.max(p.tailFan, k * (fan ? 1 : .55)); p.tailPitch += k * ((fan ? .95 : .34) + .05 * Math.sin(m.t * 2.6)); p.tailYaw += k * (fan ? .3 : .08) * Math.sin(m.t * 1.6) },
  feet (p, k, m) { p.grip = Math.min(p.grip, 1 - k * .55 * Math.max(0, Math.sin(m.t * 2.8))) }
}
const begin = () => { v = window.__manuViewer; if (!v || !stage.classList.contains('live')) return false; canvas.style.touchAction = 'none'; W = canvas.clientWidth; H = canvas.clientHeight; [z, cx, cy] = home(W, H); off = { x: cx - W / z / 2, y: cy - H / z / 2, z }; v.camera.setViewOffset(W, H, off.x, off.y, W / z, H / z); last = performance.now(); v.onFrame(step); v.bird.onPose = (p, m) => parts.forEach((q, i) => { K[i] += ((i === on) - K[i]) * Math.min(1, (m.dt || .016) * 4.2); if (K[i] > .004) DO[q.at]?.(p, K[i], m, q) }); v.wake(); document.documentElement.classList.add('one-live'); return true }
if (!begin()) { const t = setInterval(() => begin() && clearInterval(t), 60) }
// a tap on the bird goes to the part nearest the finger; a tap beside it comes back out
let d0 = null; canvas.addEventListener('pointerdown', e => { d0 = e.isPrimary ? [e.clientX, e.clientY, performance.now()] : null }); canvas.addEventListener('pointerup', e => { if (!d0 || Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) > 7 || performance.now() - d0[2] > 500) return; let b = -1, m = Math.min(W, H) * .16; parts.forEach((p, i) => { const q = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (q < m && !p.b.classList.contains('back')) { m = q; b = i } }); near(b === on ? -1 : b) })
addEventListener('keydown', e => { if (e.key === 'Escape') near(-1); else if (/^[1-9]$/.test(e.key) && parts[e.key - 1] && !e.target.closest?.('input')) near(e.key - 1) })

// Everything under your hand: the brushes, the running total, the years, and the first minute, when the page paints a little by itself to show how.
import * as THREE from 'three/webgpu'
import { U, LAWN } from './kit.js'
import { MIXES } from './beds.js'
import { blocked } from './lawn.js'
import { stock, shells, shellFrom, BARK, READ } from '../stock.mjs'
import { listen, sound } from '../../agency-home/showcase/click.js'
const $ = id => document.getElementById(id), root = document.documentElement, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const TREES = [['pohutukawa', 'Pōhutukawa'], ['kowhai', 'Kōwhai'], ['nikau', 'Nīkau'], ['tikouka', 'Tī kōuka'], ['mamaku', 'Tree fern']], SIZE = { ferns: .85, flax: .95, flowers: .85, grasses: .85, trees: .55, paving: .5, pool: 1.5, rub: .7 }
export async function desk (o) {
  const { r, post, view, st, beds, frame, size, small, canvas, stage, scene, sun } = o, V3 = THREE.Vector3; let tool = 'flowers', tree = 'pohutukawa', long = 6
  let calm = o.calm
  // ---- where a finger is on the lawn
  const ray = new THREE.Raycaster(), flat = new THREE.Plane(new V3(0, 1, 0), -LAWN), hit = new V3(), on = (x, y) => { const b = canvas.getBoundingClientRect(); view.place(); ray.setFromCamera(new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), view.cam); return ray.ray.intersectPlane(flat, hit) && Math.hypot(hit.x - 5, hit.z - 14) < 40 ? [hit.x, hit.z] : null }
  const ring = $('ring'), lines = ring.querySelectorAll('path'), p3 = new V3(), draw = at => { if (!at || view.name === 'stand') { ring.classList.remove('on'); return } const w = canvas.clientWidth, h = canvas.clientHeight, cam = view.place(); let d = ''; const pt = (x, z, i) => { p3.set(x, LAWN + .04, z).project(cam); d += (i ? 'L' : 'M') + ((p3.x + 1) / 2 * w).toFixed(1) + ' ' + ((1 - p3.y) / 2 * h).toFixed(1) }
    if (tool === 'pool') { const a = long / 2, q = [[-a, -1.5], [a, -1.5], [a, 1.5], [-a, 1.5]]; q.forEach(([x, z], i) => pt(at[0] + x, at[1] + z, i)) } else for (let i = 0; i < 44; i++) pt(at[0] + Math.cos(i / 44 * 6.2832) * SIZE[tool], at[1] + Math.sin(i / 44 * 6.2832) * SIZE[tool], i); d += 'Z'; for (const l of lines) l.setAttribute('d', d); ring.classList.add('on') }
  // ---- what has been done, so that it can be undone, and found again tomorrow
  const past = [], KEY = 'assembl-garden-1'; let log = []
  const mark = () => { past.push({ s: beds.copy(), n: log.length }); if (past.length > 14) past.shift(); $('undo').disabled = false }, keep = () => { try { localStorage.setItem(KEY, JSON.stringify(log)) } catch {} }
  const dab = (t, k, a, b) => { // one piece of a gesture, from a to b
    if (t === 'trees') { if (!b || Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.2) { if (b) return false } return !!beds.tree(k, a[0], a[1]) } if (t === 'pool') return !!beds.sink(a[0], a[1], k || 6, true); const c = b || [a[0] + .01, a[1]]; if (t === 'paving') return beds.pave(c[0], c[1], a[0], a[1]) > 0; return beds.stroke(t, c[0], c[1], a[0], a[1], SIZE[t]) }
  const redo = list => { for (const g of list) { let l = null; for (let i = 0; i < g.p.length; i += 2) { const a = [g.p[i] / 50, g.p[i + 1] / 50]; if (dab(g.t, g.k, a, l) || !l) l = a; else if (g.t !== 'trees') l = a } } }
  // ---- the total
  const price = Object.fromEntries(Object.entries(stock).map(([k, p]) => [k, p.cents])), shell = { ...shells }; let checked = null, shown = 0, sum = 0, rows = []
  const add = () => { const c = beds.count(); rows = []; for (const [k, n] of Object.entries(c.plants)) rows.push({ k, name: stock[k].name, n, each: price[k], pot: stock[k].pot, url: stock[k].url, cents: n * price[k] }); rows.sort((a, b) => b.cents - a.cents); if (c.pool) rows.unshift({ k: 'pool', name: `Pool shell, ${c.pool} × 3 m`, n: 1, each: shell[c.pool], cents: shell[c.pool], url: 'https://www.thermasplash.co.nz/our-pools' }); if (c.pavers) rows.push({ k: 'paver', name: stock.paver.name, n: c.pavers, each: price.paver, url: stock.paver.url, cents: c.pavers * price.paver }); const m3 = Math.ceil(c.bed * BARK * 2) / 2; if (m3 > 0) rows.push({ k: 'bark', name: 'Bark mulch', m3, each: price.bark, url: stock.bark.url, cents: m3 * price.bark }); sum = rows.reduce((s, x) => s + x.cents, 0) / 100 }
  const money = c => '$' + (c / 100).toLocaleString('en-NZ', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }), bill = $('bill'), total = $('total'), list = () => { if (bill.hidden) return; $('list').replaceChildren(...(rows.length ? rows : [{ name: 'Nothing planted yet', cents: 0 }]).map(x => { const l = document.createElement('li'), a = document.createElement(x.url ? 'a' : 'span'), b = document.createElement('b'), s = document.createElement('span'); a.textContent = x.name; if (x.url) { a.href = x.url; a.target = '_blank'; a.rel = 'noopener' } else a.style.cssText = 'font:inherit;color:inherit'; b.textContent = x.cents ? money(x.cents) : ''; s.textContent = x.m3 ? `${x.m3} m³ at ${money(x.each)}` : x.n && x.k !== 'pool' ? `${x.n} at ${money(x.each)}${x.pot && x.pot !== 'pot' ? ` (${x.pot})` : ''}` : ''; l.append(a, b, s); return l }))
    $('note').textContent = `Prices from Greenleaf Nurseries, ITM Stratford and ${shellFrom}, ${checked ? 'checked today' : 'read on 29 December 2026'}. Labour and delivery aren’t in it${beds.pool ? ', and nor are digging the pool in and the fence it needs by law' : ''}. Everything is shown in flower, and the growth is an estimate.` }
  fetch('/api/plant-prices').then(r => r.ok ? r.json() : null).then(d => { if (!d) return; for (const [k, v] of Object.entries(d.items || {})) if (price[k]) price[k] = v.cents; for (const [k, v] of Object.entries(d.pools || {})) if (shell[k]) shell[k] = v; checked = d.checked; add(); list() }).catch(() => {})
  // ---- brushes
  const tray = $('tray'), woods = $('trees'), pic = (n, l) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); const i = new Image(); i.src = `pictures/${n}.webp?v=1`; i.alt = ''; i.draggable = false; b.append(i, l); return b }
  const pick = t => { tool = t; for (const b of tray.children) b.setAttribute('aria-checked', b.dataset.t === t); woods.hidden = t !== 'trees'; draw(null) }, grow = t => { tree = t; for (const b of woods.children) b.setAttribute('aria-checked', b.dataset.t === t) }
  for (const b of tray.children) b.addEventListener('click', () => { hands(); pick(b.dataset.t) })
  for (const [t, l] of TREES) { const b = pic(t, l); b.dataset.t = t; b.addEventListener('click', () => { hands(); grow(t) }); woods.append(b) } pick(tool); grow(tree)
  for (const g of [tray, woods]) g.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const c = [...g.children], n = c[(c.indexOf(document.activeElement) + d + c.length) % c.length]; n.focus(); n.click() } })
  // ---- views, undo, save
  const look = n => { view.go(n); for (const b of document.querySelectorAll('[data-view]')) b.classList.toggle('on', b.dataset.view === n); draw(null) }; for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => { hands(); look(b.dataset.view) })
  const undo = () => { const q = past.pop(); if (!q) return; beds.back(q.s); log.length = Math.min(log.length, q.n); keep(); $('undo').disabled = !past.length; stir() }; $('undo').addEventListener('click', () => { hands(); undo() })
  $('keep').addEventListener('click', () => { post.show(); canvas.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-garden.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }, 'image/jpeg', .93) })
  const open = v => { bill.hidden = !v; total.setAttribute('aria-expanded', v); list() }; total.addEventListener('click', () => { hands(); open(bill.hidden) }); $('shut').addEventListener('click', () => { open(false); total.focus() }); $('clear').addEventListener('click', () => { mark(); wipe(); log = []; keep(); open(false); stir() })
  const wipe = () => { beds.stroke('rub', 5, -5, 5, 30, 40); beds.fill(); stir() }
  // ---- the years
  const bar = $('year'), when = $('when'), tell = () => { const y = Math.round(st.year); when.textContent = y ? 'Year ' + y : 'Day one'; bar.style.setProperty('--at', st.year / 15 * 100 + '%'); bar.setAttribute('aria-valuetext', when.textContent) }; bar.addEventListener('input', () => { hands(); st.goal = +bar.value; stir() })
  // ---- the hand
  let quiet = 0, own = null, held = false, pts = new Map(), mine = null, spread = 0, lastAt = null; const stir = () => { quiet = 0 }, hands = () => { if (own) { own.stop(); own = null } held = true }, line = $('line')
  const say = t => { line.classList.toggle('off', !t); if (t) line.textContent = t }
  const begin = (at, x, y) => { mark(); mine = { g: { t: tool, k: tool === 'trees' ? tree : tool === 'pool' ? long : undefined, p: [] }, l: null }; if (tool === 'pool' && beds.pool && beds.inPool(at[0], at[1])) { mine.hold = [at[0] - beds.pool.x, at[1] - beds.pool.z] } move(at) }
  const move = at => { const m = mine; if (!m) return; const a = m.hold ? [at[0] - m.hold[0], at[1] - m.hold[1]] : at, q = [Math.round(a[0] * 50) / 50, Math.round(a[1] * 50) / 50]; if (m.l && Math.hypot(q[0] - m.l[0], q[1] - m.l[1]) < (tool === 'trees' ? 2.2 : .06)) return; const ok = dab(m.g.t, m.g.k, q, m.l); if (tool === 'pool') m.g.p = [Math.round(q[0] * 50), Math.round(q[1] * 50)]; else if (tool !== 'trees' || ok) m.g.p.push(Math.round(q[0] * 50), Math.round(q[1] * 50)); if (tool !== 'trees' || ok) m.l = q; if (ok) { m.ok = true; stir() } }
  const end = () => { if (!mine) return; if (mine.ok) { log.push(mine.g); keep(); say('') } else { past.pop(); $('undo').disabled = !past.length } mine = null }
  canvas.addEventListener('pointerdown', e => { hands(); if (!bill.hidden) open(false); pts.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId) } catch {} if (pts.size === 2) { if (mine) { if (mine.g.p.length < 12) { mine.ok = false; const q = past.pop(); if (q) beds.back(q.s) ; mine = null; $('undo').disabled = !past.length } else end() } const [a, b] = [...pts.values()]; spread = Math.hypot(a[0] - b[0], a[1] - b[1]); return } if (pts.size > 2) return
    if (e.button === 2 || e.button === 1 || e.altKey || view.name === 'stand') { held = 'turn'; return } held = true; const at = on(e.clientX, e.clientY); if (at) { begin(at); draw(at) } })
  canvas.addEventListener('pointermove', e => { const was = pts.get(e.pointerId); if (was && pts.size === 2) { const o_ = [...pts.entries()].find(([k]) => k !== e.pointerId)[1], d = Math.hypot(e.clientX - o_[0], e.clientY - o_[1]), k = canvas.clientWidth; const h = canvas.clientHeight, v = view.to || view.v; if (view.name === 'stand') view.nudge({ turn: -(e.clientX - was[0]) / k * 60, tip: (e.clientY - was[1]) / k * 45, far: spread / Math.max(20, d) }); else { // two fingers slide the garden about, spread to come nearer, and twist to walk round it
        const m = 2 * v.far * Math.tan(v.up * Math.PI / 360) / h / 2, bend = Math.atan2(e.clientY - o_[1], e.clientX - o_[0]) - Math.atan2(was[1] - o_[1], was[0] - o_[0]); view.nudge({ x: -(e.clientX - was[0]) * m, z: -(e.clientY - was[1]) * m / Math.max(.5, Math.sin(v.tip * Math.PI / 180)), turn: Math.atan2(Math.sin(bend), Math.cos(bend)) * 180 / Math.PI, far: spread / Math.max(20, d) }) } spread = d; pts.set(e.pointerId, [e.clientX, e.clientY]); stir(); draw(null); return }
    if (was && held === 'turn') { view.nudge({ turn: -(e.clientX - was[0]) / canvas.clientWidth * 110, tip: (e.clientY - was[1]) / canvas.clientHeight * (view.name === 'stand' ? 40 : 70) }); pts.set(e.pointerId, [e.clientX, e.clientY]); stir(); return }
    const at = on(e.clientX, e.clientY); if (e.pointerType === 'mouse' || mine) { lastAt = at; draw(at && !blocked(at[0], at[1], -.6) ? at : null) } if (mine && at) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const a = on(q.clientX, q.clientY); if (a) move(a) } })
  const up = e => { pts.delete(e.pointerId); if (!pts.size) { end(); if (e.pointerType !== 'mouse') draw(null) } if (held === 'turn' && !pts.size) held = true }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!mine) draw(null) }); canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('wheel', e => { e.preventDefault(); hands(); view.nudge({ far: Math.exp(clamp(e.deltaY, -80, 80) * .0022) }); stir(); draw(null) }, { passive: false })
  addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); undo() } if (e.key === 'Escape') open(false) })
  // ---- the first minute: a bed along the fence, a tree, a path, and then eight years
  const demo = () => { const steps = [['flowers', view.aspect < .8 ? [[13.1, 10.6], [12.7, 13.5], [12.0, 16.6], [11.0, 19.4]] : [[13.5, 10.6], [13.3, 13.5], [12.9, 16.6], [12.2, 19.4]], 2.1], ['ferns', view.aspect < .8 ? [[-3.2, 10.6], [-2.9, 13.6], [-2.3, 16.6], [-1.3, 19.2]] : [[-3.6, 10.6], [-3.5, 13.6], [-3.1, 16.6], [-2.4, 19.2]], 1.9], ['trees', [[10.2, 13.2]], .5], ['paving', [[2.2, 12.6], [2.8, 15.2], [4.6, 17.4]], 1.3]]; let i = -1, t = 0, l = null, on_ = true; st.year = st.goal = 0; bar.value = 0; const me = { stop () { on_ = false; ring.classList.remove('on'); st.goal = Math.max(st.goal, 8); bar.value = st.goal; pick(tool); if (!log.length) log = did.slice(); keep() }, step (dt) { if (!on_) return; t += dt; if (i < 0) { if (t > .7) { i = 0; t = 0; l = null; pick(steps[0][0]); did.push({ t: steps[0][0], k: 'pohutukawa', p: [] }) } return } if (i >= steps.length) { if (t > .5) st.goal = Math.min(8, st.goal + dt * 2.6); bar.value = st.goal; if (st.goal >= 8) { me.stop(); own = null; pick('flowers'); say('Pick a plant and draw on the lawn.') } return }
        const [tl, path, long_] = steps[i], k = clamp(t / long_), e = k * k * (3 - 2 * k) * (path.length - 1), n = Math.min(path.length - 2, Math.floor(e)), f = e - n, a = path.length === 1 ? path[0] : [path[n][0] + (path[n + 1][0] - path[n][0]) * f, path[n][1] + (path[n + 1][1] - path[n][1]) * f]; draw(a); if (path.length === 1 ? t > .3 && !l : !l || Math.hypot(a[0] - l[0], a[1] - l[1]) > .1) { dab(tl, 'pohutukawa', a, l); did.at(-1).p.push(Math.round(a[0] * 50), Math.round(a[1] * 50)); l = a; stir() }
        if (k >= 1 && (path.length > 1 || l)) { i++; t = 0; l = null; ring.classList.remove('on'); if (i < steps.length) { pick(steps[i][0]); did.push({ t: steps[i][0], k: 'pohutukawa', p: [] }) } } } }; const did = []; return me }
  // ---- running
  let last = 0, count = 0, since = 0, vis = true, tallyAt = 0; const shownYear = { v: -1 }
  let idleAt = 0
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  motion?.addEventListener?.('change', e => {
    calm = e.matches
    if (calm && own) hands()
    stir()
    o.fresh()
  })
  const loop = t => {
    // The first timestamp also includes loading and GPU compilation. Only
    // actual frame intervals should reduce the resolution of the editor.
    const gap = last ? Math.min(500, t - last || 16) : 16, dt = Math.min(.05, gap / 1000); last = t; st.clock += dt; own?.step(dt)
    const was = st.year; st.year = calm || Math.abs(st.goal - st.year) < .006 ? st.goal : st.year + (st.goal - st.year) * (1 - Math.exp(-dt * 6)); const moving = view.step(calm ? 1 : dt); if (st.year !== was || moving || beds.stale || beds.busy > st.clock || beds.gone.length || own) quiet = 0; else quiet += gap
    if (shownYear.v !== st.year) { shownYear.v = st.year; tell() }
    if (calm) U.wind.value = 0
    else U.wind.value += ((quiet > 500 ? .72 : 1) - U.wind.value) * (1 - Math.exp(-dt * 6))
    if (quiet < 1100) { idleAt = t; if (!calm) U.time.value += dt * Math.max(.15, U.wind.value); size(); post.n = 0; frame(false); since += gap; if (++count === 40) { const ms = since / 40; if (ms > 21 && document.hasFocus()) o.fit = Math.min(o.fit, Math.max(small ? .75 : .9, o.fit * (ms > 34 ? .85 : .88))); count = since = 0 } } else {
      count = since = 0
      // Interactive downsampling must never become the still image. Restore within
      // best()'s pixel budget and seed the crossfade if the targets changed size.
      if (!post.held) {
        const { w, h } = post
        size(o.best())
        if (post.w !== w || post.h !== h) frame(false)
      }
      // A stationary camera keeps a gentle breeze, with a bounded history.
      // Reduced motion converges as before, then issues no more draw calls.
      const cap = o.fit < o.best() ? (small ? 40 : 56) : (small ? 56 : 112)
      const interval = small ? 80 : 1000 / 18
      if (calm) frame(true, cap)
      else if (post.n < 40 || t - idleAt >= interval - 1) {
        U.time.value += Math.min(.12, Math.max(0, t - idleAt) / 1000)
        idleAt = t
        frame(true, Infinity)
      }
    }
    // the counting: a tick for each thing that goes in, and the total running up to meet it
    if (beds.news) { const n = Math.min(5, beds.news); beds.news = 0; for (let i = 0; i < n; i++) sound('notch', i * .045) }
    if (t - tallyAt > 180 && (beds.busy > st.clock - .4)) { tallyAt = t; const b = sum; add(); if (sum !== b) { list(); total.classList.toggle('up', sum > b); setTimeout(() => total.classList.remove('up'), 160) } }
    if (Math.abs(sum - shown) > .5) { shown += (sum - shown) * (1 - Math.exp(-dt * 9)); $('sum').textContent = '$' + Math.round(shown).toLocaleString('en-NZ') } else if (shown !== sum) { shown = sum; $('sum').textContent = '$' + Math.round(shown).toLocaleString('en-NZ') }
  }
  let ready = false; const run = () => { if (ready && !root.classList.contains('failed')) r.setAnimationLoop(vis && !document.hidden ? loop : null) }; document.addEventListener('visibilitychange', () => { last = count = since = 0; run() }); addEventListener('resize', () => { o.again(); stir() })
  listen({ ticks: '#tray button,#trees button,.look button' })
  // every shader is made ready before the first picture, for the sun and the sky as well as for us
  let before = null; try { before = JSON.parse(localStorage.getItem(KEY) || 'null') } catch {}
  size(); view.go('garden', true); beds.tend(0); const hid = []; for (const s of [scene, sun.scene, sun.wide]) s.traverse(m => { if (!m.visible) { hid.push(m); m.visible = true } if (m.isMesh && m.count === 0) { m.count = 1; hid.push(m) } })
  try { for (const [t, s, c] of [[post.now, scene, view.place()], [sun.near.t, sun.scene, sun.near.c], [sun.far.t, sun.wide, sun.far.c]]) { r.setRenderTarget(t); await r.compileAsync(s, c); if (root.classList.contains('failed')) break } } catch (e) { console.warn(e) } for (const m of hid) { m.visible = m.isGroup ? false : m.count !== 1; if (m.count === 1) m.count = 0 } r.setRenderTarget(null)
  if (root.classList.contains('failed')) return
  if (before?.length) { redo(before); log = before; held = true; say('') } else if (new URLSearchParams(location.search).has('stay')) held = true
  st.clock = 0; frame(false); if (root.classList.contains('failed')) return
  ready = true; root.classList.add('live'); beds.stale = true; o.fresh(); run(); if (!held) if (calm) { const d = demo(); d.stop(); say('Pick a plant and draw on the lawn.') } else { say(''); setTimeout(() => { if (!held && !calm && !root.classList.contains('failed')) { own = demo() } }, 500) }
  if (window.__g) Object.assign(window.__g, { loop, hold () { ready = false; r.setAnimationLoop(null) }, begin, move, end, draw, grow, say, bar, redo, pick, add, dab, on, wipe, get rows () { return rows }, get sum () { return sum }, get log () { return log }, get quiet () { return quiet }, get fit () { return o.fit }, get own () { return own } })
}

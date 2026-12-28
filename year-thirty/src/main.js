// The page: one house, one morning, thirty years of it under your thumb.
import * as THREE from 'three/webgpu'
import { U, smooth } from './kit.js'
import { Sun } from './sun.js'
import { air as makeAir } from './air.js'
import { sky as makeSky } from './sky.js'
import { ground } from './ground.js'
import { house } from './house.js'
import { garden } from './grow.js'
import { bush } from './bush.js'
import { next as makeNext } from './next.js'
import { Post } from './post.js'
import { Eye, STANDS } from './stands.js'
import { pick, NAMES } from './notes.js'
const root = document.documentElement, $ = id => document.getElementById(id), q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches, small = q.has('small') || touch && Math.min(screen.width, screen.height) < 600, calm = matchMedia('(prefers-reduced-motion: reduce)'), test = q.has('hold') || q.has('debug')
const canvas = $('scene'), stage = $('stage'), FIRST = 2027, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const flat = e => { if (e) console.error(e); root.classList.remove('live'); root.classList.add('flat', 'failed') }
async function start () {
  const gl = q.has('gl') || !navigator.gpu, r = new THREE.WebGPURenderer({ canvas, antialias: false, alpha: false, forceWebGL: gl, powerPreference: 'high-performance' }); await r.init()
  r.setClearColor(0xcfd8e2, 1); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1)
  const when_ = [['started', performance.now()]]
  const post = new Post(r, { samples: 4 }), scene = new THREE.Scene(), sun = new Sun(r, { fine: small ? 2048 : 4096, broad: small ? 2048 : 4096 }), eye = new Eye(), st = { year: 0, goal: 0, stand: 'garden', to: null, k: 0, kept: 0, clad: 0, next: 0, ex: 1 }
  const [air, sky] = await Promise.all([makeAir(), makeSky()]); scene.add(sky.mesh)
  const [G, H, P, B] = await Promise.all([ground(sun, air, { small }), house(sun, air, sky, { small }), garden(sun, air, { small }), bush(sun, air, { small })]), N = makeNext(sun, air, G.high); scene.add(G.group, H.group, P.group, B.group, N.group); H.panes(); H.clad(0)
  // the light that comes with a tree kept small is the light of the years when it was small
  const dim = () => st.kept > .5 ? Math.min(st.year, 9) : st.year
  const put = still => { U.year.value = st.year; U.kept.value = st.kept; U.next.value = st.next; N.group.visible = st.next > .02; const by = dim(); air.set(by); G.set(by); H.set(by); P.set(st.year, st.kept > .5, still ? 1 : small ? 4 : 3) }
  const keep = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3(), lens = { r: 0, d: 14 }
  const draw = (target, [jx, jy], [lx, ly]) => { const { w, h } = post, cam = eye.cam; if (jx || jy) cam.setViewOffset(w, h, jx, jy, w, h); else cam.clearViewOffset(); if (eye.rise) { cam.projectionMatrix.elements[9] += eye.rise; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert() } P.T.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / h
    keep.copy(cam.position); if (lens.r && (lx || ly)) { const e = cam.projectionMatrix.elements; right.setFromMatrixColumn(cam.matrixWorld, 0); above.setFromMatrixColumn(cam.matrixWorld, 1); cam.position.addScaledVector(right, lx * lens.r).addScaledVector(above, ly * lens.r); cam.updateMatrixWorld(); e[8] -= lx * lens.r / lens.d * e[0]; e[9] -= ly * lens.r / lens.d * e[5]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert() }
    r.setRenderTarget(target); r.render(scene, cam); cam.position.copy(keep); cam.updateMatrixWorld() }
  // only the trees before our eyes are drawn; which they are is worked out afresh whenever we look somewhere new
  const last = [NaN, 0, 0, 0], watch = () => { const c = eye.cam, e = c.matrixWorld.elements, x = c.position.x, z = c.position.z, yaw = Math.atan2(-e[8], -e[10]), half = Math.atan(Math.tan(c.fov * Math.PI / 360) * c.aspect); if (Math.abs(x - last[0]) + Math.abs(z - last[1]) < .3 && Math.abs(yaw - last[2]) < .02 && Math.abs(half - last[3]) < .02) return; last[0] = x; last[1] = z; last[2] = yaw; last[3] = half
    const wide = half * 1.08 + .05; st.trees = B.look((a, b) => { const dx = a - x, dz = b - z, d = Math.hypot(dx, dz); if (d < 9) return true; let k = Math.atan2(dx, dz) - yaw; k = Math.abs(Math.atan2(Math.sin(k), Math.cos(k))); return k < wide + Math.asin(Math.min(1, 4 / d)) }) }
  // the sun's own pictures: one for a moving view; while it is still, one more every few frames, each from another part of its disc
  let lit = NaN, turns = 0, every = 0; const shade = still => { U.turn.value = still ? turns : 0; const key = st.year + st.kept * 100 + st.clad * 1000 + st.next * 1e4
    if (!still || post.n === 0) { if (turns || lit !== key && (still || every++ % 2 === 0 || Math.abs(lit - key) > .5 || isNaN(lit))) { sun.aim(0, 0); sun.take(false); lit = key; turns = 0 } } else if (post.n % 2 === 0) { turns++; const a = turns * 2.39996, d = Math.sqrt((turns * .618034) % 1); sun.aim(Math.cos(a) * d, Math.sin(a) * d); sun.take(false) } }
  const frame = (still, n) => { if (still && post.n >= n) return false; put(still); eye.set(st.stand, st.to, st.k, st.year, post.w, post.h, dim()); U.exposure.value = eye.ex * st.ex; post.white.value.set(...eye.white); watch(); shade(still); return post.frame(draw, still, n) }
  // ---- how sharp: as fine as the screen, less if the machine can't keep up
  const most = small ? 1.1e6 : 3.2e6, best = () => { const a = canvas.clientWidth * canvas.clientHeight || 1; return Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / a), +q.get('fit') || 9) }; let fit = best()
  const size = d => { const s = d || (fit = Math.min(fit, best())), w = Math.max(2, Math.round(canvas.clientWidth * s)), h = Math.max(2, Math.round(canvas.clientHeight * s)); if (post.w !== w || post.h !== h) { r.setSize(w, h, false); post.size(w, h) } }
  // ---- the words
  const when = $('when'), age = $('age'), bar = $('year'), note = $('note'), head = note.querySelector('h2'), text = note.querySelector('.is'), tag = note.querySelector('.tag'), sure = tag.querySelector('b'), why = tag.querySelector('span'), play = $('play'); let said = null, shown_ = -1, at_ = -1
  const words = () => { const y = Math.min(30, Math.round(st.year)), n = pick(st); if (y !== shown_) { shown_ = y; when.textContent = FIRST + y; age.textContent = y ? 'Year ' + y : 'Day one'; bar.setAttribute('aria-valuetext', (FIRST + y) + (y ? ', year ' + y : ', day one')) } if (at_ !== st.year) { at_ = st.year; bar.style.setProperty('--at', at_ / 30) }
    if (n && n !== said) { said = n; head.textContent = n.h; text.textContent = n.p.replace('{Tap}', touch ? 'Tap' : 'Click'); sure.textContent = NAMES[n.t]; tag.className = 'tag ' + n.t; why.textContent = n.s } }
  // ---- what the hand does
  let going = null, quiet = 0
  const stop = () => { if (going) { going = null; root.classList.remove('playing'); play.textContent = 'Play'; play.setAttribute('aria-label', 'Play thirty years') } }
  const go = from => { if (calm.matches) { set(st.goal >= 29.9 ? 0 : 30); return } going = { from, t: 0, back: from === 0 && st.year > .1 }; root.classList.add('playing'); play.textContent = 'Stop'; play.setAttribute('aria-label', 'Stop') }
  const set = y => { st.goal = clamp(y, 0, 30); bar.value = st.goal }
  bar.addEventListener('input', () => { stop(); hush(); st.goal = +bar.value })
  bar.addEventListener('keydown', e => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]; if (by) { e.preventDefault(); stop(); hush(); set(Math.round(st.goal) + by) } }); play.addEventListener('click', () => { hush(); if (going) stop(); else go(st.goal >= 29.5 ? 0 : st.goal) })
  const VIA = { 'garden south': [0, 1, 0], 'south bed': [0, .5, 5], 'garden bed': [.8, 1.5, 1.6] }
  const move = to => { hush(); if (st.to || to === st.stand) return; const v = VIA[st.stand + ' ' + to] || VIA[to + ' ' + st.stand] || [0, 0, 0]; if (calm.matches) { st.stand = to; quiet = 0; return } eye.via = new THREE.Vector3(...v); st.to = to; st.k = 0 }
  for (const i of document.querySelectorAll('input[name=stand]')) i.addEventListener('change', () => { if (i.checked) { if (st.to) { st.stand = st.to; st.to = null; st.k = 0 } move(i.value) } })
  for (const i of document.querySelectorAll('input[name=clad]')) i.addEventListener('change', () => { if (i.checked) { hush(); st.clad = +i.value; H.clad(st.clad); quiet = 0 } })
  for (const i of document.querySelectorAll('input[name=care]')) i.addEventListener('change', () => { if (i.checked) { hush(); st.kept = +i.value; quiet = 0 } })
  $('next').addEventListener('change', e => { hush(); st.toNext = e.target.checked ? 1 : 0; if (e.target.checked && st.stand !== 'garden' && !st.to) { document.querySelector('input[name=stand][value=garden]').checked = true; move('garden') } })
  const what = $('what'), sheet = $('sheet'); what.addEventListener('click', () => { const o = sheet.classList.toggle('open'); what.setAttribute('aria-expanded', o) })
  // a board tells you what it has had
  const pop = $('pop'), hush = () => { pop.hidden = true }, ray = new THREE.Raycaster(), tell = e => { const b = canvas.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 2 - 1, y = 1 - (e.clientY - b.top) / b.height * 2; ray.setFromCamera(new THREE.Vector2(x, y), eye.cam); const h = H.touch(ray); if (!h || !(h.k === 'boards' || h.k === 'wood') || h.name === 'door') { hush(); return }
    const rain = h.rain < 15 ? 'Hardly any rain reaches it' : `About ${Math.round(h.rain / 10) * 10} mm of rain a year reaches it, of the 1,230 that falls`, silver = h.silver == null ? 'too sheltered to silver in thirty years' : `four-fifths silver by ${FIRST + Math.round(h.silver)}`, green = h.green == null ? 'and it stays dry enough to keep the moss off' : `and moss could take from about ${FIRST + Math.round(h.green)}`
    pop.querySelector('h2').textContent = h.k === 'boards' ? st.clad === 1 ? 'Behind the paint' : 'This board' : { deck: 'This deck board', stair: 'This step', soffit: 'This lining board', pile: 'This pile' }[h.name] || 'This timber'; pop.querySelector('p').textContent = st.kept ? `${rain}. Washed and oiled, it holds its colour.` : `${rain}: ${silver}, ${green}.`
    pop.hidden = false; const w = pop.offsetWidth, t = pop.offsetHeight, px = clamp(e.clientX - b.left - w / 2, 10, b.width - w - 10), up = e.clientY - b.top - t - 18; pop.style.transform = `translate(${Math.round(px)}px,${Math.round(up < 70 ? e.clientY - b.top + 22 : up)}px)` }
  // across the picture is through the years; up and down is the page
  let hold = null; canvas.addEventListener('pointerdown', e => { if (e.button) return; hold = { x: e.clientX, y: e.clientY, from: st.goal, id: e.pointerId, far: 0 } })
  addEventListener('pointermove', e => { if (!hold || e.pointerId !== hold.id) return; const dx = e.clientX - hold.x; hold.far = Math.max(hold.far, Math.abs(dx), Math.abs(e.clientY - hold.y)); if (Math.abs(dx) > 7 || hold.on) { if (!hold.on) { hold.on = true; hold.x += Math.sign(dx) * 7; stop(); hush(); root.classList.add('dragging'); canvas.setPointerCapture?.(hold.id) } set(hold.from + (e.clientX - hold.x) / Math.min(900, innerWidth * .82) * 30) } })
  const drop = e => { if (hold && !hold.on && hold.far < 8 && e.type === 'pointerup' && e.target === canvas) { stop(); tell(e) } hold = null; root.classList.remove('dragging') }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop)
  addEventListener('keydown', e => { if (e.key === 'Escape') { hush(); sheet.classList.remove('open'); what.setAttribute('aria-expanded', false) } })
  const px = { x: 0, y: 0 }; if (matchMedia('(hover: hover)').matches) stage.addEventListener('pointermove', e => { px.x = e.clientX / innerWidth * 2 - 1; px.y = e.clientY / innerHeight * 2 - 1 }, { passive: true })
  window.__year = test ? { THREE, r, when: when_, post, scene, sun, eye, st, G, H, P, B, N, U, sky, air, frame, size, STANDS, lens, words, tell, pick, get fit () { return fit }, shot (o = {}, n = 12, d = 1) { Object.assign(st, o); st.goal = st.year; if (o.a != null) eye.a = o.a; if (o.b != null) eye.b = o.b; if (o.next != null) sun.old = true; H.clad(st.clad); size(d); post.n = 0; for (let i = 0; i < n; i++) frame(true, 999); words(); bar.value = st.year; return [post.w, post.h, r.info.render.triangles, st.trees] } } : undefined
  words(); if (q.has('hold')) { root.classList.add('live'); return }
  // ---- running
  let last_ = 0, shown = true, count = 0, since = 0; const slow = q.has('hurry') ? .5 : .05 // a slow machine sees every year go by, only later
  const loop = t => {
    const gap = Math.min(500, t - last_ || 16), dt = Math.min(slow, gap / 1000); last_ = t; const was = st.year, ax = eye.a, ay = eye.b, wn = st.next; let busy = false, rate = 9
    if (going) {
      if (going.back) { st.goal = 0; rate = 3.4; if (st.year < .06) going.back = false } // first wind it back
      else { going.t += dt; const k = clamp(going.t / Math.max(.1, 17 * (1 - going.from / 30))); st.goal = going.from + (30 - going.from) * (k * k * (3 - 2 * k) * .55 + k * .45); rate = 14; if (k >= 1) stop() }
      bar.value = st.goal }
    st.year = calm.matches || Math.abs(st.goal - st.year) < .004 ? st.goal : st.year + (st.goal - st.year) * (1 - Math.exp(-dt * rate))
    if (st.to) { st.k += dt / 2.6; if (st.k >= 1) { st.stand = st.to; st.to = null; st.k = 0 } busy = true }
    if (st.toNext != null && st.next !== st.toNext) { st.next = clamp(st.next + Math.sign(st.toNext - st.next) * dt / .9); if (st.next === st.toNext) sun.old = true; busy = true }
    eye.a += (px.x - eye.a) * (1 - Math.exp(-dt * 3.5)); eye.b += (px.y - eye.b) * (1 - Math.exp(-dt * 3.5)); if (Math.abs(px.x - eye.a) + Math.abs(px.y - eye.b) < .003) { eye.a = px.x; eye.b = px.y }
    // a second after everything stops the air stills, and then the picture is drawn over and over until it is clean
    quiet = st.year === was && ax === eye.a && ay === eye.b && wn === st.next && !busy ? quiet + gap : 0; U.wind.value += ((quiet > 900 ? 0 : 1) - U.wind.value) * (1 - Math.exp(-dt * 5))
    if (quiet < 1700) { U.time.value += dt * U.wind.value; size(); post.n = 0; frame(false); since += gap; if (++count === 40) { const ms = since / 40; if (ms > 21 && fit > (small ? .8 : 1) && document.hasFocus()) fit *= .88; else if (ms > 34 && fit > .7 && document.hasFocus()) fit *= .85; count = since = 0 } } else { count = since = 0; if (post.n === 0) size(); frame(true, small ? 24 : 48) }
    words(); if (info) info(gap, quiet >= 1700)
  }
  let info = null; if (q.has('debug')) { const d = document.createElement('pre'); d.style.cssText = 'position:absolute;z-index:9;left:10px;top:70px;margin:0;padding:8px 10px;font:12px/1.4 monospace;background:#fffc;border-radius:8px;color:#222;pointer-events:none'; stage.append(d); let a = 16; info = (g, s) => { a += (g - a) * .05; d.textContent = `${r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'} ${post.w}x${post.h} ${s ? 'still ' + post.n : (1000 / a).toFixed(0) + ' a second'}\nyear ${st.year.toFixed(2)}  ${(r.info.render.triangles / 1e6).toFixed(2)}M  trees ${st.trees}` } }
  let ready = false; const run = () => { if (ready) r.setAnimationLoop(shown && !document.hidden ? loop : null) }; new IntersectionObserver(e => { shown = e.at(-1).isIntersecting; run() }).observe(stage); document.addEventListener('visibilitychange', run)
  addEventListener('resize', () => { fit = best(); quiet = 0 }); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); r.setAnimationLoop(null); flat() })
  // every shader is made ready before the first picture, for the sun's view as well as ours, and nothing is drawn meanwhile: one drawn early would hold up all the rest
  size(); put(false); eye.set('garden', null, 0, 0, post.w, post.h); when_.push(['built', performance.now()])
  const hid = []; for (const s of [scene, sun.scene, sun.wide]) s.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true } }) // what only turns up in later years, or on asking, is made ready too
  try { for (const [t, s, c] of [[post.now, scene, eye.cam], [sun.near.t, sun.scene, sun.near.c], [sun.far.t, sun.wide, sun.far.c]]) { r.setRenderTarget(t); await r.compileAsync(s, c) } } catch (e) { console.warn(e) }
  for (const o of hid) o.visible = false
  when_.push(['ready', performance.now()]); r.setRenderTarget(null); frame(false); when_.push(['drawn', performance.now()]); ready = true; root.classList.add('live'); run()
  // it goes by itself once, until a hand takes over
  if (!calm.matches && !q.has('stay')) { let held = false; const off = () => { held = true }; for (const n of ['pointerdown', 'keydown', 'wheel']) addEventListener(n, off, { once: true, capture: true, passive: true }); setTimeout(() => { if (!held && scrollY < innerHeight * .3) go(0) }, 1900) }
}
start().catch(flat)

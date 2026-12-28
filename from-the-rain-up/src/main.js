// The page: how far down it we are is how far along the journey. The first picture needs only the hill and the drop, so they come first;
// the rest arrives behind it, and we wait at the edge of what has arrived rather than show it half made.
import * as THREE from 'three/webgpu'
import { Fn, uniform, screenUV, vec2, vec3, mix, texture, uv, vec4 } from 'three/tsl'
import { U, noise, VEIL } from './shared.js'
import { hill } from './hill.js'
import { drop } from './drop.js'
import { flock } from './flock.js'
import { Post } from './post.js'
import { fleece } from './fleece.js'
import { fibre } from './fibre.js'
import { knit } from './knit.js'
import { top } from './top.js'
import { diary } from './diary.js'
import { Trip } from './trip.js'
import { room } from './room.js'
const root = document.documentElement, $ = id => document.getElementById(id), q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches, small = q.has('small') || touch && Math.min(screen.width, screen.height) < 600, calm = matchMedia('(prefers-reduced-motion: reduce)'), test = q.has('hold') || q.has('debug')
const canvas = $('scene'), stage = $('stage'), track = $('trip'), steps = [...document.querySelectorAll('#steps li')].map(li => ({ li, a: +li.dataset.from, b: +li.dataset.to })), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const flat = e => { if (e) console.error(e); root.classList.remove('live'); root.classList.add('flat', 'failed') }
const size = m => m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m >= 100 ? Math.round(m / 10) * 10 + ' m' : m >= 9.95 ? Math.round(m) + ' m' : m >= .995 ? m.toFixed(1) + ' m' : m >= .0995 ? Math.round(m * 100) + ' cm' : m >= .00995 ? Math.round(m * 1000) + ' mm' : m >= .000995 ? (m * 1000).toFixed(1) + ' mm' : (m * 1000).toFixed(2) + ' mm'
async function start () {
  const gl = q.has('gl') || !navigator.gpu, r = new THREE.WebGPURenderer({ canvas, antialias: false, alpha: false, forceWebGL: gl, powerPreference: 'high-performance' }); await r.init()
  r.setClearColor(0xd8dde2, 1); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1)
  const post = new Post(r, { samples: 4 }), scenes = { hill: new THREE.Scene(), wool: new THREE.Scene(), cloth: new THREE.Scene(), room: new THREE.Scene() }, kit = { near: uniform(0) }, st = { s: 0, goal: 0, limit: .15 }
  const H = kit.H = await hill({ small }), D = kit.D = drop(H); scenes.hill.add(H.group, D.group); D.size(small ? 512 : 1024)
  const trip = new Trip(kit), keep = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3(); let around = true, outside = true
  const drawer = name => (target, [jx, jy], [lx, ly]) => {
    const { w, h } = post, cam = trip.cams[name === 'room' ? 'cloth' : name], R = trip.R
    if (name === 'room' && outside) { D.group.visible = false; if (trip.M) trip.M.group.visible = false; R.outside(scenes.hill, cam, w, h); if (!R.seen) { D.around(r, scenes.hill, R.eye); R.seen = true } outside = false }
    if (jx || jy) cam.setViewOffset(w, h, jx, jy, w, h); else cam.clearViewOffset()
    if (name === 'hill') { if (R) R.seen = false; H.tick(cam.position); D.V.lens.value.set(lx, ly); if (around) { D.around(r, scenes.hill, cam); around = false } }
    keep.copy(cam.position)
    if (name !== 'hill' && (lx || ly)) { // move across the lens and skew the view, so that what is in focus stays put
      const R = trip.lens.r, e = cam.projectionMatrix.elements; right.setFromMatrixColumn(cam.matrixWorld, 0); above.setFromMatrixColumn(cam.matrixWorld, 1); cam.position.addScaledVector(right, lx * R).addScaledVector(above, ly * R); cam.updateMatrixWorld(); e[8] -= lx * R / trip.lens.d * e[0]; e[9] -= ly * R / trip.lens.d * e[5]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert() }
    r.setRenderTarget(target); r.render(scenes[name], cam); cam.position.copy(keep); cam.updateMatrixWorld()
  }
  const draws = Object.fromEntries(Object.keys(scenes).map(n => [n, drawer(n)]))
  // ---- how sharp: as fine as the screen, less if the machine can't keep up
  const most = small ? 1.45e6 : 3.6e6, best = () => { const a = canvas.clientWidth * canvas.clientHeight || 1; return Math.min(devicePixelRatio || 1, small ? 2 : 2, Math.sqrt(most / a)) }; let k = 1, fit = best()
  const resize = d => { fit = Math.min(fit, best()); const s = d || fit, w = Math.max(2, Math.round(canvas.clientWidth * s)), h = Math.max(2, Math.round(canvas.clientHeight * s)); if (post.w !== w || post.h !== h) { r.setSize(w, h, false); post.size(w, h) } }
  const frame = (still, n) => { const o = trip.set(st.s, post.w, post.h, U.time.value); if (!still || post.n === 0) around = outside = true; const a = o.a || o.b, b = o.a && o.b ? o.b : null; return post.frame(draws[a], still, n, b && draws[b], o.k) }
  // ---- the words
  const across = $('across'), num = across.querySelector('b'), what = across.querySelector('span'); let said = ''
  const words = wait => { for (const t of steps) { const on = st.s >= t.a && st.s < t.b; if (t.on !== on) { t.on = on; t.li.classList.toggle('on', on) } } const v = size(trip.wide), k = v + wait; if (k !== said) { said = k; num.textContent = wait ? 'One moment' : v; what.textContent = wait ? '' : 'across' } }
  const read = () => { const b = track.getBoundingClientRect(), n = b.height - stage.clientHeight; let g = clamp(-b.top / Math.max(1, n)); if (calm.matches) { let w = steps[0], m = 9; for (const t of steps) { const c = Math.min(1, (t.a + Math.min(1, t.b)) / 2), e = Math.abs(c - g); if (e < m) { m = e; w = t } } g = w === steps[0] ? 0 : Math.min(1, (w.a + Math.min(1, w.b)) / 2) } st.goal = g }
  resize(); read(); st.s = Math.min(st.goal, st.limit)
  if (test) window.__rain = { THREE, r, post, trip, kit, H, D, U, st, scenes, resize, frame, words, get fit () { return fit }, shot (o = {}, n = 8) { if (o.t != null) U.time.value = o.t; Object.assign(st, o); resize(o.k); post.n = 0; for (let i = 0; i < n; i++) frame(true, 999); words(false); return [post.w, post.h, r.info.render.triangles, trip.wide] }, peek: async (tex, w = 1024, h = 1024, k = 1.75) => { const m = new THREE.NodeMaterial(); m.fragmentNode = vec4(texture(tex, uv()).rgb.mul(k * .62).pow(1 / 2.2), 1); const p = new THREE.QuadMesh(m); r.setSize(w, h, false); r.setRenderTarget(null); p.render(r); post.w = 0 } }
  // ---- the rest of it, a part at a time
  const idle = () => new Promise(f => (window.requestIdleCallback || setTimeout)(f, { timeout: 200 })),
  // get a scene's shaders built before it is needed. nothing is drawn meanwhile, but the page can still be scrolled
    tiny = new THREE.RenderTarget(64, 40, { type: THREE.HalfFloatType, samples: 4 }); let busy = false
  const ready = async (name, s) => {
    if (q.has('hold')) return; busy = true; const cam = trip.cams[name === 'room' ? 'cloth' : name], seen = []; try { trip.set(s, 64, 40, 0); scenes[name].traverse(o => { seen.push([o, o.visible]); o.visible = true }); r.setRenderTarget(tiny); await r.compileAsync(scenes[name], cam); r.setRenderTarget(tiny); r.render(scenes[name], cam) } catch (e) { console.warn(e) } for (const [o, v] of seen) o.visible = v; r.setRenderTarget(null); busy = false }
  const rest = async () => {
    const M = await flock(H, { small }); scenes.hill.add(M.group); M.group.visible = false; kit.M = trip.M = M; await idle(); await ready('hill', .2); st.limit = .30
    const F = trip.F = fleece({ across: small ? 900 : 1900 }); F.V.sun.value.set(.836, .214, .505).normalize(); scenes.wool.add(F.mesh)
    scenes.wool.backgroundNode = Fn(() => { const p = screenUV, n = noise(p.mul(vec2(5, 3)).add(3)).mul(.6).add(noise(p.mul(vec2(11, 7))).mul(.4)), grass = mix(vec3(.17, .118, .056), vec3(.31, .235, .125), n).mul(mix(1.35, .75, p.y)); return mix(grass, VEIL(), kit.near) })()
    const sheet = F.sheet(r, small ? 1536 : 3072), T = trip.T = top(M.tips, M.clumps, sheet, { small }), P = trip.P = diary({ small }), one = trip.one = await fibre({ round: small ? 48 : 72 }), two = trip.two = await fibre({ round: small ? 48 : 72 }); scenes.wool.add(T.group, P.mesh, one.mesh); await idle(); await ready('wool', .41); st.limit = .65
    const N = trip.N = knit(small ? { close: { n: 190, seg: 64, cols: 3, rows: 6 }, wide: { n: 72, seg: 30, cols: 12, rows: 16 } } : {}); scenes.cloth.add(N.group, two.mesh); scenes.cloth.backgroundNode = Fn(() => mix(vec3(.10, .08, .055), VEIL(), N.V.veil))(); await idle()
    const R = await room(r, H, D, N, { small }); R.match = .68; scenes.room.add(R.group); trip.R = R; await idle(); await ready('cloth', .74); await ready('room', .97); st.limit = 1; post.n = 0; root.classList.add('whole')
  }
  if (q.has('hold')) { await rest(); Object.assign(window.__rain, { M: trip.M, F: trip.F, T: trip.T, P: trip.P, N: trip.N, R: trip.R, one: trip.one, two: trip.two }); root.classList.add('live'); return }
  // ---- running
  let last = 0, shown = true, jump = 0, quiet = 0, slow = 0, count = 0, since = 0; const px = { x: 0, y: 0 }
  const loop = t => {
    if (busy) { last = t; read(); words(st.goal > st.limit + .004); return }
    const dt = Math.min(.05, (t - last) / 1000 || .016), gap = t - last; last = t; read(); const to = Math.min(st.goal, st.limit), was = st.s
    if (jump) { jump += dt / .34; if (jump >= 1.5) st.s = to; if (jump < 1.5) post.fade.value = clamp((jump - 1) * 2.4); else post.fade.value = clamp((2 - jump) * 2.4); if (jump >= 2) { jump = 0; post.fade.value = 0 } }
    else if (Math.abs(to - st.s) > .2 || calm.matches && Math.abs(to - st.s) > .001) jump = 1
    else { st.s += (to - st.s) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(to - st.s) < 2e-5) st.s = to }
    const n = trip.nudge, nx = n.x, ny = n.y; n.x += (px.x - n.x) * (1 - Math.exp(-dt * 3.5)); n.y += (px.y - n.y) * (1 - Math.exp(-dt * 3.5)); if (Math.abs(px.x - n.x) + Math.abs(px.y - n.y) < .002) { n.x = px.x; n.y = px.y }
    const still = st.s === was && nx === n.x && ny === n.y && !jump, air = st.s < .325; quiet = still ? quiet + 1 : 0
    if (!still || air) { U.time.value += dt; resize(); post.n = 0; frame(false); since += gap; if (++count === 45) { const ms = since / 45; if (ms > 27 && fit > (small ? .9 : .8) && document.hasFocus()) { fit *= .84 } count = since = 0 } } else { count = since = 0; if (quiet > 4) { if (post.n === 0) resize(); frame(true, small ? 24 : 48) } }
    words(st.goal > st.limit + .004); if (note) note(gap, still && !air)
  }
  let note = null; if (q.has('debug')) { const d = document.createElement('pre'); d.style.cssText = 'position:absolute;z-index:9;left:10px;top:70px;margin:0;padding:8px 10px;font:12px/1.4 monospace;background:#fffc;border-radius:8px;color:#222'; stage.append(d); let a = 16; note = (g, s) => { a += (g - a) * .05; d.textContent = `${r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'} ${post.w}x${post.h} ${s ? 'still ' + post.n : (1000 / a).toFixed(0) + ' a second'}\ns ${st.s.toFixed(4)} to ${st.limit}  ${(r.info.render.triangles / 1e6).toFixed(2)}M` } }
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => { px.x = e.clientX / innerWidth * 2 - 1; px.y = e.clientY / innerHeight * 2 - 1 }, { passive: true })
  const run = () => r.setAnimationLoop(shown && !document.hidden ? loop : null); new IntersectionObserver(e => { shown = e.at(-1).isIntersecting; run() }).observe(stage); document.addEventListener('visibilitychange', run)
  addEventListener('resize', () => { fit = best(); post.n = 0 }); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); r.setAnimationLoop(null); flat() })
  await ready('hill', 0); resize(); frame(false); root.classList.add('live'); run(); rest().catch(e => { console.error(e); if (st.limit < .2) flat() })
}
start().catch(flat)

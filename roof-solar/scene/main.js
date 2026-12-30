// The page: a street from above, a roof with panels on it, and the sun to drag across them.
import * as THREE from 'three/webgpu'
import { U } from '../../garden/src/kit.js'
import { Post } from '../../garden/src/post.js'
import { Sky, Sun } from './light.js'
import { World } from './world.js'
import { View } from './view.js'
import { Dial } from './dial.js'
import { desk } from './desk.js'
import { sharpness, cardWork } from '../../shared/sharp/sharp.mjs'
const root = document.documentElement, $ = id => document.getElementById(id), q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches, small = q.has('small') || touch && Math.min(screen.width, screen.height) < 600, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, test = q.has('hold') || q.has('debug')
export const HERE = new URL(import.meta.url).href.replace(/(assets|scene)\/[^/]*$/, ''), canvas = $('scene'), wrap = q.has('hold') ? 0 : 1
const flat = e => { if (e) console.error(e); root.classList.remove('live'); root.classList.add('failed'); const l = $('line'); if (l) { l.classList.remove('off'); l.textContent = 'This phone or browser can’t draw the roof. Try it on a newer one.' } }
async function start () {
  const gl = q.has('gl') || !navigator.gpu, r = new THREE.WebGPURenderer({ canvas, antialias: false, alpha: false, forceWebGL: gl, powerPreference: 'high-performance' }); await r.init(); r.setClearColor(0xcfe0ee, 1); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1)
  const post = new Post(r, { samples: 4 }), scene = new THREE.Scene(), sky = new Sky(), sun = new Sun(r, { fine: small ? 1536 : 3072, broad: small ? 2048 : 4096, dome: small ? 1024 : 2048 }), view = new View(), world = new World(r, sky, sun, { small }); scene.add(world.group); post.bloom.value = .05; post.vig.value = .06
  const dial = new Dial({ ball: $('sun'), tag: $('tag'), today: [...document.querySelectorAll('.today')], edges: $('edges'), hours: $('hours') }), st = { clock: 0, dirty: true, R: 88, tops: null, o: null }
  // the height of whatever stands at a place, and whether something stands between it and us
  const top = (x, z) => { const { tops, R } = st; if (!tops) return 0; const n = 2 * R + 1, i = Math.round(x + R), j = Math.round(z + R); return i < 0 || j < 0 || i >= n || j >= n ? -1e3 : tops[j * n + i] }; view.floor = (x, z) => { const h = top(x, z); return h < -900 ? 0 : h }
  const ground = (x, z) => { const { land, R } = st, n = 2 * R + 1, a = Math.min(n - 1.001, Math.max(0, x + R)), b = Math.min(n - 1.001, Math.max(0, z + R)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, h = (p, q) => land[(q * n + p) * 3 + 1]; return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v }
  const eye = new THREE.Vector3(), hidden = p => { eye.copy(view.cam.position); const n = 34; for (let i = 1; i < n; i++) { const t = i / n, x = p.x + (eye.x - p.x) * t, y = p.y + (eye.y - p.y) * t, z = p.z + (eye.z - p.z) * t; if (y > st.high) return false; if (top(x, z) > y + .3) return true } return false }
  const draw = (target, [jx, jy]) => { const { w, h } = post, cam = view.place(); if (jx || jy) { const e = cam.projectionMatrix.elements; e[8] -= jx * 2 / w; e[9] -= jy * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert() } U.near.value = Math.max(40, view.v.far * 1.6); r.setRenderTarget(target); r.render(scene, cam) }
  let turns = 0, fresh = true, last = ''; const light = () => { const d = dial.dir(), k = d.map(v => v.toFixed(4)).join(); if (k === last) return; last = k; const a = Math.abs(((dial.day - 357) % 365 + 547.5) % 365 - 182.5); world.P.flower.value = st.example ? Math.min(1, Math.max(0, (32 - a) / 18)) : 0; sun.s.set(...d).normalize(); sky.set(sun.s); fresh = true }
  const shade = still => { U.turn.value = still ? turns : 0; if (!still || post.n === 0) { if (fresh || turns) { sun.aim(0, 0); sun.take(); fresh = false; turns = 0 } } else if (post.n % 3 === 0) { turns++; const a = turns * 2.39996, d = Math.sqrt((turns * .618034) % 1); sun.aim(Math.cos(a) * d, Math.sin(a) * d); sun.take() } if (still) sun.part(post.n, sky) }
  const frame = (still, n) => { if (still && !post.held) post.n = 0; else if (still && post.n >= n) return false; light(); U.still.value = still ? 1 : 0; U.frame.value = still ? post.n : 0; shade(still); return post.frame(draw, still, n) }
  const most = small ? 1.1e6 : 5.3e6, best = () => { const a = canvas.clientWidth * canvas.clientHeight || 1; return Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / a), +q.get('fit') || 9) }
  const sharp = sharpness({ full: best(), card: cardWork(r), onChange: () => { post.n = 0 } })
  const size = d => { const s = d || sharp.ratio, w = Math.max(2, Math.round(canvas.clientWidth * s)), h = Math.max(2, Math.round(canvas.clientHeight * s)); if (post.w !== w || post.h !== h) { r.setSize(w, h, false); post.size(w, h) } view.aspect = w / h }
  // ---- a place, once it has been read
  const mid = b => { const { o } = st; return [b.e - o.e, b.z - o.z, -(b.n - o.n)] }
  const put = (d, photos) => { const { shapes: s, plan, about } = d; st.o = s.o || st.o; st.about = about; st.plan = plan; if (s.o) { st.R = s.R; st.tops = s.tops; st.high = s.high; st.land = s.ground.pos; world.set(s, st.o.z); const c = about.coast; world.P.coast.value.set(c ? c[0] : 0, c ? c[1] : 0, c ? 1 : 0); if (photos) world.photo(photos.near, photos.close, st.o, photos.crowns, photos.sun || about.sun, about.homes, about.tones); dial.lat = about.point.lat; dial.lon = about.point.lon; dial.memo.clear() } else world.swap(s); st.pans = s.panels; const m = mid(plan.bounds), b = plan.bounds.r; st.mid = m; st.r = b; sun.set(new THREE.Vector3(m[0], m[1] - 1, m[2]), Math.max(16, b * 1.5 + 6), st.R + 10); dial.mid.set(m[0], m[1] + .5, m[2]); dial.r = st.home ? Math.max(13, b * 1.42 + 5) : Math.max(11, b * 1.10 + 4); view.reach = st.R; fresh = true; post.held = false; last = '' }
  size(); const G = { THREE, U, r, post, scene, sky, sun, view, world, dial, st, frame, size, put, fresh: () => { fresh = true }, small, calm, canvas, most, best, hidden, top, ground, sharp, get fit () { return sharp.ratio }, again: () => { sharp.limit(best()) }, q,
    shot (n = 16, d = 1) { size(d); post.held = false; for (let i = 0; i < n; i++) frame(true, 999); post.veil.value = 1; post.show(); dial.draw(view.cam, canvas.clientWidth, canvas.clientHeight, hidden); return [post.w, post.h, r.info.render.triangles] }, quick (d = 1) { size(d); frame(false); dial.draw(view.cam, canvas.clientWidth, canvas.clientHeight, hidden); return [post.w, post.h, r.info.render.triangles] } }; if (test) window.__s = G
  await desk(G)
}
start().catch(flat)

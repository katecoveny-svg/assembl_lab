// The page: a back lawn, a tray of brushes, and what it would cost.
import * as THREE from 'three/webgpu'
import { U, LAWN, smooth } from './kit.js'
import { Sun } from './sun.js'
import { air as makeAir } from './air.js'
import { sky as makeSky } from './sky.js'
import { lawn, blocked } from './lawn.js'
import { house } from './house.js'
import { plants } from './plants.js'
import { bush } from './bush.js'
import { shore } from './shore.js'
import { Beds, KINDS, MIXES } from './beds.js'
import { Post } from './post.js'
import { View } from './view.js'
import { pool } from './pool.js'
import { desk } from './desk.js'
const root = document.documentElement, $ = id => document.getElementById(id), q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches, small = q.has('small') || touch && Math.min(screen.width, screen.height) < 600, calm = matchMedia('(prefers-reduced-motion: reduce)'), test = q.has('hold') || q.has('debug')
const canvas = $('scene'), stage = $('stage'), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const flat = e => { if (e) console.error(e); root.classList.remove('live'); root.classList.add('flat', 'failed'); const l = $('line'); if (l) { l.classList.remove('off'); l.textContent = 'This phone or browser can’t draw the garden. Try it on a newer one.' } }
async function start () {
  const gl = q.has('gl') || !navigator.gpu, r = new THREE.WebGPURenderer({ canvas, antialias: false, alpha: false, forceWebGL: gl, powerPreference: 'high-performance' }); await r.init()
  // Both backends notify Three. Preserve its bookkeeping, then stop the scene
  // and offer a fresh renderer, including when the device was lost during startup.
  const lost = r.onDeviceLost.bind(r)
  r.onDeviceLost = info => { lost(info); flat(); r.setAnimationLoop(null) }
  r.setClearColor(0xcfd8e2, 1); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1)
  const post = new Post(r, { samples: 4 }), scene = new THREE.Scene(), sun = new Sun(r, { fine: small ? 2048 : 4096, broad: 2048, dome: small ? 1024 : 2048 }), view = new View(), st = { year: 8, goal: 8, clock: 0 }
  const [air, sky] = await Promise.all([makeAir(), makeSky()]); if (root.classList.contains('failed')) return
  scene.add(sky.mesh, shore(sky).group); const [G, H, P, B] = await Promise.all([lawn(sun, air, { small }), house(sun, air, sky, { small }), plants(sun, air, { small }), bush(sun, air, { small })]); if (root.classList.contains('failed')) return
  scene.add(G.group, H.group, P.group, B.group); H.panes()
  const O = pool(sun, air, sky, G); scene.add(O.group); const beds = new Beds(G, P, air); U.exposure.value = 1.09; post.bloom.value = .026; post.vig.value = .092
  const draw = (target, [jx, jy]) => { const { w, h } = post, cam = view.place(); if (jx || jy) { const e = cam.projectionMatrix.elements; e[8] -= jx * 2 / w; e[9] -= jy * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert() } P.px.value = G.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / h; r.setRenderTarget(target); r.render(scene, cam) }
  // only what is before our eyes is drawn; which that is is worked out afresh whenever we look somewhere new
  let seen = ''; const watch = () => { const v = view.v, k = [...v.at, v.turn, v.tip, v.far, v.up, view.aspect].map(x => x.toFixed(2)).join(); if (k === seen) return; seen = k; const cam = view.place(), over = cam.position.z > 27.5 ? 1 : 0; U.near.value = Math.max(16, v.far * 1.2); if (U.over.value !== over) { U.over.value = over; fresh = true } st.tufts = G.watch(cam, small ? .7 : 1); const x = cam.position.x, z = cam.position.z, yaw = -view.v.turn * Math.PI / 180, half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) * 1.1 + .06; st.trees = B.look((a, b) => { const dx = a - x, dz = z - b, d = Math.hypot(dx, dz); if (b > 27 && z > 22 || d < 5) return false; if (d < 9) return true; let k = Math.atan2(dx, dz) - yaw; k = Math.abs(Math.atan2(Math.sin(k), Math.cos(k))); return k < half + Math.asin(Math.min(1, 5 / d)) }) }
  let turns = 0, fresh = true; const shade = still => { U.turn.value = still ? turns : 0; if (!still || post.n === 0) { if (fresh || turns) { sun.aim(0, 0); sun.take(); fresh = false; turns = 0 } } else if (post.n % 3 === 0) { turns++; const a = turns * 2.39996, d = Math.sqrt((turns * .618034) % 1); sun.aim(Math.cos(a) * d, Math.sin(a) * d); sun.take() } if (still) sun.part(post.n, 0, sky.read) }
  const set = still => { U.year.value = st.year; U.clock.value = st.clock; U.still.value = still ? 1 : 0; U.frame.value = still ? post.n : 0; if (beds.tend(st.clock)) fresh = true; if (st.pool !== beds.pool) { st.pool = beds.pool; O.set(beds.pool) } if (beds.cover || st.shadeAt !== st.year) { beds.shade(st.year); beds.cover = false; st.shadeAt = st.year; fresh = true } st.tris = P.year(st.year, still) }
  const frame = (still, n) => { if (still && !post.held) post.n = 0; else if (still && post.n >= n) return false; set(still); watch(); shade(still); return post.frame(draw, still, n) }
  const most = small ? 1.1e6 : 3.4e6, best = () => { const a = canvas.clientWidth * canvas.clientHeight || 1; return Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / a), +q.get('fit') || 9) }; let fit = best()
  const size = d => { const s = d || (fit = Math.min(fit, best())), w = Math.max(2, Math.round(canvas.clientWidth * s)), h = Math.max(2, Math.round(canvas.clientHeight * s)); if (post.w !== w || post.h !== h) { r.setSize(w, h, false); post.size(w, h) } view.size(w, h) }
  size(); view.go('garden', true)
  window.__g = test ? { THREE, r, post, scene, sun, view, st, G, H, P, B, U, sky, air, beds, O, frame, size, watch, shot (o = {}, n = 16, d = 1, still = true) { Object.assign(st, o); size(d); post.n = 0; if (!still) frame(false); for (let i = 0; i < n; i++) frame(true, 999); post.veil.value = 1; post.show(); return [post.w, post.h, r.info.render.triangles, st.tufts, st.trees, st.tris] }, quick (o = {}, d = 1) { Object.assign(st, o); size(d); post.n = 0; frame(false); return [post.w, post.h, r.info.render.triangles, st.tufts, st.trees, st.tris] } } : undefined
  if (q.has('hold')) { root.classList.add('live'); return }
  await desk({ r, post, scene, sun, view, st, G, H, P, B, O, beds, frame, size, fresh: () => { fresh = true }, small, calm: calm.matches, canvas, stage, most, best, get fit () { return fit }, set fit (v) { fit = v }, again: () => { fit = best() } })
}
start().catch(flat)

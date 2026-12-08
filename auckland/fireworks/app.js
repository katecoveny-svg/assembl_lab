// assembl lab · Auckland fireworks: where to watch. The page: a simulated show that runs on a loop and can be scrubbed,
// the viewing spots, wind, sound and the camera.
// Checks: ?still=<seconds> holds the show at that second; ?spot=<id> stands at a spot; ?ui=0 hides the panels;
// ?list=1 opens the list; ?quality=low forces the phone settings; ?wind=<from°>,<km/h> sets the wind (and says so);
// ?barges=1 adds the imagined harbour barges; ?cam=<yaw>,<dist>,<camH>,<up>,<fov> sets the harbour view.
// Homepage hero: ?embed=hero (landing/EMBED.md); &t=0.5 holds the camera path; &show=<seconds> holds the show.
import { loadTerrain } from './terrain.mjs';
import { SPOTS, TOWER, EYE_HEIGHT, placeSpot, sightline, assess, windVector, compass8, fmtKm, fmtDelay } from './spots.mjs';
import { buildShow, DURATION, MIDNIGHT } from './show.mjs';
import { HERO_EMBED_ORIGIN_OK } from '../live/hero-path.mjs';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const EMBED = q.get('embed') === 'hero', BARE = q.get('ui') === '0', STILL = q.has('still') ? Number(q.get('still')) : q.has('show') ? Number(q.get('show')) : null;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !q.has('still') && !EMBED;
const phone = q.get('quality') === 'low' || matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1100px)').matches;
if (EMBED) document.body.classList.add('embed'); if (BARE) document.body.classList.add('bare');
const hasWebGL = (() => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } })();

// ---------------------------------------------------------------------------------------------- state
const TYPICAL = { fromDeg: 225, kmh: 15 }; // Auckland's prevailing wind is from the south-west
const START_T = MIDNIGHT + 0.9;            // open a moment before the big midnight volley, so the first thing seen is a burst
const wrap = (t) => ((t % DURATION) + DURATION) % DURATION;
const state = { wind: { ...TYPICAL, label: 'typical, not live' }, cloud: 25, spots: [], current: null, barges: q.get('barges') === '1', t: STILL != null ? wrap(STILL) : START_T, playing: false, terrain: null };
let three = null; // filled when the 3D scene is up

// ---------------------------------------------------------------------------------------------- wind (live when the feed carries a direction, otherwise a stated typical wind)
async function loadWind() {
  if (q.has('wind')) { const [d, k] = q.get('wind').split(',').map(Number); if (Number.isFinite(d) && Number.isFinite(k)) { state.wind = { fromDeg: d, kmh: k, label: 'set for checking, not live' }; return; } }
  try {
    const r = await fetch('/api/live/?feeds=weather&place=auckland', { headers: { accept: 'application/json' } }); if (!r.ok) throw new Error('live ' + r.status);
    const v = (await r.json()).feeds?.weather?.values;
    if (v && Number.isFinite(v.cloudPct)) state.cloud = v.cloudPct;
    // the smoke needs the direction; a speed alone is not enough to say where the smoke goes
    if (!v || !Number.isFinite(v.windKmh) || !Number.isFinite(v.windFromDeg)) throw new Error('the feed has no wind direction');
    const at = String(v.at || '').slice(11, 16); // Auckland local time from the feed, hh:mm
    state.wind = { fromDeg: v.windFromDeg, kmh: v.windKmh, label: at ? `live ${at}` : 'live' };
  } catch (e) { state.wind = { ...TYPICAL, label: 'typical, not live' }; console.info('Live wind not available; using the typical south-westerly.', String(e.message || e)); }
}
const DIRNAME = { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' };
function windText() {
  const w = state.wind, from = compass8(w.fromDeg), to = compass8(w.fromDeg + 180);
  $('wind-line').textContent = `Wind ${from} ${Math.round(w.kmh)} km/h · ${w.label}`;
  $('wind-say').textContent = w.kmh < 4 ? 'Little wind: the smoke hangs over the tower.' : `Smoke drifts ${DIRNAME[to]}.`;
}

// ---------------------------------------------------------------------------------------------- the list
function sightText(s) {
  const l = s.sight.lowest;
  if (l == null) return s.sight.bursts ? 'tower hidden, high bursts show' : 'tower hidden';
  if (l <= 20) return 'whole tower in view';
  return `top ${Math.round((TOWER.top - l) / 10) * 10} m of tower in view`;
}
function assessAll() {
  const w = windVector(state.wind.fromDeg, state.wind.kmh);
  state.spots = state.spots.map((s) => assess(s, state.terrain, w)).sort((a, b) => b.score - a.score);
}
function renderList() {
  const ol = $('spot-list'); ol.textContent = '';
  for (const s of state.spots) {
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.className = 'spot'; b.dataset.id = s.id;
    if (state.current === s.id) b.setAttribute('aria-current', 'true');
    const smoke = s.smoke >= 0.55 ? `<span class="warn">${s.smokeWord}</span>` : s.smokeWord;
    b.innerHTML = `<span class="spot__name">${s.name}</span><span class="spot__score" aria-label="Our score from here: ${s.score} out of 100">${s.score}</span>` +
      `<span class="spot__meta">${fmtKm(s.distance)} · sound +${fmtDelay(s.delay)} · ${smoke}<br>${sightText(s)}</span>`;
    b.addEventListener('click', () => goSpot(s.id)); li.append(b); ol.append(li);
  }
  const best = state.spots[0]; $('spots-best').textContent = best ? best.name.split(' / ')[0] : '';
  windText();
}
function hereText() {
  const s = state.spots.find((x) => x.id === state.current), el = $('here');
  if (!s || EMBED || BARE) { el.hidden = true; return; }
  el.hidden = false; el.innerHTML = `<b>${s.name}</b><span class="mono">${fmtKm(s.distance)} · sound +${fmtDelay(s.delay)} · ${s.smokeWord}</span>`;
}

// ---------------------------------------------------------------------------------------------- timeline UI
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let scrubbing = false, shownSec = -1;
function showClock() {
  const t = state.t, sec = Math.floor(t);
  const s = $('scrub'); if (!scrubbing) s.value = t; s.style.setProperty('--p', (t / DURATION * 100).toFixed(2) + '%');
  if (sec === shownSec) return; shownSec = sec;
  $('clock').textContent = fmt(t);
  s.setAttribute('aria-valuetext', `${Math.floor(t / 60)} minutes ${sec % 60} seconds of ${DURATION / 60}`);
}
function setPlaying(p) {
  state.playing = p; $('play').setAttribute('aria-label', p ? 'Pause' : 'Play');
  $('play-ico').setAttribute('d', p ? 'M7 4.5h3.6v15H7zM13.4 4.5H17v15h-3.6z' : 'M7 4.5v15l12-7.5z');
  if (three) three.audio.seek(state.t, three.ear());
}
function seek(t) { state.t = wrap(t); if (three) three.audio.seek(state.t, three.ear()); showClock(); }
function wireUI() {
  $('play').addEventListener('click', async () => { if (document.body.classList.contains('still')) { document.body.classList.remove('still'); await ensure3D(); setPlaying(true); return; } setPlaying(!state.playing); });
  const s = $('scrub');
  s.addEventListener('input', () => { scrubbing = true; seek(Number(s.value)); }); s.addEventListener('change', () => { scrubbing = false; });
  s.addEventListener('pointerup', () => { scrubbing = false; });
  $('sound').addEventListener('click', async () => {
    if (!three) await ensure3D(); if (!three) return;
    const on = !three.audio.on; if (on) await three.audio.enable(); else three.audio.disable();
    soundLabel(); three.audio.seek(state.t, three.ear()); if (on && !state.playing) setPlaying(true);
  });
  const bargeLabel = () => { $('sim-barges').hidden = !state.barges; document.body.classList.toggle('barges-on', state.barges); };
  $('barges').addEventListener('change', () => { state.barges = $('barges').checked; bargeLabel(); three?.rebuildShow(); });
  $('barges').checked = state.barges; bargeLabel();
  $('wide').addEventListener('click', () => goWide());
  const grip = $('spots-grip'), panel = $('spots');
  const open = (o) => { panel.dataset.open = String(o); grip.setAttribute('aria-expanded', String(o)); };
  open(q.get('list') === '1'); grip.addEventListener('click', () => { open(panel.dataset.open !== 'true'); three?.reframe(); }); // closed until asked for: the scene is the page
  addEventListener('keydown', (e) => { if (e.target.closest?.('input, button, a, summary, label')) return; if (e.code === 'Space') { e.preventDefault(); $('play').click(); } });
}
const soundLabel = () => { const on = !!three?.audio.on; $('sound').setAttribute('aria-pressed', String(on)); $('sound').setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); };

// ---------------------------------------------------------------------------------------------- camera moves
function goSpot(id) {
  state.current = id; for (const b of document.querySelectorAll('.spot')) b.toggleAttribute('aria-current', false), b.dataset.id === id && b.setAttribute('aria-current', 'true');
  hereText(); if (matchMedia('(max-width: 760px)').matches) { $('spots').dataset.open = 'false'; $('spots-grip').setAttribute('aria-expanded', 'false'); }
  $('wide').hidden = false;
  const s = state.spots.find((x) => x.id === id); if (three && s) three.standAt(s);
}
function goWide() { state.current = null; for (const b of document.querySelectorAll('.spot')) b.removeAttribute('aria-current'); hereText(); $('wide').hidden = true; three?.wide(); }

// ---------------------------------------------------------------------------------------------- 3D
let starting = null;
function ensure3D() { return starting || (starting = start3D().catch((e) => { console.error(e); fallback('The 3D picture could not start on this device. The list still works.'); })); }
function fallback(msg) {
  document.body.classList.add('still', 'nogl');
  $('spots').dataset.open = 'true'; $('spots-grip').setAttribute('aria-expanded', 'true');
  if (msg) { $('fallback').textContent = msg; $('fallback').hidden = false; }
}

async function start3D() {
  const T = await import('three');
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }, { createCity }, { createFireworks }, { createAudio }] = await Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js'), import('three/addons/postprocessing/ShaderPass.js'),
    import('./city.mjs'), import('./fireworks.mjs'), import('./audio.mjs')]);
  const canvas = $('scene'), terrain = state.terrain;
  // plain WebGL 2 (not the WebGPU renderer): the path that headless checks can prove, and the one iPhones draw reliably
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: STILL != null });
  const dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75); renderer.setPixelRatio(dpr);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.info.autoReset = false; // the post chain renders several times a frame; count the whole frame
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, 2, 200000);
  const city = createCity({ renderer, scene, terrain, phone, reflect: true });
  const density = phone ? 0.6 : 1.2, trail = 1;
  let show = buildShow({ barges: state.barges, density }), fw = createFireworks(show, { scene, cityFlash: city.flash, glade: city.glade, trail }), audio = createAudio(show);

  // the scene is drawn into a half-float buffer, multisampled (phones too: tile GPUs resolve it nearly free)
  const size = new T.Vector2(), composer = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  // many stars stacked on one pixel add up to thousands: cap the light before the glow so it stays a soft round halo.
  // Any NaN or infinite pixel is zeroed here, before the bloom can spread it over the whole frame (see fireworks.mjs).
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float m = max(c.r, max(c.g, c.b)); bool bad = !(m >= 0.0 && m < 60000.0) || any(isnan(c)) || any(isinf(c)); c = bad ? vec3(0.0) : max(c, vec3(0.0)); m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * (m > 5.0 ? 5.0 / m : 1.0), 1.0); }' }));
  const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.42, 0.42, 1.0); composer.addPass(bloom); composer.addPass(new OutputPass());

  // -------- camera: stand (look around from one place) or orbit (circle a point). One set of gestures for both.
  const cam = { mode: 'orbit', pos: new T.Vector3(), yaw: 0, pitch: 0, fov: 36, target: new T.Vector3(TOWER.x, TOWER.ground + 215, TOWER.z), dist: 3000, fly: null };
  let moved = false; // the viewer has dragged or zoomed: leave their view alone
  canvas.addEventListener('pointerdown', () => { moved = true; }); canvas.addEventListener('wheel', () => { moved = true; }, { passive: true });
  const dirOf = (yaw, pitch) => new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); // yaw 0 = north
  const poseOrbit = () => { cam.pos.copy(cam.target).addScaledVector(dirOf(cam.yaw, cam.pitch), -cam.dist); const g = terrain.heightAt(cam.pos.x, cam.pos.z) + 3; if (cam.pos.y < g) cam.pos.y = g; };
  function apply() {
    if (cam.mode === 'orbit') poseOrbit();
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    if (cam.mode === 'orbit') camera.lookAt(cam.target); else camera.lookAt(cam.pos.clone().add(dirOf(cam.yaw, cam.pitch)));
    const d = camera.position.distanceTo(cam.target); camera.near = cam.mode === 'stand' ? 0.6 : Math.max(2, d * 0.004); camera.far = 200000; camera.updateProjectionMatrix();
  }
  const portrait = () => canvas.clientWidth < canvas.clientHeight;
  // the part of the screen not under a panel: the show is framed there, not behind the list or the timeline
  function freeArea() {
    const W = canvas.clientWidth, H = canvas.clientHeight; let l = 0, t = 0, r = W, b = H;
    if (!EMBED && !BARE) {
      const bar = $('bar').getBoundingClientRect(), sp = $('spots').getBoundingClientRect(), here = $('here');
      if (bar.height) b = Math.min(b, bar.top);
      t = Math.max(t, $('top').getBoundingClientRect().bottom);
      if (sp.height > 120 && sp.width < W * 0.6) l = sp.right; else if (sp.height > 120) b = Math.min(b, sp.top); else t = Math.max(t, sp.bottom);
      if (!here.hidden && W < 761) t = Math.max(t, here.getBoundingClientRect().bottom);
    }
    return { W, H, w: Math.max(80, r - l), h: Math.max(80, b - t), dx: (l + r) / 2 - W / 2, dy: (t + b) / 2 - H / 2 };
  }
  function applyOffset() { const f = freeArea(); if (Math.abs(f.dx) < 2 && Math.abs(f.dy) < 2) camera.clearViewOffset(); else camera.setViewOffset(f.W, f.H, -f.dx, -f.dy, f.W, f.H); }
  // the harbour view: low over the Waitematā north of the city, the tower and its bursts large, their light on the water
  const camArg = (q.get('cam') || '').split(',').map(Number);
  const WIDE = () => {
    const fa = freeArea(), tall = portrait();
    // yaw: from the camera to the tower (0 = north); dist: metres from the aim point; camH: the camera's height above the
    // water; up: the aim point's height above the tower's base
    let o = state.barges ? { yaw: Math.PI * 0.915, dist: 3300, camH: 60, up: 170, fov: tall ? 58 : 36 } : (tall ? { yaw: 2.92, dist: 2300, camH: 18, up: 150, fov: 38 } : { yaw: 2.92, dist: 2200, camH: 18, up: 200, fov: 25 });
    if (camArg.length === 5 && camArg.every(Number.isFinite)) o = { yaw: camArg[0], dist: camArg[1], camH: camArg[2], up: camArg[3], fov: camArg[4] };
    // a narrow or short free area (the list open beside or under the show) needs more distance to keep the bursts whole
    const squeeze = Math.min(1.9, Math.max(1, Math.max(fa.W / fa.w, fa.H / fa.h) * 0.85)), dist = o.dist * squeeze;
    const pitch = Math.asin(Math.max(-0.5, Math.min(0.5, (TOWER.ground + o.up - o.camH) / dist)));
    return { yaw: o.yaw, pitch, dist, fov: o.fov, target: new T.Vector3(TOWER.x + (state.barges ? 250 : 0), TOWER.ground + o.up, TOWER.z) };
  };
  function standPose(s) {
    // frame what there is to see from here: the tower's upper half and the bursts over it, the harbour shells when the
    // barges are on, and from the water's edge some of the reflections below
    const az = (x, z) => Math.atan2(x - s.x, -(z - s.z)), yawT = az(TOWER.x, TOWER.z), dT = Math.hypot(TOWER.x - s.x, TOWER.z - s.z);
    const pts = [[TOWER.x, TOWER.ground + 150, TOWER.z, 150], [TOWER.x, TOWER.ground + 470, TOWER.z, 120]];
    if (state.barges) for (const b of show.barges) pts.push([b[0], 300, b[2], 150], [b[0], s.water > 0.25 ? -60 : 60, b[2], 60]);
    let lo = Infinity, hi = -Infinity, pLo = Infinity, pHi = -Infinity;
    for (const [x, y, z, r] of pts) {
      const d = Math.hypot(x - s.x, z - s.z), m = Math.atan2(r, d); let a = az(x, z) - yawT; a = Math.atan2(Math.sin(a), Math.cos(a));
      lo = Math.min(lo, a - m); hi = Math.max(hi, a + m); const el = Math.atan2(y - s.eye, d); pLo = Math.min(pLo, el - m * 0.5); pHi = Math.max(pHi, el + m * 0.5);
    }
    // fit to the free part of the screen, then widen so the whole canvas keeps that scale
    const fa = freeArea(), needH = (hi - lo) * 1.06, needV = (pHi - pLo) * 1.1;
    const vFromH = 2 * Math.atan(Math.tan(Math.min(2.4, needH) / 2) * fa.H / fa.w), vFromV = 2 * Math.atan(Math.tan(Math.min(2.4, needV) / 2) * fa.H / fa.h);
    let fov = Math.max(vFromV, vFromH) * 180 / Math.PI, yaw = yawT + (lo + hi) / 2, pitch = (pLo + pHi) / 2;
    if (fov > 72) { fov = 72; yaw = yawT; pitch = Math.atan2(TOWER.ground + 260 - s.eye, dT); } // too close to fit it all: face the tower
    return { pos: new T.Vector3(s.x, s.eye, s.z), yaw, pitch, fov: Math.max(12, fov) };
  }
  const ease = (k) => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  function flyTo(to, dur = 3200) {
    const fromDir = new T.Vector3(); camera.getWorldDirection(fromDir);
    const from = { pos: camera.position.clone(), look: camera.position.clone().addScaledVector(fromDir, 2000), fov: camera.fov };
    const toLook = to.mode === 'orbit' ? to.target.clone() : to.pos.clone().addScaledVector(dirOf(to.yaw, to.pitch), 2000);
    if (reduced || STILL != null || dur <= 0) { Object.assign(cam, to, { fly: null }); if (to.pos) cam.pos.copy(to.pos); apply(); return; }
    const span = from.pos.distanceTo(to.pos);
    cam.fly = { t0: performance.now(), dur: Math.min(4200, Math.max(1800, dur * (0.6 + span / 6000))), from, to, toLook, lift: Math.min(520, span * 0.16) };
  }
  function stepFly(now) {
    const f = cam.fly; if (!f) return;
    const k = Math.min(1, (now - f.t0) / f.dur), e = ease(k);
    camera.position.lerpVectors(f.from.pos, f.to.pos, e); camera.position.y += Math.sin(Math.PI * e) * f.lift;
    const g = terrain.heightAt(camera.position.x, camera.position.z) + 2.2; if (camera.position.y < g) camera.position.y = g;
    camera.fov = f.from.fov + (f.to.fov - f.from.fov) * e; camera.lookAt(f.from.look.clone().lerp(f.toLook, ease(Math.min(1, k * 1.25)))); camera.near = 1; camera.updateProjectionMatrix();
    if (k >= 1) { Object.assign(cam, f.to, { fly: null }); cam.pos.copy(f.to.pos); apply(); }
  }
  const orbitPose = (o) => { const c = { mode: 'orbit', target: new T.Vector3(TOWER.x, TOWER.ground + 215, TOWER.z), ...o, pos: new T.Vector3() }; cam.target.copy(c.target); c.pos.copy(c.target).addScaledVector(dirOf(c.yaw, c.pitch), -c.dist); return c; };
  function standAt(s, dur) { const p = standPose(s); flyTo({ mode: 'stand', ...p }, dur); fw.setViewer(s); audio.seek(state.t, { x: s.x, y: s.eye, z: s.z }); }
  function wide(dur) { moved = false; flyTo(orbitPose(WIDE()), dur); fw.setViewer(null); fw.uniforms.uHaze.value = 0; }
  const ear = () => { const s = state.spots.find((x) => x.id === state.current); return s && cam.mode === 'stand' ? { x: s.x, y: s.eye, z: s.z } : { x: camera.position.x, y: camera.position.y, z: camera.position.z }; };

  // gestures: drag to look or orbit, pinch or wheel to zoom, arrows to turn, WASD to walk when standing
  const ptr = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); cam.fly = cam.fly && null; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  const zoom = (f) => { if (cam.mode === 'orbit') cam.dist = Math.min(14000, Math.max(260, cam.dist * f)); else cam.fov = Math.min(70, Math.max(6, cam.fov * f)); };
  canvas.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0) zoom(pinch / d); pinch = d; return; }
    const k = (cam.fov * Math.PI / 180) / canvas.clientHeight; // drag one screen height = one field of view
    if (cam.mode === 'stand') { cam.yaw -= dx * k; cam.pitch = Math.min(1.45, Math.max(-0.6, cam.pitch + dy * k)); }
    else { cam.yaw -= dx * 0.005; cam.pitch = Math.min(0.12, Math.max(-1.45, cam.pitch - dy * 0.004)); }
    if (!state.current) $('wide').hidden = false;
  });
  const up = (e) => { ptr.delete(e.pointerId); pinch = 0; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); $('wide').hidden = false; }, { passive: false });
  const keys = new Set();
  addEventListener('keydown', (e) => { if (e.target.closest?.('input, button, a, summary, label')) return; keys.add(e.code); });
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  function stepKeys(dt) {
    if (!keys.size || cam.fly) return;
    const turn = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0), tilt = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
    cam.yaw -= turn * dt * 0.8 * (cam.mode === 'stand' ? -1 : 1) * -1; cam.pitch = Math.min(cam.mode === 'stand' ? 1.45 : 0.12, Math.max(cam.mode === 'stand' ? -0.6 : -1.45, cam.pitch + tilt * dt * 0.5));
    if (cam.mode === 'stand') { // walk at a brisk pace, feet on the ground
      const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      if (f || r) { const sp = (keys.has('ShiftLeft') ? 40 : 9) * dt, nx = cam.pos.x + (Math.sin(cam.yaw) * f + Math.cos(cam.yaw) * r) * sp, nz = cam.pos.z + (-Math.cos(cam.yaw) * f + Math.sin(cam.yaw) * r) * sp; if (terrain.isLand(nx, nz)) { cam.pos.x = nx; cam.pos.z = nz; cam.pos.y = terrain.groundAt(nx, nz) + EYE_HEIGHT; } }
    }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); renderer.getDrawingBufferSize(size); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    bloom.resolution.set(size.x / 2, size.y / 2); fw.uniforms.uPx.value = dpr; fw.uniforms.uRes.value.copy(size);
    if (!state.current && cam.mode === 'orbit' && !cam.fly && !EMBED) Object.assign(cam, orbitPose(WIDE()));
  }
  addEventListener('resize', resize); resize();

  // the tower's floodlighting follows the show: rose before midnight, then gold, violet, amber, blue and rose
  const towerCol = (t) => { const c = t < MIDNIGHT ? [0.95, 0.42, 0.58] : t < 62 ? [1, 0.78, 0.42] : t < 122 ? [0.75, 0.3, 1.0] : t < 182 ? [1, 0.6, 0.2] : t < 242 ? [0.2, 0.75, 1] : [1, 0.5, 0.62]; return c; };
  const tc = new T.Vector3(...towerCol(state.t));

  // -------- hero embed path: t 0 → 1, wide over the harbour → low on the water → close on the tower
  const HERO = [{ yaw: Math.PI * 1.04, pitch: 0.03, dist: 3900, fov: 40 }, { yaw: Math.PI * 0.94, pitch: 0.09, dist: 2250, fov: 36 }, { yaw: Math.PI * 0.8, pitch: -0.1, dist: 820, fov: 46 }];
  function heroPose(t) {
    const x = Math.min(1, Math.max(0, Number(t) || 0)) * (HERO.length - 1), i = Math.min(HERO.length - 2, Math.floor(x)), k = x - i, s = k * k * (3 - 2 * k), a = HERO[i], b = HERO[i + 1];
    cam.mode = 'orbit'; cam.fly = null; for (const key of ['yaw', 'pitch', 'dist', 'fov']) cam[key] = a[key] + (b[key] - a[key]) * s; if (portrait()) { cam.dist *= 1.35; cam.fov += 10; }
  }

  let last = performance.now(), frames = 0, ready = false, running = true, lastT = state.t;
  const stats = { calls: 0, triangles: 0, points: 0, frameMs: 0 };
  function frame(now) {
    if (!running) return; requestAnimationFrame(frame);
    // a frame's timestamp can be earlier than the moment the loop was set up, so the first step is never negative
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
    if (state.playing) { state.t = wrap(state.t + dt); showClock(); }
    if (state.t < lastT - 1) audio.seek(state.t, ear()); // the show came round again (or was scrubbed back)
    lastT = state.t; if (state.playing) audio.tick(state.t);
    applyOffset(); stepKeys(dt); if (cam.fly) stepFly(now); else apply();
    const w = windVector(state.wind.fromDeg, state.wind.kmh); fw.setWind(w);
    city.water.uWind.value.set(w.x, w.z); city.water.uRough.value = 0.35 + Math.min(1.0, state.wind.kmh / 40); // calm enough to carry the bursts as long streaks city.uCloud.value = state.cloud / 100;
    const glow = fw.setTime(state.t); city.uGlow.value.copy(glow);
    tc.lerp(new T.Vector3(...towerCol(state.t)), 0.04); city.uTower.value.copy(tc).multiplyScalar(1 + Math.min(0.5, glow.length() * 0.2));
    city.uTime.value = reduced ? 0 : now / 1000; city.setCamera(camera);
    fw.uniforms.uScale.value = size.y / (2 * Math.tan(camera.fov * Math.PI / 360));
    const t0 = performance.now(); renderer.info.reset(); composer.render();
    Object.assign(stats, { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, frameMs: +(performance.now() - t0).toFixed(1) });
    if (++frames === 3 && !ready) { ready = true; canvas.classList.add('on'); $('poster').classList.add('gone'); document.documentElement.dataset.ready = '1'; if (EMBED) parent.postMessage({ type: 'assembl-hero-ready' }, '*'); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { running = false; } else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } });

  // the list opening or closing changes the free part of the screen: reframe the harbour view if that is what is shown
  const reframe = () => { if (!state.current && !moved && !EMBED) requestAnimationFrame(() => flyTo(orbitPose(WIDE()), 700)); };
  three = { audio, ear, standAt, wide, reframe,
    rebuildShow() { scene.remove(fw.group); fw.group.traverse((o) => { o.geometry?.dispose(); }); show = buildShow({ barges: state.barges, density }); fw = createFireworks(show, { scene, cityFlash: city.flash, glade: city.glade, trail }); fw.uniforms.uPx.value = dpr; fw.uniforms.uRes.value.copy(size);
      const on = audio.on; audio = createAudio(show); three.audio = audio; if (on) audio.enable(); const s = state.spots.find((x) => x.id === state.current); fw.setViewer(s || null); audio.seek(state.t, ear());
      if (!s) wide(); else standAt(s); },
    counts: () => show.counts, cam, camera, renderer };
  // first view
  if (EMBED) {
    heroPose(q.has('t') ? q.get('t') : 0); state.t = STILL != null ? wrap(STILL) : START_T; state.playing = STILL == null;
    addEventListener('message', (e) => { if (!HERO_EMBED_ORIGIN_OK(e.origin)) return; if (e.data?.type === 'assembl-hero-scroll') heroPose(e.data.t); });
  } else {
    const s0 = state.spots.find((x) => x.id === (state.current || q.get('spot')));
    if (s0) { state.current = s0.id; Object.assign(cam, { mode: 'stand', ...standPose(s0) }); fw.setViewer(s0); hereText(); renderList(); $('wide').hidden = false; } else Object.assign(cam, orbitPose(WIDE()));
  }
  apply(); requestAnimationFrame(frame);
  window.__fireworks = { state, three, seek, goSpot, goWide };
  window.__fwStats = () => ({ ...stats, counts: show.counts, t: +state.t.toFixed(2), dpr, size: [size.x, size.y], cam: { mode: cam.mode, x: Math.round(camera.position.x), y: Math.round(camera.position.y), z: Math.round(camera.position.z), fov: +camera.fov.toFixed(1) }, water: terrain.isLand(camera.position.x, camera.position.z) ? 'land' : 'water' });
}

// ---------------------------------------------------------------------------------------------- boot
(async function boot() {
  if (!EMBED) wireUI();
  showClock();
  const windReady = loadWind();
  try {
    state.terrain = await loadTerrain();
    state.spots = SPOTS.map((s) => { const p = placeSpot(s, state.terrain); p.sight = sightline(p, state.terrain); return p; });
    await windReady; assessAll(); if (!EMBED) renderList();
  } catch (e) { console.error(e); $('wind-line').textContent = 'The map data could not be loaded.'; return; }
  if (!hasWebGL) return fallback('This browser cannot draw the 3D picture (no WebGL 2). The picture is a still from the simulation; the list is worked out the same way.');
  if (reduced) { // reduced motion: the still and the list; the moving picture only if asked for (the play button)
    document.body.classList.add('still'); $('spots').dataset.open = 'true'; $('spots-grip').setAttribute('aria-expanded', 'true');
    return;
  }
  await ensure3D();
  if (STILL == null && !EMBED) setPlaying(true); // the show runs on its own, silent until Sound is tapped
})();

// assembl lab · Auckland fireworks: where to watch. The page: a simulated show that runs on a loop and can be scrubbed,
// the viewing spots, wind, sound and the camera.
// Checks: ?still=<seconds> holds the show at that second; ?spot=<id> stands at a spot; ?ui=0 hides the panels;
// ?list=1 opens the list; ?quality=low forces the phone settings; ?wind=<from°>,<km/h> sets the wind (and says so);
// ?barges=1 adds the imagined harbour barges; ?cam=<yaw>,<dist>,<camH>,<up>,<fov> sets the harbour view.
// ?chapter=1 shares the homepage opening and interactive shells with the standalone tool.
// Homepage hero: ?embed=hero (landing/EMBED.md); &t=0.5 holds the camera path; &show=<seconds> holds the show.
import { loadTerrain } from './terrain.mjs';
import { SPOTS, TOWER, EYE_HEIGHT, placeSpot, sightline, assess, windVector, compass8, fmtKm, fmtDelay } from './spots.mjs';
import { buildShow, DURATION, MIDNIGHT, STRIDE, KIND, COL } from './show.mjs';
import { HERO_EMBED_ORIGIN_OK } from '../live/hero-path.mjs';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const EMBED = q.get('embed') === 'hero', BARE = q.get('ui') === '0', STILL = q.has('still') ? Number(q.get('still')) : q.has('show') ? Number(q.get('show')) : null;
const chapter = q.get('chapter') === '1' || (!EMBED && !BARE &&
  !['chapter', 'spot', 'show', 'still', 'list', 'cam', 'barges'].some((key) => q.has(key)));
if (chapter) document.body.classList.add('chapter');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !q.has('still') && (!EMBED || chapter);
const phone = q.get('quality') === 'low' || matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1100px)').matches;
if (EMBED) document.body.classList.add('embed'); if (BARE) document.body.classList.add('bare');
const hasWebGL = (() => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } })();

// ---------------------------------------------------------------------------------------------- state
const TYPICAL = { fromDeg: 225, kmh: 15 }; // Auckland's prevailing wind is from the south-west
const START_T = chapter ? 244.6 : MIDNIGHT + 1.65; // begin during a volley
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
    state.wind = { fromDeg: v.windFromDeg, kmh: v.windKmh, label: at ? `weather feed ${at}` : 'weather feed' };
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
  const best = state.spots[0]; $('spots-best').textContent = best ? `best: ${best.name.split(' / ')[0]}` : '';
  windText();
}
function hereText() {
  const s = state.spots.find((x) => x.id === state.current), el = $('here');
  if (!s || EMBED || BARE) { el.hidden = true; return; }
  el.hidden = false; el.innerHTML = `<b>From ${s.name}</b><span class="mono">${fmtKm(s.distance)} · sound +${fmtDelay(s.delay)} · ${s.smokeWord}</span>`;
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
  const full = $('full');
  if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    full.hidden = false;
    full.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { full.hidden = true; }
    });
    document.addEventListener('fullscreenchange', () => {
      full.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
    });
  }
  $('play').addEventListener('click', async () => { if (document.body.classList.contains('still')) { document.body.classList.remove('still'); await ensure3D(); if (three) setPlaying(true); return; } setPlaying(!state.playing); });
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
  const grip = $('spots-grip');
  openList(q.get('list') === '1'); grip.addEventListener('click', () => { openList($('spots').dataset.open !== 'true'); three?.reframe(); }); // closed until asked for: the scene is the page
  $('spots-close').addEventListener('click', () => { openList(false); three?.reframe(); grip.focus(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('spots').dataset.open === 'true') { openList(false); three?.reframe(); } });
  addEventListener('keydown', (e) => { if (e.target.closest?.('input, button, a, summary, label')) return; if (e.code === 'Space') { e.preventDefault(); $('play').click(); } });
}
function openList(o) { $('spots').dataset.open = String(o); $('spots-grip').setAttribute('aria-expanded', String(o)); document.body.classList.toggle('spots-open', o); }
const soundLabel = () => { const on = !!three?.audio.on; $('sound').setAttribute('aria-pressed', String(on)); $('sound').setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); };

// ---------------------------------------------------------------------------------------------- kinetic words
// Words come in over the sky and leave again, in time with the show. Each beat is worked out from the show time alone
// (so a scrub or a still lands on the same words), and every word comes from the same state that draws the picture:
// the shell that just broke, the countdown, the spot you stand at, the spot that scores best right now.
const SHELLS = {
  peony: ['Peony', 'A ball of stars that burn without trails.'], chrys: ['Chrysanthemum', 'Like a peony, but every star leaves a trail.'],
  willow: ['Willow', 'Gold stars that hang in the air, then droop.'], kamuro: ['Kamuro', 'A heavy gold crown that falls slowly.'],
  ring: ['Ring', 'Stars packed flat in the shell, so they open as a circle.'], crossette: ['Crossette', 'Each star splits into four as it flies.'],
  palm: ['Palm', 'A few thick comets that arc out like fronds.'], pistil: ['Pistil', 'A peony with a bright core of another colour.'],
  crackle: ['Crackle', 'Every star ends in a sharp little pop.'], strobe: ['Strobe', 'Stars that blink on and off as they fall.'],
  brocade: ['Brocade', 'Dense, glittering trails that hang.'],
};
let kinetic = null, kinId = null, kinTimer = 0;
function kinSay(id, k, h, sub) {
  if (id === kinId) return; kinId = id; const box = $('kin'); if (!box || EMBED || BARE) return;
  const words = (el, txt, html) => { el.textContent = ''; if (!txt) return; let i = 0; for (const w of txt.split(/(\s+)/)) { if (!w) continue; const sp = document.createElement('span'); sp.className = 'w'; sp.style.setProperty('--i', i++); if (html && /^\d+$/.test(w)) sp.classList.add('num'); sp.textContent = w; el.append(sp); } };
  clearTimeout(kinTimer); box.classList.remove('in'); box.classList.add('out');
  kinTimer = setTimeout(() => {
    box.classList.remove('out'); words($('kin-k'), k); words($('kin-h'), h, true); words($('kin-s'), sub);
    if (!id) return; void box.offsetWidth; box.classList.add('in');
  }, kinId == null || reduced ? 0 : 420);
}
function spotBeat() {
  const here = state.spots.find((x) => x.id === state.current);
  if (here) return { id: 'here:' + here.id, k: 'Simulated viewpoint', h: here.name.split(' / ')[0], s: `${fmtKm(here.distance)} from the tower. The bang reaches you ${fmtDelay(here.delay)} after the flash.` };
  const best = state.spots[0]; if (!best) return null;
  return { id: 'best:' + best.id + best.score, k: 'Top score in this simulation', h: best.name.split(' / ')[0], s: `${best.score} out of 100 on our rule of thumb · ${fmtKm(best.distance)} · sound +${fmtDelay(best.delay)} · ${best.smokeWord}.` };
}
function makeKinetic(getBursts) {
  return (t) => {
    if (t < MIDNIGHT) { const n = 10 - Math.floor(t); return kinSay('c' + n, 'Countdown · simulated', String(n), ''); }
    if (t < MIDNIGHT + 5) return kinSay('midnight', 'Simulation', 'Midnight', 'Fired from the Sky Tower over Tāmaki Makaurau, from the main pod to the top of the mast.');
    // nine-second windows: two for the shells as they break, the third for the places to watch from
    const w = Math.floor((t - 15) / 9), w0 = 15 + w * 9;
    if (t < 15) return kinSay(null);
    if (w % 3 === 2) { const b = spotBeat(); return t - w0 > 0.6 && t - w0 < 8 && b ? kinSay(b.id, b.k, b.h, b.s) : kinSay(null); }
    const bursts = getBursts(); let hit = null;
    for (const b of bursts) { if (b.t < w0 - 0.5) continue; if (b.t > w0 + 5) break; if (b.style && SHELLS[b.style] && b.power >= 0.8) { hit = b; break; } }
    if (hit && t >= hit.t && t < w0 + 8) { const [name, say] = SHELLS[hit.style]; return kinSay('s' + w, 'Shell · as drawn here', name, say); }
    return kinSay(null);
  };
}

// ---------------------------------------------------------------------------------------------- camera moves
function goSpot(id) {
  state.current = id; for (const b of document.querySelectorAll('.spot')) b.toggleAttribute('aria-current', false), b.dataset.id === id && b.setAttribute('aria-current', 'true');
  if (document.body.classList.contains('still')) {
    // In reduced motion there is no camera until Play. Keep the selected
    // row readable, and avoid leaving the previous location over the poster.
    const beat = spotBeat();
    if (beat) kinSay(beat.id, beat.k, beat.h, beat.s);
    return;
  }
  hereText(); if (matchMedia('(max-width: 760px)').matches) openList(false);
  $('wide').hidden = false;
  const s = state.spots.find((x) => x.id === id); if (three && s) three.standAt(s);
}
function goWide() { state.current = null; for (const b of document.querySelectorAll('.spot')) b.removeAttribute('aria-current'); hereText(); $('wide').hidden = true; three?.wide(); }

// ---------------------------------------------------------------------------------------------- 3D
let starting = null;
function ensure3D() { return starting || (starting = start3D().catch((e) => { console.error(e); fallback('The 3D picture could not start on this device. The list still works.'); })); }
function fallback(msg) {
  if (EMBED) parent.postMessage({ type: 'assembl-hero-error' }, '*');
  document.body.classList.add('still', 'nogl');
  openList(true);
  $('play').disabled = $('sound').disabled = true;
  if (msg) { $('fallback').textContent = msg; $('fallback').hidden = false; }
}

async function start3D() {
  const T = await import('three');
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }, { createCity }, { createFireworks }, { createAudio }] = await Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js'), import('three/addons/postprocessing/ShaderPass.js'),
    import('./city.mjs?v=night3'), import('./fireworks.mjs'), import('./audio.mjs')]);
  const canvas = $('scene'), terrain = state.terrain;
  canvas.addEventListener('webglcontextlost', () => {
    if (EMBED) parent.postMessage({ type: 'assembl-hero-error' }, '*');
  });
  // plain WebGL 2 (not the WebGPU renderer): the path that headless checks can prove, and the one iPhones draw reliably.
  // The shaders here are GLSL, so there is no WebGPU path to opt into; ?webgpu is ignored on purpose.
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: STILL != null });
  // pixel ratio: capped (phones 1.5, desktops 1.75), then stepped down by a quarter at a time if frames run slow
  const pixels = Math.max(1, innerWidth * innerHeight);
  const dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75,
    chapter ? Math.max(0.8, Math.sqrt((phone ? 920000 : 1800000) / pixels)) : Infinity); let dprNow = dpr; renderer.setPixelRatio(dpr);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.info.autoReset = false; // the post chain renders several times a frame; count the whole frame
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, 2, 200000);
  const city = createCity({ renderer, scene, terrain, phone: phone || chapter, reflect: true });
  const density = phone || chapter ? 0.5 : 1.2, trail = 1; // phones: a particle budget of about half the desktop show
  let show = buildShow({ barges: state.barges, density }), fw = createFireworks(show, { scene, cityFlash: city.flash, glade: city.glade, trail }), audio = createAudio(show);

  // The shared view uses a single-sample HDR target. Particle trails have analytic edge falloff.
  const size = new T.Vector2(), composer = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: chapter ? 0 : 4 }));
  composer.addPass(new RenderPass(scene, camera));
  // Many stars stacked on one pixel add up to thousands. Before the glow, bright light is rolled off along its own hue
  // (scale all three channels by one factor), so a dense red peony stays red instead of clipping to a white disc.
  // Any NaN or infinite pixel is zeroed here, before the bloom can spread it over the whole frame (see fireworks.mjs).
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float m = max(c.r, max(c.g, c.b)); bool bad = !(m >= 0.0 && m < 60000.0) || any(isnan(c)) || any(isinf(c)); c = bad ? vec3(0.0) : max(c, vec3(0.0)); m = max(c.r, max(c.g, c.b)); float k = 1.6; float f = m > k ? (k + log(1.0 + (m - k) * 0.6) / 0.6 * 0.35) / m : 1.0; gl_FragColor = vec4(c * f, 1.0); }' }));
  // the glow: tight and HDR-driven (small radius, high threshold), so a star reads as a sharp point with a close halo
  const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.5, 0.04, 1.25); composer.addPass(bloom);
  // after the glow, roll the brightest light off along its hue once more, so the tone curve keeps gold gold and red red
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = max(texture2D(tDiffuse, vUv).rgb, vec3(0.0)); float m = max(c.r, max(c.g, c.b)); float k = 1.4; c *= m > k ? (k + (1.0 - exp(-(m - k) * 0.8)) * 1.2) / m : 1.0; gl_FragColor = vec4(c, 1.0); }' }));
  composer.addPass(new OutputPass());

  // Visitor shells use the same ballistic ribbon shader, wind and water reflection as the
  // five-minute show. One preallocated instanced bank keeps rapid taps at one extra draw.
  const capacity = 4, perShell = phone ? 125 : 211;
  const starData = new Float32Array(capacity * perShell * STRIDE);
  const extras = createFireworks({
    stars: [{ t0: 0, t1: Infinity, count: capacity * perShell, data: starData }],
    dust: [], bursts: [], smoke: [], duration: 0
  }, { scene, cityFlash: city.flash, trailK: 14 });
  const particles = extras.group.children[0], buffer = particles.geometry.getAttribute('aOrigin').data;
  buffer.setUsage(T.DynamicDrawUsage);
  particles.visible = true;
  extras.smoke.visible = extras.group.visible = false;
  const palette = [COL.gold, COL.red, COL.aqua, COL.pink, COL.lemon, COL.purple];
  let shellTime = 10, lastBreak = -10, launched = 0, manual = false;
  function launch(x, y, age = -0.46, radius = 0.18) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    // Unproject into the air in front of the skyline. A tap below the skyline still
    // gives the shell enough headroom to break above the roofs.
    manual = age < 0;
    if (!cam.fly) apply();
    camera.updateMatrixWorld();
    // Reproducible for the shared opening, including each ember's lifetime.
    let seed = (launched + 5) * 29663;
    const noise = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
    const ray = new T.Vector3(2 * T.MathUtils.clamp(x, 0.03, 0.97) - 1,
      1 - 2 * T.MathUtils.clamp(y, 0.06, 0.57), 0.5).unproject(camera).sub(camera.position).normalize();
    const range = cam.mode === 'stand' ? camera.position.distanceTo(cam.target) : cam.dist;
    const distance = T.MathUtils.clamp(range * (0.69 + 0.06 * (launched % 3)), 160, 4400);
    const origin = camera.position.clone().addScaledVector(ray, distance);
    const span = 2 * distance * Math.tan(camera.fov * Math.PI / 360);
    const R = Math.min(250, radius * span * Math.min(1, camera.aspect * 1.48));
    origin.y = Math.max(origin.y, R + 54);
    const t = shellTime - age, main = palette[launched % palette.length];
    let i = launched++ % capacity * perShell * STRIDE;
    function emit(pos, vx, vy, vz, birth, life, c, drag, width, tail, kind) {
      starData.set([pos.x, pos.y, pos.z, vx, vy, vz, birth, life,
        c[0] * 6.1, c[1] * 6.1, c[2] * 6.1, 1.8, 0.65, 0.13,
        drag, 1, width, tail, kind, noise(), 0, 1], i);
      i += STRIDE;
    }
    // Solve the upward launch velocity with drag for a short, bright rising comet.
    const rise = 0.46, lift = Math.min(origin.y - 3, span * 0.4);
    const start = origin.clone(); start.y -= lift;
    const drag = 0.36, terminal = -9.81 / drag;
    const vy = (lift - terminal * rise) * drag / (1 - Math.exp(-drag * rise)) + terminal;
    const width = T.MathUtils.clamp(span * 0.0034, 0.8, 4);
    emit(start, 0, vy, 0, t - rise, rise, COL.gold, drag, width * 1.45, 0.017, KIND.comet);
    for (let n = 1; n < perShell; n++) {
      const u = 1 - 2 * (n - 0.5) / (perShell - 1), a = n * 2.399963 + noise() * 0.32;
      const heart = n % 4 === 0, speed = R * (heart ? 0.63 : 1.30) * (0.84 + noise() * 0.26);
      const h = speed * Math.sqrt(1 - u * u);
      emit(origin, h * Math.cos(a), speed * u, h * Math.sin(a), t, 2.1 + noise() * 1.35,
        heart ? COL.silver : main, 1.12, width, heart ? 0.042 : 0.095, n % 3 ? KIND.star : KIND.comet);
    }
    lastBreak = t;
    buffer.needsUpdate = true;
  }
  function stepShells(dt, wind) {
    if (state.playing || manual) shellTime += dt;
    extras.group.visible = shellTime - lastBreak < 3.6;
    if (!extras.group.visible) return;
    extras.setWind(wind);
    const u = extras.uniforms;
    u.uT.value = shellTime;
    u.uScale.value = fw.uniforms.uScale.value;
    u.uPx.value = dprNow;
    u.uRes.value.copy(size);
  }

  // -------- camera: stand (look around from one place) or orbit (circle a point). One set of gestures for both.
  const cam = { mode: 'orbit', pos: new T.Vector3(), yaw: 0, pitch: 0, fov: 36, target: new T.Vector3(TOWER.x, TOWER.ground + 215, TOWER.z), dist: 3000, fly: null };
  let moved = false; // the viewer has dragged or zoomed: leave their view alone
  canvas.addEventListener('pointerdown', () => { moved = true; }); canvas.addEventListener('wheel', () => { moved = true; }, { passive: true });
  const dirOf = (yaw, pitch) => new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); // yaw 0 = north
  // parallax: the harbour view leans a little with the pointer and drifts slowly on its own, until the viewer takes over
  const sway = { x: 0, y: 0, tx: 0, ty: 0, drift: 0 };
  if (STILL == null && !reduced) addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; sway.tx = e.clientX / innerWidth - 0.5; sway.ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  const poseOrbit = () => { const k = moved ? 0 : 1, y = cam.yaw + (sway.x * 0.07 + sway.drift) * k, p = cam.pitch + sway.y * 0.025 * k; cam.pos.copy(cam.target).addScaledVector(dirOf(y, p), -cam.dist); const g = terrain.heightAt(cam.pos.x, cam.pos.z) + 3; if (cam.pos.y < g) cam.pos.y = g; };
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
    if (!EMBED && !BARE && (!chapter || state.current || $('spots').dataset.open === 'true')) {
      const bar = $('bar').getBoundingClientRect(), sp = $('spots'), here = $('here');
      if (bar.height) b = Math.min(b, bar.top);
      t = Math.max(t, $('top').getBoundingClientRect().bottom);
      if (sp.dataset.open === 'true') { if (W > 760) r = Math.min(r, W - sp.offsetWidth * 0.8); else b = Math.min(b, H - sp.offsetHeight * 0.85); }
      else if (!chapter && W > 900) l = Math.max(l, W * 0.16); // the kinetic words sit on the left: the show leans right of centre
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
    // close: the tower and its bursts fill the frame, the Waitematā takes the lower third and carries their light
    let o = state.barges ? { yaw: Math.PI * 0.915, dist: 2700, camH: 40, up: 200, fov: tall ? 60 : 38 } : (tall ? { yaw: 2.95, dist: 1880, camH: 26, up: 295, fov: 40 } : { yaw: 2.95, dist: 2380, camH: 34, up: 254, fov: 29 });
    if (chapter && !state.barges) o = { yaw: 2.95, dist: tall ? 2050 : 2150, camH: 32, up: tall ? 345 : 232, fov: tall ? 34 : 28 };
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
  const zoom = (f) => { if (cam.mode === 'orbit') cam.dist = Math.min(14000, Math.max(680 / (2 * Math.tan(cam.fov * Math.PI / 360)), cam.dist * f)); else cam.fov = Math.min(70, Math.max(16, cam.fov * f)); };
  canvas.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0) zoom(pinch / d); pinch = d; return; }
    const k = (cam.fov * Math.PI / 180) / canvas.clientHeight; // drag one screen height = one field of view
    if (cam.mode === 'stand') { cam.yaw -= dx * k; cam.pitch = Math.min(1.45, Math.max(-0.6, cam.pitch + dy * k)); }
    else { cam.yaw -= dx * 0.005; cam.pitch = Math.min(0.12, Math.max(-1.45, cam.pitch - dy * 0.004)); }
    if (!state.current) $('wide').hidden = false;
  });
  let press;
  canvas.addEventListener('pointerdown', (e) => {
    press = ptr.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press = null;
  });
  canvas.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && !e.repeat) launch(0.5, 0.3);
  });
  const up = (e) => {
    if (press && e.type === 'pointerup' && ptr.has(e.pointerId)) launch(e.clientX / canvas.clientWidth, e.clientY / canvas.clientHeight);
    press = null; ptr.delete(e.pointerId); pinch = 0;
  }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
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
    renderer.setSize(w, h, false); renderer.getDrawingBufferSize(size); composer.setPixelRatio?.(dprNow); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    bloom.resolution.set(size.x / 2, size.y / 2); fw.uniforms.uPx.value = dprNow; fw.uniforms.uRes.value.copy(size);
    if (!state.current && cam.mode === 'orbit' && !cam.fly && !moved && (!EMBED || chapter)) Object.assign(cam, orbitPose(WIDE()));
  }
  addEventListener('resize', resize); resize();

  // the tower's floodlighting follows the show: rose before midnight, then gold, violet, amber, blue and rose
  // kept soft: the floodlight takes a hint of the act's colour over a warm white, never a purple wash
  const towerCol = (t) => { const c = t < MIDNIGHT ? [0.95, 0.72, 0.74] : t < 62 ? [1, 0.84, 0.62] : t < 122 ? [0.86, 0.74, 0.95] : t < 182 ? [1, 0.74, 0.5] : t < 242 ? [0.7, 0.84, 1] : [1, 0.76, 0.78]; return c; };
  const tc = new T.Vector3(...towerCol(state.t));

  // -------- hero embed path: t 0 → 1, wide over the harbour → low on the water → close on the tower
  const HERO = [{ yaw: Math.PI * 1.04, pitch: 0.03, dist: 3900, fov: 40 }, { yaw: Math.PI * 0.94, pitch: 0.09, dist: 2250, fov: 36 }, { yaw: Math.PI * 0.8, pitch: -0.1, dist: 1830, fov: 36 }];
  function heroPose(t) {
    const x = Math.min(1, Math.max(0, Number(t) || 0)) * (HERO.length - 1), i = Math.min(HERO.length - 2, Math.floor(x)), k = x - i, s = k * k * (3 - 2 * k), a = HERO[i], b = HERO[i + 1];
    cam.mode = 'orbit'; cam.fly = null; for (const key of ['yaw', 'pitch', 'dist', 'fov']) cam[key] = a[key] + (b[key] - a[key]) * s; if (portrait()) { cam.dist *= 1.35; cam.fov += 10; }
  }

  let last = performance.now(), frames = 0, ready = false, running = true, lastT = state.t, slowMs = 16, lastStep = performance.now();
  const stats = { calls: 0, triangles: 0, points: 0, frameMs: 0 };
  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame);
    // A motion-reduced page opens on a real rendered frame. Keep its idle draw rate
    // low while still responding to changes from the keyboard, mouse or parent.
    if (chapter && ready && reduced && !state.playing && !(manual && extras.group.visible) &&
        !ptr.size && !keys.size && now - last < 125) return;
    // a frame's timestamp can be earlier than the moment the loop was set up, so the first step is never negative
    const raw = Math.max(0, now - last), dt = chapter && !ready ? 0 : Math.min(0.1, raw / 1000); last = now;
    sway.x += (sway.tx - sway.x) * 0.04; sway.y += (sway.ty - sway.y) * 0.04; if (STILL == null && !reduced) sway.drift = Math.sin((chapter ? state.t - START_T : now / 1000) * 0.07) * 0.035;
    // adaptive resolution: if frames run slow for a couple of seconds, drop the pixel ratio a quarter step (never below 1)
    if (STILL == null && raw > 0 && raw < 1000) { slowMs = slowMs * 0.95 + raw * 0.05; if (slowMs > 26 && dprNow > 1.01 && now - lastStep > 2500) { lastStep = now; dprNow = Math.max(1, dprNow - 0.25); renderer.setPixelRatio(dprNow); resize(); } }
    kinetic?.(state.t);
    if (state.playing) { state.t = wrap(state.t + dt); if (!EMBED) showClock(); }
    if (state.t < lastT - 1) audio.seek(state.t, ear()); // the show came round again (or was scrubbed back)
    lastT = state.t; if (state.playing) audio.tick(state.t);
    applyOffset(); stepKeys(dt); if (cam.fly) stepFly(now); else apply();
    const w = windVector(state.wind.fromDeg, state.wind.kmh); fw.setWind(w);
    city.water.uWind.value.set(w.x, w.z); city.water.uRough.value = 0.35 + Math.min(1.0, state.wind.kmh / 40);
    city.uCloud.value = state.cloud / 100;
    const glow = fw.setTime(state.t); city.uGlow.value.copy(glow);
    tc.lerp(new T.Vector3(...towerCol(state.t)), 0.04); city.uTower.value.copy(tc).multiplyScalar(1 + Math.min(0.5, glow.length() * 0.2));
    city.uTime.value = chapter ? state.t : reduced ? 0 : now / 1000; city.setCamera(camera);
    fw.uniforms.uScale.value = size.y / (2 * Math.tan(camera.fov * Math.PI / 360));
    stepShells(dt, w);
    const t0 = performance.now(); renderer.info.reset(); composer.render();
    Object.assign(stats, { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, frameMs: +(performance.now() - t0).toFixed(1) });
    if (!ready && ++frames >= 2 && (city.landmarks.loaded.includes('skytower') || city.landmarks.failed.includes('skytower') || frames > 45)) {
      ready = true;
      canvas.classList.add('on');
      $('poster').classList.add('gone');
      document.documentElement.dataset.ready = '1';
      if (EMBED) parent.postMessage({ type: 'assembl-hero-ready' }, '*');
    }
  }
  let suspended = false, raf = 0;
  function activity() {
    const active = !suspended && !document.hidden;
    if (active === running) return;
    running = active;
    if (!active) cancelAnimationFrame(raf);
    else { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', activity);
  if (EMBED && chapter) addEventListener('message', (e) => {
    if (e.source !== parent || !HERO_EMBED_ORIGIN_OK(e.origin) || e.data?.type !== 'assembl-show') return;
    const { action, x, y, dx, dy, factor } = e.data;
    switch (action) {
      case 'tap': launch(x, y); break;
      case 'move':
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
        moved = true; cam.fly = null;
        cam.yaw += T.MathUtils.clamp(dx, -1, 1) * 3.1;
        cam.pitch = T.MathUtils.clamp(cam.pitch + dy * 1.45, -1.2, 0.20);
        break;
      case 'zoom':
        if (!Number.isFinite(factor)) return;
        moved = true; cam.fly = null; zoom(T.MathUtils.clamp(factor, 0.5, 2)); break;
      case 'reset': wide(0); break;
      case 'pause': suspended = true; activity(); break;
      case 'resume': suspended = false; activity(); break;
    }
  });


  // the list opening or closing changes the free part of the screen: reframe the harbour view if that is what is shown
  if (!EMBED && !chapter) kinetic = makeKinetic(() => show.bursts);
  const reframe = () => { if (!state.current && !moved && !EMBED) requestAnimationFrame(() => flyTo(orbitPose(WIDE()), 700)); };
  three = { audio, ear, standAt, wide, reframe,
    rebuildShow() { scene.remove(fw.group); fw.group.traverse((o) => { o.geometry?.dispose(); }); show = buildShow({ barges: state.barges, density }); fw = createFireworks(show, { scene, cityFlash: city.flash, glade: city.glade, trail }); fw.uniforms.uPx.value = dprNow; fw.uniforms.uRes.value.copy(size);
      const on = audio.on; audio = createAudio(show); three.audio = audio; if (on) audio.enable(); const s = state.spots.find((x) => x.id === state.current); fw.setViewer(s || null); audio.seek(state.t, ear());
      if (!s) wide(); else standAt(s); },
    counts: () => show.counts, bursts: () => show.bursts, fw: () => fw, scene, cam, camera, renderer };
  // first view
  if (EMBED) {
    if (chapter) Object.assign(cam, orbitPose(WIDE()));
    else heroPose(q.has('t') ? q.get('t') : 0);
    state.t = STILL != null ? wrap(STILL) : START_T;
    state.playing = STILL == null && !reduced;
    if (!chapter) addEventListener('message', (e) => { if (!HERO_EMBED_ORIGIN_OK(e.origin)) return; if (e.data?.type === 'assembl-hero-scroll') heroPose(e.data.t); });
  } else {
    const s0 = state.spots.find((x) => x.id === (state.current || q.get('spot')));
    if (s0) { state.current = s0.id; Object.assign(cam, { mode: 'stand', ...standPose(s0) }); fw.setViewer(s0); hereText(); renderList(); $('wide').hidden = false; } else Object.assign(cam, orbitPose(WIDE()));
  }
  applyOffset(); apply();
  if (chapter && STILL == null && !state.current && !state.barges) {
    launch(portrait() ? 0.275 : 0.69, portrait() ? 0.266 : 0.35, 1.14, portrait() ? 0.151 : 0.205);
    launch(portrait() ? 0.764 : 0.33, portrait() ? 0.368 : 0.43, 0.83, portrait() ? 0.134 : 0.155);
  }
  raf = requestAnimationFrame(frame);
  activity();
  window.__fireworks = { state, three, seek, goSpot, goWide };
  window.__fwStats = () => ({ ...stats, launched, counts: show.counts, t: +state.t.toFixed(2), dpr: dprNow, dprCap: dpr, size: [size.x, size.y], cam: { mode: cam.mode, x: Math.round(camera.position.x), y: Math.round(camera.position.y), z: Math.round(camera.position.z), fov: +camera.fov.toFixed(1) }, water: terrain.isLand(camera.position.x, camera.position.z) ? 'land' : 'water', landmarks: city.landmarks });
}

// ---------------------------------------------------------------------------------------------- boot
(async function boot() {
  if (!EMBED) wireUI();
  showClock();
  const visitorView = EMBED && chapter;
  const windReady = visitorView ? null : loadWind();
  try {
    state.terrain = await loadTerrain({ lidar: !visitorView });
    state.spots = visitorView ? [] : SPOTS.map((s) => { const p = placeSpot(s, state.terrain); p.sight = sightline(p, state.terrain); return p; });
    if (!visitorView) {
      // A slow weather feed needn't block the harbour. Re-score with the measured wind when available.
      if (chapter) windReady.then(() => { assessAll(); renderList(); hereText(); });
      else await windReady;
      assessAll();
      if (!EMBED) renderList();
    }
  } catch (e) {
    console.error(e);
    $('wind-line').textContent = '';
    fallback('The map could not load. This is a still of the simulation. Reload to try the viewing spots again.');
    return;
  }
  if (!hasWebGL) return fallback('This browser cannot draw the 3D picture (no WebGL 2). The picture is a still from the simulation; the list is worked out the same way.');
  if (reduced && !chapter) { // reduced motion: the still and the list; the moving picture only if asked for (the play button)
    document.body.classList.add('still'); openList(true);
    const b = spotBeat(); if (b) kinSay(b.id, b.k, b.h, b.s);
    return;
  }
  await ensure3D();
  if (three && STILL == null && !EMBED && !reduced) setPlaying(true); // the show runs on its own, silent until Sound is tapped
})();

// assembl homepage showcase. One canvas, one WebGPU/WebGL2 renderer, one scene, one camera on one path, one
// time-of-day rig. Native scroll sets where the journey is (damped, reversible, no scroll-jacking).
// Chapters: world/cave.js (ported lab cave), world/inlet.js, world/house-kit.js (generated from hero/scene.js),
// world/yacht-finish.js (configurator data), world/garden-bloom.js, world/sky.js (lab Matariki data and code).
// Storyboard and decisions: showcase/STORYBOARD.md.
import { BEATS, FADE, OUT_KEYS, tod, expMul, houseS, bloomFront, FLY, ramp, sm } from './world/journey.js?v=20261210r27';

const V = '20261210r27';
const QS = new URLSearchParams(location.search);
const CAPTURE = QS.has('capture');
if (QS.has('clean')) document.documentElement.classList.add('clean');   // stills for reduced motion are made with no page chrome
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Reduce motion (macOS Accessibility and others) shows the stills; a visitor can still choose the live journey, remembered
const motionOK = (() => { try { return localStorage.getItem('assembl-motion') === '1'; } catch { return false; } })();
const reducedPref = matchMedia('(prefers-reduced-motion: reduce)').matches;
const reduced = reducedPref && !QS.has('motion') && !motionOK;
const coarse = matchMedia('(pointer: coarse)').matches;
const portrait = () => innerWidth / innerHeight < 0.85;
const phoneUI = () => innerWidth <= 760;
const LOW = QS.get('quality') === 'low' || (QS.get('quality') !== 'high' && (phoneUI() || (coarse && Math.min(screen.width, screen.height) < 820)));
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const LIVE = hasGL && !reduced && !QS.has('stills');
const track = $('track');
// longest main-thread tasks (Long Tasks API), kept for the checks: window.__showcaseLong
const LONG = (window.__showcaseLong = []);
try { new PerformanceObserver((l) => { for (const e of l.getEntries()) LONG.push({ t: Math.round(e.startTime), ms: Math.round(e.duration) }); }).observe({ type: 'longtask', buffered: true }); } catch { /* not supported */ }
const trackMax = () => Math.max(1, track.offsetHeight - innerHeight);

// ---------------------------------------------------------------- the words, rail, labels (live or stills)
// Split the title into letters (they assemble in with CSS) and the chapter lines into words (moved by the scroll).
for (const el of document.querySelectorAll('[data-split]')) {
  const text = el.textContent; el.textContent = '';
  if (el.closest('.title')) {
    const off = el.classList.contains('t2') ? 7 : 0, n = [...text].length;
    [...text].forEach((ch, i) => { const s = document.createElement('span'); s.className = 'c'; s.textContent = ch; s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--i', i + off); s.style.setProperty('--d', (n > 1 ? i / (n - 1) - 0.5 : 0).toFixed(2)); el.appendChild(s); });
  } else {
    for (const part of text.split(/(\s+)/)) { if (!part) continue; if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(' ')); continue; } const s = document.createElement('span'); s.className = 'w'; s.textContent = part; el.appendChild(s); }
  }
}
// Wire Auckland Fireworks into the Matariki / Showpieces finale beat
{
  const skyBeat = document.querySelector('[data-beat="sky"]');
  if (skyBeat && !skyBeat.querySelector('[data-fireworks-link]')) {
    const fw = document.createElement('a');
    fw.className = 'tool mono';
    fw.dataset.fireworksLink = '1';
    fw.href = 'https://' + 'lab.assembl.co.nz/auckland/fireworks/';
    fw.style.marginLeft = '1.4em';
    fw.innerHTML = 'Watch Auckland fireworks <i>→</i>';
    skyBeat.appendChild(fw);
  }
}
const panels = BEATS.map((b) => {
  const el = document.querySelector(`[data-beat="${b.id}"]`);
  const q = (sel) => (el ? [...el.querySelectorAll(sel)] : []);
  return { ...b, el, o: -1, words: q('.w'), k: q('.k')[0], say: q('.say')[0], tools: q('.tool'), build: q('.build')[0],
    t1: q('.t1')[0], t2: q('.t2')[0], sub: q('.sub')[0], acts: q('.sub-acts')[0] };
});
let jumpToBeat = (b) => window.scrollTo({ top: Math.round((b.a === 0 ? 0 : b.a + FADE * 1.2) * trackMax()), behavior: 'auto' });
const rail = $('rail'), railBtns = [];
for (const el of document.querySelectorAll('[data-rail]')) {
  const b = BEATS.find((x) => x.id === el.dataset.beat), i = railBtns.length;
  const btn = document.createElement('button'); btn.type = 'button';
  btn.innerHTML = `<span>${String(i + 1).padStart(2, '0')}</span>${el.dataset.rail}`;
  btn.addEventListener('click', () => jumpToBeat(b));
  rail.appendChild(btn); railBtns.push({ btn, b });
}
for (const a of document.querySelectorAll('[data-jump]')) {
  const b = BEATS.find((x) => x.id === a.dataset.jump);
  if (!b) continue;
  a.addEventListener('click', (e) => {
    e.preventDefault();
    jumpToBeat(b);
  });
}
for (const a of document.querySelectorAll('[data-lab-path]')) {
  a.href = 'https:' + '//lab.assembl.co.nz' + a.dataset.labPath;
}
const BUILD = [[0.115, 'Set-out'], [0.175, 'Slab'], [0.3, 'Walls'], [0.36, 'Glazing'], [0.43, 'Roof'], [0.5, 'Fit-out'], [9, 'Built']];
const buildBar = $('build-bar'), buildStep = $('build-step'), buildPct = $('build-pct');
const labels = { live: $('live-label'), tank: $('credit-tank'), sky: $('credit-sky') };
const progress = $('progress'), scrim = $('scrim');
const css = (el, tf, op, blur) => { if (!el) return; el.style.transform = tf; el.style.opacity = op; el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none'; };
const SPAN = FADE * 2.4;   // how long a chapter's words take to come in (and to go)
function heroDOM(c, p) {
  // the title lifts away as the camera moves in: each line at its own rate (parallax), growing, blurring and fading
  const k = sm(ramp(p, 0.002, 0.07)), vh = innerHeight / 100;
  const o1 = 1 - sm(ramp(p, 0.022, 0.068)), o2 = 1 - sm(ramp(p, 0.012, 0.055)), os = 1 - sm(ramp(p, 0.0, 0.024));
  if (reduced) { css(c.t1, 'none', o1, 0); css(c.t2, 'none', o2, 0); css(c.sub, 'none', os, 0); css(c.acts, 'none', os, 0); }
  else {
    css(c.t1, `translate3d(0, ${(-k * 26 * vh).toFixed(1)}px, 0)`, o1, 0);
    css(c.t2, `translate3d(0, ${(-k * 16 * vh).toFixed(1)}px, 0)`, o2, 0);
    css(c.sub, `translate3d(0, ${(-k * 7 * vh).toFixed(1)}px, 0)`, os, 0);
    css(c.acts, `translate3d(0, ${(-k * 5 * vh).toFixed(1)}px, 0)`, os, 0);
  }
  const on = o1 > 0.004;
  c.el.style.visibility = on ? 'visible' : 'hidden';
  c.el.style.pointerEvents = os > 0.6 ? 'auto' : 'none';
  return 0;
}
function kinDOM(c, p) {
  const kin = sm(ramp(p, c.a - SPAN, c.a)), kout = c.b >= 1 ? 0 : sm(ramp(p, c.b, c.b + SPAN));
  const vis = kin * (1 - kout);
  if (vis < 0.002 && c.o === 0) return 0;
  c.o = vis < 0.002 ? 0 : vis;
  c.el.style.visibility = vis > 0.002 ? 'visible' : 'hidden';
  c.el.style.pointerEvents = vis > 0.6 ? 'auto' : 'none';
  if (c.id === 'ask') {
    const lift = reduced ? 0 : (1 - kin) * 16;
    c.el.style.opacity = vis; c.el.style.transform = `translate(-50%, calc(-50% + ${lift.toFixed(1)}px))`;
    return 0;
  }
  // parallax: the label, the lines, the sentence and the link drift at different rates while the chapter is up
  const drift = reduced ? 0 : ((c.a + c.b) / 2 - p) * innerHeight * 5.5;
  const n = c.words.length, st = Math.min(0.0024, SPAN * 0.5 / Math.max(1, n));
  c.words.forEach((w, i) => {
    const wi = reduced ? kin : sm(ramp(p, c.a - SPAN + i * st, c.a - SPAN * 0.3 + i * st)), wo = c.b >= 1 ? 0 : reduced ? kout : sm(ramp(p, c.b + i * st * 0.7, c.b + SPAN * 0.7 + i * st * 0.7));
    const y = reduced ? 0 : (1 - wi) * 0.75 - wo * 0.55;
    css(w, `translate3d(0, ${y.toFixed(3)}em, 0) rotate(${reduced ? 0 : ((1 - wi) * 3).toFixed(2)}deg)`, Math.round(wi * (1 - wo) * 1000) / 1000, reduced ? 0 : (1 - wi) * 10 + wo * 9);
  });
  const part = (el, rate, lag) => {
    if (!el) return;
    const a = sm(ramp(p, c.a - SPAN * (1 - lag), c.a + SPAN * lag * 0.5)), o = a * (1 - kout);
    css(el, `translate3d(0, ${(drift * rate + (reduced ? 0 : (1 - a) * 18)).toFixed(1)}px, 0)`, Math.round(o * 1000) / 1000, reduced ? 0 : (1 - a) * 6);
  };
  part(c.k, 0.16, 0.1); part(c.say, -0.05, 0.45); part(c.build, -0.08, 0.55); c.tools.forEach((tEl) => part(tEl, -0.1, 0.65));
  return c.side === 'center' ? vis * 0.35 : vis;
}
function updateDOM(p) {
  let sh = 0;
  for (const c of panels) { if (!c.el) continue; sh = Math.max(sh, c.id === 'cave' ? heroDOM(c, p) : kinDOM(c, p)); }
  scrim.style.opacity = sh.toFixed(3);
  if (buildBar && buildPct && buildStep) {
    const s = houseS(p), k = ramp(s, 0.115, 0.5);
    buildBar.style.transform = `scaleX(${k.toFixed(3)})`;
    const pct = `${Math.round(k * 100)}%`, step = BUILD.find((b) => s < b[0])[1];
    if (buildPct.textContent !== pct) buildPct.textContent = pct;
    if (buildStep.textContent !== step) buildStep.textContent = step;
  }
  let active = 0; railBtns.forEach((r, i) => { if (p >= r.b.a - FADE * 1.5) active = i; });
  railBtns.forEach((r, i) => r.btn.classList.toggle('on', i === active));
  rail.classList.toggle('off', p > 0.955 || p < 0.06);
  labels.tank.classList.toggle('on', p > 0.75 && p < 0.814);
  labels.sky.classList.toggle('on', p > 0.86);
  labels.live.classList.toggle('on', document.documentElement.classList.contains('live') && p > 0.075 && p < 0.955);
  progress.style.transform = `scaleX(${p.toFixed(4)})`;
}

// the landing: chips and words go into the visitor's own email
{
  const form = $('ask'), chips = [...form.querySelectorAll('.chip-btn')];
  chips.forEach((c) => c.addEventListener('click', () => c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'))));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const picked = chips.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.textContent.trim());
    const words = $('ask-text').value.trim();
    const body = ['What should we assembl?', picked.length ? picked.join(', ') : '', words].filter(Boolean).join('\n\n');
    location.href = `mailto:assembl@assembl.co.nz?subject=${encodeURIComponent('Start a project')}&body=${encodeURIComponent(body + '\n')}`;
  });
}

// ---------------------------------------------------------------- stills (reduced motion, no WebGL)
const STILLS = [[0, 'cave'], [0.15, 'dawn'], [0.2, 'inlet'], [0.33, 'garden'], [0.5, 'build'], [0.6, 'built'], [0.7, 'inside'], [0.76, 'tank'], [0.84, 'dusk'], [0.9, 'sky'], [0.97, 'cluster']];
function stillsMode() {
  const host = $('stills'), w = portrait() ? 'tall' : 'wide';
  host.innerHTML = '';
  const imgs = STILLS.map(([from, name], i) => { const im = new Image(); im.className = 'still'; im.alt = ''; im.decoding = 'async'; im.src = `/showcase/stills/${name}-${w}.webp`; im.loading = i < 2 ? 'eager' : 'lazy'; host.appendChild(im); return { from, im }; });
  const go = () => { const p = clamp(scrollY / trackMax()); let cur = 0; imgs.forEach((s, i) => { if (p >= s.from) cur = i; }); imgs.forEach((s, i) => s.im.classList.toggle('on', i === cur)); updateDOM(p); };
  addEventListener('scroll', go, { passive: true }); addEventListener('resize', go); go();
  // say plainly why these are stills, and offer the live journey where it can run
  const why = document.createElement('div'); why.className = 'stills-why';
  if (hasGL && reduced) {
    why.innerHTML = '<span>Showing stills: Reduce motion is on.</span><button type="button">Play the 3D journey</button>';
    why.querySelector('button').addEventListener('click', () => { try { localStorage.setItem('assembl-motion', '1'); } catch { /* private mode */ } const u = new URL(location.href); u.searchParams.set('motion', ''); location.replace(u.toString().replace('motion=', 'motion')); });
  } else if (!hasGL) why.innerHTML = '<span>Showing stills: this browser has 3D graphics switched off.</span>';
  else if (window.__showcaseErr) why.innerHTML = '<span>Showing stills: the live 3D could not start in this browser.</span>';
  if (why.innerHTML) document.body.appendChild(why);
}
if (!LIVE) stillsMode();
else boot().catch((e) => { console.error('showcase: live scene failed, showing stills', e); window.__showcaseErr = String(e && e.stack || e); document.documentElement.classList.remove('live'); stillsMode(); });

// ---------------------------------------------------------------- the live world
async function boot() {
  const THREE = await import('/pavilion/vendor/three.webgpu.min.js');
  const [{ createRig }, { buildCave }, { buildInlet, WL, ZC, bankHeight, bankRaw, channelW }, YF, { makeBloom }] = await Promise.all([
    import(`./world/rig.js?v=${V}`), import(`./world/cave.js?v=${V}`), import(`./world/inlet.js?v=${V}`), import(`./world/yacht-finish.js?v=${V}`), import(`./world/garden-bloom.js?v=${V}`)]);
  const GA = await import(`./world/garden-arrival.js?v=${V}`);

  const canvas = $('world');
  // WebGL 2 everywhere unless ?webgpu: it is the path every check runs on. (On iPhones WebGPU is on, and a draw WebGL
  // shrugs off makes WebGPU drop the whole frame.) Antialiasing stays on for phones: on their tile GPUs it is nearly free,
  // and without it the planting turns to speckle.
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: !QS.has('webgpu') });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !LOW;
  // Cap DPR to 1.5x desktop / 1.0x mobile so phones never hit Safari WebGL VRAM limits
  let dprScale = 1;
  const DPR_DAY0 = Math.min(devicePixelRatio || 1, LOW ? 1.0 : 1.5), DPR_NIGHT0 = Math.min(devicePixelRatio || 1, LOW ? 1.15 : 1.75);
  const dprWant = (night) => Math.max(Math.min(devicePixelRatio || 1, 1.0), (night ? DPR_NIGHT0 : DPR_DAY0) * dprScale);
  const DPR_DAY = dprWant(false);
  let dpr = DPR_DAY;
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.002);
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.08, 2600);
  // bloom for the cave on desktop only: skipping PostProcessing + BloomNode FBOs on phones saves ~100 MB GPU RAM
  const BLOOM = !LOW && !QS.has('nobloom');
  let post = null, uBloomK = null;
  if (BLOOM) {
    const { bloom: bloomFx } = await import('/pavilion/vendor/BloomNode.js');
    uBloomK = THREE.TSL.uniform(1);
    post = new THREE.PostProcessing(renderer);
    const scenePass = THREE.TSL.pass(scene, camera, { samples: 0 });
    const sceneCol = scenePass.getTextureNode('output');
    const bloomNode = bloomFx(sceneCol, 0.82, 0.38, 0.48);
    post.outputNode = sceneCol.add(bloomNode.mul(uBloomK));
  }
  const rig = createRig();
  const texLoader = new THREE.TextureLoader();
  const loadTex = (name, rx = 1, ry = 1, srgb = true) => { const t = texLoader.load('/pavilion/assets/' + name); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  // ---- chapter 1: the cave, placed so its mouth opens onto the inlet facing the house
  // CC0 rock (ambientCG Rock023 limestone, Rock051 mossy rock): see tex/CREDIT.md
  const loadShow = (name, srgb = true) => { const t = texLoader.load(`/showcase/tex/${name}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const ROCK = { col: loadShow('limestone-col'), nrm: loadShow('limestone-nrm', false) };
  const MOSS = { col: loadShow('mossrock-col') };
  const cave = buildCave({ low: LOW, tex: ROCK });
  cave.group.rotation.y = Math.PI; cave.group.position.set(0, WL, ZC);
  scene.add(cave.group);
  scene.add(cave.punt);
  const inlet = buildInlet({ rig, cave, low: LOW, loadTex, rock: ROCK, moss: MOSS });
  scene.add(inlet.group);
  // ---- the garden arrival: the shore, beach and garden ground from the inlet to the house (always drawn: the house
  // world's garden planting stands on it in every later chapter)
  const arrival = GA.buildArrivalGround({ rig, low: LOW, stone: inlet.stone, stoneBuilders: inlet.stoneBuilders, bankRaw });
  scene.add(arrival.ground);
  const toWorld = (v) => new THREE.Vector3(-v.x, v.y + WL, ZC - v.z);
  const toCave = (v, out) => out.set(-v.x, v.y - WL, ZC - v.z);

  // ---- phones: free and rebuild the cave interior (rock, stalactites, glow-worms, threads, beads and their mirror)
  function freeCave() {
    for (const g of [cave.real, cave.mirror]) {
      for (const o of [...g.children]) {
        if (o.material) o.material.dispose();
        if (o.geometry && !o.isSprite) o.geometry.dispose();   // sprites share three's one quad: not theirs to free
        g.remove(o);
      }
    }
    cave.freed = true; stats.caveFreed = (stats.caveFreed || 0) + 1;
  }
  function rebuildCave() {
    const t0 = performance.now(), fresh = buildCave({ low: LOW, tex: ROCK });
    for (const [from, to] of [[fresh.real, cave.real], [fresh.mirror, cave.mirror]]) for (const o of [...from.children]) { from.remove(o); to.add(o); }
    fresh.mouth.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    fresh.punt.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    cave.U = fresh.U;                                         // the rebuilt materials read the fresh uniforms
    cave.freed = false; stats.caveRebuiltMs = Math.round(performance.now() - t0);
  }

  // ---- the camera path: the lab cave's own ride (eye 1.05 m over the water), then the keys in journey.js
  const KEYS = [];
  const UPV = new THREE.Vector3(0, 1, 0);
  const caveKeys = (pitch) => {
    const out = [];
    for (let i = 0; i <= 12; i++) {
      const s = 0.56 * (1 - i / 12), F = cave.frame(Math.max(0.0001, s));
      // the first frame: up among the colony, looking into the threads; the eye then settles to 1.05 m over the water
      const up = sm(1 - Math.min(1, i / 5));
      const pos = toWorld(F.c.clone().addScaledVector(UPV, 1.05 + up * (portrait() ? 1.5 : 1.35)));
      const fwd = new THREE.Vector3(F.t.x, 0, F.t.z).normalize();   // toward the mouth, in world space
      const look = pos.clone().addScaledVector(fwd, 4).addScaledVector(UPV, (Math.tan(pitch + up * (portrait() ? 0.16 : 0.42)) - 0.2) * 4);
      out.push([0.135 * i / 12, pos, look]);
    }
    return out;
  };
  let pathCache = null;
  function buildPath() {
    const P = portrait(), keys = [];
    for (const [p, pos, look] of caveKeys(P ? 0.36 : 0.2)) keys.push({ p, pos, look, fov: P ? 74 : 58 });
    for (const [p, pos, look, fl, fp, por] of OUT_KEYS) keys.push({ p, pos: new THREE.Vector3(...(P && por ? por[0] : pos)), look: new THREE.Vector3(...(P && por ? por[1] : look)), fov: P ? fp : fl });
    pathCache = { keys, pos: new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, 'centripetal'), look: new THREE.CatmullRomCurve3(keys.map((k) => k.look), false, 'centripetal') };
  }
  buildPath();
  const pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 58 }, gardenLookP = new THREE.Vector3(-4.6, 0.5, 15.0);
  function poseAt(p, out = pose) {
    const K = pathCache.keys, n = K.length;
    let idx = n - 1;
    if (p <= K[0].p) idx = 0;
    else for (let i = 1; i < n; i++) if (p <= K[i].p) { idx = i - 1 + (p - K[i - 1].p) / (K[i].p - K[i - 1].p); break; }
    const u = idx / (n - 1);
    pathCache.pos.getPoint(u, out.pos); pathCache.look.getPoint(u, out.look);
    if (portrait()) { const bw = sm(ramp(p, 0.14, 0.17)) * (1 - sm(ramp(p, 0.29, 0.325))); if (bw > 0) { out.pos.x -= 2.6 * bw; out.look.x -= 7.5 * bw; } }
    if (portrait()) { const gp = sm(ramp(p, 0.335, 0.37)) * (1 - sm(ramp(p, 0.41, 0.44))); if (gp > 0) out.look.lerp(gardenLookP, gp * 0.6); }
    const i0 = Math.floor(idx), f = sm(idx - i0), i1 = Math.min(n - 1, i0 + 1);
    out.fov = K[i0].fov + (K[i1].fov - K[i0].fov) * f;
    return out;
  }
  // the subject sits beside its panel: the view is offset away from the panel (desktop) or up above it (phone)
  const SHIFT = (p) => {
    let x = 0, y = 0;
    for (const b of BEATS) {
      if (b.side === 'center') continue;
      const w = sm(ramp(p, b.a - FADE * 2, b.a)) * (1 - sm(ramp(p, b.b, b.b + FADE * 2)));
      if (phoneUI()) y += w * (b.py ?? 0.08); else { x += w * (b.dx ?? (b.side === 'left' ? -0.06 : 0.06)); y += w * (b.dy ?? 0); }
    }
    return [x, y];
  };

  // ---- the house world (hero/scene.js through house-kit.js), built while the visitor is in the cave
  const houseRoot = new THREE.Group(); houseRoot.name = 'house-world'; houseRoot.visible = false; scene.add(houseRoot);
  const arrivalMeshes = [];
  let H = null, houseUpdate = null, bloom = null, houseState = 'idle', dome = null;
  // the house is built in chunks: between its sections the browser gets the main thread back (the cave keeps drawing)
  const sections = (window.__houseSections = []);
  let secT = 0, secLabel = 'start';
  const yieldTo = (label) => {
    const now = performance.now(); if (secT) sections.push([secLabel, Math.round(now - secT), Math.round(secT)]); secLabel = label;
    return new Promise((r) => { const go = () => { secT = performance.now(); r(); }; if (CAPTURE) setTimeout(go, 0); else requestAnimationFrame(() => setTimeout(go, 22)); });
  };
  const HOST = { renderer, scene, root: houseRoot, camera, isMobile: LOW, eventTarget: document.createElement('div'), rig, birds: false, houseS: 0, yield: yieldTo,
    onMoods: (M) => rig.setMoods(M), expose: (o) => { H = o; }, setUpdate: (f) => { houseUpdate = f; },
    // the garden arrival (world/garden-arrival.js): the house world's ground follows its landform from z 10, ducks under
    // its ground mesh from z 11 and takes its garden colour, so there is one ground from the house to the water
    ground: (x, z, base) => (z <= 10 ? base : base + (bankHeight(x, z) - base) * sm(ramp(z, 10, 11))),
    headRows: LOW ? 72 : 144,
    headY: (x, z, y) => y - 0.6 * sm(ramp(z, GA.Z0, GA.Z0 + 0.5)) - 3 * sm(ramp(z, GA.Z0 + 0.5, GA.Z0 + 2.5)),
    groundColor: (col, wp, nW) => THREE.TSL.mix(col, arrival.gardenColor(wp, nW), THREE.TSL.smoothstep(9.0, 10.8, wp.z)),
    garden: { pathZ: 26.0, noGrass: (x, z) => z > GA.shoreZ(x) - 1.4 || bankHeight(x, z) < WL + 0.36 } };
  // the inlet banks get the same native planting as the garden (the house scene's planting engine), standing on the banks
  function plantBanks() {
    const P = H.planting, gf = P.groundFn;
    P.groundFn = (x, z) => (z > 25.5 && Math.abs(x) > 6 ? Math.max(gf(x, z), bankHeight(x, z)) : gf(x, z));
    let h = 7; const r = () => ((h = (h * 16807) % 2147483647) / 2147483647);
    const spots = { pohutukawa: [], ponga: [], tikouka: [], nikau: [], kowhai: [] };
    const pickFrom = ['pohutukawa', 'pohutukawa', 'ponga', 'ponga', 'tikouka', 'kowhai', 'nikau', 'ponga'];
    let pohu = 0;
    for (let z = 27.5; z <= 70; z += LOW ? 3.4 : 2.1) for (const side of [-1, 1]) for (let row = 0; row < (LOW ? 2 : 3); row++) {
      const x = side * (channelW(z) + 1.6 + row * 4.2 + r() * 3.2), y = bankHeight(x, z + r());
      if (y < WL + 0.8) continue;
      let sp = pickFrom[Math.floor(r() * pickFrom.length)];
      if (sp === 'pohutukawa' && (pohu >= (LOW ? 4 : 9) || row > 0)) sp = ['ponga', 'tikouka', 'nikau'][Math.floor(r() * 3)];
      if (sp === 'pohutukawa') pohu++;
      spots[sp].push([x, z + r() * 1.5, (sp === 'pohutukawa' ? 1.15 : 1.0) + r() * 0.5]);
    }
    // the water's edge: harakeke, toetoe, rengarenga and carex where the bank meets the water
    const shore = { harakeke: [], toetoe: [], rengarenga: [], carex_testacea: [] }, shoreSp = Object.keys(shore);
    for (let z = 36; z <= 69; z += LOW ? 1.7 : 1.05) for (const side of [-1, 1]) {   // nearer the garden: the arrival's own shore planting
      for (let t = 0; t < 4; t++) {
        const x = side * (channelW(z) - 1.4 + t * 0.9 + r() * 0.8), y = bankHeight(x, z);
        if (y < WL + 0.06 || y > WL + 2.2) continue;
        const sp = shoreSp[Math.floor(r() * (y < WL + 0.6 ? 2 : 4))];
        shore[sp].push([x, z + (r() - 0.5) * 0.9, 0.8 + r() * 0.5]);
        break;
      }
    }
    for (const [sp, list] of Object.entries(shore)) if (list.length) spots[sp] = list;
    for (const [sp, list] of Object.entries(spots)) if (list.length) P.addFeatureGroup(sp, list);
    P.syncInstances();
    stats.bankPlants = Object.values(spots).reduce((a, b) => a + b.length, 0);
  }
  async function loadHouse() {
    if (houseState !== 'idle') return; houseState = 'loading';
    const t0 = performance.now();
    stats.importStart = Math.round(performance.now());
    const kit = await import(`./world/house-kit.js?v=${V}`);
    stats.importEnd = Math.round(performance.now());
    secT = performance.now();
    await kit.boot(HOST);
    // the r12 garden water and the harbour yacht berth give way to the inlet; the launch ties up at the jetty
    if (CAPTURE) window.__H = H;
    H.rideWater.visible = false;
    // the box-stack yacht, its launch and the plank jetty are not to the showpiece standard (Kate, 9 Dec 2026): not shown.
    // world/yacht-finish.js stays for the configurator chapter when a properly modelled hull replaces them.
    H.rideBoat.visible = false;
    H.yacht.root.visible = true;
    houseRoot.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius === 340) dome = o; });
    if (dome) dome.renderOrder = -10;
    await yieldTo('bank planting'); plantBanks();
    await yieldTo('garden arrival planting');
    stats.arrival = GA.plantArrival({ group: H.gardenGroup, groundFn: H.groundHeight, rig, low: LOW });
    H.gardenGroup.traverse((o) => { if (o.isInstancedMesh && /^sandbox-/.test(o.name)) arrivalMeshes.push(o); });
    await yieldTo('planting budget');
    bloom = await makeBloom(H.gardenGroup, { width: 7, inGarden: (x, z) => z < 27.5, low: true, yieldTo });
    // Desktop-only staggered shader warmup (skipped on phones so iOS/Android Safari never hits GPU RAM spikes)
    if (!LOW && renderer.compileAsync) {
      houseRoot.visible = true;
      for (const [label, grp] of [['headland', H.headland], ['garden', H.gardenGroup], ['ocean', H.ocean], ['pavilion', H.pav], ['yacht', H.yacht.root]]) {
        if (!grp) continue;
        await yieldTo('warmup-' + label);
        grp.visible = true;
        try { await renderer.compileAsync(grp, camera); } catch { /* fallback */ }
      }
      houseRoot.visible = false;
    }
    await yieldTo('done');
    houseState = 'ready';
    stats.houseMs = Math.round(performance.now() - t0); stats.bloom = bloom.stats();
    request();
  }

  // ---- the stars (lab Matariki sky data and code), loaded during the house chapters
  let sky = null, skyState = 'idle';
  async function loadSky() {
    if (skyState !== 'idle') return; skyState = 'loading';
    try {
      const mod = await import(`./world/sky.js?v=${V}`);
      sky = await mod.buildSky({ THREE, low: LOW, rig, renderer });
      scene.add(sky.group);
      skyState = 'ready'; request();
    } catch (e) { console.warn('sky:', e); skyState = 'failed'; }
  }

  // ---- per frame
  const stats = { frames: 0, arrivalGroundTris: arrival.tris };
  window.__showcaseStats = stats;
  const DAYGLOW = new THREE.Color(0.74, 0.82, 0.86), BLACK = new THREE.Color(0, 0, 0);
  // Clickable 3D tools + Live Garden Painting right on the 3D hillside
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), tip = $('canvas-tip'), paintBtn = $('paint-toggle');
  const PAINT_SP = ['ponga', 'harakeke', 'toetoe', 'rengarenga', 'kowhai', 'nikau', 'carex_testacea', 'pohutukawa'];
  let activeHit = null, paintOn = false, painting = false, paintedCount = 0, lastPaintX = 999, lastPaintZ = 999;
  const setPaintUI = () => {
    if (!paintBtn) return;
    paintBtn.setAttribute('aria-pressed', paintOn ? 'true' : 'false');
    paintBtn.textContent = paintOn ? (paintedCount ? `Painting · ${paintedCount} planted (Done)` : 'Click or drag garden (Done)') : (paintedCount ? `Paint more plants (${paintedCount})` : 'Paint native plants here');
  };
  if (paintBtn) paintBtn.addEventListener('click', () => { paintOn = !paintOn; setPaintUI(); if (!paintOn && tip) tip.classList.remove('on'); });
  const paintAt = (ev) => {
    if (!paintOn || houseState !== 'ready' || !H || !H.planting || !houseRoot.visible) return false;
    const r = canvas.getBoundingClientRect();
    ptr.x = ((ev.clientX - r.left) / r.width) * 2 - 1; ptr.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ptr, camera);
    const targets = [arrival.ground, H.headland].filter(Boolean);
    const hits = ray.intersectObjects(targets, false);
    if (!hits.length) return false;
    const pt = hits[0].point;
    if (Math.hypot(pt.x - lastPaintX, pt.z - lastPaintZ) < 0.85) return true;
    lastPaintX = pt.x; lastPaintZ = pt.z;
    const sp = PAINT_SP[paintedCount % PAINT_SP.length];
    const sc = sp === 'pohutukawa' ? 1.15 : 0.85 + (paintedCount % 4) * 0.14;
    H.planting.addFeatureGroup(sp, [[pt.x, pt.z, sc]]);
    H.planting.syncInstances();
    paintedCount++;
    setPaintUI();
    return true;
  };
  const findShowcaseHit = (ev) => {
    if (houseState !== 'ready' || !H || !houseRoot.visible) return null;
    const r = canvas.getBoundingClientRect();
    ptr.x = ((ev.clientX - r.left) / r.width) * 2 - 1; ptr.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects([H.yacht.root, H.archBaseGroup], true);
    for (const h of hits) {
      let o = h.object;
      while (o) {
        const sc = o.userData && o.userData.showcase;
        if (sc && (sc.path.includes('yacht') || sc.path.includes('pool'))) return sc;
        o = o.parent;
      }
    }
    return null;
  };
  addEventListener('pointerdown', (ev) => {
    if (!paintOn || (ev.target && ev.target.closest('a,button,form,nav,header,footer'))) return;
    painting = true; lastPaintX = 999; lastPaintZ = 999; paintAt(ev);
  });
  addEventListener('pointerup', () => { painting = false; });
  addEventListener('pointermove', (ev) => {
    if (paintOn) {
      if (painting) paintAt(ev);
      if (tip) {
        tip.textContent = 'Click or drag to paint NZ native plants';
        tip.style.transform = `translate3d(${Math.min(innerWidth - 280, ev.clientX + 16)}px, ${Math.max(64, ev.clientY - 38)}px, 0)`;
        tip.classList.add('on');
      }
      document.body.style.cursor = 'crosshair';
      return;
    }
    if (ev.pointerType === 'touch' || (ev.target && ev.target.closest('a,button,form,nav,header,footer'))) { activeHit = null; if (tip) tip.classList.remove('on'); document.body.style.cursor = ''; return; }
    activeHit = findShowcaseHit(ev);
    if (activeHit && tip) {
      tip.textContent = `${activeHit.label} →`;
      tip.style.transform = `translate3d(${Math.min(innerWidth - 260, ev.clientX + 16)}px, ${Math.max(64, ev.clientY - 38)}px, 0)`;
      tip.classList.add('on'); document.body.style.cursor = 'pointer';
    } else { if (tip) tip.classList.remove('on'); document.body.style.cursor = ''; }
  }, { passive: true });
  addEventListener('click', (ev) => {
    if (paintOn || (ev.target && ev.target.closest('a,button,form,nav,header,footer'))) return;
    const hit = activeHit || findShowcaseHit(ev);
    if (hit && hit.path) window.open('https:' + '//lab.assembl.co.nz' + hit.path, '_blank', 'noopener');
  });
  const lookC = new THREE.Vector3(), camLocal = new THREE.Vector3(), puntPose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0 }, fwd = new THREE.Vector3();
  let ys = scrollY, lastT = performance.now(), firstFrame = false, clockT = 0;
  const NIGHT_VOID = new THREE.Color(0x02040a);
  // Direct beat jump: bypasses smooth-scroll cave-mouth stalls and ensures the pavilion loads immediately
  jumpToBeat = (b) => {
    const top = Math.round((b.a === 0 ? 0 : b.a + FADE * 1.2) * trackMax());
    window.scrollTo({ top, behavior: 'auto' });
    ys = top;
    if (houseState === 'idle') loadHouse();
    if (b.a > 0.7 && skyState === 'idle' && houseState === 'ready') loadSky();
    request();
  };
  function render(p, dt) {
    clockT += dt;
    // camera
    poseAt(p);
    let flying = false;
    if (sky && p > 0.862) {
      // as the camera tilts up over the harbour it settles on Matariki, low in the east-north-east
      const w = sm(ramp(p, 0.866, 0.9)); sky.lookAtCluster(pose.pos, lookC); pose.look.lerp(lookC, w * 0.92);
    }
    if (sky && p > FLY.a) { flying = sky.flyPose(p, pose); }
    camera.position.copy(pose.pos); camera.lookAt(pose.look);
    if (!reduced && p < 0.33) camera.rotateZ(Math.sin(clockT * 0.4) * 0.012 * (1 - ramp(p, 0.3, 0.33)));   // the punt rocks
    if (Math.abs(camera.fov - pose.fov) > 0.001 || camera.aspect !== innerWidth / innerHeight) { camera.fov = pose.fov; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
    const [sx, sy] = SHIFT(p);
    if (Math.abs(sx) + Math.abs(sy) > 0.0005) camera.setViewOffset(innerWidth, innerHeight, sx * innerWidth, sy * innerHeight, innerWidth, innerHeight); else if (camera.view && camera.view.enabled) camera.clearViewOffset();

    // light
    const t = tod(p);
    rig.set(t); rig.apply(scene, renderer, expMul(p));
    // deep in the cave the far mouth is a soft glow, not a picture: the outside is fogged until the punt nears the lip
    if (p < 0.125) {
      scene.fog.density = rig.cur.fogD + (0.022 - rig.cur.fogD) * (1 - sm(ramp(p, 0.06, 0.125)));
      scene.fog.color.lerp(DAYGLOW, (1 - sm(ramp(p, 0.085, 0.125))) * 0.65);
    }
    // Keep sky/fog background until the house sky dome is visible (never flash a black sky outside the cave mouth)
    const inFlightVoid = flying && p > 0.918;
    const skyLive = houseState === 'ready' && p > 0.116 && !inFlightVoid;
    scene.background.copy(skyLive ? BLACK : (inFlightVoid ? NIGHT_VOID : scene.fog.color));

    // cave and inlet
    const inCave = 1 - ramp(p, 0.125, 0.155);
    cave.group.visible = p < 0.36;
    if (LOW && !cave.freed && p > 0.5) freeCave();
    else if (LOW && cave.freed && p < 0.42) rebuildCave();
    cave.mirror.visible = p < 0.16;
    cave.real.visible = p < 0.24;
    toCave(camera.position, camLocal); cave.U.cam.value.copy(camLocal);
    cave.U.day.value.copy(rig.cur.haze).multiplyScalar(1.15);
    cave.U.dayK.value = 1.0; cave.U.gain.value = 2.45;
    cave.U.px.value = (innerHeight * dpr) / 1000 * (60 / camera.fov) * (portrait() ? 1.5 : 1);
    cave.U.cap.value = 5.5 * dpr; cave.U.dpr.value = dpr;
    inlet.group.visible = p < 0.47;
    if (inlet.water) inlet.water.visible = p > 0.085 && p < 0.47;
    inlet.uCave.value = inCave;
    inlet.uMist.value = ramp(p, 0.1, 0.135) * (1 - ramp(p, 0.3, 0.42)) * (1 - ramp(t, 1.6, 2.2) * 0.8);
    poseAt(Math.min(p, 0.328), puntPose);
    fwd.set(puntPose.look.x - puntPose.pos.x, 0, puntPose.look.z - puntPose.pos.z).normalize();
    cave.punt.position.set(puntPose.pos.x, WL + (reduced ? 0 : Math.sin(clockT * 0.6) * 0.016), puntPose.pos.z).addScaledVector(fwd, 0.15);
    cave.punt.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0);
    cave.punt.visible = false;
    toCave(cave.punt.position, cave.punt_u.uPuntWorld.value);
    cave.punt_u.uOut.value = 1 - inCave;
    cave.punt_u.uSun.value.copy(rig.cur.sun); cave.punt_u.uSunCol.value.copy(rig.cur.sunCol).multiplyScalar(Math.min(1, rig.cur.sunInt / 2.5)); cave.punt_u.uSky.value.copy(rig.cur.hemiSky).multiplyScalar(rig.cur.hemiInt * 0.8);

    // the house world: desktop pre-compiled cleanly; phones stagger sub-groups to stay within mobile GPU RAM
    if (houseState === 'ready') {
      HOST.houseS = houseS(p);
      houseRoot.visible = p > (LOW ? 0.116 : 0.105) && !inFlightVoid;
      arrival.ground.visible = !inFlightVoid;
      if (dome) dome.visible = !inFlightVoid;
      H.headland.visible = !LOW || p > 0.116;
      H.gardenGroup.visible = (!LOW || p > 0.126) && !(p > 0.735 && p < 0.814);
      H.ocean.visible = !LOW || p > 0.138;
      H.pav.visible = !LOW || p > 0.155;
      H.yacht.root.visible = !LOW || p > 0.175;
      if (houseUpdate) houseUpdate();
      bloom.update((LOW ? bloomFrontLow : bloomFront)(p), camera);
      if (LOW && p > 0.47 && p < 0.83) for (const m of arrivalMeshes) m.visible = false;
      if (p > 0.45) H.ensureAquariumLoaded();
      if (p > 0.48) H.ensureFranklinLoaded();
    } else if (houseState === 'idle' && (p > 0.01 || firstFrame)) {
      const wait = LOW ? 900 : 0;
      if (!loadHouse.timer) loadHouse.timer = setTimeout(() => loadHouse(), CAPTURE ? 0 : wait);
    }
    if (skyState === 'idle' && houseState === 'ready' && (p > 0.42 || CAPTURE)) loadSky();
    if (sky) sky.update(p, camera, rig, { dpr, flying });

    const want = dprWant(p > 0.8);
    if (want !== dpr) { dpr = want; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); }

    if (BLOOM && post && p < 0.095) { uBloomK.value = 1 - sm(ramp(p, 0.068, 0.094)); post.render(); }
    else renderer.render(scene, camera);
    stats.frames++;
    if (QS.has('stats')) { stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles; stats.points = renderer.info.render.points; }
    if (!firstFrame) { firstFrame = true; window.__showcaseFirstFrameT = performance.now(); requestAnimationFrame(() => document.documentElement.classList.add('live')); }
  }

  let queued = false; const perf = { n: 0, t: 0 };
  function tick(now) {
    queued = false;
    const dt = Math.min(0.1, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
    // slow frames: step the drawing resolution down (measured over 90 frames, after the first two seconds)
    if (now > 2000 && dprScale > 0.66) { perf.n++; perf.t += dt; if (perf.n >= 90) { if (perf.t / perf.n > 0.027) { dprScale = Math.max(0.66, dprScale - 0.17); stats.dprScale = dprScale; } perf.n = 0; perf.t = 0; } }
    const target = scrollY;
    ys = reduced || CAPTURE ? target : ys + (target - ys) * (1 - Math.exp(-12 * dt));
    if (Math.abs(target - ys) < 0.4) ys = target;
    const p = clamp(ys / trackMax());
    updateDOM(p);
    render(p, dt);
    if (!CAPTURE && !document.hidden) request();
  }
  function request() { if (!queued && !CAPTURE) { queued = true; requestAnimationFrame(tick); } }
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); buildPath(); request(); });
  addEventListener('scroll', request, { passive: true });
  document.addEventListener('visibilitychange', request);

  // capture harness (?capture): the page renders only when asked, at an exact scroll position
  if (CAPTURE) {
    window.__showcase = {
      async at(p, frames = 2) {
        window.scrollTo(0, Math.round(p * trackMax()));
        ys = scrollY; const pp = clamp(ys / trackMax());
        updateDOM(pp);
        for (let i = 0; i < frames; i++) render(pp, 1 / 30);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return { p: pp, tod: rig.tod, house: houseState, sky: skyState, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, dpr };
      },
      async loadAll() { await loadHouse(); await loadSky(); return { house: houseState, sky: skyState, houseMs: stats.houseMs, bloom: stats.bloom }; },
      stats,
      // frame budget at this position: draw calls (objects passing three's frustum test) and the triangles and sprites
      // those draws hand the GPU (instanced meshes count every instance)
      budget() {
        let tris = 0, sprites = 0, objs = 0, draws = 0;
        const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        scene.traverseVisible((o) => {
          if (!o.geometry || !(o.isMesh || o.isSprite || o.isLine)) return;
          objs++;
          let inView = true;
          if (o.frustumCulled && !o.isSprite) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); inView = fr.intersectsObject(o); }
          if (!inView) return;
          draws += Array.isArray(o.material) ? o.material.length : 1;
          if (o.isSprite) { sprites += o.count || 1; return; }
          if (o.isLine) return;
          const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count;
          tris += (n / 3) * (o.isInstancedMesh ? o.count : 1);
        });
        const r = renderer.info.render;
        return { drawCalls: draws, objects: objs, triangles: Math.round(tris), sprites };
      },
      probe() {
        const info = {}; for (const [k, v] of Object.entries(renderer.info.render)) if (typeof v === 'number') info[k] = v;
        const list = [];
        scene.traverseVisible((o) => { if (!o.isMesh || !o.geometry) return; const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count; const t = (n / 3) * (o.isInstancedMesh ? o.count : 1); let c = o, path = []; while (c && path.length < 3) { path.push(c.name || c.type); c = c.parent; } list.push([Math.round(t), path.join('<'), o.isInstancedMesh ? o.count : 1]); });
        list.sort((a, b) => b[0] - a[0]);
        return { info, top: list.slice(0, 12) };
      },
      // debug: meshes whose world bounds the ray through a screen point crosses (whatever their shaders do)
      raybox(x, y) {
        const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera);
        const out = [], b = new THREE.Box3(); let id = 0; window.__dbg = new Map();
        scene.traverseVisible((o) => { if (!(o.isMesh || o.isSprite) || !o.geometry) return; b.setFromObject(o); if (b.isEmpty() || !rc.ray.intersectsBox(b)) return; id++; window.__dbg.set(id, o); let c = o, n = []; while (c && n.length < 4) { n.push((c.name || c.type) + (c.geometry ? ':' + c.geometry.type : '')); c = c.parent; } out.push({ id, name: n.join('<') }); });
        return out;
      },
      toggle(id, v) { const o = window.__dbg.get(id); if (o) o.visible = v; },
      // debug: what is under a screen point (fractions of the viewport)
      pick(x, y) {
        const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera);
        const objs = []; scene.traverse((o) => { if (o.isMesh && !o.isSprite && o.visible) objs.push(o); });
        const hits = rc.intersectObjects(objs, false).slice(0, 4);
        return hits.map((h) => { const chain = []; let o = h.object; while (o) { chain.push((o.name || o.type) + (o.geometry ? ':' + o.geometry.type : '')); o = o.parent; } return { d: +h.distance.toFixed(2), chain: chain.join(' < ') }; });
      },
    };
    updateDOM(clamp(scrollY / trackMax()));
    render(clamp(scrollY / trackMax()), 0.016);
    window.__showcaseReady = true;
  } else {
    request();
  }
}

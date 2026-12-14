// assembl homepage showcase. One canvas, one WebGPU/WebGL2 renderer, one scene, one camera on one path, one
// time-of-day rig. Native scroll sets where the journey is (damped, reversible, no scroll-jacking).
// Chapters: world/cave.js (ported lab cave), world/inlet.js, world/house-kit.js (generated from hero/scene.js),
// world/yacht-finish.js (configurator data), world/garden-bloom.js, world/sky.js (lab Matariki data and code).
// Storyboard and decisions: showcase/STORYBOARD.md.
import { followScroll, cameraTiming, BEATS, FADE, OUT_KEYS, tod, expMul, houseS, bloomFront, bloomFrontLow, FLY, ramp, sm } from './world/journey.js?v=20261214r54';
import { createToolMoments } from './world/tool-embed.js?v=20261214r81';   // [tools] Astra's live studios at their chapters

import { opening, slowOpening } from './world/first-light.js?v=20261214r81';
import { contact } from './world/brief.js?v=20261214r80';
import { walk, reduced, returning } from './walkthrough.js?v=20261214r83';
const V = '20261214r58';
const QS = new URLSearchParams(location.search);
const CAPTURE = QS.has('capture');
if (QS.has('clean')) document.documentElement.classList.add('clean');   // stills for reduced motion are made with no page chrome
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const coarse = matchMedia('(pointer: coarse)').matches;
const portrait = () => innerWidth / innerHeight < 0.85;
const phoneUI = () => innerWidth <= 760;
// The render path is chosen by the device, not the window: LOW (lighter planting, no shadow map, cave freed when far
// behind) is for phones and small tablets (touch-first, small screen). A narrow window on a laptop keeps the full path;
// its layout still follows the window (phoneUI, portrait).
const LOW = QS.get('quality') === 'low' || (QS.get('quality') !== 'high' && coarse && Math.min(screen.width, screen.height) < 820);
const track = $('track');
let gradeLights = true;
setTimeout(() => { gradeLights = false; }, 1300);
let intro = null;
if (!reduced && !CAPTURE && !returning && !QS.has('stills')) {
  try { intro = opening($('first-light'), () => {
    const p = clamp(scrollY / trackMax());
    // After timing the opening, park the hidden renderer behind the film.
    return walk && !gradeLights && p < .014 ? 1 : p;
  }); }
  catch (e) { console.warn('showcase: opening lights', e); }
}
const hasGL = !!intro || (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
// Software WebGL can animate the opening in a few milliseconds, but linking
// the entire world can block user input for seconds. A motion preference
// controls movement, it must never override a renderer limitation.
let lite = !!intro?.software && !CAPTURE;
const LIVE = hasGL && !reduced && !QS.has('stills') && !lite && !returning;
// longest main-thread tasks (Long Tasks API), kept for the checks: window.__showcaseLong
const LONG = (window.__showcaseLong = []);
try { new PerformanceObserver((l) => { for (const e of l.getEntries()) LONG.push({ t: Math.round(e.startTime), ms: Math.round(e.duration) }); }).observe({ type: 'longtask', buffered: true }); } catch { /* not supported */ }
const trackMax = () => Math.max(1, track.offsetHeight - innerHeight);

// ---------------------------------------------------------------- the words, rail, labels (live or stills)
// Keep the title as typeset text. Chapter words move independently on scroll.
for (const el of document.querySelectorAll('[data-split]')) {
  if (el.closest('.title')) continue;
  const parts = el.textContent.split(/(\s+)/);
  el.replaceChildren();
  for (const part of parts) {
    if (!part) continue;
    if (/^\s+$/.test(part)) { el.append(' '); continue; }
    const word = document.createElement('span');
    word.className = 'w'; word.textContent = part;
    el.appendChild(word);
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
const TOOLS = createToolMoments({ live: LIVE, reduced, gl: hasGL, version: V });   // [tools] live tool moments (world/tool-embed.js)
// Land within a fully readable hold, with both studios ready to use.
const stops = {cave:0, titiwai:.09, daylight:.23, garden:.39, arch:.58, inside:.71, detail:.78, sky:.91, ask:1};
const destination = b => Math.round(stops[b.id] * trackMax());
let jumpToBeat = b => window.scrollTo({top:destination(b), behavior:'auto'});
const chapters = $('chapters'), picker = $('scene'), count = $('chapter-count');
const prev = $('prev'), next = $('next');
const scenes = BEATS.map(b => {
  const label = document.querySelector('[data-beat="'+b.id+'"]').dataset.rail;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = label;
  btn.addEventListener('click', () => jumpToBeat(b));
  chapters.appendChild(btn);
  picker.add(new Option(label,b.id));
  return {btn,b};
});
let active = -1;
picker.addEventListener('change', () => jumpToBeat(scenes[picker.selectedIndex].b));
function step(direction) {
  const i = active + direction;
  if (scenes[i]) jumpToBeat(scenes[i].b);
}
prev.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
function updateChapters(p) {
  let index = 0;
  for (let i = 1; i < scenes.length; i++) if (p >= scenes[i].b.a - FADE) index = i;
  if (index === active) return;
  active = index;
  scenes.forEach(({btn},i) => {
    if (i === active) btn.setAttribute('aria-current','step');
    else btn.removeAttribute('aria-current');
  });
  picker.selectedIndex = index;
  count.textContent = String(index+1).padStart(2,'0')+' / '+String(scenes.length).padStart(2,'0');
  prev.setAttribute('aria-disabled', String(index === 0));
  next.setAttribute('aria-disabled', String(index === scenes.length-1));
}
for (const a of document.querySelectorAll('[data-jump]')) {
  const b = BEATS.find((x) => x.id === a.dataset.jump);
  if (!b) continue;
  a.addEventListener('click', (e) => {
    e.preventDefault();
    jumpToBeat(b);
    if (a.classList.contains('skip')) requestAnimationFrame(() => $('ask-text').focus({preventScroll:true}));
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
  const o1 = 1 - sm(ramp(p, 0.018, HERO_OUT)), o2 = 1 - sm(ramp(p, 0.01, HERO_OUT - 0.006)), os = 1 - sm(ramp(p, 0.008, 0.039));
  if (reduced) { css(c.t1, 'none', o1, 0); css(c.t2, 'none', o2, 0); css(c.sub, 'none', os, 0); css(c.acts, 'none', os, 0); }
  else {
    css(c.t1, `translate3d(0, ${(-k * 26 * vh).toFixed(1)}px, 0)`, o1, 0);
    css(c.t2, `translate3d(0, ${(-k * 16 * vh).toFixed(1)}px, 0)`, o2, 0);
    css(c.sub, `translate3d(0, ${(-k * 7 * vh).toFixed(1)}px, 0)`, os, 0);
    css(c.acts, `translate3d(0, ${(-k * 5 * vh).toFixed(1)}px, 0)`, os, 0);
  }
  c.el.style.setProperty('--veil',o1.toFixed(3));
  walk?.progress(p, 1 - sm(ramp(p, .018, .068)));
  const on = o1 > 0.004;
  c.el.style.visibility = on ? 'visible' : 'hidden';
  if (c.el.inert !== (os <= 0.6)) c.el.inert = os <= 0.6;
  c.el.style.pointerEvents = os > 0.6 ? 'auto' : 'none';
  return 0;
}
// One chapter's words on screen at a time: each chapter comes in over [inS, a] and goes out over [b, outE]. Where the
// default windows (SPAN either side) of two neighbouring chapters would overlap, they meet at the midpoint of the gap
// instead, so the last word of one has gone before the first word of the next appears.
const HERO_OUT = 0.05;   // the title has lifted away by here (heroDOM)
function chapterWindows() {
  const ks = panels.filter((c) => c.el && c.id !== 'cave');
  ks.forEach((c) => { c.inS = c.a - SPAN; c.outE = c.b >= 1 ? 9 : c.b + SPAN; });
  if (ks.length) ks[0].inS = Math.max(ks[0].inS, HERO_OUT);
  for (let i = 1; i < ks.length; i++) {
    const A = ks[i - 1], B = ks[i];
    if (A.outE > B.inS) { const m = Math.max(A.b + 0.004, Math.min(B.a - 0.004, (A.b + B.a) / 2)); A.outE = m; B.inS = m; }
  }
}
function kinDOM(c, p) {
  if (c.inS === undefined) chapterWindows();
  const kin = sm(ramp(p, c.inS, c.a)), kout = c.b >= 1 ? 0 : sm(ramp(p, c.b, c.outE));
  const vis = kin * (1 - kout);
  if (vis < 0.002 && c.o === 0) return 0;
  c.o = vis < 0.002 ? 0 : vis;
  c.el.style.visibility = vis > 0.002 ? 'visible' : 'hidden';
  if (c.el.inert !== (vis <= 0.6)) c.el.inert = vis <= 0.6;
  c.el.style.pointerEvents = vis > 0.6 ? 'auto' : 'none';
  if (c.id === 'ask') {
    const lift = reduced ? 0 : (1 - kin) * 16;
    c.el.style.opacity = vis; c.el.style.transform = `translate(-50%, calc(-50% + ${lift.toFixed(1)}px))`;
    return 0;
  }
  // Keep the label, body and links in flow at every scroll position.
  const n = c.words.length, DI = c.a - c.inS, DO = c.outE - c.b;
  const st = Math.min(0.0024, DI * 0.5 / Math.max(1, n)), so = Math.min(0.0017, DO * 0.3 / Math.max(1, n));
  c.words.forEach((w, i) => {
    const wi = reduced ? kin : sm(ramp(p, c.inS + i * st, c.a - DI * 0.3 + i * st)), wo = c.b >= 1 ? 0 : reduced ? kout : sm(ramp(p, c.b + i * so, c.b + DO * 0.7 + i * so));
    const y = reduced ? 0 : (1 - wi) * 0.75 - wo * 0.55;
    css(w, `translate3d(0, ${y.toFixed(3)}em, 0) rotate(${reduced ? 0 : ((1 - wi) * 3).toFixed(2)}deg)`, Math.round(wi * (1 - wo) * 1000) / 1000, reduced ? 0 : (1 - wi) * 10 + wo * 9);
  });
  const part = (el, lag) => {
    if (!el) return;
    // fully in (sharp, opaque) by the time the headline is: no line left blurred under a finished headline
    const a = sm(ramp(p, c.a - DI * (1 - lag * 0.5), c.a - DI * 0.05)), o = a * (1 - kout);
    css(el, `translate3d(0, ${(reduced ? 0 : (1 - a) * 6).toFixed(1)}px, 0)`, Math.round(o * 1000) / 1000, reduced ? 0 : (1 - a) * 6);
  };
  part(c.k, 0.1); part(c.say, 0.45); part(c.build, 0.55); c.tools.forEach((el) => part(el, 0.65));
  return c.side === 'center' ? vis * 0.35 : vis;
}
let previousProgress = -1, previousHeight = 0, previousWidth = 0;
function updateDOM(p) {
  if (p === previousProgress && innerHeight === previousHeight && innerWidth === previousWidth) return;
  previousProgress = p; previousHeight = innerHeight; previousWidth = innerWidth;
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
  updateChapters(p);
  labels.tank.classList.toggle('on', p > 0.75 && p < 0.795);
  labels.sky.classList.toggle('on', p > 0.86 && p < 0.95);
  labels.live.classList.toggle('on', document.documentElement.classList.contains('live') && p > 0.075 && p < 0.955);
  progress.style.transform = `scaleX(${p.toFixed(4)})`;
  TOOLS.update(p);   // [tools]
}

contact(() => jumpToBeat(BEATS.find(b => b.id === 'ask')));

// ---------------------------------------------------------------- stills (reduced motion, no WebGL)
const STILLS = [[0, 'cave'], [0.15, 'dawn'], [0.2, 'inlet'], [0.33, 'garden'], [0.5, 'build'], [0.6, 'built'], [0.7, 'inside'], [0.76, 'tank'], [0.84, 'dusk'], [0.9, 'sky'], [0.97, 'cluster']];
// The poster and page remain interactive throughout the 3D build. Decode only
// the requested chapter and leave the previous image up until it is ready.
const host = $('stills');
let visibleStill = host.querySelector('img'), desired = '', previewing = true;
// A small contact sheet follows every chapter even in a very fast sweep.
// One request for the current orientation, then a single frame at full
// resolution when the visitor settles. Never stack eleven decoded stills.
const proof = document.createElement('canvas');
proof.className = 'chapter-glance';
proof.hidden = true;
host.appendChild(proof);
const strip = new Map();
let glimpse = -1;
function overview() {
  const aspect = portrait() ? 'tall' : 'wide';
  if (!strip.has(aspect)) {
    const sheet = new Image();
    sheet.decoding = 'async';
    sheet.fetchPriority = 'low';
    sheet.onload = () => { if (glimpse >= 0 && previewing) glance(glimpse); };
    sheet.src = '/showcase/chapters-' + aspect + '.webp';
    strip.set(aspect, sheet);
  }
  return strip.get(aspect);
}
function glance(n) {
  glimpse = n;
  if (n < 0) { proof.hidden = true; return; }
  const sheet = overview();
  if (!sheet.naturalHeight || !sheet.complete) return;
  const w = sheet.naturalWidth, h = sheet.naturalHeight / STILLS.length;
  if (!proof.hidden && proof.dataset.chapter === STILLS[n][1] && proof.width === w) return;
  if (proof.width !== w || proof.height !== h) { proof.width = w; proof.height = h; }
  proof.getContext('2d', {alpha:false}).drawImage(sheet, 0, n * h, w, h, 0, 0, w, h);
  proof.dataset.chapter = STILLS[n][1];
  proof.hidden = false;
}
if (!returning && !CAPTURE && !navigator.connection?.saveData) setTimeout(overview, 320);
let openingBar, motionTimer, rushed = false, lastDepth = 0;
// A fast sweep can cross five different multi-megapixel posters before
// the first decoder finishes. Keep the visible frame while the target
// changes and resolve only the settled destination. The rail stays live.
function settleView() {
  if (rushed) {
    rushed = false;
    document.documentElement.classList.remove('quick-scroll');
    TOOLS.settled?.();
  }
  if (previewing) preview();
}
function preview() {
  const p = clamp(scrollY / trackMax());
  const travel = Math.abs(p - lastDepth);
  lastDepth = p;
  if (travel > .008 || (rushed && travel > .001)) {
    if (!rushed) {
      rushed = true;
      document.documentElement.classList.add('quick-scroll');
    }
    clearTimeout(motionTimer);
    motionTimer = setTimeout(settleView, 94);
  }
  if (openingBar) openingBar.hidden = p > 0.15;
  updateDOM(p);
  let n = 0;
  while (n + 1 < STILLS.length && p >= STILLS[n + 1][0]) n++;
  if (rushed) { desired = ''; glance(p < .018 ? -1 : n); return; }
  const name = STILLS[n][1];
  const key = name === 'cave' ? name : name + (portrait() ? '-tall' : '-wide');
  if (desired === key) return;
  desired = key;
  const cover = host.querySelector('picture img');
  const image = name === 'cave' ? cover : new Image();
  if (image === visibleStill) { glance(-1); return; }
  function show() {
    if (desired !== key || !previewing) return;
    const old = visibleStill;
    glance(-1);
    if (image !== cover) host.appendChild(image);
    old.classList.remove('on');
    image.classList.add('on');
    visibleStill = image;
    if (old !== cover) setTimeout(() => old.remove(), 650);
  }
  if (image === cover) return show();
  image.alt = ''; image.className = 'still'; image.decoding = 'async';
  image.onload = show;
  image.src = '/showcase/stills/' + key + '.webp';
}
function startPreview() {
  previewing = true;
  addEventListener('scroll', preview, {passive:true});
  addEventListener('resize', preview);
  preview();
  document.documentElement.setAttribute('data-journey', '');
}
function stillsMode(loadWorld) {
  // say plainly why these are stills, and offer the live journey where it can run
  const why = document.createElement('div'); why.className = 'stills-why';
  if (lite) {
    why.innerHTML = '<span>Lightweight view</span><button type="button">Pause lights</button>';
    openingBar = why;
    why.hidden = previousProgress > 0.15;
    const button = why.querySelector('button');
    button.addEventListener('click', () => {
      const paused = intro.pause();
      button.textContent = paused ? 'Play lights' : 'Pause lights';
    });
    if (loadWorld) {
      why.querySelector('span').textContent = 'Lighter view';
      why.setAttribute('aria-live', 'polite');
      const load = document.createElement('button');
      load.type = 'button';
      load.textContent = 'Full 3D';
      load.addEventListener('click', () => {
        lite = false;
        button.hidden = true;
        load.textContent = 'assembling';
        load.disabled = true;
        const dismiss = () => { why.remove(); openingBar = null; };
        loadWorld(dismiss).finally(dismiss);
      }, { once:true });
      why.appendChild(load);
    }
  } else if (hasGL && reduced) {
    why.innerHTML = '<span>Reduced motion</span><button type="button">Play motion</button>';
    why.querySelector('button').addEventListener('click', () => {
      try { localStorage.setItem('assembl-motion', '1'); } catch { /* private mode */ }
      const u = new URL(location.href); u.searchParams.set('motion', '');
      location.replace(u.toString().replace('motion=', 'motion'));
    });
  } else if (!hasGL) why.innerHTML = '<span>Still views · WebGL unavailable</span>';
  else if (window.__showcaseErr) why.innerHTML = '<span>Still views · 3D unavailable</span>';
  if (why.innerHTML) document.body.appendChild(why);
}
startPreview();
if (!LIVE) stillsMode();
else startWorld().catch(stayOnPreview);
function stayOnPreview(e) {
  console.error('showcase: live scene failed, showing stills', e); window.__showcaseErr = String(e && e.stack || e);
  document.documentElement.classList.remove('live');
  startPreview();
  stillsMode();
}
async function startWorld() {
  // The opening can draw with the big journey module still in flight. Keep
  // the primary links usable even when a later import is slow or fails.
  if (intro) {
    const touch = coarse && Math.min(screen.width, screen.height) < 820;
    const gaps = [];
    let first, previous;
    await new Promise(resolve => {
      const check = t => {
        if (previous != null && t > previous) gaps.push(t - previous);
        first ??= t;
        previous = t;
        if (gaps.length >= (touch ? 8 : 2) || t - first >= 560) resolve();
        else requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });
    // Do not infer performance from a private or generic renderer string.
    // Keep real opening motion and the same direct routes on a slow phone.
    const deferWorld = () => {
      lite = true;
      performance.mark('assembl-opening-lightweight');
      stillsMode(onFirstFrame => boot(onFirstFrame).catch(stayOnPreview));
    };
    if (slowOpening(gaps, intro.setupMs) || scrollY > trackMax() * .06) return deferWorld();
    // A project review can finish entirely in the first chapter. Hold the
    // unrelated world, including its shaders, until the visitor leaves it.
    if (walk && scrollY < trackMax() * .014) await new Promise(resolve => {
      const begin = () => {
        if (scrollY < trackMax() * .014) return;
        removeEventListener('scroll', begin);
        resolve();
      };
      addEventListener('scroll', begin, {passive:true});
    });
    if (walk) {
      // A flick can clear the cave before compilation even starts. Keep
      // full 3D available there without stalling the requested chapter.
      const from = scrollY / trackMax();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
      const to = scrollY / trackMax();
      if (Math.abs(to - from) > .055 || to > .13) return deferWorld();
    }
    const remaining = touch ? 590 - (previous - first) : 540;
    if (scrollY === 0 && remaining > 0) await new Promise(r => setTimeout(r, remaining));
  }
  await boot();
}

// hand the main thread back for a moment without waiting for a frame (scheduler.yield where there is one)
const fastYield = (go) => { if (globalThis.scheduler && scheduler.yield) scheduler.yield().then(go); else { const ch = new MessageChannel(); ch.port1.onmessage = go; ch.port2.postMessage(0); } };

// ---------------------------------------------------------------- one GPU program per material, not per instanced mesh
// three r180's InstanceNode puts the matrices of any InstancedMesh with 1000 or fewer instances in a uniform array named
// after the node and sized by the count (`NodeBuffer_<id> { mat4 buffer<id>[count] }`), so every such mesh generates its
// own shader source and links its own program, even when it shares its material with forty others. That was 300 of the
// homepage's ~420 programs (the planting alone: 151 from two materials), each compiled and linked on first sight mid-scroll.
// Here every instanced mesh takes three's other path, per-instance vertex attributes, whose shader text is the same for
// every mesh with the same material, so they share one program. Same matrices, same draw; nothing else changes.
function shareInstancePrograms(THREE) {
  const IN = THREE.InstanceNode && THREE.InstanceNode.prototype;
  if (!IN || IN.__shared) return;
  const setup = IN.setup;
  IN.setup = function (builder) {
    const real = this.instanceMatrix;
    if (this.instanceMatrixNode !== null || !real || real.count > 1000) return setup.call(this, builder);
    // setup() reads only count, array and usage; it then wraps the same array as an instanced attribute buffer
    this.instanceMatrix = { count: 1001, array: real.array, usage: real.usage };
    try { return setup.call(this, builder); } finally { this.instanceMatrix = real; }
  };
  IN.__shared = true;
}

// ---------------------------------------------------------------- the live world
async function boot(onFirstFrame) {
  const THREE = await import('/pavilion/vendor/three.webgpu.min.js');
  shareInstancePrograms(THREE);
  const [{ createRig }, { buildCave }, { buildInlet, WL, ZC, bankHeight, bankRaw, channelW }, YF, { makeBloom }, { createFlora }] = await Promise.all([
    import(`./world/rig.js?v=${V}`), import(`./world/cave.js?v=${V}`), import(`./world/inlet.js?v=${V}`), import(`./world/yacht-finish.js?v=${V}`), import(`./world/garden-bloom.js?v=${V}`), import(`./world/flora-real.js?v=${V}`)]);
  const GA = await import(`./world/garden-arrival.js?v=${V}`);
  const { createShadowPolicy } = await import(`./world/light.js?v=${V}`);   // [S1] the shadow map is redrawn on change, not every frame
  const shadowPolicy = createShadowPolicy();
  let mirrorSkip = null;   // [S1] what the water's mirror never needs: the yacht and the harbour beyond the house

  const canvas = $('world');
  // WebGL 2 everywhere unless ?webgpu: it is the path every check runs on. (On iPhones WebGPU is on, and a draw WebGL
  // shrugs off makes WebGPU drop the whole frame.) Antialiasing stays on for phones: on their tile GPUs it is nearly free,
  // and without it the planting turns to speckle.
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: !QS.has('webgpu') });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !LOW;
  // Drawing resolution: the screen's own pixel ratio up to 2, on laptops and phones alike (a 2x screen drawn at 1.15x is
  // what made the page look soft). The backbuffer is not what ran phones out of memory (an iPhone 15 at 2x is about
  // 786x1704, ~1.3 MP); textures, shadow maps and render targets are, and those stay lean on the LOW path. If frames run
  // slow for a sustained stretch (frames that overlap a long task or a stall are not counted), the ratio steps down
  // (never below 1.5 on laptops or 1.25 on phones unless the screen itself is lower) and steps back up once frames recover.
  const DPR_MAX = Math.min(devicePixelRatio || 1, 2), DPR_MIN = Math.min(DPR_MAX, LOW ? 1.25 : 1.5);
  let dpr = DPR_MAX;
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  // programs linked (the readout and the checks): counted on the WebGL 2 context three draws with
  const PERF = { programs: 0, programsAtReveal: 0, warmMs: 0, revealT: 0, frames: [], stalls: 0, worstStall: 0, sightPrograms: 0, scroll: { on: false, worst: 0, n: 0, t: 0, last: null } };
  { const gl = renderer.backend && renderer.backend.gl; if (gl && gl.createProgram) { const cp = gl.createProgram.bind(gl); gl.createProgram = () => { PERF.programs++; return cp(); }; } }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.002);
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.08, 2600);
  // Always render directly to the backbuffer: avoids mid-scroll FBO->backbuffer shader recompile stall at the cave mouth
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
  // the daylight at the mouth, seen from deep in the cave: a soft halo over the opening and its reflection. The opening
  // read as a hard white cut-out (p 0 to 0.08) once the bloom pass was removed (11 Dec, for the cave-mouth stall); a
  // pre-blurred additive sprite gives the glow back with no extra render pass.
  const mouthGlow = (() => {
    const { uv, length, smoothstep, pow, uniform } = THREE.TSL;
    const k = uniform(0), col = uniform(new THREE.Color(1, 1, 1));
    const make = (y, sx, sy, gain) => {
      const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false });
      m.colorNode = col; m.opacityNode = pow(smoothstep(1.0, 0.0, length(uv().sub(0.5)).mul(2.0)), 2.4).mul(k).mul(gain);
      const sp = new THREE.Sprite(m); sp.position.copy(toWorld(new THREE.Vector3(0, y, 8.6))); sp.scale.set(sx, sy, 1); sp.renderOrder = 6; sp.name = 'cave-mouth-glow';
      scene.add(sp); return sp;
    };
    return { k, col, a: make(2.4, 22, 14, 1), b: make(-2.2, 20, 9, 0.38) };
  })();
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
  // phones, scrolling back up: the cave is rebuilt a little ahead of where it is seen (p 0.47; it is drawn from p 0.36)
  // and its fresh materials are compiled one object at a time before it is shown, so the way back has no shader stall
  let caveJob = null;
  function rebuildCaveAhead() {
    if (caveJob) return;
    caveJob = (async () => {
      cave.pending = true;
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      rebuildCave();
      const objs = []; for (const g of [cave.real, cave.mirror]) g.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && o.material) objs.push(o); });
      for (const o of objs) { await compileOnly([o]); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); }
      cave.pending = false; caveJob = null; request();
    })();
  }
  // compile just these objects, exactly as the scene would draw them (everything else hidden for that moment)
  async function compileOnly(objs) {
    const keep = [];
    scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && o.material) { keep.push([o, o.visible, o.frustumCulled]); o.visible = false; } });
    const anc = []; for (const o of objs) { o.visible = true; o.frustumCulled = false; for (let a = o.parent; a; a = a.parent) if (!a.visible) { anc.push(a); a.visible = true; } }
    const pr = renderer.compileAsync(scene, camera).catch(() => {});
    for (const [o, v, f] of keep) { o.visible = v; o.frustumCulled = f; }
    for (const a of anc) a.visible = false;
    await pr;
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
      const pos = toWorld(F.c.clone().addScaledVector(UPV, 1.05 + up * (portrait() ? 0.9 : 0.7)));
      const fwd = new THREE.Vector3(F.t.x, 0, F.t.z).normalize();   // toward the mouth, in world space
      const look = pos.clone().addScaledVector(fwd, 4).addScaledVector(UPV, (Math.tan(pitch + up * (portrait() ? 0.10 : 0.22)) - 0.2) * 4);
      out.push([0.135 * i / 12, pos, look]);
    }
    return out;
  };
  let pathCache = null;
  function buildPath() { pathCache = pathFor(portrait()); }
  function pathFor(P) {
    const keys = [];
    // a longer lens in the cave (50 / 64): the grotto reads at its real size instead of stretching at the edges
    for (const [p, pos, look] of caveKeys(P ? 0.36 : 0.2)) keys.push({ p, pos, look, fov: P ? 64 : 50 });
    for (const [p, pos, look, fl, fp, por] of OUT_KEYS) keys.push({ p, pos: new THREE.Vector3(...(P && por ? por[0] : pos)), look: new THREE.Vector3(...(P && por ? por[1] : look)), fov: P ? fp : fl });
    return { P, keys, positionAt: cameraTiming(keys, 'pos'), targetAt: cameraTiming(keys, 'look'),
      pos: new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, 'centripetal'), look: new THREE.CatmullRomCurve3(keys.map((k) => k.look), false, 'centripetal') };
  }
  buildPath();
  const pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 58 }, gardenLookP = new THREE.Vector3(-4.6, 0.5, 15.0);
  function poseAt(p, out = pose, path = pathCache) {
    const K = path.keys, n = K.length, P = path.P;
    let idx = n - 1;
    if (p <= K[0].p) idx = 0;
    else for (let i = 1; i < n; i++) if (p <= K[i].p) { idx = i - 1 + (p - K[i - 1].p) / (K[i].p - K[i - 1].p); break; }
    path.pos.getPoint(path.positionAt(idx), out.pos);
    path.look.getPoint(path.targetAt(idx), out.look);
    if (P) { const bw = sm(ramp(p, 0.14, 0.17)) * (1 - sm(ramp(p, 0.29, 0.325))); if (bw > 0) { out.pos.x -= 2.6 * bw; out.look.x -= 7.5 * bw; } }
    if (P) { const gp = sm(ramp(p, 0.335, 0.37)) * (1 - sm(ramp(p, 0.41, 0.44))); if (gp > 0) out.look.lerp(gardenLookP, gp * 0.6); }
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
  let H = null, houseUpdate = null, bloom = null, houseState = 'idle', dome = null, flora = null, astra = null, fire = null;
  const inGardenZ = (x, z) => z < 27.5;   // the garden (grows in behind the bloom front) rather than the inlet banks
  // the house is built in chunks: between its sections the browser gets the main thread back (the cave keeps drawing)
  const sections = (window.__houseSections = []);
  let secT = 0, secLabel = 'start', revealed = false;
  // loader progress: the house build reports its sections (about HOUSE_SECTIONS of them), then assets, then compiling
  const HOUSE_SECTIONS = LOW ? 64 : 64;
  let loadPhase = 0;
  let houseP = null, skyP = null;
  const progress = (f) => { PERF.progress = f; };
  const yieldTo = (label) => {
    const now = performance.now(); if (secT) sections.push([secLabel, Math.round(now - secT), Math.round(secT)]); secLabel = label;
    if (!revealed && loadPhase === 1) progress(0.06 + 0.44 * Math.min(1, sections.length / HOUSE_SECTIONS));
    // Yield between sections so scroll and chapter controls remain responsive.
    return new Promise((r) => { const go = () => { secT = performance.now(); r(); }; if (CAPTURE || !revealed) fastYield(go); else requestAnimationFrame(() => setTimeout(go, 22)); });
  };
  const HOST = { renderer, scene, root: houseRoot, camera, isMobile: LOW, eventTarget: document.createElement('div'), rig, birds: false, houseS: 0, yield: yieldTo,
    onMoods: (M) => rig.setMoods(M), expose: (o) => { H = o; }, setUpdate: (f) => { houseUpdate = f; },
    // the garden arrival (world/garden-arrival.js): the house world's ground follows its landform from z 10, ducks under
    // its ground mesh from z 11 and takes its garden colour, so there is one ground from the house to the water
    ground: (x, z, base) => (z <= 10 ? base : base + (bankHeight(x, z) - base) * sm(ramp(z, 10, 11))),
    headRows: LOW ? 72 : 144,
    headY: (x, z, y) => y - 0.6 * sm(ramp(z, GA.Z0, GA.Z0 + 0.5)) - 3 * sm(ramp(z, GA.Z0 + 0.5, GA.Z0 + 2.5)),
    groundColor: (col, wp, nW) => THREE.TSL.mix(col, arrival.gardenColor(wp, nW), THREE.TSL.smoothstep(9.0, 10.8, wp.z)),
    garden: { pathZ: 26.0, noGrass: (x, z) => z > GA.shoreZ(x) - 1.4 || bankHeight(x, z) < WL + 0.36 || (z > 27.4 && Math.abs(x - GA.pathX(z)) < 1.6) } };   // no lawn tufts through the landing and its pavers
  // the inlet banks get the same native planting as the garden (the house scene's planting engine), standing on the banks
  function plantBanks() {
    const P = H.planting, gf = P.groundFn;
    P.groundFn = (x, z) => (z > 25.5 && Math.abs(x) > 6 ? bankHeight(x, z) : gf(x, z));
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
      if (sp === 'ponga' || sp === 'kowhai') continue;   // the old stick kōwhai and paper tree ferns are out until they are rebuilt (13 Dec)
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
  // The camera's path is kept clear of planting: any plant whose bounds the eye would pass through (landscape or
  // portrait path, the whole journey after the cave) is not planted. At the build vantage (p 0.47 to 0.6) the eye stood
  // inside a garden tree, so the frame filled with giant red and yellow leaves (p 0.5) or went blank (p 0.56).
  function clearCorridor() {
    const eye = [], tmp = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0 };
    const sightline = [];
    for (const P of [false, true]) {
      const path = pathFor(P);
      for (let p = 0.12; p <= 0.9; p += 0.0015) {
        poseAt(p, tmp, path);
        eye.push(tmp.pos.clone());
        // Keep the approach to the house clear even when the lens just misses a tree.
        if (p >= 0.425 && p <= 0.655) {
          for (const fraction of [0.08, 0.18, 0.3, 0.45, 0.6]) {
            sightline.push(tmp.pos.clone().lerp(tmp.look, fraction));
          }
        }
      }
    }
    const m4 = new THREE.Matrix4(), box = new THREE.Box3(), zero = new THREE.Matrix4().makeScale(0, 0, 0), M = 0.35;
    let cut = 0;
    H.gardenGroup.updateMatrixWorld(true);
    H.gardenGroup.traverse((o) => {
      if (!o.isInstancedMesh || !o.count) return;
      const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
      let dirty = false;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4); box.copy(g.boundingBox).applyMatrix4(m4).applyMatrix4(o.matrixWorld);
        if (box.isEmpty() || box.max.y < 1.0) continue;   // ground covers and low plants sit below the eye
        box.expandByScalar(M);
        if (eye.some((e) => box.containsPoint(e))) { o.setMatrixAt(i, zero); dirty = true; cut++; }
      }
      if (dirty) o.instanceMatrix.needsUpdate = true;
    });
    stats.corridorCut = cut;
    if (flora) stats.floraCut = flora.clearCorridor(eye.concat(sightline), 0.95);
    if (astra) stats.astraCut = astra.clearCorridor(eye.concat(sightline), 0.95);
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
    // [I1] the pavilion's furniture comes from Astra's House studio (world/interior.js: lounge, honed-stone island
    // counter, bentwood stools). Franklin is not loaded: Kate, 13 Dec, "the dog isn't rigged correctly".
    H.ensureFranklinLoaded = () => Promise.resolve();
    await yieldTo('interior furniture');
    try { const IN = await import(`./world/interior.js?v=${V}`); stats.interior = await IN.furnish({ H, yieldTo, low: LOW }); }
    catch (e) { console.warn('showcase: interior furniture', e); stats.interiorErr = String(e && e.message || e); }
    // [I2] a real wood fire in the fireplace (world/fire.js): the house kit's flames were drawn inside a closed box
    try { const FI = await import(`./world/fire.js?v=${V}`); fire = FI.buildFire({ H }); stats.fire = fire.stats; }
    catch (e) { console.warn('showcase: fire', e); stats.fireErr = String(e && e.message || e); }
    await yieldTo('bank planting'); plantBanks();
    // the real planting (world/flora-real.js) takes these species over from the house scene's planting engine
    await yieldTo('real planting');
    flora = createFlora({ rig, low: LOW });
    // a crown may not reach into the house (a tree behind it showed through the glass as flowers in the kitchen)
    const hb = new THREE.Box3().setFromObject(H.pav).expandByScalar(0.4);
    stats.houseBox = [hb.min.x, hb.max.x, hb.min.z, hb.max.z].map((v) => +v.toFixed(1));
    stats.floraPlants = flora.takeOver(H.planting, ['pohutukawa'], { grows: (x, z) => z < 27.5,
      keepOut: (x, z, r) => x + r * 0.8 > hb.min.x && x - r * 0.8 < hb.max.x && z + r * 0.8 > hb.min.z && z - r * 0.8 < hb.max.z });
    // Astra's planting (world/astra-flora.js: the Garden & pool studio's own plants, imported from shared/garden) takes
    // over the cabbage trees, flax, toetoe, sedges and hebes, here from the house scene's planting engine and below from
    // the sandbox beds. If her modules cannot load, the old planting simply stays.
    await yieldTo('astra planting');
    try {
      const { createAstraFlora } = await import(`./world/astra-flora.js?v=${V}`);
      const a = createAstraFlora({ rig, low: LOW }); a.setHouseBox(hb, (x, z) => H.planting.groundFn(x, z));
      stats.astraPlanting = a.adoptPlanting(H.planting, { nikau: ['nikau', 4.75], tikouka: ['ti', 4.2], harakeke: ['harakeke', 1.9], toetoe: ['toetoe', 2.5], carex_testacea: ['sedge', 0.5], hebe: ['hebe', 0.95], koromiko: ['hebe', 0.72],
        ponga: ['mamaku', 3.6], oioi: ['sedge', 0.6] });
      astra = a;
    } catch (e) { console.warn('showcase: astra planting', e); }
    // the old stick kōwhai leave altogether; the tree ferns stay only where Astra's mamaku took them over
    stats.floraRetired = flora.retire(H.planting, astra ? ['kowhai'] : ['kowhai', 'ponga']);
    H.planting.syncInstances();
    if (CAPTURE) window.__realTrees = flora;
    await yieldTo('garden arrival planting');
    stats.arrival = GA.plantArrival({ group: H.gardenGroup, groundFn: H.groundHeight, rig, low: LOW });
    if (astra) stats.astraSandbox = astra.adoptSandbox(H.gardenGroup, { nikau: ['nikau', 1.22], 'ti-kouka': ['ti', 1.4], harakeke: ['harakeke', 1.1], toetoe: ['toetoe', 1.2], carex: ['sedge', 1.0], oioi: ['sedge', 1.1], 'red-tussock': ['sedge', 1.15], hebe: ['hebe', 1.0],
      kowhai: null });   // the stick kōwhai leave the beds; the low flowering drifts stay until Astra's equivalents are as dense
    H.gardenGroup.traverse((o) => { if (o.isInstancedMesh && /^sandbox-/.test(o.name)) arrivalMeshes.push(o); });
    await yieldTo('camera corridor'); clearCorridor();
    await yieldTo('planting budget');
    bloom = await makeBloom(H.gardenGroup, { width: 7, inGarden: (x, z) => z < 27.5, low: true, yieldTo });
    H.gardenGroup.add(flora.group); flora.shadowsFrom(scene);
    if (astra) { H.gardenGroup.add(astra.group); astra.shadowsFrom(scene); if (CAPTURE) window.__astraFlora = astra; }
    stats.leanPasses = flora.leanPasses(H.planting, H.gardenGroup);   // low planting stays out of the mirror and the shadow pass   // after the bloom is set up: these plants keep their own levels of detail
    // Skip compileAsync: on WebGL2 (forceWebGL: true) it runs synchronously on the main thread and stalls scroll
    await yieldTo('done');
    houseState = 'ready';
    stats.houseMs = Math.round(performance.now() - t0); stats.bloom = bloom.stats();
    if (revealed) request();
  }

  // [I1] the wall aquarium is a planted tank with no fish (Kate, 13 Dec: "funny fake little fish"; a fake fish is worse
  // than none). Its school is taken out before the warm-up, so its three fish materials are never compiled.
  async function plantTank() {
    const school = H?.archWallsGroup.getObjectByName('amano-school');
    if (school?.parent) { school.parent.remove(school); stats.fishRemoved = true; }
    if (!H) return;
    try {
      const { understory } = await import(`./world/aquascape.js?v=${V}`);
      stats.tank = understory(H.archWallsGroup, LOW);
    } catch (error) { console.warn('showcase: using base planting', error); }
  }

  // ---- the stars (lab Matariki sky data and code), loaded during the house chapters
  let sky = null, skyState = 'idle';
  async function loadSky() {
    if (skyState !== 'idle') return; skyState = 'loading';
    try {
      const mod = await import(`./world/sky.js?v=${V}`);
      sky = await mod.buildSky({ THREE, low: LOW, rig, renderer });
      scene.add(sky.group);
      skyState = 'ready'; if (revealed) request();
    } catch (e) { console.warn('sky:', e); skyState = 'failed'; }
  }

  // ---- one fixed set of lights for the whole journey
  // three builds a material's shader for the exact set of lights it is drawn with. The house world's lights live in
  // groups that come and go (the house, the build stages, the fire, the lamp, the aquarium), so each time one appeared
  // or disappeared every lit material in view was rebuilt and relinked: the mid-scroll freezes. Here the sun, sky and rim
  // move to the scene root (their old parent sits at the origin, so nothing moves), and every other light is mirrored by
  // a stand-in at the root that copies its colour, reach and world position each frame and goes dark (intensity 0, not
  // hidden) whenever the original's group is hidden. The originals are taken off the camera's layer so three never
  // counts them. Same light on screen; one shader per material for the whole scroll.
  const lightPins = [];
  let houseLights = [];
  function pinLights() {
    const found = []; scene.traverse((o) => { if (o.isLight) found.push(o); });
    for (const L of found) {
      if (L.parent === scene) continue;
      if (L.parent === houseRoot && (L.isDirectionalLight || L.isHemisphereLight)) { scene.add(L); houseLights.push(L); continue; }
      const P = L.isPointLight ? new THREE.PointLight() : L.isSpotLight ? new THREE.SpotLight() : null;
      if (!P) continue;
      P.name = 'pin:' + (L.name || L.type); P.castShadow = false;
      L.layers.disableAll();
      scene.add(P); lightPins.push([L, P]);
    }
    stats.lightPins = lightPins.length; stats.rootLights = houseLights.length;
    if (H) shadowPolicy.attach(H.sunLight);   // [S1] world/light.js
    if (H) mirrorSkip = [H.yacht.root, H.ocean];
  }
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  function syncLights() {
    for (const [L, P] of lightPins) {
      L.getWorldPosition(P.position);
      P.color.copy(L.color); P.distance = L.distance; P.decay = L.decay;
      P.intensity = shown(L) ? L.intensity : 0;
    }
    if (!houseRoot.visible) for (const L of houseLights) L.intensity = 0;   // the house world's sun is not up in the cave
  }

  // ---- everything that loads, loaded, before the reveal (texture images included: an upload is a stall too)
  let pendingTex = 0;
  { const M = THREE.DefaultLoadingManager, s0 = M.onStart, p0 = M.onProgress, l0 = M.onLoad;
    M.onProgress = (u, a, b) => { pendingTex = b - a; if (p0) p0(u, a, b); };
    M.onStart = (u, a, b) => { pendingTex = b - a; if (s0) s0(u, a, b); };
    M.onLoad = () => { pendingTex = 0; if (l0) l0(); }; }
  const settle = async (maxMs) => { const t = performance.now(); while (pendingTex > 0 && performance.now() - t < maxMs) await new Promise((r) => setTimeout(r, 30)); };

  // ---- phones: no texture larger than 1024 px on a side (before anything is uploaded). The drawing buffer at 2x costs
  // phones about 35 MB more than at 1x; halving the few 2048 px textures gives that back (52 MB of textures -> ~20 MB).
  function capTextures(max) {
    const seen = new Set(); let n = 0;
    scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const t of Object.values(m)) {
      if (!t || !t.isTexture || seen.has(t) || t.isDataTexture || t.isCompressedTexture) continue; seen.add(t);
      const im = t.image, w = im && im.width, h = im && im.height;
      if (!w || !h || Math.max(w, h) <= max || !(im instanceof HTMLImageElement || im instanceof HTMLCanvasElement || (globalThis.ImageBitmap && im instanceof ImageBitmap))) continue;
      const k = max / Math.max(w, h), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; n++;
    } });
    return n;
  }

  // ---- warm-up, in two parts
  // Before the reveal only the opening (the cave, the inlet, the shore, the sky and headlands seen through the mouth) is
  // compiled: each pass hands three a slice of the scene (everything else hidden for that moment), so no task builds more
  // than about 40 ms of shaders, and three links them with KHR_parallel_shader_compile where the browser has it. Then the
  // opening is drawn once into a 1x1 corner of the still-hidden canvas so its textures and buffers are on the GPU.
  // [S1, water helper] After the reveal the rest of the journey is compiled in the background a slice at a time, straight
  // after each drawn frame, WHETHER OR NOT the visitor is scrolling (it used to wait for idle moments, so anyone who kept
  // scrolling or jumped ahead met everything uncompiled: 53 programs built in one frame at p 0.165, a 2.7 s freeze on
  // Kate's M5). The slices are small while a finger is on the page and larger when it is idle. The groups that come
  // after the cave (garden and bank planting, pavilion, harbour, yacht) are compiled first, in that order, and each is
  // switched on only once its own shaders are linked (render(), warmG): someone who outruns the warm-up sees a group
  // arrive a moment late instead of a frozen page. When all is compiled and the page is idle, each chapter is drawn
  // once into a 1x1 corner (and the real frame redrawn in the same task, so nothing flashes) to upload its buffers.
  const WARM_P = [0.16, 0.26, 0.38, 0.5, 0.62, 0.7, 0.76, 0.84, 0.88, 0.93, 0.97, 1];
  const isR = (o) => (o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.material;
  const compiled = new WeakSet();
  let inWarm = false, bgDone = false, bgDrawn = false, bg = { done: 0, total: 0 };
  function openingItems() {
    const roots = [cave.group, inlet.group, arrival.ground, mouthGlow.a, mouthGlow.b];
    if (H) for (const c of houseRoot.children) if (c !== H.gardenGroup && c !== H.pav && c !== H.yacht.root && c !== H.ocean) roots.push(c);
    const out = []; for (const r of roots) r.traverse((o) => { if (isR(o)) out.push(o); }); return out;
  }
  async function warmUp() { inWarm = true; try { await warmOpening(); } finally { inWarm = false; } }
  async function warmOpening() {
    const t0 = performance.now(), prog0 = PERF.programs;
    const keep = [], items = openingItems();
    scene.traverse((o) => { keep.push([o, o.visible, o.frustumCulled]); o.visible = true; });
    scene.traverse((o) => { if (isR(o)) { o.frustumCulled = false; o.visible = false; } });
    syncLights();
    const pending = [];
    let i = 0, per = LOW ? 3 : 6;
    while (i < items.length) {
      const chunk = items.slice(i, i + per);
      for (const o of chunk) { o.visible = true; compiled.add(o); }
      const t = performance.now();
      pending.push(renderer.compileAsync(scene, camera).catch(() => {}));
      const ms = performance.now() - t;
      for (const o of chunk) o.visible = false;
      i += chunk.length;
      per = Math.max(1, Math.min(32, Math.round(per * (ms > 40 ? 0.6 : ms < 12 ? 1.6 : 1))));
      progress(0.56 + 0.34 * (i / items.length));
      await new Promise(fastYield);
    }
    await Promise.all(pending);
    for (const [o, v, f] of keep) { o.visible = v; o.frustumCulled = f; }

    stats.openingItems = items.length; stats.compileMs = Math.round(performance.now() - t0); stats.compilePrograms = PERF.programs - prog0;
    const cull = []; scene.traverse((o) => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
    renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.setViewport(0, 0, 1, 1);
    for (const [k, pw] of [0, 0.06, 0.11].entries()) { render(pw, 1 / 60, true); progress(0.9 + 0.1 * (k + 1) / 3); await new Promise(fastYield); }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
    for (const o of cull) o.frustumCulled = true;
    if (renderer.waitForGPU) { try { await renderer.waitForGPU(); } catch { /* not on every backend */ } }
    PERF.warmMs = Math.round(performance.now() - t0);
  }
  // background warm-up after the reveal [S1]
  let lastInput = 0;
  for (const ev of ['wheel', 'touchstart', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true });
  const calm = () => performance.now() - lastInput > 400 && Math.abs(scrollY - ys) < 1;
  const idle = () => new Promise((r) => { const go = () => (calm() ? r() : setTimeout(() => wait(), 120)); const wait = () => (globalThis.requestIdleCallback ? requestIdleCallback(go, { timeout: 600 }) : setTimeout(go, 50)); wait(); });
  // which of the later groups have their shaders linked (render() shows a group only once it has)
  const warmG = { garden: false, pav: false, ocean: false, yacht: false };
  let warmWant = false;   // render(): a group the visitor should be seeing is still waiting, so the slices get bigger
  // the next slice: straight after a drawn frame (a hidden tab has no frames, so a timer backs it up)
  const slot = () => new Promise((r) => {
    if (CAPTURE) { fastYield(r); return; }
    let done = false; const go = () => { if (!done) { done = true; r(); } };
    requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 300);
  });
  async function bgWarm() {
    const t0 = performance.now(), prog0 = PERF.programs;
    const all = []; scene.traverse((o) => { if (isR(o)) all.push(o); });
    const queue = [];
    if (H) for (const [key, root] of [['garden', H.gardenGroup], ['pav', H.pav], ['ocean', H.ocean], ['yacht', H.yacht.root]]) {
      const list = []; root.traverse((o) => { if (isR(o) && !compiled.has(o)) { compiled.add(o); list.push(o); } });
      queue.push([key, list]);
    }
    queue.push([null, all.filter((o) => !compiled.has(o))]);
    bg.total = queue.reduce((n, q) => n + q[1].length, 0);
    const groupsDone = [];
    let per = LOW ? 1 : 2;
    for (const [key, list] of queue) {
      const pending = [];
      for (let i = 0; i < list.length;) {
        await slot();
        // time allowed after this frame: generous when the page is idle or a group is overdue, small under a moving
        // finger. A single material can still exceed the budget.
        const tS = performance.now(), T = CAPTURE ? 80 : calm() ? (warmWant ? 22 : 16) : (warmWant ? 6 : 4);
        let ms = 0;
        do {
          // only this slice drawable, its shaders built, everything put back before the next frame
          const chunk = list.slice(i, i + per), keep = all.map((o) => [o, o.visible, o.frustumCulled]), anc = [];
          for (const o of all) o.visible = false;
          for (const o of chunk) { o.visible = true; o.frustumCulled = false; for (let a = o.parent; a; a = a.parent) if (!a.visible) { anc.push(a); a.visible = true; } }
          const t = performance.now();
          pending.push(renderer.compileAsync(scene, camera).catch(() => {}));
          ms = performance.now() - t;
          for (const [o, v, f] of keep) { o.visible = v; o.frustumCulled = f; }
          for (const a of anc) a.visible = false;
          i += chunk.length; bg.done += chunk.length;
          per = Math.max(1, Math.min(12, Math.round(per * (ms > T * 0.5 ? 0.5 : ms < T * 0.15 ? 1.5 : 1))));
        } while (i < list.length && performance.now() - tS + ms < T);
        PERF.warmSliceMax = Math.max(PERF.warmSliceMax || 0, Math.round(performance.now() - tS));
      }
      groupsDone.push(Promise.all(pending).then(() => { if (key) { warmG[key] = true; shadowPolicy.kick(); stats['warm_' + key] = Math.round(performance.now() - t0); request(); } }));
    }
    await Promise.all(groupsDone);
    bgDone = true; PERF.programsAtWarm = PERF.programs;
    stats.bgCompileMs = Math.round(performance.now() - t0); stats.bgPrograms = PERF.programs - prog0;
    request();
    // each chapter drawn once into a 1x1 corner, then the real frame redrawn in the same task (idle moments only)
    for (const pw of WARM_P) {
      await idle();
      const cull = []; scene.traverse((o) => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
      renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.setViewport(0, 0, 1, 1);
      render(pw, 0, true);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
      for (const o of cull) o.frustumCulled = true;
      render(clamp(ys / trackMax()), 0, true);
    }
    bgDrawn = true; stats.bgMs = Math.round(performance.now() - t0); stats.bgDrawPrograms = PERF.programs - PERF.programsAtWarm;
    request();
  }

  // ---- per frame
  const stats = { frames: 0, arrivalGroundTris: arrival.tris };
  window.__showcaseStats = stats;
  const DAYGLOW = new THREE.Color(0.74, 0.82, 0.86), BLACK = new THREE.Color(0, 0, 0);
  // Clickable 3D tools + Live Garden Painting right on the 3D hillside
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), tip = $('canvas-tip'), paintBtn = $('paint-toggle');
  const PAINT_SP = ['harakeke', 'toetoe', 'rengarenga', 'nikau', 'carex_testacea', 'pohutukawa'];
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
    shadowPolicy.kick();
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
    const hit = findShowcaseHit(ev);
    if (hit?.path) {
      const path = hit.path.includes('yacht') ? '/architecture/yacht/?hero=1' : '/nz-planting-studio/garden-pool/?view=pool';
      window.open('https://lab.assembl.co.nz' + path, '_blank', 'noopener');
    }
  });
  const lookC = new THREE.Vector3(), camLocal = new THREE.Vector3(), puntPose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0 }, fwd = new THREE.Vector3();
  let ys = scrollY, lastT = performance.now(), firstFrame = false, clockT = 0;
  const NIGHT_VOID = new THREE.Color(0x02040a);
  // Direct beat jump: bypasses smooth-scroll cave-mouth stalls and ensures the pavilion loads immediately
  jumpToBeat = (b) => {
    const top = destination(b);
    window.scrollTo({ top, behavior: 'auto' });
    ys = top;
    if (!revealed) return; // The poster follows native scroll until warm-up finishes.
    // One background build owns all chapter changes, including fast jumps.
    request();
  };
  function render(p, dt, warm = false) {
    clockT += dt;
    // camera
    poseAt(p);
    let flying = false;
    if (sky && p > 0.862) {
      // as the camera tilts up over the harbour it settles on Matariki, low in the east-north-east
      const w = sm(ramp(p, 0.866, 0.9)); sky.lookAtCluster(pose.pos, lookC); pose.look.lerp(lookC, w * 0.92);
      // and the lens lengthens onto it, as a photographer would: the cluster reads as Matariki, not a smudge of dots
      pose.fov += ((portrait() ? 44 : 32) - pose.fov) * w;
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
      scene.fog.density = rig.cur.fogD + (0.0045 - rig.cur.fogD) * (1 - sm(ramp(p, 0.06, 0.125)));
      scene.fog.color.lerp(DAYGLOW, (1 - sm(ramp(p, 0.085, 0.125))) * 0.18);
    }
    // Keep sky/fog background until the house sky dome is visible (never flash a black sky outside the cave mouth)
    const inFlightVoid = flying && p > 0.918;
    const skyLive = houseState === 'ready' && !inFlightVoid;
    scene.background.copy(skyLive ? BLACK : (inFlightVoid ? NIGHT_VOID : scene.fog.color));

    // cave and inlet
    const inCave = 1 - ramp(p, 0.125, 0.155);
    cave.group.visible = p < 0.36;
    if (LOW && !warm && !cave.freed && !cave.pending && p > 0.5) freeCave();
    else if (LOW && !warm && cave.freed && p < 0.47) rebuildCaveAhead();
    cave.mirror.visible = p < 0.16;
    mouthGlow.k.value = 0.26 * (1 - sm(ramp(p, 0.07, 0.115))); mouthGlow.col.value.copy(rig.cur.haze);
    mouthGlow.a.visible = mouthGlow.b.visible = p < 0.12;
    cave.real.visible = p < 0.24;
    if (cave.pending || cave.freed) cave.real.visible = cave.mirror.visible = false;
    toCave(camera.position, camLocal); cave.U.cam.value.copy(camLocal);
    cave.U.day.value.copy(rig.cur.haze).multiplyScalar(1.15);
    cave.U.dayK.value = 1.0; cave.U.gain.value = 2.45;
    cave.U.px.value = (innerHeight * dpr) / 1000 * (60 / camera.fov) * (portrait() ? 1.5 : 1);
    cave.U.cap.value = 5.5 * dpr; cave.U.dpr.value = dpr;
    inlet.group.visible = p < 0.47;
    if (inlet.water) inlet.water.visible = p < 0.47;
    inlet.update({ camera, scene, p, inCave, mirrorSkip });   // also turns the water's mirror on only while the open water is in view
    inlet.uMist.value = ramp(p, 0.1, 0.135) * (1 - ramp(p, 0.3, 0.42)) * (1 - ramp(t, 1.6, 2.2) * 0.8);
    poseAt(Math.min(p, 0.328), puntPose);
    fwd.set(puntPose.look.x - puntPose.pos.x, 0, puntPose.look.z - puntPose.pos.z).normalize();
    cave.punt.position.set(puntPose.pos.x, WL + (reduced ? 0 : Math.sin(clockT * 0.6) * 0.016), puntPose.pos.z).addScaledVector(fwd, 0.15);
    cave.punt.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0);
    cave.punt.visible = false;
    toCave(cave.punt.position, cave.punt_u.uPuntWorld.value);
    cave.punt_u.uOut.value = 1 - inCave;
    cave.punt_u.uSun.value.copy(rig.cur.sun); cave.punt_u.uSunCol.value.copy(rig.cur.sunCol).multiplyScalar(Math.min(1, rig.cur.sunInt / 2.5)); cave.punt_u.uSky.value.copy(rig.cur.hemiSky).multiplyScalar(rig.cur.hemiInt * 0.8);

    // the house world: stagger sub-group reveals across all devices so shader compiles never cluster on one frame
    if (houseState === 'ready') {
      HOST.houseS = houseS(p);
      // the whole world is compiled before the reveal, so it is simply there: deep in the cave the mouth opens onto the
      // real dawn inlet, sky and headlands (it was a flat fog-coloured cut-out, the white blob at p 0.06)
      houseRoot.visible = !inFlightVoid;
      arrival.ground.visible = !inFlightVoid;
      if (dome) dome.visible = !inFlightVoid;
      H.headland.visible = true;
      // [S1] each later group is shown only once its own shaders are linked (bgWarm): no first-sight compile mid-scroll
      const gW = warmG.garden, pW = warmG.pav, oW = warmG.ocean, yW = warmG.yacht;
      H.gardenGroup.visible = gW && p > 0.04 && !(p > 0.735 && p < 0.814);
      H.ocean.visible = oW && p > 0.1;   // the harbour beyond the house: from the cave it only showed through gaps under the mirror water
      H.pav.visible = pW && p > 0.04;
      H.yacht.root.visible = yW && p > 0.04;
      if (!warm) warmWant = p > 0.1 && !(gW && pW && oW && yW);
      if (houseUpdate) houseUpdate();
      if (fire && fire.tick) fire.tick(clockT, camera);   // [I2] after the house kit's own light flicker, before syncLights
      bloom.update((LOW ? bloomFrontLow : bloomFront)(p), camera);
      flora.update({ camera, dt, front: (LOW ? bloomFrontLow : bloomFront)(p) });
      if (astra) astra.update({ camera, dt, front: (LOW ? bloomFrontLow : bloomFront)(p), grows: inGardenZ });
      if (LOW && p > 0.47 && p < 0.83) for (const m of arrivalMeshes) m.visible = false;
      if (p > 0.45) H.ensureAquariumLoaded();
      if (p > 0.48) H.ensureFranklinLoaded();
    }
    if (sky) sky.update(p, camera, rig, { dpr, flying });

    syncLights();
    // [S1] the sun's shadow map: redrawn when the sun, the build, the garden front or the shown groups change (light.js)
    if (houseState === 'ready' && H && !LOW) {
      // (the garden front only matters once it is inside the shadow map's 18 m around the house)
      const sigS = `${HOST.houseS.toFixed(3)}|${Math.round(Math.min(20, bloomFront(p)))}|${+H.gardenGroup.visible}${+H.pav.visible}${+H.yacht.root.visible}${p > 0.45 ? 1 : 0}`;
      if (warm) shadowPolicy.kick(1);
      shadowPolicy.update(sigS, !calm(), warm || !(inlet.mirror && inlet.mirror.due));
    }
    const prog0 = PERF.programs;
    renderer.render(scene, camera);
    if (!warm && revealed) PERF.sightPrograms += PERF.programs - prog0;   // programs built because something was drawn uncompiled
    if (warm) return;
    stats.frames++;
    if (QS.has('stats') || PERF.on) { stats.calls = renderer.info.render.drawCalls; stats.triangles = renderer.info.render.triangles; stats.points = renderer.info.render.points; }
    if (!firstFrame) {
      firstFrame = true; window.__showcaseFirstFrameT = performance.now();
      requestAnimationFrame(() => {
        intro?.end();
        onFirstFrame?.();
        if (!previewing) document.documentElement.classList.add('live');
      });
    }
  }

  let queued = false, resting = false; const perf = { n: 0, t: 0, good: 0 };
  function setDpr(v) { if (v === dpr) return; dpr = v; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); stats.dpr = dpr; }
  function tick(now) {
    queued = false;
    const raw = resting ? 1000 / 60 : now - lastT;
    const dt = Math.min(0.1, Math.max(0.001, raw / 1000));
    lastT = now; resting = false;
    const target = scrollY;
    ys = reduced || CAPTURE ? target : followScroll(ys, target, dt);
    const p = clamp(ys / trackMax());
    // Decide ownership using this frame. Resume drawing on the very first
    // uncovered frame, including on a fast reversal through a chapter.
    updateDOM(p);
    // While later scenes build, let native scroll and the chapter picker
    // select their own poster. Never paint an empty house or half a sky.
    const waiting = !CAPTURE && p > 0.12 && (!warmG.pav || !warmG.garden ||
      !warmG.ocean || !warmG.yacht || (p > 0.85 && skyState !== 'ready'));
    if (waiting) {
      warmWant = true;
      if (!previewing) {
        previewing = true;
        document.documentElement.classList.remove('live');
      }
      preview();
      resting = ys === target;
      if (!document.hidden && !resting) request();
      return;
    }
    if (previewing) {
      previewing = false;
      if (firstFrame) document.documentElement.classList.add('live');
    }
    if (TOOLS.paused && firstFrame) {
      perf.n = 0; perf.t = 0;
      resting = ys === target;
      if (!CAPTURE && !document.hidden && !resting) request();
      return;
    }
    if (raw > 100) { PERF.stalls++; PERF.worstStall = Math.max(PERF.worstStall, Math.round(raw)); }
    PERF.frames.push([now, raw]); while (PERF.frames.length && PERF.frames[0][0] < now - 2000) PERF.frames.shift();
    // sustained slow frames step the drawing resolution down a notch; frames that overlap a long task or a stall
    // (anything over 100 ms, or within half a second of a long task) do not count; good stretches step it back up
    const lastLong = LONG.length ? LONG[LONG.length - 1].t + LONG[LONG.length - 1].ms : -1e9;
    if (bgDone && now - PERF.revealT > 1500 && raw < 100 && now - lastLong > 500) {   // [S1] not while the warm-up is still compiling
      perf.n++; perf.t += raw;
      if (perf.n >= 90) {
        const avg = perf.t / perf.n;
        if (avg > 30 && dpr > DPR_MIN) { setDpr(Math.max(DPR_MIN, Math.round((dpr - 0.25) * 100) / 100)); perf.good = 0; }
        else if (avg < 19 && dpr < DPR_MAX) { if (++perf.good >= 3) { setDpr(Math.min(DPR_MAX, Math.round((dpr + 0.25) * 100) / 100)); perf.good = 0; } }
        else perf.good = 0;
        perf.n = 0; perf.t = 0;
      }
    }
    // [S1] the last scroll, for the ?perf box: its longest frame, its average frame and any program built on first sight
    { const S = PERF.scroll, moving = !calm();
      if (moving && !S.on) { S.on = true; S.worst = 0; S.n = 0; S.t = 0; S.prog0 = PERF.sightPrograms; }
      else if (moving) { S.worst = Math.max(S.worst, raw); S.n++; S.t += raw; }
      else if (S.on) { S.on = false; if (S.n > 2) S.last = { worstMs: Math.round(S.worst), avgMs: Math.round(S.t / S.n * 10) / 10, frames: S.n, programs: PERF.sightPrograms - S.prog0 }; } }
    render(p, dt);
    if (!CAPTURE && !document.hidden) request();
  }
  function request() { if (!queued && !CAPTURE) { queued = true; requestAnimationFrame(tick); } }
  // Mobile browser chrome changes height many times during one swipe.
  // Resize the buffer once after it settles, rebuilding the path only on rotation.
  let resizeTimer;
  addEventListener('resize', () => {
    if (!revealed) return;
    clearTimeout(resizeTimer);
    const resize = () => {
      renderer.setSize(innerWidth, innerHeight, false);
      if (pathCache.P !== portrait()) buildPath();
      request();
    };
    if (coarse) resizeTimer = setTimeout(resize, 140);
    else resize();
  });
  addEventListener('scroll', () => { if (revealed) request(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (revealed) request(); });

  // ---- the performance readout (?perf), also window.__showcasePerf for checks and screenshots on Kate's own devices
  PERF.on = QS.has('perf');
  const perfSnap = () => {
    const now = performance.now(), fr = PERF.frames.filter(([t]) => t > now - 2000);
    const fps = fr.length > 1 ? (fr.length - 1) / ((fr[fr.length - 1][0] - fr[0][0]) / 1000) : 0;
    const after = LONG.filter((l) => PERF.revealT && l.t >= PERF.revealT);
    const cv = renderer.domElement;
    return { ready: revealed, quality: LOW ? 'low' : 'high', fps: Math.round(fps), worstFrameMs: Math.round(Math.max(0, ...fr.slice(1).map((f) => f[1]))),
      longTasks: after.length, longestTaskMs: Math.max(0, ...after.map((l) => l.ms)), stalls: PERF.stalls, worstStallMs: PERF.worstStall,
      drawCalls: renderer.info.render.drawCalls, renderCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points,
      programs: PERF.programs, programsAfterReveal: revealed ? PERF.programs - PERF.programsAtReveal : 0, programsOnSight: PERF.sightPrograms, lastScroll: PERF.scroll.last, shadowDrawn: shadowPolicy.stats.drawn, shadowKept: shadowPolicy.stats.kept, mirror: inlet.mirror ? { ...inlet.mirror.state } : null, warmSliceMaxMs: PERF.warmSliceMax || 0, warmed: bgDone ? 'all' : `${bg.done}/${bg.total}`, programsAfterWarm: bgDone ? PERF.programs - PERF.programsAtWarm : null, warmUpMs: PERF.warmMs, revealAtMs: Math.round(PERF.revealT),
      dpr, screenDpr: devicePixelRatio, canvas: `${cv.width}x${cv.height}`, css: `${innerWidth}x${innerHeight}`, p: +clamp(ys / trackMax()).toFixed(3), progress: PERF.progress };
  };
  // estimated GPU memory (MB): textures (with mips), vertex and index buffers, the shadow map and the drawing buffer
  function memEstimate() {
    const tex = new Set(), geo = new Set();
    const addTex = (t) => { if (t && t.isTexture) tex.add(t); };
    scene.traverse((o) => { if (o.geometry) geo.add(o.geometry); for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) addTex(v); });
    addTex(scene.environment);
    let tb = 0; const top = [];
    for (const t of tex) { const im = t.image; const w = (im && (im.width || im.videoWidth)) || 0, h = (im && (im.height || im.videoHeight)) || 0; const bpp = t.type === THREE.FloatType ? 16 : t.type === THREE.HalfFloatType ? 8 : 4; const b = w * h * bpp * (t.generateMipmaps !== false ? 1.33 : 1); tb += b; top.push([Math.round(b / 1048576), `${w}x${h}`, (im && im.constructor && im.constructor.name) || '?', t.isDataTexture ? 'data' : '']); }
    top.sort((a, b) => b[0] - a[0]);
    let gb = 0; const seen = new Set();
    for (const g of geo) { for (const a of [...Object.values(g.attributes), g.index].filter(Boolean)) { const arr = a.array || (a.data && a.data.array); if (arr && !seen.has(arr)) { seen.add(arr); gb += arr.byteLength; } } }
    scene.traverse((o) => { if (o.isInstancedMesh && !seen.has(o.instanceMatrix.array)) { seen.add(o.instanceMatrix.array); gb += o.instanceMatrix.array.byteLength; } });
    const cv = renderer.domElement, px = cv.width * cv.height, fb = px * (4 + 4) * 4 + px * 4;   // 4x MSAA colour + depth, resolved colour
    const sh = renderer.shadowMap.enabled ? 2048 * 2048 * 4 : 0;
    const mb = (x) => Math.round(x / 1048576);
    return { texturesMB: mb(tb), textures: tex.size, buffersMB: mb(gb), shadowMB: mb(sh), drawingBufferMB: mb(fb), totalMB: mb(tb + gb + sh + fb), topTextures: top.slice(0, 8) };
  }
  window.__showcasePerf = { get ready() { return revealed; }, snapshot: perfSnap, stats, mem: memEstimate };
  if (PERF.on) {
    const box = document.createElement('pre'); box.className = 'perf-box mono'; document.body.appendChild(box);
    setInterval(() => {
      const s = perfSnap();
      box.textContent = s.ready
        ? `${s.fps} fps · worst ${s.worstFrameMs} ms (2 s)\nlong tasks ${s.longTasks} · longest ${s.longestTaskMs} ms · stalls ${s.stalls}\ncalls ${s.drawCalls} · tris ${(s.triangles / 1e6).toFixed(2)} M\nprograms ${s.programs} · warm ${s.warmed}${s.programsAfterWarm !== null ? ` (+${s.programsAfterWarm} since)` : ''}\nbuilt on first sight ${s.programsOnSight} (want 0)\nlast scroll: ${s.lastScroll ? `worst frame ${s.lastScroll.worstMs} ms · avg ${s.lastScroll.avgMs} ms · ${s.lastScroll.frames} frames · +${s.lastScroll.programs} programs` : 'none yet'}\nshadow redraws ${s.shadowDrawn} of ${s.shadowDrawn + s.shadowKept} frames\ndpr ${s.dpr} of ${s.screenDpr} · ${s.canvas} · ${s.quality}\nwarm-up ${s.warmUpMs} ms · reveal ${s.revealAtMs} ms · p ${s.p}`
        : `loading ${Math.round((s.progress || 0) * 100)}% · programs ${s.programs}`;
    }, 250);
  }

  // capture harness (?capture): the page renders only when asked, at an exact scroll position
  if (CAPTURE) {
    window.__showcase = {
      async at(p, frames = 2) {
        window.scrollTo(0, Math.round(p * trackMax()));
        ys = scrollY; const pp = clamp(ys / trackMax());
        updateDOM(pp);
        for (let i = 0; i < frames; i++) render(pp, 1 / 30);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return { p: pp, tod: rig.tod, house: houseState, sky: skyState, calls: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles, dpr };
      },
      async loadAll() { await loadHouse(); await loadSky(); return { house: houseState, sky: skyState, houseMs: stats.houseMs, bloom: stats.bloom }; },
      stats,
      mem: () => memEstimate(),
      _dbg: { renderer, scene, camera, THREE, get H() { return H; }, get fire() { return fire; } },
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
  }

  // Capture mode prepares every chapter. Visitors see the living cave first.
  const reveal = (why) => {
    if (revealed) return;
    previewing = false;
    removeEventListener('scroll', preview);
    removeEventListener('resize', preview);
    renderer.setSize(innerWidth, innerHeight, false); buildPath();
    revealed = true; PERF.revealT = performance.now(); PERF.programsAtReveal = PERF.programs;
    stats.revealMs = Math.round(PERF.revealT); stats.revealWhy = why;
    ys = scrollY;
    if (CAPTURE) {
      updateDOM(clamp(scrollY / trackMax()));
      render(clamp(scrollY / trackMax()), 0.016);
    } else request();
    PERF.progress = 1;
  };
  progress(0.02);
  const tLoad = performance.now();
  loadPhase = 1;
  const loadHouseOnce = () => houseP || (houseP = loadHouse()), loadSkyOnce = () => skyP || (skyP = loadSky());
  if (!CAPTURE) {
    // Slice compilation of the cave only. No later asset is on the path
    // from the first light draw to the first complete cave frame.
    await warmUp();
    reveal('cave');
    // Issue two actual opening draws before assigning any time to the
    // pavilion. A jump to a later chapter can skip the opening entirely.
    await slot(); await slot();
    stats.backgroundAt = Math.round(performance.now());
    try {
      await loadHouseOnce();
      loadPhase = 2;
      await Promise.all([loadSkyOnce(), H.ensureAquariumLoaded(), HOST.envReady]);
      await plantTank();
      if (LOW) stats.texScaled = capTextures(1024);
      pinLights();
      stats.loadMs = Math.round(performance.now() - tLoad);
      await bgWarm();
    } catch (e) {
      stats.backgroundError = String(e);
      console.warn('showcase: keeping chapter stills', e);
    }
    request();
    return;
  }
  // Only the explicit capture harness waits for every scene here.
  await loadHouseOnce();
  loadPhase = 2; progress(0.5);
  await loadSkyOnce();
  if (H) await Promise.all([H.ensureAquariumLoaded(), HOST.envReady]);
  await plantTank();
  await settle(10000);
  stats.loadMs = Math.round(performance.now() - tLoad);
  progress(0.56);
  if (LOW) stats.texScaled = capTextures(1024);
  pinLights();
  await warmUp();
  reveal('ready');
  await bgWarm();
  window.__showcaseReady = true;
}

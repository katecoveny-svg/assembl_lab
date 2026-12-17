// assembl homepage showcase. One canvas, one WebGPU/WebGL2 renderer, one scene, one camera on one path, one
// time-of-day rig. Native scroll sets where the journey is (damped, reversible, no scroll-jacking).
// Chapters: world/cave.js (ported lab cave), world/inlet.js, world/house-kit.js (generated from hero/scene.js),
// world/yacht-finish.js (configurator data), world/garden-bloom.js, world/sky.js (lab Matariki data and code).
// Storyboard and decisions: showcase/STORYBOARD.md.
import { followScroll, cameraTiming, BEATS as originalBeats, FADE, OUT_KEYS, tod, expMul, houseS, bloomFront, bloomFrontLow, FLY, ramp, sm } from './world/journey.js?v=20261215r96';
import { createToolMoments } from './world/tool-embed.js?v=20261215r96';   // [tools] Astra's live studios at their chapters

import { createCoast } from './world/coast-study.js?v=solstice3';
import { createViewControls } from './world/view-controls.js?v=orbit2';
import { opening, slowOpening } from './world/first-light.js?v=inlet5';
import { contact } from './world/brief.js?v=agency6';
import { walk, reduced, returning } from './entry.js?v=spatial1';
import {createChapters} from './world/chapters.js?v=solstice3'
const BEATS=originalBeats.map(b=>({...b,...({
  detail:{b:.817}, sky:{a:.905,b:.935}, ask:{a:.971}
})[b.id]}))
BEATS.splice(BEATS.findIndex(b=>b.id==='sky'),0,{id:'summer',a:.85,b:.873,side:'left'})
const V = 'agency6';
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
const mobileGeometry = QS.get('quality') === 'low' || (QS.get('quality') !== 'high' && coarse && Math.min(screen.width, screen.height) < 820);
const track = $('track');
let intro = null, introResting = false;
if (!reduced && !CAPTURE && !navigator.connection?.saveData && !QS.has('stills')) {
  try { intro = opening($('first-light'), () => {
    const p = clamp(scrollY / trackMax());
    // Leave the static chapter in charge of slow software frame handoff.
    if (introResting) return 1;
    // Only the room remains active at the start of the journey.
    return walk && p < .014 ? 1 : p;
  }); }
  catch (e) { console.warn('showcase: opening lights', e); }
}
// Data saver blocks automatic loading, but a visitor can still opt in.
const hasGL = !!intro || (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
})();
walk?.capabilities(hasGL);
// Slow frames and software WebGL change the rendering budget. A visitor
// who has opted into motion gets the live world automatically.
let slowDevice = false;
const LIVE = hasGL && !navigator.connection?.saveData && !reduced && !QS.has('stills');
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
const panels = BEATS.map((b) => {
  const el = document.querySelector(`[data-beat="${b.id}"]`);
  const q = (sel) => (el ? [...el.querySelectorAll(sel)] : []);
  return { ...b, el, o: -1, words: q('.w'), k: q('.k')[0], say: q('.say')[0], tools: q('.tool'), build: q('.build')[0],
    discipline: q('.discipline')[0], t1: q('.t1')[0], t2: q('.t2')[0], sub: q('.sub')[0], acts: q('.sub-acts')[0] };
});
const TOOLS = createToolMoments({ live: LIVE, reduced, gl: hasGL, version: V });   // [tools] live tool moments (world/tool-embed.js)
// Land within a fully readable hold, with both studios ready to use.
const stops = {cave:0, titiwai:.09, daylight:.23, garden:.39, arch:.58, inside:.71, detail:.78, summer:.86, sky:.923, ask:1};
// Rotating the phone alters the length of the scroll track. Preserve the
// current exposure and position before the new layout selects a chapter.
addEventListener('resize', () => {
  if (!exclusive(previousProgress) || !previousHeight || previousHeight===innerHeight) return;
  if (Math.abs(previousHeight-innerHeight)<previousHeight*.15 && previousWidth===innerWidth) return;
  const top=Math.round(previousProgress*trackMax());
  if (Math.abs(scrollY-top)>1) window.scrollTo({top,behavior:'instant'});
});
const coast = createCoast({reduced,portrait,hasGL});
// Match the chapter text at entry, then hand off to Interiors as its rail activates.
const coastAt = p => !CAPTURE && p >= .451 && p < .674;
const interactive=hasGL&&!QS.has('stills')
const feature=createChapters({low:mobileGeometry||innerWidth<720,reduced,hasGL:interactive})
const specialAt=p=>CAPTURE?'':p>=.955?'finale':p>=.889?'sky':p>=.834?'summer':
  interactive && p>=.33 && p<.451?'garden':''
const exclusive=p=>coastAt(p)||!!specialAt(p)
const page=document.documentElement
function setBrief(open){
  page.classList.toggle('brief-open',open)
  previousProgress=-1
  requestAnimationFrame(()=>updateDOM(clamp(scrollY/trackMax())))
}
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
// A clear view uses the same running camera and native scroll position.
// Restore the controls automatically before the enquiry form comes into view.
const unframe = $('unframe');
function sceneOnly(on) {
  document.documentElement.classList.toggle('scene-only',on);
  unframe.setAttribute('aria-pressed',String(on));
  unframe.title=on?'Show captions':'Hide captions';
  unframe.querySelector('span').textContent=on?'Show captions':'Scene only';
  if (!on && gardenView !== 'overview') {
    gardenView = 'overview';
    if (!interactive && previewing && !gardenViews.hidden) presentStill(gardenIndex);
  }
}
unframe.addEventListener('click',()=>sceneOnly(unframe.getAttribute('aria-pressed')!=='true'));
addEventListener('keydown',event=>{
  if(event.key==='Escape'&&unframe.getAttribute('aria-pressed')==='true'){
    sceneOnly(false);
    unframe.focus({preventScroll:true});
  }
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
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;
    e.preventDefault();
    if(b.id==='ask')setBrief(true);
    if(location.hash!==a.hash&&!/^#(spec|decision|visit)=/.test(location.hash))history.pushState(null,'',a.hash);
    jumpToBeat(b);
    if (a.classList.contains('skip')) requestAnimationFrame(() => $('ask-text').focus({preventScroll:true}));
  });
}
const BUILD = [[0.115, 'Set-out'], [0.175, 'Slab'], [0.3, 'Walls'], [0.36, 'Glazing'], [0.43, 'Roof'], [0.5, 'Fit-out'], [9, 'Built']];
const buildBar = $('build-bar'), buildStep = $('build-step'), buildPct = $('build-pct');
const labels = { live: $('live-label'), tank: $('credit-tank'), sky: $('credit-sky') };
const progress = $('progress'), scrim = $('scrim');
const css = (el, tf, op) => { if (!el) return; el.style.transform = tf; el.style.opacity = op; };
const SPAN = FADE * 2.4;   // how long a chapter's words take to come in (and to go)
function heroDOM(c, p) {
  // the title lifts away as the camera moves in: each line at its own rate (parallax), fading
  const k = sm(ramp(p, 0.002, 0.07)), vh = innerHeight / 100;
  const o1 = 1 - sm(ramp(p, 0.018, HERO_OUT)), o2 = 1 - sm(ramp(p, 0.01, HERO_OUT - 0.006)), os = 1 - sm(ramp(p, 0.008, 0.039));
  if (reduced) { css(c.t1, 'none', o1, 0); css(c.t2, 'none', o2, 0); css(c.sub, 'none', os, 0); css(c.acts, 'none', os, 0); }
  else {
    css(c.t1, `translate3d(0, ${(-k * 26 * vh).toFixed(1)}px, 0)`, o1, 0);
    css(c.t2, `translate3d(0, ${(-k * 16 * vh).toFixed(1)}px, 0)`, o2, 0);
    css(c.sub, `translate3d(0, ${(-k * 7 * vh).toFixed(1)}px, 0)`, os, 0);
    css(c.acts, `translate3d(0, ${(-k * 5 * vh).toFixed(1)}px, 0)`, os, 0);
  }
  // The eyebrow goes with its line so the rising type never crosses it.
  css(c.discipline, c.t1.style.transform, os);
  c.el.style.setProperty('--veil',o1.toFixed(3));
  c.el.style.setProperty('--cue',os.toFixed(3));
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
  if(c.id==='ask'&&!page.classList.contains('brief-open')){
    c.el.inert=true
    c.o=-1
    return 0
  }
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
    css(w, `translate3d(0, ${y.toFixed(3)}em, 0) rotate(${reduced ? 0 : ((1 - wi) * 3).toFixed(2)}deg)`, Math.round(wi * (1 - wo) * 1000) / 1000);
  });
  const part = (el, lag) => {
    if (!el) return;
    // fully in (sharp, opaque) by the time the headline is: no line left blurred under a finished headline
    const a = sm(ramp(p, c.a - DI * (1 - lag * 0.5), c.a - DI * 0.05)), o = a * (1 - kout);
    css(el, `translate3d(0, ${(reduced ? 0 : (1 - a) * 6).toFixed(1)}px, 0)`, Math.round(o * 1000) / 1000);
  };
  part(c.k, 0.1); part(c.say, 0.45); part(c.build, 0.55); c.tools.forEach((el) => part(el, 0.65));
  return c.side === 'center' ? vis * 0.35 : vis;
}
// Only mark a chapter live after its renderer has presented a frame.
function worldStatus(p) {
  const live=document.documentElement.classList.contains('live');
  const waiting=LIVE && !live && !window.__showcaseErr;
  const show=!exclusive(p) && p>.058 && p<.955 && (live || waiting);
  labels.live.classList.toggle('on',show);
  if(!show)return;
  const canDrag=(p<.149 || (p>.154 && p<.305) || (p>.326 && p<.45) ||
    (p>.678 && p<.838) || (p>.886 && p<.957));
  const message=live ? (canDrag?'Drag to explore in 3D':'Real-time 3D'):
    (window.__showcaseStats?.backgroundError?'Still view':'assembling 3D');
  if(labels.live.textContent!==message)labels.live.textContent=message;
}
let previousProgress = -1, previousHeight = 0, previousWidth = 0;
function updateDOM(p) {
  if (p === previousProgress && innerHeight === previousHeight && innerWidth === previousWidth) return;
  previousProgress = p; previousHeight = innerHeight; previousWidth = innerWidth;
  let sh = 0;
  for (const c of panels) { if (!c.el || c.id === 'sky' || c.id === 'summer') continue; sh = Math.max(sh, c.id === 'cave' ? heroDOM(c, p) : kinDOM(c, p)); }
  scrim.style.opacity = sh.toFixed(3);
  if (buildBar && buildPct && buildStep) {
    const s = houseS(p), k = ramp(s, 0.115, 0.5);
    buildBar.style.transform = `scaleX(${k.toFixed(3)})`;
    const pct = `${Math.round(k * 100)}%`, step = BUILD.find((b) => s < b[0])[1];
    if (buildPct.textContent !== pct) buildPct.textContent = pct;
    if (buildStep.textContent !== step) buildStep.textContent = step;
  }
  updateChapters(p);
  coast.display(coastAt(p));
  feature.display(specialAt(p),p);
  const closing=p>=.955;
  if(closing && unframe.getAttribute('aria-pressed')==='true')sceneOnly(false);
  if(unframe.hidden!==closing)unframe.hidden=closing;
  labels.tank.classList.toggle('on', document.documentElement.classList.contains('live') && p > 0.75 && p < 0.795);
  labels.sky.classList.toggle('on', CAPTURE && p > 0.86 && p < 0.95);
  worldStatus(p);
  progress.style.transform = `scaleX(${p.toFixed(4)})`;
  TOOLS.update(p);   // [tools]
}

contact(() => {setBrief(true);jumpToBeat(BEATS.find(b => b.id === 'ask'))});
function closeBrief(){
  setBrief(false)
  if(location.hash==='#ask')history.replaceState(null,'','#finale')
  $('project-start').focus({preventScroll:true})
}
$('brief-close').onclick=closeBrief
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&page.classList.contains('brief-open')&&!$('buyer')?.open)closeBrief()
})
addEventListener('scroll',()=>{
  if(page.classList.contains('brief-open')&&scrollY/trackMax()<.94)setBrief(false)
},{passive:true})

// Preserve direct chapter links, including the legacy architecture fragment.
function chapterFromHash(immediate=false){
  const key=location.hash.slice(1);
  if(key==='wanaka'||key==='summer')feature.choose(key==='wanaka'?'launch':'pool')
  if(key==='finale')setBrief(false)
  const aliases={architecture:'arch',fireworks:'sky',finale:'ask',wanaka:'summer'}
  const match=BEATS.find(b=>b.id===(aliases[key]||key));
  if(match&&key!=='ask'){
    if(immediate===true)jumpToBeat(match)
    else requestAnimationFrame(()=>jumpToBeat(match))
  }
}
addEventListener('hashchange',chapterFromHash);

// ---------------------------------------------------------------- stills (reduced motion, no WebGL)
const STILLS = [[0, 'cave'], [0.126, 'dawn'], [0.192, 'inlet'], [0.33, 'garden'], [0.451, 'built'], [0.674, 'inside'], [0.756, 'tank'], [0.8, 'kitchen'], [0.855, 'sky'], [0.97, 'cluster']];
// The poster and page remain interactive throughout the 3D build. Decode only
// the requested chapter and leave the previous image up until it is ready.
const host = $('stills');
let visibleStill = host.querySelector('img'), desired = '', previewing = true;
// Use the full-resolution frame for the requested stop as soon as it
// decodes. Waiting for the wheel to become idle strands the camera in the
// cave throughout a long scroll. Retain nearby frames for reversal.
const openingImage = host.querySelector('picture img');
const nearby = new Map();
let direction = 1, lastDepth = 0, motionTimer;
// On the lightweight route, reveal the walk's other viewpoints only when
// visitors clear the captions. Reuse the same bounded image cache and
// decode guard as scrolling. Never warm a secondary camera in advance.
const gardenViews = $('garden-views');
const gardenIndex = STILLS.findIndex(([,id]) => id === 'garden');
let gardenView = 'overview';
for (const button of gardenViews.children) {
  button.addEventListener('click', () => {
    if(feature.gardenActive){feature.go(button.dataset.stop);return}
    if (!previewing || gardenViews.hidden) return;
    gardenView = button.dataset.stop;
    presentStill(gardenIndex);
  });
}
// These are renders of the studios linked by the captions. Keep native
// portrait cameras, avoid stretching a desktop panorama across a phone.
const studies = {
  'dawn-tall':'cove-tall.jpg',
  'inlet-tall':'swell-tall.jpg', 'inlet-wide':'swell-wide.jpg',
  // The same 3D walk at its opening camera, rendered separately for both aspects.
  'garden-tall':'bloom-tall.webp?v=walk13', 'garden-wide':'bloom-wide.webp?v=walk13',
  'garden-falls':'bloom-falls.webp', 'garden-water':'bloom-water.webp', 'garden-meadow':'bloom-meadow.webp',
  'tank-tall':'gulf.webp', 'tank-wide':'gulf.webp'
};
function stillName(n) {
  const id = STILLS[n][1];
  if (id === 'garden' && gardenView !== 'overview') return 'garden-' + gardenView;
  return id === 'cave' ? id : id + (portrait() ? '-tall' : '-wide');
}
function decodeFrame(n, priority) {
  const key = stillName(n);
  if (key === 'cave') return Promise.resolve(openingImage);
  if (nearby.has(key)) {
    const keep = nearby.get(key);
    nearby.delete(key); nearby.set(key,keep);
    if (priority === 'high') keep.image.fetchPriority = 'high';
    return keep.promise;
  }
  const image = new Image();
  image.alt = ''; image.className = 'still'; image.decoding = 'async';
  image.fetchPriority = priority;
  const promise = new Promise(resolve => {
    image.onload = async () => {
      try { await image.decode(); } catch { /* handled by naturalWidth */ }
      resolve(image.naturalWidth ? image : null);
    };
    image.onerror = () => resolve(null);
    image.dataset.chapter = key;
    image.src = '/showcase/stills/' + (studies[key] || key + '.webp?v=' + V);
  });
  nearby.set(key, {image,promise});
  // On wide CPU sessions the inlet and garden can both be revisited
  // while this camera completes. Only retain frames already requested.
  const limit = introResting && !coarse && navigator.deviceMemory >= 4 ? 5 : 3;
  while (nearby.size > limit) {
    // A direct return from the cave should reuse the already decoded
    // inlet and garden. Retain these within the existing five slots.
    const victim = [...nearby.keys()].find(k => k !== key && k !== desired &&
      (limit === 3 || (k !== stillName(2) && k !== stillName(3))));
    nearby.delete(victim ?? nearby.keys().next().value);
  }
  return promise;
}
// Keep the outgoing decoded frame behind the new one for a short dissolve.
// Rapid reversals finish the previous swap first, bounding memory to two layers.
let finishSwap;
function presentStill(n) {
  const key = stillName(n);
  if (key === desired) return;
  desired = key;
  decodeFrame(n, 'high').then(image => {
    if (!previewing || key !== desired) return;
    if (!image) { nearby.delete(key); desired = ''; return; }
    if (n === gardenIndex) {
      for (const b of gardenViews.children) b.setAttribute('aria-pressed', String(b.dataset.stop === gardenView));
    }
    if (image === visibleStill) return;
    finishSwap?.();
    const old = visibleStill;
    if (image !== openingImage) host.appendChild(image);
    image.classList.add('on');
    old.classList.remove('on');
    visibleStill = image;
    if (old === openingImage) return;
    if (reduced || navigator.connection?.saveData || !old.animate || document.hidden) {
      old.remove();
      return;
    }
    // Keep the selection class exclusive so the action always follows
    // the incoming image, including on the reef to kitchen transition.
    old.style.zIndex = '1';
    const dissolve = old.animate([{opacity:1},{opacity:0}],{duration:285,easing:'ease-out'});
    finishSwap = () => {
      dissolve.onfinish = null;
      dissolve.cancel();
      old.style.zIndex = '';
      old.remove();
      finishSwap = null;
    };
    dissolve.onfinish = finishSwap;
  });
}
function preview() {
  if (!previewing) return;
  const p = clamp(scrollY / trackMax());
  if (Math.abs(p - lastDepth) > .0002) direction = p > lastDepth ? 1 : -1;
  lastDepth = p;
  updateDOM(p);
  let n = 0;
  while (n+1 < STILLS.length && p >= STILLS[n+1][0]) n++;
  if (n !== gardenIndex) gardenView = 'overview';
  if(!interactive)gardenViews.hidden=n!==gardenIndex;
  if (exclusive(p)) {
    desired='coast';
    finishSwap?.();
    return;
  }
  presentStill(n);
  if (p > .009 && p<.819 && !navigator.connection?.saveData) {
    const next = n + direction;
    // Don't download a full-size neighbouring scene simply because
    // someone paused on the current one. Warm it at the approach.
    const boundary = direction > 0 ? STILLS[next]?.[0] : STILLS[n][0];
    const near = Math.abs(boundary - p) < .038;
    if (near && next > 0 && next < STILLS.length && !(interactive&&['sky','cluster','garden'].includes(STILLS[next][1])) && STILLS[next][1]!=='built' && stillName(next)!==stillName(n)) decodeFrame(next, 'low');

  }
  clearTimeout(motionTimer);
  motionTimer = setTimeout(() => TOOLS.settled?.(), 130);
}
function startPreview() {
  previewing = true;
  addEventListener('scroll', preview, {passive:true});
  addEventListener('resize', preview);
  preview();
  document.documentElement.setAttribute('data-journey', '');
}
function stillsMode() {
  // say plainly why these are stills, and offer the live journey where it can run
  const why = document.createElement('div'); why.className = 'stills-why';
  if (hasGL && reduced) {
    why.innerHTML = '<span>Reduced motion</span><button type="button">Play motion</button>';
    why.querySelector('button').addEventListener('click', () => {
      try { localStorage.setItem('assembl-motion', '1'); } catch { /* private mode */ }
      const u = new URL(location.href); u.searchParams.set('motion', '');
      location.replace(u.toString().replace('motion=', 'motion'));
    });
  } else if (navigator.connection?.saveData) why.innerHTML = '<span>Still views · Data saver</span>';
  else if (!hasGL) why.innerHTML = '<span>Still views · WebGL unavailable</span>';
  else if (window.__showcaseErr) why.innerHTML = '<span>Still views · 3D unavailable</span>';
  if (why.innerHTML) document.body.appendChild(why);
}
// Select the requested section synchronously before the first progress
// update. Otherwise a deep link briefly boots the entire opening room.
if (!CAPTURE && location.hash && !returning) chapterFromHash(true);
startPreview();
if (!LIVE) stillsMode();
else startWorld().catch(stayOnPreview);
function stayOnPreview(e) {
  console.error('showcase: live scene failed, showing stills', e); window.__showcaseErr = String(e && e.stack || e);
  document.documentElement.classList.remove('live');
  labels.live.classList.remove('on');
  startPreview();
  stillsMode();
}
async function startWorld() {
  // The returning brief initially opens at the enquiry. Wait for that
  // navigation to settle, then let a visitor scroll back into the journey.
  if (returning && !CAPTURE) await new Promise(resolve => {
    const resume = () => {
      if (scrollY / trackMax() >= .95) return;
      removeEventListener('scroll',resume);
      resolve();
    };
    addEventListener('scroll',resume,{passive:true});
    requestAnimationFrame(resume);
  });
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
    slowDevice = slowOpening(gaps, intro.setupMs);
    if (slowDevice) performance.mark('assembl-opening-lightweight');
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
      if (Math.abs(to - from) > .055 || to > .13) {
        // A deep link or chapter tap is not evidence of a slow GPU.
        // Keep native scrolling responsive and build the requested 3D
        // view after the last movement, including a direct landing.
        await new Promise(resolve => {
          let timer;
          const settle = () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
              removeEventListener('scroll', settle);
              resolve();
            }, 240);
          };
          addEventListener('scroll', settle, { passive: true });
          settle();
        });
      }
    }
    const remaining = touch ? 590 - (previous - first) : 540;
    if (scrollY === 0 && remaining > 0) await new Promise(r => setTimeout(r, remaining));
  }
  // The independent coastal scene owns its renderer. Wait until the
  // visitor returns to the journey before allocating a second world.
  if (exclusive(scrollY / trackMax())) await new Promise(resolve => {
    const leave = () => {
      if (exclusive(scrollY / trackMax())) return;
      removeEventListener('scroll',leave);
      removeEventListener('resize',leave);
      resolve();
    };
    addEventListener('scroll',leave,{passive:true});
    addEventListener('resize',leave);
  });
  if (navigator.connection?.saveData) { stillsMode(); return; }
  await boot();
}

// hand the main thread back for a moment without waiting for a frame (scheduler.yield where there is one)
// Repeated scheduler.yield continuations outrank ordinary timers. Give
// timers and the chapter preview a turn during sustained shader work.
let lastTimerTurn=performance.now();
const fastYield = go => {
  if (!CAPTURE && performance.now()-lastTimerTurn>40) {
    lastTimerTurn=performance.now();
    setTimeout(go,0);
  } else if (globalThis.scheduler?.yield) scheduler.yield().then(go);
  else {
    const ch=new MessageChannel();
    ch.port1.onmessage=go;
    ch.port2.postMessage(0);
  }
};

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
async function boot() {
  const THREE = await import('/pavilion/vendor/three.webgpu.min.js');
  shareInstancePrograms(THREE);
  const [{ createRig }, { buildCave }, { buildInlet, WL, ZC, bankHeight, bankRaw, channelW }, { makeBloom }, { createFlora }] = await Promise.all([
    import(`./world/rig.js?v=20261216lens1`), import('./world/cave.js?v=light2'), import('./world/inlet.js?v=shore2'), import(`./world/garden-bloom.js?v=shore2`), import(`./world/flora-real.js?v=grove2`)]);
  const GA = await import('./world/garden-arrival.js?v=shore2');
  const { createShadowPolicy } = await import(`./world/light.js?v=${V}`);   // [S1] the shadow map is redrawn on change, not every frame
  const shadowPolicy = createShadowPolicy();
  let mirrorSkip = null;   // Leave the distant harbour out of the inlet's reflection.

  const canvas = $('world');
  // WebGL 2 everywhere unless ?webgpu: it is the path every check runs on. (On iPhones WebGPU is on, and a draw WebGL
  // shrugs off makes WebGPU drop the whole frame.) Antialiasing stays on for phones: on their tile GPUs it is nearly free,
  // and without it the planting turns to speckle.
  const software = !!intro?.software && !CAPTURE && !QS.has('webgpu');
  // On a CPU keep the same material choices, camera and display density
  // with the existing phone geometry. Preserve explicit high quality.
  const LOW = mobileGeometry || ((software || slowDevice) && QS.get('quality')!=='high');
  // A software frame may take several presentation intervals. Retain
  // that image between draws and drop multisampling only on this path.
  let bufferVersion = 0;
  const context=software ? canvas.getContext('webgl2', {
    alpha:false, antialias:false, preserveDrawingBuffer:true
  }) : undefined;
  if (software && !context) throw new Error('Full WebGL canvas unavailable');
  const renderer = new THREE.WebGPURenderer({ canvas, context, antialias: !software, powerPreference: 'high-performance', forceWebGL: !QS.has('webgpu') });
  await renderer.init();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !LOW;
  // Spend the pixel budget on the final frame. Keep the existing
  // multisample memory ceilings and let high-density phones use the
  // spare headroom. Travelling and stationary frames have separate costs.
  function maxDpr() {
    const density = devicePixelRatio || 1;
    const pixels = Math.max(1, innerWidth * innerHeight);
    // A software frame follows the latest scroll position directly and
    // never enters the adaptive travel branch. Bound its stationary cost
    // too, including after resize and rotation. Respect explicit high quality.
    const cpu = software && LOW;
    const ceiling = cpu ? (mobileGeometry ? 640000 : 1050000) : LOW ? 1680000 : 5400000;
    const ratio = cpu ? 1.5 : mobileGeometry ? 2.25 : 2;
    return Math.min(density, ratio, Math.sqrt(ceiling / pixels));
  }
  let DPR_MAX = maxDpr(), DPR_MIN = Math.min(DPR_MAX, LOW ? 1.25 : 1.5);
  let dpr = DPR_MAX, motionDpr = Math.min(dpr, LOW ? 1.75 : 2);
  const anisotropy = LOW ? 4 : 8;
  renderer.setDrawingBufferSize(innerWidth, innerHeight, dpr);
  // programs linked (the readout and the checks): counted on the WebGL 2 context three draws with
  const PERF = { programs: 0, programsAtReveal: 0, warmMs: 0, revealT: 0, frames: [], stalls: 0, worstStall: 0, sightPrograms: 0, scroll: { on: false, worst: 0, n: 0, t: 0, last: null } };
  { const gl = renderer.backend && renderer.backend.gl; if (gl && gl.createProgram) { const cp = gl.createProgram.bind(gl); gl.createProgram = () => { PERF.programs++; return cp(); }; } }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.002);
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.08, 2600);
  // Match the inlet camera during compilation, including the cave layer.
  camera.layers.enable(1);
  // Always render directly to the backbuffer: avoids mid-scroll FBO->backbuffer shader recompile stall at the cave mouth
  const rig = createRig();
  const texLoader = new THREE.TextureLoader();
  const loadTex = (name, rx = 1, ry = 1, srgb = true) => { const t = texLoader.load('/pavilion/assets/' + name); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; return t; };

  // ---- chapter 1: the cave, placed so its mouth opens onto the inlet facing the house
  // CC0 rock (ambientCG Rock023 limestone, Rock051 mossy rock): see tex/CREDIT.md
  const loadShow = (name, srgb = true) => { const t = texLoader.load(`/showcase/tex/${name}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; return t; };
  const ROCK = { col: loadShow('limestone-col'), nrm: loadShow('limestone-nrm', false) };
  const MOSS = { col: loadShow('mossrock-col') };
  const pause = CAPTURE ? null : () => new Promise(fastYield);
  // Keep the original procedural shaders on GPUs and in high quality.
  // An optional CPU acceleration module must never be a hard dependency.
  let grain;
  if (software && LOW) {
    try {
      const { makeGrain } = await import('./world/grain.js?v=20261215r98');
      grain = await makeGrain(THREE, pause);
    } catch (err) {
      console.warn('showcase: using procedural shaders', err);
    }
  }
  const cave = await buildCave({ low: LOW, tex: ROCK, pause, grain });
  cave.group.rotation.y = Math.PI; cave.group.position.set(0, WL, ZC);
  scene.add(cave.group);
  // The eye rides inside the punt. Its unseen hull stays out of the warm-up.
  if (pause) await pause();
  const inlet = buildInlet({ rig, cave, grain, low: LOW, loadTex, rock: ROCK, moss: MOSS });
  scene.add(inlet.group);
  // ---- the garden arrival: the shore, beach and garden ground from the inlet to the house (always drawn: the house
  // world's garden planting stands on it in every later chapter)
  if (pause) await pause();
  const arrival = GA.buildArrivalGround({ rig, grain, low: LOW, stone: inlet.stone, stoneBuilders: inlet.stoneBuilders, bankRaw });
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

  // Unload the large shared rock and thread buffers once the camera is
  // away. Keep the original arrays, shaders and uniforms. On a reversal,
  // three re-uploads the buffers without regenerating the whole colony or
  // leaving an empty cave while another copy is compiled.
  function releaseCaveBuffers() {
    const geometry = new Set();
    for (const group of [cave.real,cave.mirror]) {
      for (const o of group.children) if (o.geometry && !o.isSprite) geometry.add(o.geometry);
    }
    for (const g of geometry) g.dispose();
    cave.freed=true;
    stats.caveFreed=(stats.caveFreed || 0)+1;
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
  const pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 58 }, gardenLookP = new THREE.Vector3(.24, .34, 14.2);
  function poseAt(p, out = pose, path = pathCache) {
    const K = path.keys, n = K.length, P = path.P;
    let idx = n - 1;
    if (p <= K[0].p) idx = 0;
    else for (let i = 1; i < n; i++) if (p <= K[i].p) { idx = i - 1 + (p - K[i - 1].p) / (K[i].p - K[i - 1].p); break; }
    path.pos.getPoint(path.positionAt(idx), out.pos);
    path.look.getPoint(path.targetAt(idx), out.look);
    if (P) { const gp = sm(ramp(p, 0.335, 0.37)) * (1 - sm(ramp(p, 0.41, 0.44))); if (gp > 0) out.look.lerp(gardenLookP, gp * 0.6); }
    const i0 = Math.floor(idx), f = sm(idx - i0), i1 = Math.min(n - 1, i0 + 1);
    out.fov = K[i0].fov + (K[i1].fov - K[i0].fov) * f;
    return out;
  }
  // the subject sits beside its panel: the view is offset away from the panel (desktop) or up above it (phone)
  const SHIFT = (p) => {
    let x = 0, y = 0;
    for (const b of BEATS) {
      if (b.side === 'center' || b.id === 'sky' || b.id === 'summer') continue;
      const w = sm(ramp(p, b.a - FADE * 2, b.a)) * (1 - sm(ramp(p, b.b, b.b + FADE * 2)));
      if (phoneUI()) y += w * (b.py ?? 0.08); else { x += w * (b.dx ?? (b.side === 'left' ? -0.06 : 0.06)); y += w * (b.dy ?? 0); }
    }
    return [x, y];
  };

  // ---- the house world (hero/scene.js through house-kit.js), built while the visitor is in the cave
  const houseRoot = new THREE.Group(); houseRoot.name = 'house-world'; houseRoot.visible = false; scene.add(houseRoot);
  const arrivalMeshes = [];
  let H = null, houseUpdate = null, bloom = null, houseState = 'idle', dome = null, flora = null, astra = null;
  let assembly = null;
  let berth = null, yachtTargets = [], poolTargets = [];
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
    return new Promise((r) => {
      const go = () => { secT = performance.now(); r(); };
      if (CAPTURE || !revealed || (previewing && calm())) fastYield(go);
      else requestAnimationFrame(() => setTimeout(go, 0));
    });
  };
  const HOST = { renderer, scene, root: houseRoot, camera, isMobile: LOW, eventTarget: document.createElement('div'), rig, birds: false, houseS: 0, yield: yieldTo,
    onMoods: (M) => rig.setMoods(M), expose: (o) => { H = o; }, setUpdate: (f) => { houseUpdate = f; },
    // the garden arrival (world/garden-arrival.js): the house world's ground follows its landform from z 10, ducks under
    // its ground mesh from z 11 and takes its garden colour, so there is one ground from the house to the water
    ground: (x, z, base) => (z <= 10 ? base : base + (bankHeight(x, z) - base) * sm(ramp(z, 10, 11))),
    headRows: LOW ? 72 : 144,
    headY: (x, z, y) => y - 0.6 * sm(ramp(z, GA.Z0, GA.Z0 + 0.5)) - 3 * sm(ramp(z, GA.Z0 + 0.5, GA.Z0 + 2.5)),
    groundColor: (col, wp, nW) => THREE.TSL.mix(col, arrival.gardenColor(wp, nW), THREE.TSL.smoothstep(9.0, 10.8, wp.z)),
    garden: { pathZ: 26.0, noGrass: (x, z) => z > GA.shoreZ(x) - 1.4 || bankHeight(x, z) < WL + 0.36 ||
      (z > 11.1 && Math.abs(x - GA.pathX(z)) < (z>27.4 ? 1.6 : .86)) } };
  // the inlet banks get the same native planting as the garden (the house scene's planting engine), standing on the banks
  function plantBanks() {
    const P = H.planting, gf = P.groundFn;
    P.groundFn = (x, z) => (z > 25.5 && Math.abs(x) > 6 ? bankHeight(x, z) : gf(x, z));
    let h = 7; const r = () => ((h = (h * 16807) % 2147483647) / 2147483647);
    const spots = { pohutukawa: [], ponga: [], tikouka: [], nikau: [], kowhai: [] };
    // Sample the actual root coordinate. Keep tall trees off steep faces.
    for (let z = 35; z <= 69; z += LOW ? 4.6 : 3.7) for (const side of [-1, 1]) {
      const tz = z + r() * 1.6;
      const x = side * (channelW(tz) + 7.8 + r() * 3.7);
      const y = bankHeight(x, tz);
      const drop = y - bankHeight(x - side * .52, tz);
      if (y < WL + 1.45 || drop > .26 || Math.abs(y - bankHeight(x,tz+.5)) > .32) continue;
      const sp = r() < .57 ? 'pohutukawa' : 'tikouka';
      spots[sp].push([x, tz, .76 + r() * .28]);
    }
    // the water's edge: harakeke, toetoe, rengarenga and carex where the bank meets the water
    const shore = { harakeke: [], toetoe: [], rengarenga: [], carex_testacea: [] }, shoreSp = Object.keys(shore);
    for (let z = 36; z <= 69; z += LOW ? 1.7 : 1.05) for (const side of [-1, 1]) {   // nearer the garden: the arrival's own shore planting
      for (let t = 0; t < 4; t++) {
        const x = side * (channelW(z) + 1.4 + t * .86 + r() * .7), y = bankHeight(x, z);
        if (y < WL + 0.06 || y > WL + 2.2) continue;
        const sp = shoreSp[Math.floor(r() * (y < WL + 0.6 ? 2 : 4))];
        shore[sp].push([x, z, .64 + r() * .36]);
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
    const [kit, launch] = await Promise.all([
      import(`./world/house-kit.js?v=${V}`), import(`./world/yacht-finish.js?v=shore2`)
    ]);
    stats.importEnd = Math.round(performance.now());
    secT = performance.now();
    await kit.boot(HOST);
    // The island strips supplied by the kit use an unlit shader, but the
    // shared node pipeline also reads their normals during preparation.
    for (const o of houseRoot.children) {
      const g = o.geometry;
      if (o.isMesh && !o.isSprite && g?.index && g.attributes.position && !g.attributes.normal)
        g.computeVertexNormals();
    }
    // the r12 garden water and the harbour yacht berth give way to the inlet; the launch ties up at the jetty
    if (CAPTURE) window.__H = H;
    // The inlet already owns the water and landing here. The old launch
    // and water plane were hidden, yet still compiled in the background.
    H.rideWater.removeFromParent();
    H.rideBoat.removeFromParent();
    // Reuse the actual animated launch. The inlet and remote harbour
    // placements are never in the same frustum. One hull, one GPU budget.
    const vessel=H.yacht.root;
    const finish = launch.refit(H.yacht, rig.u);
    const harbour=vessel.position.clone(), heading=vessel.rotation.y;
    const wake=vessel.children.find(o=>o.isMesh && o.position.z===-18.5);
    vessel.userData.showcase={label:'Yacht Studio',path:'/architecture/yacht/'};
    vessel.children[0].traverse(o=>{
      if (!o.isMesh || o.material?.isMeshBasicMaterial) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      yachtTargets.push(o);
    });
    poolTargets=H.archBaseGroup.children.filter(o=>o.userData?.showcase?.path?.includes('pool'));
    berth = p=>{
      const near=p<.335;
      if (near) vessel.position.set(4.18,WL-.058,47.1);
      else vessel.position.copy(harbour);
      vessel.rotation.y=near ? .105 : heading;
      inlet.mirror.dock(vessel);
      if (wake) wake.visible=!near;
      if (near) finish(sm(ramp(p,.168,.213)));
      else finish(1);
    };
    berth(0);
    houseRoot.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius === 340) dome = o; });
    if (dome) {
      dome.renderOrder = -10;
      // Thin the same atmosphere as the lens rises. The last sky-dome
      // pixel and the first free-space pixel share a linear colour.
      const { mix, uniform } = THREE.TSL;
      dome.material.colorNode = mix(dome.material.colorNode,uniform(NIGHT_VOID),atmosphereExit);
    }
    // [I1] the pavilion's furniture comes from Astra's House studio (world/interior.js: lounge, honed-stone island
    // counter, bentwood stools). Franklin is not loaded: Kate, 13 Dec, "the dog isn't rigged correctly".
    H.ensureFranklinLoaded = () => Promise.resolve();
    await yieldTo('interior furniture');
    try { const IN = await import(`./world/interior.js?v=light2`); stats.interior = await IN.furnish({ H, yieldTo, low: LOW }); }
    catch (e) { console.warn('showcase: interior furniture', e); stats.interiorErr = String(e && e.message || e); }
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
      const { createAstraFlora } = await import(`./world/astra-flora.js?v=grove2`);
      const a = createAstraFlora({ rig, low: LOW, bark: flora.bark }); a.setHouseBox(hb, (x, z) => H.planting.groundFn(x, z));
      stats.astraPlanting = a.adoptPlanting(H.planting, { nikau: ['nikau', 4.75], tikouka: ['ti', 4.2], harakeke: ['harakeke', 1.9], toetoe: ['toetoe', 1.87], carex_testacea: ['sedge', 0.5], hebe: ['hebe', 0.95], koromiko: ['hebe', 0.72],
        ponga: ['mamaku', 3.6], oioi: ['sedge', 0.6] });
      astra = a;
    } catch (e) { console.warn('showcase: astra planting', e); }
    // the old stick kōwhai leave altogether; the tree ferns stay only where Astra's mamaku took them over
    stats.floraRetired = flora.retire(H.planting, astra ? ['kowhai'] : ['kowhai', 'ponga']);
    H.planting.syncInstances();
    if (CAPTURE) window.__realTrees = flora;
    await yieldTo('garden arrival planting');
    stats.arrival = GA.plantArrival({ grain, group: H.gardenGroup, groundFn: H.groundHeight, rig, low: LOW, rock: ROCK, moss: MOSS });
    if (astra) stats.astraSandbox = astra.adoptSandbox(H.gardenGroup, { nikau: ['nikau', 1.22], 'ti-kouka': ['ti', 1.4], harakeke: ['harakeke', 1.1], toetoe: ['toetoe', .91], carex: ['sedge', 1.0], oioi: ['sedge', 1.1], 'red-tussock': ['sedge', 1.15], hebe: ['hebe', 1.0],
      kowhai: null });   // the stick kōwhai leave the beds; the low flowering drifts stay until Astra's equivalents are as dense
    H.gardenGroup.traverse((o) => { if (o.isInstancedMesh && /^sandbox-/.test(o.name)) arrivalMeshes.push(o); });
    await yieldTo('camera corridor'); clearCorridor();
    await yieldTo('planting budget');
    bloom = await makeBloom(H.gardenGroup, { width: 7, inGarden: (x, z) => z < 27.5, low: true, yieldTo });
    H.gardenGroup.add(flora.group); flora.shadowsFrom(scene);
    if (astra) { astra.fitBuffers(); H.gardenGroup.add(astra.group); astra.shadowsFrom(scene); if (CAPTURE) window.__astraFlora = astra; }
    stats.leanPasses = flora.leanPasses(H.planting, H.gardenGroup);   // low planting stays out of the mirror and the shadow pass   // after the bloom is set up: these plants keep their own levels of detail
    // Skip compileAsync: on WebGL2 (forceWebGL: true) it runs synchronously on the main thread and stalls scroll
    await yieldTo('done');
    houseState = 'built';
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
    const { assemblePavilion } = await import(`./world/interior.js?v=light2`);
    assembly = assemblePavilion(H);
    stats.assemblyParts = assembly.count;
    houseState = 'ready';
  }

  // ---- the stars (lab Matariki sky data and code), loaded during the house chapters
  let sky = null, skyState = 'idle';
  async function loadSky() {
    if (skyState !== 'idle') return; skyState = 'loading';
    try {
      const mod = await import('./world/sky.js?v=light2');
      sky = await mod.buildSky({ THREE, low: LOW, rig, renderer, grain });
      scene.add(sky.group);
      skyState = 'ready'; if (revealed) request();
    } catch (e) { console.warn('sky:', e); skyState = 'failed'; }
  }

  // ---- one fixed set of lights for the hardware journey
  // three builds a material's shader for the exact set of lights it is drawn with. The house world's lights live in
  // groups that come and go (the house, the build stages, the lamp, the aquarium), so each time one appeared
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
    if (H) mirrorSkip = [H.ocean];
  }
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  // Keep the hardware lighting set stable for its ahead-of-time compile.
  // In CPU mode a zero-intensity point light still adds work per fragment.
  let activePins = 0;
  function syncLights() {
    let lit = false;
    for (const [L, P] of lightPins) {
      L.getWorldPosition(P.position);
      P.color.copy(L.color); P.distance = L.distance; P.decay = L.decay;
      P.intensity = shown(L) ? L.intensity : 0;
      if (P.intensity) lit = true;
    }
    if (software) {
      activePins = lit ? 1 : 0;
      for (const [, P] of lightPins) P.visible = lit;
      stats.roomLights = lit;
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
      const k = max / Math.max(w, h), c = document.createElement('canvas'); c.width = Math.max(1,Math.round(w * k)); c.height = Math.max(1,Math.round(h * k));
      const ctx=c.getContext('2d');
      if (!ctx) continue;
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(im, 0, 0, c.width, c.height);
      t.image = c; t.needsUpdate = true; n++;
    } });
    return n;
  }

  // Prepare materials in slices, then upload their decoded images. A 1×1
  // scissor still submitted every vertex, reflection and shadow pass and
  // duplicated a full draw on return. Never scrub the user's scene to warm it.
  const isR = (o) => (o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.material;
  const compiled = new WeakSet();
  const uploaded = new WeakSet();
  let bgDone = false, bg = { done: 0, total: 0 };
  function prepareImages(chunk) {
    for (const o of chunk) for (const mat of [].concat(o.material)) {
      for (const tex of Object.values(mat)) {
        if (!tex?.isTexture || uploaded.has(tex) || tex.isRenderTargetTexture ||
            !tex.image?.width || tex.image.complete === false) continue;
        uploaded.add(tex);
        renderer.initTexture(tex);
      }
    }
  }
  function compileChunk(chunk) {
    prepareImages(chunk);
    return renderer.compileAsync(scene, camera).catch(error => {
      if (!stats.compileErrors) console.warn('showcase: material warm-up', error);
      stats.compileErrors = (stats.compileErrors || 0) + 1;
    });
  }
  function openingItems() {
    const roots = [cave.group, inlet.group, arrival.ground, mouthGlow.a, mouthGlow.b];
    if (H) for (const c of houseRoot.children) if (c !== H.gardenGroup && c !== H.pav && c !== H.yacht.root && c !== H.ocean) roots.push(c);
    const out = []; for (const r of roots) r.traverse((o) => { if (isR(o)) out.push(o); }); return out;
  }
  async function warmUp() {
    const t0 = performance.now(), prog0 = PERF.programs;
    const keep = [], items = openingItems();
    scene.traverse((o) => { keep.push([o, o.visible, o.frustumCulled]); o.visible = true; });
    scene.traverse((o) => { if (isR(o)) { o.frustumCulled = false; o.visible = false; } });
    syncLights();
    const pending = [];
    let i = 0, per = CAPTURE ? 3 : 1;
    while (i < items.length) {
      if (stopped) return;
      const chunk = items.slice(i, i + per);
      for (const o of chunk) { o.visible = true; compiled.add(o); }
      const t = performance.now();
      pending.push(compileChunk(chunk));
      const ms = performance.now() - t;
      for (const o of chunk) o.visible = false;
      i += chunk.length;
      per = Math.max(1, Math.min(12, Math.round(per * (ms > 15 ? .5 : ms < 4 ? 1.6 : 1))));
      progress(0.56 + 0.34 * (i / items.length));
      await new Promise(fastYield);
    }
    await Promise.all(pending);
    for (const [o, v, f] of keep) { o.visible = v; o.frustumCulled = f; }

    stats.openingItems = items.length; stats.compileMs = Math.round(performance.now() - t0); stats.compilePrograms = PERF.programs - prog0;
    PERF.warmMs = Math.round(performance.now() - t0);
  }
  // background warm-up after the reveal [S1]
  let lastInput = software ? performance.now() : 0;
  for (const ev of ['wheel', 'touchstart', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true });
  const calm = () => performance.now() - lastInput > 400 && Math.abs(scrollY - ys) < 1;
  // which of the later groups have their shaders linked (render() shows a group only once it has)
  const warmG = { opening:false, garden: false, pav: false, ocean: false, yacht: false, horizon: false, sky: false };
  let warmWant = false;   // render(): a group the visitor should be seeing is still waiting, so the slices get bigger
  // the next slice: straight after a drawn frame (a hidden tab has no frames, so a timer backs it up)
  const slot = () => new Promise((r) => {
    if (CAPTURE || (previewing && calm())) { fastYield(r); return; }
    let done = false; const go = () => { if (!done) { done = true; r(); } };
    requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 300);
  });
  async function bgWarm() {
    const t0 = performance.now(), prog0 = PERF.programs;
    const all = []; scene.traverse((o) => { if (isR(o)) all.push(o); });
    const queue = [];
    const deferred=[];
    if (!warmG.opening) {
      for (const root of [cave.group,inlet.group,mouthGlow.a,mouthGlow.b]) {
        root.traverse(o=>{ if (isR(o)) { compiled.add(o); deferred.push(o); } });
      }
    }
    if (H) for (const [key, root] of [['garden', H.gardenGroup], ['ocean', H.ocean], ['yacht', H.yacht.root], ['pav', H.pav], ['sky',sky?.group]]) {
      if (!root) continue;
      const list = []; root.traverse((o) => { if (isR(o) && !compiled.has(o)) { compiled.add(o); list.push(o); } });
      queue.push([key, list]);
    }
    queue.unshift(['horizon', all.filter((o) => !compiled.has(o))]);
    if (scrollY > trackMax() * .85 && queue.at(-1)[0] === 'sky') queue.unshift(queue.pop());
    if (deferred.length) queue.push(['opening',deferred]);
    if (CAPTURE && !sky) queue.push(['sky',[]]);
    bg.total = queue.reduce((n, q) => n + q[1].length, 0);
    const groupsDone = [];
    let per = LOW ? 1 : 2;
    for (const [key, list] of queue) {
      // The star atlas is an optional final chapter. An unreachable atlas
      // must never hold up a garden visit or an architectural deep link.
      if (key==='sky' && !sky) {
        await loadSkyOnce();
        if (!sky) continue;
        sky.group.traverse(o=>{ if (isR(o)) { all.push(o); list.push(o); } });
        bg.total+=list.length;
      }
      const pending = [];
      for (let i = 0; i < list.length;) {
        await slot();
        if (stopped) return;
        // time allowed after this frame: generous when the page is idle or a group is overdue, small under a moving
        // finger. A single material can still exceed the budget.
        const tS = performance.now(), T = CAPTURE ? 50 : calm() ? (warmWant ? 13 : 9) : 4;
        let ms = 0;
        do {
          // only this slice drawable, its shaders built, everything put back before the next frame
          const chunk = list.slice(i, i + per), keep = all.map((o) => [o, o.visible, o.frustumCulled]), anc = [];
          for (const o of all) o.visible = false;
          for (const o of chunk) { o.visible = true; o.frustumCulled = false; for (let a = o.parent; a; a = a.parent) if (!a.visible) { anc.push(a); a.visible = true; } }
          const t = performance.now();
          pending.push(compileChunk(chunk));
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
    stats.bgMs = Math.round(performance.now() - t0);
  }

  // ---- per frame
  const stats = { frames: 0, arrivalGroundTris: arrival.tris, cachedGrain: !!grain,
    backend: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2' };
  window.__showcaseStats = stats;
  const DAYGLOW = new THREE.Color(0.74, 0.82, 0.86), BLACK = new THREE.Color(0, 0, 0);
  // Clickable 3D tools + Live Garden Painting right on the 3D hillside
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), tip = $('canvas-tip'), paintBtn = $('paint-toggle');
  const overUI = ev => ev.target?.closest?.('a,button,input,select,textarea,form,nav,header,footer,dialog,[role="button"]');
  let activeHit = null, paintOn = false, painting = false, paintedCount = 0, depth = 0;
  const setPaintUI = () => {
    if (!paintBtn) return;
    paintBtn.setAttribute('aria-pressed', paintOn ? 'true' : 'false');
    paintBtn.textContent = paintOn ? (paintedCount ? `${paintedCount} planted · Done` : 'Tap a garden bed · Done') : (paintedCount ? `Paint more plants (${paintedCount})` : 'Paint native plants here');
  };
  function endPainting() {
    paintOn = painting = false;
    tip?.classList.remove('on'); document.body.style.cursor='';
    setPaintUI();
  }
  // A lost drawing device cannot replace the current still. Hand back
  // control to the ordinary page even when a driver promise never settles.
  let stopped=false;
  const view = CAPTURE ? null : createViewControls({
    canvas, request, reduced, software,
    enabled: () => !stopped && !previewing && !paintOn && !painting && !TOOLS.paused && !openingVisible()
  });
  function stopRendering(error) {
    if (stopped) return;
    stopped=true;
    view?.dispose();
    stats.renderError=String(error);
    if (CAPTURE) { window.__showcaseErr=String(error); return; }
    endPainting();
    if (paintBtn) paintBtn.hidden=true;
    desired='';
    stayOnPreview(error);
  }
  const markLost=renderer.onDeviceLost.bind(renderer);
  renderer.onDeviceLost=info=>{
    markLost(info);
    stopRendering(new Error(info.api+' unavailable: '+info.message));
  };
  function gardenControls(p) {
    if (activeHit && Math.abs(depth-p)>.0001) {
      activeHit=null; tip?.classList.remove('on'); document.body.style.cursor='';
    }
    depth=p;
    const ready = !interactive && !!astra?.paint && warmG.garden && (!software || !previewing) && p>.336 && p<.448;
    if (!ready && paintOn) endPainting();
    if (paintBtn && paintBtn.hidden===ready) paintBtn.hidden=!ready;
  }
  if (paintBtn) {
    paintBtn.hidden=true;
    paintBtn.addEventListener('click', () => {
      if (paintOn) endPainting();
      else if (!paintBtn.hidden) { paintOn=true; setPaintUI(); }
    });
    addEventListener('keydown', ev=>{ if (paintOn && ev.key==='Escape') endPainting(); });
  }
  const paintAt = (ev) => {
    if (!paintOn || paintedCount>=48 || !astra || !houseRoot.visible || previewing) return false;
    const r = canvas.getBoundingClientRect();
    ptr.x = ((ev.clientX - r.left) / r.width) * 2 - 1; ptr.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects([arrival.ground,H.headland], false)[0];
    if (!hit || hit.distance>18) return false;
    const pt=hit.point;
    if (pt.y<WL+.04 || pt.z<9.5 || pt.z>28 || Math.abs(pt.x-GA.pathX(pt.z))<.88 || !astra.paint(pt)) return false;
    shadowPolicy.kick();
    stats.painted=++paintedCount;
    setPaintUI(); request();
    return true;
  };
  const picks = [];
  const findShowcaseHit = (ev) => {
    if (previewing || !H || !houseRoot.visible) return null;
    // The distant boat can remain visible in the harbour behind the
    // pavilion. Don't let a click there tunnel through the garden or pool.
    const yacht = depth>.153 && depth<.305;
    if (!yacht && !(depth>.472 && depth<.663)) return null;
    const targets = yacht ? yachtTargets : poolTargets;
    if (!shown(yacht ? H.yacht.root : H.archBaseGroup)) return null;
    const r = canvas.getBoundingClientRect();
    ptr.x = ((ev.clientX - r.left) / r.width) * 2 - 1; ptr.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ptr, camera);
    // Targets within a chapter have the same destination. Stop on the
    // first visible triangle instead of testing and sorting every fitting.
    picks.length=0;
    for (const mesh of targets) {
      if (!mesh.visible || !ray.layers.test(mesh.layers)) continue;
      mesh.raycast(ray,picks);
      if (picks.length) return yacht ? H.yacht.root.userData.showcase : mesh.userData.showcase;
    }
    return null;
  };
  addEventListener('pointerdown', (ev) => {
    if (!paintOn || overUI(ev) || !ev.isPrimary || ev.button!==0) return;
    painting = ev.pointerType!=='touch';
    paintAt(ev);
  });
  addEventListener('pointerup', () => { painting = false; });
  addEventListener('pointercancel', () => { painting = false; });
  let pointerFrame=0, latestMove;
  addEventListener('pointermove', (ev) => {
    latestMove=ev;
    if (!pointerFrame) pointerFrame=requestAnimationFrame(trackPointer);
  }, { passive: true });
  function trackPointer() {
    pointerFrame=0;
    const ev=latestMove;
    if (view?.dragging || ev.pointerType==='touch' || overUI(ev)) { activeHit=null; tip?.classList.remove('on'); document.body.style.cursor=''; return; }
    if (paintOn) {
      if (painting) paintAt(ev);
      if (tip) {
        tip.textContent = paintedCount>=48 ? 'Garden full' : 'Paint a bed beside the path';
        tip.style.transform = `translate3d(${Math.min(innerWidth - 280, ev.clientX + 16)}px, ${Math.max(64, ev.clientY - 38)}px, 0)`;
        tip.classList.add('on');
      }
      document.body.style.cursor = 'crosshair';
      return;
    }
    activeHit = findShowcaseHit(ev);
    if (activeHit && tip) {
      tip.textContent = `${activeHit.label} →`;
      tip.style.transform = `translate3d(${Math.min(innerWidth - 260, ev.clientX + 16)}px, ${Math.max(64, ev.clientY - 38)}px, 0)`;
      tip.classList.add('on'); document.body.style.cursor = 'pointer';
    } else { if (tip) tip.classList.remove('on'); document.body.style.cursor = ''; }
  }
  addEventListener('click', (ev) => {
    if (paintOn || overUI(ev)) return;
    const hit = findShowcaseHit(ev);
    if (hit?.path) {
      const path = hit.path.includes('yacht') ? '/architecture/yacht/?hero=1' : '/nz-planting-studio/garden-pool/?view=pool';
      window.open('https://lab.assembl.co.nz' + path, '_blank', 'noopener');
    }
  });
  const lookC = new THREE.Vector3(), camLocal = new THREE.Vector3(), puntPose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0 }, fwd = new THREE.Vector3();
  let ys = scrollY, lastT = performance.now(), firstFrame = false, clockT = 0;
  const NIGHT_VOID = new THREE.Color(0x070e1c);
  const atmosphereExit = THREE.TSL.uniform(0);
  // Direct beat jump: bypasses smooth-scroll cave-mouth stalls and ensures the pavilion loads immediately
  jumpToBeat = (b) => {
    const top = destination(b);
    window.scrollTo({ top, behavior: 'auto' });
    ys = top;
    if (!revealed) return; // The poster follows native scroll until warm-up finishes.
    // One background build owns all chapter changes, including fast jumps.
    request();
  };
  function render(p, dt) {
    gardenControls(p);
    clockT += dt;
    // camera
    poseAt(p);
    // Let the eye follow the glow-worm ceiling before looking out of
    // the cave. Leave the punt and the planting clearance spline alone.
    if (p > .044 && p < .133) {
      const lift = sm(ramp(p,.044,.078)) * (1-sm(ramp(p,.10,.133)));
      pose.look.y += (portrait() ? .73 : 1.35) * lift;
    }
    let flying = false;
    if (sky && warmG.sky && p > .862) {
      // Tilt above the horizon before the first metre of the star flight.
      // A stop, reverse or direct jump must target the same patch of sky.
      const w = sm(ramp(p,.866,.9));
      sky.lookAtCluster(pose.pos, lookC, 20, p);
      pose.look.lerp(lookC, w);
      pose.fov += ((portrait() ? 44 : 32) - pose.fov) * w;
      if (p > FLY.a) flying = sky.flyPose(p, pose);
      // The ground can now leave the draw list entirely above the lens
      // edge. Resolve onto the cluster again as it fills the frame.
      const arc = sm(ramp(p,.868,FLY.a)) * (1-sm(ramp(p,FLY.a,.937)));
      if (arc > 0) {
        const v = lookC.subVectors(pose.look, pose.pos);
        const distance = Math.hypot(v.x,v.z);
        const rise = Math.tan((pose.fov*.5+11)*Math.PI/180)*distance;
        pose.look.y += Math.max(0,rise-v.y)*arc;
      }
    }
    view?.apply(p, dt, pose);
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
      scene.fog.density = rig.cur.fogD + (0.016 - rig.cur.fogD) * (1 - sm(ramp(p, 0.094, 0.125)));
      scene.fog.color.lerp(DAYGLOW, (1 - sm(ramp(p, 0.085, 0.125))) * 0.18);
    }
    // Keep sky/fog background until the house sky dome is visible (never flash a black sky outside the cave mouth)
    const inFlightVoid = flying;
    atmosphereExit.value = sm(ramp(p,.881,.904));
    const skyLive = houseState === 'ready' && warmG.horizon && !inFlightVoid;
    scene.background.copy(skyLive ? BLACK : (inFlightVoid ? NIGHT_VOID : scene.fog.color));

    // cave and inlet
    const inCave = 1 - ramp(p, 0.125, 0.155);
    cave.group.visible = p < 0.36;
    if (LOW && !cave.freed && p>.5) releaseCaveBuffers();
    if (p<.24) cave.freed=false;
    cave.mirror.visible = p < 0.16;
    mouthGlow.k.value = 0.17 * (1 - sm(ramp(p, 0.078, 0.115))); mouthGlow.col.value.copy(rig.cur.haze);
    mouthGlow.a.visible = mouthGlow.b.visible = p < 0.12;
    cave.real.visible = p < 0.24;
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
      houseRoot.visible = skyLive;
      arrival.ground.visible = !inFlightVoid;
      if (dome) dome.visible = !inFlightVoid;
      H.headland.visible = true;
      // [S1] each later group is shown only once its own shaders are linked (bgWarm): no first-sight compile mid-scroll
      const gW = warmG.garden, pW = warmG.pav, oW = warmG.ocean, yW = warmG.yacht;
      H.gardenGroup.visible = gW && p > 0.04 && !(p > 0.735 && p < 0.814);
      H.ocean.visible = oW && p > 0.1;   // the harbour beyond the house: from the cave it only showed through gaps under the mirror water
      H.pav.visible = pW && p > 0.185;
      berth(p);
      H.yacht.root.visible = yW && p>.065 && (p<.322 || p>.352);
      warmWant = p > 0.1 && !(gW && pW && oW && yW);
      if (houseUpdate) houseUpdate();
      if (assembly) stats.doorTravel = assembly.update(HOST.houseS,p);
      bloom.update((LOW ? bloomFrontLow : bloomFront)(p), camera);
      flora.update({ camera, dt, front: (LOW ? bloomFrontLow : bloomFront)(p) });
      if (astra) astra.update({ camera, dt, front: (LOW ? bloomFrontLow : bloomFront)(p), grows: inGardenZ });
      if (LOW && p > 0.47 && p < 0.83) for (const m of arrivalMeshes) m.visible = false;
      if (p > 0.45) H.ensureAquariumLoaded();
      if (p > 0.48) H.ensureFranklinLoaded();
    }
    if (sky && warmG.sky) sky.update(p, camera, rig, { dpr, flying });

    syncLights();
    // [S1] the sun's shadow map: redrawn when the sun, the build, the garden front or the shown groups change (light.js)
    if (houseState === 'ready' && H && !LOW) {
      // (the garden front only matters once it is inside the shadow map's 18 m around the house)
      const sigS = `${HOST.houseS.toFixed(3)}|${Math.round((stats.doorTravel||0)*100)}|${Math.round(Math.min(20, bloomFront(p)))}|${+H.gardenGroup.visible}${+H.pav.visible}${+H.yacht.root.visible}${p > 0.45 ? 1 : 0}`;
      shadowPolicy.update(sigS, !calm(), !(inlet.mirror && inlet.mirror.due));
    }
    const prog0 = PERF.programs;
    const submit = () => {
      renderer.render(scene, camera);
      if (revealed) PERF.sightPrograms += PERF.programs - prog0;
      stats.frames++;
      // Capture the completed frame before three resets its counters on rAF.
      const info=renderer.info.render;
      stats.calls=info.drawCalls; stats.renders=info.calls;
      stats.triangles=info.triangles; stats.points=info.points;
      if (!firstFrame && !software) present();
    };
    if (!software) { submit(); return; }
    return prepareVisible(p, submit);
  }
  // A software GL context can synchronously link a new program behind
  // every earlier draw. Prepare only the current view in the same render
  // context, without any geometry or clears reaching the back buffer.
  // Hold the chapter cover and restart at the latest camera after input.
  const primed = new WeakMap();
  async function prepareVisible(p, submit) {
    const previous = renderer.getRenderObjectFunction(), clear = renderer.autoClear;
    const lights = houseState === 'ready', generation = bufferVersion;
    const valid = () => !stopped && !document.hidden && !openingVisible() &&
      generation === bufferVersion && sameView(p, clamp(scrollY / trackMax())) &&
      (houseState === 'ready') === lights;
    let remaining = true;
    // Bound retries if a custom material changes its version every pass.
    for (let pass = 0; remaining && pass < 160; pass++) {
      if (!valid()) return false;
      remaining = false;
      const start = performance.now();
      let count = 0;
      renderer.autoClear = false;
      renderer.setRenderObjectFunction((...args) => {
        const [object, , , geometry, material] = args;
        let known = primed.get(object);
        if (!known) { known = new WeakMap(); primed.set(object, known); }
        const key = material.version + ':' + lights + ':' + activePins;
        if (known.get(material) === key) return;
        if (count && performance.now() - start > 17) { remaining = true; return; }
        const n = geometry.drawRange.count;
        try {
          geometry.drawRange.count = 0;
          renderer.renderObject(...args);
          known.set(material, key);
          count++;
        } finally {
          geometry.drawRange.count = n;
        }
      });
      try {
        renderer.render(scene, camera);
      } finally {
        renderer.autoClear = clear;
        renderer.setRenderObjectFunction(previous);
      }
      stats.slices = (stats.slices || 0) + 1;
      stats.warmSlow = Math.max(stats.warmSlow || 0, Math.round(performance.now() - start));
      if (remaining) await new Promise(fastYield);
    }
    if (!valid()) return false;
    submit();
    return true;
  }
  function present() {
    firstFrame=true;
    window.__showcaseFirstFrameT = performance.now();
    requestAnimationFrame(() => {
      if (stopped) return;
      intro?.end();
      if (!previewing) document.documentElement.classList.add('live');
      worldStatus(clamp(scrollY/trackMax()));
    });
  }

  let queued = false, resting = false, softwareBusy=false; const perf = { n: 0, t: 0, good: 0 };
  function setDpr(v) { if (v === dpr) return; dpr = v; renderer.setDrawingBufferSize(innerWidth, innerHeight, dpr); stats.dpr = dpr; }
  let softwarePose=-1, settleTimer=0, coldFrameMs=0;
  // A software draw can finish several chapters after the input.
  // Keep the native chapter cover until this camera actually completes.
  const sameView = (a,b) => Math.abs(a-b)*trackMax()<=1 &&
    STILLS.every(([depth])=>(a>=depth)===(b>=depth));
  function followCover() {
    if (stopped || !software || !revealed) return;
    const p = clamp(scrollY / trackMax());
    if (!previewing && !sameView(softwarePose,p)) {
      document.documentElement.classList.remove('live');
      worldStatus(p);
      previewing=true;desired='';
    }
    if (previewing) {gardenControls(p);preview();}
  }
  function tick(now) {
    queued = false;
    if (stopped) return;
    const raw = resting ? 1000 / 60 : now - lastT;
    const dt = Math.min(0.1, Math.max(0.001, raw / 1000));
    lastT = now; resting = false;
    const target = scrollY;
    ys = reduced || CAPTURE || software ? target : followScroll(ys, target, dt);
    const p = clamp(ys / trackMax());
    // Decide ownership using this frame. Resume drawing on the very first
    // uncovered frame, including on a fast reversal through a chapter.
    updateDOM(p);
    if (exclusive(p)) {
      gardenControls(p);
      perf.n = perf.t = 0;
      resting = ys === target;
      if (!document.hidden && !resting) request();
      return;
    }
    // While later scenes build, let native scroll and the chapter picker
    // select their own poster. Never paint an empty house or half a sky.
    const waiting = !CAPTURE && ((!warmG.opening && p<.47) || (p > .12 && (
      !warmG.horizon || !warmG.garden || !warmG.ocean ||
      !warmG.yacht || (p > .40 && !warmG.pav))));
    if (waiting) {
      warmWant = true;
      if (!previewing) {
        desired = '';
        previewing = true;
        document.documentElement.classList.remove('live');
      }
      preview();
      worldStatus(p);
      resting = ys === target;
      if (!document.hidden && !resting) request();
      return;
    }
    if (software) {
      followCover();
      // A cold software draw cannot be cancelled once submitted. Keep
      // navigation responsive during a series of jumps. Use the measured
      // first-draw cost only on a new camera, never on a tool interaction.
      const quiet = previewing ? Math.min(1600, Math.max(220, coldFrameMs * .1)) : 0;
      const wait=quiet-(performance.now()-lastInput);
      if (!softwareBusy && wait>0) {
        clearTimeout(settleTimer);
        settleTimer=setTimeout(request,wait+1);
        return;
      }
    } else if (previewing) {
      previewing = false;
    }
    if (softwareBusy || openingVisible() || (TOOLS.paused && firstFrame)) {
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
        if (avg > 30 && motionDpr > DPR_MIN) { motionDpr = Math.max(DPR_MIN, motionDpr - .25); perf.good = 0; }
        else if (avg < 19 && motionDpr < DPR_MAX) { if (++perf.good >= 3) { motionDpr = Math.min(DPR_MAX, motionDpr + .25); perf.good = 0; } }
        else perf.good = 0;
        perf.n = 0; perf.t = 0;
      }
    }
    // [S1] the last scroll, for the ?perf box: its longest frame, its average frame and any program built on first sight
    { const S = PERF.scroll, moving = !calm();
      if (moving && !S.on) { S.on = true; S.worst = 0; S.n = 0; S.t = 0; S.prog0 = PERF.sightPrograms; }
      else if (moving) { S.worst = Math.max(S.worst, raw); S.n++; S.t += raw; }
      else if (S.on) { S.on = false; if (S.n > 2) S.last = { worstMs: Math.round(S.worst), avgMs: Math.round(S.t / S.n * 10) / 10, frames: S.n, programs: PERF.sightPrograms - S.prog0 }; } }
    // Hold the sharp buffer for a tap or hover. Only real travel uses
    // the adaptive ratio. A pause restores all available physical pixels.
    // Do not change resolution on a direct chapter tap or when only
    // the browser chrome is moving.
    if (Math.abs(ys-target)>8) setDpr(motionDpr);
    else if (Math.abs(ys-target)<1 && now-lastInput>135) setDpr(DPR_MAX);
    const generation=bufferVersion;
    const coldStart=software && previewing ? performance.now() : 0;
    const submitted=render(p, dt);
    if (firstFrame && !software && !document.documentElement.classList.contains('live')) {
      document.documentElement.classList.add('live');
      worldStatus(p);
    }
    // A software renderer can finish much later
    // than rAF. Never queue a backlog of obsolete poses. Controls and
    // native scrolling keep running while that single frame completes.
    if (software) {
      softwareBusy=true;
      // The preserved buffer can wait off the compositor. Exposing a
      // still-busy drawing surface forces the first swap to wait on it.
      submitted.then(async sent => {
        if (sent) await renderer.waitForGPU();
        return sent;
      }).then(sent => {
        if (stopped) return;
        if (sent && coldStart) {
          coldFrameMs = Math.max(coldFrameMs, performance.now() - coldStart);
          stats.coldFrameMs = Math.round(coldFrameMs);
        }
        const current=clamp(scrollY / trackMax());
        if (sent && generation===bufferVersion && sameView(p,current) && !document.hidden && !openingVisible()) {
          softwarePose=p;
          previewing=false;
          gardenControls(current);
          if (!firstFrame) present();
          document.documentElement.classList.add('live');
          worldStatus(current);
        } else {
          softwarePose=-1;
          followCover();
        }
        softwareBusy=false;
        if (!document.hidden) request();
      }).catch(e=>{
        // clientWaitSync may reject without a value before the browser
        // delivers webglcontextlost. Retain a meaningful diagnostic.
        const api=stats.backend==='WebGL2'?'WebGL':stats.backend;
        const error=e || new Error(api+' unavailable: frame fence interrupted');
        stats.fenceError=String(error);
        stopRendering(error);
      });
      return;
    }
    if (!CAPTURE && !document.hidden) request();
  }
  function request() { if (!stopped && !queued && !CAPTURE) { queued = true; requestAnimationFrame(tick); } }
  function openingVisible() {
    return !CAPTURE && document.documentElement.matches('.room-active,.walk-focus,.coast-active,.special-active');
  }
  // A failed or dismissed room can uncover the world without a scroll.
  if (!CAPTURE) {
    let covered=openingVisible();
    new MutationObserver(()=>{
      const next=openingVisible();
      if (covered!==next && revealed) request();
      covered=next;
    }).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  }
  // Mobile browser chrome changes height many times during one swipe.
  // Resize the buffer once after it settles, rebuilding the path only on rotation.
  let resizeTimer;
  addEventListener('resize', () => {
    if (!revealed) return;
    clearTimeout(resizeTimer);
    const resize = () => {
      ++bufferVersion;
      DPR_MAX = maxDpr(); DPR_MIN = Math.min(DPR_MAX, LOW ? 1.25 : 1.5);
      motionDpr = Math.min(DPR_MAX, Math.max(DPR_MIN, motionDpr));
      dpr = DPR_MAX;
      renderer.setDrawingBufferSize(innerWidth, innerHeight, dpr);
      if (pathCache.P !== portrait()) buildPath();
      request();
    };
    if (coarse) resizeTimer = setTimeout(resize, 140);
    else resize();
  });
  addEventListener('scroll', () => {
    if (!revealed) return;
    if (software) { lastInput=performance.now(); followCover(); }
    request();
  }, { passive: true });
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
      backend: stats.backend, drawCalls: stats.calls, renderCalls: stats.renders, triangles: stats.triangles, points: stats.points,
      programs: PERF.programs, programsAfterReveal: revealed ? PERF.programs - PERF.programsAtReveal : 0, programsOnSight: PERF.sightPrograms, lastScroll: PERF.scroll.last, shadowDrawn: shadowPolicy.stats.drawn, shadowKept: shadowPolicy.stats.kept, mirror: inlet.mirror ? { ...inlet.mirror.state } : null, warmSliceMaxMs: PERF.warmSliceMax || 0, warmed: software ? 'visible' : bgDone ? 'all' : `${bg.done}/${bg.total}`, programsAfterWarm: !software && bgDone ? PERF.programs - PERF.programsAtWarm : null, warmUpMs: PERF.warmMs, revealAtMs: Math.round(PERF.revealT),
      dpr, motionDpr, settledDpr:DPR_MAX, screenDpr: devicePixelRatio, canvas: `${cv.width}x${cv.height}`, css: `${innerWidth}x${innerHeight}`, p: +clamp(ys / trackMax()).toFixed(3), progress: PERF.progress };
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
        return { p: pp, tod: rig.tod, house: houseState, sky: skyState, calls: stats.calls, triangles: stats.triangles, dpr };
      },
      async loadAll() { await loadHouse(); await loadSky(); return { house: houseState, sky: skyState, houseMs: stats.houseMs, bloom: stats.bloom }; },
      stats,
      mem: () => memEstimate(),
      _dbg: { renderer, scene, camera, THREE, get H() { return H; } },
      // frame budget at this position: draw calls (objects passing three's frustum test) and the triangles and sprites
      // those draws hand the GPU (instanced meshes count every instance)
      budget() {
        let tris = 0, sprites = 0, objs = 0, draws = 0;
        const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        scene.traverseVisible((o) => {
          if (!o.geometry || !o.layers.test(camera.layers) || !(o.isMesh || o.isSprite || o.isLine)) return;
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
        return { drawCalls: draws, objects: objs, triangles: Math.round(tris), sprites };
      },
      probe() {
        const info = {}; for (const [k, v] of Object.entries(renderer.info.render)) if (typeof v === 'number') info[k] = v;
        const list = [];
        scene.traverseVisible((o) => { if (!o.isMesh || !o.geometry || !o.layers.test(camera.layers)) return; const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count; const t = (n / 3) * (o.isInstancedMesh ? o.count : 1); let c = o, path = []; while (c && path.length < 3) { path.push(c.name || c.type); c = c.parent; } list.push([Math.round(t), path.join('<'), o.isInstancedMesh ? o.count : 1]); });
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
    if (!software) previewing = false;
    // Pause the introductory draw before a software driver has to
    // service both queues. Dispose it only after the first real pose.
    if (software) introResting=true;
    // Native listeners keep a waiting chapter in sync during shader work.
    // Orientation or display density may have changed during compilation.
    DPR_MAX = maxDpr(); DPR_MIN = Math.min(DPR_MAX, LOW ? 1.25 : 1.5);
    dpr = DPR_MAX; motionDpr = Math.min(dpr, LOW ? 1.75 : 2);
    renderer.setDrawingBufferSize(innerWidth, innerHeight, dpr); buildPath();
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
    // Precompile just the opening on hardware. A software renderer
    // prepares visible materials in slices after the user stops.
    if (scrollY<trackMax()*.47) {
      if (!software) await warmUp();
      warmG.opening=true;
    }
    if (stopped) return;
    reveal(warmG.opening ? 'cave' : 'deep-link');
    // Yield two turns for the opening before starting the pavilion.
    // Software renders only the chapter the visitor actually stops on.
    await slot(); await slot();
    if (stopped) return;
    stats.backgroundAt = Math.round(performance.now());
    try {
      await loadHouseOnce();
      loadPhase = 2;
      await Promise.all([H.ensureAquariumLoaded(), HOST.envReady]);
      await plantTank();
      if (LOW) stats.texScaled = capTextures(1024);
      pinLights();
      stats.loadMs = Math.round(performance.now() - tLoad);
      if (software) {
        for (const k of ['opening','garden','pav','ocean','yacht','horizon']) warmG[k] = true;
        bgDone=true;
        request();
      } else await bgWarm();
    } catch (e) {
      stats.backgroundError = String(e);
      worldStatus(clamp(scrollY/trackMax()));
      if (software && !firstFrame) { stopRendering(e); return; }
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
  warmG.opening=true;
  reveal('ready');
  await bgWarm();
  window.__showcaseReady = true;
}

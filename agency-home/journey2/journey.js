// assembl homepage journey. One continuous scroll: glow-worm cave (dark) -> out of the cave mouth into a garden in bloom
// (strategy, creative, digital) -> through the garden to the house, which assembles from its plan (architecture) -> inside
// -> tools -> start. Rules: posters first; one live scene renders at a time; the next one is prewarmed (loaded, paused).
const LAB = 'https://' + 'lab.assembl.co.nz';
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (v, a, b) => clamp((v - a) / (b - a));
const win = (v, a, b, c, d) => ramp(v, a, b) * (1 - ramp(v, c, d));

const QS = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = !!(navigator.connection && navigator.connection.saveData);
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const LIVE = !QS.has('stills') && !reduced && !saveData && hasGL;
const phone = matchMedia('(max-width: 640px)').matches;

// ---- chapter map (p = progress through the scroll track, 0..1) ----
// cave 0 -> 0.15, out of the mouth 0.13 -> 0.2 (cross-fade, no white flash), then one house scene for garden, assembly and inside
const CAVE_END = 0.2, HOUSE_START = 0.165;
const caveT = (p) => ramp(p, 0.0, 0.16);
const houseU = (p) => ramp(p, HOUSE_START, 1.0);
// the house scene's own choreography: garden in bloom, plan lines, assembly, outside, inside
const HOUSE_KEYS = [[0, 0], [0.25, 0.2], [0.57, 0.575], [0.67, 0.78], [0.82, 0.9], [0.9, 1], [1, 1]];
const houseS = (u) => { for (let i = 1; i < HOUSE_KEYS.length; i++) { const [u0, s0] = HOUSE_KEYS[i - 1], [u1, s1] = HOUSE_KEYS[i]; if (u <= u1) return s0 + (s1 - s0) * ramp(u, u0, u1); } return 1; };

const CAPTIONS = [
  { a: 0.035, b: 0.11, side: 'right', k: '01 · Strategy', h: 'Know where you win.', p: 'We map how customers find, choose and come back to you, and where they drop off. Then we plan the moves that matter, including how you show up when they ask an assistant for help.' },
  { a: 0.11, b: 0.18, side: 'right', k: '02 · Creative', h: 'Work people stop for.', p: 'Campaigns, brand, film and imagery, made for New Zealand audiences and every channel they use.' },
  { a: 0.18, b: 0.255, side: 'right', k: '03 · Digital', h: 'Sites and journeys that do the work.', p: 'Websites, booking and enquiry flows, and product information that customers and their assistants can find, understand and act on.' },
  { a: 0.26, b: 0.37, k: '04 · The drawings', h: 'Start from what you already have.', p: 'Plan PDFs, elevations, a Revit model or an IFC file. We read the levels, walls, openings and rooms.' },
  { a: 0.37, b: 0.57, k: '04 · The model', h: 'The building assembles on its site.', p: 'Slab, walls, glazing and roof go up from the plan in daylight, so you can judge mass, light and outlook.' },
  { a: 0.58, b: 0.67, k: 'Outside as well', h: 'Decks, pool and planting.', p: 'Landscape and outdoor living sit in the same model, so the whole place reads as one.' },
  { a: 0.69, b: 0.83, k: '04 · Walk through it', h: 'Step inside before it’s built.', p: 'Clients walk the rooms in a browser, with nothing to install. Stills and a fly-through come from the same model.', cta: true },
  { a: 0.86, b: 1.01, side: 'right', k: '04 · Design detail', h: 'Down to the finishes.', p: 'Joinery, lighting and materials, even a planted aquarium set into the wall. Clients see each room as it will be lived in.', cta: true }
];

// ---- live scenes ----
const SCENES = {
  cave: { layer: $('layer-cave'), origin: LAB, src: () => `${LAB}/nz-planting-studio/waitomo-glowworm-caves?embed=hero&path=ride${phone ? '&quality=low' : ''}`, msg: (t) => ({ type: 'assembl-hero-scroll', t }), readyType: 'assembl-hero-ready', showOnLoad: 2200, title: 'Glow-worms in a cave, drawn live in your browser' },
  house: { layer: $('layer-house'), origin: location.origin, src: (t) => `/journey2/house?embed=journey&t=${t.toFixed(3)}`, msg: (t) => ({ type: 'assembl-house-t', t }), readyType: 'assembl-house-ready', showOnLoad: 0, title: 'A garden and a house, drawn live' },
  tank: { layer: $('layer-tank'), origin: location.origin, src: () => `/aquarium/?rec${phone ? '&low=1' : ''}`, msg: () => null, readyType: 'none', showOnLoad: 2600, title: 'A planted aquarium, drawn live' }
};
let live = null;          // name of the scene that should be live (rendering)
const lastT = { cave: -1, house: -1 };

function mount(name, t) {
  const S = SCENES[name];
  if (S.frame) return;
  const f = document.createElement('iframe');
  f.title = S.title; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
  f.allow = 'fullscreen';
  f.src = S.src(t);
  S.frame = f; S.ready = false; lastT[name] = -1;
  f.addEventListener('load', () => {
    if (S.frame !== f) return;
    send(name, t, true);
    if (S.showOnLoad) setTimeout(() => { if (S.frame === f) { f.classList.add('ready'); S.ready = true; } }, S.showOnLoad);
  });
  S.layer.appendChild(f);
}
function unmount(name) {
  const S = SCENES[name];
  if (!S.frame) return;
  S.frame.src = 'about:blank';
  S.frame.remove();
  S.frame = null; S.ready = false;
}
function send(name, t, force) {
  const S = SCENES[name];
  if (!S.frame || !S.frame.contentWindow) return;
  if (!force && Math.abs(lastT[name] - t) < 0.0005) return;
  lastT[name] = t;
  const m = S.msg(t); if (!m) return;
  try { S.frame.contentWindow.postMessage(m, S.origin); } catch { /* frame navigating */ }
}
// the house scene is prewarmed while the visitor is in the cave: it loads, draws one frame (shaders compiled), then pauses
let housePaused = null;
function pauseHouse(paused) {
  const S = SCENES.house;
  if (!S.frame || !S.frame.contentWindow || !S.ready || housePaused === paused) return;
  housePaused = paused;
  S.frame.contentWindow.postMessage({ type: 'assembl-house-pause', paused }, location.origin);
}
addEventListener('message', (e) => {
  for (const name in SCENES) {
    const S = SCENES[name];
    if (S.frame && e.source === S.frame.contentWindow && e.data && e.data.type === S.readyType) {
      S.frame.classList.add('ready'); S.ready = true;
      if (name === 'house') { housePaused = null; pauseHouse(live !== 'house' || document.hidden); }
    }
  }
});

// ---- DOM ----
const track = $('track'), warm = $('warm'), shade = $('shade'), opening = $('opening'), archHead = $('arch-head');
const caption = $('caption'), capK = $('cap-k'), capH = $('cap-h'), capP = $('cap-p'), capActions = $('cap-actions');
const liveLabel = $('live-label'), progress = $('progress'), caveLabel = $('cave-label');
const chaptersNav = $('chapters');
const chapterBtns = chaptersNav ? [...chaptersNav.querySelectorAll('button')] : [];
chapterBtns.forEach((btn) => btn.addEventListener('click', () => {
  if (btn.dataset.tools) { document.getElementById('tools')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); return; }
  const targetP = parseFloat(btn.dataset.p || '0');
  const maxY = Math.max(1, track.offsetHeight - innerHeight);
  window.scrollTo({ top: Math.round(targetP * maxY), behavior: reduced ? 'auto' : 'smooth' });
}));
const layers = { cave: SCENES.cave.layer, house: SCENES.house.layer, tank: SCENES.tank.layer };
const tankCredit = $('tank-credit');
let capIdx = -2;

function setCaption(i) {
  if (i === capIdx) return;
  capIdx = i;
  if (i < 0) { caption.classList.remove('on'); return; }
  const c = CAPTIONS[i];
  caption.classList.remove('on');
  setTimeout(() => {
    if (capIdx !== i) return;
    capK.textContent = c.k; capH.textContent = c.h; capP.textContent = c.p;
    capActions.hidden = !c.cta;
    caption.dataset.side = c.side || 'left';
    caption.classList.add('on');
  }, 160);
}

const ease = (t) => t * t * (3 - 2 * t);
let caveTNow = 0;
function frame() {
  const vh = innerHeight;
  const trackH = track.offsetHeight;
  const y = scrollY;
  const p = clamp(y / Math.max(1, trackH - vh));
  const pastTrack = y > trackH - vh * 0.35;        // tools section mostly on screen
  progress.style.transform = `scaleX(${clamp(y / Math.max(1, document.documentElement.scrollHeight - vh)).toFixed(4)})`;

  const ct = caveT(p), u = houseU(p);
  caveTNow = ct;
  // out of the mouth: the house layer (a garden in daylight) cross-fades in over the bright cave mouth.
  // A warm, low-opacity glow (never white) rides the cross-fade like eyes adjusting to daylight.
  const mix = ease(ramp(p, 0.128, 0.19));
  layers.house.style.opacity = Math.min(1, mix * 1.6).toFixed(3);
  // the daylight opens out from the cave mouth (centre) rather than a flat double exposure
  const R = (mix * 140).toFixed(1);
  layers.house.style.webkitMaskImage = layers.house.style.maskImage = mix >= 1 ? 'none' : `radial-gradient(circle at 50% 46%, #000 ${R}%, transparent ${(+R + 38).toFixed(1)}%)`;
  layers.house.classList.toggle('on', mix > 0 || prewarm);
  layers.cave.style.opacity = '1';
  layers.cave.classList.toggle('on', mix < 1);
  warm.style.opacity = (reduced ? 0 : 0.36 * Math.sin(Math.PI * ramp(p, 0.125, 0.2))).toFixed(3);
  // the cave scene itself zooms gently toward the mouth as it fades, and the garden settles from a slight zoom: matched motion
  layers.cave.style.transform = reduced ? '' : `scale(${(1 + 0.06 * ramp(p, 0.13, 0.2)).toFixed(4)})`;
  layers.house.style.transform = reduced ? '' : `scale(${(1.05 - 0.05 * ease(ramp(p, 0.14, 0.21))).toFixed(4)})`;
  shade.style.opacity = (0.75 + 0.25 * mix).toFixed(3);

  for (const img of layers.cave.querySelectorAll('[data-show-from]')) img.classList.toggle('show', ct >= +img.dataset.showFrom);
  for (const img of layers.house.querySelectorAll('[data-show-from]')) img.classList.toggle('show', u >= +img.dataset.showFrom);

  // chapter 1 words in the glow
  const openA = 1 - ramp(p, 0.035, 0.085);
  opening.style.opacity = openA.toFixed(3);
  opening.style.transform = `translate3d(0, ${(-30 * (1 - openA)).toFixed(1)}px, 0)`;
  opening.style.visibility = openA > 0.001 ? 'visible' : 'hidden';
  caveLabel.style.opacity = (1 - ramp(p, 0.1, 0.13)).toFixed(3);
  glowAlpha = 1 - ramp(ct, 0.62, 0.8);
  // extra glow only while it is dark: the lift eases off before the bright cave mouth, so the mouth never blows out to white
  if (SCENES.cave.frame) { const lift = 1 - ramp(ct, 0.5, 0.72), tame = ramp(ct, 0.72, 0.86); SCENES.cave.frame.style.filter = `brightness(${(1 + 0.3 * lift - 0.2 * tame).toFixed(3)}) saturate(${(1 + 0.2 * lift).toFixed(3)})`; }

  // architecture heading
  const headA = win(u, 0.255, 0.29, 0.38, 0.42);
  archHead.style.opacity = headA.toFixed(3);

  // caption
  let ci = -1;
  if (!pastTrack && mix >= 1) CAPTIONS.forEach((c, i) => { if (u >= c.a && u < c.b) ci = i; });
  setCaption(ci);

  // which scene should be live: cave until the cross-fade is done, then the house
  let want = null;
  // the aquarium: the house camera pushes in to the wall tank, then the live tank takes over (matched zoom)
  const tankMix = ease(ramp(u, 0.875, 0.93));
  layers.tank.style.opacity = tankMix.toFixed(3);
  layers.tank.classList.toggle('on', tankMix > 0 || !!SCENES.tank.frame);
  layers.tank.style.transform = reduced ? '' : `scale(${(1.12 - 0.12 * ease(ramp(u, 0.875, 0.96))).toFixed(4)})`;
  if (mix >= 1) layers.house.style.transform = reduced ? '' : `scale(${(1 + 0.1 * tankMix).toFixed(4)})`;
  tankCredit.classList.toggle('on', tankMix > 0.9 && !pastTrack);
  if (LIVE && liveAllowed && !pastTrack) want = p < 0.17 ? 'cave' : u > 0.9 ? 'tank' : 'house';
  if (want !== live) live = want;
  if (LIVE && liveAllowed) {
    if (live === 'cave' || (p < CAVE_END && !pastTrack)) mount('cave', ct);
    else if (SCENES.house.ready || !LIVE) unmount('cave');
    if (live === 'house' || prewarm) mount('house', houseS(u));
    if (pastTrack && !prewarm) unmount('house');
    if (u > 0.8 && !pastTrack) mount('tank', 0); else unmount('tank');
  }
  pauseHouse(live !== 'house');
  if (SCENES.cave.frame) send('cave', ct);
  if (SCENES.house.frame) send('house', houseS(u));

  const liveOn = ((live === 'house' && SCENES.house.ready && mix >= 1) || (live === 'tank' && SCENES.tank.ready));
  liveLabel.classList.toggle('on', liveOn && !pastTrack);
  document.body.dataset.scene = mix < 0.5 ? 'cave' : 'house';
  if (chaptersNav) {
    chaptersNav.classList.toggle('off', pastTrack);
    const active = p < 0.16 ? 0 : u < 0.26 ? 1 : u < 0.58 ? 2 : u < 0.69 ? 3 : u < 0.87 ? 4 : 5;
    chapterBtns.forEach((b, i) => b.classList.toggle('on', i === active));
  }
}

// glow-worm foreground: a few silk threads with glowing droplets hanging close to the camera, plus soft out-of-focus glows.
// Drawn on a 2D canvas over the cave so it reads unmistakably as glow-worms, even on the poster.
const glowCanvas = $('glow');
let glowAlpha = 1;
const THREADS = Array.from({ length: phone ? 7 : 11 }, (_, i) => {
  const r = (k) => { const x = Math.sin((i + 1) * 9301 + k * 4973) * 10000; return x - Math.floor(x); };
  return { x: 0.04 + 0.92 * ((i + r(1) * 0.6) / (phone ? 7 : 11)), len: 0.12 + r(2) * 0.34, depth: 0.4 + r(3) * 0.6, ph: r(4) * 6.28, drops: 5 + Math.floor(r(5) * 7) };
});
const BOKEH = Array.from({ length: phone ? 14 : 26 }, (_, i) => { const r = (k) => { const x = Math.sin((i + 3) * 7919 + k * 3331) * 10000; return x - Math.floor(x); }; return { x: r(1), y: r(2) * 0.42, s: 0.6 + r(3) * 1.4, ph: r(4) * 6.28 }; });
function drawGlow(time) {
  if (!glowCanvas) return;
  const dpr = Math.min(devicePixelRatio || 1, 2), w = glowCanvas.clientWidth, h = glowCanvas.clientHeight;
  if (glowCanvas.width !== Math.round(w * dpr)) { glowCanvas.width = Math.round(w * dpr); glowCanvas.height = Math.round(h * dpr); }
  const g = glowCanvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  glowCanvas.style.opacity = glowAlpha.toFixed(3);
  if (glowAlpha <= 0.001) return;
  const drift = caveTNow * h * 0.18, scale = Math.min(w, h) / 900;
  g.globalCompositeOperation = 'lighter';
  for (const b of BOKEH) {
    const x = b.x * w, y = b.y * h - drift * 0.4, r = (10 + 16 * b.s) * scale, a = 0.16 + 0.1 * Math.sin(time * 0.0007 + b.ph);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(170,250,255,${a})`); gr.addColorStop(0.5, `rgba(110,220,240,${a * 0.35})`); gr.addColorStop(1, 'rgba(80,200,230,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  for (const t of THREADS) {
    const sway = Math.sin(time * 0.0006 + t.ph) * 6 * t.depth * scale;
    const x0 = t.x * w + (caveTNow - 0.3) * 60 * t.depth, len = t.len * h * (0.7 + t.depth * 0.5), y0 = -4 - drift * t.depth;
    g.strokeStyle = `rgba(190,240,250,${0.18 * t.depth})`; g.lineWidth = Math.max(0.6, 1.1 * t.depth * scale);
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + sway * 0.5, y0 + len * 0.5, x0 + sway, y0 + len); g.stroke();
    for (let d = 1; d <= t.drops; d++) {
      const f = d / t.drops, yy = y0 + len * f, xx = x0 + sway * f * f;
      const core = (1.3 + 2.2 * t.depth * (0.5 + 0.5 * f)) * scale, halo = core * 4.2;
      const a = 0.55 + 0.45 * Math.sin(time * 0.0011 + t.ph + d);
      const gr = g.createRadialGradient(xx, yy, 0, xx, yy, halo);
      gr.addColorStop(0, `rgba(235,255,255,${0.95 * a})`); gr.addColorStop(0.22, `rgba(150,245,255,${0.55 * a})`); gr.addColorStop(1, 'rgba(90,220,240,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(xx, yy, halo, 0, 6.283); g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
}
let glowRaf = 0;
function glowLoop(time) { glowRaf = 0; if (scrollY < track.offsetHeight * 0.2 && !document.hidden) { drawGlow(time); if (!reduced) glowRaf = requestAnimationFrame(glowLoop); } }
const kickGlow = () => { if (!glowRaf) glowRaf = requestAnimationFrame(glowLoop); };

// live scenes wait until the page and its poster have painted
let liveAllowed = false, prewarm = false;
const allowLive = () => setTimeout(() => {
  liveAllowed = true; request();
  // prewarm the house scene in idle time while the visitor is still in the cave
  // phones: wait until the visitor is on their way through the cave, so two scenes never compete during first load
  const go = () => { if (phone && scrollY < track.offsetHeight * 0.06) { setTimeout(go, 700); return; } prewarm = true; request(); };
  if ('requestIdleCallback' in window) requestIdleCallback(() => setTimeout(go, phone ? 2500 : 900), { timeout: 4000 }); else setTimeout(go, 2000);
}, 250);
if (document.readyState === 'complete') allowLive(); else addEventListener('load', allowLive, { once: true });

let queued = false;
const request = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } };
addEventListener('scroll', () => { request(); kickGlow(); }, { passive: true });
kickGlow();
addEventListener('resize', request);
frame();
document.fonts && document.fonts.ready.then(request);

// tool thumbnails: dominant-colour block first, image fades in once decoded (never an empty black box)
for (const img of document.querySelectorAll('.thumb img')) {
  const done = () => img.classList.add('in');
  if (img.complete && img.naturalWidth) done(); else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', () => img.remove(), { once: true }); }
}

// hidden tab: stop the live scene quietly
document.addEventListener('visibilitychange', () => { housePaused = null; pauseHouse(document.hidden || live !== 'house'); kickGlow(); });

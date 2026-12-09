// assembl homepage journey (r11 — 60-120fps scroll & GPU governor). One scroll-tied spine, one offer per world:
// 01 cave (interactive 3D) -> 02 garden (landscape, planting, pools) -> 03 the house assembles from its plan (architecture)
// -> 04 inside (walk-throughs) -> 05 aquarium (craft and live detail) -> paper: 06 marine configurator, 07 live data, 08 strategy/creative/digital, 09 tools, start.
// Everything on screen is a function of scroll position (damped, reversible; native scroll, no scroll-jacking).
// Rules: posters first; at most one live scene renders at a time; off-screen scenes pause & unmount; zero layout reflows in frame().
const LAB = 'https://' + 'lab.assembl.co.nz';
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (v, a, b) => clamp((v - a) / (b - a));

const QS = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = !!(navigator.connection && navigator.connection.saveData);
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const LIVE = !QS.has('stills') && !reduced && !saveData && hasGL;
const phone = matchMedia('(max-width: 640px)').matches;

// ---- chapter map (p = progress through the scroll track, 0..1) ----
const CAVE_END = 0.2, HOUSE_START = 0.165;
const caveT = (p) => ramp(p, 0.0, 0.16);
const houseU = (p) => ramp(p, HOUSE_START, 1.0);
const HOUSE_KEYS = [[0, 0], [0.25, 0.2], [0.57, 0.575], [0.67, 0.78], [0.82, 0.9], [0.9, 1], [1, 1]];
const houseS = (u) => { for (let i = 1; i < HOUSE_KEYS.length; i++) { const [u0, s0] = HOUSE_KEYS[i - 1], [u1, s1] = HOUSE_KEYS[i]; if (u <= u1) return s0 + (s1 - s0) * ramp(u, u0, u1); } return 1; };

const uToP = (u) => HOUSE_START + u * (1 - HOUSE_START);
const FADE = 0.03;
const CHAPS = [
  { id: 'cave', a: 0, b: 0.115 },
  { id: 'garden', a: uToP(0.035), b: uToP(0.176) },
  { id: 'arch', a: uToP(0.192), b: uToP(0.672) },
  { id: 'inside', a: uToP(0.695), b: uToP(0.866) },
  { id: 'tank', a: uToP(0.89), b: 2 }
];
const BUILD = [[0.2, 'Set-out'], [0.27, 'Plan'], [0.32, 'Slab'], [0.41, 'Walls'], [0.45, 'Glazing'], [0.5, 'Roof'], [0.57, 'Fit-out'], [9, 'Built']];

// ---- live scenes ----
let currentMood = ['morning', 'golden', 'dusk'].includes(QS.get('mood')) ? QS.get('mood') : 'golden';
const SCENES = {
  cave: { layer: $('layer-cave'), origin: LAB, src: () => `${LAB}/nz-planting-studio/waitomo-glowworm-caves?embed=hero&path=ride${phone ? '&quality=low' : ''}`, msg: (t) => ({ type: 'assembl-hero-scroll', t }), readyType: 'assembl-hero-ready', showOnLoad: 2200, title: 'Glow-worms in a cave, drawn live in your browser' },
  house: { layer: $('layer-house'), origin: location.origin, src: (t) => `/journey2/house?embed=journey&t=${t.toFixed(3)}&mood=${currentMood}`, msg: (t) => ({ type: 'assembl-house-t', t }), readyType: 'assembl-house-ready', showOnLoad: 0, title: 'A garden and a house, drawn live' },
  tank: { layer: $('layer-tank'), origin: location.origin, src: () => `/aquarium/?rec${phone ? '&low=1' : ''}`, msg: () => null, readyType: 'none', showOnLoad: 0, title: 'A planted aquarium, drawn live',
    readyWhen: (f) => { const d = f.contentDocument; if (!d || !d.querySelector('canvas')) return false; const l = d.getElementById('loading'); return !l || l.classList.contains('out'); } }
};
let live = null;
const lastT = { cave: -1, house: -1 };
let isScrolling = false;
let scrollEndTimer = 0;
let pastTrackUnmountTimer = 0;

function signalScrollDpr(scrolling) {
  for (const name in SCENES) {
    const S = SCENES[name];
    if (S.frame && S.frame.contentWindow) {
      try { S.frame.contentWindow.postMessage({ type: 'assembl-scroll-dpr', scrolling }, S.origin); } catch {}
    }
  }
}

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
    if (S.readyWhen) {
      const t0 = performance.now();
      const poll = () => {
        if (S.frame !== f) return;
        let ok = false; try { ok = S.readyWhen(f); } catch {}
        if (ok) { f.classList.add('ready'); S.ready = true; request(); }
        else if (performance.now() - t0 < 180000) setTimeout(poll, 250);
      };
      poll();
    }
  });
  S.layer.appendChild(f);
}
function unmount(name) {
  const S = SCENES[name];
  if (!S.frame) return;
  S.frame.src = 'about:blank';
  S.frame.remove();
  S.frame = null; S.ready = false;
  if (name === 'house') housePaused = null;
}
function send(name, t, force) {
  const S = SCENES[name];
  if (!S.frame || !S.frame.contentWindow) return;
  if (!force && Math.abs(lastT[name] - t) < 0.0006) return;
  lastT[name] = t;
  const m = S.msg(t); if (!m) return;
  try { S.frame.contentWindow.postMessage(m, S.origin); } catch {}
}

let housePaused = null;
function pauseHouse(paused) {
  const S = SCENES.house;
  if (!S.frame || !S.frame.contentWindow || !S.ready || housePaused === paused) return;
  housePaused = paused;
  try { S.frame.contentWindow.postMessage({ type: 'assembl-house-pause', paused }, location.origin); } catch {}
}
let cavePaused = null;
function pauseCave(paused) {
  const S = SCENES.cave;
  if (!S.frame || !S.frame.contentWindow || cavePaused === paused) return;
  cavePaused = paused;
  try { S.frame.contentWindow.postMessage({ type: 'assembl-hero-pause', paused }, S.origin); } catch {}
}
function sendMood(mood, jump = false) {
  currentMood = mood;
  if (moodBtns.length) moodBtns.forEach((b) => b.classList.toggle('on', b.dataset.mood === mood));
  const S = SCENES.house;
  if (S.frame && S.frame.contentWindow) {
    try { S.frame.contentWindow.postMessage({ type: 'assembl-house-mood', mood, jump }, location.origin); } catch {}
  }
}
addEventListener('message', (e) => {
  for (const name in SCENES) {
    const S = SCENES[name];
    if (S.frame && e.source === S.frame.contentWindow && e.data && e.data.type === S.readyType) {
      S.frame.classList.add('ready'); S.ready = true;
      if (name === 'house') {
        housePaused = null;
        sendMood(currentMood, true);
        pauseHouse(live !== 'house' || document.hidden);
        request();
      }
    }
  }
});

// ---- DOM & cached layout metrics (zero forced reflows inside frame()) ----
const track = $('track'), warm = $('warm'), shade = $('shade');
const liveLabel = $('live-label'), progress = $('progress'), caveLabel = $('cave-label');
const buildBar = $('build-bar'), buildStep = $('build-step'), buildPct = $('build-pct');
const moodBar = $('mood-bar');
const moodBtns = moodBar ? [...moodBar.querySelectorAll('button')] : [];
moodBtns.forEach((b) => {
  b.classList.toggle('on', b.dataset.mood === currentMood);
  b.addEventListener('click', () => sendMood(b.dataset.mood, false));
});
const panels = CHAPS.map((c) => ({ ...c, el: document.querySelector(`[data-chap="${c.id}"]`), o: -1 }));
const paperSecs = ['marine', 'live', 'business', 'tools'].map((id) => ({ el: $(id), top: 1e9 }));
const chaptersNav = $('chapters');
const chapterBtns = chaptersNav ? [...chaptersNav.querySelectorAll('button')] : [];
const layers = { cave: SCENES.cave.layer, house: SCENES.house.layer, tank: SCENES.tank.layer };
const housePosters = [...layers.house.querySelectorAll('[data-show-from]')].map((el) => ({ el, from: +el.dataset.showFrom, shown: false }));
const tankCredit = $('tank-credit');

let cachedTrackH = 1, cachedDocScrollH = 1, cachedVh = innerHeight;
const trackMax = () => Math.max(1, cachedTrackH - cachedVh);
const goTo = (y) => window.scrollTo({ top: Math.round(y), behavior: reduced ? 'auto' : 'smooth' });
chapterBtns.forEach((btn) => btn.addEventListener('click', () => {
  const go = btn.dataset.go || '';
  if (go[0] === '#') { const el = $(go.slice(1)); if (el) goTo(el.getBoundingClientRect().top + scrollY); return; }
  const c = CHAPS.find((x) => x.id === go);
  if (c) goTo(c.a === 0 ? 0 : (c.a + FADE * 1.3) * trackMax());
}));

// Interactive Marine Fleet quick-preview pills (zero extra WebGL load on homepage)
const vesselPills = [...document.querySelectorAll('#vessel-pills .v-pill')];
const vesselSpecEl = $('vessel-spec');
const marineCta = $('marine-cta');
const marineCardLink = $('marine-card-link');
vesselPills.forEach((pill) => pill.addEventListener('click', () => {
  vesselPills.forEach((b) => b.classList.toggle('on', b === pill));
  if (vesselSpecEl) vesselSpecEl.textContent = pill.dataset.spec || '';
  const url = `${LAB}/architecture/yacht-configurator.html?vessel=${encodeURIComponent(pill.dataset.vessel || 'aotearoa64')}`;
  if (marineCta) marineCta.href = url;
  if (marineCardLink) marineCardLink.href = url;
}));

// Interactive Before -> After 2D Plan to 3D NZ Site Twin slider
const planCompare = $('plan-compare');
const planCompareRange = $('plan-compare-range');
if (planCompare && planCompareRange) {
  const syncCompare = () => planCompare.style.setProperty('--split', `${planCompareRange.value}%`);
  planCompareRange.addEventListener('input', syncCompare, { passive: true });
  syncCompare();
}

const asm = [...document.querySelectorAll('.asm')].map((el) => ({ el, i: parseFloat(el.style.getPropertyValue('--i')) || 0, top: 0, k: -1 }));
function measure() {
  cachedVh = innerHeight;
  cachedTrackH = track.offsetHeight;
  cachedDocScrollH = document.documentElement.scrollHeight;
  for (const s of paperSecs) if (s.el) s.top = s.el.getBoundingClientRect().top + scrollY;
  for (const a of asm) { const tf = a.el.style.transform; a.el.style.transform = ''; a.top = a.el.getBoundingClientRect().top + scrollY; a.el.style.transform = tf; a.k = -1; }
  for (const el of track.querySelectorAll('[data-anchor]')) { const c = CHAPS.find((x) => x.id === el.dataset.anchor); if (c) el.style.top = `${Math.round((c.a + FADE * 1.3) * trackMax())}px`; }
}

const ease = (t) => t * t * (3 - 2 * t);
let caveTNow = 0;
let ys = scrollY;
let lastMaskStr = '';
let lastCaveFilter = '';
let lastSceneAttr = '';

function frame() {
  const vh = cachedVh;
  const trackH = cachedTrackH;
  const p = clamp(ys / Math.max(1, trackH - vh));
  const pRaw = clamp(scrollY / Math.max(1, trackH - vh));
  const pastTrack = scrollY > trackH - vh * 0.35;
  progress.style.transform = `scaleX(${clamp(ys / Math.max(1, cachedDocScrollH - vh)).toFixed(4)})`;

  const ct = caveT(p), u = houseU(p), uRaw = houseU(pRaw);
  caveTNow = ct;

  const mix = ease(ramp(p, 0.128, 0.19));
  layers.house.style.opacity = Math.min(1, mix * 1.6).toFixed(3);
  const maskStr = mix <= 0.001 ? 'none' : mix >= 0.999 ? 'none' : `radial-gradient(circle at 50% 46%, #000 ${(mix * 140).toFixed(0)}%, transparent ${(mix * 140 + 38).toFixed(0)}%)`;
  if (maskStr !== lastMaskStr) {
    lastMaskStr = maskStr;
    layers.house.style.webkitMaskImage = layers.house.style.maskImage = maskStr;
  }
  layers.house.classList.toggle('on', mix > 0 || prewarm);
  layers.cave.style.opacity = '1';
  layers.cave.classList.toggle('on', mix < 1);
  warm.style.opacity = (reduced ? 0 : 0.36 * Math.sin(Math.PI * ramp(p, 0.125, 0.2))).toFixed(3);
  layers.cave.style.transform = reduced ? '' : `scale(${(1 + 0.06 * ramp(p, 0.13, 0.2)).toFixed(4)})`;
  layers.house.style.transform = reduced ? '' : `scale(${(1.05 - 0.05 * ease(ramp(p, 0.14, 0.21))).toFixed(4)})`;
  shade.style.opacity = (0.75 + 0.25 * mix).toFixed(3);

  for (const hp of housePosters) {
    const show = u >= hp.from;
    if (show !== hp.shown) { hp.shown = show; hp.el.classList.toggle('show', show); }
  }

  for (const c of panels) {
    if (!c.el) continue;
    const kin = c.a === 0 ? 1 : ease(ramp(p, c.a, c.a + FADE)), kout = ease(ramp(p, c.b - FADE * (c.a === 0 ? 2.4 : 1), c.b));
    const o = Math.round(kin * (1 - kout) * 1000) / 1000;
    if (o === c.o) continue;
    c.o = o;
    c.el.style.opacity = o;
    c.el.style.transform = reduced ? '' : `translate3d(0, ${((1 - kin) * 18 - kout * (c.a === 0 ? 34 : 18)).toFixed(1)}px, 0)`;
    c.el.style.visibility = o > 0.004 ? 'visible' : 'hidden';
    c.el.style.pointerEvents = c.a === 0 ? 'none' : o > 0.5 ? 'auto' : 'none';
    if (c.a === 0) {
      const act = c.el.querySelector('.chap-actions'); if (act) act.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
      const bp = c.el.querySelector('.buyer-pills'); if (bp) bp.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
    }
  }
  if (buildBar) {
    const s = houseS(u), k = ramp(s, 0.2, 0.57);
    buildBar.style.transform = `scaleX(${k.toFixed(3)})`;
    const pct = `${Math.round(k * 100)}%`, step = BUILD.find((b) => s < b[0])[1];
    if (buildPct.textContent !== pct) buildPct.textContent = pct;
    if (buildStep.textContent !== step) buildStep.textContent = step;
  }
  caveLabel.style.opacity = (1 - ramp(p, 0.1, 0.13)).toFixed(3);
  glowAlpha = 1 - ramp(ct, 0.62, 0.8);
  if (SCENES.cave.frame && !isScrolling) {
    const lift = 1 - ramp(ct, 0.55, 0.78), tame = ramp(ct, 0.78, 0.92);
    const flt = `brightness(${(1.16 + 0.24 * lift - 0.16 * tame).toFixed(2)}) saturate(${(1.36 + 0.22 * lift).toFixed(2)}) contrast(1.06)`;
    if (flt !== lastCaveFilter) { lastCaveFilter = flt; SCENES.cave.frame.style.filter = flt; }
  }

  let want = null;
  const tankMix = ease(ramp(u, 0.875, 0.93));
  layers.tank.style.opacity = tankMix.toFixed(3);
  layers.tank.classList.toggle('on', tankMix > 0 || !!SCENES.tank.frame);
  layers.tank.style.transform = reduced ? '' : `scale(${(1.12 - 0.12 * ease(ramp(u, 0.875, 0.96))).toFixed(4)})`;
  if (mix >= 1) layers.house.style.transform = reduced ? '' : `scale(${(1 + 0.1 * tankMix).toFixed(4)})`;
  tankCredit.classList.toggle('on', tankMix > 0.9 && !pastTrack);

  if (LIVE && liveAllowed && !pastTrack) want = pRaw < 0.17 ? 'cave' : uRaw > 0.9 ? 'tank' : 'house';
  if (want !== live) live = want;

  if (LIVE && liveAllowed) {
    if (live === 'cave' || (pRaw < CAVE_END && !pastTrack)) mount('cave', ct);
    else unmount('cave');

    if (!pastTrack && (live === 'house' || prewarm)) {
      if (pastTrackUnmountTimer) { clearTimeout(pastTrackUnmountTimer); pastTrackUnmountTimer = 0; }
      mount('house', houseS(uRaw));
    } else if (pastTrack && SCENES.house.frame && !pastTrackUnmountTimer) {
      // Free GPU context cleanly once visitor is reading the paper sections
      pastTrackUnmountTimer = setTimeout(() => {
        pastTrackUnmountTimer = 0;
        if (scrollY > cachedTrackH - cachedVh * 0.35) unmount('house');
      }, 1200);
    }

    if (uRaw > 0.8 && !pastTrack) mount('tank', 0); else unmount('tank');
  }
  pauseHouse(live !== 'house' || document.hidden || pastTrack);
  pauseCave(live !== 'cave' || document.hidden || pastTrack);
  if (SCENES.cave.frame && live === 'cave') send('cave', caveT(pRaw));
  if (SCENES.house.frame && live === 'house') send('house', houseS(uRaw));

  const liveOn = ((live === 'house' && SCENES.house.ready && mix >= 1) || (live === 'tank' && SCENES.tank.ready));
  liveLabel.classList.toggle('on', liveOn && !pastTrack);
  const houseControlsOn = (live === 'house' && SCENES.house.ready && mix >= 0.94 && u <= 0.86 && !pastTrack);
  if (moodBar) moodBar.classList.toggle('off', !houseControlsOn);
  const sceneAttr = mix < 0.5 ? 'cave' : 'house';
  if (sceneAttr !== lastSceneAttr) { lastSceneAttr = sceneAttr; document.body.dataset.scene = sceneAttr; }

  if (!reduced) for (const a of asm) {
    const k = Math.round(ease(clamp((ys + vh * 0.97 - a.top - a.i * vh * 0.04) / (vh * 0.3))) * 1000) / 1000;
    if (k === a.k) continue;
    a.k = k;
    a.el.style.opacity = k;
    a.el.style.transform = k >= 1 ? '' : `translate3d(0, ${((1 - k) * 46).toFixed(1)}px, 0) scale(${(0.965 + 0.035 * k).toFixed(4)})`;
  }

  if (chaptersNav) {
    let active = p < 0.14 ? 0 : 1;
    panels.forEach((c, i) => { if (i > 0 && p >= c.a - 0.01) active = i; });
    paperSecs.forEach((s, i) => { if (ys + vh * 0.5 >= s.top) active = panels.length + i; });
    chaptersNav.classList.toggle('compact', scrollY > trackH - vh * 0.75);
    chapterBtns.forEach((b, i) => b.classList.toggle('on', i === active));
  }
}

// Waitomo Arachnocampa luminosa bioluminescent atmosphere — GPU-governed sprite renderer:
// Pre-bakes a single 64x64 radial glow sprite once instead of allocating 300+ radial gradients per frame,
// caps DPR at 1.25 (1.0 during scroll), throttles to ~30fps, and pauses completely past the cave.
const glowCanvas = $('glow');
let glowAlpha = 1;
const glowSprite = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(235, 255, 255, 0.92)');
  gr.addColorStop(0.2, 'rgba(115, 240, 255, 0.54)');
  gr.addColorStop(0.52, 'rgba(42, 185, 232, 0.16)');
  gr.addColorStop(1, 'rgba(20, 120, 180, 0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
  return c;
})();

const pr = (seed) => { const x = Math.sin(seed * 9301 + 49297) * 10000; return x - Math.floor(x); };
const THREADS = Array.from({ length: phone ? 8 : 13 }, (_, i) => ({
  x: 0.03 + 0.94 * ((i + pr(i * 7 + 1) * 0.65) / (phone ? 8 : 13)),
  len: 0.11 + pr(i * 7 + 2) * 0.30,
  depth: 0.42 + pr(i * 7 + 3) * 0.58,
  ph: pr(i * 7 + 4) * 6.28,
  drops: 5 + Math.floor(pr(i * 7 + 5) * 6)
}));
const WORMS = Array.from({ length: phone ? 48 : 96 }, (_, i) => {
  const band = (i % 3) * 0.14;
  const x = pr(i * 11 + 3);
  const arch = 0.06 + band + Math.sin(x * Math.PI) * 0.10 + (pr(i * 11 + 5) - 0.5) * 0.16;
  return { x, y: clamp(arch, 0.02, 0.48), s: 0.55 + pr(i * 11 + 7) * 1.45, ph: pr(i * 11 + 9) * 6.28, sp: 0.0007 + pr(i * 11 + 13) * 0.0010 };
});
const REFLS = Array.from({ length: phone ? 14 : 26 }, (_, i) => ({
  x: pr(i * 13 + 2), y: 0.66 + pr(i * 13 + 4) * 0.28, w: 12 + pr(i * 13 + 6) * 34, ph: pr(i * 13 + 8) * 6.28
}));

let lastGlowTime = 0;
function drawGlow(time) {
  if (!glowCanvas) return;
  const dpr = isScrolling ? 1.0 : Math.min(devicePixelRatio || 1, 1.25);
  const w = glowCanvas.clientWidth, h = glowCanvas.clientHeight;
  if (!w || !h) return;
  const tw = Math.round(w * dpr), th = Math.round(h * dpr);
  if (glowCanvas.width !== tw || glowCanvas.height !== th) { glowCanvas.width = tw; glowCanvas.height = th; }
  const g = glowCanvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  glowCanvas.style.opacity = glowAlpha.toFixed(3);
  if (glowAlpha <= 0.005) return;

  const drift = caveTNow * h * 0.18, scale = Math.min(w, h) / 900;
  g.globalCompositeOperation = 'lighter';

  // 1) Cavern dome nebula haze
  const dome = g.createRadialGradient(w * 0.5, h * 0.14 - drift * 0.3, 0, w * 0.5, h * 0.18 - drift * 0.3, Math.max(w, h) * 0.62);
  dome.addColorStop(0, 'rgba(72, 224, 255, 0.22)');
  dome.addColorStop(0.45, 'rgba(34, 178, 228, 0.12)');
  dome.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = dome; g.fillRect(0, 0, w, h * 0.68);

  // 2) Ceiling glow-worm constellations via pre-baked sprite
  for (const b of WORMS) {
    const x = b.x * w + (caveTNow - 0.2) * (b.x - 0.5) * 90 * b.s;
    const y = b.y * h - drift * (0.25 + b.s * 0.12);
    const pulse = 0.62 + 0.38 * Math.sin(time * b.sp + b.ph);
    const r = (10 + 18 * b.s) * scale;
    g.globalAlpha = pulse;
    g.drawImage(glowSprite, x - r, y - r, r * 2, r * 2);
  }

  // 3) Hanging beaded silk snare threads
  for (const t of THREADS) {
    const sway = Math.sin(time * 0.00055 + t.ph) * 6.5 * t.depth * scale;
    const x0 = t.x * w + (caveTNow - 0.3) * 70 * t.depth;
    const len = t.len * h * (0.72 + t.depth * 0.48), y0 = -6 - drift * t.depth;
    g.globalAlpha = 1;
    g.strokeStyle = `rgba(165, 240, 255, ${(0.20 * t.depth).toFixed(3)})`;
    g.lineWidth = Math.max(0.6, 1.05 * t.depth * scale);
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + sway * 0.5, y0 + len * 0.5, x0 + sway, y0 + len); g.stroke();
    for (let d = 0; d <= t.drops; d++) {
      const f = d / t.drops, yy = y0 + len * f, xx = x0 + sway * f * f;
      const isLarva = d === 0;
      const halo = (isLarva ? 18 : (5 + 8.5 * t.depth * (0.45 + 0.55 * f))) * scale;
      g.globalAlpha = 0.55 + 0.45 * Math.sin(time * 0.0011 + t.ph + d * 0.9);
      g.drawImage(glowSprite, xx - halo, yy - halo, halo * 2, halo * 2);
    }
  }

  // 4) Subterranean river reflections via stretched sprite
  for (const r of REFLS) {
    const rx = r.x * w + Math.sin(time * 0.0009 + r.ph) * 10 * scale;
    const ry = r.y * h + drift * 0.14;
    const rw = r.w * scale * (0.85 + 0.3 * Math.sin(time * 0.0014 + r.ph)) * 1.6;
    const rh = rw * 0.16;
    g.globalAlpha = 0.18 + 0.12 * Math.sin(time * 0.0012 + r.ph);
    g.drawImage(glowSprite, rx - rw, ry - rh, rw * 2, rh * 2);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

let glowRaf = 0;
function glowLoop(time) {
  glowRaf = 0;
  if (scrollY < cachedTrackH * 0.2 && !document.hidden && glowAlpha > 0.005) {
    if (!isScrolling && time - lastGlowTime >= 32) {
      lastGlowTime = time;
      drawGlow(time);
    }
    if (!reduced) glowRaf = requestAnimationFrame(glowLoop);
  }
}
const kickGlow = () => { if (!glowRaf && scrollY < cachedTrackH * 0.2 && !document.hidden) glowRaf = requestAnimationFrame(glowLoop); };

// live scenes wait until the page and its poster have painted
let liveAllowed = false, prewarm = false;
const allowLive = () => setTimeout(() => {
  liveAllowed = true; request();
  const go = () => { if (phone && scrollY < cachedTrackH * 0.06) { setTimeout(go, 700); return; } prewarm = true; request(); };
  if ('requestIdleCallback' in window) requestIdleCallback(() => setTimeout(go, phone ? 2500 : 900), { timeout: 4000 }); else setTimeout(go, 2000);
}, 250);
if (document.readyState === 'complete') allowLive(); else addEventListener('load', allowLive, { once: true });

// damped scroll: native scroll sets the target; each frame eases toward it until it settles
let queued = false, lastTick = 0;
const tick = (now) => {
  queued = false;
  const dt = Math.min(0.25, Math.max(0.001, (now - lastTick) / 1000)); lastTick = now;
  const target = scrollY;
  ys = reduced ? target : ys + (target - ys) * (1 - Math.exp(-12 * dt));
  if (Math.abs(target - ys) < 0.4) ys = target;
  frame();
  if (ys !== target) request();
};
const request = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };

addEventListener('scroll', () => {
  if (!isScrolling) { isScrolling = true; signalScrollDpr(true); }
  clearTimeout(scrollEndTimer);
  scrollEndTimer = setTimeout(() => {
    isScrolling = false;
    signalScrollDpr(false);
    kickGlow();
  }, 150);
  request();
  kickGlow();
}, { passive: true });

measure();
if (!reduced) drawGlow(performance.now());
kickGlow();
addEventListener('resize', () => { measure(); request(); }, { passive: true });
frame();
document.fonts && document.fonts.ready.then(() => { measure(); request(); });
if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); request(); }).observe(document.querySelector('.paper'));

for (const img of document.querySelectorAll('.thumb img')) {
  const done = () => img.classList.add('in');
  if (img.complete && img.naturalWidth) done(); else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', () => img.remove(), { once: true }); }
}

document.addEventListener('visibilitychange', () => {
  housePaused = null;
  cavePaused = null;
  pauseHouse(document.hidden || live !== 'house');
  pauseCave(document.hidden || live !== 'cave');
  kickGlow();
});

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
  { a: 0.035, b: 0.11, side: 'right', k: '01 · Tangible AI & Strategy', h: 'Business solutions you can actually see.', p: 'We turn AI into working tools for your team and clients — from agent-ready digital journeys and automated workflows to live 3D tools that help customers decide faster.' },
  { a: 0.11, b: 0.185, side: 'right', k: '02 · Landscape & Planting', h: 'Gardens, planting and pools in live 3D.', p: 'Built for landscape designers, growers and pool builders: lay out native planting, seasonal bloom, decks and pools on the real site, with indicative NZ pricing as you design.', cta: 'landscape' },
  { a: 0.185, b: 0.255, side: 'right', k: '03 · Agent-Ready Digital', h: 'Found by customers — and their AI.', p: 'Fast websites, structured product data and clear enquiry flows so people — and ChatGPT, Claude or Google — understand your business and recommend you.' },
  { a: 0.26, b: 0.37, k: '04 · Architecture · Plans to 3D', h: 'Start from the drawings you already have.', p: 'Drop a floor plan PDF, Revit export or IFC model. Our AI reads the levels, walls, openings and rooms and places the building on its real New Zealand site.', cta: 'arch' },
  { a: 0.37, b: 0.57, k: '04 · Architecture · On site', h: 'Judge mass, sunlight and outlook early.', p: 'Slab, walls, glazing and roof assemble in real daylight so architects, builders and clients align faster with fewer costly variations.' },
  { a: 0.58, b: 0.67, k: '05 · Landscape & Outdoor Living', h: 'Architecture, decks, pool and planting as one.', p: 'House, pool, terraces and coastal planting live in the same interactive model — helping architects and landscapers sell the complete place together.', cta: 'landscape' },
  { a: 0.69, b: 0.83, k: '06 · Walk Through It', h: 'Step inside before a single nail is driven.', p: 'Clients walk the rooms on any browser or phone, with nothing to install. Share one link for live walkthroughs, stills and fly-throughs.', cta: 'arch' },
  { a: 0.86, b: 1.01, side: 'right', k: '07 · Tangible AI · Craft', h: 'Every finish, workflow and data feed — assembled.', p: 'From bespoke interiors and living aquascapes to live civic data and custom AI business tools, built for Aotearoa teams ready to move faster.', cta: 'arch' }
];

// ---- live scenes ----
let currentMood = ['morning', 'golden', 'dusk'].includes(QS.get('mood')) ? QS.get('mood') : 'golden';
const SCENES = {
  cave: { layer: $('layer-cave'), origin: LAB, src: () => `${LAB}/nz-planting-studio/waitomo-glowworm-caves?embed=hero&path=ride${phone ? '&quality=low' : ''}`, msg: (t) => ({ type: 'assembl-hero-scroll', t }), readyType: 'assembl-hero-ready', showOnLoad: 2200, title: 'Glow-worms in a cave, drawn live in your browser' },
  house: { layer: $('layer-house'), origin: location.origin, src: (t) => `/journey2/house?embed=journey&t=${t.toFixed(3)}&mood=${currentMood}`, msg: (t) => ({ type: 'assembl-house-t', t }), readyType: 'assembl-house-ready', showOnLoad: 0, title: 'A garden and a house, drawn live' },
  // the tank has no ready message, so the page watches it (same origin): its own loading panel is taken down only once the
  // tank has drawn a few frames. Until then the still of the tank stays up, so the chapter is never a black screen.
  tank: { layer: $('layer-tank'), origin: location.origin, src: () => `/aquarium/?rec${phone ? '&low=1' : ''}`, msg: () => null, readyType: 'none', showOnLoad: 0, title: 'A planted aquarium, drawn live',
    readyWhen: (f) => { const d = f.contentDocument; if (!d || !d.querySelector('canvas')) return false; const l = d.getElementById('loading'); return !l || l.classList.contains('out'); } }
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
    if (S.readyWhen) {
      const t0 = performance.now();
      const poll = () => {
        if (S.frame !== f) return;
        let ok = false; try { ok = S.readyWhen(f); } catch { /* frame navigating */ }
        if (ok) { f.classList.add('ready'); S.ready = true; request(); }
        else if (performance.now() - t0 < 180000) setTimeout(poll, 250);   // never ready: the still stays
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
function sendMood(mood, jump = false) {
  currentMood = mood;
  if (moodBtns.length) moodBtns.forEach((b) => b.classList.toggle('on', b.dataset.mood === mood));
  const S = SCENES.house;
  if (S.frame && S.frame.contentWindow) {
    try { S.frame.contentWindow.postMessage({ type: 'assembl-house-mood', mood, jump }, location.origin); } catch { /* frame navigating */ }
  }
}
const hotspotEls = new Map();
function updateHotspots(pins) {
  if (!hotspotsEl || !Array.isArray(pins)) return;
  const maxPins = phone ? 2 : 4;
  const minX = phone ? 12 : 8, maxX = phone ? 88 : 83;
  const minY = phone ? 20 : 14, maxY = phone ? 56 : 74;
  const capOn = caption.classList.contains('on');
  const capSide = caption.dataset.side || 'left';
  const kept = [];
  for (const p of pins) {
    if (kept.length >= maxPins) break;
    if (!p || !p.id || !p.url) continue;
    const rawX = Number(p.x), rawY = Number(p.y);
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) continue;
    // Skip pins that project outside the safe viewport instead of falsely clamping them onto unrelated objects
    if (rawX < minX || rawX > maxX || rawY < minY || rawY > maxY) continue;
    // Skip pins that would hide behind the active caption card
    if (capOn && !phone) {
      if (capSide === 'left' && rawX < 36 && rawY > 56) continue;
      if (capSide === 'right' && rawX > 64 && rawY > 56) continue;
    }
    const x = rawX;
    let y = rawY;
    for (const prev of kept) {
      if (Math.abs(prev.x - x) < (phone ? 28 : 16) && Math.abs(prev.y - y) < 8.5) {
        y = clamp(y - 9.5, minY, maxY);
      }
    }
    kept.push({ id: p.id, label: p.label, url: p.url, x, y });
  }
  const activeIds = new Set(kept.map((p) => p.id));
  for (const [id, el] of hotspotEls) {
    if (!activeIds.has(id)) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; }
  }
  for (const p of kept) {
    let el = hotspotEls.get(p.id);
    if (!el) {
      el = document.createElement('a');
      el.className = 'hotspot';
      el.target = '_blank';
      el.rel = 'noopener';
      const lbl = document.createElement('span');
      lbl.textContent = p.label;
      const arr = document.createElement('span');
      arr.className = 'hs-arr';
      arr.setAttribute('aria-hidden', 'true');
      arr.textContent = '↗';
      el.append(lbl, arr);
      hotspotsEl.appendChild(el);
      hotspotEls.set(p.id, el);
    }
    el.href = p.url;
    el.style.left = `${p.x.toFixed(2)}%`;
    el.style.top = `${p.y.toFixed(2)}%`;
    el.style.opacity = '1';
    el.style.pointerEvents = '';
  }
}
addEventListener('message', (e) => {
  if (SCENES.house.frame && e.source === SCENES.house.frame.contentWindow && e.data && e.data.type === 'assembl-house-pins') {
    updateHotspots(e.data.pins);
    return;
  }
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

// ---- DOM ----
const track = $('track'), warm = $('warm'), shade = $('shade'), opening = $('opening'), archHead = $('arch-head');
const caption = $('caption'), capK = $('cap-k'), capH = $('cap-h'), capP = $('cap-p'), capActions = $('cap-actions'), capStudio = $('cap-studio');
const liveLabel = $('live-label'), progress = $('progress'), caveLabel = $('cave-label');
const hotspotsEl = $('hotspots'), moodBar = $('mood-bar');
const moodBtns = moodBar ? [...moodBar.querySelectorAll('button')] : [];
moodBtns.forEach((b) => {
  b.classList.toggle('on', b.dataset.mood === currentMood);
  b.addEventListener('click', () => sendMood(b.dataset.mood, false));
});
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
    if (capStudio && c.cta) {
      if (c.cta === 'landscape') {
        capStudio.textContent = 'Open Landscape & Pool Studio';
        capStudio.href = `${LAB}/nz-planting-studio/assembl-landscape-pool-pro.html`;
      } else {
        capStudio.textContent = 'Open Plan-to-3D Studio';
        capStudio.href = `${LAB}/plan-studio/twins/drop/`;
      }
    }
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
  // Bioluminescent Waitomo lift: dreamy cyan-turquoise glow while in the dark cave, easing smoothly into daylight
  if (SCENES.cave.frame) {
    const lift = 1 - ramp(ct, 0.55, 0.78), tame = ramp(ct, 0.78, 0.92);
    SCENES.cave.frame.style.filter = `brightness(${(1.16 + 0.24 * lift - 0.16 * tame).toFixed(3)}) saturate(${(1.36 + 0.22 * lift).toFixed(3)}) contrast(1.06)`;
  }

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
  const houseControlsOn = (live === 'house' && SCENES.house.ready && mix >= 0.94 && u <= 0.86 && !pastTrack);
  if (moodBar) moodBar.classList.toggle('off', !houseControlsOn);
  if (hotspotsEl) hotspotsEl.classList.toggle('off', !(houseControlsOn && u >= 0.04));
  document.body.dataset.scene = mix < 0.5 ? 'cave' : 'house';
  if (chaptersNav) {
    chaptersNav.classList.toggle('off', pastTrack);
    const active = p < 0.16 ? 0 : u < 0.26 ? 1 : u < 0.58 ? 2 : u < 0.69 ? 3 : u < 0.87 ? 4 : 5;
    chapterBtns.forEach((b, i) => b.classList.toggle('on', i === active));
  }
}

// Waitomo Arachnocampa luminosa bioluminescent atmosphere (lightweight 2D canvas, paused automatically past the cave):
// soft cyan cavern-dome halation, Milky-Way ceiling glow-worm constellations, swaying beaded silk snare threads,
// and silky subterranean black-river light reflections.
const glowCanvas = $('glow');
let glowAlpha = 1;
const pr = (seed) => { const x = Math.sin(seed * 9301 + 49297) * 10000; return x - Math.floor(x); };
const THREADS = Array.from({ length: phone ? 9 : 15 }, (_, i) => ({
  x: 0.03 + 0.94 * ((i + pr(i * 7 + 1) * 0.65) / (phone ? 9 : 15)),
  len: 0.11 + pr(i * 7 + 2) * 0.30,
  depth: 0.42 + pr(i * 7 + 3) * 0.58,
  ph: pr(i * 7 + 4) * 6.28,
  drops: 6 + Math.floor(pr(i * 7 + 5) * 7)
}));
// Organic curving ceiling constellations (clustered along limestone arch bands like real Waitomo grotto)
const WORMS = Array.from({ length: phone ? 58 : 118 }, (_, i) => {
  const band = (i % 3) * 0.14;
  const x = pr(i * 11 + 3);
  const arch = 0.06 + band + Math.sin(x * Math.PI) * 0.10 + (pr(i * 11 + 5) - 0.5) * 0.16;
  return { x, y: clamp(arch, 0.02, 0.48), s: 0.55 + pr(i * 11 + 7) * 1.45, ph: pr(i * 11 + 9) * 6.28, sp: 0.0007 + pr(i * 11 + 13) * 0.0010 };
});
// Shimmering vertical water reflection streaks across the subterranean river
const REFLS = Array.from({ length: phone ? 18 : 34 }, (_, i) => ({
  x: pr(i * 13 + 2), y: 0.66 + pr(i * 13 + 4) * 0.28, w: 12 + pr(i * 13 + 6) * 34, ph: pr(i * 13 + 8) * 6.28
}));
function drawGlow(time) {
  if (!glowCanvas) return;
  const dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2), w = glowCanvas.clientWidth, h = glowCanvas.clientHeight;
  if (glowCanvas.width !== Math.round(w * dpr) || glowCanvas.height !== Math.round(h * dpr)) {
    glowCanvas.width = Math.round(w * dpr); glowCanvas.height = Math.round(h * dpr);
  }
  const g = glowCanvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  glowCanvas.style.opacity = glowAlpha.toFixed(3);
  if (glowAlpha <= 0.001) return;
  const drift = caveTNow * h * 0.18, scale = Math.min(w, h) / 900;
  g.globalCompositeOperation = 'lighter';

  // 1) Dreamy bioluminescent cavern dome nebula haze (deep electric cyan-turquoise bloom overhead)
  const dome = g.createRadialGradient(w * 0.5, h * 0.14 - drift * 0.3, 0, w * 0.5, h * 0.18 - drift * 0.3, Math.max(w, h) * 0.62);
  dome.addColorStop(0, 'rgba(72, 224, 255, 0.24)');
  dome.addColorStop(0.42, 'rgba(34, 178, 228, 0.14)');
  dome.addColorStop(0.78, 'rgba(18, 96, 152, 0.05)');
  dome.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = dome; g.fillRect(0, 0, w, h * 0.68);

  // 2) Bioluminescent ceiling glow-worm constellations (bright white-cyan core + soft turquoise optical halo)
  for (const b of WORMS) {
    const x = b.x * w + (caveTNow - 0.2) * (b.x - 0.5) * 90 * b.s;
    const y = b.y * h - drift * (0.25 + b.s * 0.12);
    const pulse = 0.62 + 0.38 * Math.sin(time * b.sp + b.ph);
    const haloR = (10 + 18 * b.s) * scale;
    const gr = g.createRadialGradient(x, y, 0, x, y, haloR);
    gr.addColorStop(0, `rgba(235, 255, 255, ${(0.88 * pulse).toFixed(3)})`);
    gr.addColorStop(0.16, `rgba(115, 240, 255, ${(0.52 * pulse).toFixed(3)})`);
    gr.addColorStop(0.48, `rgba(42, 185, 232, ${(0.18 * pulse).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(20, 120, 180, 0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, haloR, 0, 6.283); g.fill();
  }

  // 3) Hanging beaded silk snare threads catching cyan bioluminescence
  for (const t of THREADS) {
    const sway = Math.sin(time * 0.00055 + t.ph) * 6.5 * t.depth * scale;
    const x0 = t.x * w + (caveTNow - 0.3) * 70 * t.depth;
    const len = t.len * h * (0.72 + t.depth * 0.48), y0 = -6 - drift * t.depth;
    g.strokeStyle = `rgba(165, 240, 255, ${(0.20 * t.depth).toFixed(3)})`;
    g.lineWidth = Math.max(0.6, 1.05 * t.depth * scale);
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + sway * 0.5, y0 + len * 0.5, x0 + sway, y0 + len); g.stroke();
    // Glowing top larva anchor + beaded dew-droplets along the snare line
    for (let d = 0; d <= t.drops; d++) {
      const f = d / t.drops, yy = y0 + len * f, xx = x0 + sway * f * f;
      const isLarva = d === 0;
      const core = (isLarva ? 3.2 : (1.1 + 1.9 * t.depth * (0.45 + 0.55 * f))) * scale;
      const halo = core * (isLarva ? 6.0 : 4.5);
      const a = 0.55 + 0.45 * Math.sin(time * 0.0011 + t.ph + d * 0.9);
      const gr = g.createRadialGradient(xx, yy, 0, xx, yy, halo);
      gr.addColorStop(0, `rgba(240, 255, 255, ${(0.95 * a).toFixed(3)})`);
      gr.addColorStop(0.24, `rgba(110, 240, 255, ${(0.55 * a).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(40, 185, 225, 0)');
      g.fillStyle = gr; g.beginPath(); g.arc(xx, yy, halo, 0, 6.283); g.fill();
    }
  }

  // 4) Silky cyan-blue bioluminescent ripples reflected on the dark subterranean river below
  for (const r of REFLS) {
    const rx = r.x * w + Math.sin(time * 0.0009 + r.ph) * 10 * scale;
    const ry = r.y * h + drift * 0.14;
    const rw = r.w * scale * (0.85 + 0.3 * Math.sin(time * 0.0014 + r.ph));
    const a = 0.11 + 0.08 * Math.sin(time * 0.0012 + r.ph);
    const gr = g.createRadialGradient(rx, ry, 0, rx, ry, rw);
    gr.addColorStop(0, `rgba(120, 238, 255, ${a.toFixed(3)})`);
    gr.addColorStop(0.5, `rgba(38, 172, 220, ${(a * 0.42).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = gr;
    g.save(); g.translate(rx, ry); g.scale(1.6, 0.24);
    g.beginPath(); g.arc(0, 0, rw, 0, 6.283); g.fill();
    g.restore();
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
if (!reduced) drawGlow(performance.now());
kickGlow();
addEventListener('resize', request);
frame();
document.fonts && document.fonts.ready.then(request);

// tool thumbnails: dominant-colour block first, image fades in once decoded (never an empty black box)
for (const img of document.querySelectorAll('.thumb img')) {
  const done = () => img.classList.add('in');
  if (img.complete && img.naturalWidth) done(); else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', () => img.remove(), { once: true }); }
}

// interactive category filter for the live tools showcase
const toolFilterBtns = [...document.querySelectorAll('.tool-filters button')];
const toolCards = [...document.querySelectorAll('#tools .card[data-cat]')];
if (toolFilterBtns.length && toolCards.length) {
  toolFilterBtns.forEach((btn) => btn.addEventListener('click', () => {
    const cat = btn.dataset.cat || 'all';
    toolFilterBtns.forEach((b) => { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
    toolCards.forEach((card) => {
      const cats = (card.dataset.cat || '').split(' ');
      card.hidden = cat !== 'all' && !cats.includes(cat);
    });
  }));
}

// hidden tab: stop the live scene quietly
document.addEventListener('visibilitychange', () => { housePaused = null; pauseHouse(document.hidden || live !== 'house'); kickGlow(); });

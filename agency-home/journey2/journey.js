// assembl homepage journey. One continuous scroll: glow-worm cave (dark) -> into the light -> LiDAR flight over
// Tāmaki Makaurau (strategy, creative, digital) -> down to a site -> the pavilion house (architecture) -> tools -> start.
// Rules: posters first; only the current chapter's live scene is loaded; it is removed when the chapter is left.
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
const CAVE_END = 0.205, CITY_END = 0.505;
const caveT = (p) => ramp(p, 0.0, 0.19);
const cityT = (p) => ramp(p, 0.215, 0.49) * 0.58;          // harbour -> wharves -> city -> Domain -> a section in Parnell
const houseU = (p) => ramp(p, CITY_END, 1.0);
// the house scene's own choreography: approach, slab only (plan beat), walls/glass/roof rise, pool, inside
const HOUSE_KEYS = [[0, 0.2], [0.08, 0.29], [0.24, 0.335], [0.45, 0.56], [0.64, 0.78], [1, 1]];
const houseS = (u) => { for (let i = 1; i < HOUSE_KEYS.length; i++) { const [u0, s0] = HOUSE_KEYS[i - 1], [u1, s1] = HOUSE_KEYS[i]; if (u <= u1) return s0 + (s1 - s0) * ramp(u, u0, u1); } return 1; };

const CAPTIONS = [
  { scene: 'city', a: 0.07, b: 0.20, side: 'right', k: '01 · Strategy', h: 'Know where you win.', p: 'We map how customers find, choose and come back to you, and where they drop off. Then we plan the moves that matter, including how you show up when they ask an assistant for help.' },
  { scene: 'city', a: 0.20, b: 0.31, side: 'right', k: '02 · Creative', h: 'Work people stop for.', p: 'Campaigns, brand, film and imagery, made for New Zealand audiences and every channel they use.' },
  { scene: 'city', a: 0.31, b: 0.43, side: 'right', k: '03 · Digital', h: 'Sites and journeys that do the work.', p: 'Websites, booking and enquiry flows, and product information that customers and their assistants can find, understand and act on.' },
  { scene: 'city', a: 0.47, b: 0.585, side: 'right', k: '04 · Architecture', h: 'Down to a site.', p: 'Every building starts with a piece of land and a set of drawings.' },
  { scene: 'house', a: 0.06, b: 0.23, k: '01 · The drawings', h: 'Start from what you already have.', p: 'Plan PDFs, elevations, a Revit model or an IFC file. We read the levels, walls, openings and rooms.' },
  { scene: 'house', a: 0.24, b: 0.45, k: '02 · The model', h: 'The building rises on its site.', p: 'Walls, glazing and roof assemble from the plan and sit on the ground in daylight, so you can judge mass, light and outlook.' },
  { scene: 'house', a: 0.46, b: 0.64, k: 'Outside as well', h: 'Decks, pool and planting.', p: 'Landscape and outdoor living sit in the same model, so the whole place reads as one.' },
  { scene: 'house', a: 0.66, b: 1.01, k: '03 · Walk through it', h: 'Step inside before it’s built.', p: 'Clients walk the rooms in a browser, with nothing to install. Stills and a fly-through come from the same model.', cta: true }
];

// ---- live scenes ----
const SCENES = {
  cave: { layer: $('layer-cave'), origin: LAB, src: () => `${LAB}/nz-planting-studio/waitomo-glowworm-caves?embed=hero&path=exit${phone ? '&quality=low' : ''}`, msg: (t) => ({ type: 'assembl-hero-scroll', t }), readyType: 'assembl-hero-ready', showOnLoad: 2200, title: 'Glow-worms in a cave, drawn live in your browser' },
  city: { layer: $('layer-city'), origin: LAB, src: () => `${LAB}/landing/?embed=hero`, msg: (t) => ({ type: 'assembl-hero-scroll', t }), readyType: 'assembl-hero-ready', showOnLoad: 900, title: 'Auckland from LINZ LiDAR, drawn live' },
  house: { layer: $('layer-house'), origin: location.origin, src: (t) => `/journey2/house.html?embed=journey&t=${t.toFixed(3)}`, msg: (t) => ({ type: 'assembl-house-t', t }), readyType: 'assembl-house-ready', showOnLoad: 0, title: 'The pavilion house, drawn live' }
};
let live = null;          // name of the scene that should be live
let switchTimer = 0;
const lastT = { cave: -1, city: -1, house: -1 };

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
  try { S.frame.contentWindow.postMessage(S.msg(t), S.origin); } catch { /* frame navigating */ }
}
addEventListener('message', (e) => {
  for (const name in SCENES) {
    const S = SCENES[name];
    if (S.frame && e.source === S.frame.contentWindow && e.data && e.data.type === S.readyType) { S.frame.classList.add('ready'); S.ready = true; }
  }
});

// ---- DOM ----
const track = $('track'), wash = $('wash'), shade = $('shade'), opening = $('opening'), archHead = $('arch-head');
const plan = $('plan-card'), caption = $('caption'), capK = $('cap-k'), capH = $('cap-h'), capP = $('cap-p'), capActions = $('cap-actions');
const liveLabel = $('live-label'), progress = $('progress');
const layers = { cave: SCENES.cave.layer, city: SCENES.city.layer, house: SCENES.house.layer };
let capIdx = -2;

function setCaption(i) {
  if (i === capIdx) return;
  capIdx = i;
  if (i < 0) { caption.classList.remove('on'); return; }
  const c = CAPTIONS[i];
  caption.classList.remove('on');
  // swap words while hidden, then show
  setTimeout(() => {
    if (capIdx !== i) return;
    capK.textContent = c.k; capH.textContent = c.h; capP.textContent = c.p;
    capActions.hidden = !c.cta;
    caption.dataset.side = c.side || 'left';
    caption.classList.add('on');
  }, 160);
}

function frame() {
  const vh = innerHeight;
  const trackH = track.offsetHeight;
  const y = scrollY;
  const p = clamp(y / Math.max(1, trackH - vh));
  const pastTrack = y > trackH - vh * 0.35;        // tools section mostly on screen
  progress.style.transform = `scaleX(${clamp(y / Math.max(1, document.documentElement.scrollHeight - vh)).toFixed(4)})`;

  // layer visibility: cave -> (white wash) -> city -> crossfade -> house
  const ct = caveT(p), cy = cityT(p), u = houseU(p);
  const washA = reduced ? 0 : win(p, 0.165, 0.2, 0.21, 0.245);
  wash.style.opacity = washA.toFixed(3);
  const houseA = ramp(p, CITY_END - 0.02, CITY_END + 0.008);
  const cityOn = p >= CAVE_END;
  layers.cave.style.opacity = cityOn ? '0' : '1';
  layers.cave.classList.toggle('on', !cityOn);
  layers.city.style.opacity = cityOn ? '1' : '0';
  layers.city.classList.toggle('on', cityOn && houseA < 1);
  layers.house.style.opacity = houseA.toFixed(3);
  layers.house.classList.toggle('on', houseA > 0);
  shade.style.opacity = (cityOn && houseA < 1 ? 0.9 : 1).toString();

  // poster stand-ins follow each scene's own progress
  for (const img of layers.cave.querySelectorAll('[data-show-from]')) img.classList.toggle('show', ct >= +img.dataset.showFrom);
  for (const img of layers.house.querySelectorAll('[data-show-from]')) img.classList.toggle('show', u >= +img.dataset.showFrom);

  // chapter 1 words in the glow
  const openA = 1 - ramp(p, 0.035, 0.085);
  opening.style.opacity = openA.toFixed(3);
  opening.style.transform = `translate3d(0, ${(-30 * (1 - openA)).toFixed(1)}px, 0)`;
  opening.style.visibility = openA > 0.001 ? 'visible' : 'hidden';

  // chapter 4 heading and the plan drawing
  const headA = houseA >= 1 ? win(u, -0.01, 0.0, 0.2, 0.25) : 0;
  archHead.style.opacity = headA.toFixed(3);
  const planA = houseA >= 1 ? win(u, 0.05, 0.08, 0.27, 0.32) : 0;
  plan.style.opacity = planA.toFixed(3);
  plan.style.setProperty('--draw', reduced ? '0' : (1 - ramp(u, 0.05, 0.14)).toFixed(3));
  plan.style.setProperty('--labels', (reduced ? 1 : ramp(u, 0.13, 0.17)).toFixed(3));

  // caption
  let ci = -1;
  if (!pastTrack) CAPTIONS.forEach((c, i) => {
    const v = c.scene === 'city' ? (cityOn && houseA < 0.5 ? cy : -1) : (houseA >= 0.5 ? u : -1);
    if (v >= c.a && v < c.b) ci = i;
  });
  setCaption(ci);

  // which scene should be live
  let want = null;
  if (LIVE && liveAllowed && !pastTrack) want = p < CAVE_END ? 'cave' : p < CITY_END - 0.01 ? 'city' : 'house';
  if (want !== live) {
    live = want;
    clearTimeout(switchTimer);
    if (want) mount(want, want === 'cave' ? ct : want === 'city' ? cy : houseS(u));
    // keep the previous scene only until the new one is showing, then remove it (one live scene at a time)
    const tidy = () => { for (const n in SCENES) if (n !== live) unmount(n); };
    if (!want || (SCENES[want] && SCENES[want].ready)) tidy();
    else switchTimer = setTimeout(function wait(start = performance.now()) {
      if (!live || SCENES[live].ready || performance.now() - start > 4000) tidy();
      else switchTimer = setTimeout(() => wait(start), 200);
    }, 200);
  }
  if (SCENES.cave.frame) send('cave', ct);
  if (SCENES.city.frame) send('city', cy);
  if (SCENES.house.frame) send('house', houseS(u));

  const liveOn = (live === 'house' && SCENES.house.ready && houseA >= 1);
  liveLabel.classList.toggle('on', liveOn && !pastTrack);
  document.body.dataset.scene = !cityOn ? 'cave' : houseA < 0.5 ? 'city' : 'house';
}

// live scenes wait until the page and its poster have painted
let liveAllowed = false;
const allowLive = () => setTimeout(() => { liveAllowed = true; request(); }, 250);
if (document.readyState === 'complete') allowLive(); else addEventListener('load', allowLive, { once: true });

let queued = false;
const request = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } };
addEventListener('scroll', request, { passive: true });
addEventListener('resize', request);
frame();
document.fonts && document.fonts.ready.then(request);

// tool thumbnails: dominant-colour block first, image fades in once decoded (never an empty black box)
for (const img of document.querySelectorAll('.thumb img')) {
  const done = () => img.classList.add('in');
  if (img.complete && img.naturalWidth) done(); else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', () => img.remove(), { once: true }); }
}

// hidden tab: stop the live scene quietly
document.addEventListener('visibilitychange', () => {
  const S = SCENES.house;
  if (S.frame && S.frame.contentWindow) S.frame.contentWindow.postMessage({ type: 'assembl-house-pause', paused: document.hidden }, location.origin);
});

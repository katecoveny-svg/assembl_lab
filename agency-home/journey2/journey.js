// assembl homepage journey (r13). One scroll-tied spine, one offer per world:
// 01 cave (interactive 3D) -> 02 garden (landscape, planting, pools) -> 03 the house assembles from its set-out (architecture)
// -> 04 inside (walk-throughs) -> 05 aquarium (craft and live detail) -> paper: 06 strategy/creative/digital
// -> 07 the ending at night: the lab's Matariki sky, pinned on the paper and driven by scroll like the cave -> start.
// Everything on screen is a function of scroll position (damped, reversible; native scroll, no scroll-jacking).
// Rules: posters first; one live scene renders at a time; the next one is prewarmed (loaded, paused).
//
// Adding a chapter:
//  - on the paper (below the scroll track): add a section with data-rail="Label". The rail and the numbers follow.
//  - on the stage (a world on the scroll track): add its panel ([data-chap] + data-rail), a CHAPS entry for where it sits
//    on the track, a layer in #stage and, if it is live, a SCENES entry. The rail and the numbers follow.
const LAB = 'https://' + 'lab.assembl.co.nz';
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (v, a, b) => clamp((v - a) / (b - a));
const win = (v, a, b, c, d) => ramp(v, a, b) * (1 - ramp(v, c, d));

const QS = new URLSearchParams(location.search);
// the Matariki sky comes from the lab. For local checks only, ?labsky=http://127.0.0.1:<port> points it at a local copy.
const SKY_LAB = /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/.test(QS.get('labsky') || '') ? QS.get('labsky') : LAB;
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
// the house scene's own choreography (s): garden in bloom, set-out, assembly, outside, inside
// [u, s] pairs. The architecture chapter is u 0.192 -> 0.672: the slab is half down and the first wall starting as it opens (s 0.16), the house is
// built 60% of the way through (u 0.48, s 0.50), holds there, then the camera comes down to the outdoor view and goes inside.
const HOUSE_KEYS = [[0, 0], [0.192, 0.16], [0.48, 0.5], [0.57, 0.56], [0.67, 0.78], [0.82, 0.9], [0.9, 1], [1, 1]];
const houseS = (u) => { for (let i = 1; i < HOUSE_KEYS.length; i++) { const [u0, s0] = HOUSE_KEYS[i - 1], [u1, s1] = HOUSE_KEYS[i]; if (u <= u1) return s0 + (s1 - s0) * ramp(u, u0, u1); } return 1; };

// chapters in page progress p. Panels ease in over FADE after a and out over FADE before b.
const uToP = (u) => HOUSE_START + u * (1 - HOUSE_START);
const FADE = 0.03;
// rail: where the rail starts to show the chapter as current (default: just before a)
const CHAPS = [
  { id: 'cave', a: 0, b: 0.115 },
  { id: 'garden', a: uToP(0.035), b: uToP(0.176), rail: 0.14 },
  { id: 'arch', a: uToP(0.192), b: uToP(0.672) },
  { id: 'inside', a: uToP(0.695), b: uToP(0.866) },
  { id: 'tank', a: uToP(0.89), b: 2 }
];
// the build meter: stage names against the house scene's own assembly timetable (hero/scene.js, BUILD_T: change both).
// Each name shows until its s (a stage is named once its first pieces are visibly moving); the bar runs from the slab starting (BUILD_FROM) to the last piece settling (BUILD_TO).
const BUILD = [[0.115, 'Set-out'], [0.175, 'Slab'], [0.3, 'Walls'], [0.36, 'Glazing'], [0.43, 'Roof'], [0.5, 'Fit-out'], [9, 'Built']];
const BUILD_FROM = 0.115, BUILD_TO = 0.5;

// ---- live scenes ----
let currentMood = ['morning', 'golden', 'dusk'].includes(QS.get('mood')) ? QS.get('mood') : 'golden';
const SCENES = {
  cave: { layer: $('layer-cave'), origin: LAB, src: () => `${LAB}/nz-planting-studio/waitomo-glowworm-caves?embed=hero&path=ride`, msg: (t) => ({ type: 'assembl-hero-scroll', t }), readyType: 'assembl-hero-ready', showOnLoad: 2200, title: 'Glow-worms in a cave, drawn live in your browser' },
  house: { layer: $('layer-house'), origin: location.origin, src: (t) => `/journey2/house?embed=journey&t=${t.toFixed(3)}&mood=${currentMood}`, msg: (t) => ({ type: 'assembl-house-t', t }), readyType: 'assembl-house-ready', showOnLoad: 0, title: 'A garden and a house, drawn live' },
  // the tank has no ready message, so the page watches it (same origin): its own loading panel is taken down only once the
  // tank has drawn a few frames. Until then the still of the tank stays up, so the chapter is never a black screen.
  tank: { layer: $('layer-tank'), origin: location.origin, src: () => `/aquarium/?rec${phone ? '&low=1' : ''}`, msg: () => null, readyType: 'none', showOnLoad: 0, title: 'A planted aquarium, drawn live',
    readyWhen: (f) => { const d = f.contentDocument; if (!d || !d.querySelector('canvas')) return false; const l = d.getElementById('loading'); return !l || l.classList.contains('out'); } },
  // 07: the lab's Matariki sky. path=fly: t 0 to 0.5 moves in from the wide sky over the water, 0.5 to 0.8 flies out to the
  // cluster, 0.8 to 1 turns it (landing/EMBED.md). It paints its own still first, so it may show before its ready message.
  sky: { layer: $('layer-sky'), origin: SKY_LAB, src: () => `${SKY_LAB}/matariki-sky/?embed=hero&path=fly`, msg: (t) => ({ type: 'assembl-hero-scroll', t }), readyType: 'assembl-hero-ready', showOnLoad: 4000, title: 'The Matariki star cluster, drawn live in your browser' }
};
let live = null;          // name of the scene that should be live (rendering)
const lastT = { cave: -1, house: -1, sky: -1 };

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
    send(name, t, true); request();   // and the next frame sends where the page is now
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
// the house scene is prewarmed while the visitor is in the cave: it loads, draws one frame (shaders compiled), then pauses.
// Until it has drawn, the stills in its layer stand in: the garden, then the finished house from the build vantage.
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

// ---- DOM ----
const track = $('track'), warm = $('warm'), shade = $('shade'), opening = $('opening');
const liveLabel = $('live-label'), progress = $('progress'), caveLabel = $('cave-label');
const buildEl = $('build'), buildBar = $('build-bar'), buildStep = $('build-step'), buildPct = $('build-pct');
const moodBar = $('mood-bar');
const moodBtns = moodBar ? [...moodBar.querySelectorAll('button')] : [];
moodBtns.forEach((b) => {
  b.classList.toggle('on', b.dataset.mood === currentMood);
  b.addEventListener('click', () => sendMood(b.dataset.mood, false));
});
const panels = CHAPS.map((c) => ({ ...c, el: document.querySelector(`[data-chap="${c.id}"]`), o: -1 }));
const trackMax = () => Math.max(1, track.offsetHeight - innerHeight);
const goTo = (y) => window.scrollTo({ top: Math.round(y), behavior: reduced ? 'auto' : 'smooth' });
// Mount full-bleed Marine luxury yacht chapter, Horizontal 3D Gallery scroll, and full-bleed footer backdrop
// right before RAIL is collected so the chapter rail numbers 06 Marine, 07 3D Gallery, 08 Matariki sky automatically.
{
  const paper = document.querySelector('.paper');
  const sky = $('matariki');
  if (paper && sky && !$('marine')) {
    const marine = document.createElement('section');
    marine.className = 'marine-chap';
    marine.id = 'marine';
    marine.dataset.rail = 'Marine & yachts';
    marine.dataset.railAt = '0.18';
    marine.setAttribute('aria-labelledby', 'marine-h');
    marine.innerHTML = `
      <div class="marine-pin">
        <div class="marine-media" id="marine-media" aria-hidden="true">
          <img src="${LAB}/catalogue/shots/architecture__yacht-configurator.webp" alt="Aotearoa 64 SMY luxury motor yacht on Hauraki Gulf water" loading="lazy" decoding="async" width="1600" height="1028" />
        </div>
        <div class="marine-veil" aria-hidden="true"></div>
        <article class="chap glass marine-panel" id="marine-panel">
          <p class="mono chap-k"><span>06</span> Marine &amp; luxury yachts</p>
          <h2 id="marine-h">The boat is the order form.</h2>
          <p class="chap-p">Configure four New Zealand vessels, hull gelcoat, Burmese teak or U-Dek, cutaway interiors, live Waitematā swell and iPhone AR (.usdz).</p>
          <div class="vessel-pills" id="vessel-pills" role="group" aria-label="Preview vessel in fleet">
            <button type="button" class="v-pill on" data-vessel="aotearoa64" data-spec="LOA 20.4 m · Beam 5.5 m · Twin Volvo IPS · Est. NZD $5.85M indicative">Aotearoa 64 SMY</button>
            <button type="button" class="v-pill" data-vessel="waitemata46" data-spec="LOA 14.2 m · Beam 4.3 m · Hydraulic beach-club wings · Est. NZD $2.15M indicative">Waitematā 46</button>
            <button type="button" class="v-pill" data-vessel="hauraki850" data-spec="LOA 8.5 m · Hardtop alloy fisher · Twin outboards · Est. NZD $345k indicative">Hauraki 850 HT</button>
            <button type="button" class="v-pill" data-vessel="boi52cat" data-spec="LOA 15.8 m · Beam 7.4 m · Long-range power cat · Est. NZD $3.40M indicative">BOI 52 Cat</button>
          </div>
          <p class="mono vessel-spec" id="vessel-spec">LOA 20.4 m · Beam 5.5 m · Twin Volvo IPS · Est. NZD $5.85M indicative</p>
          <div class="chap-actions">
            <a class="btn btn-light" id="marine-cta" href="${LAB}/architecture/yacht-configurator.html">Configure live in 3D <span aria-hidden="true">↗</span></a>
            <a class="quiet" href="#start">Put this on your site <span aria-hidden="true">→</span></a>
          </div>
        </article>
      </div>`;
    const gal = document.createElement('section');
    gal.className = 'gal-chap';
    gal.id = 'tools';
    gal.dataset.rail = '3D Gallery';
    gal.dataset.railAt = '0.08';
    gal.setAttribute('aria-labelledby', 'gal-h');
    const slides = [
      { href: '/architecture/nz-architecture-configurator.html', shot: 'architecture__nz-architecture-configurator.webp', tag: 'Architecture · Soft NZ understorey + Nano Banana 3', title: 'NZ Architecture Configurator', desc: 'Cladding, roof pitch, glazing, flowing ponga & tussock understorey, and 1-click HEX-locked photo studies.', go: 'Open live 3D ↗' },
      { href: '/architecture/yacht-configurator.html', shot: 'architecture__yacht-configurator.webp', tag: 'Marine · 4 NZ vessels + iPhone AR', title: 'NZ Motor Yacht Fleet', desc: 'Swap vessels, hull paints, teak decking, cutaway interiors and live Waitematā swell telemetry.', go: 'Configure fleet ↗' },
      { href: '/nz-planting-studio/assembl-pbr-material-lab.html', shot: 'nz-planting-studio__assembl-pbr-material-lab.webp', tag: 'Materials · Colorsteel, Abodo & basalt', title: 'NZ PBR Material Lab', desc: 'Inspect real New Zealand cladding, charred timber and stone finishes under live coastal sun angles.', go: 'Inspect materials ↗' },
      { href: '/plan-studio/twins/drop/', shot: 'plan-studio__twins__drop.webp', tag: 'Local-first · PDF, IFC & GLB stay in browser', title: 'Plan-to-3D Studio', desc: 'Drop a floor plan and walk a furnished 3D home placed on real New Zealand ground.', go: 'Drop a plan ↗' },
      { href: '/auckland/fireworks/', shot: 'auckland__fireworks.webp', tag: 'Live NZ city · 10 Waitematā vantage points', title: 'Auckland Fireworks: Where to Watch', desc: 'Simulated Sky Tower New Year show over the 3D city from ten real harbour viewpoints.', go: 'Explore viewpoints ↗' },
      { href: '/auckland/live/', shot: 'auckland__live.webp', tag: 'Live telemetry · AT buses, trains & ferries', title: 'Auckland Live', desc: 'Tāmaki Makaurau’s harbour and public transport moving from live feeds in your browser.', go: 'Watch live ↗' }
    ];
    gal.innerHTML = `
      <div class="gal-pin">
        <header class="gal-head">
          <div>
            <p class="mono chap-k"><span>07</span> The 3D library · Local-first &amp; Privacy Act 2020 native</p>
            <h2 id="gal-h">Scroll the live worlds.</h2>
          </div>
          <div class="gal-head-r">
            <span class="mono gal-count" id="gal-count">01 / 06</span>
            <a class="quiet" href="${LAB}/">All 18 tools in the lab <span aria-hidden="true">↗</span></a>
          </div>
        </header>
        <div class="gal-viewport">
          <div class="gal-track" id="gal-track">${slides.map((s) => `
            <a class="gal-slide" href="${LAB}${s.href}">
              <div class="gal-img"><img src="${LAB}/catalogue/shots/${s.shot}" alt="${s.title}" loading="lazy" decoding="async" width="1200" height="770" /></div>
              <div class="gal-cap glass">
                <span class="mono gal-tag">${s.tag}</span>
                <h3>${s.title}</h3>
                <p>${s.desc}</p>
                <span class="mono gal-go">${s.go}</span>
              </div>
            </a>`).join('')}
          </div>
        </div>
        <div class="gal-bar" aria-hidden="true"><i id="gal-bar"></i></div>
      </div>`;
    paper.insertBefore(marine, sky);
    paper.insertBefore(gal, sky);
  }
  const closeSecEl = $('start');
  if (closeSecEl && !$('close-bg')) {
    const bg = document.createElement('div');
    bg.className = 'close-bg';
    bg.id = 'close-bg';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = '<img src="/journey2/house-outside.webp" alt="" loading="lazy" decoding="async" />';
    closeSecEl.insertBefore(bg, closeSecEl.firstChild);
  }
}

// The rail. One list, in page order: every [data-rail] element is an entry, numbered as it comes. An entry with a
// data-chap is a stage chapter (placed on the scroll track by CHAPS); any other is a paper section, found by where it sits.
const chaptersNav = $('chapters');
const RAIL = [...document.querySelectorAll('[data-rail]')].map((el, i) => {
  const num = String(i + 1).padStart(2, '0'), chap = CHAPS.find((c) => c.id === el.dataset.chap) || null;
  const k = el.querySelector('.chap-k span'); if (k) k.textContent = num;
  const btn = document.createElement('button'), n = document.createElement('span'), label = document.createElement('em');
  btn.type = 'button'; n.textContent = num; label.textContent = el.dataset.rail; btn.append(n, label);
  btn.addEventListener('click', () => goTo(chap ? (chap.a === 0 ? 0 : (chap.a + FADE * 1.3) * trackMax()) : el.getBoundingClientRect().top + scrollY + (+el.dataset.railAt || 0) * Math.max(0, el.offsetHeight - innerHeight)));
  if (chaptersNav) chaptersNav.appendChild(btn);
  return { el, chap, btn, top: 1e9 };
});
const layers = { cave: SCENES.cave.layer, house: SCENES.house.layer, tank: SCENES.tank.layer };
const tankCredit = $('tank-credit');
// 07 the Matariki sky (on the paper): its section, the two veils, the panel and the still's credit line
const skySec = $('matariki'), skyVeil = $('sky-veil'), skyPlum = $('sky-plum'), skyPanel = $('sky-panel'), skyCredit = $('sky-credit');
let skyTop = 1e9, skyH = 1;
// the aquarium sinks into night: deep tank water through plum-black to ink (no light band between)
const DUSK = ['#0d1a1c', '#0c1216', '#120b14', '#0b0609'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const dusk = (k) => { const x = clamp(k) * (DUSK.length - 1), i = Math.min(DUSK.length - 2, Math.floor(x)), f = x - i, a = DUSK[i], b = DUSK[i + 1]; return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * f)).join(',')})`; };
let skyVeilBg = '', skyO = { veil: -1, plum: -1, panel: -1 };

// scroll-assembled pieces of the paper sections (headings, columns): each eases into place as it rises into view
const asm = [...document.querySelectorAll('.asm')].map((el) => ({ el, i: parseFloat(el.style.getPropertyValue('--i')) || 0, top: 0, k: -1 }));
function measure() {
  for (const r of RAIL) if (!r.chap) r.top = r.el.getBoundingClientRect().top + scrollY;
  if (skySec) { skyTop = skySec.getBoundingClientRect().top + scrollY; skyH = skySec.offsetHeight; }
  for (const a of asm) { const tf = a.el.style.transform; a.el.style.transform = ''; a.top = a.el.getBoundingClientRect().top + scrollY; a.el.style.transform = tf; a.k = -1; }
  // the nav anchors sit where their chapter's panel is fully in
  for (const el of track.querySelectorAll('[data-anchor]')) { const c = CHAPS.find((x) => x.id === el.dataset.anchor); if (c) el.style.top = `${Math.round((c.a + FADE * 1.3) * trackMax())}px`; }
}

const ease = (t) => t * t * (3 - 2 * t);
let caveTNow = 0;
let ys = scrollY;        // damped scroll position: every DOM effect reads this, so motion is fluid and reverses exactly
function frame() {
  const vh = innerHeight;
  const trackH = track.offsetHeight;
  const p = clamp(ys / Math.max(1, trackH - vh));
  const pRaw = clamp(scrollY / Math.max(1, trackH - vh));      // live scenes damp themselves, so they get the raw position
  const pastTrack = scrollY > trackH - vh * 0.35;        // paper sections mostly on screen
  progress.style.transform = `scaleX(${clamp(ys / Math.max(1, document.documentElement.scrollHeight - vh)).toFixed(4)})`;

  const ct = caveT(p), u = houseU(p), uRaw = houseU(pRaw);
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

  for (const img of layers.house.querySelectorAll('[data-show-from]')) img.classList.toggle('show', u >= +img.dataset.showFrom);

  // chapter panels: opacity and offset are pure functions of scroll position (in from below, out upwards)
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
    if (c.a === 0) { const act = c.el.querySelector('.chap-actions'); if (act) act.style.pointerEvents = o > 0.5 ? 'auto' : 'none'; }
  }
  // the build meter ticks with the house going up
  if (buildBar) {
    const s = houseS(u), k = ramp(s, BUILD_FROM, BUILD_TO);
    buildBar.style.transform = `scaleX(${k.toFixed(3)})`;
    const pct = `${Math.round(k * 100)}%`, step = BUILD.find((b) => s < b[0])[1];
    if (buildPct.textContent !== pct) buildPct.textContent = pct;
    if (buildStep.textContent !== step) buildStep.textContent = step;
  }
  caveLabel.style.opacity = (1 - ramp(p, 0.1, 0.13)).toFixed(3);
  glowAlpha = 1 - ramp(ct, 0.62, 0.8);
  // Bioluminescent Waitomo lift: dreamy cyan-turquoise glow while in the dark cave, easing smoothly into daylight
  if (SCENES.cave.frame) {
    const lift = 1 - ramp(ct, 0.55, 0.78), tame = ramp(ct, 0.78, 0.92);
    SCENES.cave.frame.style.filter = `brightness(${(1.16 + 0.24 * lift - 0.16 * tame).toFixed(3)}) saturate(${(1.36 + 0.22 * lift).toFixed(3)}) contrast(1.06)`;
  }

  // which scene should be live: cave until the cross-fade is done, then the house
  let want = null;
  // the aquarium: the house camera pushes in to the wall tank, then the live tank takes over (matched zoom)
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
    else if (SCENES.house.ready || !LIVE) unmount('cave');
    if (live === 'house' || prewarm) mount('house', houseS(uRaw));
    if (pastTrack && !prewarm) unmount('house');
    if (uRaw > 0.8 && !pastTrack) mount('tank', 0); else unmount('tank');
  }
  if (SCENES.cave.frame) send('cave', caveT(pRaw));
  if (SCENES.house.frame) send('house', houseS(uRaw));
  pauseHouse(live !== 'house');   // after the position: a scene coming back from a pause starts where the page is

  // 07 the ending at night. z counts viewport heights from the moment the section's top comes up at the bottom of the
  // screen; the pin sticks at z = 1 and holds for L more. The day darkens into night (z 0 to 1.25), the stars come
  // through (1.2 to 1.5), the sky moves in, flies out and turns (t), and plum rises over it into the close (last 12%).
  if (skySec) {
    const z = (ys + vh - skyTop) / vh, L = Math.max(0.5, skyH / vh - 1), q = clamp((z - 1) / L);
    const e = clamp(z), k2 = ramp(z, 1, 1.25);
    const soft = Math.round(vh * 0.32);   // a soft top edge: the tank above melts into the night, no hard line
    const bg = `linear-gradient(180deg, rgba(13,26,28,0) 0px, ${dusk(k2)} ${soft}px, ${dusk(0.92 * e + 0.08 * k2)} ${Math.max(soft + 1, Math.round(e * vh))}px)`;
    if (bg !== skyVeilBg) { skyVeilBg = bg; skyVeil.style.background = bg; }
    const vo = Math.round((1 - ease(ramp(z, 1.0, 1.3))) * 1000) / 1000;
    if (vo !== skyO.veil) { skyO.veil = vo; skyVeil.style.opacity = vo; skyVeil.style.visibility = vo > 0 ? 'visible' : 'hidden'; }
    const po = Math.round(ease(ramp(q, 0.88, 1)) * 1000) / 1000;
    if (po !== skyO.plum) { skyO.plum = po; skyPlum.style.opacity = po; }
    // the panel comes in as the stars come through and goes before the plum
    const kin = ease(ramp(z, 1.15, 1.4)), kout = ease(ramp(q, 0.8, 0.88)), o = Math.round(kin * (1 - kout) * 1000) / 1000;
    if (o !== skyO.panel) {
      skyO.panel = o; skyPanel.style.opacity = o; skyPanel.style.visibility = o > 0.004 ? 'visible' : 'hidden'; skyPanel.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
      skyPanel.style.transform = reduced ? '' : `translate3d(0, ${((1 - kin) * 18 - kout * 18).toFixed(1)}px, 0)`;
    }
    const skyT = ramp(z, 1.1, 1 + L * 0.9);
    // the live sky is mounted while the visitor is still above it (desktop: during the aquarium; phone: once the stage is
    // behind, so two scenes never load together). It loads, and draws behind the veil, before the stars come through.
    if (LIVE && liveAllowed) {
      if (scrollY > trackH - vh * (phone ? 0.35 : 1.4)) mount('sky', skyT);
      else if (scrollY < trackH - vh * 2.2) unmount('sky');
    }
    if (SCENES.sky.frame) send('sky', skyT);
    skyCredit.classList.toggle('off', !!SCENES.sky.ready);
  }

  const liveOn = ((live === 'house' && SCENES.house.ready && mix >= 1) || (live === 'tank' && SCENES.tank.ready));
  liveLabel.classList.toggle('on', liveOn && !pastTrack);
  const houseControlsOn = (live === 'house' && SCENES.house.ready && mix >= 0.94 && u <= 0.86 && !pastTrack);
  // the build meter reads out the live build, so it shows only while the live house is on screen (a still is the finished house)
  if (buildEl) buildEl.classList.toggle('off', !(live === 'house' && SCENES.house.ready));
  if (moodBar) moodBar.classList.toggle('off', !houseControlsOn);
  document.body.dataset.scene = mix < 0.5 ? 'cave' : 'house';

  // paper sections: headings and columns assemble as they rise into view (reversible)
  if (!reduced) for (const a of asm) {
    const k = Math.round(ease(clamp((ys + vh * 0.97 - a.top - a.i * vh * 0.04) / (vh * 0.3))) * 1000) / 1000;
    if (k === a.k) continue;
    a.k = k;
    a.el.style.opacity = k;
    a.el.style.transform = k >= 1 ? '' : `translate3d(0, ${((1 - k) * 46).toFixed(1)}px, 0) scale(${(0.965 + 0.035 * k).toFixed(4)})`;
  }

  // rail: which offer is on screen
  if (chaptersNav) {
    let active = 0;
    RAIL.forEach((r, i) => { if (r.chap ? p >= (r.chap.rail ?? r.chap.a - 0.01) : ys + vh * 0.5 >= r.top) active = i; });
    chaptersNav.classList.toggle('compact', scrollY > trackH - vh * 0.75);
    RAIL.forEach((r, i) => r.btn.classList.toggle('on', i === active));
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
// Pre-baked 64x64 radial glow sprite: avoids ~300 per-frame createRadialGradient allocations on scroll
const glowSprite = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(240, 255, 255, 1)');
  gr.addColorStop(0.22, 'rgba(115, 240, 255, 0.58)');
  gr.addColorStop(0.54, 'rgba(42, 185, 232, 0.18)');
  gr.addColorStop(1, 'rgba(20, 120, 180, 0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
  return c;
})();
let lastGlowDraw = 0, scrollingUntil = 0;
function drawGlow(time) {
  if (!glowCanvas) return;
  if (time - lastGlowDraw < 33) return;
  lastGlowDraw = time;
  const isScrolling = time < scrollingUntil;
  const dpr = Math.min(devicePixelRatio || 1, isScrolling ? 1.0 : (phone ? 1.15 : 1.25));
  const w = glowCanvas.clientWidth, h = glowCanvas.clientHeight;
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

  const dome = g.createRadialGradient(w * 0.5, h * 0.14 - drift * 0.3, 0, w * 0.5, h * 0.18 - drift * 0.3, Math.max(w, h) * 0.62);
  dome.addColorStop(0, 'rgba(72, 224, 255, 0.24)');
  dome.addColorStop(0.42, 'rgba(34, 178, 228, 0.14)');
  dome.addColorStop(0.78, 'rgba(18, 96, 152, 0.05)');
  dome.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = dome; g.fillRect(0, 0, w, h * 0.68);

  for (const b of WORMS) {
    const x = b.x * w + (caveTNow - 0.2) * (b.x - 0.5) * 90 * b.s;
    const y = b.y * h - drift * (0.25 + b.s * 0.12);
    const pulse = 0.62 + 0.38 * Math.sin(time * b.sp + b.ph);
    const haloR = (10 + 18 * b.s) * scale;
    g.globalAlpha = 0.88 * pulse;
    g.drawImage(glowSprite, x - haloR, y - haloR, haloR * 2, haloR * 2);
  }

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
      const core = (isLarva ? 3.2 : (1.1 + 1.9 * t.depth * (0.45 + 0.55 * f))) * scale;
      const halo = core * (isLarva ? 6.0 : 4.5);
      const a = 0.55 + 0.45 * Math.sin(time * 0.0011 + t.ph + d * 0.9);
      g.globalAlpha = 0.95 * a;
      g.drawImage(glowSprite, xx - halo, yy - halo, halo * 2, halo * 2);
    }
  }

  for (const r of REFLS) {
    const rx = r.x * w + Math.sin(time * 0.0009 + r.ph) * 10 * scale;
    const ry = r.y * h + drift * 0.14;
    const rw = r.w * scale * (0.85 + 0.3 * Math.sin(time * 0.0014 + r.ph));
    const a = 0.14 + 0.09 * Math.sin(time * 0.0012 + r.ph);
    g.globalAlpha = a;
    g.drawImage(glowSprite, rx - rw * 1.6, ry - rw * 0.24, rw * 3.2, rw * 0.48);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
let glowRaf = 0;
function glowLoop(time) { glowRaf = 0; if (scrollY < track.offsetHeight * 0.2 && !document.hidden) { drawGlow(time); if (!reduced) glowRaf = requestAnimationFrame(glowLoop); } }
const kickGlow = () => { if (!glowRaf) glowRaf = requestAnimationFrame(glowLoop); };

// Full-bleed Marine parallax + Horizontal 3D Gallery scroll + Footer parallax backdrop
const marineSec = $('marine'), marineMedia = $('marine-media');
const galSec = $('tools'), galTrack = $('gal-track'), galBar = $('gal-bar'), galCount = $('gal-count');
const galSlides = galTrack ? [...galTrack.querySelectorAll('.gal-slide')] : [];
const closeSec = $('start'), closeBg = $('close-bg');
function updateGalleryAndParallax() {
  const vh = innerHeight;
  if (marineSec && marineMedia && !reduced) {
    const r = marineSec.getBoundingClientRect();
    const prog = clamp((vh - r.top) / (r.height + vh));
    const scale = 1.0 + prog * 0.11;
    const ty = (prog - 0.5) * -54;
    marineMedia.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
  }
  if (galSec && galTrack) {
    const r = galSec.getBoundingClientRect();
    const span = Math.max(1, r.height - vh);
    const prog = clamp(-r.top / span);
    const maxShift = Math.max(0, galTrack.scrollWidth - innerWidth);
    galTrack.style.transform = `translate3d(${(-prog * maxShift).toFixed(1)}px, 0, 0)`;
    if (galBar) galBar.style.transform = `scaleX(${prog.toFixed(4)})`;
    if (galCount && galSlides.length) {
      const idx = Math.min(galSlides.length, Math.max(1, Math.round(prog * (galSlides.length - 1)) + 1));
      galCount.textContent = `${String(idx).padStart(2, '0')} / ${String(galSlides.length).padStart(2, '0')}`;
    }
    if (!reduced) {
      for (const s of galSlides) {
        const sr = s.getBoundingClientRect();
        const centerOffset = ((sr.left + sr.width * 0.5) - innerWidth * 0.5) / innerWidth;
        s.style.setProperty('--px', `${clamp(centerOffset * -48, -56, 56).toFixed(1)}px`);
      }
    }
  }
  if (closeSec && closeBg && !reduced) {
    const cr = closeSec.getBoundingClientRect();
    const p = clamp((vh - cr.top) / (cr.height + vh));
    closeBg.style.transform = `translate3d(0, ${((p - 0.5) * -64).toFixed(1)}px, 0) scale(${(1.02 + p * 0.06).toFixed(4)})`;
  }
}

// live scenes wait until the page and its poster have painted
let liveAllowed = false, prewarm = false;
const HOUSE_CODE = '/hero/scene.js?v=20261209pl';
const allowLive = () => setTimeout(() => {
  liveAllowed = true; request();
  const link = document.createElement('link'); link.rel = 'modulepreload'; link.href = HOUSE_CODE; document.head.appendChild(link);
  const t0 = performance.now();
  const go = () => {
    if (phone && !SCENES.cave.ready && scrollY < track.offsetHeight * 0.015 && performance.now() - t0 < 6000) { setTimeout(go, 300); return; }
    prewarm = true; request();
  };
  if ('requestIdleCallback' in window) requestIdleCallback(() => setTimeout(go, phone ? 1500 : 900), { timeout: 4000 }); else setTimeout(go, 2000);
}, 250);
if (document.readyState === 'complete') allowLive(); else addEventListener('load', allowLive, { once: true });

// damped scroll: native scroll sets the target; each frame eases toward it until it settles
let queued = false, lastTick = 0;
const tick = (now) => {
  queued = false;
  const dt = Math.min(0.25, Math.max(0.001, (now - lastTick) / 1000)); lastTick = now;
  const target = scrollY;
  ys = reduced ? target : ys + (target - ys) * (1 - Math.exp(-11 * dt));
  if (Math.abs(target - ys) < 0.4) ys = target;
  frame();
  updateGalleryAndParallax();
  if (ys !== target) request();
};
const request = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
addEventListener('scroll', () => { scrollingUntil = performance.now() + 180; request(); kickGlow(); }, { passive: true });
if (!reduced) drawGlow(performance.now());
kickGlow();
addEventListener('resize', () => { measure(); updateGalleryAndParallax(); request(); });
measure();
frame();
updateGalleryAndParallax();
document.fonts && document.fonts.ready.then(() => { measure(); updateGalleryAndParallax(); request(); });
if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); updateGalleryAndParallax(); request(); }).observe(document.querySelector('.paper'));

// hidden tab: stop the live scene quietly
document.addEventListener('visibilitychange', () => { housePaused = null; pauseHouse(document.hidden || live !== 'house'); kickGlow(); });

// Hydrate full-bleed Marine & 3D Gallery shots from lab.assembl.co.nz
for (const img of document.querySelectorAll('img[data-shot]')) {
  img.src = `${LAB}/catalogue/shots/${img.dataset.shot}`;
}

// Marine fleet vessel quick-preview pills (?vessel= deep-link)
{
  const pills = [...document.querySelectorAll('#vessel-pills .v-pill')];
  const specEl = document.getElementById('vessel-spec');
  const cta = document.getElementById('marine-cta');
  for (const p of pills) {
    p.addEventListener('click', () => {
      pills.forEach((b) => b.classList.toggle('on', b === p));
      if (specEl) specEl.textContent = p.dataset.spec || '';
      if (cta) cta.href = `${LAB}/architecture/yacht-configurator.html?vessel=${encodeURIComponent(p.dataset.vessel || 'aotearoa64')}`;
    });
  }
}

// the close: "What should we assembl?" — the chosen chips go into the email the button opens
{
  const chips = [...document.querySelectorAll('.pick-chip')], btn = document.getElementById('start-btn');
  const base = 'mailto:assembl@assembl.co.nz?subject=Start%20a%20project';
  const sync = () => {
    const picked = chips.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.textContent.trim());
    btn.href = picked.length ? `${base}&body=${encodeURIComponent(`We'd like you to assembl: ${picked.join(', ')}.\n\n`)}` : base;
  };
  for (const c of chips) c.addEventListener('click', () => { c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); sync(); });
}

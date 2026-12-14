// Activate one studio at a time. Ignore load events and recovery screens.
// Only an authenticated first-draw notification reveals a live tool.
const LAB = 'https:' + '//lab.assembl.co.nz';
const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const sm = (t) => t * t * (3 - 2 * t);

// [in from, in to] the frame eases in; [out from, out to] it eases away. The chapter's words: world/journey.js BEATS.
// crop: [header, controls under the 3D view, band hidden at the top of the 3D view, band hidden at its bottom] in CSS px
// at desktop widths (> 800 px), measured on the live lab (13 Dec): header 60, status line 22 + view buttons 62, and the
// tool's own "Still" button at the bottom left of its 3D view (58). phoneHead: the header on phones (56).
// views: a chapter can offer more than one tool (a row of choices on its panel); the first is the one it opens on.
export const MOMENTS = [
  { id: 'pool', beat: 'garden', in: [0.336, 0.354], out: [0.432, 0.447], views: [
    { label: 'Pool', name: 'Garden & pool studio', destination: 'pool', poster: 'pool', crop: [60, 84, 0, 58], phoneHead: 56 }] },
  // chapter 03: once the journey's own house has assembled (houseS done by p 0.535), the Coastal House opens live
  { id: 'house', beat: 'arch', in: [0.546, 0.563], out: [0.605, 0.62], views: [
    { label: 'Coastal House', name: 'House studio · Coastal House', destination: 'house', poster: 'coastal', crop: [60, 84, 0, 0], phoneHead: 56 },
    // the yacht studio's place picker sits inside its 3D view (16 px down, 44 px tall): a 72 px band is cropped off the top.
    // Its terrain licence is in the tool's panel, which the crop hides, so the credit is repeated on the homepage panel.
    { label: 'Yacht', name: 'Yacht studio', destination: 'yacht', poster: 'yacht', crop: [60, 84, 72, 0], phoneHead: 56,
      credit: 'Bay of Islands terrain: Northland LiDAR via Toitū Te Whenua LINZ, © Northland Regional Council, CC BY 4.0' }] },
];

export function createToolMoments({ live = true, reduced = false, gl = true, version = '' } = {}) {
  const doc = document.documentElement;
  const phone = () => innerWidth <= 800 || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820);
  const list = MOMENTS.map((m) => ({ ...m, views: m.views.map(v => ({
    ...v, url: document.querySelector('a[data-destination="' + v.destination + '"]').href
  })), el: document.querySelector(`[data-beat="${m.beat}"]`) })).filter((m) => m.el);
  if (!list.length) return { update() {}, get paused() { return false; } };
  const animate = live && !reduced;
  const automatic = m => animate && gl && !navigator.connection?.saveData && (!phone() || m.poster === 'pool');

  // ---- one frame layer for all moments, between the journey canvas (z 0) and the chapter words (z 10)
  const layer = document.createElement('div');
  layer.className = 'tm-layer'; layer.setAttribute('aria-hidden', 'true');
  const pic = document.createElement('picture'), srcTall = document.createElement('source'), img = document.createElement('img');
  srcTall.media = '(max-aspect-ratio: 4/5)'; img.alt = ''; img.decoding = 'async'; img.className = 'tm-poster';
  pic.append(srcTall, img);
  const slot = document.createElement('div'); slot.className = 'tm-slot';
  slot.append(pic); layer.append(slot);
  // the strip shown while the visitor is using the tool: the way back, and the full tool
  const strip = document.createElement('div'); strip.className = 'tm-strip';
  strip.innerHTML = '<button type="button" class="tm-back">← Back to the journey</button><span class="tm-name mono"></span><a class="tm-full">Open full screen <i>↗</i></a>';
  const status=document.createElement('span');
  status.className='tm-status'; status.setAttribute('role','status');
  layer.append(strip,status);
  document.querySelector('.stage').after(layer);
  // the frame takes clicks itself (a click on the tool's view means "let me use it"), so the journey's own canvas clicks
  // (paint, open-in-lab) never fire through it; wheel and touch still scroll the page
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'click']) layer.addEventListener(t, (e) => e.stopPropagation());
  layer.addEventListener('click', (e) => { if (cur && !trying && !e.target.closest('.tm-strip')) tryIt(cur); });
  strip.querySelector('.tm-back').addEventListener('click', () => stopTrying());
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && trying) stopTrying(); });

  // ---- each chapter: its words get a panel and the two buttons (and a row of choices where it offers more than one tool)
  const select = (m, i) => {
    m.sel = i; Object.assign(m, { credit: '' }, m.views[i]);
    if (m.openA) m.openA.href = m.url;
    if (m.creditEl) { m.creditEl.textContent = m.credit; m.creditEl.hidden = !m.credit; }
  };
  for (const m of list) {
    select(m, 0);
    m.el.classList.add('tm-chapter');
    // the two buttons are in the chapter's markup (index.html); made here if a chapter has none
    let acts = m.el.querySelector('.tm-acts');
    if (!acts) {
      acts = document.createElement('p'); acts.className = 'tm-acts'; (m.el.querySelector('.say') || m.el.lastElementChild).after(acts);
      acts.innerHTML = '<button type="button" class="tm-try">Try it here</button><a class="tm-open">Open full screen</a>';
    }
    const tryB = acts.querySelector('.tm-try'), open = acts.querySelector('.tm-open');
    m.openA = open; open.href = m.url;
    if (!gl) tryB.hidden = true;
    tryB.addEventListener('click', () => tryIt(m));
    if (m.views.length > 1) {
      const pick = document.createElement('p'); pick.className = 'tm-pick'; pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Choose a configurator');
      m.views.forEach((v, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = v.label; b.setAttribute('aria-pressed', String(i === 0));
        b.addEventListener('click', () => switchView(m, i, pick));
        pick.appendChild(b);
      });
      acts.before(pick);
      m.creditEl = document.createElement('p'); m.creditEl.className = 'tm-credit mono'; m.creditEl.hidden = true;
      acts.after(m.creditEl);
    }
    m.k = 0; m.frame = null; m.ready = false; m.parked = true; m.wanted = false;
  }

  let cur = null, trying = false, coverK = 0, lastP = -1, settleTimer;
  // Pass through a chapter without compiling a new WebGL world mid-swipe.
  // A deliberate selection or Try it here still starts immediately.
  function afterScroll(m) {
    if (m.frame) { park(m, false); return; }
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      if (cur === m && coverK >= 0.999 && !document.hidden && automatic(m) && !m.failed) {
        mount(m); sync();
      }
    }, 100);
  }
  const posterSrc = (m, tall) => `/showcase/tool-posters/${m.poster}-${tall ? 'tall' : 'wide'}.webp?v=${version}`;
  function showPoster(m) {
    if (img.dataset.m === m.poster) return;
    img.dataset.m = m.poster; srcTall.srcset = posterSrc(m, true); img.src = posterSrc(m, false);
  }
  const prefetched = new Set();
  function prefetch(m) {
    if (prefetched.has(m.poster)) return; prefetched.add(m.poster);
    // A phone needs only the chosen view at the current orientation.
    const tall = matchMedia(srcTall.media).matches;
    for (const v of (phone() ? [m] : m.views)) { const im = new Image(); im.decoding = 'async'; im.src = posterSrc(v, tall); }
    if (animate && !phone() && gl) { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = m.url; document.head.appendChild(l); }
  }

  // ---- the live tool: created only once the frame fully covers the journey
  function mount(m) {
    if (m.frame || m.failed) return;
    for(const other of list) if(other!==m) unload(other);
    const f = document.createElement('iframe');
    f.className = 'tm-frame'; f.title = `${m.name}, live`; f.src = m.url; f.loading = 'eager';
    f.setAttribute('allow', 'fullscreen'); f.inert = true;
    f.style.setProperty('--ct', m.crop[0] + 'px'); f.style.setProperty('--cb', m.crop[1] + 'px'); f.style.setProperty('--cx', m.crop[2] + 'px'); f.style.setProperty('--cxb', (m.crop[3] || 0) + 'px');
    f.style.setProperty('--ch', m.phoneHead + 'px');
    m.ready = false; m.parked = false;
    slot.appendChild(f); m.frame = f;
    m.timeout=setTimeout(()=>{ if(m.frame===f&&!m.ready) fail(m); },20000);
  }
  function fail(m){
    m.failed=true; m.wanted=false;
    if(cur===m && trying)stopTrying();
    unload(m); sync();
  }
  addEventListener('message', e=>{
    if (e.origin !== LAB || !e.data) return;
    const m=list.find(item=>item.frame && e.source===item.frame.contentWindow);
    if(!m)return;
    if(e.data.type==='assembl-tool-error'){fail(m);return}
    if(e.data.type!=='assembl-tool-ready')return;
    clearTimeout(m.timeout);m.ready=true;sync();
  });
  // another tool in the same chapter: the poster changes at once, the live tool reloads behind it
  function switchView(m, i, pick) {
    if (m.sel === i) return;
    for (const [j, b] of [...pick.children].entries()) b.setAttribute('aria-pressed', String(j === i));
    const wasTrying = trying && cur === m;
    unload(m); m.failed=false; select(m, i);
    if (cur === m) {
      showPoster(m); prefetch(m);
      if (coverK >= 0.999 && (m.wanted || automatic(m))) { mount(m); park(m, false); }
      if (wasTrying) tryIt(m);
    }
    sync();
  }
  function park(m, on) { if (!m.frame || m.parked === on) return; m.parked = on; m.frame.classList.toggle('parked', on); }
  function unload(m) { clearTimeout(m.timeout); if (!m.frame) return; m.frame.src = 'about:blank'; m.frame.remove(); m.frame = null; m.ready = false; m.parked = true; }

  function tryIt(m) {
    if (!m || !gl) return;
    if (cur !== m || coverK < 0.999) return;
    trying = true; m.wanted = true; m.failed=false;
    mount(m); park(m, false);
    doc.classList.add('tm-trying'); layer.removeAttribute('aria-hidden');
    strip.querySelector('.tm-name').textContent = m.name;
    strip.querySelector('.tm-full').href = m.url;
    m.frame.inert = false; strip.querySelector('.tm-back').focus({preventScroll:true});
    sync();
  }
  function stopTrying() {
    if (!trying) return;
    trying = false; doc.classList.remove('tm-trying');
    if (cur && cur.frame) cur.frame.inert = true;
    if (cur && coverK >= 0.999) cur.el.querySelector('.tm-try').focus({preventScroll:true});
    layer.setAttribute('aria-hidden', 'true');
    sync();
  }

  // ---- what the frame shows now
  function sync() {
    const m = cur;
    layer.classList.toggle('on', !!m && (animate ? coverK > 0.001 : coverK > 0.5));
    if (!m) return;
    const f = m.frame;
    const showLive = !!f && m.ready && !m.parked && coverK >= 0.999;
    layer.classList.toggle('pending',!!f&&!m.ready);
    layer.classList.toggle('failed',!!m.failed);
    const label=m.failed?'3D unavailable here. Try Open full screen.':f&&!m.ready?'assembling':'';
    if(status.textContent!==label)status.textContent=label;
    if (f) f.classList.toggle('shown', showLive);
    layer.classList.toggle('live-on', showLive);
  }
  function setFrame(k) {
    coverK = k;
    // a card on the right of the screen that opens out to the full screen (scroll-tied, so it reverses with the scroll)
    const e = animate ? 1 - sm(k) : (k > 0.5 ? 0 : 1);
    layer.style.setProperty('--tk', (animate ? Math.min(1, k * 2.2) : (k > 0.5 ? 1 : 0)).toFixed(3));
    layer.style.setProperty('--te', e.toFixed(4));
  }

  function update(p) {
    if (p === lastP) return; lastP = p; clearTimeout(settleTimer);
    const fast = doc.classList.contains('quick-scroll');
    let best = null, bestK = 0;
    for (const m of list) {
      const k = sm(ramp(p, m.in[0], m.in[1])) * (1 - sm(ramp(p, m.out[0], m.out[1])));
      m.k = k;
      m.el.style.setProperty('--tk', (animate ? k : (k > 0.5 ? 1 : 0)).toFixed(3));
      m.el.classList.toggle('tm-up', k >= 0.999);
      m.el.querySelector('.tm-try').disabled = k < 0.999;
      if (!fast && p > m.in[0] - 0.09 && p < m.out[1] + 0.02) prefetch(m);
      if (k > bestK) { bestK = k; best = m; }
      // once the card has closed and the visitor has moved on, the tool is removed (frees its GPU memory); just past
      // the card it stays parked (stopped) for a quick return
      if (m.frame && (p < m.in[0] - 0.025 || p > m.out[1] + 0.025) && !(trying && cur === m)) unload(m);
    }
    if (best !== cur) { if (trying) stopTrying(); if (cur) { unload(cur); cur.failed=false; cur.wanted=false; } cur = best; }
    if (cur && !fast) showPoster(cur);
    setFrame(bestK);
    if (cur && !fast) {
      const full = bestK >= 0.999;
      // Enable the moving pool on touch devices too.
      if (full && cur.wanted) { mount(cur); park(cur, false); }
      else if (full && automatic(cur) && !cur.failed) afterScroll(cur);
      if (!full) { if (trying) stopTrying(); park(cur, true); }
    }
    sync();
  }

  const api = {
    update,
    settled() {
      const at = lastP;
      lastP = -1;
      update(at);
    },
    // the journey stops drawing while a frame covers it completely (main.js frame loop)
    get paused() { return !!cur?.frame && !cur.parked && coverK >= 0.999; },
    get state() { return { id: cur && cur.id, k: +coverK.toFixed(3), live: !!(cur && cur.frame && cur.ready && !cur.parked), trying }; },
  };
  window.__showcaseTools = api;   // for the checks
  return api;
}

// assembl lab library · behaviour for the lab home (/) and the full index (/catalogue/). Rules: lab/ui/LIBRARY-UI.md.
// 1. Loops: lazy (sources attached near the viewport), played only while their tile is in focus (one at a time on a
//    phone, up to three on a large screen), paused off-screen, never on reduced motion or Save-Data.
// 2. Scroll-tied motion where CSS scroll-driven animations are missing: one passive scroll listener and one rAF write
//    --p / --q on the few elements in view (the same numbers the CSS animations move elsewhere).
// 3. The nav marks the shelf in view; the Everything index searches and filters.
(() => {
  const html = document.documentElement;
  html.classList.add('lib-js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const small = matchMedia('(max-width: 720px)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');

  // ── loops ──────────────────────────────────────────────────────────────────────────────────────────
  const canLoop = () => !reduce.matches && !saveData && !document.hidden && !document.body.classList.contains('motion-off');
  const vids = [...document.querySelectorAll('video[data-loop]')];
  const ratio = new Map();
  const attach = (v) => {
    if (v.dataset.attached) return;
    v.dataset.attached = '1';
    for (const s of v.querySelectorAll('source[data-src]')) { s.src = s.dataset.src; s.removeAttribute('data-src'); }
    v.load();
  };
  const play = (v) => {
    attach(v);
    const go = () => { const p = v.play(); if (p) p.then(() => v.classList.add('is-on')).catch(() => {}); };
    if (v.readyState >= 2) go(); else v.addEventListener('loadeddata', go, { once: true });
  };
  const stop = (v) => { if (!v.paused) v.pause(); };
  const choose = () => {
    if (!canLoop()) { vids.forEach(stop); return; }
    const max = small.matches ? 1 : 2;
    const inFocus = vids.filter((v) => (ratio.get(v) || 0) >= 0.55 && !v.dataset.hoverOnly).sort((a, b) => ratio.get(b) - ratio.get(a)).slice(0, max);
    for (const v of vids) if (!v.dataset.hoverOnly || !v.dataset.hovering) (inFocus.includes(v) ? play(v) : stop(v));
  };
  if (vids.length && 'IntersectionObserver' in window) {
    const near = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting && canLoop() && !e.target.dataset.hoverOnly) { attach(e.target); near.unobserve(e.target); } }, { rootMargin: '60% 0px' });
    const focus = new IntersectionObserver((es) => { for (const e of es) ratio.set(e.target, e.isIntersecting ? e.intersectionRatio : 0); choose(); }, { threshold: [0, 0.3, 0.55, 0.75, 1] });
    for (const v of vids) { near.observe(v); focus.observe(v); }
    // small thumbs in the index move on hover or keyboard focus (large screens), and stay still on touch
    for (const v of document.querySelectorAll('video[data-hover-only]')) {
      const row = v.closest('[data-row]');
      if (!row) continue;
      const on = () => { if (!canLoop() || !fine.matches) return; v.dataset.hovering = '1'; play(v); };
      const off = () => { delete v.dataset.hovering; stop(v); };
      row.addEventListener('pointerenter', on); row.addEventListener('pointerleave', off);
      row.addEventListener('focusin', on); row.addEventListener('focusout', off);
    }
    document.addEventListener('visibilitychange', () => (document.hidden ? vids.forEach(stop) : choose()));
    reduce.addEventListener?.('change', choose);
  }

  // ── stills-only tiles: cross-fade three or four frames while in view ───────────────────────────────
  for (const tile of document.querySelectorAll('[data-stills]')) {
    const imgs = [...tile.querySelectorAll('img.lib-still')];
    if (imgs.length < 2) continue;
    let i = 0, timer = 0;
    const tick = () => { imgs[i].classList.remove('is-on'); i = (i + 1) % imgs.length; imgs[i].classList.add('is-on'); };
    new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting && !reduce.matches) timer = setInterval(tick, 2400); }, { threshold: 0.5 }).observe(tile);
  }

  // ── scroll-tied fallback: --p over the scene's whole pass through the screen (0 entering, .5 centred, 1 leaving)
  const sda = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
  if (!sda && !reduce.matches && 'IntersectionObserver' in window) {
    const items = [...document.querySelectorAll('.lib-scene:not(.lib-scene--open)')];
    const live = new Set();
    const io = new IntersectionObserver((es) => { for (const e of es) (e.isIntersecting ? live.add(e.target) : live.delete(e.target)); kick(); });
    items.forEach((el) => io.observe(el));
    let raf = 0;
    const frame = () => {
      raf = 0;
      const vh = innerHeight;
      const reads = [...live].map((el) => [el, el.getBoundingClientRect()]);
      for (const [el, r] of reads) el.style.setProperty('--p', Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height))).toFixed(4));
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', kick, { passive: true });
    kick();
  }
  // reduced motion: a gentle fade as each scene arrives
  if (reduce.matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }, { threshold: 0.15 });
    document.querySelectorAll('.lib-scene').forEach((el) => io.observe(el));
  }

  // ── nav: mark the shelf in view; a hairline once the page has moved ────────────────────────────────
  const nav = document.querySelector('.lib-nav');
  if (nav) {
    const links = new Map([...nav.querySelectorAll('.lib-shelves a')].map((a) => [a.hash.slice(1), a]));
    const mark = (id) => { for (const [k, a] of links) (k === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); };
    const targets = [...links.keys()].map((k) => document.getElementById(k)).filter(Boolean);
    if (!document.querySelector('.lab-targets') && targets.length && 'IntersectionObserver' in window) {
      const seen = new Map();
      const io = new IntersectionObserver((es) => {
        for (const e of es) seen.set(e.target.id, e.isIntersecting);
        const cur = targets.find((t) => seen.get(t.id));
        mark(cur ? cur.id : '');
      }, { rootMargin: '-49% 0px -50% 0px' });
      targets.forEach((t) => io.observe(t));
    }
    const btn = nav.querySelector('.lib-menu-btn');
    const setMenu = (on) => { nav.classList.toggle('is-menu', on); btn && btn.setAttribute('aria-expanded', String(on)); };
    btn && btn.addEventListener('click', () => setMenu(!nav.classList.contains('is-menu')));
    nav.querySelectorAll('.lib-shelves a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-menu')) { setMenu(false); btn && btn.focus(); } });
  }

  // ── Everything: search and filters ─────────────────────────────────────────────────────────────────
  const all = document.querySelector('[data-index]');
  if (all) {
    const rows = [...all.querySelectorAll('[data-row]')];
    const input = all.querySelector('input[type="search"]');
    const chips = [...all.querySelectorAll('[data-filter]')];
    const none = all.querySelector('[data-none]');
    const count = all.querySelector('[data-count]');
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    let filter = 'all';
    const apply = () => {
      const q = norm(input ? input.value.trim() : '');
      let n = 0;
      for (const r of rows) {
        const ok = (filter === 'all' || r.dataset.group === filter) && (!q || norm(r.dataset.text).includes(q));
        r.hidden = !ok; if (ok) n++;
      }
      all.dataset.layout = filter === 'all' && !q ? 'curated' : 'filtered';
    if (none) none.hidden = n > 0;
      if (count) count.textContent = n === rows.length ? `${n} tools` : `${n} of ${rows.length} tools`;
    };
    input && input.addEventListener('input', apply);
    for (const c of chips) c.addEventListener('click', () => {
      filter = c.dataset.filter;
      for (const x of chips) x.setAttribute('aria-pressed', String(x === c));
      apply();
    });
    // Preserve links from the previous full-screen shelves and the catalogue.
    function browse(){
      const hash = location.hash.slice(1);
      const category = {tools:'architecture','field-guides':'showpieces',everything:'all'}[hash]
        || hash.match(/^(?:shelf|everything)-(.+)$/)?.[1];
      const chip = chips.find(c => c.dataset.filter === category);
      if (!chip) return;
      if (input) input.value = '';
      chip.click();
      all.scrollIntoView({block:'start'});
    }
    addEventListener('hashchange', browse);
    nav?.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => {
      if (a.hash === location.hash) browse();
    }));
    if (location.hash) browse();
  }

  // ── phones open the version of a tool that works on a phone, where the data names one ───────────────
  if (small.matches) for (const sc of document.querySelectorAll('.lib-scene[data-phone-href]')) { const a = sc.querySelector('.lib-scene__link'); if (a) a.href = sc.dataset.phoneHref; }

  // ── choosing a tool: the scene fills the screen and pushes in, then the tool loads ─────────────────
  addEventListener('pageshow', () => document.querySelectorAll('.lib-scene.is-full, .lib-scene.is-opening').forEach((s) => s.classList.remove('is-full', 'is-opening')));
  for (const a of document.querySelectorAll('.lib-scene__link')) a.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduce.matches) return;
    const sc = a.closest('.lib-scene');
    e.preventDefault();
    const go = () => { location.href = a.href; };
    if (document.startViewTransition) {
      sc.style.viewTransitionName = 'lib-open-scene';
      const vt = document.startViewTransition(() => { sc.classList.add('is-full'); });
      vt.finished.then(() => setTimeout(go, 120), go);
    } else {
      sc.classList.add('is-opening');
      setTimeout(go, 520);
    }
  });
})();

;(() => {
  const cover = document.querySelector('.lab-cover');
  if (!cover || !('IntersectionObserver' in window)) return;
  // The harbour is optional. Do not start a renderer, clock or data transfer on arrival.
  const controls = cover.querySelector('.lab-options');
  const toggle = controls.querySelector('.lab-motion');
  const buttons = Array.from(controls.querySelectorAll('[data-tide]'));
  const holder = cover.querySelector('.lab-render');
  const reading = cover.querySelector('[data-reading]');
  const link = cover.querySelector('.lab-cover__go');
  const original = link.href;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduce.matches || navigator.connection?.saveData;
  let scene, events, T, visible = false, paused = false, busy = false, failed = false;
  const sync = () => {
    if (!scene || failed) return;
    scene.pause(paused || still() || !visible || document.hidden);
    toggle.hidden = !!still();
    toggle.textContent = paused ? 'Play motion' : 'Pause motion';
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .15;
    sync();
  }, { threshold: [0,.15] }).observe(holder);
  reduce.addEventListener?.('change',sync);
  document.addEventListener('visibilitychange', sync);
  toggle.addEventListener('click', () => { paused = !paused; sync(); });
  function fallback() {
    failed = true;
    scene?.dispose();
    holder.hidden = controls.hidden = true;
    cover.classList.remove('is-ready');
    link.href = original;
    reading.textContent = 'Preview unavailable. Open the full tide tables and harbour view.';
  }
  async function select(button) {
    if (busy || failed) return;
    busy = true;
    controls.setAttribute('aria-busy','true');
    try {
      if (!scene) {
        reading.textContent = 'Opening the harbour…';
        const [tide, {createScene}, days] = await Promise.all([
          import('/waitemata-tides/tide.js'),
          import('/waitemata-tides/scene.js'),
          fetch('/waitemata-tides/data/events.json').then(r => r.json())
        ]);
        T = tide;
        events = T.flatten(days);
        scene = await createScene(holder, { phone: matchMedia('(max-width:760px)').matches,
          // Pin the camera and apply the selected height immediately, even mid-pause.
          dpr:1, low:true, reduced:true, onLost:fallback });
        scene.pause(true);
      }
      // Published extrema nearest local noon; no interpolation or real-time observations.
      const date = T.dateOf(Date.now()/1000);
      const [start,end] = T.dayRange(date);
      const distance = e => Math.abs(e.t - (start+end)/2);
      const e = events.filter(e => e.date === date && e.kind === button.dataset.tide)
        .sort((a,b) => distance(a)-distance(b))[0];
      if (!e) return fallback();
      const high = T.lastHigh(events,e.t);
      const wet = high ? e.h + Math.max(0,high.h-e.h)*Math.exp((high.t-e.t)/9000) : e.h;
      scene.set(e.t,e.h,wet,high?.h);
      if (failed) return;
      cover.classList.add('is-ready');
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
      reading.textContent = e.kind+' · '+T.shortDate(e.date)+' · '+e.clock+' '+e.zone+' · '+e.height+' m';
      const url = new URL(original);
      url.searchParams.set('at',e.t);
      link.href = url.href;
      sync();
    } catch { fallback(); }
    finally { controls.removeAttribute('aria-busy'); busy = false; }
  }
  for (const button of buttons) button.addEventListener('click', () => select(button));
  controls.hidden = false;
})();

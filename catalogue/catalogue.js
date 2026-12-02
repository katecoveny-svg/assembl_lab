// assembl lab home: renders the catalogue from the one shared list (catalogue/tools.json), adds search and group
// filters, and runs the scroll motion from one requestAnimationFrame loop (tools/scroll-kit/patterns/engine.md):
// Lenis smoothing first, then each still on screen reads its own place in the viewport and writes a transform.
// The page is complete without this file: the build writes the same cards into index.html.
import { catalogue, chips } from './render.mjs';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ── reveals (patterns/reveals.md): once, never replayed; a fallback so nothing is left hidden
function watchReveals() {
  const all = () => $$('[data-reveal]:not(.is-in)');
  if (reduced || !('IntersectionObserver' in window)) { all().forEach((el) => el.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  const watch = () => all().forEach((el) => io.observe(el));
  watch();
  new MutationObserver(watch).observe($('[data-groups]'), { childList: true, subtree: true });
}

// ── the scroll engine: one loop for the page
const subscribers = new Set();
let lenis = null;
function startScroll() {
  if (!reduced && window.Lenis) lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
  const loop = (time) => {
    lenis?.raf(time);
    subscribers.forEach((fn) => fn(time));
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function scrollToEl(el) {
  if (lenis) lenis.scrollTo(el, { offset: -8, duration: 1.2 });
  else el.scrollIntoView({ block: 'start' });
}

// stills drift a few pixels against the scroll; the hero plates drift at their own rates. Read every rect, then write.
function parallax() {
  const finderEl = $('.finder');
  let stuck = null;
  subscribers.add(() => {
    const s = finderEl.getBoundingClientRect().top <= 0.5;
    if (s !== stuck) { stuck = s; finderEl.classList.toggle('is-stuck', s); }
  });
  if (reduced) return;
  let lastY = -1;
  subscribers.add(() => {
    const y = window.scrollY;
    if (y === lastY) return;
    lastY = y;
    const vh = innerHeight;
    const imgs = $$('.card .still img');
    const plates = $$('.hero__plate');
    const reads = imgs.map((img) => img.parentElement.getBoundingClientRect());
    imgs.forEach((img, i) => {
      const r = reads[i];
      if (r.bottom < -50 || r.top > vh + 50) return;
      const p = clamp((vh - r.top) / (vh + r.height)); // 0 entering at the bottom, 1 leaving at the top
      img.style.setProperty('--py', `${((0.5 - p) * r.height * 0.07).toFixed(1)}px`);
    });
    if (y < vh * 1.2) plates.forEach((el) => { el.style.transform = `translate3d(0, ${(-y * Number(el.dataset.drift || 0)).toFixed(1)}px, 0)`; });
  });
}

// ── search and group filters
function finder(data) {
  const input = $('#q');
  const results = $('[data-results]');
  const empty = $('[data-empty]');
  const chipBox = $('.chips');
  chipBox.innerHTML = chips(data);
  $('.search').hidden = false;
  let group = 'all';
  const groupName = Object.fromEntries(data.groups.map((g) => [g.id, g.name]));

  const apply = () => {
    const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const sec of $$('[data-group-section]')) {
      let n = 0;
      for (const card of $$('.card', sec)) {
        const hit = (group === 'all' || card.dataset.group === group) && words.every((w) => card.dataset.search.includes(w));
        card.hidden = !hit;
        if (hit) { n++; card.classList.add('is-in'); }
      }
      sec.hidden = n === 0;
      shown += n;
    }
    for (const c of $$('.chip', chipBox)) c.setAttribute('aria-pressed', String(c.dataset.chip === group));
    empty.hidden = shown > 0;
    const filtered = words.length || group !== 'all';
    results.textContent = filtered ? `${shown} of ${data.tools.length} tools${group !== 'all' ? ` in ${groupName[group]}` : ''}${words.length ? ` matching “${input.value.trim()}”` : ''}` : '';
  };
  input.addEventListener('input', apply);
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { input.value = ''; apply(); } });
  chipBox.addEventListener('click', (e) => {
    const c = e.target.closest('.chip');
    if (!c) return;
    group = c.dataset.chip === group ? 'all' : c.dataset.chip;
    apply();
    const top = $('#catalogue');
    if (top.getBoundingClientRect().top < 0) scrollToEl(top);
  });
  $('[data-clear]').addEventListener('click', () => { input.value = ''; group = 'all'; apply(); input.focus(); });
  // ?q= opens the page already searched
  const q = new URLSearchParams(location.search).get('q');
  if (q) { input.value = q; apply(); }
}

// in-page links glide through Lenis
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const el = document.getElementById(a.getAttribute('href').slice(1));
  if (!el) return;
  e.preventDefault();
  scrollToEl(el);
  history.replaceState(null, '', a.getAttribute('href'));
});

async function main() {
  startScroll();
  try {
    const data = await (await fetch('/catalogue/tools.json')).json();
    // the list is drawn from tools.json, so a page built from an older list still shows the current tools
    const box = $('[data-groups]');
    const have = $$('.card', box).map((c) => c.dataset.slug).join(' ');
    if (have !== data.tools.map((t) => t.slug).join(' ')) box.innerHTML = catalogue(data);
    finder(data);
  } catch (err) {
    // the static list from the build stays in place
    console.warn('catalogue: using the list built into the page', err);
  }
  watchReveals();
  parallax();
}
window.catalogueReady = true;
main();

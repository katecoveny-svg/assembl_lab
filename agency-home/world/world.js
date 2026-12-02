// assembl.co.nz home: the page engine. One requestAnimationFrame loop for the whole page (tools/scroll-kit/patterns/engine.md):
// Lenis advances first, then the hero stage, the beats, the readout and the parallax read their own position and write
// styles straight onto their elements. Reduced motion keeps every scroll mapping, without smoothing or ambient drift.
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;

// An old deep link to the Pavilion walk-through goes to the page that now holds it.
{
  const q = new URLSearchParams(location.search);
  if (q.get("view") === "pavilion" || q.get("view") === "study" || location.hash === "#pavilion") {
    location.replace("/pavilion/" + location.search + (location.hash || "#pavilion"));
  }
}

/* ---------- words: split a headline into word spans, keeping its inline markup (em, outlined words) ---------- */
function splitWords(el) {
  const label = el.textContent.replace(/\s+/g, " ").trim();
  const out = [];
  const walk = (node) => {
    for (const n of [...node.childNodes]) {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/( +|\n+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(" "); return; }
          const s = document.createElement("span"); s.className = "w"; s.textContent = part; s.setAttribute("aria-hidden", "true");
          out.push(s); frag.append(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    }
  };
  walk(el);
  el.setAttribute("aria-label", label);
  out.forEach((s, i) => s.style.setProperty("--wi", i));
  return out;
}

/* ---------- the loop ---------- */
const subs = new Set();
const onFrame = (fn) => (subs.add(fn), () => subs.delete(fn));
let lenis = null;
function startLenis() {
  if (reduce || !window.Lenis) return;
  lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
  window.__lenis = lenis;
  // in-page links glide instead of jumping
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href");
    const el = id.length > 1 && document.getElementById(id.slice(1));
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { duration: 1.4, offset: id === "#top" ? 0 : -8 });
    history.replaceState(null, "", id);
  });
}
function loop(time) {
  lenis?.raf(time);
  subs.forEach((fn) => fn(time));
  requestAnimationFrame(loop);
}
if (window.Lenis) startLenis();
else window.addEventListener("load", startLenis, { once: true });
requestAnimationFrame(loop);

/* ---------- the hero stage ---------- */
const stage = document.getElementById("world");
const host = document.getElementById("world-gl");
let stageP = 0, stageOn = true, hero = null;
const pinP = () => {
  const r = stage.getBoundingClientRect(), vh = innerHeight;
  return { p: clamp(-r.top / Math.max(1, r.height - vh)), r, vh };
};
if ("IntersectionObserver" in window) new IntersectionObserver((es) => { stageOn = es[es.length - 1].isIntersecting; }).observe(stage);

// beats: each [data-beat="a,b"] is a window of the stage's progress. Its words rise in one after another as it arrives,
// and leave together as it goes.
const beats = [...stage.querySelectorAll(".beat")].map((el) => {
  const [a, b] = el.dataset.beat.split(",").map(Number);
  const t = el.querySelector("[data-words]");
  const words = t ? splitWords(t) : [];
  return { el, a, b, words, last: -1, rest: [...el.children].filter((c) => c !== t) };
});
const bars = [...stage.querySelectorAll(".hud__bars i")];
const hudStep = stage.querySelector(".hud__step"), hudCount = stage.querySelector(".hud__count");
const cue = stage.querySelector(".cue"), apron = stage.querySelector(".apron"), veil2 = stage.querySelector(".veil2");
const BAR_W = [[0.1, 0.28], [0.28, 0.48], [0.48, 0.66], [0.7, 0.93], [0.93, 1]];
let lastHud = "";

function renderBeat(bt, p) {
  const intro = bt.a === 0;
  const inK = intro ? 1 : range(p, bt.a, bt.a + 0.05), outK = range(p, bt.b - 0.04, bt.b);
  const k = Math.round((inK * (1 - outK)) * 1000) / 1000;
  const key = k + "|" + (intro ? 0 : Math.round(range(p, bt.a, bt.a + 0.06) * 200));
  if (key === bt.last) return;
  bt.last = key;
  const on = k > 0.001;
  bt.el.classList.toggle("is-on", on);
  if (!on) { bt.el.style.opacity = "0"; return; }
  bt.el.style.opacity = String(intro ? 1 - outK : Math.min(1, inK * 1.4) * (1 - outK));
  bt.el.style.transform = window.innerWidth > 760 ? `translate3d(0, calc(-50% + ${(-outK * 6).toFixed(2)}vh), 0)` : `translate3d(0, ${(-outK * 4).toFixed(2)}vh, 0)`;
  // the words arrive one after another over the first part of the window
  const w = intro ? 1 : range(p, bt.a, bt.a + 0.06);
  const n = bt.words.length;
  bt.words.forEach((s, i) => {
    const local = reduce ? 1 : ease(clamp(w * (1 + n * 0.12) - i * 0.12));
    s.style.opacity = String(local);
    s.style.transform = local >= 1 ? "" : `translate3d(0, ${((1 - local) * 0.5).toFixed(3)}em, 0)`;
    s.style.filter = local >= 1 ? "" : `blur(${((1 - local) * 6).toFixed(1)}px)`;
  });
}
// the intro arrives with CSS (world.css: .beat--intro), so it is painting from the first frame, before this script runs

onFrame(() => {
  const { p, r, vh } = pinP();
  stageP = p;
  if (r.bottom < 0 || r.top > vh) return;
  for (const bt of beats) renderBeat(bt, p);
  bars.forEach((b, i) => b.style.setProperty("--k", range(p, ...BAR_W[i]).toFixed(3)));
  if (veil2) veil2.style.opacity = String(range(p, 0.72, 0.8));
  if (cue) cue.style.opacity = String(1 - range(p, 0.01, 0.05));
  if (apron) apron.style.transform = `translate3d(0, ${(100 - ease(range(p, 0.955, 1)) * 100).toFixed(2)}%, 0)`;
  if (hero) {
    const h = hero.hud();
    const s = h.fly > 0.02 ? "Walking in" : h.step;
    const line = `${s}|${h.placed}`;
    if (line !== lastHud) { lastHud = line; hudStep.textContent = s; hudCount.textContent = ` ${h.placed.toLocaleString("en-NZ")} / ${h.total.toLocaleString("en-NZ")} parts placed`; }
  }
});

// three.js loads after first paint, so the words and the still arrive first
const env = { host, stage, onFrame, progress: () => stageP, active: () => stageOn };
const bootHero = () => import("./hero-world.js?v=1").then((m) => m.start(env)).then((api) => { hero = api; }).catch((e) => console.warn("world: showing the still picture.", e));
if ("requestIdleCallback" in window) requestIdleCallback(bootHero, { timeout: 600 }); else setTimeout(bootHero, 200);

/* ---------- nav: paper glass once scrolled, plum over the one dark band ---------- */
{
  const nav = document.getElementById("nav");
  const dark = [...document.querySelectorAll("[data-tone=dark]")];
  let tone = "light", scrolled = null;
  onFrame(() => {
    const y = 36; let t = "light";
    for (const el of dark) { const r = el.getBoundingClientRect(); if (r.top <= y && r.bottom > y) { t = "dark"; break; } }
    if (t !== tone) { tone = t; nav.dataset.tone = t; }
    const sc = scrollY > 40;
    if (sc !== scrolled) { scrolled = sc; nav.classList.toggle("is-scrolled", sc); }
  });
}

/* ---------- words that assemble: each [data-split] headline rises in word by word when it is first seen ---------- */
document.querySelectorAll("[data-split]").forEach(splitWords);

/* ---------- reveals (patterns/reveals.md) ---------- */
{
  const els = document.querySelectorAll("[data-reveal], [data-split]");
  if (!("IntersectionObserver" in window) || reduce) els.forEach((el) => el.classList.add("is-in"));
  else {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach((el) => io.observe(el));
    setTimeout(() => document.querySelectorAll("[data-reveal]:not(.is-in), [data-split]:not(.is-in)").forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add("is-in"); }), 2500);
  }
}

/* ---------- the tools: frames unmask as they arrive, the big numbers drift against the scroll ---------- */
{
  const masks = [...document.querySelectorAll("[data-unmask]")].map((el) => ({ el, mode: el.dataset.unmask, inner: el.querySelector(".tool__inner"), last: -1 }));
  const nums = [...document.querySelectorAll(".tool .idx")].map((el) => ({ el, last: null }));
  if (reduce) masks.forEach((m) => (m.el.style.clipPath = "none"));
  else onFrame(() => {
    const vh = innerHeight;
    const rs = masks.map((m) => m.el.getBoundingClientRect()), ns = nums.map((n) => n.el.getBoundingClientRect());
    masks.forEach((m, i) => {
      const r = rs[i]; if (r.bottom < -100 || r.top > vh + 100) return;
      const e = Math.round(ease(range(vh - r.top, vh * 0.05, vh * 0.75)) * 1000) / 1000;
      if (e === m.last) return; m.last = e;
      const k = 1 - e;
      m.el.style.clipPath = m.mode === "center" ? `inset(${(k * 14).toFixed(2)}% ${(k * 22).toFixed(2)}% ${(k * 14).toFixed(2)}% ${(k * 22).toFixed(2)}%)`
        : m.mode === "left" ? `inset(0 0 0 ${(k * 60).toFixed(2)}%)` : `inset(${(k * 45).toFixed(2)}% 0 0 0)`;
      if (m.inner) m.inner.style.transform = `scale(${(1 + k * 0.16).toFixed(4)})`;
    });
    nums.forEach((n, i) => {
      const r = ns[i]; if (r.bottom < -200 || r.top > vh + 200) return;
      const v = Math.round(((r.top + r.height / 2 - vh / 2) / vh) * -36);
      if (v !== n.last) { n.last = v; n.el.style.transform = `translate3d(0, ${v}px, 0)`; }
    });
  });
}

/* ---------- tool previews: the real tool, lazily, one at a time, gone when off screen ---------- */
{
  const cards = [...document.querySelectorAll("[data-tool]")];
  let live = null;
  const status = (c, txt) => { const s = c.querySelector(".status"); if (s) s.textContent = txt; };
  function close(c) {
    if (!c) return;
    const m = c.querySelector(".tool__media"), f = m.querySelector("iframe");
    f?.remove(); m.classList.remove("is-live", "is-hands"); status(c, "");
    const b = c.querySelector("[data-preview]"); if (b) { b.setAttribute("aria-pressed", "false"); b.textContent = "Preview here"; }
    if (live === c) live = null;
  }
  function open(c, hands) {
    if (live && live !== c) close(live);
    const m = c.querySelector(".tool__media");
    let f = m.querySelector("iframe");
    if (!f) {
      f = document.createElement("iframe");
      f.src = c.dataset.embed || c.dataset.url; f.title = "Live preview: " + (c.dataset.embedTitle || c.querySelector("h3").getAttribute("aria-label") || c.querySelector("h3").textContent);
      f.allow = "fullscreen; xr-spatial-tracking"; f.referrerPolicy = "strict-origin-when-cross-origin"; f.loading = "eager";
      f.setAttribute("tabindex", hands ? "0" : "-1");
      status(c, "Loading the live tool…");
      // give the tool a moment to draw its first frame before it replaces the still, so the swap never shows a blank
      f.addEventListener("load", () => setTimeout(() => { if (!f.isConnected) return; m.classList.add("is-live"); status(c, m.classList.contains("is-hands") ? "Live · use it here" : "Live preview"); }, 2500), { once: true });
      m.append(f);
    }
    live = c;
    if (hands) { m.classList.add("is-hands"); f.setAttribute("tabindex", "0"); if (m.classList.contains("is-live")) status(c, "Live · use it here"); }
    const b = c.querySelector("[data-preview]"); if (b && hands) { b.setAttribute("aria-pressed", "true"); b.textContent = "Close preview"; }
  }
  cards.forEach((c) => {
    const b = c.querySelector("[data-preview]");
    b?.addEventListener("click", () => (b.getAttribute("aria-pressed") === "true" ? close(c) : open(c, true)));
    if (fine) {
      let timer = 0;
      const media = c.querySelector(".tool__media");
      media.addEventListener("pointerenter", () => { timer = setTimeout(() => open(c, false), 650); });
      media.addEventListener("pointerleave", () => { clearTimeout(timer); });
    }
  });
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { for (const e of es) if (!e.isIntersecting && e.target === live) close(e.target); }, { threshold: 0 });
    cards.forEach((c) => io.observe(c));
    // a desktop with a mouse runs the zero-chrome scenes by themselves once a frame is well in view (one at a time)
    const big = fine && innerWidth >= 1100 && !reduce && !(navigator.connection && navigator.connection.saveData);
    if (big) {
      const timers = new Map();
      const auto = new IntersectionObserver((es) => {
        for (const e of es) {
          const c = e.target.closest("[data-tool]");
          clearTimeout(timers.get(c));
          if (e.isIntersecting) timers.set(c, setTimeout(() => { if (live && live.querySelector(".is-hands")) return; if (live !== c) open(c, false); }, 900));
        }
      }, { threshold: 0.6 });
      cards.filter((c) => c.dataset.embed).forEach((c) => auto.observe(c.querySelector(".tool__media")));
    }
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && live && !live.querySelector(".is-hands")) close(live); });
}

/* ---------- how we work: a draft waits for a yes (it shows the rule; nothing is sent) ---------- */
{
  const flow = document.getElementById("flow"), btn = document.getElementById("approve"), st = document.getElementById("flow-status");
  if (flow && btn && st) {
    btn.hidden = false;
    btn.addEventListener("click", () => {
      if (flow.dataset.state === "waiting") { flow.dataset.state = "approved"; st.textContent = "Approved by you. Out it goes."; btn.textContent = "Start again"; }
      else { flow.dataset.state = "waiting"; st.textContent = "Draft ready. Waiting for a yes."; btn.textContent = "Approve"; }
    });
  }
}

/* ---------- the closing wordmark fits its line exactly (patterns/type.md) ---------- */
{
  const el = document.querySelector(".fit");
  if (el) {
    const parent = el.parentElement;
    const fit = () => {
      el.style.fontSize = "100px";
      const cs = getComputedStyle(parent), avail = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (el.offsetWidth) el.style.fontSize = `${(98 * avail) / el.offsetWidth}px`;
    };
    fit(); document.fonts?.ready.then(fit);
    new ResizeObserver(fit).observe(parent);
  }
}

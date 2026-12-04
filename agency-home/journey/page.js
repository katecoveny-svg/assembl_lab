// assembl.co.nz home: the page engine. One requestAnimationFrame loop (tools/scroll-kit/patterns/engine.md):
// Lenis advances, then the journey reads its pinned progress, eases toward it and draws one frame of the world;
// the beat lines unmask as their window arrives; the tool doorways get their links laid over them.
// Reduced motion keeps the scroll mapping without smoothing, idle drift or parallax.
const q = new URLSearchParams(location.search);
// An old deep link to the Pavilion walk-through goes to the page that now holds it.
if (q.get("view") === "pavilion" || q.get("view") === "study" || location.hash === "#pavilion") {
  location.replace("/pavilion/" + location.search + (location.hash || "#pavilion"));
}
const capture = q.has("capture");              // used to render the poster and the loop video, frame by frame
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || q.get("motion") === "reduce";
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
const phone = matchMedia("(max-width: 760px)").matches || (!fine && Math.min(screen.width, screen.height) < 600);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => 1 - (1 - t) ** 3;

/* ---------- words: wrap each word so it can rise out of a mask ---------- */
function splitWords(el) {
  if (el.dataset.split) return [...el.querySelectorAll(".w>span")];
  el.dataset.split = "1";
  const label = el.textContent.replace(/\s+/g, " ").trim(), out = [];
  const walk = (node) => {
    for (const n of [...node.childNodes]) {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(" "); return; }
          const w = document.createElement("span"), s = document.createElement("span");
          w.className = "w"; w.setAttribute("aria-hidden", "true"); s.textContent = part; w.append(s); frag.append(w); out.push(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    }
  };
  walk(el);
  el.setAttribute("aria-label", label);
  out.forEach((s, i) => s.parentNode.style.setProperty("--wi", i));
  return out;
}

/* ---------- the loop ---------- */
const subs = new Set();
const onFrame = (fn) => subs.add(fn);
let lenis = null;
function startLenis() {
  if (reduce || capture || !window.Lenis) return;
  lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.85 });
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute("href"), el = id.length > 1 && document.getElementById(id.slice(1));
  if (!el || !lenis) return;
  e.preventDefault(); lenis.scrollTo(el, { duration: 1.6, offset: id === "#top" ? 0 : -60 }); history.replaceState(null, "", id);
});
if (window.Lenis) startLenis(); else addEventListener("load", startLenis, { once: true });
let visible = !document.hidden;
document.addEventListener("visibilitychange", () => { visible = !document.hidden; });
function loop(time) {
  lenis?.raf(time);
  if (visible) subs.forEach((fn) => fn(time));
  requestAnimationFrame(loop);
}
if (!capture) requestAnimationFrame(loop);

/* ---------- nav tone ---------- */
const nav = document.getElementById("nav"), stage = document.getElementById("world");
let navLight = null;
onFrame(() => {
  const light = stage.getBoundingClientRect().bottom < 70;
  if (light !== navLight) { navLight = light; nav.classList.toggle("is-light", light); }
});

/* ---------- the journey stage ---------- */
const pin = stage.querySelector(".journey__pin"), host = document.getElementById("journey-gl");
const doorsEl = document.getElementById("doors"), doorLis = [...doorsEl.querySelectorAll("li")];
const railNow = stage.querySelector(".rail__now"), railK = stage.querySelector(".rail__track i"), cue = stage.querySelector(".cue");
const NAMES = [[0, "01 · Opening"], [0.12, "02 · Descent"], [0.32, "03 · The way through"], [0.5, "04 · Arrival"], [0.7, "05 · The garden"], [0.86, "06 · The tools"]];
const beats = [...stage.querySelectorAll(".beat")].map((el) => {
  const [a, b] = el.dataset.beat.split(",").map(Number);
  const t = el.querySelector("[data-words]");
  return { el, a, b, intro: a === 0, words: t ? splitWords(t) : [], last: "" };
});
let stageOn = true;
if ("IntersectionObserver" in window) new IntersectionObserver((es) => { stageOn = es[es.length - 1].isIntersecting; }).observe(stage);
const progress = () => { const r = stage.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };

function renderBeat(bt, p) {
  const inK = bt.intro ? 1 : range(p, bt.a, bt.a + 0.035), outK = range(p, bt.b - 0.03, bt.b);
  const k = inK * (1 - outK);
  const w = bt.intro ? 1 : range(p, bt.a, bt.a + 0.05);
  const key = k.toFixed(3) + "|" + w.toFixed(3);
  if (key === bt.last) return; bt.last = key;
  const on = k > 0.002;
  bt.el.classList.toggle("is-on", on);
  bt.el.style.opacity = on ? String(bt.intro ? 1 - outK : Math.min(1, inK * 1.5) * (1 - outK)) : "0";
  bt.el.style.transform = `translate3d(0, ${(-outK * 5).toFixed(2)}vh, 0)`;
  if (bt.intro) return;
  const n = bt.words.length;
  bt.words.forEach((s, i) => {
    const local = reduce ? 1 : ease(clamp(w * (1 + n * 0.1) - i * 0.1));
    s.style.transform = local >= 1 ? "" : `translate3d(0, ${((1 - local) * 105).toFixed(1)}%, 0)`;
  });
}
let lastName = "";
function renderOverlay(p) {
  for (const bt of beats) renderBeat(bt, p);
  let nm = NAMES[0][1]; for (const [a, s] of NAMES) if (p >= a) nm = s;
  if (nm !== lastName) { lastName = nm; railNow.textContent = nm; }
  railK.style.setProperty("--k", p.toFixed(4));
  cue.style.opacity = String(0.8 * (1 - range(p, 0.005, 0.03)));
}

/* ---------- the world ---------- */
let world = null, tCur = 0, lastDrawn = -1, pointer = { x: 0, y: 0 };
const t0 = performance.now();
function webgl2() { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } }
function fallbackVideo() {
  // no WebGL 2 here: the designed still stays, and the loop film plays over it where motion is welcome
  if (reduce || capture) return;
  const v = document.createElement("video");
  Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: true, preload: "metadata", poster: phone ? "/journey/poster-phone.webp?v=1" : "/journey/poster.webp?v=1" });
  v.setAttribute("aria-hidden", "true"); v.src = "/journey/journey-loop.mp4?v=1";
  v.addEventListener("playing", () => host.classList.add("is-film"), { once: true });
  host.append(v); v.play?.().catch(() => {});
}
async function bootWorld() {
  const heroSrc = host.dataset.heroSrc || "https://lab.assembl.co.nz/nz-planting-studio/studio-v9.2?embed=hero";
  if (heroSrc) {
    const heroFrame = document.createElement("iframe");
    heroFrame.id = "hero-frame";
    heroFrame.src = heroSrc;
    heroFrame.title = "assembl Landscape & Pool Studio, drawn live";
    heroFrame.allow = "fullscreen";
    heroFrame.referrerPolicy = "origin";
    heroFrame.setAttribute("aria-hidden", "true");
    host.append(heroFrame);
    doorsEl.classList.add("is-list");
    const reveal = () => host.classList.add("is-live");
    addEventListener("message", (e) => {
      if (e.data && e.data.type === "assembl-hero-ready") reveal();
    });
    heroFrame.addEventListener("load", () => setTimeout(reveal, 600), { once: true });
    // the garden camera follows the scroll: send the eased progress to the studio inside the frame
    const heroOrigin = new URL(heroSrc, location.href).origin;
    let sent = -1;
    const send = (t, snap) => { if (!heroFrame.contentWindow) return; heroFrame.contentWindow.postMessage({ type: "assembl-hero-scroll", t, snap: !!snap }, heroOrigin); sent = t; };
    addEventListener("message", (e) => { if (e.origin === heroOrigin && e.data && e.data.type === "assembl-hero-ready") send(progress(), true); });
    world = { resize() {}, setPointer() {}, frame(t) { if (Math.abs(t - sent) > 0.0004) send(t); }, doorways() { return []; } };
    window.__journey = { frame: (t) => { send(t, true); renderOverlay(t); placeDoors(t); }, ready: true };
    return;
  }
  if (!webgl2()) return fallbackVideo();
  try {
    const { createJourney } = await import("./scene.js?v=1");
    const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
    const dpr = capture ? 1 : Math.min(devicePixelRatio || 1, phone ? 1 : 1.5);
    world = await createJourney(canvas, { tier: phone && !q.has("tier") ? "low" : (q.get("tier") || "high"), dpr, capture });
    addEventListener("resize", () => { world.resize(); lastDrawn = -1; });
    world.frame(capture ? 0 : progress(), 0, { calm: reduce });
    requestAnimationFrame(() => host.classList.add("is-live"));
    window.__journey = { frame: (t, time) => { world.frame(t, time, { calm: true, still: true }); renderOverlay(t); placeDoors(t); }, ready: true };
  } catch (e) {
    console.warn("journey: showing the still picture.", e);
    fallbackVideo();
  }
}
function placeDoors(t) {
  const on = range(t, 0.86, 0.93);
  doorsEl.classList.toggle("is-off", on < 0.02);
  if (!world || on < 0.02) return;
  if (doorsEl.classList.contains("is-list")) { doorLis.forEach((li) => (li.style.opacity = String(on))); return; }
  const ds = world.doorways();
  // labels alternate above and below their doorways so neighbours never collide, and stay inside the screen
  ds.forEach((d, i) => {
    const li = doorLis.find((l) => l.dataset.door === d.id); if (!li) return;
    const above = i % 2 === 0, w = li.offsetWidth || 180;
    const x = clamp(d.x, w / 2 + 12, innerWidth - w / 2 - 12);
    const y = above ? d.y - 6 : d.fy + 14;
    li.classList.toggle("is-below", !above);
    li.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, ${above ? "-100%" : "0"})`;
    li.style.opacity = d.vis ? String(on) : "0";
  });
}
// phones (or iframe hero): lay the labels out as a clean list
function doorsLayout() { doorsEl.classList.toggle("is-list", innerWidth < 760 || !!document.getElementById("hero-frame")); }

if (fine && !reduce) addEventListener("pointermove", (e) => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

onFrame((time) => {
  if (!stageOn) return;
  const p = progress();
  // ease the camera toward the scroll position (Lenis already smooths the wheel; this keeps touch and keys smooth too)
  tCur = reduce ? p : tCur + (p - tCur) * 0.12;
  if (Math.abs(p - tCur) < 0.0002) tCur = p;
  renderOverlay(tCur);
  if (!world) return;
  world.setPointer(pointer.x, pointer.y);
  // reduced motion: draw only when the scroll moved; otherwise every frame, for wind, water and drifting motes
  if (reduce && Math.abs(tCur - lastDrawn) < 0.00005) return;
  world.frame(tCur, (time - t0) / 1000, { calm: reduce });
  lastDrawn = tCur;
  placeDoors(tCur);
});

if (capture) document.documentElement.classList.add("is-capture");
// for automated checks: settle the eased camera on the current scroll position at once
window.__journeySettle = () => { tCur = progress(); lastDrawn = -1; return { t: tCur, live: !!world }; };
// start drawing once the still is on screen, so the first paint is never held up by the 3D
if (document.readyState === "complete") setTimeout(bootWorld, 30);
else addEventListener("load", () => setTimeout(bootWorld, 30), { once: true });
doorsLayout(); addEventListener("resize", doorsLayout);

/* ---------- below the journey: reveal as each part arrives ---------- */
const reveals = [...document.querySelectorAll("[data-reveal]")];
if ("IntersectionObserver" in window && !reduce) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  reveals.forEach((el) => io.observe(el));
} else reveals.forEach((el) => el.classList.add("in"));

/* ---------- how we work: the rule that a person approves. Nothing is sent anywhere. ---------- */
const flow = document.getElementById("flow"), btn = document.getElementById("approve"), status = document.getElementById("flow-status");
if (flow && btn && status) btn.addEventListener("click", () => {
  if (flow.dataset.state === "waiting") { flow.dataset.state = "approved"; status.textContent = "Approved by you. Only now would it go out."; btn.textContent = "Start again"; }
  else { flow.dataset.state = "waiting"; status.textContent = "Draft ready. Waiting for a yes."; btn.textContent = "Approve"; }
});

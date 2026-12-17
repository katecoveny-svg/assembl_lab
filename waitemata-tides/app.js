// Waitematā tides: the page. Published LINZ values are shown exactly as published; anything between a high and a low
// is computed and says so. All times are New Zealand time (Pacific/Auckland), daylight saving included.
import * as T from './tide.js';

const $ = (id) => document.getElementById(id);
const QS = new URLSearchParams(location.search);
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMBED = QS.get('view') === 'harbour';
const STILL = QS.has('still');
const LOW = QS.get('quality') === 'low';
const phone = () => matchMedia('(max-width: 760px)').matches;
if (EMBED) root.classList.add('embed');
if (STILL) root.classList.add('still');
if (QS.has('clean')) root.classList.add('clean');

let events = [], days = null, first = '', lastDay = '';
let date = '';          // the selected Auckland date
let at = 0;             // the playhead, seconds
let followNow = true;   // the playhead follows the clock
let scene = null, playing = null;
const nowS = () => Math.floor(Date.now()/60000)*60;

// ---- formatting ----
const dayWord = (d) => {
  const today = T.dateOf(nowS());
  if (d === today) return 'Today';
  if (d === T.addDays(today, 1)) return 'Tomorrow';
  if (d === T.addDays(today, -1)) return 'Yesterday';
  return T.shortDate(d);
};
const m1 = (h) => h.toFixed(1);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---- the glanceable answer: next high and low from the real clock ----
function showNext() {
  const t = nowS();
  for (const [kind, id] of [['High', 'nextHigh'], ['Low', 'nextLow']]) {
    const e = T.nextOf(events, t, kind), box = $(id);
    if (!e) { box.querySelector('strong').textContent = '—'; box.querySelector('.h').textContent = ''; box.querySelector('.when').textContent = 'Past the published tables'; continue; }
    box.querySelector('strong').textContent = e.clock;
    box.querySelector('.h').textContent = e.height + ' m';
    box.querySelector('.when').textContent = dayWord(e.date) + ' · ' + e.zone;
    box.dataset.t = e.t;
  }
  const now = T.heightAt(events, t);
  $('nowLine').textContent = now ? `Predicted ${T.clockOf(t)} ${T.zoneName(t)} · ${now.exact ? now.from.height : "≈ "+now.h.toFixed(2)} m · ${now.exact ? now.from.kind : now.rising ? "rising" : "falling"}` : 'Outside the published predictions (2025 to 2029)';
}

// ---- the day: the curve, the published events and the playhead ----
const VB = { w: 640, h: 150, l: 26, r: 8, t: 10, b: 24 };
const HMAX = 4;
let dayT0 = 0, dayT1 = 0;
const xOf = (t) => VB.l + (t - dayT0) / (dayT1 - dayT0) * (VB.w - VB.l - VB.r);
const yOf = (h) => VB.t + (1 - h / HMAX) * (VB.h - VB.t - VB.b);
const tOfX = (x) => dayT0 + clamp01((x - VB.l) / (VB.w - VB.l - VB.r)) * (dayT1 - dayT0);
function clamp01(v) { return Math.min(1, Math.max(0, v)); }

function sunTimes(d) {
  const [a, b] = T.dayRange(d); let prev = T.sunPosition(a).alt, rise = null, set = null;
  for (let t = a + 300; t <= b; t += 300) { const s = T.sunPosition(t).alt; if (prev < -0.833 && s >= -0.833) rise = t; if (prev >= -0.833 && s < -0.833) set = t; prev = s; }
  return { rise, set };
}

function drawDay() {
  [dayT0, dayT1] = T.dayRange(date);
  const svg = $('curve');
  const parts = [];
  // night, from the sun's real times for this day
  const { rise, set } = sunTimes(date);
  const y0 = VB.t, y1 = VB.h - VB.b;
  if (rise) parts.push(`<rect class="night" x="${VB.l}" y="${y0}" width="${xOf(rise) - VB.l}" height="${y1 - y0}"/>`);
  if (set) parts.push(`<rect class="night" x="${xOf(set)}" y="${y0}" width="${VB.w - VB.r - xOf(set)}" height="${y1 - y0}"/>`);
  for (let m = 0; m <= HMAX; m++) parts.push(`<line class="grid" x1="${VB.l}" x2="${VB.w - VB.r}" y1="${yOf(m)}" y2="${yOf(m)}"/><text class="ax" x="${VB.l - 7}" y="${yOf(m) + 3.5}" text-anchor="end">${m}</text>`);
  for (let hr = 0; hr <= 24; hr += 6) {
    const t = Math.min(dayT1, dayT0 + hr * 3600 + (hr === 24 ? 0 : 0));
    const x = hr === 24 ? VB.w - VB.r : xOf(t);
    parts.push(`<text class="ax" x="${x}" y="${VB.h - 7}" text-anchor="${hr === 0 ? 'start' : hr === 24 ? 'end' : 'middle'}">${String(hr).padStart(2, '0')}</text>`);
  }
  // the computed line: sampled every ten minutes from the published highs and lows either side of this day
  const pts = [];
  for (let t = dayT0; t <= dayT1; t += 600) { const r = T.heightAt(events, t); if (r) pts.push([xOf(t), yOf(r.h)]); }
  if (pts.length > 1) {
    const d = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
    parts.push(`<path class="fill" d="${d}L${pts.at(-1)[0].toFixed(1)} ${y1}L${pts[0][0].toFixed(1)} ${y1}Z"/><path class="line" d="${d}"/>`);
  }
  // the published events
  const todays = events.filter((e) => e.date === date);
  for (const e of todays) parts.push(`<circle class="ev ${e.kind.toLowerCase()}" cx="${xOf(e.t).toFixed(1)}" cy="${yOf(e.h).toFixed(1)}" r="4.2"><title>${e.kind} ${e.clock} ${e.zone}, ${e.height} m (LINZ)</title></circle>`);
  // now, if this is today
  const t = nowS();
  if (t >= dayT0 && t < dayT1) parts.push(`<line class="nowtick" x1="${xOf(t)}" x2="${xOf(t)}" y1="${y0}" y2="${y1}"/>`);
  parts.push(`<g id="head"><line class="head" y1="${y0}" y2="${y1}"/><circle class="headdot" r="5.5"/></g>`);
  svg.innerHTML = parts.join('');
  $('events').innerHTML = todays.length ? todays.map((e) => `<li class="${e.kind.toLowerCase()}"><button type="button" data-t="${e.t}"><span class="k mono">${e.kind}</span><span class="c">${e.clock}</span><span class="v">${e.height} m</span></button></li>`).join('') : '<li class="none">No published tides for this day.</li>';
  $('dayLabel').textContent = (date === T.dateOf(nowS()) ? 'Today, ' : '') + T.shortDate(date) + ' ' + date.slice(0, 4);
  $('day').value = date;
  $('prev').disabled = date <= first; $('next').disabled = date >= lastDay;
  svg.setAttribute('aria-valuemin', '0'); svg.setAttribute('aria-valuemax', String(Math.round((dayT1 - dayT0) / 60)));
}

function setPlayhead(t, { fromUser = false } = {}) {
  at = Math.min(dayT1 - 1, Math.max(dayT0, t));
  const r = T.heightAt(events, at);
  const head = $('head');
  if (head && r) {
    const x = xOf(at), y = yOf(r.h);
    head.querySelector('line').setAttribute('x1', x); head.querySelector('line').setAttribute('x2', x);
    head.querySelector('circle').setAttribute('cx', x); head.querySelector('circle').setAttribute('cy', y);
  }
  // published value at this minute, if the playhead is on one
  const exact = events.find((e) => Math.abs(e.t - at) < 30);
  const zone = T.zoneName(at);
  let text;
  if (!r) text = 'No published prediction for this time.';
  else if (exact) text = `${exact.kind} tide ${exact.clock} ${exact.zone} · ${exact.height} m · LINZ`;
  else text = `${T.clockOf(at)} ${zone} · about ${m1(r.h)} m, ${r.rising ? 'rising' : 'falling'} · computed`;
  $('reading').textContent = text;
  const svg = $('curve');
  svg.setAttribute('aria-valuenow', String(Math.round((at - dayT0) / 60)));
  svg.setAttribute('aria-valuetext', text);
  if (fromUser) { followNow = false; root.classList.toggle('off-now', true); }
  pushScene();
}

// sand stays wet down from the last high water for a few hours after it
function wetLine(t, h) {
  const hi = T.lastHigh(events, t); if (!hi) return h;
  const age = (t - hi.t) / 3600;
  return h + Math.max(0, hi.h - h) * Math.exp(-age / 2.5);
}
function pushScene() {
  if (!scene) return;
  const r = T.heightAt(events, at);
  if (!r) return;
  const hi = T.lastHigh(events, at);
  scene.set(at, r.h, wetLine(at, r.h), hi ? hi.h : 3);
  placeChip();
}
function placeChip() {
  const chip = $('chip');
  if (!scene || !chip) return;
  const r = T.heightAt(events, at);
  const p = scene.board();
  const stage = $('stage');
  const ok = r && p && !p.behind && p.x > 30 && p.x < stage.clientWidth - 30 && p.y > 40 && p.y < stage.clientHeight - 20;
  chip.hidden = !ok;
  if (!ok) return;
  const caption = 'Predicted ' + m1(r.h) + ' m';
  if (chip.textContent !== caption) chip.textContent = caption;
  const position = `translate(${Math.round(p.x + 20)}px, ${Math.round(p.y - 13)}px)`;
  if (chip.style.transform !== position) chip.style.transform = position;
}

function pick(d, opts = {}) {
  if (!days[d]) { d = d < first ? first : lastDay; }
  date = d;
  drawDay();
  const t = nowS();
  const today = T.dateOf(t);
  if (opts.t != null) setPlayhead(opts.t, { fromUser: !!opts.fromUser });
  else if (d === today) { followNow = true; root.classList.remove('off-now'); setPlayhead(t); }
  else { followNow = false; root.classList.add('off-now'); const hi = events.find((e) => e.date === d && e.kind === 'High'); setPlayhead(hi ? hi.t : dayT0 + 12 * 3600); }
  if (!EMBED) {
    const url = new URL(location.href);
    if (d === today && followNow) url.searchParams.delete('date'); else url.searchParams.set('date', d);
    url.searchParams.delete('event');
    if (opts.t!=null) url.searchParams.set('at',String(Math.round(at)));
    else url.searchParams.delete('at');
    history.replaceState(null, '', url);
  }
}

// ---- play the day ----
function stopPlay() { if (playing) { cancelAnimationFrame(playing.raf); playing = null; } $('play').setAttribute('aria-pressed', 'false'); $('play').querySelector('span').textContent = 'Play the day'; }
function play() {
  if (playing) { stopPlay(); return; }
  followNow = false; root.classList.add('off-now');
  const span = dayT1 - dayT0, dur = 20000;
  let start = performance.now() - (at - dayT0) / span * dur;
  if (at >= dayT1 - 120) start = performance.now();
  $('play').setAttribute('aria-pressed', 'true'); $('play').querySelector('span').textContent = 'Pause';
  const step = () => {
    const f = (performance.now() - start) / dur;
    if (f >= 1) { setPlayhead(dayT1 - 60); stopPlay(); return; }
    setPlayhead(dayT0 + f * span);
    playing.raf = requestAnimationFrame(step);
  };
  playing = { raf: requestAnimationFrame(step) };
}
// Start at the selected NZ minute. Only Play the day may advance a study.

// ---- the week ahead ----
function showWeek() {
  const today = T.dateOf(nowS());
  const start = days[today] ? today : first;
  const rows = [];
  for (let i = 0; i < 7; i++) {
    const d = T.addDays(start, i); if (!days[d]) break;
    const ev = events.filter((e) => e.date === d);
    const cells = ev.map((e) => `<td class="${e.kind.toLowerCase()}"><span class="k mono">${e.kind}</span> ${e.clock} <span class="v">${e.height}</span></td>`).join('') + '<td></td>'.repeat(4 - ev.length);
    rows.push(`<tr${d === today ? ' class="today"' : ''}><th scope="row"><a href="?date=${d}" data-day="${d}">${esc(dayWord(d))}<span class="mono"> ${T.shortDate(d)}</span></a></th>${cells}<td class="zone mono">${ev[0]?.zone || ''}</td></tr>`);
  }
  $('weekRows').innerHTML = rows.join('');
  const [y, mo] = start.split('-');
  $('monthLink').href = `tables/${y}-${mo}.html`;
}

// ---- the scene ----
function hasWebGL2() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }
function illustration() {
  const tpl=$('fallbackImage');
  if(tpl)tpl.replaceWith(tpl.content.cloneNode(true));
  $('stage').dataset.state='poster';
}
async function startScene() {
  const stage = $('stage');
  if (QS.has('poster') || !hasWebGL2()) { illustration(); root.classList.add('no3d'); return; }
  try {
    const { createScene } = await import('./scene.js?v=tideline5');
    scene = await createScene($('gl'), {
      low: LOW, phone: phone(), reduced, still: STILL, capture: QS.has('capture'), debug: QS.get('debug') || '', cam: QS.get('cam') ? QS.get('cam').split(',').map(Number) : null,
      onReady() { stage.dataset.state='live'; root.classList.add('live'); window.__tidesReady = true; pushScene(); if (EMBED && document.referrer) try { parent.postMessage({ type: 'assembl:plate-ready' }, new URL(document.referrer).origin); } catch { /* not framed */ } },
      onFrame: placeChip,
      onLost() { illustration(); root.classList.remove('live'); root.classList.add('no3d'); $('chip').hidden = true; },
    });
    pushScene();
    window.__tides = { scene, set: (t) => { followNow = false; pick(T.dateOf(t), { t }); }, stats: () => scene.stats() };
  } catch (err) {
    console.warn('3D view unavailable:', err?.message || err);
    illustration(); root.classList.add('no3d'); window.__tidesErr = String(err?.message || err);
  }
}

// Keep one playhead, curve, date, datum and navigation warning in both views.
function offerHarbour() {
  if (EMBED || STILL || QS.has('poster') || QS.has('clean') || QS.has('capture')) return startScene();
  const focus = $('focusHarbour'), open = $('openHarbour');
  const wide = on => {
    root.classList.toggle('harbour-wide', on);
    focus.setAttribute('aria-pressed', String(on));
    focus.textContent = on ? 'Show readings' : 'Wider view';
  };
  focus.onclick = () => wide(!root.classList.contains('harbour-wide'));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && root.classList.contains('harbour-wide')) wide(false);
  });
  const status = new MutationObserver(() => {
    if (root.classList.contains('no3d')) {
      status.disconnect();
      wide(false);
      focus.hidden = open.hidden = true;
    } else if (root.classList.contains('live')) {
      focus.hidden = false;
      if (document.activeElement === open) focus.focus({ preventScroll:true });
      open.hidden = true;
    }
  });
  status.observe(root, { attributes:true, attributeFilter:['class'] });
  if (!navigator.connection?.saveData) return startScene();
  illustration();
  open.hidden = false;
  open.onclick = () => {
    open.onclick = null;
    open.textContent = 'Loading harbour…';
    startScene();
  };
}

// ---- wiring ----
function curveInput() {
  const svg = $('curve');
  const toT = (e) => { const r = svg.getBoundingClientRect(); return tOfX((e.clientX - r.left) / r.width * VB.w); };
  let dragging = false;
  svg.addEventListener('pointerdown', (e) => { dragging = true; svg.setPointerCapture(e.pointerId); stopPlay(); setPlayhead(toT(e), { fromUser: true }); });
  svg.addEventListener('pointermove', (e) => { if (dragging) setPlayhead(toT(e), { fromUser: true }); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  svg.addEventListener('pointercancel', () => { dragging = false; });
  svg.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 3600 : 900;
    const map = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step };
    if (e.key in map) { e.preventDefault(); stopPlay(); setPlayhead(at + map[e.key], { fromUser: true }); }
    if (e.key === 'Home') { e.preventDefault(); setPlayhead(dayT0, { fromUser: true }); }
    if (e.key === 'End') { e.preventDefault(); setPlayhead(dayT1 - 60, { fromUser: true }); }
  });
}

function gauge(events) {
  if (EMBED || QS.has('clean') || QS.has('capture')) return;
  import('./watch.js?v=water3').then(({mountGauge})=>mountGauge($('portGauge'),{events}))
    .catch(()=>{$('portGauge').textContent='Gauge unavailable';});
}
async function main() {
  try {
    const res = await fetch('data/events.json');
    if (!res.ok) throw new Error('data ' + res.status);
    days = await res.json();
  } catch {
    $('nowLine').textContent = 'The predictions could not load. The monthly tables still work.';
    illustration(); root.classList.add('nodata');
    gauge(null);
    return;
  }
  events = T.flatten(days);
  gauge(events);
  const keys = Object.keys(days).sort(); first = keys[0]; lastDay = keys.at(-1);
  $('day').min = first; $('day').max = lastDay;

  const atParam = QS.get('at');
  const req = QS.get('date');
  if (atParam) {
    const t = /^\d+$/.test(atParam) ? Number(atParam) : Date.parse(atParam) / 1000;
    if (Number.isFinite(t) && t >= events[0].t && t <= events.at(-1).t) pick(T.dateOf(t), { t, fromUser: true });
    else pick(T.dateOf(nowS()));
  } else if (req && days[req]) {
    const evi = QS.has('event') ? Number(QS.get('event')) : -1;
    const list = events.filter((e) => e.date === req);
    pick(req, Number.isInteger(evi) && list[evi] ? { t: list[evi].t, fromUser: true } : {});
  } else pick(T.dateOf(nowS()));
  showNext();
  showWeek();
  curveInput();

  $('prev').onclick = () => { stopPlay(); pick(T.addDays(date, -1)); };
  $('next').onclick = () => { stopPlay(); pick(T.addDays(date, 1)); };
  $('day').onchange = (e) => { stopPlay(); if (e.target.value) pick(e.target.value); };
  $('day').addEventListener('click', (e) => { try { e.target.showPicker(); } catch { /* the browser opens its own picker */ } });
  $('now').onclick = () => { stopPlay(); pick(T.dateOf(nowS())); };
  $('play').onclick = play;
  $('events').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b) { stopPlay(); setPlayhead(Number(b.dataset.t), { fromUser: true }); } });
  for (const id of ['nextHigh', 'nextLow']) $(id).addEventListener('click', () => { const t = Number($(id).dataset.t); if (t) { stopPlay(); pick(T.dateOf(t), { t, fromUser: true }); } });
  $('weekRows').addEventListener('click', (e) => { const a = e.target.closest('a[data-day]'); if (!a) return; e.preventDefault(); stopPlay(); pick(a.dataset.day); $('panel').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'end' }); });

  // keep the answer current: the clock moves on, and the day turns over at midnight in Auckland
  let lastToday = T.dateOf(nowS());
  const tick = () => {
    const t = nowS(), today = T.dateOf(t);
    showNext();
    if (today !== lastToday) { lastToday = today; showWeek(); if (followNow) pick(today); }
    else if (followNow && !playing) setPlayhead(t);
  };
  let previous = nowS();
  setInterval(() => { if (!document.hidden && previous !== nowS()) { previous=nowS(); tick(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  addEventListener('resize', () => placeChip());

  window.__tidesData = { events: events.length, first, lastDay };
  offerHarbour();
}
main();

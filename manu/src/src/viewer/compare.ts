// Compare two birds: the table of all eight is the page without script; this adds the pair on top: the two
// birds live in 3D on the stage (real scale by default: one millimetre is the same on both sides, see pair.ts),
// and the facts side by side below. The choice lives in the address (?a=tui&b=kereru) so a teacher can send a pair.
import type { FloraKind } from '../engine/nz/flora';
import type { PairLayout } from './pair';

interface Fact { t: string; src: string[] }
interface Bird { reo: string; mid: string; en: string; sci: string; len: number; lenSrc: string[]; weight: string; weightSrc: string[]; found: string; foundSrc: string[]; bill: Fact | null; diet: Fact; status: string; tone: string; quals: string[]; form: string; flora: string; floraKey: FloraKind }
interface Data { birds: Record<string, Bird>; refs: Record<string, { n: number; short: string; org: string }>; base: string }

const data = JSON.parse(document.getElementById('cmp-data')!.textContent!) as Data;
const hero = document.querySelector<HTMLElement>('.cmp-hero')!;
const pick = document.querySelector<HTMLElement>('.mt-pick')!;
const selA = document.querySelector<HTMLSelectElement>('#cmp-a')!;
const selB = document.querySelector<HTMLSelectElement>('#cmp-b')!;
const pair = document.querySelector<HTMLElement>('.mt-pair')!;
const sizeOut = document.querySelector<HTMLElement>('.cmp-size')!;
const stage = document.querySelector<HTMLElement>('#cmp-stage')!;
const stillA = document.querySelector<HTMLImageElement>('#cmp-still-a')!;
const stillB = document.querySelector<HTMLImageElement>('#cmp-still-b')!;
const tags = [...document.querySelectorAll<HTMLElement>('.cmp-tag')];
const ruler = document.querySelector<HTMLElement>('.cmp-ruler')!;
const pauseBtn = document.querySelector<HTMLButtonElement>('#cmp-pause')!;
const resetBtn = document.querySelector<HTMLButtonElement>('#cmp-reset')!;
const scaleBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-scale]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const refs = (ids: string[]) =>
  `<span class="mt-refs">${ids.map((id) => `<a class="mt-ref" href="#src-${data.refs[id].n}" aria-label="${esc(data.refs[id].short)}, source ${data.refs[id].n}">${esc(data.refs[id].short)}</a>`).join('')}</span>`;

const q = new URLSearchParams(location.search);
if (q.get('a') && data.birds[q.get('a')!]) selA.value = q.get('a')!;
if (q.get('b') && data.birds[q.get('b')!]) selB.value = q.get('b')!;
let real = q.get('scale') !== 'same';

function card(k: string, longest: number) {
  const b = data.birds[k];
  const w = ((b.len / longest) * 100).toFixed(1);
  return `<article class="mt-pair-card card" aria-labelledby="pc-${k}">
<a class="mt-pair-img thumb" href="${data.base}${k}/" tabindex="-1" aria-hidden="true"><img src="${data.base}stills/${k}-640.webp?v=2" width="640" height="512" alt="" loading="lazy" decoding="async"></a>
<div class="mt-pair-body">
<h2 id="pc-${k}" class="mt-pair-name"><a href="${data.base}${k}/" lang="mi">${esc(b.reo)}</a></h2>
<p class="mt-pair-en">${esc(b.en)} · <i lang="la">${esc(b.sci)}</i></p>
<dl class="mt-pair-dl">
<div><dt>Real length</dt><dd><span class="mt-scale" style="--w:${w}%"><span></span></span>${b.len} cm ${refs(b.lenSrc)}</dd></div>
<div><dt>Weight</dt><dd>${esc(b.weight)} ${refs(b.weightSrc)}</dd></div>
<div><dt>Bill</dt><dd>${b.bill ? `${esc(b.bill.t)} ${refs(b.bill.src)}` : '<span class="mt-muted">Not described in these sources</span>'}</dd></div>
<div><dt>Diet</dt><dd>${esc(b.diet.t)} ${refs(b.diet.src)}</dd></div>
<div><dt>Status (2021)</dt><dd><span class="mt-status-pill ${b.tone}">${esc(b.status)}</span>${b.quals.length ? ` <span class="mt-muted">Qualifiers: ${esc(b.quals.join(', '))}</span>` : ''} ${refs(['nztcs-2021'])}</dd></div>
</dl>
</div>
</article>`;
}

function sizeLine(a: string, b: string) {
  const A = data.birds[a];
  const B = data.birds[b];
  if (a === b) return 'Same bird on both sides: pick a different second bird.';
  const big = A.len >= B.len ? A : B;
  const small = big === A ? B : A;
  const ratio = big.len / small.len;
  if (ratio < 1.05) return `In life, the ${big.mid} and the ${small.mid} are about the same length.`;
  const r = ratio.toFixed(1).replace(/\.0$/, '');
  return `In life, the ${big.mid} is about ${r} times as long as the ${small.mid}. ${real ? 'On screen they are drawn to the same scale.' : 'On screen the models are the same size.'}`;
}

let viewer: Awaited<ReturnType<typeof import('./pair').openPair>> | null = null;
function render() {
  const a = selA.value;
  const b = selB.value;
  const longest = Math.max(data.birds[a].len, data.birds[b].len);
  pair.innerHTML = `<div class="mt-pair-grid">${card(a, longest)}${card(b, longest)}</div>`;
  sizeOut.textContent = sizeLine(a, b);
  for (const [i, k] of [a, b].entries()) {
    const t = tags[i];
    t.querySelector('b')!.textContent = data.birds[k].reo;
    t.querySelector('span')!.textContent = `${data.birds[k].len} cm`;
  }
  stillA.src = `${data.base}stills/${a}-640.webp?v=2`;
  stillB.src = `${data.base}stills/${b}-640.webp?v=2`;
  // the stills (no 3D) follow the scale choice too: each drawn by its real length against the longer bird
  stillA.style.transform = real ? `scale(${(data.birds[a].len / longest).toFixed(3)})` : '';
  stillB.style.transform = real ? `scale(${(data.birds[b].len / longest).toFixed(3)})` : '';
  stillA.alt = '';
  stage.setAttribute('aria-label', `${data.birds[a].reo} and ${data.birds[b].reo} as 3D models, side by side${real ? ', drawn to the same scale' : ', drawn the same size'}. Drag to turn them. Arrow keys turn; zero resets.`);
  const u = new URL(location.href);
  u.searchParams.set('a', a);
  u.searchParams.set('b', b);
  if (real) u.searchParams.delete('scale');
  else u.searchParams.set('scale', 'same');
  history.replaceState(null, '', u);
}

function setReal(on: boolean) {
  real = on;
  hero.toggleAttribute('data-real', on);
  for (const btn of scaleBtns) btn.setAttribute('aria-pressed', String((btn.dataset.scale === 'real') === on));
  viewer?.real(on);
  render();
}

// the name tags sit under each bird, and the 10 cm ruler shows the shared scale
function onLayout(l: PairLayout) {
  hero.toggleAttribute('data-stack', l.vertical);
  if (l.vertical && l.rects[1]) hero.style.setProperty('--seam', `${((l.rects[1].y / stage.clientHeight) * 100).toFixed(1)}%`);
  l.rects.forEach((r, i) => {
    const t = tags[i];
    if (!t) return;
    t.style.left = `${r.x + r.w / 2}px`;
    t.style.top = `${r.y + r.h * 0.66 + Math.min(54, r.h * 0.12)}px`;
  });
  const mm = l.pxPerMm[0];
  const i = ruler.querySelector('i')!;
  i.style.width = `${Math.max(8, 100 * mm).toFixed(1)}px`;
  const last = l.rects[l.rects.length - 1];
  if (last) ruler.style.top = `${Math.min(last.y + last.h - 46, last.y + last.h * 0.9)}px`;
}

// the pair's band sits under the picker on phones and under the bar on wide screens
function framing() {
  const s = stage.getBoundingClientRect();
  const panel = document.querySelector<HTMLElement>('.cmp-panel')!.getBoundingClientRect();
  const top = document.querySelector<HTMLElement>('.fg-top')!.getBoundingClientRect();
  const bar = pick.getBoundingClientRect();
  const wide = innerWidth > 760;
  // on wide screens the panel and the picker sit along the foot of the picture: the birds stand above them
  const credit = document.querySelector<HTMLElement>('.cmp-hero .fg-credit')!.getBoundingClientRect();
  const t = Math.max(top.bottom, credit.height ? credit.bottom : 0) - s.top + 8;
  const foot = Math.min(wide ? panel.top : s.bottom, wide && !pick.hidden ? bar.top : s.bottom);
  const b = wide ? Math.max(0, s.bottom - foot + 10) : 14;
  return { top: Math.max(0, t), bottom: b };
}

selA.addEventListener('change', () => {
  viewer?.set(0, selA.value, data.birds[selA.value].floraKey);
  render();
});
selB.addEventListener('change', () => {
  viewer?.set(1, selB.value, data.birds[selB.value].floraKey);
  render();
});
for (const btn of scaleBtns) btn.addEventListener('click', () => setReal(btn.dataset.scale === 'real'));
let paused = reduced.matches;
function syncPause() {
  pauseBtn.setAttribute('aria-pressed', String(paused));
  const label = paused ? 'Let the birds move' : 'Pause the birds';
  pauseBtn.setAttribute('aria-label', label);
  pauseBtn.title = label;
}
pauseBtn.addEventListener('click', () => {
  paused = !paused;
  viewer?.pause(paused);
  syncPause();
});
reduced.addEventListener('change', () => {
  if (reduced.matches) {
    paused = true;
    viewer?.pause(true);
    syncPause();
  }
});
resetBtn.addEventListener('click', () => viewer?.reset());
pick.hidden = false;
syncPause();
setReal(real);

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
async function start() {
  if (q.get('renderer') === 'still' || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData || !webglAvailable()) {
    for (const b of [pauseBtn, resetBtn]) b.disabled = true;
    return;
  }
  try {
    const { openPair } = await import('./pair');
    const canvas = stage.querySelector('canvas')!;
    viewer = await openPair(canvas, { perchUrl: `${data.base}models/perch.glb`, framing, onLayout });
    viewer.set(0, selA.value, data.birds[selA.value].floraKey);
    viewer.set(1, selB.value, data.birds[selB.value].floraKey);
    viewer.real(real);
    viewer.pause(paused);
    viewer.measure();
    hero.dataset.ready = '';
    canvas.addEventListener('webglcontextlost', () => {
      hero.removeAttribute('data-ready');
      viewer = null;
    }, { once: true });
    Object.assign(window, { __manuPair: viewer });
  } catch (err) {
    console.warn('manu compare: 3D did not start', err);
    for (const b of [pauseBtn, resetBtn]) b.disabled = true;
  }
}
requestAnimationFrame(() => requestAnimationFrame(() => void start()));

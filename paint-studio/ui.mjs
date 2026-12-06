// Shared calm UI for the paint studios: one tool rail, one panel.
import { NZ_MONTHS, PLANT_MAP, mixesFromCompositions, nzd } from './core.mjs';

export const ICONS = {
  look: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  lawn: '<path d="M4 20c1-5 2-8 3-10M9 20c0-5 1-9 3-13M15 20c0-4-1-8-2-10M20 20c-1-4-2-7-4-9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  mix: '<path d="M12 21v-8M12 13c-4 0-6-3-6-7 4 0 6 3 6 7Zm0-1c0-4 2-7 6-7 0 4-2 7-6 7ZM5 21h14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  tree: '<path d="M12 21v-6m0 0-3-3m3 3 3-2M12 3a6 6 0 0 0-6 6c0 2 1 3 2 4h8c1-1 2-2 2-4a6 6 0 0 0-6-6Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  groundcover: '<path d="M3 18c2-3 4-3 6 0 2-3 4-3 6 0 2-3 4-3 6 0M6 14l1-2M12 14v-3M18 14l-1-2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  gravel: '<g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="7" cy="15" r="2.2"/><circle cx="13" cy="17" r="1.8"/><circle cx="17.5" cy="13" r="2.4"/><circle cx="10.5" cy="10" r="1.6"/></g>',
  path: '<path d="M8 21 10 3m6 18L14 3M9 15h6M9.6 9h4.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  erase: '<path d="m4 15 9-9 7 7-6 6H8l-4-4Zm5 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  pool: '<path d="M4 8h16v9H4zM4 13c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 .5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  room: '<path d="M4 10 12 4l8 6v10H4V10Zm6 10v-6h4v6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  storey: '<path d="M5 20V12h14v8M7 12V6h10v6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  clad: '<path d="M5 4h14v16H5zM9 4v16M13 4v16M17 4v16" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  roof: '<path d="M3 13 12 5l9 8M6 11v8h12v-8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  deck: '<path d="M3 15h18M3 18h18M5 15v5M19 15v5M3 12h18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  glass: '<path d="M5 4h14v16H5zM12 4v16M8 8l3-3M14 14l4-4" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  fitting: '<path d="M12 3v4M8 21h8M10 21V11h4v10M7 11h10l-1-4H8l-1 4Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
};

export function shell({ studio, title }) {
  const links = [['landscape', 'Landscape', '/nz-planting-studio/paint-studio.html?studio=landscape', 'Landscape'], ['combined', 'House, pool and garden', '/nz-planting-studio/paint-studio.html?studio=combined', 'Combined'], ['architecture', 'Architecture', './architecture.html', 'Building']];
  document.body.innerHTML = `<div id="app">
  <header><a class="brand" href="/">assembl</a><span class="title">${title}</span>
   <nav class="studios" aria-label="Studios">${links.map(([id, t, h, sh]) => `<a href="${h}" ${id === studio ? 'aria-current="page"' : ''}><span class="long">${t}</span><span class="short">${sh}</span></a>`).join('')}</nav></header>
  <div class="rail" role="toolbar" aria-label="Tools"></div>
  <main id="stage"><div class="poster"><p>Setting out the site…</p></div><div class="hint" id="hint"></div>
   <div class="note">Drawn live in your browser. Not a photograph.</div>
   <div class="stagebtns"><button class="pill" id="undo">Undo</button><button class="pill" id="clear">Start again</button></div></main>
  <aside class="panel" id="panel"></aside></div>`;
  return { rail: document.querySelector('.rail'), stage: document.getElementById('stage'), panel: document.getElementById('panel'), hint: document.getElementById('hint') };
}

export function railButtons(rail, tools, onPick) {
  rail.innerHTML = '';
  for (const t of tools) {
    if (t === '-') { rail.appendChild(document.createElement('hr')); continue; }
    const b = document.createElement('button'); b.className = 'tool'; b.dataset.tool = t.id; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[t.icon || t.id]}</svg>${t.label}`;
    b.onclick = () => onPick(t.id); rail.appendChild(b);
  }
  return id => rail.querySelectorAll('.tool').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === id)));
}

export const TREE_CHOICES = ['pohutukawa', 'kowhai', 'tikouka', 'nikau', 'ponga', 'manuka'];
export const GROUNDCOVER_MIX = [{ id: 'panakenake', w: 3 }, { id: 'carex_testacea', w: 1.4 }, { id: 'poa_cita', w: 0.8 }];

// The landscape tool set, shared by the landscape and combined studios.
export function landscapeController(st, ui, extraTools = [], extraPanel = null) {
  const mixes = mixesFromCompositions();
  const state = { tool: 'mix', radius: 1.8, mix: mixes[0].id, species: 'pohutukawa' };
  const tools = [
    { id: 'look', label: 'Look around' }, '-',
    { id: 'mix', label: 'Native planting' }, { id: 'tree', label: 'Trees' }, { id: 'groundcover', label: 'Ground­cover' },
    { id: 'lawn', label: 'Lawn' }, { id: 'gravel', label: 'Gravel' }, { id: 'path', label: 'Path' }, { id: 'water', label: 'Pond' },
    ...extraTools, '-', { id: 'erase', label: 'Rub out' },
  ];
  const HINTS = { look: 'Drag to turn the view. Pinch or scroll to zoom.', mix: 'Drag across the ground to plant a native mix.', tree: 'Tap the ground to plant a tree.', groundcover: 'Drag to spread a low groundcover.', lawn: 'Drag to lay new lawn.', gravel: 'Drag to spread gravel.', path: 'Drag to lay a paved path.', water: 'Drag to dig a pond.', erase: 'Drag to rub out planting and surfaces.' };
  const press = railButtons(ui.rail, tools, id => pick(id));
  function getTool() {
    const t = state.tool;
    if (t === 'look') return { id: t, paints: false };
    const ex = extraTools.find(e => e.id === t); if (ex) return ex.tool(state);
    const r = t === 'tree' ? 1.2 : state.radius;
    return { id: t, paints: true, radius: r, spacing: t === 'tree' ? 2.2 : 0.45, mix: t === 'groundcover' ? GROUNDCOVER_MIX : mixes.find(m => m.id === state.mix)?.mix, species: state.species };
  }
  function pick(id) { state.tool = id; press(id); st.setPaintMode(id !== 'look'); ui.hint.textContent = HINTS[id] || extraTools.find(e => e.id === id)?.hint || ''; renderPanel(); }
  st.bindPointer(getTool);
  document.getElementById('undo').onclick = () => st.undo();

  function renderPanel() {
    const t = state.tool, p = ui.panel;
    let brush = '';
    if (t === 'mix') brush = `<h2>Planting mix</h2><div class="chips col">${mixes.map(m => `<button class="chip" data-mix="${m.id}" aria-pressed="${m.id === state.mix}"><span>${m.name}<small>${m.sub}</small></span></button>`).join('')}</div>`;
    if (t === 'tree') brush = `<h2>Tree</h2><div class="chips">${TREE_CHOICES.map(id => { const s = PLANT_MAP[id]; return `<button class="chip" data-sp="${id}" aria-pressed="${id === state.species}"><i style="background:${s.swatch || s.flowerColor}"></i><span>${s.maori}<small>${nzd(s.priceNZD)} · ${s.grade}</small></span></button>`; }).join('')}</div>`;
    const ex = extraTools.find(e => e.id === t);
    if (ex?.panel) brush = ex.panel(state);
    if (['mix', 'groundcover', 'lawn', 'gravel', 'path', 'water', 'erase'].includes(t)) brush += `<label class="slider">Brush size <span id="rv">${state.radius.toFixed(1)} m</span><input id="radius" type="range" min="0.6" max="4" step="0.1" value="${state.radius}"></label>`;
    p.innerHTML = brush + `
      <h2>Time of year</h2>
      <label class="slider">Month <span id="mv">${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][st.month]}</span><input id="month" type="range" min="0" max="11" step="1" value="${st.month}"></label>
      <div class="months">${NZ_MONTHS.map(m => `<span>${m[0]}</span>`).join('')}</div>
      <p class="bloom" id="bloom"></p>
      <label class="slider">Years after planting <span id="yv">${st.year}</span><input id="year" type="range" min="1" max="5" step="1" value="${st.year}"></label>
      ${extraPanel ? extraPanel() : ''}
      <h2>Plant list and cost</h2><div id="cost"></div>`;
    p.querySelectorAll('[data-mix]').forEach(b => b.onclick = () => { state.mix = b.dataset.mix; renderPanel(); });
    p.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { state.species = b.dataset.sp; renderPanel(); });
    ex?.bind?.(p, state, renderPanel);
    const rad = p.querySelector('#radius'); if (rad) rad.oninput = () => { state.radius = +rad.value; p.querySelector('#rv').textContent = state.radius.toFixed(1) + ' m'; };
    p.querySelector('#month').oninput = e => { st.setMonth(+e.target.value); p.querySelector('#mv').textContent = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][st.month]; };
    p.querySelector('#year').oninput = e => { st.setYear(+e.target.value); p.querySelector('#yv').textContent = st.year; };
    renderCost();
  }
  function renderCost() {
    const el = ui.panel.querySelector('#cost'); if (!el) return;
    const b = st.bloomingNow(); const bl = ui.panel.querySelector('#bloom');
    if (bl) bl.textContent = b.length ? 'Flowering now: ' + b.map(s => s.maori || s.common).join(', ') : 'Nothing you have planted flowers this month.';
    const rows = st.plantRows(), surf = st.surfaceRows(), extra = st.opts.costRows?.() || [];
    let total = 0, html = '<table>';
    for (const r of rows) { const c = r.n * r.s.priceNZD; total += c; html += `<tr><td>${r.s.maori}<small>${r.s.botanical} · ${r.s.grade}</small></td><td class="n">${r.n}</td><td class="c">${nzd(c)}</td></tr>`; }
    for (const r of surf) { if (r.cost != null) total += r.cost; html += `<tr><td>${r.label}<small>${r.note}${r.rate ? ' · ' + nzd(r.rate) + '/m²' : ''}</small></td><td class="n">${r.m2.toFixed(0)} m²</td><td class="c">${r.cost != null ? nzd(r.cost) : 'no rate yet'}</td></tr>`; }
    for (const r of extra) { if (r.cost != null) total += r.cost; html += `<tr><td>${r.label}<small>${r.note || ''}</small></td><td class="n">${r.qty || ''}</td><td class="c">${r.cost != null ? nzd(r.cost) : 'no rate yet'}</td></tr>`; }
    if (!rows.length && !surf.length && !extra.length) { el.innerHTML = '<p class="empty">Paint something and the plant list and cost appear here.</p>'; return; }
    html += `<tr class="total"><td>Indicative total</td><td></td><td class="c">${nzd(total)}</td></tr></table>
      <p class="mono">Indicative, excluding GST and labour. Plant grades and rates from the assembl NZ price book (nzPlants.js${st.opts.priceSources ? ', ' + st.opts.priceSources : ''}). Edit to your supplier price book before quoting.</p>`;
    el.innerHTML = html;
  }
  st.on(renderCost);
  pick('mix');
  return { state, pick, renderPanel, mixes };
}

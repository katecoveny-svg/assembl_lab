// Calm paint UI on top of the Landscape & Pool Studio v9.2 engine.
// The v9.2 scene, plant cards, house, pool, lighting and pricing are unchanged; this file only
// replaces the controls. It drives the v9.2 page through its own (hidden) buttons, sliders and cards,
// and reads cost from window.__nzStudio.getQuote(), so prices stay those in nzPlants.js / poolEngine.js.
const Q = new URLSearchParams(location.search);
const STUDIO = ['combined', 'architecture'].includes(Q.get('studio')) ? Q.get('studio') : 'landscape';
const $ = id => document.getElementById(id);
const nzd = v => '$' + Math.round(v).toLocaleString('en-NZ');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TREES = ['Pōhutukawa', 'Kōwhai', 'Tī Kōuka', 'Nīkau', 'Ponga', 'Mānuka'];

const ICON = {
  look: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  mix: '<path d="M12 21v-8M12 13c-4 0-6-3-6-7 4 0 6 3 6 7Zm0-1c0-4 2-7 6-7 0 4-2 7-6 7ZM5 21h14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  tree: '<path d="M12 21v-6m0 0-3-3m3 3 3-2M12 3a6 6 0 0 0-6 6c0 2 1 3 2 4h8c1-1 2-2 2-4a6 6 0 0 0-6-6Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  plant: '<path d="M3 18c2-3 4-3 6 0 2-3 4-3 6 0 2-3 4-3 6 0M6 14l1-2M12 14v-3M18 14l-1-2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  surface: '<g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="7" cy="15" r="2.2"/><circle cx="13" cy="17" r="1.8"/><circle cx="17.5" cy="13" r="2.4"/><circle cx="10.5" cy="10" r="1.6"/></g>',
  feature: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  erase: '<path d="m4 15 9-9 7 7-6 6H8l-4-4Zm5 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  pool: '<path d="M4 8h16v9H4zM4 13c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 .5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  clad: '<path d="M5 4h14v16H5zM9 4v16M13 4v16M17 4v16" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  fit: '<path d="M3 15h18M3 18h18M5 15v5M19 15v5M7 12V6h10v6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  plan: '<path d="M4 4h16v16H4zM4 12h9V4M13 16v4" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  house: '<path d="M4 10 12 4l8 6v10H4V10Zm6 10v-6h4v6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
};
// Envelope rates (installed, per m², indicative) copied from architecture/cladding-stone-studio.html.
const CLAD_RATES = { dark_cedar: { rate: 195, name: 'Western red cedar rate' }, colorsteel: { rate: 165, name: 'Standing seam Colorsteel rate' } };
const ROOF_RATE = 165, KWILA = 195, DECK_M2 = 9.5 * 3.6, WALL_H = 2.8;
const ARCH_TOOLS = [
  { id: 'look', label: 'Look around', v9: 'orbit', hint: 'Drag to turn the view. Pinch or scroll to zoom.' }, '-',
  { id: 'design', icon: 'house', label: 'House design', v9: 'orbit', hint: 'Choose a house design. Walls, doors and glazing come with it.' },
  { id: 'clad', label: 'Cladding', v9: 'orbit', hint: 'Choose the cladding.' },
  { id: 'fit', label: 'Deck and fittings', v9: 'place-prop', tab: 'props', hint: 'Choose a fitting, then tap where it goes.' },
  { id: 'plan', label: 'Bring in a plan', v9: 'orbit', hint: 'Load a floor plan image or DXF to sit under the model.' },
  '-', { id: 'erase', label: 'Rub out', v9: 'erase', hint: 'Drag to rub out planting and fittings.' },
];
const LAND_TOOLS = [
  { id: 'look', label: 'Look around', v9: 'orbit', hint: 'Drag to turn the view. Pinch or scroll to zoom.' }, '-',
  { id: 'mix', label: 'Native planting', v9: 'paint-mix', tab: 'compositions', hint: 'Drag across the ground to plant a native mix.' },
  { id: 'tree', label: 'Trees', v9: 'paint-plant', tab: 'plants', hint: 'Tap or drag to plant the chosen tree.' },
  { id: 'plant', label: 'One plant', v9: 'paint-plant', tab: 'plants', hint: 'Drag to plant one kind of plant.' },
  { id: 'surface', label: 'Lawn, paths, gravel', v9: 'paint-surface', tab: 'surfaces', hint: 'Drag to lay lawn, paving, gravel or mulch.' },
  { id: 'feature', label: 'Features', v9: 'place-prop', tab: 'props', hint: 'Tap the ground to place the chosen feature.' },
  ...(STUDIO === 'combined' ? [{ id: 'pool', label: 'Pool', v9: 'orbit', hint: 'Choose a pool shell, finish and fence.' }, { id: 'house', label: 'House', v9: 'orbit', hint: 'Choose a house design and cladding.' }] : []),
  '-', { id: 'erase', label: 'Rub out', v9: 'erase', hint: 'Drag to rub out planting.' },
];
const TOOLS = STUDIO === 'architecture' ? ARCH_TOOLS : LAND_TOOLS;

function v9tool(t) { document.querySelector(`.tool-btn[data-tool="${t}"]`)?.click(); }
function v9tab(t) { document.querySelector(`.tab-btn[data-tab="${t}"]`)?.click(); }
function cards() { return [...document.querySelectorAll('#cards-rail .card')].map(c => ({ el: c, title: c.querySelector('.card-title')?.textContent.trim() || '', sub: c.querySelector('.card-sub')?.textContent.trim() || '', active: c.classList.contains('active') })); }
function setRange(id, v) { const el = $(id); if (!el) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
function setSelect(id, v) { const el = $(id); if (!el) return; el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }

const S = { tool: 'mix' };
let ui;

function shell() {
  const links = [['landscape', 'Landscape', '/nz-planting-studio/paint-studio.html?studio=landscape', 'Landscape'], ['combined', 'House, pool and garden', '/nz-planting-studio/paint-studio.html?studio=combined', 'Combined'], ['architecture', 'Architecture', '/nz-planting-studio/paint-studio.html?studio=architecture', 'Building']];
  const root = document.createElement('div'); root.id = 'pui';
  root.innerHTML = `<div class="bar"><a class="brand" href="/">assembl</a><span class="ttl">${{ combined: 'House, pool and garden', architecture: 'Architecture studio', landscape: 'Landscape paint studio' }[STUDIO]}</span>
    <nav aria-label="Studios">${links.map(([id, t, h, s]) => `<a href="${h}" ${id === STUDIO ? 'aria-current="page"' : ''}><span class="l">${t}</span><span class="s">${s}</span></a>`).join('')}</nav></div>
    <div class="rail" role="toolbar" aria-label="Tools"></div><div class="hint" id="pui-hint"></div>
    <div class="note">Drawn live in your browser. Not a photograph.</div>
    <div class="acts"><button class="pill" id="pui-undo">Undo</button><button class="pill" id="pui-redo">Redo</button></div>
    <aside class="panel" id="pui-panel"><p class="empty">Setting out the site…</p></aside>`;
  document.body.appendChild(root);
  const rail = root.querySelector('.rail');
  for (const t of TOOLS) {
    if (t === '-') { rail.appendChild(document.createElement('hr')); continue; }
    const b = document.createElement('button'); b.className = 'tool'; b.dataset.tool = t.id; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[t.icon || t.id]}</svg>${t.label}`; b.onclick = () => pick(t.id); rail.appendChild(b);
  }
  $('pui-undo').onclick = () => $('btn-undo')?.click();
  $('pui-redo').onclick = () => $('btn-redo')?.click();
  return { rail, panel: $('pui-panel'), hint: $('pui-hint') };
}

function pick(id) {
  S.tool = id; const t = TOOLS.find(x => x.id === id);
  ui.rail.querySelectorAll('.tool').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === id)));
  if (t.tab) v9tab(t.tab);
  v9tool(t.v9);
  ui.hint.textContent = t.hint;
  if (id === 'tree') { const c = cards().find(c => c.title === TREES[0]); if (c && !cards().some(k => k.active && TREES.includes(k.title))) c.el.click(); }
  renderPanel();
}

function chipList(list, onPick, col = true) {
  const wrap = document.createElement('div'); wrap.className = 'chips' + (col ? ' col' : '');
  for (const it of list) { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('aria-pressed', String(!!it.active)); b.innerHTML = `${it.swatch ? `<i style="background:${it.swatch}"></i>` : ''}<span>${it.title}${it.sub ? `<small>${it.sub}</small>` : ''}</span>`; b.onclick = () => { onPick(it); renderPanel(); }; wrap.appendChild(b); }
  return wrap;
}

function renderPanel() {
  const p = ui.panel; p.innerHTML = '';
  const h = t => { const e = document.createElement('h2'); e.textContent = t; p.appendChild(e); };
  const t = S.tool;
  if (['mix', 'tree', 'plant', 'surface', 'feature'].includes(t)) {
    let list = cards();
    if (t === 'tree') list = list.filter(c => TREES.includes(c.title));
    if (t === 'plant') list = list.filter(c => !TREES.includes(c.title));
    h({ mix: 'Planting mix', tree: 'Tree', plant: 'Plant', surface: 'Surface', feature: 'Feature' }[t]);
    p.appendChild(chipList(list.map(c => ({ ...c, sub: c.sub.replace(/\s+/g, ' ').slice(0, 70) })), it => it.el.click(), t !== 'tree'));
    if (t === 'feature') {
      const pond = $('chk-pond');
      if (pond) { h('Pond'); p.appendChild(chipList([{ title: pond.checked ? 'Pond is on' : 'Add a pond with goldfish and lilies', active: pond.checked }], () => pond.click())); }
    }
  }
  if (t === 'pool') {
    for (const [id, title] of [['pool-preset', 'Pool shell'], ['pool-finish', 'Finish'], ['pool-fence', 'Fence']]) {
      const sel = $(id); if (!sel) continue; h(title);
      p.appendChild(chipList([...sel.options].map(o => ({ title: o.textContent, value: o.value, active: sel.value === o.value })), it => setSelect(id, it.value)));
    }
  }
  if (t === 'design' || t === 'clad') {
    const [id, title] = t === 'design' ? ['arch-preset', 'House design'] : ['cladding-select', 'Cladding'];
    const sel = $(id); h(title);
    p.appendChild(chipList([...sel.options].filter(o => o.value !== 'none').map(o => ({ title: o.textContent, sub: t === 'clad' ? (CLAD_RATES[o.value] ? nzd(CLAD_RATES[o.value].rate) + '/m² installed' : 'no rate yet') : '', value: o.value, active: sel.value === o.value })), it => { setSelect(id, it.value); setTimeout(() => cost(true), 300); }));
  }
  if (t === 'plan') {
    h('Bring in a plan'); const b = document.createElement('button'); b.className = 'chip'; b.textContent = 'Choose a plan image or DXF'; b.onclick = () => $('btn-import-plan')?.click(); p.appendChild(b);
  }
  if (t === 'fit') {
    h('Fitting');
    p.appendChild(chipList(cards().map(c => ({ ...c, sub: c.sub.slice(0, 70) })), it => it.el.click()));
  }
  if (t === 'house') {
    for (const [id, title] of [['arch-preset', 'House design'], ['cladding-select', 'Cladding']]) {
      const sel = $(id); if (!sel) continue; h(title);
      p.appendChild(chipList([...sel.options].map(o => ({ title: o.textContent, value: o.value, active: sel.value === o.value })), it => setSelect(id, it.value)));
    }
    const e = document.createElement('p'); e.className = 'empty'; e.textContent = 'For rooms, roofs, glazing and envelope pricing, open the architecture studio.'; p.appendChild(e);
  }
  if (STUDIO === 'architecture') { h('Quantities and cost'); const c = document.createElement('div'); c.id = 'pui-cost'; p.appendChild(c); cost(true); return; }
  if (['mix', 'tree', 'plant', 'surface', 'erase'].includes(t)) {
    const br = $('brush-size');
    if (br) { const l = document.createElement('label'); l.className = 'sl'; l.innerHTML = `Brush size <span>${(+br.value).toFixed(1)} m</span><input type="range" min="${br.min}" max="${br.max}" step="${br.step}" value="${br.value}">`; l.querySelector('input').oninput = e => { setRange('brush-size', e.target.value); l.querySelector('span').textContent = (+e.target.value).toFixed(1) + ' m'; }; p.appendChild(l); }
  }
  h('Time of year');
  const ss = $('season-slider'), ms = $('maturity-slider');
  const mi = () => Math.min(11, Math.floor(+ss.value));
  const lm = document.createElement('label'); lm.className = 'sl'; lm.innerHTML = `Month <span>${MONTHS[mi()]}</span><input type="range" min="0" max="11" step="1" value="${mi()}">`;
  lm.querySelector('input').oninput = e => { setRange('season-slider', +e.target.value + 0.5); lm.querySelector('span').textContent = MONTHS[+e.target.value]; bloom(); };
  p.appendChild(lm);
  const bl = document.createElement('p'); bl.className = 'bloom'; bl.id = 'pui-bloom'; p.appendChild(bl);
  const ly = document.createElement('label'); ly.className = 'sl'; ly.innerHTML = `Years after planting <span>${ms.value}</span><input type="range" min="1" max="${Math.min(12, +ms.max)}" step="1" value="${ms.value}">`;
  ly.querySelector('input').oninput = e => { setRange('maturity-slider', e.target.value); ly.querySelector('span').textContent = e.target.value; };
  p.appendChild(ly);
  h('Plant list and cost'); const c = document.createElement('div'); c.id = 'pui-cost'; p.appendChild(c);
  bloom(); cost();
}

function bloom() {
  const el = $('pui-bloom'); if (!el) return;
  const m = Math.min(11, Math.floor(+$('season-slider').value)) + 0.5;
  const ids = new Set(window.__nzStudio.engine.plants.map(p => p.speciesId || p.id));
  const q = window.__nzStudio.getQuote();
  const now = q.plantItems.map(i => i.plant).filter(s => s.bloomStart < 12.5 && (s.bloomStart > s.bloomEnd ? (m >= s.bloomStart || m <= s.bloomEnd) : (m >= s.bloomStart && m <= s.bloomEnd)));
  el.textContent = now.length ? 'Flowering now: ' + now.map(s => s.maori).join(', ') : 'Nothing planted here flowers this month.';
}

let lastSig = '';
function archCost(el) {
  const s = window.__nzStudio, m = s.archEngine.getMetrics(), q = s.getQuote();
  const clad = $('cladding-select').value, cr = CLAD_RATES[clad];
  const wall = 4 * Math.sqrt(m.footprintM2) * WALL_H;
  const rows = [
    ['Floor area', m.preset.name, m.footprintM2.toFixed(0) + ' m²', undefined],
    ['Walls, ' + $('cladding-select').selectedOptions[0].textContent, 'Wall area estimated from the footprint at ' + WALL_H + ' m high' + (cr ? ' · ' + cr.name + ' ' + nzd(cr.rate) + '/m²' : ''), wall.toFixed(0) + ' m²', cr ? wall * cr.rate : null],
    ['Roof', 'Standing seam Colorsteel, assumed · ' + nzd(ROOF_RATE) + '/m²', m.roofAreaM2.toFixed(0) + ' m²', m.roofAreaM2 * ROOF_RATE],
    ['Glazing and joinery', 'Part of the house design; no glazing rate in the price book yet', '', null],
    ['Terrace deck', 'Weathered kwila · ' + nzd(KWILA) + '/m² (nzPlants.js)', DECK_M2.toFixed(0) + ' m²', DECK_M2 * KWILA],
  ];
  let total = 0, html = '<table>';
  for (const [a, sub, n, c] of rows) { if (c) total += c; html += `<tr><td>${a}<small>${sub}</small></td><td class="n">${n}</td><td class="c">${c === undefined ? '' : c == null ? 'no rate yet' : nzd(c)}</td></tr>`; }
  for (const i of q.featureItems) { total += i.subtotal; html += `<tr><td>${i.prop.name}<small>gardenProps.js</small></td><td class="n">${i.count}</td><td class="c">${nzd(i.subtotal)}</td></tr>`; }
  html += `<tr class="total"><td>Indicative envelope total</td><td></td><td class="c">${nzd(total)}</td></tr></table><p class="mono">Indicative, excluding GST, structure, services and fees. Cladding and roof rates from the cladding and stone studio. Not a quote and not a design sign-off.</p>`;
  el.innerHTML = html;
}
function cost(force) {
  const el = $('pui-cost'); if (!el) return;
  if (STUDIO === 'architecture') return archCost(el);
  const q = window.__nzStudio.getQuote();
  const sig = [q.totalPlants, Math.round(q.subtotalExclGst)].join('|');
  if (sig === lastSig && !force && el.childElementCount) return; lastSig = sig;
  const row = (a, sub, n, c) => `<tr><td>${a}<small>${sub}</small></td><td class="n">${n}</td><td class="c">${c == null ? 'no rate yet' : nzd(c)}</td></tr>`;
  let html = '<table>';
  for (const i of q.plantItems.slice().sort((a, b) => b.subtotal - a.subtotal)) html += row(i.plant.maori, `${i.plant.botanical} · ${i.plant.grade} · ${nzd(i.plant.priceNZD)} each`, i.count, i.subtotal);
  for (const i of [...q.bulkItems, ...q.pavingItems]) html += row(i.surface.name, i.surface.spec, i.areaM2.toFixed(0) + ' m²', i.cost);
  for (const i of q.edgingItems || []) html += row(i.edging?.name || 'Edging', 'Edging', (i.lengthM ?? i.length ?? 0).toFixed?.(0) + ' m', i.cost ?? i.subtotal);
  for (const i of q.featureItems) html += row(i.prop.name, i.prop.subtitle || '', i.count, i.subtotal);
  for (const i of q.extraItems || []) html += row(i.label || i.name, i.note || '', i.qty, i.qty * i.unitPrice);
  if (q.poolSubtotal) html += row('Pool, fence and consent', 'From the pool engine (poolEngine.js)', '', q.poolSubtotal);
  html += `<tr class="total"><td>Indicative total</td><td></td><td class="c">${nzd(q.subtotalExclGst)}</td></tr></table>
    <p class="mono">Indicative, excluding GST${q.includeLabour ? '' : ' and labour'}. Plant grades and rates from the assembl NZ price book (nzPlants.js, poolEngine.js, gardenProps.js). Edit to your supplier price book before quoting. ${q.totalPlants} plants, ${q.speciesCount} species.</p>`;
  el.innerHTML = html;
}

// Scene fixes on top of v9.2 (runtime only, the v9.2 page itself is untouched):
// real 3D plants instead of flat photo cards, no flat card hedge, fence plinths sit in the ground,
// and an opening camera that keeps the house and pool in view.
function tidyScene(s) {
  $('btn-plants-3d')?.click();
  const b = s.heroEnv?.boundary;
  if (b && !b.cardHedge && b.bushMesh) b.bushMesh.visible = false; // older v9.2 builds only
  if (b?.fenceSegments) for (const seg of b.fenceSegments) seg.mesh.position.y -= 0.22;
  if (STUDIO === 'combined') { try { s.setCamera(15, 13, 21, 1, 0.5, -3); } catch {} }
  else if (STUDIO === 'architecture') { try { s.setCamera(4, 9, 12, -2, 1.5, -8); } catch {} }
  else { try { s.setCamera(13, 15, 22, 0, 0, -1); } catch {} }
}

async function boot() {
  ui = shell();
  while (!window.__nzStudio) await new Promise(r => setTimeout(r, 200));
  const s = window.__nzStudio;
  try { s.setStage?.('garden'); } catch {}
  if (STUDIO === 'landscape') {
    setSelect('pool-preset', 'none');
    try { s.archEngine.setVisible(false); } catch {}
    // the terrace pavers in front of the house become lawn when there is no house
    try { s.engine.paintSurfacePolygon([{ x: -11.9, z: -10.4 }, { x: -1.1, z: -10.4 }, { x: -1.1, z: -5 }, { x: -11.9, z: -5 }], 0, 0.3); s.updateStatsUI?.(); } catch {}
  }
  if (STUDIO === 'architecture') setSelect('pool-preset', 'none');
  tidyScene(s);
  pick(STUDIO === 'architecture' ? 'design' : 'mix');
  setInterval(() => { cost(); }, 1500);
  ui.panel.addEventListener('pointerdown', () => setTimeout(() => cost(true), 400));
  document.documentElement.classList.add('pui-ready');
}
boot();

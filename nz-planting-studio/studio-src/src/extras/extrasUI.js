import { Vector3 } from 'three';
import { PLANT_MAP } from '../data/nzPlants.js';
import { hooks } from './hooks.js';
import { PondEngine } from './pondEngine.js';
import { HiveEngine } from './hiveEngine.js';
import { MossEngine } from './mossEngine.js';
import { attachPoolCaustics } from './caustics.js';
import { EXTRA_RATES, PRICE_NOTE, PriceBook, downloadBlob } from './priceBook.js';
import { buildProposalHTML, printProposal, PROPOSAL_CSS } from './proposal.js';
import { exportSceneUSDZ } from './arExport.js';
import { WalkthroughRecorder } from './recorder.js';
import { applySiteBridge, readSiteBridge } from './siteBridge.js';

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = v => '$' + Number(v || 0).toLocaleString('en-NZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const siteName = te => (te.siteLabel || 'Aotearoa site').split('(')[0].trim();

// Base64 helpers for the project file (splat maps are gzip-compressed when the browser can).
async function packBytes(u8) {
  let bytes = u8, enc = 'raw';
  if (typeof CompressionStream !== 'undefined') {
    const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'));
    bytes = new Uint8Array(await new Response(s).arrayBuffer());
    enc = 'gzip';
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return { enc, b64: btoa(bin) };
}
async function unpackBytes(p) {
  const bin = atob(p.b64);
  let u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  if (p.enc === 'gzip') {
    const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
    u8 = new Uint8Array(await new Response(s).arrayBuffer());
  }
  return u8;
}

export function initStudioExtras(ctx) {
  const { scene, camera, controls, renderer, terrainEngine, engine, poolEngine, archEngine, propsEngine, state } = ctx;
  const prices = new PriceBook();
  const pond = new PondEngine(scene, terrainEngine);
  const hive = new HiveEngine(scene, terrainEngine);
  const moss = new MossEngine(scene, terrainEngine);
  const caustics = attachPoolCaustics(poolEngine);
  const recorder = new WalkthroughRecorder({
    renderer, camera, controls,
    getMeta: () => ({ site: siteName(terrainEngine), total: money(ctx.getQuote().grandTotalInclGst) })
  });
  const api = { prices, pond, hive, moss, caustics, recorder, lastCsv: '', lastUsdz: null, lastProject: null };
  const status = msg => { const el = $('share-status'); if (el) el.textContent = msg; };

  // ---- quote, brush, frame hooks ----
  hooks.quoteSources.push(() => [...pond.getQuoteItems(EXTRA_RATES), ...hive.getQuoteItems(EXTRA_RATES), ...moss.getQuoteItems(EXTRA_RATES)]);
  hooks.update.push(dt => { pond.update(dt); hive.update(dt); recorder.update(dt); });
  hooks.afterRender.push(() => recorder.drawFrame());
  hooks.brush.push((tool, pt, radius, density) => { if (tool === 'paint-moss') moss.paint(pt.x, pt.z, radius * 0.8, density); });
  hooks.erase.push((pt, radius) => moss.erase(pt.x, pt.z, radius));
  hooks.sun.push(hour => {
    pond.setDusk(hour);
    caustics.setSunHour(hour);
    const dusk = hour >= 19.2;
    $('btn-dusk')?.classList.toggle('active', dusk);
    $('btn-dusk')?.setAttribute('aria-pressed', String(dusk));
  });
  hooks.afterStats.push(q => { renderBOM(q); renderChip(); });
  caustics.setSunHour(ctx.getSunHour());

  // ---- pond, hive, moss controls ----
  const renderChip = () => {
    const on = [pond.config.enabled && 'Pond', hive.config.enabled && 'Hive', moss.mounds.length && `Moss ${moss.areaM2()} m²`].filter(Boolean);
    const chip = $('extras-chip');
    if (chip) chip.textContent = on.length ? on.join(' · ') : 'Off';
  };
  // First time on: put the pond somewhere clear of features and planting beds.
  const inside = (x, z, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c; } return c; };
  let pondPlaced = false;
  function placePondClear() {
    if (pondPlaced) return;
    pondPlaced = true;
    const { rx, rz } = pond.config;
    const candidates = [[-6.4, 3.2], [-8.6, 6.4], [-3.4, 8.6], [-9.4, 0.4], [2.2, 8.8], [8.8, 6.6], [-9.6, -3.2], [6.6, 2.6]];
    const clear = ([x, z]) => {
      for (const p of propsEngine.props || []) if (Math.hypot(p.x - x, p.z - z) < Math.max(rx, rz) + 1.1) return false;
      for (const bed of engine.beds || []) {
        if (inside(x, z, bed.points)) return false;
        for (const q of bed.points) if (Math.hypot(q.x - x, q.z - z) < Math.max(rx, rz) + 0.5) return false;
      }
      return true;
    };
    const pick = candidates.find(clear) || candidates[0];
    pond.config.x = pick[0];
    pond.config.z = pick[1];
  }
  $('chk-pond')?.addEventListener('change', e => { if (e.target.checked) placePondClear(); pond.setEnabled(e.target.checked); ctx.updateStatsUI(); });
  $('chk-hive')?.addEventListener('change', e => { hive.setEnabled(e.target.checked); ctx.updateStatsUI(); });
  $('btn-moss-tool')?.addEventListener('click', () => ctx.setTool('paint-moss'));
  const lookAt = (target, offset) => ctx.transitionCamera(new Vector3().copy(target).add(offset), target);
  const groundAt = (x, z) => terrainEngine.getHeight(x, z);
  $('btn-view-pond')?.addEventListener('click', () => {
    if (!pond.config.enabled) { placePondClear(); pond.setEnabled(true); $('chk-pond').checked = true; ctx.updateStatsUI(); }
    const { x, z } = pond.config;
    lookAt(new Vector3(x, groundAt(x, z) + 0.3, z), new Vector3(1.9, 1.9, 2.3));
  });
  $('btn-view-hive')?.addEventListener('click', () => {
    if (!hive.config.enabled) { hive.setEnabled(true); $('chk-hive').checked = true; ctx.updateStatsUI(); }
    const { x, z } = hive.config;
    lookAt(new Vector3(x, groundAt(x, z) + 0.8, z), new Vector3(2.2, 1.2, 2.0));
  });
  $('btn-view-birds')?.addEventListener('click', () => lookAt(new Vector3(0, 3.2, -2), new Vector3(6.5, 3.6, 7.5)));

  // ---- dusk ----
  let dayHour = null;
  $('btn-dusk')?.addEventListener('click', () => {
    if (ctx.getSunHour() >= 19.2) { ctx.setSunHour(dayHour ?? 15.75); dayHour = null; }
    else { dayHour = ctx.getSunHour(); ctx.setSunHour(20.15); }
  });

  // ---- editable bill of materials ----
  function renderBOM(q) {
    const wrap = $('bom-table');
    const list = $('bom-list');
    if (list) list.innerHTML = '';
    if (!wrap) return;
    const lines = prices.lines(q);
    if (!lines.length) { wrap.innerHTML = '<div class="meta-note">Paint plants or surfaces, or add a pool, to build the bill of materials.</div>'; return; }
    let html = '<table class="bom-table"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit $</th><th class="num">Total</th></tr></thead><tbody>';
    let section = '';
    for (const l of lines) {
      if (l.section !== section) { section = l.section; html += `<tr class="bom-sec"><td colspan="4">${esc(section)}</td></tr>`; }
      const editable = !l.key.startsWith('labour') || true;
      html += `<tr><td><div class="bom-item-name">${esc(l.item)}</div>
        <input class="bom-supplier" data-key="${esc(l.key)}" value="${esc(l.supplier)}" placeholder="Supplier" aria-label="Supplier for ${esc(l.item)}" /></td>
        <td class="num">${esc(l.qty)} ${esc(l.unit)}</td>
        <td class="num">${editable ? `<input class="bom-price${prices.isEdited(l.key) ? ' edited' : ''}" type="number" min="0" step="0.01" data-key="${esc(l.key)}" value="${Number(l.unitPrice).toFixed(2)}" aria-label="Unit price for ${esc(l.item)}" />` : ''}</td>
        <td class="num">${money(l.total)}</td></tr>`;
    }
    html += `</tbody><tfoot><tr><td colspan="3">Subtotal excl. GST</td><td class="num">${money(q.subtotalExclGst)}</td></tr>
      <tr><td colspan="3">GST 15%</td><td class="num">${money(q.gstAmount)}</td></tr>
      <tr class="grand"><td colspan="3">Total incl. GST</td><td class="num">${money(q.grandTotalInclGst)}</td></tr></tfoot></table>`;
    wrap.innerHTML = html;
  }
  $('bom-table')?.addEventListener('change', e => {
    const key = e.target.dataset?.key;
    if (!key) return;
    if (e.target.classList.contains('bom-price')) prices.setPrice(key, e.target.value);
    if (e.target.classList.contains('bom-supplier')) prices.setSupplier(key, e.target.value);
    ctx.updateStatsUI();
  });
  $('btn-reset-prices')?.addEventListener('click', () => { prices.reset(); ctx.updateStatsUI(); status('Prices reset to the studio defaults.'); });

  // ---- CSV ----
  $('btn-export-csv')?.addEventListener('click', () => {
    const csv = prices.toCSV(ctx.getQuote(), { site: siteName(terrainEngine) });
    api.lastCsv = csv;
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `assembl-bill-of-materials-${new Date().toISOString().slice(0, 10)}.csv`);
    status(`CSV saved · ${csv.split('\r\n').length - 1} rows`);
  });

  // ---- proposal ----
  const propModal = $('proposal-modal');
  let proposalImage = '';
  if (!document.getElementById('proposal-css')) {
    const st = document.createElement('style');
    st.id = 'proposal-css';
    st.textContent = PROPOSAL_CSS;
    document.head.appendChild(st);
  }
  const fields = () => ({ studio: $('prop-studio')?.value.trim() || 'Your studio', client: $('prop-client')?.value.trim() || '', site: $('prop-site')?.value.trim() || siteName(terrainEngine) });
  function proposalData() {
    const q = ctx.getQuote();
    const { comp, f9, poolQ, arch } = ctx.evaluateCompliance();
    const checks = [
      { k: 'Impervious area (AUP)', v: `${comp.imperviousPct.toFixed(1)}% of ${Math.round(comp.parcelAreaM2)} m² — ${comp.compliant ? 'within the 60% figure — check this' : 'over the 60% figure — check this'}` },
      { k: 'Pool barrier (NZBC F9)', v: !f9 || !f9.active ? 'No pool in this design' : f9.clashes > 0 ? `Below the F9/AS1 figure — check this (${f9.clashes} object(s) in the 1.2 m zone)` : 'Meets the F9/AS1 figure — check this' },
      { k: 'Pool volume', v: poolQ.active ? `${poolQ.volumeL.toLocaleString('en-NZ')} L — ${poolQ.volumeL > 35000 ? 'over 35 kL' : '35 kL or less'}; consent path — check with council` : '—' },
      { k: 'House', v: `${$('arch-preset')?.selectedOptions?.[0]?.textContent || 'House'} · roof ${Math.round(arch.roofAreaM2)} m²` },
      { k: 'Wind zone (NZS 3604)', v: arch.nzs3604 || '—' },
      { k: 'Planting', v: `${q.totalPlants} plants · ${q.speciesCount} species · ${q.landscapedAreaM2.toFixed(0)} m² landscaped` }
    ];
    return { ...fields(), date: new Date().toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }), image: proposalImage,
      caption: `${$('season-label')?.textContent || ''} · ${$('maturity-label')?.textContent || ''}`, checks, lines: prices.lines(q), quote: q };
  }
  function renderProposal() { $('proposal-page').innerHTML = buildProposalHTML(proposalData()); }
  // The studio still is a 2× PNG; the proposal only needs a light JPEG.
  async function shrink(dataUrl, maxW = 1600) {
    if (!dataUrl) return '';
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const k = Math.min(1, maxW / img.naturalWidth);
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.84);
  }
  async function openProposal() {
    if ($('prop-site') && !$('prop-site').value) $('prop-site').value = siteName(terrainEngine);
    try { proposalImage = await shrink(ctx.renderStudioStill(true)); } catch (err) { console.warn('render failed', err); proposalImage = ''; }
    renderProposal();
    propModal.classList.remove('hidden');
    api.proposalOpen = true;
  }
  $('btn-proposal')?.addEventListener('click', openProposal);
  $('btn-proposal-refresh')?.addEventListener('click', () => { propModal.classList.add('hidden'); requestAnimationFrame(() => openProposal()); });
  $('btn-proposal-close')?.addEventListener('click', () => { propModal.classList.add('hidden'); api.proposalOpen = false; });
  for (const id of ['prop-studio', 'prop-client', 'prop-site']) $(id)?.addEventListener('input', renderProposal);
  $('btn-proposal-print')?.addEventListener('click', () => {
    if (!printProposal(buildProposalHTML(proposalData()), `assembl. proposal — ${fields().site}`)) status('Allow pop-ups to print the proposal.');
  });

  // ---- iPhone AR (.usdz) ----
  $('btn-export-usdz')?.addEventListener('click', async () => {
    status('Building AR model…');
    try {
      // paint studios split each species into near and far meshes: send both (all plants, whatever the view)
      engine.showAllPlants?.();
      const plantMeshes = [...(engine.speciesMeshes?.entries() || [])].flatMap(([id, rec]) => {
        for (const m of [rec.mesh, rec.far]) if (m) m.userData.arColor = PLANT_MAP[id]?.swatch || '#5d7a45';
        return rec.far ? [rec.mesh, rec.far] : [rec.mesh];
      });
      // Order sets priority under the vertex budget: ground, house, pool and features first, then planting.
      const res = await exportSceneUSDZ([ctx.terrainMesh, archEngine.group, poolEngine.group, propsEngine.group, pond.group, hive.group, ...plantMeshes, moss.mesh, window.__nzStudio?.heroEnv?.group]);
      engine.releasePlants?.();
      api.lastUsdz = { bytes: res.blob.size, meshes: res.meshes, vertices: res.vertices, skipped: res.skipped };
      downloadBlob(res.blob, 'assembl-landscape-pool.usdz');
      status(`AR model saved · ${(res.blob.size / 1048576).toFixed(1)} MB · open it on an iPhone or iPad`);
    } catch (err) {
      console.warn('USDZ export failed', err);
      engine.releasePlants?.();
      api.lastUsdz = { error: String(err) };
      status('AR export failed in this browser.');
    }
  });

  // ---- recorder ----
  const recModal = $('rec-modal');
  $('btn-rec')?.addEventListener('click', () => recModal.classList.remove('hidden'));
  $('btn-rec-close')?.addEventListener('click', () => { if (recorder.state !== 'recording') recModal.classList.add('hidden'); });
  recModal?.querySelectorAll('[data-aspect]').forEach(b => b.addEventListener('click', () => {
    recorder.aspect = b.dataset.aspect;
    recModal.querySelectorAll('[data-aspect]').forEach(x => x.classList.toggle('active', x === b));
  }));
  $('btn-rec-start')?.addEventListener('click', () => {
    $('rec-preview').classList.add('hidden');
    $('btn-rec-download').classList.add('hidden');
    recorder.start();
  });
  const tick = () => {
    if (recorder.state === 'recording') {
      $('rec-progress').style.width = `${Math.round(recorder.progress * 100)}%`;
      $('rec-status').textContent = `Recording · ${Math.ceil(10 - recorder.progress * 10)} s left · ${recorder.frames} frames`;
      requestAnimationFrame(tick);
    }
  };
  recorder.on(r => {
    $('btn-rec-start').disabled = r.state === 'recording' || r.state === 'encoding';
    if (r.state === 'recording') requestAnimationFrame(tick);
    if (r.state === 'encoding') $('rec-status').textContent = 'Finishing video…';
    if (r.state === 'done') {
      $('rec-progress').style.width = '100%';
      if (r.blob && r.blob.size) {
        const url = URL.createObjectURL(r.blob);
        const ext = r.blob.type.includes('mp4') ? 'mp4' : 'webm';
        $('rec-preview').src = url;
        $('rec-preview').classList.remove('hidden');
        const dl = $('btn-rec-download');
        dl.href = url;
        dl.download = `assembl-walkthrough.${ext}`;
        dl.classList.remove('hidden');
        $('rec-status').textContent = `Done · ${(r.blob.size / 1048576).toFixed(1)} MB ${ext.toUpperCase()} · ${r.frames} frames`;
      } else {
        $('rec-status').textContent = 'This browser cannot record video.';
      }
    }
  });

  // ---- save / load project ----
  $('btn-save-project')?.addEventListener('click', async () => {
    status('Saving project…');
    const snap = engine._captureSnapshot();
    const project = {
      format: 'assembl-landscape-pool-studio', version: 1, savedAt: new Date().toISOString(),
      site: { label: terrainEngine.siteLabel, preset: terrainEngine.currentPresetId, lat: terrainEngine.siteLat, lon: terrainEngine.siteLon },
      house: { preset: $('arch-preset')?.value, cladding: $('cladding-select')?.value },
      pool: { ...poolEngine.config },
      view: { sunHour: ctx.getSunHour(), month: ctx.sharedUniforms.uMonth.value, year: ctx.sharedUniforms.uYear.value, labour: !!state.includeLabour },
      planting: { plants: snap.plants, beds: snap.beds, props: snap.props, splatA: await packBytes(snap.splatA), splatB: await packBytes(snap.splatB), splatC: snap.splatC ? await packBytes(snap.splatC) : null },
      extras: { pond: pond.getState(), hive: hive.getState(), moss: moss.getState() },
      prices: prices.getState()
    };
    const json = JSON.stringify(project);
    api.lastProject = { bytes: json.length };
    downloadBlob(new Blob([json], { type: 'application/json' }), `assembl-studio-project-${new Date().toISOString().slice(0, 10)}.json`);
    status(`Project saved · ${(json.length / 1024).toFixed(0)} KB`);
  });
  $('btn-load-project')?.addEventListener('click', () => $('file-project')?.click());
  $('file-project')?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { await loadProject(JSON.parse(await file.text())); status(`Opened ${file.name}`); }
    catch (err) { console.warn(err); status(`Could not open ${file.name}: ${err.message}`); }
  });
  const setControl = (id, value, evt = 'change') => {
    const el = $(id);
    if (!el || value === undefined || value === null) return;
    if (el.type === 'checkbox') el.checked = !!value; else el.value = value;
    el.dispatchEvent(new Event(evt, { bubbles: true }));
  };
  async function loadProject(p) {
    if (!p || p.format !== 'assembl-landscape-pool-studio') throw new Error('not a studio project file');
    if (p.site?.preset && p.site.preset !== 'custom-dem') setControl('terrain-preset', p.site.preset);
    setControl('arch-preset', p.house?.preset);
    setControl('cladding-select', p.house?.cladding);
    if (p.pool) {
      setControl('pool-preset', p.pool.presetId);
      setControl('pool-finish', p.pool.finishId);
      setControl('pool-fence', p.pool.fenceType);
      setControl('chk-heat-pump', p.pool.heatPump);
      poolEngine.updateConfig({ ...p.pool });
    }
    if (p.prices) prices.setState(p.prices);
    const pl = p.planting;
    if (pl) {
      engine.pushUndoState();
      engine._restoreSnapshot({ plants: pl.plants, beds: pl.beds, props: pl.props, splatA: await unpackBytes(pl.splatA), splatB: await unpackBytes(pl.splatB), splatC: pl.splatC ? await unpackBytes(pl.splatC) : null });
    }
    if (p.extras?.pond) pondPlaced = true;
    pond.setState(p.extras?.pond); $('chk-pond').checked = !!p.extras?.pond?.enabled;
    hive.setState(p.extras?.hive); $('chk-hive').checked = !!p.extras?.hive?.enabled;
    moss.setState(p.extras?.moss);
    if (p.view) {
      if (Number.isFinite(p.view.sunHour)) ctx.setSunHour(p.view.sunHour);
      if (Number.isFinite(p.view.year)) setControl('maturity-slider', p.view.year, 'input');
      if (Number.isFinite(p.view.month)) setControl('season-slider', p.view.month, 'input');
      setControl('chk-include-labour', p.view.labour);
    }
    ctx.updateStatsUI();
  }
  api.loadProject = loadProject;

  // Esc closes the open modal.
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!propModal.classList.contains('hidden')) propModal.classList.add('hidden');
    if (!recModal.classList.contains('hidden') && recorder.state !== 'recording') recModal.classList.add('hidden');
  });

  // ---- Plan Studio bridge (assembl-site-v1) ----
  const bridge = readSiteBridge();
  if (bridge) {
    const siteStatus = $('site-status');
    if (bridge.error) {
      if (siteStatus) siteStatus.textContent = bridge.error;
      api.siteBridge = { error: bridge.error };
    } else {
      try {
        const res = applySiteBridge(bridge.payload, { terrainEngine, setHouseNone: () => setControl('arch-preset', 'none') });
        api.siteBridge = { ...res, via: bridge.via };
        if (siteStatus) siteStatus.textContent = res.summary;
        if (bridge.payload.meta?.client && $('prop-client')) $('prop-client').value = bridge.payload.meta.client;
        ctx.setStage?.('site', window.innerWidth >= 720);
        ctx.updateStatsUI();
      } catch (err) {
        api.siteBridge = { error: err.message };
        if (siteStatus) siteStatus.textContent = `Plan Studio site not loaded: ${err.message}`;
      }
    }
    // keep the address bar clean; the payload is not needed again
    if (/site-bridge=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  }

  api.priceNote = PRICE_NOTE;
  return api;
}

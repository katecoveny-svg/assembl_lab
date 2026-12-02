import { NZ_EDGINGS, NZ_SURFACES, PLANT_MAP } from '../data/nzPlants.js';
import { NZ_GARDEN_PROPS } from '../engine/gardenProps.js';
import { FENCE_TYPES, NZ_POOL_PRESETS, POOL_FINISHES, POOL_RATES } from '../engine/poolEngine.js';
import { NZ_GST_RATE, QUOTE_RATES } from '../engine/quoteEngine.js';

// The studio's prices are indicative defaults, not a cited supplier price list.
// Everything here is editable and saved in this browser only.
export const PRICE_NOTE = 'Indicative — edit to your supplier price book';
const STORE = 'assembl-studio-pricebook-v1';

// Unit rates for the studio extras (excl. GST).
export const EXTRA_RATES = {
  pond_liner: 38, pond_wall: 420, pond_pump: 890, pond_plants: 34, pond_fish: 9,
  hive: 760, hive_setup: 180, moss: 95
};

const surface = id => NZ_SURFACES.find(s => s.id === id);
const edging = id => NZ_EDGINGS.find(e => e.id === id);
const prop = id => NZ_GARDEN_PROPS.find(p => p.id === id);
const preset = id => NZ_POOL_PRESETS.find(p => p.id === id);

// key -> [getter, setter]
function accessor(key) {
  const [kind, id, sub] = key.split(':');
  const num = v => Math.max(0, Number(v) || 0);
  switch (kind) {
    case 'plant': return PLANT_MAP[id] && [() => PLANT_MAP[id].priceNZD, v => { PLANT_MAP[id].priceNZD = num(v); }];
    case 'bulk': return surface(id) && [() => surface(id).pricePerM3, v => { surface(id).pricePerM3 = num(v); }];
    case 'paving': return surface(id) && [() => surface(id).pricePerM2, v => { surface(id).pricePerM2 = num(v); }];
    case 'edging': return edging(id) && [() => edging(id).pricePerM, v => { edging(id).pricePerM = num(v); }];
    case 'prop': return prop(id) && [() => prop(id).priceNZD, v => { prop(id).priceNZD = num(v); }];
    case 'poolshell': return preset(id) && [() => preset(id).baseCostNZD, v => { preset(id).baseCostNZD = num(v); }];
    case 'poolfinish': return POOL_FINISHES[id] && [() => POOL_FINISHES[id].upgradeCost, v => { POOL_FINISHES[id].upgradeCost = num(v); }];
    case 'fence': return FENCE_TYPES[id] && (sub === 'gate'
      ? [() => FENCE_TYPES[id].gateCost, v => { FENCE_TYPES[id].gateCost = num(v); }]
      : [() => FENCE_TYPES[id].ratePerM, v => { FENCE_TYPES[id].ratePerM = num(v); }]);
    case 'poolrate': return id in POOL_RATES && [() => POOL_RATES[id], v => { POOL_RATES[id] = num(v); }];
    case 'labour': return [() => QUOTE_RATES.labourPerHr, v => { QUOTE_RATES.labourPerHr = num(v); }];
    case 'extra': return id in EXTRA_RATES && [() => EXTRA_RATES[id], v => { EXTRA_RATES[id] = num(v); }];
    default: return null;
  }
}

export class PriceBook {
  constructor() {
    this.prices = {};
    this.suppliers = {};
    this.defaults = {};
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
      this.prices = saved.prices || {};
      this.suppliers = saved.suppliers || {};
    } catch { /* private mode */ }
    for (const [k, v] of Object.entries(this.prices)) this._apply(k, v);
  }

  _apply(key, value) {
    const acc = accessor(key);
    if (!acc) return false;
    if (!(key in this.defaults)) this.defaults[key] = acc[0]();
    acc[1](value);
    return true;
  }

  setPrice(key, value) {
    if (!this._apply(key, value)) return;
    this.prices[key] = Number(value) || 0;
    this._save();
  }

  setSupplier(key, text) {
    this.suppliers[key] = String(text || '').slice(0, 80);
    this._save();
  }

  reset() {
    for (const [k, v] of Object.entries(this.defaults)) accessor(k)?.[1](v);
    this.prices = {};
    this.suppliers = {};
    this._save();
  }

  isEdited(key) { return key in this.prices; }
  _save() { try { localStorage.setItem(STORE, JSON.stringify({ prices: this.prices, suppliers: this.suppliers })); } catch { /* ignore */ } }
  getState() { return { prices: { ...this.prices }, suppliers: { ...this.suppliers } }; }
  setState(s) {
    this.reset();
    for (const [k, v] of Object.entries(s?.prices || {})) this.setPrice(k, v);
    for (const [k, v] of Object.entries(s?.suppliers || {})) this.setSupplier(k, v);
  }

  // Flatten a computed quote into bill-of-materials lines (excl. GST).
  lines(q) {
    const L = [];
    const sup = (key, fallback = '') => this.suppliers[key] ?? fallback;
    const push = (section, key, item, supplier, qty, unit, unitPrice, total) =>
      L.push({ section, key, item, supplier: sup(key, supplier), qty, unit, unitPrice, total: total ?? qty * unitPrice });
    for (const r of q.plantItems || []) push('Plants', `plant:${r.plant.id}`, `${r.plant.maori || r.plant.common} (${r.plant.botanical || r.plant.common})${r.plant.grade ? ` · ${r.plant.grade}` : ''}`, '', r.count, 'ea', r.plant.priceNZD, r.subtotal);
    for (const r of q.bulkItems || []) push('Bulk surfaces', `bulk:${r.surface.id}`, `${r.surface.name} (${Math.round(r.surface.depth * 1000)} mm)`, r.surface.brand || '', round2(r.volumeM3), 'm³', r.surface.pricePerM3, r.cost);
    for (const r of q.pavingItems || []) push('Paving & decking', `paving:${r.surface.id}`, r.surface.name, r.surface.brand || '', round2(r.areaM2), 'm²', r.surface.pricePerM2, r.cost);
    for (const r of q.edgingItems || []) push('Bed edging', `edging:${r.edging.id}`, r.edging.name, '', round2(r.lm), 'lm', r.edging.pricePerM, r.cost);
    for (const r of q.featureItems || []) push('Garden features', `prop:${r.prop.id}`, r.prop.name, r.prop.supplier || '', r.count, 'ea', r.prop.priceNZD, r.subtotal);
    const pq = q.poolQuantities;
    if (pq && pq.active) {
      const pid = NZ_POOL_PRESETS.find(p => p.name === pq.presetName)?.id;
      const fid = Object.keys(POOL_FINISHES).find(k => POOL_FINISHES[k].name === pq.finishName);
      const fen = Object.keys(FENCE_TYPES).find(k => FENCE_TYPES[k].name === pq.fenceName);
      if (pid) push('Pool', `poolshell:${pid}`, `Pool shell — ${pq.presetName}`, '', 1, 'ea', pq.shellCost);
      if (fid && pq.finishCost > 0) push('Pool', `poolfinish:${fid}`, `Interior finish upgrade — ${pq.finishName}`, '', 1, 'ea', pq.finishCost);
      if (fen) {
        push('Pool', `fence:${fen}`, `Pool barrier — ${pq.fenceName}`, '', round2(pq.fenceLm), 'lm', FENCE_TYPES[fen].ratePerM, pq.fenceCost - FENCE_TYPES[fen].gateCost);
        push('Pool', `fence:${fen}:gate`, 'Self-closing barrier gate', '', 1, 'ea', FENCE_TYPES[fen].gateCost);
      }
      if (pq.heatPumpCost > 0) push('Pool', 'poolrate:heatPump', 'Pool heat pump', '', 1, 'ea', pq.heatPumpCost);
      push('Pool', pq.volumeL > 35000 ? 'poolrate:consentOver35kL' : 'poolrate:consentUpTo35kL', 'Building consent allowance (check with council)', '', 1, 'ea', pq.consentCost);
    }
    for (const r of q.extraItems || []) push('Pond, hive & outdoor', r.key, r.name, r.supplier || '', r.qty, r.unit, r.unitPrice);
    if (q.includeLabour) push('Labour', 'labour:install', 'Install labour', '', q.labourHours, 'hr', q.labourRate, q.labourSubtotal);
    return L;
  }

  toCSV(q, meta = {}) {
    const esc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const rows = [
      ['assembl. Landscape & Pool Studio — bill of materials'],
      ['Site', meta.site || ''], ['Prepared', new Date().toISOString().slice(0, 10)],
      [PRICE_NOTE + '. Prices in NZD excluding GST. Not a supplier quote.'],
      [],
      ['Section', 'Item', 'Supplier', 'Qty', 'Unit', 'Unit price (NZD excl. GST)', 'Line total (NZD excl. GST)']
    ];
    for (const l of this.lines(q)) rows.push([l.section, l.item, l.supplier, l.qty, l.unit, l.unitPrice.toFixed(2), l.total.toFixed(2)]);
    rows.push([], ['', '', '', '', '', 'Subtotal (excl. GST)', q.subtotalExclGst.toFixed(2)],
      ['', '', '', '', '', `GST (${Math.round(NZ_GST_RATE * 100)}%)`, q.gstAmount.toFixed(2)],
      ['', '', '', '', '', 'Total (incl. GST)', q.grandTotalInclGst.toFixed(2)]);
    return rows.map(r => r.map(esc).join(',')).join('\r\n') + '\r\n';
  }
}

function round2(v) { return Math.round(v * 100) / 100; }

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

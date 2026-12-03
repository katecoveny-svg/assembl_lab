// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { NZ_EDGINGS, NZ_MONTHS, NZ_SURFACES, PLANT_MAP } from '../data/nzPlants.js';
import { NZ_GARDEN_PROPS } from './gardenProps.js';
import { extraQuoteItems } from '../extras/hooks.js';

// Indicative rates, editable in the studio price book (no supplier price list is cited here).
const QUOTE_RATES = { labourPerHr: 85 };
const NZ_GST_RATE = 0.15;
function computeNectarCalendar(plants = []) {
  const uniqueSpecies = new Set();
  for (const p of plants) {
    if (PLANT_MAP[p.speciesId]) {
      uniqueSpecies.add(p.speciesId);
    }
  }
  const months = NZ_MONTHS.map((label2, idx) => ({
    monthIndex: idx,
    label: label2,
    score: 0,
    nectarCount: 0,
    species: []
  }));
  for (const spId of uniqueSpecies) {
    const spec = PLANT_MAP[spId];
    if (!spec || spec.bloomStart >= 12.5) {
      continue;
    }
    const isKeyNectar = !!spec.nectar;
    const weight = isKeyNectar ? 2 : 1;
    for (let m = 0; m < 12; m++) {
      const mid = m + 0.5;
      if (spec.bloomStart > spec.bloomEnd ? mid >= spec.bloomStart || mid <= spec.bloomEnd : mid >= spec.bloomStart && mid <= spec.bloomEnd) {
        months[m].score += weight;
        if (isKeyNectar) {
          months[m].nectarCount += 1;
        }
        months[m].species.push(spec.maori);
      }
    }
  }
  let maxScore = 1;
  let coveredMonths = 0;
  for (const m of months) {
    if (m.score > maxScore) {
      maxScore = m.score;
    }
    if (m.score > 0) {
      coveredMonths++;
    }
  }
  return {
    months: months,
    maxScore: maxScore,
    coveredMonths: coveredMonths,
    summary: coveredMonths >= 10 ? `Feeds Tūī, Kererū & Bellbirds ${coveredMonths}/12 mos — Year-round habitat` : coveredMonths >= 6 ? `Feeds Tūī & pollinators ${coveredMonths}/12 mos — Add Kōwhai for winter nectar` : `Feeds native birds ${coveredMonths}/12 mos — Plant Pōhutukawa, Kōwhai & Harakeke`
  };
}
function computeClientQuote(engine, propsEngine, options = {}) {
  const includeLabour = !!options && !!options.includeLabour;
  const poolQuantities = options && options.poolQuantities || null;
  const poolSubtotal = poolQuantities && poolQuantities.active ? poolQuantities.totalExGst : 0;
  const S = engine.splatRes;
  const totalPixels = S * S;
  const m2PerPixel = engine.terrainSize * engine.terrainSize / totalPixels;
  const dA = engine.splatDataA;
  const dB = engine.splatDataB;
  const dC = engine.splatDataC;
  const channelPxSum = new Float64Array(11);
  for (let p = 0; p < totalPixels; p++) {
    const idx = p * 4;
    const w02 = dA[idx];
    const w12 = dA[idx + 1];
    const w22 = dA[idx + 2];
    const w32 = dA[idx + 3];
    const w4 = dB[idx];
    const w5 = dB[idx + 1];
    const w6 = dB[idx + 2];
    const w7 = dB[idx + 3];
    const w8 = dC[idx];
    const w9 = dC[idx + 1];
    const w10 = dC[idx + 2];
    const sum = w02 + w12 + w22 + w32 + w4 + w5 + w6 + w7 + w8 + w9 + w10;
    if (sum <= 0) {
      continue;
    }
    const inv = 1 / sum;
    channelPxSum[0] += w02 * inv;
    channelPxSum[1] += w12 * inv;
    channelPxSum[2] += w22 * inv;
    channelPxSum[3] += w32 * inv;
    channelPxSum[4] += w4 * inv;
    channelPxSum[5] += w5 * inv;
    channelPxSum[6] += w6 * inv;
    channelPxSum[7] += w7 * inv;
    channelPxSum[8] += w8 * inv;
    channelPxSum[9] += w9 * inv;
    channelPxSum[10] += w10 * inv;
  }
  const bulkItems = [];
  let bulkSubtotal = 0;
  let totalBulkM3 = 0;
  const pavingItems = [];
  let pavingSubtotal = 0;
  let totalPavingM2 = 0;
  let paintedLandscapedM2 = 0;
  for (const surf of NZ_SURFACES) {
    if (surf.channel === 0) {
      continue;
    }
    const areaM2 = channelPxSum[surf.channel] * m2PerPixel;
    if (!(areaM2 < 0.2)) {
      paintedLandscapedM2 += areaM2;
      if (surf.depth > 0) {
        const volumeM3 = areaM2 * surf.depth * 1.1;
        const cost = volumeM3 * surf.pricePerM3;
        bulkSubtotal += cost;
        totalBulkM3 += volumeM3;
        bulkItems.push({
          surface: surf,
          areaM2: areaM2,
          volumeM3: volumeM3,
          cost: cost
        });
      } else {
        const cost = areaM2 * surf.pricePerM2;
        pavingSubtotal += cost;
        totalPavingM2 += areaM2;
        pavingItems.push({
          surface: surf,
          areaM2: areaM2,
          cost: cost
        });
      }
    }
  }
  const edgingMap = new Map();
  let bedAreaM2 = 0;
  let edgingSubtotal = 0;
  let totalEdgingLm = 0;
  for (const b of engine.beds) {
    bedAreaM2 += b.area;
    const edgeSpec = NZ_EDGINGS.find(e => e.id === b.edgingId);
    if (edgeSpec && edgeSpec.pricePerM > 0) {
      const prev = edgingMap.get(edgeSpec.id) || {
        edging: edgeSpec,
        lm: 0,
        cost: 0
      };
      prev.lm += b.perimeter;
      prev.cost += b.perimeter * edgeSpec.pricePerM;
      edgingMap.set(edgeSpec.id, prev);
      edgingSubtotal += b.perimeter * edgeSpec.pricePerM;
      totalEdgingLm += b.perimeter;
    }
  }
  const edgingItems = [...edgingMap.values()];
  const bySpecies = new Map();
  let plantsSubtotal = 0;
  let treeCount = 0;
  for (const p of engine.plants) {
    const spec = PLANT_MAP[p.speciesId];
    if (spec) {
      bySpecies.set(p.speciesId, (bySpecies.get(p.speciesId) || 0) + 1);
      plantsSubtotal += spec.priceNZD;
      if (spec.category === "trees") {
        treeCount++;
      }
    }
  }
  const plantItems = [...bySpecies.entries()].map(([id, count]) => ({
    plant: PLANT_MAP[id],
    count: count,
    subtotal: count * PLANT_MAP[id].priceNZD
  })).sort((a, b) => b.subtotal - a.subtotal);
  const propMap = new Map();
  let featuresSubtotal = 0;
  let totalProps = 0;
  if (propsEngine && Array.isArray(propsEngine.props)) {
    for (const pr of propsEngine.props) {
      const def = NZ_GARDEN_PROPS.find(d => d.id === pr.typeId);
      if (!def) {
        continue;
      }
      const prev = propMap.get(def.id) || {
        prop: def,
        count: 0,
        subtotal: 0
      };
      prev.count++;
      prev.subtotal += def.priceNZD;
      propMap.set(def.id, prev);
      featuresSubtotal += def.priceNZD;
      totalProps++;
    }
  }
  const featureItems = [...propMap.values()];
  const landscapedAreaM2 = Math.max(bedAreaM2, paintedLandscapedM2);
  const pavingAndEdgingSubtotal = pavingSubtotal + edgingSubtotal;
  const prepHours = landscapedAreaM2 * 0.12;
  const spreadHours = totalBulkM3 * 1.4;
  const pavingHours = totalPavingM2 * 0.85;
  const plantingHours = (engine.plants.length - treeCount) * 0.12 + treeCount * 0.45;
  const edgingHours = totalEdgingLm * 0.25;
  const featureHours = totalProps * 0.75;
  const labourHours = Math.round((prepHours + spreadHours + pavingHours + plantingHours + edgingHours + featureHours) * 10) / 10;
  const labourSubtotal = includeLabour ? labourHours * QUOTE_RATES.labourPerHr : 0;
  // Studio extras (pond, hive, moss, louvre and fire features) arrive as ready-made line items.
  const extraItems = (options && Array.isArray(options.extraItems) ? options.extraItems : extraQuoteItems()).filter(i => i.qty > 0);
  const extrasSubtotal = extraItems.reduce((sum, i) => sum + i.qty * i.unitPrice, 0);
  const subtotalExclGst = plantsSubtotal + bulkSubtotal + pavingAndEdgingSubtotal + featuresSubtotal + poolSubtotal + extrasSubtotal + labourSubtotal;
  const gstAmount = subtotalExclGst * NZ_GST_RATE;
  const grandTotalInclGst = subtotalExclGst + gstAmount;
  return {
    landscapedAreaM2: landscapedAreaM2,
    totalPlants: engine.plants.length,
    totalProps: totalProps,
    speciesCount: bySpecies.size,
    plantItems: plantItems,
    bulkItems: bulkItems,
    pavingItems: pavingItems,
    edgingItems: edgingItems,
    featureItems: featureItems,
    extraItems: extraItems,
    extrasSubtotal: extrasSubtotal,
    plantsSubtotal: plantsSubtotal,
    bulkSubtotal: bulkSubtotal,
    pavingSubtotal: pavingSubtotal,
    edgingSubtotal: edgingSubtotal,
    pavingAndEdgingSubtotal: pavingAndEdgingSubtotal,
    featuresSubtotal: featuresSubtotal,
    poolSubtotal: poolSubtotal,
    poolQuantities: poolQuantities,
    includeLabour: includeLabour,
    labourHours: labourHours,
    labourRate: QUOTE_RATES.labourPerHr,
    labourSubtotal: labourSubtotal,
    subtotalExclGst: subtotalExclGst,
    gstAmount: gstAmount,
    grandTotalInclGst: grandTotalInclGst
  };
}
function fmtNZD(val) {
  return "$" + val.toLocaleString("en-NZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}
function triggerHTMLDownload(html, filename) {
  const blob = new Blob([html], {
    type: "text/html;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function exportClientQuoteHTML(quote, {
  siteLabel = "Aotearoa Site",
  slopeLabel = "Avg 0.0°",
  seasonLabel = "Mid-Dec · Summer",
  yearLabel = "Yr 4"
} = {}) {
  const dateStr = new Date().toLocaleDateString("en-NZ", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const plantRows = quote.plantItems.map(r => `
    <tr>
      <td><strong>${r.plant.maori}</strong> <span class="muted">(${r.plant.common})</span><br><em>${r.plant.botanical}</em></td>
      <td>${r.plant.grade}</td>
      <td>${r.plant.sun} · ${r.plant.moisture}</td>
      <td class="num">${r.count}</td>
      <td class="num">${fmtNZD(r.plant.priceNZD)}</td>
      <td class="num"><strong>${fmtNZD(r.subtotal)}</strong></td>
    </tr>
  `).join("");
  const bulkRows = quote.bulkItems.map(r => `
    <tr>
      <td><strong>${r.surface.name}</strong><br><span class="muted">${r.surface.brand} · ${Math.round(r.surface.depth * 1000)}mm depth (+10% compaction)</span></td>
      <td class="num">${r.areaM2.toFixed(1)} m²</td>
      <td class="num"><strong>${r.volumeM3.toFixed(2)} m³</strong></td>
      <td class="num">${fmtNZD(r.surface.pricePerM3)}/m³</td>
      <td class="num"><strong>${fmtNZD(r.cost)}</strong></td>
    </tr>
  `).join("");
  const pavingRows = [...quote.pavingItems.map(r => `
      <tr>
        <td><strong>${r.surface.name}</strong><br><span class="muted">${r.surface.brand} · ${r.surface.spec}</span></td>
        <td class="num">${r.areaM2.toFixed(1)} m²</td>
        <td class="num">${fmtNZD(r.surface.pricePerM2)}/m²</td>
        <td class="num"><strong>${fmtNZD(r.cost)}</strong></td>
      </tr>
    `), ...quote.edgingItems.map(r => `
      <tr>
        <td><strong>${r.edging.name}</strong><br><span class="muted">Bed Edging Supply</span></td>
        <td class="num">${r.lm.toFixed(1)} lm</td>
        <td class="num">${fmtNZD(r.edging.pricePerM)}/lm</td>
        <td class="num"><strong>${fmtNZD(r.cost)}</strong></td>
      </tr>
    `)].join("");
  const featureRows = quote.featureItems.map(r => `
    <tr>
      <td><strong>${r.prop.name}</strong><br><span class="muted">${r.prop.subtitle}</span></td>
      <td class="num">${r.count}</td>
      <td class="num">${fmtNZD(r.prop.priceNZD)}</td>
      <td class="num"><strong>${fmtNZD(r.subtotal)}</strong></td>
    </tr>
  `).join("");
  const html = `<!DOCTYPE html>
<html lang="en-NZ">
<head>
<meta charset="UTF-8" />
<title>assembl. Client Quote &amp; NZ Planting Schedule — ${siteLabel}</title>
<style>
  body { font-family: 'Instrument Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #240B21; background: #F6F1ED; margin: 0; padding: 32px; }
  .sheet { max-width: 920px; margin: 0 auto; background: #FFFDFB; border: 1px solid rgba(36,11,33,0.12); border-radius: 16px; padding: 36px 40px; box-shadow: 0 12px 32px rgba(36,11,33,0.08); }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #240B21; padding-bottom: 18px; margin-bottom: 22px; }
  .brand { font-size: 24px; font-weight: 600; color: #240B21; letter-spacing: -0.03em; }
  .brand span { color: #D9BACB; }
  .meta { text-align: right; font-size: 12.5px; color: #654A4E; line-height: 1.5; }
  .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
  .stat-box { background: #F6F1ED; border: 1px solid rgba(36,11,33,0.10); border-radius: 12px; padding: 12px 14px; }
  .stat-lbl { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.06em; color: #916A70; font-weight: 600; }
  .stat-val { font-size: 18px; font-weight: 600; color: #240B21; margin-top: 4px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.07em; color: #240B21; border-bottom: 1px solid rgba(36,11,33,0.12); padding-bottom: 6px; margin: 24px 0 10px; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th { text-align: left; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #916A70; padding: 8px 6px; border-bottom: 1px solid rgba(36,11,33,0.18); }
  td { padding: 8px 6px; border-bottom: 1px solid rgba(36,11,33,0.08); vertical-align: top; }
  th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .muted { color: #654A4E; font-size: 11.5px; }
  .totals { margin-top: 24px; margin-left: auto; width: 380px; border-top: 2px solid #240B21; padding-top: 12px; }
  .tot-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 13.5px; }
  .tot-row.grand { font-size: 18px; font-weight: 600; color: #240B21; border-top: 1px solid rgba(36,11,33,0.18); margin-top: 6px; padding-top: 10px; }
  .care-box { margin-top: 26px; background: #F6F1ED; border: 1px solid rgba(36,11,33,0.10); border-radius: 12px; padding: 14px 16px; font-size: 12.5px; line-height: 1.55; color: #654A4E; }
  @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; border: none; padding: 12px; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">assembl<span>.</span> Landscape &amp; Pool Studio</div>
        <div class="muted" style="margin-top:4px;">Client Landscape Estimate, Pool F9 &amp; NZ Botanical Supply Schedule</div>
      </div>
      <div class="meta">
        <div><strong>Site:</strong> ${siteLabel}</div>
        <div><strong>Topography:</strong> ${slopeLabel}</div>
        <div><strong>Prepared:</strong> ${dateStr} · ${seasonLabel} (${yearLabel})</div>
      </div>
    </div>

    <div class="summary-grid">
      <div class="stat-box"><div class="stat-lbl">Landscaped Area</div><div class="stat-val">${quote.landscapedAreaM2.toFixed(1)} m²</div></div>
      <div class="stat-box"><div class="stat-lbl">NZ Plants</div><div class="stat-val">${quote.totalPlants} (${quote.speciesCount} spp.)</div></div>
      <div class="stat-box"><div class="stat-lbl">NZ Features</div><div class="stat-val">${quote.totalProps} items</div></div>
      <div class="stat-box"><div class="stat-lbl">Grand Total (incl. GST)</div><div class="stat-val">${fmtNZD(quote.grandTotalInclGst)}</div></div>
    </div>

    <h2>1. NZ Plant Schedule (${quote.totalPlants} Plants)</h2>
    <table>
      <thead><tr><th>Species</th><th>Grade</th><th>Site Notes</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Subtotal</th></tr></thead>
      <tbody>${plantRows || "<tr><td colspan=\"6\" class=\"muted\">No plants placed yet.</td></tr>"}</tbody>
    </table>

    <h2>2. Bulk Barks, Chips &amp; Pebbles (incl. 10% Compaction Allowance)</h2>
    <table>
      <thead><tr><th>Material</th><th class="num">Area</th><th class="num">Order Vol.</th><th class="num">Rate</th><th class="num">Subtotal</th></tr></thead>
      <tbody>${bulkRows || "<tr><td colspan=\"5\" class=\"muted\">No bulk mulches or aggregates painted.</td></tr>"}</tbody>
    </table>

    <h2>3. Paving, Decking &amp; Bed Edging</h2>
    <table>
      <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Subtotal</th></tr></thead>
      <tbody>${pavingRows || "<tr><td colspan=\"4\" class=\"muted\">No paving or bed edging specified.</td></tr>"}</tbody>
    </table>

    ${quote.featureItems.length > 0 ? `
    <h2>4. NZ Garden Features</h2>
    <table>
      <thead><tr><th>Feature</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Subtotal</th></tr></thead>
      <tbody>${featureRows}</tbody>
    </table>` : ""}

    ${quote.extraItems && quote.extraItems.length > 0 ? `
    <h2>5. Pond, Hive, Moss &amp; Outdoor Features</h2>
    <table>
      <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Subtotal</th></tr></thead>
      <tbody>${quote.extraItems.map(i => `<tr><td><strong>${String(i.name).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}</strong>${i.supplier ? `<br><span class="muted">${String(i.supplier).replace(/[&<>]/g, "")}</span>` : ""}</td><td class="num">${i.qty} ${i.unit}</td><td class="num">${fmtNZD(i.unitPrice)}</td><td class="num"><strong>${fmtNZD(i.qty * i.unitPrice)}</strong></td></tr>`).join("")}</tbody>
    </table>` : ""}

    <div class="totals">
      <div class="tot-row"><span>Plants Subtotal</span><span>${fmtNZD(quote.plantsSubtotal)}</span></div>
      <div class="tot-row"><span>Bulk Barks, Chips &amp; Pebbles</span><span>${fmtNZD(quote.bulkSubtotal)}</span></div>
      <div class="tot-row"><span>Paving, Decking &amp; Edging</span><span>${fmtNZD(quote.pavingAndEdgingSubtotal)}</span></div>
      ${quote.poolSubtotal > 0 ? `<div class="tot-row"><span>NZ Pool, F9 Barrier &amp; Consent</span><span>${fmtNZD(quote.poolSubtotal)}</span></div>` : ""}
      <div class="tot-row"><span>NZ Garden Features</span><span>${fmtNZD(quote.featuresSubtotal)}</span></div>
      ${quote.extrasSubtotal > 0 ? `<div class="tot-row"><span>Pond, Hive, Moss &amp; Outdoor Features</span><span>${fmtNZD(quote.extrasSubtotal)}</span></div>` : ""}
      ${quote.includeLabour ? `<div class="tot-row"><span>Install Labour (${quote.labourHours} hrs @ $${quote.labourRate}/hr)</span><span>${fmtNZD(quote.labourSubtotal)}</span></div>` : ""}
      <div class="tot-row"><strong>Subtotal (excl. GST)</strong><strong>${fmtNZD(quote.subtotalExclGst)}</strong></div>
      <div class="tot-row"><span>NZ GST (15%)</span><span>${fmtNZD(quote.gstAmount)}</span></div>
      <div class="tot-row grand"><span>Grand Total (incl. GST)</span><span>${fmtNZD(quote.grandTotalInclGst)}</span></div>
    </div>

    <div class="care-box">
      <strong>Aotearoa Seasonal Establishment &amp; Care Notes:</strong>
      Plant NZ natives ideally in Autumn (Mar–May) or Spring (Sep–Nov) to establish deep root systems before dry summer winds.
      Apply Daltons Black Bark Mulch or Pine Bark to 75mm depth keeping mulch 50mm clear of stems. Water deeply twice weekly
      through the first summer; top-dress with slow-release native fertiliser in early spring.
      Prices are indicative and editable in the studio price book; they are not a supplier quote. Excludes earthworks, drainage, consent and freight unless noted. Compliance figures are concept checks only; this tool gives no compliance sign-off.
    </div>
  </div>
</body>
</html>`;
  triggerHTMLDownload(html, `assembl-client-quote-${new Date().toISOString().slice(0, 10)}.html`);
  return html;
}
function export2DArchitecturalPlanHTML({
  planImageDataUrl = "",
  quote: quote,
  compliance: compliance,
  f9: f9,
  archMetrics: archMetrics,
  solarStats = null,
  nectarCalendar = null,
  siteLabel = "Auckland Maunga Terrace (-36.85°S)",
  slopeLabel = "Avg 0.0°",
  hasRealParcelArea = false,
  seasonLabel = "Mid-Dec · Summer",
  yearLabel = "Yr 4"
}) {
  const dateStr = new Date().toLocaleDateString("en-NZ", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const parcelTag = hasRealParcelArea ? `${Math.round(compliance.parcelAreaM2)} m² (LINZ Layer 50772)` : `${Math.round(compliance.parcelAreaM2)} m² (Default Nominal)`;
  const plantRows = quote.plantItems.map(r => `
    <tr>
      <td><strong>${r.plant.maori}</strong> <span class="muted">(${r.plant.common})</span><br><em>${r.plant.botanical}</em></td>
      <td>${r.plant.grade}</td>
      <td class="num">${r.count}</td>
      <td class="num">${fmtNZD(r.plant.priceNZD)}</td>
      <td class="num"><strong>${fmtNZD(r.subtotal)}</strong></td>
    </tr>
  `).join("");
  const bulkRows = quote.bulkItems.map(r => `
    <tr>
      <td><strong>${r.surface.name}</strong> <span class="muted">(${Math.round(r.surface.depth * 1000)}mm)</span></td>
      <td class="num">${r.areaM2.toFixed(1)} m²</td>
      <td class="num"><strong>${r.volumeM3.toFixed(2)} m³</strong></td>
      <td class="num"><strong>${fmtNZD(r.cost)}</strong></td>
    </tr>
  `).join("");
  const f9StatusText = !f9 || !f9.active ? "No Pool Specified" : f9.clashes > 0 ? `Below the F9/AS1 1.2 m figure — check this (${f9.clashes} object(s) in the 1.2 m zone)` : "Meets the F9/AS1 1.2 m figure — check this (concept check, no compliance sign-off)";
  const consent35kL = !f9 || !f9.active ? "N/A" : f9.over35kL ? `${f9.volumeL.toLocaleString()} L (over 35 kL — shell and barrier consent likely; check with council)` : `${f9.volumeL.toLocaleString()} L (35 kL or less — barrier consent likely; check with council)`;
  const html = `<!DOCTYPE html>
<html lang="en-NZ">
<head>
<meta charset="UTF-8" />
<title>assembl. — NZ Architectural Site, Pool F9 &amp; Planting Plan (${siteLabel})</title>
<style>
  @page { size: A3 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Instrument Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #240B21; background: #F6F1ED; margin: 0; padding: 24px; }
  .plan-sheet { max-width: 1320px; margin: 0 auto; background: #FFFDFB; border: 1.5px solid #240B21; border-radius: 10px; padding: 24px 28px; box-shadow: 0 14px 40px rgba(36,11,33,0.10); }
  .title-block { display: grid; grid-template-columns: 1.4fr 1fr 1fr auto; gap: 16px; align-items: center; border-bottom: 2px solid #240B21; padding-bottom: 14px; margin-bottom: 18px; }
  .wordmark { font-size: 28px; font-weight: 600; letter-spacing: -0.03em; color: #240B21; line-height: 1; }
  .wordmark span { color: #D9BACB; }
  .doc-title { font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: #654A4E; margin-top: 4px; }
  .tb-cell { border-left: 1px solid rgba(36,11,33,0.14); padding-left: 14px; font-size: 11.5px; line-height: 1.5; color: #654A4E; }
  .tb-cell strong { color: #240B21; }
  .north-box { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 64px; height: 64px; border: 1px solid rgba(36,11,33,0.2); border-radius: 50%; background: #F6F1ED; }
  .main-grid { display: grid; grid-template-columns: 1.35fr 1fr; gap: 20px; }
  .plan-frame { border: 1px solid rgba(36,11,33,0.18); border-radius: 10px; overflow: hidden; background: #dce8f2; position: relative; }
  .plan-frame img { display: block; width: 100%; height: auto; object-fit: cover; }
  .scale-bar { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #F6F1ED; border-top: 1px solid rgba(36,11,33,0.12); font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: #240B21; }
  .compliance-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 14px; }
  .comp-card { background: #F6F1ED; border: 1px solid rgba(36,11,33,0.12); border-radius: 10px; padding: 10px 12px; }
  .comp-lbl { font-family: 'IBM Plex Mono', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: #916A70; }
  .comp-val { font-size: 13px; font-weight: 600; color: #240B21; margin-top: 3px; }
  .comp-sub { font-size: 11px; color: #654A4E; margin-top: 2px; }
  .pass { color: #1F5C3A; }
  .warn { color: #9B2C2C; }
  h3 { font-family: 'IBM Plex Mono', monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #916A70; border-bottom: 1px solid rgba(36,11,33,0.14); padding-bottom: 5px; margin: 14px 0 8px; }
  h3:first-child { margin-top: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  th { text-align: left; font-family: 'IBM Plex Mono', monospace; font-size: 10px; text-transform: uppercase; color: #916A70; padding: 5px 4px; border-bottom: 1px solid rgba(36,11,33,0.18); }
  td { padding: 5px 4px; border-bottom: 1px solid rgba(36,11,33,0.08); vertical-align: top; }
  th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .muted { color: #654A4E; font-size: 10.5px; }
  .quote-bar { margin-top: 14px; padding: 12px 14px; background: #240B21; color: #F9F6F2; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
  .quote-bar .q-total { font-family: 'IBM Plex Mono', monospace; font-size: 18px; font-weight: 600; color: #D9BACB; }
  @media print { body { background: #fff; padding: 0; } .plan-sheet { box-shadow: none; } }
</style>
</head>
<body>
  <div class="plan-sheet">
    <div class="title-block">
      <div>
        <div class="wordmark">assembl<span>.</span></div>
        <div class="doc-title">NZ Architectural Site, Pool F9 &amp; Planting Plan</div>
      </div>
      <div class="tb-cell">
        <div><strong>Site:</strong> ${siteLabel}</div>
        <div><strong>Parcel:</strong> ${parcelTag}</div>
        <div><strong>Topography:</strong> ${slopeLabel}</div>
      </div>
      <div class="tb-cell">
        <div><strong>NZS 3604:</strong> ${archMetrics.nzs3604}</div>
        <div><strong>Architecture:</strong> ${archMetrics.preset.name} (${archMetrics.roofAreaM2} m² roof)</div>
        <div><strong>Issued:</strong> ${dateStr} · ${seasonLabel} (${yearLabel})</div>
      </div>
      <div class="north-box" title="True North">
        <svg width="34" height="34" viewBox="0 0 36 36">
          <polygon points="18,3 25,27 18,22 11,27" fill="#240B21"/>
          <text x="18" y="35" text-anchor="middle" font-family="monospace" font-size="9" font-weight="700" fill="#240B21">N</text>
        </svg>
      </div>
    </div>

    <div class="main-grid">
      <div>
        <div class="plan-frame">
          ${planImageDataUrl ? `<img src="${planImageDataUrl}" alt="Top-Down 2D Site &amp; Planting Plan" />` : "<div style=\"padding:48px;text-align:center;\">Site Plan Snapshot</div>"}
          <div class="scale-bar">
            <span>SCALE: 1:100 @ A3 (34m × 34m Site Window)</span>
            <span>PROJECTION: TOP-DOWN ORTHOGRAPHIC · NZTM/WGS84 READY</span>
          </div>
        </div>

        <div class="compliance-strip">
          <div class="comp-card">
            <div class="comp-lbl">AUP Impervious (Max 60%)</div>
            <div class="comp-val ${compliance.compliant ? "pass" : "warn"}">${compliance.imperviousPct.toFixed(1)}% ${compliance.compliant ? "within the 60% figure — check this" : "over the 60% figure — check this"}</div>
            <div class="comp-sub">${Math.round(compliance.imperviousM2)} m² impervious · ${compliance.landscapedPct.toFixed(1)}% permeable</div>
          </div>
          <div class="comp-card">
            <div class="comp-lbl">NZBC Clause F9 Barrier</div>
            <div class="comp-val ${f9 && f9.clashes > 0 ? "warn" : "pass"}">${f9StatusText}</div>
            <div class="comp-sub">${consent35kL}</div>
          </div>
          <div class="comp-card">
            <div class="comp-lbl">Microclimate &amp; Ecology</div>
            <div class="comp-val">${solarStats ? `${solarStats.avgHours.toFixed(1)} hrs/day Pool Sun` : "Auckland Summer Solar"}</div>
            <div class="comp-sub">${nectarCalendar ? `${nectarCalendar.coveredMonths}/12 mos Native Bird Nectar` : `${quote.speciesCount} NZ species`}</div>
          </div>
        </div>
      </div>

      <div>
        <h3>1. NZ Botanical Schedule (${quote.totalPlants} Plants · ${quote.speciesCount} Species)</h3>
        <table>
          <thead><tr><th>Species</th><th>Grade</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Subtotal</th></tr></thead>
          <tbody>${plantRows || "<tr><td colspan=\"5\" class=\"muted\">No plants placed.</td></tr>"}</tbody>
        </table>

        <h3>2. Bulk Bark, Mulch &amp; Quarry Chip Volumes (+10% Compaction)</h3>
        <table>
          <thead><tr><th>Material</th><th class="num">Area</th><th class="num">Volume</th><th class="num">Subtotal</th></tr></thead>
          <tbody>${bulkRows || "<tr><td colspan=\"4\" class=\"muted\">No bulk materials painted.</td></tr>"}</tbody>
        </table>

        <div class="quote-bar">
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#D9BACB;">Indicative NZ Supply &amp; Pool Estimate</div>
            <div style="font-size:11.5px;opacity:0.85;margin-top:2px;">Excl. GST: ${fmtNZD(quote.subtotalExclGst)} · 15% NZ GST: ${fmtNZD(quote.gstAmount)}</div>
          </div>
          <div class="q-total">${fmtNZD(quote.grandTotalInclGst)} incl. GST</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
  triggerHTMLDownload(html, `assembl-2d-site-plan-${new Date().toISOString().slice(0, 10)}.html`);
  return html;
}

export { QUOTE_RATES, NZ_GST_RATE, computeClientQuote, computeNectarCalendar, export2DArchitecturalPlanHTML, exportClientQuoteHTML };

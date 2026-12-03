import { PRICE_NOTE } from './priceBook.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nzd = v => '$' + Number(v || 0).toLocaleString('en-NZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const PROPOSAL_CSS = `
  @page { size: A4 portrait; margin: 12mm; }
  .pp { font-family: 'Instrument Sans', system-ui, sans-serif; color: #33212F; background: #fff; }
  .pp * { box-sizing: border-box; }
  .pp .pp-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; border-bottom: 2px solid #21121F; padding-bottom: 12px; margin-bottom: 14px; }
  .pp .pp-mark { font-size: 24px; font-weight: 600; letter-spacing: -0.02em; color: #21121F; }
  .pp .pp-mark span { color: #D9BACB; }
  .pp .pp-sub { font-size: 12px; color: #756771; margin-top: 2px; }
  .pp .pp-meta { font-size: 12px; line-height: 1.6; text-align: right; }
  .pp .pp-meta b { font-weight: 600; color: #21121F; }
  .pp .pp-label { font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #756771; }
  .pp img.pp-render { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 8px; display: block; background: #F9F6F2; }
  .pp .pp-cap { display: flex; justify-content: space-between; margin: 6px 0 14px; }
  .pp h2 { font-size: 13px; font-weight: 600; margin: 16px 0 8px; color: #21121F; }
  .pp .pp-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .pp .pp-cell { border: 1px solid rgba(33,18,31,0.12); border-radius: 8px; padding: 8px 10px; }
  .pp .pp-cell .v { font-size: 12.5px; margin-top: 3px; line-height: 1.35; }
  .pp table { width: 100%; border-collapse: collapse; font-size: 11px; }
  .pp th { text-align: left; font-family: 'IBM Plex Mono', ui-monospace, monospace; font-weight: 500; font-size: 9.5px; letter-spacing: 0.06em; text-transform: uppercase; color: #756771; border-bottom: 1px solid rgba(33,18,31,0.2); padding: 5px 4px; }
  .pp td { border-bottom: 1px solid rgba(33,18,31,0.08); padding: 5px 4px; vertical-align: top; }
  .pp .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .pp .pp-tot { margin: 12px 0 0 auto; width: 300px; font-size: 12.5px; }
  .pp .pp-tot div { display: flex; justify-content: space-between; padding: 3px 0; }
  .pp .pp-tot .g { font-size: 15px; font-weight: 600; border-top: 1.5px solid #21121F; margin-top: 4px; padding-top: 6px; color: #21121F; }
  .pp .pp-note { margin-top: 14px; font-size: 10.5px; line-height: 1.5; color: #756771; border-top: 1px solid rgba(33,18,31,0.12); padding-top: 8px; }
`;

export function buildProposalHTML(d) {
  const rows = d.lines.map(l => `<tr><td>${esc(l.section)}</td><td>${esc(l.item)}${l.supplier ? `<br><span class="pp-label">${esc(l.supplier)}</span>` : ''}</td><td class="num">${esc(l.qty)} ${esc(l.unit)}</td><td class="num">${nzd(l.unitPrice)}</td><td class="num">${nzd(l.total)}</td></tr>`).join('')
    || '<tr><td colspan="5">Nothing placed yet.</td></tr>';
  const checks = d.checks.map(c => `<div class="pp-cell"><div class="pp-label">${esc(c.k)}</div><div class="v">${esc(c.v)}</div></div>`).join('');
  return `<div class="pp">
  <div class="pp-head">
    <div><div class="pp-mark">assembl<span>.</span></div><div class="pp-sub">${esc(d.studio)} · Landscape &amp; pool concept proposal</div></div>
    <div class="pp-meta"><div><span class="pp-label">Prepared for</span><br><b>${esc(d.client || '—')}</b></div><div><span class="pp-label">Site</span><br>${esc(d.site)}</div><div><span class="pp-label">Date</span> ${esc(d.date)}</div></div>
  </div>
  ${d.image ? `<img class="pp-render" src="${d.image}" alt="3D concept view of the garden and pool">` : ''}
  <div class="pp-cap"><span class="pp-label">3D concept view · true metre scale</span><span class="pp-label">${esc(d.caption || '')}</span></div>
  <h2>Concept checks</h2>
  <div class="pp-grid">${checks}</div>
  <h2>Bill of materials (indicative)</h2>
  <table><thead><tr><th>Section</th><th>Item</th><th class="num">Qty</th><th class="num">Unit (excl. GST)</th><th class="num">Total (excl. GST)</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="pp-tot"><div><span>Subtotal (excl. GST)</span><span>${nzd(d.quote.subtotalExclGst)}</span></div><div><span>GST (15%)</span><span>${nzd(d.quote.gstAmount)}</span></div><div class="g"><span>Total (incl. GST)</span><span>${nzd(d.quote.grandTotalInclGst)}</span></div></div>
  <div class="pp-note">${esc(PRICE_NOTE)}. Prices are not a supplier quote; supplier names are example catalogue entries. Excludes earthworks, drainage, geotechnical work, consents and freight unless listed.
  Concept checks only: this tool gives no compliance sign-off. NZBC F9 pool barriers, Auckland Unitary Plan figures and building consent are confirmed by a licensed professional and the council.</div>
</div>`;
}

export function printProposal(html, title) {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(`<!DOCTYPE html><html lang="en-NZ"><head><meta charset="utf-8"><title>${esc(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600&display=swap">
<style>body{margin:0;padding:18px;background:#fff}${PROPOSAL_CSS}</style></head><body>${html}<script>window.onload=()=>setTimeout(()=>window.print(),350)<\/script></body></html>`);
  w.document.close();
  return true;
}

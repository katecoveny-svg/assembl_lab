// Small registry that lets the studio extras (pond, hive, moss, price book, proposal, AR, recorder)
// join the core loop without threading new arguments through main.js.
export const hooks = {
  quoteSources: [], // () => [{ key, name, supplier, qty, unit, unitPrice }]
  afterStats: [],   // (quote) => void, after the quote/compliance UI refreshes
  update: [],       // (dt) => void, every frame before render
  afterRender: [],  // () => void, every frame straight after render (canvas still readable)
  sun: [],          // (hour) => void, when the sun time changes
  brush: [],        // (tool, point, radius, density) => void, for extra brush tools
  erase: []         // (point, radius) => void
};

export function extraQuoteItems() {
  const out = [];
  for (const src of hooks.quoteSources) {
    try { out.push(...src()); } catch (err) { console.warn('quote source failed', err); }
  }
  return out;
}

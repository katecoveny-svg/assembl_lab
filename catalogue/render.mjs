// One card template for the lab catalogue, shared by the build (tools/catalogue/build.mjs writes it into index.html
// so the page is complete with no script) and the browser (catalogue/catalogue.js renders it again from tools.json).
// Plain strings, no dependencies.

export const STATUS = {
  live: 'Live',
  prototype: 'Prototype',
  simulation: 'Simulation',
  concept: 'Design concept',
};
export const NETWORK = { 'works-offline': 'Works offline', 'needs-network': 'Needs network' };

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function searchText(t, groupName) {
  return [t.title, t.promise, groupName, STATUS[t.status], ...(t.also || []).map((a) => a.label)].join(' ').toLowerCase();
}

function still(t, eager) {
  if (!t.still) {
    // no picture yet: a type-led plate in the brand colours, never an empty grey box
    return `<div class="still still--type" aria-hidden="true"><span>${esc(t.title)}</span></div>`;
  }
  const load = eager ? 'fetchpriority="high"' : 'loading="lazy"';
  return `<div class="still${t.still_fit === 'contain' ? ' still--contain' : ''}"><img src="${esc(t.still)}" width="${t.still_w}" height="${t.still_h}" ${load} decoding="async" alt="${esc(t.still_alt)}"></div>`;
}

export function card(t, i, groupName, opts = {}) {
  const cls = ['card'];
  if (t.flagship) cls.push('card--flag');
  if (opts.feature) cls.push('card--feature');
  const also = (t.also || []).length
    ? `<p class="also">${t.also.map((a) => `<a href="${esc(a.url)}">${esc(a.label)} <span aria-hidden="true">↗</span></a>`).join('')}</p>`
    : '';
  return `<li class="${cls.join(' ')}" data-reveal data-slug="${esc(t.slug)}" data-group="${esc(t.group)}" data-search="${esc(searchText(t, groupName))}" style="--i:${i % 4}">
<a class="card__link" href="${esc(t.url)}">${still(t, opts.eager)}<div class="card__body"><p class="meta"><span class="status" data-status="${esc(t.status)}">${STATUS[t.status]}</span><span class="net">${NETWORK[t.network]}</span></p><h3>${esc(t.title)}</h3><p class="promise">${esc(t.promise)}</p><span class="open">Open <span aria-hidden="true">↗</span></span></div></a>${also}</li>`;
}

export function group(g, tools, n) {
  const flags = tools.filter((t) => t.flagship);
  const rest = tools.filter((t) => !t.flagship);
  // an odd number of flagships: the first runs the full width, so the rest pair up
  const cards = [...flags, ...rest].map((t, i) => card(t, i, g.name, { feature: flags.length % 2 === 1 && i === 0, eager: n === 0 && i === 0 }));
  const num = String(n + 1).padStart(2, '0');
  // an alias keeps an older address of the home working (/#tools, /#field-guides)
  const alias = g.alias ? `<span class="anchor" id="${esc(g.alias)}"></span>\n` : '';
  return `${alias}<section class="group" id="${esc(g.id)}" data-group-section="${esc(g.id)}" aria-labelledby="${esc(g.id)}-h">
<header class="group__head" data-reveal><p class="eyebrow"><span>${num}</span> ${tools.length} ${tools.length === 1 ? 'tool' : 'tools'}</p><h2 id="${esc(g.id)}-h">${esc(g.name)}</h2><p class="lede">${esc(g.lede)}</p></header>
<ul class="grid" role="list">
${cards.join('\n')}
</ul>
</section>`;
}

export function catalogue(data) {
  const byGroup = data.groups.map((g) => ({ g, tools: data.tools.filter((t) => t.group === g.id) })).filter((x) => x.tools.length);
  return byGroup.map((x, n) => group(x.g, x.tools, n)).join('\n');
}

export function chips(data) {
  const used = data.groups.filter((g) => data.tools.some((t) => t.group === g.id));
  return [`<button type="button" class="chip" data-chip="all" aria-pressed="true">All <span>${data.tools.length}</span></button>`]
    .concat(used.map((g) => `<button type="button" class="chip" data-chip="${esc(g.id)}" aria-pressed="false">${esc(g.name)} <span>${data.tools.filter((t) => t.group === g.id).length}</span></button>`))
    .join('');
}

// with no script the chip row is a list of jump links to each group; catalogue.js swaps in filter buttons
export function jumps(data) {
  return data.groups.filter((g) => data.tools.some((t) => t.group === g.id))
    .map((g) => `<a class="chip" href="#${esc(g.id)}">${esc(g.name)} <span>${data.tools.filter((t) => t.group === g.id).length}</span></a>`).join('');
}

// ── the editorial index on the lab home (/), under the LiDAR flight ─────────────────────────────────────────────────
// Not cards: one typographic line per tool (number, name, promise, status) with a small still, grouped into chapters.
// Flagships set larger. tools/catalogue/build.mjs writes it between <!-- index:start --> and <!-- index:end -->.
function thumb(t) {
  if (!t.still) return '<span class="ix__thumb ix__thumb--none" aria-hidden="true"></span>';
  return `<span class="ix__thumb"><img src="${esc(t.still)}" width="${t.still_w}" height="${t.still_h}" loading="lazy" decoding="async" alt="${esc(t.still_alt)}"></span>`;
}
export function indexRow(t, n) {
  const also = (t.also || []).length ? `<span class="ix__also">${t.also.map((a) => `<a href="${esc(a.url)}">${esc(a.label)}</a>`).join('')}</span>` : '';
  return `<li class="ix__row"><a class="ix__link" href="${esc(t.url)}"><span class="ix__n">${String(n).padStart(2, '0')}</span>${thumb(t)}<span class="ix__t">${esc(t.title)}</span><span class="ix__p">${esc(t.promise)}</span><span class="ix__s" data-status="${esc(t.status)}">${STATUS[t.status]}</span></a>${also}</li>`;
}
export function editorial(data) {
  let n = 0;
  return data.groups.map((g) => ({ g, tools: data.tools.filter((t) => t.group === g.id) })).filter((x) => x.tools.length).map(({ g, tools }, k) => {
    const flags = tools.filter((t) => t.flagship), rest = tools.filter((t) => !t.flagship);
    const alias = g.alias ? `<span class="anchor" id="${esc(g.alias)}"></span>\n` : '';
    return `${alias}<section class="ix__group ix__group--${k % 3}" id="ix-${esc(g.id)}" aria-labelledby="ix-${esc(g.id)}-h">
<header class="ix__ghead"><p class="ix__gnum">${String(k + 1).padStart(2, '0')} · ${tools.length} ${tools.length === 1 ? 'tool' : 'tools'}</p><h3 id="ix-${esc(g.id)}-h">${esc(g.name)}</h3><p class="ix__lede">${esc(g.lede)}</p></header>
<ol class="ix__list" role="list">
${[...flags, ...rest].map((t) => indexRow(t, ++n)).join('\n')}
</ol>
</section>`;
  }).join('\n');
}

// highlights on the lab home (#studios): the flagships, as plain cards in one even grid
export function highlights(data) {
  const first = ['waitomo-glowworm-caves', 'paint-studio__combined', 'manu'];
  const rank = (t) => { const i = first.indexOf(t.slug); return i < 0 ? 9 : i; };
  return data.tools.filter((t) => t.flagship && t.still && t.url !== '/#flight').sort((a, b) => rank(a) - rank(b)).slice(0, 6).map((t) => `<li class="hl__card"><a href="${esc(t.url)}"><span class="hl__img"><img src="${esc(t.still)}" width="${t.still_w}" height="${t.still_h}" loading="lazy" decoding="async" alt="${esc(t.still_alt)}"></span><span class="hl__meta mono" data-status="${esc(t.status)}">${STATUS[t.status]}</span><span class="hl__t">${esc(t.title)}</span><span class="hl__p">${esc(t.promise)}</span></a></li>`).join('\n');
}

// the archive on /catalogue/: pages kept reachable but off the listings until they are upgraded
export function archive(data) {
  const list = data.archive || [];
  return `<details class="archive__box"><summary><h2 id="archive-h">Archive</h2><span>${list.length} older or unfinished pages, kept reachable while they wait for an upgrade</span></summary>
<ul class="archive__list" role="list">
${list.map((a) => `<li><a href="${esc(a.url)}">${esc(a.title)}</a><span class="mono">${esc(a.was)}</span></li>`).join('\n')}
</ul></details>`;
}

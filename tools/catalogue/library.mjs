#!/usr/bin/env node
// The lab library: writes the lab home (/index.html) and the full index (/catalogue/index.html) entirely from the one
// list, catalogue/tools.json. Nothing on either page is hand-written: edit tools.json (or this file), then run
//
//   node tools/catalogue/library.mjs            write both pages
//   node tools/catalogue/library.mjs --check    exit 1 if a page is out of date, a listed tool has no poster or loop
//                                               file, or a link does not resolve to a file in the repo
//
// The look and its rules: lab/ui/library.css, lab/ui/library.js, lab/ui/LIBRARY-UI.md.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, '..', '..');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LABEL = { simulation: 'Simulation', illustrative: 'Illustrative', concept: 'Concept', generated: 'Generated images', cover: 'AI cover art', scene: '3D scene', nodiagnosis: 'Not a diagnosis' };
const words = (title) => title.split(/\s+/).map((w, i) => `<span class="w"><span style="--i:${i}">${esc(w)}</span></span>`).join(' ');
const truth = (t, tag = 'p') => (LABEL[t.label] ? `<${tag} class="lib-truth lib-label">${LABEL[t.label]}</${tag}>` : '');
/** top-level entries (one per tool family); scenes may add a featured "also inside" screen after its parent */
export const entries = (data) => data.tools.filter((t) => !t.inside);
const shelfOf = (data, id) => data.groups.find((g) => g.id === id);

// sharp pictures: each poster comes in widths (srcset) and, for phones held upright, a portrait cut of its own
const W = (t, w) => t.poster.replace(/\.webp$/, `-${w}.webp`);
const lsrc = (t) => t.compact ? `${t.compact} 864w, ${t.poster} ${t.poster_w}w` : (t.widths || []).map((w) => `${W(t, w)} ${w}w`).join(', ');
const psrc = (t) => (t.pwidths || []).map((w) => `${W(t, 'p' + w)} ${w}w`).join(', ');
function picture(t, { eager = false, alt = t.alt, cls = '', sizes = '100vw', portrait = true, low = false } = {}) {
  const img = `<img${cls ? ` class="${cls}"` : ''} src="${t.widths?.length ? W(t, t.widths.includes(1920) ? 1920 : t.widths[t.widths.length - 1]) : t.poster}"${lsrc(t) ? ` srcset="${lsrc(t)}" sizes="${sizes}"` : ''} width="${t.poster_w}" height="${t.poster_h}" ${eager ? 'fetchpriority="high"' : low ? 'loading="lazy" fetchpriority="low"' : 'loading="lazy"'} decoding="async" alt="${esc(alt)}">`;
  return portrait && t.pwidths?.length ? `<picture><source media="(max-width: 760px) and (orientation: portrait)" srcset="${psrc(t)}" sizes="100vw">${img}</picture>` : img;
}

/** A native still remains visible through scroll, focus and hover. */
export function tile(t, featured = false) {
  const img = picture(t, { alt: '', sizes: featured ? '(max-width: 700px) 94vw, 46vw' : '(max-width: 700px) 94vw, (max-width: 1100px) 46vw, 31vw', portrait: false });
  return `<div class="lib-tile"${t.fx || t.fy ? ` style="${t.fx ? `--fx:${esc(t.fx)};` : ''}${t.fy ? `--fy:${esc(t.fy)};` : ''}"` : ''}>${img}</div>`;
}

function media(t, eager) {
  const img = picture(t, { eager, sizes: t.side ? '(min-aspect-ratio: 4/5) 64vw, 100vw' : '100vw' });
  let motion = '';
  if (t.loop) motion = `<video data-loop muted loop playsinline preload="none" aria-hidden="true" tabindex="-1" disablepictureinpicture>${t.loop.webm ? `<source data-src="${t.loop.webm}" type="video/webm">` : ''}<source data-src="${t.loop.mp4}" type="video/mp4"></video>`;
  else if (t.stills?.length > 1) motion = t.stills.map((s, i) => `<img class="lib-still${i === 0 ? ' is-on' : ''}" src="${s}" width="${t.poster_w}" height="${t.poster_h}" loading="lazy" decoding="async" alt="">`).join('');
  return `<div class="lib-scene__media"${!t.loop && t.stills?.length > 1 ? ' data-stills' : ''}>${img}${motion}</div>`;
}

export function nav(data, { here = 'home' } = {}) {
  const base = here === 'home' ? '/catalogue/' : '';
  const shelves = data.groups.filter((g) => entries(data).some((t) => t.group === g.id)).map((g) => `<a href="${base}#shelf-${g.id}">${esc(g.short || g.name)}</a>`).join('');
  return `<header class="lib-nav" data-lib-nav>
  <div class="lib-nav__in">
    <a class="lib-word" href="/" aria-label="assembl lab, the library"><span class="lib-mark">assembl.</span><span class="lib-word__lab">lab</span></a>
    <button class="lib-menu-btn" type="button" aria-expanded="false" aria-controls="lib-shelves">Browse</button>
    <nav class="lib-shelves lab-targets" id="lib-shelves" aria-label="Browse the Lab">
      ${shelves}
      <a class="lib-shortcut" href="/#yacht">Yacht</a>
      <a class="lib-shortcut" href="/#studios">Studios</a>
      <a class="lib-shortcut" href="/#auckland">LiDAR</a>
      <a href="${base}#everything">All tools</a>
      <a href="${base}#archive">Archive</a>
      <a class="lib-out" href="https://www.assembl.co.nz/">assembl.co.nz<span aria-hidden="true">&nbsp;↗</span></a>
    </nav>
  </div>
</header>`;
}

/** One tool, one screen, edge to edge. The opening scene also carries the page headline. */
export function scene(data, t, { open = false, index = 0 } = {}) {
  const g = shelfOf(data, t.group);
  const parent = t.inside ? data.tools.find((x) => x.slug === t.inside) : null;
  const kick = parent ? `Inside ${parent.title}` : g.name;
  const also = (t.also || []).length ? `<p class="lib-scene__also"><span class="lib-sr">Also inside: </span>${t.also.map((a) => `<a href="${a.url}">${esc(a.label)}</a>`).join('')}</p>` : '';
  const attrs = [`data-slug="${t.slug}"`, `data-ink="${t.ink || 'dark'}"`, `data-place="${t.place || 'tl'}"`, `data-mplace="${t.mplace || (t.place || 'tl')}"`, t.phone_url ? `data-phone-href="${t.phone_url}"` : '',
    ['fx', 'fy', 'mfx'].some((k) => t[k]) ? `style="${['fx', 'fy', 'mfx'].filter((k) => t[k]).map((k) => `--${k}:${t[k]}`).join(';')}"` : ''].filter(Boolean).join(' ');
  const head = open ? `<h1 class="lib-open__h" id="lib-h"><span class="w"><span style="--i:0">The</span></span> <span class="w"><span style="--i:1">lab.</span></span></h1>
<p class="lib-open__p">${esc(data.intro)}</p>` : '';
  const nameTag = open ? 'h2' : 'h3';
  return `<article class="lib-scene${open ? ' lib-scene--open' : ''}${t.side ? ' lib-scene--side' : ''}" ${attrs}${open ? ' aria-labelledby="lib-h"' : ''}>
${media(t, open)}
<div class="lib-scene__text">${head}<p class="lib-scene__kick lib-label">${esc(kick)}</p><${nameTag} class="lib-scene__name"><a class="lib-scene__link" href="${t.url}">${words(t.title)}</a></${nameTag}><p class="lib-scene__line">${esc(t.promise)}</p><div class="lib-scene__row"><span class="lib-scene__go" aria-hidden="true">Open</span>${truth(t, 'span')}${also}</div></div>
</article>`;
}

export function shelves(data) {
  const open = data.tools.find((t) => t.featured === 1) || entries(data)[0];
  const out = [];
  for (const g of data.groups) {
    const list = entries(data).filter((t) => t.group === g.id);
    if (!list.length) continue;
    const scenes = [];
    for (const t of list) {
      scenes.push(scene(data, t, { open: t === open }));
      for (const c of data.tools.filter((x) => x.inside === t.slug && x.scene)) scenes.push(scene(data, c));
    }
    out.push(`<section class="lib-shelf" id="shelf-${g.id}" aria-label="${esc(g.name)}">${g.alias ? `<span id="${g.alias}"></span>` : ''}
${scenes.join('\n')}
</section>`);
  }
  return out.join('\n');
}

export function everything(data, { heading = 'h2', archiveLink = true } = {}) {
  const list = entries(data);
  const gname = Object.fromEntries(data.groups.map((g) => [g.id, g.short || g.name]));
  const insideOf = (t) => [...data.tools.filter((x) => x.inside === t.slug).map((x) => ({ label: x.title, url: x.url })), ...(t.also || [])].filter((a, i, arr) => arr.findIndex((b) => b.url === a.url) === i);
  // Real anchors still reach the first tool in a shelf when JavaScript is off.
  const linked = new Set();
  const rows = list.map((t, i) => {
    const anchor = linked.has(t.group) ? '' : ` id="shelf-${t.group}"`;
    linked.add(t.group);
    const also = insideOf(t);
    return `<li class="lib-row" data-row${anchor} data-rank="${i + 1}" data-group="${t.group}" data-text="${esc([t.title, t.promise, gname[t.group], ...(t.keywords || []), ...also.map((a) => a.label)].join(' '))}">${tile(t, i < 2)}<div class="lib-row__body"><p class="lib-row__folio lib-label"><span>${String(i + 1).padStart(2, '0')}</span><span>${esc(gname[t.group])}</span></p><h3 class="lib-row__name"><a href="${t.url}">${esc(t.title)}</a></h3><p class="lib-row__line">${esc(t.promise)}</p>${truth(t)}${also.length ? `<p class="lib-row__also"><span class="lib-sr">Also inside: </span>${also.map((a) => `<a href="${a.url}">${esc(a.label)}</a>`).join('')}</p>` : ''}</div></li>`;
  }).join('\n');
  const groups = data.groups.filter((g) => list.some((t) => t.group === g.id));
  const chips = [['all', 'All'], ...groups.map((g) => [g.id, g.short || g.name])].map(([id, label], i) => `<button class="lib-chip" type="button" data-filter="${id}" aria-pressed="${i === 0}">${esc(label)}</button>`).join('');
  return `<section class="lib-all" id="everything" aria-labelledby="everything-h" data-index data-layout="curated">
  <${heading} class="lib-all__h" id="everything-h">Explore the lab</${heading}>
  <p class="lib-all__p" data-count aria-live="polite">${list.length} tools</p>
  <div class="lib-all__tools">
    <label class="lib-search"><span class="lib-sr">Search the tools</span><input type="search" placeholder="Search for gardens, birds, tides…" autocomplete="off"></label>
    <div class="lib-filters" role="group" aria-label="Show">${chips}</div>
  </div>
  <ul class="lib-all__list" role="list">
${rows}
  </ul>
  <p class="lib-all__none" data-none hidden>No tool matches that. Clear the search or choose All.</p>
${archiveLink ? `  <p class="lib-all__more">Older and earlier versions are kept in the <a href="/catalogue/#archive">archive</a>.</p>` : ''}
</section>`;
}

export function archive(data) {
  const list = data.archive || [];
  if (!list.length) return '';
  return `<section class="lib-arch" id="archive" aria-labelledby="archive-h"><h2 id="archive-h">Archive</h2><p>Earlier versions and duplicates, kept as they were. The tools above are the ones to open.</p><ul role="list">${list.map((a) => `<li>${a.url ? `<a href="${a.url}">${esc(a.title)}</a>` : esc(a.title)}${a.note ? `<span>${esc(a.note)}</span>` : ''}</li>`).join('')}</ul></section>`;
}

const reliefCredit = '<p>Relief adapted from <a href="https://registry.opendata.aws/terrain-tiles/">Mapzen Terrain Tiles</a>. New Zealand terrain data © 2011 Crown copyright, Land Information New Zealand and the New Zealand Government. Global ETOPO1 terrain data from NOAA. GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain credits</a>.</p>';
const waterfrontCredit = '<p>Auckland waterfront photography adapted from <a href="https://data.linz.govt.nz/layer/121852-auckland-0075m-urban-aerial-photos-index-tiles-2024-2025/">Auckland 0.075 m Urban Aerial Photos (2024–2025)</a> via LINZ. Licensed by Auckland Council under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>';

export function close(data, credits = '') {
  const more = (data.more || []).map((m) => `<li><a href="${m.url}">${esc(m.label)}</a></li>`).join('');
  return `<footer class="lib-close">
  <div class="lib-close__in">
    <h2>What would you like your client to see?</h2>
    <p class="lib-close__p">Tell us about your plans or products and the choices you want to show.</p>
    <a class="lib-btn" href="https://www.assembl.co.nz/#ask">Discuss a project</a>
    <details class="lib-fold"><summary>Data sources</summary>${credits}<p>${data.sources || ''}</p></details>
    <details class="lib-fold"><summary>More from the lab</summary><ul role="list">${credits ? '<li><a href="https://www.assembl.co.nz/">assembl.co.nz</a></li>' : ''}${more}</ul></details>
  </div>
  <p class="lib-foot lib-label"><span>© 2026 assembl · <span lang="mi">Tāmaki Makaurau</span>, Aotearoa</span><span><a href="https://www.assembl.co.nz/work/">What we do</a><a href="https://www.assembl.co.nz/privacy/">Privacy</a><a href="https://www.assembl.co.nz/terms/">Terms</a></span></p>
</footer>`;
}

const head = ({ home = false, title, desc, canonical, preload = [] }) => `<!doctype html>
<html lang="en-NZ">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <!-- generated by tools/catalogue/library.mjs from catalogue/tools.json: do not edit by hand -->
  <script>
    function legacyLink() {
      if (location.pathname === '/' && /^#(tools|field-guides|archive|everything|(?:shelf|everything)-[a-z-]+)$/.test(location.hash))
        location.replace('/catalogue/' + location.search + location.hash);
      else if (location.hash === '#flight' || location.hash === '#lidar-about')
        location.replace('/tamaki-from-the-air/' + location.hash);
    }
    legacyLink();
    addEventListener('hashchange', legacyLink);
  </script>
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${canonical}">
  <meta name="theme-color" content="#FFFDFB">
  <link rel="icon" href="/site-v2/mark-a-32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="/site-v2/mark-a-180.png">
  <link rel="canonical" href="${canonical}">
${home ? `  <link rel="preload" as="font" type="font/woff" crossorigin href="/lab/v3/instrument.woff">` : `  <link rel="preload" as="font" type="font/woff" crossorigin href="/lab/v3/instrument.woff">
  <link rel="preload" as="font" type="font/woff2" crossorigin href="/lab/v3/plex-mono.woff2">
${preload.map((t) => `  <link rel="preload" as="image" fetchpriority="high" href="${t.poster}"${t.widths?.length ? ` imagesrcset="${lsrc(t)}" imagesizes="${t.side ? '64vw' : '100vw'}"` : ''} media="(min-aspect-ratio: 4/5)">`).join('\n')}`}
  <link rel="stylesheet" href="/lab/ui/assembl-lab.css">
  <link rel="stylesheet" href="/lab/ui/library.css?v=index8">
  <script type="importmap">
{"imports":${home
  ? '{"three":"/lab/v3/r187/three.mjs","three/addons/":"/lab/v3/r187/"}'
  : '{"three":"https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/"}'}}
</script>
  ${home ? `<link rel="stylesheet" href="/lab/ui/home.css?v=deck5">
  <script src="/lab/ui/home.js?v=deck5" defer></script>` : '<script src="/lab/ui/library.js?v=gallery3" defer></script>'}
</head>`;

export function homePage(data) {
  const open = data.tools.find((t) => t.slug === 'yacht') || entries(data)[0];
  const { tree, grids } = JSON.parse(readFileSync(join(ROOT, 'landing/meta.json'), 'utf8'));
  const span = (grids.ov.east - grids.ov.west) / 1000;
  const arrow = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17 17 3M4 3h13v13"/></svg>';
  const find = slug => data.tools.find(t=>t.slug===slug);
  // Inventory builds may contain none of the hand-curated Lab studios.
  // Keep their first tool and their complete native catalogue reachable.
  if (!find('yacht')) return `${head({title:'assembl lab',desc:data.description,canonical:'https://lab.assembl.co.nz/'})}
<body class="lib"><main class="lib-all">
  <h1><a class="studio-link" href="${esc(open.url)}">${esc(open.title)}</a></h1>
  <a href="/catalogue/">All tools</a>
</main></body></html>
`;
  const nativeGarden = find('garden').also.find(a=>a.label==='Native Garden Studio');
  const bloom = find('bloom');
  const houseViews = find('house')?.also || [];
  const summer = houseViews.find(t=>t.label==='Kiwi Summer')?.url || find('house')?.url || open.url;
  const coast = find('coastal-showroom')?.url || houseViews.find(t=>t.label==='Coastal house')?.url;
  const ocean = find('ocean');
  const reef = ocean?.also?.find(a=>a.label==='Moon jelly')?.url || ocean?.url || open.url;
  const picks = [
    ['bloom', 'Design', 'Walk from the falls to the meadow. Plant wildflowers and share your garden.'],
    ['garden-paint', 'Design', 'Brush in planting mixes and draw paths. Check the estimated cost.'],
    ['manu', 'Aotearoa', 'Turn a tūī in the light or compare the scale of eight native birds.'],
    ['fiordland', 'Aotearoa', 'Trace the glow of plankton on the water at Piopiotahi.'],
    ['ruaumoko', 'Aotearoa', 'Explore GeoNet earthquakes in section and compare their recorded depths.'],
    ['coastal-showroom', 'Spaces', 'Compare finishes and NZD allowances in Material Atelier. Export a selections schedule.'],
    ['pool', 'Design', 'Try a shape and lining, then compare material quantities.'],
    ['garden', 'Design', 'Place native plants, add a tūī and check selected NZD supply estimates.'],
    ['house', 'Spaces', 'Walk an illustrative model of the house in changing light.', '/architecture/house/?house=tent&view=exterior'],
    ['plan-drop', 'Spaces', 'Inspect a detailed example house. Best on a desktop with 3D graphics.', '/plan-studio/twins/drop/?example=1&tier=low'],
    ['roof-solar', 'Design', 'Move the sun across a timber pavilion roof.', '/roof-solar/?study=pavilion&studyHour=14&tier=low'],
    ['waitemata-tides', 'Aotearoa', 'See predicted Auckland tides and relative gauge changes when available.'],
    ['interior-lighting', 'Spaces', 'Balance simulated light across the joinery and hearth.'],
    ['waitomo', 'Aotearoa', 'Take an illustrated boat trip through a glow-worm cave.']
  ];
  const selected = picks.map(([slug,group,line,href],i)=>{
    const t=find(slug)
    if (!t) throw new Error('Studio missing from tool catalogue: '+slug)
    const title=esc(t.title.replace(/^Assembl /,''))
    const link=esc(href||t.url)
    const number=String(i+1).padStart(2,'0')
    return {
      row:`<div class="entry" data-kind="${group}" data-id="${slug}">
        <button hidden aria-label="Preview ${title}" aria-controls="preview-${slug}" aria-pressed="${i===0}"><span>${number}</span>${title}</button>
        <a href="${link}" aria-label="Open ${title}"><span>${title}</span>${arrow}</a></div>`,
      plate:`<a id="preview-${slug}" class="plate" href="${link}"${i?' hidden':''}>
        ${slug==='bloom' ? '<template id="garden-fallback"><img src="/bloom/walk-meadow.webp" width="1200" height="675" alt="Wildflowers at the meadow’s edge" decoding="async" loading="lazy"></template><noscript><img src="/bloom/walk-meadow.webp" width="1200" height="675" loading="lazy" alt="Wildflowers at the meadow’s edge"></noscript>' :
          picture(t,{alt:t.alt,sizes:'auto, (max-width:740px) 96vw, 58vw',portrait:false,low:true})}
        <div><span class="lib-label">${number} &nbsp; / &nbsp; ${group}${slug==='bloom'?' <span data-walk-label></span>':['cover','scene'].includes(t.label)?' · '+LABEL[t.label]:''}</span>
        <h3>${title} ${arrow}</h3><p>${esc(line)}</p></div></a>`
    }
  })
  const credits = reliefCredit + '<p>Yacht studio uses terrain adapted from <a href="https://github.com/katecoveny-svg/assembl_lab/blob/ca28e9198344269d9d9f5ccd9cf504160b21fba1/architecture/yacht/BAY.md">Northland LiDAR 2018–20</a> via Toitū Te Whenua LINZ, © Northland Regional Council, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Water and light are simulated.</p><p>Building outlines from <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> via OpenFreeMap and OpenMapTiles (ODbL). Roof elevations use the LINZ survey where available, with mapped or estimated heights elsewhere. Terrain beyond the survey uses LINZ 8 m DEM via AWS Terrain Tiles, © Regional Software Holdings Ltd (CC BY 4.0). Façades, foliage, landmarks, reflections and the ferry crossing are simulated.</p>';
  return `${head({ home: true, title: 'assembl lab | Working 3D tools you can open in your browser', desc: data.description, canonical: 'https://lab.assembl.co.nz/' })}
<body class="lib lib-home">
  <a class="lib-skip" href="/catalogue/">Skip to all tools</a>
<header class="lib-nav">
  <nav class="lib-nav__in" aria-label="Lab">
    <a class="lib-word" href="/" aria-label="assembl lab, home"><span class="lib-mark">assembl.</span><span class="lib-word__lab">lab</span></a>
    <a class="home-link" href="#yacht">Yacht</a>
    <a class="home-link" href="#studios">Studios</a>
    <a class="home-link" href="#auckland">LiDAR</a>
    <button class="motion" type="button" hidden>Pause motion</button>
    <a class="lib-btn" href="/catalogue/">All tools <span class="tool-total">${entries(data).length}</span> ${arrow}</a>
  </nav>
</header>
<main id="main">
  <div class="opening">
  <section class="chapter" id="yacht" aria-labelledby="boat-title">
    <div class="view" id="boat-view">
      <nav class="perspectives" aria-label="Yacht views">
        <a data-camera="Exterior" href="/architecture/yacht/?view=exterior&amp;time=sunset">Hull</a>
        <a data-camera="Helm" href="/architecture/yacht/?view=helm&amp;palette=soundings&amp;time=sunset">Helm</a>
        <a data-camera="Saloon" href="/architecture/yacht/?view=saloon&amp;palette=soundings&amp;time=sunset">Saloon</a>
        <a data-camera="Upper table" href="/architecture/yacht/?view=upper%20table&amp;palette=soundings&amp;time=sunset">Flybridge</a>
      </nav>
      <div class="hull-orbit" role="slider" tabindex="0" aria-label="Rotate the yacht" aria-valuemin="-20" aria-valuemax="46" aria-valuenow="0" hidden></div>
      <button class="expand-yacht" type="button" aria-pressed="false" aria-controls="boat-view" hidden><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 3H3v4m10-4h4v4M3 13v4h4m6 0h4v-4"/></svg><span>Expand</span></button>
      <a class="step-in" href="${esc(open.url)}" aria-label="Open Yacht studio">Step aboard ${arrow}</a>
      ${open.slug === 'yacht' ? `<template id="boat-fallback"><picture>
        <source media="(max-width:540px) and (orientation:portrait)" srcset="/lab/ui/swell-phone.jpg" width="1080" height="1160">
        <img src="/lab/ui/swell.jpg" srcset="/lab/ui/swell.jpg 1600w" sizes="(max-width:850px) 100vw, 67vw" width="1600" height="1250" fetchpriority="high" alt="Sport cruiser in the Bay of Islands">
      </picture></template><noscript><img src="/lab/ui/swell.jpg" width="1600" height="1250" alt="Yacht at sunset. Enable JavaScript for the 3D view."></noscript>` : picture(open, {eager:true})}
    </div>
    <div class="deck">
      <div>
        <p class="lib-label"><span>Simulation</span> <span lang="mi">Pēwhairangi</span> · Bay of Islands</p>
        <h1 id="boat-title"><a class="studio-link" href="${open.url}">${esc(open.title)}${arrow}</a></h1>
      </div>
      <div class="light" role="group" aria-label="Simulated light" hidden>
        ${['Afternoon','Sunset','Blue hour'].map((name) => `<button type="button" aria-pressed="${name === 'Sunset'}">${name}</button>`).join('')}
      </div>
      <a class="next" href="#studios">More studios ${arrow}</a>
    </div>
  </section>
  <div class="highlights">
    <a class="feature" data-preview="ocean" href="${esc(reef)}">
      ${picture(ocean,{sizes:'(max-width:850px) 50vw, 34vw',portrait:false,low:true})}
      <div><small>Hauraki Gulf · Reef simulation</small><strong>Ocean Studio ${arrow}</strong><span>Follow a moon jelly or inspect a fish</span></div>
    </a>
    <a class="feature" data-preview="materials" href="${esc(coast)}">
      <img src="/showrooms/coastal-house/specification/b-2-1.webp" width="1440" height="900" alt="Kitchen island, oak cabinetry and pendant lights in the Coastal House example" loading="lazy" decoding="async" fetchpriority="low">
      <div><small>Coastal House · Specification Studio</small><strong>Finishes ${arrow}</strong><span>Compare timber, stone and upholstery</span></div>
    </a>
  </div>
  </div>
  <div class="shortcuts">
    <nav class="studios" aria-label="Open a studio">
      <a href="/showrooms/grounds/" title="Design a garden, pool and pavilion from a brief and budget">Grounds ${arrow}</a>
      <a href="${esc(bloom.url)}">Garden Bloom ${arrow}</a>
      <a href="${esc(nativeGarden.url)}">${esc(nativeGarden.label)} ${arrow}</a>
      <a href="#studios">Explore studios ↓</a>
      <a href="#auckland">Auckland LiDAR ↓</a>
    </nav>
    <details class="scene-index">
      <summary>Scene index</summary>
      <nav class="moments" aria-label="Open a scene">
        <a href="/showrooms/grounds/" title="Design a garden, pool and pavilion from a brief and budget">Grounds · Garden, pool &amp; pavilion ${arrow}</a>
        <a href="/showrooms/summer/?scene=pool">Palm Springs · Walk the house ${arrow}</a>
        <a href="/showrooms/summer/?scene=launch">Wānaka · At the jetty ${arrow}</a>
        <a href="/showrooms/coastal-pavilion/">Coastal pavilion ${arrow}</a>
        <a href="/auckland/fireworks/?chapter=1">Waitematā fireworks ${arrow}</a>
        <a href="${esc(nativeGarden.url)}">${esc(nativeGarden.label)} ${arrow}</a>
        <a href="${esc(find('garden-paint').url)}">Landscape Paint Studio ${arrow}</a>
        <a href="${esc(bloom.url)}">Garden Bloom ${arrow}</a>
        <a href="/manu/">Manu · Native birds ${arrow}</a>
        <a href="/showrooms/studies/?scene=seasons">Backyard Seasons ${arrow}</a>
        <a href="/showrooms/studies/?scene=build">Before You Build ${arrow}</a>
        <a href="/architecture/yacht/?view=helm&amp;time=sunset">Fit out a helm ${arrow}</a>
        <a href="${esc(summer)}">Kiwi Summer ${arrow}</a>
        <a href="${esc(summer)}&amp;view=kitchen">Outdoor kitchen ${arrow}</a>
        <a href="${esc(summer)}&amp;weather=rain&amp;view=pool">Rain on the pool ${arrow}</a>
        <a href="/ocean/?mode=reef&amp;fish=maomao&amp;zoom=1.33">Blue maomao ${arrow}</a>
        <a href="/nz-planting-studio/garden-pool/?view=pool&amp;paint=Pool">Paint the pool ${arrow}</a>
        <a href="/nz-planting-studio/garden-pool/?view=garden&amp;paint=Sizes">Pool sizes and estimates ${arrow}</a>
        <a href="/nz-planting-studio/garden-pool/?paint=Wildlife">Add a tūī ${arrow}</a>
        <a href="/nz-planting-studio/garden-pool/?view=plan">Garden plan ${arrow}</a>
        <a href="/waitemata-tides/">Waitematā Tides ${arrow}</a>
        <a href="/architecture/yacht/?view=upper%20table&amp;time=dusk">Flybridge at dusk ${arrow}</a>
        <a href="/ocean/?mode=shore">Shore study ${arrow}</a>
        <a href="/architecture/yacht/?view=saloon">Yacht saloon ${arrow}</a>
        <a href="#auckland">Fly over Auckland ↓</a>
      </nav>
    </details>
  </div>
  <section id="studios" aria-labelledby="studio-label">
    <div class="shelf-title"><div><p class="lib-label">Interactive studies · Aotearoa</p><h2 id="studio-label">Explore the Lab</h2></div>
    <div class="choose" role="group" aria-label="Filter studios" hidden>
      ${['All','Spaces','Design','Aotearoa'].map(s=>`<button aria-pressed="${s==='All'}">${s}</button>`).join('')}
    </div></div>
    <div class="collection">
      <div class="plates">${selected.map(s=>s.plate).join('\n')}
        <button class="garden-open" type="button" hidden aria-haspopup="dialog"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 3H3v4m10-4h4v4M3 13v4h4m6 0h4v-4"/></svg>Walk in 3D</button>
      </div>
      <div class="entries">${selected.map(s=>s.row).join('\n')}</div>
    </div>
    <a class="full-list" href="/catalogue/#everything">Browse all ${entries(data).length} tools ${arrow}</a>
  </section>
  <dialog class="garden-live" aria-label="Garden Bloom walk">
    <div class="garden-head">
      <a href="${esc(bloom.url)}">Garden Bloom ${arrow}</a>
      <button type="button" class="garden-motion" hidden>Pause</button>
      <button type="button" class="garden-close" autofocus>Close</button>
    </div>
    <div class="garden-foot">
      <span role="status"></span>
      <div class="garden-stops" role="group" aria-label="Garden viewpoints" hidden>
        ${[['overview','Overview'],['falls','Falls'],['water','Waterline'],['meadow','Meadow']].map(([id,label])=>`<button type="button" data-stop="${id}" aria-pressed="${id==='overview'}">${label}</button>`).join('')}
      </div>
      <a href="${esc(bloom.url)}?view=paint">Paint your garden ${arrow}</a>
    </div>
  </dialog>
  <section class="chapter" id="auckland" aria-labelledby="air-title">
    <div class="view" id="air-view">
      <div class="flight-controls" hidden>
        <button class="play-flight" type="button">Fly route</button>
        <button class="tint" type="button" aria-pressed="false">Height tint</button>
        <div class="turn" role="group" aria-label="Orbit the view">
          <button type="button" aria-label="Rotate left" data-angle="-12">←</button>
          <button type="button" aria-label="Recentre" data-angle="0">◎</button>
          <button type="button" aria-label="Rotate right" data-angle="12">→</button>
        </div>
      </div>
      <span class="height-key" hidden>0 <i></i> 230+ m · NZVD2016</span>
      <picture>
        <source media="(max-width: 759px), (max-width: 1152px) and (orientation: portrait)" srcset="/landing/still-tall.webp 780w, /lab/ui/survey-phone.webp 2304w" sizes="max(100vw, calc(75vh - 176px))">
        <img src="/landing/still-wide.webp" srcset="/landing/still-wide.webp 1600w, /lab/ui/survey.webp 3840w" sizes="max(100vw, calc(180vh - 380px))" width="1600" height="900" loading="lazy" fetchpriority="low" alt="Central Auckland and the wharves from the Waitematā, rendered from LINZ survey heights">
      </picture>
      <img hidden src="/landing/pulse.webp" srcset="/landing/pulse.webp 720w, /lab/ui/tree.webp 2880w" sizes="min(100vw, 130vh, 1440px)" width="720" height="450" loading="lazy" fetchpriority="low" alt="LiDAR returns at the crown and ground of one tree in Auckland Domain">
      <small>Toitū Te Whenua LINZ · LiDAR 2024 · Aerial photos 2024–25 · CC BY 4.0 · © OpenStreetMap contributors</small>
    </div>
    <div class="deck">
      <div>
        <p class="lib-label"><span>Survey</span> <span lang="mi">Tāmaki Makaurau</span> · LiDAR</p>
        <h2 id="air-title"><a href="/tamaki-from-the-air/">Auckland from the air${arrow}</a></h2>
      </div>
      <div class="path" hidden>
        <input type="range" min="0" max="100" value="0" aria-label="Flight from the Waitematā to one tree in Auckland Domain" hidden>
        <div role="group" aria-label="Flight stops">
          <button type="button" data-stop="0" aria-pressed="true">Harbour</button>
          <button type="button" data-stop="46" aria-pressed="false" hidden>Domain</button>
          <button type="button" data-stop="100" aria-pressed="false">One tree</button>
        </div>
      </div>
      <div class="notes">
        <p role="status" aria-atomic="true" data-note>The survey spans ${span} km east to west. Compare the waterfront with one tree in Auckland Domain.</p>
        <span hidden data-domain>Above Auckland Domain, switch on Height tint to compare the museum roof with the surrounding canopy.</span>
        <span hidden data-tree>One tree in Auckland Domain stands ${tree.height} m tall. Its crown is ${tree.top} m above the survey datum and the ground is ${tree.ground} m.</span>
        <a href="/tamaki-from-the-air/#lidar-about">How LiDAR works ${arrow}</a>
      </div>
    </div>
  </section>
  <a class="directory" href="/catalogue/">All tools <span class="lib-label">${entries(data).length} tools + archive</span>${arrow}</a>
  <noscript><p><a href="/tamaki-from-the-air/#flight">Open the flight</a> · <a href="/tamaki-from-the-air/#lidar-about">What is LiDAR?</a></p></noscript>
</main>
${close(data, credits)}
</body>
</html>
`;
}

export function cataloguePage(data) {
  return `${head({ title: 'Everything in the assembl lab, and the archive', desc: 'Every tool in the assembl lab in one searchable list, and the archive of earlier versions.', canonical: 'https://lab.assembl.co.nz/catalogue/' })}
<body class="lib">
  <a class="lib-skip" href="#everything">Skip to the list</a>
${nav(data, { here: 'catalogue' })}
<main id="main">
${everything(data, { heading: 'h1', archiveLink: false })}
${archive(data)}
</main>
${close(data, reliefCredit + waterfrontCredit)}
</body>
</html>
`;
}

export const readData = (root = ROOT) => JSON.parse(readFileSync(join(root, 'catalogue', 'tools.json'), 'utf8'));

export function writePages(root = ROOT, out = root, data = readData(root)) {
  writeFileSync(join(out, 'index.html'), homePage(data));
  writeFileSync(join(out, 'catalogue', 'index.html'), cataloguePage(data));
}

// ── checks ──────────────────────────────────────────────────────────────────────────────────────────────────
let TRACKED = null;
function inRepo(root, rel) {
  if (existsSync(join(root, rel)) && statSync(join(root, rel)).isFile()) return true;
  // sparse checkouts: ask git what is committed
  if (!TRACKED) {
    try { TRACKED = new Set(execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 256 << 20 }).toString().split('\0')); } catch { TRACKED = new Set(); }
  }
  return TRACKED.has(rel);
}
/** Does a lab-relative url resolve to a file, as Cloudflare Pages would serve it? */
export function resolves(root, url) {
  const p = decodeURIComponent(new URL(url, 'https://lab.local').pathname).replace(/^\//, '');
  const c = p === '' ? ['index.html'] : p.endsWith('/') ? [p + 'index.html'] : [p, p + '.html', p + '/index.html'];
  return c.some((rel) => inRepo(root, rel));
}

export function check(root = ROOT) {
  const data = readData(root);
  const errs = [];
  const ids = new Set(data.groups.map((g) => g.id));
  const seen = new Set();
  for (const t of data.tools) {
    if (seen.has(t.slug)) errs.push(`${t.slug}: listed twice`);
    seen.add(t.slug);
    if (seen.has('url:' + t.url)) errs.push(`${t.slug}: url listed twice (${t.url})`);
    seen.add('url:' + t.url);
    if (!ids.has(t.group)) errs.push(`${t.slug}: unknown shelf ${t.group}`);
    if (t.label && !LABEL[t.label]) errs.push(`${t.slug}: unknown label ${t.label}`);
    if (t.inside && !data.tools.some((x) => x.slug === t.inside)) errs.push(`${t.slug}: inside unknown ${t.inside}`);
    if (t.phone_url && !resolves(root, t.phone_url)) errs.push(`${t.slug}: phone link does not resolve: ${t.phone_url}`);
    if (!t.promise) errs.push(`${t.slug}: no one-line description`);
    if (t.compact && !inRepo(root, t.compact.slice(1))) errs.push(`${t.slug}: compact poster missing ${t.compact}`);
    if (!t.poster) errs.push(`${t.slug}: no poster`);
    else if (!inRepo(root, t.poster.slice(1))) errs.push(`${t.slug}: poster missing ${t.poster}`);
    if (!t.alt) errs.push(`${t.slug}: poster has no alt text`);
    for (const w of t.widths || []) if (!inRepo(root, W(t, w).slice(1))) errs.push(`${t.slug}: missing ${W(t, w)}`);
    for (const w of t.pwidths || []) if (!inRepo(root, W(t, 'p' + w).slice(1))) errs.push(`${t.slug}: missing ${W(t, 'p' + w)}`);
    if (t.loop) for (const k of ['mp4', 'webm']) if (t.loop[k] && !inRepo(root, t.loop[k].slice(1))) errs.push(`${t.slug}: loop missing ${t.loop[k]}`);
    for (const s of t.stills || []) if (!inRepo(root, s.slice(1))) errs.push(`${t.slug}: still missing ${s}`);
    if (!resolves(root, t.url)) errs.push(`${t.slug}: link does not resolve in the repo: ${t.url}`);
    for (const a of t.also || []) if (!resolves(root, a.url)) errs.push(`${t.slug}: extra link does not resolve: ${a.url}`);
  }
  for (const m of data.more || []) if (m.url.startsWith('/') && !resolves(root, m.url)) errs.push(`more: ${m.url} does not resolve`);
  for (const a of data.archive || []) if (a.url && !resolves(root, a.url)) errs.push(`archive: ${a.url} does not resolve`);
  const want = { 'index.html': homePage(data), 'catalogue/index.html': cataloguePage(data) };
  for (const [f, html] of Object.entries(want)) {
    const have = existsSync(join(root, f)) ? readFileSync(join(root, f), 'utf8') : '';
    if (have !== html) errs.push(`${f} is not what tools/catalogue/library.mjs writes from tools.json (run: node tools/catalogue/library.mjs)`);
  }
  return errs;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const errs = check();
    if (errs.length) { console.error(errs.map((e) => '✗ ' + e).join('\n')); process.exit(1); }
    console.log(`library ok: ${entries(readData()).length} tools, both pages current, every poster, loop and link present`);
  } else {
    writePages();
    console.log('wrote index.html and catalogue/index.html from catalogue/tools.json');
  }
}

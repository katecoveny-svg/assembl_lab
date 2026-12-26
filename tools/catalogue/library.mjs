#!/usr/bin/env node
// The lab library: writes the full index (/catalogue/index.html) entirely from the one list, catalogue/tools.json.
// Edit tools.json (or this file), then run it. The lab home (/index.html) is written by hand and left alone; --check
// still follows its links.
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

const serviceBriefs = () => `<section id="services" class="lab-contact">
      <h2>What would you like to build?</h2>
      <a class="lib-btn" href="/brief/">Start a project</a>
      <a href="/catalogue/">All tools</a>
    </section>`;

export function close(data, credits = '', homeArrow = '') {
  const more = (homeArrow ? [] : data.more || []).map((m) => `<li><a href="${m.url}">${esc(m.label)}</a></li>`).join('');
  return `<footer class="lib-close">
  <div class="lib-close__in">
${homeArrow ? serviceBriefs(homeArrow) : `    <h2>What would you like your client to see?</h2>
    <p class="lib-close__p">Tell us about your plans or products and the choices you want to show.</p>
    <a class="lib-btn" href="https://www.assembl.co.nz/#ask">Discuss a project</a>`}
    <details class="lib-fold"><summary>Data sources</summary>${credits}<p>${data.sources || ''}</p></details>
    <details class="lib-fold"><summary>More from the lab</summary><ul role="list">${credits ? '<li><a href="https://www.assembl.co.nz/">assembl.co.nz</a></li>' : ''}${more}</ul></details>
  </div>
  <p class="lib-foot lib-label"><span>© 2026 assembl · <span lang="mi">Tāmaki Makaurau</span>, Aotearoa</span><span><a href="https://www.assembl.co.nz/work/">${homeArrow ? 'AI + 3D for business' : 'What we do'}</a><a href="https://www.assembl.co.nz/privacy/">Privacy</a><a href="https://www.assembl.co.nz/terms/">Terms</a></span></p>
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
  <meta name="theme-color" content="#f9f6f2">
  <link rel="icon" href="/site-v2/mark-a-32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="/site-v2/mark-a-180.png">
  <link rel="canonical" href="${canonical}">
${home ? `  <link rel="preload" as="font" type="font/woff" crossorigin href="/lab/v3/instrument.woff">` : `  <link rel="preload" as="font" type="font/woff" crossorigin href="/lab/v3/instrument.woff">
  <link rel="preload" as="font" type="font/woff2" crossorigin href="/lab/v3/plex-mono.woff2">
${preload.map((t) => `  <link rel="preload" as="image" fetchpriority="high" href="${t.poster}"${t.widths?.length ? ` imagesrcset="${lsrc(t)}" imagesizes="${t.side ? '64vw' : '100vw'}"` : ''} media="(min-aspect-ratio: 4/5)">`).join('\n')}`}
  <link rel="stylesheet" href="/lab/ui/assembl-lab.css">
  <link rel="stylesheet" href="/lab/ui/library.css?v=index9">
  <script type="importmap">
{"imports":${home
  ? '{"three":"/lab/v3/r187/three.mjs","three/addons/":"/lab/v3/r187/"}'
  : '{"three":"https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/"}'}}
</script>
  ${home ? `<link rel="stylesheet" href="/lab/ui/home.css?v=lab-clean10">
  <script src="/lab/ui/home.js?v=aboard11" defer></script>` : '<script src="/lab/ui/library.js?v=gallery3" defer></script>'}
</head>`;

export function homePage(data) {
  // The lab home is written by hand. Only an inventory build without the studios gets this small stand-in.
  if (data.tools.some((t) => t.slug === 'yacht')) return readFileSync(join(ROOT, 'index.html'), 'utf8');
  const first = entries(data)[0];
  return `${head({title:'assembl lab',desc:data.description,canonical:'https://lab.assembl.co.nz/'})}
<body class="lib"><main class="lib-all">
  <h1><a class="studio-link" href="${esc(first.url)}">${esc(first.title)}</a></h1>
  <a href="/catalogue/">All tools</a>
</main></body></html>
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

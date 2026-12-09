#!/usr/bin/env node
// Builds the lab catalogue: ONE shared tool list (catalogue/tools.json, served) from the tool inventory, the stills
// for it (catalogue/shots/*.webp), and the static copy of the catalogue inside the lab home (index.html, between the
// catalogue marker comments) so the page is complete without script.
//
//   node tools/catalogue/build.mjs <inventory catalogue.json> [--shots <dir>] [--root <repo>] [--out <dir>] [--overrides <file>] [--no-images]
//   node tools/catalogue/build.mjs --pages-only     refill index.html and catalogue/index.html from the committed tools.json
//
// The inventory says what exists (path, group, role, live status, offline class, screenshot). Curation (names,
// one-line promises, flagships, exclusions with reasons, cleaner renders) lives in tools/catalogue/overrides.json.
// Safe to re-run: stills are re-encoded only when their source changes, and stills no longer used are removed.
// Plain Node, no packages. Encodes WebP with whatever is installed: ImageMagick (magick/convert), cwebp or ffmpeg.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, mkdtempSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const EXCLUDED_ROLES = new Set(['superseded', 'duplicate', 'stub', 'internal', 'legal']);
const STILL_WIDTH = 800;
const STILL_MAX_BYTES = 100 * 1024;
// a screenshot that encodes this small for its size (bytes per pixel) is an empty page, a scene that never drew;
// it gets the type plate instead (an 800 x 514 still under ~4 KB)
const STILL_BLANK_BPP = 0.01;
const HERO_SLUGS = ['paint-studio__combined', 'waitomo-glowworm-caves', 'manu'];

export function parseArgs(argv) {
  const a = { inventory: null, shots: null, root: resolve(HERE, '..', '..'), images: true, out: null, overrides: join(HERE, 'overrides.json') };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--shots') a.shots = argv[++i];
    else if (v === '--root') a.root = resolve(argv[++i]);
    else if (v === '--out') a.out = resolve(argv[++i]);
    else if (v === '--no-images') a.images = false;
    else if (v === '--overrides') a.overrides = resolve(argv[++i]);
    else if (!a.inventory) a.inventory = v;
  }
  if (!a.inventory) throw new Error('usage: node tools/catalogue/build.mjs <inventory catalogue.json> [--shots dir] [--root repo] [--out dir] [--overrides file] [--no-images]');
  a.inventory = resolve(a.inventory);
  a.shots = a.shots ? resolve(a.shots) : join(dirname(a.inventory), 'shots');
  a.out = a.out || a.root;
  return a;
}

// /manu/tui/ from manu/tui/index.html; /nz-planting-studio/photo from nz-planting-studio/photo.html (Cloudflare
// Pages serves pages without .html and redirects the .html address)
export function urlFor(path) {
  if (path === 'index.html') return '/';
  if (path.endsWith('/index.html')) return '/' + path.slice(0, -'index.html'.length);
  return '/' + path.replace(/\.html$/, '');
}
export const slugFor = (path) => path.replace(/\/index\.html$/, '').replace(/\.html$/, '').replace(/\//g, '__') || 'index';

const cleanTitle = (t) => String(t || '').replace(/^assembl\.?\s*[—–-]\s*/i, '').replace(/\s*[·|]\s*assembl\.?( lab)?.*$/i, '').trim();

/** Decide what is listed. Returns { tools, excluded, uncurated } with tools in display order. */
export function select(inventory, overrides) {
  const groups = overrides.groups;
  const groupOf = (name) => groups.find((g) => g.from.includes(name))?.id || 'other';
  const order = Object.keys(overrides.tools);
  const entries = [...inventory];
  // tools curated here that the inventory has not caught up with yet (new on main)
  for (const [path, o] of Object.entries(overrides.tools)) {
    if (o.add && !entries.some((e) => e.path === path)) entries.push({ path, group: null, groupId: o.add.group, role: 'keep', live_status: 200, offline_class: o.add.offline_class || 'needs-network', title: o.title, description: o.promise, added: true });
  }
  const tools = [], excluded = [], uncurated = [], archive = [];
  for (const e of entries) {
    const o = overrides.tools[e.path] || {};
    const gid = o.group || e.groupId || groupOf(e.group);
    let why = null;
    if (o.exclude) why = o.exclude;
    else if (e.path.startsWith('agency-home/')) why = 'agency homepage files (served on www.assembl.co.nz)';
    else if (/^Study/.test(e.group || '') && e.path !== 'study/index.html') why = 'inside the Study app (listed once as the app)';
    else if (EXCLUDED_ROLES.has(e.role) && !o.include) why = `role: ${e.role}`;
    else if (Number(e.live_status) !== 200) why = `live status ${e.live_status}`;
    if (why) { excluded.push({ path: e.path, reason: why }); continue; }
    if (!overrides.tools[e.path]) uncurated.push(e.path);
    const g = groups.find((x) => x.id === gid);
    // kept reachable but off the listings until upgraded: one collapsed Archive list on /catalogue/
    if (o.archive) { archive.push({ title: o.title || cleanTitle(e.title), url: urlFor(e.path), was: e.group || gid, status: o.status || g?.status || 'prototype' }); continue; }
    tools.push({
      path: e.path,
      slug: e.slug || slugFor(e.path),
      title: o.title || cleanTitle(e.title),
      promise: o.promise || String(e.description || '').split(/(?<=\.)\s/)[0],
      group: gid,
      url: urlFor(e.path),
      status: o.status || g?.status || 'prototype',
      network: ['single-file', 'bundleable'].includes(e.offline_class) ? 'works-offline' : 'needs-network',
      flagship: o.flagship ?? false,
      also: (o.also || []).map((a) => ({ label: a.label, url: urlFor(a.path) })),
      _still: o.still === false ? { none: true } : { repo: o.still || null, fallback: o.still_fallback || null, shot: e.shot || null },
      still_fit: o.fit || 'cover',
    });
  }
  const gi = (t) => groups.findIndex((g) => g.id === t.group);
  const oi = (t) => { const i = order.indexOf(t.path); return i < 0 ? 1e6 : i; };
  tools.sort((a, b) => gi(a) - gi(b) || Number(b.flagship) - Number(a.flagship) || oi(a) - oi(b) || a.title.localeCompare(b.title));
  return { tools, excluded, uncurated, archive };
}

// ── images ──────────────────────────────────────────────────────────────────────────────────────────────────────
const has = (cmd) => spawnSync(cmd, ['-version'], { stdio: 'ignore' }).status === 0 || spawnSync(cmd, ['--version'], { stdio: 'ignore' }).status === 0;
let ENCODER;
const TMP = [];
function encoder() {
  if (ENCODER !== undefined) return ENCODER;
  ENCODER = has('magick') ? 'magick' : has('convert') ? 'convert' : spawnSync('cwebp', ['-version'], { stdio: 'ignore' }).status === 0 ? 'cwebp' : has('ffmpeg') ? 'ffmpeg' : null;
  return ENCODER;
}
function encode(src, out, q) {
  const enc = encoder();
  if (!enc) throw new Error('no WebP encoder found (install ImageMagick, cwebp or ffmpeg)');
  const args = {
    magick: [src, '-resize', `${STILL_WIDTH}x>`, '-strip', '-quality', String(q), '-define', 'webp:method=6', out],
    convert: [src, '-resize', `${STILL_WIDTH}x>`, '-strip', '-quality', String(q), '-define', 'webp:method=6', out],
    cwebp: ['-quiet', '-resize', String(STILL_WIDTH), '0', '-q', String(q), '-m', '6', src, '-o', out],
    ffmpeg: ['-loglevel', 'error', '-y', '-i', src, '-vf', `scale='min(${STILL_WIDTH},iw)':-2`, '-quality', String(q), out],
  }[enc];
  execFileSync(enc, args, { stdio: ['ignore', 'ignore', 'pipe'] });
}
// width and height straight from the WebP header (VP8, VP8L or VP8X)
export function webpSize(file) {
  const b = readFileSync(file);
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return { w: 1 + (n & 0x3fff), h: 1 + ((n >> 14) & 0x3fff) }; }
  if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  throw new Error('not a WebP: ' + file);
}

/** The still source for one tool: a curated repo render, else the inventory screenshot, else a fallback render. */
export function stillSource(t, a) {
  const s = t._still;
  if (s.none) return null;
  const repoFile = (p) => {
    if (!p) return null;
    if (isAbsolute(p)) return existsSync(p) ? p : null;
    const f = join(a.root, p);
    if (existsSync(f)) return f;
    // sparse checkouts: read the file from git
    try {
      const dir = mkdtempSync(join(tmpdir(), 'cat-'));
      TMP.push(dir);
      const tmp = join(dir, basename(p));
      writeFileSync(tmp, execFileSync('git', ['show', `HEAD:${p}`], { cwd: a.root, maxBuffer: 64 << 20 }));
      return tmp;
    } catch { return null; }
  };
  const shot = () => {
    const cands = [s.shot, ...['jpg', 'png', 'webp'].map((x) => join(a.shots, `${t.slug}.${x}`))].filter(Boolean);
    return cands.find((f) => existsSync(f)) || null;
  };
  return repoFile(s.repo) || shot() || repoFile(s.fallback);
}

function stills(tools, a, log) {
  const dir = join(a.out, 'catalogue', 'shots');
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(a.out, 'tools', 'catalogue'), { recursive: true });
  const manifestFile = join(a.out, 'tools', 'catalogue', 'shots-manifest.json');
  const manifest = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {};
  const next = {};
  for (const t of tools) {
    const src = stillSource(t, a);
    if (!src) { log.missing.push(t.slug); continue; }
    const out = join(dir, `${t.slug}.webp`);
    const key = createHash('sha1').update(readFileSync(src)).digest('hex');
    if (manifest[t.slug] === 'blank:' + key) { next[t.slug] = manifest[t.slug]; log.blank.push(t.slug); continue; }
    if (!(manifest[t.slug] === key && existsSync(out))) {
      let q = 76;
      encode(src, out, q);
      while (statSync(out).size > STILL_MAX_BYTES && q > 30) { q -= 8; encode(src, out, q); }
      log.encoded++;
    }
    next[t.slug] = key;
    const dims = webpSize(out);
    if (statSync(out).size < STILL_BLANK_BPP * dims.w * dims.h) { next[t.slug] = 'blank:' + key; log.blank.push(t.slug); continue; }
    const { w, h } = webpSize(out);
    Object.assign(t, { still: `/catalogue/shots/${t.slug}.webp`, still_w: w, still_h: h });
    t.still_alt = t.still_fit === 'contain' ? `${t.title}, the 3D model` : `${t.title} open in the browser`;
  }
  for (const f of readdirSync(dir)) if (f.endsWith('.webp') && (!next[f.slice(0, -5)] || log.blank.includes(f.slice(0, -5)))) { rmSync(join(dir, f)); log.removed.push(f); }
  writeFileSync(manifestFile, JSON.stringify(next, null, 1) + '\n');
  for (const d of TMP.splice(0)) rmSync(d, { recursive: true, force: true });
}

function between(html, name, content) {
  const re = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!re.test(html)) throw new Error(`index.html has no <!-- ${name}:start --> … <!-- ${name}:end --> markers`);
  return html.replace(re, `$1\n${content}\n$2`);
}


/** Write the static copies of the list into the lab home (/) and the catalogue page (/catalogue/). */
export async function writePages(root, outDir, data) {
  const out = data.tools, a = { root, out: outDir };
  // the static copies of the list: the lab home (/) carries the editorial index under the LiDAR flight (index markers);
  // the catalogue page (/catalogue/) carries the cards (catalogue, chips, count and hero markers). A page that still has
  // the older card markers at the root is filled the old way.
  const R = await import(pathToFileURL(join(a.root, 'catalogue', 'render.mjs')).href);
  const cards = (html) => {
    html = between(html, 'catalogue', R.catalogue(data));
    html = between(html, 'chips', R.jumps(data));
    html = between(html, 'count', String(out.length));
    const hero = HERO_SLUGS.map((s) => out.find((t) => t.slug === s && t.still)).filter(Boolean);
    return between(html, 'hero', hero.map((t, i) => `<a class="hero__plate hero__plate--${i + 1}" href="${t.url}" data-drift="${[0.06, -0.04, 0.1][i]}"><img src="${t.still}" width="${t.still_w}" height="${t.still_h}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" alt="${t.still_alt}"></a>`.replace('</a>', `<span>${t.title}</span></a>`)).join('\n'));
  };
  const indexFile = join(a.out, 'index.html');
  if (existsSync(indexFile)) {
    let html = readFileSync(indexFile, 'utf8');
    if (html.includes('<!-- index:start -->')) {
      html = between(html, 'index', R.editorial(data));
      if (html.includes('<!-- highlights:start -->')) html = between(html, 'highlights', R.highlights(data));
      if (html.includes('<!-- count:start -->')) html = between(html, 'count', String(out.length));
    } else html = cards(html);
    writeFileSync(indexFile, html);
  }
  const catFile = join(a.out, 'catalogue', 'index.html');
  if (existsSync(catFile)) {
    const html = readFileSync(catFile, 'utf8');
    if (html.includes('<!-- catalogue:start -->')) {
      let h = cards(html);
      if (h.includes('<!-- archive:start -->')) h = between(h, 'archive', R.archive(data));
      writeFileSync(catFile, h);
    }
  }

}

export async function build(argv) {
  const a = parseArgs(argv);
  const inventory = JSON.parse(readFileSync(a.inventory, 'utf8'));
  const overrides = JSON.parse(readFileSync(a.overrides, 'utf8'));
  const { tools, excluded, uncurated, archive } = select(inventory, overrides);
  const log = { encoded: 0, removed: [], missing: [], blank: [] };
  if (a.images) stills(tools, a, log);
  else for (const t of tools) {
    const f = join(a.out, 'catalogue', 'shots', `${t.slug}.webp`);
    if (existsSync(f)) { const { w, h } = webpSize(f); Object.assign(t, { still: `/catalogue/shots/${t.slug}.webp`, still_w: w, still_h: h, still_alt: `${t.title} open in the browser` }); }
  }
  const out = tools.map(({ _still, path, ...t }) => ({ ...t, still: t.still || null }));
  const data = {
    about: 'The one list of public assembl lab tools. Built by tools/catalogue/build.mjs from the tool inventory and tools/catalogue/overrides.json. Do not edit by hand.',
    generated: new Date().toISOString().slice(0, 10),
    status: { live: 'Ready to use, on real data or your own input', prototype: 'Working, still being shaped', simulation: 'A model with fictional or example data', concept: 'An imagined design, not a real place or product' },
    groups: overrides.groups.map(({ id, name, lede, alias }) => ({ id, name, lede, ...(alias ? { alias } : {}) })),
    tools: out,
    archive,
  };
  mkdirSync(join(a.out, 'catalogue'), { recursive: true });
  writeFileSync(join(a.out, 'catalogue', 'tools.json'), JSON.stringify(data, null, 1) + '\n');
  // what stays off the front page, and why (tools/ is not deployed)
  mkdirSync(join(a.out, 'tools', 'catalogue'), { recursive: true });
  writeFileSync(join(a.out, 'tools', 'catalogue', 'excluded.json'), JSON.stringify({ generated: data.generated, excluded: excluded.sort((x, y) => x.path.localeCompare(y.path)) }, null, 1) + '\n');

  await writePages(a.root, a.out, data);

  const per = {};
  for (const t of out) per[t.group] = (per[t.group] || 0) + 1;
  const why = {};
  for (const x of excluded) { const k = x.reason.startsWith('role:') || x.reason.startsWith('live status') ? x.reason : 'curated: ' + x.reason; why[k] = (why[k] || 0) + 1; }
  let shotBytes = 0, shotFiles = 0;
  const sd = join(a.out, 'catalogue', 'shots');
  if (existsSync(sd)) for (const f of readdirSync(sd)) { shotFiles++; shotBytes += statSync(join(sd, f)).size; }
  const report = { listed: out.length, per_group: per, flagships: out.filter((t) => t.flagship).length, excluded: excluded.length, excluded_by_reason: why, uncurated, stills: { files: shotFiles, kb: Math.round(shotBytes / 1024), encoded_now: log.encoded, removed: log.removed, without_still: log.missing, blank_dropped: log.blank } };
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] === '--pages-only') {
  // refill the pages from the committed list (catalogue/tools.json) without the inventory: after a page's markup changes
  const root = resolve(HERE, '..', '..');
  writePages(root, root, JSON.parse(readFileSync(join(root, 'catalogue', 'tools.json'), 'utf8'))).then(() => console.log('pages refilled')).catch((e) => { console.error(e.message); process.exit(1); });
} else if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build(process.argv.slice(2)).then((r) => console.log(JSON.stringify(r, null, 1))).catch((e) => { console.error(e.message); process.exit(1); });
}

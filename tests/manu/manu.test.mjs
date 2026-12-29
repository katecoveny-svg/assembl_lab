// Manu birds: the built pages point at files that exist, and the measurements the body shells
// are built from match the proportion sheet (docs/manu/proportions.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BIRDS = ['tui', 'korimako', 'piwakawaka', 'tauhou', 'miromiro', 'toutouwai', 'hihi', 'kereru'];

test('every manu page loads scripts, styles and stills that exist', () => {
  for (const page of ['', 'compare/', ...BIRDS.map((b) => `${b}/`)]) {
    const html = readFileSync(join(root, 'manu', page, 'index.html'), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="(\/manu\/[^"#?]+)(?:\?v=[\w.-]+)?"/g)].map((m) => m[1]).filter((u) => /\.(js|css|webp|jpg|glb)$/.test(u));
    assert.ok(refs.length > 0, `no assets referenced on /manu/${page}`);
    for (const u of refs) assert.ok(existsSync(join(root, u)), `/manu/${page} references missing ${u}`);
  }
});

test('measurements: one entry per bird, in plausible ranges, matching the proportion sheet', () => {
  const src = readFileSync(join(root, 'manu/src/src/engine/nz/measured.ts'), 'utf8');
  const doc = readFileSync(join(root, 'docs/manu/proportions.md'), 'utf8');
  for (const b of BIRDS) {
    const m = src.match(new RegExp(`\\n  ${b}: \\{([^}]*)\\}`));
    assert.ok(m, `no measurements for ${b}`);
    const v = Object.fromEntries([...m[1].matchAll(/(\w+): ([\d.]+)/g)].map((x) => [x[1], Number(x[2])]));
    for (const k of ['length', 'mass', 'wing', 'tail', 'billF', 'billS', 'thl', 'tarsus']) assert.ok(v[k] > 0, `${b}.${k}`);
    // exposed bill shorter than bill from the skull, which is shorter than the whole head
    assert.ok(v.billF < v.billS && v.billS < v.thl, `${b} bill/head order`);
    // head, bill and tail fit inside the total length with room for a body
    assert.ok(v.thl + v.tail < v.length * 0.85, `${b} head + tail too long for its length`);
    for (const k of ['wing', 'tail', 'tarsus']) assert.ok(doc.includes(String(v[k])), `${b}.${k} = ${v[k]} not in docs/manu/proportions.md`);
  }
});

test('the field guide ships a callable viewer and a still and lesson for each tab', () => {
  const html = readFileSync(join(root, 'manu/index.html'), 'utf8');
  // The deployed atlas can carry a cache version. Read just its local path.
  const url = html.match(/await import\("(\/manu\/assets\/atlas-[\w-]+\.js)(?:\?v=[\w.-]+)?"\)/)?.[1];
  assert.ok(url, 'the built page must import the atlas');
  const bundle = readFileSync(join(root, url), 'utf8');
  assert.match(bundle, /\bexport\s*(?:(?:async\s+)?function\s+openPlate\s*\(|\{[^}]*\bopenPlate\s*(?=[,}]))/, 'the build must preserve the viewer factory');
  for (const bird of BIRDS) {
    assert.ok(html.includes('data-bird="' + bird + '"'));
    assert.ok(existsSync(join(root, 'manu/stills', bird + '-1200.webp')));
    assert.ok(existsSync(join(root, 'manu', bird, 'index.html')));
  }
});

test('each bird fills the screen: four or five parts to touch, a line for each, and every fact and source still on the page', () => {
  const built = readFileSync(join(root, 'manu/src/scripts/pages.mjs'), 'utf8');
  for (const bird of BIRDS) {
    const html = readFileSync(join(root, 'manu', bird, 'index.html'), 'utf8');
    assert.match(html, /<html [^>]*class="quiet"/);
    for (const u of ['/shared/quiet/quiet.css?v=2', '/manu/one.css?v=2', '/manu/one.js?v=3']) { assert.ok(html.includes(u), bird + ' ' + u); assert.ok(built.includes(u), 'the page builder writes ' + u); }
    const parts = [...html.matchAll(/<li data-anchor="([a-z]+)"[^>]*><span class="mt-n"[^>]*>\d<\/span><div><b>([^<]+)<\/b>([^<]+)/g)];
    assert.ok(parts.length >= 4 && parts.length <= 5, bird + ' has ' + parts.length + ' parts');
    for (const [, at, title, line] of parts) assert.ok(title.length < 26 && line.trim().length > 3 && line.replace(/\([^()]*wing shape is shared[^()]*\)/i, '').trim().length < 130, bird + ' ' + at);
    for (const id of ['lives', 'eats', 'adaptations', 'status', 'quiz', 'sources']) assert.ok(html.includes('id="' + id + '"'), bird + ' ' + id);
  }
});

test('the sprig grows out of the twig, and every page that draws one loads the same mended file', () => {
  const at = f => readFileSync(join(root, 'manu/assets', f), 'utf8'), key = (f, of) => [...new Set([...at(f).matchAll(new RegExp(of.replace('.', '\\.') + '(\\?v=\\d+)?', 'g'))].map(m => m[1]))];
  // its foot is found in the wood itself, near the end, and the whole sprig is moved there
  for (const src of [at('flora-DaHjE4Vq.js'), readFileSync(join(root, 'manu/src/src/engine/nz/flora.ts'), 'utf8')]) { assert.match(src, /getObjectByName\(["']perch["']\)/); assert.match(src, /addScaledVector\(\w+, ?0?\.9\)/); }
  // every chunk a page can reach is from the one build (their names carry their contents, so none needs a key)
  for (const f of ['viewer-DxCM9Ztu.js', 'pair-DyAO4vLL.js', 'hero-BehdAbAe.js', 'page-DN9fQv1g.js', 'compare-CBghfazo.js']) assert.deepEqual(key(f, 'flora-DaHjE4Vq.js'), [undefined], f);
  assert.deepEqual(key('page-DN9fQv1g.js', 'viewer-DxCM9Ztu.js'), [undefined]); assert.deepEqual(key('compare-CBghfazo.js', 'pair-DyAO4vLL.js'), [undefined]);
  for (const bird of BIRDS) { const html = readFileSync(join(root, 'manu', bird, 'index.html'), 'utf8'); assert.ok(html.includes('/manu/assets/page-DN9fQv1g.js'), bird); assert.ok(html.includes('/manu/stills/' + bird + '-1200.webp?v=2'), bird); }
});

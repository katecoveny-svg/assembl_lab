// node --test tests/catalogue/*.test.mjs
// The catalogue build on a tiny invented inventory: exclusions hold, every url is relative to the lab, every still
// named in tools.json exists, and the library pages (index.html, catalogue/index.html) are written from the list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { build, select, urlFor } from '../../tools/catalogue/build.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const canEncode = ['magick', 'convert', 'ffmpeg'].some((c) => spawnSync(c, ['-version'], { stdio: 'ignore' }).status === 0);

const entry = (path, extra = {}) => ({ path, group: 'Fixture tools', role: 'keep', live_status: 200, offline_class: 'single-file', title: `assembl. — ${path}`, description: `A made-up tool at ${path}. Second sentence.`, ...extra });
const INVENTORY = [
  entry('kettle/index.html', { role: 'flagship' }),
  entry('toaster.html', { offline_class: 'needs-network' }),
  entry('old-kettle/index.html', { role: 'superseded' }),
  entry('kettle-copy/index.html', { role: 'duplicate' }),
  entry('redirect/index.html', { role: 'stub' }),
  entry('qa/index.html', { role: 'internal' }),
  entry('broken/index.html', { live_status: 404 }),
  entry('agency-home/pavilion/index.html'),
  entry('study/index.html', { group: 'Study (assembly student app)' }),
  entry('study/m/machine.html', { group: 'Study (assembly student app)' }),
  entry('private/index.html'),
  entry('revived/index.html', { role: 'superseded' }),
];
const OVERRIDES = {
  groups: [
    { id: 'fixture', name: 'Fixture', lede: 'Invented tools.', from: ['Fixture tools'], status: 'prototype' },
    { id: 'other', name: 'Other', lede: 'More.', from: ['Study (assembly student app)'], status: 'live' },
  ],
  tools: {
    'kettle/index.html': { title: 'Kettle', promise: 'Boil water.', flagship: true },
    'private/index.html': { exclude: 'not for public use' },
    'revived/index.html': { include: true, title: 'Revived', promise: 'Back on the list.' },
    'brand-new.html': { add: { group: 'fixture', offline_class: 'single-file' }, title: 'Brand new', promise: 'Not in the inventory yet.' },
  },
};

// a noisy picture, written as binary PPM so the test needs no image library of its own
function ppm(file, w, h, seed) {
  let x = seed;
  const px = Buffer.alloc(w * h * 3);
  for (let i = 0; i < px.length; i++) { x = (x * 1103515245 + 12345) >>> 0; px[i] = x >>> 24; }
  writeFileSync(file, Buffer.concat([Buffer.from(`P6\n${w} ${h}\n255\n`), px]));
}

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'catalogue-test-'));
  const shots = join(dir, 'shots');
  mkdirSync(shots);
  ppm(join(shots, 'kettle.ppm'), 160, 100, 7);
  const inv = INVENTORY.map((e) => (e.path === 'kettle/index.html' ? { ...e, shot: join(shots, 'kettle.ppm') } : e));
  writeFileSync(join(dir, 'inventory.json'), JSON.stringify(inv));
  writeFileSync(join(dir, 'overrides.json'), JSON.stringify(OVERRIDES));
  writeFileSync(join(dir, 'index.html'), '<main><p><!-- count:start --><!-- count:end --></p><div><!-- hero:start --><!-- hero:end --></div><div><!-- chips:start --><!-- chips:end --></div><div data-groups><!-- catalogue:start -->old<!-- catalogue:end --></div></main>');
  return dir;
}

test('exclusions: roles, live status, agency home, the Study app and curated exclusions stay off the list', () => {
  const { tools, excluded } = select(INVENTORY, OVERRIDES);
  const listed = tools.map((t) => t.path).sort();
  assert.deepEqual(listed, ['brand-new.html', 'kettle/index.html', 'revived/index.html', 'study/index.html', 'toaster.html']);
  const why = Object.fromEntries(excluded.map((x) => [x.path, x.reason]));
  assert.equal(why['old-kettle/index.html'], 'role: superseded');
  assert.equal(why['kettle-copy/index.html'], 'role: duplicate');
  assert.equal(why['redirect/index.html'], 'role: stub');
  assert.equal(why['qa/index.html'], 'role: internal');
  assert.equal(why['broken/index.html'], 'live status 404');
  assert.match(why['agency-home/pavilion/index.html'], /agency/);
  assert.match(why['study/m/machine.html'], /Study app/);
  assert.equal(why['private/index.html'], 'not for public use');
  // flagships first, and the curated name wins over the inventory title
  assert.equal(tools[0].title, 'Kettle');
  assert.equal(tools.find((t) => t.path === 'toaster.html').title, 'toaster.html');
  assert.equal(tools.find((t) => t.path === 'toaster.html').network, 'needs-network');
});

test('urls are relative to the lab and in the form Cloudflare Pages serves', () => {
  assert.equal(urlFor('index.html'), '/');
  assert.equal(urlFor('manu/tui/index.html'), '/manu/tui/');
  assert.equal(urlFor('nz-planting-studio/photo.html'), '/nz-planting-studio/photo');
});

test('build: tools.json, stills and the static list', { skip: !canEncode && 'no WebP encoder installed' }, async () => {
  const dir = fixture();
  try {
    const report = await build([join(dir, 'inventory.json'), '--out', dir, '--overrides', join(dir, 'overrides.json'), '--root', ROOT]);
    assert.equal(report.listed, 5);
    const data = JSON.parse(readFileSync(join(dir, 'catalogue', 'tools.json'), 'utf8'));
    for (const t of data.tools) {
      assert.ok(t.url.startsWith('/') && !t.url.startsWith('//') && !/^[a-z]+:/i.test(t.url), `relative url: ${t.url}`);
      for (const a of t.also) assert.ok(a.url.startsWith('/') && !a.url.startsWith('//'));
      assert.ok(['live', 'prototype', 'simulation'].includes(t.status));
      assert.ok(['works-offline', 'needs-network'].includes(t.network));
      if (t.still) {
        assert.ok(existsSync(join(dir, t.still)), `still exists: ${t.still}`);
        assert.ok(t.still.endsWith('.webp') && t.still_w > 0 && t.still_h > 0);
      }
    }
    const kettle = data.tools.find((t) => t.slug === 'kettle');
    assert.equal(kettle.still, '/catalogue/shots/kettle.webp', 'the inventory screenshot became a WebP');
    assert.equal(kettle.still_w, 160, 'never upscaled past the source');
    assert.ok(!JSON.stringify(data).includes('private/'), 'excluded tools are not in the served list');
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    assert.ok(!html.includes('-->old<!--'), 'the library page replaced the old one');
    const index = readFileSync(join(dir, 'catalogue', 'index.html'), 'utf8');
    // No yacht in this fixture: the single feature must fall back to the first entry.
    assert.deepEqual([...html.matchAll(/class="studio-link" href="([^"]+)"/g)].map(m => m[1]), [kettle.url]);
    assert.doesNotMatch(index, /class="lab-cover"/);
    assert.doesNotMatch(html, /data-row/);
    assert.match(html, /href="\/catalogue\/">All tools/);
    {
      const page = index;
      const links = [...page.matchAll(/class="lib-row__name"><a href="([^"]+)"/g)].map(m => m[1]);
      assert.deepEqual(links, data.tools.map(t => t.url), 'one card per listed tool, in order');
      assert.match(page, /data-count[^>]*>5 tools<\/p>/);
    }
    // re-running changes nothing and encodes nothing
    const again = await build([join(dir, 'inventory.json'), '--out', dir, '--overrides', join(dir, 'overrides.json'), '--root', ROOT]);
    assert.equal(again.stills.encoded_now, 0);
    assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), html);
    assert.equal(readFileSync(join(dir, 'catalogue', 'index.html'), 'utf8'), index);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the committed list: relative urls, real stills, no excluded pages', () => {
  const data = JSON.parse(readFileSync(join(ROOT, 'catalogue', 'tools.json'), 'utf8'));
  assert.ok(data.tools.length > 0);
  const slugs = new Set();
  for (const t of data.tools) {
    assert.ok(!slugs.has(t.slug), `slug once: ${t.slug}`);
    slugs.add(t.slug);
    assert.ok(t.url.startsWith('/') && !t.url.startsWith('//'), `relative url: ${t.url}`);
    assert.ok(!t.url.startsWith('/agency-home/'));
    assert.ok(t.poster && existsSync(join(ROOT, t.poster)), `poster exists: ${t.poster}`);
  }
  const html = readFileSync(join(ROOT, 'catalogue', 'index.html'), 'utf8');
  for (const t of data.tools) assert.ok(html.includes(`href="${t.url}"`), `catalogue links ${t.url} without script`);
});

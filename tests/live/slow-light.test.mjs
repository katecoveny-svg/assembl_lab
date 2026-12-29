import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const root = new URL('../../', import.meta.url), at = path => new URL(path, root);
const room = 'slow-light/room/', meta = JSON.parse(fs.readFileSync(at(room + 'room.json'), 'utf8'));
const read = path => fs.readFileSync(at(path), 'utf8'), html = read('slow-light/after-dark/index.html'), js = read('slow-light/lamps.js');

test('Slow light: every light file opens to the size the page expects', () => {
  const { rows, across } = meta.corners, corners = gunzipSync(fs.readFileSync(at(room + 'corners.pack')));
  assert.equal(corners.length, rows * across);
  const [nx, ny, nz] = meta.air.n, K = meta.air.steps.length, when = gunzipSync(fs.readFileSync(at(room + 'when.pack')));
  assert.equal(when.length, 4 * nx * ny * nz * K);
  // Light that has come does not go away again, and in the end all of it has come.
  for (let i = 0; i < when.length; i += K) {
    for (let k = 1; k < K; k++) assert.ok(when[i + k] >= when[i + k - 1], 'goes down at ' + i);
    assert.equal(when[i + K - 1], 255);
  }
  for (const n of ['before', 'straight', 'bounced', 'fourth', 'tint', 'cloth-before', 'cloth-straight', 'cloth-bounced', 'cloth-fourth', 'cloth-tint', 'top'])
    for (const kind of ['avif', 'webp']) assert.ok(fs.statSync(at(room + n + '.' + kind)).size > 1500, n + '.' + kind);
});

test('Slow light: each lamp lights the room bit by bit, and nearly all of it within the strip', () => {
  assert.equal(meta.lamps.length, 4);
  const s = meta.air.steps;
  for (const l of meta.lamps) {
    assert.equal(l.curve.length, s.length);
    l.curve.forEach((v, i) => assert.ok(!i || v >= l.curve[i - 1] - 1e-3, l.name));
    assert.ok(l.curve[s.findIndex(d => d >= 20)] > .985, l.name);
    for (const b of l.balls) assert.ok(b[1] > 1.1 && b[1] < 4.2 && b[3] > 0, l.name + ' hangs in the room');
  }
});

test('Slow light: its list of what the room is made of still fits the house', () => {
  const list = f => JSON.parse(fs.readFileSync(at('agency-home/showcase/moonrise/house/' + f), 'utf8'));
  const keys = new Map([...list('house.json').finishes.map(f => ['house', f]), ...list('table.json').finishes.map(f => ['table', f]), ...list('lounge.json').parts.map(f => ['lounge', f])].map(([s, f]) => [s + ':' + (f.in ? 'i' : '') + f.pos, f]));
  let most = 0;
  for (const [k, p] of Object.entries(meta.parts)) {
    assert.ok(keys.has(k), k + ' (' + p.name + ') is not in the house any more: run slow-light-tools again');
    if (p.corner !== undefined) most = Math.max(most, p.corner + keys.get(k).count);
  }
  assert.equal(most, meta.corners.rows);
  assert.equal(keys.size, Object.keys(meta.parts).length);
  // Board edges that are told where to look in the light picture are corners that exist, and look inside it.
  for (const p of meta.spare) {
    assert.equal(p.uv.length, p.at.length * 2);
    assert.ok(p.at.reduce((a, b) => a + b, 0) < keys.get(p.part).count, p.part);
    assert.ok(p.at.every((d, i) => Number.isInteger(d) && (i ? d > 0 : d >= 0)) && p.uv.every(v => v >= 0 && v <= 65535));
  }
});

test('Room lamplight: one line, three lamps to choose from, and a picture of itself for when it can not be drawn', () => {
  assert.match(html, /<html[^>]*class="quiet"/); assert.match(js, /quiet\(\{name:'Room lamplight',line:'Tap a lamp\.'/);
  const files = new Set([...(html + js).matchAll(/\/(slow-light\/(?:media|room|lamps)[^'"?)`$]+)\?v=\d+/g)].map(m => m[1]));
  for (const n of ['sofa', 'table', 'kitchen']) files.add('slow-light/media/from-' + n + '.webp');
  assert.ok(files.size >= 8, String(files.size)); for (const f of files) assert.ok(fs.statSync(at(f)).size > 900, f);
  assert.ok(fs.statSync(at('slow-light/media/after-dark.jpg')).size < 400e3);
  assert.doesNotMatch(html + js, /https?:\/\/(?!lab\.assembl\.co\.nz|polyhaven\.com|www\.assembl)/);
  assert.match(js, /prefers-reduced-motion: reduce/); assert.match(html, /role="slider" tabindex="0" aria-label="[^"]+"/); assert.match(html, /href="\/slow-light\/"/);
  // the sheet is short: three small paragraphs and a way back to the day
  const words = html.slice(html.indexOf('id="notes"')).replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length; assert.ok(words < 150, words + ' words');
});

test('Room lamplight: a touch is answered in one line, and the line is true', async () => {
  const { sum } = await import(at('slow-light/sum.js')), f = (on, own, parts, all = 1) => ({ on, own, all, parts: Object.entries(parts).map(([name, share]) => ({ name, share })) });
  assert.equal(sum(f('the oak floor', .62, { 'the ceiling': .2, 'everything else': .18 })), '62% of this light came straight from the lamp');
  assert.equal(sum(f('the ceiling', .1, { 'the oak floor': .41, 'the cushions': .3, 'everything else': .19 })), '41% of this light came off the oak floor');
  assert.equal(sum(f('the books', 0, { 'the books': .3, 'everything else': .7 })), '30% of this light came off the books');
  assert.equal(sum(f('everything else', .5, {})), '50% of this light came straight from the lamp'); assert.match(sum(f('the deck', 0, {}, 0)), /None/);
});

test('Room sunlight: it opens in daylight, with the room itself in the page', () => {
  const page = read('slow-light/index.html'), css = read('slow-light/day.css'), tool = read('plan-studio/twins/drop/index.html');
  assert.equal((page.match(/<h1\b/g) || []).length, 1);
  const [, src, title] = page.match(/<iframe src="([^"]+)" title="([^"]+)"/), u = new URL(src.replaceAll('&amp;', '&'), 'https://lab.assembl.co.nz');
  assert.ok(title.length > 20); assert.ok(fs.existsSync(at(u.pathname.slice(1) + 'index.html')));
  assert.equal(u.searchParams.get('sun'), '1', 'the sun to drag'); assert.equal(u.searchParams.get('example'), '1');
  assert.ok(u.searchParams.has('in')); assert.match(tool, /inpage/); assert.match(read('plan-studio/twins/drop/slow.css'), /\.inpage \.top\{display:none/);
  // the picture that is there first is the very one the room opens on, so nothing jumps
  for (const shape of ['wide', 'tall']) { const of = t => t.match(new RegExp(`media/sun-${shape}\\.webp\\?v=(\\d+)`))?.[1]; assert.ok(of(page)); assert.equal(new Set(page.match(new RegExp(`sun-${shape}\\.webp\\?v=\\d+`, 'g'))).size, 1); assert.equal(of(page), of(read('plan-studio/twins/drop/sun.css')), shape); assert.ok(fs.statSync(at(`plan-studio/twins/drop/media/sun-${shape}.webp`)).size < 3e5); }
  assert.match(page, /<noscript><img [^>]*alt="[^"]+"/);
  for (const [, f] of page.matchAll(/(?:src|srcset|href)="((?:media|day)[^"?]+)\?v=\d+"/g)) assert.ok(fs.statSync(at('slow-light/' + f)).size > 1500, f);
  for (const [, id] of page.matchAll(/href="#([^"]+)"/g)) assert.match(page, new RegExp(`id="${id}"`));
  assert.ok(fs.statSync(at('slow-light/media/share.jpg')).size < 400e3);
  assert.doesNotMatch(page + css, /https?:\/\/(?!lab\.assembl\.co\.nz|polyhaven\.com)/);
  assert.match(page, /href="\/slow-light\/after-dark\/"/); assert.match(page, /\?drop=1&amp;sun=1"/);
  for (const p of ['index.html', 'catalogue/index.html']) assert.match(read(p), /href="\/slow-light\/"/, p);
});

test('Slow light: what a touch finds adds up in a room whose answer is known', async () => {
  // A closed box, every side sending on half of what lands on it, one small lamp in the middle. Then the light on its sides, taken all
  // together, must be twice what comes straight from the lamp.
  const X = 2, Z = 1.6, lo = 1.2, hi = 3.6, quad = (a, b, c, d) => ({ pos: new Float32Array([...a, ...b, ...c, ...d]), idx: new Uint16Array([0, 1, 2, 0, 2, 3]) });
  const sides = {
    'house:1': [quad([-X, lo, -Z], [X, lo, -Z], [X, lo, Z], [-X, lo, Z]), 'oak'], 'house:2': [quad([-X, hi, -Z], [X, hi, -Z], [X, hi, Z], [-X, hi, Z]), 'cedar'],
    'house:3': [quad([-X, lo, -Z], [-X, hi, -Z], [-X, hi, Z], [-X, lo, Z]), 'render'], 'house:4': [quad([X, lo, -Z], [X, hi, -Z], [X, hi, Z], [X, lo, Z]), 'render'],
    'house:5': [quad([-X, lo, -Z], [X, lo, -Z], [X, hi, -Z], [-X, hi, -Z]), 'walnut'], 'house:6': [quad([-X, lo, Z], [X, lo, Z], [X, hi, Z], [-X, hi, Z]), 'curtain'],
  };
  const out = [], was = globalThis.postMessage;
  globalThis.onmessage = null; globalThis.postMessage = m => out.push(m);
  await import(at(room + 'ask.min.js'));
  const lamp = { balls: [[0, 2.4, 0, .02]], colour: [1, 1, 1], strength: [4] }, tell = data => { out.length = 0; globalThis.onmessage({ data }); return out[0]; };
  const made = tell({ room: { meshes: Object.entries(sides).map(([key, [m]]) => ({ key, ...m })), parts: Object.fromEntries(Object.entries(sides).map(([k, [, name]]) => [k, { name, rgb: [.5, .5, .5] }])), lamps: [lamp, lamp] } });
  assert.equal(made.ready, 12);
  let all = 0, own = 0;
  const faces = [[1, lo], [1, hi], [0, -X], [0, X], [2, -Z], [2, Z]], half = [X, (hi - lo) / 2, Z], mid = [0, (hi + lo) / 2, 0];
  for (const [axis, value] of faces) {
    const [a, b] = [0, 1, 2].filter(i => i !== axis), area = 4 * half[a] * half[b], n = 5;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const spot = [0, 0, 0]; spot[axis] = value; spot[a] = mid[a] + half[a] * ((i + .5) / n * 2 - 1); spot[b] = mid[b] + half[b] * ((j + .5) / n * 2 - 1);
      const from = [.05, 2.45, .05], d = spot.map((v, k) => v - from[k]), l = Math.hypot(...d), { found: f } = tell({ id: 1, lamp: 1, ray: [...from, ...d.map(v => v / l)] });
      f.spot.forEach((v, k) => assert.ok(Math.abs(v - spot[k]) < .02, 'finds the spot'));
      const shares = f.own + f.parts.reduce((s, p) => s + p.share, 0); assert.ok(Math.abs(shares - 1) < 1e-6, 'shares add up');
      assert.ok(Math.abs(f.first - (Math.hypot(spot[0], spot[1] - 2.4, spot[2]) - .02)) < .03, 'first light is as far off as the lamp');
      assert.ok(f.half >= f.first && f.curve.at(-1) > .999);
      all += f.all * area; own += f.all * f.own * area;
    }
  }
  assert.ok(Math.abs(all / own - 2) < .08, 'twice the straight light, and it says ' + (all / own).toFixed(3));
  globalThis.postMessage = was; delete globalThis.onmessage;
});

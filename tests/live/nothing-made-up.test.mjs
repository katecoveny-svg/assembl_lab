import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url), at = path => new URL(path, root), read = path => fs.readFileSync(at(path), 'utf8');
const { words, tidy } = await import(at('plan-studio/twins/drop/record-words.mjs'));
// every part of the example house, as the model itself describes it: its name, where it came from and any note
const parts = JSON.parse(read('tests/live/fixtures/on-record-parts.json')), html = read('nothing-made-up/index.html'), tool = read('plan-studio/twins/drop/index.html');
const all = parts.flatMap(t => (t.is === 'record' ? [true, false] : [false]).map(past => [t, words({ ...t, past })]));

test('Nothing made up: every part of the house says whose it is, and agrees with the model', () => {
  assert.ok(parts.length > 90);
  for (const [t, w] of all) {
    assert.ok(w.name && !/_|:/.test(w.name) && w.name[0] === w.name[0].toUpperCase(), w.name);
    assert.equal(w.tag, t.is === 'record' ? 'record' : 'ours', t.name);
    assert.ok(w.why.length > 7 && w.why.length < 190 && /\.$/.test(w.why) && !/undefined|null|NaN/.test(w.why), w.name + ': ' + w.why);
  }
});

test('Nothing made up: it never says more than the drawings do', () => {
  for (const [t, w] of all) {
    // a thing that was only suggested or assumed is never said to be scaled, written or surveyed
    if (t.is !== 'record') assert.doesNotMatch(w.why, /scaled from|written on|the survey has it/i, t.name);
    // what is only read off a scale is not said to be written; what is assumed about a thing on record is said to be
    if (/^scaled/.test(t.source)) assert.doesNotMatch(w.why, /written on/i, t.name);
    if (/assumed/.test(t.source)) assert.match(w.why, t.is === 'record' ? /assum/i : /assum|counts as ours/i, t.name);
    if (/to confirm/.test(t.source)) assert.match(w.why, /to confirm/, t.name);
    if (/has not verified/.test(t.source)) assert.match(w.why, /hasn’t checked it/, t.name);
    // “it isn’t on the plan” only where the model says so
    if (/isn’t on the plan/.test(w.why)) assert.match(t.note ?? '', /not from the plan|native landscaping/i, t.name);
    assert.doesNotMatch(w.name + w.why, /compl(y|ies|iant)|approved|consented|guarantee|certif|Paneldek|Kate/i, t.name);
  }
  const tree = parts.find(t => /kept/.test(t.name)), said = words({ ...tree, past: true }).why, m = tree.note.match(/([\d.]+) m height and ([\d.]+) m spread/);
  assert.ok(said.includes(m[1] + ' metres tall') && said.includes(m[2] + ' across'));
  assert.equal(words({ sky: true, past: false }).tag, 'ours'); assert.equal(words({ sky: true, past: true }).tag, 'none');
  assert.equal(words({ gone: [1, 2, 13.2, 3], past: true }).tag, 'out');
  assert.equal(tidy('Two-slice toaster'), 'Two-slice toaster');
});

test('Nothing made up: on a floor plan of your own, only the walls and the openings count as on record', () => {
  const own = JSON.parse(read('tests/live/fixtures/on-record-own-plan.json')); assert.ok(own.length > 40);
  for (const t of own) for (const past of t.is === 'record' || t.kind === 'terrain' ? [true, false] : [false]) {
    const w = words({ ...t, past, own: true });
    assert.ok(w.name && !/_|:/.test(w.name) && /\.$/.test(w.why) && !/undefined|null|NaN|survey|scaled/i.test(w.why), w.name + ': ' + w.why);
    if (t.is === 'record') { assert.match(t.cls, /^Ifc(Wall|Window|Door)$/, `${t.name} is not on a floor plan`); assert.equal(w.tag, 'record'); assert.match(w.why, /drawing/); if (t.cls !== 'IfcDoor') assert.match(w.why, /assumed/); }
    else assert.notEqual(w.tag, 'record', t.name);
  }
  // the roof, the ceiling, what the floor stands on and the ground are nobody's but ours
  for (const n of ['roof_sheets', 'ceiling_raking', 'floor_piles', 'Ground']) assert.notEqual(own.find(t => t.name === n)?.is, 'record', n);
  assert.equal(words({ ...own.find(t => t.kind === 'terrain'), past: true, own: true }).tag, 'none');
});

test('Nothing made up: what the page quotes is what the house says', () => {
  const plain = s => s.replace(/<[^>]+>/g, '').trim(), cards = [...html.matchAll(/<li><h3>(.*?)<\/h3><p class="tag ?(\w*)">(.*?)<\/p><p>(.*?)<\/p><\/li>/g)].map(m => ({ name: plain(m[1]), tag: m[2] || 'record', why: plain(m[4]) }));
  assert.equal(cards.length, 4);
  const said = new Set(all.map(([, w]) => [w.name, w.tag, w.why].join('|'))), out = words({ gone: [0, 0, 13, 3], past: true }); said.add([out.name, out.tag, out.why].join('|'));
  for (const c of cards) assert.ok(said.has([c.name, c.tag, c.why].join('|')), c.name + ': ' + c.why);
});

test('Nothing made up: the page stands up by itself, and the tool has what it needs', () => {
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const [, f] of html.matchAll(/(?:href|src|srcset)="((?:\/|media\/|page)[^"?]+\.(?:webp|jpg|css|woff|mjs|png))/g)) assert.ok(fs.existsSync(at(f[0] === '/' ? f.slice(1) : 'nothing-made-up/' + f)), f);
  for (const [, f] of read('nothing-made-up/page.css').matchAll(/url\(\/([^)?]+)/g)) assert.ok(fs.existsSync(at(f)), f);
  assert.match(html, /<iframe src="\/plan-studio\/twins\/drop\/\?example=1&amp;record=1&amp;in=page"/); assert.match(html, /<noscript><img [^>]*alt="[^"]+"/);
  assert.doesNotMatch(html, /\bquietly\b|seamless|leverage|unlock/i);
  const js = read('plan-studio/twins/drop/record.mjs'), ids = new Set([...js.matchAll(/\$\('(\w+)'\)/g)].map(m => m[1]));
  for (const id of ids) assert.match(tool, new RegExp(`id="${id}"`), id);
  assert.equal(new Set([...tool.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])).size, [...tool.matchAll(/\sid="([^"]+)"/g)].length, 'an id is used twice');
  assert.match(js, /prefers-reduced-motion: reduce/);
});

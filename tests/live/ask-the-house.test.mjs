import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url), at = path => new URL(path, root), read = path => fs.readFileSync(at(path), 'utf8');
const W = await import(at('plan-studio/twins/drop/ask-words.mjs'));
const html = read('ask-the-house/index.html'), tool = read('plan-studio/twins/drop/index.html'), js = read('plan-studio/twins/drop/ask.mjs');
const rooms = JSON.parse(read('plan-studio/twins/drop/hero.plan.json')).buildings[0].levels[0].rooms.map(r => r.name), room = n => rooms.findIndex(r => r === n), LIVING = room('Living and dining');
const ask = (q, last = null, list = rooms) => W.meant(q, { rooms: list, here: LIVING, last });

test('Ask the house: it knows what was meant', () => {
  const kinds = {
    sun: ['Where does the sun land?', 'when does the kitchen get sun', 'is the study sunny in the morning', 'does bedroom 2 get any afternoon sun?', 'how far does the sun come in', 'is the kitchen dark?', 'will the study be gloomy', 'how light is bedroom 2', 'when is the deck in the sun?', 'what time does the deck lose the sun', 'where is the sun at 4pm', 'morning light in the main bedroom'],
    most: ['Which room gets the most sun?', 'what’s the brightest room', 'sunniest room in winter'],
    ends: ['when does the sun set', 'what time is sunrise in winter?'],
    paint: ['What if the kitchen was navy?', 'paint the walls sage', 'make the floor dark', 'green sofa', 'what if the sofa was green', 'try terracotta walls', 'black benchtop', 'make the kitchen dark', 'what if the kitchen was dark'],
    back: ['Put it back', 'undo', 'reset', 'change it back please'],
    size: ['How big is the living room?', 'how wide is bedroom 1', 'what size is the deck', 'ceiling height in the living room', 'how many square metres is the study'],
    fit: ['Would a three metre table fit?', 'would a king bed fit in bedroom 2?', 'can I fit a piano', 'put a pool table in the living room', 'is there room for a cot in bedroom 2', 'would something 1.8 by 0.9 fit'],
    night: ['What’s it like at night?', 'what’s the living room like at night?', 'bedroom 1 after dark', 'turn the lamps on'],
    go: ['show me the bathroom', 'take me to the kitchen', 'go to bedroom 1'],
    made: ['how much of this is made up?', 'is any of this real'],
    no: ['what does it cost', 'can you see the sea?', 'will it be warm in winter', 'do I need consent', 'tell me a joke', '']
  };
  for (const [kind, list] of Object.entries(kinds)) for (const q of list) assert.equal(ask(q).kind, kind, q || '(nothing)');
});

test('Ask the house: rooms, colours, sizes, hours and times of year', () => {
  assert.equal(ask('when does the kitchen get sun').room, room('Kitchen')); assert.equal(ask('would a king bed fit in bedroom 2?').room, room('Bedroom 2'));
  assert.equal(ask('how big is the lounge').room, LIVING); assert.equal(ask('is the balcony sunny').room, 'deck'); assert.equal(ask('how big is the main bedroom').room, room('Bedroom 1'));
  // slips of the finger
  assert.equal(ask('wher does teh sun land in the kichen').kind, 'sun'); assert.equal(ask('wher does teh sun land in the kichen').room, room('Kitchen')); assert.equal(ask('teracotta walls').thing, 'walls');
  const navy = ask('What if the kitchen was navy?'); assert.equal(navy.thing, 'the kitchen units'); assert.equal(navy.word, 'navy'); assert.match(navy.hex, /^#[0-9a-f]{6}$/);
  const three = ask('Would a three metre table fit?'); assert.equal(three.put, 'table'); assert.equal(three.w, 3); assert.equal(ask('would a 2.4m table fit').w, 2.4); assert.equal(ask('table 3200mm long, would it fit').w, 3.2);
  const king = ask('would a king bed fit'); assert.deepEqual([king.w, king.d], [1.67, 2.03]); const block = ask('would something 1.8 by 0.9 fit'); assert.deepEqual([block.put, block.w, block.d], ['block', 1.8, .9]);
  assert.equal(ask('where is the sun at 4pm').h, 16); assert.equal(ask('where is the sun at 7:30 am in the kitchen').h, 7.5); assert.equal(ask('sun at noon in winter').md, '06-21'); assert.equal(ask('does the deck get sun in march').md, '03-15');
});

test('Ask the house: a short question carries on from the last one', () => {
  const sun = ask('where does the sun land in the kitchen?'), winter = ask('And in winter?', sun); assert.deepEqual([winter.kind, winter.room, winter.md], ['sun', room('Kitchen'), '06-21']);
  const table = ask('would a three metre table fit?'), two = ask('What about 2 metres?', table); assert.deepEqual([two.kind, two.put, two.w], ['fit', 'table', 2]);
  const navy = ask('make the kitchen navy'), sage = ask('what about sage?', navy); assert.deepEqual([sage.kind, sage.thing, sage.word], ['paint', 'the kitchen units', 'sage']);
  const size = ask('how big is the living room'), next = ask('and bedroom 2?', size); assert.deepEqual([next.kind, next.room], ['size', room('Bedroom 2')]);
});

test('Ask the house: every suggestion it makes is something it can answer', () => {
  const said = [...js.slice(js.indexOf('const NEXT={'), js.indexOf('/** another bedroom')).matchAll(/'([^']+\?|Put it back|Make [^']+)'/g)].map(m => m[1]); assert.ok(said.length > 20);
  const table = ask('would a three metre table fit?'); for (const q of said) assert.notEqual(ask(q, table).kind, 'no', q);
});

test('Ask the house: the answers read as a person would say them', () => {
  const spans = [[8.25, 12.5], [6.25, 6.5]].sort((a, b) => a[0] - b[0]), day = W.sunSay({ name: 'Living and dining', md: '12-21', spans, most: 4.5 });
  assert.equal(day, 'In midsummer the sun is in the living room from 8:15 am until 12:30 pm, with a little at 6:15 am. The sunniest spot gets four and a half hours.');
  assert.equal(W.sunSay({ name: 'Bathroom', md: '06-21', spans: [], other: { md: '12-21', spans: [[15, 16.5]] } }), 'In midwinter no sun gets into the bathroom. In midsummer it does, from 3 until 4:30 pm.');
  assert.equal(W.deckSay({ md: '12-21', spans: [[6.25, 20.25]], half: 14.5 }), 'In midsummer the deck has sun from 6:15 am. Half of it is in shade by 2:30 pm, and the last of the sun goes at 8:15 pm.');
  assert.equal(W.fitSay({ word: 'table', w: 3, long: true, name: 'Living and dining', swap: true, then: .95, beside: 1.7, inway: 'the sofa' }), 'Not with the sofa there: the longest that goes in beside it is 1.7 metres. Take that out and a 3 metre table fits, with 95 cm to walk round it.');
  assert.equal(W.fitSay({ word: 'king bed', name: 'Bedroom 2', fits: true, room: .7 }), 'Yes. A king bed goes in bedroom 2 with 70 cm to walk round it.');
  assert.equal(W.paintSay({ all: [{ thing: 'the kitchen units', word: 'navy' }], keeps: .74, tint: [1, 1, 1], name: 'Kitchen', h: 8.5, md: '12-21' }), 'A navy kitchen would take 26% of the light out of the kitchen. That’s at 8:30 am in midsummer.');
  assert.equal(W.sizeSay({ name: 'Living and dining', w: 4.96, d: 4.91, high: [2.8, 3.5] }), 'The living room is 4.96 metres by 4.91, which makes 24 square metres. The ceiling climbs from 2.8 metres to 3.5.');
  for (const s of [day, ...Object.values(W.NO), W.madeSay]) assert.doesNotMatch(s, /undefined|NaN|null|\bAI\b|compl(y|ies)|guarantee/);
  assert.deepEqual([W.clock(12), W.clock(13.25), W.clock(6), W.clock(23.99)], ['noon', '1:15 pm', '6 am', '12 am']);
});

test('Ask the house: the page stands up by itself, and its questions work without it', () => {
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const [, f] of html.matchAll(/(?:href|src|srcset)="((?:\/|media\/|page)[^"?]+\.(?:webp|jpg|css|woff|mjs|png))/g)) assert.ok(fs.existsSync(at(f[0] === '/' ? f.slice(1) : 'ask-the-house/' + f)), f);
  for (const [, f] of read('ask-the-house/page.css').matchAll(/url\(\/([^)?]+)/g)) assert.ok(fs.existsSync(at(f)), f);
  assert.match(html, /<iframe id="house" src="\/plan-studio\/twins\/drop\/\?example=1&amp;ask=1&amp;in=page"/); assert.match(html, /<noscript><img [^>]*alt="[^"]+"/);
  const cards = [...html.matchAll(/<a href="([^"]+)" data-ask="([^"]+)">.*?<h3>(.*?)<\/h3>/g)]; assert.equal(cards.length, 6);
  for (const [, href, q, h] of cards) { assert.equal(q, h); assert.equal(new URLSearchParams(href.split('?')[1].replaceAll('&amp;', '&')).get('q'), q); assert.notEqual(ask(q).kind, 'no', q); }
  assert.match(html, /licensed for reuse under CC BY 4\.0/); assert.match(html, /CC0/); assert.match(html, /owner’s permission/); assert.match(html, /No AI model writes them/);
  assert.doesNotMatch(html, /\bquietly\b|seamless|leverage|unlock|\bapproved\b|compl(y|ies|iant)/i);
});

test('Ask the house: the tool has what it needs, and nothing that is typed leaves the page', () => {
  const ids = new Set([...js.matchAll(/\$\('(\w+)'\)/g)].map(m => m[1])); for (const id of ids) assert.match(tool, new RegExp(`id="${id}"|id = '${id}'`), id);
  assert.equal(new Set([...tool.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])).size, [...tool.matchAll(/\sid="([^"]+)"/g)].length, 'an id is used twice');
  assert.doesNotMatch(js + read('plan-studio/twins/drop/ask-words.mjs') + read('ask-the-house/page.mjs'), /\bfetch\(|sendBeacon|XMLHttpRequest|WebSocket|localStorage/);
  assert.match(js, /prefers-reduced-motion: reduce/); assert.match(js, /e\.origin!==location\.origin/); assert.match(read('ask-the-house/page.mjs'), /e\.origin===location\.origin/);
  for (const f of ['media/ask-wide.webp', 'media/ask-tall.webp', 'ask.css', 'ask.mjs', 'ask-words.mjs']) assert.ok(fs.existsSync(at('plan-studio/twins/drop/' + f)), f);
});

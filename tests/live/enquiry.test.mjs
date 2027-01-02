// The enquiry assistant: what it reads in a message, what it will and won't say, and what happens when the live assistant is away.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { read, draft, stops, letter, boatLink, check, nameOf, HULLS, COVERS, COVER_KEYS } from '../../assistant/read.mjs'
import { onRequest, _forget, SCHEMA, PER_VISITOR } from '../../functions/api/enquiry.js'
const file = p => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8')
const got = s => { const r = read(s); return [HULLS[r.hull] ?? null, COVERS[r.covers] ?? null, r.view, r.asks.join()] }

test('it reads the colours, the seats and the place the way a person would', () => {
  for (const [s, want] of [
    ['Do you have this in navy with tan seats? What’s it like at the helm?', ['Midnight', 'Saddle', 'helm', '']],
    ['We love the green one. Could we see the back deck, and how much is it?', ['Deep jade', null, 'deck', 'price']],
    ['White hull please, with blue cushions.', ['Pearl', 'Marine', 'inside', '']],
    ['Blue seats and a white boat.', ['Pearl', 'Marine', 'inside', '']],
    ['Is the interior available in green? We want a grey hull, not blue.', ['Silver', 'Moss', 'inside', 'timing']],
    ['Not navy. Bronze, with the pink covers.', ['Kauri bronze', 'Rose', 'inside', '']],
    ['How many does it sleep, and could we come and see it?', [null, null, null, 'size,visit']],
    ['Does it come in yellow?', [null, null, null, '']],
  ]) assert.deepEqual(got(s), want, s)
})
test('the words it marks are words in the message', () => {
  const s = 'Hi,\nnavy with tan seats please. What does it cost?\nCheers,\nSam', r = read(s)
  assert.deepEqual(r.marks.map(([a, b, k]) => [s.slice(a, b), k]), [['navy', 'hull'], ['tan seats', 'covers'], ['cost', 'ask']]); assert.equal(r.name, 'Sam')
  for (let i = 1; i < r.marks.length; i++) assert.ok(r.marks[i][0] >= r.marks[i - 1][1])
  assert.equal(nameOf('Do you have it in White'), ''); assert.equal(nameOf('Hello there.\nThanks, Aroha'), 'Aroha'); assert.equal(nameOf('Navy please\nthanks'), '')
})
test('its own reply names what was asked for, owns up to what it can’t answer, and never makes up a figure', () => {
  const r = read('Navy with tan seats. How much, and when could we have it?\nSam'), t = draft(r)
  assert.match(t, /Midnight/); assert.match(t, /Saddle/); assert.match(t, /come back to you about the price and when it could be ready/); assert.doesNotMatch(t, /\d|\$/)
  const l = letter('Sam', t, boatLink(r)); assert.match(l, /^Kia ora Sam,/); assert.match(l, /hull=Midnight&palette=cognac&view=inside/)
})
test('it takes a picture of each thing they asked about, and ends where they wanted to look', () => {
  for (const [q, want] of [['Navy, tan seats, at the helm', 'out,inside,helm'], ['The green one, from the back deck', 'out,deck'], ['Pink covers please', 'inside'], ['Blue seats on the deck', 'deck'], ['How much is it?', 'out']]) assert.equal(stops(read(q)).join(), want, q)
  assert.match(draft(read('Navy with tan seats, seen from the helm')), /The pictures show the hull in Midnight, the Saddle covers and the view from the helm\./); assert.match(draft(read('Do you have it in white?')), /comes in Pearl\. The picture shows the hull in Pearl\./)
})
test('every link opens that boat: the designer knows each name in it', () => {
  const code = file('architecture/yacht/dusk/page.js'), hulls = [...code.match(/const HULLS=\[(.+)\]\n/)[1].matchAll(/\['([^']+)',/g)].map(m => m[1]), covers = [...code.match(/const COVERS=\[(.+)\]\n/)[1].matchAll(/\['([^']+)',\[[^\]]+\],'#[0-9a-f]+','([^']*)'\]/g)].map(m => [m[1], m[2]])
  assert.deepEqual(hulls, HULLS); assert.deepEqual(covers, COVERS.map((c, i) => [c, COVER_KEYS[i]]))
})
test('what the live assistant sends is held to the boat’s own list', () => {
  const s = 'Navy please, tan seats.\nSam', ok = { hull: 'Midnight', hull_words: 'Navy', covers: 'Saddle', covers_words: 'tan seats', view: 'inside', view_words: '', name: 'Sam', asks: ['price', 'made_up'], reply: 'Yes, it comes in Midnight with Saddle covers, and the picture shows both.' }
  const r = check(ok, s); assert.deepEqual([r.hull, r.covers, r.view, r.name, r.asks], [2, 1, 'inside', 'Sam', ['price']]); assert.ok(r.reply); assert.equal(r.marks.length, 2)
  assert.equal(check({ ...ok, hull: 'Scarlet' }, s).hull, null); assert.equal(check({ ...ok, name: 'Bob' }, s).name, ''); assert.equal(check({ ...ok, hull_words: 'not theirs' }, s).marks.length, 1)
  for (const bad of ['It is $900,000 and ready soon, so come on in.', 'It will be ready in 3 weeks for you to collect.', 'See www.example.com for more about this boat.', 'Short.']) assert.equal(check({ ...ok, reply: bad }, s).reply, '', bad)
  assert.equal(check(null, s), null)
})

const post = (message, origin = 'https://lab.assembl.co.nz', ip = '1.1.1.1') => new Request('https://lab.assembl.co.nz/api/enquiry', { method: 'POST', headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}), 'cf-connecting-ip': ip }, body: JSON.stringify({ message }) })
const good = { hull: 'Midnight', hull_words: 'navy', covers: 'none', covers_words: '', view: 'none', view_words: '', name: '', asks: [], reply: 'Yes, it comes in Midnight, and the picture shows it for you.' }
const oa = (o) => new Response(JSON.stringify({ model: 'gpt-6.2-astra', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(o) }] }] })), an = (o) => new Response(JSON.stringify({ model: 'claude-opus-5-5', content: [{ type: 'text', text: JSON.stringify(o) }] }))
const env = { OPENAI_API_KEY: 'sk-o', ANTHROPIC_API_KEY: 'sk-a' }
test('the live assistant: one service first, the other if it fails, nothing stored, and no keys in the answer', async () => {
  _forget(); const calls = []; globalThis.fetch = async (u, i) => { calls.push([String(u), JSON.parse(i.body)]); return String(u).includes('openai') ? oa(good) : an(good) }
  let r = await onRequest({ request: post('Do you have it in navy?'), env }), j = await r.json(); assert.equal(r.status, 200); assert.equal(j.read.hull, 'Midnight'); assert.equal(calls.length, 1); assert.equal(calls[0][1].store, false); assert.deepEqual(calls[0][1].text.format.schema, SCHEMA); assert.doesNotMatch(JSON.stringify(j), /sk-/)
  globalThis.fetch = async (u) => String(u).includes('openai') ? new Response('{}', { status: 500 }) : an(good); j = await (await onRequest({ request: post('Do you have it in navy?'), env })).json(); assert.equal(j.model, 'claude-opus-5-5')
  globalThis.fetch = async (u) => String(u).includes('openai') ? oa({ ...good, reply: 'Yes, and it is only $10 today for you.' }) : an({ ...good, reply: '' }); assert.equal((await onRequest({ request: post('Do you have it in navy?'), env })).status, 502)
})
test('the live assistant turns away strangers, long messages and too many of them', async () => {
  _forget(); globalThis.fetch = async () => oa(good); const ask = async (r, e = env) => (await onRequest({ request: r, env: e })).status
  assert.equal(await ask(post('Do you have it in navy?', 'https://elsewhere.example')), 403); assert.equal(await ask(post('Do you have it in navy?', '')), 403); assert.equal(await ask(post('x'.repeat(901))), 400); assert.equal(await ask(post('hi')), 400); assert.equal(await ask(post('Do you have it in navy?'), {}), 503)
  for (let i = 0; i < PER_VISITOR; i++) assert.equal(await ask(post('Do you have it in navy?', undefined, '2.2.2.2')), 200); assert.equal(await ask(post('Do you have it in navy?', undefined, '2.2.2.2')), 429); assert.equal(await ask(post('Do you have it in navy?', undefined, '3.3.3.3')), 200)
  assert.equal(await ask(post('Do you have it in navy?', undefined, '4.4.4.4'), { ...env, ENQUIRY_DAILY_CAP: '3' }), 429)
})

// Client sign-off: what goes out in the link, what comes back, and that both sides see the same room and the same sums.
import test from 'node:test'
import assert from 'node:assert/strict'
import { PARTS, askable, offers, makeAsk, readAsk, makeAnswer, readAnswer, room, sum, lines, sheet, fresh, selections, pack } from '../../sign-off/ask.mjs'
import { choose, setRate, ledger } from '../../showrooms/shared/specification.mjs'
const spec = fresh(), parts = askable(spec), ask = { job: 'Smith house', from: 'Kōwhai Studio', parts, spec }, at = Date.UTC(2027, 0, 2, 5, 0)

test('the two schemes in the room differ in everything a client is asked about', () => {
  assert.deepEqual(parts, PARTS.map(p => p[0])); for (const [i, q] of PARTS) { assert.ok(selections[i], q); const [a, b] = offers(spec, i); assert.notEqual(a.finish, b.finish) }
  const same = choose(spec, 0, offers(spec, 0)[0].j, 1); assert.ok(!askable(same).includes(0))
})
test('an ask goes out and comes back whole, macrons and all, and a damaged one is refused', () => {
  const t = makeAsk(ask), r = readAsk(t); assert.match(t, /^[\w-]+$/); assert.ok(t.length < 700, String(t.length)); assert.equal(r.job, 'Smith house'); assert.equal(r.from, 'Kōwhai Studio'); assert.deepEqual(r.parts, parts); assert.equal(pack(r.spec), pack(spec))
  for (const bad of ['', 'x', t.slice(0, -4), t + '!', null, undefined, btoa('{"v":1}'), btoa('[]')]) assert.equal(readAsk(bad), null, String(bad))
  assert.equal(readAsk(makeAsk({ ...ask, parts: [99] })), null); assert.deepEqual(readAsk(makeAsk({ ...ask, parts: [0, 0, 99, 6] })).parts, [0, 6])
})
test('an answer carries every pick, its note, who chose and when', () => {
  const picks = parts.map((_, n) => n % 2), notes = ['Lovely', '', '<b>Too dark?</b>'], r = readAnswer(makeAnswer({ ask, picks, notes, name: 'Aroha', at }))
  assert.deepEqual(r.picks, picks); assert.equal(r.name, 'Aroha'); assert.equal(r.at, at); assert.equal(r.notes[0], 'Lovely'); assert.doesNotMatch(r.notes[2], /[<>]/); assert.equal(r.notes.length, parts.length)
  for (const bad of [{ name: '' }, { at: 0 }, { picks: [0] }, { picks: parts.map(() => 2) }]) assert.equal(readAnswer(makeAnswer({ ask, picks, notes, name: 'Aroha', at, ...bad })), null)
  assert.equal(readAnswer(makeAsk(ask)), null)
})
test('the room shows what was picked, and stands where you can see it', () => {
  const picks = parts.map(() => 1), s = room(ask, picks, 0); for (const i of parts) assert.equal(s['a' + i], spec['b' + i]); assert.equal(s.side, 0); assert.equal(room(ask, picks, parts.indexOf(3)).t, 731); assert.equal(room(ask, [], -1).t, 0)
  for (let n = -1; n < parts.length; n++) pack(room(ask, parts.map((_, k) => k % 2), n))   // pack throws if the room could not be drawn
})
test('the sums are the room’s own, and an unpriced choice is counted, not guessed', () => {
  const A = sum(ask, parts.map(() => 0)), B = sum(ask, parts.map(() => 1)), rows = ledger(spec).rows; assert.equal(B.cents - A.cents, parts.reduce((n, i) => n + rows[i].delta, 0)); assert.equal(A.unpriced, 0)
  assert.deepEqual(sum(ask, []), { cents: 0, unpriced: 0 }); const un = { ...ask, spec: setRate(spec, 0, offers(spec, 0)[1].j, { amount: 0, kind: 2, scope: 1, date: '2026-12-14', excl: 0 }) }; assert.equal(sum(un, parts.map(() => 1)).unpriced, 1)
})
test('the list for the builder is a safe spreadsheet', () => {
  const a = readAnswer(makeAnswer({ ask, picks: parts.map(() => 0), notes: ['=HYPERLINK("x")', 'a, b'], name: 'Aroha', at })), csv = sheet(a).split('\r\n'); assert.equal(csv.length, parts.length + 4); assert.match(csv[1], /"'=HYPERLINK/); assert.match(csv[2], /"a, b"/); assert.match(csv.at(-2), /Aroha.*2027/); assert.equal(lines(a).length, parts.length)
})

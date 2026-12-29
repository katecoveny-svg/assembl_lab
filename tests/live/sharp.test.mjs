import test from 'node:test'
import assert from 'node:assert/strict'
import { sharpness, lowest, webgpuWork, webglWork } from '../../shared/sharp/sharp.mjs'

/** A made-up clock: run `seconds` of frames `gap` ms apart. */
function rig (opts = {}) {
  const seen = []
  const s = sharpness({ full: 2, listen: false, onChange: r => seen.push(+r.toFixed(3)), ...opts })
  let now = 0
  const run = (seconds, gap, extra) => { const end = now + seconds * 1000; while (now < end) { now += gap; s.frame(now, extra) } }
  return { s, seen, run, get now () { return now }, skip: ms => { now += ms } }
}

test('the floor: 1.5 on a sharp screen, 1.25 on a phone, else the full ratio', () => {
  assert.equal(lowest(2), 1.5)
  assert.equal(lowest(2, 1), 1.5)
  assert.equal(lowest(2, 1.8), 1.8)
  assert.equal(lowest(2, 0, true), 1.25)
  assert.equal(lowest(1.6), 1.5)
  assert.equal(lowest(1.25), 1.25)
  assert.equal(lowest(1), 1)
  assert.equal(lowest(3, 0, true), 1.25)
})

test('starts at full and stays there at 60 a second', () => {
  const r = rig(); r.run(60, 16.7)
  assert.equal(r.s.ratio, 2); assert.deepEqual(r.seen, [])
})

test('counts nothing for the first 5 seconds', () => {
  const r = rig(); r.run(5, 90)
  assert.equal(r.s.ratio, 2)
})

test('a screen or a browser held at 30 a second is never slow, even after running at 60', () => {
  const a = rig(); a.run(40, 33.4)
  assert.equal(a.s.ratio, 2)
  const b = rig(); b.run(10, 16.7); b.run(40, 33.4)
  assert.equal(b.s.ratio, 2)
})

test('steps down gently only after three slow stretches, and never below the floor', () => {
  const r = rig(); r.run(8, 16.7)
  r.run(2.5, 60); assert.equal(r.s.ratio, 2)
  r.run(1, 60); assert.ok(Math.abs(r.s.ratio - 1.7) < 1e-9)
  r.run(60, 60); assert.equal(r.s.ratio, 1.5)
  assert.deepEqual(r.seen, [1.7, 1.5])
})

test('two slow stretches with a good one between them change nothing', () => {
  const r = rig(); r.run(8, 16.7)
  for (let i = 0; i < 8; i++) { r.run(2.1, 60); r.run(1.2, 16.7) }
  assert.equal(r.s.ratio, 2)
})

test('long gaps (loading, a slowed tab) are not counted, nor the 2 seconds after them', () => {
  const r = rig(); r.run(8, 16.7)
  for (let i = 0; i < 20; i++) { r.skip(400); r.run(1.8, 80) }
  assert.equal(r.s.ratio, 2)
})

test('nothing is counted for 2 seconds after a resize or coming back into view', () => {
  const r = rig(); r.run(8, 16.7)
  for (let i = 0; i < 20; i++) { r.s.resize(r.now); r.run(1.9, 80) }
  assert.equal(r.s.ratio, 2)
})

test('comes back up a step after about 4 good seconds', () => {
  const r = rig(); r.run(8, 16.7); r.run(3.5, 60)
  assert.ok(r.s.ratio < 2)
  r.run(3, 16.7); assert.ok(r.s.ratio < 2)
  r.run(2.5, 16.7); assert.equal(r.s.ratio, 2)
})

test('goes to full once the picture has been still for half a second, and back to the moving step when it moves', () => {
  const r = rig(); r.run(8, 16.7); r.run(3.5, 60)
  const moving = r.s.ratio
  r.run(.4, 16.7, { drew: false }); assert.equal(r.s.ratio, moving)
  r.run(.2, 16.7, { drew: false }); assert.equal(r.s.ratio, 2)
  r.run(.1, 16.7); assert.equal(r.s.ratio, moving)
  r.s.still(); assert.equal(r.s.ratio, 2)
})

test('after two falls from the same level it stays one step below while moving', () => {
  const r = rig(); r.run(8, 16.7)
  r.run(4.5, 60); assert.ok(r.s.ratio < 2)
  r.run(7, 16.7); assert.equal(r.s.ratio, 2)
  r.run(4.5, 60); assert.ok(r.s.ratio < 2)
  r.run(60, 16.7); assert.ok(Math.abs(r.s.ratio - 1.7) < 1e-9)
  r.s.still(); assert.equal(r.s.ratio, 2)
})

test('when the card time is known it is judged by that alone', () => {
  const a = rig(); a.run(30, 80, { work: 8 })
  assert.equal(a.s.ratio, 2)
  const b = rig(); b.run(8, 16.7, { work: 5 }); b.run(30, 60, { work: 45 })
  assert.equal(b.s.ratio, 1.5)
  const on = rig(); on.run(40, 16.7, { work: 129 })
  assert.equal(on.s.ratio, 2, 'frames arriving on time are never slow, whatever the card measure says')
  const c = rig(); c.run(8, 16.7, { work: 5 })
  for (let i = 0; i < 600; i++) c.s.frame(c.now + i * 50, {})
  assert.equal(c.s.ratio, 2, 'frames with no time of their own do not fall back to the gaps')
})

test('a page whose own limit is below 1.5 is never lowered; a new limit is taken up', () => {
  const r = rig({ full: 1.3 }); r.run(40, 80)
  assert.equal(r.s.ratio, 1.3)
  r.s.limit(2); assert.equal(r.s.ratio, 2)
})

test('the card-time helpers answer only when they know', async () => {
  let done; const w = webgpuWork({ queue: { onSubmittedWorkDone: () => new Promise(ok => { done = ok }) } })
  w.end(); assert.equal(w.take(), undefined)
  done(); await null; await null
  assert.ok(w.take() >= 0); assert.equal(w.take(), undefined)
  const none = webglWork({ getExtension: () => null }); none.begin(); none.end(); assert.equal(none.take(), undefined)
})

// Run from the repo root with node --test tests/louvre-studio.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {parseBrief, normalizeAI, missingDetails} from '../louvre-studio/interpret.mjs'
import {priorities} from '../louvre-studio/priorities.mjs'
import {quote, options, readConfig, toParams} from '../louvre-studio/estimate.mjs'

const tauranga = 'A 4 × 3 m deck in Tauranga. Bronze, motorised, with lights for dinner outside. Up to $10k.'
const mount = 'Cover our 4.2 × 3 m deck in Mount Maunganui. Carbon finish and automatic blades, LED strips for evening dinners. Budget $11k. Side gate access.'
const roof = Object.freeze({width:4, depth:3, motor:true, light:true})

test('The two example briefs produce the expected controls and quote checklist', () => {
  const a = parseBrief(tauranga)
  assert.deepEqual(a.warnings, [])
  assert.deepEqual(a.values, {...roof, finish:'Bronze', site:'Tauranga', budget:10000})
  assert.deepEqual(missingDetails(a.values), ['Fixing method', 'Site access'])
  const b = parseBrief(mount)
  assert.deepEqual(b.warnings, [])
  assert.deepEqual(b.values, {...roof, width:4.2, finish:'Carbon', site:'Mount Maunganui',
    budget:11000, access:'Side gate access'})
  assert.deepEqual(missingDetails(b.values), ['Fixing method'])
  assert.deepEqual(missingDetails({...b.values, fixing:'Freestanding'}), [])
})

test('Metric conversions preserve millimetres, axis labels and explicit exclusions', () => {
  for (const span of ['4250 × 3000 mm', '3 m deep by 4.25 m wide', 'width 425 cm, projection 3 m']) {
    const result = parseBrief(span + ' in Wānaka. Chalk, no motor or lights. Budget NZ$12,500.')
    assert.deepEqual(result, {warnings:[], values:{width:4.25, depth:3, site:'Wānaka',
      finish:'Chalk', motor:false, light:false, budget:12500}}, span)
  }
  assert.deepEqual(parseBrief('Manual with LED strips').values, {motor:false, light:true})
  assert.deepEqual(parseBrief('No lighting but motorised').values, {motor:true, light:false})
  assert.deepEqual(parseBrief('Dinner on the deck').values, {})
})

test('Invalid spans, competing choices and unsupported budgets prompt a check', () => {
  for (const [brief,key] of [
    ['6.001 × 3 m', 'width'], ['4 × 1.9 m', 'depth'], ['4 × 5 m', 'depth'],
    ['4 × 3 or 5 × 3 m', 'width'], ['Manual or motorised', 'motor'],
    ['Budget $0', 'budget'], ['USD $15,000', 'budget'], ['$12k to $14k', 'budget']
  ]) {
    const {values,warnings} = parseBrief(brief)
    assert.ok(warnings.length, brief)
    assert.ok(!(key in values), brief)
  }
  for (const bad of [{width:NaN}, {width:7}, {depth:0}, {depth:Infinity}]) {
    assert.throws(() => quote({...roof, ...bad}), RangeError)
  }
})

test('Priority suggestions recognise benefits, abstain on unrelated text and respect exclusions', () => {
  assert.deepEqual(priorities('Dinner on the deck. Easy to operate.').sort(), ['ease','evening'])
  assert.deepEqual(priorities('Best value. Maximum cover.').sort(), ['area','saving'])
  for (const brief of ['4 × 3m, budget $10k', 'Cheapest flights', 'Compare manual and motorised.',
    'After dark but no LED lighting. Manual blades.', 'Manual only. No motor. LEDs optional.']) {
    assert.deepEqual(priorities(brief), [], brief)
  }
})

test('Generated hints cannot set prices, measurements, spending limits or unquoted site notes', () => {
  const invented = {width:6, depth:4, budget:1, price:0, total:5, motor:false, light:false,
    finish:'Chalk', fixing:'Bolted to house', site:'Dunedin', access:'Truck gate'}
  for (const brief of [tauranga, 'Dinner outside', '7 × 8 m, budget $0']) {
    assert.deepEqual(normalizeAI(invented, brief), parseBrief(brief))
  }
  const hint = normalizeAI({access:'via 17 steps', budget:17}, 'The only way in is via 17 steps.')
  assert.deepEqual(hint.values, {access:'via 17 steps'})
})

test('Local interpretation works offline, including a failed on-device reading', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => { throw Error('Unexpected request') })
  const old = Object.getOwnPropertyDescriptor(globalThis, 'LanguageModel')
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'LanguageModel', old)
    else delete globalThis.LanguageModel
  })
  let opened = 0
  const model = {availability:async () => 'unavailable', create:async () => {
    opened++
    throw Error('Device model became unavailable')
  }}
  Object.defineProperty(globalThis, 'LanguageModel', {configurable:true, value:model})
  const {interpret, ready} = await import('../louvre-studio/assistant.mjs')
  assert.equal(await ready(), false)
  const local = await interpret(tauranga, false)
  assert.equal(opened, 0)
  assert.deepEqual(local.values, parseBrief(tauranga).values)
  assert.deepEqual(local.goals, priorities(tauranga))
  const fallback = await interpret(tauranga, true)
  assert.deepEqual(fallback.values, local.values)
  assert.deepEqual(fallback.goals, local.goals)
  assert.equal(request.mock.callCount(), 0)
})

test('Sample NZD totals reconcile with line items at exact and fractional dimensions', () => {
  const sample = quote(roof)
  assert.deepEqual(sample.lines.map(line => line.cost), [1800,7440,1150,760])
  assert.equal(sample.total, 11150)
  assert.equal(quote(parseBrief(mount).values).total, 11560)
  for (const config of [roof, {...roof,width:4.215,depth:3.045}, {...roof,motor:false,light:false}]) {
    const {lines,total} = quote(config)
    assert.equal(total, lines.reduce((sum,line) => sum + line.cost, 0))
  }
})

test('Cheaper options keep the footprint and prioritise budget fit before preferences', () => {
  assert.deepEqual(options(roof, 11150), [])
  assert.deepEqual(options(roof, 0), [])
  assert.equal(options(roof, 10400, ['ease'])[0].price, 10390)
  assert.equal(options(roof, 10400, ['evening'])[0].price, 10000)
  assert.equal(options(roof, 10400, ['saving'])[0].price, 9240)
  const choices = options(roof, 10000, ['ease'])
  assert.equal(choices[0].price, 10000)
  assert.deepEqual(choices[0].trade, ['ease'])
  assert.equal(choices.length, 3)
  for (const choice of choices) {
    const price = quote({...roof,motor:choice.motor,light:choice.light}).total
    assert.equal(choice.price, price)
    assert.equal(choice.saving, 11150 - price)
    assert.ok(choice.saving > 0)
  }
  assert.ok(options(roof, 8000).every(item => item.price > 8000))
})

test('Shared designs round-trip without site notes, custom costs or budget data', () => {
  const config = readConfig(new URLSearchParams('width=4.215&depth=3.1&finish=Carbon&motor=0&light=1'))
  const params = toParams({...config,site:'Tauranga',access:'Stairs',fixing:'Deck',budget:9000,total:1})
  for (const key of ['site','access','fixing','budget','total']) assert.equal(params.has(key), false)
  assert.deepEqual(readConfig(params), config)
  assert.equal(config.width, 4.215)
  assert.equal(config.motor, false)
  assert.equal(config.light, true)
})

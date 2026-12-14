import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {flatten,clockOf} from '../waitemata-tides/tide.js'
import {calendar,exposure,hm,section} from './shore-model.mjs'
const events=flatten(JSON.parse(readFileSync(new URL('../waitemata-tides/data/events.json',import.meta.url))))
test('Shore study covers local days across both Auckland daylight saving transitions',()=>{
  for(const [date,len] of [['2026-04-05',1500],['2026-09-27',1380],['2026-12-14',1440]]){
    const day=calendar(events,date)
    assert.equal(day.samples.length,len)
    for(const e of day.turns){
      const s=day.samples[e.minute]
      assert.equal(s.height,e.h)
      assert.equal(clockOf(s.t),e.clock)
      assert.ok(s.exact)
    }
    assert.ok(day.samples[day.best].alt>0)
    assert.equal(exposure(day,0).duration,0)
    assert.equal(exposure(day,5).duration,day.last-day.first+1)
    const {periods,duration}=exposure(day,1.6)
    assert.ok(periods.length&&duration>0)
    assert.equal(periods.reduce((n,p)=>n+p.end-p.start,0),duration)
    for(const {start,end} of periods){
      const test=s=>s.alt>0&&s.height<1.6
      assert.ok(day.samples.slice(start,end).every(test))
      assert.ok(!test(day.samples[start-1])&&!test(day.samples[end]))
    }
  }
})
test('Skip partial days, impossible dates and missing data',()=>{
  for(const date of ['2025-01-01','2026-02-31','2029-12-31','foo','2090-12-14'])assert.equal(calendar(events,date),null)
  assert.equal(calendar([],'2026-12-14'),null)
})
test('Waterline semantics and duration',()=>{
  assert.equal(hm(98),'1h 38m')
  assert.equal(section(.8,1.2),'0.40 m above water')
  assert.equal(section(1.5,1.2),'0.30 m under water')
  assert.equal(section(1.2001,1.2),'At the waterline')
})

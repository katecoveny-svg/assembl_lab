import test from 'node:test'
import assert from 'node:assert/strict'
import {studies,selection,brief} from './cases.mjs'
import {passage,berth,stay,weekend,assembly,building,arrivals} from './models.mjs'
import {seasons,solar,instant,garden,shadeRay,exposure,lot,bladeCentre} from './seasons.mjs'
import {horizon} from './horizon.mjs'
import {draw} from './plans.mjs'

test('saved scenarios are bounded, separate by study and never contain free text',()=>{
  for(const [id,s] of Object.entries(studies)){
    const {codec}=s
    for(const [key,[lo,hi]] of Object.entries(codec.spec)){
      for(const value of [lo,hi]){
        const state={...codec.make(),[key]:value}
        const token=codec.pack({...state,hidden:'private note'})
        assert.deepEqual(codec.unpack(token),state)
        assert.ok(!token.includes('private'))
        assert.equal(codec.unpack(token+'.0'),null)
        for(const other of Object.values(studies))if(other!==s)assert.equal(other.codec.unpack(token),null)
      }
      for(const value of [lo-1,hi+1,null,NaN,.4,'998'])assert.throws(()=>codec.pack({...codec.make(),[key]:value}),RangeError)
    }
    for(const fields of [s.preset,s.compare,{}]){
      const state={...codec.make(),...fields}
      const d=s.read(state)
      const url='https://example.org/studies/?scene='+id+'#decision='+codec.pack(state)
      const body=brief(s,state,d,url)
      assert.match(body,/Illustrative/)
      assert.ok(body.endsWith(url))
      for(const [value,label] of d.metrics)assert.ok(body.includes(label+' — '+value))
      const svg=draw(id,state,d)
      assert.doesNotMatch(svg,/NaN|Infinity|undefined/)
      assert.match(svg,/<svg/)
    }
  }
  assert.equal(selection('__proto__'),studies.seasons)
  assert.equal(selection('constructor'),studies.seasons)
})

test('Auckland civil daylight time, solstices and grid bearings',()=>{
  assert.equal(solar(94,48).offset,'NZDT')
  assert.equal(solar(95,48).offset,'NZST')
  assert.equal(solar(269,48).offset,'NZST')
  assert.equal(solar(270,48).offset,'NZDT')
  assert.equal(instant(1,48).toISOString(),'2025-12-31T23:00:00.000Z')
  for(const [day,q,lo,hi] of [[172,50,29,31],[355,53,75,78]]){
    const {dir:[east,up,south],pos}=solar(day,q)
    assert.ok(pos.elevation>lo&&pos.elevation<hi,String(pos.elevation))
    assert.ok(Math.abs(Math.hypot(east,up,south)-1)<1e-5)
    assert.ok(south<0&&up>0)
  }
  assert.ok(solar(172,37).dir[0]>0)
  assert.ok(solar(172,65).dir[0]<0)
  assert.equal(horizon.angles.length,360/horizon.step)
  assert.equal(horizon.counts.reduce((a,b)=>a+b,0),52750)
  assert.ok(horizon.angles.every(a=>Number.isFinite(a)&&a>=0&&a<3))
})

test('rays use the same louvre pivot, chord and thickness as the 3D model',()=>{
  const sun={light:true,dir:[0,1,0]}
  assert.equal(shadeRay(-2,.19,bladeCentre(3),sun.dir,0),'louvre')
  assert.equal(shadeRay(-2,.19,bladeCentre(3)+.09,sun.dir,90),'')
  assert.equal(shadeRay(-2,.19,bladeCentre(3),sun.dir,90),'louvre')
  assert.equal(shadeRay(-2,.19,0,[0,-1,0],0),'horizon')
  assert.equal(shadeRay(-2,.19,0,[0,.23,1],90),'building or fence')
  assert.equal(exposure(lot.deck,sun,0).percent,0)
  assert.ok(exposure(lot.deck,sun,90).percent>80)
  assert.equal(exposure(lot.pool,sun,0).percent,100)
  const dawn=garden({...seasons.make(),t:47,clock:24})
  assert.deepEqual([dawn.deck.percent,dawn.pool.percent,dawn.roof],[0,0,0])
  const summer=garden({...seasons.make(),t:2,clock:54,open:0})
  const open=garden({...seasons.make(),t:2,clock:54,open:80})
  assert.ok(open.deck.percent>summer.deck.percent)
  assert.equal(open.roof,summer.roof)
  assert.equal(open.pool.cells.length,621)
})

test('tender limit is after both allowances and fuel is for both legs',()=>{
  const p=ext=>passage({...berth.make(),ext})
  assert.equal(p(0).gap,-140)
  assert.equal(p(13).status,'Overlap')
  assert.equal(p(14).gap,0)
  assert.equal(p(14).status,'At limit')
  assert.equal(p(40).gap,74)
  assert.equal(p(40).fit.ok,true)
  assert.equal(Math.round(p(0).time*60),147)
  assert.equal(Math.round(p(0).litres),232)
  assert.equal(p(0).nm,44)
  let progress=-1
  for(let t=0;t<=100;t++){
    const s=passage({...berth.make(),t})
    assert.ok(s.progress>=progress&&s.progress<=1)
    progress=s.progress
    assert.ok([s.x,s.z,s.yaw].every(Number.isFinite))
    if(t===56)assert.equal(s.where,'Man O’ War')
    if(t===100)assert.ok(Math.hypot(s.x-p(0).x,s.z-p(0).z)<1e-6)
  }
})

test('the gate, drawn bay and staged placements agree across both approaches',()=>{
  const run=(gate,t=47,yard=0,corridor=0)=>assembly({...building.make(),gate,t,yard,corridor})
  assert.equal(run(280).spare,-500)
  assert.equal(run(329).blocked,true)
  assert.equal(run(330).spare,0)
  assert.equal(run(330).blocked,false)
  assert.equal(run(350).route,'Front closed')
  assert.equal(run(350,45,1,1).route,'Side route shown')
  assert.equal(run(350,99,1,1).route,'Front open')
  for(const yard of [0,1]){
    for(let t=35;t<72;t++){
      const stop=run(280,t,yard)
      assert.equal(stop.blocked,true)
      assert.ok(stop.mz-2.11>1.96)
      assert.equal(stop.placed,0)
      assert.equal(stop.hook,false)
      const d=run(350,t,yard)
      assert.equal(d.working,true)
      assert.equal(d.placed,t<55?0:1)
      if(d.height>.05)assert.equal(d.hook,true)
      assert.ok(d.my+2.861+.47<6.512)
    }
    assert.equal(run(350,72,yard).placed,2)
    assert.equal(run(280,72,yard).working,false)
  }
})

test('the host request follows the selected approach and rainy itinerary',()=>{
  const state=stay.make()
  const arrival=weekend(state)
  const lunch=weekend({...state,t:50,activity:2,weather:1,group:5})
  const clear=weekend({...state,t:50,activity:2,weather:0})
  const steps=weekend({...state,path:0})
  assert.equal(arrival.when,'Fri 16:00')
  assert.equal(arrival.arrival,arrivals[1])
  assert.equal(steps.arrival,arrivals[0])
  assert.equal(lunch.when,'Sat 14:00')
  assert.equal(lunch.action,'Sketch by the windows')
  assert.equal(clear.action,'Sketch the inlet')
  assert.equal(lunch.destination,'Fire room')
  assert.ok(lunch.notes.some(s=>s.includes('5 guests')))
  assert.equal(weekend({...state,t:100}).when,'Sun 12:00')
  assert.ok(weekend({...state,t:18}).daylight===false)
})

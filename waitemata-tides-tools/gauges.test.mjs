import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {observation,current,source,validCode,stations} from '../waitemata-tides/gauge.js'
import {decode} from '../waitemata-tides/watch.js'
import {glance,clockOf,dateOf,flatten} from '../waitemata-tides/tide.js'
import {terrainData} from '../waitemata-tides/rangitoto.js'
const t=Date.parse('2026-12-14T21:36:00Z')/1000
function sensor(sensorCode='40',change=.22,base=1.2){
 const data=[]
 for(let i=0;i<820;i++){
   const ts=new Date(1000*(t-15*i)).toISOString().replace('.000Z','Z')
   data.push({ts,val:base+change*(1-i/120),qc:''})
 }
 return {series:{station:'AUCT',domain:'coastal',name:'water-height',method:'15s',aspect:'nil',sensorCode},
   latitude:stations.AUCT.lat,longitude:stations.AUCT.lon,valueUnit:'m',data}
}
const read=(...payload)=>observation(payload,'AUCT',t+36)
test('independent relative changes agree even with unrelated sensor zeroes',()=>{
  const good=read(sensor('41',.225,4),sensor('40',.22,3.1))
  assert.equal(good.status,'observed')
  assert.equal(good.sensor,'40')
  assert.equal(good.count,2)
  assert.equal(good.cm,22)
  assert.equal(good.trace.at(-1),0)
  assert.equal(good.trace.length,91)
  assert.deepEqual(Object.keys(good).sort(),['cm','code','count','sensor','status','t','trace'])
  assert.equal(read(sensor(),sensor('41',-.15)).status,'disagree')
  assert.equal(read(sensor(),sensor('40')).status,'disagree')
  assert.equal(read(sensor('41')).count,1)
  assert.equal(read(sensor('40',-.2,3)).cm,-20)
  assert.deepEqual(current(good,t+301),{code:'AUCT',status:'stale',t})
  assert.equal(current(good,t+300).status,'observed')
  assert.equal(current(good,t-1).status,'unavailable')
  assert.equal(observation([sensor()],'AUCT',t+500).status,'stale')
})
test('wrong station, units, aspect, QC, spikes and missing samples cannot turn into a reading',()=>{
  const s=sensor()
  for(const patch of [{domain:'seismic'},{method:'1s'},{aspect:'de-tided'},{name:'residual'},{station:'GIST'},{sensorCode:'30'}]){
    assert.equal(read({...s,series:{...s.series,...patch}}).status,'unavailable')
  }
  for(const patch of [{latitude:-35},{longitude:null},{valueUnit:'cm'},{data:[]}])assert.equal(read({...s,...patch}).status,'unavailable')
  for(const value of [null,NaN,100,'1',-3]){
    const f=sensor();for(let i=120;i<124;i++)f.data[i].val=value
    assert.equal(read(f).status,'unavailable')
  }
  const gap=sensor();gap.data.splice(120,8)
  assert.equal(read(gap).status,'unavailable')
  const spike=sensor();spike.data[1].val=16.4
  assert.equal(read(spike).cm,22)
  const flagged=sensor();flagged.data.forEach(r=>r.qc='unknown')
  assert.equal(read(flagged).status,'unavailable')
  const duplicate=sensor();duplicate.data.push({...duplicate.data[0],val:3})
  assert.equal(read(duplicate).status,'unavailable')
  assert.equal(observation([s],'WLGT',t+36).status,'unavailable')
  assert.equal(validCode('__proto__'),false)
  assert.throws(()=>source('AUCT/../test'))
})
test('overlapping GeoNet publications are checked in the windows used for the observation',()=>{
  const s=sensor('41',-.21,5)
  const reference=read(s)
  const repeat=structuredClone(s)
  repeat.data.push(...s.data,...s.data.slice(0,20))
  assert.deepEqual(read(repeat),reference)
  const historic=structuredClone(repeat)
  // Conflict inside a mid-trace window only. Never publish either value.
  historic.data.push({...s.data[328],val:s.data[328].val+.016})
  for(const d of [historic.data,historic.data.slice().reverse()]){
    const a=read({...historic,data:d})
    assert.equal(a.cm,reference.cm)
    assert.equal(a.t,t)
    assert.equal(a.trace[90-41],null)
    assert.equal(a.trace.filter(v=>v===null).length,1)
  }
  for(const i of [0,1,7,120,123,127]){
    const clash=structuredClone(historic)
    clash.data.push({...s.data[i],val:s.data[i].val+.001},s.data[i])
    assert.equal(read(clash).status,'unavailable')
    assert.equal(read(clash,sensor('40',-.22,5)).count,1)
  }
  const excess={...s,data:Array(4).fill(s.data).flat()}
  assert.equal(read(excess).status,'unavailable')
})
const data=key=>readFileSync(new URL('../waitemata-tides/data/'+key,import.meta.url))
test('six complete sets of LINZ extrema maintain local clock and boundaries through daylight saving',()=>{
 let count=0
 for(const id of Object.keys(stations)){
   const raw=JSON.parse(data(id==='AUCT'?'events.json':id+'.json'))
   const events=id==='AUCT'?flatten(raw):decode(raw,id)
   count+=events.length
   assert.match(source(id),/tilde\.geonet\.org\.nz\/v4\/data\/coastal\/[A-Z]{4}\/water-height\/-\/15s\/nil\/latest\/6h/)
   assert.equal(dateOf(events[0].t),'2025-01-01')
   assert.equal(dateOf(events.at(-1).t),'2029-12-31')
   for(const instant of ['2026-04-04T13:59Z','2026-04-04T14:00Z','2026-09-26T13:59Z','2026-09-26T14:00Z','2026-12-14T11:00Z']){
     const tide=glance(events,Date.parse(instant)/1000)
     assert.ok(tide?.now&&Number.isFinite(tide.now.h))
   }
   if(id!=='AUCT')assert.throws(()=>decode({...raw,name:'Test'},id))
 }
 assert.equal(count,42341)
 assert.equal(clockOf(Date.parse('2026-04-04T14:00Z')/1000),'02:00')
 assert.equal(clockOf(Date.parse('2026-09-26T14:00Z')/1000),'03:00')
})
test('Rangitoto camera has complete land data and rejects a truncated response',()=>{
 const bin=data('rangitoto.bin')
 const buf=bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.length)
 const {points,indices}=terrainData(buf)
 assert.equal(points.length,18266*3)
 assert.equal(indices.length,34898*3)
 assert.ok(indices.every(v=>v<18266))
 assert.throws(()=>terrainData(buf.slice(0,-4)))
})

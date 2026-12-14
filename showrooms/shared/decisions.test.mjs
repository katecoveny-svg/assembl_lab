import test from 'node:test'
import assert from 'node:assert/strict'
import {sceneStore,playhead} from './decision.mjs'
import {coastal,fit,pose,fitText,products,selection,brief,schedule} from './coastal.mjs'
import {plan} from '../coastal-house/fit.mjs'

test('a room roundtrips both ends of every range, with no added fields or text',()=>{
  const s=coastal.make()
  for(const [key,[lo,hi]] of Object.entries(coastal.spec)){
    for(const x of [lo,hi]){
      const state={...s,[key]:x}
      assert.deepEqual(coastal.unpack(coastal.pack(state)),state)
    }
    for(const x of [lo-1,hi+1,1.5,NaN,'abc'])assert.throws(()=>coastal.pack({...s,[key]:x}),/Invalid/)
  }
  for(const t of ['','v1.ch.',coastal.pack(s)+'.0',coastal.pack(s).replace('v1.','v2.'),coastal.pack(s).replace('ch.0.','ch.00.'),'a'.repeat(363),'<img onerror=1>'])assert.equal(coastal.unpack(t),null)
  assert.equal(coastal.pack({...s,client:'personal'}),coastal.pack(s))
})
test('a shared decision overrides the browser save without replacing it',()=>{
  const s=coastal.make()
  const old=coastal.pack({...s,q0:3})
  const shared=coastal.pack({...s,q3:1,f3:2,progress:91})
  const prev=globalThis.localStorage
  let current=old
  try{
    globalThis.localStorage={getItem(){return current},setItem(key,v){current=v}}
    const loc=new URL('https://example.org/showrooms/coastal-house/?ignore=1#decision='+shared)
    const store=sceneStore(coastal,loc)
    assert.equal(store.source,'shared')
    assert.equal(store.token,shared)
    assert.equal(store.url(),'https://example.org/showrooms/coastal-house/#decision='+shared)
    assert.equal(current,old)
    store.patch({q1:2})
    assert.equal(current,old)
    assert.equal(store.save(),true)
    assert.equal(current,store.token)
    loc.hash='#decision=corrupt'
    assert.equal(sceneStore(coastal,loc).source,'invalid')
    assert.deepEqual(sceneStore(coastal,loc).value,s)
    loc.hash=''
    assert.equal(sceneStore(coastal,loc).source,'saved')
  }finally{globalThis.localStorage=prev}
})
test('ID, option, quantity, date, lighting and return URL stay together in all outputs',()=>{
  const s={...coastal.make(),q3:12,f3:2,q0:2,f0:1,mode:1,door:840,light:1}
  const url='https://lab.assembl.co.nz/showrooms/coastal-house/#decision='+coastal.pack(s)
  assert.equal(selection(s).length,2)
  assert.equal(new Set(products.map(p=>p.id)).size,6)
  for(const text of [brief(s,url),schedule(s,url)]){
    for(const value of ['CH-04-3','CH-01-2','12','Kelp wool','Honed charcoal','14 Dec 2026','Dusk',url,'840','Door too narrow','Example dimensions'])assert.ok(text.includes(value),value)
    assert.doesNotMatch(text,/CH-02/)
  }
  assert.equal(schedule(s,url).trim().split('\r\n').length,3)
})
test('door and head checks have independent inclusive thresholds',()=>{
  const s={...coastal.make(),clear:25,door:1050,head:1000}
  assert.equal(fit(s).across,0)
  assert.equal(fit(s).above,0)
  assert.equal(fit(s).ok,true)
  assert.equal(fit({...s,door:1049}).reason,'Door too narrow')
  assert.equal(fit({...s,head:999}).reason,'Door too low')
  const p=pose({...s,door:1049,progress:100})
  assert.equal(p.stop,20)
  assert.ok(Math.abs(p.z-1.675)<1e-8)
  assert.equal(p.a,0)
})
test('the quarter-turn uses the continuous swept outline, even at one mm short',()=>{
  const s={...coastal.make(),progress:100}
  const D=Math.ceil(Math.hypot(3300,1000)+2*s.clear)
  assert.equal(fit({...s,turn:D}).ok,true)
  for(const turn of [3350,3351,3400,D-1]){
    const p=pose({...s,turn})
    assert.equal(p.ok,false)
    assert.equal(p.gate,true)
    assert.ok(Math.abs(p.length*Math.cos(p.a)+p.width*Math.sin(p.a)+2*s.clear-turn)<1e-5)
    assert.equal(p.x,0)
    assert.match(fitText({...s,turn}),/short/)
  }
  assert.ok(Math.abs(pose({...s,turn:3000}).z+1.325)<1e-8)
})
test('example paths stop where modelled, can scrub backwards, and avoid non-finite SVG coordinates',()=>{
  const s=coastal.make()
  for(const item of [0,1])for(const door of [600,1050,1600])for(const turn of [1800,3330,3449,5000])for(const clear of [0,25,100]){
    const q={...s,item,door,turn,clear}
    let last=pose(q)
    for(let progress=0;progress<=100;progress++){
      const p=pose({...q,progress})
      assert.ok(p.x>=last.x&&p.a>=last.a&&p.z<=last.z)
      if(progress>Math.ceil(p.stop))assert.deepEqual([p.x,p.z,p.a],[last.x,last.z,last.a])
      last=p
    }
    assert.deepEqual(pose(q),pose({...q,progress:0}))
    assert.doesNotMatch(plan({...q,progress:100}),/NaN|undefined|Infinity/)
  }
})
test('the shared playhead pauses on tab change and replays from zero after the end',()=>{
  const prev={document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame}
  try{
    let run,value=100,hidden
    globalThis.document={hidden:true,addEventListener(e,cb){hidden=cb},removeEventListener(){}}
    globalThis.requestAnimationFrame=cb=>{run=cb;return 1}
    globalThis.cancelAnimationFrame=()=>{}
    const clock=playhead({get:()=>value,set:t=>value=t,duration:1000})
    clock.play()
    assert.equal(value,0)
    run(0);run(100);assert.equal(value,10)
    hidden();assert.equal(clock.playing,false)
    clock.play();for(let i=0;i<10;i++)run(i*100)
    assert.equal(value,100)
    assert.equal(clock.playing,false)
  }finally{Object.assign(globalThis,prev)}
})

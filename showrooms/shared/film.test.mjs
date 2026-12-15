import {test} from 'node:test'
import assert from 'node:assert/strict'
import {coastal,fit,products} from './coastal.mjs'
import {reel,rate} from '../coastal-house/film.mjs'
import {muxMp4,boxes} from './mp4.mjs'
import {timingReport} from '../coastal-house/trial.mjs'
import {width,height,windows,columns,rows,gutter} from '../coastal-house/print.mjs'

test('every product clip uses the selected view and option, without visitor information',()=>{
  for(const [selected,item] of products.entries())for(const [i,option] of item.options.entries()){
    const state={...coastal.make(),selected,['f'+selected]:i,notes:'private',progress:32}
    const raw=JSON.stringify(state),film=reel(state)
    assert.equal(film.total,rate*6)
    assert.equal(film.at(0).shot,'room')
    assert.ok(film.at(rate*3-1).dolly>.99)
    const hero=film.at(rate*3)
    assert.equal(hero.view,selected+1)
    assert.ok(hero.label.includes(option[0])&&hero.label.includes(item.id+'-'+(i+1)))
    assert.ok(film.file.includes(item.id+'-'+(i+1)))
    assert.doesNotMatch(JSON.stringify([hero,film.title,film.file]),/private/)
    assert.equal(JSON.stringify(state),raw)
  }
})
test('all delivery clips stop at first contact and only show an arrival after a clear carry',()=>{
  for(const patch of [{door:1000},{head:900},{turn:3200},{turn:3400},{turn:3498},{turn:3499},{item:1,door:910},{turn:4000}]){
    const state={...coastal.make(),...patch,mode:1,progress:92}
    const f=fit(state),film=reel(state)
    assert.equal(film.total,rate*7)
    let last=-1
    for(let i=0;i<film.total;i++){
      const shot=film.at(i)
      if(shot.shot!=='passage'){
        assert.ok(f.ok&&i>=rate*5)
        assert.equal(shot.view,state.item+1)
        assert.match(shot.caption,/CHECK WITH SUPPLIER/)
      }else{
        assert.ok(shot.progress<=f.stop&&shot.progress>=last)
        last=shot.progress
      }
    }
    assert.equal(last,f.stop)
    if(!f.ok)assert.match(film.at(film.total-1).label,/mm short/)
  }
})
test('MP4 tables precede media data and video timing is opt-in',()=>{
  const out=muxMp4({width:960,height:540,timescale:24000,avcC:new Uint8Array([1,2,3]),
    samples:[{data:new Uint8Array([3,4,5]),key:true,dur:1000}]})
  const top=boxes(out)
  assert.deepEqual(top.map(a=>a[0]),['ftyp','moov','mdat'])
  assert.equal(top.at(-1)[2],11)
  assert.equal(top.reduce((n,v)=>n+v[2],0),out.length)
  const record=timingReport(coastal.make(),'webgl',{'clip-ready':7,'clip-saved':9},[],[5.8972,-6,NaN,'test'])
  assert.deepEqual(record.clipSeconds,[5.897])
  assert.equal(record.productionMinutes,null)
  assert.equal(record.received,null)
  assert.equal(record.qualified,null)
})
test('print windows cover the frame once with a bounded drawing buffer',()=>{
  const parts=windows(),origins=new Set()
  assert.equal(parts.length,24)
  assert.equal(parts.reduce((sum,p)=>sum+p.w*p.h,0),width*height)
  for(const [index,p] of parts.entries()){
    assert.equal(p.x,index%columns*width/columns)
    assert.equal(p.y,Math.floor(index/columns)*height/rows)
    assert.equal(p.left+gutter,p.x)
    assert.equal(p.top+gutter,p.y)
    assert.equal(p.bufferW,p.w+2*gutter)
    assert.equal(p.bufferH,p.h+2*gutter)
    assert.ok(p.bufferW*p.bufferH<1500000)
    origins.add([p.x,p.y].join('/'))
  }
  assert.equal(origins.size,parts.length)
})

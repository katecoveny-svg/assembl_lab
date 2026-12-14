import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {timingReport,campaignBrief} from '../coastal-house/trial.mjs'
import {coastal,products,lights} from './coastal.mjs'

test('draft actions and campaign exports use distinct controls in each showroom',()=>{
  for(const name of ['coastal-house','studies']){
    const doc=readFileSync(new URL('../'+name+'/index.html',import.meta.url),'utf8')
    const ids=Array.from(doc.matchAll(/\sid="([^"]+)"/g),m=>m[1])
    assert.ok(ids.length>10)
    assert.equal(ids.length,new Set(ids).size,'Ambiguous controls in '+name)
  }
})
test('trial measurements never infer a buyer, approval or labour from an elapsed time',()=>{
  const s={...coastal.make(),q0:2,q1:1}
  const report=timingReport(s,'webgl',{'prepared-brief':1.6,'copied-brief':22,controls:0},[.424,.37])
  assert.equal(report.prepared,true)
  assert.equal(report.savedBrief,true)
  assert.equal(report.units,3)
  assert.equal(report.productLines,2)
  assert.deepEqual(report.artworkSeconds,[.424,.37])
  assert.equal(report.received,null)
  assert.equal(report.qualified,null)
  assert.equal(report.productionMinutes,null)
  assert.equal(timingReport(s,'stills',{},[]).prepared,false)
})
test('no unknown keys, free text, URLs or unvalidated timing values in a trial report',()=>{
  const note='PRIVATE_ADDRESS'
  const s={...coastal.make(),door:899,notes:note,url:'https://example.test/?id=PRIVATE_ADDRESS'}
  const report=timingReport(s,note,{source:note,light:note,controls:-5,finish:.37,door:s.door},[NaN,-1,note,.8938])
  assert.deepEqual(report.artworkSeconds,[.894])
  assert.deepEqual(report.secondsSinceControlsOpened,{finish:.37})
  assert.doesNotMatch(JSON.stringify(report),/PRIVATE_ADDRESS|899|example.test/)
})
test('all 54 product, finish and light combinations create fact-based copy briefs for review',()=>{
  for(const [i,item] of products.entries())for(const [k,option] of item.options.entries())for(const [j,light] of lights.entries()){
    const s={...coastal.make(),selected:i,['f'+i]:k,light:j,notes:'PRIVATE_ADDRESS'}
    const copy=campaignBrief(s)
    for(const term of [item.id+'-'+(k+1),item.name,option[0],item.size,light+' light','Illustrative','supplier approval'])assert.ok(copy.includes(term),term)
    assert.ok(!copy.includes('PRIVATE_ADDRESS'))
  }
})

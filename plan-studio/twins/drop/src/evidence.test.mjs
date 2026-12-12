import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare,evidence,collect,report} from './evidence.mjs'
test('retain provenance and distinguish proposals from missing evidence',()=>{
  for(const [source,expected] of [['ai','Needs evidence'],['scaled','Derived'],['written','Direct source'],['survey','Direct source'],['proposed','Proposal'],['other','Unclassified']])assert.equal(evidence(source)[0],expected)
})
test('reference dimensions remain manual and reject invalid input',()=>{
  for(const n of [0,-2,NaN,Infinity])assert.equal(compare(1200,n),null)
  assert.deepEqual(compare(1200,1000),{known:1200,model:1000,difference:-200,ratio:1.2})
})
test('no names, mesh references or untagged objects in export',()=>{
  const obj={userData:{ifcClass:'IfcWall',source:'assumed',name:'private'}}
  const rows=collect({traverse(fn){fn(obj);fn({})}})
  assert.equal(rows.length,1)
  rows[0].decision='Checked'
  assert.equal(report(rows,null).rows[0].source,'assumed')
  assert.ok(!JSON.stringify(report(rows,null)).includes('private'))
  assert.equal(obj.userData.source,'assumed')
})

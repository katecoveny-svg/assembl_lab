import test from 'node:test'
import assert from 'node:assert/strict'
import {house,geometry,measures,initial,presets} from './src/model.mjs'
test('tent front and both roof slopes use editable ridge and span',()=>{
  const s={...initial(),width:12,length:9,height:8}
  const g=geometry(s)
  assert.ok(g.front<s.height&&g.front>g.back)
  assert.equal(g.glazing,s.width*g.front/2)
  assert.equal(measures(s).at(-1)[3],g.roofArea)
  assert.equal(g.loft,g.loftWidth*g.loftDepth)
  assert.ok(Math.abs(g.heightAt(-s.length)-g.back)<1e-8)
  assert.ok(Math.abs(g.heightAt(s.projection)-s.height)<1e-8)
  assert.ok(geometry({...s,projection:1}).glazing>g.glazing)
  assert.deepEqual(measures(s),measures({...s,cut:true}))
})
test('pavilion glazing, opaque walls, overhang and deck follow model edits',()=>{
  const s={...initial(),...house('Waiheke Pavilion'),width:10,height:4,deck:2}
  const g=geometry(s)
  assert.equal(g.glazing,40)
  assert.equal(g.walls,96)
  assert.equal(g.deckWidth*g.deck,20)
  assert.equal(g.span,11.3)
  assert.deepEqual(measures(s),measures({...s,cut:true}))
})
test('lighting has four separate zones and no default costs',()=>{
  for(const v of Object.values(presets))assert.equal(v.length,4)
  assert.deepEqual(initial().rates,{})
})
test('editable extents leave the loft inside the tapered roof',()=>{
  for(const length of [7,13])for(const projection of [.6,2.8])for(const height of [7,10]){
    const s={...initial(),length,projection,height}
    const g=geometry(s)
    assert.ok(g.loftWidth>0&&g.loftWidth<s.width)
    assert.ok(g.faces.flat(2).every(Number.isFinite))
    assert.ok(measures(s).every(row=>row[3]>0))
  }
})

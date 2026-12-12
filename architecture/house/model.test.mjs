import test from 'node:test'
import assert from 'node:assert/strict'
import {house,geometry,measures,initial,presets} from './src/model.mjs'
test('tent front and both roof slopes use editable ridge and span',()=>{
  const s={...initial(),width:12,length:9,height:8}
  const g=geometry(s)
  assert.equal(g.span,10)
  assert.equal(g.glazing,48)
  assert.equal(measures(s).at(-1)[3],210)
  assert.equal(g.loft,12*(1-3/8)*(9*.36))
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

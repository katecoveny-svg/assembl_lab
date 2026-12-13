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

import {choose,takeoff,specification,boards,mixers} from './src/products.mjs'
test('coastal glazing deducts the two openings from the gross walls',()=>{
  for(const width of [12,14,16]){
    const s={...initial(),...house('Coastal house'),width}
    const g=geometry(s)
    assert.ok(Math.abs(g.walls+g.glazing-2*(s.width+s.length)*s.height)<1e-9)
    assert.equal(g.glazing,width*(.52*s.height+.21*(s.height-.62)))
  }
})
test('supplier stock is calculated per row with one extra-stock allowance',()=>{
  let s={...initial(),...house('Coastal house'),width:12,deck:1.876,gap:4}
  s={...s,...choose(s,'board','TimberTech Slate Gray')}
  const t=takeoff(s,geometry(s).deckWidth)
  assert.equal(t.rows,10)
  assert.equal(t.pieces,2)
  assert.equal(t.count,20)
  assert.equal(takeoff({...s,extra:10},12).order,22)
  assert.equal(takeoff({...s,deck:1.9},12).rows,11)
  assert.equal(takeoff({...s,gap:0},12).rows,11)
  assert.equal(takeoff(s,12.1).pieces,3)
  assert.equal(takeoff(s,12,'Eva-Last Tiger Cove').pieces,3)
  const rows=measures(s)
  assert.ok(rows.find(r=>r[0]==='frameOnly'))
  assert.ok(!rows.find(r=>r[0]==='deck'))
  assert.equal(rows.find(r=>r[0]==='386343')[3],20)
})
test('specification distinguishes edited, unpriced and inactive product rates',()=>{
  let s=initial()
  s={...s,...choose(s,'mixer','Heirloom 101')}
  assert.equal(s.rates.T101KM,218.94)
  assert.match(specification(s,8),/T101KM.*Public reference/)
  s.rates.T101KM=0
  assert.match(specification(s,8),/0.00.*User rate/)
  s.rates.T101KM=null
  assert.match(specification(s,8),/Unpriced/)
  s={...s,...choose(s,'mixer','Elementi Neo Black')}
  assert.doesNotMatch(specification(s,8),/T101KM/)
  s={...s,...choose(s,'mixer','Heirloom 101')}
  assert.equal(s.rates.T101KM,null)
  assert.ok(!measures({...s,mixer:'Concept'}).some(([k])=>k==='T101KM'))
  for(const p of [...Object.values(boards),...Object.values(mixers)])assert.match(p.url,/^https:\/\//)
})
import {productLink} from './src/products.mjs'
test('product links only accept known codes and never accept a price',()=>{
  const s=productLink(initial(),new URLSearchParams('board=386343&mixer=T101KM&price=1'))
  assert.equal(s.board,'TimberTech Slate Gray')
  assert.equal(s.mixer,'Heirloom 101')
  assert.equal(s.rates['386343'],186.96)
  assert.deepEqual(productLink(initial(),new URLSearchParams('board=unknown&mixer=bad')),initial())
})
import {onRequest} from '../../functions/nz-planting-studio/_middleware.js'
test('only a plain Architecture bookmark moves, leaving embeds and designs intact',()=>{
  const resolve=(p,method='GET')=>onRequest({request:new Request('https://lab.local/nz-planting-studio/'+p,{method}),next:()=>null})
  for(const path of ['paint-studio.html','paint-studio']){
    const p=path+'?studio=architecture'
    assert.equal(resolve(p).headers.get('location'),'https://lab.local/architecture/house/?house=coastal')
    for(const suffix of ['&embed=hero','&legacy=1','&project=123','&studio=combined'])assert.equal(resolve(p+suffix),null)
    assert.equal(resolve(p,'POST'),null)
    assert.equal(resolve(path+'?studio=landscape'),null)
  }
  assert.equal(resolve('garden-pool/?studio=architecture'),null)
})
test('the last decking course has positive width even when an edge lands in a gap',()=>{
  for(const board of Object.keys(boards))for(let dm=10;dm<=60;dm++)for(let gap=0;gap<=10;gap++){
    const state={board,deck:dm/10,gap,extra:0}
    const t=takeoff(state,7.6)
    const last=state.deck-(t.rows-1)*(t.item.width+t.gap)
    assert.ok(last>0&&last<=t.item.width+t.gap+1e-9)
  }
})

test('eight shades are ordered as one pendant only in the two island kitchens',()=>{
  const s=productLink({...initial(),type:'Coastal house'},new URLSearchParams('pendant=77113'))
  assert.equal(s.pendant,'Nebula brass')
  assert.equal(measures(s).filter(a=>a[0]==='77113').length,1)
  assert.match(specification(s,14),/"77113","each","1","1695"/)
  assert.doesNotMatch(specification({...s,type:'Waiheke Tent House'},8),/77113/)
  assert.doesNotMatch(specification({...s,pendant:'Linear'},14),/77113/)
})

import {platform,platformArea,tip,spanAt,pathLength} from './src/platform.mjs'
import {siteShapes} from './src/site.mjs'
test('off-centre point, approach and taper agree with parcel, takeoff and area',()=>{
  const area=p=>Math.abs(p.reduce((a,[x,y],i)=>{const [u,v]=p[(i+1)%p.length];return a+x*v-y*u},0))/2
  for(const width of [7.6,12,16])for(let n=10;n<=60;n++)for(const gap of [0,4,10]){
    const s={...initial(),width,deck:n/10,gap,board:'TimberTech Slate Gray'}
    const w=geometry(s).deckWidth,plan=platform(w,s.deck)
    assert.deepEqual(plan[2],[tip(w),s.deck])
    assert.equal(spanAt(w,s.deck,s.deck),0)
    const shapes=siteShapes(s)
    assert.equal(shapes.length,4)
    assert.ok(Math.abs(area(shapes[1])-platformArea(w,s.deck))<1e-7)
    assert.ok(Math.abs(area(shapes[0])-measures(s)[0][3])<1e-7)
    const t=takeoff(s,w)
    for(const row of t.runs)assert.ok(row.end>row.z&&row.lengths*t.item.length+1e-7>=(row.path?pathLength:spanAt(w,s.deck,row.z)))
  }
})

import {exterior} from './src/framing.mjs'
test('Tent House framing includes the ridge and both eaves during the full intro',()=>{
  for(const aspect of [.4,.68,1,1.8,2.35])for(const s of [initial(),{...initial(),width:16,height:10,projection:2.8,deck:6}]){
    const [[x,y,z],[,cy,cz],fov]=exterior(s,aspect)
    const range=Math.hypot(x,y-cy,z-cz),pitch=Math.asin((cy-y)/range)
    assert.ok(range<=42)
    for(let i=0;i<=24;i++){
      const a=Math.atan2(x,z-cz)+i/100
      for(const [u,v,h] of [[0,s.height,s.projection],[s.width/2,0,0],[-s.width/2,0,0],[-s.width*.2,0,s.deck]]){
        const along=u*Math.sin(a)+(h-cz)*Math.cos(a)
        const depth=range-along*Math.cos(pitch)+(v-cy)*Math.sin(pitch)
        const half=depth*Math.tan(fov*Math.PI/360)
        assert.ok(Math.abs(u*Math.cos(a)-(h-cz)*Math.sin(a))<half*aspect*.82)
        assert.ok(Math.abs((v-cy)*Math.cos(pitch)+along*Math.sin(pitch))<half*.82)
      }
    }
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,station,section,measures,strip} from './src/model.mjs'
test('known rectangular patch',()=>assert.ok(Math.abs(strip(t=>[[t,1,-2],[t,1,2]]).area-4)<1e-8))
test('stem closure, overall length and draft',()=>{
  const s=initial()
  assert.equal(station(s,1).z,0)
  assert.equal(station(s,1).x-station(s,0).x,s.length)
  assert.equal(section(s,.3,-1,1)[1],-s.draft)
})
test('gross deck and finish schedule track geometry, not camera or terrace position',()=>{
  const s=initial(),a=measures(s)
  assert.ok(a[2][3]>0&&a[2][3]<s.length*s.width)
  assert.ok(measures({...s,width:6})[2][3]>a[2][3])
  assert.deepEqual(measures({...s,open:true,cut:true}),a)
})
test('the stem rakes forward and both topsides mirror at every station',()=>{
  for(const length of [19,20.4,23]){
    const s={...initial(),length}
    assert.ok(section(s,1,1,1)[0]>section(s,1,0,1)[0])
    for(let i=0;i<=96;i++){
      const [x,y,z]=section(s,i/96,.72,1)
      assert.deepEqual(section(s,i/96,.72,-1),[x,y,-z])
    }
    assert.deepEqual(measures({...s,light:'Blue hour'}),measures(s))
  }
})

import {centre,offsets,relief} from './src/bay-grid.mjs'
test('The gulf opens first and a location change does not change the schedule',()=>{
  assert.equal(initial().location,'Hauraki Gulf')
  assert.equal(initial('unknown').location,'Hauraki Gulf')
  assert.equal(initial('bay').location,'Bay of Islands')
  assert.equal(initial('waitemata').location,'Waitematā')
  assert.deepEqual(measures(initial()),measures(initial('waitemata')))
})
test('Bay relief is complete with open water around the scene origin',()=>{
  assert.deepEqual(centre,[1711100,6101700])
  assert.equal(offsets.length,371)
  const bytes=Buffer.from(relief,'base64')
  const n=offsets.length
  let k=0,land=0
  for(let i=0;i<bytes.length;i+=2){
    if(bytes[i]===0){k+=bytes[i+1];continue}
    assert.ok(bytes[i+1]<=15)
    assert.ok(Math.hypot(offsets[k%n],offsets[Math.floor(k/n)])>500)
    k++;land++
  }
  assert.equal(k,n*n)
  assert.equal(land,25881)
})
import {craft,space,items} from './src/equipment.mjs'
test('central stern envelope subtracts both margins and stair runs',()=>{
  const [rib,ski]=Object.keys(craft)
  const s={...initial(),cargo:rib}
  assert.equal(space(s).end,-380)
  assert.equal(space({...s,extension:.38}).ok,true)
  assert.equal(space({...s,cargo:ski}).end,-10)
  assert.equal(space({...s,cargo:ski}).side,-56)
  assert.equal(space({...s,width:5.6,extension:.01,cargo:ski}).ok,true)
  assert.equal(space({...s,cargo:'Custom envelope',customLength:5,extension:.9}).ok,false)
})
test('selected equipment appears once and clear options leave no cost lines',()=>{
  assert.deepEqual(items(initial()),[])
  const lines=items({...initial(),windlass:'Maxwell',anchor:'Rocna',holders:'4',audio:'Premium',sounder:'Sonar'})
  assert.equal(lines.length,5)
  assert.equal(lines.find(l=>l[0]==='holders')[3],4)
})

import {startLayout,layout,suggest,rectangle,overlaps} from './src/layout.mjs'
import {sizes,changeSize} from './src/sizing.mjs'
const bow={...initial(),...startLayout,length:19.812,width:5.5,loads:'Both'}
const wide={...bow,deckSource:'Measured',run:4.8,aft:4.8,forward:4.2}
test('65 foot example retains tender and flags ski overhang',()=>{
  const p=layout(bow)
  assert.ok(p.t.clear && p.j.edge<0 && !p.clear)
  assert.equal(suggest(bow),null)
  assert.equal(layout({...bow,deckSource:'Measured'}),null)
})
test('clear footprints and reach are separate. Search keeps the tender fixed',()=>{
  const p=layout({...wide,reach:.5})
  assert.ok(p.clear && p.j.radius>.5)
  const move=suggest({...wide,jZ:0})
  assert.ok(move && !('tX' in move) && layout({...wide,...move}).clear)
})
test('keep-clear zone, davit, buffers and rotated rectangles',()=>{
  assert.ok(layout({...wide,exclusion:'Hatch'}).t.hatch)
  assert.ok(layout({...wide,pivotZ:0}).t.base)
  assert.ok(layout({...wide,buffer:100}).clash)
  assert.ok(layout({...wide,jZ:0,jAngle:90}).clash)
  const a=rectangle(0,0,4,1,45)
  assert.ok(!overlaps(a,rectangle(1,-1,4,1,45)))
  assert.ok(overlaps(a,rectangle(1,-1,4,1,-45)))
})
test('preset changes use hull length and discard previous deck measurements',()=>{
  for(const model of sizes){
    const s={...wide,...changeSize(model)}
    assert.ok(s.length===model.length && s.length<model.overall)
    assert.equal(s.aft,'')
    assert.equal(layout(s).deck.manual,false)
  }
})

import {overhead} from './src/deck.mjs'
import {readChoices,shareURL} from './src/voyage.mjs'
import {schemes} from './src/palettes.mjs'
test('overhead accommodates the longest platform in portrait and landscape',()=>{
  for(const size of [...sizes,{}, {length:23,width:6.4}])for(const aspect of [.38,.6,1,1.5,2.5,3.1]){
    const s={...initial(),...size,open:true,extension:.9}
    const [[x,y],,f]=overhead(s,aspect)
    const span=2*(y-3.65)*Math.tan(f*Math.PI/360)
    assert.ok(span*(aspect<1?1:aspect)>s.length+2.3)
    assert.ok(span*(aspect<1?aspect:1)>s.width+2.4)
    assert.ok(x<0&&y<42)
  }
})
test('shortlist links round-trip finish, load and lighting but reject arbitrary settings',()=>{
  const s={...initial(),...readChoices(new URLSearchParams()),...schemes.Cognac,palette:'Cognac',extension:.4,hardware:'Graphite',cargo:Object.keys(craft)[1]}
  const q=new URL(shareURL(s,'https://example.org/yacht/?private=1')).searchParams
  assert.equal(q.has('private'),false)
  const restored=readChoices(q)
  for(const key of Object.keys(restored))assert.equal(restored[key],s[key])
  assert.equal(readChoices(new URLSearchParams('extension=-7&palette=invalid')).extension,undefined)
})

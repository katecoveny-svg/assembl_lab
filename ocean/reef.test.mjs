import {test} from 'node:test'
import assert from 'node:assert/strict'
import {species,profile} from './fish.mjs'
import {school,step,scatter} from './shoal.mjs'
import {fieldTest,route} from './modes.mjs'
import {createReef} from './reef-scene.mjs'

test('Reef controls stay interactive and retired programme bookmarks open the coast',()=>{
  for(const s of ['','?gl=1','?light=.09','?zoom=1.4&shoal=0','?tides=1','?coast=1797224400','?mode=reef&fish=maomao&coast=1797224400','?fish=all','?mode=reef&yaw=.1&tides=1']){
    assert.equal(route(new URLSearchParams(s)),'reef')
  }
  for(const s of ['?mode=film','?at=37.5','?at=20&tides=1','?mode=shore']){
    assert.equal(route(new URLSearchParams(s)),'shore')
  }
})
test('Fish identification requires all three correct answers and tolerates retries',()=>{
  const game=fieldTest([2,0,1])
  for(const id of [2,0,1]){
    assert.equal(game.try((id+1)%3),false)
    game.next();assert.equal(game.target,id)
    assert.equal(game.try(id),true)
    assert.equal(game.complete,id===1)
    game.next()
  }
  assert.ok(game.complete)
})
test('Three distinct fish profiles are continuous and positive from lip to peduncle',()=>{
  assert.deepEqual(species.map(x=>x.id),['snapper','maomao','kahawai'])
  for(const f of species){
    for(let i=0;i<=1000;i++){
      const [h,b,w]=profile(f,i*f.body.at(-1)[0]/1000)
      assert.ok(h>b&&w>0&&[h,b,w].every(Number.isFinite))
    }
  }
})
test('A tap affects close swimmers. Schools remain finite at both current extremes',()=>{
  for(const compact of [true,false]){
    const all=school(compact)
    assert.equal(all.filter(f=>f.guide).length,3)
    assert.equal(all.length,compact?24:37)
    scatter(all,[0,0,2],[0,0,-1])
    assert.ok(all.some(a=>a.burst>0))
    const before=all[0].pos.slice()
    for(let n=0;n<1800;n++)step(all,1/60,n/60,n<900?.45:1.9)
    assert.notDeepEqual(all[0].pos,before)
    for(const a of all){
      assert.ok([...a.pos,...a.vel,a.turn,a.bank,a.yaw,a.phase,a.pitch].every(Number.isFinite))
      assert.ok(a.burst<1e-6)
      assert.ok(Math.hypot(...a.pos)<4.6)
    }
  }
})
// Three is loaded by import map in production. For this extra integration
// check use a local installation of the pinned three package.
const T=await import('three').catch(e=>{if(e.code!=='ERR_MODULE_NOT_FOUND')throw e})
test('Raycasts follow the visible fish across aspect ratios, paused zoom and tide changes',{skip:!T},()=>{
  for(const compact of [false,true]){
    const rig=createReef(T,compact)
    for(const aspect of [390/844,1,16/9,2.2]){
      for(const f of rig.members.filter(m=>m.guide)){
        rig.choose(f.id)
        rig.advance(.05);rig.look(aspect,0,true)
        const hit=()=>{
          const c=f.mesh.position.clone().project(rig.camera)
          return rig.pick((1+c.x)*500*aspect,(1-c.y)*500,1000*aspect,1000)
        }
        assert.equal(hit(),f.id)
        const pos=f.pos.slice()
        rig.orbit(1.2,.15);rig.scale(2)
        rig.advance(0,1,{tide:1.8,night:0,light:1,solar:2,altitude:.6})
        rig.look(aspect,0,true)
        assert.deepEqual(f.pos,pos);assert.equal(hit(),f.id)
        assert.ok(rig.camera.position.distanceTo(f.mesh.position)>f.size*1.06)
        assert.ok(rig.shared.depthShift.value>0)
      }
      rig.choose(null);rig.look(aspect,0,true)
      const start=rig.camera.position.length()
      rig.scale(1.4);rig.look(aspect,0,true)
      assert.ok(rig.camera.position.length()<start)
      rig.disturb(12,39,100,100)
    }
  }
})
test('Following a turning schoolmate keeps the horizon steady and reset restores broadside',{skip:!T},()=>{
  const rig=createReef(T,true)
  const f=rig.members.find(m=>!m.guide&&m.type===1)
  rig.choose(f.id);rig.advance(0);rig.look(1.7,0,true)
  const forward=()=>rig.camera.getWorldDirection(new T.Vector3())
  const initial=forward()
  let maxTurn=0
  for(let frame=0;frame<300;frame++){
    const before=f.yaw
    rig.advance(1/30);rig.look(1.7,1/30)
    maxTurn=Math.max(maxTurn,Math.abs(f.yaw))
    assert.ok(Math.abs(f.yaw-before)<.095)
    assert.ok(initial.angleTo(forward())<.001)
  }
  assert.ok(maxTurn>.35)
  rig.reset();rig.look(1.7,0,true)
  assert.ok(Math.abs(Math.abs(forward().dot(new T.Vector3(Math.cos(f.yaw),0,-Math.sin(f.yaw))))-Math.sin(rig.yaw)*Math.cos(rig.pitch))<.001)
  rig.orbit(Math.PI,0)
  for(let frame=0;frame<90;frame++){
    rig.look(1.7,1/30)
    assert.ok(rig.camera.position.distanceTo(f.mesh.position)>f.size*.6)
  }
  assert.equal(rig.moving,false)
})

test('Geometry for every school and close-up model has valid attributes and fin groups',{skip:!T},()=>{
  const rig=createReef(T,false)
  const shapes=new Set(rig.members.map(m=>m.mesh.geometry))
  assert.equal(shapes.size,6)
  for(const g of shapes){
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
    assert.deepEqual(g.groups.map(group=>group.materialIndex),[0,1])
    assert.ok(g.groups.every(group=>group.count>0))
  }
})

test('Depth of field tracks the selected subject, resizes and can bypass the offscreen pass',{skip:!T},async()=>{
  const {reefLens}=await import('./lens.mjs')
  const rig=createReef(T,true)
  const calls=[]
  let width=390,height=844
  const renderer={
    getDrawingBufferSize:v=>v.set(width,height),
    setRenderTarget:t=>calls.push(t),
    render:s=>calls.push(s)
  }
  const lens=reefLens(T,renderer,rig,true)
  rig.advance(.01)
  for(const id of [0,1,2,null]){
    rig.choose(id);rig.look(width/height,0,true)
    lens.draw(1)
    const [target,scene,reset,pass]=calls.splice(0)
    assert.equal(target.width,width)
    assert.equal(target.height,height)
    assert.equal(scene,rig.scene);assert.equal(reset,null)
    const u=pass.children[0].material.uniforms
    assert.equal(u.zBuffer.value,target.depthTexture)
    assert.ok(u.focusFar.value>0)
    assert.equal(u.aperture.value,rig.wide?.33:1)
    ;[width,height]=[height,width]
  }
  // The clear bell still needs the opaque colour/depth attachments when
  // aperture is zero. The guide quiz hides it and can bypass the pass.
  rig.choose(rig.members.length);rig.look(1.6,0,true)
  lens.draw(0)
  assert.equal(calls.length,5)
  assert.equal(calls[1]===rig.scene,true)
  assert.equal(calls[4].isScene,true)
  calls.length=0;rig.hideJelly(true)
  lens.draw(0)
  assert.equal(calls.length,1)
  assert.equal(calls[0]===rig.scene,true)
})

import {reefTime,pilot,newJelly,drift,packStudy} from './passage.mjs'
import {phase} from './cycle.mjs'
import {groundField,clearance} from './relief.mjs'

test('A month per hour. Growth and undo persist locally. A shared study never writes to the local reef',()=>{
  let clock=1797290216000,encoded=null
  const now=()=>clock
  const storage={
    getItem(key){assert.equal(key,'assembl.gulf.kelp.v1');return encoded},
    setItem(key,data){assert.equal(key,'assembl.gulf.kelp.v1');encoded=data}
  }
  const first=reefTime(storage,now)
  assert.equal(first.read().month,0)
  assert.ok(first.add())
  const young=first.read().forest
  clock+=60*60*1000
  assert.equal(first.read().month,1)
  assert.equal(first.read().life[0],1/6)
  clock+=30*60*1000
  assert.ok(first.add())
  assert.ok(first.read().forest>young)
  const before=encoded,token=first.read().share
  assert.equal(token,'m90-0-90')
  const copy=reefTime(storage,now,token)
  assert.equal(copy.read().shared,true)
  assert.deepEqual(copy.read().life,first.read().life)
  assert.ok(copy.later())
  copy.add();copy.undo()
  assert.equal(encoded,before)
  const restored=reefTime(storage,now)
  assert.ok(restored.read().local)
  restored.add();restored.add()
  assert.equal(restored.add(),false)
  clock+=6*60*60*1000
  assert.equal(restored.read().stage,'Kelp canopy')
  assert.equal(restored.read().season,'Winter')
  assert.equal(restored.read().share,'m450-0-90-90-90')
  assert.ok(restored.undo())
  assert.equal(reefTime(storage,now).read().life.length,3)
  assert.equal(reefTime(storage,now,'6-0-2').read().share,'6-0-2')
  assert.equal(reefTime(storage,now,packStudy(1200,[0,1197])).read().share,'12-0-9')
  for(const bad of ['m1-5','1400','-12','0-0-0-0-0-0','10-8-6','m009a','9.1','<script>']){
    assert.equal(reefTime(storage,now,bad).read().shared,false)
  }
  assert.equal(reefTime({getItem(){throw new Error()},setItem(){throw new Error()}},now).read().local,false)
})

test('All four animals can turn, rise, dive and resume autonomous behaviour',()=>{
  const helm=pilot(),others=school(true)
  const swimmers=[...others.filter(a=>a.guide),newJelly(others.length,.32)]
  for(const a of swimmers){
    const snap=a.pos.slice(),initialHeading=a.yaw
    helm.take(a)
    assert.equal(helm.subject,a)
    assert.equal(helm.distance,0)
    helm.press('w');helm.press('w',false)
    for(let i=0;i<24;i++)helm.advance(1/60,1)
    assert.notDeepEqual(a.pos,snap)
    const base=a.pos[1]
    helm.steer(.54,1)
    helm.press('e')
    for(let i=0;i<89;i++)helm.advance(1/60,1)
    assert.ok(a.yaw>initialHeading+.5)
    assert.ok(helm.distance>.39)
    assert.ok(a.pos[1]>base+.15)
    helm.idle()
    helm.press('q')
    for(let i=0;i<270;i++)helm.advance(1/60,1)
    assert.ok(a.pos[1]<1.31&&a.pos[1]>=clearance(a.pos[0],a.pos[2]))
    helm.idle();helm.steer(0,1)
    for(let i=0;i<1200;i++)helm.advance(1/60,1)
    assert.ok(Math.hypot(a.pos[0],a.pos[2])<=4.451)
    assert.ok([...a.pos,...a.vel,a.bank,a.yaw,a.phase,a.pitch,a.turn,a.amplitude].every(Number.isFinite))
    const endpoint=a.pos.slice()
    helm.release()
    assert.deepEqual(a.pos,endpoint)
    assert.equal(helm.subject,null)
    assert.equal(a.controlled,false)
    for(let i=0;i<60;i++)a.type===3?drift(a,1/60,i/60,1):step(others,1/60,i/60,1)
    assert.notDeepEqual(a.pos,endpoint)
  }
})

test('Seafloor sampling exactly follows the triangle split on the rendered rock',()=>{
  const {n,floor,at}=groundField()
  for(let j=0;j<n;j+=7)for(let i=0;i<n;i+=7){
    const t=[at(i,j),at(i+1,j),at(i+1,j+1)]
    const [x,y,z]=[0,1,2].map(k=>t.reduce((s,p)=>s+p[k]/3,0))
    assert.ok(Math.abs(y-floor(x,z))<1.e-6)
  }
})
test('The moon jelly, twelve illustrated phases and benthic mesh render within the same camera rig',{skip:!T},()=>{
  const rig=createReef(T,true)
  const id=rig.animals.at(-1).id
  rig.choose(id)
  rig.advance(.03);rig.look(1.59,0,true)
  const orb=rig.selected
  const aim=orb.mesh.position.clone().project(rig.camera)
  assert.equal(rig.pick((aim.x+1)*795,(1-aim.y)*500,1590,1000),id)
  assert.equal(rig.jellyVisible,true)
  for(let i=0;i<12;i++){
    assert.ok(phase(i)[0]&&phase(i)[1]&&phase(i)[2])
    rig.study(i);rig.advance(.03)
    rig.look(390/844,.08,true)
    assert.equal(rig.stage,i)
    assert.equal(rig.jellyVisible,i===0)
    assert.ok(rig.camera.position.toArray().every(Number.isFinite))
    const live=rig.scene.getObjectByName('Moon jelly nursery')
    assert.equal(live.visible,i>0)
    if(i>0)assert.ok(live.children.some(m=>m.visible))
  }
  for(const scene of [rig.scene,orb.mesh])scene.traverse(m=>{
    if(!m.geometry)return
    for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite),m.name)
  })
  rig.study(null);rig.advance(.03);rig.look(1.45,0,true)
  assert.equal(rig.stage,null)
  assert.equal(rig.jellyVisible,true)
  rig.choose(null);rig.advance(.03);rig.look(1.45,0,true)
  const plants=rig.scene.getObjectByName('Ecklonia, red algae, sponges and kina')
  const roots=plants.geometry.attributes.root.array
  const slots=new Set()
  for(let i=3;i<roots.length;i+=4)slots.add(roots[i])
  assert.deepEqual([...slots].sort(),[0,1,2,3,4])
  // Sample the exact instant of planting even if the clock ticks during setup.
  const plantedAt=Date.now()
  rig.canopy(reefTime(null,()=>plantedAt,'6-0-1-2-6').read())
  assert.ok(rig.shared.bed.value.x===1&&rig.shared.bed.value.w===.15)
})

test('Every jaw meets both lips and closes at the hinge on both sides',{skip:!T},async()=>{
  const {anatomy}=await import('./specimen.mjs')
  for(const compact of [true,false])for(const detailed of [true,false])for(let kind=0;kind<3;kind++){
    for(const wide of compact&&detailed?[false,true]:[false]){
      const geometry=anatomy(T,kind,detailed,compact,wide)
      const {position:p,sectionId:part,nature,uv}=geometry.attributes
      // The hinge weights have to agree as well as the rest positions.
      const key=(i,w)=>[p.getX(i),p.getY(i),p.getZ(i),w].map(v=>Math.round(v*1e4)).join(',')
      const face=new Set()
      for(let i=0;i<p.count;i++)if(part.getX(i)===0)face.add(key(i,Math.max(0,-1-nature.getZ(i))))
      const sides=new Set()
      for(let i=0;i<p.count;i++){
        if(part.getX(i)!==3||![0,1].includes(uv.getY(i)))continue
        const weight=nature.getZ(i)
        assert.ok(face.has(key(i,weight)),`Open seam at vertex ${i} on species ${kind}`)
        if(uv.getX(i)===1)assert.equal(weight,0)
        if(weight>.1)sides.add(Math.sign(p.getZ(i)))
      }
      assert.ok(sides.has(-1)&&sides.has(1))
      geometry.dispose()
    }
  }
})

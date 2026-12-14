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
  lens.draw(0)
  assert.deepEqual(calls,[rig.scene])
})

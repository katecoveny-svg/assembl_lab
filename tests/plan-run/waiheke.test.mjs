import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {navFromPlan, RADIUS} from '../../plan-studio/twins/src/twin/walkNav.ts'
import {segDist} from '../../plan-studio/twins/src/twin/freeformGeom.ts'
import {opening,journey} from '../../plan-studio/twins/drop/waiheke.mjs'
const file=name=>readFileSync(new URL('../../plan-studio/twins/drop/'+name,import.meta.url),'utf8')
const {barriers}=navFromPlan(JSON.parse(file('hero.plan.json')))
test('first frame and docking position agree',()=>{
 const code=file('index.html').match(/window\.__from=(\{.*\})/)[1]
 assert.deepEqual(JSON.parse(code.replace(/(wide|tall):/g,'"$1":')),opening)
})
for(const key of ['wide','tall'])test(key+' continuous loop clears floor-plan walls and turns without whipping',()=>{
 const j=journey(key==='tall'),n=3000
 let last,angle,nearest=Infinity,maxYaw=0
 for(let i=0;i<=n;i++){
  const p=j.sample(i/n),[x,y,z,u,v,w]=p
  assert.ok(p.every(Number.isFinite))
  if(i===0||i===n)assert.ok(p.every((a,b)=>Math.abs(a-opening[key].flat()[b])<1e-6))
  const h=Math.atan2(u-x,w-z)
  if(last){
   const dt=j.dur/(n*1000)
   assert.ok(Math.hypot(x-last[0],y-last[1],z-last[2])/dt<2)
   maxYaw=Math.max(maxYaw,Math.abs(Math.atan2(Math.sin(h-angle),Math.cos(h-angle)))/dt)
  }
  for(const b of barriers)if(y>b.y0&&y<b.y1)nearest=Math.min(nearest,segDist([x,z],b.a,b.b).d-b.half)
  angle=h;last=p
 }
 assert.ok(nearest>RADIUS,'Minimum wall clearance '+nearest)
 assert.ok(maxYaw<.81,'Peak angular speed '+maxYaw)
})

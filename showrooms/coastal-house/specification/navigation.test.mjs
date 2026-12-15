import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nearest,readEye,code,step,path,sight,turn,free} from './navigation.mjs'
const points=[[1046,-6884],[1225,-5974],[1335,-4658],[1254,-3977],[1036,-3101],[50,-2625],[-1020,-3034],[-2340,-3550],[-2632,-3620],[-1945,-2113],[-157,-899],[1450,1780]].map(([x,z])=>({x,z,y:1430,yaw:0,pitch:0}))
test('All guided cameras can lead to a walk to and from the deck',()=>{
 for(const camera of points){
  assert.ok(free(camera),JSON.stringify(camera))
  const goal=points.at(-1)
  const waypoints=path(camera,goal)
  assert.ok(waypoints.length>0)
  let v=camera
  for(const next of waypoints){
   assert.ok(sight(v,next));v=next
  }
  assert.equal(v.x,1450);assert.equal(v.z,1780)
 }
})
test('The glazed wall blocks movement except at the open panel',()=>{
 for(const x of [-6650,-2100,0,4000,6510]){
  assert.equal(free({x,z:0}),false)
  const v={x,z:300,y:1420,yaw:-18000,pitch:0}
  assert.ok(step(v,2200).z>0)
 }
 assert.ok(free({x:1440,z:0}))
 assert.ok(step({x:1375,z:300,y:1420,yaw:-18000,pitch:0},740).z<0)
 assert.ok(step(points[0],250000).z<3300)
})
test('View fragments are bounded, stable and carry only a camera',()=>{
 const t=turn({...points[0],tradeRate:452341},40004,8645)
 assert.equal(code(t),'1046,1430,-6884,4004,7600')
 const {tradeRate,...allowed}=t
 assert.deepEqual(readEye(code(t)),allowed)
 for(const v of ['0,1400,0,0,0','0,-1550,250,0,0','0,1450,1260,18000,0',
    '5,1370,575,0,9500','60000,1460,270,0,0','12,0,0,0,0,9912','<bad>',null,[]]){
  assert.equal(readEye(v),null)
 }
 assert.equal(nearest({x:10500,z:900}),null)
})
test('A route detours around the kitchen island, with no random stepping into a solid cell',()=>{
 assert.equal(free({x:-2650,z:-7410}),false,'cabinetry is solid')
 assert.equal(sight(points[0],points[7]),false)
 const across=path(points[0],points[7])
 assert.ok(across.length>=2)
 let point=points[11],seed=1
 for(let i=0;i<1200;i++){
   seed=seed*16807%2147483647
   point=step(turn(point,seed%16000-8000,0),seed%750-260)
   assert.ok(free(point))
 }
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {frame,water,duration,chapters} from './voyage.mjs'
import {build} from './coast.mjs'
import {wgsl,glVertex,glFragment} from './light.mjs'
test('Camera, ocean and hull agree at each frame, across both waterline crossings',()=>{
  for(const aspect of [.46,1,1.7,2.4])for(const swell of [.15,1,1.75]){
    for(let i=0;i<=duration*24;i++){
      const t=i/24,u=frame(t,aspect,{swell})
      assert.equal(u.length,40)
      assert.ok(u.every(Number.isFinite))
      for(const j of [4,8,12])assert.ok(Math.abs(Math.hypot(...u.slice(j,j+3))-1)<1e-5)
      assert.ok(Math.abs(water(u[32],u[34],t,swell)-u[33])<1e-4)
      assert.ok(Math.abs(water(u[0],u[2],t,swell)-u[1]-u[20])<1e-4)
    }
    assert.deepEqual(chapters.map(([,t])=>frame(t,aspect,{swell})[20]>0),[false,true,true,true,false])
  }
})
test('Full and compact geometry pass shared WebGPU and WebGL buffer limits',()=>{
  for(const compact of [true,false]){
    const {indices,vertices,reefEnd,boatEnd}=build(compact)
    assert.ok(vertices.every(Number.isFinite))
    assert.ok(indices.every(i=>i<vertices.length/12))
    assert.ok(boatEnd<reefEnd&&reefEnd<indices.length)
    for(const n of [boatEnd,reefEnd,indices.length])assert.equal(n%3,0)
  }
})
test('Two entry points share a ten-vector uniform block and the same animation',()=>{
  assert.match(wgsl,/@vertex fn vs/)
  assert.match(wgsl,/@fragment fn fs/)
  assert.doesNotMatch(wgsl,/\b(?:vec[234]|float|uniform vec)\b/)
  for(const source of [wgsl,glVertex,glFragment])assert.ok(source.includes('phase7'))
})
test('Generated shader helpers never write to their read-only WGSL inputs',()=>{
  const helpers=wgsl.split('@vertex')[0].split('fn ').slice(1)
  assert.ok(helpers.length>=8)
  for(const src of helpers){
    const params=src.slice(src.indexOf('(')+1,src.indexOf(')')).split(',')
    for(const param of params){
      const id=param.trim().split(':')[0]
      const assigns=new RegExp('\\b'+id+'(?:\\.[xyzw]+)?\\s*=(?!=)')
      assert.doesNotMatch(src.slice(src.indexOf('{')),assigns)
    }
  }
})
import {sampleCoast,minuteEpoch} from './harbour.mjs'
import {flatten,dateOf} from '../waitemata-tides/tide.js'
import {readFileSync} from 'node:fs'
test('Auckland prediction table, a local midnight, DST and table limits',()=>{
  const events=flatten(JSON.parse(readFileSync(new URL('../waitemata-tides/data/events.json',import.meta.url))))
  const clock=minuteEpoch(Date.parse('2026-12-14T07:00:39.444Z'))
  assert.equal(clock,Date.parse('2026-12-14T07:00:00Z')/1000)
  assert.ok(sampleCoast(events,clock)?.now.h>0)
  assert.equal(sampleCoast(events,events[0].t-1),null)
  assert.equal(sampleCoast(events,events.at(-1).t+1),null)
  const high=events.find(e=>e.date==='2026-12-14'&&e.kind==='High')
  const turn=sampleCoast(events,high.t)
  assert.equal(turn.now.h,high.h)
  assert.ok(turn.low.t>high.t&&turn.high.t>turn.low.t)
  assert.equal(dateOf(Date.parse('2026-12-13T11:01:00Z')/1000),'2026-12-14')
  for(const e of events.filter(e=>e.date.startsWith('2026-'))){
    const coast=sampleCoast(events,e.t+300)
    assert.ok(frame(26,1,coast.scene).every(Number.isFinite))
    assert.equal(coast.now.exact,false)
    assert.ok(coast.scene.night>=0&&coast.scene.night<=1)
  }
})
test('Camera clears resting reef at every low pass, including extreme tides',()=>{
  const {vertices:v}=build(false)
  const near=[]
  for(let i=0;i<v.length;i+=12)if([5,6].includes(v[i+3])&&v[i+2]>2&&Math.abs(v[i])<9&&v[i+1]>-12.4)near.push(i)
  for(let t=15;t<35;t+=.25)for(const tide of [-1.72,0,1.82]){
    const [x,y,z]=frame(t,1,{tide})
    for(const i of near){
      const d=(v[i]-x)**2+(v[i+1]-y-tide)**2+(v[i+2]-z)**2
      if(d<1.1)assert.fail('Obstruction at '+t+' seconds')
    }
  }
})

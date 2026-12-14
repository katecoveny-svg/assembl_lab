import {test} from 'node:test'
import assert from 'node:assert/strict'
import {summerOrbit} from './summer-orbit.mjs'
import {summerView} from '../../architecture/house/src/summer-views.mjs'

const s={width:14,length:8,height:3.15,deck:3.6,grillLid:'Closed'}
const point=(x,y,z)=>({x,y,z,set(x,y,z){Object.assign(this,{x,y,z})}})
const coords=p=>[p.x,p.y,p.z]

test('Pulling back on the original Arrival line clears the far trees',()=>{
  const aim=point(-1.5,1.32,2.376)
  for(const zoom of [1.67,2.02,2.35]){
    const eye=point(-1.5+4.68*zoom,1.32+.56*zoom,2.376+9.114*zoom)
    summerOrbit(s,'Arrival',eye,aim)
    assert.ok(eye.y>7)
    assert.deepEqual(coords(aim),[-1.5,1.32,2.376])
  }
})

test('A gesture beginning at each summer preset preserves framing',()=>{
  for(const aspect of [2.28,.48])for(const view of ['Arrival','Exterior','Profile','Plan','Grove','Terrace','Joinery']){
    const [pos,target]=summerView(s,view,aspect)
    const eye=point(...pos),aim=point(...target)
    summerOrbit(s,view,eye,aim)
    assert.deepEqual(coords(eye),pos,view)
    assert.deepEqual(coords(aim),target,view)
  }
})

test('Reverse orbits keep clear of the splashback, canopy and house',()=>{
  const aim=point(-5.69,1.14,1.764)
  const eye=point(-5.48,1.5,1.16)
  summerOrbit(s,'Joinery',eye,aim)
  assert.ok(eye.y>2.12)
  eye.set(-3.25,2.51,2)
  summerOrbit(s,'Terrace',eye,aim)
  assert.ok(eye.z>3.56)
  eye.set(1.7,1.5,-3)
  summerOrbit(s,'Arrival',eye,aim)
  assert.ok(eye.y>s.height+.5)
})

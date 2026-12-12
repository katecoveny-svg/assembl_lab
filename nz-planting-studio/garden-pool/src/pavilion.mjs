import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'

// A deep eave, sliding glass, open lounge, two low sun beds and a timber screen.
export function pavilion(s,{box,add,finish}){
  const wood=finish(s.finish==='Cedar'?'#975934':'#463c36',true)
  const oak=finish('#cb9962',true),dark=finish('#222526'),linen=finish('#fff7e6')
  const chalk=finish('#ece0c9'),iron=finish('#393b38'),rand=random(424)
  // Soft radii catch the light around the upholstered edges.
  function cushion(x,y,z,w,h,d,tilt=0){
    const g=new T.BoxGeometry(w,h,d,18,8,18),p=g.attributes.position
    const radius=Math.min(.052,h*.44)
    const extent=new T.Vector3(w/2-radius,h/2-radius,d/2-radius)
    const low=extent.clone().negate()
    for(let i=0;i<p.count;i++){
      const point=new T.Vector3().fromBufferAttribute(p,i)
      const inside=point.clone().clamp(low,extent)
      point.sub(inside).setLength(radius).add(inside)
      p.setXYZ(i,point.x,point.y,point.z)
    }
    g.computeVertexNormals()
    add(g,linen,x,y,z).rotation.x=tilt
  }
  const {height:h,house:w,span:d}=s
  const n=Math.ceil(s.deck/.136)
  for(let i=0;i<n;i++)box(0,.045,-5+(i+.5)*s.deck/n,w,.09,s.deck/n-.004,oak)
  box(0,.04,-5-d/2,w,.09,d,oak)
  box(0,h/2,-5-d,w,h,.12,wood)
  for(const sign of [-1,1])box(sign*w/2,h/2,-5-d/2,.11,h,d,wood)
  box(0,h+.16,-5-d/2,w+1.64,.24,d+2.34,dark)
  box(0,h+.31,-5-d/2,w+1.7,.055,d+2.39,iron)
  box(0,h,-5-d/2,w+1.62,.09,d+2.3,wood)
  for(let i=0;i<9;i++)box(0,h-.055,-5.1+i*.15,w+1.59,.043,.023,oak)
  for(let i=0;i<=8;i++){
    const x=w*(i/8-.5)
    box(x,h/2,-4.94,.046,h,.078,dark)
    if(i<8){
      box(x+w/16,.11,-4.93,w/8,.025,.08,dark)
    }
  }
  // Vertical screen and slatted return at the shaded end.
  for(let i=0;i<w*2.3;i++){
    box(i*.089-w/2,h/2,-4.8,.045,h,.17,wood)
    box(w/2-i*.089,h/2,-4.84,.047,h,.11,wood)
  }
  // Timber sun louvres above the terrace.
  for(let i=0;i<16;i++){
    const x=w/2-2.2+i*.18
    box(x,h-.13,-4.04,.063,.18,1.93,oak)
  }
  box(w/2-.86,h-.26,-3.15,2.91,.14,.11,dark)
  for(const x of [w/2+.5,w/2-2.24])box(x,h/2-.14,-3.15,.096,h-.28,.096,dark)
  const left=-w*.17
  box(left,.36,-5-d*.59,w*.32,.46,.94,linen)
  box(left,.74,-5-d*.59-.4,w*.32,.63,.22,chalk)
  for(let i=0;i<4;i++)box(left+(i-1.5)*.48,.8,-5-d*.59-.22,.44,.42,.16,i%2?oak:linen).rotation.z=.15-i*.08
  box(left,.32,-5-d*.22,1.25,.11,.62,oak)
  box(left,.16,-5-d*.22,.78,.28,.34,dark)
  box(.135*w,.56,-4.98-d*.75,w*.23,1,.85,wood)
  box(.135*w,1.08,-4.98-d*.75,w*.24,.065,.88,chalk)
  for(let i=0;i<3;i++){
    const x=w*(.06+.075*i)
    box(x,(h+1.7)/2,-5-d*.74,.014,h-1.7,.014,dark)
    add(new T.SphereGeometry(.155,28,16),new T.MeshBasicMaterial({color:0xffe6ac}),x,1.75,-5-d*.74)
  }
  if(s.deck>1.6&&w>=6){
    const tableZ=-5+s.deck-.94
    add(new T.CylinderGeometry(.195,.195,.05,48),chalk,0,.52,tableZ)
    add(new T.CylinderGeometry(.07,.135,.42,48),wood,0,.3,tableZ)
    for(const x of [-.69,.69]){
      const z=-5+s.deck-.87
      for(const side of [-1,1])box(x+side*.32,.22,z,.07,.24,1.56,wood)
      box(x,.34,z,.81,.085,1.7,wood)
      cushion(x,.45,z+.25,.8,.135,1.19)
      cushion(x,.62,z-.6,.8,.14,.66,.55)
      cushion(x,.78,z-.76,.66,.13,.24,.55)
    }
  }
  for(let i=0;i<49;i++)box(-12+i*.5,1,-10,.495,2+rand()*.02,.08,wood)
}

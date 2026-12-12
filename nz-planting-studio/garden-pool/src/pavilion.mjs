import {terrace} from './terrace.mjs'
import * as T from 'three'


// A deep eave, sliding glass, open lounge, two low sun beds and a timber screen.
export function pavilion(s,{box,add,finish}){
  const wood=finish(s.finish==='Silvered timber'?'#f7f9f5':'#3b4549',true)
  const oak=finish('#c4c6c2',true),dark=finish('#fcfcf6'),linen=finish('#fff7e6')
  const chalk=finish('#f0f3f2'),iron=finish('#ecf1ef')
  const {height:h,house:w,span:d}=s
  const n=Math.ceil(s.deck/.128)
  // Soft, local contact shade beneath the daybeds and along the planter.
  for(let i=0;i<n;i++){
    const board=finish(["#b9bdba","#c5c9c7","#cdcfca","#b4b9b8","#c2c5c0"][i%5],true)
    const g=box(0,.045,-5+(i+.5)*s.deck/n,w,.09,s.deck/n-.004,board)

    const cover=new T.BoxGeometry(w,.09,s.deck/n-.004,128,1,1)
    g.geometry.dispose()
    g.geometry=cover
    const colours=[],p=cover.attributes.position
    const centres=s.deck<2.5?[]:s.house>=7?[-1.775,1.775]:[0]
    for(let k=0;k<p.count;k++){
      const x=p.getX(k),z=g.position.z+p.getZ(k)
      const dz=z+5-s.deck+1.08
      let gain=1-.37*Math.exp(-((z+4.52)**2)*20)
      for(const cx of centres){
        const dx=Math.abs(x-cx)-.81
        gain*=1-.54*Math.exp(-((dx/.49)**4+(dz/1.04)**6))
        gain*=1-.36*Math.exp(-((x-cx)**2+(dz-.42)**2)*8)
      }
      colours.push(gain,gain,gain)
    }
    board.vertexColors=true
    cover.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  }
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
  terrace(s,{add,box,finish})
}

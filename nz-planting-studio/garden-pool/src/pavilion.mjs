import {terrace,upholstery} from './terrace.mjs?v=atelier4'
import {courses,wallCourses} from './model.mjs'
import {timber,timberTrim} from './strokes.mjs'
import {plank,dress} from './craft.mjs?v=atelier4'
import * as T from 'three'


// Deep eave, sliding glass, open lounge and sunbeds.
export function pavilion(s,{box,add,finish,layer}){
  const wood=finish(timberTrim(s),true,'finish.0')
  const oak=finish('#ab845c',true),dark=finish('#333934'),linen=finish('#e6dccc','linen')
  const chalk=finish('#d9d4bf','limestone'),iron=finish('#50504c'),plaster=finish(timberTrim(s,true),true,'finish.1')
  const {height:h,house:w,span:d}=s
  const {count:n,gap,thick}=courses(s)
  box(0,.031,-5+s.deck/2,w-.012,.052,s.deck-.025,dark)
  // Soft, local contact shade beneath the daybeds and along the planter.
  for(let i=0;i<n;i++){
    const board=finish(timber(s,i),true,'boards.'+i%20)
    const centreZ=-5+(i+.5)*s.deck/n
    const centres=s.deck<2.5?[]:s.house>=7?[-1.775,1.775]:[0]
    const cover=plank(w,s.deck/n-gap,thick,(x,dzLocal)=>{
      const z=centreZ+dzLocal
      const dz=z+5-s.deck+1.08
      let gain=1-.37*Math.exp(-((z+4.52)**2)*20)
      for(const cx of centres){
        const dx=Math.abs(x-cx)-.81
        gain*=1-.54*Math.exp(-((dx/.49)**4+(dz/1.04)**6))
        gain*=1-.36*Math.exp(-((x-cx)**2+(dz-.42)**2)*8)
      }
      return gain
    },i)
    board.userData.brush='boards'
    board.vertexColors=true
    add(cover,board,0,.1095-thick/2,centreZ)
  }
  layer("house")
  box(0,.04,-5-d/2,w,.09,d,oak)
  box(0,h/2,-5-d,w,h,.12,wood)
  for(const sign of [-1,1])box(sign*w/2,h/2,-5-d/2,.11,h,d,wood)
  if(s.finish!=='Rustic'){
    // A tongue-and-groove study. The short bevel throws a narrow line of
    // shade even at noon. Align the long grain up each individual board.
    const plane=finish(timberTrim(s),true,'finish.2')
    plane.vertexColors=true
    function run(length,side){
      const count=Math.ceil(length/.137),pitch=length/count
      const U=new T.Vector3(0,side===-1?1:-1,0)
      const N=new T.Vector3(side,0,side?0:-1)
      const basis=new T.Matrix4().makeBasis(U,N,new T.Vector3().crossVectors(U,N))
      for(let i=0;i<count;i++){
        const k=(i+.5)*pitch-length/2
        const grain=.93+.077*Math.cos(i*5.313)+.044*Math.sin(i*12.71)
        const face=plank(h-.035,pitch-.004,.018,(x)=>{
          const t=.5-x*U.y/h
          return grain*(.94+.044*Math.cos(x*2.7+i*.75)-.26*Math.exp(-t*12)-.32*Math.exp((t-1)*11))
        },i*3.47+side,.209)
        const m=side?add(face,plane,side*(w*.5+.073),h*.5+.013,-5-d*.5+k)
          :add(face,plane,k,h*.5+.013,-5-d-.078)
        m.quaternion.setFromRotationMatrix(basis)
      }
    }
    run(d,-1)
    run(d,1)
    run(w,0)
  }
  if(s.finish==='Rustic'){
    const rows=wallCourses(s),pitch=h/rows
    // Overlapping horizontal weatherboards on the outer three walls.
    for(let i=0;i<rows;i++){
      const y=(i+.5)*pitch
      box(0,y,-5-d-.079,w+.17,pitch+.024,.019,wood).rotation.x=.095
      for(const dir of [-1,1])box(dir*(w/2+.072),y,-5-d/2,.019,pitch+.024,d+.063,wood).rotation.z=dir*.095
    }
  }
  box(0,h+.16,-5-d/2,w+1.64,.24,d+2.34,plaster)
  box(0,h+.31,-5-d/2,w+1.7,.055,d+2.39,iron)
  box(0,h,-5-d/2,w+1.62,.09,d+2.3,wood)
  box(0,h+.061,-3.823,w+1.64,.032,.025,dark)
  box(0,h-.047,-4.54,w+1.59,.018,1.38,dark)
  for(let i=0;i<18;i++)box(0,h-.063,-5.11+i*.071,w+1.59,.026,.062,wood)
  for(let i=0;i<=3;i++)box(0,.098,-4.998+i*.018,w,.019,.011,iron)
  for(let i=0;i<=8;i++){
    const x=w*(i/8-.5)
    box(x,h/2,-4.94,.046,h,.078,dark)
    if(i<8){
      box(x+w/16,.11,-4.93,w/8,.025,.08,dark)
      box(x+.025,h*.5,-4.928,.011,h,.075,iron)
      if(i===2||i===6){
        for(const y of [.84,1.22])box(x,y,-4.855,.021,.024,.091,iron)
        box(x,1.03,-4.812,.025,.42,.022,iron)
      }
    }
  }
  // Full-height linen returns. Stagger the hem and vary the fullness
  // down each panel so highlights roll along the folds.
  const voile=dress(new T.MeshStandardMaterial({color:0xddd3bc,side:T.DoubleSide,vertexColors:true}),'linen')
  for(const side of [-1,1]){
    const g=new T.PlaneGeometry(1,1,94,28)
    const {position:p,uv}=g.attributes,colors=[]
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      const phase=u*39.4+.38*Math.sin(15*u+v*2.7)+.29*Math.sin(23*u)*(1-v)
      const shade=.79+.16*Math.sin(phase)+.055*Math.cos(phase*2)
      colors.push(shade,shade,shade)
      const drape=.077*Math.sin(phase)+.022*Math.cos(phase*2)+.021*Math.cos(7*u+.6*v)
      const y=.11+v*(h-.18)+.019*(1-v)**5*Math.cos(phase)
      p.setXYZ(i,side*(w*.5-.13-u*w*.091*(1+.23*(1-v)**2)),y,-5.23+drape)
      uv.setXY(i,u*w*.6,y/.245)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.computeVertexNormals()
    add(g,voile,0,0,0)
  }
  const left=-w*.17
  const sofaWidth=w*.32
  box(left,.19,-5-d*.59,sofaWidth,.16,.89,oak)
  box(left,.232,-5-d*.59,sofaWidth+.02,.077,.90,dark)
  const moss=finish('#75816c','linen'),dune=finish('#b58360','linen')
  for(let i=0;i<3;i++){
    const x=left+(i-1)*sofaWidth/3
    upholstery(add,linen,linen,x,.378,-5-d*.59,sofaWidth/3-.006,.22,.93,0,.033)
    upholstery(add,linen,linen,x,.672,-5-d*.59-.36,sofaWidth/3-.008,.204,.63,1.35,.036)
    const scatter=[moss,dune,linen][i]
    upholstery(add,scatter,scatter,x,.667,-5-d*.59-.135,Math.min(.45,sofaWidth/3-.012),.166,.442,1.26+.09*Math.sin(i*11),.05)
  }
  box(left,.324,-5-d*.22,1.22,.062,.57,chalk)
  box(left,.183,-5-d*.22,.697,.224,.31,oak)
  box(.135*w,.56,-4.98-d*.75,w*.23,1,.85,wood)
  box(.135*w,1.08,-4.98-d*.75,w*.24,.065,.88,chalk)
  const fronts=Math.ceil(.23*w/.48)
  for(let i=0;i<fronts;i++){
    const width=.23*w/fronts
    const x=.02*w+width*(i+.5)
    for(const y of [.369,.813])box(x,y,-4.543-d*.75,width-.008,.408,.022,oak)
    box(x,.966,-4.52-d*.75,width*.39,.016,.023,dark)
  }
  for(let i=0;i<3;i++){
    const x=w*(.06+.075*i)
    box(x,(h+1.878)/2,-5-d*.74,.014,h-1.878,.014,dark)
    add(new T.CylinderGeometry(.065,.058,.036,20),iron,x,h-.054,-5-d*.74)
    const z=-5-d*.74
    add(new T.CylinderGeometry(.041,.049,.082,24),iron,x,1.867,z)
    add(new T.CylinderGeometry(.053,.191,.114,40,1,true),oak,x,1.783,z)
    add(new T.SphereGeometry(.088,22,16),new T.MeshStandardMaterial({color:0xffefcd,roughness:.38,emissive:0xffbd6b,emissiveIntensity:s.light==='Dusk'?1.7:.17}),x,1.735,z)
  }
  layer()
  terrace(s,{add,box,finish,layer})
}

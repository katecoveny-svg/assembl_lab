import * as T from 'three'
import {section,station} from '../../architecture/yacht/src/model.mjs'
import {baseBoat,track,point} from './models.mjs'
import {phase} from '../shared/decision.mjs'
import {group,mesh,box,drum,rod,ring,tube,orb,frame,bake,tree,rnd,tone as C,material,ribbon,glow} from './kit.mjs'

const porcelain=0xf3f0dc,teak=0xbc8a5d
const chrome=()=>material(0xaababe,{metalness:.52,roughness:.25})
function patch(o,rows,c){
  const pos=[],idx=[],w=rows[0].length
  rows.forEach((row,j)=>row.forEach((p,i)=>{
    pos.push(...p)
    const v=j*w+i
    if(i&&j)idx.push(v-w-1,v-w,v,v-w-1,v,v-1)
  }))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
  return mesh(o,g,material(c,{side:T.DoubleSide,roughness:.32,metalness:.12}))
}
const line=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
function hull(o){
  for(const side of [-1,1]){
    for(const [a,b,col] of [[-1,-.055,0x284f56],[-.055,.085,0xad6c45],[.085,.88,0x385b60],[.88,1.055,porcelain]]){
      patch(o,line(46,t=>line(5,u=>section(baseBoat,t,a+(b-a)*u,side))),col)
    }
    const edge=(t,h=0)=>{const [x,y,z]=section(baseBoat,t,1.05,side);return [x,y+h,z*.977]}
    tube(o,line(19,t=>edge(t,.62)),.035,chrome())
    tube(o,line(19,t=>edge(t,.033)),.044,porcelain)
    for(let j=0;j<17;j++)rod(o,edge(j/17),edge(j/17,.62),.021,chrome())
    patch(o,line(31,t=>{
      const p=station(baseBoat,t),b=edge(t)
      return [[p.x,b[1],0],b]
    }),porcelain)
    // Hull windows follow the actual station, including the flare.
    patch(o,line(26,t=>[.36,.65].map(v=>{
      const [x,y,z]=section(baseBoat,.18+.53*t,v,side)
      return [x,y,z+side*.028]
    })),0x172f35)
  }
  patch(o,line(14,t=>[-1,1].map(side=>section(baseBoat,0,-1+2.05*t,side))),0x385b60)
  const crown=group(o,-.47,0,0)
  box(crown,0,1.54,0,11.9,.58,4.6,porcelain,.27)
  box(crown,-4.75,2.48,0,.34,1.77,4.19,0x203c40,.067)
  for(const sign of [-1,1]){
    patch(crown,[
      [[-5.72,1.79,2.18*sign],[1.08,1.79,2.44*sign],[5.93,1.81,2.01*sign]],
      [[-4.66,3.69,1.97*sign],[1.08,3.68,2.01*sign],[3.28,3.47,1.79*sign]]
    ],0x18333e)
    for(const x of [-4.73,-1.02,1.73])rod(crown,[x-.31,1.81,2.24*sign],[x,3.66,2.01*sign],.071,C.ink)
    rod(crown,[-5.81,1.72,sign*2.14],[-4.71,3.74,sign*1.97],.14,porcelain)
    box(crown,-.79,3.78,2.01*sign,10.48,.142,.19,porcelain,.058)
    for(let j=0;j<3;j++)rod(crown,[-3.1+j*1.34,4.07,sign*1.52],[-2.95+j*1.34,4.69,sign*1.52],.041,chrome())
    rod(crown,[-3.32,4.67,sign*1.53],[.72,4.67,sign*1.53],.054,chrome())
  }
  patch(crown,[
    [[5.93,1.81,-2.01],[6.13,1.81,0],[5.93,1.81,2.01]],
    [[3.28,3.47,-1.79],[3.48,3.56,0],[3.28,3.47,1.79]]
  ],0x264954)
  box(crown,-1.34,3.79,0,10.95,.336,4.46,porcelain,.166)
  box(crown,-1,3.983,0,7.65,.12,3.49,teak,.055)
  box(crown,1.82,4.37,0,.68,.73,2.85,C.canvas,.174)
  box(crown,1.737,4.77,0,.67,.13,2.8,C.ink,.053).rotation.z=-.11
  box(crown,2.11,4.97,0,.18,.49,3.14,0x20414a,.08).rotation.z=.38
  for(const sign of [-1,1]){
    box(crown,.84,4.43,sign*.63,.76,.19,.76,C.canvas,.08)
    box(crown,.51,4.67,sign*.63,.15,.62,.76,C.linen,.063).rotation.z=.12
    drum(crown,.87,4.25,sign*.63,.09,.14,.41,chrome())
  }
  rod(crown,[-4.1,3.88,0],[-4.48,5.69,0],.136,porcelain,.077)
  box(crown,-4.37,5.47,0,.238,.137,1.39,porcelain,.06)
  drum(crown,-4.32,5.67,0,.33,.418,.228,porcelain)
  rod(crown,[-4.48,5.69,0],[-4.56,6.53,0],.029,chrome(),.011)
  // Accessible visual contrast between the aft stairs and platform.
  box(o,-8.45,1.203,0,3.41,.13,4.16,teak,.06)
  for(let j=0;j<21;j++)box(o,-8.4,1.27,(j-10)*.194,3.37,.012,.016,C.bark)
  for(const side of [-1,1]){
    for(let k=0;k<4;k++){
      box(o,-10.82+k*.218,.45+k*.213,side*1.761,.285,.184,.609,porcelain,.026)
      box(o,-10.82+k*.218,.553+k*.213,side*1.761,.277,.04,.584,teak)
    }
    box(o,-7.62,1.532,side*1.928,2.163,.522,.32,porcelain,.11)
  }
  for(const s of [-1,1]){
    box(o,6.34,1.973,s*.664,2.11,.16,1.257,C.canvas,.077).rotation.z=.132
  }
}
function upgrade(g,x,y,z){
  const group1=group(g,x,y,z)
  box(group1,0,.179,0,1.36,.34,2.8,porcelain,.122)
  box(group1,0,.432,0,1.31,.205,2.72,0xc38b60,.088)
  box(group1,-.594,.683,0,.22,.693,2.68,C.canvas,.096).rotation.z=.09
  for(const i of [-1,1])box(group1,-.35,.747,i*.841,.186,.588,.61,C.sage,.08).rotation.z=.32
  drum(group1,1.12,.38,0,.063,.129,.71,chrome())
  box(group1,1.12,.732,0,.82,.078,1.51,porcelain,.039)
  return bake(group1)
}
function sea(parent){
  const seed=rnd(2341)
  const fixed=group(parent)
  box(fixed,0,-.314,0,16,.397,11,0x41858b,.147)
  const water=new T.PlaneGeometry(15.99,10.98,132,90)
  const a=water.attributes.position,col=[],base=new T.Color(0x438f92),tip=new T.Color(0x8ec3b1)
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getY(i),swell=.012*Math.sin(11*z+x*3)+.021*Math.sin(5*z-1.1*x)+.009*Math.sin(22*z-6*x)
    a.setZ(i,swell)
    const tint=Math.max(0,Math.min(1,(Math.abs(z)/6)**3+seed()*.095))
    col.push(...base.clone().lerp(tip,tint).toArray())
  }
  water.setAttribute('color',new T.Float32BufferAttribute(col,3));water.computeVertexNormals()
  const top=mesh(fixed,water,material(0xffffff,{vertexColors:true,metalness:.08,roughness:.29}),0,-.007,0)
  top.rotation.x=-Math.PI/2;top.castShadow=false
  for(const [x,z,r] of [[5.65,-3.7,1.8],[6.43,-1.71,1.29],[6.89,.42,.75],[2.49,-4.44,.78],[-5.21,-3.72,1.15],[-6.48,-4.1,.94],[2.64,3.91,1.18],[3.68,4.44,.69]]){
    orb(fixed,x,-.071,z,r,.51*r,r*.76,0x8c795d,2)
    orb(fixed,x,.092,z,r*.89,r*.506,r*.637,0x81914e,2)
    for(let i=0;i<7;i++){
      const θ=i*2.39
      tree(fixed,x+r*.496*Math.cos(θ),z+r*.327*Math.sin(θ),r*(.093+.096*seed()),i+7,r*.43)
    }
  }
  box(fixed,-4.69,.094,1.92,5.53,.19,.62,C.timber)
  for(let j=0;j<28;j++)box(fixed,-7.34+j*.197,.206,1.92,.188,.039,.628,C.board)
  for(let i=0;i<5;i++)drum(fixed,-7.27+i*1.31,.113,2.228,.053,.058,.462,C.bark,8)
  bake(fixed)
}
export function marine(root){
  const fixed=group(root);sea(fixed)
  const vessel=group(root),kit=group(vessel)
  hull(kit);bake(kit)
  const optionA=group(vessel)
  box(optionA,-7.929,1.702,-1.54,1.92,.835,.667,C.board,.029)
  box(optionA,-7.929,2.132,-1.54,1.998,.069,.713,C.cream,.031)
  box(optionA,-8.319,2.177,-1.54,.731,.03,.456,C.ink,.013)
  for(let j=0;j<7;j++)box(optionA,-8.643+.107*j,2.202,-1.54,.018,.023,.406,chrome())
  box(optionA,-7.439,2.175,-1.54,.593,.046,.41,0x72817c,.02)
  tube(optionA,[[-7.461,2.19,-1.834],[-7.461,2.46,-1.834],[-7.461,2.46,-1.62],[-7.461,2.39,-1.62]],.027,chrome())
  bake(optionA)
  const optionB=upgrade(vessel,-3.34,4.04,0)
  const platform=box(vessel,0,.316,0,1,.193,3.03,teak,.069)
  const cargo=group(vessel),border=group(vessel)
  const borderMat=glow(0xf3c28b)
  frame(border,0,0,1,1,0,borderMat,.024)
  const shell=material(0xf5f1de,{roughness:.55})
  for(const sign of [-1,1]){
    const tube1=drum(cargo,.335*sign,.187,0,.114,.114,.766,shell)
    tube1.rotation.x=Math.PI/2
    box(cargo,sign*.337,.183,-.346,.221,.168,.154,C.ink,.074)
  }
  tube(cargo,[[.332,.187,.335],[.271,.187,.428],[0,.187,.476],[-.271,.187,.428],[-.332,.187,.335]],.109,shell)
  box(cargo,0,.064,0,.714,.082,.852,C.steel,.036)
  for(const j of [-1,1])box(cargo,0,.182,j*.101,.592,.039,.074,C.board,.018)
  const path=group(root)
  ribbon(path,track.map(([t,x,z])=>[x,z]),.057,0xf4e1ad,.045,.196)
  for(const u of [0,1]){
    const [x,z]=point(u);ring(path,x,.048,z,.22,C.cream,.027)
    drum(path,x,.117,z,.048,.067,.181,C.berry)
  }
  bake(path)
  const wake=group(vessel)
  for(const sign of [-1,1])for(let j=0;j<3;j++)tube(wake,[[-9,.071,sign*1.84],[-12,.1,sign*(2.5+j*.26)],[-16,.12,sign*(4.25+j*.68)]],.047,0xe1f9ee)
  return {update(s,d){
    optionA.visible=s.refit!==1;optionB.visible=s.refit!==0
    const X=-baseBoat.length/2-d.fit.depth/2
    platform.scale.x=d.fit.depth;platform.position.x=X
    border.position.set(X,.472,0);border.scale.set(d.fit.beam+s.margin/500,1,d.fit.length+s.margin/500)
    borderMat.color.setHex(d.fit.ok?0x84e2ae:0xff5e3e)
    cargo.position.set(X,.436,0);cargo.scale.set(d.fit.beam/1.01,1,d.fit.length/1.05)
    const p=s.t/100,k=phase(p,.025,.195)*(1-phase(p,.904,1))
    const f=.348-.216*k
    path.visible=k>.23
    wake.visible=k>.54&&Math.abs(d.progress-.5)>.04
    vessel.scale.setScalar(f)
    vessel.position.set(d.x,.011,d.z)
    vessel.rotation.y=d.yaw*k
    const upper=s.refit===1
    const centre=d.x-(upper?.24:1.16)*(1-k)
    return {yaw:-42+22*k,pitch:32+21*k,height:6.22+9.33*k,width:8.9+11.7*k,
      target:[centre*(1-k),.5*(1-k),d.z*(1-k)],light:[-.56,.81,.63]}
  }}
}

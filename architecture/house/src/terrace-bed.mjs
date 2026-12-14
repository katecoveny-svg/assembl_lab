import * as T from 'three'
import {easedSlab} from './summer-furnishings.mjs?v=terrace12'

// Keep the raised bed clear of the bolted pergola foot and of the slider.
export function windowBed(s){
  const right=-.025*s.width
  const post=-.235*s.width+Math.min(2.55,s.width*.188)/2
  const left=post+.146
  return {x:(left+right)/2,z:s.deck-.493,width:right-left}
}

export function plantedBed(s,{root,add,specimen}){
  const {x,z,width}=windowBed(s)
  const mineral=new T.MeshStandardMaterial({color:0x655d51,roughness:.91})
  const stone=new T.MeshStandardMaterial({color:0x8c8272,roughness:.80})
  const joint=new T.MeshStandardMaterial({color:0x26231f,roughness:.83})
  const soil=new T.MeshStandardMaterial({color:0x372c23,roughness:.98})
  const course=(w,y,h,d,r,m)=>add(easedSlab(w,h,d,r,.004),m,x,y,z)
  course(width-.096,.015,.043,.476,.031,joint)
  course(width-.015,.221,.384,.542,.055,mineral)
  course(width-.019,.413,.009,.54,.054,joint)
  course(width,.434,.033,.552,.053,stone)
  course(width-.078,.448,.014,.473,.039,soil)

  // Single draw for the fine flutes around the long face. Each half-round
  // projects just enough to catch the low sunlight without a sharp corner.
  const count=Math.ceil((width-.13)/.022)
  const flutes=new T.InstancedMesh(new T.CylinderGeometry(.0106,.0106,.372,9),mineral,count)
  const matrix=new T.Matrix4()
  for(let i=0;i<count;i++){
    const dx=width-.143
    flutes.setMatrixAt(i,matrix.makeTranslation(x+(i/(count-1)-.5)*dx,.22,z+.270))
    const c=.87+.12*Math.cos(i*7.23)
    flutes.setColorAt(i,new T.Color(c,c*.97,c*.95))
  }
  flutes.castShadow=flutes.receiveShadow=true
  root.add(flutes)

  // Mixed aggregate, inset into the darker growing medium. Deterministic
  // positions keep the detailing fixed through a time or finish change.
  let seed=32771
  const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647)
  const pebble=new T.MeshStandardMaterial({roughness:.95})
  const chip=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),pebble,280)
  const pose=new T.Object3D()
  for(let i=0;i<chip.count;i++){
    const r=.007+.022*rnd()
    pose.position.set(x+(rnd()-.5)*(width-.15),.456,z+(rnd()-.5)*.414)
    pose.rotation.set(.15*rnd(),rnd()*6.28,rnd()*.41)
    pose.scale.set(r,.45*r,.64*r)
    pose.updateMatrix()
    chip.setMatrixAt(i,pose.matrix)
    const c=.035+.21*rnd()**3
    chip.setColorAt(i,new T.Color(c,c*.87,c*.71))
  }
  chip.receiveShadow=true
  root.add(chip)

  const mixed=s.bed!=='Flax'&&s.bed!=='Daisies'
  const plants=[
    [-.365,-.02,'Carex testacea',.46],[-.235,.123,'Carex testacea',.33],
    [-.165,-.102,'Hebe',.44],[.014,-.033,'Harakeke',.49],
    [.194,.104,'Marlborough rock daisy',.27],[.331,-.075,'Carex testacea',.43],
    [.395,.094,'Carex testacea',.26]
  ]
  plants.forEach(([u,dz,kind,size],i)=>{
    if(s.bed==='Flax'&&i%2===0)return
    const type=mixed?kind:s.bed==='Flax'?'Harakeke':'Marlborough rock daisy'
    specimen(type,x+u*width,.455,z+dz,i,s.bed==='Flax'&&i!==3?.235:size)
  })
}

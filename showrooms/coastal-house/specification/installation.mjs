import {roomPicker} from './room-pick.mjs'
import {rad,wrap,tilt,nearest} from './navigation.mjs'
// An optional fit-out of the same Coastal House scene. The gallery wall,
// floor, fronts, slab, mixer and pendants are separate material targets.
// Neither the legacy House page nor the furniture fallback is replaced.
import * as T from 'three'
import {gooseneck,strand} from './fixtures.mjs'
import {deckMixer,islandLight} from '../kitchen-fittings.mjs'
import {brushField} from './sweep.mjs?v=1'
import {surfaces} from '../../../architecture/house/src/coastal-surfaces.mjs'
import {points as pieces} from '../room.mjs?v=depth5'
import {selections} from '../../shared/specification.mjs?v=fixture2'
import {clamp} from '../../shared/decision.mjs'

const xyz=(...a)=>new T.Vector3(...a)
export const stops=[0,250,528,731,1000]
export const route=[
 // Normalised position, lens centre, look point and vertical field of view.
 [0,1.046,1.42,-6.884,4.258,.91,-2.919,49.2],
 [107,1.225,1.404,-5.974,4.46,.96,-2.558,48],
 [250,1.335,1.342,-4.658,5.48,1.147,-3.53,46],
 [339,1.254,1.381,-3.977,5.183,1.287,-6.33,49],
 [432,1.036,1.437,-3.101,1.645,1.19,-6.914,52],
 [528,.05,1.406,-2.625,-.693,1.364,-6.261,53],
 [639,-1.02,1.58,-3.034,-.946,1.006,-5.809,51],
 [731,-2.34,1.67,-3.55,-1.053,1.025,-5.377,46],
 [807,-2.632,1.52,-3.62,.16,1.04,-5.065,47],
 [906,-1.945,1.414,-2.113,3.756,1.104,-3.658,51],
 [1000,-.157,1.335,-.899,4.013,1.078,-4.515,56]
]
const pos=new T.CatmullRomCurve3(route.map(p=>xyz(...p.slice(1,4))))
const target=new T.CatmullRomCurve3(route.map(p=>xyz(...p.slice(4,7))))
const axis=xyz(0,1,0)
export function lens(camera,s,aspect){
 const t=clamp(s.travel,0,1000)
 const i=Math.min(route.length-2,Math.max(0,route.findIndex((p,n)=>n>0&&p[0]>=t)-1))
 const a=route[i],b=route[i+1],f=(t-a[0])/(b[0]-a[0]),u=(i+f)/(route.length-1)
 const eye=pos.getPoint(u),aim=target.getPoint(u)
 // Keep the seat and gallery in the clear portion of a tall portrait
 // frame. The correction is continuous and identical in both schemes.
 const narrow=clamp((.96-aspect)/.48)
 const living=clamp(1-Math.max(0,t-90)/194)
 // Centre the full island set at the kitchen stop in portrait. Ease
 // back to the surveyed walkthrough before reaching the mixer close-up.
 const falloff=clamp(1-Math.abs(t-528)/93)
 const kitchen=falloff*falloff*(3-2*falloff)
 const angle=aim.sub(eye).normalize().applyAxisAngle(axis,-s.pan*.012+narrow*(living*.115+kitchen*.099))
 const right=angle.clone().cross(axis).normalize()
 angle.applyAxisAngle(right,s.tilt*.011-narrow*(.028+.086*living))
 if(s.eye){
  const {x,y,z,yaw,pitch}=s.eye
  eye.set(x/1000,y/1000,z/1000)
  angle.set(Math.sin(yaw*rad)*Math.cos(pitch*rad),Math.sin(pitch*rad),Math.cos(yaw*rad)*Math.cos(pitch*rad))
 }
 camera.position.copy(eye)
 camera.aspect=aspect
 camera.fov=a[7]+(b[7]-a[7])*f+clamp((1.38-aspect)/.91)*24
 camera.fov+=kitchen*clamp((.55-aspect)/.13)*9
 camera.zoom=s.zoom/100
 camera.lookAt(eye.clone().add(angle))
 camera.updateMatrixWorld()
 camera.updateProjectionMatrix()
}
function relief(){
 // One 40 cm tile of irregular limewash grain. A secondary frequency
 // softens the join at the edge of each trowel pass.
 const n=256,data=new Uint8Array(n*n*4)
 let k=4905361
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  k=(Math.imul(k,1664525)+1013904223)>>>0
  const u=x/n*Math.PI*2,v=y/n*Math.PI*2
  const v1=128+56*(k/4294967296-.5)+15*Math.sin(5*u+3*v+Math.sin(2*v))+9*Math.cos(3*u-7*v)
  data.set([v1,v1,v1,255],4*(y*n+x))
 }
 const m=new T.DataTexture(data,n,n)
 m.wrapS=m.wrapT=T.RepeatWrapping
 m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter
 m.generateMipmaps=true;m.repeat.set(7.88/.4,2.97/.4);m.needsUpdate=true
 return m
}
function groupFrom(root,first,id){
 const g=new T.Group()
 g.userData.spec=id
 for(const c of root.children.slice(first))g.add(c)
 root.add(g)
 return g
}
function tag(m,id){m.userData.spec=id;return m}
const stations=[[6.87,1.82,-1.11],[1.255,.01,-5.333],[-.623,2.18,-7.421],[-.152,.944,-5.23],
 [-1.37,1.,-5.369],[-.822,2.033,-5.28],...pieces]
export function installation(){
 let shell,plan,add,rod,kit,base,notify,mixer,pendant,light
 const paints=[],uvs=[],timber=[],stones=[]
 let last=[],pickable=[],contact,field=1
 const applied=brushField()
 function palette(i){
   return timber[i]??=surfaces({...plan,timber:i===1?'Walnut':'Oak'},notify)
 }
 function rock(i){
   return stones[i]??=surfaces({...plan,stone:['Travertine','Marble','Basalt'][i]},notify)
 }
 // The in-flight preview and the completed finish share the same
 // physical quantities, texture scale, local tint and surface response.
 function material(m,id,j){
   if(id===0)return {colour:new T.Color(selections[0].options[j].colour),
     roughness:[.96,.82,.925][j],bump:[.00047,.00083,.00069][j]}
   const source=id===3?rock(j).slab:palette(j).veneer
   const colour=source.color.clone()
   if(j===2&&id===1)colour.set('#e5eeff').multiplyScalar(1.35)
   if(j===2&&id===2)colour.set('#514f50')
   if(m.userData.shadow)colour.multiplyScalar(m.userData.shadow)
   const roughness=id===3?source.roughness:(id===1?[.82,.73,.93]:[.85,.71,.7])[j]
   const ratio=id===3?rock(last[id]??0).stonePitch/rock(j).stonePitch:palette(last[id]??0).pitch/palette(j).pitch
   return {source,colour,roughness,ratio}
 }
 let view,closest
 const publicAPI={
  points:stations,
  position(camera,s,aspect){
    view=camera
    lens(camera,s,aspect)
    field=2*Math.tan(camera.getEffectiveFOV()*Math.PI/360)
  },
  pose(){
    if(!view)return null
    const dir=view.getWorldDirection(new T.Vector3())
    const [x,y,z]=view.position.toArray().map(n=>Math.round(n*1000))
    return nearest({x,y,z,yaw:wrap(Math.atan2(dir.x,dir.z)/rad),pitch:tilt(Math.asin(dir.y)/rad)})
  },
  footing(){
    if(!contact)return null
    const {point,object}=contact
    if(point.y<-.17||point.y>.065)return null
    const id=object.userData.target
    if(id!==1&&id!==8&&id!==-1)return null
    return nearest({x:Math.round(point.x*1000),z:Math.round(point.z*1000)},245)
  },
  swipe(i,j,screenFraction){
    const count=applied.touch(contact,i,j,material,screenFraction*field)
    if(count)notify()
    return count
  },
  dry(){if(applied.clear())notify()},
  begin(o){
   ;({shell,plan,add,rod,kit,palette:base,invalidate:notify}=o)
   timber[0]=stones[0]=base
   this.floor=tag(base.veneer.clone(),1)
   this.fronts=tag(base.veneer.clone(),2)
   this.worktop=tag(base.slab.clone(),3)
   for(const c of shell.children)if(c.material===base.veneer)c.material=this.floor
   plan.mixer='Heirloom 101'
  },
  gallery(){
   const wall=shell.children.find(o=>o.isMesh&&o.geometry.parameters?.width===.056&&Math.abs(o.geometry.parameters.depth-7.88)<.002&&o.position.x>6.8)
   if(!wall)throw Error('The feature wall has changed')
   tag(wall.material,0)
   wall.material.bumpMap=relief()
   wall.material.bumpScale=.00062
  },
  slat(o,i){
   const uv=o.geometry.attributes.uv
   for(let j=0;j<uv.count;j++)uv.setXY(j,i*.093+uv.getX(j)*.037/1.83,i*.222+uv.getY(j)*.732/1.83)
  },
  mixers(first,x,z){
   deckMixer(add,x,z)
   const chrome=groupFrom(shell,first,4)
   const start=shell.children.length
   deckMixer(add,x,z,true)
   const black=groupFrom(shell,start,4)
   const last=shell.children.length
   gooseneck(add,x,z)
   mixer=[chrome,black,groupFrom(shell,last,4)]
   for(const g of mixer)g.userData.assembly='mixer'
  },
  pendants(first,x,z){
   const bar=groupFrom(shell,first,5),start=shell.children.length
   const opal=new T.MeshPhysicalMaterial({color:0xfff9eb,roughness:.44,clearcoat:.44,clearcoatRoughness:.25,emissive:0xffd6a5})
   // A grazing ray crosses a thicker layer of milk glass. Retain a
   // readable shoulder and let the existing clear coat carry highlights.
   opal.onBeforeCompile=shader=>{
     const slot='#include <emissivemap_fragment>'
     shader.fragmentShader=shader.fragmentShader.replace(slot,slot+`
       float opalCos=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
       totalEmissiveRadiance*=.23+.86*opalCos*opalCos;`)
   }
   opal.customProgramCacheKey=()=>'coastal-opal-1'
   islandLight(add,x,z,opal,true)
   const globes=groupFrom(shell,start,5)
   light=new T.PointLight(0xffd797,0,3.75,1.7)
   light.position.set(x,1.736,z);shell.add(light)
   // Both powder coats share one cage. The two render passes update
   // its finish independently, including in split comparison mode.
   const firstCage=shell.children.length
   const coat=strand(add,x,z,opal)
   const cage=groupFrom(shell,firstCage,5)
   pendant={groups:[bar,globes,cage],opal,coat}
   for(const g of pendant.groups)g.userData.assembly='pendant'
  },
  bind(scene){
   const seen=new Set()
   scene.traverse(o=>{
    if(!o.isMesh||o.material?.transparent)return
    let id=o.material.userData.spec
    for(let g=o;g;g=g.parent){
     if(g.userData.spec!=null)id=g.userData.spec
     if(g.userData.index!=null&&g.userData.index>=0)id=g.userData.index+6
    }
    o.userData.target=id??-1
    pickable.push(o)
    if(id==null||id>3)return
    const m=o.material
    if(!seen.has(m)){
     paints.push([m,id])
     applied.add(m,id)
     seen.add(m)
    }
    if(id>0&&o.geometry.attributes.uv){
     const uv=o.geometry.attributes.uv
     uvs.push([id,uv,uv.array.slice()])
    }
   })
  },
  prepare(states){
    return states.filter(s=>s.atelier).flatMap(({atelier:a})=>[palette(a[1]).veneer,palette(a[2]).veneer,rock(a[3]).slab])
  },
  apply(s){
   const values=s.atelier
   if(!values)return false
   const changed=values.map((v,i)=>last[i]!==v)
   for(const [m,id] of paints){
    if(!changed[id])continue
    const p=material(m,id,values[id])
    m.color.copy(p.colour)
    m.roughness=p.roughness
    if(id===0)m.bumpScale=p.bump
    else{
      m.map=p.source.map;m.normalMap=p.source.normalMap;m.roughnessMap=p.source.roughnessMap
      m.normalScale.copy(p.source.normalScale)
    }
   }
   for(const [id,uv,original] of uvs){
    if(!changed[id])continue
    const ratio=id===3?base.stonePitch/rock(values[id]).stonePitch:base.pitch/palette(values[id]).pitch
    for(let n=0;n<uv.array.length;n++)uv.array[n]=original[n]*ratio
    uv.needsUpdate=true
   }
   for(const [i,g] of mixer.entries())g.visible=i===values[4]
   for(const [i,g] of pendant.groups.entries())g.visible=i===Math.min(values[5],2)
   if(changed[5]&&values[5]>=2)pendant.coat.color.set(selections[5].options[values[5]].colour)
   const on=values[5]!==0&&s.light!==2
   pendant.opal.emissiveIntensity=on?(s.light===1?1.87:.51):.04
   light.intensity=on?(s.light===1?2.13:.48):0
   last=values.slice()
   return changed[4]||changed[5]
  },
  pick(ray){
    closest??=roomPicker(pickable)
    contact=closest(ray)
    return contact?.object.userData.target??-1
  }
 }
 return publicAPI
}

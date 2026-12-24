// Yacht Studio's exterior, handed to the opening as plain geometry and finishes, so either version of three.js can draw it.
import * as T from 'three'
import {createYacht} from '/architecture/yacht/src/scene.mjs?v=inlet2'
import {initial} from '/architecture/yacht/src/model.mjs'
import {daylight,material} from '/shared/garden/surface.mjs'

export const paints=[0x78868d,0xd7e3e5,0x095351,0x132434,0x967255]
// hollow: her shell alone, for a page that brings a saloon of its own (moonrise/saloon.js).
export function boat(low,cabin,hollow=false){
 const scene=new T.Scene(),root=new T.Group(),camera=new T.PerspectiveCamera(),sun=daylight(scene)
 const sky=scene.children.find(o=>o.isMesh),ambient=new T.HemisphereLight()
 scene.add(root)
 function add(g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=!m.transparent;root.add(o);return o}
 function rod(a,b,r,m){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),mesh=add(new T.CylinderGeometry(r,r,start.distanceTo(end),low?6:12),m,...start.clone().lerp(end,.5).toArray())
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());return mesh
 }
 const state={...initial(),...(cabin?{top:'Travertine'}:{}),style:'Sport cruiser',light:'Blue hour',hull:'Titanium',glass:'Smoke'}
 createYacht(cabin)(state,{scene,root,add,rod,sun,ambient,sky,camera,finish:material,inlet:true,compact:low,hollow})
 root.updateMatrixWorld(true)
 const finishes=[],known=new Map(),pictures=new Map(),parts=[]
 const picture=t=>{
  if(!t?.image)return null
  if(!pictures.has(t)){const i=t.image,data=i.data?{data:i.data,width:i.width,height:i.height}:null;pictures.set(t,{image:data?null:i,data,wrap:[t.wrapS,t.wrapT],repeat:t.repeat.toArray(),offset:t.offset.toArray(),rotation:t.rotation,srgb:t.colorSpace===T.SRGBColorSpace,flip:t.flipY})}
  return pictures.get(t)
 }
 const finish=m=>{
  if(!known.has(m)){
   known.set(m,finishes.length)
   finishes.push({cloth:m.color?.getHex()===0xfff4e2&&!!m.map,kind:m.isMeshPhysicalMaterial?'physical':m.isMeshBasicMaterial?'basic':'standard',hull:!!m.isMeshPhysicalMaterial&&m.color.getHex()===paints[0],color:m.color.toArray(),roughness:m.roughness,metalness:m.metalness,clearcoat:m.clearcoat,clearcoatRoughness:m.clearcoatRoughness,
    emissive:m.emissive?.toArray(),emissiveIntensity:m.emissiveIntensity,opacity:m.opacity,transparent:m.transparent,side:m.side,depthWrite:m.depthWrite,vertexColors:m.vertexColors,blending:m.blending,map:picture(m.map),bump:picture(m.bumpMap),bumpScale:m.bumpScale,normal:picture(m.normalMap),alphaTest:m.alphaTest})
  }
  return known.get(m)
 }
 const a=new T.Vector3()
 root.traverse(o=>{
  if(!o.isMesh||!o.visible||!o.geometry?.attributes.position)return
  for(let p=o.parent;p&&p!==root;p=p.parent)if(!p.visible)return
  const list=[o.material].flat(),g=o.geometry
  if(list.some(m=>!m||m.isShaderMaterial))return
  // Fitted out, she comes with neighbours at anchor and a deck crane nobody has placed yet. They stay behind.
  if(cabin){if(g.attributes.position.array.some(v=>v!==v))return;g.computeBoundingSphere();if(a.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld).length()>16)return}
  const attributes={};for(const k of ['position','normal','uv','color'])if(g.attributes[k]&&!g.attributes[k].isInterleavedBufferAttribute)attributes[k]={array:g.attributes[k].array,size:g.attributes[k].itemSize,normalized:g.attributes[k].normalized}
  parts.push({attributes,index:g.index?.array||null,groups:Array.isArray(o.material)?g.groups:null,finish:list.map(finish),matrix:o.matrixWorld.toArray(),count:o.isInstancedMesh?o.count:0,instances:o.isInstancedMesh?o.instanceMatrix.array:null,tints:o.instanceColor?.array||null,order:o.renderOrder,cast:o.castShadow,receive:o.receiveShadow})
 })
 // Points along the boat's own lines: hull sections and waterlines, then every crease of the deck, glass and rails.
 function lines(count,rand){
  const found=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),seen=new Set()
  const keep=(p,q,weight,tone)=>{const l=p.distanceTo(q);if(l>.004)found.push([p.x,p.y,p.z,q.x-p.x,q.y-p.y,q.z-p.z,l*weight,tone])}
  for(const o of root.children){
   const g=o.geometry,m=o.material
   if(!o.isMesh||o.isInstancedMesh||!g||seen.has(g)||m.map&&m.transparent)continue
   seen.add(g);g.computeBoundingBox()
   const size=g.boundingBox.getSize(new T.Vector3()),hull=m.isMeshPhysicalMaterial&&m.color.getHex()===paints[0],at=g.attributes.position,index=g.index,n=index?index.count:at.count
   if(size.x<3.5||n>130000)continue
   const warm=m.color&&m.color.r>m.color.b*1.7?1:0
   if(hull)for(let i=0;i<n;i+=3){
    const v=[a,b,c].map((p,k)=>p.fromBufferAttribute(at,index?index.getX(i+k):i+k).applyMatrix4(o.matrixWorld))
    for(const[axis,step,weight]of [['x',.48,1],['y',.22,.8]]){
     const lo=Math.min(...v.map(p=>p[axis])),hi=Math.max(...v.map(p=>p[axis]))
     for(let s=Math.ceil(lo/step)*step;s<hi;s+=step){
      const cut=[];for(let k=0;k<3;k++){const p=v[k],q=v[(k+1)%3],d=q[axis]-p[axis];if((p[axis]<s)!==(q[axis]<s))cut.push(p.clone().lerp(q,(s-p[axis])/d))}
      if(cut.length===2&&cut[0].y>-.15)keep(cut[0],cut[1],weight,0)
     }
    }
   }
   const e=new T.EdgesGeometry(g,hull?20:32),p=e.attributes.position
   for(let i=0;i<p.count;i+=2){a.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);b.fromBufferAttribute(p,i+1).applyMatrix4(o.matrixWorld);if(a.y>-.15)keep(a,b,hull?2.4:size.y<1.8?.9:.42,warm)}
   e.dispose()
  }
  let total=0;for(const l of found)total+=l[6]
  const out=new Float32Array(count*4);let k=0,sum=found[0]?.[6]||0
  for(let i=0;i<count&&found.length;i++){
   const want=(i+rand())/count*total;while(sum<want&&k<found.length-1)sum+=found[++k][6]
   const l=found[k],u=rand(),j=()=>(rand()+rand()-1)*.012
   out.set([l[0]+l[3]*u+j(),l[1]+l[4]*u+j(),l[2]+l[5]*u+j(),l[7]],i*4)
  }
  // Shuffle, so no part of the boat waits for the last letter.
  for(let i=count-1;i>0;i--){const j=Math.floor(rand()*(i+1));for(let q=0;q<4;q++){const t=out[i*4+q];out[i*4+q]=out[j*4+q];out[j*4+q]=t}}
  return out
 }
 return {parts,finishes,lines,fitted:!!cabin,hollow}
}

// Use Yacht Studio's exterior inside the homepage inlet.
import * as T from 'three'
import {createYacht} from '/architecture/yacht/src/scene.mjs?v=inlet1'
import {initial} from '/architecture/yacht/src/model.mjs'
import {daylight,material} from '/shared/garden/surface.mjs'
import {outdoors} from '/shared/garden/coast.mjs'

// The sky the paint and glass reflect: ink, a little airglow, and one long cool band behind the camera, so the
// topsides carry a single soft highlight.
function afterglow(){
 const w=256,h=128,values=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=((i+.5)/w-.5)*Math.PI*2,b=((j+.5)/h-.5)*Math.PI
  const x=Math.cos(a)*Math.cos(b),y=Math.sin(b),z=Math.sin(a)*Math.cos(b)
  const up=Math.max(0,y),west=Math.max(0,(x*.24-z*.97)/Math.max(.05,Math.hypot(x,z))),east=Math.max(0,(z*.97+x*.1)/Math.max(.05,Math.hypot(x,z)))
  const glow=west**5*Math.exp(-up*7),veil=east**3*Math.exp(-(((up-.24)/.10)**2)),low=Math.exp(-up*6)
  const top=[.0035,.0060,.0130],n=(j*w+i)*4
  for(let k=0;k<3;k++){
   const sky=top[k]+low*[.016,.028,.048][k]+glow*[.05,.09,.16][k]+veil*[.34,.45,.66][k]
   values[n+k]=half(y>0?sky:[.0010,.0030,.0055][k]+Math.exp(y*6)*[.004,.030,.046][k])
  }
  values[n+3]=half(1)
 }
 const map=new T.DataTexture(values,w,h,T.RGBAFormat,T.HalfFloatType)
 map.mapping=T.EquirectangularReflectionMapping
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
// Reuse Yacht Studio's fitted hull. The inlet owns the camera, water,
// terrain and reflections from the cave entrance to the swim platform.
export function moor(world,renderer,low,at){
 const scene=new T.Scene(),root=new T.Group()
 const camera=new T.PerspectiveCamera(44,innerWidth/innerHeight,.06,820)
 const sun=daylight(scene)
 if(low)sun.shadow.mapSize.set(1024,1024)
 outdoors(scene,renderer)
 const ambient=scene.children.find(o=>o.isHemisphereLight),sky=scene.children.find(o=>o.isMesh)
 sky.renderOrder=100
 scene.add(root)
 function add(g,m,x=0,y=0,z=0){
  const o=new T.Mesh(g,m)
  o.position.set(x,y,z)
  o.castShadow=o.receiveShadow=!m.transparent
  root.add(o)
  return o
 }
 function rod(a,b,r,m){
  const start=new T.Vector3(...a),end=new T.Vector3(...b)
  const mesh=add(new T.CylinderGeometry(r,r,start.distanceTo(end),low?6:12),m,...start.clone().lerp(end,.5).toArray())
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
  return mesh
 }
 const state={...initial(),style:'Sport cruiser',light:'Blue hour',hull:'Titanium',glass:'Smoke'}
 const yacht=createYacht()(state,{scene,root,add,rod,sun,ambient,sky,camera,finish:material,inlet:true,compact:low})
 const paint=new Set()
 root.traverse(o=>{
  for(const m of [o.material].flat())if(m?.isMeshPhysicalMaterial&&m.color.getHex()===0x78868d)paint.add(m)
 })
 // By day the paint picks up turquoise from the shallows. After sunset it should stay a clean pearl.
 for(const m of paint){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey
  m.onBeforeCompile=(sh,gl)=>{
   before.call(m,sh,gl)
   sh.fragmentShader=sh.fragmentShader.replace('vec3(.021,.128,.145)','vec3(.004,.012,.018)').replace('vec3(.012,.082,.092)','vec3(.002,.008,.012)')
  }
  m.customProgramCacheKey=()=>key.call(m)+'night'
 }

 // Render the large opaque panels and cabin glass into the rippled
 // reflection. Subpixel fittings still render in the direct view.
 const reflections=new T.Group()
 const finishes=new Map()
 const mirroredPaint=[]
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!o.isMesh||!o.visible||o.parent!==root||!o.material?.color)return
  const g=o.geometry,m=o.material
  g.computeBoundingBox()
  const size=g.boundingBox.getSize(new T.Vector3()).multiply(o.scale)
  const area=Math.max(size.x*size.z,size.x*size.y,size.y*size.z)
  if(area<1.2||g.index?.count>30000&&!paint.has(m))return
  let copy=finishes.get(m)
  if(!copy){
   copy=new T.MeshBasicMaterial({color:m.color,side:T.DoubleSide})
   copy.color.multiplyScalar(m.isMeshBasicMaterial?.9:.055)
   finishes.set(m,copy)
   if(paint.has(m))mirroredPaint.push(copy)
  }
  const mesh=new T.Mesh(g,copy)
  mesh.applyMatrix4(o.matrix)
  reflections.add(mesh)
 })
 reflections.visible=false
 world.add(reflections)
 sky.material.dispose();sky.geometry.dispose()
 scene.environment?.dispose()
 world.environment=afterglow()
 world.environmentIntensity=1
 world.fog=scene.fog
 world.fog.color.set(0x070b14);world.fog.density=.0016
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.toneMapping=T.NeutralToneMapping
 sun.shadow.mapSize.setScalar(low?768:1280)
 // Night. A cool light from high behind the stern picks out the edges, and the boat's own lamps do the rest.
 sun.position.set(-11,10,-5).add(at);sun.target.position.copy(at);sun.color.set(0xa9c4ff);sun.intensity=1.5
 ambient.color.set(0x7f9cd0);ambient.groundColor.set(0x0b2c3c);ambient.intensity=.17
 // A breath of light from over your shoulder, so the topsides never go flat.
 const evening=new T.DirectionalLight(0xb7ccf2,.20);evening.position.set(-9,4,14).add(at);evening.target=sun.target
 // Lamps on: the saloon should read from across the water, with a little bloom through the glass.
 for(const[x,power]of[[-3.1,34],[-.9,40],[1.5,28]]){
  const lamp=new T.PointLight(0xffc88c,power,5.2,1.7);lamp.position.set(x,2.82,0);root.add(lamp)
 }
 const c=document.createElement('canvas');c.width=c.height=64
 const paper=c.getContext('2d'),halo=paper.createRadialGradient(32,32,0,32,32,32)
 for(const[k,v]of[[0,.85],[.25,.42],[.55,.12],[1,0]])halo.addColorStop(k,`rgba(255,190,120,${v})`)
 paper.fillStyle=halo;paper.fillRect(0,0,64,64)
 const warmth=new T.Mesh(new T.PlaneGeometry(10.5,3.4),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:.30,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false,fog:false}))
 warmth.position.set(-.9,2.35,0);warmth.renderOrder=6;root.add(warmth);reflections.add(warmth.clone())
 world.add(root,sun,evening,sun.target,ambient)
 root.position.copy(at)
 const sunlight=sun.position.clone().sub(at),over=evening.position.clone().sub(at)
 let previous=-1,lastAngle=100
 // Points along the boat's own lines: hull sections and waterlines, then every crease of the deck, glass and rails.
 function lines(count,rand){
  const found=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),seen=new Set()
  const keep=(p,q,weight,tone)=>{const l=p.distanceTo(q);if(l>.004)found.push([p.x,p.y,p.z,q.x-p.x,q.y-p.y,q.z-p.z,l*weight,tone])}
  for(const o of root.children){
   const g=o.geometry,m=o.material
   if(!o.isMesh||o.isInstancedMesh||!g||seen.has(g)||m.map&&m.transparent)continue
   seen.add(g);g.computeBoundingBox()
   const size=g.boundingBox.getSize(new T.Vector3()),hull=paint.has(m),at=g.attributes.position,index=g.index,n=index?index.count:at.count
   if(size.x<3.5||n>130000)continue
   const warm=m.color&&m.color.r>m.color.b*1.7?1:0
   if(hull)for(let i=0;i<n;i+=3){
    const v=[a,b,c].map((p,k)=>p.fromBufferAttribute(at,index?index.getX(i+k):i+k))
    for(const[axis,step,weight]of[['x',.72,1],['y',.34,.75]]){
     const lo=Math.min(...v.map(p=>p[axis])),hi=Math.max(...v.map(p=>p[axis]))
     for(let s=Math.ceil(lo/step)*step;s<hi;s+=step){
      const cut=[];for(let k=0;k<3;k++){const p=v[k],q=v[(k+1)%3],d=q[axis]-p[axis];if((p[axis]<s)!==(q[axis]<s))cut.push(p.clone().lerp(q,(s-p[axis])/d))}
      if(cut.length===2&&cut[0].y>-.15)keep(cut[0],cut[1],weight,0)
     }
    }
   }
   const e=new T.EdgesGeometry(g,hull?20:32),p=e.attributes.position
   for(let i=0;i<p.count;i+=2){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);if(a.y>-.15)keep(a,b,hull?2.4:size.y<1.8?.9:.42,warm)}
   e.dispose()
  }
  let total=0;for(const l of found)total+=l[6]
  const out=new Float32Array(count*4);let k=0,sum=found[0]?.[6]||0
  for(let i=0;i<count&&found.length;i++){
   const want=(i+rand())/count*total;while(sum<want&&k<found.length-1)sum+=found[++k][6]
   const l=found[k],u=rand(),j=()=>(rand()+rand()-1)*.018
   out.set([l[0]+l[3]*u+j(),l[1]+l[4]*u+j(),l[2]+l[5]*u+j(),l[7]],i*4)
  }
  // Shuffle, so no part of the boat waits for the last letter.
  for(let i=count-1;i>0;i--){const j=Math.floor(rand()*(i+1));for(let q=0;q<4;q++){const t=out[i*4+q];out[i*4+q]=out[j*4+q];out[j*4+q]=t}}
  return out
 }
 return {
  lines,
  update(time,angle,finish,anchor,visible){
   root.visible=visible
   if(!visible)return
   root.position.copy(anchor)
   sun.position.copy(anchor).add(sunlight)
   sun.target.position.copy(anchor)
   evening.position.copy(anchor).add(over)
   if(previous!==finish){
    const colour=[0x78868d,0xd7e3e5,0x095351,0x132434,0x967255][finish]
    for(const m of paint)m.color.setHex(colour)
    for(const m of mirroredPaint)m.color.setHex(colour).multiplyScalar(.055)
    previous=finish
   }
   root.rotation.y=-angle
   root.position.y=at.y+.029*Math.sin(time*1.37)
   root.rotation.x=.005*Math.sin(time*.81)
   if(Math.abs(angle-lastAngle)>.026){
    renderer.shadowMap.needsUpdate=true
    lastAngle=angle
   }
   yacht.animate(time,false)
  },
  reflect(on){
   if(on){
    if(!root.visible)return
    reflections.position.copy(root.position)
    reflections.quaternion.copy(root.quaternion)
    reflections.visible=true
    root.visible=false
   }else if(reflections.visible){
    reflections.visible=false
    root.visible=true
   }
  },
  dispose(){
   world.remove(reflections)
   for(const m of finishes.values())m.dispose()
   const resources=new Set([sun,world.environment])
   root.traverse(o=>{
    if(o.geometry)resources.add(o.geometry)
    if(o.isInstancedMesh||o.isLight)resources.add(o)
    for(const m of [o.material].flat())if(m){
     resources.add(m)
     for(const item of Object.values(m))if(item?.isTexture)resources.add(item)
    }
   })
   world.remove(root,sun,evening,sun.target,ambient)
   world.environment=null;world.fog=null
   for(const item of resources)item?.dispose?.()
   renderer.shadowMap.enabled=false
  }
 }
}

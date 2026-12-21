// The editor projects a stroke through an orthographic lens onto a bed in metres.
// Only rebuild the changed species. The terrain changes only when the bank moves.
import * as T from '../lab/v3/r187/three.mjs'
import {habitat,bedUV,brushRadius} from './habitat.mjs?v=brook3'
import {greenery,botanics} from './bed-plants.mjs?v=alpine2'
import {wildlife} from './animals.mjs?v=brook3'
import {pondSheet,pondFloor} from './bed-water.mjs?v=brook3'
import {createLighting} from '../shared/rendering/lighting.mjs?v=brook3'
import {undergrowth,verge} from './bank-detail.mjs?v=brook3'

const {min,max,cos,sin,PI}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
function release(group){
 const resources=new Set()
 group.traverse(m=>{
   if(m.isInstancedMesh)resources.add(m)
   for(const r of [m.geometry,m.material,m.customDepthMaterial])if(r)resources.add(r)
 })
 group.clear()
 resources.forEach(r=>r.dispose())
}
// Same 10 cm grid and triangle diagonals as the editor's height field.
// Write the horizontal plane directly into the final buffers. Normals are
// calculated after the first fill, once we know the shape of the pond.
function bedGrid(){
 const plane=new T.BufferGeometry(),count=201*181
 const pos=new Float32Array(count*3),uv=new Float32Array(count*2)
 const indices=new Uint16Array(200*180*6)
 let p=0
 for(let j=0;j<=180;j++)for(let i=0;i<=200;i++){
   const a=j*201+i,b=a+201
   pos[a*3]=i*.1-10;pos[a*3+2]=j*.1-9
   uv[a*2]=i/200;uv[a*2+1]=1-j/180
   if(i===200||j===180)continue
   indices[p++]=a;indices[p++]=b;indices[p++]=a+1
   indices[p++]=b;indices[p++]=b+1;indices[p++]=a+1
 }
 plane.setIndex(new T.BufferAttribute(indices,1))
 plane.setAttribute('position',new T.BufferAttribute(pos,3))
 plane.setAttribute('uv',new T.BufferAttribute(uv,2))
 // Conservative bounds for every brush edit, including a full pond.
 plane.boundingSphere=new T.Sphere(new T.Vector3(),14)
 return plane
}
export async function createBed(canvas){
 // High-density screens already oversample the CSS image. Avoid a second
 // multisample surface on those devices, preserving the two-megapixel ceiling.
 const density=Math.min(window.devicePixelRatio||1,Math.sqrt(2000000/Math.max(1,innerWidth*innerHeight)))
 const mobile=matchMedia('(pointer:coarse), (max-width:720px)').matches
 const loader=new T.TextureLoader()
 const texture=k=>loader.loadAsync('/agency-home/pavilion/assets/'+k+'.webp')
 const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:density<1.75})
 // Overlap image loading with the 13k thatch strokes and terrain setup.
 const assets=Promise.all([texture('aerial_grass_rock'),texture('rock_face_03').catch(()=>null)])
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,3,-3,.1,50)
 const grass=undergrowth(T),plane=bedGrid()
 const [map,rock]=await assets
 for(const t of [map,rock].filter(Boolean)){
   t.wrapS=t.wrapT=T.RepeatWrapping
   t.colorSpace=T.SRGBColorSpace
 }
 const rebuildBank=verge(T,scene,mobile,rock||map)
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.type=T.PCFShadowMap
 const rig=createLighting(T,{scene,renderer,normalise:true,profile:'architecture',phase:'day',
   shadowSize:mobile||innerWidth<1400?1024:2048,span:10,toneMapping:T.NeutralToneMapping})
 const shadow=rig.sun.shadow
 shadow.bias=-.00022;shadow.normalBias=.004;shadow.radius=shadow.mapSize.x>1024?1.6:1.03
 const clock={value:0},sun={value:new T.Vector3()},strength={value:1}
 const earth=new T.MeshLambertMaterial({map,vertexColors:true})
 const ground=new T.Mesh(plane,earth)
 ground.receiveShadow=true
 // Draw the foliage and stones first. Their depth rejects hidden pond
 // and grass fragments before the expensive floor lighting runs.
 ground.renderOrder=8
 scene.add(ground)
 const colors=new T.BufferAttribute(new Float32Array(plane.attributes.position.count*3),3)
 plane.setAttribute('color',colors)
 earth.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{bedSun:sun,bedTime:clock,bedBeam:strength,thatch:{value:grass}})
   s.vertexShader='varying vec3 bed;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbed=position;')
   s.fragmentShader='uniform sampler2D thatch; varying vec3 bed;uniform vec3 bedSun;uniform float bedTime,bedBeam;\n'+
    pondFloor(mobile)+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 turf=bed.xz;
      vec3 a=texture2D(map,turf*.20).rgb;
      vec3 base=texture2D(thatch,turf*1.26).rgb;
      vec3 tufts=texture2D(thatch,mat2(.8,.6,-.6,.8)*turf*2.03).rgb;
      vec3 soil=(.74*base+.26*tufts)*vec3(.72,.92,.99)*(.71+1.84*a.g);
      diffuseColor.rgb*=pondFloorColour(soil,bed,map,bedSun,bedTime,bedBeam);
    `)
 }
 const sheet=pondSheet(T,clock,sun,strength,mobile)
 scene.add(sheet)
 // The distant ground continues below low or wide camera angles.
 const skirt=new T.PlaneGeometry(120,120).rotateX(-PI/2)
 skirt.translate(0,-.55,0)
 const edge=new T.MeshLambertMaterial({map:grass,color:0x9ba18b})
 const uv=skirt.getAttribute('uv')
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*94,uv.getY(i)*94)
 const skirtMesh=new T.Mesh(skirt,edge)
 skirtMesh.renderOrder=9
 scene.add(skirtMesh)
 const batches=new Map(),fauna=new T.Group()
 scene.add(fauna)
 let stateNow,runNow
 let faunaKey='',animate,contour,model,aspect=1,az=.115,alt=.805,zoom=1,light=-1,changed=true,focusX=0,focusZ=0
 function position(){
   const span=min(11,max(4.69,3.49/aspect)/zoom)
   const aim=focusX+(stateNow?.seed>=2000000&&stateNow.seed<3000000&&!stateNow.empty?-.11-.79*clamp((1.48-aspect)*1.04,0,1):0)
   camera.left=-span*aspect/2;camera.right=-camera.left
   camera.top=span/2;camera.bottom=-span/2
   camera.position.set(aim+12*sin(az)*cos(alt),.19+12*sin(alt),focusZ+12*cos(az)*cos(alt))
   camera.lookAt(aim,.19,focusZ)
   camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
 function resize(w,h,d){aspect=w/h;renderer.setSize(Math.round(w*d),Math.round(h*d),false);position()}
 const ray=new T.Raycaster()
 function anchor(x,y){
   ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),camera)
   const o=ray.ray.origin,d=ray.ray.direction
   let t=(.13-o.y)/d.y
   for(let i=0;i<3;i++)t=(max(0,model.height(o.x+t*d.x,o.z+t*d.z))-o.y)/d.y
   return bedUV(o.x+t*d.x,o.z+t*d.z)
 }
 function fill(state,replay){
   stateNow=state;runNow=replay;position()
   model=habitat(state,replay)
   const bank=JSON.stringify(model.pools)
   if(bank!==contour){
     const pos=plane.attributes.position
     let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
     for(let i=0;i<pos.count;i++){
       const x=pos.getX(i),z=pos.getZ(i)
       const y=model.height(x,z)
       pos.setY(i,y)
       if(y<=0){x0=min(x,x0);x1=max(x,x1);z0=min(z,z0);z1=max(z,z1)}
     }
     // Extend one grid cell beyond the submerged vertices to cover cut triangles.
     sheet.visible=x0<=x1
     if(sheet.visible){
       sheet.position.set((x0+x1)*.5,0,(z0+z1)*.5)
       sheet.scale.set(x1-x0+.24,1,z1-z0+.24)
     }
     pos.needsUpdate=true;plane.computeVertexNormals()
     rebuildBank(model)
     contour=bank
   }
   if(light!==state.hour){
     light=state.hour
     const phase=[
       {phase:'day',sunK:5900,skyK:8450,sunLux:77800,skyLux:28900,groundLux:12500,referenceLux:54100,sunDirection:new T.Vector3(-5.4,5.9,-4.7)},
       {phase:'golden',skyK:8200,sunK:3550,sunLux:31200,skyLux:8400,groundLux:3900,referenceLux:15400,sunDirection:new T.Vector3(-5.2,2.35,-6.7)},
       {phase:'blue',skyK:11000,sunK:11700,sunLux:85,skyLux:49,groundLux:15,referenceLux:226,sunDirection:new T.Vector3(3.3,5.6,-3.4)}
     ][light]
     rig.set(phase)
     sun.value.copy(phase.sunDirection).normalize()
     strength.value=light===2?.04:1
   }
   const perKind=new Map(),shade=new Float32Array(colors.count)
   for(const [cx,cz,r] of rebuildBank.contact){
     const radius=r*15,x=cx*10+100,z=cz*10+90
     for(let j=Math.ceil(z-radius);j<=z+radius;j++)for(let i=Math.ceil(x-radius);i<=x+radius;i++){
       const q=max(0,1-((i-x)**2+(j-z)**2)/(radius*radius))
       shade[j*201+i]+=1.45*q*q
     }
   }
   // Root contact and diffuse sky occlusion, independent of shadow resolution.
   for(const p of model.planted){
     // In an orthographic view a whole drift has one pixel density.
     // Use the lighter flower meshes where the fluting is subpixel.
     const fine=zoom>1.28&&model.planted.length<=340||(!mobile&&model.planted.length<180)
     const batch=p.kind+(!fine&&p.kind!=='grass'&&p.kind!=='fern'?'-field':'')
     if(!perKind.has(batch))perKind.set(batch,[])
     perKind.get(batch).push(p)
     const radius=clamp(p.h*5,1.6,7),x=p.x*10+100,z=p.z*10+90
     for(let j=Math.ceil(z-radius);j<=z+radius;j++)for(let i=Math.ceil(x-radius);i<=x+radius;i++){
       const q=max(0,1-((i-x)**2+(j-z)**2)/(radius*radius))
       shade[j*201+i]+=.98*q*q
     }
   }
   for(let i=0;i<colors.count;i++){
     const x=plane.attributes.position.getX(i),z=plane.attributes.position.getZ(i)
     const edge=clamp(1.16-.020*x*x-.038*z*z,.59,1)
     const dapple=clamp(.97+.19*cos(1.65*x+.57*z+sin(z*3))+.11*sin(5.1*z-3.3*x)+.053*sin(9*x+7*z),.58,1.12)
     const k=edge*dapple/(1+.65*shade[i])
     const bankMix=clamp((plane.attributes.position.getY(i)-.021)*12,0,1)
     const water=.6+.4*k
     colors.setXYZ(i,water+(k*.92-water)*bankMix,water+(k*1.01-water)*bankMix,water+(k*.97-water)*bankMix)
   }
   colors.needsUpdate=true
   for(const [kind,part] of batches)if(!perKind.has(kind)){part.clear();batches.delete(kind)}
   for(const [kind,list] of perKind){
     const foliage=kind==='fern'||kind==='grass'
     const compact=mobile||zoom<=1.28||model.planted.length>340
     const key=(foliage&&compact?'small':'')+JSON.stringify(list),prior=batches.get(kind)
     if(prior?.key===key)continue
     const group=new T.Group()
     scene.add(group)
     if(foliage)greenery(group,list,clock,compact)
     else botanics(group,list,clock,mobile||kind.endsWith('-field'),kind.endsWith('-field'))
     // Keep shader programs resident across strokes. Retire replaced geometry
     // after the next draw so a material never loses its last live reference.
     prior?.clear()
     batches.set(kind,{key,clear(){scene.remove(group);retired.push(group)}})
   }
   const visitors=JSON.stringify(model.fauna)
   if(faunaKey!==visitors){
     release(fauna)
     animate=model.fauna.length?wildlife(fauna,model.fauna,clock,true):null
     faunaKey=visitors
   }
   changed=true
   return model
 }
 const retired=[]
 let lastShadow=-10
 function draw(t,watch){
   clock.value=t
   animate?.(t)
   if(changed||t-lastShadow>.62){renderer.shadowMap.needsUpdate=true;lastShadow=t;changed=false}
   renderer.render(scene,camera)
   while(retired.length)release(retired.pop())
 }
 return {fill,resize,anchor,draw,
   diameter:size=>brushRadius(size)*canvas.clientHeight/camera.top,
   rotate(dx,dy){az-=dx*.009;alt=clamp(alt+dy*.008,.28,1.565);position()},
   zoom(factor){
     const was=zoom>1.28
     zoom=clamp(zoom*factor,.78,2.8);position()
     if(was!==(zoom>1.28))fill(stateNow,runNow)
   },
   pan(x,y){focusX=clamp(focusX+x,-4,4);focusZ=clamp(focusZ+y,-2.6,2);position()},
   reset(){az=.115;alt=.805;zoom=1;focusX=focusZ=0;position();fill(stateNow,runNow)}
 }
}

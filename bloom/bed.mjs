// The editor projects a stroke through an orthographic lens onto a bed in metres.
// Only rebuild the changed species. The terrain changes only when the bank moves.
import * as T from '../lab/v3/r187/three.mjs'
import {habitat,bedUV,brushRadius} from './habitat.mjs?v=bed1'
import {greenery} from './grass.mjs?v=8'
import {botanics} from './botanics.mjs?v=8'
import {wildlife} from './animals.mjs?v=4'
import {causticGLSL} from '../shared/rendering/focus.mjs'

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
export async function createBed(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,preserveDrawingBuffer:true})
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,3,-3,.1,50)
 const mobile=matchMedia('(pointer:coarse), (max-width:720px)').matches
 const map=await new T.TextureLoader().loadAsync('/agency-home/pavilion/assets/aerial_grass_rock.webp')
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=min(4,renderer.capabilities.getMaxAnisotropy())
 const sunlight=new T.DirectionalLight(0xffecd2,2.38)
 const sky=new T.HemisphereLight(0xe8f3ff,0xb6a285,1.63)
 scene.add(sunlight,sky)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.type=T.PCFShadowMap
 sunlight.castShadow=true
 const shadow=sunlight.shadow
 shadow.mapSize.setScalar(mobile?1024:2048)
 Object.assign(shadow.camera,{left:-5,right:5,top:4.4,bottom:-4.4,near:.15,far:29})
 shadow.camera.updateProjectionMatrix();shadow.bias=-.00026;shadow.normalBias=.006
 const clock={value:0},sun={value:new T.Vector3()},strength={value:1}
 const plane=new T.PlaneGeometry(20,18,200,180).rotateX(-PI/2)
 const earth=new T.MeshLambertMaterial({map,vertexColors:true})
 const ground=new T.Mesh(plane,earth)
 ground.receiveShadow=true
 scene.add(ground)
 const colors=new T.BufferAttribute(new Float32Array(plane.attributes.position.count*3),3)
 plane.setAttribute('color',colors)
 earth.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{bedSun:sun,bedTime:clock,bedBeam:strength})
   s.vertexShader='varying vec3 bed;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbed=position;')
   s.fragmentShader='varying vec3 bed;uniform vec3 bedSun;uniform float bedTime,bedBeam;\n'+
    causticGLSL({quality:mobile?'mobile':'high',waterDepth:.34})+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 turf=bed.xz;
      vec3 a=texture2D(map,turf*.36).rgb;
      vec3 b=texture2D(map,mat2(.8,.6,-.6,.8)*turf*.119).rgb;
      vec3 mulch=texture2D(map,turf*1.19).rgb;
      vec3 soil=mix(a,b,.44)*(.79+2.9*mulch.r);
      float grain=texture2D(map,turf*2.47).g;
      soil*=vec3(.74,.98,1.24)*(.82+1.32*grain);
      soil+=vec3(.004,.009,.005);
      float widthMetres=length(fwidth(turf));
      float focus=awFocus(bed,widthMetres,bedSun,bedTime,1.7);
      float wet=1.-smoothstep(-.15,.016,bed.y);
      diffuseColor.rgb*=mix(soil,vec3(.022,.175,.155)*(.55+3.*b.r)*mix(1.,focus,bedBeam),wet);
    `)
 }
 const sheet=new T.Mesh(new T.PlaneGeometry(16,10).rotateX(-PI/2),new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{clock},
   vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 p; uniform float clock;
    void main(){
      float a=dot(p.xz,vec2(21.,32.))+sin(24.*p.z+clock)+clock*1.8;
      float r=.04*sin(a)+.032*sin(53.*p.z-sin(a*.43)-clock);
      vec3 n=normalize(vec3(r,1.,.047*sin(p.x*35.+p.z*52.-clock)));
      float spec=pow(max(0.,dot(n,normalize(vec3(.046,1.,-.045)))),900.);
      gl_FragColor=vec4(vec3(.21,.42,.48)+spec*.76,.19+spec*.16);
      #include <colorspace_fragment>
    }`
 }))
 scene.add(sheet)
 const batches=new Map(),fauna=new T.Group()
 scene.add(fauna)
 let stateNow,runNow
 let faunaKey='',animate,contour,model,aspect=1,az=.17,alt=.86,zoom=1,light=-1,changed=true,focusX=0,focusZ=0
 function position(){
   const span=max(4.2,3.55/aspect)/zoom
   camera.left=-span*aspect/2;camera.right=-camera.left
   camera.top=span/2;camera.bottom=-span/2
   camera.position.set(focusX+12*sin(az)*cos(alt),.19+12*sin(alt),focusZ+12*cos(az)*cos(alt))
   camera.lookAt(focusX,.19,focusZ)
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
   stateNow=state;runNow=replay
   model=habitat(state,replay)
   const bank=JSON.stringify(model.pools)
   if(bank!==contour){
     const pos=plane.attributes.position
     sheet.visible=model.pools.some(p=>!p.dry)
     for(let i=0;i<pos.count;i++){
       const x=pos.getX(i),z=pos.getZ(i)
       pos.setY(i,model.height(x,z))
     }
     pos.needsUpdate=true;plane.computeVertexNormals()
     contour=bank
   }
   if(light!==state.hour){
     light=state.hour
     const [skyColor,skyPower,tint,power,y]=[[0xe3edff,1.56,0xffe9c4,2.9,7],[0xe2dcff,1.12,0xffad64,3.4,3],[0x93b0e2,.94,0xc5dfff,.74,6]][light]
     sky.color.set(skyColor);sky.intensity=skyPower;sunlight.color.set(tint);sunlight.intensity=power
     sunlight.position.set(-5,y,-4);sun.value.copy(sunlight.position).normalize()
     strength.value=light===2?.04:1
   }
   const perKind=new Map(),shade=new Float32Array(colors.count)
   // Root contact and diffuse sky occlusion, independent of shadow resolution.
   for(const p of model.planted){
     // In an orthographic view a whole drift has one pixel density.
     // Use the lighter flower meshes where the fluting is subpixel.
     const fine=zoom>1.28||(!mobile&&model.planted.length<180)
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
     const edge=clamp(1.12-.038*x*x-.07*z*z,.36,1)
     const dapple=clamp(1+.29*cos(2.1*x+.64*z+sin(z*4))+.17*sin(4.2*z-3*x),.6,1.17)
     const k=edge*dapple/(1+shade[i])
     colors.setXYZ(i,k*.52,k*.98,k*.91)
   }
   colors.needsUpdate=true
   for(const [kind,part] of batches)if(!perKind.has(kind)){part.clear();batches.delete(kind)}
   for(const [kind,list] of perKind){
     const key=JSON.stringify(list),prior=batches.get(kind)
     if(prior?.key===key)continue
     const group=new T.Group()
     scene.add(group)
     if(['fern','grass'].includes(kind))greenery(group,list,clock,true)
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
   if(changed||t-lastShadow>.44){renderer.shadowMap.needsUpdate=true;lastShadow=t;changed=false}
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
   reset(){az=.17;alt=.86;zoom=1;focusX=focusZ=0;position();fill(stateNow,runNow)}
 }
}

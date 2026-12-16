import {angle,eye,stand,lens,half,habitat} from './habitat.mjs'
import {cascade} from './cascade.mjs'
import * as T from '../lab/v3/r187/three.mjs'
import {greenery} from './grass.mjs?v=8'
import {botanics} from './botanics.mjs?v=8'
import {wildlife} from './animals.mjs?v=4'
import {pond,shallows} from './pond.mjs?v=8'
import {beech} from './beech.mjs?v=5'
import {rng,tools,tau} from './meadow.mjs'

const {sin,cos,hypot,min,max,abs}=Math
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const ease=t=>t*t*(3-2*t)
function reset(layer){
 const resources=new Set()
 layer.traverse(m=>{
   if(!m.isMesh)return
   if(m.isInstancedMesh)m.dispose()
   resources.add(m.geometry);resources.add(m.material);resources.add(m.customDepthMaterial)
 })
 layer.clear()
 resources.forEach(r=>r?.dispose())
}

function ground(scene,compact){
 const g=new T.PlaneGeometry(20,9,compact?224:330,compact?104:152)
 g.rotateX(-Math.PI/2);g.translate(0,0,-1)
 const p=g.attributes.position
 // Track the exact editable floor at its vertices. Depth is in metres,
 // stored as one byte per vertex for linear sampling even on phones.
 const cols=g.parameters.widthSegments+1,rows=g.parameters.heightSegments+1
 const depth=new T.DataTexture(new Uint8Array(p.count),cols,rows,T.RedFormat)
 depth.magFilter=depth.minFilter=T.LinearFilter
 // One small, mipmapped noise field supplies fine silt, moss and pebble
 // variation. Use unrelated rotations and wavelengths to avoid a grid.
 const seed=rng(8402)
 const grain=new T.DataTexture(Uint8Array.from({length:128*128},()=>seed()*256),128,128,T.RedFormat)
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter
 grain.generateMipmaps=grain.needsUpdate=true
 const m=new T.MeshStandardMaterial({roughness:1})
 m.onBeforeCompile=s=>{
   s.uniforms.meadowGrain={value:grain}
   s.vertexShader='varying vec3 meadowPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmeadowPos=position;')
   s.fragmentShader=`varying vec3 meadowPos;
   uniform sampler2D meadowGrain;
   float grit(vec2 p){
     vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
     q+=dot(q,q.yzx+33.33);
     return fract((q.x+q.y)*q.z);
   }\n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec2 ground=meadowPos.xz;
     mat2 tiltAxis=mat2(.8,-.6,.6,.8);
     vec2 strata=tiltAxis*ground;
     float loam=texture2D(meadowGrain,strata*.042).r;
     float mid=texture2D(meadowGrain,ground*.181).r;
     float fine=texture2D(meadowGrain,strata*.91).r;
     float sand=texture2D(meadowGrain,ground*2.18).r;
     float humus=loam*.58+mid*.32+fine*.1;
     float level=meadowPos.y+.054*(humus-.5);
     vec3 moss=mix(vec3(.030,.049,.009),vec3(.098,.116,.028),humus);
     vec3 bank=mix(vec3(.123,.094,.058),moss,smoothstep(.005,.117,level));
     vec3 soil=mix(vec3(.008,.029,.025),bank,smoothstep(-.35,.008,level));
     // The detail decays with depth and footprint. Warp and compress the
     // gravel coordinates on slopes so stones stay round on steep banks.
     float bed=smoothstep(-.344,-.054,level)*(1.-smoothstep(-.026,.065,level));
     vec2 cell=tiltAxis*(ground+vec2(.17,-.59)*meadowPos.y)*vec2(22.,27.)
       +.27*sin(ground.yx*15.)+.17*vec2(loam,mid);
     float footprint=length(fwidth(cell));
     if(bed>.0&&footprint<1.4){
       vec2 origin=floor(cell),offset=fract(cell),local=vec2(0.);
       float closest=4.,rim=4.,mineral=.0;
       for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
         vec2 stepCell=vec2(float(i),float(j));
         vec2 id=origin+stepCell;
         vec2 d=offset-stepCell-.09-.82*vec2(grit(id),grit(id+17.));
         float radius=dot(d,d);
         if(radius<closest){
           rim=closest;
           closest=radius;
           mineral=grit(id-5.);
           local=d;
         }else rim=min(rim,radius);
       }
       float shoulder=smoothstep(.0,.22,rim-closest);
       float oval=dot(local,local*vec2(.93,1.07));
       float bevel=shoulder*(1.-smoothstep(.115,.43,oval));
       vec3 stone=mix(vec3(.033,.044,.038),vec3(.236,.195,.147),mineral);
       stone=mix(stone,vec3(.154,.188,.183),smoothstep(.54,.86,loam)*.67);
       float tilt=clamp(.89-.81*local.x-.41*local.y-.31*oval,.42,1.4);
       vec3 shingle=mix(vec3(.043,.044,.033),stone*tilt,bevel);
       soil=mix(soil,shingle,bed*(1.-smoothstep(.39,1.36,footprint)));
     }
     diffuseColor.rgb=soil*(1.+.31*(mid-.5)+.54*(fine-.5)+.39*(sand-.5));
   `)
 }
 const mesh=new T.Mesh(g,m)
 mesh.receiveShadow=true;scene.add(mesh)
 // Retain full terrain for editing and normals. Submit only the strips
 // inside the widest camera sweep, with room for yaw and reflection.
 const {widthSegments:n,heightSegments:mRows}=g.parameters,all=g.index.array.slice()
 let aspect=1
 function crop(a){
   aspect=a
   let count=0
   for(let j=0;j<mRows;j++){
     const d=stand-p.getZ(j*(n+1)),reach=(d+.5)*half(a)*a+.56+.065*d
     const cut=max(0,Math.floor(n*(.5-reach/20)))
     g.index.array.set(all.subarray((j*n+cut)*6,((j+1)*n-cut)*6),count)
     count+=(n-2*cut)*6
   }
   g.setDrawRange(0,count);g.index.needsUpdate=true
 }
 function update(height){
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),z=p.getZ(i),y=height(x,z)
     p.setY(i,y)
     depth.image.data[i]=Math.round(clamp(-y/.42)*255)
   }
   g.index.array.set(all)
   depth.needsUpdate=true
   p.needsUpdate=true;g.computeVertexNormals();crop(aspect)
 }
 update.depth=depth
 update.crop=crop
 return update
}
function banks(model,compact,seed){
 const {height,stones,meadow,pools}=model
 const rand=rng(seed+889)
 const sample=(kind,n,h,spread)=>{
   for(let i=0;i<n;i++){
     const z=rand()*7.45-4.24
     const x=(rand()-.5)*min(13,(stand-z)*1.82)
     const y=height(x,z)
     if(kind==='fern'&&abs(x)<1.05&&z>1)continue
     if(y<.029||kind==='shrub'&&abs(x)<2.65||kind==='sedge'&&abs(x)<1.1)continue
     meadow.push({kind,x,y:y-.029,z,h:h+spread*rand(),seed:i+37})
   }
 }
 sample('grass',compact?1420:2210,.076,.184)
 sample('sedge',248,.17,.34)
 sample('fern',51,.26,.29)
 sample('shrub',59,.49,1.07)
 const occupied=new Set()
 for(const p of pools){
   if(p.dry||stones.length>240)continue
   const n=p.rx>1?110:18
   for(let i=0;i<n;i++){
     const a=tau*rand(),d=.87+.29*rand()
     const x=p.x+p.rx*d*cos(a),z=p.z+p.rz*d*sin(a)
     const id=Math.round(10*x)*1000+Math.round(10*z),y=height(x,z)
     if(abs(y)>.115||occupied.has(id))continue
     occupied.add(id)
     const h=.06+.32*rand()**2
     stones.push({kind:'stone',x,y:y-h*.17,z,h,seed:302+stones.length})
     if(y>.022&&abs(x)>.61)meadow.push({kind:'sedge',x,y:y-.03,z,h:.14+.27*rand(),seed:432+stones.length})
   }
   if(p.rx<.82)continue
   for(let i=0;i<10;i++){
     const x=p.x+.56*p.rx+.27*cos(i*2.4),z=p.z+.48*p.rz+.32*sin(i*2.4)
     if(height(x,z)<-.12)stones.push({kind:'lily',x,y:0,z,h:.14+.135*rand(),flower:i%6===0,pink:i===6,seed:i*704})
   }
 }
 const limit=compact?130:245
 for(const p of pools){
   if(p.dry||stones.length>=limit)continue
   const n=p.rx>1?110:18
   // Gravel fans gather at the waterline. Use a separate sequence so
   // editing gravel never shifts a plant or a flowering lily.
   const gravel=rng(seed+Math.round(889*p.x+991*p.z))

   for(let i=0;i<n*3&&stones.length<limit;i++){
     const a=tau*gravel(),d=.77+.29*gravel()
     const x=p.x+p.rx*d*cos(a),z=p.z+p.rz*d*sin(a),y=height(x,z)
     if(y<-.15||y>.027)continue
     const h=.028+.09*gravel()**2
     stones.push({kind:'stone',x,y:y-.041*h,z,h,seed:i+866})
   }
 }
}
export async function createGarden(canvas){
 const compact=matchMedia('(pointer:coarse)').matches||innerWidth<750
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true})
 renderer.toneMapping=T.NeutralToneMapping
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.05,190)
 const wind={value:0},sun=new T.DirectionalLight(),bounce=new T.HemisphereLight()
 scene.add(sun,bounce,sun.target)
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(compact?1024:1536)
 Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.2,far:23})
 sun.shadow.normalBias=.007;sun.shadow.bias=-.00019;sun.shadow.radius=1.45
 const photo=await new T.TextureLoader().loadAsync(new URL('./alpine.jpg',import.meta.url).href)
 photo.colorSpace=T.SRGBColorSpace;photo.minFilter=T.LinearFilter;photo.generateMipmaps=false
 const range=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:photo,toneMapped:false,fog:false}))
 range.rotation.x=-angle;scene.add(range)
 const lawn=ground(scene,compact)
 const forest=new T.Group(),bank=new T.Group(),flower=new T.Group(),creatures=new T.Group()
 flower.renderOrder=-3;bank.renderOrder=-2;forest.renderOrder=-1;range.renderOrder=2
 scene.add(forest,bank,flower,creatures)
 beech(forest,[[-4.74,-1.58,5.8],[4.3,-.79,5.15],
  [-3.77,-3.92,3.37],[4.49,-3.76,3.47]].map(([x,z,h],i)=>({x,z,h,y:.085,seed:92+17*i})),wind,compact)
 const pool=pond(scene,renderer,scene,camera,wind,sun,compact,lawn.depth,creatures)
 let animate=()=>{},floraKey,bankKey,animalKey,hour,growing=0,started=null
 const rigs=new Map()
 function syncAnimals(animals){
   const pending=new Set(rigs.keys())
   for(const a of animals){
     const id=JSON.stringify(a)
     pending.delete(id)
     if(rigs.has(id))continue
     const group=new T.Group()
     creatures.add(group)
     const move=wildlife(group,[a],wind,compact||a.kind==='bee'||a.kind==='fish')
     rigs.set(id,{group,move})
   }
   for(const id of pending){
     const {group}=rigs.get(id)
     reset(group);creatures.remove(group);rigs.delete(id)
   }
   animate=t=>{for(const rig of rigs.values())rig.move(t)}
 }
 function refresh(){renderer.shadowMap.needsUpdate=true;pool.invalidate()}
 // Bin only render copies. A saved stroke, seed or replay lifetime belongs
 // to the complete habitat regardless of viewport or camera motion.
 let border,flowers,framing=0
 function visible(p){
   // The side envelope includes the tour sway and full plant spread.
   const d=stand-p.z,r=(p.kind==='grass'?.86:p.kind==='fern'?1.22:.75)*p.h+.06
   return abs(p.x)<(d+.25+r)*framing+.29+.051*d+r
 }
 function edge(){
   reset(bank)
   greenery(bank,border.meadow.filter(visible),wind,true)
   shallows(bank,border.stones.filter(visible),wind)
   if(border.spring&&border.height(-1.1,-.62)<-.08) cascade(bank,wind)
 }
 // Only the changed species and detail levels need new GPU buffers.
 // Keep one group per batch type, not one per plant or brush mark.
 const beds=new Map()
 function petals(){
   const batches=new Map()
   function add(type,p){
     if(!batches.has(type))batches.set(type,[])
     batches.get(type).push(p)
   }
   // Keep close heads detailed even after a long stroke. Budget by angular size.
   const rank=p=>{
     const distance=max(.5,stand-p.z)
     const radius=['hebe','lupin','flax'].includes(p.kind)?.10:p.kind==='chatham'?.14:.16
     if(abs(p.x)>camera.aspect*distance*half(camera.aspect)+p.h*.43)return 0
     return radius*p.h/distance
   }
   const close=new Set(flowers.filter(p=>p.kind!=='grass'&&p.kind!=='fern'&&rank(p)>.016)
      .sort((a,b)=>rank(b)-rank(a)||a.seed-b.seed).slice(0,compact?18:48))
   for(const p of flowers){
     if(!visible(p))continue
     if(p.afloat)add('pads',{kind:'lily',x:p.x,z:p.z,h:clamp(.39*p.h,.118,.31),
       seed:p.seed,flower:false,rosette:true})
     if(p.kind==='fern'||p.kind==='grass')add('blades',p)
     else add((close.has(p)?'near-':'far-')+p.kind,p)
   }
   for(const [key,{group}] of beds)if(!batches.has(key)){
     reset(group);flower.remove(group);beds.delete(key)
   }
   for(const [key,list] of batches){
     const signature=JSON.stringify(list)
     const prior=beds.get(key)
     if(prior?.signature===signature)continue
     const group=prior?.group??new T.Group()
     group.renderOrder=flower.renderOrder
     if(prior)reset(group)
     else flower.add(group)
     if(key==='pads')shallows(group,list,wind)
     else if(key==='blades')greenery(group,list,wind,compact)
     else{
       const distant=key.startsWith('far-')
       botanics(group,list,wind,distant,distant)
     }
     beds.set(key,{group,signature})
   }
 }
 // A tree's bounding sphere can touch the corner of the frame even
 // when most of its canopy is above it. Put the visible faces first.
 // Only the still paint camera uses this prefix. The moving camera,
 // shadows and mirrored view always retain the entire canopy.
 let treeAspect
 function cropTrees(aspect){
   if(aspect===treeAspect)return
   treeAspect=aspect
   const f=half(aspect),s=sin(angle),c=cos(angle)
   for(const mesh of forest.children){
     const g=mesh.geometry,p=g.attributes.position
     if(!g.index)g.setIndex(new T.BufferAttribute(
       (p.count<65535?Uint16Array:Uint32Array).from({length:p.count},(_,i)=>i),1))
     const index=g.index.array
     const source=mesh.userData.source??=index.slice()
     const out=new Uint8Array(p.count)
     for(let i=0;i<p.count;i++){
       const x=p.getX(i)+mesh.position.x,y=p.getY(i)+mesh.position.y-eye
       const d=stand-p.getZ(i)-mesh.position.z
       const height=(d*c-y*s)*f,side=height*aspect+.08
       out[i]=(x < -side?1:x>side?2:0)|(y*c+d*s>height+.08?4:0)
     }
     let n=0,k=index.length
     for(let i=0;i<source.length;i+=3){
       const a=source[i],b=source[i+1],q=source[i+2]
       const j=out[a]&out[b]&out[q]?(k-=3):(n+=3)-3
       index[j]=a;index[j+1]=b;index[j+2]=q
     }
     g.index.needsUpdate=true
     mesh.onBeforeRender=(_r,_s,cam)=>g.setDrawRange(0,cam===camera&&started===null?n:Infinity)
     mesh.onAfterRender=()=>g.setDrawRange(0,Infinity)
   }
 }
 function resize(w,h,d){
   const a=w/h
   camera.aspect=a
   lawn.crop(a);cropTrees(a)
   const span=Math.ceil(a*half(a)*12)/12
   if(framing!==span){
     framing=span
     if(border)edge()
     if(flowers)petals()
   }
   renderer.setPixelRatio(Math.min(2,d));renderer.setSize(w,h,false)
   camera.fov=lens(a);camera.updateProjectionMatrix()
   const full=2*half(a)*72,height=Math.max(.68,a/2.29)*full
   range.scale.set(height*1942/809,height,1)
   range.position.set(0,0,-72).add(new T.Vector3(a<1?-.05*height:0,.068*full+.19*height,0))
   range.position.applyQuaternion(range.quaternion).add(new T.Vector3(0,eye,stand))
   refresh()
 }
 function fill(state,replay=null){
   if(hour!==state.hour){
     hour=state.hour
     const [key,fill,sky,soil,intensity,ambient,tint]=[
       [0xffeaca,5.4,0xeaf6ff,0xb3a580,4.28,2.16,0xffffff],
       [0xffbc76,2.8,0xffebe2,0x94644e,4.45,1.48,0xffc497],
       [0xb0d3ff,5,0xa2c7ff,0x5e6a8a,.68,.67,0x597ab2]
     ][hour]
     sun.position.set(-4.6,fill,-1.36);sun.color.set(key);sun.intensity=intensity
     range.material.color.set(tint);bounce.color.set(sky);bounce.groundColor.set(soil);bounce.intensity=ambient
     scene.background=new T.Color(sky);renderer.toneMappingExposure=hour===2?.89:1.06;refresh()
   }
   const model=habitat(state,replay)
   const k=JSON.stringify([state.seed,model.pools])
   if(k!==bankKey){
     bankKey=k;lawn(model.height);banks(model,compact,state.seed)
     pool.setWet(model.pools.some(p=>!p.dry))
     border=model;edge();refresh()
   }
   const fkey=JSON.stringify(model.planted)
   if(fkey!==floraKey){
     floraKey=fkey
     // Keep the last full shadow/reflection while a fresh stroke
     // emerges. Clearing, undo and instant stills refresh immediately.
     const sprouting=replay==null && flowers && model.planted.length>flowers.length &&
       model.planted.slice(flowers.length).every(p=>p.born>=wind.value)
     flowers=model.planted;petals()
     growing=0
     for(const p of flowers)if(p.born+.96>wind.value)growing=max(growing,p.born+.96)
     if(!sprouting)refresh()
   }
   const akey=JSON.stringify(model.fauna)
   if(akey!==animalKey){
     // The fauna receive shadows and are excluded from the cached
     // reflection. Adding a bird should only upload that bird's rig.
     animalKey=akey;syncAnimals(model.fauna)
   }
   return model
 }
 function draw(t,view){
   if(view&&started===null)started=t
   if(!view)started=null
   const q=started===null?0:sin((t-started)*.4)
   camera.position.set(.29*q,eye-.11*q*q,stand-.68*q*q)
   camera.rotation.set(-angle-.031*q*q,.049*q,0,'YXZ')
   wind.value=t;animate(t)
   if(growing&&t>=growing){growing=0;refresh()}
   renderer.render(scene,camera)
 }
 function anchor(x,y,aspect){
    const a=aspect/1000
    return {x:.5+(x-.5)*half(camera.aspect)*camera.aspect/(half(a)*a),y:.5+(y-.5)*half(camera.aspect)/half(a)}
 }
 return {draw,resize,fill,anchor}
}

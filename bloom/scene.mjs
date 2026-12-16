import * as T from '../lab/v3/r187/three.mjs'
import {greenery} from './grass.mjs?v=5'
import {botanics} from './botanics.mjs?v=5'
import {wildlife} from './animals.mjs?v=4'
import {pond,shallows} from './pond.mjs?v=6'
import {beech} from './beech.mjs?v=5'
import {rng,tools,tau} from './meadow.mjs'

const {sin,cos,hypot,min,max,abs}=Math
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const ease=t=>t*t*(3-2*t)
const angle=.128,eye=1.39,stand=4.58
const lens=a=>47+8*clamp((1.05-a)*1.5)
const half=a=>Math.tan(lens(a)*Math.PI/360)
// A common camera for saved strokes. Reproject on resize without changing metres.
function foot(u,v,aspect,level){
 const q=(2*v-1)*half(aspect),dy=sin(angle)+q*cos(angle)
 const ray=(eye-level)/max(.14,dy)
 const depth=clamp(ray*(cos(angle)-q*sin(angle)),1.82,8.22)
 const x=(u-.5)*2*aspect*half(aspect)*depth/(cos(angle)-q*sin(angle))
 return {x:clamp(x,-7.75,7.75),z:stand-depth}
}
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

// The edge is broken at several scales. Pool stamps form a union and an
// eraser fills over earlier water. A spatial index bounds per-vertex work.
function field(patches){
 const bins=new Map()
 for(const p of patches){
   for(let i=Math.floor(p.x-p.rx-.51);i<=p.x+p.rx+.51;i++)
    for(let j=Math.floor(p.z-p.rz-.51);j<=p.z+p.rz+.51;j++){
     const k=i*100+j
     if(!bins.has(k))bins.set(k,[])
     bins.get(k).push(p)
    }
 }
 return (x,z)=>{
   let d=1
   const nearby=bins.get(Math.floor(x)*100+Math.floor(z))
   if(nearby){
     const ripple=.064*sin(4.9*x+2.74*z)+.043*sin(7*z-2.31*x)+.019*sin(14.7*x+9.2*z)
     for(const p of nearby){
       const u=(x-p.x)/p.rx,v=(z-p.z)/p.rz
       const distance=(Math.sqrt(u*u+v*v)-1)*min(p.rx,p.rz)+ripple*min(1,p.rx)
       // Blend intersecting edges over a palm's width. Preserve stroke
       // order so a subsequent pool still cuts through an eraser mark.
       const a=p.dry?-d:d
       const join=max(0,.11-abs(a-distance))
       const merged=min(a,distance)-join*join/.44
       d=p.dry?-merged:merged
     }
   }
   const roll=.027*sin(3.9*x+.83*z)+.015*sin(8.1*z-4*x)+.005*sin(x*19+z*6.2)
   const dry=ease(clamp((d+.084)*2.48))
   // Keep the tide line shallow, including at the base of raised banks.
   const inland=.119+roll+.21*ease(clamp((abs(x)-1.5)*.45))+.034*cos(2*x-z)
   return dry*inland+(1-dry)*(-.329*ease(clamp(-d*1.87))-.019+.23*roll)
 }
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
function habitat(state,replay){
 const r=rng(state.seed),flora=[],fauna=[],pools=[],stones=[],meadow=[]
 const stamp=(x,z,rx,rz,dry=false)=>pools.push({x,z,rx,rz,dry})
 const animal=(kind,x,y,z,h,seed)=>fauna.push({kind,x,y,z,h,seed})
 const specimen=(kind,x,z,h,born=-5)=>flora.push({kind,x,z,h,born,seed:Math.floor(r()*100000)})
 if(!state.empty){
   stamp(-.13,.11,1.82,1.54)
   stamp(1.12,-.52,.97,.96)
   const drifts=[
     [-1.42,1.68,.51,'daisy',15],[-1,2.22,.61,'poppy',6],[1.05,1.74,.46,'chatham',12],
     [1.73,1.17,.76,'lupin',8],[2.6,-.6,.92,'flax',4],[-2.34,.29,.73,'hebe',8],
     [-2.72,-.5,.93,'lupin',7],[-1.6,-1.47,.6,'poppy',7],[-1.68,-1.84,.66,'daisy',9],
     [.92,-1.85,.46,'daisy',9],[1.88,-1.57,.53,'hebe',6],[2.62,.47,.67,'daisy',11],
     [-.54,2.42,.36,'daisy',6],[.79,2.34,.55,'poppy',5],[2.31,-1.83,.8,'lupin',6],
     [-2.7,1.4,.91,'flax',3],[-.52,-1.86,.4,'chatham',6],[.27,1.92,.28,'daisy',6]
   ]
   const choices=['daisy','chatham','hebe','poppy','lupin']
   for(const [a,b,h,kind,count] of drifts){
     const k=state.seed===421||r()<.41?kind:choices[Math.floor(5*r())]
     for(let j=0;j<count;j++){
       const t=j*2.4+r(),d=.62*Math.sqrt(j/count)
       specimen(k,a+cos(t)*d,b+sin(t)*d*.56,h*(.67+.53*r()),replay==null?-5:replay+1.1+.35*b+.23*(1+sin(j*7+a*3+b)))
     }
   }
   animal('fantail',-.52,1.13,1.06,.16,42)
   animal('tui',1.33,1.24,-.92,.30,21)
   for(let i=0;i<5;i++)animal('fish',-.92+i*.445,-.085-.034*r(),.53*sin(i*5),.206+.092*r(),i*7+1)
   for(let i=0;i<5;i++){
     const f=flora[[0,16,22,39,104][i]]
     animal('bee',f.x,.155+f.h,f.z,.022,i*5)
   }
 }
 const remove=(items,x,z,s)=>{for(let j=items.length-1;j>=0;j--){
   const p=items[j]
   if(hypot(p.x-x,p.z-z)<s)items.splice(j,1)
 }}
 const a=clamp((state.aspect||1778)/1000,.25,4)
 state.marks.forEach((m,i)=>{
   const k=tools[m.t],s=m.size/22,seed=state.seed+837*i
   const flying=['bee','fantail','tui'].includes(k)
   const edit=k==='erase'||k==='pond'||k==='fish'
   const {x,z}=foot(m.x,m.y,a,edit?.025:.13+.27*s)
   const radius=clamp(.008*m.size*(stand-z)*half(a)*min(1,a*1.55),.23,.96)
   if(edit){
     if(k==='erase'){
       // A click on a flower head, fish or flying insect must also erase it.
       for(const items of [flora,fauna])for(let j=items.length-1;j>=0;j--){
         const p=items[j],dz=stand-p.z
         const dy=eye-(p.y??(.12+.55*p.h)),w=2*half(a)*(dz*cos(angle)+dy*sin(angle))
         const u=.5+p.x/(w*a),v=.5+(dy*cos(angle)-dz*sin(angle))/w
         if(hypot((u-m.x)*a,v-m.y)<.006*m.size*min(1,a*1.55))items.splice(j,1)
       }
       remove(fauna,x,z,radius*1.22);remove(flora,x,z,radius*1.22)
     }
     else remove(flora,x,z,radius*.98)
     const size=k==='fish'?max(.64,radius*1.15):radius*1.23
     stamp(x,z,size,size*.97,k==='erase')
     if(k==='fish'&&fauna.filter(p=>p.kind===k).length<12)animal(k,x,-.085,z,.245,seed)
   }else if(flying){
     if(fauna.filter(p=>p.kind===k).length>={bee:18,fantail:4,tui:4}[k])return
     const q=k==='bee'?2.1:3.6
     const v=(2*m.y-1)*half(a)
     animal(k,(m.x-.5)*2*a*half(a)*q,max(k==='bee'?.42:.8,eye-q*(sin(angle)+v*cos(angle))),
       stand-q*(cos(angle)-v*sin(angle)),k==='bee'?.022:k==='tui'?.313:.17,seed)
   }else{
     const count=k==='mix'?3:1
     for(let j=0;j<count;j++){
       const plant=k==='mix'?['daisy','chatham','lupin','hebe','poppy'][(seed+j)%5]:k
       specimen(plant,x+(j===0?0:j===1?-.17:.17)*s,z+.053*j,s*(.52+.19*r()),replay==null?m.born??-5:replay+2.5+2.5*i/state.marks.length)
       flora.at(-1).painted=true
     }
   }
 })
 const height=field(pools)
 // Plant water strokes on floating leaves. Roots follow the waterline
 // without modifying the bed, displacing fish or rebuilding the banks.
 const planted=flora.filter(p=>{
   const y=height(p.x,p.z)
   p.y=y-.012
   if(!p.painted)return p.y>.005
   p.afloat=y<-.018
   p.y=max(-.006,p.y)
   return true
 })
 for(let j=fauna.length-1;j>=0;j--){
   const f=fauna[j]
   if(f.kind==='fish'&&height(f.x,f.z)>-.11)fauna.splice(j,1)
 }
 return {height,planted,fauna,stones,meadow,pools}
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
     stones.push({kind:'stone',x,y:y-h*.055,z,h,seed:302+stones.length})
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
 sun.shadow.mapSize.setScalar(compact?1024:2048)
 Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.2,far:23})
 sun.shadow.normalBias=.007;sun.shadow.bias=-.00019;sun.shadow.radius=1.45
 const photo=await new T.TextureLoader().loadAsync(new URL('./alpine.jpg',import.meta.url).href)
 photo.colorSpace=T.SRGBColorSpace;photo.minFilter=T.LinearFilter;photo.generateMipmaps=false
 const range=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:photo,toneMapped:false,fog:false}))
 range.rotation.x=-angle;scene.add(range)
 const lawn=ground(scene,compact)
 const forest=new T.Group(),bank=new T.Group(),flower=new T.Group(),creatures=new T.Group()
 scene.add(forest,bank,flower,creatures)
 beech(forest,[[-4.74,-1.58,5.8],[4.3,-.79,5.15],
  [-3.77,-3.92,3.37],[4.49,-3.76,3.47]].map(([x,z,h],i)=>({x,z,h,y:.085,seed:92+17*i})),wind,compact)
 const pool=pond(scene,renderer,scene,camera,wind,sun,compact,lawn.depth)
 let animate=()=>{},floraKey,bankKey,animalKey,hour,growing=0,started=null
 function refresh(){renderer.shadowMap.needsUpdate=true;pool.invalidate()}
 // Bin only render copies. A saved stroke, seed or replay lifetime belongs
 // to the complete habitat regardless of viewport or camera motion.
 let border,flowers,framing=0
 function visible(p){
   const d=stand-p.z,r=p.h+.08
   return abs(p.x)<(d+.32+r)*framing+.34+.06*d+r
 }
 function edge(){
   reset(bank)
   greenery(bank,border.meadow.filter(visible),wind,true)
   shallows(bank,border.stones.filter(visible),wind)
 }
 function petals(){
   reset(flower)
   const blades=[],near=[],far=[],pads=[]
   for(const p of flowers){
     if(!visible(p))continue
     if(p.afloat)pads.push({kind:'lily',x:p.x,z:p.z,h:clamp(.39*p.h,.118,.31),
       seed:p.seed,flower:false,rosette:true})
     if(p.kind==='fern'||p.kind==='grass')blades.push(p)
     else if(compact||flowers.length>190||(!p.painted&&p.z<.75))far.push(p)
     else near.push(p)
   }
   if(pads.length)shallows(flower,pads,wind)
   if(blades.length)greenery(flower,blades,wind,compact)
   if(near.length)botanics(flower,near,wind,false)
   if(far.length)botanics(flower,far,wind,true)
 }
 function resize(w,h,d){
   const a=w/h
   lawn.crop(a)
   const span=Math.ceil(a*half(a)*12)/12
   if(framing!==span){
     framing=span
     if(border)edge()
     if(flowers)petals()
   }
   renderer.setPixelRatio(Math.min(2,d));renderer.setSize(w,h,false)
   camera.aspect=a;camera.fov=lens(a);camera.updateProjectionMatrix()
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
     flowers=model.planted;petals()
     growing=wind.value+(replay!=null?6:.82)
     refresh()
   }
   const akey=JSON.stringify(model.fauna)
   if(akey!==animalKey){
     animalKey=akey;reset(creatures);animate=wildlife(creatures,model.fauna,wind,compact);refresh()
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

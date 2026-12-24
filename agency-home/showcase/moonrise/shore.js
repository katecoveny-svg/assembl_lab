// The place the house stands in: a point of land on an inlet, a lawn, a rocky edge, a hill of bush behind, and a garden of
// native plants. The plants are grown by the lab's own generators (shared/garden): every leaf is geometry, nothing is a picture.
import * as T from 'three/webgpu'
import {Fn,Loop,vec2,vec3,vec4,float,uniform,uniformArray,attribute,texture,positionWorld,positionGeometry,positionLocal,normalWorld,cameraPosition,normalize,max,min,dot,mix,smoothstep,exp,sin,cos,pow,abs,uv,length,inverseSqrt,clamp,instanceIndex,hash} from 'three/tsl'
import {plant} from '../../../shared/garden/plants.mjs'
import {treeFerns} from '../../../shared/garden/fern.mjs'
import {leafSheet,cards} from './foliage.js'
import {random} from '../../../shared/garden/random.mjs'
import {rock,fbm3} from './rocks.js'

const S=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},PAD=.60
// Where the water meets the land, as a distance in front of the house, for a place along it.
export const waterline=x=>10.4+16*S((-x-12)/8)-19*S((x-15)/17)+1.1*Math.sin(x*.21)+.5*Math.sin(x*.53+1)
// The steps from the deck come down to a rock shelf, so the ground steps down with them.
const tread=z=>z<6.56?9:1.05-.185*Math.min(5,Math.floor((z-6.56)/.468)+1)
// The house stands on a point: water in front, water behind, and the land running out to either side.
export const backline=x=>-23-2.2*Math.sin(x*.13+.7)-9*S((Math.abs(x)-16)/22)
export const reach=(x,z)=>Math.min(waterline(x)-z,z-backline(x),70-Math.abs(x)+2*Math.sin(z*.17))
export function ground(x,z){
 const d=reach(x,z)
 if(d<=0)return -1.5*S(-d/6)-.02
 let h=PAD*S(d/2.4)
 const off=S((Math.hypot(Math.max(0,Math.abs(x)-17),Math.max(0,Math.abs(z)-8.5)))/12)*S(d/5)
 h+=off*(.55*fbm3(x*.05,0,z*.05,11,3)+.16*fbm3(x*.21,0,z*.21,5,2)+.25)
 h+=2.4*S((-x-26)/22)*S(d/9)+1.6*S((x-24)/20)*S(d/7)*S((-z+2)/10)
 if(x>-13.2&&x<-5.6&&z>6.4)h=Math.min(h,tread(z)-.09-.3*S((z-9)/1.2))
 return h
}
const LAMP=[1,.62,.34],FIRE=[1,.40,.12],UP=[1,.74,.46]
// Where the sun went down, seen from the house: behind it and a little to the left.
const SUN=normalize(vec3(.13,.16,-.98))
export function shore(scene,sky,{low=false}={}){
 const root=new T.Group(),used=[],rand=random(4127),clock=sky.clock,below=uniform(0),lamps=uniform(1),toLocal=uniform(new T.Matrix4()),spin=uniform(new T.Matrix3())
 const hold=(o)=>{root.add(o);return o}
 const add=(g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);const box=new T.Group();box.add(o);hold(box);used.push(g);return o}
 // --- light: the house's windows, the fire, and small lamps set in the garden -------------------------------------------
 const windows=[],garden=[]
 for(const x of[-8,-4.6,-1,2.4,5.8,8.6])windows.push([x,2.5,3.2,...LAMP,3.4,7])
 windows.push([-10.4,2.4,.4,...LAMP,3,4.5],[10.4,2.4,.4,...LAMP,3,4.5],[6,6.2,5.3,...LAMP,3,4.2])
 const fire=[-9.4,1.95,5.05]
 const lampAt=(x,z,up=.18,reach=1.7,k=1.5,c=UP)=>garden.push([x,ground(x,z)+up,z,...c,reach,k])
 const pack=l=>[uniformArray(l.map(a=>new T.Vector4(a[0],a[1],a[2],a[6])),'vec4'),uniformArray(l.map(a=>new T.Vector3(a[3],a[4],a[5]).multiplyScalar(a[7])),'vec3')]
 let cast=null
 const local=Fn(([w])=>toLocal.mul(vec4(w,1)).xyz)
 // Light arriving at a point of the garden. `soft` lets light wrap round thin leaves.
 function build(){
  const [WP,WK]=pack(windows),[GP,GK]=pack(garden)
  const one=(P,K,i,p,n,soft)=>{const L=P.element(i),d=L.xyz.sub(p),r2=dot(d,d),dir=d.mul(inverseSqrt(r2.add(.0004))),fall=float(1).div(r2.div(L.w.mul(L.w)).add(1));return K.element(i).mul(fall.mul(fall)).mul(clamp(dot(n,dir).add(soft).div(soft.add(1)),0,1))}
  cast=Fn(([p,n,soft])=>{
   const sum=vec3(0).toVar()
   // The house hides its own windows from the hill behind it.
   const seen=smoothstep(-5.6,-3.2,p.z).add(smoothstep(11,13.5,abs(p.x))).min(1)
   Loop(windows.length,({i})=>{sum.addAssign(one(WP,WK,i,p,n,soft).mul(seen))})
   const flick=float(1).add(sin(clock.mul(11.3)).mul(.10)).add(sin(clock.mul(7.1).add(1.3)).mul(.12)).add(sin(clock.mul(23.7)).mul(.05))
   const f=vec3(...fire).sub(p),fr=dot(f,f);sum.addAssign(vec3(...FIRE).mul(9).mul(flick).div(fr.mul(.16).add(1).pow(2)).mul(clamp(dot(n,f.mul(inverseSqrt(fr.add(.001)))).add(soft).div(soft.add(1)),0,1)))
   // The strip under the deck edge washes the ground in front of it.
   const e=p.sub(vec3(clamp(p.x,-14.8,14.8),.70,6.48)),er=dot(e,e);sum.addAssign(vec3(...LAMP).mul(.55).div(er.mul(1.4).add(1).pow(2)).mul(smoothstep(6.3,6.7,p.z)))
   sum.mulAssign(lamps)
   Loop(garden.length,({i})=>{sum.addAssign(one(GP,GK,i,p,n,soft).mul(lamps.mul(.92).add(.08)))})
   // The sky after sunset, and the last of the light from where the sun went down.
   const up=n.y.mul(.5).add(.5);sum.addAssign(mix(vec3(.010,.016,.026),vec3(.030,.058,.110),up).mul(1.15))
   sum.addAssign(mix(vec3(.13,.13,.15),vec3(.40,.40,.46),up).mul(sky.dawn))
   sum.addAssign(vec3(.085,.070,.060).mul(mix(vec3(1),vec3(8.5,5.2,3.0),sky.dawn)).mul(clamp(dot(n,SUN).add(soft).div(soft.add(1)),0,1)))
   return sum
  })
 }
 const hidden=()=>positionWorld.y.greaterThan(.012).or(below.lessThan(.5))
 // --- plants -----------------------------------------------------------------------------------------------------------
 const sway=(amount,tall)=>{const w=positionWorld,k=smoothstep(.15,tall,positionGeometry.y).mul(amount),ph=w.x.mul(.31).add(w.z.mul(.27));return positionLocal.add(vec3(sin(clock.mul(.9).add(ph)).mul(k).add(sin(clock.mul(2.3).add(ph.mul(3.1))).mul(k.mul(.3))),0,cos(clock.mul(.74).add(ph.mul(1.3))).mul(k.mul(.8))))}
 function leafy({soft=.55,amount=.03,tall=3,map=null,flowers=false,gain=1,ao=true,calm=0,satin=0}={}){
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false
  const p=local(positionWorld),n=normalize(spin.mul(normalWorld)),facing=dot(normalize(cameraPosition.sub(positionWorld)),normalWorld)
  // Leaves are lit on both faces: turn the normal to whichever side is seen, then let some light through.
  const nn=n.mul(facing.greaterThan(0).select(float(1),float(-1)))
  // Capped, so a flower right beside a lamp does not burn out.
  const light=cast(p,nn,float(soft)).add(cast(p,nn.negate(),float(soft)).mul(.38)).min(vec3(1.5)).toVertexStage()
  let c=attribute('color','vec3')
  // A hillside of bush reads as one soft mass: pull each leaf's tone toward its neighbours'.
  if(calm){const lum=dot(c,vec3(.3,.6,.1)).add(.004);c=c.mul(pow(lum.div(.085),float(-calm)))}
  if(flowers)c=mix(c,c.mul(vec3(1.5,1.05,1.05)),attribute('wood','float').lessThan(-.5).select(float(1),float(0)))
  // Darker down in the clump where leaves crowd each other, a little uneven leaf to leaf, and a sheen where a leaf turns edge-on to the sky.
  const crowd=ao?mix(float(.34),float(1),smoothstep(0,tall*.45,positionGeometry.y)):float(1),uneven=texture(sky.noise,positionWorld.xz.mul(.83).add(positionWorld.y.mul(.61))).r.mul(.55).add(.72)
  const sheen=pow(abs(facing).oneMinus(),4).mul(mix(vec3(.004,.007,.012),vec3(.05,.05,.06),sky.dawn))
  // Long leaves have a satin face: a soft band of sky along each one where it bends toward the light.
  const see=normalize(cameraPosition.sub(positionWorld)),bent=normalize(spin.mul(normalWorld)),half=normalize(spin.mul(see).add(vec3(-.35,.85,.4))),band=satin?pow(abs(dot(bent,half)),18).mul(satin).mul(mix(vec3(.010,.016,.028),vec3(.20,.20,.23),sky.dawn)):vec3(0)
  // Air between here and there: far planting goes paler and bluer, as it does across a bay.
  const away=length(cameraPosition.sub(positionWorld)),air=float(1).sub(exp(away.mul(-.0016))).mul(sky.dawn.mul(.30).add(.10)),haze=mix(vec3(.012,.022,.040),vec3(.36,.36,.42),sky.dawn)
  m.colorNode=mix(c.mul(light).mul(gain).mul(crowd).mul(uneven).add(sheen.add(band).mul(crowd)),haze,air)
  m.positionNode=sway(amount,tall)
  if(map){m.opacityNode=texture(map,uv()).a;m.alphaTest=.37}
  m.maskNode=hidden();used.push(m);return m
 }
 // One mesh per kind and seed, drawn many times.
 const stock=new Map(),sites=[]
 const grow=(kind,seed,age)=>{const key=kind+seed;if(!stock.has(key)){const m=plant(kind,seed,age,12,false,true,true,false),tree=kind==='Pōhutukawa'?reclothe(m.geometry):null;stock.set(key,{g:tree?tree.wood:m.geometry,leaves:tree?.leaves,s:m.scale.x,at:[]});m.material.dispose()}return stock.get(key)}
 const put=(kind,x,z,size=1,seed=1,age=7,sink=0)=>{if(reach(x,z)<1.4)return;grow(kind,seed,age).at.push([x,ground(x,z)-sink,z,size,rand()*6.283]);sites.push([x,z,kind])}
 // The big pōhutukawa on the point, in flower as it is at Christmas, with others along the shore and up the hill.
 put('Pōhutukawa',-25,22,1.15,3,80,.25);put('Pōhutukawa',-33,12,1.3,8,80,.2);put('Pōhutukawa',-41,1,1.35,21,80,.2);put('Pōhutukawa',26,-10,1.05,8,80,.2);put('Pōhutukawa',38,-15,1.3,3,80,.2);put('Pōhutukawa',-22,-9,1.1,21,80,.2);put('Pōhutukawa',50,-6,1.25,21,80,.2)
 for(const[x,z,s,k]of[[-47,-13,1.2,8],[45,-19,1.25,21],[-58,-3,1.3,3],[57,-9,1.3,21]])put('Pōhutukawa',x,z,s,k,80,.3)
 for(const[x,z,s,k]of[[-18.6,3.4,1.25,2],[-19.9,1.0,1.0,5],[-17.5,-.1,1.4,9],[15.6,-6.2,1.2,5],[17.2,-7.8,1.45,2],[-23,-9,1.3,9],[21,5.5,1.1,2]])put('Tī kōuka',x,z,s,k,30)
 for(let i=0;i<7;i++){const x=(rand()<.5?-1:1)*(20+34*rand()),z=-16+16*rand();put('Tī kōuka',x,z,1.1+.6*rand(),[2,5,9][i%3],30)}
 // Flax along the water's edge and beside the steps.
 // Nothing tall between the steps and the door: the way across the deck stays clear.
 for(let x=4.5;x<15;x+=2.8+1.6*rand()){const z=waterline(x)-1.7-.5*rand();put('Harakeke',x,z,.85+.4*rand(),[4,7,12][Math.floor(rand()*3)],20,.05)}
 for(let x=-34;x<-14;x+=2.8+1.8*rand()){const z=waterline(x)-1.9-.8*rand();put('Harakeke',x,z,.9+.5*rand(),[4,7,12][Math.floor(rand()*3)],20,.05)}
 for(const[x,z]of[[-14.6,7.9],[-16.4,5.4],[16.3,5.8],[19.5,2.6],[-22.5,17.5],[-17.4,19.2],[22.8,-3]])put('Harakeke',x,z,1+.3*rand(),[4,7,12][Math.floor(rand()*3)],20,.05)
 // A border in front of the deck: sedge, koromiko and rock daisies, with gaps so it reads as planted, not sown.
 for(let x=-5.2;x<14.6;x+=.8){const z=7.25+.9*rand(),r=rand();if(x<4&&r>=.38&&r<.62)continue;if(r<.38)put('Carex testacea',x,z,.75+.4*rand(),[1,6][Math.floor(rand()*2)]);else if(r<.62)put('Hebe',x,z+.2,.9+.4*rand(),[3,10][Math.floor(rand()*2)]);else if(r<.9)put('Marlborough rock daisy',x,z-.15,1+.5*rand(),[2,11][Math.floor(rand()*2)])}
 for(let i=0;i<30;i++){const a=rand()*6.283,r=1.2+3.6*rand(),[cx,cz]=[[-19,2],[17.4,1],[-25,22],[26,-10]][i%4],x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;if(waterline(x)-z<1.2||(Math.abs(x)<15.4&&Math.abs(z)<7))continue;put(['Carex testacea','Hebe','Marlborough rock daisy','Carex testacea'][i%4],x,z,.8+.5*rand(),[1,6,3,10,2,11][i%6])}
 // Garden lamps: under the feature trees and low along the border.
 lampAt(-23.8,21.2,.2,3.6,5.5);lampAt(-26.4,23,.2,3.2,4.2);lampAt(-18.8,2.0,.2,2.6,3.6);lampAt(-17.9,.6,.2,2.2,2.4);lampAt(16.6,-7.0,.2,2.4,2.6);lampAt(25.2,-9.2,.2,3.4,3.4);lampAt(-32.2,11.2,.2,3.0,2.6)
 lampAt(17.3,2.2,.2,2.6,3.6);lampAt(16.2,-1.2,.2,2.4,2.8);lampAt(-17,-3.4,.2,2.4,2.4)
 for(const x of[-3.6,.6,4.8,9.0,13.2])lampAt(x,8.05,.42,1.25,.9,LAMP)
 
 build()
 // Tree crowns: painted sprays on cards, lit as one soft mass, with the low sun coming through the leaves at the edges.
 const sheet=leafSheet(random(90210));used.push(sheet.colour,sheet.alpha)
 function crownMat(gain=1,amount=.02){
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false
  const p=local(positionWorld),n=normalize(spin.mul(normalWorld)),light=cast(p,n,float(.22)).add(cast(p,n.negate(),float(.22)).mul(.18)).min(vec3(1.7)).mul(hash(instanceIndex).mul(.75).add(.45)).mul(smoothstep(.30,.72,texture(sky.noise,p.xz.mul(.021).add(p.y.mul(.013))).r.mul(.6).add(texture(sky.noise,p.xz.mul(.067)).g.mul(.4))).mul(.95).add(.28)).toVertexStage()
  const see=normalize(spin.mul(normalize(cameraPosition.sub(positionWorld)))),through=pow(max(dot(see.negate(),SUN),0),5).mul(sky.dawn).toVertexStage(),deep=attribute('shade','float')
  const c=texture(sheet.colour,uv()).rgb.mul(attribute('color','vec3'))
  m.colorNode=c.mul(light).mul(deep).mul(gain).add(c.mul(vec3(1.5,.95,.36)).mul(through).mul(deep).mul(.30))
  m.opacityNode=texture(sheet.alpha,uv()).r;m.alphaTest=.42;m.alphaToCoverage=true
  m.positionNode=sway(amount,3);m.maskNode=hidden();used.push(m);return m
 }
 const crown=crownMat(1)
 // A pōhutukawa keeps the trunk and limbs it was grown with; its leaves and flowers become sprays set where the leaves were.
 function reclothe(g){
  const w=g.attributes.wood.array,p=g.attributes.position.array,ix=g.index.array,keep=[],at=[],c=[0,0,0]
  for(let t=0;t<ix.length;t+=3){const a=ix[t],b=ix[t+1],d=ix[t+2];if(w[a]>.5&&w[b]>.5&&w[d]>.5)keep.push(a,b,d);else if(w[a]===0&&w[b]===0&&w[d]===0&&(t/3)%3===0){const q=[(p[a*3]+p[b*3]+p[d*3])/3,(p[a*3+1]+p[b*3+1]+p[d*3+1])/3,(p[a*3+2]+p[b*3+2]+p[d*3+2])/3];at.push(q);c[0]+=q[0];c[1]+=q[1];c[2]+=q[2]}}
  c[0]/=at.length;c[1]=c[1]/at.length-.5;c[2]/=at.length;let far=0;for(const q of at)far=Math.max(far,Math.hypot(q[0]-c[0],q[1]-c[1],q[2]-c[2]))
  const list=at.map(q=>{const d=[q[0]-c[0],q[1]-c[1],q[2]-c[2]],r=Math.hypot(...d)/far,k=1.5+.8*rand();return [q[0],q[1],q[2],d[0],d[1]+.35*far,d[2],.15+.07*rand(),r>.6&&rand()<.13?1:0,.30+.70*S((r-.3)/.55),k*.84,k*.92,k*.84]})
  const wood=new T.BufferGeometry();for(const name of['position','normal','color','wood'])wood.setAttribute(name,g.attributes[name]);wood.setIndex(keep)
  return {wood,leaves:cards(list,rand)}
 }
 const lush=leafy({ao:false}),stiff=leafy({amount:.012,tall:2,flowers:true,satin:1}),low_=leafy({amount:.02,tall:.6,flowers:true,gain:1.1})
 for(const[key,{g,s,at,leaves}]of stock){
  const kind=key.replace(/\d+$/,''),m=kind==='Pōhutukawa'?lush:['Tī kōuka','Harakeke'].includes(kind)?stiff:low_,o=new T.InstancedMesh(g,m,at.length),d=new T.Object3D()
  at.forEach(([x,y,z,k,r],i)=>{d.position.set(x,y,z);d.rotation.set(0,r,0);d.scale.setScalar(s*k);d.updateMatrix();o.setMatrixAt(i,d.matrix)});o.frustumCulled=false;hold(o);used.push(g)
  if(leaves){const top=new T.InstancedMesh(leaves,crown,at.length);top.instanceMatrix.copy(o.instanceMatrix);top.frustumCulled=false;hold(top);used.push(leaves)}
 }
 // Mamaku: tree ferns by the end of the house and scattered up the hill. [x, ground, z, trunk height, frond reach]
 const ferns=[[16.6,3.1,4.3,2.35],[18.7,.5,3.3,2.0],[15.9,-2.3,5.0,2.45],[-16.9,-4.1,4.2,2.2],[20.6,-4.6,2.6,1.9],[-21.5,-6.5,3.4,2.1]]
 for(let i=0;i<4;i++){const x=(rand()<.5?-1:1)*(22+20*rand()),z=-14+10*rand();if(reach(x,z)>2.5)ferns.push([x,z,2.8+3.2*rand(),1.9+.7*rand()])}
 for(const[x,z]of[[17.8,3.9],[-18.2,-1.9]])ferns.push([x,z,.6,1.1])
 const before=root.children.length
 treeFerns(add,ferns.map(([x,z,h,r])=>[x,ground(x,z)-.1,z,h,r]),31)
 const frond=new Map()
 for(const box of root.children.slice(before))for(const o of box.children){
  const old=o.material,leafMap=old.map||null,key=(leafMap?1:0)+(old.vertexColors?2:0)
  if(!frond.has(key))frond.set(key,leafMap?leafy({soft:.7,amount:.045,tall:.9,map:leafMap,gain:1.25}):leafy({soft:.3,amount:0,gain:old.vertexColors?1:.5}))
  if(!old.vertexColors){const n=o.geometry.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)c.set([old.color.r,old.color.g,old.color.b],i*3);o.geometry.setAttribute('color',new T.BufferAttribute(c,3))}
  o.material=frond.get(key);o.frustumCulled=false;used.push(o.geometry)
 }
 // The hill: bush, close-set, darker and finer with distance. [x, ground, z, width, height]
 const near=[],far=[],edge=(x,z)=>waterline(x)-z
 // Only low coastal scrub at the far ends of the point: nothing stands between the house and the open water behind it.
 for(let i=0;i<(low?24:36);i++){const s=rand()<.5?-1:1,x=s*(36+30*rand()),z=-16+24*rand();if(reach(x,z)<3)continue;near.push([x,ground(x,z)-.5,z,1.8+1.6*rand(),1.3+1.1*rand()])}
 // Each crown is a rough dome of small-leaved cards over a darker heart. Three shapes and tones, so the hill reads as many kinds of tree.
 const dome=(seed,tall,tint)=>{
  const r=random(seed),list=[]
  for(let i=0;i<(low?300:430);i++){
   const u=r()*1.3-.3,a=r()*6.283,h=Math.sqrt(Math.max(0,1-u*u)),dir=[h*Math.cos(a),u,h*Math.sin(a)],inner=r()<.2,lump=.86+.34*fbm3(dir[0]*1.6+seed,dir[1]*1.6,dir[2]*1.6,seed,2),rad=(inner?.34+.3*r():.84+.16*r())*lump,k=(1.25+.75*r())*(inner?.5:1)
   list.push([dir[0]*rad,.5+dir[1]*rad*tall,dir[2]*rad,dir[0],dir[1]*.8+.3,dir[2],.19+.10*r(),2+(r()<.5?1:0),inner?.22:.26+.74*S((u+.05)/.8),k*tint[0],k*tint[1],k*tint[2]])
  }
  return cards(list,r)
 }
 const crowns=[dome(31,.9,[.92,1,.84]),dome(47,1.15,[1.12,1.04,.72]),dome(59,.75,[.80,.94,.86])],groups=[[],[],[]]
 near.concat(far).forEach((c,i)=>groups[i%3].push(c))
 groups.forEach((list,i)=>{if(!list.length)return;const o=new T.InstancedMesh(crowns[i],crown,list.length),d=new T.Object3D();list.forEach(([x,y,z,w,h],j)=>{d.position.set(x,y,z);d.rotation.set(0,rand()*6.283,0);d.scale.set(w,h,w);d.updateMatrix();o.setMatrixAt(j,d.matrix)});o.frustumCulled=false;hold(o);used.push(crowns[i])})
 // --- the ground ---------------------------------------------------------------------------------------------------------
 const NX=low?200:256,NZ=low?136:172,X0=-78,X1=78,Z0=-72,Z1=30,pos=new Float32Array((NX+1)*(NZ+1)*3),nor=new Float32Array(pos.length),kind=new Float32Array((NX+1)*(NZ+1)*4),idx=[]
 const shade=new Float32Array((NX+1)*(NZ+1)).fill(1),gx=x=>(x-X0)/(X1-X0)*NX,gz=z=>(z-Z0)/(Z1-Z0)*NZ
 // Soft shade on the ground under every plant, deepest at the stem.
 const blot=(x,z,r,k)=>{for(let j=Math.max(0,Math.floor(gz(z-r)));j<=Math.min(NZ,Math.ceil(gz(z+r)));j++)for(let i=Math.max(0,Math.floor(gx(x-r)));i<=Math.min(NX,Math.ceil(gx(x+r)));i++){const d=Math.hypot(X0+i*(X1-X0)/NX-x,Z0+j*(Z1-Z0)/NZ-z)/r;if(d<1)shade[j*(NX+1)+i]*=1-k*(1-d*d)}}
 for(const[x,z,k]of sites)blot(x,z,k==='Pōhutukawa'?5.5:k==='Tī kōuka'?1.6:k==='Harakeke'?1.3:.7,k==='Pōhutukawa'?.55:.5)
 for(const[x,z,h,r]of ferns)blot(x,z,r*1.1,.5)
 for(const[x,,z,w]of near)blot(x,z,w*.7,.6);for(const[x,,z,w]of far)blot(x,z,w*.7,.6)
 for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){
  const x=X0+i*(X1-X0)/NX,z=Z0+j*(Z1-Z0)/NZ,h=ground(x,z),k=(j*(NX+1)+i),e=.25
  const n=new T.Vector3(ground(x-e,z)-ground(x+e,z),2*e,ground(x,z-e)-ground(x,z+e)).normalize(),d=reach(x,z)
  pos.set([x,h,z],k*3);nor.set([n.x,n.y,n.z],k*3)
  const wild=fbm3(x*.16,1,z*.16,3,3),rocky=S((1.9+wild*1.4-d)/1.3)*S((d+3)/1.5)+S((.86-n.y)/.1),sand=S((.9-d)/.9)*(1-S((rocky-.3)/.4)),bushy=.7*S((Math.abs(x)-33)/8)
  // The deck and the house keep the dew and the rain off the ground beneath them.
  const under=Math.abs(x)<15.1&&Math.abs(z)<6.7?.25:1,by=1-.45*Math.exp(-Math.max(0,Math.max(Math.abs(x)-15,Math.abs(z)-6.6))/.5)*(Math.abs(x)<16.5&&Math.abs(z)<8?1:0)
  kind.set([Math.min(1,rocky),sand,Math.min(1,bushy),Math.max(.34,shade[k])*under*by],k*4)
 }
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i,b=a+1,c=a+NX+1,d=c+1;if(Math.max(pos[a*3+1],pos[b*3+1],pos[c*3+1],pos[d*3+1])<-1.2)continue;idx.push(a,c,b,b,c,d)}
 const tg=new T.BufferGeometry();tg.setAttribute('position',new T.BufferAttribute(pos,3));tg.setAttribute('normal',new T.BufferAttribute(nor,3));tg.setAttribute('kind',new T.BufferAttribute(kind,4));tg.setIndex(idx)
 const tm=new T.MeshBasicNodeMaterial();tm.fog=false
 {
  const p=local(positionWorld),k=attribute('kind','vec4'),N=at=>texture(sky.noise,at)
  const fine=N(p.xz.mul(.9)).r,mid=N(p.xz.mul(.13)).g,grit=N(p.xz.mul(4.3)).b,blade=N(vec2(p.x.mul(6.1).add(p.z.mul(2.3)),p.z.mul(1.2))).g
  // Mown grass with the mower's stripes just visible, drier where it meets the stone.
  const stripe=sin(p.x.mul(.5).add(p.z.mul(4.1))).mul(.045).add(1)
  const grass=mix(vec3(.030,.058,.016),vec3(.070,.098,.030),mid).mul(blade.mul(.9).add(.55)).mul(fine.mul(.5).add(.75)).mul(stripe)
  const litter=mix(vec3(.040,.036,.022),vec3(.085,.072,.044),fine).mul(grit.mul(.8).add(.6))
  const stone=mix(vec3(.085,.082,.078),vec3(.21,.20,.185),N(p.xz.mul(.37).add(p.y)).r).mul(grit.mul(.7).add(.65)).mul(mix(float(.7),float(1),smoothstep(.0,.35,p.y)))
  const sand=mix(vec3(.20,.165,.115),vec3(.30,.26,.19),fine).mul(grit.mul(.4).add(.8)).mul(mix(float(.7),float(1),smoothstep(.02,.3,p.y)))
  let c=mix(grass,litter,k.z);c=mix(c,sand,k.y);c=mix(c,stone,k.x)
  const bump=vec3(N(p.xz.mul(2.1)).r.sub(.5),0,N(p.xz.mul(2.1).add(.5)).g.sub(.5)).mul(mix(float(.5),float(1.5),k.x))
  const n=normalize(spin.mul(normalWorld).add(bump))
  tm.colorNode=c.mul(cast(p,n,float(.12))).mul(k.w)
  tm.maskNode=hidden()
 }
 const land=hold(new T.Mesh(tg,tm));land.frustumCulled=false;used.push(tg,tm)
 // --- rocks along the edge of the water --------------------------------------------------------------------------------------
 const rm=new T.MeshBasicNodeMaterial();rm.fog=false
 {
  const p=local(positionWorld),t=attribute('tone','vec3'),N=at=>texture(sky.noise,at),tint=hash(instanceIndex).mul(.4).add(.8)
  const base=mix(vec3(.060,.058,.056),vec3(.20,.19,.175),N(vec2(p.x.add(p.z),p.y.mul(2.2)).mul(.31)).r).mul(sin(t.x.mul(6.283)).mul(.10).add(.95)).mul(N(p.xz.mul(3.7).add(p.y)).b.mul(.6).add(.7))
  // Dark and wet near the water, a little lichen where the stone faces the sky.
  const wet=smoothstep(.04,.42,p.y).oneMinus(),c=mix(mix(base,vec3(.115,.125,.085),smoothstep(.55,.95,t.y).mul(N(p.xz.mul(1.3)).g).mul(.55)),base.mul(.55),wet)
  // Broken, pitted faces: the smooth shape is roughened where the light meets it, and wet stone picks up the sky.
  const q=p.mul(1.9),rough=vec3(N(q.yz).r.sub(.5),N(q.xz.add(.3)).g.sub(.5),N(q.xy.add(.7)).b.sub(.5)).mul(1.5).add(vec3(N(q.yz.mul(4.3)).g.sub(.5),N(q.xz.mul(4.3)).b.sub(.5),N(q.xy.mul(4.3)).r.sub(.5)).mul(.8))
  const n=normalize(spin.mul(normalWorld).add(rough)),see=normalize(cameraPosition.sub(positionWorld)),gloss=pow(float(1).sub(max(dot(normalize(normalWorld.add(rough.mul(.5))),see),0)),4).mul(mix(float(.25),float(1),wet))
  rm.colorNode=c.mul(1.35).mul(tint).mul(cast(p,n,float(.05))).mul(t.z).add(mix(vec3(.010,.018,.032),vec3(.16,.15,.17),sky.dawn).mul(gloss))
  rm.maskNode=hidden()
 }
 used.push(rm)
 const kinds=[['boulder',2],['slab',2],['talus',2],['boulder',2],['slab',2],['cobble',1]].map(([k,d],i)=>rock(k,random(77+i*13),low?Math.max(2,d-1):d)),lots=kinds.map(()=>[])
 for(let x=-64;x<52;x+=.8+1.3*rand()){
  const z0=waterline(x);if(x>-13.4&&x<-5.4)continue
  for(let j=0;j<3;j++){const z=z0-1.5+2.6*rand()+j*.2,i=Math.floor(rand()*5),s=(.22+.5*rand()*rand())*(j?1:1.2);lots[i].push([x+rand()-.5,ground(x,z)+.02-s*.28,z,s,rand()*6.28,rand()*.5-.25])}
  if(rand()<.6)for(let j=0;j<5;j++){const z=z0-.9+1.6*rand();lots[5].push([x+1.4*rand()-.7,ground(x,z)+.02,z,.6+1.4*rand(),rand()*6.28,rand()-.5])}
 }
 // The far shore of the point has its rocks too, seen through the house and from the deck.
 for(let x=-62;x<62;x+=1.3+1.6*rand()){const z0=backline(x);for(let j=0;j<2;j++){const z=z0+1.4-2.4*rand(),i=Math.floor(rand()*5),s=.25+.5*rand()*rand();lots[i].push([x+rand()-.5,ground(x,z)+.02-s*.28,z,s,rand()*6.28,rand()*.5-.25])}}
 for(const[x,z,s]of[[-10.2,9.9,.7],[-8.3,10.5,.55],[-12.2,10.3,.5],[-6.4,10.1,.6],[-9.2,11.4,.45]])lots[1].push([x,.02,z,s,rand()*6.28,0])
 kinds.forEach((g,i)=>{const o=new T.InstancedMesh(g,rm,lots[i].length),d=new T.Object3D();lots[i].forEach(([x,y,z,s,r,t],j)=>{d.position.set(x,y,z);d.rotation.set(t,r,t*.6);d.scale.set(s,s*(.75+.4*((j*7)%5)/5),s);d.updateMatrix();o.setMatrixAt(j,d.matrix)});o.frustumCulled=false;hold(o);used.push(g)})
 root.visible=false;scene.add(root)
 return {root,below,lamps,ground,
  place(site,turned){root.position.copy(site);root.rotation.y=turned;root.updateMatrixWorld(true);toLocal.value.copy(root.matrixWorld).invert();spin.value.setFromMatrix4(toLocal.value)},
  count(){let n=0;root.traverse(o=>{if(o.isMesh){const g=o.geometry,k=(g.index?g.index.count:g.attributes.position.count)/3;n+=k*(o.isInstancedMesh?o.count:1)}});return Math.round(n)},
  dispose(){scene.remove(root);for(const x of used)x.dispose?.()}}
}

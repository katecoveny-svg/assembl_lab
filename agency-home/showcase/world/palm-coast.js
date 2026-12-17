// A second site on the same walking system. The pool, deck and planting
// use the Lab's procedural builders at the actual dimensions below.
import {daylight} from '/showrooms/grounds/daylight.mjs?v=field2'
import {environment,mergeGeometries} from './palm-kit.js?v=field2'
import {passage,clearScene} from './palm-walk.js?v=field2'
import {daybed} from './palm-daybed.js?v=field2'
import {site} from '/showrooms/grounds/site.mjs?v=field2'
import {planting} from '/showrooms/grounds/planting.mjs?v=field2'
import {deck} from '/showrooms/grounds/deck.mjs?v=field2'
import {pool} from '/showrooms/grounds/pool.mjs?v=field2'
import {pavilion} from '/showrooms/grounds/pavilion.mjs?v=field2'
import {furniture} from '/showrooms/grounds/furniture.mjs?v=field2'

const plan={
 pool:{length:7.2,width:3.45,depth:1.48},pavilion:{width:10,depth:6,seats:4,finish:'cedar'},
 garden:{count:94,style:'lush'},paving:'stone'
}
const layout={
 pool:{x:-1.4,z:2.775,x0:-5,x1:2.2,z0:1.05,z1:4.5},
 pavilion:{x:0,z:-4,x0:-5,x1:5,z0:-7,z1:-1},
 deck:{x0:-6.6,x1:6.6,z0:-8.46,z1:7.32}
}
function sliding({group,T,shadow}){
 const metal=new T.MeshStandardMaterial({color:0x272728,metalness:.55,roughness:.32})
 const panes=new T.MeshPhysicalMaterial({color:0xd3eaeb,transparent:true,opacity:.061,depthWrite:false,
  roughness:.041,metalness:0,side:T.DoubleSide,forceSinglePass:true,ior:1.51})
 // The stack remains clear head-on. Its reflection intensifies at grazing
 // angles, without another scene render for each of the six sliding leaves.
 panes.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float incidence=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
   float reflected=.047+.84*pow(1.-incidence,5.);
   vec3 bounce=reflectedLight.indirectSpecular+reflectedLight.directSpecular;
   diffuseColor.a=min(1.,reflected+.015);
   outgoingLight=.17*outgoingLight+bounce/diffuseColor.a;
   #include <opaque_fragment>
  `)
 }
 const width=9.56/6,h=3.01
 const glass=new T.PlaneGeometry(width-.038,h-.079)
 const frame=[]
 const bar=(w,height,d,x,y,z=0)=>frame.push(new T.BoxGeometry(w,height,d).translate(x,y,z))
 for(const side of [-1,1]){
  bar(.031,h,.039,side*width*.5,h/2)
  bar(width,.048,.042,0,h*.5+side*(h-.048)*.5)
 }
 const frameGeo=mergeGeometries(frame)
 frame.forEach(g=>g.dispose())
 const parts=[],track=[]
 for(const s of [-1,1]){
  for(let i=0;i<3;i++){
   const door=new T.Group()
   const pane=new T.Mesh(glass,panes)
   pane.position.y=h*.5
   const rim=new T.Mesh(frameGeo,metal)
   rim.castShadow=true;rim.receiveShadow=true
   door.add(pane,rim)
   if(i===0){
    const pull=new T.Mesh(new T.BoxGeometry(.028,.49,.082),metal)
    pull.position.set(-s*(width/2-.067),1.04,.054);door.add(pull)
   }
   door.position.z=-1.005-i*.054
   group.add(door);parts.push({s,i,door})
  }
  const edge=new T.Mesh(new T.BoxGeometry(.07,.017,5.64),metal)
  edge.position.set(s*4.815,.005,-4)
  group.add(edge)
  const fixed=new T.Mesh(new T.PlaneGeometry(5.64,2.71),panes)
  fixed.rotation.y=Math.PI/2
  fixed.position.set(s*4.815,1.362,-4)
  group.add(fixed)
  for(const z of [-3.06,-4.94]){
   const height=2.94+.052*(z+4)
   const rail=new T.Mesh(new T.BoxGeometry(.036,height,.036),metal)
   rail.position.set(s*4.815,height/2,z);group.add(rail)
  }
 }
 for(let i=0;i<3;i++)track.push(new T.BoxGeometry(9.67,.017,.021).translate(0,.003,-1.005-i*.054))
 group.add(new T.Mesh(mergeGeometries(track),metal));track.forEach(g=>g.dispose())
 let last
 return {doors:parts.map(p=>p.door),update(closed){
  if(last===closed)return
  last=closed
  for(const {door,s,i} of parts){
   const x=(.5+i)*width
   door.position.x=s*(x+(2-i)*(width-.047)*(1-closed))
  }
  shadow()
 }}
}
export async function createModel(canvas,reduced){
 const low=innerWidth<760||matchMedia('(pointer:coarse)').matches
 const ctx=environment({canvas,low,reduced,coast:true})
 const {T,camera,scene,renderer,tex}=ctx
 const shade=daylight(ctx),solids=[],ground=[]
 const walk=passage(ctx,'coast'),pieces=[shade],trim=new Set()
 const tones=['cedar.webp','charred.webp','/architecture/house/materials/oak_veneer_01-diff.webp'].map(v=>tex(v))
 const fabric=[0xdbc7af,0x2a5b4b,0xbc5838]
 let water,glass,sofa,dead=false,prior=-1,wood=-1
 function dispose(){
  if(dead)return
  dead=true
  clearScene(ctx,pieces.concat(sofa))
  renderer.forceContextLoss()
 }
 try{
  for(const builder of [site,deck,pavilion,furniture,pool,planting,sliding,daybed]){
   const group=new T.Group()
   scene.add(group)
   if([pavilion,furniture,daybed].includes(builder))solids.push(group)
   if(builder===deck)ground.push(group)
   const item=builder({...ctx,group,layout,plan})
   if(builder===pavilion)group.traverse(o=>{if(o.material?.map===tones[0])trim.add(o.material)})
   if(builder===daybed)sofa=item
   else if(builder===sliding)glass=item
   else pieces.push(item)
   if(builder===pool)water=item
   if(builder===pavilion)await new Promise(resolve=>setTimeout(resolve,0))
  }
  shade.bake(solids,ground,layout.pavilion)
  await ctx.ready()
 }catch(err){dispose();throw err}
 function setFinishes({timber,fabric:f}){
  if(timber!==wood){
   wood=timber
   for(const material of trim){
    material.map=material.bumpMap=tones[wood]
    material.color.set([0xffdbb6,0xd7d0c8,0xffeed9][wood]).multiplyScalar([1,1.94,2.12][wood])
   }
  }
  ctx.swatch.set(fabric[f]);water.invalidate();ctx.shadow()
 }
 function render(t,e,dt,slide){
  if(prior!==e){ctx.light(e);prior=e}
  walk.update(dt)
  glass.update(slide)
  for(const part of pieces)part?.update?.(t,1,e,1)
  sofa?.update?.(t,e)
  renderer.render(scene,camera)
 }
 return {setFinishes,render,dispose,walk,backend:'WebGL 2',
  resize(w,h){
   const dpr=Math.min(devicePixelRatio||1,low?1.8:1.6,Math.sqrt((low?970000:2080000)/(w*h)))
   ctx.resize(w,h,dpr);walk.size(w,h);water.invalidate()
  },
  tap(x,y){
   const hit=walk.hit(x,y,[...glass.doors,water.surface])
   if(hit?.object===water.surface){water.ripple(hit.point);return 'water'}
   if(hit)return 'door'
   return 'walk'
  }
 }
}

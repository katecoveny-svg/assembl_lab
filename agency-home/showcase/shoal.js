// The same articulated meshes, scale atlas and optical models as Ocean Studio.
// Keep this module off the cave's startup path.
import * as T from 'three'
import {jelly} from './reef/moon.mjs?v=1'
import {fishVertex,fishFragment} from './reef/skin.mjs?v=1'
import {anatomy} from './reef/specimen.mjs?v=1'

export function shoal(low,redraw){
 const world=new T.Scene(),cam=new T.PerspectiveCamera(49,1,.018,30)
 const size=new T.Vector2(),target=new T.WebGLRenderTarget(1,1)
 target.depthTexture=new T.DepthTexture(1,1)
 const shared={elapsed:{value:0},current:{value:1},daylight:{value:1.18},
  sun:{value:new T.Vector3(.38,.83,-.55).normalize()},depthShift:{value:0},
  painted:{value:0},scales:{value:null}}
 let released=false
 const atlas=new T.TextureLoader().load('/showcase/reef/scales.webp',map=>{
  if(released){map.dispose();return}
  map.flipY=false;map.needsUpdate=true
  shared.scales.value=map;shared.painted.value=1;redraw()
 })
 const bell=jelly(T,shared,low)
 const orb={pos:[0,0,0],vel:[.02,0,.05],phase:0,size:.32}
 const shapes=new Map(),swimmers=[]
 function swim(species,x,y,z,length,speed,radius,phase,hero=false){
  const key=species*2+Number(hero)
  if(!shapes.has(key))shapes.set(key,anatomy(T,species,hero,low))
  const stroke=new T.Vector4()
  const opts={uniforms:{...shared,kind:{value:species},stroke:{value:stroke}},
   vertexShader:fishVertex,fragmentShader:fishFragment,side:T.DoubleSide}
  const fish=new T.Mesh(shapes.get(key),[new T.ShaderMaterial(opts),
   new T.ShaderMaterial({...opts,transparent:true,forceSinglePass:true})])
  fish.scale.setScalar(length)
  swimmers.push({fish,stroke,x,y,z,speed,radius,phase,species})
  world.add(fish)
 }
 // Offset circuits through the current, with room for fins and the bell.
 swim(0,-.057,-.109,.09,.475,.44,.30,.31,true)
 swim(1,-.14,.22,-.31,.29,-.57,.385,2.6,true)
 swim(2,.12,-.37,-.63,.53,.49,.87,4,true)
 for(let i=0;i<(low?7:13);i++){
  const d=i%4===0?2:1
  swim(d,(i%3-1)*.39,.04+.45*Math.sin(16.71*i+.55),-1.06-.35*(i%5),
   d===1?.275:.54,d===1?-.49:.34,1.42,i*.81)
 }
 // Resolve the colour and depth of everything behind the transparent bell.
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{source:{value:target.texture}},depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'varying vec2 st;uniform sampler2D source;void main(){gl_FragColor=texture2D(source,st);}'
 }))
 quad.frustumCulled=false
 const copy=new T.Scene(),screen=new T.Camera();copy.add(quad)
 const focus=new T.Vector3()
 let selection=0,zoom=0
 function render(bay,time,u,subject,still){
  const {renderer}=bay
  renderer.getDrawingBufferSize(size)
  const scale=Math.min(1,Math.sqrt((low?870000:1860000)/(size.x*size.y)))
  size.multiplyScalar(scale).floor()
  if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y)
  const aspect=size.x/size.y,t=time+u*1.2
  shared.elapsed.value=t
  for(const a of swimmers){
   const {fish,stroke,x,y,z,speed,radius,phase,species}=a
   const p=t*speed+phase
   const dx=-radius*Math.cos(p)*speed,dz=.45*radius*Math.sin(p)*speed
   fish.position.set(x-radius*Math.sin(p),y+.038*Math.sin(1.72*p+phase),z-.45*radius*Math.cos(p))
   fish.rotation.set(.063*Math.sin(p*1.6),Math.atan2(dz,-dx),-.08*Math.cos(p*1.72+phase),'YZX')
   stroke.set(phase+t*(species===1?8.1:6.12),.64+.19*Math.sin(p*2.),.23*Math.sin(p),phase+.79)
  }
  orb.phase=3.2*t;orb.pos[0]=.129+.043*Math.sin(t*.54)
  orb.pos[1]=.128+.047*Math.cos(.67*t)-.009*Math.cos(orb.phase)
  orb.pos[2]=.333+.055*Math.cos(.55*t)
  bell.pose(orb,t,false)
  const goal=subject===1?bell.root.position:swimmers[0].fish.position
  if(subject!==selection){selection=subject;zoom=0}
  const k=still?1:.092
  zoom+=((selection?1:0)-zoom)*k
  focus.lerp(goal,k)
  const edge=1-T.MathUtils.smoothstep(Math.min(u,1-u),.0,.22)
  const span=Math.min(1,Math.max(.39,aspect))
  cam.aspect=aspect;cam.fov=2*Math.atan(.418/span)*180/Math.PI
  const z=1.37-.34*u
  cam.position.set((u-.5)*.13+focus.x*zoom*.86,.014+focus.y*zoom+.038*Math.sin(u*3.14),z-.213*zoom)
  cam.rotation.x=-.062+edge*(u<.5?1.61:-1.61)
  cam.updateProjectionMatrix()
  const clear=renderer.autoClear
  try{
   renderer.setRenderTarget(target);renderer.clear()
   bay.surface(renderer,time,1,(u-.5)*1.25,aspect)
   renderer.autoClear=false;renderer.render(world,cam)
   renderer.setRenderTarget(null);renderer.autoClear=true;renderer.render(copy,screen)
   if(edge<.83){
    renderer.getDrawingBufferSize(size)
    bell.draw(renderer,cam,target,size)
   }
  }finally{renderer.setRenderTarget(null);renderer.autoClear=clear}
 }
 function dispose(){
  released=true
  for(const root of [bell.root,world,quad,bell.pick])root.traverse(o=>{
   o.geometry?.dispose()
   for(const m of [o.material].flat())m?.dispose()
  })
  target.dispose();atlas.dispose()
 }
 return {render,dispose}
}

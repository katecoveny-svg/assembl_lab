// The same articulated meshes, scale atlas and optical models as Ocean Studio.
// Keep this module off the cave's startup path.
import * as T from 'three'
import {jelly} from './reef/moon.mjs?v=2'
import {fishVertex,fishFragment} from './reef/skin.mjs?v=2'
import {anatomy} from './reef/specimen.mjs?v=2'

export function shoal(low,redraw){
 const world=new T.Scene(),cam=new T.PerspectiveCamera(49,1,.018,30)
 const size=new T.Vector2(),target=new T.WebGLRenderTarget(1,1)
 target.depthTexture=new T.DepthTexture(1,1)
 const shared={elapsed:{value:0},current:{value:1},daylight:{value:1.12},luminescence:{value:1},
  sun:{value:new T.Vector3(-.27,.83,-.48).normalize()},depthShift:{value:0},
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
 // A snapper station-keeps over the ledge. Two schools pass at different depths.
 swim(0,-.075,-.079,.036,.465,0,0,.31,true)
 for(let i=0;i<(low?8:14);i++){
  const blue=i%2===0,j=i>>1
  const z=-(blue?.51:.71)-.41*(j%3)-.24*Math.floor(j/3)
  swim(blue?1:2, (blue?-.48:.43)+(blue?-1:1)*(.35*j+.083*Math.sin(j*8)),
   (blue?.205:-.263)* (1.2-z)+.092*Math.sin(16.71*j+.13),z,
   (blue?.248:.414)*(1+.11*Math.cos(i*1.1)),blue?.147:-.218,1.2-z,i*2.19,false)
 }
 // Single batch of plankton. Light lingers in the shear behind the tail,
 // under the bell and in a short-lived eddy where the water is touched.
 const grains=new T.BufferGeometry(),count=low?340:910,seed=new Float32Array(count*3)
 let state=6137
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 for(let i=0;i<seed.length;i++)seed[i]=rand()
 grains.setAttribute('position',new T.BufferAttribute(seed,3))
 const wake=new T.Vector3(),halo=new T.Vector3(),touch=new T.Vector3(.5,.5,-10)
 const field=new T.Points(grains,new T.ShaderMaterial({
  uniforms:{...shared,wake:{value:wake},bell:{value:bell.root.position},tap:{value:touch},pixels:{value:size}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float elapsed;
   uniform vec3 wake,bell,tap;
   uniform vec2 pixels;
   varying vec3 shine;
   void main(){
    vec3 r=position;
    float t=elapsed,s=r.z*79.,life=fract(r.y+t*.45);
    float f=sin(t*2.5+s);
    vec3 p=vec3(2.8*(fract(r.x+t*.016)-.5),2.*r.y-.87,r.z*1.58-1.09);
    p.xy+=.048*vec2(sin(6.*p.y+t*.72),cos(5.*p.x+t*.57));
    float power=.08+.32*pow(.5+.5*f,6.);
    if(r.z<.34){
     float a=r.x*6.283+life*2.1;
     vec3 axis=vec3(sin(a),cos(a),sin(4.*a+s));
     if(r.z<.18) p=wake+vec3(.04+.32*life,.021*sin(life*6.+s),0.)+axis*(.025+.086*life);
     else p=bell+axis*(.138+.081*r.x)+vec3(0.,-.21*life,0.);
     power=sin(3.14159*life)*(.14+.85*pow(.5+.5*f,3.));
    }
    vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
    float age=t-tap.z;
    if(r.z>.81&&age>=0.&&age<2.6){
     float v=1.-exp(-age*1.77);
     float a=r.x*6.283+v*(1.7+r.y);
     vec2 swirl=vec2(sin(a),cos(a))*(.004+v*.25*r.y);
     swirl.y+=.06*age*r.z;
     vec2 xy=tap.xy+swirl*min(pixels.x,pixels.y)/pixels;
     clip=vec4(xy*2.-1.,.42,1.);
     power=(.62+.4*f)*(1.-smoothstep(.08,2.6,age));
    }
    gl_Position=clip;
    gl_PointSize=clamp((.004+.019*power)*min(pixels.x,pixels.y)/max(.4,clip.w),2.,31.);
    shine=mix(vec3(.06,.83,1.),vec3(.39,.26,1.),r.x*r.x)*power;
   }`,
  fragmentShader:`
   varying vec3 shine;
   void main(){
    vec2 d=gl_PointCoord-.5;
    float r=dot(d,d);
    gl_FragColor=vec4(shine*(.38*exp(-r*20.)+1.6*exp(-r*235.)),1.);
   }`
 }))
 field.frustumCulled=false;field.renderOrder=4;world.add(field)
 function stir(x,y){touch.set(x,1-y,shared.elapsed.value)}
 // A pair of kelp beds at different depths. The ribbons turn into the
 // current and catch light along their crimped margins in a single draw.
 const leaves=[],indices=[],traits=[]
 for(const side of [-1,1])for(let i=0;i<(low?16:36);i++){
  const base=leaves.length/3,far=i%2,h=.11+rand()*.29+far*.11
  const root=.32+rand()*.28,reach=.24*(rand()-.55)
  const width=.007+.019*rand(),phase=rand()*6.28
  for(let j=0;j<=16;j++){
   const v=j/16,splay=Math.sin(v*4.8+phase)*v
   const mid=root+reach*v+.045*splay
   for(const edge of [-1,1]){
    const taper=.1+.9*Math.sin(v**1.4*3.14)**.56
    const fold=Math.cos(v*7+phase)+.16*Math.sin(v*48+phase)
    const x=mid+width*edge*taper*fold
    leaves.push(x*side,-.612+h*v+.015*edge*Math.sin(v*21+phase)*taper,-.38-far*.67-.06*Math.cos(phase))
    traits.push(v,phase,edge,far)
   }
   const n=base+j*2
   if(j)indices.push(n-2,n-1,n,n,n-1,n+1)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
 geometry.setAttribute('trait',new T.Float32BufferAttribute(traits,4))
 geometry.setIndex(indices)
 const extent=new T.Vector2()
 const kelp=new T.Mesh(geometry,new T.ShaderMaterial({
  uniforms:{elapsed:shared.elapsed,extent:{value:extent}},side:T.DoubleSide,
  vertexShader:`uniform float elapsed;uniform vec2 extent;attribute vec4 trait;
   varying vec4 blade;
   void main(){
    blade=trait;
    vec3 p=position;
    float a=trait.x*trait.x;
    p.x+=a*(.039*sin(1.23*elapsed+trait.y+trait.x*3.)+.024*sin(elapsed*.68+position.x*6.));
    p.xy*=extent*(1.2-p.z);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`varying vec4 blade;
   void main(){
    float light=blade.x*(.48+.28*cos(7.*blade.x+blade.y)+.15*pow(abs(blade.z),5.));
    vec3 c=vec3(.009,.027,.059)+light*vec3(.017,.083,.092);
    gl_FragColor=vec4(mix(c,vec3(.026,.088,.148),.38*blade.w),1.);
   }`
 }))
 kelp.frustumCulled=false;world.add(kelp)
 // Resolve the colour and depth of everything behind the transparent bell.
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{source:{value:target.texture},aura:{value:halo},ratio:{value:1}},depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 st;uniform sampler2D source;uniform vec3 aura;uniform float ratio;
  void main(){
   vec2 d=(st-aura.xy)*vec2(ratio,1.)*aura.z;
   float g=exp(-dot(d,d)*.88);
   gl_FragColor=texture2D(source,st)+vec4(vec3(.043,.182,.34)*g,0.);
  }`
 }))
 quad.frustumCulled=false
 const copy=new T.Scene(),screen=new T.Camera();copy.add(quad)
 const focus=new T.Vector3(),goal=new T.Vector3(),tail=new T.Vector3()
 let previous=-1
 function render(bay,time,u,subject,still){
  const {renderer}=bay
  renderer.getDrawingBufferSize(size)
  const scale=Math.min(1,Math.sqrt((low?870000:1860000)/(size.x*size.y)))
  size.multiplyScalar(scale).floor()
  if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y)
  const aspect=size.x/size.y,t=time+u*1.2
  shared.elapsed.value=t
  const span=Math.min(1,Math.max(.39,aspect))
  extent.set(aspect/span,1/span)
  const {sin,cos,PI}=Math
  const age=t-touch.z,flinch=age>0?age*Math.exp(-3.65*age)*9:0
  for(const a of swimmers){
   const {fish,stroke,x,y,z,speed,radius,phase,species}=a
   const cadence=t*(species===1?2.22:1.79)+phase
   const kick=.5+.5*cos(cadence)
   const beat=phase+t*(species===1?8.1:5.92)+1.52*sin(cadence)+.26*sin(2*cadence)
   let yaw,pitch,bank
   if(!species){
    const d=t*.675+.37
    yaw=.27+.405*sin(d)+.109*sin(t*1.64)+.3*flinch
    pitch=.105*cos(.86*t)+.034*sin(d)-.14*flinch
    bank=.13*cos(d)+.062*sin(beat-.86)+.18*flinch
    fish.position.set(x+.078*cos(d)+.017*cos(cadence)-.043*flinch,
     y-.03*sin(.86*t)+.004*sin(beat*.5)-.031*(.5+.5*cos(d))+.026*flinch,z-.096*cos(d)+.02*sin(cadence))
   }else{
    const limit=radius*(.64*Math.max(1,aspect)+.42)
    const travel=x+speed*(t+.09*sin(cadence))
    const px=T.MathUtils.euclideanModulo(travel+limit,2*limit)-limit
    const w=.89*t+phase*.22
    fish.position.set(px,y+.052*sin(w)+.023*cos(t*.69+phase)+.067*flinch*Math.sign(y),
     z+.132*sin(w*.7)-.089*flinch)
    yaw=(speed>0?PI:0)-Math.sign(speed)*(.48*cos(w*.7)-.23*flinch)
    pitch=-.235*cos(w)+.05*sin(phase+t)-.26*flinch*Math.sign(y)
    bank=.154*sin(w)+.08*sin(beat)
   }
   fish.rotation.set(bank,yaw,pitch,'YZX')
   stroke.set(beat+.82*flinch,.34+.63*kick+.19*flinch,bank*1.26,phase+.79)
  }
  const lead=swimmers[0].fish
  tail.set(.405,0,.065*sin(swimmers[0].stroke.x-4.5))
  wake.lerp(lead.localToWorld(tail),still||previous<0?1:1-Math.exp(-Math.max(0,time-previous)*6))
  orb.phase=2.86*t;orb.pos[0]=.145+.035*sin(t*.54)
  orb.pos[1]=.148+.023*cos(.67*t)-.009*cos(orb.phase)
  orb.pos[2]=.31+.047*cos(.55*t)
  bell.pose(orb,t,false)
  const k=still||previous<0?1:1-Math.exp(-5.4*Math.max(0,time-previous))
  previous=time
  const edge=1-T.MathUtils.smoothstep(Math.min(u,1-u),.0,.22)
  field.visible=edge<.83
  const follow=subject===1?bell.root.position:lead.position
  goal.set(0,0,0)
  if(subject)goal.set(follow.x,follow.y-.028*(1-span),subject===1?.291:.448-.78*follow.z)
  focus.lerp(goal,k)
  cam.aspect=aspect;cam.fov=2*Math.atan(.418/span)*180/PI
  const z=1.37-.34*u
  kelp.visible=edge<.85
  cam.position.set((u-.5)*.13+focus.x,.014+focus.y+.038*sin(u*PI),z-focus.z)
  cam.rotation.x=-.062+edge*(u<.5?1.61:-1.61)
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  halo.copy(bell.root.position).project(cam)
  const dist=cam.position.z-orb.pos[2]
  halo.set(halo.x*.5+.5,halo.y*.5+.5,4*dist/(orb.size*cam.projectionMatrix.elements[5])*(1+.046*cos(orb.phase)))
  if(edge>.8)halo.set(10,10,1)
  quad.material.uniforms.ratio.value=aspect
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
   // Let suspended silt hide the edges of the kelp beds on a dive.
   if(edge>.26)bay.surface(renderer,time,T.MathUtils.smoothstep(edge,.26,.8),(u-.5)*1.25,aspect)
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
 return {render,dispose,stir}
}

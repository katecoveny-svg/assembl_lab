// The same articulated meshes, scale shader and optical models as Ocean Studio.
// Keep this module off the cave's startup path.
import * as T from 'three'
import {jelly} from './reef/moon.mjs?v=4'
export function shoal(low){
 const world=new T.Scene(),cam=new T.PerspectiveCamera(49,1,.018,30)
 const size=new T.Vector2(),target=new T.WebGLRenderTarget(1,1)
 target.depthTexture=new T.DepthTexture(1,1)
 const shared={elapsed:{value:0},current:{value:.72},daylight:{value:.90},luminescence:{value:1.15},
  sun:{value:new T.Vector3(-.27,.83,-.48).normalize()}}
 const bell=jelly(T,shared,low)
 const orb={pos:[0,0,0],vel:[.02,0,.05],phase:0,size:.49}
 // A single depth-tested field. Tiny organisms flash as the water is
 // displaced by the pulsing bell, an eddy in the current or a fingertip.
 const grains=new T.BufferGeometry(),count=low?1320:2800,seed=new Float32Array(count*3)
 let state=6137
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 for(let i=0;i<seed.length;i++)seed[i]=rand()
 grains.setAttribute('position',new T.BufferAttribute(seed,3))
 const halo=new T.Vector3(),touch=new T.Vector3(.5,.5,-10)
 const field=new T.Points(grains,new T.ShaderMaterial({
  uniforms:{...shared,bell:{value:bell.root.position},tap:{value:touch},pixels:{value:size}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float elapsed;
   uniform vec3 bell,tap;
   uniform vec2 pixels;
   varying vec3 shine;
   void main(){
    vec3 r=position;
    float t=elapsed,s=r.z*79.,life=fract(r.y+t*.31);
    float f=sin(t*2.5+s);
    vec3 p=vec3(3.1*(fract(r.x+t*.036)-.5),2.*r.y-.9,r.z*1.69-1.16);
    p.xy+=.056*vec2(sin(6.*p.y+t*.79),cos(5.*p.x+t*.62));
    float power=.16+.66*pow(.5+.5*f,5.);
    if(r.z<.23){
     float a=r.x*6.283+life*.82;
     float rad=.204+.041*cos(t*2.09-life*7.)+life*(.068+.55*r.z);
     p=bell+vec3(rad*cos(a)-.28*life*life,-.42*life+rad*.42*sin(a)+.21*r.z,rad*sin(a));
     power=sin(3.14159*life)*(.25+.96*pow(.5+.5*f,3.));
    }else if(r.z<.65){
     float lane=step(.46,r.z);
     float flow=fract(r.x+t*.052);
     float x=3.72*(flow-.5);
     float curl=.7*sin(2.4*x+.81*t+lane*3.)+.6*sin(1.75*x-t*.42);
     float w=(r.y-.5)*(.24+.13*cos(5.*x+t));
     p=vec3(x,-.29+.41*lane+.154*curl+w,-.36+.41*cos(2.5*x+.43*t)+r.z-.47);
     float bloom=.5+.5*sin(4.*x-t*1.53+lane*1.52+r.y*.59);
     power=(.18+.91*pow(bloom,4.))*(.36+.67*f*f);
    }
    vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
    float age=t-tap.z;
    if(r.z>.91&&age>=0.&&age<2.6){
     float v=1.-exp(-age*1.77);
     float a=r.x*6.283+v*(1.7+r.y);
     vec2 swirl=vec2(sin(a),cos(a))*(.004+v*.25*r.y);
     swirl.y+=.06*age*r.z;
     vec2 xy=tap.xy+swirl*min(pixels.x,pixels.y)/pixels;
     clip=vec4(xy*2.-1.,.42,1.);
     power=(.9+.48*f)*(1.-smoothstep(.08,2.6,age));
    }
    gl_Position=clip;
    gl_PointSize=clamp((.005+.021*power)*min(pixels.x,pixels.y)/max(.4,clip.w),2.,31.);
    shine=mix(vec3(.01,.97,.91),vec3(.21,.38,1.),r.x*r.x)*power;
   }`,
  fragmentShader:`
   varying vec3 shine;
   void main(){
    vec2 d=gl_PointCoord-.5;
    float r=dot(d,d);
    gl_FragColor=vec4(shine*(.31*exp(-r*18.)+1.61*exp(-r*178.)),1.);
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
  uniforms:{source:{value:target.texture},aura:{value:halo},ratio:{value:1},clock:shared.elapsed},depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 st;uniform sampler2D source;uniform vec3 aura;uniform float ratio,clock;
  void main(){
   vec2 d=(st-aura.xy)*vec2(ratio,1.)*aura.z;
   float g=exp(-dot(d,d)*1.34);
   vec3 deep=texture2D(source,st).rgb;
   float plume=exp(-dot(d+vec2(.28,.95),d+vec2(.28,.95))*1.04);
   float breath=.8+.2*sin(clock*2.09-1.);
   deep+=breath*(vec3(.015,.325,.424)*g+vec3(.049,.143,.292)*plume);
   gl_FragColor=vec4(deep,1.);
  }`
 }))
 quad.frustumCulled=false
 const copy=new T.Scene(),screen=new T.Camera();copy.add(quad)
 let focus=0
 const drift=new T.Vector2(),steer=new T.Vector2()
 function look(x,y){steer.set(T.MathUtils.clamp(x,-1,1),T.MathUtils.clamp(y,-1,1))}
 let previous=-1
 function render(bay,time,u,subject,still,quality=1){
  const {renderer}=bay
  renderer.getDrawingBufferSize(size)
  const scale=Math.min(1,Math.sqrt((low?740000:1620000)/(size.x*size.y)))*quality
  size.multiplyScalar(scale).floor()
  if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y)
  const aspect=size.x/size.y,t=time
  shared.elapsed.value=t
  const span=Math.min(1,Math.max(.39,aspect))
  extent.set(aspect/span,1/span)
  const {sin,cos,PI}=Math
  const age=t-touch.z
  const surge=age>0?age*Math.exp(-2.3*age)*5:0
  orb.phase=2.09*t+.35*sin(t*2.09)+.14*surge
  const side=T.MathUtils.smoothstep(aspect,.72,1.64)
  orb.pos[0]=.027+.23*side+.058*sin(t*.48)-.038*cos(t*.28)
  orb.pos[1]=.132-.078*side+.027*cos(.65*t)-.019*cos(orb.phase-.64)+.025*surge
  orb.pos[2]=.19+.048*cos(.53*t)
  bell.pose(orb,t,false)
  bell.root.rotation.z+=.39*(.5-u)+.18*drift.x
  shared.luminescence.value=1.11+.1*sin(orb.phase)+.16*surge
  const k=still||previous<0?1:1-Math.exp(-5.4*Math.max(0,time-previous))
  drift.lerp(steer,k);previous=time
  const edge=1-T.MathUtils.smoothstep(Math.min(u,1-u),.0,.22)
  field.visible=edge<.83
  focus+=((subject?1:0)-focus)*k
  cam.aspect=aspect;cam.fov=2*Math.atan(.418/span)*180/PI
  const glide=T.MathUtils.smoothstep(u,.16,.84)-.5
  const free=1-focus
  const z=1.245-.302*focus-(.27*free+.053)*glide+.011*sin(t*.9)
  kelp.visible=edge<.85
  const orbit=drift.x*.212+.031*sin(.52*t)
  // Ease in along a shallow arc. The lens follows the bell as it rises
  // and the trailing arms stay above the caption in portrait.
  const lead=.16*glide*free+.89*focus*orb.pos[0]
  cam.position.set(lead+orbit,.016+.008*sin(t*.73)+drift.y*.057-.011*focus,z)
  cam.rotation.order='YXZ'
  cam.rotation.y=orbit/(z-orb.pos[2])
  cam.rotation.z=.019*sin(t*.63)+.04*drift.x
  cam.rotation.x=-.047-.064*drift.y+edge*(u<.5?1.61:-1.61)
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

  for(const root of [bell.root,world,quad,bell.pick])root.traverse(o=>{
   o.geometry?.dispose()
   for(const m of [o.material].flat())m?.dispose()
  })
  target.dispose()
 }
 return {render,dispose,stir,look}
}

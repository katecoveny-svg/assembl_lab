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
 const orb={pos:[0,0,0],vel:[.02,0,.05],phase:0,size:.462}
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
 // Project a sunlit patch of waves onto the reef. Based on the ray-area
 // principle used by Evan Wallace (github.com/evanw/webgl-water, renderer.js)
 // and the refraction in three.js examples/webgpu_caustics.html. The signed
 // Jacobian handles shear and folds. Overlapping rays add into one light map.
 const cells=low?96:144,px=low?320:512
 const focusMap=new T.WebGLRenderTarget(px,px,{depthBuffer:false,
  wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,minFilter:T.LinearFilter})
 const rays=new T.Mesh(new T.PlaneGeometry(1.24,1.24,cells,cells),new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,
  side:T.DoubleSide,forceSinglePass:true,uniforms:{time:shared.elapsed},
  vertexShader:`
   uniform float time;
   varying vec2 sea;
   vec2 slope(vec2 k,float phase,float amount){
    return normalize(k)*amount*sin(6.283185*dot(k,sea)+phase);
   }
   void main(){
    sea=position.xy;
    // Integral wave counts and an overscan border keep refracted seams continuous.
    vec2 d=slope(vec2(2.,3.),time*1.12,.098)+slope(vec2(-4.,2.),time*1.37,.084)
          +slope(vec2(3.,-6.),time*1.65,.066)+slope(vec2(7.,2.),-time*1.63,.049)
          +slope(vec2(8.,-7.),time*1.91,.034)+slope(vec2(-5.,11.),-time*2.19,.023);
    vec3 N=normalize(vec3(d,1.));
    vec3 R=refract(vec3(0.,0.,-1.),N,.751);
    gl_Position=vec4(2.*(sea-.94*R.xy/R.z),0.,1.);
   }`,
  fragmentShader:`
   varying vec2 sea;
   uniform float area;
   void main(){
    vec2 u=dFdx(sea),v=dFdy(sea);
    float gain=area*abs(u.x*v.y-u.y*v.x);
    gl_FragColor=vec4(vec3(min(.8,.166*gain)),1.);
   }`
 }))
 rays.frustumCulled=false
 rays.material.uniforms.area={value:px*px}
 const extent=new T.Vector2()
 const lighting={elapsed:shared.elapsed,extent:{value:extent},pattern:{value:focusMap.texture}}
 // The light field is shared in world space. Sun rays traverse fronds and
 // meet the rock shelf below, so highlights stay put as the camera turns.
 const caustic=`
  uniform sampler2D pattern;
  float glint(vec3 p){
   vec2 q=p.xz+vec2(.27,-.39)*p.y;
   float focus=texture2D(pattern,q*.89).r;
   return (.59*focus+.41*texture2D(pattern,q*1.41+vec2(.21,.54)).r);
  }
 `
 const bottom=new T.PlaneGeometry(13,6.6,low?92:148,low?78:116)
 bottom.rotateX(-Math.PI/2);bottom.translate(0,-.74,-2.31)
 const loc=bottom.attributes.position
 for(let i=0;i<loc.count;i++){
  const x=loc.getX(i),z=loc.getZ(i)
  loc.setY(i,-.74+.045*Math.sin(4*x+2*z)*Math.cos(z*6.3)+.017*rand()+.016*Math.sin(x*11-z*9))
 }
 bottom.computeVertexNormals()
 const shelf=new T.Mesh(bottom,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:lighting,
  vertexShader:`
   uniform vec2 extent;
   varying vec3 site,relief;
   void main(){
    vec3 p=position;
    p.y*=extent.y;
    site=p;relief=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:caustic+`
   varying vec3 site,relief;
   void main(){
    float gap=distance(site,cameraPosition);
    float haze=1.-smoothstep(1.62,4.86,gap);
    float sunlight=max(.0,dot(normalize(relief),normalize(vec3(-.42,.84,.25))));
    float ripples=glint(site);
    float drift=sin(72.*site.z+sin(6.4*site.x+3.*site.z)*2.3+sin(10.*site.x));
    float fleck=fract(52.982*fract(dot(floor(site.xz*364.),vec2(.06711056,.00583715))));
    vec3 albedo=vec3(.024,.143,.177)*(.57+.15*fleck+.36*sunlight+.085*drift);
    vec3 c=albedo+vec3(.13,.59,.58)*smoothstep(.12,.73,ripples)*sunlight;
    c*=.48+.52*exp(-abs(site.x)*1.35);
    gl_FragColor=vec4(c,haze*.86);
   }`
 }))
 shelf.renderOrder=-2;world.add(shelf)
 // Angular, light-catching margins on the divided blades of a kelp forest.
 // A stipe, central lamina and paired, uneven pinnae share a single draw.
 const leaves=[],indices=[],traits=[],uvs=[]
 function ribbon(base,path,n,radius,spin,hue){
  const start=leaves.length/3
  for(let i=0;i<=n;i++){
   const v=i/n,[x,y,z]=path(v),mid=path(Math.max(0,v-.012)),next=path(Math.min(1,v+.012))
   const dx=next[0]-mid[0],dy=next[1]-mid[1],len=Math.hypot(dx,dy)||1
   const angle=spin+.91*Math.sin(v*4.5+spin)
   for(let j=-2;j<=2;j++){
    const f=j*.5,fold=Math.sin(21*v+spin+f*2.1)
    const r=radius(v),w=r*f*(1+.14*fold)
    const off=w*Math.cos(angle)
    leaves.push(x+off*dy/len,y-off*dx/len,z+w*Math.sin(angle)+r*f*f*(.44+.19*fold))
    traits.push(Math.max(0,y+.73),base,hue,spin)
    uvs.push(f,v)
    const b=start+5*i+j+2
    if(i&&j>-2)indices.push(b-6,b-1,b,b-6,b,b-5)
   }
  }
 }
 for(const side of [-1,1])for(let i=0;i<(low?11:18);i++){
  const z=-.22-rand()*1.67,phase=rand()*6.28,hue=rand()
  const root=side*(1.22-z)*(.237+rand()*.29)
  const h=(.28+.35*rand())*(.83+.29*Math.abs(root)),reach=-side*h*(rand()-.17)*.57
  const axis=t=>[root+t*reach+.042*Math.sin(t*4.3+phase)*t,-.746+t*h,z+.14*t*Math.sin(t*3.74+phase)]
  ribbon(phase,axis,23,t=>.003+.023*Math.sin(Math.PI*t)**.72*t,phase,hue)
  const pairs=5+Math.floor(rand()*4)
  for(let j=0;j<pairs;j++)for(const s of [-1,1]){
   const u=.27+.67*(j+rand()*.51)/pairs
   const [x,y,depth]=axis(u),span=h*(.16+rand()*.21)*(1.1-.62*u),swivel=rand()*1.78-.89
   const bias=phase+j*.55+s*.31,tilt=.15+.85*u
   const path=t=>[x+span*(s*t*Math.cos(swivel)+reach*t*t+.072*Math.sin(t*6.28+bias)*t),
    y+span*(t*(.91+.46*tilt)-t*t*(1.27-tilt)+.055*Math.sin(t*8+bias)*t),
    depth+span*t*(Math.sin(swivel)+.21*Math.sin(phase+5*t))]
   ribbon(phase,path,low?10:15,t=>span*(.021+.197*Math.sin(Math.PI*t**.91)**.79),swivel+.32*Math.sin(bias),hue)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
 geometry.setAttribute('trait',new T.Float32BufferAttribute(traits,4))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
 geometry.setIndex(indices)
 const kelp=new T.Mesh(geometry,new T.ShaderMaterial({
  uniforms:lighting,side:T.DoubleSide,
  vertexShader:`
   uniform float elapsed;uniform vec2 extent;attribute vec4 trait;
   varying vec3 site;
   varying vec4 blade;
   void main(){
    blade=vec4(uv,trait.zw);
    vec3 p=position;
    p.xy*=extent;
    float a=trait.x*trait.x;
    float phase=elapsed*.89+trait.y*.23+trait.x*3.7+position.z*2.;
    p.x+=extent.x*a*(.148*sin(phase)+.086*sin(.68*elapsed+position.x*2.6));
    p.z+=a*.139*cos(phase);
    p.y+=extent.y*a*.033*cos(phase+trait.w);
    site=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:caustic+`
   varying vec4 blade;
   varying vec3 site;
   void main(){
    vec3 N=normalize(cross(dFdx(site),dFdy(site)));
    float lit=abs(dot(N,normalize(vec3(-.41,.79,.19))));
    float edge=smoothstep(.73,.99,abs(blade.x));
    float rib=exp(-abs(blade.x)*16.);
    float ridges=sin(81.*blade.y-abs(blade.x)*3.6)*(1.-smoothstep(.008,.045,fwidth(blade.y)));
    float thin=.4*edge+.23*blade.y+.16*rib+.058*ridges;
    float exposure=.34+.66*lit;
    vec3 c=mix(vec3(.007,.071,.067),vec3(.098,.128,.047),blade.z)*exposure;
    c+=vec3(.135,.152,.049)*thin*lit;
    c+=vec3(.14,.37,.28)*glint(site)*(.25+thin)*exposure;
    vec3 fog=vec3(.019,.098,.169);
    gl_FragColor=vec4(mix(c,fog,smoothstep(1.2,3.8,distance(site,cameraPosition))*.84),1.);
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
   deep+=breath*(vec3(.014,.225,.261)*g+vec3(.031,.109,.183)*plume);
   gl_FragColor=vec4(deep,1.);
  }`
 }))
 quad.frustumCulled=false
 const copy=new T.Scene(),screen=new T.Camera();copy.add(quad)
 let focus=0
 const drift=new T.Vector2(),steer=new T.Vector2()
 function look(x,y){steer.set(T.MathUtils.clamp(x,-1,1),T.MathUtils.clamp(y,-1,1))}
 let previous=-1,litAt=-99
 function render(bay,time,u,subject,still,quality=1){
  const {renderer}=bay
  renderer.getDrawingBufferSize(size)
  const scale=Math.min(1,Math.sqrt((low?1580000:3570000)/(size.x*size.y)))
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
  orb.pos[1]=.081-.126*side+.027*cos(.65*t)-.019*cos(orb.phase-.64)+.025*surge
  orb.pos[2]=.124+.048*cos(.53*t)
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
  kelp.visible=shelf.visible=edge<.85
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
   if(kelp.visible&&(Math.abs(t-litAt)>1/30||litAt<0)){
    renderer.autoClear=true;renderer.setRenderTarget(focusMap)
    renderer.render(rays,screen);litAt=t
   }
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

  for(const root of [bell.root,world,quad,rays,bell.pick])root.traverse(o=>{
   o.geometry?.dispose()
   for(const m of [o.material].flat())m?.dispose()
  })
  focusMap.dispose();target.dispose()
 }
 return {render,dispose,stir,look}
}

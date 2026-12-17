// The final chapter uses the room's cached Three.js engine. Sample the agency's
// own vector outlines once. No wordmark texture, canvas text or video layer.
import * as T from '/assets/vendor/three/three.module.min.js'

const tau=Math.PI*2
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))

function randomSequence(){
  let s=157623
  return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
}

function strokes(){
  const brand=document.querySelector('.brand svg')
  if(!brand)throw Error('Missing assembl wordmark')
  const points=[]
  for(const shape of brand.querySelectorAll('path,use')){
    const path=shape.localName==='use'?brand.querySelector(shape.getAttribute('href')):shape
    if(!path||path.getAttribute('stroke')==='none')continue
    const dx=+shape.getAttribute('x')||0
    const length=path.getTotalLength()
    for(let u=0;u<length;u+=.30){
      const a=path.getPointAtLength(u),b=path.getPointAtLength(Math.min(length,u+.24))
      const d=Math.hypot(b.x-a.x,b.y-a.y)
      if(d<.001||d>.5)continue
      points.push([(a.x+dx-110)/22,(23.5-a.y)/22,(b.y-a.y)/d,(b.x-a.x)/d])
    }
  }
  return points
}

// Pack all the fixed data for each grain in two attributes. Its phase,
// luminosity, motion through space and response to an impulse run on the GPU.
function grains(logo,count,rng){
  const path=logo?strokes():null
  const normal=()=>Math.sqrt(-2*Math.log(Math.max(1e-6,rng())))*Math.cos(tau*rng())
  const p=new Float32Array(3*count),seed=new Float32Array(4*count)
  for(let i=0;i<count;i++){
    let x,y,z
    const s=rng(),a=rng()*tau,b=rng(),f=rng()
    if(logo){
      // Particles wrap around the strokes on irregular oval cross-sections.
      // A sparse component leaves the contour and drifts around the letters.
      const [px,py,nx,ny]=path[Math.floor(rng()*path.length)]
      const halo=s>.869
      const r=halo ? .097+Math.abs(normal())*(f>.9 ? .56 : .135) : .073*Math.sqrt(rng())
      const u=Math.cos(a)*r
      x=px+u*nx
      y=py+u*ny
      z=Math.sin(a)*r*1.64+Math.sin(px*1.6+py)*.09
      if(rng()<.0165){
        x=(106+rng()*6-3)/22
        y=(-18.1+rng()*6-3)/22
        z=normal()*.043
      }
    }else if(s<.41){
      // Dust caught on inclined orbits turns below and behind the letters.
      const orbit=5.7+.28*normal()*(.32+f)
      x=Math.cos(a)*orbit
      y=normal()*(.023+.12*f*f)
      z=Math.sin(a)*orbit
    }else if(s<.64){
      // A broad, oblique spiral disc. The far arm runs behind the word,
      // while the near arc lies between the viewer and the type.
      const r=3.5+5.9*b+normal()*.34
      const angle=r*.4+(rng()>.5?Math.PI:0)+normal()*.38
      x=Math.cos(angle)*r
      z=Math.sin(angle)*r*.91-1.9
      y=x*.24-.31*z-.60+normal()*(.16+.68*f)
    }else{
      x=(rng()-.5)*38
      y=(rng()-.5)*34
      z=10-Math.pow(rng(),.92)*40
    }
    p[3*i]=x;p[3*i+1]=y;p[3*i+2]=z
    seed[4*i]=s;seed[4*i+1]=a;seed[4*i+2]=b;seed[4*i+3]=f
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(p,3))
  geo.setAttribute('seed',new T.BufferAttribute(seed,4))
  return geo
}

const vertexStars=`
attribute vec4 seed;
uniform float t,formation,kick,ratio,scale,bright;
uniform vec2 impact;
varying vec3 shade;
varying float focus;
void main(){
  vec3 p=position;
  float phase=seed.y, pulse=.5+.5*sin(t*(.88+seed.w*1.75)+phase*9.7);
  float hot=pow(seed.z,9.);
  float sizeK=1., lightK=1.;
  vec3 col=mix(vec3(.34,.61,1.),vec3(.98,.925,.85),smoothstep(.13,.55,seed.w));
  col=mix(col,vec3(1.,.55,.28),smoothstep(.57,.94,seed.w));
  float d=length(p.xy-impact);
  float q=clamp(kick-d*.050,0.,1.);
  float burst=sin(3.14159*q)*sin(3.14159*q);
  #ifdef MARK
    float stray=smoothstep(.864,.98,seed.x);
    float glaze=.5+.5*sin(p.x*.92+p.y*1.84+.45*t);
    col=mix(vec3(.76,.87,1.),vec3(1.,.73,.46),.15+.73*glaze);
    col=mix(col,vec3(1.,.40,.21),smoothstep(.72,.96,seed.w)*.79);
    col=mix(col,vec3(.51,.77,1.),smoothstep(.72,.99,cos(phase))*.67);
    float dust=.005+.165*stray;
    p+=vec3(cos(t*.52+phase),sin(t*.61+phase),sin(phase+t*.72))*dust;
    float delay=.33*seed.z+.20*(position.x*.1+.5);
    float stream=1.-smoothstep(delay*.58,.56+delay*.78,formation);
    vec3 origin=vec3(sin(phase)*8.2,cos(phase)*4.9,7.3+6.*seed.w);
    float twist=stream*1.68;
    p+=stream*vec3(origin.x*cos(twist)-origin.y*sin(twist),origin.x*sin(twist)+origin.y*cos(twist),origin.z);
    vec2 dir=normalize(position.xy-impact+vec2(.0001));
    float reach=(1.1+seed.z*1.38+seed.w*1.5)*exp(-d*.20);
    p+=burst*reach*vec3(dir+vec2(cos(phase),sin(phase))*.74,sin(phase*3.)*1.25);
    float edge=pow(max(0.,.5+.5*cos(2.72*p.x-1.63*t+2.06*p.y)),9.);
    float glint=pow(seed.w,72.)*pow(pulse,13.);
    lightK=(.18+.64*hot+.20*pulse)*mix(.70,1.0,glaze)*mix(1.,.48,stray)
      *(.80+.69*edge+.42*abs(p.z)*2.+.75*burst)*(.78+.22*cos(phase*.32));
    lightK*=bright*(1.-.86*stream)*(1.+glint*8.8);
    sizeK=1.5+1.3*hot+.6*pulse+2.6*glint;
  #else
    if(seed.x<.41){
      float a=t*.069/(.88+seed.w*.26);
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
      p.y+=p.x*.214-p.z*.36+.215*sin(p.x*.6+seed.w)+.28;
      p.z*=.59;
      lightK=(.082+.55*hot)*(.55+.73*pulse)*(.68+.65*seed.w);
      col=mix(col,vec3(1.,.59,.27),.49*smoothstep(-2.,1.,p.x));
    }else if(seed.x<.64){
      float a=t*.026/(.65+seed.z);
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*(p.xz+vec2(0.,1.9))-vec2(0.,1.9);
      p.y+=.13*sin(t*.54+phase+p.x);
      p.y*=1.+.74*max(0.,1.-ratio);
      if(p.z>0.)p.y-=.42*p.z;
      lightK=(.034+.69*hot)*(.59+.56*pulse);
      col=mix(col,vec3(1.,.53,.25),.46*smoothstep(-1.,4.,p.x));
    } else {
      p+=vec3(.14*sin(phase+t*.31),.22*cos(phase+t*.21),.46*sin(t*.35+phase));
      lightK=(.026+1.47*hot)*(.46+.81*pulse);
    }
    sizeK=(1.14+hot*2.85+.65*seed.w)*(seed.x<.41?.82:1.);
    p.z+=burst*1.25;
  #endif
  vec4 view=modelViewMatrix*vec4(p,1.);
  float dist=max(.1,-view.z);
  float df=min(3.6,abs(view.z+13.)*.05);
  float nearBokeh=1.-smoothstep(1.,7.8,dist);
  focus=nearBokeh;
  float px=clamp(sizeK*scale*13./dist,.88,6.8)+nearBokeh*8.;
  gl_PointSize=px*2.8;
  lightK*=smoothstep(.8,3.8,dist)*(1.-.65*nearBokeh)/max(1.,df*.50);
  shade=col*lightK;
  gl_Position=projectionMatrix*view;
}`

const fragmentStars=`
varying vec3 shade;
varying float focus;
void main(){
  vec2 c=gl_PointCoord*2.-1.;
  float r2=dot(c,c);
  float k=exp(-r2*17.5)+.105*exp(-r2*4.);
  k=mix(k,.089*(1.-smoothstep(.31,.75,r2)),focus);
  gl_FragColor=vec4(shade*k,1.);
}`

const screen=`
varying vec2 at;
void main(){ at=uv;gl_Position=vec4(position.xy,0.,1.); }
`

// The sky lives well beyond the moving lights. The ray direction is derived
// from the perspective lens so rotation reveals fresh sections of the cloud.
const atmosphere=`
varying vec2 at;
uniform sampler2D noiseMap;
uniform mat3 basis;
uniform vec2 lens;
uniform float t;
float grain(vec2 v){return texture2D(noiseMap,v/128.).r;}
float field(vec2 p){
  mat2 m=mat2(1.64,-1.15,1.15,1.64);
  float n=grain(p)*.48;
  p=m*p;n+=grain(p)*.265;
  p=m*p;n+=grain(p)*.140;
  p=m*p;n+=grain(p)*.075;
  p=m*p;n+=grain(p)*.04;
  return n;
}
void main(){
  vec3 ray=normalize(basis*vec3((at-.5)*lens,-1.));
  vec2 uv=ray.xy/max(.68,-ray.z);
  vec2 q=vec2(uv.x+.2*uv.y,uv.y-.31*uv.x);
  vec2 u=q*vec2(5.,9.);
  float warp=field(u*.72+vec2(.005*t,12.));
  float n=field(u*1.73+warp*2.85+vec2(93.,.013*t));
  float lane=q.y+.068*sin(q.x*7.+.38)+.14*(warp-.51);
  float dust=exp(-abs(lane+.046)*6.)*pow(max(.08,n+.30*warp),3.1);
  float halo=exp(-9.*dot(q*vec2(.52,1.),q*vec2(.52,1.)));
  vec3 sky=vec3(.0024,.0059,.018)+halo*vec3(.009,.018,.034);
  vec3 blue=vec3(.052,.134,.248);
  vec3 blush=vec3(.264,.087,.061);
  sky+=mix(blue,blush,smoothstep(-.23,.20,uv.x+.16*warp))*dust;
  float rim=length((at-.5)*vec2(1.4,1.3));
  sky*=1.-.65*smoothstep(.29,.90,rim);
  #ifdef LIMITED
    // Sub-LSB dither avoids bands in the darkest folds of the gas.
    sky+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  #endif
  gl_FragColor=vec4(sky,1.);
}`

// One mip chain instead of a sequence of full-frame blur buffers.
const finish=`
varying vec2 at;
uniform sampler2D film;
uniform float grainScale;
void main(){
  vec3 base=textureLod(film,at,0.).rgb;
  vec3 glow=textureLod(film,at,1.9).rgb*.32
           +textureLod(film,at,3.9).rgb*.42
           +textureLod(film,at,5.7).rgb*.31;
  vec3 l=max(vec3(0.),base+glow-.006);
  vec3 colour=pow(1.-exp(-l*1.55),vec3(.67));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(colour+grain*grainScale,1.);
}`

export async function createFinale({canvas,low=false,reduced=false}){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'default'})
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  const soft=info&&/swiftshader|software|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const light=low||soft
  const rnd=randomSequence()
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,90)
  const texture=new T.DataTexture(Uint8Array.from({length:128*128},()=>Math.floor(rnd()*256)),128,128,T.RedFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  const limited=soft||!renderer.extensions.has('EXT_color_buffer_float')
  const film=new T.WebGLRenderTarget(1,1,{
    type:limited?T.UnsignedByteType:T.HalfFloatType,
    depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
  })
  const uniforms={t:{value:0},formation:{value:0},kick:{value:4},ratio:{value:1},scale:{value:1},bright:{value:1},
    impact:{value:new T.Vector2()},noiseMap:{value:texture},film:{value:film.texture},basis:{value:new T.Matrix3()},
    lens:{value:new T.Vector2()},grainScale:{value:.012}}
  const quad=new T.PlaneGeometry(2,2)
  const makeScreen=fragmentShader=>{
    const mesh=new T.Mesh(quad,new T.ShaderMaterial({
      uniforms,defines:limited ? {LIMITED:1} : {},vertexShader:screen,fragmentShader,depthWrite:false,depthTest:false
    }))
    mesh.frustumCulled=false
    return mesh
  }
  const sky=makeScreen(atmosphere),tone=makeScreen(finish)
  scene.add(sky)
  const output=new T.Scene()
  output.add(tone)
  const objects=[sky,tone]
  for(const mark of [false,true]){
    const geo=grains(mark,mark?(light?12400:26500):(light?8700:19600),rnd)
    const material=new T.ShaderMaterial({uniforms,defines:mark?{MARK:1}:{},
      vertexShader:vertexStars,fragmentShader:fragmentStars,depthWrite:false,
      depthTest:false,transparent:true,blending:T.AdditiveBlending})
    const stars=new T.Points(geo,material)
    stars.frustumCulled=false
    scene.add(stars);objects.push(stars)
  }

  let aspect=1,birth=null,last=0,hit=-10,spin=0,lean=0,az=0,alt=0
  let disposed=false
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,0,1),0),point=new T.Vector3()
  function resize(width=canvas.clientWidth||innerWidth,height=canvas.clientHeight||innerHeight){
    if(disposed)return
    const w=Math.max(width,1),h=Math.max(height,1)
    aspect=w/h
    const budget=soft?710000:low?1260000:2480000
    const density=Math.min(devicePixelRatio||1,2,Math.sqrt(budget/(w*h)))
    const px=Math.max(1,Math.floor(w*density)),py=Math.max(1,Math.floor(h*density))
    renderer.setSize(px,py,false)
    film.setSize(px,py)
    uniforms.ratio.value=aspect
    uniforms.scale.value=clamp((px/1280)**.82,.48,1.65)
    uniforms.bright.value=(light?1.82:1.08)*clamp((px/1200)**.27,.78,1.13)
    const span=clamp(11.36+2.7*(aspect-.72),11.36,17.8)
    camera.aspect=aspect
    camera.fov=2*Math.atan(span/(2*13*aspect))*180/Math.PI
    camera.updateProjectionMatrix()
    uniforms.lens.value.set(span/13,span/13/aspect)
  }
  function move(dx,dy){
    spin=clamp(spin-dx*2.04,-.76,.76)
    lean=clamp(lean+dy*1.05,-.32,.32)
  }
  function tap(x,y){
    ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),camera)
    ray.ray.intersectPlane(plane,point)
    uniforms.impact.value.set(clamp(point.x,-5,5),clamp(point.y,-1.34,1.34))
    hit=last
    spin=reduced&&spin===0 ? (x<.5?-.38:.38) : 0
    lean=0
  }
  function render(seconds,dt=1/60,progress=1){
    if(disposed)return
    if(birth===null)birth=seconds
    last=seconds
    const age=Math.max(0,seconds-birth)
    const t=reduced?0:age,blend=reduced?1:1-Math.exp(-clamp(dt,0,.17)*9)
    const form=reduced?1:clamp(t/2.34,0,1)
    const since=seconds-hit
    uniforms.t.value=t;uniforms.formation.value=form
    uniforms.kick.value=reduced?4:since/1.48
    az+=(spin-az)*blend;alt+=(lean-alt)*blend
    const pan=az+Math.sin(t*.32)*.073+.29*(1-form)**2
    const pitch=alt*clamp(2.48-aspect,.54,1)+Math.cos(t*.27)*.027
    // Step back on tight screens as the nearest letter swings forward.
    const margin=clamp(1.27-aspect,0,1)*Math.min(1,Math.abs(az)*2.5)
    const d=13+3.45*(1-form)**2+.31*Math.sin(t*.35)+.88*(1-progress)+margin
    const focus=aspect<.8 ? -.30 : -.14
    camera.position.set(Math.sin(pan)*d*Math.cos(pitch),focus+d*Math.sin(pitch),Math.cos(pan)*d*Math.cos(pitch))
    camera.lookAt(0,focus,0);camera.updateMatrixWorld()
    uniforms.basis.value.setFromMatrix4(camera.matrixWorld)
    renderer.setRenderTarget(film)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(output,camera)
  }
  function dispose(){
    if(disposed)return
    disposed=true
    for(const o of objects)o.material.dispose()
    for(const g of new Set(objects.map(o=>o.geometry)))g.dispose()
    film.dispose();texture.dispose();renderer.dispose()
  }
  resize()
  return {render,resize,move,tap,dispose}
}

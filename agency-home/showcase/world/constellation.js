// The final chapter uses the room's cached Three.js engine. Sample the agency's
// own vector outlines once. No wordmark texture, canvas text or video layer.
import * as T from '/assets/vendor/three/three.module.min.js'

const tau=Math.PI*2
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))

function randomSequence(){
  let s=157623
  return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
}

// Split at the pen lifts so no polygon bridges the gaps between letters.
// The second s uses the first s at a translated origin. Calculate the normals
// once per station, then share the same geometry with the drifting particles.
function strokes(){
  const brand=document.querySelector('.brand svg')
  if(!brand)throw Error('Missing assembl wordmark')
  const segments=[],paths=[]
  const half=Number(brand.getAttribute('stroke-width'))/44
  const dot=brand.querySelector('path[stroke="none"]').cloneNode(false)
  const corner=dot.getPointAtLength(0),radius=dot.getTotalLength()/(4*44)
  for(const shape of brand.querySelectorAll('path,use')){
    const source=shape.localName==='use'?brand.querySelector(shape.getAttribute('href')):shape
    if(!source||source.getAttribute('stroke')==='none')continue
    const dx=+shape.getAttribute('x')||0
    for(const section of source.getAttribute('d').split(/(?=M)/)){
      const path=document.createElementNS('http://www.w3.org/2000/svg','path')
      // Keep the e's square junction at the true corner, between its
      // curved shoulder and the final horizontal return.
      const end=section.match(/H([.0-9]+)$/)
      path.setAttribute('d',end?section.slice(0,end.index):section)
      const length=path.getTotalLength()
      let count=Math.ceil(length/.73)
      if(!count)continue
      const run=[]
      for(let i=0;i<=count;i++){
        const {x,y}=path.getPointAtLength(length*i/count)
        run.push({x:(x+dx-110)/22,y:(23.5-y)/22})
      }
      if(end){
        run.push({x:(Number(end[1])+dx-110)/22,y:run[count].y})
        count++
      }
      const closed=/z\s*$/i.test(section)
      for(let i=0;i<=count;i++){
        const a=run[i-1]||(closed?run[count-1]:run[0])
        const b=run[i+1]||(closed?run[1]:run[count])
        const d=Math.max(1e-6,Math.hypot(b.x-a.x,b.y-a.y))
        const p=run[i]
        p.nx=(a.y-b.y)/d
        p.ny=(b.x-a.x)/d
        if(end&&i===count-1){
          p.nx=1
          p.ny=-1
        }
        if(i){
          const last=run[i-1]
          const n=end&&i===count?Math.ceil(Math.abs(last.x-p.x)*22/.73):1
          const sx=(p.x-last.x)/n,sy=(p.y-last.y)/n,len=Math.hypot(sx,sy)
          if(len>1e-7)for(let j=0;j<n;j++){
            segments.push({x:last.x+j*sx,y:last.y+j*sy,dx:sx,dy:sy,nx:-sy/len,ny:sx/len})
          }
        }
      }
      paths.push({run,half,closed})
    }
  }
  const x=(corner.x-110)/22+radius,y=(23.5-corner.y)/22-radius
  paths.push({half:radius,run:[{x:x-radius,y,nx:0,ny:1},{x:x+radius,y,nx:0,ny:1}]})
  return {paths,segments,dot:{x,y,radius}}
}

const depth=(x,y)=>Math.sin(x*1.6+y)*.09

// A bevelled, curved ribbon gives the assembled stars a continuous silhouette.
// At the oblique camera angles the front, bevel and side reveal real depth.
function core(paths){
  const pos=[],uv=[],idx=[]
  const profile=[[-1,-.028],[-1,.022],[-.84,.047],[.84,.047],[1,.022],[1,-.028]]
  const stride=profile.length
  for(const {run,half,closed} of paths){
    const start=pos.length/3
    for(let i=0;i<run.length;i++){
      const {x,y,nx,ny}=run[i]
      for(let j=0;j<stride;j++){
        const [off,z]=profile[j],n=pos.length/3
        const a=x+off*half*nx,b=y+off*half*ny
        pos.push(a,b,depth(a,b)+z)
        uv.push(off,z)
        if(i&&j)idx.push(n-stride-1,n-1,n,n-stride-1,n,n-stride)
      }
    }
    if(!closed){
      const end=pos.length/3-stride
      for(let j=1;j<stride-1;j++){
        idx.push(start,start+j,start+j+1,end,end+j+1,end+j)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  return geo
}

const vertexCore=`
varying vec3 coord;
varying vec2 surface;
void main(){
  coord=position;
  surface=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

const fragmentCore=`
varying vec3 coord;
varying vec2 surface;
uniform float t,formation,kick;
uniform vec2 impact;
void main(){
  vec2 p=coord.xy;
  float delay=.72+.15*(p.x*.1+.5);
  float formed=smoothstep(delay,delay+.12,formation);
  float wave=kick-length(p-impact)*.05;
  float arc=smoothstep(.006,.085,wave)*(1.-smoothstep(.86,.989,wave));
  float opacity=formed*(1.-arc);
  if(opacity<.001)discard;
  float a=abs(surface.x);
  float light=.5+.5*sin(p.x*.92+p.y*1.84+.45*t);
  float glint=pow(.5+.5*cos(2.72*p.x-1.63*t+2.06*p.y),7.);
  vec3 pearl=mix(vec3(.85,.921,1.),vec3(1.,.935,.821),light);
  vec3 rim=mix(vec3(.98,.88,.73),vec3(.79,.91,1.),light);
  vec3 metal=pearl*(.781+.135*glint-.062*a);
  float bevel=smoothstep(.74,.94,a);
  metal=mix(metal,rim*(.936+.064*glint),bevel);
  metal*=mix(.70,1.,smoothstep(.008,.025,surface.y));
  gl_FragColor=vec4(metal,opacity);
}`

// Pack all the fixed data for each grain in two attributes. Its phase,
// luminosity, motion through space and response to an impulse run on the GPU.
function grains(logo,count,rng){
  const normal=()=>Math.sqrt(-2*Math.log(Math.max(1e-6,rng())))*Math.cos(tau*rng())
  const p=new Float32Array(3*count),seed=new Float32Array(4*count)
  for(let i=0;i<count;i++){
    let x,y,z
    const s=rng(),a=rng()*tau,b=rng(),f=rng()
    if(logo){
      // Particles wrap around the strokes on irregular oval cross-sections.
      // A sparse component leaves the contour and drifts around the letters.
      const {x:a0,y:b0,dx,dy,nx,ny}=logo.segments[Math.floor(rng()*logo.segments.length)]
      const k=rng(),px=a0+dx*k,py=b0+dy*k
      const halo=s>.865
      const r=halo ? .097+Math.abs(normal())*(f>.9 ? .56 : .135) : .073*Math.sqrt(rng())
      const u=Math.cos(a)*r
      x=px+u*nx
      y=py+u*ny
      z=Math.sin(a)*r*.83+depth(x,y)
      if(rng()<.0165){
        x=logo.dot.x+(rng()*2-1)*logo.dot.radius
        y=logo.dot.y+(rng()*2-1)*logo.dot.radius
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
varying float focus,flare;
void main(){
  vec3 p=position;
  float phase=seed.y, pulse=.5+.5*sin(t*(.88+seed.w*1.75)+phase*9.7);
  float hot=pow(seed.z,9.);
  float sizeK=1., lightK=1.;
  flare=0.;
  vec3 col=mix(vec3(.34,.61,1.),vec3(.98,.925,.85),smoothstep(.13,.55,seed.w));
  col=mix(col,vec3(1.,.55,.28),smoothstep(.57,.94,seed.w));
  float d=length(p.xy-impact);
  float q=clamp(kick-d*.050,0.,1.);
  float burst=sin(3.14159*q)*sin(3.14159*q);
  #ifdef MARK
    float stray=smoothstep(.865,.98,seed.x);
    float glaze=.5+.5*sin(p.x*.92+p.y*1.84+.45*t);
    col=mix(vec3(.76,.87,1.),vec3(1.,.73,.46),.15+.73*glaze);
    col=mix(col,vec3(1.,.40,.21),smoothstep(.72,.96,seed.w)*.79);
    col=mix(col,vec3(.51,.77,1.),smoothstep(.72,.99,cos(phase))*.67);
    float dust=.002+.165*stray;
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
    float glint=pow(seed.w,62.)*pow(pulse,12.);
    lightK=(.18+.64*hot+.20*pulse)*mix(.70,1.0,glaze)*mix(1.,.48,stray)
      *(.80+.69*edge+.42*abs(p.z)*2.+.75*burst)*(.78+.22*cos(phase*.32));
    lightK*=bright*(1.-.86*stream)*(1.+glint*8.8);
    sizeK=1.17+1.15*hot+.36*pulse+3.1*glint;
    flare=smoothstep(.61,.97,glint)*.85;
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
    sizeK=(1.22+hot*2.79+.70*seed.w)*(seed.x<.41?.95:1.);
    lightK*=1.60;
    flare=smoothstep(.991,1.,seed.z)*smoothstep(.78,1.,pulse);
    p.z+=burst*1.25;
  #endif
  vec4 view=modelViewMatrix*vec4(p,1.);
  float dist=max(.1,-view.z);
  float df=min(3.6,abs(view.z+13.)*.05);
  float nearBokeh=1.-smoothstep(1.,7.8,dist);
  focus=nearBokeh;
  float px=clamp(sizeK*scale*13./dist,.88,6.8)+nearBokeh*8.;
  flare*=1.-nearBokeh;
  gl_PointSize=px*(2.8+4.8*flare);
  lightK*=smoothstep(.8,3.8,dist)*(1.-.65*nearBokeh)/max(1.,df*.50);
  shade=col*lightK;
  gl_Position=projectionMatrix*view;
}`

const fragmentStars=`
varying vec3 shade;
varying float focus,flare;
void main(){
  vec2 c=gl_PointCoord*2.-1.;
  float r2=dot(c,c);
  float unit=1.+1.714*flare;
  float r=r2*unit*unit;
  float k=exp(-r*20.)+.081*exp(-r*4.);
  if(flare>.01){
    float line=min(abs(c.x),abs(c.y));
    k+=flare*(.082*exp(-r2*5.8)+.56*exp(-line*line*1140.-r2*5.));
  }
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
  gl_FragColor=vec4(pow(1.-exp(-sky*2.3),vec3(.67)),1.);
}`

// The soft clouds need few samples. Resolve just this low frequency layer
// at a lower resolution, leaving the edges and stars on the display buffer.
const finish=`
varying vec2 at;
uniform sampler2D film;
void main(){
  vec3 sky=texture2D(film,at).rgb;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(sky+grain*.008,1.);
}`

export async function createFinale({canvas,low=false,reduced=false}){
  // Prefer extra edge samples on standard displays. Dense screens use
  // their extra physical pixels directly and skip the multisample buffer.
  const renderer=new T.WebGLRenderer({
    canvas,alpha:false,antialias:devicePixelRatio<1.75,depth:false,stencil:false
  })
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  const soft=info&&/swiftshader|software|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const light=low||soft
  const rnd=randomSequence()
  const cloudLayer=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,90)
  const texture=new T.DataTexture(Uint8Array.from({length:128*128},()=>Math.floor(rnd()*256)),128,128,T.RedFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  const film=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const uniforms={t:{value:0},formation:{value:0},kick:{value:4},ratio:{value:1},scale:{value:1},bright:{value:1},
    impact:{value:new T.Vector2()},noiseMap:{value:texture},film:{value:film.texture},basis:{value:new T.Matrix3()},
    lens:{value:new T.Vector2()}}
  const quad=new T.PlaneGeometry(2,2)
  const makeScreen=fragmentShader=>{
    const mesh=new T.Mesh(quad,new T.ShaderMaterial({
      uniforms,vertexShader:screen,fragmentShader,depthWrite:false,depthTest:false
    }))
    mesh.frustumCulled=false
    return mesh
  }
  const sky=makeScreen(atmosphere),tone=makeScreen(finish)
  cloudLayer.add(sky)
  const output=new T.Scene()
  output.add(tone)
  const logo=strokes()
  const ribbon=new T.Mesh(core(logo.paths),new T.ShaderMaterial({
    uniforms,vertexShader:vertexCore,fragmentShader:fragmentCore,transparent:true,
    depthTest:false,depthWrite:false
  }))
  ribbon.frustumCulled=false
  output.add(ribbon)
  const objects=[sky,tone,ribbon]
  for(const mark of [false,true]){
    const geo=grains(mark?logo:null,mark?(light?12400:26500):(light?8700:19600),rnd)
    const material=new T.ShaderMaterial({uniforms,defines:mark?{MARK:1}:{},
      vertexShader:vertexStars,fragmentShader:fragmentStars,depthWrite:false,
      depthTest:false,transparent:true,blending:T.AdditiveBlending})
    const stars=new T.Points(geo,material)
    stars.frustumCulled=false
    stars.renderOrder=1;output.add(stars);objects.push(stars)
  }

  let aspect=1,birth=null,last=0,hit=-10,spin=0,lean=0,az=0,alt=0
  let disposed=false,scatterPose=false
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,0,1),0),point=new T.Vector3()
  function resize(width=canvas.clientWidth||innerWidth,height=canvas.clientHeight||innerHeight){
    if(disposed)return
    const w=Math.max(width,1),h=Math.max(height,1)
    aspect=w/h
    const budget=low?1950000:soft?2220000:3720000
    const density=Math.min(devicePixelRatio||1,3,Math.sqrt(budget/(w*h)))
    const px=Math.max(1,Math.floor(w*density)),py=Math.max(1,Math.floor(h*density))
    renderer.setSize(px,py,false)
    const skyScale=Math.min(.64,Math.sqrt((light?196000:432000)/(px*py)))
    film.setSize(Math.max(1,Math.round(px*skyScale)),Math.max(1,Math.round(py*skyScale)))
    uniforms.ratio.value=aspect
    uniforms.scale.value=clamp((px/1280)**.83,.62,2.35)
    uniforms.bright.value=(light?1.4:1.0)*clamp((px/1200)**.27,.66,1.13)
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
    // Reduced motion has two user-controlled poses. A second press
    // reassembles the mark at exactly the viewing angle the user chose.
    if(reduced)scatterPose=!scatterPose
    else{hit=last;spin=0;lean=0}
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
    uniforms.kick.value=reduced ? (scatterPose ? .71 : 4) : since/1.48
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
    renderer.render(cloudLayer,camera)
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
  return {render,resize,move,tap,dispose,get scattered(){return scatterPose}}
}

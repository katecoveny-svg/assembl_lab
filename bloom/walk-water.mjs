import {Reflector} from './reflector.mjs'

// A single horizontal reflector spans the user's wet strokes. The terrain
// handles the exact waterline; this metre-scale depth field handles absorption
// and suppresses the surface on dry land beyond the meshed bank.
export function createWater(T,scene,renderer,camera,model,compact){
  const strokes=model.pools.filter(p=>!p.dry)
  const empty={update(){},tap(){return false},dispose(){}}
  if(!strokes.length)return empty
  const extent=(key,r,sign)=>Math.max(...strokes.map(p=>sign*p[key]+p[r]))+.16
  const x0=-extent('x','rx',-1),z0=-extent('z','rz',-1)
  const width=extent('x','rx',1)-x0,length=extent('z','rz',1)-z0
  const pitch=Math.max(compact?.035:.025,Math.max(width,length)/320)
  const cols=Math.ceil(width/pitch)+1,rows=Math.ceil(length/pitch)+1
  const data=new Uint8Array(cols*rows)
  let wet=false
  for(let j=0,k=0;j<rows;j++){
    const z=z0+j*length/(rows-1)
    for(let i=0;i<cols;i++){
      const h=model.height(x0+i*width/(cols-1),z)
      if(h<0)wet=true
      data[k++]=Math.max(0,Math.min(255,Math.round((.04-h)*600)))
    }
  }
  if(!wet)return empty
  const bed=new T.DataTexture(data,cols,rows,T.RedFormat)
  bed.minFilter=bed.magFilter=T.LinearFilter
  bed.needsUpdate=true
  const side=compact?352:576
  // Keep only tiles that can reach the edge of the water. A bilinear
  // sample cannot exceed the greatest byte in the tile, including its
  // shared edge. The same depth test still cuts the exact shoreline.
  const nx=Math.ceil((cols-1)/8),nz=Math.ceil((rows-1)/8)
  const sheet=new T.PlaneGeometry(width,length,nx,nz)
  const faces=[]
  for(let j=0;j<nz;j++){
    const y0=Math.floor(j*(rows-1)/nz),y1=Math.ceil((j+1)*(rows-1)/nz)
    for(let i=0;i<nx;i++){
      const x0=Math.floor(i*(cols-1)/nx),x1=Math.ceil((i+1)*(cols-1)/nx)
      let keep=false
      for(let y=y0;y<=y1&&!keep;y++)for(let x=x0;x<=x1;x++){
        if(data[y*cols+x]>=19){keep=true;break}
      }
      if(!keep)continue
      const a=j*(nx+1)+i,b=a+nx+1
      faces.push(a,b,a+1,b,b+1,a+1)
    }
  }
  sheet.setIndex(faces)
  const water=new Reflector(sheet,{
    textureWidth:side,textureHeight:side,multisample:0,clipBias:.00035
  })
  // LDR is ample for the walk's photographic canopy, including on GPUs
  // which cannot render to floating point attachments.
  const target=water.getRenderTarget()
  target.texture.type=T.UnsignedByteType
  water.name='Spring pool'
  water.rotation.x=-Math.PI/2
  water.position.set(x0+width/2,0,z0+length/2)
  water.renderOrder=4
  water.userData.noReflect=true
  const material=water.material
  material.transparent=true
  material.depthWrite=false
  const rings=Array.from({length:3},()=>new T.Vector3(0,0,-100))
  if(model.spring&&model.height(-.85,-.72)<-.045&&model.height(-.43,-.72)<-.045)
    material.defines.SPRING_INFLOW=1
  const uniforms=material.uniforms
  uniforms.bed={value:bed}
  uniforms.rings={value:rings}
  uniforms.clock={value:0}
  uniforms.light={value:1}
  material.vertexShader=`
    varying vec4 mirror;
    varying vec2 column;
    varying vec3 world;
    uniform mat4 textureMatrix;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      column=vec2(uv.x,1.-uv.y);
      mirror=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  material.fragmentShader=`
    uniform sampler2D tDiffuse,bed;
    uniform float clock,light;
    uniform vec3 rings[3];
    varying vec4 mirror;
    varying vec2 column;
    varying vec3 world;
    void main(){
      vec2 grid=vec2(textureSize(bed,0));
      float depth=texture2D(bed,(column*(grid-1.)+.5)/grid).r*.425-.04;
      vec2 p=world.xz;
      float footprint=length(fwidth(p));
      if(depth<-.007)discard;
      vec3 eye=normalize(cameraPosition-world);
      float t=clock;
      // Long and short waves have different headings and phase speeds.
      // A shifting wind shadow breaks up the shorter reflections at the bank.
      float wind=.54+.21*sin(p.x*2.+p.y*1.2+t*.72)+.18*cos(p.y*4.-p.x-t*.81);
      vec2 flow=p+.035*sin(p.yx*5.+vec2(t*.73,-t*.37));
      float fine=1.-smoothstep(.008,.046,footprint);
      vec2 slope=vec2(.002,.006)*cos(dot(flow,vec2(4.,12.))-t*2.1);
      slope+=vec2(-.005,.003)*sin(dot(p,vec2(-11.,7.))+t*1.8);
      slope+=wind*(.013*sin(flow.yx*vec2(22.,29.)+vec2(-3.4,3.1)*t+p*8.3)
                   +fine*(.012*cos(flow*vec2(56.,41.)+p.yx*18.-t*4.1)
                          +.006*sin(flow.yx*vec2(77.,97.)+p*33.+t*5.8)));
      #ifdef SPRING_INFLOW
      // Pressure waves spread from the two actual lower cascade landings.
      // The same wet-bed condition suppresses these when a pond is erased.
      vec2 falls=p-vec2(-1.061,-.699);
      if(dot(falls,falls)<2.89){
        vec2 left=falls+vec2(.104,.029),right=falls-vec2(.080,.016);
        vec2 reach=max(vec2(.03),vec2(length(left),length(right)));
        vec2 pulse=sin(reach*vec2(39.,45.)-t*vec2(7.2,8.3)+flow.x*2.);
        pulse*=.026*fine*(1.-smoothstep(.05,1.20,reach))*smoothstep(.012,.085,depth);
        slope+=left*(pulse.x/reach.x)+right*(pulse.y/reach.y);
      }
      #endif
      // Damped circular packets, anchored in the world even as the eye moves.
      for(int i=0;i<3;i++){
        float age=t-rings[i].z;
        if(age>=0.&&age<2.5){
          vec2 d=p-rings[i].xy;
          float r=length(d);
          float s=r-.78*age-.048;
          float wave=exp(-2.1*age-58.*s*s)*sin(51.*s);
          slope+=.12*wave*d/max(.033,r);
        }
      }
      vec3 N=normalize(vec3(slope.x,1.,slope.y));
      float grazing=1.-clamp(dot(eye,N),.0,1.);
      float F=.0204+.9796*pow(grazing,5.);
      vec2 uv=mirror.xy/max(.001,mirror.w);
      vec2 rim=min(uv,1.-uv);
      float safe=smoothstep(0.,.045,min(rim.x,rim.y));
      vec2 bend=(viewMatrix*vec4(slope.x,0.,slope.y,0.)).xy;
      bend.y+=dot(slope,eye.xz)*.86;
      vec3 canopy=texture2D(tDiffuse,clamp(uv+safe*bend*vec2(.37,.87),.002,.998)).rgb;
      // The fish and gravel draw through the transparent sheet. Estimate the
      // optical path in water and use its refracted footprint for flecks of
      // light on the floor without another full-resolution scene capture.
      vec3 ray=refract(-eye,N,.7502);
      float path=max(depth,0.)/max(.55,-ray.y);
      vec2 cell=12.*(p+ray.xz*path);
      cell+=.6*sin(cell.yx*1.4+t*.62)+.52*cos(cell*.74-t*.49);
      float caustic=abs(sin(cell.x)+cos(cell.y)+.43*cos(cell.x*1.7+cell.y));
      float lace=exp(-caustic*8.)*fine*(1.-smoothstep(.10,.33,depth));
      vec3 R=reflect(-eye,N);
      float sun=max(0.,dot(R,normalize(vec3(-.33,.34,-.89))));
      float glint=0.;
      if(sun>.945)glint=.018*pow(sun,176.)+.69*pow(sun,2340.);
      // Cross two wind directions rather than striping along world Z.
      // Attenuate short waves before their period falls below two pixels.
      float ribbon=sin(dot(flow,vec2(59.,113.))+dot(slope,vec2(54.,77.))+t*2.);
      float crest=cos(dot(p,vec2(-129.,62.))-t*3.+ribbon);
      float capillary=(.61*ribbon+.39*crest)*(1.-smoothstep(.007,.021,footprint));
      canopy*=1.+.11*capillary;
      glint*=.62+smoothstep(.26,.79,capillary);
      float veil=.067+.55*(1.-exp(-3.3*path));
      float reflected=clamp(F+.064+.092*grazing,.0,.98);
      vec3 spring=mix(vec3(.048,.084,.051),vec3(.004,.066,.061),smoothstep(.0,.31,path));
      vec3 col=canopy*reflected+spring*light*veil*(1.-reflected);
      col+=light*vec3(1.,.967,.86)*(.023*lace*smoothstep(.02,.096,depth)+glint);
      float alpha=reflected+veil*(1.-reflected);
      gl_FragColor=vec4(col/alpha,alpha*smoothstep(-.007,.008,depth));
      #include <colorspace_fragment>
    }`

  const reflect=water.onBeforeRender
  const view=new T.Matrix4(),proj=new T.Matrix4()
  let disposed=false,last=-Infinity,current=0,moving=false,next=0,oldLight
  water.onBeforeRender=function(r,s,c){
    if(disposed||c!==camera||s!==scene)return
    // The reflector texture matrix stays attached to its source camera.
    // Reproject that image between updates, then settle on a fresh sample.
    const now=performance.now()
    const same=view.equals(c.matrixWorld)&&proj.equals(c.projectionMatrix)
    const low=target.width<side
    // Bound mirror reuse by both time and displacement on slow devices.
    // The projection still follows every rendered camera pose.
    const v=view.elements,m=c.matrixWorld.elements
    const near=low&&Math.hypot(v[12]-m[12],v[13]-m[13],v[14]-m[14])<.085
      &&v[8]*m[8]+v[9]*m[9]+v[10]*m[10]>.9994
    const interval=near?180:compact?84:48
    if(oldLight===uniforms.light.value&&(same||moving&&now-last<interval))return
    const hidden=[]
    scene.traverse(o=>{
      if(o.visible&&o.userData.noReflect){hidden.push(o);o.visible=false}
    })
    try{
      reflect.call(water,r,s,c)
      view.copy(c.matrixWorld)
      proj.copy(c.projectionMatrix)
      last=now
      oldLight=uniforms.light.value
    }finally{
      for(const o of hidden)o.visible=true
    }
  }
  scene.add(water)
  return {
    update(t,inMotion=false,travelling=false){
      // Match the mirror budget to the smaller moving canvas on slow devices.
      // A resize discards the old target; always refresh, including on arrival.
      const resolution=travelling?Math.round(side*.5):side
      if(target.width!==resolution){
        target.setSize(resolution,resolution)
        oldLight=undefined
      }
      current=t
      moving=inMotion
      uniforms.clock.value=t
      uniforms.light.value=[1,.77,.18][model.hour]??1
    },
    tap(point){
      if(disposed||!point||!Number.isFinite(point.x+point.z)||model.height(point.x,point.z)>=0)return false
      rings[next].set(point.x,point.z,current)
      next=(next+1)%rings.length
      return true
    },
    dispose(){
      if(disposed)return
      disposed=true
      water.removeFromParent()
      bed.dispose()
      water.geometry.dispose()
      water.dispose()
    }
  }
}

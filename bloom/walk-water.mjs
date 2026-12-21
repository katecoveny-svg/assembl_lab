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
  const nx=Math.ceil((cols-1)/8),nz=Math.ceil((rows-1)/8)
  const sheet=new T.PlaneGeometry(width,length,nx,nz)
  // Water normals come from the wind function. Bake the texel centres
  // here rather than evaluating the same affine map for each fragment.
  sheet.deleteAttribute('normal')
  const uv=sheet.attributes.uv
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(uv.getX(i)*(cols-1)+.5)/cols,((1-uv.getY(i))*(rows-1)+.5)/rows)
  }
  // Each wet texel can affect one grid interval on either side. Test
  // both sides of a quad's diagonal against this entire bilinear support.
  // Keep shared edges intact and let the shader cut the exact shoreline.
  const faces=[],sx=nx/(cols-1),sy=nz/(rows-1)
  for(let j=0;j<nz;j++){
    const y0=Math.floor(j*(rows-1)/nz),y1=Math.ceil((j+1)*(rows-1)/nz)
    for(let i=0;i<nx;i++){
      const x0=Math.floor(i*(cols-1)/nx),x1=Math.ceil((i+1)*(cols-1)/nx)
      let first=false,second=false
      check:for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        if(data[y*cols+x]<19)continue
        const d=x*sx+y*sy-i-j-1
        if(d<=sx+sy+.0001)first=true
        if(d>=-sx-sy-.0001)second=true
        if(first&&second)break check
      }
      const a=j*(nx+1)+i,b=a+nx+1
      if(first)faces.push(a,b,a+1)
      if(second)faces.push(b,b+1,a+1)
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
  uniforms.bankColour={value:null}
  uniforms.bankDepth={value:null}
  uniforms.proximity={value:0}
  uniforms.rings={value:rings}
  uniforms.clock={value:0}
  uniforms.light={value:1}
  // Borrow the bank's existing sun camera. A dry or standalone test scene
  // needs no shadow texture, and the canopy remains its sole owner.
  uniforms.keyDirection={value:new T.Vector3(model.hour===1?-9:7,model.hour===1?4.8:8,-5).normalize()}
  scene.traverse(o=>{
    if(uniforms.lightDepth)return
    const u=o.material?.uniforms
    if(!u?.forest||!u.lightDepth?.value||!u.solar?.value)return
    uniforms.lightDepth=u.lightDepth
    uniforms.solar=u.solar
    if(u.keyDirection)uniforms.keyDirection=u.keyDirection
    material.defines.CANOPY_DEPTH=1
  })
  // The refracted sun direction is constant across the horizontal sheet.
  const sun=uniforms.keyDirection.value
  const s=.7502/Math.sqrt(1-.7502**2*(1-sun.y*sun.y))
  uniforms.sunShift={value:new T.Vector2(sun.x*s,sun.z*s)}
  material.vertexShader=`
    varying vec4 mirror;
    varying vec2 column,focal;
    varying vec3 world;
    uniform mat4 textureMatrix;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      column=uv;
      // Three's reflected camera reverses the horizontal axis.
      focal=.5*vec2(-projectionMatrix[0][0],projectionMatrix[1][1]);
      mirror=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  material.fragmentShader=`
    uniform sampler2D bankColour;
    uniform highp sampler2D bankDepth;
    uniform float proximity;
    uniform sampler2D tDiffuse,bed;
    uniform float clock,light;
    uniform vec3 keyDirection;
    uniform vec2 sunShift;
    #ifdef CANOPY_DEPTH
    uniform highp sampler2D lightDepth;
    uniform mat4 solar;
    #endif
    uniform vec3 rings[3];
    varying vec4 mirror;
    varying vec2 column,focal;
    varying vec3 world;
    float sunWindow(vec2 p){
      #ifdef CANOPY_DEPTH
      vec3 q=(solar*vec4(p.x,0.,p.y,1.)).xyz*.5+.5;
      // Interpolate four comparisons, never the depths. This keeps a
      // moving refracted footprint from jumping across leaf silhouettes.
      ivec2 size=textureSize(lightDepth,0);
      vec2 cell=q.xy*vec2(size)-.5;
      ivec2 i=clamp(ivec2(floor(cell)),ivec2(0),size-2);
      vec2 f=fract(cell);
      vec4 z=vec4(texelFetch(lightDepth,i,0).r,
                  texelFetch(lightDepth,i+ivec2(1,0),0).r,
                  texelFetch(lightDepth,i+ivec2(0,1),0).r,
                  texelFetch(lightDepth,i+ivec2(1,1),0).r);
      vec4 lit=smoothstep(q.z-.0019,q.z-.0005,z);
      vec2 edge=min(q.xy,1.-q.xy);
      return mix(1.,mix(mix(lit.x,lit.y,f.x),mix(lit.z,lit.w,f.x),f.y),
                 smoothstep(.0,.03,min(edge.x,edge.y)));
      #else
      return 1.;
      #endif
    }
    // Metres, Y up. Each component is a different wind wave. The same
    // phases drive the surface normal and the compressed light footprint.
    const vec4 kx=vec4(17.6,-38.9,35.7,-64.1);
    const vec4 kz=vec4(28.4,12.8,-51.3,-61.6);
    const vec4 amplitude=vec4(.00058,.00038,.00029,.00018);
    vec4 phaseAt(vec2 p,float t){
      vec2 q=p+.027*sin(p.yx*vec2(5.6,6.8)+vec2(-.73,.54)*t);
      return kx*q.x+kz*q.y+vec4(2.1,.6,4.8,3.1)-vec4(18.1,20.,24.75,29.54)*t;
    }
    // Jacobian of a narrow refracted sun beam at the gravel. The finite
    // solar disc limits the concentration and keeps distant glints stable.
    float focus(vec2 entry,float h,float t,vec4 a){
      vec4 curvature=-sin(phaseAt(entry,t))*a;
      vec3 H=vec3(dot(kx*kx,curvature),dot(kz*kz,curvature),dot(kx*kz,curvature));
      H*=h*.69;
      float area=(1.+H.x)*(1.+H.y)-H.z*H.z;
      return clamp(1.04*inversesqrt(.083+area*area)-1.,-.69,1.85);
    }
    void main(){
      float depth=textureLod(bed,column,0.).r*.425-.04;
      vec2 p=world.xz;
      vec2 dx=dFdx(p),dz=dFdy(p);
      float footprint=length(abs(dx)+abs(dz));
      vec4 phaseStep=max(abs(dx.x*kx+dx.y*kz),abs(dz.x*kx+dz.y*kz));
      // This is a transparent mesh without depth writes. A zero-alpha
      // fringe gives the same blend and leaves early depth tests enabled.
      if(depth<-.007){gl_FragColor=vec4(0.);return;}
      vec3 eye=normalize(cameraPosition-world);
      float t=clock;
      float breeze=.53*t;
      float shelter=smoothstep(.0,.075,depth);
      float wind=(.55+.18*sin(p.x*2.+p.y*1.2+t*.72)+.13*cos(p.y*4.-p.x-t*.81))*(.32+.68*shelter);
      vec2 flow=p+.054*sin(p.yx*vec2(3.5,5.7)+vec2(t*.73,-t*.37));
      float fine=1.-smoothstep(.008,.046,footprint);
      vec4 waves=amplitude*(1.-smoothstep(vec4(.85),vec4(2.96),phaseStep))*wind;
      vec4 derivative=cos(phaseAt(p,breeze))*waves;
      vec2 slope=-vec2(dot(kx,derivative),dot(kz,derivative));
      slope+=wind*(vec2(.004,.010)*cos(dot(flow,vec2(4.,10.))-breeze*10.2)
                 +vec2(-.009,.005)*sin(dot(p,vec2(-13.,7.))+breeze*11.9));
      // Capillary breakup only where the pixel footprint can resolve it.
      float close=1.-smoothstep(.004,.023,footprint);
      vec2 grain=flow+.17*slope;
      slope+=close*wind*(vec2(-.006,.007)*sin(dot(grain,vec2(-87.,112.))-breeze*39.)
                  +vec2(.003,.004)*cos(dot(grain,vec2(114.,136.))+breeze*43.));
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
      float incident=dot(eye,N);
      float cosine=max(incident,0.);
      // Unpolarised dielectric Fresnel for air over water, n = 1.333.
      const float eta=.7502;
      float transmitted=sqrt(1.-eta*eta*(1.-incident*incident));
      vec2 a=vec2(eta*cosine,cosine),b=vec2(transmitted,eta*transmitted);
      vec2 polar=(a-b)/(a+b);
      float F=.5*dot(polar,polar);
      vec3 R=(2.*incident)*N-eye;
      vec2 uv=mirror.xy/max(.001,mirror.w);
      vec2 rim=min(uv,1.-uv);
      float safe=smoothstep(.0,.065,min(rim.x,rim.y));
      // Perturb the outgoing direction in the actual camera projection.
      // Anchor the UV in the cached mirror while the camera travels.
      vec3 dir=mat3(viewMatrix)*(R*vec3(1.,-1.,1.));
      vec3 flatDir=mat3(viewMatrix)*(-eye);
      vec2 bend=focal*(dir.xy/max(.22,-dir.z)-flatDir.xy/max(.22,-flatDir.z));
      vec2 sampleUV=uv+bend*safe*mix(.17,.74,smoothstep(.0,.23,depth));
      vec3 canopy=textureLod(tDiffuse,clamp(sampleUV,.002,.998),0.).rgb;
      // Retain the moving fish and real bottom via the transparent layer.
      // Approximate the refracted sun and view paths at the local depth.
      vec3 ray=(eta*incident-transmitted)*N-eta*eye;
      float h=max(depth,0.);
      float path=h/transmitted;
      vec2 entry=p+ray.xz*path+sunShift*h;
      float caustic=focus(entry,h,breeze,waves)*smoothstep(.015,.10,h);
      float dapples=.58*sin(1.91*entry.x-2.4*entry.y)+.4*cos(3.4*entry.y+2.9*entry.x)
                   +.14*sin(9.7*entry.x+6.6*entry.y);
      float shaft=sunWindow(entry)*(.39+.61*smoothstep(-.67,.43,dapples));
      float noon=smoothstep(.24,.98,light);
      float lens=noon*shaft*caustic;
      float visibility=exp(-3.06*path);
      float veil=.028+.83*(1.-visibility);
      vec3 shallow=vec3(.058,.158,.128);
      vec3 pool=mix(vec3(.009,.081,.093),shallow,visibility*visibility);
      pool*=light*(.78+.42*shaft);
      // Match the reflected sky to the view of the bank at grazing angles.
      float reflection=clamp(F+.151*(1.-F)*shelter,.0,1.);
      vec3 col=canopy*reflection+pool*veil*(1.-reflection);
      col+=vec3(.073,.113,.089)*lens*(1.-reflection);
      // Recover the small moving displacement of the submerged gravel
      // from the existing close-focus buffer. Keep fauna on their live
      // layer. Reject offsets that land on emergent rocks or plants.
      if(proximity>.001&&h>.008){
        vec2 px=1./vec2(textureSize(bankColour,0));
        vec2 at=gl_FragCoord.xy*px;
        vec3 shift=mat3(viewMatrix)*((ray-refract(-eye,vec3(0.,1.,0.),eta))*path);
        vec2 projected=vec2(-focal.x,focal.y)*shift.xy/mirror.w;
        vec2 displaced=clamp(at+projected*1.65,px,1.-px);
        if(textureLod(bankDepth,displaced,0.).r>gl_FragCoord.z+.0001){
          vec3 delta=textureLod(bankColour,displaced,0.).rgb-texelFetch(bankColour,ivec2(gl_FragCoord.xy),0).rgb;
          col+=clamp(delta,vec3(-.084),vec3(.094))*(proximity*.78*(1.-reflection)*(1.-veil));
        }
      }
      // Filter the solar highlight. Energy spreads into a broader lobe at
      // a distance, with pinpoints only where ripples are resolved.
      float align=max(0.,dot(R,keyDirection));
      float glint=0.;
      if(align>.95){
        float flare=pow(align,142.)*.027;
        float micro=pow(align,mix(930.,4050.,fine))*mix(.22,1.08,fine);
        glint=(micro+flare)*sunWindow(p);
      }
      // Restore sparkle from the brightest snow and cloud in the LDR
      // backdrop only in unoccluded portions of the actual reflection.
      float sky=smoothstep(.19,.65,dot(canopy,vec3(.21,.72,.07)));
      float opening=max(0.,dot(R,normalize(vec3(.10,.375,-.86))));
      if(opening>.90&&sky>0.)glint+=(pow(opening,142.)*.088+pow(opening,mix(880.,3250.,fine))*mix(.32,1.15,fine))*sky;
      glint*=noon*shelter;
      col+=vec3(1.,.965,.87)*glint;
      float alpha=reflection+veil*(1.-reflection);
      alpha+=min(glint,.94)*(1.-alpha);
      gl_FragColor=vec4(max(vec3(.0),col/alpha),alpha*smoothstep(-.007,.009,depth));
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
    const hidden=[],reflections=[]
    scene.traverse(o=>{
      if(o.userData.reflectionOnly){reflections.push(o);o.visible=true}
      if(o.visible&&o.userData.noReflect){hidden.push(o);o.visible=false}
    })
    try{
      // On a cached frame c draws the water layer only. The reflected
      // camera always needs the opaque bank as well, even at first use.
      water.getReflectionCamera(c).layers.enableAll()
      reflect.call(water,r,s,c)
      view.copy(c.matrixWorld)
      proj.copy(c.projectionMatrix)
      last=now
      oldLight=uniforms.light.value
    }finally{
      for(const o of hidden)o.visible=true
      for(const o of reflections)o.visible=false
    }
  }
  scene.add(water)
  return {
    substrate(buffer,close){
      uniforms.proximity.value=close
      uniforms.bankColour.value=close>0?buffer.texture:null
      uniforms.bankDepth.value=close>0?buffer.depthTexture:null
    },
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

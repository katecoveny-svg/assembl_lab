// Scene-linear contact shadows for the studios. Reconstruct view positions
// from the real depth buffer so the effect follows edits, zoom and lens FOV.
// No mesh duplication and no second traversal of the model.
export const vertex=`
varying vec2 screen;
void main(){
  screen=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`
export const fragment=`
varying vec2 screen;
uniform sampler2D colourPlate, depthPlate;
uniform vec2 clipRange, inverseFocal, pixel;
#ifdef SUBJECT_FOCUS
  uniform float subjectFocus;
  uniform vec2 principal;
#endif
vec3 pointAt(vec2 p){
  float d=texture2D(depthPlate,p).r;
  float z=clipRange.x*clipRange.y/(clipRange.y-d*(clipRange.y-clipRange.x));
  vec2 ndc=p*2.-1.;
  #ifdef SUBJECT_FOCUS
    // Retain the principal point when the lens is shifted over the paint tray.
    ndc+=principal;
  #endif
  return vec3(ndc*inverseFocal,-1.)*z;
}
float signal(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){
  vec3 surface=pointAt(screen);
  float depth=-surface.z;
  vec3 centre=texture2D(colourPlate,screen).rgb;
  vec3 dx=dFdx(surface),dy=dFdy(surface);
  vec3 norm=cross(dx,dy);
  norm*=inversesqrt(max(dot(norm,norm),1.e-22));
  float metre=2.*inverseFocal.y*depth*pixel.y;
  // Guard silhouettes. Discontinuous depth gradients are usually the far
  // side of an object, rather than a surface receiving a contact shadow.
  float valid=(1.-smoothstep(3.,13.,max(abs(dx.z),abs(dy.z))/max(metre,.000001)))
    *(1.-smoothstep(11.,24.,depth));
  float radius=clamp(.055+depth*.022,.05,.31);
  float span=clamp(radius/max(metre,.00001),2.,46.);
  vec2 edge=min(screen,1.-screen)/pixel;
  valid*=smoothstep(0.,span*.6,min(edge.x,edge.y));
  float occ=0.;
  vec3 glare=vec3(0.);
  float energy=0.;
  vec2 d=vec2(.857493,.514496);
  mat2 rotateStep=mat2(-.737369,.67549,-.67549,-.737369);
  // The ocean and sky already carry analytical glints. In the Marine
  // distance pass, avoid reading a ring of neighbours at every pixel
  // beyond the range where contact shadows can be visible.
  #ifdef WATER_VIEW
  if(depth<24.){
  #endif
  for(int i=0;i<STEPS;i++){
    float t=(float(i)+.65)/float(STEPS);
    d=rotateStep*d;
    vec2 where=screen+pixel*d*(1.25+t*t*span);
    vec3 delta=pointAt(where)-surface;
    float len2=dot(delta,delta);
    float incidence=dot(norm,delta)*inversesqrt(max(len2,1.e-10));
    float within=1.-smoothstep(.015,1.,len2/(radius*radius));
    occ+=max(0.,incidence-.093)*within;
    // Restrained lens scatter only from over-range lights. Keep paint
    // colours and the legibility of displays and joinery intact.
    vec3 s=texture2D(colourPlate,screen+pixel*d*(1.6+8.*t*t)).rgb;
    float k=(1.-.72*t)*smoothstep(1.05,3.8,signal(s));
    glare+=min(s,vec3(5.))*k;
    energy+=k;
  }
  #ifdef WATER_VIEW
  }
  #endif
  float light=1.-clamp(2.1*occ*valid/float(STEPS),0.,.45);
  vec3 colour=centre*light + .065*(glare-centre*energy)/float(STEPS);
  // Subpixel smoothing when the target is single-sampled.
  #if defined(SMOOTH_EDGES)
    #ifdef INTERIOR_FILM
    // Detect diagonal railings, mullions and leaf edges in compressed
    // luminance. A single hot light must not dominate the edge direction.
    vec2 h=vec2(pixel.x,0.),v=vec2(0.,pixel.y);
    vec3 a=texture2D(colourPlate,screen-h).rgb,b=texture2D(colourPlate,screen+h).rgb;
    vec3 c=texture2D(colourPlate,screen-v).rgb,e=texture2D(colourPlate,screen+v).rgb;
    vec4 l=sqrt(max(vec4(signal(a),signal(b),signal(c),signal(e)),0.));
    float mid=sqrt(max(0.,signal(centre)));
    float lo=min(mid,min(min(l.x,l.y),min(l.z,l.w)));
    float hi=max(mid,max(max(l.x,l.y),max(l.z,l.w)));
    float contrast=hi-lo;
    if(contrast>max(.035,.105*hi)){
      vec2 g=l.xz-l.yw;
      vec2 tangent=vec2(-g.y,g.x)/max(length(g),.0001);
      vec2 stepUV=pixel*tangent;
      vec3 nearPair=(texture2D(colourPlate,screen-stepUV*.54).rgb+
                     texture2D(colourPlate,screen+stepUV*.54).rgb)*.5;
      vec3 farPair=(texture2D(colourPlate,screen-stepUV*1.52).rgb+
                    texture2D(colourPlate,screen+stepUV*1.52).rgb)*.5;
      // Reject samples beyond the local range at corners. Give fine
      // subpixel highlights a small footprint even with zero gradient.
      float y=signal(farPair);
      vec3 edgeColour=mix(nearPair,farPair,.42*step(lo*lo,y)*step(y,hi*hi));
      float isolated=smoothstep(.35,.95,abs(dot(l,vec4(.25))-mid)/contrast);
      edgeColour=mix(edgeColour,(a+b+c+e)*.25,.46*isolated);
      float strength=.78*smoothstep(.10,.46,contrast/max(hi,.001));
      colour+=clamp(edgeColour-centre,vec3(-.55),vec3(.55))*strength*light;
    }
    #else
    vec2 h=vec2(pixel.x,0.),v=vec2(0.,pixel.y);
    vec3 a=texture2D(colourPlate,screen-h).rgb,b=texture2D(colourPlate,screen+h).rgb;
    vec3 c=texture2D(colourPlate,screen-v).rgb,e=texture2D(colourPlate,screen+v).rgb;
    vec2 gradient=vec2(signal(a-b),signal(c-e));
    float amount=smoothstep(.06,.33,length(gradient)/(.15+signal(centre)));
    vec2 along=vec2(-gradient.y,gradient.x)/max(length(gradient),.00001);
    vec2 offset=along*pixel*.72;
    vec3 avg=(texture2D(colourPlate,screen-offset).rgb+texture2D(colourPlate,screen+offset).rgb)*.5;
    colour+=clamp(avg-centre,vec3(-.24),vec3(.24))*amount*.47*light;
    #endif
  #endif
  #ifdef SUBJECT_FOCUS
    // A soft disk of confusion only beyond the subject. Reject samples
    // on the near side of the silhouette to protect feathers and antennae.
    if(subjectFocus>.001&&depth>subjectFocus*1.26){
      float farField=1.-subjectFocus/max(depth,subjectFocus);
      float blur=smoothstep(.21,.79,farField);
      float radiusPx=blur*min(10.,.011/pixel.y);
      vec3 sum=colour;
      float total=1.;
      vec2 disk=vec2(.173,.985);
      for(int n=0;n<FOCUS_SAMPLES;n++){
        disk=rotateStep*disk;
        vec2 p=screen+disk*pixel*radiusPx*sqrt((float(n)+.5)/float(FOCUS_SAMPLES));
        float z=-pointAt(p).z;
        float w=smoothstep(1.19,1.52,z/subjectFocus);
        sum+=clamp(texture2D(colourPlate,p).rgb,0.,3.)*w;
        total+=w;
      }
      colour=mix(colour,sum/total,min(1.,blur*2.));
    }
  #endif
  #ifdef INTERIOR_FILM
    // Soft contrast pivot at 18% grey, bounded at both ends so white
    // plaster, chrome and shadow detail survive the output tone map.
    float lum=max(signal(colour),0.);
    float zone=lum/(lum+.18);
    colour*=1.+.48*(zone-.5)*(1.-zone);
    // Reduce colour contamination in very dark foliage and reflections.
    colour=mix(vec3(signal(colour)),colour,.83+.17*smoothstep(.0,.17,lum));
  #endif
  vec2 frame=screen*2.-1.;
  colour*=1.014-.054*dot(frame,frame);
  gl_FragColor=vec4(max(colour,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function studioLight(T,renderer,scene,camera,enable=true,portrait=null){
  const simple=()=>renderer.render(scene,camera)
  if(!enable||!renderer.extensions.has('EXT_color_buffer_float'))return simple
  const phone=portrait?.software||matchMedia('(pointer:coarse)').matches
  const gl=renderer.getContext()
  const samples=phone?0:Math.min(2,renderer.capabilities.maxSamples)
  const size=new T.Vector2()
  const uniforms={
    colourPlate:{value:null},depthPlate:{value:null},clipRange:{value:new T.Vector2()},
    inverseFocal:{value:new T.Vector2()},pixel:{value:new T.Vector2()}
  }
  const defines={STEPS:phone?8:14,SMOOTH_EDGES:1}
  if(portrait?.film)defines.INTERIOR_FILM=1
  if(portrait?.marine){
    defines.WATER_VIEW=1
    defines.STEPS=phone?6:8
  }
  if(portrait?.focus){
    uniforms.subjectFocus=portrait.focus
    uniforms.principal={value:new T.Vector2()}
    defines.SUBJECT_FOCUS=1
    defines.FOCUS_SAMPLES=phone?14:28
  }
  const screen=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,uniforms,
    defines,
    depthTest:false,depthWrite:false
  }))
  plane.frustumCulled=false
  screen.add(plane)
  let target=null,failed=false
  function release(){
    target?.dispose()
    target=null
    uniforms.colourPlate.value=uniforms.depthPlate.value=null
  }
  return function draw(){
    renderer.getDrawingBufferSize(size)
    const area=size.x*size.y
    // Preserve native pixel density and the original renderer for limited
    // hardware, very large buffers, and unsupported framebuffer formats.
    if(failed||!area||area>(phone?2400000:5400000)){if(target)release();return simple()}
    const aa=area<=1150000?samples:0
    const previous=renderer.getRenderTarget()
    try{
      if(!target||target.samples!==aa||target.width!==size.x||target.height!==size.y){
        release()
        const depthTexture=new T.DepthTexture(size.x,size.y,T.UnsignedIntType)
        target=new T.WebGLRenderTarget(size.x,size.y,{
          type:T.HalfFloatType,depthTexture,samples:aa,depthBuffer:true
        })
        uniforms.colourPlate.value=target.texture
        uniforms.depthPlate.value=depthTexture
        if(aa)delete plane.material.defines.SMOOTH_EDGES
        else plane.material.defines.SMOOTH_EDGES=1
        plane.material.needsUpdate=true
        renderer.setRenderTarget(target)
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
          throw new Error('Floating point colour buffer unavailable')
      }else renderer.setRenderTarget(target)
      const projection=camera.projectionMatrix.elements
      uniforms.inverseFocal.value.set(1/projection[0],1/projection[5])
      uniforms.principal?.value.set(projection[8],projection[9])
      uniforms.clipRange.value.set(camera.near,camera.far)
      uniforms.pixel.value.set(1/size.x,1/size.y)
      renderer.render(scene,camera)
      renderer.setRenderTarget(previous)
      renderer.render(screen,eye)
    }catch(error){
      renderer.setRenderTarget(previous)
      release()
      failed=true
      console.warn('Using direct studio lighting',error)
      simple()
    }
  }
}

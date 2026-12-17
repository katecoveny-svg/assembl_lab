// Pool caustics adapt water.glsl from shader-skills. See ./SHADER-NOTICES.txt.
// The shell, the under-water optical intersections and the volume estimate
// share one set of dimensions. The datum is the top of the surrounding deck.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const lip=.28, freeboard=.074, stoneHeight=.041
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
function dimensions({length,width,depth}){
  const count=Math.ceil(depth/.27)-1
  const run=Math.min(.28*count,.4*length),span=Math.min(1.16,width*.48)
  return {count,run,span,tread:run/count,rise:depth/(count+1)}
}

export function poolVolume(p){
  if(!p)return 0
  const {run,span}=dimensions(p)
  // Each tread occupies a prism. Their mean height is exactly half the depth.
  return (p.length*p.width-.5*run*span)*p.depth
}

// Granite flecks and small hand-laid variegated ceramic tiles. Metre-space UVs
// let the dry mesh and the refracted rays share the same joints and colours.
const ceramic=`
  uniform sampler2D mineral;
  float randCeramic(vec2 cell){
    vec3 r=fract(cell.xyx*vec3(.1031,.1030,.0973));
    r+=dot(r,r.yzx+33.33);
    return fract((r.x+r.y)*r.z);
  }
  vec3 glaze(vec2 st, float stair, float border){
    vec2 uv=st*15.;
    vec2 d=abs(fract(uv)-.5);
    vec2 fw=max(fwidth(uv),vec2(.0002));
    vec2 ink=1.-smoothstep(vec2(.478)-fw*.48,vec2(.478)+fw*.48,d);
    float keep=1.-smoothstep(.27,.9,max(fw.x,fw.y));
    float grout=mix(.918,ink.x*ink.y,keep);
    float id=randCeramic(floor(uv));
    float clusterTone=randCeramic(floor(uv*.2));
    float stone=texture2D(mineral,st*.48).g;
    vec3 tile=mix(vec3(.164,.337,.399),vec3(.269,.521,.563),mix(.45,id,keep));
    tile*=.79+.21*clusterTone+.47*stone;
    tile=mix(tile,vec3(.068,.182,.20)*(.84+.31*id),border);
    tile=mix(tile,vec3(.62,.654,.551)*(.8+stone*.61),stair);
    return mix(vec3(.49,.534,.47),tile,grout);
  }
`

// Analytic slopes avoid texture scrolling and repeated neighbour samples.
// The same short gravity waves deform the mesh and bend the optical rays.
const waves=`
  uniform float clock;
  uniform vec3 wakes[3];
  uniform vec2 aperture;
  uniform vec2 start;
  uniform float fill;
  vec3 swell(vec2 p,vec2 k,float omega,float amplitude,float phase){
    float a=dot(k,p)-clock*omega+phase;
    return vec3(sin(a),cos(a)*k)*amplitude;
  }
  vec3 waveField(vec2 p){
    vec3 v=swell(p,vec2(3.45,4.21),1.59,.0049,0.);
    v+=swell(p,vec2(-5.24,6.77),2.12,.0037,1.9);
    v+=swell(p,vec2(11.31,-3.26),2.68,.0023,2.);
    v+=swell(p,vec2(-11.2,-13.3),3.10,.0014,.3);
    v+=swell(p,vec2(6.82,19.5),3.43,.00085,4.3);
    v+=swell(p,vec2(-24.31,23.66),4.11,.00032,.85);
    v+=swell(p,vec2(-14.85,-36.17),4.43,.00019,1.18);
    for(int i=0;i<3;i++){
      float t=clock-wakes[i].z;
      if(t>=0. && t<5.){
        vec2 offset=p-wakes[i].xy;
        float r=length(offset);
        float a=r-1.24*t;
        float amp=.021*exp(-5.8*a*a-.62*t)*smoothstep(0.,.12,t);
        float dh=amp*(19.*cos(19.*a)-11.6*a*sin(19.*a));
        v+=vec3(amp*sin(19.*a),dh*offset/max(.001,r));
      }
    }
    vec2 edge=min(p-start,aperture-p+start);
    return v*mix(.42,1.,smoothstep(.0,.23,min(edge.x,edge.y)))*smoothstep(.0,.14,fill);
  }
`

// causticLace, water.glsl, shader-skills. MIT, Copyright (c) 2026 gokayfem.
const caustic=`
  float causticLace(vec2 p, float time, float footprint) {
    vec2 q=p+0.22*vec2(sin(1.7*p.y+time),cos(1.3*p.x-0.7*time));
    float f=sin(2.9*q.x+q.y)+0.80*sin(2.6*q.y-1.2*q.x);
    float width=clamp(2.0*footprint,0.015,0.30);
    // A diffuse halo either side of the focal line. Its energy varies
    // along the wave crest and vanishes as the pattern goes subpixel.
    float line=.47*(1.-smoothstep(.032,.032+width,abs(f)))+.53*exp(-28.*f*f);
    line*=.79+.33*sin(q.x+2.*q.y+.69*time)-.25*cos(q.y-1.7*q.x-time);
    return mix(line,0.085,smoothstep(0.08,0.32,footprint));
  }
`

function waterMaterial(ctx,target,metal,stairs){
  const {depth}=ctx.plan.pool, {x0,z0}=ctx.layout.pool
  const uniforms={
    ...T.UniformsUtils.clone(T.UniformsLib.lights),
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    aperture:{value:new T.Vector2(ctx.plan.pool.length,ctx.plan.pool.width)},
    stair:{value:new T.Vector3(stairs.tread,stairs.rise,stairs.span)},
    start:{value:new T.Vector2(x0,z0)},
    solar:{value:ctx.sun?.position||new T.Vector3(-26,20,12)},
    fill:{value:depth},depth:{value:depth},
    clock:{value:0}, evening:{value:0},
    mineral:{value:metal},mirror:{value:target.texture},
    reflection:{value:new T.Matrix4()},
    wakes:{value:Array.from({length:3},()=>new T.Vector3(0,0,-10))},
  }
  return new T.ShaderMaterial({
    name:'Refracted pool • mosaic, sun caustics and pavilion',
    uniforms,lights:true,fog:true,
    defines:{TREAD_COUNT:stairs.count},
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 point;
      ${waves}
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        point.y+=waveField(point.xz).x;
        vec4 mvPosition=viewMatrix*vec4(point,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>
      #include <fog_pars_fragment>
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
      #endif
      uniform vec3 solar;
      uniform sampler2D mirror;
      uniform mat4 reflection;
      uniform vec3 stair;
      uniform float evening,depth;
      varying vec3 point;
      ${waves}
      ${ceramic}
      ${caustic}
      const vec3 up=vec3(0.,1.,0.);
      const float eta=.75019;

      float shadowAt(vec3 p){
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow lamp=directionalLightShadows[0];
          vec4 q=directionalShadowMatrix[0]*vec4(p,1.);
          return getShadow(directionalShadowMap[0],lamp.shadowMapSize,lamp.shadowIntensity,lamp.shadowBias,lamp.shadowRadius,q);
        #else
          return 1.;
        #endif
      }
      vec3 faceOf(vec3 t,float d){
        if(t.y==d)return vec3(0.,1.,0.);
        if(t.x==d)return vec3(1.,0.,0.);
        return vec3(0.,0.,1.);
      }
      // Parametric slab tests in local metres. Both horizontal treads and
      // vertical risers receive light, including while the basin fills.
      float traceShell(vec3 origin,vec3 ray,out vec3 N,out float stepHit){
        vec3 farCorner=vec3(aperture.x,0.,aperture.y);
        vec3 sgn=mix(vec3(-1.),vec3(1.),step(vec3(0.),ray));
        vec3 inv=sgn/max(abs(ray),vec3(.00001));
        vec3 exitTime=(max(sgn,vec3(0.))*farCorner-origin)*inv;
        float hit=min(exitTime.x,min(exitTime.y,exitTime.z));
        N=-sgn*faceOf(exitTime,hit);
        stepHit=0.;
        if(origin.x<stair.x*float(TREAD_COUNT)+2.1*depth && origin.z<stair.z+2.1*depth){
          vec3 t0=-origin*inv;
          for(int i=0;i<TREAD_COUNT;i++){
            vec3 upper=vec3(float(i+1)*stair.x,depth-float(i+1)*stair.y,stair.z);
            vec3 t1=(upper-origin)*inv;
            vec3 lo=min(t0,t1),hi=max(t0,t1);
            float entry=max(lo.x,max(lo.y,lo.z));
            if(entry>=0.&&entry<hit&&entry<=min(hi.x,min(hi.y,hi.z))){
              N=-sgn*faceOf(lo,entry);
              stepHit=1.;
              hit=entry;
            }
          }
        }
        return max(0.,hit);
      }
      float edgeDist(vec2 p){
        vec2 d=min(p,aperture-p);
        return min(d.x,d.y);
      }
      float focusedSun(vec2 uv){
        vec2 k=uv*5.62;
        k+=.54*sin(.81*k.yx+vec2(-.27,.36)*clock)+.19*cos(1.33*k-vec2(.46,.31)*clock);
        k+=.36*vec2(sin(.62*k.x+.78*k.y),cos(.56*k.y-.71*k.x));
        float fp=max(.027,1.08*max(length(dFdx(k)),length(dFdy(k))));
        float l=causticLace(k,clock*.71,fp);
        vec2 secondary=mat2(1.04,.82,-.82,1.04)*k;
        float fine=causticLace(secondary+vec2(2.5,1.9),-.59*clock,1.325*fp);
        return 1.39*(l-.085)+.78*(fine-.085)
          +.081*sin(dot(k,vec2(.83,1.15))-.74*clock);
      }
      vec3 underWater(vec3 eyeRay,vec3 sun){
        vec3 origin=vec3(point.x-start.x,point.y+depth+${freeboard},point.z-start.y);
        vec3 N;float stepHit;
        float path=traceShell(origin,eyeRay,N,stepHit);
        vec3 q=origin+eyeRay*path;
        vec2 uv=abs(N.y)>.5?q.xz:abs(N.x)>.5?q.zy:q.xy;
        float rim=(1.-smoothstep(.108,.125,depth-q.y))*(1.-stepHit);
        vec3 tile=glaze(uv,stepHit,rim);
        float d=clamp(fill-q.y,0.,depth);
        vec3 toSun=-refract(-sun,up,eta);
        vec2 incident=q.xz+toSun.xz*(d/toSun.y);
        vec3 entry=vec3(incident.x+start.x,fill-depth-${freeboard},incident.y+start.y);
        float lit=smoothstep(.045,.168,edgeDist(incident))*shadowAt(entry);
        float ao=mix(.44,1.,smoothstep(.0,.31,abs(N.y)>.5?edgeDist(q.xz):q.y));
        float margin=abs(N.y)>.5?edgeDist(q.xz):q.y;
        if(stepHit<.5&&q.x<stair.x*float(TREAD_COUNT)+.25&&q.z<stair.z+.22){
          float endStep=max(q.x-stair.x*float(TREAD_COUNT),q.z-stair.z);
          ao*=mix(.52,1.,smoothstep(.01,.22,endStep));
        }
        ao*=mix(.77,1.,smoothstep(.02,.15,margin));
        float diffuse=max(0.,dot(N,toSun));
        float lace=focusedSun(incident)*smoothstep(.04,.63,d);
        float direct=diffuse*lit*(1.+lace)*mix(1.09,.055,evening);
        vec3 transmission=exp(-vec3(.782,.226,.184)*(path+d*.72));
        vec3 indirect=mix(vec3(.23,.31,.39),vec3(.046,.087,.142),evening)*ao;
        vec3 col=tile*(indirect+direct*vec3(1.,.92,.76))*transmission;
        col+=mix(vec3(.006,.086,.127),vec3(.002,.035,.071),evening)*(1.-transmission);
        // Recessed white luminaires spaced along the pavilion side.
        float count=clamp(floor(aperture.x/2.5+.5),2.,5.);
        float interval=aperture.x/count;
        vec3 r=vec3((fract(q.x/interval)-.5)*interval,q.y-depth+.42,q.z);
        float r2=dot(r,r);
        float hot=1.-smoothstep(.0016,.0034,r2);
        vec3 spread=vec3(.17,.81,.95)*(.156/(.10+r2)+hot*2.1)*transmission;
        return col+spread*evening*evening;
      }
      void main(){
        vec3 v=normalize(cameraPosition-point);
        vec2 slope=waveField(point.xz).yz;
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 sun=normalize(solar);
        vec3 through=underWater(refract(-v,n,eta),sun);
        // Reproject the tilted ray onto the actual water plane. Bound
        // the footprint at each edge, so the projected horizon cannot
        // sample through the underside of a coping slab.
        vec3 reflected=reflect(-v,n);
        vec3 stillRay=reflect(-v,up);
        vec2 shift=(reflected.xz/max(.06,reflected.y)-stillRay.xz/max(.06,stillRay.y))*
           (.47*max(.04,cameraPosition.y-point.y));
        vec2 border=point.xz-start;
        vec2 reach=min(vec2(.41),.76*min(border,aperture-border));
        vec2 scale=shift/max(reach,vec2(.001));
        shift*=inversesqrt(1.+dot(scale,scale));
        vec3 planePoint=vec3(point.x+shift.x,fill-depth-${freeboard},point.z+shift.y);
        vec4 proj=reflection*vec4(planePoint,1.);
        vec2 st=proj.xy/max(.01,proj.w)*.5+.5;
        vec3 sky=texture2D(mirror,clamp(st,.001,.999),.24).rgb;
        float cosI=max(dot(v,n),.0);
        float cosT=sqrt(1.-eta*eta*(1.-cosI*cosI));
        float rs=(eta*cosI-cosT)/(eta*cosI+cosT);
        float rp=(cosI-eta*cosT)/(cosI+eta*cosT);
        float fresnel=.5*(rs*rs+rp*rp);
        float sparkle=pow(max(0.,dot(reflected,sun)),1080.)*shadowAt(point);
        vec3 col=mix(through,sky,fresnel);
        col+=vec3(2.9,2.55,2.03)*sparkle*(1.-evening);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  })
}

// Project just the part of the reflected view that can reach the basin.
// Each refracted sample stays inside the water's edge. Leave a padded
// border for the rough mip levels and for vertical wave displacement.
function windowOnWater(layout,target){
  const {x0,x1,z0,z1}=layout.pool
  const corner=new T.Vector4()
  return (matrix,h)=>{
    let l=1,r=-1,b=1,t=-1,behind=0
    for(const x of [x0,x1])for(const z of [z0,z1]){
      corner.set(x,h,z,1).applyMatrix4(matrix)
      if(corner.w<.02){behind++;continue}
      const u=corner.x/corner.w,v=corner.y/corner.w
      l=Math.min(u,l);r=Math.max(u,r);b=Math.min(v,b);t=Math.max(v,t)
    }
    // A straddling quad can cover any part of the viewport.
    target.scissorTest=behind===0
    if(behind)return behind<4
    if(r< -1.06||l>1.06||t< -1.06||b>1.06)return false
    const w=target.width*.5,d=target.height*.5
    const dx=Math.ceil(w*.06)+8,dy=Math.ceil(d*.06)+8
    const a=Math.max(0,Math.floor(w*(1+l))-dx),c=Math.max(0,Math.floor(d*(1+b))-dy)
    const endX=Math.min(2*w,Math.ceil(w*(1+r))+dx),endY=Math.min(2*d,Math.ceil(d*(1+t))+dy)
    target.scissor.set(a,c,endX-a,endY-c)
    return true
  }
}

// The moving water filters away pores and fine specular detail. Share
// diffuse shaders for opaque solids in this pass alone. Animated leaves,
// glass, the sky and all custom vertex deformations keep their own shaders.
function reflectionFinish(){
  const library=new Map(),replaced=[]
  function simplify(o){
    const m=o.material,a=o.geometry?.attributes
    if(!o.isMesh||!m?.isMeshStandardMaterial||m.transparent||m.alphaTest||
      a.rootGrowth||a.growth||a.sway||a.tip||a.wind||o.customDepthMaterial)return
    let copy=library.get(m)
    if(!copy){
      copy=new T.MeshLambertMaterial({side:m.side,vertexColors:m.vertexColors,map:m.map})
      library.set(m,copy)
      // The planner can rebuild the dining setting without replacing the pool.
      const free=()=>{m.removeEventListener('dispose',free);library.delete(m);copy.dispose()}
      m.addEventListener('dispose',free)
      copy.userData.detach=()=>m.removeEventListener('dispose',free)
    }
    copy.map=m.map
    copy.color.copy(m.color)
    copy.emissive.copy(m.emissive)
    copy.emissiveIntensity=m.emissiveIntensity
    replaced.push(o,m)
    o.material=copy
  }
  return {
    use(scene){scene.traverseVisible(simplify)},
    restore(){while(replaced.length){const m=replaced.pop();replaced.pop().material=m}},
    dispose(){for(const copy of library.values()){copy.userData.detach();copy.dispose()}library.clear()}
  }
}

// A reflected camera above the same pool plane would see the underside of
// the deck. An oblique near plane removes everything below the waterline.
function planar(ctx,surface,target,uniforms){
  const coverage=windowOnWater(ctx.layout,target),finish=reflectionFinish()
  const virtual=new T.PerspectiveCamera()
  const eye=new T.Vector3(),dir=new T.Vector3(),up=new T.Vector3(),normal=new T.Vector3(0,1,0)
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
  const prev=new T.Matrix4(),projection=new T.Matrix4()
  let dirty=true,busy=false,last=-1,lastHeight=NaN,lastEvening=NaN
  function invalidate(){dirty=true}
  surface.onBeforeRender=(renderer,scene,camera)=>{
    if(busy||camera===virtual||!camera.isPerspectiveCamera||renderer.xr.isPresenting)return
    const t=uniforms.clock.value,h=surface.position.y,evening=uniforms.evening.value
    eye.setFromMatrixPosition(camera.matrixWorld)
    if(eye.y<h+.015)return
    if(!dirty&&!ctx.reduced&&lastHeight===h&&lastEvening===evening&&!renderer.shadowMap.needsUpdate&&
       prev.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix)&&t>=last&&
       t-last<(ctx.low?.32:.16))return
    prev.copy(camera.matrixWorld)
    projection.copy(camera.projectionMatrix)
    const aspect=T.MathUtils.clamp(camera.aspect,.43,2.62)
    const size=ctx.low?480:846
    target.setSize(Math.round(size*Math.min(1,aspect)),Math.round(size/Math.max(1,aspect)))
    camera.getWorldDirection(dir)
    up.setFromMatrixColumn(camera.matrixWorld,1)
    eye.y=2*h-eye.y
    virtual.position.copy(eye)
    virtual.up.copy(up.reflect(normal))
    virtual.lookAt(dir.reflect(normal).add(eye))
    virtual.near=camera.near
    virtual.far=camera.far
    virtual.layers.mask=camera.layers.mask
    virtual.updateMatrixWorld()
    virtual.projectionMatrix.copy(projection)
    uniforms.reflection.value.multiplyMatrices(projection,virtual.matrixWorldInverse)
    if(!coverage(uniforms.reflection.value,h)){dirty=true;return}
    plane.set(normal,-h+.004).applyMatrix4(virtual.matrixWorldInverse)
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
    const m=virtual.projectionMatrix.elements
    q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14])
    clip.multiplyScalar(2/clip.dot(q))
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1-.0002;m[14]=clip.w
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert()
    const previous=renderer.getRenderTarget()
    const face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    const sm=renderer.shadowMap,auto=sm.autoUpdate,needs=sm.needsUpdate
    busy=true
    try{
      sm.autoUpdate=false;sm.needsUpdate=false
      surface.visible=false
      renderer.setRenderTarget(target)
      if(!renderer.autoClear)renderer.clear()
      finish.use(scene)
      renderer.render(scene,virtual)
      dirty=false;last=t;lastEvening=evening;lastHeight=h
    }finally{
      finish.restore()
      renderer.setRenderTarget(previous,face,level)
      sm.autoUpdate=auto;sm.needsUpdate=needs
      surface.visible=true
      busy=false
    }
  }
  return {invalidate,dispose:finish.dispose}
}

// Merge pieces by trade while retaining a fine expansion joint around each
// capstone. Each piece gets UVs cut from a different part of the same slab.
function stoneBox(w,h,d,x,y,z,round=0,seed=0){
  const g=round?new RoundedBoxGeometry(w,h,d,1,round):new T.BoxGeometry(w,h,d).toNonIndexed()
  const {position:p,normal:n,uv}=g.attributes
  const hue=new Float32Array(p.count*3)
  const tone=.93+.07*(.5+.5*Math.sin(.83+seed*27.52))
  for(let i=0;i<p.count;i++){
    const wall=Math.abs(n.getY(i))<.68
    const a=wall&&Math.abs(n.getX(i))>.65?p.getZ(i)+z:p.getX(i)+x
    const b=wall?p.getY(i)+y:p.getZ(i)+z
    uv.setXY(i,.44*a+.19*seed,.44*b+.39*seed)
    hue[i*3]=hue[i*3+1]=hue[i*3+2]=tone
  }
  g.setAttribute('color',new T.BufferAttribute(hue,3))
  g.translate(x,y,z)
  return g
}

function assemble(group,parts,material,name,y){
  const geo=mergeGeometries(parts)
  for(const g of parts)g.dispose()
  const mesh=new T.Mesh(geo,material)
  mesh.name=name;mesh.position.y=y
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
  return mesh
}

export function pool(ctx){
  const {group,plan,layout,tex,renderer}=ctx
  const config=plan.pool
  if(!config)return {update(){},ripple(){},surface:null}
  const {length:L,width:W,depth:D}=config
  const {x,z,x0,x1,z0,z1}=layout.pool
  const stairs=dimensions(config)
  const base=-D-freeboard,H=-base
  const mineral=tex('concrete_wall_006.webp')
  const ceramicMaterial=new T.MeshStandardMaterial({color:0xffffff,roughness:.34,metalness:.025})
  ceramicMaterial.onBeforeCompile=shader=>{
    shader.uniforms.mineral={value:mineral}
    shader.vertexShader='varying vec3 vTile;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vTile=position;')
    shader.fragmentShader='varying vec3 vTile;\n'+ceramic+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 face=abs(normalize(cross(dFdx(vTile),dFdy(vTile))));
      vec2 uvTile=face.y>.5?vTile.xz:face.x>.5?vTile.zy:vTile.xy;
      float border=1.-smoothstep(.108,.125,${D.toFixed(5)}-vTile.y);
      diffuseColor.rgb*=glaze(uvTile,0.,border);
    `)
  }
  ceramicMaterial.customProgramCacheKey=()=>`mosaic-${D}`
  const foundation=assemble(group,[stoneBox(L+.30,.16,W+.30,x,-.08,z)],ceramicMaterial,'Cast slab',base)
  const side=assemble(group,[
    stoneBox(L+.30,H,.15,x,H*.5,z0-.075),
    stoneBox(L+.30,H,.15,x,H*.5,z1+.075),
    stoneBox(.15,H,W,x0-.075,H*.5,z),
    stoneBox(.15,H,W,x1+.075,H*.5,z),
  ],ceramicMaterial,'Glass mosaic shell',base)
  const slabColour=tex('/architecture/house/materials/Travertine009-diff.webp')
  const slabNormal=tex('/agency-home/showcase/tex/limestone-nrm.webp',1,1,true)
  const cut=new T.MeshStandardMaterial({
    map:slabColour,normalMap:slabNormal,normalScale:new T.Vector2(.34,.34),
    color:0xf7ede0,vertexColors:true,roughness:.67,metalness:0
  })
  const blocks=[]
  for(let i=0;i<stairs.count;i++){
    const h=D-(i+1)*stairs.rise
    blocks.push(stoneBox(stairs.tread,h,stairs.span,
      x0+(i+.5)*stairs.tread,h/2,z0+stairs.span/2,.007,i))
  }
  const treads=assemble(group,blocks,cut,'Corner steps',base)
  const cap=[]
  for(const side of [-1,1]){
    for(const along of [true,false]){
      const total=along?L+lip*2:W
      const count=Math.ceil(total/.78)
      const stride=total/count
      const pieces=[]
      for(let i=0;i<count;i++){
        const u=(i+.5)*stride-total*.5
        const xx=along?x+u:x+side*(L+lip)*.5
        const zz=along?z+side*(W+lip)*.5:z+u
        const w=along?stride-.003:lip
        const d=along?lip:stride-.003
        pieces.push(stoneBox(w,stoneHeight,d,xx,stoneHeight/2,zz,.0045,i))
      }
      cap.push(assemble(group,pieces,cut,'Honed limestone coping',0))
    }
  }
  const target=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,depthBuffer:true,generateMipmaps:true
  })
  target.texture.name='Pool • planar reflection'
  const material=waterMaterial(ctx,target,mineral,stairs)
  const geo=new T.PlaneGeometry(L,W,Math.ceil(L*(ctx.low?9:16)),Math.ceil(W*(ctx.low?9:16)))
  geo.rotateX(-Math.PI/2)
  const surface=new T.Mesh(geo,material)
  surface.name='Pool • touch water to ripple'
  surface.position.set(x,-freeboard,z)
  surface.receiveShadow=true
  group.add(surface)
  const u=material.uniforms
  const {invalidate,dispose:releaseMirror}=planar(ctx,surface,target,u)
  let current=0,lastBuild=-1
  function ripple(p){
    if(!p||!surface.visible)return
    u.wakes.value[current++%3].set(p.x,p.z,u.clock.value)
  }
  function update(t,build,evening){
    u.clock.value=t
    u.evening.value=evening
    if(lastBuild===build)return
    lastBuild=build
    invalidate()
    foundation.position.y=base-.32*(1-ease(0,.12,build))
    side.scale.y=Math.max(.0001,ease(.05,.42,build))
    treads.scale.y=Math.max(.0001,ease(.29,.56,build))
    cap.forEach((piece,i)=>{
      const f=ease(.38+i*.045,.565+i*.045,build)
      piece.visible=f>0
      piece.scale.y=.02+.98*f
      piece.position.y=(1-f)*.34
    })
    const level=ease(.54,1,build)
    u.fill.value=D*level
    surface.visible=level>.003
    surface.position.y=base+u.fill.value
  }
  function dispose(){
    surface.onBeforeRender=()=>{}
    releaseMirror()
    target.dispose()
  }
  update(0,1,0)
  return {surface,ripple,update,invalidate,dispose}
}

import * as T from '../lab/v3/r187/three.mjs'
import {Reflector} from './reflector.mjs'

// The terrain itself clips the waterline. Keep the fish and stone bed in
// the main depth buffer, with a second, cached view for reflected light only.
export function pond(group,renderer,scene,camera,wind,sun,compact,depth,creatures){
  const side=compact?448:768
  const sheet=new Reflector(new T.PlaneGeometry(38,38),{
    textureWidth:side,textureHeight:side,multisample:0,clipBias:.0004
  })
  if(!renderer.extensions.has('EXT_color_buffer_float'))
    sheet.getRenderTarget().texture.type=T.UnsignedByteType
  sheet.rotation.x=-Math.PI*.5
  sheet.name='Spring · surface'
  sheet.renderOrder=2
  sheet.raycast=()=>{}
  const m=sheet.material
  m.transparent=true
  m.depthWrite=false
  m.name='Spring · reflected canopy'
  m.uniforms.floorMap={value:depth}
  m.uniforms.clock=wind
  m.uniforms.key={value:sun.position}
  m.uniforms.keyColour={value:sun.color}
  m.uniforms.irradiance={value:1}
  m.vertexShader=`
    uniform mat4 textureMatrix;
    varying vec4 projected;
    varying vec3 surface;
    void main(){
      projected=textureMatrix*vec4(position,1.);
      surface=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  m.fragmentShader=`
    uniform sampler2D tDiffuse,floorMap;
    uniform vec3 key,keyColour;
    uniform float clock,irradiance;
    varying vec4 projected;
    varying vec3 surface;
    void main(){
      vec3 eye=normalize(cameraPosition-surface);
      vec3 solar=normalize(key);
      vec2 p=surface.xz;
      float px=length(fwidth(p));
      float time=clock*.74;
      // Low crosswind and shorter capillary ripples travel independently.
      // Let the fine normals vanish before they alias in the distance.
      vec2 flow=p+.038*sin(p.yx*3.7+vec2(time,-time*.76));
      vec2 a=vec2(.857,.515),b=vec2(-.49,.872);
      float gust=.48+.27*sin(dot(p,vec2(1.47,2.75))-time)
                        +.21*sin(dot(p,vec2(3.36,-1.8))+time*.57);
      vec2 ripple=.014*a*cos(dot(flow,a)*8.7-time*1.8);
      ripple+=.009*b*cos(dot(flow,b)*11.4+time*1.63);
      float detail=1.-smoothstep(.008,.053,px);
      ripple+=detail*gust*(.023*a*cos(dot(flow,a)*31.-time*3.4)
              +.015*b*cos(dot(flow,b)*43.+time*4.01)
              +.009*sin(flow.yx*vec2(73.,55.)+vec2(time*4.5,-time*5.8)));
      vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
      float facing=clamp(dot(n,eye),0.,1.);
      // Air/water interface. Small changes in slope move nearby reflected
      // foliage more than the distant canopy at the edge of the frame.
      float fresnel=.0204+.9796*pow(1.-facing,5.);
      vec2 uv=projected.xy/max(projected.w,.0001);
      vec2 edge=min(uv,1.-uv);
      float mask=smoothstep(0.,.055,min(edge.x,edge.y));
      vec2 bend=(viewMatrix*vec4(ripple.x,0.,ripple.y,0.)).xy;
      bend.y+=dot(ripple,eye.xz)*.68;
      vec2 mirrorUV=clamp(uv+mask*bend*vec2(.28,.55),.002,.998);
      vec3 canopy=texture2D(tDiffuse,mirrorUV).rgb;
      canopy=min(canopy,vec3(5.));
      float light=max(0.,dot(reflect(-eye,n),solar));
      float glint=pow(light,164.)*.12+pow(light,2150.)*2.3;

      // A shallow, gently converging patch of light. Trace the incident
      // ray to the painted gravel depth, then back toward the sun.
      vec3 ray=refract(-eye,n,.7502);
      vec3 back=-refract(-solar,vec3(0.,1.,0.),.7502);
      // Match the rotated 20 x 9 m terrain centred on z = -1.
      // A texel centre corresponds to a vertex of the painted heightfield.
      vec2 grid=vec2(textureSize(floorMap,0));
      vec2 bedUV=(p+vec2(10.,5.5))/vec2(20.,9.);
      float column=.42*texture2D(floorMap,(bedUV*(grid-1.)+.5)/grid).r;
      vec2 s=p+column*(ray.xz/max(.35,-ray.y)+back.xz/max(.35,back.y));
      s=s*8.2+.52*sin(s.yx*9.3+time)+.29*sin(s*17.3-time*.63);
      vec2 bands=sin(s+1.22*cos(s.yx*1.31+time*.82));
      float line=abs(bands.x+bands.y+.32*sin(s.x*1.98-s.y*1.36-time));
      float lace=exp(-line*8.)*detail;
      float rippleLight=sin(2.28*s.x+bands.y)*cos(1.85*s.y+bands.x);
      // Pebbles and stems catch a fine, uneven wet highlight at the edge.
      float film=(1.-smoothstep(.0,.026,column))*(.5+.5*rippleLight);
      float focus=.024*lace+.01*rippleLight;
      float keyLight=irradiance*smoothstep(.02,.41,solar.y);
      // The main render supplies the actual transmitted colours. A thin
      // turquoise veil adds more absorption along longer, grazing paths.
      float path=column/max(.55,-ray.y);
      float water=.032+.62*(1.-exp(-1.6*path));
      float alpha=fresnel+water*(1.-fresnel);
      vec3 scatter=mix(vec3(.047,.13,.08),vec3(.009,.074,.069),smoothstep(.015,.33,column))*(.23+.77*keyLight);
      vec3 colour=canopy*fresnel+scatter*water*(1.-fresnel);
      colour+=keyColour*keyLight*(glint+.046*film+(focus+.044*lace*(1.-smoothstep(.1,.38,column)))*(1.-fresnel));
      colour=max(colour,vec3(0.));
      gl_FragColor=vec4(colour/alpha,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  const reflect=sheet.onBeforeRender
  const world=new T.Matrix4(),projection=new T.Matrix4()
  let dirty=true,disposed=false,last=-Infinity
  sheet.onBeforeRender=function(r,s,c){
    if(disposed||c!==camera||s!==scene)return
    m.uniforms.irradiance.value=Math.min(1.45,Math.max(0,sun.intensity*.31))
    // Reproject the most recent planar image as the camera moves. Ripples
    // animate at the full frame rate even with a still reflection.
    const now=performance.now()
    if(!dirty&&(world.equals(c.matrixWorld)&&projection.equals(c.projectionMatrix)
        ||now-last<(compact?200:130)))return
    world.copy(c.matrixWorld);projection.copy(c.projectionMatrix)
    // A cached reflection would freeze a moving bird on the surface
    // after it has flown away. Keep the dynamic rigs in the main pass.
    const wasVisible=creatures?.visible
    if(creatures)creatures.visible=false
    try{reflect.call(this,r,s,c)}
    finally{if(creatures)creatures.visible=wasVisible}
    dirty=false
    last=now
  }
  group.add(sheet)
  return {
    invalidate(){dirty=true},
    setWet(present){sheet.visible=present},
    dispose(){
      if(disposed)return
      disposed=true
      sheet.removeFromParent()
      depth.dispose()
      sheet.geometry.dispose()
      sheet.dispose()
    }
  }
}

const {sin,cos,PI}=Math,tau=PI*2
const stoneTones=[0x78776d,0x465253,0x98826b,0x676858,0xb1aca1,0x625e53,0x75695f]
const leafTones=[0x556f2e,0x4c783b,0x688242,0x3a673e,0x607939]
function rng(seed){
  let n=(seed*69069)|0
  return ()=>((n=(Math.imul(n,1664525)+1013904223)|0)>>>0)/4294967296
}

// All coordinates in metres. A stone's y is its embedded centre, a lily's
// y is the waterline. Each support and its blossom move as one plant.
export function shallows(group,points,wind){
  const batches=[]
  function bed(name,roughness,floating){
    const positions=[],colours=[],tri=[],drift=[]
    let phase=0
    const vertex=(x,y,z,c,k)=>{
      positions.push(x,y,z)
      colours.push(c.r*k,c.g*k,c.b*k)
      if(floating)drift.push(phase)
    }
    // j runs up a pebble or outward along a petal. i walks across it.
    function patch(rows,cols,loop,point){
      const start=positions.length/3,stride=loop?cols:cols+1
      for(let j=0;j<=rows;j++)for(let i=0;i<stride;i++){
        point(j/rows,i/cols)
        if(!j||i>=cols)continue
        const a=start+(j-1)*stride+i,b=start+(j-1)*stride+(i+1)%stride
        if(loop)tri.push(a,a+stride,b,b,a+stride,b+stride)
        else tri.push(a,b,a+stride,b,b+stride,a+stride)
      }
      if(loop){
        const top=start+cols*rows
        for(let i=1;i<cols-1;i++)tri.push(start,start+i,start+i+1,top,top+i+1,top+i)
      }
    }
    function bake(){
      if(!positions.length)return
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
      if(floating)g.setAttribute('floatPhase',new T.Float32BufferAttribute(drift,1))
      g.setIndex(tri)
      g.computeVertexNormals()
      const m=new T.MeshStandardMaterial({vertexColors:true,roughness,side:T.DoubleSide})
      if(floating){
        m.customProgramCacheKey=()=> 'spring-leaf-1'
        m.onBeforeCompile=sh=>{
          sh.uniforms.springTime=wind
          sh.vertexShader='uniform float springTime; attribute float floatPhase;\n'+sh.vertexShader
            .replace('#include <begin_vertex>',`
              #include <begin_vertex>
              transformed.y+=.00082*sin(floatPhase+springTime*1.08);
              transformed.xz+=.0017*vec2(cos(floatPhase+springTime*.62),sin(floatPhase+springTime*.44));
            `)
        }
      }else{
        // The saturated band at the waterline has a sharper highlight
        // than the dry crown. Resolve mineral grains only at close range.
        m.customProgramCacheKey=()=> 'spring-stone-1'
        m.onBeforeCompile=sh=>{
          sh.vertexShader='varying vec3 gravel;\n'+sh.vertexShader
            .replace('#include <begin_vertex>',`
              #include <begin_vertex>
              gravel=(modelMatrix*vec4(transformed,1.)).xyz;
            `)
          sh.fragmentShader='varying vec3 gravel;\n'+sh.fragmentShader
            .replace('#include <color_fragment>',`
              #include <color_fragment>
              float dry=smoothstep(.006,.032,gravel.y+.004*sin(gravel.x*68.+gravel.z*35.));
              vec3 fleck=fract(floor(gravel*630.)*vec3(.193,.107,.157));
              fleck+=dot(fleck,fleck.yzx+27.3);
              float grit=fract((fleck.x+fleck.y)*fleck.z);
              float visible=1.-smoothstep(.001,.008,length(fwidth(gravel)));
              float quartz=dot(gravel,vec3(53.,92.,-47.));
              quartz+=.96*sin(dot(gravel,vec3(66.,-48.,27.)))+.23*sin(gravel.z*201.);
              float vein=1.-smoothstep(.0,.32+fwidth(quartz),abs(sin(quartz)));
              vein*=1.-smoothstep(.32,1.52,fwidth(quartz));
              diffuseColor.rgb*=(.73+.27*dry)*(1.+(grit-.5)*.64*visible+.18*vein);
            `).replace('#include <roughnessmap_fragment>',`
              #include <roughnessmap_fragment>
              roughnessFactor=mix(.27,.68,dry)+visible*.092*(grit-.5);
            `)
        }
      }
      const mesh=new T.Mesh(g,m)
      mesh.name=name
      mesh.receiveShadow=true
      mesh.castShadow=!floating
      mesh.raycast=()=>{}
      group.add(mesh)
      batches.push(mesh)
    }
    return {vertex,patch,bake,phase(a){phase=a}}
  }
  const stones=bed('Spring · washed stone',.34,false)
  const leaves=bed('Spring · lily pads',.34,true)
  const flowers=bed('Spring · water lilies',.56,true)
  for(const p of points){
    const {x,y=0,z,h}=p
    if(!(h>0))continue
    const r=rng(p.seed??(x*713+z*917)),a=tau*r(),R=h*.5
    if(p.kind==='stone'){
      const aspect=.54+.385*r(),height=R*(.32+.29*r())
      const c=new T.Color(stoneTones[Math.floor(r()*stoneTones.length)])
      const twist=tau*r(),band=r()*.6-.3,quartz=r()<.27
      const small=h<.135||points.length>550
      // Water-worn flat upper faces, worn corners and occasional quartz.
      stones.patch(small?5:8,small?8:13,true,(t,u)=>{
        const b=tau*u,lat=(t-.5)*PI
        const rad=R*Math.pow(Math.max(.008,cos(lat)),.76)*
          (1+.113*sin(3*b+twist)+.065*cos(5*b-3*t+twist))
        const dx=rad*cos(b),dz=rad*aspect*sin(b)
        const yy=y+height*(sin(lat)+.15*dx/R+.043*cos(3*b+twist)*cos(lat))
        const line=(dz+.4*dx)/R+band+.07*sin(6*dx/R)
        const tone=(.24+.74*t)*(.83+.31*r())
        stones.vertex(x+dx*cos(a)-dz*sin(a),yy,z+dx*sin(a)+dz*cos(a),c,
          tone*(quartz?1+.76*Math.exp(-line*line*60):1))
      })
      continue
    }
    if(p.kind!=='lily')continue
    const col=new T.Color(leafTones[Math.floor(r()*leafTones.length)])
    const phase=tau*r(),width=.86+.12*r(),split=.16+r()*.25
    const datum=y+.0025+r()*.0014
    leaves.phase(phase);flowers.phase(phase)
    if(p.rosette){
      // A small fan of buoyant, spoon-shaped leaves around each painted
      // stem. Vary leaf curl and spacing independently of the dry bank.
      const count=4+Math.floor(3*r())
      for(let j=0;j<count;j++){
        const theta=a+j*tau/count+.28*r()
        const dx=cos(theta),dz=sin(theta),len=R*(.69+.56*r())
        const width=len*(.34+.2*r()),rise=.0015+.009*r(),curl=r()-.5
        const tint=new T.Color(leafTones[Math.floor(r()*leafTones.length)])
        leaves.patch(4,4,false,(t,u)=>{
          const across=2*u-1
          const l=len*t*(1-.207*across*across*t)
          const w=width*(.03+.97*Math.pow(sin(t*2.51),.74))
          const off=w*(across+.23*curl*t)
          const y=datum+rise*t*t+.004*across*across*t+.003*curl*across
          leaves.vertex(x+dx*l-dz*off,y,z+dz*l+dx*off,tint,
            (.53+.57*t)*(u===.5?1.13:.98+.17*across))
        })
      }
      continue
    }
    // The radial slit stays open. The curled lobes fade to russet at the edge.
    const ribs=h<.15?8:12
    leaves.patch(5,ribs*4,false,(t,u)=>{
      const angle=u*(tau-split)+split*.5,b=a+angle
      const rib=.5+.5*cos(tau*ribs*u)
      const dist=R*(.016+.984*t)*(1-.2*Math.pow(Math.abs(2*u-1),10)
        +.032*sin(5*angle+phase)+.021*sin(11*angle))
      const up=R*(.012*t+.009*rib*t+.041*t**5*(1+.75*sin(4*angle+phase)))
      const c=t===1?col.clone().lerp(new T.Color(0x9e6635),.23):col
      leaves.vertex(x+dist*cos(b),datum+up,z+dist*sin(b)*width,c,.73+.13*rib+.21*t)
    })
    if(!(p.flower??(r()<.32&&h>.12)))continue
    const pink=p.pink??(r()<.44),fx=x+.45*R*cos(a),fz=z+.45*R*sin(a)
    const length=R*(.36+.15*r()),base=datum+.035*R
    const throat=new T.Color(0xf3bb55),ivory=new T.Color(0xfffdf1)
    const edge=new T.Color(pink?0xef6d9a:0xffe3e3)
    // Opening whorls with taller inner petals, an ochre throat and a
    // short ring of fertile stamens. No billboard faces the camera.
    for(let ring=0;ring<3;ring++){
      const count=10-ring*2
      for(let j=0;j<count;j++){
        const b=a+tau*j/count+ring*.37+.09*r()
        const l=length*(.94+.14*r())*(1-ring*.16)
        const rise=.34+.27*ring+.14*r()
        flowers.patch(5,4,false,(t,u)=>{
          const side=2*u-1
          const breadth=l*(.24+.034*ring)*Math.pow(Math.max(.018,sin(PI*t)),.74)
          const across=side*breadth
          const out=l*(.06+t*(1-.13*ring))
          const up=l*(rise*(.34*t+.66*t*t)+.31*breadth/l*side*side)
          const colour=ivory.clone().lerp(edge,t*t*(pink?.92:.7)+.07*side*side)
            .lerp(throat,.62*(1-t)**4)
          flowers.vertex(fx+out*cos(b)-across*sin(b),base+up,fz+out*sin(b)+across*cos(b),
            colour,.61+.35*t+.06*side*side)
        })
      }
    }
    for(let i=0;i<18;i++){
      const b=i*2.39996+a,rad=.16*length*Math.sqrt(i/18)
      const rise=length*(.46-.125*i/18+.058*r())
      flowers.patch(3,4,true,(t,u)=>{
        const w=length*(t===1?.012:t>.5?.041:.026)
        flowers.vertex(fx+cos(b)*rad*(.39+t)+w*cos(tau*u),base+rise*t,
          fz+sin(b)*rad*(.39+t)+w*sin(tau*u),throat,.55+.7*t)
      })
    }
  }
  stones.bake();leaves.bake();flowers.bake()
  return {dispose(){
    for(const m of batches){
      m.removeFromParent()
      m.geometry.dispose()
      m.material.dispose()
    }
    batches.length=0
  }}
}

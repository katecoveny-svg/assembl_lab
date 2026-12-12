import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {cacheMirror} from '../../../shared/garden/surface.mjs'
import {shell,section,station,strip,wing} from './model.mjs'

export const views=['Exterior','Bow','Stern','Above','Saloon','Helm']
const colours={Porcelain:0xf8f6ef,'Harbour blue':0x1c415b,Graphite:0x394451,'Sea mist':0x90b7b3,Ink:0x142336,Silver:0xbec6cc,Copper:0xad6233}
const vec=p=>new T.Vector3(...p)

function sea(camera,root,wind){
  const size=camera.aspect<1?512:1024
  const sea=new Reflector(new T.PlaneGeometry(180,180),{textureWidth:size,textureHeight:size,multisample:0,clipBias:.002})
  sea.rotation.x=-Math.PI/2
  const m=sea.material
  m.uniforms.clock={value:0}
  m.uniforms.wind={value:{Calm:.32,Breeze:1,Chop:1.65}[wind]}
  m.vertexShader='varying vec3 world;\n'+m.vertexShader.replace('vUv =','world=(modelMatrix*vec4(position,1.)).xyz; vUv =')
  m.fragmentShader=`
    varying vec3 world;
    uniform float clock,wind;
    vec2 waterSlope(vec2 p){
      vec2 s=vec2(0.);
      float phase=clock*.83;
      mat2 turn=mat2(.8,.6,-.6,.8);
      vec2 d=vec2(.66,.75);
      float a=.038;
      for(int i=0;i<9;i++){
        float w=dot(p,d)+phase+sin(dot(p,d.yx)*.63-phase*.42)*.8;
        s+=d*cos(w)*a;
        p=p*1.58+s*1.4;
        d=turn*d;
        phase=phase*1.19+4.;
        a*=.91;
      }
      return s;
    }
  `+m.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
    vec3 eye=normalize(cameraPosition-world);
    float dist=length(cameraPosition-world);
    vec2 waves=wind*(waterSlope(world.xz*1.9)+waterSlope(world.zx*3.5+77.)*.7);
    waves*=1.-.84*smoothstep(22.,70.,dist);
    vec3 normal=normalize(vec3(waves.x,1.,waves.y));
    vec2 uv=vUv.xy/vUv.w;
    vec3 reflectCol=texture2D(tDiffuse,uv+waves*vec2(.087,.26)).rgb;
    float f=.055+.92*pow(clamp(1.-dot(eye,normal),0.,1.),4.);
    vec3 colour=mix(vec3(.002,.067,.121),vec3(.004,.32,.37),smoothstep(-.15,.45,eye.y+waves.x));
    vec3 R=reflect(-eye,normal);
    float glint=pow(max(0.,dot(R,normalize(vec3(-.38,.43,-.82)))),430.);
    vec3 ocean=mix(colour,reflectCol,f)+glint*2.;
    vec4 base=vec4(mix(ocean,vec3(.72,.86,.95),smoothstep(37.,76.,dist)),1.);
  `).replace('vec4( blendOverlay( base.rgb, color ), 1.0 )','base')
  cacheMirror(sea,camera)
  root.add(sea)
  return (time,dirty)=>{
    if(dirty)sea.userData.invalidate()
    m.uniforms.clock.value=time
  }
}

export function createYacht(){
  return function draw(s,{root,scene,camera,add,finish,rod,sun,ambient,sky}){
    scene.fog.density=.009
    scene.fog.color.set(0xc4dfef)
    sun.position.set(7,11,6)
    sun.intensity=3.1
    ambient.intensity=1.43
    sky.scale.setScalar(1.03)
    const {length:L,width:B}=s
    const cabin=B*.365,stern=-.5*L
    const enamel=(color,roughness=.28)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide})
    const white=enamel(0xfffdf6),hull=enamel(colours[s.hull]),ink=enamel(0x111d27)
    const alloy=enamel(0xc7d6db,.19),stripe=enamel(colours[s.stripe]),below=enamel(0x162732)
    const trim=finish(s.trim==='Oak'?0xd3ae80:0x966649,true)
    const teak=finish(s.deck==='Teak'?0xd9ac78:0xc7c3b6,true)
    const accentScreen=new T.MeshBasicMaterial({color:0x264552})
    const cloth=finish({Oyster:0xfff9eb,Sage:0x91ab96,Marine:0x244e6b}[s.fabric])
    const glass=enamel(s.glass==='Smoke'?0x203744:0x285965,.11)
    glass.transparent=true
    glass.opacity=.76
    glass.depthWrite=false
    glass.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        outgoingLight+=mix(vec3(.006,.023,.037),vec3(.15,.28,.38),smoothstep(.02,.48,r.y))*.68;
        #include <opaque_fragment>
      `)
    }
    function patch(g,m){
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(g.points.flat(),3))
      geom.setAttribute('uv',new T.Float32BufferAttribute(g.points.flatMap(([x,y,z])=>[x/2,z*.82+y]),2))
      geom.setIndex(g.indices)
      geom.computeVertexNormals()
      return add(geom,m)
    }
    // Rounded furniture and coamings are projected onto a smaller box plus radius.
    function soft(x,y,z,w,h,d,m,r=.04){
      r=Math.min(w/2,h/2,d/2,r)
      const g=new T.BoxGeometry(w,h,d,12,8,10)
      const a=g.attributes.position,n=g.attributes.normal
      const lim=new T.Vector3(w/2-r,h/2-r,d/2-r),lo=lim.clone().negate()
      for(let i=0;i<a.count;i++){
        const p=new T.Vector3().fromBufferAttribute(a,i)
        // Concentrate bevel samples near the edge, keeping the centre planar.
        for(const axis of ['x','y','z']){
          const half=lim[axis]+r
          const t=p[axis]/half
          p[axis]=Math.abs(t)<.001?0:Math.sign(t)*(lim[axis]+r*Math.abs(t))
        }
        const c=p.clone().clamp(lo,lim)
        const v=p.sub(c).normalize()
        c.addScaledVector(v,r)
        a.setXYZ(i,c.x,c.y,c.z)
        n.setXYZ(i,v.x,v.y,v.z)
      }
      return add(g,m,x,y,z)
    }
    function line(points,r,m){
      const curve=new T.CatmullRomCurve3(points.map(vec))
      return add(new T.TubeGeometry(curve,Math.max(16,points.length*2),r,8),m)
    }
    const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
    const body=shell(s)
    for(const g of body.sides)patch(g,{below,stripe,hull}[g.finish])
    patch(body.aft,hull)
    teak.side=T.DoubleSide
    patch(body.deck,teak)
    // Plank caulking follows the sheer, clipped to the beam at each station.
    for(let j=-18;j<=18;j++){
      const z=j*.135
      let end=1
      while(end>0&&section(s,end,1,1)[2]<Math.abs(z))end-=.005
      if(Math.abs(z)>section(s,0,1,1)[2])continue
      line(path(20,t=>{const p=station(s,t*end);return [p.x,p.y+.002,z]}),.004,ink)
    }
    for(const side of [-1,1]){
      function edge(t,lift=0){
        const [x,y,z]=section(s,t,1,side)
        return [x,y+lift,z]
      }
      line(path(64,t=>edge(t,.02)),.072,white)
      line(path(64,t=>edge(t,-.09)),.028,alloy)
      for(const h of [.33,.62])line(path(46,t=>edge(.225+.775*t,h)),h>.5?.021:.011,alloy)
      for(let j=0;j<=13;j++){
        const t=.225+.77*j/13
        rod(edge(t),edge(t,.62),.018,alloy)
      }
      for(const [a,b] of [[.18,.31],[.33,.54],[.56,.7],[.72,.78]]){
        patch(strip(u=>[.44,.68].map(v=>{
          const p=section(s,a+(b-a)*u,v,side)
          p[2]+=.018*side
          return p
        }),22),ink)
      }
      const z=side*(section(s,.12,1,1)[2]+(s.open?wing.width/2:.035))
      if(s.open)soft(stern+2.55,1.42,z,wing.length,.095,wing.width,teak)
      else{
        // The folded leaf sits partly below the deck edge.
        soft(stern+2.55,1.29,z,wing.length,wing.width,.095,hull)
        soft(stern+2.55,1.88,z,wing.length,.055,.12,alloy)
        rod([stern+.96,1.89,z],[stern+4.2,1.89,z],.028,teak)
      }
      for(let k=0;k<4;k++){
        soft(stern-1.15+k*.32,.5+.24*k,side*(B*.36),.42,.24,.76,white)
        soft(stern-1.15+k*.32,.63+.24*k,side*(B*.36),.42,.035,.74,teak)
      }
    }
    soft(stern-.49,.38,0,1.83,.23,B*.87,white,.11)
    soft(stern-.49,.506,0,1.8,.038,B*.85,teak)
    soft(stern+1.15,1.58,0,2.18,.55,2.92,white,.16)
    for(let j=-1;j<=1;j++)soft(stern+1.16,1.95,j*.948,1.96,.24,.94,cloth,.1)
    soft(stern+2.21,2.1,0,.29,.74,2.84,cloth,.13).rotation.z=.16
    // A curved, raked windscreen swept between the cabin soles and roof.
    const rear=-L*.24,front=L*.244,base=1.74
    soft(0,1.59,0,L*.53,.32,cabin*2+.12,white,.14)
    soft(0,base,0,L*.51,.05,cabin*2,teak)
    function screen(t,h){
      const ang=t*Math.PI/2
      return [front-1.88*h-.92*(1-Math.cos(ang)),base+h*1.87,(cabin-.2*h)*Math.sin(ang)]
    }
    patch(strip(t=>[screen(t*2-1,0),screen(t*2-1,1)]),glass)
    for(const j of [-1,0,1])rod(screen(j,0),screen(j,1),.055,ink)
    for(const side of [-1,1]){
      const corner=h=>[rear+.52*h,base+1.87*h,side*(cabin-.2*h)]
      const sideWindow=(t,h)=>corner(h).map((v,i)=>v*(1-t)+screen(side,h)[i]*t)
      patch(strip(t=>[sideWindow(t,0),sideWindow(t,1)],10),glass)
      for(const t of [0,.38,.72])rod(sideWindow(t,0),sideWindow(t,1),t===0?.125:.049,t===0?white:ink)
      for(const h of [.015,.96])rod(corner(h),screen(side,h),.075,ink)
      rod([rear-1.2,1.52,side*1.72],[rear-.32,3.62,side*1.68],.082,alloy)
      soft(.15,1.82,side*cabin,L*.455,.16,.14,white,.067)
      // Saloon joinery, stitched seating and exterior sun pads.
      soft(-1.74,1.98,side*1.37,4.3,.44,.88,trim)
      for(let j=0;j<4;j++)soft(-3.31+j*1.05,2.28,side*1.32,1.04,.24,.91,cloth,.108)
      soft(-1.74,2.52,side*1.76,4.28,.78,.24,cloth,.11).rotation.x=side*.14
      soft(1.55,2.26,side*.84,.79,.2,.69,cloth,.09)
      soft(1.19,2.51,side*.84,.2,.74,.7,cloth,.093)
      rod([1.55,1.74,side*.84],[1.55,2.2,side*.84],.085,alloy)
      soft(2.47,2.6,side*.56,.46,.08,.92,ink).rotation.z=.55
      soft(2.44,2.65,side*.56,.394,.018,.86,accentScreen).rotation.z=.55
      soft(L*.317,1.99,side*.53,L*.119,.23,1.04,cloth,.09).rotation.z=.042
    }
    soft(-1.8,2.35,0,2.18,.09,1.09,trim)
    const porcelain=enamel(0xe6e1d3)
    const accent=finish(s.fabric==='Marine'?0xe1d7c3:0x436a7c)
    const lum=new T.MeshBasicMaterial({color:0xffeed7})
    for(const side of [-1,1]){
      for(const x of [-3.28,-.3]){
        soft(x,2.64,side*1.45,.58,.54,.23,accent,.11).rotation.set(side*.29,side*.25,.18)
      }
      soft(-1.75,2.17,side*1.32,4.22,.04,.953,white)
      if(!s.cut){
        for(const x of [-3.9,-2.3,-.7,.9,2.5]){
          add(new T.CylinderGeometry(.075,.075,.015,20),lum,x,3.505,side*1.24)
        }
        soft(-1.32,3.506,side*.91,7.21,.016,.032,lum)
      }
    }
    if(!s.cut){
      soft(-1.4,3.47,0,7.42,.11,1.71,trim)
      for(let j=-9;j<=9;j++)soft(-1.4,3.41,j*.086,7.36,.03,.074,teak,.008)
      for(const x of [-2.6,.94]){
        const light=new T.PointLight(0xffebd3,3.3,4,2)
        light.position.set(x,3.05,0)
        root.add(light)
      }
    }
    for(const x of [-2.41,-2.07]){
      add(new T.CylinderGeometry(.095,.072,.13,32),porcelain,x,2.46,.16)
      add(new T.CylinderGeometry(.082,.082,.002,32),ink,x,2.526,.16)
      add(new T.TorusGeometry(.044,.01,8,28),porcelain,x+.093,2.46,.16)
    }
    soft(-1.37,2.42,-.085,.51,.042,.34,accent).rotation.y=.26
    soft(-1.37,2.418,-.085,.50,.032,.35,white).rotation.y=.26
    for(const x of [-2.58,-1.02])rod([x,1.74,0],[x,2.34,0],.082,alloy)
    soft(2.7,2.14,0,1,.78,3.55,trim)
    soft(2.64,2.53,0,1.06,.12,3.6,ink)
    const wheel=add(new T.TorusGeometry(.224,.019,12,48),alloy,2.02,2.45,.78)
    wheel.rotation.y=Math.PI/2
    for(let i=0;i<3;i++)rod([2.02,2.45,.78],[2.02,2.45+.22*Math.sin(i*2.094),.78+.22*Math.cos(i*2.094)],.015,alloy)
    rod([2.02,2.45,.78],[2.34,2.45,.78],.055,ink)
    if(!s.cut){
      soft(-1.45,3.63,0,L*.488,.24,B*.775,white,.117)
      soft(-1.45,3.78,0,L*.414,.105,B*.64,ink,.05)
      soft(-.65,3.89,0,5.4,.18,3.22,white,.086)
      soft(-.12,3.99,0,3.55,.045,2.55,glass)
      for(const side of [-1,1]){
        rod([-2.66,3.9,side*.9],[-1.84,4.7,side*.52],.078,ink)
        rod([-1.85,4.66,side*.48],[-2.19,5.8,side*.48],.018,alloy)
        add(new T.SphereGeometry(.27,36,24),white,-2.53,4.18,side*1.08)
      }
      soft(-1.85,4.7,0,.46,.1,1.68,ink)
      add(new T.CylinderGeometry(.36,.4,.19,48),white,-1.84,4.85,0)
      rod([-1.85,4.8,0],[-1.85,5.36,0],.041,alloy)
      soft(-1.85,5.36,0,.19,.103,1.92,white)
    }
    // Low, distant headlands. No live position or weather is implied.
    for(let j=0;j<3;j++){
      const m=enamel([0x75969c,0x8ba8ad,0x527575][j])
      patch(strip(t=>{
        const a=(t-.5)*1.71+j*2.18-.32
        const h=Math.sin(t*Math.PI)**1.3*(2.4+Math.sin(13*t+j)+.29*Math.sin(t*49)+.11*Math.cos(t*172))
        return [-1,h].map(y=>[Math.sin(a)*54,y,-Math.cos(a)*54])
      },320),m).castShadow=false
    }
    const animate=sea(camera,root,s.sea)
    return {animate,positions(label,aspect){
      const zoom=Math.max(1,1.56/aspect),k=L/20.4
      const q=zoom*k
      const phone=aspect<1
      switch(label){
        case 'Bow':return [[L*.65,3.45,1.15],[1,2.26,0],phone?69:50]
        case 'Stern':return [[stern-7.75*zoom,4.26*zoom,4.2],[stern+3,2,0],49]
        case 'Above':return phone?[[-1,25*k,0],[0,0,0],57]:[[0,16*q,2],[0,0,0],54]
        case 'Saloon':return [[rear-.81,3.08,.27],[-1.34,2.53,0],phone?82:64]
        case 'Helm':return [[1.38,3.19,.54],[2.55,2.6,.6],74]
        default:return phone?[[23*k,8.5,8.65*k],[2,1.66,0],54]:[[15.1*q,6.25*q,15.15*q],[.6,1.72,0],37]
      }
    }}
  }
}

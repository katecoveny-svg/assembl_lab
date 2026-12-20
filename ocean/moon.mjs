// A local moon jelly. Bell dimensions, tissue colours and motion are an
// illustration. Identification cues follow NIWA's Jiggling Jellyfish, p. 13.
// All surfaces are built here. No sprites, films or imported characters.
export const moon={
  id:'aurelia',name:'Moon jelly',local:'',latin:'Aurelia sp.',colour:'#ecced7',length:.32,
  note:'Look through the clear bell for four mauve horseshoes. Short tentacles fringe the edge. Four folded oral arms hang below.',
  detail:'Turn the bell towards you. Follow the canals from the centre to the scalloped rim.',
  url:'https://webstatic.niwa.co.nz/static/web/MarineIdentificationGuidesandFactSheets/JigglingJellyfishApr2019-Ver1-NIWA.pdf#page=13'
}

const vertex=`
  attribute vec3 tissue;
  varying vec3 P,world,misc;
  varying vec2 tex;
  uniform float elapsed,current,drive;
  uniform float pulse;
  void main(){
    vec3 p=position;
    float t=elapsed;
    float f=pulse;
    float a=atan(p.z,p.x+.00001);
    float r=length(p.xz)*2.;
    float q=uv.y;
    float lift=max(0.,-p.y);
    // The crown leads the bell margin. A short power stroke draws the
    // fringe in. On relaxation the tissue and oral arms follow with delay.
    float contract=pow(.5+.5*sin(f-r*1.06-lift*2.7+.14*sin(8.*a)),2.16);
    float wave=sin(a*4.+t*1.73-3.*r);
    p.y+=.017*wave*r*r+.013*sin(16.*a-f)*r*r*r*r;
    p.xz*=1.+.024*sin(a*5.-t*.76)*r*r;
    float phase=sin(f*.5+2.*a);
    if(tissue.x<2.5){
      p.xz*=1.-(.012+.239*r*r)*contract;
      p.y+=.055*contract*(1.-r)-.093*r*r*contract+.008*phase*r*r;
    }else if(tissue.x<3.5){
      p.xz*=1.-.241*contract;
      p.y-=.092*contract-.008*phase;
      p.x+=q*q*(.024*sin(t*3.+a*3.)-.035*current);
      p.z+=q*q*.026*cos(4.*a+t*2.);
    }else{
      float lag=f-q*3.6-tissue.z;
      p.xz*=1.+.065*sin(lag*1.6);
      p.x+=q*q*(.105*sin(t*1.96-q*5.+tissue.z)-.093*current-.043*drive);
      p.z+=q*q*.093*cos(t*1.91-q*4.+tissue.z);
      p.y+=.034*cos(lag)+.021*sin(11.*q+t*2.8+tissue.z)*q;
    }
    world=(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    P=p;tex=uv;misc=tissue;
  }`
const fragment=`
  varying vec3 P,world,misc;
  varying vec2 tex;
  uniform sampler2D behind,occlusion;
  uniform vec2 viewport;
  uniform vec3 sun;
  uniform float daylight,elapsed,pulse,luminescence;
  float sat(float t){return clamp(t,0.,1.);}
  float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.103,.193,.0977));q+=dot(q,q.zxy+33.3);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 f=fract(p),q=floor(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(q),hash(q+vec2(1.,0.)),f.x),mix(hash(q+vec2(0.,1.)),hash(q+1.),f.x),f.y);
  }
  float thread(float d,float size){return 1.-smoothstep(size,size+max(.00001,fwidth(d)),abs(d));}
  void main(){
    vec2 uv=gl_FragCoord.xy/viewport;
    vec3 dx=dFdx(world),dy=dFdy(world);
    vec3 normal=normalize(cross(dx,dy)+1.e-16);
    vec3 view=normalize(cameraPosition-world);
    float kind=misc.x;
    float q=tex.y;
    float a=tex.x*6.283185;
    float t=elapsed;
    float ice=noise(P.xz*103.+P.y*51.);
    float mote=noise(P.xy*182.+P.z*119.);
    float fold=noise(P.xz*18.+P.y*22.);
    normal=normalize(normal+vec3(.042*(fold-.5),.018*(ice-.5),.028*(mote-.5)));
    float rim=pow(1.-abs(dot(view,normal)),2.4);
    float glint=sat(dot(normal,normalize(view+sun)));
    float caustic=pow(.5+.5*sin(36.*world.x+float(12.)*world.z+2.2*fold+.8*sin(46.*world.z+t*1.02)-t*1.4),4.);
    float light=(.62+.34*abs(dot(normal,sun))+.24*caustic)*daylight;
    vec3 milk=mix(vec3(.53,.76,.855),vec3(1.,.916,.825),.68*ice+.28*fold);
    vec3 col=milk;
    float alpha=.5;
    // A travelling crest of light follows the contraction down the bell.
    float crest=.5+.5*cos(pulse-q*4.8+.26*sin(5.*a));
    float fire=luminescence*(.52+.62*crest);
    vec3 glow=mix(vec3(.072,.943,1.),vec3(.42,.32,1.),.5+.45*sin(a*3.+q*4.-elapsed*.48));
    if(kind<1.5){
      // The mesoglea scatters along radial canals, branching on the way
      // to the rim. Transparent areas refract the *current* school and reef.
      float edge=smoothstep(.93,.998,q);
      float vein=a*1.27323954+.13*sin(5.*q+3.*a)+.035*sin(8.*a+q*21.);
      float branch=smoothstep(.36,.85,q);
      float canal=thread(fract(vein+.5)-.5,.007);
      float lumen=abs(fract(vein+.5)-.5)-branch*.237;
      canal+=.59*thread(lumen,.0045)*branch;
      float tip=abs(lumen)-smoothstep(.63,.96,q)*.119;
      canal+=.38*thread(tip,.0035)*smoothstep(.63,.82,q);
      canal*=smoothstep(.12,.36,q);
      float spokes=.5+.5*sin(113.*a+q*9.+3.1*fold);
      float fibre=pow(spokes,5.)*smoothstep(.67,.98,q);
      float band=thread(q-.973,.006)+.64*thread(q-.929,.002);
      float spec=pow(glint,57.)*.84+pow(glint,8.)*.36;
      float spots=smoothstep(.76,.92,mote)*smoothstep(.39,.66,ice);
      vec2 shift=(mat3(viewMatrix)*normal).xy*vec2(viewport.y/viewport.x,1.);
      vec2 lookup=uv+shift*(.012+.012*fold)+.0016*(ice-.5);
      vec3 refractColour=texture2D(behind,lookup).rgb;
      refractColour.r=texture2D(behind,lookup+shift*.0014).r;
      refractColour.b=texture2D(behind,lookup-shift*.0014).b;
      float shine=.07+.42*rim+.57*spec+.21*caustic+.27*edge+.26*canal+.22*fibre+.18*band+.28*spots;
      col=mix(refractColour,milk*light,sat(shine))+
        vec3(1.,.95,.86)*(.8*spec+.18*rim+.27*spots+.151*band)*daylight;
      alpha=sat(.26+.4*rim+.48*spec+.26*canal+.21*edge+.22*band+.2*spots+.22*fibre);
      col=mix(col,refractColour*vec3(.59,.91,1.)+.22*milk,.28*luminescence);
      col+=fire*glow*(.125+.49*rim+1.32*canal+1.06*band+.52*fibre+.53*edge+.49*spots);
      alpha+=fire*(.12*rim+.2*band+.26*canal);
      if(kind<.5)alpha*=.54;
    }else if(kind<2.5){
      // Four horseshoes under the exumbrella, double folded and translucent.
      float foldLines=.78+.21*sin(q*209.+sin(a*3.)*2.);
      col=mix(vec3(.555,.253,.413),vec3(1.,.784,.772),sat(.19+.59*foldLines+.51*rim+.12*ice));
      col=mix(col,vec3(.54,.52,.93)+vec3(.35,.34,.18)*foldLines+.22*glow*crest,.81*luminescence);
      alpha=.56+.27*rim;
    }else if(kind<3.5){
      col=mix(vec3(.63,.426,.47),milk,.73+.24*cos(q*8.+misc.z));
      col+=glow*fire*(.45+.7*q);
      alpha=(.68-.5*q)*(.68+.32*ice)+.12*fire;
    }else{
      float lace=smoothstep(.08,.5,abs(tex.x-.5));
      float grain=smoothstep(.26,.83,mote);
      float line=pow(.5+.5*cos(tex.x*47.+q*22.+sin(q*33.)),4.);
      col=mix(vec3(.39,.51,.61),vec3(.98,.876,.775),sat(.17+.38*lace+.23*rim+.3*grain+.13*line));
      col+=.18*milk*pow(glint,11.)+glow*fire*(.17+.54*lace+.29*line);
      alpha=(.18+.28*rim+.25*lace+.18*grain+.12*line)*(1.-.72*smoothstep(.82,1.,q));
    }
    if(texture2D(occlusion,uv).r+1.e-6<gl_FragCoord.z)discard;
    float fog=exp(-max(0.,length(cameraPosition-world)-.52)*.68);
    gl_FragColor=vec4(col*(kind<1.5?1.:light),sat(alpha*fog));
  }`

export function jelly(T,shared,compact,wide=false){
  const scene=new T.Scene(),root=new T.Group()
  scene.add(root)
  const {sin,cos,PI,sqrt,pow}=Math,TAU=PI*2
  const uniforms={luminescence:{value:0},...shared,behind:{value:null},occlusion:{value:null},viewport:{value:new T.Vector2()},
    drive:{value:0},pulse:{value:0}}
  const surface=(side=T.DoubleSide)=>new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,uniforms,
    transparent:true,depthTest:false,depthWrite:false,side,forceSinglePass:true
  })
  let pos=[],uv=[],kinds=[],index=[]
  function grid(n,m,kind,seed,sample){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const k=pos.length/3,u=i/n,v=j/m
      pos.push(...sample(u,v));uv.push(u,v);kinds.push(kind,0,seed)
      if(i*j)index.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  function finish(order,side){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('tissue',new T.Float32BufferAttribute(kinds,3))
    geo.setIndex(index)
    const mesh=new T.Mesh(geo,surface(side))
    mesh.renderOrder=order;mesh.frustumCulled=false
    root.add(mesh);pos=[];uv=[];kinds=[];index=[]
    return mesh
  }
  const nx=wide?64:compact?80:160,ny=wide?12:compact?18:34
  function bell(u,v){
    const a=u*TAU,b=v*1.565,lobe=cos(a*16)
    const r=.5*sin(b)*(1.+.027*pow(v,6)*lobe+.012*sin(7*a)*v*v)
    return [r*cos(a),.251*cos(b)+.018*lobe*pow(v,4)+.006*sin(4*a)*v-.027,r*sin(a)]
  }
  // Interior bell surface faces away from the lens. Render tissues between
  // the two shells, without sorting individual glints in screen space.
  grid(nx,ny,0,0,bell)
  finish(1,T.BackSide)
  for(let i=0;i<4;i++){
    const a=i*PI*.5+.38
    grid(wide?6:10,wide?20:compact?35:78,2,a,(u,v)=>{
      const phi=v*4.85-2.425
      const r=.09+.024*cos(u*TAU)+.003*sin(v*78.)
      const x=.175+r*cos(phi),z=1.13*r*sin(phi)
      return [x*cos(a)-z*sin(a),.156+.016*sin(u*TAU)-.115*(x-.15)+.003*cos(v*59),x*sin(a)+z*cos(a)]
    })
  }
  finish(3)
  for(let i=0;i<4;i++){
    const phi=i*PI*.5+.48
    for(let j=0;j<2;j++)grid(wide?4:compact?6:12,wide?23:compact?36:68,4,phi,(u,v)=>{
      const d=u*2-1,theta=phi+sin(v*4.3+phi)*.58+2.75*v+j*.93
      const size=(.67+.33*sin(v*PI))*(1.-.75*v**7)
      const spread=(.055+.042*v)*size*d
      const frill=d*d*sin(v*61+phi+j*3.4+1.4*d)
      const arc=.044+.088*v+.04*sin(v*10+phi)*v+.023*frill
      const reach=(.52+.043*sin(phi*4.7))*(.91+j*.11)
      return [cos(phi)*arc+cos(theta)*spread,.155-v*reach+.021*frill,sin(phi)*arc+sin(theta)*spread]
    })
  }
  finish(2)
  const count=wide?68:compact?106:212
  for(let i=0;i<count;i++){
    const a=i/count*TAU,base=bell(i/count,1),l=.077+.08*(.5+.5*cos(14.46*i))+.029*sin(i*5.2)
    grid(1,wide?4:compact?5:8,3,a,(u,v)=>{
      const w=(u-.5)*.004*(1.-v*.58)
      const r=.019*sin(v*3.4)+.007*v*sin(8*v+13*a)
      return [base[0]+cos(a)*r+w*sin(a),base[1]-l*v,base[2]+sin(a)*r-w*cos(a)]
    })
  }
  finish(4)
  grid(nx,ny,1,0,bell)
  finish(5,T.FrontSide)
  const pick=new T.Mesh(new T.SphereGeometry(.48,24,18),new T.MeshBasicMaterial())
  pick.scale.y=.51
  pick.position.y=.045
  const axis=new T.Vector3()
  function pose(animal,clock,swimming){
    uniforms.pulse.value=animal.phase
    uniforms.drive.value=swimming?1:0
    root.scale.setScalar(animal.size)
    root.position.set(...animal.pos)
    const dx=animal.vel[0],dz=animal.vel[2]
    root.rotation.set(.42+Math.sin(clock*.73)*.22+dz*.89,clock*.12,
      -.27-.13*Math.cos(clock*.67)-dx*.95,'ZXY')
    root.updateMatrixWorld()
    pick.matrixWorld.makeScale(1,.51,1).setPosition(axis.set(0,.045,0)).premultiply(root.matrixWorld)
  }
  function draw(renderer,camera,target,resolution){
    uniforms.behind.value=target.texture;uniforms.occlusion.value=target.depthTexture
    uniforms.viewport.value.copy(resolution)
    const old=renderer.autoClear
    try{renderer.autoClear=false;renderer.render(scene,camera)}
    finally{renderer.autoClear=old}
  }
  return {root,pose,draw,pick}
}

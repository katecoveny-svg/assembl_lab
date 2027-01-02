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
  varying vec3 P,N,world,misc;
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
    float contract=pow(.5+.5*sin(f-r*1.06-lift*2.7+.14*sin(8.*a)*min(1.,r*3.)),2.16);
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
    N=mat3(modelMatrix)*normal;
    P=p;tex=uv;misc=tissue;
  }`
const fragment=`
  varying vec3 P,N,world,misc;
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
  // A line thinner than a point of the screen gets fainter. It never dots.
  // step_ is how far the pattern moves in one point, before it is wrapped.
  float thread(float d,float size,float step_){
    float w=max(.00001,step_),s=max(size,.7*w);
    return (1.-smoothstep(s-.5*w,s+w,abs(d)))*sat(.25+size/w);
  }
  void main(){
    vec2 uv=gl_FragCoord.xy/viewport;
    // Which way the tissue faces is carried from the shape itself. Worked out
    // triangle by triangle, a thin fold looks like broken glass.
    vec3 view=normalize(cameraPosition-world);
    vec3 normal=normalize(N+1.e-16);
    normal*=dot(normal,view)<0.?-1.:1.;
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
      float across=fwidth(vein);
      float canal=thread(fract(vein+.5)-.5,.007,across);
      float lumen=abs(fract(vein+.5)-.5)-branch*.237;
      canal+=.59*thread(lumen,.0045,across)*branch;
      float tip=abs(lumen)-smoothstep(.63,.96,q)*.119;
      canal+=.38*thread(tip,.0035,across)*smoothstep(.63,.82,q);
      canal*=smoothstep(.12,.36,q);
      float spokes=.5+.5*sin(113.*a+q*9.+3.1*fold);
      float fibre=pow(spokes,5.)*smoothstep(.67,.98,q);
      float band=thread(q-.973,.006,fwidth(q))+.64*thread(q-.929,.002,fwidth(q));
      float spec=pow(glint,57.)*.84+pow(glint,8.)*.36;
      float spots=.34*smoothstep(.7,.95,mote)*smoothstep(.39,.75,ice);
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
      float pleat=q*209.+sin(a*3.)*2.,fine=1.-smoothstep(.6,2.2,fwidth(pleat));
      float foldLines=.78+.21*sin(pleat)*fine;
      col=mix(vec3(.5,.2,.37),vec3(.98,.74,.76),sat(.02+.5*foldLines+.62*pow(1.-abs(dot(view,normal)),1.3)+.12*ice));
      col=mix(col,vec3(.54,.52,.93)+vec3(.35,.34,.18)*foldLines+.22*glow*crest,.81*luminescence);
      alpha=(.3+.5*pow(1.-abs(dot(view,normal)),1.3)+.1*(foldLines-.78)+.1*ice)*smoothstep(0.,.05,q)*smoothstep(1.,.95,q);
    }else if(kind<3.5){
      col=mix(vec3(.63,.426,.47),milk,.73+.24*cos(q*8.+misc.z));
      col+=glow*fire*(.45+.7*q);
      alpha=(.68-.5*q)*(.68+.32*ice)+.12*fire;
    }else{
      // An oral arm: a clear ribbon folded along its rib, its two edges
      // ruffled, thickened and fringed. Seen edge on there is more of it.
      float out_=abs(tex.x*2.-1.);
      float turn=pow(1.-abs(dot(view,normal)),1.6);
      float rib=exp(-out_*out_*46.)*(1.-.6*q);
      float hem=smoothstep(.8,.97,out_);
      float comb=q*760.+misc.z*9.,seen=1.-smoothstep(.7,2.4,fwidth(comb));
      float fringe=mix(.6,pow(.5+.5*sin(comb),2.),seen);
      float threads=q*24.+out_*15.,clear=1.-smoothstep(.7,2.4,fwidth(threads));
      float canals=pow(.5+.5*cos(threads),9.)*clear*(1.-hem)*smoothstep(.08,.3,out_);
      float eggs=smoothstep(.74,.95,mote)*smoothstep(.45,.9,out_);
      col=mix(vec3(.62,.72,.79),vec3(1.,.925,.865),sat(.3+.5*turn+.42*hem+.3*rib+.2*fold));
      col=mix(col,vec3(.9,.66,.66),.26*eggs+.16*rib);
      col+=.3*milk*pow(glint,24.)+glow*fire*(.14+.5*hem+.3*turn+.2*canals);
      alpha=(.085+.4*turn+.3*hem*(.45+.55*fringe)+.26*rib+.1*canals+.16*eggs)*(1.-smoothstep(.86,1.,q))*smoothstep(0.,.05,q);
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
  let pos=[],uv=[],kinds=[],index=[],face=[]
  // How the surface faces at a point: how it changes a little either way.
  function facing(sample,u,v,n,m){
    const e=.3/n,f=.3/m,at=(a,b)=>sample(a,Math.min(1,Math.max(0,b)))
    const a=at(u+e,v),b=at(u-e,v),c=at(u,v+f),d=at(u,v-f)
    const x=a.map((w,i)=>w-b[i]),y=c.map((w,i)=>w-d[i])
    const o=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],l=Math.hypot(...o)
    return l>1e-14?o.map(w=>w/l):[0,1,0]
  }
  function grid(n,m,kind,seed,sample){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const k=pos.length/3,u=i/n,v=j/m
      pos.push(...sample(u,v));face.push(...facing(sample,u,v,n,m));uv.push(u,v);kinds.push(kind,0,seed)
      if(i*j)index.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  function finish(order,side){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(face,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('tissue',new T.Float32BufferAttribute(kinds,3))
    geo.setIndex(index)
    const mesh=new T.Mesh(geo,surface(side))
    mesh.renderOrder=order;mesh.frustumCulled=false
    root.add(mesh);pos=[];uv=[];kinds=[];index=[];face=[]
    return mesh
  }
  const nx=wide?80:compact?224:288,ny=wide?14:compact?22:40
  function bell(u,v){
    const a=u*TAU,b=v*1.565,lobe=cos(a*16)
    const r=.5*sin(b)*(1.+.027*pow(v,6)*lobe+.012*sin(7*a)*v*v)
    return [r*cos(a),.251*cos(b)+.018*lobe*pow(v,4)+.006*sin(4*a)*v*v-.027,r*sin(a)]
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
  // Four arms. Each is a ribbon that hangs from the mouth, folded along its
  // rib. Its edges are longer than its rib, so they have to ruffle.
  const waves=wide?5:compact?7.5:8.5
  for(let i=0;i<4;i++){
    const phi=i*PI*.5+.48,ex=cos(phi),ez=sin(phi)
    for(let j=0;j<(wide?1:2);j++){
      const wider=j?.56:1,way=phi+j*1.9
      grid(wide?6:compact?12:20,wide?40:compact?104:176,4,way,(u,v)=>{
        const d=u*2-1,o=Math.abs(d),side=d<0?-1:1
        const turn=(j?.9:0)+.75*sin(v*2.6+phi)+.5*v
        // across the ribbon, and out of its face
        const ax=-ez*cos(turn)+ex*sin(turn),az=ex*cos(turn)+ez*sin(turn)
        const fx=ez*sin(turn)+ex*cos(turn),fz=-ex*sin(turn)+ez*cos(turn)
        const w=wider*(.016+.062*pow(sin(PI*pow(Math.min(1,v*.97+.03),.62)),.8))*(1-.45*v)
        const shut=.95-.5*v
        const swell=pow(o,1.5)*w*(.36+.12*sin(v*19+way*3+side))*Math.min(1,v*3.4)
        const beat=v*TAU*waves*(j?1.27:1)+way+side*1.1+.9*sin(v*13+way+side*2)
        const ruffle=swell*(sin(beat)+.3*sin(beat*1.73+way)),curl=swell*.24*cos(beat)
        const rib=.022+.1*v*v+.045*v+.02*sin(v*5+phi)*v
        const reach=(.5+.045*sin(phi*4.7))*(1-.12*j)
        const across=d*w*cos(shut)+side*curl,outward=o*w*sin(shut)+ruffle
        return [ex*rib+ax*across+fx*outward,.15-v*reach+.16*ruffle,ez*rib+az*across+fz*outward]
      })
    }
  }
  finish(2)
  const count=wide?68:compact?106:212
  for(let i=0;i<count;i++){
    const a=i/count*TAU,base=bell(i/count,1),l=.077+.08*(.5+.5*cos(14.46*i))+.029*sin(i*5.2)
    grid(1,wide?5:compact?14:22,3,a,(u,v)=>{
      const w=(u-.5)*.0034*(1.-v*.72)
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

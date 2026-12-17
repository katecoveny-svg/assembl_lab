// A small benthic community for an illustrative northern NZ rocky reef.
// Holdfasts follow the triangulated rock. Dynamic patches grow from the
// same fixed attachment as time passes. All vertices share a single draw.
import {waterLight} from './skin.mjs?v=tidelight3'
const vertex=`
  attribute vec3 bio;
  attribute vec4 root;
  varying vec3 P,N,M;
  varying vec2 st;
  uniform float elapsed,depthShift,current,canopy;
  uniform vec4 bed;
  void main(){
    vec3 delta=position-root.xyz;
    float extent=root.w<.5?1.:root.w<1.5?bed.x:root.w<2.5?bed.y:root.w<3.5?bed.z:bed.w;
    if(bio.x<1.5){
      float flow=elapsed*.88+root.z*.75+.29*position.z+root.x*1.18;
      float reach=smoothstep(.0,.53,length(delta));
      float vel=sin(flow)+.27*sin(flow*2.66+position.z*5.);
      delta.x+=current*(.081+.074*vel)*reach;
      delta.z+=current*.043*cos(flow*.9)*reach;
      delta.y+=.027*sin(3.*flow+delta.z*3.)*reach;
      if(bio.x<.5){
        // Ease a whole tuft down together as the camera moves through
        // the canopy. Keep the holdfast attached instead of cutting a
        // hard-edged tunnel out of the middle of a blade.
        vec3 observer=cameraPosition+vec3(0.,depthShift,0.);
        float clear=smoothstep(.48,1.34,distance(root.xyz,observer));
        delta*=(.876+.245*canopy)*mix(.14,1.,clear);
      }
    }
    P=root.xyz+delta*extent;
    P.y-=depthShift;
    M=bio;N=normal;st=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const fragment=waterLight+`
  varying vec3 P,N,M;
  varying vec2 st;
  uniform vec3 sightline;
  uniform float canopy;
  void main(){
    vec3 toEye=cameraPosition-P;
    float range=length(toEye);
    vec3 V=toEye/max(.001,range);
    vec3 axis=sightline-cameraPosition;
    vec3 normal=normalize(N+vec3(1.e-6));
    if(dot(normal,V)<0.)normal=-normal;
    float along=-dot(axis,toEye)/max(.0001,dot(axis,axis));
    float cut=min(1.,length(axis)*1.37);
    if(M.x<1.5&&along<.98&&along>.0&&length(toEye+axis*along)<cut*(.055+.139*along))discard;
    float sunFace=abs(dot(normal,reefSun()));
    float light=windowLight(P);
    float flash=ripple(P);
    float spec=pow(sat(abs(dot(normal,normalize(V+sun)))),26.);
    vec2 p=P.xz+vec2(P.y,-P.y)*.73;
    // Suppress swimming subpixel flecks on distant algae and sponge.
    float resolved=1.-smoothstep(.48,1.5,length(fwidth(p))*217.);
    float salt=.5;
    if(resolved>.0)salt=mix(.5,noise(p*217.),resolved);
    float scatter=noise(p*42.);
    float gold=M.y;
    float occlusion=clamp(M.z,.11,1.);
    vec3 col;
    if(M.x<.5){
      // Kelp laminae. Uneven rims and the grain radiate from the stipe.
      float edge=abs(st.x-.5)*2.;
      float rib=abs(st.x-.5);
      float margin=noise(vec2(st.y*113.+gold,12.*st.x+gold));
      if(edge>.89&&edge>.969+.084*(margin-.5))discard;
      float pinnae=st.y*55.+sin(st.y*47.)+edge*3.+gold*114.;
      float creek=sin(pinnae*3.)*.047+.17*pow(edge,7.);
      float vein=exp(-rib*42.)*.19+.12*noise(vec2(st.x*74.+st.y*8.,st.y*18.));
      float through=pow(sat(-dot(sun,V)),3.);
      col=mix(vec3(.127,.104,.032),vec3(.667,.436,.064),gold);
      col=mix(col,vec3(.215,.41,.124),.4*smoothstep(.48,.79,canopy)*scatter);
      col*=vec3(.89,.98,1.04)*(.476+vein+creek+.42*sunFace+.32*scatter);
      col*=.76+.14*margin+.14*salt+.11*noise(st*vec2(39.,72.));
      col*=.7+.68*through+.46*light;
      col+=vec3(.52,.47,.25)*spec*(.34+light*.75);
    }else if(M.x<1.5){
      // Branching red algae. Dark stems carry red and carmine growing tips.
      float edge=abs(st.x-.5)*2.;
      col=mix(vec3(.268,.053,.043),vec3(.731,.201,.123),gold);
      col=mix(col,vec3(.462,.098,.173),.52*scatter);
      col*=.41+.48*sunFace+.28*edge+.5*salt+.31*pow(st.y,4.);
      col+=vec3(.924,.436,.303)*(.45*spec+.14*flash);
    }else if(M.x<2.5){
      // Encrusting sponge, ring of pores and a dark central osculum.
      vec2 pore=fract(st*vec2(19.,16.)+.3*salt)-.5;
      float pits=1.-smoothstep(.012,.082,dot(pore,pore));
      col=mix(vec3(.584,.211,.038),vec3(.937,.677,.184),gold);
      col*=.47+.39*salt+.3*scatter+.34*sunFace-.27*pits;
      col*=1.-.91*smoothstep(.79,.952,st.y);
      col+=vec3(.91,.59,.33)*spec*.23;
    }else{
      col=mix(vec3(.052,.082,.058),vec3(.308,.392,.185),gold);
      col*=.34+.52*sunFace+.28*salt+.42*st.y;
      col+=vec3(.31,.391,.34)*(.52*spec+.14*pow(st.y,6.));
    }
    col*=(.34+.76*occlusion)*(.75+.42*light+.64*flash)*(.27+.79*daylight);
    vec3 depth=exp(-max(0.,range-.46)*vec3(.307,.239,.203));
    vec3 c=mix(waterColour(-V),col*depthLight(P.y),depth);
    gl_FragColor=vec4(c,1.);
  }
`
export function benthos(T,scene,shared,compact,floor){
  const {sin,cos,PI,sqrt,max,min,hypot}=Math,TAU=2*PI
  let seed=1177
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const ps=[],uv=[],faces=[],bio=[],roots=[]
  let anchor
  function attach(x,z,patch=0){anchor=[x,floor(x,z)-.009,z,patch]}
  function strip(kind,dye,n,m,sample){
    for(let j=0;j<=m;j++){
      for(let i=0;i<=n;i++){
        const k=ps.length/3,u=i/n,v=j/m,[x,y,z,a=v]=sample(u,v)
        ps.push(anchor[0]+x,anchor[1]+y,anchor[2]+z)
        uv.push(u,v);bio.push(kind,dye,a)
        roots.push(...anchor)
        if(i*j)faces.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    }
  }
  function kelp(x,z,h,rotation,patch=0,near=true){
    attach(x,z,patch)
    const length=h*(.9+r()*.2),stipe=.26*length
    const hue=.08+r()*.42
    strip(0,hue,4,3,(u,v)=>[stipe*v*.34*cos(rotation)+.008*sin(u*TAU),v*stipe,stipe*v*.34*sin(rotation)+.008*cos(u*TAU),.25+v*.23])
    const leaves=near?(compact?6:8):(compact?3:5)
    for(let j=0;j<leaves;j++){
      const a=j*2.39996+rotation
      const ph=r()*7,spread=.42+1.38*r(),L=.94*length*(.61+r()*.43)
      const width=length*(.081+.061*r())
      strip(0,hue+.32*r(),near?(compact?3:5):2,near?(compact?23:37):(compact?9:16),(u,v)=>{
        const e=2*u-1,l=Math.abs(e),t=v*v
        const split=1.-.27*l*l*(.5+.5*sin(48*v+ph))**3
        const w=width*(.027+Math.pow(max(0,sin(v*PI)),.7))*e*split
        const crease=sin(v*20+ph)
        const wave=v*L*.061*cos(ph+v*11.)
        const bow=spread*(.06+.91*v)
        const dist=L*v*(.224+.65*sin(bow))
        const rise=L*v*(.94-.42*bow-.225*t)+l*l*width*.49*crease*v
        const twist=a+.34*sin(v*7+ph)+.29*crease
        return [stipe*.34*cos(rotation)+cos(a)*dist+w*sin(twist)+wave,
          stipe+rise+w*.57*cos(v*4.33+ph),
          stipe*.34*sin(rotation)+sin(a)*dist-w*cos(twist)+wave*.41,.24+.71*v]
      })
    }
  }
  function red(x,z,h,n){
    attach(x,z)
    const phase=r()*TAU
    for(let j=0;j<n;j++){
      const a=j*2.39996+phase,colour=r()*.82,rake=.22+r()*.7,len=h*(.54+.55*r())
      const node=t=>[len*(t*rake*cos(a)+.077*sin(t*6+a)*t),len*(t-.18*rake*t*t),len*t*(rake*sin(a)+.074*sin(7*t-a))]
      strip(1,colour*.56,1,7,(u,v)=>{
        const [X,Y,Z]=node(v)
        return [X+h*(u-.5)*.066*(1.-.73*v),Y,Z,.21+.54*v]
      })
      const count=compact?9:15
      for(let k=0;k<count;k++){
        const q=.17+k*.811/count,off=a+2.4*k+phase
        const [X,Y,Z]=node(q),L=len*(.33-.18*q)*(.71+r()*.51)
        const s=.064+.14*r()
        strip(1,min(1,q*.63+.53*colour),compact?1:2,4,(u,v)=>{
          const width=L*(u-.5)*s*(.21+sin(PI*v)*1.51)
          const angle=off-.61*v
          return [X+L*v*cos(off)*.68+width*sin(angle),
            Y+L*v*(.46+.37*v)+width*sin(off*3)*.57,
            Z+L*v*sin(off)*.78+width*cos(angle),.18+q*.45+.31*v]
        })
      }
    }
  }
  function sponge(x,z,s){
    // Leave the illustrated polyp colony open for close inspection.
    if(hypot(x+.186,z+.96)<.19)x+=x<-.186?-.19:.19
    attach(x,z)
    const dye=r(),ph=r()*6.,stretch=.52+r()*.73,lean=r()-.5,skew=.53+r()*.57
    strip(2,dye,compact?9:13,9,(u,v)=>{
      const a=TAU*u
      const i=Math.round(v*9)
      const rad=[.1,.72,.91,.86,.75,.56,.41,.33,.21,.18][i]
      const rise=[-1.26,-.14,.29,.61,.83,1.04,1.21,1.29,1.11,.68][i]
      const r=s*(rad+.052*sin(a*5+ph)+.096*cos(3*a-v)*sin(v*PI))*(1.+.22*cos(2*a+ph))
      return [r*cos(a)+s*lean*v,s*(stretch*rise+.121*sin(4*a+ph)+.061*cos(7*a+v)),r*sin(a)*skew,.23+.81*v]
    })
  }
  function kina(x,z,radius){
    attach(x,z)
    strip(3,.091,12,7,(u,v)=>{
      const a=TAU*u,b=-.59+2.16*v
      return [radius*cos(b)*cos(a),radius*(.56+.81*sin(b)),radius*cos(b)*sin(a),v]
    })
    const count=compact?61:119
    for(let k=0;k<count;k++){
      const a=k*2.39996,t=.97-1.22*k/count
      const spread=sqrt(1-t*t),len=.74+.49*r()
      const rx=spread*cos(a),rz=spread*sin(a)
      strip(3,r()*.9,compact?1:2,1,(u,v)=>{
        const delta=(u-.5)*radius*(.175-.146*v)
        const rad=radius*(.89+len*v)
        return [rad*rx+delta*sin(a),radius*.56+rad*t*.83+radius*.049*sin(u*PI)*(1.-v),rad*rz-delta*cos(a),.26+.65*v]
      })
    }
  }
  // Centre and flanks are composed in world space, continuing around the
  // camera. Tall fronds sit further back and the pinnacles carry low turf.
  for(const [x,z,h] of [[-.85,-.43,.46],[-.69,-.36,.31],[-1.16,-.66,.55],[.84,-.44,.33],[1.14,-.72,.42],[.56,-.38,.24],[-.07,-1.33,.31],[.26,-1.53,.25],[-1.71,-1.2,.39],[1.94,-1.63,.37]]){
    red(x,z,h,compact?6:9)
    for(let i=0;i<(compact?3:5);i++)red(x+.29*(r()-.5),z+.29*(r()-.5),h*(.22+.43*r()),compact?2:4)
  }
  for(const [x,z,h] of [[-.92,-.8,.79],[-1.27,-.53,.86],[-1.06,.06,.44],[.73,-.91,.55],[1.16,-.45,.54],[1.32,-.3,.64],[-.41,-1.46,.45],[.23,-1.2,.35],[-.67,-.42,.26],[.48,-.44,.32]]){
    for(let i=0;i<3;i++)kelp(x+.23*(r()-.5),z+.21*(r()-.5),h*(.62+.48*r()),r()*TAU)
  }
  for(let i=0;i<(compact?73:125);i++){
    const a=i*2.39996,d=1.69+3.09*r(),x=cos(a)*d,z=sin(a)*d
    if(floor(x,z)<-.58)continue
    const h=.49+.94*r()
    kelp(x,z,h,a,0,false)
    if(i%4===1)red(x+.06,z,.36,3)
  }
  for(const [x,z] of [[-.64,-.4],[-.55,-.48],[.69,-.34],[.47,-.62],[.13,-1.23],[-.39,-1.16],[-1.17,.05],[1.02,-.28],[.86,-1.15],[-1.48,-.84],[1.3,.38],[-1.25,1.81]]){
    for(let j=0;j<11;j++)sponge(x+.23*(r()-.5),z+.27*(r()-.5),.018+.051*r()**1.81)
  }
  for(const [x,z] of [[-.54,-.45],[-.67,-.24],[.54,-.48],[.62,-.37],[-.3,-1.22],[.06,-1.28],[-.99,.11],[1.13,.12],[-1.84,-.71],[1.58,-.12]]){
    kina(x,z,.044+.023*r())
  }
  let slot=0
  for(const [x,z,h] of [[-.49,-.71,.78],[.37,-.92,.94],[-.21,-1.25,1.14],[.8,-.33,.75]]){
    slot++
    for(let j=0;j<5;j++)kelp(x+.22*(r()-.5),z+.29*(r()-.5),h*(.68+.44*r()),r()*TAU,slot)
  }
  const geo=new T.BufferGeometry()
  for(const [key,arr,size] of [['position',ps,3],['uv',uv,2],['bio',bio,3],['root',roots,4]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(arr,size))
  }
  geo.setIndex(faces);geo.computeVertexNormals()
  const group=new T.Mesh(geo,new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
    uniforms:shared,side:T.DoubleSide}))
  group.name='Ecklonia, red algae, sponges and kina'
  scene.add(group)
}

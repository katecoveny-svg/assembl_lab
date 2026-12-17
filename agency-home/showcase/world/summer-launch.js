// Lake Wānaka. Metres, Y up. A fixed reference lens supplies baked surface
// colour. The moving camera, solid hull, jetty, topography and waves are
// independent of that lens. No full-screen image is rendered.
import * as T from '/assets/vendor/three/three.module.min.js'

const W=1672,H=941,F=1270,EYE=2.12,HORIZON=230,PI=Math.PI
const V=(x,y,z)=>new T.Vector3(x,y,z)
const survey=(x,y,d)=>V((x-W/2)*d/F,EYE+(HORIZON-y)*d/F,-d)
const floor=(x,y,h=0)=>survey(x,y,(EYE-h)*F/(y-HORIZON))
const mix=(a,b,t)=>a+(b-a)*t
const limit=(x,a=-1,b=1)=>Math.max(a,Math.min(b,x))

// Cross-sections of the topside from the cutwater to the transom.
// Each pair is the upper rub rail and the intersection with the lake.
const chine=[
 [102,591,4.50,222,791],[145,593,4.48,278,777],[243,586,4.53,362,761],
 [365,574,4.71,490,738],[517,554,5.02,624,716],[671,533,5.48,751,690],
 [810,510,5.98,862,657],[939,483,6.65,967,616],[1047,454,7.55,1069,575],
 [1120,428,8.67,1152,528],[1196,401,9.72,1220,485],[1224,390,10.49,1241,469]
]
const gunwale=[
 [102,591,4.5],[97,570,4.68],[110,536,5.06],[154,504,5.61],
 [218,478,6.12],[296,454,6.72],[384,432,7.4],[458,418,8],
 [587,393,8.86],[790,371,9.92],[947,354,10.93],[1040,347,11.45],
 [1126,354,11.46],[1198,375,11],[1224,390,10.49]
]
const deck=[[298,1062],[550,942],[764,834],[958,753],[1210,632],[1514,549],[1900,428]]
const mountains=[[-650,98],[-180,33],[0,93],[65,75],[131,86],[203,62],[245,84],[300,93],[369,127],[433,129],[470,114],[520,94],[610,121],[680,144],[777,167],[866,133],[942,168],[1004,156],[1086,145],[1155,179],[1251,151],[1296,162],[1378,136],[1450,162],[1511,145],[1660,98],[2200,122]]
function span(profile,s){
  const q=limit(s,0,1)*(profile.length-1),i=Math.min(profile.length-2,Math.floor(q))
  return profile[i].map((a,k)=>mix(a,profile[i+1][k],q-i))
}
function line(profile,x){
  let i=1
  while(i<profile.length-1&&profile[i][0]<x)i++
  const a=profile[i-1],b=profile[i]
  return mix(a[1],b[1],(x-a[0])/(b[0]-a[0]))
}

// Source exclusion for the water under the boat, the timber under the
// guests and the narrow line under the moving painter. Fill newly exposed
// areas from nearby materials. This small lookup is built once, on the CPU.
function exclusion(){
  const w=836,h=471,pixels=new Uint8Array(w*h*4)
  function mask(outline,channel,pad){
    for(let y=0;y<h;y++){
      const xs=[],row=y*2+1
      let last=outline.at(-1)
      for(const point of outline){
        if((last[1]<row)!==(point[1]<row))
          xs.push((point[0]+(row-point[1])*(last[0]-point[0])/(last[1]-point[1]))*.5)
        last=point
      }
      xs.sort((a,b)=>a-b)
      for(let k=1;k<xs.length;k+=2){
        const lo=Math.max(0,Math.floor(xs[k-1])-pad),hi=Math.min(w-1,Math.ceil(xs[k])+pad)
        for(let r=Math.max(0,y-pad);r<=Math.min(y+pad,h-1);r++)
          for(let x=lo;x<=hi;x++)pixels[(r*w+x)*4+channel]=255
      }
    }
  }
  const bow=gunwale.slice(0,8)
  mask([...bow,[539,393],[826,356],...gunwale.slice(10),[1249,445],[1245,475],...chine.map(a=>a.slice(3)).reverse(),[176,729],[140,661]],0,4)
  mask([[1141,360],[1146,337],[1174,337],[1178,360]],0,2)
  mask([[451,420],[530,312],[550,301],[683,305],[823,324],[886,351],[932,439]],0,2)
  mask([...deck,[1900,960],[330,1050]],0,1)
  mask([[737,812],[843,777],[860,801],[824,819],[834,855],[746,870]],0,2)
  mask([[914,838],[919,795],[969,744],[1105,726],[1105,690],[1178,698],[1195,653],[1258,648],[1313,735],[1299,819],[1284,904],[1242,911],[1123,883],[1000,888]],1,2)
  mask([[736,812],[838,774],[860,790],[847,840],[842,871],[760,879]],1,1)
  mask([[1198,655],[1237,591],[1273,540],[1270,518],[1331,473],[1360,469],[1360,378],[1407,361],[1492,378],[1489,441],[1512,414],[1505,316],[1613,312],[1620,418],[1690,419],[1690,662],[1628,612],[1592,695],[1636,751],[1626,765],[1532,756],[1518,695],[1456,698],[1439,736],[1317,744],[1251,702]],1,2)
  mask([[247,587],[259,589],[326,641],[408,690],[508,741],[625,785],[707,819],[793,833],[787,858],[683,837],[611,808],[507,767],[397,710],[323,665],[248,611]],2,1)
  // Exposed water at a moving silhouette needs a local colour match.
  // Two linear sweeps build the nearest visible sample field. Channels
  // R/G carry the vector, B the rope mask and A the occlusion.
  const points=w*h,nearest=new Int32Array(points)
  for(let i=0;i<points;i++){
    const j=i*4
    const blocked=pixels[j]||pixels[j+1]||pixels[j+2]||i<w*130
    nearest[i]=blocked?-1:i
    pixels[j+3]=blocked&&i>=w*130?255:0
  }
  function visit(i,offset){
    if(i===nearest[i])return
    const sample=nearest[i+offset]
    if(sample<0)return
    const x=i%w,y=Math.floor(i/w)
    const j=nearest[i]
    if(j<0||(sample%w-x)**2+(Math.floor(sample/w)-y)**2<
       (j%w-x)**2+(Math.floor(j/w)-y)**2)nearest[i]=sample
  }
  for(let i=0;i<points;i++){
    if(i>=w)visit(i,-w)
    if(i%w)visit(i,-1)
  }
  for(let i=points-1;i>=0;i--){
    if(i<points-w)visit(i,w)
    if((i+1)%w)visit(i,1)
    const j=nearest[i]
    pixels[i*4]=limit(j%w-i%w,-127,127)+128
    pixels[i*4+1]=limit(Math.floor(j/w)-Math.floor(i/w),-127,127)+128
  }
  const map=new T.DataTexture(pixels,w,h,T.RGBAFormat)
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
  return map
}

const vertex=`
attribute float finish;
attribute float tie;
uniform vec3 mooring;
varying vec3 reference,world,norm;
varying float kind;
void main(){
  reference=position;
  vec4 p=modelMatrix*vec4(position+mooring*tie,1.);
  world=p.xyz;
  norm=mat3(modelMatrix)*normal;
  kind=finish;
  gl_Position=projectionMatrix*viewMatrix*p;
}`

const common=`
uniform sampler2D atlas,mask;
uniform float clock;
varying vec3 world,reference;
vec2 px(vec3 p){return vec2(836.,230.)+vec2(p.x,2.12-p.y)*1270./max(.01,-p.z);}
vec3 source(vec2 p){return texture2D(atlas,vec2(p.x/1672.,1.-p.y/941.)).rgb;}
vec4 excluded(vec2 p){return texture2D(mask,p/vec2(1672.,941.));}
float sat(float a){return clamp(a,0.,1.);}
vec2 reflectEdge(vec2 p){
  vec2 q=mod(p,vec2(3344.,1882.));
  return min(q,vec2(3344.,1882.)-q);
}
`
const fragment=common+`
varying vec3 norm;
varying float kind;
uniform vec3 swatch;
void main(){
  vec2 uv=px(reference);
  vec3 N=normalize(norm);
  vec3 view=normalize(cameraPosition-world);
  N=faceforward(N,-view,N);
  float edge=pow(1.-sat(dot(N,view)),3.);
  vec3 colour=source(reflectEdge(uv));
  if(kind>8.5){
    colour=mix(colour,vec3(.82,.54,.21)*(.92+.31*N.y+.16*N.z),.28);
  }else if(kind>7.5){ // the moving mooring line
    float thread=.87+.11*cos(reference.x*367.+reference.y*172.);
    colour=vec3(1.,.93,.82)*thread*(.81+.17*N.y+.18*N.z);
  }else if(kind>6.5){ // floor of the jetty
    vec2 feet=(uv-vec2(1394.,719.))/vec2(166.,42.);
    vec2 pack=(uv-vec2(1170.,870.))/vec2(154.,45.);
    vec2 towel=(uv-vec2(1002.,858.))/vec2(126.,37.);
    vec2 knot=(uv-vec2(781.,866.))/vec2(72.,20.);
    vec2 hand=(uv-vec2(1562.,745.))/vec2(67.,26.);
    vec2 basis=vec2(dot(world.xz,vec2(.96,.28)),dot(world.xz,vec2(-.28,.96)));
    vec2 boards=basis*vec2(226.,448.);
    vec2 wood=vec2(1313.,784.)+abs(mod(boards+vec2(175.,65.),vec2(698.,290.))-vec2(349.,145.));
    float grain=fract(basis.y*4.7);
    float joint=smoothstep(.465,.495,abs(grain-.5));
    float shadows=.45*exp(-dot(feet,feet))+.40*exp(-dot(pack,pack))+.43*exp(-dot(towel,towel))+
                  .46*exp(-dot(knot,knot))+.47*exp(-dot(hand,hand));
    colour=source(wood)*(1.-min(.62,shadows)-.37*joint+.03*sin(floor(basis.y*4.7)*1.86));
  }else if(kind>5.5){ // lightly tinted, polished safety glass
    vec3 sky=source(vec2(1025.+157.*view.x,59.+34.*view.y));
    gl_FragColor=vec4(sky*vec3(.87,.96,1.),.105+.41*edge);return;
  }else if(kind>4.5){ // chrome
    float sun=dot(reflect(-view,N),normalize(vec3(.13,.68,.65)));
    colour=mix(colour,mix(vec3(.16,.18,.21),vec3(.86,.93,1.),smoothstep(-.08,.18,reflect(-view,N).y)),.23);
    colour+=pow(max(0.,sun),96.)*.87+.09*edge;
  }else if(kind>3.5){ // marine leather
    float eligible=smoothstep(.012,.078,colour.g-colour.r)*smoothstep(.15,.34,colour.b)
                  *smoothstep(354.,362.,uv.y);
    colour=mix(colour,swatch*(dot(colour,vec3(.16,.64,.2))/.76),swatch.g>1.1?0.:eligible);
    colour*=.96+.04*sat(dot(N,normalize(vec3(.72,.72,.3))));
  }else if(kind>2.5){ // highly polished mahogany
    float rope=excluded(uv).b;
    colour=mix(colour,source(uv+vec2(36.,-7.)),rope);
    vec3 R=reflect(-view,N);
    float flash=pow(max(0.,dot(R,normalize(vec3(.08,.62,-.74)))),110.);
    float focus=sin(world.x*11.+world.y*8.+clock*1.33)+sin(world.z*8.3+world.y*21.-clock*.84);
    vec2 grain=world.xz*6.9+world.y*vec2(8.9,13.);
    vec2 ripple=.5*vec2(sin(grain.y*1.2-clock),cos(grain.x*.8+clock));
    float caustic=abs(sin(grain.x+1.27*ripple.x)+sin(grain.y*1.12+ripple.y));
    colour+=vec3(.153,.106,.036)*exp(-caustic*22.)*(1.-smoothstep(.37,.75,world.y));
    colour+=vec3(1.,.76,.42)*(.073*smoothstep(1.52,2.,focus)+.37*flash);
    colour=mix(colour,vec3(.53,.72,.87),edge*.16);
  }else if(kind>1.5){ // high pass over the lake
    float night=1.-smoothstep(-32.,5.,uv.y);
    colour=mix(colour,vec3(.33,.52,.76),night);
  }else if(kind>.5){
    // The guests and their belongings retain the fine grain of the exposure.
    colour*=.99+.018*sat(dot(N,normalize(vec3(.4,.9,.3))));
  }
  // Match the welt and piping exposed alongside each bench.
  if(kind>2.5 && kind<3.5 && swatch.g<1.1 && uv.x>523. && uv.x<1118. && uv.y>356. && uv.y<431.){
    float welt=smoothstep(.02,.11,colour.g-colour.r)*smoothstep(.315,.49,colour.g);
    colour=mix(colour,swatch*(dot(colour,vec3(.16,.64,.2))/.76),welt);
  }
  gl_FragColor=vec4(colour,1.);
}`

const waves=`
uniform float clock;
uniform vec4 ring;
varying vec3 world,reference;
void main(){
  reference=position;
  vec3 p=position;
  vec2 x=p.xz;
  float d=distance(x,ring.xy);
  float age=max(0.,clock-ring.z);
  float band=d-1.13*age;
  float ripple=ring.w*.023*exp(-band*band*15.-age*.89)*sin(27.*band);
  float wave=.010*sin(dot(x,vec2(4.3,-6.8))+clock*1.72)
             +.004*sin(dot(x,vec2(8.9,10.1))-clock*2.13)
             +.0025*sin(29.*x.x+11.8*x.y-clock*3.3);
  p.y+=ripple+wave;
  world=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const water=common+`
uniform vec4 ring;
void main(){
  vec2 p=px(reference),x=world.xz;
  vec2 swell=.010*vec2(4.3,-6.8)*cos(dot(x,vec2(4.3,-6.8))+clock*1.72)
            +.004*vec2(8.9,10.1)*cos(dot(x,vec2(8.9,10.1))-clock*2.13)
            +.0025*vec2(29.,11.8)*cos(29.*x.x+11.8*x.y-clock*3.3);
  vec3 N=normalize(vec3(-swell.x,1.,-swell.y));
  vec3 eye=normalize(cameraPosition-world);
  float dist=length(x);
  float wave=sin(x.x*18.+x.y*17.+clock*1.8)+sin(x.y*23.-clock*2.);
  float band=distance(x,ring.xy)-1.13*(clock-ring.z);
  float ripple=ring.w*exp(-band*band*15.-.88*(clock-ring.z));
  vec2 grad=vec2(cos(x.x*18.+x.y*17.+clock*1.8),cos(x.y*23.-clock*2.));
  vec2 deflect=N.xz*28.+grad*1.5+vec2(3.,9.)*ripple*cos(band*34.);
  vec2 pos=reflectEdge(p+deflect*clamp(9./dist,.03,1.));
  vec4 omit=excluded(pos);
  vec2 delta=(omit.rg*255.-vec2(128.))*2.;
  vec2 offshore=vec2(42.+mod(pos.x,380.),268.+abs(mod(pos.y-264.+20.,68.)-34.));
  vec2 shallow=vec2(21.+mod(pos.x,414.),841.+mod(pos.y,94.));
  vec2 wp=pos+delta*1.52;
  vec3 fallback=mix(source(offshore),source(shallow),smoothstep(496.,743.,pos.y));
  vec3 local=textureLod(atlas,vec2(wp.x/1672.,1.-wp.y/941.),2.1).rgb;
  vec3 rippleTone=fallback-mix(vec3(.28,.47,.64),vec3(.096,.34,.38),smoothstep(496.,743.,pos.y));
  float blend=max(smoothstep(15.,65.,length(delta)),excluded(wp).a);
  blend=max(blend,1.-smoothstep(275.,297.,wp.y));
  vec3 water=mix(local+.58*rippleTone,fallback,blend);
  vec3 base=mix(source(pos),water,omit.a);
  vec3 sun=normalize(vec3(-.32,.33,-1.));
  vec3 R=reflect(-eye,normalize(N+vec3(grad.x,0.,grad.y)*.045));
  float foam=pow(max(0.,dot(sun,R)),840.)*smoothstep(.1,1.65,wave);
  float crest=smoothstep(1.33,2.,wave);
  base+=vec3(.69,.89,.98)*(.22*foam + .05*crest + ripple*.12);
  gl_FragColor=vec4(base,1.);
}`

// Geometry batches preserve smooth normals across sections. The shader uses
// the original untransformed position as a perspective-correct surface atlas.
function batch(){
  const pos=[],finish=[],tie=[],indices=[]
  function grid(kind,n,m,point,anchored=false){
    const offset=pos.length/3
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m
      const p=point(u,v)
      pos.push(p.x,p.y,p.z);finish.push(kind);tie.push(anchored?1-u:0)
      if(i<n&&j<m){
        const a=offset+i+j*(n+1),b=a+n+1
        indices.push(a,b,a+1,b,b+1,a+1)
      }
    }
  }
  function cable(kind,path,r,n=24,sides=7,anchored=false){
    const line=new T.CatmullRomCurve3(path)
    const axes=line.computeFrenetFrames(n,false)
    grid(kind,n,sides,(u,v)=>{
      const i=Math.round(u*n),a=v*2*PI
      return line.getPointAt(u)
        .addScaledVector(axes.normals[i],Math.sin(a)*r)
        .addScaledVector(axes.binormals[i],Math.cos(a)*r)
    },anchored)
  }
  function oval(kind,u,v,depth,rx,ry,rz,roll=0){
    grid(kind,14,10,(x,y)=>{
      const s=Math.sin(y*PI),dx=rx*Math.cos(x*PI*2)*s,dy=ry*Math.cos(y*PI)
      return survey(u+dx*Math.cos(roll)-dy*Math.sin(roll),v+dx*Math.sin(roll)+dy*Math.cos(roll),
        depth+rz*Math.sin(x*PI*2)*s)
    })
  }
  // Shaped body sections. Each station specifies a centre, half-width,
  // distance to the cross-section and its fore/aft radius.
  function shape(kind,profiles,n=18){
    grid(kind,n,profiles.length-1,(u,v)=>{
      const [x,y,r,d,s]=profiles[Math.round(v*(profiles.length-1))]
      return survey(x+Math.sin(u*PI*2)*r,y,d+s*Math.cos(u*PI*2))
    })
  }
  function mesh(parent,material,name){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('finish',new T.Float32BufferAttribute(finish,1))
    g.setAttribute('tie',new T.Float32BufferAttribute(tie,1))
    g.setIndex(indices);g.computeVertexNormals()
    const m=new T.Mesh(g,material);m.name=name;parent.add(m)
    return m
  }
  return {grid,cable,oval,shape,mesh}
}
function buildLaunch(group,solid,transparent){
  const b=batch(),glass=batch()
  const rail=(s)=>{
    const [u,v,d]=span(chine,s)
    return survey(u,v,d)
  }
  const edge=(s)=>survey(...span(gunwale,s))
  // Convex lofts meet along the bright stainless rub rail. The keel passes
  // below the wave troughs so the shadow line remains in contact with water.
  const sections=88
  b.grid(3,sections,24,(s,t)=>{
    const [,,,x,y]=span(chine,s)
    const d=rail(s),h=floor(x,y)
    const a=d.clone().lerp(h,t)
    const fullness=Math.sin(PI*t)*Math.sin(PI*s)*.087
    a.z+=fullness
    a.x+=fullness*.68
    return a
  })
  b.grid(3,sections,5,(s,t)=>{
    const [,,,x,y]=span(chine,s),p=floor(x,y)
    p.y-=t*.34
    p.z-=t*.19
    return p
  })
  b.grid(3,sections,8,(s,t)=>{
    const p=edge(s)
    p.y=mix(p.y,-.24,t);p.x+=.2*Math.sin(t*PI)
    return p
  })
  b.grid(3,sections,24,(s,t)=>{
    const p=edge(s).lerp(rail(s),t)
    p.y+=.059*Math.sin(t*PI)*Math.sin(s*PI)
    return p
  })
  b.grid(3,8,6,(s,t)=>edge(1).lerp(floor(1241,469),t).add(V(-s*.35,0,-s*.25)))
  b.cable(5,chine.map(p=>survey(...p)),.017,60)
  b.cable(5,gunwale.map(p=>survey(...p)),.011,46)
  // Twin channelled benches. Each roll has its own curved section.
  function bench(x0,x1,v0,v1,y0,y1,d0,d1,count){
    b.grid(4,count*8,16,(u,t)=>{
      const x=mix(x0,x1,u)
      const y=mix(v0,v1,u)-Math.sin(PI*u)*14
      const lip=mix(y0,y1,u)
      const d=mix(d0,d1,u)-Math.sin(PI*u)*.064
      const depth=d+Math.cos(t*PI)*.065-.008*Math.cos(u*2*PI*count)
      return survey(x,mix(y,lip,t)+Math.pow(Math.abs(2*u-1),12)*19*(1-t),depth)
    })
    for(const end of [0,1]){
      const r=17
      b.oval(4,mix(x0,x1,end),mix(v0,v1,end)+26,mix(d0,d1,end),r,23,.045)
    }
  }
  bench(852,1113,367,375,425,418,9.12,8.32,14)
  bench(664,1005,383,398,448,433,7.58,6.97,18)
  // Wraparound glass. The windshield is curved glass with thin chrome
  // uprights and a second air gap before the wheel and bolsters.
  const top=[[461,415,7.86],[525,330,7.65],[560,315,7.54],[640,316,7.46],[811,334,7.07],[871,361,6.97],[925,433,6.75]]
  const foot=[[461,419,7.87],[470,418,7.8],[500,416,7.7],[593,417,7.42],[776,446,6.79],[863,452,6.52],[925,436,6.68]]
  glass.grid(6,48,12,(u,v)=>survey(...span(top,u)).lerp(survey(...span(foot,u)),v))
  b.cable(5,top.map(p=>survey(...p)),.022,66)
  b.cable(5,foot.map(p=>survey(...p)),.022,42)
  for(const i of [1,3,5]){
    b.cable(5,[survey(...top[i]),survey(...foot[i])],.019,4)
    b.oval(5,foot[i][0],foot[i][1],foot[i][2],13,6,.03)
  }
  const wheel=[]
  for(let i=0;i<=24;i++){
    const a=PI+i*PI/24
    wheel.push(survey(744+53*Math.cos(a),433+58*Math.sin(a),7.36+.06*Math.cos(a)))
  }
  b.cable(3,wheel,.016,44)
  b.oval(5,742,427,7.26,14,10,.043)
  for(const p of [wheel[5],wheel[18]])b.cable(5,[survey(742,428,7.27),p],.009,4)
  // Foredeck bollards, port trim and a rounded stainless fairlead.
  for(const [x,y,d,r] of [[383,452,5.97,20],[1158,357,10.1,10],[189,550,4.51,17],[945,442,6.78,8]]){
    b.oval(5,x,y,d,r,.45*r,r*d/F)
    b.cable(5,[survey(x,y,d),survey(x,y+r*.78,d)],r*.59*d/F,4)
    b.oval(5,x,y+r*.78,d,r*1.28,r*.27,r*d/F)
  }
  b.oval(5,852,514,6.08,39,9,.032,-.27)
  const hull=b.mesh(group,solid,'Mahogany hull, cockpit, channeled leather and hardware')
  glass.mesh(group,transparent,'Curved windshield')
  return hull
}
function buildDock(scene,solid){
  const b=batch()
  // Board width expressed in world units, with a separate fascia under
  // the overhanging timber lip.
  const lip=(s)=>{
    const x=mix(-150,2020,s)
    return floor(x,line(deck,x),.47)
  }
  b.grid(7,64,14,(u,v)=>lip(u).add(V(v*15,0,v*15)))
  b.grid(7,64,2,(u,v)=>lip(u).add(V(0,-.18*v,0)))
  function post(x,y){
    const h=floor(x,y,.44)
    b.cable(7,[h,V(h.x,-.12,h.z)],.063,3,12)
  }
  post(778,833);post(1450,533)
  // Polished cleat, neck, through-bolts and two turns of the painter.
  b.oval(5,797,860,3.28,48,15,.062,-.28)
  b.oval(5,797,830,3.29,23,31,.064,-.18)
  b.oval(5,798,798,3.26,60,13,.078,-.25)
  for(let j=0;j<2;j++){
    const p=[]
    for(let i=0;i<=24;i++){
      const t=i*2*PI/24
      p.push(survey(792+39*Math.cos(t),840+j*9+9*Math.sin(t)-9*Math.cos(t),3.263-.093*Math.sin(t)))
    }
    b.cable(8,p,.012,28)
  }
  // Linen rolls and a leather weekender sit at the feet of the guests.
  for(const [x,y,r,d] of [[950,814,37,3.38],[1008,844,41,3.25],[993,784,33,3.44]]){
    b.grid(1,30,10,(u,v)=>survey(x+r*Math.cos(u*PI*2)+v*(x>1000?49:76),y+r*.91*Math.sin(u*PI*2)-v*37,d+v*.32))
    b.oval(1,x,y,d,r,r*.93,.024)
  }
  b.shape(1,[[1118,697,11,3.30,.018],[1141,701,34,3.30,.02],[1164,705,58,3.30,.02],[1200,725,96,3.25,.12],[1206,752,95,3.17,.14],[1201,789,99,3.16,.14],
    [1192,822,97,3.14,.14],[1190,870,89,3.12,.14],[1219,893,63,3.09,.08],[1240,904,18,3.08,.025]])
  for(let j=0;j<2;j++){
    const handles=[
      [[1128,773],[1155,716],[1183,689],[1201,684],[1218,694],[1226,717],[1218,771]],
      [[1195,701],[1205,672],[1227,658],[1248,658],[1268,676],[1274,703],[1263,738]]]
    b.cable(9,handles[j].map(([x,y])=>survey(x,y,3.03+j*.19)),j?.019:.015,34)
  }
  // Seated guests, measured from the same deck datum. Hair, shoulders,
  // bent knees, forearms, wrists and fingers are separate closed volumes.
  b.shape(1,[[1560,324,12,4.67,.02],[1568,331,29,4.66,.06],[1563,353,45,4.63,.12],
    [1563,375,46,4.62,.123],[1562,413,35,4.61,.1],[1562,438,21,4.62,.07]])
  b.oval(1,1525,379,4.57,15,9,.032,.05)
  b.shape(1,[[1578,419,56,4.6,.079],[1582,439,83,4.6,.154],[1586,464,94,4.58,.189],
    [1584,542,89,4.53,.17],[1551,633,83,4.48,.163],[1522,656,76,4.44,.181],
    [1521,687,70,4.42,.16],[1525,702,61,4.39,.08]])
  b.shape(1,[[1532,440,6,4.49,.02],[1526,458,25,4.47,.064],[1532,514,44,4.38,.076],
    [1530,574,40,4.33,.082],[1532,626,41,4.26,.098],[1536,638,25,4.23,.067],
    [1548,698,19,4.09,.06],[1554,723,16,4.04,.046],[1569,742,29,4.01,.027]])
  b.oval(1,1578,736,3.99,33,14,.04,.43)
  for(let j=0;j<4;j++)b.cable(1,[survey(1589,728+j*5,3.98),survey(1629-j*8,752+j*2,3.96)],.008,5)
  b.shape(1,[[1660,450,11,4.54,.05],[1665,503,31,4.47,.079],[1677,587,39,4.39,.087],
    [1688,611,21,4.33,.054],[1709,685,22,4.20,.04]])
  b.shape(1,[[1421,370,7,4.45,.02],[1419,377,21,4.46,.06],[1419,394,36,4.44,.095],
    [1420,416,43,4.43,.113],[1422,438,42,4.43,.12],[1422,459,33,4.43,.084],[1415,494,24,4.44,.067]])
  b.oval(1,1452,446,4.34,26,26,.056)
  b.oval(1,1381,422,4.46,16,13,.038,.32)
  b.shape(1,[[1409,472,28,4.48,.075],[1392,484,57,4.46,.12],[1397,503,80,4.44,.164],
    [1406,551,76,4.39,.168],[1403,592,76,4.34,.154],[1396,637,65,4.29,.151],
    [1371,664,94,4.25,.155],[1364,692,102,4.20,.165],[1358,724,92,4.19,.145],[1366,741,57,4.17,.055]])
  b.oval(1,1323,513,4.52,57,27,.062,-.48)
  b.oval(1,1331,518,4.57,63,17,.067,.23)
  b.oval(1,1291,590,4.63,77,31,.084,-.95)
  b.oval(1,1336,650,4.45,59,83,.129,.50)
  b.oval(1,1331,703,4.24,43,31,.116,.25)
  b.oval(1,1238,638,4.55,17,9,.044,-.41)
  const tail=[[807,842,3.28],[844,833,3.33],[882,821,3.43],[934,804,3.53]]
  b.cable(8,tail.map(p=>survey(...p)),.017,18)
  b.mesh(scene,solid,'Jetty, cleat, luggage and seated guests')
  const tie=batch()
  const knots=[[184,549,4.47],[220,566,4.39],[261,603,4.24],[341,652,4.06],[428,706,3.88],
    [517,752,3.71],[594,784,3.60],[685,818,3.43],[753,837,3.28],[793,843,3.22]]
  tie.cable(8,knots.map(p=>survey(...p)),.0175,88,9,true)
  tie.mesh(scene,solid,'Tensioned mooring')
  return survey(...knots[0])
}

function buildRange(scene,solid){
  const land=batch()
  // Eroded glacial ridges walk out at different bearings. A real sky
  // hemisphere surrounds the lake far beyond the individual mountains.
  land.grid(2,60,32,(s,t)=>{
    const a=(s-.5)*2*PI,b=(t-.33)*PI*.7,r=1730
    return V(r*Math.sin(a)*Math.cos(b),EYE+r*Math.sin(b),-r*Math.cos(a)*Math.cos(b))
  })
  function ridge(shape,start,finish,depth,foot,height,segments){
    land.grid(0,segments,12,(u,t)=>{
      const x=mix(start,finish,u)
      const wav=.6*Math.sin(x*.043)+.32*Math.cos(x*.133)+.08*Math.sin(x*.37)
      const v=mix(line(shape,x)+wav*height,foot,t)
      const d=depth*(1-t*.28)+depth*.067*wav
      return survey(x,v,d)
    })
  }
  ridge(mountains,-600,2200,870,259,5,320)
  ridge([[-260,116],[0,80],[106,113],[237,94],[351,138],[478,151],[590,212],[697,221],[787,248]],-260,787,425,260,6,170)
  ridge([[803,246],[887,229],[982,212],[1096,210],[1197,187],[1262,197],[1313,222],[1419,244]],803,1419,206,257,4,96)
  ridge([[1358,268],[1417,263],[1471,247],[1545,211],[1647,186],[1880,201]],1358,1880,103,290,5,72)
  for(const [x,y,r,d] of [[1498,73,18,106],[1519,2,26,113],[1554,16,32,100],[1581,53,24,115],[1623,128,51,96],[1674,60,55,105],[1722,97,37,96]]){
    const profile=[[x,y,1,d,.2],[x,y+14,r*.75,d,d*.012],[x+3,y+51,r,d,d*.018],
      [x+4,216,r*.94,d,d*.018],[x,267,r*.72,d,d*.015]]
    land.shape(0,profile,9)
  }
  land.mesh(scene,solid,'Poplars, tussock slopes, distant peaks and sky')
}
function sailboat(scene,material,x,y,d,s){
  const b=batch(),group=new T.Group()
  b.oval(1,x,y,d,12*s,2.6*s,.42)
  b.cable(5,[survey(x,y,d),survey(x,y-36*s,d)],.035,3,4)
  for(const dx of [-9,8]){
    b.grid(1,5,5,(u,v)=>survey(x+u*dx*v*s,y-(1-v)*30*s-3*s,d+Math.sin(PI*u)*v*.19))
  }
  b.mesh(group,material,'Anchored yacht')
  scene.add(group)
  return group
}

// A logarithmic grid concentrates the displaced vertices at the mooring.
// Geometry reaches beyond the distant headlands without a second horizon.
function lake(scene,material,low){
  const b=batch()
  b.grid(0,low?114:194,low?139:214,(u,v)=>{
    const d=1.5*Math.pow(387,v*v*.85+v*.15)
    return V((u-.5)*d*2.04,0,-d)
  })
  return b.mesh(scene,material,'Lake surface')
}

export async function createSummer({canvas,low=false,reduced=false}){
  const url=new URL('../stills/summer-launch.webp',import.meta.url)
  const atlas=await new T.TextureLoader().loadAsync(url.href)
  atlas.anisotropy=low?1:4
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(2*Math.atan(H/(F*2))*180/PI,W/H,.06,2100)
  const mask=exclusion()
  const colours=[V(1,2,1),V(.991,.535,.357),V(1.113,1.054,.945)]
  const uniforms={atlas:{value:atlas},mask:{value:mask},clock:{value:0},swatch:{value:colours[0].clone()},
    ring:{value:new T.Vector4(0,0,0,0)},mooring:{value:V(0,0,0)}}
  const shader=(vs,fs,options={})=>new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fs,
    side:T.DoubleSide,toneMapped:false,...options})
  const solid=shader(vertex,fragment)
  const clear=shader(vertex,fragment,{transparent:true,depthWrite:false,forceSinglePass:true})
  const waterMaterial=shader(waves,water)
  const boat=new T.Group()
  scene.add(boat)
  const hull=buildLaunch(boat,solid,clear)
  const bow=buildDock(scene,solid)
  buildRange(scene,solid)
  const sailors=[sailboat(scene,solid,732,250,130,1),sailboat(scene,solid,1193,250,127,.6)]
  lake(scene,waterMaterial,low)
  const axis=V(.2,.3,-8)
  const caster=new T.Raycaster()
  const eyeTarget=V(),ocean=new T.Plane(V(0,1,0),0),strike=V()
  let choice=0,width=1,height=1,tx=0,ty=0,tz=1,x=0,y=0,z=1,t=0,entered=false
  const x0=V(),pole=V()
  function resize(w,h){
    width=Math.max(1,w);height=Math.max(1,h)
    const density=Math.min(window.devicePixelRatio||1,low?1.8:2,Math.sqrt((low?1350000:2880000)/(width*height)))
    renderer.setSize(Math.round(width*density),Math.round(height*density),false)
  }
  function render(seconds=0,dt=.033){
    const f=reduced||!entered?1:1-Math.exp(-limit(dt,.001,.16)*12)
    entered=true
    t=reduced?0:seconds
    uniforms.clock.value=t
    x=mix(x,tx,f);y=mix(y,ty,f);z=mix(z,tz,f)
    const a=width/height,narrow=limit((1.37-a)/.92,0,1)
    const crop=Math.min(W/a,H)*z*(.942-.125*Math.abs(x)*(1-narrow))
    const viewX=x*(.40-.035*narrow)
    const viewY=y*.13
    const wave=reduced?0:.021*Math.sin(t*.52)
    camera.position.set(viewX+wave,EYE+viewY,-(1-z)*.88)
    eyeTarget.set(x*(.52+1.64*narrow+1.82*(1-z)*(1.-narrow))+wave*.21,EYE+y*.37,-6.25)
    camera.lookAt(eyeTarget)
    camera.setViewOffset(W,H,(W-crop*a)*.5,H-HORIZON-crop*.5+narrow*8,crop*a,crop)
    const sway=reduced?0:1
    boat.rotation.set(.0027*Math.sin(t*1.22)*sway,.002*Math.sin(t*.36)*sway,.0032*Math.cos(t*1.3)*sway)
    boat.position.copy(axis).sub(x0.copy(axis).applyQuaternion(boat.quaternion))
    boat.position.y+=.012*Math.sin(1.98*t)*sway
    uniforms.mooring.value.copy(pole.copy(bow).applyQuaternion(boat.quaternion).add(boat.position)).sub(bow)
    for(let i=0;i<sailors.length;i++){
      sailors[i].position.x=.25*Math.sin(t*.33+i*3)*sway
      sailors[i].position.y=.055*Math.sin(t*1.23+i)*sway
    }
    renderer.render(scene,camera)
  }
  function fabric(i){
    choice=Number.isInteger(i)?limit(i,0,2):(choice+1)%3
    uniforms.swatch.value.copy(colours[choice])
    return choice
  }
  function tap(u,v){
    caster.setFromCamera(new T.Vector2(u*2-1,1-v*2),camera)
    const hit=caster.intersectObject(hull,false)[0]
    if(hit){
      if(hit.object.geometry.attributes.finish.getX(hit.face.a)===4)return fabric()
      tz=tz<.9?1:.75
      return choice
    }
    if(!reduced&&caster.ray.intersectPlane(ocean,strike)&&strike.z> -53){
      uniforms.ring.value.set(strike.x,strike.z,t,1)
    }
    return choice
  }
  function move(dx,dy){
    tx=limit(tx+dx*2.68)
    ty=limit(ty-dy*2.45)
  }
  function zoom(factor){if(Number.isFinite(factor)&&factor>0)tz=limit(tz*factor,.62,1)}
  function reset(){tx=ty=0;tz=1}
  function save(){return {x:tx,y:ty,zoom:tz,fabric:choice}}
  function restore(state={}){
    const read=(n,fallback)=>Number.isFinite(n)?n:fallback
    x=tx=limit(read(state.x,0));y=ty=limit(read(state.y,0));z=tz=limit(read(state.zoom,1),.62,1)
    fabric(Number.isInteger(state.fabric)?state.fabric:0)
  }
  function dispose(){
    scene.traverse(o=>o.geometry?.dispose())
    scene.clear()
    for(const item of [mask,atlas,solid,clear,waterMaterial,renderer])item.dispose()
  }
  return {render,resize,tap,move,zoom,reset,dispose,fabric,save,restore}
}

// An invented New Zealand inlet. All geometry is local and all distances are
// metres. A single supplied time controls the water, sloop, wind and sky. No
// weather, tide, current, site measurement or navigational inference is made.
import * as T from 'three'
import {mesh,level,surface,windField,seeded,pixels} from './inlet-surface.mjs'
import {bush} from './inlet-bush.mjs?v=grove3'
import {bank} from './inlet-bank.mjs?v=grove3'
import {headlands,greywacke,reflection} from './headlands.mjs?v=grove3'
import {sloop,hullEcho} from './inlet-sloop.mjs'

const sky=/* glsl */`
  float vapour(vec2 p){
    vec2 f=fract(p);
    return noiseAt(floor(p)+f*f*(3.-2.*f)).r;
  }
  float weather(vec2 p){
    mat2 rot=mat2(1.69,-1.21,1.21,1.69);
    float n=.47*vapour(p);
    p=rot*p+vec2(37.,7.);
    n+=.245*vapour(p);
    p=rot*p;
    n+=.147*vapour(p);
    p=rot*p;
    n+=.091*vapour(p);
    p=rot*p;
    return n+.047*vapour(p);
  }
  void main(){
    vec3 d=normalize(w-cameraPosition);
    float h=max(0.,d.y);
    float dst=length(d-sun);
    float lowSun=1.-smoothstep(.09,.37,sun.y);
    float overcast=smoothstep(.47,.61,sun.y);
    float shine=exp(-3.2*dst);
    float afternoon=(1.-overcast)*(1.-lowSun);
    vec3 horizon=mix(haze,glint,lowSun*.58*exp(-2.9*dst));
    float grade=1.-exp(-h*(6.41+lowSun*1.41+afternoon*4.2));
    vec3 sky=mix(horizon,zenith,grade);
    sky+=vec3(.22,.19,.16)*exp(-h*15.)*afternoon;
    sky+=glint*((.247-.13*afternoon)*shine+.72*exp(-dst*12.))*(1.-overcast);
    // Two cloud decks seen in perspective, slower high haze and broken
    // coastal cumulus. Sample neighbouring density along the solar direction
    // for luminous edges and the cool, thicker undersides.
    vec2 p=d.xz/(h+.092+.023*afternoon);
    vec2 wind=moment*vec2(.0019,-.0011);
    vec2 cirrus=mat2(2.12,-2.49,.49,4.81)*p+wind*2.;
    float veil=weather(cirrus+53.7);
    float cover=smoothstep(.38,.79,veil)*smoothstep(.01,.22,h);
    sky=mix(sky,mix(haze,glint,.32*shine),cover*(.22+overcast*.19-.12*afternoon));
    vec2 parcel=vec2(.98,1.39)*p+wind*6.+vec2(31.8,17.2);
    parcel+=afternoon*(vec2(.57,-.52)+vec2(.27*p.x,.17*p.y));
    parcel+=vec2(.54,.31)*(veil-.5);
    float bulk=weather(parcel);
    float behind=weather(parcel+sun.xz*.14);
    float density=smoothstep(.464-.058*overcast+.109*afternoon,.647+.069*afternoon,bulk)
                 *smoothstep(.036,.19+.034*afternoon,h);
    float roll=clamp(1.64-1.76*behind+2.83*(bulk-behind),0.,1.);
    vec3 base=mix(shade,haze,.175+.32*shine)*(.65+.35*h);
    vec3 lit=mix(haze,glint,.31+lowSun*.32)*(1.64-overcast*.41);
    vec3 clouds=mix(base,lit,roll*(1.-.54*overcast));
    float veilEdge=smoothstep(.51,.77,bulk);
    clouds*=.84+.24*veil+.27*(1.-veilEdge);
    clouds+=glint*.79*shine*(1.-smoothstep(.48,.64,behind));
    float silver=smoothstep(.51,.67,bulk)*smoothstep(.09,.23,h)*(1.-smoothstep(.53,.66,behind));
    clouds+=afternoon*silver*vec3(.76,.72,.65);
    vec3 c=mix(sky,clouds,density);
    c+=afternoon*vec3(.032,.034,.038)*smoothstep(.41,.64,veil);
    float disc=1.-smoothstep(.004-.5*fwidth(dst),.005+.5*fwidth(dst),dst);
    c+=glint*(.82*exp(-dst*38.)+disc*18.)*(1.-.83*density)*(1.-overcast);
`

// The same phases drive actual displacement around the waterline, normals
// on the wider sea and boat attitude. The shorter waves are normal detail.
const waves=[
  [.029,.242,.382,2.106],
  [.016,-.428,.538,2.597],
  [.009,.127,.772,2.771]
]
function roll(x,z,t){
  let h=0
  for(const [a,dx,dz,rate] of waves)h+=a*Math.sin(x*dx+z*dz-rate*t)
  return h
}
const cycle=(dx,dz,rate)=>`dot(w.xz,vec2(${dx},${dz}))-${rate}*moment`
const heave=waves.map(([a,dx,dz,rate])=>`${a}*sin(${cycle(dx,dz,rate)})`).join('+')
const normal=waves.map(([a,dx,dz,rate])=>
  `vec2(${dx},${dz})*${a}*cos(${cycle(dx,dz,rate)})`).join('+')
const waveVertex=`
  w.y+=(${heave})*(1.-smoothstep(7.4,13.,length(w.xz-vec2(22.,61.))));
`
// A four metre patch of rounded shingle, packed in linear light. Larger
// stones overlap the fine gravel. Wrap the strokes across the texture edges
// so mipmaps see a continuous bed. The shallow shelf is an artistic estimate.
function shingle(){
  const size=256,rng=seeded(42996),bytes=new Uint8Array(size*size*4)
  for(let i=0;i<bytes.length;i+=4){
    const v=28+36*rng()
    bytes[i]=v;bytes[i+1]=v*.91;bytes[i+2]=v*.71;bytes[i+3]=255
  }
  for(let i=0;i<2600;i++){
    const cx=rng()*size,cz=rng()*size
    const r=1.3+Math.pow(i/2600,3)*(3+8*rng()),h=r*(.44+.51*rng())
    const a=rng()*Math.PI,c=Math.cos(a),s=Math.sin(a)
    const warm=rng(),tone=18+Math.pow(rng(),1.6)*114,cut=rng()*.58
    for(let z=Math.floor(cz-r-1);z<=cz+r+1;z++)for(let x=Math.floor(cx-r-1);x<=cx+r+1;x++){
      const dx=x-cx,dz=z-cz,u=(dx*c+dz*s)/r,v=(dz*c-dx*s)/h
      const l=u*u+v*v+cut*u*v*(u-v)*.46
      const j=4*((x&255)+size*(z&255))
      if(l>1.31)continue
      if(l>1){for(let k=0;k<3;k++)bytes[j+k]*=.71+.91*(l-1);continue}
      const lift=.39+.5*Math.sqrt(1-l)+.32*dz/r+.22*rng()
      const g=tone*lift
      bytes[j]=g*(.86+.3*warm);bytes[j+1]=g;bytes[j+2]=g*(.94-.37*warm)
    }
  }
  return pixels(bytes,size,size)
}
const water=/* glsl */`
  uniform sampler2D gravel;
  ${reflection}
  ${hullEcho}
  vec2 wave(vec2 p){return texture2D(field,p).rg-.5;}
  void main(){
    vec3 v=normalize(cameraPosition-w);
    vec2 p=w.xz;
    vec2 delta=p-yachtPose.xy;
    float chine=boatDist(delta);
    float height=max(.002,v.y);
    float wash=smoothstep(.018,.173,height);
    vec2 a=noiseAt(p*.106+vec2(3.,.022*moment));
    vec2 swell=${normal};
    vec2 l=wave(p*.113+moment*vec2(.007,-.061));
    vec2 m=wave(mat2(.263,.064,-.064,.263)*p+moment*vec2(-.031,-.098));
    vec2 s=wave(mat2(.52,-.29,.29,.52)*p+moment*vec2(.043,-.163));
    // Patches of still water lie between catspaws of crosswind. Filter
    // the higher frequencies along the receding surface before sampling.
    vec2 lee=vec2(p.x+.46*p.y,p.y-.19*p.x);
    float gust=mottled(lee*vec2(.071,.263)+vec2(moment*.031,-moment*.083));
    vec2 drift=vec2(.062,-.028)*moment;
    float wake=mottled(lee*vec2(.08,.51)+drift+a*.61+vec2(.39,.21)*sin(p.yx*.21));
    float lane=smoothstep(.39,.64,wake+.21*gust-.11);
    float stripe=smoothstep(.29,.72,noiseAt(lee*vec2(.16,1.74)+drift+a*.42).y);
    float gustMask=smoothstep(.064,.19,height);
    lane=mix(.5,lane, .24+.76*gustMask);
    stripe=mix(.5,stripe,gustMask);
    float strength=.22+.14*a.y+.47*smoothstep(.31,.69,gust)+.79*lane+.18*stripe;
    float pixel=length(fwidth(p));
    // At grazing angles the hardware mip selection hides the horizontal
    // breakup of small wavelets. Filter the long axis separately.
    float remote=1.-smoothstep(.035,.145,height);
    vec2 fardrift=wave(p*vec2(.096,.011)+vec2(moment*.018,-moment*.012));
    vec2 capillary=l*.135+m*.116+s*.11*(1.-smoothstep(.03,.25,pixel));
    vec2 slope=(swell+capillary*strength)*(.72+.28*smoothstep(.012,.115,height));
    slope+=vec2(.029,.051)*(a-.5)*remote+fardrift*vec2(.089,.056)*remote;
    slope*=.36+.64*smoothstep(-.28,1.05,chine);
    vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 dir=reflect(-v,n);
    float h=max(.013,dir.y);
    vec3 dome=mix(haze,zenith,1.-exp(-4.6*h));
    dome+=glint*.31*exp(-4.2*length(dir-sun));
    float gap;
    float bankGlow=mottled(dir.xz/(h+.21)*2.4+moment*.0031);
    float afternoon=smoothstep(.16,.37,sun.y)*(1.-smoothstep(.47,.61,sun.y));
    dome=mix(dome,haze,(.5-.24*afternoon)*smoothstep(.49,.69,bankGlow));
    vec3 echo=coastEcho(dome*vec3(.61,.78,.94),dir,gap);
    echo*=1.-afternoon*(.32-.14*lane-.05*stripe);
    vec3 dt=normalize(mix(reflect(-v,vec3(0.,1.,0.)),dir,.68));
    echo=mirrorHull(echo,dt,delta,chine);
    float fresnel=.035+.856*pow(1.-clamp(dot(n,v),0.,1.),4.5);
    vec3 pool=sea*(.73+.43*a.x+.19*a.y+.92*(l.y-m.y));
    // Shallow aprons track the measured angular outline of each modelled
    // shore. Turquoise returning light gives way to a darker channel.
    float bearing=atan(p.x,p.y)*turns+.5;
    vec4 rim=texture2D(ranges,vec2(bearing,.875));
    float shore=28.+rim.g*80.-length(p);
    float shelf=rim.a*(1.-smoothstep(.4,10.,abs(shore)+2.8*(a.y-.5)));
    float wavelet=.24*sin(2.7*shore+.9*p.x-.96*moment)+.47*l.y;
    float foam=(1.-smoothstep(.14,1.14,abs(shore-1.12+wavelet)))*rim.a;
    float beach=smoothstep(9.,24.,length(p));
    float sandbar=mottled(lee*vec2(.081,.124)+vec2(.36,4.6));
    // The ledge falls into the channel. Break up its outer edge with
    // patches of dark weed. Transmit less red than blue or green at depth.
    float depth=max(.35,.53+beach*5.4+1.7*(.5-sandbar)+.76*(a.y-.5)-4.93*shelf);
    vec3 path=exp(-vec3(.94,.39,.50)*depth*(1.35-.51*height));
    vec3 ray=refract(-v,n,.751);
    vec2 bed=p+ray.xz*depth/max(.52,-ray.y);
    vec3 chips=texture2D(gravel,bed*.25).rgb;
    vec3 sand=texture2D(gravel,mat2(.119,.097,-.097,.119)*bed+.31).rgb;
    float kelp=smoothstep(.43,.72,sandbar+.48*(sand.g-.22));
    vec3 gravelLight=mix(chips,sand,.38)*mix(vec3(.86,.81,.73),vec3(.15,.26,.16),kelp);
    float ribbons=1.-smoothstep(.0,.077,abs(l.x+m.y*.71+s.y*.35));
    float caustic=1.+.46*ribbons*(1.-smoothstep(.036,.28,pixel));
    vec3 bedLight=gravelLight*(.55*ambient+day*(.24+sun.y*1.17)*caustic);
    pool*=.64+.37*gust+.24*lane;
    pool=mix(pool,bedLight,path);
    pool+=vec3(.004,.014,.008)*afternoon*(lane+.88*shelf);
    float contact=1.-smoothstep(-.33,.64,chine+.15*l.y);
    float shadow=1.-smoothstep(-.63,1.96,boatDist(delta+sun.xz*1.57));
    pool*=1.-.41*shadow;
    vec3 c=mix(pool,echo,fresnel);
    c*=1.-.51*contact;
    // Dark wet contact directly under the shelf gives way to a pale
    // rubble apron before the deep-water reflection takes over.
    c*=1.-.52*rim.a*(1.-smoothstep(.18,2.74,abs(shore-.65+wavelet)));
    c+=shelf*(1.-fresnel)*sea*vec3(.09,.52,.24);
    c*=1.+remote*(.26*fardrift.x+.14*fardrift.y);
    c*=vec3(1.,1.,1.)-afternoon*vec3(.035,.091,.16)*(1.-.54*lane);
    vec2 lace=noiseAt(p*vec2(4.6,2.2)+vec2(.09,-.25)*moment+l*.24);
    c+=foam*mix(day,ambient,.65)*.19*smoothstep(.48,.74,lace.x*.64+lace.y*.36+.19*(a.x-.5));
    // Broaden the reflected sun when a pixel covers several ripples.
    float glitter=1.-smoothstep(.47,.61,sun.y);
    float focus=mix(278.,1360.,wash)*(.82+.45*lane);
    float spec=pow(max(0.,dot(sun,dir)),focus);
    float shine=pow(max(0.,dot(sun,dir)),39.);
    c+=glint*(spec*(1.38+3.3*wash)+shine*.081)*gap*glitter*(1.-contact);
    c=mix(c,shade,(.16+.061*afternoon)*(1.-smoothstep(.008,.069,height)));
`

// A metre-scale mesh around the mooring. The same surface extends beneath
// every headland. Keep the original cut-off and the entire camera path
// inside the enclosing skydome and the far clipping plane.
function basin(){
  const axes=(c,n)=>[-449,-174,-79,-29,c-20,...Array.from({length:n+1},(_,i)=>c-14+i*28/n),c+20,133,267,449]
  const xs=axes(22,56),zs=axes(61,56)
  const g=new T.PlaneGeometry(1,1,xs.length-1,zs.length-1)
  g.rotateX(-Math.PI/2)
  const p=g.attributes.position
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++)p.setXYZ(j*xs.length+i,xs[i],0,zs[j])
  return g
}

export function coast(scene,invalidate){
  const root=new T.Group()
  root.name='Inlet'
  scene.add(root)
  const u={field:{value:windField()},sun:{value:new T.Vector3()},moment:{value:0}}
  const colours=['zenith','haze','glint','sea','shade','ambient','day']
  for(const k of colours)u[k]={value:new T.Color()}
  const grove=bush(u),rock=greywacke(u)
  u.ranges={value:headlands(root,u,grove,rock)}
  bank(root,u,grove,rock,invalidate)
  const move=sloop(root,u)
  const ocean=mesh(root,'Open water',basin(),surface({...u,gravel:{value:shingle()}},water,waveVertex,{side:T.FrontSide}))
  ocean.position.y=level
  // Draw the enclosing shell after opaque surfaces so unseen sky fragments
  // cost very little when the architect turns back into the house.
  const dome=mesh(root,'Atmosphere',new T.SphereGeometry(512,32,18),
    surface(u,sky,'',{side:T.BackSide,depthWrite:false}))
  dome.renderOrder=100
  function tide(seconds=0){
    u.moment.value=seconds
    const at=(x,z)=>roll(22+x,61+z,seconds)
    const bow=at(3.58,.767),stern=at(-3.58,-.767),mid=at(0,0)
    const rollAngle=(at(.26,-1.22)-at(-.26,1.22))*.36
    move(.42*mid+.29*(bow+stern),(bow-stern)*.128,rollAngle)
  }
  function setSky(light){
    const [dir,...inks]=[
      [[.19,.465,1],0x1c5b93,0xa3cde1,0xffeac5,0x153d4e,0x81a5c4,0xcad9e1,0xffe5b2],
      [[.435,.093,1],0x383966,0xe7a584,0xffac51,0x0b354b,0x976f84,0x7a81b5,0xf39554],
      [[.54,.86,1],0x8cacc2,0xdde8ed,0xd3e2ed,0x326470,0xacbec6,0xe6edf0,0xbac9d4]
    ][light]
    u.sun.value.fromArray(dir).normalize()
    colours.forEach((k,i)=>u[k].value.setHex(inks[i]))
  }
  setSky(0)
  tide(0)
  return {setSky,tide}
}

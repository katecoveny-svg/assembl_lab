import {beds} from './plan.mjs'

// Coastal bluff. The house, soil and surf all use the same world metre.
// The nearest bits of coast are cut into the ground mesh. The more distant
// islands have independent ridgelines and coves, visible from either side.
const TAU=2*Math.PI, SEA=-8.6
const clamp=x=>Math.min(1,Math.max(0,x))
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const mix=(a,b,k)=>a+(b-a)*k
function hash(x,y) {
  let k=Math.imul(x,736523)+Math.imul(y,32174513)
  k=Math.imul(k^(k>>>13),1274126177)
  return ((k^(k>>>16))>>>0)/4294967296
}
function noise(x,z,period=65536) {
  const i=Math.floor(x), j=Math.floor(z), mask=period-1
  const u=smooth(x-i),v=smooth(z-j)
  return mix(mix(hash(i&mask,j&mask),hash((i+1)&mask,j&mask),u),
    mix(hash(i&mask,(j+1)&mask),hash((i+1)&mask,(j+1)&mask),u),v)
}
function hills(x,y) {
  return noise(x,y)+.54*noise(x*2.17,y*2.17)+.28*noise(x*4.63,y*4.63)+.12*noise(x*11,y*11)-.97
}

// Seamless cloud density, wind and two channels of wave slopes. The
// mip chain keeps sub-pixel detail from sparkling at the horizon.
let skyField
function weather(T) {
  const size=256,data=skyField||new Uint8Array(4*size*size)
  if(!skyField)for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size,k=(i+j*size)*4
    const a=noise(u*4,v*4,4),b=noise(u*8,v*8,8),c=noise(u*16,v*16,16)
    const d=noise(u*32,v*32,32),e=noise(u*64,v*64,64),f=noise(u*128,v*128,128)
    data[k]=255*(.41*a+.26*b+.17*c+.09*d+.05*e+.02*f)
    data[k+1]=255*(.41*c+.31*d+.19*e+.09*f)
    data[k+2]=255*(.53*e+.29*f+.18*b)
    data[k+3]=255*hash(i,j)
  }
  skyField=data
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}

const worldVertex=`
 varying vec3 world;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const atmosphere=`
 varying vec3 world;
 uniform float clock, evening;
 uniform vec3 sun;
 uniform sampler2D field;
 float sat(float x){return clamp(x,0.,1.);}
 vec3 pair(vec3 day,vec3 dusk){return mix(day,dusk,evening);}
 vec3 skyColour(vec3 d){
   float h=max(d.y,0.), core=sat(dot(sun,d));
   float warm=pow(sat(dot(normalize(sun.xz),d.xz)),4.);
   vec3 horizon=pair(vec3(.84,1.04,1.22),vec3(.42,.32,.39));
   horizon=mix(horizon,pair(vec3(1.86,1.52,1.15),vec3(1.32,.42,.185)),.22+.76*warm);
   vec3 blue=pair(vec3(.061,.271,.625),vec3(.014,.039,.119));
   vec3 glow=pair(vec3(1.,.81,.53),vec3(1.,.456,.17));
   float depth=1.-exp(-h*mix(10.6,11.3,evening));
   vec3 col=mix(horizon,blue,depth);
   col+=glow*(1.2*pow(core,16.)+3.6*pow(core,240.));
   return col;
 }
 vec3 solar(float l){
   return pair(vec3(1.,.91,.68),vec3(1.,.51,.18))*(16.*smoothstep(.999977,.999995,l));
 }`
const finish=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
const skies=atmosphere+`
 void main(){
   vec3 d=normalize(world-cameraPosition);
   float h=max(.001,d.y);
   vec2 uv=d.xz*vec2(.092,.082)/(h+.075)+vec2(.035+clock*.00053,.52-clock*.00021);
   vec2 bias=texture2D(field,uv*.63).rg-.5;
   uv+=bias*.11;
   vec2 sampleA=texture2D(field,uv).rg;
   vec2 sampleB=texture2D(field,uv*2.17+vec2(.16,.05)).rg;
   vec2 detail=texture2D(field,uv*5.74+sampleB*.076).rg;
   vec2 filament=texture2D(field,uv*vec2(14.8,9.1)+detail*.13).rg;
   float mass=sampleA.x*.55+sampleB.r*.22+.08*sampleA.g+.089*detail.g+.061*filament.x;
   float veil=smoothstep(.467,.584,mass)*smoothstep(.001,.095,h);
   float thick=smoothstep(.49,.79,mass);
   float relief=texture2D(field,uv+.031*sun.xz).r-sampleA.x+.11*(detail.g-filament.x);
   float facing=pow(sat(dot(d,sun)),4.);
   float edge=sat(.62-relief*2.9-thick*.54+facing*.21);
   vec3 cloud=mix(pair(vec3(.42,.53,.71),vec3(.042,.056,.12)),
                  pair(vec3(2.36,2.15,1.91),vec3(.54,.244,.171)),edge);
   cloud+=pair(vec3(.74,.64,.48),vec3(.85,.265,.12))*facing*(1.-thick);
   vec3 color=mix(skyColour(d),cloud,veil*.89);
   color+=solar(dot(d,sun))*(1.-.93*veil);
   gl_FragColor=vec4(color,1.);
 `+finish

const tideVertex=`
 uniform float clock;
 varying vec3 world;
 void main(){
   vec3 p=position;
   float a=dot(p.xz,vec2(.18,.37))+clock*.83;
   float b=dot(p.xz,vec2(-.32,.19))-clock*.7;
   p.y+=.095*sin(a)+.057*cos(b);
   world=(modelMatrix*vec4(p,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const tide=atmosphere+`
 uniform sampler2D land;
 void main(){
   vec3 V=normalize(cameraPosition-world);
   vec2 p=world.xz;
   float r=length(p);
   vec2 b=vec2(.013,-.019)*clock;
   vec2 w=texture2D(field,p*vec2(.003,.006)+.17*b).rg;
   vec2 q=vec2(p.x-.24*p.y,p.y+.31*p.x)*vec2(.021,.041)+(w-.5)*.047;
   vec2 a=texture2D(field,q+vec2(.18,.32)+b*.34,-.3).gb;
   vec2 c=texture2D(field,vec2(q.y,-q.x)*vec2(2.39,1.52)-b,-.45).gb;
   vec2 small=texture2D(field,p*vec2(.138,.19)+q*.53+.71*b,-.65).ba;
   vec2 slope=.137*(a-.5)+.151*(c-.5)+.061*(w-.5)+.171*(small-.5);
   float gust=smoothstep(.16,.76,w.r*.59+.41*w.g);
   slope*=mix(.68,1.28,gust);
   slope*=1.-.8*smoothstep(52.,620.,r);
   vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
   vec3 R=reflect(-V,N);
   float nv=sat(dot(N,V));
   float fresnel=.022+.978*pow(1.-nv,5.);
   float bearing=atan(p.x,-p.y)/6.2831853+.5;
   // First shoreline beyond this point. Its distance determines the apparent
   // height of reflected scrub in the water when seen at a grazing angle.
   vec3 bank=texture2D(land,vec2(bearing+.003*(a.r-.5),.5)).rgb;
   float shore=bank.r*1350.;
   float gap=shore-r;
   float height=max(bank.g*140.,.001);
   float slopeToIsland=height/max(1.,gap);
   float reflection=smoothstep(-1.,1.,gap)*smoothstep(.0,.016,height)*
      smoothstep(-.092,.06,slopeToIsland-abs(R.y));
   reflection*=bank.b*(1.-smoothstep(49.,289.,gap));
   // Mipmapped wave slopes flatten quickly at grazing angles. Keep the
   // last visible ripples at an intermediate scale on the open gulf.
   vec2 chop=texture2D(field,q*.79+.067*w.xy+b*.51,-1.63).gb;
   vec2 ruffle=texture2D(field,p*vec2(.0049,.021)+b*.27+w*.024,-1.21).gb;
   chop=mix(chop,ruffle,smoothstep(53.,203.,r));
   float cap=smoothstep(.56,.82,.46*chop.y+.34*c.y+.2*w.x);
   vec3 deep=pair(vec3(.009,.069,.121),vec3(.01,.025,.049));
   vec3 shoal=pair(vec3(.022,.189,.201),vec3(.022,.065,.081));
   float nearLand=max(1.-smoothstep(16.,89.,r+32.*(w.r-.5)),
     (1.-smoothstep(1.,33.,abs(gap)+14.*(w.x-.5)))*bank.b);
   // Shallow water catches the light over submerged shelves. Add short
   // cross-shore variation without introducing a pale ring around an island.
   float shoals=(1.-smoothstep(3.,43.,abs(gap)))*bank.b*smoothstep(.26,.68,ruffle.x);
   vec3 beneath=mix(deep,shoal,sat(nearLand+.47*shoals));
   vec3 glint=skyColour(vec3(R.x,max(.018,abs(R.y)),R.z));
   glint=mix(glint,pair(vec3(.045,.107,.115),vec3(.015,.028,.054)),reflection*.87);
   vec3 sea=mix(beneath*(.59+.66*w.x),glint,fresnel*mix(.283,.52,evening));
   float brine=.54+.53*chop.x+.42*chop.y;
   brine+=.31*(texture2D(field,p*vec2(.018,.055)+b*.43+.05*w,-2.1).b-.5)
      *(1.-smoothstep(140.,440.,r));
   sea=sea*brine+pair(vec3(.174,.221,.236),vec3(.084,.071,.064))*cap*gust;
   sea+=pair(vec3(.027,.106,.085),vec3(.006,.009,.014))*shoals;
   float sparkle=pow(sat(dot(R,sun)),565.);
   sea+=pair(vec3(3.6,2.71,1.72),vec3(3.7,1.6,.55))*sparkle*(1.-reflection);
   float turbulence=smoothstep(.28,.68,.34*w.x+.35*chop.g+.31*a.r);
   float foam=(1.-smoothstep(.8,8.6,abs(gap+5.*(chop.r-.5))))*turbulence;
   sea=mix(sea,pair(vec3(.83,1.,1.),vec3(.13,.19,.24)),foam*.57*bank.b);
   sea=mix(sea,pair(vec3(.241,.39,.52),vec3(.154,.098,.126)),smoothstep(126.,1170.,r)*.53);
   gl_FragColor=vec4(sea,1.);
 `+finish

// A periodic relief field for the smaller stands below the ridge canopy.
// Each treetop carries its own colour bias and an uneven skirt. The two
// slopes in BA let the tops catch changing light even in the pool reflection.
// Keep the CPU bytes across new briefs, release each GPU texture with its site.
let bushField
function treetops(T){
  const n=192,data=bushField||new Uint8Array(n*n*4)
  if(!bushField){
    for(let i=0;i<1110;i++){
      const x=n*hash(i,17),y=n*hash(i,25)
      const r=2.6+5.7*hash(i,31)**2,h=r*(.62+.5*hash(i,53))
      const tint=255*hash(i,73),bias=.7+.59*hash(i,79)
      for(let v=Math.floor(y-r);v<y+r;v++)for(let u=Math.floor(x-r);u<x+r;u++){
        const k=4*(((v+n)%n)*n+(u+n)%n)
        const a=(u-x)/r,b=(v-y)/r
        const z=h*(1.-a*a*bias-b*b/bias+.41*(hash(u+i,v)-.46))
        if(24*z>data[k]){data[k]=Math.min(255,z*24);data[k+1]=tint}
      }
    }
    for(let i=0;i<n*n;i++){
      const x=i%n,k=i*4
      const left=k+(x?-4:4*n-4),right=k+(x<n-1?4:4-4*n)
      const up=4*((i+n*n-n)%(n*n)),down=4*((i+n)%(n*n))
      data[k+2]=255*clamp(.5+.004*(data[left]-data[right]))
      data[k+3]=255*clamp(.5+.004*(data[up]-data[down]))
    }
    bushField=data
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}

const ridgeVertex=`
 attribute float along;
 varying vec3 world,facet;
 varying vec3 cover;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   // Unwrap each island locally for constant horizontal spacing in metres.
   facet=normal;cover=vec3(uv,along);
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const ridgeShade=atmosphere+`
 varying vec3 facet;
 varying vec3 cover;
 uniform sampler2D bush,cliff;
 void main(){
   vec3 ray=world-cameraPosition;
   float dist=length(ray);
   vec3 n=normalize(facet);
   if(dot(n,ray)>0.)n=-n;
   vec2 p=world.xz;
   float y=world.y+${-SEA};
   float crown=smoothstep(1.55,1.88,cover.y);
   float crest=smoothstep(.85,.992,cover.y)*(1.-crown);
   n=normalize(n+vec3(0.,crest*(.34+max(-n.y*2.,0.)),0.));

   vec2 at=vec2(cover.z,y+.085*length(p));
   vec3 macro=texture2D(field,p*.009).rgb;
   vec3 patchy=texture2D(field,at*.011).rgb;
   vec2 uv=(at+(patchy.rg-.5)*1.96)/32.;
   vec4 head=texture2D(bush,uv,-.54);
   vec4 twig=texture2D(bush,uv*1.78+vec2(.18,.35),-.63);
   // The foliage at the sunlit edge breaks into small, uneven sprays.
   // Stationary world coordinates keep this grain stable when turning.
   vec2 leaf=texture2D(field,at*.017,-.32).ba;
   vec2 rise=(head.ba-.5)*1.86+(twig.ba-.5)*1.08;
   vec2 side=normalize(vec2(-p.y,p.x));
   float edge=dot(rise,vec2(dot(sun.xz,side),sun.y));
   float top=.71*head.r+.29*twig.r;
   float lit=dot(n,sun);
   float stand=smoothstep(.2,.63,top);
   float colour=smoothstep(.2,.84,.34*cover.x+.34*macro.g+.41*head.g+.19*patchy.b-.15);
   vec3 canopy=mix(vec3(.014,.037,.019),vec3(.097,.132,.039),colour);
   canopy*=(.47+.68*stand+.38*twig.g)*(.51+.73*leaf.x+.26*leaf.y);
   vec3 ambient=pair(vec3(.29,.414,.51),vec3(.059,.083,.141));
   vec3 light=pair(vec3(1.43,1.23,.96),vec3(1.,.39,.126));
   float occlusion=.54+.46*smoothstep(.23,.64,macro.r*.58+.42*patchy.r);
   float facing=sat(lit+.52*edge+.39*(twig.g-.5)+.53*(leaf.y-.5));
   vec3 land=canopy*(ambient+light*facing)*occlusion;
   land*=mix(1.,smoothstep(1.79,2.83,cover.y),crown*.76);

   // Bush descends into gullies. On exposed shoulders, stratified ledges
   // open out above dark, wave-washed joints at the high tide mark.
   float reach=cover.y+.73*(patchy.r-.53)+.53*(macro.g-.5)+.35*(top-.41);
   reach+=.16*smoothstep(.71,.89,cover.y);
   float plant=max(max(crown,crest),smoothstep(.39,.594,reach)*smoothstep(.61,1.76,y));
   float dip=y+.041*cover.z+1.72*macro.r+.49*patchy.g;
   vec3 rough=texture2D(cliff,vec2(cover.z*.083,dip*.12)).rgb;
   vec3 band=texture2D(field,vec2(cover.z*.024,dip*.095)).rgb;
   float ledge=smoothstep(.17,.54,rough.r*1.12+band.g*.29+.12*patchy.b);
   vec3 rock=mix(vec3(.021,.019,.016),vec3(.42,.302,.185),ledge);
   rock*=.28+1.04*rough.r+.43*band.b+.2*leaf.y;
   rock*=mix(.14,1.,smoothstep(.24,1.68,y+patchy.y-.5));
   rock*=ambient+light*sat(lit+.61*(band.g-.5)+.72*(patchy.b-.5));
   land=mix(rock,land,plant);
   float haze=1.-exp(-.00043*dist*(.71+1.34*smoothstep(80.,1060.,dist)));
   vec3 mist=pair(vec3(.285,.39,.51),vec3(.096,.118,.185));
   mist+=pair(vec3(.23,.21,.15),vec3(.32,.086,.027))*pow(sat(dot(normalize(ray),sun)),5.);
   haze+=.018*(1.-smoothstep(1.,28.,y));
   gl_FragColor=vec4(mix(land,mist,sat(haze)),1.);
 `+finish

// Buffer several disconnected strips together. The same index order yields
// outward normals on polar strips and upward normals on the rectangular plot.
function strips(T) {
  const pos=[],uv=[],tri=[],along=[]
  function grid(nx,nz,point,omit){
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const [x,y,z,u=0,v=0,run]=point(i,j)
      if(run!==undefined)along.push(run)
      const a=pos.length/3,b=a+nx+1
      pos.push(x,y,z);uv.push(u,v)
      if(i<nx&&j<nz&&!omit?.(i,j))tri.push(a,b,a+1,b,b+1,a+1)
    }
  }
  function geometry(normals=true){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(along.length)g.setAttribute('along',new T.Float32BufferAttribute(along,1))
    g.setIndex(tri)
    if(normals)g.computeVertexNormals()
    return g
  }
  // Low, asymmetric dome caps break up the skyline. Their stems are
  // embedded in the ridge vertices and share the land's single draw call.
  function crown(x,y,z,r,seed,run) {
    along.push(run)
    const a=pos.length/3
    const u=.24+.49*hash(seed,53),radius=Math.hypot(x,z)
    pos.push(x+r*.08,y+r,z-r*.12)
    uv.push(u,2.91)
    for(let j=0;j<5;j++){
      const angle=TAU*j/5+seed
      const s=r*(.69+.37*hash(seed,j))
      const dx=Math.sin(angle)*s,dz=Math.cos(angle)*s
      pos.push(x+dx,y+r*(.42+.53*hash(j,seed)),z+dz)
      pos.push(x+1.32*dx,y-1.28*r,z+1.32*dz)
      uv.push(u,2.69,u,2.27)
      const d=(-z*dx+x*dz)/radius
      along.push(run+d,run+d*1.32)
      const b=a+1+j*2,c=a+1+((j+1)%5)*2
      tri.push(a,b,c,b,b+1,c,b+1,c+1,c)
    }
  }
  return {grid,geometry,crown}
}

function offshore(T,low){
  const forms=strips(T)
  const size=1024,shore=new Uint8Array(size*4)
  // No shore along an open water bearing.
  for(let i=0;i<size;i++)shore[4*i]=255
  function arc(from,to,radius,depth,rise,seed,cone=false) {
    const arcWidth=to-from,near=radius<500
    const n=Math.ceil(arcWidth*(near?(low?99:154):(low?39:68)))
    // Two rows just above and below the water keep the tide against the
    // platform. Give the seaward escarpment more detail than the lee side.
    const steps=low?5:8
    const m=near?steps+6:7
    function profile(angle){
      const s=(angle-from)/arcWidth
      const edge=smooth(s*8)*smooth((1-s)*7)
      const spurs=hills(angle*5.4+seed,seed)
      const x=s-.53
      // A distant low shield volcano with a two-lobed summit.
      const crest=cone?.18+.71*Math.exp(-26*x*x)+.094*Math.exp(-970*(x+.046)**2)+.097*Math.exp(-720*(x-.05)**2):
        .71+.16*Math.sin(s*12+seed)+.12*Math.sin(s*5.4)+.46*spurs
      const bay=hills(angle*3.2,seed+12.9)
      const scarp=smooth(.32-2.86*bay+.54*spurs+.29*Math.sin(angle*32))
      return [radius+depth*(spurs*.17+.13*Math.sin(17*angle+seed)+bay*.5),
        edge*rise*Math.max(.12,crest),scarp]
    }
    const columns=Array.from({length:n+1},(_,i)=>{
      const theta=from+arcWidth*i/n,run=theta*radius
      const [r,peak,scarp]=profile(theta)
      const cuts=hills(run*.085+seed,4.1)
      const exposure=smooth(.42+1.22*hills(run*.034,seed+3))
      const cliff=Math.min(peak*.81,1.16+(1.76+7.6*exposure)*scarp+2.3*cuts)
      const rim=depth*(.49+.077*Math.sin(6*theta+seed))
      return {x:Math.sin(theta),z:-Math.cos(theta),r,run,peak,scarp,cuts,cliff,rim}
    })
    forms.grid(n,m,(i,j)=>{
      const {x,z,r,run,peak,scarp,cuts,cliff,rim}=columns[i]
      const t=near?clamp((j-4)/steps):clamp(j/5)
      const fold=hills(run*.047+seed+t*.71,t*1.15)
      const block=hash(i+seed,j)
      const shelf=1.3+3.7*(1-scarp)
      const chasm=2.27*cuts+1.21*(block-.5)
      let y,d,cover=0
      if(j===m){
        d=depth;y=-1.9;cover=1
      }else if(j===m-1){
        d=rim+.58*(depth-rim);y=peak*.32-1.8;cover=1
      }else if(near&&j<4){
        // Broken rock aprons, wave-cut benches, then eroded bluffs.
        d=(j===0?-2.8:j===1?.1:j===2?shelf*.77:shelf)+chasm
        y=j===0?-1.75:j===1?-.23+.92*block:j===2?.18+1.56*block:.49*cliff
        y-=2.1*(1-smooth(peak*.21))
        cover=(1.-scarp*.67)*.71*j/3.
      }else if(near){
        d=mix(shelf+chasm,rim,t)+t*fold*5.6
        const folded=t*(1.-t)*peak*1.47*fold
        const brush=mix(.22,1.,smooth(t*8))*(.3+1.13*block)
        y=mix(cliff,peak,Math.pow(t,.79))+folded+brush-1.38*(1-smooth(peak*.19))
        cover=.76+.24*t
      }else{
        d=t*rim
        y=peak*(.88+.19*fold)*Math.pow(t,.87)-1.65
        cover=.64+.36*t
      }
      const radiusAtRow=r+d
      // Use the displaced crest to root each cap on the mesh.
      if(near&&j===m-2){
        columns[i].rootRadius=radiusAtRow
        columns[i].rootY=SEA+y
      }
      return [radiusAtRow*x,SEA+y,radiusAtRow*z,.55+.64*fold+.19*cuts,cover,run]
    })
    if(near){
      for(let i=1;i<n;i++){
        const {x,z,peak,rootRadius,rootY,run}=columns[i]
        if(peak<3.4||hash(i,seed+42)<.39)continue
        const h=.49+1.34*hash(i,seed+789)**1.45
        forms.crown(x*rootRadius,rootY-.17,z*rootRadius,h,i+seed,run)
      }
    }
    for(let k=Math.ceil((from/TAU+.5)*size);k<(to/TAU+.5)*size;k++){
      const [r,peak]=profile(((k+.5)/size-.5)*TAU)
      const j=(k%size+size)%size*4
      if(peak<1.3||shore[j]*1350/255<=r)continue
      shore[j]=Math.round(r/1350*255)
      shore[j+1]=Math.round(peak/140*255)
    }
  }
  arc(-3.45,-1.17,1030,109,79,20)
  arc(-1.30,-.597,712,150,56,2,true)
  arc(-.64,1.71,1040,131,77,14)
  arc(1.46,3.05,648,128,81,38)
  arc(-2.683,-1.034,173,77,24,8)
  arc(-.41,.84,340,118,35,21)
  arc(.47,2.18,154,67,23,53)
  arc(2.48,3.555,289,102,39,74)
  // When a promontory ends, the nearest bank jumps to the next island.
  // Taper the associated shoal and reflection before this discontinuity.
  for(let i=0;i<size;i++){
    const k=i*4
    let visibility=smooth((shore[k+1]-2)/12)
    for(let offset=-12;offset<=12;offset++){
      const neighbour=(i+offset+size)%size*4
      if(Math.abs(shore[k]-shore[neighbour])>17)
        visibility=Math.min(visibility,smooth((Math.abs(offset)-2)/9))
    }
    shore[k+2]=255*visibility
  }
  const map=new T.DataTexture(shore,size,1)
  map.magFilter=map.minFilter=T.LinearFilter
  map.wrapS=T.RepeatWrapping;map.needsUpdate=true
  return {map,geometry:forms.geometry()}
}

function waterMesh(T,low){
  const ring=strips(T),n=low?60:94,m=low?34:48
  ring.grid(n,m,(i,j)=>{
    const theta=TAU*i/n,r=1440*Math.pow(j/m,2.72)
    return [r*Math.sin(theta),SEA,-r*Math.cos(theta)]
  })
  return ring.geometry(false)
}

function siteHeight(deck){
  function edge(x,z){
    return Math.hypot(Math.max(0,deck.x0-x,x-deck.x1),Math.max(0,deck.z0-z,z-deck.z1))
  }
  function height(x,z){
    const d=Math.max(0,edge(x,z)-2.8)
    const erosion=d<.01?0:smooth(d*.48)*hills(.212*x,.212*z)
    return -.12-d*(.16+.055*d)+erosion*(.28+.035*d*d)
  }
  function pasture(x,z){
    const variation=.86*hills(.7*x+140,.74*z)+.43*noise(4.39*x,4.39*z)
    return smooth((edge(x,z)+variation-1.48)*1.34)
  }
  return {edge,height,pasture}
}

function plot(ctx,field,maps) {
  const {T,low,layout}=ctx,{pool,deck}=layout
  const {height,pasture,edge}=field
  // Include the exact opening in the grid. Every face under the water
  // footprint is absent, even when the user drags either dimension.
  function axis(a,b,u,v) {
    const points=[a,b]
    const n=low?55:86
    for(let i=0;i<=n;i++){
      const s=2*i/n-1
      points.push((a+b)/2+s*((b-a)/2+3.8+17*Math.abs(s)**4))
    }
    if(pool)points.push(u,v)
    return [...new Set(points)].sort((x,y)=>x-y)
  }
  const xs=axis(deck.x0,deck.x1,pool?.x0,pool?.x1)
  const zs=axis(deck.z0,deck.z1,pool?.z0,pool?.z1)
  const ground=strips(T),cover=[]
  ground.grid(xs.length-1,zs.length-1,(i,j)=>{
    const x=xs[i],z=zs[j],y=height(x,z)
    const occlusion=.47+.53*smooth(edge(x,z)*3.1)
    cover.push(pasture(x,z),smooth((-y-.42)*.43),occlusion)
    return [x,y,z,x,z]
  },(i,j)=>pool&&xs[i]>=pool.x0&&xs[i+1]<=pool.x1&&zs[j]>=pool.z0&&zs[j+1]<=pool.z1)
  const g=ground.geometry()
  g.setAttribute('growth',new T.Float32BufferAttribute(cover,3))
  const soil=new T.MeshStandardMaterial({map:maps.chips,roughness:.93})
  soil.onBeforeCompile=shader=>{
    shader.uniforms.rockLayer={value:maps.rock}
    shader.uniforms.turfLayer={value:maps.grass}
    shader.vertexShader='attribute vec3 growth; varying vec3 vCover; varying vec3 vGround;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vCover=growth;vGround=position;')
    shader.fragmentShader='uniform sampler2D rockLayer,turfLayer; varying vec3 vCover; varying vec3 vGround;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 footprint=vGround.xz;
        vec3 chips=texture2D(map,footprint*.78).rgb;
        vec3 turf=texture2D(turfLayer,footprint*.175).rgb;
        vec3 stone=texture2D(rockLayer,(footprint+.24*vGround.y)*.24).rgb;
        float growth=smoothstep(.17,.89,vCover.x+(chips.r-.25)*.55);
        vec3 litter=texture2D(turfLayer,footprint*1.34).rgb;
        float detail=.57+min(1.,litter.r*2.45)+.42*(chips.g-.26);
        turf*=mix(1.,detail,.64);
        stone*=mix(.68,1.19,smoothstep(.02,.55,chips.r+litter.g*.45));
        vec3 mulch=chips*vec3(.219,.191,.148)*(.86+.92*turf.r);
        vec3 bed=mix(mulch,turf*vec3(.49,.78,.96),growth);
        diffuseColor.rgb*=mix(bed,stone*.71,vCover.y)*vCover.z;
      `)
  }
  const mesh=new T.Mesh(g,soil)
  mesh.receiveShadow=true;mesh.name='Mulch, grass and exposed rock'
  return mesh
}

// Local irregular stone clusters. A single vertex buffer covers small chips,
// larger fractured greywacke by the beds and rock shelves along the water.
function boulders(ctx,field,map,random) {
  const {T,low,layout:{deck}}=ctx
  const pos=[],uv=[],col=[],norm=[]
  const garden=ctx.plan?.garden
  const roots=garden?.count?beds(deck,Math.min(200,Math.round(garden.count)),garden.style):[]
  const stock=[0,1].map(k=>new T.IcosahedronGeometry(1,k))
  const p=new T.Vector3(),edgeA=new T.Vector3(),edgeB=new T.Vector3(),normal=new T.Vector3()
  const corners=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  function rock(x,z,r,flat) {
    const ground=field.height(x,z)
    const rot=random()*TAU,c=Math.cos(rot),s=Math.sin(rot)
    const ratio=.57+random()*.42,h=flat?.31:.45+.24*random()
    const tilt=(random()-.5)*.28
    const seed=random()*13,tint=.42+.54*random()
    // Keep the deterministic scatter, but leave a clear root collar and
    // paving edge. The displaced rock shell reaches up to 1.15 radii.
    const edge=field.edge(x,z)
    if(edge<4.5){
      r=Math.min(r,edge*.86)
      for(const root of roots){
        const dx=x-root.x,dz=z-root.z,reach=r*1.16+Math.min(.26,root.radius*.45)
        if(dx*dx+dz*dz<reach*reach)r-=(reach-Math.hypot(dx,dz))/1.16
        if(r<.024)return
      }
    }
    // Fully submerged clusters never appear through the opaque tide.
    if(ground+r<SEA-.18)return
    const shape=stock[r>.29?1:0].attributes.position
    for(let i=0;i<shape.count;i+=3){
      for(let j=0;j<3;j++){
        p.fromBufferAttribute(shape,i+j)
        const m=.82+.33*noise(5.25*p.x+seed,4.6*p.z+.46*p.y)
        const X=p.x*m,Z=p.z*m*ratio
        const y=Math.min(.61,(p.y*m-.07))*h+tilt*X
        corners[j].set(c*X-s*Z,y,c*Z+s*X)
      }
      edgeA.subVectors(corners[1],corners[0]);edgeB.subVectors(corners[2],corners[0])
      normal.crossVectors(edgeA,edgeB).normalize()
      for(const v of corners){
        const y=ground+v.y*r
        pos.push(x+v.x*r,y,z+v.z*r)
        p.copy(v).normalize().lerp(normal,.57).normalize()
        norm.push(p.x,p.y,p.z)
        uv.push(seed+(v.x+.57*v.y)*r*.73,seed+(v.z-.68*v.y)*r*.73)
        const shade=tint*(.38+.62*smooth((v.y+.15)*3))*mix(.39,1,smooth(y-SEA-.01))
        col.push(shade*.92,shade,shade*1.05)
      }
    }
  }
  function scatter(offset){
    const a=random(),b=random()
    if(a<.5)return [mix(deck.x0,deck.x1,b),a<.25?deck.z0-offset:deck.z1+offset]
    return [a<.75?deck.x0-offset:deck.x1+offset,mix(deck.z0,deck.z1,b)]
  }
  for(let i=0;i<(low?22:40);i++){
    const [x,z]=scatter(.65+1.92*random())
    const r=.15+random()**2*.65
    rock(x,z,r,false)
    for(let j=0;j<4;j++){
      const dx=(random()-.5)*r*3,dz=(random()-.5)*r*3
      if(field.edge(x+dx,z+dz)>.2)rock(x+dx,z+dz,r*(.2+.33*random()),true)
    }
  }
  for(let i=0;i<(low?115:250);i++){
    const [x,z]=scatter(.1+1.87*random())
    rock(x,z,.026+.11*random()**2,false)
  }
  // Bedrock breaks through on the shoulders of the slope. Vary the
  // spacing so bare turf remains between these short seams of stone.
  for(let i=0;i<(low?12:23);i++){
    const [x,z]=scatter(3.35+2.1*random())
    const a=random()*TAU, radius=.37+.57*random()
    for(let j=0;j<4;j++){
      const h=j*.42
      rock(x+h*Math.cos(a),z+h*Math.sin(a),radius*(1-.21*j),j>0)
    }
  }
  for(let i=0;i<(low?58:128);i++){
    const a=random()*TAU,d=13+random()*5
    const x=Math.cos(a)*d+mix(deck.x0,deck.x1,.5+.48*Math.cos(a))
    const z=Math.sin(a)*d+mix(deck.z0,deck.z1,.5+.48*Math.sin(a))
    rock(x,z,.62+2.1*random(),true)
  }
  stock.forEach(g=>g.dispose())
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const mat=new T.MeshStandardMaterial({map,roughness:.82,vertexColors:true,side:T.FrontSide})
  const mesh=new T.Mesh(g,mat)
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.name='Greywacke outcrops and gravel'
  return mesh
}

// Low understorey. Each blade has a dark root and a tapering lit edge.
// The taller plants and trees in planting.mjs use the same flat root bed.
function groundcover(ctx,field,random,time,growth) {
  const {T,low,layout:{deck}}=ctx
  const pos=[],col=[],norm=[],off=[]
  const spanX=deck.x1-deck.x0+10.4,spanZ=deck.z1-deck.z0+10.4
  for(let i=0;i<(low?2500:5750);i++){
    const x=deck.x0-5.2+spanX*random(),z=deck.z0-5.2+spanZ*random()
    const d=field.edge(x,z)
    if(d<.12||d>5.3)continue
    const density=.09+field.pasture(x,z)*(.38+.88*noise(x*1.84,z*1.84))
    if(random()>density)continue
    const size=.073+.193*random()**2
    const tint=.57+.57*random(),straw=random()>.7
    const red=tint*(straw?.51:.178),green=tint*(straw?.358:.225),blue=tint*(straw?.14:.046)
    for(let j=0;j<5;j++){
      const angle=random()*TAU,s=Math.sin(angle),c=Math.cos(angle)
      const r=.058*random(),h=size*(.37+.78*random()),w=.005+.012*random()
      const X=x+c*r,Z=z+s*r,Y=field.height(X,Z)-.009
      pos.push(X+w*s,Y,Z-w*c,X-w*s,Y,Z+w*c,X+h*c*.54,Y+h,Z+h*s*.54)
      col.push(red*.26,green*.26,blue*.26,red*.27,green*.27,blue*.27,red,green,blue)
      norm.push(.48*c,.851,.48*s,.48*c,.851,.48*s,.22*c,.961,.22*s)
      off.push(0,0,h)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setAttribute('tip',new T.Float32BufferAttribute(off,1))
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.945})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.seaClock=time;shader.uniforms.growth=growth
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;')
    shader.vertexShader='attribute float tip;uniform float seaClock,growth;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        vec3 transformed=position;
        float gust=sin(position.x*1.4+position.z*.84+seaClock*1.48);
        float blade=smoothstep(.14,.81,growth+.118*gust);
        transformed.y-=tip*(1.-blade);
        transformed.x+=tip*blade*.14*gust;
      `)
  }
  const mesh=new T.Mesh(g,mat)
  mesh.name='Wind through short grass';mesh.receiveShadow=true
  return mesh
}

export function site(ctx) {
  const {T,group,layout,low,tex,reduced}=ctx
  let seed=610357
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  const maps={grass:tex('aerial_grass_rock.webp'),chips:tex('chips-color.webp'),rock:tex('rock_face_03.webp')}
  const field=siteHeight(layout.deck),islands=offshore(T,low),skyNoise=weather(T)
  const uniforms={
    sun:{value:new T.Vector3(-13,10,6).normalize()},clock:{value:0},evening:{value:0},
    field:{value:skyNoise},land:{value:islands.map},bush:{value:treetops(T)},cliff:{value:maps.rock}
  }
  const growth={value:1}
  function shader(name,geometry,vertexShader,fragmentShader,extra={}){
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,...extra})
    const mesh=new T.Mesh(geometry,mat);mesh.name=name
    group.add(mesh)
    return mesh
  }
  const sky=shader('Aotearoa afternoon',new T.SphereGeometry(1570,22,11),worldVertex,skies,
    {depthWrite:false,side:T.BackSide})
  sky.renderOrder=25;sky.frustumCulled=false
  shader('Headlands and outer islands',islands.geometry,ridgeVertex,ridgeShade)
  const gulf=shader('Wind lanes on the gulf',waterMesh(T,low),tideVertex,tide)
  gulf.renderOrder=3
  const ground=plot(ctx,field,maps)
  const rocks=boulders(ctx,field,maps.rock,random)
  const blades=groundcover(ctx,field,random,uniforms.clock,growth)
  group.add(ground,rocks,blades)
  function update(t,build=1,evening=0){
    uniforms.clock.value=reduced?0:t
    uniforms.evening.value=evening
    if(ctx.plan?.louvre)uniforms.sun.value.copy(ctx.sun.position).normalize()
    else uniforms.sun.value.set(-13,10-8.6*evening,6).normalize()
    growth.value=build
    rocks.position.y=-.8*(1-smooth(build*1.6))
    blades.visible=build>.04
  }
  return {update,dispose(){skyNoise.dispose();islands.map.dispose();uniforms.bush.value.dispose()}}
}

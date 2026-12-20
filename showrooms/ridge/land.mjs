// A west-facing ridge above a fictional Hauraki Gulf inlet. Metres. The
// platforms are part of the slope, so roots, buttresses and stones all
// meet the same surface, even from the uphill side.
const {PI,sin,cos,abs,min,max,pow,hypot,floor}=Math
const tau=PI*2,sea=-15
function ease(x){x=max(0,min(1,x));return x*x*(3-2*x)}
// The clear opening of the stacked living sliders is x = -1.94 to +.55.
// Three runs of twelve rises, with a level stone landing at each turn
// in grade. Both the garden terrain and camera use this centreline.
export const entryX=-.52
const track=()=>entryX
const pitch=.28,rise=.183,run=11*pitch,rest=1.24,period=run+rest
export function entryGrade(z){
 const d=max(0,z-3.5)
 const flight=min(2,max(0,floor((d-.5*pitch)/period)))
 return 3.2-rise*12*(flight+easeRun(d-flight*period))
}
function easeRun(d){return min(1,max(0,(d-rest+.5*pitch)/(12*pitch)))}
export function height(x,z){
 const r=hypot(x,z)
 const d=max(abs(x)-10.1,abs(z)-3.7)
 const undulation=.42*sin(.62*x+.23*z)+.33*cos(.74*z-.5*x)+.16*sin(1.49*x+1.67*z)
 const slope=1.9-.32*z-.114*x-.32*max(0,-z-4)
 const hillside=slope+ease(d/5)*(undulation+1.4*sin(x*.16-.6)*cos(z*.1))
 const bluff=min(hillside,2.96+max(0,d)*.56)
 // Read the grade across the section, retaining the original bay below it.
 const spanX=ease((x+15.3)/5)*(1-ease((x-11.3)/6))
 const strength=spanX*(1-ease((abs(z)-3.7)/5.24))
 const h=x< -1.62?2.78-.076*(x+9.15):x<2.91?1.57-.102*(x+1.62):.552-.101*(x-2.91)
 const shelf=min(h,.585+max(0,2.76-x,x-8.42,abs(z)-3.64)*1.95)
 const platform=bluff+(shelf-bluff)*strength
 const raw=platform-(23+max(0,platform))*ease((r+3.4*sin(x*.32)+sin(z*.44)*5-19)/29)
 const dx=abs(x-track(z))
 const apron=ease((z-3.42)/1.34)*ease((20.4-z)/2.1)*(1-ease((dx-.96)/2.54))
 // The coarser phone terrain spans the final change in slope. Allow
 // room for that chord under the bottom landing, then meet the path.
 const cut=.257+.141*ease((z-14.91)/1.11)-.38*ease((z-16.85)/1.04)
 const grade=entryGrade(z)-cut-.17*ease((dx-.74)/1.14)
 return raw+(min(grade,2.87+max(0,z-3.5)*.44)-raw)*apron
}

export function landscape({T,scene,low,tex}){
 const group=new T.Group()
 group.name='Ridge vegetation and coast';scene.add(group)
 const V=(...a)=>new T.Vector3(...a),up=V(0,1,0)
 const at=(x,z)=>V(x,height(x,z),z)
 const offset=(p,a,d,y)=>V(p.x+d*cos(a),p.y+y,p.z+d*sin(a))
 const dusk={value:0},elapsed={value:0}
 let seed=140918
 const R=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const choose=a=>a[floor(R(0,a.length))]
 const asset=file=>'/agency-home/pavilion/assets/'+file+'.webp'
 const colors=new Map()
 function color(hex){
  if(!colors.has(hex))colors.set(hex,new T.Color(hex))
  return colors.get(hex)
 }
 function draw(name,g,m,cast=false,receive=false){
  const node=new T.Mesh(g,m)
  node.name=name;node.castShadow=cast;node.receiveShadow=receive;group.add(node)
  return node
 }
 function batch(verge=false){
  const p=[],uv=[],c=[],index=[]
  function put(q,hex,k=1,u=0,v=0){
   const n=p.length/3,l=color(hex)
   // Gently turn the outer leaves away from the handrail, including
   // the extra six centimetres of tip motion at full gust.
   let x=q.x
   if(verge&&q.z>3.31&&q.z<17.94){
    const dx=x-entryX
    if(abs(dx)<1.14)x=entryX+(dx<0?-1:1)*(.876+.264*(abs(dx)/1.14)**4)
   }
   p.push(x,q.y,q.z);c.push(l.r*k,l.g*k,l.b*k);uv.push(u,v);return n
  }
  function quad(a,b,d,e){index.push(a,d,b,b,d,e)}
  function geo(normals=true){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(c,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(index);if(normals)g.computeVertexNormals()
   return g
  }
  return {put,quad,geo,index}
 }
 // One small, seamless noise field for cirrus, the cloud banks, gulf
 // ripples and haze. No colour plate is used behind the building.
 const pixels=new Uint8Array(128*128)
 for(let i=0;i<pixels.length;i++)pixels[i]=R(0,256)
 function field(data,n){
  const t=new T.DataTexture(data,n,n,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=t.needsUpdate=true
  return t
 }
 const air=field(pixels,128)
 const shoreBytes=new Uint8Array(512*4)
 const shore=new T.DataTexture(shoreBytes,512,1)
 shore.minFilter=shore.magFilter=T.NearestFilter
 shore.wrapS=T.RepeatWrapping
 const atmos={air:{value:air},dusk,elapsed,shore:{value:shore}}
 const vertexShader=`
 varying vec3 w;
 void main(){
  w=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`
 function weather(name,geometry,main){
  const mat=new T.ShaderMaterial({vertexShader,uniforms:atmos,side:T.DoubleSide,
   fragmentShader:`
   varying vec3 w;
   uniform sampler2D air,shore;
   uniform float dusk,elapsed;
   float noiseAt(vec2 p){return texture2D(air,(p+.5)/128.).r;}
   float cloud(vec2 p){
    return .47*noiseAt(p)+.25*noiseAt(p*2.07)+.15*noiseAt(p*4.27)+.084*noiseAt(p*8.66)+.046*noiseAt(p*17.4);
   }
   // Blend visibility after projecting the two banks. Interpolating their
   // distances instead creates a phantom wall between separate islands.
   vec2 bankLight(float bearing,float radius,float slope){
     vec3 bank=texture2D(shore,vec2(bearing,.5)).rgb;
     // The waterline and crest have different ranges. A rising slope
     // reflects below the ridge, all the way to its foot at low tide.
     float gap=765.*bank.r-radius;
     float intercept=51.*bank.g/max(gap+128.*bank.b,2.);
     float visible=smoothstep(-.065,.075,intercept-slope)
          *smoothstep(-14.,-2.,gap)*exp(-.012*max(gap,0.))
          * (1.-smoothstep(240.,545.,765.*bank.r))*smoothstep(.0,.14,bank.g);
     return vec2(visible,(1.-smoothstep(0.,36.,abs(gap)))*step(.01,bank.g));
   }
   void main(){
    vec3 d=normalize(w-cameraPosition);
    vec3 col;
    ${main}
    gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(2.2)),1.);
    #include <colorspace_fragment>
   }`})
  return draw(name,geometry,mat)
 }
 const sky=weather('High cloud and afterglow',new T.SphereGeometry(1710,24,12),`
   float h=max(.0,d.y);
   float west=pow(max(0.,dot(normalize(d.xz+vec2(.00001)),normalize(vec2(18.,27.)))),5.);
   float glow=exp(-13.*h);
   vec2 p=d.xz*vec2(1.64,1.52)/(h+.18)+vec2(42.24+elapsed*.006,7.3);
   vec2 off=vec2(noiseAt(p*.78),noiseAt(p*.67+5.))-.5;
   p+=off*.78;
   float a=cloud(p),b=cloud(p*vec2(2.7,1.75)+vec2(28.,1.));
   float density=.48*a+.38*b+.14*cloud(5.1*p);
   float cover=smoothstep(.467,.602,density)*smoothstep(.019,.12,h);
   float facing=clamp((density-cloud(p+vec2(-.06,.08)))*2.6+.63-1.95*(density-.53),0.,1.);
   vec3 duskSky=mix(vec3(.96,.834,.69),vec3(.19,.38,.56),1.-exp(-4.85*h));
   duskSky+=vec3(.003,.05,.106)*exp(-75.*(h-.16)*(h-.16));
   duskSky+=west*vec3(.17,.058,-.064)*exp(-3.*h);
   vec3 day=mix(vec3(.875,.926,.958),vec3(.19,.49,.75),1.-exp(-4.7*h));
   vec3 lastLight=mix(vec3(.35,.443,.536),vec3(.98,.777,.593),facing*(.36+glow+west*.41));
   vec3 white=mix(vec3(.586,.678,.774),vec3(1.,.977,.936),facing);
   col=mix(mix(day,duskSky,dusk),mix(white,lastLight,dusk),cover*.72);
   float core=max(0.,dot(d,normalize(vec3(18.,22.-17.*dusk,27.))));
   col+=vec3(.79,.64,.37)*(pow(core,220.)*.33+smoothstep(.99995,.99999,core))*(1.-.82*cover);
 `)
 sky.material.depthWrite=false;sky.renderOrder=50;sky.frustumCulled=false
 const tide=weather('Sheltered gulf',new T.PlaneGeometry(3280,3280).rotateX(-PI/2),`
   float distanceToShore=length(w.xz);
   // Two wind directions in metres. Sample at an angle to the glass
   // line and attenuate subpixel waves as the view approaches the horizon.
   vec2 q=mat2(.84,.543,-.543,.84)*w.xz;
   float fetch=cloud(.023*q+elapsed*vec2(.006,.003));
   float shelter=smoothstep(.19,.82,fetch);
   float distanceFade=1.-smoothstep(69.,383.,distanceToShore);
   vec2 advect=vec2(-.21,.43)*elapsed;
   float swell=noiseAt(.165*q+advect*.19);
   // Long wind lanes and crossing capillary waves, filtered by the
   // projected footprint. Preserve small highlights in sheltered water.
   vec2 drift=vec2(q.x+.8*swell,q.y+.45*fetch);
   float lane=noiseAt(drift*vec2(.051,.21)+advect*.16+swell*.62);
   float chopA=noiseAt(drift*vec2(.92,1.75)+advect);
   float chopB=noiseAt(mat2(1.92,-2.16,1.27,2.63)*q-advect*1.3);
   float ripples=.55*chopA+.45*chopB;
   // Metre-scale cross chop disappears in the footprint of a shallow
   // viewing ray. Carry the wind across the inlet on longer, curved fronts.
   // Both noise bands share a drift but travel at different speeds.
   vec2 reach=w.xz+vec2(7.*fetch,5.*lane+2.8*swell);
   float catspaw=noiseAt(reach*vec2(.038,.31)+elapsed*vec2(.019,.083));
   float crest=noiseAt(mat2(.093,.134,-.072,.72)*reach+elapsed*vec2(.012,.28));
   float band=.62*(catspaw-.5)+.38*(crest-.5);
   float midSea=1.-smoothstep(185.,710.,distanceToShore);
   float slope=((ripples-.5)*(.39+.64*shelter)*(.34+.66*distanceFade)
               +.39*band*midSea)*(.75+.54*lane);
   float grazing=exp(-4.05*max(0.,-d.y+.152*slope));
   float facing=max(0.,dot(normalize(d.xz+vec2(.00001)),normalize(vec2(18.,27.))));
   vec3 deep=mix(vec3(.023,.363,.413),vec3(.048,.202,.259),dusk);
   vec3 reflected=mix(vec3(.55,.739,.831),vec3(.426,.614,.707),dusk);
   vec3 horizon=mix(vec3(.811,.892,.925),vec3(.933,.824,.686),dusk);
   col=mix(deep,reflected,grazing);
   col=mix(col,horizon,.86*pow(grazing,4.1));
   // At a grazing angle the bright faces return sky and the low faces
   // show the blue-green water. Maintain the sign of the Fresnel response.
   col+=vec3(.098,.088,.076)*(lane-.52)*midSea;
   col-=vec3(.083,.068,.041)*band*midSea;
   col+=.095*(fetch-.5)+.036*(swell-.5)*distanceFade-.035*slope;
   float bearing=atan(w.x,-w.z)/6.283185+.5;
   float viewSlope=-d.y+.28*slope+.048*(swell-.5);
   float texel=(bearing+.003*slope)*512.-.5;
   float u=(floor(texel)+.5)/512.;
   vec2 light=mix(bankLight(u,distanceToShore,viewSlope),
                  bankLight(u+1./512.,distanceToShore,viewSlope),fract(texel));
   float mirrored=light.x;
   // Gently broken shallows. Avoid a continuous bright outline around land.
   float fringe=smoothstep(.28,.84,fetch*.53+.29*lane+.18*swell);
   light.y*=fringe;
   col=mix(col,mix(vec3(.105,.289,.31),vec3(.116,.235,.269),dusk),
      mirrored*(.89-.36*chopA));
   col+=vec3(.0,.066,.041)*light.y*(1.-.85*mirrored)*(1.-.71*dusk);
   col=mix(col,horizon,smoothstep(650.,1680.,distanceToShore)*.76);
   float path=pow(facing,55.)*exp(-10.*abs(viewSlope-.145));
   col+=vec3(.78,.411,.14)*dusk*path*(.35+1.28*smoothstep(.57,.83,ripples));
   float glitter=smoothstep(.70,.92,ripples)*smoothstep(.32,.72,lane);
   float broken=smoothstep(.147,.375,band+.56*(ripples-.5));
   float sheen=broken*smoothstep(.42,.73,lane)*midSea;
   col+=mix(vec3(.135,.167,.153),vec3(.113,.109,.087),dusk)*sheen;
   col+=vec3(.58,.63,.62)*glitter*distanceFade*(.52-.29*dusk);
   col+=vec3(1.,.79,.47)*dusk*path*glitter*1.85;
   vec2 scatter=vec2(1.93*(chopA-.5),4.8*(chopB-.5));
   float wake=length((w.xz-vec2(38.,91.)+scatter)/vec2(5.1,3.71));
   float wakeB=length((w.xz-vec2(-66.,119.)+scatter)/vec2(4.11,3.03));
   float wakeC=length((w.xz-vec2(-48.,139.)+scatter)/vec2(3.9,3.4));
   col*=1.-.58*(1.-smoothstep(0.,1.31,min(wake,min(wakeB,wakeC))));
 `)
 tide.position.y=sea
 // Independent irregular ridges leave navigable channels between headlands.
 const land=batch()
 // Isolate the original planting sequence from coastline tessellation.
 const coastSeed=seed
 // Each spine has its own elevations and shoreline setbacks, in metres.
 // The samples describe a fictional inlet, not surveyed topography.
 function profile(stations,t){
  const last=stations.length-1,u=t*last,i=min(last-1,floor(u)),v=u-i
  const a=stations[max(i-1,0)],b=stations[i],c=stations[i+1],d=stations[min(last,i+2)]
  return b+.5*v*((c-a)+v*((2*a-5*b+4*c-d)+v*(3*(b-c)+d-a)))
 }
 function island(a,radius,span,phase,peaks,bays){
  const near=radius<360
  const n=near?(low?94:154):(low?49:91),m=near?(low?6:9):(low?4:7)
  for(let i=0;i<=n;i++){
   const t=i/n,angle=a+(t-.5)*span
   const head=max(0,profile(peaks,t))
   const foot=radius+profile(bays,t)+min(1,head/4)*(2.6*cos(53*t+phase)+1.24*sin(94*t+phase))
   // Bring short bluffs closer to the shore. Leave long fingers
   // between them to break up the convex, equally rounded skyline.
   const bluff=ease(.44+.61*cos(21*t+phase)+.23*sin(47*t-phase))
   const shoulder=.425+.092*sin(phase+8*t)+.057*cos(16*t)-.212*bluff
   const depth=min(138,radius*.35)*(.82+.19*cos(t*16+phase))
   const j0=floor((angle/tau+.5)*512)
   const j1=floor((angle/tau+.5+span/n/tau)*512)
   for(let o=j0;o<=j1;o++){
    const id=((o+512)%512)*4
    if(head>.65&&foot<765&&(!shoreBytes[id]||shoreBytes[id]>foot/3)){
     shoreBytes[id]=Math.round(foot/3)
     shoreBytes[id+1]=min(255,Math.round(head*5))
     shoreBytes[id+2]=Math.round(depth*shoulder*255/128)
    }
   }
   for(let j=0;j<=m;j++){
    const v=j/m,rad=foot+depth*v
    const across=v<shoulder?v/shoulder:(1-v)/(1-shoulder)
    const slope=pow(max(0,sin(.5*PI*across)),.87+.15*sin(phase+13*t))
    const fold=sin(phase*3+33*t+v*4)+.51*cos(68*t-5*v)+.25*sin(121*t+v)
    const grain=ease(head/3)*(near?R(-.57,.51):R(-.29,.29))
    const spur=.071*sin(38*t+phase+v*6)+.036*cos(86*t-7*v+phase)
    const y=sea+(head+1.35)*slope*(1+.043*fold+spur)-1.35+grain
    const shade=.82+.074*fold+.096*cos(16*t+v*4+phase)+R(-.04,.04)
    const idx=land.put(V(sin(angle)*rad,y,-cos(angle)*rad),0xffffff,shade,t*span*radius+phase*51,y+15+v*depth*.31)
    if(i&&j)land.quad(idx-m-2,idx-1,idx-m-1,idx)
   }
  }
 }
 // A low saddle, a bluff and a distant gap to open water line up
 // differently from the living room, the entry and the bay lookout.
 ;[[-.327,973,.747,4.1,[0,23,41,39,53,48,34,18,9,0],[0,-40,67,-18,12]],
   [.452,1080,.617,1.91,[0,12,16,31,33,25,27,0],[0,71,-39,20]],
   [-.36,474,.83,2.98,[0,13,17,18,12,22,24,19,9,7,2,0],[0,-48,-7,20,3,-30,-5]],
   [.372,508,.43,4.8,[0,4,5,14,16,12,13,20,12,0],[24,0,-58,14,-12]],
   [-.617,193,.92,3.38,[0,6,15,10,12,14,16,13,10,5,6,5,1,1.5,0],[0,-32,14,23,8,18,-10,4,-17]],
   [.598,190,.676,5.22,[0,1.2,4.9,5,4,7,8,11,9,16,12,5,0],[0,12,6,-20,-19,21,6]],
   [1.16,420,1.09,3.,[0,13,22,28,26,23,14,28,17,0],[12,-60,-30,33,38,0]],
   [1.63,208,.72,2.14,[0,3,9,9,7,14,12,9,5,0],[8,-6,19,-6,-27,11]],
   [2.41,832,1.48,1.43,[0,8,17,15,35,43,39,21,16,7,0],[20,-55,46,70,-28]],
   [2.49,314,.98,4.73,[0,15,13,9,12,19,16,8,7,2,0],[0,31,-41,14,-18,0]],
   [3.47,596,.66,4.2,[0,5,7,19,24,17,13,9,0],[0,14,-16,41,22]],
   [3.85,209,.87,1.91,[0,4,10,12,15,9,8,13,8,0],[16,-13,0,-40,25]],
   [4.67,512,1.14,2.38,[0,13,24,15,10,16,22,17,0],[4,-18,25,-34,12]],
   [5.14,152,.71,2.62,[0,3,6,4,8,9,8,3,0],[0,19,-8,-5,8]]].forEach(a=>island(...a))
 seed=coastSeed
 // The previous ten ridges consumed two samples per vertex.
 for(let i=0;i<10*(low?61*6:85*7)*2;i++)R()
 shore.needsUpdate=true
 const islandNode=weather('Offshore headlands',land.geo(),`
   float l=length(w.xz);
   float above=w.y+15.;
   // Map by distance along and up the bank. Projecting everything
   // vertically streaks the bluffs at steep viewing angles.
   vec2 plane=ridgeUV;
   vec2 grove=plane*vec2(.062,.08);
   float fold=cloud(grove);
   float f=noiseAt(grove*.32+4.2);
   float fineCrown=noiseAt(plane*.97);
   float crown=noiseAt(plane*.48)+.51*fineCrown;
   float thicket=noiseAt(plane*.16+vec2(f,fold)*1.9);
   // Filter the smallest relief as the bank recedes. The second sample
   // follows the sun across the canopy, picking up sheltered slopes.
   float groveDetail=1.-smoothstep(.55,2.8,length(fwidth(plane)));
   float shadeEdge=noiseAt(plane*.48+vec2(-.36,.41));
   float shelter=(crown-.51*fineCrown-shadeEdge)*groveDetail;
   float shoreGrove=smoothstep(.04,.93,thicket+.18*(crown-.73));
   float windward=clamp(.42+.38*dot(terrainNormal,normalize(vec3(.68,.33,.65)))+.5*(shade-.79),.07,1.);
   float haze=1.-exp(-max(0.,l-55.)*.00177);
   vec3 bush=mix(vec3(.085,.187,.164),vec3(.049,.121,.13),dusk);
   vec3 pasture=mix(vec3(.423,.484,.244),vec3(.294,.286,.188),dusk);
   float grassland=smoothstep(.435,.69,fold*.56+.44*f+.18*(windward-.53))*smoothstep(.75,7.,above);
   vec3 head=mix(bush,pasture,grassland);
   head+=mix(vec3(.16,.20,.115),vec3(.043,.039,.014),grassland)*shelter;
   head+=vec3(.023,.017,.006)*shoreGrove*windward;
   head*=(.68+.64*windward)*shade;
   head+=vec3(.061,.105,.034)*(shoreGrove-.48)*(1.-grassland);
   head+=dusk*vec3(.058,.026,.003)*smoothstep(.52,.89,windward);
   head+=((.195-.117*grassland)*(crown-.755)+.124*(fold-.49))*(1.-.51*dusk);
   float scarp=1.-smoothstep(.31,.89,abs(normalize(terrainNormal).y));
   float rockHeight=.54+1.88*noiseAt(plane*.079)+.69*(fold-.5)+4.1*scarp;
   float rock=1.-smoothstep(.1,rockHeight,above);
   vec3 stone=mix(vec3(.39,.36,.299),vec3(.207,.199,.173),dusk);
   float shelf=noiseAt(vec2(.27*plane.x,above*1.59+plane.x*.078));
   head=mix(head,stone*(.58+.72*shelf)+.137*(crown-.75),rock*.91);
   head*=.64+.36*smoothstep(.02,.85,above);
   vec3 mist=mix(vec3(.688,.809,.889),vec3(.452,.563,.639),dusk);
   col=mix(head,mist,haze);
   col+=mix(vec3(.094,.097,.085),vec3(.292,.163,.062),dusk)*haze*haze;
 `)
 islandNode.material.vertexShader='attribute vec3 color; varying float shade;varying vec3 terrainNormal;varying vec2 ridgeUV;'+vertexShader.replace('w=','shade=color.r;terrainNormal=normal;ridgeUV=uv;w=')
 islandNode.material.fragmentShader='varying float shade;varying vec3 terrainNormal;varying vec2 ridgeUV;'+islandNode.material.fragmentShader

 // Moored yachts give the open water scale. Deck, topsides, cabin lights,
 // shrouds and spars share one small indexed mesh. Distances in metres.
 const flotilla=batch()
 function mooring(x,z,bearing,scale,hull){
  const position=(a,b,h)=>V(x+scale*(a*cos(bearing)-b*sin(bearing)),sea+h*scale,z+scale*(b*cos(bearing)+a*sin(bearing)))
  const white=0xf5f3e4,blue=0x204763
  function face(a,b,c,d,tint){
   const n=flotilla.put(a,tint)
   flotilla.put(b,tint);flotilla.put(c,tint);flotilla.put(d,tint)
   flotilla.quad(n,n+1,n+2,n+3)
  }
  function rod(a,b,r,c){
   const u=b.clone().sub(a).normalize(),v=V().crossVectors(u,abs(u.y)>.96?V(1,0,0):up).normalize().multiplyScalar(r)
   const q=V().crossVectors(u,v)
   for(const side of [v,q])face(a.clone().sub(side),a.clone().add(side),b.clone().sub(side),b.clone().add(side),c)
  }
  const marks=[[-4.5,1.11,.95],[-3.67,1.43,.88],[-1.33,1.69,.88],[1.09,1.52,.93],[3.62,.85,1.12],[5.03,.037,1.33]]
  for(let i=1;i<marks.length;i++){
   const [a,b,c]=marks[i-1],[d,e,f]=marks[i]
   for(const s of [-1,1]){
    const u=position(a,s*b,c),v=position(d,s*e,f)
    face(u,v,position(a*.88,b*s*.76,.08),position(d*.88,e*s*.76,.08),hull)
    face(position(a*.88,b*s*.76,.08),position(d*.88,e*s*.76,.08),position(a*.82,b*s*.62,-.07),position(d*.82,e*s*.62,-.07),blue)
    face(u,v,position(a,0,c),position(d,0,f),white)
   }
  }
  for(const s of [-1,1]){
   face(position(-2.64,s*1.07,.87),position(2.06,s*1.07,.89),position(-2.41,s*.91,1.61),position(1.17,s*.91,1.51),white)
   face(position(-2.27,s*1.04,1.12),position(1.14,s*1.04,1.12),position(-2.21,s*1,1.46),position(.84,s*1,1.41),blue)
  }
  face(position(-2.41,.91,1.61),position(-2.41,-.91,1.61),position(1.17,.91,1.51),position(1.17,-.91,1.51),white)
  const tip=position(.48,0,12.8)
  rod(position(.48,0,1.2),tip,.087,white)
  rod(position(-3.59,0,2.62),position(.48,0,2.62),.17,blue)
  rod(position(.48,-1.04,7.82),position(.48,1.04,7.82),.045,white)
  rod(tip,position(-4.46,0,.95),.025,white);rod(tip,position(4.83,0,1.21),.03,white)
 }
 mooring(38,91,.28,1.05,0xfff5e5)
 mooring(-66,119,.44,.88,0x385769)
 mooring(-48,139,.17,.76,0xf7eee0)
 const yachts=draw('At anchor',flotilla.geo(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.5}))
 const wood=batch(),canopy=batch(true),grass=batch(true),ferns=batch(true),rocks=batch()
 const coverSize=256,cover=new Uint8Array(coverSize**2).fill(255)
 function contact(x,z,r,k=.78){
  const size=coverSize/48,u=x*size+128,v=z*size+128,w=r*size
  for(let i=max(0,floor(u-w));i<min(256,u+w);i++)for(let j=max(0,floor(v-w));j<min(256,v+w);j++){
   const f=((i-u)**2+(j-v)**2)/(w*w)
   if(f<1)cover[i+j*256]*=1-k*(1-f)**2
  }
 }
 // Twisted, fluted bole sections and gently curving roots. Keep the
 // cross section perpendicular to each limb all the way out to its forks.
 function limb(a,b,r,s,bend,detail=1,tint=0xcebdb0){
  const axis=b.clone().sub(a),len=axis.length()
  const u=V().crossVectors(axis,abs(axis.y)>.92*len?V(0,0,1):up).normalize()
  const v=V().crossVectors(axis,u).normalize(),phase=R(0,tau)
  const sides=low&&detail===2&&r<.11?4:r<.04&&detail===2?4:detail===1?(low&&r<.05?3:4):detail===2?(low?5:6):low?8:11
  const mid=V(R(-bend,bend),R(-bend*.34,bend*.34),R(-bend,bend))
  const point=f=>a.clone().lerp(b,f).addScaledVector(mid,sin(f*PI))
  for(let j=0;j<=detail;j++){
   const f=j/detail
   const center=point(f)
   const width=s+(r-s)*pow(1-f,1.22)
   for(let i=0;i<=sides;i++){
    const q=i/sides*tau
    const groove=1+.12*sin(4*q+phase+f)+.064*cos(7*q+f*4)
    const p=center.clone().addScaledVector(u,width*groove*cos(q)).addScaledVector(v,width*groove*sin(q))
    const idx=wood.put(p,tint,(groove-.12)*(.8+.2*f),i/sides*max(1,r*6|0),f*len*.82)
    if(i&&j)wood.quad(idx-sides-2,idx-sides-1,idx-1,idx)
   }
  }
  // Interpolate the segment that was actually tessellated, even when
  // the parent limb bends away from the line between its end points.
  if(detail<3)return
  return t=>{
   const f=t*detail,i=min(detail-1,floor(f))
   return point(i/detail).lerp(point((i+1)/detail),f-i)
  }
 }
 function spray(p,a,h,w,value,tint=0xe0dfbf){
  const base=V(cos(a),h,sin(a)).normalize(),side=V(-sin(a),0,cos(a)).applyAxisAngle(base,R(-1.35,1.35))
  const u=R()>.5?.502:.002,v=R()>.5?.502:.002
  const lean=V().crossVectors(base,side)
  // Cull the innermost, overlapping sprays on distant trees. Consume
  // the same random samples so the rest of the garden stays in place.
  if(p.z>3.32&&p.z<17.89&&abs(p.x-entryX)<.91+1.12*w)return
  if(low&&w>.4&&(abs(p.x)>14||p.z>16||p.z<-9)&&value<.813)return
  const steps=low||w>.82?1:2
  for(let j=0;j<=steps;j++){
   const f=j/steps,m=p.clone().addScaledVector(base,w*f).addScaledVector(lean,.13*w*sin(PI*f))
   const span=w*(.343+.128*f)
   const i=canopy.put(m.clone().addScaledVector(side,-span),tint,value*(.45+.72*f),u,v+.496*f)
   canopy.put(m.addScaledVector(side,span),tint,value*(.42+.67*f),u+.496,v+.496*f)
   if(j)canopy.quad(i-2,i-1,i,i+1)
  }
 }
 const leafJoints=[]
 const palette=[0xfde9ab,0xe5e2af,0xcfcaaf,0x9ea996,0xdedebb]
 function crown(p,w,n,level,tint=choose(palette)){
  for(let i=0;i<n;i++){
   const a=i*2.39996+.41*p.x+.76*p.z,d=R(0,.42),z=R(-.15,.36)
   const b=offset(p,a,d*w*.32,w*z*.34)
   const fall=p.y>3?.27*sin(p.x*.86+p.z*.38)+.13:0
   spray(b,a,R(-.65,1.07)-fall,w*R(.66,1.17),level*(.88+z)*R(.77,1.18),tint)
  }
 }
 function tree(x,z,h,w,lean){
  seed=abs((x*47387+z*86314)|0)
  const base=at(x,z)
  contact(x,z,2.3*w,.82)
  const root=base.clone().addScaledVector(up,-.87*w)
  const fork=base.clone().add(V(lean*.59,h*.275,-.13))
  const stem=limb(root,fork,.45*w,.201*w,.48*w,6,0xbca99a)
  const arms=4
  for(let j=0;j<arms;j++){
   const heading=tau*j/arms+R(-.27,.27)
   const start=stem(R(.52,.98))
   const q=offset(fork,heading,w*R(.7,1.91),h*R(.151,.37));q.x+=lean*.55
   const support=limb(start,q,.198*w,.092*w,.33*w,low?4:6,0xb8a692)
   leafJoints.push([q,heading,1.48*w],[support(.61),heading-.33,1.31*w])
   const forks=low&&(abs(x)>16||z>14||z< -10)?2:3
   for(let k=0;k<forks;k++){
    const a=heading+R(-1.36,1.36),tip=offset(q,a,R(.71,2.37)*w,h*R(.103,.252))
    leafJoints.push([tip,a,1.38*w])
    const elbow=support(R(.77,1))
    limb(elbow,tip,.104*w,.029*w,.29*w,low?2:4)
    const twigs=forks===2?3:4
    for(let m=0;m<twigs;m++){
     const az=a+m*2.4,b=offset(tip,az,R(.26,1.02)*w,R(.18,1.09)*w)
     limb(tip,b,.032*w,.005,.136,low?1:2)
     if(m===1)spray(tip,az,-.3,w,.83)
     crown(b,R(.72,1.28)*w,low?(forks===2?7:8):10, .54+.41*(b.y-base.y)/h)
    }
   }
  }
 }
 // Two old trees grown in opposite directions under prevailing winds.
 // Each line traces a limb from the crook out to a clump of finer twigs.
 // The left bole forks low. The right bole has a longer, leaning leader.
 function veteran(x,z,right){
  seed=right?783:5379
  const p=at(x,z)
  const here=([u,h,v])=>p.clone().add(V(u,h,v))
  contact(x,z,3.41,.91)
  const trunk=right?[[0,-.72,0,.66],[.14,.42,.04,.53],[.56,2.27,.18,.349],[.4,3.27,.43,.286],[-.04,4.56,.36,.241],[-.29,6.08,.28,.172],[-.19,7.52,.46,.097]]
    :[[0,-.68,0,.69],[.08,.66,.14,.58],[-.14,1.71,.4,.46],[-.37,3.42,.27,.313],[-.23,4.64,-.03,.236],[.04,6.3,-.27,.161],[.43,7.31,-.27,.097]]
  // Sweep the entire scaffold along one spline. Transport the section
  // frame instead of restarting bark and normals at every crook.
  function branch(path,tint){
   const pts=path.map(here),n=(pts.length-1)*(low?4:7),segments=low?8:12
   const curve=new T.CatmullRomCurve3(pts),rings=curve.computeFrenetFrames(n,false)
   let arc=0,last=pts[0]
   const phase=R(0,tau)
   for(let j=0;j<=n;j++){
    const u=j/n,q=curve.getPointAt(u),t=curve.getUtoTmapping(u)*(pts.length-1)
    const k=min(pts.length-2,floor(t)),v=t-k
    const radius=path[k][3]*(1-v)+path[k+1][3]*v
    const collar=1+.15*pow(1-u,9)+.063*cos(2*PI*t)
    arc+=q.distanceTo(last);last=q
    for(let i=0;i<=segments;i++){
     const a=tau*i/segments,groove=1+.083*sin(4*a+phase+.63*t)+.052*cos(7*a+.39*t)
     const r=radius*groove*collar
     const surf=q.clone().addScaledVector(rings.normals[j],cos(a)*r).addScaledVector(rings.binormals[j],sin(a)*r)
     const id=wood.put(surf,tint,groove*(.66+.2*u),i/segments*(path.length>5?3:1),arc*.76)
     if(i&&j)wood.quad(id-segments-2,id-segments-1,id-1,id)
    }
   }
  }
  branch(trunk,0xcebcaf)
  lowerBoughs.push([here(trunk[3]),right?1.28:1.75,2.16],
   [here(trunk[4]),right?2.38:.97,1.81])
  for(let k=0;k<9;k++){
   const a=k*2.4
   const end=offset(p,a,R(1.12,2.44),0)
   end.y=height(end.x,end.z)-.12
   const knee=offset(p,a,R(.56,.92),.064)
   knee.y=height(knee.x,knee.z)+.08
   limb(offset(p,a,.25,1.21),knee,.29,.189,.123,4)
   limb(knee,end,.196,.049,.24,4)
  }
  const arms=right?[
   [2,[1.67,4.14,-.08,.231],[1.54,5.18,-.61,.187],[2.18,6.79,-1,.089]],
   [3,[-.64,3.97,-.43,.191],[-1.25,4.28,-.65,.14],[-2.02,5.84,-1.19,.071]],
   [4,[.36,5.1,1.46,.146],[1.32,6.04,2.14,.112],[1.46,7.21,2.34,.073]],
   [5,[-.42,6.76,.53,.111],[-1.37,7.2,.72,.097],[-1.75,7.66,.9,.063]],
   [6,[.41,8.04,.44,.087],[.48,8.81,.16,.062]],
   [5,[-.46,7.08,-1.44,.099],[.27,8.43,-1.76,.07]]
  ]:[
   [1,[-.82,2.47,.57,.264],[-1.64,3.64,.81,.199],[-1.94,5.56,1.16,.081]],
   [2,[.4,2.61,.69,.242],[.79,4.98,1.28,.199],[1.69,6.36,1.46,.109]],
   [3,[-1.03,4.99,-.48,.171],[-.91,6.72,-1.24,.141],[-1.54,7.34,-2.11,.064]],
   [4,[1.17,5.49,-.77,.157],[1.68,6.01,-1.42,.112],[2.72,6.96,-1.78,.081]],
   [5,[-.69,7.38,.42,.11],[-.81,8.64,1.05,.075]],
   [6,[.93,8.06,.09,.082],[.72,8.93,-.17,.063]]
  ]
  for(const [start,...path] of arms){
   for(const point of path.slice(1))leafJoints.push([here(point),start,1.43])
   branch([[...trunk[start].slice(0,3),path[0][3]*1.26],...path],0xe8ddd3)
   for(let j=0;j<6;j++){
    const base=here(path[path.length-(j===0?2:1)])
    const az=j*2.4+start
    const elbow=offset(base,az,R(.27,1.15),R(.25,.74))
    const tip=offset(elbow,az+R(-.78,.78),R(.3,1.21),R(.22,.96))
    limb(base,elbow,.074,.048,.154,low?2:3)
    limb(elbow,tip,.054,.024,.145,low?2:3)
    for(let k=0;k<5;k++){
     const q=offset(tip,az+k*2.4,R(.17,.82),R(-.23,.63))
     limb(tip,q,.025,.006,.08);tips.push(q)
     crown(q,R(.64,1.21),low?9:11,R(.81,1.42))
    }
   }
  }
 }
 // Low, wind-pruned limbs break the bare zone below each crown.
 // Work outwards from existing forks. Each pair of tips shares a parent.
 const lowerBoughs=[],tips=[]
 function branchFans(p,heading,length){
  const knee=offset(p,heading,length*.53,-.18)
  const crook=offset(knee,heading+.34,length*.42,.31)
  limb(p,knee,.147,.091,.23,3,0xaa9984)
  limb(knee,crook,.101,.061,.158,3,0xc2ae93)
  for(let i=0;i<5;i++){
   const a=heading+(i-2)*.61
   const base=i===0?knee:crook
   const q=offset(base,a,R(.53,1.18),R(-.07,.69))
   limb(base,q,.057,.024,.127,2,0xb6a695)
   for(let j=0;j<4;j++){
    const b=a+.97*j-1.13,end=offset(q,b,R(.32,.87),R(-.41,.74))
    limb(q,end,.024,.006,.061)
    crown(end,R(.48,.87),low?6:9,R(.9,1.47))
    spray(end,b,-1.44,R(.36,.76),.99,0xd0d5b7)
   }
  }
 }
 veteran(-13.12,.51,false)
 veteran(12.78,.12,true)
 for(const [x,z,h,w] of [[-15,-7,9,1.13],[-17,5,7,1.12],[-19,10.8,9.26,1.11],[15,-6,7,1.07],[18.4,4.6,8.34,1.23],[20.9,11.4,9.37,1.04],
  [-11.75,-15,5.38,.91],[-20,-16,7,.85],[19,-17,6,1],[12.8,18,6.3,.9],[-13,21,6,.86],[-5,23,5,.78],[3,23,6,.85]])
   tree(x,z,h,w,R(-1.2,1.2))
 // Arching, keeled harakeke, toetoe and tī kōuka leaves. The lower
 // leaves droop furthest. Each plant turns independently on its slope.
 function straps(p,h,kind){
  const cabbage=kind===2,rush=kind===0,leafCount=(low?10:14)*(cabbage?3:1)
  const phase=R(0,tau),fan=R(0,tau)
  const palette=cabbage?[0x849749,0x607e35,0x8b9e4d]:rush?[0xc2ab67,0x80783d,0x938641]:[0x567235,0x788c3c,0x51743d,0x3c562e]
  const distant=abs(p.x)>11||p.z>13||p.z< -5
  const nearFan=!rush&&p.z>5&&p.z<12&&abs(p.x)<8.4
  const m=nearFan?(low?7:9):rush?2:low?(distant&&h<.95?2:distant?3:4):5
  for(let i=0;i<leafCount;i++){
   const f=(i+.35)/leafCount
   const a=rush||cabbage?i*2.4+phase:fan+i*PI+R(-.49,.49)
   const l=h*R(.72,1.13),w=l*R(.017,.041)*(rush?.39:cabbage?.6:1)
   const pigment=f>.86&&R()>.55?0x926839:choose(palette)
   const dx=cos(a),dz=sin(a)
   const q=p.clone()
   const keeled=!rush&&!cabbage&&l>.78&&p.z>3.7&&p.z<12&&abs(p.x)<10&&(!low||i%3===1)
   const curl=sin(phase+i*2.4),twist=cos(a+phase+i*.57)
   for(let j=0;j<=m;j++){
    const t=j/m,angle=(.11+f*.95)+t*f*(cabbage?2.26:rush?1.67:1.21)+.29*curl*t*t
    if(j){q.x+=dx*l/m*sin(angle);q.z+=dz*l/m*sin(angle);q.y+=l/m*cos(angle)}
    // Rotate the cross-section about the local tangent. Older tips
    // curl out of the fan and show the paler underside to the sun.
    const r=w*(1-t**2.67)+.00034
    const roll=twist*(.22+t*t*1.13),rise=sin(roll),breadth=cos(roll)
    const ca=cos(angle),sa=sin(angle),sweep=l*curl*.068*t*t
    const middle=V(q.x-dz*sweep,q.y,q.z+dx*sweep)
    const across=V(-dz*breadth+dx*ca*rise,-sa*rise,dx*breadth+dz*ca*rise)
    // Weathering follows leaf age. A dry tip turns back on the oldest outer blades.
    const taper=nearFan&&f>.54?max(0,t-.69+.088*twist):0
    middle.y-=taper*taper*l*1.64
    const light=(.325+.87*t)*(.94+.18*curl)
    const tone=nearFan&&f>.63&&t>.91-.13*curl?0xa17a43:pigment
    // Collapse the sub-millimetre tip to a point on phones.
    if(low&&j===m&&!keeled){
     const n=grass.put(middle,tone,light,.5,1)
     grass.index.push(n-2,n-1,n)
     continue
    }
    const n=grass.put(middle.clone().addScaledVector(across,-r),tone,light*.85,0,t)
    if(keeled){
     const keel=V(dx*ca*breadth+dz*rise,-sa*breadth,dz*ca*breadth-dx*rise)
     grass.put(middle.clone().addScaledVector(keel,r*(.59-.46*t)),tone,light*.73,.5,t)
    }
    grass.put(middle.addScaledVector(across,r),tone,light,1,t)
    if(j&&keeled){
     grass.quad(n-3,n-2,n,n+1);grass.quad(n-2,n-1,n+1,n+2)
    }else if(j)grass.quad(n-2,n-1,n,n+1)
   }
  }
 }
 function flax(x,z,h,rush=false){
  if(z>2.5&&z<18&&abs(x-track(z))<1.02+.45*h)return
  const p=at(x,z);p.y-=.047
  contact(x,z,h*.92,.75)
  straps(p,h,rush?0:1)
 }
 function cabbage(x,z,h){
  const p=at(x,z);p.y-=.19
  const fork=offset(p,R(0,tau),.38,h*.67)
  limb(p,fork,.137,.076,.12,4)
  for(let i=0;i<3;i++){
   const q=offset(fork,i*2.4,.42,R(.21,.44)*h)
   limb(fork,q,.088,.062,.12,3)
   straps(q,R(.68,.93),2)
  }
  contact(x,z,.97)
 }
 // Three crown ages share one cutout. The spine, alternating pinnae
 // and irregular secondary notches are drawn once in frond coordinates.
 function fernTexture(){
  const sheet=document.createElement('canvas')
  sheet.width=low?1024:1536;sheet.height=low?256:384
  const g=sheet.getContext('2d')
  g.scale(sheet.width/1024,sheet.height/256)
  for(const sign of [-1,1])for(let i=0;i<36;i++){
   const t=i/36,x=102+t*865+(sign>0?8:0)
   const reach=110*pow(sin(PI*(.113+.885*t)),.67)*(1+.071*cos(7.35*i+sign))
   const w=(11.3-6.1*t*t)*(1+.15*sin(i*4.3))
   const sweep=(29+45*t)*(1-.26*t*t)+8*sin(i*3.76+sign)
   g.fillStyle=i%3===0?'#dee4c6':i%3===1?'#f0f2db':'#fffef0'
   g.beginPath()
   for(const side of [-1,1])for(let j=0;j<=32;j++){
    const u=side<0?j/32:1-j/32
    const width=w*(1-.94*u*u)*(j%2?.37+.14*sin(i*1.82+j):1.07)
    const X=x+u*sweep-.094*reach*sin(PI*u)+side*width
    const Y=128+sign*(reach*u-1.5+(j%2?0:2.6))
    if(!j&&side<0)g.moveTo(X,Y);else g.lineTo(X,Y)
   }
   g.fill()
   g.strokeStyle='#a2ac76';g.lineWidth=1.3
   g.beginPath();g.moveTo(x,128);g.quadraticCurveTo(x+.29*sweep,128+sign*reach*.46,x+sweep,128+sign*reach);g.stroke()
  }
  g.fillStyle='#c6bb8e';g.beginPath();g.moveTo(0,122);g.lineTo(1019,128);g.lineTo(0,134);g.fill()
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=low?2:4
  return map
 }
 const fernMap=fernTexture()
 function fern(x,z,h,s){
  const p=at(x,z);p.y-=.145
  const phase=R(0,tau)
  const tip=offset(p,phase,.12+.11*h,h+.145)
  contact(x,z,s*1.24,.83)
  limb(p,tip,h>.5?.129:.067,.079,.109,5,0x786353)
  const close=z>4&&z<12&&abs(x)<11&&s>1
  const n=s<.74?(low?6:9):low?12:17,m=close?(low?9:11):s<.74?4:low?(h<1||abs(x)>13?4:6):8
  for(let i=0;i<n;i++){
   const f=i/n,a=i*2.39996+phase,r=R(.83,1.18)*s,tone=choose([0x729047,0x849f54,0x578045,0x597949])
   const q=tip.clone()
   const roll=.48*sin(a*2.7),old=f>.85
   for(let j=0;j<=m;j++){
    const t=j/m,angle=.41+f*1.03+t*(.94+f*1.12)+.11*cos(phase+i)
    const heading=a+roll*t*t
    if(j){q.x+=cos(heading)*r/m*sin(angle);q.z+=sin(heading)*r/m*sin(angle);q.y+=r/m*cos(angle)}
    const width=r*(.154+.024*cos(3*a)),tilt=roll*t+.19*sin(t*6.+a)
    const tint=old?0x796a44:f<.18?0x90a74b:tone
    const k=(.56+.65*t)*(1.23-.54*f)*(.96+.14*sin(a+5*t))
    const idx=ferns.put(V(q.x-width*sin(heading),q.y-(.3+tilt)*width,q.z+width*cos(heading)),tint,k,t,.005)
    ferns.put(q,tint,k*1.13,t,.5)
    ferns.put(V(q.x+width*sin(heading),q.y-(.3-tilt)*width,q.z-width*cos(heading)),tint,k*.92,t,.995)
    if(j){ferns.quad(idx-3,idx-2,idx,idx+1);ferns.quad(idx-2,idx-1,idx+1,idx+2)}
   }
  }
 }
 function stone(x,z,r){
  if(z>2.7&&abs(x-track(z))<.905+r)return
  const p=at(x,z),c=choose([0x7b746a,0x948370,0x5a524a,0xaba699])
  const axis=R(.65,1.22),n=low?4:5
  contact(x,z,1.52*r,.73)
  for(let j=0;j<4;j++){
   for(let i=0;i<=n;i++){
    const a=i*tau/n,d=r*[.84,1,.63,.017][j]*(i===0||i===n?1:R(.82,1.19))
    const q=offset(p,a,d,r*axis*[-.78,0,.36,.53][j])
    q.z+=(q.z-z)*(axis-1)
    const id=rocks.put(q,c,.5+.2*j,q.x+q.y*.35,q.z)
    if(i&&j)rocks.quad(id-n-2,id-n-1,id-1,id)
   }
  }
 }
 seed=4815
 for(let k=0;k<(low?120:210);k++){
  const x=R(-26,26),z=R(-24,23)
  if(abs(x)<11.35&&z<13&&z>-9)continue
  if(z<-8&&x>-5&&x<9)continue
  const w=R(.85,2.37)
  const p=at(x,z)
  p.y+=w*.26;contact(x,z,w)
  crown(p,w,low?12:22,.76)
 }
 for(const [x,z,h,s] of [[-8.55,6.7,.78,1.76],[-10.34,5.3,1.45,1.38],[-12.1,-4.81,1.78,1.64],[10.7,4.44,.75,1.77],[13.32,-1.81,2.1,1.86],
  [-5.53,11,1.16,1.63],[6.3,11.4,1.62,1.82],[4.12,-7.64,.35,1.05],[-7,-8.32,1,1.43],[13.52,7.2,2.2,1.49],[-14.15,9.2,3.87,1.96]])fern(x,z,h,s)
 for(const [x,z,h] of [[-11.88,5.4,3.17],[10.92,5.16,2.74],[-5.11,8.74,1.66],[13.67,-7.38,3.68],[-19,6.7,4.42],[9.45,-10,3.3]])cabbage(x,z,h)
 for(let k=0;k<(low?50:88);k++){
  const x=R(-13,13),z=R(3.78,11.95)
  const close=z<6.46&&x>-8&&x<8.71
  const w=close?R(.13,.52):R(.22,1.15)
  if(abs(x-track(z))<.82+w*.7)continue
  if(k%3===0){
   const p=at(x,z)
   contact(x,z,w,.8)
   crown(p,w,low?8:14,.96,choose([0xf7ca85,0xecf096,0xd5f8b2]))
  }else flax(x,z,w,k%3===1)
  stone(x+R(-.15,.26),z+R(-.22,.3),R(.06,close?.18:.43))
 }
 for(let k=0;k<(low?68:108);k++){
  const x=R(-16,16),z=R(-11,3.8)
  if(z>-4.75&&abs(x)<10.51)continue
  flax(x,z,R(.37,1.56),k%3===0)
  if(k%2===0)stone(x-.32,z,.41)
 }
 for(let k=0;k<18;k++){
  const x=R(-2.23,2.33),z=R(1.94,3.72)
  // Keep the first few treads and the clear approach free of flax.
  const hand=x<track(z)?-1:1
  flax(track(z)+hand*max(1.41,abs(x-track(z))),z,R(.26,.58),k%5===0)
 }
 for(const [x,z,s] of [[-7.28,8.12,1.42],[-9.19,8.67,1.14],[8.02,8.05,1.51],[-6.81,8.83,1.48],[9.37,6.9,.98]]){
  for(let j=0;j<8;j++)flax(x+R(-.58,.58),z+R(-.34,.34),s*R(.72,1.2))
 }
 for(let j=0;j<(low?27:45);j++){
  const x=R(-11,11),z=R(4.3,9.16)
  const s=R(.11,.42)
  const p=at(x,z)
  if(abs(x-track(z))<1.17)continue
  if(j%3===0)crown(p,s,14,1.4,0xf0eca2)
  else flax(x,z,s,true)
 }
 // Create fine native grass swards in overlapping drifts, with the outer
 // leaves rolling over and catching much more sky than the sheathed bases.
 const meadow=batch(true),flowers=batch(true)
 function sedge(x,z,s,tint,plumes=false){
  const root=at(x,z)
  root.y-=.04
  const n=low&&(abs(x)>4.2||z>12)?6:low?9:15
  const base=R(0,tau),lean=R(-.24,.18)
  contact(x,z,s*.62,.59)
  for(let k=0;k<n;k++){
   const t=(k+.5)/n,a=base+2.4*k,c=cos(a),d=sin(a)
   const h=s*R(.79,1.27),w=h*R(.011,.031),reach=h*(.069+.78*t)
   const ox=root.x+c*.086*h,oz=root.z+d*.086*h,y=root.y
   const j=meadow.put(V(ox-w*d,y,oz+w*c),tint,.23,0,0)
   meadow.put(V(ox+w*d,y,oz-w*c),tint,.31,1,0)
   const X=ox+c*reach*.31+h*lean*.24,Z=oz+d*reach*.31
   const mid=y+.62*h*(1-.26*t)
   meadow.put(V(X-w*d,mid,Z+w*c),tint,.83,0,.51)
   meadow.put(V(X+w*d,mid+.009,Z-w*c),tint,1,1,.51)
   meadow.put(V(ox+c*reach+h*lean,y+h*(1.01-.87*t*t+.09*sin(a)),oz+d*reach),tint,1.39,.5,1)
   meadow.index.push(j,j+1,j+2,j+1,j+3,j+2,j+2,j+3,j+4)
  }
  if(plumes)for(let j=0;j<3;j++){
   const a=base+j*2.4,tip=offset(root,a,.38*s,s*R(1.21,1.76))
   const top=offset(tip,a,.157*s,.264*s)
   limb(root,tip,.007,.004,.01,1,0xc99e56)
   const ivory=choose([0xf7e9bd,0xe7c58d,0xe8cea3])
   const stem=flowers.put(offset(tip,a+1.57,.004,0),ivory,.72)
   flowers.put(offset(tip,a-1.57,.004,0),ivory,.72)
   flowers.put(top,ivory,1)
   flowers.index.push(stem,stem+1,stem+2)
   // Feathery panicles droop to leeward, with fine secondary awns.
   // Share root and crown along one stem instead of faceted spearheads.
   for(let i=0;i<4;i++){
    const p=tip.clone().lerp(top,i*.24),r=s*R(.041,.10)
    for(let k=0;k<(low?2:4);k++){
     const ang=a+2.4*(i+k*.45),extent=r*(1-.14*i)
     const b=offset(p,ang,extent*.54,s*.096)
     const e=offset(b,ang,extent*.69,s*(.045+.052*sin(ang)))
     e.x+=s*.068
     const w=s*(.011+.004*cos(ang))
     const n=flowers.put(p,ivory,.62,0,0)
     flowers.put(offset(b,ang+1.57,w,0),ivory,1,.5,.6)
     flowers.put(offset(b,ang-1.57,w,0),ivory,1.19,1,.6)
     flowers.put(e,ivory,1.48,.5,1)
     flowers.index.push(n,n+1,n+2,n+1,n+3,n+2)
    }
   }
  }
 }
 function spear(base,tip,hex,w){
  const q=base.clone().lerp(tip,.55)
  const b=flowers.put(base,hex,.5,0,0)
  for(let j=0;j<4;j++)flowers.put(offset(q,PI*j*.5,w,.0),hex,1+.36*sin(j),.5,.52)
  flowers.put(tip,hex,1.42,1,1)
  for(let j=0;j<4;j++){
   const n=b+1+j,m=b+1+(j+1)%4
   flowers.index.push(b,n,m,b+5,m,n)
  }
 }
 // Kōrari, with opposing tiers of tubular red flowers on a dark scape.
 function blooms(x,z,size){
  const p=at(x,z),a=R(0,tau)
  const mid=offset(p,a,size*.16,size*.95)
  const tip=offset(mid,a+.38,size*.183,size*.69)
  limb(p,mid,.019,.014,.037,2,0x914438)
  limb(mid,tip,.014,.009,.012,2,0xb85236)
  for(let j=0;j<6;j++){
   const b=mid.clone().lerp(tip,.15*j)
   const angle=a+j*PI+.42*j
   const end=offset(b,angle,size*(.18-.017*j),size*(.065+.019*j))
   limb(b,end,.008,.006,.012,1,0x903722)
   for(let k=0;k<5;k++){
    const q=b.clone().lerp(end,.45+.132*k)
    const c=choose([0xe3411f,0xed5518,0xbe2115,0xff9730])
    const t=offset(q,angle+k*2.4,.038*size,size*R(.047,.091))
    spear(q,t,c,.013*size)
   }
  }
 }
 // Leave a narrow, winding gap to the steps and gather plants by species
 // and exposure, with small drifts of coastal daisies at the bed edges.
 seed=4067
 const grasses=[0x52683b,0xb8a46a,0x81994e,0x6c8442,0x687a44,0xa67941,0x879360]
 for(let j=0;j<(low?70:91);j++){
  const x=R(-12.6,12.6),z=R(4.45,9.72)
  const tint=choose(grasses),h=R(.37,.97)
  for(let i=0;i<(low?8:10);i++){
   const ox=x+R(-1.23,1.23),oz=z+R(-.594,.594)
   if(oz<4.08||abs(ox-track(oz))<1.21)continue
   const size=h*R(.68,1.13)*(.58+.62*ease((oz-3.5)/4))
   sedge(ox,oz,size,tint,i===0&&size>.52&&j%2===0)
  }
 }
 for(const [x,z,s] of [[-8.04,6.36,1.35],[-5.85,5.31,1.13],[-3.16,7.37,1.31],[-2.14,4.53,.88],
   [2.56,6.42,1.08],[5.14,7.15,1.42],[7.84,6.88,1.43],[9.25,4.55,1.15],[10.13,6.74,1.58],[-5.92,9.41,1.45]]){
  for(let j=0;j<4;j++)flax(x+R(-.34,.34),z+R(-.25,.25),s*R(.81,1.24))
  blooms(x,z,s)
 }
 for(const [x,z,s] of [[-6.83,5.57,1.15],[-4.75,7.66,1.19],[-3.72,4.92,.67],[-2.04,7.25,.89],[1.8,5.62,.9],[4.02,7.52,1.12],[7.34,5.23,.68],[10.2,7.42,1.54]]){
  fern(x,z,.1*s,s)
  for(let i=0;i<4;i++){
   const p=at(x+R(-.66,.66),z+R(-.49,.49))
   crown(p,s*R(.44,.93),17,1.67,0xc2f2a8)
  }
 }
 for(let i=0;i<16;i++){
  const x=R(-10.7,10.7),z=R(5.01,8.92)
  if(abs(x-track(z))<1.42)continue
  const s=R(.44,.79)
  const p=at(x,z)
  crown(p,s,22,1.38,0xc7f7ad)
  for(let j=0;j<(low?7:14);j++){
   const q=offset(p,j*2.4,s*R(.1,.7),R(.41,.89)*s)
   const a=R(0,tau)
   const l=offset(q,a,.063,.14)
   limb(p,q,.007,.005,0,1,0x7c942c)
   spear(q,l,choose([0xfdecda,0xfff9e6,0xd8b9db,0xe6ccd0]),.024)
  }
 }
 seed=93813
 // Continue the ground layer down the bluff. Leave the central access
 // track uncovered and soften its edges with wider clumps near the trees.
 for(let i=0;i<(low?70:135);i++){
  const x=R(-11.1,11.1),z=R(9.68,19.02)
  if(abs(x-track(z))<1.73)continue
  const p=at(x,z)
  const s=R(.56,1.61)
  crown(p,s,low?8:12,1.22,choose([0xe4f2cb,0xafc183,0xa1d791]))
  contact(x,z,s)
  if(i%3===0)flax(x-.15,z+.11,s*R(.88,1.14))
  if(i%4===0)sedge(x+.24,z+.17,s*.78,choose(grasses))
 }
 for(const [x,z,h] of [[-6.6,12.1,1.44],[5.27,14.5,1.13],[1.95,13.2,.92],[-3.36,16.25,1.57]])
  fern(x,z,h*.53,h)
 // Layer low, curved coastal groundcover beneath the flax. Each tuft
 // contributes to the existing meadow batch and ground contact field.
 const pathSeed=seed
 seed=715406
 function cushion(x,z,size,tint){
  const p=at(x,z)
  p.y-=.026
  contact(x,z,size*.82,.52)
  const count=low?7:11,phase=R(0,tau)
  for(let j=0;j<count;j++){
   const t=(j+.5)/count,a=phase+2.39996*j
   const extent=size*(.21+.79*t),h=size*(.98-.6*t)*R(.77,1.08)
   const mid=offset(p,a,extent*.49,h*.79),tip=offset(p,a,extent,h)
   const side=a+PI*.5,wide=size*R(.076,.128)
   const start=meadow.put(p,tint,.22,.5,0)
   meadow.put(offset(mid,side,-wide,-.031*size),tint,.72,0,.48)
   meadow.put(mid,tint,.92,.5,.48)
   meadow.put(offset(mid,side,wide,-.056*size),tint,.67,1,.48)
   meadow.put(tip,tint,1.18,.5,1)
   meadow.index.push(start,start+1,start+2,start,start+2,start+3,
    start+1,start+4,start+2,start+2,start+4,start+3)
  }
 }
 const tones=[0x93ab62,0x749461,0xb9bc72,0x978e46,0x90a474]
 for(const [cx,cz,len,width,size] of [
  [-7.1,4.52,2.2,.87,.48],[-3.59,4.68,1.6,.84,.39],
  [-2.36,5.68,1.27,.94,.44],[2.23,4.96,.58,.95,.38],
  [3.92,5.91,1.55,.98,.49],[7.4,4.99,1.87,.91,.52],
  [-2.81,8.34,1.24,1.6,.39],[2.97,8.48,1.29,1.53,.41]]){
  const tint=choose(tones)
  for(let j=0;j<(low?14:24);j++){
   const angle=j*2.39996,r=R(.1,1),x=cx+len*r*cos(angle),z=cz+width*r*sin(angle)
   if(z<3.88||abs(x-track(z))<1.4)continue
   const h=R(.61,1.22)*size
   if(j%4===1)sedge(x,z,h*1.48,choose(grasses),j===5)
   else cushion(x,z,h,tint)
  }
 }
 for(const hand of [-1,1])for(let i=0;i<(low?24:38);i++){
  const z=3.95+7.24*i/(low?24:38)+R(-.09,.09)
  const width=R(.14,.31),x=track(z)+hand*(.82+width+R(0,.2))
  cushion(x,z,width,choose(tones))
  if(i%3===0)sedge(x+.23*hand,z,width*1.67,choose(grasses))
 }
 // Broadleaf pockets under the eave, kept behind the tread clearance.
 // Dark cores use the existing branch atlas. Folded leaf pairs along
 // the outer shoots break the outline and catch the low sun.
 function thicket(x,z,r,colour){
  const base=at(x,z)
  base.y-=.045
  contact(x,z,r*1.2,.85)
  const count=low?5:9
  for(let i=0;i<count;i++){
   const a=i*2.4+x,t=(i+.5)/count
   const end=offset(base,a,t*.82*r,r*(.85-.48*t*t)*R(.81,1.08))
   const inner=base.clone().lerp(end,.63)
   crown(inner,r*R(.33,.52),low?5:7,.96,colour)
   const lateral=V(-sin(a),0,cos(a))
   const n=flowers.put(inner.clone().addScaledVector(lateral,-.006),0x625435,.8)
   flowers.put(inner.clone().addScaledVector(lateral,.006),0x625435,.8)
   flowers.put(end,0x706040,1)
   flowers.index.push(n,n+1,n+2)
   for(let j=0;j<4;j++){
    const root=inner.clone().lerp(end,.34+.22*j)
    const az=a+1.56*j
    for(const side of [-1,1]){
     const l=R(.081,.16)*(.62+.46*r),w=l*.24
     const tip=offset(root,az,l*side,R(.13,.69)*l)
     const hub=root.clone().lerp(tip,.56)
     const b=flowers.put(root,colour,.34,0,0)
     flowers.put(offset(hub,az+PI/2,w,.008),colour,.73,0,.6)
     flowers.put(offset(hub,az+PI/2,-w,-.006),colour,.66,1,.6)
     flowers.put(tip,colour,1.04,.5,1)
     flowers.index.push(b,b+1,b+2,b+2,b+1,b+3)
    }
   }
  }
 }
 seed=32517
 for(const [x,z,r] of [
  [-6.42,4.39,.94],[-5.48,4.35,.79],[-4.81,4.21,1.08],[-4.03,4.05,.91],
  [-3.23,3.9,.74],[-2.62,4.21,.79],[-1.94,3.52,.83],[.98,3.94,.61],
  [1.37,3.67,.53],[-2.21,5.25,.59],[1.93,3.37,.57],[2.21,4.21,.78],
  [2.58,4.72,.52],[3.18,5.33,.79],[4.21,5.65,.76],[5.37,5.55,.68],
  [-2.77,7.39,.56],[-3.49,7.02,.83],[2.88,7.14,.74],[3.84,7.92,.69],
  [5.98,8.45,.74],[6.63,8.53,.69],[7.14,8.57,.92],[-8.1,6.16,1.04]
 ]){
  thicket(x,z,r,choose([0x75944f,0x56783e,0x68854b,0x89a45a]))
  for(let i=0;i<3;i++){
   const u=x+R(-.36,.36),v=z+R(.09,.51)
   if(abs(u-track(v))>1.13)cushion(u,v,r*R(.38,.69),choose(tones))
  }
 }
 for(const [x,z,r] of [[-3.52,4.83,1.25],[-2.43,4.17,.88],[2.83,5.28,.83],[4.83,6.39,.95],[-2.17,5.18,.65]])
  fern(x,z,r*.24,r)
 seed=325159
 for(const args of lowerBoughs)branchFans(...args)
 // The exposed bank behind the western tree needs a second storey of
 // foliage. Stagger the group up the bank and leave gaps between crowns.
 for(const [x,z,h,r] of [[-11.94,6.36,2.51,1.83],[-10.77,7.12,1.49,1.54],[-9.26,5.06,.56,1.36],[11.62,6.64,1.88,1.83],[9.17,6.26,.69,1.24]])
  fern(x,z,h,r)
 for(let i=0;i<32;i++){
  const x=-10.94-R(.21,4.65),z=R(-1.21,7.64)
  const root=at(x,z),r=R(.51,1.47)
  crown(offset(root,i,.08,r*.43),r,low?7:11,1.14,choose(palette))
  contact(x,z,r)
 }
 // Wind-shaped limbs with hanging tufts, rather than more radial
 // sprays on the outside of the old tree crowns.
 seed=20912
 function coastalArm(start,bearing,len){
  const elbow=offset(start,bearing,len*.54,-len*.136)
  const tip=offset(elbow,bearing+.43,len*.53,len*.228)
  const branch=limb(start,elbow,.202,.13,.32,4,0xac9278)
  const outer=limb(elbow,tip,.14,.043,.18,4,0xb8a89b)
  for(let i=0;i<7;i++){
   const p=i<2?branch(.65+.29*i):outer((i-1)*.2)
   const a=bearing+(i%2?1:-1)*R(.42,1.29)
   const fork=offset(p,a,len*R(.13,.3),R(.24,.89))
   limb(p,fork,.069,.024,.11,2)
   for(let k=0;k<3;k++){
    const q=offset(fork,a+k*2.4,R(.29,.78),R(-.31,.73))
    limb(fork,q,.027,.004,.05)
    crown(q,R(.79,1.32),low?7:11,R(.81,1.24),choose(palette))
    spray(q,a,-1.29,R(.46,.98),.95,0xb2bf91)
   }
  }
 }
 for(const [index,bearing,len] of [[0,1.33,4.26],[1,.85,3.48],[2,2.07,3.92],[3,1.41,4.55]])
  coastalArm(lowerBoughs[index][0],bearing,len)
 // Layer the shady bank with young trees, ferns and pockets of leaf litter.
 for(const [x,z,h,w] of [[-9.2,6.04,3.02,1.8],[-6.47,6.18,1.63,1.51],[7.69,7.13,2.34,1.82],
   [-3.71,8.87,1.72,1.57],[2.67,9.41,1.13,1.43],[-4.17,11.43,1.43,1.38],[1.58,5.84,.62,.98]])
  fern(x,z,h,w)
 seed=77311
 for(let i=0;i<(low?24:44);i++){
  const x=R(-16,-10.8),z=R(-6,5.73),size=R(.56,1.93),p=at(x,z)
  p.y+=size*.38
  contact(x,z,size,.84)
  crown(p,size,low?7:12,1.05,choose(palette))
 }
 // Glossy broadleaf shoots. A shared central fold splits the midrib
 // from the outer edge. Roll and tip droop increase with leaf age.
 function broadleaf(x,z,h){
  const root=at(x,z),phase=R(0,tau)
  root.y-=.05
  contact(x,z,h,.81)
  for(let j=0;j<(low?3:5);j++){
   const a=phase+j*2.4,end=offset(root,a,h*R(.15,.48),h*R(.54,1.18))
   limb(root,end,h*.018,.003,0,1,0x8a7546)
   for(let i=0;i<7;i++){
    const f=i/7,base=root.clone().lerp(end,.37+.63*f)
    const angle=a+i*2.4,dx=cos(angle),dz=sin(angle)
    const l=h*R(.37,.61)*(1-.26*f),w=l*R(.15,.23)
    const shade=choose(f>.7?[0x829341,0x95a848,0x778d48]:[0x385935,0x456c31,0x587340,0x41663b])
    const arch=R(.14,.34),twist=R(-.68,.68),drop=.48*f-.21+R(-.15,.13)
    for(let k=0;k<=4;k++){
     const t=k/4,r=w*pow(sin(PI*t),.78),bend=.17*l*t*t*sin(i*2.4)
     const q=V(base.x+dx*t*l-bend*dz,base.y+l*(drop*t+arch*sin(PI*t)),base.z+dz*t*l+bend*dx)
     const light=.46+.77*t
     const n=meadow.put(offset(q,angle+PI/2,-r,-r*(.38+t*twist)),shade,.83*light,0,t)
     meadow.put(q,shade,1.15*light,.5,t)
     meadow.put(offset(q,angle+PI/2,r,r*(t*twist-.38)),shade,.73*light,1,t)
     if(k){
      meadow.quad(n-3,n-2,n,n+1);meadow.quad(n-2,n-1,n+1,n+2)
     }
    }
   }
  }
 }
 for(const [x,z,h] of [[-2.17,4.69,.89],[1.06,4.74,.66],[-2.06,6.39,.68],[1.53,6.18,1.04],
  [-2.42,8.46,.91],[.99,8.05,.63],[-2.36,9.13,.64],[1.21,10.11,.85],[-3.41,6.1,1.04],[3.63,8.12,.78]])
  broadleaf(x,z,h)
 // Short fern colonies emerge from the bank at different heights.
 for(let i=0;i<(low?15:27);i++){
  const z=R(4.1,12.6),x=entryX+(i%2?1:-1)*R(1.51,2.75),r=R(.28,.67)
  fern(x,z,.087,r)
 }
 // Nīkau along the hollow. A ring-scarred stem swells into a smooth
 // crownshaft. Each pinna leaves the rachis at a different inclination.
 // Reuse the strap-leaf batch so a grove costs no extra draw calls.
 seed=870361
 function nikau(x,z,h,len,lean){
   const foot=at(x,z);foot.y-=.13
   const crown=foot.clone().add(V(lean,h,.1))
   const axis=crown.clone().sub(foot).normalize()
   const right=V().crossVectors(axis,V(0,0,1)).normalize(),away=V().crossVectors(axis,right)
   const sides=low?8:12
   let prev=-1
   function collar(t,r,c,k){
     const p=foot.clone().lerp(crown,t),first=prev
     for(let i=0;i<=sides;i++){
       const a=tau*i/sides
       const q=p.clone().addScaledVector(right,r*cos(a)).addScaledVector(away,r*sin(a))
       const idx=flowers.put(q,c,k*(.961+.043*sin(3*a+8*t)))
       if(i===0)prev=idx
       else if(first>=0)flowers.quad(first+i-1,first+i,idx-1,idx)
     }
   }
   const n=Math.ceil((h-.63)/.158),shaft=(h-.63)/h
   for(let j=0;j<n;j++){
     const t=j/n*shaft,r=.108+.039*(1-t)**6+.007*cos(j*.5)
     collar(t,r,0x73654c,.76)
     collar(t+.11*shaft/n,r+.003,0xd6c9a7,.79)
     collar(t+.92*shaft/n,r,0x89916b,.95)
   }
   collar(shaft,.11,0x64723a,.65);collar(shaft+.22/h,.182,0x748541,1)
   collar(1-.105/h,.149,0x8e9b55,1.19);collar(1,.077,0x728846,.89)
   const pinnae=low?23:36
   const count=low?10:14
   for(let j=0;j<count;j++){
     const f=j/count,a=j*2.4+x,dir=V(cos(a),0,sin(a)),side=V(-sin(a),0,cos(a))
     const length=len*R(.81,1.14),tint=choose([0x748934,0x5a772d,0x8c9c3f,0x4a703a,0x839348])
     const joint=t=>crown.clone().addScaledVector(dir,length*(t*(.08+.887*f)+t*t*.17))
       .addScaledVector(up,length*(t*(1.11-.42*f)-t*t*(.184+.633*f))-.18*f)
     let old=joint(0)
     for(let i=1;i<=6;i++){
       const end=joint(i/6)
       limb(old,end,.03-.004*i,.027-.004*i,0,1,0xb6bc61)
       old=end
     }
     for(const sign of [-1,1])for(let k=0;k<pinnae;k++){
       const t=.164+.817*(k+.19*sign+.144*sin(.62*k+j))/pinnae,l=length*(.061+.185*sin(t*PI))*R(.84,1.08)
       const p=joint(t),d=side.clone().multiplyScalar(sign*R(.59,.86)).addScaledVector(dir,.19+.56*t)
       d.y=(.23+.65*(1-f)+.22*sin(22*t+j))*.81
       const tip=p.clone().addScaledVector(d,l)
       tip.y-=l*(.18+.32*f+.091*cos(k*.68+j))
       const q=p.clone().lerp(tip,.48);q.y+=l*.12
       const w=(low?.016:.010)*length*(1.14-.35*t+.13*sin(5*k))
       const k0=.74+.62*(1-f)+.14*cos(k*21.3)+.11*sin(k*.57+j)
       const id=grass.put(p,tint,.63*k0,.5,0)
       grass.put(q.clone().addScaledVector(dir,-w),tint,k0,0,.55)
       grass.put(q.clone().addScaledVector(dir,w),tint,k0*.84,1,.55)
       grass.put(tip,tint,k0*1.22,.5,1)
       grass.index.push(id,id+1,id+2,id+1,id+3,id+2)
     }
   }
   contact(x,z,len*.54)
 }
 for(const [x,z,h,s,l] of [[11.94,3.63,3.88,2.06,.43],[10.99,4.92,2.97,1.54,.08],
   [13.53,4.62,4.34,1.75,.91],[-11.68,4.91,3.79,1.75,-.5],[-8.18,8.87,2.45,1.66,-.34],
   [6.61,10.3,2.19,1.48,.36]])nikau(x,z,h,s,l)
 // Sunlit harakeke fans interlock, with mahogany capsules carried on
 // two alternating ranks of short branches above the leaves.
 for(const [x,z,h] of [[-5.14,7.31,1.35],[5.02,9.81,1.67],[3.71,11.51,1.47],[-4.19,12.1,1.54],
   [2.2,8.04,1.04],[8.26,6.54,1.36],[-7.66,5.36,1.61],[-3.2,9.39,1.22],[4.86,7.2,1.6]]){
   for(let j=0;j<5;j++)flax(x+R(-.39,.39),z+R(-.42,.42),h*R(.71,1.18))
   for(let j=0;j<2;j++){
     const a=R(0,tau),root=at(x,z),neck=offset(root,a,.185,h*.93)
     const tip=offset(neck,a+.3,R(.08,.36),h*R(.68,1.08))
     limb(root,neck,.022,.014,.068,3,0x685037);limb(neck,tip,.014,.006,0,2,0x43372c)
     for(let k=0;k<8;k++){
       const f=k*.121,start=neck.clone().lerp(tip,f),bearing=a+k*3.07
       const end=offset(start,bearing,(1.15-f)*.253,.108)
       limb(start,end,.008,.003,0,1,0x442c21)
       for(let i=1;i<=5;i++){
         const p=start.clone().lerp(end,.145*i+.21)
         spear(p,offset(p,bearing+i*.68,.057,R(.056,.119)),choose([0x4e3228,0x845131,0x312d21]),.012)
       }
     }
   }
 }
 // Spent kōrari. Alternate loose paired seed stems above the green fans,
 // with a few papery leaves lying back into the older foliage at the base.
 const seedBefore=seed
 seed=1903
 for(const [x,z,h] of [[-4.63,8.94,1.88],[-4.19,8.71,1.51],[-3.92,8.43,1.17],[6.04,8.36,1.42]]){
   const p=at(x,z),a=R(.4,2.8)
   for(let i=0;i<4;i++)flax(x+R(-.27,.28),z+R(-.21,.26),h*R(.87,1.15))
   let start=p
   for(let i=0;i<10;i++){
     const t=(i+1)*.1,q=offset(p,a,h*(.049*t+.11*t*t),h*2.03*t)
     limb(start,q,.022-.0019*i,.020-.0019*i,.003,1,0x412b1d)
     if(i>=4){
       const az=a+.26*i+PI*i
       const b=offset(q,az,h*(.123-.012*(i-4)),.086+.04*sin(i))
       limb(q,b,.009,.004,0,1,0x44291e)
       for(let j=0;j<5;j++){
         const u=q.clone().lerp(b,.25+.186*j)
         const v=offset(u,az+.57*sin(j*13.4),.013+.012*j,.068+R(-.024,.055))
         spear(u,v,choose([0x261b15,0x58402a,0x2e2119]),.012)
       }
     }
     start=q
   }
 }
 for(const [x,z,h] of [[-5.38,8.08,1.58],[-4.49,7.69,1.38],[-5.13,8.3,1.64],[-5.52,7.94,1.07],[-5.87,8.16,1.33]]){
   const fan=at(x,z);fan.y-=.07
   straps(fan,h,1)
   contact(x,z,.6*h,.59)
 }
 fern(-5.48,7.51,1.13,1.48)
 fern(-4.14,7.14,.59,1.17)
 seed=seedBefore
 // Fine scarlet brushes at outer nodes, concentrated in irregular
 // pockets on the sunny face. The fork carries the weight, not the wind.
 for(const p of tips){
   if(p.z<.06||p.x>17||p.x< -17||R()>.54+.33*cos(.73*p.x+1.8*p.y-.57*p.z))continue
   const a=R(.41,2.61),q=offset(p,a,R(.31,.62),R(.12,.43))
   limb(p,q,.019,.006,.022,1)
   for(let i=0;i<4;i++)spray(q,i*1.56,.14,.31,1.14,0xc2c28a)
   for(let i=0;i<4;i++){
     const centre=offset(q,i*2.4,R(.026,.127),R(.018,.094))
     const red=choose([0xf2121b,0xb40718,0xfa1a21,0xce0016])
     for(let k=0;k<(low?7:13);k++){
       const ang=k*2.4,h=R(.23,1.44),radius=R(.067,.131)
       const pt=offset(centre,ang,1.14*radius*cos(h),radius*sin(h))
       const id=flowers.put(centre,0x8c1710,.58)
       flowers.put(offset(pt,ang+1.57,.016,-.025),red,2.37)
       flowers.put(offset(pt,ang-1.57,.014,-.019),red,2.96)
       flowers.put(pt,0xff782a,2.15)
       flowers.index.push(id,id+1,id+2,id+1,id+3,id+2)
     }
   }
 }
 // Pools of fern on the high bank and small ponga beneath the bridge.
 for(const [x,z,h,r] of [[-9.93,7.4,2.16,2.06],[-12.22,7.31,3.18,2.37],[9.9,9.6,2.46,2.06],
   [8.7,6.16,1.68,1.66],[.61,.92,.43,.82],[-.94,1.53,.36,.65],[2.03,.47,.48,.89],[-6.18,11.52,1.16,1.69]])
   fern(x,z,h,r)
 // Layered broadleaf grove in the light wells, seen from inside the lounge.
 seed=3177
 for(const [x,z,h,r] of [[-7.29,-6.31,1.41,1.95],[-5.42,-7.63,1.93,1.72],[-3.58,-6.52,1.19,1.91],[-8.03,-8.91,2.35,2.19]])
   fern(x,z,h,r)
 for(let j=0;j<23;j++){
   const x=R(-10,-2.1),z=R(-10.3,-7.74),root=at(x,z)
   crown(offset(root,j,.1,R(.79,1.65)),R(1.23,2.11),low?9:14,1.14,choose(palette))
 }
 seed=pathSeed
 const vegetation={side:T.DoubleSide,vertexColors:true,roughness:.91}
 function standard(name,batch,options,cast=true){
  return draw(name,batch.geo(),new T.MeshStandardMaterial({...vegetation,...options}),cast,true)
 }
 // A natural stone stair on the bank reaches the living sliders.
 // Homogeneous risers and eased arrises catch a sliver of evening light.
 const path=batch(),insets=batch()
 function stepSlab(x,y,z,w,d){
  const stone=choose([0xe4ddd0,0xebdfce,0xdacdbd,0xf0e4d2])
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
  for(let j=0;j<4;j++){
   const h=[-.59,-.021,-.008,0][j],s=[-.013,0,.005,.016][j]
   for(let k=0;k<4;k++){
    const [a,b]=corners[k]
    const q=V(x+a*(w*.5-s),y+h,z+b*(d*.5-s))
    const id=path.put(q,stone,[.22,.66,.82,1][j],q.x*.59+.5*h,q.z*.57-h*.53)
    if(j&&k)path.quad(id-5,id-4,id-1,id)
    if(j&&k===3)path.quad(id-4,id-7,id,id-3)
    if(j===3&&k===3)path.quad(id-3,id-2,id,id-1)
   }
  }
 }
 function bollard(x,z){
  const y=height(x,z),n=7
  for(let k=0;k<4;k++){
   const tint=k===2?0xffcb80:0x46322b
   const side=k===2?insets:path
   for(let i=0;i<=n;i++){
    const a=tau*i/n,w=k===2?.042:.045
    for(let j=0;j<2;j++){
     const r=k===3&&j?.002:w
     const h=[[-.14,.416],[.453,.508],[.415,.455],[.508,.509]][k][j]
     const id=side.put(V(x+r*cos(a),y+h,z+r*sin(a)),tint,1,.2,.6)
     if(i&&j)side.quad(id-3,id-2,id-1,id)
    }
   }
  }
  contact(x,z,.22)
 }
 // Each intermediate landing also serves as the last tread of the
 // flight below. No doubled riser or slot at either junction.
 const edge=entryX-.884
 for(let f=0;f<=3;f++){
  const z=3.5+period*f,y=3.2-f*12*rise
  stepSlab(entryX,y,z+rest/2,1.62,rest)
  if(f===3)break
  for(let j=1;j<=11;j++)stepSlab(entryX,y-j*rise,z+rest+(j-.5)*pitch,1.62,pitch)
  bollard(edge,z+.535)
  bollard(edge,z+.535+period/2)
 }
 const stepMesh=standard('Split limestone garden steps',path,{map:tex(asset('studio-limestone')),roughness:.76})
 const stepLights=draw('Shielded path lights',insets.geo(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 function footlights(s){
  s.uniforms.twilight=dusk
  s.vertexShader='varying vec2 stair;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstair=position.xz;')
  s.fragmentShader='varying vec2 stair;uniform float twilight;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`
   #include <lights_fragment_end>
   float zLamp=mod(stair.y-4.035+1.08,2.16)-1.08;
   float xLamp=stair.x+1.404;
   vec2 beam=vec2(xLamp,zLamp);
   float light=exp(-3.8*dot(beam,beam))*smoothstep(2.94,3.8,stair.y)*smoothstep(-16.,-15.,-stair.y);
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.29,.612,.236)*light*twilight;
  `)
 }
 stepMesh.material.onBeforeCompile=footlights
 const trunk=standard('Coastal pōhutukawa • branches and buttresses',wood,{map:tex(asset('pohutukawa-bark')),
   normalMap:tex(asset('pohutukawa-bark-n'),1,1,true),normalScale:new T.Vector2(.81,.81)})
 const leaves=standard('Branch sprays • pōhutukawa and coastal scrub',canopy,{map:tex(asset('pohutukawa-sprays')),alphaTest:.36})
 const frond=standard('Ponga • arching fronds',ferns,{map:fernMap,alphaTest:.24,alphaToCoverage:true})
 const grassNode=standard('Harakeke and tī kōuka',grass,{roughness:.54})
 const sedges=standard('Pūrei and copper tussock',meadow,{roughness:.71})
 const blossom=standard('Toetoe, kōrari and hebe',flowers,{roughness:.68})
 standard('Greywacke',rocks,{map:tex(asset('rock_face_03'))})
 // Match wind phase across the plants at each root. Position weights
 // stop movement below ground and let flexible leaf tips lift in a gust.
 for(const m of [leaves,frond,grassNode,sedges,blossom,trunk]){
  const isSpray=m===leaves
  const isBlade=m===grassNode||m===sedges
  const isFern=m===frond
  const foliage=m!==trunk
  const wave=isSpray?'fract(uv.y*2.)*.018':isFern?'uv.x*uv.x*.059':m===blossom?'.018':m===trunk?'0.':'uv.y*uv.y*.046'
  m.material.customProgramCacheKey=()=>'ridge4-'+(isBlade?'blade':m.name)
  m.material.onBeforeCompile=s=>{
   s.uniforms.twilight=dusk;s.uniforms.elapsed=elapsed
   s.vertexShader='varying vec2 leafUV; varying vec3 root; uniform float elapsed;\n'+s.vertexShader
    .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      leafUV=uv;root=position;
      float phase=elapsed*1.68-dot(position.xz,vec2(.59,.32));
      float gust=.71+.27*sin(phase*.35+position.y*.46);
      float bend=gust*(sin(phase)+.28*cos(2.81*phase+position.y*1.85))*${wave};
      transformed+=bend*vec3(1.,-.27,.42);
    `)
   s.fragmentShader='uniform float twilight;varying vec2 leafUV; varying vec3 root;\n'+s.fragmentShader
   if(m===trunk)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float seams=sin(root.x*5.+root.y*.86+sin(root.z*8.2))*cos(root.y*4.4+root.z*13.);
     float grain=texture2D(map,vMapUv*3.7).r;
     float moss=smoothstep(.51,.96,seams+.57*grain+.19*vNormal.y);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.029,.054,.011)*(.39+grain*3.6),moss*.86);
   `)
   if(isSpray)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     // Silver lower leaves and sun-warmed tips. Break up the uniform
     // colour of the canopy without another texture fetch.
     float crownLight=.5+.5*sin(root.x*1.37+root.z*.67+root.y*2.53);
     float tipLight=fract(leafUV.y*2.);
     crownLight*=.86+.14*sin(4.21*root.y+6.1*root.x);
     diffuseColor.rgb*=mix(vec3(.64,.91,.83),vec3(1.26,1.14,.83),crownLight);
     diffuseColor.rgb+=vec3(.016,.023,.012)*tipLight*(.29+.71*crownLight);
   `)
   if(isBlade)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float u=leafUV.x;
     float line=abs(u-.5);
     float dp=min(1.,fwidth(u));
     float spine=1.-smoothstep(.008,.055+dp,line);
     float edge=smoothstep(.45-dp,.497,line);
     float vein=abs(fract(leafUV.y*13.-line*3.)-.5);
     float ribs=(1.-smoothstep(.018,.094,vein))*(1.-smoothstep(.025,.41,fwidth(leafUV.y)*13.));
     float strands=(.1*sin(u*76.)+.058*sin(u*178.))*(1.-smoothstep(.01,.1,dp));
     float bladeAge=smoothstep(.72,1.,leafUV.y);
     diffuseColor.rgb*=1.+strands+ribs*.081+spine*.37+edge*vec3(.59,.28,.06);
     diffuseColor.rgb*=mix(vec3(.91,.98,.91),vec3(1.23,1.14,.84),bladeAge);
   `)
   if(isBlade||isFern||m===blossom)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    diffuseColor.rgb*=mix(.75,.4,twilight);
   `)
   s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>' ,`
    #include <lights_fragment_end>
    vec3 keyLight=normalize(mat3(viewMatrix)*vec3(18.,19.-17.*twilight,27.));
    float sky=.58+.42*dot(normal,viewMatrix[1].xyz);
    float through=max(0.,-dot(keyLight,normal));
    float rim=pow(max(0.,dot(normalize(vViewPosition),-keyLight)),4.);
    float tissue=smoothstep(.45,.999,leafUV.y);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*(1.-twilight)*rim*through*(.44+tissue)*vec3(1.16,1.01,.43);
    float chamber=exp(-.166*(root.z-4.8)*(root.z-4.8)-.004*root.x*root.x);
    float lamp=chamber*pow(.52+.48*cos(root.x*1.7+.64*root.z),2.);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.83,.81,.42)*through*(1.-.83*twilight);
    reflectedLight.indirectDiffuse+=vec3(.009,.012,.013)*twilight*sky;
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.32,.366,.34)*(.28+.57*twilight)*sky;
    ${foliage?`
    float lift=.24+.046*sin(root.z*1.19+root.x*.78)+.095*cos(root.z*1.71);
    vec3 skylight=vec3(.36,.52,.69)*(.62+.48*sky);
    // Use the same lamp centres as the stone shader. Occlude above the cap.
    float dz=mod(root.z-4.035+1.08,2.16)-1.08;
    float dx=root.x+1.404;
    float dh=max(0.,root.y+.51*root.z-5.32);
    float pathLight=exp(-3.3*(dx*dx+dz*dz)-7.*dh*dh)*smoothstep(3.2,3.96,root.z)
                    *(1.-smoothstep(14.94,15.84,root.z));
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.31,.68,.22)*pathLight*twilight;
    vec3 indirect=twilight*(skylight+vec3(.94,.51,.28)*(.71*chamber+1.18*lamp));
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*lift*(vec3(.22)+indirect);
    `:''}
    ${isFern?`
     float lower=step(.0,-dot(normal,viewMatrix[1].xyz));
     reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.077+sky*.083)*vec3(.7,.91,.88);
     reflectedLight.indirectDiffuse+=lower*vec3(.019,.034,.026)*(.45+.71*sky);
    `:''}
   `)
  }
 }
 const n=low?66:88
 function coord(i){
  const a=(i-n*.5)/(n*.5)
  return 19*a+35*pow(a,11)
 }
 // Lay the understory on the same triangles that the renderer draws.
 const knots=Array.from({length:n+1},(_,i)=>coord(i))
 const bed=knots.map(x=>knots.map(z=>height(x,z)))
 function left(v){
  let i=0,j=n
  while(j>i+1){
   const mid=(i+j)>>1
   if(knots[mid]<=v)i=mid
   else j=mid
  }
  return i
 }
 function groundAt(x,z){
  const i=left(x),j=left(z)
  const u=(x-knots[i])/(knots[i+1]-knots[i]),v=(z-knots[j])/(knots[j+1]-knots[j])
  const b=bed[i+1][j],c=bed[i][j+1]
  if(u+v<1)return bed[i][j]*(1-u-v)+b*u+c*v
  return bed[i+1][j+1]*(u+v-1)+b*(1-v)+c*(1-u)
 }
 // The entire bank is visible at orbit distance. Build a second canopy at
 // the scale of shrubs, with dense branchlets on the exposed edges. Their
 // roots are in metres in the terrain mesh, independent of the camera.
 const scrubSeed=seed
 seed=0x70261
 const folio=document.createElement('canvas')
 folio.width=folio.height=768
 const ink=folio.getContext('2d')
 // Each cell is a single spray. The lower cells hold grass and manuka.
 // Greyscale stores diffuse response across a folded leaf, tinted per stem.
 for(let cell=0;cell<4;cell++){
  ink.save()
  ink.translate((cell%2)*384+192,384*floor(cell/2)+374)
  ink.beginPath();ink.rect(-188,-370,376,376);ink.clip()
  if(cell===2){
   for(let i=0;i<92;i++){
    const d=R(-1,1),u=d*R(96,189),v=-R(229,360)*(1-.4*d*d)
    const edge=R(1.9,6),k=R(90,241)|0
    ink.fillStyle='rgb('+k+','+k+','+k+')'
    ink.beginPath();ink.moveTo(d*33,6)
    ink.bezierCurveTo(d*53,v*.66,u*.72,v,u,v*(1-.49*d*d))
    ink.bezierCurveTo(u*.7+edge,v+6,d*53+edge,v*.62,d*33+edge,6)
    ink.fill()
   }
  }else{
   function leaf(x,y,a,w,l,k){
    const u=cos(a),v=sin(a)
    for(const hand of [-1,1]){
     const shade=floor(k*(hand<0?.69:1))
     ink.fillStyle='rgb('+shade+','+shade+','+shade+')'
     ink.beginPath();ink.moveTo(x,y)
     ink.quadraticCurveTo(x+u*l*.63-v*w*hand,y+v*l*.63+u*w*hand,x+u*l,y+v*l)
     ink.lineTo(x+u*l*.44+v*w*.08,y+v*l*.44-u*w*.08);ink.fill()
    }
   }
   for(let j=0;j<(cell===3?29:cell===1?12:18);j++){
    const s=(j%2?1:-1)*R(.04,1),tip=s*R(101,153),h=R(181,318)*(1-.34*s*s)
    let x=R(-56,56),y=0
    for(let i=1;i<=9;i++){
     const v=i/9,dx=tip*v**1.14+R(-8,8),dy=-h*v
     ink.beginPath();ink.moveTo(x,y);ink.lineTo(dx,dy)
     ink.lineWidth=4.2-3*v;ink.strokeStyle='#66635b';ink.stroke()
     x=dx;y=dy
     if(i<2)continue
     const angle=-1.57+s*.95+.32*sin(i+j)
     for(let l=-1;l<=1;l++){
      const length=R(19,cell===3?39:cell===1?47:56)
      leaf(x,y,angle+l*R(.54,1.38),length*(cell===3?.31:.53),length,R(117,249)*(.66+.34*v))
     }
    }
   }
  }
  ink.restore()
 }
 const sprays=new T.CanvasTexture(folio)
 const bank=batch(),paletteBank=[0x7b9149,0x5a8451,0x728a58,0x557046,0x859544,0x68794b]
 // Share one lightweight cutout pass for the distant foliage. Light is
 // evaluated at the root, shoulder and tip, with shade down in the crown.
 function tuft(root,a,w,h,spread,cell,tint,k,sideTilt){
  const side=V(-sin(a),sideTilt,cos(a)).normalize()
  const u=(cell%2)*.5+.25,v=cell>1?0:.5
  const end=offset(root,a,spread,h)
  const w0=.69*w,w1=1.04*w
  const start=bank.put(root.clone().addScaledVector(side,-w0),tint,k*.115,u-.246,v+.004)
  bank.put(root.clone().addScaledVector(side,w0),tint,k*.18,u+.246,v+.004)
  bank.put(end.clone().addScaledVector(side,-w1),tint,k*.97,u-.246,v+.496)
  bank.put(end.addScaledVector(side,w1),tint,k*1.19,u+.246,v+.496)
  bank.quad(start,start+1,start+2,start+3)
 }
 function shrub(x,z,r,h,blade,k){
  const root=V(x,groundAt(x,z),z),a=R(0,tau)
  root.y-=min(h*.24,.21)
  const tint=blade?choose([0x81944c,0x978657,0x82974b,0x63783b]):choose(paletteBank)
  const cell=blade?2:choose([0,1,3])
  const count=blade?3:low?5:7
  for(let j=0;j<count;j++){
   const f=(j+.5)/count,az=a+j*2.39996
   const light=k*(.79+.24*cos(az-.9))*R(.78,1.12)
   tuft(root,az,r*R(.69,1.08),h*(1.45-.65*f)*R(.79,1.2),r*(.23+1.24*f),cell,tint,light,R(-.52,.52))
  }
  contact(x,z,r*1.61,.84)
 }
 // Open glades allow the long view over the bay. Plant up to the flank
 // of the approach without letting foliage grow into the stair or windows.
 for(let j=0;j<42;j++)for(let i=0;i<63;i++){
  const x=(i-31)*.92+R(-.46,.46),z=(j-12)*.91+R(-.45,.45)
  const d=abs(x-track(z)),edge=max(abs(x)-10.35,abs(z)-3.82)
  if(edge<.61||d<1.8||height(x,z)<-13.9)continue
  if(z<-4.3&&abs(x)<10.6)continue
  if(z<-4&&abs(x)>19&&R()>.35)continue
  if(abs(x)<9.26&&z<8.7&&R()>.18)continue
  const exposed=sin(x*.72-z*.41+.38*sin(x*1.91))+cos(.41*x+z*.79)+.75*sin(z*1.8+x*.99)
  const leafy=ease((exposed+1.43)/2.88)
  const scale=R(.69,1.33)*(.71+.39*leafy)
  const radius=min(d*.32,edge*.65,scale*1.08)
  const y=max(.42,1.13+.48*sin(z*.49-x*.24))*scale
  const short=leafy<.21||R()<.23||edge<1.9
  shrub(x,z,radius,short?.74*radius:min(y,1.91*radius),short,R(.81,1.3))
 }
 // A low ground layer between the larger fern and flax crowns.
 // Keep the stair and the undercroft open right down to grade.
 for(let j=0;j<132;j++){
  const x=R(-9.6,9.6),z=R(4.82,9.8)
  if(abs(x-track(z))<1.9)continue
  const r=R(.26,.62)
  shrub(x,z,r,r*R(.67,1.08),false,R(.59,.97))
 }
 // On the steep faces, trail out over the lip instead of planting
 // vertical tufts along parallel contours. Anchor each one to its triangle.
 for(let j=0;j<32;j++)for(let i=0;i<54;i++){
  const x=i-26.5+R(-.47,.47),z=j-9+R(-.42,.42)
  if(abs(x)<13&&z<17)continue
  const y=groundAt(x,z)
  if(y<-12.6)continue
  const dx=groundAt(x-.5,z)-groundAt(x+.5,z),dz=groundAt(x,z-.5)-groundAt(x,z+.5)
  if(dx*dx+dz*dz<.69)continue
  const a=Math.atan2(dz,dx),rs=R(.56,1.28),p=V(x,y-.08,z)
  const hue=choose(paletteBank)
  for(let k=0;k<3;k++){
   tuft(p,a+R(-1,1),rs*R(.61,1.09),rs*R(-1.56,-.64),rs*.77,k%2,hue,R(.55,.96),R(-.28,.28))
  }
 }
 // Asymmetric infill on the leeward side of a fork. Stems originate
 // directly on the parent branch so the tree holds up from the reverse.
 for(const [p,a,w] of leafJoints){
  const count=low?5:7
  for(let j=0;j<count;j++){
   // Offset successive sprays along each fork, with a shorter windward face.
   const b=a+j*2.39996+.29*sin(j*3.7+p.z),outer=w*R(.72,1.25)*(1.-.17*cos(b-.61))
   tuft(p,b,outer*.59,R(-.21,1.33)*outer,outer*R(.47,1.11),j%3?1:0,
    choose([0x668149,0x4e724a,0x60845a,0x718a4b]),R(.65,1.24),R(-.9,.9))
  }
 }
 const bankGeo=bank.geo(false)
 const mass=new T.MeshBasicMaterial({map:sprays,alphaTest:.33,alphaToCoverage:true,vertexColors:true,side:T.DoubleSide})
 mass.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{elapsed,dusk})
  s.vertexShader='uniform float elapsed,dusk;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float wave=dot(position.xz,vec2(.48,.61))-elapsed*1.61;
    float tip=smoothstep(.014,.465,mod(uv.y,.5));
    transformed.xz+=tip*vec2(.037,.014)*(sin(wave)+.39*sin(2.63*wave+position.y));
    float sunward=.72+.22*sin(dot(position,vec3(.89,1.65,.73)))+.12*cos(position.x*.51-position.z*.78);
    float high=smoothstep(-1.,5.,position.y);
    float speck=sin(4.02*position.y+2.18*position.x)*cos(2.1*position.z+position.y);
    sunward*=.92+.14*high+.09*speck;
    vColor.rgb*=mix(vec3(.83,.94,1.07),vec3(1.11,1.03,.89),clamp(sunward*tip+.19*high,0.,1.));
    vec3 last=mix(vec3(.21,.29,.41),vec3(.69,.55,.38),smoothstep(.34,1.,sunward));
    vColor.rgb*=mix(vec3(1.13,1.13,1.07),last,dusk)*sunward;
  `)
 }
 draw('Coastal canopy • shaded crowns, scrub and grass',bankGeo,mass)
 seed=scrubSeed
 const ao=field(cover,coverSize),scrubMap=tex(asset('aerial_grass_rock'))
 ao.wrapS=ao.wrapT=T.ClampToEdgeWrapping
 const terrain=batch()
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=coord(i),z=coord(j)
  const q=V(x,bed[i][j],z)
  const k=terrain.put(q,0xffffff,1,x*.35,z*.35)
  if(i&&j)terrain.quad(k-n-2,k-n-1,k-1,k)
 }
 const stoneFace=tex(asset('rock_face_03'))
 const soil=standard('Mulch, weathered clay and native ground cover',terrain,{map:tex(asset('chips-color'))},false)
 // Shade the distant gulf only in gaps between the building, bank and trees.
 if(low){soil.renderOrder=-1;islandNode.renderOrder=20;tide.renderOrder=30}
 soil.material.onBeforeCompile=s=>{
  footlights(s)
  Object.assign(s.uniforms,{cover:{value:ao},stoneFace:{value:stoneFace},scrub:{value:scrubMap},air:{value:air},dusk,elapsed})
  s.vertexShader='varying vec3 site;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsite=position;')
  s.fragmentShader='varying vec3 site; uniform sampler2D cover,stoneFace,scrub,air; uniform float dusk;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    vec2 p=site.xz;
    vec3 chips=texture2D(map,vMapUv).rgb;
    // Compressing the old overhead map down a bluff stretched it into streaks.
    vec3 axis=abs(normalize(cross(dFdx(site),dFdy(site))));
    vec2 slopeUV=vec2(p.x+.65*p.y,site.y-.26*p.y+.19*p.x);
    vec3 rockFace=texture2D(stoneFace,slopeUV*vec2(.146,.215)).rgb;
    float bluff=1.-smoothstep(.54,.91,axis.y);
    vec3 heath=texture2D(scrub,p*.123+site.y*.023).rgb;
    float bank=texture2D(air,p*.0048).r;
    float rock=texture2D(air,p*.038).r;
    float turf=smoothstep(.22,.76,.63*bank+.37*rock+.31*smoothstep(3.7,7.,abs(p.y)))*smoothstep(.49,1.12,abs(p.x+.52));
    float shade=texture2D(cover,p/48.+.5).r;
    float shelter=1.-smoothstep(-.45,1.4,max(abs(p.x)-9.5,abs(p.y)-3.53));
    float shadowFoot=(1.-smoothstep(-.1,.92,abs(p.x-5.5)-2.94))*(1.-smoothstep(3.4,4.45,abs(p.y)));
    vec3 soil=chips*vec3(1.11,.76,.61)*(.62+rock*.77);
    float grit=texture2D(air,p*.27).r;
    float moss=smoothstep(.39,.66,.31*bank+.21*rock+.34*grit+.14*(1.-shade));
    soil=mix(soil,heath*vec3(.37,.64,.29),.78*moss);
    soil*=.56+.59*grit;
    soil*=1.-.44*exp(-1.33*abs(p.y-3.64))*step(abs(p.x),9.3);
    float outer=smoothstep(.7,2.8,max(abs(p.x)-9.68,p.y-3.26));
    float lichen=smoothstep(.31,.69,rock*.43+bank*.22+grit*.35);
    vec3 face=rockFace*mix(vec3(.42,.41,.35),vec3(.22,.34,.14),lichen);
    vec3 ground=mix(soil,heath*vec3(.41,.67,.43),max(turf,outer*.94));
    ground*=mix(1.,.51+.41*grit,outer);
    diffuseColor.rgb*=mix(ground,face,bluff*outer*.83)*(.42+.58*shade)*(1.-.71*shelter)*(1.-.77*shadowFoot);
   `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    float pool=exp(-.43*dot(p-vec2(.11,1.03),p-vec2(.11,1.03)))+.59*exp(-.29*dot(p-vec2(4.03,3.78),p-vec2(4.03,3.78)));
    reflectedLight.indirectDiffuse+=dusk*diffuseColor.rgb*vec3(1.61,.62,.28)*pool+vec3(.0056,.0026,.0084)*dusk;
   `)
 }
 return {group,update(evening=0){dusk.value=evening;stepLights.material.color.setScalar(.36+3.54*evening)},tick(seconds){elapsed.value=seconds},dispose(){sprays.dispose();fernMap.dispose();ao.dispose();air.dispose();shore.dispose()}}
}

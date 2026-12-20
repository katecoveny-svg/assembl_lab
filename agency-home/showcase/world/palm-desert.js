// Northland coastal study. World units in metres.
const TAU=2*Math.PI
const mix=(a,b,t)=>a+(b-a)*t
const sat=x=>Math.min(1,Math.max(0,x))
function smooth(x){x=sat(x);return x*x*(3-2*x)}
function hash(i,j) {
  let h=Math.imul(i,113693809)+Math.imul(j,154458517)
  h=Math.imul(h^(h>>>13),1274126177)
  return ((h^(h>>>16))>>>0)/4294967296
}
function noise(x,y,mask=65535) {
  const i=Math.floor(x),j=Math.floor(y),f=smooth(x-i),g=smooth(y-j)
  return mix(mix(hash(i&mask,j&mask),hash(i+1&mask,j&mask),f),
             mix(hash(i&mask,j+1&mask),hash(i+1&mask,j+1&mask),f),g)
}
function broken(x,y) {
  return noise(x,y)+.5*noise(2.17*x,2.17*y)+.26*noise(x*4.4,y*4.4)+.11*noise(9.81*x,9.81*y)-.935
}

function cirrusMap(T) {
  const size=128,data=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size,k=4*(j*size+i)
    const n=f=>noise(u*f,v*f,f-1)
    const a=n(4),b=n(8),c=n(16),d=n(32),e=n(64),f=n(128)
    data[k]=255*(.43*a+.26*b+.16*c+.09*d+.04*e+.02*f)
    data[k+1]=255*(.42*c+.29*d+.19*e+.1*f)
    data[k+2]=255*(.53*e+.47*f)
    data[k+3]=255*hash(i,j)
  }
  const tex=new T.DataTexture(data,size,size)
  tex.wrapT=tex.wrapS=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

const output=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
const atmosphere=`
 uniform float dusk,clock;
 uniform vec3 sun;
 uniform sampler2D noiseField;
 varying vec3 world;
 vec3 pair(vec3 a,vec3 b){return mix(a,b,dusk);}
 float sat(float x){return clamp(x,0.,1.);}
 vec3 haze(float warm){
   return pair(mix(vec3(1.23,1.36,1.51),vec3(2.25,1.85,1.41),warm),
               mix(vec3(.91,.35,.238),vec3(1.93,.54,.174),warm));
 }`
const skyVertex=`
 varying vec3 world;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const skyFragment=atmosphere+`
 void main(){
   vec3 ray=normalize(world-cameraPosition);
   float height=max(.001,ray.y);
   float aim=sat(dot(ray,sun));
   float toward=pow(sat(dot(ray.xz,normalize(sun.xz))),4.);
   float thickness=1.-exp(-pow(height,.87)*4.8);
   vec3 blue=pair(vec3(.018,.161,.436),vec3(.026,.056,.173));
   vec3 shade=pair(vec3(.1,.408,.763),vec3(.153,.134,.271));
   vec3 gradient=mix(haze(toward),shade,thickness);
   gradient=mix(gradient,blue,1.-exp(-height*3.9));
   vec3 glow=pair(vec3(1.,.843,.582),vec3(1.,.44,.153));
   gradient+=glow*(.69*pow(aim,11.)+3.1*pow(aim,185.));
   // A high, wind-stretched layer, with finer cross-grain ice streaks.
   vec2 uv=vec2(ray.x-.36*ray.z,ray.z+.36*ray.x)*vec2(.09,.172)/(height+.07);
   uv+=vec2(.123+.00059*clock,.37);
   vec2 drift=texture2D(noiseField,uv*.64).rg-.5;
   vec2 high=texture2D(noiseField,uv+drift*.105).rg;
   vec2 fine=texture2D(noiseField,uv*vec2(1.13,3.11)+drift*.096).rg;
   float mass=.57*high.x+.21*fine.x+.13*high.y+.09*fine.y;
   float veil=smoothstep(.517,.76,mass)*smoothstep(.045,.197,height);
   vec3 ice=pair(vec3(2.,2.02,2.04),vec3(.62,.218,.181));
   gradient=mix(gradient,ice+glow*aim*aim*.62,veil*.285);
   gradient+=glow*(22.*smoothstep(.999977,.999994,aim));
   gl_FragColor=vec4(gradient,1.);
`+output

// The courtyard sits above a scalloped sand shelf. The islands use separate
// radial meshes, so the channels remain open from all points on the walk.
export function desert({T,group,low,tex,sun,reduced,deck=false}){
 const field=cirrusMap(T)
 const uniforms={noiseField:{value:field},clock:{value:0},dusk:{value:0},sun:{value:sun.position.clone().normalize()}}
 const sky=new T.Mesh(new T.SphereGeometry(1570,24,16),new T.ShaderMaterial({uniforms,vertexShader:skyVertex,fragmentShader:skyFragment,side:T.BackSide,depthWrite:false}))
 sky.renderOrder=20;sky.frustumCulled=false
 // Angular skyline of the generated headlands, measured from the courtyard.
 // Store slope and range so only water in front of each ridge reflects it.
 const ridge=new Uint8Array(1024*4)
 const horizon=new T.DataTexture(ridge,1024,1)
 horizon.wrapS=T.RepeatWrapping
 horizon.minFilter=horizon.magFilter=T.LinearFilter
 horizon.needsUpdate=true
 uniforms.ridgeMap={value:horizon}
 const water=new T.Mesh(new T.PlaneGeometry(2050,2050).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms,vertexShader:skyVertex,fragmentShader:atmosphere+`
 uniform sampler2D ridgeMap;
 void main(){
   vec2 p=world.xz;
   vec3 eye=normalize(cameraPosition-world);
   float r=length(p),t=clock*.039;
   vec2 swell=texture2D(noiseField,p*vec2(.027,.083)+vec2(t*.21,t)).rg-.5;
   vec2 grain=texture2D(noiseField,p*vec2(.081,.33)+swell*.09-vec2(t*.37,t)).gb-.5;
   vec3 n=normalize(vec3(swell.x*.25+grain.y*.18,1.,swell.y*.27+grain.x*.22));
   float glint=pow(max(dot(reflect(-eye,n),sun),0.),260.);
   float shallows=1.-smoothstep(24.,76.,r+12.*swell.x);
   vec3 sea=mix(vec3(.003,.114,.174),vec3(.029,.337,.298),shallows);
   float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),5.);
   vec3 c=mix(sea*(.89+.37*swell.y+.34*grain.y)*pair(vec3(1.),vec3(.24,.27,.41)),pair(vec3(.32,.59,.83),vec3(.32,.13,.17)),.27*fresnel);
   float bearing=atan(p.x,p.y)/6.2831853+.5;
   vec2 ridge=texture2D(ridgeMap,vec2(bearing+.012*n.x,.5)).rg;
   float distanceToRidge=ridge.g*768.;
   float rise=(distanceToRidge-r)*max(.002,eye.y+.47*n.z);
   float cover=smoothstep(-2.,3.,ridge.r*.5*distanceToRidge-rise)*smoothstep(0.,6.,distanceToRidge-r);
   c=mix(c,c*vec3(.38,.55,.47),cover*fresnel*.81);
   // Long wind lanes and broken highlights retain structure at grazing angles.
   float band=texture2D(noiseField,p*vec2(.0024,.0086)+.018*swell+t*.017).g;
   float chop=texture2D(noiseField,p*vec2(.035,.17)+.06*swell+t*.09).b;
   c*=.73+.31*band+.21*chop;
   c+=pair(vec3(.105,.148,.17),vec3(.086,.041,.025))*smoothstep(.62,.85,chop+.24*grain.x)*fresnel;
   c+=pair(vec3(.38,.51,.56),vec3(.38,.18,.1))*smoothstep(.74,.97,grain.x+.55*swell.y+.54)*(.32+fresnel);
   c+=pair(vec3(4.,3.8,3.4),vec3(4.,1.3,.48))*glint;
   c=mix(c,pair(vec3(.64,.78,.93),vec3(.42,.21,.31)),smoothstep(150.,1050.,r)*.87);
   gl_FragColor=vec4(c,1.);
`+output}))
 water.position.y=-5.8
 const pos=[],rgb=[],uv=[],idx=[]
 function island(cx,cz,rx,rz,height,seed,home=false){
  const cols=home?152:low?108:148,rows=home?24:low?17:23
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const a=TAU*i/cols,u=Math.sin(a),v=Math.cos(a),f=j/rows
   const shore=1+.27*broken(seed+u*2,v*2)+.09*broken(u*8,v*8)
   const d=home?f*34:f*shore
   const x=cx+d*rx*u,z=cz+d*rz*v
   const patch=broken(x*.16,z*.16),canopy=broken(x*.47,z*.47)
   const edge=d-14.3
   // Shift each high point off centre and leave low rocky spurs.
   const ridgeBias=home?1:.79+.31*f*Math.cos(a-seed*2.4)+.23*broken(x*.011+seed,z*.014)
   const y=home?(!deck&&x>-7&&x<5&&z>1.6&&z<8.8?-3:-.049)+smooth(edge/4)*(.47*patch-.37)-4.9*smooth(edge/(7.7+shore*2))-.24*Math.max(edge-10,0):
    -1.7+height*.68*ridgeBias*Math.pow(Math.max(0,1-f*f),1.22)*(.89+.39*broken(x*.022+seed,z*.031)+.12*patch)+canopy*2.4-5.8
   if(!home&&y>-5.8){
    const range=Math.hypot(x,z),bin=Math.floor(1024*(.5+Math.atan2(x,z)/TAU))
    const slope=Math.min(255,Math.round(510*(y+5.8)/range))
    const span=Math.ceil(490/range)
    for(let offset=-span;offset<=span;offset++){
     const index=((bin+offset)&1023)*4
     if(slope>ridge[index]){
      ridge[index]=slope
      ridge[index+1]=Math.round(255*range/768)
     }
    }
   }
   // Broken canopy line, with a pale apron between foliage and tide.
   const c=new T.Color(home?0x64543e:0x0f291f).lerp(new T.Color(home?0x978d65:0x43582e),sat(.42+patch*.81+canopy*.6))
   c.multiplyScalar(.76+.49*canopy+.22*patch)
   c.lerp(new T.Color(home?0xe5d1a9:0x92836e),smooth((-y-4.28+patch*.61)/.96))
   const k=pos.length/3
   pos.push(x,y,z);rgb.push(c.r,c.g,c.b);uv.push(x*.31,z*.31)
   if(i<cols&&j<rows)idx.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2)
  }
 }
 island(0,0,1,1,0,11,true)
 for(const [i,args] of [[-185,-10,59,31,15],[-321,-237,143,90,41],[-120,-336,94,55,34],[86,-165,59,40,24],[249,-87,104,52,45],[161,125,59,42,27],[-74,199,85,36,26],[-282,132,74,62,47],[50,498,212,90,64],[85,-573,238,86,76]].entries())island(...args,i+1)
 const g=new T.BufferGeometry()
 for(const [key,arr,n] of [['position',pos,3],['color',rgb,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 g.setIndex(idx);g.computeVertexNormals()
 // Overlapping crowns break up the smooth island outline. Bake the
 // light gradient into one low-poly canopy mesh instead of one draw per tree.
 const crowns=[],tones=[],faces=[]
 for(let i=0;i<pos.length;i+=3){
   const x=pos[i],y=pos[i+1],z=pos[i+2]
   if(y< -4.5||x*x+z*z<1600||hash(i,3)>(low?.38:.66))continue
   // A sunlit shoulder above a shaded skirt softens the outline of
   // the nearest headlands. Keep distant crowns on the cheaper single ring.
   const radius=1.24+hash(i,9)*2.98,k=crowns.length/3
   const near=x*x+z*z<(low?171:245)**2
   const color=new T.Color(0x1d3728).lerp(new T.Color(0x697e46),hash(i,78)*.73)
   const rings=near?2:1
   for(let ring=0;ring<rings;ring++)for(let j=0;j<6;j++){
     const a=j*TAU/6+i,scale=radius*(.67+.6*hash(i,j))*(ring?.54:1)
     const y0=ring?.24+.16*hash(j+3,i):-.39+.22*hash(j,i)
     crowns.push(x+scale*Math.cos(a)*1.22,y+y0*radius,z+scale*Math.sin(a))
     const light=ring?.79+.28*Math.sin(a+.53):.37+.18*Math.sin(a+.53)
     tones.push(color.r*light,color.g*light,color.b*light)
     const u=k+ring*6+j,v=k+ring*6+(j+1)%6
     if(ring+1===rings)faces.push(u,k+rings*6,v)
     else faces.push(u,u+6,v,v,u+6,v+6)
   }
   crowns.push(x,y+radius*(.43+.16*hash(i,27)),z)
   tones.push(color.r*1.08,color.g*1.08,color.b*1.08)
 }
 const foliage=new T.BufferGeometry()
 foliage.setAttribute('position',new T.Float32BufferAttribute(crowns,3))
 foliage.setAttribute('color',new T.Float32BufferAttribute(tones,3))
 foliage.setIndex(faces)
 const leaves=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
 attribute vec3 color;varying vec3 tint;varying vec3 world;
 void main(){tint=color;world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
 fragmentShader:atmosphere+`
 varying vec3 tint;
 void main(){
   vec3 tuft=texture2D(noiseField,world.xz*.026+world.y*.015).rgb;
   // Break up the repeated polygon edges at the scale of branch clusters.
   vec3 spray=texture2D(noiseField,world.xz*.092+world.y*vec2(.061,-.076)).rgb;
   if(.62*spray.g+.38*tuft.b<.29)discard;
   vec3 leaf=tint*pair(vec3(1.6,1.46,1.22),vec3(.37,.25,.32))*(.18+.84*tuft.b+.81*spray.b);
   float air=1.-exp(-.00076*max(0.,length(world.xz)-38.));
   gl_FragColor=vec4(mix(leaf,pair(vec3(.19,.307,.398),vec3(.12,.072,.13)),air),1.);
 `+output})
 group.add(new T.Mesh(foliage,leaves))
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.97,side:T.DoubleSide,map:tex('sandy_gravel.webp')})
 mat.onBeforeCompile=s=>{
  s.uniforms.isLawn={value:deck?1:0}
  s.uniforms.coastalField=uniforms.noiseField
  s.uniforms.twilight=uniforms.dusk
  s.vertexShader='varying vec3 coastPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoastPoint=position;')
  s.fragmentShader='uniform float isLawn;uniform sampler2D coastalField;uniform float twilight;varying vec3 coastPoint;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec3 sand=texture2D(map,vMapUv).rgb;
   vec2 q=coastPoint.xz+coastPoint.y*vec2(.35,.74);
   float offshore=smoothstep(39.,82.,length(q));
   vec3 clumps=texture2D(coastalField,q*.011).rgb;
   vec3 fine=texture2D(coastalField,q*.037+clumps.r*.026).rgb;
   float cover=smoothstep(.28,.76,.49*clumps.g+.31*fine.g+.20*fine.b);
   vec3 forest=mix(vec3(.13,.22,.26),vec3(1.13,1.14,.89),cover);
   // Fragment the crown shadows and eroded sandstone at the waterline.
   vec3 ripple=texture2D(coastalField,q*.082+fine.rg*.023).rgb;
   forest*=.56+.85*ripple.g+.23*ripple.b;
   diffuseColor.rgb*=mix(clamp(.47+1.42*sand,.55,1.35),forest,offshore);
   if(isLawn>.5 && offshore<.01 && coastPoint.y>-.3){
     float turf=smoothstep(.18,.72,clumps.g*.44+fine.g*.56);
     diffuseColor.rgb=mix(vec3(.052,.086,.031),vec3(.144,.192,.082),turf)*(.55+.84*sand.g)*(.46+1.02*texture2D(coastalField,q*vec2(1.38,.81)).b);
   }
   if(isLawn<.5 && offshore<.01 && coastPoint.y>-.45){
     vec3 mulch=texture2D(coastalField,q*vec2(.71,1.12)).rgb;
     diffuseColor.rgb*=mix(vec3(.36,.39,.31),vec3(1.07,1.17,.95),smoothstep(.23,.77,mulch.g*.58+fine.g*.42));
   }
   if(offshore>.5){
     float salt=1.-smoothstep(-5.55,-3.16,coastPoint.y+.92*clumps.g-1.3*fine.b);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.15,.107)*(.23+.94*ripple.b+.27*fine.g),salt);
   }
   float beach=1.-smoothstep(-5.66,-4.75,coastPoint.y+clumps.b*.53);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.32,.22)*(.31+fine.b*.63+.42*ripple.b),beach);
 `).replace('#include <opaque_fragment>',`
   float air=1.-exp(-.00076*max(0.,length(coastPoint.xz)-38.));
   outgoingLight=mix(outgoingLight,mix(vec3(.19,.307,.398),vec3(.12,.072,.13),twilight),air);
   #include <opaque_fragment>
 `)}
 const land=new T.Mesh(g,mat);land.receiveShadow=true
 group.add(land,sky,water)
 return {update(t,e){uniforms.clock.value=reduced?0:t;uniforms.dusk.value=e;uniforms.sun.value.copy(sun.position).normalize()},dispose(){horizon.dispose();field.dispose()}}
}

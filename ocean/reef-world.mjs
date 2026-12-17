import {waterLight} from './skin.mjs?v=tidelight3'
import {groundField} from './relief.mjs'
import {benthos} from './benthos.mjs?v=tidelight3'
export const oceanVS=`
varying vec3 w;
void main(){
 w=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const oceanFS=waterLight+`
varying vec3 w;
void main(){
 vec3 d=normalize(w-cameraPosition);
 vec3 c=waterColour(d);
 float t=elapsed*.47;
 // Look through the wave undersides. Anchor all three bands to the same
 // plane in world space, with a different wavelength and speed per train.
 if(d.y>.13){
   vec2 q=cameraPosition.xz+d.xz*max(1.35,3.2-cameraPosition.y)/d.y;
   mat2 bend=mat2(.906,.423,-.423,.906);
   vec2 drift=vec2(t*.37,-t*.14);
   float swell=detail(q*vec2(.73,1.38)+drift);
   vec2 shade=q+vec2(swell*.46,.073*sin(7.*q.x+3.*swell+t));
   float cap=noise(shade*vec2(4.3,9.8)+drift*3.);
   float wind=noise(bend*shade*vec2(10.7,19.3)-drift*5.+cap*.84);
   float rough=noise(q*vec2(21.,35.)+drift*12.+cap*2.+wind*.62);
   float facet=.39*swell+.29*cap+.22*wind+.1*rough;
   float glints=smoothstep(.51,.71,facet)+.29*smoothstep(.53,.74,wind)*rough;
   float lookup=smoothstep(.19,.56,d.y+.095*(cap-.43));
   vec3 lightRay=reefSun();
   float hl=pow(sat(dot(d,lightRay)),14.);
   float shine=pow(sat(dot(d,lightRay)),52.);
   float streak=sin(shade.x*3.1+t*.66+sin(4.79*shade.y-t));
   // Approximate Snell's window at cos(theta) = sqrt(1 - 1 / 1.337²).
   // Sloping facets break up the edge of the reflected underside.
   float facing=d.y+(cap-.5)*.15+(wind-.5)*.11+(swell-.5)*.085;
   float ring=smoothstep(.606,.721,facing);
   vec3 glass=mix(vec3(.021,.126,.143),vec3(.066,.292,.335),facet+.06*streak);
   glass*=mix(vec3(.56,.74,.81),vec3(1.),ring);
   glass+=vec3(.212,.285,.289)*ring*(.73+.52*cap);
   vec3 reflected=vec3(.44,.73,.725)*glints*(.22+.24*ring+.61*hl);
   vec3 flashWindow=vec3(.985,.974,.915)*(.71*shine+.15*hl)*(.19+.18*wind+1.1*glints);
   c=mix(c,(glass+reflected+flashWindow)*daylight,.94*lookup);
   c+=vec3(.135,.21,.195)*hl*(.33+.53*swell)*daylight;
 }
 gl_FragColor=vec4(c,1.);
}`
export const habitatVS=`
attribute vec3 nature;
varying vec3 w,n,meta;
varying vec2 tex;
uniform float elapsed,current,depthShift;
void main(){
  vec3 p=position;
  if(nature.x>1.5){
    float theta=elapsed*.92+position.z*.9+position.x*1.29;
    p.x+=current*nature.y*(.115+.13*sin(theta));
    p.z+=nature.y*.089*cos(theta*.7);
  }
  p.y-=depthShift;
  n=normal;w=p;meta=nature;tex=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export const habitatFS=waterLight+`
varying vec3 w,n,meta;
varying vec2 tex;
uniform vec4 shadowA,shadowB,shadowC;
uniform vec3 sightline;
uniform sampler2D substrate;
uniform float coated;
// Mirror inside each tile to prevent a hard seam. Leave a guard band
// for minified samples before crossing a material boundary.
vec3 tile(vec2 p,vec2 origin){
  vec2 t=1.-abs(mod(p,2.)-1.);
  return texture2D(substrate,origin+.014+.472*t).rgb;
}
float fishShadow(vec4 fish){
  float h=max(.02,fish.y-w.y);
  vec2 d=(w.xz-fish.xz+sun.xz*h*.51)/(fish.w*vec2(.42,.113)+h*.075);
  return exp(-dot(d,d))*.56/(1.+h*.68);
}
void main(){
  vec3 dir=normalize(cameraPosition-w);
  vec3 normal=normalize(n+vec3(.00001));
  if(dot(normal,dir)<0.)normal=-normal;
  if(meta.x>1.5){
    // Clear a narrow sightline only when the camera passes through kelp.
    vec3 look=sightline-cameraPosition;
    vec3 offset=w-cameraPosition;
    float along=clamp(dot(offset,look)/max(.0001,dot(look,look)),0.,1.);
    if(distance(offset,along*look)<.24+along*.16)discard;
  }
  float lace=ripple(w);
  vec3 local=w+vec3(0.,depthShift,0.);
  vec2 point=local.xz+local.y*vec2(.81,-.98);
  // A cliff face needs vertical detail even when its horizontal footprint
  // is tiny. Rotate two offset samples so relief never stretches to stripes.
  vec2 crag=vec2(.66*local.x-.84*local.z,local.y+.29*local.x+.41*local.z);
  float steep=1.-smoothstep(.18,.79,abs(normal.y));
  float stratum=detail(crag*8.3+local.z);
  float rust=mix(detail(point*5.4),stratum,.66*steep);
  // Estimate the projected footprint in metres. Once the pixel spans
  // several grains, shade their mean and skip the unresolved noise.
  float footprint=length(fwidth(local));
  float fine=1.-smoothstep(.004,.010,footprint);
  float grain=.5;
  if(fine>.0)grain=mix(.5,.57*noise(point*185.)+.43*noise(crag*169.),fine);
  float light=sat(dot(normal,reefSun()));
  float sunPatch=windowLight(w);
  // Use continuous bed elevation, not a binary category at each vertex.
  // Rippled sand collects against the broken shelf at the original tide
  // datum. Isolated rubble keeps its own stone material at any elevation.
  float bed=meta.x<.5?smoothstep(-1.015,-.878,local.y+.067*(rust-.5)+.042*steep):1.;
  vec3 c=vec3(0.);
  if(bed<1.){
    float dune=sin(w.x*26.3+w.z*13.+3.*detail(point*1.7)+.61*rust);
    vec3 shell=tile(point*2.24+.041*rust,vec2(.5,0.));
    shell=mix(shell,tile(point*1.29+.033*rust,vec2(.5,0.)),.4*rust);
    c=mix(vec3(.74,.731,.66),shell,.71*coated);
    c*=vec3(.81,1.01,.992)*(.74+.13*rust+.09*grain+.049*dune+.54*lace);
    c*=(.14+.86*meta.z)*(.71+.23*light)*(.63+.69*sunPatch);
    // Overlapping fish shadows still receive diffuse blue skylight.
    c*=max(.23,1.-fishShadow(shadowA)-fishShadow(shadowB)-fishShadow(shadowC));
  }
  if(bed>0.&&meta.x<1.5){
    vec3 sand=c;
    vec3 axis=pow(abs(normal),vec3(3.));
    axis/=max(.001,axis.x+axis.y+axis.z);
    vec3 q=local*1.81+rust*.017;
    float closeView=1.-smoothstep(.13,.52,length(w-cameraPosition));
    vec3 stone=axis.x*tile(q.zy,vec2(0.))+axis.y*tile(q.xz,vec2(.5))+axis.z*tile(q.xy,vec2(0.));
    vec3 mussels=tile(crag*2.62,vec2(.5));
    if(closeView>.01){
      vec3 micro=tile(point*8.7+crag*1.62,vec2(0.));
      stone=mix(stone,micro,closeView*.73);
      grain=mix(grain,noise((point+crag)*873.),closeView);
    }
    stone=mix(stone,mussels,.41*smoothstep(.32,.71,rust));
    float moss=mix(detail(point*4.6+54.),detail(crag*4.3+2.*stratum),.71*steep);
    float rose=noise(point*14.1+rust*2.);
    float band=axis.x*noise(local.yz*57.)+axis.y*noise(local.xz*49.)+axis.z*noise(local.xy*52.);
    float fringe=.59*band+.31*grain;
    float shade=smoothstep(-1.,-.32,local.y);
    vec3 coating=mix(vec3(.224,.263,.146),vec3(.406,.38,.202),moss);
    coating=mix(coating,vec3(.615,.231,.33),smoothstep(.58,.8,rose+fringe*.14));
    coating=mix(coating,vec3(.825,.571,.182),smoothstep(.63,.73,rust-.11*rose+.18*fringe));
    c=mix(vec3(.24,.211,.193),stone,coated);
    c*=mix(vec3(.84,1.08,1.02),vec3(1.07,1.29,.84),moss);
    c=mix(c,coating*(.57+1.03*fringe),.52*shade);
    c*=(.42+.54*light+.31*grain+.71*lace)*(.64+.63*sunPatch);
    float pores=1.-smoothstep(.005,.012,footprint);
    float pits=.5;
    if(pores>.0)pits=mix(.5,axis.x*noise(local.yz*139.)+axis.y*noise(local.xz*149.)+axis.z*noise(local.xy*131.),pores);
    float barnacle=smoothstep(.23,.77,rose)*smoothstep(.62,.85,pits);
    c*=.76+.421*pits;
    c+=vec3(.257,.269,.163)*barnacle;
    c*=.29+.86*smoothstep(.095,.82,meta.y);
    c*=1.-.41*fishShadow(shadowA)-.3*fishShadow(shadowB)-.34*fishShadow(shadowC);
    c+=vec3(.27,.27,.229)*pow(sat(dot(normal,normalize(sun+dir))),19.)*grain;
    c=mix(sand,c,bed);
  }else if(meta.x>1.5){
    float edge=2.*abs(tex.x-.5);
    float small=noise(tex*vec2(23.,54.)+meta.z*52.);
    if(edge>.67&&small>.98-.165*edge*edge)discard;
    float vein=.25*exp(-abs(tex.x-.5)*41.)+.32*pow(edge,4.);
    vec3 blade=tile(tex*vec2(.358,1.54)+meta.z*.72,vec2(0.,.5));
    c=mix(vec3(.278,.215,.086),blade,coated);
    c*=mix(vec3(.43,.713,.54),vec3(1.07,1.27,.86),meta.z);
    float through=pow(sat(dot(reefSun(),-dir)),3.);
    // Thin amber margins transmit more of the warm direct beam than the midrib.
    float margin=smoothstep(.37,.99,edge)*smoothstep(.03,.49,tex.y);
    c+=through*vec3(.172,.114,.036)*margin*(.34+.66*sunPatch);
    c*=(.21+.97*tex.y+.23*grain+vein)*(.31+.62*abs(dot(normal,sun))+.21*lace+.86*through);
    c*=.49+.66*sunPatch;
    c+=vec3(.15,.205,.149)*pow(sat(dot(normal,normalize(sun+dir))),26.)*.57;
  }
  vec3 loss=exp(-max(0.,length(cameraPosition-w)-.39)*vec3(.317,.23,.221));
  gl_FragColor=vec4(mix(waterColour(-dir),c*depthLight(w.y)*(.19+.84*daylight),loss),1.);
}`
export function reef(T,scene,shared,compact){
  let seed=31337
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const {sin,cos,PI,exp,abs,hypot,max}=Math
  const sky=new T.Mesh(new T.SphereGeometry(31,32,18),new T.ShaderMaterial({
    vertexShader:oceanVS,fragmentShader:oceanFS,side:T.BackSide,depthWrite:false,uniforms:shared}))
  sky.renderOrder=2
  scene.add(sky)
  const {floor,n,at}=groundField()
  const p=[],nature=[],uv=[],faces=[],blocks=[]
  function grid(material,detail,n,m,sample){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const k=p.length/3,u=i/n,v=j/m,[x,y,z,shade=detail]=sample(u,v)
      p.push(x,y,z);uv.push(u,v);nature.push(material,material===1?v:v*v,shade)
      if(i*j)faces.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  for(let i=0;i<(compact?32:87);i++){
    const theta=i*2.39996,r=4.25+rand()*4.35,x=r*cos(theta),z=r*sin(theta)
    const s=.128+rand()**2*.7
    if(abs(x)<1.7&&z>-3.8)continue
    const anch=floor(x,z),scale=.56+rand()*.94
    blocks.push([x,z,s])
    grid(1,rand(),compact?10:21,compact?7:14,(u,v)=>{
      const a=u*2*PI,b=(v-.5)*PI
      const X=cos(b)*sin(a),Y=sin(b),Z=cos(b)*cos(a)
      const len=s*(.97+.077*cos(5*X+4*Y)+.069*sin(7*Z-3*Y)+.096*cos(11*X+7*Z)+.042*sin(19*X+23*Y+11*Z)+.024*sin(33*X-Z*17+38*Y))
      return [x+len*(X+.28*Y),anch+len*Y*scale*.82,z+len*Z*.83]
    })
  }
  // Rounded shell rubble and low outcrops partly buried in the sand.
  for(let i=0;i<(compact?118:325);i++){
    const t=rand()*PI*2,r=.58+rand()*3.15,x=cos(t)*r,z=sin(t)*r
    const len=.009+rand()**4*.134
    const base=floor(x,z)-.04*len
    if(Math.max(abs(base-floor(x+len,z)),abs(base-floor(x-len,z)),abs(base-floor(x,z+len)),abs(base-floor(x,z-len)))>len*.7)continue
    blocks.push([x,z,len])
    grid(1,rand(),compact?6:8,compact?4:5,(u,v)=>{
      const a=u*PI*2,b=(v-.5)*PI
      const d=len*(.9+.16*cos(3*a+1.4*b)*cos(b))
      return [x+d*cos(a)*cos(b),base+d*.51*sin(b),z+d*.81*sin(a)*cos(b)]
    })
  }
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const [x,y,z]=at(i,j),k=p.length/3
    let a=1
    for(const [cx,cz,r] of blocks){
      if(abs(x-cx)>r*2||abs(z-cz)>r*2)continue
      const d=((x-cx)**2+(z-cz)**2)/(r*r)
      if(d<4)a*=1-.91*exp(-.98*d)
    }
    const bend=(floor(x+.041,z)+floor(x-.041,z)+floor(x,z+.041)+floor(x,z-.041))*.25-y
    const shelter=1.-Math.min(.81,max(0,bend*8.7))
    p.push(x,y,z);uv.push(i/n,j/n)
    nature.push(0,shelter,a)
    if(i*j)faces.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
  }
  for(let i=0;i<(compact?25:62);i++){
    const angle=2.39996*i,r=3.64+rand()*3.6,x=r*sin(angle),z=r*cos(angle)
    if(abs(x)<1.71&&z>-1.71)continue
    const h=.26+rand()**1.55*1.98,y=floor(x,z)-.027
    for(let j=0;j<9;j++){
      const rot=j*2.41+i,dye=rand(),ph=rand()*6.28,width=.042+rand()*.064
      const length=h*(.52+.47*rand()),a=rand()*1.14
      grid(2,dye,compact?2:4,compact?9:14,(u,v)=>{
        const l=u*2-1,s=sin(v*PI)
        const notch=.74+.17*cos(30*v+ph)+.093*sin(67*v+.6*ph)+.054*sin(26*v+7*l)
        const blade=l*width*(.124+1.38*s)*notch
        const curve=v*length*sin(a+.44*v)+.026*l*l*sin(29*v+ph)
        const twist=rot+1.66*sin(v*6+ph)+.28*sin(v*17+ph)
        return [x+curve*cos(rot)+blade*sin(twist)+.044*sin(7*v+ph)*v,
          y+v*length*(cos(a*.68)-.43*v**3*a)+.042*l*l*s*sin(31*v+ph),
          z+curve*sin(rot)-blade*cos(twist)+.058*v*sin(6*v+ph)]
      })
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('nature',new T.Float32BufferAttribute(nature,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(faces);g.computeVertexNormals()
  scene.add(new T.Mesh(g,new T.ShaderMaterial({vertexShader:habitatVS,fragmentShader:habitatFS,uniforms:shared,side:T.DoubleSide})))
  benthos(T,scene,shared,compact,floor)
  const dust=new T.BufferGeometry(),pts=[]
  for(let i=0;i<(compact?1420:3220);i++)pts.push(rand()*9-4.5,rand()*4-1.3,rand()*9-4.5)
  dust.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  scene.add(new T.Points(dust,new T.ShaderMaterial({uniforms:shared,transparent:true,depthWrite:false,vertexShader:`
    varying float alpha;
    uniform float elapsed,current,daylight;
    void main(){
      vec3 p=position;
      p.x=mod(p.x+elapsed*.029*current+4.5,9.)-4.5;
      p.y+=.072*sin(elapsed*.6+p.z*40.);
      float d=length(cameraPosition-p);
      float drift=.5+.5*sin(p.x*2.3+p.y*3.8+1.7*p.z-elapsed*.16);
      alpha=smoothstep(.14,.81,d)*(1.-smoothstep(2.,5.,d))*(.15+.36*drift)*daylight;
      gl_PointSize=clamp(3.9/d,1.2,6.);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,fragmentShader:`
      varying float alpha;
      void main(){gl_FragColor=vec4(.86,.977,1.,alpha*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));}
    ` })))
  return floor
}

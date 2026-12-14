import {waterLight} from './skin.mjs?v=3'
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
 float t=elapsed*.17;
 vec2 samplePoint=d.xz/max(.105,d.y)*1.55+cameraPosition.xz*.57;
 float glass=detail(samplePoint+vec2(t,-t*.56));
 float flecks=noise(samplePoint*21.+glass*3.);
 float fold=detail(samplePoint*4.1+vec2(glass*2.,t));
 float lookup=smoothstep(.27,.86,d.y+.126*glass+.058*fold);
 vec3 canopy=mix(vec3(.043,.238,.234),vec3(.691,.883,.798),smoothstep(.29,.73,fold+.15*flecks));
 c=mix(c,canopy*(.47+.66*glass)*daylight,lookup*.79);
 float sunbeam=pow(sat(dot(sun,d)),24.);
 c+=daylight*vec3(.81,.966,.891)*(1.+glass)*sunbeam*.88;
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
  if(meta.x>.5){
    // Clear a narrow sightline only when the camera passes through kelp.
    vec3 look=sightline-cameraPosition;
    vec3 offset=w-cameraPosition;
    float along=clamp(dot(offset,look)/max(.0001,dot(look,look)),0.,1.);
    if(distance(offset,along*look)<.24+along*.16)discard;
  }
  float lace=ripple(w);
  vec3 local=w+vec3(0.,depthShift,0.);
  vec2 point=local.xz+local.y*vec2(.81,-.98);
  float rust=detail(point*5.4);
  float grain=noise(point*185.);
  float light=sat(dot(normal,sun));
  float sunPatch=windowLight(w);
  vec3 c;
  if(meta.x<.5){
    float dune=sin(w.x*26.3+w.z*13.+3.*detail(point*1.7)+.61*rust);
    vec3 shell=tile(point*2.24+.041*rust,vec2(.5,0.));
    shell=mix(shell,tile(point*1.29+.033*rust,vec2(.5,0.)),.4*rust);
    c=mix(vec3(.74,.731,.66),shell,.71*coated);
    c*=vec3(.81,1.01,.992)*(.74+.13*rust+.09*grain+.049*dune+.54*lace);
    c*=(.14+.86*meta.z)*(.71+.23*light)*(.63+.69*sunPatch);
    c*=1.-fishShadow(shadowA)-fishShadow(shadowB)-fishShadow(shadowC);
  }else if(meta.x<1.5){
    vec3 axis=pow(abs(normal),vec3(4.));
    axis/=max(.001,axis.x+axis.y+axis.z);
    vec3 q=local*1.13+rust*.092;
    vec3 stone=axis.x*tile(q.zy,vec2(0.))+axis.y*tile(q.xz,vec2(.5))+axis.z*tile(q.xy,vec2(0.));
    vec3 mussels=tile(point*1.62,vec2(.5));
    stone=mix(stone,mussels,.52*smoothstep(.39,.74,rust));
    c=mix(vec3(.214,.186,.163),stone,coated);
    c*=vec3(.94,1.11,.979)*(.42+.57*light+.32*grain+.64*lace)*(.64+.67*sunPatch);
    c*=.29+.81*smoothstep(.21,.89,tex.y);
    c+=vec3(.146,.167,.156)*pow(sat(dot(normal,normalize(sun+dir))),12.)*grain;
  }else{
    float edge=2.*abs(tex.x-.5);
    float small=noise(tex*vec2(23.,54.)+meta.z*52.);
    if(edge>.67&&small>.98-.165*edge*edge)discard;
    float vein=.25*exp(-abs(tex.x-.5)*41.)+.32*pow(edge,4.);
    vec3 blade=tile(tex*vec2(.358,1.54)+meta.z*.72,vec2(0.,.5));
    c=mix(vec3(.278,.215,.086),blade,coated);
    c*=mix(vec3(.43,.713,.54),vec3(1.07,1.27,.86),meta.z);
    float through=pow(sat(dot(sun,-dir)),3.);
    c*=(.21+.97*tex.y+.23*grain+vein)*(.31+.62*abs(dot(normal,sun))+.21*lace+.86*through);
    c*=.49+.66*sunPatch;
    c+=vec3(.15,.205,.149)*pow(sat(dot(normal,normalize(sun+dir))),26.)*.57;
  }
  gl_FragColor=vec4(submerged(c,w),1.);
}`
export function reef(T,scene,shared,compact){
  let seed=31337
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const {sin,cos,PI,exp,abs,hypot,max}=Math
  const sky=new T.Mesh(new T.SphereGeometry(31,32,18),new T.ShaderMaterial({
    vertexShader:oceanVS,fragmentShader:oceanFS,side:T.BackSide,depthWrite:false,uniforms:shared}))
  sky.renderOrder=-2
  scene.add(sky)
  const floor=(x,z)=>-1.08+.086*cos(x*2+z)*sin(z*1.3)+.049*sin(4*z-x*1.5)+.036*cos(6*x+z)
  const p=[],nature=[],uv=[],faces=[],blocks=[]
  function grid(material,detail,n,m,sample){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const k=p.length/3,u=i/n,v=j/m,[x,y,z,shade=detail]=sample(u,v)
      p.push(x,y,z);uv.push(u,v);nature.push(material,v*v,shade)
      if(i*j)faces.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  for(let i=0;i<(compact?93:161);i++){
    const theta=i*2.39996,r=2.25+rand()*6.35,x=r*cos(theta),z=r*sin(theta)
    const s=.128+rand()**2*.7
    if(abs(x)<1.7&&z>-3.8)continue
    const anch=floor(x,z),scale=.56+rand()*.94
    blocks.push([x,z,s])
    grid(1,rand(),compact?16:26,compact?11:18,(u,v)=>{
      const a=u*2*PI,b=(v-.5)*PI
      const X=cos(b)*sin(a),Y=sin(b),Z=cos(b)*cos(a)
      const len=s*(.97+.077*cos(5*X+4*Y)+.069*sin(7*Z-3*Y)+.096*cos(11*X+7*Z)+.042*sin(19*X+23*Y+11*Z)+.024*sin(33*X-Z*17+38*Y))
      return [x+len*(X+.28*Y),anch+len*Y*scale*.82,z+len*Z*.83]
    })
  }
  // Rounded shell rubble and low outcrops partly buried in the sand.
  for(let i=0;i<(compact?210:480);i++){
    const t=rand()*PI*2,r=1.34+rand()*3.72,x=cos(t)*r,z=sin(t)*r
    const len=.009+rand()**4*.134
    const base=floor(x,z)-.001
    blocks.push([x,z,len])
    grid(1,rand(),8,5,(u,v)=>{
      const a=u*PI*2,b=v*PI*.67-.45
      const d=len*(.9+.16*cos(3*a+1.4*b))
      return [x+d*cos(a)*cos(b),base+d*.51*sin(b),z+d*.81*sin(a)*cos(b)]
    })
  }
  grid(0,1,109,109,(u,v)=>{
    const x=(u-.5)*20,z=(v-.5)*20
    let a=1
    for(const [cx,cz,r] of blocks){
      const d=((x-cx)**2+(z-cz)**2)/(r*r)
      if(d<4)a*=1-.91*exp(-.98*d)
    }
    return [x,floor(x,z),z,a]
  })
  for(let i=0;i<(compact?81:151);i++){
    const angle=2.39996*i,r=2.45+rand()*4,x=r*sin(angle),z=r*cos(angle)
    if(abs(x)<1.71&&z>-1.71)continue
    const h=.26+rand()**1.55*1.98,y=floor(x,z)-.027
    for(let j=0;j<9;j++){
      const rot=j*2.41+i,dye=rand(),ph=rand()*6.28,width=.042+rand()*.064
      const length=h*(.52+.47*rand()),a=rand()*1.14
      grid(2,dye,compact?4:6,compact?14:23,(u,v)=>{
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
  const dust=new T.BufferGeometry(),pts=[]
  for(let i=0;i<(compact?660:1650);i++)pts.push(rand()*9-4.5,rand()*4-1.3,rand()*9-4.5)
  dust.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  scene.add(new T.Points(dust,new T.ShaderMaterial({uniforms:shared,transparent:true,depthWrite:false,vertexShader:`
    varying float alpha;
    uniform float elapsed,current;
    void main(){
      vec3 p=position;
      p.x=mod(p.x+elapsed*.029*current+4.5,9.)-4.5;
      p.y+=.072*sin(elapsed*.6+p.z*40.);
      float d=length(cameraPosition-p);
      alpha=smoothstep(.19,1.,d)*(1.-smoothstep(2.,5.,d))*.39;
      gl_PointSize=clamp(3.9/d,1.2,6.);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,fragmentShader:`
      varying float alpha;
      void main(){gl_FragColor=vec4(.86,.977,1.,alpha*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));}
    ` })))
}

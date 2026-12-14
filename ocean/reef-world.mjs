import {waterLight} from './skin.mjs?v=1'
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
 vec3 canopy=mix(vec3(.014,.252,.34),vec3(.57,.927,.957),smoothstep(.29,.73,fold+.15*flecks));
 c=mix(c,canopy*(.47+.66*glass)*daylight,lookup*.79);
 float sunbeam=pow(sat(dot(sun,d)),33.);
 c+=daylight*vec3(.81,.966,.891)*(1.+glass)*sunbeam*.64;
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
  vec2 point=w.xz+w.y*vec2(.77,-1.119);
  float rust=detail(point*7.6);
  float grain=noise(point*249.);
  float light=sat(dot(normal,sun));
  vec3 c=vec3(0.);
  if(meta.x<.5){
    float dune=sin(w.x*26.3+w.z*13.+3.*detail(point*1.7)+.61*rust);
    c=vec3(.849,.884,.758)*(.61+.18*rust+.18*grain+.055*dune+.48*lace);
    c*=.34+.66*meta.z;
    c*=.74+.26*light;
    c*=1.-fishShadow(shadowA)-fishShadow(shadowB)-fishShadow(shadowC);
  }else if(meta.x<1.5){
    float barnacle=noise(point*92.);
    c=mix(vec3(.132,.139,.115),vec3(.474,.275,.213),smoothstep(.41,.66,rust+.13*barnacle));
    c*=.28+.58*light+.32*grain+.18*barnacle+.23*lace;
    c*=.47+.53*smoothstep(.15,.71,tex.y);
  }else{
    float vein=.45*exp(-abs(tex.x-.5)*43.)+.47*pow(2.*abs(tex.x-.5),4.);
    float ribs=noise(tex*vec2(65.,8.)+meta.z);
    c=mix(vec3(.104,.174,.073),vec3(.493,.396,.071),meta.z);
    c*=.38+.83*tex.y+.215*grain+.31*ribs+vein;
    c*=.51+.56*abs(dot(normal,sun))+.26*lace;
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
    grid(1,rand(),13,9,(u,v)=>{
      const a=u*2*PI,b=(v-.5)*PI
      const X=cos(b)*sin(a),Y=sin(b),Z=cos(b)*cos(a)
      const len=s*(.97+.077*cos(5*X+4*Y)+.069*sin(7*Z-3*Y)+.046*cos(11*X+7*Z))
      return [x+len*(X+.28*Y),anch+len*Y*scale,z+len*Z*.83]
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
    const h=.38+rand()**1.6*1.72,y=floor(x,z)-.027
    for(let j=0;j<9;j++){
      const rot=j*2.41+i,dye=rand(),ph=rand()*6.28,width=.042+rand()*.064
      const length=h*(.52+.47*rand()),a=rand()*1.14
      grid(2,dye,4,compact?10:16,(u,v)=>{
        const l=u*2-1,s=sin(v*PI)
        const blade=l*width*(.12+.93*s)*(1+.17*sin(39*v+ph))
        const curve=v*length*sin(a+.44*v)+.026*l*l*sin(29*v+ph)
        const twist=rot+sin(v*5+ph)
        return [x+curve*cos(rot)+blade*sin(twist)+.044*sin(7*v+ph)*v,
          y+v*length*(cos(a*.68)-.43*v**3*a)+.039*l*l*s,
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

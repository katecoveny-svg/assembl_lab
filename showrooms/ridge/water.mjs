// The sea in the bay. A light breeze over sheltered water: three sizes of wave from one tile, each with how rough it still is once it is too
// far off to see, so distant water shines the way it does and doesn't flicker. It mirrors the real sky and the real shore.
import {heavensGlsl,SEA,SUNS} from './heavens.mjs?v=bay22'
const STEEP=1.1
// One tile of waves, as slopes: x, z, and their square. Every wave fits a whole number of times, so the tile repeats without a seam.
export function waves({T,n=256}){
 let seed=90210;const R=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296,sx=new Float32Array(n*n),sz=new Float32Array(n*n),t=2*Math.PI/n
 for(let w=0;w<96;w++){
  const k=2+30*R()**1.7,a=.5+(R()+R()+R()-1.5)*1.25,kx=Math.round(k*Math.cos(a)),kz=Math.round(k*Math.sin(a));if(!kx&&!kz)continue
  const h=1/Math.pow(Math.hypot(kx,kz),1.35),p=R()*6.28,A=new Float32Array(n),B=new Float32Array(n),C=new Float32Array(n),D=new Float32Array(n)
  for(let i=0;i<n;i++){A[i]=Math.cos(kx*i*t+p);B[i]=Math.sin(kx*i*t+p);C[i]=Math.cos(kz*i*t);D[i]=Math.sin(kz*i*t)}
  for(let y=0,q=0;y<n;y++)for(let x=0;x<n;x++,q++){const s=(A[x]*C[y]-B[x]*D[y])*h;sx[q]+=s*kx;sz[q]+=s*kz}
 }
 let m=0;for(let i=0;i<n*n;i++)m+=sx[i]*sx[i]+sz[i]*sz[i];m=1/Math.sqrt(m/(n*n))*.31   // the whole tile has a mean square slope of .096, scaled for each size of wave below
 const o=new Uint8Array(n*n*4),c=v=>Math.max(0,Math.min(255,Math.round(v*255)))
 for(let i=0;i<n*n;i++){const a=sx[i]*m,b=sz[i]*m;o[4*i]=c(.5+a/2/STEEP);o[4*i+1]=c(.5+b/2/STEEP);o[4*i+2]=c(Math.sqrt((a*a+b*b)/(2*STEEP*STEEP)));o[4*i+3]=255}
 // the third number is averaged as a square, not as a square root: put it back for the smaller copies by keeping it linear
 for(let i=0;i<n*n;i++){const a=sx[i]*m,b=sz[i]*m;o[4*i+2]=c((a*a+b*b)/(1.1*STEEP*STEEP)*1.6)}
 const x=new T.DataTexture(o,n,n);x.wrapS=x.wrapT=T.RepeatWrapping;x.magFilter=T.LinearFilter;x.minFilter=T.LinearMipmapLinearFilter;x.generateMipmaps=x.needsUpdate=true;x.anisotropy=8;return x
}
export const seaGlsl=`
  uniform sampler2D waveTile; uniform float elapsed; uniform vec3 sunWay,sunPower;
  // slope x, slope z, and how much slope is left that is too small to see
  vec3 waveAt(vec2 p,float size,float much){vec3 t=texture2D(waveTile,p/size).rgb;vec2 s=(t.xy-.5)*${(2*STEEP).toFixed(3)};float all=t.z*${(1.1*STEEP*STEEP/1.6).toFixed(4)};return vec3(s*much,max(0.,all-dot(s,s))*much*much);}
  // The boats at their moorings, as the water sends them back: where each is, which way it lies, how big, and its hull.
  uniform vec4 moored[3]; uniform vec3 hulls[3];
  vec4 boatsIn(vec3 p,vec3 r,float sv){
   vec4 o=vec4(0.);
   for(int i=0;i<3;i++){
    vec4 m=moored[i];vec2 q=p.xz-m.xy;if(dot(q,q)>400.)continue;
    float c=cos(m.z),s=sin(m.z);vec3 P=vec3((q.x*c+q.y*s)/(5.*m.w),-.80,(q.y*c-q.x*s)/(1.5*m.w)),D=vec3((r.x*c+r.z*s)/5.,r.y/.95,(r.z*c-r.x*s)/1.5);
    float a=1.-smoothstep(.72,1.02+sv*2.6,length(P+D*max(0.,-dot(P,D)/dot(D,D))));o=vec4(mix(o.rgb,hulls[i],a),max(o.a,a));
   }
   return o;
  }
  vec3 seaIn(vec3 c,vec3 d){
   float t=(${SEA.toFixed(1)}-c.y)/min(d.y,-1e-4);vec3 p=c+d*t;float s=length(p.xz-c.xz);
   vec2 q=mat2(.87,.49,-.49,.87)*p.xz;
   // Cat's paws: patches where the breeze touches, and slicks where it doesn't.
   float paw=texture2D(waveTile,q*vec2(.0021,.0047)+elapsed*vec2(.00021,.00010)).r*.55+texture2D(waveTile,q.yx*vec2(.0061,.0113)-elapsed*.0004).g*.45;
   float gust=mix(.30,1.45,smoothstep(.40,.60,paw));
   // Five sizes of wave, no two of them in step, so that no row of them ever lines up with the next.
   q+=1.7*vec2(sin(q.y*.031+paw*3.),sin(q.x*.027));
   vec3 a=waveAt(q+elapsed*vec2(1.15,.42),57.,.125*gust+.03),b=waveAt(q.yx*vec2(1.,-1.)+elapsed*vec2(-.31,.72),23.7,.125*gust),b2=waveAt(mat2(.94,.34,-.34,.94)*q+elapsed*vec2(.52,.18),11.3,.130*gust),
    e=waveAt(mat2(.6,.8,-.8,.6)*q+elapsed*vec2(.36,-.21),6.1,.135*gust),e2=waveAt(mat2(.80,-.60,.60,.80)*q+elapsed*vec2(.27,.16),3.3,.130*gust);
   vec2 n=a.xy+vec2(-b.y,b.x)+mat2(.94,-.34,.34,.94)*b2.xy+mat2(.6,-.8,.8,.6)*e.xy+mat2(.80,.60,-.60,.80)*e2.xy;float rough=a.z+b.z+b2.z+e.z+e2.z+.0032+.0040*gust;
   n=mat2(.87,-.49,.49,.87)*n;
   vec3 N=normalize(vec3(-n.x,1.,-n.y));float look=clamp(dot(N,-d),.012,1.),sv=sqrt(rough);
   // Fresnel over all the little faces that can be seen, not over a flat sea (Bruneton, 2010).
   float F=.02+.98*pow(1.-look,5.*exp(-2.69*sv))/(1.+22.7*pow(sv,1.5));
   vec3 r=reflect(d,N);r.y=abs(r.y)+sv*.62;r=normalize(r);
   vec3 up=skyIn(r,.55);
   // The hills in it, spread as wide as the water is rough.
   float f1,f2;vec3 r1=normalize(vec3(r.x,max(.002,r.y-sv*.75),r.z)),r2=normalize(vec3(r.x,max(.002,r.y-sv*.10),r.z));float lod=clamp(log2(sv*420.),2.,5.);
   vec4 l1=landIn(vec3(p.x,${(SEA+.4).toFixed(1)},p.z),r1,lod,f1),l2=landIn(vec3(p.x,${(SEA+.4).toFixed(1)},p.z),r2,lod,f2);
   up=mix(up,l1.rgb*.5+l2.rgb*.5,min(1.,.5*(l1.a+l2.a)));
   // What the water itself sends back: the green of the gulf, paler over sand close in.
   vec3 falls=sunPower*.3183*sunWay.y+skyIn(vec3(0.,1.,0.),0.)*.95;
   vec4 boat=t<420.?boatsIn(p,r,sv):vec4(0.);up=mix(up,boat.rgb*falls*.42,boat.a);
   float shoal=exp(-max(0.,length(p.xz)-34.)*.045);
   vec3 body=mix(vec3(.0085,.050,.047)*(.8+.5*paw),vec3(.050,.115,.090),shoal*.75)*falls;
   vec3 col=mix(body,up,F);
   // The sun on it.
   vec3 h=normalize(sunWay-d);vec2 z=-h.xz/h.y-n;float v=rough+.0009,much=exp(-dot(z,z)/(2.*v))/(6.2832*v)*(.02+.98*pow(1.-max(0.,dot(h,sunWay)),5.))/(4.*h.y*h.y*h.y*h.y*max(.045,-d.y));
   col+=sunPower*(1.-exp(-min(much,14.)*.55))*mix(1.05,.62,twilight);
   vec3 mist=skyIn(normalize(vec3(d.x,length(d.xz)*.035,d.z)),0.);
   col=mix(mist,col,exp(-s/mix(24000.,19000.,twilight)));
   float far;vec4 land=landIn(c,d,0.,far);
   return mix(col,land.rgb,land.a);
  }
`
export function seaUniforms({T,heaven,elapsed,boats}){return {...heaven.u,elapsed,moored:{value:boats.map(([x,z,way,size])=>new T.Vector4(x,z,way,size))},hulls:{value:boats.map(b=>new T.Color(b[4]))},waveTile:{value:waves({T})},sunWay:{value:new T.Vector3(...SUNS.day.at).normalize()},sunPower:{value:new T.Color(1,1,1)}}}
export function water({T,uniforms}){
 const m=new T.Mesh(new T.PlaneGeometry(2000,2000).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms,
  vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader:'varying vec3 w;'+heavensGlsl+seaGlsl+`void main(){gl_FragColor=vec4(seaIn(cameraPosition,normalize(w-cameraPosition)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}))
 m.name='Sheltered gulf';return m
}

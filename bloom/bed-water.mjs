// Garden Bloom · metres relative to the surface at y=0, orthographic Paint camera.
// Opaque bed receives the refracted light. One transparent layer adds the sky,
// ripple glints and grazing reflections. No depth copy or extra render target.
import {causticGLSL} from '../shared/rendering/focus.mjs'

// The longer wave trains follow the same phases as the shared caustics.
// Cross-wind perturbation and its derivative are shared by both paths.
function surfaceGradients(mobile){
 const terms=[
  [1.89,.0042,.45,.3],[1.28,.0034,1.78,2.63],[.93,.0031,3.34,5.71],
  [.63,.0028,-.65,1.2],[.48,.0021,1.31,3.76],[.37,.0019,2.67,.97],
  [.29,.0017,.35,5.1],[.227,.00112,-1.72,4.23],[.193,.00078,2.12,3.6],
  [.14,.00049,.86,5.89],[.088,.00027,1.62,2.41],[.062,.00017,-.4,.93]
 ]
 const f=x=>x.toFixed(7)
 return terms.slice(0,mobile?8:12).map(([l,a,theta,phase])=>{
   const k=2*Math.PI/l,w=Math.sqrt(9.81*k*Math.tanh(.34*k)),bend=Math.min(2.2,.83/l)
   return `{
     vec2 k=vec2(${f(k*Math.cos(theta))},${f(k*Math.sin(theta))});
     vec2 q=vec2(-k.y,k.x)*${f(.165+.031*Math.sin(phase))};
     float b=dot(q,p)+${f(2.6*phase)}-${f(.141*w)}*t;
     float phase=dot(k,p)+${f(phase)}+${f(bend)}*sin(b)-${f(w)}*t;
     slope+=${f(a*1.24)}*(1.-smoothstep(1.05,3.05,${f(k)}*pixel))*cos(phase)*(k+q*(${f(bend)}*cos(b)));
   }`
 }).join('\n')
}
export function pondFloor(mobile){
 return causticGLSL({quality:mobile?'mobile':'high',waterDepth:.34})+`
   // Flat pebbles at the lip of the pond, with differently sized, rounded,
   // overlapping stones. Filtering keeps fine aggregate quiet at wide angles.
   vec3 gravelHash(vec2 cell){
     vec3 q=fract(cell.xyx*vec3(.1031,.11369,.13787));
     q+=dot(q,q.yzx+19.19);
     return fract((q.xxy+q.yzz)*q.zyx);
   }
   vec3 pondFloorColour(vec3 soil, vec3 pos, sampler2D grit, vec3 sun, float seconds, float beam){
     vec2 dx=dFdx(pos.xz),dy=dFdy(pos.xz);
     float pixel=length(abs(dx)+abs(dy));
     float depth=-pos.y;
     if(depth<-.065)return soil;
     float t=seconds*.53;
     vec2 p=pos.xz;
     float grain=textureGrad(grit,p*1.34,dx*1.34,dy*1.34).g;
     float wash=textureGrad(grit,p*.43,dx*.43,dy*.43).r;
     vec2 flow=p+max(depth,0.)*.028*vec2(
       sin(dot(p,vec2(19.,-7.))+t*6.+sin(16.*p.y)),
       cos(dot(p,vec2(7.,22.))-t*4.+sin(p.x*11.+t)));
     vec2 tile=flow*vec2(16.,19.);
     float rock=0.,hue=0.,highlight=0.;
     for(int i=0;i<2;i++)for(int j=0;j<2;j++){
       vec2 cell=floor(tile-.5)+vec2(float(i),float(j));
       vec3 rnd=gravelHash(cell);
       vec2 delta=tile-cell-.5-(rnd.xy-.5)*.49;
       vec2 v=vec2(delta.x+delta.y*(rnd.x-.45),delta.y*(.81+.56*rnd.y));
       float r=dot(v,v)/(.044+.199*rnd.z);
       float fill=1.-smoothstep(.58,1.03,r);
       if(fill>rock){
         hue=fract(rnd.x*5.+rnd.y*2.);
         highlight=dot(-v, sun.xz/max(.01,length(sun.xz)))*.65-.19*r;
         rock=fill;
       }
     }
     vec3 sand=vec3(.152,.129,.084)*(.71+grain*1.7+wash*.87);
     vec3 stone=mix(vec3(.073,.083,.075),vec3(.32,.254,.166),hue);
     stone*=.82+highlight+grain*1.6;
     vec3 base=mix(sand,stone,rock*(1.-smoothstep(.017,.044,pixel)));
     float shore=depth+(grain-.15)*.018+(wash-.08)*.026;
     vec3 bank=mix(soil,base*(.76+.85*grain),smoothstep(-.064,-.008,shore));
     if(depth<=0.)return bank;
     float focus=awFocus(pos,pixel,sun,t,1.24);
     // Attenuate warm wavelengths first. Keep the focus pattern under the
     // waterline and let the existing Lambert material apply plant shadows.
     vec3 transmission=exp(-depth*vec3(9.1,4.71,3.87));
     vec3 water=base*transmission+vec3(.014,.092,.074)*(1.-transmission);
     water*=.9+wash*.65;
     water*=1.+(focus-1.)*beam*1.19;
     return mix(bank,water,smoothstep(.0,.021,depth));
   }
 `
}
export function pondSheet(T,clock,sun,strength,mobile){
 const material=new T.ShaderMaterial({
  name:'Bloom · ripples',transparent:true,depthWrite:false,
  uniforms:{clock,bedSun:sun,bedBeam:strength},
  vertexShader:`varying vec3 pWorld;
   void main(){
    pWorld=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 pWorld;
   uniform vec3 bedSun;
   uniform float bedBeam,clock;
   void main(){
    // Orthographic sight lines remain parallel across the bed.
    vec3 eye=normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
    float t=clock*.53;
    vec2 p=pWorld.xz;
    float pixel=length(fwidth(p));
    vec2 slope=vec2(0.);
    ${surfaceGradients(mobile)}
    vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 R=reflect(-eye,n);
    float grazing=pow(1.-clamp(dot(n,eye),0.,1.),5.);
    float sunset=1.-smoothstep(.45,.7,bedSun.y);
    vec3 zenith=mix(vec3(.205,.432,.62),vec3(.42,.3,.25),sunset);
    vec3 cloud=mix(vec3(.84,.92,.96),vec3(1.,.62,.32),sunset);
    vec2 skyDir=R.xz/max(.24,.34+R.y)+p*.096;
    float haze=sin(skyDir.x*7.+skyDir.y*6.+.6*sin(skyDir.y*15.));
    haze+=.6*cos(dot(skyDir,vec2(5.,-13.)))+.29*sin(dot(skyDir,vec2(-13.,26.)));
    float veil=smoothstep(.44,1.71,haze);
    vec3 sky=mix(zenith,cloud,veil*.72+.2*(1.-max(0.,R.y)));
    float align=clamp(dot(R,bedSun),0.,1.);
    float glow=pow(align,15.);
    float glitter=pow(align,790.);
    vec3 beam=mix(vec3(1.,.918,.767),vec3(1.,.523,.167),sunset);
    vec3 refl=mix(vec3(.072,.154,.26),sky,bedBeam)+beam*bedBeam*(.29*glow+2.4*glitter);
    float alpha=.094+.52*grazing+.103*veil+bedBeam*(.045*glow+.46*glitter);
    gl_FragColor=vec4(refl,min(.83,alpha));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const sheet=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material)
 sheet.renderOrder=3
 return sheet
}

// World units are metres, x east, z south. Custom colours below are in display space.
export const common = `
uniform vec3 sun;
uniform sampler2D shade;
uniform mat4 sunMatrix;
uniform float scan;
float hash(vec2 v) {
  vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float shadow(vec3 w){
  vec3 p=(sunMatrix*vec4(w,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(p.xy-.5),vec2(.499))))return 1.;
  float v=0.;
  for(int i=0;i<4;i++) {
    vec2 d=vec2(float(i%2)-.5,float(i/2)-.5);
    v+=step(p.z-.00052,texture2D(shade,p.xy+d/2048.).r);
  }
  return .25*v;
}
vec3 horizon(vec3 d){
  float facing=pow(max(0.,dot(sun,d)),2.);
  return mix(vec3(.66,.745,.812),vec3(1.,.715,.494),facing);
}
vec3 skyColour(vec3 d){
  float s=clamp(dot(d,sun),0.,1.);
  float h=max(d.y,0.);
  vec3 col=mix(horizon(d),vec3(.19,.366,.592),1.-exp(-h*5.6));
  vec2 q=d.xz/(h+.075)*vec2(.94,2.5);
  float m=noise(q)*.54+noise(q*2.3+.6)*.26+noise(q*4.7)*.14+noise(q*11.)*.06;
  col=mix(col,vec3(1.,.942,.857),smoothstep(.46,.76,m)*.66*smoothstep(.01,.17,h));
  return col+vec3(.32,.215,.13)*pow(s,15.)+vec3(.7,.52,.38)*pow(s,350.)+vec3(1.)*smoothstep(.99984,.99996,s);
}
vec3 air(vec3 c,vec3 w){
  vec3 ray=w-cameraPosition;float dist=length(ray);
  float mist=1.-exp(-.000148*dist*max(.36,dist/1900.));
  float rim=smoothstep(1400.,1700.,max(abs(w.x),abs(w.z)))*.54;
  vec3 col=mix(c,horizon(normalize(ray)),max(rim,mist));
  col=col*(.98+.035*col);
  col+=vec3(.12,.063,.032)*pow(max(dot(sun,normalize(ray)),0.),7.);
  float level=smoothstep(0.,230.,w.y);
  vec3 falseColour=mix(vec3(.20,.353,.447),vec3(.965,.663,.45),level);
  float iso=1.-smoothstep(.02,.08+fwidth(w.y)*.08,abs(fract(w.y*.1+.5)-.5));
  return mix(col,falseColour*(.62+.73*dot(col,vec3(.33)))+vec3(.43,.79,.79)*iso*.44,scan);
}
`;

export const vertex=`
varying vec3 w,n; varying vec4 facade;
attribute vec4 panel;
void main(){w=position;n=normal;facade=panel;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}
`;
export const sky=common+`
varying vec3 w;
void main(){gl_FragColor=vec4(skyColour(normalize(w-cameraPosition)),1.);}
`;

export const backgroundShader=common+`
uniform sampler2D contextMap;
varying vec3 w,n;
void main(){
 vec3 d=normalize(w-cameraPosition);
 float gate=max(abs(w.x),abs(w.z));
 vec4 context=texture2D(contextMap,(w.xz+vec2(9456.,10140.))/vec2(21504.,19072.));
 if(context.a<.5)discard;
 if(gate<1660.)discard;
 float m=mix(.44,.97,smoothstep(2100.,7100.,distance(w,cameraPosition)));
 vec3 hills=mix(vec3(.12,.20,.225),vec3(.36,.38,.33),max(0.,dot(n,sun)));
 gl_FragColor=vec4(mix(mix(hills,context.rgb,.59),skyColour(d),m),1.);
}
`;
const aerial=`
uniform sampler2D ov,ct,dt,tr,waterfront;
vec3 surface(vec2 p){
  vec3 c=texture2D(ov,(p+1700.)/3400.).rgb;
  vec2 u=(p+vec2(1500.,1050.))/1250.;
  vec2 v=(p-vec2(0.,50.))/1300.;
  vec2 t=(p-vec2(286.,964.))/240.;
  if(max(abs(u.x-.5),abs(u.y-.5))<.499)c=texture2D(ct,u).rgb;
  if(max(abs(v.x-.5),abs(v.y-.5))<.499)c=texture2D(dt,v).rgb;
  if(max(abs(t.x-.5),abs(t.y-.5))<.499)c=texture2D(tr,t).rgb;
  vec2 port=(p+vec2(1040.,1420.))/1440.;
  if(max(abs(port.x-.5),abs(port.y-.5))<.499)c=mix(c,texture2D(waterfront,port).rgb,1.-smoothstep(.44,.499,max(abs(port.x-.5),abs(port.y-.5))));
  return c;
}
`;

export const ground=common+aerial+`
varying vec3 w,n;
void main(){
 vec3 c=surface(w.xz);
 float lit=shadow(w)*max(0.,dot(normalize(n),sun));
 c=(c-.28)*1.15+.28;
 vec3 base=c*(vec3(.58,.71,.83)+vec3(.94,.7,.4)*lit);
 if (w.z< -800. && w.y<2.2)base=mix(vec3(.15,.165,.17),base,smoothstep(1.25,2.2,w.y));
 gl_FragColor=vec4(air(base,w),1.);
}
`;

export const city=common+aerial+`
varying vec3 w,n; varying vec4 facade;
void main(){
 vec3 N=normalize(n);
 vec3 d=normalize(w-cameraPosition),ref=reflect(d,N);
 float lit=shadow(w+N*1.3);
 float light=max(0.,dot(N,sun))*lit;
 float seed=facade.z;
 vec3 c;
 if(N.y>.6){
   c=surface(w.xz)*(.54+.32*lit)*vec3(1.07,.96,.89);
 }else{
   vec2 uv=facade.xy;
   float height=facade.w;
   float high=smoothstep(12.,60.,height);
   float glass=smoothstep(.33,.62,seed)*high;
   vec2 unit=vec2(mix(2.4,1.68,high),mix(3.2,3.85,seed));
   vec2 cell=uv/unit;
   vec2 f=abs(fract(cell)-.5),aa=min(vec2(.45),fwidth(cell)*.48);
   vec2 edge=mix(vec2(.29,.31),vec2(.464,.41),glass);
   vec2 pane=1.-smoothstep(edge-aa-.015,edge+aa+.015,f);
   float windows=pane.x*pane.y*smoothstep(0.,1.5,height-uv.y);
   float blinds=hash(floor(cell)+seed*61.);
   vec3 cladding=mix(vec3(.69,.585,.48),vec3(.875,.87,.82),fract(seed*6.3));
   cladding=mix(cladding,vec3(.16,.245,.294),glass);
   vec3 bounce=vec3(.38,.45,.52)+vec3(.18,.15,.11)*lit;
   vec3 sunLight=vec3(1.04,.735,.45)*light;
   c=cladding*(bounce+sunLight);
   float reflectivity=smoothstep(-.14,.32,ref.y+.16*(noise(ref.xz*9.+seed)-.5));
   vec3 reflection=mix(vec3(.207,.272,.344),horizon(ref)*.91,reflectivity);
   reflection+=.19*vec3(.87,.68,.56)*noise(vec2(floor(cell.x)*.64+seed,uv.y*.04)); reflection*=mix(.70,1.12,blinds)*(.64+.36*lit);
   reflection+=pow(max(dot(ref,sun),0.),50.)*vec3(1.,.765,.45)*lit;
   c=mix(c,reflection,windows);
   float stripe=step(.8,fract((floor(cell.x)+seed*17.)*.19));
   c+=stripe*vec3(.064,.054,.05)*high;
   c+=vec3(.23,.191,.125)*step(.985,blinds)*windows;
   c*=.65+.35*smoothstep(-3.,22.,uv.y);
   c+=vec3(.22,.175,.10)*(1.-smoothstep(.0,.7,height-uv.y))*lit;
 }
 gl_FragColor=vec4(air(c,w),1.);
}
`;

export const sea=common+`
uniform sampler2D reflected;
uniform mat4 mirrorMatrix;
uniform float clock;
uniform vec2 ferryPos;
varying vec3 w;
float waves(vec2 p){
 vec2 t=vec2(clock*.48,clock*.12);
 return noise(p*.56+t)*.55+noise(p*1.27-t)*.28+noise(p*3.5+t.yx)*.17;
}
void main(){
 vec3 view=normalize(cameraPosition-w);
 vec2 p=w.xz*vec2(.104,.39);
 float r=waves(p);
 vec3 N=normalize(vec3((r-waves(p+vec2(.41,0.)))*.23,1.,(r-waves(p+vec2(0.,.43)))*.46));
 vec3 ray=reflect(-view,N);
 vec4 q=mirrorMatrix*vec4(w,1.);
 vec2 uv=q.xy/q.w*.5+.5;
 uv+=N.xz*vec2(.074,.21);
 vec3 refl=texture2D(reflected,clamp(uv,.002,.998)).rgb;
 vec3 deep=mix(vec3(.025,.20,.236),vec3(.085,.356,.37),noise(p*.008));
 float fresnel=.14+.79*pow(1.-max(0.,dot(view,N)),3.);
 vec3 col=mix(deep,mix(refl,skyColour(ray),.17),fresnel);
 col+=vec3(.12,.073,.04)*pow(max(0.,dot(ray,sun)),6.);
 float spec=pow(max(dot(sun,ray),0.),170.);
 col+=vec3(1.,.77,.46)*spec*1.9;
 col+=vec3(.05,.07,.076)*(r-.5);
 col=mix(col,skyColour(-view),smoothstep(3000.,5500.,length(cameraPosition-w)));
 vec2 wake=w.xz-ferryPos;
 float side=abs(wake.y),aft=wake.x+15.;
 if(aft>0.&&aft<210.&&side<60.){
   float wakeLine=abs(side-3.7-aft*.238);
   float edge=1.-smoothstep(.45,1.75+aft*.025,wakeLine);
   float trail=(1.-smoothstep(3.,9.+aft*.08,side))*smoothstep(22.,33.,aft);
   float churn=.35+.65*noise(w.xz*1.22+clock);
   float foam=(edge*.76+trail*.82)*churn*(1.-smoothstep(25.,210.,aft));
   col=mix(col,vec3(.89,.94,.91),foam);
 }
 gl_FragColor=vec4(mix(col,vec3(.034,.095,.14),scan),1.);
}
`;

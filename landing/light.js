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
    v+=step(p.z-.00052,texture2D(shade,p.xy+d/vec2(textureSize(shade,0))).r);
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
  vec3 col=mix(horizon(d),vec3(.213,.368,.543),1.-exp(-h*5.6));
  vec2 q=d.xz/(h+.075)*vec2(.94,2.5);
  float m=noise(q)*.54+noise(q*2.3+.6)*.26+noise(q*4.7)*.14+noise(q*11.)*.06;
  // Warm cloud rims, cooler bases, with the contrast fading into sea haze.
  float density=smoothstep(.42,.81,m);
  vec3 vapour=mix(vec3(.98,.90,.79),vec3(.62,.675,.735),density*density);
  vapour+=vec3(.17,.12,.074)*pow(s,7.);
  col=mix(col,vapour,density*.77*smoothstep(.01,.17,h));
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
uniform sampler2D treeLight;
varying vec3 w,n;
void main(){
 vec3 c=surface(w.xz);
 float lit=shadow(w)*max(0.,dot(normalize(n),sun));
 c=(c-.28)*1.15+.28;
 vec3 base=c*(vec3(.58,.71,.83)+vec3(.94,.7,.4)*lit);
 vec2 plot=(w.xz-vec2(286.,964.))/240.;
 vec2 edge=min(plot,1.-plot);
 float inside=smoothstep(0.,.084,min(edge.x,edge.y));
 if(inside>0. && scan<.5){
   vec2 shadeAt=texture2D(treeLight,plot).rg;
   // Retain the actual photographed colour and avoid double-darkening
   // existing dark patches of lawn in the source aerial.
   float lawn=smoothstep(.08,.34,dot(c,vec3(.26,.59,.15)));
   float fade=inside*lawn;
   float dapple=.75+.25*noise(w.xz*1.72);
   base*=1.-fade*shadeAt.x*.26;
   base*=1.-fade*shadeAt.y*dapple*vec3(.34,.27,.16);
 }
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
   // Match the projected size of each bay. Once the sill falls below
   // a pixel, converge on the average glass coverage to avoid flicker.
   vec2 span=fwidth(cell);
   float resolved=1.-smoothstep(.14,.72,max(span.x,span.y));
   if(scan<.5){
     windows=mix(4.*edge.x*edge.y*smoothstep(0.,1.5,height-uv.y),windows,resolved);
     // Per-bay reflection of the horizon; a taller silhouette to either
     // side of a glazed wall breaks the continuous bright sky stripe.
     vec3 axis=vec3(-N.z,0.,N.x);
     float slope=dot(ref,axis);
     float block=hash(vec2(floor(slope*7.+seed*4.),seed));
     float skyline=1.-smoothstep(.04*block-.09,.21*block+.035,ref.y);
     reflection*=1.-vec3(.24,.19,.13)*skyline*resolved;
     c*=.935+.083*noise(vec2(uv.x*.33,uv.y*.055)+seed*38.);
     if(resolved>.01){
       vec2 inner=fract(cell)-.5;
       // Self-shading reveals, a slim top rail and a recessed interior.
       vec2 offset=vec2(dot(d,axis),d.y)*.18/max(.35,abs(dot(d,N)));
       vec2 back=inner+offset;
       float inset=(1.-smoothstep(.12,.22,length(back/edge)*.17));
       float blind=step(.72,blinds)*smoothstep(.55-blinds,.63-blinds,inner.y);
       float reveal=1.-smoothstep(.0,.10,min(edge.x-f.x,edge.y-f.y));
       vec3 lining=mix(vec3(.11,.134,.14),vec3(.31,.275,.215),blind)*(.68+.32*inset);
       float graz=pow(1.-clamp(abs(dot(d,N)),0.,1.),3.);
       reflection=mix(reflection,lining,resolved*(.3-.22*graz));
       reflection*=1.-.41*resolved*reveal;
       float lip=1.-smoothstep(.016,.035+span.y,abs(inner.y-edge.y));
       c+=vec3(.19,.14,.085)*lip*light*resolved;
     }
   }
   c=mix(c,reflection,windows);
   float stripe=step(.8,fract((floor(cell.x)+seed*17.)*.19));
   c+=stripe*vec3(.064,.054,.05)*high*mix(resolved,1.,scan);
   c+=vec3(.23,.191,.125)*step(.985,blinds)*windows*mix(resolved,1.,scan);
   c*=.65+.35*smoothstep(-3.,22.,uv.y);
   c+=vec3(.22,.175,.10)*(1.-smoothstep(.0,.7,height-uv.y))*lit;
 }
 gl_FragColor=vec4(air(c,w),1.);
}
`;

export const sea=common+`
uniform sampler2D reflected;
uniform float harbourMix;
uniform mat4 mirrorMatrix;
uniform float clock;
uniform vec2 ferryPos;
varying vec3 w;
// Wave slopes in metres. Cull wavelengths smaller than the water
// footprint of a pixel to preserve the distant skyline reflection.
vec2 ripple(vec2 p,vec2 heading,float k,float amp,float footprint){
 float fade=1.-smoothstep(1.4,3.6,footprint*k);
 return heading*(amp*fade*cos(dot(p,heading)*k-clock*sqrt(9.81*k)));
}
void main(){
 if(scan>.5){gl_FragColor=vec4(.034,.095,.14,1.);return;}
 vec3 view=normalize(cameraPosition-w);
 vec2 p=w.xz;
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 float nearWater=1.-smoothstep(2.,13.,footprint);
 vec2 slope=ripple(p,vec2(.865,.502),.38,.024,footprint)
           +ripple(p,vec2(-.38,.925),.69,.026,footprint)
           +ripple(p,vec2(.62,.785),1.61,.019,footprint)
           +ripple(p,vec2(-.91,.414),2.75,.018,footprint);
 vec2 drift=vec2(clock*.21,-clock*.31);
 vec2 chop=vec2(noise(p*vec2(.25,.59)-drift),noise(p*.92+drift))-.5;
 slope+=chop*vec2(.071,.116)*nearWater;
 // The illustrative ferry faces -X. Two narrow propeller washes begin at
 // the transoms. A wider pair of bow waves also bends the mirror image.
 vec2 wake=p-ferryPos;
 float side=abs(wake.y),aft=wake.x+15.;
 float foam=0.;
 if(aft>0.&&aft<210.&&side<80.){
   float envelope=smoothstep(0.,8.,aft)*(1.-smoothstep(52.,210.,aft));
   float churn=noise(vec2(aft*.3-clock*1.83,wake.y*.69));
   float line=side-(3.45+aft*.317)+churn-.5;
   float wing=exp(-abs(line)*.24)*smoothstep(-15.,-2.,line);
   float wash=smoothstep(29.,34.,aft)*exp(-abs(side-3.38)/max(1.,(aft-22.)*.056));
   float phase=line*1.77-clock*.93;
   float surf=wing*(.5+.5*cos(phase));
   slope+=vec2(-.317,sign(wake.y))*.13*sin(phase)*wing*envelope;
   slope+=chop*.46*wash*envelope;
   foam=envelope*(surf*.64+wash*.94)*smoothstep(.08,1.27,churn+chop.x+.5);
 }
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 ray=reflect(-view,N);
 vec4 q=mirrorMatrix*vec4(w,1.);
 vec2 uv=q.xy/max(.001,q.w)*.5+.5;
 uv+=N.xz*vec2(.094,.29);
 vec2 limit=min(uv,1.-uv);
 float valid=harbourMix*smoothstep(0.,.055,min(limit.x,limit.y));
 vec3 reflectedColour=texture2D(reflected,clamp(uv,.002,.998)).rgb;
 vec3 sky=skyColour(ray);
 vec3 deep=mix(vec3(.045,.182,.204),vec3(.125,.314,.324),noise(p*.006));
 float fresnel=.087+.862*pow(1.-clamp(dot(view,N),0.,1.),4.);
 vec3 col=mix(deep,mix(sky,reflectedColour,.9*valid),fresnel);
 float sheen=clamp(dot(sun,ray),0.,1.);
 col+=vec3(.115,.072,.042)*pow(sheen,6.);
 // Sea glitter broadens with the pixel footprint. Preserve warm
 // shoulders where the reflection breaks up on the ferry wash.
 float sharp=mix(295.,1075.,nearWater);
 col+=vec3(1.,.79,.52)*(pow(sheen,112.)*.26+pow(sheen,sharp)*(.00194*sharp));
 vec3 spindrift=mix(vec3(.625,.745,.76),vec3(.938,.886,.72),max(0.,dot(N,sun)));
 col=mix(col,spindrift,clamp(foam,0.,.86));
 float distanceToWater=length(cameraPosition-w);
 if(distanceToWater>3000.)col=mix(col,skyColour(-view),smoothstep(3000.,5500.,distanceToWater));
 gl_FragColor=vec4(col,1.);
}
`;

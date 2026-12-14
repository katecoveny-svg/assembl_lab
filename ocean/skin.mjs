// Shared water column. Light and sand use world coordinates so refracted
// bands keep moving across the animal as it changes heading.
export const waterLight=`
uniform float elapsed, daylight, depthShift;
uniform vec3 sun;
float sat(float x){return clamp(x,0.,1.);}
float rnd(vec2 x){vec3 p=fract(x.xyx*vec3(.1137,.1031,.0973));p+=dot(p,p.yzx+31.71);return fract((p.x+p.y)*p.z);}
float noise(vec2 p){
 vec2 f=fract(p),q=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(rnd(q),rnd(q+vec2(1,0)),f.x),mix(rnd(q+vec2(0,1)),rnd(q+1.),f.x),f.y);
}
float detail(vec2 p){return noise(p)*.55+.27*noise(p*2.13)+.12*noise(p*4.7)+.06*noise(p*9.13);}
float ripple(vec3 p){
 vec2 q=(p.xz-sun.xz*p.y)*4.2;
 float a=elapsed*.79;
 q+=.5*sin(q.yx*1.9+vec2(a,-a*1.2))+.33*cos(2.55*q+vec2(a));
 float v=abs(sin(q.x+a)+cos(q.y-a*.87)+.44*sin(q.x+q.y*1.37+a*.51));
 float w=abs(sin(q.y*1.7-a)+cos(q.x*1.8+a*.62));
 return .64*exp(-v*6.2)+.37*exp(-w*6.1);
}
vec3 waterColour(vec3 d){
 float a=sat(d.y*.91+.51);
 float front=pow(sat(dot(sun,d)),5.);
 vec3 hue=mix(vec3(.014,.061,.125),vec3(.029,.312,.476),a);
 hue=mix(hue,vec3(.139,.676,.735),a*a*a);
 vec2 slant=d.xy-d.y*sun.xy;
 float beam=d.x-d.y*sun.x/max(.22,sun.y);
 vec2 uv=vec2(beam*12.-elapsed*.07+cameraPosition.x*1.4,slant.y*3.+elapsed*.043);
 float shafts=detail(uv)*.84+.16*noise(uv*vec2(8.,1.6));
 return (hue*(.64+.52*shafts)+vec3(.54,.93,.96)*(.08*a+front*.55)*shafts*shafts)*(.22+.84*daylight);
}
vec3 submerged(vec3 c,vec3 w){
 vec3 v=w-cameraPosition;
 float l=max(0.,length(v)-.61);
 vec3 trans=exp(-l*vec3(.54,.325,.272));
 return mix(waterColour(normalize(v)),c*(.32+.72*daylight),trans);
}
`
export const fishVertex=`
attribute float sectionId;
uniform vec4 stroke;
uniform float elapsed;
varying vec3 rest,world,axis;
varying vec2 st;
varying float part;
float backbone(float x){
  float phase=stroke.x;
  float curl=stroke.z;
  float k=max(.0,x-.13);
  float swing=.005*sin(phase+1.7)+stroke.y*(.085*k*k+.091*k*k*k)*sin(phase-x*5.4);
  return swing+curl*k*k*.19;
}
void main(){
  vec3 p=position,n=normal;
  float x=p.x+.5;
  float phase=stroke.x;
  float breath=sin(elapsed*4.9+stroke.w);
  if(sectionId==7.){
    float side=sign(p.z);
    p.z+=side*uv.y*(.024+.054*sin(phase*.64+side*.34));
    p.y+=.032*uv.y*cos(phase*.64);
    p.x-=.025*uv.y*sin(phase*.64);
  }
  if(sectionId==5.)p.y+=.009*uv.y*sin(phase*.41)*sin(uv.x*3.1416);
  if(sectionId==2.||sectionId==3.)p.y+=.0017*breath*(1.-smoothstep(.0,.11,x));
  if(sectionId<5.)p.z*=1.+.048*breath*exp(-pow(abs(x-.21)*26.,2.));
  float slope=(backbone(x+.003)-backbone(x-.003))/.006;
  float angle=atan(slope);
  mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  p.xz=vec2(p.x,backbone(x))+rot*vec2(0.,p.z);
  p.x-=.024*pow(max(x,0.),3.)*stroke.y*(.5+.5*sin(phase*2.-5.));
  n.xz=rot*n.xz;
  axis=mat3(modelMatrix)*n;
  rest=position;part=sectionId;st=uv;
  world=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
export const fishFragment=waterLight+`
uniform float kind;
uniform vec4 stroke;
varying vec3 rest,world,axis;
varying vec2 st;
varying float part;
void main(){
 float tag=floor(part+.5);
 vec3 view=normalize(cameraPosition-world);
 vec3 n=normalize(axis+vec3(.000001));
 if(dot(n,view)<0.)n=-n;
 vec3 key=normalize(vec3(-.29,.87,.52)+sun*.29);
 vec3 halfway=normalize(view+key);
 float spec=sat(dot(n,halfway)),facing=sat(dot(n,view));
 float x=rest.x+.5,y=rest.y,opacity=1.;
 float ridge=smoothstep(-.095,.151,y);
 float rough=detail(vec2(x,y)*12.);
 float grain=rnd(floor(rest.xy*1220.));
 float colourSeed=rnd(vec2(stroke.w,1.4));
 bool pink=kind<.5,blue=kind>.5&&kind<1.5;
 vec3 colour=vec3(1.);
 vec3 pearl=vec3(.815,.871,.889);
 vec3 blood=vec3(.648,.182,.132);
 vec3 fin=vec3(1.);
 float light=sat(dot(key,n));
 float refracted=ripple(world+.008*n);
 if(tag<.5){
   // Staggered scale rows curve towards the lateral line and compress at
   // the peduncle. The leading edge casts a fine shadow on the next row.
   float back=y-.058*sin(3.9*x)+.022*x;
   float scale=(pink?75.:blue?88.:84.);
   vec2 q=vec2(x,back*.98)*scale;
   q+=.17*vec2(rough,noise(36.*rest.xy));q.x+=.5*mod(floor(q.y),2.);
   vec2 cell=floor(q),s=fract(q)-.5;
   float variation=rnd(cell+colourSeed);
   float edge=s.x+.64*s.y*s.y;
   float facet=sin(6.28*(edge+.15));
   float seam=exp(-abs(edge-.405)*32.)+.46*exp(-(0.5-abs(s.y))*27.);
   float useScales=smoothstep(.173,.325,x)*(1.-smoothstep(.72,.822,x))*(1.-smoothstep(.35,1.4,length(fwidth(q))));
   float stripe=exp(-abs(back-.008)*305.);
   float shade=.78+.23*rough+.04*grain;
   if(pink){
     colour=mix(pearl,vec3(.924,.433,.387),smoothstep(-.102,.031,y+.045*rough));
     colour=mix(colour,vec3(1.0,.311,.173),smoothstep(.015,.163,y));
     colour=mix(colour,vec3(.95,.455,.326),.48*(1.-smoothstep(.10,.236,x)));
     colour=mix(colour,vec3(.88,.585,.481),smoothstep(.55,.793,x)*.5);
     vec2 spot=vec2(x*24.,back*31.);
     spot.x+=floor(spot.y)*.48;
     float mark=rnd(floor(spot)+colourSeed);
     float gap=length(fract(spot)-.5+vec2(sin(mark*86.),cos(mark*43.))*.21);
     float flecks=(1.-smoothstep(.04,.137,gap))*step(.39,mark)*smoothstep(.151,.237,x)*smoothstep(.005,.061,y);
     colour=mix(colour,vec3(.315,.76,1.01),flecks);
     colour+=.052*sin(y*116.+x*5.)*useScales*vec3(.3,.6,.85);
   }else if(blue){
     colour=mix(vec3(.37,.759,.912),vec3(.032,.402,.856),smoothstep(-.18,.088,y));
     colour=mix(colour,vec3(.028,.113,.273),smoothstep(.04,.192,y));
     colour+=vec3(.021,.129,.205)*(.42+.43*sin(back*134.+rough*3.5));
   }else{
     colour=mix(pearl,vec3(.417,.626,.604),smoothstep(-.063,.018,y));
     colour=mix(colour,vec3(.064,.256,.233),smoothstep(.006,.096,y));
     vec2 pepper=vec2(x*31.,y*51.+.69*sin(x*12.));
     float ink=noise(pepper*1.62);
     colour*=1.-.73*smoothstep(.58,.786,ink)*smoothstep(.01,.051,y)*smoothstep(.135,.22,x);
     colour+=vec3(.136,.133,.057)*exp(-abs(y+.026)*108.);
   }
   colour*=shade+useScales*(.048*facet+.17*(variation-.5)-.093*seam);
   float sparkle=pow(sat(spec+.052*(variation-.42)+.041*facet),29.);
   colour+=useScales*(vec3(.099,.121,.127)*sparkle+vec3(.049,.072,.09)*stripe);
   if(pink){
     vec2 orbit=(rest.xy+vec2(.383,-.021))*vec2(1.,.94);
     float socket=exp(-dot(orbit,orbit)*611.);
     colour*=1.-.34*socket;
     float details=noise(vec2(x*16.,y*34.)+rough);
     colour+=vec3(.11,.046,.038)*(details-.4)*(1.-smoothstep(.1,.38,x));
     colour+=vec3(.079,.135,.172)*exp(-abs(x-.166-.048*cos((y+.036)*20.))*154.);
   }
   float cheek=exp(-abs(x-.195-.041*cos((y+.012)*14.))*116.);
   colour*=1.-.13*cheek;
   float blush=detail(rest.xy*26.+vec2(.41,3.5));
   colour*=.857+.273*blush+.093*grain;
   if(pink)colour+=vec3(.015,.085,.14)*(1.-smoothstep(.124,.26,x))*(1.-smoothstep(-.112,.043,y));
   if(pink)colour+=vec3(.037,.042,.109)*sin(179.*back+x*4.)*.27;
   colour+=vec3(.13,.21,.22)*pow(1.-facing,2.)*(.7+.5*rough);
 }else if(tag<1.5){
   float rr=sin(st.y*1.570796);
   float rays=.43+.24*sin(st.x*157.+1.4*sin(st.x*51.));
   colour=mix(vec3(.284,.251,.214),vec3(.916,.664,.438),rays*(pink?.79:.44)+.16);
   colour*=.5+.45*smoothstep(.56,.71,rr);
   colour=mix(colour,vec3(.008,.019,.034),1.-smoothstep(.493,.621,rr));
   colour=mix(colour,vec3(.128,.109,.135),smoothstep(.805,.938,rr));
   vec2 pos=rr*vec2(cos(6.283*st.x),sin(6.283*st.x));
   colour+=vec3(.39,.566,.689)*smoothstep(.14,.67,pos.y)*.34;
   colour+=vec3(.62)*exp(-dot(pos-vec2(-.21,.272),pos-vec2(-.21,.272))*72.);
   colour+=vec3(.36)*pow(spec,84.);
 }else if(tag<4.5){
   colour=pink?vec3(.811,.444,.343):blue?vec3(.229,.513,.789):vec3(.463,.526,.48);
   if(tag==3.)colour*=.77;
   if(tag==2.||tag==4.)colour=mix(colour,pearl,.18);
   if(tag==4.)colour+=vec3(.086,.135,.154);
 }else{
   float rays=tag==5.?(pink?23.:blue?32.:24.):tag==6.?22.:tag==9.?(pink?12.:blue?26.:13.):13.;
   float blade=st.x;
   if(tag==6.)blade=.5+(st.x-.5)*(1.-.44*st.y);
   float bars=pow(abs(cos(blade*rays*3.14159)),32.);
   float comb=abs(cos(blade*rays*6.28318));
   if(pink){
     fin=mix(vec3(.873,.431,.373),vec3(.625,.53,.654),st.y);
     if(tag==6.)fin=mix(vec3(.849,.503,.426),vec3(.849,.42,.39),st.y);
     if(tag==8.||tag==9.)fin=mix(fin,pearl,.54);
   }else if(blue){
     fin=mix(vec3(.058,.385,.74),vec3(.08,.194,.429),st.y);
   }else{
     fin=mix(vec3(.27,.386,.368),vec3(.119,.182,.225),st.y);
     if(tag==7.)fin=mix(fin,vec3(.913,.77,.356),smoothstep(.57,.96,st.y));
   }
   opacity=sat(.51-.29*st.y+.29*bars+.057*comb);
   if(tag==6.){opacity=sat(.89-.27*st.y+.06*bars);bars*=.46;light=.45;}
   colour=fin*(.87+.126*bars+.062*grain+.031*comb)+vec3(.055,.074,.09)*bars;
   if(tag==5.||tag==9.)colour+=vec3(.11)*smoothstep(.87,.99,st.y);
   light=.45+.51*abs(dot(n,key));
 }
 vec3 c=colour*mix(vec3(.52,.64,.78),vec3(1.22,1.141,1.09),light);
 c+=vec3(.061,.08,.119)*pow(spec,24.)+vec3(.06,.096,.128)*pow(spec,112.);
 c+=refracted*(.034+.21*light)*vec3(.94,1.,1.);
 c+=vec3(.11,.144,.15)*sat(n.y)*.44;
 if(tag==1.)c=mix(c,colour,.82);
 gl_FragColor=vec4(submerged(c,world),opacity);
}`

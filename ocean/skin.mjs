// World-space downwelling light and wavelength-dependent loss in water.
// Values in this pipeline are display-referred, including the colour atlas.
export const waterLight=`
uniform float elapsed, daylight, depthShift;
uniform vec3 sun;
float sat(float x){return clamp(x,0.,1.);}
float rnd(vec2 x){vec3 p=fract(x.xyx*vec3(.1137,.1031,.0973));p+=dot(p,p.yzx+31.71);return fract((p.x+p.y)*p.z);}
float noise(vec2 p){
 vec2 f=fract(p),q=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(rnd(q),rnd(q+vec2(1,0)),f.x),mix(rnd(q+vec2(0,1)),rnd(q+1.),f.x),f.y);
}
float detail(vec2 p){
 mat2 r=mat2(.86,-.51,.51,.86);
 return noise(p)*.54+.27*noise(r*p*2.22)+.13*noise(p*5.32)+.06*noise(r*p*11.13);
}
// Ray toward the sky refracted into seawater. Use the same moving
// footprint for the reef, kelp and fish so light stays put on camera turns.
vec3 reefSun(){
 vec2 xz=sun.xz*.748;
 return vec3(xz.x,sqrt(max(.001,1.-dot(xz,xz))),xz.y);
}
vec2 litSurface(vec3 p){
 vec3 key=reefSun();
 return p.xz+key.xz*((3.2-p.y)/key.y);
}
// Display-referred approximation. The atlas is balanced around fish height.
// Selective downwelling loss grows below that plane even on close views.
vec3 depthLight(float height){
 float path=clamp(.18-height,-.85,3.)/reefSun().y;
 return exp(-path*vec3(.161,.083,.062));
}
float ripple(vec3 p){
 vec2 q=litSurface(p)*3.5;
 float a=elapsed*.62;
 q+=.46*sin(q.yx*1.9+vec2(a,-a*1.2))+.33*cos(2.55*q+vec2(a));
 float v=abs(sin(q.x+a)+cos(q.y-a*.87)+.44*sin(q.x+q.y*1.37+a*.51));
 float w=abs(sin(q.y*1.7-a)+cos(q.x*1.8+a*.62));
 // Ease unresolved lines into their average instead of flickering.
 float blur=smoothstep(.24,1.75,max(fwidth(q.x),fwidth(q.y)));
 return mix(.66*exp(-v*7.2)+.44*exp(-w*7.1),.12,blur)*(.35+.65*smoothstep(.26,.95,daylight));
}
float windowLight(vec3 p){
 vec2 q=litSurface(p);
 return smoothstep(.18,.79,detail(q*1.31+vec2(elapsed*.095,elapsed*-.069)));
}
vec3 waterColour(vec3 d){
 float h=smoothstep(-.53,.68,d.y);
 vec3 key=reefSun();
 float l=pow(sat(dot(key,d)),3.);
 vec3 c=mix(vec3(.009,.047,.065),vec3(.057,.261,.302),h);
 c+=vec3(.083,.185,.197)*h*h*l;
 // Integrate short shafts along the view ray using four noise samples,
 // the same budget as one detail() call. Sweep through the world-space
 // patch field shared with fish and rock, keeping rays aligned to the sun.
 vec2 q=litSurface(cameraPosition)*1.31+vec2(elapsed*.095,elapsed*-.069);
 vec2 r=(d.xz-key.xz*(d.y/key.y))*1.31;
 float ray=.17*noise(q+r*1.21)+.33*noise(q+r*1.95)
          +.32*noise(q+r*2.64)+.18*noise(q+r*3.51);
 float veil=smoothstep(.41,.84,ray)*smoothstep(-.55,.43,d.y)*(.33+.67*l);
 c*=.86+.29*ray;
 c+=vec3(.085,.182,.176)*veil*daylight;
 return c*(.17+.86*daylight)*depthLight(cameraPosition.y);
}
vec3 submerged(vec3 c,vec3 w){
 vec3 v=w-cameraPosition;
 float l=max(0.,length(v)-.27);
 vec3 trans=exp(-l*vec3(.436,.305,.294));
 return mix(waterColour(normalize(v)),c*depthLight(w.y)*(.19+.84*daylight),trans);
}
`
export const fishVertex=`
attribute float sectionId;
attribute vec3 nature;
uniform vec4 stroke;
uniform float elapsed;
varying vec3 rest,world,axis,dye,spine;
varying vec2 st;
varying float part;
// Local tangent measured along the centreline. The skull leads a turn
// while the propulsive wave travels into the peduncle and flexible tail.
vec2 tangentAt(float s){
  float t=max(0.,(s-.16)*1.19);
  float drive=min(1.15,stroke.y)*(.079+1.15*t*t+.21*sin(3.14159*t)*t);
  float wave=drive*sin(stroke.x-s*6.36-1.33*smoothstep(.72,1.,s));
  float turn=stroke.z*clamp((s-.29)*1.66,-.41,1.05);
  float angle=wave*(1.-.32*smoothstep(.76,.975,s))+turn+.14*sin(stroke.x*.47+stroke.w-3.7*s)*t;
  return vec2(cos(angle),sin(angle));
}
vec2 backbone(float x){
  // Integrate the tangent over arc length so the tail shortens in
  // projection on a power stroke without stretching the texture.
  float len=x-.29,mid=.29+.5*len;
  vec2 a=tangentAt(mid-.430568*len)+tangentAt(mid+.430568*len);
  vec2 b=tangentAt(mid-.169991*len)+tangentAt(mid+.169991*len);
  return vec2(-.21,0.)+len*(.1739274*a+.3260726*b);
}
void main(){
  vec3 p=position,n=normal;
  float x=p.x+.5;
  float phase=stroke.x;
  float inhale=elapsed*3.28+stroke.w+.22*cos(phase);
  float breath=.5+.5*sin(inhale);
  float exhale=.5+.5*sin(inhale-1.18);
  if(sectionId==7.){
    float side=sign(p.z);
    float sweep=.5+.5*sin(phase*.53+side*.49-uv.y*1.66+stroke.z*side-uv.x*.82);
    p.z+=side*uv.y*(.009+.076*sweep+.026*abs(stroke.z));
    p.y+=.048*uv.y*cos(phase*.53-uv.y*1.44+side*.45);
    p.z+=side*.027*sin(uv.y*3.14159)*cos(phase*.53-uv.x);
    p.x-=.052*uv.y*sweep;
    n.x+=side*.39*sweep*n.z;
  }
  if(sectionId==5.||sectionId==9.){
    p.z+=.019*uv.y*sin(phase-5.*x+.6);
    p.y+=(sectionId==5.?1.:-1.)*.016*uv.y*sin(phase*.51-uv.x*3.)*sin(uv.x*3.1416);
  }
  if(sectionId==6.){
    float lobe=2.*uv.x-1.;
    p.z+=.021*uv.y*sin(phase-6.8-1.17*abs(lobe));
    p.y+=.012*uv.y*lobe*cos(phase-5.85);
    n.x+=.33*n.z*uv.y*cos(phase-6.7);
  }
  if(sectionId==3.||(sectionId==0.&&nature.z<0.)){
    float drop=.00165*breath*(sectionId==3.?nature.z:-nature.z-1.);
    p.y-=drop;p.x-=drop*.27;
  }
  if(sectionId<5.)p.z*=1.+.051*exhale*exp(-pow(abs(x-.217)*28.,2.));
  x=p.x+.5;
  // The caudal fin follows the flank. Roll and heave change its silhouette
  // even when the camera is perpendicular to the propulsive wave.
  float aft=smoothstep(.21,1.,x);
  float load=min(1.2,stroke.y);
  float twist=(.037+.33*aft)*sin(phase-5.62*x+.78)*load+stroke.z*.34*aft;
  mat2 bank=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
  p.yz=bank*p.yz;n.yz=bank*n.yz;
  p.y+=aft*(.019*load*sin(phase-5.88*x)+.017*sin(phase*.45-3.45*x+stroke.w));
  vec2 t=tangentAt(x);
  mat2 rot=mat2(t.x,t.y,-t.y,t.x);
  p.xz=backbone(x)+rot*vec2(0.,p.z);
  n.xz=rot*n.xz;
  axis=mat3(modelMatrix)*n;
  spine=normalize(mat3(modelMatrix)*vec3(t.x,0.,t.y));
  rest=position;part=sectionId;st=uv;dye=nature;
  world=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
export const fishFragment=waterLight+`
uniform float kind;
uniform vec3 lantern;
uniform vec4 stroke;
varying vec3 rest,world,axis,dye,spine;
varying vec2 st;
varying float part;
float bell(float d){return exp(-d*d);}
float speck(vec2 d){return exp(-dot(d,d));}
// A scale is a curved cap. Of the two neighbouring rows the more
// anterior cap overlaps its neighbour. Return its edge, row and centre.
vec4 cap(vec2 q){
 float j=floor(q.y),f=q.y-j;
 vec2 dy=vec2(f,f-1.);
 vec2 lip=.74-.84*dy*dy;
 vec2 offset=.5*mod(j+vec2(0.,1.),2.);
 vec2 col=ceil(q.x-lip-offset)+offset;
 vec2 gap=col+lip-q.x;
 float other=step(col.y,col.x);
 return vec4(mix(col.x,col.y,other),j+other,f-other,min(gap.x,gap.y));
}
void main(){
 float tag=floor(part+.5);
 vec3 view=normalize(cameraPosition-world);
 vec3 n=normalize(axis+vec3(.000001));
 if(dot(n,view)<0.)n=-n;
 float x=rest.x+.5,y=rest.y,opacity=1.;
 bool pink=kind<.5,blue=kind>.5&&kind<1.5;
 vec3 key=normalize(reefSun()+vec3(-.04,.06,.39));
 vec3 halfWay=normalize(view+key);
 // Subpixel scale rows merge into their mean reflectance at range.
 #ifdef DISTANT_SCHOOL
 {
   float lat=tag<.5?dye.y:.76;
   vec3 body=mix(vec3(.826,.844,.823),pink?vec3(.658,.316,.28):blue?vec3(.067,.241,.461):vec3(.114,.314,.273),smoothstep(.14,.73,lat));
   if(tag==1.)body*=.14;
   float blink=pow(sat(dot(n,halfWay)),14.);
   vec3 reflected=body*(.71+.31*dot(n,key))+vec3(.31,.43,.49)*blink;
   gl_FragColor=vec4(mix(vec3(.021,.115,.184),reflected,exp(-.428*length(cameraPosition-world)))*daylight,tag>4.?.55:1.);
   return;
 }
 #endif
 float lift=windowLight(world);
 float light=ripple(world);
 float wrap=.52+.48*dot(n,key);
 float exposure=.86+.25*lift+.33*light;
 float facing=sat(dot(n,view));
 vec3 c=vec3(0.);
 float seed=stroke.w*5.47;
 float lat=dye.y;
 // Body coordinates follow the actual section from keel to crown.
 // Narrow the rows gradually at the tail, keeping their identity on turns.
 float band=lat-.56+.085*cos(5.6*x-.71);
 vec2 q=vec2(x*(pink?85.:blue?88.:114.)+1.48*band+.19*sin(18.*x+11.*lat),
   (lat+.042*cos(6.35*x)-.018*sin(14.*x+3.*lat))*(pink?31.:blue?31.:35.));
 q.y+=.28*sin(17.*x+8.*lat);
 q+=.16*vec2(sin(49.*x+lat*27.),cos(32.*x-lat*32.));
 float footprint=max(length(dFdx(q)),length(dFdy(q)));
 float detailWeight=1.-smoothstep(.25,1.,footprint);
 if(tag<.5){
   float cover=smoothstep(.164,.29,x+.09*lat);
   float back=smoothstep(.42,.91,lat);
   float chin=1.-smoothstep(.16,.526,lat);
   vec3 side=pink?vec3(.772,.469,.353):blue?vec3(.12,.39,.62):vec3(.53,.665,.605);
   vec3 crown=pink?vec3(.36,.247,.213):blue?vec3(.032,.099,.19):vec3(.064,.206,.202);
   vec3 belly=pink?vec3(.944,.858,.772):blue?vec3(.43,.668,.741):vec3(.827,.859,.808);
   vec3 base=mix(mix(side,crown,back),belly,chin);
   float cloud=noise(vec2(x*14.+seed,lat*8.))-.5;
   float tone=noise(vec2(x*77.+seed,lat*34.))-.5;
   base+=(cloud*.128+tone*.104)*vec3(1.,.87,.77);
   if(pink)base+=vec3(.018,.027,.031)*sin((lat+.023*sin(6.*x))*114.)*cover;
   vec4 scale=cap(q);
   float id=rnd(scale.xy+seed);
   float edge=scale.w;
   float lip=bell((edge-.102)/.088);
   float depth=bell(edge/.06);
   float tile=detailWeight*cover;
   float offset=scale.z;
   float fleck=rnd(scale.xy+23.23+seed);
   // Angle each overlapping surface into the water independently.
   vec3 tangent=normalize(spine-n*dot(n,spine)+vec3(.00001));
   vec3 up=cross(n,tangent)*sign(rest.z);
   vec3 normal=normalize(n+tile*(tangent*(.21*lip-.08+.13*(id-.5))
     +up*(.138*offset+.21*(fleck-.5)+.21*lip*offset)));
   float flash=pow(sat(dot(halfWay,normal)),53.);
   float window=dot(reflect(-view,normal),key);
   float nacre=smoothstep(.12,.91,window);
   float ridges=sin(55.*edge+11.*offset*offset+id*6.);
   float flank=smoothstep(.04,.44,lat)*(1.-smoothstep(.63,.96,lat));
   float glint=sat(.25+.56*nacre+.22*light+.11*cloud);
   base=mix(base,vec3(.78,.837,.852),flank*cover*(.18+.34*glint));
   base*=1.+tile*(.142*(id-.5)-.15*depth+.102*lip+.025*ridges*(1.-smoothstep(.04,.19,footprint)));
   float line=lat-(.54+.12*sin(5.8*x));
   base+=cover*vec3(.041,.064,.063)*(bell(line*154.)-.98*bell((line+.011)*127.));
   if(pink){
     vec2 freckles=vec2(x*36.,lat*17.);
     vec2 cell=floor(freckles);
     float r=rnd(cell+seed);
     vec2 d=fract(freckles)-.5-.41*(vec2(rnd(cell),rnd(cell+4.))-.5);
     float spot=speck(d*vec2(5.7,7.3))*smoothstep(.71,.86,r)*smoothstep(.55,.72,lat)*smoothstep(.08,.14,x);
     base+=spot*vec3(-.12,.48,.86)*(1.+.45*light);
   }else if(!blue){
     vec2 bars=vec2(x*36.,lat*11.);
     bars.y+=.29*sin(61.*x);
     float mark=speck((fract(bars)-.5)*vec2(3.8,5.3))*smoothstep(.36,.62,rnd(floor(bars)+seed));
     base*=1.-.76*mark*smoothstep(.54,.65,lat)*cover;
   }
   // Gill plate, socket, jaw and nares wrap around the head in 3D.
   float ex=pink?.118:blue?.086:.08,ey=pink?.023:blue?.006:.009;
   vec2 eye=(vec2(x,y)-vec2(ex,ey))/(pink?.0227:blue?.0237:.0194);
   float orbit=length(eye);
   float cheek=1.-smoothstep(.14,.29,x);
   vec2 pores=vec2(x+abs(rest.z)*.47,y);
   float stipple=(noise(pores*412.)-.5)*.12+(noise(pores*122.)-.5)*.13;
   float arch=x-(pink?.25:blue?.219:.199)+3.42*pow(abs(y+.018),2.);
   float mask=smoothstep(-.12,-.069,y)*(1.-smoothstep(.042,.094,y));
   float plate=mask*(.84*bell(arch*290.)+.51*bell((arch+.013)*397.));
   float nostril=speck((vec2(x,y)-vec2(ex*.51,ey-.025))*vec2(195.,316.));
   float cheekGlow=bell((y+.037)*24.)*bell((x-ex-.022)*12.);
   float dapples=noise(pores*64.+vec2(seed,0.))-.5;
   float dust=noise(pores*197.)-.5;
   float operculum=mask*bell((arch+.052)*18.);
   base+=cheek*(vec3(.073,.183,.231)*cheekGlow+stipple+dapples*.15+.087*dust);
   base+=operculum*(vec3(.039,.087,.105)+.09*sin(y*395.+9.*dapples)*dust);
   base-=.168*cheek*bell((y+.026+.19*(x-ex))*350.)*bell((x-.089)*29.);
   base-=mask*.095*bell((arch+.038+.47*y)*209.);
   base=mix(base,pink?vec3(.71,.386,.323):side,.6*(1.-smoothstep(.005,.065,x)));
   base*=1.-.73*nostril-.29*plate-.47*bell((orbit-1.13)*4.4);
   base+=vec3(.15,.138,.086)*mask*bell((arch+.006)*238.);
   base+=vec3(.13,.13,.103)*bell((orbit-1.42)*7.3);
   float film=pow(1.-facing,2.68);
   vec3 pearl=mix(vec3(.155,.303,.39),vec3(.45,.36,.24),id);
   c=base*(.44+.62*wrap)*exposure;
   c+=pearl*(.13+flash*.65+.43*nacre)*flank*cover*(.36+.64*tile);
   c+=vec3(.24,.39,.47)*flash*(.28+.55*tile)+vec3(.107,.224,.293)*film;
   c+=vec3(.054,.112,.147)*nacre*(.57+.43*lift);
   c+=vec3(.069,.113,.128)*(1.-smoothstep(.26,.52,lat))*smoothstep(.015,.105,x);
   c+=vec3(.25,.48,.59)*pow(sat(dot(normal,normalize(view+vec3(.38,.39,.03)))),58.)*tile*(.1+fleck*.53)*glint;
 }else if(tag<1.5){
   float rr=dye.z;
   float a=st.x*6.283185;
   vec2 iris=rr*vec2(cos(a),sin(a));
   float pupil=length(iris+vec2(.054*sin(elapsed*.84+stroke.w),.04));
   float fleck=noise(iris*31.);
   float fibre=.5+.5*cos(a*89.+sin(a*18.)*4.+rr*4.);
   vec3 ring=mix(vec3(.195,.135,.07),vec3(.681,.443,.217),.12+.36*fleck+.19*fibre+.17*wrap);
   if(blue)ring*=vec3(.53,.83,1.06);
   ring+=.131*bell((pupil-.613)*53.);
   ring*=1.-.68*smoothstep(.81,1.,rr);
   c=mix(vec3(.006,.013,.018),ring,smoothstep(.53,.595,pupil));
   vec3 r=reflect(-view,n);
   c+=vec3(.29,.46,.57)*smoothstep(.12,.92,r.y)*(.44+.38*noise(r.xy*7.));
   c+=vec3(.94,.99,1.)*pow(sat(dot(r,key)),143.)*.91;
   c+=vec3(.51,.74,.89)*speck((iris-vec2(-.16,.23))*7.)*(.65+.35*lift);
 }else if(tag<4.5){
   c=mix(vec3(.176,.072,.067),vec3(.54,.286,.219),pow(abs(st.y-.5)*2.,2.));
 }else{
   float rays=tag==5.?(pink?23.:blue?35.:22.):tag==6.?26.:tag==9.?(pink?11.:blue?26.:12.):15.;
   float ray=(tag==6.?mix(.5,st.x,.86+.14*st.y):(tag==7.?st.x+.088*st.y:st.x))*rays;
   float rib=pow(abs(cos(ray*3.141592)),9.);
   float comb=pow(abs(sin(ray*9.42477)),8.);
   float thin=1.-smoothstep(.12,.7,fwidth(ray));
   rib=mix(.24,rib,thin);comb=mix(.24,comb,thin*thin);
   vec3 fin=pink?vec3(.677,.319,.21):blue?vec3(.086,.245,.356):vec3(.17,.263,.208);
   float root=1.-st.y;
   if(tag==7.||tag==8.)fin=mix(fin,vec3(.69,.53,.42),.43);
   if(tag==6.)fin=mix(fin,vec3(.264,.183,.17),.5*st.y);
   opacity=.223+.23*root+.184*rib+.068*comb;
   if(tag==6.)opacity+=.157+.11*root;
   if(tag==7.)opacity+=.12*(1.-facing);
   c=fin*(.63+.49*abs(dot(n,key))+.33*rib)*exposure;
   c+=vec3(.169,.239,.282)*(.52*rib+.22*comb+.26*(1.-facing));
 }
 vec3 L=lantern-world;
 c+=vec3(.026,.164,.271)*max(0.,dot(n,normalize(L)))*exp(-dot(L,L)*6.4)*(.73+.26*sin(elapsed*2.55));
 gl_FragColor=vec4(submerged(c,world),opacity);
}`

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
varying vec3 rest,world,axis,dye;
varying vec2 st;
varying float part;
// Local tangent measured along the centreline. The skull leads a turn
// while the propulsive wave travels into the peduncle and flexible tail.
vec2 tangentAt(float s){
  float t=max(0.,(s-.16)*1.19);
  float drive=stroke.y*(.082+.98*t*t);
  float wave=drive*sin(stroke.x-s*6.1-.68*smoothstep(.79,1.,s));
  float turn=stroke.z*clamp((s-.29)*1.66,-.41,1.05);
  float angle=wave+turn;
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
    float sweep=.5+.5*sin(phase*.57+side*.41-uv.y*.86+stroke.z*side);
    p.z+=side*uv.y*(.009+.076*sweep+.026*abs(stroke.z));
    p.y+=.038*uv.y*cos(phase*.61);
    p.x-=.052*uv.y*sweep;
    n.x+=side*.39*sweep*n.z;
  }
  if(sectionId==5.||sectionId==9.){
    p.z+=.019*uv.y*sin(phase-5.*x+.6);
    p.y+=.009*uv.y*sin(phase*.41)*sin(uv.x*3.1416);
  }
  if(sectionId==6.)p.z+=.028*uv.y*sin(phase-6.9-1.2*abs(2.*uv.x-1.));
  if(sectionId==3.||(sectionId==0.&&nature.z<0.)){
    float drop=.0032*breath*(sectionId==3.?nature.z:-nature.z-1.);
    p.y-=drop;p.x-=drop*.27;
  }
  if(sectionId<5.)p.z*=1.+.051*exhale*exp(-pow(abs(x-.217)*28.,2.));
  x=p.x+.5;
  vec2 t=tangentAt(x);
  mat2 rot=mat2(t.x,t.y,-t.y,t.x);
  p.xz=backbone(x)+rot*vec2(0.,p.z);
  n.xz=rot*n.xz;
  axis=mat3(modelMatrix)*n;
  rest=position;part=sectionId;st=uv;dye=nature;
  world=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
export const fishFragment=waterLight+`
uniform sampler2D scales;
uniform float kind,painted;
uniform vec4 stroke;
varying vec3 rest,world,axis,dye;
varying vec2 st;
varying float part;
float luma(vec3 c){return dot(c,vec3(.24,.67,.09));}
vec3 baseTone(float y){
 float back=smoothstep(-.09,.11,y);
 if(kind<.5)return mix(vec3(.67,.67,.62),vec3(.63,.322,.217),back);
 if(kind<1.5)return mix(vec3(.414,.522,.56),vec3(.062,.204,.36),back);
 return mix(vec3(.71,.714,.642),vec3(.143,.248,.226),back);
}
void main(){
 float tag=floor(part+.5);
 vec3 view=normalize(cameraPosition-world);
 vec3 n=normalize(axis+vec3(.000001));
 if(dot(n,view)<0.)n=-n;
 vec3 key=normalize(vec3(-.14,.63,.16)+reefSun()*.59);
 vec3 halfWay=normalize(view+key);
 float x=rest.x+.5,y=rest.y,opacity=1.;
 bool pink=kind<.5,blue=kind>.5&&kind<1.5;
 vec2 tex=dye.xy;
 vec3 pigment=texture2D(scales,tex).rgb;
 float rough=detail(tex*23.);
 // Fade detail finer than one pixel rather than sparkling on a turn.
 float texelSpan=max(fwidth(tex.x),fwidth(tex.y));
 float grainWeight=1.-smoothstep(.00074,.0037,texelSpan);
 float grains=.5;
 if(grainWeight>.0)grains=mix(.5,noise(tex*577.),grainWeight);
 float albedo=luma(pigment);
 float lift=windowLight(world);
 float refracted=ripple(world);
 float wrap=.44+.56*dot(n,key);
 float exposure=.8+.23*lift+.29*refracted;
 float spec=sat(dot(n,halfWay));
 float facing=sat(dot(n,view));
 vec3 body=baseTone(y);
 vec3 pigmentToned=mix(vec3(albedo),pigment,blue?.76:.89);
 vec3 c=mix(body,pigmentToned,painted);
 // Blend to an independent projection over the forehead and lower jaw.
 // The nose only covers a few texels in a lateral photograph.
 float nearFace=1.-smoothstep(.021,.086,x);
 vec2 bridgeUV=vec2(rest.z,y+.19*x);
 float skinGrain=0.;
 float frontal=(1.-smoothstep(.007,.034,abs(rest.z)))*(1.-smoothstep(.047,.18,x));
 float bridge=.5;
 if(frontal>.0){
   bridge=detail(bridgeUV*31.);
   skinGrain=detail(bridgeUV*158.)-.5;
 }
 vec3 base=pink?vec3(.656,.381,.282):blue?vec3(.127,.179,.283):vec3(.202,.225,.216);
 c=mix(c,base*(.71+.41*bridge)+.111*skinGrain,frontal*.53);
 if(tag<.5){
   // The relief follows the source scale pattern. Modulate reflection
   // separately from diffuse colour so glints migrate during a turn.
   vec2 stepPx=vec2(.00083,0.);
   vec2 slope=vec2(luma(texture2D(scales,tex+stepPx).rgb),luma(texture2D(scales,tex+stepPx.yx).rgb))-albedo;
   float micro=mix(slope.x*.42+slope.y*.62,skinGrain*.26,frontal)*grainWeight;
   float flakes=pow(sat(spec+.5*micro+.065*(grains-.5)),39.);
   float sideLight=sat(wrap+.31*micro);
   vec3 shade=mix(vec3(.47,.57,.63),vec3(1.17,1.16,1.09),sideLight);
   float underGill=exp(-pow(abs(x-.222)*33.,2.))*smoothstep(-.13,-.06,y)*(1.-smoothstep(.0,.048,y));
   c*=shade*(.935+.13*rough-.083*underGill);
   c*=mix(.90,1.05,rnd(vec2(stroke.w,17.)));
   c+=vec3(.257,.332,.348)*flakes*mix(.34,1.,smoothstep(.112,.34,x));
   // Silver flank flash follows the overhead window, fading below the
   // belly. Direction comes from the actual view and refracted sun.
   float window=dot(reflect(-view,n),reefSun());
   float gloss=smoothstep(.51,.97,window+.18*micro);
   c+=vec3(.11,.154,.164)*gloss*(.27+.73*lift)*(.95+.05*rough);
   c+=vec3(.119,.173,.166)*pow(1.-facing,3.4)*(.55+.45*n.y);
   c*=1.-.194*exp(-pow(abs(dye.z-1.04)*5.1,2.));
   c*=exposure;
   float lipEdge=(1.-smoothstep(.006,.037,x))*nearFace;
   vec3 lips=pink?vec3(.641,.362,.298):blue?vec3(.221,.248,.328):vec3(.402,.35,.295);
   c=mix(c,lips*(.61+.58*wrap+.131*skinGrain)+.129*pow(spec,18.),lipEdge*.44);
   c+=vec3(.097,.123,.141)*pow(spec,15.);
   float film=pow(1.-facing,2.6)*(.35+.65*lift);
   c+=vec3(.08,.23,.27)*film*smoothstep(-.07,.14,y);
   c*=1.12;
   if(pink){
     float flash=smoothstep(.18,.53,x)*(1.-smoothstep(.77,.9,x));
     c+=vec3(.046,.141,.172)*flash*(.2+.75*gloss+.54*refracted);
     c+=vec3(.049,.087,.103)*smoothstep(.1,.77,facing);
   }
 }else if(tag<1.5){
   // Refract the pupil inward beneath a clear convex meniscus. The
   // glancing reflection samples the overhead light, not a painted dot.
   float rr=dye.z;
   float gaze=.037*sin(elapsed*.9+stroke.w);
   vec2 iris=rr*vec2(cos(st.x*6.283185),sin(st.x*6.283185));
   float pupil=length(iris+vec2(gaze,.027));
   float rings=smoothstep(.41,.56,pupil);
   c=mix(vec3(.015,.022,.026),c*(.58+.37*wrap),rings);
   c*=.90+.12*grains;
   vec3 r=reflect(-view,n);
   float sky=smoothstep(.19,.71,r.y);
   float flicker=detail(r.xz*11.+vec2(.069*elapsed,0.));
   float fresnel=.1+.43*pow(1.-facing,3.);
   c+=vec3(.43,.729,.781)*sky*(fresnel+.17*flicker)*smoothstep(.11,.91,1.17-rr);
   c+=vec3(.91,.954,.854)*pow(sat(dot(r,normalize(sun+vec3(.01,.38,.13)))),116.)*.79;
   c+=vec3(.61,.711,.71)*pow(spec,35.)*.71;
   c+=vec3(.29,.38,.39)*exp(-66.*dot(iris-vec2(-.18,-.26),iris-vec2(-.18,-.26)))*(.47+.53*lift);
   c*=.96+.21*lift;
 }else if(tag<4.5){
   c=mix(vec3(.136,.081,.062),vec3(.324,.185,.143),pow(abs(st.y-.5)*2.,6.));
 }else{
   float rays=tag==5.?(pink?23.:blue?35.:22.):tag==6.?22.:tag==9.?(pink?11.:blue?26.:12.):15.;
   float ray=(tag==6.?mix(.5,st.x,.36+.64*st.y):st.x)*rays+.19*rough;
   // Resolve the fine membrane and coarser rays independently.
   float span=fwidth(ray);
   float rib=mix(pow(abs(cos(ray*3.141592)),8.),.2734,smoothstep(.21,.66,span))*.68;
   float comb=mix(pow(abs(sin(ray*9.42477)),8.),.2734,smoothstep(.07,.22,span));
   vec3 fin=pink?vec3(.574,.304,.226):blue?vec3(.087,.151,.243):vec3(.165,.183,.16);
   if(tag==7.||tag==8.){
      fin=mix(fin,vec3(.508,.497,.418),.35);
      if(kind>1.5)fin+=vec3(.24,.182,.058)*st.y;
   }else if(tag==9.)fin=mix(fin,vec3(.354,.402,.414),.26);
   vec3 tint=tag==6.?mix(fin,pigmentToned,.77*painted):fin;
   float root=1.-st.y;
   opacity=.225+.27*root+.205*rib+.053*comb+.07*rough;
   if(tag==6.)opacity=.43+.28*root+.043*comb+.067*rib;
   if(tag==7.)opacity*=.79;
   c=tint*(.68+.42*abs(dot(n,key))+.25*rough+.16*rib)*exposure;
   c+=vec3(.119,.146,.144)*(.58*rib+.13*comb+.12*grains);
 }
 gl_FragColor=vec4(submerged(c,world),opacity);
}`

// A composed pre-dawn view. Use the same Gaia DR3 / HYG v4.4 data as the
// Matariki showcase. The field is art directed, not a dated sky prediction.
export function lookout(T,scene,redraw){
 const sky=new T.Group()
 scene.add(sky)
 const dome=new T.Mesh(new T.SphereGeometry(88,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,vertexShader:`
   varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec3 ray;
   float rand(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
   float n(vec2 p){
    vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(rand(q),rand(q+vec2(1,0)),f.x),mix(rand(q+vec2(0,1)),rand(q+1.),f.x),f.y);
   }
   float cloud(vec2 p){
    mat2 m=mat2(1.79,1.1,-1.1,1.79);
    float f=.48*n(p);p=m*p;f+=.26*n(p);p=m*p;f+=.14*n(p);p=m*p;
    return f+.078*n(p)+.042*n(m*p);
   }
   void main(){
    vec3 d=normalize(ray);float y=max(d.y,0.);
    vec2 p=vec2(dot(d,vec3(.85,.0,-.52)),y+.35*d.z);
    float vapour=cloud(p*8.4);
    float mist=cloud(p*37.+vapour*4.);
    float dust=cloud(p*124.+mist*2.);
    float band=dot(d,normalize(vec3(.69,-.57,-.45)))+.19*(vapour-.52);
    float lane=exp(-abs(band)*7.);
    float west=clamp(.55+.5*d.x,.0,1.);
    vec3 dark=mix(vec3(.009,.024,.063),vec3(.054,.03,.079),vapour);
    vec3 c=mix(dark,vec3(.133,.124,.198),exp(-y*7.));
    c+=vec3(.029,.087,.205)*vapour;
    c+=vec3(.84,.51,.36)*(.34+.73*west)*exp(-y*12.);
    c+=vec3(.31,.45,.72)*lane*(.48*mist+.7*pow(dust,3.))*smoothstep(.02,.17,y);
    c+=vec3(.21,.155,.23)*exp(-abs(band-.051)*31.)*mist*dust;
    c*=1.-.52*exp(-abs(band+.08*mist)*55.)*vapour;
    vec2 hill=normalize(d.xz+vec2(.00001));
    float near=.004+.036*cloud(hill*5.)+.007*n(hill*73.)+.003*n(hill*251.);
    float far=.019+.068*cloud(hill*3.4+5.)+.005*n(hill*89.);
    float ridge=n(419.*hill+vec2(1.3,2.))*n(147.*hill);
    far+=.004*ridge;
    near+=.005*n(303.*hill);
    float fog=exp(-y*56.);
    c=mix(c,vec3(.171,.167,.231)+.09*west+vec3(.15,.091,.064)*fog+.011*ridge,1.-smoothstep(far,far+.0012,y));
    c=mix(c,vec3(.052,.069,.109)+.055*fog+.005*ridge,1.-smoothstep(near,near+.0018,y));
    if(d.y<.001){
     float tide=-min(0.,d.y);
     vec2 lake=hill/(tide+.008);
     float streak=n(vec2(lake.x*2.,length(lake)*6.));
     float swash=n(vec2(lake.x*1.73,length(lake)*1.82));
     c=vec3(.025,.061,.106)+vec3(.31,.182,.261)*exp(-tide*23.)*(.14+.5*streak+.15*swash);
     c*=1.-.7*smoothstep(.17,.34,tide);
    }
    c+=(rand(gl_FragCoord.xy)-.5)/255.;
    gl_FragColor=vec4(c,1.);
   }`
 }))
 dome.renderOrder=-10
 sky.add(dome)
 const stars=new T.BufferGeometry(),uniforms={pixel:{value:1}}
 const material=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,
  depthWrite:false,vertexShader:`
   attribute vec3 stellar;
   varying vec3 colour;
   uniform float pixel;
   void main(){
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    float power=stellar.x;
    gl_PointSize=clamp((3.2+power*14.)*pixel,2.,56.);
    colour=mix(vec3(.47,.69,1.),vec3(1.,.73,.52),stellar.y)*power*smoothstep(1.7,7.,position.y);
   }`,
  fragmentShader:`
   varying vec3 colour;
   void main(){
    vec2 q=gl_PointCoord-.5;float r=dot(q,q);
    gl_FragColor=vec4(colour*(3.2*exp(-r*248.)+.36*exp(-r*53.)+.1*exp(-r*13.)),1.);
   }`})
 const pts=new T.Points(stars,material)
 pts.frustumCulled=false;pts.visible=false;sky.add(pts)
 let dead=false
 const request=new AbortController()
 fetch('/matariki-sky/data/stars.json',{signal:request.signal}).then(r=>r.json()).then(({sky:field,members})=>{
  if(dead)return
  const coords=[],values=[],rad=Math.PI/180
  const axis=new T.Vector3().setFromSphericalCoords(1,Math.PI/2-.163,Math.PI+.57)
  const east=new T.Vector3().crossVectors(axis,new T.Vector3(0,1,0)).normalize()
  const north=new T.Vector3().crossVectors(east,axis)
  function add(ra,dec,mag,ci,cluster){
   const a=(ra-56.75)*rad,b=dec*rad,h=24.1167*rad
   const x=Math.cos(b)*Math.sin(a),y=Math.sin(b)*Math.cos(h)-Math.cos(b)*Math.sin(h)*Math.cos(a)
   const z=Math.sin(b)*Math.sin(h)+Math.cos(b)*Math.cos(h)*Math.cos(a)
   const k=cluster?2.7:1
   const v=axis.clone().multiplyScalar(z).addScaledVector(east,x*k).addScaledVector(north,y*k).normalize()
   if(v.y<.018)return
   coords.push(v.x*67,v.y*67,v.z*67)
   values.push(Math.min(1.87,Math.pow(1.83,3.25-mag)*(cluster?1.45:1)+.044),Math.min(1,Math.max(0,(ci||0)*.66)),0)
  }
  field.ra.forEach((ra,i)=>add(ra,field.dec[i],field.mag[i],field.ci[i],false))
  for(const m of members)if(m.g<12)add(m.ra,m.dec,m.g,m.bpRp,true)
  stars.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  stars.setAttribute('stellar',new T.Float32BufferAttribute(values,3))
  pts.visible=true;redraw()
 }).catch(()=>{})
 const deck=new T.MeshStandardMaterial({color:0x785035,roughness:.57,metalness:.07})
 deck.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 timber;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n timber=position.xy;')
  s.fragmentShader='varying vec2 timber;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 p=timber;
   float board=floor(p.y*7.);
   float groove=abs(fract(p.y*7.)-.5);
   float joint=abs(fract(p.x/3.3+board*.382)-.5);
   float grain=sin((p.y*144.+1.37*sin(p.x*1.26+board)+.43*sin(p.y*48.+p.x))*2.);
   float post=length(max(abs(abs(p)-vec2(1.935,1.435))-.07,0.));
   float spot=length(max(abs(p)-vec2(1.81,1.25),0.));
   outgoingLight*=.21+.22*exp(-spot*1.5);
   outgoingLight+=vec3(.167,.073,.031)*exp(-spot*2.)*(.5+.24*cos(p.y*2.));
   outgoingLight*=1.-.87*exp(-post*8.);
   // Occlusion under the fluted plinth, six seats and each foot.
   float r=length(p);
   float a=mod(atan(p.x,-p.y)-.22+.5235988,1.04719755)-.5235988;
   vec2 seat=r*vec2(sin(a),cos(a))-vec2(0.,1.038);
   vec2 foot=abs(seat)-.17253;
   outgoingLight*=(1.-.87*exp(-r*r*1.63))*(1.-.92*exp(-max(0.,r-.301)*24.));
   outgoingLight*=(1.-.64*exp(-dot(seat,seat)*12.))*(1.-.94*exp(-length(foot)*29.));
   outgoingLight*=.82+.07*grain+.18*fract(sin(board*287.13)*1.e4);
   // Filter board gaps at grazing angles to avoid dotted, crawling seams.
   float aa=min(.42,max(fwidth(p.y*7.),.001));
   float crisp=1.-smoothstep(.18,.42,aa);
   outgoingLight*=1.-.58*crisp*(1.-smoothstep(.004,.016+aa*.56,.5-groove))-.19*smoothstep(.492,.5,joint);
   float lamps=exp(-1.1*pow(abs(p.x+3.45),2.))+exp(-1.1*pow(abs(p.x-2.67),2.));
   outgoingLight+=vec3(.21,.083,.019)*lamps*exp(-1.85*abs(p.y+4.64));
   outgoingLight*=1.-.7*smoothstep(3.78,5.,-p.y);
   #include <opaque_fragment>
  `)
 }
 const floor=new T.Mesh(new T.PlaneGeometry(12,10),deck)
 floor.receiveShadow=true;floor.rotation.x=-Math.PI/2
 scene.add(floor)
 const warm=new T.PointLight(0xffc689,2.85,4.6)
 warm.position.set(0,2.16,0);scene.add(warm);scene.environmentIntensity=.48
 return {update(camera,ratio,orbit,up){
  sky.position.copy(camera.position)
  uniforms.pixel.value=ratio
  sky.rotation.y=.055+orbit*.14
  pts.rotation.x=.99*up
 },dispose(){dead=true;request.abort()}}
}
// Evening setting. Sweep a section around each local vertical axis and
// accumulate by material so the woven chair backs cost a single draw.
export function supper(T,scene,workshop){
 const {batch,vertex,finish}=workshop(T),tau=Math.PI*2
 const tint=(name,color,roughness,metalness=0)=>new T.MeshStandardMaterial({
  name,color,roughness,metalness,side:T.DoubleSide,vertexColors:true})
 const ash=tint('Oiled ash',0x996038,.46)
 const brass=tint('Aged brass',0xbc8a46,.31,.72)
 const flax=tint('Linen',0xffedd1,.93)
 const plate=tint('Porcelain',0xf9f1df,.29)
 const ceramic=tint('Celadon',0x557265,.26)
 const fire=new T.MeshBasicMaterial({name:'Candle',color:new T.Color(6,2.15,.48),toneMapped:false})
 ash.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 ashP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nashP=position;')
  s.fragmentShader='varying vec3 ashP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float g=ashP.z*350.+ashP.y*160.+2.5*sin(ashP.z*41.+ashP.x*3.);
    diffuseColor.rgb*=.95+.064*cos(g*.34)+.07*sin(g)*(1.-smoothstep(.5,2.,fwidth(g)));
  `)
 }
 const {sin,cos}=Math
 function spin(m,x,z,profile,steps=32,a=0,arc=tau){
  const b=batch(m),k=profile.length
  for(let i=0;i<=steps;i++){
   const t=a+i/steps*arc,u=sin(t),v=cos(t)
   for(let j=0;j<k;j++){
    const [r,y]=profile[j],lo=profile[Math.max(0,j-1)],hi=profile[Math.min(k-1,j+1)]
    const dr=hi[0]-lo[0],dy=hi[1]-lo[1],l=Math.hypot(dr,dy)||1
    // Muted bounce below the seat and the table apron. Attenuate the
    // environment near joints as well as where the spindles meet the floor.
    const radius=Math.hypot(x+r*u,z+r*v)
    const occlusion=.16+.84*T.MathUtils.smoothstep(y,0,.91)
    const light=y>.73?1:occlusion*(.38+.62*T.MathUtils.smoothstep(radius,.35,1.15))
    const q=vertex(b,[x+r*u,y,z+r*v],[dy*u/l,-dr/l,dy*v/l],r*t,y,undefined,light)
    if(i&&j)b.i.push(q-k-1,q-1,q,q-k-1,q,q-k)
   }
  }
 }
 function rail(x,z,y,r,thick,theta){
  const profile=Array.from({length:9},(_,n)=>[r+thick*cos((n-2)*tau/8),y+thick*sin((n-2)*tau/8)])
  spin(ash,x,z,profile,25,theta-1.34,2.68)
 }
 // Fluted central pedestal leaves room for chair legs.
 spin(ash,0,0,[[.32,.006],[.32,.052],[.216,.082],[.176,.613],[.27,.684],[.27,.69]],48)
 for(let i=0;i<48;i++){
  const x=.205*sin(i*tau/48),z=.205*cos(i*tau/48)
  spin(ash,x,z,[[.013,.078],[.012,.682]],6)
 }
 spin(ash,0,0,[[0,.683],[.78,.683],[.808,.702],[.815,.725],[.811,.737],[.799,.742],[0,.742]],84)
 for(let j=0;j<6;j++){
  const a=j*tau/6+.22,x=sin(a),z=cos(a),cx=x*1.038,cz=z*1.038
  for(let i=0;i<4;i++){
   const theta=a+(i+.5)*tau/4
   spin(ash,cx+.244*sin(theta),cz+.244*cos(theta),[[.012,.007],[.019,.391]],9)
  }
  spin(ash,cx,cz,[[0,.374],[.239,.374],[.244,.411],[.225,.418],[0,.418]],32)
  spin(flax,cx,cz,[[0,.414],[.214,.414],[.228,.425],[.228,.453],[.216,.466],[.18,.474],[0,.48]],36)
  for(let i=-9;i<=9;i++){
   const t=a+i*.145
   spin(ash,cx+.246*sin(t),cz+.246*cos(t),[[i%9?.004:.013,.39],[i%9?.004:.012,.85]],6)
  }
  rail(cx,cz,.605,.246,.012,a)
  rail(cx,cz,.848,.246,.022,a)
  spin(plate,.599*x,.599*z,[[.078,.743],[.13,.753],[.135,.759],[.132,.763],[.098,.753],[0,.751]],35)
  spin(ceramic,.599*x,.599*z,[[.049,.754],[.093,.779],[.091,.783],[.055,.761],[0,.76]],32)
  spin(brass,.46*x+.153*z,.46*z-.153*x,[[.024,.744],[.032,.805],[.031,.825],[.024,.827],[.015,.803]],18)
 }
 for(const [x,z,h,r] of [[0,0,.22,.064],[-.15,.086,.147,.054],[.176,.09,.098,.049]]){
  spin(brass,x,z,[[r+.01,.743],[r+.011,.758],[r,.761]],24)
  spin(flax,x,z,[[r,.758],[r,.74+h],[0,.74+h]],22)
  spin(fire,x,z,[[.003,.74+h],[.009,.754+h],[.001,.784+h]],8)
 }
 finish(scene,'Supper')
 const candle=new T.PointLight(0xffa35b,.31,1.9,2)
 candle.position.set(0,1.04,.033);scene.add(candle)
 return t=>{candle.intensity=.31+.025*sin(5*t)+.014*sin(13.31*t)}
}

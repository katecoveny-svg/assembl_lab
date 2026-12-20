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
    vec3 dark=mix(vec3(.014,.03,.087),vec3(.085,.035,.122),vapour);
    vec3 c=mix(dark,vec3(.213,.107,.235),exp(-y*7.));
    c+=vec3(.029,.087,.205)*vapour;
    c+=vec3(.75,.42,.32)*(.27+.68*west)*exp(-y*20.);
    c+=vec3(.31,.45,.72)*lane*(.48*mist+.7*pow(dust,3.))*smoothstep(.02,.17,y);
    c+=vec3(.21,.155,.23)*exp(-abs(band-.051)*31.)*mist*dust;
    c*=1.-.52*exp(-abs(band+.08*mist)*55.)*vapour;
    vec2 hill=normalize(d.xz+vec2(.00001));
    float near=.004+.036*cloud(hill*5.)+.007*n(hill*73.)+.003*n(hill*251.);
    float far=.019+.068*cloud(hill*3.4+5.)+.005*n(hill*89.);
    c=mix(c,vec3(.12,.116,.203)+.1*west,1.-smoothstep(far,far+.0018,y));
    c=mix(c,vec3(.042,.06,.111)+.029*exp(-y*64.),1.-smoothstep(near,near+.0018,y));
    if(d.y<.001){
     float tide=-min(0.,d.y);
     vec2 lake=hill/(tide+.008);
     float streak=n(vec2(lake.x*2.,length(lake)*6.));
     c=vec3(.025,.061,.106)+vec3(.31,.182,.261)*exp(-tide*23.)*(.14+.82*streak);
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
 const deck=new T.MeshStandardMaterial({color:0x76655a,roughness:.57,metalness:.07})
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
   outgoingLight*=.3+.26*exp(-spot*1.5);
   outgoingLight+=vec3(.34,.17,.073)*exp(-spot*2.)*(.5+.24*cos(p.y*2.));
   outgoingLight*=1.-.87*exp(-post*8.);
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
 const warm=new T.PointLight(0xffcf9c,6,5)
 warm.position.set(0,2.16,0);scene.add(warm)
 return {update(camera,ratio,orbit,up){
  sky.position.copy(camera.position)
  uniforms.pixel.value=ratio
  sky.rotation.y=.055+orbit*.14
  pts.rotation.x=.99*up
 },dispose(){dead=true;request.abort()}}
}

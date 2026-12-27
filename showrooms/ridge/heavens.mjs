// What there is to see from the ridge: a photographed sky, a real bay, and the sea between.
// The land across the water is Te Matuku Bay on Waiheke's south coast, and the channel behind it, painted from LINZ's measured surface and
// aerial photos as they look from here (light-tools/coast). Each point of it knows how far off it is, so near headlands slide across far ones
// as you walk. Metres; the sea is at -15.
export const SEA=-15,PAINTED=4.5
const FAR=[110,48000]
export const heavensGlsl=`
  uniform sampler2D skyDay,skyDusk,skyDayLight,skyDuskLight,coastDay,coastDusk,coastShape; uniform vec2 coastMost; uniform float twilight;
  vec2 skyAt_(vec3 d){float e=degrees(asin(clamp(d.y,0.,1.)));return vec2(.5-atan(d.x,d.z)/6.2831853,1.-(e<45.?e/45.*.8:.8+(e-45.)/45.*.2));}
  // sharp: 1 for the sky itself, less for a blurred reflection of it
  vec3 skyIn(vec3 d,float sharp){
   vec2 at=skyAt_(d);vec3 a=vec3(0.),b=vec3(0.);
   if(twilight<1.){a=textureLod(skyDayLight,at,0.).rgb;if(sharp>0.)a*=exp2((textureLod(skyDay,at,0.).rgb-.5)*5.*sharp);}
   if(twilight>0.){b=textureLod(skyDuskLight,at,0.).rgb;if(sharp>0.)b*=exp2((textureLod(skyDusk,at,0.).rgb-.5)*5.*sharp);}
   return mix(a,b,twilight);
  }
  vec2 coastAt(vec3 d){
   float back=step(d.z,0.),phi=back>.5?atan(-d.x,-d.z):atan(d.x,d.z),e=degrees(atan(d.y,length(d.xz)));
   return vec2(.5-phi/3.14159265,(clamp((7.6-e)/16.4,.002,.998)+back)*.5);
  }
  // The land seen from c along d. rgb: how it looks through that much air. a: how much of it there is. far: metres.
  vec4 landIn(vec3 c,vec3 d,float lod,out float far){
   vec3 o=c-vec3(0.,${PAINTED},0.),r=d;float od=dot(o.xz,normalize(d.xz+1e-6)),oo=dot(o.xz,o.xz),k=length(d.xz)+1e-5;vec2 at=coastAt(r);
   far=1.;
   for(int i=0;i<3;i++){
    far=${FAR[0]}.*exp(textureLod(coastShape,at,min(lod+1.,3.)).g*${Math.log(FAR[1]/FAR[0]).toFixed(6)});
    float t=-od+sqrt(max(1.,od*od-oo+far*far));r=o+d*(t/k);at=coastAt(r);
   }
   float a=textureLod(coastShape,at,lod).r;
   if(e_out(r))a=0.;
   vec3 x=vec3(0.),y=vec3(0.);
   if(a>0.){if(twilight<1.)x=pow(textureLod(coastDay,at,lod).rgb,vec3(2.2))*coastMost.x;if(twilight>0.)y=pow(textureLod(coastDusk,at,lod).rgb,vec3(2.2))*coastMost.y;}
   float air=exp(-far/mix(24000.,19000.,twilight));vec3 h=normalize(vec3(d.x,length(d.xz)*.035,d.z));
   return vec4(mix(skyIn(h,0.),mix(x,y,twilight),air),a);
  }
`.replace('  // The land seen from c along d.','  bool e_out(vec3 r){float e=degrees(atan(r.y,length(r.xz)));return e>7.55||e<-8.75;}\n  // The land seen from c along d.')
// The colour of the two suns and how strong they are, as the light in the house was made with.
export const SUNS={day:{at:[18,21,27],color:0xfff0d6,power:4.7},dusk:{at:[18,2,27],color:0xffb682,power:1.16}}

export function heavens({T,renderer,low,dusk}){
 const base=new URL('./light/',import.meta.url).href,KEY='?v=2',grey=(r=.3,g=.4,b=.5)=>{const t=new T.DataTexture(new Uint8Array([r*255,g*255,b*255,255]),1,1);t.needsUpdate=true;return t}
 const u={skyDay:{value:grey(.5,.5,.5)},skyDusk:{value:grey(.5,.5,.5)},skyDayLight:{value:grey()},skyDuskLight:{value:grey(.2,.2,.25)},coastDay:{value:grey(0,0,0)},coastDusk:{value:grey(0,0,0)},coastShape:{value:grey(0,.5,0)},coastMost:{value:new T.Vector2(1,1)},twilight:{value:+dusk}}
 const picture=async(n,mips,two)=>{const L=new T.TextureLoader(),t=await L.loadAsync(base+n+'.avif'+KEY).catch(()=>L.loadAsync(base+n+'.webp'+KEY));if(two)t.format=T.RGFormat;t.colorSpace=T.NoColorSpace;t.flipY=false;t.wrapS=mips?T.ClampToEdgeWrapping:T.RepeatWrapping;t.generateMipmaps=!!mips;t.magFilter=T.LinearFilter;t.minFilter=mips?T.LinearMipmapLinearFilter:T.LinearFilter;renderer.initTexture(t);return t}
 const light=async n=>{
  const r=await fetch(base+'sky-'+n+'.bin'+KEY);if(!r.ok)throw Error('sky-'+n);const q=new Uint16Array(await r.arrayBuffer()),o=new Uint16Array(128*32*4)
  for(let i=0;i<4096;i++){for(let k=0;k<3;k++)o[4*i+k]=T.DataUtils.toHalfFloat((q[3*i+k]/65535)**2*8);o[4*i+3]=15360}
  const t=new T.DataTexture(o,128,32,T.RGBAFormat,T.HalfFloatType);t.wrapS=T.RepeatWrapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t
 }
 const had={},hour=n=>had[n]??=Promise.all([picture('sky-'+n),light(n),picture('coast-'+n,true)])
 const mood=async d=>{const n=d?'dusk':'day',N=d?'Dusk':'Day',[a,b,c]=await hour(n);u['sky'+N].value=a;u[`sky${N}Light`].value=b;u['coast'+N].value=c}
 // On a phone only one hour is held at a time.
 const only=d=>{const n=d?'day':'dusk',N=d?'Day':'Dusk';had[n]?.then(all=>{for(const k of ['sky'+N,`sky${N}Light`,'coast'+N])u[k].value=grey(0,0,0);for(const t of all)t.dispose()});delete had[n]}
 const ready=Promise.all([mood(dusk),picture('coast-shape',true,true).then(t=>{u.coastShape.value=t}),fetch(base+'coast.json'+KEY).then(r=>r.json()).then(m=>u.coastMost.value.set(...m.most))])
 // The sky as a rough mirror sees it, for metal and glass and leaves.
 let maker=null,kept=null
 const room=new T.Scene(),dome=new T.Mesh(new T.SphereGeometry(50,48,24),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 w;'+heavensGlsl+`void main(){vec3 d=normalize(w);float f;vec4 l=landIn(vec3(0.,${PAINTED},0.),d,2.,f);vec3 c=d.y>0.?skyIn(d,.8):mix(vec3(.05,.085,.075),vec3(.022,.034,.034),twilight)*(1.+d.y*.4);gl_FragColor=vec4(mix(c,l.rgb,l.a),1.);}`}))
 room.add(dome)
 function mirror(){maker??=new T.PMREMGenerator(renderer);const was=renderer.toneMapping;const r=maker.fromScene(room,0,.1,100);renderer.toneMapping=was;kept?.dispose();kept=r;return r.texture}
 return {u,mood,only,ready,mirror,dispose(){for(const k in u)u[k].value?.dispose?.();kept?.dispose();maker?.dispose();dome.geometry.dispose();dome.material.dispose()}}
}

// The underside of the sea, for the dive between the boat and the house. It has its own small WebGL canvas, laid over the
// WebGPU one, and the reef is drawn into the same place.
import * as T from 'three'
function grain(){
 const n=256,bytes=new Uint8Array(n*n*4);let s=7;const rand=()=>(s=(s*16807)%2147483647)/2147483647
 for(let i=0;i<bytes.length;i++)bytes[i]=rand()*255
 const t=new T.DataTexture(bytes,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
export function tide(canvas,low){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false}),tex=grain(),layer=new T.Scene(),screen=new T.Camera()
 renderer.setClearColor(0,0)
 const light={grain:{value:tex},time:{value:0},drift:{value:0},amount:{value:0},aspect:{value:1}}
 const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,uniforms:light,
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 st;
   uniform sampler2D grain;
   uniform float time,drift,amount,aspect;
   vec4 noiseAt(vec2 p){return texture2D(grain,p/256.);}
   void main(){
    vec2 uv=vec2((st.x-.385)*aspect,1.-st.y);
    float y=uv.y+.085;
    vec2 surface=vec2(uv.x*8.,2.7)/(y+.11);
    vec2 swell=noiseAt(surface*.5-time*.21).rg-.5;
    vec2 wave=noiseAt(surface+swell+time*.27).rg-.5;
    float ridges=noiseAt(surface*2.7+wave*3.+time*.15).r;
    float fold=abs(wave.x+swell.y*.56+.35*(ridges-.5));
    float glint=exp(-fold*26.)+.42*smoothstep(.48,.96,ridges);
    float angle=(uv.x+.04*drift)/(y+.22);
    float shafts=noiseAt(vec2(angle*24.+.2*time,.7*time)).x*.6+
                 noiseAt(vec2(angle*90.-.5*time,.55*time)).y*.4;
    float sun=exp(-3.1*abs(angle)-y*2.8);
    float beam=shafts*shafts*1.94;
    float falloff=exp(-abs(angle)*1.22-y*1.08);
    float rim=abs(st.x-.5)*1.82;
    vec3 c=mix(vec3(.009,.014,.073),vec3(.002,.362,.51),exp(-y*3.9));
    c+=vec3(.038,.59,.67)*beam*falloff;
    c+=vec3(.55,.85,.78)*(sun*1.18+glint*(.12+.65*sun)*exp(-y*y*9.));
    c=mix(c,vec3(.041,.021,.107),.58*rim*rim+.16*smoothstep(.55,.95,y));
    // Bands of light roll below the surface and thin to glowing threads.
    vec2 field=vec2(uv.x+.18*drift,y-.59);
    vec2 tide=noiseAt(vec2(field.x*3.-time*.27,field.y*4.+time*.17)).rg-.5;
    float ribbon=field.y+.14*sin(4.*field.x-time*.36)+.071*tide.x;
    float trail=field.y-.14*cos(field.x*3.+time*.48)+.04*tide.y-.13;
    vec2 bloom=exp(-abs(vec2(ribbon,trail))*vec2(14.,18.));
    c+=(vec3(.0,.43,.406)*bloom.x+vec3(.071,.204,.44)*bloom.y)*(.62+.81*tide.x);
    vec2 p=uv*83.+vec2(time*.12,drift*6.+time*.85);
    vec4 seed=noiseAt(floor(p)+.5);
    vec2 d=fract(p)-.22-.56*seed.rg;
    c+=vec3(.5,.87,1.)*smoothstep(.8,.99,seed.b)*exp(-dot(d,d)*190.);
    c*=vec3(.76,.82,.915)*(1.-.38*smoothstep(.19,.74,y));
    c+=vec3(.009,.014,.038);
    gl_FragColor=vec4(c,amount);
   }`
 }))
 veil.frustumCulled=false;layer.add(veil)
 let size=''
 return {renderer,canvas,
  fit(w,h,quality=1){
   const dpr=Math.min(devicePixelRatio*quality,low?2.2:2,Math.sqrt((low?1500000:5200000)/(w*h))),key=[w,h,dpr].join()
   if(key!==size){renderer.setDrawingBufferSize(w,h,dpr);size=key}
  },
  surface(target,time,amount,drift,aspect){
   light.time.value=time;light.amount.value=amount;light.drift.value=drift;light.aspect.value=aspect
   const clear=target.autoClear;if(target!==renderer||target.getRenderTarget())target.autoClear=false
   try{target.render(layer,screen)}finally{target.autoClear=clear}
  }}
}

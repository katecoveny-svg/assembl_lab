import {sharpness,webglWork} from '../../shared/sharp/sharp.mjs?v=1';
/* Mammograms, year on year: the real 3D scan, drawn as light through tissue.
   Every bright strand is a measured value from the author's own 3D mammogram slices (body/*.webp: 40 depths, 288 x 768,
   built by scripts/mammogram-body.py). The slices are taken with the breast held flat; the outline is the scan's own and
   the depth is rounded in towards the skin, which is the one thing here that is drawn rather than measured.
   Plain WebGL2, no library: one ray per pixel through a 3D texture, refined over the next frames whenever it holds still. */
const VS=`#version 300 es
in vec2 a;out vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}`;
const FS=`#version 300 es
precision highp float;precision highp sampler3D;
in vec2 q;out vec4 o;
uniform sampler3D vA,vB;uniform sampler2D tA,tB;uniform float mixY,asp,tanF,seed,cut,cutOn,lit,dim,steps;
uniform vec3 eye;uniform mat3 rot;uniform vec2 shift;uniform vec4 mk[12];uniform vec3 mc[12];uniform int nm;uniform vec3 Lk;
const float X=.75,Z=.27;
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 U(vec3 p){return vec2(p.x/X,.5-.5*p.y);}
float thick(vec2 u){float a=texture(tA,u).r;return mixY<=0.?a:mix(a,texture(tB,u).r,mixY);}
float vol(vec3 c,float l){float a=textureLod(vA,c,l).r;return mixY<=0.?a:mix(a,textureLod(vB,c,l).r,mixY);}
float topFade(vec3 p){return smoothstep(1.,.62,p.y)*pow(smoothstep(0.,.24,p.x),1.4);}
vec3 studio(vec3 d){ // what the wet skin reflects: a tall soft box, a low rose bounce, a dark room
  float a=smoothstep(.30,.0,abs(d.x+.62))*smoothstep(-.5,.1,d.y)*step(-.3,d.z);
  float b=smoothstep(.16,.0,abs(d.x-.80))*smoothstep(-.8,-.2,d.y);
  return vec3(1.,.95,.92)*a*1.5+vec3(1.,.62,.66)*b*.8+vec3(.05,.022,.034);}
void main(){
  vec2 s=(q+shift)*vec2(asp,1.)*tanF;vec3 rd=normalize(rot*vec3(s,-1.)),ro=eye;
  // room: a plum backdrop with one soft pool of light
  vec2 bq=q*vec2(min(asp,1.6),1.);float g=exp(-dot(bq-vec2(.42,.1),bq-vec2(.42,.1))*1.5);
  vec3 bg=mix(vec3(.0085,.004,.0085),vec3(.034,.013,.026),g);
  vec3 lo=vec3(0.,-1.,-Z),hi=vec3(X,1.,Z),iv=1./rd,a=(lo-ro)*iv,b=(hi-ro)*iv,mn=min(a,b),mx=max(a,b);
  float t0=max(max(mn.x,mn.y),mn.z),t1=min(min(mx.x,mx.y),mx.z);
  if(t1<=max(t0,0.)){o=vec4(bg,1.);return;}t0=max(t0,0.);
  float h=1.75/steps,t=t0+h*hash(gl_FragCoord.xy+seed*vec2(5.588,3.17));
  vec3 L=normalize(Lk),K=normalize(rot*vec3(-.5,.75,.6)),col=vec3(0.);float T=1.,sgn=ro.z>=0.?1.:-1.;bool in0=false;float cutDone=0.;
  for(int i=0;i<300;i++){
    if(t>t1||T<.012)break;vec3 p=ro+rd*t;vec2 u=U(p);float th=thick(u)*Z,f=th-abs(p.z);
    if(f<=0.||th<.004){t+=max(h,min(-f*.55,.05));if(in0&&f<-.004){in0=false;}continue;}
    float w=p.z/th,fade=topFade(p);
    if(!in0){in0=true; // skin
      for(int k=0;k<4;k++){vec3 m=p-rd*h*.25;if(thick(U(m))*Z-abs(m.z)<=0.)break;p=m;}
      vec2 e=vec2(1./64.,1./170.);u=U(p);
      vec3 n=normalize(vec3(-(thick(u+vec2(e.x,0.))-thick(u-vec2(e.x,0.)))*Z/(2.*e.x*X),(thick(u+vec2(0.,e.y))-thick(u-vec2(0.,e.y)))*Z/(4.*e.y),sign(p.z)));
      if(p.x<.004)n=vec3(-1.,0.,0.);
      float nv=clamp(-dot(n,rd),0.,1.),fr=pow(1.-nv,4.);vec3 r=transpose(rot)*reflect(rd,n);
      float skinT=(p.x<.004)?0.:1.;
      col+=T*fade*skinT*(studio(r)*(.04+.9*fr)+vec3(1.,.72,.70)*pow(1.-nv,2.6)*.34*(.35+.65*max(dot(n,K),0.)));
      T*=1.-.05*skinT;}
    if(cutOn>0.){float side=w*sgn; // the open face: this is the slice itself
      if(side>cut){t+=h;continue;}
      if(cutDone<.5){cutDone=1.;float zc=cut*sgn;float dz=rd.z;vec3 pc=p;for(int k=0;k<5;k++){float tt=(zc*thick(U(pc))*Z-ro.z)/dz;pc=ro+rd*tt;}
        if(abs(pc.z)<=thick(U(pc))*Z+.002&&pc.x>0.&&pc.x<X){float d=vol(vec3(U(pc),.5+.5*zc),0.);d=smoothstep(.06,.92,d);
          vec3 fc=mix(vec3(.026,.010,.018),vec3(1.,.92,.89),pow(d,1.6))*.95;fc=mix(fc,fc*vec3(1.5,.86,.92)+vec3(.5,.10,.16)*pow(d,3.),lit*.5);
          for(int k=0;k<nm;k++){float r=length(pc.xy-mk[k].xy)/mk[k].w;fc+=mc[k]*(smoothstep(.10,.02,abs(r-1.))*1.5+exp(-r*r*1.8)*(.10+.75*d)+exp(-abs(r-1.)*7.)*.22);}
          col+=T*fc*topFade(pc)*.94*cutOn;T*=1.-.94*cutOn*smoothstep(0.,.20,pc.x)*smoothstep(1.,.80,pc.y);}}}
    float d=vol(vec3(u,.5+.5*w),0.);
    float ds=smoothstep(.42,.98,d),fat=smoothstep(.02,.3,d);
    float ext=(.5*fat+.5+ds*ds*15.)*fade;
    // light that reaches this point through the tissue around it
    float sh=0.,st=.035;vec3 lp=p;for(int k=0;k<4;k++){lp+=L*st;vec2 lu=U(lp);float lt=thick(lu)*Z;if(abs(lp.z)>lt)break;float ld=textureLod(vA,vec3(lu,.5+.5*lp.z/lt),1.5+float(k)*.6).r;sh+=(.8+5.*smoothstep(.36,.8,ld))*st;st*=1.7;}
    float tr=exp(-sh*1.25);
    vec3 alb=mix(vec3(.085,.028,.050),vec3(1.,.90,.86),smoothstep(.0,.5,ds));
    vec3 li=vec3(1.,.90,.84)*tr*2.1+vec3(.80,.42,.52)*.22+vec3(.35,.30,.42)*.10;
    vec3 em=alb*li;
    em+=lit*ds*ds*vec3(1.6,.50,.60)*1.4;
    em*=dim;
    float al=1.-exp(-ext*h);col+=T*em*al;T*=1.-al;t+=h;}
  o=vec4(col+bg*T,1.);}`;
const PS=`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D s;uniform float grain;uniform vec2 res;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=q*.5+.5;vec3 c=textureLod(s,u,0.).rgb;vec3 b=textureLod(s,u,3.).rgb*.4+textureLod(s,u,4.).rgb*.35+textureLod(s,u,5.5).rgb*.25;
  c+=max(b-.10,0.)*.34;c=aces(c*1.12);c=pow(c,vec3(1./2.2));float n=fract(sin(dot(gl_FragCoord.xy+grain,vec2(12.9898,78.233)))*43758.5453);
  o=vec4(c+(n-.5)*.014,1.);}`;
export async function createScan(canvas,{base='body/',low=false,onError}={}){
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:/[?&]still/.test(location.search)});if(!gl)throw new Error('no WebGL2');
  const hdr=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('OES_texture_float_linear');
  const prog=(f)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
    const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const k=gl.getActiveUniform(p,i).name;u[k.replace('[0]','')]=gl.getUniformLocation(p,k)}return{p,u}};
  const A=prog(FS),P=prog(PS);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const W=288,H=768,D=40,years={};
  const bits=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);const b=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});return b};
  const load=y=>years[y]??=(async()=>{const [im,tm]=await Promise.all([bits(base+y+'.webp'),bits(base+y+'-t.png')]);
    const c=document.createElement('canvas');c.width=W*8;c.height=H;const x=c.getContext('2d',{willReadFrequently:true}),v=new Uint8Array(W*H*D);
    for(let r=0;r<5;r++){x.drawImage(im,0,-r*H);const d=x.getImageData(0,0,W*8,H).data;for(let k=0;k<8;k++){const o=(r*8+k)*W*H;for(let j=0;j<H;j++)for(let i=0,s=(j*W*8+k*W)*4,q=o+j*W;i<W;i++,s+=4)v[q+i]=d[s]}await new Promise(f=>setTimeout(f))}
    im.close&&im.close();const g3=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,g3);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,W,H,D,0,gl.RED,gl.UNSIGNED_BYTE,v);gl.generateMipmap(gl.TEXTURE_3D);
    for(const [k,m] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_3D,k,m);
    const tw=tm.width,tc=document.createElement('canvas');tc.width=tw;tc.height=tm.height;const tx=tc.getContext('2d',{willReadFrequently:true});tx.drawImage(tm,0,0);const td=tx.getImageData(0,0,tw,tm.height).data,ta=new Uint8Array(tw*tm.height);for(let i=0;i<ta.length;i++)ta[i]=td[i*4];
    const t2=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t2);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,tw,tm.height,0,gl.RED,gl.UNSIGNED_BYTE,ta);for(const [k,m] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,m);
    const thick=(u,v)=>ta[Math.min(tm.height-1,Math.max(0,v*tm.height|0))*tw+Math.min(tw-1,Math.max(0,u*tw|0))]/255;
    const edge=v=>{const r=Math.min(tm.height-1,Math.max(0,v*tm.height|0))*tw;let i=tw-1;while(i>0&&ta[r+i]<8)i--;return i/tw};
    return{v:g3,t:t2,thick,edge}})().catch(e=>{delete years[y];throw e});
  const S={yaw:-.6,pitch:.05,dist:3.3,look:[.3,-.1,0],shift:[0,0],cut:1,cutOn:0,lit:0,dim:1,marks:[],a:null,b:null,mix:0,dirty:true};
  let first=true,tex=[],fb=[],tw=0,th=0,n=0,pr=0,acc=0,cnt=0,last=0,sig='',scale=low?.6:.8,rotM=null,eye=null;
  // A computer draws at the screen's own ratio and steps down only if the card cannot keep up (shared/sharp); a phone keeps its smaller buffer.
  const pace=low?null:sharpness({card:webglWork(gl)});
  const size=()=>{const dpr=Math.min(devicePixelRatio||1,2),cw=canvas.clientWidth,ch=canvas.clientHeight;if(pace){pace.limit(dpr);scale=pace.ratio/dpr}let w=Math.round(cw*dpr*scale),h=Math.round(ch*dpr*scale);const cap=low?9e5:5.3e6,m=Math.min(1,Math.sqrt(cap/(w*h)));w=Math.max(2,Math.round(w*m));h=Math.max(2,Math.round(h*m));
    if(w===tw&&h===th)return;tw=w;th=h;canvas.width=w;canvas.height=h;tex.forEach(t=>gl.deleteTexture(t));fb.forEach(f=>gl.deleteFramebuffer(f));tex=[];fb=[];
    for(let i=0;i<2;i++){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,hdr?gl.RGBA16F:gl.RGBA8,w,h);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);tex.push(t);fb.push(f)}n=0;first=true};
  const TAN=Math.tan(15*Math.PI/180);
  const camera=()=>{const cy=Math.cos(S.yaw),sy=Math.sin(S.yaw),cp=Math.cos(S.pitch),sp=Math.sin(S.pitch);const f=[sy*cp,sp,cy*cp],r=[cy,0,-sy],u=[-sy*sp,cp,-cy*sp];rotM=[...r,...u,...f];eye=[0,1,2].map(i=>S.look[i]+f[i]*S.dist)};
  const draw=(now)=>{if(!S.a)return false;camera();const dt=last?now-last:16;last=now;
    if(low&&dt<250){acc+=dt;cnt++}if(cnt>=40){const av=acc/cnt;acc=cnt=0;if(av>26&&scale>.5){scale=Math.max(.5,scale*.85)}else if(av<13&&scale<(low?.8:1)){scale=Math.min(low?.8:1,scale*1.08)}}
    const k=[S.yaw,S.pitch,S.dist,...S.look,...S.shift,S.cut,S.cutOn,S.lit,S.dim,S.mix,canvas.clientWidth,canvas.clientHeight].map(v=>v.toFixed(4)).join()+S.marks.length+(S.marks[0]?S.marks[0].w.toFixed(3):'');const still=k===sig&&!S.dirty;sig=k;S.dirty=false;if(!still)n=0;
    if(pace){if(still)pace.still(now);else pace.frame(now)}
    size();if(n>=90)return false;
    const w=still?1/(n+1):.45;n++;const src=pr,dst=1-pr;pr=dst;
    gl.viewport(0,0,tw,th);gl.useProgram(A.p);const u=A.u;gl.bindFramebuffer(gl.FRAMEBUFFER,fb[dst]);
    if(w<1&&!first){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb[src]);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb[dst]);gl.blitFramebuffer(0,0,tw,th,0,0,tw,th,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.enable(gl.BLEND);gl.blendColor(0,0,0,w);gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA)}else gl.disable(gl.BLEND);first=false;
    const B=S.b||S.a;[[gl.TEXTURE_3D,S.a.v],[gl.TEXTURE_3D,B.v],[gl.TEXTURE_2D,S.a.t],[gl.TEXTURE_2D,B.t]].forEach(([t,x],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(t,x)});
    gl.uniform1i(u.vA,0);gl.uniform1i(u.vB,1);gl.uniform1i(u.tA,2);gl.uniform1i(u.tB,3);gl.uniform1f(u.mixY,S.b?S.mix:0);gl.uniform1f(u.asp,canvas.clientWidth/canvas.clientHeight);gl.uniform1f(u.tanF,TAN);
    const j=still?n:Math.floor(now)%997;gl.uniform1f(u.seed,j%64);const jx=still?((n*.7548)%1-.5)*2/tw:0,jy=still?((n*.5698)%1-.5)*2/th:0;gl.uniform2f(u.shift,-S.shift[0]+jx,-S.shift[1]+jy);
    gl.uniform1f(u.cut,S.cut);gl.uniform1f(u.cutOn,S.cutOn);gl.uniform1f(u.lit,S.lit);gl.uniform1f(u.dim,S.dim);gl.uniform1f(u.steps,low?90:150);gl.uniform3fv(u.eye,eye);gl.uniformMatrix3fv(u.rot,false,rotM);
    // one lamp behind and above, held in the room while the scan turns
    const R=rotM,l=[-.62,.62,-.62];gl.uniform3f(u.Lk,...[0,1,2].map(i=>R[i]*l[0]+R[3+i]*l[1]+R[6+i]*l[2]));
    const mk=new Float32Array(48),mc=new Float32Array(36);S.marks.slice(0,12).forEach((m,i)=>{mk.set([...m.p,Math.max(.001,m.w)],i*4);mc.set(m.c,i*3)});gl.uniform4fv(u.mk,mk);gl.uniform3fv(u.mc,mc);gl.uniform1i(u.nm,Math.min(12,S.marks.length));
    pace?.begin();gl.drawArrays(gl.TRIANGLES,0,3);pace?.end();gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex[dst]);gl.generateMipmap(gl.TEXTURE_2D);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(P.p);gl.uniform1i(P.u.s,0);gl.uniform1f(P.u.grain,still?0:j%13);gl.drawArrays(gl.TRIANGLES,0,3);return true};

  const project=p=>{if(!rotM)camera();const d=[0,1,2].map(i=>p[i]-eye[i]),R=rotM,x=R[0]*d[0]+R[1]*d[1]+R[2]*d[2],y=R[3]*d[0]+R[4]*d[1]+R[5]*d[2],z=-(R[6]*d[0]+R[7]*d[1]+R[8]*d[2]),w=canvas.clientWidth,h=canvas.clientHeight;return{x:((x/z/TAN/(w/h)+S.shift[0])*.5+.5)*w,y:(.5-(y/z/TAN+S.shift[1])*.5)*h}};
  // a spot measured on a picture (u: chest wall to skin, v: top to bottom) placed inside the body
  const place=(yr,u,v,w=0)=>{const x=Math.min(.94,Math.max(.05,u))*yr.edge(v);return[x*.75,1-2*v,w*yr.thick(x,v)*.27]};
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onError&&onError()});
  return{S,load,draw,project,place,gl}}

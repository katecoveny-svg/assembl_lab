/* Original Assembl reef study. World-space perspective, software-rendered so no GPU is required. */
(() => {
'use strict';
const TAU=Math.PI*2, pi=Math.PI, min=Math.min, max=Math.max, sqrt=Math.sqrt, sin=Math.sin, cos=Math.cos;
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>max(a,min(b,x)), fract=x=>x-Math.floor(x);
const norm=(a,b,c)=>{const l=Math.hypot(a,b,c)||1;return [a/l,b/l,c/l]};
let seed=87531;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const range=(a,b)=>lerp(a,b,random());
const px=(fill)=>fill.join(',');
const head=document.querySelector('#reef'), ctx=head.getContext('2d',{alpha:false});
if(!ctx)return;
const frame=head.parentElement, play=document.querySelector('#play'),nd=document.querySelector('#sceneNote');
const slider=document.querySelector('#moment'),tm=document.querySelector('#timestamp'), status=document.querySelector('#status');
const buttons=[...document.querySelectorAll('[data-shot]')], q=new URLSearchParams(location.search);
const prefers=matchMedia('(prefers-reduced-motion: reduce)');
let playing=!prefers.matches&&!q.has('at'), shot=q.get('shot')==='canopy'?'canopy':'descent';
const at=Number(q.get('at'));let moment=Number.isFinite(at)?clamp(at,0,14):0;
let manualYaw=0,manualPitch=0,grab=null,inside=true,msec=0,raf=0,W=0,H=0,D=1;
const roots=[],rock=[],drifters=[],fish=[];
const bed=(x,z)=>-.25+sin(z*.36+x*.42)*.26+cos(x*.57-z*.31)*.2;
for(let i=0;i<78;i++){
 const z=range(3.1,39), x=(i%2?1:-1)*(range(2.2,10.1)+(z*.08)), h=range(1.45,5.85);
 roots.push([x,bed(x,z)-.18,z,h,range(.54,1.28),range(0,TAU),i]);
}
roots.push([-3.45,-.1,5.65,4.3,1.15,1.3,90],[3.4,-.1,6.5,5.3,1.4,4,91],[-4,-.1,8.4,5,1.26,5.2,92],[4.1,-.1,9.5,5.7,1.28,2.8,93]);
for(let i=0;i<105;i++){
 const z=range(3.1,45),x=(i%2?1:-1)*range(.3,16);
 const r=range(.21,1.28)*(abs(x)>3?1.16:.62);
 rock.push([x,bed(x,z),z,r,range(.34,1.1),range(.6,1.5),range(0,TAU),range(.75,1.34)]);
}
rock.push([-2.65,-.19,4.8,1.65,1.05,1.36,5.2,1.1],[3.26,-.32,5.8,1.68,1.35,1.19,2.6,.8],[-3.56,-.15,8.5,1.94,1.22,1.29,1.18,1.25]);
for(let i=0;i<180;i++)drifters.push([range(-16,16),range(.21,8),range(2,39),range(.2,1.15),range(0,TAU)]);
for(let i=0;i<67;i++)fish.push([range(0,TAU),range(-1.65,1.65),range(-1.2,1.35),range(-1.8,2.5),range(.37,.78),range(.67,1.26),range(0,TAU)]);
function abs(s){return Math.abs(s)}
function path(points,fill,stroke,width=1){if(points.some(x=>!x))return;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function line(points,stroke,width=1){if(points.some(x=>!x))return;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
function camera(t){
 const l=TAU*t/14, is=shot==='canopy', a=(is?-.19:.06)+manualYaw+sin(l)*.14, b=(is?.225:-.11)+manualPitch+cos(l)*.09;
 const x=(is?1.85:-.28)+sin(l)*.62,y=(is?1.45:2.2)+cos(l)*.18,z=(is?1.55:.24)+sin(l*.5)**2*(is?1.16:1.0);
 const f=[sin(a)*cos(b),sin(b),cos(a)*cos(b)], right=[cos(a),0,-sin(a)],up=[-sin(a)*sin(b),cos(b),-cos(a)*sin(b)];
 const focal=min(W*.82,H*1.10);
 return (X,Y,Z)=>{
  X-=x;Y-=y;Z-=z;
  const d=X*f[0]+Y*f[1]+Z*f[2];if(d<.19)return null;
  const s=focal/d, u=X*right[0]+Z*right[2],v=X*up[0]+Y*up[1]+Z*up[2];
  return [W*.52+u*s,H*.47-v*s,d,s];
 };
}
function haze(c,d,boost=1){const t=clamp(1-Math.exp(-max(d-1,0)*.065),0,.96);return 'rgb('+px(c.map((x,i)=>Math.round(lerp(x*boost,[34,100,111][i],t))))+')'}
function ribbon(P,X,Y,Z,dx,dz,L,width,theta,t,far){
 const left=[],right=[],mid=[];
 for(let i=0;i<=9;i++){
  const s=i/9,w=width*.5*sin(pi*s)**.64*(1+.21*sin(s*38+theta)), arc=sin(s*pi*.86),hinge=sin(t*1.57+theta+s*6)*s*width*1.13;
  const x=X+dx*L*s-dz*hinge,z=Z+dz*L*s+dx*hinge,y=Y+L*(.16*arc-.3*s*s)+w*.26*sin(s*12+theta);
  left.push(P(x-dz*w,y+w*.24*cos(theta+s*7),z+dx*w));right.push(P(x+dz*w,y-w*.38*cos(theta+s*7),z-dx*w));mid.push(P(x,y,z));
 }
 if([...mid,...left,...right].some(x=>!x))return;
 const a=mid[0],b=mid[6],d=a[2], bright=.79+sin(theta)*.18;
 const g=ctx.createLinearGradient(a[0],a[1],b[0]+.1,b[1]+.1);
 g.addColorStop(0,haze([89,57,25],d,bright));g.addColorStop(.30,haze([139,91,40],d,bright));g.addColorStop(.8,haze([194,130,52],d,bright));g.addColorStop(1,haze([123,94,38],d,bright));
 path(left.concat(right.reverse()),g,far?null:haze([202,150,87],d,.72),far?0:.55);
 if(!far){line(mid,haze([193,129,61],d,.85),.62);for(let i=2;i<8;i+=2){line([left[i],mid[i-1],right[9-i]],haze([137,94,53],d,1.11),.38)}}
}
function kelp(P,k,t){
 const [x,y,z,H,w,ph,i]=k;
 function stem(u){const a=u*u,fl=sin(t*1.1+ph+u*3),b=cos(t*.62+ph+u*5);return [x+a*(.75+.67*fl),y+H*u-.29*a,z+a*(.33+.56*b)]}
 const pts=Array.from({length:12},(_,j)=>P(...stem(j/11)));if(pts.some(s=>!s))return;
 const depth=pts[0][2], far=depth>12, total=far?6:11;
 for(let j=1;j<=total;j++){
  const u=j/(total+1), [X,Y,Z]=stem(u),th=ph+j*2.34+sin(t*1.2+j*.56+ph)*.4;
  const L=w*(.35+sin(u*pi)*.99)*(.72+.28*sin(j*87+i)+.19*cos(j*9));
  ribbon(P,X,Y,Z,cos(th),sin(th),L,max(.06,L*.31),th+ph*.4,t,far);
 }
 line(pts,haze([96,69,33],depth,.93),min(2.6,max(.55,pts[0][3]*.018)));
}
function rasterRock(P,r,t){
 const [X,Y,Z,R,h,wide,phase,shade]=r, out=[],mid=[],top=[];
 for(let i=0;i<7;i++){
  const a=i*TAU/7+phase,si=sin(a),co=cos(a),j=.80+.2*sin(i*32+phase);
  out.push(P(X+si*R*j,Y,Z+co*R*wide*j));mid.push(P(X+si*R*.82*j,Y+R*h*(.38+.15*sin(i*8+phase)),Z+co*R*wide*j*.87));top.push(P(X+(si*.42+.1)*R,Y+R*h*(.71+.20*cos(i*5+phase)),Z+(co*.32-.04)*R*wide));
 }
 if([...out,...mid,...top].some(x=>!x))return;
 const b=out[0][2], ids=[0,1,2,3,4,5,6].sort((i,j)=>mid[j][2]-mid[i][2]);
 for(const j of ids){
  const e=(j+1)%7,n=.9+.27*cos(j*.938+phase),caust=(.14*sin(t*1.4+j*1.22+Z)+.12*sin(t+j*.96+X));
  const g=ctx.createLinearGradient(mid[j][0],mid[j][1],out[e][0]+.01,out[e][1]+.01);
  g.addColorStop(0,haze([53,63,51],b,n*shade));g.addColorStop(.65,haze([29,43,35],b,n*shade));g.addColorStop(1,haze([26,47,43],b,n*shade));
  path([out[j],out[e],mid[e],mid[j]],g);
  const v=ctx.createLinearGradient(top[j][0],top[j][1],mid[e][0]+.01,mid[e][1]+.01);
  v.addColorStop(0,haze([80,94,71],b,(n+caust)*shade));v.addColorStop(.53,haze([51,62,47],b,n*shade));v.addColorStop(1,haze([49,65,57],b,n*shade));
  path([mid[j],mid[e],top[e],top[j]],v);
  if(b<14)for(let k=0;k<(b<8?26:12);k++){const a=fract(sin(k*81.5+phase+j*3.14)*19.318),z=fract(sin(k*9.21+phase+j*7)*88.71),u=lerp(lerp(top[j][0],top[e][0],a),lerp(mid[j][0],mid[e][0],a),z),v=lerp(lerp(top[j][1],top[e][1],a),lerp(mid[j][1],mid[e][1],a),z);ctx.fillStyle=k%7===0?'#b4946474':k%2?'#a7ad7a35':'#062c2759';ctx.fillRect(u,v,.65+2*a,.55+1.4*z)}
 }
 path(top,haze([77,82,55],b,shade*(1+.19*sin(t+X*Z))));
 if(b<10){for(let j=0;j<35;j++){const u=fract(sin(j*18.1+phase)*49285),v=fract(sin(j*81.43+phase)*28531),a=top[j%7],f=top[(j+1)%7],q=mid[j%7],cx=lerp(lerp(a[0],f[0],u),q[0],v*.88),cy=lerp(lerp(a[1],f[1],u),q[1],v*.88);
 ctx.fillStyle=j%6===0?'#8f805965':j%2?'#9ba96931':'#10252656';ctx.fillRect(cx,cy,min(3,max(1,a[3]*.011)),1.15)}}
}
function scales(L,d,ph){
 if(L<26)return;
 for(let i=0;i<22;i++){const x=-.25+(i%8)*.068,y=(i%3-1)*.087+.012*sin(i*5);
 ctx.fillStyle=i%4===0?'#afdae38a':'#a7c5be55';
 ctx.beginPath();ctx.ellipse(x,y, .012,.007,-.3,0,TAU);ctx.fill()}
}
function swim(P,f,t){
 const [p,x,y,z,size,rate,ph]=f, a=t*TAU/14+p, main=t*TAU/14;
 const X=1.3+sin(main)*2.82+sin(a)*x*1.36+sin(a*.54)*z*.38;
 const Y=2.30+.53*sin(main*.51)+y*.56+.19*sin(a*1.07+ph);
 const Z=8.95+cos(main)*1.91+z*.93+cos(a)*x*.92;const A=P(X,Y,Z),
 next=P(X+.35*cos(main)+.18*cos(a)*x,Y+.042*cos(main*.51)+.05*cos(a*1.07+ph),Z-.21*sin(main)-.12*sin(a)*x);
 if(!A||!next)return null;return {A,next,ph,rate,size};
}
function rasterFish(f,t){
 const {A,next,ph,rate,size}=f,D=A[2], L=A[3]*size, sa=next[0]-A[0],dir=sa<0?-1:1,bend=sin(t*7.8*rate+ph),side=.39+.61*clamp(abs(sa)/(A[3]*.24));
 if(L<2.7||A[0]<-L||A[0]>W+L||A[1]<-L||A[1]>H+L)return;
 ctx.save();ctx.translate(A[0],A[1]);ctx.rotate(dir*Math.atan2(next[1]-A[1],max(.08,abs(sa)))*.55);ctx.scale(dir*L*side,L);
 let g=ctx.createLinearGradient(0,-.23,0,.19);
 g.addColorStop(0,haze([154,115,98],D));g.addColorStop(.24,haze([150,147,135],D));g.addColorStop(.52,haze([217,194,167],D,1.01+.12*bend));g.addColorStop(.83,haze([156,175,168],D));g.addColorStop(1,haze([91,136,135],D));
 ctx.beginPath();ctx.moveTo(.51,-.015);ctx.bezierCurveTo(.43,-.09,.30,-.145,.18,-.166);ctx.bezierCurveTo(-.025,-.23,-.18,-.15,-.39,-.048);
 ctx.bezierCurveTo(-.44,-.016,-.45,.002,-.41,.023);ctx.bezierCurveTo(-.17,.125,.114,.177,.31,.091);ctx.quadraticCurveTo(.47,.059,.51,-.015);ctx.fillStyle=g;ctx.fill();
 ctx.beginPath();ctx.moveTo(-.38,-.032);ctx.quadraticCurveTo(-.46,-.045,-.57-bend*.068,-.175);ctx.quadraticCurveTo(-.59-bend*.07,-.07,-.55-bend*.074,.004);ctx.quadraticCurveTo(-.62-bend*.07,.16,-.62-bend*.04,.206);ctx.quadraticCurveTo(-.50,.072,-.38,.027);ctx.closePath();ctx.fillStyle=haze([133,117,101],D,.89);ctx.fill();
 ctx.beginPath();ctx.moveTo(.17,-.155);for(let i=0;i<8;i++){const x=.16-i*.051;ctx.quadraticCurveTo(x,-.23+.09*i/8,x-.025,-.177+.032*i/8)}ctx.lineTo(-.20,-.106);ctx.closePath();ctx.fillStyle=haze([155,113,107],D,.9);ctx.fill();
 ctx.beginPath();ctx.moveTo(.11,.049);ctx.quadraticCurveTo(-.04,.16,-.22,.13+.04*bend);ctx.quadraticCurveTo(-.08,.056,.11,.049);ctx.fillStyle=haze([133,123,108],D);ctx.fill();
 if(L>8){ctx.beginPath();ctx.ellipse(.329,-.081,.027,.029,-.16,0,TAU);ctx.fillStyle=haze([35,40,33],D,.9);ctx.fill();ctx.beginPath();ctx.arc(.337,-.091,.0075,0,TAU);ctx.fillStyle='#d5e8d8';ctx.fill()}
 if(L>15){ctx.beginPath();ctx.moveTo(.20,-.142);ctx.quadraticCurveTo(.31,-.034,.22,.085);ctx.strokeStyle=haze([130,101,97],D);ctx.lineWidth=.011;ctx.stroke();scales(L,D,ph)}
 ctx.restore();
}
function backdrop(P,t){
 const g=ctx.createLinearGradient(0,0,0,H);
 g.addColorStop(0,'#1a4e56');g.addColorStop(.22,'#397e81');g.addColorStop(.59,'#2b6971');g.addColorStop(.87,'#183e42');g.addColorStop(1,'#112d2c');
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 const gl=ctx.createRadialGradient(W*.66,H*.03,0,W*.66,H*.08,W*.68);gl.addColorStop(0,'#9dc4ab95');gl.addColorStop(.41,'#7bbeb73f');gl.addColorStop(1,'#33526b00');ctx.fillStyle=gl;ctx.fillRect(0,0,W,H);
 // Underside of the water: real perspective plane, not a screen scroll.
 for(let j=0;j<24;j++){
  const z=3.5+j*1.42,curve=[];
  for(let k=0;k<18;k++){const x=-24+k*2.88, y=5.38+.083*sin(x*1.4+z*.7+t*1.62)+.066*cos(x*.77-z*.52+t);curve.push(P(x,y,z))}
  line(curve,'rgba(175,215,186,'+(.014+(j%5)*.009)+')',max(.45,2.75-j*.07));
 }
 // Gravel channel, with overlapping caustic nets softened by water depth.
 for(let j=30;j>=0;j--){
  const z=3.3+j*1.42,d=z+1.47;
  const band=[P(-55,-.33,z),P(55,-.33,z),P(58,-.33,d),P(-58,-.33,d)];
  path(band,haze([48,54,39],z,.66+.16*sin(z*.77)));
 }
 for(let j=0;j<49;j++){
  const z=4+j*.54;
  for(let k=-14;k<14;k++){
   const x=k*.72+.22*sin(j*12.1),fx=x+.52+.22*cos(j*3.1+k*9.05+t*.28),zz=z+.44+.28*cos(t*.24+k*27+j*5.2);const v=W*.0006;
   const s=P(x,-.318,z),t0=P(x+.17+.13*sin(t+j),-.317,z+.31),p=P(fx,-.318,zz);
   if(s&&p&&s[0]+p[0]>-20&&s[0]+p[0]<W*2+20)line([s,t0,p],'rgba(154,188,132,'+((.07+.08*sin(j*k*21+t+j*.3)**2)*(1-clamp(z/29)))+')',max(.6,min(1.37,v+.51)));
  }
 }
}
function raywash(t){
 ctx.save();ctx.globalCompositeOperation='screen';
 for(let i=0;i<12;i++){
  const a=W*(.35+i*.031+sin(t*.7+i)*.016),top=-H*.2,b=a+W*(.21+i*.027),end=H*(.82+sin(i)*.34);
  const alpha=.048+.048*sin(i*5.29+t*.38)**2;
  const g=ctx.createLinearGradient(a-W*.055,H*.24,a+W*.12,H*.20), hot=alpha*1.50;
  g.addColorStop(0,'#c8e6c100');g.addColorStop(.46,'rgba(181,220,180,'+(alpha*.35)+')');g.addColorStop(.62,'rgba(193,229,191,'+hot+')');g.addColorStop(.79,'rgba(176,210,170,'+(alpha*.51)+')');g.addColorStop(1,'#8ec9c100');
  path([[a-W*.053,top],[a+W*.049,top],[b+W*.104,end],[b-W*.13,end]],g);
 }
 ctx.restore();
}
function grain(P,t){
 for(const [x,y,z,b,ph] of drifters){
  const p=P(x+sin(t*.48+ph)*.46,y+.24*cos(t*.47+ph),z+.22*sin(t+ph));
  if(!p||p[0]<0||p[0]>W||p[1]<0||p[1]>H)continue;
  const r=clamp(p[3]*.011*b,.32,2.2);
  ctx.beginPath();ctx.fillStyle='rgba(202,222,180,'+clamp(.06+(.60+sin(ph+t*1.3)*.29)*(1-p[2]/48),.07,.46)+')';ctx.arc(p[0],p[1],r,0,TAU);ctx.fill();
 }
 const v=ctx.createRadialGradient(W*.54,H*.43,min(W,H)*.3,W*.54,H*.43,max(W,H)*.72);
 v.addColorStop(0,'#061e2400');v.addColorStop(1,'#061719a9');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
}
function render(t){
 if(!W||!H)return;const P=camera(t);
 backdrop(P,t);
 const order=[];
 for(const k of roots){const c=P(k[0],k[1]+k[3]*.40,k[2]);if(c&&c[0]>-W*.47&&c[0]<W*1.47)order.push([c[2],0,k])}
 for(const k of rock){const c=P(k[0],k[1],k[2]);if(c&&c[0]>-W*.33&&c[0]<W*1.33)order.push([c[2],1,k])}
 for(const f of fish){const e=swim(P,f,t);if(e)order.push([e.A[2],2,e])}
 order.sort((a,b)=>b[0]-a[0]);
 for(const [depth,i,o] of order){if(i===0)kelp(P,o,t);if(i===1)rasterRock(P,o,t);if(i===2)rasterFish(o,t)}
 raywash(t);grain(P,t);
}
function title(){
 const text='0:'+String(Math.floor(moment)).padStart(2,'0');tm.value=text;slider.value=moment;slider.setAttribute('aria-valuetext',text);
 play.textContent=playing?'Pause drift':'Play drift';play.setAttribute('aria-pressed',String(!playing));
 nd.textContent='Original illustration · not a dive map'+(playing?'':' · paused');
 for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.shot===shot));
}
function resize(){
 W=frame.clientWidth;H=frame.clientHeight;D=min(devicePixelRatio||1,W<720?1.3:1.5,Math.max(1,1700/W));
 head.width=Math.floor(W*D);head.height=Math.floor(H*D);ctx.setTransform(D,0,0,D,0,0);render(moment);
}
function tick(ts){
 if(!playing||!inside||document.hidden){raf=0;msec=0;return;}
 if(msec&&ts-msec<30){raf=requestAnimationFrame(tick);return}
 const dt=msec?min(.08,(ts-msec)/1000):0;msec=ts;
 moment=(moment+dt)%14;title();render(moment);raf=requestAnimationFrame(tick);
}
function ensure(){title();render(moment);if(playing&&inside&&!raf&&!document.hidden)raf=requestAnimationFrame(tick)}
play.addEventListener('click',()=>{playing=!playing;ensure()});
slider.addEventListener('input',()=>{moment=+slider.value;playing=false;ensure()});
for(const b of buttons)b.addEventListener('click',()=>{shot=b.dataset.shot;manualPitch=manualYaw=0;ensure()});
head.addEventListener('pointerdown',e=>{grab=[e.clientX,e.clientY];head.setPointerCapture(e.pointerId)});
head.addEventListener('pointermove',e=>{if(!grab)return;manualYaw=clamp(manualYaw+(grab[0]-e.clientX)*.005,-.7,.65);manualPitch=clamp(manualPitch+(e.clientY-grab[1])*.0039,-.33,.38);grab=[e.clientX,e.clientY];if(!playing)render(moment)});
for(const e of ['pointercancel','pointerup','lostpointercapture'])head.addEventListener(e,()=>{grab=null});
document.querySelector('#link').addEventListener('click',async()=>{
 const u=new URL(location.href);u.searchParams.set('shot',shot);u.searchParams.set('at',moment.toFixed(2));u.hash='';
 try{await navigator.clipboard.writeText(u.href);status.textContent='Shot link copied.'}
 catch{status.replaceChildren();const field=document.createElement('input');field.value=u.href;field.readOnly=true;field.setAttribute('aria-label','Shot link');status.append(field);field.focus();field.select();}
});
document.addEventListener('visibilitychange',ensure);
prefers.addEventListener('change',e=>{if(e.matches){playing=false;ensure()}});
new ResizeObserver(resize).observe(frame);
if('IntersectionObserver' in window)new IntersectionObserver(e=>{inside=e[0].isIntersecting;ensure()}).observe(frame);
resize();ensure();
})();

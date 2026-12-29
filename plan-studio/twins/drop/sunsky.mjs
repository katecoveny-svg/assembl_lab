// sunsky.mjs  a window of sky with the sun in it, to take hold of: along for the hour, up and down for the time of year. Where the sun can be is where it
// really goes at this place: its heights come from high(hour, 'MM-DD'), in degrees. The clouds are photographs of real skies (Poly Haven, CC0).
const RAD=Math.PI/180,DAY=864e5,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,k)=>a+(b-a)*k,ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
/** how far round from noon the window goes, either way, in degrees; and how many steps there are from midsummer to midwinter */
export const SPAN=132,STEPS=12
const COL=2,COLS=Math.round(2*SPAN/COL)+1,MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December']
const two=n=>String(n).padStart(2,'0')

/** the half of the year with today in it, from one solstice to the other; when noon is on each day of it by the clock; and how high the sun is all over it */
export function calendar(high,today=new Date()){
 const m=today.getMonth(),d=today.getDate(),on=m<5||(m===5&&d<=21)||(m===11&&d>=21)?182:-183,from=Date.UTC(2025,11,21)
 const day=f=>{const t=new Date(from+Math.round(clamp(f/STEPS)*on)*DAY);return{md:two(t.getUTCMonth()+1)+'-'+two(t.getUTCDate()),day:t.getUTCDate(),month:MONTHS[t.getUTCMonth()]}}
 const noons=new Map(),noon=md=>{let n=noons.get(md);if(n===undefined){let a=10,b=15.4;for(let i=0;i<34;i++){const p=a+(b-a)*.38,q=a+(b-a)*.62;high(p,md)<high(q,md)?a=p:b=q}noons.set(md,n=(a+b)/2)}return n}
 const table=Array.from({length:STEPS+1},(_,j)=>{const{md}=day(j),n=noon(md);return Float32Array.from({length:COLS},(_,k)=>Math.sin(high(n+(k*COL-SPAN)/15,md)*RAD))})
 const row=(t,H)=>{const x=clamp((H+SPAN)/COL,0,COLS-1.001),k=Math.floor(x);return lerp(t[k],t[k+1],x-k)}
 /** the sine of the sun's height: H degrees round from noon, f steps along from midsummer */
 const up=(H,f)=>{const j=Math.min(STEPS-1,Math.floor(clamp(f,0,STEPS))),k=clamp(f,0,STEPS)-j;return lerp(row(table[j],H),row(table[j+1],H),k)}
 const falls=table[0][COLS>>1]>table[STEPS][COLS>>1]
 return{day,noon,up,falls,
  /** the time of year that the sun is this high at H; past either end of the year where it never is */
  year(H,u){const s=falls?1:-1,a=row(table[0],H),b=row(table[STEPS],H);if(s*(u-a)>=0)return-20*s*(u-a);if(s*(u-b)<=0)return STEPS+20*s*(b-u);for(let j=0;j<STEPS;j++){const p=row(table[j],H),q=row(table[j+1],H);if(s*(u-q)>=0)return j+clamp((p-u)/(p-q||1e-6))}return STEPS},
  /** how far round from noon the sun has come down to this height */
  side(f,alt=-7.4){const u=Math.sin(alt*RAD);let a=0,b=SPAN;for(let i=0;i<22;i++){const c=(a+b)/2;up(c,f)>u?a=c:b=c}return a}}
}
export const clock=h=>{const m=Math.round(h*12)*5,H=Math.floor(m/60)%24;return`${(H+11)%12+1}:${two(m%60)} ${H<12?'am':'pm'}`}

const files=['day','low','dusk']
/** root: where it goes. cal: a calendar. moved({h,md,f,H,alt},how) is told of every step, how being 'drag', 'fly' or 'set'. held(on): the sun is taken hold of, or let go */
export function sunSky(root,{cal:given,base='media/',moved=()=>{},held=()=>{},sound=()=>{},calm=false}){
 root.classList.add('sunsky');root.innerHTML=`<div class="sunsky__win"><canvas aria-hidden="true"></canvas><button type="button" class="sunsky__sun" role="slider" aria-label="The sun. Left and right for the hour, up and down for the time of year." aria-valuemin="0" aria-valuemax="24"></button></div><p class="sunsky__when"><b></b><span></span></p>`
 const win=root.firstChild,cv=win.firstChild,sun=win.lastChild,big=root.querySelector('b'),small=root.querySelector('span'),g=cv.getContext('2d'),sky={};let cal=given,W=0,T=0,wide=1,H=-75,f=0,mask=null,hole=null,grid=null,stale=true,shown='',fly=0,flight=null,grab=null,dirty=true,shift=0
 for(const n of files){const i=new Image;i.onload=()=>{sky[n]=i;dirty=true};i.src=`${base}sky-${n}.webp?v=1`}
 const X=h=>W/2+h/SPAN*(W/2),TOP=()=>T-(T<150?20:27),Y=u=>T-u/.975*TOP(),now=()=>{const u=cal.up(H,f),d=cal.day(f);return{H,f,md:d.md,day:d.day,month:d.month,h:cal.noon(d.md)+H/15,alt:Math.asin(clamp(u,-1,1))/RAD,u}}
 const size=()=>{const r=win.getBoundingClientRect();if(!r.width)return;W=win.clientWidth;T=win.clientHeight;wide=Math.min(2.5,devicePixelRatio||1);cv.width=Math.round(W*wide);cv.height=Math.round(T*wide);stale=true;dirty=true}
 new ResizeObserver(size).observe(win);size()
 const warmth=alt=>{const low=1-ease(2,24,alt),red=1-ease(-3,7,alt);return[255,Math.round(lerp(lerp(247,196,low),142,red)),Math.round(lerp(lerp(220,112,low),84,red))]}
 /** one of the skies: as wide as it has to be to go right across, its foot on the horizon. `glow`: where along it the light comes from, which is kept to the side the sun is on */
 function cloud(img,a,glow){
  if(!img||a<=.002)return;const w=Math.max(img.width/img.height*T,W*1.16),t=w*img.height/img.width,late=H>0,x=glow==null?-(w-W)*(.5+clamp(H/SPAN,-1,1)*.5):clamp((late?X(H):W-X(H))-w*glow,W-w,0);g.globalAlpha=a;if(glow!=null&&!late){g.save();g.translate(W,0);g.scale(-1,1);g.drawImage(img,x,T-t,w,t);g.restore()}else g.drawImage(img,x,T-t,w,t);g.globalAlpha=1
 }
 function line(F,a,w){g.beginPath();for(let h=-SPAN;h<=SPAN;h+=2)g.lineTo(X(h),Y(cal.up(h,F)));g.strokeStyle=`rgba(255,255,255,${a})`;g.lineWidth=w;g.stroke()}
 /** the part of the sky that a spot in the room can see the sun in: clear, with gold round it. The rest is behind something */
 function cut(){
  const k=wide>1.4?1.5:1,w=Math.round(W*k),t=Math.round(T*k),{rows,cols,lit}=mask,n=w*t
  // where in the table each point of the window looks, which only changes with its size
  if(!grid||grid.w!==w||grid.t!==t||grid.cal!==cal||grid.rows!==rows||grid.cols!==cols){grid={w,t,cal,rows,cols,q:new Int32Array(n).fill(-1),fx:new Float32Array(n),fy:new Float32Array(n),a:new Float32Array(n)};for(let i=0;i<w;i++){const h=((i+.5)/k/W*2-1)*SPAN,cx=clamp((h+SPAN)/(2*SPAN)*(cols-1),0,cols-1.001),c=Math.floor(cx);for(let j=0;j<t;j++){const u=(T-(j+.5)/k)/TOP()*.975;if(u<0)continue;const F=cal.year(h,u);if(F<-1.2||F>STEPS+1.2)continue;const ry=clamp(F/STEPS*(rows-1),0,rows-1.001),r=Math.floor(ry),p=j*w+i;grid.q[p]=r*cols+c;grid.fx[p]=cx-c;grid.fy[p]=ry-r;grid.a[p]=clamp(1-Math.max(-F,F-STEPS,0)/1.2)}}}
  if(!hole||hole.width!==w||hole.height!==t){hole=document.createElement('canvas');hole.width=w;hole.height=t}
  const c=hole.getContext('2d'),im=c.createImageData(w,t),o=im.data;for(let q=0;q<n;q++){const g0=grid.q[q];if(g0<0)continue;const x=grid.fx[q],y=grid.fy[q],v=((lit[g0]*(1-x)+lit[g0+1]*x)*(1-y)+(lit[g0+cols]*(1-x)+lit[g0+cols+1]*x)*y)*grid.a[q];if(v<=.36)continue;const a=ease(.36,.5,v),rim=a*(1-ease(.5,.64,v));o[q*4]=255;o[q*4+1]=Math.round(lerp(205,255,rim));o[q*4+2]=Math.round(lerp(84,250,rim));o[q*4+3]=Math.round(255*lerp(a*.62,.96*a,rim))}c.putImageData(im,0,0)
 }
 function paint(){
  if(!W)return;dirty=false;const{alt,u}=now(),x=X(H),y=Y(u),low=1-ease(9,27,alt),dusk=1-ease(-3.5,4,alt),deep=1-ease(-8,-3,alt)
  g.setTransform(wide,0,0,wide,0,0);g.clearRect(0,0,W,T);const s=g.createLinearGradient(0,0,0,T);s.addColorStop(0,'#79bdea');s.addColorStop(1,'#e4f0f4');g.fillStyle=s;g.fillRect(0,0,W,T)
  cloud(sky.day,1);cloud(sky.low,low,.9);cloud(sky.dusk,dusk,.84)
  const black=1-ease(-14.5,-7,alt);if(deep>0){g.fillStyle=`rgba(33,18,31,${1-(1-.42*deep)*(1-.78*black)})`;g.fillRect(0,0,W,T)}
  const c=warmth(alt),glow=(r,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r);for(const[p,k]of[[0,1],[.18,.55],[.45,.18],[1,0]])q.addColorStop(p,`rgba(${c},${a*k})`);g.fillStyle=q;g.fillRect(0,0,W,T)},on=ease(-8,0,alt);glow(W*.5,.5*on);glow(T*.55,.75*on)
  if(mask){if(stale){cut();stale=false}g.fillStyle=`rgba(255,253,251,${.2*(1-dusk*.7)})`;g.fillRect(0,0,W,T);g.drawImage(hole,0,0,W,T)}
  line(0,.6,1);line(STEPS,.6,1);line(f,1,2)
  const n=cal.noon(cal.day(f).md);g.fillStyle='#fff';for(let h=Math.ceil(n-8);h<=n+8;h++){const q=(h-n)*15,v=cal.up(q,f);if(v<.02)continue;g.beginPath();g.arc(X(q),Y(v),h%6?1.9:3,0,7);g.fill()}
  g.font=`500 ${T<150?11:12.5}px Instrument,system-ui,sans-serif`;g.textAlign='center';g.fillStyle='#fff';g.shadowColor='rgba(33,40,80,.45)';g.shadowBlur=5;const top=cal.falls?0:STEPS;g.fillText(cal.day(top).month,X(0),Y(cal.up(0,top))-7);g.fillText(cal.day(STEPS-top).month,X(0),Y(cal.up(0,STEPS-top))+(T<150?13:16));g.shadowBlur=0;g.shadowColor='transparent'
  sun.style.transform=`translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`;sun.style.setProperty('--sun',`${c}`);sun.style.setProperty('--core',`${[255,Math.round(lerp(255,226,1-ease(-2,9,alt))),Math.round(lerp(255,168,1-ease(-2,9,alt)))]}`)
 }
 function tell(){const s=now(),t=clock(s.h),d=`${s.day} ${s.month}`;if(shown!==t+d){shown=t+d;big.textContent=t;small.textContent=d;sun.setAttribute('aria-valuenow',s.h.toFixed(2));sun.setAttribute('aria-valuetext',`${t}, ${d}`)}return s}
 let last={h:0,month:'',up:true}
 function put(nh,nf,how){f=clamp(nf,0,STEPS);const e=how==='set'?180:cal.side(f);H=clamp(nh,-e,e);dirty=true;const s=tell();if(how!=='set'){const up=s.alt>-.8;if(up!==last.up)sound(up?'on':'off');else if(Math.floor(s.h)!==Math.floor(last.h))sound('tick');else if(s.month!==last.month)sound('notch');last.up=up}else last.up=s.alt>-.8;last.h=s.h;last.month=s.month;moved(s,how);return s}
 // across, the sun keeps to the day it is on, as on a rail, whether or not the hand follows the curve. Up or down, off the rail, the time of year goes with it
 function pull(dx,dy){
  const w=grab.way;w[0]=w[0]*.6+dx;w[1]=w[1]*.6+dy;const lean=(Y(cal.up(H+2,f))-Y(cal.up(H-2,f)))/(X(H+2)-X(H-2)),off=w[1]-lean*w[0],h=H+dx/(W/2)*SPAN;let F=f
  if(Math.abs(off)>Math.abs(w[0])*.8&&Math.abs(w[1])>Math.abs(w[0])*.8){let by=dy-lean*dx;const free=Math.min(Math.abs(by),grab.slack);grab.slack-=free;by-=Math.sign(by)*free;if(by){const u=(T-Y(cal.up(clamp(h,-SPAN,SPAN),f))-by)/TOP()*.975;F=clamp(cal.year(clamp(h,-SPAN,SPAN),u),0,STEPS)}}
  put(h,F,'drag')
 }
 const place=e=>{const r=win.getBoundingClientRect(),k=W/r.width;return[(e.clientX-r.left)*k,(e.clientY-r.top)*k]}
 win.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();stop();const[px,py]=place(e),x=X(H),y=Y(now().u),near=Math.hypot(px-x,py-y)<46;win.setPointerCapture(e.pointerId);grab={id:e.pointerId,x:px,y:py,way:[0,0],slack:8};root.classList.add('held');sound('deep');held(true)
  if(!near){const h=clamp((px/W*2-1)*SPAN,-SPAN,SPAN),u=(T-py)/TOP()*.975;grab.wait=true;to(h,clamp(cal.year(h,u),0,STEPS),.38).then(()=>{if(grab)grab.wait=false})}sun.focus({preventScroll:true})})
 win.addEventListener('pointermove',e=>{if(!grab||e.pointerId!==grab.id)return;const[px,py]=place(e),dx=px-grab.x,dy=py-grab.y;grab.x=px;grab.y=py;if(!grab.wait)pull(dx,dy)})
 for(const n of['pointerup','pointercancel'])win.addEventListener(n,e=>{if(!grab||e.pointerId!==grab.id)return;grab=null;root.classList.remove('held');sound('lift');const end=()=>held(false);flight?flight.then(end):end()})
 sun.addEventListener('keydown',e=>{const k={ArrowRight:[3.75,0],ArrowLeft:[-3.75,0],ArrowUp:[0,-1],ArrowDown:[0,1],PageUp:[15,0],PageDown:[-15,0]}[e.key];if(!k)return;e.preventDefault();stop();held(true);put(H+k[0],f+k[1]*(cal.falls?1:-1),'drag');held(false)})
 /** takes the sun there across the sky, over so many seconds. Says whether it got there */
 function to(h,nf,secs=1.2,curve=t=>t*t*t*(t*(t*6-15)+10)){stop();const a=H,b=f,me=++fly,t0=performance.now();return flight=new Promise(done=>{const step=()=>{if(me!==fly){done(false);return}const t=calm?1:clamp((performance.now()-t0)/1000/secs),k=curve(t);put(lerp(a,h,k),lerp(b,nf,k),'fly');if(t<1)requestAnimationFrame(step);else{flight=null;done(true)}};step()})}
 function stop(){fly++;flight=null}
 return{root,now,to,stop,sun,use(c){cal=c;stale=true;dirty=true},
  /** puts it anywhere, under the ground as well */
  set(h,nf){stop();return put(h,nf,'set')},at(h,md){/* an hour by the clock */return(h-cal.noon(md))*15},
  /** the spot that was touched: rows by the time of year, columns from one side of the window to the other, how much of the sun gets there from each. Null puts it away */
  sees(m){mask=m;stale=true;dirty=true},
  frame(){if(dirty)paint()},get held(){return!!grab},get flying(){return!!flight}}
}

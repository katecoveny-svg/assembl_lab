// Two imagined shores. Draw at the target dimensions, including when recording.
// The sphere directions use depth projection, linear drag and gravity.
// No external textures, requests, tracking, or persistent photo storage.
const tau=2*Math.PI, {sin,cos,exp,pow,sqrt,min,max,abs,floor}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function grain(i){const n=Math.sin(i*94.312+.21)*43758.245;return n-floor(n)}
function noise(x){
 const i=floor(x),a=x-i
 return grain(i)+(grain(i+1)-grain(i))*a*a*(3-2*a)
}
function fog(g,x,y,r,col,alpha){
 const t=g.createRadialGradient(x,y,0,x,y,r)
 t.addColorStop(0,'rgba('+col+','+alpha+')');t.addColorStop(.27,'rgba('+col+','+alpha*.46+')');t.addColorStop(1,'rgba('+col+',0)')
 g.fillStyle=t;g.fillRect(x-r,y-r,2*r,2*r)
}
function wash(g,y,h,colors){
 const t=g.createLinearGradient(0,y,0,y+h)
 for(const [stop,color] of colors)t.addColorStop(stop,color)
 g.fillStyle=t
}
export function fillPhoto(g,photo,w,h){
 const s=max(w/photo.width,h/photo.height)
 g.drawImage(photo,(w-s*photo.width)/2,(h-s*photo.height)/2,s*photo.width,s*photo.height)
}
function paintStill(g,w,h,land,picture){
 const warm=land==='ember',rng=random(812),horizon=h*.67
 if(picture){
  fillPhoto(g,picture,w,h)
  if(land==='photo'){
   wash(g,0,h,[[0,'#020719bd'],[.56,'#06092052'],[1,'#0209196b']]);g.fillRect(0,0,w,h)
  }
  return
 }
 wash(g,0,horizon,warm?[[0,'#020612'],[.34,'#141636'],[.65,'#482952'],[.86,'#98435e'],[.97,'#ed8059'],[1,'#ffc388']]:
 [[0,'#010511'],[.4,'#061731'],[.76,'#154059'],[.94,'#657e93'],[1,'#f0ac89']])
 g.fillRect(0,0,w,h)
 for(let i=0;i<320;i++){
  const x=rng()*w,y=(.15+.28*(1-x/w)+(rng()+rng()-1)*.21)*h
  fog(g,x,y,(.008+rng()*.089)*h,'129,146,199',.02*rng())
 }
 for(let i=0;i<min(8000,w*h*.003);i++){
  const x=w*rng(),y=pow(rng(),1.25)*horizon*.9,r=(.28+.87*pow(rng(),7))*max(.85,h/1230)
  g.globalAlpha=(.1+pow(rng(),3)*.85)*(1-y/horizon)
  g.fillStyle=i%4?'#d9eeff':'#ffe9c9';g.fillRect(x,y,r,r)
  if(rng()<.04)fog(g,x,y,r*5,'156,197,255',.62)
 }
 g.globalAlpha=1
 if(!warm){
  // A distant curtain with fine vertical rays, violet fringe and green folds.
  g.globalCompositeOperation='lighter'
  // Use whole pixel rays on large displays to prevent regular bands where neighbouring rays overlap.
  const wide=w>=1250,step=wide?1:max(.65,w/1950)
  for(let x=0;x<w;x+=step){
   const u=x/w
   for(let p=0;p<2;p++){
    const fold=sin(u*7+p*4+.38*sin(u*15))+sin(u*13+p*7)*.24
    const end=h*(.39+p*.084+.09*fold+.034*sin(6*u+p)+.017*noise(37*u))
    const len=h*(.19+.16*noise(7*u+p*9)+.12*rng())
    const a=(p?.43:1)*(.32+.68*noise(21*u))*(.36+.46*noise(u*170)+.17*rng())*(.65+.35*cos(7*u))
    const t=g.createLinearGradient(x,end-len,x,end+h*.05)
    t.addColorStop(0,'#8764ff00');t.addColorStop(.34,'#ad52ed56');t.addColorStop(.66,'#44ccbaa8');t.addColorStop(.86,'#46ffc2dd');t.addColorStop(1,'#1dffc600')
    g.globalAlpha=wide?min(1,1.21*a):a;g.fillStyle=t
    g.fillRect(x,end-len,wide?1:step+.35,len+h*.05)
   }
  }
  g.globalAlpha=1;g.globalCompositeOperation='source-over'
 }else{
  const x=w*.76,y=h*.39,r=h*.029
  fog(g,x,y,r*6,'255,179,128',.35);fog(g,x,y,r*1.7,'255,221,194',.4)
  g.beginPath();g.arc(x,y,r,0,tau);g.arc(x-r*.37,y-r*.28,r*.96,0,tau,true)
  // Clip the offset disc at the illuminated edge.
  g.save();g.beginPath();g.arc(x,y,r,0,tau);g.clip()
  g.beginPath();g.arc(x,y,r,0,tau);g.arc(x-r*.37,y-r*.28,r*.96,0,tau,true)
  g.fillStyle='#ffe4bf';g.fill();g.restore()
 }
 // Distant headlands, from haze to near black. Different ridge at each depth.
 for(let k=0;k<5;k++){
  const c=warm?['#7a4051','#603449','#43233b','#22172e','#0d1123']:['#465978','#364561','#22344d','#10233a','#061625']
  g.fillStyle=c[k];g.beginPath();g.moveTo(0,horizon)
  for(let x=0;x<=w+1;x+=1){
   const u=x/w,b=abs(u-.47)*2
   let z=0
   for(let j=0;j<8;j++)z+=(noise(u*pow(2,j)*5+74*k+j*32)-.44)*pow(.51,j)
   let v=.081-k*.021+.087*z+.021*cos(u*12+k*5)+b*b*(k*.039+z*.16)
   if(k>2)v-=.045*(1-b)
   g.lineTo(x,horizon-h*max(0,v)*(warm?.64:1))
  }
  g.lineTo(w,horizon);g.fill()
 }
 for(let i=0;i<88;i++){
  const x=w*(.03+.25*pow(rng(),2)+(i%3?0:.6)),y=horizon-1-rng()*h*.006
  fog(g,x,y,h*.003,'254,170,93',.55);g.fillStyle='#ffdda9';g.fillRect(x,y,1.1,1)
 }
}
const ink=[['#fff6da','#ffe094','#ff9043','254,142,52'],['#ffe0d0','#ff8274','#fa3946','250,70,65'],['#e4f6ff','#9cd8ff','#388bff','83,134,248'],['#ffeffd','#e5aaff','#a773fb','188,87,255'],['#dcffff','#adfae6','#40eec8','70,203,174']]
const bank=new Map()
function shells(seed,n){
 const index=(seed%12)+n*20
 if(bank.has(index))return bank.get(index)
 const r=random(index+664),list=[]
 for(let i=0;i<n;i++){
  const z=1-2*(i+.5)/n,a=2.3999632*i+r()*.065,r0=sqrt(1-z*z)*(.81+r()*.28)*(i%6?1:.57)
  list.push([cos(a)*r0,sin(a)*r0,z,r(),r(),r()])
 }
 bank.set(index,list);return list
}
function burst(g,w,h,shot,age,small){
 const {u,v,size,style,index}=shot, c=ink[style],gold=style===0
 const x=u*w,y=v*h,r=min(h*.254,w*.218)*size,unit=max(.83,min(w,h)/615)
 if(age<0){
  if(age< -1.22)return
  const q=age/-1.22,b=y+(.68*h-y)*(.44*q+.56*q*q),d=x+sin(index)*r*.3*q
  fog(g,d,b,unit*11,'255,169,85',.72)
  g.strokeStyle='#ffd59b';g.lineWidth=unit*1.8;g.beginPath();g.moveTo(d,b);g.lineTo(d+.3,b+unit*7);g.stroke()
  g.fillStyle='#fffad7';g.fillRect(d-unit,b-unit,unit*2,unit*2);return
 }
 const life=gold?3.9:2.65
 if(age>life)return
 const count=small?105:193
 const points=shells(index,count)
 fog(g,x,y,r*(1.44+age*.15),c[3],.32*exp(-1.3*age))
 if(age<.32)fog(g,x,y,r*.52,'255,235,198',.9*(1-age/.32))
 const speed=gold?1.17:1.69,wind=.022*r*age*age,gravity=gold?.106:.077
 const paths=Array.from({length:8},()=>[])
 const end=1-exp(-speed*age)
 for(let i=0;i<count;i++){
  const [dx,dy,z,k,j,f]=points[i]
  const fade=clamp((1-age/(life*(.56+.44*k)))*2.1)
  if(!fade)continue
  const scale=r/(1-z*end*.205),q=.72+.35*f
  const twinkle=.66+.34*sin(j*6+age*(15+23*f))
  const intensity=fade*twinkle
  const a=x+wind+dx*end*scale,b=y+dy*end*scale+scale*gravity*q*age*age
  if(b>h*.68)continue
  const tail=gold?.26+.5*j:.14+.26*j
  const pieces=gold?7:4
  let a0=a,b0=b
  for(let k0=1;k0<=pieces;k0++){
   const m=k0/pieces,t=max(0,age-tail*m),p=1-exp(-speed*t),s=r/(1-z*p*.205)
   const ax=x+dx*p*s+r*.022*t*t,by=y+dy*p*s+s*gravity*q*t*t
   const strength=intensity*(1-m*.85)
   if(strength>.04&&((i+k0)%5||j>.27))paths[min(5,floor(strength*6))].push(a0,b0,ax,by)
   a0=ax;b0=by
  }
  if(intensity>.12)paths[intensity>.53?7:6].push(a,b,a+(a-a0)*.013+.16,b+(b-b0)*.013+.16)
 }
 g.lineCap='round'
 for(let k=0;k<8;k++){
  const list=paths[k]
  if(!list.length)continue
  g.beginPath()
  for(let j=0;j<list.length;j+=4){g.moveTo(list[j],list[j+1]);g.lineTo(list[j+2],list[j+3])}
  g.strokeStyle=c[k>=6?0:k>=4?1:2]
  g.lineWidth=unit*(k>=6?(k===7?2.18:1.24):.74+k*.13)
  g.globalAlpha=k>=6?(k===7?.98:.61):.15+k*.154;g.stroke()
  if(k>2){g.lineWidth*=3.1;g.globalAlpha=.087;g.stroke()}
 }
 g.globalAlpha=1
}
export function coast(canvas,{low=false,make=()=>document.createElement('canvas')}={}){
 const g=canvas.getContext('2d',{alpha:false}),back=make(),mirror=make()
 let land='aurora',picture=null,w,h,shots=[],epoch=null,serial=0,d=1
 const put=(u,v,at,size,style)=>shots.push({u,v,at,size,style,index:++serial})
 function resize(width,height,exact=false){
  d=exact?1:min(globalThis.devicePixelRatio||1,low?1.55:2,sqrt(3300000/(width*height)))
  w=canvas.width=back.width=Math.round(width*d);h=canvas.height=back.height=Math.round(height*d)
  paintStill(back.getContext('2d'),w,h,land,picture)
  mirror.width=Math.ceil(w*.55);mirror.height=Math.ceil(h*.67*.45)
 }
 function celebrate(t){
  epoch=t;shots=[];serial=0
  const cues=[[5.04,.48,.29,1.24,0],[5.46,.24,.4,.85,1],[5.66,.8,.39,.86,2],[6.8,.48,.16,.74,3],[7.56,.33,.32,1.1,0],[7.93,.74,.38,1.05,4],[9.31,.17,.4,.61,0],[9.7,.84,.4,.59,0],[11.64,.14,.42,.5,1],[12.32,.86,.42,.49,0],[16.35,.33,.28,.94,2],[16.87,.7,.36,1.16,1],[18.34,.53,.24,1.1,0],[24.6,.18,.43,.4,0],[26.2,.79,.46,.61,2]]
  for(const a of cues)put(a[1],a[2],a[0]+t,a[3],a[4])
  for(let i=0;i<15;i++)put(.16+.68*((i*5)%7)/6,.32+cos(i*2.9)*.14,t+28.12+i*.421,.6+(i%3)*.22,[0,1,3,2,0,4][i%6])
  for(let i=0;i<5;i++)put(.13+i*.183,.41-.14*sin(i*.785),t+34.6+i*.19,.61+.25*sin(i*.785),0)
  put(.53,.355,t+36.1,1.49,0)
  for(let i=0;i<6;i++)put(.11+i*.156,.464-.034*(i%2),t+37.1+.17*i,.47,0)
 }
 function draw(t){
  g.globalCompositeOperation='source-over';g.globalAlpha=1;g.drawImage(back,0,0)
  g.globalCompositeOperation='lighter'
  shots=shots.filter(s=>t-s.at<4.2)
  for(const s of shots)burst(g,w,h,s,t-s.at,low)
  g.globalCompositeOperation='source-over'
  if(!picture){
   const H=Math.floor(h*.67),m=mirror.getContext('2d')
   m.drawImage(canvas,0,0,w,H,0,0,mirror.width,mirror.height)
   const k=mirror.height/H
   g.fillStyle='#071226';g.fillRect(0,H,w,h-H)
   const step=max(1,Math.round(h/720))
   for(let y=0;y<h-H;y+=step){
    const z=y/(h-H),s=(y+sin(y*.17+t*2.7)*h*.007+sin(6*t-y*.41)*3)
    const da=(sin(y*1.71+t*5)+sin(y*.6-t*4)+sin(.21*y+t*1.2))*w*(.002+z*.012)
    const pos=clamp((H-s*1.21)*k,0,mirror.height-1)
    g.globalAlpha=(.69-z*.36)*(.67+.33*noise(.43*y+t*1.43))
    g.drawImage(mirror,0,pos,mirror.width,1,da-w*.05,H+y,w*1.10,step+.5)
   }
   g.globalAlpha=1
  }
  return true
 }
 return {canvas,city:{full:1},fallback:true,PLACES:[],place:{id:'coast',name:'Open sky'},wind(){},lean(){},go(){},set(){},resize,draw,
  background(id,photo){land=id;picture=photo||null;shots=[];epoch=null},
  begin(t){put(.31,.32,t-1.4,1.16,0);put(.74,.25,t-.7,.83,1);put(.52,.17,t-.35,.51,2)},
  stop(){shots=[];epoch=null},startScore:celebrate,midnight:celebrate,
  tap(u,v,t=0){put(clamp(u,.08,.92),min(v,.58),t-.08,.7+grain(serial)*.47,serial%5)}
 }
}

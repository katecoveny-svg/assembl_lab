// Southern lights and local photos. Draw at the target dimensions, including when recording.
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
// Aurora australis. Project folded sheets of light along the field lines.
// The path's depth determines both altitude and apparent ray length. When
// neighbouring folds align they add, including the narrow lower green edge.
// Only the diffuse light is decimated. Stars, terrain and fireworks stay sharp.
function southernLights(make,w,h,low,exact){
 const W=min(w,exact?(w>h?920:770):low?504:800), H=min(Math.ceil(h*.61),exact?310:low?204:256)
 const plate=make();plate.width=W;plate.height=H
 const ctx=plate.getContext('2d',{alpha:false}),pixels=ctx.createImageData(W,H)
 const energy=new Float32Array(W*H*3),spectrum=new Float32Array(256*3),map=new Uint8ClampedArray(4096)
 for(let i=0;i<4096;i++)map[i]=255*(1-exp(-i/256))
 for(let j=0;j<256;j++){
  const a=j/255
  // A tight oxygen band, a pale blue upper veil and a trace of rose above it.
  const green=exp(-6*a)*(1-exp(-170*a)),lip=exp(-((a-.038)**2)*540)
  const blue=exp(-((a-.29)**2)*14),red=exp(-((a-.56)**2)*19)
  spectrum[3*j]=green*56+lip*52+red*58
  spectrum[3*j+1]=green*425+lip*90+blue*54
  spectrum[3*j+2]=green*171+lip*13+blue*73+red*48
 }
 const dt=1/(exact?30:low?18:27)
 let frame=-Infinity
 function project(t){
  energy.fill(0)
  for(let layer=0;layer<3;layer++){
   const count=W*3,phase=t*(layer===0?.126:.096)+layer*2.94
   const sweep=.22*sin(.24*t+layer)+.16*cos(.39*t-layer)
   for(let i=0;i<count;i++){
    const s=i/count*2.24-1.12,theta=7*s+phase+sweep
    const curl=2.25*theta+1.02*sin(theta*1.3+.16*t)+.49*sin(5.9*theta-.27*t)
    const ripple=sin(4.9*theta+.33*t)+.52*cos(8*theta-t*.4)
    const z=(layer===0?1.04:layer===1?1.68:2.5)
       +.365*sin(theta)+.155*cos(curl)+.037*ripple+.006*sin(27*theta+t)
    const x=s*(layer===0?1.11:layer===1?1.78:2.66)+.159*cos(theta)+.096*sin(curl)+.012*ripple
    const bottom=.665-(.298+.009*sin(s*27+t*.29+layer))/z
    // Map each projected ray to a common direction grid, then fan back out.
    const u=.48+x/z*.91/(bottom+.96)
    if(u<0||u>=1-1/W)continue
    const stencil=6.1*theta+.5*t+sin(3*theta)
    const stria=.37+.43*noise(stencil*1.7)+.38*noise(61*theta+.63*t)+.17*noise(123*theta+.3*t)
    const length=H*(.47+.14*sin(theta*1.85)+.08*noise(3.2*theta)+.12*stria)/z
    const strength=(layer===0?.422:layer===1?.219:.093)*stria*
      (.21+.65*noise(theta*1.43-t*.13)+.43*(.5+.5*cos(theta-.53*t)))
    const px=u*W,k=floor(px),mix=px-k,delta=255/length
    const y=bottom*H/.61,end=min(H-1,floor(y))
    let a=(y-end)*delta
    for(let j=end;j>=0&&a<255;j--,a+=delta){
     const at=(j*W+k)*3,ix=floor(a)*3
     const r=spectrum[ix]*strength,g=spectrum[ix+1]*strength,b=spectrum[ix+2]*strength
     energy[at]+=r*(1-mix);energy[at+1]+=g*(1-mix);energy[at+2]+=b*(1-mix)
     energy[at+3]+=r*mix;energy[at+4]+=g*mix;energy[at+5]+=b*mix
    }
   }
  }
  // Diffuse along the curtain, leaving just a little fibre detail at the rim.
  const gain=clamp(190/W,.21,.39),dx=3, stride=W*dx
  for(let row=0;row<energy.length;row+=stride){
   let r=0,g=0,b=0
   for(let p=row;p<row+stride;p+=dx){
    r+=gain*(energy[p]-r);g+=gain*(energy[p+1]-g);b+=gain*(energy[p+2]-b)
    energy[p]=r;energy[p+1]=g;energy[p+2]=b
   }
   for(let p=row+stride-3;p>=row;p-=dx){
    r+=gain*(energy[p]-r);g+=gain*(energy[p+1]-g);b+=gain*(energy[p+2]-b)
    energy[p]=r;energy[p+1]=g;energy[p+2]=b
   }
  }
  const dst=pixels.data
  for(let j=0;j<H;j++){
   const k=.91/(j*.61/H+.96)
   for(let i=0;i<W;i++){
    const at=(j*W+i)*4,px=(i-.48*W)*k+.48*W
    const x=floor(px),rem=px-x,q=3*(j*W+x)
    dst[at+3]=255
    if(x<1||x>=W-1){dst[at]=dst[at+1]=dst[at+2]=0;continue}
    for(let c=0;c<3;c++)dst[at+c]=map[min(4095,(energy[q+c]*(1-rem)+energy[q+c+3]*rem)|0)]
   }
  }
  ctx.putImageData(pixels,0,0)
 }
 return (g,t)=>{
  if(floor(t/dt)!==frame){project(t);frame=floor(t/dt)}
  g.globalCompositeOperation='lighter'
  g.drawImage(plate,0,0,w,h*.61)
  g.globalCompositeOperation='source-over'
 }
}
function ridge(g,w,h){
 const shore=h*.67,rng=random(751)
 // Light grazes the flanks of each ridge. Advect the creases down the slope
 // instead of texturing the silhouette with independent, screen-space noise.
 const pal=[[37,70,94],[25,59,83],[14,39,63],[6,23,41],[3,12,24]]
 const strip=g.createImageData(w,Math.ceil(h*.35)),data=strip.data
 const start=floor(h*.32),stop=Math.ceil(shore)
 for(let layer=0;layer<5;layer++){
  const heights=new Float32Array(w+1),c=pal[layer]
  for(let x=0;x<=w;x++){
   const u=x/w,b=abs(u-.46)*2
   let crest=0
   for(let j=0;j<9;j++)crest+=(noise(u*pow(2,j)*6+74*layer+j*32)-.44)*pow(.56,j)
   const bluff=pow(b,1.75)*(.162+.12*crest)*(.48+.18*layer)
   const rise=.088-layer*.027+.069*crest+.023*cos(u*17+layer*4)+bluff-.07*layer*.25*(1-b)
   heights[x]=shore-h*clamp(rise,0,.345)
  }
  for(let x=0;x<w;x++){
   const u=x/w
   for(let y=floor(heights[x]);y<stop;y++){
    const v=(y-heights[x])/h, height=(shore-y)/h
    const f=clamp((x+(u-.46)*v*w*.98+sin(v*45+13*u)*w*.002)|0,3,w-4)
    const slope=(heights[f+3]-heights[f-3])*.38*w/h
    const r=rng(),l=clamp(.55+.126*slope+.13*r)
    const crease=noise((f/w+sin(v*41)*.002)*125+layer*13+v*4)
    const light=l*(.34+crease*.4)+.21*noise(f/w*42+v*14)+.08*r
    const glacier=clamp((height-.08-v*.85+.017*(r-.45)+.021*crease+.029*sin(f/w*44))*29)
    const snow=layer>2?0:glacier*light*light*(.25+light*.43)
    const edge=(y-start)*w*4+x*4
    for(let k=0;k<3;k++)data[edge+k]=c[k]*(.55+light*.24+.08*r)+snow*(98+12*k)
    data[edge+3]=255
   }
  }
 }
 g.putImageData(strip,0,0)
 for(let i=0;i<126;i++){
  const u=i%3?.049+.263*pow(rng(),2):.69+.223*rng(),x=w*u,y=shore-start-rng()*h*.006
  const glow=rng()
  fog(g,x,y,h*(.001+glow*.003),'254,156,75',.43*glow)
  g.globalAlpha=.33+.64*glow;g.fillStyle=i%5?'#ffe3aa':'#eefbff'
  g.fillRect(x,y,max(1,h*.001),max(1,h*.001))
 }
 g.globalAlpha=1
}
function paintStill(g,w,h,land,picture){
 const rng=random(812),horizon=h*.67
 if(picture){
  fillPhoto(g,picture,w,h)
  if(land==='photo'){
   wash(g,0,h,[[0,'#020719bd'],[.56,'#06092052'],[1,'#0209196b']]);g.fillRect(0,0,w,h)
  }
  return
 }
 wash(g,0,horizon,[[0,'#010413'],[.39,'#040e27'],[.72,'#092340'],[.87,'#16415a'],[.96,'#427386'],[1,'#f6ada1']])
 g.fillRect(0,0,w,h)
 for(let i=0;i<290;i++){
  const x=rng()*w,y=(.06+.33*x/w+(rng()+rng()-1)*.174)*h
  fog(g,x,y,(.008+rng()*.083)*h,'133,147,211',.014*rng())
 }
 for(let i=0;i<min(8000,w*h*.004);i++){
  const x=w*rng(),y=pow(rng(),1.15)*horizon*.91,r=(.28+1.08*pow(rng(),7))*max(.85,h/1230)
  g.globalAlpha=(.13+pow(rng(),3)*.87)*(1-y/horizon)
  g.fillStyle=i%4?'#d9eeff':'#ffe9c9';g.fillRect(x,y,r,r)
  if(rng()<.045)fog(g,x,y,r*6,'150,201,255',.66)
 }
 g.globalAlpha=1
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
 let curtains,terrain,land='aurora',picture=null,w,h,shots=[],epoch=null,serial=0,d=1
 const put=(u,v,at,size,style)=>shots.push({u,v,at,size,style,index:++serial})
 function resize(width,height,exact=false){
  d=exact?1:min(globalThis.devicePixelRatio||1,low?1.55:2,sqrt(3300000/(width*height)))
  w=canvas.width=back.width=Math.round(width*d);h=canvas.height=back.height=Math.round(height*d)
  paintStill(back.getContext('2d'),w,h,land,picture)
  if(!picture&&w>12&&h>12){
   curtains=southernLights(make,w,h,low,exact)
   terrain=make();terrain.width=w;terrain.height=Math.ceil(h*.35)+2
   ridge(terrain.getContext('2d'),w,h)
  }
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
  if(curtains){curtains(g,t);g.drawImage(terrain,0,floor(h*.32))}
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
  background(id,photo){curtains=terrain=null;land=id;picture=photo||null;shots=[];epoch=null},
  begin(t){put(.31,.32,t-1.4,1.16,0);put(.74,.25,t-.7,.83,1);put(.52,.17,t-.35,.51,2)},
  stop(){shots=[];epoch=null},startScore:celebrate,midnight:celebrate,
  tap(u,v,t=0){put(clamp(u,.08,.92),min(v,.58),t-.08,.7+grain(serial)*.47,serial%5)}
 }
}

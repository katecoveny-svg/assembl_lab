// A specimen is a single indexed mesh, scaled to one metre and instanced by
// the walk. The local frame follows each individual leaf or corolla. The
// detail channels hold its signed width, base-to-tip position and tissue.
const {sin,cos,PI,sqrt,min,max,abs}=Math
const tau=PI*2,turn=PI*(3-sqrt(5))
const leaf=1,stem=2,petal=3,pollen=4,ligule=7,blue=8

// Close views refine the same specimen. Preserve the order and number of
// seed draws so flower positions don't jump as the camera passes a bed.
export function blossom(T,kind,variant=0,compact=false,close=false){
 const slot=Math.abs(variant|0)%3
 let seed=72913+Math.imul(variant+1,9781)
 const random=(a=0,b=1)=>{
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   return a+(b-a)*(seed/4294967296)
 }
 const lod=(full,small)=>compact?small:full
 const pos=[],rgb=[],detail=[],index=[]
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
 const C=hex=>new T.Color(hex)
 const up=V(0,1,0),origin=V()
 const radial=(angle,r,y=0)=>V(r*cos(angle),y,r*sin(angle))
 const along=(p,d,x)=>p.clone().addScaledVector(d,x)
 function frame(normal){
   const i=V().crossVectors(abs(normal.y)>.86?V(0,0,-1):up,normal).normalize()
   const j=V().crossVectors(normal,i)
   return a=>i.clone().multiplyScalar(cos(a)).addScaledVector(j,sin(a))
 }
 function put(p,c,s,u,t,tag){
   pos.push(p.x,p.y,p.z)
   rgb.push(c.r*s,c.g*s,c.b*s)
   detail.push(u,t,tag)
   return pos.length/3-1
 }
 function rows(n,m,fn,wrap=false){
   const stride=wrap?m:m+1
   for(let j=0;j<=n;j++){
     const start=pos.length/3
     for(let k=0;k<stride;k++)fn(j/n,k/m,j,k)
     if(j)for(let k=0;k<m;k++){
       const a=start-stride+k,b=wrap&&k===m-1?a-k:a+1
       index.push(a,b,a+stride,b,b+stride,a+stride)
     }
   }
 }
 // A bowed stalk returns its own centre line for attaching leaves and buds.
 function stalk(a,b,width,tip,c,segments=1,sides=3,bow=origin,tag=stem){
   const delta=b.clone().sub(a),around=frame(delta.clone().normalize())
   const path=t=>along(a,delta,t).addScaledVector(bow,4*t*(1-t))
   const ring=Array.from({length:sides},(_,k)=>around(tau*k/sides))
   rows(segments,sides,(t,u,j,k)=>{
     put(path(t).addScaledVector(ring[k],width+(tip-width)*t),c,.52+.45*t,0,t,tag)
   },true)
   return path
 }
 function bud(base,n,radius,h,tint,tag=petal,sides=4){
   const around=frame(n),tip=put(along(base,n,h),tint,1.04,0,1,tag)
   for(let k=0;k<sides;k++)put(along(base,around(tau*k/sides),radius),tint,.63,0,0,tag)
   for(let k=0;k<sides;k++)index.push(tip,tip+k+1,tip+(k+1)%sides+1)
 }
 function bead(o,n,radius,h,tint,tag,sides){
   const around=frame(n)
   rows(3,sides,(t,u)=>{
     const a=(t-.5)*PI
     const p=along(o,n,h*sin(a)).addScaledVector(around(tau*u),radius*max(.045,cos(a)))
     put(p,tint,.35+.7*t,0,t,tag)
   },true)
 }
 const olive=C(0x75804b),moss=C(0x47603a),jade=C(0x37624d),sage=C(0x7e9459)
 const amber=C(0xd78821),gold=C(0xf9bf44),bone=C(0xfff9ea),bark=C(0x704132)
 // Join each side of a narrow strip at a single point at either end.
 // This puts extra rows into the curvature without adding tip slivers.
 function tapered(n,m,sample){
   const start=pos.length/3
   sample(0,0,0)
   for(let j=1;j<=n;j++){
     const row=pos.length/3
     for(let k=0;k<=m;k++)sample(j/(n+1),2*k/m-1,j)
     for(let k=0;k<m;k++){
       const b=row+k,a=b-m-1
       if(j===1)index.push(start,b+1,b)
       else index.push(a,a+1,b,a+1,b+1,b)
     }
   }
   const end=pos.length/3
   sample(1,0,n+1)
   for(let k=end-m-1;k<end-1;k++)index.push(k,k+1,end)
 }
 // The shoulder of a Chatham leaf wraps behind the petiole. Narrow leaves
 // instead cup either side of a gently curling central rib.
 function blade(base,a,length,width,lift,fall,tone,n,m,heart=false){
   const bend=random(-.26,.26),tilt=random(-.42,.42),phase=random(0,tau)
   if(close&&heart){n=14;m=8}
   if(close&&kind==='daisy'){n=8;m=4}
   if(close&&kind==='hebe'){n=5;m=2}
   tapered(n,m,(v,s)=>{
     const t=heart?.5-.5*cos(v*PI):v
     const az=a+bend*t*t
     const f=max(0,sin(PI*t))**(heart?.44:.68)
     const w=width*f*(heart?1.24-.59*t:.67+.58*t)
     const notch=heart?.51*w*s*s*(1-t)**3:0
     const wave=heart?.061*sin(17*t+phase+2*s):.039*sin(9*t+phase)
     const p=radial(az,length*t*(.78+.22*t)-notch,length*t*(lift-fall*t)-notch*.45)
     p.add(base).add(radial(az+PI/2,s*w*(1+wave),w*(s*tilt+s*s*(.26+wave))))
     if(close&&kind==='daisy'){
       // Hairy silver leaves roll along the margins around a raised midrib.
       const lip=s*s*(.068*sin(t*17+phase)+.095)
       p.y+=w*(lip+.047*cos(13*s+t)*t)
     }
     if(close&&heart){
       // A softly rolled, uneven margin and raised lateral veins either
       // side of the sunken midrib of the large Chatham leaf.
       const edge=s**4,rib=sin(36*(t-.16*abs(s)-.083*s*s)+phase)
       const curl=sin(24*t+phase+s*1.6)
       const ridge=.035*rib*s*s+.078*abs(s)-.041*(1-abs(s))**6
       p.add(radial(az+PI/2,w*s*edge*.041*curl,w*(ridge+.081*curl*edge)))
       p.add(radial(az,w*(.065*edge*t-.036*s*s*(1-t)),0))
     }
     put(p,tone,(.36+.68*sqrt(t))*(1-.13*s+.07*s*s),s,t,leaf)
   })
 }
 function ray(o,n,around,a,length,width,upturn,down,tint,steps,cols,shape='round'){
   const d=around(a),side=around(a-PI/2)
   const bend=random(-.21,.21),twist=random(-.27,.27),tone=random(.81,1),phase=random(0,tau)
   const paper=shape==='paper'
   rows(steps,cols,(t,u)=>{
     const s=2*u-1,ss=s*s
     const w=width*(.055+.945*sin(t*(paper?2.04:2.46))**.65)
     const pleat=paper?sin(s*11.3+phase+t*1.31)+.46*sin(s*17.4-t*1.8):0
     const fold=paper?(.042*pleat+.077*sin(3.6*s+phase))*t*t:0
     const rim=paper?.28*ss+.04*ss*ss:.18*ss
     const x=t*length*(1-rim*t*t+.47*fold+.028*pleat*t**4)
     const y=length*t*(upturn+down*t+fold)+w*((paper?.16:.29)*ss+twist*s)
     const z=w*(s+bend*t*t)
     const p=along(o,d,x).addScaledVector(n,y).addScaledVector(side,z)
     put(p,tint,tone*(.255+.63*sqrt(t)+.09*ss),s,t,petal)
   })
 }
 // Longitudinal ridges follow a twisted, spoon-shaped ray. The last
 // wide section sits very close to the end to give a rounded lip.
 function daisy(top,n,radius,small){
   const around=frame(n),count=small?lod(15,13):lod(21,18)
   const white=C([0xfffbed,0xfff6ef,0xfffdff][slot]),ivory=C(0xe8c882)
   const age=random(.034,.244),phase=random(0,tau)
   const profile=close?(small?[0,.26,.6,.85,.959,1]:[0,.183,.38,.59,.783,.912,.97,1])
      :small?[0,.36,.895,1]:compact?[0,.31,.72,.94,1]:[0,.22,.54,.81,.957,1]
   for(let row=0;row<(small?1:2);row++){
     const N=row?count-4:count
     for(let i=0;i<N;i++){
       const a=phase+tau*(i+row*.47)/N+random(-.049,.049)
       const d=around(a),side=around(a-PI/2)
       const length=radius*(row?.817:1)*random(.847,1.08)
       const width=radius*random(.087,.124)*(small?1.34:1)
       const arch=random(.165,.338)+row*.134,drop=random(.152,.407)+age+.116*sin(a+phase)
       const bend=random(-.65,.65),roll=random(-.6,.53),cup=random(.22,.57)
       const value=random(.76,.98)*(row?1:.92),asym=random(-.032,.032)
       const tint=white.clone().lerp(ivory,random(0,.066))
       tapered(profile.length-2,close?4:2,(_,s,k)=>{
         const t=profile[k],ss=s*s
         const w=width*(.47+.61*sin(t*2.29)**.57)*(1-.49*t**9)
         const x=radius*.18+(length-radius*.18)*t+length*asym*s*t**3
         const y=radius*((row?.052:.012)+t*(arch-drop*t*(.48+.52*t)))+w*(cup*(1-.45*t)*ss+roll*s*t)
         const p=along(top,d,x).addScaledVector(n,y).addScaledVector(side,w*s+width*bend*t*t)
         if(close){
           // A folded seam, slightly asymmetric scallops and a curled
           // terminal lip break up the otherwise uniform ray silhouette.
           const wave=sin(3*a+8*t+2*s),fold=cos(6*s+.52*sin(7*t+a))
           const rim=(.014-.043*ss+.021*wave-.014*fold)*t**8
           p.addScaledVector(d,length*rim)
           p.addScaledVector(n,w*(.081*fold+.092*wave*ss+.31*sin(4*a+1.6*s)*t**5))
           p.addScaledVector(side,w*(.066*s*wave+.145*sin(2*a+4*t)*t))
         }
         const c=t<.32?tint.clone().lerp(ivory,.46*(1-t/.32)):tint
         put(p,c,value*(.46+.48*sqrt(t)+.08*ss+.035*s),s,t,ligule)
       })
     }
   }
   // The green involucre, ochre skirt and cushion of the disc share
   // concentric rings. Raised florets follow a separate golden spiral.
   const sides=small?lod(8,6):lod(12,9)
   const rings=[[.04,-.113,moss],[.26,-.05,olive],[.31,.046,C(0xac5f14)],[.27,.143,amber],[.16,.195,gold]]
   rows(rings.length-1,sides,(_,u,j)=>{
     const [r,h,tint]=rings[j]
     const p=along(top,n,h*radius).addScaledVector(around(tau*u),r*radius)
     put(p,tint,random(.66,1),0,j/4,pollen)
   },true)
   const mid=put(along(top,n,.218*radius),amber,.84,0,1,pollen)
   for(let i=0;i<sides;i++)index.push(mid,mid-sides+i,mid-sides+(i+1)%sides)
   const N=small?lod(26,15):lod(68,36)
   const ochre=C(0xc47511),honey=C(0xffce42)
   for(let i=0;i<N;i++){
     const t=sqrt(i/N),angle=i*turn+phase+.051*cos(i*9.33),d=around(angle),side=around(angle+PI/2)
     const p=along(top,d,radius*.296*t).addScaledVector(n,radius*(.046+.163*sqrt(1-t*t)))
     const tint=ochre.clone().lerp(honey,random(.021,.64)+.33*t)
     const w=radius*.287/sqrt(N)*(1+.18*sin(i*7.98)),q=along(p,n,radius*random(.038,.073)).addScaledVector(d,w*t*.91)
     const k=put(along(p,n,-.047*radius),ochre,.52,0,0,pollen)
     if(close){
       // Separate the inner closed florets from the ring of mature ones.
       const tip=put(along(q,n,w*(.29+.39*t)),honey,1.11,.36,1,pollen)
       for(let l=0;l<5;l++){
         const a=l*tau/5+.53*i
         put(along(q,d,w*cos(a)).addScaledVector(side,.88*w*sin(a)),tint,.94+.12*sin(a),cos(a),.83,pollen)
         const b=tip+l+1,c=tip+(l+1)%5+1
         index.push(k,c,b,tip,b,c)
       }
       if(t>.58&&i%3!==0){
         // Split stigmas break the rim in profile at macro distances.
         const stem=along(q,n,w*(.96+.14*sin(i*4.8))).addScaledVector(d,.31*w*t)
         const u=put(along(q,side,-.164*w),amber,.81,0,.32,pollen)
         put(along(q,side,.164*w),gold,.92,0,.47,pollen)
         put(along(stem,side,-w*.37),honey,1.14,0,1,pollen)
         put(along(stem,side,w*.35),gold,1.11,0,1,pollen)
         index.push(u,u+1,u+2,u+1,u+3,u+2)
       }
       continue
     }
     put(along(q,d,-w),tint,.84,0,.77,pollen)
     put(along(q,side,w).addScaledVector(d,.68*w),tint,1.17,0,1,pollen)
     put(along(q,side,-w).addScaledVector(d,.68*w),tint,.93,0,.92,pollen)
     index.push(k,k+1,k+2,k,k+2,k+3,k,k+3,k+1,k+1,k+3,k+2)
   }
 }
 function mountain(){
   const a=random(0,tau),top=radial(a,random(.072,.204),.91)
   stalk(origin,top,.008,.0042,olive,7,lod(5,3),radial(a+1.5,.041,.097))
   daisy(top,radial(a+.5,[.43,.68,.88][slot],1).normalize(),[.104,.096,.112][slot],false)
   if(slot!==1){
     const q=a+2.31,off=radial(q,.239,.59+slot*.071)
     stalk(origin,off,.006,.0039,olive,4,3,radial(q+1,.029,.054))
     daisy(off,radial(q,.63,1).normalize(),.079,true)
   }
   for(let i=0;i<lod(13,9);i++){
     const color=jade.clone().lerp(C(0xaeb39c),random(.12,.67))
     blade(origin,i*turn,random(.19,.36),random(.017,.039),random(1.05,1.83),.88,color,lod(5,3),2)
   }
 }
 function poppy(){
   const a=random(0,tau),top=radial(a,.14,.87),n=radial(a+.25,.61,1).normalize(),around=frame(n)
   const stalkPath=stalk(origin,top,.007,.004,olive,8,4,radial(a+1,.08,.081))
   const r=[.164,.152,.177][slot],tint=C([0xe47966,0xc63e47,0xf5a48e][slot])
   const wine=C(0x472437),phase=random(0,tau)
   // Two opposing pairs of ruffled petals close around an off-centre crown.
   for(let i=0;i<4;i++){
     const angle=phase+(i%2)*PI+(i>=2?PI/2:0)+random(-.13,.13)
     ray(along(top,n,i>=2?.035*r:0),n,around,angle,r*random(.94,1.07),r*random(.88,1.03),
       [.72,.89,.61][slot]+(i>=2?.18:0),random(-.54,-.27),tint,lod(6,4),lod(15,9),'paper')
   }
   const cap=along(top,n,.113*r)
   bead(cap,n,r*.223,r*.157,wine,pollen,lod(10,7))
   for(let i=0;i<lod(26,12);i++){
     const d=around(i*turn),end=along(top,d,r*random(.18,.34)).addScaledVector(n,r*random(.22,.39))
     stalk(along(cap,d,r*.102),end,r*.013,r*.008,wine,1,3,origin,pollen)
     bud(end,n,r*.028,r*.061,i%6?wine:gold,pollen,3)
   }
   bead(along(top,n,.26*r),n,.12*r,.141*r,sage,pollen,7)
   const end=radial(a+1.8,.18,.56),axis=radial(a+.2,.69,-1).normalize()
   stalk(stalkPath(.22),end,.005,.003,moss,5,3,radial(a+.34,.168,.063))
   bead(along(end,axis,.031),axis,.03,.045,sage,leaf,6)
   for(let j=0;j<5;j++){
     const b=j*turn,L=random(.14,.225),root=stalkPath(.046+.095*j)
     const rib=stalk(root,along(root,radial(b,1,.8),L),.005,.001,moss)
     for(let i=1;i<=4;i++)for(const sign of [-1,1]){
       blade(rib(i*.19),b+sign*random(.66,1.3),L*(.59-.064*i),.014,.87,.36,moss,lod(3,2),lod(2,1))
     }
   }
 }
 // A common eye and five linked, individually rolled lobes. Build each
 // fused corolla as one continuous surface so the blue throat stays closed.
 function forgetMeNot(base,n,r,color,small){
   const around=frame(n),phase=random(0,tau),flare=random(-.036,.195)
   const at=(a,x,y)=>along(base,n,r*y).addScaledVector(around(a),r*x)
   const center=put(along(base,n,.091*r),C(0xd99848),.91,0,.61,pollen)
   const eye=[],throat=[],valley=[]
   const frost=C(0xfff7df),ink=color.clone().lerp(C(0x273879),.47)
   for(let i=0;i<5;i++){
     const a=phase+i*tau/5
     eye.push(put(at(a,.159,.225),frost,1.34,0,1,pollen))
     throat.push(put(at(a,.287,.187),ink,.76,0,.287,blue))
     valley.push(put(at(a+PI/5,random(.617,.717),.28),color,.78,0,.67,blue))
   }
   for(let i=0;i<5;i++){
     const j=(i+1)%5,b=throat[i],a=phase+i*tau/5
     if(close){
       const rim=put(at(a+PI/5,.152,.204),frost,1.02,0,.93,pollen)
       const seam=put(at(a+PI/5,.282,.205),ink,.78,0,.282,blue)
       index.push(center,eye[i],rim,center,rim,eye[j],eye[i],b,rim,rim,b,seam,
          rim,seam,eye[j],seam,throat[j],eye[j],b,valley[i],seam,seam,valley[i],throat[j])
     }else index.push(center,eye[i],eye[j],eye[i],b,eye[j],b,throat[j],eye[j],b,valley[i],throat[j])
     const curl=random(-.121,.09),roll=random(-.132,.152)
     const extension=random(.9,1.084),shade=random(.94,1.18)
     let last=valley[(i+4)%5]
     const points=close?[-.984,-.77,-.42,0,.42,.77,.984]
       :small?[-.95,-.41,.41,.95]:[-.965,-.564,0,.564,.965]
     const crease=close?put(at(a,.54,.214+.5*(flare+curl)),color,shade*.89,0,.54,blue):b
     if(close)index.push(crease,b,last)
     for(const u of points){
       const s=u*u,t=(1.027-.272*s)*extension
       const p=at(a+.51*u,t,.279+flare*t+curl+.133*s+roll*u)
       if(close)p.addScaledVector(n,.029*r*sin(5*u+3*a))
       const id=put(p,color,shade*(.96+.093*s),u,min(1,t),blue)
       index.push(crease,last,id)
       last=id
     }
     index.push(crease,last,valley[i])
     if(close)index.push(crease,valley[i],b)
   }
 }
 function chatham(){
   for(let i=0;i<lod(9,8);i++){
     const a=i*turn,foot=radial(a,.172,random(.14,.31))
     stalk(origin,foot,.014,.009,jade)
     blade(foot,a,random(.19,.288),random(.102,.149),1.64,random(.86,1.43),
       jade.clone().lerp(sage,random(.013,.25)),lod(7,5),4,true)
   }
   const tint=C([0x7da9dc,0x6d83c6,0x84b1e3][slot])
   for(let j=0;j<2;j++){
     const top=radial(j*PI+random(-.33,.33),random(.091,.17)+j*.092,.834-j*.195)
     stalk(origin,top,.012,.0068,jade,4,lod(5,3),radial(2.5,.048))
     const count=j?lod(9,6):lod(16,11)
     for(let i=0;i<count;i++){
       const z=sqrt(i/count),n=radial(i*turn+random(-.18,.18),1.12*z,1.16-z).normalize()
       const base=along(top,n,random(.101,.158)*(j?.79:1)),r=random(.035,.052)
       stalk(top,along(base,n,.104*r),.0038,.0023,olive)
       const color=tint.clone().lerp(C(0xc6daf2),random(.035,.28))
       forgetMeNot(base,n,r,color,compact||j>0)
     }
   }
 }
 // Small closed buds have their widest part just above the middle.
 function spindle(o,n,L,w,c,tip,sides){
   const around=frame(n),foot=put(o,c,.51,0,0,petal)
   const top=put(along(o,n,L),tip,1.11,0,1,petal)
   const middle=along(o,n,L*.589)
   for(let k=0;k<sides;k++){
     const p=along(middle,around(k*tau/sides),w)
     put(p,c,.87,0,.58,petal)
   }
   for(let k=0;k<sides;k++){
     const a=top+1+k,b=top+1+(k+1)%sides
     index.push(foot,b,a,top,a,b)
   }
 }
 function filament(base,end,side,w,tint,tip){
   const k=put(along(base,side,w),tint,.79,0,.42,pollen)
   put(along(base,side,-w),tint,.79,0,.42,pollen)
   put(along(end,side,w*1.23),tip,1.08,0,1,pollen)
   put(along(end,side,-w*1.23),tip,.96,0,1,pollen)
   index.push(k,k+1,k+2,k+1,k+3,k+2)
 }
 function flax(){
   // Several fans emerge from the crown. As blades age their tips twist and
   // fall outward, while new blades stay folded and close to the vertical.
   const fans=3,count=lod(8,6),steps=lod(9,6)
   for(let j=0;j<fans;j++){
     const a=j*turn+random(-.34,.34),base=radial(a,.068*sqrt(j/fans)),size=random(.84,1.04)
     for(let i=0;i<count;i++){
       const age=i/count,az=a+(i%2?PI:0)+random(-.13,.13)
       const mid=base.clone().add(radial(az,.021*age)),width=random(.015,.025)
       const tone=age>.74&&random()<.45?C(0x97764a):C(0x2e4931).lerp(C(0x8c9348),random(.05,.86))
       const keel=tone.clone().lerp(C(0xb3b679),.15),dry=C(0xac8756)
       const length=size*random(.51,.72),initial=.06+.61*age,last=random(.29,.71)+2.65*age**2
       const bend=random(-.35,.35),roll=random(-.89,.89)
       const direction=t=>initial+(last-initial)*t**2.46
       rows(steps,compact&&i%2?1:2,(t,u,k,col)=>{
         if(k&&!col){
           const z=t-.5/steps,angle=direction(z)
           mid.add(radial(az+bend*z,length*sin(angle)/steps,length*cos(angle)/steps))
           mid.y=max(.013,mid.y)
         }
         const h=az+bend*t,angle=direction(t),s=u*2-1
         const axis=radial(h,sin(angle),cos(angle))
         const w=width*(.72+.28*min(4*t,1))*(1-.992*t**4)
         const side=radial(h+PI/2,1).applyAxisAngle(axis,roll*t)
         const p=along(mid,side,w*s)
         if(!s)p.addScaledVector(axis.cross(side),-w*(.43-.29*t))
         put(p,(s?tone:keel).clone().lerp(dry,.86*age*t**10),(.24+.84*sqrt(t))*(1-.14*s),s,t,leaf)
       })
     }
   }
   // The kōrari leans under the flower clusters. Young, closed buds sit
   // above the older, outward-curving tubes with projecting stamens.
   const a=slot*turn+.55
   const main=stalk(origin,radial(a,[.18,.095,.274][slot],.926),.015,.004,bark,6,4,radial(a+1,.079,.019))
   const red=C(0xd64924),wine=C(0x661f1c),fire=C(0xed7b2e)
   const shoots=6
   for(let k=0;k<shoots;k++){
     const az=k*turn+a+random(-.34,.34),age=1-k/(shoots-1)
     const base=main(.50+.49*k/(shoots-1)),reach=(.047+.12*age)*random(.89,1.13)
     const end=base.clone().add(radial(az,reach,.087+.034*age))
     const branch=stalk(base,end,.0067,.0037,bark,lod(4,3),3,radial(az,.012,-.015))
     const count=lod(7,5)
     for(let j=0;j<count;j++){
       const t=j===count-1?1:(j+random(0,.46))/count,foot=branch(.22+.78*t)
       const b=az+(j%2?1:-1)*random(.33,1.06)
       const n=radial(b,random(.48,.83)+age*.39-.32*t,1).normalize()
       const L=random(.048,.072)*(1.08-.23*t),w=random(.0073,.0098)
       const color=wine.clone().lerp(red,random(.43,.88))
       if(t>.8||age<.14||random()<.115){
         spindle(foot,n,L,w,color,color.clone().lerp(olive,.31),lod(4,3))
         continue
       }
       const side=radial(b+PI/2,1)
       const lip=along(foot,n,L).addScaledVector(up,.19*L)
       const root=put(foot,wine,.59,0,0,petal)
       const around=frame(n)
       const rings=lod(3,2)
       for(let row=0;row<rings;row++){
         const v=row/(rings-1),t=.32+.68*v
         const center=along(foot,n,L*t).addScaledVector(up,.19*L*t*t)
         const tint=color.clone().lerp(fire,.46*v*v)
         for(let i=0;i<3;i++){
           const d=around(tau*i/3),r=w*(.89+.21*sin(v*PI)-.25*v)
           const p=along(center,d,r).addScaledVector(n,v*v*w*(i===0?1.12:-.34))
           put(p,tint,.75+.24*v,0,t,petal)
         }
         for(let i=0;i<3;i++){
           const u=root+1+3*row+i,v=root+1+3*row+(i+1)%3
           if(row===0)index.push(root,v,u)
           else index.push(u-3,v-3,u,v-3,v,u)
         }
       }
       for(const sign of compact?[1]:[-1,1]){
         const tip=along(lip,n,random(.013,.024)).addScaledVector(side,.005*sign)
         filament(along(lip,n,-.007),tip,side,.00125,red,gold)
       }
     }
   }
 }
 function hebe(){
   const buds=C([0x995f81,0x624c8b,0x785481][slot]),corolla=C([0xf3cde0,0xccc2ef,0xf7e5ef][slot])
   const shoots=lod(6,5)
   for(let j=0;j<shoots;j++){
     const a=turn*j+random(-.42,.42),edge=sqrt(j/shoots)
     const h=.72-.31*edge*edge+random(-.038,.048),d=.036+edge*.32
     const base=radial(a,d*.56,h*.36),end=radial(a,d,h)
     stalk(origin,base,.015,.01,bark)
     const branch=stalk(base,end,.01,.004,olive,lod(3,2),3,radial(a,.016,.022))
     const pairs=lod(5,4)
     for(let i=0;i<pairs;i++){
       const t=i/(pairs-1),o=branch(.046+.941*t)
       const dir=a+i*PI/2+random(-.21,.21)
       for(const sign of [0,PI]){
         const length=random(.132,.181)*(1-.42*t**3)
         blade(o,dir+sign,length,length*random(.173,.235),random(.32,.86)+.68*t,random(.15,.49),
           C(0x234c38).lerp(C(0x98b95e),.04+.36*t**3+random()*.09),3,lod(2,1))
       }
     }
     if(j>=3)continue
     const tip=end.clone().add(radial(a,random(.066,.194),random(.209,.279)))
     const spike=stalk(end,tip,.0044,.0018,olive,3,3,radial(a,-.017,-.006))
     const N=lod(19,13),open=lod(14,9)
     for(let i=0;i<N;i++){
       const t=i/(N-1),o=spike(.025+.975*t),az=i*turn+a+random(-.25,.25)
       const n=radial(az,1-t*t*.56,random(.21,.55)+.62*t).normalize()
       const L=(1-.56*t*t)*random(.044,.063)
       const color=buds.clone().lerp(corolla,(1-t)*.62+random(.04,.27))
       if(i>=open){
         if(close)bead(along(o,n,.5*L),n,.312*L,.5*L,buds.clone().lerp(color,.6),petal,5)
         else spindle(o,n,L,L*.313,buds,color,lod(4,3))
         continue
       }
       // Unequal crossed lobes flare around a deep throat. Each pair
       // of opposite leaves below supports an arching flower spike.
       const around=frame(n),phase=random(0,tau)
       const point=(a,r,l)=>along(o,n,L*l).addScaledVector(around(a),L*r)
       const root=put(o,buds,.58,0,0,petal)
       for(let k=0;k<4;k++)put(point(phase+k*PI/2,.205,.73),color,.68,0,.54,petal)
       if(close){
         // A small raised pistil on a pale ring at the base of the lobes.
         const cap=put(along(o,n,.971*L),gold,1.14,0,1,pollen)
         for(let k=0;k<4;k++)put(point(phase+k*PI/2,.059,.77),bone,.86,0,.84,pollen)
         for(let k=0;k<4;k++){
           const b=root+1+k,c=root+1+(k+1)%4,p=cap+1+k,q=cap+1+(k+1)%4
           index.push(b,c,p,p,c,q,p,q,cap)
         }
       }
       const tips=compact?[-.49,.49]:[-.55,0,.55]
       for(let k=0;k<4;k++){
         const b=root+1+k,c=root+1+(k+1)%4,dir=phase+(k+.5)*PI/2
         index.push(root,c,b)
         let prev=b
         const length=random(.89,1.09)*(k===0?.81:1)
         if(close){
           const left=random(.89,.994),right=random(.89,.994)
           const mid=compact?(left+right)*.5:random(.89,.994)
           const seat=put(point(dir,.264,.793),color,.96,0,.71,petal)
           // Follow a rounded rim, with the outer corners turning back
           // towards the throat. Keep each neighbouring lobe distinct.
           for(const s of [-1,-.849,-.495,0,.495,.849,1]){
             const r=length*(.509-.143*s*s-.057*s**6)
             const h=mid+(right-left)*s+.104*s*s+.035*cos(4*s+dir)
             const p=point(dir+.589*s,r,h)
             const edge=put(p,color,1.05+.108*s*s,s,1,petal)
             index.push(seat,edge,prev)
             prev=edge
           }
           index.push(seat,c,prev,seat,b,c)
           continue
         }
         for(const u of tips){
           const p=point(dir+u,(.51-.26*u*u)*length,random(.89,.994)+.14*u*u)
           const id=put(p,color,1.14,u,1,petal)
           if(prev!==b)index.push(b,id,prev)
           prev=id
         }
         index.push(b,c,prev)
       }
       if(!compact||i%3===0){
         const side=around(phase),base=point(phase,.18,.702)
         filament(base,point(phase+.74,.25,1.36),side,.00139,corolla,bone)
         if(!compact&&i%2)filament(base,point(phase+2.11,.33,1.29),side,.00128,corolla,gold)
       }
     }
   }
 }
 function lupin(){
   const lilac=C([0xbbaad7,0xf0c7c0,0xc0cee7][slot]),tint=C([0x4c4284,0x954b69,0x455ca3][slot])
   const a=random(0,tau),top=radial(a,.093,1)
   const spike=stalk(origin,top,.009,.003,moss,8,4,radial(a+1,.036,.024))
   const count=lod(43,29)
   for(let j=0;j<count;j++){
     const t=(j+random(0,.36))/count,az=j*turn+random(-.25,.25)
     const foot=spike(.51+.49*t),L=.074*(1-.75*t*t)*random(.87,1.08)
     const n=radial(az,1,.21+.89*t).normalize(),around=frame(n)
     const root=along(foot,n,L*.49),color=tint.clone().lerp(lilac,.09+.46*t+random()*.13)
     bud(foot,n,L*.31,L,color)
     if(t>.89)continue
     ray(root,n,around,PI/2,L*.73,L*.57,.74,-.54,color,2,2)
     for(const sign of [-1,1])ray(root,n,around,PI/2+sign*2.06,L*.58,L*.37,.89,-.19,lilac,lod(2,1),lod(2,1))
     bud(along(root,n,.41*L),n,L*.11,L*.138,j%4?bone:gold,pollen,3)
   }
   for(let i=0;i<5;i++){
     const az=i*turn,root=spike(.066+i*.081),end=radial(az,.158,.148+i*.095)
     stalk(root,end,.005,.0027,moss)
     for(let j=0;j<7;j++)blade(end,az+j*tau/7,.182,.026,random(.29,.75),.27,jade,lod(4,3),lod(2,1))
   }
 }
 const forms={daisy:mountain,poppy,chatham,hebe,flax,lupin}
 if(!Object.hasOwn(forms,kind))throw new RangeError('Unknown flower species '+kind)
 forms[kind]()
 const g=new T.BufferGeometry()
 let top=0
 for(let i=1;i<pos.length;i+=3)top=max(top,pos[i])
 for(let i=0;i<pos.length;i++)pos[i]/=top
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('detail',new T.Float32BufferAttribute(detail,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(index)
 g.computeVertexNormals()
 g.computeBoundingSphere()
 g.boundingSphere.radius+=.09
 return g
}

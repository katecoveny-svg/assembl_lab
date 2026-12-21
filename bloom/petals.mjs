// A specimen is a single indexed mesh, scaled to one metre and instanced by
// the walk. The local frame follows each individual leaf or corolla. The
// detail channels hold its signed width, base-to-tip position and tissue.
const {sin,cos,PI,sqrt,min,max,abs}=Math
const tau=PI*2,turn=PI*(3-sqrt(5))
const leaf=1,stem=2,petal=3,pollen=4

export function blossom(T,kind,variant=0,compact=false){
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
 // The shoulder of a Chatham leaf wraps behind the petiole. Narrow leaves
 // instead cup either side of a gently curling central rib.
 function blade(base,a,length,width,lift,fall,tone,n,m,heart=false){
   const bend=random(-.26,.26),tilt=random(-.42,.42),phase=random(0,tau)
   rows(n,m,(v,u)=>{
     const s=u*2-1,t=heart?.5-.5*cos(v*PI):v
     const az=a+bend*t*t
     const f=max(0,sin(PI*t))**(heart?.44:.68)
     const w=width*(.017+f*(heart?1.28-.68*t:.68+.52*t))
     const notch=heart?.74*w*s*s*(1-t)**3:0
     const wave=heart?.078*sin(19*t+phase+2*s):.026*sin(9*t+phase)
     const p=radial(az,length*t*(.78+.22*t)-notch,length*t*(lift-fall*t)-notch*.45)
     p.add(base).add(radial(az+PI/2,s*w*(1+wave),w*(s*tilt+s*s*(.26+wave))))
     put(p,tone,(.36+.68*sqrt(t))*(1-.13*s+.07*s*s),s,t,leaf)
   })
 }
 function ray(o,n,around,a,length,width,upturn,down,tint,steps,cols,shape='round'){
   const d=around(a),side=around(a-PI/2)
   const bend=random(-.21,.21),twist=random(-.27,.27),tone=random(.81,1),phase=random(0,tau)
   const daisy=shape==='ray',paper=shape==='paper'
   rows(steps,cols,(t,u)=>{
     const s=2*u-1,ss=s*s
     const w=width*(.055+.945*sin(t*(paper?2.04:daisy?2.34:2.46))**.65)
     const pleat=paper?sin(s*11.3+phase+t*1.31)+.46*sin(s*17.4-t*1.8):0
     const fold=paper?(.042*pleat+.077*sin(3.6*s+phase))*t*t:0
     const rim=paper?.28*ss+.04*ss*ss:daisy?.085*ss+.021*cos(6.28*s):.18*ss
     const x=t*length*(1-rim*t*t+.47*fold+.028*pleat*t**4)
     const y=length*t*(upturn+down*t+fold)+w*((paper?.16:.29)*ss+twist*s)
     const z=w*(s*(daisy?1-.36*t**8:1)+bend*t*t)
     const p=along(o,d,x).addScaledVector(n,y).addScaledVector(side,z)
     put(p,tint,tone*(.255+.63*sqrt(t)+.09*ss),s,t,petal)
   })
 }
 function daisy(top,n,radius,small){
   const around=frame(n),count=small?lod(14,12):lod(19,17)
   const tint=C([0xfff9ed,0xfff3e7,0xfffdf8][slot])
   bead(along(top,n,-.059*radius),n,radius*.32,radius*.13,moss,leaf,6)
   // The staggered shorter rays curl towards the disk as the outer ones age.
   for(let row=0;row<(small?1:2);row++){
     const N=row?count-3:count
     for(let i=0;i<N;i++){
       const a=tau*(i+row*.47)/N+random(-.05,.05)
       ray(top,n,around,a,radius*(row?.82:1)*random(.83,1.075),radius*(small?.169:.117),
         random(.13,.37)+row*.13,random(-.51,-.14),tint,small?3:lod(5,4),small&&compact?1:2,'ray')
     }
   }
   const center=along(top,n,radius*.063),N=small?lod(23,10):lod(62,31)
   bead(center,n,radius*.306,radius*.147,amber,pollen,small?6:lod(11,8))
   for(let i=0;i<N;i++){
     const t=sqrt(i/N),d=around(i*turn)
     const p=along(center,d,radius*.295*t).addScaledVector(n,radius*.135*sqrt(1-t*t))
     bud(p,along(n,d,.88*t*t).normalize(),radius*(small||compact?.058:.037),radius*random(.038,.081),
       t<.35||i%7===0?amber:gold,pollen,3)
   }
 }
 function mountain(){
   const a=random(0,tau),top=radial(a,random(.058,.172),.91)
   stalk(origin,top,.008,.0042,olive,7,lod(5,3),radial(a+1.5,.02,.076))
   daisy(top,radial(a+.5,[.43,.68,.88][slot],1).normalize(),[.104,.096,.112][slot],false)
   if(slot!==1){
     const q=a+2.31,off=radial(q,.22,.61+slot*.053)
     stalk(origin,off,.006,.0039,olive,4,3,radial(q+1,0,.054))
     daisy(off,radial(q,.63,1).normalize(),.079,true)
   }
   for(let i=0;i<lod(15,10);i++){
     const color=jade.clone().lerp(C(0x9eaa82),random(.09,.63))
     blade(origin,i*turn,random(.19,.36),random(.022,.048),random(1.05,1.83),.88,color,lod(5,3),2)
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
 function chatham(){
   for(let i=0;i<lod(10,8);i++){
     const a=i*turn,foot=radial(a,.172,random(.14,.31))
     stalk(origin,foot,.017,.011,jade,2)
     blade(foot,a,random(.19,.288),random(.12,.16),1.64,random(.86,1.43),
       jade.clone().lerp(sage,random(.013,.25)),lod(7,5),4,true)
   }
   const tint=C([0x77a2d2,0x687ebd,0x86adde][slot])
   for(let j=0;j<2;j++){
     const top=radial(j*PI+random(-.33,.33),random(.091,.17)+j*.092,.834-j*.195)
     stalk(origin,top,.017,.009,jade,4,lod(5,3),radial(2.5,.048))
     const count=j?lod(9,6):lod(16,11)
     for(let i=0;i<count;i++){
       const z=sqrt(i/count),n=radial(i*turn+random(-.18,.18),1.12*z,1.16-z).normalize(),around=frame(n)
       const base=along(top,n,random(.102,.166)*(j?.79:1)),r=random(.035,.049)
       stalk(top,base,.0038,.0023,olive)
       const color=tint.clone().lerp(C(0xc6daf2),random(.02,.31))
       for(let k=0;k<5;k++)ray(base,n,around,k*tau/5,r,r*.605,.71,-.45,color,2,2)
       bud(base,n,.286*r,.44*r,bone,pollen)
     }
   }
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
   const a=slot*turn+.55,main=stalk(origin,radial(a,[.19,.078,.27][slot],.94),.013,.005,bark,6,4,radial(a+1,.027,.012))
   const red=C(0xcc3726),wine=C(0x702824)
   for(let k=0;k<6;k++){
     const base=main(.54+k*.082),az=k*turn+a
     const branch=stalk(base,base.clone().add(radial(az,.165-.015*k,.05+.009*k)),.006,.003,bark,2,3,V(0,-.012,0))
     const count=lod(7,5)
     for(let j=0;j<count;j++){
       const foot=branch(.27+.68*j/(count-1)),b=az+(j%2?1:-1)*random(.24,.88)
       const axis=radial(b,random(.17,.76),1).normalize(),tip=along(foot,axis,random(.036,.064))
       const tint=wine.clone().lerp(red,min(1,random(.15,.83)+k*.093))
       stalk(foot,tip,.0063,.008,tint,lod(2,1),3,radial(b,-.004),petal)
       if(!compact||j%2===0){
         const end=along(tip,axis,.016)
         stalk(tip,end,.0014,.0009,red,1,3,origin,pollen)
         bud(end,axis,.0026,.005,gold,pollen,3)
       }
     }
   }
 }
 function hebe(){
   const buds=C([0x8d6486,0x675585,0x906e99][slot]),corolla=C([0xedcdda,0xd3c6ea,0xf7ebf3][slot])
   const shoots=lod(6,5)
   for(let j=0;j<shoots;j++){
     const a=turn*j+random(-.42,.42),edge=sqrt(j/shoots)
     const h=.72-.31*edge*edge+random(-.038,.048),d=.036+edge*.32
     const base=radial(a,d*.56,h*.36),end=radial(a,d,h)
     stalk(origin,base,.015,.01,bark)
     const branch=stalk(base,end,.01,.004,olive,3,3,radial(a,.016,.022))
     const pairs=lod(6,5)
     for(let i=0;i<pairs;i++){
       const t=i/(pairs-1),o=branch(.046+.92*t)
       const dir=a+i*PI/2+random(-.19,.19)
       for(const sign of [0,PI]){
         const length=random(.115,.176)*(1-.49*t**3)
         blade(o,dir+sign,length,length*.276,random(.26,.96)+.49*t,.27,
           C(0x234c38).lerp(C(0x98b95e),.06+.46*t**3+random()*.12),3,lod(2,1))
       }
     }
     if(j>=3)continue
     const tip=end.clone().add(radial(a,random(.06,.17),random(.245,.328)))
     const spike=stalk(end,tip,.005,.0024,olive,3,3,radial(a,-.011,-.014))
     const N=lod(21,15)
     for(let i=0;i<N;i++){
       const t=i/N,o=spike(.036+.96*t),n=radial(i*turn+a,1,.2+.71*t).normalize()
       const length=(1-.63*t*t)*random(.044,.061)
       const color=buds.clone().lerp(corolla,(1-t)*.81)
       bud(o,n,length*.29,length,color)
       if(t>.76)continue
       const base=along(o,n,length*.68)
       if(compact)bud(base,n,length*.47,length*.43,corolla)
       else{
         const around=frame(n)
         for(let k=0;k<4;k++)ray(base,n,around,k*PI/2,length*.49,length*.33,.58,-.12,color,1,1)
         bud(base,n,length*.083,length*.58,bone,pollen,3)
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

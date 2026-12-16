// The plan and the painter reconstruct exactly the same positions from a shared link.
import {rng,tools} from './meadow.mjs'
const {sin,cos,hypot,min,max,abs}=Math
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const ease=t=>t*t*(3-2*t)
export {angle,eye,stand,lens,half,habitat,foot}
const angle=.128,eye=1.39,stand=4.58
const lens=a=>47+8*clamp((1.05-a)*1.5)
const half=a=>Math.tan(lens(a)*Math.PI/360)
// A common camera for saved strokes. Reproject on resize without changing metres.
function foot(u,v,aspect,level,legacy=false){
 const q=(2*v-1)*half(aspect),dy=sin(angle)+q*cos(angle)
 const ray=(eye-level)/max(legacy?.14:.01,dy)
 const depth=clamp(ray*(cos(angle)-q*sin(angle)),1.82,8.22)
 const x=(u-.5)*2*aspect*half(aspect)*depth/(cos(angle)-q*sin(angle))
 return {x:clamp(x,-7.75,7.75),z:stand-depth}
}

// Project the target on the ground back to a normalised brush coordinate.
export function markAt(x,z,aspect,kind,size){
 const level=['erase','pond','fish'].includes(kind)?.025:.13+.27*size/22
 const d=stand-z, dy=eye-level, width=2*half(aspect)*(d*cos(angle)+dy*sin(angle))
 return {x:.5+x/(width*aspect),y:.5+(dy*cos(angle)-d*sin(angle))/width}
}
// The edge is broken at several scales. Pool stamps form a union and an
// eraser fills over earlier water. A spatial index bounds per-vertex work.
function field(patches){
 const bins=new Map()
 for(const p of patches){
   for(let i=Math.floor(p.x-p.rx-.51);i<=p.x+p.rx+.51;i++)
    for(let j=Math.floor(p.z-p.rz-.51);j<=p.z+p.rz+.51;j++){
     const k=i*100+j
     if(!bins.has(k))bins.set(k,[])
     bins.get(k).push(p)
    }
 }
 return (x,z)=>{
   let d=1
   const nearby=bins.get(Math.floor(x)*100+Math.floor(z))
   if(nearby){
     const ripple=.064*sin(4.9*x+2.74*z)+.043*sin(7*z-2.31*x)+.019*sin(14.7*x+9.2*z)
     for(const p of nearby){
       const u=(x-p.x)/p.rx,v=(z-p.z)/p.rz
       const distance=(Math.sqrt(u*u+v*v)-1)*min(p.rx,p.rz)+ripple*min(1,p.rx)
       // Blend intersecting edges over a palm's width. Preserve stroke
       // order so a subsequent pool still cuts through an eraser mark.
       const a=p.dry?-d:d
       const join=max(0,.11-abs(a-distance))
       const merged=min(a,distance)-join*join/.44
       d=p.dry?-merged:merged
     }
   }
   const roll=.027*sin(3.9*x+.83*z)+.015*sin(8.1*z-4*x)+.005*sin(x*19+z*6.2)
   const dry=ease(clamp((d+.084)*2.48))
   // Keep the tide line shallow, including at the base of raised banks.
   const inland=.119+roll+.21*ease(clamp((abs(x)-1.5)*.45))+.034*cos(2*x-z)
   return dry*inland+(1-dry)*(-.329*ease(clamp(-d*1.87))-.019+.23*roll)
 }
}
function habitat(state,replay){
 const r=rng(state.seed),flora=[],fauna=[],pools=[],stones=[],meadow=[]
 const stamp=(x,z,rx,rz,dry=false)=>pools.push({x,z,rx,rz,dry})
 const animal=(kind,x,y,z,h,seed)=>fauna.push({kind,x,y,z,h,seed})
 const specimen=(kind,x,z,h,born=-5)=>flora.push({kind,x,z,h,born,seed:Math.floor(r()*100000)})
 if(!state.empty){
   if(state.seed===742){
     // A deep reach below the cascade, a shallow stone spur and a
     // narrower return to the right. Plan and Paint share this contour.
     stamp(-.52,.13,1.42,1.61)
     stamp(.83,-.39,1.31,1.17)
     stamp(1.04,.54,.72,.83)
     stamp(-1.93,.15,.57,.57)
     stamp(-.74,1.72,.65,.46,true)
     stamp(.12,1.49,.55,.59)
   }else{
     stamp(-.13,.11,1.82,1.54)
     stamp(1.12,-.52,.97,.96)
   }
   const drifts=state.seed===742?[
     [-1.53,1.68,.46,'daisy',19],[-1.05,2.25,.37,'grass',8],[1.05,1.76,.32,'chatham',15],
     [1.84,1.12,.56,'hebe',9],[2.39,-.49,1.11,'flax',5],[-2.43,.39,.65,'fern',6],
     [-2.56,-.61,.68,'hebe',9],[-2.04,-1.72,.66,'grass',7],[-1.29,-1.98,.45,'daisy',13],
     [.86,-1.91,.64,'grass',12],[1.92,-1.74,.46,'daisy',11],[2.5,.51,.63,'grass',9],
     [-.83,2.28,.35,'chatham',10],[1.61,2.12,.55,'flax',3],[2.34,-1.98,.63,'lupin',5],
     [-2.55,1.35,.81,'grass',5],[-.21,-1.88,.4,'chatham',14],[.44,2.22,.34,'daisy',5]
   ]:[
     [-1.42,1.68,.51,'daisy',15],[-1,2.22,.61,'poppy',6],[1.05,1.74,.46,'chatham',12],
     [1.73,1.17,.76,'lupin',8],[2.6,-.6,.92,'flax',4],[-2.34,.29,.73,'hebe',8],
     [-2.72,-.5,.93,'lupin',7],[-1.6,-1.47,.6,'poppy',7],[-1.68,-1.84,.66,'daisy',9],
     [.92,-1.85,.46,'daisy',9],[1.88,-1.57,.53,'hebe',6],[2.62,.47,.67,'daisy',11],
     [-.54,2.42,.36,'daisy',6],[.79,2.34,.55,'poppy',5],[2.31,-1.83,.8,'lupin',6],
     [-2.7,1.4,.91,'flax',3],[-.52,-1.86,.4,'chatham',6],[.27,1.92,.28,'daisy',6]
   ]
   const choices=['daisy','chatham','hebe','poppy','lupin']
   for(const [a,b,h,kind,count] of drifts){
     const k=state.seed===742||state.seed===421||r()<.41?kind:choices[Math.floor(5*r())]
     for(let j=0;j<count;j++){
       const t=j*2.4+r(),d=.62*Math.sqrt(j/count)
       specimen(k,a+cos(t)*d,b+sin(t)*d*.56,h*(.67+.53*r()),replay==null?-5:replay+1.1+.35*b+.23*(1+sin(j*7+a*3+b)))
     }
   }
   animal('fantail',-.52,1.13,1.06,.16,42)
   animal('tui',1.33,1.24,-.92,.30,21)
   for(let i=0;i<5;i++)animal('fish',-.92+i*.445,-.085-.034*r(),.53*sin(i*5),.206+.092*r(),i*7+1)
   for(let i=0;i<5;i++){
     const f=flora[[0,16,22,39,104][i]]
     animal('bee',f.x,.155+f.h,f.z,.022,i*5)
   }
 }
 const remove=(items,x,z,s)=>{for(let j=items.length-1;j>=0;j--){
   const p=items[j]
   if(hypot(p.x-x,p.z-z)<s)items.splice(j,1)
 }}
 const a=clamp((state.aspect||1778)/1000,.25,4)
 state.marks.forEach((m,i)=>{
   const k=tools[m.t],s=m.size/22,seed=state.seed+837*i
   const flying=['bee','fantail','tui'].includes(k)
   const edit=k==='erase'||k==='pond'||k==='fish'
   const {x,z}=foot(m.x,m.y,a,edit?.025:.13+.27*s,state.seed!==742)
   const radius=clamp(.008*m.size*(stand-z)*half(a)*min(1,a*1.55),.23,.96)
   if(edit){
     if(k==='erase'){
       // A click on a flower head, fish or flying insect must also erase it.
       for(const items of [flora,fauna])for(let j=items.length-1;j>=0;j--){
         const p=items[j],dz=stand-p.z
         const dy=eye-(p.y??(.12+.55*p.h)),w=2*half(a)*(dz*cos(angle)+dy*sin(angle))
         const u=.5+p.x/(w*a),v=.5+(dy*cos(angle)-dz*sin(angle))/w
         if(hypot((u-m.x)*a,v-m.y)<.006*m.size*min(1,a*1.55))items.splice(j,1)
       }
       remove(fauna,x,z,radius*1.22);remove(flora,x,z,radius*1.22)
     }
     else remove(flora,x,z,radius*.98)
     const size=k==='fish'?max(.64,radius*1.15):radius*1.23
     stamp(x,z,size,size*.97,k==='erase')
     if(k==='fish'&&fauna.filter(p=>p.kind===k).length<12)animal(k,x,-.085,z,.245,seed)
   }else if(flying){
     if(fauna.filter(p=>p.kind===k).length>={bee:18,fantail:4,tui:4}[k])return
     const q=k==='bee'?2.1:3.6
     const v=(2*m.y-1)*half(a)
     animal(k,(m.x-.5)*2*a*half(a)*q,max(k==='bee'?.42:.8,eye-q*(sin(angle)+v*cos(angle))),
       stand-q*(cos(angle)-v*sin(angle)),k==='bee'?.022:k==='tui'?.313:.17,seed)
   }else{
     const count=k==='mix'?3:1
     for(let j=0;j<count;j++){
       const plant=k==='mix'?['daisy','chatham','lupin','hebe','poppy'][(seed+j)%5]:k
       if(k==='mix'&&state.seed===742){
         const theta=seed*2.4+j*2.21,reach=j===0?0:(.095+.09*r())*s
         const group=['daisy','chatham','grass','hebe','daisy','grass','chatham','daisy','lupin']
         specimen(group[(i+j*2)%group.length],x+cos(theta)*reach,z+sin(theta)*reach,s*(.26+.26*r()),replay==null?m.born??-5:replay+2.5+2.5*i/state.marks.length)
       }else specimen(plant,x+(j===0?0:j===1?-.17:.17)*s,z+.053*j,s*(.52+.19*r()),replay==null?m.born??-5:replay+2.5+2.5*i/state.marks.length)
       flora.at(-1).painted=true
     }
   }
 })
 const height=field(pools)
 // Plant water strokes on floating leaves. Roots follow the waterline
 // without modifying the bed, displacing fish or rebuilding the banks.
 const planted=flora.filter(p=>{
   const y=height(p.x,p.z)
   p.y=y-.012
   if(!p.painted)return p.y>.005
   p.afloat=y<-.018
   p.y=max(-.006,p.y)
   return true
 })
 for(let j=fauna.length-1;j>=0;j--){
   const f=fauna[j]
   if(f.kind==='fish'&&height(f.x,f.z)>-.11)fauna.splice(j,1)
 }
 return {height,planted,fauna,stones,meadow,pools,spring:!state.empty}
}

// The plan and the painter reconstruct exactly the same positions from a shared link.
import {rng,tools} from './meadow.mjs?v=bed1'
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
 function add(p){
   for(let i=Math.floor(p.x-p.rx-.51);i<=p.x+p.rx+.51;i++)
    for(let j=Math.floor(p.z-p.rz-.51);j<=p.z+p.rz+.51;j++){
     const k=i*100+j
     if(!bins.has(k))bins.set(k,[])
     bins.get(k).push(p)
    }
 }
 patches.forEach(add)
 function sample(x,z){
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
 sample.add=add
 return sample
}
// The bed is stored in world coordinates. Old links keep their original camera.
export const bedUV=(x,z)=>({x:(x+6)/12,y:(z+3.6)/6.3})
export const bedPoint=m=>({x:m.x*12-6,z:m.y*6.3-3.6})
export const brushRadius=size=>.016*size
function habitat(state,replay){
 const r=rng(state.seed),flora=[],fauna=[],pools=[],stones=[],meadow=[]
 // Replay timing must never consume placement randomness.
 const timing=rng(state.seed ^ 0x5922)
 const height=field(pools)
 const stamp=(x,z,rx,rz,dry=false)=>{
   const patch={x,z,rx,rz,dry}
   pools.push(patch)
   height.add(patch)
 }
 const animal=(kind,x,y,z,h,seed)=>fauna.push({kind,x,y,z,h,seed})
 const specimen=(kind,x,z,h,born=-5)=>flora.push({kind,x,z,h,born,seed:Math.floor(r()*100000)})
 // The old b2 generator chose six-digit seeds. Leave its links untouched.
 const stream=state.bed&&state.seed>=2000000&&state.seed<3000000
 if(stream&&!state.empty){
   // Spring-fed reach on the left. The right-hand clearing stays open to a brush.
   const shift=state.seed===2718281?0:(r()-.45)*.75
   stamp(-1.55+shift,-.13,1.16,.83)
   stamp(-.82+shift,.35,1.06,.74)
   stamp(-1.56+shift,.93,.90,.70)
   stamp(-1.94+shift,1.28,.79,.46)
   stamp(-2.30+shift,1.11,.38,.52)
   stamp(-.86+shift,-.46,.95,.46)
   stamp(-.58+shift,1.25,.60,.41,true)
   animal('fish',-1.42+shift,-.076,.08,.24,58)
   animal('fish',-.89+shift,-.105,.28,.18,3)
   const rows=[
    [-3.56,-1.79,'fern',.83,4,.62],[-2.88,-1.4,'grass',.82,6,.68],
    [-2.48,-1.67,'flax',1.38,2,.38],[-2.89,-.72,'fern',.76,3,.58],
    [-2.18,-.95,'daisy',.49,11,.62],[-1.68,-1.32,'grass',.81,5,.42],
    [-1.32,-1.39,'fern',.79,4,.45],[-.9,-1.2,'chatham',.47,9,.59],
    [-1.22,-2.28,'hebe',.87,4,.65],[-.23,-2.07,'flax',1.36,2,.46],
    [-.28,-1.56,'grass',.88,4,.63],[.17,-1.02,'daisy',.61,12,.74],
    [.85,-1.63,'hebe',.78,7,.61],[1.12,-1.16,'grass',.74,4,.58],
    [1.86,-1.99,'fern',1.,4,.66],[2.57,-1.60,'flax',1.46,3,.6],
    [2.29,-.90,'grass',.9,5,.5],[1.82,-.74,'chatham',.39,9,.54],
    [2.91,-.32,'daisy',.59,13,.7],[3.52,-1.15,'grass',.84,5,.57],
    [3.46,-.07,'hebe',1.,4,.49],[3.05,.46,'fern',.82,4,.58],
    [2.26,.58,'grass',.64,6,.48],[2.48,1.16,'poppy',.64,7,.52],
    [2.11,1.67,'daisy',.58,15,.74],[1.37,1.43,'fern',.68,3,.48],
    [.98,1.14,'hebe',.57,5,.46],[.65,1.63,'grass',.66,4,.54],
    [.20,1.47,'daisy',.49,11,.55],[-.35,1.76,'chatham',.43,10,.57],
    [-.88,2.04,'fern',.67,3,.4],[-1.45,2.16,'grass',.66,4,.51],
    [-2.25,1.98,'daisy',.55,10,.65],[-2.95,1.66,'fern',.77,3,.59],
    [-3.39,.72,'hebe',.88,4,.5],[-3.28,.2,'daisy',.50,9,.47],
    [-3.75,-.23,'grass',.92,5,.55],[.18,-.32,'grass',.49,3,.32],
    [.31,-.11,'chatham',.37,5,.25],[-2.55,.52,'grass',.58,4,.34],
    [-.33,-.95,'fern',.58,2,.3],[.26,.87,'grass',.42,3,.32]
   ]
   for(const [x,z,k,h,n,width] of rows){
    const kind=state.seed!==2718281&&k==='daisy'&&r()<.5?(r()<.55?'lupin':'poppy'):k
    for(let i=0;i<n;i++){
     const a=i*2.39996+r()*.71,w=Math.sqrt((i+.1)/n)*width*(.75+r()*.38)
     const dx=w*cos(a),dz=w*sin(a)*.68+dx*.26*sin(x*2)
     specimen(kind,x+dx,z+dz,h*(.65+.51*r())*(kind==='lupin'?1.35:1),
      replay==null?-5:replay+.4+.19*(z+2)+timing())
    }
   }
 }else if(state.bed&&!state.empty){
   const bank=[
     [-1.68,-2.28,'grass',.93,7],[-1.03,-2.13,'chatham',.53,10],[-.49,-2.23,'fern',.84,6],
     [.48,-2.32,'flax',1.42,3],[1.35,-2.1,'grass',1.01,7],[1.07,-1.9,'daisy',.59,11],
     [-1.78,-.59,'grass',.74,5],[-1.63,-.68,'chatham',.49,7],[-1.86,.36,'fern',.91,4],
     [.78,1.77,'chatham',.54,10],[1.13,1.71,'fern',.88,5],[1.74,1.23,'grass',.8,5],
     [-1.47,-1.72,'flax',1.17,3],[-1.19,-1.4,'fern',.73,6],[-.99,-1.21,'daisy',.55,15],
     [-.6,-1.57,'grass',.64,9],[.02,-1.86,'hebe',.96,7],[.64,-1.75,'grass',.68,8],
     [.71,-1.4,'chatham',.4,11],[1.22,-1.12,'fern',.71,5],[1.56,-.66,'grass',.78,6],
     [1.34,-.24,'daisy',.48,12],[1.7,.03,'hebe',.9,5],[2.25,-.32,'flax',1.32,4],
     [2.54,.45,'grass',.82,9],[2.18,.63,'chatham',.48,10],[-2.35,-1.13,'hebe',.9,7],
     [-2.64,-.7,'fern',.78,5],[-2.45,-.21,'daisy',.52,11],[-1.53,1.01,'grass',.57,5],
     [-1.19,1.21,'daisy',.41,10],[-.58,1.42,'fern',.61,4],[.02,1.62,'grass',.57,6]
   ]
   for(const [x,z,k,h,n] of bank)for(let i=0;i<n;i++){
     const a=i*2.4+r(),w=Math.sqrt(i/n)*(.32+r()*.18)
     specimen(k,x+w*cos(a),z+w*sin(a)*.78,h*(.7+.5*r()),replay==null?-5:replay+.35+timing())
   }
 }else if(!state.empty){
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
 // A spatial hash keeps dense strokes from planting on top of themselves.
 const occupied=new Map(),cell=(i,j)=>i*1000+j
 const spacing=k=>k==='flax'?.24:k==='fern'||k==='grass'||k==='hebe'?.143:.085
 function register(p){
   const k=cell(Math.floor(p.x*4),Math.floor(p.z*4))
   if(!occupied.has(k))occupied.set(k,[])
   occupied.get(k).push(p)
 }
 function crowded(x,z,kind){
   const i=Math.floor(x*4),j=Math.floor(z*4)
   for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
     const list=occupied.get(cell(a,b))
     if(list?.some(p=>(p.x-x)**2+(p.z-z)**2<((spacing(kind)+spacing(p.kind))*.5)**2))return true
   }
   return false
 }
 function resetRoots(){
   occupied.clear()
   if(stream){
     for(let i=flora.length-1;i>=0;i--){
       const p=flora[i]
       if(height(p.x,p.z)<=.017)flora.splice(i,1)
     }
   }
   flora.forEach(register)
 }
 // Keep the swim ellipse and a margin for the body below the waterline.
 // Solve only when rebuilding the habitat, never in the animation loop.
 function swim(fish){
   // In shallow water swim nearer the surface before abandoning a pool.
   for(const depth of [fish.y,-.054])for(const scale of [1,.8,.6,.4,.2,.08]){
     let clear=true
     for(let n=0;n<20;n++){
       const angle=n*Math.PI/10
       const x=fish.x+.31*scale*cos(angle),z=fish.z+.19*scale*sin(angle)
       // The head and tail are tangent to the path, not radial.
       const u=-.31*sin(angle),v=.19*cos(angle),q=fish.h*.47/hypot(u,v)
       if(height(x,z)>depth-.028||height(x+u*q,z+v*q)>depth-.012||
          height(x-u*q,z-v*q)>depth-.012){
         clear=false
         break
       }
     }
     if(clear){fish.reach=scale;fish.y=depth;return true}
   }
   return false
 }
 function clearStranded(x,z,radius){
   for(let i=fauna.length-1;i>=0;i--){
     const f=fauna[i]
     if(f.kind!=='fish'||(radius!=null&&hypot(f.x-x,f.z-z)>radius+.8))continue
     if(height(f.x,f.z)>-.11||(stream&&!swim(f)))fauna.splice(i,1)
   }
 }
 if(state.bed)resetRoots()
 const a=clamp((state.aspect||1778)/1000,.25,4)
 state.marks.forEach((m,i)=>{
   const k=tools[m.t],s=m.size/22,seed=state.seed+837*i
   const flying=['bee','fantail','tui'].includes(k)
   const edit=k==='erase'||k==='pond'||k==='fish'
   const {x,z}=state.bed?bedPoint(m):foot(m.x,m.y,a,edit?.025:.13+.27*s,state.seed!==742)
   const radius=state.bed?brushRadius(m.size):clamp(.008*m.size*(stand-z)*half(a)*min(1,a*1.55),.23,.96)
   if(edit){
     if(k==='erase'){
       // A click on a flower head, fish or flying insect must also erase it.
       if(!state.bed)for(const items of [flora,fauna])for(let j=items.length-1;j>=0;j--){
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
     if(state.bed)resetRoots()
     if(stream&&k==='erase')clearStranded(x,z,size)
     if(k==='fish'&&fauna.filter(p=>p.kind===k).length<12)animal(k,x,-.085,z,.245,seed)
   }else if(flying){
     if(fauna.filter(p=>p.kind===k).length>={bee:18,fantail:4,tui:4}[k])return
     if(state.bed){
       animal(k,x,k==='bee'?.64:1.14,z,k==='bee'?.022:k==='tui'?.313:.17,seed)
       return
     }
     const q=k==='bee'?2.1:3.6
     const v=(2*m.y-1)*half(a)
     animal(k,(m.x-.5)*2*a*half(a)*q,max(k==='bee'?.42:.8,eye-q*(sin(angle)+v*cos(angle))),
       stand-q*(cos(angle)-v*sin(angle)),k==='bee'?.022:k==='tui'?.313:.17,seed)
   }else{
     if(state.bed){
       // New meadow links let a planting stroke reclaim the shallows.
       if(stream&&pools.length&&height(x,z)<.025){
         stamp(x,z,max(.235,radius*1.15),max(.235,radius*1.1),true)
         clearStranded(x,z,max(.235,radius*1.15))
       }
       const rand=rng(seed),count=Math.max(1,Math.round(radius*radius*(k==='mix'?46:24)))
       const mix=['daisy','grass','chatham','daisy','hebe','grass','chatham']
       for(let j=0;j<count&&flora.length<950;j++){
         const a=rand()*Math.PI*2,d=j?Math.sqrt(rand())*radius:0
         const u=x+d*cos(a),v=z+d*sin(a)
         const drift=sin(u*4+v)+cos(v*5-u*.8)
         const pick=rand()<.6?drift>.54?'daisy':drift<-.55?'chatham':'grass':mix[Math.floor(rand()*mix.length)]
         const kind=k==='mix'?pick:k
         if((stream&&height(u,v)<=.017)||crowded(u,v,kind))continue
         const h=({grass:.56,flax:1.23,hebe:.78,fern:.71,lupin:.89,poppy:.64,daisy:.48,chatham:.39})[kind]
         const birth=replay==null?(m.born??-5):replay+1+3*i/state.marks.length
         specimen(kind,u,v,h*(.72+rand()*.46+.06*drift),birth+rand()*.14)
         register(flora.at(-1))
       }
       return
     }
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
 clearStranded()
 return {height,planted,fauna,stones,meadow,pools,spring:!state.empty&&!state.bed}
}

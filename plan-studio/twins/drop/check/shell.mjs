// Plan coordinates use pixels on the PDF underlay, increasing toward the bottom.
// The model is in metres with +Y up. Opening centres are fractions of a wall.
export const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
export const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
export const foot=(p,[a,b])=>Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(dist(a,b)**2||1)))
export const offset=(p,w)=>dist(p,mix(...w,foot(p,w)))
export function scaleReview(plan){
 const [a,b]=plan.refs
 const m=a?a.length/dist(...a.ends):0
 const check=b?m*dist(...b.ends):0
 const error=b?(check-b.length)/b.length:null
 return {m,check,error}
}
export function build(plan){
 const {m}=scaleReview(plan)
 if(!(m>0&&Number.isFinite(m)))throw Error('Set a written dimension first.')
 const toM=p=>p.map(x=>x*m)
 const walls=plan.walls.map(w=>w.map(toM))
 const pieces=[],solid=[],issues=[]
 const {height,thick,door,windowWidth}=plan
 if(height<2.2||height>8||thick<.06||thick>.6||door<.55||door>3||windowWidth<.3||windowWidth>6)throw Error('Check the highlighted dimensions.')
 for(const [i,w] of walls.entries()){
   const L=dist(...w)
   let prev=0
   function span(a,b,y,h,kind='wall',depth=thick){
     if(b-a<.0001)return
     const line=[mix(...w,a/L),mix(...w,b/L)]
     pieces.push({line,y,h,kind,depth})
     if(!y)solid.push(line)
   }
   for(const o of plan.openings.filter(o=>o.i===i).sort((a,b)=>a.t-b.t)){
     const width=o.type==='door'?door:windowWidth
     const x=L*o.t-width/2,z=x+width
     if(x<prev+.025||z>L-.025){issues.push('Opening clashes on wall '+(i+1)+'. Move it or reduce its width.');continue}
     span(prev,x,0,height)
     span(x,z,2.1,height-2.1)
     if(o.type==='window'){
       span(x,z,0,.85)
       span(x,z,.85,1.25,'glass',.014)
       span(x,z,.81,.045,'timber',thick+.09)
       span(L*o.t-.02,L*o.t+.02,.85,1.25,'timber',.06)
     }
     for(const at of [x-.025,z])span(at,at+.025,o.type==='door'?0:.85,o.type==='door'?2.1:1.25,'timber',thick+.014)
     prev=z
   }
   span(prev,L,0,height)
 }
 const border=[m*plan.size[0],m*plan.size[1]]
 const clear=p=>p.every((x,j)=>x>=.2&&x<=border[j]-.2)&&solid.every(w=>offset(p,w)>=.2+thick*.5)
 const starts=plan.pins.map(toM).filter(clear)
 const move=(p,delta)=>{
   // Small substeps prevent crossing a wall even if a frame stalls.
   const steps=Math.max(1,Math.ceil(Math.hypot(...delta)/.05))
   let q=p
   for(let j=0;j<steps;j++)for(let k=0;k<2;k++){
     const v=q.slice();v[k]+=delta[k]/steps
     if(clear(v))q=v
   }
   return q
 }
 const pts=walls.flat()
 const bounds=[0,1].map(k=>{const x=pts.map(p=>p[k]);return [Math.min(...x)-thick/2,Math.max(...x)+thick/2]})
 return {pieces,solid,starts,issues,clear,move,bounds,m}
}
export function sample(){
 return {size:[1000,840],refs:[{ends:[[120,80],[880,80]],length:7.6},{ends:[[120,80],[120,620]],length:5.4}],
 walls:[[[120,80],[880,80]],[[880,80],[880,620]],[[880,620],[120,620]],[[120,620],[120,80]],[[590,80],[590,620]]],
 openings:[{i:0,t:.30,type:'window'},{i:0,t:.81,type:'window'},{i:1,t:.38,type:'window'},{i:2,t:.64,type:'door'},{i:4,t:.65,type:'door'}],
 pins:[[340,491],[728,480],[393.6,795]],height:2.7,thick:.14,door:.92,windowWidth:1.74}
}

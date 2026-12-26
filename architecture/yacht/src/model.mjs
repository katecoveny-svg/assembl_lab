import {defaults,items} from './equipment.mjs'
// Metres. Stations run from the transom (0) to the stem (1).
export const locations=['Hauraki Gulf','Bay of Islands','Waitematā']
export const initial=(place='')=>({
  ...defaults,location:locations[{bay:1,waitemata:2}[place]??0],
  coating:'Metallic',hardware:'Stainless',style:'Sport cruiser',length:20.4,width:5.5,draft:1.45,hull:'Titanium',stripe:'Champagne',light:'Sunset',
  deck:'Teak',trim:'Walnut',fabric:'Oyster',glass:'Smoke',sea:'Breeze',
  fenders:0,open:false,cut:false,rates:{}
})
export function station(s,t){
  const x=(t-.5)*s.length
  const z=.5*s.width*(.82+.18*Math.sin(Math.min(t*3,1)*Math.PI/2))*
    (1-Math.pow(t,4.2))**.83
  const y=1.15+.94*t*t+.072*Math.sin(4*t)
  return {x,y,z}
}
export function section(s,t,v,side){
  const {x,y,z}=station(s,t)
  const r=v<=0?.88+v*.38:.88+.115*Math.sin(v*1.85)+.013*Math.sin(v*3.2)
  const h=v<0?v*s.draft:y*v
  return [x-(1-v)*.014*s.length*t**5,h,side*z*r]
}
export const sections=96
export const bands=[-1,-.7,-.38,-.15,0,.052,.1,.19,.33,.5,.68,.79,.9,.96,1]
export function triangle(a,b,c){
  const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((q,i)=>q-a[i])
  return Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/2
}
// Each strip is triangulated once for both the mesh and the schedule.
export function strip(at,n=sections){
  const points=[],indices=[]
  let area=0
  for(let i=0;i<=n;i++){
    const [a,b]=at(i/n)
    const k=points.length
    if(k){
      indices.push(k-2,k-1,k,k,k-1,k+1)
      area+=triangle(points[k-2],points[k-1],a)+triangle(a,points[k-1],b)
    }
    points.push(a,b)
  }
  return {points,indices,area}
}
export function shell(s){
  const sides=[]
  for(const sign of [-1,1])for(let i=1;i<bands.length;i++){
    const lo=bands[i-1],hi=bands[i]
    const part=strip(t=>[section(s,t,lo,sign),section(s,t,hi,sign)])
    sides.push({...part,finish:hi<=0?'below':lo===.052?'stripe':'hull'})
  }
  const deck=strip(t=>[-1,1].map(side=>section(s,t,1,side)))
  const aft=strip(t=>[-1,1].map(side=>section(s,0,t,side)))
  return {sides,deck,aft}
}
export const wing={length:3.2,width:1.18}
export function measures(s){
  const {sides,deck,aft}=shell(s)
  const area=key=>sides.filter(a=>a.finish===key).reduce((n,a)=>n+a.area,0)
  return [
    ['hull',s.hull+' · '+(s.coating||'Metallic')+' · sides and transom','m²',area('hull')+aft.area],
    ['stripe',s.stripe+' · boot stripe','m²',area('stripe')],
    ['deck',s.deck+' · gross deck','m²',deck.area],
    ['terrace',s.deck+' · both terraces','m²',2*wing.width*wing.length],
    ...(s.hardware?[['hardware'+s.hardware,s.hardware+' · rails and fittings','set',1]]:[]),
    ...items(s),
    ...(s.fenders?[['fender','Wilco Mega 8037291','each',s.fenders]]:[])
  ]
}


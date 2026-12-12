export const species = ['Harakeke', 'Tī kōuka', 'Hebe', 'Pōhutukawa', 'Carex testacea','Marlborough rock daisy']
export const brushes = [...species, 'Moss', 'Lawn', 'Gravel', 'Paving', 'Pond']
import {random} from '../../../shared/garden/random.mjs'
export function initial() {
  const items = [], rand = random(33)
  function place(type,x,z){items.push({type,x,z})}
  for(const side of [-1,1]){
    for(let i=0;i<17;i++){
      const z=i*.55-3.8
      place(i%4===1?'Carex testacea':'Hebe',side*((z< -3?4.72:4.03)+rand()*.62),z)
      place(i%3===1?'Harakeke':'Carex testacea',side*(4.83+rand()*.44),z-.5)
      if(i%4===0)place('Tī kōuka',side*(5.4+rand()*.84),z-.9)
    }
    for(let i=0;i<3;i++)place('Pōhutukawa',side*(6.54+rand()*.65),-6.8+i*4.2)
  }
  for(let i=0;i<30;i++){
    const x=-5+i*.31
    place(i%5===0?'Carex testacea':'Hebe',x,2.42+.32*Math.cos(x)+rand()*.45)
    if(i<15)place(i%3?'Hebe':'Harakeke',x,3.68+rand()*.27)
  }
  for(let i=0;i<24;i++)place(i%4===0?"Hebe":"Carex testacea",i*.35-4,3.42+rand()*.34)
  for(let i=0;i<8;i++)place('Hebe',-3.75+i*.3,-2.53)
  for(let i=0;i<17;i++)place('Marlborough rock daisy',i*.365-3.45,2.11+rand()*.18)
  for(let i=0;i<9;i++)place('Marlborough rock daisy',-3.86-rand()*.23,i*.45-2)
  return {length:7,width:3.4,depth:1.5,shelf:1,shape:'Rectangle',x:0,z:0,
    house:9,span:4,height:3,deck:2,finish:'Cedar',stone:'Limestone',
    age:7,month:12,items,rates:{}}
}
// Counterclockwise in ground coordinates. Shelf occupies the left end.
export function outline(s) {
  const a=s.length/2,b=s.width/2
  if(s.shape==='Oval') return Array.from({length:96},(_,i)=>{
    const t=i*Math.PI/48
    return [a*Math.cos(t),b*Math.sin(t)]
  })
  const ring=[[-a,-b],[a,-b]]
  if(s.shape==='L') ring.push([a,0],[a*.3,0],[a*.3,b])
  else ring.push([a,b])
  ring.push([-a,b])
  return ring
}
export function area(ring) {
  return Math.abs(ring.reduce((v,[x,z],i)=>{
    const [u,w]=ring[(i+1)%ring.length]
    return v+x*w-u*z
  },0))/2
}
export function measures(s) {
  const ring=outline(s), water=area(ring)
  const shelf=s.shape==='Oval'?0:s.shelf*s.width
  const edge=ring.reduce((v,[x,z],i)=>{
    const [u,w]=ring[(i+1)%ring.length]
    return v+Math.hypot(x-u,z-w)
  },0)
  const rows=[
    ['Water','L',1000*((water-shelf)*s.depth+shelf*.28)],
    ['Pool surface','m²',water],['Pool edge','m',edge],
    ['Deck','m²',s.house*s.deck],
    ['Opaque walls','m²',(s.house+2*s.span)*s.height],
    ['Glazing','m²',s.house*s.height]]
  for(const name of brushes) {
    const count=s.items.filter(p=>p.type===name).length
    if(count) rows.push([name,species.includes(name)?'each':'m²',species.includes(name)?count:count*.25])
  }
  return rows
}
export function fit(s) {
  return Math.abs(s.x)+s.length/2<=8 && s.z-s.width/2>=-5+s.deck && s.z+s.width/2<=6
}

// Keep the design intact when moving a pool. Flag occupied planting positions
// for review rather than deleting them or charging for submerged planting.
export function conflict(s,{x,z}) {
  if(Math.abs(x)<=s.house/2 && z>=-5-s.span && z<=-5+s.deck)return true
  const a=Math.abs(x-s.x),b=Math.abs(z-s.z)
  const halfL=s.length/2+.19,halfW=s.width/2+.19
  if(s.shape==='Oval')return (a/halfL)**2+(b/halfW)**2<=1
  if(s.shape==='L'&&x>s.x+s.length*.15+.19&&z>s.z+.19)return false
  return a<=halfL&&b<=halfW
}

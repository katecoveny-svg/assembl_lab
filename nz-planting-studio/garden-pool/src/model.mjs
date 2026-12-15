export const species = ['Harakeke', 'Tī kōuka', 'Hebe', 'Pōhutukawa', 'Carex testacea','Marlborough rock daisy','Bougainvillea','Italian cypress','Kōhūhū','Mamaku','Carex comans bronze','Harakeke purpureum']
export const brushes = [...species, 'Moss', 'Lawn', 'Gravel', 'Paving', 'Pond']
import {random} from '../../../shared/garden/random.mjs'
export function initial() {
  const items = [], rand = random(33)
  function place(type,x,z){items.push({type,x,z})}
  place('Mamaku',-5.69,-3.08)
  place('Mamaku',-5.9,-.74)
  place('Mamaku',-5.57,1.54)
  for(let i=0;i<8;i++)place(i%3?'Hebe':'Harakeke',-5.64+.14*rand(),-3.64+.79*i)
  for(let i=0;i<9;i++)place('Bougainvillea',-4.6+.89*i,-4.74)
  for(let i=0;i<5;i++)place('Bougainvillea',-6.35+.39*i,-4.08)
  place('Kōhūhū',-4.78,2.72)
  place('Kōhūhū',5.45,-2.9)
  place('Pōhutukawa',-6.94,-6.1)
  place('Pōhutukawa',6.85,-7.2)
  for(let i=0;i<16;i++){
    const x=-4.5+i*.56
    place(i%3===0?'Hebe':'Carex testacea',x,3.68+rand()*.39)
    if(i%4===0)place('Harakeke',x,4.73+rand()*.2)
  }
  for(const [x,z] of [[-3.84,2.82],[-2.76,3.03],[-2.11,3.16],[-.59,2.86],[.13,3.07],[.74,3.27],[1.28,3.19],[1.92,3.04],[2.51,3.37],[3.18,2.97]])
    place('Carex testacea',x,z)
  for(let i=0;i<16;i++)place('Marlborough rock daisy',i*.42-3.4,2.36+rand()*.54)
  for(const x of [-2.45,-1.68,.67,1.21,1.8,2.69,3.16])place('Marlborough rock daisy',x,2.14+.12*rand())
  for(let i=0;i<9;i++)place('Marlborough rock daisy',-5.06-rand()*.20,i*.43-2)
  for(let i=0;i<11;i++)place(i%3?'Hebe':'Tī kōuka',6.34+rand()*.49,i*.62-3)
  return {length:7,width:3.4,depth:1.5,shelf:1,shape:'Rectangle',x:0,z:0,
    house:9,span:4,height:3,deck:2.9,boards:'Honey',wild:[],finish:'Silvered timber',stone:'Limestone',lining:'Lagoon',cleaner:false,
    endBoards:9,age:7,month:12,light:'Late sun',items,rates:{}}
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
// Board cover includes the 4 mm drainage gap.
export const boardPitch=.126
// Measured runs are shared by both views and the selections schedule.
// 140 mm stock with a nominal 5 mm gap. Keep a consistent pool footprint
// when a narrower or wider board replaces the original end deck.
export const wideDeck=s=>s.boards==='Kwila 140'||s.boards==='Smooth 140'
export function courses(s,ends=false){
  const span=ends?s.endBoards*boardPitch:s.deck
  const pitch=wideDeck(s)?.145:ends?boardPitch:.128
  const n=Math.ceil(span/pitch-1e-8)
  return {count:n,step:span/(n||1),gap:wideDeck(s)?.005:.004,thick:s.boards==='Kwila 140'?.019:s.boards==='Smooth 140'?.032:ends?.042:.039}
}
export const wallCourses=s=>Math.ceil(s.height/.19-1e-8)
export function endDeck(s){
  return {width:s.endBoards*boardPitch,run:s.width+.42,offset:s.length/2+.21}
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
    ['Pool end decks','m²',2*endDeck(s).width*endDeck(s).run],
    ['Opaque walls','m²',(s.house+2*s.span)*s.height],
    ['Glazing','m²',s.house*s.height]]
  if(s.cleaner)rows.push(['Tornax TX35','each',1])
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
export function conflict(s,{x,z,type}) {
  if(Math.abs(x)<=s.house/2 && z>=-5-s.span && z<=-5+s.deck)return !(type==='Bougainvillea'&&z< -4.5&&z> -5)
  const a=Math.abs(x-s.x),b=Math.abs(z-s.z)
  const ends=endDeck(s)
  if(a>=ends.offset&&a<ends.offset+ends.width&&b<=ends.run/2)return true
  const halfL=s.length/2+.21,halfW=s.width/2+.21
  if(s.shape==='Oval')return (a/halfL)**2+(b/halfW)**2<=1
  if(s.shape==='L'&&x>s.x+s.length*.15+.19&&z>s.z+.19)return false
  return a<=halfL&&b<=halfW
}

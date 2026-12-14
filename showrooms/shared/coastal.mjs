import {schema,phase,clamp,csv} from './decision.mjs'

// Design studies only. No partner SKU, price, stock, endorsement or
// manufacturer imagery is implied by the example IDs.
export const provenance='assembl design study · illustrative furniture · 14 Dec 2026'
export const basePath='/showrooms/coastal-house/'
export const rooms=[
  ['Living','./'],['Kitchen','/architecture/house/?house=coastal&view=kitchen'],
  ['Bedroom','/architecture/house/?house=coastal&view=inside'],
  ['Terrace','/architecture/house/?house=coastal&study=summer&view=terrace'],
  ['Pool','/architecture/house/?house=coastal&study=summer&view=pool']
]
export const products=[
  {id:'CH-01',name:'Bay sofa',kind:'Upholstery',size:'3,300 × 1,000 × 950 mm',dims:[3300,1000,950],
   detail:'Three loose backs, a low frame and a fine cord around each cushion. Check the fabric against a physical sample.',
   options:[['Oat wool','#b9a78e'],['Kelp wool','#4b6355'],['Clay linen','#9b4f39']]},
  {id:'CH-02',name:'Cove chair',kind:'Seat and back',size:'900 × 840 × 860 mm',dims:[900,840,860],
   detail:'A curved timber rail carries the padded back. The front legs splay to meet the floor.',
   options:[['Saddle','#966245'],['Bone','#d6c8b2'],['Deep blue','#314852']]},
  {id:'CH-03',name:'Tidal rug',kind:'Woven pile',size:'4,060 × 3,360 mm',
   detail:'Follow the woven border under the chair. Hide the rug to compare the oak floor with the same furniture.',
   options:[['Flax','#d4b994'],['Basalt','#69675e'],['Mist','#b3c2bf']]},
  {id:'CH-04',name:'Shoal table',kind:'Stone top',size:'Ø 1,113 × 395 mm',
   detail:'A soft bullnose catches the window light over a fluted timber base. The smaller side table is a separate styling piece.',
   options:[['Travertine','#ded0b6'],['Pale marble','#eeebe6'],['Honed charcoal','#585851']]},
  {id:'CH-05',name:'Fold throw',kind:'Fringed weave',size:'One throw · folded',
   detail:'The striped hem follows the folds over the arm. Look closely at the fringe in side light.',
   options:[['Olive','#818254'],['Ginger','#a65937'],['Indigo','#39455b']]},
  {id:'CH-06',name:'Reed lamp',kind:'Stem and foot',size:'1,570 mm high',
   detail:'The ribbed shade casts a pool of warm light. Switch it off to check the ambient light on the chair.',
   options:[['Brushed brass','#b99a6d'],['Blackened steel','#373537'],['Pewter','#8a928d']]}
]
export const lights=['Day','Dusk','Neutral']
export const views=['Room','Sofa','Chair','Rug','Table','Throw','Lamp','Across the room']
const spec={light:[0,2,0],view:[0,7,0],selected:[0,5,0],rug:[0,1,1],lamp:[0,1,1],
  pan:[-48,48,0],tilt:[-28,28,0],zoom:[80,200,100],mode:[0,1,0],
  progress:[0,100,0],door:[600,1600,1100],head:[800,2600,2040],turn:[1800,5000,3700],clear:[0,100,25],item:[0,1,0]}
for(const [i,p] of products.entries()){
  spec['f'+i]=[0,p.options.length-1,0];spec['q'+i]=[0,12,0]
}
export const coastal=schema('ch',spec)
export function selection(s){
  return products.flatMap((p,i)=>s['q'+i]?[{id:p.id,name:p.name,finish:p.options[s['f'+i]][0],option:p.id+'-'+(s['f'+i]+1),qty:s['q'+i],size:p.size}]:[])
}
export function describe(s){
  return [lights[s.light]+' light',s.rug?'rug in room':'bare floor',s.lamp?'lamp on':'lamp off'].join(' · ')
}
// Carry a rigid, level piece lengthwise through one straight aperture into
// an empty square. A centred 90° turn needs the full diagonal. The first
// collision solves L cos(a) + W sin(a) = available, not a sampled estimate.
export function fit(s){
  const [length,width,height]=products[s.item].dims
  const allowance=s.clear*2
  const across=s.door-width-allowance,above=s.head-height-allowance
  const diagonal=Math.hypot(length,width)
  const pivot=s.turn-diagonal-allowance
  const gate=Math.min(across,above)>=0
  const ok=gate&&pivot>=0
  const angle=ok?Math.PI/2:s.turn<length+allowance?0:
    Math.atan2(width,length)-Math.acos(clamp((s.turn-allowance)/diagonal))
  const stop=!gate?20:ok?100:angle===0?48:52+30*angle/(Math.PI/2)
  return {length,width,height,diagonal,across,above,pivot,ok,gate,stop,angle,
    reason:across<0?'Door too narrow':above<0?'Door too low':pivot<0?'Turn needs more space':'Clear in this example'}
}
export function pose(s){
  const f=fit(s),t=Math.min(s.progress,f.stop),L=f.length/1000,D=s.turn/1000
  const atGate=L/2+s.clear/1000
  const end=f.stop===48?D-L/2-s.clear/1000:D/2
  const a=Math.min(f.angle,clamp((t-52)/30)*Math.PI/2)
  // Metres from the threshold, which lies at z=0.
  return {...f,x:2.6*phase(t,82,100),z:atGate+1.25*(1-phase(t,0,20))-(atGate+end)*phase(t,20,48),a,
    label:!f.ok&&s.progress>=f.stop?f.reason:t<20?'Approach':t<48?'Through the doorway':t<82?'Quarter turn':t<100?'Into the room':'In position'}
}
export const sizeText=n=>(n<0?Math.ceil(-n)+' mm short':Math.floor(n)+' mm spare')
export const fitText=s=>{
  const f=fit(s)
  return [products[s.item].name+' · '+f.reason,'Door '+s.door+' × '+s.head+' mm','Turn bay '+s.turn+' mm square',
    s.clear+' mm allowance per edge','Width '+sizeText(f.across)+', height '+sizeText(f.above)+', turn '+sizeText(f.pivot)].join(' · ')
}
export const limit='Example dimensions. Level, unpacked furniture and an empty square turn. Check the whole route, packaging and handling with your supplier.'
export function brief(s,url){
  const lines=selection(s)
  return ['Coastal House / Living room',provenance,describe(s),
    ...lines.map(p=>p.qty+' × '+p.name+' · '+p.id+' / '+p.finish+' ('+p.option+') · '+p.size),
    ...(s.mode||s.progress?[fitText(s),limit]:[]),
    'Please confirm physical samples, dimensions, availability, delivery and a price including GST.',
    'Saved view · '+url].join('\n')
}
export function schedule(s,url){
  return csv([['Study','Item ID','Product','Option ID','Finish','Quantity','Unit','Illustrative size','Light','Rug','Lamp','Source','Delivery example','Return link'],
    ...selection(s).map(p=>['Coastal House',p.id,p.name,p.option,p.finish,p.qty,'each',p.size,lights[s.light],s.rug?'In room':'Hidden',s.lamp?'On':'Off',provenance,s.mode||s.progress?fitText(s)+' '+limit:'',url])])
}

// Demonstration allowances including GST in whole NZD. Only the estimator
// computes prices. Neither text extraction nor a model can override rates.
export const defaults = Object.freeze({width:4,depth:3,angle:56,sun:66,finish:'Bronze',light:false,motor:true})
export const bounds={width:[2,6],depth:[2,4],angle:[0,90],sun:[15,85]}
export const finishes=['Bronze','Chalk','Carbon']
export function readConfig(params){
 const out={...defaults}
 for(const [key,[lo,hi]] of Object.entries(bounds)){
  const v=params.get(key)
  if(v && /^\d{1,3}(?:\.\d{1,3})?$/.test(v) && +v>=lo && +v<=hi)out[key]=+v
 }
 for(const key of ['motor','light'])if(['1','0'].includes(params.get(key)))out[key]=params.get(key)==='1'
 if(finishes.includes(params.get('finish')))out.finish=params.get('finish')
 return out
}
export function toParams(config){
 const out=new URLSearchParams()
 for(const k of Object.keys(defaults))out.set(k,typeof defaults[k]==='boolean'?config[k]?'1':'0':String(config[k]))
 return out
}
export const money=n=>new Intl.NumberFormat('en-NZ',{style:'currency',currency:'NZD',maximumFractionDigits:0}).format(n)
export const size=n=>Number(n.toFixed(3)).toString()
export function quote({width,depth,motor,light}){
 for(const [key,n] of Object.entries({width,depth})){
  const [min,max]=bounds[key]
  if(!Number.isFinite(n)||n<min||n>max)throw RangeError('Unsupported '+key)
 }
 // Integer millimetres prevent cents from floating across a rounding boundary.
 const w=Math.round(width*1000),d=Math.round(depth*1000)
 const lines=[
  {label:'Posts and frame',cost:1800},
  {label:'Roof · '+size(w*d/1e6)+' m² × $620',cost:Math.round(w*d*620/1e6)},
  {label:motor?'Motorised blades':'Manual blades',cost:motor?1150:0},
  {label:light?'LED strips · '+size(2*w/1000)+' m × $95':'No LED strips',cost:light?Math.round(2*w*95/1000):0}
 ]
 return {lines,total:lines.reduce((n,it)=>n+it.cost,0)}
}
// The roof footprint is fixed. Offer only cheaper configurations and never
// infer that a smaller roof still covers the customer's deck.
export function options(config,budget,targets=[]){
 const original=quote(config).total
 if(!(budget>0)||budget>=original)return []
 const result=[]
 for(const motor of [config.motor,...(config.motor?[false]:[])]){
  for(const light of [config.light,...(config.light?[false]:[])]){
   if(motor===config.motor&&light===config.light)continue
   const choice={...config,motor,light},price=quote(choice).total
   const changes=[],trade=[]
   if(motor!==config.motor){changes.push('Use manual blades');if(targets.includes('ease'))trade.push('ease')}
   if(light!==config.light){changes.push('Remove LEDs');if(targets.includes('evening'))trade.push('evening')}
   result.push({motor,light,label:changes.join(' and ').replace('and Remove','and remove'),price,saving:original-price,trade})
  }
 }
 return result.sort((a,b)=>Number(a.price>budget)-Number(b.price>budget)||
   (a.price>budget || targets.includes('saving') ? a.price-b.price : a.trade.length-b.trade.length||b.price-a.price))
}

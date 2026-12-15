// Public price comparisons by nominal size. The IDs belong to Assembl.
// A geometry match alone never converts a custom or tiled design to a kit.
export const shellURL='https://www.thermasplash.co.nz/our-pools'
export const shells=[3,4,5,6,7].map(length=>({
  length,sku:'GP-FG-'+length+'X3',unit:'pool',source:'Thermasplash Pools',gst:true,url:shellURL,
  title:'Fibreglass size reference · '+length+' × 3 m · 1.5 m shell · 1.4 m water'
}))
export const shellScope='Indicative pool only · excludes installation, kit, freight, steps, site works and surrounds'
export const shellAge=6*60*60*1000
export function shellFor(s){
  if(s.lining!=='Fibreglass'||s.shape!=='Rectangle'||s.shelf!==0||s.width!==3||s.depth!==1.4)return
  return shells.find(v=>v.length===s.length)
}
export function chooseSize(s,length){
  if(!shells.some(v=>v.length===length))return
  return {...s,length,width:3,shape:'Rectangle',depth:1.4,shelf:0,lining:'Fibreglass'}
}

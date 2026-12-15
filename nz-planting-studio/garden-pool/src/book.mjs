// The only network products are public NZ retail references. These are
// illustrative equivalents, never partner models, contract rates or quotes.
import {shells} from './shells.mjs'
const nursery='https://www.greenleafnurseries.co.nz/shop/'
const plant=(id,sku,title,path,match)=>({id,sku,title,url:nursery+path+'/',match,unit:'plant',gst:true,source:'Greenleaf Nurseries'})
const tile=(id,sku,title,slug,coverage,colour,size,gst=false)=>({
  id,sku,title,coverage,colour,size,match:slug.split('-')[0],gst,unit:'sheet',source:'Tile Trends',
  url:'https://tiletrends.co.nz/product/tiles/'+(id===3639?'floor-and-wall-tiles/':'wall-only-tiles/')+slug+'/'
})
const native='native-trees-and-shrubs/'
const suggested=native+'our-top-recommendations-for-native-trees-and-shrubs/'
export const planting={
  'Tī kōuka':plant(3213,'cora1.0l','Cordyline australis · 1 L',native+'flaxes/cordylineaustraliscabbagetree-1l2560','cordyline australis'),
  Hebe:plant(995151576,'hebsT','Koromiko · Hebe stricta · pot 40/60',suggested+'995151576','hebe stricta'),
  'Harakeke purpureum':plant(3377,'phortpP','Phormium tenax Purpureum · pot',native+'flaxes/phormiumtpurpureumflax-05l','phormium tenax purpureum'),
  'Pōhutukawa':plant(8008,'metexc60','Metrosideros excelsa · pot','trees/evergreens/metrosideros-excelsa-new-zealand-christmas-tree-pohutukawa-red-native-coastal-exposed-dry-sun','metrosideros excelsa'),
  'Carex comans bronze':plant(995151377,'carcobT','Carex comans Bronze · pot','uncategorized/995151377','carex comans bronze'),
  'Kōhūhū':plant(4646,'pitt34','Pittosporum tenuifolium · pot',suggested+'pittosporumtenuifoliumkohuhu-tube','pittosporum tenuifolium'),
  Harakeke:plant(4234,'photen40','Phormium tenax · PB3',native+'flaxes/phormiumtenaxflax-pb3','phormium tenax, flax')
}
export const mosaic={
  'Crystal':{...tile(3639,'CRWH5x5','Crystal White · 50 mm · 32 cm paper-face sheet · clearance','crystal-white-glass-tile-5x5cm',9.77,'#edf4e7',.05333,true),clearance:true},
  'Ocean blue':tile(3656,'LSTLA3613','Stella Ocean Blue · 35 mm','stella-glass-mosaic-tile-ocean-blue-3-5x3-5cm',10.82,'#237492',.038125),
  'Nature green':tile(3654,'LSTLA3608','Stella Nature Green · 35 mm','stella-glass-tile-mosaic-nature-green-3-5x3-5cm',10.82,'#539279',.038125),
  'Aquamarine':tile(3653,'LSTLA3607','Stella Aquamarine · 35 mm','stella-glass-mosaic-tile-aquamarine-3-5x3-5cm',10.82,'#62c9d9',.038125)
}
// Public shelf references in lineal metres. No trade or priority pricing.
const board=(id,sku,title,path,match)=>({id,sku,title,match,unit:'lm',gst:true,source:'ITM Stratford',
  url:'https://www.itmstratford.co.nz/product/'+path+'/'})
export const boards={
  'Smooth 140':board(2872,'15040GTDSM','Premium smooth · 140 × 32 mm','decking-140-x-32-premium-smooth','decking 140 x 32 premium smooth'),
  'Kwila 140':board(17391,'15025KD','Kwila · 140 × 19 mm','decking-140-x-19-kwila','decking 140 x 19 kwila')
}
export const cladding={
  Rustic:board(3154,'22525WRWB','Wellington Rustic · 215 × 19 mm','215-x-19-wellington-rustic-weatherboard-per-metre','215 x 19 wellington rustic weatherboard per metre')
}
export const lists=[Object.values(planting),Object.values(mosaic),[...Object.values(boards),...Object.values(cladding)]]
export const publicProducts=[...lists.flat(),...shells]
export const waterURL='https://assets.watercare.co.nz/media/Residential_Water_Ww_IGC_Charges_Other_Charges_2026_2027_rev_0aa42cb042.pdf#page=1'
export const poolURL='https://baysidepools.co.nz/pool-cost/'
export const freshMS=15*60*1000
export const validity=(snapshot,now)=>Number.isSafeInteger(snapshot?.checked)&&snapshot.checked<=now+60000&&now-snapshot.checked<=freshMS
export function retailLine(entry,product){
  // Match both the immutable and the merchandising identity. A redirect,
  // changed pack or currency is a reason to re-check manually.
  const r=entry,p=r?.prices
  if(!r||r.id!==product.id||r.sku!==product.sku||r.permalink!==product.url||
    r.type!=='simple'||typeof r.name!=='string'||!r.name.toLowerCase().includes(product.match)||
    p?.currency_code!=='NZD'||p?.currency_minor_unit!==2||
    !/^[1-9][0-9]{0,6}$/.test(p.price)||typeof p.price!=='string')return null
  if(product.coverage){
    const spec=(String(r.description)+' '+String(r.short_description)).replace(/<[^>]+>/g,' ').toLowerCase()
    if(!r.name.toLowerCase().includes('sheet')||!spec.includes(product.coverage+'')||
      !spec.includes('swimming pool')||product.gst&&!/includ(?:es|ing) gst/.test(spec))return null
  }
  if(product.clearance&&(!r.on_sale||!Array.isArray(r.categories)||!r.categories.some(v=>v?.slug==='clearance-items')||
    !/32\s*x\s*32\s*cm/i.test(String(r.description))||!/paper face/i.test(r.name)))return null
  if(product.unit==='lm'&&r.name.toLowerCase().trim()!==product.match)return null
  if(r.is_in_stock===false)return {sku:product.sku,status:'out'}
  if(r.is_on_backorder===true)return {sku:product.sku,status:'backorder'}
  if(r.is_in_stock!==true||r.is_purchasable!==true||r.is_on_backorder!==false||r.has_options||r.prices.price_range)return null
  return {sku:product.sku,status:'priced',cents:Number(p.price)}
}

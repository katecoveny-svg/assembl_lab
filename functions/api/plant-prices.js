// Today's shop prices for the garden designer: one fixed list of plants, a paver and bark, and the pool shells. Read only, the same for everybody,
// and nothing about the visitor or their garden is sent anywhere. If a shop does not answer, the page keeps the price it was made with.
import {stock} from '../../garden/stock.mjs'
import {readSizes} from './garden-prices.js'
const groups=Object.entries(Object.groupBy?Object.groupBy(Object.entries(stock),([,p])=>new URL(p.url).origin):Object.entries(stock).reduce((o,e)=>{const k=new URL(e[1].url).origin;(o[k]??=[]).push(e);return o},{}))
// a product only counts if it is still the one we chose: the same number, code, address and name, sold in New Zealand dollars
export function line(entry,p){
 const c=entry?.prices
 if(!entry||entry.id!==p.id||entry.sku!==p.sku||entry.permalink!==p.url||entry.type!=='simple'||typeof entry.name!=='string'||!entry.name.toLowerCase().includes(p.match)||c?.currency_code!=='NZD'||c?.currency_minor_unit!==2||typeof c.price!=='string'||!/^[1-9]\d{2,5}$/.test(c.price))return null
 const cents=Number(c.price)
 if(cents>p.cents*4||cents<p.cents/4)return null
 const result={cents,stock:entry.is_in_stock===false?'out':entry.is_on_backorder===true?'back':entry.is_in_stock===true?'in':'unknown'}
 const max=entry.add_to_cart?.maximum
 if(Number.isSafeInteger(max)&&max>0&&max<9999)result.maximum=max
 return result
}
export async function read([origin,list],load=(...a)=>fetch(...a)){
 try{
  const r=await load(origin+'/wp-json/wc/store/v1/products?per_page=40&include='+list.map(([,p])=>p.id).join(','),{headers:{Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(8500)})
  if(!r.ok||!/^application\/json\b/i.test(r.headers.get('content-type')||''))return []
  const text=await r.text();if(text.length>700000)return []
  const rows=JSON.parse(text);if(!Array.isArray(rows))return []
  return list.map(([k,p])=>[k,line(rows.find(v=>v?.id===p.id),p)]).filter(e=>e[1])
 }catch{return []}
}
export async function onRequest({request}){
 const url=new URL(request.url),headers={'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=900'}
 if(request.method!=='GET'||url.search)return new Response('{}',{status:request.method!=='GET'?405:400,headers:{...headers,'Cache-Control':'no-store'}})
 const [rows,sizes]=await Promise.all([Promise.all(groups.map(g=>read(g))),readSizes()]),items=Object.fromEntries(rows.flat()),pools=Object.fromEntries(sizes.map(s=>[/(\d)X3$/.exec(s.sku)?.[1],s.cents]).filter(e=>e[0]&&e[1]))
 const some=Object.keys(items).length||Object.keys(pools).length
 return new Response(JSON.stringify({checked:Date.now(),items,pools,poolAsOf:sizes[0]?.asOf}),{status:some?200:503,headers:some?headers:{...headers,'Cache-Control':'no-store'}})
}

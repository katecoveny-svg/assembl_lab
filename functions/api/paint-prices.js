// Opt-in, anonymous, single-source lookup. One fixed request, no user
// input or credentials. Send back only the eight public offer facts.
import {shop,product,variants,validPrice,current} from '../../showrooms/shared/paint-packs.mjs'
const limit=6*1024*1024
const marker='<script type="application/ld+json">'
const canonical='<link rel="canonical" href="'+shop+'/"'
const codes=new Map(variants.map(v=>[v.sku,v]))
const matches=new RegExp('"sku"\\s*:\\s*"('+variants.map(v=>v.sku).join('|')+')"','g')
const unknown=sku=>({sku,status:'unavailable',cents:null})
function fact(v,o){
  const cents=Math.round(o.price*100)
  if(o['@type']!=='https://schema.org/Offer'||o.name!==v.name||
    o.url!==v.url||o.sku!==v.sku||o.priceCurrency!=='NZD'||
    !validPrice(cents)||o.price!==cents/100||o.priceValidUntil!=null||
    o.priceSpecification!=null||o.validFrom!=null)return unknown(v.sku)
  if(o.availability==='https://schema.org/OutOfStock')return {sku:v.sku,status:'out',cents:null}
  if(o.availability!=='https://schema.org/InStock')return unknown(v.sku)
  return {sku:v.sku,status:'priced',cents}
}
// The shop lists thousands of unrelated variants. Decode only the fixed
// Product envelope and complete, flat Offer objects for the wanted SKUs.
// Fail closed if this schema, URL, spelling, currency or pack changes.
export function paintList(html){
  if(typeof html!=='string'||html.length>limit)return []
  const start=html.indexOf(marker),end=html.indexOf('</script>',start)
  if(start<0||start>500000||end<0||!html.slice(0,start).includes(canonical)||
     !/property="product:price:currency"\s+content="NZD"/.test(html.slice(0,start)))return []
  const json=html.slice(start+marker.length,end)
  const a=json.indexOf('"offers":['),b=json.lastIndexOf(']')
  if(a<0||a>6000||b<a+10||json.length-b>200)return []
  const from=a+'"offers":['.length
  try{
    const header=JSON.parse(json.slice(0,from)+json.slice(b))
    if(header['@type']!=='Product'||header['@context']!=='https://schema.org'||
      header.name!==product||header.sku!=='1470000'||!Array.isArray(header.offers))return []
    const rows=new Map()
    for(const m of json.matchAll(matches)){
      const sku=m[1],v=codes.get(sku)
      if(rows.has(sku))return []
      const i=json.lastIndexOf('{',m.index),j=json.indexOf('}',m.index)
      if(i<from||j<0||j>=b||j-i>1500||!['[',','].includes(json[i-1])||![']',','].includes(json[j+1]))return []
      const text=json.slice(i,j+1)
      const offer=JSON.parse(text)
      if(new Set(Object.keys(offer)).size!==[...text.matchAll(/"[^"\\]+"\s*:/g)].length)return []
      rows.set(sku,fact(v,offer))
    }
    return variants.map(v=>rows.get(v.sku)||unknown(v.sku))
  }catch{return []}
}
// Report only fixed outcome classes. Never echo an exception, a response
// body, a redirect destination, a cookie or the shopper's request headers.
const unavailable=reason=>({state:'unavailable',reason})
export async function readPaint(load=(...args)=>fetch(...args),clock=Date.now){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),11000)
  let reader,phase='request'
  try{
    const r=await load(shop,{headers:{Accept:'text/html','Cache-Control':'no-cache'},
      redirect:'manual',signal:controller.signal})
    if(controller.signal.aborted)return {state:'timeout'}
    if(r.headers.get('cf-mitigated')==='challenge')return unavailable('challenge')
    if(r.status===401||r.status===403)return unavailable('denied')
    if(r.status===429)return unavailable('throttled')
    if(r.status>=300&&r.status<400)return unavailable('redirect')
    if(r.status!==200)return unavailable('source')
    if(!r.body)return unavailable('empty')
    if(!/^text\/html\b/i.test(r.headers.get('content-type')||''))return unavailable('type')
    const bytes=Number(r.headers.get('content-length')||0)
    if(!Number.isSafeInteger(bytes)||bytes<0||bytes>limit)return unavailable('length')
    const now=clock(),date=Date.parse(r.headers.get('date')),age=Number(r.headers.get('age')||0)
    const asOf=Math.min(date,now-age*1000)
    if(!Number.isSafeInteger(asOf)||date>now+60000||!Number.isSafeInteger(age)||age<0||
      now-asOf>300000)return {state:'stale'}
    phase='stream'
    reader=r.body.getReader()
    phase='encoding'
    const decoder=new TextDecoder('utf-8',{fatal:true})
    let html='',length=0
    while(true){
      phase='stream'
      const {done,value}=await reader.read()
      if(controller.signal.aborted)return {state:'timeout'}
      if(done)break
      length+=value.length
      if(length>limit)return {state:'format'}
      phase='encoding'
      html+=decoder.decode(value,{stream:true})
    }
    phase='encoding'
    html+=decoder.decode()
    phase='verification'
    const entries=paintList(html)
    const book={state:'checked',asOf,checked:clock(),currency:'NZD',gst:true,entries}
    if(!current(book,book.checked)||!entries.some(e=>e.status!=='unavailable'))return {state:'no match'}
    return book
  }catch{return controller.signal.aborted?{state:'timeout'}:unavailable(phase)}
  finally{clearTimeout(timeout);if(reader)await reader.cancel().catch(()=>{})}
}
export async function onRequest({request}){
  const url=new URL(request.url)
  const headers={'Cache-Control':'private, no-store','Content-Type':'application/json; charset=utf-8',
    'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}
  const respond=(status,data={})=>new Response(JSON.stringify(data),{status,headers})
  if(request.method!=='GET')return respond(405)
  if(url.search)return respond(400)
  const origin=request.headers.get('origin')
  if(origin&&origin!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return respond(403)
  const book=await readPaint()
  return respond(book.entries?200:503,book)
}

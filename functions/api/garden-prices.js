// Anonymous read-only lookup of one fixed list, irrespective of the design.
// No upstream credentials, contact, cart, referrer, URL parameter or user data.
import {lists,retailLine} from '../../nz-planting-studio/garden-pool/src/book.mjs'

import {shells,shellURL,shellAge} from '../../nz-planting-studio/garden-pool/src/shells.mjs'

const bare=html=>html.replace(/<[^>]*>/g,' ').replace(/&nbsp;|\s+/g,' ').trim()
// This source publishes an indicative table, not individually identified
// stock. Only the exact nominal rectangular sizes can enter a comparison.
// Nothing from the HTML, cookies or upstream headers is returned to clients.
export function sizeList(html,asOf){
  if(typeof html!=='string'||html.length>1800000||!Number.isSafeInteger(asOf))return []
  const start=html.indexOf('<table'),end=html.indexOf('</table>',start)
  if(start<0||start!==html.lastIndexOf('<table')||end<start||end-start>6800||
    !html.includes('<link rel="canonical" href="'+shellURL+'"')||
    !html.includes('Thermasplash Pools | Fully Insulated Fibreglass Swimming Pools</title>'))return []
  const before=bare(html.slice(Math.max(0,start-8500),start)),after=bare(html.slice(end,end+18500))
  if(!html.includes('Sizes are for indicative pricing')||
    !/1\.5m with 1\.4m water depth across all sizes/.test(before)||
    !/Prices include GST/.test(before)||/exclude[s]? GST|AUD|USD|does not include GST/i.test(before)||
    !/Excludes:\s*Custom steps and seats, delivery,[^.]{0,240}electrical, pipework, any council costs, and installation costs\./.test(after))return []
  const rows=[...html.slice(start,end).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
    .map(([,row])=>[...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(([,s])=>bare(s)))
  if(rows.length!==3||rows.some(row=>row.length!==7)||
    rows[0].join('|')!=='Prices|3mx3m|3mx4m|3mx5m|3mx6m|3mx7m|Round 3m'||
    rows[1][0]!=='Pool Only'||!rows[1].slice(1).every(v=>/^\$[1-9]\d,\d{3}$/.test(v))||
    !/^Installation Kit \+\$[1-9]\d?,\d{3}$/.test(rows[2][0])||rows[2].slice(1).some(Boolean))return []
  const prices=rows[1].slice(1,6).map(s=>Number(s.slice(1).replace(',',''))*100)
  if(!prices.every((v,i)=>!i||v>prices[i-1]))return []
  return shells.map(({sku},i)=>({sku,cents:prices[i],status:'priced',asOf}))
}

export async function readSizes(load=(...args)=>fetch(...args),clock=Date.now,note=()=>{}){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8500)
  const none=state=>{note(state);return []}
  let reader
  try{
    const r=await load(shellURL,{headers:{Accept:'text/html','Cache-Control':'no-cache'},redirect:'manual',signal:controller.signal})
    if(!r.ok||r.status!==200)return none('unavailable')
    if(!/^text\/html\b/i.test(r.headers.get('content-type')||'')||!r.body||Number(r.headers.get('content-length'))>1800000)return none('format')
    // A cached page is a dated public reference only. Use the older of
    // the response Date and the intermediary's declared Age, never "now".
    const now=clock(),date=Date.parse(r.headers.get('date')),age=Number(r.headers.get('age')||0)
    const asOf=Math.min(date,now-age*1000)
    if(!Number.isSafeInteger(asOf)||date>now+60000||!Number.isSafeInteger(age)||age<0||now-asOf>shellAge)return none('stale')
    const decoder=new TextDecoder('utf-8',{fatal:true})
    let html='',length=0
    reader=r.body.getReader()
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      length+=value.length
      if(length>1800000)return none('format')
      html+=decoder.decode(value,{stream:true})
    }
    const rows=sizeList(html+decoder.decode(),asOf)
    note(rows.length?'listed':'no match')
    return rows
  }catch{return none(controller.signal.aborted?'timeout':'unreachable')}
  finally{clearTimeout(timeout);if(reader)await reader.cancel().catch(()=>{})}
}

export async function readList(list,load=(...args)=>fetch(...args),clock=Date.now,note=()=>{}){
  const origin=new URL(list[0].url).origin
  const url=origin+'/wp-json/wc/store/v1/products?include='+list.map(p=>p.id).join(',')
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),8500)
  const none=state=>{note(state);return []}
  try{
    // A new server-side request from a fixed URL. Never pass the visitor's
    // Request or headers through. The Pages runtime has no browser cookie jar.
    const response=await load(url,{headers:{Accept:'application/json'},redirect:'manual',signal:controller.signal})
    if(!response.ok)return none('unavailable')
    if(!/^application\/json\b/i.test(response.headers.get('content-type')||''))return none('format')
    const stamp=Date.parse(response.headers.get('date'))
    const age=Number(response.headers.get('age')||0)
    if(!Number.isFinite(stamp)||Math.abs(clock()-stamp)>300000||!(age>=0&&age<300))return none('stale')
    const bytes=await response.text()
    if(bytes.length>500000)return none('format')
    const values=JSON.parse(bytes)
    if(!Array.isArray(values)||values.length>list.length)return none('list')
    const rows=[]
    for(const item of list){
      const matches=values.filter(v=>v?.id===item.id)
      if(matches.length!==1)continue
      const line=retailLine(matches[0],item)
      if(line)rows.push({...line,asOf:stamp})
    }
    note(rows.length?'checked':'no match')
    return rows
  }catch{return none(controller.signal.aborted?'timeout':'unreachable')}
  finally{clearTimeout(timeout)}
}
export async function onRequest({request}){
  const url=new URL(request.url)
  const headers={'Cache-Control':'private, no-store','Content-Type':'application/json; charset=utf-8',
    'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}
  const reject=status=>new Response('{}',{status,headers})
  if(request.method!=='GET')return reject(405)
  if(url.search)return reject(400)
  const origin=request.headers.get('Origin')
  if(origin&&origin!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return reject(403)
  // Fixed, non-sensitive status categories distinguish partial and stale
  // feeds without exposing merchant payloads, exception text or identifiers.
  const sources=lists.map(list=>({name:list[0].source,state:'unavailable'}))
  const requests=lists.map((items,i)=>readList(items,undefined,undefined,state=>{sources[i].state=state}))
  const sizes={name:shells[0].source,state:'unavailable'}
  sources.push(sizes)
  requests.push(readSizes(undefined,undefined,state=>{sizes.state=state}))
  const entries=(await Promise.all(requests)).flat()
  return new Response(JSON.stringify({checked:Date.now(),currency:'NZD',entries,sources}),{status:entries.length?200:503,headers})
}

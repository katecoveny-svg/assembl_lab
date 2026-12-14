// Anonymous read-only lookup of one fixed list, irrespective of the design.
// No upstream credentials, contact, cart, referrer, URL parameter or user data.
import {lists,retailLine} from '../../nz-planting-studio/garden-pool/src/book.mjs'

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
  const entries=(await Promise.all(lists.map((items,i)=>readList(items,undefined,undefined,state=>{
    sources[i].state=state
  })))).flat()
  return new Response(JSON.stringify({checked:Date.now(),currency:'NZD',entries,sources}),{status:entries.length?200:503,headers})
}

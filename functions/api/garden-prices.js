// Anonymous read-only lookup of one fixed list, irrespective of the design.
// No upstream credentials, contact, cart, referrer, URL parameter or user data.
import {lists,retailLine} from '../../nz-planting-studio/garden-pool/src/book.mjs'

export async function readList(list,load=fetch,clock=Date.now){
  const origin=new URL(list[0].url).origin
  const url=origin+'/wp-json/wc/store/v1/products?include='+list.map(p=>p.id).join(',')
  try{
    const response=await load(url,{headers:{Accept:'application/json'},redirect:'error',
      signal:AbortSignal.timeout(8500),credentials:'omit'})
    if(!response.ok||!/^application\/json\b/i.test(response.headers.get('content-type')||''))return []
    const stamp=Date.parse(response.headers.get('date'))
    const age=Number(response.headers.get('age')||0)
    if(!Number.isFinite(stamp)||Math.abs(clock()-stamp)>300000||!(age>=0&&age<300))return []
    const bytes=await response.text()
    if(bytes.length>500000)return []
    const values=JSON.parse(bytes)
    if(!Array.isArray(values)||values.length>list.length)return []
    const rows=[]
    for(const item of list){
      const matches=values.filter(v=>v?.id===item.id)
      if(matches.length!==1)continue
      const line=retailLine(matches[0],item)
      if(line)rows.push({...line,asOf:stamp})
    }
    return rows
  }catch{return []}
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
  const entries=(await Promise.all(lists.map(items=>readList(items)))).flat()
  return new Response(JSON.stringify({checked:Date.now(),currency:'NZD',entries}),{status:entries.length?200:503,headers})
}

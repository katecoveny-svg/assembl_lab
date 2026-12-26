// Writes roof-solar/photos.json: which of LINZ's open aerial photo sets cover which part of New Zealand, newest and sharpest first.
// The page uses it to find the right set for a place, then reads the photo itself straight from LINZ's public bucket. Run it again
// when LINZ publishes new photos:   node tools/aerial/list.mjs
// Source: https://nz-imagery.s3.ap-southeast-2.amazonaws.com/catalog.json (Registry of Open Data on AWS), each set CC BY 4.0.
import {writeFile} from 'node:fs/promises'
const B='https://nz-imagery.s3.ap-southeast-2.amazonaws.com/'
const get=async u=>{for(let k=0;;k++)try{const r=await fetch(u);if(!r.ok)throw new Error(r.status+' '+u);return await r.json()}catch(e){if(k>3)throw e;await new Promise(f=>setTimeout(f,800))}}
const all=(await get(B+'catalog.json')).links.filter(l=>l.rel==='child'&&l.href.includes('/rgb/2193/')&&!/_snc?\d/.test(l.href)).map(l=>l.href.slice(2).replace('/rgb/2193/collection.json',''))
const near=all.filter(p=>Number(p.match(/_(\d*\.?\d+)m$/)?.[1])<=.3),out=[]
const one=async p=>{
  const d=await get(B+p+'/rgb/2193/collection.json'),item=d.links.find(l=>l.rel==='item')?.href,scale=Number(item?.match(/_(\d+)_\d+\.json$/)?.[1])
  const year=new Date(Date.parse(d.extent.temporal.interval[0][1])+13*36e5).getUTCFullYear()
  if(!scale||d.license!=='CC-BY-4.0'||year<2015)return
  const [w,s,e,n]=d.extent.spatial.bbox[0]
  out.push({p,t:d.title,m:d.gsd,y:year,s:scale,b:[Math.floor(w*1e3)/1e3,Math.floor(s*1e3)/1e3,Math.ceil(e*1e3)/1e3,Math.ceil(n*1e3)/1e3],by:d.providers.filter(x=>x.roles.includes('licensor')).map(x=>x.name).join(', ')})
}
while(near.length)await Promise.all(near.splice(0,12).map(one))
// Town photos before country ones, then the newest, then the sharpest.
out.sort((a,b)=>(a.m>.13)-(b.m>.13)||b.y-a.y||a.m-b.m||a.p.localeCompare(b.p))
await writeFile(new URL('../../roof-solar/photos.json',import.meta.url),'[\n'+out.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n')
console.log(out.length,'photo sets')

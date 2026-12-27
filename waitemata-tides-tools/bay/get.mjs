// real heights and photo for a square of coast, straight from LINZ's open buckets
import {openCog} from '/home/claude/assembl_lab/roof-solar/linz/cog.js';import {toNZTM,sheetAt} from '/home/claude/assembl_lab/roof-solar/linz/nztm.js';import {decodeLerc2} from '/home/claude/assembl_lab/roof-solar/linz/lerc.js';import {writeFileSync} from 'fs'
const [name,lat,lon,half]=[process.argv[2],...process.argv.slice(3).map(Number)],{e,n}=toNZTM(lat,lon)
for(const kind of ['dem','dsm']){
 const N=2*half,data=new Float32Array(N*N).fill(NaN),x0=Math.floor(e-half),y0=Math.floor(n+half)
 const seen=new Set;for(const a of [-half,half])for(const b of [-half,half]){const s=sheetAt(e+a,n+b);if(s)seen.add(s)}
 const names=new Map([...seen].map(s=>[s.code,s]))
 for(const s of names.values()){const c=await openCog(`https://nz-elevation.s3.ap-southeast-2.amazonaws.com/new-zealand/new-zealand/${kind}_1m/2193/${s.code}.tiff`).catch(x=>{console.log(s.code,x.message);return null});if(!c)continue
  const L=c.levels[0],c0=x0-s.left,r0=s.top-y0,want=[];for(let ty=Math.max(0,Math.floor(r0/L.tileHeight));ty*L.tileHeight<r0+N&&ty<L.down;ty++)for(let tx=Math.max(0,Math.floor(c0/L.tileWidth));tx*L.tileWidth<c0+N&&tx<L.across;tx++)want.push([tx,ty])
  for(const r of await c.tileRanges(0,want)){if(!r)continue;const ox=r.tx*L.tileWidth,oy=r.ty*L.tileHeight,w=[Math.max(c0,ox)-ox,Math.max(r0,oy)-oy,Math.min(c0+N,ox+L.tileWidth)-ox,Math.min(r0+N,oy+L.tileHeight)-oy],d=decodeLerc2(await c.tileBytes(r),{window:w})
   for(let y=0;y<d.outHeight;y++)for(let x=0;x<d.outWidth;x++){const v=d.data[y*d.outWidth+x];if(v!==c.nodata&&v>-1000)data[(oy+w[1]+y-r0)*N+ox+w[0]+x-c0]=v}}}
 writeFileSync(`${name}_${kind}.f32`,Buffer.from(data.buffer));let lo=1e9,hi=-1e9,nan=0;for(const v of data){if(v!==v)nan++;else{lo=Math.min(lo,v);hi=Math.max(hi,v)}}console.log(kind,N,'x',N,'low',lo.toFixed(2),'high',hi.toFixed(2),'missing',(nan/data.length*100).toFixed(1)+'%')}
console.log('centre',e,n)

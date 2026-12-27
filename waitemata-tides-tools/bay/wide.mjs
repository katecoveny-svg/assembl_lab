// heights of a big square at a coarse cell: node wide.mjs dsm|dem out eMid nMid half factor
import {openCog} from '/home/claude/assembl_lab/roof-solar/linz/cog.js';import {sheetAt} from '/home/claude/assembl_lab/roof-solar/linz/nztm.js';import {decodeLerc2} from '/home/claude/assembl_lab/roof-solar/linz/lerc.js';import {writeFileSync} from 'fs'
const [,,kind,out,E,Nn,HALF,F]=process.argv,e=+E,n=+Nn,half=+HALF,fac=+F,N=Math.round(2*half/fac),data=new Float32Array(N*N).fill(NaN),x0=e-half,y0=n+half,S=new Map
for(let a=-half;a<=half;a+=6000)for(let b=-half;b<=half;b+=6000){const s=sheetAt(e+a,n+b);if(s)S.set(s.code,s)}
for(const s of S.values()){const c=await openCog(`https://nz-elevation.s3.ap-southeast-2.amazonaws.com/new-zealand/new-zealand/${kind}_1m/2193/${s.code}.tiff`).catch(x=>null);if(!c){console.log(s.code,'no');continue}
 let q=0;while(q+1<c.levels.length&&c.levels[q+1].factor<=fac*1.01)q++;const L=c.levels[q],cell=c.pixel[0]*L.factor,want=[]
 for(let ty=0;ty<L.down;ty++)for(let tx=0;tx<L.across;tx++){const l=s.left+tx*L.tileWidth*cell,t=s.top-ty*L.tileHeight*cell;if(l<x0+2*half&&l+L.tileWidth*cell>x0&&t>y0-2*half&&t-L.tileHeight*cell<y0)want.push([tx,ty])}
 console.log(s.code,'level',q,'cell',cell,'tiles',want.length)
 for(let i=0;i<want.length;i+=24)for(const r of await c.tileRanges(q,want.slice(i,i+24))){if(!r)continue;const d=decodeLerc2(await c.tileBytes(r));const VH=Math.min(d.outHeight,L.height-r.ty*L.tileHeight),VW=Math.min(d.outWidth,L.width-r.tx*L.tileWidth);for(let y=0;y<VH;y++)for(let x=0;x<VW;x++){const v=d.data[y*d.outWidth+x];if(v===c.nodata||v<-1000)continue;const X=Math.floor((s.left+(r.tx*L.tileWidth+x+.5)*cell-x0)/fac),Y=Math.floor((y0-s.top+(r.ty*L.tileHeight+y+.5)*cell)/fac);if(X>=0&&Y>=0&&X<N&&Y<N)data[Y*N+X]=v}}}
writeFileSync(out,Buffer.from(data.buffer));console.log(N,'x',N)

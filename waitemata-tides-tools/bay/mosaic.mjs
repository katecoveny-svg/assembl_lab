// a wide photo at a few metres to the pixel, from the smallest pictures inside LINZ's 1:1000 sheets: node mosaic.mjs out.png eMid nMid half px set
import {openCog} from '/home/claude/assembl_lab/roof-solar/linz/cog.js';import {sheetAt} from '/home/claude/assembl_lab/roof-solar/linz/nztm.js';import {createRequire} from 'module'
const sharp=createRequire('/opt/npm-tools/')('sharp'),[,,out,E,Nn,HALF,PX,SET]=process.argv,e0=+E,n0=+Nn,half=+HALF,px=+PX,N=Math.round(2*half/px),left=e0-half,top=n0+half,o=Buffer.alloc(N*N*4),jobs=new Map
const tile=(e,n)=>{const s=sheetAt(e,n);if(!s)return null;const w=480,h=720,c=Math.floor((e-s.left)/w),r=Math.floor((s.top-n)/h);return{name:`${s.code}_1000_${String(r+1).padStart(2,'0')}${String(c+1).padStart(2,'0')}`,left:s.left+c*w,top:s.top-r*h}}
for(let e=left;e<=left+2*half+479;e+=480)for(let n=top;n>=top-2*half-719;n-=720){const t=tile(Math.min(e,left+2*half),Math.max(n,top-2*half));if(t)jobs.set(t.name,t)}
const L=[...jobs.values()];let got=0,i=0
await Promise.all(Array.from({length:14},async()=>{while(i<L.length){const t=L[i++];try{
 const c=await openCog(`https://nz-imagery.s3.ap-southeast-2.amazonaws.com/${SET}/rgb/2193/${t.name}.tiff`,{headBytes:16384});let q=0;while(q+1<c.levels.length&&c.pixel[0]*c.levels[q+1].factor<=px*1.3)q++;const l=c.levels[q],m=c.pixel[0]*l.factor,w=[];for(let y=0;y<l.down;y++)for(let x=0;x<l.across;x++)w.push([x,y])
 for(const r of await c.tileRanges(q,w)){if(!r)continue;const vw=Math.min(l.tileWidth,l.width-r.tx*l.tileWidth),vh=Math.min(l.tileHeight,l.height-r.ty*l.tileHeight),{data,info}=await sharp(Buffer.from(await c.tileBytes(r))).ensureAlpha().extract({left:0,top:0,width:vw,height:vh}).raw().toBuffer({resolveWithObject:true})
  const X0=(c.origin[0]+r.tx*l.tileWidth*m-left)/px,Y0=(top-c.origin[1]+r.ty*l.tileHeight*m)/px,W=vw*m/px,H=vh*m/px;for(let y=Math.max(0,Math.ceil(Y0-.5));y<Math.min(N,Y0+H-.5);y++)for(let x=Math.max(0,Math.ceil(X0-.5));x<Math.min(N,X0+W-.5);x++){const a=Math.min(vw-1,Math.floor((x+.5-X0)*px/m)),b=Math.min(vh-1,Math.floor((y+.5-Y0)*px/m)),k=(b*info.width+a)*4,p=(y*N+x)*4;if(data[k+3]<128)continue;o[p]=data[k];o[p+1]=data[k+1];o[p+2]=data[k+2];o[p+3]=255}}
 got++}catch(x){if(!x.notFound)console.log(t.name,x.message)}}}))
await sharp(o,{raw:{width:N,height:N,channels:4}}).png({compressionLevel:3}).toFile(out);console.log(L.length,'sheets, found',got,N)

// LINZ aerial photos over a rectangle: node photo.mjs out.rgb left top width height px
import {openCog} from '/home/claude/assembl_lab/roof-solar/linz/cog.js';import {sheetAt} from '/home/claude/assembl_lab/roof-solar/linz/nztm.js';import {createRequire} from 'module';import fs from 'fs'
const sharp=createRequire('/opt/npm-tools/')('sharp'),[,,out,L_,T_,W_,H_,PX,SET='auckland/auckland_2010-2012_0.5m',SC='10000']=process.argv,left=+L_,top=+T_,wm=+W_,hm=+H_,px=+PX,NW=Math.round(wm/px),NH=Math.round(hm/px),o=Buffer.alloc(NW*NH*3),jobs=new Map,[w,h]=SC==='10000'?[4800,7200]:SC==='5000'?[2400,3600]:[480,720]
const tile=(e,n)=>{const s=sheetAt(e,n);if(!s)return null;const c=Math.floor((e-s.left)/w),r=Math.floor((s.top-n)/h);return{name:`${s.code}_${SC}_${String(r+1).padStart(2,'0')}${String(c+1).padStart(2,'0')}`}}
for(let e=left;e<=left+wm+w-1;e+=w)for(let n=top;n>=top-hm-h+1;n-=h){const t=tile(Math.min(e,left+wm),Math.max(n,top-hm));if(t)jobs.set(t.name,t)}
let got=0
for(const t of jobs.values())try{
 const c=await openCog(`https://nz-imagery.s3.ap-southeast-2.amazonaws.com/${SET}/rgb/2193/${t.name}.tiff`,{headBytes:65536});let q=0;while(q+1<c.levels.length&&c.pixel[0]*c.levels[q+1].factor<=px*1.3)q++;const l=c.levels[q],m=c.pixel[0]*l.factor,want=[]
 for(let y=0;y<l.down;y++)for(let x=0;x<l.across;x++){const X=c.origin[0]+x*l.tileWidth*m,Y=c.origin[1]-y*l.tileHeight*m;if(X<left+wm&&X+l.tileWidth*m>left&&Y>top-hm&&Y-l.tileHeight*m<top)want.push([x,y])}
 console.log(t.name,'level',q,'cell',m,'tiles',want.length);let i=0
 await Promise.all(Array.from({length:8},async()=>{while(i<want.length){const part=want.slice(i,i+=12);for(const r of await c.tileRanges(q,part)){if(!r)continue;const vw=Math.min(l.tileWidth,l.width-r.tx*l.tileWidth),vh=Math.min(l.tileHeight,l.height-r.ty*l.tileHeight),{data,info}=await sharp(Buffer.from(await c.tileBytes(r))).ensureAlpha().extract({left:0,top:0,width:vw,height:vh}).raw().toBuffer({resolveWithObject:true})
  const X0=(c.origin[0]+r.tx*l.tileWidth*m-left)/px,Y0=(top-c.origin[1]+r.ty*l.tileHeight*m)/px,W=vw*m/px,H=vh*m/px;for(let y=Math.max(0,Math.ceil(Y0-.5));y<Math.min(NH,Y0+H-.5);y++)for(let x=Math.max(0,Math.ceil(X0-.5));x<Math.min(NW,X0+W-.5);x++){const a=Math.min(vw-1,Math.floor((x+.5-X0)*px/m)),b=Math.min(vh-1,Math.floor((y+.5-Y0)*px/m)),k=(b*info.width+a)*4,p=(y*NW+x)*3;if(data[k+3]<128)continue;o[p]=data[k];o[p+1]=data[k+1];o[p+2]=data[k+2]}}}}))
 got++}catch(x){console.log(t.name,x.message)}
fs.writeFileSync(out,o);console.log(jobs.size,'sheets, found',got,NW,NH)

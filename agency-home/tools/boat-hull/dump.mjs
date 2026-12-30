// node dump.mjs out.bin [fine] [0|1|both]   the boat's sheets, with the plain room, without it, or everything that either page has (showcase/boat.js) as plain numbers, for Blender and numpy to read
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url'
const here=path.dirname(fileURLToPath(import.meta.url)),{sheets}=await import(path.join(here,'../../showcase/boat.js'))
const [,,file,fine='1',hollow='0']=process.argv,S=sheets(+fine,hollow==='1'),both=hollow==='both',looks=[],known=new Map(),list=[],parts=[];let at=0
const put=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength),o=at;parts.push(b);at+=b.length;return o}
if(both){const had=new Set(S.map(s=>s.part));S.push(...sheets(+fine,true).filter(s=>!had.has(s.part)))}
for(const s of S){if(!known.has(s.look)){known.set(s.look,looks.length);looks.push(s.look)}list.push({look:known.get(s.look),n:s.P.length/3,m:s.I.length,P:put(s.P),N:put(s.N),G:put(s.G),U:put(s.U),I:put(Uint32Array.from(s.I)),w:s.w,h:s.h,d:s.d,twin:s.twin,thin:s.thin,part:s.part,no:s.no,nu:s.nu,nv:s.nv,air:s.air})}
fs.writeFileSync(file,Buffer.concat(parts));fs.writeFileSync(file+'.json',JSON.stringify({looks,list}));console.log(list.length,'sheets',(at/1e6).toFixed(1)+' MB')

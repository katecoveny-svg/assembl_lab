// boatdump.mjs out.json  the boat's shell as plain triangles for Blender (x forward, y up, z starboard, metres)
import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';import fs from 'fs';import path from 'path'
const R='/home/claude/assembl_lab',M={js:'text/javascript',mjs:'text/javascript',webp:'image/webp',json:'application/json',png:'image/png',jpg:'image/jpeg'}
const b=await chromium.launch({args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await(await b.newContext()).newPage();p.on('pageerror',e=>console.log('ERR',String(e).slice(0,500)));p.on('console',m=>m.type()==='error'&&console.log(m.text().slice(0,300)))
await p.route('https://x.local/**',r=>{const u=new URL(r.request().url()).pathname;if(u==='/')return r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/lab/v3/r187/three.mjs","three/addons/":"/lab/v3/r187/"}}</script><body></body>'});const f=path.join(R,u);fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:M[f.split('.').pop()]||'application/octet-stream'}):(console.log('404',u),r.fulfill({status:404,body:''}))})
await p.goto('https://x.local/')
const out=await p.evaluate(async hollow=>{const T=await import('three'),{boat}=await import('/agency-home/showcase/boat.js');const B=boat(false,undefined,hollow),o=[],v=new T.Vector3(),m=new T.Matrix4(),im=new T.Matrix4()
 for(const q of B.parts){const at=q.attributes.position.array,n=at.length/3;m.fromArray(q.matrix);const copies=q.count||1,f=B.finishes[q.finish[0]]
  for(let c=0;c<copies;c++){const M=m.clone();if(q.count){im.fromArray(q.instances,c*16);M.multiply(im)}const P=[];for(let i=0;i<n;i++){v.set(at[i*3],at[i*3+1],at[i*3+2]).applyMatrix4(M);P.push(+v.x.toFixed(4),+v.y.toFixed(4),+v.z.toFixed(4))}
   o.push({p:P,i:q.index?Array.from(q.index):null,f:q.finish[0],groups:q.groups||null,finish:q.finish})}}
 return {parts:o,finishes:B.finishes.map(f=>({kind:f.kind,color:f.color,roughness:f.roughness,metalness:f.metalness,transparent:f.transparent,opacity:f.opacity,hull:f.hull,emissive:f.emissive,map:!!f.map}))}},process.argv[3]!=='full')
fs.writeFileSync(process.argv[2],JSON.stringify(out));console.log(out.parts.length,'parts',out.finishes.length,'finishes',(fs.statSync(process.argv[2]).size/1e6).toFixed(1)+' MB');await b.close()

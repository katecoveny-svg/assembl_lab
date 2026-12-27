// Opens the page in Chrome and writes down what the light tracer needs: every shape in the house to the last corner, the plants that shade
// it, and what there is to see in every direction from in front of the house and from behind it, by day and at dusk.
//   node shapes.mjs OUTDIR      needs playwright; CHROME_MODULE says where it is if it isn't installed beside this
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url'
const {chromium}=await import(process.env.CHROME_MODULE||'playwright'),out=process.argv[2],root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..')
const M={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.svg':'image/svg+xml','.woff':'font/woff'}
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']}),c=await b.newContext({viewport:{width:1280,height:800}})
// The light on file may be for a different house: open the page without it.
const swap=(t,a,b)=>{t=String(t);if(!t.includes(a))throw Error('The page has changed: '+a);return t.replace(a,b)}
await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='x.local')return r.abort();let f=path.join(root,decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f))return r.fulfill({status:404,body:''});let t=fs.readFileSync(f);if(f.endsWith('ridge/view.mjs'))t=swap(t,'scene.add(sun,sun.target)','scene.add(sun,sun.target);window.__ridge={T,scene,renderer,sun}');if(f.endsWith('ridge/light.mjs'))t=swap(t,'dress(m){dressed=dress(m);dressed.catch(()=>{})},settle:()=>Promise.all([ready,dressed])','dress(){},settle:()=>Promise.resolve()');r.fulfill({body:t,contentType:M[path.extname(f)]||'application/octet-stream'})})
fs.mkdirSync(out,{recursive:true})
const raw=s=>Buffer.from(s,'base64');let list
for(const dusk of process.env.SHAPES_ONLY?[0]:[0,1]){
 const p=await c.newPage();p.setDefaultTimeout(600000);p.on('pageerror',e=>console.log('ERR',String(e.stack||e).slice(0,600)));p.on('console',m=>m.type()==='error'&&console.log(m.text().slice(0,300)))
 await p.goto('https://x.local/showrooms/ridge/?view=0&open=0&dusk='+dusk);await p.waitForFunction(()=>window.__ridge&&document.querySelector('#loading').hidden)
 if(!dusk){
  list=await p.evaluate(()=>{
   const R=[],keep=window.__parts={},B=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};window.__b64=B
   const {scene}=__ridge,house=scene.children.find(o=>o.name==='Ridge House'),doors=scene.children.find(o=>o.name==='Stacking doors'),land=scene.children.find(o=>o.name.startsWith('Ridge vegetation'))
   const take=(o,where)=>{const g=o.geometry,m=o.material;keep[R.length]=o;R.push({where,name:o.name,at:o.parent.position.toArray(),map:m.map?.image?.currentSrc?.split('/').pop()||(m.map?'drawn':''),color:m.color?.toArray(),transparent:m.transparent,alpha:m.alphaTest||0,n:g.attributes.position.count,tris:g.index?g.index.count/3:g.attributes.position.count/3})}
   for(const o of house.children)take(o,'house');for(const g of doors.children)for(const o of g.children)take(o,'door');for(const o of land.children)if(o.isMesh&&!/gulf|far shore|anchor|lights/i.test(o.name))take(o,'land')
   return R})
  for(const [i,m] of list.entries()){const d=await p.evaluate(i=>{const g=__parts[i].geometry,a=g.attributes;return [a.position.array,a.normal?.array,a.color?.array,new Uint32Array(g.index?g.index.array:Array.from({length:a.position.count},(_,k)=>k))].map(x=>x?__b64(x instanceof Float32Array||x instanceof Uint32Array?x:new Float32Array(x)):'')},i);for(const [k,n] of ['pos','nor','col','idx'].entries())if(d[k])fs.writeFileSync(`${out}/${i}-${n}.bin`,raw(d[k]))}
  fs.writeFileSync(out+'/shapes.json',JSON.stringify(list));console.log('pieces',list.length,'triangles',list.reduce((a,m)=>a+m.tris,0))
 }
 if(process.env.SHAPES_ONLY)break
 // What can be seen from in front and from behind with the house out of the way, and with the garden gone as well.
 for(const [n,at] of [['front',[-1,4.8,4.7]],['behind',[-4.4,5.2,-5.2]],['clear',[-1,4.5,4]]]){
  const d=await p.evaluate(([at,clear])=>{const {T,scene,renderer}=__ridge,rt=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:false}),e=new T.CubeCamera(.05,1800,rt);e.position.set(...at)
   const hid=scene.children.filter(o=>/Ridge House|Stacking doors/.test(o.name));if(clear)hid.push(...scene.children.find(o=>o.name.startsWith('Ridge vegetation')).children.filter(o=>!/gulf|far shore/i.test(o.name)));for(const o of hid)o.visible=false;e.update(renderer,scene);for(const o of hid)o.visible=true
   const all=[];for(let f=0;f<6;f++){const b=new Uint16Array(256*256*4);renderer.readRenderTargetPixels(rt,0,0,256,256,b,f);all.push(window.__b64?.(b)??btoa(Array.from(new Uint8Array(b.buffer),x=>String.fromCharCode(x)).join('')))}rt.dispose();return all},[at,n==='clear'])
  fs.writeFileSync(`${out}/${dusk?'dusk':'day'}-${n}.bin`,Buffer.concat(d.map(raw)))
 }
 console.log(dusk?'dusk':'day','seen');await p.close()
}
await b.close()

// open.mjs  keeps the journey open in a software browser and takes pictures of it: one JSON command a line into /tmp/rain/in, answers in /tmp/rain/log
import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';import fs from 'fs';import path from 'path'
const NAME=process.env.NAME||'thirty',DIR='/tmp/'+NAME;fs.mkdirSync(DIR,{recursive:true});const W=+process.env.W||1280,H=+process.env.H||720,D=+process.env.DPR||1,PH=!!process.env.PH,root=process.env.ROOT||'/home/claude/wt/thirty'
const M={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.pack':'application/octet-stream'}
const t0=Date.now(),say=(...a)=>fs.appendFileSync(DIR+'/log',((Date.now()-t0)/1000).toFixed(1).padStart(6)+' '+a.join(' ')+'\n');fs.writeFileSync(DIR+'/log','');fs.writeFileSync(DIR+'/in','');fs.writeFileSync(DIR+'/pid',String(process.pid))
const b=await chromium.launch({args:process.env.GPU?['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader','--ignore-gpu-blocklist','--no-sandbox']:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']})
const c=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:D,isMobile:PH,hasTouch:PH});const p=await c.newPage()
p.on('pageerror',x=>say('PAGE ERROR',String(x.stack||x).slice(0,900)));p.on('console',m=>{const t=m.text();if(m.type()==='error'||m.type()==='warning'||/^!/.test(t))say(m.type(),t.slice(0,1500))})
await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname!=='x.local')return r.abort();let f=path.join(root,decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f))return r.fulfill({status:404,body:'no'});await r.fulfill({status:200,contentType:M[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)})})
const open=async()=>{await p.goto('https://x.local/year-thirty/?hold=1'+(process.env.GPU?'':'&gl=1')+(process.env.Q||''),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.documentElement.classList.contains('live')||document.documentElement.classList.contains('failed'),null,{timeout:300000,polling:200});say('open',await p.evaluate(()=>document.documentElement.className))}
await open();let busy=Promise.resolve()
const one=async q=>{const t=Date.now();try{
 if(q.quit){await b.close();process.exit(0)}
 if(q.reload)await open()
 if(q.size){await p.setViewportSize({width:q.size[0],height:q.size[1]});await p.waitForTimeout(200)}
 if(q.js){const r=await p.evaluate(async s=>JSON.stringify(await (0,eval)(s)),q.js);say('=',String(r).slice(0,3000))}
 if(q.shot){const u=await p.evaluate(([o,n])=>{const i=__year.shot(o||{},n||4);return [document.getElementById('scene').toDataURL('image/jpeg',.93),i]},[q.o,q.n]);fs.writeFileSync('/home/claude/thirty/look/'+q.shot+'.jpg',Buffer.from(u[0].split(',')[1],'base64'));say(q.shot,JSON.stringify(u[1]))}
 if(q.peek){const u=await p.evaluate(async([e,w,h,k])=>{await __year.peek((0,eval)(e),w,h,k);return document.getElementById('scene').toDataURL('image/jpeg',.93)},[q.peek,q.w||1024,q.h||1024,q.k||1.75]);fs.writeFileSync('/home/claude/thirty/look/'+q.as+'.jpg',Buffer.from(u.split(',')[1],'base64'))}
 if(q.page){await p.screenshot({path:'/home/claude/thirty/look/'+q.page+'.jpg',quality:90,type:'jpeg'})}
}catch(e){say('FAILED',String(e).slice(0,700))}say('done',((Date.now()-t)/1000).toFixed(1),'s')}
let read=0;setInterval(()=>{const s=fs.readFileSync(DIR+'/in','utf8');if(s.length>read&&s.endsWith('\n')){const L=s.slice(read).split('\n').filter(Boolean);read=s.length;for(const l of L)busy=busy.then(()=>one(JSON.parse(l)))}},100)

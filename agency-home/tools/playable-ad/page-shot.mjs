import {chromium} from 'playwright-core';import fs from 'fs';
const R='/home/claude/assembl_lab',M={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',webp:'image/webp',jpg:'image/jpeg',png:'image/png',woff:'font/woff',woff2:'font/woff2',json:'application/json'};
const [,,OUT='p',SIZE='390x844',DPR='2',STEPS='[]']=process.argv,[W,H]=SIZE.split('x').map(Number);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-site-isolation-trials','--disable-features=IsolateSandboxedIframes,IsolateOrigins,site-per-process']});
const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:+DPR,hasTouch:W<800,isMobile:W<800});const p=await ctx.newPage();
p.on('pageerror',e=>console.log('ERR',String(e).slice(0,400)));p.on('console',m=>{if(/error|warn/.test(m.type()))console.log(m.type(),m.text().slice(0,300))});
await p.route('https://x.local/**',r=>{let u=new URL(r.request().url()).pathname;if(u.endsWith('/'))u+='index.html';const f=R+u;fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:M[f.split('.').pop()]||'application/octet-stream'}):(console.log('404',u),r.fulfill({status:404,body:''}))});
await p.goto('https://x.local/playable-ad/');await p.waitForFunction(()=>window.playable?.made,null,{timeout:60000});
const fr=()=>p.frames().find(f=>f!==p.mainFrame());await new Promise(r=>setTimeout(r,1500));
console.log(await fr().evaluate(()=>document.body.className),await p.evaluate(()=>document.getElementById('weight').textContent+' | '+document.getElementById('seen').textContent));
for(const s of JSON.parse(STEPS)){const [k,...a]=s;
 if(k==='shot')await p.screenshot({path:`${OUT}-${a[0]}.png`});else if(k==='wait')await new Promise(r=>setTimeout(r,a[0]));else if(k==='tap')await p.mouse.click(a[0],a[1]);
 else if(k==='drag'){await p.mouse.move(a[0],a[1]);await p.mouse.down();const n=a[4]||10;for(let i=1;i<=n;i++){await p.mouse.move(a[0]+(a[2]-a[0])*i/n,a[1]+(a[3]-a[1])*i/n);await new Promise(r=>setTimeout(r,a[5]||60))}if(a[6])await p.screenshot({path:`${OUT}-${a[6]}.png`});await p.mouse.up()}
 else if(k==='eval')console.log(await p.evaluate(a[0]));else if(k==='frame')console.log(await fr().evaluate(a[0]));else if(k==='files')await p.setInputFiles('#file',a)}
await b.close();

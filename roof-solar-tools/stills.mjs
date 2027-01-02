// the page's own pictures: node stills.mjs name WxH density samples [dial]
import {chromium} from 'playwright-core';import fs from 'fs';
const [,,N,SIZE,D,S,DIAL='']=process.argv,[W,H]=SIZE.split('x').map(Number),R='/home/claude/assembl_lab';
const M={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',webp:'image/webp',jpg:'image/jpeg',png:'image/png',json:'application/json',woff:'font/woff',woff2:'font/woff2'};
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader','--ignore-gpu-blocklist','--no-sandbox','--use-angle=swiftshader']});
const p=await(await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:+D})).newPage();p.setDefaultTimeout(1800000);p.on('pageerror',e=>console.log('ERR',String(e).slice(0,600)));
await p.route('https://x.local/**',r=>{let u=new URL(r.request().url()).pathname;if(u.endsWith('/'))u+='index.html';const f=u==='/roof-solar/assets/solar.js'?'/home/claude/solar/solar.js':R+u;fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:M[f.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''})});
await p.goto('https://x.local/roof-solar/?hold=1&stay=1');await p.waitForFunction(()=>window.__s&&__s.st.plan&&document.documentElement.classList.contains('live'),null,{timeout:900000});
await p.addStyleTag({content:'header,nav,#line,#find,#bill{display:none!important}'+(DIAL?'':'#dial,#sun{display:none!important}')});const t=Date.now();
console.log(await p.evaluate(async([s,d])=>{const o=__s.shot(s,d);await __s.r.backend.device?.queue.onSubmittedWorkDone();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return o+''},[+S,+D]));await p.screenshot({path:`still-${N}.png`});console.log(N,Date.now()-t);await b.close();

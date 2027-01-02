// the ad alone: node ad-shot.mjs out WxH dpr steps [size]
import {chromium} from 'playwright-core';import fs from 'fs';import {ad,SIZES} from '/home/claude/assembl_lab/playable-ad/ad.mjs';
const D='/home/claude/assembl_lab/playable-ad/img/',[,,OUT,DPR='2',STEPS='[]',SIZE='half',CALM='']=process.argv,sz=SIZES[SIZE],START=+(process.env.START||0),W=sz.w||390,H=sz.h||844;
const n=[['Pearl','#efe9e0','pearl'],['Pōhutukawa','#b3202b','red'],['Midnight','#16283c','midnight'],['Deep jade','#0c5b56','jade'],['Kauri bronze','#a27a58','bronze']];
const html=ad({size:SIZE,headline:'Which one is yours?',button:'Design your own',link:'lab.assembl.co.nz',shades:[...n.slice(START),...n.slice(0,START)].map(([name,colour,f])=>({name,colour,src:`/boat-${f}.jpg`})),product:{shape:'/boat-shape.png',plate:'/boat-plate.jpg',tall:1.5,bounds:[.1275,.5217,.8975,.7561],pop:true}});
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await(await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:+DPR,reducedMotion:CALM?'reduce':'no-preference'})).newPage();
p.on('pageerror',e=>console.log('ERR',String(e).slice(0,600)));p.on('console',m=>{const t=m.text();if(/error|warn/.test(m.type())&&!/GPU stall/.test(t))console.log(m.type(),t.slice(0,500))});
await p.route('https://x.local/**',r=>{const u=new URL(r.request().url()).pathname;u==='/'?r.fulfill({body:html,contentType:'text/html'}):r.fulfill({body:fs.readFileSync(D+u.slice(1)),contentType:u.endsWith('png')?'image/png':'image/jpeg'})});
await p.addInitScript(()=>{if(window.parent!==window)return;let now=0,q=[],id=0;globalThis.__step=ms=>{now+=ms;const l=q;q=[];for(const[,f]of l)f(now)};performance.now=()=>now;window.requestAnimationFrame=f=>{q.push([++id,f]);return id};window.cancelAnimationFrame=i=>{q=q.filter(e=>e[0]!==i)}});
await p.goto('https://x.local/');await p.waitForTimeout(400);
const step=async(t)=>{for(let k=0;k<t;k+=33)await p.evaluate(()=>__step(33))};await step(66);console.log(await p.evaluate(()=>document.body.className+' '+document.querySelector('canvas')?.width));
for(const s of JSON.parse(STEPS)){const[k,...a]=s;if(k==='shot'){await p.screenshot({path:`${OUT}-${a[0]}.png`})}else if(k==='run')await step(a[0]);else if(k==='tap')await p.mouse.click(a[0],a[1]);else if(k==='down'){await p.mouse.move(a[0],a[1]);await p.mouse.down()}else if(k==='move'){const n=a[3]||8,x0=a[4],y0=a[5];for(let i=1;i<=n;i++){await p.mouse.move(x0+(a[0]-x0)*i/n,y0+(a[1]-y0)*i/n);await step(a[2]||33)}}else if(k==='up')await p.mouse.up();else if(k==='hover')await p.mouse.move(a[0],a[1]);else if(k==='eval')console.log(await p.evaluate(a[0]))}
await b.close();

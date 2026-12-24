// check-scroll.mjs lab|home   Travels the whole scroll in a headless browser and counts the graphics programs built on the way.
// Anything built mid-scroll is a catch in the picture, so past the first step the count should be nought. Needs Playwright.
import {chromium} from 'playwright';import fs from 'fs';
const WHO=process.argv[2]||'lab',PH=!!process.env.PH,R=new URL('../../..',import.meta.url).pathname.replace(/\/$/,''),D=R+'/agency-home/showcase/moonrise/';
const M={js:'text/javascript',mjs:'text/javascript',webp:'image/webp',html:'text/html',bin:'application/octet-stream',json:'application/json',pack:'application/octet-stream'};
const b=await chromium.launch({args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await(await b.newContext({viewport:PH?{width:195,height:420}:{width:320,height:200}})).newPage();p.setDefaultTimeout(600000);
p.on('pageerror',e=>console.log('ERR',String(e).slice(0,400)));p.on('console',m=>{const t=m.text();if(!/GPU stall/.test(t)&&(m.type()!=='warning'||/fail|invalid|error/i.test(t)))console.log(m.type(),t.slice(0,500))});
const send=(r,f)=>fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:M[f.split('.').pop()]||'application/octet-stream'}):(console.log('404',f),r.fulfill({status:404,body:''}));
await p.route('https://x.local/**',r=>{const u=new URL(r.request().url()).pathname;u==='/'?r.fulfill({body:'<!doctype html><meta charset=utf-8><script type="importmap">{"imports":{"three":"/assets/vendor/three/three.module.min.js","three/addons/":"/assets/vendor/three/addons/"}}</script><style>html,body{margin:0;height:100%}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas></canvas>',contentType:'text/html'}):send(r,D+u.slice(1))});
await p.route('https://x.local/{architecture,shared,assets,agency-home}/**',r=>send(r,R+new URL(r.request().url()).pathname));
await p.goto('https://x.local/');
const out=await p.evaluate(async([who,low])=>{
 const made=[];window.made=made;let at='load'
 if(window.GPUDevice)for(const n of ['createRenderPipeline','createRenderPipelineAsync','createComputePipeline','createComputePipelineAsync','createShaderModule']){const f=GPUDevice.prototype[n];GPUDevice.prototype[n]=function(d){made.push([at,n,d?.label||'']);return f.call(this,d)}}
 const m=await import('/moonrise.min.js'),{boat}=await import('/agency-home/showcase/boat.js'),wait=ms=>new Promise(r=>setTimeout(r,ms))
 const cabin=who==='lab'?(await import('/architecture/yacht/src/cabin.mjs?v=qa2')).cabin:undefined
 const o=window.o=await m.opening(document.querySelector('canvas'),low,{front:who==='lab'?'lab':true,boat:()=>boat(low,cabin)})
 const step=async(c,u)=>{who==='lab'?o.draw(c,1,0,0,0,-1,0,0,1,0,1,1,u):o.draw(c,.6,0,0,0,-1,0,0,0,0,1,1,u.t,u.d);await o.renderer.backend.device?.queue.onSubmittedWorkDone()}
 let t0=performance.now()
 await o.settle('/house/')
 const ready=performance.now()-t0;o.resize(innerWidth,innerHeight,1)
 at='first frame';t0=performance.now();await step(1,who==='lab'?0:{t:0,d:0});const first=performance.now()-t0
 for(let i=0;i<=46;i++){const s=i/46,e=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
  const u=who==='lab'?s*4.6:{t:s,d:e((s*3.6-.42)/.42)*(1-e((s*3.6-1.12)/.46))};at='at '+(who==='lab'?u.toFixed(1):s.toFixed(2));await step(2+i*.05,u)}
 at='back';await step(5,who==='lab'?0:{t:0,d:0})
 const by={};for(const [a,n] of made){(by[a]??={});by[a][n]=(by[a][n]||0)+1}
 return {ready:Math.round(ready),first:Math.round(first),real:o.real??!!o.renderer.backend.isWebGPUBackend,by}
},[WHO,PH]);
console.log(WHO,PH?'phone':'wide','ready',out.ready+'ms','first frame',out.first+'ms',out.real?'WebGPU':'WebGL');let late=0;
for(const[a,c]of Object.entries(out.by)){const k=Object.entries(c).map(([n,v])=>n.replace('create','')+' '+v).join(', ');console.log('  '+a.padEnd(16),k);if(/^at|back/.test(a))late+=Object.entries(c).filter(([n])=>/Pipeline/.test(n)).reduce((s,[,v])=>s+v,0)}
console.log('pipelines built while travelling:',late);await b.close();

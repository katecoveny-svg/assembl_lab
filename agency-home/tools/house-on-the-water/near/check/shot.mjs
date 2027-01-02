// Pictures of any place in the scene, at any zoom, from a real browser. Needs playwright-core and Chrome.
// node shot.mjs out-prefix '[{"n":"name","u":1.9,"zoom":3,"x":.4,"y":.5,"turn":0}]' [WxH] [low|calm] [live]
// x,y: where on the plain view to look (0..1), which lands in the middle. live: use the bundle in the repo instead of the one build.sh has just made.
import {chromium} from 'playwright-core';import fs from 'fs';
const [,,OUT,V,SIZE='402x760',MODE='low',LIVE]=process.argv,[W,H]=SIZE.split('x').map(Number),views=JSON.parse(V),R=process.env.ROOT||new URL('../../../../..',import.meta.url).pathname.replace(/\/$/,''),NEW=process.env.BUNDLE||'/tmp/moonrise.min.js',D=R+'/agency-home/showcase/moonrise/';
const M={js:'text/javascript',mjs:'text/javascript',webp:'image/webp',html:'text/html',json:'application/json'};
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader','--ignore-gpu-blocklist','--no-sandbox','--use-angle=swiftshader']});
const p=await(await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:Number(process.env.DPR||1)})).newPage();p.setDefaultTimeout(900000);
p.on('pageerror',e=>console.log('ERR',String(e).slice(0,600)));p.on('console',m=>{const t=m.text();if(!/GPU stall|swiftshader/i.test(t)&&(m.type()==='error'||/fail|invalid|error|could not/i.test(t)))console.log(m.type(),t.slice(0,900))});
const send=(r,f)=>fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:M[f.split('.').pop()]||'application/octet-stream'}):(console.log('404',f),r.fulfill({status:404,body:''}));
await p.route('https://x.local/**',r=>{const u=new URL(r.request().url()).pathname;if(u==='/')return r.fulfill({body:'<!doctype html><meta charset=utf-8><script type="importmap">{"imports":{"three":"/assets/vendor/three/three.module.min.js","three/addons/":"/assets/vendor/three/addons/"}}</script><style>html,body{margin:0;height:100%}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas></canvas>',contentType:'text/html'});
 if(u==='/moonrise.min.js'&&!LIVE)return send(r,NEW);if(/^\/(architecture|shared|assets|agency-home)\//.test(u))return send(r,R+u);return send(r,D+u.slice(1))});
await p.goto('https://x.local/');let t=Date.now();
console.log(await p.evaluate(async([low,gl])=>{const m=await import('/moonrise.min.js'),{boat}=await import('/agency-home/showcase/boat.js');window.o=await m.opening(document.querySelector('canvas'),low,{front:'home',webgl:gl,at:()=>1.9,boat:()=>boat(low,undefined,false)});o.instant=true;await o.settle();o.resize(innerWidth,innerHeight,1);return o.real+' '+o.pixels},[MODE!=='calm',MODE==='gl']),'ready',Date.now()-t);
for(const v of views){t=Date.now();if(v.hide!==undefined)await p.evaluate(h=>{for(const o of window.o.home.root.children)o.visible=!(h&&new RegExp(h).test(o.name))},v.hide);
 await p.evaluate(async v=>{const z=v.zoom||1,c={zoom:z,x:Math.min(z-1,Math.max(0,(v.x??.5)*z-.5)),y:Math.min(z-1,Math.max(0,(v.y??.5)*z-.5)),turn:v.turn||0};for(let i=0;i<(v.frames||2);i++){o.draw(3+i*.016,v.u,0,0,1,c);await o.renderer.backend.device?.queue.onSubmittedWorkDone();await new Promise(r=>requestAnimationFrame(r))}},{...v,frames:MODE==='calm'?18:2});
 await p.screenshot({path:`${OUT}-${v.n}.png`});console.log(v.n,Date.now()-t)}
await b.close();

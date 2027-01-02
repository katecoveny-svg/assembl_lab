// node shot.mjs out-prefix '[{"n":"name","u":1.9,"zoom":3,"x":.4,"y":.5,"turn":0}]' [WxH] [low|calm] [live]
// x,y: where on the plain view to look (0..1), which lands in the middle. live: use the bundle in the repo instead of the one built here.
import {chromium} from 'playwright-core';import fs from 'fs';
const [,,OUT,V,SIZE='402x760',MODE='low',LIVE]=process.argv,[W,H]=SIZE.split('x').map(Number),views=JSON.parse(V),R=process.env.ROOT||'/home/claude/assembl_lab',D=R+'/agency-home/showcase/moonrise/';
const M={js:'text/javascript',mjs:'text/javascript',webp:'image/webp',html:'text/html',json:'application/json'};
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader','--ignore-gpu-blocklist','--no-sandbox','--use-angle=swiftshader']});
const p=await(await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:Number(process.env.DPR||1)})).newPage();p.setDefaultTimeout(900000);
p.on('pageerror',e=>console.log('ERR',String(e).slice(0,600)));p.on('console',m=>{const t=m.text();if(!/GPU stall|swiftshader/i.test(t)&&(m.type()==='error'||/fail|invalid|error|could not/i.test(t)))console.log(m.type(),t.slice(0,900))});
const send=(r,f)=>fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:M[f.split('.').pop()]||'application/octet-stream'}):(console.log('404',f),r.fulfill({status:404,body:''}));
await p.route('https://x.local/**',r=>{const u=new URL(r.request().url()).pathname;if(u==='/')return r.fulfill({body:'<!doctype html><meta charset=utf-8><script type="importmap">{"imports":{"three":"/assets/vendor/three/three.module.min.js","three/addons/":"/assets/vendor/three/addons/"}}</script><style>html,body{margin:0;height:100%}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas></canvas>',contentType:'text/html'});
 if(u==='/moonrise.min.js'&&!LIVE)return send(r,'/home/claude/ad/ad.min.js');if(/^\/(architecture|shared|assets|agency-home)\//.test(u))return send(r,R+u);return send(r,D+u.slice(1))});
await p.goto('https://x.local/');let t=Date.now();
console.log(await p.evaluate(async([low,gl])=>{const m=await import('/moonrise.min.js'),{boat}=await import('/agency-home/showcase/boat.js');window.o=await m.opening(document.querySelector('canvas'),low,{front:"lab",webgl:gl,at:()=>1.9,boat:()=>boat(low,undefined,false)});o.instant=true;await o.settle();o.resize(innerWidth,innerHeight,1);return o.real+' '+o.pixels},[MODE!=='calm',MODE==='gl']),'ready',Date.now()-t);
console.log(JSON.stringify(await p.evaluate(()=>{o.draw(3,0,0,0,1);const b=o.boat;return {boat:b.root.position.toArray(),turn:b.root.rotation.y,cam:b.cam.position.toArray(),yaw:b.cam.rotation.y,pitch:b.cam.rotation.x,fov:b.cam.fov}})));
const eye=JSON.parse(process.env.EYE_);await p.evaluate(e=>{globalThis.EYE=e},eye);
const snap=async(n,paint,fr=3)=>{await p.evaluate(async([paint,fr])=>{for(let i=0;i<fr;i++){o.draw(3.2,.35,0,0,paint);await o.renderer.backend.device?.queue.onSubmittedWorkDone();await new Promise(r=>requestAnimationFrame(r))}},[paint,fr]);await p.screenshot({path:`${OUT}-${n}.png`});console.log(n)};
if(MODE!=='calm')for(const[i,n]of['silver','pearl','jade','midnight','bronze'].entries())if(!process.env.ONLY||process.env.ONLY.includes(n))await snap(n,i);
// the same evening without her, though the water still mirrors her
await p.evaluate(()=>{const {vessel,cabin}=PARTS(),kids=()=>[...vessel.root.children,...(cabin?.root?[cabin.root]:[])];globalThis.BEFORE=()=>kids().forEach(k=>{k.visible=k.userData.was??true});globalThis.AFTER=()=>kids().forEach(k=>{k.userData.was=k.visible;k.visible=false})});
if(MODE!=='calm')await snap('plate',1);
// outlines: her, her paint, and the water
await p.evaluate(async()=>{const {TSL:{vec4,vec3},THREE:T}=await import('/moonrise.min.js');const {sea,dome,place,home,vessel,cabin,scene}=PARTS();globalThis.BEFORE=globalThis.AFTER=undefined;vessel.root.children.forEach(k=>k.visible=k.userData.was??true);
 const set=new Set();vessel.root.traverse(m=>{if(m.isMesh)set.add(m)});const paint=new Set(vessel.painted),keep=new Map();for(const m of set)keep.set(m,m.material)
 const made=new Map(),flat=(mat,v)=>{const k=mat.uuid+v;if(made.has(k))return made.get(k);const n=new T.MeshBasicNodeMaterial({side:T.DoubleSide});n.fog=false;n.toneMapped=false;n.positionNode=mat.positionNode;n.maskNode=mat.maskNode;n.colorNode=vec3(v);made.set(k,n);return n}
 const all=scene.children.slice(),was=all.map(c=>c.visible);globalThis.SHOW=null
 globalThis.MAIN=(r,s,cam)=>{const k=globalThis.SHOW,f=scene.fog,b=scene.background;scene.fog=null;scene.background=new T.Color(0);const vis=scene.children.map(c=>c.visible);
  for(const c of scene.children)c.visible=c===vessel.root||(k==='water'&&true);dome.visible=false
  const sm=sea.mesh,old=sm.material,others=[];
  if(k==='water'){scene.traverse(m=>{if(m.isMesh&&m!==sm&&!set.has(m)&&m!==dome){others.push([m,m.material]);m.material=Array.isArray(m.material)?m.material.map(x=>flat(x,0)):flat(m.material,0)}});sm.material=flat(old,1);for(const m of set)m.material=flat(keep.get(m),0)}
  else for(const m of set)m.material=flat(keep.get(m),k==='paint'?(paint.has(keep.get(m))?1:0):1)
  r.setRenderTarget(null);r.render(scene,cam);for(const m of set)m.material=keep.get(m);sm.material=old;for(const[m,x]of others)m.material=x;scene.children.forEach((c,i)=>c.visible=vis[i]);scene.fog=f;scene.background=b}});
for(const k of['whole','paint','water']){await p.evaluate(k=>{globalThis.SHOW=k},k);await snap('mask-'+k,1,2)}
await b.close();
// The long sums, done beside the page and not in it: shaping the small things (small.js) and dividing the cushions again (soft.js). Together they are
// most of a second's work on a phone, and the page should not stop for them. This file is both ends of that: in the page it hands the work over, and as
// shape.min.js it is the one that does it. Where a browser has no such helpers, the page does it itself.
//   esbuild shape.js --bundle --minify --format=iife --target=es2022 --outfile=shape.min.js
import {shapes} from './small.js'
import {finer} from './soft.js'
const DO={small:q=>shapes(q,q.off),soft:q=>finer(...q.args)}
const inside=typeof document==='undefined'&&typeof self!=='undefined'&&typeof self.postMessage==='function'
if(inside)self.onmessage=({data:{id,what,q}})=>{
 try{const r=DO[what](q),give=new Set(),look=x=>{if(ArrayBuffer.isView(x))give.add(x.buffer);else if(x&&typeof x==='object')for(const k in x)look(x[k])};look(r);self.postMessage({id,r},[...give])}catch(e){self.postMessage({id,e:String(e)})}
}
let helper=null,count=0;const waiting=new Map()
export function hire(url){
 if(helper||typeof Worker==='undefined')return
 try{helper=new Worker(url);helper.onmessage=({data:{id,r,e}})=>{const w=waiting.get(id);waiting.delete(id);e?w?.no(new Error(e)):w?.yes(r)};helper.onerror=e=>{e.preventDefault?.();helper=null;for(const w of waiting.values())w.no(new Error('No helper'));waiting.clear()}}catch{helper=null}
}
export const dismiss=()=>{helper?.terminate();helper=null}
export async function work(what,q){
 if(helper)try{return await new Promise((yes,no)=>{const id=count++;waiting.set(id,{yes,no});helper.postMessage({id,what,q})})}catch(e){console.warn('Shaped in the page instead',e)}
 await new Promise(r=>setTimeout(r));return DO[what](q)
}

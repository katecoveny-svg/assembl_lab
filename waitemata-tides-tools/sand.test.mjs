// What a height means on the sand, and what the light does. Run: node --test waitemata-tides-tools/sand.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {flatten,heightAt} from '../waitemata-tides/tide.js'
import {dryAhead,edgeAt,spell,near} from '../waitemata-tides/sand.js'
import {hour,toward} from '../waitemata-tides/bay/hours.js'
const here=p=>new URL('../waitemata-tides/'+p,import.meta.url),events=flatten(JSON.parse(readFileSync(here('data/events.json'))))
const at=s=>Date.parse(s)/1000

// the survey, unpacked the way bay/beach.js unpacks it
function survey(){
 const b=gunzipSync(readFileSync(here('bay/data/beach.bin'))),W=b.readUInt16LE(0),H=b.readUInt16LE(2),n=W*H,o=new Int32Array(n)
 for(let i=0;i<n;i++){const c=b[4+i]|b[4+n+i]<<8,r=c>>>1^-(c&1),x=i%W,y=i/W|0;o[i]=r+(y?x?o[i-1]+o[i-W]-o[i-W-1]:o[i-W]:x?o[i-1]:0)}
 return {W,H,at:(x,f)=>o[Math.min(H-1,Math.max(0,Math.round(f+47.5)))*W+Math.min(W-1,Math.max(0,Math.round(x+383.5)))]/100-8}
}
const beach=survey()

test('the surveyed beach stands where the tide tables say the sea is',()=>{
 assert.equal(beach.W,768);assert.equal(beach.H,512)
 // dry sand at the top is above the highest tide, and the flat lies between a spring low and mean sea level
 assert.ok(beach.at(0,-6)>3.4,'top of the beach '+beach.at(0,-6))
 for(const f of [80,150,220,300])assert.ok(beach.at(0,f)>.45&&beach.at(0,f)<1.6,'flat at '+f+' m: '+beach.at(0,f))
 // a spring low uncovers hundreds of metres; a spring high leaves only the top
 assert.ok(edgeAt(beach.at,.5)>300);assert.ok(edgeAt(beach.at,3.4)<12);assert.ok(dryAhead(beach.at,.5)>dryAhead(beach.at,1)&&dryAhead(beach.at,1)>dryAhead(beach.at,2))
})
test('a spot on the sand goes under when the tide passes its height, and comes out again',()=>{
 const t=at('2026-12-27T15:40+13:00'),s=spell(events,t,1.2);assert.equal(s.under,false)
 assert.ok(Math.abs(heightAt(events,s.until).h-1.2)<.002,'height when it goes under');assert.ok(heightAt(events,s.until+600).h>1.2)
 assert.ok(Math.abs(heightAt(events,s.then).h-1.2)<.002);assert.ok(s.then>s.until&&s.then-s.until<12*3600)
 const under=spell(events,at('2026-12-27T10:42+13:00'),1.2);assert.equal(under.under,true);assert.ok(under.until>at('2026-12-27T10:42+13:00'))
})
test('above every tide stays dry, below every tide stays under, and past the tables nothing is invented',()=>{
 const t=at('2026-12-27T12:00+13:00');assert.deepEqual(spell(events,t,4.2),{under:false,until:null,then:null});assert.deepEqual(spell(events,t,-1),{under:true,until:null,then:null})
 assert.equal(spell(events,events.at(-1).t+86400,1),null);assert.equal(near(at('2026-12-27T12:02+13:00')),at('2026-12-27T12:00+13:00'))
})
test('the light changes smoothly from night to midday',()=>{
 let p=hour(-25);for(let a=-25;a<=80;a+=.25){const h=hour(a);assert.ok(['dusk','gold','day'].includes(h.a)&&['dusk','gold','day'].includes(h.b));assert.ok(h.t>=0&&h.t<=1);assert.ok(Math.abs(h.up-p.up)<.02&&h.sun.every((x,i)=>x>=0&&Math.abs(x-p.sun[i])<.4),'a jump at '+a);p=h}
 assert.deepEqual(hour(-25).sun,[0,0,0]);assert.equal(hour(-20).night,1);assert.equal(hour(30).night,0);assert.ok(hour(4).sun[0]>hour(4).sun[2]*2,'a low sun is warm')
})
test('the sun stands in the right place in the picture, which looks north-east over Rangitoto',()=>{
 const [x,y,z]=toward(0,50);assert.ok(Math.abs(x)<1e-9&&Math.abs(y)<1e-9&&z<-.999);assert.ok(toward(0,140)[0]>.999,'south-east is to the right')
})

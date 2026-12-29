// The keys and their clicks: one copy of the code, one small file of recordings with its licence, and nothing that sounds by itself.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs'
import {PART,spring,struck,sound} from '../../agency-home/showcase/click.js'
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8')

test('the recordings are small, cut as the page expects, and carry their licence',()=>{
 const size=statSync(new URL('agency-home/showcase/press.mp3',root)).size;assert.ok(size>2e4&&size<1.2e5,String(size))
 const kinds=Object.values(PART),takes=Math.max(...kinds.map(p=>p[0]+p[1]));assert.equal(takes,38);for(const[first,n,secs,loud]of kinds){assert.ok(n>=3,'several takes');assert.ok(secs<=.13&&loud<=.75&&first>=0)}
 // 38 takes of 0.18 s with a little either side, at 96 kbit/s
 assert.ok(Math.abs(size/12000-(38*.18+.2))<.3)
 assert.match(read('agency-home/showcase/press.LICENSE.txt'),/MIT License[\s\S]*Josh Comeau/)
 const list=JSON.stringify(JSON.parse(read('agency-home/tools/public-files.json')));for(const f of['press.mp3','press.LICENSE.txt','click.js'])assert.ok(list.includes('agency-home/showcase/'+f),f)
})
test('a key springs past where it was and settles',()=>{
 const v=spring().match(/-?[\d.]+/g).map(Number);assert.equal(v[0],0);assert.equal(v.at(-1),1);assert.ok(Math.max(...v)>1.15&&Math.max(...v)<1.45);assert.ok(v.slice(-6).every(x=>Math.abs(x-1)<.06))
 const d=struck(44100,[1,1,1],()=>.5);assert.ok(d.length>3000&&d.every(Number.isFinite))
})
test('nothing sounds where there is no sound to be had, and it does not throw',()=>assert.equal(sound('down'),false))
test('every page loads the same copy of the click and the frame',()=>{
 const skip=/node_modules|agency-home-dist|^\.git|\/preserved\/|^progress/,seen={click:new Set,frame:new Set},walk=d=>{for(const e of readdirSync(new URL(d,root),{withFileTypes:true})){const p=d+e.name;if(skip.test(p))continue;if(e.isDirectory())walk(p+'/');else if(/\.(html|m?js)$/.test(e.name)&&statSync(new URL(p,root)).size<3e6){const s=read(p);if(!/click\.js|shared\/quiet/.test(s)||p.startsWith('tests/'))continue
  for(const m of s.matchAll(/(?:agency-home\/showcase|\/showcase|\.)\/click\.js\?v=(\d+)/g))seen.click.add(m[1]);for(const m of s.matchAll(/shared\/quiet\/quiet\.(?:mjs|css)\?v=(\d+)/g))seen.frame.add(m[1])}}}
 for(const d of['agency-home/showcase/','lab/','shared/','garden/','roof-solar/','auckland/','architecture/house/','architecture/yacht/','showrooms/','bloom/','ocean/','manu/','aquarium/','slow-light/','year-thirty/','ask-the-house/','from-the-rain-up/','worlds/','waitemata-tides/','tamaki-from-the-air/','nz-planting-studio/'])if(existsSync(new URL(d,root)))walk(d)
 assert.deepEqual([...seen.click],[...seen.click].slice(0,1),'one version of click.js');assert.deepEqual([...seen.frame],[...seen.frame].slice(0,1),'one version of the frame')
})

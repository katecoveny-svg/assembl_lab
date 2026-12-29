// The boat designer: the page opens on its own picture, older links still arrive somewhere, and what a button promises is what the scene does.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8'),there=p=>fs.existsSync(new URL('../../'+p,import.meta.url))
const page=read('architecture/yacht/index.html'),code=read('architecture/yacht/dusk/page.js')

test('each place aboard has a picture to open on, wide and tall, and one for its button',()=>{
 for(const v of['out','deck','inside','helm'])for(const f of[`still/${v}.webp`,`still/${v}-tall.webp`,`dock/${v}.webp`])assert.ok(there('architecture/yacht/dusk/'+f),f)
 for(const f of[...page.matchAll(/(?:href|src)="(\/architecture\/yacht\/[^"?]+)/g)].map(m=>m[1].slice(1)))assert.ok(there(f)||there(f+'.html')||f.endsWith('/'),f)
})
test('a link made for the older studio goes there with what it asked for, and every other opens here',()=>{
 const run=q=>{let went='';const set={};new Function('location','document','URLSearchParams',page.match(/<script>\n\/\/ Links made[^\n]*\n([\s\S]*?)<\/script>/)[1])({search:q,replace:u=>went=u},{documentElement:{style:{setProperty:(k,v)=>set[k]=v}}},URLSearchParams);return[went,set]}
 assert.ok(there('architecture/yacht/studio.html'))
 assert.equal(run('?tour=1')[0],'/architecture/yacht/studio?tour=1');assert.equal(run('?view=upper%20table&time=dusk')[0],'/architecture/yacht/studio?view=upper%20table&time=dusk')
 for(const q of['','?hero=1','?view=exterior&time=sunset&palette=bay-linen&hull=Pacific%20pearl'])assert.deepEqual(run(q),['',{}])
 assert.match(run('?view=saloon')[1]['--still'],/still\/inside\.webp/);assert.match(run('?view=stern')[1]['--tall'],/still\/deck-tall\.webp/);assert.match(run('?view=helm&time=sunset&brief=yacht')[1]['--still'],/still\/helm\.webp/)
})
test('the fabrics on the lab’s front page are the ones the boat has, and choosing one changes the sofa',()=>{
 const covers=[...code.match(/const COVERS=\[(.+)\]\n/)[1].matchAll(/\['([^']+)',\[([^\]]+)\],'(#[0-9a-f]+)','([^']*)'\]/g)].map(m=>({name:m[1],rgb:m[2].split(',').map(Number),key:m[4]}))
 const room=read('index.html').match(/data-room="yacht"[^>]*>([\s\S]*?)<\/div>/)[1],asked=[...room.matchAll(/data-rgb="([^"]+)" data-palette="([^"]+)">([^<]+)</g)];assert.equal(asked.length,3)
 for(const[,rgb,key,name]of asked){const c=covers.find(x=>x.key===key);assert.ok(c,key);assert.equal(c.name,name);assert.deepEqual(c.rgb,rgb.split(',').map(Number))}
 // For three days the colour was kept and never used, so the buttons did nothing.
 const surface=read('agency-home/showcase/moonrise/saloon.js').match(/const surface=[\s\S]*?\n \}\n/)[0];assert.match(surface,/mix\(fabric,was/)
})

// Satisfying buttons: every sound is where the page looks for it, every button can be reached without a mouse, and nothing comes from anywhere else.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
const at=p=>new URL('../../'+p,import.meta.url),read=p=>readFileSync(at(p),'utf8'),page=read('buttons/page.js'),html=read('buttons/index.html'),things=read('buttons/scene/things.js'),scene=read('buttons/scene/scene.js'),make=read('tools/sounds/make_board.py')
const TAKES=Function('return '+page.match(/TAKES=(\{[^\n]*?\]\})/)[1])(),SLOT=+page.match(/SLOT=([\d.]+)/)[1]

test('the sounds: one small file, one slot for each take, in the order they were made',()=>{
 let next=0;for(const[k,[first,n,secs]]of Object.entries(TAKES)){assert.equal(first,next,k);assert.ok(n>=2,k+' has more than one take');assert.ok(secs>0&&secs<=SLOT,k);next+=n}
 assert.equal(SLOT*1000,+make.match(/SLOT = 44100, (\d+)/)[1])
 for(const k of make.match(/^ '([a-z-]+)': \(/gm))assert.ok(TAKES[k.match(/'([a-z-]+)'/)[1]],k)
 // every take, and a little either side, at 80 kbit/s
 const size=statSync(at('buttons/sounds.mp3')).size;assert.ok(Math.abs(size/10000-(next*SLOT+.2))<.4,String(size/10000));assert.ok(size<2.6e5)
 assert.match(read('buttons/sounds.LICENSE.txt'),/MIT License[\s\S]*Josh Comeau/)
})
test('whatever something on the board can say, there is a sound for it',()=>{
 const said=new Set([...things.matchAll(/return '([a-z-]+)'/g),...things.matchAll(/say\('([a-z-]+)'/g),...things.matchAll(/\?'([a-z-]+)':'([a-z-]+)'(?=\})/g)].flatMap(m=>m.slice(1)).filter(Boolean));for(const k of said)if(!['tick'].includes(k))assert.ok(TAKES[k],k)
 for(const m of scene.matchAll(/(?:key|jelly|toggle|metal|wrap|bead|dial):'([a-z-]+)'/g))assert.ok(TAKES[m[1]],m[1])
})
test('nine things, and a real, named control for each',()=>{
 const names=read('buttons/scene/kit.js').match(/NAMES=\[([^\]]+)\]/)[1].match(/[a-z]+/g);assert.equal(names.length,9)
 const real=page.match(/Object\.assign\(real,\{([\s\S]*?)\}\)\n/)[1];for(const n of names){assert.match(things,new RegExp(`name:'${n}'`));assert.match(real,new RegExp(`\\b${n}:(press|range)\\('`),n)}
 assert.match(page,/role:'switch','aria-checked'/);assert.match(page,/addEventListener\('keydown'/);assert.match(read('buttons/page.css'),/#hands>\*:focus-visible\{box-shadow/)
 // the sound can be turned off, and someone who asked for less movement gets less
 assert.match(html,/data-hush/);assert.match(page,/prefers-reduced-motion: reduce/);assert.match(page,/calm:reduced/)
})
test('it is all ours, and all here',()=>{
 for(const u of(html+page).matchAll(/(?:src|href)="([^"]+)"/g))if(/^https?:/.test(u[1]))assert.match(u[1],/^https:\/\/(lab\.assembl\.co\.nz|github\.com\/joshwcomeau)\//)
 assert.doesNotMatch(page,/https?:\/\//);const min=statSync(at('buttons/scene.min.js')).size;assert.ok(min>5e5&&min<1.05e6,String(min))
 for(const[f,most]of[['open.webp',2e5],['open-tall.webp',1.4e5],['share.jpg',1.8e5]]){const s=statSync(at('buttons/img/'+f)).size;assert.ok(s>2e4&&s<most,f+' '+s)}
 const v=new Set([...(html+page).matchAll(/scene\.min\.js\?v=(\d+)/g)].map(m=>m[1]));assert.equal(v.size,1,'one version of the scene')
})

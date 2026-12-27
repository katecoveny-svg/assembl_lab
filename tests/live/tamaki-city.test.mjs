// The sums behind Tāmaki Makaurau from the air: what a line of sight meets, when the sun gets to a spot, and that every file the page asks for is there.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {BLOCK,grid,meet,lit,hours,which,crown} from '../../tamaki-from-the-air/city/place.js'
import {route,STOPS} from '../../tamaki-from-the-air/city/flight.js'
import {hour} from '../../tamaki-from-the-air/city/hours.js'
import {sunPosition,dayStart} from '../../waitemata-tides/tide.js'
const at=new URL('../../tamaki-from-the-air/',import.meta.url),read=p=>fs.readFileSync(new URL(p,at),'utf8')

// flat ground at 10 m with one block 50 m high standing on it, 40 m square, in the middle of nowhere
const W=2160,H=2020,cell=BLOCK.w/W,flat=new Float32Array(W*H).fill(10),box=[100,140,200,240]
for(let j=0;j<H;j++)for(let i=0;i<W;i++){const x=BLOCK.x+(i+.5)*cell,z=BLOCK.z+(j+.5)*cell;if(x>box[0]&&x<box[1]&&z>box[2]&&z<box[3])flat[j*W+i]=60}
const g=grid(flat,W,H)

test('a line of sight stops at the first thing in its way',()=>{
 const roof=meet(g,[120,200,220],[0,-1,0]);assert.ok(Math.abs(roof.y-60)<.5)
 const wall=meet(g,[120,30,0],[0,-.0001,1]);assert.ok(Math.abs(wall.z-200)<3,'the north wall, at '+wall?.z)
 assert.equal(meet(g,[120,30,0],[0,.2,-1]),null)
})
test('a shadow reaches as far as the height and the sun say it should',()=>{
 // sun due west, 45 degrees up: a 50 m block shades 50 m of the ground east of it
 const sun={alt:45,az:270},spot=x=>lit(g,{x,y:10.2,z:220},sun);assert.equal(spot(150),false);assert.equal(spot(186),false);assert.equal(spot(196),true);assert.equal(spot(80),true)
 assert.equal(lit(g,{x:0,y:10.2,z:0},{alt:-2,az:270}),false)
})
test('hours of sun come from the real sun for the date',()=>{
 const day=dayStart('2026-12-27'),open=hours(g,{x:-800,y:10.2,z:900},day,day+86399,sunPosition);assert.equal(open.length,1)
 const clock=t=>new Date(t*1000).toLocaleTimeString('en-NZ',{timeZone:'Pacific/Auckland',hour12:false,hour:'2-digit',minute:'2-digit'})
 assert.match(clock(open[0][0]),/^06:/);assert.match(clock(open[0][1]),/^20:/)
 // just south of the block, a midwinter midday is lost and a midsummer one is not
 const south={x:120,y:10.2,z:262},noon=d=>lit(g,south,sunPosition(dayStart(d)+12.4*3600));assert.equal(noon('2026-06-21'),false);assert.equal(noon('2026-12-22'),true)
})
test('a tap finds the tallest thing standing there, and the top of a tree',()=>{
 const ring=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]],list=[{style:1,top:20,levels:[{ring:ring(0,0,40,40)}]},{style:4,top:60,levels:[{ring:ring(10,10,20,20)}]}]
 assert.equal(which(list,15,15,60),1);assert.equal(which(list,35,35,20),0);assert.equal(which(list,41,35,12),0);assert.equal(which(list,90,90,5),-1)
 const hill=grid(Float32Array.from({length:W*H},(_,k)=>{const x=BLOCK.x+(k%W+.5)*cell,z=BLOCK.z+(Math.floor(k/W)+.5)*cell;return Math.max(10,26-Math.hypot(x-300,z-300))}),W,H),t=crown(hill,306,304);assert.ok(Math.hypot(t.x-300,t.z-300)<3)
})
test('the way through starts and ends where it says, wide and tall, and never dips under the ground it flies over',()=>{
 for(const aspect of[1.6,.5]){const a=route(0,aspect),b=route(1,aspect);assert.ok(Math.hypot(a.x-STOPS[0].eye[0],a.z-STOPS[0].eye[2])<1);assert.ok(b.x>800&&b.z>1200);for(let p=0;p<=1;p+=.01){const r=route(p,aspect);assert.ok(r.y>20&&r.y<400&&Number.isFinite(r.yaw+r.pitch+r.focal+r.line))}}
})
test('the light is warm when the sun is low, and gone when it is down',()=>{
 const low=hour(5).sun,high=hour(60).sun;assert.ok(low[0]/low[2]>high[0]/high[2]*1.5);assert.ok(hour(-6).sun.every(x=>x===0));assert.ok(hour(-8).night>.95&&hour(30).night===0)
})
test('every file the page and the city ask for is in the folder',()=>{
 const html=read('index.html'),city=read('city/city.js');for(const[,f]of html.matchAll(/(?:src|srcset|href)="((?:media|city|page)[^"?]*)/g))assert.ok(fs.existsSync(new URL(f,at)),f)
 for(const n of['town.bin','light.bin','quay.bin','round.bin','marks.bin','trunks.bin','trees.bin','trees-s.bin','shade.avif','lamps.avif','lamps-s.avif','viaduct.avif','lawn.avif',...['city','suburbs','hills'].flatMap(x=>[x+'.avif',x+'-s.avif',x+'-s.webp'])])assert.ok(fs.statSync(new URL('city/data/'+n,at)).size>1000,n)
 for(const n of['gold','dusk','day'])for(const e of['.webp','-s.webp','.bin'])assert.ok(fs.existsSync(new URL('city/sky/'+n+e,at)),n+e)
 assert.match(city,/uniform/);assert.ok(fs.statSync(new URL('city/city.min.js',at)).mtimeMs>0)
 assert.match(html,/OpenStreetMap contributors/);assert.match(html,/not anyone’s proposal/)
})

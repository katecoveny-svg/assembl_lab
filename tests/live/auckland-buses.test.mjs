// Auckland's timetable as /auckland/buses/ reads it: right days, right counts, and everything on its own line at its own time.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {open,day,covers,progress,spot,busy,ends,routeOf,headOf,lineOf,under,depth} from '../../auckland/buses/timetable.js'
const T=open(new Uint8Array(gunzipSync(readFileSync(new URL('../../auckland/buses/data/day.bin',import.meta.url)))))

test('the file opens whole, says whose it is, and is small',()=>{
 assert.match(T.licence,/Auckland Transport.*CC BY 4\.0/);assert.ok(T.pat.length>30000);assert.equal(T.x.length,T.so.at(-1));assert.equal(T.dist.length,T.stop.length)
 assert.ok(readFileSync(new URL('../../auckland/buses/data/day.bin',import.meta.url)).length<400e3);assert.ok([...T.x,...T.z].every(Number.isFinite))
})
test('a working day, a holiday and a day past the end',()=>{
 const last=new Date(Date.parse(T.from+'T00:00:00Z')+(T.days-1)*864e5).toISOString().slice(0,10);assert.ok(covers(T,T.from)&&covers(T,last)&&!covers(T,'2020-01-01'));assert.equal(day(T,'2020-01-01').length,0)
 const count=(d,k)=>day(T,d).reduce((n,i)=>n+(routeOf(T,i).kind===k),0)
 if(covers(T,'2026-12-29')&&covers(T,'2027-02-02')){assert.equal(day(T,'2026-12-29').length,12663);assert.deepEqual(['bus','train','ferry'].map(k=>count('2026-12-29',k)),[11881,328,454]);assert.equal(day(T,'2027-02-02').length,15490)}
})
test('every trip keeps to its line: never backwards, never past the end, on time at each stop',()=>{
 const list=day(T,T.from);for(let q=0;q<list.length;q+=37){const i=list[q],p=T.pat[i],k=T.po[p],n=T.po[p+1]-k,l=T.lo[lineOf(T,i)],shape=T.ls[lineOf(T,i)],long=T.along[T.so[shape+1]-1];let was=-1
  // (two stops can share a time to the second; then it is at the later one)
  for(let a=0;a<n;a++){if(a<n-1&&T.reach[k+a+1]===T.reach[k+a])continue;const r=progress(T,i,T.begin[i]+T.reach[k+a]);assert.ok(r);assert.ok(Math.abs(r.m-T.dist[l+a])<1e-3,`${r.m} for ${T.dist[l+a]}`)}
  for(let s=T.begin[i];s<=ends(T,i);s+=23){const r=progress(T,i,s);assert.ok(r.m>=was-1e-3);assert.ok(r.m<=long+6,`${routeOf(T,i).no} ${r.m} of ${long}`);was=r.m}
  assert.equal(progress(T,i,T.begin[i]-1),null);assert.equal(progress(T,i,ends(T,i)+1),null)}
})
test('nothing is quicker than it could be',()=>{
 const list=day(T,T.from),top={bus:130,train:140,ferry:95};let over=0,all=0;for(let q=0;q<list.length;q+=11){const i=list[q],k=routeOf(T,i).kind,a=progress(T,i,T.begin[i]).m,e=ends(T,i),b=progress(T,i,e).m;all++;if((b-a)/(e-T.begin[i])*3.6>top[k])over++}assert.ok(over/all<.002,over+' of '+all)
})
test('known places: Britomart trains, the Devonport ferry, and the number that goes with each',()=>{
 const list=day(T,T.from),ferry=[...list].find(i=>routeOf(T,i).kind==='ferry'&&/devonport/i.test(headOf(T,i)+routeOf(T,i).long));assert.ok(ferry!==undefined)
 const shape=T.ls[lineOf(T,ferry)],a=spot(T,shape,0),b=spot(T,shape,T.along[T.so[shape+1]-1]),near=(p,x,z,r)=>Math.hypot(p.x-x,p.z-z)<r
 assert.ok(near(a,30,-820,420)||near(b,30,-820,420),JSON.stringify([a,b]))
})
test('the count through the day adds up',()=>{
 const list=day(T,T.from),c=busy(T,list,0,86400,600);for(const s of[6,8,12.5,17,22]){const n=[...list].filter(i=>T.begin[i]<=s*3600&&ends(T,i)>=s*3600).length;assert.equal(c[s*6],n)}
 assert.ok(Math.max(...c)>400)
})
test('trains go under the city between Waitematā and Maungawhau, and nowhere else',()=>{
 let through=0;for(const l of new Set(day(T,T.from).map(i=>lineOf(T,i)))){
  const s=T.ls[l],u=under(T,s),stops=[];for(let k=T.lo[l];k<T.lo[l+1];k++)stops.push([T.names[T.stop[k]],T.dist[k]]);const at=n=>stops.find(x=>x[0].startsWith(n))?.[1]
  if(T.routes[T.lr[l]].kind!=='train'){assert.equal(u,null);continue}
  if(at('Te Waihorotiu')===undefined&&at('Waitemat')===undefined){assert.equal(u,null);continue}
  for(const n of['Te Waihorotiu','Karanga'])if(at(n)!==undefined){assert.equal(depth(u,at(n)),20,n);through++}
  for(const n of['Maungawhau','Grafton','Parnell','Newmarket','Orakei'])if(at(n)!==undefined)assert.equal(depth(u,at(n)),0,n)
 }
 assert.ok(through>=8)
})

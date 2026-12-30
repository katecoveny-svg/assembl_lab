// The boat on the homepage, the lab's front page and the boat designer is one model with one picture of light. Shapes and light are made separately, so
// these check that they still belong together, and that she stays light enough for a phone.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
const at=p=>new URL('../../'+p,import.meta.url),read=p=>fs.readFileSync(at(p),'utf8')
const code=read('agency-home/showcase/boat.js'),{sheets,boat,paints}=await import(at('agency-home/showcase/boat.js'))
const charts=JSON.parse(code.match(/\nconst CHARTS=(.+)\n/)[1])

test('she needs nothing but her own file and her light',()=>{assert.doesNotMatch(code,/^\s*import /m);assert.match(boat(true).light,/light-s\.webp\?v=\d+$/);assert.match(boat(false,undefined,true).light,/light\.webp\?v=\d+$/)})
test('a phone and a computer draw the same pieces in the same order, and every one of them has its light',()=>{
 for(const hollow of[true,false]){
  const a=sheets(1,hollow),b=sheets(.5,hollow);assert.deepEqual(a.map(s=>s.part+s.no),b.map(s=>s.part+s.no))
  for(const s of a){for(const k of['P','N'])assert.ok(s[k].every(Number.isFinite),s.part+s.no+k);if(s.look.glow||s.look.kind==='glass')continue
   const c=charts[s.part]?.slice(s.no*5,s.no*5+5);assert.ok(c?.length===5&&c[2]>0,'no light for '+s.part+' '+s.no+': run tools/boat-hull again');const[x,y,w,h,t]=c;assert.ok(x>=0&&y>=0&&x+(t?h:w)<=1024&&y+(t?w:h)<=1024)}
 }
})
test('she keeps her size: 20.4 metres of hull and a beam of 5.5, floating at nought',()=>{
 let lo=[9,9,9],hi=[-9,-9,-9];for(const s of sheets(1,true).filter(s=>s.look.kind==='paint'))for(let i=0;i<s.P.length;i+=3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],s.P[i+k]);hi[k]=Math.max(hi[k],s.P[i+k])}
 assert.ok(Math.abs(hi[0]-10.2)<.01&&lo[0]>-11.6&&hi[2]>2.6&&hi[2]<2.76&&lo[1]<-.2)
})
test('what a phone has to fetch for her is small, and the homepage ships it',()=>{
 const gz=zlib.gzipSync(code).length,s=fs.statSync(at('agency-home/showcase/moonrise/boat/light-s.webp')).size,l=fs.statSync(at('agency-home/showcase/moonrise/boat/light.webp')).size
 assert.ok(gz<40e3,'boat.js '+gz);assert.ok(s<130e3,'light-s '+s);assert.ok(l<420e3,'light '+l);const list=JSON.parse(read('agency-home/tools/public-files.json')).files;for(const f of['light.webp','light-s.webp'])assert.ok(list['showcase/moonrise/boat/'+f])
})
test('there is a colour for every hull a page can ask for',()=>assert.equal(paints.length,read('agency-home/showcase/home.js').match(/const HULLS=\[([^\]]+)\]/)[1].split(',').length))

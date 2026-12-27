import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const here=new URL('../showrooms/ridge/',import.meta.url),read=n=>readFileSync(new URL(n,here)),meta=JSON.parse(read('light/house.json'))

test('every corner of the Ridge House has its light', () => {
  assert.equal(meta.meshes.reduce((n,m)=>n+m[1],0),meta.corners)
  const steps=gunzipSync(read('light/corners.pack'));assert.equal(steps.length,meta.corners*12)
  // Column seven says whether a corner looks in the picture or carries its own light. It is one or the other.
  let flag=0,inPicture=0,lit=0;for(let i=0;i<meta.corners;i++){flag=flag+steps[7*meta.corners+i]&255;assert.ok(flag===0||flag===255);inPicture+=flag>0}
  for(let k=0,v=0;k<3;k++){v=0;for(let i=0;i<meta.corners;i++){v=v+steps[k*meta.corners+i]&255;lit+=v>0}}
  assert.ok(inPicture>8000&&inPicture<meta.corners/4);assert.ok(lit>meta.corners)
  for(const list of [meta.picture,meta.corner]){assert.equal(list.length,3);for(const v of list)assert.ok(v>.1&&v<12)}
})

test('the page asks for its light before the scene needs it, and has a second copy for older browsers', () => {
  const page=String(read('index.html')),scene=String(read('light.mjs')),key=scene.match(/KEY='(\?v=\d+)'/)[1]
  for(const n of ['house.json','corners.pack','air.pack'])assert.ok(page.includes(`'${n}'`),n)
  assert.ok(page.includes(`warm('./light/'+name+'${key}','fetch')`))
  assert.ok(page.includes(`.avif${key}`))
  for(const n of ['day','dusk','lamp'])for(const kind of ['avif','webp'])assert.ok(existsSync(new URL(`light/${n}.${kind}`,here)),n+kind)
})

test('one version key for every part of the page that changed together', () => {
  const page=String(read('index.html')),want=new Map([...page.matchAll(/href="\.\/([a-z-]+\.mjs)\?v=(\w+)"/g)].map(m=>[m[1],m[2]]))
  for(const f of ['app.mjs','view.mjs','house.mjs','interiors.mjs','light.mjs','land.mjs','water.mjs'])for(const m of String(read(f)).matchAll(/(?:from\s*|import\()'\.\/([a-z-]+\.mjs)\?v=(\w+)'/g))if(want.has(m[1]))assert.equal(m[2],want.get(m[1]),`${f} asks for ${m[1]}`)
})

test('the garden knows the light in every cell of air round the house', () => {
  const all=gunzipSync(read('light/air.pack')),k=all.readUInt16LE(0),q=JSON.parse(all.subarray(2,2+k)),cells=q.n[0]*q.n[1]*q.n[2]
  assert.equal(all.length,2+k+cells*16)
  for(const v of q.most)assert.ok(v>.01&&v<4)
  // The box holds the house and the planting that can be seen from it.
  for(const [i,a,b] of [[0,-22,22],[1,-12,10],[2,-15,24]])assert.ok(q.lo[i]<=a&&q.lo[i]+q.step[i]*(q.n[i]-1)>=b)
  // By day there is more light above the trees than under them.
  const at=(x,y,z,c)=>{const g=[x,y,z].map((v,i)=>Math.round((v-q.lo[i])/q.step[i]));let v=0;const row=2+k+(c*q.n[2]*q.n[1]+g[2]*q.n[1]+g[1])*q.n[0];for(let i=0;i<=g[0];i++)v=v+all[row+i]&255;return v}
  assert.ok(at(-14,10.5,2,1)>1.4*at(-14,3,-3,1))
})

test('sky, sea and shore are asked for with the key the scene uses, and the land across the water is credited', () => {
  const page=String(read('index.html')),key=f=>String(read(f)).match(/KEY='(\?v=\d+)'/)[1]
  assert.equal(key('heavens.mjs'),key('light.mjs'));assert.equal(key('air.mjs'),key('light.mjs'))
  assert.ok(page.includes("warm('./light/'+name+'"+key('heavens.mjs')+"','fetch')"))
  for(const n of ['sky-day','sky-dusk','coast-day','coast-dusk','coast-shape'])for(const kind of ['avif','webp'])assert.ok(existsSync(new URL(`light/${n}.${kind}`,here)),n+kind)
  for(const n of ['leaves','leaves-small','leaves-faces','fronds','fronds-small','fronds-faces'])assert.ok(existsSync(new URL(`planting/${n}.webp`,here)),n)
  assert.match(page,/Te Matuku Bay/);assert.match(page,/CC BY 4\.0/);assert.match(page,/licensed by Auckland Council/);assert.match(page,/Tuarangi by TOA Architects/)
})

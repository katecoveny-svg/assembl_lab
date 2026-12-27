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
  for(const n of ['house.json','corners.pack'])assert.ok(page.includes(`./light/${n}${key}`),n)
  assert.ok(page.includes(`.avif${key}`))
  for(const n of ['day','dusk','lamp'])for(const kind of ['avif','webp'])assert.ok(existsSync(new URL(`light/${n}.${kind}`,here)),n+kind)
})

test('one version key for every part of the page that changed together', () => {
  const page=String(read('index.html')),want=new Map([...page.matchAll(/href="\.\/([a-z-]+\.mjs)\?v=(\w+)"/g)].map(m=>[m[1],m[2]]))
  for(const f of ['app.mjs','view.mjs','house.mjs','interiors.mjs','light.mjs'])for(const m of String(read(f)).matchAll(/(?:from\s*|import\()'\.\/([a-z-]+\.mjs)\?v=(\w+)'/g))if(want.has(m[1]))assert.equal(m[2],want.get(m[1]),`${f} asks for ${m[1]}`)
})

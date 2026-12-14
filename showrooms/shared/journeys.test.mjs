import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {journeys,productPath,agencyPath,interest} from './journeys.mjs'

const params=u=>new URLSearchParams(new URL(u).hash.slice(1))
const root=new URL('../../',import.meta.url)
test('every buyer path resolves and returns to the agency with a known label',()=>{
  for(const [key,v] of Object.entries(journeys)){
    const entry=productPath(key)
    assert.equal(entry.origin,'https://lab.assembl.co.nz')
    assert.ok(existsSync(new URL('.'+entry.pathname+'index.html',root)),key)
    assert.equal(entry.searchParams.get('brief'),key)
    const back=agencyPath(key)
    assert.equal(new URL(back).origin,'https://www.assembl.co.nz')
    const fields=interest(params(back))
    assert.equal(fields.title,v.title)
    assert.equal(fields.topic,v.topic)
    assert.equal(fields.url,entry.href)
    for(const option of v.options??[]){
      const body=interest(params(agencyPath(key,option)))
      assert.ok(body.description.includes(option),key)
    }
  }
})

test('a complete study is reproducible and an invalid link cannot transport personal fields',()=>{
  for(const [key,item] of Object.entries(journeys)){
    if(!item.codec)continue
    const codec=item.codec,s=codec.make()
    const original=codec.pack(s)
    const back=agencyPath(key,'',original)
    const draft=interest(params(back))
    assert.equal(params(draft.url).get('decision'),original)
    assert.ok(draft.lines.length>=2)
    assert.equal(new URL(draft.url).searchParams.get('scene'),key)
    assert.equal(interest(params(agencyPath(key,'','v1.team.private'))).lines.length,0)
  }
  const note='private-visitor-address'
  assert.equal(agencyPath(note),null)
  assert.equal(productPath('constructor'),null)
  assert.equal(interest(new URLSearchParams('visit=__proto__')),null)
  for(const key of Object.keys(journeys)){
    const body=interest(new URLSearchParams({visit:key,decision:note,other:note,option:note,site:note}))
    assert.ok(!JSON.stringify(body).includes(note))
    assert.ok(!agencyPath(key,note,note).includes(note))
  }
})

test('the public draft distinguishes a gate shortfall from a plan and restores the roof hour',()=>{
  const codec=journeys.build.codec
  const short=codec.pack({...codec.make(),gate:280,corridor:1})
  const build=interest(params(agencyPath('build','',short)))
  assert.match(build.description,/500 mm short/)
  assert.match(build.description,/side route requested/)
  const roof=interest(params(agencyPath('roof','09:00')))
  assert.equal(new URL(roof.url).searchParams.get('studyHour'),'9')
  const fish=interest(params(agencyPath('reef','Kahawai')))
  assert.equal(new URL(fish.url).searchParams.get('fish'),'kahawai')
  assert.match(readFileSync(new URL('showrooms/shared/return.mjs',root),'utf8'),/window.top===window/)
})

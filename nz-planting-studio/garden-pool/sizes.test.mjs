import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,conflict} from './src/model.mjs'
import {shells,shellFor,chooseSize,shellAge,shellURL} from './src/shells.mjs'
import {cost,reading,compareCosts,enquiry,schedule} from './src/pricing.mjs'
import {encode,decode} from './src/share.mjs'
import {sizeList,readSizes} from '../../functions/api/garden-prices.js'

const asOf=Date.parse('2026-12-14T23:27:18Z')
const tr=(...items)=>'<tr>'+items.map(v=>'<td>'+v+'</td>').join('')+'</tr>'
// Artificial prices and minimal structural markers. No supplier imagery.
const sample='<title>Thermasplash Pools | Fully Insulated Fibreglass Swimming Pools</title>'+
  '<link rel="canonical" href="'+shellURL+'"/><p>Sizes are for indicative pricing</p>'+
  '<p>1.5m with 1.4m water depth across all sizes</p><p>Prices include GST</p>'+
  '<table>'+tr('Prices','3mx3m','3mx4m','3mx5m','3mx6m','3mx7m','Round 3m')+
  tr('Pool Only','$20,000','$22,000','$25,000','$33,995','$37,995','$29,999')+
  tr('Installation Kit +$4,700','','','','','','')+'</table>'+
  '<p>Excludes: Custom steps and seats, delivery, electrical, pipework, any council costs, and installation costs.</p>'
const fake=(cents=0)=>({checked:asOf,currency:'NZD',entries:sizeList(sample,asOf).map(r=>({...r,cents:r.cents+cents}))})
test('Nominal shell sizes are separate from a round pool, labour and equipment',()=>{
  const matches=sizeList(sample,asOf)
  assert.equal(matches.length,5)
  assert.deepEqual(matches.map(v=>v.cents),[2000000,2200000,2500000,3399500,3799500])
  assert.deepEqual(matches.map(v=>v.sku),shells.map(s=>s.sku))
  for(const [old,value] of [['3mx3m','4mx3m'],['Pool Only','Installed'],['include GST','exclude GST'],
    ['$20,000','$20,000 + freight'],['$22,000','$1,000'],['$25,000','Sold out'],['Prices include','USD Prices include'],
    ['and installation costs',''],['1.4m water','1.2m water'],['our-pools','different'],['$4,700','POA'],['<tr>','<table><tr>']]){
    assert.deepEqual(sizeList(sample.replace(old,()=>value),asOf),[],old)
  }
})
test('Public input is anonymous, bounded and dated. No arbitrary site selection, expired or ambiguous pages',async()=>{
  const request=(age,html=sample,type='text/html')=>async(url,opts)=>{
    assert.equal(url,shellURL)
    assert.deepEqual(Object.keys(opts).sort(),['headers','redirect','signal'])
    assert.deepEqual(opts.headers,{Accept:'text/html','Cache-Control':'no-cache'})
    assert.equal(opts.redirect,'manual')
    return new Response(html,{headers:{Age:String(age),Date:new Date(asOf).toUTCString(),'Content-Type':type}})
  }
  let phase
  const fetch=(f,delta=0)=>readSizes(f,()=>asOf+delta,v=>{phase=v})
  const data=await fetch(request(900))
  assert.equal(data[0].asOf,asOf-900000)
  assert.equal(phase,'listed')
  for(const f of [request(-1),request(99999),request('noise'),request(0,sample,'application/json'),
    request(0,' '.repeat(1800001)+sample),async()=>Response.redirect('https://example.org/'),async()=>{throw Error()}]){
    assert.deepEqual(await fetch(f),[])
  }
  assert.deepEqual(await fetch(request(5),shellAge+1),[])
  assert.equal(phase,'stale')
  assert.deepEqual(await fetch(request(5),-62000),[])
  assert.equal(phase,'stale')
})
test('One reversible decision changes a real pool footprint. Only exact shells receive an allowance',()=>{
  const s=initial()
  for(const {length,sku} of shells){
    const a=chooseSize(s,length)
    assert.equal(shellFor(a).sku,sku)
    assert.equal(a.items,s.items)
    assert.equal(a.wild,s.wild)
    assert.equal(a.items.some(p=>conflict(a,p)),false)
    const c=cost(a,fake(),asOf)
    assert.equal(c.dims.sheets,null)
    assert.equal(c.dims.volume,4200*length)
    assert.equal(c.rows.find(r=>r.key==='Pool installation').included,false)
    assert.equal(c.rows.some(r=>r.key==='Pool lining'),false)
    assert.equal(c.rows.find(r=>r.key==='Pool only').sku,sku)
    assert.equal(c.rows.find(r=>r.key==='Pool only').kind,'Indicative list')
    assert.equal(c.rows.find(r=>r.key==='Pool only').included,true)
    assert.match(encode(a),/^g2-/)
    const publicCopy=decode(encode(a))
    assert.equal(encode(publicCopy),encode(a))
    assert.equal(shellFor(publicCopy).sku,sku)
    assert.deepEqual(cost(publicCopy,fake(),asOf),c)
    for(const changes of [{width:3.4},{shelf:.3},{depth:1.5},{lining:'Crystal'},{shape:'Oval'},{length:3.5}]){
      const b={...a,...changes}
      assert.equal(shellFor(b),undefined)
      assert.equal(cost(b,fake(),asOf).rows.some(r=>r.sku===sku),false)
    }
  }
  assert.match(encode(s),/^g1-/)
  assert.equal(encode(decode(encode(s))),encode(s))
  assert.equal(chooseSize(s,8),undefined)
})
test('Price freshness, separate fill cost, revisions and one-unit redaction',()=>{
  const s=chooseSize(initial(),7),smaller=chooseSize(s,6)
  const a=cost(s,fake(),asOf),b=cost(smaller,fake(),asOf)
  assert.equal(compareCosts(a,b).delta,-400000-1033)
  const row=a.rows.find(r=>r.key==='Pool only')
  assert.equal(row.incl,3799500)
  const newer=cost(s,fake(150000),asOf)
  assert.equal(newer.total-a.total,150000)
  assert.equal(row.incl,3799500)
  assert.equal(reading(fake(),asOf+901000),null)
  assert.equal(reading({...fake(),checked:asOf+shellAge+1},asOf+shellAge+1),null)
  const manual={...s,rates:{[row.rateKey]:41873.12},rateDays:{[row.rateKey]:'15 Dec 2026'}}
  const priced=cost(manual,fake(),asOf)
  assert.equal(priced.rows[0].kind,'Allowance')
  assert.match(schedule(manual,priced),/41873.12/)
  assert.match(schedule(s,a),/Indicative list/)
  assert.equal(encode(manual),encode(s))
  for(const v of [schedule(manual,priced,true),enquiry(manual,'https://example.org/'),enquiry(s)]){
    assert.match(v,/GP-FG-7X3/)
    assert.match(v,/Thermasplash/)
    assert.doesNotMatch(v,/\$|41873|37995|subtotal|deltas?|margin|GST basis|48154|allowance/i)
  }
})

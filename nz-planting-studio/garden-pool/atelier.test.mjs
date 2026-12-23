import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,measures,conflict} from './src/model.mjs'
import {cutaway} from './src/clearance.mjs'
import {stroke,flyers,grass,flax,areaUnder} from './src/strokes.mjs'
import {reading,cost,allowance,compareCosts,schedule,enquiry} from './src/pricing.mjs'
import {encode,decode} from './src/share.mjs'
import {comparison} from './src/cost-panel.mjs'
import {retailLine,planting,lists,mosaic} from './src/book.mjs'
import {readList,onRequest} from '../../functions/api/garden-prices.js'

const now=Date.parse('2026-12-14T22:08:02Z')
const s={...initial(),lining:'Crystal'}
const quote={checked:now,currency:'NZD',entries:[['CRWH5x5',790],['carcobT',695],['phortpP',1495],
  ['cora1.0l',1895],['metexc60',2995],['LSTLA3613',1495]].map(([sku,cents])=>({sku,cents,status:'priced',asOf:now-5000}))}
test('Retail refresh is separate from design changes and kept CSV prices',()=>{
  const a=cost(s,quote,now),csv=schedule(s,a)
  const updated={...quote,checked:now+1000,entries:quote.entries.map(e=>e.sku==='CRWH5x5'?{...e,cents:890,asOf:now+1000}:e)}
  const b=cost(s,updated,now+1000),d=compareCosts(a,b)
  assert.equal(a.rows.find(r=>r.sku==='CRWH5x5').qty,565)
  assert.equal(d.delta,56500)
  assert.equal(d.rateDelta,56500)
  assert.equal(d.designDelta,0)
  assert.match(comparison(a,b),/Price change \+NZ\$565\.00.*Design change NZ\$0\.00/)
  assert.equal(schedule(s,a),csv)
  assert.notEqual(schedule(s,b),csv)
  const next={...s,width:s.width-.2}
  const c=cost(next,updated,now+1000)
  assert.equal(compareCosts(a,c).designDelta,c.total-b.total)
  assert.equal(compareCosts(b,a).designDelta,0)
  const missing=cost(s,null,now)
  assert.equal(compareCosts(a,missing).designDelta,null)
  assert.doesNotMatch(comparison(a,missing),/Design change/)
})
test('the camera reported above the roof sees the water, with the house intact on return',()=>{
  const target={x:-1.05,y:.056,z:-.306}
  assert.deepEqual(cutaway(s,{x:-.970,y:5.753,z:-5.821},target),{house:true,shades:true})
  assert.deepEqual(cutaway(s,{x:2.73,y:.67,z:.986},target),{house:false,shades:false})
  assert.deepEqual(cutaway(s,{x:4.6,y:1.52,z:3},{x:-.65,y:.63,z:-.76}),{house:false,shades:false})
  assert.equal(cutaway(s,{x:0,y:18,z:.01},{x:0,y:.1,z:0}).house,false)
})
test('true wet faces include the shallow shelf and riser, with whole sheets and separate guide',()=>{
  const a=allowance(s)
  assert.equal(a.volume,31552);assert.equal(a.area,52.56)
  assert.equal(a.sheets,565)
  assert.equal(allowance({...s,shelf:0}).sheets,592)
  assert.equal(allowance({...s,shape:'L'}).sheets<565,true)
  assert.equal(allowance({...s,shape:'Oval',shelf:2}).sheets,allowance({...s,shape:'Oval',shelf:0}).sheets)
  assert.deepEqual(a.band,[32000,60000])
  assert.equal(allowance({...s,length:7.4}).band,null)
  assert.deepEqual(allowance({...s,length:9}).band,[60000,80500])
  const r=cost(s,quote,now)
  assert.equal(r.rows.find(x=>x.key==='Pool lining').incl,565*790)
  assert.equal(r.rows.find(x=>x.key==='Water').incl,7762)
  assert.equal(r.rows.find(x=>x.key==='Pool shell & install').included,false)
  assert.equal(cost({...s,lining:'Ocean blue'},quote,now).rows.find(x=>x.key==='Pool lining').included,false)
})
test('distance sampling has gaps, caps, no charges on submerged or duplicate marks and no edits to an old design',()=>{
  const a=stroke(s,'Coastal drift'),b=stroke(s,'Coastal drift')
  const point=i=>({x:-4+i*.1,z:5.48})
  a.sample(point(0));a.sample(point(70))
  for(let i=0;i<=70;i++)b.sample(point(i))
  assert.deepEqual(a.result,b.result)
  assert.ok(a.count>=9&&a.added.some(v=>v.type===flax))
  assert.ok(!a.added.some(p=>conflict(s,p)))
  assert.equal(s.items.length,107)
  const dry=stroke(s,grass);dry.sample({x:0,z:0});dry.sample({x:0,z:-3});dry.sample(null)
  assert.equal(dry.result,s)
  const blank={...s,items:[]}
  const c=stroke(blank,grass)
  for(let i=0;i<200;i++)c.sample({x:-3,z:5.8})
  assert.equal(c.count,1)
  assert.equal(compareCosts(cost(blank,quote,now),cost(c.result,quote,now)).delta,695)
  const erase=stroke(c.result,'Erase');erase.sample({x:-3,z:5.8})
  assert.deepEqual(erase.result.items,[])
})
test('coping, decking, house and water are distinct targets, including oval and L voids',()=>{
  assert.equal(areaUnder(s,{x:0,z:0}),'lining')
  assert.equal(areaUnder(s,{x:0,z:1.73}),'stone')
  assert.equal(areaUnder(s,{x:3.94,z:0}),'boards')
  assert.equal(areaUnder(s,{x:0,z:-3}),'boards')
  assert.equal(areaUnder(s,{x:0,z:-5.1}),'finish')
  assert.equal(areaUnder({...s,shape:'L'},{x:3,z:1}),'soil')
  assert.equal(areaUnder({...s,shape:'Oval'},{x:3.37,z:1.5}),'soil')
})
test('visitors stay illustrative and unpriced, can move, and redacted links carry no rate or delta even with one unit',()=>{
  let design={...s,items:[],rates:{}}
  for(const [i,name] of flyers.entries()){
    const pen=stroke(design,name);pen.sample({x:i,z:4.9});pen.sample({x:i,z:5.5})
    design=pen.result
  }
  assert.equal(design.wild.length,4)
  assert.deepEqual(measures(s),measures({...s,wild:design.wild}))
  const a={...design,rates:{Glazing:582.12,'Pool shell & install · Rectangle · 7 · 3.4 · 1.5 · 1':12345.67},rateDays:{Glazing:'private'}}
  const b={...a,rates:{Glazing:731.11,'Pool shell & install · Rectangle · 7 · 3.4 · 1.5 · 1':713.55}}
  assert.notEqual(cost(a,quote,now).total,cost(b,quote,now).total)
  assert.equal(encode(a),encode(b))
  assert.deepEqual(decode(encode(a)),design)
  assert.equal(schedule(a,cost(a,quote,now),true),schedule(b,cost(b,quote,now),true))
  assert.doesNotMatch(schedule(a,cost(a,quote,now),true),/NZD|subtotal|allowance|private|12345\.67/i)
  assert.equal(decode('g1-'+'0'.repeat(3000)),undefined)
  assert.equal(decode(encode({...s,items:s.items.concat({type:flax,x:0,z:0})})),undefined)
  assert.ok(decode(encode(s)))
})
test('the board layout drives lineal metres, with clearance and no rate or amount in a one-unit draft',()=>{
  const v={...s,finish:'Rustic',boards:'Kwila 140',items:[],rates:{'Pool shell & install · Rectangle · 7 · 3.4 · 1.5 · 1':51738.29}}
  const checked={...quote,entries:[...quote.entries,{sku:'15025KD',cents:2190,status:'priced',asOf:now-2200}]}
  const r=cost(v,checked,now)
  const select=key=>r.rows.find(row=>row.key===key)
  assert.equal(select('Deck').qty,198)
  assert.equal(select('Deck').incl,198*2190)
  assert.equal(select('Pool end decks').qty,68)
  assert.equal(select('Opaque walls').qty,300)
  assert.equal(select('Opaque walls').included,false)
  assert.ok(decode(encode(v)))
  assert.equal(enquiry(v),enquiry({...v,rates:{}}))
  assert.match(enquiry(v),/CRWH5x5.*clearance.*565.*confirm stock/i)
  assert.match(schedule(v,r,true),/clearance/i)
  assert.doesNotMatch(enquiry(v),/51738|51,738|\$|NZD|subtotal|trade|margin/i)
})
test('expiry, wrong unit, unknown currency, backorders, duplicates and changed supplier ID fail closed',async()=>{
  const p=planting[grass]
  const item={id:p.id,sku:p.sku,name:'Carex comans Bronze · Pot',permalink:p.url,type:'simple',is_in_stock:true,
    is_purchasable:true,is_on_backorder:false,prices:{price:'695',currency_code:'NZD',currency_minor_unit:2}}
  assert.equal(retailLine(item,p).cents,695)
  for(const change of [{sku:'x'},{id:1},{type:'variable'},{permalink:'https://example.org'},{prices:{...item.prices,currency_code:'AUD'}},
    {prices:{...item.prices,currency_minor_unit:0}},{prices:{...item.prices,price:'-1'}},{has_options:true}]){
    assert.equal(retailLine({...item,...change},p),null)
  }
  assert.deepEqual(retailLine({...item,is_on_backorder:true},p),{sku:p.sku,status:'backorder'})
  const store=(rows,delay=0)=>async url=>{
    assert.equal(new URL(url).origin,'https://www.greenleafnurseries.co.nz')
    return Response.json(rows,{headers:{Date:new Date(now-delay).toUTCString()}})
  }
  assert.equal((await readList(lists[0],store([item]),()=>now)).length,1)
  assert.deepEqual(await readList(lists[0],store([item,item]),()=>now),[])
  assert.deepEqual(await readList(lists[0],store([item],600000),()=>now),[])
  assert.equal(reading(quote,now+901000),null)
  assert.equal(reading({...quote,currency:'AUD'},now),null)
  assert.equal(cost(s,quote,now+901000).checks,0)
  assert.equal(cost(s,quote,Date.parse('2027-07-01T00:10:00+12:00')).confirmed,0)
  for(const [path,opts,status] of [['?q=x',{},400],['',{method:'POST'},405],['',{headers:{Origin:'https://other.example'}},403]]){
    assert.equal((await onRequest({request:new Request('https://lab.assembl.co.nz/api/garden-prices'+path,opts)})).status,status)
  }
})

test('anonymous Worker lookups use a fixed endpoint and never forward browser-only options',async()=>{
  let request,status
  await readList(lists[2],async (url,opts)=>{
    request={url,opts};return new Response('Gone',{status:404})
  },()=>now,s=>status=s)
  assert.equal(request.url,'https://www.itmstratford.co.nz/wp-json/wc/store/v1/products?include=2872,17391,3154')
  assert.deepEqual(request.opts.headers,{Accept:'application/json'})
  assert.equal(Object.hasOwn(request.opts,'credentials'),false)
  assert.equal(request.opts.redirect,'manual')
  assert.equal(status,'unavailable')
})

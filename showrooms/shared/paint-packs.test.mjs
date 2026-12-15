import test from 'node:test'
import assert from 'node:assert/strict'
import {shop,product,variants,references,current,supply,requiredMl,difference,priceLifetime,packSheet,readAmount,entered,usable,dataSheet,coverage} from './paint-packs.mjs'
import {readPaint,paintList,onRequest} from '../../functions/api/paint-prices.js'
import {fresh,entry,pack,unpack,selections,setRate} from './specification.mjs'

const when=Date.parse('2026-12-15T01:14:55Z')
const prices=[17481,11168,7649,5279,20400,8370,18400,7860]
const shopPage=(offers=variants.map((v,i)=>({'@type':'https://schema.org/Offer',sku:v.sku,name:v.name,
  price:prices[i]/100,priceCurrency:'NZD',url:v.url,availability:'https://schema.org/InStock'})))=>
  '<link rel="canonical" href="'+shop+'/"><meta property="product:price:currency" content="NZD"/>'+
  '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'Product',name:product,offers,sku:'1470000'})+'</script>'
const html=shopPage()
const book={asOf:when,checked:when,currency:'NZD',gst:true,entries:paintList(html)}
const cost=(i,coats=2,extra=10,b=book)=>supply(b,references[i].finish,2340,coats,extra,when)
const list=()=>[0,1].map(side=>entry(fresh(),0,side))
const change=(i,patch)=>({...book,entries:book.entries.map((p,k)=>k===i?{...p,...patch}:p)})

test('Gallery wall reference round-up is once, at 1 mL, and remains separate from CH-CP-01',()=>{
  assert.equal(selections[0].q100,2340)
  assert.deepEqual(references.map(r=>r.finish),selections[0].options.map(o=>o.name))
  assert.equal(requiredMl(2340,2,10),3432)
  assert.equal(requiredMl(2341,2,10),3434)
  assert.throws(()=>requiredMl(2340,4,10))
  assert.throws(()=>requiredMl(-1,2,10))
  assert.deepEqual(book.entries.map(p=>p.cents),prices)
  assert.deepEqual(cost(0).lines.map(p=>p.sku),['1470104_Y85-015-083_HFTEA'])
  assert.equal(cost(0).cents,17481)
  assert.equal(cost(1).cents,20400)
  assert.equal(cost(2).cents,18400)
  assert.equal(difference(cost(0),cost(1)),2919)
  assert.equal(difference(cost(1),cost(2)),-2000)
  assert.equal(list()[0].subtotal,79560)
  assert.equal(list()[1].subtotal,112320)
})
test('Whole tins, smaller combinations, equal-cost tie, cheaper promotion and stock change',()=>{
  assert.equal(cost(1,3).need,5148)
  assert.deepEqual(cost(0,3).lines.map(p=>p.ml),[4000,2000])
  assert.equal(cost(0,3).cents,28649)
  assert.equal(cost(1,3).cents,37140)
  assert.equal(cost(2,3).cents,34120)
  assert.equal(cost(0,3,0).ml,5000)
  assert.equal(cost(0,2,10,change(1,{cents:5000})).cents,10000)
  assert.equal(cost(0,2,10,change(0,{cents:22336})).count,1)
  const limited=cost(1,2,10,change(4,{status:'out',cents:null}))
  assert.equal(limited.partial,true)
  assert.equal(limited.cents,33480)
  const incomplete=cost(1,2,10,change(4,{status:'unavailable',cents:null}))
  assert.equal(incomplete.cents,null)
  assert.equal(difference(cost(0),incomplete),null)
  assert.equal(cost(0,2,10,change(4,{status:'unavailable',cents:null})).cents,17481)
})
test('Wrong shelf price, altered identity, duplicates and incomplete offers fail closed',()=>{
  for(const [a,b] of [['174.81','174.819'],['174.81','-1'],['"price":174.81','"price":10,"price":174.81'],
    ['"priceCurrency":"NZD"','"priceCurrency":"USD"'],['?size=4L','?size=1L'],['Half%20Tea','Tea'],
    ['1470104_','1470105_'],['White Colour','Different'],['InStock','BackOrder'],['schema.org/Offer','schema.org/Different'],
    ['"sku":"1470000"','"sku":"1470001"'],['rel="canonical"','rel="alternate"']]){
    const altered=html.replace(a,b)
    if(altered!==html)assert.equal(paintList(altered)[0]?.cents??null,null)
  }
  const first=html.slice(html.indexOf('[{')+1,html.indexOf('},{')+1)
  assert.deepEqual(paintList(html.replace(first,first+','+first)),[])
  assert.deepEqual(paintList('x'.repeat(6500000)),[])
  assert.equal(paintList(html.replace('InStock','OutOfStock'))[0].status,'out')
  assert.equal(current(book,when+priceLifetime),false)
  assert.equal(current({...book,checked:when+60001},when),false)
  assert.equal(current({...book,gst:false},when),false)
  assert.equal(current({...book,currency:'AUD'},when),false)
  assert.equal(current(change(0,{cents:3.4}),when),false)
  assert.equal(current(change(0,{sku:book.entries[1].sku}),when),false)
})
test('Fixed anonymous source, origin/date checks, no arbitrary URL, no form actions',async()=>{
  const response=(headers={},status=200)=>new Response(html,{status,headers:{'content-type':'text/html',date:new Date(when).toUTCString(),...headers}})
  const calls=[]
  const data=await readPaint(async(url,init)=>{calls.push({url,init});return response()},()=>when)
  assert.equal(calls.length,1)
  assert.equal(calls[0].url,shop)
  assert.equal(calls[0].init.redirect,'manual')
  assert.deepEqual(Object.keys(calls[0].init.headers),['Accept','Cache-Control'])
  assert.equal(current(data,when),true)
  assert.deepEqual(data.entries[0],{sku:variants[0].sku,cents:17481,status:'priced'})
  assert.ok(!JSON.stringify(data).includes('https'))
  for(const r of [response({date:'bad'}),response({age:'310'}),response({},302),response({'content-type':'application/json'}),
    response({'content-length':'7350000'}),response({date:new Date(when+90000).toUTCString()})]){
    assert.equal((await readPaint(async()=>r,()=>when)).entries,undefined)
  }
  const path='https://example.org/api/paint-prices'
  for(const [suffix,init,status] of [['?sku=100',{},400],['',{method:'POST'},405],['',{headers:{origin:'https://other.example'}},403],
    ['',{headers:{'sec-fetch-site':'cross-site'}},403]]){
    const res=await onRequest({request:new Request(path+suffix,init)})
    assert.equal(res.status,status)
    assert.equal(res.headers.get('cache-control'),'private, no-store')
  }
})
test('Standalone pack CSV omits underlying prices, decision state, private inputs and project subtotals',()=>{
  const state=setRate(fresh(),0,0,{amount:1234567,kind:1,excl:0,date:'2026-12-14',scope:1})
  const v1=pack(state),redacted=pack(state,{hideRates:true})
  const csv=packSheet(book,[0,1].map(side=>entry(state,0,side)),2340,3,10,when)
  assert.equal(csv.trim().split('\r\n').length,5)
  assert.match(csv,/1470102_Y85-015-083_HFTEA/)
  assert.match(csv,/286\.49/)
  assert.match(csv,/84\.91/)
  assert.match(csv,/2026-12-15T01:14:55/)
  assert.doesNotMatch(csv,/12345|#spec=|1234567|1123\.20|288888/)
  assert.equal(pack(state),v1)
  assert.equal(entry(unpack(redacted),0,0).subtotal,null)
  assert.equal(entry(unpack(v1),0,0).cents,1234567)
  assert.throws(()=>packSheet(book,list(),2340,2,10,when+priceLifetime))
})

test('Temporary pack inputs remain distinct from checked listings and expire',()=>{
  for(const [s,c] of [['',null],['   ',null],['0.01',1],['19.5',1950],[' 45.19 ',4519],['1000',100000]]){
    assert.equal(readAmount(s),c)
  }
  for(const s of ['0','09','1.234','1e2','-1','1,70','1000.01','+3','NaN','=10+2','$19','8.'])assert.throws(()=>readAmount(s))
  const mine=entered(new Map([[variants[0].sku,'123.45']]),when)
  assert.ok(usable(mine,when))
  assert.equal(current(mine,when),false)
  assert.equal(usable({...mine,state:'error'},when),false)
  assert.equal(current({...mine,state:'unavailable'},when),false)
  assert.equal(usable(mine,when+priceLifetime),false)
  assert.equal(supply(mine,'Chalk',2340,2,10,when+priceLifetime).cents,null)
  assert.throws(()=>packSheet(mine,list(),2340,2,10,when+priceLifetime))
})
test('Only entered packs count. No partial delta, fallback to schedule or inferred listing',()=>{
  const values=new Map([[variants[0].sku,'123.45']])
  const one=entered(values,when)
  assert.equal(cost(0,2,10,one).cents,12345)
  assert.equal(cost(1,2,10,one).cents,null)
  assert.equal(difference(cost(0,2,10,one),cost(1,2,10,one)),null)
  assert.equal(cost(0,2,10,{...one,state:'checked'}).cents,null)
  values.set(variants[4].sku,'152.30')
  const two=entered(values,when)
  assert.equal(difference(cost(0,2,10,two),cost(1,2,10,two)),2885)
  values.set(variants[1].sku,'52.10')
  const three=entered(values,when)
  assert.equal(cost(0,2,10,three).cents,10420)
  assert.equal(cost(0,2,10,two).cents,12345)
})
test('Coverage assumptions, explicit entered supply basis and unpriced cells survive export',()=>{
  const mine=entered(new Map([[variants[0].sku,'123.45']]),when)
  assert.equal(requiredMl(2340,2,10),3432)
  assert.equal(requiredMl(2340,2,10,11),4680)
  assert.throws(()=>requiredMl(2340,2,10,0))
  const plan=fresh(),before=pack(plan)
  const state=[0,1].map(side=>entry(plan,0,side))
  const typical=packSheet(mine,state,2340,2,10,when)
  const theoretical=packSheet(mine,state,2340,2,10,when,11)
  assert.ok(typical.includes(coverage))
  assert.ok(theoretical.includes(dataSheet))
  assert.match(theoretical,/Entered UTC/)
  assert.match(theoretical,/Manually entered/)
  assert.match(theoretical,/D311 theoretical/)
  assert.match(theoretical,/"4680"/)
  assert.match(theoretical,/"246.90"/)
  assert.doesNotMatch(theoretical,/#spec=|1123\.20|Retail reference/)
  assert.equal(pack(plan),before)
})

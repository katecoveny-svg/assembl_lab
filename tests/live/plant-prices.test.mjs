import test from 'node:test'
import assert from 'node:assert/strict'
import {line,read,onRequest} from '../../functions/api/plant-prices.js'
import {stock,shells,BARK} from '../../garden/stock.mjs'
import {KINDS,MIXES} from './kinds.fixture.mjs'

const p=stock.carex,entry={id:p.id,sku:p.sku,permalink:p.url,type:'simple',name:'Carex testacea, Hair Sedge – Pot',is_in_stock:true,is_on_backorder:false,prices:{price:'695',currency_code:'NZD',currency_minor_unit:2}}
test('a price counts only for the very product we chose',()=>{
 assert.deepEqual(line(entry,p),{cents:695,stock:'in'})
 assert.equal(line({...entry,is_on_backorder:true},p).stock,'back');assert.equal(line({...entry,is_in_stock:false},p).stock,'out')
 for(const wrong of [{id:1},{sku:'x'},{permalink:p.url+'x'},{type:'variable'},{name:'Something else'},{prices:{...entry.prices,currency_code:'AUD'}},{prices:{...entry.prices,price:'0'}},{prices:{...entry.prices,price:'69500'}},{prices:{...entry.prices,price:695}}])assert.equal(line({...entry,...wrong},p),null)
})
test('a shop that answers oddly, or not at all, gives nothing',async()=>{
 const say=(body,type='application/json',ok=true)=>async()=>({ok,headers:new Headers({'content-type':type}),text:async()=>body}),g=['https://shop.test',[['carex',p]]]
 assert.deepEqual(await read(g,say(JSON.stringify([entry]))),[['carex',{cents:695,stock:'in'}]])
 assert.deepEqual(await read(g,say('<html>','text/html')),[]);assert.deepEqual(await read(g,say('{}')),[]);assert.deepEqual(await read(g,say('[]','application/json',false)),[]);assert.deepEqual(await read(g,async()=>{throw new Error('down')}),[])
})
test('the door only opens one way',async()=>{
 assert.equal((await onRequest({request:new Request('https://lab.test/api/plant-prices',{method:'POST'})})).status,405)
 assert.equal((await onRequest({request:new Request('https://lab.test/api/plant-prices?x=1')})).status,400)
})
test('everything that can be planted has a shop, a name and a price',()=>{
 for(const k of Object.keys(KINDS))assert.ok(stock[k]?.cents>0&&stock[k].name&&/^https:/.test(stock[k].url),k)
 for(const m of Object.values(MIXES))for(const l of ['low','mid','tall'])for(const[k,w]of m[l])assert.ok(KINDS[k]&&w>0,k)
 for(const m of Object.values(MIXES))for(const l of ['low','mid'])assert.ok(Math.abs(m[l].reduce((s,e)=>s+e[1],0)-1)<1e-9)
 assert.ok(stock.paver.cents&&stock.bark.cents&&BARK>0&&Object.values(shells).every((v,i,a)=>!i||v>a[i-1]))
})

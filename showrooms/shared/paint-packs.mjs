// Public supply benchmarks, independent of every project rate. No supplier
// swatch, stock promise, order or claim of an exact visual/material match.
export const shop='https://shop.resene.co.nz/spacecote-low-sheen'
export const terms='https://shop.resene.co.nz/terms-conditions'
export const coverage='https://www.resene.co.nz/products/labels/SpaceCote-low-sheen.pdf#page=2'
export const dataSheet='https://www.resene.co.nz/archspec/datasheets/d311-SpaceCote-Low-Sheen.pdf'
export const product='Resene SpaceCote Low Sheen'
export const priceLifetime=15*60*1000
export const spread=15
function reference(finish,colour,tone,code,suffix,volumes){
  const packs=volumes.map(ml=>{
    const size=ml===500?'500ml':ml/1000+'L'
    return {sku:code+(ml===500?'50':'0'+ml/1000)+suffix,ml,size,
      url:shop+'?size='+size+'&colour='+encodeURIComponent(colour),
      name:product+' '+tone+' '+size+' - '+colour}
  })
  return {finish,colour,packs}
}
export const references=[
  reference('Chalk','Half Tea','White Colour','14701','_Y85-015-083_HFTEA',[4000,2000,1000,500]),
  reference('Kelp wash','Kelp','Ochre Tone','14708','_G43-024-106_KELP',[4000,1000]),
  reference('Fired clay','Crail','Light Tone','14704','_R55-079-038_CRAIL',[4000,1000])
]
export const variants=references.flatMap(r=>r.packs)
export const validPrice=cents=>Number.isSafeInteger(cents)&&cents>0&&cents<=100000
// An entered amount is a temporary retail assumption. Keep it out of
// the hosted response validator and never merge the two sets of prices.
export function readAmount(text){
  const s=String(text??'').trim()
  if(!s)return null
  if(!/^(?:0|[1-9]\d{0,3})(?:\.\d{1,2})?$/.test(s))throw RangeError('Enter NZD with up to two decimals')
  const [whole,part='']=s.split('.')
  const cents=Number(whole)*100+Number(part.padEnd(2,'0'))
  if(!validPrice(cents))throw RangeError('Enter NZ$0.01 to NZ$1,000 per pack')
  return cents
}
export function entered(amounts,stamp=Date.now()){
  const entries=variants.map(({sku})=>{
    const cents=readAmount(amounts.get(sku))
    return {sku,cents,status:cents==null?'unavailable':'priced'}
  })
  return {state:'entered',asOf:stamp,checked:stamp,currency:'NZD',gst:true,entries}
}
export function current(book,now=Date.now()){
  return (book?.state===undefined||book.state==='checked')&&usable(book,now)
}
export function usable(book,now=Date.now()){
  if(!book||!['entered','checked',undefined].includes(book.state)||book.currency!=='NZD'||book.gst!==true||!Number.isSafeInteger(book.asOf)||
    !Number.isSafeInteger(book.checked)||!Number.isSafeInteger(now)||book.checked>now+60000||
    book.asOf<=0||book.checked<book.asOf||now-book.asOf>=priceLifetime||!Array.isArray(book.entries)||
    book.entries.length!==variants.length)return false
  return variants.every(({sku})=>{
    const matches=book.entries.filter(r=>r?.sku===sku),row=matches[0]
    return matches.length===1&&(row.status==='priced'?validPrice(row.cents):
      ['unavailable','out'].includes(row.status)&&row.cents===null)
  })
}
// Hundredths of a square metre. Round once, up to the next millilitre.
export function requiredMl(q100,coats,extra,rate=spread){
  if(![11,15].includes(rate)||!Number.isInteger(q100)||q100<=0||q100>10000||![2,3].includes(coats)||![0,10,15].includes(extra))throw RangeError('Check wall quantities')
  return Math.ceil(q100*coats*(100+extra)/(rate*10))
}
export function supply(book,finish,q100,coats=2,extra=10,now=Date.now(),rate=spread){
  const ref=references.find(r=>r.finish===finish)
  if(!ref)throw RangeError('No paint benchmark')
  const need=requiredMl(q100,coats,extra,rate)
  const empty={finish,colour:ref.colour,need,ml:null,cents:null,lines:[]}
  if(!usable(book,now))return {...empty,reason:'Recheck prices'}
  const packs=ref.packs.map(p=>({...p,...book.entries.find(r=>r.sku===p.sku)}))
  // A missing variant could be the cheapest. Do not silently substitute
  // a more expensive mix or treat an unknown pack as free.
  const custom=book.state==='entered'
  if(!custom&&packs.some(p=>p.status==='unavailable'))return {...empty,reason:'Incomplete listing'}
  const listed=packs.filter(p=>p.status==='priced')
  if(!listed.length)return {...empty,reason:custom?'Enter a pack price':'No listed stock'}
  let best
  // A few discrete sizes and one small wall. Enumerating the positive-cost
  // solutions also covers specials where a bigger tin costs less than two.
  function test(i,ml,cents,count,lines){
    if(ml>=need){
      if(!best||cents<best.cents||cents===best.cents&&(ml<best.ml||ml===best.ml&&count<best.count))
        best={...empty,ml,cents,count,lines,partial:listed.length<packs.length}
      return
    }
    if(i===listed.length||best&&cents>=best.cents)return
    const p=listed[i]
    for(let n=Math.ceil((need-ml)/p.ml);n>=0;n--){
      test(i+1,ml+p.ml*n,cents+p.cents*n,count+n,n?[...lines,{sku:p.sku,url:p.url,ml:p.ml,size:p.size,cents:p.cents,count:n}]:lines)
    }
  }
  test(0,0,0,0,[])
  return best
}
export const difference=(a,b)=>a.cents==null||b.cents==null?null:b.cents-a.cents
const dollars=cents=>cents==null?'':(cents/100).toFixed(2)
const cell=v=>'"'+String(v).replaceAll('"','""')+'"'
// Call with finish, spec ID and selection status only. No project price
// field, secret, decision token, draft or return link joins this file.
export function packSheet(book,options,q100,coats,extra,now=Date.now(),rate=spread){
  if(!usable(book,now)||options.length!==2)throw Error('Recheck prices')
  const custom=book.state==='entered'
  const data=[['Scheme','Wall spec','Design finish','Selection status','Wall m²','Coats','Extra %','m²/L/coat',
    'Required mL',custom?'Supply reference only':'Public supply reference only','Reference colour','Retail SKU','Pack mL','Packs','NZD per pack incl GST',
    'NZD line incl GST','NZD scheme packs incl GST (once)','NZD B minus A incl GST (once)','Result',
    'Listing UTC',custom?'Entered UTC':'Checked UTC',custom?'Pack link':'Source','Coverage','Terms','Basis']]
  const results=options.map(o=>supply(book,o.finish,q100,coats,extra,now,rate))
  const delta=difference(...results)
  results.forEach((r,k)=>{
    const o=options[k]
    if(!/^PT-01-[123]$/.test(o.code)||!['Shortlisted','For review'].includes(o.status))throw RangeError('Invalid selection')
    const rows=r.lines.length?r.lines:[null]
    rows.forEach((p,i)=>data.push([k?'B':'A',o.code,r.finish,o.status,(q100/100).toFixed(2),coats,extra,rate,
      r.need,product,r.colour,p?.sku||'',p?.ml||'',p?.count||'',dollars(p?.cents),
      p?dollars(p.count*p.cents):'',i?'':dollars(r.cents),!i&&k?dollars(delta):'',
      r.reason||(custom?'Entered prices only. Unverified':r.partial?'Listed sizes only. Some unavailable':'Retail reference'),
      custom?'':new Date(book.asOf).toISOString(),new Date(book.checked).toISOString(),p?.url||shop,rate===11?dataSheet:coverage,terms,
      (custom?'Manually entered. No stock or price verification. ':'')+
      (rate===11?'D311 theoretical coverage. ':'Typical label estimate. ')+
      'Supply only. No labour, prep, primer, freight or separate PaintWise levy added. Confirm levy, colour, coverage and stock. Independent of project budget. No approval or quote.']))
  })
  return '\uFEFF'+data.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n'
}

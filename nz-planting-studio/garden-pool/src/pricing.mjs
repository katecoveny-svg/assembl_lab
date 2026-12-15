import {mosaic,planting,boards,cladding,publicProducts,waterURL,poolURL,validity} from './book.mjs'
import {shellFor,shellScope,shellAge,shellURL} from './shells.mjs'
import {measures,courses,endDeck,wallCourses} from './model.mjs'
export const NZD=value=>'NZ$'+(value/100).toLocaleString('en-NZ',{maximumFractionDigits:2,minimumFractionDigits:2})
const names=['Pool only','Pool installation','Pool shell & install','Pool lining','Pool edge','Deck','Pool end decks','Opaque walls','Glazing','Water']
const std={ 'Pool only':'FG','Pool installation':'INSTALL','Pool shell & install':'BASIN','Pool lining':'LINER','Pool edge':'RIM',Deck:'DECK','Pool end decks':'ENDS',
  'Opaque walls':'CLAD',Glazing:'GLASS',Water:'FILL','Tornax TX35':'TX35'}
const fmt=new Intl.DateTimeFormat('en-NZ',{timeZone:'Pacific/Auckland',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'})
export const nzTime=date=>fmt.format(date)
export function reading(value,now=Date.now()){
  if(!validity(value,now)||value?.currency!=='NZD'||!Array.isArray(value.entries)||value.entries.length>publicProducts.length)return null
  const checked=value.checked,entries=[]
  for(const {sku,unit} of publicProducts){
    const matches=value.entries.filter(row=>row?.sku===sku)
    if(matches.length!==1)continue
    const {asOf,status,cents}=matches[0]
    if(!Number.isSafeInteger(asOf)||asOf>checked+60000||checked-asOf>(unit==='pool'?shellAge:300000))continue
    if(unit==='pool'&&(status!=='priced'||cents<1e6||cents%100!==0))continue
    if(['backorder','out'].includes(status))entries.push({sku,asOf,status})
    else if(status==='priced'&&Number.isSafeInteger(cents)&&cents>0&&cents<1e7)entries.push({sku,asOf,status,cents})
  }
  return entries.length?{checked,entries,currency:'NZD'}:null
}
export function allowance(s){
  const m=Object.fromEntries(measures(s).map(([key,,quantity])=>[key,quantity]))
  // Net wet face. The shallow end replaces a full-depth end wall and
  // adds an equal-width riser. Only the two long sides lose area.
  const shelf=s.shape==='Oval'?0:s.shelf
  const area=m['Pool surface']+m['Pool edge']*s.depth-2*shelf*(s.depth-.28)
  const item=mosaic[s.lining],volume=Math.round(m.Water)
  const band=s.length<=7&&volume<35000?[32000,60000]:s.length>=8&&s.length<=12&&volume>35000?[60000,80500]:null
  return {volume,area,edge:m['Pool edge'],footprint:m['Pool surface'],band,sheets:item?Math.ceil(area*item.coverage*1.10-1e-9):null}
}
const size=q=>Number(q.toFixed(3))
export function scope(s,key){
  if(key==='Opaque walls')return s.finish
  if(key==='Pool edge')return s.stone
  if(key==='Pool lining')return s.lining
  if(['Deck','Pool end decks'].includes(key))return s.boards
  if(key==='Pool only'||key==='Pool installation')return 'Fibreglass · '+s.shape+' · '+s.length+' × '+s.width+' × '+s.depth+' m water · '+s.shelf+' m shelf'
  if(key==='Pool shell & install')return [s.shape,s.length,s.width,s.depth,s.shape==='Oval'?0:s.shelf].join(' · ')
  return ''
}
function boardRun(s,key){
  const plusCuts=run=>Math.ceil(run*1.1-1e-8)
  if(key==='Deck'&&boards[s.boards])return plusCuts(courses(s).count*s.house)
  if(key==='Pool end decks'&&boards[s.boards])return plusCuts(courses(s,true).count*2*endDeck(s).run)
  if(key==='Opaque walls'&&cladding[s.finish])return plusCuts(wallCourses(s)*(s.house+2*s.span))
}
function paper(s){
  const dims=allowance(s)
  const pool=s.lining==='Fibreglass'?[['Pool only','pool',1],['Pool installation','site',1]]:
    [['Pool shell & install','site',1],['Pool lining',dims.sheets?'sheet':'m²',dims.sheets||dims.area]]
  return [...pool,
    ...measures(s).filter(([k])=>k!=='Pool surface').map(([k,u,q])=>k==='Water'?[k,'kL',dims.volume/1000]:boardRun(s,k)!==undefined?[k,'lm',boardRun(s,k)]:[k,u,q])]
}
export function cost(s,snapshot,now=Date.now()){
  const book=reading(snapshot,now)
  let total=0,confirmed=0,pending=0,checks=0
  const rows=paper(s).map(([key,unit,original])=>{
    const detail=scope(s,key),qty=size(original),product=key==='Pool only'?shellFor(s):key==='Pool lining'?mosaic[s.lining]:key==='Opaque walls'?cladding[s.finish]:
      ['Deck','Pool end decks'].includes(key)?boards[s.boards]:planting[key]
    const option=key+(detail?' · '+detail:'')
    const id=std[key]?'GP-'+std[key]:'GP-'+key.toUpperCase().replaceAll(' ','-')
    const sku=product?.sku||id,rateKey=detail?option:key
    const quote=book?.entries.find(v=>v.sku===sku)
    const manual=s.rates[rateKey]
    const row={id,sku,key,rateKey,detail,option,unit:product?.unit||unit,qty,
      label:product?.title||option,url:product?.url||'',source:product?.source||'',
      day:'',basis:'',kind:'Unpriced',scope:key==='Pool shell & install'?'Shell + install excluding finishes and surrounds':'Supply only'}
    if(key==='Pool only')row.scope=product?shellScope:'Custom size · request pool-only pricing'
    if(key==='Pool installation')row.scope='Installation, site and connections · request estimate'
    if(product?.clearance)row.scope='Clearance · supply only · confirm stock'
    if(product?.unit==='lm')row.scope=(key==='Opaque walls'?'190 mm assumed cover':'140 mm boards · 5 mm nominal gap')+' · 10% cuts · supply only'
    let cents=null,include=false
    if(Number.isFinite(manual)&&manual>=0&&manual<=1e9){
      cents=Math.round(manual*100)
      include=true
      Object.assign(row,{source:'Project allowance',day:s.rateDays?.[rateKey]||'',url:'',basis:'excl GST',kind:'Allowance'})
    }else if(key==='Water'&&now>=Date.parse('2026-07-01T00:00:00+12:00')&&now<Date.parse('2027-07-01T00:00:00+12:00')){
      cents=246;include=true
      Object.assign(row,{source:'Watercare',day:'1 Jul 2026 – 30 Jun 2027',url:waterURL,basis:'incl GST',kind:'Tariff',
        label:'First fill · Auckland residential',scope:'Water only. Excludes wastewater and fixed charges.'})
    }else if(product){
      row.day=quote?nzTime(quote.asOf):''
      row.basis=product.gst?'incl GST':'GST unconfirmed'
      if(quote?.status==='priced'){
        checks++
        cents=quote.cents;include=product.gst
        row.kind=product.unit==='pool'?'Indicative list':include?'Retail check':'Check GST'
      }else row.kind=quote?.status==='backorder'?'Backorder':quote?.status==='out'?'Out of stock':
        snapshot&&!book?'Check expired':book?'No current listing':'Unchecked'
    }
    row.rate=cents
    row.extended=cents===null?null:Math.round(qty*cents)
    row.included=include&&qty>0
    if(row.included){
      row.incl=row.basis==='excl GST'?Math.round(qty*cents*1.15):row.extended
      total+=row.incl;confirmed++
    }else if(qty>0)pending++
    return row
  })
  rows.sort((a,b)=>(names.indexOf(a.key)+1||99)-(names.indexOf(b.key)+1||99))
  return {rows,total,confirmed,pending,checks,checked:book?.checked,dims:allowance(s)}
}
export function compareCosts(a,b){
  // Value the kept quantities of identical products at today's active
  // rates. Use the same per-line GST rounding as cost(). The dated
  // snapshot and its export remain untouched.
  const complete=a.pending===0&&b.pending===0
  const delta=b.total-a.total
  const next=new Map(b.rows.map(r=>[r.key,r]))
  let comparable=next.size===a.rows.length,rateDelta=0,ratesChanged=false
  for(const prior of a.rows){
    const row=next.get(prior.key)
    if(!row||row.included!==prior.included){comparable=false;continue}
    if(!row.included||prior.sku!==row.sku||prior.rateKey!==row.rateKey||prior.unit!==row.unit)continue
    if(prior.rate===row.rate&&prior.basis===row.basis)continue
    const repriced=Math.round(prior.qty*row.rate*(row.basis==='excl GST'?1.15:1))
    rateDelta+=repriced-prior.incl
    ratesChanged=true
  }
  return {delta,complete,comparable,ratesChanged,rateDelta,designDelta:comparable?delta-rateDelta:null}
}
function csvCell(v){
  const safe=String(v??'')
  return '"'+(/^[=+@\t\r-]/.test(safe)?"'":'')+safe.replaceAll('"','""')+'"'
}
// Rebuild from the design alone. Never concatenate a formatted estimate
// into a public document, even if only a single line is costed.
export function enquiry(s,link){
  const report=cost({...s,rates:{},rateDays:{}})
  const details=report.rows.filter(v=>v.qty>0&&v.key!=='Water').map(v=>
    v.id+' · '+(v.sku!==v.id?v.sku+' · ':'')+v.label+' · '+v.qty+' '+v.unit+' · '+v.scope)
  return ['Garden & pool · draft for review · unsent',
    'Please check these selections and confirm current price, quantities, lead time and suitability.',
    'Please list GST, supply, installation, delivery and site work separately. Nothing is approved or reserved.',
    s.shape+' · '+[s.length,s.width,s.depth].join(' × ')+' m · '+report.dims.area.toFixed(2)+' m² wet area',
    ...(shellFor(s)?['Illustrative size comparison · Thermasplash Pools public list · '+shellURL,
      'Confirm nominal dimensions and water capacity. Please price the equipment kit and site work separately.']:[]),
    ...(report.dims.sheets?['Sheet count includes a 10% cutting allowance.']:[]),'',...details,...(link?['','Review the design',link]:[])].join('\n')
}
export function schedule(s,report,redact=false){
  const header=['Spec ID','Option','Reference','Product ID','Quantity','Unit','Status','Scope',
    ...(redact?[]:['Rate NZD','GST basis','Amount NZD incl GST','Reference only NZD · GST unconfirmed','Source','Date / NZ time','URL'])]
  const lines=report.rows.map(r=>[r.id,r.option,r.label,r.sku,r.qty,r.unit,
    redact?'For review':r.kind,r.scope,...(redact?[]:[
      r.rate===null?'':(r.rate/100).toFixed(2),r.basis,r.included?(r.incl/100).toFixed(2):'',
      !r.included&&r.extended!==null?(r.extended/100).toFixed(2):'',r.source,r.day,r.url])])
  const d=report.dims
  const specs=[['GP-DIM',s.shape,'Length × width × depth in m','',s.length+' × '+s.width+' × '+s.depth,'m','Concept'],
    ['GP-WET','Net interior','Wet area before cuts','',size(d.area),'m²','Concept'],
    ['GP-WASTE','Mosaic cuts',d.sheets?'Includes 10% extra and whole sheet rounding':'No mosaic selected','','','','Concept']]
  if(shellFor(s))specs.push(['GP-REF','Thermasplash Pools','Nominal size comparison only. Verify water capacity and request a separate kit price.','','','','For review',shellScope])
  if(!redact)specs.push(['GP-SUB','Priced subtotal','','','','',report.pending+' unpriced','Partial NZD estimate','','incl GST',(report.total/100).toFixed(2)],
    ['GP-GUIDE','Installed fibreglass benchmark',d.band?d.band.join('–'):'Request estimate','','','','Excluded from subtotal','Illustrative pool only','','incl GST','','','Bayside Pools','15 Dec 2026',poolURL])
  return '\ufeff'+[header,...lines,...specs].map(row=>header.map((_,i)=>csvCell(row[i])).join(',')).join('\r\n')
}

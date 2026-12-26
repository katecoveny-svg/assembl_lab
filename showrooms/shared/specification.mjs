// The Lab and the agency use this same, versioned schedule. Prices travel as
// integer cents. A decision cannot carry a file, a supplier name, a link or
// arbitrary text. Unknown and zero are different.
import {schema,csv} from './decision.mjs'
import {coastal,products} from './coastal.mjs'

export const studioPath='/showrooms/coastal-house/specification/'
export const stageNames=['Living room','Library','Kitchen','Island','Threshold']
export const schemeNames=['Pumice','Estuary']
export const lightNames=['Daylight','Dusk','Neutral']
export const scopes=['Supply only','Supply and install','Install only']
export const basis=['Practice allowance','Supplier quote · entered','Unpriced']
export const costPlan='CH-CP-01 · illustrative practice budget'
export const published='2026-12-14'
export const taxSource='https://www.ird.govt.nz/charging-gst'
export const standard='NZD incl GST · 15%'
const oak='/architecture/house/materials/oak_veneer_01-diff.webp'
const walnut='/architecture/house/materials/walnut_veneer-diff.webp'
const travertine='/architecture/house/materials/Travertine009-diff.webp'
const marble='/architecture/house/materials/Marble012-diff.webp'
const basalt='/configure/pool/textures/basalt_col.webp'
// CH-CP-01 is an example design allowance, not a market price book.
// The only retail references are independent public listings. Generic
// approximations in the model are not manufacturer CAD or endorsements.
const standardOption=(name,colour,cents,texture,extra={})=>({name,colour,cents,texture,...extra})
const row=(id,name,q100,unit,scope,view,note,options)=>({id,name,q100,unit,scope,view,note,
 options:options.map((o,i)=>({...o,code:o.code||id+'-'+(i+1)}))})
const pieceRates=[
 [465000,495000,525000],[165000,165000,177500],[213000,225000,225000],
 [210000,246000,null],[null,null,null],[87000,79000,89500]
]
const pieceViews=[1,1,0,0,1,1]
// NZ retail references checked 16 December 2026. The orderable unit in
// LT-01 stays a set, including for user-entered rates and older links.
const checked='2026-12-16'
const strand=(code,finish,colour)=>standardOption('Strand · '+finish,colour,3*20196,null,{
 code,source:'NZ Lighting Systems · CLA',kind:'Retail set · 3 × NZ$201.96',date:checked,
 url:'https://www.nzlightingltd.co.nz/product/x_sku/02424.html',
 drawing:'https://www.clalighting.co.nz/products/industrial-modern-dome-shape-cage-pendant-light',
 note:'Set of three CLA '+code+' pendants. Powder-coated iron and wood. Each shade measures Ø400 × 295 mm with a Ø110 × 25 mm canopy. Drop shown is illustrative. Lamps, freight and installation excluded.'
})
export const selections=[
 row('PT-01','Gallery wall',2340,'m²',1,1,'Gross face 7.88 × 2.97 m, rounded to 0.01 m². Artwork and low joinery are not deducted. Includes preparation and finish.',[
   standardOption('Chalk','#c5b9a4',3400),standardOption('Kelp wash','#617369',4800),standardOption('Fired clay','#955e48',5400)]),
 row('FL-01','Floor',11200,'m²',1,0,'14 × 8 m gross floor. Nominal 184 mm boards. Waste, subfloor and transitions excluded.',[
   standardOption('Natural oak','#b68d62',17800,oak),standardOption('Smoked walnut','#664534',23600,walnut),standardOption('Limed oak','#d9c9ac',19900,oak)]),
 row('JN-01','Cabinet fronts',100,'set',1,2,'One kitchen set including tall cupboards, drawers and fluted island apron. Carcasses and appliances excluded.',[
   standardOption('Quarter-cut oak','#bd9d7d',790000,oak),standardOption('Walnut','#654031',920000,walnut),standardOption('Ebonised oak','#39332d',970000,oak)]),
 row('ST-01','Kitchen stone',100,'set',1,3,'One set comprising the cut-out island top, two end panels, back bench and splashback. Hearth and coffee table are separate.',[
   standardOption('Travertine','#d8cab3',675000,travertine),standardOption('Pale marble','#ebe8e0',883000,marble),standardOption('Charcoal stone','#595956',null,basalt)]),
 row('MX-01','Sink mixer',100,'each',0,3,'One tap at the island. Fixture only. Check pressure, dimensions, plumbing, availability and current price with the supplier.',[
   standardOption('101 · chrome','#bbbcb8',25178,null,{code:'T101KM',source:'Heirloom · 101 Series',kind:'Public list price',url:'https://heirloom.co.nz/product/101-series-kitchen-mixer'}),
   standardOption('Neo · black','#282828',42900,null,{code:'350902',source:'Mitre 10 · Elementi Neo',kind:'Public RRP · promotion excluded',url:'https://www.mitre10.co.nz/shop/elementi-neo-kitchen-mixer-black/p/350902'}),
   standardOption('Form · brushed brass','#ba915a',29900,null,{
     code:'PT-32000BB',source:'The Bathroom People · Form',kind:'Regular retail price',date:checked,
     url:'https://thebathroompeople.co.nz/products/code-form-gooseneck-kitchen-mixer?variant=68336663298138',
     drawing:'https://cdn.shopify.com/s/files/1/0735/4341/7946/files/PSS_Premiere_304SS_Gooseneck_Sink_Mixer_-_PT-32000.pdf?v=1774490603',
     note:'One Code Interiors PT-32000 gooseneck. Brushed brass PVD on 304 stainless steel. Nominal height 352 mm, reach 188 mm, outlet height 247 mm. Fixture only. Check site pressure and fit.'
   })]),
 row('LT-01','Island pendant',100,'set',0,2,'A single suspended linear fitting or a group of three opal pendants. Wiring, installation and lighting calculations excluded.',[
   standardOption('Linear · aged brass','#aa8153',142000),standardOption('Opal trio','#eee7d8',206000),
   strand('STRAND1','black','#29272a'),strand('STRAND2','white','#e7e6df')]),
 ...products.map((p,i)=>row(p.id,p.name,100,'each',0,pieceViews[i],p.size+' · One example piece. Supply only. Freight and positioning excluded.',
   p.options.map(([name,colour],j)=>standardOption(name,colour,pieceRates[i][j],
    i===3?[travertine,marble,basalt][j]:null))))
]
const limits={side:[0,1,0],light:[0,2,0],t:[0,1000,0],pan:[-70,70,0],tilt:[-35,35,0],zoom:[70,180,100],
  focus:[0,selections.length-1,0],favA:[0,4095,0],favB:[0,4095,0],lamp:[0,1,1],split:[0,100,50],compare:[0,1,0]}
const second=[1,1,1,1,1,1,1,2,2,1,1,0]
for(const [i,r] of selections.entries()){
 const max=r.options.length-1,mask=(1<<(max+1))-1
 limits['a'+i]=[0,max,0]
 limits['b'+i]=[0,max,second[i]]
 limits['m'+i]=[1,mask,mask]
}
// as1 retains its original two-option menus and dated prices. Preserve
// masks, including choices a practice hid, and exact private rate ids.
// New reviews use as2. An old review changes format only when its palette
// or rates include new options. Never remap a previous furniture rate.
const legacy=schema('as1',{...limits,
 a4:[0,1,0],b4:[0,1,1],m4:[1,3,3],a5:[0,1,0],b5:[0,1,1],m5:[1,3,3]})
const shape=schema('as2',limits)
export const rateKey=(i,j)=>i===5&&j===3?36:i*3+j
export const rateSlot=k=>k===36?[5,3]:[Math.floor(k/3),k%3]
function currentBook(s){
 return s.m4>3||s.m5>3||[14,17,36].some(k=>s.rates[k]!=null)?shape:legacy
}
export const selected=(s,i,which=s.side)=>s[(which?'b':'a')+i]
export const pins=(s,side=s.side)=>s[side?'favB':'favA']
export const isPinned=(s,i,side=s.side)=>!!(pins(s,side)&(1<<i))
export const isAllowed=(s,i,j)=>!!(s['m'+i]&(1<<j))
export function choose(s,i,j,side=s.side){
 if(!selections[i]?.options[j]||!isAllowed(s,i,j))throw RangeError('Choice outside the palette')
 const f=side?'favB':'favA'
 return selected(s,i,side)===j?{...s,focus:i}:{...s,focus:i,[(side?'b':'a')+i]:j,[f]:s[f]&~(1<<i)}
}
export function curate(s,i,j){
 if(!selections[i]?.options[j]||selected(s,i,0)===j||selected(s,i,1)===j)throw RangeError('Change the active selection first')
 return {...s,['m'+i]:s['m'+i]^(1<<j)}
}
export function pin(s,i){
 return {...s,[s.side?'favB':'favA']:pins(s)^(1<<i)}
}
export const fresh=()=>({...shape.make(),rates:{}})
const validInt=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max
function day(text){
 if(!/^\d{4}-\d\d-\d\d$/.test(text))return NaN
 const t=Date.parse(text+'T00:00:00Z')
 if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==text)return NaN
 return t/86400000
}
export function parseRate(text,excl=false){
 const s=String(text).trim()
 if(!/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/.test(s))throw RangeError('Enter NZ dollars with up to two decimals')
 const [whole,part='']=s.split('.')
 const n=Number(whole)*100+Number(part.padEnd(2,'0'))
 if(n>114999999)throw RangeError('Rate exceeds the example limit')
 return excl?Math.floor((n*115+50)/100):n
}
const include=(n,excl)=>excl?Math.floor((n*115+50)/100):n
function valid(r){
 return validInt(r?.amount,r?.excl?99999999:114999999)&&validInt(r.kind,2)&&validInt(r.scope,2)&&validInt(r.excl,1)
   &&day(r.date)>=day('2000-01-01')&&day(r.date)<=day('2099-12-31')&&(r.kind!==2||(!r.amount&&!r.excl))
}
export function setRate(s,i,j,r){
 if(!selections[i]?.options[j]||r!==null&&!valid(r))throw RangeError('Invalid rate or date')
 const rates={...s.rates},id=rateKey(i,j)
 if(r==null)delete rates[id]
 else rates[id]={...r}
 return {...s,rates}
}
function check(s){
 for(let i=0;i<selections.length;i++){
  if(!isAllowed(s,i,s['a'+i])||!isAllowed(s,i,s['b'+i]))throw RangeError('Selection outside the palette')
 }
}
export function pack(s,{hideRates=false}={}){
 check(s)
 const tokens=[currentBook(s).pack(s)]
 for(const [id,r] of Object.entries(s.rates)){
  const k=Number(id)
  const [i,j]=rateSlot(k)
  if(!validInt(k,36)||String(k)!==id||!selections[i]?.options[j]||!valid(r))throw RangeError('Invalid rate')
  const fields=[k,hideRates?0:r.amount,hideRates?2:r.kind,r.scope,hideRates?0:r.excl,day(r.date)]
  tokens.push(fields.map(n=>n.toString(36)).join('.'))
 }
 return tokens.join('~')
}
export function unpack(value){
 if(typeof value!=='string'||value.length>1100||!/^[\da-z.~\-]+$/.test(value))return null
 const [head,...tail]=value.split('~')
 const s=shape.unpack(head)??legacy.unpack(head)
 if(!s||tail.length>37)return null
 s.rates={}
 try{
  let previous=-1
  for(const text of tail){
   const parts=text.split('.')
   if(parts.length!==6||!parts.every(x=>/^[\da-z]+$/.test(x)))return null
   const [k,amount,kind,scope,excl,t]=parts.map(x=>parseInt(x,36))
   if(!validInt(k,36)||k<=previous||!validInt(t,50000))return null
   previous=k
   s.rates[k]={amount,kind,scope,excl,date:new Date(t*86400000).toISOString().slice(0,10)}
  }
  return pack(s)===value?s:null
 }catch{return null}
}
// Only the selected client-facing final prices explicitly ticked at export
// are eligible. There are no inputs for trade costs, margins or mark-ups.
// Withheld lines are unpriced even if the example book contains a rate.
export function clientView(s,agreed=[]){
 const visible=new Set(agreed)
 const v=unpack(pack(s,{hideRates:true}))
 if(s.eye)v.eye={...s.eye}
 for(const [id,r] of Object.entries(s.rates)){
  const k=Number(id),[i,j]=rateSlot(k)
  if(!visible.has(k)||r.kind===2||![selected(s,i,0),selected(s,i,1)].includes(j))continue
  v.rates[k]={amount:include(r.amount,r.excl),kind:r.kind,scope:r.scope,date:r.date,excl:0}
 }
 return v
}
export function entry(s,i,side=s.side,alt){
 const r=selections[i],j=alt??selected(s,i,side),o=r.options[j]
 const rate=s.rates[rateKey(i,j)]
 const cents=rate?(rate.kind===2?null:include(rate.amount,rate.excl)):o.cents
 const source=rate?(rate.kind===2?'No shared price':'Practice input · unverified'):(o.source||(cents==null?'No rate supplied':costPlan))
 const basisText=rate?basis[rate.kind]:(o.kind||(cents==null?'Unpriced':'Example allowance'))
 const subtotal=cents==null?null:Math.floor((cents*r.q100+50)/100)
 return {row:i,id:r.id,name:r.name,code:o.code,finish:o.name,scope:scopes[rate?.scope??r.scope],quantity:r.q100/100,unit:r.unit,
   source,basis:basisText,cents,subtotal,note:o.note??r.note,drawing:o.drawing,date:rate?.date??(cents==null?'':o.date??published),url:rate?'':(o.url||''),
   status:isPinned(s,i,side)?'Shortlisted':'For review',raw:rate?.kind===2?null:rate?.amount??cents,excl:rate?.excl??0}
}
// Compare only the same measured items and cost scope. Missing or unlike
// lines are excluded on BOTH sides and listed explicitly in the schedule.
export function ledger(s){
 const rows=selections.map((r,i)=>{
  const a=entry(s,i,0),b=entry(s,i,1)
  const reason=a.subtotal==null||b.subtotal==null?'Unpriced':a.scope!==b.scope?'Different scopes':''
  return {a,b,reason,delta:reason?null:b.subtotal-a.subtotal}
 })
 const common=rows.filter(x=>!x.reason),sum=side=>common.reduce((n,x)=>n+x[side].subtotal,0)
 const a=sum('a'),b=sum('b')
 return {rows,a:common.length?a:null,b:common.length?b:null,delta:common.length?b-a:null,count:common.length,
  missing:rows.filter(x=>x.reason).map(x=>x.a.name),shortlist:rows.flatMap(x=>[x.a,x.b]).filter(x=>x.status==='Shortlisted')}
}
export function money(cents,sign=false){
 if(cents==null)return 'Unpriced'
 const p=cents%100?2:0
 return (cents<0?'−':sign&&cents>0?'+':'')+'$'+(Math.abs(cents)/100).toLocaleString('en-NZ',{minimumFractionDigits:p,maximumFractionDigits:p})
}
const price=n=>n==null?'':(n/100).toFixed(2)
// Personal cameras move independently of the guided walkthrough slider.
// Only their label belongs in text exports. The decision link holds the pose.
export const viewLabel=s=>s.eye?'My view':'Walkthrough '+(s.t/10)+'%'
export function schedule(s,returnLink=''){
 const {rows,count,delta}=ledger(s)
 const output=[['Study','Scheme','Spec ID','Product or option ID','Selection','Finish','Status','Quantity','Unit','Scope',
 'Rate provenance','Source','Source date','Source URL','Input GST basis','Entered NZD','Unit NZD incl GST','Subtotal NZD incl GST',
 'Comparison','B minus A NZD incl GST (B rows only)','Quantity basis','View','Decision link']]
 for(const line of rows)for(const k of ['a','b']){
  const p=line[k]
  output.push(['Coastal House · CH-01',k.toUpperCase(),p.id,p.code,p.name,p.finish,p.status,p.quantity,p.unit,p.scope,p.basis,p.source,p.date,p.url,
    p.raw==null?'':p.excl?'Excl GST':'Incl GST',price(p.raw),price(p.cents),price(p.subtotal),line.reason||'Like for like',k==='b'?price(line.delta):'',p.note,
    lightNames[s.light]+' · '+viewLabel(s),/^https?:\/\//.test(returnLink)?returnLink:''])
 }
 const summary=Array(output[0].length).fill('')
 summary[0]='B minus A · comparable lines only'
 summary[18]=count+' of '+rows.length+' · NZD incl GST'
 summary[19]=price(delta)
 output.push(summary)
 return '\uFEFF'+csv(output)
}
export function roomFor(s,side=s.side){
 const r=coastal.make()
 Object.assign(r,{light:s.light,pan:s.pan,tilt:s.tilt,zoom:s.zoom,lamp:s.lamp})
 for(let i=0;i<6;i++){
  r['f'+i]=selected(s,i+6,side)
  r['q'+i]=isPinned(s,i+6,side)?1:0
 }
 r.selected=Math.max(0,s.focus-6)
 return {...r,...s.eye?{eye:s.eye}:{},atelier:Array.from({length:6},(_,i)=>selected(s,i,side)),travel:s.t}
}
// The furniture study allows order quantities and access tests separately.
// A specification models one of each piece and respects the curated palette.
// A return never imports a local estimate from an address.
export function fromFurniture(r,token=null){
 coastal.pack(r)
 const previous=unpack(token)
 const source=previous?unpack(pack(previous,{hideRates:true})):fresh()
 let next={...source,light:r.light,lamp:r.lamp,compare:0}
 const omitted=[]
 for(let i=0;i<products.length;i++){
  const j=r['f'+i],part=6+i
  if(!isAllowed(next,part,j)){omitted.push(products[i].name);continue}
  next=choose(next,part,j)
  if(isPinned(next,part)!==!!r['q'+i])next=pin(next,part)
 }
 next.focus=r.selected+6
 return {state:next,omitted}
}
export function brief(s,link){
 const l=ledger(s),side=s.side?'B':'A'
 const items=l.rows.map(r=>r[side.toLowerCase()])
 const also=l.rows.map(r=>r[s.side?'a':'b']).filter(p=>p.status==='Shortlisted')
 const describe=p=>p.status+' · '+p.id+' / '+p.code+' · '+p.finish+' · '+p.quantity+' '+p.unit+' · '+p.scope+' · '+money(p.subtotal)+' · '+p.basis
 return ['assembl Specification Studio · Coastal House · illustrative model',
 'Scheme '+side+' · '+lightNames[s.light]+' · '+viewLabel(s),
 'Comparable change B minus A · NZD '+money(l.delta,true)+' incl GST · '+l.count+' of '+l.rows.length+' lines',
 ...(l.missing.length?['Outside comparison · '+l.missing.join(', ')]:[]),
 ...items.map(describe),
 ...(also.length?['Also shortlisted in scheme '+(s.side?'A':'B'),...also.map(describe)]:[]),
 'Please confirm the project scope and the allowance basis. No product is ordered or approved.',link].join('\n')
}

// This is an editable input for a writing tool. It is never submitted.
// An architect's entered rates remain outside this drafting hand-off.
export function writingBrief(s){
 const v=unpack(pack(s,{hideRates:true})),l=ledger(v)
 const lines=l.rows.map(({a,b,reason})=>a.id+' · '+a.name+' · '+a.quantity+' '+a.unit+
  ' | A '+a.code+' '+a.finish+' ('+a.status+') | B '+b.code+' '+b.finish+' ('+b.status+')'+(reason?' | '+reason:''))
 return ['Architect’s review notes · Coastal House · example only',
  'Draft a concise, plain-English follow-up for the architect to review with a New Zealand client.',
  'Use only the selections below. Describe two material differences and identify the decisions still open.',
  'Treat a shortlist as a preference. Never infer an approval, quote, lead time, product availability or endorsement.',
  'Use the matched budget change exactly as given. Leave other amounts out. End with two specific checks before sign-off.',
  'Light · '+lightNames[v.light]+' | Room position · '+viewLabel(s),
  'B minus A · '+money(l.delta,true)+' NZD incl GST on '+l.count+' of '+l.rows.length+' lines. Illustrative allowances and public price references only.',
  'Practice-entered rates have been removed. Confirm quantities and finishes against project documents and physical samples.',
  '',...lines].join('\n')
}

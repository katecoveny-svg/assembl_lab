import {pathLength,pathWidth,spanAt} from './platform.mjs'
// Supplier snapshots, NZ retail including GST. Independent examples.
// These are never refreshed silently. Keep the supplier, code and price basis together.
const decking='https://www.mitre10.co.nz/shop/building-hardware/timber/decking-timber/composite-decking/composite-decking/c/RC64300'
const checked='2026-12-13'
export const boards={
  'Eva-Last Tiger Cove':{code:'381394',price:105,width:.135,length:5.4,thickness:.025,colour:'#a07a5d',supplier:'Mitre 10',url:decking,description:'I Series · Tiger Cove · grooved'},
  'TimberTech Slate Gray':{code:'386343',price:215,width:.184,length:6,thickness:.025,colour:'#aeaead',supplier:'Mitre 10',url:'https://www.mitre10.co.nz/shop/timbertech-azek-advanced-pvc-decking-board-solid-shoulder-6000-x-184-x-25mm-slate-gray-pale-grey/p/386343',description:'AZEK Advanced PVC · Slate Gray · solid shoulder'}
}
export const pendants={
  'Nebula brass':{code:'77113',price:1695,supplier:'Lightingplus',url:'https://www.lightingplus.co.nz/clearance/lighting/pendants/nebula-led-8-lt-60-w-brass-pendant-3000-k',description:'Nebula · eight lights · brass · 3000 K'}
}
export const hasIsland=s=>['Coastal house','Waiheke Pavilion'].includes(s.type)
export const mixers={
  'Heirloom 101':{code:'T101KM',price:251.78,supplier:'Heirloom',url:'https://heirloom.co.nz/product/101-series-kitchen-mixer',description:'101 Series · chrome · 207 mm spout'},
  'Elementi Neo Black':{code:'350902',price:429,supplier:'Mitre 10',url:'https://www.mitre10.co.nz/shop/elementi-neo-kitchen-mixer-black/p/350902',description:'Neo · black · RRP'}
}
export const rate=p=>Math.round(p.price*100/1.15)/100
export function choose(s,key,value){
  const item=(key==='board'?boards:key==='pendant'?pendants:mixers)[value]
  const rates={...s.rates}
  if(item&&!(item.code in rates))rates[item.code]=rate(item)
  return {[key]:value,rates}
}

// Count whole stock lengths for each row independently. Split into equal
// segments so the last piece isn't a sliver. No carry-over of cut ends.
export function takeoff(s,width,choice=s.board){
  const item=boards[choice]
  if(!item)return null
  const gap=s.gap/1000
  const rows=Math.ceil(s.deck/(item.width+gap)-1e-9)
  const pieces=Math.ceil(width/item.length-1e-9)
  if(s.type==='Waiheke Tent House'){
    const runs=[]
    function courses(start,depth,path=false){
      const pitch=item.width+gap
      for(let i=0;i<Math.ceil(depth/pitch-1e-9);i++){
        const z=start+i*pitch
        const end=Math.min(z+item.width,start+depth)
        const lengths=Math.max(1,Math.ceil((path?pathLength:spanAt(width,s.deck,z))/item.length-1e-9))
        runs.push({z,end,lengths,path})
      }
    }
    courses(0,s.deck)
    courses(0,pathWidth(s.deck),true)
    const count=runs.reduce((sum,row)=>sum+row.lengths,0)
    return {item,runs,rows:runs.length,gap,count,order:Math.ceil(count*(100+s.extra)/100)}
  }
  const count=rows*pieces
  return {item,rows,pieces,gap,count,order:Math.ceil(count*(100+s.extra)/100)}
}
export function selected(s,width){
  const deck=takeoff(s,width)
  return [...(deck?[[deck.item,deck.order,'boards']]:[]),...(mixers[s.mixer]?[[mixers[s.mixer],1,'each']]:[]),...(hasIsland(s)&&pendants[s.pendant]?[[pendants[s.pendant],1,'each']]:[])]
}
export function priceRows(s,width){
  return selected(s,width).map(([p,q,u])=>[p.code,p.description+' · '+p.code,u,q])
}
export function specification(s,width){
  const headers=['House','Item','Supplier','Code','Unit','Quantity','Listed NZD incl GST','Rate NZD excl GST','Subtotal excl GST','Price basis','Checked','Source']
  const rows=selected(s,width).map(([p,q,u])=>{
    const cost=s.rates[p.code]
    return [s.type,p.description,p.supplier,p.code,u,q,p.price,cost??'',cost==null||cost===''?'':(cost*q).toFixed(2),
      cost==null||cost===''?'Unpriced':cost===rate(p)?'Public reference':'User rate',checked,p.url]
  })
  return [headers,...rows].map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')
}
export function specifyPanel(s,width,{field,note,action,update,view}){
  const tools=document.getElementById('tools')
  note('Illustrative models · independent selections. Supply only. Confirm stock, finish and rates before specifying.')
  field('board','Deck boards',['Concept',...Object.keys(boards)],board=>{update(choose(s,'board',board));view('Exterior')})
  if(boards[s.board]){
    field('gap','Gap · mm',[0,10,1])
    field('extra','Extra stock · %',[0,50,1])
    const t=takeoff(s,width)
    note(t.runs?t.rows+' tapered deck and path rows · '+t.count+' stock lengths before allowance.':t.rows+' rows × '+t.pieces+' lengths.')
    note('Cut ends are not reused. Allow separately for fixings, framing and labour.')
    for(const [name,p] of Object.entries(boards)){
      const n=takeoff(s,width,name).order
      note(name+' · '+n+' boards × '+p.length+' m · NZ$'+(n*p.price).toFixed(2)+' incl GST at listed prices.')
    }
  }
  field('mixer','Sink mixer',['Concept',...Object.keys(mixers)],mixer=>{update(choose(s,'mixer',mixer));view('Kitchen')})
  if(hasIsland(s))field('pendant','Island pendant',['Linear',...Object.keys(pendants)],value=>{update(choose(s,'pendant',value));view('Kitchen')})
  // The Tent House review is for architects: keep names and costs, leave out
  // retail store links.
  const retail=s.type!=='Waiheke Tent House'
  for(const [p,q] of selected(s,width)){
    const cost=s.rates[p.code]
    note(p.description+' · '+p.code+' · NZ$'+p.price.toFixed(2)+' incl GST per item. Checked '+checked+'.')
    if(retail){
    const link=document.createElement('a')
    link.href=p.url
    link.target='_blank'
    link.rel='noopener noreferrer'
    link.textContent='Check '+p.supplier+' listing ↗'
    link.style.cssText='display:flex;align-items:center;min-height:44px;font-size:16px;text-decoration:underline;letter-spacing:normal'
    tools.append(link)
    }
    note(cost==null||cost===''?'No rate in Costs.':'Costs · '+q+' × NZ$'+cost.toFixed(2)+' excl GST'+(cost===rate(p)?' (reference)':' (edited)'))
  }
  if(selected(s,width).length){
    note(retail?'Edit rates excluding GST in Costs. Listed prices are snapshots and may vary by store.':'Edit rates excluding GST in Costs. Listed prices are public snapshots.')
    action('Export selected products',()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([specification(s,width)],{type:'text/csv;charset=utf-8'}))
      a.download='assembl-products.csv'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1500)
    })
  }
}

export function productLink(s,query){
  for(const [key,list] of [['board',boards],['mixer',mixers],['pendant',pendants]]){
    const entry=Object.entries(list).find(([,p])=>p.code===query.get(key))
    if(entry)Object.assign(s,choose(s,key,entry[0]))
  }
  return s
}

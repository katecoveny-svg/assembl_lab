// A local concept planner. Rates are illustrative NZD allowances, never supplier data.
// Geometry, quantities and the solver use the same dimensions throughout.
export const DEFAULT_BRIEF = 'A 7 × 3 m pool, a cedar pavilion for eight and a lush native garden.'
export const DEFAULT_BUDGET = 120000
export const NOTE = 'Illustrative NZD allowances, including GST. Excludes site preparation, drainage, engineering, consent, pool barriers, utilities and contingency. Confirm scope and costs with local professionals.'
const finishes = { cedar:1250, charcoal:1050, oak:1400 }
const finishesText = { cedar:'Cedar', charcoal:'Charcoal', oak:'Oak' }
const styles = { native:68, coastal:78, lush:92 }
const stylesText = { native:'Native', coastal:'Coastal', lush:'Lush native' }
const surfaces = { stone:190, timber:145 }
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
const round = n => Math.round((n + 1e-8)*100)/100
const money = n => '$' + n.toLocaleString('en-NZ')
const minWidth = seats => Math.max(4, Math.ceil((Math.ceil(seats/2)*.63 + 1.74)*10)/10)
const has = (o,k) => Object.prototype.hasOwnProperty.call(o,k)
const coordinate = n => Math.round(n*1000)/1000
function box(x,z0,width,depth) {
  return {x, z:coordinate(z0+depth/2), x0:coordinate(x-width/2), x1:coordinate(x+width/2), z0:coordinate(z0), z1:coordinate(z0+depth)}
}

export function layout(plan) {
  const p = plan.pool, h = plan.pavilion
  const pool = p ? box(-.45,.62,p.length,p.width) : null
  const pavilion = h ? box(.65,-.95-h.depth,h.width,h.depth) : null
  // Even a planting-only concept has a small 4 × 3 m viewing terrace.
  const a = pool||pavilion, b = pavilion||pool
  const deck = a ? {
    x0:coordinate(Math.min(a.x0,b.x0)-1.35), x1:coordinate(Math.max(a.x1,b.x1)+1.35),
    z0:coordinate(Math.min(a.z0,b.z0)-1.35), z1:coordinate(Math.max(a.z1,b.z1)+1.35)
  } : {x0:-2,x1:2,z0:-1.5,z1:1.5}
  return {pool,pavilion,deck}
}

const words = Object.fromEntries(
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ').map((w,i)=>[w,i])
)
const tens = {twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90}
const numbers = new RegExp('\\b('+Object.keys(tens).join('|')+')(?:[ -]('+Object.keys(words).slice(1,10).join('|')+'))?\\b','g')
const small = new RegExp('\\b('+Object.keys(words).join('|')+')\\b','g')
function normalise(input) {
  return String(input??'').slice(0,5000).toLowerCase()
    .replace(/[’‘]/g,"'").replace(/[–—]/g,'-').replace(/[✕×]/g,'x')
    .replace(/(\d)[ ,](?=\d{3}\b)/g,'$1')
    .replace(numbers,(_,a,b)=>String(tens[a]+(words[b]||0)))
    .replace(small,word=>String(words[word]))
    .replace(/\b(\d+) hundred(?: (?:and )?(\d{1,2}))?\b/g,(_,n,r)=>String(n*100 + Number(r||0)))
    .replace(/(\d)\s*thousand\b/g,'$1k')
    .replace(/(\d)\s*million\b/g,'$1m')
    .replace(/(\d)\s*(?:metres?|meters?)\b/g,'$1m')
    .replace(/(\d+(?:\.\d+)?)\s*(mm|cm)\b/g,(_,v,u)=>round(v/(u==='mm'?1000:100))+'m')
    .replace(/\b(?:pavill?ion|pavillion|gazebo|cabana|pergola|summer ?house|covered (?:dining|terrace)|outdoor (?:room|kitchen|dining))s?\b/g,'pavilion')
    .replace(/\bin (width|depth|length)\b/g,'$1')
    .replace(/\blow[- ]maintenance\b/g,'low maintenance')
    .replace(/\b(?:pax|mates|whānau members)\b/g,'people')
    .replace(/\b(?:no|without) (pool|pavilion|garden) (?:or|and no) (pool|pavilion|garden)\b/g,'no $1, no $2')
    .replace(/\s+/g,' ').trim()
}

// The explicit budget control takes precedence. This helper also lets the
// editor extract a new amount from a brief without treating metres as money.
export function budgetFromBrief(brief) {
  const text = normalise(brief)
  const match = text.match(/(?:nz\s*\$|nzd\s*\$?|\$)\s*(\d+(?:\.\d+)?)\s*([km])?(?!\w)/) ||
    text.match(/\b(\d+(?:\.\d+)?)\s*(k)\b/) ||
    text.match(/\b(\d{4,9})\s*(?:nzd|dollars|budget)\b/) ||
    text.match(/\b(?:budget(?: (?:of|is|around|up to))?|spend|under|up to|maximum|cap(?: of)?)[: ]+(\d{4,9})\b/)
  if (!match) return null
  const amount = Math.round(Number(match[1])*(match[2]==='m'?1000000:match[2]==='k'?1000:1))
  return Number.isSafeInteger(amount) ? amount : null
}

const entities = /\b(pool|pavilion|garden|deck|terrace|patio|seating|table)\b/g
function nearest(text,index,length) {
  const a = text.slice(0,index).split(/[,;.!?&]|\b(?:and|with|plus)\b/).at(-1)
  const b = text.slice(index+length).split(/[,;.!?&]|\b(?:and|with|plus)\b/)[0]
  const left = [...a.matchAll(entities)].at(-1), right = [...b.matchAll(entities)][0]
  if (left && (!right || a.length-left.index-left[0].length < right.index)) return left[0]
  return right?.[0]
}

function parse(brief, overrides) {
  const text = normalise(brief)
  const warnings = [], conflicts = [], fixed = new Set()
  const compact = /\b(?:compact|small|plunge|tiny)\b/.test(text)
  const lap = /\b(?:lap pool|swim lengths|long pool)\b/.test(text)
  const large = /\b(?:large|big|generous|spacious)\b/.test(text)
  const p = { length:lap?10:compact?4:large?9:7, width:compact||lap?2.5:large?4:3, depth:1.4 }
  const h = {width:compact?5.4:large?7.6:6.4, depth:compact?3.8:4.6, seats:8, finish:'cedar'}
  const g = {count:compact?60:large?120:90,style:'lush'}
  const d = {paving:'stone'}
  const set = (target,key,val) => {target[key]=val; fixed.add((target===p?'pool.':target===h?'pavilion.':'')+key)}
  const denied = noun => new RegExp("\\b(?:no|without|skip|remove|exclude|omit|drop|don't want|do not want|don't need|do not need) (?:(?!pool |pavilion |garden |and |or |with )[a-z]+ ){0,3}(?:"+noun+")\\b").test(text)
  const only = noun => new RegExp('(?:\\b(?:just|only) (?:a |the )?(?:(?!pool |pavilion |garden |and |or |with )[a-z]+ ){0,2}(?:'+noun+')\\b|\\b(?:'+noun+') only\\b)').test(text)
  let poolOn = !denied('pool') && !only('pavilion|garden|planting|deck|terrace')
  let houseOn = !denied('pavilion|dining|shelter') && !only('pool|garden|planting|deck|terrace')
  let gardenOn = !denied('garden|planting|plants|landscaping|natives') && !only('pool|pavilion|deck|terrace')

  // Keep all named components in expressions such as “garden and pool only”.
  if (/\b(?:only|just)\b/.test(text)) {
    poolOn ||= /\bpool\b/.test(text) && !denied('pool')
    houseOn ||= /\bpavilion\b/.test(text) && !denied('pavilion|dining|shelter')
    gardenOn ||= /\b(?:plants|planting|garden|natives)\b/.test(text) && !denied('garden|planting|plants|landscaping|natives')
  }
  if (lap && /\b(?:must|essential|required)\b/.test(text)) fixed.add('pool.length')

  // Resolve multi-number expressions together before individual dimensions.
  const masked = text.replace(/(\d+(?:\.\d+)?)\s*m?\s*(?:long|wide)?\s*(?:x|by)\s*(\d+(?:\.\d+)?)\s*m?\s*(?:wide)?(?:\s*(?:x|by)\s*(\d+(?:\.\d+)?)\s*m?)?/g,
    (whole,a,b,c,i)=>{
      const kind = nearest(text,i,whole.length)
      if (kind==='deck'||kind==='terrace'||kind==='garden'||kind==='patio'||kind==='table') {
        warnings.push('The terrace follows the pool and pavilion footprints. Separate site or furniture dimensions are outside this model.')
      } else if (kind==='pavilion'||kind==='seating'||(!kind && fixed.has('pool.length'))) {
        set(h,'width',+a); set(h,'depth',+b)
        if(c) warnings.push('Pavilion height is fixed in this concept.')
      } else {
        if (+b>5 && +a<=5) [a,b]=[b,a]
        set(p,'length',+a); set(p,'width',+b)
        if (c) set(p,'depth',+c)
      }
      return ' '.repeat(whole.length)
    })
  for(const m of masked.matchAll(/(\d+(?:\.\d+)?)\s*[- ]?(m)\b(?:\s*(deep|depth|wide|width|long|length|high|tall))?|\b(\d+(?:\.\d+)?)\s+(deep|wide|long)\b/g)) {
    const n = +(m[1]||m[4]), before = text.slice(0,m.index)
    if (/(?:\$|nzd)\s*$/.test(before)) continue
    let kind = nearest(text,m.index,m[0].length)
    const label = m[3]||m[5]||before.match(/\b(depth|width|length)(?: of| is|:)?\s*$/)?.[1]
    if (!kind && label) {
      const previous = [...before.matchAll(/\b(?:pool|pavilion)\b/g)].at(-1)
      if (previous && before.length-previous.index<70) kind=previous[0]
    }
    if (label==='high'||label==='tall') { warnings.push('Pavilion height is fixed in this concept.'); continue }
    if (kind==='pavilion') set(h,/deep|depth/.test(label)?'depth':'width',n)
    else if (kind==='pool'||label) {
      const key = /deep|depth/.test(label)||(!label&&n<=2&&fixed.has('pool.length')) ? 'depth' : /wide|width/.test(label) ? 'width' : 'length'
      set(p,key,n)
    }
  }
  const seating = masked.match(/\b(?:seat(?:ing|s)?(?: for| up to)?|table (?:for|of)|room for|dine with|pavilion for|for)\s+(?:up to |at least )?(?:\d+\s*(?:to|-)\s*)?(\d{1,2})\b(?![.,]\d|\s*(?:m\b|plants?\b|natives?\b))/) ||
    masked.match(/\b(\d{1,2})[ -]*(?:seaters?|seats?|person|people|guests?|chairs?|diners?|places?|adults?)\b/)
  if (seating) set(h,'seats',+seating[1])
  const plants = text.match(/\b(\d{1,4})\s+(?:(?:nz|new zealand|low|maintenance|coastal|lush|native|mixed|local|hardy|garden) ){0,5}(?:plants?|specimens?|natives|shrubs?|trees|grasses)\b/) ||
    text.match(/\b(?:plant|plants|planting of)\s+(\d{1,3})\b/)
  if(plants) set(g,'count',+plants[1])
  if (/\b(?:lush|tropical|rainforest|dense|subtropical)\b/.test(text)) set(g,'style','lush')
  else if (/\b(?:coastal|seaside|dune|beach|salt tolerant|beachfront)\b/.test(text)) set(g,'style','coastal')
  else if (/\b(?:natives?|indigenous|bush|harakeke|flax|tussock|pōhutukawa|pohutukawa)\b/.test(text)) set(g,'style','native')
  if (/\b(?:charcoal|black|blackened|charred|dark)\b/.test(text)) set(h,'finish','charcoal')
  else if (/\boak\b/.test(text)) set(h,'finish','oak')
  else if (/\bcedar\b/.test(text)) set(h,'finish','cedar')
  if (/\b(?:stone|limestone|travertine|sandstone|schist|flagstones?|pavers?)\b/.test(text)) set(d,'paving','stone')
  else if (/\b(?:decking|(?:timber|wood|wooden|hardwood|kwila|pine|teak) (?:deck|terrace|paving|floor|surround|patio)|(?:deck|terrace|paving) (?:in|of) (?:timber|wood))\b/.test(text)) set(d,'paving','timber')
  if (/\b(?:spa|fire ?pit|fencing|fence|solar|heating|hot tub|irrigation|sauna|pizza oven|retaining wall|lighting plan)\b/.test(text))
    warnings.push('Extra site features and services are outside the allowances shown.')
  if (/\b(?:feet|foot|ft|inches)\b/.test(text)) warnings.push('Enter dimensions in metres for this design.')

  const o = overrides||{}
  if (has(o,'pool') && o.pool!==undefined) poolOn = !!o.pool && o.pool.enabled!==false
  if (has(o,'pavilion') && o.pavilion!==undefined) houseOn = !!o.pavilion && o.pavilion.enabled!==false
  if (has(o,'garden') && o.garden!==undefined) gardenOn = !!o.garden && o.garden.enabled!==false
  for (const [group,target,keys] of [
    ['pool',p,['length','width','depth']], ['pavilion',h,['width','depth','finish','seats']], ['garden',g,['style','count']]
  ]) {
    for (const key of keys) {
      const value = o[group]?.[key] ?? o[group+key[0].toUpperCase()+key.slice(1)] ??
        (group==='pavilion'&&['width','depth'].includes(key)?undefined:o[key])
      if(value!==undefined && value!==null && value!=='') set(target,key,value)
    }
  }
  if (has(o,'poolEnabled')) poolOn = !!o.poolEnabled
  if (has(o,'pavilionEnabled')) houseOn = !!o.pavilionEnabled
  if (has(o,'gardenEnabled')) gardenOn = !!o.gardenEnabled
  else if (!has(o,'garden') && (o.count>0 || o.gardenCount>0)) gardenOn=true
  if (o.paving) set(d,'paving',o.paving)
  if (!gardenOn) set(g,'count',0)
  if (gardenOn && !poolOn && !houseOn) warnings.push('The garden includes a 4 × 3 m terrace in the allowance.')
  function limit(target,key,title,min,max,integer=false) {
    let n = Number(target[key])
    if (!Number.isFinite(n)) n = min
    const safe = clamp(integer?Math.round(n):round(n),min,max)
    if (safe!==Number(target[key])) conflicts.push(title+' supports '+min+'–'+max+(integer?'':' m')+'. Showing '+safe+(integer?'':' m')+'.')
    target[key] = safe
  }
  if(poolOn) {
    limit(p,'length','Pool length',3,12)
    limit(p,'width','Pool width',2,5)
    limit(p,'depth','Water depth',1,2)
  }
  if(houseOn) {
    limit(h,'seats','Seating',2,14,true)
    limit(h,'width','Pavilion width',4,10)
    limit(h,'depth','Pavilion depth',3,6)
    if (h.width < minWidth(h.seats)) {
      if (fixed.has('pavilion.width') && !fixed.has('pavilion.seats')) {
        while (h.seats>2 && h.width<minWidth(h.seats)) h.seats--
      } else {
        h.width = minWidth(h.seats)
        if (fixed.has('pavilion.width')) conflicts.push('Seating '+h.seats+' needs at least '+h.width+' m of pavilion width. Showing that width.')
      }
    }
  }
  limit(g,'count','Plant count',0,200,true)
  for(const [target,key,choices,fallback] of [[h,'finish',finishes,'cedar'],[g,'style',styles,'lush'],[d,'paving',surfaces,'stone']]) {
    if (!has(choices,target[key])) {
      warnings.push('Unrecognised '+key+'. Showing '+fallback+'.')
      target[key]=fallback
    }
  }
  // A component may disappear only when the brief specifically permits it.
  const optional = new Set()
  for (const part of text.split(/[,;!?&]|\b(?:and|with|plus)\b/)) {
    if (!/\b(?:optional|if possible|if affordable|if (?:the )?budget (?:allows|permits)|if (?:there is|there's) room)\b/.test(part)) continue
    for (const key of ['pool','pavilion']) {
      if (part.includes(key) && !has(o,key) && !has(o,key+'Enabled') && !/\b(?:must|required|essential|non-negotiable)\b/.test(part)) optional.add(key)
    }
  }
  return {base:{pool:poolOn?p:null,pavilion:houseOn?h:null,garden:g,paving:d.paving},fixed,optional,warnings,conflicts}
}

// Use whole NZ dollars per line for both the visible calculation and the search.
const fixedPool = 14000, shellRate = 700, perSeat = 390
const shellArea = p => round(p.length*p.width + 2*(p.length+p.width)*p.depth)
const coveredArea = h => round(h.width*h.depth)
function deckArea(pool,pavilion) {
  const {deck} = layout({pool,pavilion})
  return round((deck.x1-deck.x0)*(deck.z1-deck.z0)-(pool?pool.length*pool.width:0))
}
function price(plan, items) {
  const {pool:p,pavilion:h,garden:g,paving} = plan
  let total = 0
  function line(id,label,qty,unit,rate) {
    const cost = Math.round(qty*rate)
    if (items) items.push({id,label,qty,unit,rate,cost})
    total += cost
  }
  if (p) {
    line('poolBase','Pool setup',1,'allowance',fixedPool)
    line('pool','Pool floor and walls',shellArea(p),'m²',shellRate)
  }
  if (h) {
    line('pavilion',finishesText[h.finish]+' pavilion',coveredArea(h),'m²',finishes[h.finish])
    line('seats','Dining table and chairs',h.seats,'seats',perSeat)
  }
  const area = deckArea(p,h)
  line('deck',paving==='timber'?'Timber deck':'Stone terrace',area,'m²',surfaces[paving])
  if (g.count) line('plants',stylesText[g.style]+' planting',g.count,'plants',styles[g.style])
  return total
}

// Search smaller standard footprints and alternate finishes, keeping stated
// dimensions, capacities and materials fixed. For each combination the
// remaining allowance gives the largest affordable whole planting count.
function optimise(base,budget,fixed,optional) {
  const {pool:p,pavilion:h,garden:g,paving} = base
  const smaller = (key,start,values) => fixed.has(key) ? [start] : [start,...values.filter(v=>v<start)]
  const pools = [], houses = []
  if (p) {
    for (const length of smaller('pool.length',p.length,[8,7,6,5,4,3]))
    for (const width of smaller('pool.width',p.width,[3.5,3,2.5,2]))
    for (const depth of smaller('pool.depth',p.depth,[1.3,1.2,1]))
      pools.push({length,width,depth})
  } else pools.push(null)
  if (h) {
    const widthMin = minWidth(h.seats)
    const widths = [7,6,5.4,4.8].filter(w=>w>widthMin).concat(widthMin)
    const materials = fixed.has('pavilion.finish')||h.finish==='charcoal'?[h.finish]:[h.finish,'charcoal']
    for (const width of smaller('pavilion.width',h.width,widths))
    for (const depth of smaller('pavilion.depth',h.depth,[4,3.5,3]))
    for (const finish of materials) houses.push({...h,width,depth,finish})
  } else houses.push(null)
  if (p && optional.has('pool')) pools.push(null)
  if (h && optional.has('pavilion')) houses.push(null)
  const kinds = fixed.has('paving') || paving==='timber'?[paving]:[paving,'timber']
  const unit = styles[g.style]
  const floor = fixed.has('count') ? g.count : Math.min(20,g.count)
  let best = null, bestOver = Infinity, bestScore = Infinity
  const loss = (initial,actual) => ((initial-actual)/initial)**2
  // Depth and finish do not change the terrace boundary. Reuse the same deck
  // area when trying alternate finishes and several water depths.
  const arch = houses.map(v => ({
    house:v,
    cost:v ? Math.round(coveredArea(v)*finishes[v.finish])+v.seats*perSeat : 0,
    score:v ? 2*loss(h.width,v.width)+2*loss(h.depth,v.depth)+(h.finish!==v.finish ? .16 : 0) : h ? 30 : 0
  }))
  let previous
  for (const pool of pools) {
    const poolCost = pool ? fixedPool+Math.round(shellArea(pool)*shellRate) : 0
    const poolLoss = pool ? 3*loss(p.length,pool.length)+2*loss(p.width,pool.width)+2*loss(p.depth,pool.depth) : p ? 30 : 0
    if (!bestOver && poolLoss>=bestScore) continue
    if (!pool || !previous || previous.width!==pool.width || previous.length!==pool.length) {
      for (const entry of arch) entry.area = deckArea(pool,entry.house)
      previous = pool
    }
    for (const entry of arch) for (const surface of kinds) {
      const cost = poolCost+entry.cost+Math.round(entry.area*surfaces[surface])
      const count = clamp(Math.floor((budget-cost)/unit),floor,g.count)
      const over = Math.max(0,cost+count*unit-budget)
      if (over>bestOver) continue
      // Preserve usable space and prefer several small reductions to one
      // substantial cut. Only optimise preferences after meeting the budget.
      const score = poolLoss+entry.score+(surface!==paving ? .11 : 0)+(g.count?loss(g.count,count)*.48:0)
      if (over===bestOver && score>=bestScore) continue
      bestOver = over
      bestScore = score
      best = {pool,pavilion:entry.house,paving:surface,garden:{...g,count}}
    }
  }
  return best
}

function describe({pool:p,pavilion:h,garden:g,paving}) {
  const parts = []
  if (p) parts.push(p.length+' × '+p.width+' m pool, '+p.depth+' m deep')
  if (h) parts.push(h.width+' × '+h.depth+' m '+h.finish+' pavilion for '+h.seats)
  parts.push(paving==='stone'?'Stone terrace':'Timber deck')
  if (g.count) parts.push(g.count+' '+stylesText[g.style].toLowerCase()+(g.count===1?' plant':' plants'))
  return parts.join(' · ')
}

function differences(base,plan) {
  const changes = []
  const p = base.pool, h = base.pavilion, g = base.garden
  const size = (a,b) => a+' × '+b+' m'
  if (p && !plan.pool) changes.push('Left out the optional pool to reduce the cost.')
  if (h && !plan.pavilion) changes.push('Left out the optional pavilion to reduce the cost.')
  if (p && plan.pool && (p.length!==plan.pool.length||p.width!==plan.pool.width))
    changes.push('Reduced the pool from '+size(p.length,p.width)+' to '+size(plan.pool.length,plan.pool.width)+'.')
  if (p && plan.pool && p.depth!==plan.pool.depth)
    changes.push('Reduced water depth from '+p.depth+' m to '+plan.pool.depth+' m.')
  if (h && plan.pavilion && (h.width!==plan.pavilion.width||h.depth!==plan.pavilion.depth))
    changes.push('Reduced the pavilion from '+size(h.width,h.depth)+' to '+size(plan.pavilion.width,plan.pavilion.depth)+' and kept '+h.seats+' seats.')
  if (h && plan.pavilion && h.finish!==plan.pavilion.finish)
    changes.push('Changed the pavilion finish from '+h.finish+' to '+plan.pavilion.finish+'.')
  if (base.paving!==plan.paving) changes.push('Switched the terrace from '+base.paving+' to '+plan.paving+'.')
  if (g.count!==plan.garden.count) changes.push('Reduced planting from '+g.count+' to '+plan.garden.count+' specimens.')
  return changes
}

export function design(brief=DEFAULT_BRIEF,budget,overrides={}) {
  const source = String(brief??'').slice(0,5000)
  const explicit = typeof budget==='number'?budget:budgetFromBrief('$'+String(budget??'').trim())??budgetFromBrief(budget)
  const allowance = Number.isFinite(explicit)&&explicit>=0?Math.round(explicit):budgetFromBrief(source)??DEFAULT_BUDGET
  const {base,fixed,optional,warnings,conflicts} = parse(source,overrides)
  const requestedTotal = price(base)
  const plan = requestedTotal<=allowance ? base : optimise(base,allowance,fixed,optional)
  const items = []
  const total = price(plan,items)
  const remaining = allowance-total
  const changes = differences(base,plan)
  if (remaining<0) warnings.push('This configuration is '+money(-remaining)+' over budget. Change a stated requirement or raise the budget to '+money(total)+'.')
  return {...plan,brief:source,budget:allowance,total,requestedTotal,remaining,items,
    withinBudget:remaining>=0,feasible:remaining>=0&&!conflicts.length,
    warnings:[...new Set([...conflicts,...warnings])],conflicts,changes,
    summary:describe(plan),note:NOTE,deckArea:items.find(i=>i.id==='deck').qty}
}

// Shared root positions for the planted scene and the measured drawing.
function random(seed){
  return (a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// Keep the same landscape when a quote changes. Added specimens fill the
// largest gaps between drifts. The sea-facing rim and entry stay low.
export function beds({x0,x1,z0,z1},count,style){
  const {min,max,abs}=Math
  const rng=random(287),W=x1-x0,D=z1-z0
  const lush=style==='lush',shore=style==='coastal'
  const roots=[],gap=x0+W*.68
  function add(kind,x,z,height,radius){
    if(roots.length>=count)return
    roots.push({kind,x,z,height,radius,seed:4067+roots.length*971})
  }
  // The prevailing westerly shapes the old tree. Sight lines from the
  // house run between the lower boughs and the cabbage tree stems.
  add('pohutukawa',x0-1.75,z0+D*.32,shore?4.2:5.35,1.2)
  if(count>=5)add('ti',x1+1.05,z0-.72,5.76,1.06)
  if(count>=11)add(lush?'ponga':'ti',x0-.98,z1-.78,lush?2.43:3.6,1.1)
  if(count>=17)add(shore?'flax':'ponga',x1+1.33,z0+D*.29,shore?1.5:2.14,1.1)
  if(count>=27)add(lush?'ti':'flax',x0+W*.18,z0-1.44,lush?4.7:1.34,1)
  if(count>=42)add(shore?'hebe':'ponga',x0-1.75,z0+D*.62,shore?1.15:1.82,.89)
  if(count>=65)add(lush?'ponga':'ti',x1+1.8,z0+D*.44,lush?1.48:3.75,1)
  if(count>=85&&lush)add('ponga',x0+W*.73,z0-1.16,2.56,.98)
  if(count>=121)add('ti',x0-1.89,z0-.35,4.5,1)
  const mix=shore?['carex','flax','oioi','carex','hebe','lily','oioi']:
    lush?['fern','lily','hebe','flax','carex','fern','hebe']:
    ['hebe','flax','carex','fern','lily','flax','oioi']
  const edge=(s,d)=>{
    s=(s+2*(W+D))%(2*(W+D))
    if(s<W)return [x0+s,z1+d,true]
    if(s<W+D)return [x1+d,z1-(s-W),false]
    if(s<W+W+D)return [x1-(s-W-D),z0-d,false]
    return [x0-d,z0+s-2*W-D,false]
  }
  const spacing=(x,z)=>roots.reduce((m,p)=>min(m,Math.hypot(x-p.x,z-p.z)-min(p.radius,.53)),8)
  for(let i=0;roots.length<count;i++){
    // Trial several centres so very small gardens still get a balanced mix.
    let best=-Infinity,centre=0
    for(let j=0;j<14;j++){
      const s=rng(0,2*(W+D)),[x,z,front]=edge(s,1)
      const score=spacing(x,z)+rng(0,.67)-(front&&abs(x-gap)<1?3:0)
      if(score>best){best=score;centre=s}
    }
    const species=mix[(i*3+1)%mix.length]
    const n=min(count-roots.length,count<15?2:Math.floor(rng(3,6)))
    for(let j=0;j<n;j++){
      let spot,quality=-Infinity
      for(let k=0;k<13;k++){
        const d=j===0?rng(.91,1.62):rng(.4,1.92)
        const [x,z,front]=edge(centre+rng(-1,1)*(j?.93+.21*j:.32),d)
        const q=spacing(x,z)+rng(0,.15)-(front&&abs(x-gap)<.83?2.1:0)
        if(q>quality){spot={x,z,front,d};quality=q}
      }
      const {x,z,front,d}=spot
      let kind=j===n-1?mix[(i+2)%mix.length]:species
      if(d<.63&&kind==='flax')kind='lily'
      if(front&&kind==='flax')kind=shore?'oioi':'carex'
      const height=({carex:.54,flax:1.02,oioi:.82,fern:.61,lily:.49,hebe:.73})[kind]*
        rng(.88,1.35)*(front?.88:1)*(d>.94?1.25:1.05)*(count>133?.86:1)
      add(kind,x,z,height,height*.52)
    }
  }
  return roots
}

import {budget,difference} from './cost-panel.mjs?v=delta2'
import {chooseSize,shellFor,shells} from './shells.mjs'
import {NZD,nzTime} from './pricing.mjs?v=delta2'
import {mosaic,planting,boards,cladding} from './book.mjs'
import {stroke,flyers,timber,flax,grass} from './strokes.mjs'
import {conflict} from './model.mjs'

const references={...mosaic,...planting,...boards,...cladding}
const palette={
  Flora:['Coastal drift','Canopy','Flowers',grass,flax,'Tī kōuka','Mamaku','Harakeke','Kōhūhū','Marlborough rock daisy','Hebe','Pōhutukawa','Carex testacea','Bougainvillea','Italian cypress'],
  Wildlife:flyers,Pool:[...Object.keys(mosaic),'Lagoon','Porcelain','Basalt','Cobalt','Limestone','Dark rim'],Sizes:[],
  Architecture:['Cedar','Charred','Silvered timber','Rustic','Smooth 140','Kwila 140','Honey','Umber','Ash','Coal'],
  Ground:['Moss','Lawn','Gravel','Paving','Pond']
}
const swatch={'Coastal drift':'#987144','Canopy':'#405730',Flowers:'#8c4356',Mamaku:'#397143','Tī kōuka':'#81923d',
  'Pōhutukawa':'#b6392f',Harakeke:'#60703c',[flax]:'#773839',[grass]:'#bb7c42','Carex testacea':'#987844',Hebe:'#786590',
  Bougainvillea:'#bf438a','Marlborough rock daisy':'#e6c874',Tūī:'#1f615f','Pīwakawaka':'#685343','Kererū':'#465a66',Kahukura:'#b3362d',
  Moss:'#516137',Lawn:'#7b904f',Gravel:'#9b8d7e',Paving:'#e0d5ba',Pond:'#346c71',Lagoon:'#52bbab',Porcelain:'#f5ead0',Cobalt:'#3867b1',
  Basalt:'#39505d',Limestone:'#d7cdb7','Dark rim':'#424342',Cedar:'#b37044',Charred:'#292621','Silvered timber':'#aea798',Rustic:'#e4dfce'}
// The contact sheet is rendered from the same 3D nursery and avian rigs.
const proof=[...palette.Flora,...palette.Wildlife,'Native edge']
palette.Flora.splice(1,0,'Native edge')
const labels={Flowers:'Bloom',Canopy:'Canopy',[grass]:'Bronze sedge',[flax]:'Purple flax','Marlborough rock daisy':'Rock daisy',
  'Carex testacea':'Orange sedge','Crystal':'Crystal · clearance','Dark rim':'Basalt rim',Limestone:'Limestone rim',Honey:'Honey deck',Umber:'Umber deck',Ash:'Ash deck',Coal:'Coal deck'}
const kind=name=>palette.Pool.includes(name)?(['Dark rim','Limestone'].includes(name)?'stone':'lining'):
  palette.Architecture.includes(name)?(['Cedar','Charred','Silvered timber','Rustic'].includes(name)?'finish':'boards'):null
const applyValue=name=>name==='Dark rim'?'Basalt':name
const target={stone:'coping',lining:'pool',finish:'pavilion',boards:'decking'}
const icons={
  Flora:'M4 20c3-7 7-11 14-15M6 16C0 6 11 3 21 3 20 15 17 20 8 17M10 12h6M10 12V7',
  Wildlife:'M4 17c6 .5 7-2 9-9 2-5 7-4 7 0l2 1-3 1c-1 6-6 9-12 8L2 21l2-4ZM8 14 4 9l7 2M16.4 7.5h.1',
  Pool:'M2 13q2 2 5 0t5 0 5 0 5 0M2 18q2 2 5 0t5 0 5 0 5 0M6 13V6a2 2 0 1 1 4 0M13 12V6a2 2 0 1 1 4 0M6 8h7',
  Sizes:'M2 7h20v10H2zM6 7v4M10 7v2M14 7v4M18 7v2',
  Architecture:'M3 10 12 3l9 7v10H3ZM9 20v-7h6v7',
  Ground:'M2 8l10-5 10 5-10 5Zm0 4 10 5 10-5M2 16l10 5 10-5',
  done:'M5 13l5 5L21 6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  undo:'M3 10h11c8 0 8 10 1 10h-3M3 10l5-5m-5 5 5 5',
  redo:'M21 10H10c-8 0-8 10-1 10h3M21 10l-5-5m5 5-5 5',
  camera:'M2 7h5l2-3h6l2 3h5v13H2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  paint:'M4 15c3 0 4-3 7-1 2 2 0 6-4 6H2c2-2 2-3 2-5Z M11 13 18 3c2-2 5 0 3 2l-8 10Z',
  move:'M4 4l15 6-7 2-2 7Z',erase:'M4 13 14 3l7 7-10 10H9Zm4-4 7 7m-4 4h10',
  focus:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'
}
function icon(which){
  const image=document.createElementNS('http://www.w3.org/2000/svg','svg')
  image.setAttribute('viewBox','0 0 24 24');image.setAttribute('aria-hidden','true')
  const path=document.createElementNS(image.namespaceURI,'path')
  path.setAttribute('d',icons[which]);image.append(path)
  return image
}
function element(host,tag,cls,label){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(label)node.textContent=label
  host.append(node);return node
}
function button(parent,name,fn,cls='',glyph){
  const b=element(parent,'button',cls,name)
  if(glyph)b.prepend(icon(glyph))
  b.type='button';b.onclick=fn
  return b
}
const press=(node,yes)=>node.setAttribute('aria-pressed',String(yes))
export function atelier({canvas,getState,scene,update,download,manual,legacy,flat,selectView,closeAside}){
  const mount=document.getElementById('atelier')
  const viewport=canvas.parentNode
  const qs=new URLSearchParams(location.search)
  const main=document.querySelector('main')
  for(const action of ['undo','redo']){
    const b=document.getElementById(action)
    b.prepend(icon(action))
    b.title=b.textContent
  }
  let group=qs.get('view')?.toLowerCase()==='pool'?'Pool':'Flora'
  let selected=palette[group][0],active=false,brush='Orbit',width=1,input=null
  const actions=element(viewport,'div','gp-dock')
  const paint=button(actions,'Material Atelier',()=>show(!active),'gp-paint','paint')
  paint.id='gp-paint';paint.setAttribute('aria-controls','atelier')
  const quote=button(actions,'NZ prices',()=>prices.open(),'gp-quote')
  quote.id='gp-quote'
  const prices=budget({getState,scene,download,manual,notify:refresh})
  const clearance=element(viewport,'div','gp-clearance','Crystal White · clearance · supply only · confirm stock')
  const note=element(viewport,'output','gp-tip')
  note.setAttribute('aria-live','polite')
  const cursor=element(viewport,'div','gp-nib')
  cursor.hidden=true
  const bar=element(mount,'div','gp-bar'),cats=element(bar,'div','gp-cats')
  mount.setAttribute('aria-label','Material Atelier')
  mount.setAttribute('role','region')
  const tools=element(bar,'div','gp-utils')
  const box=element(mount,'div','gp-box')
  const shelf=element(box,'div','gp-shelf')
  const rail=element(shelf,'div','gp-rail')
  const arrow=(label,direction)=>{
    const b=button(shelf,'',()=>rail.scrollBy({left:direction*Math.max(74,rail.clientWidth*.72)}),'gp-arrow',direction<0?'left':'right')
    b.setAttribute('aria-label',label);b.title=label
    return b
  }
  const prev=arrow('Previous samples',-1),next=arrow('More samples',1)
  const line=()=>{
    prev.hidden=rail.scrollLeft<3
    next.hidden=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-3
  }
  rail.addEventListener('scroll',line,{passive:true})
  new ResizeObserver(line).observe(rail)
  const mode=element(box,'div','gp-mode')
  const hint=element(mode,'span','gp-hint')
  const guidance=element(hint,'span')
  const season=element(hint,'select','gp-season')
  season.setAttribute('aria-label','New Zealand season')
  const seasons=['Summer','Autumn','Winter','Spring']
  const months=[12,3,6,9]
  for(const [i,name] of seasons.entries())season.add(new Option(name,months[i]))
  season.onchange=()=>{
    const s=getState(),month=Number(season.value)
    if(update({...s,month}))tell(['December · summer bloom','March · late flowers','June · winter foliage','September · new growth'][months.indexOf(month)],2000)
    else refresh()
  }
  const more=element(mode,'div','gp-actions')
  const orbit=button(tools,'Orbit',()=>use(brush==='Orbit'?selected:'Orbit'),'','move')
  const erase=button(tools,'Erase',()=>use('Erase'),'','erase')
  const done=button(tools,'Done',()=>{show(false);paint.focus()},'gp-dark','done')
  const views=document.getElementById('views')
  function cameras(on){
    main.classList.toggle('gp-cameras',on)
    picker.setAttribute('aria-expanded',String(on))
    if(on)views.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
  const picker=button(viewport,'',()=>cameras(!main.classList.contains('gp-cameras')),'gp-camera','camera')
  picker.setAttribute('aria-label','Camera views')
  picker.setAttribute('aria-controls','views')
  picker.setAttribute('aria-expanded','false')
  picker.title='Camera views'
  views.addEventListener('click',()=>{if(active){cameras(false);picker.focus({preventScroll:true})}})
  const fast=button(more,'Check NZ prices',async()=>{
    await prices.refresh()
    tell(prices.message,5100)
  },'gp-fast')
  fast.id='gp-check-now'
  const nextLight={'Late sun':'Dusk',Dusk:'Midday',Midday:'Late sun'}
  const time=button(more,'Dusk',()=>{const s=getState();update({...s,light:nextLight[s.light]||'Dusk'})})
  const home=()=>flat?'Plan':group==='Pool'?'Pool':group==='Architecture'?(kind(selected)==='boards'?'Boards':'Pavilion'):
    group==='Sizes'?'Garden':'Planting'
  const lens=button(more,'Brush view',()=>selectView(home()),'','focus')
  const spread=button(more,'Width · 2',()=>{width=(width+1)%3;refresh()})
  const fill=button(more,'Apply',()=>finish(selected),'gp-dark')
  const macro=button(more,'Look closer',()=>{
    note.textContent=''
    if(scene.close===selected){selectView(scene.current);refresh();return}
    if(!scene.subject(selected))tell('Loading the visitor. Try again in a moment.')
    refresh()
  })
  const flight=button(more,'Take flight',()=>{
    if(!scene.fly(selected))tell('Let the bird settle first, or turn motion on.')
    else {tell(selected+' · slow flight',1500);refresh()}
  })
  const butterfly=button(more,'Find butterfly',()=>{
    paintPalette('Wildlife')
    use('Kahukura')
    if(!scene.subject('Kahukura'))tell('Kahukura is arriving. Try Look closer in a moment.')
    refresh()
  })
  more.insertBefore(butterfly,time)
  const range=element(viewport,'div','gp-ink')
  let timer
  function tell(msg,ttl=3800){
    note.textContent=msg
    clearTimeout(timer)
    if(ttl)timer=setTimeout(()=>note.textContent='',ttl)
  }
  canvas.addEventListener('visitor-message',e=>tell(e.detail))
  canvas.addEventListener('motion-change',refresh)
  function use(value){
    if(group==='Sizes'||brush==='Orbit')note.textContent=''
    cancel()
    const old=kind(selected)
    brush=value
    if(!['Orbit','Erase'].includes(value))selected=value
    if(!flat&&scene.close&&scene.close!==selected&&value!=='Orbit')selectView(home())
    if(!flat&&active&&kind(value)&&group==='Architecture'&&old!==kind(value)&&scene.current!==home())selectView(home())
    scene.controls.enabled=value==='Orbit'
    canvas.classList.toggle('gp-brushing',!scene.controls.enabled)
    refresh()
  }
  function openSizes(){
    if(!active)show(true)
    paintPalette('Sizes')
  }
  function resizeTo(length){
    const s=getState(),after=chooseSize(s,length)
    if(!after||length===shellFor(s)?.length)return
    const previous=prices.summary.rows.find(v=>v.key==='Pool only')
    prices.before(s)
    if(!update(after)){tell('The new pool overlaps the design. Review clearances in plan.');return}
    const current=prices.summary.rows.find(v=>v.key==='Pool only')
    const price=current.included?NZD(current.incl)+' incl GST · pool only':'price to check'
    const delta=current.included&&previous?.included&&previous.kind===current.kind?' · '+difference(current.incl-previous.incl):''
    tell(length+' × 3 m · '+price+delta,0)
  }
  function sizeChoices(){
    for(const {length} of shells){
      const b=button(rail,'',()=>resizeTo(length),'gp-sample gp-size')
      b.dataset.length=length
      const icon=element(b,'i','sw-size')
      icon.style.setProperty('--ratio',length/7)
      const caption=element(b,'span','gp-caption')
      element(caption,'span','',length+' × 3 m')
      element(caption,'small','gp-unit','Pool only')
    }
    rail.scrollLeft=0
    use('Orbit')
    if(!flat&&scene.current!=='Garden')selectView('Garden')
  }
  function samplePrices(s){
    const checked=prices.status==='Checked'
    const lookup=id=>checked&&prices.book?.entries.find(v=>v.sku===id)
    const ref=shellFor(s)
    for(const node of rail.children){
      const length=Number(node.dataset.length)
      const product=length?shells.find(x=>x.length===length):references[node.dataset.choice]
      if(!product)continue
      const price=lookup(product.sku),unit=node.querySelector('.gp-unit')
      if(!unit)continue
      if(length)press(node,ref?.length===length)
      if(price?.status==='priced'){
        unit.textContent=length?'NZ$'+(price.cents/100).toLocaleString('en-NZ'):
          NZD(price.cents)+' / '+product.unit+(product.gst?'':' · GST?')
        unit.hidden=false
        node.title=product.source+' · '+nzTime(price.asOf)+(product.gst?' · incl GST':' · GST unconfirmed · excluded')+(length?' · indicative pool only':' · supply only')
      }else{
        unit.textContent=price?.status==='backorder'?'Backorder':price?.status==='out'?'Out of stock':checked?'Unpriced':length?'Pool only':''
        unit.hidden=!unit.textContent
        node.title='Check NZ prices · '+product.title
      }
    }
    const size=group==='Sizes'
    fast.hidden=!['Flora','Architecture','Pool','Sizes'].includes(group)||checked
    fast.disabled=prices.pending
    fast.textContent=prices.pending?'Checking…':'Check NZ prices'
    if(size){
      const from=lookup(shells[0].sku)
      guidance.textContent=from?'Indicative pool only · incl GST · '+nzTime(from.asOf)+' · excludes kit and installation.':
        'Try a 3 m wide fibreglass pool. Replaces lining and shelf. Undo to restore.'
      if(checked&&!from)guidance.textContent='Supplier list unavailable. Try the sizes without a price or request an estimate.'
      if(ref&&!from&&!checked)guidance.textContent='1.4 m water · no shelf · pool only. Check NZ prices to compare.'
    }
  }
  function paintPalette(name){
    note.textContent=''
    cameras(false)
    group=name
    mount.dataset.group=name
    rail.replaceChildren()
    requestAnimationFrame(line)
    if(name==='Sizes'){sizeChoices();return}
    for(const choice of palette[name]){
      const b=button(rail,labels[choice]||choice,()=>use(choice),'gp-sample')
      b.dataset.choice=choice
      const sw=document.createElement('i')
      const tone=mosaic[choice]?.colour||swatch[choice]||(['Honey','Umber','Coal','Ash','Smooth 140','Kwila 140'].includes(choice)?timber({boards:choice},0):'#697b45')
      sw.style.setProperty('--sample',tone)
      sw.className='sw-'+(kind(choice)||name)
      const cell=proof.indexOf(choice)
      if(cell>=0){
        sw.classList.add('gp-proof')
        sw.style.backgroundPosition=(cell%5*25)+'% '+(Math.floor(cell/5)*100/3)+'%'
      }
      if(name==='Flora')sw.dataset.flora=choice
      if(name==='Wildlife')sw.dataset.manu=choice
      b.prepend(sw)
      {
        const caption=element(b,'span','gp-caption')
        caption.append(b.childNodes[1])
        const rate=element(caption,'small','gp-unit')
        rate.hidden=true
      }
    }
    rail.scrollLeft=0;use(palette[name][0])
  }
  for(const name of Object.keys(palette)){
    const b=button(cats,'',()=>{
      const previous=group
      paintPalette(name)
      if(!flat&&previous!==name&&home()!==scene.current)selectView(home())
    },'',name)
    b.dataset.group=name
    b.setAttribute('aria-label',name)
    element(b,'span','',name)
  }
  function show(value){
    active=value
    if(active)closeAside()
    legacy('Orbit')
    main.classList.toggle('gp-open',active)
    picker.hidden=!active||flat
    cameras(false)
    paint.setAttribute('aria-expanded',String(active))
    mount.hidden=!active
    paint.title=active?'Close Material Atelier':'Open Material Atelier'
    paint.lastChild.textContent='Material Atelier'
    if(active&&!rail.childElementCount)paintPalette(group)
    else use(active&&group!=='Sizes'?selected:'Orbit')
    if(!active){cursor.hidden=true;note.textContent=''}
    refresh()
  }
  function refresh(){
    const s=getState(),result=prices.summary
    if(group==='Sizes')note.textContent=''
    quote.textContent=prices.status==='Checked'?'Subtotal '+NZD(result.total)+' ↗':'NZ prices ↗'
    clearance.hidden=!['Crystal','Fibreglass'].includes(s.lining)
    clearance.textContent=s.lining==='Crystal'?'Crystal White · clearance · supply only · confirm stock':
      shellFor(s)?'Fibreglass · indicative pool only · kit and installation excluded':'Custom fibreglass · request pricing'
    quote.title=result.pending+' unpriced or excluded. See the selections schedule.'
    if(!active)return
    const sizing=group==='Sizes'
    orbit.hidden=erase.hidden=sizing
    const painting=brush!=='Orbit',key=kind(brush),bird=!sizing&&flyers.includes(selected)
    press(orbit,!painting);press(erase,brush==='Erase')
    for(const b of cats.children)press(b,b.dataset.group===group)
    for(const b of rail.children){
      press(b,b.dataset.choice===brush)
      const k=kind(b.dataset.choice)
      b.toggleAttribute('data-applied',!!k&&s[k]===applyValue(b.dataset.choice))
    }
    time.hidden=flat;time.textContent=nextLight[s.light]||'Dusk'
    lens.textContent=home()==='Planting'?'Brush view':home()+' view'
    lens.hidden=flat
    spread.hidden=!painting||!!key||bird
    spread.textContent=['Fine','Natural','Wide'][width]
    fill.hidden=!key
    if(key){
      fill.textContent='Apply to '+target[key]
      fill.disabled=s[key]===applyValue(brush)
    }
    const placed=bird&&s.wild.some(p=>p.type===selected)
    butterfly.hidden=flat||brush!=='Native edge'||!s.wild.some(p=>p.type==='Kahukura')
    macro.hidden=!placed||flat
    flight.hidden=!placed||flat||selected==='Kahukura'||!scene.moving
    macro.textContent=scene.close===selected?'Back to view':'Look closer'
    fill.setAttribute('aria-label',fill.textContent)
    let msg=!painting?'Drag to look around. Choose a brush to paint.':
      brush==='Erase'?'Sweep over planting or visitors to remove them.':
      key?'Brush the '+target[key]+' to change its finish.':
      bird?placed?'Illustrative wildlife · move with a tap, or look closer.':'Tap the planting bed for an illustrative visit.':
      brush==='Native edge'?'Draw a border of NZ plants with an illustrative kahukura.':
      flat?'Draw on open ground inside the dotted boundary.':'Draw across open soil. Lift to keep the stroke.'
    if(brush==='Native edge'&&!flat&&s.wild.length===0)msg='Paint a native border and a visiting kahukura.'
    if(bird&&scene.close===selected)msg=({Tūī:'Tūī · kōwhai',Pīwakawaka:'Pīwakawaka · mānuka',Kererū:'Kererū · karaka',Kahukura:'Kahukura · hebe'})[selected]+' · illustrative, excluded from estimate.'
    const item=references[brush]
    if(item){
      const entry=prices.book?.entries.find(v=>v.sku===item.sku)
      if(prices.status==='Checked'){
        const rate=entry?.status==='priced'?NZD(entry.cents)+' / '+item.unit+(item.gst?' incl GST':' · GST unconfirmed, excluded'):
          entry?.status==='backorder'?'Backorder · excluded':'No rate confirmed'
        msg=rate+' · '+(key?'Brush the '+target[key]+'.':'Draw on open soil.')
      }
    }else if(key)msg='No listed rate · brush the '+target[key]+' to compare.'
    else if(painting&&group==='Flora'&&brush!=='Erase'&&!['Coastal drift','Canopy','Flowers','Native edge'].includes(brush)){
      msg='No listed rate · draw on open soil.'
    }
    guidance.textContent=msg
    season.hidden=flat||group!=='Flora'
    season.value=String(months[Math.floor((s.month%12)/3)])
    samplePrices(s)
    requestAnimationFrame(line)
  }

  function finish(choice){
    const key=kind(choice),s=getState(),name=applyValue(choice)
    if(!key)return
    if(s[key]===name){tell((labels[choice]||choice)+' is already applied.');return}
    prices.before(s)
    if(update({...s,[key]:name})){
      const item=mosaic[choice],summary=prices.summary
      const detail=item?' · '+summary.dims.sheets+' sheets':''
      const line=summary.rows.find(r=>r.key==='Pool lining')
      const ext=item&&line.included?' · '+NZD(line.incl)+' incl GST':item?' · see NZ prices':''
      tell((labels[choice]||choice)+' on '+target[key]+detail+ext)
    }
  }
  function cancel(commit=false){
    if(input){
      if(canvas.hasPointerCapture(input.id))canvas.releasePointerCapture(input.id)
      if(input.hit)scene.tryFinish?.()
      if(input.visiting&&!commit)scene.tryVisitor?.()
      input=null;scene.trail?.();range.replaceChildren()
    }
    cursor.hidden=true
  }
  function sample(e){
    const r=canvas.getBoundingClientRect()
    const x=e.clientX-r.left,y=e.clientY-r.top
    if(x<0||x>r.width||y<0||y>r.height||document.elementFromPoint(e.clientX,e.clientY)!==canvas){
      // Do not plant behind controls or bridge the gap on re-entry.
      input?.pen?.sample(null)
      cursor.hidden=true
      return
    }
    cursor.style.transform='translate('+x+'px,'+y+'px)'
    cursor.style.setProperty('--width',(kind(brush)||flyers.includes(brush)?38:[22,41,70][width])+'px')
    cursor.hidden=false
    if(!input||e.pointerId!==input.id)return
    const key=kind(brush)
    if(key){
      if(!input.hit&&scene.surface(e.clientX,e.clientY)===key){
        input.hit=true
        scene.tryFinish?.(key,applyValue(brush))
      }
      cursor.classList.toggle('gp-ok',input.hit)
      if(input.hit)tell('Lift for '+(labels[brush]||brush)+' · '+target[key],0)
      else tell('Brush the '+target[key]+'.',0)
    }else{
      const point=scene.pick(e.clientX,e.clientY)
      if(input.pen.sample(point)){
        if(input.pen.added.length)scene.trail?.(input.pen.added)
        if(scene.tryVisitor&&flyers.includes(brush)&&input.pen.count){
          scene.tryVisitor(input.pen.result.wild)
          input.visiting=true
        }
        tell(flyers.includes(brush)?'Place '+brush:(brush==='Erase'?'Remove ':'Plant ')+input.pen.count+' · lift to keep',0)
      }
      cursor.classList.toggle('gp-ok',!!point&&!conflict(getState(),point))
    }
    if(input.hit||input.pen?.count){
      const drop=element(range,'i')
      drop.style.cssText='left:'+x+'px;top:'+y+'px;--tone:'+(swatch[brush]||mosaic[brush]?.colour||'#f6d4ac')
      if(range.childElementCount>52)range.firstElementChild.remove()
    }
  }
  function applyStroke(pen){
    const s=getState()
    const next=pen.result
    if(!pen.count||next===s){
      if(flyers.includes(brush)){tell('Try open ground away from the water and other visitors.');return}
      tell(brush==='Erase'?'No planting or visitor here.':s.items.length>=320?'This garden has 320 marks. Erase some to make room.':flat?'Draw inside the dashed garden boundary, clear of the deck and pool.':'Try Brush view, then draw on open ground away from paving and water.')
      return
    }
    const before=prices.summary
    prices.before(s)
    if(!update(next)){if(flyers.includes(brush))scene.tryVisitor?.();return}
    const {total,rows}=prices.summary
    const delta=total-before.total
    const pending=new Set(rows.filter(r=>!r.included).map(r=>r.key))
    const unpriced=pen.added.filter(p=>pending.has(p.type)).length
    const message=flyers.includes(brush)?brush+(flat?' · location marked':' · choose Look closer'):
      brush==='Erase'?'Removed '+pen.count+' · Undo to restore':
      pen.count+' × '+(labels[brush]||brush)+(delta?' · '+difference(delta)+' incl GST':'')+
       (unpriced?' · '+unpriced+' unpriced':'')+(pen.skipped?' · gaps kept clear':'')
    tell(message)
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!active||brush==='Orbit'||e.button!==0)return
    if(input){cancel();tell('One finger paints. Choose Orbit for two-finger zoom.');return}
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    input={id:e.pointerId,pen:kind(brush)?null:stroke(getState(),brush,width),hit:false}
    sample(e)
  })
  canvas.addEventListener('pointermove',e=>{
    if(active&&brush!=='Orbit')sample(e)
  })
  canvas.addEventListener('pointerleave',()=>{if(!input)cursor.hidden=true})
  canvas.addEventListener('pointerup',e=>{
    if(!input||e.pointerId!==input.id)return
    sample(e)
    const final=input;cancel(true)
    if(final.pen)applyStroke(final.pen)
    else if(final.hit)finish(brush)
    else tell('Choose '+target[kind(brush)]+' in the scene or use Apply.')
  })
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
    if(input&&input.id===e.pointerId){cancel();tell('Stroke cancelled.')}
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&active&&!document.querySelector('dialog[open]')){
      if(main.classList.contains('gp-cameras')){cameras(false);picker.focus()}
      else if(input){cancel();tell('Stroke cancelled.')}else show(false)
    }
  })
  function keyboard(x,z){
    if(!active||brush==='Orbit')return false
    if(kind(brush))finish(brush)
    else {const pen=stroke(getState(),brush,width);pen.sample({x,z});applyStroke(pen)}
    return true
  }
  function start(){
    show(false)
    const request=qs.get('paint')
    if(request){
      const matched=Object.keys(palette).find(g=>g.toLowerCase()===request.toLowerCase())
      if(matched)group=matched
      show(true)
      const choice=qs.get('brush')
      if(palette[group]?.includes(choice))use(choice)
      if(['Flora','Wildlife','Ground'].includes(group))selectView(flat?'Plan':'Planting')
    }
  }
  return {start,refresh,keyboard,prices,cancel,openSizes,close(){if(active)show(false)},get active(){return active}}
}

import {budget,difference} from './cost-panel.mjs'
import {chooseSize,shellFor,shells} from './shells.mjs'
import {NZD,nzTime} from './pricing.mjs'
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
const labels={Flowers:'Bloom',Canopy:'Canopy',[grass]:'Bronze sedge',[flax]:'Purple flax','Marlborough rock daisy':'Rock daisy',
  'Carex testacea':'Orange sedge','Crystal':'Crystal · clearance','Dark rim':'Basalt rim',Limestone:'Limestone rim',Honey:'Honey deck',Umber:'Umber deck',Ash:'Ash deck',Coal:'Coal deck'}
const kind=name=>palette.Pool.includes(name)?(['Dark rim','Limestone'].includes(name)?'stone':'lining'):
  palette.Architecture.includes(name)?(['Cedar','Charred','Silvered timber','Rustic'].includes(name)?'finish':'boards'):null
const applyValue=name=>name==='Dark rim'?'Basalt':name
const target={stone:'coping',lining:'pool',finish:'pavilion',boards:'decking'}
const icons={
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
  const tools=element(bar,'div','gp-utils')
  const rail=element(mount,'div','gp-rail')
  const mode=element(mount,'div','gp-mode')
  const hint=element(mode,'span','gp-hint')
  const more=element(mode,'div','gp-actions')
  const orbit=button(tools,'Orbit',()=>use(brush==='Orbit'?selected:'Orbit'),'','move')
  const erase=button(tools,'Erase',()=>use('Erase'),'','erase')
  const done=button(tools,'Done',()=>show(false),'gp-dark')
  const fast=button(more,'Check NZ prices',async()=>{
    await prices.refresh()
    tell(prices.message,5100)
  },'gp-fast')
  fast.id='gp-check-now'
  const time=button(more,'Dusk',()=>{const s=getState();update({...s,light:s.light==='Dusk'?'Late sun':'Dusk'})})
  const lens=button(more,'Brush view',()=>selectView(flat?'Plan':group==='Pool'?'Pool':['Architecture','Sizes'].includes(group)?'Garden':'Planting'),'','focus')
  const spread=button(more,'Width · 2',()=>{width=(width+1)%3;refresh()})
  const fill=button(more,'Apply',()=>finish(selected),'gp-dark')
  const macro=button(more,'Look closer',()=>{
    if(scene.close===selected){selectView(scene.current);refresh();return}
    if(!scene.subject(selected))tell('Loading the visitor. Try again in a moment.')
    refresh()
  })
  const flight=button(more,'Take flight',()=>{
    if(!scene.fly(selected))tell('Let the bird settle first, or turn motion on.')
  })
  const range=element(viewport,'div','gp-ink')
  let timer
  function tell(msg,ttl=3800){
    note.textContent=msg
    clearTimeout(timer)
    if(ttl)timer=setTimeout(()=>note.textContent='',ttl)
  }
  canvas.addEventListener('visitor-message',e=>tell(e.detail))
  function use(value){
    if(group==='Sizes'||brush==='Orbit')note.textContent=''
    cancel()
    brush=value
    if(!['Orbit','Erase'].includes(value))selected=value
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
      hint.textContent=from?'Indicative pool only · incl GST · '+nzTime(from.asOf)+' · excludes kit and installation.':
        'Try a 3 m wide fibreglass pool. Replaces lining and shelf. Undo to restore.'
      if(checked&&!from)hint.textContent='Supplier list unavailable. Try the sizes without a price or request an estimate.'
      if(ref&&!from&&!checked)hint.textContent='1.4 m water · no shelf · pool only. Check NZ prices to compare.'
    }
  }
  function paintPalette(name){
    note.textContent=''
    group=name
    rail.replaceChildren()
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
      if(references[choice]){
        const caption=element(b,'span','gp-caption')
        caption.append(b.childNodes[1])
        const rate=element(caption,'small','gp-unit')
        rate.hidden=true
      }
    }
    rail.scrollLeft=0;use(palette[name][0])
  }
  for(const name of Object.keys(palette))button(cats,name,()=>paintPalette(name)).dataset.group=name
  function show(value){
    active=value
    if(active)closeAside()
    legacy('Orbit')
    document.querySelector('main').classList.toggle('gp-open',active)
    paint.setAttribute('aria-expanded',String(active))
    mount.hidden=!active
    paint.lastChild.textContent=active?'Painting':'Material Atelier'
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
    time.hidden=flat;time.textContent=s.light==='Dusk'?'Late sun':'Dusk'
    lens.textContent=group==='Pool'?'Pool view':['Architecture','Sizes'].includes(group)?'Garden view':'Brush view'
    lens.hidden=flat
    spread.hidden=!painting||!!key||bird
    spread.textContent=['Fine','Natural','Wide'][width]
    fill.hidden=!key
    if(key){
      fill.textContent='Apply to '+target[key]
      fill.disabled=s[key]===applyValue(brush)
    }
    const placed=bird&&s.wild.some(p=>p.type===selected)
    macro.hidden=!placed||flat
    flight.hidden=!placed||flat||selected==='Kahukura'||!scene.moving
    macro.textContent=scene.close===selected?'Back to view':'Look closer'
    fill.setAttribute('aria-label',fill.textContent)
    let msg=!painting?'Drag to look around. Choose a brush to paint.':
      brush==='Erase'?'Sweep over planting or visitors to remove them.':
      key?'Brush the '+target[key]+' to change its finish.':
      bird?placed?'Illustrative wildlife · move with a tap, or look closer.':'Tap the planting bed for an illustrative visit.':
      flat?'Draw on open ground inside the dotted boundary.':'Draw across open soil. Lift to keep the stroke.'
    const item=references[brush]
    if(item){
      const entry=prices.book?.entries.find(v=>v.sku===item.sku)
      if(prices.status==='Checked'&&entry?.status==='priced')msg=NZD(entry.cents)+' / '+item.unit+(item.gst?' incl GST':' · GST to check')+' · '+msg
    }
    hint.textContent=msg
    samplePrices(s)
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
  function cancel(){
    if(input){
      if(canvas.hasPointerCapture(input.id))canvas.releasePointerCapture(input.id)
      if(input.hit)scene.tryFinish?.()
      input=null;scene.trail?.();range.replaceChildren()
    }
    cursor.hidden=true
  }
  function sample(e){
    const r=canvas.getBoundingClientRect()
    const x=e.clientX-r.left,y=e.clientY-r.top
    if(x<0||x>r.width||y<0||y>r.height){cursor.hidden=true;return}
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
    const s=getState(),next=pen.result
    if(!pen.count||next===s){
      if(flyers.includes(brush)){tell('Try open ground away from the water and other visitors.');return}
      tell(brush==='Erase'?'No planting or visitor here.':s.items.length>=320?'This garden has 320 marks. Erase some to make room.':flat?'Draw inside the dashed garden boundary, clear of the deck and pool.':'Try Brush view, then draw on open ground away from paving and water.')
      return
    }
    const before=prices.summary
    prices.before(s)
    if(!update(next))return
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
    const final=input;cancel()
    if(final.pen)applyStroke(final.pen)
    else if(final.hit)finish(brush)
    else tell('Choose '+target[kind(brush)]+' in the scene or use Apply.')
  })
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
    if(input&&input.id===e.pointerId){cancel();tell('Stroke cancelled.')}
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&active&&!document.querySelector('dialog[open]')){
      if(input){cancel();tell('Stroke cancelled.')}else show(false)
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
      if(group==='Flora'||group==='Wildlife')selectView(flat?'Plan':'Planting')
    }
  }
  return {start,refresh,keyboard,prices,cancel,openSizes,close(){if(active)show(false)},get active(){return active}}
}

import {sceneStore,playhead,clamp,download,copyLink} from '../shared/decision.mjs'
import {coastal,products,rooms,lights,views,describe,selection,brief,schedule,fit,fitText,limit,pose,sizeText} from '../shared/coastal.mjs'
import {plan} from './fit.mjs'
import {timingReport,campaignBrief} from './trial.mjs'
import {fromFurniture,pack,studioPath} from '../shared/specification.mjs'

const $=id=>document.getElementById(id)
const all=sel=>[...document.querySelectorAll(sel)]
const tap=(id,fn)=>$(id).addEventListener('click',fn)
const text=(id,value)=>{if($(id).textContent!==String(value))$(id).textContent=value}
const pressed=(el,yes)=>el.setAttribute('aria-pressed',String(!!yes))
const visible=(id,yes)=>$(id).hidden=!yes
const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);return b}
const store=sceneStore(coastal)
const isSmall=matchMedia('(max-width:760px),(max-height:480px)')
const query=new URLSearchParams(location.search)
const modes=['share','list','brief','campaign','spaces','film','pair','print']
const desktopPrint=()=>matchMedia('(pointer:fine) and (min-width:1080px) and (min-height:620px)').matches
  &&(!navigator.deviceMemory||navigator.deviceMemory>=4)
let pairTask=null
let pairPending=store.source==='shared'?new URLSearchParams(location.hash.slice(1)).get('compare'):null
let atelierToken=store.source==='shared'?new URLSearchParams(location.hash.slice(1)).get('atelier'):null
const qty=products.map(()=>1),undo=[]
const zero={pan:0,tilt:0,zoom:100}
let s=store.value,room,frameReady=false,attempted=false,showPins=false,timer,lastPoster=-1,pressedView=false
let lastPoint=[],campaign,crop='wide',buildId=0,measured=false,routeDrawn=false
if(store.source!=='shared'&&query.get('mode')==='delivery')s=store.patch({mode:1,progress:0})
if(store.source==='new'&&query.has('product')){
  const id=products.findIndex(p=>p.id===query.get('product'))
  if(id>=0)s=store.patch({selected:id,view:id+1})
}
const started=performance.now(),metric={},renders=[],clips=[]
function mark(name){
  if(metric[name]==null){
    metric[name]=Math.round((performance.now()-started)/100)/10
    performance.mark('assembl-room-'+name)
  }
}
function message(value){
  if($('sheet').open){text('sheetStatus',value);return}
  clearTimeout(timer);text('toast',value);visible('toast',true)
  timer=setTimeout(()=>visible('toast',false),3600)
}
function remember(){undo.push(s);if(undo.length>32)undo.shift()}
function change(patch,keep=true){
  if(keep)remember()
  s=store.patch(patch)
  update()
}
function expand(yes){
  $('panel').classList.toggle('open',yes)
  $('expand').setAttribute('aria-expanded',yes?'true':'false')
  text('handleAction',yes?'Close ↓':s.mode?'Change sizes ↑':'Change finish ↑')
  if(yes)$('details').scrollTop=0
}
const smallOpen=()=>isSmall.matches&&$('panel').classList.contains('open')
function displayMode(yes){document.body.classList.toggle('expanded',yes);$('full').setAttribute('aria-label',yes?'Restore room controls':'Expand the room')}
function home(view=0){return {view,...zero}}
function select(i,inspect=false){
  if(i<0||i>=products.length)return
  const move=inspect||s.view>0&&s.view<7
  change({selected:i,...(move?home(i+1):{})})
  if(inspect){expand(false);mark('inspection')}
  else if(isSmall.matches){displayMode(false);expand(true)}
}
// A single on-demand sheet per piece, with lighting by row and finish by
// column. The other pieces keep the original palette in these renders.
const stills=()=>!frameReady&&document.body.dataset.render==='stills'
const isDetail=state=>state.view>0&&state.view<=products.length
let sampleSheet,sampleRevision=0,sampleKey=''
async function sampleFor(state){
  const i=state.selected
  if(sampleSheet?.i!==i){
    const img=new Image()
    img.src='finish-'+(i+1)+'.webp'
    sampleSheet={i,img,ready:img.decode()}
  }
  const current=sampleSheet,{img}=current
  try{await current.ready}catch(err){if(current===sampleSheet)sampleSheet=null;throw err}
  const tile=document.createElement('canvas'),w=img.naturalWidth/3,h=img.naturalHeight/3
  if(w!==720||h!==504)throw Error('Unexpected sample dimensions')
  tile.width=w;tile.height=h
  tile.getContext('2d').drawImage(img,state['f'+i]*w,state.light*h,w,h,0,0,w,h)
  return tile
}
async function reference(){
  const state=s,i=state.selected,p=products[i],finish=p.options[state['f'+i]][0]
  const active=stills()&&!state.mode&&isDetail(state)
  const key=active?[i,state['f'+i],state.light].join('-'):''
  const label='Sample · '+finish+' · '+lights[state.light]
  if(active)text('quickAdd',state['q'+i]?'Review shortlist':'Add × '+qty[i])
  if(active&&key===sampleKey&&!$('sample').hidden){text('source',label);return}
  const revision=++sampleRevision
  sampleKey=''
  visible('sample',false)
  if(!stills())return
  visible('poster',true)
  if(!active){if(!s.mode)text('source','Room view · original finishes');return}
  text('source','Opening the finish sample…')
  try{
    const tile=await sampleFor(state)
    if(revision!==sampleRevision)return
    const canvas=$('sample')
    canvas.getContext('2d').drawImage(tile,0,0)
    canvas.setAttribute('aria-label',p.name+' in '+finish+', '+lights[state.light].toLowerCase()+' light. Other pieces have their original finishes.')
    canvas.dataset.sample=key
    text('sampleCode',p.id+'  /  '+lights[state.light])
    text('sampleName',p.name)
    const sheet=sampleSheet.img
    all('#alternatives button').forEach((button,j)=>{
      const tile=button.querySelector('canvas')
      tile.getContext('2d').drawImage(sheet,j*720,state.light*504,720,504,0,0,tile.width,tile.height)
      button.lastChild.textContent=p.options[j][0]
      pressed(button,j===state['f'+i])
    })
    sampleKey=key
    visible('sample',true);visible('poster',false)
    text('source',label)
  }catch{
    if(revision===sampleRevision)text('source','Sample unavailable · original room')
  }
}
function styleRoom(){
  const i=s.selected,p=products[i],f=s['f'+i],q=s['q'+i]
  text('number',String(i+1).padStart(2,'0')+' / 06')
  text('product',p.name)
  text('handleName',p.name+' · '+p.options[f][0])
  text('meta',p.id+'  ·  '+p.size)
  text('description',stills()&&(i===2||i===5)?p.detail.split('. ')[0]+'.':p.detail)
  text('kind',p.kind);text('choice',p.options[f][0])
  text('view',views[s.view]+'  ×')
  text('qty',q||qty[i]);text('add',q?'Review shortlist':'Add to shortlist')
  $('less').disabled=(q||qty[i])<=1
  $('more').disabled=(q||qty[i])>=12
  text('inspect',s.view===i+1?'Whole room':'Inspect detail')
  text('reverse',s.view===7?'Room view':'Other side')
  text('utility',i===2?s.rug?'Hide rug':'Show rug':s.lamp?'Lamp off':'Lamp on')
  visible('delivery',i<=1)
  $('delivery').parentElement.hidden=i>1
  visibles()
  all('#pieces button').forEach((b,j)=>{
    pressed(b,j===i)
    b.firstChild.style.backgroundColor=products[j].options[s['f'+j]][1]
  })
  all('#options button').forEach((b,j)=>{
    pressed(b,j===f)
    const [name,colour]=p.options[j]
    b.title=name;b.setAttribute('aria-label',name)
    const chip=b.firstChild
    chip.style.backgroundColor=colour
    const stone=['Travertine009','Marble012','Travertine009'][j]
    const path=i===3?'/architecture/house/materials/'+stone+'-diff.webp':'/shared/design/finishes.webp'
    chip.style.setProperty('--sample',i===5?'none':'url('+path+')')
    chip.style.setProperty('--scale',i===3?'100%':'208%')
  })
  all('[data-light]').forEach(b=>pressed(b,s.light===+b.dataset.light))
  pressed($('markers'),showPins)
  if(!frameReady&&lastPoster!==s.light){
    lastPoster=s.light
    const name=lights[s.light].toLowerCase()
    const img=$('poster').querySelector('img')
    $('poster').querySelector('source').srcset=name+'-tall.webp'
    img.src=name+'.webp'
  }
}
function visibles(){
  for(const k of ['markers','reverse','full'])visible(k,frameReady)
  visible('inspect',frameReady||stills())
  visible('compare',frameReady)
  visible('view',frameReady?s.view>0:stills()&&isDetail(s))
  visible('utility',frameReady&&(s.selected===2||s.selected===5))
  visible('pins',frameReady&&showPins)
  document.querySelector('.zoom').hidden=!frameReady
  $('exports').parentElement.hidden=!frameReady
  $('make').hidden=!frameReady
  const canFilm=frameReady&&!!window.VideoEncoder&&!!window.VideoFrame
  visible('showFilm',canFilm)
  visible('campaignFilm',canFilm)
  visible('openPrint',frameReady&&desktopPrint()&&!s.mode)
  $('room').tabIndex=frameReady?0:-1
  reference()
  if(frameReady){
    text('source','Drawn live in your browser. Not a photograph.')
    text('notice','Example pieces by assembl. Colours vary by screen. Confirm a physical sample before specifying.')
  }
}
function placePins(){
  const used=[]
  for(const [i,b] of all('.pin').entries()){
    const [x,y,inView]=lastPoint[i]??[0,0,false]
    const a=x*$('art').clientWidth,t=y*$('art').clientHeight
    b.hidden=!inView||(!s.rug&&i===2)||a<22||a>$('art').clientWidth-22||t<79||t>$('art').clientHeight-63||
      used.some(([u,v])=>Math.hypot(u-a,v-t)<43)
    if(b.hidden)continue
    used.push([a,t]);pressed(b,s.selected===i)
    b.style.left=(100*x)+'%';b.style.top=(100*y)+'%'
  }
}
// Keep the diagram usable while the model loads. Reparent the same canvas
// and WebGL context, so checking a door cannot create a second room.
function setProjection(){
  const spatial=!!s.mode&&!measured&&!!room&&document.body.dataset.render!=='stills'
  if(spatial&&canvas.parentElement!==$('turnbox')){
    routeDrawn=false
    $('turnbox').append(canvas)
    canvas.setAttribute('aria-label','Delivery model. Drag to orbit or use arrow keys. Home resets the view.')
  }else if(!spatial&&canvas.parentElement!==$('art')){
    $('pins').before(canvas);routeDrawn=false
    canvas.setAttribute('aria-label','3D living room. Drag to look around or use the view controls.')
  }
  const show=spatial&&routeDrawn
  $('draft').classList.toggle('spatial',show)
  visible('turnbox',spatial)
  $('turnbox').style.visibility=show?'visible':'hidden'
  visible('plan',!show)
  visible('projection',!!room&&frameReady)
  text('projection',show?'Measured plan':'3D delivery')
  if(s.mode)text('source',show?'3D path · drag to turn':'Plan · example measurements')
  return spatial
}
tap('projection',()=>{
  measured=!measured
  setProjection();draw()
})
function draw(pathOnly=false){
  const f=pose(s)
  if(!routeDrawn)$('plan').innerHTML=plan(s)
  if(canvas.parentElement===$('turnbox'))room?.request()
  text('progressText',f.label)
  text('step',s.progress+'%')
  $('progress').value=s.progress
  $('progress').setAttribute('aria-valuetext',s.progress+'%, '+f.label)
  text('play',clock.playing?'Pause':s.progress>=100||s.progress>=f.stop?'Replay':'Play')
  if(pathOnly)return
  text('handleName',f.reason)
  text('dims',products[s.item].name+' · '+products[s.item].size)
  setProjection()
  text('verdict',f.reason);$('verdict').classList.toggle('short',!f.ok)
  $('checks').replaceChildren()
  for(const [name,mm] of [['Door width',f.across],['Headroom',f.above],['Quarter turn',f.pivot]]){
    const wrap=document.createElement('div'),term=document.createElement('dt'),val=document.createElement('dd')
    term.textContent=name;val.textContent=sizeText(mm);val.classList.toggle('short',mm<0)
    wrap.append(term,val);$('checks').append(wrap)
  }
  for(const k of ['door','head','turn','clear'])if(document.activeElement!==$(k))$(k).value=s[k]
  all('[data-item]').forEach(b=>pressed(b,+b.dataset.item===s.item))
  text('assumptions',limit)
}
const clock=playhead({get:()=>s.progress,set:p=>{
  const stop=Math.ceil(fit(s).stop)
  s=store.patch({progress:Math.min(p,stop)})
  draw(true)
  // A blocked route must stop at contact, including the turn between ticks.
  if(p>=stop&&stop<100)queueMicrotask(pause)
},done:()=>draw(true),duration:6300})
function pause(){clock.pause();if(s.mode)draw(true)}
function update(){
  const mode=s.mode===1
  const {state:spec,omitted}=fromFurniture(s,atelierToken)
  $('atelierBack').href=studioPath+'#spec='+pack(spec,{hideRates:true})
  text('routeNote','Use these finishes and the shortlist in scheme '+(spec.side?'B':'A')+'. The schedule allows one of each piece. Quantities and the access check stay here.'+
    (omitted.length?' Outside this palette, so the scheme keeps its original finish for '+omitted.join(', ')+'.':''))
  if(mode){sampleRevision++;sampleKey='';visible('sample',false)}
  for(const id of ['draft','timeline','deliveryPanel'])visible(id,mode)
  for(const id of ['art','controls','style'])visible(id,!mode)
  const count=selection(s).reduce((n,p)=>n+p.qty,0)
  text('count',count)
  $('undo').disabled=!undo.length
  setProjection()
  if(mode){
    draw();displayMode(false)
    if(!attempted)boot()
  }
  else{
    styleRoom()
    if(frameReady)room.request()
    else if(!attempted)boot()
  }
  if(!smallOpen())expand(false)
}
function unready(err){
  if(err)console.warn('Coastal House, using reference views',err.message||err)
  if(pairTask)close()
  frameReady=false
  $('room').classList.remove('drawn')
  document.body.dataset.render='stills'
  visible('poster',true);visible('pending',false)
  lastPoster=-1;styleRoom()
  text('notice','Inspect one finish at a time. Other pieces and the whole room use the original palette. Confirm colours against physical samples.')
  setProjection()
  if(s.mode)draw()
  if(pairPending){pairPending=null;message('The room is open. Matched comparisons need 3D graphics.')}
}
async function boot(){
  attempted=true
  if(query.get('view')==='stills'||navigator.connection?.saveData){unready();return}
  try{
    if(!$('room').getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})){unready();return}
    const {createRoom}=await import('./render.mjs?v=sharp1')
    room=await createRoom({canvas:$('room'),get:()=>s,onError:unready,onFrame(points,stats){
      if(!frameReady){
        frameReady=true
        $('room').classList.add('drawn');visible('poster',false);visible('pending',false)
        document.body.dataset.render='webgl'
        mark('first-draw')
        visibles()
        if(pairPending){
          const requested=pairPending
          pairPending=null
          if(!s.mode&&!$('sheet').open)openPair(requested)
        }
      }
      if(stats.delivery){
        if(!routeDrawn){routeDrawn=true;setProjection();mark('delivery-drawn')}
        return
      }
      lastPoint=points
      if(showPins)placePins()
    }})
    if(s.mode&&setProjection())room.request()
  }catch(err){unready(err)}
}

function modal(which,title){
  pause()
  visible('toast',false)
  for(const p of modes)visible(p+'Pane',which===p)
  text('sheetTitle',title);text('sheetStatus','')
  if(!$('sheet').open)$('sheet').showModal()
  $('sheet').scrollTop=0;$('close').focus({preventScroll:true})
}
function close(){
  pairTask?.abort();pairTask=null
  resetFilm();resetPrint();$('sheet').close();$('preview').replaceChildren();campaign=null;buildId++
}
tap('close',close)
$('sheet').addEventListener('cancel',close)
$('sheet').addEventListener('click',ev=>{
  if(ev.target!==$('sheet'))return
  const r=ev.target.getBoundingClientRect()
  if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)close()
})
tap('share',()=>{
  visible('openPrint',frameReady&&desktopPrint()&&!s.mode)
  text('filmName',s.mode?'Make a delivery clip':'Make a product clip')
  visible('url',false)
  $('restore').disabled=!store.read()
  const values=Object.entries(metric).map(([k,v])=>k.replaceAll('-',' ')+' '+v+' s')
  text('milestones','Session only · elapsed from opening the controls. '+values.join(' · ')+'. No activity is sent.')
  modal('share','Save this room')
})
tap('card',async()=>{
  const snapshot=store.token,state=s,url=store.url()
  const flat=!frameReady||(state.mode&&measured)
  $('card').disabled=true
  text('sheetStatus','Preparing the image on this device…')
  try{
    const {card,fromPlan}=await import('../shared/card.mjs')
    if(!$('sheet').open||snapshot!==store.token)return
    const i=state.mode?state.item:state.selected,p=products[i],finish=p.options[state['f'+i]][0]
    let image
    const sample=flat&&!state.mode&&isDetail(state)
    if(!flat)image=room.capture(1200,1200/672)
    else if(state.mode)image=await fromPlan(plan(state))
    else if(sample)image=await sampleFor(state)
    else{
      const still=new Image()
      still.src=lights[state.light].toLowerCase()+'.webp'
      await still.decode();image=still
    }
    const f=fit(state),n=selection(state).reduce((a,x)=>a+x.qty,0)
    await card({
      title:state.mode?'Coastal House · Furniture access':'Coastal House',
      section:state.mode?'TIME STUDIES   01 / 05':'LIVING ROOM   /   EXAMPLE',
      subtitle:state.mode?p.name+' · '+f.reason:flat&&!sample?'Reference room · '+lights[state.light]+' light':p.name+' · '+finish+' · '+lights[state.light]+' light',
      filename:state.mode?'room-fit':'coastal-house',image,url,bg:'#f5f0ea',
      metrics:state.mode?[[sizeText(f.across),'Door width'],[sizeText(f.above),'Headroom'],[sizeText(f.pivot),'Square turn']]:
        [[p.id+'-'+(state['f'+i]+1),'Option'],[finish,'Finish'],[String(n),'Shortlisted units']],
      caution:state.mode?'Example · '+state.door+' × '+state.head+' mm opening, '+state.turn+' mm square and '+state.clear+' mm per edge. Check the full route with your supplier.':
        (sample?'Sample only. Other pieces use original finishes. ':flat?'Reference image with original finishes. ':'')+'Illustrative pieces by assembl. Confirm colours, materials and dimensions against a physical sample.'
    })
    text('sheetStatus','Decision card prepared on this device.')
  }catch(e){text('sheetStatus','Image unavailable here. Copy the link to keep the decision.')}
  finally{$('card').disabled=false}
})
tap('save',()=>{
  if(store.save()){message('Saved on this device.');$('restore').disabled=false;mark('saved')}
  else message('Storage is off. Copy the link to keep your room.')
})
tap('copy',async()=>{
  const ok=await copyLink(store.url(),$('url'))
  message(ok?'Room link copied.':'Select and copy the link above.')
  if(ok)mark('copied')
})
tap('restore',()=>{const old=store.read();if(old){change(old);close();expand(false);message('Saved room restored')}})
tap('spaces',()=>modal('spaces','Around the house'))
for(const [name,path] of rooms.slice(1)){
  const a=document.createElement('a')
  a.className='row arrow';a.textContent=name;a.href=path
  a.append(Object.assign(document.createElement('span'),{textContent:'↗'}))
  $('otherRooms').append(a)
}
function list(){
  const selected=selection(s)
  text('overview',selected.length?describe(s):'Your list is empty. Choose a finish, set a quantity and add your first piece.')
  text('fitSummary',s.mode||s.progress?fitText(s):'')
  $('lines').replaceChildren()
  for(const {id,name,finish,qty:count,option} of selected){
    const i=products.findIndex(p=>p.id===id)
    const div=document.createElement('div'),dot=document.createElement('span')
    dot.className='dot';dot.style.backgroundColor=products[i].options[s['f'+i]][1]
    const pick=button(name,()=>{close();change({mode:0,selected:i,...home()});expand(true)})
    pick.className='lineItem'
    const details=document.createElement('small')
    details.textContent=finish+' · '+option
    pick.append(details)
    const adjust=delta=>{change({['q'+i]:count+delta});list()}
    const remove=button(count===1?'×':'−',()=>adjust(-1)),more=button('+',()=>adjust(1))
    remove.setAttribute('aria-label',(count===1?'Remove ':'Decrease ')+name)
    more.setAttribute('aria-label','Increase '+name);more.disabled=count>=12
    const control=document.createElement('div');control.className='counter'
    control.append(remove,Object.assign(document.createElement('output'),{textContent:count}),more)
    div.append(dot,pick,control);$('lines').append(div)
  }
  $('draftBtn').disabled=$('csv').disabled=!selected.length
  modal('list','Your shortlist')
}
for(const id of ['list','openList','editList'])tap(id,list)
tap('continue',close)
function setQty(d){
  const i=s.selected,q=s['q'+i]
  if(q)change({['q'+i]:clamp(q+d,1,12)})
  else{qty[i]=clamp(qty[i]+d,1,12);styleRoom()}
}
tap('less',()=>setQty(-1));tap('more',()=>setQty(1))
tap('add',()=>{
  const i=s.selected
  if(s['q'+i]){list();return}
  change({['q'+i]:qty[i]})
  mark('shortlisted')
  message(qty[i]+' × '+products[i].name+' added')
})
const asFile=(content,name,type='text/plain')=>download(new Blob([content],{type:type+';charset=utf-8'}),name)
tap('csv',()=>{asFile(schedule(s,store.url()),'coastal-house-products.csv','text/csv');mark('schedule')})
function makeBrief(){
  const notes=$('notes').value.trim()
  $('brief').value=brief(s,store.url())+(notes?'\n\n'+notes:'')
}
$('notes').addEventListener('input',makeBrief)
tap('draftBtn',()=>{
  if(!selection(s).length)return
  makeBrief();mark('prepared-brief')
  $('agency').href=store.url('https://www.assembl.co.nz/')
  modal('brief','Supplier enquiry')
})
tap('copyBrief',async()=>{
  const ok=await copyLink($('brief').value,$('brief'))
  if(ok)mark('copied-brief')
  message(ok?'Draft copied. Nothing sent.':'Select and copy the draft above.')
})
tap('exportBrief',()=>{asFile($('brief').value,'coastal-house-enquiry.txt');mark('saved-brief')})

async function prepareArt(){
  const revision=++buildId,begin=performance.now()
  $('saveImage').disabled=$('campaignBrief').disabled=$('caption').disabled=$('still').disabled=true
  text('exportInfo','Preparing the artwork…')
  all('[data-crop]').forEach(b=>pressed(b,b.dataset.crop===crop))
  try{
    const [{artwork}]=await Promise.all([import('./artwork.mjs'),room.prepare([s])])
    if(revision!==buildId)return
    const file=await artwork(room,s,store.url(),crop,$('hires').checked)
    if(revision!==buildId)return
    campaign={...file,direction:campaignBrief(s)}
    $('preview').replaceChildren(campaign.canvas)
    text('exportInfo',campaign.canvas.width+' × '+campaign.canvas.height+' px · '+products[s.selected].name+' · '+lights[s.light])
    $('saveImage').disabled=$('campaignBrief').disabled=$('caption').disabled=$('still').disabled=false
    renders.push((performance.now()-begin)/1000)
    mark('artwork-ready')
  }catch(e){text('exportInfo','This device couldn’t render the artwork. Try the smaller size.');console.warn(e)}
}
function openArt(){
  if(!frameReady)return
  if(s.mode||s.view!==s.selected+1||s.selected===2&&!s.rug){
    change({mode:0,...home(s.selected+1),...(s.selected===2?{rug:1}:{})})
  }
  modal('campaign','Campaign artwork')
  requestAnimationFrame(()=>prepareArt())
}
for(const id of ['exports','make'])tap(id,openArt)
all('[data-crop]').forEach(b=>b.onclick=()=>{crop=b.dataset.crop;prepareArt()})
$('hires').onchange=prepareArt
function savePicture(canvas,name){
  canvas.toBlob(file=>{
    if(!file){message('Image unavailable. Try a smaller size.');return}
    download(file,name+'.jpg');mark('image-saved')
  },'image/jpeg',.95)
}
tap('saveImage',()=>savePicture(campaign.canvas,campaign.name))
tap('still',()=>savePicture(campaign.img,campaign.name+'-room'))
async function openPair(value){
  if(!frameReady||s.mode||job)return
  pairTask?.abort()
  const controller=new AbortController(),state=s,url=store.url()
  pairTask=controller
  const {signal}=controller
  try{
    const {readPair,compareRoom}=await import('./pairs.mjs')
    if(signal.aborted||state!==s||$('sheet').open)return
    const initial=readPair(value)
    if(value&&!initial){message('That comparison could not be read.');return}
    modal('pair','Compare this view')
    compareRoom({state,room,url,initial,signal,copy:copyLink,save:savePicture,
      notice:value=>text('sheetStatus',value),
      choose:next=>{close();change(next);expand(false);mark('comparison-applied')}
    })
    mark('compared')
  }catch{
    if(!signal.aborted){close();message('Couldn’t open the comparison. Try another finish.')}
  }
}
tap('compare',()=>openPair(null))
tap('caption',()=>{asFile(campaign.copy,campaign.name+'-caption.txt');mark('caption-saved')})
tap('campaignBrief',()=>{asFile(campaign.direction,campaign.name+'-brief.txt');mark('copy-brief-saved')})
let stillURL=''
function resetPrint(){
  if(stillURL)URL.revokeObjectURL(stillURL)
  stillURL=''
  $('savePrint').removeAttribute('href')
  visible('savePrint',false)
  $('printProgress').value=0
}
function printBusy(busy){
  $('sheet').classList.toggle('recording',busy)
  visible('startPrint',!busy)
  visible('stopPrint',busy)
  visible('printProgress',busy)
}
tap('openPrint',()=>{
  if(!frameReady||s.mode||job)return
  resetPrint();printBusy(false)
  text('printView',views[s.view]+' · '+lights[s.light]+' light')
  modal('print','Print-size still')
})
tap('stopPrint',()=>job?.abort())
tap('savePrint',()=>mark('print-saved'))
tap('startPrint',async()=>{
  if(job||!frameReady||s.mode)return
  resetPrint()
  const state=s,controller=new AbortController(),start=performance.now()
  const {signal}=controller
  job=controller
  printBusy(true)
  text('sheetStatus','Loading the chosen finishes…')
  const progress=(n,total)=>{
    $('printProgress').max=total
    $('printProgress').value=n
    text('sheetStatus',n===total?'Preparing the JPEG…':'Rendering section '+n+' of '+total)
  }
  try{
    const {printStill}=await import('./print.mjs')
    const file=await printStill({state,room,signal,progress})
    if(signal.aborted)return
    stillURL=URL.createObjectURL(file)
    $('savePrint').href=stillURL
    $('savePrint').download='coastal-house-'+lights[state.light].toLowerCase()+'-view-'+state.view+'-7680.jpg'
    visible('savePrint',true);mark('print-ready')
    text('sheetStatus','JPEG · '+(file.size/1000000).toFixed(1)+' MB · made in '+Math.round((performance.now()-start)/1000)+' s')
  }catch{
    if($('sheet').open&&!$('printPane').hidden)text('sheetStatus',signal.aborted?'Stopped. The scene is unchanged.':'Couldn’t finish the large file. Try a clean still in Campaign artwork.')
  }finally{
    printBusy(false);job=null
  }
})
let job=null,filmURL=''
function resetFilm(){
  job?.abort()
  const video=$('filmPreview')
  if(filmURL){
    video.pause();video.removeAttribute('src');video.load()
    $('filmDownload').removeAttribute('href')
    URL.revokeObjectURL(filmURL);filmURL=''
  }
  visible('filmPreview',false);visible('filmDownload',false)
  $('filmProgress').value=0
}
function running(busy){
  $('sheet').classList.toggle('recording',busy)
  visible('filmStart',!busy)
  visible('filmStop',busy)
  visible('filmProgress',busy)
  $('filmHD').disabled=busy
}
function openFilm(){
  if(!frameReady||job)return
  resetFilm()
  const i=s.mode?s.item:s.selected,item=products[i]
  if(!s.mode&&i===2&&!s.rug)change({rug:1})
  text('filmTitle',item.name+' · '+item.options[s['f'+i]][0]+' · '+lights[s.light]+' light')
  text('filmIntro',s.mode?'Seven seconds. The piece stops at the first obstruction. A clear path ends with a view in the room. Confirm the actual route with your supplier.':
    'Six seconds. Move from the inlet view to the selected piece and finish. Includes an example label and product code.')
  text('filmStart','Prepare MP4')
  running(false)
  modal('film',s.mode?'Delivery clip':'Product clip')
}
tap('showFilm',openFilm);tap('campaignFilm',openFilm)
tap('filmStop',()=>job?.abort())
document.addEventListener('visibilitychange',()=>{if(document.hidden)job?.abort()})
tap('filmDownload',()=>mark('clip-saved'))
tap('filmStart',async()=>{
  if(job||!frameReady)return
  resetFilm()
  const state=s,controller=new AbortController(),start=performance.now()
  job=controller
  const {signal}=controller
  const progress=(done,total)=>{
    $('filmProgress').max=total
    $('filmProgress').value=done
    // Update the live region in tenths. The progress bar tracks every frame.
    text('sheetStatus','Rendering on this device · '+10*Math.floor(10*done/total)+'%')
  }
  running(true);text('sheetStatus','Preparing the camera…')
  try{
    const {makeFilm}=await import('./film.mjs')
    const result=await makeFilm({state,room,signal,large:$('filmHD').checked,progress})
    if(signal.aborted)return
    filmURL=URL.createObjectURL(result.blob)
    $('filmPreview').src=filmURL
    $('filmDownload').href=filmURL
    $('filmDownload').download=result.file
    visible('filmPreview',true);visible('filmDownload',true)
    text('filmStart','Make again')
    const secs=(performance.now()-start)/1000
    clips.push(secs);mark('clip-ready')
    text('sheetStatus',result.seconds+' s · '+result.width+' × '+result.height+' · 24 fps · made in '+Math.round(secs)+' s')
  }catch(err){
    if($('sheet').open&&!$('filmPane').hidden)text('sheetStatus',signal.aborted?'Stopped. The scene is unchanged.':'MP4 export is unavailable on this device. Download the decision card instead.')
  }finally{
    running(false)
    job=null
  }
})
tap('trial',()=>{
  const report=timingReport(s,document.body.dataset.render,metric,renders,clips)
  asFile(JSON.stringify(report,null,2)+'\n','coastal-house-session.json','application/json')
})

for(const [i,p] of products.entries()){
  const b=button(p.name.split(' ')[1].replace(/^./,v=>v.toUpperCase()),()=>select(i))
  b.setAttribute('aria-label',p.name)
  const dot=document.createElement('i');dot.className='dot';b.prepend(dot)
  $('pieces').append(b)
  const pin=button('',()=>select(i,true))
  pin.className='pin'
  pin.setAttribute('aria-label','Inspect '+p.name)
  pin.append(Object.assign(document.createElement('span'),{textContent:i+1}))
  $('pins').append(pin)
}
for(let j=0;j<3;j++){
  const b=button('',()=>{
    const i=s.selected
    change({['f'+i]:j,...(i===2?{rug:1}:{}),...(stills()?home(i+1):{})})
    mark('finish')
    if(isSmall.matches)expand(false)
  })
  b.append(document.createElement('span'));$('options').append(b)
  const thumb=button('',()=>b.click())
  const detail=document.createElement('canvas')
  detail.width=240;detail.height=168;detail.setAttribute('aria-hidden','true')
  thumb.append(detail,document.createElement('span'));$('alternatives').append(thumb)
}
tap('quickAdd',()=>$('add').click())
all('[data-light]').forEach(b=>b.addEventListener('click',()=>{change({light:+b.dataset.light});mark('light')}))
tap('expand',()=>expand(!smallOpen()))
tap('previous',()=>select((s.selected+products.length-1)%products.length))
tap('next',()=>select((s.selected+1)%products.length))
tap('inspect',()=>{if(s.view===s.selected+1){change(home());expand(false)}else select(s.selected,true)})
tap('reverse',()=>change(home(s.view===7?0:7)))
tap('view',()=>change(home()))
tap('markers',()=>{showPins=!showPins;styleRoom();placePins()})
tap('full',()=>displayMode(!document.body.classList.contains('expanded')))
tap('utility',()=>{
  change(s.selected===2?{rug:1-s.rug}:{lamp:1-s.lamp})
  expand(false)
})
tap('resetCamera',()=>change(home()))
function zoom(d){change({zoom:clamp(s.zoom+d,80,200)})}
tap('in',()=>zoom(15));tap('out',()=>zoom(-15))
const canvas=$('room')
let down
canvas.addEventListener('pointerdown',e=>{
  if(!frameReady||e.button!==0||!e.isPrimary)return
  if(smallOpen()){expand(false);return}
  canvas.setPointerCapture(e.pointerId)
  down={id:e.pointerId,x:e.clientX,y:e.clientY,pan:s.pan,tilt:s.tilt,moved:false}
})
canvas.addEventListener('pointermove',e=>{
  if(!down||down.id!==e.pointerId)return
  const x=e.clientX-down.x,y=e.clientY-down.y
  if(s.mode){
    room?.orbit(-x*125/canvas.clientWidth,y*75/canvas.clientHeight)
    down.x=e.clientX;down.y=e.clientY;down.moved=true
    return
  }
  if(!down.moved){
    if(Math.hypot(x,y)<5)return
    down.moved=true;remember()
  }
  change({pan:clamp(down.pan-Math.round(100*x/canvas.clientWidth),-48,48),
    tilt:clamp(down.tilt+Math.round(74*y/canvas.clientHeight),-28,28)},false)
})
canvas.addEventListener('pointerup',e=>{
  if(!down||down.id!==e.pointerId)return
  if(!down.moved&&!s.mode){
    const i=room.pick(e.clientX,e.clientY)
    if(i>=0)select(i)
  }
  down=null
})
canvas.addEventListener('lostpointercapture',()=>{down=null})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();unready()})
canvas.addEventListener('webglcontextrestored',()=>room?.request())
canvas.addEventListener('keydown',e=>{
  if(s.mode){
    const dir={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,8],ArrowDown:[0,-8]}[e.key]
    if(dir){e.preventDefault();room?.orbit(...dir)}
    if(e.key==='Home'){e.preventDefault();room?.centre()}
    return
  }
  const changes={ArrowLeft:{pan:clamp(s.pan-4,-48,48)},ArrowRight:{pan:clamp(s.pan+4,-48,48)},
    ArrowUp:{tilt:clamp(s.tilt+4,-28,28)},ArrowDown:{tilt:clamp(s.tilt-4,-28,28)},Home:home()}
  if(changes[e.key]){e.preventDefault();change(changes[e.key])}
  if(['+','='].includes(e.key))zoom(10)
  if(e.key==='-')zoom(-10)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('sheet').open){expand(false);displayMode(false);pause()}
})
isSmall.addEventListener('change',()=>expand(false))
function openPath(){
  measured=false;room?.centre()
  change({mode:1,item:s.selected<=1?s.selected:s.item,progress:0})
  $('details').scrollTop=0;expand(false);mark('delivery')
}
for(const id of ['delivery','route'])tap(id,openPath)
function closePath(){
  pause();change({mode:0,selected:s.item,...home()});expand(false)
}
tap('back',closePath);tap('toRoom',closePath)
for(const [id,name] of [['door','Clear width'],['head','Clear height'],['turn','Square turn'],['clear','Each edge']]){
  const label=document.createElement('label'),input=document.createElement('input')
  const [min,max]=coastal.spec[id]
  Object.assign(input,{type:'number',id,min,max,step:1,inputMode:'numeric',required:true})
  input.addEventListener('input',()=>{
    if(!input.validity.valid)return
    pause();change({[id]:input.valueAsNumber,progress:0})
  })
  input.addEventListener('blur',()=>{
    if(!input.validity.valid){input.value=s[id];message('Enter '+min+'–'+max+' mm. The previous size is still in use.')}
  })
  label.append(Object.assign(document.createElement('span'),{textContent:name}),input,Object.assign(document.createElement('small'),{textContent:'mm'}))
  $('dimensions').append(label)
}
all('[data-item]').forEach(b=>b.onclick=()=>{
  pause();change({item:+b.dataset.item,selected:+b.dataset.item,progress:0})
})
tap('play',()=>{
  if(clock.playing){pause();return}
  if(s.progress>=fit(s).stop)s=store.patch({progress:0})
  clock.play();draw(true);mark('path-played')
})
$('progress').addEventListener('input',e=>{
  const next=+e.target.value
  pause();s=store.patch({progress:Math.min(next,Math.ceil(fit(s).stop))});draw(true)
})
tap('undo',()=>{if(undo.length){pause();change(undo.pop(),false)}})
tap('start',()=>{pause();qty.fill(1);change(coastal.make());expand(false)})
window.addEventListener('hashchange',()=>{
  const token=new URLSearchParams(location.hash.slice(1)).get('decision')
  if(!token)return
  const next=coastal.unpack(token)
  if(next){
    const requested=new URLSearchParams(location.hash.slice(1)).get('compare')
    atelierToken=new URLSearchParams(location.hash.slice(1)).get('atelier')
    pause();close();change(next);expand(false)
    if(requested&&!s.mode){
      if(frameReady)openPair(requested)
      else if(!stills())pairPending=requested
      else message('The room is open. Matched comparisons need 3D graphics.')
    }
  }
  else message('That room link could not be read.')
})
update()
document.body.dataset.ready='true'
mark('controls')
if(store.source==='invalid')message('This link could not be read. Showing the original room.')
if(store.source==='shared')message('Shared room opened')
if(store.source==='saved')message('Your saved room')

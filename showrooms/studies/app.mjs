import {sceneStore,playhead,copyLink,download} from '../shared/decision.mjs'
import {studies,selection,brief} from './cases.mjs'
import {draw} from './plans.mjs'
import {agencyPath} from '../shared/journeys.mjs'

const $=id=>document.getElementById(id),one=selector=>document.querySelector(selector)
const put=(node,value)=>{if(node.textContent!==String(value))node.textContent=value}
const write=(id,value)=>put($(id),value)
const tap=(id,callback)=>$(id).addEventListener('click',callback)
const press=(el,active)=>el.setAttribute('aria-pressed',String(!!active))
const create=(parent,type,value,cls)=>{
  const node=document.createElement(type)
  if(cls)node.className=cls
  if(value!=null)put(node,value)
  parent.append(node)
  return node
}
const page=new URL(location.href)
const study=selection(page.searchParams.get('scene'))
const id=Object.keys(studies).find(k=>studies[k]===study)
let store=sceneStore(study.codec)
const link=()=>store.url(location.pathname+'?scene='+id)
const controls=[]
const modal=one('dialog'),panel=one('aside'),canvas=one('canvas')
const draught=$('drawing')
let data,view,manualPlan=page.searchParams.get('view')==='plan',failure='',messageTimer
function toast(message){
  write('toast',message);$('toast').hidden=false
  clearTimeout(messageTimer)
  messageTimer=setTimeout(()=>$('toast').hidden=true,4600)
}
const player=playhead({get:()=>store.value.t,set:t=>change({t},false),done:()=>write('play',store.value.t===100?'Replay':'Play'),duration:study.duration})
function pause(){
  player.pause()
  write('play',store.value.t===100?'Replay':'Play')
}
function change(delta,user=true){
  if(user)pause()
  store.patch(delta)
  render()
}
function field(parent,x){
  if(x.fields){
    const group=create(parent,'details')
    create(group,'summary',x.title)
    x.fields.forEach(f=>field(group,f))
    return
  }
  const root=create(parent,'div'),key=x.key
  const label=create(root,x.labels?'div':'label',x.title,'title')
  label.id='title-'+key
  if(x.labels){
    const buttons=create(root,'div',null,'flex')
    buttons.setAttribute('role','group')
    buttons.setAttribute('aria-labelledby',label.id)
    const choices=x.labels.map((name,i)=>{
      const btn=create(buttons,'button')
      if(x.colours)create(btn,'i').style.background=x.colours[i]
      btn.append(name)
      btn.addEventListener('click',()=>change({[key]:i}))
      return btn
    })
    controls.push(s=>choices.forEach((b,i)=>press(b,s[key]===i)))
  }else{
    const readout=create(label,'output')
    const [min,max]=study.codec.spec[key]
    const input=create(root,'input')
    input.id=key;input.type='range';input.min=min;input.max=max;input.step=x.step
    label.htmlFor=key
    input.setAttribute('aria-label',x.title)
    input.addEventListener('input',()=>change({[key]:Number(input.value)}))
    controls.push(s=>{
      input.value=s[key];put(readout,x.format(s[key]))
      input.setAttribute('aria-valuetext',x.format(s[key]))
    })
  }
  if(x.hint)create(root,'p',x.hint,'fine')
}
function planMode(plan){
  manualPlan=plan
  visual()
}
function visual(){
  const flat=!view||manualPlan
  const s=store.value
  canvas.hidden=flat;draught.hidden=!flat;$('lens').hidden=flat
  $('scene').hidden=!view;press($('scene'),!flat);press($('plan'),flat)
  if(flat){
    draught.innerHTML=draw(id,s,data)
    draught.setAttribute('aria-label',study.title+'. '+data.headline+'. '+data.notes[0])
  }else{
    try{view.update(s,data)}
    catch(err){unavailable('3D paused · interactive plan',err);return}
  }
  write('status',failure||(!view?'assembling 3D · try the plan':flat?'Plan · illustrative':id==='berth'?'Schematic · no navigation':'Illustrative · drag to turn'))
  $('art').classList.toggle('closeup',id==='berth'&&!flat&&(s.t<19||s.t>91))
  document.documentElement.dataset.view=flat?'plan':'scene'
}
function unavailable(reason,error){
  if(error)console.warn('Time study',String(error))
  failure=reason
  view?.dispose();view=null
  visual()
}
const measures=[0,1,2].map(()=>{
  const box=create($('metrics'),'div')
  return [create(box,'strong'),create(box,'small')]
})
const outcome=$('outcome')
function describe(d,s){
  outcome.replaceChildren()
  const para=value=>create(outcome,'p',value)
  switch(id){
    case 'seasons':para(d.notes[0]);para(d.notes[1]);break
    case 'berth':para(d.notes[2]);para('Under way so far · '+Math.round(d.litres*d.progress)+' L. '+s.leg+' nm each way at '+s.speed+' kn and '+s.burn+' L/h.');break
    case 'build':para(d.notes[1]);para(d.notes[2]);break
    case 'stay':para(d.action);para('Saturday afternoon · '+d.afternoon+'.');para(d.notes[1]);break
  }
}
function render(){
  const s=store.value
  data=study.read(s)
  $('time').value=s.t;$('time').setAttribute('aria-valuetext',data.headline)
  write('headline',data.headline)
  write('moment',Object.keys(study.preset).every(k=>study.preset[k]===s[k])?study.alternative:study.moment)
  if(!player.playing)write('play',s.t===100?'Replay':'Play')
  for(const fn of controls)fn(s)
  data.metrics.forEach((pair,i)=>pair.forEach((v,j)=>put(measures[i][j],v)))
  describe(data,s);visual()
}
function show(part,title){
  pause()
  write('sheetTitle',title);write('sheetStatus','')
  for(const key of ['list','method','decision'])$(key).hidden=key!==part
  modal.showModal();modal.scrollTop=0
}
function decision(){
  write('context',data.headline)
  $('text').value=brief(study,store.value,data,link())
  $('agency').href=agencyPath(id,'',store.token)
  $('manual').hidden=true;$('restart').hidden=!store.read()
  show('decision',id==='stay'?'Weekend itinerary':'Review decision')
}
function toggle(open){
  panel.classList.toggle('open',open)
  $('expand').setAttribute('aria-expanded',String(open))
  put(one('#expand strong'),open?'Close ↓':'Change options ↑')
}
put(one('h1'),study.title)
document.title=study.title+' · Time studies | assembl lab'
write('count',study.id+' / 05 · Example')
write('question',study.question);write('intro',study.intro)
write('caution',study.caution)
put(one('#expand span'),id==='berth'?'Tender & fuel':id==='build'?'Gate & access':id==='stay'?'Plan your stay':'Light & canopy')
$('time').setAttribute('aria-label',study.timeline)
for(const text of study.ticks)create($('ticks'),'span',text)
for(const x of study.fields)field($('options'),x)
const methodology=create($('details'),'button','Data and assumptions','text')
methodology.addEventListener('click',()=>show('method','Data and assumptions'))
$('details').insertBefore(methodology,$('further'))
$('further').href=study.further[0];write('further',study.further[1]+' ↗')
for(const [title,body] of study.method){create($('method'),'h3',title);create($('method'),'p',body)}
for(const [href,label] of study.sources||[]){const a=create($('method'),'a',label+' ↗');a.href=href;a.target='_blank';a.rel='noopener'}
one('#list a[href="?scene='+id+'"]').setAttribute('aria-current','page')
tap('play',()=>{
  if(player.playing){pause();return}
  toggle(false)
  player.play()
  write('play','Pause')
})
$('time').addEventListener('input',e=>change({t:+e.target.value}))
tap('moment',()=>change($('moment').textContent===study.moment?study.preset:study.compare))
tap('expand',()=>toggle(!panel.classList.contains('open')))
tap('reset',()=>{view?.reset();change(study.codec.make());toast('Example reset. Your saved decision is unchanged.')})
tap('plan',()=>planMode(true));tap('scene',()=>planMode(false))
tap('series',()=>show('list','Time studies'))
tap('sources',()=>show('method','Data and assumptions'))
tap('save',decision);tap('brief',decision)
tap('close',()=>modal.close())
tap('keep',()=>{
  const ok=store.save()
  write('sheetStatus',ok?'Saved in this browser.':'Storage unavailable. Copy the link instead.')
  $('restart').hidden=!ok
})
tap('restart',()=>{const local=store.read();if(local){modal.close();change(local);toggle(false);toast('Saved decision restored.')}})
tap('copy',async()=>write('sheetStatus',await copyLink(link(),$('manual'))?'Decision link copied.':'Select and copy the link above.'))
tap('card',async()=>{
  const snapshot=store.token,detail=data,url=link(),state=store.value
  const flat=manualPlan||!view
  $('card').disabled=true
  write('sheetStatus','Preparing the image on this device…')
  try{
    const {card,fromPlan}=await import('../shared/card.mjs')
    if(!modal.open||snapshot!==store.token)return
    const image=flat?await fromPlan(draw(id,state,detail)):view.capture()
    await card({title:study.title,section:'TIME STUDIES   '+study.id+' / 05',subtitle:detail.headline,
      metrics:detail.metrics,caution:study.caution,filename:id,image,url})
    write('sheetStatus','Decision card prepared. The code reopens this example.')
  }catch(e){
    write('sheetStatus','Image unavailable here. Copy the link or download the brief.')
  }finally{$('card').disabled=false}
})
tap('export',()=>{
  download(new Blob([$('text').value],{type:'text/plain;charset=utf-8'}),'assembl-'+id+'-decision.txt')
  write('sheetStatus','Brief prepared on this device.')
})
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!modal.open)toggle(false)})
$('art').addEventListener('pointerdown',()=>toggle(false))
window.addEventListener('hashchange',()=>{
  if(!new URLSearchParams(location.hash.slice(1)).has('decision'))return
  const next=sceneStore(study.codec)
  if(next.source!=='shared'){toast('The link is incomplete. Your current settings are unchanged.');return}
  pause()
  store=next
  if(modal.open)modal.close()
  toggle(false);view?.reset()
  render()
  toast('Shared decision opened. Your local save is unchanged.')
})
if(store.source==='invalid')toast('That link was incomplete. Showing the original example.')
if(store.source==='shared')toast('Shared decision opened. Your own saved example is unchanged.')
if(store.source==='saved')toast('Opened your saved decision.')
render()
document.documentElement.dataset.ready='true'
performance.mark('assembl-study-usable')
try{
  const {create}=await import('./render.mjs')
  view=create(canvas,$('lens'),id,()=>unavailable('3D paused · interactive plan'))
  visual()
  if(view)performance.mark('assembl-study-3d')
}catch(err){unavailable('Interactive plan · 3D unavailable',err)}

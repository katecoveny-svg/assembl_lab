import {collect,compare,report} from './evidence.mjs'
const panel=document.getElementById('review')
function node(parent,tag,label=''){
  const n=document.createElement(tag)
  n.textContent=label
  parent.append(n)
  return n
}
function action(parent,name,fn){
  const b=node(parent,'button',name)
  b.type='button'
  b.onclick=fn
  return b
}
function field(parent,name,options){
  const label=node(parent,'label',name)
  const n=node(label,options?'select':'input')
  if(options)for(const v of options)n.add(new Option(v))
  return n
}

// Work only with the current scene. Never read a prior upload from storage.
function locate(app,object){
  const camera=app.camera,c=app.controls
  object.updateWorldMatrix(true,true)
  const lo=camera.position.clone().setScalar(Infinity),hi=lo.clone().setScalar(-Infinity)
  object.traverse(child=>{
    const g=child.geometry
    if(!g||child.isInstancedMesh)return
    if(!g.boundingBox)g.computeBoundingBox()
    const bounds=g.boundingBox.clone().applyMatrix4(child.matrixWorld)
    lo.min(bounds.min)
    hi.max(bounds.max)
  })
  const diagonal=hi.distanceTo(lo)
  if(!Number.isFinite(diagonal))return false
  const centre=lo.lerp(hi,.5)
  const offset=camera.position.clone().sub(c.target)
  offset.setLength(Math.max(2,diagonal*1.35/Math.min(1,camera.aspect)))
  camera.position.copy(centre).add(offset)
  c.target.copy(centre)
  c.update()
  return true
}
let current,study,imported=false
// A later file drop never inherits the example's finish setting.
addEventListener('drop',()=>{imported=true},true)
addEventListener('change',e=>{if(e.target.type==='file')imported=true},true)
function finishes(app,built,slot,example){
  const control=field(slot,'Surface finish',['Original','Illustrative'])
  const note=node(slot,'p','Compare material reflections and texture. Geometry and source labels stay the same.')
  let preparing=false
  function currentModel(){return current===built&&app.built===built&&slot.isConnected}
  async function change(){
    if(!currentModel()||preparing)return
    // Dropped plans stay untouched. Do not allocate cloned materials or
    // procedural maps until the visitor selects an illustrative finish.
    if(!study&&control.value==='Illustrative'){
      preparing=true
      try{
        const [{aq:CanvasTexture},{finishStudy,reliefMap}]=await Promise.all([
          import('../assets/twin-AVUBZyAj.js'),import('./finishes.mjs?v=grain3')
        ])
        if(!currentModel()||control.value!=='Illustrative')return
        study=finishStudy(app.modelRoot,kind=>reliefMap(CanvasTexture,kind,app.lowTier||app.phone))
        if(!study.count){
          note.textContent='No compatible surfaces in this model. Original materials shown.'
          control.value='Original';control.disabled=true
          return
        }
      }catch{
        if(currentModel()){control.value='Original';note.textContent='Original materials shown. Try the finish again.'}
        return
      }finally{preparing=false}
    }
    study?.show(control.value==='Illustrative')
    app.controls?.dispatchEvent?.({type:'change'})
  }
  control.onchange=change
  if(example&&!imported){control.value='Illustrative';change()}
}
function mount(app){
  const params=new URLSearchParams(location.search)
  const example=!current&&window===window.top&&!location.hash&&params.get('example')==='1'&&
    [...params.keys()].every(k=>['example','hero','tier','q','webgl','still'].includes(k))
  study?.dispose()
  study=null
  const rows=collect(app.modelRoot)
  current=app.built
  panel.replaceChildren()
  if(!rows.length){node(panel,'p','This model has no labelled parts to review.');return}
  document.getElementById('truth').hidden=false
  node(panel,'h3','Check the model')
  const slot=node(panel,'div')
  finishes(app,current,slot,example)
  const progress=node(panel,'p')
  progress.setAttribute('aria-live','polite')
  const scale=node(panel,'details')
  node(scale,'summary','1 · Compare a known length')
  node(scale,'p','Use the same two points on the drawing and model. Enter both in millimetres.')
  const inputs=['Drawing · mm','Model · mm'].map(label=>{
    const f=field(scale,label)
    f.type='number'
    f.min='.01'
    f.step='any'
    return f
  })
  const result=node(scale,'output')
  let comparison=null
  for(const f of inputs)f.oninput=()=>{
    comparison=compare(...inputs.map(i=>i.valueAsNumber))
    result.textContent=comparison?'Model minus drawing '+Number(comparison.difference.toFixed(3))+' mm. Drawing / model '+comparison.ratio.toFixed(5)+'. Geometry unchanged.':'Enter two positive lengths.'
    count()
  }
  const inspect=node(panel,'details')
  inspect.open=true
  node(inspect,'summary','2 · Review source confidence')
  const filters=['All sources',...new Set(rows.map(r=>r.group))]
  const filter=field(inspect,'Evidence',filters)
  const only=node(inspect,'label','Hide checked items ')
  const hide=node(only,'input')
  hide.type='checkbox'
  const item=field(inspect,'Part',[])
  const body=node(inspect,'div')
  const boardURL='https://www.mitre10.co.nz/shop/timbertech-azek-advanced-pvc-decking-board-solid-shoulder-6000-x-184-x-25mm-slate-gray-pale-grey/p/386343'
  const allowances=new Map()
  const download=node(panel,'details')
  node(download,'summary','3 · Download a review')
  node(download,'p','Notes last until reload. The local JSON report includes notes and source tags. Leave private details out of notes.')
  action(download,'Download JSON',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify({...report(rows,comparison),decking:[...allowances.values()]},null,2)],{type:'application/json'}))
    const a=node(download,'a')
    a.href=url
    a.download='twin-review.json'
    a.click()
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  })
  function count(){
    const n=status=>rows.filter(r=>r.decision===status).length
    progress.textContent=rows.length+' labelled parts · '+n('Open')+' open · '+n('Question')+' questioned · '+n('Checked')+' checked. '+(comparison?'One length compared.':'Scale unchecked.')
  }
  let shown=[]
  function list(){
    shown=rows.filter(r=>(filter.value===filters[0]||filter.value===r.group)&&(!hide.checked||r.decision!=='Checked'))
    item.replaceChildren()
    for(const r of shown)item.add(new Option(r.id+' · '+r.name+' · '+r.decision,r.id))
    display()
  }
  function display(){
    body.replaceChildren()
    const r=shown[item.selectedIndex]
    if(!r){node(body,'p','No parts match these filters.');return}
    node(body,'strong',r.group)
    node(body,'p',r.kind+' · '+r.source)
    node(body,'p',r.help)
    const status=node(body,'output')
    action(body,'Locate in 3D',()=>{
      status.textContent=locate(app,r.object)?'Camera centred. Check visible layers.':'No separate bounds available.'
    })
    const estimate=node(body,'details')
    node(estimate,'summary','Add decking allowance')
    const listing=node(estimate,'a','TimberTech Slate Gray · 6 m × 184 mm ↗')
    listing.href=boardURL
    listing.target='_blank'
    listing.rel='noopener noreferrer'
    node(estimate,'p','Mitre 10 · 386343 · NZ$215 per board incl GST · 13 Dec 2026. Enter whole boards for this part from your drawing. Supply only.')
    const qty=field(estimate,'Boards')
    qty.type='number'
    qty.min='0'
    qty.step='1'
    qty.max='100000'
    qty.value=allowances.get(r.id)?.boards??''
    const amount=node(estimate,'output')
    function price(){
      allowances.delete(r.id)
      const boards=qty.valueAsNumber
      if(qty.validity.valid&&boards>0){
        allowances.set(r.id,{part:r.id,name:r.name,boards,sku:'386343',source:boardURL,date:'2026-12-13',unitNZD:215,totalNZDInclGST:boards*215})
      }
      const total=[...allowances.values()].reduce((sum,line)=>sum+line.totalNZDInclGST,0)
      amount.textContent=qty.validity.valid?'This part NZ$'+(allowances.get(r.id)?.totalNZDInclGST??0)+' · All allocated decking NZ$'+total.toLocaleString('en-NZ')+' incl GST':'Enter a whole board count.'
    }
    qty.oninput=price
    price()
    const note=field(body,'Review note')
    note.value=r.note
    note.oninput=()=>r.note=note.value
    const decision=field(body,'My check',['Open','Question','Checked'])
    decision.value=r.decision
    decision.onchange=()=>{
      r.decision=decision.value
      item.selectedOptions[0].textContent=r.id+' · '+r.name+' · '+r.decision
      count()
      if(hide.checked&&r.decision==='Checked'){list();item.focus()}
    }
    action(body,'Next open part',()=>{
      const start=item.selectedIndex
      for(let j=1;j<=shown.length;j++){
        const i=(start+j)%shown.length
        if(shown[i].decision==='Open'&&i!==start){item.selectedIndex=i;display();item.focus();return}
      }
      status.textContent='No other open parts in this list.'
    })
  }
  filter.onchange=hide.onchange=list
  item.onchange=display
  list()
  count()
}
function sync(){
  const app=window.__twin
  if(document.hidden||!app?.built||current===app.built||!app.modelRoot?.children.length)return
  mount(app)
}
let timer
function start(){clearInterval(timer);sync();timer=setInterval(sync,900)}
addEventListener('pagehide',()=>clearInterval(timer))
addEventListener('pageshow',start)
start()

// Keep the viewer's original handlers attached when docking late-loaded actions.
const stage=document.querySelector('.stage')
function dock(){
  for(const el of stage.querySelectorAll(':scope > #inspect,:scope > #photoGo,:scope > #status')){
    document.querySelector('#panel').append(el)
  }
}
new MutationObserver(dock).observe(stage,{childList:true})
dock()

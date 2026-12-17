// One lazy, pausable renderer serves both the chapter and the standalone Lab.
// Reduced motion keeps interactive 3D, without continuous water or travel.
export function createCoast({reduced,portrait,hasGL,standalone=false,onChange}) {
  const root=document.documentElement
  const layer=document.getElementById('coast-study')
  const photo=layer.querySelector('.coast-photo')
  const status=layer.querySelector('[role=status]')
  const button=document.getElementById('coast-light')
  const dolly=document.createElement('button')
  dolly.id='coast-move'
  dolly.type='button'
  dolly.hidden=true
  dolly.setAttribute('aria-controls','coast-study')
  button.after(dolly)
  const qs=new URLSearchParams(location.search)
  const optedOut=qs.has('stills')
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
  const link=document.querySelector('[data-pavilion]')
  const handoff=link&&new URL(link.href)
  const restoring=standalone||qs.get('study')==='coastal-pavilion'
  const value=k=>restoring?qs.get(k):null
  const choice=k=>['1','2'].includes(value(k))?Number(value(k)):0
  const finishes={timber:choice('timber'),fabric:choice('fabric')}
  let live=!optedOut&&hasGL,on=false,failed=!hasGL,shown='',seq=0
  let model=null,canvas=null,raf=0,idle=0,last=0,time=0,drag=null
  let tone=Number(value('time')==='dusk'),closed=Number(value('doors')==='closed')
  let saved={step:+value('step')||(value('view')==='close'?.52:0),x:+value('x'),y:+value('y'),shift:+value('shift'),zoom:clamp(+value('zoom')||1,.62,1.25)}
  let slide=closed,t=tone,wasWalking=false
  const contacts=new Map()
  const path=document.createElement('div'),range=document.createElement('input')
  const resetButton=document.createElement('button'),turn=document.createElement('button')
  path.id='coast-path';path.hidden=true
  resetButton.type=turn.type='button'
  resetButton.textContent='Poolside';turn.textContent='Turn around'
  resetButton.onclick=reset
  turn.onclick=()=>{model?.walk.reverse();controls();wake()}
  range.setAttribute('aria-label','Walk from the pool to the kitchen')
  range.type='range';range.min=0;range.max=1000;range.value=0
  range.oninput=()=>{if(model){closed=slide=0;model.walk.step(+range.value/1000);controls();wake()}}
  path.append(resetButton,range,turn)
  document.body.append(path)
  function sync(){
    if(model)saved=model.walk.state()
    const state={time:tone?'dusk':'day',doors:closed?'closed':'open',...saved,...finishes}
    if(handoff){
      for(const [k,v] of Object.entries(state))handoff.searchParams.set(k,v)
      link.href=handoff.href
    }
    onChange?.(state,live&&model?model.backend:null)
  }
  const stillKey=()=> (tone?'dusk-':'day-')+(portrait()?'tall':'wide')
  function controls(){
    const ready=live?!!model:!!shown
    path.hidden=!on||!live||!model
    button.hidden=dolly.hidden=!on||!ready
    button.disabled=false
    button.textContent=tone?'Daylight':'View at dusk'
    button.setAttribute('aria-pressed',String(!!tone))
    const walk=model?.walk
    const step=walk?.state().step??0
    dolly.textContent=walk?(walk.touring?'Pause walk':walk.paused?'Resume':step>.5?'Walk out':step>0?'Walk on':'Walk inside'):(failed?'Retry 3D':'Explore in 3D')
    dolly.title=walk?'Drag to look around. Tap the floor to walk.':'Enable WebGL 2 for 3D.'
    sync()
    if(standalone)return
    dolly.style.setProperty('--shift',Math.ceil(button.getBoundingClientRect().width+7)+'px')
    const line=document.querySelector('#architecture .say')
    const eyebrow=document.querySelector('#architecture .k')
    if(eyebrow)eyebrow.textContent=walk?'Architecture · Walkthrough':'Architecture · Still view'
    if(line)line.textContent=walk?'Walk in from the pool. Turn around inside to see the view at dusk.':'Enable WebGL 2 to walk through the pavilion.'
  }
  async function still(){
    if(standalone){
      photo.replaceChildren()
      delete layer.dataset.renderer
      status.textContent='WebGL 2 is needed to walk through the pavilion.'
      dolly.hidden=false;dolly.textContent='Retry 3D'
      path.hidden=button.hidden=true
      sync()
      return
    }
    const key=stillKey()
    if(shown===key){controls();return}
    const ticket=++seq
    const img=new Image()
    img.alt='Still view of the coastal pavilion at '+(tone?'dusk':'late afternoon')
    img.decoding='async'
    img.src=new URL('../stills/coast-'+key+'.webp',import.meta.url).href
    button.disabled=true
    if(!shown)status.textContent='Loading preview…'
    try{await img.decode()}catch{
      if(ticket!==seq)return
      status.textContent='Image unavailable'
      dolly.hidden=false;dolly.textContent='Retry 3D'
      return
    }
    if(ticket!==seq||!on||live)return
    status.textContent=''
    img.className='on'
    photo.replaceChildren(img)
    shown=key
    controls()
  }
  function pause(){
    cancelAnimationFrame(raf);raf=0;last=0;drag=null;contacts.clear()
    canvas?.classList.remove('moving')
  }
  function release(){
    pause()
    path.hidden=true
    const old=model
    model=null
    canvas?.remove()
    canvas=null
    old?.dispose()
  }
  function fallback(e){
    if(!on||!live)return
    console.warn('Pavilion 3D unavailable',e)
    ++seq
    live=false;failed=true
    release()
    still()
  }
  function wake(){
    if(!raf&&on&&model&&!document.hidden)raf=requestAnimationFrame(tick)
  }
  function tick(now){
    raf=0
    if(!on||!model||document.hidden)return
    const gap=last?now-last:33
    if(gap<30&&!reduced){wake();return}
    const dt=Math.min(.16,gap*.001)
    last=now
    if(!reduced)time+=dt
    t+=(tone-t)*(reduced?1:Math.min(1,dt*4.9))
    if(Math.abs(t-tone)<.001)t=tone
    slide=reduced?closed:slide+clamp(closed-slide,-dt*.92,dt*.92)
    if(!closed&&model.walk.progress>.51&&model.walk.progress<.64)slide=0
    try{model.render(time,t,dt,slide*slide*(3-2*slide))}catch(e){fallback(e);return}
    if(canvas.hidden){
      canvas.hidden=false
      layer.dataset.renderer=model.backend
      status.textContent=''
      controls()
    }
    const walk=model.walk
    if(document.activeElement!==range||walk.touring)range.value=1000*walk.progress
    if(wasWalking!==walk.touring){wasWalking=walk.touring;controls()}
    if(!reduced)wake()
  }
  function size(){
    if(!on)return
    if(!live){still();return}
    if(!model)return
    model.resize(layer.clientWidth||innerWidth,layer.clientHeight||innerHeight)
    controls();wake()
  }
  function reset(){
    closed=0;model?.walk.reset();controls();wake()
  }
  function doors(){
    if(!model)return
    const s=model.walk.progress
    model.walk.stop()
    if(!closed&&s>.51&&s<.64)model.walk.step(s<.57?.49:.66)
    closed=1-closed;controls();wake()
  }
  function finish(key,index){
    if(!model||!['timber','fabric'].includes(key)||![0,1,2].includes(index))return
    finishes[key]=index;model.setFinishes(finishes);sync();wake()
  }
  function interact(c){
    c.tabIndex=0
    c.setAttribute('aria-label','3D coastal pavilion. Drag to look around. Pinch or press plus and minus to zoom. W and S walk, A and D sidestep. Enter slides the doors. Home resets the view.')
    const distance=()=>{
      const [a,b]=contacts.values()
      return Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))
    }
    function magnify(rate){
      if(!model)return
      if(model.walk.touring)model.walk.stop()
      model.walk.zoom(rate)
      wake()
    }
    c.addEventListener('pointerdown',e=>{
      if(e.button!==0||contacts.size>=2||!model)return
      const contact={id:e.pointerId,x:e.clientX,y:e.clientY,d:0}
      contacts.set(e.pointerId,contact)
      if(contacts.size===1)drag=contact
      else{
        // Neither finger may trigger a step, open a door or tap the pool.
        for(const finger of contacts.values())finger.d=10
        drag=null
      }
      c.setPointerCapture(e.pointerId);c.classList.add('moving')
    })
    c.addEventListener('pointermove',e=>{
      const contact=contacts.get(e.pointerId)
      if(!contact)return
      if(contacts.size===2){
        const span=distance()
        contact.x=e.clientX;contact.y=e.clientY
        magnify(span/distance())
        return
      }
      if(e.pointerId!==drag?.id)return
      const dx=drag.x-e.clientX,dy=drag.y-e.clientY
      drag.d+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY
      if(drag.d>4){model.walk.move(dx/c.clientWidth,dy/c.clientHeight);wake()}
    })
    function end(e){
      if(!contacts.delete(e.pointerId))return
      if(contacts.size){
        drag=contacts.values().next().value
        drag.d=10
        return
      }
      if(e.pointerId!==drag?.id||!model)return
      if(e.type==='pointerup'&&drag.d<6){
        const hit=model.tap(e.clientX/c.clientWidth,e.clientY/c.clientHeight)
        if(hit==='door')doors()
        else if(hit==='walk'){
          closed=0
          const w=model.walk
          if(w.touring)w.stop()
          else w.step(w.progress+(w.progress>.92?-.15:.125))
        }
        controls();wake()
      }
      c.classList.remove('moving');drag=null;sync()
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(type,end)
    // Keep page scrolling available when this canvas is a homepage chapter.
    if(standalone)c.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||!model)return
      e.preventDefault()
      magnify(Math.exp(clamp(e.deltaY*(e.deltaMode?.022:.0014),-.19,.19)))
      sync()
    },{passive:false})
    c.addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return
      if(e.key==='Home')reset()
      else if(e.key==='Enter')doors()
      else if(e.key==='+'||e.key==='=')magnify(.9)
      else if(e.key==='-')magnify(1/.9)
      else if(model.walk.walk(e.key))closed=0
      else return
      e.preventDefault();e.stopPropagation();controls();wake()
    })
    c.addEventListener('webglcontextlost',()=>{if(c===canvas&&on)fallback('Graphics context lost')})
  }
  async function mount(){
    const ticket=++seq
    status.textContent='assembling'
    photo.replaceChildren();shown=''
    button.hidden=dolly.hidden=path.hidden=true
    try{
      const {createModel}=await import('./palm-coast.js?v=sun3')
      if(!on||ticket!==seq)return
      const c=document.createElement('canvas');c.hidden=true
      const candidate=await createModel(c,reduced)
      if(!on||ticket!==seq){candidate.dispose();return}
      canvas=c;model=candidate
      candidate.walk.restore(saved)
      candidate.setFinishes(finishes)
      candidate.resize(layer.clientWidth||innerWidth,layer.clientHeight||innerHeight)
      interact(canvas);layer.append(canvas);wake()
    }catch(e){if(ticket===seq)fallback(e)}
  }
  button.addEventListener('click',()=>{
    tone=1-tone
    if(!live){still();return}
    controls();wake()
  })
  dolly.addEventListener('click',()=>{
    if(!live){live=true;mount();return}
    const walk=model.walk
    if(walk.touring)walk.stop()
    else{closed=0;walk.travel()}
    controls();wake()
  })
  addEventListener('resize',size)
  document.addEventListener('visibilitychange',()=>document.hidden?pause():wake())
  function display(visible){
    if(visible===on)return
    on=visible
    root.classList.toggle('coast-active',on)
    layer.hidden=!on
    clearTimeout(idle)
    if(on){
      if(!live)still()
      else if(model)size()
      else mount()
    }else{
      ++seq
      pause()
      if(model){model.walk.stop();saved=model.walk.state()}
      button.hidden=dolly.hidden=path.hidden=true
      photo.replaceChildren();shown='';status.textContent=''
      delete layer.dataset.renderer
      if(canvas)canvas.hidden=true
      idle=setTimeout(release,2100)
    }
  }
  sync()
  return {display,doors,finish,reset}
}

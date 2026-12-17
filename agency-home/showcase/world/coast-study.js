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
  const optedOut=qs.has('stills')||navigator.connection?.saveData
  const clamp=(a,l=-1,r=1)=>Math.min(r,Math.max(l,a))
  const unsupported=!hasGL&&!navigator.gpu
  const link=document.querySelector('[data-pavilion]')
  const handoff=link&&new URL(link.href)
  const restoring=standalone||qs.get('study')==='coastal-pavilion'
  const value=k=>restoring?qs.get(k):null
  const choice=k=>['1','2'].includes(value(k))?Number(value(k)):0
  const finishes={timber:choice('timber'),fabric:choice('fabric')}
  let live=!optedOut&&!unsupported,on=false,failed=unsupported,shown='',seq=0
  let model=null,canvas=null,raf=0,idle=0,last=0,time=0,dirty=true
  let tone=Number(value('time')==='dusk'),closed=Number(value('doors')==='closed')
  let tz=Number(value('view')==='close')
  let tx=clamp(Number(value('x')??(tz?(portrait()?.52:.36):0))||0)
  let ty=clamp(Number(value('y')??(tz?-.08:0))||0)
  let slide=closed,x=tx,y=ty,z=tz,t=tone,drag=null,start=0,intro=!restoring
  function sync(){
    // Only share the scene's own bounded controls, never unrelated URL data.
    const state={time:tone?'dusk':'day',doors:closed?'closed':'open',view:tz?'close':'wide',
      x:Math.round(tx*1000)/1000,y:Math.round(ty*1000)/1000,...finishes}
    if(handoff){
      for(const [key,v] of Object.entries(state))handoff.searchParams.set(key,v)
      link.href=handoff.href
    }
    onChange?.(state,live&&model?model.backend:null)
  }
  const stillKey=()=> (tone?'dusk-':'day-')+(portrait()?'tall':'wide')
  function controls(){
    const ready=live?!!model:!!shown
    button.hidden=dolly.hidden=!on||!ready
    button.disabled=false
    button.textContent=tone?'View by day':'View at dusk'
    button.setAttribute('aria-pressed',String(!!tone))
    dolly.textContent=live?(tz?'Step back':'Move closer'):(failed?'Retry 3D':'Explore in 3D')
    dolly.title=live?'Drag to look around. Double click to reset.':(failed?'3D unavailable. Try again.':'Still view')
    sync()
    if(standalone)return
    dolly.style.setProperty('--shift',Math.ceil(button.getBoundingClientRect().width+7)+'px')
    const line=document.querySelector('#architecture .say')
    const eyebrow=document.querySelector('#architecture .k')
    if(eyebrow)eyebrow.textContent=live&&model?'Architecture · Interactive 3D':'Architecture · Still view'
    if(line)line.textContent=live&&model?'Drag to look around. Tap the glass to '+(closed?'open':'close')+' the sliding doors.':
      'Compare afternoon sun and evening lighting before the build.'
  }
  async function still(){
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
    cancelAnimationFrame(raf);raf=0;last=0;drag=null
    canvas?.classList.remove('moving')
  }
  function release(){
    pause()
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
    if(!dirty&&gap<(model.software?79:31)){wake();return}
    last=now
    const dt=Math.min(.15,gap*.001)
    if(!reduced)time+=dt
    if(!start)start=now
    if(intro&&!reduced){
      const f=clamp((now-start)/2400,0,1)
      tx=-.32*(1-f)**2
      if(f===1){intro=false;sync()}
    }
    const a=reduced||model.software?1:1-Math.exp(-dt*(drag?20:7))
    x+=(tx-x)*a;y+=(ty-y)*a;z+=(tz-z)*a;t+=(tone-t)*a
    slide+=clamp(closed-slide,-dt*.94,dt*.94)
    if(reduced)slide=closed
    const moving=Math.abs(slide-closed)+Math.abs(x-tx)+Math.abs(y-ty)+Math.abs(z-tz)+Math.abs(t-tone)>.001
    dirty=false
    try{model.render(time,t,x,z,y,slide*slide*(3-2*slide))}catch(e){fallback(e);return}
    if(canvas.hidden){
      canvas.hidden=false
      layer.dataset.renderer=model.backend
      status.textContent=''
      controls()
    }
    if(!reduced&&(!model.software||moving||intro||drag||time<2.8)){
      if(!model.software)wake()
      else{
        const current=model
        current.renderer.waitForGPU().then(()=>{if(model===current)wake()}).catch(e=>{if(model===current)fallback(e)})
      }
    }
  }
  function size(){
    if(!on)return
    if(!live){still();return}
    if(!model)return
    model.resize(layer.clientWidth||innerWidth,layer.clientHeight||innerHeight)
    controls();dirty=true;wake()
  }
  function reset(){
    intro=false;tx=ty=tz=0;dirty=true;controls();wake()
  }
  function doors(){
    if(!model)return
    intro=false;closed=1-closed;dirty=true;controls();wake()
  }
  function finish(key,index){
    if(!model||!['timber','fabric'].includes(key)||![0,1,2].includes(index))return
    finishes[key]=index
    model.setFinishes(finishes)
    dirty=true;sync();wake()
  }
  function interact(c){
    c.tabIndex=0
    c.setAttribute('aria-label','3D coastal pavilion. Drag or use arrow keys to move. Enter slides the doors. Home resets the view.')
    c.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return
      intro=false;tx=x;ty=y
      drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,x,y}
      c.setPointerCapture(e.pointerId)
      c.classList.add('moving')
    })
    c.addEventListener('pointermove',e=>{
      if(e.pointerId!==drag?.id)return
      tx=clamp(drag.x+(drag.sx-e.clientX)*2/Math.min(c.clientWidth,850))
      ty=clamp(drag.y+(e.clientY-drag.sy)*2/c.clientHeight)
      dirty=true;wake()
    })
    function end(e){
      if(e.pointerId!==drag?.id)return
      if(e.type==='pointerup'&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<7){
        if(model.tap(e.clientX/c.clientWidth,e.clientY/c.clientHeight)==='door'){
          closed=1-closed;controls()
        }else if(model.software)time=0
        dirty=true;wake()
      }
      c.classList.remove('moving');drag=null;sync()
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(type,end)
    c.addEventListener('dblclick',reset)
    c.addEventListener('keydown',e=>{
      if(e.key==='Home')reset()
      else if(e.key==='Enter'){closed=1-closed;controls()}
      else if(e.key==='ArrowLeft'||e.key==='ArrowRight')tx=clamp(tx+(e.key==='ArrowLeft'?-.35:.35))
      else if(e.key==='ArrowUp'||e.key==='ArrowDown')ty=clamp(ty+(e.key==='ArrowUp'?.35:-.35))
      else return
      intro=false;e.preventDefault();e.stopPropagation();dirty=true;sync();wake()
    })
    c.addEventListener('webglcontextlost',e=>{if(c===canvas&&on)fallback(e)})
  }
  async function mount(){
    const ticket=++seq
    status.textContent='Loading pavilion…'
    photo.replaceChildren();shown=''
    button.hidden=dolly.hidden=true
    try{
      const {createModel}=await import('./coast-model.js?v=materials2')
      if(!on||ticket!==seq)return
      let candidate,c
      for(const legacy of (navigator.gpu&&!qs.has('webgl')?[false,true]:[true])){
        c=document.createElement('canvas');c.hidden=true
        try{
          candidate=await createModel(c,legacy)
          if(ticket!==seq||!on){candidate.dispose();return}
          if(reduced||candidate.software)await candidate.ready
          if(ticket!==seq||!on){candidate.dispose();return}
          candidate.resize(innerWidth,innerHeight)
          candidate.setFinishes(finishes)
          x=intro&&!reduced?-.32:tx;t=tone
          candidate.render(time,t,x,z,y,slide*slide*(3-2*slide))
          if(candidate.backend==='WebGPU')await candidate.renderer.backend.device.queue.onSubmittedWorkDone()
          break
        }catch(e){
          candidate?.dispose()
          if(ticket!==seq||!on)return
          if(legacy)throw e
        }
      }
      if(ticket!==seq||!on){candidate.dispose();return}
      canvas=c;model=candidate;start=0;dirty=true
      interact(canvas);layer.append(canvas)
      if(canvas.clientWidth!==innerWidth||canvas.clientHeight!==innerHeight)model.resize(layer.clientWidth||innerWidth,layer.clientHeight||innerHeight)
      wake()
    }catch(e){if(ticket===seq)fallback(e)}
  }
  button.addEventListener('click',()=>{
    tone=1-tone
    if(!live){still();return}
    controls();dirty=true;wake()
  })
  dolly.addEventListener('click',()=>{
    if(!live){live=true;mount();return}
    intro=false
    if(tz)reset()
    else {tz=1;tx=portrait()?.52:.36;ty=-.08;dirty=true;controls();wake()}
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
      button.hidden=dolly.hidden=true
      photo.replaceChildren();shown='';status.textContent=''
      delete layer.dataset.renderer
      if(canvas)canvas.hidden=true
      idle=setTimeout(release,9000)
    }
  }
  sync()
  return {display,doors,finish,reset}
}

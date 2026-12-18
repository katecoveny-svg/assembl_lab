// Exclusive chapters own their renderer only while visible. Defer the import
// for pass-through scrolls and discard late textures after rapid navigation.
import {createBloom} from './bloom-view.js?v=walk2'

const lab='https://lab.assembl.co.nz'
const by=id=>document.getElementById(id)
const root=document.documentElement
export function createChapters({low,reduced,hasGL}){
  const layer=by('special-study'), host=by('moment'), status=by('moment-status')
  const controls=by('moment-controls'), views=by('garden-views'), open=by('summer-link')
  const saved=new Map()
  const path=document.createElement('div')
  path.id='summer-path';path.hidden=true
  const range=document.createElement('input'),turn=document.createElement('button')
  range.type='range';range.min=0;range.max=1000;range.value=0
  range.setAttribute('aria-label','Walk from pool to entry')
  turn.type='button';turn.textContent='Turn around'
  path.append(range,turn);controls.after(path)
  turn.onclick=()=>{model?.walk?.reverse();refresh();handoff()}
  range.oninput=()=>{model?.walk?.step(+range.value/1000);refresh();handoff()}
  function updateDolly(){
    if(model?.walk){
      const walk=model.walk,pose=model.save()
      const label=walk.touring?'Pause walk':walk.paused?'Resume':pose.step>.5?'Walk out':pose.step>0?'Walk on':'Walk inside'
      if(by('moment-dolly').textContent!==label)by('moment-dolly').textContent=label
      const hour=pose.dusk?'Day':'Dusk'
      if(by('moment-material').textContent!==hour)by('moment-material').textContent=hour
      if(document.activeElement!==range||walk.touring)range.value=Math.round(1000*walk.progress)
      return
    }
    by('moment-dolly').textContent=model?.save?.().zoom<.92?'Step back':'Move closer'
  }
  const handoff=()=>{
    const target=new URL('/showrooms/summer/',lab)
    target.searchParams.set('scene',locationName)
    for(const [k,v] of Object.entries(model?.save?.()||saved.get(locationName)||{}))
      if(['x','y','zoom','fabric','step','shift','dusk'].includes(k)&&Number.isFinite(v))target.searchParams.set(k,+v.toFixed(4))
    open.href=target.href
  }
  for(const name of ['focus','pointerdown','contextmenu','click','auxclick'])open.addEventListener(name,handoff)
  let current='',locationName=location.hash==='#wanaka'?'launch':'pool',ticket=0,model,frame,timer,raf,last,t=0,p=0,drag
  function release(instance,canvas){
    instance?.dispose()
    // These canvases are never reused. Release their contexts immediately
    // when crossing a chapter instead of waiting on garbage collection.
    if(instance&&canvas)canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  function ready(){
    status.textContent=''
    layer.dataset.ready='true'
  }
  function error(e){
    console.warn('Scene unavailable',e)
    status.textContent='Couldn’t start this scene. '
    const retry=document.createElement('button')
    retry.type='button';retry.textContent='Try again'
    retry.onclick=()=>display(current,p,true)
    status.append(retry)
  }
  const garden=createBloom({host:by('garden-walk'),reduced,
    onReady:()=>{if(current==='garden')ready()},
    onError:e=>{if(current==='garden')error(e)},
    onView:name=>{for(const b of views.children)b.setAttribute('aria-pressed',String(name===b.dataset.stop))}
  })
  function send(action,extra={}){
    frame?.contentWindow?.postMessage({type:'assembl-show',action,...extra},lab)
  }
  addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow||e.origin!==lab)return
    if(e.data?.type==='assembl-hero-ready'){
      clearTimeout(timer);ready();if(document.hidden)send('pause')
    }else if(e.data?.type==='assembl-hero-error'){clearTimeout(timer);error('Harbour unavailable')}
  })
  function draw(now){
    raf=0
    if(!model||document.hidden)return
    if(!reduced&&last&&now-last<(low?30:15)){refresh();return}
    const dt=last?Math.min(.075,(now-last)/1000):0
    last=now;t+=dt
    try{model.render(t,dt,p);if(model.walk)updateDolly()}
    catch(e){error(e);return}
    if(!reduced)refresh()
  }
  function refresh(){
    if(model&&!raf&&!document.hidden)raf=requestAnimationFrame(draw)
  }
  function resize(){
    model?.resize(host.clientWidth,host.clientHeight)
    refresh()
  }
  addEventListener('resize',resize)
  document.addEventListener('visibilitychange',()=>{
    last=0
    if(document.hidden){cancelAnimationFrame(raf);raf=0;send('pause')}
    else{refresh();send('resume')}
  })
  async function start(token){
    if(current==='garden'){garden.display(true);return}
    if(current==='sky'){
      frame=document.createElement('iframe')
      frame.src=lab+'/auckland/fireworks/?embed=hero&chapter=1&v=harbour2'
      frame.title='Auckland harbour in 3D'
      frame.tabIndex=-1
      host.append(frame)
      timer=setTimeout(()=>error('Harbour timed out'),30000)
      return
    }
    const {createSummer,createFinale}=await (current==='finale'?import('./constellation.js?v=orbit3'):
      locationName==='pool'?import('./summer-pool.js?v=brief4'):import('./summer-launch.js?v=summer2'))
    if(token!==ticket)return
    const canvas=document.createElement('canvas')
    host.append(canvas)
    const candidate=await (createSummer||createFinale)({canvas,low,reduced})
    if(token!==ticket){release(candidate,canvas);return}
    canvas.addEventListener('webglcontextlost',event=>{
      if(ticket!==token)return
      event.preventDefault()
      cancelAnimationFrame(raf);raf=0
      error('Graphics context lost')
    },{once:true})
    model=candidate
    if(current==='summer'){
      if(saved.has(locationName))model.restore(saved.get(locationName))
      path.hidden=!model.walk
      updateDolly();handoff()
    }
    last=t=0
    resize()
    model.render(0,0,p)
    ready()
  }
  function display(scene,progress,force=false){
    p=progress
    if(scene===current&&!force)return
    const token=++ticket
    clearTimeout(timer);cancelAnimationFrame(raf);raf=0;drag=null
    if(current==='garden')garden.display(false)
    if(current==='summer'&&scene!=='summer'&&model)saved.set(locationName,model.save())
    release(model,host.querySelector('canvas'));model=null;frame=null
    host.replaceChildren()
    current=scene
    path.hidden=true
    root.classList.toggle('special-active',!!scene)
    root.dataset.feature=scene
    layer.hidden=!scene
    layer.dataset.ready='false'
    host.hidden=scene==='garden'
    by('garden-walk').hidden=scene!=='garden'
    views.hidden=scene!=='garden'
    controls.hidden=scene!=='summer'&&(scene!=='sky'||!hasGL)
    for(const key of ['summer','sky','finale'])by(key+'-panel').hidden=key!==scene
    if(!scene)return
    if(scene==='finale')labelStars(false)
    const pool=locationName==='pool'
    by('moment-switch').hidden=by('moment-material').hidden=scene!=='summer'
    by('moment-switch').textContent=pool?'Wānaka':'Palm Springs'
    by('moment-material').textContent=pool?'Dusk':'Change leather'
    by('summer-place').textContent=pool?'Palm Springs':'Lake Wānaka'
    by('moment-dolly').hidden=scene!=='summer'
    if(scene==='summer'){
      by('moment-dolly').textContent=pool?'Walk inside':'Move closer'
      by('summer-cue').textContent=pool?'Drag to look around. Tap the terrace to step forward.':'Drag to look around. Tap the water.'
      by('summer-link').textContent=pool?'Explore the house ↗':'Explore the launch ↗'
      by('summer-panel').querySelector('.k').textContent=pool?'Desert house':'Summer campaign'
    }
    by('moment-reset').hidden=scene!=='sky'
    by('moment-plus').hidden=by('moment-minus').hidden=scene!=='sky'
    handoff()
    const cue=by(scene+'-cue')?.textContent
    if(cue&&hasGL)host.setAttribute('aria-label',cue)
    if(cue&&!hasGL)by(scene+'-cue').hidden=true
    if(!hasGL){
      by('moment-dolly').hidden=by('moment-material').hidden=true
      status.textContent='Enable WebGL 2 to explore in 3D.'
      by('scatter').hidden=true
      host.tabIndex=-1
      if(scene==='summer'&&!pool){
        const im=document.createElement('img')
        im.src='/showcase/stills/summer-'+locationName+'.webp'
        im.alt=by('summer-place').textContent+' · still preview'
        host.append(im)
      }
      return
    }
    status.textContent='assembling'
    timer=setTimeout(()=>start(token).catch(e=>{if(ticket===token)error(e)}),85)
  }
  function choose(name){
    if(current==='summer'&&model)saved.set(locationName,model.save())
    locationName=name
    if(current==='summer')display('summer',p,true)
  }
  by('moment-switch').onclick=()=>choose(locationName==='pool'?'launch':'pool')
  by('moment-material').onclick=()=>{if(model?.walk)model.dusk();else model?.fabric();refresh();handoff()}
  by('moment-dolly').onclick=()=>{
    if(!model)return
    if(model.walk){model.travel();refresh();updateDolly();handoff();return}
    const {zoom}=model.save()
    model.zoom((zoom<.92?1:.70)/zoom)
    refresh();updateDolly();handoff()
  }
  by('moment-reset').onclick=()=>send('reset')
  by('moment-plus').onclick=()=>send('zoom',{factor:.83})
  by('moment-minus').onclick=()=>send('zoom',{factor:1.2})
  function labelStars(scattered){
    if(!reduced)return
    by('scatter').textContent=scattered?'Reassemble':'Scatter'
    const cue='Drag to orbit. Tap to '+(scattered?'reassemble':'scatter')+' the stars.'
    by('finale-cue').textContent=cue
    host.setAttribute('aria-label',cue)
  }
  function tap(x,y){
    model?.tap(x,y)
    if(current==='summer')updateDolly()
    if(current==='finale')labelStars(model?.scattered)
    send('tap',{x,y});refresh()
  }
  function move(dx,dy){model?.move(dx,dy);send('move',{dx,dy});refresh()}
  by('scatter').onclick=()=>tap(.5,.47)
  host.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    host.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,d:0,id:e.pointerId}
  }
  host.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY
    drag.d+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY
    if(drag.d>4)move(dx/host.clientWidth,dy/host.clientHeight)
  }
  host.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    if(drag.d<=4)tap(e.clientX/host.clientWidth,e.clientY/host.clientHeight)
    drag=null
  }
  host.onpointercancel=host.onlostpointercapture=()=>{drag=null}
  host.onkeydown=e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return
    if(model?.walk?.walk(e.key)){e.preventDefault();e.stopPropagation();refresh();handoff();return}
    const d={ArrowLeft:[-.08,0],ArrowRight:[.08,0],ArrowUp:[0,-.06],ArrowDown:[0,.06]}[e.key]
    if(d)move(...d)
    else if(e.key===' '||e.key==='Enter')tap(.5,.45)
    else return
    e.preventDefault()
  }
  return {display,choose,go:garden.go,get gardenActive(){return current==='garden'}}
}

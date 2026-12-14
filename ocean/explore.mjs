import {createReef} from './reef-scene.mjs?v=4'
import {reefLens} from './lens.mjs?v=3'
import {species} from './fish.mjs?v=1'
import {fieldTest} from './modes.mjs?v=1'
import {harbour} from './harbour.mjs?v=water1'

export async function explore(T,params){
  const $=id=>document.getElementById(id)
  const canvas=$('c'),panel=$('settings'),guide=$('guidebook')
  const compact=matchMedia('(pointer:coarse), (max-width:760px)').matches
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let renderer,rig,lens,dirty=true
  try{
    if(T){
      renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
      rig=createReef(T,compact)
      lens=reefLens(T,renderer,rig,compact)
      const loader=new T.TextureLoader()
      const surface=async(path,set)=>{
        const texture=await loader.loadAsync(new URL(path,import.meta.url).href)
        texture.flipY=false
        texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
        set(texture)
      }
      const maps=Promise.allSettled([surface('scales.webp',rig.setScales),surface('reef-bed.webp',rig.setSubstrate)])
      await Promise.race([maps,new Promise(resolve=>setTimeout(resolve,8000))])
      maps.then(()=>redraw())
    }
  }catch(error){rig=null;console.warn('Using the field guide',error)}
  // Keep species selection, notes and quiz usable without a GPU or CDN.
  const still=!rig
  if(still){
    const demo=document.createElement('video')
    demo.id='reefDemo';demo.muted=true;demo.playsInline=true;demo.loop=true
    demo.setAttribute('aria-hidden','true')
    demo.hidden=true
    const prefersGuide=params.get('still')==='1'||reduced||navigator.connection?.saveData
    if(!prefersGuide){
      $('scene').append(demo)
      demo.onplaying=()=>{if(rig.selected.type===0&&!rig.wide)demo.hidden=false}
      demo.onerror=()=>{demo.hidden=true}
    }
    rig={
      members:species.map((_,type)=>({type,id:type})),
      choose(id){
        this.wide=id===null
        this.selected=this.members[id??0]
        if(!prefersGuide){
          if(id===0){
            if(!demo.src)demo.src='../lab/ui/reef.mp4'
            demo.play()?.catch(()=>{})
          }else{demo.pause();demo.hidden=true}
        }
        $('still').src=(this.wide?'school':species[id].id)+'.svg?v=3'
        $('still').alt=this.wide?'Three species on the simulated reef':species[id].name+' on the simulated reef'
      }
    }
  }
  const value=(name,fallback,min,max)=>params.has(name)&&Number.isFinite(+params.get(name))?
    Math.max(min,Math.min(max,+params.get(name))):fallback
  const leader=i=>rig.members.find(m=>m.type===i).id
  const initial=species.findIndex(s=>s.id===params.get('fish'))
  rig.choose(params.get('fish')==='all'?null:leader(Math.max(0,initial)))
  if(!still)rig.orbit(value('yaw',.061,-Math.PI,Math.PI)-.061,value('pitch',.052,-1.03,1.13)-.052)
  if(!still)rig.scale(value('zoom',1,.6,2.5))
  let playing=params.has('play')?params.get('play')!=='0':!reduced
  let flow=value('flow',1,.45,1.9),rate=[.35,.65,1].includes(+params.get('rate'))?+params.get('rate'):1
  let game=null,feedback='',aperture=value('aperture',1,0,1.65)
  function redraw(){dirty=true}
  function closeEditor(){
    panel.hidden=guide.hidden=true
    $('edit').setAttribute('aria-expanded','false')
    $('learn').setAttribute('aria-expanded','false')
  }
  const coast=harbour({redraw,closeEditor,params})
  function closeAll(){closeEditor();coast.close()}
  function toggle(name,button){
    const opening=$(name).hidden
    closeAll()
    if(opening){
      $(name).hidden=false
      $(button).setAttribute('aria-expanded','true')
      $(name).querySelector('button').focus()
    }else $(button).focus()
  }
  // Keep the recorder mounted, including any recording already in progress.
  for(const child of [...panel.children]){
    if(child.localName!=='assembl-clip'&&!['share','close'].includes(child.id))child.remove()
  }
  $('share').insertAdjacentHTML('beforebegin',`
    <h2>Reef options</h2>
    <label for="flow">Current <output id="flowLabel"></output></label>
    <input id="flow" type="range" min=".45" max="1.9" step=".05">
    <label for="aperture">Background softness <output id="lensLabel"></output></label>
    <input type="range" id="aperture" step=".05" min="0" max="1.65">
    <label for="rate">Swimming speed <select id="rate">
      <option value="0.35">Slow motion</option><option value="0.65">Gentle</option>
      <option value="1">Normal</option></select></label>
    <p id="motionHint">Tap open water to scatter the school. Change the current to see how the fish hold position. Try Auckland tides to change depth and sunlight.</p>
    <button id="expand">Full screen</button>`)
  panel.insertAdjacentHTML('beforeend',`<p>Drag or use arrow keys to turn. Pinch, scroll or use + and − to zoom. R resets the camera. Space pauses. Choose 1–3 for a species or 0 for the whole reef.</p>
    <p>Fish and currents are simulated. Sharing saves the species, camera and settings. Individual fish positions will vary.</p>
    <a href="/architecture/yacht/?hero=1">Go to Yacht Studio ↗</a>`)
  $('aperture').value=aperture
  $('aperture').oninput=()=>{
    aperture=+$('aperture').value
    $('lensLabel').textContent=aperture?aperture.toFixed(2)+'×':'Off'
    redraw()
  }
  $('aperture').oninput()
  $('flow').value=flow
  $('flow').oninput=()=>{
    flow=+$('flow').value
    $('flowLabel').textContent=flow.toFixed(2)+'×'
    redraw()
  }
  $('flow').oninput()
  $('rate').value=rate
  $('rate').onchange=()=>{rate=+$('rate').value}
  $('edit').onclick=()=>toggle('settings','edit')
  $('close').onclick=()=>{closeEditor();$('edit').focus()}
  $('hideGuide').onclick=()=>{closeEditor();$('learn').focus()}
  $('learn').onclick=()=>toggle('guidebook','learn')
  $('inspect').onclick=()=>{
    closeAll();rig.reset();rig.orbit(-.58,.064);rig.scale(1.28);redraw();canvas.focus()
  }
  $('expand').hidden=!document.fullscreenEnabled
  $('expand').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await $('scene').requestFullscreen()
      closeEditor()
    }catch{$('expand').textContent='Full screen unavailable'}
  }
  document.addEventListener('fullscreenchange',()=>{$('expand').textContent=document.fullscreenElement?'Exit full screen':'Full screen'})
  $('share').onclick=async()=>{
    const url=new URL(location.pathname,location.origin)
    const yaw=Math.atan2(Math.sin(rig.yaw),Math.cos(rig.yaw))
    const settings={mode:'reef',fish:rig.wide?'all':species[rig.selected.type].id,flow,rate,aperture,play:+playing,
      yaw:yaw.toFixed(3),pitch:rig.pitch.toFixed(3),zoom:rig.zoom.toFixed(3)}
    if(coast.timestamp())settings.coast=coast.timestamp()
    url.search=new URLSearchParams(settings)
    try{
      await navigator.clipboard.writeText(url.href)
      $('share').textContent='Link copied'
      setTimeout(()=>{$('share').textContent='Copy this view'},1800)
    }catch{window.prompt('Copy the reef link',url.href)}
  }
  const choices=species.map((f,i)=>{
    const b=document.createElement('button')
    b.textContent=f.name;b.style.setProperty('--tint',f.colour)
    b.onclick=()=>select(leader(i))
    $('swimmers').appendChild(b)
    return b
  })
  function update(){
    const {wide,selected}=rig,f=species[selected.type]
    const asking=game&&!game.found
    const local=f.name===f.local?'':f.local+' · '
    $('dive').classList.toggle('testing',!!game)
    $('overview').setAttribute('aria-pressed',wide)
    $('overview').hidden=!!game
    choices.forEach((b,i)=>{
      b.setAttribute('aria-pressed',!wide&&i===selected.type)
      b.disabled=!!game?.found
    })
    $('learn').hidden=wide||!!game
    $('challenge').textContent=game?'Exit quiz':'Identify fish'
    $('next').hidden=!game?.found
    $('next').textContent=game?.complete?'Finish · 3/3':'Next fish →'
    $('animal').textContent=asking?(feedback||'Which fish?'):wide?'Whole reef':f.name
    $('scientific').textContent=game?(game.found?'Correct · ':'Fish ')+(game.index+1)+' / 3':wide?'':local+f.latin
    $('cue').textContent=asking?species[game.target].clue:game?f.note:wide?
      'Tap a fish to follow it. Tap open water to scatter the school.':
      'Drag to turn. Pinch or scroll to zoom. Tap another fish to follow it.'
    if(still&&!game)$('cue').textContent='Choose a species or try the quiz. The 3D reef needs WebGL 2.'
    $('guideTitle').textContent=f.name
    $('binomial').textContent=local+f.latin
    $('marks').textContent=f.note
    $('angleHint').textContent=f.detail
    $('reference').href='https://webstatic.niwa.co.nz/library/NZAEBR-208.pdf#page='+f.page
    redraw()
  }
  function select(id){
    if(game){
      if(game.found||id===null)return
      const type=rig.members[id].type
      if(!game.try(type)){feedback=species[type].name+' · Try again';update();return}
    }
    closeAll();rig.choose(id);update()
    if(game)$('next').focus()
  }
  $('overview').onclick=()=>select(null)
  function startRound(){
    closeAll();rig.choose(null);feedback='';update()
    choices[0].focus({preventScroll:true})
  }
  function endQuiz(){game=null;update();$('challenge').focus()}
  $('challenge').onclick=()=>{
    if(game){endQuiz();return}
    const pool=[0,1,2],order=[]
    while(pool.length)order.push(...pool.splice(Math.floor(Math.random()*pool.length),1))
    game=fieldTest(order)
    startRound()
  }
  $('next').onclick=()=>{
    if(game.complete){endQuiz();return}
    game.next();startRound()
  }
  if(still){
    $('scene').classList.add('gallery')
    $('dive').hidden=false
    $('dive').querySelector('.kicker').textContent='Hauraki Gulf · Field guide'
    $('lens').hidden=$('inspect').hidden=$('angleHint').hidden=true
    $('tides').disabled=false
    $('still').hidden=false
    $('edit').hidden=true
    $('linkCoast').hidden=true
    $('readings').querySelector('p').textContent='Drag the curve to compare estimated Auckland water levels.'
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'){if(!guide.hidden)$('hideGuide').click();else if(game)endQuiz()}
    })
    update()
    return
  }
  function play(active){
    playing=active
    const b=$('pauseReef')
    b.textContent=active?'Ⅱ':'▶'
    b.title=active?'Pause swimming':'Resume swimming'
    b.setAttribute('aria-label',b.title)
    redraw()
  }
  $('pauseReef').onclick=()=>play(!playing)
  function zoom(factor){rig.scale(rig.zoom*factor);redraw()}
  $('closer').onclick=()=>zoom(1.19)
  $('farther').onclick=()=>zoom(1/1.19)
  $('centre').onclick=()=>{rig.reset();redraw()}
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(Math.exp(-Math.sign(e.deltaY)*Math.min(.16,Math.abs(e.deltaY)*(e.deltaMode?.04:.002))))
  },{passive:false})
  const points=new Map()
  let moved=false,start,span
  const distance=()=>{
    const [a,b]=[...points.values()]
    return Math.max(5,Math.hypot(a.x-b.x,a.y-b.y))
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(points.size===1){start={x:e.clientX,y:e.clientY};moved=false}
    else {moved=true;span=distance()}
  }
  canvas.onpointermove=e=>{
    const p=points.get(e.pointerId)
    if(!p)return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    p.x=e.clientX;p.y=e.clientY
    if(points.size>1){const next=distance();zoom(next/span);span=next;return}
    if(Math.hypot(p.x-start.x,p.y-start.y)>5)moved=true
    if(moved){rig.orbit(-dx*4.6/canvas.clientWidth,dy*3/canvas.clientHeight);redraw()}
  }
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{points.delete(e.pointerId);moved=true}
  canvas.onpointerup=e=>{
    if(!points.delete(e.pointerId)||moved)return
    if(!panel.hidden||!guide.hidden||!$('coast').hidden){closeAll();return}
    const {left,top,width,height}=canvas.getBoundingClientRect()
    const args=[e.clientX-left,e.clientY-top,width,height]
    const id=rig.pick(...args)
    if(id!=null)select(id)
    else if(playing){
      rig.disturb(...args)
      const pulse=document.createElement('span')
      pulse.className='pulse';pulse.style.left=args[0]+'px';pulse.style.top=args[1]+'px'
      $('dive').appendChild(pulse);setTimeout(()=>pulse.remove(),650)
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented)return
    if(e.key==='Escape'){
      if(!panel.hidden)$('close').click()
      else if(!guide.hidden)$('hideGuide').click()
      else if(game&&$('coast').hidden)endQuiz()
      return
    }
    if(e.target.closest('aside,select,input,textarea')||!$('coast').hidden||!panel.hidden||!guide.hidden)return
    switch(e.key){
      case ' ':if(e.target.closest('button,a'))return;play(!playing);break
      case 'ArrowLeft':rig.orbit(-.13,0);break
      case 'ArrowRight':rig.orbit(.13,0);break
      case 'ArrowUp':rig.orbit(0,.1);break
      case 'ArrowDown':rig.orbit(0,-.1);break
      case 'r':case 'R':rig.reset();break
      case '+':case '=':zoom(1.15);break
      case '-':zoom(1/1.15);break
      case '0':select(null);break
      case '1':case '2':case '3':select(leader(+e.key-1));break
      default:return
    }
    e.preventDefault();redraw()
  })
  let last=0,quality=1,slow=0,fast=0,aspect=1
  function size(){
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1
    aspect=w/h
    const scale=Math.min(devicePixelRatio,2,Math.sqrt((compact?1350000:2350000)/(w*h)))*quality
    renderer.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),false)
    redraw()
  }
  function render(dt,snap){
    rig.advance(playing?dt*rate:0,flow,coast.scene())
    rig.look(aspect,dt,snap||reduced)
    lens.draw(aperture)
    dirty=false
  }
  function tick(now){
    requestAnimationFrame(tick)
    const delta=last?(now-last)*.001:0;last=now
    if(document.hidden||(!playing&&!dirty&&!rig.moving))return
    if(playing&&delta>0&&delta<.25){
      slow=delta>.038?slow+1:Math.max(0,slow-1)
      fast=delta<.022?fast+1:0
      if((slow>25&&quality>.57)||(fast>170&&quality<1)){
        quality=slow>25?Math.max(.56,quality-.12):Math.min(1,quality+.07)
        slow=fast=0;size()
      }
    }
    render(Math.min(delta,.095),false)
  }
  window.addEventListener('resize',size)
  document.addEventListener('visibilitychange',()=>{last=0;redraw()})
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();$('still').hidden=false;$('dive').hidden=true
    $('display').hidden=false;$('engine').textContent='Reconnecting…'
    $('title').querySelector('h2').textContent='Reef'
    $('fallback').hidden=false
    $('fallback').innerHTML='The graphics context was lost. <a href="">Reload the reef</a>'
  })
  canvas.addEventListener('webglcontextrestored',()=>location.reload())
  play(playing);size();update();render(0,true)
  $('still').hidden=true;$('dive').hidden=false
  $('edit').hidden=$('edit').disabled=$('tides').disabled=false
  requestAnimationFrame(tick)
}

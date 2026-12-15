// Swimming is a change of behaviour for a real member of the school. The
// swimmer remains pickable. Pausing, backgrounding or losing capture stops
// thrust. Releasing hands the same pose and position back to the simulation.
export function swimming({rig,habitat,canvas,closeAll,update,play,playing,redraw,blocked}){
  const $=id=>document.getElementById(id)
  const helm=rig.helm
  $('games').insertAdjacentHTML('afterbegin','<button id="swim" aria-controls="piloting" aria-pressed="false">Swim</button>')
  $('dive').insertAdjacentHTML('beforeend',`
    <button id="kelpTime" aria-controls="nursery" aria-expanded="false" title="Tend the kelp forest">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21C5 18 6 13 3 10Q11 12 9 21ZM13 20C9 15 13 9 10 3Q18 7 13 20ZM16 19Q21 17 21 10C18 11 16 15 16 19Z"/></svg>
      <span id="season"></span><span class="kelp-more"> · Reef year</span><span aria-hidden="true">↗</span>
    </button>
    <div hidden id="piloting">
      <button id="pad" aria-label="Drag to swim or use WASD">
        <svg viewBox="0 0 90 90" aria-hidden="true"><path d="M39 14l6-6 6 6M14 39l-6 6 6 6M39 76l6 6 6-6M76 39l6 6-6 6"/></svg>
        <span></span>
      </button>
      <div id="vertical">
        <button id="rise" aria-label="Rise" title="Rise · E">↑</button>
        <button id="diveDown" aria-label="Dive" title="Dive · Q">↓</button>
      </div>
      <span id="travel"></span>
    </div>`)
  $('scene').insertAdjacentHTML('beforeend',`
    <aside id="nursery" hidden aria-labelledby="forestTitle">
      <button id="hideForest" aria-label="Close kelp study">×</button>
      <span class="kicker">Hauraki Gulf · Illustration</span>
      <h2 id="forestTitle">A year in the kelp</h2>
      <p>Grow a patch of <i>Ecklonia</i> on the rock. Watch fronds fill out over six model months. Swim nearby to see the school gather.</p>
      <div id="monthRings" aria-hidden="true">${'<i></i>'.repeat(12)}</div>
      <p id="age" role="status"></p>
      <div class="forestActions">
        <button id="plant">Add patch</button><button id="advance">Next month</button>
        <button id="unplant">Undo patch</button><button id="bedlink">Copy study</button>
      </div>
      <p id="saveHint"></p>
      <a id="localReef" href="?mode=reef" hidden>Return to my local reef ↗</a>
      <p>One hour here represents a month. This imagined reef explores change over time. Growth and animal behaviour are illustrative.</p>
      <a href="https://www.doc.govt.nz/nature/habitats/marine/type-1-marine-protected-areas-marine-reserves/marine-reserve-report-cards/cape-rodney-okakari-point-goat-island-marine-reserve/habitat/" target="_blank" rel="noopener">DOC · Rocky reefs at Goat Island ↗</a>
    </aside>`)
  const panel=$('nursery'),swim=$('swim'),pad=$('pad'),toggle=$('kelpTime')
  function close(){
    panel.hidden=true
    toggle.setAttribute('aria-expanded','false')
    stop()
  }
  let previous=''
  function frame(life){
    const label=life.season+' · Month '+(Math.floor(life.total)+1)
    if(label!==previous||$('plant').dataset.n!==String(life.life.length)){
      previous=label
      const n=life.life.length
      $('season').textContent=life.season
      $('age').textContent=label+' · '+life.stage+' · '+n+' of 4'
      $('plant').disabled=n===4
      $('plant').dataset.n=n
      $('unplant').disabled=n===0
      $('localReef').hidden=!life.shared
      $('saveHint').textContent=life.shared?'Shared study. Your own reef is unchanged.':life.local?
        'Saved on this device. Close and return to see it change.':'This tab only. Copy a study to keep it.'
      for(const [i,ring] of Array.from($('monthRings').children).entries())ring.classList.toggle('grown',i<=life.month)
    }
    if(helm.subject){
      const metres=helm.distance.toFixed(2)
      if($('travel').dataset.metres!==metres){
        $('travel').textContent=metres+' m swum'
        $('travel').dataset.metres=metres
      }
    }
  }
  function enter(){
    if(helm.subject||blocked()||rig.wide)return
    closeAll()
    helm.take(rig.selected)
    rig.reset()
    play(true);update()
  }
  function release(){
    stop();helm.release();rig.reset();update()
  }
  function sync(testing){
    const active=!!helm.subject
    swim.hidden=rig.wide||testing
    toggle.hidden=!!testing
    swim.setAttribute('aria-pressed',active)
    swim.textContent=active?'Release':'Swim'
    $('piloting').hidden=!active
    if(active)frame(habitat.read())
    $('dive').classList.toggle('piloting',active)
    if(!active)stop()
  }
  swim.onclick=()=>helm.subject?release():enter()
  toggle.onclick=()=>{
    const open=panel.hidden
    closeAll()
    if(open){
      if(helm.subject)release()
      panel.hidden=false;toggle.setAttribute('aria-expanded','true')
      $('hideForest').focus()
    }else toggle.focus()
  }
  $('hideForest').onclick=()=>{close();toggle.focus()}
  for(const [id,act] of [['plant','add'],['advance','later'],['unplant','undo']]){
    $(id).onclick=()=>{
      habitat[act]()
      if(!rig.wide){
        rig.choose(null)
        rig.orbit(.03,.18)
        rig.scale(1.18)
        update()
      }
      frame(habitat.read())
      redraw()
    }
  }
  $('bedlink').onclick=async()=>{
    const url=new URL(location.pathname,location.origin)
    url.search=new URLSearchParams({mode:'reef',fish:'all',bed:habitat.read().share,yaw:'.091',pitch:'.232',zoom:'1.18',play:+playing()})
    try{
      await navigator.clipboard.writeText(url.href)
      $('bedlink').textContent='Copied'
      setTimeout(()=>{$('bedlink').textContent='Copy study'},1600)
    }catch{window.prompt('Copy the kelp study',url.href)}
  }
  const held=new Set()
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return
    if(!panel.hidden){
      if(e.key==='Escape'){$('hideForest').click();e.preventDefault()}
      return
    }
    if(blocked()||rig.wide||e.target.closest('aside,select,input,textarea,dialog,[contenteditable]'))return
    const key=e.key.toLowerCase()
    if(key==='x'&&helm.subject){release();e.preventDefault();return}
    if(!/^[wasdeq]$/.test(key))return
    e.preventDefault()
    if(e.repeat)return
    enter()
    if(!playing())play(true)
    held.add(key);helm.press(key)
  })
  document.addEventListener('keyup',e=>{
    const key=e.key.toLowerCase()
    if(held.delete(key))helm.press(key,false)
  })
  let pointer
  function move(e){
    if(pointer!==e.pointerId)return
    const b=pad.getBoundingClientRect()
    const dx=e.clientX-b.x-b.width/2,dy=e.clientY-b.y-b.height/2
    const k=Math.max(b.width*.32,Math.hypot(dx,dy))
    const x=dx/k,y=dy/k
    pad.lastElementChild.style.transform='translate('+x*b.width*.274+'px,'+y*b.width*.274+'px)'
    helm.steer(x,-y)
  }
  function centre(){
    pointer=undefined
    pad.lastElementChild.style.transform=''
    helm.steer(0,0)
  }
  pad.onpointerdown=e=>{
    if(e.button||pointer!==undefined)return
    e.preventDefault()
    pointer=e.pointerId;pad.setPointerCapture(pointer)
    if(!playing())play(true)
    move(e)
  }
  pad.onpointermove=move
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(pointer===e.pointerId)centre()}
  const keys=[$('rise'),$('diveDown')]
  for(const [i,button] of keys.entries()){
    const key=i?'q':'e'
    button.onpointerdown=e=>{
      if(e.button)return
      e.preventDefault();button.setPointerCapture(e.pointerId)
      if(!playing())play(true)
      helm.press(key)
    }
    button.onlostpointercapture=button.onpointerup=button.onpointercancel=()=>helm.press(key,false)
    button.onclick=e=>{
      if(e.detail===0){
        if(!playing())play(true)
        helm.press(key);helm.press(key,false)
      }
    }
  }
  function stop(){centre();held.clear();helm.idle()}
  canvas.addEventListener('pointerdown',()=>{if(!panel.hidden)close()})
  window.addEventListener('blur',stop)
  document.addEventListener('visibilitychange',stop)
  return {close,sync,frame}
}

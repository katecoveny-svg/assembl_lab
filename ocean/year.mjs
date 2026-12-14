import {phase,cycleSource} from './cycle.mjs'

// The tide clock and the nursery timeline are intentionally independent.
// Scrubbing a life cycle does not change a saved reef or a gauge reading.
export function year({rig,habitat,closeAll,update,redraw,params,playing}){
  const $=id=>document.getElementById(id)
  $('dive').insertAdjacentHTML('beforeend',`
    <section id="jellyYear" hidden aria-labelledby="jellyStage">
      <div class="stageWords">
        <div class="kicker">Moon jelly · Illustrated year · Magnified</div>
        <h2 id="jellyStage" aria-live="polite"></h2>
        <p id="jellyText"></p>
      </div>
      <div class="jellyMonths">
        <div class="jellyRow">
          <button id="previousLife" aria-label="Previous phase">‹</button>
          <label for="phaseDial" id="phaseName"></label>
          <button id="nextLife" aria-label="Next phase">›</button>
          <input type="range" min="0" max="11" value="0" step="1" id="phaseDial" aria-label="Moon jelly life cycle">
        </div>
        <div class="jellyRow actions">
          <a target="_blank" rel="noopener" href="${cycleSource}">Te Ara ↗</a>
          <button id="copyCycle">Copy stage</button>
          <button id="leaveCycle">Back to reef</button>
        </div>
      </div>
    </section>`)
  $('inspect').insertAdjacentHTML('afterend','<button id="yearNotes">Follow the life cycle ↗</button>')
  $('forestTitle').insertAdjacentHTML('beforebegin','<button id="yearForest">See the moon jelly life cycle ↗</button>')
  const panel=$('jellyYear')
  function set(i){
    if(rig.helm.subject)rig.helm.release()
    const [date,title,text]=phase(i)
    rig.study(i)
    $('jellyStage').textContent=title
    $('jellyText').textContent=text
    $('phaseDial').value=i
    $('phaseDial').setAttribute('aria-valuetext',date+' · '+title)
    $('phaseName').textContent=date
    redraw()
  }
  function open(i){
    closeAll()
    panel.hidden=false
    $('dive').classList.add('microscope')
    set(i);update()
    $('phaseDial').focus({preventScroll:true})
  }
  function exit(){
    if(panel.hidden)return
    panel.hidden=true
    $('dive').classList.remove('microscope')
    rig.study(null);rig.reset();update()
    $('learn').focus({preventScroll:true})
  }
  $('yearNotes').onclick=$('yearForest').onclick=()=>open(habitat.read().month)
  $('previousLife').onclick=()=>set((rig.stage+11)%12)
  $('nextLife').onclick=()=>set((rig.stage+1)%12)
  $('phaseDial').oninput=e=>set(+e.target.value)
  $('leaveCycle').onclick=exit
  $('copyCycle').onclick=async()=>{
    const url=new URL(location.pathname,location.origin)
    url.search=new URLSearchParams({mode:'reef',fish:'aurelia',cycle:rig.stage,play:+playing(),bed:habitat.read().share})
    try{
      await navigator.clipboard.writeText(url.href)
      $('copyCycle').textContent='Copied'
      setTimeout(()=>{$('copyCycle').textContent='Copy stage'},1700)
    }catch{window.prompt('Copy stage',url.href)}
  }
  document.addEventListener('keydown',e=>{
    if(panel.hidden||e.defaultPrevented||!$('settings').hidden||!$('coast').hidden)return
    if(e.key==='Escape'){e.preventDefault();exit()}
  })
  const n=params.get('cycle')
  if(n!=null&&/^(?:[0-9]|1[01])$/.test(n))open(+n)
  return {exit}
}

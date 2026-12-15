import {flatten,dateOf,clockOf,addDays} from '../waitemata-tides/tide.js'
import {calendar,exposure,hm,local,section} from './shore-model.mjs?v=1'
const $=id=>document.getElementById(id)
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const ui=`
<section id="study" aria-label="Intertidal ledge">
  <div id="section" role="img" aria-label="Cross-section showing the tide against a modelled rock ledge">
    <span class="rule" id="ledgeLine"><b>Rock ledge</b></span>
    <span class="rule" id="waterLine"><b>Water level</b></span>
  </div>
  <div id="shoreTitle">
    <div class="kicker">Shore study · Auckland 070</div>
    <h2>Waitematā</h2>
    <p id="relative"></p>
    <div id="shoreView"><span id="sceneHelp">Loading 3D · Cross-section</span>
      <button type="button" id="homeCamera" hidden>Reset view</button>
      <button type="button" id="frameIsland" aria-pressed="false" hidden>Rangitoto</button>
      <button type="button" id="diagram" hidden>Section</button></div>
    <div id="stationNow"></div>
  </div>
  <div id="model">
    <div class="row"><label for="shelf">Rock ledge height</label><output for="shelf" id="elevationValue"></output></div>
    <input id="shelf" type="range" min="0.1" max="3.9" step="0.05" value="1.6">
    <small>Metres above Auckland chart datum</small>
    <div class="row" id="exposure"><span>Exposed in daylight</span><output id="duration"></output></div>
    <div id="windows"></div>
    <p>Estimated for a model ledge. Waves, weather and local effects are excluded. Unsuitable for access or navigation.</p>
    <div class="row"><button id="sourceInfo">Data &amp; method</button><button id="copyStudy">Copy study</button></div>
  </div>
  <div id="hoursPanel">
    <div class="row">
      <div>
        <span class="time-tag" id="timeMode">Predicted tide</span>
        <div class="time-heading"><strong id="localTime"></strong><span id="tideValue"></span></div>
      </div>
      <div class="dateGroup">
        <input type="date" id="studyDay" aria-label="Study date in Auckland">
        <button id="realTime">Now</button>
      </div>
    </div>
    <div id="plot">
      <svg viewBox="0 0 800 76" preserveAspectRatio="none" aria-hidden="true">
        <rect id="dayBand" y="0" height="76" fill="#ffe5ad24" stroke="none"/>
        <path id="wetBand" fill="#61c5d92e" stroke="none"/>
        <path id="seaCurve" stroke="#b5f3f6" stroke-width="2" vector-effect="non-scaling-stroke"/>
        <path id="rockCurve" stroke="#ffbb87" stroke-dasharray="6 5" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
        <path id="timeRule" stroke="white" vector-effect="non-scaling-stroke"/>
      </svg>
      <input id="studyMinute" type="range" min="0" step="1" aria-label="Time on the tide curve">
    </div>
    <div id="extremes" aria-label="Published predictions"></div>
  </div>
</section>
<aside id="method" hidden>
  <button id="hideMethod" aria-label="Close data and method">×</button>
  <h2>How to read this</h2>
  <p>Set the height of the flat rock, then drag the white line or choose a high or low. The dashed line is the ledge. The blue line estimates the tide. Daylight is shaded gold.</p>
  <p>The time buttons show the intervals when the modelled surface is below the ledge and the centre of the sun is above the horizon. Select an interval to inspect its midpoint.</p>
  <p>The Auckland gauge shows the change measured over the last 30 minutes. Open NZ stations to see the observation time, the two sensors and the independent LINZ estimate in each port. The gauge reading always refers to recent conditions, even when you study another day.</p>
  <p>Rangitoto and Motutapu use a reduced land model at true scale from a fixed viewpoint off the eastern bays. The ledge is illustrative. No seabed survey is shown. Sourced from the <a href="https://data.linz.govt.nz/layer/121859-new-zealand-lidar-1m-dem/">LINZ Data Service</a> and licensed by Toitū Te Whenua Land Information New Zealand, for re-use under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Underlying <a href="https://data.linz.govt.nz/layer/122580-auckland-part-2-lidar-1m-dem-2024/">Auckland Council LiDAR, 2024</a>.</p>
  <p>The surface ripples in 3D are illustrative and do not affect the calculation. We use published Auckland high and low predictions and estimate heights between them with a cosine curve. Exposure uses one-minute samples, Auckland time and an approximate solar position. This is a design study of an invented shore. It does not establish safe access.</p>
  <p>Contains Crown copyright data from <a href="https://www.linz.govt.nz/products-services/tides-and-tidal-streams/tide-predictions">Toitū Te Whenua LINZ</a> licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
  <a id="toTables" href="../waitemata-tides/">Full harbour predictions ↗</a>
</aside>`

export async function openShore(params){
  // Start instruments independently. If the local table is slow or fails
  // the gauge remains useful, including in a shared non-Auckland view.
  const host=document.createElement('div')
  const table=fetch('../waitemata-tides/data/events.json',{signal:AbortSignal.timeout?.(12000)})
    .then(r=>{if(!r.ok)throw Error('Tide table unavailable');return r.json()}).then(flatten)
  import('../waitemata-tides/watch.js?v=water3').then(({mountGauge})=>mountGauge(host,{table}))
    .catch(()=>{host.textContent='Auckland gauge unavailable'})
  let events
  try{events=await table}
  catch(error){$('fallback').after(host);throw error}
  const min=addDays(events[0].date,1),max=addDays(events.at(-1).date,-1)
  const now=()=>Math.floor(Date.now()/60000)*60
  const today=()=>dateOf(now())
  const stamp=Number(params.get('coast')??params.get('at'))
  const seed=Number.isInteger(stamp)&&stamp>=events[0].t&&stamp<=events.at(-1).t&&
    dateOf(stamp)>=min&&dateOf(stamp)<=max?stamp:0
  const inRange=()=>today()>=min&&today()<=max
  let following=!seed&&inRange()
  let day=calendar(events,seed?dateOf(seed):inRange()?today():today()<min?min:max)
  let minute=following||seed?clamp(Math.floor(((seed||now())-day.start)/60),0,day.samples.length-1):day.best
  const scene=$('scene'),canvas=$('c')
  scene.classList.add('shore')
  scene.insertAdjacentHTML('beforeend',ui)
  document.title='Shore study · Ocean Studio · assembl lab'
  const input=$('shelf'),slider=$('studyMinute'),picker=$('studyDay')
  picker.min=min;picker.max=max
  $('stationNow').append(host)
  if(params.has('shelf')&&Number.isFinite(+params.get('shelf')))input.value=clamp(+params.get('shelf'),.1,3.9)
  let shelf=+input.value
  const graphX=i=>i*800/(day.samples.length-1)
  const graphY=h=>74-17*h
  let island=false,draw,time=0,raf=0,last=0,drag=null,zoom=1,yaw=0,pitch=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const controller=new AbortController()
  function fail(){
    draw=null
    controller.abort()
    $('section').hidden=false
    $('diagram').hidden=$('frameIsland').hidden=$('homeCamera').hidden=canvas.hidden=true
    $('sceneHelp').textContent='Interactive cross-section'
  }
  function tick(ms){
    raf=0
    if(!draw||document.hidden||canvas.hidden)return
    const s=day.samples[minute]
    if(last&&!reduced.matches)time+=Math.min(.09,(ms-last)*.001)
    last=ms
    try{draw({...s,time,shelf,island,aspect:canvas.clientWidth/Math.max(1,canvas.clientHeight),yaw,pitch,zoom})}
    catch(error){console.warn('Using the tide cross-section',error);fail();return}
    if(!reduced.matches)request()
  }
  function request(){if(!raf&&draw&&!canvas.hidden)raf=requestAnimationFrame(tick)}
  function perspective(asSection){
    $('section').hidden=!asSection
    canvas.hidden=asSection
    $('homeCamera').hidden=$('frameIsland').hidden=asSection
    $('diagram').textContent=asSection?'3D view':'Section'
    $('sceneHelp').textContent=asSection?'Interactive cross-section':island?'LINZ · eastern bays':'Drag to look around'
    request()
  }
  function select(i,manual=false){
    if(manual)following=false
    $('realTime').setAttribute('aria-pressed',String(following))
    $('realTime').disabled=!inRange()
    $('timeMode').textContent=following?'Predicted now · chart datum':inRange()?'Study · predicted tide':'Study · today outside tables'
    minute=clamp(Math.round(i),0,day.samples.length-1)
    const s=day.samples[minute]
    slider.value=minute
    const desc=(s.exact?'':'≈ ')+s.height.toFixed(s.exact?1:2)+' m · '+(s.exact?(s.rising?'Low':'High'):(s.rising?'Rising':'Falling'))
    $('localTime').textContent=local(s.t)
    $('tideValue').textContent=desc
    $('relative').textContent='Ledge · '+section(s.height,shelf)
    $('waterLine').style.bottom=(s.height+.4)/4.8*100+'%'
    $('waterLine').firstElementChild.textContent='Water '+s.height.toFixed(2)+' m'
    $('timeRule').setAttribute('d','M'+graphX(minute)+' 0v76')
    slider.setAttribute('aria-valuetext',local(s.t)+' · '+desc)
    $('toTables').href='../waitemata-tides/'+(following?'':'?at='+s.t)
    $('switch').href='?mode=reef'+(following?'':'&coast='+s.t)
    $('copyStudy').textContent='Copy study'
    request()
  }
  function jump(parent,label,i){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=label
    b.onclick=()=>select(i,true)
    parent.append(b)
  }
  function level(){
    shelf=+input.value
    $('elevationValue').textContent=shelf.toFixed(2)+' m'
    $('ledgeLine').style.bottom=(shelf+.4)/4.8*100+'%'
    $('ledgeLine').firstElementChild.textContent='Ledge '+shelf.toFixed(2)+' m'
    $('rockCurve').setAttribute('d','M0 '+graphY(shelf)+'h800')
    const {duration,periods}=exposure(day,shelf)
    $('duration').textContent='≈ '+hm(duration)
    $('windows').replaceChildren()
    for(const {start,end} of periods){
      const clock=n=>clockOf(day.start+n*60)
      jump($('windows'),clock(start)+'–'+clock(end),Math.floor((start+end)/2))
    }
    if(!duration)$('windows').textContent='No daylight exposure'
    select(minute)
  }
  function plot(){
    const {samples,turns,first,last}=day
    picker.value=dateOf(day.start)
    slider.max=samples.length-1
    $('extremes').replaceChildren()
    for(const e of turns)jump($('extremes'),e.kind+' '+e.clock,e.minute)
    const points=[]
    for(let i=0;i<samples.length;i+=5)points.push(graphX(i).toFixed(2)+' '+graphY(samples[i].height).toFixed(2))
    const path='M'+points.join('L')+'L800 '+graphY(samples.at(-1).height)
    $('seaCurve').setAttribute('d',path)
    $('wetBand').setAttribute('d',path+'V76H0Z')
    $('dayBand').setAttribute('x',graphX(first))
    $('dayBand').setAttribute('width',graphX(last-first))
    level()
  }
  function choose(date,live=false){
    const next=calendar(events,date)
    if(!next){picker.value=dateOf(day.start);return}
    day=next
    following=live
    minute=live?(now()-day.start)/60:day.best
    plot()
  }
  picker.onchange=()=>choose(picker.value)
  $('realTime').onclick=()=>choose(today(),true)
  function onClock(){
    if(document.hidden)return
    $('realTime').disabled=!inRange()
    if(!following)return
    if(!inRange()){following=false;select(minute);return}
    if(dateOf(day.start)!==today())choose(today(),true)
    else if(day.samples[minute].t!==now())select((now()-day.start)/60)
  }
  setInterval(onClock,1000)
  document.addEventListener('visibilitychange',onClock)
  window.addEventListener('pageshow',onClock)
  input.oninput=level
  slider.oninput=()=>select(+slider.value,true)
  $('sourceInfo').onclick=()=>{$('method').hidden=false;$('hideMethod').focus()}
  $('hideMethod').onclick=()=>{$('method').hidden=true;$('sourceInfo').focus()}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('method').hidden)$('hideMethod').click()})
  $('copyStudy').onclick=async()=>{
    const url=new URL(location.pathname,location.origin)
    url.search=new URLSearchParams({mode:'shore',coast:day.samples[minute].t,shelf:shelf.toFixed(2)})
    if(island)url.searchParams.set('view','rangitoto')
    if(canvas.hidden)url.searchParams.set('view','section')
    try{await navigator.clipboard.writeText(url.href);$('copyStudy').textContent='Link copied'}
    catch{window.prompt('Copy this study',url.href)}
  }
  plot()
  canvas.setAttribute('aria-label','Model shore. Drag or use arrow keys to look around. Use plus and minus to zoom.')
  function orbit(dx=0,dy=0,dz=0){
    yaw=clamp(yaw+dx,-.62,.62);pitch=clamp(pitch+dy,-.15,.32);zoom=clamp(zoom+dz,.8,1.45)
    request()
  }
  function frame(value){
    island=value
    $('frameIsland').setAttribute('aria-pressed',String(value))
    $('sceneHelp').textContent=value?'LINZ · eastern bays':'Drag to look around'
    yaw=pitch=0;zoom=1
    request()
  }
  $('homeCamera').onclick=()=>frame(false)
  $('frameIsland').onclick=()=>frame(!island)
  $('diagram').onclick=()=>perspective(!canvas.hidden)
  canvas.onpointerdown=e=>{if(e.isPrimary){canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]}}
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return
    orbit((drag[0]-e.clientX)*.0025,(e.clientY-drag[1])*.0015)
    drag=[e.clientX,e.clientY]
  }
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.addEventListener('wheel',e=>{e.preventDefault();orbit(0,0,-Math.sign(e.deltaY)*.06)},{passive:false})
  canvas.onkeydown=e=>{
    const key={ArrowLeft:[-.08],ArrowRight:[.08],ArrowUp:[0,.05],ArrowDown:[0,-.05],'+':[0,0,.06],'-':[0,0,-.06]}[e.key]
    if(key){e.preventDefault();orbit(...key)}
  }
  canvas.addEventListener('webglcontextlost',fail,{once:true})
  window.addEventListener('resize',request)
  document.addEventListener('visibilitychange',request)
  reduced.addEventListener('change',request)
  if(params.get('still')==='1'){fail();return}
  const limit=setTimeout(()=>{if(!draw)fail()},16000)
  // The analytical section is usable immediately, including on a device
  // without a GPU. Never make data interactions wait for a shader download.
  Promise.all([import('three'),import('./ledge.mjs?v=depth1')]).then(async([T,{ledge}])=>{
    draw=await ledge(T,canvas,controller.signal)
    clearTimeout(limit)
    if(controller.signal.aborted){draw=null;return}
    $('diagram').hidden=false
    if(params.get('view')==='rangitoto')frame(true)
    perspective(params.get('view')==='section')
  }).catch(()=>{clearTimeout(limit);fail()})
}

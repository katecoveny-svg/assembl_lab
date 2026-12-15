// Shared by the Auckland harbour, shore and the dive's optional tide drawer.
// These readings never drive the animated water surface or predict currents.
import {clockOf,zoneName,glance,dateOf,shortDate,flatten,heightAt} from './tide.js'
import {stations,validCode,source,current,observation} from './gauge.js?v=windows2'
const stamp=()=>Math.floor(Date.now()/1000)
const label=t=>clockOf(t)+' '+zoneName(t)
const localDay=t=>shortDate(dateOf(t))
const change=cm=>cm===0?'Under 1 cm':(cm>0?'+':'−')+Math.abs(cm)+' cm'
const dot=(t,now)=>dateOf(t)===dateOf(now)?label(t):localDay(t)+' · '+label(t)
const delay=s=>s<60?'under a minute ago':Math.floor(s/60)+' min ago'

export function decode(book,code){
  const site=stations[code],samples=book?.minutesAndDecimetres
  if(!site||book?.port!==site.port||book.name!==site.name||!Array.isArray(samples)||
    samples.length<14000||samples.length>14400||samples.length%2)throw Error('Port coverage')
  const events=[]
  let t=0
  for(let i=0;i<samples.length;i+=2){
    const step=samples[i],h=samples[i+1]/10
    if(!Number.isInteger(step)||(i===0?step<28000000||step>30000000:step<=220||step>=550)||
      !Number.isInteger(samples[i+1])||h<0||h>5)throw Error('Invalid prediction')
    t+=step*60
    const kind=h>(samples[i?i-1:3]/10)?'High':'Low'
    if(events.length&&events.at(-1).kind===kind)throw Error('Inconsistent tide table')
    events.push({t,h,height:h.toFixed(1),kind})
  }
  return events
}
const read = async(url,signal,remote=false)=>{
  const r=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',...(remote?{cache:'no-store'}:{})})
  if(!r.ok)throw Error('Unavailable')
  return r.json()
}
function draw(svg,values){
  const nums=values.filter(Number.isFinite)
  const bottom=Math.min(...nums),range=Math.max(6,Math.max(...nums)-bottom)
  let path='',gap=true
  values.forEach((v,i)=>{
    if(!Number.isFinite(v)){gap=true;return}
    path+=(gap?'M':'L')+(i*300/(values.length-1)).toFixed(2)+' '+(54-49*(v-bottom)/range).toFixed(2)
    gap=false
  })
  svg.querySelector('path').setAttribute('d',path)
}
const graph='<svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>'
const markup=`
  <div class="gauge-inner">
    <div class="gauge-head"><h2 id="gauge-heading">Tides around NZ</h2><button type="button" data-close aria-label="Close tide stations">×</button></div>
    <label for="station-choice">Station</label><select id="station-choice"></select>
    <p class="gauge-date"></p>
    <section class="gauge-measure">
      <small data-series>GeoNet gauge</small><strong data-difference></strong>
      <span data-latest></span>
      <div data-observed hidden>${graph}<div class="gauge-axis"><span>3 hours earlier</span><span>Latest sample</span></div></div>
      <p data-quality></p>
    </section>
    <section class="gauge-prediction">
      <small data-port></small><strong data-forecast></strong>
      <span data-basis></span>
      <div data-predicted hidden>${graph}<div class="gauge-axis"><span>Now</span><span>+12 hours</span></div></div>
      <div data-turns></div>
    </section>
    <div class="gauge-actions"><button type="button" data-refresh>Refresh</button><button type="button" data-copy>Copy station link</button></div>
    <p class="gauge-caution">For exploration only. Do not use for navigation, access, currents or safety decisions.</p>
    <details><summary>Sources and method</summary>
      <p>The gauge compares water levels recorded 30 minutes apart by the same pressure sensor. Two-minute medians soften short waves. The line traces relative change over the past three hours. Its last point is the reference. Gaps stay blank. Sensors 40 and 41 have different zero points. We check their changes against each other when both are recent. Blank quality flags mean the data remain provisional.</p>
      <p>We check every two minutes while this page is visible. Conflicting samples leave gaps. A conflict in either comparison window excludes that sensor. After five minutes the reading expires. No pressure value is converted to chart datum. A rising water level does not indicate current direction.</p>
      <p>Gauge data from the <a data-origin href="https://www.geonet.org.nz/tsunami/gauges">GeoNet coastal network</a> and sponsors NHC, Earth Sciences NZ, LINZ, NEMA and MBIE. © Earth Sciences New Zealand (GNS Science), <a href="https://creativecommons.org/licenses/by/3.0/nz/">CC BY 3.0 NZ</a>. <a href="https://doi.org/10.21420/EJ6W-RC96">Dataset DOI</a> · <a data-feed>Selected series</a>.</p>
      <p>Heights above each port’s chart datum come from the 2025–29 LINZ high and low tables. We estimate intermediate heights with a half-cosine. Actual water levels can differ. The gauge and port can be at different locations.</p>
      <p>Contains Crown copyright predictions from <a href="https://www.linz.govt.nz/products-services/tides-and-tidal-streams/tide-predictions">Toitū Te Whenua LINZ</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. <a data-table>Source CSV</a>.</p>
      <p>Changing station here leaves the separate Auckland scene and its selected time as they were.</p>
    </details>
  </div>`

export function mountGauge(host,{events=null,table=null,auto=true}={}){
  const btn=document.createElement('button')
  btn.type='button'
  btn.className='gauge-toggle'
  btn.setAttribute('aria-haspopup','dialog')
  btn.innerHTML='<span><b>Checking Auckland gauge…</b><small>GeoNet · observed change</small></span>'+graph+'<span class="gauge-open">NZ stations ↗</span>'
  host.replaceChildren(btn)
  const sheet=document.createElement('dialog')
  sheet.className='nz-gauges'
  sheet.setAttribute('aria-labelledby','gauge-heading')
  sheet.innerHTML=markup
  document.body.append(sheet)
  const find=selector=>sheet.querySelector(selector)
  const pick=find('select')
  for(const [id,s] of Object.entries(stations))pick.add(new Option(s.name,id))
  const params=new URLSearchParams(location.search)
  const link=params.get('port'),valid=validCode(link)
  let code='AUCT',record=null,inFlight=null,lastStart=0,failed=false,active=auto
  // Retry one transport failure while the gauge remains visible. Never
  // extend a sample's life or retry a QC failure as if it were network lag.
  let retry=0,retried=false
  const tables=new Map()
  if(events)tables.set('AUCT',events)
  const inProgress=new Set(),recent=new Map()
  if(table){
    inProgress.add('AUCT')
    table.then(rows=>tables.set('AUCT',rows),()=>{}).finally(()=>{
      inProgress.delete('AUCT')
      if(code==='AUCT')render()
    })
  }
  const visible=()=>!document.hidden&&(sheet.open||active)
  function render(){
    const now=stamp(),s=stations[code]
    const obs=current(record||{code,status:'pending'},now)
    const ready=obs.status==='observed'
    const msg=ready?change(obs.cm)+' in 30 min':({
      pending:'Checking gauge…',stale:'Reading expired',disagree:'Sensors disagree',unavailable:'Gauge unavailable'
    })[obs.status]
    const measured=obs.t?dot(obs.t,now)+' · '+delay(now-obs.t):''
    const gauge=s.gauge||s.name
    const sensor=ready?' · Sensor '+obs.sensor:''
    if(code==='AUCT'){
      btn.dataset.status=obs.status
      btn.querySelector('b').textContent=ready?'Observed '+msg:msg
      btn.querySelector('small').textContent='Auckland · '+(obs.t?label(obs.t):'GeoNet gauge')
      const mini=btn.querySelector('svg')
      mini.style.display=ready?'':'none'
      if(ready)draw(mini,obs.trace)
    }
    if(!sheet.open)return
    sheet.dataset.status=obs.status
    find('.gauge-date').textContent=localDay(now)+' · '+label(now)
    find('[data-series]').textContent=gauge+' · GeoNet '+code+sensor
    find('[data-difference]').textContent=msg
    find('[data-latest]').textContent=(ready?'Observed to ':obs.t?'Last report ':'')+measured
    find('[data-observed]').hidden=!ready
    if(ready)draw(find('[data-observed] svg'),obs.trace)
    find('[data-quality]').textContent=ready?('Provisional change in water level. '+
      (obs.count===2?'Both sensors checked.':'One recent sensor.')+(failed?' Update failed.':''))
      :obs.status==='disagree'?'Changes differ between sensors. No trend shown.'
      :obs.status==='stale'?'No observation within five minutes. The table below is independent.'
      :obs.status==='pending'?'Looking for a recent observation.':'No usable recent observation. Try refreshing.'
    find('[data-refresh]').disabled=!!inFlight||now-lastStart<10
    find('[data-feed]').href=source(code)
    find('[data-port]').textContent=s.name+' · LINZ '+s.port+' · Prediction'
    const year=Number(dateOf(now).slice(0,4))
    find('[data-table]').href='https://static.charts.linz.govt.nz/tide-tables/maj-ports/csv/'+encodeURIComponent(s.name+' '+year)+'.csv'
    find('[data-table]').hidden=year<2025||year>2029
    const events=tables.get(code)
    const tide=events&&glance(events,now)
    const turns=find('[data-turns]'),next=find('[data-predicted]')
    turns.replaceChildren()
    next.hidden=true
    const has=tide?.now
    find('[data-basis]').textContent=has?'Estimated now above '+s.name+' chart datum.':''
    if(!has){
      find('[data-forecast]').textContent=events?'Outside published times':inProgress.has(code)?'Reading tables…':'Table unavailable'
      return
    }
    find('[data-forecast]').textContent='≈ '+has.h.toFixed(2)+' m · '+(has.exact?has.from.kind:has.rising?'Rising':'Falling')
    const curve=Array.from({length:73},(_,i)=>heightAt(events,now+600*i)?.h*100)
    if(curve.every(Number.isFinite)){draw(next.querySelector('svg'),curve);next.hidden=false}
    for(const e of [tide.high,tide.low].filter(Boolean).sort((a,b)=>a.t-b.t)){
      const row=document.createElement('div')
      row.textContent=e.kind+' · '+dot(e.t,now)+' · '+e.height+' m'
      turns.append(row)
    }
  }
  async function loadTable(id){
    if(tables.has(id)||inProgress.has(id))return
    inProgress.add(id)
    const controller=new AbortController(),abort=setTimeout(()=>controller.abort(),13000)
    try{
      const raw=await read(new URL('./data/'+(id==='AUCT'?'events':id)+'.json',import.meta.url),controller.signal)
      tables.set(id,id==='AUCT'?flatten(raw):decode(raw,id))
    }catch{/* A gauge can work while the prediction file is unavailable. */}
    finally{clearTimeout(abort);inProgress.delete(id);if(id===code)render()}
  }
  async function poll(manual=false,recover=false){
    const id=code
    if(!visible())return
    if(sheet.open)loadTable(id)
    if(inFlight||lastStart&&(stamp()-lastStart)<(manual||recover?10:120)){render();return}
    if(manual||stamp()-lastStart>=120)retried=false
    clearTimeout(retry);retry=0
    lastStart=stamp()
    const controller=new AbortController()
    inFlight=controller
    // A six-hour dual-sensor reply can take longer than 14 s on mobile.
    const abort=setTimeout(()=>controller.abort(),30000)
    render()
    try{
      const payload=await read(source(id),controller.signal,true)
      if(inFlight!==controller||id!==code)return
      retried=false
      record=observation(payload,id)
      failed=false
    }catch{
      if(inFlight!==controller||id!==code)return
      failed=true
      record=record||{code,status:'unavailable'}
      if(!retried&&visible()){
        retried=true
        retry=setTimeout(()=>{
          retry=0
          if(code===id&&!inFlight&&visible())poll(false,true)
        },12000)
      }
    }finally{
      clearTimeout(abort)
      if(inFlight===controller){
        inFlight=null
        // Reopening a station in the same page keeps its actual sample
        // timestamp. Never extend freshness or persist a pressure series.
        if(record?.status==='observed')recent.set(id,{record,lastStart,failed})
        else recent.delete(id)
        render()
      }
    }
  }
  function choose(id){
    find('[data-copy]').textContent='Copy station link'
    if(id!==code){
      clearTimeout(retry);retry=0;retried=false
      inFlight?.abort()
      record=inFlight=null;lastStart=0;failed=false;code=id
      const saved=recent.get(id)
      if(saved&&current(saved.record,stamp()).status==='observed'){
        record=saved.record
        lastStart=saved.lastStart
        failed=saved.failed
      }
    }
    pick.value=code
    poll()
  }
  function open(id){
    if(!sheet.open)sheet.showModal()
    choose(id)
    sheet.scrollTop=0
  }
  btn.onclick=()=>open('AUCT')
  pick.onchange=()=>choose(pick.value)
  find('[data-close]').onclick=()=>sheet.close()
  sheet.onclose=()=>{
    choose('AUCT')
    if(valid){
      const url=new URL(location.href)
      url.searchParams.delete('port')
      history.replaceState(history.state,'',url)
    }
  }
  find('[data-refresh]').onclick=()=>poll(true)
  find('[data-copy]').onclick=async()=>{
    const url=new URL('/ocean/',location.origin)
    url.search=new URLSearchParams({mode:'shore',port:code})
    try{await navigator.clipboard.writeText(url.href);find('[data-copy]').textContent='Link copied'}
    catch{window.prompt('Copy station link',url.href)}
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})
  window.addEventListener('pageshow',()=>poll())
  setInterval(()=>{if(visible())poll()},10000)
  if(valid&&auto)open(link)
  else if(auto)poll()
  return {activate(show=true){active=show;if(show)poll()},open}
}

// The Auckland predictions and local-time handling are shared with Waitematā tides.
import {flatten,clockOf,zoneName,dateOf,shortDate,glance,sunPosition,heightAt} from '../waitemata-tides/tide.js'
const limit=(n,min,max)=>Math.max(min,Math.min(max,n))
export const minuteEpoch=(ms=Date.now())=>Math.floor(ms/60000)*60
export function sampleCoast(events,time){
  const {now,high,low}=glance(events,time)
  if(!now)return null
  const {alt,az}=sunPosition(time)
  return {now,high,low,alt,az,
    // Film space is attached to the water surface. Move the reef opposite to
    // the predicted change from its illustrative mid-tide datum.
    scene:{tide:now.h-1.85,night:limit((1-alt)/8,0,1),solar:az*Math.PI/180,
      altitude:Math.max(.012,alt*Math.PI/180),light:limit((alt+1.6)/37,0,1)}}
}
export function harbour({redraw,closeEditor,params}){
  const $=id=>document.getElementById(id)
  const panel=$('coast'),button=$('tides'),slider=$('hours')
  let events,linked=false,chosen,origin,selection=null
  const now=minuteEpoch
  let gauge
  function show(open){
    if(open&&!gauge)gauge=import('../waitemata-tides/watch.js?v=water1')
      .then(({mountGauge})=>mountGauge($('reefGauge'),{events,auto:false}))
      .catch(()=>{$('reefGauge').textContent='Gauge unavailable'})
    gauge?.then(g=>g?.activate(!panel.hidden))
    if(open)closeEditor()
    panel.hidden=!open
    button.setAttribute('aria-expanded',open)
    $(open?'dismiss':'tides').focus()
  }
  button.onclick=()=>show(panel.hidden)
  $('dismiss').onclick=()=>show(false)
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)show(false)})
  const eventLabel=(e,t)=>e?e.kind+' '+e.clock+' · '+e.height+' m'+(dateOf(t)!==e.date?' · '+shortDate(e.date):''):'No later prediction'
  function graph(){
    const points=[]
    for(let i=0;i<=144;i++){
      const pred=heightAt(events,origin+600*i)
      if(pred)points.push((i*2).toFixed(1)+','+(74-pred.h*17).toFixed(2))
    }
    $('trace').setAttribute('points',points.join(' '))
    $('from').textContent=clockOf(origin)
    $('until').textContent=clockOf(origin+86400)
  }
  function sync(){
    const t=chosen??now(),s=events&&sampleCoast(events,t)
    if(!s){
      $('clockSummary').textContent='Outside the Auckland prediction table'
      $('readings').hidden=true;button.textContent='Auckland tides'
      linked=false;selection=null;redraw()
      return
    }
    selection=s.scene
    if(origin===undefined||t<origin||t>origin+86400||chosen==null){
      origin=chosen==null?now():t-3600
      graph()
    }
    $('readings').hidden=false
    const at=clockOf(t)+' '+zoneName(t)
    const desc=(s.now.exact?s.now.from.kind:'≈')+' '+s.now.h.toFixed(1)+' m'+(s.now.exact?'':s.now.rising?' rising':' falling')
    $('clockSummary').textContent=shortDate(dateOf(t))+' · '+at
    $('level').textContent='Predicted · '+desc
    $('elevation').textContent='Sun '+Math.round(s.alt)+'° · '+(s.alt<0?'Below horizon':'Above horizon')
    slider.value=t-origin
    slider.setAttribute('aria-valuetext',at+' · '+desc)
    $('marker').setAttribute('cx',(t-origin)/300)
    $('marker').setAttribute('cy',74-s.now.h*17)
    button.textContent='Auckland prediction · '+(chosen==null?'Now ':clockOf(t)+' ')+(s.now.exact?'':'≈')+s.now.h.toFixed(1)+' m '+(s.now.rising?'↑':'↓')
    for(const [key,event] of [['high',s.high],['low',s.low]]){
      $(key).textContent=eventLabel(event,t)
      $(key).disabled=!event
      $(key).onclick=()=>{chosen=event.t;linked=true;sync()}
    }
    $('linkCoast').textContent=linked?'Reset light & depth':'Apply tide & sunlight'
    $('linkCoast').setAttribute('aria-pressed',String(linked))
    $('harbourLink').href='../waitemata-tides/?at='+t
    redraw()
  }
  slider.oninput=()=>{chosen=origin+Number(slider.value);linked=true;sync()}
  $('now').onclick=()=>{chosen=null;linked=true;sync()}
  $('linkCoast').onclick=()=>{linked=!linked;sync()}
  if(params.get('tides')==='1')queueMicrotask(()=>show(true))
  fetch('../waitemata-tides/data/events.json').then(r=>{
    if(!r.ok)throw Error('Table unavailable')
    return r.json()
  }).then(table=>{
    events=flatten(table)
    const stamp=params.get('coast')
    if(stamp&&/^\d{10}$/.test(stamp)&&sampleCoast(events,+stamp)){
      chosen=+stamp;linked=true
    }
    sync()
    setInterval(()=>{if(!document.hidden&&chosen==null)sync()},60000)
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&chosen==null)sync()})
  }).catch(()=>{$('clockSummary').textContent='Auckland predictions unavailable. Try the full table below.'})
  return {close(){if(!panel.hidden)show(false)},scene:()=>linked?selection:null,
    unlink(){if(linked){linked=false;sync()}},timestamp:()=>linked?(chosen??now()):null}
}

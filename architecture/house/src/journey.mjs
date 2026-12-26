// A walking camera follows the clear bay through the open slider. Entry,
// inspection and loft shots deliberately remain separate fixed viewpoints.

import {summerView} from './summer-views.mjs?v=optics2'
const smooth=u=>u*u*(3-2*u)
export function walkPose(s,aspect,elapsed){
  const wide=aspect>=1,d=s.deck
  const station=(time,name)=>{
    const [eye,aim,fov]=summerView(s,name,aspect)
    const [x,y,z]=aim.map((v,j)=>v-eye[j])
    return [time,...eye,Math.atan2(x,z),Math.atan2(y,Math.hypot(x,z)),fov]
  }
  const keys=[
    station(0,'Kitchen'),station(1.1,'Kitchen'),
    station(4.1,'Doorway'),station(6.2,'Shade'),station(8.5,'Shade'),
    [10.6,.62,1.51,d-.32,-.22,-.24,wide?60:80],
    station(12.6,'Pool')
  ]
  const next=keys.findIndex(k=>k[0]>elapsed)
  const i=next<0?keys.length-1:Math.max(1,next)
  const a=keys[i-1],b=keys[i],u=smooth(Math.min(1,Math.max(0,(elapsed-a[0])/(b[0]-a[0]))))
  let [,x,y,z,yaw,pitch,fov]=a.map((v,j)=>v+(b[j]-v)*u)
  // On long plans, finish moving past the lamp before crossing the lounge.
  if(i===2&&a[3]<-2.55){
    const across=Math.max(0,Math.min(1,(z+3.18)/(b[3]+3.18)))
    x=a[1]+(b[1]-a[1])*u*smooth(across)
  }
  return {eye:[x,y,z],dir:[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],fov,done:elapsed>=12.6}
}

import {proof} from '../../../shared/design/proof.mjs?v=front1'
export function guide({canvas,controls,showView,read,change}){
  let stop=()=>{},active=false
  const bar=document.createElement('div')
  bar.className='journey'
  const button=(fn)=>{
    const b=document.createElement('button')
    b.type='button';b.onclick=fn;bar.append(b);return b
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function cancel(){
    stop();stop=()=>{};active=false
    start.textContent=summer()?'Walk to pool':'Dusk tour'
    start.setAttribute('aria-pressed','false')
  }
  const summer=()=>read().summer&&read().type==='Coastal house'
  const start=button(()=>{
    if(active){cancel();return}
    const isWalk=summer()
    if(!isWalk)change({time:'Dusk',outdoor:'On'})
    const stops=isWalk?['Kitchen','Doorway','Shade','Pool']:['Threshold','Living','Loft','Fire deck']
    let i=0
    showView(stops[0])
    active=true
    start.textContent='Stop tour'
    start.setAttribute('aria-pressed','true')
    if(!isWalk||reduced.matches){
      const timer=setInterval(()=>{
        if(++i===stops.length){cancel();return}
        showView(stops[i])
      },3600)
      stop=()=>clearInterval(timer)
      return
    }
    let id
    const begin=performance.now()
    function frame(t){
      const c=controls.object
      const pose=walkPose(read(),c.aspect,(t-begin)*.001)
      c.position.set(...pose.eye)
      controls.target.copy(c.position).addScaledVector(c.position.clone().set(...pose.dir),.02)
      c.fov=pose.fov
      c.updateProjectionMatrix()
      controls.update()
      if(pose.done){cancel();showView('Pool')}
      else id=requestAnimationFrame(frame)
    }
    id=requestAnimationFrame(frame)
    stop=()=>cancelAnimationFrame(id)
  })
  const weather=button(()=>{
    const mode=read().weather
    change({weather:mode==='Clear'?'Shower':mode==='Shower'?'After rain':'Clear'})
  })
  const shade=button(()=>{
    cancel()
    const angle=read().louvres
    change({louvres:angle==='Closed'?'Half shade':angle==='Open'?'Closed':'Open'})
    // A close view of the grill or the pool can hide the entire roof.
    const view=document.querySelector('#views [aria-pressed=true]')?.textContent
    if(!['Terrace','Shade','Arrival','Plan','Exterior','Grove'].includes(view))showView('Shade')
  })
  const light=button(()=>{
    const t=read().time
    change({time:t==='Golden hour'?'Dusk':t==='Dusk'?'Daylight':'Golden hour'})
  })
  const lid=button(()=>{change({grillLid:read().grillLid==='Open'?'Closed':'Open'});showView('Joinery')})
  const timber=button(()=>{
    const t=read().outdoorTimber
    change({outdoorTimber:t==='Smoked'?'Natural':t==='Natural'?'Charcoal':'Smoked'})
    showView('Joinery')
  })
  const bench=button(()=>{
    const t=read().stone
    change({stone:t==='Travertine'?'Basalt':t==='Basalt'?'Marble':'Travertine'})
    showView('Joinery')
  })
  function sync(){
    light.hidden=false
    light.textContent=read().time==='Golden hour'?'See dusk':read().time==='Dusk'?'See daylight':'See golden hour'
    lid.hidden=timber.hidden=bench.hidden=!summer()||read().deck<2.7
    lid.textContent=read().grillLid==='Open'?'Close grill':'Open grill'
    timber.textContent='Timber · '+read().outdoorTimber
    bench.textContent='Stone · '+read().stone

    start.hidden=!summer()&&read().type!=='Waiheke Tent House'
    if(!active)cancel()
    weather.hidden=!summer()
    weather.textContent=read().weather==='Clear'?'Start shower':read().weather==='Shower'?'Stop rain':'Dry deck'
    weather.setAttribute('aria-pressed',String(read().weather==='Shower'))
    shade.hidden=!summer()||read().deck<2.7
    shade.textContent=read().louvres==='Open'?'Close roof':read().louvres==='Closed'?'Half shade':'Open roof'
  }
  proof({bar,canvas,studio:'House studio',beforePin:cancel,describe:()=>{
    const s=read()
    const view=document.querySelector('#views [aria-pressed=true]')?.textContent
    return [s.type,view,s.time,...(summer()?[s.weather,s.louvres,s.outdoorTimber,s.stone,s.grillLid]:[s.cladding,s.roof])].filter(Boolean).join(' · ')
  }})
  bar.insertBefore(bar.lastElementChild,start.nextSibling)
  document.querySelector('#views').before(bar)
  for(const e of ['pointerdown','wheel','keydown'])canvas.addEventListener(e,cancel)
  document.querySelector('#views').addEventListener('click',cancel,true)
  for(const sel of ['#undo','#redo','#tools','#tabs'])document.querySelector(sel).addEventListener('click',cancel,true)
  document.querySelector('#tools').addEventListener('change',cancel,true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
  sync()
  return sync
}

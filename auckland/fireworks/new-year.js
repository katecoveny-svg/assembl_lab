import {createShow,towerSalute,towerCascade} from './new-year-show.js?v=2'

// Keep the dedication in memory. The previous share-by-URL handler is
// available only in the original free play controls and owns a separate field.
const length=42, defaultMessage='Happy New Year', defaultWish='May we find more time for one another.'
const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>'
const note=icon('<path d="M9 17V6l11-2v11M9 10l11-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="17" cy="15.5" rx="3" ry="2.5"/>')
const play=icon('<path fill="currentColor" stroke="none" d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/>')
const star=icon('<path d="M12 1Q12 12 2 12Q12 12 12 23Q12 12 22 12Q12 12 12 1Z" fill="currentColor"/><path d="M19 1v5m-2.5-2.5h5"/>')
const camera=icon('<path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11H2V8Z"/><circle cx="12" cy="13" r="4"/>')
const pause=icon('<path d="M8 5v14m8-14v14" stroke-width="4"/>')
const x=icon('<path d="M6 6l12 12M18 6 6 18"/>')
const down=icon('<path d="m6 9 6 6 6-6"/>')
const str=(s,n)=>[...s.normalize('NFC').trim().replace(/\s+/gu,' ')].slice(0,n).join('')
export function celebration({ready,ui,low,reduced,read,cut,resetClock,free=false,offline=false}){
 const root=document.documentElement, panel=document.createElement('section')
 panel.id='midnight'
 panel.setAttribute('aria-label','Auckland fireworks')
 // Only fixed markup and fixed SVG symbols go into the template.
 panel.innerHTML=`
 <header>
  <a id="labBrand" aria-label="Assembl Lab">assembl<span>.</span></a>
  <label class="ny-control" id="ny-camera">${camera}<span id="ny-place">View</span>${down}<select aria-label="Viewpoint" disabled></select></label>
  <button id="ny-music" aria-pressed="true">${note}<span>Music on</span></button>
 </header>
 <div id="ny-moment" aria-live="polite" aria-atomic="true"><small></small><div dir="auto"></div></div>
 <div id="ny-notice" role="status"></div>
 <footer>
  <div id="ny-title"><small>Welcoming 2027</small>
   <h1>Midnight in Auckland</h1>
   <div class="ny-row"><button id="ny-start" class="ny-main" disabled>${play}<span>Loading…</span></button>
   <button id="ny-edit">${star}Make a wish</button></div>
   <button id="ny-free" class="ny-min" disabled>Free play</button>
  </div>
  <div id="ny-run" class="ny-row" hidden>
   <button id="ny-hold" aria-label="Pause">${pause}</button>
   <div id="ny-time"><span>0:00</span><div><i></i></div>0:42</div>
   <button id="ny-close" aria-label="End show">${x}</button>
  </div>
 </footer>
 <dialog aria-labelledby="ny-label">
  <form autocomplete="off">
   <button type="button" id="ny-cancel" aria-label="Cancel">${x}</button>
   <small>31 December &nbsp; / &nbsp; Auckland</small>
   <h2 id="ny-label">A wish for 2027</h2>
   <label>In the sky <span>18 characters</span><input id="ny-message" dir="auto" maxlength="18" placeholder="Happy New Year" autofocus></label>
   <label>Your wish <span>110 characters</span><textarea id="ny-wish" dir="auto" rows="3" maxlength="110" placeholder="May we find more time for one another."></textarea></label>
   <p>Only on this screen. Your words disappear when you close the page.</p>
   <button class="ny-main" type="submit" id="ny-submit" disabled>${play}Play my show</button>
  </form>
 </dialog>`
 document.body.append(panel)
 const get=id=>panel.querySelector('#ny-'+id),select=panel.querySelector('select'),box=panel.querySelector('dialog')
 if(!offline)panel.querySelector('#labBrand').href='/'
 const back=document.createElement('button')
 back.id='ny-back';back.textContent='New Year’s Eve';document.body.append(back)
 const music=new Audio()
 music.preload='none'
 music.src=new URL('./first-light.mp3?v=1',import.meta.url).href
 let scene,score,paused=false,running=false,enabled=true,started=0,elapsed=0,noticeTimer,state='',message=defaultMessage,wish=defaultWish
 const moment=get('moment'),title=get('title'),start=get('start'),hold=get('hold'),label=start.querySelector('span'),timeline=get('time')
 const say=text=>{clearTimeout(noticeTimer);get('notice').textContent=text;noticeTimer=setTimeout(()=>get('notice').textContent='',3600)}
 const mode=isFree=>{
  free=isFree;root.classList.toggle('new-year',!free);back.hidden=!free;panel.hidden=free
  ui.open(false)
 }
 mode(free)
 function updateMusic(){
  get('music').setAttribute('aria-pressed',String(enabled))
  get('music').querySelector('span').textContent=enabled?'Music on':'Music off'
 }
 function sync(){
  if(!enabled||!running||paused||document.hidden){music.pause();return}
  try{music.currentTime=elapsed}catch{}
  music.play().catch(e=>{
   if(e.name==='AbortError'||!running||paused||!enabled)return
   enabled=false;updateMusic();say('Music unavailable. The show will continue silently.')
  })
 }
 get('music').onclick=()=>{enabled=!enabled;updateMusic();sync()}
 function words(key,heading='',text=''){
  if(key===state)return
  state=key;moment.classList.toggle('long',text.length>64);moment.querySelector('small').textContent=heading;moment.querySelector('div').textContent=text;moment.dataset.stage=key
 }
 function controls(){
  hold.innerHTML=paused?play:pause;hold.setAttribute('aria-label',paused?'Resume':'Pause')
  if(!running){timeline.querySelector('span').textContent='0:00';timeline.querySelector('i').style.transform='scaleX(0)'}
  title.hidden=running;get('run').hidden=!running;panel.classList.toggle('playing',running)
 }
 // Compose a live opening pose in the chosen view. No automatic motion
 // in reduced mode, and no timer outside the original page clock.
 let display=0
 function cover(){
  const t=read()
  display=0
  scene.begin(t)
  towerSalute(scene,t-1.53,low)
  if(!reduced)towerCascade(scene,t+1.18,low)
 }
 function interval(t){
  if(free||running||reduced||scene.stage.F.alive>(low?14:26))return false
  if(++display%3)return false
  if(display%6===3)towerSalute(scene,t,low)
  else towerCascade(scene,t,low)
  return true
 }
 function stop(replay=true){
  score?.stop();score=null;running=paused=false;sync();controls();words('');elapsed=0
  if(replay)label.textContent='Replay show'
  if(scene){cut(scene.place.id);cover();scene.draw(read())}
  resetClock()
 }
 function setPause(value){
  if(!running)return
  paused=value;resetClock();controls();sync()
 }
 function refreshLetter(){
  if(paused&&running){scene.draw(read());scene.draw(read())}
 }
 function begin(){
  if(!scene||running)return
  cut(scene.place.id);started=read();scene.startScore(started);elapsed=0;running=true;paused=false
  score=createShow(scene,{start:started,low,message,wish,onLetter:refreshLetter})
  resetClock();controls();sync();hold.focus({preventScroll:true})
 }
 start.onclick=begin
 get('close').onclick=()=>{stop();start.focus({preventScroll:true})}
 hold.onclick=()=>setPause(!paused)
 get('edit').onclick=()=>{
  get('message').value=message===defaultMessage?'':message;get('wish').value=wish===defaultWish?'':wish
  box.showModal()
 }
 get('cancel').onclick=()=>box.close()
 box.querySelector('form').onsubmit=e=>{
  e.preventDefault();if(!scene)return
  message=str(get('message').value,18)||defaultMessage;wish=str(get('wish').value,110)||defaultWish
  box.close();begin()
 }
 get('free').onclick=()=>{mode(true);resetClock();ui.say('Tap the sky.');document.getElementById('view').focus({preventScroll:true})}
 back.onclick=()=>{select.value=scene.place.id;get('place').textContent=scene.place.name;mode(false);stop(false);start.focus({preventScroll:true})}
 select.onchange=()=>{
  if(!scene)return
  score?.stop();cut(select.value);get('place').textContent=scene.place.name
  if(running){
   started=read()-elapsed;scene.startScore(started);scene.draw(read())
   score=createShow(scene,{start:started,low,message,wish,onLetter:refreshLetter})
   // The new camera has a different projection. Rebuild the last visible
   // shells and any active lettering without replaying the soundtrack.
   for(let t=Math.max(0,elapsed-7.5);t<elapsed;t+=.125)score.step(t)
   score.step(elapsed)
  }else cover()
  scene.draw(read());scene.draw(read());resetClock()
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)setPause(true)})
 window.addEventListener('pagehide',()=>{if(running)setPause(true)})
 window.addEventListener('keydown',e=>{
  if(free||box.open||!running||e.defaultPrevented||e.target===select)return
  if(e.key==='Escape')get('close').click()
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();setPause(!paused)}
 })
 ready.then(s=>{
  scene=s
  for(const place of scene.PLACES)select.add(new Option(place.name,place.id))
  select.value=scene.place.id;get('place').textContent=scene.place.name
  select.disabled=start.disabled=get('submit').disabled=get('free').disabled=false
  label.textContent='Play show'
  if(reduced)say('Motion is paused until you choose to play.')
 },()=>{box.close();mode(true);back.hidden=true;ui.say('3D unavailable. Showing the harbour still.',0)})
 return {
  cover,interval,
  get active(){return !free},
  get locked(){return !free&&(running||reduced||box.open)},
  get frozen(){return !free&&(paused||box.open||(reduced&&!running))},
  frame(t){
   if(free||!running||paused)return
   elapsed=Math.max(0,t-started)
   if(elapsed>=length){stop();start.focus({preventScroll:true});return}
   score.step(elapsed)
   timeline.querySelector('i').style.transform='scaleX('+elapsed/length+')'
   const time='0:'+String(Math.floor(elapsed)).padStart(2,'0')
   const clock=timeline.querySelector('span');if(clock.textContent!==time)clock.textContent=time
   if(elapsed>=.98&&elapsed<5.98){const digit=String(Math.ceil(5.98-elapsed));words('count'+digit,'',digit)}
   else if(elapsed>=21.2&&elapsed<28.6)words('wish','A wish for 2027',wish)
   else words('')
   if(enabled&&!music.paused&&music.readyState>=3&&Math.abs(music.currentTime-elapsed)>.38&&elapsed<41.7)music.currentTime=elapsed
  }
 }
}

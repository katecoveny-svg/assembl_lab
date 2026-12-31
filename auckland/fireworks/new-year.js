import {createClock,nextMidnight,formatCountdown} from './clock.js?v=1'
import {makeRecorder} from './recorder.js?v=1'
import {paint} from './caption.js?v=3'
import {createShow,towerSalute,towerCascade} from './new-year-show.js?v=3'

import {clean,count,limits,encode,link,angle,plan} from './wish.js?v=2'
const length=42
const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>'
const note=icon('<path d="M9 17V6l11-2v11M9 10l11-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="17" cy="15.5" rx="3" ry="2.5"/>')
const play=icon('<path fill="currentColor" stroke="none" d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/>')
const star=icon('<path d="M12 1Q12 12 2 12Q12 12 12 23Q12 12 22 12Q12 12 12 1Z" fill="currentColor"/><path d="M19 1v5m-2.5-2.5h5"/>')
const camera=icon('<path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11H2V8Z"/><circle cx="12" cy="13" r="4"/>')
const pause=icon('<path d="M8 5v14m8-14v14" stroke-width="4"/>')
const x=icon('<path d="M6 6l12 12M18 6 6 18"/>')
const down=icon('<path d="m6 9 6 6 6-6"/>')
export function celebration({ready,ui,low,reduced,read,cut,switchScene,resetClock,initial,free=false,offline=false}){
 const root=document.documentElement, panel=document.createElement('section')
 const state={sky:'auckland',...initial}
 let take=null,armed=0,rehearsing=false,photoId=0,flatCity=false,skyPlay=false
 const live=createClock()
 let story=plan(state),scene,score,running=false,paused=false,elapsed=0,started=0,display=0,key='',timer
 const music=new Audio()
 music.preload='none'
 music.src=new URL('./first-light.mp3?v=1',import.meta.url).href
 panel.id='midnight'
 panel.setAttribute('aria-label','New Year’s fireworks')
 const local=offline||location.protocol==='file:'
 const action=local?'Save wish':'Copy link'
 panel.innerHTML=`
 <header>
  <a id="labBrand" aria-label="Assembl Lab">assembl<span>.</span></a>
  <label class="ny-control" id="ny-camera">${camera}<span id="ny-place">Cinema</span>${down}<select aria-label="Viewpoint" disabled></select></label>
  <button id="ny-music" aria-pressed="false">${note}<span></span></button>
 </header>
 <div id="ny-moment" aria-live="polite" aria-atomic="true"><small dir="auto"></small><div dir="auto"></div><em dir="auto"></em></div>
 <div id="ny-notice" role="status"></div>
 <footer>
  <div id="ny-title">
   <div id="ny-skies" role="group" aria-label="Background">
    <button data-sky="auckland" disabled>Auckland</button>
    <button data-sky="aurora" disabled>Aurora</button>
    <button data-sky="photo" disabled>My photo</button>
   </div>
   <input type="file" id="ny-photo" accept="image/jpeg,image/png,image/webp" hidden>
   <button id="ny-live" class="ny-min" disabled>Midnight countdown</button>
   <h1 id="ny-head" dir="auto">Midnight in Auckland</h1>
   <div class="ny-row"><button id="ny-start" class="ny-main" disabled>${play}<span>Loading…</span></button>
   <button id="ny-edit">${star}<span>Make a wish</span></button></div>
   <div class="ny-row secondary">
    <button id="ny-video" class="ny-min" disabled>${icon('<path d="M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5"/>')}Video &amp; share</button><button id="ny-read" class="ny-min" hidden>Read wish</button>
    <button id="ny-save" class="ny-min" hidden>${action}</button>
    <button id="ny-free" class="ny-min" disabled>Free play</button></div>
  </div>
  <div id="ny-open" hidden>
   <button id="ny-done">End free play</button>
  </div>
  <div id="ny-wait" hidden>
   <small id="ny-zone-name"></small><strong id="ny-left"></strong>
   <button id="ny-disarm">Cancel countdown</button>
  </div>
  <div id="ny-progress" hidden>
   <span role="status">Preparing video…</span>
   <button id="ny-abort">Cancel</button>
  </div>
  <div id="ny-run" class="ny-row" hidden>
   <button id="ny-hold" aria-label="Pause">${pause}</button>
   <div id="ny-time"><span>0:00</span><div><i></i></div>0:42</div>
   <button id="ny-close" aria-label="End show">${x}</button>
  </div>
 </footer>
 <dialog aria-labelledby="ny-label">
  <form autocomplete="off">
   <button type="button" id="ny-cancel" aria-label="Close">${x}</button>
   <small>New Year’s Eve &nbsp; · &nbsp; 2027</small>
   <h2 id="ny-label">A wish for 2027</h2>
   <div id="ny-fields">
    <label>For <span id="ny-nto"></span><input id="ny-to" dir="auto" placeholder="Someone you love" enterkeyhint="next"></label>
    <label>Your wish <span id="ny-nsay"></span><textarea id="ny-say" dir="auto" rows="4" placeholder="What’s one moment you’d love to live again with them?" required></textarea></label>
    <label>Signed <span id="ny-nby"></span><input id="ny-by" dir="auto" placeholder="With love, …" enterkeyhint="done"></label>
    <p id="ny-hint">Only you see this until you share the ${local?'saved file':'link'}. Anyone who has it can read your words.</p>
    <button class="ny-main" type="submit" id="ny-submit" disabled>${play}Play my wish</button>
    <button type="submit" class="ny-min" id="ny-keep" disabled>Use wish &amp; return</button>
   </div>
   <div id="ny-letter" hidden>
    <h3 dir="auto"></h3><blockquote dir="auto"></blockquote><em dir="auto"></em>
    <button type="button" id="ny-again" class="ny-main">${play}Play again</button>
    <button type="button" id="ny-copy" class="ny-min">${action}</button>
   </div>
   <div id="ny-livebox" hidden>
    <label>Midnight in<select id="ny-zone">
     <option value="local">My time zone</option>
     <option value="Pacific/Auckland">Auckland</option>
     <option value="Pacific/Chatham">Chatham Islands</option>
     <option value="Australia/Sydney">Sydney</option>
     <option value="Asia/Tokyo">Tokyo</option>
     <option value="Asia/Singapore">Singapore</option>
     <option value="Asia/Kolkata">Mumbai</option>
     <option value="Europe/Paris">Paris</option>
     <option value="Europe/London">London</option>
     <option value="America/New_York">New York</option>
     <option value="America/Los_Angeles">Los Angeles</option>
     <option value="Pacific/Honolulu">Honolulu</option>
    </select></label>
    <strong id="ny-countdown"></strong><p id="ny-source"></p>
    <p>The first burst is timed for midnight on 1 January 2027. Keep this page visible and your screen awake. The timing depends on your device.</p>
    <button id="ny-arm" type="button" class="ny-main">Play at midnight</button>
    <button id="ny-rehearse" type="button" class="ny-min">Try it in 10 seconds</button>
   </div>
   <div id="ny-create" hidden>
    <label>Video format<select id="ny-size">
     <option value="1080x1920">Reels &amp; Stories · 1080 × 1920</option>
     <option value="1080x1080">Square feed · 1080 × 1080</option>
     <option value="1920x1080">Wide · 1920 × 1080</option>
    </select></label>
    <p id="ny-summary"></p>
    <p>Keep this tab visible for 42 seconds. Your video is made on this device. Save it for X, Instagram or Facebook, or share it through a supported app.</p>
    <button id="ny-record" type="button" class="ny-main">Make HD video</button>
    <p>MP4 when available, otherwise WebM. Some apps require MP4.</p>
   </div>
   <div id="ny-result" hidden>
    <video id="ny-movie" controls playsinline preload="metadata"></video>
    <p id="ny-details"></p>
    <a id="ny-download" download>Download</a>
    <button type="button" id="ny-share" hidden>Share video</button>
    <button type="button" id="ny-caption-link">Copy link for your caption</button>
    <p>The link opens the fireworks without your wish or photo.</p>
   </div>
   <div id="ny-manual" hidden><label>Copy this link<input id="ny-url" readonly></label></div>
   <div id="ny-feedback" role="status"></div>
  </form>
 </dialog>`
 document.body.append(panel)
 const get=id=>panel.querySelector('#ny-'+id), select=panel.querySelector('select'),box=panel.querySelector('dialog')
 if(!offline)panel.querySelector('#labBrand').href='/'
 const back=document.createElement('button')
 back.id='ny-back';back.textContent='New Year’s Eve';document.body.append(back)
 const moment=get('moment'),start=get('start'),hold=get('hold'),label=start.querySelector('span'),timeline=get('time')
 const say=text=>{clearTimeout(timer);get('notice').textContent=text;timer=setTimeout(()=>get('notice').textContent='',3700)}
 function mode(f){
  free=f;root.classList.toggle('new-year',!f);back.hidden=!f;panel.hidden=f;ui.open(false)
 }
 const skies=Array.from(get('skies').querySelectorAll('button'))
 const titles={auckland:'Midnight in Auckland',aurora:'Southern Lights',photo:'Under your sky'}
 const privacy=get('hint').textContent
 function home(){
  const photo=state.sky==='photo'
  get('head').textContent=state.to?'For '+state.to:titles[state.sky]
  for(const button of skies)button.setAttribute('aria-pressed',String(button.dataset.sky===state.sky))
  get('camera').hidden=state.sky!=='auckland'||flatCity
  document.getElementById('view').setAttribute('aria-label',titles[state.sky]+'. Press Enter to send up a firework.')
  get('copy').hidden=photo
  get('hint').textContent=photo?'Your photo stays on this device. To include it in your wish, make a video.':privacy
  get('head').classList.toggle('long',count(state.to)>18)
  get('edit').querySelector('span').textContent=state.say?'Edit wish':'Make a wish'
  get('save').hidden=photo||!state.say
  get('read').hidden=!state.say
 }
 function updateMusic(){
  get('music').setAttribute('aria-pressed',String(state.music))
  get('music').querySelector('span').textContent=state.music?'Music on':'Music off'
 }
 function sync(){
  if(take||!state.music||!running||paused||document.hidden){music.pause();return}
  try{music.currentTime=elapsed}catch{}
  music.play().catch(e=>{
   if(e.name==='AbortError'||!running||paused||!state.music)return
   state.music=false;updateMusic();say('Music unavailable. Continuing silently.')
  })
 }
 mode(free);home();updateMusic()
 get('music').onclick=()=>{state.music=!state.music;updateMusic();sync()}
 function fit(){
  const v=window.visualViewport
  if(v&&box.open){
   box.style.maxHeight=Math.max(120,v.height-20)+'px'
   box.style.top=v.offsetTop+Math.max(10,(v.height-box.offsetHeight)/2)+'px'
  }
  if(!key.startsWith('wish'))return
  moment.style.fontSize=''
  let px=parseFloat(getComputedStyle(moment).fontSize)
  const maxHeight=innerHeight-164
  while(px>15&&moment.offsetHeight>maxHeight)moment.style.fontSize=--px+'px'
  const center=Math.max(82+moment.offsetHeight/2,innerHeight*(innerWidth>innerHeight?.37:.29))
  moment.style.top=Math.min(innerHeight-82-moment.offsetHeight/2,center)+'px'
 }
 for(const ev of ['resize','scroll'])window.visualViewport?.addEventListener(ev,fit)
 function words(id,text='',tag='',sign=''){
  if(key===id)return
  key=id;moment.dataset.stage=id;moment.style.top=moment.style.fontSize=''
  moment.querySelector('small').textContent=tag;moment.querySelector('div').textContent=text;moment.querySelector('em').textContent=sign
  moment.classList.toggle('long',count(text)>54);panel.classList.toggle('reading',id.startsWith('wish'))
  fit()
 }
 function controls(){
  hold.innerHTML=paused?play:pause;hold.setAttribute('aria-label',paused?'Resume':'Pause')
  get('title').hidden=!!(running||take||armed||skyPlay)
  get('open').hidden=!skyPlay
  get('run').hidden=!running||!!take;get('wait').hidden=!armed
  get('progress').hidden=!take
  panel.querySelector('header').hidden=!!(take||armed||skyPlay)
  panel.classList.toggle('playing',running||!!take||skyPlay)
 }
 function cover(){
  display=0;const t=read();scene.begin(t)
  if(scene.fallback)return
  towerSalute(scene,t-1.53,low)
  if(!reduced)towerCascade(scene,t+1.18,low)
 }
 function interval(t){
  if(free||running||reduced||scene.fallback||scene.stage.F.alive>(low?14:26))return false
  if(++display%3)return false
  if(display%6===3)towerSalute(scene,t,low)
  else towerCascade(scene,t,low)
  return true
 }
 function cameraLabel(){
  select.value=state.from
  get('place').textContent=state.from==='cinema'?'Cinema':scene.place.name
 }
 function compose(){
  score?.stop()
  cut(angle(state.from,elapsed,reduced));cameraLabel()
  if(!running){cover();scene.draw(read());resetClock();return}
  started=read()-elapsed
  scene.startScore(started);scene.draw(read())
  if(!scene.fallback){
   score=createShow(scene,{start:started,low,message:story.letters,wish:state.say,onLetter:()=>{
    if(paused&&running)scene.draw(read())
   }})
   // Reproject recent launches for the new lens, keeping the music clock.
   for(let t=Math.max(0,elapsed-7.5);t<elapsed;t+=.125)score.step(t)
   score.step(elapsed)
  }
  scene.draw(read());resetClock()
 }
 function stop(){
  score?.stop();score=null;running=paused=false;elapsed=0;sync();controls();words('')
  label.textContent='Replay';compose();start.focus({preventScroll:true})
 }
 function setPause(value){
  if(!running)return
  paused=value;resetClock();controls();sync()
 }
 function begin(offset=0){
  if(!scene||running)return
  elapsed=offset;running=true;paused=false;story=plan(state)
  timeline.querySelector('span').textContent='0:00';timeline.querySelector('i').style.transform='scaleX(0)'
  controls();sync();compose();if(!take)hold.focus({preventScroll:true})
 }
 function modal(readOnly){
  sheet(readOnly?'letter':'fields','A wish for 2027')
 }
 function sheet(part,title){
  get('label').textContent=title
  for(const id of ['fields','letter','livebox','create','result'])get(id).hidden=id!==part
  get('manual').hidden=true;get('feedback').textContent=''
  if(!box.open)box.showModal()
  box.scrollTop=0;fit()
 }
 function readWish(){
  const letter=get('letter')
  letter.querySelector('h3').textContent=state.to?'For '+state.to:''
  letter.querySelector('blockquote').textContent=state.say
  letter.querySelector('em').textContent=state.by
  modal(true)
 }
 function save(){
  const tell=msg=>{if(box.open)get('feedback').textContent=msg;else say(msg)}
  if(local&&window.saveWish){
   try{window.saveWish(encode(state));tell('Open the downloaded HTML in a browser to replay it.')}
   catch{tell('This viewer can’t save files. Open the preview in your browser.')}
   return
  }
  const url=link(location.href,state)
  const manual=()=>{readWish();get('manual').hidden=false;fit();get('url').value=url;get('url').select()}
  if(!navigator.clipboard?.writeText)return manual()
  navigator.clipboard.writeText(url).then(()=>tell('Link copied. Anyone with it can read your wish.'),manual)
 }
 function countField(k){
  const input=get(k),n=count(input.value),limit=limits[k]
  get('n'+k).textContent=n+' / '+limit
  input.setCustomValidity(n>limit?'Please shorten this by '+(n-limit)+' characters.':k==='say'&&!input.value.trim()?'Write your wish first.':'')
 }
 for(const k of Object.keys(limits))get(k).oninput=()=>countField(k)
 function edit(){
  if(running||take||armed)return
  if(free){state.from=scene.place.id;mode(false);stop()}
  for(const k of Object.keys(limits)){get(k).value=state[k];countField(k)}
  modal(false);get(state.to?'say':'to').focus({preventScroll:true})
 }
 box.querySelector('form').onsubmit=e=>{
  e.preventDefault();if(!scene||!get('say').value.trim()||get('fields').hidden)return
  for(const k of Object.keys(limits))state[k]=clean(get(k).value,k)
  box.close();home()
  if(e.submitter===get('keep')){label.textContent='Play wish';start.focus({preventScroll:true})}
  else begin()
 }
 get('save').onclick=get('copy').onclick=save
 get('cancel').onclick=()=>box.close()
 get('again').onclick=()=>{box.close();begin()}
 get('edit').onclick=edit;get('read').onclick=readWish
 start.onclick=()=>begin();get('close').onclick=stop;hold.onclick=()=>setPause(!paused)
 get('free').onclick=()=>{
  if(scene.fallback){
   skyPlay=true;controls();say('Tap the sky to launch a firework.')
  }else{mode(true);ui.say('Tap the sky.')}
  resetClock();document.getElementById('view').focus({preventScroll:true})
 }
 get('done').onclick=()=>{
  skyPlay=false;get('notice').textContent='';controls();compose();start.focus({preventScroll:true})
 }
 back.onclick=()=>{state.from=scene.place.id;mode(false);stop()}
 select.onchange=()=>{if(scene){state.from=select.value;compose()}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)setPause(true)})
 window.addEventListener('pagehide',()=>{if(running)setPause(true)})
 window.addEventListener('keydown',e=>{
  if(skyPlay&&e.key==='Escape'){get('done').click();return}
  if(free||box.open||take||!running||e.defaultPrevented||e.target===select)return
  if(e.key==='Escape')stop()
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();setPause(!paused)}
 })
 // The photo remains an in-memory image. Never serialise it into a wish.
 function choose(sky,photo){
  if(!scene||running||armed||take)return
  photoId++;scene.stop()
  state.sky=sky;scene=switchScene(sky,photo)
  label.textContent=state.say?'Play wish':'Play show'
  home();compose()
  if(sky==='photo')say('Photo stays on your device. Choose Video & share to include it.')
  if(sky==='auckland'&&flatCity)say('Auckland still with animated fireworks')
 }
 for(const button of skies)button.onclick=()=>{
  if(button.dataset.sky==='photo')get('photo').click()
  else choose(button.dataset.sky)
 }
 get('photo').onchange=async()=>{
  const field=get('photo'),file=field.files[0];field.value=''
  if(!file)return
  if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>25*1024*1024)return say('Choose a JPEG, PNG or WebP under 25 MB.')
  const id=++photoId,img=new Image(),url=URL.createObjectURL(file)
  try{
   img.src=url;await img.decode()
   if(!img.naturalWidth||!img.naturalHeight)throw Error()
   if(id===photoId&&!box.open&&!free)choose('photo',img)
  }catch{say('Couldn’t read the photo. Try a different JPEG or PNG.')}
  finally{URL.revokeObjectURL(url)}
 }
 const zone=get('zone')
 const localName=Intl.DateTimeFormat().resolvedOptions().timeZone?.split('/').pop()?.replaceAll('_',' ')
 if(localName)zone.options[0].textContent='My time · '+localName
 const target=()=>nextMidnight(zone.value||'local',Date.UTC(2026,6,1))
 let midnight=target(),nextCheck=0,signature=''
 function refresh(){
  const now=live.now(),delta=(armed||midnight)-now
  if(armed&&delta<=5040&&!document.hidden){
   const offset=(5040-delta)/1000
   armed=0;controls()
   if(offset>6){say('Midnight has passed. Press play for the whole show.');return}
   begin(Math.max(0,offset));return
  }
  if(!local&&!document.hidden&&Date.now()>=nextCheck&&(!armed||delta>15000)){
   nextCheck=Date.now()+300000
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),3000)
   live.sync(abort.signal).finally(()=>clearTimeout(timer))
  }
  const countdown=formatCountdown(delta)
  const stamp=countdown+zone.value+live.source+armed
  if(stamp===signature)return
  signature=stamp
  const zoneLabel=zone.value==='local'?'Local':zone.options[zone.selectedIndex].textContent
  get('live').textContent=delta>0?zoneLabel+' midnight · '+countdown:'Happy 2027 · Choose a time zone'
  get('countdown').textContent=delta>0?countdown:'Happy 2027'
  get('source').textContent=live.source==='server'?'Synced to Assembl’s server clock.':'Using your device clock.'
  get('arm').disabled=delta<=0
  get('left').textContent=countdown
  get('zone-name').textContent=rehearsing?'Rehearsal':zoneLabel+' midnight'
 }
 zone.onchange=()=>{midnight=target();refresh()}
 get('live').onclick=()=>{refresh();sheet('livebox','Count down together')}
 function arm(test){
  const now=live.now()
  if(!test&&midnight<=now)return refresh()
  box.close();armed=test?now+10000:midnight;rehearsing=test
  if(state.music){
   music.muted=true
   music.play().then(()=>{if(!running)music.pause();music.muted=false},()=>{music.muted=false})
  }
  controls();refresh()
 }
 get('arm').onclick=()=>arm(false);get('rehearse').onclick=()=>arm(true)
 get('disarm').onclick=()=>{armed=0;controls();refresh()}
 setInterval(refresh,120)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){nextCheck=0;refresh()}})
 // Capture the rendered scene, not the page. Titles and wishes are painted
 // at the output resolution. No camera, microphone or screen capture.
 // Load the video lettering before enabling the button. Safari needs
 // recorder.start() to run directly in the tap that starts a recording.
 const recordButton=get('record')
 if(document.fonts?.load){
  recordButton.disabled=true
  recordButton.textContent='Preparing lettering…'
  Promise.allSettled([document.fonts.load('500 46px Instrument'),document.fonts.load('400 64px Instrument')]).then(()=>{
   recordButton.textContent='Make HD video'
   recordButton.disabled=false
  })
 }
 const progress=get('progress').querySelector('span')
 let movieURL=null
 function createVideo(){
  if(!scene||running||armed||take)return
  get('summary').textContent=[titles[state.sky],state.music?'Music on':'Music off',state.say?'Your wish':'Default wish'].join(' · ')
  sheet('create','Save a video')
 }
 // This is a public invitation, separate from the personal wish link.
 get('caption-link').onclick=async()=>{
  const url='https://lab.assembl.co.nz/auckland/fireworks/'
  const current=movieURL
  const resultVisible=()=>current&&current===movieURL&&box.open&&!get('result').hidden
  get('manual').hidden=true
  get('feedback').textContent=''
  try{
   await navigator.clipboard.writeText(url)
   if(resultVisible())get('feedback').textContent='Fireworks link copied. Paste it into your caption.'
  }catch{
   if(!resultVisible())return
   const field=get('url')
   field.value=url;get('manual').hidden=false;fit()
   field.focus();field.select();field.setSelectionRange(0,url.length)
  }
 }
 function releaseMovie(){
  get('movie').pause()
  get('movie').removeAttribute('src');get('movie').load()
  get('share').onclick=null;get('download').removeAttribute('href')
  if(movieURL){const prev=movieURL;setTimeout(()=>URL.revokeObjectURL(prev),60000);movieURL=null}
 }
 box.addEventListener('close',()=>{if(movieURL&&!box.open)releaseMovie()})
 function restoreScreen(job){
  if(job!==take)return
  take=null;job.wake?.release().catch(()=>{});job.canvas.remove();root.classList.toggle('recording',false)
  scene.set({ratio:0});scene.resize(innerWidth,innerHeight)
  stop()
 }
 function failed(job,err){
  if(job!==take)return
  job.rec.cancel();restoreScreen(job)
  if(err){createVideo();get('feedback').textContent=err.message||'Unable to save this take. Please retry.'}
 }
 async function finish(job){
  if(job!==take||!job.ready)return
  job.ready=false;progress.textContent='Finishing your video…'
  try{
   const blob=await job.rec.stop()
   if(take!==job)return
   const format=job.rec.extension,filename='Midnight-2027-'+job.size+'.'+format
   restoreScreen(job)
   movieURL=URL.createObjectURL(blob)
   const download=get('download')
   download.href=movieURL;download.download=filename
   download.textContent='Download '+format.toUpperCase()
   get('movie').src=movieURL
   get('details').textContent=job.size.replace('x',' × ')+' · '+(blob.size/1000000).toFixed(1)+' MB'+(format==='webm'?' · WebM may need conversion for your app.':'')
   const share=get('share')
   share.hidden=true
   try{
    const files=[new File([blob],filename,{type:blob.type})]
    if(navigator.share&&navigator.canShare?.({files})){
     share.hidden=false
     share.onclick=async()=>{
      try{await navigator.share({files})}
      catch(err){if(err.name!=='AbortError')get('feedback').textContent='Download the video, then open it in your app.'}
     }
    }
   }catch{}
   sheet('result','Your video')
  }catch(err){failed(job,err)}
 }
 async function record(){
  if(!scene||take||running||armed||recordButton.disabled)return
  const size=get('size').value,[w,h]=size.split('x').map(Number)
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h;canvas.id='ny-output'
  const job=take={canvas,size,ctx:canvas.getContext('2d',{alpha:false}),ready:false}
  job.rec=makeRecorder(canvas,{audioURL:state.music?music.src:null,monitor:true,onError:err=>failed(job,err)})
  box.close();panel.prepend(canvas);root.classList.toggle('recording',true)
  progress.textContent='Preparing video…';controls()
  try{
   scene.set({ratio:1});scene.resize(w,h,true)
   scene.stop();scene.draw(read())
   story=plan(state)
   paint(job.ctx,scene.canvas,state,story,0,scene.fallback)
   // Limit the optional screen wake lock to the active 42-second take.
   navigator.wakeLock?.request('screen').then(lock=>{
    if(take===job)job.wake=lock
    else lock.release().catch(()=>{})
   }).catch(()=>{})
   await job.rec.start()
   if(job!==take)return
   job.ready=true;begin()
  }catch(err){failed(job,err)}
 }
 get('video').onclick=createVideo
 recordButton.onclick=record
 get('abort').onclick=()=>{if(take)failed(take)}
 ready.then(s=>{
  flatCity=!!s.fallback
  if(s.noPoster&&state.sky==='auckland')state.sky='aurora'
  if(flatCity||state.sky!=='auckland')mode(false)
  scene=switchScene(state.sky)
  for(const button of skies)button.disabled=!!s.noPoster&&button.dataset.sky==='auckland'
  get('live').disabled=get('video').disabled=false
  home();refresh()
  select.add(new Option('Cinema · changing views','cinema'))
  for(const place of s.PLACES)select.add(new Option(place.name,place.id))
  cameraLabel()
  if(flatCity&&state.sky==='auckland')say('3D unavailable. Playing fireworks over an Auckland still.')
  select.disabled=start.disabled=get('keep').disabled=get('submit').disabled=get('free').disabled=false
  label.textContent=state.say?'Play wish':'Play show'
  if(reduced)say('Motion is paused until you choose to play.')
 },()=>say('Couldn’t load Auckland. Please reopen this file in a browser.'))
 return {
  cover,interval,edit,fit,
  get exporting(){return !!take},
  capture(){
   if(!take?.ready)return
   try{paint(take.ctx,scene.canvas,state,story,elapsed,scene.fallback)}
   catch(err){failed(take,err)}
  },
  get active(){return !free},
  get locked(){return !free&&!skyPlay&&(armed||take||running||reduced||box.open)},
  get frozen(){return !free&&!skyPlay&&((take&&!take.ready)||paused||box.open||(reduced&&!running))},
  frame(t){
   if(free||!running||paused)return
   elapsed=take?take.rec.elapsed():Math.max(0,t-started)
   if(take){
    if(elapsed>=length){finish(take);return}
    const sec=Math.floor(elapsed)
    if(take.second!==sec){take.second=sec;progress.textContent='Making video · 0:'+String(sec).padStart(2,'0')+' / 0:42'}
   }
   if(elapsed>=length){stop();if(state.say)readWish();return}
   if(!scene.fallback&&scene.place.id!==angle(state.from,elapsed,reduced))compose()
   score?.step(elapsed)
   if(take)return
   timeline.querySelector('i').style.transform='scaleX('+elapsed/length+')'
   const time='0:'+String(Math.floor(elapsed)).padStart(2,'0')
   const clock=timeline.querySelector('span');if(clock.textContent!==time)clock.textContent=time
   const card=story.frames.find(c=>elapsed>=c.start&&elapsed<c.end)
   moment.style.opacity=1
   if(elapsed>=.04&&elapsed<5.04){const digit=String(Math.ceil(5.04-elapsed));words('count'+digit,digit)}
   else if(card){
    words('wish'+card.start,card.text,card.tag,card.sign)
    if(!reduced)moment.style.opacity=Math.min(1,(elapsed-card.start)*2.7,(card.end-elapsed)*2.7)
   }else if(scene.fallback&&elapsed>=35.64&&elapsed<40.6)words('year','2027')
   else if(scene.fallback&&elapsed>=11.3&&elapsed<15.9&&story.letters)words('greeting',story.letters)
   else words('')
   if(state.music&&!music.paused&&music.readyState>=3&&Math.abs(music.currentTime-elapsed)>.38&&elapsed<41.7)music.currentTime=elapsed
  }
 }
}

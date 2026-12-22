const $=id=>document.getElementById(id)
const tabs=[...$('tabs').children]
const params=new URLSearchParams(location.search)
const bedLink=params.get('bed')==='1'&&!params.has('render')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const photo=$('vista'),frame=$('firstFrame')
const portrait=matchMedia('(max-aspect-ratio: 3/4)')
const captions={overview:'Alpine pond from the garden',falls:'Waterfall among the ferns',water:'Looking across the pond',meadow:'Meadow above the pond'}
function cover(name='overview'){
 if(!Object.hasOwn(captions,name))name='overview'
 const src='./walk-'+(name==='overview'?(portrait.matches?'phone':'open'):name)+'.webp'
 frame.dataset.stop=name
 frame.alt=captions[name]
 if(frame.getAttribute('src')!==src)frame.src=src
 frame.hidden=false
}
portrait.addEventListener('change',()=>{
 if(!frame.hidden&&frame.dataset.stop==='overview')cover()
})
let editor,current,world,landscape,plan,serial=0,still=reduce.matches||!!navigator.connection?.saveData
let light=new URLSearchParams(location.search).get('mode')==='light'
let surface,soft,unsupported=false
const toggle=$('quality'),listen=$('listen')
listen.onclick=async()=>{
 const enabled=listen.getAttribute('aria-pressed')!=='true'
 try{
   await world.listen(enabled)
   listen.setAttribute('aria-pressed',String(enabled))
   const label=enabled?'Mute the garden':'Listen to the garden'
   listen.setAttribute('aria-label',label);listen.title=label
   listen.querySelector('path').setAttribute('d','M3 9h4l6-5v16l-6-5H3Z'+(enabled?'M17 8q4 4 0 8m3-11q7 7 0 14':'M17 9l5 6m-5 0 5-6'))
 }catch{listen.hidden=true}
}
function motion(){
 $('still').setAttribute('aria-label',still?'Play motion':'Pause motion')
 $('still').querySelector('path').setAttribute('d',still?'M6 4L20 12 6 20Z':'M8 5v14M16 5v14')
 $('pondControls').querySelector('span').textContent=still?'Motion paused':'Tap the pond'
 world?.motion(!still)
 surface?.setRunning(light&&!still&&current==='explore')
}
$('still').onclick=()=>{still=!still;motion()}
reduce.addEventListener('change',()=>{still=reduce.matches;motion()})
const canvas=$('water'),arrival=$('arrival')
const stops=[...document.querySelectorAll('[data-view]')]
const message=$('walkStatus'),progress=$('gardenProgress')
const hide=$('hideTools')
toggle.onclick=()=>{
 light=!light
 toggle.hidden=true
 show('explore')
}
function lite(version,failed=false){
 stops.find(b=>b.dataset.view==='lake').hidden=true
 canvas.hidden=$('paths').hidden=hide.hidden=listen.hidden=true
 world?.hide()
 arrival.classList.remove('roaming','ready')
 clearView(false)
 message.hidden=true
 if(failed){
   // These are on-demand renders of the opening garden. The editor and
   // the plan remain usable even when the WebGL runtime cannot start.
   photo.hidden=$('ripple').hidden=$('pondControls').hidden=toggle.hidden=true
   arrival.classList.add('frames','ready')
   $('paths').hidden=hide.hidden=false
   stops.find(b=>b.dataset.view==='falls').textContent='Falls'
   $('walkTip').textContent='Still views · WebGL 2 needed to walk'
   const name=frame.dataset.stop||(Object.hasOwn(captions,entry?.view)?entry.view:'overview')
   cover(name)
   selection(name)
   return
 }
 poster()
 $('ripple').hidden=false
 toggle.hidden=failed
 toggle.textContent='Walk in 3D'
 soft??=Promise.all([import('./water.mjs'),photo.decode()]).then(([{spring}])=>spring($('ripple'),photo)).catch(()=>null)
 soft.then(effect=>{
   if(serial!==version)return
   surface=effect
   $('pondControls').hidden=!surface?.active
   motion()
 })
}
function selection(name){
 for(const b of stops)b.setAttribute('aria-pressed',String(b.dataset.view===name))
 arrival.classList.toggle('roaming',name!=='overview'||!unsupported&&(editor?.project.state.bed??bedLink))
}
for(const b of stops)b.onclick=()=>{
 const name=b.dataset.view
 if(!unsupported){world?.go(name);return}
 cover(name)
 selection(name)
}
function clearView(state){
 document.body.classList.toggle('scenic',state)
 const label=state?'Show controls':'Hide controls'
 hide.setAttribute('aria-label',label)
 hide.title=label
 hide.querySelector('path').setAttribute('d',state?'M4 8h4V4m12 4h-4V4M4 16h4v4m12-4h-4v4':'M8 4H4v4m12-4h4v4M8 20H4v-4m12 4h4v-4')
}
hide.onclick=()=>clearView(!document.body.classList.contains('scenic'))
window.addEventListener('keydown',e=>{
 if(current==='explore'&&e.key==='Escape')clearView(false)
})
if(matchMedia('(pointer:coarse)').matches)$('walkTip').textContent='Drag to look around · Pinch to move'
let lost=false
function availability(unavailable){
 lost=unavailable
 if(current!=='explore'||light)return
 canvas.hidden=$('paths').hidden=$('pondControls').hidden=hide.hidden=unavailable
 toggle.hidden=unavailable
 listen.hidden=unavailable||!window.AudioContext
 toggle.textContent='View photo'
 message.hidden=!unavailable
 message.classList.toggle('interrupted',unavailable)
 if(!unavailable)frame.hidden=true
 arrival.classList.toggle('ready',!unavailable)
 if(unavailable){
   clearView(false)
   cover(stops.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.view)
   progress.textContent='Still view · The garden walk needs WebGL 2'
 }
}
function poster(){
 frame.hidden=true
 photo.hidden=false
 if(photo.hasAttribute('src'))return
 photo.draggable=false
 photo.sizes='(max-width:720px) 390px, 1672px'
 photo.srcset='./spring-small.webp 1200w, ./spring.webp 1672w'
 photo.src='./spring.webp'
}
// A fresh walk needs only the garden seed. Import the editor once a
// shared garden needs decoding or the user asks to plan or paint.
async function edit(){
 editor??=await import('./paint.mjs?v=alpine2')
 return editor
}
async function stream(version){
 if(light){lite(version,unsupported);return}
 // The still camera images belong only to the fallback. The live walk
 // uses a relief mesh, a separate lake and the rock textures for this bed.
 photo.hidden=frame.hidden=true
 message.classList.remove('interrupted')
 progress.textContent='assembling'
 message.hidden=false
 $('paths').hidden=$('pondControls').hidden=hide.hidden=toggle.hidden=listen.hidden=true
 surface?.setRunning(false)
 $('ripple').hidden=true
 try{
   if(!landscape&&!canvas.getContext('webgl2',{alpha:false,antialias:false})){
     light=unsupported=true
     lite(version,true)
     return
   }
   const opening=editor?.project.state??(location.hash?null:bedLink?
     {bed:true,seed:2718281,marks:[],empty:false,hour:0}:{seed:742,marks:[],empty:false,hour:0})
   landscape??=import('./garden-runtime.mjs?v=12b093977636').then(({visit})=>
     visit(canvas,selection,availability,{bed:!!opening?.bed,opening}))
   const [scene]=await Promise.all([landscape,/^#b[12]\./.test(location.hash)?edit():null])
   world=scene
   if(version!==serial)return
   if(lost){availability(true);return}
   canvas.hidden=false
   stops.find(b=>b.dataset.view==='lake').hidden=false
   const state=editor?.project.state??opening??undefined
   $('paths').querySelector('[data-view=falls]').textContent=state?.bed?'Ferns':'Falls'
   world.show(state,!still,entry)
   entry=null
   // show() draws synchronously. Give the compositor a frame before
   // exposing the canvas, and honour any tab change during startup.
   await new Promise(requestAnimationFrame)
   if(version!==serial||lost)return
   arrival.classList.toggle('roaming',!!state?.bed||!stops[0].matches('[aria-pressed=true]'))
   availability(false)
 }catch(error){
   console.warn('Walk unavailable',error.message)
   world?.hide()
   if(version===serial){light=unsupported=true;lite(version,true)}
 }
}
async function show(page,kind){
 const version=++serial
 if(current==='paint'&&page!=='paint')editor?.closePaint()
 document.body.dataset.page=current=page
 for(const tab of tabs)tab.setAttribute('aria-pressed',String(page===tab.dataset.page))
 $('arrival').hidden=!['explore','birds'].includes(page)
 $('editor').hidden=page!=='paint'
 $('plan').hidden=page!=='plan'
 $('birds').hidden=page!=='birds'
 motion()
 if(page==='birds')poster()
 if(page==='explore'){await stream(version);return}
 clearView(false)
 world?.hide()
 canvas.hidden=true
 if(page==='birds')return
 try{
   await edit()
   if(serial!==version)return
   if(page==='paint'){await editor.openPaint(kind);return}
   const {makePlan}=await import('./plan.mjs?v=brook3')
   if(serial!==version)return
   plan??=makePlan(editor.project)
   plan.draw()
 }catch(err){
   console.error(err)
   $(page==='plan'?'planHint':'load').textContent='Unable to open this view. Reload to try again.'
 }
}
for(const tab of tabs)tab.onclick=()=>show(tab.dataset.page)
for(const b of document.querySelectorAll('[data-go],[data-tool]')){
 b.onclick=()=>{
   const page=b.dataset.go||'paint'
   show(page,b.dataset.tool)
   tabs.find(t=>t.dataset.page===page).focus({preventScroll:true})
 }
}
$('tabs').onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault()
 const tab=tabs[(tabs.indexOf(e.target)+(e.key==='ArrowLeft'?3:1))%4]
 tab.focus();tab.click()
}
const route=new URLSearchParams(location.search).get('view')
// Shared planting plans and editor deep links retain their own entry state.
let entry=!/^#b[12]\./.test(location.hash)&&(!route||route==='lake'||Object.hasOwn(captions,route))?
 {view:route,eye:new URLSearchParams(location.search).get('eye')}:null
show(tabs.some(t=>t.dataset.page===route)?route:/^#b[12]\./.test(location.hash)||(!route&&!light)?'paint':'explore')
// On a tall screen, frame either bank without stretching the landscape.
let drag
photo.onpointerdown=e=>{
 const span=photo.clientHeight*1672/941-photo.clientWidth
 if(span<12||e.button!==0||!e.isPrimary)return
 drag={start:e.clientX,offset:parseFloat(getComputedStyle(photo).objectPosition),span}
 photo.setPointerCapture(e.pointerId)
}
photo.onpointermove=e=>{
 if(!drag||!e.isPrimary)return
 const x=Math.max(0,Math.min(100,drag.offset+100*(drag.start-e.clientX)/drag.span))
 photo.style.setProperty('--shore',x+'%');surface?.align?.()
}
photo.onlostpointercapture=()=>{drag=null}
// Following another shared garden in the same document must replace the
// editor's initial seed. Local brush saves use replaceState, not hashchange.
window.addEventListener('hashchange',()=>{
 if(/^#b[12]\./.test(location.hash))location.reload()
})

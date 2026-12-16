const $=id=>document.getElementById(id)
const tabs=[...$('tabs').children]
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const photo=$('vista')
let current,water,landscape,plan,serial=0,still=reduce.matches||!!navigator.connection?.saveData
function motion(){
 $('still').setAttribute('aria-label',still?'Play motion':'Pause motion')
 $('still').querySelector('path').setAttribute('d',still?'M6 4L20 12 6 20Z':'M8 5v14M16 5v14')
 $('pondControls').querySelector('span').textContent=still?'Motion paused':'Tap the pond'
 water?.setRunning(!still&&current==='explore')
}
$('still').onclick=()=>{still=!still;motion()}
reduce.addEventListener('change',()=>{still=reduce.matches;motion()})
async function stream(){
 photo.draggable=false
 photo.sizes='(max-width:720px) 390px, 1672px'
 photo.srcset='./spring-small.webp 1200w, ./spring.webp 1672w'
 photo.src='./spring.webp'
 try{
   const [{spring}]=await Promise.all([import('./water.mjs'),photo.decode()])
   water=spring($('water'),photo)
   $('pondControls').hidden=!water.active
   motion()
 }catch{ $('pondControls').hidden=true }
}
async function show(page,kind){
 const version=++serial
 document.body.dataset.page=current=page
 for(const tab of tabs)tab.setAttribute('aria-pressed',String(page===tab.dataset.page))
 $('arrival').hidden=!['explore','birds'].includes(page)
 $('editor').hidden=page!=='paint'
 $('plan').hidden=page!=='plan'
 $('birds').hidden=page!=='birds'
 motion()
 if(!$('arrival').hidden){landscape??=stream();return}
 try{
   const editor=await import('./paint.mjs?v=spring')
   if(serial!==version)return
   if(page==='paint'){await editor.openPaint(kind);return}
   const {makePlan}=await import('./plan.mjs')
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
show(tabs.some(t=>t.dataset.page===route)?route:location.hash.startsWith('#b1.')?'paint':'explore')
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
 photo.style.setProperty('--shore',x+'%');water?.align?.()
}
photo.onlostpointercapture=()=>{drag=null}
// Following another shared garden in the same document must replace the
// editor's initial seed. Local brush saves use replaceState, not hashchange.
window.addEventListener('hashchange',()=>{
 if(location.hash.startsWith('#b1.'))location.reload()
})

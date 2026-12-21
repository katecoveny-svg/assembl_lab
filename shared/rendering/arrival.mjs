// Warm one real walkthrough only when the visitor stays at its link.
// Do not launch a hidden renderer or download the planting textures here.
export function prepareWalkthrough(){
 const connection=navigator.connection
 if(connection?.saveData||/2g|3g/.test(connection?.effectiveType)||!window.IntersectionObserver)return
 const anchors=[...document.querySelectorAll('a[href*="/showrooms/ridge/"]')]
 if(!anchors.length)return
 const prefix='/showrooms/ridge/'
 const pending=new Map()
 let started=false
 const intent=new AbortController()
 function enter(link){
   if(started||document.hidden)return
   const url=new URL(link.href)
   if(url.origin!==location.origin&&url.origin!=='https://lab.assembl.co.nz')return
   started=true
   observer.disconnect()
   intent.abort()
   for(const timer of pending.values())clearTimeout(timer)
   pending.clear()
   const hint=(href,as)=>{
     const el=document.createElement('link')
     el.rel='prefetch';el.fetchPriority='low';el.href=href;el.as=as
     if(as==='script'||as==='fetch')el.crossOrigin='anonymous'
     document.head.append(el)
   }
   // Same-site navigation hints keep the current page's module graph untouched.
   if(HTMLScriptElement.supports?.('speculationrules')){
     const rules=document.createElement('script')
     rules.type='speculationrules'
     rules.textContent=JSON.stringify({prefetch:[{source:'list',urls:[url.href]}]})
     document.head.append(rules)
   }else hint(url.href,'document')
   if(url.origin===location.origin){
     for(const module of ['app.mjs?v=joinery19','view.mjs?v=joinery19','house.mjs?v=joinery19','land.mjs?v=arrival17']){
       hint(prefix+module,'script')
     }
     // Small occupancy field and the actual opening light, only on a
     // same-origin phone visit with decompression and a fast connection.
     if(globalThis.DecompressionStream&&matchMedia('(pointer:coarse)').matches){
       hint(prefix+'enclosure18.bin','fetch')
       if(connection?.effectiveType==='4g'&&connection.downlink>=5){
         hint(prefix+'daylight16.bin','fetch')
         hint(prefix+(url.searchParams.get('dusk')==='0'?'bay-day16.bin':'bay-dusk16.bin'),'fetch')
       }
     }
   }
 }
 const observer=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries){
     clearTimeout(pending.get(target))
     pending.delete(target)
     if(isIntersecting)pending.set(target,setTimeout(()=>enter(target),600))
   }
 },{threshold:.25})
 for(const link of anchors){
   observer.observe(link)
   for(const event of ['pointerenter','focus'])link.addEventListener(event,()=>enter(link),{signal:intent.signal})
 }
}

// Standalone studios only. The app entry is module-preloaded alongside this
// small shell. Each entry awaits scene.start() before enabling its controls.
const byId=id=>document.getElementById(id)
const entry=byId('studio-entry')
// Only send a render status. The embedding window checks origin and source.
function report(type){
  if(window.parent!==window)window.parent.postMessage({type},'*')
}
const studio=entry.dataset.studio
const yacht=studio==='yacht',garden=studio==='garden'
const main=document.querySelector('main')
const canvas=byId('viewport').querySelector('canvas')
canvas.addEventListener('webglcontextlost',()=>report('assembl-tool-error'),{once:true})
const cover=byId('studio-start')
const message=cover.querySelector('span')
const query=new URLSearchParams(location.search)
const plan=garden&&query.get('mode')==='plan'
const summer=studio==='house'&&query.get('study')==='summer'
const house=summer?'coastal':query.get('house')
const pool=/^(pool|shallows)$/i.test(query.get('view'))
const title=yacht?'Yacht studio':garden?(plan?'Garden plan':pool?'Pool configurator':'Garden and pool'):
  summer?'Kiwi Summer':house==='coastal'?'Coastal House':house==='pavilion'?'Waiheke Pavilion':'Waiheke Tent House'
const style=document.createElement('style')
style.textContent=`
  #studio-start {background:radial-gradient(ellipse at 70% 5%,#fcfaf4 15%,#f2eee6 65%,#e4e7df);line-height:1.4}
  #studio-start [role=status] {font-size:clamp(21px,3vw,34px);letter-spacing:-.045em}
  #studio-start small {display:block;font:500 11px/1.6 'IBM Plex Mono',monospace;letter-spacing:.1em;margin-bottom:10px}
  #studio-start .routes {display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:0;margin-top:16px}
  #studio-start a,#studio-start button {font:500 15px/1.3 'Instrument Sans',sans-serif;letter-spacing:0;border-radius:30px;min-height:46px;display:inline-flex;align-items:center;padding:9px 17px;border:1px solid #20332e44;color:inherit;background:#fffdfb70}
  #studio-start button {color:white;background:#20332e}
  #studio-start a:hover {border-color:currentColor;background:white}
  #studio-start h2 {font-size:clamp(30px,4.6vw,62px);line-height:1.05;letter-spacing:-.055em}
  #studio-start p {font-size:16px;max-width:42ch;margin-top:12px}
  #studio-start .recovery {width:min(1390px,100%);display:grid;grid-template-columns:minmax(0,1.65fr) minmax(312px,1fr);gap:clamp(20px,4vw,72px);text-align:left;align-items:center}
  #studio-start .recovery.no-art {display:block;max-width:620px}
  #studio-start figure {position:relative;margin:0;min-width:0}
  #studio-start figure img {display:block;width:100%;max-height:58dvh;object-fit:contain;border-radius:8px}
  #studio-start details {margin-top:16px;border-block:1px solid #20332e2b;padding:4px 0}
  #studio-start summary {padding:12px 0;cursor:pointer;font-weight:500}
  #studio-start output {display:block;font-weight:500}
  #studio-start details p {font-size:14px}
  #studio-start figcaption {font-size:13px;margin-top:10px;color:#495b56}
  #studio-start #summer-fallback {position:relative;grid-template-rows:auto auto}
  #studio-start #summer-fallback svg {max-height:50dvh;height:auto}
  #studio-start #summer-fallback .summer-back {display:none}
  #studio-start .more {font-size:14px;display:flex;gap:14px;flex-wrap:wrap;margin-top:18px}
  #studio-start .more a {font-size:14px;padding:0;text-decoration:underline;text-underline-offset:4px;border:none;background:transparent}
  @media(max-width:800px){
    #studio-start{padding:18px 16px max(24px,env(safe-area-inset-bottom))}
    #studio-start .recovery {grid-template-columns:minmax(0,1fr);gap:24px;max-width:560px}
    #studio-start .more {gap:4px 16px;margin-top:10px}
  }
  #studio-start.pavilion-plate{
    --tools-space:127px;grid-template-rows:minmax(0,1fr) min(var(--tools-space),42dvh);
    grid-template-columns:minmax(0,1fr);place-items:stretch;padding:0;
    background:var(--paper,#fffdfb);color:var(--ink,#29241c)
  }
  #studio-start.pavilion-plate>img{display:block;width:100%;height:100%;object-fit:cover;min-height:0}
  #studio-start.pavilion-plate [role=status]{
    display:grid;grid-template-columns:minmax(0,1fr) auto;align-content:center;
    padding:12px clamp(16px,3vw,48px);text-align:left;column-gap:8px
  }
  #studio-start.pavilion-plate small{margin:0;text-transform:none;letter-spacing:.02em}
  #studio-start.pavilion-plate span{grid-column:1}
  #studio-start.pavilion-plate progress{grid-column:1;height:2px;width:min(22vw,176px);margin:9px 0 0}
  #studio-start.pavilion-plate a{grid-column:2;grid-row:1/4;align-self:center}
  @media(max-width:800px){#studio-start.pavilion-plate{--tools-space:183px}}
  @media(prefers-reduced-motion:reduce){
    #studio-start progress {appearance:none;border:0;background:#995842;height:2px}
    #studio-start progress::-webkit-progress-bar {background:#995842}
  }
`
document.head.append(style)
const status=message.parentElement
// These two aspect-specific captures are drawn by the same default Living
// camera. Do not imply that a saved, edited or differently lit room matches.
const outside=studio==='house'&&(!house||house==='tent')&&
    (!query.has('view')||query.get('view')?.toLowerCase()==='exterior')&&
    !location.hash&&[...query.keys()].every(k=>['house','view','brief','hero'].includes(k))
const living=studio==='house'&&house==='tent'&&query.get('view')?.toLowerCase()==='living'&&
    !location.hash&&[...query.keys()].every(k=>['house','view','brief'].includes(k))
// Studio screenshots only fit the unedited Dusk Living study. Keep
// equipment links, other times and saved parcels on the neutral loader.
const pavilion=studio==='house'&&house==='pavilion'&&query.get('view')==='living'&&
  query.get('study')==='lighting'&&query.get('time')==='dusk'&&!location.hash&&
  [...query.keys()].every(k=>['house','view','study','time','brief'].includes(k))
const pavilionPlate=()=>'/architecture/house/views/'+
  (innerWidth<innerHeight-(innerWidth<=800?239:187)?'pavilion-portrait.webp':'pavilion.webp')
if(pavilion){
  const image=new Image()
  image.alt='Waiheke Pavilion · Saved view at dusk'
  image.fetchPriority='high'
  image.onload=()=>{
    if(!status.isConnected)return
    cover.classList.add('pavilion-plate')
    cover.prepend(image)
    if(!status.querySelector('a'))link(status,'Back to the Lab','/')
  }
  image.src=pavilionPlate()
  // Start the same six selected CC0 images while the environment loads.
  // The shared cache retains textures, never these temporary materials.
  // No additional wait before entry or when opening the WebGL fallback.
  import('../../architecture/house/src/coastal-surfaces.mjs').then(({surfaces})=>{
    const {veneer,slab}=surfaces({timber:'Oak',stone:'Travertine'})
    veneer.dispose()
    slab.dispose()
  }).catch(()=>{}) // scene and fallback handle missing dependencies
}
if(living||outside){
  const image=document.createElement('img')
  image.alt=''
  image.fetchPriority='high'
  const shot=outside?'exterior':'living'
  const preview=matchMedia('(max-aspect-ratio: 4/5)').matches
    ?'/architecture/house/views/'+shot+'-portrait.jpg?v=slope4':'/architecture/house/views/'+shot+'.jpg?v=slope4'
  image.onload=()=>{
    if(!status.isConnected)return
    image.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none'
    status.style.cssText='position:relative;align-self:end;justify-self:start;text-align:left;padding:28px clamp(18px,4vw,60px);color:#fff;width:100%;box-sizing:border-box;background:linear-gradient(transparent,#120f0dc9);padding-top:80px'
    cover.style.padding='0'
    cover.prepend(image)
    status.querySelector('small').style.color='#fff'
    status.querySelector('span').style.cssText='font-size:clamp(22px,3.5vw,46px);font-weight:400;color:#fff;letter-spacing:-.035em'
    status.querySelector('progress').style.cssText='height:2px;width:min(200px,46vw);margin:14px 0;accent-color:#fff'
  }
  image.src=preview
}
const stage=document.createElement('small')
status.prepend(stage)
message.textContent=title
stage.textContent='assembling'
// The renderer marks its own canvas when WebGL initialisation starts.
// Leave progress indeterminate rather than estimating a download percentage.
const observer=new MutationObserver(()=>{
  if(canvas.hasAttribute('data-engine'))stage.textContent='assembling the first view'
})
observer.observe(canvas,{attributes:true,attributeFilter:['data-engine']})

function link(parent,label,href){
  const a=document.createElement('a')
  a.href=href
  a.textContent=label
  parent.append(a)
  return a
}

function artwork(){
  if(pavilion)return [pavilionPlate(),'Waiheke Pavilion · Dusk lighting study']
  if(living)return ['/architecture/house/views/living.jpg','Waiheke Tent House · Design by Chris Tate · Approximate reconstruction']
  if(yacht)return ['boat-studio.jpg','Yacht exterior']
  if(garden)return pool?['swim-studio.jpg','Pool study']:['garden-1280.webp','Courtyard garden']
  if(house==='pavilion')return ['lighting-studio.jpg','Pavilion lighting']
  if(house==='coastal')return [null,'Coastal terrace illustration']
  return ['tent-studio.jpg','Waiheke Tent House · Design by Chris Tate']
}

// The same footprint calculation used by the yacht tour works without
// WebGL. Only load the calculator when the yacht actually needs recovery.
async function platformCheck(controls){
  const {craft,space,defaults}=await import('../../architecture/yacht/src/equipment.mjs')
  const {initial}=await import('../../architecture/yacht/src/model.mjs')
  const details=document.createElement('details')
  details.innerHTML=`
    <summary>Check a tender footprint in 2D</summary>
    <label>Tender<select></select></label>
    <label>Platform<select><option value="0">Standard</option><option value="0.4">Add 400 mm</option></select></label>
    <output aria-live="polite"></output>
    <p>20.4 m concept with 50 mm per edge. Check loads, access and stability with your builder.</p>`
  const [cargo,extension]=details.querySelectorAll('select')
  const output=details.querySelector('output')
  for(const name of Object.keys(craft))cargo.add(new Option(name,name))
  if(query.get('load')==='spark'||query.get('cargo')===cargo.options[1]?.value)cargo.selectedIndex=1
  if(query.get('extension')==='0.4')extension.value='0.4'
  const mm=n=>Math.abs(n)+' mm '+(n<0?'short':'spare')
  function refresh(){
    const f=space({...defaults,...initial(),cargo:cargo.value,extension:Number(extension.value)})
    output.textContent='Across '+mm(f.side)+' · Depth '+mm(f.end)
  }
  details.addEventListener('change',refresh)
  refresh()
  controls.after(details)
}

function recovery(reason){
  if(pavilion)cover.classList.remove('pavilion-plate')
  main.inert=true
  const options=new URL(location.href)
  cover.innerHTML=`
    <div class="recovery" role="region" aria-labelledby="recovery-title">
      <figure><figcaption></figcaption></figure>
      <div>
        <small></small>
        <h2 id="recovery-title" tabindex="-1"></h2>
        <p role="alert"></p>
        <div class="routes"></div>
        <div class="more" role="navigation" aria-label="Other studio views"></div>
      </div>
    </div>`
  const card=cover.querySelector('.recovery')
  const figure=cover.querySelector('figure')
  const controls=cover.querySelector('.routes')
  const more=cover.querySelector('.more')
  const illustration=byId('summer-fallback')
  const [file,label]=artwork()
  cover.querySelector('small').textContent=illustration?'Interactive illustration':file?'Saved render':'Illustration'
  cover.querySelector('h2').textContent=title
  cover.querySelector('p').textContent=reason
  if(illustration){
    figure.replaceChildren(illustration)
  }else{
    const picture=new Image()
    picture.alt=label
    picture.onerror=()=>{
      figure.remove()
      card.classList.add('no-art')
      cover.querySelector('small').textContent='Assembl Lab'
    }
    figure.querySelector('figcaption').textContent=label+(file&&!pavilion?' · Earlier concept':'')
    figure.prepend(picture)
    picture.src=file?(file.startsWith('/')?file:'/catalogue/media/'+file):'/lab/ui/terrace.svg'
  }
  const retry=document.createElement('button')
  retry.type='button'
  retry.textContent=plan?'Retry plan':'Retry 3D'
  retry.onclick=()=>location.reload()
  controls.append(retry)
  if(garden){
    if(plan)options.searchParams.delete('mode')
    else options.searchParams.set('mode','plan')
    link(controls,plan?'Open 3D studio':'Edit in 2D',options.href)
  }else if(yacht){
    if(query.get('tour')!=='1')link(controls,'Open 3D tour','?tour=1')
    platformCheck(controls).catch(error=>console.warn('Platform calculator unavailable',error))
    link(more,'Saloon in 3D','?view=saloon')
    link(more,'Upper helm in 3D','?view=upper%20helm')
  }else{
    if(house!=='pavilion'&&house!=='coastal')link(controls,'LINZ site plan','./site.html'+location.hash)
    if(!summer)link(more,'Explore Kiwi Summer','?house=coastal&study=summer')
    if(house==='coastal')link(more,'Garden plan','/nz-planting-studio/garden-pool/?mode=plan')
  }
  link(more,'Back to the Lab','/')
  main.hidden=true
  main.style.display='none'
}

const slow=setTimeout(()=>{
  if(pavilion&&status.querySelector('a'))return
  const help=document.createElement('div')
  help.className='routes'
  link(help,'Back to the Lab','/')
  if(garden&&!plan){
    const url=new URL(location.href)
    url.searchParams.set('mode','plan')
    link(help,'Open 2D plan',url.href)
  }
  status.append(help)
},12000)

try{
  await import(entry.href)
  // The existing apps catch renderer failures themselves. A resolved module
  // alone is insufficient to prove that a frame and working editor exist.
  if(canvas.style.visibility!=='visible'||byId('toggle').disabled||byId('toggle').hidden){
    recovery(plan?'The drawing could not open. Try loading it again.':'The 3D scene could not open. Check WebGL 2 support and your connection, then retry.')
  }else{
    main.inert=false
    cover.remove()
    requestAnimationFrame(()=>requestAnimationFrame(()=>report('assembl-tool-ready')))
  }
}catch(error){
  console.error('Studio startup failed',error)
  recovery('The studio files could not load. Check your connection, then retry.')
}finally{
  if(cover.isConnected)report('assembl-tool-error')
  observer.disconnect()
  clearTimeout(slow)
}

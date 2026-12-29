import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {preflight,glbLimit,localCell} from './glb.mjs'
import {csv,download,clamp,playhead} from '../../shared/decision.mjs'
import {selections,lightNames,parseRate,money,scopes,basis} from '../../shared/specification.mjs'
import {swatch,icon} from './panels.mjs'

const choices=[0,1,2,3,6,7,8,9,10,11]
const markup='<div class="model-top"><div class="row"><div><span class="ref">Material Atelier</span><h2>Private model</h2></div>'+
  '<button class="icon" id="localClose" aria-label="Close private model">'+icon('cross')+'</button></div></div>'+
  '<div id="modelStart"><h3>Bring a model into the review</h3><p>Open a static GLB exported from your design software. Include perspective cameras in scene order for a walkthrough. Without cameras you can orbit the model.</p>'+
  '<p>Keep the file on your device. Only open a model you are authorised to review. Nothing is uploaded, saved to the browser or added to a link. Closing this panel discards the study.</p>'+
  '<p>Up to 24 MiB and 450,000 triangles. Embed PNG or JPEG textures. Export without compression, animation or linked files. Use separate named materials for the finishes you want to edit.</p>'+
  '<label class="button ink">Choose GLB<input id="localFile" type="file" accept=".glb,model/gltf-binary"></label>'+
  '<output id="modelError" role="status"></output></div>'+
  '<div id="modelStudy" hidden><section class="model-stage">'+
  '<canvas tabindex="0" id="localCanvas" aria-label="Local model. Tap a surface, drag to look. Arrow keys look around."></canvas>'+
  '<div class="control group"><button id="localA" aria-pressed="true">A</button><button id="localB" aria-pressed="false">B</button>'+
  '<label class="pick"><span id="modelLightName">Neutral</span>'+icon('down')+'<select id="modelLight" aria-label="Model light"><option>Daylight</option><option>Dusk</option><option selected>Neutral</option></select></label></div>'+
  '<div class="control model-motion"><button id="modelPlay">Play</button><input id="modelWalk" type="range" min="0" max="1000" value="0" aria-label="Local view position">'+
  '<button id="modelReset" class="icon" aria-label="Centre camera">'+icon('target')+'</button></div></section>'+
  '<div class="model-body"><span class="eyebrow" id="modelSummary"></span>'+
  '<label class="formLabel">Surface in model<select id="modelPart"></select></label>'+
  '<div class="row"><button id="modelPin" class="outline">Shortlist A</button><button id="modelUndo">Undo</button></div>'+
  '<label class="formLabel">Finish palette<select id="localKind"></select></label>'+
  '<div id="localOptions" class="stack"></div>'+
  '<output id="localMessage" role="status"></output>'+
  '<p class="small">Applies to all faces with the selected material. Model UV scale and colour are indicative. No example prices or quantities are carried over.</p>'+
  '<details id="localRate"><summary>Quantity &amp; rate</summary>'+
  '<form id="localPricing" class="quote"><label>Quantity<input inputmode="decimal" id="localQuantity" placeholder="Unmeasured"></label>'+
  '<label>Unit<select id="localUnit"><option>m²</option><option>m</option><option>each</option><option>set</option></select></label>'+
  '<label class="full">Price source<select id="localBasis"><option>Practice allowance</option><option>Supplier quote · entered</option><option selected>Unpriced</option></select></label>'+
  '<label class="full">Basis<select id="localScope"><option>Supply only</option><option>Supply and install</option><option>Install only</option></select></label>'+
  '<label class="full">NZD per unit incl GST<input inputmode="decimal" id="localAmount"></label>'+
  '<label class="full">Source date<input type="date" id="localDate" min="2000-01-01" max="2099-12-31"></label>'+
  '<button class="ink full">Set this line</button></form><output id="localWarn" role="alert"></output></details>'+
  '<p id="localDiff"></p><p id="localTotal"></p>'+
  '<button class="button ink" id="localExport">Export selections CSV</button>'+
  '<p class="small">This local file includes your material names and any rates you enter. No entry is an approval. Check dimensions and scope before relying on it.</p></div></div>'

function style(){
  if(document.getElementById('modelStyle'))return
  const link=document.createElement('link')
  link.rel='stylesheet';link.id='modelStyle';link.href=new URL('model.css',import.meta.url).href
  document.head.append(link)
}
export function mountModel(dialog){
  if(dialog.open)return
  style()
  dialog.innerHTML=markup
  const $=k=>dialog.querySelector('#'+k),set=(k,v)=>{$(k).textContent=v}
  const canvas=$('localCanvas')
  const resources=new Set(),replacements=new Map()
  const abort=new AbortController(),signal=abort.signal
  let scene,camera,renderer,model,environment,lighting,box,anchor,extent,views,groups,observer,renderId=0
  let t=0,side=0,i=0,light=2,pan=0,tilt=0,zoom=1,drag,clock,undo=[],drawn=false
  const option=(name,value)=>new Option(name,String(value))
  const current=()=>groups[i].lines[side]
  const original=()=>({item:-1,j:-1,pin:false,qty:null,unit:0,kind:2,scope:0,cents:null,date:''})
  const remember=()=>{
    undo.push([i,side,{...current()}]);if(undo.length>50)undo.shift()
  }
  const total=r=>r.qty==null||r.cents==null?null:Math.round(r.qty*r.cents/100)
  const amount=n=>n==null?'':(n/100).toFixed(2)
  const name=r=>r.item<0?'Original material':selections[r.item].options[r.j].name
  const code=r=>r.item<0?'Source':selections[r.item].options[r.j].code
  const costOf=g=>{
    const [a,b]=g.lines
    if(total(a)==null||total(b)==null||a.scope!==b.scope||a.unit!==b.unit||a.qty!==b.qty)return null
    return total(b)-total(a)
  }
  const label=r=>r.pin?'Shortlisted':'For review'
  const units=['m²','m','each','set']
  const error=message=>set('modelError',message)
  dialog.showModal()
  $('localClose').onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{
    abort.abort()
    clock?.pause()
    observer?.disconnect()
    cancelAnimationFrame(renderId)
    for(const item of resources){item.dispose?.();if(item.isTexture)item.image?.close?.()}
    environment?.dispose();renderer?.dispose()
    // The renderer is used only in this dialog. Release its context on close
    // so repeated reviews do not evict the main Coastal House canvas.
    renderer?.forceContextLoss()
    dialog.replaceChildren()
  },{once:true})
  function request(){
    if(!signal.aborted&&!renderId)renderId=requestAnimationFrame(draw)
  }
  function position(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(h<5||w<5)return false
    // A computer draws an imported model at the screen's own ratio, turning or still.
    const small=matchMedia('(pointer:coarse)').matches
    const dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt((small?(clock.playing?395000:1560000):5300000)/(w*h)))
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr))renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false)
    camera.aspect=w/h
    camera.zoom=zoom
    if(views.length){
      const q=t/1000*(views.length-1),n=Math.min(Math.floor(q),views.length-1),a=views[n],b=views[n+1]||a,f=q-n
      camera.position.lerpVectors(a.p,b.p,f)
      camera.quaternion.slerpQuaternions(a.q,b.q,f)
      camera.fov=T.MathUtils.lerp(a.fov,b.fov,f)
      camera.rotateY(pan+(views.length===1?-t/1000*Math.PI*2:0))
      camera.rotateX(tilt)
    }else{
      const theta=Math.PI*.18+t/1000*Math.PI*2+pan
      camera.fov=48
      const radius=extent*.56/Math.sin(Math.min(.419,Math.atan(Math.tan(.419)*camera.aspect)))
      const phi=clamp(1.27+tilt,.12,Math.PI-.12)
      camera.position.setFromSphericalCoords(radius,phi,theta).add(anchor)
      camera.lookAt(anchor)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return true
  }
  function draw(){
    renderId=0
    if(signal.aborted||!model||!position())return
    lighting.sky.color.set([0xf1f7ff,0xffd9ba,0xffffff][light])
    lighting.sky.intensity=[.64,.35,.78][light]
    lighting.sun.color.set([0xffebcd,0xffb278,0xf4f5ff][light])
    lighting.sun.intensity=[2.33,2.53,1.68][light]
    lighting.sun.position.set(...[[5,3,4],[7,1.6,2],[3,2,5]][light]).normalize().multiplyScalar(extent*1.4).add(anchor)
    scene.environmentIntensity=[.38,.17,.47][light]
    scene.background.set([0xe6e9eb,0x645866,0xe7e5e0][light])
    renderer.render(scene,camera)
    if(!drawn){drawn=true;dialog.dataset.ready='true'}
    canvas.dataset.tick=String(t)
  }
  function apply(g){
    const r=g.lines[side]
    if(r.item<0){for(const m of g.meshes)m.material=g.material;return}
    const key=g.id+'/'+r.item+'/'+r.j
    let material=replacements.get(key)
    if(!material){
      const o=selections[r.item].options[r.j]
      material=g.material.clone()
      material.color?.set(o.colour)
      material.map=null;material.normalMap=null;material.bumpMap=null;material.roughnessMap=null
      material.roughness=r.item===3?.42:r.item===11?.34:.83
      material.metalness=r.item===11?.64:0
      material.metalnessMap=null
      material.emissive?.set(0);material.emissiveMap=null
      if(o.texture&&g.meshes.every(m=>m.geometry.attributes.uv)){
        const texture=new T.TextureLoader().load(o.texture,request,undefined,()=>{
          if(!signal.aborted)set('localMessage','Material map unavailable. Showing the base colour.')
        })
        texture.colorSpace=T.SRGBColorSpace;texture.flipY=false
        texture.wrapS=texture.wrapT=T.RepeatWrapping
        material.map=texture
        if(r.j!==2)material.color?.set(0xffffff)
        resources.add(texture)
      }
      replacements.set(key,material);resources.add(material)
    }
    for(const m of g.meshes)m.material=material
  }
  function update(){
    const r=current(),g=groups[i]
    $('localA').setAttribute('aria-pressed',String(side===0))
    $('localB').setAttribute('aria-pressed',String(side===1))
    $('modelPart').selectedIndex=i
    $('modelUndo').disabled=!undo.length
    const letter=side?'B':'A'
    set('modelPin',r.pin?'Remove '+letter:'Shortlist '+letter)
    const k=+$('localKind').value
    $('localOptions').innerHTML='<button class="outline" data-finish="-1">Original material</button>'+selections[k].options.map((o,j)=>
      '<button class="cat" data-finish="'+j+'">'+swatch(k,j,'chip')+'<span>'+o.name+'<small>'+o.code+'</small></span>'+
      (r.item===k&&r.j===j?icon('tick'):'')+'</button>').join('')
    const hasUv=g.meshes.every(m=>m.geometry.attributes.uv)
    set('localMessage',letter+' · '+name(r)+' · '+label(r)+(r.item>=0&&!hasUv&&selections[r.item].options[r.j].texture?' · colour only, no model UVs':''))
    $('localQuantity').value=amount(r.qty);$('localAmount').value=amount(r.cents)
    $('localDate').value=r.date
    $('localUnit').selectedIndex=r.unit;$('localScope').selectedIndex=r.scope;$('localBasis').selectedIndex=r.kind
    $('localAmount').disabled=r.kind===2
    set('localWarn','')
    const differences=groups.map(costOf).filter(v=>v!=null)
    set('localTotal','B − A · '+(differences.length?money(differences.reduce((a,b)=>a+b,0),true):'Unpriced')+' · '+differences.length+' of '+groups.length+' like-for-like materials, NZD incl GST')
    set('localDiff',letter+' · '+(total(r)==null?'Unpriced':money(total(r))+' · '+scopes[r.scope]))
    request()
  }
  function focus(index){
    i=index
    if(current().item>=0)$('localKind').value=current().item
    update()
  }
  function toggle(k){
    side=k
    groups.forEach(apply)
    focus(i)
  }
  function stop(){
    clock.pause();request();set('modelPlay','Play')
  }
  function controls(){
    const mode=views.length>1?'Camera walk':views.length===1?'Look around':'Orbit'
    set('modelSummary',views.length+' cameras · '+mode+' · '+groups.length+' materials')
    for(const k of choices)$('localKind').add(option(selections[k].name,k))
    for(const g of groups)$('modelPart').add(option(g.name,g.id))
    $('modelPart').onchange=e=>focus(+e.target.value)
    $('localKind').onchange=update
    $('localA').onclick=()=>{stop();toggle(0)}
    $('localB').onclick=()=>{stop();toggle(1)}
    $('modelPin').onclick=()=>{remember();current().pin=!current().pin;update()}
    $('modelUndo').onclick=()=>{
      if(!undo.length)return
      const [index,k,r]=undo.pop()
      groups[index].lines[k]=r;i=index;toggle(k)
    }
    $('localOptions').onclick=e=>{
      const b=e.target.closest('[data-finish]')
      if(!b)return
      const j=+b.dataset.finish,k=j<0?-1:+$('localKind').value,r=current()
      if(r.item===k&&r.j===j)return
      remember()
      groups[i].lines[side]={...original(),item:k,j,qty:r.qty,unit:r.unit,scope:r.scope}
      apply(groups[i]);update()
    }
    $('localBasis').onchange=e=>$('localAmount').disabled=e.target.selectedIndex===2
    $('modelLight').onchange=e=>{light=e.target.selectedIndex;renderer.shadowMap.needsUpdate=true;set('modelLightName',lightNames[light]);request()}
    $('localPricing').onsubmit=e=>{
      e.preventDefault()
      try{
        const qty=$('localQuantity').value.trim()?parseRate($('localQuantity').value):null
        const unit=$('localUnit').selectedIndex,scope=$('localScope').selectedIndex,kind=$('localBasis').selectedIndex,date=$('localDate').value
        const cents=kind===2?null:parseRate($('localAmount').value)
        if(qty===0||qty!=null&&qty>90000000)throw Error('Enter a measured positive quantity up to 900,000.')
        if(kind!==2&&!date)throw Error('Add the source date for this rate.')
        remember();Object.assign(current(),{qty,unit,scope,kind,date,cents});update()
        $('localRate').open=false
      }catch(err){set('localWarn',err.message)}
    }
    $('localExport').onclick=()=>{
      const rows=[['Model material','Material ID','Scheme','Study option ID','Finish','Status','Quantity','Unit','NZD per unit incl GST','Price source','Source date','Scope','Line NZD incl GST','B minus A on matched rows','Light','Travel (%)']]
      groups.forEach(g=>g.lines.forEach((r,k)=>rows.push([localCell(g.name),'M'+String(g.id+1).padStart(3,'0'),k?'B':'A',code(r),name(r),label(r),
        amount(r.qty),units[r.unit],amount(r.cents),basis[r.kind],r.date,scopes[r.scope],amount(total(r)),k?amount(costOf(g)):'',lightNames[light],t/10])))
      download(new Blob(['\uFEFF'+csv(rows)],{type:'text/csv;charset=utf-8'}),'Model-Selections.csv')
    }
    clock=playhead({get:()=>t/10,set:value=>{t=Math.round(value*10);$('modelWalk').value=t;request()},step:.1,duration:Math.max(14000,views.length*4000),done:stop})
    $('modelPlay').onclick=()=>{if(clock.playing)stop();else{clock.play();set('modelPlay','Pause')}}
    $('modelWalk').oninput=e=>{stop();t=+e.target.value;request()}
    $('modelReset').onclick=()=>{pan=tilt=0;zoom=1;request()}
    canvas.onpointerdown=e=>{
      if(e.button||drag)return
      stop()
      drag={x:e.clientX,y:e.clientY,pan,tilt,id:e.pointerId}
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(Math.hypot(dx,dy)<5)return
      drag.moved=true;pan=drag.pan+dx*.007;tilt=clamp(drag.tilt+dy*.006,-1.4,1.4);request()
    }
    canvas.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return
      if(!drag.moved){
        const ray=new T.Raycaster(),r=canvas.getBoundingClientRect()
        ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera)
        const touch=ray.intersectObject(model,true).find(hit=>hit.object.isMesh)
        if(touch)focus(groups.findIndex(g=>g.meshes.includes(touch.object)))
      }
      drag=null;request()
    }
    canvas.onlostpointercapture=()=>{drag=null}
    canvas.onwheel=e=>{
      if(!e.ctrlKey){e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.4,5);request()}
    }
    canvas.onkeydown=e=>{
      const key=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].indexOf(e.key)
      if(key<0)return
      e.preventDefault()
      pan+=[.06,-.06,0,0,0,0][key]
      tilt=clamp(tilt+[0,0,.06,-.06,0,0][key],-1.4,1.4)
      zoom=clamp(zoom+[0,0,0,0,.1,-.1][key],.4,5);request()
    }
    observer=new ResizeObserver(request);observer.observe(canvas)
    update()
  }
  async function open(file){
    if(!file||file.size>glbLimit||!/\.glb$/i.test(file.name))throw Error('Choose a self-contained GLB up to 24 MiB.')
    const bytes=await file.arrayBuffer()
    signal.throwIfAborted()
    preflight(bytes)
    if(!canvas.getContext('webgl2',{alpha:false,antialias:true}))throw Error('Browser 3D is unavailable on this device. You can still review the example schedule.')
    const manager=new T.LoadingManager()
    manager.setURLModifier(url=>{
      if(!url.startsWith('blob:'+location.origin+'/'))throw Error('Only embedded images are supported.')
      return url
    })
    const gltf=await new GLTFLoader(manager).parseAsync(bytes,'')
    signal.throwIfAborted()
    model=gltf.scene
    model.updateMatrixWorld(true)
    box=new T.Box3().setFromObject(model)
    anchor=box.getCenter(new T.Vector3());extent=box.getSize(new T.Vector3()).length()
    if(!Number.isFinite(extent)||extent<.005||extent>50000)throw Error('Check the scale of the model in metres.')
    views=[];groups=[]
    model.traverse(o=>{
      if(o.isPerspectiveCamera)views.push({p:o.getWorldPosition(new T.Vector3()),q:o.getWorldQuaternion(new T.Quaternion()),fov:clamp(o.fov,15,110)})
      if(o.isLight)o.visible=false
      if(!o.isMesh)return
      o.castShadow=!o.material.transparent
      o.receiveShadow=true
      resources.add(o.geometry);resources.add(o.material)
      for(const value of Object.values(o.material))if(value?.isTexture)resources.add(value)
      let g=groups.find(g=>g.material===o.material)
      if(!g){
        const name=String(o.material.name||'Surface '+(groups.length+1)).slice(0,110)
        g={material:o.material,id:groups.length,name,meshes:[],lines:[original(),original()]};groups.push(g)
      }
      g.meshes.push(o)
    })
    if(!groups.length||groups.length>384)throw Error('Check the active scene and material count.')
    scene=new T.Scene();scene.background=new T.Color(0xe7e5e0)
    scene.add(model)
    renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true})
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=.855
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
    lighting={sky:new T.HemisphereLight(0xffffff,0xded1bf,1.1),sun:new T.DirectionalLight(0xffffff,2.1)}
    const sun=lighting.sun,range=extent*.58
    sun.target.position.copy(anchor)
    sun.castShadow=true
    sun.shadow.mapSize.setScalar(innerWidth<650?1024:2048)
    Object.assign(sun.shadow.camera,{near:extent*.024,far:extent*3.5,left:-range,right:range,top:range,bottom:-range})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias=extent*.00058
    sun.shadow.bias=-.00014
    resources.add(sun.shadow)
    scene.add(lighting.sky,sun,sun.target)
    const pmrem=new T.PMREMGenerator(renderer),env=new RoomEnvironment()
    environment=pmrem.fromScene(env,.026)
    env.dispose();pmrem.dispose()
    scene.environment=environment.texture
    camera=new T.PerspectiveCamera(50,1,Math.max(.0003,extent/15000),Math.max(extent*60,...views.map(v=>v.p.distanceTo(anchor)+extent*3)))
    $('modelStudy').hidden=false;$('modelStart').hidden=true
    controls()
  }
  dialog.dataset.ready='false'
  $('localFile').onchange=async e=>{
    const input=e.target
    input.disabled=true;error('Opening on this device…')
    try{await open(input.files[0])}
    catch(err){
      if(signal.aborted)return
      error(err.message?.startsWith('Use ')||/^(Choose|Check|Export|Only|External|Browser|Embed)/.test(err.message)?err.message:'This model could not be opened. Try an uncompressed GLB 2.0 with embedded geometry.')
      input.disabled=false;input.value=''
    }
  }
}

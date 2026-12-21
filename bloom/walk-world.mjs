import * as T from '../lab/v3/r187/three.mjs'
import {habitat,lens} from './habitat.mjs?v=brook3'
import {wildlife} from './animals.mjs?v=brook3'
import {walkCamera} from './walk-camera.mjs?v=fern1'
import {createWater} from './walk-water.mjs?v=fern1'
import {plantBeds} from './walk-bed.mjs?v=fern1'
import {makeBank,clearing} from './walk-bank.mjs?v=fern1'
import {stillBank} from './walk-cache.mjs?v=fern1'
import {canopy} from './walk-light.mjs?v=fern1'
import {soundscape} from './walk-sound.mjs'
import {makeSpring} from './walk-spring.mjs?v=spring3'

export async function visit(canvas,notify,onLoss,{embedded=false,bed=false}={}){
 const context=canvas.getContext('webgl2',{alpha:false,antialias:false})
 if(!context)throw Error('WebGL 2 unavailable')
 let sound,listening=false,wet=false
 const compact=matchMedia('(pointer:coarse), (max-width:720px)').matches
 const renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:false})
 const loader=new T.TextureLoader()
 const assets=await Promise.all([
   new URL('./clearing.webp',import.meta.url).href,
   ...(bed?[]:[new URL('./falls.webp',import.meta.url).href])
 ].map(async url=>{
   const tex=await loader.loadAsync(url)
   tex.colorSpace=T.SRGBColorSpace
   tex.anisotropy=Math.min(compact?2:4,renderer.capabilities.getMaxAnisotropy())
   return tex
 }))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.045,95)
 const light=new T.DirectionalLight(0xffeed1,2.08)
 light.position.set(4.6,5.2,-3.9)
 const skyLight=new T.HemisphereLight(0xe8f1fc,0x787661,1.72)
 for(const o of [light,skyLight,camera])o.layers.enableAll()
 scene.add(light,skyLight)
 const cache=stillBank(T,renderer,scene,camera)
 clearing(T,scene,assets[0])
 const space=new T.Group()
 scene.add(space)
 const wind={value:0},plane=new T.Plane(new T.Vector3(0,1,0),0),ray=new T.Raycaster()
 let water,plants,visitors,spring,signature,shadow,latest
 let running=false,playing=false,frame=null,dirty=true,previous=0,impulse=0,clock=0,surfaceTime=0
 let slow=0,limited=false,travelling=false
 const ext=context.getExtension('WEBGL_debug_renderer_info')
 const software=!!ext&&/swiftshader|llvmpipe|software/i.test(context.getParameter(ext.UNMASKED_RENDERER_WEBGL))
 let budget=software?900000:compact?1250000:2450000,avg=0,count=0,loss=false
 const rig=walkCamera(T,camera,canvas,notify,(x,y)=>{
    ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),camera)
    const hit=ray.ray.intersectPlane(plane,new T.Vector3())
    if(water?.tap(hit)){impulse=2.48;queue()}
 },embedded)
 function size(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   camera.fov=lens(w/h);camera.aspect=w/h;camera.updateProjectionMatrix()
   const d=Math.min(Math.max(window.devicePixelRatio||1,software||compact?1:1.35),Math.sqrt((travelling&&software?Math.min(budget,490000):budget)/(w*h)))
   const width=Math.round(w*d),height=Math.round(h*d)
   if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
   dirty=true
   queue()
 }
 function empty(){
   water?.dispose()
   shadow?.dispose()
   plants?.dispose()
   const materials=new Set(),geometries=new Set()
   space.traverse(o=>{if(o.isMesh||o.isPoints){materials.add(o.material);geometries.add(o.geometry)}})
   for(const resource of [...materials,...geometries])resource.dispose()
   space.clear()
 }
 function rebuild(state){
   const key=JSON.stringify(state)
   if(key===signature)return
   empty()
   const model=habitat(state)
   model.hour=state.hour
   rig.layout(!!state.bed)
   wet=model.spring&&model.height(-.85,-.72)<-.045&&model.height(-.43,-.72)<-.045
   canvas.dataset.hour=state.hour
   makeBank(T,space,model,assets[0],compact)
   plants=plantBeds(T,space,model,compact)
   spring=makeSpring(T,space,model,assets[1])
   shadow=canopy(T,renderer,scene,compact,model.hour)
   const fauna=new T.Group()
   space.add(fauna)
   visitors=wildlife(fauna,model.fauna,wind,true)
   for(const animal of fauna.children)animal.userData.noReflect=true
   water=createWater(T,scene,renderer,camera,model,compact)
   fauna.traverse(o=>o.layers.set(1))
   scene.traverse(o=>{if(o.name==='Spring pool'||o.name.includes('Spring')&&o.material?.transparent)o.layers.set(1)})
   signature=key
   dirty=true
 }
 function draw(t){
   const elapsed=previous?Math.max(0,(t-previous)/1000):0
   previous=t
   const dt=Math.min(elapsed,.2)
   // Keep camera trips timely on slower renderers. Animals and water
   // still use the smaller physics step above.
   const moved=rig.update(Math.min(elapsed,.5),playing)
   if(sound&&listening&&(moved||dirty))sound.locate(camera,wet)
   // A paused flight still owes the final full-resolution frame.
   if(!dirty&&!moved&&!playing&&!travelling&&impulse<=0)return
   if(playing){clock+=dt;wind.value=clock;plants.update(clock);visitors(clock);spring(clock)}
   impulse=Math.max(0,impulse-dt)
   surfaceTime+=dt
   if(elapsed>.060&&elapsed<1)slow++
   else if(elapsed>0)slow=Math.max(0,slow-1)
   if(slow>=5)limited=true
   if(limited&&moved!==travelling){
     travelling=moved;size()
   }
   if(dirty||moved)plants.frame(camera)
   water.update(surfaceTime,moved,travelling)
   cache.draw(limited&&!moved,dirty,water)
   dirty=false
   if(playing&&elapsed>0&&elapsed<.55){
     avg+=elapsed;count++
     if(count===50){
       if(software&&avg>2.5&&budget>720000&&canvas.width*canvas.height>740000){
          budget=Math.max(720000,Math.floor(canvas.width*canvas.height*.85))
          size()
       }
       avg=count=0
     }
   }
   return playing||moved||travelling||dirty||impulse>0
 }
 function queue(){
   if(frame===null&&running&&!loss&&!document.hidden)frame=requestAnimationFrame(tick)
 }
 function tick(t){
   frame=null
   if(!running||loss||document.hidden)return
   if(embedded&&playing&&!dirty&&previous&&t-previous<30){ queue();return }
   // Supply one input step for a held arrow after a long idle.
   if(!playing&&!previous)previous=t-1000/60
   if(draw(t))queue()
   else previous=0
 }
 // Let a still scene go idle. Wake on actual camera interaction, not
 // every time the cursor crosses the garden.
 const input=new AbortController()
 for(const type of ['wheel','pointermove','keydown']){
   canvas.addEventListener(type,event=>{
     if(type!=='pointermove'||event.buttons||event.pointerType==='touch')queue()
   },{signal:input.signal,passive:true})
 }
 function schedule(afterPaint=false){
   cancelAnimationFrame(frame);frame=null;previous=0
   if(sound){
     if(running&&!loss&&!document.hidden&&listening)sound.start().catch(()=>{})
     else sound.stop().catch(()=>{})
   }
   // show() already drew the complete garden. Let that frame reach the
   // screen before submitting another sunlit bank on animated entrances.
   if(afterPaint===true&&running&&!loss&&!document.hidden){
     frame=requestAnimationFrame(()=>{frame=null;queue()})
   }else queue()
 }
 const observer=new ResizeObserver(size)
 observer.observe(canvas)
 document.addEventListener('visibilitychange',schedule)
 function lost(e){e.preventDefault();loss=true;schedule();onLoss(true)}
 function restored(){
   loss=false;signature=null;dirty=true
   if(latest&&running)rebuild(latest)
   onLoss(false);schedule()
 }
 canvas.addEventListener('webglcontextlost',lost)
 canvas.addEventListener('webglcontextrestored',restored)
 return {
   // The homepage and the Lab share this unedited planting plan.
   show(state={seed:742,marks:[],empty:false,hour:0},animate,entry){
     latest=state;running=true;playing=animate;previous=0
     size();rebuild(state)
     if(!rig.arrive(entry)&&animate)rig.enter()
     draw(performance.now());schedule(true)
   },
   hide(){running=false;rig.reset();schedule()},
   snapshot:rig.snapshot,
   async listen(value){
     sound??=soundscape()
     if(value){sound.locate(camera,wet);await sound.start()}
     else await sound.stop()
     listening=value
     if(!running||document.hidden)await sound.stop()
   },
   motion(value){playing=value;dirty=true;queue()},
   go(name){rig.go(name);queue()},
   dispose(){
     running=false;schedule()
     document.removeEventListener('visibilitychange',schedule)
     canvas.removeEventListener('webglcontextlost',lost)
     canvas.removeEventListener('webglcontextrestored',restored)
     input.abort();observer.disconnect();rig.dispose();empty();cache.dispose()
     scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
     for(const texture of assets)texture.dispose()
     sound?.dispose();renderer.dispose()
     if(embedded)renderer.forceContextLoss()
   }
 }
}

// A display-only view. A single source clock in the parent supplies poses.
// No saved edits, share codes or free text pass through this frame.
import {fresh,roomFor} from '../../shared/specification.mjs'
import {createRoom} from '../render.mjs'
import {installation} from './installation.mjs'

const canvas=document.querySelector('canvas')
const spec=fresh()
let engine, origin, finished=false, ready=false
function stop(){
  if(finished)return
  finished=true
  if(origin)parent.postMessage({type:'assembl-walk-error'},origin)
  engine?.close()
}
canvas.addEventListener('webglcontextlost',stop)
addEventListener('pagehide',stop)
async function start(){
  try{
    engine=await createRoom({
      canvas,atelier:installation(),
      get:()=>({...roomFor(spec),presentation:true}),
      onError:stop,
      onFrame(){
        if(!ready||finished)return
        parent.postMessage({type:'assembl-walk-frame',t:spec.t,
          width:canvas.clientWidth,height:canvas.clientHeight,dpr:devicePixelRatio},origin)
      }
    })
    if(finished){engine.close();return}
    await engine.prepare([roomFor(spec)],undefined,true)
    ready=true
    engine.request()
  }catch{stop()}
}
addEventListener('message',e=>{
  if(finished||parent===window||e.source!==parent||e.data?.type!=='assembl-walk-pose')return
  const review=location.hostname.endsWith('.assembl-lab.pages.dev')&&
    /^https:\/\/[a-z0-9-]+-assembl-home-site\.assembl-studio\.workers\.dev$/.test(e.origin)
  if(!review&&e.origin!=='https://assembl.co.nz'&&e.origin!=='https://www.assembl.co.nz')return
  const t=e.data.t
  if(!Number.isInteger(t)||t<0||t>1000)return
  spec.t=t
  if(!origin){origin=e.origin;start()}
  else if(e.origin===origin)engine?.request()
})

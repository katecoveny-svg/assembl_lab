// Mount the Lab walk itself. Keep canvas pixels, the camera and animation
// local to this chapter. The landing page and the full walk use one habitat.
export function createBloom({host,reduced,onReady,onError,onView}){
  const link=document.querySelector('#garden [data-destination="bloom"]')
  const home=link?.href
  const controls=new AbortController()
  const stops=new Set(['overview','falls','water','meadow'])
  let world,canvas,loading,retire,readyFrame,on=false,ended=false
  let view='overview',pending=''
  function route(exact){
    if(!link||!home||!on)return
    const target=new URL(home)
    if(view)target.searchParams.set('view',view)
    if(exact&&world)target.searchParams.set('eye',world.snapshot())
    link.href=target.href
  }
  // Capture the actual camera on activation, even if a move is still easing.
  if(link){
    for(const event of ['focus','pointerdown','contextmenu','click','auxclick']){
      link.addEventListener(event,()=>route(true),{capture:true,signal:controls.signal})
    }
  }
  function select(name){
    view=name
    if(!on)return
    onView?.(name)
    route(false)
  }
  function release(){
    cancelAnimationFrame(readyFrame)
    loading=null
    world?.dispose()
    world=null
    canvas?.remove()
    canvas=null
    delete host.dataset.renderer
    view='overview'
  }
  function fail(e){
    release()
    if(on&&!ended)onError?.(e)
  }
  function show(){
    if(!on||!world||ended)return
    canvas.inert=false
    world.show(undefined,!reduced)
    if(pending){world.go(pending);pending=''}
    select(view)
    readyFrame=requestAnimationFrame(()=>{
      if(!on||!canvas||ended)return
      canvas.style.visibility='visible'
      host.dataset.renderer='WebGL 2'
      onReady?.()
    })
  }
  async function prepare(ticket){
    const {visit}=await import('/bloom/walk-world.mjs?v=handoff1')
    if(!on||ended||loading!==ticket)return
    const c=document.createElement('canvas')
    c.setAttribute('aria-label','Garden Bloom in 3D. Drag to look around, use arrow keys to move and tap the pond to make ripples.')
    c.tabIndex=0
    Object.assign(c.style,{position:'absolute',inset:'0',width:'100%',height:'100%',visibility:'hidden',cursor:'grab'})
    host.append(c)
    canvas=c
    const w=await visit(c,select,lost=>{
      if(lost&&canvas===c)fail(new Error('Garden WebGL context lost'))
    },{embedded:true})
    if(canvas!==c||ended){w.dispose();return}
    world=w
    show()
  }
  function display(visible){
    if(ended||on===visible)return
    on=visible
    clearTimeout(retire)
    if(!on){
      if(link&&home)link.href=home
      pending=''
      cancelAnimationFrame(readyFrame)
      if(canvas)canvas.inert=true
      world?.hide()
      retire=setTimeout(release,8500)
      return
    }
    if(world){
      try{show()}catch(e){fail(e)}
    }else if(!loading){
      // A visit may outlast its retirement timer on a slow connection.
      // Ignore its late completion or error after a fresh entry.
      const ticket=loading={}
      prepare(ticket).catch(e=>{if(loading===ticket)fail(e)})
        .finally(()=>{if(loading===ticket)loading=null})
    }
  }
  function go(name){
    if(!on||!stops.has(name))return
    if(world)world.go(name)
    else pending=name
  }
  function dispose(){
    display(false)
    ended=true
    controls.abort()
    clearTimeout(retire)
    release()
  }
  return {display,go,dispose}
}

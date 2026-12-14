// Only opt-in sample URLs. The normal viewer and uploaded project paths
// retain their existing animation, pixel and shadow budgets.
const params=new URLSearchParams(location.search)
const sample=params.get('example')==='1'||params.get('still')==='1'
if(sample&&params.get('tier')==='low'&&!['plan','share','fin','ground','drop','handoff','project'].some(k=>params.has(k))){
  const quiet=matchMedia('(prefers-reduced-motion: reduce)')
  const started=performance.now()
  function prepare(){
    const app=window.__twin
    if(!app?.built||!app?.renderer||!app?.sun?.shadow||!app?.controls||!app?.status?.textContent?.startsWith('Ready')){
      if(performance.now()-started<100000)requestAnimationFrame(prepare)
      return
    }
    if(!app.lowTier||typeof app.frame!=='function')return
    const shadow=app.sun.shadow
    // Each dimension used to stay at 4096 even on tier=low.
    shadow.mapSize.set(1024,1024)
    if(shadow.map){shadow.map.dispose();shadow.map=null}
    shadow.needsUpdate=true
    app.renderer.setPixelRatio(Math.min(devicePixelRatio,1.25))
    app.resize()
    // When the device is software-rendering, continuous draws can queue
    // many seconds of identical images. Sample on demand, preserving all
    // explicit animation and camera movement. The normal GPU view stays live.
    const driver=app.renderer.backend?.gl
    const debug=driver?.getExtension('WEBGL_debug_renderer_info')
    const fallback=debug&&/swiftshader|llvmpipe|software/i.test(driver.getParameter(debug.UNMASKED_RENDERER_WEBGL))
    const frame=app.frame.bind(app)
    let changed=true,last=0,remaining=2
    const invalidate=()=>{changed=true;remaining=2}
    const target=app.controls.target.clone(),pos=app.camera.position.clone(),sun=app.sun.position.clone()
    const controller=new AbortController()
    const listen=(node,name)=>node.addEventListener(name,invalidate,{passive:true,capture:true,signal:controller.signal})
    for(const name of ['input','change','click','pointerup','pointerdown','wheel','keydown','resize','pageshow','visibilitychange'])listen(window,name)
    app.controls.addEventListener('change',invalidate)
    quiet.addEventListener('change',invalidate)
    app.frame=function(){
      if(document.hidden||this.paused)return
      if(!quiet.matches&&!fallback)return frame()
      if(this.playing||this.walk?.on||this.orbitOn)return frame()
      const now=performance.now()
      const moved=!target.equals(this.controls.target)||!pos.equals(this.camera.position)||!sun.equals(this.sun.position)
      if(!changed&&!moved&&!remaining&&now-last<1800)return
      if(!changed&&!moved&&now-last<80)return
      changed=false;remaining=Math.max(0,remaining-1);last=now
      target.copy(this.controls.target);pos.copy(this.camera.position);sun.copy(this.sun.position)
      frame()
    }
    document.documentElement.dataset.compact='ready'
    window.addEventListener('pagehide',e=>{
      if(e.persisted)return
      controller.abort();quiet.removeEventListener('change',invalidate)
      app.controls.removeEventListener('change',invalidate)
    })
  }
  requestAnimationFrame(prepare)
}

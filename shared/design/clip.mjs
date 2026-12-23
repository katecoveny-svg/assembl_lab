// Local, silent social clips. Capture the renderer alone, never the page or a device.
const sizes={'9:16':[720,1280],'1:1':[900,900],'16:9':[1280,720]}
export function crop(w,h,format){
  const [width,height]=sizes[format]
  const scale=Math.min(w/width,h/height)
  const sw=width*scale,sh=height*scale
  return [(w-sw)/2,(h-sh)/2,sw,sh,0,0,width,height]
}
// Optical framing for all tools, including non-Three renderers.
export function shotCrop(w,h,format,mode,t){
  const rect=crop(w,h,format)
  if(mode!=='push'&&mode!=='pull')return rect
  const u=Math.min(1,Math.max(0,t))
  const f=u*u*(3-2*u)
  const inset=.065*(mode==='push'?f:1-f)
  rect[0]+=rect[2]*inset
  rect[1]+=rect[3]*inset
  rect[2]*=1-2*inset
  rect[3]*=1-2*inset
  return rect
}
export function formats(Recorder){
  return ['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm']
    .filter(type=>Recorder.isTypeSupported(type))
}
function scene(){
  const host=document.querySelector('#twinView:not([hidden])')
  const frame=host?.querySelector('iframe')
  if(frame&&getComputedStyle(frame).visibility==='hidden')return
  return host?(frame?.contentDocument?.querySelector('canvas#c')||frame?.contentDocument?.querySelector('canvas')||host.querySelector('canvas')):
    document.querySelector('#viewport canvas,canvas#c,canvas#gl')
}
const stopTracks=s=>s?.getTracks().forEach(t=>t.stop())
function mount(el){
  const ui=el.attachShadow({mode:'open'})
  ui.innerHTML=`<style>
    :host{display:block;min-width:0;margin:10px 0;color:#20292c;text-align:left;font:400 15px/1.4 "Instrument Sans",sans-serif}
    details{background:#fffdfb;border-radius:16px;border:1px solid #10262e1f;padding:0 12px;overflow:auto;max-height:min(55dvh,550px)}
    summary{cursor:pointer;line-height:44px;font-weight:500}
    select,button,a{font:inherit;font-size:16px;min-height:44px;box-sizing:border-box;max-width:100%;color:inherit;border-radius:32px;border:1px solid #10262e3d;background:#fffdfb;padding:0 12px}
    label,a{display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:44px;margin:6px 0}
    input{width:20px;height:20px;accent-color:#20292c}button{cursor:pointer;background:#20292c;color:white;width:100%;height:52px}
    :focus-visible{outline:3px solid #0c8790;outline-offset:2px}
    p{margin:8px 0 14px}video{display:block;width:100%;max-height:200px;background:#20292c}
    a{justify-content:center;margin-bottom:14px} [hidden]{display:none}
  </style>
  <details><summary>Record a clip</summary>
    <label>Crop<select><option>9:16</option><option>1:1</option><option>16:9</option></select></label>
    <label>Length<select><option value="6">6 seconds</option><option value="10">10 seconds</option><option value="15">15 seconds</option></select></label>
    <label>Camera<select>
      <option value="manual">Manual</option>
      <option value="push">Slow zoom in</option>
      <option value="pull">Slow zoom out</option>
      ${['house','yacht'].includes(el.dataset.scene)?'<option value="dolly">Dolly forward</option><option value="slide">Slide right</option>':''}
    </select></label>
    <label>assembl wordmark<input type="checkbox" checked></label>
    <button type="button">Record clip</button>
    <p role="status">Centred crop, silent. Move the view as you record. Only the scene is saved on this device.</p>
    <video controls playsinline muted hidden aria-label="Review recorded clip"></video>
    <a hidden>Download clip</a></details>`
  const find=s=>ui.querySelector(s)
  const [ratio,length,motion,brand]=ui.querySelectorAll('select,input')
  const action=find('button'),status=find('p'),preview=find('video'),save=find('a'),title=find('summary')
  let job,url
  if(!globalThis.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){
    action.disabled=true
    status.textContent='Video capture is unavailable in this browser. Try a current browser with canvas recording.'
    return
  }
  function clear(){
    if(url)URL.revokeObjectURL(url)
    url=null
    preview.pause()
    preview.removeAttribute('src')
    preview.hidden=save.hidden=true
    save.removeAttribute('href')
  }
  function finish(j,error){
    if(j!==job)return
    j.take?.release?.()
    job=null
    cancelAnimationFrame(j.tick)
    clearTimeout(j.timeout)
    stopTracks(j.input)
    stopTracks(j.output)
    j.video.srcObject=null
    action.disabled=ratio.disabled=length.disabled=motion.disabled=brand.disabled=false
    action.textContent='Record clip'
    title.textContent='Record a clip'
    if(error||!j.chunks.some(c=>c.size)){
      status.textContent=error||'No frames were recorded. Move the view and retry.'
      return
    }
    const mime=j.rec.mimeType||j.chunks[0].type
    const ext=mime.includes('mp4')?'mp4':'webm'
    clear()
    url=URL.createObjectURL(new Blob(j.chunks,{type:mime}))
    save.href=preview.src=url
    save.download='assembl-'+el.dataset.scene+'-'+j.format.replace(':','x')+'-'+Date.now()+'.'+ext
    save.textContent='Download '+ext.toUpperCase()
    preview.hidden=save.hidden=false
    status.textContent='Review the crop before sharing. Download to keep the clip.'
  }
  function stop(){
    if(!job)return
    if(!job.rec)return finish(job,'Recording cancelled.')
    if(job.rec.state==='recording'){
      action.disabled=true
      cancelAnimationFrame(job.tick)
      clearTimeout(job.timeout)
      job.take?.release?.()
      job.rec.stop()
    }
  }
  async function record(){
    if(job)return stop()
    const j=job={video:document.createElement('video'),format:ratio.value,chunks:[]}
    try{
      const src=scene()
      if(!src?.width||!src.height||!src.clientWidth||getComputedStyle(src).visibility==='hidden')
        return finish(j,'Wait for the 3D view to open, then try again.')
      const out=document.createElement('canvas')
      ;[out.width,out.height]=sizes[j.format]
      const ctx=out.getContext('2d',{alpha:false})
      const v=j.video
      v.muted=v.playsInline=true
      ratio.disabled=length.disabled=motion.disabled=brand.disabled=true
      preview.pause()
      action.textContent='Cancel'
      status.textContent='Preparing. Move the view slightly if it is still.'
      // A media stream also works for WebGPU and non-preserved GL back buffers.
      // The studios guarantee preserved buffers, including when resting between
      // frames. Avoid the extra stream and video decoder there.
      const direct=['house','yacht','garden'].includes(el.dataset.scene)||src.id==='gl'
      if(!direct){
        j.input=src.captureStream(30)
        v.srcObject=j.input
        j.timeout=setTimeout(()=>finish(j,'No picture. Try moving the scene before recording.'),8000)
        await v.play()
        if(job!==j)return
        clearTimeout(j.timeout)
      }
      j.output=out.captureStream(30)
      for(const mimeType of formats(MediaRecorder)){
        try{
          const rec=new MediaRecorder(j.output,{mimeType,videoBitsPerSecond:5500000})
          rec.ondataavailable=e=>{if(e.data.size)j.chunks.push(e.data)}
          rec.onerror=()=>finish(j,'The browser could not encode this clip. Try a shorter take.')
          rec.onstop=()=>finish(j)
          rec.start()
          j.rec=rec
          break
        }catch{}
      }
      if(!j.rec)return finish(j,'This browser has no supported video encoder.')
      const start=performance.now(),duration=1000*Number(length.value)
      const mode=motion.value
      if(mode==='slide'||mode==='dolly'){
        j.take={mode,start,duration}
        src.dispatchEvent(new CustomEvent('assembl-take',{detail:j.take}))
        if(!j.take.release){
          j.rec.stop()
          return finish(j,'This view has no camera rig. Choose a slow zoom or manual recording.')
        }
      }
      const label=el.dataset.scene==='sun'?'Simulation':'Concept'
      const flat=el.dataset.scene==='garden'&&new URLSearchParams(location.search).get('mode')==='plan'
      let last=-100,second=-1
      function draw(now){
        if(job!==j||j.rec.state!=='recording')return
        if(!src.isConnected||!src.clientWidth||now-start>=duration)return stop()
        if(now-last>=31&&(direct||v.readyState>=2)){
          last=now
          try{
            if(direct)ctx.drawImage(src,...shotCrop(src.width,src.height,j.format,mode,(now-start)/duration))
            else ctx.drawImage(v,...shotCrop(v.videoWidth,v.videoHeight,j.format,mode,(now-start)/duration))
          }catch{return stop()}
          const size=Math.min(out.width,out.height)
          ctx.save()
          ctx.shadowColor='rgba(0,0,0,.85)'
          ctx.shadowBlur=7
          ctx.fillStyle='#fffdfb'
          ctx.font='500 '+Math.round(size*.026)+'px monospace'
          ctx.fillText(label.toUpperCase()+(flat?'  ·  PLAN':'  ·  3D'),size*.055,out.height-size*.09)
          if(brand.checked){
            ctx.font='500 '+Math.round(size*.058)+'px "Instrument Sans", sans-serif'
            ctx.fillText('assembl',size*.055,out.height-size*.135)
          }
          ctx.restore()
        }
        const remaining=Math.ceil((duration-now+start)/1000)
        if(remaining!==second){
          second=remaining
          title.textContent='Recording · '+second+' s'
          action.textContent='Stop · '+second+' s'
        }
        j.tick=requestAnimationFrame(draw)
      }
      status.textContent=mode!=='manual'?'Recording the camera move. Hold the view steady.':'Recording the scene. Move the camera or change a finish.'
      j.timeout=setTimeout(stop,duration)
      draw(start)
    }catch{
      finish(j,'Capture unavailable. Check that the 3D scene is loaded and try again.')
    }
  }
  action.onclick=record
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  window.addEventListener('pagehide',()=>{stop();clear()})
}
if(typeof document!=='undefined')for(const host of document.querySelectorAll('assembl-clip'))mount(host)

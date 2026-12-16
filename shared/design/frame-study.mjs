// Local only. Count completed application render calls, not animation callbacks.
// Opt in with ?perf=1. No persistence, fingerprinting or network requests.
export function frameStudy(canvas,controls){
  if(new URLSearchParams(location.search).get('perf')!=='1')return null
  const out=document.createElement('output')
  out.style.cssText='position:fixed;top:65px;left:10px;z-index:9999;background:#11241eee;color:#fff;padding:7px 11px;border-radius:8px;font:12px/1.45 monospace;pointer-events:none;max-width:90vw'
  document.body.append(out)
  let start,prior,head,end=false,lastUpdate=0,theta=0
  const samples=[]
  const abort=why=>{if(!end){end=true;out.textContent=why+' · reload to measure'}}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)abort('Backgrounded')})
  canvas.addEventListener('webglcontextlost',()=>abort('Lost graphics'))
  return {
    move(){
      if(!controls||end||!start||matchMedia('(prefers-reduced-motion: reduce)').matches)return
      const angle=.21*Math.sin((performance.now()-start)*.00085)
      const {object:eye,target}=controls
      eye.position.sub(target).applyAxisAngle(eye.up,angle-theta).add(target)
      theta=angle
      controls.update()
    },
    frame(){
      if(end||document.hidden||document.getElementById('studio-start'))return
      const t=performance.now()
      if(!head){
        head='Ready '+(t/1000).toFixed(2)+'s'
        out.textContent=head+' · warming up'
        start=t+2000
      }
      if(t<start)return
      if(!prior)start=t
      if(prior)samples.push(t-prior)
      prior=t
      if(t-lastUpdate<600&&t-start<30000)return
      lastUpdate=t
      const sorted=samples.slice().sort((a,b)=>a-b)
      const n=sorted.length
      if(!n)return
      if(t-start>=30000)end=true
      const elapsed=samples.reduce((a,x)=>a+x,0)
      out.textContent=head+' · '+(end?'Done':'Sampling')+' '+(elapsed/1000).toFixed(1)+'s · '+(1000*n/elapsed).toFixed(1)+' avg FPS · '+(1000/sorted[Math.floor(n/2)]).toFixed(1)+' median FPS · p95 '+sorted[Math.ceil(.95*n)-1].toFixed(1)+'ms'
    }
  }
}

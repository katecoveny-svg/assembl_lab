// Shared quality governor. Only used by explicit gallery preview sessions.
// Frame intervals are presentation cadence, not GPU timing.
export function galleryBudget({resize=()=>{},first=()=>{}}={}){
  const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<700;
  const hz=mobile?30:60, cap=mobile?760000:1550000;
  let quality=1,previous=0,windowStart=0,samples=[],all=[],count=0,lastReport=0,draws=0,announced=false;
  function ratio(w,h){return Math.min(devicePixelRatio||1,mobile?1.2:1.5,Math.sqrt(cap/Math.max(1,w*h)))*quality;}
  function due(now){return !previous||now-previous>=1000/hz-2;}
  function frame(now,calls=0){
    draws=calls;
    count++;if(!announced){announced=true;first();}
    const dt=previous?now-previous:0;previous=now;
    if(dt>0&&dt<5000){samples.push(dt);all.push(dt);if(all.length>1800)all.shift();}
    if(!windowStart)windowStart=now;
    if(now-windowStart>1200&&samples.length>=4){
      const average=samples.reduce((a,b)=>a+b,0)/samples.length;
      const next=average>1000/hz*1.35?Math.max(.55,quality*.85):average<1000/hz*1.04?Math.min(1,quality+.05):quality;
      if(Math.abs(next-quality)>.01){quality=next;queueMicrotask(resize);}
      samples=[];windowStart=now;
    }
    if(now-lastReport>1000){
      lastReport=now;
      parent.postMessage({type:'assembl-gallery-metrics',metrics:metrics()},location.origin);
    }
  }
  function metrics(){
    const sorted=[...all].sort((a,b)=>a-b),n=sorted.length;
    return {mobile,targetHz:hz,quality:+quality.toFixed(2),frames:count,drawCalls:draws,samples:n,medianMs:n?+sorted[Math.floor(n/2)].toFixed(2):null,p95Ms:n?+sorted[Math.min(n-1,Math.floor(n*.95))].toFixed(2):null};
  }
  const api={ratio,due,frame,metrics,setResize(fn){resize=fn;},reset(){all=[];samples=[];previous=0;windowStart=0;count=0;}};
  // Local, read-only diagnostic inspection for QA; reset affects counters only.
  window.assemblGalleryDiagnostics=api;
  return api;
}
export function galleryMessage(type){if(parent!==window)parent.postMessage({type:'assembl-gallery-'+type},location.origin);}

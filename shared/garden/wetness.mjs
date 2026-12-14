export function showerState(){
  return {rain:0, wet:0, time:0, previous:null}
}
export function advance(state,mode,now) {
  const target=mode==='Shower'?1:0
  const dt=state.previous==null?0:Math.max(0,Math.min(.12,now-state.previous))
  state.previous=now
  state.time+=dt
  if(now===0){
    state.rain=target
    state.wet=mode==='Clear'?0:1
    return
  }
  state.rain+=(target-state.rain)*(1-Math.exp(-dt*1.35))
  state.wet+=((mode==='Clear'?0:1)-state.wet)*(1-Math.exp(-dt*(mode==='Clear'?.26:.56)))
}

// Synthesised locally. Only play(), called from a gesture, opens the audio device.
export function createSound(){
  let ctx, bus, keys, surf, breeze, sleep, next, on=false, tide=0, step=0, last=-1, applied=-1
  const clamp=x=>Math.max(0,Math.min(1,Number(x)||0))
  const scale=[146.83,220,246.94,293.66,329.63,369.99,440,493.88,587.33]
  const phrase=[0,4,6,2,3,1,5,4,0,3,2,1]
  function gain(out,level){
    const g=ctx.createGain()
    g.gain.value=level
    g.connect(out)
    return g
  }
  function init(){
    ctx=new (window.AudioContext||window.webkitAudioContext)()
    bus=gain(ctx.destination,0)
    keys=gain(bus,1)
    // Two soft, offset reflections in the left and right channels.
    for(const side of [-1,1]){
      const d=ctx.createDelay(),pan=ctx.createStereoPanner()
      d.delayTime.value=side<0 ? .46 : .69
      pan.pan.value=side*.68
      keys.connect(d)
      d.connect(gain(d,.24))
      d.connect(pan).connect(gain(bus,.2))
    }
    // Separate swell and wind bands breathe at unrelated rates.
    const noise=ctx.createBuffer(2,ctx.sampleRate*4,ctx.sampleRate)
    for(let i=0;i<2;i++){
      const data=noise.getChannelData(i)
      for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
    }
    function shore(hz,rate,level){
      const waves=ctx.createBufferSource(), filter=ctx.createBiquadFilter()
      waves.buffer=noise
      waves.loop=true
      filter.type='bandpass'
      filter.frequency.value=hz
      filter.Q.value=.84
      const swell=gain(bus,level)
      const lfo=ctx.createOscillator()
      lfo.frequency.value=rate
      lfo.connect(gain(swell.gain,level*.42))
      lfo.start()
      waves.connect(filter).connect(swell)
      waves.start(0,rate*17)
      return filter.frequency
    }
    surf=shore(320,.093,.15)
    breeze=shore(1190,.062,.042)
  }
  function shift(progress){
    tide=clamp(progress)
    if(!on||Math.abs(applied-tide)<.005)return
    applied=tide
    surf.setTargetAtTime(320+105*tide,ctx.currentTime,.8)
    breeze.setTargetAtTime(1190+570*tide,ctx.currentTime,.8)
  }
  function chime(index,x,hit){
    const t=ctx.currentTime, attack=hit ? .043 : .29
    const pan=ctx.createStereoPanner()
    pan.pan.value=(x-.5)*1.2
    pan.connect(keys)
    // Felt attack with slightly stretched, faster-decaying upper partials.
    for(const [ratio,level,tail] of [[1,.052,1.58],[2.003,.009,.72],[3.007,.003,.36]]){
      const tone=ctx.createOscillator(),output=gain(pan,0),env=output.gain
      tone.frequency.value=scale[index]*ratio
      tone.connect(output)
      env.setValueAtTime(0,t)
      env.linearRampToValueAtTime(level*(hit ? .84 : 1),t+attack)
      env.setTargetAtTime(0,t+attack,tail)
      tone.start(t)
      tone.stop(t+attack+tail*7)
    }
  }
  function sing(){
    if(!on)return
    if(ctx.state==='running'){
      chime(phrase[step%phrase.length],.5+.36*Math.sin(step*2.1),false)
      step++
    }
    next=setTimeout(sing,(step%4===0?6800:3250)+Math.random()*1250)
  }
  function touch(position){
    if(!on||ctx.state!=='running'||ctx.currentTime-last<.34)return
    last=ctx.currentTime
    const x=clamp(position)
    chime(3+Math.round(x*5),x,true)
  }
  async function play(){
    if(!ctx)init()
    clearTimeout(sleep)
    on=true
    await ctx.resume()
    if(!on)return
    bus.gain.setTargetAtTime(1,ctx.currentTime,.28)
    shift(tide)
    clearTimeout(next)
    next=setTimeout(sing,360)
  }
  function stop(){
    if(!on)return
    on=false
    clearTimeout(next)
    bus.gain.setTargetAtTime(0,ctx.currentTime,.07)
    sleep=setTimeout(()=>{if(!on)ctx.suspend().catch(()=>{})},560)
  }
  return {play,stop,shift,touch}
}

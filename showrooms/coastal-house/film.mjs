import {fit,products,lights,sizeText} from '../shared/coastal.mjs'
import {clamp,ease} from '../shared/decision.mjs'
import {muxMp4} from '../shared/mp4.mjs'

export const rate=24
export function reel(state) {
  const delivery=Boolean(state.mode)
  const index=delivery?state.item:state.selected
  const product=products[index],finish=state['f'+index]
  const option=product.id+'-'+(finish+1)
  const fabric=product.options[finish][0]
  const result=fit(state)
  const total=rate*(delivery?7:6)
  const cut=delivery?rate*5:rate*3
  const file=['coastal',option,lights[state.light].toLowerCase(),delivery?'delivery':'room'].join('-')+'.mp4'
  const title=product.name+' · '+fabric+' · '+option
  const reason=result.ok?'Clear in this example':result.across<0?'Door · '+sizeText(result.across)
    :result.above<0?'Height · '+sizeText(result.above):'Turn · '+sizeText(result.pivot)
  // Each shot is re-rendered with the selected geometry. When a carry is
  // blocked, never cut to an image that suggests it went through.
  function at(frame){
    const i=Math.round(clamp(frame,0,total-1)),seconds=i/rate
    const u=ease(clamp(i/(cut-1))),v=ease(clamp((i-cut)/(total-cut-1)))
    if(delivery&&(i<cut||!result.ok)){
      const fraction=clamp(i/(cut-1))
      const progress=result.stop*fraction
      const hold=progress>=result.stop
      return {shot:'passage',seconds,progress,azimuth:16+24*u+5*v,elevation:42+6*u+3*v,
        label:hold?reason:title,caption:'DELIVERY STUDY   /   ILLUSTRATIVE',key:i===0||i===cut}
    }
    if(i<cut)return {shot:'room',seconds,view:0,pan:-1+3*u,tilt:0,zoom:100,dolly:u,
      label:'Coastal House',caption:'ASSEMBL   /   '+lights[state.light].toUpperCase()+' LIGHT   /   EXAMPLE',key:i===0}
    const base=[88,81,95,100,101,86][index]
    return {shot:'piece',seconds,view:index+1,pan:-13+26*v,tilt:3-4*v,zoom:base+6*v,
      label:title,caption:delivery?'CLEAR IN THIS EXAMPLE   /   CHECK WITH SUPPLIER':'ASSEMBL   /   ILLUSTRATIVE FINISH',key:i===cut}
  }
  return {total,title,file,at}
}

// A constant-rate export independent of actual drawing speed. No screen,
// microphone, camera, remote encoding, URL or text supplied by the visitor.
export async function makeFilm({state,room,large=false,signal,progress}){
  const width=large?1280:960,height=large?720:540
  const reelData=reel(state)
  const {total,at}=reelData
  const options={width,height,framerate:rate,bitrate:large?6200000:3800000,latencyMode:'realtime',avc:{format:'avc'}}
  let settings
  for(const codec of ['avc1.42001f','avc1.42E01F','avc1.4d001f']){
    const attempt={...options,codec}
    if((await VideoEncoder.isConfigSupported(attempt)).supported){settings=attempt;break}
  }
  if(!settings)throw Error('encoder unavailable')
  const stage=document.createElement('canvas')
  stage.width=width;stage.height=height
  const ctx=stage.getContext('2d',{alpha:false})
  await Promise.all([document.fonts.ready,room.prepare([state],signal,true)])
  signal.throwIfAborted()
  const samples=[],timestamps=[]
  let avcC,error,session
  const encoder=new VideoEncoder({error:e=>{error=e},output:(chunk,meta)=>{
    const config=meta?.decoderConfig?.description
    if(config)avcC??=new Uint8Array(config).slice()
    const data=new Uint8Array(chunk.byteLength)
    chunk.copyTo(data)
    samples.push({data,key:chunk.type==='key',dur:1000})
    timestamps.push(chunk.timestamp)
  }})
  const micros=i=>Math.round(i*1000000/rate)
  const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  try{
    encoder.configure(settings)
    session=room.sequence(state,width,height)
    for(let i=0;i<total;i++){
      await tick()
      signal.throwIfAborted()
      if(error)throw error
      const shot=at(i)
      const canvas=session.draw(shot)
      ctx.drawImage(canvas,0,0)
      // One restrained product caption. No visitor notes or working controls.
      const k=width/960
      ctx.save()
      ctx.scale(k,k)
      const wash=ctx.createLinearGradient(0,397,0,540)
      const back=shot.shot==='passage'
      wash.addColorStop(0,'rgba(29,16,21,0)')
      wash.addColorStop(1,back?'rgba(23,11,21,.77)':'rgba(20,10,14,.71)')
      ctx.fillStyle=wash;ctx.fillRect(0,397,960,143)
      ctx.fillStyle='#fffdfb'
      ctx.font='500 13px Plex, monospace'
      ctx.fillText(shot.caption,34,472)
      ctx.font='500 30px Instrument, sans-serif'
      ctx.fillText(shot.label,33,510)
      ctx.restore()
      const frame=new VideoFrame(stage,{timestamp:micros(i),duration:micros(i+1)-micros(i)})
      try{encoder.encode(frame,{keyFrame:shot.key||i%(rate*2)===0})}finally{frame.close()}
      if(encoder.encodeQueueSize>4)await encoder.flush()
      progress(i+1,total)
    }
    await encoder.flush()
    signal.throwIfAborted()
    if(error)throw error
    if(!avcC||samples.length!==total||!samples[0].key||timestamps.some((t,i)=>t!==micros(i)))throw Error('incomplete video')
    const data=muxMp4({width,height,timescale:rate*1000,avcC,samples})
    return {blob:new Blob([data],{type:'video/mp4'}),file:reelData.file,seconds:total/rate,width,height}
  }finally{
    if(encoder.state!=='closed')encoder.close()
    session?.end()
  }
}

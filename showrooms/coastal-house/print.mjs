// Explicit desktop output. The GPU draws just one 1280 × 1080 region plus
// a small gutter. The final JPEG is assembled in a separate 2D canvas.
export const width=7680,height=4320,columns=6,rows=4,gutter=8
export function windows(){
  const w=width/columns,h=height/rows
  return Array.from({length:columns*rows},(_,i)=>{
    const x=i%columns*w,y=Math.floor(i/columns)*h
    return {width,height,x,y,w,h,bufferW:w+2*gutter,bufferH:h+2*gutter,
      left:x-gutter,top:y-gutter}
  })
}

export async function printStill({state,room,signal,progress}){
  if(state.mode)throw Error('Select a room view')
  const parts=windows()
  await room.prepare([state],signal,true)
  signal.throwIfAborted()
  const result=document.createElement('canvas')
  result.width=width;result.height=height
  let shot
  try{
    const target=result.getContext('2d',{alpha:false,willReadFrequently:true})
    if(!target)throw Error('Canvas unavailable')
    shot=room.sequence(state,parts[0].bufferW,parts[0].bufferH)
    for(const [i,part] of parts.entries()){
      await new Promise(resolve=>requestAnimationFrame(resolve))
      signal.throwIfAborted()
      const buffer=shot.draw({shot:'still',seconds:0,tile:part})
      if(buffer.width!==part.bufferW||buffer.height!==part.bufferH)throw Error('Insufficient buffer')
      target.drawImage(buffer,gutter,gutter,part.w,part.h,part.x,part.y,part.w,part.h)
      progress(i+1,parts.length)
    }
    shot.end();shot=null
    const file=await new Promise(resolve=>result.toBlob(resolve,'image/jpeg',.965))
    signal.throwIfAborted()
    if(!file||file.type!=='image/jpeg'||file.size<102400)throw Error('JPEG unavailable')
    return file
  }finally{
    shot?.end()
    result.width=result.height=1
  }
}

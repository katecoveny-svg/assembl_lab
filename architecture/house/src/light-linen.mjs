// Lossless counterpart of pack-textures.mjs. Keep the original asset paths
// available for other houses and browsers without streaming decompression.
let request
export function startTextures(){
  if(typeof DecompressionStream!=='function')return
  request??=unpack().catch(()=>null)
  return request
}
export function activeTextures(){return request}
async function unpack(){
  const response=await fetch(new URL('../materials/light-linen-v1.bin',import.meta.url))
  if(!response.ok)throw Error('Missing material pack')
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  const header=49,count=512*256,size=header+count*4
  if(bytes.length!==size+512*512)throw Error('Incomplete material pack')
  const sky=new Uint8Array(size)
  sky.set(bytes.subarray(0,header))
  for(const channel of [1,0,2,3]){
    const offset=header+channel*count,delta=channel===0||channel===2
    let value=0
    for(let i=0;i<count;i++){
      const j=header+4*i
      value=(value+bytes[offset+i])&255
      sky[j+channel]=value+(delta?sky[j+1]:0)
    }
  }
  const cloth=bytes.slice(size)
  for(let k=1;k<cloth.length;k++)cloth[k]+=cloth[k-1]
  return {sky:sky.buffer,cloth}
}

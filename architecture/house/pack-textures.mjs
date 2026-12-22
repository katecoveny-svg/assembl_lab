// Run with node architecture/house/pack-textures.mjs after changes to the
// house radiance or linen source. Requires playwright and Chromium.
// No quantisation. Keep the original RGBE bytes and the exact 512² channel
// sampled by tailoring.mjs, avoiding a 1254² atlas upload and canvas read.
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)('playwright')
const input=file=>readFileSync(new URL(file,import.meta.url))
const sky=input('materials/sundowner-512.hdr')
const header=sky.length-4*512*256
if(header!==49||!sky.subarray(0,header).toString().endsWith('-Y 256 +X 512\n'))throw Error('Unexpected HDR format')
const planes=Buffer.alloc(sky.length)
sky.copy(planes,0,0,header)
const pixels=512*256
// Forecast green (the luminance proxy), then red and blue residuals.
// Modulo-256 deltas keep smooth areas small under DEFLATE.
for(let ch=0;ch<4;ch++){
  let previous=0
  for(let n=0;n<pixels;n++){
    const k=header+4*n
    const value=sky[k+ch]-(ch===0||ch===2?sky[k+1]:0)
    planes[header+pixels*ch+n]=value-previous
    previous=value
  }
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
try{
  const page=await browser.newPage()
  const channel=await page.evaluate(async src=>{
    const image=new Image()
    image.src=src
    await image.decode()
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=512
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(image,6,image.height/2+6,image.width/2-12,image.height/2-12,0,0,512,512)
    const swatch=ctx.getImageData(0,0,512,512).data
    return Array.from({length:512*512},(_,i)=>swatch[i*4+1])
  },'data:image/webp;base64,'+input('../../shared/design/finishes.webp').toString('base64'))
  const cloth=Buffer.from(channel)
  for(let k=cloth.length-1;k>0;k--)cloth[k]-=cloth[k-1]
  const bytes=gzipSync(Buffer.concat([planes,cloth]),{level:9})
  const dest=new URL('materials/light-linen-v1.bin',import.meta.url)
  if(process.argv.includes('--check')){
    if(!bytes.equals(readFileSync(dest)))throw Error('Rebuild the light and linen bundle')
  }else writeFileSync(dest,bytes)
  console.log('Packed bytes',bytes.length,'original',sky.length+input('../../shared/design/finishes.webp').length)
}finally{await browser.close()}

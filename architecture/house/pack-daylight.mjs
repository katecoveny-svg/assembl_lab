// Run with three@0.187.0, playwright and Chromium.
// Use SwiftShader for a repeatable convolution. Bake the 30 half-float faces
// once, preserving the original source assets as a runtime fallback.
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const {chromium}=require('playwright')
const read=name=>readFileSync(new URL(name,import.meta.url))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const p=await browser.newPage()
 p.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await p.route('https://bake.invalid/**',r=>{
   const name=new URL(r.request().url()).pathname
   if(name==='/')return r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/three.mjs"}}</script>'})
   if(name==='/hdr')return r.fulfill({contentType:'application/octet-stream',body:read('materials/sundowner-512.hdr')})
   if(name==='/loader')return r.fulfill({contentType:'text/javascript',body:readFileSync(require.resolve('three/addons/loaders/HDRLoader.js'))})
   if(name==='/three.mjs')return r.fulfill({contentType:'text/javascript',body:read('../../lab/v3/r187/three.mjs')})
   return r.abort()
 })
 await p.goto('https://bake.invalid/')
 const source=await p.evaluate(async()=>{
   const T=await import('three'),{HDRLoader}=await import('/loader')
   if(T.REVISION!=='187')throw Error('Verify PMREM layout for new Three version')
   const sky=await new HDRLoader().loadAsync('/hdr')
   sky.mapping=T.EquirectangularReflectionMapping
   const renderer=new T.WebGLRenderer(),gl=renderer.getContext()
   const pmrem=new T.PMREMGenerator(renderer).fromEquirectangular(sky)
   if(pmrem.width!==256||pmrem.texture.mipmaps.length!==6)throw Error('Unexpected PMREM resolution '+pmrem.width+' x '+pmrem.texture.mipmaps.length)
   const rgb=[]
   for(let level=1;level<6;level++)for(let i=0;i<6;i++){
     // Save in native render target order, with positive X first.
     renderer.setRenderTarget(pmrem,i,level)
     const w=256>>level,rgba=new Float32Array(w*w*4)
     gl.readPixels(0,0,w,w,gl.RGBA,gl.FLOAT,rgba)
     if(gl.getError())throw Error('HDR readback unavailable')
     for(let y=0;y<w;y++)for(let x=0;x<w;x++){
       const k=4*(y*w+x)
       if(rgba[k+3]!==1)throw Error('Incomplete mip')
       for(let c=0;c<3;c++)rgb.push(T.DataUtils.toHalfFloat(rgba[k+c]))
     }
   }
   return rgb
 })
 // Work on the bit patterns, without converting colours to 8 bits.
 const n=source.length/3,planes=Buffer.alloc(n*6)
 for(const c of [1,0,2]){
   let previous=0
   for(let i=0;i<n;i++){
     const x=source[i*3+c]-(c===1?0:source[i*3+1])
     const delta=x-previous
     planes[2*c*n+i]=delta
     planes[(2*c+1)*n+i]=delta>>8
     previous=x
   }
 }
 const data=gzipSync(planes,{level:9})
 const file='materials/filtered-light-v1.bin'
 if(process.argv.includes('--check')){
   if(!data.equals(read(file)))throw Error('Verify same Chromium build or regenerate daylight bundle')
 }else writeFileSync(new URL(file,import.meta.url),data)
 console.log(n,'RGB texels,',data.length,'bytes')
}finally{await browser.close()}

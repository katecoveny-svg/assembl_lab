// What everything in the scene shares of the sky: its picture and light (dusk.js), a clock, and one tile of noise.
import * as T from 'three/webgpu'
import {dusk} from './dusk.js'
import {uniform} from 'three/tsl'

const lerp=(a,b,t)=>a+(b-a)*t
// Tiling noise in three channels, for grain, weave, grit and flame.
function grain(size=512){
 const out=new Uint8Array(size*size*4)
 let seed=9;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647
 const field=(first,octaves,fall)=>{
  const sum=new Float32Array(size*size);let amp=1,total=0
  for(let o=0,f=first;o<octaves;o++,f*=2,amp*=fall){
   const g=new Float32Array(f*f);for(let i=0;i<g.length;i++)g[i]=rand()
   for(let y=0;y<size;y++){
    const v=y/size*f,j=Math.floor(v),b=v-j,s=b*b*(3-2*b)
    for(let x=0;x<size;x++){
     const u=x/size*f,i=Math.floor(u),a=u-i,r=a*a*(3-2*a),i2=(i+1)%f,j2=(j+1)%f
     sum[y*size+x]+=amp*lerp(lerp(g[j*f+i],g[j*f+i2],r),lerp(g[j2*f+i],g[j2*f+i2],r),s)
    }
   }
   total+=amp
  }
  return sum.map(x=>x/total)
 }
 const a=field(4,7,.55),b=field(8,6,.5),c=field(5,5,.6)
 for(let i=0;i<size*size;i++){out[i*4]=a[i]*255;out[i*4+1]=b[i]*255;out[i*4+2]=c[i]*255;out[i*4+3]=255}
 const map=new T.DataTexture(out,size,size);map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true
 return map
}

export function heavens(evening){
 const noise=grain(),clock=uniform(0),d=dusk(evening,noise,clock)
 return {noise,clock,bearing:d.face,blow:d.blow,air:d.air,seen:d.seen,both:d.both,whole:d.whole,around:d.around}
}

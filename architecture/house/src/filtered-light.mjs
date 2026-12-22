// The sharpest cube level is projected at run time from the full HDR.
// Fetch the five costly GGX convolutions *after* the entry requests. Never
// wait on this optional accelerator. Three still handles every fallback.
import * as T from 'three'
let planes,request,closed=false
const count=130944
export function prepareLight(){
  const link=navigator.connection
  if(closed||request||typeof DecompressionStream!=='function'||link?.saveData||
     (link?.effectiveType&&link.effectiveType!=='4g')||link?.downlink<5)return
  request=new AbortController()
  fetch(new URL('../materials/filtered-light-v1.bin',import.meta.url),{priority:'low',signal:request.signal})
    .then(async r=>{
      if(!r.ok)return
      const buffer=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      if(!closed&&buffer.byteLength===count*6)planes=new Uint8Array(buffer)
    }).catch(()=>{})
}
function decode(data){
  const rgba=new Uint16Array(4*count)
  for(const c of [1,0,2]){
    let v=0
    const plane=2*c*count
    for(let i=0;i<count;i++){
      const j=i*4
      v=(v+data[plane+i]+(data[plane+count+i]<<8))&65535
      rgba[j+c]=v+(c===1?0:rgba[j+1])
      rgba[j+3]=15360
    }
  }
  return rgba
}
export function filteredLight(renderer,sky){
  closed=true
  request?.abort()
  const data=planes
  planes=null
  if(!data||!sky||T.REVISION!=='187'||sky.image.width!==512||
     !renderer.extensions.has('EXT_color_buffer_float'))return
  const old=renderer.getRenderTarget()
  const target=new T.WebGLCubeRenderTarget(256,{depthBuffer:false,type:T.HalfFloatType})
  const cube=target.texture
  for(let w=256;w>=8;w>>=1)cube.mipmaps.push({width:w,height:w})
  cube.isPMREMTexture=true
  const pixels=decode(data)
  const atlas=new T.DataTexture(pixels,128,count/128,T.RGBAFormat,T.HalfFloatType)
  atlas.needsUpdate=true
  const uniforms={plate:{value:atlas},side:{value:128},start:{value:0}}
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,blending:T.NoBlending,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform highp sampler2D plate;
      uniform int side,start;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        int i=start+p.y*side+p.x;
        gl_FragColor=texelFetch(plate,ivec2(i%128,i/128),0);
      }`
  }))
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  quad.frustumCulled=false
  const min=sky.minFilter
  try{
    sky.minFilter=T.LinearMipmapLinearFilter
    target.fromEquirectangularTexture(renderer,sky)
    for(let level=1;level<=5;level++){
      const w=256>>level
      uniforms.side.value=w
      target.viewport.set(0,0,w,w)
      for(let face=0;face<6;face++){
        renderer.setRenderTarget(target,face,level)
        renderer.render(quad,camera)
        uniforms.start.value+=w*w
      }
    }
    target.viewport.set(0,0,256,256)
    return target
  }catch{
    target.dispose()
  }finally{
    sky.minFilter=min
    renderer.setRenderTarget(old)
    quad.geometry.dispose();quad.material.dispose();atlas.dispose()
  }
}

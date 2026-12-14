import {lightField} from './flux.mjs?v=reef4'
import {glVertex,glFragment,wgsl,waveFunction} from './light.mjs?v=reef4'

async function gpu(canvas,g,onLost){
  const adapter=await navigator.gpu?.requestAdapter()
  if(!adapter)throw Error('No WebGPU adapter')
  const device=await adapter.requestDevice()
  const module=device.createShaderModule({code:wgsl})
  if(module.getCompilationInfo){
    const info=await module.getCompilationInfo()
    const errors=info.messages.filter(m=>m.type==='error')
    if(errors.length){
      device.destroy()
      throw Error(errors.map(m=>m.lineNum+' '+m.message).join(' | '))
    }
  }
  const format=navigator.gpu.getPreferredCanvasFormat()
  const layout=device.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:'uniform'}},
    {binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{}},{binding:2,visibility:GPUShaderStage.FRAGMENT,sampler:{}}]})
  const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]})
  const pipeline=transparent=>device.createRenderPipelineAsync({
    layout:pipelineLayout,
    vertex:{module,entryPoint:'vs',buffers:[{arrayStride:48,attributes:[0,1,2].map(i=>({shaderLocation:i,offset:i*16,format:'float32x4'}))}]},
    fragment:{module,entryPoint:'fs',targets:[{format,blend:transparent?{
      color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}}:undefined}]},
    depthStencil:{format:'depth24plus',depthWriteEnabled:!transparent,depthCompare:'less'}
  })
  let solid,spray
  try{[solid,spray]=await Promise.all([pipeline(false),pipeline(true)])}
  catch(error){device.destroy();throw error}
  function upload(view,usage){
    const b=device.createBuffer({size:view.byteLength,usage,mappedAtCreation:true})
    new view.constructor(b.getMappedRange()).set(view);b.unmap();return b
  }
  const vertex=upload(g.vertices,GPUBufferUsage.VERTEX)
  const index=upload(g.indices,GPUBufferUsage.INDEX)
  const uniforms=device.createBuffer({size:160,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const field=await lightField(device,uniforms,waveFunction)
  const bind=device.createBindGroup({layout,entries:[{binding:0,resource:{buffer:uniforms}},{binding:1,resource:field.view},{binding:2,resource:field.sampler}]})
  const ctx=canvas.getContext('webgpu')
  ctx.configure({device,format,alphaMode:'opaque'})
  device.lost.then(onLost)
  let depth
  return {name:'WebGPU',draw(state){
    const {width,height}=canvas
    if(!depth||depth.width!==width||depth.height!==height){
      depth?.destroy()
      depth=device.createTexture({size:[width,height],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT})
    }
    device.queue.writeBuffer(uniforms,0,state)
    const cmd=device.createCommandEncoder()
    if(state[20]>0)field.draw(cmd)
    const pass=cmd.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',clearValue:[0,0,0,1],storeOp:'store'}],
      depthStencilAttachment:{view:depth.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}})
    pass.setPipeline(solid);pass.setBindGroup(0,bind);pass.setVertexBuffer(0,vertex);pass.setIndexBuffer(index,'uint32')
    pass.drawIndexed(state[20]<-.4?g.boatEnd:g.reefEnd)
    pass.setPipeline(spray);pass.drawIndexed(g.indices.length-g.reefEnd,1,g.reefEnd)
    pass.end();device.queue.submit([cmd.finish()])
  }}
}
function webgl(canvas,g,onLost){
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false})
  if(!gl)throw Error('WebGL 2 unavailable')
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,glVertex],[gl.FRAGMENT_SHADER,glFragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  for(const [binding,data] of [[gl.ARRAY_BUFFER,g.vertices],[gl.ELEMENT_ARRAY_BUFFER,g.indices]]){
    gl.bindBuffer(binding,gl.createBuffer());gl.bufferData(binding,data,gl.STATIC_DRAW)
  }
  for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16)}
  const u=gl.getUniformLocation(program,'u[0]')
  gl.enable(gl.DEPTH_TEST)
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  canvas.addEventListener('webglcontextlost',onLost)
  return {name:'WebGL 2',draw(state){
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform4fv(u,state)
    gl.depthMask(true);gl.disable(gl.BLEND)
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT)
    gl.drawElements(gl.TRIANGLES,state[20]<-.4?g.boatEnd:g.reefEnd,gl.UNSIGNED_INT,0)
    gl.depthMask(false);gl.enable(gl.BLEND)
    gl.drawElements(gl.TRIANGLES,g.indices.length-g.reefEnd,gl.UNSIGNED_INT,4*g.reefEnd)
  }}
}
export async function renderer(canvas,g,onLost,forceGL){
  if(navigator.gpu&&!forceGL){
    try{return await gpu(canvas,g,onLost)}
    catch(error){console.warn('Ocean Studio using WebGL 2',error)}
  }
  return webgl(canvas,g,onLost)
}

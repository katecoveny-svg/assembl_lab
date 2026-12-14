// Project a moving patch of ocean through Snell's law into a light field.
// The area ratio brightens the folds and additive blending sums ray crossings.
// The patch is centred below the film. Outlying samples fade to open water.
export function fluxShader(waveFunction){
  return `
  @group(0) @binding(0) var<uniform> u:array<vec4f,10>;
  ${waveFunction}
  struct Ray { @builtin(position) screen:vec4f, @location(0) source:vec2f }
  @vertex fn trace(@builtin(vertex_index) i:u32)->Ray{
    let source=vec2f(f32(i%321u),f32(i/321u))*.125-vec2f(20.);
    let wave=sea(source,u[0].w);
    let incident=-normalize(u[4].xyz);
    let bent=refract(incident,normalize(vec3f(-wave.x,1.,-wave.y)),.7502);
    let mean=refract(incident,vec3f(0.,1.,0.),.7502);
    let shift=mean.xz/mean.y*7.0-bent.xz/bent.y*(7.0+wave.z);
    return Ray(vec4f((source+shift)/18.,0.,1.),source);
  }
  @fragment fn irradiance(inRay:Ray)->@location(0) vec4f{
    let a=dpdx(inRay.source);
    let b=dpdy(inRay.source);
    let flux=abs(a.x*b.y-b.x*a.y)*455.1111;
    return vec4f(min(flux,6.)*.145,0.,0.,1.);
  }`
}
export async function lightField(device,uniforms,waveFunction){
  const module=device.createShaderModule({code:fluxShader(waveFunction)})
  const blend={operation:'add',srcFactor:'one',dstFactor:'one'}
  const pipeline=await device.createRenderPipelineAsync({
    layout:'auto',vertex:{module,entryPoint:'trace'},
    fragment:{module,entryPoint:'irradiance',targets:[{format:'rgba8unorm',blend:{color:blend,alpha:blend}}]}
  })
  const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:uniforms}}]})
  const view=device.createTexture({size:[768,768],format:'rgba8unorm',
    usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}).createView()
  const sampler=device.createSampler({magFilter:'linear',minFilter:'linear'})
  const indices=device.createBuffer({size:320*320*24,usage:GPUBufferUsage.INDEX,mappedAtCreation:true})
  const data=new Uint32Array(indices.getMappedRange())
  for(let y=0;y<320;y++)for(let x=0;x<320;x++){
    const a=y*321+x
    data.set([a,a+1,a+321,a+321,a+1,a+322],(y*320+x)*6)
  }
  indices.unmap()
  return {view,sampler,draw(cmd){
    const pass=cmd.beginRenderPass({colorAttachments:[{view,clearValue:[0,0,0,0],loadOp:'clear',storeOp:'store'}]})
    pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.setIndexBuffer(indices,'uint32')
    pass.drawIndexed(320*320*6);pass.end()
  }}
}

// Capture the garden once per edit. Reuse one depth-only program for the
// sun instead of running the final terrain, leaves and water shaders twice.
export function canopy(T,renderer,scene,compact,hour){
 const span=compact?768:1280
 const rt=new T.WebGLRenderTarget(span,span,{depthTexture:new T.DepthTexture(span,span,T.UnsignedIntType)})
 const eye=new T.OrthographicCamera(-6,6,5,-5,.25,28)
 eye.position.set(hour===1?-9:7,hour===1?4.8:8,-5)
 eye.lookAt(0,0,0);eye.updateMatrixWorld()
 const previously=renderer.getRenderTarget(),original=scene.overrideMaterial
 const depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const hidden=[],receivers=new Set()
 scene.traverse(mesh=>{
   const m=mesh.material
   if(!m)return
   if(mesh.visible&&(m.transparent||mesh.name==='Southern Alps')){
     mesh.visible=false;hidden.push(mesh)
   }
   if(m.isShaderMaterial&&(m.uniforms.plants||m.uniforms.forest||m.uniforms.botanical))receivers.add(m)
 })
 try{
   scene.overrideMaterial=depth
   renderer.setRenderTarget(rt)
   renderer.render(scene,eye)
 }finally{
   renderer.setRenderTarget(previously)
   scene.overrideMaterial=original
   hidden.forEach(mesh=>mesh.visible=true)
   depth.dispose()
 }
 const solar=new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
 for(const m of receivers){
   m.uniforms.exposure={value:new T.Vector3(...[[1.12,1.08,1.02],[1.12,.67,.48],[.13,.21,.34]][hour??0])}
   m.uniforms.lightDepth={value:rt.depthTexture}
   m.uniforms.solar={value:solar}
   const root=m.uniforms.botanical?'(instanceMatrix*vec4(position,1.)).xyz':'position'
   m.vertexShader='varying vec3 resting;\n'+m.vertexShader.replace('void main(){','void main(){resting='+root+';')
   const fragment=m.uniforms.botanical?
     m.fragmentShader.replace('/* receive canopy */','transmission=canopyLight();'):
     m.fragmentShader.replace('#include <colorspace_fragment>',
       'gl_FragColor.rgb*=exposure*mix(vec3(.39,.50,.59),vec3(1.55,1.39,1.21),canopyLight());\n#include <colorspace_fragment>')
   m.fragmentShader=`
     uniform vec3 exposure;
     uniform highp sampler2D lightDepth;
     uniform mat4 solar;
     varying vec3 resting;
     float canopyLight(){
       vec3 q=(solar*vec4(resting,1.)).xyz*.5+.5;
       vec2 d=min(q.xy,1.-q.xy);
       ivec2 dims=textureSize(lightDepth,0);
       vec2 cell=q.xy*vec2(dims)-.5;
       ivec2 base=clamp(ivec2(floor(cell)),ivec2(0),dims-2);
       vec2 f=fract(cell);
       vec4 depths=vec4(texelFetch(lightDepth,base,0).r,
         texelFetch(lightDepth,base+ivec2(1,0),0).r,
         texelFetch(lightDepth,base+ivec2(0,1),0).r,
         texelFetch(lightDepth,base+ivec2(1,1),0).r);
       vec4 visible=smoothstep(q.z-.00135,q.z-.00025,depths);
       float sky=mix(mix(visible.x,visible.y,f.x),mix(visible.z,visible.w,f.x),f.y);
       float light=mix(.51,sky,smoothstep(0.,.12,min(d.x,d.y)));
       vec2 p=resting.xz+resting.y*vec2(-.87,.62);
       float ripple=.58*sin(1.91*p.x-2.4*p.y)+.4*cos(3.4*p.y+2.9*p.x)+.14*sin(9.7*p.x+6.6*p.y);
       light*=.30+.70*smoothstep(-.67,.43,ripple);
       return mix(light,.57,smoothstep(4.25,8.05,max(-resting.z,abs(resting.x)*.68)));
     }
   `+fragment
   m.needsUpdate=true
 }
 return rt
}

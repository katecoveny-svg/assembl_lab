// One sun depth pass per garden change. Sample the undeformed root positions
// as the foliage moves so the shadows remain quiet on mobile.
export function canopy(T,renderer,scene,compact,hour){
 const span=compact?768:1280
 const rt=new T.WebGLRenderTarget(span,span,{depthTexture:new T.DepthTexture(span,span,T.UnsignedIntType)})
 const eye=new T.OrthographicCamera(-6,6,5,-5,.25,28)
 eye.position.set(hour===1?-9:7,hour===1?4.8:8,-5)
 eye.lookAt(0,0,0);eye.updateMatrixWorld()
 const previously=renderer.getRenderTarget()
 try{
   renderer.setRenderTarget(rt)
   renderer.render(scene,eye)
 }finally{renderer.setRenderTarget(previously)}
 const solar=new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
 scene.traverse(mesh=>{
   const m=mesh.material
   if(!m?.isShaderMaterial||m.transparent||!m.uniforms.plants&&!m.uniforms.forest)return
   m.uniforms.lightDepth={value:rt.depthTexture}
   m.uniforms.solar={value:solar}
   m.vertexShader='varying vec3 resting;\n'+m.vertexShader.replace('void main(){','void main(){resting=position;')
   m.fragmentShader=`
     uniform sampler2D lightDepth;
     uniform mat4 solar;
     varying vec3 resting;
     vec3 windowLight(){
       vec3 q=(solar*vec4(resting,1.)).xyz*.5+.5;
       vec2 d=min(q.xy,1.-q.xy);
       vec2 radius=vec2(.00122,.00141);
       float sky=0.;
       for(int i=0;i<4;i++){
         sky+=.25*step(q.z-.00128,texture2D(lightDepth,q.xy+radius).r);
         radius=vec2(-radius.y,radius.x);
       }
       float light=mix(.51,sky,smoothstep(0.,.12,min(d.x,d.y)));
       vec2 p=resting.xz+resting.y*vec2(-.87,.62);
       float ripple=.58*sin(1.91*p.x-2.4*p.y)+.4*cos(3.4*p.y+2.9*p.x)+.14*sin(9.7*p.x+6.6*p.y);
       light*=.39+.61*smoothstep(-.67,.43,ripple);
       return mix(mix(vec3(.39,.50,.60),vec3(1.44,1.33,1.19),light),vec3(1.),smoothstep(4.25,8.05,max(-resting.z,abs(resting.x)*.68)));
     }
   `+m.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb*=windowLight();\n#include <colorspace_fragment>')
   m.needsUpdate=true
 })
 return rt
}

// When the device is struggling and the eye has settled, retain terrain
// colour AND depth. Moving objects still intersect the actual garden.
// Never resample the saved view for a different pose.
export function stillBank(T,renderer,scene,camera){
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 target.texture.colorSpace=T.SRGBColorSpace
 const screen=new T.Scene()
 const material=new T.ShaderMaterial({
   uniforms:{garden:{value:target.texture},surface:{value:target.depthTexture}},
   depthFunc:T.AlwaysDepth,
   vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`uniform sampler2D garden;
     uniform highp sampler2D surface;
     void main(){
       ivec2 pixel=ivec2(gl_FragCoord.xy);
       gl_FragDepth=texelFetch(surface,pixel,0).r;
       gl_FragColor=texelFetch(garden,pixel,0);
       #include <colorspace_fragment>
     }`
 })
 const copy=new T.Mesh(new T.PlaneGeometry(2,2),material)
 copy.frustumCulled=false
 screen.add(copy)
 let valid=false
 return {
   draw(hold,dirty){
     try{
       if(!hold){
         valid=false
         renderer.render(scene,camera)
         return
       }
       if(!valid||dirty){
         const {width,height}=renderer.domElement
         target.setSize(width,height)
         renderer.setRenderTarget(target)
         camera.layers.set(0)
         renderer.render(scene,camera)
         renderer.setRenderTarget(null)
         valid=true
       }
       camera.layers.enableAll()
       // The copy covers colour and depth at every pixel. No clear needed.
       renderer.autoClear=false
       renderer.render(screen,camera)
       camera.layers.set(1)
       renderer.render(scene,camera)
     }finally{
       renderer.autoClear=true
       camera.layers.enableAll()
       renderer.setRenderTarget(null)
     }
   },
   dispose(){
     copy.geometry.dispose();material.dispose();target.dispose()
   }
 }
}

// When the device is struggling and the eye has settled, retain terrain
// colour AND depth. Moving objects still intersect the actual garden.
// Never resample the saved view for a different pose.
export function stillBank(T,renderer,scene,camera){
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 target.texture.colorSpace=T.SRGBColorSpace
 const screen=new T.Scene()
 const material=new T.ShaderMaterial({
   uniforms:{garden:{value:target.texture},surface:{value:target.depthTexture},
     focus:{value:2},aperture:{value:0},clip:{value:new T.Vector2(camera.near,camera.far)}},
   depthFunc:T.AlwaysDepth,
   vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`uniform sampler2D garden;
     uniform highp sampler2D surface;
     uniform float focus,aperture;
     uniform vec2 clip;
     void main(){
       ivec2 pixel=ivec2(gl_FragCoord.xy);
       gl_FragDepth=texelFetch(surface,pixel,0).r;
       vec3 c=texelFetch(garden,pixel,0).rgb;
       // A circle of confusion in drawing-buffer pixels. Leave the focal
       // plane intact and limit the softening to the near and far field.
       float iz=mix(1./clip.x,1./clip.y,gl_FragDepth);
       float coc=clamp(aperture*abs(iz-1./focus)-.41,0.,4.8);
       vec2 texel=1./vec2(textureSize(garden,0));
       vec2 uv=gl_FragCoord.xy*texel;
       if(coc>.14){
         vec2 radius=texel*coc;
         vec3 sum=c;
         vec2 offset=vec2(.34,0.);
         for(int i=0;i<9;i++){
           sum+=texture2D(garden,uv+radius*offset).rgb;
           offset=mat2(-.7374,.6755,-.6755,-.7374)*offset*1.14;
         }
         c=mix(c,sum*.1,smoothstep(.14,.70,coc));
       }
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
     }`
 })
 const copy=new T.Mesh(new T.PlaneGeometry(2,2),material)
 copy.frustumCulled=false
 screen.add(copy)
 let valid=false
 return {
   draw(hold,dirty,pond){
     try{
       // At close range, reuse the same colour and depth target for
       // optical focus. No second full-resolution buffer is necessary.
       const z=camera.position.z,x=camera.position.x
       const close=T.MathUtils.smoothstep(3.65-z,0,1.4)
       const meadow=1-T.MathUtils.smoothstep(Math.abs(x-.46),.14,.69)
       material.uniforms.focus.value=T.MathUtils.lerp(3.2,1.85-.98*meadow,close)
       pond.substrate?.(target,close)
       material.uniforms.aperture.value=close*Math.min(4.6,renderer.domElement.height*.0048)
       if(!hold&&close<=0){
         valid=false
         renderer.render(scene,camera)
         return
       }
       if(!valid||dirty||!hold){
         const {width,height}=renderer.domElement
         target.setSize(width,height)
         renderer.setRenderTarget(target)
         camera.layers.set(0)
         renderer.render(scene,camera)
         renderer.setRenderTarget(null)
         valid=hold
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

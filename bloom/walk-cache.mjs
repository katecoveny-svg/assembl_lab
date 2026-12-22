// When the device is struggling and the eye has settled, retain terrain
// colour AND depth. Moving objects still intersect the actual garden.
// Never resample the saved view for a different pose.
export function stillBank(T,renderer,scene,camera,compact=false){
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 target.texture.colorSpace=T.SRGBColorSpace
 const screen=new T.Scene()
 const material=new T.ShaderMaterial({
   uniforms:{garden:{value:target.texture},surface:{value:target.depthTexture},
     slope:{value:0},offset:{value:0}},
   depthFunc:T.AlwaysDepth,
   vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`uniform sampler2D garden;
     uniform highp sampler2D surface;
     uniform float slope,offset;
     void main(){
       ivec2 pixel=ivec2(gl_FragCoord.xy);
       gl_FragDepth=texelFetch(surface,pixel,0).r;
       vec3 c=texelFetch(garden,pixel,0).rgb;
       // A circle of confusion in drawing-buffer pixels. Leave the focal
       // plane intact and limit the softening to the near and far field.
       float coc=min(abs((1.-gl_FragDepth)*slope-offset)-.41,4.8);
       vec2 texel=1./vec2(textureSize(garden,0));
       vec2 uv=gl_FragCoord.xy*texel;
       if(coc>.14){
         vec2 radius=texel*coc;
         vec3 sum;
         if(coc<1.097){
           // Within one texel the nine spiral taps sample the same 3x3.
           // Group by quadrant. Match moments x, y, xy with one bilinear
           // lookup at (sum(xy)/sum(y),sum(xy)/sum(x)) per group.
           sum=.5850389*c;
           sum+=2.3220519*textureLod(garden,uv+radius*vec2(-.4124213,-.3683278),0.).rgb;
           sum+=2.1967763*textureLod(garden,uv+radius*vec2(-.2183430, .4473097),0.).rgb;
           sum+=2.2161512*textureLod(garden,uv+radius*vec2( .2667270,-.3571844),0.).rgb;
           sum+=2.6799817*textureLod(garden,uv+radius*vec2( .5812364, .2733938),0.).rgb;
         }else{
           sum=c;
           vec2 tap=vec2(.34,0.);
           for(int i=0;i<9;i++){
             sum+=textureLod(garden,uv+radius*tap,0.).rgb;
             tap=mat2(-.7374,.6755,-.6755,-.7374)*tap*1.14;
           }
         }
         c=mix(c,sum*.1,smoothstep(.14,.70,coc));
       }
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
     }`
 })
 // One oversized triangle avoids shading two sets of derivative quads
 // along the full diagonal of the image.
 const triangle=new T.BufferGeometry()
 triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 // The stopped-down overview has zero blur. Give it an exact colour
 // and depth transfer so the lens shader only compiles for close-ups.
 const transfer=new T.ShaderMaterial({
   uniforms:material.uniforms,vertexShader:material.vertexShader,depthFunc:T.AlwaysDepth,
   fragmentShader:`uniform sampler2D garden;
     uniform highp sampler2D surface;
     void main(){
       ivec2 pixel=ivec2(gl_FragCoord.xy);
       gl_FragDepth=texelFetch(surface,pixel,0).r;
       gl_FragColor=vec4(texelFetch(garden,pixel,0).rgb,1.);
       #include <colorspace_fragment>
     }`
 })
 const copy=new T.Mesh(triangle,material)
 copy.frustumCulled=false
 screen.add(copy)
 let valid=false
 return {
   draw(hold,dirty,pond){
     try{
       // At close range, reuse the same colour and depth target for
       // optical focus. No second full-resolution buffer is necessary.
       const z=camera.position.z,x=camera.position.x
       // Focus on the far bank once the eye has cleared the pond.
       const close=T.MathUtils.smoothstep(3.65-z,0,1.4)*T.MathUtils.smoothstep(z,-4.75,-2.6)
       const meadow=1-T.MathUtils.smoothstep(Math.abs(x-.46),.14,.69)
       const focus=T.MathUtils.lerp(3.2,1.85-.98*meadow,close)
       pond.substrate?.(target,close)
       const aperture=close*Math.min(1.12,renderer.domElement.height*.00115)
       // Linear in depth-buffer units. Fold the lens constants once per frame.
       material.uniforms.slope.value=aperture*(1/camera.near-1/camera.far)
       material.uniforms.offset.value=aperture*(1/focus-1/camera.far)
       // On phones share the reflection passes’ material programs.
       if(!hold&&close<=0&&!compact){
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
       copy.material=close>0?material:transfer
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
     copy.geometry.dispose();material.dispose();transfer.dispose();target.dispose()
   }
 }
}

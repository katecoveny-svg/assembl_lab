// Full-screen post pass. Depth is read from the actual reef, without a
// second geometry pass. Keep the animal sharp and soften only the water
// and scenery beyond its far side. Clamp the sample disc on mobile.
export const lensVS=`
varying vec2 screenUV;
void main(){
 screenUV=uv;
 gl_Position=vec4(position.xy,0.,1.);
}`
export const lensFS=`
uniform sampler2D reefImage, zBuffer;
uniform float focusFar, aperture;
uniform vec2 resolution;
varying vec2 screenUV;
float distanceAt(vec2 uv){
 float z=texture2D(zBuffer,uv).r;
 return (.018*48.)/(48.-z*(48.-.018));
}
void main(){
 vec2 uv=screenUV;
 float depth=distanceAt(uv);
 float farBlur=smoothstep(0.,1.,1.-focusFar/max(.01,depth));
 vec3 mainColour=texture2D(reefImage,uv).rgb;
 float radius=aperture*farBlur*min(.011*resolution.y,11.);
 vec3 c=mainColour;
 float total=1.;
 vec3 glow=vec3(0.);
 if(radius>.48){
   vec2 dir=vec2(.866,.5);
   mat2 twist=mat2(-.737369,.67549,-.67549,-.737369);
   for(int i=0;i<TAPS;i++){
     dir=twist*dir;
     vec2 sampleUV=uv+dir*radius*sqrt((float(i)+.6)/float(TAPS))/resolution;
     vec3 s=texture2D(reefImage,sampleUV).rgb;
     float accepted=smoothstep(focusFar*.89,focusFar*1.13,distanceAt(sampleUV));
     float bright=max(0.,max(s.g,s.r)-.51);
     float weight=accepted*(1.+bright*3.);
     c+=s*weight;
     total+=weight;
     glow+=s*bright*accepted;
   }
   c=(c+.18*glow)/total;
 }
 vec2 centred=uv-.5;
 float falloff=dot(centred,centred);
 c*=1.105-.52*falloff;
 c=mix(c,c*c*(3.-2.*c),.21);
 c=pow(max(c,vec3(.00001)),vec3(.95,.937,.938));
 gl_FragColor=vec4(c,1.);
}`
export function reefLens(T,renderer,rig,compact){
 const depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 const target=new T.WebGLRenderTarget(1,1,{depthTexture,depthBuffer:true,samples:compact?0:2})
 const uniforms={reefImage:{value:target.texture},zBuffer:{value:depthTexture},
   resolution:{value:new T.Vector2()},focusFar:{value:1},aperture:{value:1}}
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   vertexShader:lensVS,fragmentShader:lensFS,uniforms,defines:{TAPS:compact?9:17},
   depthTest:false,depthWrite:false
 }))
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 plane.frustumCulled=false;scene.add(plane)
 return {
   draw(strength){
     if(strength<=0&&!rig.jellyVisible){renderer.render(rig.scene,rig.camera);return}
     const pixels=renderer.getDrawingBufferSize(uniforms.resolution.value)
     target.setSize(pixels.x,pixels.y)
     const distance=rig.camera.position.distanceTo(rig.shared.sightline.value)
     uniforms.focusFar.value=distance+(rig.stage>0?.014:rig.wide?1.15:rig.selected.size*.46)
     uniforms.aperture.value=strength*(rig.stage>0?2.58:rig.wide?.33:1)
     renderer.setRenderTarget(target)
     renderer.render(rig.scene,rig.camera)
     renderer.setRenderTarget(null)
     renderer.render(scene,camera)
     if(rig.jellyVisible)rig.drawJelly(renderer,target,pixels)
   }
 }
}

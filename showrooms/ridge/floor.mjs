// A polished floor shows you the room upside down. The room is drawn a second time from under the floor, and the floor reads that picture
// back: sharp where a leg stands on it, softer the higher the thing it mirrors, the way ground concrete does.
export const mirrorGlsl=`
  uniform highp sampler2D underPic,underDepth; uniform mat4 underAt,underBack; uniform vec4 under;
  // rgb: what the floor mirrors here. a: how much of it was drawn.
  vec4 underfoot(vec3 p,float rough){
   vec4 q=underAt*vec4(p,1.);vec2 at=q.xy/q.w*.5+.5;
   float near_=length(cameraPosition-p),high=0.;
   // how far above the floor the thing in the mirror is
   for(int i=0;i<5;i++){
    vec2 s=at+vec2(i==1?1.:i==2?-1.:0.,i==3?1.5:i==4?-1.:0.)*5.*under.xy;vec4 w=underBack*vec4(s*2.-1.,texture2D(underDepth,s).r*2.-1.,1.);
    high+=min(6.,max(0.,length(w.xyz/w.w-p)))*.2;
   }
   float wide=clamp(rough*.17*high/(near_+high)*under.z,.7,30.);
   vec3 sum=vec3(0.);float lod=max(0.,log2(wide)-.9);
   for(int i=0;i<8;i++){float a=float(i)*2.39996+.6,r=sqrt((float(i)+.5)/8.);sum+=textureLod(underPic,at+vec2(cos(a)*.62,sin(a)*1.25)*r*wide*under.xy,lod).rgb;}
   vec2 rim=smoothstep(vec2(0.),vec2(.02),at)*smoothstep(vec2(0.),vec2(.02),1.-at);
   return vec4(min(sum*.125,vec3(9.)),rim.x*rim.y*under.w);
  }
`
export function mirrorFloor({T,renderer,scene,level,share}){
 const target=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)})
 const u={underPic:{value:target.texture},underDepth:{value:target.depthTexture},underAt:{value:new T.Matrix4()},underBack:{value:new T.Matrix4()},under:{value:new T.Vector4(1,1,1,0)}}
 const eye=new T.PerspectiveCamera(),at=new T.Vector3(),size=new T.Vector2(),plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
 eye.matrixAutoUpdate=true
 return {u,
  // hide: what does not need drawing twice
  draw(camera,hide){
   renderer.getDrawingBufferSize(size);const w=Math.max(8,Math.round(size.x*share)),h=Math.max(8,Math.round(size.y*share))
   if(target.width!==w||target.height!==h){target.setSize(w,h);u.under.value.set(1/w,1/h,.5*h/Math.tan(camera.fov*Math.PI/360),1)}
   u.under.value.z=.5*h/Math.tan(camera.fov*Math.PI/360);u.under.value.w=1
   camera.updateMatrixWorld();camera.getWorldDirection(at)
   eye.position.set(camera.position.x,2*level-camera.position.y,camera.position.z);eye.up.set(0,-1,0);at.set(eye.position.x+at.x,eye.position.y-at.y,eye.position.z+at.z);eye.lookAt(at)
   eye.near=camera.near;eye.far=camera.far;eye.projectionMatrix.copy(camera.projectionMatrix);eye.updateMatrixWorld()
   // nothing under the floor is drawn: the near plane is laid along it
   plane.set(at.set(0,1,0),-(level+.004)).applyMatrix4(eye.matrixWorldInverse);clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
   const P=eye.projectionMatrix,e=P.elements;q.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w
   eye.projectionMatrixInverse.copy(P).invert()
   u.underAt.value.multiplyMatrices(P,eye.matrixWorldInverse);u.underBack.value.copy(u.underAt.value).invert()
   const was=renderer.getRenderTarget(),map=renderer.shadowMap.needsUpdate,shown=hide.filter(o=>o.visible);renderer.shadowMap.needsUpdate=false;for(const o of shown)o.visible=false
   try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,eye)}finally{renderer.setRenderTarget(was);renderer.shadowMap.needsUpdate=map;for(const o of shown)o.visible=true}
  },
  off(){u.under.value.w=0},
  dispose(){target.depthTexture.dispose();target.dispose()}}
}

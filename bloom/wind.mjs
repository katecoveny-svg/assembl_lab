// A single instanced bed. Each botanical painting is wrapped onto a
// segmented ribbon. Roots stay put while gusts travel through the tips.
// Wind layering inspiration: https://github.com/dedekpo/stylized-scene
import * as T from '/lab/v3/r187/three.mjs'
export function meadowGL(canvas,sheet){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,preserveDrawingBuffer:true})
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,12)
 camera.position.z=5
 const tex=new T.CanvasTexture(sheet)
 tex.premultiplyAlpha=true
 const geo=new T.InstancedBufferGeometry()
 const leaf=new T.PlaneGeometry(1,1,2,8)
 geo.index=leaf.index;geo.setAttribute('position',leaf.attributes.position);geo.setAttribute('uv',leaf.attributes.uv)
 const data=new T.InstancedBufferAttribute(new Float32Array(2800*4),4)
 const attrs=new T.InstancedBufferAttribute(new Float32Array(2800*3),3)
 geo.setAttribute('spec',data);geo.setAttribute('mood',attrs)
 const u={sheet:{value:tex},clock:{value:0},span:{value:new T.Vector2()},hand:{value:new T.Vector2(-800,-800)},dusk:{value:0}}
 const mat=new T.ShaderMaterial({
 transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms:u,
 vertexShader:`
 attribute vec4 spec;
 attribute vec3 mood;
 uniform float clock;
 uniform vec2 span,hand;
 varying vec2 tile;
 varying vec3 shade;
 void main(){
   float stage=clamp((clock-mood.z)*1.8,0.,1.);
   float growth=1.-pow(1.-stage,3.)+.082*sin(stage*3.14159);
   float h=spec.z*growth;
   float tip=max(0.,uv.y-.074);
   float phase=spec.x*.012-spec.y*.009+clock;
   float gust=sin(phase*1.5)+.42*cos(phase*2.1+mood.y)+.18*sin(clock*3.3+mood.y);
   vec2 delta=spec.xy-vec2(0.,spec.z*.71)-hand;
   float touch=exp(-dot(delta,delta)/8900.)*clamp(delta.x*.05,-1.,1.);
   float bend=(gust*.055+touch*.34)*tip*tip;
   vec2 px=spec.xy+h*vec2(position.x*mood.x*1.231+bend,(.07353-uv.y)*1.308+.24*bend*bend);
   float depth=spec.y/span.y;
   float z=depth*2.+cos(position.x*3.)*.017;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(px/span*vec2(2.,-2.)+vec2(-1.,1.),z,1.);
   tile=vec2((mod(spec.w,8.)+uv.x)/8.,1.-(floor(spec.w/8.)+1.-uv.y)/4.);
   shade=vec3(.78+.28*tip+.09*sin(mood.y)+.044*gust,max(0.,.65-depth),tip);
 }`,
 fragmentShader:`
 uniform sampler2D sheet;
 uniform float dusk;
 varying vec2 tile;
 varying vec3 shade;
 void main(){
   vec4 ink=texture2D(sheet,tile);
   if(ink.a<.008)discard;
   vec3 lit=ink.rgb*shade.x;
   lit=mix(lit,vec3(1.,.87,.74)*ink.a,shade.y*.94);
   lit*=mix(vec3(1.),vec3(.72,.8,1.05),dusk);
   gl_FragColor=vec4(lit,ink.a*smoothstep(.0,.12,shade.z+.04));
 }`})
 const bed=new T.Mesh(geo,mat);bed.frustumCulled=false;scene.add(bed)
 return {
   resize(w,h,d){renderer.setDrawingBufferSize(w,h,d);u.span.value.set(w,h)},
   fill(list,hour){
     geo.instanceCount=Math.min(list.length,data.count)
     u.dusk.value=Number(hour===2)
     for(let i=0;i<geo.instanceCount;i++){
       const f=list[i];data.setXYZW(i,f.x,f.y,f.h,f.index);attrs.setXYZ(i,f.flip,f.phase,f.birth)
     }
     data.needsUpdate=attrs.needsUpdate=true
   },
   draw(t,x,y){u.clock.value=t;u.hand.value.set(x,y);renderer.render(scene,camera)},
   dispose(){geo.dispose();mat.dispose();tex.dispose();renderer.dispose()}
 }
}

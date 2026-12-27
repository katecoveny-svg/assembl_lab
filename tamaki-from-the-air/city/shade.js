// Where the sun reaches. The city is drawn once from straight above as heights. Then, for the way the sun is standing, a second map is worked out:
// how high you would have to be at each spot to see it. Anything above that height is in the sun, anything below is in shade, whether it is a street,
// a wall, a tree or a roof. It takes eleven quick passes, so the sun can be moved by hand and every shadow in the city goes with it.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,texture,max,smoothstep,uv,mix} from 'three/tsl'
export const BLOCK={x:-1980,z:-1660,w:4320,h:4040}
const map=(w,h,mips=false)=>{const t=new T.RenderTarget(w,h,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false,generateMipmaps:mips,minFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter,magFilter:T.LinearFilter});t.texture.wrapS=t.texture.wrapT=T.ClampToEdgeWrapping;return t}

export function shade(renderer,sky,cell){
 const W=Math.round(BLOCK.w/cell),H=Math.round(BLOCK.h/cell),high=new T.RenderTarget(W,H,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,samples:0}),a=map(W,H),b=map(W,H),lit=map(Math.round(BLOCK.w/8),Math.round(BLOCK.h/8),true)
 const from=new T.OrthographicCamera(BLOCK.x,BLOCK.x+BLOCK.w,-BLOCK.z,-BLOCK.z-BLOCK.h,1,900);from.position.set(0,600,0);from.rotation.set(-Math.PI/2,0,0);from.updateMatrixWorld()
 const scene=new T.Scene();{const m=new T.MeshBasicNodeMaterial();m.colorNode=vec4(-.7,0,0,1);const sea=new T.Mesh(new T.PlaneGeometry(BLOCK.w*1.2,BLOCK.h*1.2).rotateX(-Math.PI/2),m);sea.position.set(BLOCK.x+BLOCK.w/2,-.7,BLOCK.z+BLOCK.h/2);scene.add(sea)}
 const way=uniform(new T.Vector2(1,0)),fall=uniform(1),quad=new T.QuadMesh()
 const STEPS=Math.floor(Math.log2(Math.max(W,H)))
 // one long look towards the sun, made of ever longer strides
 const stride=(source,n,first)=>{
  const m=new T.NodeMaterial(),step=uniform(n);m.depthTest=m.depthWrite=false
  m.fragmentNode=Fn(()=>{
   const at=uv().toVar(),to=at.add(way.mul(step)).toVar(),out=to.x.lessThan(0).or(to.x.greaterThan(1)).or(to.y.lessThan(0)).or(to.y.greaterThan(1)),far=texture(source,to).toVar(),h=out.select(float(-99),far.x.sub(fall.mul(step)))
   if(first)return vec4(h,step,0,1)
   const here=texture(source,at).toVar();return h.greaterThan(here.x).select(vec4(h,far.y.add(step),0,1),here)
  })()
  return m
 }
 const T0=high.texture,passes=[];for(let i=-1;i<STEPS;i++){const into=i&1?a:b,source=i<0?T0:(into===a?b:a).texture;passes.push([stride(source,i<0?1:2**i,i<0),into])}
 const out=passes[passes.length-1][1].texture
 const place=p=>vec2(p.x.sub(BLOCK.x).div(BLOCK.w),p.z.sub(BLOCK.z).div(BLOCK.h))
 const read=(t,p,lod)=>{const s=texture(t,p);return lod===undefined?s.level(0):s.level(lod)}
 // How much of the sun is in view at a place: a soft edge that widens the further off the thing in the way is.
 const sunAt=(p,lift=0,wide=0)=>Fn(()=>{const q=place(p).toVar(),s=read(out,q).toVar(),soft=s.y.mul(cell*.0052).add(.28+wide),inside=q.x.greaterThan(0).and(q.x.lessThan(1)).and(q.y.greaterThan(0)).and(q.y.lessThan(1));return inside.select(smoothstep(s.x.sub(soft),s.x.add(soft),p.y.add(lift)),float(1))})()
 const top=(p,lod)=>read(T0,place(p),lod).x
 return {scene,from,high,lit,place,sunAt,top,cell,
  // light thrown back up by streets, roofs, water and grass, soft enough to fall on whatever stands beside them
  thrown:(p,lod)=>read(lit.texture,place(p),lod).rgb,
  prepare(ground,lamp){
   const m=new T.NodeMaterial();m.depthTest=m.depthWrite=false
   m.fragmentNode=Fn(()=>{const q=uv().toVar(),h=texture(T0,q).x,p=vec2(q.x.mul(BLOCK.w).add(BLOCK.x),q.y.mul(BLOCK.h).add(BLOCK.z)),s=texture(out,q),soft=s.y.mul(cell*.0052).add(.4),sun=smoothstep(s.x.sub(soft),s.x.add(soft),h.add(.5));return vec4(ground(p,h).mul(sky.sunlight.mul(max(sky.sun.y,0)).mul(sun).add(sky.flat.mul(.72)).add(lamp?lamp(vec3(p.x,0,p.y),1).mul(.8):0)),1)})()
   this.back=m
  },
  measure(){renderer.setRenderTarget(high);renderer.render(scene,from);renderer.setRenderTarget(null)},
  sweep(){
   const s=sky.sun.value,l=Math.hypot(s.x,s.z)||1e-3;way.value.set(s.x/l/W,s.z/l/H);fall.value=Math.max(s.y,-.05)/l*cell
   for(const[m,into]of passes){quad.material=m;renderer.setRenderTarget(into);quad.render(renderer)}
   quad.material=this.back;renderer.setRenderTarget(lit);quad.render(renderer);renderer.setRenderTarget(null)
  },
  dispose(){for(const t of[high,a,b,lit])t.dispose();for(const[m]of passes)m.dispose();this.back?.dispose()}}
}

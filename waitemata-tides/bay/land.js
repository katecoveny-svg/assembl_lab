// The land across the water, as it is seen from the beach: Rangitoto five kilometres off, Motutapu behind its shoulder, Waiheke and the
// Coromandel beyond. Every point was found by walking out over LINZ's measured surface along its bearing (waitemata-tides-tools/bay/strip.c), and keeps
// its own colour, the way it leans and how far away it is. So the light on it is worked out here, at any hour.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,texture,mix,exp,max,dot,sqrt,normalize,uv,clamp,positionWorld,cameraPosition,atan,length} from 'three/tsl'
export const STRIP={bearing:50,span:112,top:3.6,height:4.4,eye:14,far:5200}

export async function land(base,issue=''){
 const get=async n=>{const t=await new T.TextureLoader().loadAsync(base+n+issue);t.colorSpace=T.NoColorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=1;t.needsUpdate=true;return t}
 const [colour,lean]=await Promise.all([get('land.webp'),get('land-n.webp')]);return {colour,lean}
}
export function across(scene,sky,{colour,lean}){
 const lit=(at,lod)=>Fn(()=>{
  const a=(lod===null?texture(colour,at):texture(colour,at).level(lod)).toVar(),b=(lod===null?texture(lean,at):texture(lean,at).level(lod)).toVar()
  // the strip keeps east and north; the page looks along 50 degrees
  const c=Math.cos(STRIP.bearing*Math.PI/180),s=Math.sin(STRIP.bearing*Math.PI/180),e=b.r.mul(2).sub(1),n=b.g.mul(2).sub(1),up=sqrt(max(float(1).sub(e.mul(e)).sub(n.mul(n)),.02)),nn=normalize(vec3(e.mul(c).sub(n.mul(s)),up,e.mul(s).add(n.mul(c)).negate()))
  const own=a.rgb.pow(2.2).mul(vec3(.62,.60,.62)),far=exp(b.b.mul(Math.log(95000)-Math.log(300)).add(Math.log(300)))
  const seen=own.mul(sky.all(nn).add(sky.sunlight.mul(max(dot(nn,sky.sun),0))))
  const phi=at.x.sub(.5).mul(STRIP.span*Math.PI/180),haze=sky.air(vec3(phi.sin(),.022,phi.cos().negate()))
  return vec4(mix(haze,seen,exp(far.mul(sky.clear).negate())),a.a)
 })()
 const R=STRIP.far,rad=Math.PI/180,N=96,pos=[],uvs=[],index=[]
 for(let i=0;i<=N;i++){const u=i/N,phi=(u-.5)*STRIP.span*rad;for(let j=0;j<2;j++){const e=(STRIP.top-j*STRIP.height)*rad;pos.push(Math.sin(phi)*R,STRIP.eye+Math.tan(e)*R,-Math.cos(phi)*R);uvs.push(u,j)}}
 for(let i=0;i<N;i++){const a=i*2;index.push(a,a+1,a+2,a+2,a+1,a+3)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(index)
 const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false});m.fog=false;m.colorNode=lit(uv(),null)
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=-5;scene.add(mesh)
 // the same land in the water, softer
 const inWater=(d,lod)=>Fn(()=>{const at=vec2(sky.turn(d).div(STRIP.span*rad).add(.5),float(STRIP.top).sub(sky.lift(d)).div(STRIP.height)),c=lit(clamp(at,vec2(.001,.004),vec2(.999,.80)),float(lod)).toVar(),on=at.y.greaterThan(.004).and(at.x.greaterThan(.001)).and(at.x.lessThan(.999)).select(float(1),float(0));return vec4(c.rgb,c.a.mul(on))})()
 return {mesh,inWater}
}

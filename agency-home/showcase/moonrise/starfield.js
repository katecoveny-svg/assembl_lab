// The real night sky. About nine thousand stars from the Yale Bright Star Catalogue, placed where they stand over Auckland at
// ten in the evening on the day you visit, with their own brightness and colour. Catalogue file and its layout from
// three-geospatial by Takram (MIT). The Milky Way and the two Magellanic Clouds are drawn in the same frame.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,float,uniform,instancedBufferAttribute,cameraPosition,uv,length,smoothstep,mix,pow,sin,hash,instanceIndex,exp,max,dot,normalize,texture,atan,asin,cross,clamp} from 'three/tsl'

const RAD=Math.PI/180
// Sidereal time at Auckland for 22:00 local on a given day, in radians.
export function auckland(date=new Date()){
 const local=new Date(date.toLocaleString('en-US',{timeZone:'Pacific/Auckland'})),offset=Math.round((local-new Date(date.toLocaleString('en-US',{timeZone:'UTC'})))/36e5)
 const utc=Date.UTC(local.getFullYear(),local.getMonth(),local.getDate(),22-offset),days=utc/864e5-10957.5
 return ((280.46061837+360.98564736629*days+174.763)%360+360)%360*RAD
}
// Equatorial directions to this scene: `facing` is the compass bearing of the scene's -z axis.
export function frame(lst,facing,latitude=-36.85){
 const L=lst,p=latitude*RAD,A=facing*RAD,cl=Math.cos(L),sl=Math.sin(L),cp=Math.cos(p),sp=Math.sin(p),ca=Math.cos(A),sa=Math.sin(A)
 // east, north and up for a unit vector (x,y,z) in the catalogue's frame
 const e=[-sl,cl,0],n=[-cl*sp,-sl*sp,cp],u=[cl*cp,sl*cp,sp]
 const right=e.map((x,i)=>x*ca-n[i]*sa),ahead=e.map((x,i)=>x*sa+n[i]*ca)
 return new T.Matrix3().set(...right,...u,...ahead.map(x=>-x))
}
export function starfield(bytes,noise,{low=false}={}){
 const total=bytes.byteLength/10,count=Math.min(total,low?5200:total),shorts=new Int16Array(bytes),raw=new Uint8Array(bytes)
 const at=new Float32Array(count*3),look=new Float32Array(count*4)
 for(let i=0;i<count;i++){
  for(let k=0;k<3;k++)at[i*3+k]=shorts[i*5+k]/0x7fff
  look[i*4]=raw[i*10+7]/255;look[i*4+1]=raw[i*10+8]/255;look[i*4+2]=raw[i*10+9]/255;look[i*4+3]=-2+10*raw[i*10+6]/255
 }
 const turn=uniform(new T.Matrix3()),lens=uniform(.001),size=uniform(2),shown=uniform(1),clock=uniform(0)
 const m=new T.SpriteNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending});m.fog=false
 const eq=instancedBufferAttribute(new T.InstancedBufferAttribute(at,3),'vec3'),info=instancedBufferAttribute(new T.InstancedBufferAttribute(look,4),'vec4')
 const d=turn.mul(eq),mag=info.w,far=float(3600)
 // Brighter stars are a little larger as well as brighter, the way a lens and an eye both see them.
 const flux=pow(float(10),mag.mul(-.4).mul(.50)).min(1.5),big=smoothstep(-1,4.5,mag).oneMinus()
 m.positionNode=cameraPosition.add(d.mul(far))
 m.scaleNode=vec2(size.mul(big.mul(.9).add(.8)).mul(far).mul(lens))
 // Low stars are dimmed and reddened by the long path through the air, and they flicker more.
 const low_=smoothstep(.0,.30,d.y).oneMinus(),thin=exp(float(-.11).div(max(d.y,.012))),flicker=sin(clock.mul(hash(instanceIndex).mul(5).add(3)).add(hash(instanceIndex.add(9)).mul(60))).mul(low_.mul(.26).add(.06)).add(1)
 const hue=mix(vec3(1),info.xyz.clamp(0,1),.16);m.colorNode=mix(hue,hue.mul(vec3(1,.82,.62)),low_.mul(.6)).mul(flux).mul(thin).mul(flicker).mul(shown).mul(5).min(vec3(1.5)).toVertexStage()
 const r=length(uv().sub(.5)).mul(2);m.opacityNode=exp(r.mul(r).mul(-5.5)).mul(smoothstep(.55,1,r).oneMinus())
 const o=new T.Sprite(m);o.count=count;o.frustumCulled=false;o.renderOrder=-5
 // The band of the galaxy, by its own pole and centre, with dust lanes. Returns light to add to the sky.
 const pole=new T.Vector3(Math.cos(27.13*RAD)*Math.cos(192.86*RAD),Math.cos(27.13*RAD)*Math.sin(192.86*RAD),Math.sin(27.13*RAD)),centre=new T.Vector3(Math.cos(-28.94*RAD)*Math.cos(266.4*RAD),Math.cos(-28.94*RAD)*Math.sin(266.4*RAD),Math.sin(-28.94*RAD)),side=new T.Vector3().crossVectors(pole,centre)
 const dir=(ra,dec)=>new T.Vector3(Math.cos(dec*RAD)*Math.cos(ra*RAD),Math.cos(dec*RAD)*Math.sin(ra*RAD),Math.sin(dec*RAD))
 const back=uniform(new T.Matrix3()),P=uniform(pole),C=uniform(centre),S=uniform(side),LMC=uniform(dir(80.9,-69.75)),SMC=uniform(dir(13.2,-72.8))
 const galaxy=Fn(([w])=>{
  const e=back.mul(w),b=asin(clamp(dot(e,P),-1,1)),l=atan(dot(e,S),dot(e,C)),q=vec2(l.mul(.48),b.mul(1.5))
  const n=texture(noise,q).r.mul(.6).add(texture(noise,q.mul(3.1).add(.37)).g.mul(.4)),fine=texture(noise,q.mul(9).add(.11)).b
  const wide=exp(b.mul(b).mul(-22)),core=exp(b.mul(b).mul(-110)),toward=dot(e,C).mul(.5).add(.5)
  const lane=smoothstep(.40,.62,texture(noise,vec2(l.mul(.955),b.mul(1.9).add(.5))).g).mul(exp(b.mul(b).mul(-260)))
  const band=wide.mul(n.mul(1.5).add(.15)).mul(toward.mul(.9).add(.45)).add(core.mul(fine.mul(.9).add(.45)).mul(toward.mul(1.3).add(.4))).mul(lane.mul(-.72).add(1))
  const blob=(c,r,k)=>{const a=dot(e,c).oneMinus();return exp(a.mul(-1).div(r)).mul(fine.mul(.7).add(.65)).mul(k)}
  const light=vec3(.62,.72,1).mul(band.mul(.013)).add(vec3(.70,.78,1).mul(blob(LMC,.0030,.030).add(blob(SMC,.0011,.022))))
  return light.mul(smoothstep(.0,.16,w.y)).mul(shown)
 })
 return {o,galaxy,shown,clock,lens,size,point(lst,facing){turn.value.copy(frame(lst,facing));back.value.copy(turn.value).transpose()},dispose(){m.dispose();o.geometry?.dispose?.()}}
}

// The stars that are really up, where they are for the hour, and the moon as much of it as is lit. Places and brightnesses are from the
// Yale Bright Star Catalogue. No names and no lines are drawn between them.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,mix,smoothstep,max,min,pow,dot,normalize,positionWorld,cameraPosition,uv,length,attribute,sqrt,cross,varying,instancedBufferAttribute,sin} from 'three/tsl'
const RAD=Math.PI/180
export async function stars(base,issue=''){return new Uint16Array(await fetch(base+'stars.bin'+issue).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error('stars '+r.status))))}
export function night(scene,sky,list,bearing=50){
 const R=6400,dark=uniform(0),pixel=uniform(.001),clock=uniform(0),group=new T.Group(),n=list.length/3,g=new T.PlaneGeometry(2,2),at=new Float32Array(n*4),tone=new Float32Array(n*4)
 for(let i=0;i<n;i++){
  const ra=list[i*3]/65535*2*Math.PI,dec=list[i*3+1]/65535*Math.PI-Math.PI/2,mag=(list[i*3+2]>>8)/255*7-1.5,k=((list[i*3+2]&255)/255*12500+2500)/6500
  at.set([Math.cos(dec)*Math.cos(ra),Math.sin(dec),-Math.cos(dec)*Math.sin(ra),mag],i*4)
  const b=1.25*10**(-.4*(mag-1.8)*.72);tone.set([Math.min(1.25,k**-.45),1,Math.min(1.35,k**.42),b],i*4)
 }
 const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});m.fog=false
 const where=instancedBufferAttribute(new T.InstancedBufferAttribute(at,4)),ink=instancedBufferAttribute(new T.InstancedBufferAttribute(tone,4)),turn=uniform(new T.Matrix3())
 // each star is a small round patch, a little larger the brighter it is, always facing you
 const d=turn.mul(where.xyz).toVar(),side=normalize(cross(vec3(0,1,.0001),d)),over=cross(d,side),size=pixel.mul(float(1.15).add(float(1.1).mul(smoothstep(3.5,-1,where.w)))),q=vec2(uv().x.mul(2).sub(1),uv().y.mul(2).sub(1))
 m.positionNode=cameraPosition.add(d.add(side.mul(q.x).add(over.mul(q.y)).mul(size)).mul(R))
 const height=varying(d.y),bright=varying(ink),share=varying(q)
 m.colorNode=Fn(()=>{const r=length(share),twinkle=sin(clock.mul(3.1).add(bright.w.mul(97)).add(height.mul(311))).mul(.12).add(.94);return vec4(bright.rgb.mul(min(bright.w,4.5)).mul(smoothstep(1,.1,r)).mul(twinkle).mul(dark).mul(smoothstep(.02,.24,height)),1)})()
 const inst=new T.InstancedMesh(g,m,n);inst.frustumCulled=false;inst.renderOrder=-8;{const I=new T.Matrix4();for(let i=0;i<n;i++)inst.setMatrixAt(i,I)}group.add(inst)
 // the moon
 const face=uniform(new T.Vector3(0,-1,0)),sunward=uniform(new T.Vector3(0,1,0)),mm=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide});mm.fog=false
 const s1=normalize(cross(vec3(0,1,.0001),face)),o1=cross(face,s1),big=.0050
 mm.positionNode=cameraPosition.add(face.add(s1.mul(q.x).add(o1.mul(q.y)).mul(big)).mul(R*.98))
 mm.colorNode=Fn(()=>{const r2=dot(share,share),z=sqrt(max(float(1).sub(r2),0)),nn=normalize(s1.mul(share.x).add(o1.mul(share.y)).sub(face.mul(z))),lit=smoothstep(-.04,.10,dot(nn,sunward)),sea=float(1).sub(sky.blot(share.mul(.21).add(.31)).mul(.34));return vec4(vec3(1,.965,.89).mul(sea).mul(mix(float(.03),float(1.5),lit)).mul(mix(float(.45),float(1),dark)),smoothstep(1,.88,r2).mul(lit))})()
 const moon=new T.Mesh(new T.PlaneGeometry(2,2),mm);moon.frustumCulled=false;moon.renderOrder=-7;group.add(moon);scene.add(group)
 const A=new T.Matrix4(),B=new T.Matrix4(),C=new T.Matrix4()
 return {group,dark,pixel,clock,moon,
  // the turn of the sky for a moment in time: the equator's own frame, by star time and latitude, into the page's
  at(time,lat,lon,moonward,toSun){
   const D=time/86400+2440587.5-2451545,lst=((18.697374558+24.06570982441908*D)%24*15+lon)*RAD
   // star time about the pole, the pole tipped down to its height here, then round to the way the page looks
   A.makeRotationY(-lst);B.makeRotationZ(0);const la=lat*RAD
   // after A: x points at the meridian on the equator, y at the north pole, z west of the meridian
   const e=new T.Matrix4().set(0,0,-1,0, Math.cos(la),Math.sin(la),0,0, Math.sin(la),-Math.cos(la),0,0, 0,0,0,1) // to east, up, south
   const b=bearing*RAD;C.set(Math.cos(b),0,Math.sin(b),0, 0,1,0,0, -Math.sin(b),0,Math.cos(b),0, 0,0,0,1)
   turn.value.setFromMatrix4(C.multiply(e).multiply(A));face.value.set(...moonward).normalize();sunward.value.set(...toSun).normalize();moon.visible=moonward[1]>-.03
  },
  star(x,y,z){return new T.Vector3(x,y,z).applyMatrix3(turn.value)},
  dispose(){g.dispose();m.dispose();mm.dispose();moon.geometry.dispose()}}
}

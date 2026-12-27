// Two models of the lab's own, set where they stand: the Sky Tower and the Harbour Bridge. Simplified, and built in code; not scans.
import * as T from 'three/webgpu'
import {Fn,vec3,vec4,float,mix,smoothstep,max,min,pow,exp,dot,normalize,reflect,length,attribute,varying,positionWorld,positionLocal,cameraPosition,sign,uniformArray,uniform,clamp} from 'three/tsl'
const WHERE={tower:{x:-390.6,y:29.6,z:-188.3,turn:0},bridge:{x:-1866.7,y:-.55,z:-2124.5,turn:1.0642}}
const SKIN={tower:[[.50,.485,.455,0],[.42,.41,.385,0],[.05,.085,.115,1],[.05,.055,.06,.3],[.40,.42,.44,.2],[.6,.05,.03,0]],bridge:[[.165,.185,.205,.1],[.21,.23,.25,.1],[.05,.052,.056,0],[.34,.325,.30,0],[.42,.41,.39,0],[.6,.05,.03,0]]}
export function marks(scene,sky,shade,look,raw,{night,rise}){
 const n=raw[0]|raw[1]<<8|raw[2]<<16|raw[3]<<24,head=JSON.parse(new TextDecoder().decode(raw.subarray(4,4+n)));let at=4+n;const cut=l=>{const b=raw.slice(at,at+l).buffer;at+=l+(4-l%4)%4;return b},made={}
 for(const h of head){
  const p=new Int16Array(cut(h.c*6)),q=new Int8Array(cut(h.c*3)),k=new Uint8Array(cut(h.c*2)),ix=new Uint16Array(cut(h.i*2)),pos=new Float32Array(h.c*3),nor=new Float32Array(h.c*3),kind=new Float32Array(h.c*2);for(let i=0;i<h.c*3;i++){pos[i]=p[i]/32767*h.s;nor[i]=q[i]/127}for(let i=0;i<h.c;i++){kind[i*2]=k[i*2];kind[i*2+1]=k[i*2+1]/255}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('kind',new T.BufferAttribute(kind,2));g.setIndex(new T.BufferAttribute(ix,1))
  const w=WHERE[h.n],mesh=new T.Mesh(g);mesh.position.set(w.x,w.y,w.z);mesh.rotation.y=w.turn;mesh.frustumCulled=false;mesh.updateMatrixWorld()
  const skin=uniformArray(SKIN[h.n].map(c=>new T.Vector4(...c))),m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false;const c=Math.cos(w.turn),s=Math.sin(w.turn),nl=attribute('normal','vec3'),nw=varying(vec3(nl.x.mul(c).add(nl.z.mul(s)),nl.y,nl.z.mul(c).sub(nl.x.mul(s)))),ki=varying(attribute('kind','vec2')),tower=h.n==='tower',up=varying(positionLocal.y)
  if(tower){const lift=clamp(rise.sub(.62).div(.36),0,1),e=float(1).sub(pow(float(1).sub(lift),3));m.positionNode=vec3(positionLocal.x,positionLocal.y.mul(e),positionLocal.z)}
  m.colorNode=Fn(()=>{
   const P=positionWorld,view=cameraPosition.sub(P),far=length(view),v=view.div(far),n0=normalize(nw),N=n0.mul(sign(dot(n0,v))).toVar(),k=skin.element(ki.x.add(.5).toInt()),sun=max(dot(N,sky.sun),0).mul(shade.sunAt(P.add(N.mul(vec3(6,0,6))),1)),r=reflect(v.negate(),N),c=max(dot(N,v),.02),fres=float(.06).add(pow(float(1).sub(c),5).mul(.9)).mul(k.w.mul(.9).add(.04))
   const e=sky.sunlight.mul(sun).add(sky.all(N).mul(.86)).add(sky.flat.mul(max(N.y.mul(-.5).add(.5),0)).mul(.18)),shine=sky.look(normalize(vec3(r.x,max(r.y,.03),r.z)),2).mul(fres).add(sky.sunlight.mul(pow(max(dot(r,sky.sun),0),260)).mul(k.w).mul(3).mul(sun.greaterThan(0).select(float(1),float(0))))
   // the pod is lit from inside, and the mast has its red lamp
   const lamp=ki.x.sub(5).abs().lessThan(.5).select(vec3(2.6,.18,.10).mul(night.mul(.9).add(.25)),vec3(0)),room=tower?k.w.greaterThan(.9).select(vec3(1,.70,.40).mul(night.mul(.62).add(.05)),vec3(0)):vec3(0)
   return look.haze(k.rgb.mul(ki.y.mul(.6).add(.4)).mul(e).add(shine).add(lamp).add(room),far,v)
  })()
  mesh.material=m;scene.add(mesh);const f=new T.MeshBasicNodeMaterial({side:T.DoubleSide});f.fog=false;if(m.positionNode)f.positionNode=m.positionNode;f.colorNode=vec4(positionWorld.y,0,0,1);if(tower){const l=new T.Mesh(g,f);l.position.copy(mesh.position);l.rotation.copy(mesh.rotation);l.frustumCulled=false;shade.scene.add(l)}
  made[h.n]=mesh
 }
 return made
}

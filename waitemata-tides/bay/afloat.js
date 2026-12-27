// What stands in the water: the boat from the front page at anchor, sails out in the channel, and the post the height is read from.
// These are ours. The beach, the island and the tide are not.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,texture,mix,smoothstep,max,pow,exp,dot,normalize,reflect,attribute,positionWorld,normalWorld,cameraPosition,length,uv,abs,varying,positionLocal,step,fract,Discard} from 'three/tsl'
import {FIELD} from './beach.js'

async function unpack(r){const b=new Uint8Array(await r.arrayBuffer());return b[0]===31&&b[1]===139?new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()):b}
export async function launch(base,issue=''){
 const b=await unpack(await fetch(base+'boat.bin'+issue).then(r=>r.ok?r:Promise.reject(new Error('boat '+r.status)))),v=new DataView(b.buffer,b.byteOffset),n=v.getUint32(0,true),m=v.getUint32(4,true);let o=8
 const p=new Int16Array(b.slice(o,o+=n*6).buffer),q=new Int8Array(b.slice(o,o+=n*3).buffer),c=b.slice(o,o+=n*4),index=new Uint16Array(b.slice(o,o+=m*2).buffer)
 return {n,p,q,c,index}
}
export function afloat(scene,sky,noise,sand,hull){
 const low=uniform(0),root=new T.Group();scene.add(root);const clean=[]
 // paint, wood and cloth, in the light there is
 const finish=(albedo,n,gloss,lit=float(1))=>Fn(()=>{
  const view=cameraPosition.sub(positionWorld),far=length(view),v=view.div(far),nn=n.toVar(),f=max(dot(nn,v),.02),F=float(.03).add(float(.97).mul(pow(float(1).sub(f),5))),r=reflect(v.negate(),nn).toVar();r.y.assign(abs(r.y).max(.02))
  const body=albedo.mul(sky.all(nn).add(sky.sunlight.mul(max(dot(nn,sky.sun),0)).mul(lit))),c=mix(body,sky.look(normalize(r),3.5),F.mul(gloss)),haze=sky.air(vec3(v.x.negate(),.02,v.z.negate()))
  return mix(c,haze,float(1).sub(exp(far.mul(sky.clear).negate())))
 })()
 // dry below the waterline while the sea is looking at it
 const dry=()=>low.greaterThan(.5).and(positionWorld.y.lessThan(sand.level.add(.01)))
 const make=(g,build)=>{const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false;m.colorNode=Fn(()=>{Discard(dry());return build()})();const o=new T.Mesh(g,m);o.renderOrder=3;clean.push(g,m);return o}
 // the boat
 let yacht=null
 if(hull){
  const g=new T.BufferGeometry(),pos=new Float32Array(hull.n*3),nor=new Float32Array(hull.n*3);for(let i=0;i<hull.n*3;i++){pos[i]=hull.p[i]*.01;nor[i]=hull.q[i]/126}
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('paint',new T.BufferAttribute(hull.c,4,true));g.setIndex(new T.BufferAttribute(hull.index,1))
  yacht=make(g,()=>{const a=attribute('paint','vec4'),shell=a.w.greaterThan(.9);return finish(shell.select(vec3(.80,.78,.74),a.rgb.mul(.82)),normalize(normalWorld),a.w.greaterThan(.3).select(float(.9),float(.35)))});root.add(yacht)
 }
 // a small yacht under sail: hull, coach roof, mast, and two sails with some wind in them
 const sail=()=>{
  const pos=[],nor=[],col=[],idx=[],put=(P,Q,nu,nv,c)=>{const b=pos.length/3;for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const p=P(i/nu,j/nv),e=.002,a=P(Math.min(1,i/nu+e),j/nv),a0=P(Math.max(0,i/nu-e),j/nv),d=P(i/nu,Math.min(1,j/nv+e)),d0=P(i/nu,Math.max(0,j/nv-e)),u=[a[0]-a0[0],a[1]-a0[1],a[2]-a0[2]],w=[d[0]-d0[0],d[1]-d0[1],d[2]-d0[2]],n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n)||1;pos.push(...p);nor.push(n[0]/l*Q,n[1]/l*Q,n[2]/l*Q);col.push(...c)}for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=b+i*(nv+1)+j;idx.push(a,a+1,a+nv+1,a+nv+1,a+1,a+nv+2)}}
  const L=11.5,beam=u=>1.75*Math.pow(Math.max(0,1-Math.abs(u*2-.92)**2.4*(u>.46?.82:.42)),.75)*(u>.985?.2:1),sheer=u=>1.02+.34*u*u
  for(const s of[-1,1])put((u,v)=>[(u-.5)*L,sheer(u)*(1-v)-.28*v,s*beam(u)*Math.pow(1-v*.999,.42)*(1-.12*v)],s,28,8,[.86,.85,.82,.8])
  put((u,v)=>[(u-.5)*L,sheer(u),(v*2-1)*beam(u)],-1,28,2,[.70,.66,.58,.1])
  put((u,v)=>[-1.6+u*4.2,sheer(.5)+.42*Math.sin(Math.PI*v)**.4*(1-.25*u),(v*2-1)*.85*(1-.3*u)],-1,6,8,[.84,.84,.82,.5])
  put((u,v)=>{const a=v*2*Math.PI;return [.55+Math.cos(a)*.075,1+u*14.2,Math.sin(a)*.075]},1,2,7,[.72,.73,.74,.4])
  put((u,v)=>{const a=v*2*Math.PI;return [.5-u*4.5,2.15+Math.cos(a)*.07,Math.sin(a)*.07+u*.55]},1,2,6,[.72,.73,.74,.4])
  const camber=(u,k)=>k*4*u*(1-u)*(1.3-u*.6)
  put((u,v)=>{const w=4.4*(1-v)**.86+.16;return [.45-u*w,2.3+v*12.5,.55*u*(1-v*.55)+camber(u,.42)*(1-v*.5)]},1,10,16,[.93,.92,.88,.05])
  put((u,v)=>{const w=4.9*(1-v)**1.02+.05,x=5.55-v*4.8;return [x-u*w,1.55+v*11.6+u*.35*(1-v),.75*u*(1-v*.6)+camber(u,.5)*(1-v*.45)]},1,10,14,[.95,.94,.90,.05])
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('paint',new T.Float32BufferAttribute(col,4));g.setIndex(idx);return g
 }
 const cloth=sail(),fleet=[[-150,860,1,2.1],[420,1500,-1,2.4],[-640,2300,1,2.0]].map(([x,f,way,speed],i)=>{
  const o=make(cloth,()=>{const a=attribute('paint','vec4'),v=normalize(cameraPosition.sub(positionWorld)),n=normalize(normalWorld),nn=dot(n,v).lessThan(0).select(n.negate(),n),thin=a.w.lessThan(.08)
   // sun comes through a sail from behind
   return finish(a.rgb,nn,a.w,thin.select(float(1),float(1))).add(thin.select(a.rgb.mul(sky.sunlight).mul(max(dot(nn,sky.sun).negate(),0)).mul(.42),vec3(0)))})
  o.userData={x,f,way,speed,i};root.add(o);return o})
 // the post, and the plate with the height on it
 const board=(()=>{
  const c=document.createElement('canvas');c.width=128;c.height=2048;const x=c.getContext('2d'),top=4.4,ppm=c.height/top,Y=m=>(top-m)*ppm;x.fillStyle='#f4f1ea';x.fillRect(0,0,c.width,c.height)
  x.fillStyle='#24161f';for(let d=0;d<=43;d++){const y=Y(d/10);if(d%10===0)x.fillRect(0,y-4,c.width,8);else if(d%5===0)x.fillRect(0,y-3,74,6);else x.fillRect(0,y-2,40,4)}
  x.font='600 128px "Instrument Sans",Helvetica,Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';for(let m=0;m<=4;m++)x.fillText(String(m),88,Y(m+(m<4?.24:.2)))
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;clean.push(t);return t})()
 const PX=11.5,PF=43,ground=sand.at(PX,PF),post=new T.Group(),timber=new T.BoxGeometry(.30,4.75-ground+1,.28,2,40,2);{const p=timber.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),k=Math.sin(y*7.1+p.getX(i)*9)*.006;p.setX(i,p.getX(i)+k);p.setZ(i,p.getZ(i)-k*.6)}timber.computeVertexNormals()}
 const wood=make(timber,()=>{const p=positionWorld,g=texture(noise,vec2(p.x.add(p.z).mul(2.1),p.y.mul(.09))).r.sub(.5).mul(.55).add(texture(noise,vec2(p.x.sub(p.z).mul(5.3),p.y.mul(.33))).g.sub(.5).mul(.35)),wet=smoothstep(.25,-.05,p.y.sub(max(sand.wet,sand.level))),weed=smoothstep(2.3,1.5,p.y.add(texture(noise,p.xy.mul(.8)).g.sub(.5).mul(.7)))
  const a=mix(vec3(.36,.33,.29),vec3(.16,.155,.10),weed).mul(g.add(1)).mul(mix(float(1),float(.55),wet));return finish(a,normalize(normalWorld),mix(float(.05),float(.45),wet))})
 wood.position.y=(4.75+ground-1)/2;const plate=make(new T.BoxGeometry(.27,4.4,.02),()=>{const p=positionWorld,front=normalWorld.z.greaterThan(.5),wet=smoothstep(.06,-.02,p.y.sub(max(sand.wet,sand.level)));return finish(front.select(texture(board,uv()).rgb,vec3(.8)).mul(mix(float(.94),float(.80),wet)),normalize(normalWorld),float(.5))})
 plate.position.set(0,2.2,.155);const cap=make(new T.BoxGeometry(.36,.06,.34),()=>finish(vec3(.72,.60,.42),normalize(normalWorld),float(.7)));cap.position.y=4.78;post.add(wood,plate,cap);post.position.set(PX,0,-PF);post.rotation.y=-.12;root.add(post)
 return {root,low,post:{x:PX,f:PF},yacht,
  step(t,level){
   if(yacht){yacht.position.set(74,level+.02*Math.sin(t*.8),-468);yacht.rotation.set(.006*Math.sin(t*.7),-.42+.05*Math.sin(t*.021),.004*Math.sin(t*.57+1))}
   for(const o of fleet){const {x,f,way,speed,i}=o.userData,span=f*1.15,m=span*2,go=(((x+way*speed*t*.8+span)%m)+m)%m-span;o.position.set(go,level+.05*Math.sin(t*.6+i*2),-f);o.rotation.set(way*(.10+.02*Math.sin(t*.5+i)),way>0?0:Math.PI,.01*Math.sin(t*.43+i),'YXZ')}
  },
  dispose(){for(const x of clean)x.dispose()}}
}

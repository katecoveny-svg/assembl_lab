// The city from tamaki-from-the-air, with everything Auckland Transport has out in it. What is where comes from timetable.js; this only draws it.
// Buses, trains and ferries are at their real size, on the real street, on the left. Behind each runs the way it has just come.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,mix,smoothstep,max,min,pow,dot,normalize,length,attribute,varying,positionWorld,positionLocal,normalLocal,cameraPosition,sign,reflect,sin,cos,uniform,exp,cross,dFdx,dFdy} from 'three/tsl'
import {open as openCity} from '../../tamaki-from-the-air/city/city.js'
import {grid,BLOCK} from '../../tamaki-from-the-air/city/place.js'
import {busGeometry,trainGeometry,ferryGeometry} from '../live/vehicles.js'
import {bridgeDeckAt} from '../live/landmarks-data.mjs'
import {progress,spot,corner,under,depth} from './timetable.js'

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),SEA=-.55,KINDS=['bus','train','ferry'],SIDE={bus:2.7,train:0,ferry:0},LIFT={bus:.12,train:.35,ferry:0}
// the way behind: rose for a bus, amber for a train, white for a ferry's wake
const TINT={bus:[1.72,.80,.98],train:[1.9,.86,.30],ferry:[1.2,1.32,1.36]},WIDE={bus:1.1,train:1.4,ferry:5},LONG={bus:6,train:36,ferry:17}

export async function open(canvas,{table,low=false,webgl=false,time,at,tick,home}={}){
 const city=await openCity(canvas,{low,webgl,time,rise:1,tick,home});let mine=null,fleet=null,heights=null
 const max_={bus:low?260:700,train:low?40:90,ferry:40},paths=new Map()
 /** One line, close enough together in the city to lie on its ground. */
 function path(shape){
  let p=paths.get(shape);if(p)return p;const a=table.so[shape],b=table.so[shape+1],x=[],y=[],z=[],m=[],ferry=boat(shape),q=mine?.ground,deep=under(table,shape)
  for(let i=a;i<b;i++){
   const put=(X,Y,Z,M)=>{const inn=X>BLOCK.x&&X<BLOCK.x+BLOCK.w&&Z>BLOCK.z&&Z<BLOCK.z+BLOCK.h,g=inn&&!ferry?q?.(X,Z):null,deck=ferry?null:bridgeDeckAt(X-1796,Z+404);x.push(X);z.push(Z);y.push(ferry?SEA:deck!=null?deck+SEA:(g??Math.max(Y,1.2))-depth(deep,M));m.push(M)}
   put(table.x[i],table.y[i],table.z[i],table.along[i]);if(i+1<b){const X=table.x[i+1]-table.x[i],Z=table.z[i+1]-table.z[i],near=Math.abs(table.x[i]-180)<2700&&Math.abs(table.z[i]-60)<3000,n=near?Math.ceil(Math.hypot(X,Z)/9):1;for(let k=1;k<n;k++){const f=k/n;put(table.x[i]+X*f,table.y[i]+(table.y[i+1]-table.y[i])*f,table.z[i]+Z*f,table.along[i]+(table.along[i+1]-table.along[i])*f)}}
  }
  p={x:Float32Array.from(x),y:Float32Array.from(y),z:Float32Array.from(z),m:Float32Array.from(m),deep};paths.set(shape,p);return p
 }
 const kinds=new Uint8Array(table.shapes);for(let l=0;l<table.ls.length;l++)kinds[table.ls[l]]=KINDS.indexOf(table.routes[table.lr[l]].kind);const boat=s=>kinds[s]===2
 const seek=(p,m)=>{let a=0,b=p.m.length-1;while(b-a>1){const c=a+b>>1;if(p.m[c]<=m)a=c;else b=c}return a}
 const levelAt=(p,m)=>{const i=seek(p,m),f=clamp((m-p.m[i])/(p.m[i+1]-p.m[i]||1));return p.y[i]+(p.y[i+1]-p.y[i])*f}

 function attach(){
  const s=city.stage;if(!s||s===mine?.stage)return;const {scene,sky,shade,parts:{look}}=s,far=P=>{const v=cameraPosition.sub(P),d=length(v);return [d,v.div(d)]}
  fleet?.dispose();heights=null
  const body=k=>{
   const base={bus:busGeometry,train:trainGeometry,ferry:ferryGeometry}[k](),g=new T.InstancedBufferGeometry();for(const n of['position','normal','color','rough'])g.setAttribute(n,base.attributes[n]);if(base.index)g.setIndex(base.index)
   const where=new T.InstancedBufferAttribute(new Float32Array(max_[k]*4),4),extra=new T.InstancedBufferAttribute(new Float32Array(max_[k]*4),4);where.setUsage(T.DynamicDrawUsage);extra.setUsage(T.DynamicDrawUsage);g.setAttribute('stand',where);g.setAttribute('extra',extra);g.instanceCount=0
   const m=new T.MeshBasicNodeMaterial();m.fog=false;const w=attribute('stand','vec4'),e=attribute('extra','vec4'),c=cos(w.w),n=sin(w.w),q=positionLocal.mul(e.y),tip=e.z
   // it leans with the hill it is on
   const lean=q.z.negate().mul(tip),turn=v=>vec3(v.x.mul(c).sub(v.z.mul(n)),v.y,v.x.mul(n).add(v.z.mul(c)))
   m.positionNode=turn(q).add(vec3(w.x,w.y.add(lean),w.z));const N0=varying(turn(normalLocal)),paint=varying(attribute('color','vec3')),rough=varying(attribute('rough','float')),lit=varying(shade.sunAt(w.xyz.add(vec3(0,3,0)),.8)),on=varying(e.x)
   m.colorNode=Fn(()=>{
    const P=positionWorld,[d,v]=far(P),N=normalize(N0),r=reflect(v.negate(),N),shiny=smoothstep(.34,.05,rough),fres=float(.05).add(pow(float(1).sub(max(dot(N,v),.02)),5).mul(.7)).mul(shiny.mul(.9).add(.12))
    const own=paint.mul(1.05),sun=max(dot(N,sky.sun),0).mul(lit),light=sky.sunlight.mul(sun).add(sky.all(N).mul(.95)).add(sky.flat.mul(vec3(.12,.12,.11)).mul(max(N.y.negate().mul(.5).add(.5),0)))
    const back=sky.look(normalize(vec3(r.x,max(r.y,.03),r.z)),2).mul(fres).add(sky.sunlight.mul(pow(max(dot(r,sky.sun),0),220)).mul(lit).mul(shiny.mul(1.8)))
    // the one you are riding is lit a little, so you never lose it
    return look.haze(own.mul(light).add(back).add(vec3(1.1,.42,.6).mul(on).mul(.06)),d,v)
   })()
   const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;scene.add(mesh);return {mesh,where,extra,n:0}
  }
  const cars=Object.fromEntries(KINDS.map(k=>[k,body(k)]))
  // the way behind each of them, and the whole way of the one you picked
  const here=uniform(new T.Vector4(0,0,0,0)),clearing=P=>smoothstep(here.w,here.w.add(4),length(P.xz.sub(here.xz)))
  const ribbon=(corners,order,through,cut=()=>float(1))=>{
   const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(corners*3),3),tint=new T.BufferAttribute(new Float32Array(corners*4),4),ix=new T.BufferAttribute(new Uint32Array(corners*3),1);for(const a of[pos,tint,ix])a.setUsage(T.DynamicDrawUsage)
   g.setAttribute('position',pos);g.setAttribute('tint',tint);g.setIndex(ix);g.setDrawRange(0,0);const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide});m.fog=false;m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-4
   const c=varying(attribute('tint','vec4')),dim=mix(float(.62),float(1.25),smoothstep(.02,.5,sky.sun.y));m.colorNode=Fn(()=>{const P=positionWorld,[d]=far(P);return vec4(c.rgb.mul(dim),c.a.mul(cut(P)).mul(exp(d.mul(-.00004))))})();const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=order+1;scene.add(mesh)
   const n=m.clone();n.colorNode=Fn(()=>{const P=positionWorld,[d]=far(P);return vec4(c.rgb.mul(dim),c.a.mul(mix(float(.12),float(through),smoothstep(260,900,d))).mul(cut(P)).mul(exp(d.mul(-.00010))))})();n.depthTest=false;const ghost=new T.Mesh(g,n);ghost.frustumCulled=false;ghost.renderOrder=order;scene.add(ghost);return {mesh,ghost,pos,tint,ix,corners}
  }
  const trail=ribbon(low?16000:64000,8,.44),route=ribbon(low?6000:12000,6,.42,clearing)
  fleet={cars,trail,route,here,dispose(){for(const o of[...KINDS.map(k=>cars[k].mesh),trail.mesh,trail.ghost,route.mesh,route.ghost]){o.removeFromParent();o.geometry.dispose();o.material.dispose()}}}
  mine={stage:s,ground:s.level};paths.clear();chosen=-2
 }

 // a strip along part of a line. Returns how many corners it took
 let nv=0,ni=0
 function strip(R,p,from,to,wide,side,tint,a0,a1,lift,stride=1){
  if(to-from<1)return;const P=R.pos.array,C=R.tint.array,I=R.ix.array,i0=seek(p,from),i1=seek(p,to),count=i1-i0+2;if(nv+(count/stride+3)*2>R.corners)return
  let last=-1;for(let k=0;k<count;k++){if(stride>1&&k%stride&&k<count-1)continue
   const m=k===0?from:k===count-1?to:p.m[i0+k],i=Math.min(k===count-1?i1:i0+k-(k===0?0:0),p.m.length-2),j=i+1,L=p.m[j]-p.m[i]||1,f=clamp((m-p.m[i])/L)
   // the way the line is going here, eased round a corner
   const b=Math.max(0,i-(f<.5?1:0)),c=Math.min(p.m.length-1,j+(f>.5?1:0));let dx=p.x[c]-p.x[b],dz=p.z[c]-p.z[b];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l
   const u=(m-from)/(to-from),a=a0+(a1-a0)*Math.sqrt(u),w=wide*(.55+.45*u)/2,x=p.x[i]+(p.x[j]-p.x[i])*f+dz*side,z=p.z[i]+(p.z[j]-p.z[i])*f-dx*side,y=p.y[i]+(p.y[j]-p.y[i])*f+lift
   for(const s of[-1,1]){const v=nv++;P[v*3]=x+dz*w*s;P[v*3+1]=y;P[v*3+2]=z-dx*w*s;C[v*4]=tint[0];C[v*4+1]=tint[1];C[v*4+2]=tint[2];C[v*4+3]=a}
   if(last>=0){I[ni++]=last;I[ni++]=last+1;I[ni++]=nv-2;I[ni++]=nv-2;I[ni++]=last+1;I[ni++]=nv-1}last=nv-2
  }
 }
 const push=(R)=>{R.mesh.geometry.setDrawRange(0,ni);for(const a of[R.pos,R.tint]){a.clearUpdateRanges();a.addUpdateRange(0,nv*a.itemSize);a.needsUpdate=true}R.ix.clearUpdateRanges();R.ix.addUpdateRange(0,ni);R.ix.needsUpdate=true}

 let chosen=-2;const seen=[],P={},B={},S={}
 /** Everything out at `s`, from `lists` of [trips, seconds to add]. Returns it, for the labels. `past` is how many seconds of its way show behind each. */
 function show(lists,s,{past=50,keep=null,ride=-1,reach=1e9,grow=0,most=1,thick=1}={}){
  attach();seen.length=0;if(!fleet)return seen;for(const k of KINDS)fleet.cars[k].n=0;nv=ni=0;const eye=city.stage.cam.position,R=fleet.trail,much=low?9000:16000;let out=0
  for(const[list,add]of lists)for(let q=0;q<list.length;q++){
   const i=list[q],u=s+add;if(table.begin[i]>u)break;const r=progress(table,i,u,P);if(!r)continue;const l=table.pi[table.pat[i]],k=KINDS[kinds[table.ls[l]]];if(keep&&!keep[k]&&i!==ride)continue;out++
   const shape=table.ls[l],c=spot(table,shape,r.m,SIDE[k],S);if(Math.abs(c.x)>reach||Math.abs(c.z)>reach)continue
   const p=path(shape),y=levelAt(p,r.m)+LIFT[k],car=fleet.cars[k],turn=Math.atan2(c.dx,-c.dz),d=Math.hypot(c.x-eye.x,y-eye.y,c.z-eye.z);let big=1
   seen.push({i,k,l,low:depth(p.deep,r.m)>5,x:c.x,y,z:c.z,dx:c.dx,dz:c.dz,m:r.m,next:r.next,at:r.at,d,add})
   if(car.n<max_[k]){const j=car.n++*4,w=car.where.array,e=car.extra.array,half=k==='train'?34:k==='bus'?5.5:0,tip=half?(levelAt(p,r.m+half)-levelAt(p,Math.max(0,r.m-half)))/(half*2):0;w[j]=c.x;w[j+1]=y;w[j+2]=c.z;w[j+3]=turn;e[j]=i===ride?1:0;big=e[j+1]=!grow?1:clamp(d/(grow[k]??grow),1,most);if(i===ride)fleet.here.value.set(c.x,y,c.z,LONG[k]*big);e[j+2]=clamp(tip,-.2,.2);e[j+3]=0}
   if(past>0&&d<much){const b=progress(table,i,Math.max(table.begin[i],u-past),B),from=b?b.m:0;strip(R,p,Math.max(0,from),Math.max(0,r.m-LONG[k]*big*.9),Math.max(WIDE[k],d*(k==='ferry'?.0044:.0040)*thick),SIDE[k],TINT[k],0,k==='ferry'?.42:.92,.42,d>2600?3:1)}
  }
  push(R);for(const k of KINDS){const car=fleet.cars[k],g=car.mesh.geometry;g.instanceCount=car.n;car.mesh.visible=car.n>0;for(const a of[car.where,car.extra]){a.clearUpdateRanges();a.addUpdateRange(0,car.n*4);a.needsUpdate=true}}
  if(ride!==chosen){chosen=ride;nv=ni=0;if(ride>=0){const l=table.pi[table.pat[ride]],shape=table.ls[l],p=path(shape),k=KINDS[kinds[shape]];strip(fleet.route,p,0,p.m.at(-1),k==='bus'?1.7:2.4,SIDE[k],{bus:[2.1,.98,1.22],train:[2.1,1.0,.40],ferry:[.95,1.35,1.5]}[k],k==='ferry'?.4:.62,k==='ferry'?.4:.62,.34)}push(fleet.route);fleet.route.mesh.visible=fleet.route.ghost.visible=ride>=0}
  seen.out=out;return seen
 }
 /** The tops of everything in the city block, read back once, so that a camera can keep out of the buildings. */
 async function tops(){if(heights)return heights;const s=city.stage;if(!s)return null;const t=s.shade.high,n=t.width*t.height,raw=await s.renderer.readRenderTargetPixelsAsync(t,0,0,t.width,t.height),four=raw.length/n>=4?Math.round(raw.length/n):4,o=new Float32Array(n),half=raw instanceof Uint16Array;for(let j=0;j<t.height;j++){const r=s.real?j:t.height-1-j;for(let i=0;i<t.width;i++){const v=raw[(r*t.width+i)*four];o[j*t.width+i]=half?T.DataUtils.fromHalfFloat(v):v}}return heights=grid(o,t.width,t.height)}
 return {city,show,tops,path,get fleet(){return fleet},get tall(){return heights},draw:t=>city.draw(t),set:x=>city.set(x),resize:(...a)=>city.resize(...a),project:(...a)=>city.project(...a),get report(){return city.report},get real(){return city.real},dispose(){fleet?.dispose();city.dispose()}}
}

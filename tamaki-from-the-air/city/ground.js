// The ground, the wharves and the land all the way round. The city's own ground is a mesh of the surveyed surface, cut along the shore, and it
// wears LINZ's aerial photographs with the shadows taken out, so that the sun here can put its own back. Past the edge of the survey the suburbs,
// the maunga and the hills stand at their real heights too, on a grid that opens out as it goes.
import * as T from 'three/webgpu'
import Delaunator from 'delaunator'
import {Fn,If,pow,vec2,vec3,vec4,float,mix,smoothstep,max,min,exp,dot,cross,normalize,floor,fract,fwidth,length,texture,positionWorld,cameraPosition,dFdx,dFdy,sign,attribute,varying,sin,step,Discard,uniform,uniformTexture} from 'three/tsl'
import {BLOCK} from './shade.js'
import {MID,unzip} from './town.js'
const zig=b=>{const n=b.length/2,o=new Int32Array(n);for(let i=0;i<n;i++){const c=b[i]|b[n+i]<<8;o[i]=c>>>1^-(c&1)}return o},run=(a,k=.1,add=0)=>{let s=0;return Float32Array.from(a,v=>(s+=v)*k+add)}
export const parts=raw=>{const n=raw[0]|raw[1]<<8|raw[2]<<16|raw[3]<<24,head=JSON.parse(new TextDecoder().decode(raw.subarray(4,4+n))),P={};let at=4+n;for(const[k,l]of head.parts??[]){P[k]=raw.subarray(at,at+l);at+=l}return {head,P,rest:raw.subarray(at)}}

export function quay(raw){
 const {P}=parts(raw),sx=run(zig(P.sx),.1,-MID.x),sz=run(zig(P.sz),.1,-MID.y),sy=run(zig(P.sy)),gx=run(zig(P.gx),.1,-MID.x),gz=run(zig(P.gz),.1,-MID.y),gy=run(zig(P.gy)),ns=sx.length,n=ns+gx.length,pos=new Float32Array(n*3),flat=new Float64Array(n*2)
 for(let i=0;i<n;i++){const s=i<ns,x=s?sx[i]:gx[i-ns],z=s?sz[i]:gz[i-ns];pos[i*3]=x;pos[i*3+1]=s?sy[i]:gy[i-ns];pos[i*3+2]=z;flat[i*2]=x;flat[i*2+1]=z}
 const rings=[];let a=0;for(const c of zig(P.sn)){rings.push([a,c]);a+=c}
 // Triangles between corners that are all on the shore may lie over water; those are asked one by one
 const t=new Delaunator(flat).triangles,keep=[],dry=(x,z)=>{let inn=false;for(const[s,c]of rings)for(let i=0,j=c-1;i<c;j=i++){const xi=sx[s+i],zi=sz[s+i],xj=sx[s+j],zj=sz[s+j];if(zi>z!==zj>z&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inn=!inn}return inn}
 for(let i=0;i<t.length;i+=3){const p=t[i],q=t[i+1],r=t[i+2];if(p<ns&&q<ns&&r<ns&&!dry((flat[p*2]+flat[q*2]+flat[r*2])/3,(flat[p*2+1]+flat[q*2+1]+flat[r*2+1])/3))continue;keep.push(p,q,r)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(new T.BufferAttribute(new Uint32Array(keep),1))
 // the face of the wharves and sea walls, down past the lowest tide
 const w=[],u=[],wi=[];const wall=(X,Z,Y,first,count,deep,kind)=>{let along=0;for(let i=0;i<count;i++){const p=first+i,q=first+(i+1)%count,dx=X[q]-X[p],dz=Z[q]-Z[p],l=Math.hypot(dx,dz);if(Math.abs(X[p]-X[q])<.02&&(Math.abs(X[p]-BLOCK.x)<.3||Math.abs(X[p]-BLOCK.x-BLOCK.w)<.3)||Math.abs(Z[p]-Z[q])<.02&&(Math.abs(Z[p]-BLOCK.z)<.3||Math.abs(Z[p]-BLOCK.z-BLOCK.h)<.3)){along+=l;continue}const b=w.length/3,yp=typeof Y==='number'?Y:Y[p],yq=typeof Y==='number'?Y:Y[q];w.push(X[p],yp,Z[p],X[p],deep,Z[p],X[q],yq,Z[q],X[q],deep,Z[q]);u.push(along,yp,kind,0,along,deep,kind,0,along+l,yq,kind,0,along+l,deep,kind,0);wi.push(b,b+1,b+2,b+2,b+1,b+3);along+=l}}
 for(const[s,c]of rings)wall(sx,sz,sy,s,c,-3.4,0)
 const px=run(zig(P.px),.1,-MID.x),pz=run(zig(P.pz),.1,-MID.y),deck=[],di=[];a=0
 for(const c of zig(P.pn)){const o=[];for(let i=0;i<c;i++)o.push(new T.Vector2(px[a+i],pz[a+i]));const b=deck.length/3;for(const p of o)deck.push(p.x,-.08,p.y);for(const[p,q,r]of T.ShapeUtils.triangulateShape(o,[]))di.push(b+p,b+q,b+r);wall(px,pz,-.08,a,c,-1,1);a+=c}
 const side=new T.BufferGeometry();side.setAttribute('position',new T.Float32BufferAttribute(w,3));side.setAttribute('along',new T.Float32BufferAttribute(u,4));side.setIndex(wi)
 const float_=new T.BufferGeometry();float_.setAttribute('position',new T.Float32BufferAttribute(deck,3));float_.setIndex(di)
 // how high the bare ground is at a spot, or null over water: the triangle it falls in
 const lift=new Map(),size=60;for(let i=0;i<keep.length;i+=3){const p=keep[i],q=keep[i+1],r=keep[i+2],x0=Math.floor(Math.min(pos[p*3],pos[q*3],pos[r*3])/size),x1=Math.floor(Math.max(pos[p*3],pos[q*3],pos[r*3])/size),z0=Math.floor(Math.min(pos[p*3+2],pos[q*3+2],pos[r*3+2])/size),z1=Math.floor(Math.max(pos[p*3+2],pos[q*3+2],pos[r*3+2])/size);for(let a=x0;a<=x1;a++)for(let b=z0;b<=z1;b++){const k=a*1000+b;let l=lift.get(k);if(!l)lift.set(k,l=[]);l.push(i)}}
 const level=(x,z)=>{for(const i of lift.get(Math.floor(x/size)*1000+Math.floor(z/size))??[]){const p=keep[i]*3,q=keep[i+1]*3,r=keep[i+2]*3,d=(pos[q+2]-pos[r+2])*(pos[p]-pos[r])+(pos[r]-pos[q])*(pos[p+2]-pos[r+2]);if(!d)continue;const a=((pos[q+2]-pos[r+2])*(x-pos[r])+(pos[r]-pos[q])*(z-pos[r+2]))/d,b=((pos[r+2]-pos[p+2])*(x-pos[r])+(pos[p]-pos[r])*(z-pos[r+2]))/d,c=1-a-b;if(a>=-1e-6&&b>=-1e-6&&c>=-1e-6)return a*pos[p+1]+b*pos[q+1]+c*pos[r+1]}return null}
 return {level,ground:g,side,pontoon:float_,boats:{x:run(zig(P.bx),.1,-MID.x),z:run(zig(P.bz),.1,-MID.y),turn:P.ba,long:P.bl,wide:P.bw,high:P.bh,kind:P.bk}}
}

export function round(raw,step_){
 const n=raw[0]|raw[1]<<8|raw[2]<<16|raw[3]<<24,head=JSON.parse(new TextDecoder().decode(raw.subarray(4,4+n)));let at=4+n;const make=(d,hole,thin)=>{
  const {w,h,q,x,z}=d,c=w*h,v=zig(raw.subarray(at,at+c*2)),y=new Float32Array(c);at+=c*2
  const a=new Int32Array(c);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i;a[k]=v[k]+(i&&j?a[k-1]+a[k-w]-a[k-w-1]:i?a[k-1]:j?a[k-w]:0);y[k]=a[k]*q}
  // the hole keeps all its edge; elsewhere a phone takes every second line
  const line=(e,lo,hi)=>e.map((_,i)=>i).filter(i=>!thin||i%2===0||Math.abs(e[i]-lo)<1||Math.abs(e[i]-hi)<1||i===e.length-1),X=line(x,hole[0],hole[1]),Z=line(z,hole[2],hole[3]),W=X.length,pos=[],index=[],id=new Int32Array(W*Z.length).fill(-1)
  const put=(i,j)=>{const k=j*W+i;if(id[k]<0){id[k]=pos.length/3;pos.push(x[X[i]],y[Z[j]*w+X[i]],z[Z[j]])}return id[k]}
  const wet=(i,j)=>y[Z[j]*w+X[i]]<-.6
  for(let j=0;j<Z.length-1;j++)for(let i=0;i<W-1;i++){const cx=(x[X[i]]+x[X[i+1]])/2,cz=(z[Z[j]]+z[Z[j+1]])/2;if(cx>hole[0]&&cx<hole[1]&&cz>hole[2]&&cz<hole[3])continue;if(wet(i,j)&&wet(i+1,j)&&wet(i,j+1)&&wet(i+1,j+1))continue;const a=put(i,j),b=put(i+1,j),c=put(i,j+1),e=put(i+1,j+1);index.push(a,c,b,b,c,e)}
  // a skirt hides the seam round the hole
  const skirt=(i0,j0,i1,j1)=>{const a=put(i0,j0),b=put(i1,j1),k=pos.length/3;pos.push(pos[a*3],pos[a*3+1]-14,pos[a*3+2],pos[b*3],pos[b*3+1]-14,pos[b*3+2]);index.push(a,b,k,b,k+1,k,a,k,b,b,k,k+1)}
  const near=(e,v)=>e.findIndex(i=>Math.abs(i-v)<1),xi=X.map(i=>x[i]),zi=Z.map(i=>z[i]),i0=near(xi,hole[0]),i1=near(xi,hole[1]),j0=near(zi,hole[2]),j1=near(zi,hole[3])
  if(i0>=0&&i1>=0&&j0>=0&&j1>=0){for(let i=i0;i<i1;i++){skirt(i,j0,i+1,j0);skirt(i,j1,i+1,j1)}for(let j=j0;j<j1;j++){skirt(i0,j,i0,j+1);skirt(i1,j,i1,j+1)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals();return {g,box:[x[0],x[w-1],z[0],z[h-1]]}
 }
 const hole=[BLOCK.x,BLOCK.x+BLOCK.w,BLOCK.z,BLOCK.z+BLOCK.h],mid=make(head.mid,hole,step_),far=make(head.far,mid.box,false);return {mid:mid.g,far:far.g,inner:mid.box}
}

export function land(scene,sky,shade,noise,{edge,round:R,city,open,suburbs,hills,night}){
 // Street lamps, along the real roads. Where each one stands on its road is ours
 const LAMP=vec3(1,.76,.47),dark=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);dark.needsUpdate=true
 const lamps=uniformTexture(dark),lamp=(p,lod=0)=>{const v=lamps.sample(shade.place(p)).level(lod).r;return LAMP.mul(v.mul(v).mul(1.5).mul(night))}
 // what the ground is coloured, from the photographs. Measured off white paint and asphalt they are a little bright, so they come down
 const blank_=()=>{const t=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t}
 const finer=[{name:'viaduct',x:-1060,z:-1290,s:1024},{name:'lawn',x:790,z:1160,s:256}].map(f=>({...f,map:texture(blank_()),on:uniform(0)}))
 const photo=(p,lod)=>{const t=texture(city,vec2(p.x.sub(BLOCK.x).div(BLOCK.w),p.y.sub(BLOCK.z).div(BLOCK.h)));if(lod!==undefined)return t.level(lod).rgb.mul(.82);let c=t.rgb;for(const f of finer){const q=p.sub(vec2(f.x,f.z)).div(f.s),e=q.sub(.5).abs(),inn=smoothstep(.5,.485,max(e.x,e.y));c=mix(c,f.map.sample(q).rgb,inn.mul(f.on))}return c.mul(.82)}
 const haze=(c,far,v,k=1)=>mix(c,sky.air(vec3(v.x.negate(),.02,v.z.negate())),float(1).sub(exp(far.mul(sky.clear).mul(k).negate())))
 const ground=new T.MeshBasicNodeMaterial();ground.fog=false
 const lean=P=>{const g=normalize(cross(dFdx(P),dFdy(P)));return g.mul(sign(g.y))}
 ground.colorNode=Fn(()=>{
  const P=positionWorld,view=cameraPosition.sub(P),far=length(view),v=view.div(far),N=lean(P),at=shade.place(P),see=texture(open,at).r,own=photo(P.xz).toVar(),fine=smoothstep(700,90,far)
  // close to, a photograph of asphalt or grass runs out of detail, so a little is added
  own.mulAssign(texture(noise,P.xz.div(17)).g.sub(.5).mul(.5).add(texture(noise,P.zx.div(4.7)).r.sub(.5).mul(.5)).mul(fine).add(1))
  const sun=max(dot(N,sky.sun),0).mul(shade.sunAt(vec3(P.x,mix(P.y,shade.top(P),smoothstep(350,900,far)),P.z),.12)),e=sky.sunlight.mul(sun).add(sky.all(N).mul(pow(see,.8))).add(shade.thrown(P,3.2).mul(see.oneMinus()).mul(.75)).add(lamp(P).mul(1.55))
  return haze(own.mul(e),far,v)
 })()
 const g=new T.Mesh(edge.ground,ground);g.frustumCulled=false
 // wharves stand on piles, with the dark between them; the rest is stone and concrete, green and wet towards the water
 const wall=new T.MeshBasicNodeMaterial();wall.fog=false;wall.side=T.DoubleSide;const along=varying(attribute('along','vec4'))
 const face=Fn(()=>{
  const P=positionWorld,view=cameraPosition.sub(P),far=length(view),v=view.div(far),gg=normalize(cross(dFdx(P),dFdy(P))),N=gg.mul(sign(dot(gg,v))),u=along.x,y=P.y,w=fwidth(u).max(.02),beam=smoothstep(.0,.1,y.sub(1.75))
  const F=t=>floor(t).mul(.16).add(fract(t).min(.16)),pile=F(u.div(4.2).add(w.div(8.4))).sub(F(u.div(4.2).sub(w.div(8.4)))).div(w.div(4.2)),dark=mix(vec3(.022,.024,.024),vec3(.15,.145,.13),pile.min(1)),stone=vec3(.30,.285,.26).mul(texture(noise,vec2(u,y).div(5)).r.mul(.6).add(.66)),wet=smoothstep(1.25,.1,y)
  const own=mix(stone.mul(mix(vec3(1),vec3(.42,.46,.38),wet)),dark,beam.oneMinus().mul(texture(noise,vec2(u.div(190),.37)).r.greaterThan(.47).select(float(.92),float(0)))),pont=along.z.greaterThan(.5),c=pont.select(vec3(.20,.195,.18),own)
  const sun=max(dot(N,sky.sun),0).mul(shade.sunAt(P.add(N.mul(vec3(4,0,4))),.3));return haze(c.mul(sky.sunlight.mul(sun).add(sky.all(N).mul(.62)).add(sky.flat.mul(vec3(.05,.07,.08)))),far,v)
 })
 wall.colorNode=face();const s=new T.Mesh(edge.side,wall);s.frustumCulled=false
 const plank=new T.MeshBasicNodeMaterial();plank.fog=false;plank.side=T.DoubleSide;plank.colorNode=Fn(()=>{const P=positionWorld,view=cameraPosition.sub(P),far=length(view);return haze(vec3(.36,.345,.315).mul(texture(noise,P.xz.div(9)).r.mul(.5).add(.75)).mul(sky.sunlight.mul(max(sky.sun.y,0)).mul(shade.sunAt(P,.3)).add(sky.flat.mul(.86)).add(lamp(P).mul(1.3))),far,view.div(far))})()
 const p=new T.Mesh(edge.pontoon,plank);p.frustumCulled=false
 // Beyond the survey: trees and roofs are too far off to draw one by one, so the photograph is darkened by what they would shade at this height of sun
 const past=(map,half,mid,near)=>{
  const m=new T.MeshBasicNodeMaterial();m.fog=false;const n=varying(attribute('normal','vec3'))
  m.colorNode=Fn(()=>{const P=positionWorld,view=cameraPosition.sub(P),far=length(view),v=view.div(far),at=vec2(P.x.sub(mid.x).div(half*2).add(.5),P.z.sub(mid.z).div(half*2).add(.5)),c=texture(map,at).toVar();Discard(c.a.lessThan(.5));const N=normalize(n),low=smoothstep(.02,.55,sky.sun.y).mul(.55).add(.38),sun=max(dot(N,sky.sun),0).mul(low).add(max(dot(normalize(vec3(sky.sun.x,.25,sky.sun.z)),normalize(vec3(v.x,.2,v.z))),0).mul(.10).mul(near?1:.6));// windows and lamps of an evening, thicker where it is built up, averaged once they are too small to see one by one
   const s=48,g=P.xz.div(s),i=floor(g),w=fwidth(g.x).max(fwidth(g.y)),h=fract(sin(i.x.mul(12.9898).add(i.y.mul(78.233))).mul(43758.5453)),j=vec2(fract(h.mul(57.3)),fract(h.mul(131.7))).mul(.6).add(.2),d=fract(g).sub(j),spot=exp(dot(d,d).mul(-160)).mul(3.2),built=smoothstep(.034,.0,c.g.sub(c.r.max(c.b))).mul(near?1:.55),glint=mix(spot,float(.030),smoothstep(.10,.45,w)).mul(step(.42,h)).mul(built).mul(night)
   return haze(c.rgb.mul(.80).mul(sky.sunlight.mul(sun).add(sky.all(N).mul(.80))).add(vec3(1,.72,.42).mul(glint)),far,v)})()
  return m
 }
 const E0=1757680-1757500,N0=5920300-5919940,a=new T.Mesh(R.mid,past(suburbs,6400,{x:E0,z:N0},true)),b=new T.Mesh(R.far,past(hills,40000,{x:E0,z:N0},false));a.frustumCulled=b.frustumCulled=false
 for(const x of[g,s,p,a,b])scene.add(x)
 // the ground as heights, for the shadows
 const high=new T.MeshBasicNodeMaterial();high.fog=false;high.side=T.DoubleSide;high.colorNode=vec4(positionWorld.y,0,0,1);const h=new T.Mesh(edge.ground,high);h.frustumCulled=false;shade.scene.add(h);const h2=new T.Mesh(edge.pontoon,high);h2.frustumCulled=false;shade.scene.add(h2)
 return {photo,haze,lamp,lamps,finer,meshes:{ground:g,side:s,pontoon:p,mid:a,far:b},low:{ground:h}}
}
export {unzip}

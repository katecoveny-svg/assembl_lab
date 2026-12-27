// The lamps in the room, one at a time, with their light still on its way. What lands straight from a lamp is there from the moment a ball
// of light growing from it, at the speed of light, has reached the spot. What has bounced comes after, a little at a time: how much of it has
// come, and when, was found by following it through the rooms (slow-light-tools/). Everything here is measured from the house, in metres.
import * as T from 'three/webgpu'
import {vec2,vec3,vec4,float,uniform,attribute,texture,texture3D,varying,normalLocal,length,min,mix,dot,pow,smoothstep,step,abs,clamp} from 'three/tsl'

// load: the files. They are asked for along with the house, so nothing waits for them twice.
export async function fetched(base,issue=''){
 const get=async n=>{const r=await fetch(new URL(n+issue,base));if(!r.ok)throw new Error(n);return r},image=n=>new T.TextureLoader().loadAsync(new URL(n+issue,base).href),picture=n=>image(n+'.avif').catch(()=>image(n+'.webp'))
 const plain=r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const [meta,corners,when,...pictures]=await Promise.all([get('room.json').then(r=>r.json()),get('corners.pack').then(plain),get('when.pack').then(plain),...['before','straight','bounced','fourth','tint','cloth-before','cloth-straight','cloth-bounced','cloth-fourth','cloth-tint','top'].map(picture)])
 // Both lists keep only the step from one number to the next, a column at a time.
 const wide=(buffer,rows,across)=>{const from=new Uint8Array(buffer),to=new Uint8Array(rows*across);for(let k=0,q=0;k<across;k++)for(let i=0,j=k,v=0;i<rows;i++,j+=across)to[j]=v=v+from[q++]&255;return to}
 return {meta,corners:wide(corners,meta.corners.rows,meta.corners.across),when:new Uint8Array(when),pictures}
}

export function lamplight({meta,corners,when,pictures}){
 const {lamps,air,range}=meta,used=[...pictures]
 for(const t of pictures){t.colorSpace=T.NoColorSpace;t.flipY=false;t.generateMipmaps=false;t.minFilter=T.LinearFilter}
 const house=pictures.slice(0,5),cloth=pictures.slice(5,10),top=pictures[10]
 // How far the light of each lamp has gone, and how far behind it the dark has come since it was put out. Metres from the lamp.
 const on=uniform(new T.Vector4(-9,-9,-9,-9)),off=uniform(new T.Vector4(-9,-9,-9,-9)),glowing=uniform(new T.Vector4(0,0,0,0)),dim=uniform(new T.Vector4(0,0,0,0)),about=uniform(0),dusk=uniform(new T.Vector3(...meta.dusk))
 // How much of each lamp's bounced light has come, at points in the air of the rooms.
 const [nx,ny,nz]=air.n,share=new Uint8Array(nx*ny*nz*4),field=new T.Data3DTexture(share,nx,ny,nz);field.format=T.RGBAFormat;field.type=T.UnsignedByteType;field.minFilter=field.magFilter=T.LinearFilter;field.unpackAlignment=1;field.needsUpdate=true;used.push(field)
 let last=''
 const step_=air.hi.map((v,i)=>(v-air.lo[i])/(air.n[i]-1)),come=p=>texture3D(field,p.add(normalLocal.mul(.24)).sub(vec3(...air.lo)).div(vec3(...step_)).add(.5).div(vec3(nx,ny,nz))).level(0)
 const far=(i,p)=>lamps[i].balls.map(([x,y,z,r])=>length(p.sub(vec3(x,y,z))).sub(r)).reduce((a,b)=>min(a,b)),soft=.085
 const passed=(d,r)=>smoothstep(d.sub(soft),d.add(soft),r),axis=['x','y','z','w'],mean=[0,0,0,0]
 const here=p=>axis.map((a,i)=>{const d=far(i,p).toVar();return passed(d,on[a]).sub(passed(d,off[a]))})
 const calm=c=>mix(c,vec3(dot(c,vec3(.36,.50,.14))),.20),open=(c,most)=>pow(c,vec3(2/.75)).mul(most)
 // before: what was there already, from the evening and the fire. D: straight from each lamp. B(i): bounced, once all of it has come.
 const light=(p,D,B,before)=>{const h=here(p),c=come(p).toVar();let s=before;for(const[i,a]of axis.entries())s=s.add(vec3(...lamps[i].colour).mul(D[a].mul(h[i]))).add(B(i).mul(c[a]));return calm(s)}
 // Three small pictures in one: what colour each lamp's light is by the time it has bounced. How much of it there is has a sharper picture.
 const tint=(t,uv,i,size)=>texture(t,clamp(uv,.5/size,1-.5/size).mul(.5).add(vec2(i%2*.5,(i>>1)*.5))).rgb.mul(2.5)
 // The fourth lamp has a picture of its own: straight in its red, bounced in its green.
 const one=(c,most)=>pow(c,2/.75).mul(most),four=(t,u,own,k,most)=>vec4(open(texture(t,u).rgb,vec3(...most.slice(0,3))),one(own[k],most[3])).toVar()
 const charted=(p,[before,straight,bounced,fourth,hue],[r0,rs,rb],size)=>{const uv=varying(attribute('uv','vec2')).setInterpolation(T.InterpolationSamplingType.PERSPECTIVE,T.InterpolationSamplingMode.CENTROID),own=texture(fourth,uv).toVar(),L=four(bounced,uv,own,'g',rb);return light(p,four(straight,uv,own,'r',rs),i=>tint(hue,uv,i,size).mul(L[axis[i]]),open(texture(before,uv).rgb,r0))}
 const ROWS=7,row=(tu,tv,i)=>{const[w,h]=meta.top;return texture(top,vec2(clamp(tu,.5/w,1-.5/w),clamp(tv,.5/h,1-.5/h).add(i).div(ROWS))).rgb}
 const box=(p,x,z,r,y0,y1)=>step(abs(p.x.sub(x)),r).mul(step(abs(p.z.sub(z)),r)).mul(step(y0,p.y)).mul(step(p.y,y1)),whose=p=>vec4(box(p,2.1,-1.45,.4,2.7,3.3),box(p,-1.32,-2.76,.42,2,3.1),box(p,5.02,-3.78,.3,1.1,1.9),step(abs(p.x.add(6.95)),1.1).mul(step(abs(p.z.sub(.4)),.1)).mul(step(2.9,p.y)).mul(step(p.y,3.05)))
 return {about,dusk,
  flat:p=>charted(p,house,range.house,meta.quarter),
  cloth:p=>charted(p,cloth,range.cloth,meta.clothQuarter),
  top:(p,u,v)=>light(p,vec4(open(row(u,v,0),vec3(...range.top[0].slice(0,3))),one(row(u,v,1).r,range.top[0][3])).toVar(),i=>open(row(u,v,2+i),range.top[1][i]),open(row(u,v,6),range.top[1][4])),
  corner(p){
   // Along the edge of a thing the hardware reads a little past its corners. Never brighter than the brightest, then.
   const a=varying(attribute('straight','vec4')),b=[0,1,2,3].map(i=>varying(attribute('bounce'+i,'vec4'))),sq=v=>{const c=clamp(v,0,1);return c.mul(c)}
   return light(p,sq(a).mul(vec4(...range.corner[0])).toVar(),i=>sq(b[i].xyz).mul(range.corner[1][i]),vec3(...meta.ember).mul(sq(b[0].w).mul(range.corner[2])))
  },
  // The light a small or a soft thing holds at its corners.
  dress(g,set,f){
   const key=set+':'+(f.in?'i':'')+f.pos,at=meta.parts[key]?.corner,of=meta.spare.filter(q=>q.part===key)
   // The sides of some boards are told where in the picture to look.
   for(const q of of){const uv=g.getAttribute('uv').array;let i=0;for(const[k,d]of q.at.entries()){i+=d;uv[i*2]=q.uv[k*2];uv[i*2+1]=q.uv[k*2+1]}}
   if(at===undefined)return
   const b=new T.InterleavedBuffer(corners.subarray(at*20,(at+f.count)*20),20);g.setAttribute('straight',new T.InterleavedBufferAttribute(b,4,0,true));for(let i=0;i<4;i++)g.setAttribute('bounce'+i,new T.InterleavedBufferAttribute(b,4,4+4*i,true))
  },
  level:i=>glowing[axis[i]],mean,
  // Whether the lamp that a point is part of is lit, and how light it is round it while it isn't.
  shine:p=>dot(whose(p),glowing),air:p=>dot(whose(p),dim),
  // on, off: for each lamp, how far its light and then its dark have gone (metres; below 0: not yet).
  set(a,b){
   const now=[...a,...b].join();if(now===last)return about.value;last=now
   on.value.set(...a);off.value.set(...b);glowing.value.set(...a.map((v,i)=>v>=0&&b[i]<0?1:0))
   const K=air.steps.length,find=d=>{if(d<=air.steps[0])return[0,0];if(d>=air.steps[K-1])return[K-1,0];let k=1;while(air.steps[k]<d)k++;return[k-1,(d-air.steps[k-1])/(air.steps[k]-air.steps[k-1])]}
   let sum=0;for(let i=0;i<4;i++){
    const[p,f]=find(a[i]),[q,g]=find(b[i]),n=nx*ny*nz,L=i*n*K;let all=0
    for(let j=0,o=i,t=L;j<n;j++,o+=4,t+=K){const v=when[t+p]+(p<K-1?(when[t+p+1]-when[t+p])*f:0)-when[t+q]-(q<K-1?(when[t+q+1]-when[t+q])*g:0);share[o]=v<0?0:v+.5;all+=v}
    mean[i]=all/n/255;sum+=mean[i]*lamps[i].about
   }
   dim.value.set(...meta.around.map(r=>.02+r.reduce((s,v,i)=>s+v*mean[i],0)))
   field.needsUpdate=true;about.value=Math.min(1,sum);return about.value
  },
  dispose(){for(const x of used)x.dispose()}}
}

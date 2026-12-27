// Every tree in the survey, drawn as the clumps of leaves the laser hit. Each clump is a small painted spray that turns to face you, lit by how much
// sky it can see and by whether the sun reaches it. The nearest are a metre across; those far off are bigger and fewer.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,uniform,mix,smoothstep,max,exp,dot,cross,normalize,length,texture,positionLocal,positionWorld,cameraPosition,instancedBufferAttribute,varying,uv,sin,cos,fract,clamp,pow,sqrt,attribute} from 'three/tsl'
import {parts} from './ground.js'
import {MID} from './town.js'
import {BLOCK} from './shade.js'
const SIZE=[1,2.3,3.3,4.8,6.6,.6],zig=b=>{const n=b.length/2,o=new Int32Array(n);for(let i=0;i<n;i++){const c=b[i]|b[n+i]<<8;o[i]=c>>>1^-(c&1)}return o}

// four sprays of leaves on one sheet: how bright each leaf is, which way it leans, and where there is nothing
function sprays(N=256){
 const W=N*2,d=new Uint8Array(W*W*4),z=new Float32Array(W*W).fill(-9);let s=77;const r=()=>(s=s*16807%2147483647)/2147483647
 for(let q=0;q<4;q++){
  const ox=(q&1)*N,oy=(q>>1)*N
  // boughs first, then leaves about each, thinning out towards the edge
  const boughs=Array.from({length:15},(_,i)=>{const a=i*2.399+r()*.5,l=Math.sqrt((i+.3)/15)*.70;return [Math.cos(a)*l,Math.sin(a)*l,.15+.13*r(),r()]})
  for(let i=0;i<1500;i++){
   const b=boughs[i%15],a=r()*6.283,l=Math.pow(r(),.62)*b[2]*1.5,x=b[0]+Math.cos(a)*l,y=b[1]+Math.sin(a)*l,R=Math.hypot(x,y);if(R>.96)continue
   const up=Math.sqrt(Math.max(0,1-R*R))*.45+b[3]*.5+r()*.4-l*.9,rx=(.012+.013*r())*N,ry=rx*(.40+.3*r()),t=r()*3.1416,ct=Math.cos(t),st=Math.sin(t),cx=ox+(x*.5+.5)*N,cy=oy+(y*.5+.5)*N,tone=.36+.30*r()+.26*up,nx=x*.7+(r()-.5)*1.3,ny=-y*.7+(r()-.5)*1.3,k=Math.ceil(rx)
   for(let v=-k;v<=k;v++)for(let u=-k;u<=k;u++){const p=(u*ct+v*st)/rx,g=(v*ct-u*st)/ry,e=p*p+g*g;if(e>1)continue;const X=Math.round(cx)+u,Y=Math.round(cy)+v;if(X<ox||Y<oy||X>=ox+N||Y>=oy+N)continue;const o=Y*W+X;if(up<z[o])continue;z[o]=up;d[o*4]=Math.max(0,Math.min(255,(tone-.10*Math.abs(g))*255));d[o*4+1]=Math.max(0,Math.min(255,(nx*.5+.5)*255));d[o*4+2]=Math.max(0,Math.min(255,(ny*.5+.5)*255));d[o*4+3]=255}
  }
 }
 // the empty parts take the colour of the leaves beside them, so no pale rim shows when it is small
 for(let i=0;i<W*W;i++)if(!d[i*4+3]){d[i*4]=112;d[i*4+1]=d[i*4+2]=128}
 const t=new T.DataTexture(d,W,W);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t
}

export function trees(scene,sky,shade,look,noise,raw,low){
 const pixel=uniform(.001)
 const {head,P}=parts(raw),dx=zig(P.x),dz=zig(P.z),dy=zig(P.y),n=dx.length,at=new Float32Array(n*4);let x=0,y=0,z=0
 for(let i=0;i<n;i++){x+=dx[i];y+=dy[i];z+=dz[i];at[i*4]=x*head.q-MID.x;at[i*4+1]=y*.25;at[i*4+2]=z*head.q-MID.y;at[i*4+3]=P.l[i]}
 const sheet=sprays(low?192:256),bloom=uniform(0),grow=uniform(1).onObjectUpdate(({object})=>object.userData.grow??1),base=new T.PlaneGeometry(2,2),sizes=SIZE,m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false
 const material=(where,flat)=>{
  const k=where.w,kind=k.div(32).floor(),see=k.sub(kind.mul(32)).div(31),h1=fract(sin(where.x.mul(12.9898).add(where.z.mul(78.233))).mul(43758.5453)),h2=fract(h1.mul(91.7)),size=kind.lessThan(.5).select(float(sizes[0]),kind.lessThan(1.5).select(float(sizes[1]),kind.lessThan(2.5).select(float(sizes[2]),kind.lessThan(3.5).select(float(sizes[3]),kind.lessThan(4.5).select(float(sizes[4]),float(sizes[5]).mul(1.25))))))
  const r=size.mul(h1.mul(.30).add(.74)).mul(grow),q=positionLocal.xy;return {see,h1,h2,r,q,size}
 }
 const tiles=[],lows=[];let o=0
 head.n.forEach((c,i)=>{if(!c)return
  const a=at.subarray(o*4,(o+c)*4),buf=new T.InstancedBufferAttribute(a,4),g=new T.InstancedBufferGeometry();g.index=base.index;g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv);g.setAttribute('leaf',buf);g.instanceCount=c
  let lo=1e9,hi=-1e9;for(let k=0;k<c;k++){lo=Math.min(lo,a[k*4+1]);hi=Math.max(hi,a[k*4+1])}
  const X=BLOCK.x+(i%8)*540+270,Z=BLOCK.z+(i>>3)*540+270;g.boundingSphere=new T.Sphere(new T.Vector3(X,(lo+hi)/2,Z),Math.hypot(390,(hi-lo)/2)+8);tiles.push({g,c,first:head.first[i],X,Z,y:(lo+hi)/2});o+=c})
 return {tiles,sheet,m,grow,bloom,pixel,count:n,
  build(leaf){
   const w=leaf,{see,h1,h2,r,q}=material(w)
   const toward=normalize(cameraPosition.sub(w.xyz)),side=normalize(cross(vec3(0,1,.001),toward)),over=cross(toward,side),a=h2.mul(6.283),c=cos(a),s=sin(a),qx=q.x.mul(c).sub(q.y.mul(s)),qy=q.x.mul(s).add(q.y.mul(c))
   const away=length(cameraPosition.sub(w.xyz)),wide=max(r,away.mul(pixel).mul(1.7)),slim=varying(away.mul(pixel).div(wide)),centre=w.xyz.add(vec3(0,r.mul(-.18),0));m.positionNode=centre.add(side.mul(qx).add(over.mul(qy)).mul(wide)).add(toward.mul(r.mul(.35)))
   // the shape of the whole crown, from the surface the laser found
   const e=3.6,T_=shade.top,crown=normalize(vec3(T_(w.xyz.sub(vec3(e,0,0))).sub(T_(w.xyz.add(vec3(e,0,0)))).clamp(-9,9),e*1.7,T_(w.xyz.sub(vec3(0,0,e))).sub(T_(w.xyz.add(vec3(0,0,e)))).clamp(-9,9)))
   const vn=varying(crown),vs=varying(see),vh=varying(vec2(h1,h2)),kin_=texture(noise,w.xz.div(260)).level(0),kin=varying(smoothstep(.32,.68,kin_.g)),flower=varying(smoothstep(.655,.70,texture(noise,w.xz.div(173).add(.31)).level(0).b).mul(smoothstep(420,-300,w.z)).mul(bloom)),lit=varying(shade.sunAt(w.xyz,2.2,3.6)),high=varying(qy),vr=varying(vec4(side,c)),vo=varying(vec4(over,s)),own=varying(look.photo(w.xz,2.6)),ground=varying(shade.thrown(w.xyz,2.4))
   const tile=uv().mul(.5).add(vec2(fract(h1.mul(7)).greaterThan(.5).select(float(.5),float(0)),fract(h1.mul(13)).greaterThan(.5).select(float(.5),float(0)))),vt=varying(tile)
   m.colorNode=Fn(()=>{
    const t=texture(sheet,vt).toVar(),P=positionWorld,view=cameraPosition.sub(P),far=length(view),v=view.div(far),lx=t.g.mul(2).sub(1),ly=t.b.mul(2).sub(1),tx=lx.mul(vr.w).sub(ly.mul(vo.w)),ty=lx.mul(vo.w).add(ly.mul(vr.w)),N=normalize(vn.add(vr.xyz.mul(tx).add(vo.xyz.mul(ty)).mul(.46)))
    const grey=clamp(dot(own,vec3(.3,.55,.15)),.028,.115),leafy=smoothstep(-.004,.020,own.g.sub(own.r.mul(.62).add(own.b.mul(.42)))),green=mix(vec3(grey).mul(vec3(.74,1.0,.45)),own.min(vec3(.105,.135,.080)),leafy.mul(.55)).mul(vh.x.mul(.18).add(.91)).mul(t.r.mul(1.9).add(.08)).mul(mix(vec3(.92,.99,1.04),vec3(1.07,1.02,.84),kin)).toVar()
    // it is the end of December: here and there a crown is in flower
    green.assign(mix(green,vec3(.150,.007,.021).mul(t.r.mul(1.3).add(.3)),flower.mul(mix(smoothstep(.47,.55,t.r).mul(.93),float(.66),smoothstep(.015,.10,slim)))))
    const facing=clamp(dot(N,sky.sun).mul(.72).add(.28),0,1),through=pow(clamp(dot(v.negate(),sky.sun),0,1),3).mul(.55),sun=lit.mul(facing.add(through)),e=sky.sunlight.mul(sun).add(sky.all(N).mul(vs.mul(1.1)).mul(t.r.mul(.7).add(.55))).add(ground.mul(.22))
    const cover=t.a.mul(smoothstep(.03,.22,slim).mul(1.1).add(1))
    return vec4(look.haze(green.mul(1.12).mul(e).mul(smoothstep(-.95,.75,high).mul(.62).add(.52)),far,v),cover)
   })()
   m.alphaTest=.5;m.alphaToCoverage=true
   // seen from straight above, for the shadows
   const f=new T.MeshBasicNodeMaterial({side:T.DoubleSide});f.fog=false;f.positionNode=w.xyz.add(vec3(q.x,0,q.y).mul(r.mul(.72)));f.colorNode=vec4(positionWorld.y,0,0,1);this.flat=f
   for(const t of tiles){t.mesh=new T.Mesh(t.g,m);t.mesh.userData.grow=1;scene.add(t.mesh);const k=new T.Mesh(t.g,f);k.frustumCulled=false;shade.scene.add(k);t.low=k}
  },
  // trunks and limbs, for the trees near enough to be seen from the side. The first one is the last thing on the page
  trunks(raw){
   const {P}=parts(raw),dx=zig(P.x),dz=zig(P.z),dy=zig(P.y),n=dx.length,a=new Float32Array(n*4);let x=0,y=0,z=0;for(let i=0;i<n;i++){x+=dx[i];y+=dy[i];z+=dz[i];a.set([x/5-MID.x,y/10,z/5-MID.y,P.h[i]/5],i*4)}
   const p=[],o=[],ix=[],limb=(pts,k)=>{let was=null;for(const[c,r]of pts){const row=[];for(let i=0;i<k;i++){const t=i/k*6.283;row.push(p.length/3);p.push(...c);o.push(Math.cos(t)*r,0,Math.sin(t)*r)}if(was)for(let i=0;i<k;i++){const j=(i+1)%k;ix.push(was[i],row[i],was[j],was[j],row[i],row[j])}was=row}}
   limb([[[0,-.03,0],1.5],[[.004,.05,.002],1],[[.012,.20,-.006],.80],[[.006,.36,.004],.66]],low?5:8);for(let i=0;i<6;i++){const t=i*1.05+.4,c=Math.cos(t),s=Math.sin(t),b=.27+.035*(i%3),w=.16+.035*(i%2);limb([[[c*.006,b,s*.006],.46],[[c*w*.45,b+.15,s*w*.45],.33],[[c*w,b+.36+.03*(i%3),s*w],.12]],low?3:5)}
   const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('ring',new T.Float32BufferAttribute(o,3));g.setAttribute('root',new T.InstancedBufferAttribute(a,4));g.setIndex(ix);g.instanceCount=n
   const k=new T.MeshBasicNodeMaterial();k.fog=false;const r=attribute('root','vec4'),ring=attribute('ring','vec3'),turn=fract(sin(r.x.mul(3.1).add(r.z.mul(7.7))).mul(917.3)).mul(6.283),c=cos(turn),s=sin(turn),q=positionLocal.mul(vec3(1,1,1)).mul(r.w).add(ring.mul(r.w.mul(.021).add(.07))),at=vec3(q.x.mul(c).sub(q.z.mul(s)),q.y,q.x.mul(s).add(q.z.mul(c))),nn=varying(vec3(ring.x.mul(c).sub(ring.z.mul(s)),.0,ring.x.mul(s).add(ring.z.mul(c))))
   k.positionNode=r.xyz.add(at);k.colorNode=Fn(()=>{const P=positionWorld,view=cameraPosition.sub(P),far=length(view),N=normalize(nn),bark=texture(noise,vec2(P.x.add(P.z).div(2.1),P.y.div(6))).r.mul(.9).add(.5);return look.haze(vec3(.135,.112,.088).mul(bark).mul(sky.sunlight.mul(max(dot(N,sky.sun),0)).mul(shade.sunAt(P,1)).add(sky.all(N).mul(.55))),far,view.div(far))})()
   const m2=new T.Mesh(g,k);m2.frustumCulled=false;scene.add(m2);this.wood=m2;return [a[0],a[1],a[2],a[3]]
  },
  // tiles a long way off draw the first half of their leaves, a little larger
  thin(cam,limit){for(const t of tiles){const d=Math.hypot(cam.x-t.X,cam.z-t.Z);const half=d>limit;t.g.instanceCount=half?t.first:t.c;t.mesh.userData.grow=half?1.34:1}},
  whole(){for(const t of tiles)t.g.instanceCount=t.c},
  dispose(){base.dispose();sheet.dispose();m.dispose();this.flat?.dispose()}}
}

// The boat's saloon as it appears on the lab's front page (agency-home/showcase/moonrise/saloon), drawn by this page's own renderer. The
// room was modelled in code and its light traced once, from the evening and from its lamps; here the finishes, the lamps and the hour can
// all be changed over it. Made by agency-home/tools/boat-saloon.
import * as T from 'three'
import {unfold} from '/agency-home/showcase/moonrise/fold.js?v=1'

const base='/agency-home/showcase/moonrise/saloon/',issue='?r=boat3',surfaces='/agency-home/showcase/moonrise/house/',made='?r=dusk13'
const get=async n=>{const r=await fetch(base+n+issue);if(!r.ok)throw new Error(n);return r}
let loading=null
export const room=compact=>loading??=load(compact).catch(e=>{loading=null;throw e})

function grain(size=512){
  const out=new Uint8Array(size*size*4)
  let seed=9;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647
  for(const [k,first,octaves,fall] of [[0,4,7,.55],[1,8,6,.5],[2,5,5,.6]]){
    const sum=new Float32Array(size*size);let amp=1,total=0
    for(let o=0,f=first;o<octaves;o++,f*=2,amp*=fall){
      const g=new Float32Array(f*f).map(rand)
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const u=x/size*f,v=y/size*f,i=u|0,j=v|0,a=u-i,b=v-j,r=a*a*(3-2*a),s=b*b*(3-2*b),i2=(i+1)%f,j2=(j+1)%f
        const p=g[j*f+i]+(g[j*f+i2]-g[j*f+i])*r,q=g[j2*f+i]+(g[j2*f+i2]-g[j2*f+i])*r
        sum[y*size+x]+=amp*(p+(q-p)*s)
      }
      total+=amp
    }
    for(let i=0;i<size*size;i++)out[i*4+k]=sum[i]/total*255
  }
  const map=new T.DataTexture(out,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true
  return map
}

const vertex=`
attribute vec4 col;
#ifndef GLOW
attribute vec4 fin;
#endif
#ifdef CORNER
attribute vec4 sky,lamp;
varying vec3 vSky,vLamp;
#endif
varying vec3 vP,vN,vW,vWN,vC;varying vec4 vF;varying vec2 vU;
void main(){
  vP=position;vN=normal;vWN=mat3(modelMatrix)*normal;vC=col.rgb;
  #ifdef GLOW
  vF=vec4(col.a);
  #else
  vF=fin;
  #endif
  #ifdef CORNER
  vSky=sky.rgb*sky.rgb*4.;vLamp=lamp.rgb*lamp.rgb*10.;
  #else
  vU=uv;
  #endif
  vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`
const fragment=`
uniform sampler2D light,grain,oak,weft,pile,skin;
uniform vec2 range;
uniform vec3 fabric,joinery,slab,sun,low,high;
uniform float glow;
varying vec3 vP,vN,vW,vWN,vC;varying vec4 vF;varying vec2 vU;
#ifdef CORNER
varying vec3 vSky,vLamp;
#endif
vec3 n3(vec2 q){return texture2D(grain,q).rgb;}
// Real oak, linen, wool and leather, photographed flat: how much lighter or darker a thing is at a point than its own colour.
vec3 like(sampler2D t,vec2 u,float k){return pow(texture2D(t,u).rgb/textureLod(t,vec2(.5),16.).rgb,vec3(k));}
vec2 lying(){vec3 N=abs(vN);return mix(mix(vP.xy,vP.zy,step(N.z,N.x)),vP.xz,step(max(N.x,N.z),N.y));}
float within(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*smoothstep(b+s,b-s,x);}
vec3 evening(vec3 d){return mix(low,high,pow(clamp(abs(d.y)+.035,0.,1.),.45));}
// A polished thing mirrors the evening where a pane or the open doors lie that way, and the room everywhere else.
vec3 mirrored(vec3 b,vec3 lit,float rough){
  float soft=rough*rough*1.1+.012,zs=b.z<0.?-1.:1.;
  float t=(1.86*zs-vP.z)/(max(abs(b.z),.001)*zs),y=vP.y+b.y*t,x=vP.x+b.x*t,s=soft*clamp(t,.2,4.);
  float pane=within(y,1.78,3.27,s)*within(x,(y-1.73)*.994-4.44,(y-1.73)*-1.868+4.45,s);
  t=(-4.36-vP.x)/min(b.x,-.001);s=soft*clamp(t,.2,5.);
  pane=max(pane,step(b.x,-.001)*within(vP.y+b.y*t,1.5,3.22,s)*within(vP.z+b.z*t,-1.34,1.84,s));
  t=(2.6-vP.x)/max(b.x,.001);s=soft*clamp(t,.2,6.);
  pane=max(pane,step(.001,b.x)*within(vP.y+b.y*t,2.12,3.26,s)*within(vP.z+b.z*t,-1.7,1.7,s));
  pane*=max(smoothstep(3.402,3.392,vP.y),step(vP.x,-4.30));
  return mix(lit*.46+vec3(.030,.021,.014)*glow,evening(b)*.8,clamp(pane,0.,1.));
}
void main(){
  vec3 n=normalize(gl_FrontFacing?vWN:-vWN),v=normalize(cameraPosition-vW);
  float facing=max(dot(n,v),0.);
  #ifdef GLOW
  vec3 e=vC*vC*vC*32.;
  gl_FragColor=vec4(e*mix(1.,(pow(abs(dot(n,v)),.7)*.5+.55)*glow,vF.x),1.);
  #else
  #ifdef CORNER
  vec3 day=vSky,warm=vLamp;
  #else
  vec3 day=pow(texture2D(light,vec2(vU.x,vU.y*.5)).rgb,vec3(2./.75))*range.x,warm=pow(texture2D(light,vec2(vU.x,vU.y*.5+.5)).rgb,vec3(2./.75))*range.y;
  #endif
  vec3 lit=day*sun+mix(warm,vec3(dot(warm,vec3(.36,.50,.14))),.10)*glow,c=vC*vC*1.9205;
  #if KIND==0
  float flat_=smoothstep(.5,.8,abs(vN.y)),a=mix(vP.y,vP.x,flat_),q=mix(vP.x+vP.z,vP.z,flat_);
  c=mix(c*joinery,c,smoothstep(.10,.16,dot(c,vec3(.33))));
  // Every board is cut from another part of the tree.
  c*=like(oak,vec2(q+vF.w*17.3,a+vF.w*31.7)/1.83,1.05)*((n3(vec2(a*.13+vF.w*7.3,q*2.1+vF.w)).r-.5)*.4+1.);
  // The boards let into the table give way to stone when one is chosen: soft beds of colour, and here and there a pit.
  float bed=n3(vec2(vP.x*.42+vP.z*.16,vP.z*1.5+vP.y)).r*.6+n3(vec2(vP.x*1.9,vP.z*4.1)).g*.4;
  c=mix(c,slab*((bed-.5)*.62+1.)*mix(1.,.78,smoothstep(.76,.84,n3(vec2(vP.x*5.1,vP.z*8.3)).b)),vF.z*step(0.,slab.x));
  #elif KIND==1
  // Linen on the seats, looped wool on the floor. Both catch a little light at the edge of every shape.
  c=mix(c,c*fabric,vF.z)*mix(like(weft,lying()/.27,1.5).r,like(pile,lying()/.60,1.).r,vF.y)*(pow(1.-facing,2.6)*.36+.95);
  #elif KIND==3
  c*=mix(1.,like(skin,lying()/.25,1.).r,.6);
  #endif
  vec3 o=c*lit;
  #if KIND!=1
  float F=pow(1.-facing,5.),shine=1.-vF.x,metal=vF.y;
  vec3 spec=mix(vec3(F*.96+.04)*(shine*shine*1.25+.05),c*1.25+F*.4,metal);
  // The boat is never turned on this page, so the world's axes are hers.
  o=c*lit*(1.-.86*metal)+mirrored(reflect(-v,n),lit,vF.x)*spec;
  #endif
  // Indoors the eye settles to lamplight.
  gl_FragColor=vec4(o,1.);
  #endif
  gl_FragColor.rgb*=vec3(.96,1.02,1.12)*1.8;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

async function load(compact){
  const real=n=>new T.TextureLoader().loadAsync(surfaces+n+'.webp'+made).then(t=>Object.assign(t,{colorSpace:T.SRGBColorSpace,flipY:false,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,anisotropy:8,needsUpdate:true}))
  const [oak,weft,pile,skin,meta,bytes,light]=await Promise.all([real(compact?'oak-s':'oak'),real('linen'),real('pile'),real('hide'),get('saloon.json').then(r=>r.json()),
    get('saloon.pack').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),
    new T.TextureLoader().loadAsync(base+'saloon'+(compact?'-s':'')+'.webp'+issue)])
  unfold(bytes,meta.fold)
  light.colorSpace=T.NoColorSpace;light.flipY=false;light.generateMipmaps=false;light.minFilter=T.LinearFilter
  const uniforms={light:{value:light},grain:{value:grain()},oak:{value:oak},weft:{value:weft},pile:{value:pile},skin:{value:skin},range:{value:new T.Vector2(...meta.light)},fabric:{value:new T.Color(1,1,1)},joinery:{value:new T.Color(1,1,1)},slab:{value:new T.Vector3(-1,-1,-1)},
    sun:{value:new T.Color(1,1,1)},low:{value:new T.Color(1,.6,.3)},high:{value:new T.Color(.4,.35,.5)},glow:{value:1}}
  const group=new T.Group(),sides=new T.Group(),roof=new T.Group(),finishes=new Map()
  group.add(sides,roof)
  const finish=(kind,corner)=>{
    const key=kind+corner
    if(!finishes.has(key)){
      const m=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:kind==='leaf'||kind==='glow'||kind==='cloth'&&corner?T.DoubleSide:T.FrontSide,
        defines:{KIND:{wood:0,cloth:1,hide:3}[kind]??2,...(corner?{CORNER:''}:{}),...(kind==='glow'?{GLOW:''}:{})}})
      finishes.set(key,m)
    }
    return finishes.get(key)
  }
  for(const f of meta.parts){
    const take=(o,C,n)=>new C(bytes,o,n),q=take(f.pos,Int16Array,f.count*4),at=new Float32Array(f.count*3)
    for(let i=0;i<f.count;i++)for(let k=0;k<3;k++)at[i*3+k]=q[i*4+k]*meta.scale+meta.origin[k]
    const shared={position:new T.BufferAttribute(at,3),normal:new T.BufferAttribute(take(f.nor,Int8Array,f.count*4),4,true),col:new T.BufferAttribute(take(f.col,Uint8Array,f.count*4),4,true)}
    if(f.fin!==undefined)shared.fin=new T.BufferAttribute(take(f.fin,Uint8Array,f.count*4),4,true)
    if(f.uv!==undefined)shared.uv=new T.BufferAttribute(take(f.uv,Uint16Array,f.count*2),2,true)
    if(f.sky!==undefined)for(const k of ['sky','lamp'])shared[k]=new T.BufferAttribute(take(f[k],Uint8Array,f.count*4),4,true)
    // The lining of the roof lifts off with the roof.
    const index=take(f.idx,f.wide?Uint32Array:Uint16Array,f.index),over=[],below=[]
    for(let i=0;i<index.length;i+=3)(Math.min(at[index[i]*3+1],at[index[i+1]*3+1],at[index[i+2]*3+1])>3.17?over:below).push(index[i],index[i+1],index[i+2])
    for(const [list,home] of [[below,f.sides?sides:group],[over,roof]]){
      if(!list.length)continue
      const g=new T.BufferGeometry()
      for(const [k,a] of Object.entries(shared))g.setAttribute(k,a)
      g.setIndex(list)
      const mesh=new T.Mesh(g,finish(f.kind,f.sky!==undefined))
      mesh.userData.retain=true
      // Seen by the camera alone. The mirror in the sea leaves it out: a room behind glass adds nothing there but work.
      mesh.layers.set(1)
      home.add(mesh)
    }
  }
  const covers={Oyster:[1,1,1],Saddle:[.56,.235,.105],Sage:[.36,.50,.40],Marine:[.052,.165,.30]}
  const tops={Travertine:[.60,.525,.43],Carrara:[.71,.68,.645],'Pietra grey':[.12,.113,.108]}
  return {
    group,
    // The room follows the page's choices: fabric, joinery, stone, the hour, the lamps, and whether the roof is on.
    set(s){
      uniforms.fabric.value.setRGB(...covers[s.fabric]??covers.Oyster)
      uniforms.joinery.value.setRGB(...s.trim==='Oak'?[2.9,3.3,3.3]:[1,1,1])
      uniforms.slab.value.set(...tops[s.top]??[-1,-1,-1])
      const [sun,low,high,lamps]={Afternoon:[[3.3,3.5,3.7],[1.5,1.7,1.9],[.65,.95,1.4],.38],Sunset:[[1.25,1.15,1.05],[1.35,.74,.36],[.42,.40,.56],.95],'Blue hour':[[.62,.72,.95],[.40,.36,.46],[.10,.16,.30],1.12]}[s.light]??[[1,1,1],[1,.6,.3],[.4,.35,.5],1]
      // More of the sky comes in with the roof off. The open express has no roof, window posts or doors to begin with.
      const express=s.style==='Open express',open=express||s.cut
      uniforms.sun.value.setRGB(...sun).multiplyScalar(open?1.7:1);uniforms.low.value.setRGB(...low);uniforms.high.value.setRGB(...high)
      uniforms.glow.value=lamps*({Off:0,Lantern:.5,Reading:1.25}[s.mood]??1)
      group.scale.set(s.length/20.4,1,s.width/5.5)
      sides.visible=!express
      roof.visible=!open
      group.updateMatrixWorld(true)
    }
  }
}
// Where to stand in it. Metres on the 20.4 m boat, stretched with her.
const views={
  Saloon:p=>[[-4.25,2.48,p?-.30:-.72],[-1.1,2.10,p?.55:.70],p?82:61],
  Lounge:()=>[[-1.45,2.42,-.86],[-2.38,1.62,.17],50],
  Joinery:p=>[[2.02,2.60,-.62],[.92,1.98,.98],p?66:50],
  Helm:p=>[[1.02,2.78,.02],[2.22,2.12,1.02],p?80:62],
  Skipper:p=>[[1.02,2.62,1.03],[2.30,2.30,1.03],p?84:68]
}
export function stand(label,aspect,s){
  const at=views[label]?.(aspect<1)
  return at&&[...at.slice(0,2).map(([x,y,z])=>[x*s.length/20.4,y,z*s.width/5.5]),at[2]]
}

// Positions relative to NZTM 1758000 E, 5920100 N. No vertical scale factor.
import * as T from 'three';
import {common} from './light.js?v=inlet4';

export async function resource(path){
  const response=await fetch(path);
  if(!response.ok) throw Error(path+' '+response.status);
  return response;
}
async function expand(path){
  const stream=(await resource(path)).body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
export async function readGrid(meta,id){
  const g=meta.grids[id], url='/landing/'+id;
  const [a,b,photo]=await Promise.all([expand(url+'-h.bin'),expand(url+'-o.bin'),
    resource(url+(id==='ov'?'-2k':'')+'.webp').then(r=>r.blob()).then(blob=>createImageBitmap(blob))]);
  const delta=new Int16Array(a),obj=new Uint8Array(b), count=g.w*g.h;
  if(delta.length!==count || obj.length!==count) throw Error('LiDAR grid length mismatch');
  const top=new Float32Array(count),land=new Float32Array(count);
  for(let j=0,k=0;j<g.h;j++){
    let sum=0;
    for(let i=0;i<g.w;i++,k++){
      sum+=delta[k]; top[k]=sum/10-5;
      land[k]=top[k]-Math.max(0,(obj[k]-2)*.25);
    }
  }
  // The object byte saturates at 63.25 m. Interpolate the terrain under tall towers
  // from the nearest unsaturated street or neighbouring low rooftop, never the mast.
  const high=new Uint8Array(count);
  // Only saturated interior cells can change. Keep the same neighbour
  // order and the same simultaneous pass boundary as the full-grid fill.
  let pending=[];
  for(let k=0;k<count;k++)if(obj[k]>=249){
    high[k]=1;
    if(k>=g.w&&k<count-g.w)pending.push(k);
  }
  for(let pass=0;pass<32&&pending.length;pass++){
    const filled=[],remaining=[];
    for(const k of pending){
      let sum=0,n=0;
      for(const v of [k-1,k+1,k-g.w,k+g.w])if(!high[v]&&obj[v]){sum+=land[v];n++;}
      if(n){land[k]=sum/n;filled.push(k);}else remaining.push(k);
    }
    if(!filled.length)break;
    for(const k of filled)high[k]=0;
    pending=remaining;
  }
  const tex=new T.Texture(photo);tex.flipY=false;tex.needsUpdate=true;tex.anisotropy=4;
  const c=document.createElement('canvas'); c.width=g.w;c.height=g.h;
  const ctx=c.getContext('2d');ctx.drawImage(photo,0,0,g.w,g.h);
  return {...g,id,top,land,obj,tex,col:ctx.getImageData(0,0,g.w,g.h).data,x:g.west-1758000,z:5920100-g.north};
}
function sample(g,x,z){
  const i=Math.floor((x-g.x)/g.cell),j=Math.floor((z-g.z)/g.cell);
  return i>=0&&j>=0&&i<g.w&&j<g.h?j*g.w+i:-1;
}
export function gridAt(grids,x,z){
  for(const g of grids){const k=sample(g,x,z);if(k>=0)return [g,k];}
  return [null,-1];
}
export function terrain(grids){
  // A continuous ground mesh samples the finest grid available beneath each vertex.
  // Allocate once, storing the same mesh in its final 32-bit layout.
  const N=510,positions=new Float32Array((N+1)*(N+1)*3),indices=new Uint32Array(N*N*6);
  let index=0;
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const x=i*3400/N-1700,z=j*3400/N-1700,[g,k]=gridAt(grids,x,z);
    let y=g?g.land[k]:-3;
    if(x>280&&x<520&&z>960&&z<1210){
      // Smooth small changes between the metre samples on the lawn.
      y=.5*y+.125*(g.land[k-1]+g.land[k+1]+g.land[k-g.w]+g.land[k+g.w]);
      if(!Number.isFinite(y))y=g.land[k];
    }
    const v=j*(N+1)+i;
    positions[v*3]=x;positions[v*3+1]=y;positions[v*3+2]=z;
    if(i<N&&j<N){
      indices[index++]=v;indices[index++]=v+N+1;indices[index++]=v+1;
      indices[index++]=v+1;indices[index++]=v+N+1;indices[index++]=v+N+2;
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.BufferAttribute(positions,3));
  mesh.setIndex(new T.BufferAttribute(indices,1));mesh.computeVertexNormals();
  return mesh;
}

// OpenFreeMap / OpenMapTiles outlines © OpenStreetMap contributors, ODbL.
// Reuse the approved Auckland Live binary. Heights anchored to this survey where sampled.
export function buildings(grids,buf){
  const words=new Int16Array(buf),pos=[],normals=[],panels=[],indices=[];
  let count=0,measured=0;
  for(let k=0;k<words.length;){
    const nominal=words[k+1]/10,min=words[k+2]/10,base=words[k+3]/10,n=words[k+4];
    const seed=(k*.61803398875)%1;k+=5;
    const points=[];let x=0,z=0;
    for(let i=0;i<n;i++){
      const a=words[k++]*.5+1296,b=words[k++]*.5-604;
      points.push(new T.Vector2(a,b));x+=a/n;z+=b/n;
    }
    if(Math.abs(x+460)<2 && Math.abs(z+986)<3 && (nominal===19||nominal===26))continue;
    if(n<3||Math.max(Math.abs(x),Math.abs(z))>1660)continue;
    if(Math.hypot(x+890.3,z+388.4)<12&&nominal>40)continue;
    if(points[0].equals(points.at(-1)))points.pop();
    const heights=[],grounds=[];
    for(const p of points){
      const a=x*.42+p.x*.58,b=z*.42+p.y*.58,[g,index]=gridAt(grids,a,b);
      if(g&&g.obj[index]>0){grounds.push(g.land[index]);heights.push(g.top[index]);}
    }
    const median=(a,t)=>a.sort((s,d)=>s-d)[Math.floor(a.length*t)];
    const ground=grounds.length?median(grounds,.5):base;
    const above=median(heights,.61)-ground;
    const usable=above>3 && above<290 && (!min||above>min+2) && (nominal<=8?above<95:above>nominal*.55&&above<nominal*1.6);
    const h=usable?above:nominal;if(usable)measured++;
    // Upper parts can sit above a separately sampled roof. Carry tall façades
    // down through that gap, preserving open undercrofts on low buildings.
    const y0=ground+(min>12&&h>35?-4:(min||-5)),y1=ground+h;
    const dir=T.ShapeUtils.area(points)>0?1:-1;
    const add=(p,y,nx,ny,nz,u,v)=>{
      pos.push(p.x,y,p.y);normals.push(nx,ny,nz);panels.push(u,v,seed,h);
    };
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],l=a.distanceTo(b);if(l<.1)continue;
      const dx=(b.y-a.y)*dir/l,dz=(a.x-b.x)*dir/l,off=pos.length/3;
      add(a,y0,dx,0,dz,0,y0-ground);add(b,y0,dx,0,dz,l,y0-ground);
      add(b,y1,dx,0,dz,l,h);add(a,y1,dx,0,dz,0,h);
      indices.push(off,off+1,off+2,off,off+2,off+3);
    }
    const off=pos.length/3;
    for(const p of points)add(p,y1,0,1,0,0,0);
    for(const face of T.ShapeUtils.triangulateShape(points,[]))for(const v of face)indices.push(off+v);
    count++;
  }
  const geo=new T.BufferGeometry();
  for(const [name,a,size] of [['position',pos,3],['normal',normals,3],['panel',panels,4]])geo.setAttribute(name,new T.Float32BufferAttribute(a,size));
  geo.setIndex(indices);geo.userData={count,measured};return geo;
}

// Shared classification for the dense grid and its illustrative lighting.
// Do not count green rooftops elsewhere or project marks into coarse tiles.
function canopyCell(g,k,x,z,target){
  const r=g.col[4*k],v=g.col[4*k+1],b=g.col[4*k+2];
  return g.obj[k]>=11&&g.obj[k]<=170&&(target||(z>=-820&&v>=r*.975&&v>=b*1.04&&v*2-r-b>=9));
}

// Bake diffuse occlusion and an oblique cast from canopy samples once. A
// projected penumbra is illustrative, not a measured shadow or a heat map.
export function canopyLight(g,sun){
  const {w,h}=g,data=new Uint8Array(w*h*4);
  function stamp(x,z,channel,weight){
    const i=Math.round(x),j=Math.round(z);
    for(let y=j-1;y<=j+1;y++)for(let q=i-1;q<=i+1;q++){
      if(y<0||q<0||y>=h||q>=w)continue;
      const off=(y*w+q)*4+channel;
      const shade=Math.max(0,1.-.39*((q-x)**2+(y-z)**2));
      data[off]=Math.min(255,data[off]+shade*weight);
    }
  }
  for(let k=0;k<w*h;k++){
    const i=k%w,j=Math.floor(k/w),x=g.x+(i+.5)*g.cell,z=g.z+(j+.5)*g.cell;
    if(!canopyCell(g,k,x,z,Math.hypot(x-401.5,z-1087.5)<12.5))continue;
    stamp(i,j,0,59);
    const reach=(g.top[k]-g.land[k])/(sun.y*g.cell);
    for(let f=.65;f<1.01;f+=.05)stamp(i-sun.x*reach*f,j-sun.z*reach*f,1,14);
  }
  const tex=new T.DataTexture(data,w,h);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

// Small, deterministic branch silhouettes for the last few metres. Each
// sampled crown keeps its own world position, seed, hue and projected size.
function sprigs(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  let seed=359;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<16;i++){
    ctx.save();ctx.translate((i%4)*64+32,Math.floor(i/4)*64+32);
    ctx.rotate(random()*Math.PI*2);
    for(let j=0;j<8;j++){
      ctx.rotate(2.4);
      const length=13+9*random();
      ctx.strokeStyle='#666';ctx.lineWidth=1.1;
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-length);ctx.stroke();
      for(let n=0;n<5;n++){
        ctx.save();ctx.translate(0,-length*(n+1)/5);
        ctx.rotate((n%2?1:-1)*(.55+.52*random()));
        const brightness=105+Math.floor(145*random());
        ctx.fillStyle='rgb('+brightness+','+brightness+','+brightness+')';
        ctx.beginPath();ctx.ellipse(0,-3,2+random()*1.4,4+random()*2,0,0,Math.PI*2);ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  const tex=new T.CanvasTexture(canvas);tex.flipY=false;
  return tex;
}

export function leaves(grids,uniforms,small){
  let seed=1345;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const positions=[],tone=[],crowns=[],stems=[];
  for(const g of grids)for(let k=0;k<g.top.length;k++){
    const x=g.x+(k%g.w+.5)*g.cell,z=g.z+(Math.floor(k/g.w)+.5)*g.cell;
    if(g.obj[k]<11||g.obj[k]>170||gridAt(grids,x,z)[0]!==g)continue;
    const [r,v,b]=[g.col[4*k],g.col[4*k+1],g.col[4*k+2]];
    const target=Math.hypot(x-401.5,z-1087.5)<12.5;
    if(!canopyCell(g,k,x,z,target))continue;
    const H=g.top[k]-g.land[k],dense=g.id==='tr';
    if(dense&&!target&&H>2.6&&g.top[k]>=Math.max(g.top[k-1],g.top[k+1],g.top[k-g.w],g.top[k+g.w]))stems.push([x,g.land[k]-.6,z,H-.35]);
    // Drop partial crown clusters where the 4 m survey ends and coarse terrain begins.
    if(Math.max(Math.abs(x),Math.abs(z))>1590)continue;
    if(!dense&&g.top[k]>115&&g.land[k]>95)continue;
    const num=target?(small?52:96):dense?(small?3:6):g.cell===4?2:1;
    const bright=Math.max(.25,Math.min(.96,(v+8)/136));
    for(let j=0;j<num;j++){
      const size=(target?.42:dense?1.18:g.cell*1.53)*(.75+rand()*.55);
      const depth=j===0?0:Math.pow(rand(),2)*Math.min(6,H*.6);
      const xx=x+(rand()-.5)*g.cell,zz=z+(rand()-.5)*g.cell;
      positions.push(xx,g.top[k]-depth,zz);
      const light=bright*(.9+rand()*.51)*(1.-depth*.085);
      tone.push(light*(.21+r*.00086),light*(.255+v*.00091),light*(.145+b*.00079));
      crowns.push(size,rand(),H);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('foliage',new T.Float32BufferAttribute(tone,3));
  g.setAttribute('crown',new T.Float32BufferAttribute(crowns,3));
  const trees=new T.Points(g,new T.ShaderMaterial({uniforms:{...uniforms,leafAtlas:{value:sprigs()}},vertexShader:`
    attribute vec3 foliage,crown;
    uniform float scale,scan,clock;
    varying vec3 c,w;varying float seed,detail;
    void main(){
      w=position;seed=crown.y;c=foliage;
      // A light breeze moves only the illustrated tips around the last
      // viewpoint. Preserve both the surveyed levels and the scan position.
      if(crown.x<.6&&scan<.5){
        float phase=dot(position.xz,vec2(.33,.18))+position.y*.13;
        float gust=sin(clock*1.18+phase)+.29*sin(clock*2.34+phase+seed*4.6);
        w.xz+=vec2(.042,.019)*gust*smoothstep(2.,12.,crown.z);
      }
      vec4 p=modelViewMatrix*vec4(w,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(crown.x*scale/max(.1,-p.z)*mix(1.,.18,scan),1.,80.);
      detail=(1.-scan)*smoothstep(5.,12.,gl_PointSize)*step(crown.x,.6);
    }`,fragmentShader:common+`
    varying vec3 c,w;varying float seed,detail;
    uniform sampler2D leafAtlas;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float fine=hash(floor(q*13.)+seed);
      float r=dot(q,q)+.57*noise(q*5.+seed*70.)+.33*fine;
      if(detail>.001){
        float id=floor(seed*16.);
        vec2 uv=(vec2(mod(id,4.),floor(id*.25))+gl_PointCoord)*.25;
        vec4 leaf=textureLod(leafAtlas,uv,max(0.,log2(32.*fwidth(q.x))));
        if(mix(1.19-r,leaf.a-.33,detail)<0.)discard;
        fine=mix(fine,(leaf.r-.4)*1.55,detail);
      }else if(r>1.19)discard;
      float light=max(0.,.46-.51*q.y+.55*q.x);
      vec3 col=c*(.48+.6*light+.44*fine)*mix(vec3(.65,.85,1.),vec3(1.22,.96,.58),light);
      if(detail>.001){
        vec3 toward=mat3(viewMatrix)*sun;
        vec3 normal=normalize(vec3(q.x,-q.y,.63));
        float key=max(dot(normal,toward),0.);
        vec3 tint=mix(vec3(.64,.76,.89),vec3(1.32,1.12,.74),key);
        float bounce=.74+.26*smoothstep(79.,88.,w.y);
        float transmitted=max(0.,-dot(normal,toward));
        float edge=smoothstep(.21,.96,dot(q,q));
        vec3 backLight=vec3(1.,.88,.43)*transmitted*(.13+.44*edge);
        col=mix(col,c*(tint+backLight)*bounce*(.94+.58*fine),detail);
      }
      gl_FragColor=vec4(air(col,w),1.);
     }`}));
  trees.userData.stems=stems;
  return trees;
}

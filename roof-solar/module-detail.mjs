// Same module footprint, mounting height and local XZ cell coordinates in the
// scanned scene and embedded twin. Use the renderer's own Three constructors.
export function panelPart(T,w,h,d,bolt=false) {
  const pos=[],nrm=[],uv=[],half=[w*.5,h*.5,d*.5];
  const r=Math.min(.0024,w*.17,h*.17,d*.17);
  // Fold each face around an inset core. Adjacent faces meet on the same
  // 45-degree normal so grazing sun picks out the real radius of the edge.
  for (let face=0;face<3;face++) for (const sign of [-1,1]) {
    const u=(face+1)%3, v=(face+2)%3;
    const steps=k=>[-half[k],-half[k]+r,half[k]-r,half[k]];
    const a=steps(u), b=steps(v);
    for(let i=0;i<3;i++)for(let j=0;j<3;j++) {
      for(const corner of sign>0?[0,1,3,0,3,2]:[0,3,1,0,2,3]){
        const p=[0,0,0];
        p[face]=half[face]*sign;
        p[u]=a[i+(corner&1)];
        p[v]=b[j+(corner>>1)];
        const core=p.map((x,k)=>Math.max(r-half[k],Math.min(half[k]-r,x)));
        const delta=p.map((x,k)=>x-core[k]);
        const length=Math.hypot(...delta);
        for(let k=0;k<3;k++) {
          const n=delta[k]/length;
          pos.push(core[k]+r*n); nrm.push(n);
        }
        if(face===1)uv.push(.5+p[0]/w,.5-p[2]/d);
        else uv.push(.5+p[u]/(2*half[u]),.5+p[v]/(2*half[v]));
      }
    }
  }
  // A washer and a six-sided socket head share the clamp draw call.
  if(bolt){
    const point=(a,rise,size)=>[size*Math.cos(a),h*.5+rise,size*Math.sin(a)];
    function ring(count,r0,h0,r1,h1){
      for(let i=0;i<count;i++){
        const a=i*Math.PI*2/count,b=(i+1)*Math.PI*2/count;
        const corners=[point(a,h0,r0),point(a,h1,r1),point(b,h1,r1),point(b,h0,r0)];
        const x=h1-h0, y=r0-r1, length=Math.hypot(x,y);
        for(const j of [0,1,2,0,2,3]){
          pos.push(...corners[j]);
          nrm.push(Math.cos((a+b)/2)*x/length,y/length,Math.sin((a+b)/2)*x/length);
          uv.push(.5+corners[j][0]/w,.5+corners[j][2]/d);
        }
      }
    }
    ring(16,.012,0,.012,.002);
    ring(16,.012,.002,.005,.002);
    ring(6,.009,.002,.009,.007);
    ring(6,.009,.007,.008,.008);
    ring(6,.008,.008,.004,.008);
    ring(6,.004,.008,.004,.002);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return geo;
}

// Narrow elastomer gasket, edge shadow and subtle variation in the
// reflectance of the anti-reflective coating. Generated once per array.
export function laminate(T,canvas){
  const {width:w,height:h}=canvas,ctx=canvas.getContext('2d');
  ctx.save();
  for(const [line,colour] of [[15,'rgba(5,9,14,.28)'],[9,'#101519'],[3,'#353b40']]){
    ctx.strokeStyle=colour;ctx.lineWidth=line;ctx.strokeRect(0,0,w,h);
  }
  ctx.restore();
  const layer=canvas.ownerDocument.createElement('canvas');
  layer.width=256; layer.height=256;
  const ink=layer.getContext('2d'),img=ink.createImageData(256,256);
  let seed=141;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const edge=Math.min(x,y,255-x,255-y);
    const band=Math.sin(y*.31+.25*Math.cos(.07*x));
    const val=177+band*13+seed/4294967296*33+Math.max(0,7-edge)*7;
    const p=4*(y*256+x);
    img.data[p]=img.data[p+1]=img.data[p+2]=val;
    img.data[p+3]=255;
  }
  ink.putImageData(img,0,0);
  const tex=new T.CanvasTexture(layer);
  tex.anisotropy=4;
  return tex;
}

// Leaves as they are drawn in real-time work that has to look like a place: small sprays of real leaf shapes on many thin cards,
// lit as one soft crown. The leaf pictures are painted here, in code, in the shapes of coastal New Zealand bush: nothing is a photograph.
import * as T from 'three/webgpu'

const TILE=512
// One leaf: a pointed ellipse with a midrib, darker toward the stem, a pale underside now and then.
function leaf(ctx,mask,x,y,len,wide,turn,tone,under){
 for(const c of[ctx,mask]){
  c.save();c.translate(x,y);c.rotate(turn)
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(len*.28,-wide,len*.78,-wide*.82,len,0);c.bezierCurveTo(len*.78,wide*.82,len*.28,wide,0,0);c.closePath()
  if(c===mask){c.fillStyle='#fff';c.fill()}
  else{
   const g=c.createLinearGradient(0,0,len,0),[r,gr,b]=tone
   g.addColorStop(0,`rgb(${r*.62|0},${gr*.62|0},${b*.62|0})`);g.addColorStop(.45,`rgb(${r|0},${gr|0},${b|0})`);g.addColorStop(1,`rgb(${r*1.12|0},${gr*1.1|0},${b*.95|0})`)
   c.fillStyle=g;c.fill()
   // The half of the leaf turned from the light, a gloss along the other half, then the midrib.
   c.save();c.clip();c.fillStyle='rgba(0,0,0,.20)';c.fillRect(0,0,len,wide);if(!under){c.fillStyle='rgba(255,255,255,.085)';c.fillRect(len*.15,-wide*.62,len*.7,wide*.24)}c.restore()
   c.strokeStyle=under?'rgba(70,84,60,.7)':'rgba(150,176,112,.55)';c.lineWidth=Math.max(1,wide*.09);c.beginPath();c.moveTo(len*.03,0);c.lineTo(len*.95,0);c.stroke()
  }
  c.restore()
 }
}
// A pōhutukawa flower: a burst of crimson stamens tipped with gold.
function flower(ctx,mask,x,y,r,rand){
 for(let i=0;i<150;i++){
  const a=rand()*6.283,l=r*(.55+.45*rand()),ex=x+Math.cos(a)*l,ey=y+Math.sin(a)*l
  mask.strokeStyle='#fff';mask.lineWidth=3.2;mask.beginPath();mask.moveTo(x,y);mask.lineTo(ex,ey);mask.stroke()
  ctx.strokeStyle=`rgb(${92+46*rand()|0},${6+10*rand()|0},${14+12*rand()|0})`;ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke()
  ctx.fillStyle='rgb(150,116,52)';ctx.fillRect(ex-1.2,ey-1.2,2.4,2.4)
 }
}
// Four pictures in one sheet: two sprays seen close (one in flower), two of dense small leaf for crowns seen from across the water.
export function leafSheet(rand){
 const make=()=>{const c=document.createElement('canvas');c.width=c.height=TILE*2;return c}
 const colour=make(),alpha=make(),ctx=colour.getContext('2d'),mask=alpha.getContext('2d')
 ctx.fillStyle='rgb(44,70,38)';ctx.fillRect(0,0,TILE*2,TILE*2);mask.fillStyle='#000';mask.fillRect(0,0,TILE*2,TILE*2)
 const greens=[[38,66,34],[48,80,40],[58,92,46],[34,58,34],[66,98,48]],pale=[132,146,120]
 for(let t=0;t<4;t++){
  const ox=(t%2)*TILE,oy=(t>>1)*TILE
  for(const c of[ctx,mask]){c.save();c.beginPath();c.rect(ox+3,oy+3,TILE-6,TILE-6);c.clip()}
  if(t<2){
   // A twig across the tile, leaves in pairs along it and a whorl at the tip.
   const x0=ox+TILE*.5,y0=oy+TILE*.96,x1=ox+TILE*(.46+.08*rand()),y1=oy+TILE*.42
   ctx.strokeStyle='rgb(78,66,54)';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();mask.strokeStyle='#fff';mask.lineWidth=7;mask.beginPath();mask.moveTo(x0,y0);mask.lineTo(x1,y1);mask.stroke()
   const up=Math.atan2(y1-y0,x1-x0)
   for(let i=0;i<7;i++){const k=.12+.13*i,x=x0+(x1-x0)*k,y=y0+(y1-y0)*k;for(const side of[-1,1])leaf(ctx,mask,x,y,TILE*(.25+.07*rand()),TILE*(.058+.016*rand()),up+side*(.75+.35*rand()),rand()<.14?pale:greens[Math.floor(rand()*5)])}
   for(let i=0;i<8;i++)leaf(ctx,mask,x1,y1,TILE*(.24+.08*rand()),TILE*(.058+.016*rand()),up+(i-3.5)*.42+.2*(rand()-.5),greens[Math.floor(rand()*5)])
   if(t===1)for(const[fx,fy,fr]of[[.47,.36,.15],[.30,.52,.10],[.66,.50,.11]])flower(ctx,mask,ox+TILE*fx,oy+TILE*fy,TILE*fr,rand)
  }else{
   // Many small leaves, the far ones darker, so a card of it reads as depth of foliage and not as a flat plate.
   for(let layer=0;layer<3;layer++)for(let i=0;i<(layer?38:30);i++){
    const x=ox+TILE*(.06+.88*rand()),y=oy+TILE*(.06+.88*rand()),g=greens[Math.floor(rand()*5)],k=[.52,.78,1.06][layer]*(t===3?1.1:1)
    leaf(ctx,mask,x,y,TILE*(.105+.05*rand()),TILE*(.034+.014*rand()),rand()*6.283,rand()<.08&&layer===2?pale:[g[0]*k*(t===3?1.12:1),g[1]*k,g[2]*k*(t===3?.86:1)])
   }
  }
  ctx.restore();mask.restore()
 }
 const tex=(c,srgb)=>{const t=new T.CanvasTexture(c);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;return t}
 return {colour:tex(colour,true),alpha:tex(alpha,false)}
}
// Cards from a list of [x,y,z, nx,ny,nz, size, tile, shade, r,g,b]. The normal given is the crown's, not the card's: light falls on the whole tree.
export function cards(list,rand){
 const n=list.length,pos=new Float32Array(n*12),nor=new Float32Array(n*12),uv=new Float32Array(n*8),col=new Float32Array(n*12),sh=new Float32Array(n*4),ix=new Uint32Array(n*6)
 const a=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),up=new T.Vector3(0,1,0),q=new T.Quaternion()
 list.forEach(([x,y,z,nx,ny,nz,s,tile,shade,r,g,b],i)=>{
  // Turned mostly to face out of the crown, each a little differently, and rolled about that.
  a.set(nx+(rand()-.5)*1.1,ny+(rand()-.5)*1.1+.15,nz+(rand()-.5)*1.1).normalize()
  u.crossVectors(Math.abs(a.y)>.95?v.set(1,0,0):up,a).normalize();v.crossVectors(a,u)
  q.setFromAxisAngle(a,rand()*6.283);u.applyQuaternion(q);v.applyQuaternion(q)
  const len=Math.hypot(nx,ny,nz)||1,tx=(tile%2)*.5,ty=1-(tile>>1)*.5-.5,flip=rand()<.5
  ;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([cu,cv],k)=>{
   const o=i*4+k
   pos.set([x+(u.x*cu+v.x*cv)*s,y+(u.y*cu+v.y*cv)*s,z+(u.z*cu+v.z*cv)*s],o*3);nor.set([nx/len,ny/len,nz/len],o*3);col.set([r,g,b],o*3);sh[o]=shade
   uv.set([tx+((flip?-cu:cu)*.5+.5)*.5,ty+(cv*.5+.5)*.5],o*2)
  })
  ix.set([i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3],i*6)
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('shade',new T.BufferAttribute(sh,1));g.setIndex(new T.BufferAttribute(ix,1))
 return g
}

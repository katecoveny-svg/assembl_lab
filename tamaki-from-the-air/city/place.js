// One place in the city: what stands there, how tall it is, and when the sun gets to it. The heights are the same ones the shadows are made from,
// read back once from the picture of the city from above. No page code and no graphics in here, so it can be checked by itself.
export const BLOCK={x:-1980,z:-1660,w:4320,h:4040}
const RAD=Math.PI/180

/** Heights on an even grid, north edge first. */
export function grid(data,w,h){
 const cell=BLOCK.w/w,at=(x,z)=>{const u=(x-BLOCK.x)/BLOCK.w*w-.5,v=(z-BLOCK.z)/BLOCK.h*h-.5,i=Math.round(u),j=Math.round(v);return i<0||j<0||i>=w||j>=h?-1:data[j*w+i]}
 return {at,cell,w,h}
}
/** The first thing a line of sight meets. */
export function meet(g,o,d,reach=9000){
 let t=0,step=g.cell*.7;const span=Math.hypot(d[0],d[2])||1e-6,go=Math.min(step/span,6);for(let i=0;i<9000&&t<reach;i++){
  const x=o[0]+d[0]*t,y=o[1]+d[1]*t,z=o[2]+d[2]*t;if(y<-1)return null
  const inn=x>BLOCK.x&&x<BLOCK.x+BLOCK.w&&z>BLOCK.z&&z<BLOCK.z+BLOCK.h
  if(inn){const h=g.at(x,z);if(y<=h){let lo=t-go,hi=t;for(let k=0;k<7;k++){const m=(lo+hi)/2;if(o[1]+d[1]*m<=g.at(o[0]+d[0]*m,o[2]+d[2]*m))hi=m;else lo=m}const X=o[0]+d[0]*hi,Z=o[2]+d[2]*hi;return {x:X,z:Z,y:Math.min(o[1]+d[1]*hi,g.at(X,Z)),t:hi}}}
  t+=Math.max(go,y>345?(y-345)/Math.max(-d[1],1e-3)*.9:0)
 }
 return null
}
/** Is the sun in view from a point? Only the city itself is asked: the hills round it are low and far off. */
export function lit(g,p,sun){
 const s=Math.sin(sun.alt*RAD),c=Math.cos(sun.alt*RAD),dx=Math.sin(sun.az*RAD),dz=-Math.cos(sun.az*RAD),rise=s/Math.max(c,1e-4);if(sun.alt<=0)return false
 for(let r=g.cell*1.6;;r+=g.cell*(r<120?.8:r<600?1.4:2.4)){const y=p.y+rise*r;if(y>345)return true;const x=p.x+dx*r,z=p.z+dz*r;if(x<BLOCK.x||z<BLOCK.z||x>BLOCK.x+BLOCK.w||z>BLOCK.z+BLOCK.h)return true;if(g.at(x,z)>y+.35)return false}
}
/** The hours of sun a point gets between two times: [[from, to], …], to the five minutes. */
export function hours(g,p,from,to,sunAt,step=300){
 const out=[];let open=null;for(let t=from;t<=to;t+=step){const on=lit(g,p,sunAt(t));if(on&&open===null)open=t;if(!on&&open!==null){out.push([open,t]);open=null}}
 if(open!==null)out.push([open,to])
 // a pole's shadow going past is not worth a word
 const joined=[];for(const s of out){const l=joined.at(-1);if(l&&s[0]-l[1]<=step*2)l[1]=s[1];else joined.push([...s])}
 return joined.filter(s=>s[1]-s[0]>step)
}
const inside=(r,x,z)=>{let on=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if(a[1]>z!==b[1]>z&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])on=!on}return on}
/** Which building stands at a spot, if any: the tallest whose outline holds it, or whose wall it is on. */
export function which(list,x,z,y){
 let best=-1,top=-1;for(let i=0;i<list.length;i++){const b=list[i];b.box??=b.levels.reduce((k,l)=>{for(const p of l.ring){k[0]=Math.min(k[0],p[0]);k[1]=Math.min(k[1],p[1]);k[2]=Math.max(k[2],p[0]);k[3]=Math.max(k[3],p[1])}return k},[1e9,1e9,-1e9,-1e9]);const k=b.box;if(x<k[0]-2.5||z<k[1]-2.5||x>k[2]+2.5||z>k[3]+2.5)continue
  let on=false;for(const l of b.levels)if(inside(l.ring,x,z)){on=true;break}
  if(!on)for(const[a,c]of[[2,0],[-2,0],[0,2],[0,-2]]){for(const l of b.levels)if(inside(l.ring,x+a,z+c)){on=true;break}if(on)break}
  if(on&&b.top>top&&b.top>y-6){best=i;top=b.top}}
 return best
}
/** The top of the tree a spot belongs to: uphill from cell to cell until there is no higher one beside it. */
export function crown(g,x,z){
 let h=g.at(x,z);for(let i=0;i<14;i++){let bx=x,bz=z,b=h;for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++){const v=g.at(x+a*g.cell,z+c*g.cell);if(v>b){b=v;bx=x+a*g.cell;bz=z+c*g.cell}}if(b===h)break;h=b;x=bx;z=bz}
 return {x,y:h,z}
}

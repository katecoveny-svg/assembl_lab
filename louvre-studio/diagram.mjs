// Keep the original axonometric drawing for browsers without WebGL 2.
export function diagram(cv,initial){
 const ctx=cv.getContext('2d'),rad=Math.PI/180
 let config=initial,yaw=.65,topView=false
 const render=()=>draw(config.width,config.depth,config.angle*rad,config.sun*rad)
function draw(w,d,a,s){
 const W=cv.clientWidth,H=cv.clientHeight,r=Math.min(devicePixelRatio,2);
 cv.width=W*r;cv.height=H*r;ctx.scale(r,r);ctx.fillStyle='#eee9df';ctx.fillRect(0,0,W,H);
 const C=Math.cos(yaw),S=Math.sin(yaw),E=topView?1.54:.53,U=Math.cos(E),V=Math.sin(E),k=Math.min(W*.83/Math.hypot(w+.7,d+.7),H*.61/(Math.hypot(w+.7,d+.7)*V+2.6*U));
 function project([x,y,z]){return [W/2+k*(x*C-z*S),H*.55+k*((x*S+z*C)*V-(y-1.3)*U)]}
 function poly(pts,color){ctx.beginPath();pts.map(project).forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill()}
 const faces=[],base=[[108,86,65],[222,216,201],[56,60,59]][['Bronze','Chalk','Carbon'].indexOf(config.finish)];
 function box(x,y,z,X,Y,Z,t=0,col=base,shadow=true){
 let p=Array.from({length:8},(_,i)=>{let u=(i&2?1:-1)*Y/2,v=(i&4?1:-1)*Z/2;return [x+(i&1?1:-1)*X/2,y+u*Math.cos(t)-v*Math.sin(t),z+v*Math.cos(t)+u*Math.sin(t)]});
 for(let f of [[0,1,3,2],[4,6,7,5],[0,2,6,4],[1,5,7,3],[0,4,5,1],[2,3,7,6]]){
 let q=f.reverse().map(i=>p[i]),[A,B,D]=q;
 const sub=P=>P.map((v,i)=>v-A[i]),[b,c,e]=sub(B),[h,j,l]=sub(D),nx=c*l-e*j,ny=e*h-b*l,nz=b*j-c*h;
 if(shadow)poly(q.map(([x,y,z])=>[x+y*.6/Math.tan(s),0,z+y*.8/Math.tan(s)]),'#948979');
 if((nx*S+nz*C)*U+ny*V<=0)continue;
 let light=.77+.55*Math.max(0,(ny*Math.sin(s)-(.6*nx+.8*nz)*Math.cos(s))/Math.hypot(nx,ny,nz));
 faces.push([q.reduce((sum,[x,y,z])=>sum+(x*S+z*C)*U+y*V,0),q,'rgb('+col.map(v=>Math.round(v*light)).join(',')+')'])
 }}
 const pad=.34;
 for(let i=0;i<26;i++){let x=-w/2-pad+i*(w+2*pad)/26,X=x+(w+2*pad)/26-.009;poly([[x,0,-d/2-pad],[X,0,-d/2-pad],[X,0,d/2+pad],[x,0,d/2+pad]],['#cdb699','#dcc6aa','#d4bea3'][i%3])}
 for(let sign of [-1,1]){
 for(let side of [-1,1])box(sign*(w-.13)/2,1.19,side*(d-.13)/2,.13,2.38,.13);
 box(0,2.49,sign*(d-.13)/2,w,.22,.13);
 box(sign*(w-.13)/2,2.49,0,.13,.22,d-.26);
 if(config.light)box(0,2.605,sign*(d-.13)/2,w-.3,.012,.035,0,[255,228,159],false)
 }
 let n=Math.ceil((d-.26)/.19),pitch=(d-.26)/n;
 for(let i=0;i<n;i++)box(0,2.5,-d/2+.13+pitch*(i+.5),w-.26,.027,pitch-.003,a);
 faces.sort((a,b)=>a[0]-b[0]).forEach(([,q,c])=>poly(q,c))
}

 let start
 cv.onpointerdown=e=>{start=[e.clientX,yaw];cv.setPointerCapture(e.pointerId)}
 cv.onpointermove=e=>{if(start){yaw=start[1]+(e.clientX-start[0])*.012;render()}}
 cv.onlostpointercapture=()=>{start=null}
 const ro=new ResizeObserver(render);ro.observe(cv);render()
 return {turn(){yaw+=Math.PI/4;render()},top(v){topView=v;render()},reset(){yaw=.65;topView=false;render()},update(next){config=next;render()},dispose(){ro.disconnect()}}
}

// The light, worked out as it goes, for everything on the board.
// The room is an artist's studio, path traced once (studio.py) and kept as one small picture: whatever shines mirrors it, and its window is the
// soft light. The sun comes through that window. Before each frame the board is drawn from the sun, which says what stands in its way and how
// far off, so a shadow is sharp where something touches and soft further out; then from straight above, as the light that leaves it and how high
// it is, so any place can ask how much sky it sees and what its neighbours throw at it. What the clear things do to the light is traced through
// them, ray by ray, and lands on the board as it would.
import * as T from 'three/webgpu'
import {Fn,Loop,uniformArray,vec2,vec3,vec4,float,uniform,texture,textureBicubicLevel,max,min,mix,smoothstep,step,dot,normalize,length,abs,pow,exp2,log2,clamp,reflect,select,sqrt,sin,cos,atan,asin,uv,screenCoordinate,interleavedGradientNoise} from 'three/tsl'
import {U,TAU,at} from './kit.js'
export const SPAN=uniform(new T.Vector2(5.6,4.6)),PI=Math.PI
const LOG=Math.log2(1+12.5*64)

/** The studio, with its softer copies as the smaller sizes of the same picture. */
export async function studio(low){
 const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(new Error('The studio did not load'));im.src=new URL('./img/studio.webp?v=1',import.meta.url).href})
 const W=im.naturalWidth,c=document.createElement('canvas');c.width=W;c.height=im.naturalHeight;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0)
 const maps=[];let x=0;for(let k=0,w=W,h=W/2;h>=6;k++,w/=2,h/=2){const d=k?g.getImageData(x,W/2,w,h):g.getImageData(0,0,w,h);if(k)x+=w;if(k||!low)maps.push({data:new Uint8Array(d.data.buffer),width:w,height:h})}
 const t=new T.DataTexture(maps[0].data,maps[0].width,maps[0].height,T.RGBAFormat);t.mipmaps=maps;t.generateMipmaps=false;t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;t.first=low?1:0
 // how much light falls on a surface facing any way: the whole room summed into nine smooth terms, so that nothing jumps
 {const m=maps.find(m=>m.width<=96),q=Array.from({length:9},()=>new T.Vector3);for(let y=0;y<m.height;y++){const el=(.5-(y+.5)/m.height)*PI,w=Math.cos(el)*(PI/m.height)*(TAU/m.width);for(let x=0;x<m.width;x++){const az=((x+.5)/m.width-.5)*TAU,X=Math.cos(el)*Math.sin(az),Y=Math.sin(el),Z=-Math.cos(el)*Math.cos(az),i=(y*m.width+x)*4,k=Y<-.02?0:w,l=[0,1,2].map(j=>(2**(m.data[i+j]/255*LOG)-1)/64*k),B=[.282095*PI,.488603*Y*2.094395,.488603*Z*2.094395,.488603*X*2.094395,1.092548*X*Y*.785398,1.092548*Y*Z*.785398,.315392*(3*Y*Y-1)*.785398,1.092548*X*Z*.785398,.546274*(X*X-Z*Z)*.785398];B.forEach((b,n)=>{q[n].x+=l[0]*b;q[n].y+=l[1]*b;q[n].z+=l[2]*b})}}t.sum=q}
 return t
}

/** Nīkau fronds outside the window, as they cut the light: white where it gets through. */
function fronds(){
 const n=1024,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,n,n);g.fillStyle='#000';let s=11;const R=()=>(s=s*16807%2147483647)/2147483647
 const blade=(x,y,a,l,w,sag)=>{const X=x+Math.cos(a)*l*.5,Y=y+Math.sin(a)*l*.5,ex=x+Math.cos(a+sag)*l,ey=y+Math.sin(a+sag)*l,nx=-Math.sin(a)*w/2,ny=Math.cos(a)*w/2;g.beginPath();g.moveTo(x-nx*.5,y-ny*.5);g.quadraticCurveTo(X-nx*1.6,Y-ny*1.6,ex,ey);g.quadraticCurveTo(X+nx*1.6,Y+ny*1.6,x+nx*.5,y+ny*.5);g.fill()}
 const frond=(x,y,a,long,wide,bow)=>{const N=15,P=[];for(let i=0;i<=N*4;i++){P.push([x,y,a]);x+=Math.cos(a)*long/N/4;y+=Math.sin(a)*long/N/4;a+=bow*(.4+i/N/2)/N/2}
  for(let i=1;i<P.length;i++){g.lineWidth=11*(1-i/P.length)+3;g.beginPath();g.moveTo(P[i-1][0],P[i-1][1]);g.lineTo(P[i][0],P[i][1]);g.stroke()}
  for(let i=1;i<=N;i++){const[X,Y,Q]=P[i*4],u=i/N,l=wide*Math.sin(Math.PI*(.20+.74*u))**.6*(.84+R()*.30);for(const k of[-1,1])blade(X,Y,Q+k*(.98-.56*u)+(R()-.5)*.14,l,26-10*u,k*-.24+(R()-.5)*.10)}}
 ;[[1000,60,2.42,600,250,-.36],[60,960,-.66,470,215,.38]].forEach((f,i)=>{s=11+i*7;frond(...f)})
 const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;return t
}

export function light(renderer,low,room){
 const rt=(n,o={})=>new T.RenderTarget(n,n,{type:T.HalfFloatType,format:T.RGBAFormat,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,samples:0,...o}),mips={generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}
 const N1=low?1024:2048,N2=low?448:1024,N3=low?512:1024,N4=low?192:448,shadow=rt(N1),shades=rt(N2,mips),bare=rt(N2,mips),rays=rt(N3,{...mips,depthBuffer:false}),soft=rt(N4,{depthBuffer:false}),leaves=fronds()
 const scenes={cast:new T.Scene,tops:new T.Scene,board:new T.Scene,rays:new T.Scene},over=new T.OrthographicCamera(-1,1,1,-1,.1,20),from=new T.OrthographicCamera(-1,1,1,-1,.1,30);over.position.set(0,10,0);over.rotation.set(-PI/2,0,0)
 const texel=SPAN.x.div(N2),uvOf=p=>vec2(p.x.div(SPAN.x).add(.5),p.y.div(SPAN.y).add(.5))
 /** Straight down at p (world x and z): the light leaving whatever is on top there, and how high it is. K with everything, B the board alone. */
 const K=(p,l)=>texture(shades.texture,uvOf(p)).level(l),B=(p,l=0)=>texture(bare.texture,uvOf(p)).level(l)
 const dither=()=>interleavedGradientNoise(screenCoordinate.xy.add(U.tick.mul(5.588238)))

 // ---- the room, by direction. Rougher things see it softer
 const soften=r=>pow(r,.56).mul(7).sub(room.first).max(0)
 const sky=(d,l)=>exp2(texture(room,vec2(atan(d.x,d.z.negate()).div(TAU).add(.5).sub(U.turn),float(.5).sub(asin(clamp(d.y,-1,1)).div(PI)))).level(l).rgb.mul(LOG)).sub(1).div(64).mul(U.sky)
 // (the window is two metres off, not at the end of the world, so it slides a little across the board)
 const outside=(P,R,r)=>sky(normalize(R.add(P.mul(vec3(.045,.03,.045)))),soften(r))
 /** All the light a surface facing N would get if nothing stood round it. */
 const sum=uniformArray(room.sum),open=Fn(([N])=>{const a=U.turn.mul(TAU),c=cos(a),s=sin(a),X=N.x.mul(c).add(N.z.mul(s)).toVar(),Z=N.z.mul(c).sub(N.x.mul(s)).toVar(),Y=N.y.toVar(),q=i=>sum.element(i);return q(0).mul(.282095).add(q(1).mul(Y.mul(.488603))).add(q(2).mul(Z.mul(.488603))).add(q(3).mul(X.mul(.488603))).add(q(4).mul(X.mul(Y).mul(1.092548))).add(q(5).mul(Y.mul(Z).mul(1.092548))).add(q(6).mul(Y.mul(Y).mul(3).sub(1).mul(.315392))).add(q(7).mul(X.mul(Z).mul(1.092548))).add(q(8).mul(X.mul(X).sub(Z.mul(Z)).mul(.546274))).max(.02).mul(U.sky)})

 // ---- the sun: how much of it can be seen from here
 const SOFT=.050,sx=uniform(new T.Vector3(1,0,0)),sy=uniform(new T.Vector3(0,1,0)),box=uniform(new T.Vector4(-3,3,6,6)),stop=q=>texture(shadow.texture,vec2(q.x.sub(box.x).div(box.z),box.y.sub(q.y).div(box.w))).level(0).r
 const sunny=Fn(([P,N])=>{
  const X=P.add(N.mul(.007)).toVar(),c=vec2(dot(X,sx),dot(X,sy)).toVar(),a=dither().mul(TAU).toVar(),far=float(0).toVar(),many=float(0).toVar(),n1=low?5:9,n2=low?7:16
  Loop(n1,({i})=>{const r=sqrt(float(i).add(.5).div(n1)).mul(SOFT*.75),t=float(i).mul(2.39996).add(a),h=stop(c.add(vec2(cos(t),sin(t)).mul(r))).sub(X.y).toVar(),on=step(.010,h).toVar();far.addAssign(h.mul(on));many.addAssign(on)})
  const wide=clamp(far.div(many.max(1)).div(U.sun.y).mul(SOFT),.004,SOFT).toVar(),sum=float(0).toVar()
  Loop(n2,({i})=>{const r=sqrt(float(i).add(.5).div(n2)).mul(wide),t=float(i).mul(2.39996).add(a);sum.addAssign(float(1).sub(smoothstep(.003,.014,stop(c.add(vec2(cos(t),sin(t)).mul(r))).sub(X.y))))})
  return select(many.lessThan(.5),float(1),sum.div(n2))
 })
 /** The same from the corner of a shape, where nothing is known of the screen: five looks. `past` ignores whatever is only this much higher. */
 const quick=(P,past=.02)=>{const c=vec2(dot(P,sx),dot(P,sy)).toVar(),k=SOFT*.45;let n=float(0);for(const[x,y]of[[0,0],[k,k*.4],[-k*.4,k],[-k,-k*.4],[k*.4,-k]])n=n.add(step(past,stop(c.add(vec2(x,y))).sub(P.y)));return float(1).sub(n.div(5))}
 // the nīkau between here and the sun: soft, since it is a good way off
 const under=P=>P.xz.sub(U.sun.xz.div(max(U.sun.y,.2)).mul(P.y))
 const leaf=P=>{const q=under(P).div(U.slab).mul(.5).toVar(),v=vec2(q.x.mul(.62).add(.5).add(U.sway.mul(.0032)),q.y.mul(.62).add(.5).add(U.sway.mul(.0021))).toVar(),in_=smoothstep(.5,.42,max(abs(v.x.sub(.5)),abs(v.y.sub(.5))));return mix(float(1),textureBicubicLevel(texture(leaves,v),float(low?1.8:1.4)).r,in_.mul(.40))}
 /** Sunlight that has been through something clear, where it lands. */
 const thrown=(P,l=low?.5:1.2)=>texture(rays.texture,uvOf(under(P))).level(l).rgb
 const beam=P=>U.beam.mul(leaf(P))

 // ---- the two lamps, once the day is out: light falling away from each
 const lamps=(P,N)=>{const one=(c,k,a)=>{const v=c.sub(P).toVar(),d2=dot(v,v).toVar();return max(dot(N,v.div(d2.sqrt().max(.001))).mul(.62).add(.38),0).mul(k).div(d2.add(a))};return U.jelly.mul(one(vec3(at.jelly.x,.42,at.jelly.y),1.0,.42)).add(U.bead.mul(one(vec3(U.beadAt.x,.10,U.beadAt.z),.16,.05)))}
 // ---- how much sky, and what the neighbours throw: a look round, at the tops of things near and far
 const look=(WAYS,FAR)=>Fn(([P,N,turn])=>{
  const E=vec3(0).toVar(),base=P.xz.add(N.xz.mul(.016)).toVar()
  Loop(WAYS,({i})=>{
   const a=float(i).add(turn).mul(TAU/WAYS).toVar(),d=vec2(cos(a),sin(a)).toVar(),face=dot(N.xz,d).toVar(),hor=float(0).toVar(),near=vec3(0).toVar(),first=vec3(0).toVar()
   FAR.forEach((r,j)=>{const m=K(base.add(d.mul(r)),log2(float(r*.5).div(texel)).max(0)).toVar(),rise=m.a.sub(P.y).sub(.004).div(r).toVar(),s=clamp(rise.div(rise.mul(rise).add(1).sqrt()),0,1).toVar(),more=max(s.sub(hor),0).toVar();near.addAssign(m.rgb.mul(more).mul(max(face.mul(.8).add(N.y.mul(hor.add(s)).mul(.5)),0)));hor.assign(max(hor,s));if(j===2)first.assign(m.rgb)})
   const up=s=>{const c=float(1).sub(s.mul(s)).max(0).sqrt().toVar();return sky(vec3(d.x.mul(c),s,d.y.mul(c)),float(5-room.first)).mul(max(face.mul(c).add(N.y.mul(s)),0))}
   near.addAssign(up(mix(hor,float(1),.22)).add(up(mix(hor,float(1),.72))).mul(float(1).sub(hor)).mul(.5));near.addAssign(first.mul(max(face.mul(.785).sub(N.y.mul(.5)),0)));E.addAssign(near)
  })
  return E.mul(TAU/WAYS).add(lamps(P,N))
 })
 const around=look(low?5:8,low?[.05,.16,.5]:[.03,.08,.18,.38,.8]),wideLook=look(low?10:20,low?[.04,.12,.34,.8]:[.018,.045,.10,.20,.40,.80])
 const see=(P,N)=>around(P,N,dither())

 // ---- what is seen in something shiny: the room above, the board below, and whatever stands in the way
 const mirror=Fn(([P,R,rough])=>{
  const flat=max(length(R.xz),.02).toVar(),way=R.xz.div(flat).toVar(),rise=R.y.div(flat).toVar(),hit=float(0).toVar(),seen=vec3(0).toVar()
  for(const r of low?[.08,.2,.45,.9]:[.03,.07,.13,.22,.35,.55,.85]){const m=K(P.xz.add(way.mul(r)),log2(float(r*.10).add(rough.mul(r)).div(texel)).max(0)).toVar(),in_=smoothstep(-.02,.02,m.a.sub(P.y.add(rise.mul(r)))).mul(smoothstep(.02,.06,m.a)).mul(float(1).sub(hit)).toVar();seen.addAssign(m.rgb.mul(in_));hit.addAssign(in_)}
  const t=max(P.y,.012).div(max(R.y.negate(),.03)).min(2.2).toVar(),low_=K(P.xz.add(R.xz.mul(t)),log2(t.mul(rough.add(.02)).div(texel)).clamp(0,6)).rgb,c=mix(outside(P,vec3(R.x,max(R.y,0),R.z),rough),low_,smoothstep(.015,-.015,R.y))
  return c.mul(float(1).sub(hit)).add(seen)
 })
 /** The sun itself in a surface this rough (it is a disc, so never quite a point). */
 const glint=(N,V,r)=>{const S=U.sun,h=normalize(V.add(S)).toVar(),a=r.mul(r).add(.022).toVar(),n=max(dot(N,h),0),d=n.mul(n).mul(a.mul(a).sub(1)).add(1).toVar(),l=max(dot(S,h),0);return a.mul(a).div(d.mul(d).mul(PI*4)).div(max(l.mul(l),.1).mul(r.add(.5))).mul(max(dot(N,S),0))}
 const fresnel=(N,V,f0=.04)=>float(f0).add(pow(float(1).sub(clamp(dot(N,V),0,1)),5).mul(1-f0))
 // how much of the room a rough surface gives back, all told
 const share=(f0,r,nv)=>{const x=r.negate().add(1).toVar(),a=min(x.mul(x),exp2(nv.mul(-9.28))).mul(x).add(r.mul(-.0275).add(.0425)).toVar();return f0.mul(a.mul(-1.04).add(r.mul(-.572)).add(1.04)).add(a.mul(1.04).add(r.mul(.022)).sub(.04).max(0))}
 /** Light off one surface. colour, how rough, how much of a metal, a clear coat over it, light of its own; `ao` darkens what the maps are too coarse to see. */
 const lit=({P,N,V,colour,rough=float(.5),metal=float(0),coat=null,coatN=null,glow=null,ao=float(1),spec=1,mirrored=null})=>{
  const b=beam(P).mul(sunny(P,N)).mul(ao.mul(.4).add(.6)).add(thrown(P).mul(U.beam)).toVar(),E=see(P,N).mul(ao).toVar(),nv=clamp(dot(N,V),.02,1).toVar(),nl=max(dot(N,U.sun),0).toVar(),f0=mix(vec3(.04*spec),colour,metal).toVar(),R=reflect(V.negate(),N).toVar(),so=clamp(ao.mul(ao).mul(.8).add(.2),0,1)
  const c=colour.mul(float(1).sub(metal)).mul(b.mul(nl).add(E)).div(PI).add((mirrored??mirror(P,R,rough)).mul(share(f0,rough,nv)).mul(so)).add(b.mul(glint(N,V,rough)).mul(f0)).toVar();if(glow)c.addAssign(glow)
  if(coat){const n=coatN??N,f=fresnel(n,V).mul(coat).toVar(),r=reflect(V.negate(),n);c.assign(c.mul(float(1).sub(f)).add(mirror(P,r,float(.03)).mul(f).mul(so)).add(b.mul(glint(n,V,float(.05))).mul(f)))}
  return c
 }
 /** The same, roughly, for the picture from above. */
 const plain=(P,N,colour,glow=null)=>{const c=colour.mul(beam(P).mul(sunny(P,N)).mul(max(dot(N,U.sun),0)).add(open(N).mul(.8)).add(lamps(P,N))).div(PI).toVar();if(glow)c.addAssign(glow);return c}

 // ---- what falls on the board, worked out once a frame from above, and read from there
 const quad=new T.QuadMesh,mSoft=new T.NodeMaterial;mSoft.depthTest=mSoft.depthWrite=false
 mSoft.fragmentNode=Fn(()=>{const u=uv(),p=vec2(u.x.sub(.5).mul(SPAN.x),u.y.sub(.5).mul(SPAN.y)).toVar(),h=B(p,1).a;const up=vec3(0,1,0),none=vec3(0).toVar(),n=low?10:20;Loop(n,({i})=>{const a=float(i).add(.5).mul(TAU/n).toVar();for(const s of[.22,.72]){const c=Math.sqrt(1-s*s);none.addAssign(sky(vec3(cos(a).mul(c),s,sin(a).mul(c)),float(5-room.first)).mul(s*.5*TAU/n))}});const P=vec3(p.x,h,p.y).toVar(),l=lamps(P,up);return vec4(wideLook(P,up,float(.5)).sub(l).mul(open(up).div(none)).add(l),1)})()
 /** The sky and the neighbours at p on the board, for a surface that faces up; and past the edge of the picture, open sky. */
 const shed=P=>{const u=uvOf(P.xz).toVar(),in_=smoothstep(0,.03,min(min(u.x,float(1).sub(u.x)),min(u.y,float(1).sub(u.y))));return mix(open(vec3(0,1,0)).add(lamps(P,vec3(0,1,0))),texture(soft.texture,u).level(0).rgb,in_)}

 const black=new T.Color(0,0,0),was=new T.Color,v=new T.Vector3,S=new T.Vector3,e1=new T.Vector3,e2=new T.Vector3
 const aim=()=>{from.position.copy(S).multiplyScalar(12);from.up.set(0,1,0);from.lookAt(0,0,0);from.updateMatrixWorld();e1.setFromMatrixColumn(from.matrixWorld,0);e2.setFromMatrixColumn(from.matrixWorld,1);let a=9,b=-9,c=9,d=-9;const w=U.slab.value.x+.16,h=U.slab.value.y+.16;for(const x of[-w,w])for(const z of[-h,h])for(const y of[-.30,.62]){v.set(x,y,z);const p=v.dot(e1),q=v.dot(e2);a=Math.min(a,p);b=Math.max(b,p);c=Math.min(c,q);d=Math.max(d,q)}from.left=a;from.right=b;from.bottom=c;from.top=d;from.updateProjectionMatrix();sx.value.copy(e1);sy.value.copy(e2);box.value.set(a,d,b-a,d-c)}
 return {scenes,rt:{shadow,shades,bare,rays,soft},K,B,sky,outside,open,sunny,quick,leaf,beam,thrown,around:see,shed,mirror,glint,fresnel,share,lit,plain,lamps,dither,texel,uvOf,low,SOFT,sx,sy,rayTexel:vec2(SPAN.x.div(N3),SPAN.y.div(N3)),
  span(w,d){SPAN.value.set(w,d);over.left=-w/2;over.right=w/2;over.top=d/2;over.bottom=-d/2;over.updateProjectionMatrix();over.updateMatrixWorld()},
  /** Everything the frame will ask for. `lean` moves the sun about inside its own disc, so that frames gathered together give the shadow of a disc. */
  draw(lean=null){
   const real=S.copy(U.sun.value).clone();if(lean){e1.set(0,1,0).cross(S).normalize();e2.copy(S).cross(e1);S.addScaledVector(e1,lean[0]*SOFT*.5).addScaledVector(e2,lean[1]*SOFT*.5).normalize()}U.sun.value.copy(S);aim()
   renderer.getClearColor(was);const a=renderer.getClearAlpha(),go=(to,scene,cam)=>{renderer.setRenderTarget(to);renderer.render(scene,cam)}
   renderer.setClearColor(black,0);go(shadow,scenes.cast,from);go(rays,scenes.rays,over);quad.material=mSoft;renderer.setRenderTarget(soft);quad.render(renderer);go(bare,scenes.board,over);go(shades,scenes.tops,over)
   renderer.setRenderTarget(null);renderer.setClearColor(was,a);U.sun.value.copy(real)},
  over,dispose(){for(const t of[shadow,shades,bare,rays,soft,leaves,room])t.dispose()}}
}

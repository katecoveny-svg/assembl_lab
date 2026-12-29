// The light, worked out as it goes, for everything on the board. The whole board is drawn twice from straight above before each frame: once as
// heights, once as the light leaving it. From those two pictures any point can ask three things: is the sun in view from here, how much sky is
// there, and what is being thrown at me by whatever stands beside me. So a red jelly reddens the plaster next to it, shadows are sharp where
// something touches and soft further off, and at night the things that glow light the rest. The sun comes through a window with a nīkau outside.
import * as T from 'three/webgpu'
import {Fn,Loop,vec2,vec3,vec4,float,uniform,texture,max,min,mix,smoothstep,dot,normalize,length,abs,pow,exp,log2,clamp,reflect,select,int,step,screenCoordinate,fract,uv} from 'three/tsl'
import {U,TAU,at,RED,GREEN,capsule,GROOVE,board} from './kit.js'
export const SPAN=uniform(new T.Vector2(5.2,4.2))
const uvOf=p=>vec2(p.x.div(SPAN.x).add(.5),p.y.div(SPAN.y).add(.5))

/** Nīkau fronds, drawn as they cut the light outside the window: white where it gets through. Long blades, each its own, in two ranks. */
function fronds(){
 const n=1024,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,n,n);g.fillStyle='#000';let s=11;const R=()=>(s=s*16807%2147483647)/2147483647
 const blade=(x,y,a,l,w,sag)=>{const X=x+Math.cos(a)*l*.5,Y=y+Math.sin(a)*l*.5,ex=x+Math.cos(a+sag)*l,ey=y+Math.sin(a+sag)*l,nx=-Math.sin(a)*w/2,ny=Math.cos(a)*w/2;g.beginPath();g.moveTo(x-nx*.5,y-ny*.5);g.quadraticCurveTo(X-nx*1.6,Y-ny*1.6,ex,ey);g.quadraticCurveTo(X+nx*1.6,Y+ny*1.6,x+nx*.5,y+ny*.5);g.fill()}
 const frond=(x,y,a,long,wide,bow)=>{const N=26,P=[];for(let i=0;i<=N*2;i++){P.push([x,y,a]);x+=Math.cos(a)*long/N/2;y+=Math.sin(a)*long/N/2;a+=bow*(.4+i/N)/N}
  for(let i=1;i<P.length;i++){g.lineWidth=11*(1-i/P.length)+2.5;g.beginPath();g.moveTo(P[i-1][0],P[i-1][1]);g.lineTo(P[i][0],P[i][1]);g.stroke()}
  for(let i=5;i<=N;i++){const[X,Y,Q]=P[i*2],u=i/N,l=wide*Math.sin(Math.PI*(.16+.80*u))**.6*(.9+R()*.2);for(const k of[-1,1])blade(X,Y,Q+k*(1.02-.55*u)+(R()-.5)*.09,l,13-5*u,k*-.16+(R()-.5)*.05)}}
 // (drawn over the edges and round again, so that the picture repeats without a join)
 ;[[-90,90,.34,700,270,.30],[1120,420,2.66,560,225,-.26],[930,960,3.42,640,240,-.30]].forEach((f,i)=>{for(const X of[-n,0,n])for(const Y of[-n,0,n]){s=11+i*7;g.setTransform(1,0,0,1,X,Y);frond(...f)}})
 const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;return t
}

export function light(renderer,low){
 const N1=low?640:1024,N2=low?256:512,rt=n=>new T.RenderTarget(n,n,{type:T.HalfFloatType,format:T.RGBAFormat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,samples:0}),heights=rt(N1),colours=rt(N2),leaves=fronds()
 const over=new T.OrthographicCamera(-1,1,1,-1,.1,20);over.position.set(0,10,0);over.rotation.set(-Math.PI/2,0,0)
 const tops=new T.Scene,shades=new T.Scene
 // heights: r, the top of whatever is there; g, the top of what light cannot get through
 const texel=SPAN.x.div(N1),texel2=SPAN.x.div(N2),flip=renderer.backend.isWebGPUBackend?1:-1,place=p=>{const u=uvOf(p);return u}
 const H=(p,l)=>texture(heights.texture,place(p)).level(l),K=(p,l)=>texture(colours.texture,place(p)).level(l)

 // ---- the sky outside, by direction, blurred for how rough a thing is. All of it is worked out, so a reflection is as sharp as it needs to be
 const wall=vec3(-.36,.79,-.50).normalize(),wx=vec3(.811,0,-.584).normalize(),wy=wall.cross(wx)
 const panes=Fn(([d,rough])=>{const f=dot(d,wall).toVar(),a=dot(d,wx).div(max(f,.02)).toVar(),b=dot(d,wy).div(max(f,.02)).toVar(),e=rough.mul(rough).mul(1.5).add(rough.mul(.26)).add(.012).toVar()
  const bar=(x,h)=>smoothstep(e.negate(),e,h.sub(abs(x))),thin=exp(rough.mul(-9)),slot=(x,h)=>float(1).sub(smoothstep(h,e.mul(.5).add(h),abs(x))).mul(thin)
  const leaf=texture(leaves,vec2(a.mul(.42).add(U.sway.mul(.010)).add(.5),b.mul(-.42).add(.42).add(U.sway.mul(.006)))).level(rough.mul(9).add(2)).r
  return bar(a,float(.62)).mul(bar(b,float(.74))).mul(float(1).sub(max(slot(a,.02),slot(b.sub(.14),.016)))).mul(mix(leaf.mul(.34).add(.66),float(.85),smoothstep(.04,.07,rough))).mul(smoothstep(.02,.2,f)).div(e.mul(e).mul(1.4).add(1))})
 // a pale room with one big window: brighter towards it, and dim behind whoever is looking, which is what gives metal its darks
 const sky=(d,rough=float(0))=>{const to=dot(d,wall),spread=rough.mul(.55).add(.25),room=smoothstep(spread.negate().sub(.15),spread.add(.72),to),skirt=mix(smoothstep(-.02,.46,d.y).mul(.80).add(.20),float(1),rough),day=mix(vec3(.085,.075,.080),vec3(.98,.98,1.0),room).mul(skirt),night=mix(vec3(.012,.008,.010),vec3(.050,.037,.044),room)
  return mix(night,day,U.day).add(mix(vec3(.34,.25,.27),vec3(5.2,4.9,4.5),U.day).mul(panes(d,rough)))}

 // ---- is the sun in view: a cone followed towards it over the heights, widening as it goes. What is clear stains the light instead of stopping it
 const SPREAD=.068
 const dither=()=>fract(fract(dot(screenCoordinate.xy,vec2(.06711056,.00583715))).mul(52.9829189)),walk=steps=>Fn(([P,N,shift])=>{
  const s=U.sun,flat=max(length(s.xz),.08).toVar(),up=s.y.div(flat).toVar(),way=s.xz.div(flat).toVar(),q0=P.xz.add(N.xz.mul(.012)).toVar(),y0=P.y.add(.007).add(max(N.y,0).mul(.004)).add(max(N.y,0).oneMinus().mul(.030)).toVar(),reach=float(.60).div(max(up,.42)).toVar(),open=float(1).toVar(),red=float(0).toVar(),green=float(0).toVar(),film=float(0).toVar(),last=float(0).toVar(),stretch=up.mul(up).add(1).sqrt().toVar()
  Loop(steps,({i})=>{const f=float(i).add(shift).div(steps),t=f.mul(f).mul(reach).toVar(),w=t.mul(SPREAD).add(.0045),q=q0.add(way.mul(t)).toVar(),y=y0.add(up.mul(t)).toVar(),m=H(q,log2(w.div(texel)).max(0)).toVar()
   open.assign(min(open,smoothstep(w.negate(),w,y.sub(m.g))))
   const in_=smoothstep(-.012,.012,m.r.sub(y)).mul(smoothstep(.02,.05,m.r.sub(m.g))).mul(t.sub(last)).mul(stretch).toVar(),J=step(length(q.sub(at.jelly)),1.25),B=step(length(q.sub(at.bead)),.62);red.addAssign(in_.mul(J));green.addAssign(in_.mul(B));film.addAssign(in_.mul(float(1).sub(max(J,B))));last.assign(t)})
  const r=red.toVar(),g=green.toVar(),stain=exp(RED.mul(r).mul(-1)).mul(smoothstep(.0,.62,r).mul(1.25).add(mix(float(1),float(.72),smoothstep(0,.06,r)))).mul(exp(GREEN.mul(g).mul(-.8))).mul(mix(mix(float(1),float(.42),smoothstep(0,.03,g)),float(3.6),smoothstep(.16,.25,g))).mul(float(1).sub(smoothstep(0,.05,film).mul(.16)))
  return stain.mul(open).mul(smoothstep(-.02,.10,dot(N,s)))
 })
 const toSun=walk(low?16:30),toSunWell=walk(low?22:34)
 // (each point starts its walk a little differently, so that the strides never show as steps in an edge)
 const sunAt=(P,N,corner=false)=>toSun(P,N,corner?float(.6):dither().mul(.9).add(.15))
 // the nīkau between here and the sun: soft, since it is a long way off, and moving a little
 const leaf=P=>{const s=U.sun,q=P.xz.add(s.xz.div(max(s.y,.2)).mul(P.y.negate())).mul(.205).add(s.xz.mul(1.1));return texture(leaves,q.add(vec2(U.sway.mul(.012),U.sway.mul(.008))).add(vec2(.18,.12))).level(low?2.4:3.0).r.mul(.50).add(.50)}

 // ---- the two lamps, once the day is out: light falling away from each
 const lamps=(P,N)=>{const one=(c,k,a)=>{const v=c.sub(P).toVar(),d2=dot(v,v).toVar();return max(dot(N,v.div(d2.sqrt().max(.001))).mul(.62).add(.38),0).mul(k).div(d2.add(a))};return U.jelly.mul(one(vec3(at.jelly.x,.42,at.jelly.y),.34,.42)).add(U.bead.mul(one(vec3(at.bead.x,.16,at.bead.y),.050,.05)))}
 // ---- how much sky, and what the neighbours throw: a look round, in eight directions, at the tops of things near and far
 const WAYS=low?6:8,FAR=low?[.07,.22,.6]:[.045,.12,.28,.62]
 const around=Fn(([P,N])=>{
  const E=vec3(0).toVar(),y=P.y.add(max(N.y,0).mul(.004)).toVar(),base=P.xz.add(N.xz.mul(.02)).toVar()
  for(let k=0;k<WAYS;k++){
   const a=(k+.35)/WAYS*TAU,d=vec2(Math.cos(a),Math.sin(a)),face=dot(N.xz,d).toVar(),hor=float(0).toVar(),near=vec3(0).toVar()
   FAR.forEach((r,j)=>{const m=K(base.add(d.mul(r)),log2(float(r*.62).div(texel2)).max(0)).toVar(),rise=m.a.sub(y).div(r).toVar(),s=clamp(rise.div(rise.mul(rise).add(1).sqrt()),0,1).toVar(),more=max(s.sub(hor),0);near.addAssign(m.rgb.mul(more));hor.assign(max(hor,s));if(j===1)near.addAssign(m.rgb.mul(max(face,0)).mul(.42))})
   const mid=hor.mul(.5).add(.5).toVar(),flat=float(1).sub(mid.mul(mid)).max(0).sqrt(),up=vec3(flat.mul(d.x),mid,flat.mul(d.y)).toVar(),w=max(dot(N,up).mul(.82).add(.18),0)
   E.addAssign(sky(up,float(1)).mul(float(1).sub(hor.mul(hor))).mul(w));E.addAssign(near.mul(max(face.mul(.6).add(.75),0)).mul(float(1).sub(U.day).mul(.8).add(1)))
  }
  return E.div(WAYS).mul(1.16).add(lamps(P,N))
 })
 // ---- what is seen in something shiny: the sky above, the board below, and whatever stands in the way
 const mirror=Fn(([P,R,rough])=>{
  const t=select(R.y.lessThan(-.02),max(P.y.add(.02),.004).div(max(R.y.negate(),.02)),float(0)).toVar(),lod=rough.mul(7).add(log2(t.mul(rough).mul(2).add(texel2).div(texel2)).max(0)),floor_=K(P.xz.add(R.xz.mul(min(t,2.4))),lod.min(6)).rgb
  const c=mix(sky(vec3(R.x,max(R.y,.02),R.z).normalize(),rough),floor_,smoothstep(.03,-.05,R.y)).toVar(),hit=float(0).toVar(),seen=vec3(0).toVar(),flat=max(length(R.xz),.001).toVar(),rise=R.y.div(flat).toVar(),way=R.xz.div(flat).toVar()
  for(const r of low?[.10,.26,.55]:[.07,.14,.24,.40,.64]){const m=K(P.xz.add(way.mul(r)),log2(float(r*.16).add(rough.mul(r*.8)).div(texel2)).max(0)).toVar(),in_=smoothstep(-.03,.03,m.a.sub(P.y.add(rise.mul(r)))).mul(float(1).sub(hit)).mul(smoothstep(.015,.05,m.a)).mul(smoothstep(.93,.70,R.y)).toVar();seen.addAssign(m.rgb.mul(in_));hit.addAssign(in_)}
  return c.mul(float(1).sub(hit)).add(seen)
 })
 const beam=P=>U.beam.mul(leaf(P)),ggx=(N,V,L,r)=>{const h=normalize(V.add(L)).toVar(),a=r.mul(r).max(.0016).toVar(),d=max(dot(N,h),0),k=d.mul(d).mul(a.mul(a).sub(1)).add(1).toVar(),lh=dot(L,h);return a.mul(a).div(k.mul(k).mul(3.14159)).mul(.25).div(max(lh.mul(lh),.1).mul(r.mul(4).add(2)).mul(.25))}
 const fresnel=(N,V,f0=.04)=>float(f0).add(pow(float(1).sub(max(dot(N,V),0)),5).mul(1-f0))
 /** Light off one surface. colour, how rough, how much of a metal, a clear coat over it, light of its own; `ao` darkens what the maps are too coarse to see. */
 const lit=({P,N,V,colour,rough=float(.5),metal=float(0),coat=null,glow=null,ao=float(1),spec=1,soft=0})=>{
  const sun=sunAt(P,N).mul(ao.mul(.5).add(.5)).toVar(),b=beam(P).mul(sun).toVar(),E=around(P,N).mul(ao).toVar(),nv=max(dot(N,V),.03).toVar(),nl=max(dot(N,U.sun),0).toVar(),f0=mix(vec3(.04*spec),colour,metal).toVar(),F=f0.add(max(vec3(float(1).sub(rough)),f0).sub(f0).mul(pow(float(1).sub(nv),5))).toVar(),R=reflect(V.negate(),N).toVar()
  const c=colour.mul(float(1).sub(metal)).mul(b.mul(soft?nl.add(soft).div(1+soft):nl).add(E)).add(mirror(P,R,rough).mul(F).mul(ao.mul(.7).add(.3))).add(b.mul(ggx(N,V,U.sun,rough.max(.09))).mul(F).mul(nl).mul(3)).toVar();if(glow)c.addAssign(glow)
  if(coat){const f=fresnel(N,V).mul(coat).toVar();c.assign(c.mul(float(1).sub(f)).add(mirror(P,R,float(.035)).mul(f)).add(b.mul(ggx(N,V,U.sun,float(.09))).mul(f).mul(2.2)))}
  return c
 }
 /** The same, roughly, for the picture from above. */
 const thrown=(P,N,colour,glow=null)=>{const c=colour.mul(beam(P).mul(sunAt(P,N)).mul(max(dot(N,U.sun),0)).add(sky(vec3(0,1,0),float(1)).mul(.72)).add(lamps(P,N))).toVar();if(glow)c.addAssign(glow);return c}
 // The board fills most of the picture and is seen from above, so what falls on it is worked out once a frame from above, and read from there.
 const flatRT=n=>new T.RenderTarget(n,n,{type:T.HalfFloatType,format:T.RGBAFormat,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false}),N3=low?512:900,N4=low?192:320,sunny=flatRT(N3),soft=flatRT(N4),quad=new T.QuadMesh
 const sheet=f=>{const m=new T.NodeMaterial;m.depthTest=m.depthWrite=false;m.fragmentNode=Fn(()=>{const u=uv(),p=vec2(u.x.sub(.5).mul(SPAN.x),u.y.sub(.5).mul(SPAN.y)).toVar(),h=board(p),e=.004,N=normalize(vec3(board(p.sub(vec2(e,0))).sub(board(p.add(vec2(e,0)))),2*e,board(p.sub(vec2(0,e))).sub(board(p.add(vec2(0,e)))))).toVar();return f(vec3(p.x,h,p.y).toVar(),N)})();return m}
 const mSun=sheet((P,N)=>vec4(toSunWell(P,N,float(.6)),N.x)),mSky=sheet((P,N)=>vec4(around(P,N),N.z))
 /** On the board at p (world x and z): the sun that gets there, the sky and everything else, and which way it faces. Beyond the pictures, open sky. */
 const bare=Fn(()=>{const E=vec3(0).toVar();for(let k=0;k<WAYS;k++){const a=(k+.35)/WAYS*TAU;E.addAssign(sky(vec3(Math.cos(a)*.866,.5,Math.sin(a)*.866),float(1)).mul(.5*.82+.18))}return E.div(WAYS).mul(1.16)})
 const floorAt=(p,open_)=>{const u=uvOf(p).toVar(),in_=smoothstep(0,.03,min(min(u.x,float(1).sub(u.x)),min(u.y,float(1).sub(u.y)))).toVar(),a=texture(sunny.texture,u).level(0).toVar(),b=texture(soft.texture,u).level(0).toVar(),open=open_.add(lamps(vec3(p.x,0,p.y),vec3(0,1,0)))
  return {sun:mix(vec3(1),a.rgb,in_),sky:mix(open,b.rgb,in_)}}
 const black=new T.Color(0,0,0),was=new T.Color
 return {tops,shades,heights,colours,sunny,soft,floorAt,bare,H,K,sunAt,leaf,around,mirror,sky,beam,lit,thrown,ggx,fresnel,texel,texel2,low,
  span(w,d){SPAN.value.set(w,d);over.left=-w/2;over.right=w/2;over.top=d/2;over.bottom=-d/2;over.updateProjectionMatrix();over.updateMatrixWorld()},
  draw(){renderer.getClearColor(was);const a=renderer.getClearAlpha();renderer.setClearColor(black,0);renderer.setRenderTarget(heights);renderer.render(tops,over);renderer.setRenderTarget(colours);renderer.render(shades,over);for(const[m,t]of[[mSun,sunny],[mSky,soft]]){quad.material=m;renderer.setRenderTarget(t);quad.render(renderer)}renderer.setRenderTarget(null);renderer.setClearColor(was,a)},
  dispose(){heights.dispose();colours.dispose();sunny.dispose();soft.dispose();leaves.dispose()}}
}

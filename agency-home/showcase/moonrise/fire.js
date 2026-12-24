// The two wood fires: the hearth in the wall and the bowl on the deck. Flames are thin sheets of burning gas, so each tongue is drawn as
// a veil that is brightest at its edges, where you look along it, and fades towards its tip. They stand in rows along the logs, one row
// behind another, over a bed of embers.
import * as T from 'three/webgpu'
import {vec2,vec3,float,uv,mix,smoothstep,max,abs,pow,sin,texture,positionLocal} from 'three/tsl'

// How hot (0 to 1) to light: deep red, orange, pale yellow.
export const heat=t=>vec3(1.0,.235,.030).mul(pow(t,1.7)).mul(1.5).add(vec3(1.0,.50,.11).mul(pow(t,3.6)).mul(3.4)).add(vec3(1,.80,.42).mul(pow(t,8)).mul(4.2))
const chance=(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)}

export function fires(sky,{hide,glow,low}){
 const clock=sky.clock,grain=(a,b)=>texture(sky.noise,vec2(a,b))
 // One row of tongues. X runs along the logs and Y up from them, in metres.
 const row=(X,Y,seed,count,half,tall,fat=1)=>{
  const t=clock.add(seed*3.1);let clear=float(1),hot=float(0)
  for(let i=0;i<count;i++){
   const r=chance(i+1,seed),q=chance(i+7,seed+4),at=((i+.5)/count*2-1)*half+(r-.5)*.15*half
   // Each one breathes: it grows, stretches and falls back in its own time.
   const breath=sin(t.mul(2.1+1.7*r).add(i*2.4+seed*5)).mul(.5).add(.5),lick=sin(t.mul(5.3+2.3*q).add(i*1.7)).mul(.5).add(.5)
   const h=breath.mul(.42).add(lick.mul(.16)).add(.42).mul(tall*(1-.42*(at/half)**2)*(.58+.84*q)),s=Y.div(h),up=s.clamp(0,1)
   const sway=grain(float(.13*i+seed*.31),Y.mul(.55).sub(t.mul(.42))).r.sub(.5).mul(.42).mul(s.clamp(0,1.4)).mul(h).add(sin(t.mul(1.3).add(i)).mul(.03).mul(s))
   const ragged=grain(X.mul(.9).add(i*.17),Y.mul(.75).sub(t.mul(.85)).add(seed*.2)).g.sub(.5).mul(.10).mul(up)
   const width=breath.mul(.4).add(.8).mul((.056+.042*r)*fat),shape=pow(max(s.add(.10),.0001),.42).mul(pow(up.oneMinus(),.80)).mul(1.55)
   const d=abs(X.sub(at).sub(sway).sub(ragged)).div(max(width.mul(shape),.0001)),body=smoothstep(1,.5,d).mul(smoothstep(1,.98,s)),rim=smoothstep(.35,.9,d).mul(body)
   const veil=rim.mul(up.mul(-.5).add(1)).mul(.85).add(.44).mul(smoothstep(-.02,.18,s)).mul(pow(up.oneMinus(),.42)).mul(1.1)
   const a=body.mul(veil).mul(grain(X.mul(1.6).add(i*.3),Y.mul(.5).sub(t.mul(1.1))).b.mul(.56).add(.72)).clamp(0,1)
   clear=clear.mul(a.mul(-.82).add(1));hot=max(hot,a.mul(up.mul(-.45).add(1)))
  }
  return clear.oneMinus().mul(.40).add(hot.mul(.72)).clamp(0,1.02)
 }
 const material=()=>{const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});m.fog=false;m.maskNode=hide.greaterThan(1.95);return m}
 const made=[],add=(g,m,x,y,z,order=5)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.renderOrder=order;made.push(o);return o}
 // The hearth: rows along the logs, front to back.
 for(const[x,seed,tall]of low?[[-3.17,1,.42],[-3.05,2,.36]]:[[-3.22,1,.44],[-3.13,2,.50],[-3.03,3,.30]]){
  const W=1.16,H=.68,m=material(),X=uv().x.sub(.5).mul(W),Y=uv().y.mul(H);m.colorNode=heat(row(X,Y,seed,low?5:6,.46,tall)).mul(.82).mul(glow)
  add(new T.PlaneGeometry(W,H).translate(0,H/2,0).rotateY(Math.PI/2),m,x,1.615,-.45)
 }
 // The bowl on the deck, which turns to face you.
 {const W=.95,H=1.05,m=material(),X=uv().x.sub(.5).mul(W),Y=uv().y.mul(H);m.colorNode=heat(row(X,Y,5,low?4:5,.20,.86,1.5)).add(heat(row(X.mul(-1),Y,8,low?3:4,.16,.62,1.4)).mul(low?0:.7)).mul(.82).mul(glow)
 const o=add(new T.PlaneGeometry(W,H).translate(0,H/2,0),m,-9.4,1.47,5.05);o.userData.flame=true}
 // Embers under them: lumps of coal, dark on top and glowing between.
 for(const[x,y,z,a,b,round]of[[-3.12,1.60,-.45,.46,1.24,0],[-9.4,1.505,5.05,.84,.84,1]]){
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false});m.fog=false;m.maskNode=hide.greaterThan(1.62)
  const p=positionLocal.xz,n=grain(p.x.mul(1.9).add(x),p.y.mul(1.9)).r,f=grain(p.x.mul(5.3),p.y.mul(5.3).add(x)).g,lump=smoothstep(.045,0,abs(n.sub(.5))).mul(.5).add(smoothstep(.56,.80,f).mul(.62)).add(.16)
  const edge=round?smoothstep(.42,.24,p.length()):smoothstep(.62,.44,abs(p.y)).mul(smoothstep(.23,.13,abs(p.x))),pulse=sin(clock.mul(1.7).add(n.mul(19))).mul(.16).add(sin(clock.mul(3.9).add(f.mul(23))).mul(.09)).add(.80)
  m.colorNode=vec3(.030,.024,.021).add(heat(lump.mul(pulse).mul(edge).clamp(0,.86)).mul(1.15).mul(glow));m.opacityNode=smoothstep(0,.35,edge)
  add(new T.PlaneGeometry(a,b).rotateX(-Math.PI/2),m,x,y,z,1)
 }
 // The firebox: a sooty steel back and the underside of the lintel, both lit from below by what is burning.
 const near=(d,k)=>pow(max(d.mul(-1/k).add(1),0),2),breath=sin(clock.mul(11.3)).mul(.05).add(sin(clock.mul(7.1).add(1.3)).mul(.07)).add(sin(clock.mul(23.7)).mul(.03)).add(1),warm=vec3(1,.40,.13)
 for(const[g,x,y,back]of[[new T.PlaneGeometry(1.598,.745).rotateY(Math.PI/2),-3.488,1.925,1],[new T.PlaneGeometry(.795,1.598).rotateX(Math.PI/2),-3.1,2.292,0]]){
  const m=new T.MeshBasicNodeMaterial();m.fog=false;m.maskNode=hide.greaterThan(back?2.3:2.31)
  const p=positionLocal,soot=grain(p.z.mul(.7),p.y.mul(1.1).add(p.x)).g.mul(.5).add(.75),across=abs(p.z).div(.8),panel=smoothstep(.010,.004,abs(p.z.add(.8).div(.4).fract().sub(.5)).mul(.4))
  m.colorNode=back?vec3(.050,.043,.038).mul(panel.mul(-.5).add(1)).mul(soot).mul(warm.mul(near(p.y.add(.36),1.0)).mul(across.mul(across).mul(-.7).add(1)).mul(5.2).mul(breath).add(.10)).mul(glow):vec3(.20,.185,.17).mul(soot).mul(warm.mul(across.mul(across).mul(-.75).add(1)).mul(1.35).mul(breath).add(.05)).mul(glow)
  add(g,m,x,y,-.45,0)
 }
 // Nothing shows through the joint above the opening.
 {const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false;m.colorNode=vec3(.0022,.0024,.0030);m.maskNode=hide.greaterThan(2.31);add(new T.PlaneGeometry(1.786,4.38).rotateX(Math.PI/2),m,-3.597,2.2985,-.5,0)}
 return made
}
// Logs that have been burning for a while: charred through, with fire in the cracks and along their undersides.
export const charred=(sky,p,n)=>{
 const a=texture(sky.noise,vec2(p.x.add(p.y).mul(1.3),p.z.mul(2.7))),b=texture(sky.noise,vec2(p.x.sub(p.y).mul(4.1),p.z.mul(5.3))).g,crack=smoothstep(.055,0,abs(a.r.sub(.5))).mul(smoothstep(.35,.65,b)),under=smoothstep(.35,-.75,n.y)
 const pulse=sin(sky.clock.mul(2.1).add(a.g.mul(17))).mul(.18).add(.82)
 return {ash:mix(vec3(.018,.014,.012),vec3(.20,.185,.17),smoothstep(.55,.80,b).mul(smoothstep(.1,.9,n.y)).mul(.55)),light:vec3(1.15,.60,.30),glow:heat(max(crack.mul(.72),under.mul(b).mul(1.15)).mul(pulse).clamp(0,.85))}
}

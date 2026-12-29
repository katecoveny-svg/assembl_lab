// The two wood fires: the hearth in the wall and the bowl on the deck. The flames are real ones as far as sums can make them: burning gas,
// followed through the air for five seconds (tools/house-on-the-water/fire/burn.py), its light added up the way you look at it and kept as
// a small picture for every thirtieth of a second. They stand in rows along the logs, one behind another, over a bed of embers.
import * as T from 'three/webgpu'
import {vec2,vec3,float,uv,mix,smoothstep,max,abs,pow,sin,fract,floor,mod,texture,positionLocal,mx_worley_noise_vec2} from 'three/tsl'

// How bright (0 to 1) to colour: thin flame is deep orange, thicker flame yellow, and the thickest nearly white, as a camera sees it.
export const heat=t=>vec3(1.0,.200,.022).mul(pow(t,1.35)).mul(1.55).add(vec3(1.0,.41,.055).mul(pow(t,2.4)).mul(2.9)).add(vec3(1,.73,.30).mul(pow(t,4.6)).mul(5.2))
// The film: 16 pictures across, 9 down, 1.16 m wide and .72 m high, with the foot of the flames at the bottom.
const ACROSS=16,DOWN=9,FILM=144

export function fires(sky,{lit,glow,low,flames}){
 const clock=sky.clock,grain=(a,b)=>texture(sky.noise,vec2(a,b))
 // One row of flame. X runs along the logs from -.5 to .5 and Y up from them from 0 to 1. Each row is at a different moment of the film, so that
 // they never move together. A little of the fine shiver of a flame is put back, which the small pictures are too coarse to hold.
 const row=(X,Y,when,flip=1)=>{
  const n=floor(fract(clock.mul(30/FILM).add(when)).mul(FILM)),shake=grain(X.mul(2.1).add(when*7),Y.mul(1.3).sub(clock.mul(1.9))).rg.sub(.5).mul(vec2(.030,.018)).mul(Y.clamp(0,1))
  const u=X.mul(flip).add(.5).add(shake.x).clamp(.006,.994),v=Y.add(shake.y).clamp(.006,.994).oneMinus()
  const q=texture(flames,vec2(mod(n,ACROSS).add(u).div(ACROSS),floor(n.div(ACROSS)).add(v).div(DOWN))).level(0).r
  return q.mul(q)
 }
 const material=()=>{const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});m.fog=false;m.maskNode=lit;return m}
 const made=[],add=(g,m,x,y,z,order=5)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.renderOrder=order;made.push(o);return o}
 // The hearth: rows along the logs, front to back.
 for(const[x,when,flip,tall,k]of low?[[-3.17,.13,1,.70,1.15],[-3.05,.61,-1,.62,.9]]:[[-3.22,.13,1,.72,.95],[-3.12,.47,-1,.78,.85],[-3.02,.79,1,.56,.75]]){
  const W=1.22,m=material(),X=uv().x.sub(.5),Y=uv().y;m.colorNode=heat(row(X,Y,when,flip).mul(k)).mul(glow)
  add(new T.PlaneGeometry(W,tall).translate(0,tall/2,0).rotateY(Math.PI/2),m,x,1.60,-.45)
 }
 // The bowl on the deck, which turns to face you. Its fire is round, so only the middle of the film is used, drawn in at the sides.
 {const W=.78,H=1.02,m=material(),X=uv().x.sub(.5),Y=uv().y,side=smoothstep(.5,.30,abs(X))
 m.colorNode=heat(row(X.mul(.62).add(-.16),Y,.31).add(row(X.mul(.62).add(.12),Y.mul(1.18),.83,-1).mul(low?0:.8)).mul(side)).mul(glow)
 const o=add(new T.PlaneGeometry(W,H).translate(0,H/2,0),m,-9.4,1.47,5.05);o.userData.flame=true}
 // Embers under them: a bed of broken charcoal, grey with ash on top, the fire showing between the lumps and breathing with the draught.
 for(const[x,y,z,a,b,round]of[[-3.12,1.60,-.45,.46,1.24,0],[-9.4,1.505,5.05,.84,.84,1]]){
  const m=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false});m.fog=false;m.maskNode=lit
  const p=positionLocal.xz,w=grain(p.x.mul(2.3).add(x),p.y.mul(2.3)),cell=mx_worley_noise_vec2(vec3(p.x.mul(21).add(w.r.mul(2)),0,p.y.mul(21).add(w.g.mul(2))),1),gap=smoothstep(.30,.02,cell.y.sub(cell.x)),lump=smoothstep(.75,.1,cell.x)
  const edge=round?smoothstep(.42,.22,p.length()):smoothstep(.60,.40,abs(p.y)).mul(smoothstep(.23,.10,abs(p.x))),pulse=sin(clock.mul(1.3).add(w.b.mul(21))).mul(.20).add(sin(clock.mul(3.1).add(w.g.mul(27))).mul(.10)).add(.75)
  const hot=gap.mul(.40).add(smoothstep(.45,.75,w.r).mul(.55)).add(.10).mul(pulse).mul(edge).clamp(0,.86)
  m.colorNode=mix(vec3(.020,.017,.015),vec3(.12,.110,.102),lump.mul(smoothstep(.5,.8,w.g)).mul(.7)).add(heat(hot).mul(.95).mul(glow));m.opacityNode=smoothstep(0,.35,edge)
  add(new T.PlaneGeometry(a,b).rotateX(-Math.PI/2),m,x,y,z,1)
 }
 // The firebox: a sooty steel back and the underside of the lintel, both lit from below by what is burning.
 const near=(d,k)=>pow(max(d.mul(-1/k).add(1),0),2),breath=sin(clock.mul(11.3)).mul(.05).add(sin(clock.mul(7.1).add(1.3)).mul(.07)).add(sin(clock.mul(23.7)).mul(.03)).add(1),warm=vec3(1,.40,.13)
 for(const[g,x,y,back]of[[new T.PlaneGeometry(1.598,.745).rotateY(Math.PI/2),-3.488,1.925,1],[new T.PlaneGeometry(.795,1.598).rotateX(Math.PI/2),-3.1,2.292,0]]){
  const m=new T.MeshBasicNodeMaterial();m.fog=false;m.maskNode=lit
  const p=positionLocal,soot=grain(p.z.mul(.7),p.y.mul(1.1).add(p.x)).g.mul(.5).add(.75),across=abs(p.z).div(.8),panel=smoothstep(.010,.004,abs(p.z.add(.8).div(.4).fract().sub(.5)).mul(.4))
  m.colorNode=back?vec3(.050,.043,.038).mul(panel.mul(-.5).add(1)).mul(soot).mul(warm.mul(near(p.y.add(.36),1.0)).mul(across.mul(across).mul(-.7).add(1)).mul(5.2).mul(breath).add(.10)).mul(glow):vec3(.20,.185,.17).mul(soot).mul(warm.mul(across.mul(across).mul(-.75).add(1)).mul(1.35).mul(breath).add(.05)).mul(glow)
  add(g,m,x,y,-.45,0)
 }
 // Nothing shows through the joint above the opening.
 {const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false;m.colorNode=vec3(.0022,.0024,.0030);m.maskNode=lit;add(new T.PlaneGeometry(1.786,4.38).rotateX(Math.PI/2),m,-3.597,2.2985,-.5,0)}
 return made
}
// Logs that have been burning for a while: charred through and cracked into blocks, ash along their tops, fire in the cracks and underneath.
export const charred=(sky,p,n)=>{
 const a=texture(sky.noise,vec2(p.x.add(p.y).mul(1.3),p.z.mul(2.7))),b=texture(sky.noise,vec2(p.x.sub(p.y).mul(4.1),p.z.mul(5.3))).g,under=smoothstep(.45,-.75,n.y)
 const cell=mx_worley_noise_vec2(vec3(p.x.mul(20),p.y.mul(20),p.z.mul(9)).add(a.rgb.mul(1.3)),1),crack=smoothstep(.16,.01,cell.y.sub(cell.x))
 const pulse=sin(sky.clock.mul(1.7).add(a.g.mul(17))).mul(.20).add(.80),top=smoothstep(.15,.95,n.y)
 return {ash:mix(vec3(.013,.011,.010),vec3(.17,.158,.148),smoothstep(.40,.75,b).mul(top).mul(.75)).mul(crack.mul(-.6).add(1)),light:vec3(1.15,.60,.30),glow:heat(max(crack.mul(under.mul(.60).add(.12)).mul(smoothstep(.30,.62,b)),under.mul(smoothstep(.25,.7,a.r)).mul(.80)).mul(pulse).clamp(0,.85))}
}

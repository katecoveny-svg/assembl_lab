// Clean edges. Every frame is drawn a quarter of a point away from the last, and what has already been seen is carried along to where it is now, by how
// far off each thing is and how the camera has moved, and added in. After a few frames a rail or a frond thinner than a point is as smooth as a photograph
// of it, and it stays that way while the view drifts. What was seen before only counts while it agrees with what is seen now, so nothing leaves a trail.
// Water is the exception: it is new every moment, so only the last frame or two of it are added together.
import * as T from 'three/webgpu'
import {Fn,If,uv,vec2,vec3,vec4,ivec2,float,uniform,texture,passTexture,max,min,mix,smoothstep,clamp,floor,abs,getViewPosition,getScreenPosition,context,dot} from 'three/tsl'
const quad=new T.QuadMesh(),M=new T.Matrix4()
// Eight places inside a point, spread evenly.
const STEPS=[[.5,.333],[.25,.667],[.75,.111],[.125,.444],[.625,.778],[.375,.222],[.875,.556],[.0625,.889]].map(([x,y])=>[(x-.5)*.56,(y-.5)*.56])
const most=c=>max(max(c.r,c.g),c.b)
// Bright light is held down while it is averaged, so one bright point can't outshout its neighbours.
export const hold=c=>c.div(most(c).add(1)),free=c=>c.div(max(most(c).oneMinus(),.004))
const apart=c=>vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0,-.5)),dot(c,vec3(-.25,.5,-.25))),together=c=>vec3(c.x.add(c.y).sub(c.z),c.x.add(c.z),c.x.sub(c.y).sub(c.z))
export class Steady extends T.Node{
 static get type(){return 'Steady'}
 constructor(colour,depth){
  super('vec4');this.updateBeforeType=T.NodeUpdateType.FRAME;this.colour=colour;this.depth=depth
  const target=()=>new T.RenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  this.kept=target();this.fill=target();this.old=texture(this.kept.texture);this.out=passTexture(this,this.fill.texture);this.material=new T.NodeMaterial();this.material.name='Steady'
  this.size=uniform(new T.Vector2(1,1));this.back=uniform(new T.Matrix4());this.now=uniform(new T.Matrix4());this.was=uniform(new T.Matrix4());this.up=uniform(new T.Vector4());this.fresh=uniform(1)
  this.flat=new T.Matrix4();this.view=null;this.turn=0;this.on=true
 }
 // The next place inside a point to draw from, in points.
 step(){this.turn=(this.turn+1)%STEPS.length;return this.on?STEPS[this.turn]:[0,0]}
 // cam: as it is about to be drawn. straight: its projection without the step aside.
 seen(cam,straight){
  this.back.value.copy(cam.projectionMatrixInverse);this.now.value.copy(straight)
  if(this.view)this.was.value.multiplyMatrices(this.flat,M.multiplyMatrices(this.view,cam.matrixWorld));else{this.was.value.copy(straight);this.view=new T.Matrix4();this.fresh.value=1}
  const e=cam.matrixWorld.elements;this.up.value.set(e[1],e[5],e[9],e[13]);this.flat.copy(straight);this.view.copy(cam.matrixWorld).invert()
 }
 forget(){this.fresh.value=1}
 updateBefore({renderer}){
  const{width,height}=this.colour.passNode.renderTarget
  this.state=T.RendererUtils.resetRendererState(renderer,this.state)
  if(this.kept.width!==width||this.kept.height!==height){this.kept.setSize(width,height);this.fill.setSize(width,height);this.size.value.set(width,height);this.fresh.value=1}
  [this.kept,this.fill]=[this.fill,this.kept];this.old.value=this.kept.texture;this.out.value=this.fill.texture
  renderer.setRenderTarget(this.fill);quad.material=this.material;quad.name='Steady';quad.render(renderer);renderer.setRenderTarget(null)
  T.RendererUtils.restoreRendererState(renderer,this.state);this.fresh.value=0
 }
 setup(builder){
  this.colour.build(builder);this.depth.build(builder)
  const{size,back,now,was,up,fresh,old}=this,last=ivec2(size).sub(1),load=p=>hold(clamp(this.colour.load(clamp(p,ivec2(0),last)).rgb,vec3(0),vec3(900)))
  this.material.contextNode=context(builder.getSharedContext())
  this.material.fragmentNode=Fn(()=>{
   const at=uv(),p=ivec2(at.mul(size)).toVar()
   // Which thing this is: the nearest one touching the point, so that an edge moves with what it is the edge of.
   const near=float(1).toVar(),where=ivec2(p).toVar()
   for(const[x,y]of[[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const q=clamp(p.add(ivec2(x,y)),ivec2(0),last).toVar(),z=this.depth.load(q).r.toVar();If(z.lessThan(near),()=>{near.assign(z);where.assign(q)})}
   const eye=getViewPosition(vec2(where).add(.5).div(size),near,back).toVar(),move=getScreenPosition(eye,now).sub(getScreenPosition(eye,was)).toVar(),from=at.sub(move).toVar(),far=move.mul(size).length().toVar()
   const height=dot(eye,up.xyz).add(up.w),sea=smoothstep(.16,.06,abs(height)).mul(near.lessThan(.99999).select(float(1),float(0)))
   // What is around it now, and how far apart those are.
   const c=apart(load(p)).toVar(),m1=vec3(c).toVar(),m2=c.mul(c).toVar()
   for(const[x,y]of[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]){const q=apart(load(p.add(ivec2(x,y)))).toVar();m1.addAssign(q);m2.addAssign(q.mul(q))}
   const mean=m1.div(9).toVar(),wide=max(m2.div(9).sub(mean.mul(mean)),0).sqrt().mul(mix(float(1.5),float(1),smoothstep(.2,2.5,far))).add(.0004).toVar()
   // What was seen before, read back without softening it (five readings of a sharp curve).
   const s=from.mul(size),mid=floor(s.sub(.5)).add(.5).toVar(),f=s.sub(mid).toVar(),w0=f.mul(f.mul(f.mul(-.5).add(1)).sub(.5)).toVar(),w1=f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toVar(),w2=f.mul(f.mul(f.mul(-1.5).add(2)).add(.5)).toVar(),w3=f.mul(f).mul(f.mul(.5).sub(.5)).toVar(),w12=w1.add(w2).toVar()
   const t0=mid.sub(1).div(size).toVar(),t3=mid.add(2).div(size).toVar(),t12=mid.add(w2.div(w12)).div(size).toVar(),read=(x,y)=>old.sample(vec2(x,y)).level(0).rgb
   const parts=[[t12.x,t0.y,w12.x.mul(w0.y)],[t0.x,t12.y,w0.x.mul(w12.y)],[t12.x,t12.y,w12.x.mul(w12.y)],[t3.x,t12.y,w3.x.mul(w12.y)],[t12.x,t3.y,w12.x.mul(w3.y)]]
   const sum=parts.map(([x,y,w])=>read(x,y).mul(w)).reduce((a,b)=>a.add(b)),all=parts.map(q=>q[2]).reduce((a,b)=>a.add(b)),h=apart(max(sum.div(all),0)).toVar()
   // Bring it back to within reach of what is there now.
   const d=h.sub(mean).toVar(),k=abs(d.div(wide)).toVar(),out=max(max(k.x,k.y),k.z).toVar(),kept=mean.add(d.div(max(out,1))).toVar()
   const gone=from.x.lessThan(0).or(from.y.lessThan(0)).or(from.x.greaterThan(1)).or(from.y.greaterThan(1))
   const share=mix(float(.10),float(.20),smoothstep(.5,6,far)).toVar();share.assign(max(share,sea.mul(.42)));share.assign(max(share,smoothstep(1.5,6,out).mul(.45)))
   share.assign(gone.select(float(1),share));share.assign(max(share,fresh))
   return vec4(clamp(together(mix(kept,c,share)),vec3(0),vec3(.998)),1)
  })()
  this.material.needsUpdate=true
  return this.out
 }
 dispose(){super.dispose();this.kept.dispose();this.fill.dispose();this.material.dispose()}
}

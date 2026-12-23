// A small wood fire. On WebGPU the gas is simulated: fuel burns, heat rises, cold air is pulled in, and the pressure is solved so
// the flames roll and pinch off by themselves. Colour follows temperature the way hot soot does. After Phenomena's fireball by
// pradeepxkapoor (MIT): burning fuel as a heat source, skin cooling, curl eddies and fourth-power emission, here on a thin slice.
import * as T from 'three/webgpu'
import {Fn,If,vec2,vec3,vec4,float,uniform,instancedArray,instanceIndex,uint,int,mix,smoothstep,exp,max,min,pow,sin,cos,uv,floor,fract,clamp,texture,hash,abs} from 'three/tsl'

export function hearth(renderer,sky,real){
 const X=96,Y=144,N=X*Y,clock=sky.clock,dt=uniform(1/60)
 // heat (0 to 1) to light: deep red, orange, pale yellow
 const body=t=>vec3(1.0,.235,.030).mul(pow(t,1.7)).mul(1.5).add(vec3(1.0,.50,.11).mul(pow(t,3.6)).mul(3.4)).add(vec3(1,.80,.42).mul(pow(t,8)).mul(4.2))
 if(!real)return {step(){},colour(seed){
  const u=uv(),x=u.x.sub(.5).mul(2),y=u.y,t=clock.mul(1.1).add(seed*9)
  const n=texture(sky.noise,vec2(x.mul(.13).add(seed),y.mul(.22).sub(t.mul(.32)))).r.add(texture(sky.noise,vec2(x.mul(.31).sub(seed),y.mul(.5).sub(t.mul(.71)))).g.mul(.6)).sub(.8)
  const width=mix(float(.62),float(.10),pow(y,.8)),core=smoothstep(width,0,abs(x.add(n.mul(y).mul(.9)))).mul(smoothstep(1.0,.25,y.add(n.mul(-.55)))).mul(smoothstep(0,.05,y))
  return body(core.mul(1.05).clamp(0,1))
 }}
 const A=instancedArray(N,'vec4'),B=instancedArray(N,'vec4'),P=instancedArray(N,'float'),Q=instancedArray(N,'float'),D=instancedArray(N,'float')
 // x, y velocity (cells a second), heat, fuel
 const cell=(x,y)=>uint(clamp(y,0,Y-1)).mul(uint(X)).add(uint(clamp(x,0,X-1)))
 const here=()=>{const i=instanceIndex;return vec2(float(i.mod(uint(X))),float(i.div(uint(X))))}
 const tap=(F,p)=>{const q=vec2(clamp(p.x,.0,X-1.001),clamp(p.y,.0,Y-1.001)),i=floor(q),f=fract(q);return mix(mix(F.element(cell(i.x,i.y)),F.element(cell(i.x.add(1),i.y)),f.x),mix(F.element(cell(i.x,i.y.add(1))),F.element(cell(i.x.add(1),i.y.add(1))),f.x),f.y)}
 const advect=Fn(()=>{
  const p=here(),draw=vec2(p.x.div(X).sub(.5).mul(p.y.div(Y).oneMinus()).mul(-62),112),v0=A.element(instanceIndex).xy.add(draw),mid=tap(A,p.sub(v0.mul(dt).mul(.5))).xy.add(draw),s=tap(A,p.sub(mid.mul(dt))).toVar()
  // The bowl draws air in from the sides and carries it up, so tongues stretch instead of curling over.
  const x=p.x.div(X).sub(.5).mul(2),y=p.y.div(Y)
  // Fuel seeps from the logs in a few places that come and go.
  const bed=smoothstep(.74,.46,abs(x)).mul(smoothstep(.060,.015,y)),lick=sin(x.mul(11).add(clock.mul(1.9))).mul(.34).add(sin(x.mul(23).sub(clock.mul(3.1))).mul(.30)).add(sin(clock.mul(9.7).add(x.mul(6))).mul(.30)).add(sin(clock.mul(15.1).sub(x.mul(13))).mul(.22)).add(.40).mul(abs(x).mul(-.55).add(1))
  s.w.assign(max(s.w.mul(exp(dt.mul(-6))),bed.mul(lick)));const burn=s.w.mul(s.w)
  s.z.assign(s.z.add(burn.mul(dt).mul(21)).min(1.05))
  // Hot gas glows its heat away fastest at the skin.
  const round=tap(A,p.add(vec2(2.2,0))).z.add(tap(A,p.sub(vec2(2.2,0))).z).add(tap(A,p.add(vec2(0,2.2))).z).add(tap(A,p.sub(vec2(0,2.2))).z).mul(.25)
  s.z.assign(max(s.z.sub(dt.mul(float(1.5).add(max(s.z.sub(round),0).mul(9)).add(pow(s.z,4).mul(1.2)))),0))
  const t=clock.mul(1.7),e=vec2(sin(p.y.mul(.17).add(p.x.mul(.09)).sub(t.mul(3.1))).add(sin(p.y.mul(.39).sub(p.x.mul(.21)).sub(t.mul(5.3))).mul(.8)),cos(p.x.mul(.33).add(t.mul(1.3))).mul(.5))
  s.y.addAssign(s.z.mul(430).mul(dt));s.x.addAssign(e.x.mul(s.z).mul(420).mul(dt));s.xy.mulAssign(exp(dt.mul(-2.6)))
  If(p.y.lessThan(1),()=>{s.y.assign(0)});If(p.x.lessThan(1).or(p.x.greaterThan(X-2)),()=>{s.x.assign(0)})
  B.element(instanceIndex).assign(s)
 })().compute(N)
 const spread=Fn(()=>{const p=here(),b=B.element(instanceIndex);D.element(instanceIndex).assign(B.element(cell(p.x.add(1),p.y)).x.sub(B.element(cell(p.x.sub(1),p.y)).x).add(B.element(cell(p.x,p.y.add(1))).y).sub(B.element(cell(p.x,p.y.sub(1))).y).mul(.5).sub(b.w.mul(b.w).mul(5)))})().compute(N)
 const relax=(F,G)=>Fn(()=>{const p=here();const top=p.y.greaterThan(Y-2).select(float(0),float(1));G.element(instanceIndex).assign(F.element(cell(p.x.add(1),p.y)).add(F.element(cell(p.x.sub(1),p.y))).add(F.element(cell(p.x,p.y.add(1)))).add(F.element(cell(p.x,p.y.sub(1)))).sub(D.element(instanceIndex)).mul(.25).mul(top))})().compute(N)
 const there=relax(P,Q),back=relax(Q,P)
 const project=Fn(()=>{const p=here(),b=B.element(instanceIndex);A.element(instanceIndex).assign(vec4(b.x.sub(P.element(cell(p.x.add(1),p.y)).sub(P.element(cell(p.x.sub(1),p.y))).mul(.5)),b.y.sub(P.element(cell(p.x,p.y.add(1))).sub(P.element(cell(p.x,p.y.sub(1)))).mul(.5)),b.zw))})().compute(N)
 let owed=0
 const once=()=>{renderer.compute(advect);renderer.compute(spread);for(let i=0;i<9;i++){renderer.compute(there);renderer.compute(back)}renderer.compute(project)}
 return {step(d){owed=Math.min(owed+d,.05);let n=0;while(owed>=1/75&&n++<3){owed-=1/75;dt.value=1/75;once()}},warm(n){dt.value=1/60;for(let i=0;i<n;i++)once()},
  colour(seed){
   const u=uv(),x=seed<-2?u.x.oneMinus():u.x,fine=texture(sky.noise,vec2(x.mul(.5),u.y.mul(.7).sub(clock.mul(.9)))).g.sub(.5).mul(.10)
   const s=tap(A,vec2(x.mul(X).add(fine.mul(18)),u.y.mul(Y))),edge=smoothstep(0,.10,x).mul(smoothstep(1,.90,x)).mul(smoothstep(1,.86,u.y))
   return body(s.z.add(fine.mul(s.z)).clamp(0,1.05)).mul(edge)
  }}
}

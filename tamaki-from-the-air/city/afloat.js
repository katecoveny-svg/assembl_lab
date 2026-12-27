// The boats at their berths, where the laser found them: each has the length, beam and heading it was measured at, and a mast if it had one.
// The hulls themselves are ours: a sailing yacht, a launch and a big motor yacht, stretched to fit.
import * as T from 'three/webgpu'
import {Fn,vec2,vec3,vec4,float,mix,smoothstep,max,pow,exp,dot,normalize,cross,length,attribute,varying,positionWorld,positionLocal,cameraPosition,sign,reflect,sin,cos,fract,dFdx,dFdy,texture} from 'three/tsl'
import {SEA} from './harbour.js'
// part numbers: 0 hull, 1 deck, 2 cabin, 3 glass, 4 spar, 5 canvas, 6 cockpit. A corner's height is so many freeboards, plus so much of what stands above
function shape(kind,fine){
 const p=[],k=[],u=[],ix=[],add=(x,y,z,t,l=0)=>{p.push(x,y,z);k.push(t);u.push(l);return p.length/3-1},quad=(a,b,c,d)=>ix.push(a,b,c,a,c,d),N=fine?13:9,sail=kind===1
 const beam=t=>sail?(t>.42?.5*Math.pow(Math.max(0,1-((t-.42)/.58)**2.1),.86):.5*(.70+.30*Math.sin(Math.min(1,(t+.05)/.47)*1.5708))):t>.56?.5*Math.pow(Math.max(0,1-((t-.56)/.44)**2.0),.72):.5*(.90+.10*Math.sin(Math.min(1,t/.5)*1.5708)),sheer=t=>sail?1.02+.26*Math.max(0,t-.3)**1.8:1+.62*Math.max(0,t-.34)**1.6
 const rows=[];for(let i=0;i<=N;i++){const t=i/N,b=Math.max(beam(t),.006),y=sheer(t),rake=(sail?.10:.14)*Math.max(0,t-.72)/.28,tuck=.86-.52*Math.max(0,t-.5)**1.2;rows.push([t-.5-rake*.62,b*tuck,t-.5-rake*.28,b*(.96-.16*Math.max(0,t-.6)),t-.5,b,y])}
 for(const s of[-1,1]){let was=null;for(const[x0,b0,x1,b1,x,b,y]of rows){const c=[add(x0,-.3,b0*s,0),add(x1,.42,b1*s,0),add(x,y,b*s,0)];if(was)for(let j=0;j<2;j++)s>0?quad(was[j],c[j],c[j+1],was[j+1]):quad(c[j],was[j],was[j+1],c[j+1]);was=c}}
 {let was=null;for(const r of rows){const x=r[4],b=r[5],y=r[6]-.05,a=add(x,y,-b*.985,1),c=add(x,y,b*.985,1);if(was)quad(was[0],was[1],c,a);was=[a,c]}}
 {const[x0,b0,,,x,b,y]=rows[0];quad(add(x0,-.3,-b0,0),add(x,y,-b,0),add(x,y,b,0),add(x0,-.3,b0,0))}
 // one storey: a plan that narrows forward and turns the corner in three flats, leaning back at the front
 const tier=(x0,x1,w0,w1,l0,l1,lean,part,top=part,base=1,tuck=.94)=>{const n=x1-x0,plan=[[x0,w0],[x1-n*.22,w1],[x1-n*.07,w1*.72],[x1,w1*.34]],full=[...plan,...plan.slice().reverse().map(([x,z])=>[x,-z])],up=([x,z],i)=>{const f=(x-x0)/n;return [x-lean*f*f,z*tuck]},m=full.length,B=full.map(([x,z])=>add(x,base,z,part,l0)),U=full.map((q,i)=>{const[x,z]=up(q,i);return add(x,base,z,part,l1)});for(let i=0;i<m;i++){const j=(i+1)%m;quad(B[i],B[j],U[j],U[i])}const V=full.map((q,i)=>{const[x,z]=up(q,i);return add(x,base,z,top,l1)});for(let i=1;i<m-1;i++)ix.push(V[0],V[i],V[i+1])}
 const spar=(a,b,r0,r1,part)=>{const d=[b[0]-a[0],b[1]-a[1]],q=(c,r)=>[[r,0],[0,1],[-r,0],[0,-1]].map(([o,s])=>add(c[0]+(Math.abs(d[1])>Math.abs(d[0])?o:0),1,s*r*2.6,part,c[1]+(Math.abs(d[1])>Math.abs(d[0])?0:o))),A=q(a,r0),B=q(b,r1);for(let i=0;i<4;i++)quad(A[i],A[(i+1)%4],B[(i+1)%4],B[i])}
 if(sail){
  tier(-.42,-.13,.27,.27,-.004,.004,0,6);tier(-.13,.27,.30,.24,0,.040,.05,2);tier(-.10,.20,.302,.245,.012,.030,.02,3);tier(-.17,-.09,.29,.27,.0,.082,.05,5)
  spar([.055,0],[.055,1.24],.0052,.0036,4);spar([-.37,.128],[.05,.128],.005,.005,4);tier(-.34,.045,.030,.044,.130,.166,0,5);if(fine){spar([.468,.02],[.075,1.17],.0052,.0032,5);for(const y of[.46,.82]){const a=add(.05,1,-.30,4,y),b=add(.05,1,.30,4,y),c=add(.058,1,.30,4,y+.004),d=add(.058,1,-.30,4,y+.004);quad(a,b,c,d)}}
 }else if(kind===0){
  tier(-.47,-.28,.36,.36,-.004,.004,0,6);tier(-.29,.24,.37,.32,0,.50,.10,2);tier(-.25,.205,.375,.325,.20,.44,.055,3,3,1,.965);tier(-.36,.11,.39,.33,.50,.56,.02,2);tier(-.22,.05,.32,.27,.56,.76,.05,2);tier(-.16,.045,.322,.272,.74,.86,.05,3);if(fine)tier(-.30,-.02,.31,.27,.96,1,0,5)
 }else{
  tier(-.48,-.40,.36,.36,-.004,.004,0,6);tier(-.41,.27,.42,.35,0,.34,.05,2);tier(-.36,.235,.425,.352,.13,.27,.02,3,3,1,.97);tier(-.44,.19,.43,.35,.34,.38,.01,2);tier(-.33,.16,.36,.30,.38,.66,.06,2);tier(-.29,.135,.365,.305,.47,.60,.03,3,3,1,.97);tier(-.38,.08,.37,.29,.66,.70,.01,2);tier(-.22,.05,.27,.22,.70,.90,.05,2);tier(-.18,.045,.274,.224,.76,.86,.04,3);spar([-.12,.9],[-.15,1.12],.007,.004,4)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('part',new T.Float32BufferAttribute(k,1));g.setAttribute('lift',new T.Float32BufferAttribute(u,1));g.setIndex(ix);return g
}
export function boats(scene,sky,shade,look,noise,B,low){
 const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});m.fog=false;const at=attribute('berth','vec4'),as=attribute('size','vec4'),part=varying(attribute('part','float')),t=at.w,c=cos(t),s=sin(t),L=as.x,W=as.y,H=as.z,id=as.w,free=L.mul(.066).add(.30),q=positionLocal
 const x=q.x.mul(L),z=q.z.mul(W),y=q.y.mul(free).add(attribute('lift','float').mul(H))
 m.positionNode=vec3(at.x.add(x.mul(c)).sub(z.mul(s)),at.y.add(y),at.z.add(x.mul(s)).add(z.mul(c)));const who=varying(id),lit=varying(shade.sunAt(at.xyz.add(vec3(0,2.4,0)),.6)),across=varying(q.z),deckh=varying(y.div(free))
 m.colorNode=Fn(()=>{
  const P=positionWorld,view=cameraPosition.sub(P),far=length(view),v=view.div(far),g=normalize(cross(dFdx(P),dFdy(P))),N=g.mul(sign(dot(g,v))),k=part.add(.5).floor(),h=who,h2=fract(h.mul(7.31)),hull=h.lessThan(.12).select(vec3(.018,.030,.060),h.lessThan(.15).select(vec3(.10,.022,.022),h.lessThan(.20).select(vec3(.05,.055,.06),h.lessThan(.30).select(vec3(.36,.36,.33),vec3(.55,.54,.52))))),boot=smoothstep(.16,.10,P.y.sub(SEA)),line=smoothstep(.80,.83,deckh).mul(smoothstep(.90,.87,deckh)).mul(.45)
  const canvas=h2.lessThan(.34).select(vec3(.018,.035,.085),h2.lessThan(.52).select(vec3(.03,.03,.032),h2.lessThan(.66).select(vec3(.09,.022,.022),h2.lessThan(.82).select(vec3(.34,.30,.24),vec3(.46,.45,.43))))),teak=h2.greaterThan(.55).select(vec3(.26,.19,.125),vec3(.42,.41,.385))
  const own=k.lessThan(.5).select(mix(hull.mul(line.oneMinus()),vec3(.030,.022,.022),boot),k.lessThan(1.5).select(mix(teak,vec3(.47,.46,.44),smoothstep(.30,.36,across.abs())),k.lessThan(2.5).select(vec3(.56,.555,.53),k.lessThan(3.5).select(vec3(.012,.016,.021),k.lessThan(4.5).select(vec3(.40,.41,.42),k.lessThan(5.5).select(canvas,teak.mul(.55)))))))
  const sun=max(dot(N,sky.sun),0).mul(lit),r=reflect(v.negate(),N),gl=k.sub(3).abs().lessThan(.5).select(float(1),k.lessThan(.5).select(float(.55),float(.08))),fres=float(.045).add(pow(float(1).sub(max(dot(N,v),.02)),5).mul(.62)).mul(gl),shine=sky.look(normalize(vec3(r.x,max(r.y,.03),r.z)),2).mul(fres).add(sky.sunlight.mul(pow(max(dot(r,sky.sun),0),240)).mul(lit).mul(gl.mul(2.2)))
  // the water throws a little light up under the flare of the bow
  return look.haze(own.mul(sky.sunlight.mul(sun).add(sky.all(N).mul(.92)).add(sky.flat.mul(vec3(.10,.13,.14)).mul(max(N.y.negate().mul(.5).add(.5),0)))).add(shine),far,v)
 })()
 const list=[[],[],[]],n=B.x.length;for(let i=0;i<n;i++){const L=B.long[i]/4,k=B.kind[i]===1&&L<24?1:L>17.5?2:0;list[k].push(i)}
 const made=[];list.forEach((l,k)=>{if(!l.length)return;const base=shape(k,!low),g=new T.InstancedBufferGeometry();g.index=base.index;for(const a in base.attributes)g.setAttribute(a,base.attributes[a]);const a=new Float32Array(l.length*4),b=new Float32Array(l.length*4)
  l.forEach((i,j)=>{const L=Math.max(5.2,B.long[i]/4),fb=L*.066+.3,seen=B.high[i]/10+.6-fb,H=k===1?L*(.94+.16*((i*.37)%1)):Math.min(L*(k?.25:.27),Math.max(L*(k?.17:.16),seen)),W=Math.min(B.wide[i]/10,L*(k===1?.34:.38));a.set([B.x[i],SEA,B.z[i],B.turn[i]/256*2*Math.PI],j*4);b.set([L,Math.max(W,L*.25),H,(i*.61803)%1],j*4)})
  g.setAttribute('berth',new T.InstancedBufferAttribute(a,4));g.setAttribute('size',new T.InstancedBufferAttribute(b,4));g.instanceCount=l.length;const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;scene.add(mesh);made.push(mesh)})
 return {meshes:made,count:n}
}

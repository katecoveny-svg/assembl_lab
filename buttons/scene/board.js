// The board: a slab of pale limestone, honed, with a place cut in it for each thing, lying on something soft and rose.
// Every cut has a rounded lip, walls and a floor, and its points lie along its edge, so that the edge is as sharp as the screen.
import * as T from 'three/webgpu'
import {Fn,If,vec2,vec3,vec4,float,attribute,varying,texture,max,min,mix,smoothstep,step,dot,normalize,length,abs,pow,fract,floor,select,reflect,clamp,cameraPosition,positionGeometry,normalGeometry,dFdx,dFdy,atan,sin} from 'three/tsl'
import {U,TAU,at,LAYS,HOLES,GROOVE,EDGE,THICK,sat} from './kit.js'
const PI=Math.PI

/** Its shape for one way of laying things out. */
export function slab(name,low){
 const L=LAYS[name],per=low?26:52,p=[],ix=[],stuff=[],outline=(w,d)=>{const o=[],nx=Math.round(w*per),nz=Math.round(d*per);for(let i=0;i<nx;i++)o.push([-w/2+w*i/nx,-d/2]);for(let i=0;i<nz;i++)o.push([w/2,-d/2+d*i/nz]);for(let i=0;i<nx;i++)o.push([w/2-w*i/nx,d/2]);for(let i=0;i<nz;i++)o.push([-w/2,d/2-d*i/nz]);return o}
 // from the middle out through each point of the outline: where is the edge moved out by e
 const contour=(o,sd,e,far=1)=>o.map(([x,z])=>{let a=0,b=far;for(let k=0;k<30;k++){const m=(a+b)/2;sd(x*m,z*m)>e?b=m:a=m}return [x*a,z*a]})
 const skin=(rows,cx,cz)=>{const n=rows[0].r.length,o=p.length/3;for(const{r,y,s=0}of rows)for(const[x,z]of r){p.push(cx+x,y,cz+z);stuff.push(s)}for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=o+j*n+i,b=o+j*n+(i+1)%n,c=a+n,d=b+n;ix.push(a,c,b,b,c,d)}}
 const flat=(cx,cz,w,d)=>{const nx=Math.round(w*per),nz=Math.round(d*per),o=p.length/3;for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){p.push(cx-w/2+w*i/nx,0,cz-d/2+d*j/nz);stuff.push(0)}for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=o+j*(nx+1)+i;ix.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2)}}
 for(const[n,[cx,cz]]of Object.entries(L.at)){
  const H=HOLES[n];if(!H){const big=n==='jelly';flat(cx,cz,big?(L.jelly[0]>1.2?3:2):1,big?2:1);continue}
  const o=outline(H.groove&&L.run>.5?2:1,1),sd=H.groove?H.sd(L.run):H.sd,b=H.lip,D=H.deep,s=H.stuff||0,rows=[{r:o,y:0},{r:contour(o,sd,b+.006),y:0}],row=(e,y,s)=>rows.push({r:contour(o,sd,e),y,s}),nl=low?4:7
  for(let i=0;i<=nl;i++){const a=i/nl*PI/2;row(b-b*Math.sin(a),-b+b*Math.cos(a))}
  if(H.groove){const q=Math.sqrt(GROOVE.r**2-(GROOVE.up+b)**2);for(let j=1;j<=12;j++){const r=q*(1-j/12);row(Math.max(r,1e-3)-GROOVE.half,GROOVE.up-Math.sqrt(GROOVE.r**2-r*r))}}
  else if(H.bowl){const e0=contour(o,sd,0);for(let j=1;j<=14;j++){const t=j/14*PI/2,f=Math.cos(t);rows.push({r:e0.map(([x,z])=>[x*f,z*f]),y:-b-(D-b)*Math.pow(1-f**(s?9:4),.5),s})}}
  else{const f=Math.min(.018,(D-b)*.5);for(let j=0;j<=4;j++){const a=j/4*PI/2;row(-.003-f*(1-Math.cos(a)),-D+f-f*Math.sin(a),j>1?s:0)}const e0=rows.at(-1).r;for(const f of[.985,.8,.5,.2,1e-4])rows.push({r:e0.map(([x,z])=>[x*f,z*f]),y:-D,s})}
  skin(rows,cx,cz)
 }
 // the rim, the rounded edge and the sides
 {const[w,d]=L.size,o=outline(w,d),hx=w/2+EDGE,hz=d/2+EDGE,r=.19,sd=(x,z)=>{const a=Math.abs(x)-hx+r,b=Math.abs(z)-hz+r;return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-r},b=.034,rows=[{r:o,y:0}],row=(e,y)=>rows.push({r:contour(o,sd,e,1.6),y});row(-b-.006,0);for(let i=0;i<=8;i++){const a=i/8*PI/2;row(-b+b*Math.sin(a),-b+b*Math.cos(a))}for(const y of[-.12,-.22,-THICK+.012])row(0,y);row(-.012,-THICK);
  const n=rows[0].r.length,q=p.length/3;for(const{r,y}of rows)for(const[x,z]of r){p.push(x,y,z);stuff.push(0)}for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=q+j*n+i,b=q+j*n+(i+1)%n,c=a+n,e=b+n;ix.push(a,b,c,b,e,c)}}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('stuff',new T.Float32BufferAttribute(stuff,1));g.setIndex(ix);g.computeVertexNormals();return g
}

/** What it is made of, and how it is lit. */
export function board(L,scene,low,noise){
 const wave=p=>{const w=U.wave,d=length(p.sub(w.xy)).sub(w.z).toVar();return w.w.mul(d.mul(d).mul(-34).exp())},lean=p=>{const w=U.wave,v=p.sub(w.xy),l=length(v).max(.001),d=l.sub(w.z);return v.div(l).mul(d.mul(-68)).mul(w.w).mul(d.mul(d).mul(-34).exp())}
 const n4=u=>texture(noise,u)
 // colour, bumps and pits of the stone. p: a place on its face
 const stone=Fn(([p])=>{const a=n4(p.mul(.19).add(.13)),b=n4(p.mul(.61)),c=n4(p.mul(1.45)),d=n4(p.mul(.92).add(.37)),shells=smoothstep(.72,.86,n4(p.mul(vec2(.8,1.15)).add(.4)).b).mul(smoothstep(.50,.72,b.g)),pits=smoothstep(.955,.995,d.a).mul(smoothstep(.40,.60,d.g)),flecks=smoothstep(.90,.975,n4(p.mul(.47).add(.71)).a).mul(.30).add(smoothstep(.94,.99,n4(p.mul(1.13).add(.19)).a).mul(.16))
  const v=a.r.sub(.5).mul(.60).add(b.g.sub(.5).mul(.42)).add(c.b.sub(.5).mul(.40)).toVar();return vec4(mix(vec3(.885,.825,.755),vec3(.775,.690,.605),v.mul(.60).add(.30).clamp(0,1)).mul(shells.mul(.05).add(1)).mul(float(1).sub(pits.mul(.34))).mul(mix(vec3(1),vec3(.42,.30,.27),flecks)),c.b.mul(.030).add(b.g.mul(.060)).sub(pits.mul(.55)).add(shells.mul(.05)))})
 const rose=Fn(([p])=>{const a=n4(p.mul(.11)),b=n4(p.mul(vec2(.62,.50)).add(.2)),c=n4(p.mul(4.3));return vec4(mix(vec3(.620,.395,.392),vec3(.520,.300,.306),a.r.mul(.7).add(b.g.mul(.5)).sub(.1).clamp(0,1)).mul(c.b.sub(.5).mul(.035).add(1)),c.b.mul(.10).add(b.g.mul(.5)))})
 /** Light off it. P, the way it faces before any bumps, its stuff; `eye` when somebody is looking. */
 const face=(P,N0,kind,eye)=>Fn(()=>{
  const side=step(abs(N0.y),.45).toVar(),p=mix(P.xz,vec2(P.x.add(P.z),P.y),side).toVar(),e=.0035,s=(kind==='rose'?rose:stone)(p).toVar(),tone=s.rgb.toVar(),N=N0.toVar(),rough=float(kind==='rose'?.85:.56).toVar(),spec=float(1).toVar()
  if(eye){const f=kind==='rose'?rose:stone,dx=f(p.add(vec2(e,0))).a.sub(s.a),dz=f(p.add(vec2(0,e))).a.sub(s.a),k=kind==='rose'?.012:.050;N.assign(normalize(N0.sub(mix(vec3(dx,0,dz),vec3(dx,dz,dx),side).mul(k).div(e*18))))}
  if(kind!=='rose'){
   // the twenty-four stops of the dial, cut round it and filled with plum
   const q=P.xz.sub(at.dial).toVar(),r=length(q).toVar(),k=atan(q.y,q.x).div(TAU).mul(24).toVar(),off=abs(fract(k.add(.5)).sub(.5)).mul(TAU/24).mul(r),big=step(fract(floor(k.add(.5)).div(6).add(.01)),.05),w=max(length(vec2(dFdx(P.x),dFdy(P.z))),.0012).mul(.75),line=smoothstep(w,w.negate(),off.sub(.0036)).mul(smoothstep(w,w.negate(),abs(r.sub(mix(float(.4680),float(.4740),big))).sub(mix(float(.0110),float(.0170),big)))).mul(step(-.002,P.y));if(eye)tone.assign(mix(tone,vec3(.16,.035,.075),line.mul(.88)))
   if(kind.stuff){const t=kind.stuff;tone.assign(mix(tone,vec3(.44,.155,.20).mul(s.a.mul(.10).add(.95)),smoothstep(.4,.6,t).mul(smoothstep(1.6,1.4,t))));const dish=smoothstep(1.4,1.6,t);tone.assign(mix(tone,vec3(.36,.105,.135),dish));rough.assign(mix(rough,float(.16),dish));N.assign(normalize(mix(N,N0,dish)))}
  }
  const up=vec3(0,1,0),shed=L.shed(P).toVar(),sky=shed.mul(L.open(N).div(L.open(up))).toVar();/* a wall sees its neighbours more than it sees the room */if(eye)If(N0.y.lessThan(.80),()=>{sky.assign(mix(L.around(P,N),sky,smoothstep(.45,.80,N0.y)))});const nl=max(dot(N,U.sun),0).toVar(),b=L.beam(P).mul(L.sunny(P,N0)).toVar(),light=b.mul(nl).add(L.thrown(P).mul(U.beam)).add(sky)
  const c=tone.mul(light).div(PI).toVar()
  if(eye){const V=cameraPosition.sub(P).normalize().toVar(),nv=clamp(dot(N,V),.02,1),R=reflect(V.negate(),N),open=clamp(dot(shed,vec3(.33)).div(dot(L.open(up),vec3(.33)).max(.01)),0,1);c.addAssign(L.outside(P,vec3(R.x,max(R.y,.02),R.z),rough).mul(L.share(vec3(.04),rough,nv)).mul(open.mul(open)));c.addAssign(b.mul(L.glint(N,V,rough)).mul(.04))}
  // light the marble leaves along its channel at night
  if(kind!=='rose'){const g=P.xz.sub(at.bead),run=smoothstep(.0,-.05,length(vec2(max(abs(g.x).sub(U.run),0),g.y)).sub(GROOVE.half)),past=smoothstep(.05,-.05,P.x.sub(U.beadAt.x));c.addAssign(U.bead.mul(run).mul(past.mul(.9).add(.1)).mul(.22))}
  return vec4(c,1)
 })()
 const meshes=[],make=(g,kind,to,mode)=>{
  const m=new T.MeshBasicNodeMaterial;m.fog=false;m.toneMapped=false;const p=positionGeometry,h=Fn(()=>vec3(p.x,p.y.add(kind==='rose'?0:wave(p.xz)),p.z))();m.positionNode=h
  const P=varying(h),N=normalize(varying(Fn(()=>{const l=lean(p.xz);return normalGeometry.sub(vec3(l.x,0,l.y).mul(normalGeometry.y))})())),k=kind==='rose'?'rose':{stuff:varying(attribute('stuff','float'))}
  if(mode==='cast')m.fragmentNode=vec4(P.y,0,0,1);else if(mode==='top')m.fragmentNode=Fn(()=>vec4(face(P,N,k,false).rgb,P.y))();else m.colorNode=face(P,N,k,true)
  const o=new T.Mesh(g,m);o.frustumCulled=false;to.add(o);meshes.push([o,kind]);return o}
 const shapes={},none=new T.BufferGeometry;none.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));none.setAttribute('normal',new T.Float32BufferAttribute([0,1,0],3));none.setAttribute('stuff',new T.Float32BufferAttribute([0],1))
 const first=shapes.wide=slab('wide',low);for(const[to,mode]of[[scene,'eye'],[L.scenes.cast,'cast'],[L.scenes.board,'top']])make(first,'stone',to,mode)
 const ground=new T.PlaneGeometry(40,40).rotateX(-PI/2).translate(0,-THICK,0);for(const[to,mode]of[[scene,'eye'],[L.scenes.cast,'cast'],[L.scenes.board,'top']])make(ground,'rose',to,mode)
 // and into the picture with everything in it, as it was just worked out
 {const m=new T.MeshBasicNodeMaterial;m.fog=false;m.toneMapped=false;m.depthWrite=false;m.depthTest=false;const P=varying(positionGeometry);m.fragmentNode=L.B(P.xz);const o=new T.Mesh(new T.PlaneGeometry(12,12).rotateX(-PI/2),m);o.frustumCulled=false;o.renderOrder=-1;L.scenes.tops.add(o)}
 return {lay(name){const g=shapes[name]??=slab(name,low);for(const[o,kind]of meshes)if(kind==='stone')o.geometry=g}}
}

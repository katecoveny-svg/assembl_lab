// World-space botany and warou in metres. All surfaces are built together,
// including the filaments, so individual leaves and feathers cost no draws.
export function life({T,group,low,reduced}){
 const {sin,cos,PI,pow,abs}=Math,tau=2*PI
 const V=(...a)=>new T.Vector3(...a),C=x=>new T.Color(x),up=V(0,1,0)
 let seed=30721
 function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 function batch(name,roughness=.62){
  const verts=[],indices=[],colors=[],uv=[]
  // Parametric patches share their edge samples internally.
  function patch(n,m,sample){
   const start=verts.length/3
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const [p,c,u=-1,v=0]=sample(i/n,j/m)
    verts.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);uv.push(u,v)
    if(i&&j){
     const k=start+j*(n+1)+i
     indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
   }
  }
  function ball(center,x,y,z,c,n=8,m=5){
   patch(n,m,(s,t)=>{
    const q=PI*t,a=tau*s
    return [V(center.x+x*sin(q)*cos(a),center.y-y*cos(q),center.z+z*sin(q)*sin(a)),c]
   })
  }
  function stem(a,b,r,R,c,d=c,n=5){
   const axis=b.clone().sub(a).normalize()
   const u=V().crossVectors(axis,abs(axis.y)>.98?V(0,0,1):up).normalize(),v=V().crossVectors(axis,u)
   patch(n,1,(s,t)=>{
    const w=t?R:r
    return [(t?b:a).clone().addScaledVector(u,w*cos(s*tau)).addScaledVector(v,w*sin(s*tau)),t?d:c]
   })
  }
  function mesh(){
   const g=new T.BufferGeometry()
   for(const [key,data,size] of [['position',verts,3],['color',colors,3],['uv',uv,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size))
   g.setIndex(indices);g.computeVertexNormals()
   const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness})
   const obj=new T.Mesh(g,mat)
   obj.name=name;obj.castShadow=obj.receiveShadow=true
   group.add(obj)
   return obj
  }
  return {ball,stem,patch,mesh}
 }

 const foliage=batch('Hibiscus • serrate foliage and ceramic',.49)
 const bloom=batch('Hibiscus • coral flowers and pollen',.74)
 const root=V(1.65,0,8.46)
 const at=(x,y,z)=>root.clone().add(V(x,y,z))
 const contact=new T.Mesh(new T.PlaneGeometry(.78,.78),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 p;void main(){float r=length(p);gl_FragColor=vec4(.06,.035,.012,.58*exp(-10.*max(0.,r-.171))*(1.-smoothstep(.32,.49,r)));}'
 }))
 contact.rotation.x=-PI*.5;contact.position.copy(at(0,.001,0));group.add(contact)
 // Rounded foot, flared shoulder, turned rim and a deep matte interior.
 const profile=[[0,.15,.3],[.019,.156,.6],[.026,.149,.65],[.04,.167,.82],[.09,.193,.95],[.31,.237,1],
  [.405,.24,1],[.432,.229,1],[.443,.225,.9],[.455,.236,1],[.476,.236,1],[.48,.23,1],[.479,.211,.95],[.44,.21,.46],[.433,.208,.6],[.433,0,.29]]
 foliage.patch(low?36:64,profile.length-1,(s,t)=>{
  const [h,r,l]=profile[Math.round(t*(profile.length-1))],a=tau*s
  return [at(r*cos(a),h,r*sin(a)),C(h===.433?0x462b19:0xffedd3).multiplyScalar(l)]
 })
 const bark=C(0x63402b),green=C(0x52732a),jade=C(0x344d14)
 function leaf(p,a,len,lift){
  const forward=V(cos(a),0,sin(a)),right=V(-sin(a),0,cos(a))
  const c=C(0x123f28).lerp(C(0x5f8520),.12+rand()*.56)
  const twist=rand()-.5
  const base=p.clone().addScaledVector(forward,.021).addScaledVector(up,.01)
  // Prune shoots that would crowd the forward flower or cross its style.
  for(const t of [.5,.93]){
   const q=base.clone().addScaledVector(forward,len*t)
   q.y+=len*(lift*t+.22*sin(PI*t)-.14*t*t)
   if(q.z>8.57&&Math.hypot(q.x-1.898,q.y-1.13)<.124)return
  }
  foliage.stem(p,base,.0015,.0009,jade)
  const close=!low&&p.z>8.57&&p.y>.83
  const steps=close?14:low?6:10
  foliage.patch(close?6:4,steps,(s,t)=>{
   const f=2*s-1,h=sin(PI*t),lateral=.366*pow(h,.8)*(1.21-.56*t)
   const tooth=cos(t*PI*steps)
   const width=lateral*(1+.068*tooth*abs(f))
   const q=base.clone().addScaledVector(forward,len*(t-.008*tooth*abs(f))).addScaledVector(right,len*f*width)
   q.y+=len*(lift*t+.22*h-.14*t*t+width*(.25*abs(f)+f*twist))
   return [q,c.clone().multiplyScalar(.53+.44*t+.18*abs(f)),2+s,t]
  })
 }
 const scarlet=C(0xf52926),coral=C(0xff463a),heart=C(0x550718),gold=C(0xffb314),lemon=C(0xffe474)
 function flower(p,axis,r,phase,detail){
  const u=V().crossVectors(up,axis).normalize(),v=V().crossVectors(axis,u)
  function local(a,w,h){return p.clone().addScaledVector(axis,h).addScaledVector(u,w*cos(a)).addScaledVector(v,w*sin(a))}
  foliage.stem(local(0,0,-.025),local(0,0,-.004),.006,.011,jade,green,8)
  bloom.ball(local(0,0,-.003),.008,.008,.008,heart)
  const count=detail?(low?22:30):low?9:13
  // Five overlapping, slightly spiralled petals, folded through the throat.
  for(let k=0;k<5;k++){
   const ca=k*tau/5+phase,rad=r*(.94+rand()*.11)
   const col=scarlet.clone().lerp(coral,rand())
   const tip=local(ca,.02,.011)
   foliage.stem(local(0,0,-.014),tip,.004,.0003,jade,green)
   bloom.patch(count,detail?(low?10:13):low?5:7,(s,t)=>{
    const f=s*2-1,turn=ca+.86*f+.18*t+.031*sin(7*f+ca+4*t)
    const ripple=.032*sin(13*f+k)+.018*cos(27*f+ca)
    const w=.033+t*(.99-.262*pow(abs(f),3)+ripple*t)
    const y=.402*sin(2.33*t)-.182*t*t+.14*f*t+(.06*sin(f*9+ca+3*t)+ripple)*t*t
    const c=heart.clone().lerp(col,T.MathUtils.smoothstep(t,.09,.49)).lerp(C(0xff8973),.39*t*t*t)
    return [local(turn,w*rad,y*rad),c,s,t]
   })
  }
  // Fused staminal column, separate pollen-bearing filaments and five stigmas.
  const tip=local(phase+PI,.009,.9*r)
  bloom.stem(p,tip,.0033,.0017,heart,coral,9)
  const n=detail?27:low?8:12
  for(let k=0;k<n;k++){
   const a=k*2.4+phase,t=.53+.388*(k/n)
   const base=p.clone().lerp(tip,t),q=base.clone().addScaledVector(u,.009*cos(a)).addScaledVector(v,.009*sin(a)).addScaledVector(axis,.005)
   bloom.stem(base,q,.00044,.00029,coral,lemon,3)
   bloom.ball(q,.00124,.00148,.00108,k%3?gold:lemon,detail?6:4,3)
  }
  for(let k=0;k<5;k++){
   const a=tau*k/5
   const q=tip.clone().addScaledVector(u,.005*cos(a)).addScaledVector(v,.005*sin(a)).addScaledVector(axis,.008)
   bloom.stem(tip,q,.00069,.00056,coral,scarlet,4)
   bloom.ball(q,.0019,.0019,.0019,scarlet,5,4)
  }
 }
 const flowers=[
  [.23,1.12,.17,-.072,.305,.092],[-.036,1.027,.319,-.11,.27,.082],[.047,1.27,-.066,.56,.63,.083],
  [-.211,1.17,.148,-.77,.56,.088],[-.344,.929,-.032,-1.57,.31,.078],[.335,.911,.083,1.19,.21,.081],
  [.284,1.056,-.165,1.85,.42,.084],[-.108,1.11,-.252,3.32,.7,.079]
 ]
 for(let k=0;k<17;k++){
  const [x,y,z,a,h,r]=flowers[k]||[.31*cos(k*2.4),.71+.231*rand(),.285*sin(k*2.4),k*2.4,.89]
  const end=at(x,y,z),axis=V(sin(a)*cos(h),sin(h),cos(a)*cos(h))
  const p=at(.055*cos(a),.422,.056*sin(a)),b=at(x*.41,y*.69,z*.38)
  const top=end.clone().addScaledVector(axis,-.024)
  foliage.stem(p,b,.012,.005,bark,jade,7)
  foliage.stem(b,top,.005,.003,jade,green,6)
  const leaves=low?5:7
  for(let i=0;i<leaves;i++){
   const j=(i+.21)/leaves
   leaf(b.clone().lerp(top,j),a+i*2.4,.107+rand()*.076,.56*rand()-.15)
  }
  if(r)flower(end,axis,r,a,k===0)
  else{
   foliage.stem(top,end,.004,.009,green)
   const bud=end.clone().addScaledVector(axis,.013)
   bloom.stem(end,bud,.009,.011,heart,scarlet,8)
   bloom.stem(bud,end.clone().addScaledVector(axis,.033),.011,.0018,scarlet,coral,8)
  }
 }
 const shrub=foliage.mesh()
 const petals=bloom.mesh()
 const breeze={value:0}
 // Anti-aliased vein tracery follows each curved petal and leaf surface.
 function veins(mat,isLeaf){
  mat.customProgramCacheKey=()=>isLeaf?'hibiscus-leaf':'hibiscus-petal'
  mat.onBeforeCompile=s=>{
   s.uniforms.breeze=breeze
   s.vertexShader='varying vec2 hibiscusUV;uniform float breeze;\n'+s.vertexShader
    .replace('#include <uv_vertex>','#include <uv_vertex>\nhibiscusUV=uv;')
    .replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float reach=max(0.,position.y-.48);
     transformed.xz+=vec2(.005,.0017)*reach*reach*breeze;
    `)
   s.fragmentShader='varying vec2 hibiscusUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=hibiscusUV;
    ${isLeaf?`
    float f=abs(p.x-2.5);
    float rib=abs(fract(p.y*7.-2.1*f-.32*sin(p.y*6.))-.5);
    float ink=1.-smoothstep(.005,.019+fwidth(f),f);
    float network=1.-smoothstep(.008,.05+fwidth(rib),rib);
    if(p.x>1.)diffuseColor.rgb+=vec3(.071,.093,.009)*(ink+.34*network)*(1.-smoothstep(.015,.116,fwidth(p.y)));
    `:`
    float ridge=96.*p.x+.64*sin(10.*p.y+22.*p.x);
    float mask=1.-smoothstep(.8,4.,fwidth(ridge));
    float capillary=1.-smoothstep(.01,.14,abs(fract(ridge*.35+.3*sin(11.*p.y))-.5));
    if(p.x>=0.)diffuseColor.rgb*=1.+mask*(.088*cos(ridge)+.049*cos(2.1*ridge)-.066*capillary);
    `}
   `)
  }
 }
 veins(petals.material,false)
 veins(shrub.material,true)

 // Warou (Hirundo neoxena). Local heading is -Z. Spot row on a forked
 // tail, cinnamon throat and brow, dark eye stripe, short flattened bill.
 const blue=C(0x172942),wing=C(0x223146),rust=C(0xb64c22),cream=C(0xeadac0),black=C(0x0e1018)
 function swallow(index){
  const body=batch('Warou '+(index+1))
  const contour=[[-.054,.002,.003,.005],[-.05,.009,.01,.005],[-.043,.013,.015,.005],
   [-.034,.014,.016,.004],[-.026,.015,.014,.002],[-.018,.017,.016,0],
   [-.01,.018,.017,-.001],[0,.017,.017,-.001],[.017,.014,.012,0],[.031,.008,.008,.001],[.047,.003,.003,.002]]
  body.patch(16,contour.length-1,(s,t)=>{
   const [z,x,y,h]=contour[Math.round(t*(contour.length-1))]
   const d=cos(tau*s)
   const tone=d<-.18?(z<-.022?rust:cream):d<.26&&z<-.025?black:z<-.044&&d<.93?rust:blue
   return [V(x*sin(tau*s),h+y*d,z),tone]
  })
  body.stem(V(0,.004,-.05),V(0,.003,-.06),.004,.0003,black)
  for(const sign of [-1,1]){
   body.ball(V(.0126*sign,.007,-.044),.0026,.0026,.0026,black,6,4)
   for(let i=0;i<5;i++){
    const x=sign*(.002+.005*i),z=.065+.029*pow(i*.25,3)
    body.patch(2,4,(s,t)=>[V(x*(.29+.71*t)+.007*(s-.5),.001+.005*t*t,.027+(z-.027)*t),blue])
    body.ball(V(x*.88,.0046,z-.009),.00155,.00078,.0028,cream,4,3)
   }
  }
  const bird=body.mesh()
  bird.castShadow=false
  const wings=[]
  for(const sign of [-1,1]){
   const shoulder=new T.Group()
   shoulder.position.set(.009*sign,.006,-.012)
   bird.add(shoulder)
   const wrist=new T.Group()
   wrist.position.set(.058*sign,.003,-.011)
   shoulder.add(wrist)
   // Inner secondaries travel with the shoulder. Swept primary tips flex
   // with a delayed wrist beat and fold slightly on recovery.
   for(const outer of [false,true]){
    const flight=batch(outer?'Primaries':'Secondaries')
    flight.patch(outer?9:7,4,(s,t)=>{
     const x=outer?.089*s:.058*s,z=outer?.026*s*s:-.011*s
     return [V(x*sign,.003*(outer?-s:s)+.004*sin(PI*t),z+(.041+.004*s)*(outer?1-.98*pow(s,1.5):1)*t),t===1?wing:blue]
    })
    for(let i=0;i<8;i++){
     const f=(i+.5)/8
     flight.patch(2,3,(s,t)=>{
      const u=f+.119*(s-.5),w=outer?.089*u:.058*u
      const x=w*(.74+.26*t),y=.003*(outer?-u:u)+.001*sin(PI*t)
      const z=(outer?.026*u*u:-.011*u)+(.041+.004*u)*(outer?1-.98*pow(u,1.5):1)*(.47+(.56+.027*sin(PI*s))*t)
      return [V(sign*x,y,z),s?wing:blue]
     })
    }
    const mesh=flight.mesh();mesh.castShadow=false
    ;(outer?wrist:shoulder).add(mesh)
   }
   wings.push({shoulder,wrist,sign})
  }
  return {bird,wings}
 }
 const pair=[swallow(0),swallow(1)]
 const course=new T.CatmullRomCurve3([
  V(-4,2.32,3.7),V(1,1.26,4.85),V(3.19,1.71,6.14),V(6.02,3.68,9.62),
  V(1,4.76,12.94),V(-6,4.11,10.66),V(-10.5,3.86,7.23),V(-9,4.04,1.62),V(-5.82,3.22,1.78)
 ],true)
 const forward=V(),ahead=V(),side=V(),rear=V(),orientation=new T.Matrix4()
 const speed=5.72,period=course.getLength()/speed
 function update(t){
  if(reduced)t=0
  breeze.value=.74*sin(t*1.34)+.24*sin(t*3.41)
  for(let i=0;i<2;i++){
   const {bird,wings}=pair[i]
   const u=(t/period+.103+1-i*.044)%1
   course.getPointAt(u,bird.position)
   course.getTangentAt(u,forward);course.getTangentAt((u+.014)%1,ahead)
   side.crossVectors(forward,up).normalize()
   bird.position.addScaledVector(side,i*(.46+.22*sin(2.7*t)))
   bird.position.y+=i*(.51+.18*sin(t*2.32))
   rear.copy(forward).negate()
   const bank=-Math.atan(ahead.dot(side)*speed/(.014*period*9.81))
   bird.quaternion.setFromRotationMatrix(orientation.makeBasis(side,ahead.crossVectors(rear,side),rear))
   bird.rotateZ(bank)
   const phase=t*tau*(5.47+.36*i)+i*3.1
   const beat=T.MathUtils.smoothstep(cos(t*3.02+2*i),-.62,.26)
   for(const {shoulder,wrist,sign} of wings){
    shoulder.rotation.z=sign*(.082+beat*.54*sin(phase))
    wrist.rotation.z=sign*(-.093+beat*.31*sin(phase-1))
    wrist.rotation.y=-sign*(.05+.29*beat*(.5+.5*cos(phase)))
   }
  }
 }
 update(0)
 return {update}
}

// Bloom fauna. Local +X faces forward, +Y is up. Each animal spans 100
// modelling units from its tail to the tip of its nose. No texture requests.
import * as T from '../lab/v3/r187/three.mjs'
const {sin, cos, atan2, PI, hypot, abs, max} = Math, tau = PI*2
const vec = (x,y,z)=>new T.Vector3(x,y,z)
const point = a=>vec(...a)
const rgb = new T.Color()

// One indexed, coloured surface per moving part. A ring runs around the
// centreline in the frame provided by the two perpendicular radii.
class Surface {
  p=[]
  c=[]
  i=[]
  rings(sections,n,colour) {
    const base = this.p.length/3
    sections.forEach(([a,b,d],k)=>{
      for(let j=0;j<n;j++){
        const t=tau*j/n, u=cos(t),v=sin(t)
        const pos=a.clone().addScaledVector(b,u).addScaledVector(d,v)
        this.p.push(pos.x,pos.y,pos.z)
        rgb.set(typeof colour==='function'?colour(k,j,u,v,pos):colour)
        const tone=.93+.07*u+.035*sin(j*3.7+k*8.1)
        this.c.push(rgb.r*tone,rgb.g*tone,rgb.b*tone)
        if(k){
          const m=base+(k-1)*n+j, q=j+1===n?m+1-n:m+1
          this.i.push(m,q,m+n,m+n,q,q+n)
        }
      }
    })
  }
  // Anatomical cross sections [axial position, centre height, centre depth,
  // vertical and lateral radii].
  form(rows,n,ink){
    this.rings(rows.map(([x,y,z,h,w])=>[vec(x,y,z),vec(0,h,0),vec(0,0,w)]),n,ink)
  }
  oval(x,y,z,w,h,d,ink,n=8){
    const count=Math.ceil(n*.59)
    this.form(Array.from({length:count+1},(_,k)=>{
      const a=PI*(.001+.998*k/count)
      return [x-w*cos(a),y,z,h*sin(a),d*sin(a)]
    }),n,ink)
  }
  shaft(a,b,r,s,ink,n=5){
    const start=point(a),end=point(b),axis=end.clone().sub(start).normalize()
    const up=axis.clone().cross(abs(axis.z)<.95?vec(0,0,-1):vec(0,1,0)).normalize()
    const cross=axis.clone().cross(up)
    this.rings([[start,up.clone().multiplyScalar(r),cross.clone().multiplyScalar(r)],
      [end,up.multiplyScalar(s),cross.multiplyScalar(s)]],n,ink)
  }
  // Arched, tapered, overlapping vanes. The feather shaft and vane edge
  // pick up light separately from the darker inner barbs.
  plume(a,b,w,arch,col,rim,n=6,thickness=1){
    const start=point(a),end=point(b)
    const across=vec(a[2]-b[2],0,b[0]-a[0]).normalize()
    this.rings([.045,.72,1,.91,.63,.02].map((size,i)=>{
      const t=[0,.24,.56,.78,.93,1][i]
      const p=start.clone().lerp(end,t)
      p.y+=arch*sin(PI*t)
      return [p,vec(0,(size*.74+.04)*thickness,0),across.clone().multiplyScalar(w*size)]
    }),n,(k,j,u)=>k>3||j===1?rim:col)
  }
  mesh(root,material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setIndex(this.i)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const m=new T.Mesh(g,material)
    m.receiveShadow=true
    root.add(m)
    return m
  }
}

// Measurements from Assembl Manu, engine/nz/measured.ts (HANZAB 5 and 7
// via NZ Birds Online). Fantail total-head length is a Tasmanian proxy.
// Reference: Manu's MIT Feather engine by Theo Tillberg, manu/src/LICENSE-manu.
// This flight rig and geometry are original to Bloom, with a lighter coat for
// flight at garden scale. The dimensions below are millimetres.
const morphs={
  fantail:{length:160,tail:95.5,wing:74.9,head:24.5,bill:7.6,tarsus:19.2},
  tui:{length:300,tail:119.9,wing:154.5,head:63.3,bill:24.5,tarsus:38.3}
}
function bird(root,little,m,compact,seed) {
  const body=new Surface(), eye=new Surface()
  const size=morphs[little?'fantail':'tui'],unit=100/size.length
  const vent=-50+unit*size.tail, bill=50-unit*size.bill
  const nape=50-unit*size.head, chord=size.wing*unit
  const ex=little?40.45:36.35, ey=little?6:5.2, ez=little?6.55:5.24
  // A continuous mantle to crown curve. The breast sits forward, the vent
  // tucks up behind the legs and the throat narrows directly into the bill.
  const rows=little?[
    [vent-2,0,0,.6,1],[vent+1,0,0,4.7,4],[17,0,0,8.5,7.9],[22,0,0,11.5,9.5],
    [27,0,0,12.7,10.9],[31,.7,0,12.5,10.7],[nape,1.8,0,11.4,9.2],
    [37,3.3,0,9.6,8.2],[ex,4.6,0,7.5,6.85],[43.3,4.9,0,5.3,5.1],[bill,4.5,0,1.18,2]
  ]:[
    [vent-2,0,0,.5,1],[vent+2,0,0,4.6,4.1],[0,0,0,7.8,6.3],[10,-.3,0,10.9,8.6],
    [18,-.9,0,12.15,9.76],[24,-.4,0,11.9,9],[nape,1.6,0,10,7.2],
    [33,3.2,0,8.4,6.35],[ex,4,0,7.15,5.64],[39.7,4.46,0,4.92,4.32],[bill,4.15,0,1.48,1.53]
  ]
  function colour(x,y){
    if(!little) return x>nape?y>6?0x183531:0x111d24:y>3?0x1e393d:y< -5?0x39282b:0x1a242b
    if(x>nape+1&&y<2) return 0xfff4e0
    if(x>nape-2&&y<0)return 0x342d2c
    if(y>1)return y>8?0x5c544a:0x423d36
    return y< -8?0xe0b27a:0xba8258
  }
  body.form(rows,24,(k,j,u,v,p)=>colour(p.x,p.y))
  // Overlapping, staggered feather tracts sampled from the body sections.
  // Each slender vane curves over the preceding row and lifts at its tip.
  const count=compact?18:30
  for(let i=2;i<rows.length-2;i++)for(let j=0;j<count;j++){
    const angle=tau*(j+.47*(i%2))/count
    const half=PI*1.17/count, jitter=sin(i*88+j*19.6)
    const k=body.p.length/3
    for(let a=0;a<3;a++){
      const f=[0,.63,1.18+.1*jitter][a],width=[.65,1,.32][a]
      const r=rows[i],prev=rows[i-1],x=r[0]-(r[0]-prev[0])*f
      const lift=a===0?-.09:.43+.11*jitter
      const h=r[3]+(prev[3]-r[3])*f+lift,d=r[4]+(prev[4]-r[4])*f+lift
      const oy=r[1]+(prev[1]-r[1])*f
      for(let b=-1;b<=1;b++){
        const t=angle+b*width*half,edge=abs(b)*.22
        const y=oy+cos(t)*(h-edge)
        body.p.push(x,y,sin(t)*(d-edge))
        rgb.set(colour(x,y)).multiplyScalar(.97+.15*jitter+.055*a-edge*.5)
        body.c.push(rgb.r,rgb.g,rgb.b)
        if(a&&b>-1){
          const n=k+3*a+b+1
          body.i.push(n-4,n-1,n-3,n-3,n-1,n)
        }
      }
    }
  }
  for(const s of [-1,1]){
    const radius=little?1.37:1.12
    eye.oval(ex,ey,s*ez,radius,radius,.72,0x513927,10)
    eye.oval(ex+.1,ey,s*(ez+.32),radius*.86,radius*.9,.62,0x0c0a0a)
    eye.oval(ex+.34,ey+.42,s*(ez+.87),.2,.2,.13,0xe2e7df,6)
    if(little){
      body.shaft([34,8,s*7.1],[39,8.78,s*6.5],.28,.88,0xf5edd8)
      body.shaft([39,8.78,s*6.5],[44,6.6,s*4.2],.88,.42,0xf5edd8)
      body.shaft([36,1.5,s*8.5],[40,2.5,s*6.64],.22,.69,0xf1e4cd)
    }else{
      // Separate silver nape filaments and paired white, curling poi.
      for(let i=0;i<9;i++){
        const a=27+i*.71,b=11-i*.74
        body.shaft([a,b,s*(3.21+i*.42)],[a-5,b-4.6,s*(7.28+i*.22)],.09,.25,0xabae9f)
      }
      for(let i=0;i<12;i++){
        const f=i/11,x=33.8-3.1*f,z=s*(.7+3.1*f)
        const dy=.65*sin(i*7)+s*.43
        const curl=[[x,-2,z],[x+1.6,-5+dy,z],[x+1.8,-7+dy,z],[x,-8.35+dy,z+.3*s],[x-1,-7.8+dy,z+.4*s]]
        for(let j=0;j<4;j++)body.shaft(curl[j],curl[j+1],.58-j*.06,j===3?.08:.64,0xf2f0e4,5)
      }
    }
    const knee=little?22:7, ankle=[knee-size.tarsus*unit*.66,-8,4*s]
    body.shaft([knee,-7,3*s],ankle,1.1,.45,0x46372d)
    for(let j=-1;j<=1;j++){
      const end=[ankle[0]-3,-8.2+j*.52,4*s+j*.84]
      body.shaft(ankle,end,.39,.24,0x352821)
      body.shaft(end,[end[0]+.2,end[1]+.91,end[2]],.23,.04,0x17191a)
    }
  }
  body.form(little?[[bill-.6,4.5,0,1.2,2],[bill+1,4.55,0,.85,1.64],[50,4.4,0,.08,.08]]:
    [[bill-.72,4.2,0,1.5,1.66],[44,4.2,0,1.29,1.38],[47,3.94,0,.87,.86],[49,3.52,0,.45,.45],[50,3.02,0,.08,.08]],
    10,(k,j,u)=>u>.6?0x363531:0x171716)
  body.mesh(root,little?m.plume:m.satin)
  const eyes=eye.mesh(root,m.eye)
  eyes.geometry.translate(-ex,-ey,0)
  eyes.position.set(ex,ey,0)
  const fan=new Surface()
  for(let i=-5.5;i<=5.5;i++){
    const angle=i*(little?.114:.029),len=(vent+50)*(1-(little?.12:.05)*(i/5.5)**2)
    const outer=abs(i)
    fan.plume([0,0,i*.5],[-len*cos(angle),1.7-outer*.79,len*sin(angle)],
      little?5.25:3,1.3,little?outer>3?0xd1cbba:0x393731:0x1c2735,
      little?outer>2?0xf5eedc:0x696359:0x29394a)
  }
  const tail=fan.mesh(root,m.plume)
  tail.position.x=vent
  const wings=[]
  for(const side of [-1,1]){
    const arm=new Surface(),hand=new Surface(), shoulder=new T.Group()
    shoulder.name=side>0?'Shoulder L':'Shoulder R'
    shoulder.position.set(little?28:16,4.1,side*6.5)
    root.add(shoulder)
    const hinge=new T.Group()
    hinge.name=side>0?'Wrist L':'Wrist R'
    hinge.position.set(1,1.3,side*28)
    shoulder.add(hinge)
    const dark=little?0x473e37:0x14202f, edge=little?0x837669:0x2b3844
    const cover=little?0x665848:0x193b44
    // The inner flight feathers anchor to the forearm. Outermost primaries
    // are attached beyond the wrist, allowing independent sweep and flex.
    for(let i=0;i<10;i++){
      const f=i/9
      hand.plume([1-10*f,1-f,side*(2-3*f)],
        [6-40*f,-3+3*f,side*(chord*(.91+.136*sin(f*PI*1.88)-.71*f*f))],
        3.8+1.1*f,2.2,dark,edge,compact?5:7)
    }
    for(let i=0;i<9;i++){
      const z=i*3.4
      arm.plume([1,0,side*z],[-28-6*sin(i*.3),-3,side*(z+4)],4.6,3,dark,edge)
      arm.plume([4,1.4,side*z],[-19,1,side*(z+3)],4.8,3.6,cover,little?0xa4977e:0x235054)
      if(i<7) hand.plume([2,1,side*2],[-14+2.99*i,1.2,side*(9+2*i)],4.1,2.4,
        !little&&i>3?0xe3dfd2:cover,!little&&i>3?0xece8df:edge)
    }
    arm.oval(-2,2,side*13,7,3,16,cover)
    arm.mesh(shoulder,little?m.plume:m.satin)
    hand.mesh(hinge,little?m.plume:m.satin)
    wings.push({side,shoulder,hinge})
  }
  return (t,pass)=>{
    const phase=t*tau*(little?6.35:4.62)+seed
    const flap=.16+.84*Math.min(1,max(0,.52+sin(pass*2.3)*1.8))
    for(const {side,shoulder,hinge} of wings){
      shoulder.rotation.x=-side*(.17+.94*flap*cos(phase))
      hinge.rotation.x=-side*.51*flap*cos(phase-.9)
      hinge.rotation.y=-side*(.075+.41*flap*(.5+.5*sin(phase)))
    }
    const blink=abs(sin(t*.86+seed))
    eyes.scale.y=Math.min(1,.1+blink*25)
    eyes.position.x=ex+.069*sin(pass*4)
    tail.scale.z=little?.87+.18*sin(pass*4.7):.91
    tail.rotation.x=little?.16*sin(pass*2.2):.085*cos(pass*2.1)
    tail.rotation.z=little?-.22-.24*sin(pass*3):.075*sin(pass*2)
  }
}

function honeybee(root,m,compact){
  const body=new Surface(),wings=[]
  const bands=[0x37251a,0x33241d,0x925428,0xe2aa56,0x38251d,0x352421,0xc8883b,0xe3a953,0x492f21,0x785235,0xc79352,0x3b2419,0x231e19]
  body.form(bands.map((_,i)=>{
    const t=i/12, r=16.3*sin(PI*(.001+.998*t))**.73
    return [-50+t*54, -6*(1-t),0,r,r*.92]
  }),12,(k,j,u)=>u<-.5?0x402b1f:bands[k])
  body.oval(10,2,0,18,16,15,(k,j,u)=>u>.15?0x956132:0x57331a,10)
  body.oval(34,0,0,15,14.6,15.1,0x2c221c,9)
  const bristles=compact?56:150
  for(let i=0;i<bristles;i++){
    const a=i*2.4,b=Math.acos(1-2*(i+.5)/bristles)
    const x=cos(a)*sin(b),y=abs(sin(a)*sin(b)),z=cos(b)
    body.shaft([10+x*16,2+y*14,z*14],[7+x*19,3+y*17,z*17],.62,.045,
      i%3===0?0xad7137:i%2?0xbe8948:0x73512d,3)
  }
  for(const s of [-1,1]){
    body.oval(37,3,s*11,7,10,5,0x161512)
    body.shaft([43,7,5*s],[48,16,9*s],1.2,.72,0x332719)
    body.shaft([48,16,9*s],[57,18,13*s],.72,.6,0x332719)
    for(let i=0;i<3;i++){
      const x=i*10, knee=[x-4,-12,17*s], ankle=[x+i*6-14,-21,14*s]
      body.shaft([x,-6,6*s],knee,1.79,1.12,0x4b321d)
      body.shaft(knee,ankle,1.27,1,0x302018)
      body.shaft(ankle,[ankle[0]+i*4-4,-27,12*s],1.1,.36,0x211a12)
      if(!i)body.oval(-10,-17,16*s,4.5,5,4.7,0xd79028,6)
    }
    const thin=new Surface()
    thin.plume([0,0,0],[-39,6,53*s],11,3,0xe4f5fa,0xf9f3dc,6,.3)
    thin.plume([0,0,0],[-45,5,30*s],8,2,0xe7e7d7,0xfaead9,6,.3)
    for(let i=0;i<3;i++) thin.shaft([0,0,0],[-34+i*3,9,(25+i*12)*s],.73,.24,0x856749,4)
    const mesh=thin.mesh(root,m.wing)
    mesh.position.set(12,13,s*9)
    wings.push({s,mesh})
  }
  body.mesh(root,m.fuzz)
  return (t,phase)=>{
    const flutter=sin(phase*2.6)>.87?.08:.84
    for(const {s,mesh} of wings)mesh.rotation.x=-s*(.52+flutter*cos(phase+tau*13.4*t))
  }
}


function carp(root,m,compact,seed){
  const body=new Surface()
  const [base,mark,accent]=[
    [0xe6d7b3,0xb2411d,0xdf692c],
    [0xd67c25,0xe9d492,0xa34f24],
    [0xb85b22,0xebbe7a,0xc16f25]
  ][Math.abs(Math.trunc(seed))%3]
  const rows=[[-32,1.5,0,3.7,2],[-22,1,0,5.6,3.2],[-10,0,0,10,6.3],
    [2,0,0,13,8.9],[18,0,0,14.1,10.4],[26,.3,0,13,9.7],[36,0,0,10.2,8.4],
    [44,-1,0,6.6,5.6],[49,-2,0,2.8,2.8],[50,-2,0,.2,.2]]
  const outline=[]
  rows.forEach((r,k)=>{
    if(k)for(let i=1;i<(compact?2:4);i++)outline.push(r.map((v,j)=>T.MathUtils.lerp(rows[k-1][j],v,i/(compact?2:4))))
    outline.push(r)
  })
  body.form(outline,compact?14:22,(k,j,u,v,p)=>{
    const f=sin(.235*p.x+sin(p.z*.36)+seed)+cos(p.z*.39+p.x*.081)+.68*sin(p.x*.48+p.z*.41+seed)
    return u<-.62?0xddcbaa:f>.31?mark:f>-.24?accent:base
  })
  // Broken rows of fine scale rims catch light along the dorsal surface.
  if(!compact)for(let j=2;j<outline.length-6;j+=2){
    const a=outline[j-1],b=outline[j]
    for(let k=-5;k<=5;k++){
      const u=(k+(j%4?.45:0))*.225
      const v=b[1]+cos(u)*(b[3]+.15)
      const z=sin(u)*(b[4]+.13)
      body.shaft([a[0],a[1]+cos(u-.08)*a[3],sin(u-.08)*a[4]],
        [b[0],v,z],.031,.16,k%2===0?0xdbb478:0xe7c398,3)
    }
  }
  for(const side of [-1,1]){
    body.oval(39,1.7,7*side,2.16,2.2,1.2,0xca9849)
    body.oval(39.5,1.85,7.75*side,1.41,1.39,.84,0x262318)
    body.oval(39.9,2.58,8.25*side,.37,.36,.3,0xdcd4bf,5)
    body.shaft([47,-2,side*4],[43,-6,side*9],.43,.1,0xe8ae73)
    // Pectoral and pelvic fins taper toward swept trailing edges.
    for(let j=0;j<2;j++){
      const x=j?23:0
      body.plume([x,-3,side*(j?8:6)],[x-12,-7,side*(j?19:14)],5,1,accent,mark,6,.48)
    }
    // Forked caudal fin.
    body.form([[-50,side*13,0,.16,.13],[-47,side*10,0,2,.48],[-41,side*6,0,5,.78],
      [-35,side*2,0,4.12,1.45],[-29,side+1,0,2.62,2.1]],8,(k,j)=>j%3===1?base:accent)
  }
  body.form([[-15,9,0,.2,.1],[-8,12,0,3.9,.61],[6,15,0,4.4,.9],[12,13,0,.32,.2]],6,accent)
  const mesh=body.mesh(root,m.scales),g=mesh.geometry
  const pos=g.getAttribute('position'), norm=g.getAttribute('normal')
  pos.setUsage(T.DynamicDrawUsage)
  norm.setUsage(T.DynamicDrawUsage)
  g.boundingSphere.radius+=17
  const rest=pos.array.slice(),normals=norm.array.slice()
  // Precompute the amplitude, phase delay and its axial derivative. Both
  // skin and fins move with the spine, with the strongest wave at the fork.
  const wave=new Float32Array(pos.count*4)
  for(let i=0;i<pos.count;i++){
    const x=rest[3*i],k=max(0,(30-x)/80),a=.047*x
    wave.set([k*k*sin(a),k*k*cos(a),.047*k*k*cos(a)-k*sin(a)/40,
      -.047*k*k*sin(a)-k*cos(a)/40],i*4)
  }
  return (t,phase)=>{
    const a=t*tau*1.31+seed,mag=12+3*sin(phase*3)
    const u=cos(a)*mag,v=sin(a)*mag
    for(let i=0,j=0;i<pos.array.length;i+=3,j+=4){
      const z=wave[j]*u+wave[j+1]*v, slope=wave[j+2]*u+wave[j+3]*v
      pos.array[i]=rest[i]-rest[i+2]*slope
      pos.array[i+2]=rest[i+2]+z
      norm.array[i]=normals[i]-normals[i+2]*slope
      norm.array[i+2]=normals[i+2]+normals[i]*slope
    }
    pos.needsUpdate=norm.needsUpdate=true
  }
}

export function wildlife(group,animals,wind,compact=false){
  const mat=(roughness,extra)=>new T.MeshStandardMaterial({vertexColors:true,roughness,...extra})
  const m={plume:mat(.68),satin:mat(.44,{metalness:.21}),eye:mat(.17),scales:mat(.32),fuzz:mat(.79),
    wing:mat(.21,{transparent:true,opacity:.54,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})}
  const all=animals.map(({kind,x,y,z,h,seed=0,reach=1})=>{
    const root=new T.Group()
    root.name=kind
    root.scale.setScalar(h/100)
    group.add(root)
    const fish=kind==='fish',bee=kind==='bee',little=kind==='fantail'
    const move=fish?carp(root,m,compact,seed):bee?honeybee(root,m,compact):bird(root,little,m,compact,seed)
    const speed=fish?.49:bee?1.41:little?1.83:1.61
    const sign=seed%2?-1:1
    const rx=fish?.31*reach:bee?.085:little?1.07:1.24, rz=fish?.19*reach:bee?.061:little?.55:.69
    return t=>{
      const phase=t*speed+seed*2.399963
      const u=cos(phase),v=sin(phase)
      const breeze=.5+.5*sin((wind?.value??0)*.54)
      const spread=bee?.53+.43*cos(phase*.75):1
      const lift=fish?.006:bee?.026:.155+breeze*.055
      const bank=fish?0:bee?.16:sign*(.33-.098*cos(phase*2))
      root.position.set(x+rx*u*spread,y+lift*sin(2*phase)+
        (bee?.013*sin(t*5.6+seed):0),z+rz*sign*v*spread)
      root.rotation.set(bank,-atan2(sign*rz*u,-rx*v),bee?-.28+.26*u:
        atan2(2*lift*cos(2*phase),hypot(rx*v,rz*u)),'YZX')
      move(t,phase)
    }
  })
  const animate=t=>{for(const update of all)update(t)}
  animate(0)
  return animate
}

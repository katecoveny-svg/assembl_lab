// Coastal garden, in metres. Only the principal planting positions are
// surveyed in image space. Each blade and branch grows in world space.
export function makePlanting({ T, scene, at, light, low = false }) {
  const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
  const {sin,cos,PI,abs,max,min} = Math
  let seed = 871019
  const rand = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296)
  const r = (a,b) => a+(b-a)*rand()
  const pick = a => a[Math.floor(a.length*rand())]
  const palette = new Map()
  function colour(hex) {
    if (!palette.has(hex)) palette.set(hex,new T.Color(hex))
    return palette.get(hex)
  }
  const group = new T.Group()
  group.name = 'Coastal garden'
  const wind = T.TSL && T.MeshPhongNodeMaterial ? T.TSL.uniform(0) : null
  const count = n => Math.ceil(n*(low ? .66 : 1))
  const batch = () => ({pos:[], rgb:[], index:[], uv:[], flex:[]})
  const timber = batch(), leaves = batch(), stone = batch(), earth = batch()
  // One rest frame per strap or shoot, shared by its two faces. Keeping
  // the original flex attribute also preserves the artist's stiffness map.
  const roots=[], axes=[], thickness=[]
  let anchor, strength, axis=V(), span
  function root(base,x,y,z,tip) {
    anchor=base
    strength=tip
    span=max(.015,Math.hypot(x,y,z))
    axis.set(x/span,y/span,z/span)
  }
  function vertex(b,p,col,k=1,s=0,t=.47) {
    const i = b.pos.length/3, c = colour(col)
    b.pos.push(p.x,p.y,p.z)
    b.rgb.push(c.r*k,c.g*k,c.b*k)
    if (b===leaves) {
      b.flex.push(s)
      roots.push(anchor.x,anchor.y,anchor.z,strength)
      axes.push(axis.x,axis.y,axis.z,span)
      thickness.push(t)
    }
    else b.uv.push(s,t)
    return i
  }
  function quad(b,a,c,d,e) { b.index.push(a,c,d,c,e,d) }
  function draw(b,material,name) {
    const g = new T.BufferGeometry()
    const attr = (key,arr,size) => g.setAttribute(key,new T.Float32BufferAttribute(arr,size))
    attr('position',b.pos,3)
    attr('color',b.rgb,3)
    if (b.uv.length) attr('uv',b.uv,2)
    if (b.flex.length) {
      attr('flex',b.flex,1)
      attr('leafBase',roots,4)
      attr('leafAxis',axes,4)
      attr('vein',thickness,1)
    }
    g.setIndex(b.index)
    g.computeVertexNormals()
    const mesh = new T.Mesh(g,material)
    mesh.name = name
    mesh.receiveShadow = true
    group.add(mesh)
  }

  // A parallel-transport frame lets bark follow the broad, twisting forks
  // without spiralling around a bend. The axial grain stays the same size.
  function branch(points,radii,sides=8,steps=9,shade=1) {
    const arc = new T.CatmullRomCurve3(points)
    let axis = V(0,0,1), prior, length = 0, last
    const u = rand(), v = rand(), copies = max(1,Math.round(2*PI*radii[0]/.57))
    for(let i=0; i<=steps; i++) {
      const t=i/steps, p=arc.getPoint(t), dir=arc.getTangent(t)
      if (prior) length+=p.distanceTo(prior)
      prior=p
      if (abs(dir.dot(axis))>.99) axis=V(1,0,0)
      axis.addScaledVector(dir,-dir.dot(axis)).normalize()
      const side=V().crossVectors(dir,axis)
      const f=t*(radii.length-1), h=min(Math.floor(f),radii.length-2)
      const rad=radii[h]+(radii[h+1]-radii[h])*(f-h)
      const start=timber.pos.length/3
      for(let j=0;j<=sides;j++) {
        const a=j*2*PI/sides
        const q=rad*(1+.065*sin(5*a+2*u+t)+.04*sin(3*a+14*t)+.035*cos(9*a-4*t))
        const pt=V().copy(p).addScaledVector(axis,q*cos(a)).addScaledVector(side,q*sin(a))
        const patch=sin(pt.x*14+6*pt.z)*sin(17*pt.y+9*pt.x)+.23*sin(72*pt.y+3*a)
        const lit=.84+.22*sin(6*a+t)+.13*cos(13*a-9*t)+.61*max(0,patch-.31)
        vertex(timber,pt,0xe1c8ad,lit*shade,j*copies/sides+u,length/.62+v)
        if(i && j) quad(timber,last+j-1,last+j,start+j-1,start+j)
      }
      last=start
    }
  }
  // Fine shoots taper to a terminal bud with a triangular woody section.
  function twig(p,end,width) {
    const axis=V().subVectors(end,p).normalize()
    const a=V().crossVectors(axis,abs(axis.x)<.9 ? V(1,0,0) : V(0,0,1)).normalize().multiplyScalar(width)
    const b=V().crossVectors(axis,a)
    const i=vertex(timber,p.clone().add(a),0xb7874f,.75,.3,.3)
    vertex(timber,p.clone().addScaledVector(a,-.5).addScaledVector(b,.87),0xa9825a,.9,.35,.31)
    vertex(timber,p.clone().addScaledVector(a,-.5).addScaledVector(b,-.87),0x836b50,.86,.39,.31)
    vertex(timber,end,0xb28751,1,.37,.67)
    timber.index.push(i,i+1,i+3,i+1,i+2,i+3,i+2,i,i+3)
  }
  // Each strap is swept through a bent centreline. The two flanks fold
  // independently around its raised midrib. Twisted tips catch grazing sun.
  function strap(base,a,len,width,reach,lift,curl,arch,tint,k,flex,n,fold=true) {
    const dx=cos(a), dz=sin(a)
    const twist=r(-1.05,1.05), wave=r(-.1,.1)*len, turn=r(-.3,.3)
    const stride=fold?3:2
    root(base,dx*len*reach,len*lift,dz*len*reach,flex)
    for (let j=0;j<=n;j++) {
      const t=j/n, bow=t*(1-t), bend=turn+twist*t*t
      const forward=len*(t*reach+bow*curl)
      const side=wave*(t*t+.17*sin(5*t))
      const x=base.x+dx*forward-dz*side, z=base.z+dz*forward+dx*side
      const y=base.y+len*(t*lift+bow*arch)
      const w=width*.5*(.8+.28*sin(PI*t))*(1-.985*t**3)
      const c=cos(bend)*w, s=sin(bend)*w
      const light=k*(.34+.8*Math.sqrt(t))*(1-.1*t*t)
      const m=flex*t*t
      const i=vertex(leaves,V(x-dz*c,y+s,z+dx*c),tint,light*.94,m,.14+.38*(1-t))
      if(fold) vertex(leaves,V(x+dx*.16*w,y+.33*w,z+dz*.16*w),tint,light*1.16,m,.96-.22*t)
      vertex(leaves,V(x+dz*c,y-s,z-dx*c),tint,light*.78,m,.21+.4*(1-t))
      if(j) {
        quad(leaves,i-stride,i-stride+1,i,i+1)
        if(fold) quad(leaves,i-2,i-1,i+1,i+2)
      }
    }
  }
  // Tī kōuka. The outer leaf bases persist as dry skirts below each rosette.
  function crown(u,v,d,size) {
    const p=at(u,v,d), scale=size*d/1185
    const live=[0x475320,0x78813b,0x686a23,0x425127,0x929540,0x344419,0x647434]
    const skirt=[0x876041,0xb09a70,0x584531,0x796344,0x6a5136,0x49321f]
    const phi=r(0,6)
    for(let i=0,n=count(69);i<n;i++) {
      const a=i*2.39996+phi, k=i/n
      const pt=V().copy(p).add(V(.047*cos(a),-.07-.16*k,.047*sin(a)))
      strap(pt,a,scale*r(.31,.81),r(.013,.041),r(.015,.30),-1,r(.06,.63),r(-.02,.25),
        pick(skirt),r(.6,1.7),r(.009,.028),4,false)
    }
    for(let i=0,n=count(137);i<n;i++) {
      const age=(i+.5)/n, a=phi+2.39996*i+r(-.16,.16)
      // Young spears stand in a tight tuft. Mature blades fan almost
      // horizontally, then fold under their own weight into a russet skirt.
      const stretch=scale*r(.78,1.15)*(.68+.32*sin(PI*age))
      const reach=.045+.9*sin(.04+age*3.01)
      const rise=1.01-2.13*age+r(-.12,.14)
      const tint=age>.91 && rand()<.36 ? pick(skirt) : pick(live)
      const pt=V().copy(p).add(V(.034*cos(a),.09*(1-age),.034*sin(a)))
      strap(pt,a,stretch,r(.029,.055),reach,rise,r(.07,.29)+.7*age,r(.42,1.19)+.5*age,
        tint,r(.88,1.74)*(1-.31*age)*(i%11===0?1.6:1),r(.011,.039),low?6:8,!low||i%3===0)
    }
  }
  const crotch=at(4,564,5.52)
  branch([at(-78,941,5.2),at(-32,727,5.34),crotch,at(-5,360,5.47),at(18,124,5.38),at(-11,-44,5.22)],
    [.235,.206,.171,.121,.091,.065],20,31)
  branch([at(-16,663,5.42),at(33,488,5.52),at(133,370,5.57),at(259,266,5.61),at(355,134,5.51),at(371,-22,5.45)],
    [.139,.126,.108,.086,.074,.053],16,27)
  branch([crotch,at(72,395,5.84),at(120,253,6.21),at(218,64,6.26),at(222,-18,6.35)],
    [.127,.095,.081,.058,.042],14,19,.77)
  branch([at(119,267,6.16),at(138,179,6.33),at(110,108,6.48)],[.073,.06,.047],10,9,.68)
  branch([at(257,265,5.61),at(334,205,5.88),at(415,161,6.04),at(438,35,6.05)],[.078,.068,.052,.046],12,13,.8)
  crown(-14,-38,5.22,226)
  crown(109,107,6.48,181)
  crown(222,-25,6.35,173)
  crown(236,112,6.28,184)
  crown(371,-24,5.45,245)
  crown(437,34,6.05,167)

  // Low mounded earth stops at the outside of the coping. The second run
  // descends towards the bay behind the terrace, beyond the glass corner.
  function bank(u,v,far=false) {
    const edge=685+.351*(u-340)
    const y=far ? min(-.41,-.68+.001*(u-400)) : -.19-.0004*max(0,v-edge)
    const d=(1.52-y)*1185/(v-449)
    return at(u,v,d)
  }
  function slope(far) {
    const m=far ? 16 : 37
    for(let i=0;i<=m;i++) {
      const u=far ? 346+22*i : -370+51*i
      let prev
      for(let j=0;j<=8;j++) {
        const v=far ? 614-.29*(u-346)+j*6 : max(603,685+.351*(u-340))+j*74
        const p=bank(u,v,far)
        p.y+=r(-.052,.04)
        const k=vertex(earth,p,pick([0x8c7944,0x645232,0x9e7b53,0x6e7641]),r(.72,1),p.x*.74,p.z*.72)
        if(i&&j) quad(earth,k-10,prev,k-9,k)
        prev=k
      }
    }
  }
  slope(false);slope(true)
  function boulder(u,v,w,h,angle) {
    const p=bank(u,v), length=-p.z/1185
    const g=new T.IcosahedronGeometry(1,low?2:4)
    const a=g.attributes.position, uv=g.attributes.uv
    const start=stone.pos.length/3
    for(let i=0;i<a.count;i++) {
      const q=V().fromBufferAttribute(a,i)
      const {x,y,z}=q
      const k=1+.071*sin(x*7+y*5+u)+.048*cos(12*z-x*6)+.023*sin(27*y+x*9)
      q.multiplyScalar(k)
      q.y=min(q.y,.75+.07*q.x+.035*cos(9*z))
      q.x=min(q.x,.88-.16*q.z)
      q.z=min(q.z,.83+.08*q.y)
      q.set(q.x*w,q.y*h,q.z*w*.56).multiplyScalar(length)
      q.applyAxisAngle(V(0,0,1),angle).add(p)
      vertex(stone,q,0xd6c9b4,.54+.67*max(0,y)+.09*k,uv.getX(i)*2.1,uv.getY(i)*1.36)
      stone.index.push(start+i)
    }
    g.dispose()
  }
  boulder(287,908,152,95,.29)
  boulder(349,952,121,74,.17)
  boulder(9,916,78,53,-.52)
  boulder(14,1011,174,138,.23)
  boulder(591,1012,141,116,-.39)
  boulder(316,785,104,62,-.29)

  // Phormium fans grow in opposed ranks. A few senescing leaves curl back
  // towards the ground. Tussocks around the roots have much finer blades.
  function flax(u,v,h,theta,far=false) {
    const p=bank(u,v,far), scale=-p.z*h/1185
    for(let fan=0;fan<3;fan++) {
      const phi=theta+fan*1.19
      const root=p.clone().add(V(r(-.11,.11),-.04,r(-.08,.08)))
      for(let i=0,n=count(12);i<n;i++) {
        const f=i/(n-1), a=phi+PI*(i%2)+r(-.13,.13)
        const t=.18+f*1.21
        const len=scale*r(.65,1.12)
        const col=pick(f>.81?[0x8c6030,0x463922,0x3c4518]:[0x67702c,0x494d25,0x515e22,0x293a1e,0x7d7435])
        strap(root,a,len,r(.05,.105),sin(t),cos(t),r(-.14,.17),.06+f*.54,col,r(.81,1.67),.016,5)
      }
    }
  }
  function tussock(u,v,h,far=false,compact=far) {
    const p=bank(u,v,far), size=-p.z*h/1185, phase=r(0,6.28)
    const straw=[0x976438,0x966b39,0xd7ad79,0xb6874f,0xb18a54,0x72421e,0x876337,0xc4a56b,0x624927]
    for(let j=0,n=count(compact?70:161);j<n;j++) {
      const a=phase+2.4*j, spread=Math.sqrt(rand()), blade=size*r(.61,1.08)
      const root=p.clone().add(V(.15*spread*size*cos(a),-.044,.15*spread*size*sin(a)))
      const col=pick(straw)
      const stem=j%13===0
      const x=.14+1.08*spread, y=1.04-1.13*spread*spread
      strap(root,a,blade*(stem?1.27:1),r(.003,.011)*(low?1.18:1),x,y,.17+spread*.07,.32+spread*1.87,
        col,r(.78,1.61)*(1.24-spread*.37),r(.007,.032),compact?3:5,false)

    }
  }
  flax(212,737,191,.09)
  flax(86,698,137,.66)
  flax(-27,825,222,.35)
  tussock(125,851,205)
  tussock(145,911,216)
  tussock(191,844,175)
  tussock(98,780,149)
  tussock(62,961,190)
  tussock(0,794,126)
  tussock(741,1034,164)
  tussock(682,997,127)
  tussock(336,727,79)
  tussock(420,609,62,true)

  // Leathery coastal leaves with a tapered heel, curved cross-section and
  // distinct lighter midrib. The distant crowns use a simpler folded tip.
  const greens=[0x283b21,0x485024,0x626931,0x516333,0x404824,0x697332,0x283617,0x324520]
  const silver=[0x384934,0x4a5732,0x3e513f,0x2e3d2e,0x6e774f,0x627050,0x354235,0x465744]
  function leaf(p,a,size,rise,c,k,close) {
    const x=cos(a)*size,z=sin(a)*size, w=close ? .235 : .32, y=rise*size
    root(p,x,y+.03*size,z,close?.007:.008)
    const v=vertex(leaves,p,c,k*.46,0,.88)
    const pt=(t,s,b)=>V(p.x+x*t+z*s,p.y+y*t+size*b,p.z+z*t-x*s)
    if(!close) {
      vertex(leaves,pt(.53,w,.17),c,k,.004)
      vertex(leaves,pt(.5,-w,.13),c,k*.7,.004)
      vertex(leaves,pt(1,0,.03),c,k*1.24,.008,.24)
      leaves.index.push(v,v+1,v+2,v+2,v+1,v+3)
      return
    }
    vertex(leaves,pt(.53,w,.19),c,k*.93,.003)
    vertex(leaves,pt(.51,0,.11),c,k*1.19,.004,.94)
    vertex(leaves,pt(.52,-w,.16),c,k*.72,.003)
    vertex(leaves,pt(1,0,.03),c,k*.96,.007,.18)
    leaves.index.push(v,v+1,v+2,v,v+2,v+3,v+1,v+4,v+2,v+2,v+4,v+3)
  }
  function shrub(u,v,h,far=false) {
    const p=bank(u,v,far), size=-p.z*h/1185
    for(let i=0,n=count(far?15:16);i<n;i++) {
      const a=i*2.4,q=r(.25,far?.71:.62), dx=cos(a)*q,dz=sin(a)*q
      const end=p.clone().add(V(dx,r(.64,1.17)*(1.17-q*.47),dz).multiplyScalar(size))
      const mid=p.clone().lerp(end,.57).add(V(.04,.037,-.026))
      branch([p,mid,end],[.018,.011,.0035],4,3,.62)
      for(let j=0;j<(far?3:5);j++) {
        const start=mid.clone().lerp(end,j*.22)
        const b=a+j*2.39
        const tip=start.clone().add(V(cos(b),r(.56,1.72),sin(b)).multiplyScalar(.19*size))
        twig(start,tip,.008)
        for(let q=0;q<7;q++) {
          const f=q/7
          const root=start.clone().lerp(tip,f)
          leaf(root,b+q*2.32,far?r(.125,.23):r(.059,.098),r(.05,1.22),pick(greens),r(.69,1.68)*(.49+f*.76),!far)
        }
      }
    }
  }
  shrub(451,905,168)
  shrub(534,972,163)
  shrub(602,1031,166)
  shrub(346,843,108)
  shrub(305,769,47)
  shrub(532,573,52,true)
  shrub(589,551,75,true)
  shrub(639,548,115,true)
  flax(482,589,52,1.24,true)

  // Wind-pruned pōhutukawa. Zig-zag secondaries carry overlapping, flattened
  // clusters of branchlets. Individual scarlet brushes sit above the canopy.
  function heart(p,d,c) {
    root(p,0,d,0,.005)
    const bottom=vertex(leaves,V(p.x,p.y-.11*d,p.z),c,.22)
    vertex(leaves,V(p.x,p.y+.43*d,p.z),c,.77,.005)
    for(let j=0;j<7;j++) {
      const a=j*PI*2/7, radius=d*r(.62,.93)
      const x=V(p.x+cos(a)*radius,p.y+d*r(.1,.3),p.z+sin(a)*radius*.74)
      const end=vertex(leaves,x,c,r(.4,.69),.003)
      const next=j===6 ? bottom+2 : end+1
      leaves.index.push(bottom,end,next,bottom+1,next,end)
    }
  }
  function spray(origin,diameter,facing=0) {
    const d=diameter
    heart(origin,d*.74,pick(silver))
    for(let i=0,n=count(13);i<n;i++) {
      const phase=i*2.39996, reach=Math.sqrt(rand())
      const a=phase+facing
      const mid=origin.clone().add(V(cos(a)*d*reach,d*(.44-.31*reach+r(-.13,.16)),sin(a)*d*reach*.76))
      const tip=mid.clone().add(V(r(-.08,.14),r(.08,.23),r(-.08,.08)))
      twig(origin,tip,.015)
      for(let j=0;j<(low?5:6);j++) {
        const k=j/6
        const p=mid.clone().lerp(tip,k)
        leaf(p,a+j*2.37,r(.094,.155),r(-.18,1.12),pick(silver),(.75+.62*k)*r(.74,1.75),false)
      }
      if(rand()<.095) {
        for(let j=0;j<4;j++) {
          const a=2.39*j
          strap(tip,a,r(.056,.116),.022,.36,r(.27,.86),.18,.05,pick([0xd54a24,0xea6432,0xb52f18]),1.45,.006,2,false)
        }
      }
    }
  }
  function windswept(points,canopy,scale) {
    const base=points.map(([u,v,z])=>at(u,v,z))
    branch(base,base.map((_,i)=>scale*(.18-.139*i/(base.length-1))),9,15,.67)
    for(const [u,v,d,size,index] of canopy) {
      const p=at(u,v,d), root=base[index]
      const bend=root.clone().lerp(p,.38).add(V(r(-.16,.16),r(-.23,.12),r(-.17,.17)))
      const elbow=bend.clone().lerp(p,.59).add(V(.17,-.13,-.1))
      branch([root,bend,elbow,p],[.067*scale,.045*scale,.026*scale,.009],6,7,.77)
      const radius=d*size/1185
      for(let n=0;n<8;n++) {
        const b=n*2.4
        const offset=n/8
        const tip=p.clone().add(V(cos(b)*radius*offset,radius*(.38-.4*offset+r(-.07,.12)),sin(b)*radius*offset*.69))
        const q=elbow.clone().lerp(tip,.58).add(V(r(-.1,.16),-.08,r(-.09,.11)))
        branch([elbow,q,tip],[.026*scale,.016*scale,.004],3,2,.76)
        spray(tip,radius*r(.36,.56),b)
      }
    }
  }
  windswept([[63,695,11.79],[114,602,11.98],[154,569,12.04],[172,509,12.19],[210,477,12.56],[226,420,12.81]],[
    [35,455,11.45,76,1],[86,478,12.62,64,2],[124,420,12.88,67,3],
    [192,409,12.5,68,3],[244,410,12.91,67,4],[287,445,12.48,61,4],
    [340,461,13.11,52,3],[230,500,11.97,52,2],[153,487,11.54,65,1]
  ],1)
  windswept([[545,583,19.32],[595,511,19.84],[613,468,20.11],[652,419,19.91]],[
    [600,454,19.46,42,1],[610,436,19.76,45,1],[661,379,20.25,51,2],
    [636,453,19.48,59,1],[662,404,19.95,62,2],[613,485,20.45,48,1],
    [666,454,19.45,52,2],[698,437,19.72,60,3]
  ],1.13)

  // Long console and phone crops reveal a deeper strip of the lower bank.
  // Work back from the outside face of the pool, dropping each root ball
  // under its lip so no root or boulder can break the water surface.
  for(let j=0;j<7;j++) {
    const u=723+j*107, v=685+.351*(u-340)
    const h=149+j%3*24
    if(j%2) flax(u+24,v+180,h*1.24,.82)
    else shrub(u+48,v+193,h)
    tussock(u,v+138,h)
    boulder(u+28,v+225,109,78,.26)
  }
  tussock(811,1019,179)
  shrub(937,1101,146)
  tussock(944,1083,160)
  // Staggered masses behind the terrace conceal the base of the old tree.
  for(let j=0;j<6;j++) {
    const u=422+42*j, v=617-.28*(u-346)
    const p=bank(u,v,true)
    const size=-p.z/1185
    for(let k=0;k<5;k++) {
      const origin=p.clone().add(V(r(-14,14),r(2,16),r(-9,9)).multiplyScalar(size))
      spray(origin,size*r(18,32))
    }
  }
  // Cushion plants hold soil around the trunk and across the bank toe.
  for (const [u,v,h] of [[-135,677,109],[-71,676,122],[329,995,96],[507,1005,128],[698,1049,109]]) {
    tussock(u,v,h)
  }
  for (let j=0;j<13;j++) {
    const u=545+j*10
    const root=bank(u,628-.29*(u-346),true)
    const size=-root.z/1185
    spray(root.clone().add(V(0,.09,0)),size*r(21,33))
  }
  // On the outward orbit, the lee of the trunk comes into view.
  flax(-108,746,148,.54)
  // The buttress runs well below the deepest ground vertex. Fluted root
  // shoulders meet the soil at different depths on the sloping side.
  const collar=at(-57,835,5.25)
  const foot=V(collar.x-.068,-1.15,collar.z+.07)
  branch([foot,V(foot.x,-.36,foot.z),collar,at(-44,755,5.31)],
    [.36,.312,.233,.184],16,12,.67)
  for(let i=0;i<7;i++) {
    const a=i*2*PI/7
    const base=collar.clone().add(V(.19*cos(a),-.055,.19*sin(a)))
    const root=base.clone().add(V(.36*cos(a),-.68,.36*sin(a)))
    const midpoint=base.clone().lerp(root,.55).add(V(.045,.064,0))
    branch([at(-47,778,5.3),base,midpoint,root],[.112,.099,.071,.034],7,7,.61)
  }
  tussock(-98,928,163)
  tussock(-58,960,132)
  // An outward fork carries the lower rosette. Join it to the parent
  // in depth as well as in projection when looking along the terrace.
  branch([at(120,253,6.21),at(174,215,6.26),at(223,174,6.31),at(236,112,6.28)],
    [.069,.063,.055,.047],10,10,.76)
  // Stagger low clumps over the bank lip. They break the hard land/sea
  // silhouette but leave the outlook across the pool clear.
  for(const [u,v,h] of [[-160,624,87],[-79,626,74],[4,626,96],[79,633,64],
    [139,628,73],[199,656,57],[254,672,46]])tussock(u,v,h,false,true)
  flax(-121,635,118,1.48)
  tussock(391,613,42,true)
  tussock(666,527,49,true)
  const flags={vertexColors:true,side:T.DoubleSide}
  const bark=new T.MeshStandardMaterial({...flags,roughness:.96})
  const rock=new T.MeshStandardMaterial({...flags,roughness:.86})
  const soil=new T.MeshLambertMaterial(flags)
  const leafOptions={...flags,shininess:17,specular:0x141308}
  const blade=wind?new T.MeshPhongNodeMaterial(leafOptions):new T.MeshPhongMaterial(leafOptions)
  if(wind) {
    // TSL adaptations of foliage.glsl and transfer.glsl (MIT, see
    // SHADER-NOTICES.txt). The frame is expressed in object space, metres.
    const {positionGeometry,normalGeometry,attribute,vec3,dot,cross,normalize,
      varying,sin,cos,smoothstep,float,exp,transformNormalToView,faceDirection}=T.TSL
    const base=attribute('leafBase','vec4'),stem=attribute('leafAxis','vec4')
    const flex=attribute('flex','float'),vein=attribute('vein','float')
    const axis=stem.xyz
    // Convert the original quadratic flex envelope into normalised distance
    // along the blade. Unlike projected height, this works for hanging tips.
    const u=flex.div(base.w).clamp(0,1).sqrt()
    const s=flex.div(base.w).mul(float(3).sub(u.mul(2)))
    const slope=u.mul(float(1).sub(u)).mul(6).div(stem.w)
    const breeze=vec3(.91,.075,.407)
    const bendAxis=normalize(breeze.sub(axis.mul(dot(axis,breeze))))
    function foliageWindGust() {
      // A seven-second wind front crosses neighbouring shrubs together.
      // Four harmonics use two trig calls and angle-doubling identities.
      const phase=wind.mul(2*PI/7.3).sub(dot(base.xyz,vec3(.48,.084,.22)))
      const c=cos(phase),h=sin(phase)
      const c2=c.mul(c).mul(2).sub(1),h2=h.mul(c).mul(2)
      function harmonic(n,cn,sn) {
        const ratio=n/3.35,re=1-ratio*ratio,loss=.48*ratio
        return cn.mul(re).add(sn.mul(loss)).div(re*re+loss*loss)
      }
      const bend=float(35).sub(harmonic(1,c,h).mul(56))
        .add(harmonic(2,c2,h2).mul(28))
        .sub(harmonic(3,c2.mul(c).sub(h2.mul(h)),h2.mul(c).add(c2.mul(h))).mul(8))
        .add(harmonic(4,c2.mul(c2).mul(2).sub(1),h2.mul(c2).mul(2))).mul(.79/128)
      const load=float(.5).sub(c.mul(.5)).pow(4).mul(.79)
      const flutter=smoothstep(.18,.76,load)
      const edge=phase.mul(8).add(dot(base.xyz,vec3(9,21,17))).add(axis.x.mul(3))
      const roll=load.mul(.16).add(flutter.mul(.43).mul(sin(edge.sub(.55))))
      const ripple=flutter.mul(sin(edge.sub(1.18)))
      return {bend:bend.mul(1.48).add(ripple.mul(.18)).add(sin(phase.mul(2)).mul(.16)).mul(base.w),
        roll:roll.mul(.25)}
    }
    const pose=foliageWindGust()
    const angle=pose.roll.mul(s)
    const c=cos(angle),h=sin(angle)
    const rest=positionGeometry.sub(base.xyz)
    const arm=rest.sub(axis.mul(dot(rest,axis)))
    const radial=arm.mul(c).add(cross(axis,arm).mul(h))
    function foliageDeformPoint() {
      // Zero flex gives an exact identity for vertices attached to bark.
      return positionGeometry.add(radial.sub(arm)).add(bendAxis.mul(pose.bend.mul(s)))
    }
    function foliageDeformNormal() {
      // Inverse-transpose shear for the same bend and twist as the position.
      const n=normalGeometry
      const rolled=n.mul(c).add(cross(axis,n).mul(h))
        .add(axis.mul(dot(axis,n).mul(float(1).sub(c))))
      const shear=cross(axis,radial).mul(pose.roll).add(bendAxis.mul(pose.bend)).mul(slope)
      return normalize(rolled.sub(axis.mul(dot(rolled,shear))))
    }
    function leafBeerTransmittance(pigment,absorption,mask) {
      return pigment.mul(exp(absorption.mul(mask).negate()))
    }
    blade.positionNode=foliageDeformPoint()
    const normal=varying(foliageDeformNormal())
    blade.normalNode=transformNormalToView(normalize(normal))
    // Light passing through a thin edge is warmer than the thick midrib.
    // Match the pavilion sun and fade transmitted radiance at dusk.
    const sun=normalize(vec3(-9,6,4))
    const through=dot(normalize(normal),sun).mul(faceDirection).negate().max(0)
    const daylight=light?float(1).sub(light.mul(.91)):float(1)
    const tissue=leafBeerTransmittance(varying(attribute('color','vec3')),
      vec3(1.4,.84,2.3),varying(vein))
    blade.emissiveNode=tissue.mul(vec3(1.21,1.08,.61)).mul(through.mul(.87).add(.085)).mul(daylight)
  }
  draw(timber,bark,'Bark · forks and branchlets')
  draw(stone,rock,'Lichen · coastal greywacke')
  draw(earth,soil,'Garden · terrace and outer bank')
  draw(leaves,blade,'Foliage · blades, fronds and brushes')
  scene.add(group)
  const loader = new T.TextureLoader()
  async function surface(material,file,shade) {
    // Keep the vertex-shaded surface if the texture is unavailable.
    material.color.setHex(shade)
    let retired=false
    const release=()=>{ retired=true }
    material.addEventListener('dispose',release)
    try {
      const texture=await loader.loadAsync(new URL('../tex/'+file+'.webp',import.meta.url).href)
      if(retired) { texture.dispose(); return }
      texture.colorSpace=T.SRGBColorSpace
      texture.wrapS=texture.wrapT=T.RepeatWrapping
      texture.anisotropy=low?1:4
      material.color.setHex(0xffffff)
      if (material===rock) { soil.map=texture; soil.needsUpdate=true }
      material.map=texture
      material.bumpMap=texture
      material.bumpScale=material===rock ? .045 : .018
      material.needsUpdate=true
    } catch {
      // The geometry and its base pigment are already in the scene.
    } finally {
      material.removeEventListener('dispose',release)
    }
  }
  const ready=Promise.all([
    surface(bark,'bark-col',0x876f5f),
    surface(rock,'mossrock-col',0x6a685b)
  ])
  return {ready,update(time) { if(wind)wind.value=time }}
}

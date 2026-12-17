// The long table. Local +Z faces the water, the seats on the near side
// face -Z. All joinery is in metres. Each finish is batched once per lift.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=(...p)=>new T.Vector3(...p)
const up=V(0,1,0), pi=Math.PI
const clamp=t=>Math.max(0,Math.min(1,t))
const rise=(t,a,b)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)}
const stone=0xf2ecdc, bone=0xfffbf0, black=0x35322f, bronze=0xd4b48b
const linen=0xfff8e8, olive=0x80754e, sea=0x1e5256

// Parts stay indexed, with tint, texture scale and orientation baked once.
// Repeated chairs and place settings share both geometry and draw calls.
function kit(low,dark=1){
  const buckets=new Map()
  function part(kind,g,tint,x,y,z,fu=1,fv=1,offset=0,turn=false){
    const count=g.attributes.position.count
    const colours=new Float32Array(count*3),c=new T.Color(tint)
    if(kind==='oak')c.multiplyScalar(dark)
    const uv=g.attributes.uv
    for(let i=0;i<count;i++){
      c.toArray(colours,3*i)
      const u=uv.getX(i),v=uv.getY(i)
      uv.setXY(i,(turn?v:u)*fu+offset,(turn?u:v)*fv+.28*offset)
    }
    g.setAttribute('color',new T.BufferAttribute(colours,3))
    if(!g.index)g.setIndex(Array.from({length:count},(_,i)=>i))
    g.translate(x,y,z)
    if(!buckets.has(kind))buckets.set(kind,[])
    buckets.get(kind).push(g)
  }
  function pad(kind,c,x,y,z,w,h,d,r=0,offset=0,angle=0){
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    if(angle)g.rotateY(angle)
    const factor=kind==='oak'?.64:1.92
    part(kind,g,c,x,y,z,Math.max(w,.14)*factor,Math.max(d,h)*factor,offset)
  }
  function post(kind,c,p,q,r1,r2=r1,n=low?6:8){
    const a=V(...p),b=V(...q),len=a.distanceTo(b),centre=a.clone().lerp(b,.5)
    const g=new T.CylinderGeometry(r2,r1,len,n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,b.sub(a).normalize()))
    part(kind,g,c,...centre.toArray(),len,.25,p[0]*.3,true)
  }
  function rail(kind,c,points,r,n,radial=low?5:8,closed=false){
    const line=new T.CatmullRomCurve3(points.map(p=>V(...p)),closed)
    const g=new T.TubeGeometry(line,n,r,radial,closed)
    part(kind,g,c,0,0,0,.95,.12)
  }
  function thrown(kind,c,x,z,points,n=low?14:24){
    const g=new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n)
    part(kind,g,c,x,0,z)
  }
  function shade(x,y,z,w,d,tint=0x21160e){
    const g=new T.PlaneGeometry(w,d)
    g.rotateX(-pi/2)
    part('shade',g,tint,x,y,z)
  }
  function pieces(){
    return Array.from(buckets,([kind,items])=>{
      const geometry=mergeGeometries(items)
      for(const g of items)g.dispose()
      return {kind,geometry}
    })
  }
  return {part,pad,post,rail,thrown,shade,pieces}
}

function joinery(low,L){
  const {post,pad,shade,part,pieces}=kit(low)
  // Linen runner over a round-over, settling in loose folds at both ends.
  const edge=L*.5
  const side=[[edge-.2,.003],[edge-.04,.003],[edge-.013,.003],[edge-.004,0],
    [edge+.002,-.006],[edge+.004,-.014],[edge+.006,-.057],[edge+.01,-.16],
    [edge+.016,-.228],[edge+.018,-.236],[edge+.019,-.24],[edge+.02,-.259]]
  const profile=[...side.map(([a,b])=>[-a,b]).reverse(),[0,.003],...side]
  const cols=profile.length-1,rows=low?9:19
  const runner=new T.PlaneGeometry(1,1,cols,rows)
  const dye=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const id=i+j*(cols+1),u=j/rows
    const [a,b]=profile[i],fall=Math.max(0,-b/.259)
    const wr=.013*Math.sin(u*9.2+.8)+.009*Math.sin(u*17-.2)
    runner.attributes.position.setXYZ(id,a+wr*fall,b+fall*.006*Math.sin(u*6)+.00065*Math.sin(22*u+a*6),(u-.5)*(.174+.026*fall))
    runner.attributes.uv.setXY(id,(a+Math.sign(a)*Math.max(-b,0))*1.3,u)
    const edge=Math.min(i,cols-i)
    dye.push(edge===1||edge===3?.36:1)
  }
  runner.computeVertexNormals()
  part('cloth',runner,0xffefd7,0,.755,0,1,.29)
  const rgb=runner.attributes.color
  dye.forEach((f,i)=>rgb.setXYZ(i,f*rgb.getX(i),f*rgb.getY(i),f*rgb.getZ(i)))
  // Five matched oiled teak boards, narrow shadow lines, soft eased edges.
  const boards=[0xf2c598,0xfad6ac,0xf5cda0,0xffdcaf,0xf4cd9f]
  boards.forEach((tint,i)=>pad('oak',tint,0,.727,(i-2)*.182,L,.056,.178,.009,.31*i))
  for(const s of [-1,1]){
    pad('oak',0xc1936d,0,.668,s*.295,L-.22,.074,.042,.005,s*.2)
  }
  const stations=L>3.65?[-1,0,1]:[-1,1]
  for(const k of stations){
    const x=k*(L*.5-(L>1.8?.29:.2))
    pad('oak',0xd5a57b,x,.637,0,.092,.059,.755,.007,x)
    for(const s of [-1,1]){
      const z=.342*s
      // A slight outward rake clears knees and keeps the long stretcher inboard.
      const a=[x,.012,z],b=[x,.644,s*.118]
      post('oak',0xe2ac7c,a,b,.046,.057,low?7:10)
      post('metal',0x827464,[x,0,z],[x,.016,z],.045,.044)
      shade(x,.003,z,.34,.30)
    }
  }
  pad('oak',0xca9469,0,.28,0,L-.33,.07,.075,.007,.25)
  for(const k of stations)pad('oak',0xd3a475,k*(L*.5-(L>1.8?.29:.2)),.28,0,.07,.052,.56,.005)
  shade(0,.0015,0,L+1.1,2.9)
  return pieces()
}

function chair(low){
  const {part,post,pad,rail,shade,pieces}=kit(low,.51)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const x=s*.222,z=t*.224
      post('oak',0xe0b084,[x,.003,z],[s*.186,.397,t*.182],.014,.022)
      post('metal',black,[x,.001,z],[x,.012,z],.014)
      shade(x,.0021,z,.157,.146)
    }
    post('oak',0xdba978,[s*.217,.181,-.206],[s*.217,.171,.207],.010)
    post('oak',0xf4c491,[s*.218,.393,.171],[s*.23,.791,.127],.022,.017)
    post('oak',0xe2b284,[s*.218,.39,-.164],[s*.231,.633,-.064],.019,.016)
    pad('oak',0xe7b284,0,.392,s*.174,.39,.043,.042,.009,.12)
  }
  pad('oak',0xe6b07c,0,.411,0,.455,.033,.433,.014,.31)
  pad('cloth',linen,0,.45,-.008,.404,.066,.433,.031,.1)
  if(!low){
    const cushion=[]
    for(let i=0;i<4;i++){
      const sign=i%2?-1:1,k=i<2?1:-1
      for(let j=0;j<=3;j++){
        const angle=(i+j/3)*pi/2
        cushion.push([k*sign*.169+.033*Math.cos(angle),.452,-.008+k*.182+.034*Math.sin(angle)])
      }
    }
    rail('cloth',0xccbf9d,cushion,.002,40,4,true)
  }
  // Steam-bent crescent and a pair of continuous arms, then crossed cords
  // between the lower and upper rails. Real openings let light through.
  const arc=(u,h)=>{
    const a=(u-.5)*2.42
    return [.244*Math.sin(a),h+.038*Math.cos(a),(.238+(h-.61)*.13)*Math.cos(a)+.014]
  }
  for(const [h,r] of [[.603,.014],[.776,.021]]){
    const pts=Array.from({length:9},(_,i)=>arc(i/8,h))
    rail('oak',0xf9d5aa,pts,r,low?11:16)
  }
  for(const s of [0,1]){
    const x=s?.23:-.23
    rail('oak',0xffdaaa,[[x,.635,-.097],[x,.641,-.044],[x,.68,.048],arc(s,.776)],.019,low?6:9)
    post('oak',0xf7c698,arc(s,.603),arc(s,.776),.015)
    part('oak',new T.SphereGeometry(.019,low?6:9,5),0xf4ce9c,x,.635,-.097)
    part('oak',new T.SphereGeometry(.021,low?6:9,5),0xf4ce9c,...arc(s,.776))
    if(!low)post('metal',0xab8f68,[x,.643,-.061],[x,.656,-.061],.005)
  }
  const count=low?14:24
  for(let i=0;i<count;i++){
    const a=arc(i/count,.604),b=arc((i+1)/count,.775)
    post('cloth',i%2?0xbb996a:0xcdac7d,a,b,low?.007:.005,low?.007:.005,4)
    if(!low)post('cloth',0xa58c68,arc((i+1)/count,.604),arc(i/count,.775),.0035,.0035,4)
  }
  shade(0,.002,0,.86,.96)
  return pieces()
}

function setting(low){
  const {part,pad,post,thrown,shade,pieces}=kit(low)
  const d=.268
  // Hand-thrown dinnerware with a foot, an underglaze rim and a saucer.
  shade(0,.001,d,.53,.53)
  thrown('pot',sea,0,d,[[0,.002],[.08,.002],[.145,.017],[.148,.023],[.144,.024],[.086,.009],[0,.009]])
  thrown('pot',bone,0,d,[[0,.01],[.073,.01],[.093,.014],[.118,.026],[.117,.031],[.112,.032],[.086,.016],[0,.016]])
  // A rolled linen napkin pinched at the bronze ring. The pleats
  // widen and settle over the rim, following the weight of the cloth.
  shade(0,.017,d,.183,.333)
  const frills=low?10:16,rings=low?6:10
  const linenRoll=new T.PlaneGeometry(1,1,frills,rings+2)
  for(let j=0;j<=rings+2;j++)for(let i=0;i<=frills;i++){
    const t=2*clamp((j-1)/rings)-1,a=2*pi*i/frills
    const end=j===0||j===rings+2
    const r=.023+.029*Math.pow(Math.abs(t),.83)
    const height=.023-.011*Math.abs(t)
    const fold=1+.132*Math.cos(4*a-.4*t)
    const x=Math.cos(a)*r*fold
    const y=(end?0:height*Math.sin(a)*fold)+.042-.001*t*t
    const z=(end?.102:.107)*t+.006*t*t*Math.cos(a)
    linenRoll.attributes.position.setXYZ(i+j*(frills+1),x-.14*z,y,d+z+.14*x)
  }
  linenRoll.computeVertexNormals()
  part('cloth',linenRoll,0xd77b4f,0,0,0,.4,.47)
  const ring=new T.CylinderGeometry(.028,.028,.021,low?10:18,1,true)
  ring.rotateX(pi*.5);ring.rotateY(-.14)
  part('metal',ring,bronze,0,.042,d)
  if(!low){
    post('leaf',olive,[-.013,.065,d+.026],[.021,.068,d-.084],.0016,.001,4)
    for(let i=0;i<5;i++){
      const sprig=new T.SphereGeometry(1,4,3)
      const k=i%2?-1:1
      sprig.scale(.006,.001,.016)
      sprig.rotateY(.87*k)
      part('leaf',sprig,i%2?0x4c662e:0x819747,.002+.005*i-.008*k,.068,d-.026-.014*i)
    }
  }
  // Knife and fork sit on opposing sides. Real tines on desktop.
  for(const s of [-1,1]){
    post('metal',bronze,[s*.177,.006,d-.013],[s*.177,.006,d+.098],.004,.006)
    shade(s*.177,.00088,d,.039,.29)
    pad('metal',bronze,s*.177,.009,d-.033,.008,.005,.056)
  }
  pad('metal',0xf3dbb6,.173,.009,d-.066,.017,.003,.094)
  pad('metal',bronze,-.177,.01,d-.06,.024,.005,.025,low?0:.0023)
  for(let i=-1.5;i<2;i++)pad('metal',bronze,-.177+.0066*i,.013,d-.083,.0028,.0025,.029)
  // Air-thin, reflective stemware. Profile is hollow and open at the lip.
  const n=low?13:20
  const glass=.137
  thrown('glass',0xecffff,.163,glass,[[0,.001],[.033,.001],[.032,.004],[.004,.007],[.003,.094],
    [.017,.099],[.032,.107],[.042,.126],[.043,.145],[.034,.197],[.032,.197]],n)
  if(!low){
    thrown('glass',0xe69c4c,.163,glass,[[0,.099],[.014,.1],[.029,.108],[.038,.125],[0,.126]],n)
    thrown('glass',0x708e84,.236,.218,[[0,.001],[.032,.001],[.036,.091],[.033,.091]],n)
  }
  shade(.163,.0012,glass,.101,.094)
  return pieces()
}

function styling(low,L){
  const {part,post,thrown,shade,pieces}=kit(low)
  // A short glazed vase with a pinched neck. Keep everything below the lamps.
  const x=L>1.5?-.124:0
  shade(x,.001,0,.28,.261)
  thrown('pot',0x15494e,x,0,[[0,.002],[.064,.002],[.071,.012],[.085,.089],[.084,.123],[.074,.159],
    [.036,.211],[.035,.249],[.039,.256],[.031,.257],[.028,.214],[.04,.188],[0,.18]],low?18:36)
  const sprays=low?6:8
  for(let i=0;i<sprays;i++){
    const theta=i*2.4+.8,spread=(.145+.105*Math.cos(i*1.46))
    const tip=V(x+Math.cos(theta)*spread,.59+.11*Math.sin(i*2.17),Math.sin(theta)*spread*.69)
    const base=V(x,.206,0),joint=V(x+Math.cos(theta)*.016,.29,Math.sin(theta)*.017)
    post('leaf',0x665233,base.toArray(),joint.toArray(),.003,.002,5)
    post('leaf',0x5d5238,joint.toArray(),tip.toArray(),.0025,.001,5)
    const count=low?9:13
    for(let j=0;j<count;j++){
      const start=joint.clone().lerp(tip,.17+.81*j/count)
      const angle=theta+Math.sin(j)*1.4+j*2.24
      const g=new T.SphereGeometry(1,low?4:6,low?3:4)
      g.scale(.015,.002,.041)
      g.translate(0,0,.035)
      g.rotateZ(Math.cos(angle)*.61)
      g.rotateX(-.47-.3*Math.sin(i+j))
      g.rotateY(angle)
      part('leaf',g,[0x879457,0x667745,0x7c895b,0x4e662d][(i*7+j)%4],...start.toArray())
    }
  }
  if(L>1.5){
    // Fresh lemons and a shallow footed serving bowl.
    const bx=.269
    shade(bx,.001,0,.31,.26)
    thrown('pot',stone,bx,0,[[0,.003],[.062,.003],[.064,.016],[.11,.046],[.129,.086],[.122,.09],[.092,.046],[0,.024]])
    for(let j=0;j<6;j++){
      const a=j*1.2566,r=j===5?0:.062
      const fruit=new T.SphereGeometry(1,low?7:11,low?5:7)
      fruit.scale(.037,.035,.047)
      fruit.rotateZ(.26);fruit.rotateY(a)
      part('leaf',fruit,[0xefab1e,0xf0cd30,0xe9b02b][j%3],bx+r*Math.cos(a),j===5?.127:.083,r*Math.sin(a))
    }
  }
  // Rechargeable table lamps. The glowing underside sits inside a spun
  // bronze shade, with no point lights or per-lamp shadow passes.
  for(const side of [-1,1]){
    const c=side*(L*.5-.16)
    shade(c,.001,0,.19,.19)
    thrown('metal',bronze,c,0,[[0,0],[.064,0],[.062,.012],[.009,.017],[.007,.218],[0,.22]])
    thrown('bulb',0xffedcf,c,0,[[0,.217],[.076,.217],[.074,.237],[0,.237]])
    thrown('metal',0xaf8656,c,0,[[.074,.214],[.081,.216],[.077,.235],[.056,.262],[.024,.276],[0,.278]])
    part('pool',new T.PlaneGeometry(.43,.41).rotateX(-pi/2),0xffcf8b,c,.0014,0)
  }
  return pieces()
}

// A contact kernel prevents the feet floating when the overhang blocks
// direct light. All shadows and pools of lamp light share this one map.
function falloff(){
  const n=64,data=new Uint8Array(n*n*2)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const d=((i+.5)/n-.5)**2+((j+.5)/n-.5)**2
    data[2*(j*n+i)+1]=Math.round(255*Math.max(0,1-4*d)**3)
  }
  const t=new T.DataTexture(data,n,n,T.RGFormat)
  t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
}
function finishes(tex,low,kernel){
  const standard=options=>new T.MeshStandardMaterial({vertexColors:true,...options})
  const airy=(add=false)=>new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,opacity:add?.15:.57,
    blending:add?T.AdditiveBlending:T.NormalBlending,
    alphaMap:kernel
  })
  const glass=standard({color:0xe8f4ff,transparent:true,depthWrite:false,roughness:.062,metalness:.17,opacity:.19,side:T.DoubleSide,forceSinglePass:true})
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
      diffuseColor.a=clamp(opacity+.72*rim+.15*length(outgoingLight),.16,.94);
      outgoingLight+=.28*rim;
      #include <opaque_fragment>
    `)
  }
  return {
    oak:standard({map:tex('cedar.webp'),roughness:.43}),
    cloth:standard({map:tex('rough_linen.webp'),side:T.DoubleSide,normalMap:low?null:tex('rough_linen-n.webp',1,1,true),normalScale:new T.Vector2(.41,.41),roughness:.85}),
    metal:standard({metalness:.84,roughness:.24}),
    pot:standard({roughness:.23}),
    leaf:standard({roughness:.65}),
    bulb:standard({emissive:0xffb05e,emissiveIntensity:.32,roughness:.72}),
    shade:airy(),pool:airy(true),glass
  }
}

export function furniture(ctx){
  const {group,layout,plan,low,tex}=ctx
  const spec=plan.pavilion,p=layout.pavilion
  if(!spec||!p)return {update(){}}
  const seats=spec.seats
  const count=Math.ceil(seats/2)
  const L=Math.min(spec.width-1.6,Math.max(1.26,count*.63+.14))
  const z=p.z+(spec.depth<4.2?.10:0)
  const kernel=falloff(),mats=finishes(tex,low,kernel)
  const table=new T.Group(),stillLife=new T.Group()
  group.add(table,stillLife)
  group.position.set(p.x,0,z)
  stillLife.position.y=.759
  function attach(target,parts,label,n=0){
    return parts.map(({kind,geometry})=>{
      const mesh=n?new T.InstancedMesh(geometry,mats[kind],n):new T.Mesh(geometry,mats[kind])
      mesh.name=label+' · '+kind
      const lit=!mats[kind].transparent
      mesh.castShadow=lit;mesh.receiveShadow=lit
      if(n)mesh.frustumCulled=false
      if(kind==='shade')mesh.renderOrder=1
      if(kind==='pool')mesh.renderOrder=2
      if(kind==='glass')mesh.renderOrder=3
      target.add(mesh)
      return mesh
    })
  }
  attach(table,joinery(low,L),'Teak trestle')
  attach(stillLife,styling(low,L),'Cut stems and table lamps')
  const chairs=attach(group,chair(low),'Bentwood chair',seats)
  const settings=attach(group,setting(low),'Place setting',seats)
  const repeated=[...chairs,...settings]
  const chairTransform=new T.Object3D()
  const anchors=Array.from({length:seats},(_,i)=>{
    const near=i%2===0,n=near?count:seats-count
    const sign=near?1:-1
    const spacing=Math.min(.675,(L-.14)/Math.max(1,n))
    return {x:(Math.floor(i*.5)-(n-1)*.5)*spacing,d:sign,angle:near?0:pi}
  })
  function lift(parts,i,x,y,z,yaw,s){
    chairTransform.position.set(x,y,z)
    chairTransform.rotation.set(0,yaw,0)
    chairTransform.scale.setScalar(Math.max(s,.0001))
    chairTransform.updateMatrix()
    for(const m of parts)m.setMatrixAt(i,chairTransform.matrix)
  }
  let prev=-1
  function update(t,build,evening=0){
    mats.bulb.emissiveIntensity=.27+evening*2.8
    mats.pool.opacity=.036+.33*evening
    if(prev===build)return
    prev=build
    const a=rise(build,0,.48)
    table.scale.set(.43+.57*a,Math.max(.0001,a),.45+.55*a)
    stillLife.scale.setScalar(Math.max(.0001,rise(build,.74,1)))
    for(let i=0;i<seats;i++){
      const {x,d,angle}=anchors[i],n=i/seats
      const slide=rise(build,.22+.29*n,.55+.25*n)
      const serve=rise(build,.56+.21*n,.79+.2*n)
      lift(chairs,i,x,0,d*(.687+.039*Math.sin(i*3.8)+.24*(1-slide)),angle+.058*Math.cos(i*2.27),slide)
      lift(settings,i,x,.755+(1-serve)*.16,0,angle+.028*Math.sin(i*2.842),serve)
    }
    for(const m of repeated)m.instanceMatrix.needsUpdate=true
  }
  update(0,1,0)
  return {update,dispose(){kernel.dispose();for(const m of repeated)m.dispose()}}
}

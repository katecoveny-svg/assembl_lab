// A low, cantilevered mono-pitch roof, an open pergola to the west and a
// screened service bench. All dimensions and texture coordinates are in metres.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>(x=clamp(x),x*x*(3-2*x))
const turn=2*Math.PI
const V=(...xyz)=>new T.Vector3(...xyz)

export function pavilion(ctx){
  const {group,layout,plan,tex,low}=ctx
  if(!plan.pavilion||!layout.pavilion)return {update(){}}
  const {width:w,depth:d,finish,seats}=plan.pavilion
  const {x,z}=layout.pavilion
  const body=new T.Group()
  body.name='Summer kitchen'
  body.position.set(x,0,z)
  group.add(body)
  let seed=78191
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const mat=(color,roughness=.65,metalness=0,extras={})=>
    new T.MeshStandardMaterial({color,roughness,metalness,vertexColors:true,...extras})
  const palette='/architecture/house/materials/'
  const oak=finish==='oak',char=finish==='charcoal'
  const board=tex(oak?palette+'oak_veneer_01-diff.webp':char?'charred.webp':'cedar.webp')
  const timber=mat(oak?0xfff2e0:char?0xffefd9:0xffd8b5,.5,0,{map:board,bumpMap:board,bumpScale:.004})
  timber.color.multiplyScalar(oak?1.94:char?1.65:.93)
  const stone=mat(0xf5efe7,.56,0,{map:tex(palette+'Travertine009-diff.webp'),
    normalMap:tex('/agency-home/showcase/tex/limestone-nrm.webp',1,1,true),normalScale:new T.Vector2(.147,.147)})
  const graphite=mat(0x373534,.36,.56),bronze=mat(0xdeb780,.29,.76)
  const ceramic=mat(0xeadfcb,.33),glaze=mat(0x476359,.212,0,{normalMap:tex('studio-glaze-normal.webp',2,2,true),normalScale:new T.Vector2(.19,.19)})
  const copper=mat(0x90603e,.5,.5)
  const reed=mat(0xc39562,.75,0,{side:T.DoubleSide})
  const light=mat(0xfff4d8,.44,0,{emissive:0xffbc69})
  const leaf=mat(0x879545,.54,0,{side:T.DoubleSide,emissive:0x111808,emissiveIntensity:.51})
  // Iron-rich celadon gathers at the foot and catches on the turned lip.
  // Use the existing lathe coordinates, so the finish follows each vessel.
  glaze.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec2 kilnUV=vNormalMapUv*vec2(.5,1.);
      vec2 speck=texture2D(normalMap,kilnUV*2.7).xy-.5;
      float flux=smoothstep(.05,.72,kilnUV.y+.27*speck.x);
      float rim=smoothstep(.68,.76,kilnUV.y);
      diffuseColor.rgb*=mix(vec3(.43,.56,.55),vec3(1.19,1.23,1.08),flux);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.224,.153,.063),rim*.55);
      diffuseColor.rgb*=1.+.48*speck.y;
      roughnessFactor+=.075*speck.x;
    `)
  }
  const side=w/2,front=d/2,back=-front
  const H=2.74+Math.min(.19,(w-4)*.036),pitch=.052
  const height=q=>H+pitch*q
  const canopy=new T.Group()
  canopy.position.y=H
  canopy.rotation.x=-Math.atan(pitch)
  body.add(canopy)

  // Each operation has its own pivot and erection order. Merge by material
  // within an operation, so even hundreds of slats need only one draw.
  const operations=[]
  let op
  function stage(name,from,to,pivot,axis,drop=0,parent=body){
    const node=new T.Group()
    node.name=name
    node.position.copy(pivot)
    parent.add(node)
    op={node,pivot,axis,from,to,drop,parts:new Map()}
    operations.push(op)
    return node
  }
  function add(m,g,a,b,c,tint=1){
    if(g.index)g=g.toNonIndexed()
    g.translate(a-op.pivot.x,b-op.pivot.y,c-op.pivot.z)
    const n=g.attributes.position.count
    const rgb=new Float32Array(n*3)
    rgb.fill(tint)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    if(!op.parts.has(m))op.parts.set(m,[])
    op.parts.get(m).push(g)
  }
  function box(m,a,b,c,l,h,t,round=0,brightness=1,yaw=0){
    const g=round&&(!low||round>.005)?new RoundedBoxGeometry(l,h,t,1,round):new T.BoxGeometry(l,h,t)
    // Grain follows the longest axis of each individual cut, including the
    // vertical returns. UV offsets break the repetition across the full wall.
    if(m.map){
      const {uv,normal,position:p}=g.attributes
      const u=rand(),v=rand(),across=m===stone?.55:1.08
      for(let i=0;i<p.count;i++){
        const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i)
        const face=Math.abs(normal.getZ(i))>.65,top=Math.abs(normal.getY(i))>.65
        let along,cross
        if(m===stone){along=top||face?X:Z;cross=top?Z:Y}
        else if(l>=h&&l>=t){along=X;cross=top?Z:Y}
        else if(t>h){along=Z;cross=top?X:Y}
        else {along=Y;cross=face?X:Z}
        if(oak&&m===timber)uv.setXY(i,u+cross*across,v+along*.63)
        else uv.setXY(i,u+along*.55,v+cross*across)
      }
      if(m===timber)brightness*=.81+.31*rand()
    }
    if(yaw)g.rotateY(yaw)
    add(m,g,a,b,c,brightness)
  }
  function rod(m,a,b,c,r,h,rt=r,n=low?10:18){
    add(m,new T.CylinderGeometry(rt,r,h,n),a,b,c)
  }
  function link(m,u,v,r,r2=r,n=low?5:7){
    const delta=v.clone().sub(u),length=delta.length()
    const g=new T.CylinderGeometry(r2,r,length,n,1,true)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.normalize()))
    const q=u.clone().lerp(v,.5)
    add(m,g,q.x,q.y,q.z)
  }
  function curve(m,pts,r,n,sides=low?4:6){
    const path=new T.CatmullRomCurve3(pts)
    add(m,new T.TubeGeometry(path,n,r,sides,false),0,0,0)
  }
  function lathe(m,a,b,c,profile,n=low?22:38){
    add(m,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n),a,b,c)
  }
  function hoop(m,a,b,c,r,s,n=low?22:36){
    add(m,new T.TorusGeometry(r,s,low?4:6,n).rotateX(Math.PI/2),a,b,c)
  }

  // Split timber posts stand clear of the stone on steel shoes. The concealed
  // channel continues into the paired blades of each front column.
  const px=side-.143,pz=front-.154
  stage('Footings and columns',0,.29,V(0,0,0),'y')
  for(const a of [-px,px])for(const c of [-pz,pz]){
    const h=height(c)
    box(graphite,a,.026,c,.202,.052,.223,.003)
    box(graphite,a,h/2,c,.114,h,.159)
    for(const s of [-1,1]){
      box(timber,a+s*.063,h*.5+.015,c,.061,h-.112,.186,.004)
      for(const b of [.156,h-.146]){
        const bolt=new T.CylinderGeometry(.012,.012,.009,8).rotateX(Math.PI/2)
        add(bronze,bolt,a+s*.063,b,c+.094)
      }
    }
    box(bronze,a,.061,c,.193,.013,.19)
    box(graphite,a,h-.021,c,.198,.062,.21)
  }
  stage('Perimeter beams',.18,.39,V(-px,0,0),'x',.17,canopy)
  for(const c of [-pz,pz]){
    box(graphite,0,.068,c,w-.088,.136,.126)
    box(timber,0,.063,c+.07,w-.088,.113,.02,.004)
    box(graphite,0,-.008,c,w-.053,.016,.149)
  }
  for(const a of [-px,px])box(graphite,a,.075,0,.12,.142,2*pz)
  // The west end is an open pergola. Daylight through the separate rafters
  // makes a moving pattern of shadows across the table and paving.
  const e=.53,ex=side+e,ez=front+.56
  const slot=Math.min(1.62,.13*w+.46),edge=-ex+slot
  const rw=ex-edge,rx=(edge+ex)/2,rh=.217
  stage('Fins and soffit',.28,.57,V(0,.13,-ez),'z',.21,canopy)
  const nSlats=Math.max(5,Math.round(slot/.153))
  for(let i=0;i<nSlats;i++){
    const a=-ex+(i+.5)*slot/nSlats
    box(timber,a,.212,0,.069,.148,2*ez-.046,.004)
  }
  const count=Math.ceil(rw/.151),step=rw/count
  for(let i=0;i<count;i++){
    const a=edge+(i+.5)*step
    box(timber,a,.156,0,step-.006,.038,2*ez-.038)
  }
  for(let i=0;i<3;i++){
    const c=(i-1)*pz
    box(timber,rx,.103,c,rw-.04,.07,.065,.003)
  }
  // Black folded zinc, thin shadow line, solid timber fascia and a recessed
  // gutter. The roof seams run down the slope, never along the horizon.
  stage('Standing seam roof',.39,.65,V(rx,rh,0),'y',.36,canopy)
  box(graphite,rx,.231,0,rw,.118,2*ez)
  const bays=Math.ceil(rw/.426)
  for(let i=0;i<=bays;i++){
    const a=edge+i*rw/bays
    box(graphite,a,.304,0,.018,.033,2*ez-.044,.003,1.34)
    box(graphite,a,.323,0,.022,.008,2*ez-.044,0,1.75)
  }
  for(const s of [-1,1]){
    const c=s*ez,a=s*ex
    box(graphite,0,.225,c,2*ex+.048,.186,.046,.003)
    box(timber,0,.219,c+s*.025,2*ex+.017,.117,.019,.004)
    box(graphite,0,.32,c,2*ex+.078,.025,.072,.003)
    box(graphite,a,.218,0,.048,.184,2*ez)
    box(timber,a+s*.026,.219,0,.021,.117,2*ez-.007,.004)
    box(graphite,a,.32,0,.072,.025,2*ez,.003)
  }
  box(graphite,edge,.228,0,.062,.188,2*ez-.012)
  box(graphite,0,.251,-ez-.078,2*ex-.04,.094,.099,.008)

  const recess=d<3.6?.32:0,wall=back-recess+.023
  const service=Math.min(4.25,Math.max(2.44,w*.565)),half=service/2
  const top=height(wall)+.13
  stage('Slatted privacy screen',.36,.66,V(side,0,wall),'x')
  for(const b of [.145,top*.56,top-.104])box(graphite,0,b,wall-.053,w-.24,.049,.074)
  const fins=Math.floor((w-.27)/.098)
  for(let i=0;i<fins;i++){
    const a=(i+.5-fins/2)*(w-.27)/fins
    const closed=Math.abs(a)<half+.11
    box(timber,a,top/2+.026,wall,.068,top-.064,.091,.003,closed?.87:1,closed?0:-.33)
  }
  for(const s of [-1,1])box(timber,s*(side-.126),top/2,wall,.08,top,.126,.004)
  // An inset service core leaves the side screens open to the sea breeze.
  const nose=wall+.675,cover=.622
  const bench=wall+.368
  // Integrate the shelf strip across the stone, in metres. Lighting a line
  // this way avoids running an array of tiny point lights on the whole site.
  const wash={value:0},strip={value:new T.Vector4(x,1.596,z+wall+.264,half-.057)}
  stone.onBeforeCompile=shader=>{
    shader.uniforms.shelfWash=wash
    shader.uniforms.shelfStrip=strip
    shader.vertexShader='varying vec3 worktop;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      worktop=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>
    `)
    shader.fragmentShader='varying vec3 worktop; uniform vec4 shelfStrip; uniform float shelfWash;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 ray=shelfStrip.xyz-worktop;
        float side=abs(ray.x);
        ray.x=sign(ray.x)*max(0.,side-shelfStrip.w);
        float radius=max(.061,length(ray));
        float arc=atan((shelfStrip.w-side)/radius)+atan((shelfStrip.w+side)/radius);
        float cosine=max(0.,dot(normal,mat3(viewMatrix)*(ray/radius)));
        float flux=arc*max(0.,ray.y/radius)*cosine/(radius+.12);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.551,.249)*flux*shelfWash;
        #include <opaque_fragment>
      `)
  }
  stage('Recessed joinery',.55,.78,V(0,0,wall),'y')
  box(graphite,0,.063,bench-.027,service-.182,.126,.49,.005)
  box(graphite,0,.42,bench-.021,service-.08,.626,.556,.004)
  box(graphite,0,.794,nose-.087,service-.08,.128,.034)
  const banks=Math.max(4,Math.round((service-.104)/.54))
  const bw=(service-.114)/banks
  for(let i=0;i<banks;i++){
    const a=(i-(banks-1)*.5)*bw,j=i<2?1:3
    for(let q=0;q<j;q++){
      const h=.724/j
      box(timber,a,.122+h*(q+.5),nose-.045,bw-.008,h-.012,.051,.006)
      box(bronze,a,.122+h*(q+1)-.024,nose-.015,bw*.39,.009,.024,.002)
    }
  }
  box(stone,0,1.239,wall+.089,service,.738,.081,.006)
  box(graphite,0,1.631,wall+.173,service,.057,.247,.004)
  box(timber,0,1.648,wall+.176,service+.004,.046,.25,.004)
  box(light,0,1.596,wall+.264,service-.114,.011,.014)

  // Four stone sections leave a true aperture for the undermounted basin.
  stage('Honed stone and tapware',.68,.86,V(0,.882,wall),'x',.15)
  const sink=-service*.244,sz=bench+.039,sw=.496,sd=.363
  for(const s of [-1,1]){
    const rim=sink+s*sw/2
    box(stone,(rim+s*half)*.5,.878,bench,half-s*rim,.053,cover,.005)
    const sideZ=sz+s*sd/2,edgeZ=bench+s*cover/2
    box(stone,sink,.878,(sideZ+edgeZ)/2,sw,.053,Math.abs(edgeZ-sideZ),.004)
    box(graphite,rim,.802,sz,.009,.151,sd)
    box(graphite,sink,.802,sideZ,sw,.151,.009)
    // Waterfall end returns carry the vein down to deck level.
    box(stone,s*half,.454,bench,.044,.9,cover+.004,.005)
  }
  box(graphite,sink,.746,sz,sw,.014,sd)
  rod(bronze,sink,.754,sz,.046,.004)
  rod(graphite,sink,.757,sz,.039,.003)
  const fx=sink+.098,fz=sz-.226
  rod(bronze,fx,.927,fz,.029,.046)
  curve(bronze,[V(fx,.94,fz),V(fx,1.174,fz),V(fx,1.239,fz+.02),
    V(fx,1.258,fz+.081),V(fx,1.246,fz+.164),V(fx,1.194,fz+.195)],.013,22,9)
  rod(bronze,fx,1.191,fz+.195,.016,.04)
  link(bronze,V(fx,.972,fz),V(fx+.077,1.035,fz+.04),.008)

  // Flush grill, brushed rails and recessed controls.
  const gx=service*.15,gw=Math.min(.84,service*.278)
  box(graphite,gx,.918,bench+.021,gw,.033,.416,.007)
  for(let i=0;i<22;i++)box(graphite,gx+gw*((i+.5)/22-.5),.94,bench+.021,.012,.015,.38,.002,1.84)
  for(let i=-1;i<=1;i++){
    const dial=gx+i*.079
    rod(graphite,dial,.908,nose-.05,.024,.008)
    rod(bronze,dial,.924,nose-.05,.021,.025,.019,20)
    box(graphite,dial,.9368,nose-.061,.002,.001,.01)
  }

  // A few small objects cast scale-appropriate shadows along the bench.
  const props=stage('Ceramics and branches',.79,.95,V(0,.906,wall),'y')
  const pot=half-.207
  lathe(glaze,pot,.905,bench,[[0,0],[.061,0],[.064,.003],[.064,.009],
    [.075,.014],[.094,.026],[.109,.045],[.120,.071],[.125,.102],[.124,.138],
    [.119,.17],[.109,.202],[.096,.225],[.077,.241],[.053,.253],[.044,.263],
    [.041,.28],[.041,.305],[.044,.311],[.044,.315],[.041,.318],[.035,.318],
    [.032,.313],[.032,.282],[.052,.242],[.089,.213],[.097,.119],[0,.037]],low?26:42)
  for(let i=0;i<7;i++){
    const a=i*2.4,h=.24+rand()*.31,l=.13+rand()*.13
    const foot=V(pot,1.213,bench),dir=V(l*Math.sin(a),h,l*Math.cos(a)*.67)
    const point=k=>foot.clone().addScaledVector(dir,k)
    link(copper,foot,point(1),.0022,.00071,4)
    for(let j=0;j<7;j++){
      const t=.23+j*.111,side=a+(j%2?-1:1)*1.06
      const g=new T.PlaneGeometry(1,1,2,low?4:6),p=g.attributes.position
      const tip=.076+.034*Math.sin(2.16*j+i),incline=.27+.57*t
      const flex=Math.sin(4.35*j+i*7.42)
      for(let k=0;k<p.count;k++){
        const v=.5-p.getY(k),b=p.getX(k)
        const s=Math.pow(Math.max(.0001,Math.sin(v*Math.PI)),.76)
        p.setXYZ(k,b*.038*s+.011*flex*v*v,v*tip*incline+.012*s+.007*Math.abs(b)*s-(.023+.013*flex)*v*v,.86*v*tip+.005*s)
      }
      g.computeVertexNormals()
      g.rotateZ(.51*Math.sin(i+j*3)).rotateY(side+flex*.19)
      const c=point(t)
      add(leaf,g,c.x,c.y,c.z,.64+rand()*.92)
    }
  }
  for(let i=0;i<(service<2.96?2:3);i++){
    const a=-half+.157+i*.136
    const h=.158+.043*i
    lathe(ceramic,a,.905,wall+.236,[[0,0],[.046,0],[.053,.01],[.053,h-.01],[.051,h],[0,h]])
    rod(timber,a,.914+h,wall+.236,.053,.017)
    rod(bronze,a,.928+h,wall+.236,.01,.013)
  }
  const boardX=-.088*service
  const platter=new T.CylinderGeometry(.157,.157,.024,low?20:38).rotateX(Math.PI/2-.12)
  add(timber,platter,boardX,1.062,wall+.17,.63)
  box(timber,boardX,1.237,wall+.154,.046,.119,.022,.007,.62)
  for(let q=0;q<2;q++){
    const h=.169+q*.055,a=boardX+.146+q*.073
    lathe(q?glaze:ceramic,a,.905,wall+.261,[[0,0],[.027,0],[.032,.025],
      [.032,h*.67],[.018,h*.75],[.014,h],[0,h]])
    rod(bronze,a,.903+h,wall+.261,.015,.018)
  }
  for(let i=0;i<4;i++)lathe(ceramic,-.05,1.671+i*.023,wall+.204,
    [[.039,0],[.059,0],[.093,.053],[.093,.061],[.089,.061],[.078,.039],[.037,.01],[0,.01]])
  for(let i=0;i<2;i++){
    const r=i?.065:.048,h=i?.18:.245,a=-half+.168+i*.149
    lathe(i?ceramic:glaze,a,1.671,wall+.178,[[0,0],[r*.71,0],[r,h*.51],[r*.36,h*.75],[r*.32,h],[r*.247,h],[r*.247,h*.8]])
  }
  const urn=w>5.2&&d>=4
  const urnX=-px+.194,urnZ=pz-.484
  if(urn){
    // A wheel-thrown jar in the west bay, away from the chair pull-out.
    stage('Stoneware',.76,.91,V(urnX,0,urnZ),'y')
    const clay=mat(0x9c8670,.74,0,{normalMap:tex('studio-glaze-normal.webp',3,1,true),side:T.DoubleSide})
    const ribs=[[0,.004],[.143,.004],[.152,.025],[.161,.063],[.228,.214],
      [.257,.325],[.266,.408],[.262,.482],[.247,.531],[.23,.567],[.203,.596],
      [.17,.618],[.128,.637],[.107,.653],[.102,.689],[.115,.699],[.118,.717],
      [.115,.728],[.089,.727],[.083,.702],[.082,.642],[.195,.562],[.205,.376],[0,.278]]
    lathe(clay,urnX,0,urnZ,ribs,low?21:42)
    for(let j=0;j<4;j++)hoop(clay,urnX,.396+j*.017,urnZ,.265-j*.00073,.0032)
    rod(graphite,urnX,.541,urnZ,.172,.008)
  }

  // Two opposing sweeps of cane follow the bell of the shade. One light
  // serves the table even when several pendants share the suspension rail.
  const tableZ=d<4.2?.10:0
  const tableLength=Math.min(w-1.6,Math.max(1.26,Math.ceil(seats*.5)*.63+.14))
  const nLamps=tableLength>3.55?3:tableLength>1.88?2:1
  const rail=height(tableZ)+.129
  const lights=stage('Woven lighting',.77,1,V(0,rail,0),'y')
  for(let i=0;i<nLamps;i++){
    const a=(i-(nLamps-1)/2)*tableLength/nLamps
    const base=1.802,r=nLamps===1?.36:.308,bell=.29
    const radius=t=>r*(.097+.925*Math.cos(t*1.548))*(.98+.086*Math.sin(5*t))
    rod(graphite,a,rail-.011,tableZ,.047,.029)
    rod(graphite,a,(rail+base+bell)*.5,tableZ,.005,rail-base-bell)
    rod(bronze,a,base+bell-.014,tableZ,.049,.094)
    for(const dir of [-1,1]){
      const strands=low?15:25
      for(let j=0;j<strands;j++){
        const angle=j*turn/strands,pts=[]
        for(let q=0;q<=6;q++){
          const t=q/6,y=base+bell*t,dist=radius(t)+dir*.002
          pts.push(V(a+dist*Math.sin(angle+dir*.56*t),y,tableZ+dist*Math.cos(angle+dir*.56*t)))
        }
        curve(reed,pts,.0045,low?6:9,4)
      }
    }
    for(const t of [0,.026,.22,.5,.8,.942])hoop(reed,a,base+bell*t,tableZ,radius(t),.0054)
    lathe(light,a,base+.021,tableZ,[[0,0],[.033,.004],[.064,.022],[.082,.064],
      [.081,.108],[.054,.157],[.032,.196],[.031,.222],[0,.222]])
  }
  const glow=new T.PointLight(0xffbb77,0,5.35,2)
  glow.position.set(0,1.852-rail,tableZ)
  lights.add(glow)
  const sockets=Math.max(3,Math.round(w/1.83))
  for(let i=0;i<sockets;i++){
    const a=edge+.39+(rw-.78)*i/(sockets-1)
    const c=front+.204,y=height(c)+.122
    rod(graphite,a,y,c,.05,.019)
    rod(light,a,y-.01,c,.039,.003)
  }

  // Local occlusion at post shoes and toe kicks softens the join between
  // the sun-shadowed timber and a deck independently rebuilt by the editor.
  const contactMaterial=new T.MeshBasicMaterial({color:0x1c100a,transparent:true,depthWrite:false,vertexColors:true})
  const contacts=stage('Ground contact',0,.14,V(0,0,0),'y')
  const shadows=[]
  function contact(a,c,l,t,feather,opacity,y=.004){
    const p=[],rgba=[],idx=[]
    for(const [k,r] of [[0,1],[.25,.53],[1,0]]){
      for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
        p.push(a+u*(l*.5+feather*k),y,c+v*(t*.5+feather*k))
        rgba.push(1,1,1,opacity*r)
      }
    }
    idx.push(0,1,2,0,2,3)
    for(let n=0;n<2;n++)for(let j=0;j<4;j++){
      const u=4*n+j,v=4*n+(j+1)%4
      idx.push(u,u+4,v+4,u,v+4,v)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
    g.setIndex(idx)
    shadows.push(g)
  }
  for(const a of [-px,px])for(const c of [-pz,pz])contact(a,c,.212,.22,.125,.58)
  contact(0,wall,w-.25,.12,.14,.32)
  contact(0,bench,service-.03,.582,.23,.62)
  if(urn)contact(urnX,urnZ,.225,.225,.213,.62)
  contacts.add(new T.Mesh(mergeGeometries(shadows,false),contactMaterial))
  for(const g of shadows)g.dispose()
  shadows.length=0
  // Soft occlusion under the bench objects stays in their construction
  // group, so nothing is suspended in the air when the sequence reverses.
  for(let i=0;i<(service<2.96?2:3);i++)contact(-half+.157+i*.136,.236,.071,.066,.059,.5)
  for(let i=0;i<2;i++)contact(boardX+.146+i*.073,.261,.05,.042,.037,.5)
  contact(pot,.368,.134,.138,.114,.5)
  contact(boardX,.17,.065,.038,.075,.34)
  props.add(new T.Mesh(mergeGeometries(shadows,false),contactMaterial))
  for(const g of shadows)g.dispose()
  for(const {node,parts} of operations){
    for(const [m,geometries] of parts){
      const g=mergeGeometries(geometries,false)
      for(const part of geometries)part.dispose()
      const mesh=new T.Mesh(g,m)
      mesh.castShadow=m!==light
      mesh.receiveShadow=true
      node.add(mesh)
    }
    parts.clear()
  }
  let previous=-1
  return {update(t,build,evening){
    const k=clamp(build)
    if(k!==previous){
      for(const {node,from,to,axis,pivot,drop} of operations){
        const f=smooth((k-from)/(to-from))
        node.visible=f>0
        node.scale[axis]=Math.max(.001,f)
        node.position.y=pivot.y+(1-f)*drop
      }
      ctx.shadow()
      previous=k
    }
    light.emissiveIntensity=.72+evening*3.9
    wash.value=smooth((k-.68)/.15)*(.061+evening*.17)
    glow.intensity=smooth((k-.87)/.13)*(.86+4.5*evening)
  }}
}

// The joinery, furniture and planting use the terrace datum and follow its grain.
// Dimensions in metres. Positive local z faces the water, x runs along the sill.
export function makeFittings({T,scene,floor,add,low}) {
  const origin=floor(650,566)
  const axis=floor(1672,668).sub(origin).normalize()
  const frame=new T.Matrix4().makeRotationY(-Math.atan2(axis.z,axis.x)).setPosition(origin)
  const point=(x,y,z)=>new T.Vector3(x,y,z)
  const pi=Math.PI, turn=2*pi
  let seed=127
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const radial=low?12:20
  const materials={
    linen:   {tint:0xc4ab8d,roughness:.96,projection:.96},
    woven:   {tint:0xd9c9ae,roughness:1,projection:.92},
    leather: {tint:0x73523a,roughness:.73,projection:.91},
    oak:     {tint:0x8b5c36,roughness:.62,projection:.93},
    hearth:  {tint:0x4d3526,roughness:.81,projection:.88},
    stone:   {tint:0xb1a18b,roughness:.53,projection:.96},
    ceramic: {tint:0x665441,roughness:.43,projection:.9},
    brass:   {tint:0xb08a52,metalness:.68,roughness:.31,projection:.78},
    iron:    {tint:0x3d342d,metalness:.31,roughness:.68,projection:.78},
    leaf:    {tint:0x778049,roughness:.84,projection:.59},
    rattan:  {tint:0xc58742,roughness:.83,projection:.9}
  }
  // All pieces enter the same world-space batches as the building. No per-chair
  // materials or independent rendering of repeated details.
  function put(g,key,x=0,y=0,z=0,yaw=0,lean=0,roll=0) {
    if(lean)g.rotateX(lean)
    if(roll)g.rotateZ(roll)
    if(yaw)g.rotateY(yaw)
    g.translate(x,y,z).applyMatrix4(frame)
    add(g,key,materials[key])
  }
  function slab(key,x,y,z,w,h,d,yaw=0){
    put(new T.BoxGeometry(w,h,d),key,x,y,z,yaw)
  }
  function turned(key,x,y,z,profile,n=radial){
    const path=profile.map(([radius,height])=>new T.Vector2(radius,height))
    put(new T.LatheGeometry(path,n),key,x,y,z)
  }
  function disc(key,x,y,z,r,h,rt=r,n=radial){
    put(new T.CylinderGeometry(rt,r,h,n),key,x,y,z)
  }
  function peg(key,from,to,r,tip=r,n=low?5:7){
    const a=point(...from),delta=point(...to).sub(a)
    const geom=new T.CylinderGeometry(tip,r,delta.length(),n,1,true)
    const rot=new T.Quaternion().setFromUnitVectors(point(0,1,0),delta.normalize())
    const mid=a.lerp(point(...to),.5)
    put(geom.applyQuaternion(rot),key,mid.x,mid.y,mid.z)
  }
  function curve(key,list,r,segments=12,closed=false){
    const path=new T.CatmullRomCurve3(list.map(v=>point(...v)),closed)
    put(new T.TubeGeometry(path,segments,r,low?4:6,closed),key)
  }
  function rounded(key,x,y,z,w,h,d,r,yaw=0,lean=0,roll=0,puff=0){
    // Concentrate segments at the rolled edges. Recessing the corners of a
    // cushion while keeping the centre proud gives it the weight of filled linen.
    const div=low?4:6
    const geo=new T.BoxGeometry(2,2,2,div,div,div)
    const p=geo.attributes.position,n=geo.attributes.normal
    const half=[w/2,h/2,d/2],radius=Math.min(r,...half)
    const outer=point(),core=point(),out=point()
    for(let i=0;i<p.count;i++){
      outer.fromBufferAttribute(p,i)
      for(let j=0;j<3;j++){
        const a=outer.getComponent(j),k=Math.round(Math.abs(a)*div/2)
        const edge=half[j]-radius
        const f=!k?0:k===div/2?half[j]:k===1?edge:edge+radius*.56
        outer.setComponent(j,Math.sign(a)*f)
        core.setComponent(j,Math.sign(a)*Math.min(edge,f))
      }
      out.subVectors(outer,core)
      if(out.lengthSq()<1e-9)out.fromBufferAttribute(n,i)
      out.normalize()
      const crown=1-Math.min(1,Math.abs(core.x*core.y)/(half[0]*half[1])+
        Math.abs(core.x*core.z)/(half[0]*half[2])+Math.abs(core.y*core.z)/(half[1]*half[2]))
      core.addScaledVector(out,radius+puff*(crown-.3))
      p.setXYZ(i,core.x,core.y,core.z)
      n.setXYZ(i,out.x,out.y,out.z)
    }
    put(geo,key,x,y,z,yaw,lean,roll)
  }

  // A blanket follows the backrest, seat and rolled front edge in one strip.
  // Closely spaced alternating ridges continue into a loose row of tassels.
  function throwOver(x,z,width,drop) {
    const profile=[[0,.792],[.076,.784],[.152,.722],[.196,.62],[.23,.5],[.31,.461],
      [.49,.453],[.68,.456],[drop-.088,.447],[drop-.016,.421],[drop+.014,.368],
      [drop+.034,.22],[drop+.063,.107],[drop+.101,.069],[drop+.14,.052]]
    const nx=low?28:48,ny=profile.length-1
    const cloth=new T.PlaneGeometry(1,1,nx,ny)
    const p=cloth.attributes.position
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny,k=u*turn*6+.64*Math.sin(v*4+u*3)
      const rib=.016*Math.sin(k)+.009*Math.cos(2*k)+.014*Math.sin(k*.47)
      const rise=profile[j][1],run=profile[j][0]
      const face=Math.min(1,Math.max(0,(run-drop+.075)*10))
      const X=x+(u-.5)*width*(1-.1*Math.sin(5*v))+.047*Math.sin(v*4.9)
      const Y=rise+rib*(1-face)+.014*Math.sin(u*8)*v
      const Z=z+run+rib*face+.038*Math.cos(5*u)*v
      p.setXYZ(j*(nx+1)+i,X,Y,Z)
      if(!low&&j===ny&&i%2===0)peg('woven',[X,Y,Z],[X+.012*Math.cos(k),Math.max(.022,Y-.035),Z+.024],.003,.002,3)
    }
    cloth.computeVertexNormals()
    put(cloth,'woven')
  }
  function armBlanket(x,z){
    // On the terrace the throw crosses the arm and hangs down the side.
    const folds=[[-.458,.455],[-.32,.462],[-.217,.505],[-.143,.585],[-.094,.606],
      [-.042,.61],[.012,.584],[.029,.517],[.04,.408],[.054,.27],[.077,.128],[.101,.055]]
    const n=low?22:40
    const cloth=new T.PlaneGeometry(1,1,n,folds.length-1)
    const p=cloth.attributes.position
    folds.forEach(([dx,y],j)=>{
      const v=j/(folds.length-1)
      for(let i=0;i<=n;i++){
        const u=i/n,k=turn*5*u+.76*Math.sin(v*4.1+u*2)
        const w=.017*Math.cos(k)+.006*Math.sin(k*2)
        const b=Math.min(1,Math.max(0,(v-.433)*6))
        const X=x+dx+w*b,Y=y+w*(1-b)+v*.011*Math.cos(13*u)
        const Z=z+.067+(.5-u)*(.52+.167*v)+.026*Math.sin(v*5+u)
        p.setXYZ(j*(n+1)+i,X,Y,Z)
        if(!low&&j===folds.length-1&&i%2===0)peg('woven',[X,Y,Z],[X+.02,.019,Z+.008*Math.cos(k)],.003,.0017,3)
      }
    })
    cloth.computeVertexNormals()
    put(cloth,'woven')
  }
  function sofa(x,z,w,units,deck=false) {
    const d=deck?1.04:1.14,front=z+d/2,back=z-d/2
    slab('hearth',x,.054,z,w-.16,.104,d-.16)
    rounded('linen',x,.209,z,w,.286,d,.069)
    // The return of the interior chaise carries a low arm, while the two
    // outdoor cushions sit above a full-width back.
    const cut=deck?0:.56
    rounded('linen',x-cut*.5,.426,back+.1,w-.025-cut,.574,.225,.085,0,-.044)
    const arm=deck ? .1 : .16,pitch=(w-arm*2)/units
    for(const side of [-1,1]){
      rounded('linen',x+side*(w-arm)/2,deck?.343:.272,z-.022,arm,deck?.487:.403,d-.048,.057)
    }
    for(let i=0;i<units;i++){
      const mid=x+(i-(units-1)/2)*pitch
      const extra=!deck&&i===units-1 ? .29 : 0
      if(extra)rounded('linen',mid,.2,front+extra*.4,pitch,.29,extra+.11,.061)
      rounded('linen',mid,.36,z+.089+extra/2,pitch-.01,.155,d-.17+extra,.047,0,0,0,.011)
      // A fine welt at each return catches the side light as the chair turns.
      const side=pitch/2-.02,edge=front+extra
      curve('woven',[[mid-side,.389,edge-.096],[mid-side+.01,.397,edge-.02],
        [mid-side+.079,.398,edge],[mid,.398,edge+.006],[mid+side-.079,.398,edge],
        [mid+side-.01,.397,edge-.02],[mid+side,.39,edge-.096]],.004,low?9:18)
      const cushion=mid-(i+.5)*cut/units
      rounded('linen',cushion,deck?.616:.589,back+.253,pitch+.007-cut/units,deck?.433:.383,.218,.077,
        (random()-.5)*.09,-.25,(random()-.5)*.064,.032)
    }
    rounded(deck?'linen':'leather',x-w*.268,.595,back+.382,.456,.414,.191,.07,.19,-.3,-.112,.028)
    if(!deck)rounded('linen',x+.585,.58,back+.412,.472,.398,.2,.064,-.29,-.36,.146,.026)
    if(deck)armBlanket(x+w/2,z)
    else throwOver(x+w*.382,back+.196,.467,d-.196+.29)
  }
  sofa(3.19,.615,1.71,2,true)
  sofa(4.66,-4.84,3.64,4)

  // A thrown pot, a small foot ring and the hollow neck share one turned profile.
  function vessel(x,y,z,r,h) {
    turned('ceramic',x,y,z,[[0,0],[.61*r,0],[.66*r,.063*h],[.69*r,.09*h],
      [.86*r,.223*h],[r,.51*h],[.99*r,.67*h],[.907*r,.8*h],[.73*r,.904*h],
      [.61*r,.942*h],[.585*r,h],[.504*r,h],[.48*r,.8*h],[0,.77*h]])
    disc('hearth',x,y+h*.897,z,.529*r,.007)
  }
  function stems(x,y,z,spread,height,count) {
    const pos=[],uv=[],ix=[]
    // Fold each individual leaf about a raised vein. Oblique views still
    // see the branches, spaces through the foliage and both blade surfaces.
    function leaf(root,a,span){
      const dir=point(Math.cos(a),.28+random(),Math.sin(a)).normalize()
      const side=point(-dir.z,random()*.21,dir.x).multiplyScalar(span*.24)
      const tip=root.clone().addScaledVector(dir,span),k=pos.length/3
      const c=root.clone().lerp(tip,.47)
      const ridge=c.clone();ridge.y+=span*.105
      for(const p of [root,c.clone().sub(side),ridge,c.add(side),tip])pos.push(p.x,p.y,p.z)
      uv.push(.5,0,0,.5,.5,.5,1,.5,.5,1)
      ix.push(k,k+1,k+2, k+2,k+1,k+4, k,k+2,k+3, k+3,k+2,k+4)
    }
    for(let i=0;i<count;i++){
      const a=2.4*i+random()*.24,s=spread*Math.sqrt((i+.5)/count)
      const dx=Math.cos(a)*s,dz=Math.sin(a)*s,h=height*(1.07-.46*s/spread)*(.86+random()*.2)
      const root=point(x+.082*dx,y,z+.082*dz)
      const knee=point(x+.43*dx,y+h*.565,z+.45*dz),end=point(x+dx,y+h,z+dz)
      const r=Math.max(.0036,height*.009)
      peg('hearth',root.toArray(),knee.toArray(),r,r*.66,4)
      peg('hearth',knee.toArray(),end.toArray(),r*.66,.0014,4)
      for(let j=0;j<(low?3:5);j++){
        const b=a+(j%2?1.36:-1.47),from=knee.clone().lerp(end,.21*j)
        const to=from.clone().add(point(Math.cos(b)*spread*.22,h*(.08+.16*random()),Math.sin(b)*spread*.19))
        peg('hearth',from.toArray(),to.toArray(),r*.47,.0013,3)
        for(let k=0;k<(low?4:7);k++){
          const t=k/(low?3:6)
          leaf(from.clone().lerp(to,t),b+(k%2?-1:1)*(.61+random()),(.075+random()*.09)*spread)
        }
      }
    }
    const leaves=new T.BufferGeometry()
    leaves.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    leaves.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    leaves.setIndex(ix)
    leaves.computeVertexNormals()
    // Preserve the normal on the upper surface. Opposed face pairs would
    // otherwise cancel when computing the normals of these thin blades.
    const both=ix.slice()
    for(let i=0;i<ix.length;i+=3)both.push(ix[i],ix[i+2],ix[i+1])
    leaves.setIndex(both)
    put(leaves,'leaf')
  }
  function cup(x,y,z,r){
    turned('ceramic',x,y,z,[[0,0],[r*.66,0],[r*.88,r*.34],[r,r*1.34],
      [r*.9,r*1.34],[r*.78,r*.31],[0,r*.26]],12)
    curve('ceramic',[[x+r*.85,y+r*1.13,z],[x+r*1.58,y+r*1.14,z],[x+r*1.45,y+r*.48,z],[x+r*.82,y+r*.32,z]],.008,8)
  }
  vessel(1.87,0,1.22,.275,.565)
  stems(1.87,.511,1.22,.708,1.035,low?12:18)
  turned('oak',2.955,0,1.38,[[0,0],[.203,0],[.219,.037],[.215,.222],[.22,.448],[.22,.462],[.209,.472],[0,.472]])
  cup(2.955,.472,1.38,.082)

  // Linen rug, turned smoked-oak coffee table and a stack of cloth-bound books.
  rounded('woven',5.092,.019,-3.82,4.34,.032,2.83,.014)
  const tx=4.765,tz=-2.855
  turned('hearth',tx,.035,tz,[[0,0],[.36,0],[.36,.027],[.481,.036],[.49,.187],[.474,.203],[0,.203]])
  disc('hearth',tx,.252,tz,.513,.026)
  vessel(tx,.265,tz,.106,.214)
  stems(tx,.455,tz,.323,.341,8)
  for(let i=0;i<3;i++)slab(i===1?'leather':'woven',tx-.251,.28+i*.029,tz+.077,.221,.027,.146,.18*i-.59)
  disc('stone',tx+.223,.278,tz-.177,.119,.024)
  disc('ceramic',tx+.223,.295,tz-.177,.081,.013,.084)

  // Slender bentwood dining chairs. Each frame has a continuous curved back,
  // an inset seat, four splayed uprights and stretchers beneath the apron.
  function chair(x,z,yaw){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const local=(a,b,d)=>[x+c*a+s*d,b,z-s*a+c*d]
    rounded('oak',x,.445,z,.426,.054,.397,.025,yaw)
    for(const k of [-1,1]){
      peg('oak',local(.219*k,0,.206),local(.17*k,.438,.154),.015,.022)
      peg('oak',local(.222*k,0,-.208),local(.168*k,.456,-.136),.015,.021)
      peg('oak',local(.168*k,.45,-.136),local(.203*k,.752,-.217),.019,.015)
      peg('oak',local(.183*k,.295,.169),local(.183*k,.295,-.159),.011)
      peg('oak',local(-.162,.391,k*.149),local(.162,.391,k*.149),.018)
    }
    curve('oak',[local(-.224,.711,-.118),local(-.202,.756,-.216),local(0,.771,-.247),
      local(.202,.756,-.216),local(.224,.711,-.118)],.025,low?8:16)
  }
  const dx=5.282,dz=-7.56
  rounded('oak',dx,.746,dz,2.03,.052,.937,.019)
  for(const side of [-1,1]){
    for(const edge of [-1,1])peg('oak',[dx+.824*side,0,dz+.381*edge],[dx+.752*side,.728,dz+.319*edge],.025,.038)
    for(const k of [-1,0,1])chair(dx+k*.608,dz+side*(.566+.035*random()),(side>0?pi:0)+.07*(random()-.5))
  }
  chair(dx+1.089,dz,-pi*.5+.06)
  vessel(dx-.425,.774,dz,.124,.312)
  stems(dx-.425,1.055,dz,.525,.527,9)
  for(const k of [-1,1]){
    for(const offset of [-.624,0,.618]){
      disc('stone',dx+offset,.786,dz+k*.301,.123,.014,.135,12)
      disc('ceramic',dx+offset,.801,dz+k*.301,.089,.012,.099,12)
    }
  }

  // Waterfall marble edge and flush timber drawers. The top has a genuine
  // opening around a recessed sink, including its rolled stainless-steel rim.
  const ix=7.222,iz=-7.29,iw=.994,id=2.72,end=iz+id/2
  slab('hearth',ix,.042,iz,iw-.157,.084,id-.16)
  slab('oak',ix,.484,iz,iw-.095,.818,id-.08)
  slab('stone',ix,.452,end-.055,iw,.904,.11)
  slab('stone',ix,.452,iz-id/2+.049,iw,.904,.098)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    slab('oak',ix+iw/2-.039,.216+.271*j,iz+.831*(i-1),.021,.256,.819)
  }
  const basinX=ix-.037,basinZ=iz+.312,bw=.413,bd=.583
  const frontLength=end-basinZ-bd/2,backLength=basinZ-bd/2-(iz-id/2)
  slab('stone',ix,.938,end-frontLength/2,iw,.088,frontLength)
  slab('stone',ix,.938,iz-id/2+backLength/2,iw,.088,backLength)
  for(const k of [-1,1]){
    const outside=ix+k*iw/2,inside=basinX+k*bw/2
    slab('stone',(outside+inside)*.5,.938,basinZ,Math.abs(outside-inside),.088,bd)
    slab('iron',inside,.91,basinZ,.011,.156,bd+.009)
    slab('iron',basinX,.91,basinZ+k*bd/2,bw,.156,.011)
  }
  slab('iron',basinX,.831,basinZ,bw,.014,bd)
  const faucet=ix+.312,fz=basinZ+.051
  disc('brass',faucet,1.014,fz,.031,.066)
  curve('brass',[[faucet,1.02,fz],[faucet,1.26,fz],[faucet-.019,1.327,fz],[faucet-.074,1.364,fz],
    [faucet-.14,1.357,fz],[faucet-.183,1.304,fz],[faucet-.183,1.236,fz]],.012,23)
  disc('brass',faucet-.183,1.24,fz,.017,.047)
  peg('brass',[faucet,1.087,fz],[faucet+.034,1.125,fz+.082],.01)
  vessel(7.236,.982,-6.409,.107,.271)
  stems(7.236,1.221,-6.409,.417,.488,10)
  cup(7.491,.982,-6.163,.064)
  turned('hearth',7.058,.982,-6.548,[[0,0],[.073,0],[.194,.064],[.196,.084],[.18,.079],[.076,.019],[0,.017]])

  // Tapered stool pairs on the working side with a brass footrest.
  function stool(x,z){
    turned('oak',x,.614,z,[[0,0],[.159,0],[.178,.013],[.181,.028],[.175,.041],[.128,.039],[0,.031]])
    for(let j=0;j<4;j++){
      const a=j*pi/2+.26
      peg('oak',[x+.207*Math.cos(a),0,z+.207*Math.sin(a)],
        [x+.121*Math.cos(a),.618,z+.121*Math.sin(a)],.014,.022)
    }
    put(new T.TorusGeometry(.174,.008,5,low?12:20),'brass',x,.22,z,0,pi/2)
  }
  stool(8.02,-7.713)
  stool(8.02,-8.322)

  const lights=new T.MeshBasicMaterial({color:0xffdf9c,toneMapped:false})
  function lamp(x,y,z,r){
    const bulb=new T.Mesh(new T.SphereGeometry(r,10,7),lights)
    bulb.name='coast-pendant-bulb'
    bulb.position.copy(point(x,y,z).applyMatrix4(frame))
    scene.add(bulb)
  }
  function cord(x,z,base){
    disc('iron',x,3.253,z,.042,.034,.042,9)
    disc('iron',x,(3.245+base)/2,z,.006,3.245-base,.006,5)
    disc('brass',x,base-.012,z,.025,.056,.027,8)
  }
  // Bent cane ribs drape from a small brass cap over the dining table.
  const sleeve=1.839,rim=1.571
  cord(dx,dz,sleeve)
  turned('rattan',dx,rim,dz,[[.331,0],[.331,.049],[.309,.123],[.241,.186],
    [.175,.224],[.099,.253],[.022,sleeve-rim]],low?18:32)
  put(new T.TorusGeometry(.332,.011,5,low?18:32),'oak',dx,rim,dz,0,pi/2)
  const ribs=low?14:32
  for(let i=0;i<ribs;i++){
    const a=i*turn/ribs,offset=(r,h)=>[dx+r*Math.cos(a),rim+h,dz+r*Math.sin(a)]
    curve('rattan',[offset(.333,0),offset(.332,.06),offset(.313,.128),offset(.246,.191),
      offset(.143,.245),offset(.025,.268)],.004,low?6:9)
  }
  lamp(dx,rim+.037,dz,.046)
  const gx=7.401,gz=-6.756
  cord(gx,gz,2.171)
  turned('brass',gx,1.969,gz,[[.183,0],[.184,.014],[.158,.026],[.088,.079],[.042,.143],[.021,.184]])
  lamp(gx,1.983,gz,.031)
  const dayColour=new T.Color(0xffdda4),nightColour=new T.Color(0xffba70)
  return {update(timeSec,dusk0to1){
    lights.color.copy(dayColour).lerp(nightColour,dusk0to1)
  }}
}

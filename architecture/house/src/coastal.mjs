import {linenBed} from './summer-linen.mjs'
import {plantedBed} from './terrace-bed.mjs'
import {drape} from './loft.mjs?v=tailor1'
import {eased} from './tailoring.mjs'
import * as T from 'three'
import {plant} from '../../../shared/garden/plants.mjs'

// Low single-storey coastal study. Frontage proportions are shared with the
// quantity take-off. The bedroom opening extends from -0.47w to -0.26w.
export function coastalFront(s,{root,add,box,rod,finish,room,frame,oak,shell,white,vegetation}){
  const {width:w,height:h,length:d,deck}=s
  const dark=finish('#222729'),mortar=finish('#858984'),concrete=finish('#d3d0c6')
  const lamp=new T.MeshStandardMaterial({color:0xffe5ca,emissive:0xffc17e,emissiveIntensity:2*s.lights[2]})
  const cladding=(left,right)=>{
    const span=right-left,n=Math.ceil(span/.085)
    box((left+right)/2,h/2,0,span,h,.14,dark)
    for(let i=0;i<n;i++)box(left+span*(i+.5)/n,h/2,.081,span/n-.005,h,.055,shell)
  }
  cladding(-.5*w,-.47*w)
  cladding(-.26*w,-.02*w)
  const bedroom=-.365*w
  box(bedroom,.21,0,w*.21,.42,.136,shell)
  box(bedroom,h-.1,0,w*.21,.2,.136,shell)
  const window=new T.MeshPhysicalMaterial({color:0xabc8c9,metalness:.27,roughness:.1,transparent:true,opacity:.21,depthWrite:false})
  box(bedroom,h/2+.11,.009,w*.21,h-.62,.016,window)
  for(const y of [.433,h-.204])box(bedroom,y,.011,w*.21,.055,.124,frame)
  for(let i=-1;i<=1;i++)box(bedroom+i*w*.104,h/2+.11,.016,.054,h-.62,.116,frame)
  for(let j=0;j<5;j++)box(w*(-.02+j*.13),h/2,.016,.052,h,.124,frame)
  for(let j=0;j<2;j++)box(-.02*w+.079+j*.063,1,.097,.017,.382,.026,frame)
  for(const x of (s.summer?[w*.402,w*.47]:[w*.031,w*.436])){
    const curtain=new T.PlaneGeometry(1,h-.24,98,12),p=curtain.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i)/h
      p.setXYZ(i,u*(1-.18*v),p.getY(i),.061*Math.cos(41*u+.37*v)+.016*Math.cos(18*u))
    }
    for(let i=0;i<p.count;i++)curtain.attributes.uv.setXY(i,p.getX(i)*3,p.getY(i)*2.6)
    curtain.computeVertexNormals()
    const fabric=room.bone.clone()
    fabric.side=T.DoubleSide
    add(curtain,fabric,x,(h-.13)*.5,-.109)
  }
  // Recessed sleeping wing, with a passage behind the return wall.
  box(-.185*w,h/2,-1.92,.14,h,3.84,white)
  box(-.342*w,h/2,-4.02,w*.316,h,.127,white)
  const lining=.31*w,battenCount=Math.ceil(lining/.054)
  box(-.343*w,h/2,-3.92,lining,h,.048,dark)
  // Recessed shadow lines behind the bed. Single draw with a different
  // natural tone per length, and continuous grain along the uprights.
  const first=eased(add,0,0,0,lining/battenCount-.004,h-.16,.034,oak,.004)
  first.removeFromParent()
  const wall=new T.InstancedMesh(first.geometry,oak,battenCount)
  const matrix=new T.Matrix4()
  for(let i=0;i<battenCount;i++){
    matrix.makeTranslation(-.343*w-lining/2+lining*(i+.5)/battenCount,(h-.16)/2,-3.876)
    wall.setMatrixAt(i,matrix)
    const tint=.91+.068*Math.sin(i*3.96)+.047*Math.sin(i*1.37)
    wall.setColorAt(i,new T.Color(tint,tint*.98,tint*.95))
  }
  wall.castShadow=wall.receiveShadow=true
  root.add(wall)
  eased(add,bedroom,1.432,-3.782,2.084,.032,.159,oak,.006)
  eased(add,bedroom,1.45,-3.845,2.052,.007,.021,lamp)
  room.shade(bedroom,0,-2.69,3.47,3.92,.95)
  box(bedroom,.152,-2.711,1.631,.282,2.09,dark)
  eased(add,bedroom,.313,-2.711,1.991,.118,2.34,oak,.011)
  room.pad(bedroom,.782,-3.74,2.025,1.289,.148,room.olive)
  for(let i=-1;i<=1;i+=2){
    const x=bedroom+i*1.275
    // Cantilevered bedside ledge with a return back to the lining,
    // shadow reveal and a thumb pull. All three grain cuts are offset.
    eased(add,x,.438,-3.81,.368,.169,.234,oak,.012,.37*i)
    eased(add,x,.481,-3.55,.489,.124,.419,oak,.015,.19*i)
    eased(add,x,.477,-3.334,.464,.105,.018,dark)
    eased(add,x,.477,-3.319,.456,.097,.021,oak,.007,.71*i)
    eased(add,x,.502,-3.298,.159,.008,.029,room.metal)
    room.shade(x,.543,-3.499,.365,.365,.56)
    room.shade(x,0,-3.53,1.02,.96,.42)
    room.turn(x,.545,-3.499,[[.047,0],[.071,.022],[.066,.12],[.031,.154],[.033,.18],[.026,.18]],room.bone)
    if(!s.summer)room.pillow(bedroom+i*.448,.812,-3.348,.655,.346,.213,room.ink,.72,.076*i)
  }
  if(s.summer)room.pad(bedroom,.481,-2.67,1.94,.239,2.16,room.bone)
  else room.pad(bedroom,.481,-2.735,1.96,.239,2.31,room.bone)
  if(s.summer)linenBed(s,bedroom,room,add)
  else{
    // Wrap the mattress, including continuous folds around both foot
    // corners. The turned-back sheet overlaps the duvet at the shoulders.
    function spread(material,options){
      const cloth=material.clone()
      cloth.vertexColors=true
      cloth.side=T.DoubleSide
      return add(drape({cx:bedroom,...options}),cloth)
    }
    spread(room.fabric,{hw:.985,z0:-3.27,z1:-1.58,top:.635,side:.235,foot:.21,rumple:.012,seed:2.6,loft:.019,cols:86,rows:76})
    spread(room.bone,{hw:1.003,z0:-3.27,z1:-2.96,top:.678,side:.21,foot:0,rumple:.004,seed:4.1,rows:20,headRoll:.012})
    const wrap=spread(room.olive,{hw:1.02,z0:-2.16,z1:-1.555,top:.688,side:.215,foot:.209,rumple:.008,seed:7,cols:80,rows:44,headRoll:.016})
    // Fine inset cords follow the irregular drape instead of floating above it.
    const wp=wrap.geometry.attributes.position
    for(const row of [39,41]){
      const path=Array.from({length:81},(_,i)=>{
        const k=row*81+i
        return [wp.getX(k),wp.getY(k)+.0009,wp.getZ(k)]
      })
      room.line(path,.0018,room.bone)
    }
  }
  for(const sign of [-1,1]){
    if(!s.summer)room.pillow(bedroom+sign*.45,.793,-3.491,.857,.475,.213,room.bone,.62,.071*sign)
    room.pendant(bedroom+sign*1.21,1.293,-3.365,h-.133,s.lights[1],.55)
  }
  if(s.summer){
    // Each shade lights its own drawer and the oak behind it.
    for(const side of [-1,1]){
      const glow=new T.PointLight(0xffbd76,.9*s.lights[1],2.05,1.85)
      glow.position.set(bedroom+side*1.21,1.176,-3.365)
      root.add(glow)
    }
  }
  const b=new T.PointLight(s.summer?0xffecd9:0xffcd92,(s.summer?1.3:4)*s.lights[1],5)
  b.position.set(bedroom,1.73,-2.81)
  root.add(b)
  // Concrete chimney and negative joints, with a separate flue and cap.
  const cx=-.092*w,cw=.134*w
  box(cx,(h+.999)/2,.182,cw,h+1,.85,mortar)
  for(let i=0;i<6;i++)box(cx,(i+.5)*(h+1)/6,.188,cw+.006,(h+1)/6-.009,.871,concrete)
  rod([cx,h+.93,.173],[cx,h+1.71,.173],.129,dark)
  for(const top of [1.647,1.728])add(new T.CylinderGeometry(.181,.183,.027,44),dark,cx,h+top,.173)
  for(const x of [-.236*w,-.184*w]){
    box(x,1.64,.148,.085,.274,.119,dark)
    for(const sign of [-1,1])box(x,1.64+.142*sign,.156,.079,.016,.101,lamp)
    const light=new T.PointLight(0xffce8b,.43*s.lights[2],1.35,1.65)
    light.position.set(x,1.64,.307)
    root.add(light)
  }
  if(!s.cut){
    box(0,h+.032,.793,w+1.34,.26,.108,frame)
    for(let i=0;i<9;i++)add(new T.CylinderGeometry(.053,.054,.018,28),lamp,(i-4)*w/9,h-.161,.49)
  }
  if(deck>=2.3&&s.terrace==='Loungers'){
    for(const x of [w*.243,w*.243+1.28]){
      const z=deck*.52
      for(const sign of [-1,1]){
        box(x+sign*.364,.295,z,.057,.106,1.966,oak)
        for(const end of [-1,1])box(x+sign*.364,.14,z+end*.873,.056,.331,.062,oak)
      }
      for(let j=0;j<13;j++)box(x,.331,z-.874+.146*j,.718,.038,.108,oak)
      room.pad(x,.41,z+.341,.758,.13,1.212,room.fabric)
      room.pad(x,.607,z-.569,.753,.126,.863,room.fabric).rotation.x=.572
      room.pad(x,.812,z-.699,.621,.147,.237,room.bone,true).rotation.x=.572
      room.shade(x,-.006,z,1.2,2.87)
    }
    room.turn(w*.243+.64,0,deck*.62,[[.182,0],[.21,.038],[.109,.264],[.203,.42],[.19,.45],[0,.45]],concrete)
  }else if(deck>=2.3&&s.terrace==='Bench'){
    for(const i of [-1,1])box(w*.285+i*.82,.191,deck*.61,.132,.387,.521,frame)
    box(w*.285,.416,deck*.61,2.16,.092,.569,oak)
    room.pad(w*.285,.531,deck*.61,2.08,.141,.528,room.fabric)
  }
  // Planting beds are outside the deck footprint. Plant geometry is shared.
  function specimen(type,x,y,z,i,scale){
    const key='coast-'+type+(i%3)
    if(!vegetation.has(key))vegetation.set(key,plant(type,17+i%3,7,12))
    const mesh=vegetation.get(key).clone()
    mesh.userData.retain=true
    mesh.position.set(x,y,z)
    mesh.rotation.y=i*2.4
    mesh.scale.multiplyScalar(scale)
    root.add(mesh)
  }
  // Break the approach into individual slabs and planted shoulders.
  if(!s.summer)for(let j=0;j<9;j++){
    box(.22,-.367,deck+1.36+j*.59,1.51,.085,.523,concrete)
  }
  if(s.bed!=='Clear'){
    if(!s.summer)for(const sign of [-1,1])for(let j=0;j<15;j++){
      const x=.22+sign*(1.392+.311*(j%4)+.152*Math.sin(j*2))
      const kind=s.bed==='Flax'?'Harakeke':s.bed==='Daisies'||j%3?'Marlborough rock daisy':'Carex testacea'
      specimen(kind,x,-.374,deck+1.84+j*.245,j,.747+.254*Math.cos(j))
    }
    for(const sign of [-1,1]){
      for(let i=0;i<(s.summer?7:19);i++){
        const type=s.bed==='Flax'?'Harakeke':s.bed==='Daisies'?'Marlborough rock daisy':
          ['Carex testacea','Marlborough rock daisy','Harakeke','Marlborough rock daisy','Hebe'][i%5]
        const onWall=i<7
        const x=sign*(onWall?w*(.32+.027*i):w*.131+.438*(i-7))
        const z=deck+(onWall?.53+.16*Math.sin(i*7):1.45+.223*Math.cos(i*4))
        specimen(type,x,onWall?.129:-.374,z,i,(onWall?.68:.97)+.12*Math.sin(i*7))
      }
    }
    if(deck>=2.7&&s.summer)plantedBed(s,{root,add,specimen})
    else if(deck>=2.3){
      box(cx,.22,deck-.493,cw+.27,.442,.593,dark)
      for(let j=-2;j<=2;j++){
        const type=s.bed==='Daisies'?'Marlborough rock daisy':s.bed==='Flax'||j===0?'Harakeke':'Carex testacea'
        specimen(type,cx+j*cw*.209,.44,deck-.49,j+2,.52)
      }
    }
  }
}

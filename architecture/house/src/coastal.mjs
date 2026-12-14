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
    curtain.computeVertexNormals()
    const fabric=room.bone.clone()
    fabric.side=T.DoubleSide
    add(curtain,fabric,x,(h-.13)*.5,-.109)
  }
  // Recessed sleeping wing, with a passage behind the return wall.
  box(-.185*w,h/2,-1.92,.14,h,3.84,white)
  box(-.342*w,h/2,-4.02,w*.316,h,.127,white)
  box(-.343*w,h/2,-3.92,w*.31,h,.048,oak)
  room.shade(bedroom,0,-2.69,3.47,3.92,.95)
  box(bedroom,.152,-2.711,1.631,.282,2.09,dark)
  box(bedroom,.313,-2.711,1.991,.118,2.34,oak)
  room.pad(bedroom,.782,-3.74,2.025,1.289,.148,room.olive)
  for(let i=-1;i<=1;i+=2){
    const x=bedroom+i*1.275
    box(x,.481,-3.53,.489,.124,.462,oak)
    room.turn(x,.545,-3.499,[[.047,0],[.071,.022],[.066,.12],[.031,.154],[.033,.18],[.026,.18]],room.bone)
    room.pillow(bedroom+i*.448,.812,-3.348,.655,.346,.213,room.ink,.72,.076*i)
  }
  room.pad(bedroom,.481,-2.735,1.96,.239,2.31,room.bone)
  room.pad(bedroom,.628,-2.44,2.03,.176,1.852,room.fabric,true)
  room.pad(bedroom,.702,-1.864,2.065,.109,.601,room.olive,true)
  for(const sign of [-1,1]){
    room.pillow(bedroom+sign*.45,.793,-3.491,.857,.475,.213,room.bone,.62,.071*sign)
    room.pendant(bedroom+sign*1.21,1.293,-3.365,h-.133,s.lights[1],.55)
  }
  const b=new T.PointLight(0xffcd92,4*s.lights[1],5)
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
    if(deck>=2.3){
      box(cx,.22,deck-.493,cw+.27,.442,.593,dark)
      for(let j=-2;j<=2;j++){
        const type=s.bed==='Daisies'?'Marlborough rock daisy':s.bed==='Flax'||j===0?'Harakeke':'Carex testacea'
        specimen(type,cx+j*cw*.209,.44,deck-.49,j+2,.52)
      }
    }
  }
}

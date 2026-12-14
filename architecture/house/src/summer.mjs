import {kitchenBay} from './kitchen-bay.mjs?v=terrace12'
import {summerFood} from './summer-food.mjs'
import * as T from 'three'
import {brushedMetal,easedSlab,oiledTeak,outdoorDining,foldedLinen} from './summer-furnishings.mjs?v=terrace12'

export const summerEvenings=['Late afternoon','Dusk']
export const louvreOptions=['Open','Half shade','Closed']
export const lidOptions=['Closed','Open']
export const louvreAngle=(name)=>[Math.PI*.46,Math.PI*.26,0][Math.max(0,louvreOptions.indexOf(name))]
export const lidAngle=(name)=>name==='Open'?-1.82:0
export const summerFits=s=>s.deck>=2.7

// Consolidate static geometry by material/shadow class. Animated louvres,
// the hinged hood and the already-instanced rope backs stay independent.
function batchTerrace(root,from,animated){
  const batches=new Map()
  for(const o of root.children.slice(from)){
    if(!o.isMesh||o.isInstancedMesh||animated.has(o)||!o.geometry.attributes.uv)continue
    const key=o.material.uuid+'/'+o.castShadow+'/'+o.receiveShadow
    if(!batches.has(key))batches.set(key,[])
    batches.get(key).push(o)
  }
  const vector=new T.Vector3(),normal=new T.Vector3(),nm=new T.Matrix3()
  for(const rows of batches.values()){
    if(rows.length<3)continue
    let size=0,nindex=0
    for(const o of rows){
      size+=o.geometry.attributes.position.count
      nindex+=o.geometry.index?.count??o.geometry.attributes.position.count
    }
    const xyz=new Float32Array(size*3),normals=new Float32Array(size*3),uv=new Float32Array(size*2)
    const faces=size>65535?new Uint32Array(nindex):new Uint16Array(nindex)
    let offset=0,triangle=0
    for(const o of rows){
      o.updateMatrix();nm.getNormalMatrix(o.matrix)
      const p=o.geometry.attributes.position,n=o.geometry.attributes.normal,t=o.geometry.attributes.uv,index=o.geometry.index
      for(let j=0;j<p.count;j++){
        vector.fromBufferAttribute(p,j).applyMatrix4(o.matrix).toArray(xyz,(j+offset)*3)
        normal.fromBufferAttribute(n,j).applyNormalMatrix(nm).toArray(normals,(j+offset)*3)
        uv[(j+offset)*2]=t.getX(j);uv[(j+offset)*2+1]=t.getY(j)
      }
      const neg=o.matrix.determinant()<0
      const at=j=>offset+(index?index.getX(j):j)
      for(let j=0;j<(index?.count??p.count);j+=3){
        faces[triangle++]=at(j)
        faces[triangle++]=at(j+(neg?2:1))
        faces[triangle++]=at(j+(neg?1:2))
      }
      offset+=p.count
      o.removeFromParent()
      o.geometry.dispose()
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(xyz,3))
    g.setAttribute('normal',new T.BufferAttribute(normals,3))
    g.setAttribute('uv',new T.BufferAttribute(uv,2))
    g.setIndex(new T.BufferAttribute(faces,1))
    const batch=new T.Mesh(g,rows[0].material)
    batch.castShadow=rows[0].castShadow
    batch.receiveShadow=rows[0].receiveShadow
    root.add(batch)
  }
}

export function summerTerrace(s,{root,room,finishes,add,box,rod,finish}){
  const start=root.children.length
  // Unbranded conceptual models. The study doesn't imply fit, clearances,
  // approvals, supply or installation for a particular appliance.
  const left=-s.width*.435, z=s.deck*.49, canopy=-s.width*.235
  const dark=s.outdoorTimber==='Charcoal',honey=s.outdoorTimber==='Natural'
  const black=finish('#323936'),cedar=oiledTeak(dark?0x424850:honey?0xe3d7c1:0xc8b397)
  const inner=new T.MeshStandardMaterial({color:0x242926,roughness:.64,metalness:.68})
  const steel=brushedMetal(0x9ea5a2,.29)
  const lid=brushedMetal(0x383838,.19)
  const bright=brushedMetal(0xb2b7b5,.21),cabinet=oiledTeak(dark?0x2f3438:honey?0xb7ab95:0x67665f)
  const darkGap=finish('#2b302e')
  function slab(x,y,z,w,h,d,r,m){return add(easedSlab(w,h,d,r,.003),m,x,y,z)}
  function frontSlab(x,y,z,w,h,depth,r,m){
    const panel=add(easedSlab(w,depth,h,r,.0021),m,x,y,z)
    panel.rotation.x=Math.PI/2
    return panel
  }
  const hinge=new T.Group()
  hinge.position.set(left,.965,z-.28)
  root.add(hinge)
  // Sculpted lid with its joint along the rear edge, rather than a
  // decorative block that translates out of its housing.
  const contour=new T.Shape()
  contour.moveTo(0,0)
  contour.lineTo(0,.105)
  contour.bezierCurveTo(.035,.248,.177,.292,.304,.285)
  contour.bezierCurveTo(.434,.279,.545,.175,.561,.057)
  contour.lineTo(.568,0)
  contour.closePath()
  const hood=new T.ExtrudeGeometry(contour,{depth:.716,bevelEnabled:true,bevelThickness:.012,bevelSize:.013,bevelSegments:3,curveSegments:26})
  hood.rotateY(-Math.PI/2)
  hood.translate(.358,0,0)
  const body=add(hood,lid,0,0,0)
  hinge.add(body)
  function lidBox(x,y,z,w,h,d,m){const part=box(x,y,z,w,h,d,m);hinge.add(part);return part}
  const handle=add(new T.CylinderGeometry(.013,.013,.60,28),bright,0,.071,.601)
  handle.rotation.z=Math.PI/2;hinge.add(handle)
  for(const side of [-1,1])lidBox(side*.276,.071,.568,.028,.027,.071,steel)
  for(const side of [-1,1]){
    const trim=lidBox(side*.365,.012,.287,.020,.027,.545,bright)
    trim.castShadow=false
  }
  // End ferrules turn with the lid. The working gauge is in kitchenBay.
  for(const sign of [-1,1]){
    const cuff=add(new T.CylinderGeometry(.016,.016,.018,24),steel,sign*.292,.071,.601)
    cuff.rotation.z=Math.PI/2
    hinge.add(cuff)
  }
  // Recessed inner liner, vent beads and a dark lower seam follow the hood.
  lidBox(0,-.002,.275,.685,.012,.503,inner)
  for(const side of [-1,1]){
    lidBox(side*.348,-.008,.276,.008,.014,.528,steel)
    for(let k=0;k<5;k++)lidBox(side*.274,-.011,.162+k*.033,.077,.007,.008,black)
  }
  for(const y of [.017,.105,.44,.529])lidBox(0,-.012,y,.672,.010,.008,steel)
  slab(left,.438,z,.754,.75,.565,.032,cabinet)
  slab(left,.045,z,.768,.102,.557,.024,black)
  frontSlab(left,.467,z+.283,.741,.635,.032,.013,darkGap)
  slab(left,.870,z,.773,.166,.557,.027,inner)
  frontSlab(left,.869,z+.282,.749,.153,.028,.018,steel)
  slab(left,.955,z,.757,.028,.569,.023,inner)
  for(const side of [-1,1])slab(left,.96,z+side*.268,.757,.024,.031,.011,bright)
  for(let i=0;i<17;i++)box(left+(i-8)*.039,.971,z,.010,.021,.478,inner)
  for(const side of [-1,1])box(left+side*.36,.961,z,.022,.028,.55,steel)
  for(let i=0;i<4;i++){
    const kx=left+(i-1.5)*.122
    add(new T.TorusGeometry(.032,.004,9,36),bright,kx,.872,z+.304)
    // Alternating ridge radii give the rotating collars a machined grip.
    const collar=new T.CylinderGeometry(.026,.029,.021,88,1,true)
    const p=collar.attributes.position
    for(let j=1;j<p.count;j+=2){
      const i=j<89?j:j+1
      if(i<p.count){p.setX(i,p.getX(i)*.95);p.setZ(i,p.getZ(i)*.95)}
    }
    collar.computeVertexNormals()
    add(collar,steel,kx,.872,z+.320).rotation.x=Math.PI/2
    add(new T.CylinderGeometry(.0255,.0255,.004,56),inner,kx,.872,z+.330).rotation.x=Math.PI/2
    frontSlab(kx,.884,z+.333,.004,.013,.004,.001,bright)
  }
  for(const side of [-1,1]){
    add(new T.CylinderGeometry(.029,.029,.022,20),steel,left+side*.344,.932,z-.272).rotation.z=Math.PI/2
  }
  // Outdoor prep counter, a shallow ceramic dish, citrus and a linen towel.
  const prep=left+.89
  slab(prep,.433,z,1.03,.821,.53,.022,cabinet)
  slab(prep,.045,z,1.028,.102,.52,.027,black)
  frontSlab(prep,.454,z+.266,1.015,.740,.033,.012,darkGap)
  kitchenBay(s,{root,room,finishes,add,box,rod,slab,frontSlab,left,z,canopy,hinge,black,inner,cedar,bright})
  summerFood(root,prep+.22,.9065,z+.067)
  foldedLinen(add,prep-.228,.9065,z+.014)
  const low=.76, high=s.deck-.32, cy=2.51, span=Math.min(2.55,s.width*.188)
  const blades=[]
  // A separate shade bay over the table, away from the freestanding grill.
  for(const ix of [-1,1])for(const pz of [low,high]){
    box(canopy+ix*span/2,cy*.5,pz,.083,cy,.083,black)
    const x=canopy+ix*span/2
    slab(x,.009,pz,.154,.02,.154,.012,black)
    slab(x,.041,pz,.096,.055,.096,.007,black)
    for(const a of [-1,1])for(const b of [-1,1]){
      const px=x+a*.058,pz0=pz+b*.058
      add(new T.CylinderGeometry(.009,.009,.003,18),steel,px,.0205,pz0)
      add(new T.CylinderGeometry(.006,.006,.007,6),bright,px,.025,pz0)
    }
  }
  for(const ix of [-1,1])box(canopy+ix*span/2,cy,(high+low)/2,.099,.147,high-low+.10,black)
  for(const pz of [low,high])box(canopy,cy,pz,span+.089,.147,.113,black)
  const n=Math.max(6,Math.ceil((high-low)/.218))
  for(let i=0;i<n;i++){
    const step=(high-low)/n
    const pivot=low+(i+.5)*step
    const blade=slab(canopy,cy+.024,pivot,span-.111,.041,step-.012,.012,cedar)
    for(const side of [-1,1]){
      const x=canopy+side*span/2
      add(new T.CylinderGeometry(.013,.013,.123,18),steel,x,cy+.024,pivot).rotation.z=Math.PI/2
      add(new T.CylinderGeometry(.017,.017,.005,24),black,x+side*.062,cy+.024,pivot).rotation.z=Math.PI/2
    }
    blades.push(blade)
  }
  outdoorDining(s,{root,room,add,rod,tableX:canopy,tableZ:s.deck*.60})
  if(s.time==='Dusk'){
    const lamp=new T.MeshStandardMaterial({color:0xffd8a4,emissive:0xffa853,emissiveIntensity:2.8})
    box(canopy,cy-.086,low+.022,span-.19,.014,.026,lamp)
    const light=new T.PointLight(0xffbc79,8,5,1.7)
    light.position.set(canopy,cy-.26,low+.29)
    root.add(light)
  }
  batchTerrace(root,start,new Set(blades))
  return {
    targets:[lidAngle(s.grillLid),louvreAngle(s.louvres)],
    set(angles){hinge.rotation.x=angles[0];for(const blade of blades)blade.rotation.x=angles[1]}
  }
}

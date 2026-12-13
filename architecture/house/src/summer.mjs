import * as T from 'three'
import {brushedMetal,easedSlab,oiledTeak,outdoorDining} from './summer-furnishings.mjs'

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

export function summerTerrace(s,{root,add,box,rod,finish}){
  const start=root.children.length
  // Unbranded conceptual models. The study doesn't imply fit, clearances,
  // approvals, supply or installation for a particular appliance.
  const left=-s.width*.435, z=s.deck*.49, canopy=-s.width*.235
  const black=finish('#323936'),cedar=oiledTeak(0xdfd4bd),sand=finish('#d7c9a7')
  const stone=finish('#c4b8a5'),green=finish('#58694b')
  const inner=new T.MeshStandardMaterial({color:0x242926,roughness:.64,metalness:.68})
  const steel=brushedMetal(0x9ea5a2,.29)
  const lid=brushedMetal(0xaeb5b5,.255)
  const bright=brushedMetal(0xb2b7b5,.21),cabinet=oiledTeak(0x8e816e)
  const darkGap=finish('#2b302e')
  function slab(x,y,z,w,h,d,r,m){return add(easedSlab(w,h,d,r,.003),m,x,y,z)}
  function frontSlab(x,y,z,w,h,depth,r,m){
    const panel=add(easedSlab(w,depth,h,r,.0021),m,x,y,z)
    panel.rotation.x=Math.PI/2
    return panel
  }
  function seamFrame(x,y,z,w,h,material){
    for(const side of [-1,1]){
      frontSlab(x+side*(w*.5-.018),y,z,.036,h,.025,.007,material)
      frontSlab(x,y+side*(h*.5-.019),z,w-.072,.038,.025,.006,material)
    }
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
  const dial=add(new T.CylinderGeometry(.035,.035,.014,24),steel,0,.135,.519)
  dial.rotation.x=1.23
  hinge.add(dial)
  slab(left,.438,z,.754,.75,.565,.032,cabinet)
  slab(left,.063,z,.785,.067,.557,.024,black)
  frontSlab(left,.467,z+.283,.741,.635,.032,.013,darkGap)
  for(const side of [-1,1]){
    const dx=left+side*.188
    frontSlab(dx,.468,z+.298,.349,.606,.022,.025,cabinet)
    seamFrame(dx,.468,z+.315,.347,.608,cedar)
    for(let j=-1;j<=1;j++)frontSlab(dx+j*.082,.473,z+.314,.077,.521,.019,.008,cabinet)
    frontSlab(dx,.708,z+.329,.094,.014,.019,.005,steel)
  }
  slab(left,.870,z,.773,.166,.557,.027,inner)
  frontSlab(left,.869,z+.282,.749,.153,.028,.018,steel)
  slab(left,.955,z,.757,.028,.569,.023,bright)
  for(let i=0;i<17;i++)box(left+(i-8)*.039,.971,z,.010,.021,.478,inner)
  for(const side of [-1,1])box(left+side*.36,.961,z,.022,.028,.55,steel)
  for(let i=0;i<4;i++){
    const kx=left+(i-1.5)*.122
    add(new T.TorusGeometry(.032,.004,9,36),bright,kx,.872,z+.304)
    add(new T.CylinderGeometry(.026,.029,.021,32),inner,kx,.872,z+.320).rotation.x=Math.PI/2
    frontSlab(kx,.884,z+.333,.004,.013,.004,.001,bright)
  }
  for(const side of [-1,1]){
    add(new T.CylinderGeometry(.029,.029,.022,20),steel,left+side*.344,.932,z-.272).rotation.z=Math.PI/2
  }
  // Outdoor prep counter, a shallow ceramic dish, citrus and a linen towel.
  const prep=left+.89
  slab(prep,.433,z,1.03,.821,.53,.022,cabinet)
  slab(prep,.063,z,1.039,.068,.52,.027,black)
  frontSlab(prep,.454,z+.266,1.015,.740,.033,.012,darkGap)
  for(let i=0;i<3;i++){
    const yy=.235+i*.235
    frontSlab(prep,yy,z+.290,.984,.226,.031,.027,cabinet)
    const grain=frontSlab(prep,yy,z+.310,.947,.196,.019,.011,cedar)
    grain.castShadow=false
    frontSlab(prep,yy+.062,z+.325,.318,.014,.029,.004,darkGap)
    frontSlab(prep,yy+.064,z+.336,.291,.009,.021,.002,bright)
  }
  slab(prep,.872,z,1.067,.069,.577,.039,stone)
  const platter=[[.037,0],[.094,.007],[.153,.028],[.176,.046],[.176,.054],[.162,.054],[.119,.028],[.038,.016]]
  add(new T.LatheGeometry(platter.map(v=>new T.Vector2(...v)),36),sand,prep+.22,.913,z+.067)
  const citrus=[finish('#dfa747'),finish('#a5a14d'),finish('#d78548')]
  for(let i=0;i<5;i++){
    const t=2.43*i
    const fruit=add(new T.SphereGeometry(.045,18,10),citrus[i%3],prep+.22+.077*Math.cos(t),.969+.014*(i%2),z+.067+.082*Math.sin(t))
    fruit.scale.set(1,.83,.94)
  }
  box(prep-.26,.919,z+.052,.201,.019,.363,green).rotation.y=.12
  for(let j=0;j<4;j++)box(prep-.305+j*.025,.931,z+.053,.004,.003,.351,sand).rotation.y=.12
  const low=.76, high=s.deck-.32, cy=2.51, span=Math.min(2.55,s.width*.188)
  const blades=[]
  // A separate shade bay over the table, away from the freestanding grill.
  for(const ix of [-1,1])for(const pz of [low,high]){
    box(canopy+ix*span/2,cy*.5,pz,.083,cy,.083,black)
    box(canopy+ix*span/2,.033,pz,.147,.018,.147,black)
  }
  for(const ix of [-1,1])box(canopy+ix*span/2,cy,(high+low)/2,.099,.147,high-low+.10,black)
  for(const pz of [low,high])box(canopy,cy,pz,span+.089,.147,.113,black)
  const n=Math.max(6,Math.ceil((high-low)/.218))
  for(let i=0;i<n;i++){
    const step=(high-low)/n
    const blade=box(canopy,cy+.024,low+(i+.5)*step,span-.093,.041,step-.012,cedar)
    blades.push(blade)
  }
  outdoorDining(s,{root,add,rod,tableX:canopy,tableZ:s.deck*.60})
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

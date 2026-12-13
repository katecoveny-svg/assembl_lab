import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'

// Tī kōuka. One indexed crown of folded, drooping straps instanced at
// branching tips, with a shorter skirt of spent leaves below the new growth.
export function cabbageTrees(root,sites){
  const rng=random(417), vertices=[],colours=[],indices=[],uv=[]
  for(let i=0;i<136;i++){
    const dry=i<32,a=i*2.39996+rng()*.13,s=Math.sin(a),c=Math.cos(a)
    const rise=dry?-.48:.12+rng()*1.08
    const bend=dry?.64+rng()*.45:.12+1.26*(1.3-rise)*rng()
    const reach=dry?.15+rng()*.2:(1.22-.66*rise)*(.64+.56*rng())
    const colour=new T.Color(dry?0x866645:0x879c4e).multiplyScalar(.47+.75*rng())
    for(let j=0;j<=9;j++){
      const t=j/9,r=reach*(dry?Math.sin(t*2.3):t*(1.46-.46*t))
      const y=t*(rise-bend*t)
      const width=(1-t**1.7)*.046
      const index=vertices.length/3
      for(let k=-1;k<=1;k++){
        vertices.push(c*r-s*k*width,y+(k===0?width*.23:0),s*r+c*k*width)
        const lum=(.44+.56*t)*(k===0?1.23:1)
        colours.push(colour.r*lum,colour.g*lum,colour.b*lum)
        uv.push((k+1)*.5,t)
      }
      if(j)for(let k=index;k<index+2;k++)indices.push(k-3,k-2,k,k,k-2,k+1)
    }
  }
  const crown=new T.BufferGeometry()
  for(const [name,arr,count] of [['position',vertices,3],['color',colours,3],['uv',uv,2]])crown.setAttribute(name,new T.Float32BufferAttribute(arr,count))
  crown.setIndex(indices)
  crown.computeVertexNormals()
  const bark=new T.MeshStandardMaterial({color:0x605244,roughness:.94})
  const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const trunks=new T.InstancedMesh(new T.CylinderGeometry(.079,.123,1,10),bark,sites.length*3)
  const crowns=new T.InstancedMesh(crown,leaves,sites.length*2)
  const tmp=new T.Object3D(),up=new T.Vector3(0,1,0)
  function limb(i,p,q){
    const delta=q.clone().sub(p)
    tmp.position.lerpVectors(p,q,.5)
    tmp.scale.set(1,delta.length(),1)
    tmp.quaternion.setFromUnitVectors(up,delta.normalize())
    tmp.updateMatrix()
    trunks.setMatrixAt(i,tmp.matrix)
  }
  sites.forEach(([x,z,h],i)=>{
    const fork=new T.Vector3(x+.27*Math.cos(i),h-1.24,z+.15)
    limb(i*3,new T.Vector3(x,-.8,z),fork)
    for(let j=0;j<2;j++){
      const end=fork.clone().add(new T.Vector3(j?.58:-.43,j?1.41:.82,j?-.25:.34))
      limb(i*3+j+1,fork,end)
      tmp.position.copy(end)
      tmp.rotation.set(.1*rng(),i*2+j,.18-.36*rng())
      tmp.scale.setScalar(.92+.35*rng())
      tmp.updateMatrix()
      crowns.setMatrixAt(i*2+j,tmp.matrix)
    }
  })
  bark.userData.anchored=true
  // The planting cache owns each mesh and reuses it across finish edits.
  for(const mesh of [trunks,crowns]){
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
}

// A pair of distant birds. Primary feathers bend separately at the wrist
// while the whole bird banks gently into its turn.
export function flight(root){
  const plumage=new T.MeshBasicMaterial({color:0x17232a,side:T.DoubleSide})
  function feather(length,depth,sweep){
    const shape=new T.Shape()
    shape.moveTo(0,0)
    shape.quadraticCurveTo(length*.46,depth*.37,length,sweep)
    shape.quadraticCurveTo(length*.36,-depth,0,-depth*.72)
    return new T.ShapeGeometry(shape,5).rotateX(Math.PI/2)
  }
  const inner=feather(.18,.11,-.024),outer=feather(.213,.082,-.11)
  const body=new T.SphereGeometry(1,10,6)
  const birds=[0,1].map(()=>{
    const bird=new T.Group()
    root.add(bird)
    const breast=new T.Mesh(body,plumage)
    breast.scale.set(.037,.035,.145)
    bird.add(breast)
    const wings=[-1,1].map(side=>{
      const wing=new T.Mesh(inner,plumage),tip=new T.Mesh(outer,plumage)
      wing.scale.x=side
      tip.position.set(.18,0,-.024)
      wing.add(tip)
      bird.add(wing)
      return {wing,tip,side}
    })
    return {bird,wings}
  })
  return t=>birds.forEach(({bird,wings},i)=>{
    const a=t*.29+i*.13-1.13,beat=t*16.2+i,effort=.14+.86*Math.max(0,Math.cos(t*2.2+i))
    bird.position.set(15*Math.sin(a),9.24+.49*i+.65*Math.sin(3*a),-5-7*Math.cos(a))
    bird.rotation.set(0,Math.atan2(15*Math.cos(a),7*Math.sin(a)),.27*Math.sin(a))
    for(const {wing,tip,side} of wings){
      wing.rotation.z=side*(.16+effort*.53*Math.sin(beat))
      tip.rotation.z=-.25+.47*effort*Math.sin(beat-.85)
    }
  })
}

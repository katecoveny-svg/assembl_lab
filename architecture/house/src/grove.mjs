import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'
import {barkTubes,barkMaterial} from './bark.mjs?v=plates2'

// Tī kōuka. One indexed crown of folded, drooping straps instanced at
// branching tips, with a shorter skirt of spent leaves below the new growth.
export function cabbageTrees(root,sites){
  const rng=random(417), vertices=[],colours=[],indices=[],uv=[]
  for(let i=0;i<136;i++){
    const dry=i<26,a=i*2.39996+rng()*.39,twist=.81*rng()-.39
    const rise=dry?-.23:.08+rng()*1.06
    const bend=dry?.18+rng()*.61:.14+1.14*(1.3-rise)*rng()
    const reach=dry?.15+rng()*.2:(1.22-.66*rise)*(.64+.56*rng())
    const colour=new T.Color(dry?0x886b48:[0x829556,0x7d934e,0x809763][i%3]).multiplyScalar(.52+.69*rng())
    const breadth=.021+.017*rng()
    for(let j=0;j<=9;j++){
      const t=j/9,r=reach*(dry?Math.sin(t*2.3):t*(1.46-.46*t))
      const turn=a+t*twist,s=Math.sin(turn),c=Math.cos(turn)
      const y=t*(rise-bend*t)+.035*t*Math.sin(7*t+i)-.09*t**4
      const width=(1-t**1.9)*breadth
      const index=vertices.length/3
      for(let k=-1;k<=1;k++){
        vertices.push(c*r-s*k*width,y+width*(k===0?.43:k*Math.sin(i+t*3)),s*r+c*k*width)
        const lum=(.61+.46*t)*(k===0?1.14:1+.085*k)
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
  // Corky, fissured trunks that lean and fork with a smooth bend.
  const bark=barkMaterial({furrow:41,stretch:6})
  const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const crowns=new T.InstancedMesh(crown,leaves,sites.length*2)
  const tmp=new T.Object3D(),chains=[]
  sites.forEach(([x,z,h],i)=>{
    const foot=new T.Vector3(x,-.8,z)
    const fork=new T.Vector3(x+.26*Math.cos(i),h-1.24+.17*Math.sin(i*4.16),z+.14*Math.sin(i*2.4))
    const lean=foot.clone().lerp(fork,.5).add(new T.Vector3(.07*Math.sin(i*2.1),0,.06*Math.cos(i*1.7)))
    chains.push([[foot.clone().setY(-.95),foot,lean,fork],[.173,.136,.105,.115],12,6,'trunk'])
    for(let j=0;j<2;j++){
      const yaw=i*2.387+j*3.04,reach=.39+.16*Math.sin(i*4.67+j)
      const end=fork.clone().add(new T.Vector3(reach*Math.cos(yaw),(j?1.35:.88)+.18*Math.cos(yaw),reach*Math.sin(yaw)))
      const elbow=fork.clone().lerp(end,.38).add(new T.Vector3(.115*Math.cos(yaw),-.05,.093*Math.sin(yaw)))
      chains.push([[fork,elbow,end],[.087,.074,.053],10,5,'limb'])
      tmp.position.copy(end)
      tmp.rotation.set(.1*rng(),i*2+j,.18-.36*rng())
      tmp.scale.setScalar(.72+.38*rng())
      tmp.updateMatrix()
      crowns.setMatrixAt(i*2+j,tmp.matrix)
    }
  })
  bark.userData.anchored=true
  const trunks=new T.Mesh(barkTubes(chains,{tint:[.2,.178,.148],seed:4}),bark)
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

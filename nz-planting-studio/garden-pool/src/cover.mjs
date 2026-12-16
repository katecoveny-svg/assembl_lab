import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'
import {endDeck,species} from './model.mjs'

// Ground detail follows the edge of planted drifts, without adding
// chargeable plants to the design. Share one folded rosette and two
// curled, spent leaflets across all beds. Local radius stays under 9 cm.
export function groundCover(){
  const point=[],tone=[],indices=[],rng=random(641)
  for(let i=0;i<11;i++){
    const dry=i>8,a=i*2.39996+.25*rng(),c=Math.cos(a),s=Math.sin(a)
    const hue=new T.Color(dry?0xa17a4a:i%2?0x688044:0x465a30)
    const reach=.044+.036*rng(),lift=dry?.004:.049-.0038*i
    const w=.009+.011*rng()
    function tip(u,v,h,gain){
      point.push(c*u-s*v,h,s*u+c*v)
      tone.push(hue.r*gain,hue.g*gain,hue.b*gain)
      return point.length/3-1
    }
    const j=tip(0,0,0,.24)
    tip(.56*reach,-w,lift*.81+.006,.65)
    tip(.53*reach,0,lift*.85+.012,1.16)
    tip(.58*reach,w*.9,lift*.75+.003,.89)
    tip(reach,0,lift,1.03)
    indices.push(j,j+1,j+2,j,j+2,j+3,j+1,j+4,j+2,j+2,j+4,j+3)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(point,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(tone,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  function fill(group,state,leaf){
    const {house,deck,items,age}=state,ends=endDeck(state)
    const paved=items.filter(p=>!species.includes(p.type))
    const mats=[],dummy=new T.Object3D(),radius=.48+.52*Math.sqrt(age/7)
    for(const p of items){
      if(!species.includes(p.type)||p.z< -4.25)continue
      const rand=random(Math.imul(Math.round(p.x*1000),47113)^Math.imul(Math.round(p.z*1000),7393))
      const spread=(p.type==='Marlborough rock daisy'?.34:p.type.startsWith('Carex')?.41:.56)*radius
      const heading=rand()*Math.PI*2
      for(let j=0;j<4&&mats.length<384;j++){
        const a=heading+.41*j+.48*rand()
        const r=spread*(.71+.46*rand())
        const x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a)
        const scale=.64+rand()*.68,yaw=rand()*6.28
        const pad=.09*scale
        if(x< -6.42+pad||x>8-pad||z>6-pad||z< -4.7+pad)continue
        if(Math.abs(x-state.x)<ends.offset+ends.width+pad&&Math.abs(z-state.z)<ends.run/2+pad)continue
        if(Math.abs(x-state.x)<state.length/2+pad&&z<state.z)continue
        if(Math.abs(x)<house/2+pad&&z< -5+deck+pad)continue
        if(paved.some(t=>Math.abs(x-t.x)<.25+pad&&Math.abs(z-t.z)<.25+pad))continue
        dummy.position.set(x,.001,z);dummy.rotation.y=yaw
        dummy.scale.set(scale,scale,scale)
        dummy.updateMatrix()
        mats.push(dummy.matrix.clone())
      }
    }
    if(!mats.length)return
    material.color.copy(leaf)
    const batch=new T.InstancedMesh(geometry,material,mats.length)
    batch.receiveShadow=true
    batch.userData.lowGrass=true
    mats.forEach((m,i)=>batch.setMatrixAt(i,m))
    group.add(batch)
  }
  return {fill,dispose(){geometry.dispose();material.dispose()}}
}

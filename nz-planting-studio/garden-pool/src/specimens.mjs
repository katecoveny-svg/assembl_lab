import * as T from 'three'
import {plant} from '../../../shared/garden/plants.mjs'
import {species} from './model.mjs'

// Seeded variants share buffers. Editing a wall or pool should never
// regenerate the botanical library or compile fresh plant materials.
export function nursery(){
  const stock=new Map()
  function clear(){
    for(const m of stock.values()){m.geometry.dispose();m.material.dispose()}
    stock.clear()
  }
  let flowering
  function fill(group,state){
    const bloom=state.month===12||state.month<=2
    if(bloom!==flowering){clear();flowering=bloom}
    const batches=new Map()
    for(const [i,p] of state.items.entries()){
      if(!species.includes(p.type))continue
      const variant=i%(p.type==='Pōhutukawa'?2:7),key=p.type+variant
      if(!stock.has(key))stock.set(key,plant(p.type,variant+12,7,state.month))
      if(!batches.has(key))batches.set(key,[])
      batches.get(key).push({...p,i})
    }
    const dummy=new T.Object3D()
    for(const [key,list] of batches){
      const m=stock.get(key)
      const batch=new T.InstancedMesh(m.geometry,m.material,list.length)
      batch.castShadow=batch.receiveShadow=true
      list.forEach(({x,z,i},j)=>{
        dummy.rotation.y=i*2.39996
        dummy.position.set(x,0,z)
        const factor=m.scale.x*(.38+.62*Math.sqrt(state.age/7))
        dummy.scale.set(factor,factor*(.9+.18*Math.sin(i*11)),factor)
        dummy.updateMatrix()
        batch.setMatrixAt(j,dummy.matrix)
      })
      group.add(batch)
    }
  }
  return {fill,clear}
}

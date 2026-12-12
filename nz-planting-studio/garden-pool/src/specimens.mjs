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
  function season(state){
    const bloom=[12,1,2].includes(state.month)?2:[3,11].includes(state.month)?1:0
    if(bloom!==flowering){clear();flowering=bloom}
  }
  function specimen(p,i,month){
    const variant=i%(p.type==='Pōhutukawa'?2:5),key=p.type+variant
    if(!stock.has(key))stock.set(key,plant(p.type,variant+12,7,month))
    return key
  }
  // Let the browser paint and handle input between batches of new meshes.
  async function prepare(state){
    season(state)
    let start=performance.now()
    for(const [i,p] of state.items.entries()){
      if(!species.includes(p.type))continue
      specimen(p,i,state.month)
      if(performance.now()-start>10){
        await new Promise(resolve=>setTimeout(resolve,0))
        start=performance.now()
      }
    }
  }
  function fill(group,state){
    season(state)
    const batches=new Map()
    for(const [i,p] of state.items.entries()){
      if(!species.includes(p.type))continue
      const key=specimen(p,i,state.month)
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
        dummy.position.set(x,potted(key,z,state,x)?.30:0,z)
        const factor=m.scale.x*(.38+.62*Math.sqrt(state.age/7))
        dummy.scale.set(factor,factor*(.9+.18*Math.sin(i*11)),factor)
        dummy.updateMatrix()
        batch.setMatrixAt(j,dummy.matrix)
      })
      group.add(batch)
    }
  }
  return {prepare,fill,clear}
}
function potted(key,z,s,x){return key.startsWith('Bougainvillea')&&z< -4.5&&z> -5&&Math.abs(x)<=s.house/2}

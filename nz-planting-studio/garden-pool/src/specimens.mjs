import * as T from 'three'
import {borderStock} from './border.mjs?v=atelier1'
import {species} from './model.mjs'

// Seeded variants share buffers. Editing a wall or pool should never
// regenerate the botanical library or compile fresh plant materials.
export function nursery(){
  const stock=new Map(),wind={value:0}
  function clear(){
    for(const parts of stock.values())for(const m of parts){m.geometry.dispose();m.material.dispose()}
    stock.clear()
  }
  let flowering
  function season(state){
    const bloom=[12,1,2].includes(state.month)?2:[3,11].includes(state.month)?1:0
    if(bloom!==flowering){clear();flowering=bloom}
  }
  // Derive variation from the stem location. Erasing one shrub must not
  // change every other crown or turn the whole border through an angle.
  function seed(p){
    return Math.abs(Math.imul(Math.round(p.x*1000),73856093)^Math.imul(Math.round(p.z*1000),19349663))%997
  }
  function specimen(p,month){
    const i=seed(p)
    const variant=i%(['Mamaku','Pōhutukawa'].includes(p.type)?2:5),key=p.type+variant
    if(!stock.has(key))stock.set(key,borderStock(p.type,variant+12,month,wind,true))
    return key
  }
  // Let the browser paint and handle input between batches of new meshes.
  async function prepare(state){
    season(state)
    let start=performance.now()
    for(const p of state.items){
      if(!species.includes(p.type))continue
      specimen(p,state.month)
      if(performance.now()-start>10){
        await new Promise(resolve=>setTimeout(resolve,0))
        start=performance.now()
      }
    }
  }
  function fill(group,state){
    season(state)
    const batches=new Map()
    for(const p of state.items){
      if(!species.includes(p.type))continue
      const key=specimen(p,state.month)
      if(!batches.has(key))batches.set(key,[])
      batches.get(key).push({...p,i:seed(p)})
    }
    const dummy=new T.Object3D()
    for(const [key,list] of batches)for(const m of stock.get(key)){
      const batch=new T.InstancedMesh(m.geometry,m.material,list.length)
      batch.castShadow=batch.receiveShadow=true
      list.forEach(({x,z,i},j)=>{
        dummy.rotation.y=i*2.39996
        dummy.position.set(x,potted(key,z,state,x)?.30:0,z)
        const factor=(.38+.62*Math.sqrt(state.age/7))
        dummy.scale.set(factor,factor*(.9+.18*Math.sin(i*11)),factor)
        dummy.updateMatrix()
        batch.setMatrixAt(j,dummy.matrix.multiply(m.local))
      })
      group.add(batch)
    }
  }
  return {prepare,fill,clear,wind}
}
function potted(key,z,s,x){return key.startsWith('Bougainvillea')&&z< -4.5&&z> -5&&Math.abs(x)<=s.house/2}

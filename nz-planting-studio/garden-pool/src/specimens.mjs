import * as T from 'three'
import {borderStock} from './border.mjs?v=dusk2'
import {groundCover} from './cover.mjs?v=leaf2'
import {flowering} from '../../../shared/garden/plants.mjs?v=coastal3'
import {species,PLANTER} from './model.mjs'

// Seeded variants share buffers. Editing a wall or pool should never
// regenerate the botanical library or compile fresh plant materials.
export function nursery(growth){
  const stock=new Map(),wind={value:0}
  const cover=groundCover(),leaf=new T.Color()
  function release(parts){
    for(const m of parts){m.geometry.dispose();m.material.dispose()}
  }
  function clear(){
    for(const {parts} of stock.values())release(parts)
    stock.clear()
    cover.dispose()
  }
  let month
  function season(state){
    if(month===state.month)return
    month=state.month
    // Retain evergreen buffers and the fern canopy across seasons.
    for(const [key,entry] of stock)if(entry.bloom!==flowering(entry.kind,month)){
      release(entry.parts)
      stock.delete(key)
    }
    // Subtle spring flush and sun-cured autumn tones on evergreen leaves.
    const flush=Math.max(0,Math.cos((month-10)*Math.PI/6))
    const dry=Math.max(0,Math.cos((month-3)*Math.PI/6))
    const cool=Math.max(0,Math.cos((month-6)*Math.PI/6))
    leaf.setRGB(1+.17*dry+.09*flush-.09*cool,1+.16*flush-.06*cool,1-.13*dry+.12*cool)
  }
  // Derive variation from the stem location. Erasing one shrub must not
  // change every other crown or turn the whole border through an angle.
  function seed(p){
    return Math.abs(Math.imul(Math.round(p.x*1000),73856093)^Math.imul(Math.round(p.z*1000),19349663))%997
  }
  function specimen(p,month){
    const i=seed(p)
    const variant=i%(['Mamaku','Pōhutukawa'].includes(p.type)?2:5),key=p.type+variant
    if(!stock.has(key))stock.set(key,{kind:p.type,bloom:flowering(p.type,month),
      parts:borderStock(p.type,variant+12,month,wind,true,leaf)})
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
  function fill(group,state,preview=false){
    season(state)
    const batches=new Map()
    for(const p of state.items){
      if(!species.includes(p.type))continue
      const key=specimen(p,state.month)
      if(!batches.has(key))batches.set(key,[])
      batches.get(key).push({point:p,i:seed(p)})
    }
    const dummy=new T.Object3D(),tint=new T.Color()
    for(const [key,list] of batches)for(const m of stock.get(key).parts){
      const batch=new T.InstancedMesh(m.geometry,m.material,list.length)
      batch.castShadow=batch.receiveShadow=true
      list.forEach(({point,i},j)=>{
        const {x,z}=point
        dummy.rotation.y=i*2.39996
        dummy.position.set(x,potted(key,z,state,x)?.30:0,z)
        const factor=(.38+.62*Math.sqrt(state.age/7))
        dummy.scale.set(factor,factor*(.9+.18*Math.sin(i*11)),factor)
        dummy.updateMatrix()
        // Subtle variations across the bed survive erasing and repainting.
        // Keep flower whites nearly neutral and all parts of a crown in sync.
        const exposure=.97+.082*Math.sin(1.27*x-.38*z)+.048*Math.cos(i*3.17)
        const warm=.05*Math.sin(i*2.18)
        tint.setRGB(1+warm,1,.99-warm).multiplyScalar(exposure)
        if(m.geometry.attributes.flex||m.material.map)tint.multiply(leaf)
        batch.setColorAt(j,tint)
        batch.setMatrixAt(j,dummy.matrix.multiply(m.local))
        growth?.keep(group,batch,point,j,dummy.matrix)
      })
      group.add(batch)
    }
    if(!preview)cover.fill(group,state,leaf)
  }
  function refreshCover(group,state){
    const prior=group.children.find(m=>m.userData.lowGrass)
    if(prior){group.remove(prior);prior.dispose()}
    cover.fill(group,state,leaf)
  }
  return {prepare,fill,clear,wind,refreshCover}
}
// A brush stroke opens the real plant meshes around their roots. This
// short transition has no effect on the selected year or measured quantities.
export function sprouting(){
  const starts=new WeakMap(),stems=new Map()
  const matrix=new T.Matrix4()
  function wake(items,clock){
    items.forEach((point,i)=>{
      if(!starts.has(point)&&species.includes(point.type))starts.set(point,clock+Math.min(.18,i*.035))
    })
  }
  function keep(group,batch,point,index,full){
    const start=starts.get(point)
    if(start===undefined)return
    const parts=stems.get(group)||[]
    parts.push({batch,index,point,start,full:full.clone()})
    stems.set(group,parts)
  }
  function forget(group){stems.delete(group)}
  function update(clock,instant){
    if(!stems.size)return false
    const ease=t=>t*t*(3-2*t),limit=t=>Math.max(0,Math.min(1,t))
    for(const [group,parts] of stems){
      let live=0
      for(const stem of parts){
        const {batch,index,point,start,full}=stem
        const t=instant?1:limit((clock-start)/.84)
        if(t>=1){
          batch.setMatrixAt(index,full)
          starts.delete(point)
        }else{
          parts[live++]=stem
          // Open the crown after the stem. Each component keeps its local
          // offset, so neither seed heads nor leaf clusters float free.
          const rise=.26+.74*ease(limit(t*1.37))
          const open=.25+.75*ease(limit(t*1.13))+.046*Math.sin(t*Math.PI*2.5)*Math.sin(t*Math.PI)
          matrix.makeScale(open,rise,open)
          matrix.setPosition(point.x*(1-open),0,point.z*(1-open))
          matrix.multiply(full)
          batch.setMatrixAt(index,matrix)
        }
        batch.instanceMatrix.needsUpdate=true
      }
      if(!live)stems.delete(group)
      else parts.length=live
    }
    return stems.size===0
  }
  return {wake,keep,forget,update}
}
function potted(key,z,s,x){return PLANTER.some(k=>key.startsWith(k))&&z< -4.5&&z> -5&&Math.abs(x)<=s.house/2}

import * as T from 'three'
import {takeoff} from './products.mjs'

export function drawBoards(s,width,{add,box,finish}){
  const t=takeoff(s,width)
  if(!t)return false
  const {item,rows,pieces,gap,count}=t
  const mat=finish(item.colour,true)
  mat.bumpScale=.0004
  const geo=new T.BoxGeometry()
  const anchor=add(geo,mat)
  const boards=new T.InstancedMesh(geo,mat,count)
  anchor.parent.add(boards)
  anchor.removeFromParent()
  boards.receiveShadow=boards.castShadow=true
  const unit=new T.Object3D()
  const step=width/pieces
  for(let i=0;i<rows;i++){
    const z=i*(item.width+gap)
    const d=Math.min(item.width,s.deck-z)
    for(let j=0;j<pieces;j++){
      const k=i*pieces+j
      unit.position.set((j+.5)*step-width/2,-.006-item.thickness/2,z+d/2)
      unit.scale.set(step-.002,item.thickness,d)
      unit.updateMatrix()
      boards.setMatrixAt(k,unit.matrix)
      boards.setColorAt(k,new T.Color().setScalar(.94+.055*Math.sin(k*23.71)))
    }
  }
  box(0,-.079,s.deck*.5,width,.094,s.deck,finish('#383c3b'))
  return boards
}

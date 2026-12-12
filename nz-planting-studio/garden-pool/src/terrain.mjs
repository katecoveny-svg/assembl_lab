import {boardPitch,endDeck} from './model.mjs'
import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'
export function terrain(s,{box,add,finish}){
  const rand=random(151)
  const lime=finish('#f8f9f3')
  box(-6.55,1.02,-1.66,.2,2.04,7.42,lime)
  box(-6.55,2.06,-1.66,.25,.07,7.48,lime)
  box(-5.54,.85,-4.99,2,1.7,.12,lime)
  const half=s.length/2,depth=s.width/2
  const paverCount=Math.ceil(s.length/.92)
  for(let i=0;i<paverCount;i++){
    const w=s.length/paverCount,gap=5-s.deck+s.z-depth-.18
    if(gap>.04)box(s.x-half+(i+.5)*w,.023,-5+s.deck+gap/2,w-.007,.056,gap,lime)
  }
  for(const side of [-1,1]){
    const boards=s.endBoards,{offset,run}=endDeck(s)
    for(let i=0;i<boards;i++)
      box(s.x+side*(offset+boardPitch*(i+.5)),.026,s.z,boardPitch-.004,.064,run,
        finish(['#c1c5c0','#aeb6b6','#d1d1ca'][i%3],true))
  }
  // Rolling, illustrative backdrop beyond the garden boundary.
  // Silhouettes below the ridge line, outside the costed garden.
  const positions=[],normals=[],colours=[]
  for(let i=0;i<210;i++){
    const x=-15-rand()*6,z=rand()*37-14
    const r=.46+1.32*rand(),high=rand()*1.24-.02
    const col=new T.Color([0x365f38,0x829644,0x3f6933,0x315439,0x547948][i%5])
    for(let j=0;j<170;j++){
      const a=rand()*6.283,t=rand()*1.51
      const u=Math.cos(a)*Math.sin(t),v=Math.cos(t),w=Math.sin(a)*Math.sin(t)
      const centre=new T.Vector3(x+u*r,(high+r)*v,z+w*r)
      const spread=.058+rand()*.084
      const colour=col.clone().multiplyScalar(.45+.58*v+rand()*.31)
      for(let k=0;k<3;k++){
        const theta=2.094*k+a
        positions.push(centre.x+spread*(rand()-.5),centre.y+spread*Math.sin(theta),centre.z+spread*Math.cos(theta))
        normals.push(u,v,w)
        colours.push(colour.r,colour.g,colour.b)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  add(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0).castShadow=false
  for(let j=0;j<3;j++){
    const g=new T.PlaneGeometry(95,16,160,20)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i)
      const top=2.3+j*2+1.4*Math.sin(x*.2+j)+.8*Math.cos(x*.35+j)+.16*rand()
      p.setY(i,(y+8)/16*(top+1)-1)
      p.setZ(i,-.38*y+.02*rand())
    }
    g.computeVertexNormals()
    const slope=add(g,finish(['#7d9846','#4f7a52','#436865'][j]),-23-j*8,0,0)
    slope.rotation.y=Math.PI/2
  }
}

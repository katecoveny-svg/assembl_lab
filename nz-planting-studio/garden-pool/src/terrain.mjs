import {timber} from './strokes.mjs'
import {plank} from './craft.mjs?v=atelier4'
import {windbreak,tuftedEdges} from './grounds.mjs'
import {boardPitch,endDeck,courses} from './model.mjs'
import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'
export function terrain(s,{box,add,finish}){
  const paver=finish('#d8cebc','limestone')
  const half=s.length/2,depth=s.width/2
  const paverCount=Math.ceil(s.length/.92)
  for(let i=0;i<paverCount;i++){
    const w=s.length/paverCount,gap=5-s.deck+s.z-depth-.18
    if(gap>.04)box(s.x-half+(i+.5)*w,.023,-5+s.deck+gap/2,w-.007,.056,gap,paver)
  }
  for(const side of [-1,1]){
    const {count:boards,step,gap,thick}=courses(s,true),{offset,run}=endDeck(s)
    if(boards)box(s.x+side*(offset+boards*step/2),.007,s.z,boards*step-.01,.031,run-.011,finish('#3b3a32'))
    for(let i=0;i<boards;i++){
      const face=finish(timber(s,i,true),true,'boards.'+i%4+'.end')
      face.userData.brush='boards'
      face.vertexColors=true
      const g=plank(run,step-gap,thick,x=>.96-.11*Math.cos(x*2.6+i*.8),i+side*.47,.226)
      add(g,face,s.x+side*(offset+step*(i+.5)),.080-thick/2,s.z).rotation.y=Math.PI/2
    }
  }
  const bare=s.items.filter(p=>['Pond','Gravel','Paving','Moss'].includes(p.type))
  tuftedEdges(add,[[-7.8,5.4,1.94,4.7],[-7.8,-4.41,-4.15,1.94]],.003,(x,z)=>
    (Math.abs(x-s.x)<half+.26+s.endBoards*boardPitch&&Math.abs(z-s.z)<depth+.26)||
    (Math.abs(x)<s.house/2+.1&&z< -5+s.deck+.05)||
    bare.some(p=>Math.abs(x-p.x)<.28&&Math.abs(z-p.z)<.28))
}
export function surrounds({box,add,finish}){
  const rand=random(151)
  const lime=finish('#f4eedf','plaster')
  box(-6.55,1.02,-1.66,.2,2.04,7.42,lime)
  box(-6.55,2.06,-1.66,.25,.07,7.48,lime)
  box(-5.54,.85,-4.99,2,1.7,.12,lime)
  // Rolling, illustrative backdrop beyond the garden boundary.
  // Silhouettes below the ridge line, outside the costed garden.
  const belt=[]
  for(let i=0;i<16;i++)belt.push([-13-rand()*6,-.58,-11+i*1.93,2+rand()*1.44,1.31+rand()*2.58])
  for(let i=0;i<9;i++)belt.push([-10+i*2.54,-.45,11+rand()*3,2.74,1.6+rand()*2.8])
  // The distant hedge continues round the side and behind the pavilion.
  // Keep all backdrop centres well outside the editable site.
  const row=random(714)
  for(let i=0;i<12;i++)belt.push([-14+i*2.76,-.52,-16.8-row()*3,2.8+row(),1.7+row()*4])
  for(let i=0;i<11;i++)belt.push([14+row()*2,-.45,-13+i*2.79,2.5+row(),1.3+row()*3])
  windbreak(add,belt)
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
    const slope=add(g,finish(['#657457','#4b6657','#496061'][j]),-23-j*8,0,0)
    slope.rotation.y=Math.PI/2
  }
}

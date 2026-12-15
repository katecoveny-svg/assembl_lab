// A scale model of a straight opening, a square turning bay and an open
// threshold into the lounge. Coordinates are metres. The diagram and this
// cutaway use the same analytic pose and stop at the same point of contact.
import * as T from 'three'
import {pose,products} from '../shared/coastal.mjs'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const Y=new T.Vector3(0,1,0)
const stone=(color,roughness=.8)=>new T.MeshStandardMaterial({color,roughness})
const line=(color,opacity=1)=>new T.LineBasicMaterial({color,opacity,transparent:opacity!==1})
function sample(piece,index){
  // Extract a rigid product, without its room shadows or neighbouring
  // objects. Align the padded surface to the stated example dimensions.
  const group=new T.Group(),model=piece.clone(true)
  for(const part of [...model.children])if(!part.isMesh||part.material.transparent)model.remove(part)
  model.rotation.y=index?-1.01:1.355
  model.position.set(0,0,0)
  const box=new T.Box3().setFromObject(model,true)
  const centre=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3())
  const [l,w,h]=products[index].dims.map(x=>x*.001)
  model.position.set(-centre.x,-box.min.y,-centre.z)
  group.scale.set(l/size.x,h/size.y,w/size.z)
  group.add(model)
  return group
}

function buildStage(s){
  const group=new T.Group()
  const D=s.turn*.001,b=D/2,H=s.head*.001,w=s.door*.0005
  const approach=products[s.item].dims[0]*.001+1.74
  const length=Math.max(b+.74,2.6+products[s.item].dims[0]*.0005+.39)
  const birch=stone(0xcdb599),plinth=stone(0x826850)
  const enamel=stone(0xf6eddf),trim=stone(0x633b38),edge=stone(0x4b3031)
  const accent=stone(0x345e59),stripe=stone(0x769489)
  const pieces=new Map()
  function beam(x,y,z,dx,dy,dz,m){
    const geo=new T.BoxGeometry(dx,dy,dz)
    geo.translate(x,y,z)
    if(!pieces.has(m))pieces.set(m,[])
    pieces.get(m).push(geo)
  }
  // A single open side means a full item can turn and leave at the end
  // of the check. The fine lines in the floor are on a half-metre pitch.
  const entry=Math.max(.95,w+.28)
  for(const [x,z,W,L] of [[(length-b)/2,-b,length+b,D],[0,approach/2,entry*2,approach]]){
    beam(x,-.135,z,W,.216,L,plinth)
    beam(x,-.029,z,W,.055,L,birch)
    const nc=Math.max(1,Math.round(L/.185)),step=L/nc
    for(let k=1;k<nc;k++)beam(x,0,z-L*.5+step*k,W,.002,.006,plinth)
    for(let k=0;k<nc;k++){
      const start=x-W/2+.27+((k*133)%190)*.01
      for(let px=start;px<x+W/2;px+=2.65)beam(px,.0004,z-L*.5+step*(k+.5),.006,.002,step,plinth)
    }
  }
  const rise=1.27
  beam((length-b)/2,rise/2,-D-.076,length+b+.305,rise,.15,enamel)
  beam(-b-.075,rise/2,-b,.15,rise,D,enamel)
  beam((length-b)/2,.058,-D+.011,length+b,.116,.022,trim)
  beam(-b+.012,.058,-b,.024,.116,D,trim)
  for(let i=0;i<=(length+b)*2;i++){
    const x=-b+.5*i
    beam(x,rise+.003,-D-.079,.012,.008,i%2===0?.118:.068,edge)
  }
  for(let i=0;i<=D*2;i++)beam(-b-.074,rise+.002,-i*.5,i%2===0?.117:.07,.007,.012,edge)
  for(const k of [-1,1]){
    // The jamb's inner edge, not its centre, is at the declared clear size.
    const d=b-w-.095
    if(d>0)beam(k*(w+.095+d/2),.376,-.085,d,.752,.163,enamel)
    beam(k*(w+.043),H/2,-.011,.086,H,.193,trim)
    beam(k*(w+.017),H/2,.089,.034,H,.015,edge)
    beam(k*(entry-.02),.038,approach*.5,.041,.076,approach,plinth)
  }
  beam(0,H+.055,-.011,w*2+.172,.11,.193,trim)
  beam(0,H+.016,.089,w*2,.032,.015,edge)
  beam(0,.003,0,2*w,.005,.073,accent)
  // An inlaid circle shows the available turn space before the allowance.
  const ring=new T.RingGeometry(b-.024,b-.008,128)
  ring.rotateX(-Math.PI/2);ring.translate(0,.004,-b)
  group.add(new T.Mesh(ring,stripe))
  for(let i=.14;i<approach-.12;i+=.228)beam(0,.007,i,.036,.004,.136,accent)
  for(let i=-.15;i>-b;i-=.228)beam(0,.007,i,.036,.004,.136,accent)
  for(let i=.14;i<length-.45;i+=.228)beam(i,.007,-b,.136,.004,.036,accent)
  const arrow=new T.Shape([new T.Vector2(-.26,-.16),new T.Vector2(.054,0),new T.Vector2(-.26,.16)])
  const tip=new T.Mesh(new T.ShapeGeometry(arrow),accent)
  tip.rotation.x=-Math.PI/2;tip.position.set(length-.165,.007,-b);group.add(tip)
  for(const [m,geos] of pieces){
    const combined=mergeGeometries(geos,false)
    for(const geo of geos)geo.dispose()
    const mesh=new T.Mesh(combined,m)
    mesh.castShadow=m===enamel||m===edge||m===trim
    mesh.receiveShadow=true;group.add(mesh)
  }
  const corners=[]
  for(const x of [-b-.16,length+.1])for(const z of [-D-.16,-.1])for(const y of [-.25,1.34])corners.push(new T.Vector3(x,y,z))
  for(const x of [-entry,entry])for(const z of [0,approach])for(const y of [-.25,1.07])corners.push(new T.Vector3(x,y,z))
  for(const x of [-w-.1,w+.1])corners.push(new T.Vector3(x,H+.12,0))
  return {group,corners}
}

export function delivery(pieces){
  const scene=new T.Scene()
  scene.background=new T.Color(0xf5f0ea)
  const camera=new T.OrthographicCamera(-5,5,5,-5,.1,55)
  const key=new T.DirectionalLight(0xffeedb,2.86)
  key.position.set(-5,9,3);key.castShadow=true
  key.shadow.mapSize.setScalar(1024)
  Object.assign(key.shadow.camera,{near:.3,far:22,left:-6,right:6,top:6,bottom:-6})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.00016;key.shadow.normalBias=.006
  const fill=new T.HemisphereLight(0xfffafa,0xe0c9b7,1.73)
  const front=new T.DirectionalLight(0xd9eeff,1.06);front.position.set(4,4,5)
  const cart=new T.Group(),samples=[sample(pieces.sofa,0),sample(pieces.chair,1)]
  cart.add(...samples)
  const cage=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry()),line(0x355750,.52))
  cart.add(cage)
  const shadow=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({color:0x352320,transparent:true,opacity:.13,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  cart.add(shadow)
  const ring=new T.Mesh(new T.RingGeometry(.105,.159,44),new T.MeshBasicMaterial({color:0xaf3728,side:T.DoubleSide,depthTest:false,transparent:true}))
  ring.rotation.x=-Math.PI/2;ring.renderOrder=4
  scene.add(key,fill,front,cart,ring)
  let stamp='',stage
  function render(renderer,s,aspect,azimuth,elevation){
    const id=[s.turn,s.door,s.head,s.item].join('.')
    if(id!==stamp){
      if(stage){
        scene.remove(stage.group)
        const materials=new Set()
        stage.group.traverse(o=>{o.geometry?.dispose();if(o.material)materials.add(o.material)})
        for(const m of materials)m.dispose()
      }
      stamp=id
      stage=buildStage(s)
      scene.add(stage.group)
    }
    const f=pose(s),L=f.length*.001,W=f.width*.001,H=f.height*.001,c=s.clear*.001
    const bad=!f.ok&&s.progress>=f.stop
    samples[0].visible=!s.item;samples[1].visible=!!s.item
    cart.position.set(f.x,c+.008,f.z)
    cart.rotation.y=Math.PI/2-f.a
    shadow.scale.set(L*.98,W*.962,1)
    shadow.position.y=-c+.002
    cage.scale.set(L+2*c,H+2*c,W+2*c)
    cage.position.y=H/2
    cage.material.color.set(bad?0xae261a:0x355750)
    cage.material.opacity=bad?.94:.49
    ring.visible=bad
    if(bad){
      if(!f.gate)ring.position.set(f.across<0?s.door*.0005:0,f.across<0?.024:s.head*.001,0)
      else ring.position.set((L*Math.sin(f.a)-W*Math.cos(f.a))*.5,.027,-s.turn*.001)
    }
    // Fit the complete path to the viewport for both phone and desktop.
    const narrow=Math.min(1,Math.max(0,(1.1-aspect)/.45))
    const a=(azimuth-46*narrow)*.01745329252,h=Math.min(84,elevation+21*narrow)*.01745329252
    camera.position.set(15*Math.sin(a)*Math.cos(h),15*Math.sin(h),15*Math.cos(a)*Math.cos(h))
    camera.lookAt(0,0,0);camera.updateMatrixWorld(true)
    const bounds=new T.Box3()
    for(const point of stage.corners)bounds.expandByPoint(point.clone().applyMatrix4(camera.matrixWorldInverse))
    const size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3())
    const half=Math.max(size.y/1.71,size.x/(1.86*aspect))
    camera.left=centre.x-half*aspect;camera.right=centre.x+half*aspect
    camera.top=centre.y+half*1.05;camera.bottom=centre.y-half*.95
    camera.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate=true
    renderer.toneMappingExposure=1.04
    renderer.render(scene,camera)
  }
  return {render}
}

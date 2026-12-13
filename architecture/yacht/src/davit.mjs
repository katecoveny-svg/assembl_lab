import * as T from 'three'
import {craftMesh} from './fittings.mjs'
import {layout,rib,ski} from './layout.mjs'
import {craft} from './equipment.mjs'
import {station} from './model.mjs'

// The plan and 3D check use the same buffered corners, in metres.
// Raised cradle rails follow the sheer at the local centre of each load.
export function foredeck(s,kit){
  const plan=layout(s)
  if(!plan)return
  const {root,add,rod,soft,chrome,carbon,white,teak}=kit
  const {deck,t,j,clash,hatch}=plan
  const aft=s.length*.28
  const height=x=>station(s,Math.min(1,.78+x/s.length)).y
  const group=fn=>{
    const start=root.children.length
    fn()
    const pivot=new T.Group()
    pivot.add(...root.children.slice(start))
    root.add(pivot)
    return pivot
  }
  const outlines=[]
  function outline(points,color,fill=false){
    const vs=points.map(([u,v])=>new T.Vector3(u+aft,2.15,v))
    const mat=new T.LineBasicMaterial({color,transparent:true,depthWrite:false,depthTest:false})
    const line=new T.LineLoop(new T.BufferGeometry().setFromPoints(vs),mat)
    line.renderOrder=14
    root.add(line)
    outlines.push(line)
    if(fill){
      const g=new T.BufferGeometry().setFromPoints(vs)
      g.setIndex([0,1,2,0,2,3])
      const layer=add(g,new T.MeshBasicMaterial({color,transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false,depthTest:false}))
      layer.renderOrder=13
      outlines.push(layer)
    }
  }
  outline(deck.outline,0xffffff)
  if(hatch)outline(hatch.points,0xffc74c,true)
  for(const [a,key,name] of [[t,'t',rib],[j,'j',ski]]){
    if(!a)continue
    const l=s[key+'Length'],b=s[key+'Width'],y=height(a.x)
    const [L,B]=craft[name]
    const model=group(()=>craftMesh(name,0,L,B,kit))
    model.scale.set(b/B,1,l/L)
    model.rotation.y=Math.PI/2-a.angle*Math.PI/180
    model.position.set(aft+a.x,y-.523,a.z)
    const cradle=group(()=>{
      for(const sign of [-1,1]){
        soft(0,.092,sign*l*.26,b*.82,.154,.09,carbon,.019)
        soft(0,.166,sign*l*.26,b*.79,.024,.085,teak,.008)
      }
    })
    cradle.position.set(aft+a.x,y,a.z)
    cradle.rotation.y=model.rotation.y
    outline(a.points,clash||!a.clear?0xff533d:key==='j'?0xffbc39:0x46fadd,true)
  }
  const x=aft+s.pivotX,z=s.pivotZ,y=height(s.pivotX)
  const circle=(r,colour)=>outline(Array.from({length:96},(_,i)=>{
    const a=i*Math.PI/48
    return [s.pivotX+r*Math.cos(a),s.pivotZ+r*Math.sin(a)]
  }),colour)
  circle(s.baseRadius,0xffc74c)
  circle(s.reach,0x9ad0fc)
  const base=s.baseRadius
  for(const [r,h,level,m] of [[base,.068,.03,chrome],[base*.71,1.12,.59,white],[base*.8,.074,1.14,carbon],[base*.76,.14,1.229,chrome]]){
    add(new T.CylinderGeometry(r,r,h,28),m,x,y+level,z)
  }
  // Telescopic boom and an unloaded winch cycle. Centre reach is calculated
  // separately and is not an assertion about load or a safe swing arc.
  const reach=s.reach
  let cable,hook,drum
  const boom=group(()=>{
    for(const side of [-1,1]){
      rod([0,1.27,side*.062],[reach*.61,1.91,side*.062],.067,white)
    }
    rod([reach*.55,1.85,0],[reach,2.32,0],.064,chrome)
    rod([0,1.21,0],[reach*.38,1.45,0],.063,carbon)
    rod([reach*.31,1.406,0],[reach*.57,1.828,0],.036,chrome)
    rod([reach,2.32,-.074],[reach,2.32,.074],.09,carbon)
    rod([reach,2.32,-.08],[reach,2.32,.08],.038,chrome)
    drum=group(()=>{
      rod([0,0,-.121],[0,0,.121],.092,carbon)
      for(let i=-5;i<=5;i++)add(new T.TorusGeometry(.092,.01,6,22),chrome,0,0,.018*i)
      soft(.092,0,0,.014,.027,.193,white,.004)
    })
    drum.position.set(reach*.23,1.635,0)
    rod([reach*.23,1.729,0],[reach,2.41,0],.008,carbon)
    cable=add(new T.CylinderGeometry(.007,.007,1,8),carbon,reach+.086,0,0)
    hook=group(()=>{
      soft(0,0,0,.096,.126,.074,carbon)
      add(new T.TorusGeometry(.052,.012,8,24,4.75),chrome,0,-.105,0).rotation.z=1.52
    })
  })
  boom.position.set(x,y,z)
  const angle=Math.atan2(t.z-s.pivotZ,t.x-s.pivotX)
  const mid=aft+deck.run/2
  const size=Math.max(deck.aft,deck.forward,deck.run,3.6)
  const direction=new T.Vector3()
  function animate(time){
    const phase=s.hook==='Run'?time*.83:0
    const drop=.29+.41*(1-Math.cos(phase))
    boom.rotation.y=-angle+.34*Math.sin(phase)
    cable.scale.y=drop
    cable.position.y=2.32-drop/2
    hook.position.set(reach+.086,2.32-drop,0)
    drum.rotation.z=-drop/.102
    const above=kit.camera.getWorldDirection(direction).y<-.96
    for(const o of outlines)o.visible=above
  }
  return {animate,pose(label,aspect){
    if(label==='Fit plan')return [[mid-.01,2.15+size*2.42/Math.min(aspect,1),0],[mid,2.15,0],30]
    if(label==='Davit')return [[mid+size,4.9,size*.97/Math.min(1,aspect)],[mid,2.65,0],48]
  }}
}

// Tent House study. Illustrative geometry in metres, not a construction
// detail. All members share one pitch, one centre line and one loft datum.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fine} from './fine.mjs'

const {PI,sin,cos,abs,min,max}=Math
const levels=16,height=3,start=-1.2,end=2*PI-.35,travel=end-start
const thickness=.038,skin=.018,post=.086,tenon=.014
const angle=i=>start+travel*i/levels
const level=i=>height*i/levels

function layout(length,lining){
  // Keep the normal 1.676 m diameter. In shorter, lower studies the
  // sloping roof reaches the upper flight. Fit the whole sweep inside it.
  let r=.838
  for(let trial=0;trial<44;trial++,r-=.012){
    const x=.3043*r,z=-length-r
    let space=Infinity
    for(let i=0;i<=levels*10;i++){
      const a=angle(i/10)
      space=min(space,lining(x+r*sin(a),z+r*cos(a))-level(Math.ceil(i/10)))
    }
    if(space>.091&&lining(x+.128,z)>3.055)break
  }
  const x=.3043*r,z=-length-r
  let bridge=r*.53
  while(bridge>.104&&lining(x+bridge,z)<3.055)bridge-=.012
  return {r,x,z,bridge}
}

function shield({r,x,z},lining){
  // Sweep the entire painted section, including both 5 mm edge rounds,
  // soffit, cap and cut ends. No plane ribbon or separate trim spline.
  const rows=levels*14
  const positions=[],triangles=[],tones=[]
  const inner=r-thickness,round=.005
  let width=0
  for(let i=0;i<=rows;i++){
    const t=i/rows,a=angle(t*levels),rise=height*t
    const ceiling=min(...[inner,r].map(d=>lining(x+d*sin(a),z+d*cos(a))))
    const low=max(0,rise-.096),high=min(rise+.963,ceiling-.025)
    const row=[]
    for(let corner=0;corner<4;corner++){
      const right=corner<2,top=corner===1||corner===2
      for(let j=0;j<=3;j++){
        const b=(corner-1+j/3)*PI/2
        const radius=(right?r-round:inner+round)+round*cos(b)
        const y=(top?high-round:low+round)+round*sin(b)
        row.push([x+sin(a)*radius,y,z+cos(a)*radius])
        const tone=(right?1:.883)*(top?1:.935)*(1-.20*Math.exp(-max(y,0)*12))
        tones.push(tone,tone,tone)
      }
    }
    width=row.length
    for(let j=0;j<width;j++){
      positions.push(...row[j])
      if(i){
        const u=(i-1)*width+j,v=(i-1)*width+(j+1)%width
        triangles.push(u,u+width,v,v,u+width,v+width)
      }
    }
  }
  for(const first of [0,rows*width]){
    // Separate normals at the two square cuts through the sweep.
    const base=positions.length/3
    positions.push(...positions.slice(first*3,(first+width)*3))
    tones.push(...tones.slice(first*3,(first+width)*3))
    for(let i=1;i<width-1;i++){
      if(first)triangles.push(base,base+i+1,base+i)
      else triangles.push(base,base+i,base+i+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  g.setIndex(triangles)
  g.computeVertexNormals()
  return g
}

function tread(outer){
  const bevel=.0019,half=travel/(2*levels)-.008
  const plan=new T.Shape()
  plan.absarc(0,0,outer,-half,half,false)
  // Recess each tread 14 mm into the continuous mast before easing the edges.
  plan.absarc(0,0,post-tenon,half,-half,true)
  plan.closePath()
  const g=new T.ExtrudeGeometry(plan,{depth:.05,curveSegments:9,bevelSegments:2,
    bevelThickness:bevel,bevelSize:bevel})
  // The top of every eased nosing is the riser datum, not the bevel base.
  return g.rotateX(-PI/2).translate(0,-.05-bevel,0)
}

export function winder({add,room,cream,loftDepth,heightAt,radius,chalk}){
  const lining=(x,z)=>heightAt(z)*(1-abs(x)/radius(z))-.114
  const layoutData=layout(loftDepth,lining)
  const {x,z,r,bridge}=layoutData
  const named=(mesh,label)=>{mesh.name='Tent House · '+label;return mesh}
  const paint=fine(new T.MeshStandardMaterial({color:0xf3eee2,roughness:.68,vertexColors:true}),
    {edge:.104,broad:.036,speck:.021})
  if(chalk){
    paint.color.set(0xf8f8f6)
    chalk(paint)
    // The same smooth painted finish wraps the column, treads and landing.
    cream=chalk(fine(new T.MeshStandardMaterial({color:0xf8f8f6,roughness:.68}),
      {edge:.104,broad:.036,speck:.021}))
  }
  named(add(shield(layoutData,lining),paint),'winder balustrade')
  const mastTop=min(3.92,lining(x+post,z-post)-.018)
  named(add(new T.CylinderGeometry(post,post,mastTop,96),cream,x,mastTop/2,z),'stair mast')
  const template=tread(r-skin)
  if(chalk){
    // Like the inner face of the curved screen, the underside sees less
    // diffuse sky. Carry the shading over the small radii at the nosing.
    const normals=template.getAttribute('normal'),tones=[]
    for(let j=0;j<normals.count;j++){
      const y=normals.getY(j),tone=.94+.06*max(0,y)+.12*min(0,y)
      tones.push(tone,tone,tone)
    }
    template.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  }
  const pieces=[]
  for(let i=0;i<levels;i++){
    const top=level(i+1)
    const step=template.clone().rotateY(angle(i+.5)-PI/2).translate(x,top,z)
    pieces.push(step)
  }
  // The outer tenon ends 18 mm shy of the face of the 38 mm shell.
  // Merge the flight without exposing separate hardware around the mast.
  named(add(mergeGeometries(pieces),chalk?paint:cream),'winder treads')
  template.dispose()
  for(const g of pieces)g.dispose()
  // The upper radial edge needs a return to the flat loft slab. The step
  // bears on this return and the mast rather than ending over open air.
  const left=(r-skin)*sin(end)
  const plan=new T.Shape([[0,0],[left,-(r-skin)*cos(end)],[left,-r],
    [bridge,-r],[bridge,0]].map(p=>new T.Vector2(...p)))
  const landing=new T.ExtrudeGeometry(plan,{depth:.12,bevelEnabled:false})
  landing.rotateX(-PI/2)
  named(add(landing,cream,x,height-.12,z),'stair landing')
  const shoe=new T.BoxGeometry(.061,.046,r-.042)
  shoe.rotateY(end).translate(x+sin(end)*(r-.042)*.5,2.935,z+cos(end)*(r-.042)*.5)
  named(add(shoe,cream),'landing support')
  room.shade(x,0,z,2.29*r,2.22*r,.53)
  room.shade(x,0,z,.435,.415,.75)
  const foot=(r-.019)
  room.shade(x+sin(start+.088)*foot,0,z+cos(start+.088)*foot,.26,.47,.46)
  return layoutData
}

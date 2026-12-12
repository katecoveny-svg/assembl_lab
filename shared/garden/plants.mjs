import * as T from 'three'
import {random} from './random.mjs'

// Curved folded leaves, batched by plant. The midrib has a separate normal.
function blades(rand,count,length,width,drop) {
  const positions=[],colors=[],indices=[]
  for(let i=0;i<count;i++){
    const angle=rand()*Math.PI*2, reach=rand(), extent=length*(.55+.55*rand())
    const shade=new T.Color().setHSL(.19+rand()*.07,.32+rand()*.27,.21+rand()*.23,T.SRGBColorSpace)
    for(let k=0;k<=10;k++){
      const t=k/10, d=extent*t*(.2+reach*.66), y=extent*t*(1.1-reach*.22-t*t*drop*reach)
      for(let j=-1;j<=1;j++){
        const w=j*width*(1-t**3)*(.42+.58*Math.sin(Math.PI*t))
        const n=positions.length/3
        positions.push(Math.sin(angle)*d+Math.cos(angle)*w,y+(j===0?.012:0),Math.cos(angle)*d-Math.sin(angle)*w)
        const f=(.32+t)*(j===1?1.3:1)
        colors.push(shade.r*f,shade.g*f,shade.b*f)
        if(k&&j>-1) indices.push(n-4,n-3,n,n-4,n,n-1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
}

// Original leafy branch clusters. Transparent gaps let sunlight through.
const maps=new Map()
function cluster(kind,bloom) {
  const key=kind+bloom
  if(maps.has(key)) return maps.get(key)
  const rand=random(521),tree=kind==='Pōhutukawa'
  const c=document.createElement('canvas')
  c.width=c.height=512
  const ctx=c.getContext('2d')
  for(let i=0;i<1100;i++){
    const a=rand()*6.283,r=Math.sqrt(rand())*218
    const x=256+Math.cos(a)*r,y=256+Math.sin(a)*r
    ctx.fillStyle='hsl('+(76+rand()*40)+' 36% '+(13+rand()*27+(256-y)*.05)+'%)'
    ctx.beginPath()
    ctx.ellipse(x,y,6+rand()*5,11+rand()*13,a+rand(),0,Math.PI*2)
    ctx.fill()
  }
  if(bloom) for(let i=0;i<32;i++){
    const x=90+rand()*330,y=70+rand()*270
    const slope=rand()-.5
    for(let j=0;j<55;j++){
      const a=rand()*4-2,r=rand()*34
      ctx.fillStyle=tree?(rand()<.5?'#cf2724':'#fb4934'):(rand()<.4?'#fffdf6':'#eed5ef')
      ctx.beginPath()
      if(tree){
        ctx.moveTo(x,y)
        ctx.lineTo(x+Math.sin(a)*r,y-Math.cos(a)*r)
        ctx.strokeStyle=ctx.fillStyle
        ctx.lineWidth=2
        ctx.stroke()
      } else {
        ctx.arc(x+rand()*13+r*slope,y-r,rand()*3+1,0,Math.PI*2)
        ctx.fill()
      }
    }
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  maps.set(key,map)
  return map
}

export function plant(kind,seed,age,month) {
  const rand=random(seed+121), group=new T.Group()
  const tree=kind==='Pōhutukawa', palm=kind==='Tī kōuka'
  const stem=tree?2.1:palm?1.9+rand()*1.3:0
  if(stem){
    const trunk=new T.Mesh(new T.CylinderGeometry(.065,.13,stem,20),new T.MeshStandardMaterial({color:0x655442}))
    trunk.position.y=stem/2
    group.add(trunk)
  }
  if(tree||kind==='Hebe'){
    const mat=new T.MeshStandardMaterial({map:cluster(kind,month===12||month<=2),alphaTest:.45,side:T.DoubleSide})
    const size=tree?2.5:.68
    const geo=new T.PlaneGeometry(size,size)
    for(let i=0;i<(tree?29:10);i++){
      const plane=new T.Mesh(geo,mat), angle=i*2.4
      const radius=size*(.12+rand()*.37)
      plane.position.set(Math.cos(angle)*radius,stem+size*(.38+rand()*.32),Math.sin(angle)*radius)
      plane.rotation.order='YXZ'
      plane.rotation.set(-rand()*1.2,-angle+1.57,0)
      group.add(plane)
    }
  }else{
    const sedge=kind==='Carex testacea'
    const crown=blades(rand,palm?150:sedge?120:50,palm?1.2:sedge?.66:1.32,palm?.028:sedge?.009:.049,palm?1.55:sedge?1:.63)
    if(sedge) crown.material.color.set(0xffbf81)
    crown.position.y=stem
    group.add(crown)
  }
  group.scale.setScalar((.8+.36*rand())*(.38+.62*Math.sqrt(age/7)))
  group.traverse(m=>{m.castShadow=true;m.receiveShadow=true})
  return group
}

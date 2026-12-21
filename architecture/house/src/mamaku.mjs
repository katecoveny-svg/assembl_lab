// Local mamaku. The surface bends along the rachis and across its rib.
// Pinnules are cut out on the surface so they keep their separation at
// close range without a separate mesh for each little pair.
import * as T from 'three'
import {instances,strips} from '../../../shared/garden/woodland.mjs?v=plates2'
import {random} from '../../../shared/garden/random.mjs'
const {sin,cos,PI}=Math
let blade,bole
function texture(width,height,paint){
  const c=document.createElement('canvas')
  c.width=width
  c.height=height
  paint(c.getContext('2d'))
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function fernLeaf(ctx){
  const rand=random(112)
  ctx.translate(256,2047)
  ctx.fillStyle='#978950'
  ctx.beginPath()
  ctx.moveTo(-10,0);ctx.lineTo(-1,-2036);ctx.lineTo(1,-2036);ctx.lineTo(10,0)
  ctx.fill()
  ctx.lineWidth=1.8
  ctx.strokeStyle='#d9ce7b'
  ctx.stroke()
  for(let j=0;j<39;j++)for(const sign of [-1,1]){
    const u=(j+(sign>0?.48:0)+.17*rand())/39
    const size=(211+23*rand())*sin((.117+.88*u)*PI)**.66*(1.08-.23*u)
    const bend=.12+.72*u+.16*rand()
    const n=Math.ceil(size/8.65)+4
    ctx.save()
    ctx.translate(0,-221-1803*u)
    ctx.scale(sign,1)
    const mid=t=>-size*t*(bend+.18*t)
    const hue=61+rand()*23
    for(let i=0;i<n;i++)for(const dir of [-1,1]){
      const t=(i+.2*dir+.6)/n,x=t*size,y=mid(t)
      const len=(18+rand()*7)*(1-.57*t*t)*Math.min(1,size/93)
      const w=4.2+rand()*1.7,end=x+len*(.45+.19*t)
      const tip=y+dir*len-.33*len*bend
      ctx.fillStyle='hsl('+hue+' 39% '+(33+12*t+8*rand()+4*dir)+'%)'
      ctx.beginPath()
      ctx.moveTo(x-w,y+1)
      ctx.quadraticCurveTo(x-1,y+dir*len*.81,end,tip)
      ctx.quadraticCurveTo(x+1.7*w,y+dir*len*.25,x+w,y-1)
      ctx.fill()
    }
    ctx.lineWidth=2
    ctx.strokeStyle='#849149'
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(.5*size,-.5*size*bend,size,mid(1));ctx.stroke()
    ctx.restore()
  }
}
function fibres(ctx){
  const rnd=random(812)
  ctx.fillStyle='#453c2e'
  ctx.fillRect(0,0,512,1024)
  for(let i=0;i<5900;i++){
    const x=rnd()*522-5,y=rnd()*1214-190
    ctx.strokeStyle='hsla('+(22+25*rnd())+',27%,'+(6+35*rnd())+'%,.66)'
    ctx.lineWidth=.55+2.9*rnd()
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+11*rnd()-6,y+26,x+17*rnd()-8,y+33+150*rnd());ctx.stroke()
  }
}
export function treeFerns(add,sites,seed=11){
  blade??=texture(512,2048,fernLeaf)
  bole??=texture(512,1024,fibres)
  bole.wrapT=T.RepeatWrapping
  const green=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:blade,alphaTest:.28})
  // Transmitted sunlight, strongest on new growth viewed from below.
  green.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(!gl_FrontFacing) outgoingLight+=diffuseColor.rgb*reflectedLight.indirectDiffuse.g*1.17;
      #include <opaque_fragment>`)
  }
  const bark=new T.MeshLambertMaterial({map:bole})
  bark.userData.anchored=true
  const fibre=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const rand=random(seed),groups=[[],[],[]],stems=[]
  for(const [x,y,z,h,r] of sites){
    groups[h<1?2:h>4.15?0:1].push([x,y+h,z,r,r*(.81+rand()*.27)])
    if(h>.24)stems.push([x,y-.06,z,.064+.031*r,h+.09])
  }
  if(stems.length){
    const g=new T.CylinderGeometry(.95,1.26,1,13,5).translate(0,.5,0)
    const {position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const t=p.getY(i)
      p.setX(i,p.getX(i)+.36*sin(t*PI))
      uv.setY(i,t*2.4)
    }
    g.computeVertexNormals()
    instances(add,g,bark,stems,rand)
  }
  for(const [form,clump] of groups.entries()){
    if(!clump.length)continue
    const pos=[],uv=[],tint=[],idx=[],ribs=strips()
    const count=[25,21,14][form],rows=form===2?10:16
    for(let j=0;j<count;j++){
      const age=j/(count-1),az=j*2.39996+.29*rand()
      const lean=(rand()-.5)*.74,length=.86+.21*rand()-.43*age**6-.26*(1-age)**5
      const rise=.16+.52*age+.15*rand(),fall=(form===2?.36:1.04)-age*(form===2?.22:.82)+.15*rand()
      const c=new T.Color(age<.08&&form!==2?0x91704b:[0xe9d384,0xccd68c,0xadc579,0xd7d894][j%4])
      c.multiplyScalar(.52+.96*age)
      for(let k=0;k<=rows;k++){
        const t=k/rows,r=length*(1.3*t-.30*t*t),a=az+lean*t
        const y=rise*(1-(1-t)**3)-fall*t**2.45
        const roll=.29*sin(3*t+j)+.34*lean
        for(let w=-1;w<=1;w++){
          const dx=w*(.153+.023*sin(j))*(.37+.63*Math.min(1,3.8*t))
          pos.push(r*cos(a)-dx*sin(a),y+dx*roll-Math.abs(dx)*(.22+.22*t),r*sin(a)+dx*cos(a))
          uv.push(.5+.5*w,1-t)
          const b=(.73+.35*t+.14*rand())*(w===0?1.1:.94)
          tint.push(b*c.r,b*c.g,b*c.b)
          const f=pos.length/3-1
          if(k&&w>-1)idx.push(f-4,f-1,f,f-4,f,f-3)
        }
      }
    }
    const g=new T.BufferGeometry()
    for(const [name,data,n] of [['position',pos,3],['uv',uv,2],['color',tint,3]])g.setAttribute(name,new T.Float32BufferAttribute(data,n))
    g.setIndex(idx)
    g.computeVertexNormals()
    // Use the same orientation for the emerging croziers and the crown.
    const spin=seed+83*form
    instances(add,g,green,clump,random(spin))
    if(form===2)continue
    for(let j=0;j<3;j++){
      const a=j*2.4,h=.52+.21*rand()
      ribs.ribbon((t,w)=>{
        const turn=Math.max(0,t-.6)*21,r=.044*(1-turn/10)
        const d=.14*Math.min(t,.6)+.044-r*cos(turn)
        return [d*cos(a)-w*sin(a),h*Math.min(1,t/.6)+r*sin(turn),d*sin(a)+w*cos(a)]
      },37,.009,new T.Color(0xa4a75d),0)
    }
    for(let j=0;j<49;j++){
      const a=j*2.4,h=.12+.56*rand(),extent=.04+.092*rand()
      ribs.ribbon((t,w)=>{
        const r=.04+extent*sin(1.94*t)+t*.02
        return [r*cos(a)-w*sin(a),-.006-h*t*t,r*sin(a)+w*cos(a)]
      },5,.009+rand()*.012,new T.Color([0x574432,0x68533b,0x342c21][j%3]),0)
    }
    instances(add,ribs.geometry(),fibre,clump,random(spin))
  }
}

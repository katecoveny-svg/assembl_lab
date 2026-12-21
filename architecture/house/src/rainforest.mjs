// Waiheke bush edge. Tall secondary forest, broken into forked trunks,
// boughs and bent sprays. The camera can move between the layers. The
// fine foliage is drawn once, entirely from a seeded branching rule.
import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'
import {barkTubes,barkMaterial} from './bark.mjs?v=plates2'
const {PI,sin,cos}=Math
let spray
function branchMap(){
  if(spray)return spray
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d'),rnd=random(3175)
  function draw(x,y,a,len,n){
    const u=x+len*sin(a),v=y-len*cos(a)
    ctx.lineWidth=.72+n*n*.23
    ctx.strokeStyle=n>2?'#4a4034':'#77734e'
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.quadraticCurveTo(x+.52*len*sin(a),y-.29*len*cos(a),u,v)
    ctx.stroke()
    if(n>0){
      draw(u,v,.79*a+rnd()*.55-.24,len*(.58+.19*rnd()),n-1)
      for(const side of [-1,1]){
        const t=.46+.49*rnd()
        draw(x+(u-x)*t,y+(v-y)*t,a*.69+side*(.33+.93*rnd()),len*(.55+.29*rnd()),n-1)
      }
    }else{
      const base=.45+.44*rnd()+.21*(1-v/512)
      for(let i=0;i<13;i++){
        const az=i*2.4+rnd(),r=3+21*rnd(),m=base*(.58+.73*rnd())
        ctx.fillStyle='rgb('+[172*m,189*m,113*m].map(k=>Math.min(255,k|0)).join(',')+')'
        ctx.beginPath()
        ctx.ellipse(u+r*sin(az),v-r*cos(az),2+rnd()*3,5+rnd()*6,az+rnd()*.65,0,PI*2)
        ctx.fill()
      }
    }
  }
  draw(261,509,-.04,134,5)
  draw(277,445,.69,113,4)
  draw(252,466,-.89,127,4)
  // Fade any leaf tips crossing the tile boundary before mip generation.
  ctx.globalCompositeOperation='destination-in'
  for(const axis of [[512,0],[0,512]]){
    const g=ctx.createLinearGradient(0,0,...axis)
    for(const [u,c] of [[0,0],[.067,1],[.931,1],[1,0]])g.addColorStop(u,'rgba(0,0,0,'+c+')')
    ctx.fillStyle=g
    ctx.fillRect(0,0,512,512)
  }
  spray=new T.CanvasTexture(canvas)
  spray.colorSpace=T.SRGBColorSpace
  spray.anisotropy=2
  return spray
}

export function rainforest(root,add,s){
  const rand=random(683),chains=[],buds=[],pi2=2*PI
  const v=(...p)=>new T.Vector3(...p)
  const plant=(x,z,h,size)=>{
    const base=v(x,-.98,z)
    const lean=rand()*pi2
    const at=(t,r=0,a=0)=>v(x+t*size*.57*sin(lean)+r*cos(a),-.98+h*t,z+t*size*.57*cos(lean)+r*sin(a))
    const foot=at(.12,.09,lean),knee=at(.34,.25,lean+.6),crotch=at(.54,.35,lean+1.4),leader=at(.77,.21,lean+1.8)
    const d=.013*h
    chains.push([[base,foot,knee,crotch,leader],[1.6*d,d,.81*d,.65*d,.37*d],8,2,'trunk'])
    for(let j=0;j<7;j++){
      const a=j*2.4+lean
      const start=j<2?knee:j<5?crotch:leader
      const point=at(.57+.055*j+rand()*.15,j===6?.24:size*(.52+.52*rand()),a)
      const mid=start.clone().lerp(point,.54)
      mid.y-=.061*h
      mid.x+=.33*cos(a+2.1)
      chains.push([[start,mid,point],[d*.48,d*.27,.021],5,2,'limb'])
      for(let i=0;i<4;i++){
        const r=size*(.66+.58*rand()),az=a+i*2.4
        const place=point.clone().lerp(mid,i===3?.47:.05)
        const turn=new T.Euler(i===3?.9+rand()*.59:rand()*1.02-.46,az,(rand()-.5)*1.59,'YXZ')
        const tint=new T.Color([0xa2bb84,0xbbc18a,0x839968,0x8ea783,0xced296][(rand()*5)|0])
        tint.multiplyScalar((.37+.9*rand())*(.7+.072*j))
        buds.push([place,turn,r,tint])
      }
    }
  }
  const north=s.length/.8
  // Rising ground beyond the clearing hides the bright gap under the
  // canopy. A ring of fern and shrub sprays fronts the irregular bank.
  const verts=[],tone=[],tri=[]
  const moss=new T.Color(0x465235)
  for(let i=0;i<=168;i++){
    const a=i*2*PI/168,u=sin(a),w=cos(a)
    const rise=5.91+1.1*sin(a*7)+.65*cos(a*13)+.41*sin(a*39)
    for(let j=0;j<=4;j++){
      const r=18+3.7*j+.9*sin(a*9+j*.28)
      const x=r*u,z=r*w-1.3-(north-14)*Math.max(-w,0)
      const y=-1.16+rise*(1-(1-j*.25)**1.6)
      verts.push(x,y,z)
      const c=moss.clone().multiplyScalar(.29+.87*rand()+.22*j)
      tone.push(c.r,c.g,c.b)
      const k=verts.length/3-1
      if(i&&j)tri.push(k-6,k-1,k,k-6,k,k-5)
      if(j<4&&i<168){
        const az=-a+rand()*.9
        const tint=new T.Color([0x748054,0x647d52,0x899961,0x849b71][(rand()*4)|0])
        buds.push([v(x,y-.52,z),new T.Euler(.5*(rand()-.5),az,(rand()-.5)*.9,'YXZ'),2.1+rand()*1.75,tint.multiplyScalar(.76+rand())])
      }
    }
  }
  const earth=new T.BufferGeometry()
  earth.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  earth.setAttribute('color',new T.Float32BufferAttribute(tone,3))
  earth.setIndex(tri)
  earth.computeVertexNormals()
  const rise=add(earth,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  rise.castShadow=false
  for(let j=0;j<39;j++){
    const a=(j+.51*rand())*pi2/39,r=18+6*rand()
    const x=sin(a)*r,z=cos(a)*(r+3)-4
    // Keep the long section camera's line of sight down the gully.
    if((x<-10&&Math.abs(z+.5*(north-s.deck))<10.5)||(z<0&&z>-north-4&&Math.abs(x)<8))continue
    plant(x,z,10+9*rand(),3.1+1.76*rand())
  }
  for(let j=-4;j<=4;j++){
    plant(j*3.7+rand()*1.8,-north-5-rand()*4,12+rand()*6,3.26+rand())
    plant(j*3.62+rand()*1.6,18+rand()*3,7+rand()*6,2.73+rand())
  }
  for(const sign of [-1,1]){
    const edge=s.width/2+6
    plant(sign*(edge+.45),6.5,12.1+rand()*2,3.7)
    plant(sign*(edge+.72),sign<0?8.82:-1.94,14+rand()*2.8,3.2)
    plant(sign*(edge+.38),-north+(sign<0?-3.6:.53),15.8,3.65)
  }
  // Fronting boughs fill the loft outlook without obstructing the deck.
  plant(4.7,16.94,10,2.68)
  plant(-3.4,18.52,11.3,3.22)
  // Low, overlapping patches on the near bank. Leave the side elevation
  // legible above them, with irregular breaks down to exposed forest litter.
  for(let j=0;j<72;j++){
    const x=-10-rand()*6,z=-north+rand()*(north+5),h=.54+1.11*rand()
    for(let k=0;k<5;k++){
      const az=j*2.4+k*1.26
      buds.push([v(x,-.88,z),new T.Euler(.15+1.14*rand(),az,.3*rand(),'YXZ'),h*(.65+.51*rand()),
        new T.Color(0x90a966).multiplyScalar(.41+.61*rand())])
    }
  }
  const boles=add(barkTubes(chains,{seed:33,tint:[.28,.24,.183]}),barkMaterial())
  boles.castShadow=false
  const g=new T.PlaneGeometry(1,1,3,3),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),t=p.getY(i)+.5
    p.setXYZ(i,x,t,.28*t*t+.19*sin(x*3)*t-.3*x*x)
  }
  g.computeVertexNormals()
  const leaves=new T.MeshLambertMaterial({side:T.DoubleSide,map:branchMap(),alphaTest:.46})
  const crowns=new T.InstancedMesh(g,leaves,buds.length),pose=new T.Object3D()
  crowns.name='Waiheke · upper canopy'
  // Draw after opaque geometry so the house rejects hidden fragments.
  crowns.renderOrder=3
  crowns.receiveShadow=false
  for(const [i,[xyz,turn,r,tint]] of buds.entries()){
    pose.position.copy(xyz)
    pose.rotation.copy(turn)
    pose.scale.set(r*1.23,r,r)
    pose.updateMatrix()
    crowns.setMatrixAt(i,pose.matrix)
    crowns.setColorAt(i,tint)
  }
  root.add(crowns)
}

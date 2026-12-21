// Furniture proportions and palette studied from the Devitt / Parker views
// published with Chris Tate's project. No photographed assets or scans.
import * as T from 'three'
import {eased} from './tailoring.mjs'
const {sin,cos,PI,min,max,abs}=Math

// A continuous folded shell from the toe through the seat to the shoulder.
// Sweep both skins from the same curve and stitch the exposed edges.
function shell(){
  const path=new T.CatmullRomCurve3([
    [-.19,.021],[.03,.019],[.168,.052],[.198,.155],[.129,.29],
    [-.162,.393],[-.196,.444],[-.136,.463],[.116,.431],
    [.203,.46],[.243,.56],[.257,.743],[.283,.799]
  ].map(([z,y])=>new T.Vector3(0,y,z)))
  const pos=[],index=[],cols=18,rows=76,N=(rows+1)*(cols+1)
  const quad=(a,b,c,d)=>index.push(a,b,d,b,c,d)
  for(const side of [-1,1])for(let i=0;i<=rows;i++){
    const t=i/rows,p=path.getPointAt(t),v=path.getTangentAt(t)
    const width=.215-.067*Math.exp(-((t-.33)**2)/.013)-.025*t**5
    for(let j=0;j<=cols;j++){
      const u=j/cols*2-1,edge=abs(u)**8,thick=side*(.011-.004*edge)
      const k=pos.length/3,r=k-cols-1
      pos.push(width*u,p.y+thick*v.z+.021*u*u*sin(t*PI)**3-.033*edge*t**12,
        p.z-thick*v.y-.049*u*u*t**3+.036*edge*(1-t)**20)
      if(i&&j)side<0?quad(r-1,r,k,k-1):quad(k-1,k,r,r-1)
      if(side===1){
        if(j&&i===0)quad(k-1,k,k-N,k-1-N)
        if(j&&i===rows)quad(k,k-1,k-1-N,k-N)
        if(i&&j===0)quad(k,r,r-N,k-N)
        if(i&&j===cols)quad(r,k,k-N,r-N)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// A low-pile hide in front of the sofa. The irregular outline is geometry.
// Short, tapered changes in the direction of the nap follow the spine.
let fleck
function hide(add,room,x,z,r){
  if(!fleck){
    let state=375
    const rnd=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=768
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#45352c'
    ctx.fillRect(0,0,768,768)
    for(let i=0;i<23500;i++){
      const u=rnd()*768,v=rnd()*768,m=(u-384)/384,n=(v-384)/384
      const spine=.072*sin(4*n)-.036*cos(n*9)
      const spread=abs(m-spine)+.083*sin(v/42+u/37)+.061*cos(u/24-v/18)+.026*sin(v/7)+.12*rnd()
      const light=13+11*rnd()+14*spread+4*cos(9*m+3*n)
      ctx.strokeStyle=spread>.84+.13*cos(4*n)?'hsl(36 25% '+(61+20*rnd())+'%)':'hsl(23 22% '+light+'%)'
      ctx.lineWidth=.57+3.2*rnd()
      ctx.beginPath();ctx.moveTo(u,v)
      ctx.lineTo(u+11*(m-spine)+2*rnd(),v-13*rnd()-4);ctx.stroke()
    }
    fleck=new T.CanvasTexture(canvas)
    fleck.colorSpace=T.SRGBColorSpace
    fleck.anisotropy=4
  }
  const outline=[[-.23,.93],[-.31,.74],[-.52,.63],[-.85,.81],[-.92,.72],[-.74,.42],[-.66,.19],[-.68,-.19],[-.75,-.43],[-.99,-.8],[-.88,-.94],[-.55,-.77],[-.26,-.79],[.07,-.85],[.37,-.76],[.58,-.79],[.91,-.96],[1,-.82],[.81,-.53],[.71,-.14],[.69,.15],[.74,.39],[.93,.69],[.84,.81],[.56,.66],[.31,.76],[.21,.94],[.04,.98]]
  const spline=new T.CatmullRomCurve3(outline.map(([a,b])=>new T.Vector3(a,b,0)),true)
  const shape=new T.Shape(spline.getPoints(175).slice(0,-1).map((p,i)=>
    new T.Vector2(p.x+.008*sin(i*1.712),p.y+.009*sin(i*2.31))))
  const g=new T.ShapeGeometry(shape),{position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i)
    uv.setXY(i,.5+.49*u,.5+.49*v)
    p.setXYZ(i,r*u,.009+.002*cos(u*17+v*9),-v*1.07)
  }
  g.computeVertexNormals()
  add(g,new T.MeshStandardMaterial({map:fleck,bumpMap:fleck,bumpScale:.00019,roughness:.98}),x,0,z).castShadow=false
  room.shade(x,0,z,2.44*r,2.52,.49)
}

export function loungeSuite({add,rod,room,s,cream,black,finish,radius,heightAt,loftDepth}){
  const length=min(1.91,loftDepth-.39),rear=-.58-length,centre=rear+length/2
  const living=min(s.width*.302,radius(rear)*(1-1.06/heightAt(rear))-.42+.1*(-rear))
  const linen=room.fabric.clone()
  linen.color.set(s.fabric==='Sage linen'?0x92a187:0xf5f2e8)
  linen.roughness=.87
  const trim=finish('#36352f')
  room.shade(living,0,centre,1.75,length+.89,.63)
  room.shade(living,0,centre,1.23,length+.37,.69)
  for(const offset of [-.68,.68])room.shade(living,0,centre+offset*length*.5,1.39,1.34,.49)
  for(const side of [-1,1]){
    const z=centre+side*(length/2-.142)
    for(const x of [living-.334,living+.316]){
      rod([x,0,z+.016*side],[x,.197,z],.018,trim)
      room.shade(x,0,z,.174,.15,.8)
    }
    eased(add,living,.423,centre+side*(length/2-.086),.897,.493,.173,linen,.056)
  }
  eased(add,living,.228,centre,.899,.143,length-.046,linen,.037)
  eased(add,living+.35,.492,centre,.185,.584,length-.043,linen,.046)
  for(const side of [-1,1]){
    const width=(length-.346)*.5,z=centre+side*(width+.005)/2
    room.pad(living-.072,.356,z,width,.168,.729,linen).rotation.y=-PI/2
    const back=room.pad(living+.121,.607+.007*side,z,width,.431,.235,linen)
    back.rotation.order='YXZ'
    back.rotation.set(-.196+.026*side,-PI/2,.013*side)
    // Compress the upholstery at the two hand-tied points on each back.
    const {position:p,color:c}=back.geometry.attributes
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),d=p.getZ(i)
      if(d<0)continue
      const pull=Math.exp(-(((abs(u)-width*.238)/.037)**2+((v-.013)/.042)**2))
      const tuck=1-.41*pull-.14*Math.exp(-(((v+.166)/.036)**2))
      p.setZ(i,d-.031*pull)
      c.setXYZ(i,c.getX(i)*tuck,c.getY(i)*tuck,c.getZ(i)*tuck)
    }
    back.geometry.computeVertexNormals()
  }
  room.pillow(living-.066,.564,centre+.54,.352,.337,.149,linen,.39,-.12).rotateOnWorldAxis(new T.Vector3(0,1,0),-1.17)
  hide(add,room,.18,-1.51,min(1.1,living-.62))
  const lx=living+.435,lz=-.34
  const opal=new T.MeshStandardMaterial({color:0xfffaf4,roughness:.38,emissive:0xffcc88,emissiveIntensity:1.24*s.lights[2]})
  // A cluster of square opal lights beside the front window.
  const stem=finish('#c9c5b5')
  for(const [dx,dz,h] of [[0,0,.295],[-.102,.054,.417],[.081,-.096,.54]]){
    rod([lx+dx,0,lz+dz],[lx+dx,h,lz+dz],.006,stem)
    eased(add,lx+dx,h,lz+dz,.114,.117,.112,opal,.004)
  }
  eased(add,lx,.009,lz,.283,.018,.261,stem,.004)
  room.shade(lx,0,lz,.46,.44)
  return {living,lx,lz}
}

export function diningSuite({add,room,cream,s}){
  const x=-min(s.width*.232,1.75),z=-1.535
  const satin=new T.MeshStandardMaterial({color:0xf7f6f0,roughness:.32,side:T.DoubleSide})
  const shape=shell()
  for(const side of [-1,1]){
    add(shape,satin,x+.06,0,z+side*.686).rotation.y=side===1?Math.PI+.21:-.19
    room.shade(x+.06,0,z+side*.686,.73,.645,.64)
  }
  room.turn(x,0,z,[[.002,.003],[.27,.003],[.29,.009],[.276,.018],[.14,.036],[.067,.095],[.038,.235],[.036,.57],[.073,.67],[.174,.705],[.47,.712],[.493,.724],[.49,.739],[.451,.744],[0,.744]],satin)
  room.shade(x,0,z,1.02,1.02,.65)
  room.bowl(x,.745,z)
}

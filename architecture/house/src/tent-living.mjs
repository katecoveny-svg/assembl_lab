// Furniture proportions and palette studied from the Devitt / Parker views
// published with Chris Tate's project. No photographed assets or scans.
import * as T from 'three'
import {eased} from './tailoring.mjs'
const {sin,cos,PI,min,max,abs}=Math

// A continuous folded shell from the foot to the front seat lip.
// Sweep both skins from the same curve and stitch the exposed edges.
function shell(){
  const path=new T.CatmullRomCurve3([
    [-.187,.012],[-.023,.012],[.108,.038],[.173,.111],[.182,.235],
    [.162,.337],[.113,.407],[-.046,.431],[-.163,.431],[-.212,.403]
  ].map(([z,y])=>new T.Vector3(0,y,z)))
  const pos=[],index=[],cols=18,rows=76,N=(rows+1)*(cols+1)
  const quad=(a,b,c,d)=>index.push(a,b,d,b,c,d)
  for(const side of [-1,1])for(let i=0;i<=rows;i++){
    const t=i/rows,p=path.getPointAt(t),v=path.getTangentAt(t)
    const width=.209-.095*Math.exp(-((t-.431)**2)/.021)+.023*t**3-.029*t**20
    for(let j=0;j<=cols;j++){
      const u=j/cols*2-1,edge=abs(u)**8,thick=side*(.011-.004*edge)
      const k=pos.length/3,r=k-cols-1
      pos.push(width*u,p.y+thick*v.z+.037*u*u*t**3-.013*edge*t**12,
        p.z-thick*v.y+.044*u*u*t**5+.046*edge*(1-t)**20)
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

// A single radiused aperture through the moulding. Bend both skins and
// the return round the seat together to keep the reveal at the opening.
function chairBack(){
  const shape=new T.Shape()
  shape.moveTo(-.201,.369)
  shape.bezierCurveTo(-.22,.55,-.281,.671,-.235,.74)
  shape.bezierCurveTo(-.194,.805,.194,.805,.235,.74)
  shape.bezierCurveTo(.281,.671,.22,.55,.201,.369)
  shape.lineTo(-.201,.369)
  const hole=new T.Path()
  hole.moveTo(0,.466)
  hole.bezierCurveTo(.122,.466,.182,.478,.178,.589)
  hole.bezierCurveTo(.174,.672,.08,.643,0,.643)
  hole.bezierCurveTo(-.08,.643,-.174,.672,-.178,.589)
  hole.bezierCurveTo(-.182,.478,-.122,.466,0,.466)
  shape.holes.push(hole)
  const g=new T.ExtrudeGeometry(shape,{depth:.008,bevelSegments:3,bevelSize:.006,bevelThickness:.006,curveSegments:17})
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)*4.18,y=p.getY(i),t=(y-.369)/.427
    const r=.214+p.getZ(i)+.062*t
    p.setXYZ(i,r*sin(a),y-.041*a*a*t,r*cos(a)-.062+.028*t-.062*a*a)
  }
  g.computeVertexNormals()
  return g
}

// White table sculpture. A squat glazed pot, integral handle and tapered
// hollow spout echo the pale ceramic object in the dining photograph.
function porcelain(add,room,x,z){
  const glaze=new T.MeshStandardMaterial({color:0xf6f3e9,roughness:.235,side:T.DoubleSide})
  const y=.746
  room.shade(x,y,z,.26,.21,.6)
  room.turn(x,y,z,[[0,0],[.051,0],[.059,.007],[.065,.018],[.083,.068],[.078,.11],[.055,.131],[.049,.139],[.05,.146],[.038,.148],[0,.144]],glaze)
  room.turn(x,y+.146,z,[[0,0],[.048,0],[.051,.004],[.041,.009],[.014,.014],[.01,.022],[.016,.027],[.01,.033],[0,.034]],glaze)
  const curve=new T.CatmullRomCurve3([[-.059,.12],[-.119,.142],[-.137,.108],[-.117,.069],[-.066,.046]].map(([u,v])=>new T.Vector3(u,v,0)))
  add(new T.TubeGeometry(curve,28,.0085,8),glaze,x,y,z)
  const spout=new T.LatheGeometry([[.029,0],[.031,.016],[.018,.064],[.011,.103],[.013,.116],[.01,.116],[.008,.1],[.012,.057]].map(([r,h])=>new T.Vector2(r,h)),22)
  const p=spout.attributes.position
  for(let i=0;i<p.count;i++){
    const h=p.getY(i),a=1.24-.72*(h/.116),u=p.getX(i)
    p.setXYZ(i,.053+.92*h+u*cos(a),.06+h*(.35+.40*h/.116)-u*sin(a),p.getZ(i))
  }
  spout.computeVertexNormals()
  add(spout,glaze,x,y,z)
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
    ctx.fillStyle='#735241'
    ctx.fillRect(0,0,768,768)
    for(let i=0;i<23500;i++){
      const u=rnd()*768,v=rnd()*768,m=(u-384)/384,n=(v-384)/384
      const spine=.072*sin(4*n)-.036*cos(n*9)
      const spread=abs(m-spine)+.083*sin(v/42+u/37)+.061*cos(u/24-v/18)+.026*sin(v/7)+.074*rnd()
      const light=21+10*rnd()+19*spread+5*cos(9*m+3*n)
      ctx.strokeStyle=spread>.718+.134*cos(4*n)?'hsl(36 25% '+(61+20*rnd())+'%)':'hsl(23 32% '+light+'%)'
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
  const length=min(2.07,loftDepth-.39),rear=-.57-length,centre=rear+length/2
  const living=min(s.width*.302,radius(rear)*(1-1.06/heightAt(rear))-.42+.1*(-rear))
  const linen=room.fabric.clone()
  linen.color.set(s.fabric==='Sage linen'?0x92a187:0xf5f2e8)
  linen.roughness=.87
  const trim=finish('#36352f')
  room.shade(living,0,centre,1.75,length+.89,.63)
  room.shade(living,0,centre,1.23,length+.37,.69)
  for(const offset of [-.68,.68])room.shade(living,0,centre+offset*length*.5,1.39,1.34,.49)
  for(const side of [-1,1]){
    const z=centre+side*(length/2-.102)
    for(const x of [living-.334,living+.316]){
      rod([x,0,z+.016*side],[x,.197,z],.014,trim)
      room.shade(x,0,z,.132,.13,.82)
      room.shade(x,0,z,.063,.063,.94)
    }
    eased(add,living,.421,centre+side*(length/2-.075),.893,.523,.15,linen,.044)
  }
  eased(add,living,.226,centre,.895,.136,length-.061,linen,.028)
  eased(add,living+.35,.492,centre,.185,.584,length-.043,linen,.046)
  for(const side of [-1,1]){
    const width=(length-.302)*.5,z=centre+side*(width+.005)/2
    room.pad(living-.072,.356,z,width,.168,.729,linen).rotation.y=-PI/2
    const back=room.pad(living+.127,.595+.006*side,z,width,.424,.212,linen)
    back.rotation.order='YXZ'
    back.rotation.set(-.196+.026*side,-PI/2,.013*side)
    // Compress the upholstery at the two hand-tied points on each back.
    const {position:p,color:c}=back.geometry.attributes
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),d=p.getZ(i)
      if(d<0)continue
      const dist=Math.hypot(abs(u)-width*.238,v-.013)
      const pull=Math.exp(-((dist/.052)**2))
      const gathers=.0055*pull*cos(5*Math.atan2(v-.013,abs(u)-width*.238))
      const tuck=1-.55*pull-.14*Math.exp(-(((v+.166)/.036)**2))
      p.setZ(i,d-.031*pull+gathers)
      c.setXYZ(i,c.getX(i)*tuck,c.getY(i)*tuck,c.getZ(i)*tuck)
    }
    back.geometry.computeVertexNormals()
  }
  // Narrow tubular feet leave a continuous shadow under the seat.
  for(let j=0;j<5;j++)room.shade(living-.038,0,centre+(j-2)*length*.19,1.04,.94,.38)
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
  const satin=new T.MeshStandardMaterial({color:0xf7f6f0,roughness:.43,side:T.DoubleSide})
  // Warm light from the cove and a small kick from the pale floor.
  satin.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 direct=reflectedLight.directDiffuse;
      vec3 indirect=reflectedLight.indirectDiffuse;
      outgoingLight+=indirect*vec3(.26,.21,.14)+direct*vec3(.083,.064,.04);
      #include <opaque_fragment>`)
  }
  const shape=shell(),back=chairBack()
  for(const side of [-1,1]){
    const yaw=side===1?.57:PI-.52
    for(const part of [shape,back])add(part,satin,x+.114,0,z+side*.653).rotation.y=yaw
    room.shade(x+.114,0,z+side*.653,.53,.476,.61)
    room.shade(x+.114,0,z+side*.653,.73,.645,.64)
  }
  room.turn(x,0,z,[[.002,.003],[.27,.003],[.29,.009],[.276,.018],[.14,.036],[.067,.095],[.038,.235],[.036,.57],[.073,.67],[.174,.705],[.47,.712],[.493,.724],[.49,.739],[.451,.744],[0,.744]],satin)
  room.shade(x,0,z,1.02,1.02,.65)
  room.shade(x,0,z,.69,.69,.68)
  porcelain(add,room,x,z)
}

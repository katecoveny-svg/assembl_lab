// A low Scandinavian furniture arrangement, proportioned to the sloping
// walls and the passage around the stair. All furniture dimensions in metres.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {oak,jute} from './loft.mjs?v=linen4'
const {sin,cos,PI,min,max,abs,exp}=Math
const v=(...args)=>new T.Vector3(...args)
const signed=(x,k)=>Math.sign(x)*abs(x)**k
const named=(mesh,name)=>{mesh.name=name;return mesh}

// Generate a tile of fine pebbled grain. Two nearest distances give a
// fine recessed network between softly rounded, irregular leather cells.
// The same linear data drives the albedo, relief and specular roughness.
let pebble
function grain(){
  if(pebble)return pebble
  const size=256,grid=48,bytes=new Uint8Array(size*size*4)
  let seed=812
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const dots=Float32Array.from({length:grid*grid*2},()=>.08+random()*.84)
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size*grid,y=j/size*grid
    let d0=10,d1=10
    for(let row=Math.floor(y)-1;row<=Math.floor(y)+1;row++){
      for(let col=Math.floor(x)-1;col<=Math.floor(x)+1;col++){
        const n=2*((col+grid)%grid+grid*((row+grid)%grid))
        const dist=(x-col-dots[n])**2+(y-row-dots[n+1])**2
        if(dist<d0){d1=d0;d0=dist}
        else if(dist<d1)d1=dist
      }
    }
    const g=211+27*Math.min(1,(d1-d0)*5)+15*random()
    bytes[k++]=g;bytes[k++]=g;bytes[k++]=g;bytes[k++]=255
  }
  pebble=new T.DataTexture(bytes,size,size)
  pebble.wrapS=pebble.wrapT=T.RepeatWrapping
  pebble.minFilter=T.LinearMipmapLinearFilter
  pebble.generateMipmaps=true
  pebble.magFilter=T.LinearFilter
  pebble.anisotropy=4
  pebble.needsUpdate=true
  return pebble
}

// Horizontal rings with a rounded rectangle plan. A small number of rings
// can trace a rolled edge or the chamfer under a solid slab without CSG.
function rounded(w,d,r,profile,scale=2.6){
  const pos=[],idx=[],uv=[],steps=12,row=4*(steps+1)+1
  for(const [y,inset] of profile){
    const radius=max(.0003,r-inset)
    for(let j=0;j<row;j++){
      const face=j===row-1?0:Math.floor(j/(steps+1))
      const t=(face+(j===row-1?0:j%(steps+1))/steps)*PI/2
      const x=(face===0||face===3?1:-1)*(w*.5-r)+radius*cos(t)
      const z=(face<2?1:-1)*(d*.5-r)+radius*sin(t)
      const k=pos.length/3
      pos.push(x,y,z);uv.push((x+.4*y)*scale,(z+.4*y)*scale)
      if(j&&k>=row)idx.push(k-row-1,k-1,k,k-row-1,k,k-row)
    }
  }
  const cap=(y,offset,top)=>{
    const c=pos.length/3
    pos.push(0,y,0);uv.push(0,0)
    for(let i=0;i<row-1;i++){
      const k=offset+i
      if(top)idx.push(c,k+1,k)
      else idx.push(c,k,k+1)
    }
  }
  cap(profile[0][0],0,false)
  cap(profile.at(-1)[0],(profile.length-1)*row,true)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// One continuous roll rising from each end to the shoulder of the sofa.
// The welt is sampled on the same cut as the outside skin, including at
// the two curved corners and on the tapered noses of the arms.
function surround(length){
  const half=length*.5-.101
  const path=new T.CatmullRomCurve3([
    [-.459,-half],[-.34,-half],[-.084,-half],[.127,-half],
    [.271,-half+.041],[.34,-half+.158],[.353,-half+.37],[.355,0],
    [.353,half-.37],[.34,half-.158],[.271,half-.041],
    [.127,half],[-.084,half],[-.34,half],[-.459,half]
  ].map(([x,z])=>v(x,0,z)))
  const span=path.getLength(),pos=[],uv=[],tone=[],indices=[],edge=[]
  const n=152,c=24
  for(let i=0;i<=n;i++){
    const u=i/n,p=path.getPointAt(u),dir=path.getTangentAt(u)
    const end=min(u,1-u)*span,cap=min(1,end/.123)
    const swell=Math.sqrt(1-(cap-1)**2)
    const rear=T.MathUtils.smoothstep(p.x,-.317,.332)
    const top=.477+.195*rear+.01*cos(p.z*3.4)
    const base=.129,mid=(base+top)*.5
    for(let j=0;j<=c;j++){
      const a=2*PI*j/c,s=signed(sin(a),.64),b=signed(cos(a),.72)
      const k=pos.length/3
      const tuck=exp(-(((abs(p.z)-half+.128)/.115)**2))
      const crease=(.0018*sin(end*54+s*2.4)+.0013*sin(end*27-s*3))*tuck
      const f=swell*(b*(.104+.012*rear+crease)+.011*s)
      const y=mid+swell*(s*(top-base)*.5+.0016*cos(9*end))
      const x=p.x+dir.z*f,z=p.z-dir.x*f
      pos.push(x,y,z)
      if(j===8)edge.push(v(x,y,z))
      uv.push(u*span*2.6,j/c*2.1)
      const light=(.9+.105*s)*(1-.13*tuck*max(0,-b))*(1+.022*sin(6*end))
      tone.push(light,light,light)
      if(i&&j)indices.push(k-c-2,k-c-1,k,k-c-2,k,k-1)
    }
  }
  const g=new T.BufferGeometry()
  for(const [key,data,sz] of [['position',pos,3],['uv',uv,2],['color',tone,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,sz))
  g.setIndex(indices)
  g.computeVertexNormals()
  const normals=g.attributes.normal
  for(let i=0;i<=n;i++){
    const a=i*(c+1),b=a+c
    const avg=v().fromBufferAttribute(normals,a).add(v().fromBufferAttribute(normals,b)).normalize()
    normals.setXYZ(a,avg.x,avg.y,avg.z);normals.setXYZ(b,avg.x,avg.y,avg.z)
  }
  return {g,seam:new T.TubeGeometry(new T.CatmullRomCurve3(edge),n, .0028,6)}
}

function flatweave(add,room,living,centre,length){
  const w=min(2.21,living-.51),d=length+.151,x=living-.55-w*.5
  const map=jute()
  const wool=new T.MeshStandardMaterial({color:0xcdbfac,roughness:.99,map,bumpMap:map,bumpScale:.0018})
  const g=rounded(w,d,.147,[[.001,.009],[.003,.001],[.009,0],[.014,.004],[.015,.012]],6.4)
  named(add(g,wool,x,0,centre),'Natural wool · bound edge').castShadow=false
  room.shade(x,0,centre,w+.31,d+.27,.32)
  // One closely bound row at either selvedge.
  const band=new T.MeshStandardMaterial({color:0xb6a48f,roughness:1,map})
  for(const side of [-1,1]){
    const thread=new T.PlaneGeometry(w-.08,.017).rotateX(-PI/2)
    thread.attributes.uv.array.forEach((u,i)=>thread.attributes.uv.array[i]=u*(i%2?.1:w*6.4))
    add(thread,band,x,.0157,centre+side*(d*.5-.054)).castShadow=false
  }
}

export function loungeSuite({add,room,s,finish,radius,heightAt,loftDepth}){
  const length=min(2.164,loftDepth-.365),rear=-.531-length,centre=rear+length*.5
  const living=min(s.width*.302,radius(rear)*(1-1.06/heightAt(rear))-.456+.1*(-rear))
  const leather=s.fabric==='Espresso leather'
  const skin=leather?new T.MeshStandardMaterial({color:0x603727,roughness:.545,map:grain(),bumpMap:grain(),roughnessMap:grain(),bumpScale:.00084}):room.fabric.clone()
  if(!leather)skin.color.set(s.fabric==='Sage linen'?0x92a187:0xf5f2e8)
  const welt=skin.clone()
  welt.color.multiplyScalar(.68)
  const shoulder=skin.clone()
  shoulder.vertexColors=true
  // A deep recess under the front roll leaves a narrow, continuous contact
  // shadow. The base is inset a hand's width from the leather.
  room.shade(living,0,centre,1.62,length+.84,.64)
  for(let j=-2;j<=2;j++)room.shade(living-.04,0,centre+j*length*.202,1.247,1.03,.79)
  const trim=finish('#30251f')
  named(add(rounded(.771,length-.21,.123,[[0,0],[.092,0]]),trim,living,0,centre),'Recessed plinth')
  const skirt=rounded(.926,length-.016,.181,[[.054,.066],[.06,.035],[.084,.009],[.13,0],[.171,.002],[.196,.014],[.21,.034],[.218,.092]])
  named(add(skirt,skin,living,.0,centre),'Sofa · rolled apron')
  const wrap=surround(length)
  named(add(wrap.g,shoulder,living,0,centre),'Sofa · swept arms')
  named(add(wrap.seam,welt,living,0,centre),'Sofa · saddle seam')
  const width=(length-.391)/2
  for(const side of [-1,1]){
    const z=centre+side*(width+.006)/2
    const seat=room.pad(living-.103,.302,z,width,.198,.723,skin)
    seat.rotation.y=-PI/2
    const back=room.pad(living+.13,.477+.004*side,z,width-.005,.437,.22,skin)
    back.rotation.order='YXZ'
    back.rotation.set(-.226+.014*side,-PI/2,.013*side)
    for(const piece of [seat,back]){
      const upright=piece===back
      piece.name=upright?'Sofa · feather back':'Sofa · seat cushion'
      const {position:p,color}=piece.geometry.attributes
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),d=p.getZ(i),u=x/(width*.5)
        const t=upright?y/.2185:d/.3615
        const facing=max(0,upright?d/.11:y/.099)
        if(facing<=0)continue
        const crease=exp(-((abs(u)-.82)**2)*68)*sin(t*20+u*4+side)
        const slip=exp(-((t+.62)**2)*16)*sin(19*u+side+1.4*t)
        const depression=(1-u*u)*(1-t*t)
        const shape=facing*(.0041*crease+.0033*slip-(upright?.013:.008)*depression)
        if(upright)p.setZ(i,d+shape)
        else p.setY(i,y+shape)
        const shade=1-.19*T.MathUtils.smoothstep(upright?-t:t,.33,1)-.065*abs(crease)
        color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
      }
      piece.geometry.computeVertexNormals()
    }
  }
  flatweave(add,room,living,centre,length)
  // Opal mushroom lamp on a patinated metal foot.
  const lx=living+.365,lz=-.297
  const opal=new T.MeshStandardMaterial({color:0xfff8e8,roughness:.39,emissive:0xffcf8f,emissiveIntensity:s.lights[2]*1.42})
  room.turn(lx,0,lz,[[0,0],[.105,.002],[.112,.01],[.091,.026],[.052,.062],[.033,.228],[.042,.288],[.032,.309],[0,.31]],trim)
  room.turn(lx,.281,lz,[[0,0],[.136,0],[.155,.007],[.144,.057],[.111,.105],[.063,.132],[0,.139]],opal)
  room.shade(lx,0,lz,.45,.46,.76)
  return {living,lx,lz}
}

// Rounded wishbone chairs in bent oak. Keep all supports in one indexed
// batch. Nothing here changes the quoted shell and finish quantities.
function join(parts){
  const g=mergeGeometries(parts)
  for(const part of parts)part.dispose()
  return g
}

function chair(){
  const timber=[],feet=[]
  function spindle(points,low,high,rows=10,depth=1){
    const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)))
    const g=new T.TubeGeometry(curve,rows,low,9,false)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const t=Math.floor(i/10)/rows,mid=curve.getPointAt(t)
      const k=1+(high/low-1)*t
      p.setXYZ(i,mid.x+(p.getX(i)-mid.x)*k,mid.y+(p.getY(i)-mid.y)*k*depth,mid.z+(p.getZ(i)-mid.z)*k)
    }
    g.computeVertexNormals()
    timber.push(g)
  }
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      const toe=[a*.221,.003,b*.214]
      feet.push(v(...toe))
      const path=[toe,[a*.204,.183,b*.194],[a*.182,.417,b*.169]]
      if(b===1)path.push([a*.196,.579,.185],[a*.213,.744,.166])
      spindle(path,.0137,.0215)
    }
    spindle([[0,.56,.195],[a*.035,.648,.212],[a*.117,.757,.221]],.022,.015)
    spindle([[a*.18,.4,-.177],[a*.185,.393,.009],[a*.184,.4,.18]],.016,.016,8,1.48)
    spindle([[-.188,.404,a*.173],[0,.389,a*.182],[.188,.404,a*.173]],.017,.017,9,1.42)
    spindle([[a*.207,.162,-.199],[a*.206,.162,.198]],.009,.009,2)
    spindle([[a*.183,.419,-.145],[a*.235,.555,-.073],[a*.267,.682,-.036]],.016,.014)
  }
  spindle([[0,.416,.178],[0,.505,.188],[0,.593,.2]],.026,.022)
  spindle([[-.265,.676,-.078],[-.267,.687,.017],[-.219,.734,.163],[-.126,.757,.219],[0,.765,.235],[.126,.757,.219],[.219,.734,.163],[.267,.687,.017],[.265,.676,-.078]],.0175,.0175,52,1.44)
  for(const side of [-1,1])timber.push(new T.SphereGeometry(.0175,10,8).scale(1,1.44,1).translate(side*.265,.676,-.078))
  const cord=rounded(.445,.417,.072,[[.414,.042],[.417,.012],[.426,0],[.447,0],[.457,.012],[.46,.033]],7.2)
  const p=cord.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setY(i,p.getY(i)-.014*max(0,1-(x/.222)**2)*max(0,1-(z/.208)**2))
  }
  cord.computeVertexNormals()
  return {frame:join(timber),cord,feet}
}

function turned(profile,steps=72){
  return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),steps)
}

export function diningSuite({add,room,s}){
  const z=-1.51,back=z-1.035,reach=s.length/.8
  // Allow for the skew, rake and taper at the farthest backrest.
  const centre=-back*min(s.width*.33/s.length,.165)
  const wall=centre-s.width*.5*(1+back/reach-.86*(reach+s.projection)/(s.height*reach))
  const x=max(-min(s.width*.234,1.756),wall+.407)
  const oakFrame=oak(0xc1a17b,'y'),tableTop=oak(0xd4b58f,'x')
  const cord=new T.MeshStandardMaterial({color:0xddcbb0,map:jute(),bumpMap:jute(),bumpScale:.0012,roughness:.98})
  const {frame,cord:seat,feet}=chair()
  const chairs=[],seats=[]
  for(const side of [-1,1]){
    const angle=side===1?.367:PI-.35
    const pose=new T.Matrix4().makeRotationY(angle).setPosition(x+.036,0,z+side*.68)
    chairs.push(frame.clone().applyMatrix4(pose))
    seats.push(seat.clone().applyMatrix4(pose))
    for(const foot of feet){
      const at=foot.clone().applyMatrix4(pose)
      room.shade(at.x,0,at.z,.14,.14,.73)
    }
    room.shade(x+.036,0,z+side*.68,.812,.705,.45)
  }
  frame.dispose()
  seat.dispose()
  named(add(join(chairs),oakFrame),'Steam bent oak · chair frames')
  named(add(join(seats),cord),'Woven paper cord · seats')
  const surface=turned([[0,.693],[.395,.693],[.444,.701],[.48,.718],[.486,.723],[.487,.731],[.485,.736],[.477,.74],[.46,.74],[0,.74]])
  named(add(surface,tableTop,x,0,z),'Pale oak · eased edge dining table')
  const foot=turned([[0,.002],[.185,.002],[.193,.009],[.192,.018],[.139,.129],[.11,.422],[.114,.635],[.13,.662],[.193,.683],[.2,.696],[0,.696]])
  named(add(foot,oakFrame,x,0,z),'Tapered oak pedestal')
  room.shade(x,0,z,1.22,1.22,.51)
  room.shade(x,0,z,.72,.72,.78)
  const clay=new T.MeshStandardMaterial({color:0x948372,side:T.DoubleSide,roughness:.77})
  const bowl=turned([[0,0],[.058,0],[.061,.007],[.099,.018],[.133,.039],[.155,.063],[.156,.069],[.152,.071],[.142,.062],[.12,.044],[.093,.031],[.05,.022],[0,.021]],48)
  named(add(bowl,clay,x+.034,.741,z-.014),'Hand-thrown stoneware')
  room.shade(x+.034,.74,z-.014,.393,.363,.75)
}

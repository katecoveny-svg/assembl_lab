import {drift} from './model.mjs?v=fold1'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {centreAt,spanAt,pathWidth,pathLength,leftAt,taper,tip} from './platform.mjs'

// Reserve the complete ground projection so even drooping fronds miss the
// tapered lining. The planting cache is keyed by width, length and deck.
// Include the longest selectable roof projection for every ridge setting.
export function gardenEdge({width,length,deck},b,fireX,fireZ){
  const w=width/2,offset=drift({width,length}),entry=pathWidth(deck)
  const rect=(x,z,a,c)=>[[x-a,z-c],[x+a,z-c],[x+a,z+c],[x-a,z+c]]
  const left=leftAt(b,deck,entry)
  const footprints=[
    [[offset/.8,-length/.8],[w,0],[0,2.8],[-w,0]],
    [[-b/2,0],[b/2,0],[tip(b),deck]],
    [[-b/2-pathLength,0],[-b/2,0],[left,entry],[left-pathLength,entry]],
    rect(fireX,-2.34,.555,2.34),rect(fireX,fireZ,1.935,1.884)
  ].map(poly=>poly.map(([x,z],i)=>{
    const [u,v]=poly[(i+1)%poly.length],a=u-x,c=v-z
    return {x,z,a,c,len2:a*a+c*c}
  }))
  function distance(x,z){
    let best=Infinity
    for(const edges of footprints){
      let inside=true
      for(const e of edges){
        const dx=x-e.x,dz=z-e.z
        if(dx*e.c>dz*e.a)inside=false
        const t=Math.max(0,Math.min(1,(dx*e.a+dz*e.c)/e.len2))
        best=Math.min(best,(dx-e.a*t)**2+(dz-e.c*t)**2)
      }
      if(inside)return 0
    }
    return Math.sqrt(best)
  }

  // At full Gusts the shader contributes ≤ .222 m in x and .081 m
  // in z. These instances have uniform horizontal scale and yaw only,
  // or a uniform scale on all axes. Leave .15 m for fixings and rails.
  function move(x,z,reach,sway=.24){
    const r=reach+sway+.15,missing=r-distance(x,z)
    if(missing<=0)return [x,z]
    // Relocate the whole rooted plant, preserving the seeded population.
    // Search outwards on build only, with a guaranteed clear side fallback.
    let best=[Math.sign(x||1)*(b/2+3.1+r),z]
    let limit=Math.abs(best[0]-x)
    for(let i=0;i<12;i++){
      const dx=Math.cos(i*Math.PI/6),dz=Math.sin(i*Math.PI/6)
      for(let step=missing+.015;step<limit;){
        const u=x+step*dx,v=z+step*dz,gap=r-distance(u,v)
        if(gap<=0){best=[u,v];limit=step;break}
        step+=Math.max(.11,gap+.015)
      }
    }
    return best
  }
  // Bounds measured on the seeded crown meshes. Branched trees add the
  // fork reach (.73 w) to the spray radius (1.46 × .67 w).
  const site=radius=>p=>{
    const [x,z]=move(p[0],p[2],radius(p))
    return [x,p[1],z,p[3],p[4]]
  }
  return {
    fern:site(p=>1.08*p[4]),
    shrub:site(p=>.78*p[3]),
    tree:site(p=>p[3]*(p[4]<2.15?1.46:1.72)),
    cabbage:([x,z,h])=>[...move(x,z,2.62),h],
    tuft(mesh,r){
      const p=mesh.position,[x,z]=move(p.x,p.z,r*mesh.scale.x,0)
      p.set(x,p.y,z)
      return mesh
    }
  }
}

const sides=[-1,1]
// Furniture uses +Z as the direction of the sitter's knees and y=0 as
// actual plank top. Bake each rigid frame into one draw per material.
function seat({add,room,dark,wood},name,x,y,z,yaw){
  const placement=new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z)
  const pieces=new Map()
  function place(o,kind){
    o.applyMatrix4(placement)
    o.name='Tent House · '+name+' '+kind
    return o
  }
  const collect=(geo,m=dark)=>{
    if(!pieces.has(m))pieces.set(m,[])
    pieces.get(m).push(geo)
  }
  function bar(a,b,r=.014){
    const p=new T.Vector3(...a),q=new T.Vector3(...b)
    const g=new T.CylinderGeometry(r,r,p.distanceTo(q),12)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),q.clone().sub(p).normalize()))
    collect(g.translate(...p.lerp(q,.5).toArray()))
  }
  function leg(u,v,end,r){
    collect(new T.CylinderGeometry(r+.003,r+.005,.014,16).translate(u,.007,v))
    bar([u,.011,v],end,r)
  }
  function finish(){
    for(const [m,parts] of pieces){
      place(add(mergeGeometries(parts),m),m===wood?'timber':'frame')
      for(const part of parts)part.dispose()
    }
  }
  return {place,collect,bar,leg,finish}
}

export function deckChairs(kit,b,deck){
  if(deck<=2.65)return
  const {room,add,cream,wood}=kit
  // The two café seats look out perpendicular to the raking balustrade.
  const yaw=Math.atan2(deck,.7*b),sin=Math.sin(yaw),cos=Math.cos(yaw)
  for(let i=0;i<2;i++){
    const z=.52+i*.88*sin,x=centreAt(b,deck,z)+spanAt(b,deck,z)/2-.50/sin
    const {collect,bar,leg,finish}=seat(kit,'café '+i,x,-.006,z,yaw)
    room.shade(x,-.006,z,.785,.785,.59)
    const profile=[[0,.405],[.192,.405],[.214,.41],[.222,.423],[.222,.44],
      [.217,.451],[.208,.453],[.155,.445],[.11,.441],[0,.438]]
    collect(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),wood)
    for(const a of sides){
      for(const c of sides)leg(a*.168,c*.17,[a*.138,.4,c*.132],.014)
      bar([a*.138,.398,-.15],[a*.138,.398,.147])
      bar([-.146,.396,a*.132],[.146,.396,a*.132])
      // The uprights meet both the seat apron and the bent back rails.
      bar([a*.138,.398,-.14],[a*.168,.79,-.19],.013)
    }
    for(const h of [.679,.766]){
      const rail=new T.BoxGeometry(2,.075,.023,30,2,1)
      const {position:p,uv}=rail.attributes
      for(let j=0;j<p.count;j++){
        const u=p.getX(j),a=u*1.105,r=.232+p.getZ(j),y=h+p.getY(j)-.016*u*u
        p.setXYZ(j,r*Math.sin(a),y,-r*Math.cos(a)-.028-.123*(y-.766))
        uv.setXY(j,u*.24+.5,y)
      }
      rail.computeVertexNormals()
      collect(rail,wood)
    }
    finish()
  }

  // On deep platforms the chaise backs are nearest the glass. Follow the
  // same profile for the shell, runners and supporting cross tubes.
  if(deck<=3.3)return
  const top=t=>.254+.664*Math.max(0,-t/.88)**1.85+.094*Math.exp(-((t-.45)**2)/.064)
  for(const a of sides){
    const z=deck*.32,x=centreAt(b,deck,z)+a*.48
    const {place,collect,bar,leg,finish}=seat(kit,'chaise '+a,x,-.006,z,0)
    const shell=new T.BoxGeometry(.652,.084,1.76,8,4,54)
    const p=shell.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getZ(i)
      p.setY(i,top(v)+p.getY(i)*(1-.21*(u/.326)**8-.17*(v/.88)**14))
    }
    shell.computeVertexNormals()
    place(add(shell,cream),'shell')
    for(const c of sides){
      const v=c*.524,y=top(v)-.051
      bar([-.268,y,v],[.268,y,v],.019)
      for(const d of sides)leg(d*.265,c*.59,[d*.251,y,v],.018)
      const points=Array.from({length:19},(_,i)=>{
        const t=-.81+i*.09
        return new T.Vector3(c*.251,top(t)-.051,t)
      })
      collect(new T.TubeGeometry(new T.CatmullRomCurve3(points),40,.018,8))
    }
    room.shade(x,-.006,z,1.08,1.95,.58)
    finish()
  }
}

export function fireBenches(kit,fireX,fireZ){
  const {room,wood,oat}=kit
  for(const side of sides){
    const x=fireX+side*1.43
    const {place,collect,bar,leg,finish}=seat(kit,'hearth '+side,x,.2995,fireZ,-side*Math.PI/2)
    room.shade(x,.3,fireZ,1.02,2.37,.82)
    // Two separate seat pads and a reclined, piped back on each bench.
    for(const a of sides){
      place(room.pad(a*.414,.409,.033,.818,.117,.478,oat),'seat')
      for(const c of sides)leg(a*.64,c*.222,[a*.61,.316,.009+c*.19],.024)
      bar([a*.61,.314,-.229],[a*.61,.314,.241],.023)
      bar([a*.61,.314,-.213],[a*.61,.784,-.311],.022)
      bar([-.628,.303,a*.179],[.628,.303,a*.179],.018)
    }
    for(let i=-3;i<=3;i++)collect(new T.BoxGeometry(1.648,.036,.064).translate(0,.334,.018+i*.071),wood)
    for(const h of [.486,.626,.766]){
      const beam=new T.BoxGeometry(1.636,.099,.026)
      collect(beam.rotateX(-.196).translate(0,h,-.215-.2*(h-.314)),wood)
    }
    const back=room.pad(0,.625,-.224,1.647,.424,.116,room.olive)
    back.rotation.x=-.196
    place(back,'back')
    finish()
  }
}

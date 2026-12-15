// The lower level of the Tent House. The ribbed upholstery has one closed
// section. A second section passes over its outside, around the crown, down
// the front, across the seat and over the front edge. All units are metres.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {floorVessel} from './finishes.mjs'
import {fine} from './fine.mjs'
import {eased} from './tailoring.mjs'

const {PI,cos,sin,abs,min,max}=Math
const v=(...p)=>new T.Vector3(...p)
const path=points=>new T.CatmullRomCurve3(points.map(p=>v(...p)))
const back=y=>.246+(y-.49)*.246
const named=(mesh,label)=>{mesh.name='Tent House · '+label;return mesh}

function section(){
  const profile=[]
  function point(x,y,gain=1){profile.push([x,y,gain])}
  // Closed rear panel and rolled crown, followed by the inner channels.
  point(.311,.345,.67);point(.354,.362,.75);point(.367,.389)
  point(.518,1.009);point(.517,1.032);point(.509,1.053)
  point(.493,1.069);point(.471,1.08);point(.443,1.084)
  point(.419,1.082);point(.399,1.075)
  function rib(t){
    const roll=Math.sin(PI*t)**.61
    return [.039*roll,.65+.35*roll]
  }
  for(let i=0;i<60;i++){
    const y=1.065-.094*i/10,[depth,gain]=rib((i%10)/10)
    point(back(y)-depth,y,gain)
  }
  point(.243,.493,.48);point(.229,.464,.53)
  for(let i=0;i<=60;i++){
    const x=.21-.098*i/10,[depth,gain]=rib((i%10)/10)
    point(x,.437+depth,gain)
  }
  point(-.389,.44,.79);point(-.405,.443,.89);point(-.418,.435)
  point(-.425,.419);point(-.424,.399);point(-.416,.38,.96)
  point(-.403,.36,.85);point(-.384,.348,.77);point(-.353,.345,.64)
  return profile
}

function sofaBody(length){
  const profile=section(),n=profile.length,rows=40
  const position=[],indices=[],uv=[],tone=[]
  const half=length/2
  // Shade the piping troughs, soften both upholstered end returns and
  // advance the weave by developed length, including each raised flute.
  for(let row=0;row<=rows;row++){
    const edge=min(row,rows-row),ease=[1,.37,.074][edge]??0
    const z=row<3?-half+[0,.006,.016][row]:row>rows-3?
      half-[0,.006,.016][rows-row]:(row-rows*.5)*(length-.066)/(rows-6)
    let u=0
    for(let i=0;i<=n;i++){
      const [x,y,gain]=profile[i%n]
      if(i)u+=Math.hypot(x-profile[i-1][0],y-profile[i-1][1])
      const pinch=.00092*sin(z*22+u*3)*sin(z*13-u*6)
      const push=x>.2&&y>.5?1:0
      position.push(x+pinch-push*ease*.018-min(0,x)*ease*.06,
        y+pinch*.75-(y-.403)*ease*.024,z)
      const light=gain*(1-.115*ease)*(1-.035*cos(z*6+u*7))
      tone.push(light,light,light)
      uv.push(u*2.63,z*2.63)
      if(i<n&&row<rows){
        const a=row*(n+1)+i,b=a+n+1
        indices.push(a,a+1,b,b,a+1,b+1)
      }
    }
  }
  // Close the upholstered ends with their actual concave silhouette.
  for(const row of [0,rows]){
    const cap=[],start=position.length/3
    for(let i=0;i<n;i++){
      const p=v().fromArray(position,3*(row*(n+1)+i))
      cap.push(new T.Vector2(p.x,p.y))
      position.push(p.x,p.y,p.z)
      uv.push(p.x*2.63,p.y*2.63)
      tone.push(.86,.86,.86)
    }
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(cap,[])){
      if(row)indices.push(start+a,start+b,start+c)
      else indices.push(start+c,start+b,start+a)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(tone,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// The throw is set off the envelope of the channels, never their centres.
// Its folds have a positive height measured along the local normal. The
// hanging edge can move more freely than the fabric resting on the seat.
function throwOver({add,room},living,rear,width){
  const guide=path([[.504,.875,0],[.54,1.018,0],[.531,1.069,0],
    [.489,1.095,0],[.439,1.091,0],[.382,1.088,0],[.34,1.049,0],
    [back(.966)-.046,.966,0],[back(.73)-.046,.73,0],[back(.61)-.049,.61,0],
    [.197,.535,0],[.157,.495,0],[.094,.482,0],[-.219,.481,0],[-.35,.483,0],
    [-.404,.485,0],[-.435,.463,0],[-.441,.413,0],[-.444,.337,0],[-.457,.094,0]])
  const columns=100,rows=56,points=guide.getSpacedPoints(columns)
  const cloth=new T.PlaneGeometry(1,1,columns,rows),{position:p,uv}=cloth.attributes
  const tint=[],length=guide.getLength()
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const t=i/columns,u=j/rows,k=i+j*(columns+1)
    const tangent=points[min(columns,i+1)].clone().sub(points[max(0,i-1)]).normalize()
    const run=points[i],tail=max(0,t-.78)/.22
    const phase=27*u+1.67*sin(t*5+u*7)-cos(t*8-1.2)
    const fold=.5+.5*sin(phase),ripple=.5+.5*sin(u*58+t*7)
    const billow=.012+.006*cos(t*12)+.017*tail
    const relief=fold**1.6*billow+.007*ripple**2+.004*(1-cos(u*6+t*13))
    const x=living+run.x+tangent.y*relief
    const y=run.y-tangent.x*relief+tail*(.011*cos(u*13)+.012*u)
    const z=rear+.093+u*width+.029*sin(t*5+u*1.4)+.014*cos(t*9+u)
    p.setXYZ(k,x,y,z)
    uv.setXY(k,t*length*2.65,u*width*2.65)
    const stripe=i===90||i===94?.37:i===91||i===95?.66:1
    const gain=stripe*(.83+.14*fold+.04*ripple)
    tint.push(gain,gain,gain)
  }
  cloth.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  cloth.computeVertexNormals()
  const ivory=room.bone.clone()
  ivory.side=T.DoubleSide;ivory.vertexColors=true
  ivory.color.setHex(0xf1e6d1)
  ivory.roughness=.96
  const blanket=named(add(cloth,ivory),'woven throw')
  // The hem, knots and fringe are attached to the final row of the cloth.
  const seam=room.bone.clone()
  seam.color.setHex(0xdacbb3)
  const point=(i,j)=>v().fromBufferAttribute(p,j*(columns+1)+i)
  const hems=[0,rows].map(j=>new T.TubeGeometry(new T.CatmullRomCurve3(
    Array.from({length:columns+1},(_,i)=>point(i,j))),columns,.0023,5))
  named(add(mergeGeometries(hems),seam),'throw selvedges')
  for(const g of hems)g.dispose()
  const strands=[]
  for(let j=0;j<rows;j++){
    const root=point(columns,j),next=point(columns,j+1)
    const knot=root.clone().lerp(next,.5).add(v(-.003,-.009,0))
    for(let strand=0;strand<5;strand++){
      const a=root.clone().lerp(next,(strand+.5)/5)
      const b=knot.clone().add(v(-.003*cos(7*j),-.014,.002*(strand-2)))
      const c=b.clone().add(v(.004*cos(j*7+strand),-.023-.006*sin(j*27+strand),-.003*sin(j*8+strand)))
      for(const pt of [a,knot,knot,b,b,c])strands.push(pt.x,pt.y,pt.z)
    }
  }
  const thread=new T.BufferGeometry()
  thread.setAttribute('position',new T.Float32BufferAttribute(strands,3))
  blanket.add(new T.LineSegments(thread,new T.LineBasicMaterial({color:0xd9cdb8})))
}

// A round flatweave with a braided edge. Fade the thread relief with
// projected size to prevent the old alias bands, especially on a phone.
function rug(add,room,x,z,r){
  const yarn=new T.MeshStandardMaterial({color:0xc9af89,roughness:.96})
  yarn.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 rugPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n rugPoint=position.xz;')
    shader.fragmentShader='varying vec2 rugPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=rugPoint;
      float run=length(p);
      float warp=sin(1366.*p.x+sin(73.*p.y)+.55*sin(p.y*389.));
      float fill=sin(1067.*p.y+.52*warp+.4*sin(51.*p.x));
      float fine=1.-smoothstep(.0006,.0048,max(fwidth(p.x),fwidth(p.y)));
      float thick=sin(run*542.+.64*sin(12.*p.y))*(1.-smoothstep(.002,.009,fwidth(run)));
      float yarn=1.+.052*thick+.1*fine*(warp+fill)+.023*sin(p.x*45.+p.y*21.)*cos(p.y*62.);
      float border=smoothstep(.941,.944,run)-smoothstep(.981,.985,run);
      diffuseColor.rgb*=yarn*(1.-.28*border);
    `)
  }
  yarn.customProgramCacheKey=()=>'tent-jute'
  const disk=add(new T.CylinderGeometry(r,r,.015,112),yarn,x,.0075,z)
  disk.castShadow=false
  const binding=new T.MeshStandardMaterial({color:0x866c50,roughness:.9})
  for(const inset of [.004,.013,.051])add(new T.TorusGeometry(r-inset,.0038,6,120),binding,x,.013,z).rotation.x=PI/2
  room.shade(x,0,z,r*2.43,r*2.43,.53)
}

// Low, three-footed table. The two stitched covers and their paper blocks
// are real relief, visible as you turn toward the lounge. No brand assets.
function lowTable({add,room,finish,black},x,z){
  const timber=finish('#926c50',true)
  timber.bumpScale=.00035
  const top=.292
  const slab=new T.LatheGeometry([[0,top-.041],[.92,top-.041],[.977,top-.035],
    [1,top-.026],[1,top-.009],[.992,top-.003],[.974,top],[.935,top],[0,top]]
    .map(p=>new T.Vector2(...p)),72)
  const {position:p,uv}=slab.attributes
  for(let i=0;i<p.count;i++){
    const angle=Math.atan2(p.getX(i),p.getZ(i))
    const taper=1+.066*cos(3*angle+.17)
    const x=p.getX(i)*taper*.293,z=p.getZ(i)*taper*.391,y=p.getY(i)
    p.setXYZ(i,x,y,z)
    uv.setXY(i,z*1.55,(x+y)*1.55)
  }
  slab.computeVertexNormals()
  named(add(slab,timber,x,0,z),'oak table')
  room.shade(x,.015,z,.974,1.164,.62)
  for(let i=0;i<3;i++){
    const a=i*PI*2/3+.12,px=x+.169*sin(a),pz=z+.236*cos(a)
    const leg=new T.CylinderGeometry(.053,.043,.243,26)
    named(add(leg,black,px,.1365,pz),'table foot')
    room.shade(px,.015,pz,.237,.217,.72)
  }
  const stock=finish('#dbccae'),ochre=room.olive.clone(),umber=room.ink.clone()
  ochre.color.setHex(0xba7746)
  umber.color.setHex(0x424033)
  function volume(dx,dz,w,d,y,h,cover,a){
    for(const [lift,b,r,m] of [[.0018,.0036,0,cover],[h/2,h-.006,.006,stock],[h-.0018,.0036,0,cover]]){
      eased(add,x+dx,y+lift,z+dz,w-r,b,d-r,m,.0012).rotation.y=a
    }
    eased(add,x+dx-(w/2-.002)*cos(a),y+h/2,z+dz+(w/2-.002)*sin(a),.005,h,d,cover,.0018).rotation.y=a
  }
  room.shade(x+.007,top,z+.028,.384,.47,.46)
  volume(.007,.028,.193,.268,top,.031,umber,-.22)
  volume(.008,.013,.169,.222,top+.031,.021,ochre,-.105)
}

export function loungeSuite({add,rod,room,s,cream,black,finish,radius,heightAt,loftDepth}){
  // Leave an air gap along the raking wall, including at the rear piping.
  // A short wedge needs a shorter sofa to keep the foot of the stair clear.
  const length=min(1.92,loftDepth-.48),rear=-.75-length,centre=rear+length/2
  const maxX=radius(rear)*(1-1.284/heightAt(rear))
  const living=min(2.19,s.width*.276,maxX-.566)
  const upholstery=room.ink.clone()
  upholstery.color.set(s.fabric==='Sage linen'?0x82917b:0x604737)
  upholstery.vertexColors=true
  upholstery.sheen=.52
  upholstery.roughness=.87
  const steel=new T.MeshStandardMaterial({color:0xe5dcd2,metalness:.76,roughness:.28})
  const rugX=living-.66,rugZ=centre+.036,rugR=.996
  rug(add,room,rugX,rugZ,rugR)
  if(length>1.76&&living>1.45)lowTable({add,room,finish,black},living-1.106,centre+.085)
  room.shade(living,.015,centre,1.64,length+.76,.63)
  named(add(sofaBody(length),upholstery,living,0,centre),'channel sofa')
  // Cross rails tie the front and rear legs together below the seat.
  // Each foot stops at its own substrate. The rear pair stands off the rug.
  const foot=finish('#332c26')
  for(const side of [-1,1]){
    const z=centre+side*(length*.5-.14)
    for(const dx of [-.329,.313]){
      const x=living+dx
      const floor=Math.hypot(x-rugX,z-rugZ)<rugR?.015:0
      named(add(new T.CylinderGeometry(.019,.018,.009,18),foot,x,floor+.0045,z),'sofa glide')
      named(rod([x,floor+.006,z],[x,.362,z],.014,steel),'sofa leg')
      room.shade(x,floor,z,.132,.13,.67)
    }
    rod([living-.329,.337,z],[living+.313,.337,z],.014,steel)
  }
  for(const dx of [-.329,.313])rod([living+dx,.337,rear+.14],[living+dx,.337,-.89],.013,steel)
  for(const [dz,tilt,m] of [[.286,.13,room.olive],[.736,-.11,room.bone]]){
    const w=min(.43,length*.244),scale=w/.43
    const cushion=room.pillow(living+.11,.673,-.75-dz*min(1,length/1.8),w,.457,.177*scale,m,.16,tilt)
    cushion.rotateOnWorldAxis(v(0,1,0),-PI/2)
  }
  throwOver({add,room},living,rear,min(.51,length*.256))
  const lx=living-.051,lz=-.592
  // Turned metal base and opal shade. The stem now runs from the top of
  // the table into the neck of the diffuser, with a small reveal at the lip.
  function turn(section,mat){
    return add(new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),52),mat,lx,0,lz)
  }
  turn([[.145,0],[.147,.013],[.161,.018],[.164,.024],[.164,.484],
    [.162,.49],[.158,.492],[0,.492]],black)
  room.shade(lx,0,lz,.53,.54,.68)
  turn([[.097,.492],[.108,.492],[.111,.495],[.109,.501],[.104,.504],
    [.021,.504],[.014,.509],[.01,.518],[.009,.818],[.016,.831],[.018,.885]],cream)
  const glass=fine(new T.MeshStandardMaterial({color:0xfffefa,side:T.DoubleSide,
    roughness:.42,emissive:0xffdbad,emissiveIntensity:1.18*s.lights[2]}),{edge:.16,broad:.022})
  turn([[0,.816],[.119,.816],[.127,.818],[.129,.823],[.128,.84],
    [.121,.866],[.109,.889],[.092,.909],[.061,.93],[.028,.94],[0,.944]],glass)
  floorVessel({add,room,finish},living+.546,-.514)
  return {living,lx,lz}
}

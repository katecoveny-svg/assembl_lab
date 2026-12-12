import {drawBoards} from './decking.mjs'
import {kawakawa} from '../../../shared/garden/understory.mjs'
import * as T from 'three'
import {glazing} from '../../../shared/garden/surface.mjs'
import {plant} from '../../../shared/garden/plants.mjs'
import {woodland} from '../../../shared/garden/woodland.mjs'
import {treeFerns} from '../../../shared/garden/fern.mjs'

export function drawTent(s,{root,add,rod,box,finish,slab,frame,white,stone,shell,oak,fabric,g,room,planting}){
  const {width:w,length:d,height:h,projection:p,deck}=s
  const {front:f,back,deckWidth:b,loftDepth:l,loftWidth:q,heightAt}=g
  const half=w/2
  const dark=finish('#181f23'),cream=finish('#fffdf5')
  const panel=new T.MeshStandardMaterial({color:s.roof==='FlaxPod'?0x374249:0xafbec0,metalness:.32,roughness:.38,side:T.DoubleSide})
  const plaster=new T.MeshStandardMaterial({color:0xfffcf6,side:T.DoubleSide,roughness:.89})
  // Soften the junction of the interior lining and the deck-level floor.
  plaster.onBeforeCompile=shader=>{
    shader.vertexShader='varying float aboveFloor;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n aboveFloor=(modelMatrix*vec4(position,1.)).y;')
    shader.fragmentShader='varying float aboveFloor;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight *= 1. - .49*exp(-abs(aboveFloor)*3.7);\n#include <opaque_fragment>')
  }
  function lining(faces){
    // Smooth only the interior lining. Each strip of the tapered roof is
    // triangulated, but there is no physical fold along those diagonals.
    const vertices=[],indices=[],seen=new Map()
    for(const point of faces.flat()){
      const key=point.join(',')
      if(!seen.has(key)){
        seen.set(key,vertices.length/3)
        vertices.push(...point)
      }
      indices.push(seen.get(key))
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    add(geo,plaster,0,-.114,0)
  }
  function surface(faces,m){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(faces.flat(2),3))
    geo.computeVertexNormals()
    return add(geo,m)
  }
  function triangle(y){
    return new T.ShapeGeometry(new T.Shape([[-half,0],[half,0],[0,y]].map(v=>new T.Vector2(...v))))
  }
  room.floor(w,d)
  add(triangle(back),shell,0,0,-d).material.side=T.DoubleSide
  for(const sign of [-1,1]){
    const e=half*sign
    if(sign<0||!s.cut){
      const outside=g.faces.map(face=>face.map(([x,y,z])=>[x*sign,y,z]))
      surface(outside,panel)
      lining(outside)
      surface([[[e,0,0],[0,h,p],[0,h-.114,p]],[[e,0,0],[0,h-.114,p],[e,-.114,0]]],panel)
      rod([e,0,0],[0,h,p],.046,panel)
      rod([e,0,-d],[e,0,0],.047,panel)
      const count=Math.ceil(d/.265)
      for(let j=0;j<=count;j++){
        const z=-d*j/count
        rod([e,0,z],[0,heightAt(z),z],.019,panel)
      }
      // The seams terminate on the diagonal barge, following the rake.
      for(let j=1;j<9;j++){
        const t=j/9
        rod([e*(1-t),h*t,t*p],[0,heightAt(t*p),t*p],.019,panel)
      }
    }
    rod([e,0,0],[0,f,0],.048,frame)
    const x=sign*(b/2-.047)
    const count=Math.ceil(deck/.093)
    for(let i=0;i<=count;i++){
      const z=deck*i/count
      box(x,.49,z,.032,1,.042,dark)
      add(new T.ConeGeometry(.037,.103,12),dark,x,1.026,z)
    }
    for(const y of [.12,.89])box(x,y,deck*.5,.057,.044,deck,dark)
    box(x,-.134,deck*.5,.082,.259,deck,dark)
  }
  rod([0,back,-d],[0,h,p],.065,panel)
  if(!s.cut){
    const glass=glazing(w,f)
    glass.geometry.dispose()
    glass.geometry=triangle(f)
    glass.position.set(0,0,.013)
    glass.material.fragmentShader=glass.material.fragmentShader.replace('.36+.45',s.time==='Daylight'?'.23+.51':'.075+.32')
    root.add(glass)
  }
  const span=w*(1-3/f)
  box(0,2.957,0,span,.128,.097,frame)
  box(0,f/2,0,.038,f,.058,frame)
  box(0,.026,0,w,.052,.062,frame)
  box(-w*.196,1.47,0,.036,2.94,.063,frame)
  box(-w*.196+.06,.98,.066,.018,.33,.02,frame)
  slab(0,2.94,-l/2,q,l,oak)
  // Infill triangles at the loft sides, tapering to the rear platform.
  for(const sign of [-1,1]){
    const v=sign*q/2
    surface([[[v,3,0],[v,3,-l],[sign*span/2,3,0]]],plaster)
    box(sign*span*.5,1.49,0,.037,2.97,.06,frame)
  }
  const bed=Math.min(1.85,q*.88)
  room.pad(0,3.126,-1.11,bed,.26,1.94,fabric)
  room.pad(0,3.263,-1.138,bed+.041,.195,1.86,room.bone,true)
  room.pad(0,3.33,-1.692,bed+.073,.102,.64,room.olive,true)
  for(const sign of [-1,1]){
    room.pillow(sign*bed*.228,3.414,-.616,bed*.463,.395,.233,room.bone,.43,-.111*sign)
    room.pillow(sign*bed*.203,3.426,-.411,bed*.308,.371,.235,room.ink,.32,.28*sign)
    // Pleats follow the roof rake and draw back at the tie.
    const pleats=new T.PlaneGeometry(1,1,84,36)
    const v=pleats.attributes.position
    for(let j=0;j<v.count;j++){
      const u=v.getX(j)+.5,t=v.getY(j)+.5
      const width=span*.5*(1-t)
      const draw=.16+.41*t**3+.24*(1-t)**9
      const x=width*(.94-u*draw)
      const z=-.135-(.037+.051*(1-t))*Math.sin(36*u+t*3+.27*Math.sin(17*u))+t*.025
      v.setXYZ(j,sign*x,3+(f-3-.21)*t,z)
    }
    pleats.computeVertexNormals()
    room.ink.side=T.DoubleSide
    add(pleats,room.ink)
  }
  // A white winder stair divides dining / living from the service end.
  const r=.696,cz=-l-r,x0=-.444
  const at=(t,y,radius=r)=>[x0+radius*Math.sin(t),y,cz+radius*Math.cos(t)]
  rod([x0,0,cz],[x0,3.18,cz],.059,cream)
  const ribbon=[]
  const tread=new T.Shape()
  tread.absarc(0,0,r,-Math.PI/16,Math.PI/16,false)
  tread.absarc(0,0,.053,Math.PI/16,-Math.PI/16,true)
  tread.closePath()
  const step=new T.ExtrudeGeometry(tread,{depth:.049,curveSegments:12,bevelSegments:3,bevelSize:.003,bevelThickness:.003})
  step.rotateX(-Math.PI/2)
  for(let j=0;j<16;j++)add(step,cream,x0,(j+1)*3/16-.049,cz).rotation.y=(j+.5)*Math.PI/8-Math.PI/2
  for(let j=0;j<96;j++){
    const a=j*Math.PI/48,b=a+Math.PI/48,y=j/32
    const A=at(a,y),B=at(b,y+1/32),C=at(a,y+.79),D=at(b,y+.79+1/32)
    if(j>4&&j<91)ribbon.push([A,B,D],[A,D,C])
  }
  surface(ribbon,plaster)
  room.line(Array.from({length:87},(_,j)=>at((j+5)*Math.PI/48,(j+5)/32+.79)),.021,cream)
  room.shade(x0,0,cz,2.44,2.27)

  // The black rear joinery follows the available section at this station.
  // Fit the opening under the pitch even as the ridge and run change.
  const zEnd=-Math.max(d*.55,l+2.17)
  const rise=heightAt(zEnd)-.138
  const rearWidth=y=>half*(1-y/rise)
  const black=finish('#191c20')
  const inner=finish('#353938')
  add(triangle(rise),cream,0,0,zEnd)
  const doorX=-.104,doorTop=Math.min(2.1,rise*(1-.55/half))
  box(doorX,doorTop/2,zEnd+.026,.841,doorTop,.048,black)
  box(doorX-.312,doorTop*.46,zEnd+.062,.148,.026,.053,room.metal)
  const extent=Math.min(2.65,rearWidth(.99))
  const k=(.351+extent)*.5,run=extent-.351
  const counter=zEnd+.366
  box(k,.442,counter,run,.816,.61,black)
  for(let i=0;i<4;i++){
    box(k+run*((i+.5)/4-.5),.485,counter+.308,run/4-.007,.692,.03,white)
    box(k+run*((i+.5)/4-.5),.391,counter+.324,run/4-.006,.009,.006,inner)
  }
  room.island(k,.94,counter,run+.048,.735,-run*.182,0,.395,.421)
  room.shade(k,0,counter,run*1.67,1.44)
  const left=.328
  const upper=Math.min(2.42,rise*(1-(left+.09)/half))
  const edge=y=>Math.min(extent,rearWidth(y))
  const shape=new T.Shape([[left,.94],[extent,.94],[extent,rise*(1-extent/half)],[edge(upper),upper],[left,upper]].map(v=>new T.Vector2(...v)))
  const splashback=new T.ShapeGeometry(shape)
  add(splashback,black,0,0,zEnd+.055)
  for(let j=0;j<2;j++){
    const y=1.46+j*.314,span=edge(y)-left
    if(span<.16||y>upper)continue
    box(left+span/2,y,zEnd+.149,span,.029,.216,inner)
    if(j===0){
      const strip=new T.MeshStandardMaterial({color:0xffead7,emissive:0xffcc96,emissiveIntensity:1.4*s.lights[0]})
      box(left+span/2,y-.022,zEnd+.223,span,.011,.014,strip)
    }
    for(let i=0;i<Math.min(5,Math.floor(span/.155));i++){
      room.turn(left+.11+.136*i,y+.016,zEnd+.149,[[.035,0],[.038,.012],[.043,.093],[.036,.093],[.031,.015]],i%3?cream:room.olive)
    }
  }
  if(run>1.31){
    const hob=k+run*.264
    box(hob,.946,counter,.498,.012,.456,black)
    for(const sign of [-1,1])add(new T.TorusGeometry(.098,.002,6,48),inner,hob+.123*sign,.954,counter).rotation.x=Math.PI/2
  }
  const living=Math.min(1.91,.239*w),seat=Math.min(2.22,.264*w)
  room.lounge(living,-1.841,seat,living-.48,-.978,.928)
  // Small dining setting by the glazed end, clear of the stair.
  const dining=-Math.min(.219*w,2.09)
  room.shade(dining,0,-1.55,1.68,1.62)
  room.turn(dining,0,-1.55,[[.29,0],[.293,.019],[.104,.093],[.039,.287],[.053,.584],[.22,.715]],white)
  add(new T.CylinderGeometry(.509,.501,.032,72),cream,dining,.729,-1.55)
  room.bowl(dining,.747,-1.55)
  for(const sign of [-1,1]){
    const x=dining+.17*sign,z=-1.55+sign*.703
    for(const i of [-1,1])for(const j of [-1,1])rod([x+.21*i,.01,z+.193*j],[x+.157*i,.431,z+.134*j],.016,white)
    room.pad(x,.445,z,.492,.081,.454,room.bone)
    const back=new T.CylinderGeometry(.263,.244,.349,42,5,true,-1.23,2.46)
    add(back,plaster,x,.616,z).rotation.y=sign===1?0:Math.PI
    room.shade(x,0,z,.86,.81)
  }
  room.pendant(dining,1.97,-1.55,Math.min(2.89,heightAt(-1.55)*(1-Math.abs(dining)/half)-.12),s.lights[2],.72)
  const lx=living-seat*.5-.203
  add(new T.CylinderGeometry(.14,.15,.023,48),dark,lx,.012,-2.13)
  rod([lx,.01,-2.13],[lx,1.482,-2.13],.012,room.metal)
  room.pendant(lx,1.491,-2.13,0,s.lights[2],.77)
  room.shade(lx,0,-2.13,.58,.56)
  const n=Math.ceil(deck/.119)
  if(!drawBoards(s,b,{add,box,finish}))for(let i=0;i<n;i++){
    const wood=finish(['#bab3a5','#cac2b7','#bfb9a9','#c4bbaf','#b4b2aa'][Math.floor(2.5+2.49*Math.sin(i*4.37))],true)
    wood.bumpScale=.00046
    const board=box(0,-.066,(i+.5)*deck/n,b,.12,deck/n-.005,wood)
    const uv=board.geometry.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*b/2+i*.31,uv.getY(j)*.16+i*.39)
  }
  box(0,-.177,deck-.05,b,.25,.09,dark)
  for(let j=-2;j<=2;j++)box(j*b*.21,-.48,deck-.29,.17,.81,.16,dark)
  if(deck>2.05){
    const chair=new T.Shape()
    chair.moveTo(-.83,.89)
    chair.bezierCurveTo(-.49,.89,-.53,.133,-.03,.133)
    chair.bezierCurveTo(.37,.133,.46,.43,.89,.29)
    chair.lineTo(.89,.23)
    chair.bezierCurveTo(.45,.34,.38,.012,-.08,.012)
    chair.bezierCurveTo(-.62,.012,-.57,.79,-.83,.82)
    chair.closePath()
    const geo=new T.ExtrudeGeometry(chair,{depth:.646,curveSegments:34,bevelSegments:5,bevelSize:.018,bevelThickness:.02})
    for(const x of [w*.18,w*.315]){
      add(geo,cream,x+.31,.01,deck*.56).rotation.y=-Math.PI/2
      room.shade(x,-.006,deck*.56,1.19,1.91,.61)
    }
  }
  const night=s.time==='Dusk'
  const glow=new T.MeshBasicMaterial({color:0xffcf82})
  ;[[k,1.41,counter+.434],[0,4.37,-1],[lx,1.48,-1.914],[-.77,1.78,cz+.65]].forEach(([x,y,z],i)=>{
    const light=new T.PointLight(0xffb769,s.lights[i]*(night?5.1:1.93),6,1.75)
    light.position.set(x,y,z)
    root.add(light)
    if(s.lights[i]&&(i===1||i===3))add(new T.CylinderGeometry(.088,.088,.011,28),glow,x,i===1?heightAt(z)-.23:2.86,z)
  })
  slab(0,-.83,0,84,84,finish('#38462b'))
  if(night){
    const wash=new T.PointLight(0xffedd7,s.lights[2]*4,5)
    wash.position.set(1.4,2,1.6)
    root.add(wash)
  }
  const belt=[],ferns=[]
  const flax=plant('Harakeke',44,6,5)
  const sedge=plant('Carex testacea',55,5,5)
  for(const sign of [-1,1]){
    for(let j=0;j<13;j++){
      const x=sign*(b/2+2.35+.62*Math.cos(j*3.8)),z=deck+2-j*1.43
      const wave=Math.sin(j*1.49+sign)
      belt.push([x,-.79,z,1.25+.31*wave,.81+.48*wave])
      const tuft=flax.clone()
      tuft.position.set(sign*(b/2+1.45+.34*Math.cos(j*4.5)),-.76,z)
      tuft.rotation.y=j*1.74
      tuft.scale.setScalar(.88+.31*Math.cos(j*1.25))
      root.add(tuft)
      if(j%3===0)ferns.push([x+sign*.16,-.75,z,.55+.32*wave,1.21+.41*wave])
      if((sign>0||z<-9)&&j%2===0)belt.push([x+sign*3.2,-.79,z,2.97,4.3+1.76*Math.cos(j)])
      if(j%2===1&&(sign>0||z<4))belt.push([x+sign*4.4,-.79,z,1.82,1.61])
    }
    for(let j=0;j<15;j++){
      const tuft=sedge.clone()
      tuft.position.set(sign*(b*.5+.64+.18*Math.sin(j*4)),-.77,deck+.5-j*.64)
      tuft.scale.setScalar(.95+.41*Math.cos(j*5.31))
      tuft.rotation.y=j
      root.add(tuft)
    }
    ferns.push([sign*(b/2+1.9),-.76,deck*.37,sign<0?4.89:3.72,2.62],[sign*(b/2+1.37),-.78,sign<0?-d-1.41:-5.2,4.96,3.05])
  }
  for(let i=-4;i<=4;i++)belt.push([i*2.6,-.79,-d-2,3.11,4.73+1.32*Math.sin(i*8)])
  for(let i=-6;i<=6;i++){
    belt.push([i*2.27,-.81,-d-3.65,2.2,1.43+.49*Math.sin(i*3.97)])
    if(i%2===0)belt.push([i*3.07,-.83,-d-7,3.13,3.88+.84*Math.cos(4*i)])
    const sprig=flax.clone()
    sprig.position.set(i*.64,-.79,deck+.55+.31*Math.sin(i))
    sprig.rotation.y=i*2.4
    sprig.scale.setScalar(.44+.24*Math.cos(i*1.5))
    root.add(sprig)
  }
  for(let i=-5;i<=5;i++){
    const x=i*.84+.26*Math.cos(i*2.6)
    belt.push([x,-.81,deck+1.11+.36*Math.cos(i*2.36),.71,.28+.12*Math.sin(i*1.84)])
    if(i%2)ferns.push([x,-.77,deck+1.65+.46*Math.sin(i*1.6),.24,.74+.19*Math.sin(i*4)])
  }
  // Understorey beyond the deck, with a gap kept clear for the orbit.
  for(let j=0;j<12;j++){
    const x=(j-5.5)*2.8
    if(Math.abs(x)>b/2+1.8)belt.push([x,-.79,deck+14+Math.sin(j)*2,2.95,3.71+1.2*Math.cos(j*1.78)])
    if(Math.abs(x)>b/2+1.8)belt.push([x,-.79,deck+9.82,1.83,1.32])
    if(Math.abs(x)>b*.33)belt.push([x,-.79,deck+2.46,1.12,.59+.29*Math.sin(j)])
  }
  // Lower strata across the sightline, clear of both portrait cameras.
  for(let j=0;j<10;j++){
    const x=(j-4.5)*1.16
    belt.push([x,-.79,deck+3.37+.29*Math.sin(j*5),1.09,.64+.18*Math.cos(j*3.71)])
    if(j%2)ferns.push([x,-.78,deck+3.62,.17,.88])
    belt.push([half+10,-.79,deck+3-j*1.62,2.36,1.5+.36*Math.sin(j*3.35)])
  }
  const understory=[]
  for(const side of [-1,1]){
    const edge=side*(b/2+1)
    for(let i=0;i<4;i++){
      const z=deck+.21-i*1.61
      understory.push([edge+.17*Math.sin(i*3.81),-.77,z,1.23,1.72+.49*Math.cos(i*2.37)])
    }
    if(side<0)continue
    // Offset the outer trunks and overlap the middle distance in elevation.
    belt.push([side*(half+3.03),-.78,-d*.78,3.04,6.72],
              [side*(half+6.1),-.78,-d*.63,3.37,5.24])
    ferns.push([side*(b/2+1.163),-.75,deck+.031,side<0?2.51:2.21,1.768])
    understory.push([side*(half-.413),-.78,deck+1.68,1.41,1.96])
  }
  belt.push([half+2.12,-.78,deck+1.41,3.41,5.36])
  for(let i=-3;i<=3;i++)belt.push([2.92*i,-.79,deck+20.4,2.9,2.79+Math.sin(i*4)])
  planting(root,s,()=>{
    kawakawa(add,understory)
    woodland(add,belt)
    treeFerns(add,ferns)
  })
  return {positions(label,aspect){
    const phone=aspect<1
    if(label==='Plan')return [[0,Math.max(d+deck,w/aspect)*1.19,(deck-d)/2+.01],[0,0,(deck-d)/2],54]
    if(label==='Outlook')return [[-.115,1.32,-2.815],[.64,1.1,-.05],phone?81:68]
    if(label==='Living')return [[-.675,1.24,-.149],[living-.45,.63,-1.585],phone?89:64]
    if(label==='Inside')return [[.073,1.32,-.135],[-.105,1.13,cz],phone?86:81]
    if(label==='Kitchen')return [[.554,1.395,cz+.601],[k,1.118,counter],phone?76:64]
    if(label==='Grove')return [[-half-3.4,4.7,Math.max(deck+4.55,9.52)+(phone?5.26:0)],[0,h*.44,0],phone?62:51]
    if(label==='Profile')return [[-Math.max(16,1.04*(d+deck)/aspect),7.2,-2.1],[0,h*.35,-d*.24],46]
    const distance=Math.max(h*1.7,w*.94/aspect+2.44)
    if(phone)return [[-.92,2.49,distance+.5],[0,h*.42,.32],53]
    return [[-3.25,2.02,distance],[0,h*.46,.42],43]
  }}
}

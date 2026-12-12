import * as T from 'three'
import {glazing} from '../../../shared/garden/surface.mjs'
import {plant} from '../../../shared/garden/plants.mjs'
import {woodland} from '../../../shared/garden/woodland.mjs'
import {treeFerns} from '../../../shared/garden/fern.mjs'

export function drawTent(s,{root,add,rod,box,finish,round,slab,frame,white,stone,shell,oak,fabric,g}){
  const {width:w,length:d,height:h,projection:p,deck}=s
  const {front:f,back,deckWidth:b,loftDepth:l,loftWidth:q,heightAt}=g
  const half=w/2
  const dark=finish('#181f23'),cream=finish('#fffdf5')
  const panel=new T.MeshStandardMaterial({color:s.roof==='FlaxPod'?0x252e34:0xafbec0,metalness:.51,roughness:.38,side:T.DoubleSide})
  const plaster=new T.MeshStandardMaterial({color:0xfffcf6,side:T.DoubleSide,roughness:.89})
  function surface(faces,m){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(faces.flat(2),3))
    geo.computeVertexNormals()
    return add(geo,m)
  }
  function triangle(y){
    return new T.ShapeGeometry(new T.Shape([[-half,0],[half,0],[0,y]].map(v=>new T.Vector2(...v))))
  }
  slab(0,-.06,-d/2,w,d,oak)
  add(triangle(back),shell,0,0,-d).material.side=T.DoubleSide
  for(const sign of [-1,1]){
    const e=half*sign
    if(sign<0||!s.cut){
      const outside=g.faces.map(face=>face.map(([x,y,z])=>[x*sign,y,z]))
      surface(outside,panel)
      surface(outside,plaster).position.y=-.114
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
  round(0,3.16,-1.11,bed,.31,1.94,fabric)
  for(const sign of [-1,1]){
    round(sign*bed*.24,3.42,-.49,bed*.43,.21,.46,cream).rotation.y=.08*sign
    round(sign*bed*.23,3.46,-.3,bed*.31,.29,.15,dark).rotation.z=.23*sign
  }
  // Rolled white stair and wall ribbon. The last tread meets the loft edge.
  const r=.7,cz=-l-r,x0=-.36
  const at=(t,y,radius=r)=>[x0+radius*Math.sin(t),y,cz+radius*Math.cos(t)]
  rod([x0,0,cz],[x0,3,cz],.065,cream)
  const ribbon=[]
  for(let j=0;j<96;j++){
    const a=j*Math.PI/48,b=a+Math.PI/48,y=j/32
    const A=at(a,y),B=at(b,y+1/32),C=at(a,y+.78),D=at(b,y+.78+1/32)
    ribbon.push([A,B,D],[A,D,C])
    if(j%6===0)box(...at(a,y+.06,r/2),.28,.074,r,white).rotation.y=a
  }
  surface(ribbon,plaster)
  const zEnd=-d*.58
  add(triangle(heightAt(zEnd)),white,0,0,zEnd)
  box(.58,1.02,zEnd+.04,.82,2.04,.077,oak)
  rod([.28,.91,zEnd+.09],[.28,1.23,zEnd+.09],.015,dark)
  const living=Math.min(1.81,.219*w)
  const seat=Math.min(2,.244*w)
  round(living,.24,-1.59,seat,.37,.91,fabric)
  round(living,.56,-1.99,seat,.74,.21,fabric)
  for(const j of [-1,0,1]){
    round(living+j*seat/3,.454,-1.54,seat/3-.012,.19,.77,fabric)
    round(living+j*seat/3,.74,-1.78,seat*.28,.45,.19,j===1?oak:cream).rotation.x=-.18
  }
  add(new T.CylinderGeometry(.47,.49,.055,48),stone,living-.41,.39,-.62)
  add(new T.CylinderGeometry(.18,.32,.36,48),oak,living-.41,.18,-.62)
  const k=-.19*w
  box(k,.44,-1.78,.68,.88,1.81,oak)
  box(k,.91,-1.78,.74,.063,1.86,stone)
  for(const z of [-1.23,-2.13]){
    rod([k+.7,0,z],[k+.7,.61,z],.034,frame)
    add(new T.CylinderGeometry(.21,.21,.074,36),oak,k+.7,.64,z)
  }
  for(let j=0;j<4;j++){
    const x=living-.52+j*.045
    box(x,.45+j*.054,-.62,.29,.051,.22,j%2?dark:cream).rotation.y=j*.16
  }
  const n=Math.ceil(deck/.119)
  for(let i=0;i<n;i++)slab(0,-.066,(i+.5)*deck/n,b,deck/n-.004,finish(['#c2b6a6','#c8beac','#b6ac9c'][i%3],true))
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
    for(const x of [w*.18,w*.315])add(geo,cream,x+.31,.01,deck*.56).rotation.y=-Math.PI/2
  }
  const night=s.time==='Dusk'
  const glow=new T.MeshBasicMaterial({color:0xffcf82})
  ;[[k,2.28,-1.65],[0,4.01,-1],[1.2,2.17,-1.27],[-.77,1.78,cz+.65]].forEach(([x,y,z],i)=>{
    const light=new T.PointLight(0xffb769,s.lights[i]*(night?6:2.6),6,1.75)
    light.position.set(x,y,z)
    root.add(light)
    if(s.lights[i])add(new T.CylinderGeometry(.088,.088,.011,28),glow,x,i===1?heightAt(z)-.23:2.86,z)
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
      tuft.position.set(sign*(b/2+1+.52*Math.cos(j*4.5)),-.76,z)
      tuft.rotation.y=j*1.74
      tuft.scale.setScalar(.88+.31*Math.cos(j*1.25))
      root.add(tuft)
      if(j%3===0)ferns.push([x+sign*.16,-.75,z,.55+.32*wave,1.21+.41*wave])
      if((sign>0||z<-9)&&j%2===0)belt.push([x+sign*3.2,-.79,z,2.97,4.3+1.76*Math.cos(j)])
      if(j%2===1&&(sign>0||z<4))belt.push([x+sign*4.4,-.79,z,1.82,1.61])
    }
    for(let j=0;j<15;j++){
      const tuft=sedge.clone()
      tuft.position.set(sign*(b*.5+.36+.24*Math.sin(j*4)),-.77,deck+.5-j*.64)
      tuft.scale.setScalar(.95+.41*Math.cos(j*5.31))
      tuft.rotation.y=j
      root.add(tuft)
    }
    ferns.push([sign*(b/2+1.9),-.76,deck*.37,sign<0?4.89:3.72,2.62],[sign*(b/2+1.37),-.78,-5.2,4.96,3.05])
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
  woodland(add,belt)
  treeFerns(add,ferns)
  return {positions(label,aspect){
    const phone=aspect<1
    if(label==='Plan')return [[0,Math.max(d+deck,w/aspect)*1.19,(deck-d)/2+.01],[0,0,(deck-d)/2],54]
    if(label==='Living')return [[-.17,1.5,-.16],[living,.85,-1.58],phone?83:67]
    if(label==='Inside')return [[.83,1.42,-.25],[-.39,1.74,cz],68]
    if(label==='Kitchen')return [[.47,1.52,-.31],[k,1.09,-1.83],69]
    if(label==='Grove')return [[-half-3.4,4.7,Math.max(deck+4.55,9.52)+(phone?5.26:0)],[0,h*.44,0],phone?62:51]
    if(label==='Profile')return [[-Math.max(18,1.1*(d+deck)/aspect),4.42,-2],[0,h*.39,-d*.23],50]
    const distance=Math.max(h*1.7,w*.94/aspect+2.44)
    if(phone)return [[-.92,2.49,distance+.5],[0,h*.42,.32],53]
    return [[-3.25,2.02,distance],[0,h*.46,.42],43]
  }}
}

import {shadeKitchen} from './coastal-shade.mjs'
import {bentwoodStool} from './bentwood.mjs?v=craft3'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js'
import {random} from '../../../shared/garden/random.mjs'
import {stoneCut} from '../../../shared/design/nz-finishes.mjs'

const {PI,cos,sin}=Math
let ltc=false
// Soft indoor radiance for the reflective parts: high window ribbons,
// dark frames, a warm floor and a slot of ceiling light. Three prefilters it
// for the different roughnesses. It never replaces the exterior background.
let probe
function roomProbe(){
  if(probe)return probe
  const n=512,m=n/2,px=new Uint16Array(n*m*4)
  for(let v=0;v<m;v++)for(let u=0;u<n;u++){
    const a=(u/n-.5)*2*PI,b=(v/m-.5)*PI
    const x=cos(a)*cos(b),y=sin(b),z=sin(a)*cos(b)
    const h=y/Math.max(.001,z),w=x/Math.max(.001,z)
    let rgb=[.19,.153,.119]
    if(y<-.22)rgb=[.23,.165,.102]
    if(y>.33)rgb=[.45,.387,.33]
    if(z>0&&w>-.54&&w<1.45&&h>-.21&&h<.36){
      const pane=Math.abs((w+.54)*2.5%1-.5)
      rgb=pane>.478?[.02,.02,.02]:h<0?[.53,.58,.37]:[3.85,4.32,4.64]
    }else if(y>.2&&Math.abs(x-.21)<.028)rgb=[2.6,1.85,1.1]
    else if(z<0&&Math.abs(y-.09)<.015)rgb=[2.8,1.74,.9]
    else if(z<0&&y<.32&&Math.abs(x)<.42)rgb=[.036,.029,.02]
    if(x<-.79&&y<.5&&y>-.37)rgb=[.73,.72,.67]
    for(let i=0;i<4;i++)px[4*(u+v*n)+i]=T.DataUtils.toHalfFloat(rgb[i]??1)
  }
  probe=new T.DataTexture(px,n,m,T.RGBAFormat,T.HalfFloatType)
  probe.mapping=T.EquirectangularReflectionMapping
  probe.minFilter=probe.magFilter=T.LinearFilter
  probe.needsUpdate=true
  return probe
}

export function coastalKitchen(s,{root,room,add,rod,x,z,finishes}){
  if(!ltc){RectAreaLightUniformsLib.init();ltc=true}
  const first=root.children.length
  const {veneer,slab,pitch,stonePitch}=finishes
  const {height:h,length:d,lights}=s,wall=-d,top=.92
  const sheet=stoneCut(s.stone)
  const skin=sheet?.thickness??.042,underside=top-skin
  const day=s.time==='Daylight',gold=s.time==='Golden hour',rand=random(784)
  const standard=(color,roughness=.64,metalness=0,extra={})=>
    new T.MeshStandardMaterial({color,roughness,metalness,...extra})
  const warm=standard(0xcbc0ae,.87),ink=standard(0x241f1c),recess=standard(0x120e0c)
  const env={envMap:roomProbe(),envMapIntensity:day?1.3:gold?.94:.34+.37*lights[0]}
  const bronze=standard(0xc5a16a,.285,.89,{...env,envMapIntensity:env.envMapIntensity*.68}),smoke=standard(0x45372f,.354,.88,{...env,envMapIntensity:env.envMapIntensity*.53})
  const steel=standard(0xbab7b2,.26,.89,env)
  const enamel=new T.MeshPhysicalMaterial({color:0x0e1011,metalness:.42,roughness:.21,clearcoat:1,clearcoatRoughness:.085,...env,envMapIntensity:env.envMapIntensity*.43})
  Object.assign(room.metal,env,{roughness:.21,metalness:.94})
  Object.assign(slab,env,{envMapIntensity:env.envMapIntensity*.48})
  const silk=standard(0xffefcf,.48,0,{emissive:0xffcf93,emissiveIntensity:lights[0]*2.6})
  const strip=standard(0xd5b583,.38,0,{emissive:0xffcd8c,emissiveIntensity:lights[1]*2.5})
  function area(colour,intensity,w,b,X,Y,Z,tx,ty,tz){
    const light=new T.RectAreaLight(colour,intensity,w,b)
    light.position.set(X,Y,Z);light.lookAt(tx,ty,tz);root.add(light)
  }
  // Large diffuse key at the glazing; a continuous under-cabinet task light
  // rather than a point that leaks through the cabinet door above it.
  area(day?0xf4f8ff:gold?0xffce98:0x9fbfff,day?8.2:gold?6.5:.56,4.9,2.64,2.65,1.54,-.16,2.65,1.54,-d)
  area(0xffdab0,lights[1]*15,2.93,.054,x,1.59,wall+.415,x,.96,wall+.16)
  if(s.pendant==='Linear'){
    area(0xffdfb5,lights[0]*17,1.96,.047,x,1.954,z,x,.91,z)
    panel(x,1.991,z,2.046,.064,.064,bronze,.009)
    panel(x,1.959,z,2.014,.006,.049,silk,.002)
    // An inset shadow line separates the extruded brass rail from the light tray.
    panel(x,1.968,z+.032,2.022,.003,.0016,smoke,.0006)
    for(const side of [-1,1]){
      const X=x+side*.764
      rod([X,2.02,z],[X,h-.142,z],.0024,ink)
      lathe(X,2.02,z,[[.011,0],[.011,.008],[.008,.01],[.008,.032],[.006,.036],[.003,.037]],bronze)
      rod([X,h-.18,z],[X,h-.122,z],.027,smoke)
    }
  }

  // Dominant-axis UVs measured in metres. Adjacent drawers come from the
  // same sheet, so the cut continues across each horizontal shadow line.
  function panel(X,Y,Z,w,b,l,mat,r=.003){
    const g=new RoundedBoxGeometry(w,b,l,2,r)
    if(mat===veneer||mat===slab){
      const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv
      const wood=mat===veneer,scale=wood?pitch:stonePitch
      for(let i=0;i<p.count;i++){
        const side=Math.abs(n.getX(i))>.65,horizontal=Math.abs(n.getY(i))>.65
        const u=side?p.getZ(i)+(Z<z-.85?Z+d:Z-z):p.getX(i)+X-x
        const v=horizontal?p.getZ(i)+(Z<z-.85?Z+d:Z-z):p.getY(i)+Y
        if(!wood&&sheet){
          // Each return and the splashback take a separate, centred cut.
          const u=side?p.getZ(i):p.getX(i)
          const v=horizontal&&!side?p.getZ(i):p.getY(i)
          uv.setXY(i,.5+u/sheet.length,.5+v/sheet.width)
        }else uv.setXY(i,(wood?.27:.103)+u/scale,(wood?.09:.036)+v/scale)
      }
    }
    return add(g,mat,X,Y,Z)
  }
  function disk(X,Y,Z,r,b,mat){
    return add(new T.CylinderGeometry(r,r,b,48),mat,X,Y,Z)
  }
  function lathe(X,Y,Z,points,mat){
    const shape=new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),64)
    return add(shape,mat,X,Y,Z)
  }
  // A continuous plaster lining behind the kitchen, rather than exposed
  // external charred weatherboards. Keep the entry and hearth clear.
  panel(0,h/2,wall+.089,s.width-.15,h,.043,warm)
  panel(0,.05,wall+.117,s.width-.16,.099,.018,ink)
  const cap=Math.min(2.51,h-.278)
  if(!s.cut){
    const soffit=h-.162-cap
    panel(x,cap+soffit/2,wall+.392,5.51,soffit,.623,warm)
    panel(x,cap+.012,wall+.704,5.495,.021,.015,ink)
  }
  panel(x,(1.63+cap)/2,wall+.3,3,cap-1.63,.35,recess)
  panel(x,.059,wall+.392,5.42,.118,.43,ink)
  panel(x,.489,wall+.395,3,.755,.53,recess)
  if(sheet)panel(x,(underside+.878)/2,wall+.405,2.998,underside-.878,.58,smoke)
  panel(x,top-skin/2,wall+.409,3,skin,.607,slab)
  const splash=sheet?.thickness??.03
  panel(x,1.267,wall+.1105+splash/2,3,.698,splash,slab)
  // Recess the splashback behind the edge of the wall units and benchtop.
  panel(x,1.612,wall+.315,2.998,.028,.371,smoke)
  panel(x,1.595,wall+.424,2.925,.01,.03,strip)
  for(let i=0;i<5;i++){
    const X=x+(i-2)*.6
    for(const [bottom,upper] of [[.112,.416],[.439,.698],[.72,.854]]){
      panel(X,(bottom+upper)*.5,wall+.676,.596,upper-bottom,.028,veneer)
    }
    panel(X,(1.625+cap)*.5,wall+.491,.596,cap-1.625,.026,veneer)
  }
  for(const side of [-1,1]){
    const X=x+side*2.112
    panel(X,cap*.5,wall+.413,1.218,cap,.55,ink)
    for(const offset of [-.307,.307]){
      const col=X+offset,oven=side===1&&offset<0
      if(oven){
        panel(col,.386,wall+.702,.607,.546,.028,veneer)
        panel(col,(1.711+cap)*.5,wall+.702,.607,cap-1.711,.028,veneer)
        for(const [y,b] of [[.959,.592],[1.486,.451]]){
          panel(col,y,wall+.703,.598,b-.005,.036,enamel,.006)
          panel(col,y-.05,wall+.722,.507,b-.196,.003,standard(0x0b0e10,.25,.38,{...env,envMapIntensity:env.envMapIntensity*.126}))
          panel(col,y+b/2-.054,wall+.724,.596,.098,.009,smoke)
          for(const sign of [-1,1]){
            const X=col+sign*.207
            rod([X,y+b/2-.128,wall+.72],[X,y+b/2-.128,wall+.766],.009,steel)
            const centre=y+b/2-.052
            lathe(X,centre,wall+.728,[[.026,0],[.026,.003],[.022,.005],[.022,.021],[.021,.023],[.017,.023],[.016,.022],[0,.022]],smoke).rotation.x=PI/2
            panel(X,centre+.011,wall+.751,.002,.011,.002,steel,.0006)
          }
          rod([col-.243,y+b/2-.128,wall+.764],[col+.243,y+b/2-.128,wall+.764],.011,steel)
          panel(col,y+b/2-.052,wall+.729,.118,.031,.003,enamel)
        }
      }else{
        panel(col,(cap+.112)*.5,wall+.702,.606,cap-.112,.028,veneer)
        const a=col-(offset<0?-1:1)*.258
        panel(a,1.08,wall+.742,.012,.632,.021,bronze)
        for(const y of [.8,1.36])panel(a,y,wall+.723,.011,.017,.032,bronze)
      }
    }
    panel(x+side*1.512,cap*.5,wall+.409,.023,cap,.612,veneer)
    panel(x+side*2.734,cap*.5,wall+.409,.022,cap,.607,veneer)
  }
  panel(x,.924,wall+.434,.815,.009,.473,enamel)
  for(const i of [-1,1])for(const j of [-1,1]){
    add(new T.TorusGeometry(.093,.00075,5,48),steel,x+.192*i,.929,wall+.434+.108*j).rotation.x=PI/2
  }
  // Aligned reveal, recessed knees, full-height end returns, real bowl void.
  panel(x,.048,z-.14,2.87,.096,.589,recess)
  panel(x,.398,z-.14,2.96,.615,.66,ink)
  for(let i=0;i<6;i++){
    const X=x+(i-2.5)*.485
    panel(X,.478,z+.198,.481,.757,.026,veneer)
    for(let j=0;j<3;j++)panel(X,.225+j*.252,z-.475,.481,.234,.024,veneer)
  }
  const end=sheet?.thickness??.044
  for(const side of [-1,1]){
    panel(x+side*(1.525-end/2),underside/2,z,end,underside,1.015,slab,.003)
    // Recess the support rails behind the drawer fronts, clear of the sink.
    if(sheet)panel(x,underside-.013,z-.14+side*.324,2.954,.026,.024,smoke)
  }
  room.shade(x,0,z-.064,5.14,2.29,.68)
  room.shade(x,0,wall+.629,8.74,1.38,.72)
  const cut=.214
  const outline=new T.Shape()
  outline.moveTo(-1.525,-.51);outline.lineTo(1.525,-.51)
  outline.lineTo(1.525,.51);outline.lineTo(-1.525,.51);outline.closePath()
  const hole=new T.Path(),a=cut-.271,b=cut+.271
  hole.moveTo(a+.032,-.125);hole.lineTo(b-.032,-.125)
  hole.quadraticCurveTo(b,-.125,b,-.093);hole.lineTo(b,.253)
  hole.quadraticCurveTo(b,.285,b-.032,.285);hole.lineTo(a+.032,.285)
  hole.quadraticCurveTo(a,.285,a,.253);hole.lineTo(a,-.093)
  hole.quadraticCurveTo(a,-.125,a+.032,-.125);hole.closePath()
  outline.holes.push(hole)
  // The two bevels add 4 mm to the extrusion. Keep the finished worktop
  // and all tap, vessel and appliance contacts at the original 920 mm.
  const counter=new T.ExtrudeGeometry(outline,{depth:skin-.004,bevelThickness:.002,bevelSize:.002,bevelSegments:3})
  const {uv,position,normal}=counter.attributes
  for(let i=0;i<uv.count;i++){
    if(sheet){
      // Roll the grain inwards along the sink cut and the polished edge.
      const fall=skin-.002-position.getZ(i)
      const u=position.getX(i)-fall*normal.getX(i)
      const v=position.getY(i)-fall*normal.getY(i)
      uv.setXY(i,.5+u/sheet.length,.5+v/sheet.width)
    }else uv.setXY(i,.103+uv.getX(i)/stonePitch,.036+uv.getY(i)/stonePitch)
  }
  add(counter,slab,x,underside+.002,z).rotation.x=-PI/2
  // Inset the steel walls and drainer below the opening without a solid
  // carcass intersecting the bowl.
  const basinX=x+cut,basinZ=z-.08
  panel(basinX,.735,basinZ,.555,.016,.421,steel)
  const bowlDepth=underside-.7365,bowlY=underside-bowlDepth/2
  for(const i of [-1,1]){
    panel(basinX+.272*i,bowlY,basinZ,.01,bowlDepth,.415,steel)
    panel(basinX,bowlY,basinZ+.205*i,.542,bowlDepth,.011,steel)
  }
  disk(basinX,.745,basinZ,.045,.004,ink)
  lathe(basinX,.748,basinZ,[[.033,0],[.033,.002],[.031,.004],[.025,.004],[.023,.002],[0,.002]],steel)
  const tapX=x+cut-.336
  room.tap(tapX,top,basinZ)
  if(s.mixer==='Concept'){
    disk(tapX,top+.006,basinZ,.029,.012,bronze)
    disk(tapX,top+.069,basinZ,.021,.12,bronze)
    disk(tapX+.203,top+.196,basinZ,.016,.037,bronze)
  }
  // Turned clay, a generous rolled rim, and individual irregular olive
  // sprays. Each folded blade catches the window in a different direction.
  const pottery=standard(0xa78b6e,.69,0,{bumpMap:room.fabric.map,bumpScale:.00012}),graphite=standard(0x403b36,.48)
  const potX=x-.921,potZ=z-.083
  room.shade(potX,top,potZ,.56,.46,.67)
  room.turn(potX,top,potZ,[[.084,0],[.099,.006],[.099,.016],[.13,.047],[.157,.137],[.147,.212],[.077,.277],[.057,.297],[.056,.342],[.048,.343],[.047,.309]],pottery)
  disk(potX,top+.307,potZ,.049,.008,ink)
  const leaves=[],cols=[],idx=[]
  const olives=[0x657545,0x455135,0x748151,0x8f9666,0x415536]
  const twig=standard(0x544630,.9)
  function leaf(p,theta,length,tilt){
    const base=leaves.length/3,tint=new T.Color(olives[Math.floor(rand()*olives.length)])
    for(let i=0;i<=5;i++){
      const t=i/5,curve=sin(PI*t),width=.12*length*curve**.8
      for(let side=-1;side<=1;side++){
        leaves.push(p.x+t*length*cos(theta)+side*width*sin(theta),
          p.y+length*(t*tilt+.194*curve)+Math.abs(side)*width*.54,
          p.z+t*length*sin(theta)-side*width*cos(theta))
        cols.push(...tint.clone().multiplyScalar((.45+.66*t)*(1+.2*side)).toArray())
      }
      if(i)for(const j of [0,1]){
        const k=base+i*3+j
        idx.push(k-3,k-2,k,k,k-2,k+1)
      }
    }
  }
  function spray(p,q,u,r,steps){
    const c=new T.QuadraticBezierCurve3(p,q,u)
    add(new T.TubeGeometry(c,8,r,5),twig)
    for(let i=0;i<steps;i++){
      const t=.28+.72*i/steps
      const stem=c.getPoint(t),angle=rand()*PI*2
      for(const side of [0,1])leaf(stem,angle+PI*side,.054+.061*rand(),rand()*1.25-.6)
    }
    return c
  }
  for(let i=0;i<6;i++){
    const theta=i*2.4,r=.23+.22*rand()
    const p=new T.Vector3(potX,top+.302,potZ)
    const end=new T.Vector3(potX+r*cos(theta),top+.63+.23*rand(),potZ+r*.66*sin(theta))
    const mid=new T.Vector3(potX+.021*cos(theta),top+.589,potZ+.023*sin(theta))
    const main=spray(p,mid,end,.0025,5)
    for(let k=0;k<4;k++){
      const j=theta+(k%2?1.34:-1.32),base=main.getPoint(.26+.15*k)
      const tip=base.clone().add(new T.Vector3(.14*cos(j),.05+.18*rand(),.14*sin(j)))
      spray(base,base.clone().lerp(tip,.48).add(new T.Vector3(0,.054,0)),tip,.0012,5)
    }
  }
  const foliage=new T.BufferGeometry()
  foliage.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
  foliage.setAttribute('color',new T.Float32BufferAttribute(cols,3))
  foliage.setIndex(idx);foliage.computeVertexNormals()
  add(foliage,standard(0xffffff,.51,0,{side:T.DoubleSide,vertexColors:true}))
  // The serving dish is intentionally empty; no geometric fruit stand-ins.
  room.shade(x+1.011,top,z+.113,.571,.53,.54)
  room.turn(x+1.011,top,z+.113,[[.08,0],[.09,.004],[.09,.014],[.147,.027],[.228,.094],[.225,.097],[.145,.039],[.078,.022],[0,.02]],graphite)
  // Small grouped ceramics and leaning boards break up the back counter.
  for(let i=0;i<2;i++){
    const board=panel(x-1.19+i*.198,1.136-i*.056,wall+.242+i*.056,.261,.44-i*.112,.025,veneer,.012)
    board.rotation.x=-.23
    board.rotation.z=.045-i*.12
  }
  for(let i=0;i<3;i++){
    const X=x+.789+i*.164,Z=wall+.37+(i%2)*.12,H=.17+rand()*.13
    room.shade(X,top,Z,.37,.36,.52)
    lathe(X,top,Z,[[.057,0],[.068,.004],[.072,.02],[.072,H-.017],[.064,H],[.05,H],[.046,H-.025]],i===0?warm:pottery)
    disk(X,top+H+.004,Z,.065,.015,veneer)
    disk(X,top+H+.017,Z,.013,.012,bronze)
  }

  // Bentwood stools: tapered, splayed legs, stretchers, turned seat base
  // and steam-bent wraparound back with a soft wool seat.
  const seatFabric=room.fabric.clone()
  seatFabric.color.set(s.fabric==="Ivory wool"?0xc8b495:0x7f9177)
  for(let i=-1;i<=1;i++){
    const X=x+i*.792,Z=z+.682+(i===0?.075:0)
    bentwoodStool({root,room,add,rod,smoke,bronze,veneer,pitch,seatFabric},X,Z,i===0?.073:i*.17)
  }
  shadeKitchen(root.children.slice(first),{x,z,d,h,finishes})
}

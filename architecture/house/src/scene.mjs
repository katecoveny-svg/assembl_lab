import * as T from 'three'
import {plant} from '../../../shared/garden/plants.mjs'
import {glazing} from '../../../shared/garden/surface.mjs'
import {geometry,tent} from './model.mjs'

export const views=['Exterior','Living','Kitchen','Inside','Plan']
export function createHouse(){
  const vegetation=new Map()
  return function draw(s,{scene,root,add,finish,box,rod,sun,sky,ambient}){
    const {width:w,height:h,length:d,deck,lights}=s
    const g=geometry(s),a=tent(s),half=w/2
    const day=s.time==='Daylight',evening=s.time==='Golden hour'
    sun.intensity=day?3.7:evening?2.4:.08
    sun.position.set(day?-5:7,day?9:3,8)
    sun.color.set(day?0xfff5eb:0xffc188)
    ambient.intensity=day?1.28:evening?.78:.23
    scene.fog.color.set(day?0xb8dded:evening?0xf1c4ab:0x394a66)
    sky.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',
        'gl_FragColor.rgb *= '+(day?'vec3(1.)':evening?'vec3(1.,.62,.43)':'vec3(.056,.088,.18)')+';\n#include <colorspace_fragment>')
    }
    sky.material.customProgramCacheKey=()=>s.time
    sky.material.needsUpdate=true
    const shell=finish({'Silvered timber':'#b8b7ac','Charred timber':'#30383b','Cedar':'#bd946b'}[s.cladding],true)
    const roof=finish(s.roof==='FlaxPod'?'#313739':'#ced3d2'),white=finish('#f9f7ef')
    const frame=finish(s.frame==='Graphite'?'#293338':'#e6e4da')
    const oak=finish(s.timber==='Oak'?'#d1b48f':'#885d45',true)
    for(const wood of [shell,oak]){
      wood.bumpScale=.00045
      wood.map.repeat.set(2,2)
    }
    const stone=finish({Travertine:'#e1d3be',Basalt:'#555e61',Marble:'#f3f2ec'}[s.stone])
    const fabric=finish(s.fabric==='Ivory wool'?'#eee9dd':'#849690')
    const charcoal=finish('#22262a'),brass=finish('#c1a370')
    function slab(x,y,z,b,l,m){box(x,y,z,b,.12,l,m)}
    function round(x,y,z,b,t,l,m){
      const geo=new T.BoxGeometry(b,t,l,18,10,16),p=geo.attributes.position
      const r=Math.min(.082,b*.35,t*.35,l*.35)
      const edge=new T.Vector3(b/2-r,t/2-r,l/2-r),low=edge.clone().negate()
      for(let i=0;i<p.count;i++){
        const v=new T.Vector3().fromBufferAttribute(p,i)
        const q=v.clone().clamp(low,edge)
        v.sub(q).setLength(r).add(q)
        p.setXYZ(i,v.x,v.y,v.z)
      }
      geo.computeVertexNormals()
      return add(geo,m,x,y,z)
    }
    // The glazing and perimeter are measured on centre lines.
    slab(0,-.06,-d/2,w,d,oak)
    const boards=Math.ceil(deck/.135)
    for(let j=0;j<boards;j++)slab(0,-.066,(j+.5)*deck/boards,g.deckWidth,deck/boards-.004,
      finish(['#c1b9a8','#d5cabc','#c9c1b3','#cdc6b9'][j%4],true))
    for(let j=0;j<3;j++)slab(0,-.12-j*.105,deck+.16+.32*j,w*.57,.32,shell)
    const glass=glazing(w,h)
    glass.position.z=.008
    glass.material.fragmentShader=glass.material.fragmentShader.replace(',.46)',',.23)')
    const plinth=finish('#444745')
    box(0,-.231,(deck-d)/2,w-.16,.224,d+deck-.1,plinth)
    // Long planters at the entrance frame the approach and separate the steps.
    for(const sign of [-1,1]){
      const b=g.deckWidth*.192
      const x=sign*(g.deckWidth*.5-b*.5)
      box(x,-.18,deck+.51,b,.58,1,finish('#adada7'))
      box(x,.121,deck+.51,b-.09,.02,.9,finish('#48473a'))
      for(let k=0;k<6;k++){
        const type=k%2?'Marlborough rock daisy':k===2?'Harakeke':'Carex testacea'
        if(!vegetation.has(type))vegetation.set(type,plant(type,8,7,12))
        const m=vegetation.get(type).clone()
        m.userData.retain=true
        m.rotation.y=k*1.91
        m.scale.multiplyScalar(k===2?.58:.84)
        m.position.set(x+b*(k/6-.41),.122,deck+.53+.21*Math.sin(8*k))
        root.add(m)
      }
    }
    if(a){
      const triangular=new T.Shape([new T.Vector2(-half,0),new T.Vector2(half,0),new T.Vector2(0,h)])
      add(new T.ShapeGeometry(triangular),shell,0,0,-d)
      shell.side=T.DoubleSide
      glass.geometry.dispose()
      glass.geometry=new T.ShapeGeometry(triangular)
      glass.position.y=0
      for(const side of [-1,1]){
        const tilt=-side*Math.atan2(h,half)
        if(!s.cut||side<0){
          box(side*w/4,h/2,-d/2,g.span,.145,g.run,roof).rotation.z=tilt
          const n=Math.ceil(g.run/.39)
          for(let i=0;i<=n;i++)box(side*(w/4+.082*Math.sin(Math.abs(tilt))),h/2+.082*Math.cos(tilt),.75-i*g.run/n,g.span,.045,.038,frame).rotation.z=tilt
          for(const z of [.73,0,-d/2,-d])box(side*(w/4-.09),h/2-.08,z,g.span,.17,.14,oak).rotation.z=tilt
        }
      }
      slab(0,2.94,-d*.82,w*(1-3/h),d*.36,oak)
      const r=Math.min(.85,w*(1-3/h)*.24),z=-d*.64+r
      rod([0,0,z],[0,3.9,z],.063,white)
      const rail=[]
      for(let i=0;i<18;i++){
        const t=i*Math.PI*2/17-Math.PI/2,x=r*Math.cos(t),b=r*Math.sin(t)
        const y=(i+1)/6
        box(x/2,y-.026,z+b/2,r,.052,.29,white).rotation.y=-t
        rod([x,y,z+b],[x,y+.89,z+b],.014,white)
        rail.push(new T.Vector3(x,y+.89,z+b))
      }
      add(new T.TubeGeometry(new T.CatmullRomCurve3(rail),100,.031,12),white)
      box(0,3,0,w*(1-3/h),.094,.105,frame)
    }else{
      box(0,h/2,-d,w,h,.12,shell)
      for(const side of [-1,1]){
        box(side*half,h/2,-d/2,.125,h,d,shell)
        for(let i=0;i<d/.108;i++)box(side*(half+.072),h/2,-.054-i*.108,.039,h,.054,shell)
      }
      if(!s.cut){
        box(0,h+.115,-d/2,g.span,.23,g.run,roof)
        slab(0,h-.06,-d/2,g.span-.05,g.run-.05,oak)
        for(let i=0;i<g.span/.38;i++)box(i*.38-g.span/2,h+.238,-d/2,.024,.032,g.run,roof)
        for(let i=0;i<g.span/.16;i++)box(i*.16-g.span/2,h-.13,-d/2,.034,.055,g.run,oak)
      }
      for(let i=0;i<13;i++)box(half-1.54+i*.125,h/2,.2,.055,h,.18,shell).rotation.y=.32
    }
    if(deck>=2.35){
      for(const x of [-1.02,1.02]){
        const z=deck*.56
        for(const side of [-1,1])for(const k of [-1,1]){
          rod([x+side*.38,.014,z+k*.33],[x+side*.33,.41,z+k*.28],.023,frame)
        }
        round(x,.36,z,.88,.17,.79,white)
        round(x,.61,z-.33,.88,.59,.16,white).rotation.x=-.21
        for(const k of [-1,1])round(x+k*.41,.49,z,.098,.31,.74,white)
        round(x,.638,z-.19,.49,.37,.152,fabric).rotation.x=-.32
      }
      add(new T.CylinderGeometry(.29,.29,.05,48),stone,0,.44,deck*.56)
      add(new T.CylinderGeometry(.095,.19,.41,48),white,0,.207,deck*.56)
    }
    if(!s.cut)root.add(glass)
    else {glass.geometry.dispose();glass.dispose()}
    for(let i=-4;i<=4;i++){
      const y=a?h*(1-Math.abs(i)/5):h
      box(i*w/10,y/2,0,.044,y,.088,frame)
    }
    for(const y of [.04, ...(a?[]:[h-.04])])box(0,y,.01,w,.082,.105,frame)
    // Island, cooking wall and living area share the same four light zones.
    const kitchen=-w*(a?.165:.23),living=w*(a?.14:.19),z=a?-d*.78:-d*.61
    const len=Math.min(a?1.78:3,w*.36)
    box(kitchen,.44,z,len,.88,.87,oak)
    for(let i=0;i<34;i++)box(kitchen+len*(i/34-.49),.44,z+.45,.028,.85,.046,oak)
    box(kitchen,.93,z,len+.12,.1,1.03,stone)
    for(const sign of [-1,1])box(kitchen+sign*(len/2+.03),.45,z,.06,.9,1.03,stone)
    box(kitchen,.47,-d+.36,len,.94,.64,oak)
    box(kitchen,.98,-d+.36,len,.075,.7,stone)
    for(let i=0;i<6;i++)box(kitchen+len*((i+.5)/6-.5),2,-d+.25,len/6-.012,.76,.45,oak)
    for(let i=-1;i<=1;i++){
      const x=kitchen+i*len*.29
      rod([x,.02,z+.85],[x,.63,z+.85],.035,frame)
      add(new T.CylinderGeometry(.2,.19,.07,48),oak,x,.65,z+.85)
      add(new T.CylinderGeometry(.19,.23,.036,48),frame,x,.02,z+.85)
    }
    const seat=Math.min(w*.32,3.3)
    // Books, turned ceramic and linen bolsters provide scale indoors.
    const clay=finish('#e3d7bf')
    function vase(x,y,z,scale){
      const profile=[[0,0],[.08,0],[.114,.045],[.117,.14],[.08,.195],[.05,.235],[.05,.29],[.041,.29],[.041,.249]]
      const curve=new T.SplineCurve(profile.map(([r,h])=>new T.Vector2(r*scale,h*scale)))
      add(new T.LatheGeometry(curve.getPoints(40),48),clay,x,y,z)
      for(let i=-2;i<=2;i++){
        const end=[x+i*.086*scale,y+(.64+.14*Math.cos(i))*scale,z+.12*scale*Math.sin(i)]
        rod([x,y+.25*scale,z],end,.003,oak)
        for(let k=0;k<7;k++){
          const leaf=add(new T.SphereGeometry(1,16,10),finish('#66804e'),end[0]-.008*i*k,end[1]-k*.036,end[2]+.024*Math.sin(k))
          leaf.scale.set(.018,.051,.006)
          leaf.rotation.z=k%2?.6:-.57
        }
      }
    }
    vase(kitchen-len*.32,.99,z,1)
    vase(living+.21,.39,-1.24,.83)
    for(let i=0;i<3;i++)box(living-.164,.408+i*.042,-1.21,.32,.04,.23,[white,frame,oak][i]).rotation.y=.22+i*.14
    if(!a){
      for(let j=0;j<35;j++)box(living+(j-17)*.107,h*.5,-d+.086,.068,h,.069,oak)
      for(const y of [.43,1.27,2.1])box(living,y,-d+.22,2.95,.06,.35,oak)
      vase(living-.68,1.302,-d+.22,.94)
      for(let j=0;j<8;j++)box(living+.18+j*.069,1.47,-d+.22,.062,.29+.037*Math.sin(j),.21,[oak,white,frame][j%3])
    }
    box(living,.018,-2,seat+.36,.032,2.85,finish('#b6ab92',true))
    round(living,.234,-2.61,seat,.32,1.04,fabric)
    round(living,.56,-3.06,seat,.74,.23,fabric)
    for(let j=-1;j<=1;j++){
      const x=living+seat*j/3
      round(x,.458,-2.56,seat/3-.018,.18,.8,fabric)
      round(x,.722,-2.85,seat*.29,.47,.18,j===0?oak:fabric).rotation.x=-.23
    }
    add(new T.CylinderGeometry(.58,.58,.074,60),stone,living,.35,-1.24)
    add(new T.CylinderGeometry(.25,.36,.32,60),oak,living,.16,-1.24)
    const fx=w*(a?.21:.405),fz=-d+.44
    box(fx,1.2,fz,w*.16,2.4,.72,finish('#67625d'))
    box(fx,.61,fz+.37,w*.135,.54,.05,charcoal)
    function zone(i,x,y,z,colour){
      const intensity=lights[i]
      const lamp=new T.PointLight(colour,intensity*7,5.5,1.8)
      lamp.position.set(x,y,z)
      root.add(lamp)
      return new T.MeshStandardMaterial({color:0xeae0c5,emissive:colour,emissiveIntensity:intensity*2})
    }
    const pendant=zone(0,kitchen,1.91,z,0xffce8a)
    box(kitchen,2.03,z,len*.78,.065,.075,brass)
    box(kitchen,1.993,z,len*.76,.015,.068,pendant)
    for(const sign of [-1,1]){
      const x=kitchen+sign*len*.33
      rod([x,2.04,z],[x,a?h*(1-Math.abs(x)/half):h,z],.007,charcoal)
    }
    box(kitchen,1.59,-d+.43,len,.03,.048,zone(1,kitchen,1.45,-d+.67,0xffcc83))
    const lx=living-seat*.5-.2
    rod([lx,0,-2.75],[lx,1.58,-2.75],.019,brass)
    add(new T.SphereGeometry(.18,32,20),zone(2,lx,1.47,-2.55,0xffcf93),lx,1.56,-2.75)
    box(fx,.5,fz+.41,w*.107,.16,.045,zone(3,fx,.68,fz+.71,0xff712a))
    slab(0,-.44,0,94,94,finish('#708441'))
    for(let i=0;i<34;i++){
      const type=i<6?'Tī kōuka':i%4===0?'Harakeke':i%3?'Carex testacea':'Marlborough rock daisy'
      const key=type+i%3
      if(!vegetation.has(key))vegetation.set(key,plant(type,9+i%3,7,12))
      const m=vegetation.get(key).clone()
      m.userData.retain=true
      m.rotation.y=i*1.81
      m.position.set((i%2?1:-1)*(g.deckWidth/2+.54+.42*Math.sin(i)), -.375,i<6?-.16-i*1.4:deck+.37-(i%13)*.37)
      if(i<6){m.position.x+=Math.sign(m.position.x)*1.88;m.scale.multiplyScalar(1.48)}
      root.add(m)
    }
    // Low coastal ridges outside the concept site.
    for(let j=0;j<3;j++){
      const land=new T.PlaneGeometry(140,12,240,6)
      const p=land.attributes.position
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),v=(p.getY(i)+6)/12
        p.setY(i,-1+v*(4+j*1.2+1.63*Math.sin(x*.18+j)+.62*Math.sin(x*.47)+.32*Math.sin(x*1.61)))
        p.setZ(i,-v*4)
      }
      land.computeVertexNormals()
      add(land,finish(['#516c4a','#3d634e','#427770'][j]),0,0,-17-j*6)
    }
    return {positions(label,aspect){
      if(label==='Inside'&&a)return [[-1.41,1.39,-2.1],[0,1.79,-d*.64+.9],66]
      if(label==='Inside')return [[-w*.36,1.44,-2.1],[w*.2,1.39,-2.5],64]
      const narrow=aspect<1
      if(label==='Living')return [[-.16,1.45,-.48],[living*.37,1.08,-3.4],narrow?78:62]
      if(label==='Kitchen')return [[kitchen+(a?-.51:.92),1.65,z+2.75],[kitchen,1.32,z],narrow?79:59]
      if(label==='Plan')return [[0,Math.max(w,d)*1.45,-d*.37+.01],[0,0,-d*.37],narrow?72:51]
      if(a)return [[narrow?3.4:6.45,2.1,narrow?12.4:11.35],[0,3.06,-1.25],narrow?68:47]
      return [[w*.39,1.64,narrow?w*.86:w*.66],[0,1.43,-.89],narrow?64:47]
    }}
  }
}

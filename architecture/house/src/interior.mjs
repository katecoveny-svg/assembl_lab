import {bay} from './living-bay.mjs?v=bay1'
import {tailored,eased,linenMap} from './tailoring.mjs?v=linen5'
import {taper} from './platform.mjs'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {random} from '../../../shared/garden/random.mjs'
import {warm as warmFill} from './loft.mjs?v=fold2'

const {PI,sin,cos,abs,pow}=Math
const textures=new Map()

// Physical dimensions here are in millimetres. Original parametric studies,
// not supplier CAD. The short fitting uses the T101KM 125 mm overall height
// and 207 mm spout projection. Keep each finish in one draw per fitting.
export function millimetreParts(add,x,y,z,assembly,side=1){
  const bins=new Map()
  function place(g,m,x=0,y=0,z=0){
    if(!bins.has(m))bins.set(m,[])
    bins.get(m).push(g.translate(x,y,z))
  }
  const block=(m,x,y,z,w,h,d,r)=>place(mergeVertices(new RoundedBoxGeometry(w,h,d,2,r)),m,x,y,z)
  const cut=(section,n=40)=>new T.LatheGeometry(section.map(([r,y])=>new T.Vector2(r,y)),n)
  function finish(){
    for(const [m,parts] of bins){
      const g=mergeGeometries(parts,false)
      g.scale(.001,.001,.001)
      if(side<0)g.rotateY(PI)
      const o=add(g,m,x,y,z)
      o.userData.assembly=assembly
      if(m.isMeshPhysicalMaterial||m.emissive.getHex())o.castShadow=false
      for(const p of parts)p.dispose()
    }
  }
  return {place,block,cut,finish}
}

// The deck gasket, swivel, spindle and control are separate seats with
// intentional overlap. Both outlets point down into the actual sink cut-out.
export function kitchenMixer(add,x,y,z,ink=false,side=1,environment){
  const {place,block,cut,finish}=millimetreParts(add,x,y,z,'mixer',side)
  const metal=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const skin=ink?metal(0x353431,.31,.51):metal(0xdfe4e6,.18,.98)
  if(environment?.envMap){
    skin.envMap=environment.envMap
    skin.envMapIntensity=environment.envMapIntensity
  }
  const rubber=metal(0x181918,.61,.07)
  function outlet(dx,base){
    // Hollow, turned outlet. The recessed screen is visible looking up.
    place(cut([[10,2],[10,.45],[10.4,0],[11.6,0],[12,.55],[12,5.1],
      [11.65,5.55],[11.65,6.25],[12.2,6.75],[12.2,11],[11,12]]),skin,dx,base)
    place(new T.CylinderGeometry(10.6,10.6,4,32),rubber,dx,base+3.7)
    for(let i=1;i<=4;i++){
      place(new T.TorusGeometry(i*2.25,.28,4,22).rotateX(PI/2),skin,dx,base+1.68)
    }
  }
  if(ink){
    // Powder coated square section. The L is made from two mitred pieces.
    block(rubber,0,1.2,0,51,2.4,51,1)
    block(skin,0,4.8,0,53,6.4,53,1.5)
    block(skin,0,69.5,0,43,128,43,2.25)
    place(new T.CylinderGeometry(20.6,20.6,6,36),rubber,0,134)
    block(skin,0,221.3,0,43,173.4,43,2.25)
    block(skin,93,317,0,229,22,43,2.25)
    // Cartridge projects through the side of the riser. The paddle is
    // inset into its cap and extends above the pivot alongside the stem.
    place(cut([[16,16],[18.75,21],[18.75,28],[18,29],[16,29],[16,34],
      [18,34],[18.6,34.8],[18.6,46],[17.5,47.2],[16,47.6],[0,47.6]]).rotateX(PI/2),skin,0,72)
    place(new T.CylinderGeometry(17.1,17.1,3.4,32).rotateX(PI/2),rubber,0,72,30.45)
    block(skin,0,130,40.5,16,103,12,2.5)
    outlet(191,296.5)
  }else{
    place(new T.CylinderGeometry(28.7,28.7,3,44),rubber,0,1.5)
    // Escutcheon, stem and domed bearing under the lever.
    place(cut([[28,1.35],[29,1.45],[29.25,2.2],[29.25,4.5],[28.9,5.2],
      [28,5.5],[25,5.5],[24,6.45],[23.6,8],[23.6,35],[23.4,35.6],
      [22,36],[22,37.2],[23.5,37.4],[23.8,38],[23.8,75.3],
      [23.3,76],[21,76],[21,77],[23,77.4],[23,79],[22.5,80],
      [20,82],[18.8,85],[16.6,89],[15.6,96],[0,96]]),skin)
    // A single curved cast tube runs into the body, swells there, and
    // turns down at its nose. The tube ends inside the outlet housing.
    const centre=new T.CubicBezierCurve3(new T.Vector3(9,55,0),new T.Vector3(81,57,0),
      new T.Vector3(209,114,0),new T.Vector3(207,73,0))
    const tube=new T.TubeGeometry(centre,32,12,20)
    const p=tube.attributes.position
    for(let i=0;i<p.count;i++){
      const spread=Math.max(0,1-p.getX(i)/115)
      p.setZ(i,p.getZ(i)*(1+.54*spread**2))
    }
    tube.computeVertexNormals()
    place(tube,skin)
    outlet(207,64)
    // Pivot skirt encloses the cartridge. The blade springs directly
    // from its crown, with a rolled tip and finger clearance underneath.
    place(cut([[15,90],[21.4,89.2],[22.1,89.6],[22.45,91],[22,104],
      [21.5,106],[20,108],[17,109.8],[9,110.8],[0,111]]),skin)
    const paddle=mergeVertices(new RoundedBoxGeometry(113,12,30,3,5.85))
    const q=paddle.attributes.position
    for(let i=0;i<q.count;i++){
      const t=.5+q.getX(i)/113
      q.setXYZ(i,q.getX(i)+41,q.getY(i)*(1.24-.36*t)+105+15.4*t,q.getZ(i)*(1.14-.47*t))
    }
    paddle.computeVertexNormals()
    place(paddle,skin)
  }
  finish()
}

// Small tileable, linear textures shared between rebuilds. No image requests.
function tile(name,paint,repeats=1){
  if(textures.has(name))return textures.get(name)
  const n=512,bytes=new Uint8ClampedArray(n*n*4),rand=random(132)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const v=paint(x,y,rand())
    const i=4*(x+n*y)
    bytes[i]=bytes[i+1]=bytes[i+2]=v
    bytes[i+3]=255
  }
  const t=new T.DataTexture(new Uint8Array(bytes.buffer),n,n)
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.repeat.set(repeats,repeats)
  t.anisotropy=4
  t.needsUpdate=true
  textures.set(name,t)
  return t
}

// The cloth's 128 repeats across 512 pixels give four distinct phases.
// Reuse those and the separable slub terms, retaining the seeded grain.
function linenTile(){
  if(textures.has('linen'))return textures.get('linen')
  const row=f=>Float64Array.from({length:512},(_,i)=>f(PI*i/256))
  const phases=[0,PI/2,PI,PI*1.5]
  const warp=phases.map(p=>row(t=>cos(p+.4*sin(t))))
  const weft=phases.map(p=>row(t=>cos(p+.32*cos(t))))
  const a=row(u=>cos(6*u)*cos(sin(u*13))),b=row(u=>cos(6*u)*sin(sin(u*13)))
  const c=row(u=>cos(29*u)),d=row(v=>sin(3*v)),e=row(v=>sin(49*v)),f=row(v=>cos(49*v))
  return tile('linen',(x,y,r)=>{
    const slub=a[x]*e[y]+b[x]*f[y]+c[x]*d[y]
    return 192+19*warp[x&3][(x+5*y)&511]+17*weft[y&3][(2*x+y)&511]+13*slub+52*(r-.5)
  })
}

export function interior(s,{invalidate,add,box,rod,finish,oak,part}){
  const rng=random(971)
  const flax=linenTile()
  const cloth=color=>new T.MeshPhysicalMaterial({color,map:linenMap(flax,invalidate),bumpMap:flax,bumpScale:.00046,
    sheen:.39,sheenColor:new T.Color(color).lerp(new T.Color(0xfff5e6),.27),sheenRoughness:.81,roughness:.91})
  const fabric=cloth(s.fabric==='Ivory wool'?0xf5ede1:0x92aaa0)
  const bone=cloth(0xfffcf2),ink=cloth(0x33373a),olive=cloth(0x939476)
  // Coastal House lounge cushions: ochre, rust and oat on the ivory sofa, as on the homepage (Kate, 13 Dec 2026: the
  // charcoal ones looked wrong).
  const ochre=cloth(0xb98a45),rust=cloth(0x9a4a2c),oat=cloth(0xd9ccb2),warm=s.type==='Coastal house'
  const metal=new T.MeshStandardMaterial({color:0xb7986c,metalness:.75,roughness:.28})
  const dark=finish('#242423'),paper=finish('#f4ecdb')
  const mineral=()=>tile('mineral',(x,y,r)=>{
    const u=x*PI/256,v=y*PI/256
    const f=sin(4*v+2*sin(u+v)+.4*cos(5*u)+.16*sin(11*u+14*v)+.09*sin(24*u+15*v))
    return 222+15*f-68*pow(abs(f),37)+32*(r-.5)-(r>.983?57:0)
  })
  // Tent House installs its own basalt surface. The generic stone tile is
  // still available for other selections and separate ceramic objects.
  const stoneTile=s.type==='Waiheke Tent House'&&s.stone==='Basalt'?null:mineral()
  const stone=new T.MeshStandardMaterial({color:{Travertine:0xe5d8c6,Basalt:0x555e61,Marble:0xf3f2ec}[s.stone],
    map:stoneTile,bumpMap:stoneTile,bumpScale:.00035,roughness:.34})
  // Only make the fallback boards if a room actually uses them.
  let timberBoards
  function boards(){
    if(timberBoards)return timberBoards
    const grain=tile('boards',(x,y,r)=>{
      const u=x*PI/256,v=y*PI/256
      const n=y+.88*sin(u+3*v)+.48*cos(u*3+v)
      return 211+12*sin(n*PI*.5)+16*sin(.7854*n+.9*sin(2*u))+13*sin(n*PI/16)+29*(r-.5)
    })
    return timberBoards=new T.MeshStandardMaterial({color:s.timber==='Oak'?0xe3ceb0:0x865f4b,map:grain,bumpMap:grain,bumpScale:.00032,roughness:.54})
  }
  let root,palette
  const generous=warm && s.width>=12.6 && s.length>=6.75
  // Keep the original meshes as direct children, including the loose throw fringe,
  // so the studio can still batch, pick and dispose each piece.
  function local(x,z,yaw,build){
    const begin=root.children.length,axis=new T.Vector3(0,1,0)
    build()
    const turn=new T.Quaternion().setFromAxisAngle(axis,yaw)
    for(const node of root.children.slice(begin)){
      node.position.applyQuaternion(turn)
      node.position.x+=x;node.position.z+=z
      node.quaternion.premultiply(turn)
    }
  }
  function floor(w,d,finishes,rearOffset=0){
    if(s.type==='Waiheke Tent House'){
      const chip=tile('aggregate',(x,y,n)=>n<.018?141+2400*n:n>.978?246:219+19*n+3*sin(x*.086)*cos(y*.079),6)
      const honed=new T.MeshStandardMaterial({color:0xe3dfd6,roughness:.45,map:chip,bumpMap:chip,bumpScale:.00016})
      // Indirect sky fill on the Tent House floor is tinted warm, like the lining.
      warmFill(honed,0)
      const compile=honed.onBeforeCompile
      honed.onBeforeCompile=(shader,renderer)=>{
        compile(shader,renderer)
        shader.vertexShader='varying vec2 slabPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n slabPoint=(modelMatrix*vec4(position,1.)).xz;')
        shader.uniforms.slabHalf={value:w/2}
        shader.fragmentShader='varying vec2 slabPoint; uniform float slabHalf;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          float opening=smoothstep(-4.6,.34,slabPoint.y);
          float wall=max(0.,slabHalf-abs(slabPoint.x));
          float nearWall=1.-smoothstep(0.,.64,wall);
          reflectedLight.indirectDiffuse*=mix(vec3(.55,.54,.51),vec3(1.,1.02,1.),opening)*(1.-.4*nearWall);
          reflectedLight.indirectSpecular*=.32+.68*opening;
        `)
      }
      honed.customProgramCacheKey=()=>'tent-honed-fill1'
      const slab=box(0,-.048,-d/2,w,.096,d,honed)
      const p=slab.geometry.attributes.position
      for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*taper(p.getZ(i)-d/2,d)+rearOffset*(.5-p.getZ(i)/d))
      slab.geometry.computeVertexNormals()
      for(let i=1;i<4;i++)box(rearOffset*i/4,0,-d*i/4,w*taper(-d*i/4,d),.0006,.003,finish('#747475'))
      return slab
    }
    const n=Math.ceil(w/.185),b=w/n
    root=box(0,-.072,-d/2,w,.096,d,dark).parent
    palette=finishes
    for(let j=0;j<n;j++){
      const plank=box(-w/2+(j+.5)*b,-.012,-d/2,d,.024,b-.0019,finishes?.veneer??boards())
      plank.rotation.y=PI/2
      const uv=plank.geometry.attributes.uv,offset=rng()
      for(let k=0;k<uv.count;k++){
        if(finishes)uv.setXY(k,uv.getY(k)*b/finishes.pitch+offset,uv.getX(k)*d/finishes.pitch+offset)
        else uv.setXY(k,uv.getX(k)*d/3+offset,uv.getY(k)*.17+offset)
      }
    }
  }
  const shadeMap=tile('contact',(x,y)=>255*Math.max(0,1-((x/256-1)**2+(y/256-1)**2))**2)
  function shade(x,y,z,b,d,opacity=.74){
    const mat=new T.MeshBasicMaterial({color:0x180e08,alphaMap:shadeMap,transparent:true,opacity,depthWrite:false})
    const o=add(new T.PlaneGeometry(b,d),mat,x,y+.001,z)
    o.rotation.x=-PI/2
    o.renderOrder=-1
  }
  function line(points,r,m,closed=false){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
    return add(new T.TubeGeometry(curve,Math.max(24,points.length*2),r,8,closed),m)
  }
  function turn(x,y,z,profile,m){
    const spline=new T.SplineCurve(profile.map(p=>new T.Vector2(...p)))
    return add(new T.LatheGeometry(spline.getPoints(56),52),m,x,y,z)
  }
  const padded=new Map()
  function pad(x,y,z,w,h,d,m,soft=false){
    // Orient a vertical bolster across its thinnest dimension without
    // interfering with any subsequent placement or recline rotations.
    const vertical=!soft&&h>d
    const {geo,seam}=tailored(w,vertical?d:h,vertical?h:d,soft,rng()*6)
    if(vertical){geo.rotateX(PI/2);seam.rotateX(PI/2)}
    if(!padded.has(m)){
      const face=m.clone(),welt=m.clone()
      face.vertexColors=true
      welt.color.multiplyScalar(.69)
      padded.set(m,{face,welt})
    }
    const {face,welt}=padded.get(m)
    const o=add(geo,face,x,y,z),cord=new T.Mesh(seam,welt)
    cord.receiveShadow=true
    o.add(cord)
    return o
  }
  function pillow(x,y,z,b,h,d,m,tilt,roll){
    const o=pad(x,y,z,b,d,h,m,true)
    o.rotation.order='ZXY'
    o.rotation.set(PI/2-tilt,0,roll)
    return o
  }
  function rug(x,z,r){
    const braid=tile('rug',(i,j,u)=>{
      const a=PI*i/256,b=PI*j/256
      return 160+30*cos(64*a+sin(32*b))+22*cos(64*b+sin(32*a))+88*(u-.5)+8*cos(6*a+3*b)
    },5)
    const wool=new T.MeshStandardMaterial({color:s.type==='Waiheke Tent House'?0xdfbf93:0x94836c,map:braid,bumpMap:braid,bumpScale:.00072,roughness:.98})
    add(new T.CylinderGeometry(r,r,.014,120),wool,x,.008,z)
    const edge=new T.MeshStandardMaterial({color:0x73604d,map:flax,roughness:.96})
    for(const dr of [.004,.013,.043])add(new T.TorusGeometry(r-dr,dr>.03?.002:.004,6,120),edge,x,.013,z).rotation.x=PI/2
    shade(x,0,z,r*2.52,r*2.52)
  }
  function throwBlanket(x,z){
    // Drape over the right arm, fall to the seat, then down the return.
    const path=new T.CatmullRomCurve3([
      [.14,.335],[.125,.595],[.086,.664],[-.052,.661],[-.116,.599],
      [-.136,.505],[-.22,.479],[-.38,.471],[-.48,.475]
    ].map(([u,h])=>new T.Vector3(x+u,h,z)))
    const g=new T.PlaneGeometry(1,1,74,56)
    const p=g.attributes.position,cols=[]
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+.5,v=p.getY(i)+.5
      const a=path.getPointAt(u)
      const wave=cos(31*v+2*u+sin(9*u+3*v))+.31*sin(56*v-4*u)
      const end=Math.max(0,(v-.68)/.32)
      const depth=.12+v*.56-.092*u+.022*sin(u*10)
      const drop=Math.min(1,Math.max(0,(depth-.458)*7.9))
      const fold=.014*wave+.009*cos(u*21-v*4)
      a.x+=fold*(1-u)+end*.029*sin(24*u)
      a.y+=fold*(1-drop)-drop*(.186+.074*sin(u*5))+.007
      a.z+=Math.min(depth,.489)+drop*(.044+.024*cos(u*27))
      p.setXYZ(i,...a.toArray())
      const value=(v>.82&&v<.86||v>.92&&v<.95)?.35:.88+.096*wave
      cols.push(value,value,value)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    g.computeVertexNormals()
    const m=olive.clone()
    m.side=T.DoubleSide
    m.vertexColors=true
    // Fine twisted yarns follow the deformed front hem, in one batch.
    const fringe=[],thread=new T.LineBasicMaterial({color:0xb7ad8e})
    const edge=i=>new T.Vector3().fromBufferAttribute(p,i)
    for(let i=0;i<74;i++)for(let j=0;j<3;j++){
      const a=edge(i).lerp(edge(i+1),j/3)
      const length=.025+.024*(.5+.5*sin(i*33+j*7))
      for(let k=0;k<4;k++){
        const b=a.clone().add(new T.Vector3(.002*cos(i*9+j+k*2),-length/4,.0025*sin(i+k)))
        fringe.push(...a.toArray(),...b.toArray());a.copy(b)
      }
    }
    const strands=new T.BufferGeometry()
    strands.setAttribute('position',new T.Float32BufferAttribute(fringe,3))
    add(g,m).parent.add(new T.LineSegments(strands,thread))
  }
  function lounge(x,z,b,tx,tz,r){
    const layout=generous&&root?bay(s,{add,box,rod,line,pad,pillow,shade,turn,cuttings,local,finish,cloth,part,veneer:palette?.veneer??boards(),stone:palette?.slab??stone,metal}):null
    if(layout){
      tx=layout.tx;tz=layout.tz;x=z=0
    }else rug(tx,tz,r)
    const upholstery=layout?cloth(s.fabric==='Ivory wool'?0xb9a78e:0x65766d):fabric
    if(layout){
      upholstery.sheen=.19
      upholstery.bumpScale=.00082
      upholstery.sheenColor.multiplyScalar(.69)
    }
    // Optional product boundaries for the showroom. The studio keeps the
    // same direct children, local transforms and material batching.
    part?.('sofa',upholstery)
    const seat=()=>{
      shade(x,.016,z,b*1.65,1.67)
      shade(x,0,z,b*1.86,2)
      for(const i of [-1,1])for(const j of [-1,1]){
        const fx=x+i*(b/2-.125),fz=z+j*.351
        rod([fx,.014,fz],[fx,.161,fz],.022,dark)
        shade(fx,.016,fz,.29,.29)
      }
      box(x,.121,z,b-.14,.067,.856,oak)
      pad(x,.214,z,b,.164,1,upholstery)
      pad(x,.49,z-.394,b,.657,.201,upholstery)
      for(const i of [-1,1])pad(x+i*(b/2-.098),.409,z,.199,.476,.97,upholstery)
      const n=b>2.5?3:2,span=(b-.37)/n
      for(let i=0;i<n;i++){
        const px=x+(i-(n-1)/2)*span
        pad(px,.372,z+.084,span-.009,.192,.799,upholstery)
        pillow(px,.677,z-.136,span+.021,.513,.257,upholstery,.22+.09*cos(i*5),.074*sin(i*4.2))
      }
      pillow(x-b*.5+.406,.627,z+.093,.462,.44,.22,warm?ochre:ink,.29,.31)
      pillow(x+b*.5-.449,.659,z-.031,.47,.432,.209,warm?rust:ink,.38,-.21)
      pillow(x+b*.5-.63,.554,z+.242,.453,.253,.175,warm?oat:bone,.42,.09)
      part?.('throw')
      throwBlanket(x+b*.5-.105,z)
    }
    if(layout)local(layout.sx,layout.sz,-1.355,seat)
    else seat()
    part?.('table',stone)
    const radius=r*.456
    shade(tx,.016,tz,radius*3.15,radius*3.15,.91)
    turn(tx,.016,tz,[[.17,0],[.19,.012],[.184,.042],[.124,.264],[.197,.317],[.25,.324]],oak)
    for(let j=0;j<36;j++){
      const a=j*PI/18
      rod([tx+.185*cos(a),.047,tz+.185*sin(a)],[tx+.118*cos(a),.289,tz+.118*sin(a)],.009,oak)
    }
    turn(tx,.34,tz,[[0,0],[radius*.72,0],[radius*.99,.02],[radius,.044],[radius*.97,.055],[radius*.72,.055],[0,.055]],stone)
    for(let i=0;i<2;i++){
      const a=.16-i*.38
      const binding=i?olive:ink,y=.397+i*.039
      const leaf=eased(add,tx-.103,y+.018,tz+.012,.256,.031,.179,paper,.001)
      leaf.rotation.y=a
      for(const h of [0,.035])eased(add,tx-.103,y+h,tz+.012,.264,.004,.185,binding,.0016).rotation.y=a
      eased(add,tx-.103-.13*cos(a),y+.0175,tz+.012+.13*sin(a),.008,.039,.185,binding).rotation.y=a
    }
    shade(tx-.103,.395,tz+.012,.47,.355)
    coffee(tx+.097,.396,tz+.155,1)
    shade(tx+.137,.396,tz-.079,.31,.31)
    turn(tx+.137,.396,tz-.079,[[.038,0],[.061,.006],[.077,.064],[.067,.123],[.028,.165],[.028,.189],[.021,.189],[.019,.146]],dark)
    cuttings(tx+.137,.585,tz-.079,.59,27)
    part?.()
  }
  // Original kōhūhū-inspired cuttings, not a scanned species or stock model.
  // All offsets are in metres from the neck. One indexed draw per vessel,
  // including tapered branchlets, petioles, rippled margins and fine midribs.
  function cuttings(x,y,z,scale=1,seed=11){
    const r=random(seed),points=[],rgb=[],faces=[]
    const V=(...args)=>new T.Vector3(...args)
    const bark=new T.Color(0x473933),young=new T.Color(0x827451)
    const vertex=(p,c,v)=>{
      points.push(p.x,p.y,p.z)
      rgb.push(c.r*v,c.g*v,c.b*v)
    }
    function twig(a,b,c,thick,thin,steps=11){
      const path=new T.QuadraticBezierCurve3(a,b,c)
      const side=V(1,0,0)
      for(let j=0;j<=steps;j++){
        const t=j/steps,centre=path.getPoint(t),axis=path.getTangent(t)
        side.addScaledVector(axis,-side.dot(axis)).normalize()
        const up=axis.clone().cross(side),rad=thick*(1-t)+thin*t
        const colour=bark.clone().lerp(young,t*t*.72)
        const base=points.length/3
        for(let k=0;k<6;k++){
          const u=k*PI/3
          const q=centre.clone().addScaledVector(side,cos(u)*rad).addScaledVector(up,sin(u)*rad)
          vertex(q,colour,.79+.17*sin(k*3+t*4))
          if(j){
            const i=base+k,n=base+(k+1)%6
            faces.push(i-6,n-6,i,i,n-6,n)
          }
        }
      }
      return path
    }
    function leaf(base,azimuth,rise,size,fresh){
      const direction=V(cos(azimuth),rise,sin(azimuth)).normalize()
      const cross=V(-sin(azimuth),0,cos(azimuth))
      const twist=(r()-.5)*1.3,phase=r()*PI*2
      const shoulder=.166+.047*r(),curve=.08+.13*r()
      const colour=new T.Color(0x294331).lerp(new T.Color(0x81914b),.12+.34*r()+fresh*.48)
      const edge=[-1,-.53,-.023,0,.023,.53,1]
      const first=points.length/3
      for(let j=0;j<=14;j++){
        const t=j/14,curveHeight=sin(PI*t)
        const centre=base.clone().addScaledVector(direction,t*size)
        centre.y+=size*(curve*curveHeight-.11*t*t)
        const across=cross.clone().applyAxisAngle(direction,twist*(t-.15)+.28*sin(phase))
        const normal=across.clone().cross(direction)
        for(let k=0;k<edge.length;k++){
          const u=edge[k],e=abs(u)
          const margin=.054*sin(phase+t*21+u*.63)*e**3
          const width=size*shoulder*(.015+curveHeight**.78*(.73+.45*t))
          const fold=width*(.20*e**1.5+margin+.038*(1-Math.min(1,e*42)))
          const p=centre.clone().addScaledVector(across,u*width*(1+margin)).addScaledVector(normal,fold)
          const tint=.58+.44*t+.11*u+.12*e**4+.039*sin(j*.93+phase)
          vertex(p,colour,tint+(k===3?.58:0))
          if(k&&j){
            const m=first+j*edge.length+k,n=m-edge.length
            faces.push(n-1,n,m-1,m-1,n,m)
          }
        }
      }
    }
    const shoots=[[-.207,.322,.062],[.062,.507,-.042],[.211,.239,.054],[-.011,.309,.124]]
    for(const [i,[dx,h,dz]] of shoots.entries()){
      const aim=i*2.4
      const main=twig(V(.009*cos(aim),-.046,.01*sin(aim)),V(dx*.087,h*.63,dz*.13),V(dx,h,dz),.0025,.00066)
      for(let k=0;k<4;k++){
        const t=.39+k*.165+.046*r(),p=main.getPoint(t)
        const angle=aim+k*2.39,reach=.047+.057*r()
        const q=p.clone().add(V(cos(angle)*reach,.047+.06*r(),.54*reach*sin(angle)))
        const branch=twig(p,p.clone().lerp(q,.48).add(V(0,-.012,.006)),q,.00105,.00031,6)
        for(let j=0;j<5;j++){
          const u=.14+.21*j,angle2=angle+2.39*j+.45*r()
          const node=branch.getPoint(u),a=.14+.69*r()
          const start=node.clone().add(V(cos(angle2)*.007,.004,.007*sin(angle2)))
          twig(node,node.clone().lerp(start,.5),start,.00049,.00033,2)
          leaf(start,angle2,a,(.035+.031*r())*(1-.32*u),u*t)
        }
      }
      leaf(main.getPoint(1),aim,.81,.042,1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.63})
    const spray=add(geo,mat,x,y,z)
    spray.name='Cut stems · folded kōhūhū study'
    spray.scale.setScalar(scale)
    return spray
  }
  function pendant(x,y,z,top,level,scale=1){
    if(top>y)rod([x,y,z],[x,top,z],.005,dark)
    const linen=bone.clone()
    linen.emissive.set(0xffc478)
    linen.emissiveIntensity=level*.88
    linen.side=T.DoubleSide
    const profile=[[.12,-.19],[.21,-.149],[.291,-.062],[.295,.044],[.226,.138],[.073,.189]]
    const edge=new T.SplineCurve(profile.map(p=>new T.Vector2(...p)))
    const shade=turn(x,y,z,profile,linen)
    shade.scale.setScalar(scale)
    shade.castShadow=false
    for(let j=-5;j<=5;j++){
      const point=edge.getPoint((j+6)/12)
      const hoop=add(new T.TorusGeometry(point.x*scale,.00165,5,64),paper,x,y+point.y*scale,z)
      hoop.rotation.x=PI/2
    }
  }
  function tap(x,y,z,side=1){
    if(s.mixer==='Heirloom 101'||s.mixer==='Elementi Neo Black'){
      kitchenMixer(add,x,y,z,s.mixer==='Elementi Neo Black',side,metal)
      return
    }
    const metalFinish=s.type==='Waiheke Tent House'?dark:metal
    const curve=new T.CatmullRomCurve3([[0,.004],[0,.19],[.006,.274],[.036,.329],
      [.105,.349],[.171,.325],[.199,.275],[.203,.19]]
      .map(([dx,dy])=>new T.Vector3(x+dx*side,y+dy,z)))
    add(new T.TubeGeometry(curve,38,.013,18),metalFinish)
    // The tall Coastal island supplies its own brass sleeves. Fit the other
    // concept kitchens with a continuous foot and a closed outlet.
    if(s.type!=='Coastal house'){
      add(new T.CylinderGeometry(.028,.029,.009,34),metalFinish,x,y+.0045,z)
      add(new T.CylinderGeometry(.018,.02,.107,32),metalFinish,x,y+.058,z)
      add(new T.CylinderGeometry(.015,.014,.026,32),metalFinish,x+.203*side,y+.192,z)
    }
    add(new T.CylinderGeometry(.011,.011,.003,26),dark,x+.203*side,y+(s.type==='Coastal house'?.177:.179),z)
    rod([x,y+.06,z],[x,y+.06,z+.075],.014,metalFinish)
    rod([x,y+.06,z+.07],[x,y+.165,z+.07],.006,metalFinish)
  }
  // Tapered thrown stoneware, a rolled lip, rounded handle, crema and foot.
  function coffee(x,y,z,side){
    const glaze=new T.MeshPhysicalMaterial({color:0xd6c7ae,map:mineral(),bumpMap:mineral(),bumpScale:.00029,roughness:.38,clearcoat:.32})
    shade(x,y,z,.205,.205,.58)
    turn(x,y,z,[[0,.002],[.035,.001],[.062,.003],[.078,.009],[.08,.013],[.069,.012],[.047,.008],[0,.007]],glaze)
    turn(x,y+.008,z,[[.026,0],[.032,.006],[.043,.031],[.046,.068],[.042,.068],[.039,.043],[.031,.018],[0,.013]],glaze)
    line([[.043,.065],[.062,.065],[.066,.049],[.057,.034],[.039,.031]].map(([u,v])=>[x+side*u,y+v,z]),.0042,glaze)
    add(new T.CircleGeometry(.043,44),finish('#593422'),x,y+.067,z).rotation.x=-PI/2
    add(new T.TorusGeometry(.040,.0014,6,44),finish('#b77b40'),x,y+.067,z).rotation.x=PI/2
  }
  function bowl(x,y,z){
    shade(x,y,z,.5,.5)
    turn(x,y,z,[[.055,0],[.081,.011],[.157,.058],[.17,.104],[.164,.104],[.145,.066],[.057,.032],[0,.032]],paper)
    for(let i=0;i<6;i++){
      const fruit=add(new T.SphereGeometry(.052,24,16),finish(i%2?'#d3b74d':'#a7ac56'),x+.091*cos(i*2.4),y+.082+.027*(i%3),z+.091*sin(i*2.4))
      fruit.scale.x=1.16
      fruit.rotation.y=i
    }
  }
  function planter(x,z,height){
    if(generous){
      // Keep the plant in the light, away from the fire surround.
      x=s.width*.418;z=-.87;height=1.91
    }
    shade(x,0,z,1,.92)
    turn(x,0,z,[[.133,0],[.159,.014],[.213,.26],[.205,.364],[.188,.368],[.181,.313]],paper)
    add(new T.CylinderGeometry(.185,.184,.012,40),dark,x,.327,z)
    const leaves=[],colours=[],idx=[]
    const lush=[0x36482b,0x5e752c,0x839247,0x466037]
    for(let i=0;i<(generous?13:9);i++){
      const a=i*2.4,length=(.49+rng()*.53)*(height-.34),r=.183+.226*rng()
      const stem=t=>new T.Vector3(x+cos(a)*r*t*t,.33+length*t,z+sin(a)*r*t*t)
      line([0,.34,.67,1].map(t=>stem(t).toArray()),.006,oak)
      for(let j=0;j<14;j++){
        const t=.32+.68*j/13,p=stem(t),b=j*2.4+a
        const colour=new T.Color(lush[(i+j)%4])
        const reach=(generous?.214:.123)+.119*rng()
        for(let k=0;k<=9;k++){
          const u=k/9,v=(generous?.088:.052)*sin(PI*u)**.73,o=leaves.length/3
          for(let side=-1;side<=1;side++){
            leaves.push(p.x+reach*u*cos(b)-side*v*sin(b),p.y+reach*u*(t-.68*u)+abs(side)*v*.35,p.z+reach*u*sin(b)+side*v*cos(b))
            colours.push(...colour.clone().multiplyScalar(.46+.72*u+.18*side).toArray())
          }
          if(k)idx.push(o-3,o-2,o,o-2,o+1,o,o-2,o-1,o+1,o-1,o+2,o+1)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
    g.setIndex(idx)
    g.computeVertexNormals()
    add(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.44}))
  }
  function consoleUnit(x,z,b){
    shade(x,0,z,b*1.6,.92)
    box(x,.37,z,b,.605,.341,oak)
    box(x,.063,z,b-.16,.125,.29,dark)
    for(let i=-1;i<=1;i++)box(x+i*b/3,.376,z+.185,b/3-.008,.569,.034,boards())
    box(x,.704,z,b+.024,.063,.391,stone)
    const pot=x-b*.236
    turn(pot,.736,z,[[.05,0],[.09,.01],[.124,.139],[.087,.207],[.042,.257],[.047,.31],[.035,.31],[.031,.245]],olive)
    turn(pot+.212,.736,z+.051,[[.051,0],[.081,.04],[.072,.123],[.037,.164],[.032,.192],[.026,.192],[.024,.146]],dark)
    for(let i=0;i<7;i++){
      const h=.21+.101*rng(),px=x+.043+i*.047
      box(px,.736+h/2,z,.044,h,.176,[ink,bone,oak,olive][i%4])
      box(px,.776,z+.089,.035,.006,.003,metal)
    }
  }
  // The rim is continuous and the mixer sits outside the actual cut-out.
  function island(x,top,z,w,d,dx,dz,b,l){
    const slab=new T.Shape()
    slab.moveTo(-w/2,-d/2)
    slab.lineTo(w/2,-d/2)
    slab.lineTo(w/2,d/2)
    slab.lineTo(-w/2,d/2)
    slab.closePath()
    const hole=new T.Path(),r=.035
    const left=dx-b/2,right=dx+b/2,near=-dz-l/2,far=-dz+l/2
    hole.moveTo(left+r,near)
    hole.lineTo(right-r,near)
    hole.quadraticCurveTo(right,near,right,near+r)
    hole.lineTo(right,far-r)
    hole.quadraticCurveTo(right,far,right-r,far)
    hole.lineTo(left+r,far)
    hole.quadraticCurveTo(left,far,left,far-r)
    hole.lineTo(left,near+r)
    hole.quadraticCurveTo(left,near,left+r,near)
    slab.holes.push(hole)
    const counter=new T.ExtrudeGeometry(slab,{depth:.113,bevelThickness:.003,bevelSize:.003,bevelSegments:3})
    add(counter,stone,x,top-.116,z).rotation.x=-PI/2
    const steel=new T.MeshStandardMaterial({color:0x74797a,roughness:.24,metalness:.69})
    box(x+dx,top-.123,z+dz,b+.019,.018,l+.02,steel)
    add(new T.CylinderGeometry(.042,.042,.006,40),dark,x+dx,top-.111,z+dz)
    add(new T.CylinderGeometry(.034,.034,.008,40),steel,x+dx,top-.109,z+dz)
    tap(x+dx-b/2-.064,top,z+dz)
  }
  // Small diptych built from overlapping, shallow ceramic reliefs.
  function relief(x,z,side){
    if(generous&&root)return
    for(const sign of [-1,1]){
      const centre=z+sign*.51
      box(x,1.521,centre,.054,1.28,.912,dark)
      box(x-side*.032,1.521,centre,.018,1.238,.87,paper)
      for(const i of [-1,1]){
        const o=add(new T.CircleGeometry(.316,64,0,PI),i===sign?olive:ink,x-side*.046,1.515+i*.016,centre-.045*i)
        o.rotation.order='YXZ'
        o.rotation.y=-side*PI/2
        o.rotation.z=i===1?0:PI
      }
      add(new T.CircleGeometry(.083,48),metal,x-side*.053,1.956,centre+.221*sign).rotation.y=-side*PI/2
    }
  }
  return {coffee,rug,island,relief,cuttings,planter,consoleUnit,floor,shade,line,turn,pad,pillow,lounge,pendant,tap,bowl,fabric,stone,metal,ink,bone,olive}
}

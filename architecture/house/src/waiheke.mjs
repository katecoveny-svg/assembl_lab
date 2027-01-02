// House Studio · Waiheke Pavilion. The original plan, sightlines, lighting
// channels and finish choices remain in metres. Local CC0 surface sources
// and dimensions are recorded in ../materials/INTERIOR.md.
import * as T from 'three'
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {eased} from './tailoring.mjs'
import {fine} from './fine.mjs'
import {close} from '../../../shared/close-up/cloth.mjs?v=1'

const {PI,sin,cos,abs,max,min}=Math
const v=(...p)=>new T.Vector3(...p)
const satin=(color,roughness=.68,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
const tag=(o,name)=>{o.name='Waiheke · '+name;return o}
const tiles=new Map()
function textile(heavy){
  if(tiles.has(heavy))return tiles.get(heavy)
  // Interlocked 4 mm yarns on a 256 mm swatch. At distance, filtered
  // colour and bump average to the dye rather than drawing a screen grid.
  const n=320,data=new Uint8ClampedArray(n*n*4)
  let seed=7362
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const q=seed/4294967296,x=i*PI/160,y=j*PI/160
    const u=cos(x*64+.7*sin(3*y+2*x)+.26*sin(23*x+7*y))
    const w=cos(y*64+.43*cos(6*x-y)+.35*sin(13*y+5*x))
    const stripe=heavy?cos(y*16+abs(i%80-40)*PI/10):0
    const b=187+22*(u+w)+stripe*(13+18*(u-w))+20*sin(29*y+sin(3*x-y))*cos(4*x-2*y)
      +17*cos(41*x+2*y)+86*(q-.5)+(q<.033?-37:q>.944?27:0)
    const k=4*(j*n+i)
    data[k]=data[k+1]=data[k+2]=b
    data[k+3]=255
  }
  const mat=new T.DataTexture(new Uint8Array(data.buffer),n,n)
  mat.magFilter=T.LinearFilter
  mat.minFilter=T.LinearMipmapLinearFilter
  mat.wrapS=mat.wrapT=T.RepeatWrapping
  mat.anisotropy=8;mat.generateMipmaps=true;mat.needsUpdate=true
  tiles.set(heavy,mat)
  return mat
}

let areas=false
export function waiheke(s,{root,room,add,box,rod,finish,finishes,sun,ambient,scene,invalidate}){
  if(!areas){RectAreaLightUniformsLib.init();areas=true}
  const {width:w,length:d,height:h,lights}=s
  const {veneer,slab,pitch,stonePitch}=finishes
  const day=s.time==='Daylight',gold=s.time==='Golden hour'
  const oak=s.timber==='Oak',warm=0xffd4a4
  const timber=veneer.clone(),floorWood=veneer.clone(),hearth=slab.clone()
  timber.color.multiplyScalar(oak?.68:.91);timber.roughness=.86
  floorWood.color.multiplyScalar(oak?.82:1.06)
  floorWood.roughness=.83
  hearth.color.multiplyScalar(.88)
  const floor={veneer:floorWood,pitch}
  const plaster=fine(satin(0xd5ccb9,.95),{edge:.066,broad:.068,speck:.061})
  const soffit=satin(oak?0x7c593c:0x4a3329,.84)
  const brass=satin(0xb79260,.31,.69),dark=satin(0x2b2723,.51,.21)
  const ink=satin(0x231e1a,.72),paper=satin(0xd8ccb0,.85)
  const clay=satin(0x9c5942,.73),jade=satin(0x47574c,.36),oat=satin(0xd0b99a,.69)
  const glass=new T.MeshPhysicalMaterial({color:0x435648,roughness:.29,clearcoat:.58})
  // yarn: what it is woven from, when people can come close to it. Without one it keeps its flat picture.
  const wool=(color,heavy=false,yarn)=>{
    const m=room.bone.clone()
    m.color.setHex(color)
    m.sheenColor.copy(m.color).lerp(new T.Color(0xffe3c2),.24)
    m.sheen=.29;m.sheenRoughness=.79
    m.bumpScale=heavy?.00082:.00062
    m.map=m.bumpMap=textile(heavy)
    return yarn?close(m,yarn,{level:.78,strength:yarn==='boucle'?.8:1.25,draw:invalidate}):m
  }
  const lamp=(level,color=warm)=>new T.MeshStandardMaterial({color:0xc6b89e,
    emissive:color,emissiveIntensity:level,roughness:.52})
  function area(x,y,z,u,b,look,tint,level){
    const source=new T.RectAreaLight(tint,level,u,b)
    source.position.set(x,y,z);source.lookAt(...look)
    root.add(source)
  }
  // Broad facade and bounced cove. Each interior emitter is explicitly
  // tied to a control, including the zero-output case.
  if(day||gold){
    sun.position.set(day?3.42:-4.54,day?4.34:2.11,8)
    sun.intensity=day?2.27:1.69
    ambient.intensity=day?.71:.47
    scene.environmentIntensity=day?.79:.52
  }
  if(!day&&!gold)ambient.intensity+=.058
  // A low, warm return from the island onto its front and the stools.
  const bounce=new T.PointLight(0xffd1a1,.81*lights[0]+.73*s.cove,4.31,1.78)
  bounce.position.set(-w*.23,1.636,-d*.61+1.72)
  root.add(bounce)
  area(w*.19,h-.19,-1.87,3.4,.68,[w*.19,.13,-1.74],0xffdab1,s.cove*3.28)
  area(w*.5-.55,2.39,-2.56,1.67,.16,[w*.5,1.39,-2.56],0xffddae,s.uplights*10.4)
  const sideWall=w*.5-.075
  for(const side of [-1,1]){
    box(side*sideWall,h*.5,-d*.5,.023,h,d-.14,plaster)
    box(side*(sideWall-.025),.061,-d*.5,.03,.122,d-.144,soffit)
    box(side*(sideWall-.021),.124,-d*.5,.012,.006,d-.146,ink)
  }
  box(0,h*.5,-d+.075,w-.15,h,.026,plaster)
  box(0,.055,-d+.096,w-.16,.11,.022,soffit)
  const artLight=lamp(1.43*s.uplights,0xffdfaa)
  for(const sign of [-1,1]){
    const z=-2.57+sign*.51
    for(const edge of [-1,1])rod([sideWall-.01,2.265,z+edge*.177],[sideWall-.264,2.265,z+edge*.177],.006,brass)
    box(sideWall-.261,2.262,z,.044,.031,.599,brass)
    box(sideWall-.258,2.245,z,.032,.006,.571,artLight)
  }

  // Keep the face of a slab continuous around its eased edge. Coordinates
  // are dimensions in metres, independent of the width of each drawer.
  function grain(o,axis='vertical',offset=0){
    const {position:p,normal:n,uv}=o.geometry.attributes
    const stone=o.material===slab||o.material===hearth
    const span=stone?stonePitch:pitch
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const horizontal=abs(n.getY(i))>.64,end=abs(n.getX(i))>.64
      const along=axis==='along'
      const a=along?z:end?z+offset:x+offset
      const b=along?x+y:horizontal?z:y
      uv.setXY(i,.324+a/span,.28+b/span)
    }
    return o
  }
  function panel(x,y,z,a,b,c,m,r=.005,offset=0){
    const o=eased(add,x,y,z,a,b,c,m,r)
    return m===timber||m===slab?grain(o,'vertical',offset):o
  }
  function turn(x,y,z,profile,m,n=48){
    const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n)
    const o=add(g,m,x,y,z)
    return m===slab?grain(o,'along'):o
  }
  function battens(g){
    for(let i=0;i<g.span/.16;i++){
      const x=i*.16-g.span*.5
      grain(box(x,h-.136,-d/2,.034,.052,g.run,timber),'along')
    }
  }
  function ceramic(x,y,z,k,m){
    const body=[[0,0],[.068,0],[.075,.006],[.08,.019],[.104,.048],[.116,.095],
      [.112,.148],[.098,.186],[.074,.213],[.056,.232],[.046,.253],[.045,.28],
      [.05,.284],[.05,.289],[.046,.292],[.039,.291],[.036,.288],[.036,.26],
      [.055,.227],[.095,.16],[.104,.107],[.076,.046],[.04,.018],[0,.016]]
    const vessel=turn(x,y,z,body,m,42)
    vessel.scale.setScalar(k)
    room.shade(x,y,z,.38*k,.33*k,.62)
  }
  function library(living){
    const left=max(living-1.87,-.23*w+min(3,w*.36)*.5+1.03)
    const right=w*.325-.116,b=right-left,x=(right+left)/2
    if(b<.52)return
    const toe=-d+.344
    const niche=satin(oak?0x85664a:0x554138,.83)
    const trim=lamp(s.uplights*2.16)
    // Confine the three LED strips to their own slatted recess. Sampling
    // their vertical throw on the backing avoids evaluating three extra
    // area lights across the entire house, garden and mirror.
    const slat=timber.clone()
    for(const m of [niche,slat]){
      m.customProgramCacheKey=()=>'waiheke-shelf-v1'
      m.onBeforeCompile=shader=>{
        shader.uniforms.recessLevel={value:s.uplights}
        shader.fragmentShader='uniform float recessLevel;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          float shelfY=cameraPosition.y-(vec4(vViewPosition,0.)*viewMatrix).y;
          float span=shelfY<1.238?1.238-shelfY:shelfY<2.092?2.05-shelfY:shelfY-2.092;
          float glow=exp(-max(0.,span)*3.69)*smoothstep(.47,.68,shelfY);
          totalEmissiveRadiance+=vec3(1.,.54,.23)*diffuseColor.rgb*glow*recessLevel*1.85;
        `)
      }
    }
    const drawer=veneer.clone();drawer.color.multiplyScalar(.64)
    box(x,(h-.14)*.5,-d+.12,b,h-.14,.058,niche)
    const count=Math.ceil(b/.106)
    for(let i=0;i<count;i++){
      const xx=left+(i+.5)*b/count
      grain(box(xx,(h-.147)*.5,-d+.162,b/count*.61,h-.147,.046,slat),'vertical',i*.11)
    }
    panel(x,.079,toe,b-.11,.151,.303,ink)
    panel(x,.281,toe,b,.299,.409,niche)
    room.shade(x,0,toe,b*1.37,1.27,.74)
    const drawers=max(2,Math.ceil(b/.76))
    for(let i=0;i<drawers;i++){
      const xx=left+(i+.5)*b/drawers
      grain(panel(xx,.278,toe+.208,b/drawers-.007,.276,.032,drawer,.004),'vertical',xx)
      panel(xx,.37,toe+.228,.14,.009,.012,brass,.003)
    }
    const levels=[.447,1.261,2.073]
    for(let j=0;j<levels.length;j++){
      const y=levels[j]
      panel(x,y,toe,b+.02,.046,.427,timber,.006)
      if(!j)continue
      box(x,y-.026,toe+.159,b-.083,.01,.019,trim).castShadow=false
    }
    const volumes=[paper,jade,clay,dark,oat,soffit]
    for(const row of [0,1]){
      const height=levels[row]+.023
      let start=left+(row?.528:.083)*b
      for(let k=0;k<9;k++){
        const width=.034+.022*(.5+.5*sin(7.74*k))
        if(start+width>right-.09||start+width>left+b*(row?.86:.38))break
        const high=.211+.098*(.5+.5*cos(2.92*k+row*.8))
        const depth=.16+.059*(.5+.5*cos(k*1.24))
        const xx=start+width*.5,zz=toe+.02
        box(xx,height+high/2,zz,width-.002,high,depth,volumes[(row+k)%6])
        box(xx,height+high*.73,zz+depth*.5,width*.64,.007,.004,k%6===0?ink:paper)
        start+=width
      }
      if(b<1.26)continue
      const xx=left+(row?.21:.735)*b
      ceramic(xx,height,toe+.013,row?1.21:1.38,row?oat:clay)
      if(!row)room.cuttings(xx,height+.393,toe+.013,.624,28)
      ceramic(xx+.221,height,toe+.049,.68,row?jade:oat)
    }
    if(b>1.88)turn(x+.29,levels[2]+.023,toe,[[0,0],[.091,0],[.176,.06],[.204,.097],[.201,.102],[.187,.097],[.12,.044],[0,.02]],jade)
    const reflected=new T.PointLight(0xffcd8d,s.uplights*.83,2.6,1.78)
    reflected.position.set(x,1.633,toe+.5)
    root.add(reflected)
  }
  function kitchen(x,z,b){
    const rear=-d,front=rear+.729,top=.98,cap=min(h-.255,2.48)
    const pale=veneer.clone();pale.color.multiplyScalar(.91)
    const alloy=satin(0x9c855d,.28,.73)
    const edge=satin(0x27211b,.54)
    const burner=satin(0x1b201f,.24,.38)
    const pantry=min(.83,w*.27-b/2-.153)
    const overall=b+2*pantry
    box(x,.058,rear+.388,overall,.116,.513,edge)
    box(x,.46,rear+.388,b,.807,.608,edge)
    box(x,(1.646+cap)*.5,rear+.297,b,cap-1.646,.407,edge)
    panel(x,.95,rear+.412,b,.06,.693,slab,.004)
    panel(x,1.298,rear+.121,b,.642,.035,slab,.005)
    for(let i=0;i<6;i++){
      const xx=x+(i-2.5)*b/6
      grain(panel(xx,(cap+1.646)/2,rear+.518,b/6-.005,cap-1.646,.033,pale,.003),'vertical',xx)
      for(const [lo,hi] of [[.117,.391],[.402,.701],[.716,.915]]){
        grain(panel(xx,(hi+lo)/2,front,b/6-.004,hi-lo,.029,pale,.004),'vertical',xx)
      }
      panel(xx,.79,front+.023,.124,.012,.022,alloy,.003)
    }
    for(const side of [-1,1]){
      const px=x+side*(b+pantry)*.5
      box(px,(cap+.104)/2,rear+.392,pantry-.004,cap-.104,.622,edge)
      for(const sign of [-1,1]){
        const xx=px+sign*pantry*.25,pull=px+sign*.059
        grain(panel(xx,(cap+.11)/2,front,pantry*.5-.006,cap-.11,.038,pale,.004),'vertical',xx)
        rod([pull,.871,front+.063],[pull,1.467,front+.063],.0075,alloy)
        for(const yy of [.907,1.43])rod([pull,yy,front+.015],[pull,yy,front+.063],.0075,alloy)
      }
    }
    const strip=lamp(2.8*lights[1])
    box(x,1.632,rear+.321,b,.029,.423,timber)
    box(x,1.611,rear+.476,b-.074,.015,.032,strip).castShadow=false
    area(x,1.595,rear+.485,b-.09,.074,[x,.98,rear+.225],warm,lights[1]*14)
    if(!s.cut){
      area(x,cap+.038,rear+.498,overall*.94,.17,[x,h-.134,rear+.475],warm,s.cove*8.7)
      box(x,cap+.009,rear+.379,overall-.129,.016,.027,lamp(1.6*s.cove))
    }
    panel(x,top+.007,rear+.414,.789,.014,.468,burner,.005)
    for(const i of [-1,1])for(const j of [-1,1]){
      add(new T.TorusGeometry(i===1?.097:.076,.0013,5,48),dark,x+.184*i,top+.015,rear+.409+.112*j).rotation.x=PI/2
    }
    // The sink remains the shared product-selectable cut-out. Map the
    // stone continuously with both returns, with the tap clear of the cut.
    box(x,.072,z,b-.124,.144,.529,edge)
    box(x,.505,z,b,.728,.716,timber)
    const n=Math.ceil(b/.062)
    for(let i=0;i<n;i++){
      const xx=x+b*((i+.5)/n-.5)
      grain(box(xx,.497,z+.373,b/n*.72,.747,.04,pale),'vertical',xx)
    }
    const base=root.children.length
    room.island(x,top,z,b+.12,1.03,.28,0,.526,.395)
    const counter=root.children[base]
    counter.material=slab
    const uv=counter.geometry.attributes.uv,p=counter.geometry.attributes.position
    for(let i=0;i<p.count;i++)uv.setXY(i,.3+p.getX(i)/stonePitch,.4+(p.getY(i)+p.getZ(i))/stonePitch)
    for(const sign of [-1,1])panel(x+sign*(b/2+.03),.433,z,.06,.866,1.03,slab)
    room.shade(x,0,z,b*1.38,1.77,.66)
    const seat=wool(0x574437,true)
    for(let i=-1;i<=1;i++){
      const xx=x+i*b*.29,zz=z+.84
      turn(xx,0,zz,[[0,0],[.208,0],[.218,.007],[.219,.018],[.208,.028],[.048,.043],[.036,.062],
        [.034,.575],[.044,.598],[.09,.614],[.144,.626],[.144,.638],[0,.638]],dark)
      turn(xx,.621,zz,[[0,0],[.167,0],[.195,.013],[.198,.039],[.194,.05],[.172,.058],[0,.058]],timber)
      for(let k=0;k<3;k++){
        const a=k*PI*2/3
        rod([xx,.243,zz],[xx+.165*cos(a),.243,zz+.165*sin(a)],.007,alloy)
      }
      add(new T.TorusGeometry(.163,.012,8,44),alloy,xx,.243,zz).rotation.x=PI/2
      room.pad(xx,.715,zz,.417,.087,.411,seat)
      room.shade(xx,0,zz,.804,.838,.76)
    }
    room.bowl(x+b*.322,top,z)
    ceramic(x-b*.32,top,z,1.06,oat)
    room.cuttings(x-b*.32,top+.293,z,.96,11)
    if(s.pendant==='Linear'){
      const height=2.03
      panel(x,height,z,b*.78,.056,.078,alloy,.007)
      panel(x,height-.027,z,b*.76,.01,.064,edge,.003)
      box(x,height-.035,z,b*.748,.009,.053,lamp(lights[0]*3)).castShadow=false
      for(const sign of [-1,1]){
        const xx=x+sign*b*.33
        rod([xx,height+.019,z],[xx,h-.124,z],.003,ink)
        rod([xx,height+.024,z],[xx,height+.065,z],.007,alloy)
        rod([xx,h-.17,z],[xx,h-.12,z],.028,alloy)
      }
      area(x,height-.045,z,b*.74,.068,[x,.94,z],warm,lights[0]*21)
    }
  }

  function reading(x){
    x+=.024
    const z=-2.289,level=lights[2]
    const bronze=satin(0x6c512f,.32,.67),edge=satin(0x453622,.58)
    const foot=turn(x,0,z,[[0,0],[.143,0],[.15,.006],[.153,.017],[.152,.025],
      [.149,.032],[.141,.035],[.026,.038],[.02,.043],[.02,.067],[0,.068]],bronze)
    tag(foot,'reading light')
    room.shade(x,0,z,.644,.645,.63)
    rod([x,.05,z],[x,1.572,z],.011,brass)
    for(const [base,rise,r] of [[.046,.062,.018],[.822,.047,.015],[1.356,.117,.019]]){
      add(new T.CylinderGeometry(r,r,rise,24),edge,x,base+rise/2,z)
    }
    // The linen is a closed succession of curved paper ribs, slightly
    // translucent in appearance and denser at the two neck rings.
    const rings=92,n=56,shape=[],rgb=[]
    const material=wool(0xf5e3c3)
    material.vertexColors=true
    material.side=T.DoubleSide
    material.emissive.set(0xffc485)
    material.emissiveIntensity=level*1.72
    const cloth=material.map
    material.emissiveMap=cloth
    for(let j=0;j<=rings;j++){
      const a=(j/rings-.5)*2.68
      shape.push(new T.Vector2(.254*cos(a)+.0031*sin(2*PI*j/4),.166*sin(a)))
    }
    const g=new T.LatheGeometry(shape,n)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++){
      const j=i%(rings+1),b=.96-.39*abs(2*j/rings-1)**3-.24*(j%4===0)
      rgb.push(b,b,b)
      uv.setXY(i,uv.getX(i)*6,uv.getY(i)*1.422)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    const shade=add(g,material,x,1.55,z)
    shade.castShadow=false
    for(const sign of [-1,1])turn(x,1.55+sign*.162,z,[[.046,-.005],[.06,-.005],[.06,.006],[.04,.006]],bronze)
    turn(x,1.695,z,[[0,0],[.041,0],[.038,.019],[.014,.023],[.008,.037],[0,.038]],brass)
    room.line([[x+.036,1.413,z],[x+.049,1.356,z],[x+.047,1.285,z]],.0016,edge)
    add(new T.SphereGeometry(.0068,12,8),brass,x+.047,1.285,z)
    room.line([[x+.146,.013,z],[x+.181,.004,z],[x+.299,.004,z+.049],
      [x+.415,.004,z-.033],[x+.719,.004,z-.2]],.0034,dark)
    const glow=new T.PointLight(0xffc68b,level*3.45,3.9,1.82)
    glow.position.set(x,1.51,z+.11)
    root.add(glow)
  }

  function foldedThrow(x,z){
    // The cloth rises over the right arm, then drops beyond the wooden
    // end rail. Let gravity and each fold carry through to the hem.
    const guide=new T.CatmullRomCurve3([[-.416,.475],[-.302,.484],[-.252,.512],[-.23,.666],
      [-.182,.699],[-.048,.699],[.015,.656],[.027,.453],[.032,.218],[.043,.139]].map(p=>v(...p,0)))
    const nx=44,nz=46
    const g=new T.PlaneGeometry(1,1,nx,nz),{position:p,uv}=g.attributes
    const samples=guide.getSpacedPoints(nx)
    const colors=[],cover=wool(0x69714e,true,'wool')
    cover.vertexColors=true;cover.side=T.DoubleSide
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const k=i+j*(nx+1),t=i/nx,u=j/nz,node=samples[i]
      const tangent=samples[min(i+1,nx)].clone().sub(samples[max(0,i-1)]).normalize()
      const fold=.52+.48*sin(24*u+1.8*sin(4*t+u*6)+.88*cos(u*7+t*5))
      const a=.004+.019*fold**1.6+.005*sin(52*u+2*t)**2
      p.setXYZ(k,x+node.x-tangent.y*a,node.y+tangent.x*a+t**5*(.021*cos(11*u)+.046*u),
        z+.056+u*.373+.017*sin(t*6+u)+.012*cos(t*8+u*2))
      uv.setXY(k,t*3.34,u*1.4)
      const tone=(.65+.35*fold)*(j===3||j===42?1.42:1)
      colors.push(tone,tone,tone)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.computeVertexNormals()
    tag(add(g,cover),'woven arm throw')
    const strands=[],point=(i,j)=>v().fromBufferAttribute(p,i+j*(nx+1))
    for(const j of [0,nz]){
      const edge=Array.from({length:nx+1},(_,i)=>point(i,j))
      strands.push(new T.TubeGeometry(new T.CatmullRomCurve3(edge),nx,.0024,5))
    }
    for(let j=0;j<nz;j++){
      const a=point(nx,j),b=a.clone().lerp(point(nx,j+1),.5).add(v(.002,-.012,0))
      const c=b.clone().add(v(.0034*sin(3*j),-.025+.008*sin(5*j),.004*cos(j)))
      strands.push(new T.TubeGeometry(new T.CatmullRomCurve3([a,b,c]),3,.0015,4))
    }
    add(mergeGeometries(strands),oat)
    for(const g of strands)g.dispose()
  }

  function lowTable(x,z){
    room.shade(x,.015,z,1.94,1.87,.68)
    room.shade(x,.015,z,.745,.745,.84)
    const profile=[]
    for(const [r,y] of [[.184,0],[.198,.018],[.192,.049],[.126,.263],[.135,.283],[.205,.301],
      [.21,.317],[.209,.327],[0,.327]])profile.push([r,y])
    const leg=turn(x,.015,z,profile,timber,48)
    const uv=leg.geometry.attributes.uv,p=leg.geometry.attributes.position
    for(let i=0;i<p.count;i++)uv.setXY(i,uv.getX(i)*1.4,p.getY(i))
    for(let i=0;i<41;i++){
      const a=i*PI*2/41
      rod([x+.194*cos(a),.05,z+.194*sin(a)],[x+.128*cos(a),.291,z+.128*sin(a)],.0095,timber)
    }
    turn(x,.331,z,[[0,0],[.334,0],[.36,.011],[.36,.017],[0,.017]],dark)
    const top=turn(x,.346,z,[[0,0],[.452,0],[.497,.012],[.519,.025],[.523,.032],
      [.522,.044],[.519,.049],[.512,.052],[.467,.052],[0,.052]],slab,100)
    tag(top,'turned stone table')
    const dusty=wool(0x8b5f45,false,'linen'),green=wool(0x4b5143,false,'linen')
    room.shade(x-.132,.398,z+.05,.472,.398,.61)
    for(let n=0;n<2;n++){
      const b=n?.214:.259,l=n?.156:.195,t=n?.024:.031,y=.398+(n?.031:0)
      const base=root.children.length
      for(const [off,high,trim] of [[.0016,.0032,0],[t/2,t-.006,.008],[t-.0016,.0032,0]]){
        const o=panel(0,y+off,0,b-trim,high,l-trim,trim?paper:n?dusty:green,.0011)
        const uv=o.geometry.attributes.uv
        for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*6,uv.getY(i)*6)
      }
      panel(-b/2+.002,y+t/2,0,.005,t,l,n?dusty:green,.0018)
      if(n){
        for(let i=0;i<8;i++)box((i-4)*.008,y+t+.0002,.016,.002,.0005,.036+.024*sin(i*.85),oat)
      }
      const rotation=n?.04:-.29
      for(const m of root.children.slice(base)){
        m.position.applyAxisAngle(v(0,1,0),rotation).add(v(x-.144,0,z+.061))
        m.rotation.y=rotation
      }
    }
    room.coffee(x+.158,.398,z+.137,1)
    ceramic(x+.073,.398,z-.151,.88,glass)
    room.cuttings(x+.073,.642,z-.151,.692,27)
  }

  function lounge(x,z,b){
    const tx=x-.16,tz=-1.37,r=1.22
    const rug=wool(0xbca588,true)
    const g=new T.CylinderGeometry(r,r,.015,156)
    const {position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const X=p.getX(i),Z=p.getZ(i)
      uv.setXY(i,1.67*X,1.81*Z)
    }
    tag(add(g,rug,tx,.0075,tz),'flatweave rug').castShadow=false
    room.shade(tx,0,tz,r*2.41,r*2.41,.4)
    for(const cut of [.004,.014,.054,.062]){
      const edge=add(new T.TorusGeometry(r-cut,.0039,5,168),cut===.004||cut===.054?soffit:oat,tx,.014,tz)
      edge.rotation.x=PI/2
    }
    lowTable(tx,tz)
    const sage=s.fabric==='Sage linen',cloth=wool(sage?0x899579:0xe5dbcb,false,sage?'linen':'boucle')
    const flank=wool(sage?0x7f8a70:0xd6c8b3,false,sage?'linen':'boucle')
    const forest=wool(0x394b44,true,'linen'),rust=wool(0xa86239,true,'linen'),pale=wool(0xf3e3c8,true,'linen')
    const onRug=(x,z)=>Math.hypot(x-tx,z-tz)<r?.015:0
    room.shade(x,0,z,b*1.49,1.93,.71)
    room.shade(x,.015,z+.458,b*1.04,.352,.47)
    for(const sign of [-1,1])for(const fore of [-1,1]){
      const X=x+sign*(b/2-.133),Z=z+fore*.363,f=onRug(X,Z)
      tag(add(new T.CylinderGeometry(.034,.024,.137-f,22),timber,X,(.137+f)/2,Z),'supported sofa foot')
      add(new T.CylinderGeometry(.026,.024,.011,22),dark,X,f+.0055,Z)
      add(new T.CylinderGeometry(.034,.033,.014,22),brass,X,.096,Z)
      room.shade(X,f,Z,.239,.244,.72)
    }
    panel(x,.148,z,b-.077,.081,.906,timber,.016)
    panel(x,.192,z,b-.088,.016,.913,ink,.004)
    function pad(X,Y,Z,a,b,c,m,vertical=false){
      const o=room.pad(X,Y,Z,a,b,c,m)
      const g=o.geometry,{uv,position:p,color}=g.attributes
      const dim=vertical?b:c
      for(let i=0;i<p.count;i++){
        uv.setXY(i,uv.getX(i)*1.45,uv.getY(i)*1.45)
        const along=(vertical?p.getY(i):p.getZ(i))/dim
        const gain=color.getX(i)*(.78+.22*min(1,(along+.5)*3))
        color.setXYZ(i,gain,gain,gain)
      }
      const thread=o.children[0].material
      thread.map=thread.bumpMap=null
      thread.color.copy(m.color).multiplyScalar(.64)
      return o
    }
    pad(x,.243,z,b-.04,.131,.976,flank)
    pad(x,.502,z-.386,b-.038,.624,.202,flank,true)
    for(const sign of [-1,1])pad(x+sign*(b/2-.112),.431,z+.019,.224,.513,.925,flank,true)
    const count=b>2.5?3:2,span=(b-.44)/count
    for(let j=0;j<count;j++){
      const X=x+(j+.5-count*.5)*span
      pad(X,.386,z+.093,span-.011,.181,.799,cloth)
      const loose=room.pillow(X,.681+.009*sin(j*7.36),z-.157,span+.013,.517,.247,cloth,.232+.047*cos(j*5),.034*sin(j*4.2))
      loose.rotation.y=.027*cos(j*5.21)
    }
    function scatter(X,Y,Z,w,h,d,m,tilt,roll){
      const pillow=room.pillow(x+X,Y,z+Z,w,h,d,m,tilt,roll)
      const geo=pillow.geometry,{position:p,uv,color}=geo.attributes
      for(let i=0;i<p.count;i++){
        const q=p.getX(i)/w,a=p.getZ(i)/h
        const fold=max(0,1-1.97*abs(sin(q*19+4*a+X*11)))**2*(2*a)**4
        p.setY(i,p.getY(i)*(1-.21*fold+.049*sin(8*q+X)*cos(7*a)))
        const gain=color.getX(i)*(1-.24*fold-.34*max(0,a*2)**4)
        color.setXYZ(i,gain,gain,gain)
        uv.setXY(i,uv.getX(i)*1.22,uv.getY(i)*1.22)
      }
      geo.computeVertexNormals()
    }
    scatter(-b*.5+.413,.645,.101,.454,.455,.207,forest,.342,.223)
    scatter(-b*.5+.643,.568,.224,.466,.264,.164,rust,.387,-.13)
    scatter(b*.5-.409,.639,.052,.442,.429,.206,forest,.33,-.178)
    scatter(b*.5-.677,.558,.197,.413,.249,.164,pale,.389,.086)
    foldedThrow(x+b/2,z)
  }

  function complete(){
    // Bake only static local shapes into their final world transforms.
    // Picking, fire animation, leaves, the mirror and alpha masks remain
    // individual. Each compatible timber or metal run takes a single draw.
    const groups=new Map()
    for(const mesh of root.children){
      if(!mesh.isMesh||mesh.isReflector||mesh.isInstancedMesh||mesh.userData.retain||mesh.children.length)continue
      const {geometry:g,material:m}=mesh
      if(m===hearth)grain(mesh,'vertical',mesh.position.x)
      if(mesh.name||m.transparent||m.isShaderMaterial||!g.attributes.uv||!g.attributes.normal||
       Object.keys(g.attributes).length!==3||!['BoxGeometry','RoundedBoxGeometry','CylinderGeometry','TorusGeometry'].includes(g.type))continue
      const key=[m.uuid,mesh.castShadow,mesh.receiveShadow,!!g.index].join(':')
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(mesh)
    }
    for(const pieces of groups.values()){
      if(pieces.length<3)continue
      for(const item of pieces){
        item.updateMatrix()
        item.geometry.applyMatrix4(item.matrix)
      }
      const combined=mergeGeometries(pieces.map(o=>o.geometry)),first=pieces[0]
      const o=add(combined,first.material)
      o.castShadow=first.castShadow;o.receiveShadow=first.receiveShadow
      for(const item of pieces){item.geometry.dispose();item.removeFromParent()}
    }
  }
  return {floor,hearth,soffit,battens,kitchen,library,reading,lounge,complete}
}

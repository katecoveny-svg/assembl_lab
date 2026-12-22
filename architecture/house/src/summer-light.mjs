import * as T from 'three'
import {activeTextures} from './light-linen.mjs'
import {pleatPlan} from '../../../shared/design/nz-finishes.mjs'
import {windowBed} from './terrace-bed.mjs'
import {oiledTeak,easedSlab} from './summer-furnishings.mjs?v=terrace12'

// Studio-only IBL. Natural sky and ground radiance supply diffuse bounce
// and blur progressively across roughness levels. The hot solar disc was
// capped at 16 in scene-linear space; the shadow-casting sun is separate.
// Source: Poly Haven, Sundowner Overlook (CC0), 2x2 linear box downsample.
import {filteredLight} from './filtered-light.mjs'
let panorama,loading
export function installLight(renderer,scene){
  const sky=panorama,filtered=filteredLight(renderer,scene.environment===sky?sky:null)
  if(!filtered)return
  scene.environment=panorama=filtered.texture
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    if(scene.environment===filtered.texture)scene.environment=sky
    panorama=sky
    filtered.dispose()
  },{once:true})
  performance.mark('tent-filtered-light')
}
const defaults=new WeakMap()
export function warmLight(){return loading??=readLight()}
async function readLight(){
  try{
    const {HDRLoader}=await import('three/addons/loaders/HDRLoader.js')
    const source=await activeTextures()
    let map
    if(source){
      const {data,width,height,type,colorSpace,magFilter,minFilter,flipY}=new HDRLoader().parse(source.sky)
      map=new T.DataTexture(data,width,height,T.RGBAFormat,type)
      Object.assign(map,{colorSpace,magFilter,minFilter,flipY,needsUpdate:true})
    }else map=await new HDRLoader().loadAsync(new URL('../materials/sundowner-512.hdr',import.meta.url).href)
    map.mapping=T.EquirectangularReflectionMapping
    panorama=map
  }catch{ /* Keep the studio's procedural radiance if offline. */ }
}
export function terraceLight(s,summer,{renderer,scene,sky,sun,ambient,invalidate}){
  let d=defaults.get(scene)
  if(!d){
    d={map:scene.environment,hemi:ambient.color.clone(),ground:ambient.groundColor.clone()}
    defaults.set(scene,d)
  }
  const day=s.time==='Daylight',gold=s.time==='Golden hour'
  // A slow download can finish after the first orbital frame. Only the
  // most recent build of this scene may apply its sky and light levels.
  const current=d.build={}
  if(!panorama&&loading&&!summer&&s.type==='Waiheke Tent House'){
    loading.then(()=>{
      if(!panorama||current!==d.build)return
      scene.environment=panorama
      scene.environmentIntensity=day?1.08:gold?.83:.31
      ambient.intensity*=.77
      invalidate?.()
    })
  }
  if(!summer){
    // Reuse the local HDR across the house variants. The key remains
    // directional, with noticeably cooler skylight and warm floor bounce.
    scene.environment=panorama??d.map
    scene.environmentRotation.y=day?1.14:-.98
    if(panorama)scene.environmentIntensity=day?1.06:gold?.83:.31
    ambient.color.set(day?0xe2efff:gold?0xc7d8ee:0x8fa5d1)
    ambient.groundColor.set(day?0xc3ae94:gold?0xca9e79:0x735953)
    if(panorama)ambient.intensity*=.77
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=day?(s.type==='Waiheke Tent House'?.92:.94):gold?1:1.06
    sun.shadow.radius=day?2.15:2.65
    sun.shadow.normalBias=.004
    return
  }
  // Three prefilters an equirectangular scene environment to CubeUV PMREM.
  if(panorama){
    scene.environment=panorama
    scene.environmentRotation.y=-.98
    scene.environmentIntensity=day?1.31:gold?.89:.44
  }
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=day?.93:gold?.99:1.07
  ambient.color.set(day?0xdfeafa:gold?0xc1d3ee:0x8798c7)
  ambient.groundColor.set(day?0xc7b19a:gold?0xd5a37c:0x7b5e58)
  ambient.intensity=day?.67:gold?.58:.43
  sun.position.set(day?7.1:5.6,day?9.8:3.45,day?5.2:9.4)
  sun.intensity=day?3.45:gold?3.2:.09
  sun.color.set(day?0xfff5e3:gold?0xffce93:0xb8cdfd)
  sun.shadow.radius=day?2.1:2.85
  sun.shadow.normalBias=.003
  // Keep the foreground clear. Passing showers add their own extinction.
  scene.fog.density=day?.0068:gold?.0084:.011
  scene.fog.color.set(day?0xb4c9d2:gold?0xabb6ba:0x3a424f)
  const grade=sky.material.onBeforeCompile
  sky.material.onBeforeCompile=shader=>{
    grade(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',
      'gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))),.065);\n#include <colorspace_fragment>')
  }
}

// Rippling pleats are modeled in metres. Warp, header, lower hem and
// fold self-occlusion follow fabric coordinates, not a screen-space image.
export function drapes(s,{add,box}){
  const w=s.width*.21, x=-s.width*.365
  const top=s.height-.147,height=top-.374
  const material=new T.MeshPhysicalMaterial({color:s.fabric==='Sage linen'?0x999984:0x837669,
    side:T.DoubleSide,roughness:.96,vertexColors:true,sheen:.40,sheenColor:0xdad2bd})
  const edge=new T.MeshStandardMaterial({color:0x433e37,roughness:.74})
  box(x,top,-.177,w+.079,.034,.027,edge)
  recessedShutters(s,add,box,w,x)

  const width=w*.5+.072
  const {count,amplitude}=pleatPlan(width)
  for(const side of [-1,1]){
    const geo=new T.PlaneGeometry(1,1,count*16,22)
    const p=geo.attributes.position,uv=geo.attributes.uv,col=[]
    for(let j=0;j<p.count;j++){
      const a=uv.getX(j),u=side>0?a:1-a,v=uv.getY(j),fall=1-v
      // The structured header relaxes towards the hem. Bias and slub
      // variation are visual details independent of the reference pitch.
      const t=u*count*Math.PI*2+fall*(.57*Math.sin(16*u+side*2)+.34*Math.cos(4*v+9*u)+.077*Math.sin(v*11+21*u))
      const fold=Math.cos(t)
      const wave=fold+fall*(.19*Math.cos(t*2+.77)+.045*Math.cos(t*3.8+6*v))
      const z=amplitude*wave*(1+fall*(.19*Math.sin(13*u+.8*fall)+.08*Math.cos(u*21)))
      p.setXYZ(j,side*(u*width-.01+.011*Math.sin(v*4.2+side)),height*v+.009*wave*fall**4,z+side*.005)
      const hem=v<.046||v>.95||u<.02?.82:1
      const slub=.986+.014*Math.sin(u*711+v*3.7)
      const shade=(.73+.24*wave)*hem*(1-.32*v**5)*slub
      col.push(shade,shade,shade)
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
    geo.computeVertexNormals()
    add(geo,material,x,.374,-.185)
  }
}

// Direction-independent contact attenuation on the deck below the actual
// kitchen, chair feet, pergola shoes and table. It augments moving shadows;
// all other views, including an explicitly selected product board, share it.
let contactMap
export function groundTerrace(s,{add}){
  const w=s.width, d=s.deck
  if(!contactMap){
    const n=128,data=new Uint8Array(n*n*4)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const u=2*(i+.5)/n-1,v=2*(j+.5)/n-1
      data.set([255,255,255,Math.round(255*Math.max(0,1-u*u-v*v)**3)],(j*n+i)*4)
    }
    contactMap=new T.DataTexture(data,n,n)
    contactMap.magFilter=contactMap.minFilter=T.LinearFilter
    contactMap.needsUpdate=true
  }
  const patches=[]
  const mark=(x,z,a,b,alpha)=>patches.push([x,z,a,b,alpha])
  const x=-w*.235,z=d*.60,prep=-w*.435
  for(let i=0;i<7;i++)mark(prep-.24+.25*i,d*.49,.94,1.12,.54)
  mark(prep+.51,d*.49,3.6,1.86,.24)
  mark(x,z,3.18,2.72,.41)
  if(s.bed!=='Clear'){
    const bed=windowBed(s)
    for(let i=0;i<7;i++)mark(bed.x+bed.width*(i/7-.43),d-.493,.92,1.07,.35)
  }
  for(const side of [-1,1]){
    const cx=x+(side>0?.207:-.235),cz=z+side*.615
    mark(cx,cz,1.38,1.23,.29)
    for(const k of [-1,1]){
      mark(x+side*.6,z+k*.286,.22,.23,.61)
      mark(x+side*.6,z+k*.286,.50,.50,.19)
      for(const end of [-1,1]){
        mark(cx+k*.201,cz+end*.173,.16,.16,.63)
        mark(cx+k*.201,cz+end*.173,.32,.32,.19)
      }
    }
    for(const pz of [.76,d-.32])mark(x+side*Math.min(2.55,w*.188)/2,pz,.49,.49,.59)
  }
  for(let i=0;i<20;i++)mark(w*(i/19-.5),0,2.72,1.02,.31)
  const geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const mat=new T.MeshBasicMaterial({map:contactMap,color:0x1d110a,transparent:true,depthWrite:false,toneMapped:false})
  const mesh=new T.InstancedMesh(geo,mat,patches.length)
  const alpha=[]
  patches.forEach(([x,z,a,b,k],i)=>{
    mesh.setMatrixAt(i,new T.Matrix4().makeScale(a,1,b).setPosition(x,-.0045,z))
    alpha.push(k)
  })
  geo.setAttribute('attenuation',new T.InstancedBufferAttribute(new Float32Array(alpha),1))
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float attenuation; varying float vShade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShade=attenuation;')
    shader.fragmentShader='varying float vShade;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a*=vShade;')
  }
  const tmp=add(geo,mat)
  tmp.parent.add(mesh);tmp.removeFromParent()
}

export function weatheredDeck(s,{add,box,finish}){
  const w=s.width,d=s.deck,n=Math.ceil(d/.134)
  const mat=oiledTeak(0xb9bbc3)
  mat.roughness=.94
  mat.vertexColors=true
  const pos=[],uv=[],nor=[],rgb=[],idx=[]
  // One indexed mesh. Individual lengths, recessed joints, eccentric end
  // matches, weathering per piece, and grain UVs in board coordinates.
  for(let row=0;row<n;row++){
    const depth=d/n-.004
    let left=-w/2
    for(let j=0;left<w/2;j++){
      const right=Math.min(w/2,left+(j===0?1.29+row%5*.54:3.68))
      const length=right-left-.004, tone=.70+.10*Math.sin(341*row+j*38)
      const g=new T.BoxGeometry(length,.042,depth)
      const p=g.attributes.position,normal=g.attributes.normal,offset=pos.length/3
      for(let k=0;k<p.count;k++){
        const x=p.getX(k),y=p.getY(k),z=p.getZ(k)
        pos.push((left+right)/2+x,y-.027,(row+.5)*d/n+z)
        nor.push(normal.getX(k),normal.getY(k),normal.getZ(k))
        uv.push(.49*(x+y*.25)+row*.399,.62*(z+y)+row*.247+j*.11)
        rgb.push(tone*.83,tone*.91,tone)
      }
      for(const i of g.index.array)idx.push(i+offset)
      left=right
    }
  }
  const g=new T.BufferGeometry()
  for(const [key,values,size] of [['position',pos,3],['color',rgb,3],['normal',nor,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(values,size))
  g.setIndex(idx);const boards=add(g,mat)
  box(0,-.083,d*.5,w,.069,d,finish('#282622'))
  return boards
}

// A pair of wooden blinds in the bedroom reveal. The right-hand blind is
// partly lifted to expose the drape, the left shields the service area.
function recessedShutters(s,add,box,width,x){
  const timber=oiledTeak(0xb9a891)
  const tape=new T.MeshStandardMaterial({color:0x6f604e,roughness:.84})
  const top=s.height-.25, low=.486
  const full=Math.ceil((top-low)/.067)
  const pitch=(top-low)/full
  const span=width*.5-.079
  const slat=easedSlab(span,.009,.074,.009,.0014)
  const u=slat.attributes.uv, p=slat.attributes.position
  for(let j=0;j<p.count;j++)u.setXY(j,p.getX(j),p.getZ(j)+p.getY(j))
  const lifted=Math.round(full*.38)
  const blinds=new T.InstancedMesh(slat,timber,full+lifted)
  const pose=new T.Object3D()
  let index=0
  for(const side of [-1,1]){
    const cx=x+side*width*.25, n=side<0?full:lifted, bottom=top-n*pitch
    const tilt=side<0?-.73:-.46
    for(let j=0;j<n;j++){
      pose.position.set(cx,top-(j+.5)*pitch,-.062)
      pose.rotation.x=tilt
      pose.updateMatrix()
      blinds.setMatrixAt(index,pose.matrix)
      const k=.79+.155*Math.sin(j*11.5+side*3.3)
      blinds.setColorAt(index++,new T.Color(k,k*.96,k*.90))
    }
    box(cx,top,-.064,span,.038,.081,timber)
    box(cx,bottom,-.064,span,.024,.078,timber)
    for(const a of [-1,1])box(cx+a*.34*span,(bottom+top)/2,-.026,.012,top-bottom,.002,tape)
    // Compressed slat ends stack just above the lifted bottom rail.
    if(side>0)for(let i=1;i<=5;i++)box(cx,bottom+i*.011,-.064,span,.009,.072,timber)
  }
  // Same parent as the existing cloth. No per-slat scene traversal.
  const anchor=add(slat,timber,0,0,0)
  anchor.parent.add(blinds);anchor.removeFromParent()
  blinds.castShadow=blinds.receiveShadow=true
}

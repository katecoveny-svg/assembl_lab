// Live, world-space foliage. One small set of reusable plants per species,
// rooted at the designer's marks. No quads turned towards the camera.
import * as T from '../lab/v3/r187/three.mjs'

const {PI,cos,sin,sqrt}=Math, turn=2.39996323
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const radial=(a,r,y=0)=>V(r*cos(a),y,r*sin(a))
const up=V(0,1,0),colour=hex=>new T.Color(hex)
function random(seed){
  let x=seed|0
  return ()=>((x=(Math.imul(1664525,x)+1013904223)>>>0)/4294967296)
}

// blade.xy is a local vein coordinate. Its third component distinguishes
// wood from thin tissue and its fourth is the local flexibility.
function surface(){
  const xyz=[],rgb=[],blade=[],indices=[]
  function push(p,tone,light=1,u=0,v=0,tissue=0,flex=0){
    xyz.push(p.x,p.y,p.z)
    rgb.push(light*tone.r,light*tone.g,light*tone.b)
    blade.push(u,v,tissue,flex)
    return xyz.length/3-1
  }
  function strip(i,j){indices.push(i,j,i+1,j,j+1,i+1)}
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setAttribute('blade',new T.Float32BufferAttribute(blade,4))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.computeBoundingBox()
    const h=1/g.boundingBox.max.y
    g.scale(h,h,h)
    g.computeBoundingSphere()
    g.boundingSphere.radius+=.15
    return g
  }
  // Cross-shaped rachides retain a silhouette even when viewed edge on.
  function stalk(curve,width,tone,n,shade,round=false){
    let last,across
    for(let i=0;i<=n;i++){
      const t=i/n,o=curve(t)
      const axis=curve(Math.min(1,t+.001)).sub(curve(Math.max(0,t-.001))).normalize()
      if(!across)across=axis.clone().cross(V(0,0,1)).normalize()
      const normal=axis.clone().cross(across).normalize()
      across=normal.clone().cross(axis).normalize()
      const r=width*(1-.87*t),light=shade*(.67+.42*t)
      if(round){
        for(let j=0;j<3;j++){
          const a=j*2*PI/3
          const at=push(o.clone().addScaledVector(across,r*cos(a)).addScaledVector(normal,r*sin(a)),tone,light*(.81+.17*j))
          if(i){
            const next=j===2?at-2:at+1
            indices.push(at-3,at,next,next,next-3,at-3)
          }
        }
      }else{
        const j=push(o.clone().addScaledVector(across,r),tone,light)
        push(o.clone().addScaledVector(across,-r),tone,light*.83)
        push(o.clone().addScaledVector(normal,r*.85),tone,light*.82)
        push(o.clone().addScaledVector(normal,-r*.85),tone,light*.96)
        if(i){strip(last,j);strip(last+2,j+2)}
        last=j
      }
    }
  }
  // A bent, tapering lamina. The two shoulders turn independently
  // towards the light. Local coordinates survive the bend for venation.
  function leaf(base,end,side,width,tone,shade,tissue){
    if(tissue===2){
      // Narrow sickle-shaped pinnae with a widened upper shoulder.
      // In cross light their two margins catch different highlights.
      const p=push(base,tone,shade*.48,0,0,2)
      for(const t of [.17,.44,.72]){
        const mid=base.clone().lerp(end,t)
        mid.y+=width*.78*4*t*(1-t)
        const hook=.78*t*t
        for(const dir of [-1,1]){
          const edge=dir<0 ? (t<.2?.8:t<.5?.89:.47) : (t<.2?1:t<.5?.79:.42)
          const v=mid.clone().addScaledVector(side,width*(hook+dir*edge))
          v.y+=width*(dir*.31*(.4-t)-.12*edge)
          push(v,tone,shade*(.70+.43*t+.08*dir),dir,t,2,.24*t)
        }
      }
      push(end.clone().addScaledVector(side,width*.78),tone,shade*1.19,0,1,2,.28)
      indices.push(p,p+1,p+2)
      strip(p+1,p+3);strip(p+3,p+5)
      indices.push(p+5,p+7,p+6)
      return
    }
    const w=width*.88,first=.30,second=.70
    const curve=(t,a)=>{
      const p=base.clone().lerp(end,t)
      p.y+=w*.48*4*t*(1-t)
      return p.addScaledVector(side,w*(a+.22*t*t))
    }
    const i=push(base,tone,shade*.44,0,0,tissue)
    const spread=.88,tip=.94
    push(curve(first,-spread),tone,shade*.76,-spread,first,tissue,.06)
    push(curve(first,spread),tone,shade*.94,spread,first,tissue,.06)
    push(curve(second,-tip),tone,shade*.91,-tip,second,tissue,.15)
    push(curve(second,tip),tone,shade*1.07,tip,second,tissue,.15)
    push(curve(1,0),tone,shade*1.26,0,1,tissue,.28)
    indices.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4,i+3,i+5,i+4)
  }
  return {push,strip,stalk,leaf,finish,indices}
}

// Integrate each arch from the sheathing base to the papery tip. Older
// Carex blades curl out and over, leaving the inner growth more upright.
function tussock(mesh,r,compact,carex){
  const count=carex?(compact?30:57):(compact?6:12)
  const steps=carex?(compact?4:5):2
  const green=colour(carex?0x52682f:0x426033)
  const fresh=colour(carex?0xacb560:0xa6bd59)
  const straw=colour(carex?0xc58138:0xb29856)
  const amber=.35+.63*r()
  for(let i=0;i<count;i++){
    const age=sqrt((i+r())/count),a=i*turn+.34*r()
    const slope=age*(carex?.65:.62)+.06*r()
    const arc=(carex?2.41:.91)*age**1.8+.21*r()
    const reach=(.78+.32*r())*(carex?1:1.12-.41*age)
    const root=radial(a,(carex?.22:.34)*age,-.012)
    const twist=.72*r()-.36,roll=PI*r(),bend=r()-.5
    const w=(carex?.009:.018)*(compact?1.35:1)*(.64+.62*r())
    const tone=green.clone().lerp(fresh,r()*.66)
    const dried=carex?amber*age**2:age>.94?.33:.04
    const gain=(.62+.62*r())*(1.07-age*.16)
    let previous
    for(let j=0;j<=steps;j++){
      const t=j/steps,theta=slope+arc*t**1.2
      if(j){
        const mid=(j-.5)/steps,angle=slope+arc*mid**1.2
        root.add(radial(a+twist*mid,sin(angle)*reach/steps,cos(angle)*reach/steps))
        root.y=Math.max(.017,root.y)
      }
      const diffuse=tone.clone().lerp(straw,Math.min(1,dried*(.41+.9*t)+(carex?.15:.06)*t**6))
      const light=gain*(.16+.98*sqrt(t))
      if(j===steps){
        const tip=mesh.push(root,diffuse,light,0,1,1,1)
        mesh.indices.push(previous,tip,previous+1)
        continue
      }
      const az=a+twist*t,rot=roll+bend*t*2.8
      const cross=radial(az+PI/2,cos(rot)).addScaledVector(radial(az,cos(theta),-sin(theta)),sin(rot))
      const width=w*(1-.71*t**2)
      const left=mesh.push(root.clone().addScaledVector(cross,-width),diffuse,light*.78,-1,t,1,t*t)
      mesh.push(root.clone().addScaledVector(cross,width),diffuse,light*1.09,1,t,1,t*t)
      if(j)mesh.strip(previous,left)
      previous=left
    }
  }
}

// Interpolate along the actual low-poly stem, including between samples.
function attached(path,n,t){
  const u=t*n,i=Math.min(n-1,Math.floor(u))
  return path(i/n).lerp(path((i+1)/n),u-i)
}

// Ground fern. Pinnae grow in alternating rows along the bent rachis.
// New fronds rise curled from the heart, old tips fall under their weight.
function fern(mesh,r,compact,bed=false){
  const fronds=compact?6:9,pairs=compact?12:15,steps=compact?8:11
  for(let f=0;f<fronds;f++){
    const age=(f+.29+.42*r())/fronds,a=f*turn+.51*r()
    const span=(.4+.73*age)*(.92+.17*r())*(bed?.86:1)
    const rise=.99-.28*age+.20*r(),drop=.073+(.50+.16*r())*age**1.8+(bed?.09*age:0)
    const lean=.43*(r()-.5),roll=.71*(r()-.5)
    const tone=bed?colour(0x254530).lerp(colour(0x9eb94e),.77*(1-age)**1.46+.096*r()):
      colour(0x194437).lerp(colour(0x789954),.72*(1-age)+.14*r())
    const petiole=colour(0x536224).lerp(colour(0x756335),age)
    const curve=t=>radial(a+lean*t,span*t*(.65+.35*t),rise*(1-(1-t)**2.38)-drop*t**2.86)
    mesh.stalk(curve,.009,petiole,steps,.99-.16*age)
    for(let i=0;i<pairs;i++)for(const side of [1,-1]){
      const u=(i+(side===1?.22:.62))/pairs
      const t=.21+.776*(1.25*u-.25*u*u)
      const o=attached(curve,steps,t)
      const tangent=curve(t+.001).sub(curve(t-.001)).normalize()
      const lateral=radial(a+lean*t+PI*.5,side)
      const normal=lateral.clone().cross(tangent).multiplyScalar(side).normalize()
      const len=(bed?.202:.184)*sin((u*.96+.039)*PI)**.61*(1.18-.54*u)*(.81+.28*r())
      const end=o.clone().addScaledVector(lateral,len).addScaledVector(tangent,len*(.30+.63*u))
      if(bed)end.y+=len*(.24-.52*age+.13*sin(f+u*5))
      end.y+=len*(roll*side-.23*age+.10*r())
      const across=tangent.clone().addScaledVector(lateral,-.33-.27*u).addScaledVector(normal,.36*side+.42*roll).normalize()
      const shade=(.68+.44*r())*(.81+.23*(1-age))
      mesh.leaf(o,end,across,Math.min(bed?.028:.022,len*.17)*(compact?1.12:1),tone,shade,2)
    }
  }
  // An unrolling crozier with a narrowing spiral, carried by a round stem.
  for(let k=0;k<(compact?1:2);k++){
    const a=turn*k+.72*r(),h=.52+.26*r()
    const curl=t=>{
      const angle=Math.max(0,t-.58)*20
      const radius=.045*(1-angle*.092)
      return radial(a,.049*Math.min(t/.58,1)+.045-cos(angle)*radius,h*Math.min(t/.58,1)+sin(angle)*radius)
    }
    mesh.stalk(curl,.009,colour(0x889952),compact?14:18,1,true)
  }
}

// Broad-leaved hebe. Shoots fork from a woody scaffold, and each
// successive opposite pair turns a quarter turn as the internodes close.
function hebe(mesh,r,compact){
  const limbs=compact?6:8,shoots=compact?4:5,nodes=compact?4:6
  const bark=colour(0x644931),stalk=colour(0x6b682e)
  for(let k=0;k<limbs;k++){
    const a=k*turn+.23*r(),age=k/limbs
    const span=.13+.42*age,reach=.73-.34*age+.06*r()
    const bough=t=>radial(a+.32*(1-t),span*t**1.44,reach*t)
    mesh.stalk(bough,.026,bark,3,.85,true)
    for(let s=0;s<shoots;s++){
      const o=attached(bough,3,.39+.61*(s+1)/shoots)
      const heading=a+(s%2?1:-1)*(.55+.19*s)+.4*r()
      const height=.31+.12*r(),spread=.18+.14*r()
      const shoot=t=>o.clone().add(radial(heading,spread*t,height*t))
      mesh.stalk(shoot,.008,stalk,1,.78)
      for(let j=0;j<nodes;j++){
        const n=j/(nodes-1),t=.12+.88*(1-(1-n)**1.23)
        const origin=shoot(t),axis=heading+PI*j/2+.24*r()
        const shade=(.42+.53*t)*(.84+.27*r())
        for(const side of [0,PI]){
          const hue=colour(0x204938).lerp(colour(0x87ac4b),n**3*.61+.14*r())
          const size=(.101+.048*r())*(1-.34*n**4)
          const angle=axis+side
          const end=origin.clone().add(radial(angle,size,size*(.17+n*.81)))
          const cross=radial(angle+PI/2,1,.51*(r()-.5))
          mesh.leaf(origin,end,cross,size*.351,hue,shade,3)
        }
      }
    }
  }
}

// Deform in instance space, with a continuous field sampled in metres.
// Use the same transforms for directional shadows so newly painted shoots
// neither cast full-sized shadows immediately nor slide off their roots.
function growth(shader,wind){
  shader.uniforms.gardenSeconds=wind
  shader.vertexShader=`
    attribute vec4 blade;
    attribute vec2 emergence;
    uniform float gardenSeconds;
    varying vec3 vBlade;
  `+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vBlade=blade.xyz;
    vec2 samplePosition=(instanceMatrix*vec4(position,1.)).xz;
    float sprout=clamp((gardenSeconds-emergence.x)/.96,0.,1.);
    float rise=smoothstep(0.,.93,sprout);
    float openFan=smoothstep(.06,1.,sprout);
    float top=max(0.,position.y);
    float phase=1.77*gardenSeconds+dot(samplePosition,vec2(1.1,-.34));
    float gust=.61+.31*sin(.43*phase+.22*gardenSeconds)+.08*sin(phase*2.17);
    float sweep=sin(phase)+.33*sin(phase*2.7+samplePosition.y*2.9);
    float flutter=sin(4.7*gardenSeconds+emergence.y*49.+dot(samplePosition,vec2(3.3,-6.2))-1.4*blade.w);
    vec2 travel=vec2(.33+sweep,.47*sweep+.16*flutter)*top*top;
    travel+=blade.w*vec2(.36*flutter+.37*sweep,.19*flutter+.1*sweep);
    mat2 yaw=mat2(instanceMatrix[0].xz,instanceMatrix[2].xz);
    transformed.xz+=gust*emergence.y*(travel*yaw)/length(yaw[0]);
    transformed.y+=blade.w*emergence.y*(.073*flutter-.068*sweep*sweep);
    transformed*=vec3(.27*rise+.73*openFan,rise,.27*rise+.73*openFan);
  `)
}

// Re-use the renderer's shadowed directional irradiance for backlighting.
// The leaf is opaque to the depth buffer, including at grazing angles.
function tissue(shader){
  const chunk=T.ShaderChunk.lights_fragment_begin
  const start=chunk.indexOf('getDirectionalLightInfo(')
  const at=chunk.indexOf('RE_Direct(',start)
  const scatter=`
    #if UNROLLED_LOOP_INDEX == 0
      float facingSun=saturate(dot(-geometryViewDir,directLight.direction));
      float back=saturate(dot(-geometryNormal,directLight.direction));
      float wax=pow(saturate(dot(reflect(-directLight.direction,geometryNormal),geometryViewDir)),24.);
      float thin=step(.5,vBlade.z)*(vBlade.z<1.5?.52+.21*vBlade.y:vBlade.z<2.5?.57:.43);
      float scatter=thin*back*(.48+.81*facingSun*facingSun);
      vec3 through=diffuseColor.rgb*vec3(1.07,1.,.51)*scatter;
      float sheen=thin*wax*(vBlade.z>2.5?.29:.095);
      reflectedLight.directDiffuse+=(through+vec3(sheen))*directLight.color*RECIPROCAL_PI;
    #endif
  `
  const leaf=`
    float across=abs(vBlade.x),along=vBlade.y;
    float px=fwidth(vBlade.x), py=fwidth(along);
    if(vBlade.z>.5){
      float nearView=1.-smoothstep(.10,.54,px);
      float vein=1.-smoothstep(.01,.085+.25*px,across);
      float wave=along*(vBlade.z<2.5?10.:6.)-across*(1.38-.62*across);
      float veinlet=1.-smoothstep(.015,.108,abs(fract(wave+.5)-.5));
      float fade=1.-smoothstep(.018,.069,py);
      float striae=fade*(veinlet*.25+.068*cos(6.28*wave));
      if(vBlade.z<1.5){
        // Parallel ribs running into the papery margin of a rolled blade.
        // Keep the broad fold after individual fibres fall below a pixel.
        float rib=sin(27.*across+1.6*along)+.44*cos(46.*across-.7*along);
        striae=rib*.11*(1.-smoothstep(.033,.12,px));
        diffuseColor.rgb*=1.+vec3(.22,.17,.11)*(across-.4)*(1.-smoothstep(.24,1.65,px));
      }
      diffuseColor.rgb*=1.+vec3(1.,.72,.37)*nearView*(.52*vein*(1.-.47*along)+striae+.17*across*across);
    }
  `
  shader.fragmentShader='varying vec3 vBlade;\n'+shader.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n'+leaf)
  if(start>=0&&at>=0)shader.fragmentShader=shader.fragmentShader.replace(
    '#include <lights_fragment_begin>',chunk.slice(0,at)+scatter+chunk.slice(at))
}

// CPU templates only. Cloned geometry owns per-bed emergence data.
const templates=new Map()
const settings={
  grass:{build:(m,r,c)=>tussock(m,r,c,false),bend:.113},
  sedge:{build:(m,r,c)=>tussock(m,r,c,true),bend:.085},
  fern:{build:fern,bend:.049},
  shrub:{build:hebe,bend:.031}
}
export function greenery(group,plants,wind,compact=false,bedGrass=null){
  const batches=new Map(),variants=compact?2:3
  for(const plant of plants){
    const {kind,x,y,z,h,seed}=plant
    if(!Object.hasOwn(settings,kind)||!Number.isFinite(x+y+z+h)||h<=0)continue
    const id=Number.isFinite(seed)?Math.round(seed*10007):
      Math.imul(Math.round(x*1000),5279)^Math.imul(Math.round(z*1000),17431)
    const variant=Math.abs(id)%variants,key=kind+variant
    if(!batches.has(key))batches.set(key,{kind,variant,list:[]})
    batches.get(key).list.push({plant,id})
  }
  if(!batches.size)return
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  material.customProgramCacheKey=()=>compact?'bloom-foliage-low':'bloom-foliage'
  material.onBeforeCompile=shader=>{growth(shader,wind);tissue(shader)}
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  depth.customProgramCacheKey=()=>'bloom-growth-depth'
  depth.onBeforeCompile=shader=>growth(shader,wind)
  const transform=new T.Object3D(),tint=new T.Color()
  for(const [key,{kind,variant,list}] of batches){
    const {build,bend}=settings[kind],template=key+(compact?'-mobile':'-desktop')+(bedGrass?'-bed':'')
    if(!templates.has(template)){
      const mesh=surface()
      const generate=bedGrass&&kind==='grass'?bedGrass:build
      generate(mesh,random(8371+11939*variant),compact,!!bedGrass)
      templates.set(template,mesh.finish())
    }
    const geometry=templates.get(template).clone()
    const emergence=new Float32Array(2*list.length)
    geometry.setAttribute('emergence',new T.InstancedBufferAttribute(emergence,2))
    const batch=new T.InstancedMesh(geometry,material,list.length)
    batch.name=key
    batch.customDepthMaterial=depth
    batch.castShadow=kind!=='grass'||!compact
    batch.receiveShadow=true
    list.forEach(({plant,id},j)=>{
      const {x,y,z,h,born}=plant,r=random(Math.imul(id,905983)+13933)
      transform.position.set(x,y,z)
      transform.rotation.y=2*PI*r()
      const width=h*(.79+.37*r())
      transform.scale.set(width,h,width)
      transform.updateMatrix()
      batch.setMatrixAt(j,transform.matrix)
      const warmth=(r()-.5)*.36+.10*sin(.95*x-.82*z)
      const value=.88+.24*r()+.08*cos(.72*x+1.18*z)
      batch.setColorAt(j,tint.setRGB(1+warmth,1+.12*warmth,.99-warmth*.62).multiplyScalar(value))
      emergence[2*j]=Number.isFinite(born)?born:-100
      emergence[2*j+1]=bend*(.77+.38*r())
    })
    group.add(batch)
  }
}

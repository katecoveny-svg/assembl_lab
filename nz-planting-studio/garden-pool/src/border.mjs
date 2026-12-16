// Courtyard nursery. Keep detailed specimens out of the shared plant library
// until they have been reviewed in the other landscapes.
import * as T from 'three'
import {random} from '../../../shared/garden/random.mjs'
import {treeFerns} from '../../../shared/garden/fern.mjs'
import {plant} from '../../../shared/garden/plants.mjs?v=coastal2'

// Unpack the woodland generator once per seed. Store each surface with its
// local transform, so the nursery can instance it across an editable bed.
function mamaku(seed,wind){
  const staging=new T.Group()
  const add=(geometry,material,x=0,y=0,z=0)=>{
    const part=new T.Mesh(geometry,material)
    part.position.set(x,y,z)
    staging.add(part)
    return part
  }
  treeFerns(add,[[0,0,0,seed%2?2.37:3.21,seed%2?1.74:2.08]],seed*53)
  return staging.children.map(part=>{
    const {geometry,material}=part
    part.updateMatrix()
    const local=part.matrix.clone()
    if(part.isInstancedMesh){
      // Ribs and pinnae use the same crown-space bend. Clone the rib
      // material because the stationary skirt also uses it.
      const crownMaterial=material.clone()
      crownMaterial.onBeforeCompile=material.onBeforeCompile
      breeze(crownMaterial,wind,'crown',.064)
      part.getMatrixAt(0,local)
      part.dispose()
      return {geometry,material:crownMaterial,local}
    }
    return {geometry,material,local}
  })
}

// Fine arching Carex testacea. Integrate the tangent so each blade keeps
// its length as the tip bends down. Crowded inner blades stay olive green;
// the outer skirt bleaches to bronze and curls back onto the soil.
function sedge(seed,wind,bronze=false,border=false){
  const rand=random(seed*19171),xyz=[],colors=[],indices=[],motion=[]
  const {sin,cos,PI}=Math
  const segments=border?7:12
  for(let i=0;i<(border?215:440);i++){
    const maturity=Math.sqrt(rand()),a=i*2.39996+.46*rand()
    const reach=.54+.26*rand()+.09*maturity
    const lean=.025+.53*maturity+.14*rand()
    const bend=.26+1.95*maturity+.45*rand()
    const twist=rand()-.5,roll=rand()*PI
    const width=(.0021+.002*rand())*(border?1.48:1)
    const root=.126*maturity
    let x=root*cos(a),y=-.008,z=root*sin(a)
    const olive=new T.Color(0x65712e).lerp(new T.Color(0x433214),maturity*.76)
    const bronze=new T.Color([0xbb6630,0xd69647,0xe2b572,0xa77132,0xb7883c][i%5])
    const fade=.5+.68*rand()
    for(let j=0;j<=segments;j++){
      const t=j/segments,theta=lean+bend*t**1.28,az=a+t*twist
      if(j){
        x+=cos(az)*sin(theta)*reach/segments
        z+=sin(az)*sin(theta)*reach/segments
        y=Math.max(.006,y+cos(theta)*reach/segments)
      }
      const hue=olive.clone().lerp(bronze,Math.min(1,(maturity*.8+t*.53)**2*t))
      const half=width*(1-.98*t**3),r=roll*sin(t*3.4+2*a)
      const u=half*cos(r),v=half*sin(r)
      const n=xyz.length/3
      for(const side of [-1,1]){
        xyz.push(x+side*(u*sin(az)+v*cos(az)*cos(theta)),
          y-side*v*sin(theta),z+side*(-u*cos(az)+v*sin(az)*cos(theta)))
        const light=(.16+.88*Math.sqrt(t))*fade*(1+side*.09)
        colors.push(hue.r*light,hue.g*light,hue.b*light)
        motion.push(t*t,cos(a)*2.4)
      }
      if(j)indices.push(n-2,n-1,n,n,n-1,n+1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('flex',new T.Float32BufferAttribute(motion,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.78,vertexColors:true})
  if(bronze)material.color.setHex(0xd58751)
  breeze(material,wind,'blade',.084)
  return [{geometry,material,local:new T.Matrix4()}]
}

// Share a single pair of maps between all beds. Until both arrive, the
// original procedural grain stays visible, including on a failed request.
let barkAtlas
function mappedWood(material,ti){
  if(!barkAtlas){
    const loader=new T.TextureLoader(),ready={value:0}
    let remaining=2
    const map=file=>{
      const texture=loader.load('/shared/garden/'+file,()=>{
        if(--remaining===0)ready.value=1
      })
      texture.wrapS=texture.wrapT=T.RepeatWrapping
      texture.anisotropy=4
      return texture
    }
    const color=map('bark-col.webp')
    color.colorSpace=T.SRGBColorSpace
    barkAtlas={color,normal:map('bark-nrm.webp'),ready}
  }
  material.normalMap=barkAtlas.normal
  material.normalScale.setScalar(ti?.44:.77)
  const previous=material.onBeforeCompile
  material.customProgramCacheKey=()=> 'courtyard-wood-v2-'+ti
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer)
    shader.uniforms.barkColor={value:barkAtlas.color}
    shader.uniforms.barkReady=barkAtlas.ready
    shader.fragmentShader='uniform sampler2D barkColor; uniform float barkReady;\n'+shader.fragmentShader
      .replace('if(isBark>.5){',`
        if(isBark>.5 && barkReady>.5){
          vec3 bark=texture2D(barkColor,vNormalMapUv).rgb;
          diffuseColor.rgb*=vec3(.084)+bark*vec3(3.35,3.23,3.12);
        }else if(isBark>.5){`)
      .replace('#include <normal_fragment_maps>',`
        if(isBark>.5 && barkReady>.5){
          #include <normal_fragment_maps>
        }
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        if(isBark>.5){
          // Anchor the damp zone and colonies to the wood, including
          // across UV joins. Keep the scan's fissures beneath the lichen.
          vec2 plane=localPoint.xy+vec2(.64,-.53)*localPoint.z;
          float small=grainB(plane*143.);
          float colony=.57*grainB(plane*9.)+.28*grainB(plane*31.)+.15*small;
          float damp=1.-smoothstep(.02,.58,localPoint.y+.37*(colony-.5));
          float lichen=smoothstep(.64,.74,colony+.042*damp);
          if(barkReady<.5){
            // Follow the curved limb when a scan is unavailable. Whole
            // cycles meet on the split UV seam and fade at a distance.
            float arc=vNormalMapUv.x*6.283185+.086*colony;
            vec2 radial=vec2(sin(arc),cos(arc));
            float plate=grainB(vec2(radial.x*13.,vNormalMapUv.y*8.+radial.y*3.));
            float strand=grainB(vec2(radial.y*28.,vNormalMapUv.y*14.+radial.x*6.));
            float fissure=smoothstep(.59,.79,.58*plate+.28*strand+.14*small);
            diffuseColor.rgb*=.86+.23*strand-.75*fissure*(1.-smoothstep(.03,.19,fwidth(arc)));
          }
          diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.67,.48),damp);
          diffuseColor.rgb=mix(diffuseColor.rgb,
            diffuseColor.rgb*vec3(.57,.72,.69)+vec3(.15,.18,.12)*small,lichen);
          roughnessFactor=mix(.91-.16*damp,.98,lichen);
          ${ti?`
            // Broken rings of old leaf bases on cabbage-tree stems.
            float band=localPoint.y*28.+.29*grainB(plane*8.)+.12*small;
            float scar=1.-smoothstep(.028,.145,abs(fract(band)-.5));
            diffuseColor.rgb*=1.-.48*scar*(1.-smoothstep(.15,.48,fwidth(band)));
          `:``}
        }
        ${ti?'':`
          if(abs(isBark)<.5){
            vec2 blade=vNormalMapUv;
            float s=abs(blade.x);
            float width=fwidth(blade.x);
            float vein=1.-smoothstep(.018,.048+width,s);
            float ribs=abs(fract(blade.y*9.-s*2.2)-.5);
            float sideVein=(1.-smoothstep(.012,.128,ribs))*(1.-s);
            float detail=1.-smoothstep(.045,.25,width);
            float mottling=grainB(blade*vec2(16.,29.))-.5;
            diffuseColor.rgb*=1.+detail*(.54*vein+.2*sideVein+.23*mottling);
            diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.75,.55),smoothstep(.72,.94,s));
          }
        `}
      `)
  }
}

export function borderStock(type,seed,month,wind,border=false,tint=new T.Color()){
  if(type==='Mamaku')return mamaku(seed,wind)
  if(type==='Carex testacea'||type==='Carex comans bronze')return sedge(seed,wind,type==='Carex comans bronze',border)
  const purple=type==='Harakeke purpureum'
  if(purple)type='Harakeke'
  const folded=type==='Harakeke'||type==='Tī kōuka'
  const mapped=['Pōhutukawa','Kōhūhū','Tī kōuka'].includes(type)
  const m=plant(type,seed,7,month,true,border,true,mapped)
  if(mapped&&typeof Image!=='undefined')mappedWood(m.material,type==='Tī kōuka')
  if(purple){
    const dye=m.geometry.getAttribute('color')
    if(dye)for(let i=0;i<dye.count;i++){
      const a=dye.getX(i),b=dye.getY(i),c=dye.getZ(i)
      if(b>a*.88)dye.setXYZ(i,b*.89,b*.27,b*.41+c*.19)
    }
  }
  const original=m.material.onBeforeCompile
  const baseKey=m.material.customProgramCacheKey()
  m.material.customProgramCacheKey=()=>baseKey+'-silk-'+folded
  m.material.onBeforeCompile=function(shader,renderer){
    original.call(this,shader,renderer)
    shader.uniforms.leafTint={value:tint}
    shader.fragmentShader='uniform vec3 leafTint;\n'+shader.fragmentShader
    if(folded){
      shader.vertexShader='attribute vec3 rib; varying vec3 bladeUV;\n'+
        shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbladeUV=rib;')
      shader.fragmentShader='varying vec3 bladeUV;\n'+shader.fragmentShader
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(abs(isBark)<.5){
        diffuseColor.rgb*=leafTint;
        float agePatch=grainB(vec2(localPoint.x+localPoint.z,localPoint.y)*7.);
        float dull=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dull,dull,dull*.94),.18);
        diffuseColor.rgb*=mix(vec3(.74,.78,.83),vec3(1.16,1.06,.81),agePatch);
        roughnessFactor=.47+.32*agePatch;
      }
      ${folded?`
        if(bladeUV.z>.5){
          float across=bladeUV.x;
          float patina=grainB(vec2(across*9.+bladeUV.z,bladeUV.y*9.));
          float fibres=grainB(vec2(across*61.+bladeUV.z,bladeUV.y*4.));
          float vis=1.-smoothstep(.022,.13,fwidth(across));
          float margin=smoothstep(.88,.99,abs(across)+patina*.034);
          float ribLight=1.-smoothstep(.015,.078,abs(across));
          diffuseColor.rgb*=1.+vis*(.27*(fibres-.5)+.31*ribLight);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.13,.057),.62*margin);
          float tip=smoothstep(.93,1.06,bladeUV.y+.137*(patina-.5)+.067*sin(bladeUV.z));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.23,.092),tip);
        }
      `:''}
    `)
  }
  m.geometry.computeBoundingBox()
  const height=Math.max(.1,m.geometry.boundingBox.max.y)
  const amount=type==='Marlborough rock daisy'?.056:type==='Harakeke'?.075:.044
  breeze(m.material,wind,folded?'fan':'stem',amount,height)
  m.updateMatrix()
  return [{geometry:m.geometry,material:m.material,local:m.matrix}]
}

// Local flex, shared travelling gust. All nursery instances have yaw and
// uniform horizontal scale, so the transposed XZ basis cancels their yaw.
// Bend adjacent stem/leaf vertices together, without per-frame buffer edits.
// Fold a thin-leaf lobe into the shadowed directional light already
// evaluated by r187. No transparent passes and no second shadow lookup.
function transmit(shader,kind){
  const source=T.ShaderChunk.lights_fragment_begin
  const start=source.indexOf('getDirectionalLightInfo(')
  const direct=source.indexOf('RE_Direct(',start)
  if(start<0||direct<0)return
  const tissue=kind==='crown'?'.43':kind==='blade'?'.37':
    kind==='fan'?'(1.-abs(isBark))*(.18+.21*abs(bladeUV.x))':
    '(1.-abs(isBark))*.52'
  const lobe=`
    #if UNROLLED_LOOP_INDEX == 0
      float backlit=saturate(dot(-geometryNormal,directLight.direction));
      float towardSun=saturate(dot(-geometryViewDir,directLight.direction));
      float scatter=backlit*(.46+.85*towardSun*towardSun)*${tissue};
      reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.92,1.,.54)*directLight.color*RECIPROCAL_PI*scatter;
    #endif
  `
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',
    source.slice(0,direct)+lobe+source.slice(direct))
}
function breeze(material,wind,kind,amount,height=1){
  const previous=material.onBeforeCompile
  const key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-courtyard-'+kind
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer)
    if(kind!=='crown'||material.map)transmit(shader,kind)
    shader.uniforms.windTime=wind
    shader.uniforms.windProfile={value:new T.Vector2(amount,height)}
    const weight=kind==='blade'?'flex.x':
      kind==='crown'?'smoothstep(.04,1.04,length(position))':
      'smoothstep(.04,1.,position.y/windProfile.y)'
    shader.vertexShader=`
      uniform float windTime;
      uniform vec2 windProfile;
      ${kind==='blade'?'attribute vec2 flex;':''}
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 site=(instanceMatrix*vec4(position,1.)).xz;
      float wave=windTime*1.86-dot(site,vec2(1.17,.62));
      float gust=.78+.22*sin(.67*wave+.28*windTime);
      float ripple=sin(wave*2.43+site.y*2.1${kind==='blade'?'+flex.y':''});
      float bend=${weight}*windProfile.x*gust;
      float sweep=.84*sin(wave)+.23*ripple;
      vec2 flow=vec2(sweep,.38*sweep+.18*ripple);
      ${kind==='fan'?`
        // Flex the unsupported end of each blade independently. Root and
        // tip weights vary continuously along the existing rib coordinates.
        float flutter=sin(3.4*windTime+rib.z*2.4-dot(site,vec2(1.26,.58)));
        float tipFlex=rib.y*rib.y*windProfile.x*gust;
        vec2 flick=tipFlex*vec2(.29*flutter,.38*ripple);
        transformed.y+=tipFlex*.26*flutter;
      `:''}
      mat2 basis=mat2(instanceMatrix[0].xz,instanceMatrix[2].xz);
      transformed.xz+=((bend*flow${kind==='fan'?'+flick':''})*basis)/length(basis[0]);
      ${kind==='crown'?'transformed.y+=bend*(.48*sweep+.18*ripple);':''}
    `)
  }
}

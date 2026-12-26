import {solarStudy,coastalLight,contactShade} from '../../../shared/design/coastal-light.mjs?v=sky2'
import {anchorage} from './anchorage.mjs'
import {pedestal} from './pedestal.mjs'
import {flybridge} from './flybridge.mjs?v=turn1'
import {outfit,coatings,hardware,overhead} from './deck.mjs'
import {fitOut} from './fittings.mjs'
import {veneer,cabinContact} from './finishes.mjs?v=5'
import {causticGLSL} from '../../../shared/rendering/focus.mjs'
import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {cacheMirror,reflectionProgram} from '../../../shared/garden/surface.mjs'
import {shell,section,station,strip,wing,locations} from './model.mjs?v=gulf1'
import {saloonFurniture} from './saloon.mjs?v=tailor11'
import {bayOfIslands,skyline} from './bay.mjs?v=gulf1'
import {waitemataHarbour} from './waitemata.mjs?v=gulf1'

export const views=['Exterior','Bow','Stern','Above','Saloon','Helm','Harbour','Platform','Foredeck']
const colours={'Kauri bronze':0x967255,'Deep jade':0x095351,'Pacific pearl':0xd7e3e5,Titanium:0x78868d,Midnight:0x132434,Champagne:0xf6c587,Porcelain:0xf8f6ef,'Harbour blue':0x1c415b,Graphite:0x394451,'Sea mist':0x90b7b3,Ink:0x142336,Silver:0xbec6cc,Copper:0xad6233}
const vec=p=>new T.Vector3(...p)

function sea(camera,root,wind,light,L,B,sunward,eve,deep){
  const touch=!!globalThis.matchMedia?.('(pointer: coarse)').matches
  const size=camera.aspect<1||touch?512:1024
  const sea=new Reflector(new T.PlaneGeometry(1350,1350),{textureWidth:size,textureHeight:size,multisample:0,clipBias:.002})
  sea.rotation.x=-Math.PI/2
  const m=sea.material
  // Compile out the extra reflection read for portrait or touch devices.
  if(camera.aspect<1||touch)m.defines.LIGHT_MIRROR=1
  m.uniforms.keel={value:new T.Vector2(L*.50,B*.44)}
  m.uniforms.clock={value:0}
  m.uniforms.sunward={value:sunward}
  // Evenings are still, and out in the gulf the water is deep: nothing of the seabed shows.
  m.uniforms.wind={value:(eve?{Calm:.13,Breeze:.27,Chop:.85}:deep?{Calm:.2,Breeze:.46,Chop:1.2}:{Calm:.32,Breeze:1,Chop:1.65})[wind]}
  if(eve||deep)m.defines.DEEP=1
  if(eve){m.defines.EVENING=1;Object.assign(m.uniforms,eve.uniforms)}
  m.uniforms.light={value:light==='Blue hour'?.16:light==='Sunset'?.62:1}
  reflectionProgram(m,`
    ${causticGLSL({mode:'marine',quality:touch?'mobile':'high'})}
    ${eve?eve.glsl:''}
    uniform float light;
    uniform float clock,wind;
    uniform vec2 keel;
    uniform vec3 sunward;
    uniform mat4 textureMatrix;
    // Fixed patches of shell, rock and kelp seen through a moving surface.
    // Optical variation only, never charted or navigable depth.
    float shoal(vec2 p){
      vec2 cell=floor(p),a=fract(p);
      a=a*a*(3.-2.*a);
      vec4 v=vec4(cell.x,cell.x+1.,cell.x,cell.x+1.)*.1031
            +vec4(cell.y,cell.y,cell.y+1.,cell.y+1.)*.1299;
      v=fract(v); v*=v+33.33; v=fract(v*(v+v));
      return mix(mix(v.x,v.y,a.x),mix(v.z,v.w,a.x),a.y);
    }
    vec2 waterSlope(vec2 p,float footprint){
      vec2 s=vec2(0.);
      float phase=clock*.83;
      mat2 turn=mat2(.8,.6,-.6,.8);
      vec2 d=vec2(.66,.75);
      float a=.038;
      // Fade capillary waves before the crest is narrower than a pixel.
      for(int i=0;i<8;i++){
        // The mask is exactly zero from here on and footprint grows
        // monotonically. Skip unresolved octaves, including their trig.
        if(footprint>=3.9)break;
        float w=dot(p,d)+phase+sin(dot(p,d.yx)*.63-phase*.42)*.8;
        s+=d*cos(w)*a*(1.-smoothstep(.86,3.9,footprint));
        footprint*=1.58;
        p=p*1.58+s*1.4;
        d=turn*d;
        phase=phase*1.19+4.;
        a*=.91;
      }
      return s;
    }
  void main(){
    vec3 eye=normalize(cameraPosition-world);
    float dist=length(cameraPosition-world);
    vec2 bands=vec2(dot(world.xz,vec2(.61,.79)),dot(world.xz,vec2(-.79,.61)));
    float groundSwell=.036*sin(bands.x*.49+bands.y*.028-clock*.74);
    float pixel=length(fwidth(world.xz))*.29;
    // Broad smooth streaks run with the wind. Their slow drift is independent
    // of the shorter waves, so the reflected sky opens and closes in patches.
    float fetch=shoal(bands*vec2(.061,.21)-vec2(clock*.043,0.));
    float gust=mix(.58,1.22,smoothstep(.13,.91,fetch));
    // Spend the fine capillary spectrum once. A shorter cross sea
    // intersects it, with a separate phase speed and wave direction.
    vec2 crossSea=vec2(.028,-.013)*sin(3.5*bands.y+.77*groundSwell-clock*1.43)
                 +vec2(.012,.021)*cos(6.8*bands.x-bands.y*1.13+clock*2.19);
    vec2 waves=wind*(waterSlope(world.xz*1.75,pixel*1.75)
                   +crossSea*(1.-smoothstep(.14,.73,pixel)));
    waves*=gust*(1.-.65*smoothstep(21.,110.,dist));
    waves+=vec2(.61,.79)*groundSwell*wind*(1.-smoothstep(60.,185.,dist));
    // At five metres from the envelope the return is below .03%.
    float sideDistance=5.,adjacent=0.,returned=0.;
    float drift=sin(bands.y*.83-clock*.34)+.54*cos(bands.x*1.13+clock*.57);
    if(all(lessThan(abs(world.xz),keel+5.))){
      // Return wavelets follow the actual beam and taper of the hull.
      // Approximate the inverse rake at v=0 from section() in model.mjs, so the foam
      // line terminates at the stem below the deck overhang.
      float along=clamp(.5+.5*world.x/keel.x,0.,1.);
      float estimate=along+.014*pow(along,5.);
      along=min(1.,along+.014*pow(estimate,5.));
      float beam=keel.y*(.82+.18*sin(min(3.*along,1.)*1.570796))*pow(max(0.,1.-pow(along,4.2)),.83);
      vec2 separation=vec2(max(-world.x-keel.x,world.x-.972*keel.x),abs(world.z)-beam);
      sideDistance=length(max(separation,0.));
      adjacent=exp(-sideDistance*1.65);
      returned=sin(sideDistance*12.-clock*2.2+drift*2.1+waves.x*4.);
      vec2 outward=sign(world.xz)*max(separation,0.)/max(.035,sideDistance);
      waves+=outward*returned*wind*.07*adjacent;
    }
    vec3 normal=normalize(vec3(waves.x,1.,waves.y));
    // Project the departure from a flat reflection through the same
    // mirrored lens that captured this frame. textureMatrix expects a
    // local direction on the -90° rotated plane, not a screen-space slope.
    vec3 R=reflect(-eye,normal);
    vec3 bend=R-vec3(-eye.x,eye.y,-eye.z);
    float reach=mix(.123,.047,adjacent)*min(dist,58.);
    vec4 q=vUv+textureMatrix*vec4(bend.x,-bend.z,bend.y,0.)*reach;
    vec2 uv=vUv.xy/max(.001,vUv.w);
    vec2 shift=q.xy/max(.001,q.w)-uv;
    vec2 border=min(1.-uv,uv);
    // Avoid stretching the edge texel on a moving or off-centre camera.
    shift*=smoothstep(vec2(0.),abs(shift)+.009,border);
    // Two taps along the foreshortened footprint soften reflected
    // shorelines at grazing angles, without blurring the actual coastline.
    vec2 sampleUV=uv+shift;
    #ifdef LIGHT_MIRROR
      vec3 reflectCol=texture2D(tDiffuse,sampleUV).rgb;
    #else
      vec2 span=clamp(.24*dFdy(shift),vec2(-.009),vec2(.009));
      vec3 reflectCol=.5*(texture2D(tDiffuse,sampleUV-span).rgb
                         +texture2D(tDiffuse,sampleUV+span).rgb);
    #endif
    float cosine=clamp(dot(eye,normal),0.,1.);
    float f=.022+.978*pow(1.-cosine,5.);
    // A refracted ray samples a stationary, irregular shoal. Extra path
    // length extinguishes red first. The result is a visual approximation.
    // Preserve the distant-water limit without evaluating underwater
    // gravel and transmission where their contribution is identically zero.
    float bedGain=1.;
    float shallows=0.,reef=0.,gravel=0.;
    #ifdef DEEP
    vec3 colour=${eve?'vec3(.046,.070,.094)':'vec3(.012,.052,.070)'};
    #else
    vec3 colour=vec3(.018,.064,.077);
    if(dist<135.){
      vec3 ray=refract(-eye,normal,.75);
      vec2 bed=world.xz+ray.xz*(3.6/max(.55,-ray.y));
      float bar=shoal(bed*.105);
      gravel=shoal(bed*1.45+bar*1.8);
      reef=shoal(bed*.38+vec2(bar,gravel*.14));
      shallows=smoothstep(.24,.83,.63*bar+.37*reef);
      float path=(8.4-5.3*shallows+.5*gravel)/max(.55,-ray.y);
      if(eye.y>.39&&pixel<.035&&light>.17){
        bedGain=awFocus(vec3(bed.x,path*ray.y,bed.y),pixel/.29,sunward,clock,.18+.28*wind);
      }
      vec3 transmission=exp(-vec3(.58,.247,.211)*path);
      vec3 bottom=mix(vec3(.027,.078,.047),vec3(.41,.405,.258),
          smoothstep(.26,.74,.68*reef+.32*gravel));
      colour=mix(vec3(.006,.067,.083),bottom,transmission);
      // At steep angles the bed is visible beyond the reflected hull.
      // Trace the pass of direct light back to the water surface. A soft
      // silhouette follows vessel size, solar azimuth and refracted depth.
      if(cosine>.3&&dist<65.&&light>.18){
        vec3 toSky=-refract(-sunward,vec3(0.,1.,0.),.75);
        vec2 q=bed+toSky.xz*(path*(-ray.y)/max(.5,toSky.y));
        float along=clamp(.5+.5*q.x/keel.x,0.,1.);
        float width=keel.y*(.85+.15*smoothstep(0.,.3,along))*(1.-pow(along,4.));
        float sdf=max(abs(q.x)-keel.x,abs(q.y)-width);
        float shade=(1.-smoothstep(-.42,.75,sdf))*smoothstep(.30,.68,cosine);
        colour*=1.-shade*vec3(.69,.57,.47)*(1.-smoothstep(40.,65.,dist));
      }
      colour*=.84+.22*cosine+1.15*dot(waves,vec2(.61,.79));
      colour=mix(colour,vec3(.018,.064,.077),smoothstep(30.,135.,dist));
    }
    #endif
    float curl=0.;
    if(wind>1.12||sideDistance<.31)curl=sin(bands.x*2.68+sin(bands.y*.46+clock*.21)*1.3-clock*.8+waves.x*7.9+waves.y*5.8);
    float caps=smoothstep(.94,.999,curl)*smoothstep(1.12,1.64,wind)*(1.-smoothstep(15.,50.,dist));
    caps*=smoothstep(.051,.126,waves.x+waves.y);
    vec3 sunRay=sunward;
    float spot=clamp(dot(R,sunRay),0.,1.);
    float glint=0.;
    if(spot>.95)glint=(pow(spot,186.)*.29+pow(spot,930.)*2.8)*smoothstep(.18,.6,light);
    vec3 sparkle=mix(vec3(1.6,.86,.38),vec3(1.,1.,.94),smoothstep(.65,1.,light));
    vec3 ocean=mix(colour*light*(1.-.65*adjacent),reflectCol,f)+sparkle*glint*light*1.45+vec3(.47,.59,.65)*caps*light*.18;
    #ifndef DEEP
    // Wind-driven ripples return from the hull. No propulsion wake at anchor.
    float scatter=clamp(.5+waves.y*2.2+.22*drift,0.,1.);
    ocean+=vec3(.022,.14,.16)*adjacent*scatter*(.5+.5*returned)*min(wind,1.4)*(.32+.68*light);
    ocean+=vec3(.0,.105,.13)*adjacent*(1.-light)*scatter;
    // Break up the regular intersecting bands near the waterline.
    float aerial=smoothstep(.39,.87,eye.y);
    float caustic=0.;
    if(aerial>0.||adjacent>.001){
      caustic=sin(5.6*bands.x+drift*2.3-1.8*clock+9.8*waves.x)
        +.71*cos(7.3*bands.y+clock+waves.y*10.8+returned)
        +.46*sin(4.3*bands.y-3.8*bands.x+drift*3.+clock*.51);
      ocean+=vec3(.017,.21,.26)*(1.-light)*adjacent*scatter*exp(-abs(caustic)*3.6);
    }
    if(sideDistance<.31&&wind>.4){
      // A sheltered patch at the waterline catches narrow bands of foam.
      float flecks=clamp(.5+waves.y*2.+waves.x*.88+.32*curl,0.,1.);
      float scum=1.-smoothstep(.015,.145,abs(sideDistance-.061-.052*curl-.09*waves.x));
      float air=smoothstep(.53,.86,flecks+.18*returned+.44*waves.y)*smoothstep(.4,1.5,wind);
      ocean=mix(ocean,vec3(.76,.86,.81)*light,scum*air*.65);
    }
    if(aerial>0.&&dist<135.){
      // Sunlit ripples on submerged rock. Vary focus with the local
      // surface slope, then fade detail as its footprint grows.
      float lines=.81*max(0.,bedGain-1.);
      float dappling=clamp(.48+2.8*waves.y+3.6*waves.x+.25*returned,0.,1.);
      ocean+=vec3(.084,.173,.147)*aerial*light*lines*(.32+.68*shallows)*(1.-adjacent)*(.32+.68*dappling);
      ocean+=vec3(.007,.024,.026)*aerial*light*max(0.,waves.x-waves.y)*3.7;
    }
    #endif
    vec3 horizon=mix(vec3(.056,.09,.16),mix(vec3(.61,.505,.438),vec3(.50,.67,.75),smoothstep(.65,1.,light)),smoothstep(.16,.62,light));
    float away=smoothstep(126.,412.,dist)*.88;
    #ifdef EVENING
    // Far out every ripple is too small to see, and the water only takes the colour of the sky above it.
    horizon=duskShown(duskTap(duskTurn(-eye),7.,4.))*${light==='Blue hour'?eve?.blue:'1.'};away=smoothstep(60.,420.,dist)*.62;
    #endif
    vec4 base=vec4(mix(ocean,horizon,away),1.);
  `)
  cacheMirror(sea,camera)
  root.add(sea)
  return (time,dirty)=>{
    if(dirty)sea.userData.invalidate()
    m.uniforms.clock.value=time
  }
}

// Only rigid direct children qualify. Moving pieces live in separate
// groups (wheel, davit, etc.). Split the editable studio by station and
// level so the bridge does not pull the engine platform into the frustum.
function batchHull(root,studio){
  const groups=new Map()
  for(const mesh of root.children){
    const {geometry:g,material:m}=mesh
    if(mesh.constructor!==T.Mesh || !mesh.visible || mesh.children.length ||
       !mesh.castShadow || !mesh.receiveShadow || mesh.renderOrder || mesh.layers.mask!==1 ||
       mesh.onBeforeRender!==T.Mesh.prototype.onBeforeRender || mesh.onAfterRender!==T.Mesh.prototype.onAfterRender ||
       !m?.isMaterial || m.transparent || !m.depthWrite || m.transmission || m.isShaderMaterial ||
       !g.index || g.drawRange.start || g.drawRange.count!==Infinity || Object.keys(g.morphAttributes).length)continue
    const {position,normal,uv}=g.attributes
    if(Object.keys(g.attributes).length!==3 || position?.itemSize!==3 || normal?.itemSize!==3 || uv?.itemSize!==2 ||
       [position,normal,uv].some(a=>a.count!==position.count || a.normalized || !(a.array instanceof Float32Array) || a.isInterleavedBufferAttribute))continue
    if(mesh.matrixAutoUpdate)mesh.updateMatrix()
    if(mesh.matrix.determinant()<=0)continue
    let key=m
    if(studio){
      const i=position.count>>1
      const p=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrix)
      key=m.id+':'+Math.floor((p.x+2)/4)+':'+(p.y>3.7)
    }
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(mesh)
  }
  const normalMatrix=new T.Matrix3(),identity=new T.Matrix4(),noRotation=new T.Matrix3()
  for(const list of groups.values()){
    const material=list[0].material
    if(list.length<4)continue
    let vertices=0,count=0
    for(const mesh of list){
      vertices+=mesh.geometry.attributes.position.count
      count+=mesh.geometry.index.count
    }
    const positions=new T.BufferAttribute(new Float32Array(vertices*3),3)
    const normals=new T.BufferAttribute(new Float32Array(vertices*3),3)
    const uvs=new T.BufferAttribute(new Float32Array(vertices*2),2)
    const indices=vertices>=65535?new Uint32Array(count):new Uint16Array(count)
    let v=0,k=0
    for(const mesh of list){
      const {attributes:{position,normal,uv},index}=mesh.geometry
      const end=v+position.count
      positions.array.set(position.array,v*3)
      normals.array.set(normal.array,v*3)
      uvs.array.set(uv.array,v*2)
      // Most strips are already expressed in hull space and most boxes
      // are only translated. Don't renormalise unrotated normals.
      if(!mesh.matrix.equals(identity)){
        new T.BufferAttribute(positions.array.subarray(v*3,end*3),3).applyMatrix4(mesh.matrix)
        if(!normalMatrix.getNormalMatrix(mesh.matrix).equals(noRotation))
          new T.BufferAttribute(normals.array.subarray(v*3,end*3),3).applyNormalMatrix(normalMatrix)
      }
      for(let i=0;i<index.count;i++)indices[k++]=index.array[i]+v
      v=end
      root.remove(mesh)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',positions)
    g.setAttribute('normal',normals)
    g.setAttribute('uv',uvs)
    g.setIndex(new T.BufferAttribute(indices,1))
    const merged=new T.Mesh(g,material)
    merged.castShadow=merged.receiveShadow=true
    root.add(merged)
  }
}

export function createYacht(interior){
  return function draw(s,{root,scene,camera,add,finish,rod,sun,ambient,sky,inlet=false,compact=false,hollow=false,dusk=null}){
    const night=s.light==='Blue hour',warm=s.light==='Sunset'
    // Evenings are the one the front pages share, wherever she lies. In the gulf there is only the far shore.
    const eve=!inlet&&(night||warm)?dusk:null,gulf=!inlet&&s.location===locations[0]
    if(dusk)dusk.uniforms.duskHills.value=gulf?1:0
    scene.userData.day??=scene.environment
    scene.environment=eve?eve.around:scene.userData.day
    scene.environmentIntensity=eve?(night?.36:.80):night?.092:warm?.32:.45
    // One light direction for warm sky, shadows and water highlights.
    // A March light study at the selected harbour latitude. Keep a soft
    // sky key during blue hour, after the visible sun has set.
    const latitude=gulf||s.location==='Waitematā'?-36.85:-35.22
    const sunward=eve?eve.west.clone():night?new T.Vector3(-.89,.11,.44).normalize()
      :new T.Vector3(...solarStudy(3,warm?17.45:14.15,latitude,7))
    sky.material.uniforms.yachtSun??={value:sunward}
    sky.material.uniforms.yachtSun.value=sunward
    const rippleClock={value:0}
    sky.material.customProgramCacheKey=()=>s.light
    sky.material.onBeforeCompile=sh=>{
      sh.fragmentShader='uniform vec3 yachtSun;\n'+sh.fragmentShader
        .replace('normalize(vec3(.84,1.,.12))','yachtSun')
        .replace('p+vec2(.04,.14)','p+yachtSun.xz*.13')
        .replace('#include <colorspace_fragment>',`
        gl_FragColor.rgb*= ${night?'vec3(.047,.089,.159)':warm?'vec3(1.,.61,.44)':'vec3(.85,.93,1.)'};
        vec3 solar=yachtSun;
        float azimuth=max(0.,dot(normalize(n.xz+vec2(.00001)),normalize(solar.xz)));
        float veil=exp(-abs(n.y)*12.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,${warm?'vec3(.66,.48,.39)':night?'vec3(.060,.091,.156)':'vec3(.70,.82,.88)'},veil*.41);
        gl_FragColor.rgb+=${warm?'vec3(.69,.25,.081)':night?'vec3(.039,.023,.066)':'vec3(.025)'}*veil*(.23+.77*pow(azimuth,5.));
        // Secondary, shallower vapour bank. Compare density toward the
        // low sun to pick out the thinner, transmitting edge of each bank.
        vec2 bank=n.xz*vec2(1.9,3.4)/(max(n.y,0.)+.205);
        float density=vapour(bank);
        float transmission=clamp(.46+(density-vapour(bank+solar.xz*.19))*3.7,0.,1.);
        float wisps=smoothstep(.44,.68,density)*smoothstep(.024,.124,n.y);
        vec3 shade=${warm?'vec3(.43,.33,.325)':night?'vec3(.042,.06,.12)':'vec3(.44,.59,.71)'};
        vec3 lining=${warm?'vec3(1.36,.89,.55)':night?'vec3(.15,.185,.24)':'vec3(1.11,1.16,1.24)'};
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(shade,lining,transmission),wisps*.68);
        gl_FragColor.rgb+=lining*pow(azimuth,46.)*exp(-abs(n.y-.118)*9.)*${warm?'.30':'.055'};
        // A softly veiled disk and a broad aureole sit behind the cloud bank.
        float lightDistance=length(n-solar);
        float visible=(1.-.93*wisps)*(1.-.76*smoothstep(.47,.68,cover));
        float halo=.48*exp(-lightDistance*5.)+.92*exp(-lightDistance*23.);
        float disk=${night?'0.':'1.-smoothstep(.004,.0065,lightDistance)'};
        gl_FragColor.rgb+=${night?'vec3(.026,.041,.07)':warm?'vec3(1.21,.61,.29)':'vec3(1.09,1.015,.91)'}*visible*(halo+disk*3.);
        #include <colorspace_fragment>
      `)
    }
    sky.material.needsUpdate=true
    sky.visible=!eve
    if(eve)root.add(eve.dome(night))
    else if(gulf&&dusk)root.add(dusk.shore())
    scene.fog.density=eve?0:night?.0027:.00165
    scene.fog.color.set(night?0x445779:warm?0xc4aa9c:0xa7c3d2)
    sun.position.copy(eve?new T.Vector3(eve.west.x,.24,eve.west.z).normalize():sunward).multiplyScalar(16)
    sun.shadow.radius=2.25
    ambient.color.set(night?0x97bdee:warm?0xdce6fa:0xd7ecff)
    ambient.groundColor.set(night?0x838ea4:warm?0xc89f86:0xc6ccc9)
    coastalLight(sun,ambient,night?'dusk':warm?'low':'day','sea')
    sun.intensity=night?.23:warm?2.85:3.48
    ambient.intensity=night?.47:warm?.62:.89
    if(eve){
      sun.color.set(0xffc79c);sun.intensity=night?.12:.95
      ambient.color.set(0xb4bbe2);ambient.groundColor.set(0x8b7d85);ambient.intensity=night?.36:.30
    }
    camera.far=820
    camera.updateProjectionMatrix()
    sky.scale.setScalar(10.3)
    const {length:L,width:B}=s
    const cabin=B*.365,stern=-.5*L
    const enamel=(color,roughness=.28)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide})
    const white=enamel(0xfffdf6),hull=new T.MeshPhysicalMaterial({color:colours[s.hull],side:T.DoubleSide,metalness:.43,roughness:.24,clearcoat:1,clearcoatRoughness:.085}),ink=enamel(0x111d27)
    const alloy=enamel(0xc7d6db,.19),stripe=enamel(colours[s.stripe]),below=enamel(0x162732)
    const [roughness,metalness,clearcoat,clearcoatRoughness]=coatings[s.coating]||coatings.Metallic
    Object.assign(hull,{roughness,metalness,clearcoat,clearcoatRoughness})
    const bright=enamel(hardware[s.hardware]??hardware.Stainless,s.hardware==='Graphite'?.32:.135)
    bright.metalness=s.hardware==='Graphite'?.65:.94
    const trim=veneer(finish(s.trim==='Oak'?0xd3ae80:0x966649,true))
    const teak=veneer(finish(s.deck==='Teak'?0xd9ac78:0xc7c3b6,true))
    cabinContact(teak,L,B)
    const faces=new Map()
    // Two illustrative instrument faces, drawn at high resolution for close camera views.
    // They hang on the raised dash, or wherever another helm puts them (mount).
    function hang(chart,z,face,mount){
      const wide=s.drive==='Panoramic',slope=mount?.slope??.91,size=mount?.size??1
      if(mount){
        if(wide&&chart)soft(mount.x+.005,mount.y-.003,mount.middle,.268,.006,mount.span,carbon,.003).rotation.z=slope
      }else if(!wide||chart)soft(2.52,2.741,wide?0:z,.506,.095,wide?2.01:.966,carbon,.046).rotation.z=slope
      const display=add(new T.PlaneGeometry((wide?.99:.884)*size,.442*size),face,mount?.x??2.479,mount?.y??2.773,z)
      display.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0,0,1),new T.Vector3(Math.cos(slope),Math.sin(slope),0),new T.Vector3(-Math.sin(slope),Math.cos(slope),0)))
      display.castShadow=false
    }
    function instrument(chart,z,mount){
      if(faces.has(chart))return hang(chart,z,faces.get(chart),mount)
      const c=document.createElement('canvas')
      // Keep the full panel for close helm views. The distant Lab hero
      // needs a quarter of the texture pixels for the same screen area.
      const density=detail?(matchMedia('(pointer: coarse)').matches||innerWidth<760?1:2):.5
      c.width=density*1024;c.height=c.width/2
      const g=c.getContext('2d')
      g.scale(density,density)
      g.fillStyle='#081820';g.fillRect(0,0,1024,512)
      g.fillStyle='#a6e4ea';g.font='500 25px monospace'
      g.fillText(chart?s.location.toUpperCase()+'   /   CONCEPT CHART':'TWIN DRIVE    /    SYSTEMS',34,42)
      g.fillText('DEMO',914,42)
      if(!chart&&s.sounder&&s.sounder!=='Engines'){
        g.fillStyle='#081820';g.fillRect(0,0,880,62)
        g.fillStyle='#caede9';g.fillText(s.sounder.toUpperCase()+'    /    SIMULATION',34,42)
        if(s.sounder==='Energy'){
          for(const [i,label] of ['HOUSE   82%','DRIVE   95%','SOLAR   1.8 kW','SHORE   OFF'].entries()){
            g.fillStyle='#e0f2fa';g.fillText(label,53,135+i*96)
            g.fillStyle='#223c45';g.fillRect(315,110+i*96,628,29)
            g.fillStyle=i===2?'#ffd082':'#5eddc8';g.fillRect(315,110+i*96,[515,597,232,0][i],29)
          }
        }else if(s.sounder==='Radar'){
          g.strokeStyle='#437c6f';g.lineWidth=2
          for(let i=1;i<=5;i++){g.beginPath();g.arc(507,277,42*i,0,Math.PI*2);g.stroke()}
          for(let i=0;i<40;i++){g.fillStyle='#7ef6a6';g.fillRect(506+122*Math.sin(i*.11),285+147*Math.cos(i*.21),5,4)}
          if(!detail){g.fillStyle='#52e8a442';g.beginPath();g.moveTo(507,277);g.arc(507,277,209,-1.32,-.72);g.fill()}
          g.fillStyle='#c2eee5';g.fillText('RANGE  1 NM',48,113)
        }else{
          for(let x=0;x<1024;x++){
            const y=361+43*Math.sin(.011*x)+14*Math.cos(.021*x)+8*Math.sin(2*x)
            g.fillStyle='#e68053';g.fillRect(x,y,1,512-y)
            g.fillStyle='#ffcc5d';g.fillRect(x,y-12,1,14)
            g.fillStyle='#1b4255';g.fillRect(x,72,1,y-84)
          }
          g.strokeStyle='#7ef3f1';g.lineWidth=4
          for(let i=1;i<=11;i++){g.beginPath();g.arc(i*86,235+80*Math.cos(i*19.2),24,4,5.45);g.stroke()}
          g.fillStyle='#fff';g.font='48px sans-serif';g.fillText('12.6 m',34,140)
        }
      }else if(chart){
        g.save()
        g.beginPath();g.rect(0,63,1024,449);g.clip()
        g.fillStyle='#103342';g.fillRect(0,63,1024,449)
        for(let j=0;j<2;j++){
          g.save()
          if(j){g.translate(1024,512);g.rotate(Math.PI)}
          for(let k=7;k>=0;k--){
            g.beginPath();g.moveTo(0,64)
            for(let y=64;y<=520;y+=4)g.lineTo(180+19*k+84*Math.sin(.013*y)+28*Math.cos(y*.046)+14*Math.sin(y*.091),y)
            g.lineTo(0,520);g.closePath()
            g.lineWidth=k?2:5;g.strokeStyle=k?'#397780':'#b9c9a5';g.stroke()
            if(!k){g.fillStyle='#a7aa80';g.fill()}
          }
          g.restore()
        }
        g.strokeStyle='#8ecad577';g.lineWidth=1
        for(let i=0;i<1024;i+=64){g.beginPath();g.moveTo(i,63);g.lineTo(i,512);g.moveTo(0,i+64);g.lineTo(1024,i+64);g.stroke()}
        // Course marker and range rings are part of the concept display.
        g.lineWidth=2;g.strokeStyle='#c0e9e486'
        for(const r of [115,225]){g.beginPath();g.arc(536,289,r,0,Math.PI*2);g.stroke()}
        g.strokeStyle='#f8bb77';g.lineWidth=4;g.setLineDash([10,8])
        g.beginPath();g.moveTo(394,490);g.lineTo(536,289);g.lineTo(449,81);g.stroke()
        g.fillStyle='white';g.beginPath();g.moveTo(536,250);g.lineTo(559,309);g.lineTo(536,299);g.lineTo(513,309);g.fill()
        g.restore()
        g.fillStyle='#081820da';g.fillRect(25,438,198,52);g.fillRect(814,87,180,54)
        g.font='500 28px monospace';g.fillStyle='#deefef'
        g.fillText('N ↑   SIM',46,474);g.fillText('0.0 kn',848,124)
      }else{
        for(const x of [263,761]){
          for(let i=0;i<=60;i++){
            const a=2.35+4.72*i/60
            g.beginPath();g.arc(x,281,165,a,a+.054)
            g.strokeStyle=i<19?'#68e3d2':i>53?'#df9365':'#395866';g.lineWidth=i%5?10:22;g.stroke()
          }
          g.textAlign='center'
          g.font='22px monospace';g.fillStyle='#82adaf'
          for(let j=0;j<=6;j++){
            const a=2.35+4.72*j/6
            g.fillText(String(j),x+133*Math.cos(a),289+133*Math.sin(a))
          }
          g.font='64px sans-serif';g.fillStyle='#e8faf7';g.fillText('0.0',x,293)
          g.font='24px monospace';g.fillText(x<500?'PORT':'STBD',x,225);g.fillText('RPM × 1000',x,338)
          g.fillStyle='#7ed3c9';g.fillText('STANDBY',x,459)
        }
      }
      if(detail){
        // Low-reflectance protective glass over both helms, baked into
        // the shared panel maps rather than another transparent draw.
        const veil=g.createLinearGradient(0,0,310,560)
        veil.addColorStop(0,'#c4e7f316');veil.addColorStop(.58,'#d1eef80e')
        veil.addColorStop(.59,'#dae9f703');veil.addColorStop(1,'#040f1606')
        g.fillStyle=veil;g.fillRect(0,0,1024,512)
        g.lineWidth=5;g.strokeStyle='#96abb744';g.strokeRect(3,3,1018,506)
      }
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
      const face=new T.MeshBasicMaterial({map,toneMapped:false})
      face.userData.ownsMap=true
      if(detail&&!chart&&s.sounder==='Radar')detail.radar(face)
      faces.set(chart,face)
      hang(chart,z,face,mount)
    }
    const cloth=finish({Oyster:0xfff4e2,Saddle:0xbf7744,Sage:0x91ab96,Marine:0x244e6b}[s.fabric])
    const glass=enamel(s.glass==='Smoke'?0x203744:0x285965,.11)
    glass.transparent=true
    const carbon=enamel(0x101b24,.15)
    const chrome=enamel(0xd8e1e6,.15)
    chrome.metalness=.91
    const detail=interior?.(s,{root,camera,add,soft,rod,line,finish,cloth,chrome,carbon,trim,ink,teak,white})
    const warmLine=detail?.strip??new T.MeshBasicMaterial({color:night?0xffbc61:0xffe0ae})
    glass.opacity=night?.4:.88
    glass.onBeforeRender=(_r,_s,cam)=>{glass.opacity=cam.position.length()<7.5?.21:(night?.4:.88)}
    glass.depthWrite=false
    // Keep the horizon reflected across the continuous curved cabin belt.
    const bay=!eve&&s.location===locations[1]
    for(const m of [glass,hull,chrome,carbon,bright]){
      const seaView=bay&&(m===glass||m===hull)
      m.onBeforeCompile=sh=>{
        if(seaView){
          sh.uniforms.ridge={value:skyline()}
          sh.uniforms.baySun={value:sunward}
          sh.fragmentShader='uniform sampler2D ridge; uniform vec3 baySun;\n'+sh.fragmentShader
        }
        if(eve){Object.assign(sh.uniforms,eve.uniforms);sh.fragmentShader=eve.glsl+sh.fragmentShader}
        if(m===hull){
          sh.uniforms.rippleClock=rippleClock
          sh.vertexShader='varying vec3 plating;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            plating=(modelMatrix*vec4(transformed,1.)).xyz;
          `)
          sh.fragmentShader='varying vec3 plating; uniform float rippleClock;\n'+sh.fragmentShader
        }
        sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 R=normalize((vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz);
          float t=R.y+.017*sin(14.*R.x)+.012*cos(R.z*19.);
          ${m===hull&&!inlet&&!eve?'// Over deep water no green comes up onto the paint.\n          outgoingLight*=vec3(1.085,1.,.955);':''}
          float level=${eve?'1.':night?'.26':warm?'.65':'.98'};
          ${eve?`
          // What she mirrors is the evening round her, and below the horizon the same evening on dark water.
          vec3 ribbon=duskSeen(vec3(R.x,abs(R.y)+.003,R.z),${m===hull?(s.coating==='Satin'?'5.':'2.5'):m===glass?'1.':'2.'})*${night?eve.blue:'1.'};
          ribbon=mix(ribbon*.45+vec3(.010,.015,.020),ribbon,smoothstep(-.02,.02,R.y));
          `:`
          vec3 skyBand=mix(vec3(.009,.036,.048),vec3(.27,.4,.54),smoothstep(.013,.067,t))*exp(-max(0.,t)*3.7);
          vec3 ribbon=skyBand+vec3(.75,.77,.68)*exp(-abs(t-.094)*47.);
          `}
          ${seaView?`
          // Read the actual horizon at the reflected azimuth. A single
          // static polar profile replaces a six-camera environment render.
          float az=atan(R.z,R.x+.000001)*.159154943+.5;
          float height=texture2D(ridge,vec2(az,.5)).r*.5;
          float blur=${m===glass?'.008':s.coating==='Satin'?'.108':'.031'};
          float haze=smoothstep(height-blur,height+blur,R.y);
          float facing=max(0.,dot(R,baySun));
          vec3 tone=${warm?'vec3(.86,.56,.36)':night?'vec3(.28,.39,.68)':'vec3(.79,.85,.91)'};
          vec3 canopy=mix(vec3(.024,.045,.038),tone*.27,smoothstep(.035,.19,height));
          vec3 above=mix(tone,vec3(.09,.22,.35),smoothstep(.015,.50,R.y));
          above+=tone*(.06+.58*pow(facing,11.));
          vec3 scenery=mix(canopy,above,haze);
          vec3 seaTint=mix(vec3(.022,.082,.10),tone*.48,exp(-abs(R.y)*13.));
          vec3 shoreLight=mix(seaTint,scenery,smoothstep(-blur,blur,R.y));
          // Smoke glass retains the tint and soft reflection of the cabin
          // overhead. A warm mirrored sky should not obscure the interior.
          ribbon=mix(ribbon,shoreLight,${m===glass?'.40':'.78'});
          `:''}
          outgoingLight=outgoingLight*${m===glass?'.28':'1.'}+ribbon*level*${m===glass?'.56':m===bright?(s.hardware==='Graphite'?'.42':'.98'):m===chrome?'.88':m===hull?(s.coating==='Satin'?'.095':eve?'.20':'.33'):'.25'};
          ${m===hull&&!eve?`
          // Reflected sun on the lower topsides fades above the boot stripe.
          float bounce=(1.-smoothstep(.08,1.18,plating.y))*level${inlet?'':gulf?'*0.':'*.3'};
          vec2 drift=plating.xz+vec2(.27,.58)*plating.y;
          float swell=sin(dot(drift,vec2(4.12,2.76))+rippleClock*.92);
          float wave=sin(drift.x*7.18+swell+drift.y*3.1-rippleClock*.77);
          float crest=cos(drift.y*8.6+plating.y*6.26+wave-rippleClock*.92);
          outgoingLight+=bounce*vec3(.021,.128,.145)*(.22+.78*exp(-abs(wave+crest)*5.1));
          `:''}
          ${m===glass?`
          float glancing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
          diffuseColor.a=mix(diffuseColor.a,.92,.65*glancing);
          outgoingLight+=glancing*.21*level*${eve?'ribbon':'vec3(.62,.84,1.)'};
          `:''}
          ${!eve&&(m===hull||m===bright)?`
          float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          vec3 tint=mix(vec3(.34,.49,.61),vec3(1.,.79,.52),smoothstep(.28,.96,R.x));
          outgoingLight+=level*tint*(.045+.45*rim)*(1.0-roughnessFactor);
          outgoingLight+=level*vec3(.012,.082,.092)*smoothstep(.03,.5,-R.y)*(.78+.22*sin(R.z*48.+R.x*24.));
          `:''}
          #include <opaque_fragment>
        `)
      }
      m.customProgramCacheKey=()=>s.light+(eve?'evening':gulf?'gulf':seaView?'bay':'harbour')+m.type+(m===glass?'glass':m===chrome?'chrome':m===bright?'rail'+s.hardware:m===hull?'paint'+s.coating:'carbon')
    }
    function patch(g,m){
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(g.points.flat(),3))
      geom.setAttribute('uv',new T.Float32BufferAttribute(g.points.flatMap(([x,y,z])=>[x/2,z*.82+y]),2))
      geom.setIndex(g.indices)
      geom.computeVertexNormals()
      return add(geom,m)
    }
    // Rounded furniture and coamings are projected onto a smaller box plus radius.
    function soft(x,y,z,w,h,d,m,r=.04){
      r=Math.min(w/2,h/2,d/2,r)
      // Buttons, reveals and other small fittings only need two bevel
      // steps per edge. Keep full silhouettes for the upholstery and hull.
      const fine=Math.max(w,h,d)>.36&&r>.017
      const segments=compact?(fine?[4,4,4]:[2,2,2]):interior?(fine?[12,8,10]:[6,4,6]):(fine?[8,6,8]:[4,4,4])
      const g=new T.BoxGeometry(w,h,d,...segments)
      const a=g.attributes.position,n=g.attributes.normal
      const lim=new T.Vector3(w/2-r,h/2-r,d/2-r),lo=lim.clone().negate()
      for(let i=0;i<a.count;i++){
        const p=new T.Vector3().fromBufferAttribute(a,i)
        // Concentrate bevel samples near the edge, keeping the centre planar.
        for(const axis of ['x','y','z']){
          const half=lim[axis]+r
          const t=p[axis]/half
          p[axis]=Math.abs(t)<.001?0:Math.sign(t)*(lim[axis]+r*Math.abs(t))
        }
        const c=p.clone().clamp(lo,lim)
        const v=p.sub(c).normalize()
        c.addScaledVector(v,r)
        if(m===trim||m===teak||m.userData.ownsMap){
          // Unwrap in metres. Box UVs stretch across the broad, flat interior
          // when vertices are concentrated at the bevel.
          const u=n.getX(i)?c.z+z:c.x+x
          const w=n.getY(i)?c.z+z:c.y+y
          g.attributes.uv.setXY(i,u*.78,w*(m===trim||m===teak?1.62:1.1))
        }
        a.setXYZ(i,c.x,c.y,c.z)
        n.setXYZ(i,v.x,v.y,v.z)
      }
      return add(g,m,x,y,z)
    }
    function line(points,r,m){
      const curve=new T.CatmullRomCurve3(points.map(vec))
      const steel=m===bright||m===chrome
      const spans=compact?Math.max(6,Math.ceil(points.length*.84)):interior?Math.max(16,points.length*2):Math.max(12,Math.ceil(points.length*1.35))
      const radial=compact?(steel?6:5):interior?(steel?16:8):(steel?12:6)
      return add(new T.TubeGeometry(curve,spans,r,radial),m)
    }
    const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
    const body=shell(s)
    // The costing model emits each coloured band independently. Match
    // derivatives on both sides of each painted boundary so a specular
    // highlight can run from rail to waterline without faceted steps.
    const tangent=new T.Vector3(),rise=new T.Vector3(),p0=new T.Vector3()
    for(const g of body.sides){
      const mesh=patch(g,{below,stripe,hull}[g.finish])
      if(g.finish==='below')continue
      const {position,normal}=mesh.geometry.attributes
      const side=Math.sign(position.getZ(0))
      for(let j=0;j<position.count;j++){
        const i=j>>1,u=i/(position.count/2-1)
        const v=position.getY(j)/station(s,u).y
        tangent.fromBufferAttribute(position,i===position.count/2-1?j:j+2)
          .sub(p0.fromBufferAttribute(position,i?j-2:j))
        rise.fromArray(section(s,u,v+.001,side))
          .sub(p0.fromArray(section(s,u,Math.max(0,v-.001),side)))
        rise.cross(tangent).normalize()
        normal.setXYZ(j,rise.x,rise.y,rise.z)
      }
    }
    patch(body.aft,hull)
    teak.side=T.DoubleSide
    // Hollow, the deck stops at the cabin and leaves its floor open.
    const well=hollow?[.5-4.36/L,.5+4.6/L]:null
    if(well){
      for(const [a,b] of [[0,well[0]],[well[1],1]])patch(strip(u=>[-1,1].map(side=>section(s,a+(b-a)*u,1,side)),48),teak)
      for(const side of [-1,1])patch(strip(u=>{
        const p=section(s,well[0]+(well[1]-well[0])*u,1,side),q=[p[0],p[1],side*(cabin+.02)]
        return side<0?[p,q]:[q,p]
      },48),teak)
    }else patch(body.deck,teak)
    // Plank caulking follows the sheer, clipped to the beam at each station.
    for(let j=-18;j<=18;j++){
      const z=j*.135
      let end=1
      while(end>0&&section(s,end,1,1)[2]<Math.abs(z))end-=.005
      if(Math.abs(z)>section(s,0,1,1)[2])continue
      const runs=well&&Math.abs(z)<cabin+.03?[[0,well[0]],[well[1],end]]:[[0,end]]
      for(const [a,b] of runs)if(b>a)line(path(20,t=>{const p=station(s,a+(b-a)*t);return [p.x,p.y+.002,z]}),.004,ink)
    }
    for(const side of [-1,1]){
      function edge(t,lift=0){
        const [x,y,z]=section(s,t,1,side)
        return [x,y+lift,z]
      }
      line(path(82,t=>edge(t,.012)),.042,chrome)
      line(path(82,t=>edge(t,-.066)),.023,stripe)
      // Recessed side lights follow the flare and taper at either end.
      for(const [a,b] of [[.215,.535],[.54,.889]]){
        const glazing=strip(u=>[0,1].map(v=>{
          const t=a+(b-a)*u
          const taper=Math.min(1,Math.pow((1-u)*6,.75),Math.pow(u*8,.64))
          const h=.59+.125*t+(v-.5)*.25*taper
          const p=section(s,t,h,side)
          p[2]+=.019*side
          return p
        }),76)
        patch(glazing,carbon)
      }
      line(path(52,t=>{
        const p=section(s,.19+.74*t,.28+t*.18,side)
        p[2]+=.011*side
        return p
      }),.017,hull)
      const z=side*(section(s,.12,1,1)[2]+(s.open?wing.width/2:.035))
      if(s.open){
        soft(stern+2.55,1.19,z,wing.length,.095,wing.width,teak)
        for(let j=-4;j<=4;j++)rod([stern+.96,1.239,z+j*.12],[stern+4.13,1.239,z+j*.12],.004,trim)
      }else{
        soft(stern+2.55,1.06,z,wing.length,wing.width,.08,hull)
        soft(stern+2.55,1.65,z,wing.length,.044,.085,stripe)
      }
      for(let k=0;k<4;k++){
        soft(stern-1.15+k*.32,.5+.177*k,side*(B*.334),.42,.186,.76,hull)
        soft(stern-1.15+k*.32,.61+.177*k,side*(B*.334),.42,.033,.74,teak)
        soft(stern-1.36+k*.32,.558+.177*k,side*(B*.334),.012,.016,.64,warmLine)
      }
    }
    soft(stern-.49,.38,0,1.83,.23,B*.87,hull,.11)
    soft(stern-.49,.506,0,1.8,.038,B*.85,teak)
    for(let j=-18;j<=18;j++)rod([stern-1.37,.527,j*.12],[stern+.39,.527,j*.12],.004,trim)
    // Recessed transom locker, polished pull and illuminated step reveal.
    soft(stern-.022,.825,0,.049,.49,2.58,ink,.022)
    soft(stern-.051,.825,0,.026,.457,2.54,hull,.012)
    soft(stern-.073,.987,0,.034,.032,.49,chrome)
    soft(stern-.052,1.106,0,.04,.014,2.74,warmLine)
    soft(stern+1.31,1.346,0,2.48,.42,3.13,carbon,.16)
    for(let j=-1;j<=1;j++){
      if(j===0&&s.accessory&&s.accessory!=='None')continue
      soft(stern+1.32,1.63,j*1.001,2.34,.216,.988,cloth,.093)
      for(const side of [-1,1]){
        const z=j*1.001+side*.472
        line([[stern+.23,1.681,z],[stern+.27,1.707,z],[stern+.4,1.709,z],
          [stern+2.21,1.709,z],[stern+2.36,1.707,z],[stern+2.41,1.681,z]],.005,cloth)
      }
      soft(stern+2.26,1.817,j*1.001,.38,.18,.84,cloth,.089).rotation.z=.25
    }
    soft(stern+2.74,1.65,0,.25,.71,3.08,cloth,.118).rotation.z=.16
    const rear=-L*.218,front=L*.278,base=1.52
    // Hollow: her shell alone, for a page that brings a saloon of its own.
    if(hollow){
      for(const side of [-1,1])soft(-.16,1.38,side*(cabin+.01),L*.51,.28,.1,hull,.045)
      soft(-.16+L*.255-.05,1.38,0,.1,.28,cabin*2,hull,.045)
      soft(-4.85,1.38,0,1.04,.28,cabin*2-.02,hull,.05)
      soft(-4.85,base,0,1.04,.052,cabin*2,teak)
      for(let j=-14;j<=14;j++)rod([-5.36,base+.0265,j*.135],[-4.34,base+.0265,j*.135],.004,ink)
      if(detail){
        // This page's working displays, on the helm that room.mjs brings.
        const across=B/5.5,wide=s.drive==='Panoramic',middle=1.085*across
        const helm={x:2.1345*L/20.4,y:2.2161,slope:1.0088,size:wide?.468:.498,middle,span:.96}
        for(const d of [-1,1])instrument(d<0,middle+d*(wide?.2325:.25*across),helm)
        if(s.audio==='Premium')for(const side of [-1,1]){
          const x=2.198*L/20.4,z=side*1.80*across
          rod([x-.010,1.86,z],[x+.01,1.86,z],.082,chrome)
          rod([x-.016,1.86,z],[x-.010,1.86,z],.074,carbon)
          rod([x-.020,1.86,z],[x-.016,1.86,z],.026,chrome)
        }
        // Lamplight on the boards outside the doors.
        if(detail.power){
          const lamp=new T.PointLight(0xffd3a0,2.2*detail.power,3.4,2)
          lamp.position.set(-5.1*L/20.4,2.3,.3)
          root.add(lamp)
        }
      }
    }else{
      soft(-.16,1.38,0,L*.51,.28,cabin*2+.12,hull,.12)
      soft(-.16,base,0,L*.51,.052,cabin*2,teak)
    }
    const express=s.style==='Open express'
    function screen(t,h){
      if(express)h*=.53
      const angle=t*Math.PI/2
      return [front-(detail?Math.min(3.12,front-2.54):3.12)*h-1.18*(1-Math.cos(angle)),base+.21+h*1.67,(cabin-.25*h)*Math.sin(angle)]
    }
    patch(strip(t=>[screen(t*2-1,0),screen(t*2-1,1)]),glass)
    line(path(60,t=>screen(t*2-1,0)),.067,carbon)
    line(path(60,t=>screen(t*2-1,1)),.065,carbon)
    for(const sign of [-1,1]){
      const blade=(t,h)=>{
        const [x,y,z]=screen(sign*t,h)
        return [x+.031,y+.037,z]
      }
      line(path(13,u=>blade(.115+u*.468,.126+.029*u)),.014,ink)
      rod(blade(.17,0),blade(.374,.14),.018,carbon)
      rod(blade(.177,0),blade(.374,.121),.009,chrome)
    }
    for(const side of [-1,1]){
      const corner=h=>{
        if(express)h*=.53
        return [rear+1.66*h,base+.21+1.67*h,side*(cabin-.25*h)]
      }
      const sideWindow=(t,h)=>corner(h).map((v,i)=>v*(1-t)+screen(side,h)[i]*t)
      patch(strip(t=>[sideWindow(t,0),sideWindow(t,1)],36),glass)
      for(const t of [0,.46,.82,1])rod(sideWindow(t,0),sideWindow(t,1),.027,carbon)
      for(const h of [.01,.98])rod(corner(h),screen(side,h),.054,carbon)
      if(night)rod(sideWindow(0,.03),sideWindow(1,.03),.019,warmLine)
      if(!express){
        // Targa buttress sweeps back to the aft cockpit.
        const buttress=(t,d)=>[rear-2.12+3.79*t+d*(1.63-.87*t),1.26+2.14*t,side*(cabin+.31-.51*t)]
        patch(strip(t=>[buttress(t,0),buttress(t,1)],22),hull)
        for(const d of [0,1])line(path(20,t=>buttress(t,d)),.045,hull)
        line(path(20,t=>buttress(t,.11)),.017,stripe)
      }
      // Raised sculpted shoulders bridge the teak side decks and windscreen.
      patch(strip(t=>{
        const a=.145+.683*t
        const p=section(s,a,1,side)
        const lift=.11+.42*Math.sin(t*Math.PI)
        return [p,[p[0],p[1]+lift,p[2]*.921]]
      }),hull)
      line(path(48,t=>{
        const p=section(s,.145+.683*t,1,side)
        return [p[0],p[1]+.11+.42*Math.sin(Math.PI*t),p[2]*.921]
      }),.026,stripe)
      soft(.11,1.61,side*cabin,L*.45,.23,.125,carbon,.056)
      for(let j=0;j<3;j++)soft(stern+3.41+j*.56,1.58,side*1.55,.55,.27,.82,cloth,.087)
      soft(stern+3.97,1.73,side*1.97,1.78,.64,.19,cloth,.081)
      // Helm seating and exterior sun pads.
      const z=side*.8
      if(!hollow){
      // Telescoping stainless pedestal, foot ring, floating shell and fluted leather.
      pedestal(T,{root,add,rod,chrome,carbon},1.49,1.546,z)
      if(detail)detail.chair(z)
      else{
        soft(1.48,2.152,z,.751,.113,.714,trim,.056)
        soft(1.49,2.242,z,.7,.16,.68,cloth,.078)
        soft(1.109,2.555,z,.108,.844,.73,trim,.053).rotation.z=.165
        soft(1.18,2.566,z,.182,.808,.71,cloth,.09).rotation.z=.165
        for(let j=-3;j<=3;j++){
          soft(1.277,2.574,z+j*.073,.066,.539,.076,cloth,.032).rotation.z=.165
        }
        soft(1.155,2.921,z,.213,.178,.52,cloth,.086).rotation.z=.165
        for(const d of [-1,1]){
          const a=z+d*.322
          line([[1.65,2.248,a],[1.37,2.265,a],[1.251,2.382,a],[1.21,2.65,a],[1.115,2.88,a]],.065,cloth)
          line([[1.69,2.307,a],[1.37,2.322,a],[1.283,2.39,a],[1.249,2.65,a],[1.147,2.89,a]],.005,trim)
          rod([1.4,2.19,a],[1.4,2.491,a],.024,chrome)
          soft(1.463,2.496,a,.453,.069,.101,carbon,.031)
          soft(1.463,2.54,a,.458,.063,.107,cloth,.029)
        }
      }
      instrument(side<0,side*.51)
      soft(2.68,2.053,side*.9,.82,1.014,1.76,trim)
      // Ribs on the near face of the helm, clear of the backing panel.
      for(let i=0;i<12;i++)soft(2.174,2.065,side*(.069+i*.138),.061,.581,.122,trim,.022)
      const knee=side*.825
      soft(2.117,2.055,knee,.093,.431,.863,carbon,.046)
      soft(2.074,2.057,knee,.075,.409,.838,detail?.linen??cloth,.037)
      for(const d of [-1,1]){
        const edge=knee+d*.39
        line([[2.053,1.879,edge],[2.041,1.916,edge],[2.041,2.195,edge],[2.053,2.232,edge]],.004,trim)
      }
      }
      if(detail?.bow)continue
      soft(L*.332,1.915,side*.57,L*.124,.207,1.125,cloth,.092).rotation.z=.074
      soft(L*.282,1.99,side*.57,.5,.35,1.11,cloth,.148).rotation.z=.39
      for(const j of [-1,1])rod([L*.276,1.89,side*1.23+j*.009],[L*.39,2.045,side*1.23+j*.009],.027,chrome)
    }
    if(!hollow){
    const {tableX,tableTop}=saloonFurniture({L,B,add,line,finish,trim,cloth,carbon,chrome,warmLine,fabric:s.fabric,detail})
    if(detail)detail.dress(tableX,tableTop)
    else{
      const porcelain=enamel(0xe6e1d3)
      const accent=finish(s.fabric==='Marine'?0xe1d7c3:0x436a7c)
      const lum=new T.MeshBasicMaterial({color:0xffeed7})
      for(const side of [-1,1]){
        if(!s.cut&&s.style!=='Open express'){
          for(const x of [-3.9,-2.3,-.7,.9,1.8]){
            add(new T.CylinderGeometry(.075,.075,.015,20),lum,x,3.37,side*1.24)
          }
          soft(-1.32,3.38,side*.91,7.21,.016,.032,lum)
        }
      }
      if(!s.cut&&s.style!=='Open express'){
        soft(-1.4,3.34,0,7.42,.11,1.71,trim)
        for(let j=-9;j<=9;j++)soft(-1.4,3.28,j*.086,7.36,.03,.074,teak,.008)
        for(const x of [-2.6,.94]){
          const light=new T.PointLight(0xffebd3,night?8.2:warm?1.85:1.25,4.6,2)
          light.position.set(x,2.94,0)
          root.add(light)
        }
      }
      for(const x of [tableX-.48,tableX-.18]){
        const y=tableTop+.065
        add(new T.CylinderGeometry(.095,.072,.13,32),porcelain,x,y,.13)
        add(new T.CylinderGeometry(.082,.082,.002,32),ink,x,y+.066,.13)
        add(new T.TorusGeometry(.044,.01,8,28),porcelain,x+.093,y,.13)
      }
      soft(tableX+.295,tableTop+.025,-.065,.37,.041,.265,accent).rotation.y=.26
      soft(tableX+.295,tableTop+.012,-.065,.369,.024,.264,white).rotation.y=.26
    }
    soft(2.7,2.14,0,1,.78,3.55,ink)
    soft(2.154,2.44,0,.094,.012,3.502,warmLine)
    soft(2.145,2.492,0,.124,.078,3.548,trim)
    // Brushed reveal and a shadow line between the ribs and the dash brow.
    soft(2.167,2.386,0,.075,.071,3.512,carbon,.024)
    soft(2.122,2.411,0,.018,.008,3.504,bright,.004)
    soft(2.166,1.739,0,.069,.069,3.494,carbon,.022)
    soft(2.136,1.774,0,.012,.013,3.49,bright,.006)
    for(const side of [-1,1]){
      soft(2.547,2.643,side*1.302,.386,.134,.485,carbon,.061)
      for(const d of [-1,1]){
        const z=side*1.302+d*.074
        rod([2.535,2.707,z],[2.447,2.841,z],.021,chrome)
        soft(2.446,2.841,z,.134,.072,.099,ink,.034)
        soft(2.446,2.879,z,.067,.004,.04,chrome)
      }
    }
    for(let j=0;j<8;j++){
      const z=-.955+j*.167
      soft(2.246,2.599,z,.133,.036,.106,carbon,.012)
      soft(2.214,2.619,z,.014,.004,.048,warmLine)
    }
    rod([1.976,2.45,.78],[2.06,2.45,.78],.087,chrome)
    rod([1.966,2.45,.78],[1.98,2.45,.78],.073,ink)
    rod([1.96,2.45,.78],[1.967,2.45,.78],.026,stripe)
    soft(2.64,2.53,0,1.06,.12,3.6,ink)
    if(detail)detail.bridge()
    else{
      const wheel=add(new T.TorusGeometry(.224,.026,14,64),carbon,2.02,2.45,.78)
      wheel.rotation.y=Math.PI/2
      for(let i=0;i<3;i++)rod([2.02,2.45,.78],[2.02,2.45+.22*Math.sin(i*2.094),.78+.22*Math.cos(i*2.094)],.015,alloy)
    }
    rod([2.02,2.45,.78],[2.34,2.45,.78],.055,ink)
    }
    if(!s.cut&&s.style!=='Open express'){
      // Compound-curved roof. A slim metal rim encloses the glass centre.
      const canopy=(u,v,offset=0)=>{
        const a=Math.abs(v)
        return [(-.349+.046*a**3+u*(.48-.102*a**3))*L,
          3.45+.17*Math.sin(Math.PI*u)-.17*a*a+offset,
          v*(B*.38-.15*u-.13*u**6)]
      }
      for(let j=0;j<22;j++){
        const a=j/11-1,b=(j+1)/11-1
        patch(strip(t=>[canopy(t,a),canopy(t,b)],40),Math.abs(a+b)<1.18&&j!==10&&j!==11?carbon:hull)
        patch(strip(t=>[canopy(t,a,-.127),canopy(t,b,-.127)],40),carbon)
      }
      for(const sign of [-1,1]){
        patch(strip(t=>[canopy(t,sign),canopy(t,sign,-.127)],48),hull)
        line(path(48,t=>canopy(t,sign,-.093)),.019,night?warmLine:stripe)
      }
      for(const u of [0,1])patch(strip(t=>[canopy(u,2*t-1),canopy(u,2*t-1,-.127)],44),carbon)
      if(s.style==='Flybridge'){
        flybridge(s,{root,add,rod,line,soft,hull,teak,trim,bright,ink,carbon,glass,cloth,detail,instrument,warmLine})
        // Keep these separate from the chair and sofa shade in cabinContact.
        if(detail)contactShade(T,root,[
          [-3.68,3.799,-.409,.132,.132,.155],
          [-3.02,3.799,-.409,.132,.132,.155],
          [.416,3.799,0,.325,1.35,.07]
        ])
      }else{
        soft(-1.72,3.674,0,1.59,.185,.72,carbon,.088)
        soft(-1.4,3.774,0,.67,.086,.55,chrome,.042)
        for(const z of [-.26,.26])rod([-1.47,3.74,z],[-1.9,4.12,z],.028,carbon)
        soft(-1.87,4.119,0,.34,.061,1.28,carbon)
      }
    }
    outfit(s,{line,rod,soft,hull,carbon,chrome,bright,teak,ink,white,station,section})
    batchHull(root,!!interior)
    // The homepage supplies its own terrain and planar water pass.
    if(!inlet){
      if(s.location===locations[2])waitemataHarbour(add,night,warm,eve)
      else if(s.location===locations[1])bayOfIslands(add,night,warm,eve)
    }
    fitOut(detail?{...s,audio:'Standard'}:s,{add,soft,line,rod,chrome,ink,white,carbon,teak,stripe,stern,B,L,station})
    const moorings=interior&&s.location!==locations[0]?anchorage(T,add,s.location==='Waitematā',s.sea):null
    const waves=inlet?null:sea(camera,root,s.sea,s.light,L,B,sunward,eve,gulf)
    const animate=(time,dirty)=>{
      rippleClock.value=time*(s.sea==='Calm'?.44:s.sea==='Chop'?1.32:.85)
      moorings?.(time)
      waves?.(time,dirty)
      detail?.animate(time)
    }
    return {animate,positions(label,aspect){
      const zoom=Math.max(1,1.56/aspect),k=L/20.4
      const q=zoom*k
      const phone=aspect<1
      const pose=detail?.bow?.pose(label,aspect)
      if(pose)return pose
      switch(label){
        case 'Platform':{
          const cx=stern-.75-(s.extension||0)/2
          const reach=Math.max(6.5,6.1/aspect)
          return [[cx-.025,reach,.001],[cx,.53,0],50]
        }
        case 'Davit':
        case 'Fit plan':
        case 'Foredeck':return [[L*.5+2.15,4.52,1.62],[L*.465,1.89,0],phone?61:46]
        case 'Bow':return [[L*.65,3.45,1.15],[1,2.26,0],phone?69:50]
        case 'Stern':return [[stern-7.75*zoom,4.26*zoom,4.2],[stern+3,2,0],49]
        case 'Upper lounge':return [[-5.29,5.164,.32],[-2.708,4.491,-.112],phone?82:61]
        case 'Upper table':return [[-4.177,4.969,.56],[-3.334,4.506,-.466],phone?71:42]
        case 'Upper helm':return [[-1.047,5.235,.215],[.191,4.744,phone?.51:.31],phone?79:63]
        case 'Above':return overhead(s,aspect)
        case 'Rails':return [[.405*L,3.13,B*.77],[.268*L,1.91,B*.348],phone?68:48]
        case 'Joinery':return [[-.61,2.712,-.192],[1.39,2.349,phone?.876:.445],phone?56:42]
        case 'Skipper':return [[1.407,2.97,.71],[2.452,phone?2.603:2.52,.544],phone?82:67]
        case 'Lounge':return [[-.13*k,2.68,1.19],[-2.06*k,2.15,-.43],phone?73:53]
        case 'Saloon':return detail?[[rear-.68,2.63,.07],[-1.1*k,2.31,0],phone?84:53]: [[rear-.42,2.92,.43],[-1.53*k,2.17,-.20],phone?73:58]
        case 'Helm':return detail?[[1.26,3.065,.026],[2.54,2.705,phone?.414:.11],phone?81:55]:[[1.19,3.033,-.051],[2.54,2.674,.215],phone?79:61]
        case 'Harbour':return [[17.9*q,5.4*q,19.0*q],[-.65,2.85,0],phone?61:43]
        default:return phone?[[20.8*k,7.0,16.6*k],[.95,1.68,0],59]:[[13*q,4.69*q,16.33*q],[.82,1.37,0],34]
      }
    }}
  }
}

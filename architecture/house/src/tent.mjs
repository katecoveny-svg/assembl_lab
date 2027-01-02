import {rainforest,scrub} from './rainforest.mjs?v=forest10'
import {eased} from './tailoring.mjs?v=linen5'
import {exterior} from './framing.mjs?v=fold1'
import {fine} from './fine.mjs'
import {cabbageTrees,flight} from './grove.mjs?v=forest10'
import {barkFramework} from './bark.mjs?v=plates2'
import {hearth} from './hearth.mjs?v=tailor2'
import {rippleCurtains,sleepingLoft,warm} from './loft.mjs?v=linen5'
import {tintBoards,stainedGrain,honedBasalt} from './finishes.mjs?v=shore1'
import {winder} from './tent-stair.mjs?v=chalk4'
import {loungeSuite,diningSuite} from './tent-living.mjs?v=sofa2'
import {gardenEdge,deckChairs,fireBenches} from './tent-exterior.mjs?v=fold2'
import {takeoff} from './products.mjs'
import {spanAt,pathWidth,pathLength,centreAt,leftAt,taper} from './platform.mjs'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {kawakawa} from '../../../shared/garden/understory.mjs?v=canopy4'
import * as T from 'three'
import {glazing,reflectionProgram} from '../../../shared/garden/surface.mjs'
import {architecturalDetail} from '../../../shared/rendering/architecture.mjs?v=1'
import {frontPane,coatedRoof} from '../../../shared/design/nz-finishes.mjs'
import {plant} from '../../../shared/garden/plants.mjs'
import {woodland} from '../../../shared/garden/woodland.mjs?v=plates2'
import {treeFerns} from './mamaku.mjs?v=light12'

// A repeating 2.8 m soil sample, packed once for every material edit.
// Red carries relief, green roughness, blue the leaf / moss mix and
// alpha a low-frequency field sampled separately to break up the repeat.
let forestSample
function litter(){
  if(forestSample)return forestSample
  let seed=1087
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const n=256,bytes=new Uint8ClampedArray(n*n*4)
  const grid=Float32Array.from({length:n*n},rand)
  const noise=(i,j,k)=>{
    const x=i*k/n,y=j*k/n,a=x|0,b=y|0
    const u=x-a,v=y-b,x1=(a+1)%k,y1=((b+1)%k)*n
    return (grid[a+b*n]*(1-u)+grid[x1+b*n]*u)*(1-v)+(grid[a+y1]*(1-u)+grid[x1+y1]*u)*v
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=4*(i+j*n)
    const cloud=.64*noise(i,j,4)+.36*noise(i,j,8)
    const mound=.43*noise(i,j,16)+.32*noise(i,j,32)+.25*noise(i,j,64)
    const grit=rand()-.5
    bytes[k]=54+71*mound+54*cloud+grit*97
    bytes[k+1]=183+52*cloud+19*rand()
    bytes[k+2]=128+(cloud-.5)*282+(mound-.5)*182+grit*74
    bytes[k+3]=cloud*255
  }
  // Press a shadow under each curling leaf and twig. Wrap the strokes
  // across both seams. A fine centre vein catches glancing sunlight.
  for(let s=0;s<1050;s++){
    const x=rand()*n,y=rand()*n,a=rand()*6.283,c=Math.cos(a),d=Math.sin(a)
    const stick=s%8===0,l=stick?7+rand()*17:2+rand()*6
    const w=stick?.55+rand()*.8:l*(.18+.26*rand())
    const arc=(rand()-.5)*l*.48,tone=102+124*rand(),colour=stick?34:rand()*86
    for(let u=-l;u<=l;u+=.76){
      const q=u/l,b=stick?w:w*Math.sqrt(1-q*q)
      for(let v=-b;v<=b;v+=.72){
        const h=v+arc*q*q,i=Math.floor(x+u*c-d*h),j=Math.floor(y+u*d+c*h)
        const k=4*((i&255)+((j&255)<<8)),shade=4*(((i+1)&255)+(((j+1)&255)<<8))
        bytes[shade]=Math.min(84,bytes[shade])
        bytes[k]=tone+(Math.abs(v)<.39?24:0)+v*8
        bytes[k+1]=stick?219:178+28*q
        bytes[k+2]=colour
      }
    }
  }
  const tex=new T.DataTexture(new Uint8Array(bytes.buffer),n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.repeat.set(30,30)
  tex.anisotropy=4
  tex.generateMipmaps=true;tex.needsUpdate=true
  return forestSample=tex
}
function forestFloor(s,sites,fireX,fireZ){
  // Keep natural cast shadows from the full stand. Add soft contact
  // underneath roots and decks even when the orbit clears the near bank.
  const size=192,span=42,pixel=size/span
  const ao=new Uint8Array(size*size).fill(255)
  for(const [x,,z,width] of sites){
    const cx=size*.5+x*pixel-.5,cy=size*.5-z*pixel-.5
    const rad=Math.max(2.3,width*pixel)
    for(let j=Math.max(0,Math.floor(cy-rad));j<=Math.min(size-1,cy+rad);j++)
      for(let i=Math.max(0,Math.floor(cx-rad));i<=Math.min(size-1,cx+rad);i++){
        const q=((i-cx)**2+(j-cy)**2)/(rad*rad)
        ao[i+j*size]*=1-.45*Math.exp(-31*q)-.32*Math.exp(-4*q)
      }
  }
  const contact=new T.DataTexture(ao,size,size,T.RedFormat)
  contact.magFilter=contact.minFilter=T.LinearFilter
  contact.needsUpdate=true
  const material=new T.MeshStandardMaterial({map:contact,bumpMap:litter(),bumpScale:.004,
    roughnessMap:litter(),roughness:1,metalness:0})
  material.userData.ownsMap=true
  material.customProgramCacheKey=()=>'waiheke-floor-2'
  material.onBeforeCompile=shader=>{
    shader.uniforms.houseFoot={value:new T.Vector4(s.width*.5,s.length,fireX,-fireZ)}
    shader.fragmentShader='uniform vec4 houseFoot;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 earth=(vMapUv-.5)*84.;
      vec2 swale=mat2(.8,.6,-.6,.8)*earth;
      float patchiness=texture2D(bumpMap,swale*.047).a;
      float scatter=texture2D(bumpMap,swale*.29).a;
      // Cross the grain at an incommensurate pitch in damp hollows.
      vec4 humus=mix(texture2D(bumpMap,vBumpMapUv),texture2D(bumpMap,swale*.427),
                     .08+.78*smoothstep(.32,.69,scatter));
      float cover=smoothstep(.09,.69,humus.b+.58*(patchiness-.5)+.42*(scatter-.5));
      vec3 loam=mix(vec3(.064,.042,.021),vec3(.125,.089,.046),humus.r);
      vec3 moss=mix(vec3(.031,.054,.023),vec3(.085,.121,.042),patchiness);
      vec2 edgeHouse=abs(earth-vec2(0.,houseFoot.y*.5))-vec2(houseFoot.x,.5*houseFoot.y);
      vec2 edgeCourt=abs(earth-houseFoot.zw)-vec2(1.93,1.86);
      float baseShade=smoothstep(-.8,.68,min(max(edgeHouse.x,edgeHouse.y),max(edgeCourt.x,edgeCourt.y)));
      float underTree=texture2D(map,.5+earth/42.).r;
      underTree=mix(underTree,1.,smoothstep(19.,21.,max(abs(earth.x),abs(earth.y))));
      float dappling=.68+.61*smoothstep(.24,.77,scatter*.63+patchiness*.37);
      diffuseColor.rgb*=mix(loam,moss,cover)*(.22+1.56*humus.r)*dappling*underTree*mix(.22,1.,baseShade);
    `)
  }
  return material
}

export function drawTent(s,{root,add,rod,box,finish,slab,frame,white,stone,shell,oak,fabric,g,room,planting,previewPlanting,invalidate}){
  const {width:w,length:d,height:h,projection:p,deck}=s
  const {front:f,back,deckWidth:b,loftDepth:l,loftWidth:q,heightAt,axis,tail}=g
  const half=w/2, radius=z=>half*taper(z,d)
  // The panorama's ground is warm timber. In the white room, approximate
  // a second diffuse bounce off the lining and balance the lamp spill
  // against natural light. Preserve variations in diffuse intensity, the
  // specular response and the original evening light.
  const day=s.time==='Daylight'
  function chalk(m){
    const base=m.customProgramCacheKey(),prior=m.onBeforeCompile
    m.onBeforeCompile=(shader,renderer)=>{
      prior.call(m,shader,renderer)
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        const vec3 chalkWeights=vec3(.2126,.7152,.0722);
        vec3 keyLight=reflectedLight.directDiffuse;
        vec3 bounce=reflectedLight.indirectDiffuse;
        float reflected=dot(bounce,chalkWeights);
        reflectedLight.directDiffuse=mix(keyLight,vec3(dot(keyLight,chalkWeights)),.52);
        reflectedLight.indirectDiffuse=mix(bounce,vec3(reflected),.84)+vec3(reflected)*.16;`)
    }
    m.customProgramCacheKey=()=>base+'|chalk'
    return m
  }
  white=day?chalk(fine(new T.MeshStandardMaterial({color:0xf8f8f6,roughness:.9})))
    :warm(fine(white,{tone:'#efebe3'}),0)
  const dark=finish('#181f23'),cream=fine(finish('#fffdf5'),{tone:'#f3f0e8',edge:.16,broad:.03})
  const panel=new T.MeshStandardMaterial({color:s.roof==='FlaxPod'?0x24272b:0xafbec0,metalness:.10,roughness:.405,side:T.DoubleSide})
  if(s.roof==='FlaxPod')coatedRoof(panel)
  const plaster=new T.MeshStandardMaterial({color:day?0xf8f8f6:0xf2eee6,side:T.DoubleSide,roughness:.9})
  // Soften the junction of the interior lining and the deck-level floor.
  plaster.onBeforeCompile=shader=>{
    // A shallow, sheltered soffit meets the raking frame at the glass.
    // The shadow line is measured along the overhang, with warmer deck
    // bounce below the lip. Leave the white finish inside the room intact.
    shader.uniforms.rakeDepth={value:p}
    shader.uniforms.loftDepth={value:l}
    shader.vertexShader='varying vec2 lining;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n lining=(modelMatrix*vec4(position,1.)).yz;')
    shader.fragmentShader=architecturalDetail+'varying vec2 lining; uniform float rakeDepth,loftDepth;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Shade the two sides of the mezzanine return as well as the floor.
      float interior=1.-smoothstep(-.015,.045,lining.y);
      float overLoft=smoothstep(-loftDepth-.075,-loftDepth+.06,lining.y)*interior;
      float underDeck=overLoft*(1.-smoothstep(2.8,3.02,lining.x));
      float seam=assemblJoint(-lining.y,1.2,.0035);
      float edgeDistance=lining.x>2.94?lining.x-3.:2.88-lining.x;
      float enclosure=assemblContact(lining.x)+overLoft*assemblContact(edgeDistance);
      float sky=smoothstep(-6.6,-.05,lining.y);
      outgoingLight *= 1.-.92*enclosure-.31*seam*interior;
      outgoingLight *= mix(vec3(.79,.77,.74),vec3(1.,1.015,1.03),sky);
      // The overhang shelters the ceiling and the back of the sofa.
      float fade=1.-smoothstep(-loftDepth,-.04,lining.y);
      float corner=1.-smoothstep(.0,.52,abs(edgeDistance));
      outgoingLight *= 1.-underDeck*(.07+.24*fade+.115*corner);
      outgoingLight *= 1.-interior*(.065+.18*fade);
      // Broad window bounce falls off with distance to the gable and sill.
      float openEnd=exp(-.38*abs(lining.y));
      // The upstairs lining sees the blue end of the sky through the
      // gable. Keep its cool return local to the glazing and above the bed.
      float loftSky=overLoft*smoothstep(3.,3.65,lining.x)*(1.-enclosure);
      outgoingLight+=diffuseColor.rgb*vec3(.042,.063,.091)*loftSky*openEnd;
      float bounceBand=1.-smoothstep(.22,1.69,abs(lining.x-1.27));
      outgoingLight += diffuseColor.rgb*vec3(.19,.184,.166)*underDeck*(1.-enclosure)*openEnd*(.47+.79*bounceBand);
      outgoingLight *= 1.-.17*underDeck*corner;
      float soffit=smoothstep(-.035,.032,lining.y);
      float reveal=1.-smoothstep(.018,.135,abs(lining.y-.013));
      float wash=smoothstep(0.,rakeDepth,lining.y);
      outgoingLight *= mix(vec3(1.),vec3(.56,.529,.486)+.235*wash,soffit)*(1.-.27*reveal);
      #include <opaque_fragment>`)
  }
  fine(plaster,{broad:.07,speck:.03,edge:.06},true)
  if(day)chalk(plaster)
  else warm(plaster,0)
  function skin(faces){
    // Share the continuous normals across both skins. Each strip of the tapered roof is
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
    return geo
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
  const slabFloor=room.floor(w,d,undefined,axis(-d))
  // Match the floor's contact shading to the actual taper and loft opening.
  // Preserve the material's existing indirect light and aggregate grain.
  if(slabFloor){
    const m=slabFloor.material,prior=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'|tent-floor-1'
    m.onBeforeCompile=(shader,renderer)=>{
      prior.call(m,shader,renderer)
      shader.uniforms.tentSize={value:new T.Vector3(half,d,l)}
      shader.fragmentShader=architecturalDetail+'uniform vec3 tentSize;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 atFloor=cameraPosition-vViewPosition*mat3(viewMatrix);
        float edge=tentSize.x*(1.+.8*atFloor.z/tentSize.y)-abs(atFloor.x+atFloor.z*${axis(-1).toFixed(7)});
        float contact=assemblContact(edge)+.74*assemblContact(atFloor.z);
        float cover=smoothstep(-tentSize.z-.45,-tentSize.z+.4,atFloor.z);
        float daylight=smoothstep(-5.7,-.18,atFloor.z);
        outgoingLight*=mix(vec3(.73,.69,.64),vec3(1.03,1.05,1.08),daylight);
        outgoingLight*=max(.26,1.-contact-.105*cover);
        outgoingLight+=diffuseColor.rgb*vec3(.168,.17,.159)*daylight*(1.-contact);
        #include <opaque_fragment>`)
    }
  }
  add(triangle(back),shell,axis(-d),0,-d).scale.x=taper(-d,d)
  shell.side=T.DoubleSide
  for(const sign of [-1,1]){
    const e=half*sign
    if(sign<0||!s.cut){
      const outside=g.slope(sign)
      const sheet=skin(outside)
      add(sheet,panel)
      add(sheet,plaster,0,-.114,0)
      surface([[[e,0,0],[0,h,p],[0,h-.114,p]],[[e,0,0],[0,h-.114,p],[e,-.114,0]]],panel)
      rod([e,0,0],[0,h,p],.046,panel)
      rod([axis(-tail),0,-tail],[e,0,0],.047,panel)
      // One folded profile per joint. A narrow cap catches the sky above
      // a recessed vertical web. Batch the joints into a single mesh per side.
      const folds=[]
      const joint=(z)=>{
        const cross=(dz,rise)=>{
          const at=z+dz,edge=at<=0?e*taper(at,d):e*(1-at/p)
          const bottom=at<=0?0:h*at/p,top=heightAt(at)
          const nx=sign*(top-bottom),ny=Math.abs(edge),scale=rise/Math.hypot(nx,ny)
          return [[axis(at)+edge+nx*scale,bottom+ny*scale,at],[axis(at)+nx*scale,top+ny*scale,at]]
        }
        let [a,b]=cross(-.006,-.006)
        for(const [dz,rise] of [[-.006,.026],[-.009,.028],[-.009,.033],[.009,.033],[.009,.028],[.006,.026],[.006,-.006]]){
          const [c,d]=cross(dz,rise)
          folds.push([a,b,c],[b,d,c])
          a=c;b=d
        }
      }
      const count=Math.ceil(tail/.275)
      for(let j=1;j<count;j++)joint(-tail*j/count)
      // The projecting tip is a separate plane. End seams on its diagonal barge.
      for(let j=1;j<9;j++)joint(j*p/9)
      surface(folds,panel)
    }
    rod([e,0,0],[0,f,0],.048,frame)
    const edge=(z,y)=>[centreAt(b,deck,z)+sign*spanAt(b,deck,z)/2,y,z]
    const entry=sign<0?pathWidth(deck):0
    const count=Math.ceil(Math.hypot(deck-entry,edge(entry,0)[0]-edge(deck,0)[0])/.105)
    const blade=new T.Shape()
    blade.moveTo(-.038,0);blade.lineTo(.038,0);blade.lineTo(.038,.88)
    blade.bezierCurveTo(.038,.921,.009,.949,0,.979)
    blade.bezierCurveTo(-.009,.949,-.038,.921,-.038,.88)
    blade.closePath()
    // One draw per run. Ease the edges of the 19 mm painted blades
    // for narrow highlights as the viewer moves along the return.
    const picket=new T.ExtrudeGeometry(blade,{depth:.0166,bevelThickness:.0012,
      bevelSize:.0012,bevelSegments:1,curveSegments:4}).translate(0,.0012,.0012)
    const enamel=new T.MeshStandardMaterial({color:0x242729,roughness:.44})
    const rail=new T.InstancedMesh(picket,enamel,count)
    const yaw=-Math.atan2(deck-entry,edge(deck,0)[0]-edge(entry,0)[0])
    const pose=new T.Matrix4().makeRotationY(yaw)
    for(let i=0;i<count;i++){
      pose.setPosition(...edge(entry+(deck-entry)*i/count,0))
      rail.setMatrixAt(i,pose)
    }
    rail.name='Tent House · deck balusters'
    rail.castShadow=rail.receiveShadow=true
    root.add(rail)
    for(const y of [.12,.812])rod(edge(entry,y),edge(deck,y),.025,dark)
    rod(edge(0,-.115),edge(deck,-.115),.082,dark)
    for(const z of [.12,deck*.5])box(...edge(z,-.45),.122,.79,.122,dark)
    const z=sign<0?0:pathWidth(deck),x=leftAt(b,deck,z)
    rod([x,-.115,z],[x-pathLength,-.115,z],.065,dark)
    box(x-pathLength,-.45,z,.122,.79,.122,dark)
  }
  for(const [y,depth] of [[.46,.92],[-.45,.79]]){
    box(centreAt(b,deck,deck),y,deck,.072,depth,.072,dark)
  }
  rod([axis(-tail),0,-tail],[0,f,0],.054,panel)
  rod([0,f,0],[0,h,p],.054,panel)
  if(!s.cut){
    const glass=frontPane(glazing,reflectionProgram,w,f)
    glass.geometry.dispose()
    glass.geometry=triangle(f)
    glass.userData.tentPane=true
    if(day){
      // The forest above the fence is brighter than the sheltered room.
      // Lift high reflections while leaving the entry visible through the pane.
      glass.material.fragmentShader=glass.material.fragmentShader.replace(
        'vec3 col=texture2DProj(tDiffuse,vUv).rgb;',
        'vec3 col=texture2DProj(tDiffuse,vUv).rgb*(1.18+1.73*smoothstep(.9,4.9,world.y));')
    }
    glass.position.set(0,0,.013)
    root.add(glass)
  }
  const span=w*(1-3/f)
  // Cap the platform edge and recess its shadow line behind the transom.
  box(0,2.965,-.007,span,.17,.118,frame)
  box(0,3.007,.054,span,.056,.011,finish('#959894'))
  box(0,2.895,.055,span,.018,.016,dark)
  box(0,f/2,0,.044,f,.073,frame)
  box(0,.026,0,w,.052,.062,frame)
  box(-w*.196,1.47,0,.036,2.94,.063,frame)
  box(-w*.196+.05,.98,.078,.021,.33,.021,frame)
  for(const y of [.86,1.10])rod([-w*.196+.05,y,.08],[-w*.196,y,.023],.01,frame)
  box(-w*.098,2.823,0,w*.196,.071,.065,frame)
  // Sill return, inside glazing seals and a recessed underside at the loft lip.
  if(!s.cut){
    box(0,.013,-.052,w-.096,.026,.042,dark)
    box(0,.025,-.063,w-.116,.007,.009,frame)
    for(const side of [-1,1]){
      rod([side*(half-.038),.024,-.019],[0,f-.106,-.019],.018,frame)
      rod([side*(half-.058),.024,-.032],[0,f-.142,-.032],.006,dark)
    }
  }
  // The loft follows both wall lines back from the transom. Build a
  // single closed slab with a soffit rather than two paper-thin wings.
  const platform=new T.BoxGeometry(1,.12,l),pp=platform.attributes.position
  for(let i=0;i<pp.count;i++){
    const z=pp.getZ(i)-l/2
    pp.setX(i,axis(z)+pp.getX(i)*(z<-.01?q:span))
  }
  platform.computeVertexNormals()
  add(platform,white,0,2.94,-l/2)
  box(axis(-l),2.901,-l-.002,q-.024,.013,.006,dark)
  box(axis(-l),2.884,-l+.026,q-.024,.011,.058,frame)
  for(const sign of [-1,1])box(sign*span*.5,1.49,0,.037,2.97,.06,frame)
  const oat=room.bone.clone()
  oat.color.set(0xcaad90)
  // Low sleeping platform and a charcoal and chalk woven cover.
  const bedside=sleepingLoft({root,axis,add,room,s,finish,fine,loftDepth:l,loftWidth:q,heightAt,radius,lights:s.lights})
  rippleCurtains({add,frame,room,s,span,front:f,heightAt,radius})
  const stairStart=root.children.length
  const {z:cz}=winder({add,room,cream,loftDepth:l,heightAt,radius,chalk:day?chalk:null})

  // Translate the spiral as a rigid unit, preserving the round flight.
  const translateSince=(i,x)=>{for(const mesh of root.children.slice(i))mesh.position.x+=x}
  translateSince(stairStart,axis(-l))
  const kitchenStart=root.children.length
  // Black kitchen core sits behind the stair, leaving a passage on the left.
  // Black-stained timber joinery with a fine grain; honed basalt has no veins.
  const black=stainedGrain(new T.MeshStandardMaterial({color:0x24262a,roughness:.42}))
  if(s.stone==='Basalt')honedBasalt(room.stone)
  const graphite=finish('#141519')
  const counter=cz-Math.min(3.05,Math.max(1.78,d*.19))
  const zEnd=counter-1.45
  const run=Math.min(2.35,Math.max(1.12,radius(counter-.34)*(1-1.09/heightAt(counter-.34))+.38)),k=run*.5-.46
  const core=Math.max(.18,heightAt(zEnd-.44)-.14),edge=y=>radius(zEnd-.44)*(1-y/core)
  const A=-.257
  const top=Math.min(2.44,core*(1-.38/radius(zEnd-.44)))
  const body=new T.Shape([[A,0],[edge(0),0],[edge(top),top],[A,top]].map(v=>new T.Vector2(...v)))
  add(new T.ExtrudeGeometry(body,{depth:.43,bevelEnabled:false}),black,0,0,zEnd-.44)
  room.shade((A+edge(0))/2,0,zEnd-.22,(edge(0)-A)*1.2,.86,.66)
  box(A-.027,top/2,zEnd-.31,.061,top,.66,black)
  const fridge=Math.min(.822,edge(top*.69)-A-.06)
  for(const [low,high] of [[.05,top*.34],[top*.34+.009,top*.71],[top*.71+.009,top]]){
    const width=Math.min(fridge,edge(high)-A-.02)
    eased(add,A+width/2,(low+high)/2,zEnd+.006,width,high-low,.031,black,.005)
    rod([A+.085,high-.06,zEnd+.053],[A+width-.065,high-.06,zEnd+.053],.012,graphite)
  }
  // Set the black core back, with a recessed plinth, grain-matched
  // drawers, slim shadow gaps and a folded bronze pull on the upper lip.
  box(k,.045,counter,run-.115,.09,.617,graphite)
  box(k,.449,counter,run-.067,.722,.731,graphite)
  const banks=Math.max(2,Math.round(run/.69)),bankWidth=(run-.076)/banks
  for(let i=0;i<banks;i++){
    const x=k+(i-(banks-1)*.5)*bankWidth
    for(const [low,high] of i===0?[[.093,.797]]:[[.093,.348],[.355,.61],[.617,.797]]){
      eased(add,x,(low+high)/2,counter+.379,bankWidth-.006,high-low,.026,black,.004,.24*i)
      eased(add,x,high-.024,counter+.399,bankWidth*.42,.006,.029,room.metal,.002)
      eased(add,x,high-.029,counter+.413,bankWidth*.42,.014,.005,room.metal,.002)
    }
  }
  room.island(k,.919,counter,run,.813,-run*.215,0,.391,.401)
  for(const sign of [-1,1])box(k+sign*(run-.033)*.5,.421,counter,.033,.841,.812,room.stone)
  const hob=k+run*.179
  box(hob,.924,counter,.532,.012,.407,graphite)
  for(const sign of [-1,1])add(new T.TorusGeometry(.096,.002,6,48),black,hob+.125*sign,.932,counter).rotation.x=Math.PI/2
  const hoodBase=Math.min(1.79,heightAt(counter-.26)*(1-(hob+.29)/radius(counter-.26))-.285)
  if(hoodBase>1.39){
    // Trim the extractor to the sloping lining on all four corners.
    const hood=new T.BoxGeometry(.59,1,.471),pos=hood.attributes.position
    for(let i=0;i<pos.count;i++){
      const level=heightAt(counter+pos.getZ(i))*(1-(hob+pos.getX(i))/radius(counter+pos.getZ(i)))-.112
      pos.setY(i,pos.getY(i)>0?level:hoodBase)
    }
    hood.computeVertexNormals()
    add(hood,black,hob,0,counter)

  box(hob,hoodBase,counter,.518,.011,.422,room.metal)
  for(let j=0;j<21;j++)box(hob,hoodBase-.007,counter-.161+j*.016,.46,.009,.008,graphite)
  }
  const kitchenX=axis(counter)
  translateSince(kitchenStart,kitchenX)
  const lightwell=new T.MeshBasicMaterial({color:s.time==='Dusk'?0x617891:0xf2faff,side:T.DoubleSide})
  function slot(sign,z0,z1,low,high){
    const a=(z,t)=>[axis(z)+sign*radius(z)*(1-t),heightAt(z)*t-.132,z]
    const A=a(z0,low),B=a(z1,low),C=a(z1,high),D=a(z0,high)
    surface([[A,B,C],[C,D,A]],lightwell)
    for(const [m,n] of [[A,B],[B,C],[C,D],[D,A]])rod(m,n,.019,cream)
  }
  slot(1,counter-.97,counter-.66,.24,.57)
  for(const side of [-1,1])slot(side,-l-.294,-l-.04,.72,.956)
  if(s.time!=='Dusk'){
    const sky=new T.PointLight(0xcce3ff,3.3,4,1.7)
    sky.position.set(half*.51,1.26,counter-.74)
    root.add(sky)
  }
  const seatsStart=root.children.length
  room.shade(k,0,counter,run*1.75,1.94)
  for(let j=-2;j<=2;j++)room.shade(k+j*(run-.47)*.25,0,counter,.98,1.31,.78)
  // Fine wire stools with an open seat.
  for(const x of [k-.35,k+.36]){
    const z=counter+.636
    for(const side of [-1,1]){
      const a=x+.177*side
      // Flat floor return with tangent bends into each upright. A single
      // smooth interpolation between the upright ends bows through the floor.
      const p=(y,d)=>new T.Vector3(a,y,z+d),path=new T.CurvePath()
      path.add(new T.LineCurve3(p(.625,-.17),p(.049,-.17)))
      path.add(new T.CubicBezierCurve3(p(.049,-.17),p(.02691,-.17),p(.009,-.15209),p(.009,-.13)))
      path.add(new T.LineCurve3(p(.009,-.13),p(.009,.13)))
      path.add(new T.CubicBezierCurve3(p(.009,.13),p(.009,.15209),p(.02691,.17),p(.049,.17)))
      path.add(new T.LineCurve3(p(.049,.17),p(.625,.17)))
      add(new T.TubeGeometry(path,80,.009,8),graphite)
      rod([x-.186,.625,z+.17*side],[x+.186,.625,z+.17*side],.011,graphite)
    }
    for(let j=-5;j<=5;j++)rod([x+j*.034,.637,z-.177],[x+j*.034,.637,z+.177],.007,graphite)
  }
  translateSince(seatsStart,kitchenX)
  // Service core and the low retreat behind it. Leave the west passage
  // open. The roof meets the floor beyond the last enclosed section.
  if(-d<zEnd-3.3){
    const near=zEnd-.47,far=near-Math.min(2.18,d+near-1.3)
    const left=z=>axis(z)-.29
    for(const z of [near,far]){
      const top=heightAt(z)-.16,r=radius(z)-.045
      const shape=new T.Shape([[-.29,.01],[r,.01],[0,top],[-.29,top*(1-.29/r)]].map(p=>new T.Vector2(...p)))
      add(new T.ExtrudeGeometry(shape,{depth:.061,bevelEnabled:false}),white,axis(z),0,z-.061)
    }
    for(const [a,b] of [[near,near-.41],[near-1.21,far]]){
      if(a<=b)continue
      const wall=new T.BoxGeometry(.061,1,a-b),p=wall.attributes.position
      for(let i=0;i<p.count;i++){
        const z=p.getZ(i)+(a+b)/2
        p.setXYZ(i,p.getX(i)+left(z),p.getY(i)>0?heightAt(z)*(1-.33/radius(z))-.15:0,z)
      }
      wall.computeVertexNormals()
      add(wall,white)
    }
    const z=far+.49
    room.turn(axis(z)+.15,.02,z,[[.18,0],[.166,.22],[.218,.34],[.2,.38],[.16,.38],[.123,.28]],white)
    slot(1,far+.15,far+.38,.24,.72)
    slot(1,far-1.53,far-1.27,.16,.79)
  }
  const {living,lx,lz}=loungeSuite({add,rod,room,s,cream,black,finish,radius,heightAt,loftDepth:l,invalidate})
  diningSuite({add,room,cream,s})
  for(const side of [-1,1])add(new T.CylinderGeometry(.102,.102,.007,48),white,.715*side,2.875,-l/2)
  // Mitre each course against both raking edges. Batch the boards in one draw.
  const stock=takeoff(s,b)
  const depth=stock?.item.thickness??.046
  const wood=finish(stock?.item.colour??'#bdb7ac',true)
  const courses=stock?.runs??[]
  if(!stock){
    for(const [start,length,path] of [[0,deck,false],[0,pathWidth(deck),true]]){
      const count=Math.ceil(length/.119)
      for(let i=0;i<count;i++)courses.push({path,z:start+i*length/count,end:start+(i+1)*length/count-.005,lengths:1})
    }
  }
  const planks=[]
  for(const {z,end,lengths,path} of courses){
    for(let j=0;j<lengths;j++){
      const board=new T.BoxGeometry()
      const {position,uv}=board.attributes
      for(let i=0;i<position.count;i++){
        const right=position.getX(i)>0
        const along=position.getZ(i)>0?end:z
        const span=path?pathLength:spanAt(b,deck,along)
        const origin=leftAt(b,deck,along)-(path?pathLength:0)
        const x=origin+(j+Number(right))/lengths*span+(right?-1:1)*Math.min(.001,span*.2)
        position.setXYZ(i,x,(position.getY(i)-.5)*depth-.006,along)
        uv.setXY(i,x*.49+z*3.7,along*1.4+j*.43)
      }
      board.computeVertexNormals()
      planks.push(board)
    }
  }
  // Each board weathers a little differently, with darker end grain.
  tintBoards(planks,7)
  const deckWood=wood.clone()
  deckWood.vertexColors=true
  add(mergeGeometries(planks),deckWood)
  for(const plank of planks)plank.dispose()
  // The photographed triangular forecourt reads as one clear surface.
  if(s.terrace==='Café chairs')deckChairs({add,room,dark,cream,wood},b,deck)
  for(const side of [-1,1])for(const z of [-.49,-l+.52]){
    box(side*q*.32,2.875,z,.123,.019,.123,dark)
    add(new T.CylinderGeometry(.033,.033,.018,18),new T.MeshBasicMaterial({color:s.time==='Dusk'?0xffde9d:0x82827e}),side*q*.32,2.86,z)
  }
  const night=s.time==='Dusk'
  // Place each pool at its actual diffuser, including after the bed turns
  // or a shorter layout loses a bedside table. A gentle near falloff keeps
  // detail in the linen. The tight cutoff contains spill in the loft.
  const readingLevel=s.lights[1]*(night?.62:day?.085:.28)
  for(const position of bedside){
    const bulb=new T.PointLight(0xffd4a3,readingLevel,2.62,1.24)
    bulb.position.copy(position)
    root.add(bulb)
  }
  for(const [i,x,y,z] of [[0,k+kitchenX,1.41,counter+.434],[2,lx,.494,lz],[3,-.77,1.78,cz+.65]]){
    const light=new T.PointLight(0xffb672,s.lights[i]*(i===2?1.9:night?7.3:2.5),6,1.75)
    light.position.set(x,y,z)
    root.add(light)
  }
  if(night){
    const wash=new T.PointLight(0xffd6ad,s.lights[2]*6.3,5)
    wash.position.set(1.4,2,1.6)
    root.add(wash)
    if(s.outdoor!=='Off'){
      const landing=new T.PointLight(0xffbc7a,2.25,4.6,1.8)
      landing.position.set(-.82,.53,Math.min(1.28,deck*.55))
      root.add(landing)
    }
  }
  // The Lab preview faces the glazed gable, with a compact native belt.
  // The studio still constructs the full side court and orbital planting.
  if(previewPlanting){
    slab(0,-.83,0,84,84,finish('#38462b'))
    planting(root,s)
    return {fire:flight(root),positions:(_,aspect)=>exterior(s,aspect)}
  }
  // A side boardwalk leads up to the separate fire deck seen in the garden photographs.
  const fireX=-b/2-pathLength+.57,fireZ=-6.54
  const iron=finish('#302926'),silver=finish('#99968d',true)
  const lit=night&&s.outdoor!=='Off'
  const amber=new T.MeshBasicMaterial({color:lit?0xffc576:0x776954})
  const planksOutside=[]
  function plank(x,y,z,width,depth){
    const board=new T.BoxGeometry(width,.047,depth).translate(x,y-.024,z)
    const {position,uv}=board.attributes
    for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)*.59+z*2.17,position.getZ(i)*1.53+x*3.4)
    planksOutside.push(board)
  }
  for(let j=0;j<39;j++)plank(fireX,.1*Math.floor(j/10),-(j+.5)*.12,1.11,.116)
  for(const side of [-1,1]){
    const x=fireX+side*.468
    for(let j=0;j<4;j++){
      box(x,j*.1-.118,-.6-j*1.2,.083,.178,1.19,dark)
      box(x,j*.05-.443,-.6-j*1.2,.1,.74+j*.1,.1,dark)
      box(x,j*.1+.036,-.6-j*1.2,.071,.07,.071,iron)
      box(x,j*.1+.08,-.6-j*1.2,.063,.018,.063,amber)
    }
    for(const z of [-1.7,0,1.7])box(fireX+side*1.68,-.25,fireZ+z,.155,1.06,.155,dark)
    for(let i=0;i<4;i++)box(fireX,.22-.124*i,fireZ+side*1.86,3.87,.116,.048,silver)
  }
  for(let i=0;i<31;i++)plank(fireX,.3,fireZ+(i-15)*.12,3.86,.116)
  box(fireX,.232,fireZ,3.81,.035,3.66,dark)
  for(const geo of planksOutside)geo.computeVertexNormals()
  tintBoards(planksOutside,13)
  const silverDeck=silver.clone()
  silverDeck.vertexColors=true
  // Low amber pools under the eight actual path lights. Apply the falloff
  // on the boards in local space, without eight additional scene lights.
  if(lit){
    silverDeck.customProgramCacheKey=()=> 'boardwalk-at-dusk'
    silverDeck.onBeforeCompile=shader=>{
      shader.uniforms.pathCentre={value:fireX}
      shader.vertexShader='varying vec2 boardwalk;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nboardwalk=position.xz;')
      shader.fragmentShader='uniform float pathCentre;varying vec2 boardwalk;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float row=clamp(floor(-boardwalk.y/1.2),0.,3.);
        vec2 delta=vec2(abs(boardwalk.x-pathCentre)-.468,boardwalk.y+.6+1.2*row);
        float falloff=1./(1.+dot(delta,delta)*33.);
        outgoingLight+=diffuseColor.rgb*vec3(2.8,1.22,.43)*falloff*falloff;
        #include <opaque_fragment>`)
    }
  }
  add(mergeGeometries(planksOutside),silverDeck)
  for(const geo of planksOutside)geo.dispose()
  for(let i=-3;i<=3;i++)box(fireX+i*.53,.157,fireZ,.104,.19,3.69,dark)
  room.shade(fireX,.302,fireZ,2.6,2.6,.93)
  add(new T.CylinderGeometry(.84,.85,.052,56),stone,fireX,.33,fireZ)
  add(new T.CylinderGeometry(.22,.295,.15,48),iron,fireX,.426,fireZ)
  add(new T.LatheGeometry([[0,0],[.22,0],[.475,.113],[.61,.24],[.605,.267],[.57,.245],[.45,.16],[.21,.07],[0,.07]].map(v=>new T.Vector2(...v)),64),iron,fireX,.49,fireZ)
  // The fire burns whenever garden lighting is on; unlit logs otherwise.
  const burning=s.outdoor!=='Off'
  if(!burning)for(let i=-1;i<=1;i++)rod([fireX-.35,.66,fireZ+i*.125],[fireX+.36,.67,fireZ+i*.125],.071,dark)
  fireBenches({add,room,dark,wood,oat},fireX,fireZ)
  let fire
  if(burning)fire=hearth({add,root},fireX,fireZ,{day:!night})
  if(lit){
    for(const z of [-.51,-3.23])root.add(new T.PointLight(0xffb766,1.68,3.82,1.72).translateX(fireX+.36).translateY(.62).translateZ(z))
  }
  const setback=gardenEdge(s,b,fireX,fireZ)
  const clear=([x,,z])=>!(Math.abs(x-fireX)<1.16&&z<1.52&&z>-4.69)&&!(Math.abs(x-fireX)<2.4&&Math.abs(z-fireZ)<2.42)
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
      if(clear(tuft.position.toArray()))root.add(setback.tuft(tuft,1.61))
      if(j%3===0)ferns.push([x+sign*.16,-.75,z,.55+.32*wave,1.21+.41*wave])
      if(sign>0&&j%2===0)belt.push([x+3.2,-.79,z,j<3?1.91:2.72,4.3+1.76*Math.cos(j)])
      if(j%2===1&&(sign>0||z<4))belt.push([x+sign*4.4,-.79,z,1.82,1.61])
    }
    for(let j=0;j<15;j++){
      const tuft=sedge.clone()
      tuft.position.set(sign*(b*.5+.64+.18*Math.sin(j*4)),-.77,deck+.5-j*.64)
      tuft.scale.setScalar(.95+.41*Math.cos(j*5.31))
      tuft.rotation.y=j
      if(clear(tuft.position.toArray()))root.add(setback.tuft(tuft,.71))
    }
    ferns.push([sign*(b/2+1.9),-.76,deck*.37,sign<0?4.89:3.72,2.62],[sign*(b/2+1.37),-.78,sign<0?-d-1.41:-5.2,4.96,3.05])
  }
  for(let i=-4;i<=4;i++)belt.push([i*2.6,-.79,-d-4.7,3.11,4.73+1.32*Math.sin(i*8)])
  for(let i=-6;i<=6;i++){
    belt.push([i*2.27,-.81,-d-3.65,2.2,1.43+.49*Math.sin(i*3.97)])
    if(i%2===0)belt.push([i*3.07,-.83,-d-7,3.13,3.88+.84*Math.cos(4*i)])
    if(Math.abs(i)<3)continue
    const sprig=flax.clone()
    sprig.position.set(i*.64,-.79,deck+.55+.31*Math.sin(i))
    sprig.rotation.y=i*2.4
    sprig.scale.setScalar(.44+.24*Math.cos(i*1.5))
    if(clear(sprig.position.toArray()))root.add(setback.tuft(sprig,1.61))
  }
  for(let i=-5;i<=5;i++){
    const x=i*.84+.26*Math.cos(i*2.6)
    if(Math.abs(x)<1.55)continue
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
    understory.push([side*(half+.24),-.78,deck+1.52,1.08,1.31])
  }
  // Keep the broadleaf tree beside the entry behind the lower ferns.
  // The east-facing deck remains visible from across the whole approach.
  belt.push([half+4.68,-.78,deck-.51,1.93,4.74])
  // Patches of low growth between the boardwalk, fire court and the main
  // stand. Keep changes to this distribution independent of canopy seeds.
  const pockets=[
    [fireX-2.95,-1.62,2.63,2.37],[fireX-4.7,fireZ,2.01,2.83],
    [fireX-3.41,deck+.57,2.93,2.65],[fireX-.74,deck+3.61,3.94,1.75],
    [fireX+2.46,-3.21,1.24,1.76],[half+2.56,deck+1.34,1.8,2.8],
    [half+1.22,deck+4.91,3.03,2.24],[-.52,deck+5.7,2.55,1.63]
  ]
  for(const [j,[x,z,w,dz]] of pockets.entries())for(let i=0;i<11;i++){
    const a=i*2.4+3.1*j,r=Math.sqrt((i+.54)/11)
    const u=x+w*r*Math.sin(a),v=z+dz*r*Math.cos(a)
    const scale=.68+.22*Math.sin(8.72*a)+.15*Math.cos(5.73*a)
    if(!clear([u,0,v]))continue
    if(i===0||i===5)ferns.push([u,-.78,v,.21+.12*Math.cos(a),.46+.63*scale])
    else belt.push([u,-.79,v,scale,(.35+.42*scale)*(.81+.24*Math.sin(j+a))])
  }
  // Leave a real approach through the grove. Keep the eye line clear
  // even during the long pullback from Threshold. The west side frames
  // Profile. No screen-space clipping of crowns, limbs or shadows.
  for(const site of belt){
    const [x,,z,w,h]=site
    if(h<2.15)continue
    if(z>deck+6 || (z>deck && x<0)){
      const side=x<0?-1:1
      site[0]=side*Math.max(Math.abs(x),half+3.3+w+.29*(z-deck))
      site[2]+=.94*Math.sin(x*4.93)
    }
    if(x<0 && z<0 && z>-d-1 && z<-d*.48)site[2]-=3.65
  }
  for(const sign of [-1,1])for(let i=0;i<5;i++){
    const a=i*2.4+sign
    belt.push([sign*(half+10.3+2.4*Math.cos(a)),-.79,deck+18+3.8*Math.sin(a),2.2+.46*Math.sin(a),3.5+1.7*Math.cos(3*a)])
  }
  slab(0,-.83,0,84,84,forestFloor(s,belt.concat(understory).filter(clear),fireX,fireZ))
  planting(root,s,()=>{
    rainforest(root,add,s,litter())
    cabbageTrees(root,[
      [b*.5+1.14,deck+.86,4.21],[b*.5+3.72,-4.6,7.25],
      [fireX-3.4,-7.66,5.46],[fireX-6.24,-2.5,3.65],
      [fireX+.55,fireZ-3.52,3.27],[7.86,deck+4.38,3.88],
      [-11.82,deck+5.85,3.04],[4.12,-d-2,7.7]
    ].map(setback.cabbage))
    kawakawa(add,understory.filter(clear).map(setback.shrub))
    // Layer the banks along the taper while keeping the approach clear.
    for(const side of [-1,1])for(let i=1;i<9;i++){
      const z=deck*i/9
      const x=centreAt(b,deck,z)+side*(spanAt(b,deck,z)/2+.68+.21*Math.sin(i*3.7))
      belt.push([x,-.8,z,.64,.53+.18*Math.cos(i*2.3)])
      if(i%3===0)ferns.push([x,-.77,z,.18,.64])
    }
    // Layer the bank beyond the fire court. Keep the approach open.
    for(let j=0;j<9;j++){
      const x=fireX-3.7+j*.63,z=fireZ-3.03+.41*Math.sin(j*3.2)
      belt.push([x,-.77,z,1.08,1.18+.63*Math.sin(1.83*j)])
      if(j%2===0)ferns.push([x,-.78,z-.7,1.25+.49*Math.cos(j),1.67])
    }
    for(let i=0;i<11;i++){
      const x=i*1.42-7
      belt.push([x,-.78,deck+8.5+.61*Math.cos(i*5),1.21,.83+.44*Math.cos(i*3.71)])
      if(i%2)ferns.push([x,-.76,deck+15+.71*Math.sin(i),2.27+.72*Math.sin(i*2.6),1.95])
    }
    for(let i=0;i<13;i++){
      const x=i*1.44-8.56
      // Low scrub under the canopy as seen from the mezzanine.
      belt.push([x,-.78,deck+17.5+Math.sin(i*6),1.46,Math.abs(x)<5?.34:.96+.35*Math.cos(i*3.83)])
    }
    // Keep the fine sprays and ground fronds in reach. Move the tall,
    // repeating broadleaf clumps back behind the tree ferns.
    const under=belt.filter(clear).filter(([x,,z,,h])=>h<2.15||Math.abs(x)<10&&z>-d&&z<deck+6)
    // Lower thicket below the downhill edge of the platform.
    for(let i=0;i<19;i++){
      const x=-3.6+i*.43
      under.push([x,-.79,deck+.76+.42*Math.sin(4.15*i),.81+.24*Math.cos(1.8*i),.64+.27*Math.sin(i*1.57)])
    }
    const stands=under.map(setback.tree)
    woodland(add,stands.filter(p=>p[4]>=2.15),208,{framework:barkFramework})
    scrub(add,stands.filter(p=>p[4]<2.15))
    for(const side of [-1,1]){
      ferns.push([fireX+side*2.55,-.77,fireZ-.66,4.2+side*.72,2.13])
      ferns.push([fireX+side*1.54,-.77,-2.31+side*.72,3.17+side*.47,1.74])
    }
    ferns.push([half+3.34,-.77,deck-1.43,5.72,2.17],
      [-half-2.72,-.78,deck-1.38,3.88,2.33],[-half-1.42,-.78,deck+1.17,1.81,1.49],
      [2.65,-.78,deck+13.62,5.3,2.74],[-2.96,-.78,deck+14.72,6.49,3.05])
    // Keep the high crowns beyond the front elevation on both flanks.
    ferns.push([-half-2.66,-.77,deck+1.37,5.64,2.24],[half+4.55,-.77,deck+1.62,6.26,2.16])
    // Different age classes on the two sides of the approach, including
    // the low, sunlit fern beside the black fence seen from the bush.
    ferns.push([-half-.91,-.78,deck+.72,2.63,1.72],
      [-half-.86,-.79,deck+.94,1.91,1.35],
      [half+1.39,-.78,deck+.15,2.96,1.66],
      [half+.86,-.79,deck+1.17,1.36,1.49],
      [half+4.12,-.79,deck+2.95,2.45,1.57],
      [1.6,-.77,deck+12.6,3.14,1.71],
      [-5.7,-.78,deck+13.8,3.78,2.63])
    for(let i=0;i<13;i++){
      const x=i*.59-3.46
      ferns.push([x,-.78,deck+1.13+.55*Math.cos(i*3.24),.48+.33*Math.sin(i*4.8),.69+.27*Math.sin(i*2.24)])
    }
    // Isolated juveniles grow through the low, interlocking shrub layer.
    for(let i=0;i<8;i++){
      const x=fireX-5.2-1.93*Math.cos(i*3.57),z=deck+1.27-i*1.77
      ferns.push([x,-.78,z,.85+.63*Math.sin(i*2.93),1.04+.4*Math.sin(i*2.48)])
    }
    treeFerns(add,ferns.filter(clear).map(setback.fern))
  })
  const fly=flight(root)
  // A generous solid around the shell, deck canopy and ridge overhang. Outside
  // views stop at its skin instead of passing through fabric or glass.
  const margin=.55
  const solid=v=>{
    if(v.z>p+margin||v.z<-tail-margin||v.y>h+margin||v.y<-.4)return false
    const span=half*taper(Math.min(0,Math.max(-tail,v.z)),d)+margin
    return Math.abs(v.x-axis(v.z))<span*(1-Math.max(0,v.y)/(heightAt(v.z)+margin))
  }
  const ray=new T.Vector3()
  return {fire:t=>{fire?.(t);fly(t)},guard(eye,target){
    if(s.cut||!solid(eye))return
    ray.copy(eye).sub(target)
    let reach=ray.length()
    if(reach<1e-4)ray.set(0,0,1)
    ray.normalize()
    for(let i=0;i<240&&solid(eye);i++){
      reach+=.12
      eye.copy(target).addScaledVector(ray,reach)
    }
  },positions(label,aspect){
    if(label==='Fire deck')return [[fireX+.22,1.74,fireZ+3.33],[fireX,.85,fireZ-.18],aspect<1?84:58]
    const phone=aspect<1
    if(label==='Threshold')return [[-.98,1.41,1.67],[.2,1.36,-2.51],phone?85:60]
    if(label==='Loft')return [[axis(-l)+.31,4.16,-l+.085],[-.556,3.837,-.94],phone?85:70]
    if(label==='Plan')return [[-.58,Math.max(tail+deck,(b+2*pathLength)/aspect)*1.15,(deck-tail)/2+.01],[-.58,0,(deck-tail)/2],54]
    if(label==='Outlook')return [[-.685,1.16,cz-.52],[.08,1.21,-.42],phone?88:73]
    if(label==='Living'){
      // Frame the whole curve, not just the edge of its balustrade.
      const eye=phone?[-1.56,1.152,-.155]:[-.761,1.137,-.227]
      const target=phone?[living-.658,.96,-2.364]:[living-.656,.774,-2.056]
      return [eye,target,phone?86:Math.max(45,Math.min(63,98/aspect))]
    }
    if(label==='Inside')return [[-.696,1.26,-.18],[-.013,1.267,cz],phone?94:77]
    if(label==='Dining')return [[1.13,.91,-1.71],[-1.556,.76,-1.57],phone?67:51]
    if(label==='Kitchen')return [[-1.17+axis(cz),1.44,cz-.53],[k+kitchenX+.19,1.194,counter-.18],phone?76:62]
    if(label==='Grove')return [[-half-3.33,1.76,deck+.345],[-.37,h*.449,-.19],phone?73:62]
    if(label==='Profile'){
      // Keep both ends of the taper inside the frame even on a narrow
      // phone. OrbitControls limits the eye to 42 m from its target.
      const mid=(deck-tail)*.5,at=h*.43
      const rise=Math.max(9.5,h*1.46)
      const extent=Math.max(h*.78,(tail+deck)*.59/Math.max(.2,aspect))
      const reach=Math.min(22,Math.max(14.2,extent/Math.tan(29*Math.PI/180)+half))
      const fov=Math.max(46,Math.atan2(extent,Math.hypot(reach-half,rise))*360/Math.PI)
      return [[-reach,at+rise,mid+.68],[axis(mid),at,mid],fov]
    }
    return exterior(s,aspect)
  }}
}

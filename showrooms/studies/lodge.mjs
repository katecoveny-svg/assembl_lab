import * as T from 'three'
import {PI,group,box,drum,orb,bake,tree,tuft,specimen,table,seat,boards,rnd,tone as C,slab,hut,material,glow} from './kit.mjs'
import {clamp,phase} from '../shared/decision.mjs'
import {arrivals} from './models.mjs'

export function weekend(root,scene){
  const fixed=group(root),seed=rnd(8371)
  slab(fixed,12,10,.352,0x8c9e71)
  // Fictional two-wing coastal lodge with a sheltered veranda. Two
  // separate approaches show a preference, without asserting accessibility.
  const glass=material(0x37505a,{metalness:.09,roughness:.29,emissive:0xffa44b,emissiveIntensity:.02})
  const lamps=material(0xffd99a,{emissive:0xffaf4e,emissiveIntensity:.22})
  const facades=group(root),lampGroup=group(root),hearth=group(root),flame=group(root)
  hut(fixed,-.32,-1.91,6.8,3.14,.615,2.593,1)
  box(fixed,-.32,.322,-1.91,6.81,.631,3.16,C.bark)
  const rise=.895,half=1.938,angle=Math.atan(rise/half),slope=Math.hypot(rise,half)
  for(const sign of [-1,1]){
    const side=group(fixed,-.32,3.69,-1.91+sign*half/2)
    side.rotation.x=angle*sign
    box(side,0,.01,0,7.51,.104,slope+.021,C.ink)
    for(let j=0;j<29;j++)box(side,-3.681+j*.263,.071,0,.024,.022,slope+.027,C.steel)
  }
  for(const end of [-3.69,3.05]){
    for(let j=0;j<22;j++){
      const h=.923*(1-Math.abs(j-10.5)/13)
      box(fixed,end,3.195+h*.47,-3.393+j*.14,.079,h,.143,C.timber)
    }
  }
  box(fixed,-.32,4.178,-1.91,7.551,.107,.14,C.ink,.019)
  box(fixed,1.88,3.902,-1.53,.368,1.493,.34,C.steel)
  box(fixed,1.88,4.694,-1.53,.49,.108,.48,C.ink)
  for(let j=0;j<6;j++){
    const x=-3.72+(j+.5)*6.8/6
    if(j>0&&j<5){
      box(facades,x,1.934,-.288,1.056,2.195,.032,glass)
      box(fixed,x,2.673,-.261,1.085,.051,.044,C.ink)
      box(fixed,x-.506,1.92,-.252,.037,2.33,.053,C.ink)
    }
    if(j===0||j===5){
      box(lampGroup,x,2.159,-.107,.098,.311,.081,lamps,.029)
      for(const side of [-1,1])box(fixed,x,2.159+side*.172,-.108,.159,.057,.157,C.steel)
    }
  }
  // Raised platform, open shade battens and a long return ramp.
  box(fixed,-.163,.325,.118,7.824,.595,1.331,C.bark)
  boards(fixed,-.163,.644,.118,7.82,1.327,10)
  for(const x of [-3.822,3.389]){
    box(fixed,x,1.851,.753,.124,2.427,.124,C.board)
    box(fixed,x,.749,.753,.154,.137,.154,C.steel)
  }
  box(fixed,-.19,3.027,.76,7.71,.191,.151,C.timber)
  for(let i=0;i<24;i++)box(fixed,-3.939+i*.327,3.094,.392,.088,.154,1.216,C.board)
  const steps=group(root),accessible=group(root)
  for(let i=0;i<5;i++)box(steps,-.72,.067*(5-i),.936+i*.317,1.747,.134*(5-i),.319,C.sandstone)
  const ramp=group(accessible,-.452,.328,1.583)
  ramp.rotation.z=Math.atan(.631/8.491)
  box(ramp,0,-.04,0,8.543,.097,1.027,C.board)
  for(let i=0;i<58;i++)box(ramp,-4.182+i*.146,.014,0,.137,.026,1.012,i%3?C.board:C.timber)
  // The two arrival options occupy the same frontage. Show only one.
  for(const sign of [-1,1])for(let j=0;j<9;j++)if(!(sign===1&&j===0||sign===-1&&j===8)){
    box(ramp,-4+j*1.01,.36,.478*sign,.051,.731,.051,C.timber)
    box(ramp,-4+j*1.01,.711,.478*sign,.985,.065,.061,C.timber)
  }
  box(accessible,3.731,.33,.793,1.148,.659,2.594,C.board)
  box(fixed,-4.731,.038,3.138,1.013,.064,3.552,C.sandstone)
  box(steps,-2.562,.047,3.047,4.049,.054,.93,C.sandstone)
  box(steps,-.732,.051,2.69,1.45,.071,1.048,C.sandstone)
  bake(steps);bake(accessible)
  // The fire room is the focus on wet or winter evenings.
  drum(hearth,1.638,.141,3.287,.472,.433,.263,C.ink)
  drum(hearth,1.638,.281,3.287,.382,.392,.061,0x99674a)
  for(let i=0;i<5;i++){
    const a=i*2.39
    const tip=orb(flame,1.638+.136*Math.cos(a),.39,3.287+.137*Math.sin(a),.076,.13+.089*seed(),.076,lamps,1)
    tip.rotation.z=.13*Math.cos(a)
  }
  for(let j=0;j<3;j++)seat(fixed,.78+j*.852,.003,4.279,PI,C.sage)
  const warm=new T.PointLight(0xff923f,0,6,2)
  warm.position.set(.31,1.63,.239)
  scene.add(warm)
  const terrace=group(root),orchard=group(root)
  // Single-sided cafe bench sits inside the veranda, clear of both paths.
  box(terrace,-2.546,1.396,.018,1.78,.081,.523,C.board,.023)
  for(const x of [-2.977,-2.115]){
    box(terrace,x,1.018,.035,.067,.69,.072,C.ink)
    seat(terrace,x,.681,.496,PI,C.sage)
    drum(terrace,x,1.461,.051,.118,.109,.043,C.cream)
    drum(terrace,x+.207,1.496,.028,.039,.034,.112,C.clay)
  }
  table(orchard,-2.601,.071,4.112,2)
  bake(terrace);bake(orchard)
  const trailA=group(root),trailB=group(root)
  function strip(path,points){
    const colour=glow(0xffed94)
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j]
      const K=Math.ceil(Math.hypot(...b.map((v,k)=>v-a[k]))/.248)
      for(let i=0;i<K;i++){
        const [x,y,z]=a.map((v,k)=>v+(b[k]-v)*i/K)
        drum(path,x,y,z,.05,.05,.016,colour,8)
      }
    }
  }
  strip(trailA,arrivals[0])
  strip(trailB,arrivals[1])
  // Wind bends a stand of tussock and carries the rain diagonally.
  const bank=group(root),treeline=group(root)
  for(let i=0;i<16;i++)tree(treeline,-5.56+seed()*9.78,-4.448+seed()*.177,.42+.86*seed(),12+i)
  for(let i=0;i<6;i++)tree(treeline,-5.24,-3.265+i*.926,.53+.816*seed(),21+i)
  specimen(treeline,'Tī kōuka',3.949,3.346,3.148,52)
  specimen(treeline,'Harakeke',-3.952,4.17,1.063,25)
  specimen(treeline,'Tī kōuka',-5.337,-.078,2.963,88)
  specimen(treeline,'Harakeke',4.438,-.35,1.26,79)
  specimen(treeline,'Hebe',-1.35,4.45,.743,97)
  tree(treeline,3.821,-2.926,.87,122)
  for(let i=0;i<29;i++)tuft(bank,3.919+seed()*.793,-.055,-4.696+seed()*9.431,.209+.299*seed(),i%3?C.fern:C.leaf,21+i)
  const shore=material(0x3c8889,{roughness:.237})
  box(root,5.454,.022,0,1.09,.071,10,shore,.032)
  for(let j=0;j<15;j++)orb(fixed,4.934,.03,-4.826+j*.659,.289+seed()*.132,.137+seed()*.149,.424,0x817d6c,1)
  for(let j=0;j<9;j++)box(fixed,5.507,.062,-4.68+j*1.093,.584,.006,.036,0x92c1b2)
  const drops=new Float32Array(532*6)
  for(let i=0;i<drops.length;i+=6){
    const x=seed()*11.96-5.98,y=seed()*5.127+.39,z=seed()*9.96-4.98
    drops.set([x,y,z,x+.088,y-.281,z+.052],i)
  }
  const lines=new T.BufferGeometry()
  lines.setAttribute('position',new T.BufferAttribute(drops,3))
  const rain=new T.LineSegments(lines,new T.LineBasicMaterial({color:0x8eaac2,opacity:.63,transparent:true}))
  root.add(rain)
  bake(fixed);bake(bank);bake(treeline)
  return {update(s,d){
    const dusk=1-phase(d.sun.pos.elevation,-5,16)
    const turn=phase(s.t,0,17)
    const level=clamp(.057+phase(d.sun.pos.elevation,-4,42)*(d.wet?.23:d.windy?.61:.98))
    const tint=[0x82a256,0xb48348,0x697c65,0x8bb568][s.season]
    for(const o of hearth.children)o.visible=!d.wet&&!d.windy
    treeline.traverse(o=>{if(o.material)o.material.color.setHex(tint).lerp(new T.Color(0xffffff),.697)})
    flame.visible=dusk>.2&&!d.wet&&!d.windy
    lamps.emissiveIntensity=.121+dusk*2.42
    glass.emissiveIntensity=.02+.914*dusk+(d.wet?.281:0)
    warm.intensity=5*dusk+(d.wet?1.53:.05)
    steps.visible=trailA.visible=!s.path;accessible.visible=trailB.visible=!!s.path
    terrace.visible=d.wet||d.windy||!!s.path
    orchard.visible=!terrace.visible
    rain.visible=d.wet
    rain.position.y=-((s.t*.091)%.32)
    bank.rotation.z=(d.windy?.245:.033)*(.73+.25*Math.sin(s.t*.77))
    // The stand bends from its root line, including the vertical correction.
    bank.position.y=-4.28*Math.sin(bank.rotation.z)
    shore.color.setHex(d.wet?0x5b7784:d.windy?0x51848b:0x338c8c)
    return {yaw:-31+turn*12,pitch:28+turn*6,height:14.1,width:17.81,light:d.sun.dir,strength:d.daylight?level:0,
      sky:d.wet?0xb9c5d1:d.daylight?0xfff8ed:0x859ec6,ambient:d.daylight?1.839:1.07,paper:d.daylight?0xf2efe9:0xebebf1}
  }}
}

// Art-directed perched profiles. Keep measured bill, cranium length, wing,
// tarsus and tail data in the original rig. Neck offsets are in head lengths.
// The six radial stations run from rump to shoulder, independently of the skull.
export function applyBirdProfiles(rig){
 const adjustments = {
  miromiro:{posture:43,depth:.805,width:.86,headH:1.31,headW:.91,crown:.995,
    neck:[-.14,.22],crop:.99,cover:.32,heel:18,tailDroop:30,tailWidth:.17,
    rdMul:[1,.94,.97,1,.96,.87],rvMul:[1,.96,.97,1,1,.9],neckPinch:.94,shoulder:.34},
  toutouwai:{posture:52,depth:.8,headH:1.16,crown:1.05,neck:[-.04,.28],crop:1.04,heel:16,tailDroop:49,cover:.12},
  piwakawaka:{posture:34,depth:.81,torso:1.2,crown:1.06,headH:1.16,neck:[-.09,.24],tailDroop:-8,tailWidth:.166,cover:.51},
  tauhou:{posture:27,depth:.7,crown:1.035,neck:[-.02,.22],headH:1.06,cover:.46,rvMul:[1,.88,.83,.89,.95,.93]},
  hihi:{posture:31,depth:.745,crop:1.02,headH:1.02,crown:1.07,neck:[.02,.27],cover:.31,tailDroop:-14},
  korimako:{posture:33,depth:.68,headH:.92,neck:[.07,.24],cover:.37,neckPinch:.91,tailDroop:28},
  tui:{posture:39,depth:.63,headH:.91,neck:[.1,.47],neckPinch:.9,cover:.32,tailDroop:41},
  kereru:{posture:37,depth:.702,width:1.02,neck:[.17,1.37],headH:1.07,crown:1.02,crop:1.04,cover:.46,
    rdMul:[1,.91,.93,.94,.88,.84],rvMul:[1,.89,.86,.96,1.055,1],tailDroop:32}
 }
 for(const [id,profile] of Object.entries(adjustments)) Object.assign(rig[id],profile)
 return rig
}

// Round the underside of the jaw where the neck rotates into the head.
// Reduce the folded overlap of ventral radii at the change of section angle.
// The dorsal line and the eye, gape and bill anchor points stay untouched.
export function blendJaw(sections) {
 for (const [i,factor] of [[6,.96],[7,.86],[8,.78],[9,.94]]) sections[i].rv*=factor
 return sections
}

// Groom each tract before feathers are sampled. Keep one physical layer for
// each species override, retaining different adjoining tracts and their overlap.
export function groom(id,b){
 const l=b.looks
 b.tracts=b.tracts.filter((t,i,a)=>!a.slice(i+1).some(u=>u.name===t.name&&u.region.kind===t.region.kind))
 const paint=(k,base,tip)=>Object.assign(l[k],{base,tip})
 for (const key of ['flank','belly','throat','breast','scapular','back']){
   const p=l[key]
   p.tilt*=key==='throat'?.55:.79
   p.lift*=.78
   p.jitter*=.79
   p.width*=.93
   p.aspect*=1.085
   p.loose*=.8
 }
 b.scruff*=.6
 if(id==='miromiro'){
   paint('flank',0xb9b4a3,0xddd8c9)
   paint('belly',0xd6d1c2,0xf5f2e9)
   paint('breast',0xf2b344,0xffda82)
   Object.assign(b.tracts.find(t=>t.name==='breast').region,{s:[4.38,5.66],phi:[0,.39],soft:.42})
   b.tracts.find(t=>t.name==='belly').region.s=[0,4.8]
   b.eye.radius*=1.045
   b.tail.outer.color=0xdddcd1
   b.tail.outer.from=.925
 }
 if(id==='kereru'){
   paint('head',0x122d27,0x255247);paint('throat',0x0c302b,0x1a493b)
   paint('breast',0x102925,0x244439);paint('belly',0xcacacc,0xfaf9f6)
   b.legs.thick*=1.52
   b.eye.iris=0xbb3024
 }
 if(id==='korimako'){
   paint('head',0x26291b,0x454631);paint('belly',0x51562a,0x828343)
   Object.assign(l.head,{iri:0x856294,iriGraze:0x4b6951,iriStrength:.24})
   b.eye.iris=0x91231c
 }
 if(id==='tauhou'){paint('saddle',0x676866,0x888b86);paint('flank',0x935a39,0xbb835c)}
 if(id==='piwakawaka'){
   paint('head',0x363637,0x524e4a)
   paint('breast',0x855737,0xc08a60)
   b.tail.outer.from=.83
 }
 if(id==='tui'){
   paint('head',0x090e15,0x122732);paint('breast',0x0c131a,0x14262d)
   // Short, fine white filaments lie back along the nape. Keep the
   // separate curled throat feathers and the dark base of the mantle.
   Object.assign(l.lace,{width:.00213,aspect:10.5,tilt:4.2,lift:.122,
     jitter:.64,loose:.75,base:0x263135,tip:0xb9bbb5,rowStep:.31})
   for(const k of ['breast','back','flank','belly','scapular']){
     const p=l[k]
     p.lift*=.52;p.jitter*=.61;p.tilt*=.57;p.width*=.91;p.aspect*=1.1
     p.loose=Math.min(.94,p.loose*1.18)
   }
   paint('belly',0x151819,0x222423)
   paint('flank',0x19191a,0x29251f)
   paint('back',0x151919,0x35312b)
 }
 if(id==='toutouwai'){paint('breast',0xb4b2a9,0xd9d6ca);paint('belly',0x676565,0x83827d)}
 if(id==='hihi'){b.wing.foldedDroop=26;paint('flank',0x564f43,0x7d7565);l.tuft.aspect*=1.13}
 return b
}

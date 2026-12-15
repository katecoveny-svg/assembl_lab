// An illustrative, slow-motion circuit round a garden perch. Position,
// attitude, feather rig and the close lens use a single clock. Distances
// are metres in the local, horizontal plane of the branch.
const PI=Math.PI,tau=2*PI
const clamp=t=>Math.max(0,Math.min(1,t))
function ease(v,from,to){
  const t=clamp((v-from)/(to-from))
  return t*t*(3-2*t)
}
const birds={
  'Tūī':{radius:.97,reach:1.50,rise:1.30,duration:5.28,cycles:15,glide:.63},
  'Pīwakawaka':{radius:.53,reach:.96,rise:.67,duration:4.6,cycles:20,glide:.19},
  'Kererū':{radius:1.17,reach:1.88,rise:1.82,duration:6.03,cycles:13,glide:.84}
}
export const duration=type=>birds[type].duration
export function circuit(type,side,seconds){
  const {radius,reach,rise,duration,cycles,glide}=birds[type]
  const t=clamp(seconds/duration)
  const support=ease(t,.016,.090)*(1-ease(t,.917,.99))
  const airborne=ease(t,.052,.128)*(1-ease(t,.872,.944))
  const zoom=ease(t,0,.15)*(1-ease(t,.825,1))
  const u=clamp((t-.049)/.895)
  const travel=u-Math.sin(tau*u)*.11
  const phi=tau*travel
  const arch=Math.max(0,Math.sin(PI*u))
  // The loop closes at the same perch tangent. Rise quickly on departure,
  // hold altitude through the bank, flare before touching the branch.
  const x=side*radius*(1-Math.cos(phi)),z=reach*Math.sin(phi)
  const yaw=side*(Math.atan2(radius*Math.sin(phi),reach*Math.cos(phi))+(phi>PI?tau:0))
  const cruise=glide*ease(u,.18,.41)*(1-ease(u,.57,.76))
  const beat=tau*cycles*(t+.016*Math.sin(2*phi))
  const scoop=(1-cruise)*Math.cos(beat)
  const y=rise*Math.pow(arch,.81)+.034*airborne*scoop
  const land=ease(u,.80,.96)*(1-ease(t,.94,1))
  const flare=support*(.17+.45*(1-airborne))+.39*land
  const fan=clamp(flare+(type==='Pīwakawaka'?.51:.1)*airborne)
  const wing=support*(.97+.03*Math.sin(beat+.45))
  const raise=.12+.14*cruise-.95*scoop
  const sweep=.14-.22*cruise+.47*Math.sin(beat-.67)*(1-cruise)
  const bank=-side*airborne*(.20+.34*Math.sin(phi)**2)
  const pitch=.39*airborne-.36*land+.062*scoop*support
  const phase=t===0||t>=1?'perched':t<.06?'ready':t<.19?'lift':t<.82?'bank':t<.95?'return':'settle'
  return {x,y,z,yaw,wing,raise,sweep,bank,pitch,fan,zoom,phase,airborne,support}
}

export function plumage(pose,h){
  if(!h||!h.support)return
  for(const k of ['L','R']){
    const wing=pose.wing[k]
    wing.spread=h.wing
    wing.sweep=h.sweep
    wing.raise=h.raise+(k==='L'?1:-1)*h.bank*.15
    wing.lift=.12*h.support
  }
  pose.grip=1-h.airborne
  pose.bodyPitch=pose.bodyPitch*(1-h.support)+h.pitch
  pose.bodyRoll+=h.bank
  pose.headPitch-=.57*h.pitch
  pose.bodyShift.y+=.056*h.airborne
  pose.fluff-=.12*h.airborne
  pose.tailFan=h.fan
  pose.tailPitch-=.18*h.support
}

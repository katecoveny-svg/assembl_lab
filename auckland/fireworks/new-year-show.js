// Time is measured on the music clock. Heights and radii are metres at the
// landmark coordinates, including its 29.6 m site elevation (scene/places.js).
const pearl = [6.4, 5.9, 4.8], rose = [7.8, .17, 1.2], ruby = [6.5, .19, .14]
const gold = [7.7, 3.65, .62], amber = [5.3,1.48,.18]
const blue = [.22, 1.35, 8.4], ice = [.36, 5.1, 7.1], lilac = [3.7, .64, 7.5]
const champagne = [7.6,4.67,1.84], copper = [6.9,1.8,.22]
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const seats = [[221.6,16.45], [247.6,12.14], [265.4,4.93], [315.2,2.04], [356.1,.91],[215.3,13.16],[234.7,14.96],[224.5,14.1]]

// Rotate the firing pattern around the circular decks for each viewpoint.
// The near pair sit in front of the concrete. The outside jets leave from
// the shoulders. Scale by lens and range, keeping the spray below the frame.
function battery(api, low, ceiling=.064) {
  const cam = api.stage?.stage?.cam
  if (!cam) return
  const {F} = api.stage, proj = cam.projectionMatrix.elements
  const aspect = proj[5] / proj[0], R = cam.matrixWorld.elements
  const X = -390.6, Z = -188.3
  const project = y => cam.position.clone().set(X,y,Z).project(cam)
  const scale = cam.position.distanceTo(cam.position.clone().set(X,270,Z))*2/proj[5]
  const margin = .5*(1-Math.abs(project(247.6).x))*aspect
  if (margin < .035 || project(247.6).z >= 1) return
  const wide = clamp((aspect-.61)/.94,0,1)
  const range = clamp(scale*(.228+.080*wide),72,416)
  const span = Math.min(range*(1+.21*wide),margin*scale*(.72+.026*wide))
  const weight = clamp(Math.pow(scale/920,.71),.51,2.65)
  const point = (x,y,d) => [X+R[0]*x-R[2]*d,y,Z+R[2]*x+R[0]*d]
  function jet(at,side,seat,theta,length,a,b,style='ray') {
    if (F.alive >= (low ? 45 : 65)) return
    const [y,r] = seats[seat], row = .5-.5*project(y).y
    if (row < ceiling+.014 || row > .87) return
    const rain = style==='rain', flash = style==='flash', column = style==='column'
    const along = Math.cos(theta), up = Math.sin(theta)
    const swivel = side * .28 + .31 * Math.sin(13.7*at+theta*5)
    const edge = side * (r+.4) * Math.cos(swivel)
    const p = point(edge,y,Math.abs(Math.sin(swivel))*(r+.4))
    const k = rain ? .78 : flash ? 1.74 : column ? 1.36 : 1.48
    const g = rain ? 4.45 : flash ? 2.15 : column ? 3.33 : 3.08
    const flare = clamp(scale/880,.52,1.88)
    const reach = (rain ? 40+8*wide : flash ? 7.5 : column ? 32+10*wide : 16+6*wide)*flare
    const dx = side*Math.min(Math.max(0,span-r),span*along*length)
    const cap = Math.max(0,(row-ceiling)*scale*.85-reach*.58)
    const dy = Math.min(cap,range*up*length)
    // The same drag equation as shells.js. A little initial lift lets the
    // outer stars curve down in the wind instead of drawing a straight line.
    const dz = .16*dx*Math.sin(3.4*at+seat)
    const drift = [(R[0]*dx-R[2]*dz)*k,dy*k + (rain?19:9),(R[2]*dx+R[0]*dz)*k]
    // On a close lens the lower deck may be less than 100 metres above
    // the frame edge. Let its cooler stars extinguish before they leave it.
    const cool=clamp(1.59+(1-row)*scale*.0157,2.8,4.28)
    const power=.88+.14*Math.sin(4*theta+.62*side)+.1*Math.cos(2.7*seat)
    F.put({kind:column?2:0,p,at,a,b,drift,k,g,reach,
      life:rain ? cool : flash ? 1.72 : column ? Math.min(cool,3.57) : 2.74+.26*power,
      trail:rain ? 2.43 : flash ? .98 : column ? 2.63 : 2.13,
      n:rain ? 71 : flash ? 18 : column ? 78 : Math.round(30*power),
      size:weight*(rain ? 1.43 : flash ? 1.94 : column ? 1.32 : 1.65*power),
      glitter:rain || column ? .87 : .52})
    return p
  }
  // The underside of a second, wider break is a branching half sphere.
  // Its size is limited by the upper edge of the portrait or wide lens.
  function spray(at,seat,a,b,full) {
    const [y,r] = seats[seat], row = .5-.5*project(y).y
    if(row<ceiling+.071 || F.alive >= (low ? 45 : 65))return
    const reach=Math.min(span*(full ? .94 : .79),(row-ceiling-.003)*scale*.73)
    const p=point(0,y,r+.5)
    F.put({kind:full?3:2,p,at,a,b,reach,k:full?1.34:1.09,g:full?2.32:1.52,
      drift:[0,11,0],life:full?3.95:3.09,trail:full?2.5:2.38,
      n:full?218:130,size:weight*(full?1.62:1.78),glitter:.67})
    api.smoke?.(p,at+.06,clamp(reach*.39,16,53),6.6,.25)
    api.sparkLight?.(p,at,a.map(x=>x*.58),.65)
  }
  return {jet,spray,light(p,t,color,power=1) {
    if(!p)return
    api.sparkLight?.(p,t,color.map(x=>x*power),.48)
    api.smoke?.(p,t+.05,clamp(range*.17,11,30),5.7,.24)
  }}
}

// This opening crown is shared with the idle poster. The sweeps move from
// the observation deck to the antenna and curl inwards on the last beat.
export function towerSalute(api, start = api.now, low = false, color = gold) {
  const rig=battery(api,low,color===blue ? .323 : .064)
  if(!rig)return
  rig.spray(start+.024,1,color,amber,true)
  rig.spray(start+.58,3,color===gold?rose:color,gold,false)
  // Three tiers of balcony comets. Low-angle sprays rake out over the
  // city, followed by longer lances from the mast and two glitter pillars.
  const rays = [
    // deck, angle, throw, delay, colour, finish
    [5,.085,.99,0,pearl,champagne], [0,.21,.72,.26,color,copper],
    [6,.39,1.08,.085,champagne,color], [1,.62,.86,.24,color,champagne],
    [2,.80,1.1,.142,pearl,color], [3,.53,.72,.43,color,copper],
    [3,1.04,.96,.32,color,pearl], [4,1.28,.78,.51,champagne,pearl]
  ]
  for (let i=0;i<rays.length;i++) {
    if(low && (i===1 || i===5))continue
    const [seat,theta,length,delay,a,b]=rays[i]
    for(const side of [-1,1]) {
      const lag=(i%2 ? side<0 : side>0) ? .06 : 0
      const at=start+delay+lag
      const p=rig.jet(at,side,seat,theta,length,a,b)
      if (side===-1 && (i===0||i===4||i===7))rig.light(p,at,color,.39)
    }
  }
  for(const side of [-1,1]) {
    rig.jet(start+.38+(side===1?.094:0),side,7,1.31,.88,champagne,gold,'column')
    if(!low)rig.jet(start+.74+(side<0?.07:0),side,6,.83,.58,pearl,champagne,'column')
  }
}

// A zipper of staggered jets down the mast and deck, followed by falling
// copper trails. Can also be cued on the idle view without a full score.
export function towerCascade(api, start = api.now, low = false, color = gold) {
  const rig=battery(api,low)
  if(!rig)return
  for(let i=0;i<5;i++) {
    if(low && i===1)continue
    for(const s of [-1,1]) {
      const late = (s===1) !== !!(i%2)
      const at=start+i*.178+(late?.088:0)
      const p=rig.jet(at,s,4-i,[.23,.39,.31,.58,.40][i],[.38,.67,.54,.82,.91][i],i%2?champagne:color,amber,'rain')
      if(s===1 && !(i%2))rig.light(p,at,gold,.29)
    }
  }
}

export function createShow(api, {
  start = api.now, low = false, message = 'Happy New Year', wish = '', onLetter = () => {}
} = {}) {
  const events = []
  const schedule = (when, run, slack = .7) => events.push({when, run, slack})
  const stage = () => api.stage?.stage
  const radii = {willow:128, palm:142, crackle:98, peony:106, pohutukawa:110, split:112, ring:92}
  // Seed only the wish's accent colour and which side it begins on. No
  // text is sent to a service to create these variations.
  let motif = 0
  for (const c of wish) motif = (motif * 31 + c.codePointAt(0)) >>> 0
  const accent = [ice, rose, blue, pearl][motif % 4]
  const mirror = motif & 4 ? -1 : 1
  const words = message.trim()
  const available = n => (api.stage?.F.alive ?? 0) + n < (low ? 48 : 68)

  // Project in the active camera. The lens is measured in viewport heights.
  // city.js shifts its horizon using setViewOffset, even when pitch is zero.
  function frame() {
    const cam = stage().cam, m = cam.projectionMatrix.elements
    const f = m[5] / 2, aspect = m[5] / m[0], line = (1 + m[9]) / 2
    const pitch = cam.rotation.x
    const narrow = clamp((1.12 - aspect) / .65, 0, 1)
    return {cam, aspect, f, line, pitch, narrow}
  }

  // A radius is a fraction of the screen height. Keep a margin for the
  // brightest outliers, wind, and oblique viewing angles when close to a shell.
  function position(slot, row, radius, depth) {
    const {aspect, f, line, pitch, narrow} = frame()
    const u = .5 + (slot - .5) * (1 - .10 * narrow)
    const v = row + .045 * narrow + clamp((line - .65) * .32, -.024, .075)
    const [near, far] = api.place.far
    const range = near + (far - near) * depth
    const x = (u - .5) * aspect / f, y = (line - v) / f
    const z = range / Math.hypot(x, Math.cos(pitch) - Math.sin(pitch) * y)
    const metres = z / (f * Math.hypot(1, x, y))
    const safe = Math.min(radius * Math.min(1, aspect * 1.45),
      (v - .053) * .79, Math.min(u, 1 - u) * aspect * .77)
    return {u,v,far:range,reach:safe * metres}
  }

  function bloom(time, slot, row, radius, kind, core, {rise=1, depth=.72, extra=false}={}) {
    if (extra && low) return
    schedule(time - rise, () => {
      if (!available(core ? 4 : 3)) return
      const {u,v,far,reach} = position(slot, row, radius, depth)
      const big = clamp(reach / radii[kind], .10, 1.47)
      const shot = api.cue(u, v, kind, {at:start + time - rise, rise, far, big})
      // A second break of a different colour opens inside the first one
      // after it has travelled. Both share the original shell's 3D centre.
      if (!shot || !core || !available(1)) return
      const long = kind === 'willow'
      api.stage.F.put({kind:0, at:shot.open + (long ? .39 : .21), p:shot.p,
        a:core, b:long ? pearl : gold, reach:reach * (long ? .51 : .58),
        life:long ? 2.75 : 1.65, k:1.87, g:.84, trail:long ? .93 : .47,
        drift:[1,5,-1], n:low ? 48 : 84, size:1.88, glitter:.43})
    })
  }

  const cascade=(time,color)=>schedule(time,()=>towerCascade(api,start+time,low,color))
  // Short, alternating strokes on the offbeat, followed by the answering
  // salvo on the opposite side. Leave the upper sky free for the words.
  function sweep(time, color, side, n=4) {
    for(let i=0;i<n;i++) {
      if(low && i%2===1 && i!==n-1) continue
      const t=time+i*.108
      schedule(t,()=>{
        const rig=battery(api,low)
        if(!rig)return
        const at=start+t,p=rig.jet(at,side,i,.18+.19*i,.50+i*.125,color,pearl,'flash')
        if(i===0)rig.light(p,at,color,.46)
      })
    }
  }
  const crown=(time,color)=>schedule(time,()=>towerSalute(api,start+time,low,color))

  function lettering(time, text, stay, row, scale) {
    const rise = .84
    schedule(time - rise, () => {
      const {narrow} = frame()
      api.spell(text, {at:start + time - rise, rise, stay, v:row+.036*narrow, big:scale})
        .then(onLetter).catch(error=>console.warn('The sky lettering could not be drawn.', error))
    }, 3)
  }

  // The first chord travels up the tower. At its crest the harbour answers
  // on either side at different distances, with a dark gap over the mast.
  crown(5.04,gold)
  bloom(5.98,.758,.268,.179,'willow',rose,{rise:1.32,depth:.87})
  bloom(6.18,.245,.282,.166,'pohutukawa',ice,{rise:1.08,depth:.56})
  bloom(6.65,.496,.161,.094,'split',blue,{rise:.94,depth:.55})
  cascade(6.78,gold)
  for(let i=0;i<5;i++) {
    const t=i/4,crest=Math.sin(t*Math.PI)
    bloom(7.98+i/3,.155+.69*t,.38-.152*crest,.075+.061*crest,
      i===2 ? 'palm' : i%2 ? 'peony' : 'crackle',
      i===2 ? lilac : null,{rise:.74+.28*crest,depth:.32+.54*t,extra:i%2===1})
  }
  sweep(9.31,ice,-1,3)
  sweep(9.64,rose,1,3)
  if(words){
    // Each spark letter arrives 150 ms after the previous one. Clear the
    // final one before the first line of a longer dedication fades in.
    const hold=Math.min(4.24,3.74-.15*(Array.from(words).length-1))
    lettering(11.32,words,hold,.239,1)
  }
  bloom(11.64,.118,.377,.081,'pohutukawa',null,{rise:.76})
  bloom(12.32,.881,.381,.078,'pohutukawa',null,{rise:.79})
  sweep(13.64,gold,1,2)
  sweep(13.98,gold,-1,2)
  bloom(14.30,.198,.412,.067,'crackle',null,{rise:.71,extra:true})
  bloom(14.63,.803,.411,.063,'crackle',null,{rise:.72,extra:true})
  // A cold blue crown changes to gold. The final two willows trail off
  // into the quieter passage and leave space in the middle for the wish.
  crown(15.83,blue)
  bloom(16.64,.78,.313,.135,'peony',pearl)
  bloom(16.98,.192,.311,.129,'split',rose)
  bloom(17.64,.529,.189,.124,'pohutukawa',ice,{extra:true})
  cascade(18.04,pearl)
  bloom(18.32,.303,.241,.157,'willow',ice,{rise:1.23,depth:.8})
  bloom(19.32,.728,.29,.151,'willow',rose,{rise:1.12,depth:.6})
  bloom(24.30,.5-.26*mirror,.153,.062,'crackle',accent,{rise:2.18,depth:.57})
  sweep(25.82,accent,mirror,2)

  // Reprise, then pairs running in from the edges in contrary motion.
  crown(28.07,rose)
  bloom(28.98,.46,.204,.168,'pohutukawa',blue,{rise:1.29,depth:.88})
  for(let i=0;i<3;i++) {
    const x=.14+i*.109, h=.37-i*.075, r=.093+i*.021
    for(const s of [-1,1]) {
      bloom(29.32+i*2/3+(s>0?.30:0),s<0?x:1-x,h,r,
        ['crackle','palm','peony'][i],i===1?rose:null,
        {rise:.86+i*.10,depth:.39+i*.15,extra:i===1})
    }
  }
  sweep(30.31,ice,-1)
  sweep(30.66,ruby,1)
  bloom(31.64,.528,.184,.114,'split',ice,{rise:1.12})
  bloom(31.98,.21,.243,.143,'pohutukawa',pearl)
  bloom(32.26,.796,.261,.149,'pohutukawa',pearl)
  crown(32.32,gold)
  bloom(32.64,.405,.315,.107,'peony',null,{extra:true})
  bloom(33.0,.651,.352,.11,'crackle',null,{extra:true})
  bloom(33.64,.311,.209,.118,'palm',rose)
  bloom(33.98,.696,.217,.119,'palm',ice)
  bloom(34.32,.142,.341,.112,'willow',rose,{rise:1.26,depth:.83})
  bloom(34.64,.857,.339,.117,'willow',blue,{rise:1.26,depth:.83})
  cascade(34.88,gold)
  lettering(35.64,'2027',3.1,.224,.84)
  bloom(35.64,.278,.407,.094,'willow',null,{rise:1.15,depth:.39})
  bloom(35.64,.721,.407,.094,'willow',null,{rise:1.15,depth:.39})
  sweep(37.01,pearl,-1,2)
  sweep(37.01,pearl,1,2)
  // Pearl bookends below the numerals, then a descending gold curtain.
  for(const side of [-1,1]){
    bloom(37.9,.5+side*.32,.398,.081,'crackle',pearl,{rise:.79,depth:.69})
    bloom(38.37,.5+side*.22,.436,.089,'willow',gold,{rise:.92,depth:.54})
  }
  cascade(38.61,gold)

  events.sort((a,b)=>a.when-b.when)
  let cursor=0
  return {
    step(elapsed) {
      if (!Number.isFinite(elapsed) || !stage()?.cam) return
      while (cursor < events.length && events[cursor].when <= elapsed) {
        const event = events[cursor++]
        // Avoid a burst of obsolete launches if the tab lost focus.
        if (elapsed - event.when <= event.slack) event.run()
      }
    },
    stop() { cursor=events.length }
  }
}

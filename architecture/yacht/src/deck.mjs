export const coatings={
  'High gloss':[.18,.16,1,.065],
  'Metallic':[.245,.63,.93,.12],
  'Satin':[.51,.25,.42,.39]
}
export const hardware={'Stainless':0xe3edf2,'Champagne':0xd4ab76,'Graphite':0x545963}

// With the bow up on narrow screens, reserve space for the platform and overhang.
export function overhead(s,aspect){
  const up=aspect<1,extra=1.4+(s.extension||0)
  const centre=-extra/2
  const long=s.length+extra+.64,beam=s.width+(s.open?2.4:.4)
  const span=up?Math.max(long,beam/aspect):Math.max(beam,long/aspect)
  const height=Math.min(39,span*1.12+4)
  const angle=2*Math.atan(.59*span/(height-3.65))*180/Math.PI
  return [[centre-(up?.035:0),height,up?0:.035],[centre,0,0],angle]
}

export function outfit(s,{line,rod,soft,hull,carbon,chrome,bright,teak,ink,white,station,section}){
  const L=s.length,B=s.width,stern=-L*.5
  const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
  for(const side of [-1,1]){
    const lip=(t,h,inset)=>{
      const [x,y,z]=section(s,t,1,side)
      return [x,y+h,z-side*inset]
    }
    // Margin boards, rubber reveal and brightwork trace the actual deck edge.
    line(path(72,u=>lip(.01+.966*u,.009,.112)),.009,ink)
    line(path(72,u=>lip(.01+.966*u,.009,.128)),.004,bright)
    const rail=(t,h)=>lip(t,h,.086-.053*h)
    for(const [height,r] of [[.323,.012],[.661,.024]]){
      const pts=path(56,u=>rail(.592+.368*u,height))
      pts.unshift(rail(.579,.012),rail(.58,height*.72),rail(.584,height*.945))
      pts.push(rail(.968,height*.965),rail(.974,height*.72),rail(.979,.012))
      line(pts,r,bright)
    }
    for(const t of [.579,.645,.71,.775,.84,.905,.96,.979]){
      const p=rail(t,.006)
      if(t>.58&&t<.97)rod(p,rail(t,.661),.018,bright)
      rod(p,rail(t,.021),.059,carbon)
      rod(rail(t,.021),rail(t,.04),.055,bright)
      rod(rail(t,.04),rail(t,.078),.031,bright)
    }
    for(const t of [.059,.575,.925]){
      const [x,y,z]=lip(t,.019,.222)
      soft(x,y,z,.403,.035,.128,bright,.017)
      for(const a of [-.083,.083])rod([x+a,y,z],[x+a,y+.082,z],.022,bright)
      soft(x,y+.087,z,.371,.041,.051,bright,.02)
    }
    // Twin boarding rails match the stair pitch on the outer stringers.
    const a=side*(B*.334+.336)
    line([[stern-1.11,.634,a],[stern-1.11,1.12,a],[stern-1.035,1.235,a],[stern-.21,1.69,a],[stern-.136,1.65,a],[stern-.136,1.163,a]],.023,bright)
    for(const [x,y] of [[stern-1.11,.632],[stern-.136,1.163]])
      rod([x,y-.021,a],[x,y+.02,a],.058,bright)
    for(const j of [-1,0,1]){
      if(!j&&s.accessory&&s.accessory!=='None')continue
      const z=j*1.001+side*.397
      line([[stern+.17,1.693,z],[stern+.26,1.739,z],[stern+1.5,1.74,z],[stern+2.18,1.739,z]],.006,ink)
    }
  }
  // Flush swim ladder cover, twin pull slots and perimeter caulking.
  const x=stern-.57-(s.extension||0),z=B*.309
  soft(x,.531,z,1.03,.014,.52,carbon,.006)
  soft(x,.54,z,1,.013,.487,teak,.006)
  for(const d of [-1,1]){
    soft(x-.38,.55,z+.123*d,.083,.009,.034,bright)
    soft(x-.38,.556,z+.123*d,.068,.006,.021,ink)
  }
  if(s.cut||s.style==='Open express')return
  const fly=s.style==='Flybridge'
  if(fly&&s.skyOpen)return
  const cx=fly?-2.48:-.109*L,len=fly?5.98:.48*L
  // Follow the longitudinal camber of the cruiser roof.
  const roof=(u,z,h=0)=>{
    if(fly)return [cx+len*(u-.5),5.953+h,z]
    const a=Math.abs(z)/(B*.38-.15*u-.13*u**6)
    return [(-.349+.046*a**3+u*(.48-.102*a**3))*L,3.45+.17*Math.sin(Math.PI*u)-.17*a*a+h,z]
  }
  for(const d of [-1,1]){
    const c=fly?1.32:B*.26
    line(path(42,u=>roof(.063+.871*u,d*c,.016)),.021,bright)
    const grab=path(24,u=>roof(.224+.456*u,d*(c-.116),.109))
    grab.unshift(roof(.207,d*(c-.116),.014))
    grab.push(roof(.697,d*(c-.116),.014))
    line(grab,.019,bright)
    for(const u of [.34,.56])rod(roof(u,d*(c-.116)),roof(u,d*(c-.116),.108),.015,bright)
  }
  for(const u of [.125,.31,.711,.898]){
    const half=fly?1.3:B*.258
    line(path(28,t=>roof(u,half*(2*t-1),.009)),.014,bright)
  }
  const [mx,my]=roof(fly?.45:.55,0)
  if(fly)soft(mx,my+.085,0,1.28,.17,.68,hull,.08)
  for(const d of [-1,1]){
    const [x,y,z]=roof(.22,d*.74)
    rod([x,y-.035,z],[x,y+.057,z],.19,bright)
    rod([x,y+.057,z],[x,y+.164,z],.167,white)
    soft(x,y+.168,z,.335,.15,.335,white,.073)
  }
  const y=fly?my+.19:4.155,rx=fly?mx:-1.87
  rod([rx,y-.017,0],[rx,y+.086,0],.135,bright)
  soft(rx,y+.141,0,.334,.138,1.48,white,.068)
  soft(rx,y+.142,0,.336,.015,1.481,carbon,.007)
}

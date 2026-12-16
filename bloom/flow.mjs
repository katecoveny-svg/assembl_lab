// Surface accents for Garden Bloom. Positions in metres, time in seconds.
const {sin, cos, min, max, PI} = Math
const phase = t => t - Math.floor(t)
const foam = ['#f4fcff', '#ffdfb5', '#b3ceec']
const sun = ['#e4edeb', '#ffcc81', '#c4ddff']
const strength = [1, .86, .51]

export function fallPoint(project) {
  return project(project.narrow ? -.43 : -.85, .025, -.72)
}

// Filament endpoints and widths measured on the 1774 x 887 spring.
const runs = [
  [637, 369, 706, 426, 67, 40],
  [714, 485, 754, 634, 39, 23],
  [746, 655, 782, 721, 30, 23],
  [786, 482, 843, 704, 38, 22]
]

export function spray(c, t, project, hour) {
  const p = fallPoint(project)
  const scale = p.s * 2.12 / 1774
  const alpha = c.globalAlpha * strength[hour]
  c.save()
  c.translate(p.x, p.y)
  c.scale(scale, scale)
  c.translate(-887, -887 * .833)
  c.lineCap = 'round'
  c.fillStyle = c.strokeStyle = foam[hour]
  for (let i = 0; i < runs.length; i++) {
    const [x, y, endX, endY, w, tail] = runs[i]
    // Bright filaments accelerate down the face. Each has its own phase
    // and slight lean, so successive slivers never form a moving curtain.
    for (let j = 0; j < 7; j++) {
      const seed = 47*i + j
      const u = phase(seed*.618) - .5 + .045*sin(11*t + seed)
      const a = phase(seed*.831 + t * (4.1 + .51*cos(seed)) * Math.sqrt(220/(endY-y)))
      const b = min(1, a + .07 + .025*sin(seed*5))
      const left = x + u*w, dx = endX + u*tail - left, dy = endY - y
      c.globalAlpha = alpha * (.26 + .13*cos(seed*7)) * sin(a*PI)
      c.lineWidth = 3.4 + 1.5*sin(seed*3)
      c.beginPath()
      c.moveTo(left + a*dx, y + dy*a*a)
      c.lineTo(left + b*dx, y + dy*b*b)
      c.stroke()
    }
    if (i < 2) continue
    // Droplets describe small ballistic arcs. Only the two lower jets
    // throw spray or displace the surface of the pond.
    for (let j = 0; j < 8; j++) {
      const seed = j*13.75 + i*2.8
      const k = sin(seed)
      const a = phase(t*(4.9 - k) + seed)
      const size = 3.6 + k*1.2
      c.globalAlpha = alpha * .55 * sin(PI*a)
      c.fillRect(endX + 18*cos(seed*7) + a*57*cos(seed),
        endY + 4 + a*12 - a*(1-a)*(94+54*k), size, size)
    }
    for (let j = 0; j < 4; j++) {
      const seed = i*9 + j
      const a = phase(t * (.56 + .057*sin(seed)) + seed*.274)
      const r = 48 + 213*a
      const start = .41 + .54*(1 + sin(seed*4))
      c.globalAlpha = alpha*.22*sin(PI*a)*(1-a)
      c.lineWidth = 3 + 1.3*cos(seed)
      c.beginPath()
      c.ellipse(endX, endY+13, r, .26*r, 0, start, start+1+.36*sin(seed))
      c.stroke()
    }
  }
  c.restore()
}

// Reuse the wet samples until the user edits the garden. Generate in pond
// space, including painted pools, and reject erased land and shallow banks.
const samples = new WeakMap()
function facets(model) {
  const patches = model.pools?.filter(p => !p.dry) ?? [{x:0,z:0,rx:2,rz:1.5}]
  let state = 771
  const random = () => (state = (Math.imul(state,1664525)+1013904223) >>> 0) / 4294967296
  const area = patches.reduce((n,p) => n+p.rx*p.rz, 0)
  const points = []
  let share = 0
  for (const {x,z,rx,rz} of patches) {
    // Carry fractions so long brush strokes do not round down to zero.
    share += min(78, 165/area)*rx*rz
    const count = Math.floor(share)
    share -= count
    for (let i=0; i<count; i++) {
      const a = random()*PI*2
      let d = Math.sqrt((i + random())/count)*.93
      if (i === 0 && rx < .46) d = 0
      const u = x + d*rx*cos(a), v = z + d*rz*sin(a)
      if (model.height(u,v) >= -.127) continue
      // The brightest light comes through the opening in the right bank.
      const offset = u - .218*(4.58-v)
      points.push({u, v, sky: 1/(1+offset*offset*4.6),
        speed: .52+random()*.56, span: .009+.047*random(), seed: random()*36})
    }
  }
  return points
}

// Project foliage once onto a coarse mask in the camera plane. Ratios of
// height and width to depth are independent of viewport size and pixel ratio.
// The margin covers the short drift of each glint and the gentle camera sway.
function foliage(items) {
  const mask = new Uint8Array(512*144)
  for (const p of items) {
    if (p.z < -1.55 || p.h < .065) continue
    const s = 160 / max(.2,4.58-p.z)
    const x = 256 + p.x*s, y = (1.39-p.y)*s
    const w = (.49*p.h+.052)*s
    const l = max(0,Math.floor(x-w)), r = min(512,Math.ceil(x+w))
    if (l >= r) continue
    const end = min(144,Math.ceil(y+.035*s))
    for (let j=max(0,Math.floor(y-(p.h+.035)*s)); j<end; j++)
      mask.fill(1,j*512+l,j*512+r)
  }
  return p => {
    const s = 160 / max(.2,4.58-p.v)
    const x = Math.floor(256 + p.u*s), y = Math.floor(1.365*s)
    return x>=0 && x<512 && y<144 && !mask[y*512+x]
  }
}

export function glints(c,t,project,hour,model,items=model.planted||[]) {
  let cached = samples.get(model.height)
  if (!cached) {
    const points = facets(model).filter(foliage(items))
    const spring = model.spring &&
      model.height(-.85,-.72)<-.045 && model.height(-.43,-.72)<-.045
    cached = {points, spring}
    samples.set(model.height,cached)
  }
  const bank = cached.spring && fallPoint(project)
  const alpha = c.globalAlpha * strength[hour]
  c.save()
  c.lineCap = 'round'
  for (const {u,v,sky,speed,span,seed} of cached.points) {
    // Brief flashes travel with the capillary crests. Fade at both ends
    // of the cycle so a facet cannot be seen jumping back upstream.
    const age = phase(speed*t + seed)
    const peak = sin(age*PI)
    const gust = sin(6*u + 11*v - t*4.2)
    const light = peak*peak * (.58 + .29*gust + .13*cos(seed+12*t))
    if (light < .16) continue
    const p = project(u + .025*(age-.5), .025, v + .078*(age-.5))
    if (bank && p.y < bank.y+.06*bank.s && Math.abs(p.x-bank.x)<1.09*bank.s) continue
    const r = span*p.s*peak, bend = .0036*p.s*gust
    c.globalAlpha = alpha * light * (.087 + .203*sky)
    c.strokeStyle = sky > .4 ? sun[hour] : foam[hour]
    c.lineWidth = max(.55, p.s*(.0034 + .0023*light))
    c.beginPath()
    c.moveTo(p.x-r, p.y+bend)
    c.quadraticCurveTo(p.x-.24*r,p.y-bend,p.x+.63*r,p.y)
    if (r > 4) {
      c.moveTo(p.x+.89*r,p.y)
      c.lineTo(p.x+1.27*r,p.y+.44*bend)
    }
    c.stroke()
    if (light*sky > .58) {
      c.globalAlpha = alpha * min(.42, .53*light*sky)
      c.fillStyle = sun[hour]
      c.fillRect(p.x-.3*r,p.y-.003*p.s, .36*r, .008*p.s)
    }
  }
  c.restore()
}

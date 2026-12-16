// Garden Bloom. Draw in local space, facing right. The caller owns motion
// through the garden. Phase is elapsed time in seconds, seed is a stable ID.
const tau = Math.PI * 2
const paths = new Map()
function shape(d) {
  if (!paths.has(d)) paths.set(d, new Path2D(d))
  return paths.get(d)
}
function paint(c, color, d) {
  c.fillStyle = color
  c.fill(shape(d))
}
function line(c, color, width, d) {
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke(shape(d))
}
function oval(c, color, x, y, rx, ry, a = 0) {
  c.fillStyle = color
  const path = new Path2D()
  path.ellipse(x, y, rx, ry, a, 0, tau)
  c.fill(path)
}
function wash(c, x1, y1, x2, y2, ...colors) {
  const g = c.createLinearGradient(x1, y1, x2, y2)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

// A single primary feather, along +x. The vane narrows on its leading edge.
const vane = 'M0 0 Q6 -2 16 -2.3 C32 -3.9 50 -3.4 53 -.6 Q53.8 .5 50 1.7 C43 4 18 4.6 0 0'
const barbs = 'M4 .1 Q32 -.2 51 -.1 L29 .35 M18 .03 L14 2.6 L19 .1 M22 .13 L18 3 L23 .1 M26 .1 L21 3.2 L27 .1 M33 .1 L28 3.5 L34 .1 M38 .1 L31 3.5 L39 .1 M41 .1 L34 3.4 L42 .1'
function plume(c, x, y, a, length, width, ink, gleam) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(length / 53, width / 7)
  paint(c, ink, vane)
  paint(c, '#f2f3ce38', barbs)
  paint(c, gleam, 'M9 -.2 Q34 -3 52 -.6 Q48 -2.9 40 -2.8 Q19 -3.1 9 -.2')
  c.restore()
}
function tail(c, t, little) {
  const lift = little ? .39 + .12 * Math.sin(t * .47) : -.12 + .07 * Math.sin(t * .3)
  const spread = little ? .55 + .27 * Math.sin(t * .19) : .14
  const base = little ? -7 : -14
  for (let i = 5; i >= 0; i--) {
    for (const sign of i ? [-1, 1] : [1]) {
      const a = Math.PI + lift + sign * i * spread / 5
      const ink = little ? i > 3 ? '#fff9e1' : i === 3 ? '#b5b3a8' : '#3d3a36'
        : i % 2 ? '#102131' : '#172a3b'
      plume(c, base, 2, a, (little ? 47 : 43) - .17*i*i + .52*Math.sin(i*2.05), little ? 9 : 7, ink,
        little ? '#fffbeaab' : '#62a6b959')
    }
  }
}

// The upper arm and wrist lead the tips on each downstroke. A smaller
// projected wingspan as the wing passes side-on keeps the arc continuous.
function flight(c, t, little, far) {
  const wing = Math.cos(t), tip = Math.cos(t - .62)
  const open = Math.abs(wing)
  const length = little ? .85 : 1
  c.save()
  c.translate(little ? 11 : 4, -5)
  c.scale(length * (far ? .9 : 1), length * (far ? .91 : 1))
  const x = (far ? 21 : 3) * (.68 + open * .32) - 4 * Math.sin(t)
  const y = -26 * wing
  const ink = little ? ['#534844', '#746257', '#3a3132'] : ['#123346', '#214c59', '#10192e']
  const lights = far ? '#e5edf03d' : little ? '#faf0cd8c' : '#76bdd266'
  for (let i = 0; i < 10; i++) {
    const k = i / 9
    const sx = x * (1 - k*k), sy = y * (1 - k*k)
    const dx = -10 - 17 * Math.sin(k*2.72) - (far ? 1 : 0) - 7 * (1-open)
    const dy = -(31 * tip * (1 - k) + Math.sin(k*5.1)*7*wing)
    plume(c, sx, sy, Math.atan2(dy, dx), Math.hypot(dx, dy), 7 + 5*k, ink[i%3], lights)
  }
  // Rounded leading edge and two rows of overlapping coverts.
  const shoulder = new Path2D()
  shoulder.moveTo(-14, -3)
  shoulder.quadraticCurveTo(-21, y, x - 8, y - 5 * tip)
  shoulder.quadraticCurveTo(x + 12, y - 3 * tip, x + 7, y * .69)
  shoulder.quadraticCurveTo(10, -2, 8, 4)
  shoulder.quadraticCurveTo(-3, 7, -14, -3)
  c.fillStyle = ink[0]
  c.fill(shoulder)
  for (let i = 0; i < 6; i++) {
    const k = i/5
    plume(c, x*(1-k)+3, y*(1-k), Math.PI + tip*(1.04-.76*k),
      12 + 9*k, 10, little ? i%2 ? '#786759' : '#645548' : i%2 ? '#1c6667' : '#12465a', lights)
  }
  if (open > .45) {
    c.save()
    c.globalAlpha *= .65 * (open-.45)
    plume(c, 6, 0, Math.atan2(y,x-6), Math.hypot(y,x-6), 11,
      little ? '#c3ab8a' : '#109693', '#e6f3e5bf')
    c.restore()
  }
  if (!little) {
    plume(c, x - 2, y * .8, Math.PI + .6*tip, 12, 6, '#ebede3', '#fff')
  }
  c.restore()
}
function eye(c, x, y) {
  oval(c, '#a59772', x, y, 2.52, 2.52)
  oval(c, '#100f11', x, y, 2.14, 2.13)
  oval(c, '#fffde9', x-.62, y-.76, .7, .58)
}
export function fantail(c, phase, seed = 0) {
  const t = phase*tau*4.8 + seed*1.72
  c.save()
  c.rotate(-.03 + .045*Math.sin(t))
  tail(c, t, true)
  flight(c, t-.28, true, true)
  line(c, '#48382d', 1.3, 'M11 9 l-8 4 -4 -2 m4 2 -4 1 M16 11 l-7 5 -4 -1')
  paint(c, wash(c, 14,-15,23,15,'#867c69','#503c35','#c27b49','#ffce85','#b06e46'),
    'M-17 0 Q3 -12 18 -14 Q38 -11 36 1 C34 17 14 17 3 9 Q-4 4 -17 0')
  paint(c, '#282926', 'M13 -9 Q22 3 37 -3 Q35 6 26 9 L23 6 L22 8 Q14 3 13 -9')
  paint(c, wash(c, 27,-21,31,-1,'#9b8b75','#504c46','#262525'),
    'M11 -10 Q16 -12 20 -17 C26 -24 39 -23 42 -13 Q45 -2 34 1 C27 5 18 -3 11 -10')
  // White eyebrow, cheek ribbon and chin bib.
  paint(c, '#fff6e2', 'M40 -14 Q29 -22 20 -12 Q31 -16 35 -12 Z M22 -8 Q28 -6 32 -7 Q29 -3 22 -8 M41 -8 Q33 -3 26 -3 Q34 6 41 -8')
  paint(c, '#171d1b', 'M38 -10 Q45 -12 54 -9 L40 -6 Z')
  line(c, '#c0a88c', .62, 'M41 -8 L53 -9')
  line(c, '#fde2a694', .7, 'M28 10 l-2 1 M23 8 l-3 1 M26 10 l-4 2 M19 8 l-4 1 M20 10 l-3 1 M13 9 l-2 1 M12 7 l-3 1 M16 11 l-2 1 M23 12 l-2 1 M29 10 l-1 1')
  line(c, '#ead8b280', .6, 'M34 -20 l-5 1 M28 -19 l-4 2 M38 -17 l-5 -1 M29 -12 l-3 1 M29 -11 l-2 1 M40 -8 l6 2')
  eye(c, 34,-10)
  flight(c, t, true, false)
  c.restore()
}
export function tui(c, phase, seed = 0) {
  const t = phase*tau*3.34 + seed*1.38
  c.save()
  c.rotate(.02+.046*Math.sin(t))
  tail(c, t, false)
  flight(c, t-.23, false, true)
  line(c, '#28222a', 1.7, 'M3 9 L-8 13 l-4 -2 m4 2 -4 1 M10 10 L0 15 l-5 -1')
  paint(c, wash(c, 8,-18,19,16,'#3f8184','#214245','#202437','#59383d','#1c1523'),
    'M-24 3 Q-10 -9 12 -15 Q32 -16 34 -1 C29 18 10 17 -6 10 Q-15 5 -24 3')
  paint(c, wash(c, 23,-22,29,3,'#458d8e','#18474a','#102635','#181526'),
    'M4 -10 Q11 -16 16 -19 C27 -24 36 -21 39 -12 C39 -1 24 8 11 1 Q9 -5 4 -10')
  paint(c, '#151522', 'M35 -14 Q52 -15 57 -4 Q51 -10 36 -8')
  line(c, '#81797a', .7, 'M39 -13 Q50 -13 55 -7')
  eye(c, 30.5,-12)
  line(c, '#dadfc592', .9, 'M22 -18 Q15 -13 14 -7 M18 -18 Q12 -14 12 -8 M16 -17 Q10 -14 9 -10 M23 -16 Q17 -10 18 -6 M21 -12 L20 -7')
  line(c, '#bb76697a', .67, 'M19 7 l-3 2 M14 8 l-4 1 M9 9 l-5 0 M16 10 l-3 1 M15 11 l-3 1 M24 9 l-4 2 M10 11 l-3 0 M11 12 l-3 0')
  line(c, '#6dcdcaad', .64, 'M27 -17 l-4 3 M28 -19 l-3 2 M29 -18 l-2 1 M29 -7 l-5 2 M27 -7 l-4 1 M24 -10 l-2 2')
  // Two tufts of curled white throat feathers.
  const tuft = wash(c, 29,-3,31,8,'#fff','#fffce7','#b5aba3')
  oval(c, tuft, 32,1.3, 4.6,4.1,.4)
  oval(c, tuft, 29,4.5, 4.2,3.8)
  flight(c, t, false, false)
  c.restore()
}

function lace(c, open, far) {
  c.save()
  c.translate(3,-2)
  c.rotate(-.18 + .67*open + (far ? .4 : 0))
  c.scale(1, (far ? .7 : 1) * (.3+.69*open))
  const g=wash(c,-17,-11,-5,-2,'#fcffffe8','#caebe1a3','#dabef350','#ffe7b5a6')
  const wing='M0 0 C-3 -6 -11 -17 -18 -12 C-24 -6 -10 -4 0 0'
  paint(c,g,wing)
  line(c,'#fffceca3',.55,wing)
  line(c,'#5a4d455e',.36,'M0 0 Q-5 -6 -18 -12 M-11 -9 L-15 -6 M-7 -7 L-10 -4 M-5 -4 L-4 -5 L-12 -12')
  oval(c,'#fff',-16,-12,1.7,.38,-.1)
  c.restore()
}

export function bee(c, phase, seed = 0) {
  const t=phase*tau*12.5+seed*3.3
  c.save()
  c.rotate(.04*Math.sin(t*.17)-.07)
  c.lineCap='round'
  line(c,'#2f2017',1.1,'M7 1 l3 5 5 1 M5 3 l-2 4 3 1 M3 4 l-7 3 -4 3 M12 -2 Q12 -6 15 -7 M11 -3 Q12 -8 14 -9')
  lace(c,.5+.5*Math.cos(t+.35),true)
  // Hair, stripes, and pollen baskets.
  oval(c, wash(c,-6,-5,-5,7,'#fff0a8','#fcaf22','#a55818','#391d0d'),-6,1,9.6,5.8,-.23)
  paint(c,'#302122','M-12 -3 Q-10 0 -8 7 Q-5 7 -4 6 Q-6 1 -9 -4 Z M-6 -5 Q-2 -1 -1 6 L2 5 Q2 -2 -3 -5 Z M-16 4 Q-14 2 -14 0 L-12 6 Z')
  oval(c,'#251819',10,.25,4.5,4.7)
  oval(c,'#e7a539',11.8,3,2.3,1.15,.1)
  oval(c,'#ffc753',-4,7,2.5,1.96,-.58)
  oval(c,wash(c,2,-6,5,5,'#ffe381','#ed9926','#a6682c','#392523'),3,-1,6.4,6.5)
  line(c,'#ffdd88ab',.65,'M-11 -3 l3 -2 M-7 -4 l3 -1 M-3 -4 l2 -3 M0 -5 l2 -3 M3 -5 l2 -3 M6 -4 l1 -3')
  line(c,'#f6d46e91',.43,'M-10 -2 l-3 0 M-10 -1 l-2 0 M-9 1 l-2 1 M-6 -1 l-2 -1 M-5 1 l-3 1 M-5 3 l-2 1 M-2 -2 l-3 1 M0 0 l-4 2 M0 1 l-3 2 M2 1 l-4 3 M2 2 l-2 3 M3 2 l-1 4 M4 1 l1 4 M6 -1 l1 4 M2 1 l-3 3 M-5 3 l-2 2 M-9 4 l-3 2')
  oval(c,'#2b2325',11,-1,2.16,2.74,-.3)
  oval(c,'#fff3d7',11,-1.7,.66,.48)
  lace(c,.5+.5*Math.cos(t),false)
  c.restore()
}

const patterns = [
  ['#fffdec','#eddbbb','#936f54','#f4631b','#b73316'],
  ['#ffba56','#e25717','#8e3320','#fff6de','#312f2b'],
  ['#ffeb86','#efa327','#ad5d24','#ffcb45','#ed8b19']
]
const caudal='M2 -3 Q-9 -4 -23 -14 Q-21 -5 -15 -2 Q-13 0 -17 3 Q-21 6 -22 14 Q-8 4 2 3 Z'
const dorsal='M13 0 Q-9 -4 -25 1 Q-11 1 0 2 Q10 2 13 0'
const scales = Array.from({length:7},(_,i)=>{
  let d=''
  for(let j=0;j<6;j++){
    d+='M'+(i*5.5 - 15 + j%2*2.75)+' '+(j*3.6-10.8)+' q-3 1.8 0 3.6 '
  }
  return d
}).join('')
function sideFin(c, x, y, a, scale, ink) {
  c.save()
  c.translate(x,y)
  c.rotate(a)
  c.scale(Math.abs(scale),scale)
  paint(c,ink,'M4 1 C4 11 -5 15 -14 15 Q-20 12 -4 -1')
  line(c,'#ffefc18a',.7,'M0 0 Q-2 9 -14 15 M2 1 Q2 9 -10 15 M-4 2 L-14 13')
  c.restore()
}

// Body follows a wave travelling from behind the gills towards the tail.
// Rotate fins around the local tangent, so the tail fork follows the spine.
export function fish(c, phase, seed = 0) {
  seed = Math.trunc(seed)
  const t=phase*tau*(.85 + .12*Math.sin(seed*12.4))+seed*2.34
  const [light,mid,dark,mark,deep]=patterns[Math.abs(seed)%3]
  const y=x=>Math.pow(Math.max(0,(26-x)/55),2)*7.2*Math.sin(t+.044*x)
  const v=y(-29), u=y(-11), tangent=Math.atan((y(-28)-y(-30))*.5)
  c.save()
  c.rotate(.032*Math.sin(t))
  const outline=new Path2D()
  outline.moveTo(48,0)
  outline.bezierCurveTo(46,-11,26,-15,11,-14)
  outline.bezierCurveTo(-10,u-13,-11,v-6,-29,v-3)
  outline.lineTo(-29,v+3)
  outline.bezierCurveTo(-11,v+6,-10,u+13,11,14)
  outline.bezierCurveTo(26,15,46,11,48,0)
  c.save()
  c.translate(3,7)
  c.fillStyle='rgba(8,39,43,.20)'
  c.fill(outline)
  c.restore()
  const ink=wash(c,8,-25,8,24,light,mid,dark,light)
  c.save()
  c.translate(-28,v)
  c.rotate(tangent)
  c.globalAlpha*=.86
  paint(c,ink,caudal)
  line(c,'#fff7dd94',.75,'M-3 -2 L-22 -13 M-3 -1 L-21 -9 M-3 0 L-16 -3 M-4 1 L-20 10 M-4 2 L-22 14')
  c.restore()
  for (const side of [-1,1]){
    sideFin(c,-8,u+side*7,.18*side,side*.67,ink)
    sideFin(c,19,side*10,side*(.12+.31*Math.sin(t+side*.82)),side,ink)
  }
  c.save()
  c.clip(outline)
  c.fillStyle=wash(c,0,-14,0,15,mid,light,light,mid,dark)
  c.fill(outline)
  // Pigment breaks around the shoulder and dorsal line.
  paint(c,mark,'M24 -15 C10 -5 26 -4 14 4 C11 7 8 1 5 6 C-7 11 -4 -2 -13 -3 L-8 -18 Z M30 -6 C26 5 37 10 41 0 Q44 -6 37 -8 C35 -9 31 -9 30 -6')
  paint(c,deep,'M7 16 C11 6 15 12 17 6 C19 1 22 6 22 8 Q28 9 24 16 M15 -15 Q23 -2 27 -7 L31 -14')
  oval(c, deep, 16, 4, 1.27,1.14)
  oval(c, deep, 23, 3, .96,1.24)
  oval(c, mark, 27, -3, 1.3, 1.8)
  oval(c, mark, -1,u+9,1.87,1.3)
  c.save()
  c.translate(-10,u)
  c.rotate(tangent*.65)
  paint(c,mark,'M-10 -10 C-15 -4 -12 6 -6 9 Q3 4 -3 -7')
  c.restore()
  line(c,'#fffce048',.56,scales)
  paint(c,wash(c,0,-14,0,14,'#a1502000','#fffcdf45','#94523100','#381e2544'),'M-31 -15 H48 V16 H-31 Z')
  line(c,'#71433b5c',1,'M25 -14 Q20 -11 23 -5 M25 14 Q20 11 23 5')
  line(c,'#fffeedb0',1,'M26 -12 Q23 -10 24 -7 M9 -9 Q2 -9 -6 -6 M38 -5 L32 -6')
  c.restore()
  c.save()
  c.translate(0,u*.55)
  c.rotate(-u/19)
  paint(c,'#7040284d',dorsal)
  line(c,'#fff7ceb3',1.1,'M10 -1 Q-7 -3 -23 1')
  c.restore()
  for (const s of [-1,1]) {
    oval(c,'#6f3d22',39,s*7,2.1,1.86)
    oval(c,'#17272b',39.6,s*7,1.52,1.47)
    oval(c,'#fffee5',39.6,s*7-.52,.58,.46)
  }
  line(c,'#f8e1adbd',.8,'M45 -2 l5 -2 M45 2 l5 2')
  c.restore()
}

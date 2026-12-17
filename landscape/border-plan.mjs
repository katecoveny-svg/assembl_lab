// Plan view of the two example beds in buildShowcaseNZGarden (src/main.mjs).
// Coordinates in metres, x to the right and z down. No 3D or quote state is used.
const beds = [
  {name:'Coastal border', edge:'Corten steel', colour:'#d1d8a1',
   pts:[[-1.4,-3.6],[2.3,-3.7],[6.1,-3.3],[7.7,-.5],[6.7,3.3],[3.1,5],[-.8,4.4],[-2,1.5],[-2.1,-1.6]]},
  {name:'Fern glade', edge:'Macrocarpa', colour:'#99b498',
   pts:[[-9.8,-4.2],[-6.2,-4.4],[-5.4,-1.4],[-6.5,2.2],[-9.6,1.8],[-10.6,-1.2]]}
]
function measure({pts}) {
  let twice = 0, length = 0
  pts.forEach(([x,y],i) => {
    const [a,b] = pts[(i+1)%pts.length]
    twice += x*b-y*a
    length += Math.hypot(a-x,b-y)
  })
  return {area:Math.abs(twice)/2,length}
}
function drawing() {
  // Draw canopy symbols only once. Vegetation positions other than the three
  // feature palms are illustrative, and don't affect the bed measurements.
  const a = n => Array.from({length:n},(_,i)=>i)
  const symbol = (id,n,p,d) => '<g id="gp-'+id+'">'+a(n).map(i =>
    '<path transform="rotate('+i*360/n+') scale('+(1-.26*Math.sin(i*5.3)**2)+')" d="'+d+'" fill="'+p[i%p.length]+'" stroke="#30513d" stroke-width=".018"/>'
  ).join('')+'</g>'
  const use = (id,x,y,s,rot) => '<use href="#gp-'+id+'" transform="translate('+x+' '+y+') scale('+s+') rotate('+rot+')"/>'
  const shapes = beds.map((bed,j)=>{
    const pts = bed.pts.map(q=>q.join(',')).join(' ')
    let plants = ''
    for(let k=0;k<(j?6:10);k++) for(let m=0;m<(j?6:10);m++){
      const t=k*33+m*13
      plants+=use((k+m)%3===1?'grass':j?'fern':'shrub', (j?-10.5:-2)+k+.29*Math.cos(t), (j?-4.5:-4)+m+.32*Math.sin(t),.54+.24*Math.sin(t/3),t)
    }
    return '<g data-bed="'+j+'"><clipPath id="gp-cut-'+j+'"><polygon points="'+pts+'"/></clipPath>'+
      '<polygon points="'+pts+'" fill="'+bed.colour+'"/><g clip-path="url(#gp-cut-'+j+')">'+plants+'</g>'+
      '<polygon class="gp-outline" points="'+pts+'" fill="transparent" stroke="#274c35" stroke-width=".07"/></g>'
  }).join('')
  return `<svg viewBox="-12 -6.3 21.6 13.3" role="img" aria-label="The fern glade is left of a curving garden path. The larger coastal border lies to the right. Each grid square is one metre.">
    <defs>
      <pattern id="gp-grid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 1V0H1" fill="none" stroke="#536343" stroke-opacity=".24" stroke-width=".025"/></pattern>
      ${symbol('fern',11,['#88a476','#508268','#67916e'],'M0 0Q-.31-.7 .04-1Q.21-.52 0 0M0 0L.04-1')}
      ${symbol('shrub',7,['#afb86e','#a2ad64','#91a263'],'M0 0Q-.41-.31-.24-.68Q0-1.05 .26-.67Q.36-.32 0 0M0 0L0-.72')}
      ${symbol('grass',18,['#dbc584','#d3ae73','#a79659'],'M0 0Q.11-.63 .1-1Q-.1-.31 0 0')}
      ${symbol('palm',14,['#345945','#4d7051','#618664'],'M0 0Q-.21-.48-.1-.77L.01-1L.1-.78Q.23-.5 0 0M0 0L.01-1')}
    </defs>
    <rect x="-12" y="-6.3" width="21.6" height="13.3" fill="#e3e6d7"/>
    <rect x="-12" y="-6.3" width="21.6" height="13.3" fill="url(#gp-grid)"/>
    <path d="M-4.6-5.4 Q-.88-.5-4.6 4.4" stroke="#cdcaba" fill="none" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M-4.6-5.4 Q-.88-.5-4.6 4.4" stroke="#f9f7e8" fill="none" stroke-width=".065" stroke-dasharray=".12 .1"/>
    ${shapes}
    <g pointer-events="none">
      ${use('palm',.6,-2.1,1.38,5)}${use('palm',4.4,-1.7,1.21,42)}${use('palm',-7.2,-2.6,1.52,73)}
      <circle cx="-.9" cy="5.4" r=".64" fill="#779796" stroke="#829386" stroke-width=".19"/>
      <g font-size=".48" fill="#223d2e" letter-spacing=".03">
        <text x="-10.6" y="-4.98">Fern glade</text><text x="2.5" y="-4.48" text-anchor="middle">Coastal border</text>
        <text x="-10.8" y="5.64">2 m</text>
      </g>
      <path d="M-10.8 6.22v-.38m0 .2h2m0 .18v-.38" stroke="#223d2e" stroke-width=".055"/>
    </g>
  </svg>`
}
export function showPlan(start) {
  const box = document.createElement('main')
  box.id = 'gp'
  box.innerHTML = `
    <style>
      #border-start:has(#gp){display:block;background:#f6f5ef;color:#17362b;text-align:left;padding:clamp(15px,4vw,52px)}
      #gp {width:min(100%,1160px);margin:auto;font:16px/1.38 "Instrument Sans",system-ui,sans-serif;text-align:left;color:#17362b}
      #gp :is(header,nav,.gp-toggles,footer){display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px}
      #gp header {padding-bottom:14px;border-bottom:1px solid #c7d0bc}
      #gp a,#gp button {cursor:pointer;color:inherit;background:none;min-height:42px;font:inherit;letter-spacing:normal;border:0;padding:10px 4px}
      #gp a {font-size:14px;text-decoration:underline;text-underline-offset:4px}
      #gp header>a {font-size:23px;letter-spacing:-.06em;text-decoration:none}
      #gp button {background:#e2e8dc;border-radius:32px;font-size:14px;padding:10px 14px}
      #gp button[aria-pressed=true],#gp header button{background:#193f31;color:white}
      #gp button:hover{box-shadow:inset 0 0 0 2px #89a488}
      #gp :is(a,button,input):focus-visible{outline:3px solid #975023;outline-offset:3px}
      #gp h1 {font-size:clamp(34px,4.6vw,66px);letter-spacing:-.05em;line-height:1.06;font-weight:500;margin:clamp(18px,4vw,54px) 0 8px}
      #gp p {max-width:60ch;margin:5px 0 18px;font:inherit;font-size:15px}
      #gp .gp-layout{display:grid;grid-template-columns:1.85fr 1fr;gap:clamp(20px,4vw,58px);align-items:center}
      #gp svg{display:block;width:100%;height:auto;fill:initial;stroke:none}
      #gp svg path{animation:none;stroke-dasharray:initial}
      #gp svg [data-bed]{cursor:pointer}
      #gp [data-bed].dim{opacity:.38}
      #gp [data-bed]:not(.dim) .gp-outline{stroke:#183d2e;stroke-width:.098}
      #gp .gp-toggles button {flex:auto}
      #gp dl {display:grid;grid-template-columns:1fr auto;gap:12px;margin:18px 0}
      #gp dd {text-align:right;font-variant-numeric:tabular-nums;font-weight:600}
      #gp label {display:block}
      #gp input {width:100%;height:34px;accent-color:#254c39;cursor:pointer}
      #gp footer {border-top:1px solid #c7d0bc;margin-top:18px;padding-top:9px}
      #gp small{display:block;line-height:1.42;font-size:13px;color:#486251}
      #gp output{font-size:26px;letter-spacing:-.035em;display:block;margin:0 0 7px}
      @media(max-width:850px){#gp .gp-layout{display:block}#gp figure{max-width:620px;margin:0 auto 16px}#gp header{padding:0}#gp h1{margin-top:18px}#gp p{margin-bottom:12px}#gp dl{gap:7px;margin:12px 0}}
      @media(max-width:400px){#gp button {font-size:13px;padding:9px}#gp .gp-toggles {gap:4px} #gp header>a {font-size:20px}}
    </style>
    <header><a href="/">assembl. lab</a><nav><a href="/catalogue/">All tools</a><button id="gp-retry">Retry 3D</button></nav></header>
    <h1>Native garden plan</h1>
    <p>3D couldn’t open here. Select a bed to measure its edge and work out how much mulch it needs.</p>
    <div class="gp-layout">
      <figure>${drawing()}</figure>
      <section aria-label="Garden measurements">
        <div class="gp-toggles" role="group" aria-label="Beds to measure">
          <button>Fern glade</button><button>Coastal border</button><button>Both</button>
        </div>
        <dl aria-live="polite"><dt>Bed area</dt><dd></dd><dt>Edging</dt><dd></dd><dt>Material</dt><dd></dd></dl>
        <label for="gp-depth">Mulch depth · <span></span></label>
        <input type="range" id="gp-depth" min="10" max="100" step="5" value="50">
        <output for="gp-depth"></output>
        <small>Example beds from the 3D garden. Figures use the full outlines on level ground, before waste or settling. Plant symbols are illustrative.</small>
      </section>
    </div>
    <footer><small>One grid square = 1 m²</small><a href="/bloom/?view=plan">Draw a new plan in Garden Bloom ↗</a></footer>`
  const buttons = Array.from(box.querySelectorAll('.gp-toggles button'))
  const values = box.querySelectorAll('dd')
  const depth = box.querySelector('input')
  const polygons = box.querySelectorAll('[data-bed]')
  let selected = 2
  function update() {
    const list = selected === 2 ? beds : [beds[selected]]
    const total = list.map(measure).reduce((r,m)=>({area:r.area+m.area,length:r.length+m.length}))
    buttons.forEach((b,i) => b.setAttribute('aria-pressed', String([1,0,2][i]===selected)))
    polygons.forEach((p,i)=>p.classList.toggle('dim', selected!==2 && selected!==i))
    values[0].textContent = total.area.toFixed(1)+' m²'
    values[1].textContent = total.length.toFixed(1)+' m'
    values[2].textContent = selected === 2 ? 'Steel + timber' : beds[selected].edge
    box.querySelector('label span').textContent = depth.value+' mm'
    depth.setAttribute('aria-valuetext',depth.value+' millimetres')
    box.querySelector('output').textContent = (total.area*Number(depth.value)/1000).toFixed(2)+' m³ of mulch'
  }
  buttons.forEach((b,i)=>b.onclick = () => {selected=[1,0,2][i];update()})
  polygons.forEach((p,i)=>p.onclick = () => {selected=i;update()})
  depth.oninput = update
  box.querySelector('#gp-retry').onclick = () => location.reload()
  update()
  document.title = 'Native garden plan · assembl lab'
  for (const node of document.body.children) if(node !== start) node.inert = true
  start.style.cssText = 'display:block;background:#f6f5ef;color:#17362b'
  start.replaceChildren(box)
}

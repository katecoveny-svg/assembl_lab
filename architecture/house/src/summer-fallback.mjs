// Original vector artwork, not a screenshot of the 3D model. It keeps the
// three study comparisons usable when a browser cannot provide WebGL 2.
function terraceArtwork(){
  const slats=Array.from({length:10},(_,i)=>'<path class="summer-slat" d="M'+(460+9*i)+' '+(139+9*i)+'L'+(755+10*i)+' '+(120+7*i)+'"/>').join('')
  const boards=Array.from({length:13},(_,i)=>'<path d="M80 '+(397+i*13)+'L1000 '+(363+i*17)+'"/>').join('')
  const wall=Array.from({length:47},(_,i)=>'<path d="M'+(202+i*16)+' '+(155+i*.57)+'V'+(349-i*.44)+'"/>').join('')
  const grass=Array.from({length:40},(_,i)=>{
    const x=i*27, y=525+34*Math.sin(i*2.61), r=55+36*Math.cos(i*1.63)
    return '<path d="M'+x+' 630q'+(-24+16*Math.cos(i))+' -'+r+' -'+(15+i%19)+' -'+(630-y)+'q'+(24+i%19)+' 34 '+(24+i%17)+' '+(630-y)+'Z"/>'
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 630" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Editorial illustration of a coastal timber terrace, outdoor grill and louvred dining area">
  <defs>
    <linearGradient id="summerSky" x2="0" y2="1"><stop class="summer-sky-top"/><stop offset="1" class="summer-sky-low"/></linearGradient>
    <linearGradient id="summerDeck" x2=".27" y2="1"><stop stop-color="#a78d72"/><stop offset="1" stop-color="#645341"/></linearGradient>
    <linearGradient id="summerGlass" x2=".6" y2="1"><stop stop-color="#76958a"/><stop offset=".48" stop-color="#3e615c"/><stop offset="1" stop-color="#243e3e"/></linearGradient>
    <linearGradient id="summerSteel"><stop stop-color="#c5b6a4"/><stop offset=".24" stop-color="#575752"/><stop offset=".65" stop-color="#8b8c81"/><stop offset="1" stop-color="#444744"/></linearGradient>
    <linearGradient id="summerCabinet"><stop stop-color="#78533b"/><stop offset="1" stop-color="#b1885e"/></linearGradient>
    <radialGradient id="summerSun"><stop stop-color="#fff3c9"/><stop offset=".19" stop-color="#fce3aa"/><stop offset="1" stop-color="#fac799" stop-opacity="0"/></radialGradient>
    <pattern id="summerGrit" width="11" height="13" patternUnits="userSpaceOnUse"><circle cx="2" cy="5" r=".45" fill="#fff0c4"/><circle cx="7" cy="8" r=".56" fill="#253337"/></pattern>
  </defs>
  <path fill="url(#summerSky)" d="M0 0H1000V630H0z"/>
  <circle class="summer-sun" cx="137" cy="127" r="160" fill="url(#summerSun)"/>
  <path d="M0 238Q83 176 207 219Q247 201 290 211Q426 164 573 217Q743 224 837 196Q935 173 1000 196V410H0Z" fill="#617976"/>
  <path d="M0 261Q94 229 221 274Q339 216 452 263Q543 247 641 251Q849 200 1000 269V450H0Z" fill="#435b53"/>
  <path d="M0 289Q141 274 254 329Q430 267 494 292Q681 284 833 256Q912 221 1000 243V480H0Z" fill="#354b41"/>
  <path d="M0 381L1000 365V630H0z" fill="#415240"/>
  <path d="M187 347L931 320L1000 461V610L0 566V469z" fill="url(#summerDeck)"/>
  <path d="M0 469L173 349L931 320L1000 461" fill="none" stroke="#dcbd94" opacity=".64" stroke-width="2"/>
  <g fill="none" stroke="#493d33" stroke-width="1.6" opacity=".54">${boards}</g>
  <path d="M191 153L905 183L928 331L163 365z" fill="#3c4039"/>
  <g fill="none" stroke="#666455" stroke-width="2" opacity=".54">${wall}</g>
  <path d="M169 150L905 173L967 200L211 175z" fill="#252f2f"/>
  <path d="M169 150L211 161L969 185L967 200L211 175L169 158z" fill="#484941"/>
  <path d="M508 172L906 191L925 331L500 348z" fill="url(#summerGlass)"/>
  <path d="M511 171L681 181L648 340L498 347Z" fill="#b2b8a0" opacity=".16"/>
  <g stroke="#223535" stroke-width="5" fill="none"><path d="M500 349L508 172L906 191L925 331zM600 344V176M703 339L697 181M806 335L797 186"/></g>
  <path d="M297 146L327 151L330 353L286 354Z" fill="#8f8270"/>
  <path d="M287 148L298 146L295 354L282 356z" fill="#a29886"/>
  <path d="M485 295L909 349L775 469L371 404Z" fill="#272d28" opacity=".32"/>
  <g fill="none" stroke-linecap="square">
    <g stroke="#2a3935" stroke-width="10"><path d="M469 150L457 389M752 120L765 346M556 233L546 473M855 182L889 398"/></g>
    <g class="summer-slats" stroke="#c7a274">${slats}</g>
  </g>
  <path d="M463 147L753 119L856 185L556 236L463 147Z" fill="none" stroke="#37443d" stroke-width="10"/>
  <path d="M586 353L728 336L787 360L642 383Z" fill="#c79c6e" stroke="#624d3a" stroke-width="4"/>
  <path d="M596 358L584 419M647 381L641 440M765 363L779 418" stroke="#454d40" stroke-width="6"/>
  <path d="M634 367l3-16 13-2 4 15zM719 359l-2-16 12-2 5 14z" fill="#a2543c"/>
  <path d="M223 330L385 342L406 363L247 354z" fill="#bd9d78"/>
  <path d="M247 354L406 363L403 436L247 424z" fill="url(#summerCabinet)"/>
  <path d="M223 330L247 354V424L224 409z" fill="#674f3c"/>
  <path d="M268 356L267 425M289 357L288 426M312 358L311 428M334 359L333 429M356 360L355 430M378 362L377 432" fill="none" stroke="#664833" stroke-width="1.9" opacity=".73"/>
  <path d="M214 332L246 349L312 350L280 331z" fill="#373d37" stroke="#bcb6a2" stroke-width="2"/>
  <path d="M221 334L251 348M230 334L260 348M239 334L269 348M248 334L278 348M257 334L287 348M266 334L296 348M275 334L305 348" stroke="#aaa79b" stroke-width="1.5"/>
  <path class="summer-lid-up" d="M212 331Q201 292 216 272L278 271Q286 286 285 331Z" fill="url(#summerSteel)" stroke="#2f3935" stroke-width="3"/>
  <path class="summer-lid-down" d="M213 332Q219 306 247 308L287 317Q305 330 312 350L247 349z" fill="url(#summerSteel)" stroke="#2f3935" stroke-width="3"/>
  <path d="M246 350L313 351L313 374L246 369Z" fill="url(#summerSteel)"/>
  <path d="M260 358h.1m14 1h.1m14 1h.1m14 1h.1" fill="none" stroke="#333a35" stroke-width="7" stroke-linecap="round"/>
  <ellipse cx="358" cy="349" rx="19" ry="5" fill="#ccc0a0"/>
  <circle cx="352" cy="345" r="4.3" fill="#dcab52"/><circle cx="363" cy="344" r="4.8" fill="#edc477"/>
  <path d="M507 386Q591 401 659 423" stroke="#1f3027" fill="none" opacity=".48"/>
  <g class="summer-lamp" fill="none"><path d="M474 154L749 130" stroke="#ffbe77" stroke-width="5"/><path d="M525 198L818 166" stroke="#ffcc83" stroke-width="2"/></g>
  <path d="M0 499Q141 486 207 527Q337 580 412 564Q583 545 655 573Q809 513 1000 509V630H0Z" fill="#3c4d36"/>
  <g fill="#738458">${grass}</g>
  <path d="M0 0H1000V630H0z" fill="url(#summerGrit)" opacity=".10"/>
  </svg>`
}
export function mountSummerFallback(time='Golden hour'){
  const viewport=document.getElementById('viewport')
  const section=document.createElement('div')
  section.id='summer-fallback'
  section.dataset.light=time
  section.dataset.lid='Open'
  section.dataset.louvres='Half shade'
  section.innerHTML=`<style>
    #summer-fallback{position:absolute;inset:0;display:grid;grid-template-rows:minmax(0,1fr) auto;background:#fcfaf5}
    #summer-fallback svg{width:100%;height:100%;display:block;min-height:0}
    #summer-fallback .summer-sky-top{stop-color:#91a6a6}
    #summer-fallback .summer-sky-low{stop-color:#eec4a3}
    #summer-fallback[data-light="Dusk"] .summer-sky-top{stop-color:#25344a}
    #summer-fallback[data-light="Dusk"] .summer-sky-low{stop-color:#a48685}
    #summer-fallback[data-light="Dusk"] .summer-sun{opacity:.26}
    #summer-fallback[data-light="Daylight"] .summer-sky-top{stop-color:#94c6d0}
    #summer-fallback[data-light="Daylight"] .summer-sky-low{stop-color:#e3e7cb}
    #summer-fallback .summer-lamp,#summer-fallback .summer-lid-down{display:none}
    #summer-fallback[data-light="Dusk"] .summer-lamp,#summer-fallback[data-lid="Closed"] .summer-lid-down{display:inline}
    #summer-fallback[data-lid="Closed"] .summer-lid-up{display:none}
    #summer-fallback .summer-slat{stroke-width:5}
    #summer-fallback[data-louvres="Open"] .summer-slat{stroke-width:2}
    #summer-fallback[data-louvres="Closed"] .summer-slat{stroke-width:10}
    #summer-fallback .summer-inputs{padding:.65rem clamp(.6rem,3vw,2rem);display:flex;justify-content:center;gap:.85rem;flex-wrap:wrap}
    #summer-fallback label{display:grid;font-size:.83rem;margin:0;gap:.2rem}
    #summer-fallback select{min-height:44px;width:100%;padding:0 .65rem}
    #summer-fallback .summer-back{font-size:.9rem;align-self:end;padding:12px 0;letter-spacing:0;text-decoration:underline}
    @media(max-width:640px){#summer-fallback .summer-inputs{gap:.35rem .55rem;justify-content:start}}
  </style>${terraceArtwork()}
  <div class="summer-inputs" aria-label="Terrace illustration controls">
    <label>Light<select data-key="light"><option value="Golden hour">Late afternoon</option><option>Dusk</option><option>Daylight</option></select></label>
    <label>Grill lid<select data-key="lid"><option>Open</option><option>Closed</option></select></label>
    <label>Louvres<select data-key="louvres"><option>Open</option><option selected>Half shade</option><option>Closed</option></select></label>
    <a class="summer-back" href="/nz-planting-studio/garden-pool/?view=pool">Pool configurator</a>
    <a class="summer-back" href="?house=coastal">Back to Coastal House</a>
  </div>`
  viewport.append(section)
  if(matchMedia('(max-width:640px)').matches){
    const art=section.querySelector('svg')
    art.setAttribute('preserveAspectRatio','xMidYMid meet')
  }
  for(const select of section.querySelectorAll('select')){
    if(select.dataset.key==='light')select.value=time
    select.addEventListener('change',()=>section.dataset[select.dataset.key]=select.value)
  }
  document.getElementById('loading').textContent='Illustrated preview · interactive 3D requires WebGL 2'
  for(const id of ['undo','redo','toggle']) document.getElementById(id).hidden=true
}

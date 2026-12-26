// Inlined by the static page generator; the renderer is fetched after first paint.
const data = BIRD_DATA;
const plate = document.querySelector('.atlas');
const el = name => plate.querySelector('#plate-' + name);
const tabs = [...plate.querySelectorAll('[role=tab]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let viewer, active='tui', generation=0, paused=reduced.matches;
// the drag hint shows for a few seconds, then gets out of the way (no fade: it simply goes)
let hintTimer=0;
const status = text => {el('status').textContent=text;plate.removeAttribute('data-hint-done');clearTimeout(hintTimer);if(/^Drag/.test(text))hintTimer=setTimeout(()=>plate.setAttribute('data-hint-done',''),5000);};
const toggle = (name,on) => el(name).setAttribute('aria-pressed',String(on));
// where the bird sits: in the clear space between the chrome over the stage (panel, rail, dock, top bar)
const stageBox = plate.querySelector('.fg-stage');
let framing = {x:0,y:0,fill:1};
function measureFrame() {
  const s = stageBox.getBoundingClientRect(); if(!s.width||!s.height)return;
  const box = sel => { const n=plate.querySelector(sel); const r=n&&getComputedStyle(n).display!=='none'&&n.offsetParent!==null?n.getBoundingClientRect():null; return r&&r.width?r:null; };
  const top = box('.fg-top'), dock = box('.fg-dock'), panel = box('.fg-panel'), rail = box('.fg-rail');
  const inStage = r => r && r.top < s.bottom - 2 && r.bottom > s.top + 2;
  let left = s.left, right = s.right, t = s.top, b = s.bottom;
  if (inStage(top)) t = Math.max(t, top.bottom);
  if (inStage(dock)) b = Math.min(b, dock.top);
  // a panel or rail over the stage only counts on the side it sits (desktop); on phones they sit below the stage
  if (inStage(panel) && panel.right < s.left + s.width * .5) left = Math.max(left, panel.right);
  if (inStage(rail) && rail.left > s.left + s.width * .5) right = Math.min(right, rail.left);
  const cx = (left + right) / 2 - (s.left + s.width / 2), cy = (s.top + s.height / 2) - (t + b) / 2;
  // phones have little room round the bird, so it may fill more of the clear band
  const k = s.width < 700 ? 1.3 : 1.06;
  const fill = Math.max(.45, Math.min(1, (b - t) / s.height * k, (right - left) / s.width * 1.5));
  framing = {x:cx, y:cy, fill};
  stageBox.style.setProperty('--fx', cx.toFixed(1) + 'px');
  stageBox.style.setProperty('--fy', (-cy).toFixed(1) + 'px');
  stageBox.style.setProperty('--fill', fill.toFixed(3));
  viewer?.refresh();
}
new ResizeObserver(measureFrame).observe(plate);
function update(id, moveFocus=false) {
  const b=data[id]; if(!b)return;
  active=id; const ticket=++generation;
  tabs.forEach(t=>{const chosen=t.dataset.bird===id;t.setAttribute('aria-selected',chosen);t.tabIndex=chosen?0:-1;if(chosen&&moveFocus)t.focus();if(chosen&&t.scrollIntoView&&plate.dataset.started)t.scrollIntoView({block:'nearest',inline:'nearest',behavior:reduced.matches?'auto':'smooth'});});
  el('stage').setAttribute('aria-label',plate.hasAttribute('data-still') ? b.name+' specimen, still image.' : b.name+' specimen. Drag to rotate, pinch or use plus and minus to zoom. Arrow keys turn. Zero resets.');
  const idx=tabs.findIndex(t=>t.dataset.bird===id);
  el('count').textContent='Plate '+String(idx+1).padStart(2,'0')+' / 08';
  plate.querySelector('h1').textContent=b.name;
  for(const [field,value] of Object.entries({latin:b.latin,english:b.english,family:b.family,desc:b.description,length:b.length,weight:b.weight,cue:b.cue,habitat:b.habitat}))el(field).textContent=value;
  el('weight').parentElement.hidden=!b.weight;
  if(!viewer && el('shared').disabled)status('Species notes and quiz below');
  el('image').src='/manu/stills/'+id+'-scene.webp';el('stage').style.setProperty('--saved-bird','url(/manu/stills/'+id+'-scene.webp)');el('image').alt='Perched '+b.name+' specimen';
  el('lesson').href='/manu/'+id+'/';el('source').href=b.source;
  toggle('detail',false);
  plate.dataset.started='';
  if(!viewer)return;
  plate.removeAttribute('data-ready');status('assembling '+b.name+'…');
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(ticket!==generation)return;
    try {
      viewer.select(id);plate.dataset.ready='';
      status('Drag to turn · pinch or use + to zoom');
    } catch(error) {console.warn('Manu specimen:',error);still();}
  }));
}
function still() {
  viewer=null;plate.removeAttribute('data-ready');plate.dataset.still='';
  el('stage').removeAttribute('tabindex');
  el('stage').setAttribute('aria-label',data[active].name+' specimen, still image.');
  status('Species notes and quiz below');
  for(const id of ['pause','light','detail','plus','minus','left','right','turn','reset','shared'])el(id).disabled=true;
}
for(const [index,tab] of tabs.entries()){
  tab.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();update(tab.dataset.bird);};
  tab.onkeydown=e=>{let next=index;if(e.key==='ArrowRight')next++;else if(e.key==='ArrowLeft')next--;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;e.preventDefault();update(tabs[(next+tabs.length)%tabs.length].dataset.bird,true);};
}
el('expand').onclick=()=>{const focused=plate.toggleAttribute('data-focus');toggle('expand',focused);const label=focused?'Show the panels':'Hide the panels';el('expand').setAttribute('aria-label',label);el('expand').title=label;measureFrame();};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&plate.hasAttribute('data-focus')){el('expand').click();el('expand').focus();}});
el('light').onclick=()=>{const dusk=plate.toggleAttribute('data-dusk');viewer?.dusk(dusk);toggle('light',dusk);const label=dusk?'Daylight':'Dusk light';el('light').setAttribute('aria-label',label);el('light').title=label;};
el('pause').onclick=()=>{paused=!paused;viewer?.pause(paused);toggle('pause',paused);const label=paused?'Resume bird movement':'Pause bird movement';el('pause').setAttribute('aria-label',label);el('pause').title=label;};
toggle('pause',paused);
el('shared').onchange=()=>{viewer?.scale(el('shared').checked);toggle('detail',false);};
el('detail').onclick=()=>toggle('detail',viewer?.detail()||false);
for(const [id,factor] of [['plus',1.35],['minus',1/1.35]])el(id).onclick=()=>viewer?.zoom(factor);
for(const [id,n] of [['left',-Math.PI/2],['right',Math.PI/2],['turn',Math.PI*2]])el(id).onclick=()=>viewer?.turn(n);
el('reset').onclick=()=>{viewer?.reset();toggle('detail',false);};
const initial=new URLSearchParams(location.search).get('bird');update(data[initial]?initial:'tui');
measureFrame();
async function start() {
  if(new URLSearchParams(location.search).get('renderer')==='still'||navigator.connection?.saveData){still();return;}
  try{
    const {openPlate}=await import(ATLAS_MODULE);
    viewer=await openPlate(el('stage').querySelector('canvas'),plate.querySelector('.scale-mark i'), value => toggle('detail',value), () => framing);
    viewer.pause(paused);update(active);measureFrame();
    Object.defineProperty(plate,'specimenState',{get:()=>viewer?.state});
    el('stage').querySelector('canvas').addEventListener('webglcontextlost',still,{once:true});
  }catch(error){console.warn('Manu renderer:',error);still();}
}
requestAnimationFrame(()=>requestAnimationFrame(start));

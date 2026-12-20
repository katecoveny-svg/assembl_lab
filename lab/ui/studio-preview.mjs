import {galleryBudget,galleryMessage} from './gallery-budget.mjs?v=1';
const canvas=document.querySelector('#scene'),surface=document.querySelector('#surface'),tools=document.querySelector('#tools'),hint=document.querySelector('#hint');
const scene=new URLSearchParams(location.search).get('scene');
const budget=galleryBudget({first:()=>galleryMessage('ready')});
function button(text,action,pressed){
 const b=document.createElement('button');b.type='button';b.textContent=text;if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));
 b.onclick=()=>action(b);tools.append(b);return b;
}
function choose(items,action){
 const s=document.createElement('select');s.setAttribute('aria-label',scene==='ridge'?'Viewpoint':'Native bird');
 for(const [key,name] of items){const o=new Option(name,key);s.add(o);}s.onchange=()=>action(s.value);tools.append(s);return s;
}
canvas.addEventListener('webglcontextlost',()=>galleryMessage('fallback'),{once:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape')galleryMessage('close');});
try{
 if(scene==='ridge'){
  const {createView}=await import('/showrooms/ridge/view.mjs?v=gallery3d1');
  const config={cladding:0,frame:0,sofa:0,floor:0,dusk:true,open:true,dim:88};
  const view=await createView(canvas,config,budget);
  let stop=1;const stops=['Exterior','Living room','Kitchen','Upper suite','The bay','Garden path'];
  const switcher=choose(stops.map((name,id)=>[id,name]),value=>{stop=+value;view.goto(stop,false);hint.textContent=stop?'Drag to look · Tap floor to walk · Pinch to zoom':'Drag to orbit · Pinch to zoom';});
  switcher.value='1';view.goto(1,false);hint.textContent='Drag to look · Tap floor to walk · Pinch to zoom';
  button('Day / sunset',b=>{config.dusk=!config.dusk;view.update('dusk');b.setAttribute('aria-pressed',String(!config.dusk));},false);
  button('Reset view',()=>view.goto(stop,false));
  button('−',()=>view.scale(1.12));button('+',()=>view.scale(.89));
  addEventListener('pagehide',()=>view.dispose(),{once:true});
 }else if(scene==='manu'){
  canvas.removeAttribute('tabindex');
  const detail=button('Head detail',()=>{});
  detail.id='plate-detail';
  const {openPlate}=await import('/manu/assets/atlas-BxISQk94.js?v=gallery3d1');
  const view=await openPlate(canvas,document.querySelector('#scale'),on=>detail.setAttribute('aria-pressed',String(on)),()=>({x:0,y:0,fill:.85}),budget);
  const species=[['miromiro','Miromiro'],['tui','Tūī'],['kereru','Kererū'],['piwakawaka','Pīwakawaka'],['tauhou','Tauhou'],['korimako','Korimako'],['hihi','Hihi'],['toutouwai','Toutouwai']];
  choose(species,id=>view.select(id));view.select('miromiro');
  detail.onclick=()=>detail.setAttribute('aria-pressed',String(view.detail()));
  let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;view.pause(paused);
  button(paused?'Play motion':'Pause motion',b=>{paused=!paused;view.pause(paused);b.textContent=paused?'Play motion':'Pause motion';});
  button('Reset view',()=>view.reset());button('−',()=>view.zoom(.85));button('+',()=>view.zoom(1.18));
 }else throw Error('Unknown studio');
}catch(error){console.error(error);galleryMessage('fallback');}

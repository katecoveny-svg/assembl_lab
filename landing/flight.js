import {makeWorld} from './world.js?v=3';
import {createExplainer,wireAbout} from './lidar-explainer.js';
const stage=document.querySelector('#flight'), canvas=stage.querySelector('canvas');
const Q=new URLSearchParams(location.search);
const embed=Q.get('embed')==='hero'||document.documentElement.classList.contains('embed');
const still=Q.has('still')?Number(Q.get('still')):null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,t)=>a+(b-a)*t;
const stops=[
  // progress, target x/y/z, range, bearing from south, elevation, field of view
  [0,-654,87,-665,1520,160,1.95,28],
  [.18,-748,93,-470,1010,138,16,40],
  [.32,-461,64,-150,1490,146,36,41],
  [.46,298,61,634,1150,198,53,39],
  [.69,430,83,970,595,208,38,37],
  [.82,401.5,80,1087.5,191,215,36,33],
  [.95,401.5,80,1087.5,66,242,22,30],
  [1,401.5,80,1087.5,54,227,28,32]
];
// Monotone cubic tangents in scroll space. Preserve every survey waypoint
// exactly, without changing direction abruptly or overshooting a stop.
const slopes=stops.map((row,i)=>row.map((v,j)=>{
  const before=stops[i-1],after=stops[i+1];
  const a=before&&(v-before[j])/(row[0]-before[0]);
  const b=after&&(after[j]-v)/(after[0]-row[0]);
  if(!before)return b;
  if(!after)return a;
  if(a*b<=0)return 0;
  const h0=row[0]-before[0],h1=after[0]-row[0];
  return 3*(h0+h1)/((h0+2*h1)/a+(2*h0+h1)/b);
}));
function waypoint(t){
  let i=0;
  while(i<stops.length-2&&stops[i+1][0]<t)i++;
  const a=stops[i],b=stops[i+1],h=b[0]-a[0],x=clamp((t-a[0])/h),y=1-x;
  return a.map((v,j)=>mix(v,b[j],smooth(x))+h*x*y*(y*slopes[i][j]-x*slopes[i+1][j]));
}
let target=0,p=-1,orbit=0,yaw=0,survey=false,world,explainer,last=0,dirty=true,drawn=false;
let elapsed=0;
const mobile=()=>innerWidth<760;
function pose(t,time){
  const [,X,Y,Z,dist,az,el,fov]=waypoint(t);
  const narrow=clamp((1.35-innerWidth/innerHeight)*1.35);
  const drift=reduced.matches||still!==null?0:Math.sin(time*.00016)*3.1;
  const bearing=az+drift+yaw;
  const A=bearing*Math.PI/180,E=el*Math.PI/180;
  const D=dist*(1+narrow*(.35-.19*smooth(t/.45)));
  const look=[X-85*narrow*(1-smooth(t/.26)),Y,Z];
  const cam=world.camera;
  cam.position.set(look[0]+D*Math.sin(A)*Math.cos(E),Y+D*Math.sin(E),Z+D*Math.cos(A)*Math.cos(E));
  cam.lookAt(...look);cam.fov=fov;cam.near=Math.max(.18,D*.006);cam.aspect=innerWidth/innerHeight;
  if(!embed&&!Q.has('poster')){
    const shift=mobile()?0:-innerWidth*.145;
    cam.setViewOffset(innerWidth,innerHeight,shift,mobile()?-innerHeight*.07:0,innerWidth,innerHeight);
  }
  cam.updateProjectionMatrix();
  return {look,bearing};
}
function resize(){
  if(!world)return;
  const dpr=Math.min(devicePixelRatio||1,mobile()?1.55:1.35,Math.sqrt(2300000/(innerWidth*innerHeight)));
  world.renderer.setPixelRatio(dpr);world.renderer.setSize(innerWidth,innerHeight,false);dirty=true;
}
function words(p,look){
  const q=s=>stage.querySelector('.fl__'+s);
  const tail=q('tail'),title=q('title'),read=q('readout'),cue=q('cue');
  if(tail){
    const a=smooth((p-.8)/.105);
    tail.style.opacity=a;tail.style.visibility=a>.01?'visible':'hidden';
    title.style.visibility=mobile()&&a>.1?'hidden':'visible';
  }
  if(cue)cue.style.opacity=1-smooth((p-.02)/.1);
  if(read){
    read.textContent='NZTM '+Math.round(1758000+look[0])+' E · '+Math.round(5920100-look[2])+' N · '+Math.round(world.camera.position.y)+' m NZVD2016';
    read.style.opacity=1-smooth((p-.56)/.13);
  }
}
function frame(time){
  if(stage.classList.contains("is-still"))return;
  if(still===null)requestAnimationFrame(frame);
  if(document.hidden&&still===null)return;
  if(!embed){
    const r=stage.getBoundingClientRect();
    document.documentElement.classList.toggle('past-flight',r.bottom<70);
    if(still===null&&(r.bottom<=0||r.top>=innerHeight)){last=0;return;}
    const travel=r.height-innerHeight;
    target=travel<8||reduced.matches?0:clamp(-r.top/travel);
  }
  if(still!==null)target=clamp(still);
  const dt=last ? Math.min((time-last)*.001,.16) : .016;
  const settled=p===target&&yaw===orbit;
  if(!dirty&&settled&&(reduced.matches||time-last<(mobile()?45:33)))return;
  last=time;
  if(!reduced.matches&&still===null)elapsed+=dt*1000;
  const snap=p<0||reduced.matches||still!==null;
  const follow=(a,b,s)=>snap||Math.abs(a-b)<.0003?b:mix(a,b,1-Math.exp(-s*dt));
  p=follow(p,target,4.2);yaw=follow(yaw,orbit,8);
  const {look}=pose(p,elapsed);
  stage.dataset.beat=p<.32?'harbour':p<.81?'domain':'tree';
  if(!embed){
    words(p,look);
  }
  world.camera.updateMatrixWorld();
  explainer.update(p,time,world.camera,innerWidth,innerHeight);
  world.draw(elapsed,p,look,survey,dirty||!settled);
  dirty=false;
  if(!drawn){
    drawn=true;stage.classList.add('is-live');stage.dataset.detail='loaded';
    if(embed&&parent!==window)parent.postMessage({type:'assembl-hero-ready'},'*');
    if(still!==null)window.stillReady=true;
  }
}
function fallback(e){
  console.warn('Flight still',e);
  stage.classList.add('is-still');stage.classList.remove('is-live');
  if(embed&&parent!==window)parent.postMessage({type:'assembl-hero-fallback'},'*');
}
async function init(){
  stage.classList.add('is-js');window.flightReady=true;
  document.documentElement.classList.add('js');
  if(!embed)wireAbout(stage);
  if(still!==null)document.documentElement.classList.add('is-stillshot');
  if(Q.has('poster'))document.documentElement.classList.add('is-poster');
  canvas.addEventListener('webglcontextlost',fallback,{once:true});
  world=await makeWorld(canvas,mobile());resize();
  explainer=createExplainer({scene:world.scene,meta:world.meta,E0:1758000,N0:5920100,stage,
    reduced:reduced.matches,still:still===null?null:99,embed:false,dpr:world.renderer.getPixelRatio()});
  addEventListener('resize',resize);
  reduced.addEventListener('change',()=>{dirty=true;});
  window.__flightStats=()=>({...world.stats,...world.renderer.info.render,progress:p,orbit:yaw,survey,webgl2:world.renderer.capabilities.isWebGL2});
  frame(performance.now());
}
if(embed)addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='assembl-hero-scroll')return;
  if(Number.isFinite(e.data.t))target=clamp(e.data.t);
  if(Number.isFinite(e.data.orbit))orbit=Math.max(-42,Math.min(42,e.data.orbit));
  survey=!!e.data.survey;dirty=true;
});
init().catch(fallback);

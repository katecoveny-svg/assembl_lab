import { dressSpecimen } from './specimen';
import { observe } from './perched';
// One specimen rig and one WebGL context for the entire guide.
import * as THREE from 'three';
import { createCanvasSeal } from '../engine/env/seal';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBird, type BirdHandle } from '../engine/bird';
import { NZ_SPECIES } from '../engine/nz/species';
import { MEASURED } from '../engine/nz/measured';
import { LM, STAGE } from '../engine/nz/shell';
import { createBranch, GRIP_X, loadBranch, perchFrames } from '../engine/env/branch';


/** Where the bird should sit on a full-bleed stage: a shift of its centre in CSS px (positive x moves it right,
 *  positive y moves it up), so the chrome over the scene (a panel, a dock) never covers it. */
export interface PlateFrame { x:number; y:number; fill?:number }

// Paint once, behind the transparent 3D canvas. Long-lens blur keeps the bird
// legible while the overlapping branches give scale to the space behind it.
function forestLight() {
  const sheet=document.createElement('canvas');
  sheet.width=1152;sheet.height=768;
  sheet.setAttribute('aria-hidden','true');
  Object.assign(sheet.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'cover',pointerEvents:'none',zIndex:'0'});
  const c=sheet.getContext('2d');
  if(!c)return sheet;
  let seed=471;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const glow=c.createRadialGradient(636,272,16,580,280,703);
  glow.addColorStop(0,'#f4e7bc');glow.addColorStop(.39,'#8ea28a');
  glow.addColorStop(.8,'#3e6253');glow.addColorStop(1,'#193933');
  c.fillStyle=glow;c.fillRect(0,0,1152,768);
  const layer=document.createElement('canvas');layer.width=1152;layer.height=768;
  const ctx=layer.getContext('2d');
  if(!ctx)return sheet;
  const leaves=['#223f38','#2f4936','#605f37','#7c8651','#8c995d','#254637'];
  for(let depth=0;depth<3;depth++){
    ctx.clearRect(0,0,1152,768);
    for(let i=0;i<16-depth*5;i++){
      const side=rand()<.5?-1:1;
      const x=576+side*(depth*116+rand()*450);
      const top=rand()*900-320;
      const reach=100+rand()*350;
      ctx.beginPath();ctx.moveTo(x,top+740);
      ctx.quadraticCurveTo(x+side*96,top+267,x-side*reach,top);
      ctx.lineWidth=10+rand()*38;ctx.strokeStyle='#342e20';ctx.stroke();
      for(let j=0;j<160;j++){
        const u=rand(),v=rand();
        ctx.fillStyle=leaves[Math.floor(rand()*leaves.length)];
        ctx.beginPath();
        ctx.ellipse(x-side*reach*u+v*140-70,top+(1-u)*230+120*(rand()-.5),16+rand()*38,6+rand()*13,rand()*3,0,Math.PI*2);
        ctx.fill();
      }
    }
    c.filter='blur('+[32,19,10][depth]+'px)';
    c.globalAlpha=[.48,.36,.32][depth]; c.drawImage(layer,0,0);
    c.filter='none';
    for(let i=0;i<46;i++){
      const x=1152*rand(),y=rand()**2*575,r=5+rand()**2*24;
      const hole=c.createRadialGradient(x,y,r*.58,x,y,r);
      hole.addColorStop(0,'#fffbde');hole.addColorStop(.54,'#fff6d8');hole.addColorStop(1,'rgba(252,254,225,0)');
      c.fillStyle=hole;c.globalAlpha=.025+rand()**3*.16;
      c.fillRect(x-r,y-r,2*r,2*r);
    }
  }
  // Out-of-focus fronds at the edges of the clearing. Draw once.
  // The pairs of pinnae follow a bending stem and taper at the tip.
  ctx.clearRect(0,0,1152,768);
  for(let k=0;k<15;k++){
    const side=k%2?1:-1, x=576-side*(340+rand()*310), y=rand()*795;
    const len=183+rand()*362, fall=rand()*292-73;
    ctx.save();ctx.translate(x,y);ctx.scale(side,1)
    ctx.rotate(.16+rand()*.5-.37)
    ctx.strokeStyle='#233d32';ctx.lineWidth=2.1
    ctx.beginPath();ctx.moveTo(0,0)
    ctx.quadraticCurveTo(.58*len,-160,len,fall);ctx.stroke()
    const shade=['#123b34','#325442','#628050','#224437','#79915f'][k%5]
    for(let j=0;j<43;j++){
      const f=j/43,u=len*f*(1.16-.16*f),v=fall*f*f-320*f*(1-f)
      ctx.save();ctx.translate(u,v);ctx.rotate(Math.atan2(2*fall*f-320+640*f,len*(1.16-.32*f)))
      ctx.fillStyle=shade
      for(const s of [-1,1]){
        const reach=(.11+.085*rand())*len*Math.sin((.12+.87*f)*Math.PI)**.69
        ctx.beginPath();ctx.moveTo(-3,0)
        ctx.quadraticCurveTo(2,reach*s*.62,reach*.46,reach*s)
        ctx.quadraticCurveTo(12,reach*s*.59,6,0);ctx.fill()
      }
      ctx.restore()
    }
    ctx.restore()
  }
  c.filter='blur(6px)';c.globalAlpha=.54;c.drawImage(layer,0,0);c.filter='none'
  c.globalAlpha=1;
  const floor=c.createLinearGradient(0,260,0,768);
  floor.addColorStop(0,'rgba(20,38,32,0)');floor.addColorStop(1,'rgba(7,26,24,.72)');
  c.fillStyle=floor;c.fillRect(0,0,1152,768);
  return sheet;
}

export async function openPlate(canvas: HTMLCanvasElement, scaleMark: HTMLElement, showDetail: (on:boolean)=>void, framing?: ()=>PlateFrame) {
  const stage = canvas.parentElement!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'low-power'});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.NeutralToneMapping;
  const msaa=!!renderer.getContext().getContextAttributes()?.antialias;
  const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,30);
  const env=new RoomEnvironment(), generator=new THREE.PMREMGenerator(renderer);
  const reflections=generator.fromScene(env,.04);scene.environment=reflections.texture;env.dispose();generator.dispose();
  const sky=new THREE.HemisphereLight(0xfff8eb,0x777467,1.18);
  const key=new THREE.DirectionalLight(0xfff1d5,1.65), rim=new THREE.DirectionalLight(0xdbe8ff,1);
  key.position.set(-2.5,3.6,3.2);rim.position.set(3,2,-3);
  key.castShadow=true;key.shadow.mapSize.setScalar(innerWidth<650?1024:2048);
  Object.assign(key.shadow.camera,{left:-1.6,right:1.6,bottom:-1.6,top:1.6,near:.2,far:12});
  key.shadow.bias=-.001;key.shadow.normalBias=.006;key.shadow.radius=2.2;scene.add(sky,key,rim,createCanvasSeal());
  const spin=new THREE.Group(), holder=new THREE.Group();spin.add(holder);scene.add(spin);
  const branch = (await loadBranch('/manu/models/perch.glb').catch(() => {
    const fallback=createBranch();
    // The generic twig already carries buds. Keep just its stem for the study.
    for(const o of fallback.group.children.slice(2)) fallback.group.remove(o);
    return fallback;
  })).group;
  // Keep the perch clear through the full orbit, including the reverse profile.
  const contact=perchFrames(branch);holder.add(branch);
  const target=new THREE.Vector3(), normalCentre=new THREE.Vector3(), head=new THREE.Vector3();
  const worldY=new THREE.Vector3(0,1,0), worldX=new THREE.Vector3(1,0,0), q=new THREE.Quaternion();
  const home=new THREE.Quaternion();
  // The bird faces +Z; seen from +Z, a positive yaw brings the bill to screen right.
  spin.quaternion.copy(home);
  let bird:BirdHandle|null=null, current='', zoom=1, magnification=1, shared=false, close=false, paused=false;
  let dusk=false, light=0, visible=true, frame=0, last=0, turn=0, vx=0, vy=0, resetTurn=false, baseSpan=2;
  let entrance=1, direction=1;
  let width=1,height=1; const pointers=new Map<number,THREE.Vector2>();
  let lastDistance=0;
  // Mount alongside the existing head detail toggle on every species page.
  const grip=document.createElement('button');
  grip.type='button';grip.className='chip-btn';grip.textContent='Inspect perch';
  document.getElementById('plate-detail')?.after(grip);
  const backdrop=forestLight(), forest=document.createElement('button'),preen=document.createElement('button');
  forest.type=preen.type='button';forest.className=preen.className='chip-btn';
  forest.textContent='Forest light';preen.textContent='Watch preening';
  grip.after(forest,preen);
  stage.after(backdrop);
  let canopy=true, lastLight=-1;
  forest.setAttribute('aria-pressed','true');
  forest.onclick=()=>{
    canopy=!canopy;backdrop.hidden=!canopy;forest.setAttribute('aria-pressed',String(canopy));wake();
  };
  const inspect=()=>{
    if(innerWidth<720&&stage.getBoundingClientRect().top < -44){
      stage.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'})
    }
  }
  preen.onclick=()=>{
    if(!bird || bird.preening || paused || reduced.matches)return;
    if(bird.preen()){inspect();resetZoom();wake();}
  };
  let tickBird:(dt:number)=>void=()=>{};
  let perch=false,focus=0,portrait=0;
  // In a paused study the camera and light colour can change without
  // moving any caster. Reuse the depth map until the pose or species changes.
  renderer.shadowMap.autoUpdate=false;
  const shadowRotation=spin.quaternion.clone(),shadowCentre=holder.position.clone();
  let shadowScale=0,shadowEntrance=0,shadowDirty=true;
  function gripMode(on:boolean){
    perch=on;grip.setAttribute('aria-pressed',String(on));
  }
  gripMode(false);
  grip.onclick=()=>{
    gripMode(!perch);close=false;showDetail(false);
    if(perch)inspect();zoom=perch?3.2:1;turn=vx=vy=0;wake();
  };
  const resetZoom=()=>{gripMode(false);zoom=1;close=false;showDetail(false);turn=0;vx=0;vy=0;resetTurn=true;};
  function rotate(y:number,x:number){spin.quaternion.premultiply(q.setFromAxisAngle(worldY,y)).premultiply(q.setFromAxisAngle(worldX,x));}
  function adjustZoom(factor:number){
    // Pinch, wheel and keys all keep the selected subject under the lens.
    zoom=THREE.MathUtils.clamp(zoom*factor,.55,close||perch?3.45:2.55);
    if(zoom<=1){close=false;gripMode(false);showDetail(false);}
    wake();
  }
  function measure(){
    width=Math.max(1,stage.clientWidth);height=Math.max(1,stage.clientHeight);
    // Keep small feathers resolved on phones while limiting retina buffers.
    const ratio=Math.min(devicePixelRatio||1,width<700?1.85:2,
      Math.sqrt((width<700?1250000:3050000)/(width*height)));
    renderer.setDrawingBufferSize(width,height,ratio);wake();
  }
  function wake(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(draw);}
  function draw(now:number){
    frame=0;if(!visible||document.hidden||!bird)return;
    const dt=Math.min(.05,(now-last)/1000||.016);last=now;
    const blend=reduced.matches?1:1-Math.exp(-dt*8);
    magnification=THREE.MathUtils.lerp(magnification,zoom,blend);
    light=THREE.MathUtils.lerp(light,+dusk,blend);renderer.toneMappingExposure=1.045-.095*light;
    scene.environmentIntensity=.78-.50*light;sky.intensity=.85-.43*light;rim.intensity=1+light*.85;
    key.color.setRGB(1,.91-light*.24,.75-light*.37);
    if(canopy){
      // Broad blue skylight behind a warmer, raking canopy opening. Let
      // the low sun fade with the woodland instead of bleaching white down.
      sky.color.setRGB(.81,.91,1.);sky.groundColor.setRGB(.147,.166,.107);
      sky.intensity*=.92;scene.environmentIntensity*=.74;
      key.intensity=1.73-.58*light;rim.intensity*=1.12-.32*light;
      rim.color.setRGB(1.-.53*light,.966-.27*light,.78+.22*light);
      if(Math.abs(lastLight-light)>.005){
        backdrop.style.filter='brightness('+(1-.6*light).toFixed(2)+') saturate('+(1-.56*light).toFixed(2)+')';
        lastLight=light;
      }
    } else {
      sky.color.setHex(0xfff8eb);sky.groundColor.setHex(0x777467);
      key.intensity=1.65;rim.color.setHex(0xdbe8ff);
    }
    if(bird.plumage){
      bird.plumage.uFlash.value=canopy ? .65:1;
      bird.plumage.uGlint.value=canopy ? .54:1;
    }
    const unavailable=paused||reduced.matches||bird.preening;
    if(preen.disabled!==unavailable){
      preen.disabled=unavailable;
      preen.title=paused?'Resume movement to watch preening':reduced.matches?'Unavailable with reduced motion':'';
    }
    if(resetTurn){spin.quaternion.slerp(home,blend);if(spin.quaternion.angleTo(home)<.001)resetTurn=false;}
    if(!pointers.size&&(turn||vx||vy)){
      const step=turn*blend;turn-=step;rotate(step+vx*dt,vy*dt);
      vx*=Math.exp(-dt*6);vy*=Math.exp(-dt*6);
      if(Math.abs(vx)+Math.abs(vy)<.002)vx=vy=0;
      if(Math.abs(turn)<1e-5)turn=0;
    }
    if(!paused&&!reduced.matches)tickBird(dt);
    entrance=Math.min(1,entrance+dt/.36);
    spin.position.x=direction*.18*(1-entrance)**3;
    const physical=shared?MEASURED[current].length/500/(STAGE[current]??1):1;
    spin.scale.setScalar(physical);holder.position.copy(normalCentre).multiplyScalar(-1);
    focus=THREE.MathUtils.lerp(focus,+perch,blend);
    if(Math.abs(focus-(+perch))<.002)focus=+perch;
    if(focus>.001){
      const ankle=bird.rig.ankle;
      head.copy(ankle.L).lerp(ankle.R,.5).add(bird.root.position);
      holder.position.lerp(head.negate(),focus);
    }
    portrait=THREE.MathUtils.lerp(portrait,+close,blend);
    if(Math.abs(portrait-(+close))<.002)portrait=+close;
    // Keep the eye in the clear part of the stage through a wheel or
    // pinch zoom. Rest space avoids chasing each breathing or gaze motion.
    const follow=THREE.MathUtils.smoothstep(magnification,1.04,2.55)*(1-focus)
    const bias=Math.max(.91*portrait,.8*follow)
    if(bias>0){
      head.copy(bird.rig.rest.head.worldPos).add(bird.root.position)
      holder.position.lerp(head.negate(),bias)
    }
    const f=framing?.()??{x:0,y:0,fill:1};
    const span=(shared?2.1:baseSpan)/magnification/(f.fill??1);
    const aspect=width/height,half=span/2/Math.min(1,aspect);camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
    // shift the frustum, not the bird: the specimen keeps its pose and scale, the stage just frames it off-centre
    const perPx=2*half/height,ox=f.x*perPx,oy=f.y*perPx;camera.left-=ox;camera.right-=ox;camera.top-=oy;camera.bottom-=oy;
    camera.position.set(0,0,6);camera.lookAt(target);camera.updateProjectionMatrix();
    const pixels=height/(2*half)*physical*LM*(STAGE[current]??1)*50/MEASURED[current].length;
    scaleMark.style.width=pixels+'px';
    const live=!paused&&!reduced.matches;
    if(live||shadowDirty||shadowScale!==physical||shadowEntrance!==spin.position.x||
       !shadowRotation.equals(spin.quaternion)||!shadowCentre.equals(holder.position)){
      renderer.shadowMap.needsUpdate=true;
      shadowRotation.copy(spin.quaternion);shadowCentre.copy(holder.position);
      shadowScale=physical;shadowEntrance=spin.position.x;shadowDirty=false;
    }
    renderer.render(scene,camera);
    const coasting=!pointers.size&&(Math.abs(turn)>1e-5||Math.abs(vx)+Math.abs(vy)>.002);
    if(portrait!==+close||Math.abs(focus-(+perch))>.002||entrance<1||live||resetTurn||coasting||Math.abs(zoom-magnification)>.001||Math.abs(light-(+dusk))>.002)wake();
  }
  function select(id:string) {
    if(!NZ_SPECIES[id])throw Error('Unknown bird');
    if(bird){holder.remove(bird.root);bird.dispose();}
    const order=Object.keys(NZ_SPECIES);
    direction=Math.sign(order.indexOf(id)-order.indexOf(current));
    entrance=current&&id!==current&&!reduced.matches?0:1;
    home.setFromEuler(new THREE.Euler(.04,id==='piwakawaka' ? 1.04 : 1.12,0,'YXZ'));
    current=id;const species=NZ_SPECIES[id];
    bird=createBird({species:{...species,plumage:{...species.plumage,density:width < 650 ? .94 : 1,fuzzLayers:species.plumage?.fuzzLayers ?? (width<650?2:4)}}});
    if(width<650)bird.feathers.contour.castShadow=false;
    bird.root.position.x=GRIP_X;bird.layer<any>('hop').home=GRIP_X;bird.setPerch(contact,[GRIP_X,GRIP_X]);
    tickBird=observe(bird,id);holder.add(bird.root);bird.update(0);
    dressSpecimen(bird,branch,contact,msaa);
    const box=new THREE.Box3(),pt=new THREE.Vector3();
    bird.root.updateMatrixWorld(true);

    // Sample in holder space even when the visitor switches from a rotated or zoomed view.
    const localInv=holder.matrixWorld.clone().invert();
    // AABB must be sampled before external presentation transforms.
    box.makeEmpty();bird.root.traverse(o=>{const m=o as THREE.SkinnedMesh;if(!m.isSkinnedMesh)return;const mx=localInv.clone().multiply(m.matrixWorld);
      const pos=m.geometry.getAttribute('position');for(let i=0;i<pos.count;i+=19)box.expandByPoint(m.getVertexPosition(i,pt).applyMatrix4(mx));
    });
    box.getCenter(normalCentre);const size=box.getSize(pt);baseSpan=Math.max(size.z,size.y,size.x)*1.42;
    shadowDirty=true;focus=portrait=0;resetZoom();spin.quaternion.copy(home);magnification=1;resetTurn=false;if(frame)cancelAnimationFrame(frame);frame=0;draw(performance.now());
  }
  stage.onpointerdown=e=>{if(e.button!==0)return;resetTurn=false;turn=vx=vy=0;pointers.set(e.pointerId,new THREE.Vector2(e.clientX,e.clientY));stage.setPointerCapture(e.pointerId);lastDistance=0;};
  stage.onpointermove=e=>{const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.set(e.clientX,e.clientY);
    if(pointers.size===2){const [a,b]=[...pointers.values()],d=a.distanceTo(b);if(lastDistance>0)adjustZoom(d/lastDistance);lastDistance=d;}
    else{const k=Math.PI/Math.max(240,Math.min(width,height)*.72);rotate(dx*k,dy*k);vx=reduced.matches?0:THREE.MathUtils.clamp(dx*k*13,-1.8,1.8);vy=reduced.matches?0:THREE.MathUtils.clamp(dy*k*13,-1.8,1.8);}
    wake();
  };
  const release=(e:PointerEvent)=>{pointers.delete(e.pointerId);lastDistance=0;wake();};stage.onpointerup=stage.onpointercancel=release;
  stage.addEventListener('wheel',e=>{e.preventDefault();adjustZoom(Math.exp(-e.deltaY*(e.ctrlKey ? .009 : .0017)));},{passive:false});
  stage.ondblclick=()=>{resetZoom();wake();};stage.onkeydown=e=>{let yes=true;switch(e.key){
    case 'ArrowLeft':rotate(-.18,0);break;case 'ArrowRight':rotate(.18,0);break;case 'ArrowUp':rotate(0,-.18);break;case 'ArrowDown':rotate(0,.18);break;
    case '+':case '=':adjustZoom(1.25);break;case '-':adjustZoom(.8);break;case '0':resetZoom();break;default:yes=false;
  }if(yes){e.preventDefault();wake();}};
  new ResizeObserver(measure).observe(stage);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)wake();}).observe(stage);
  document.addEventListener('visibilitychange',wake);reduced.addEventListener('change',wake);measure();
  return {select,zoom:adjustZoom,turn(n:number){if(reduced.matches)rotate(n,0);else turn+=n;wake();},reset(){resetZoom();wake();},
    detail(){gripMode(false);close=!close;if(close)inspect();zoom=close?2.85:1;turn=vx=vy=0;wake();return close;},scale(on:boolean){shared=on;resetZoom();wake();},
    dusk(on:boolean){dusk=on;wake();},pause(on:boolean){paused=on;wake();},refresh(){wake();},get state(){return {bird:current,perch,zoom,shared,close,dusk,paused,canopy,preening:bird?.preening??false,rotation:spin.quaternion.toArray(),width,height,scale:spin.scale.x,draws:renderer.info.render.calls};}};
}

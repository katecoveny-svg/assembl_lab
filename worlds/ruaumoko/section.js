import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { position, endpoint, width as W, length as L, base as B, km, eventsForBlock } from './geo.mjs?v=macron1';

const $ = id=>document.getElementById(id);
let canvas=$('c');
const root=new URL('.',import.meta.url);
const embedded=new URLSearchParams(location.search).get('embed')==='hero';
document.documentElement.classList.toggle('embed',embedded);
// In the calm frame the block of land stands on pale paper, cut out of sea-green glass. Elsewhere it keeps its night.
const pale=document.documentElement.classList.contains('quiet');
const hues=['#ff994e','#5ae6ed','#ca98ff'];
const hue=q=>hues[q.depth<40?0:q.depth<150?1:2];
const format=new Intl.DateTimeFormat('en-NZ',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Pacific/Auckland'});
const stamp=t=>format.format(new Date(t))+' NZ';
const scene=new T.Scene(),camera=new T.OrthographicCamera(-10,10,8,-8,.1,170);
let renderer,controls,dirty=true,profile=false,events=[],active=0,scale=1;
let stretch=1, mapView=false, elevation, fallback=false, map2D, flat;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let flight=null,projectedFace=null,profileMix=0;
const clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value));
function surfaceY(x,z) {
  if(!elevation) return 0;
  const u=clamp((x/W+.5)*352,0,352),v=clamp((z/L+.5)*152,0,152);
  const i=Math.min(351,Math.floor(u)),j=Math.min(151,Math.floor(v));
  const a=u-i,b=v-j,k=j*353+i,h=elevation;
  // Same triangle split as PlaneGeometry.
  return (a+b<=1 ? h[k]*(1-a-b)+h[k+1]*a+h[k+353]*b :
    h[k+354]*(a+b-1)+h[k+1]*(1-b)+h[k+353]*(1-a))/10000;
}
function pointY(q){
  const y=surfaceY(q.x,q.z)+.012;
  return y+(q.y-y)*profileMix;
}
let attempted=-Infinity,lastCheck=null, saved=false,failed=false,loading=false;
let toastTimer;
function say(message){$('toast').textContent=message; clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',3200)}
let frameId=0;
function paint(){
  dirty=true;
  if(!frameId&&!document.hidden)frameId=requestAnimationFrame(frame);
}
const vector=(x,y,z)=>new T.Vector3(x,y,z);
const earth=new T.Group(), slices=new T.Group(), dots=new T.Group();
scene.add(earth,slices,dots);
const drawLine=(parent,pts,color,opacity,overlay=false)=>{
  const g=new T.BufferGeometry().setFromPoints(pts);
  const l=new T.Line(g,new T.LineBasicMaterial({color,transparent:true,opacity,depthTest:!overlay,depthWrite:false}));
  l.renderOrder=overlay?4:1;parent.add(l);return l;
};
// Sky visibility from the same height grid used for the pickable mesh.
// Measure the steepest horizon per spoke. Skip out-of-grid samples, so no
// dark wall is invented along the crop. Baked once, including on mobile.
function reliefLight(grid) {
  const rgb=new Uint8Array(grid.length*3);
  const rays=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
  const scales=[1,2,4,8,15];
  for(let i=0;i<grid.length;i++){
    const x=i%353,z=Math.floor(i/353);
    let occluded=0,west=0;
    for(const [dx,dz] of rays){
      let horizon=0;
      for(const step of scales){
        const u=x+step*dx,v=z+step*dz;
        if(u<0||u>352||v<0||v>152)break;
        horizon=Math.max(horizon,(grid[u+353*v]-grid[i])/step);
      }
      // Cell pitch is .05 scene units. Account for diagonals.
      const rise=horizon/(dx&&dz?707.107:500);
      const cover=rise/Math.sqrt(1+rise*rise);
      occluded+=cover;
      if(dx===-1&&dz<=0)west+=cover*(dz===0?.55:.45);
    }
    const k=occluded/8;
    // Blend the west and north-west horizons towards the key at (-10,6,-4).
    // Leave the sky fill cool and keep the survey geometry unmodified.
    const shade=clamp((west-.275)/.41,0,1);
    const shadeMix=shade*shade*(3-2*shade);
    rgb[3*i]=Math.round(255*(1-.76*k)*(1-.28*shadeMix));
    rgb[3*i+1]=Math.round(255*(1-.68*k)*(1-.215*shadeMix));
    rgb[3*i+2]=Math.round(255*(1-.53*k)*(1-.128*shadeMix));
  }
  return new T.BufferAttribute(rgb,3,true);
}
// Soft studio contact shadow for the tilted relief only.
const contact=new T.Mesh(new T.PlaneGeometry(W+4,L+4).rotateX(-Math.PI/2),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{extent:{value:new T.Vector2(W/2,L/2)}},
  vertexShader:`varying vec2 p; void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p; uniform vec2 extent; void main(){
    float d=length(max(abs(p-vec2(.13,.12))-extent,vec2(0.)));
    gl_FragColor=vec4(.003,.008,.015,${pale?'.40':'.72'}*exp(-d*2.5)*(1.-smoothstep(1.35,1.8,d)));
  }`
}));
contact.position.y=-B-.025;
async function loadEarth(){
  const loader=new T.TextureLoader();
  const [surface,raw]=await Promise.all([
    loader.loadAsync(new URL('relief.webp',root).href),
    fetch(new URL('height.bin',root)).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})]);
  if(raw.byteLength!==353*153*2)throw Error('Incomplete relief');
  const h=elevation=new Int16Array(raw);
  surface.colorSpace=T.SRGBColorSpace; surface.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const geo=new T.PlaneGeometry(W,L,352,152).rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++) pos.setY(i,h[i]/10000);
  geo.computeVertexNormals();
  geo.setAttribute('color',reliefLight(h));
  earth.add(new T.Mesh(geo,new T.MeshStandardMaterial({map:surface,roughness:1,vertexColors:true})),contact);
  // Etched horizontal graduations are computed from depth, not invented geological layers.
  const stone=new T.ShaderMaterial({side:T.DoubleSide,
    vertexShader:`
      varying vec3 p;
      varying vec2 u;
      void main(){p=position;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec3 p;
      varying vec2 u;
      float rule(float v){
        float edge=abs(fract(v+.5)-.5)/max(.00001,fwidth(v));
        return 1.-smoothstep(.08,.9,edge);
      }
      void main(){
        float depth=max(0.,-p.y*111.);
        float f=depth/650.;
        float along=p.x+p.z;
        float x=abs(2.*u.x-1.);
        vec3 c=mix(vec3(.094,.255,.3),vec3(.046,.090,.123),smoothstep(.0,.58,f));
        c=mix(c,vec3(.045,.081,.144),pow(f,3.5));
        c+=vec3(.16,.25,.28)*exp(-f*45.);
        // Soft strip light along the outer corners and the rim of the cut.
        float corner=exp(-min(u.x,1.-u.x)*240.);
        float lip=exp(-(1.-u.y)*110.);
        c*=.89+.21*x-.16*step(8.79,abs(p.x))-.14*exp(-u.y*28.);
        c+=vec3(.085,.104,.098)*(corner*(.34+.66*u.x)+lip);
        c+=vec3(.44,.64,.66)*(.21*rule(depth/100.)+.027*rule(depth/20.)+
          .046*rule(along*1.11)+.17*rule(u.x)+.17*rule(u.y));
        ${pale?'c=mix(vec3(.30,.56,.585),vec3(.075,.215,.275),pow(f,.62))*(.93+.12*x)+.16*(c-vec3(.05,.1,.13))+vec3(.5,.66,.66)*(.20*rule(depth/100.)+.10*exp(-(1.-u.y)*70.));':''}
        c+=.012*(fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)-.5);
        gl_FragColor=vec4(c,1.);
      }
    `
  });
  // Stitch the rim to the terrain, not to an arbitrary zero-height plane.
  for(const [n,idx] of [[352,i=>152*353+i],[352,i=>352-i],[152,i=>353*i],[152,i=>(152-i)*353+352]]){
    const strip=new T.PlaneGeometry(1,1,n,1);
    const vertices=strip.attributes.position,edge=[];
    for(let i=0;i<=n;i++){
      const p=vector().fromBufferAttribute(pos,idx(i));
      vertices.setXYZ(i,p.x,p.y,p.z);
      vertices.setXYZ(n+1+i,p.x,-B,p.z);edge.push(p);
    }
    earth.add(new T.Mesh(strip,stone));
    drawLine(earth,edge,0x8ebfbd,.32);
  }
  const floor=new T.Mesh(new T.PlaneGeometry(W,L).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:0x291924}));
  floor.position.y=-B;earth.add(floor);
  const light=new T.DirectionalLight(0xffedd4,2.65);light.position.set(-10,6,-4);
  const rim=new T.DirectionalLight(0xc1e4ff,.8);rim.position.set(3,2,-9);
  scene.add(new T.HemisphereLight(0xf2fbff,0x5e7789,1.42),light,rim);
  for(const depth of [0,100,200,300,400,500,600]){
    drawLine(slices,[vector(-W/2-.095,-depth/km,L/2+.01), vector(-W/2,-depth/km,L/2+.01)],0xefffff,.54);
    const span=document.createElement('span');span.textContent=depth+' km';$('guide').append(span);
  }
  paint();
}
function texture(draw){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');draw(ctx);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}
scene.background=texture(ctx=>{
  const g=ctx.createRadialGradient(60,42,1,63,50,88);
  for(const [at,c] of pale?[[0,'#fffdfb'],[.55,'#f6efeb'],[1,'#e3d6d3']]:[[0,'#264859'],[.57,'#102638'],[1,'#06111e']])g.addColorStop(at,c);
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
});
const glow=texture(ctx=>{
  const g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [r,c] of [[0,'#ffffff'],[.20,'#ffffff'],[.30,'#fffffffa'],[.31,'#080f14f6'],[.39,'#080f14da'],[.40,'#ffffff54'],[.76,'#ffffff14'],[1,'#ffffff00']])g.addColorStop(r,c);
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
});
const mats=new Map(hues.map(color=>[color,new T.SpriteMaterial({map:glow,color,transparent:true,depthWrite:false,depthTest:false})]));
const marker=drawLine(scene,[vector(),vector(),vector()],0xfbf9e9,.83,true);marker.visible=false;
marker.frustumCulled=false;
const faceMaterial=new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,
  uniforms:{ratio:{value:1},selected:{value:-1}},
  vertexShader:`
    attribute vec3 tint;
    attribute float radius;
    attribute float idx;
    uniform float ratio;
    uniform float selected;
    varying vec3 c;
    varying float chosen;
    void main(){
      c=tint;chosen=float(abs(idx-selected)<.5);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=(radius+chosen*6.)*ratio;
    }`,
  fragmentShader:`
    varying vec3 c;
    varying float chosen;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      float alpha=(1.-smoothstep(.35,.63,r))*.82 + .22*(1.-r);
      if(chosen>.5 && r>.62){alpha+=smoothstep(.62,.69,r)*(1.-smoothstep(.79,.97,r));}
      gl_FragColor=vec4(mix(c,vec3(1.),chosen*step(.62,r)),alpha);
      #include <colorspace_fragment>
    }`
});
const facePlot=new T.Points(new T.BufferGeometry(),faceMaterial);
facePlot.renderOrder=6;facePlot.frustumCulled=false;facePlot.visible=false;scene.add(facePlot);
function indexFace(){
  const values=[],colors=[],sizes=[],indices=[];
  events.forEach((q,i)=>{
    values.push(q.x,q.y,0);
    colors.push(...new T.Color(hue(q)).toArray());
    sizes.push(6+Math.max(0,q.mag-1.6)*2.35);indices.push(i);
  });
  const g=new T.BufferGeometry();
  for(const [name,data,size] of [['position',values,3],['tint',colors,3],['radius',sizes,1],['idx',indices,1]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  facePlot.geometry.dispose();facePlot.geometry=g;
}
function sideProjection(){
  const from=camera.position.clone().sub(controls.target);
  const depth=from.z/Math.hypot(from.z,from.x);
  if(profile||mapView||flight||Math.abs(depth)<.6||
    scale*camera.zoom*B*Math.sqrt(Math.max(0,1-(from.y/from.length())**2))<75)return null;
  return Math.sign(depth)*(L/2+.01);
}
function project(x,y,z){
  if(fallback){
    if(!flat)return [-100,-100];
    return flat.portrait?[flat.x+z*flat.unit,flat.y-x*flat.unit]:[flat.x+x*flat.unit,flat.y+z*flat.unit];
  }
  const p=vector(x,y,z).project(camera);
  return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2];
}
function fit(){
  const small=innerWidth<780;
  const landscape=innerHeight<=480&&innerWidth>=660;
  const head=embedded?0:Math.max(document.querySelector('.intro').getBoundingClientRect().bottom,document.querySelector('.views').getBoundingClientRect().bottom);
  const bottom=embedded?innerHeight:document.querySelector('.dashboard').getBoundingClientRect().top;
  const corners=[];
  for(const x of [-W/2,W/2])for(const y of [-B,.68])for(const z of [-L/2,L/2])corners.push(vector(x,y,z));
  camera.zoom=1;camera.updateMatrixWorld();
  const rect=new T.Box3().setFromPoints(corners.map(p=>p.applyMatrix4(camera.matrixWorldInverse)));
  const avail=Math.max(100,bottom-head);
  stretch=profile&&innerWidth/innerHeight<.8 ? clamp((avail-54)*W/((innerWidth-85)*(B+.7)),1,3.1) : 1;
  $('profile-key').hidden=!profile;
  $('profile-key').textContent='SW → NE   /   DEPTH × '+stretch.toFixed(1);
  $('profile-key').style.top=(head+14)+'px';
  const padX=profile?88:small?28:95;
  const padY=landscape?12:profile?48:small?20:25;
  const factor=Math.min((innerWidth-padX)/(rect.max.x-rect.min.x),(avail-padY)/((rect.max.y-rect.min.y)*stretch));
  scale=Math.max(1,factor);
  const cx=(rect.max.x+rect.min.x)/2-(profile?18:0)/scale;
  const cy=(rect.max.y+rect.min.y)/2+((head+bottom-innerHeight)/2)/(scale*stretch);
  camera.left=cx-innerWidth/(2*scale);camera.right=cx+innerWidth/(2*scale);
  camera.top=cy+innerHeight/(2*scale*stretch);camera.bottom=cy-innerHeight/(2*scale*stretch);
  camera.updateProjectionMatrix();
  paint();
}
function reset(glide=false){
  if(!controls)return;
  const was=camera.position.clone().sub(controls.target);
  const narrow=innerWidth/innerHeight<.8;
  controls.target.set(0,-B/2,0);
  const next=profile ? vector(0,0,36) : mapView ? (narrow?vector(-.004,36,.0000001):vector(0,36,.004))
    : narrow ? vector(-20,53,3.7):vector(2.8,40,27);
  flight=glide&&!reduce.matches ? {start:performance.now(),mix:profileMix,a:new T.Spherical().setFromVector3(was),b:new T.Spherical().setFromVector3(next)}:null;
  controls.enableRotate=!profile&&!mapView;
  controls.enablePan=!profile;
  controls.enableZoom=!profile;
  if(!flight){profileMix=profile?1:0;camera.position.copy(controls.target).add(next);controls.update();fit()}
  slices.visible=profile;$('guide').hidden=!profile;
  for(const [id,on] of [['relief',!profile&&!mapView],['section',profile],['map',mapView]]) $(id).setAttribute('aria-pressed',String(on));
  $('hint').textContent=profile?'SW → NE  ·  Projected depth':mapView?'Pinch or scroll to zoom · Tap a quake':'Drag to rotate · Tap a quake';
  paint();
}
function advance(){
  const {start,a,b}=flight;
  const f=clamp((performance.now()-start)/620,0,1),t=f*f*(3-2*f);
  profileMix=flight.mix+((profile?1:0)-flight.mix)*t;
  const delta=b.theta-a.theta, turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  camera.position.setFromSphericalCoords(36,a.phi+(b.phi-a.phi)*t,a.theta+turn*t).add(controls.target);
  controls.update();fit();
  if(f===1)flight=null;
}
// Reference cities use the terrain projection. Labels yield to selected
// earthquakes, other markers and the edge of the viewport as the view turns.
const places=[
  ['Auckland',174.76,-36.85],['Wellington',174.78,-41.29],
  ['Christchurch',172.63,-43.53],['Dunedin',170.50,-45.87],
  ['Whangārei',174.32,-35.72],['Gisborne',178.02,-38.67],
  ['Queenstown',168.66,-45.03]
].map(([name,lon,lat])=>{
  const label=document.createElement('span'),pin=document.createElement('i');
  label.textContent=name;
  $('cities').append(pin,label);
  return {label,pin,point:position(lon,lat)};
});
function landmarks(top,bottom){
  const hide=embedded||profile||!!flight||innerHeight<470;
  $('cities').hidden=hide;
  const bar=$('scale');
  bar.hidden=hide||!mapView;
  if(hide)return;
  if(mapView){
    const ratio=(fallback?flat.unit:scale*camera.zoom)/km;
    const distance=[500,200,100,50,25,10,5,1].find(n=>n*ratio<=Math.min(innerWidth*.21,126))||1;
    bar.style.width=distance*ratio+'px';bar.style.top=top+10+'px';
    bar.textContent='≈ '+distance+' km';
  }
  const occupied=events.map(q=>project(q.x,pointY(q),q.z)).map(([x,y],i)=>
    i===active?[x-61,y-56,x+61,y+53]:[x-6,y-6,x+6,y+6]);
  occupied.push([innerWidth-100,top,innerWidth,top+86]);
  if(mapView)occupied.push([0,top,innerWidth*.25+30,top+38]);
  for(const {point:[x,z],pin,label} of places){
    const [u,v]=project(x,surfaceY(x,z)+.012,z);
    pin.hidden=label.hidden=true;
    if(u<8||v<top+8||u>innerWidth-8||v>bottom-8)continue;
    const width=label.textContent.length*6.6+12;
    for(const [a,b] of [[u+7,v-9],[u-width-7,v-9],[u-width/2,v-26],[u-width/2,v+7]]){
      if(a<8||b<top+4||a+width>innerWidth-8||b+20>bottom)continue;
      if(occupied.some(([l,t,r,d])=>a<r&&a+width>l&&b<d&&b+20>t))continue;
      occupied.push([a-4,b-4,a+width+4,b+22]);
      label.style.transform='translate('+a+'px,'+b+'px)';
      pin.style.transform='translate('+(u-2.5)+'px,'+(v-2.5)+'px)';
      pin.hidden=label.hidden=false;
      break;
    }
  }
}

function annotate(){
  const top=Math.max(document.querySelector('.intro').getBoundingClientRect().bottom,document.querySelector('.views').getBoundingClientRect().bottom);
  const bottom=document.querySelector('.dashboard').getBoundingClientRect().top;
  landmarks(top,bottom);
  $('bearing').style.top=top+30+'px';
  const q=events[active];
  const bearing=$('bearing');bearing.hidden=profile||!!flight||embedded||innerHeight<500;
  if(!bearing.hidden){
    const [x,y]=project(0,0,0),[nx,ny]=project(.807,0,-.59);
    bearing.style.transform='rotate('+Math.atan2(nx-x,y-ny)+'rad)';
  }
  $('readout').hidden=true;$('ring').hidden=!q||!!flight;
  if(!q||flight)return;
  const [x,y]=project(q.x,pointY(q),q.z);
  const visible=y>top&&y<bottom&&x>0&&x<innerWidth;
  $('ring').hidden=!visible;
  if(!visible)return;
  $('ring').style.transform='translate('+(x-15)+'px,'+(y-15)+'px)';
  const above=y-50>top;
  $('readout').hidden=false;
  $('readout').textContent='M'+q.mag.toFixed(1)+'  /  '+Math.round(q.depth)+' km';
  $('readout').style.transform='translate('+clamp(x-55,8,innerWidth-118)+'px,'+(above?y-48:y+22)+'px)';
}
function draw(){
  if(fallback)return drawFlat();
  contact.visible=!profile&&!mapView;
  if(!renderer)return;
  if(flight)advance();
  camera.updateMatrixWorld();
  projectedFace=sideProjection();
  facePlot.visible=projectedFace!==null&&!!events.length;
  if(facePlot.visible){
    facePlot.position.z=projectedFace;
    faceMaterial.uniforms.selected.value=active;
    faceMaterial.uniforms.ratio.value=renderer.getPixelRatio();
  }
  const face=projectedFace??L/2;
  $('guide').hidden=!!flight||(!profile&&projectedFace===null);
  if(!$('guide').hidden)Array.from($('guide').children).forEach((el,i)=>{
    const [x,y]=project(-Math.sign(face)*W/2,-100*i/km,face);
    el.style.transform='translate('+(x-9)+'px,'+y+'px) translate(-100%,-50%)';
    el.hidden=(!profile&&i%2===1)||x<58||(scale*stretch*camera.zoom*100/km<16&&i%2===1);
  });
  const unit=scale*camera.zoom;
  dots.children.forEach((object,i)=>{
    const q=events[i],r=(5+Math.max(0,q.mag-1.6)*2.6)*(i===active?1.4:1)*(innerWidth<500?.77:1);
    object.position.y=pointY(q);
    object.scale.set(3.5*r/unit,3.5*r/(unit*stretch),1);object.renderOrder=i===active?10:7;
  });
  const q=events[active];
  marker.visible=!!q&&(profile||facePlot.visible)&&!flight;
  if(marker.visible){
    const line=marker.geometry.attributes.position;
    line.setXYZ(0,q.x,q.y,face);
    line.setXYZ(1,q.x,0,face);
    line.setXYZ(2,q.x,profile?0:pointY(q),q.z);
    line.needsUpdate=true;
  }
  annotate();
  renderer.render(scene,camera);dirty=!!flight;
}
function drawFlat(){
  const w=innerWidth,h=innerHeight,ctx=canvas.getContext('2d'),portrait=w/h<.8;
  const top=Math.max(document.querySelector('.intro').getBoundingClientRect().bottom,document.querySelector('.views').getBoundingClientRect().bottom);
  const bottom=document.querySelector('.dashboard').getBoundingClientRect().top;
  const unit=Math.min((w-44)/(portrait?L:W),(bottom-top-32)/(portrait?W:L));
  flat={unit,portrait,x:w/2,y:(top+bottom)/2};
  const bg=ctx.createRadialGradient(flat.x,flat.y,0,flat.x,flat.y,Math.max(w,h)*.75);
  bg.addColorStop(0,pale?'#fffdfb':'#233d46');bg.addColorStop(1,pale?'#e3d6d3':'#06111e');
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  if(map2D?.naturalWidth){
    ctx.save();ctx.translate(flat.x,flat.y);if(portrait)ctx.rotate(-Math.PI/2);
    ctx.shadowBlur=22;ctx.shadowColor='rgba(0,5,9,.75)';ctx.shadowOffsetY=8;
    ctx.drawImage(map2D,-W*unit/2,-L*unit/2,W*unit,L*unit);ctx.restore();
    const dot=(q,i)=>{
      const [x,y]=project(q.x,0,q.z);ctx.beginPath();ctx.arc(x,y,Math.max(2.4,q.mag*1.2)+(i===active?1:0),0,2*Math.PI);
      ctx.fillStyle=hue(q);ctx.fill();ctx.strokeStyle='#07181e';ctx.lineWidth=1;ctx.stroke();
    };
    events.forEach(dot);if(events[active])dot(events[active],active);
    annotate();
  }
  dirty=false;
}
function initFlat(){
  fallback=true;mapView=true;profile=false;flight=null;
  const old=canvas;canvas=old.cloneNode(false);old.replaceWith(canvas);
  canvas.setAttribute('aria-label','2D shaded relief. Tap to select an earthquake or browse events below.');
  document.documentElement.classList.add('flat');
  $('no3d').hidden=false;
  $('hint').textContent='Tap a quake · Open its GeoNet record below';
  for(const id of ['section','relief','reset','map'])$(id).disabled=true;
  $('map').setAttribute('aria-pressed','true');$('relief').setAttribute('aria-pressed','false');
  function resize(){
    const dpr=Math.min(devicePixelRatio,2);
    canvas.width=innerWidth*dpr;canvas.height=innerHeight*dpr;
    canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px';
    canvas.getContext('2d').setTransform(dpr,0,0,dpr,0,0);paint();
  }
  map2D=new Image();map2D.onload=paint;
  map2D.onerror=()=>{$('no3d').textContent='Map unavailable · Browse events below'};
  map2D.src=new URL('relief.webp',root).href;
  addEventListener('resize',resize);resize();pick();
}
function pick(){
  let start;
  // A second finger cancels both taps until the next primary contact.
  canvas.onpointerdown=e=>{start=e.isPrimary?[e.clientX,e.clientY,e.pointerId]:null};
  canvas.onpointercancel=()=>{start=null};
  canvas.onpointerup=e=>{
    const down=start;start=null;
    if(!down||down[2]!==e.pointerId||flight||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;
    let best=20,index=-1;
    const tryHit=(i,[x,y])=>{
      const distance=Math.hypot(x-e.clientX,y-e.clientY);
      if(distance<best){best=distance;index=i}
    };
    events.forEach((q,i)=>{
      tryHit(i,project(q.x,pointY(q),q.z));
      if(projectedFace!==null)tryHit(i,project(q.x,q.y,projectedFace));
    });
    if(index>=0)choose(index);
  };
}
let recorder=null;
function frame(){
  frameId=0;
  if(!document.hidden && (dirty||recorder)){draw();document.documentElement.classList.add('drawn')}
  if((dirty||recorder)&&!frameId&&!document.hidden)frameId=requestAnimationFrame(frame);
}
function init(){
  renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});

  controls=new OrbitControls(camera,canvas);
  controls.zoomToCursor=true;
  controls.minZoom=.58;controls.maxZoom=5;controls.maxPolarAngle=Math.PI/2;
  controls.addEventListener('change',paint);
  let width=0;
  const resize=()=>{
    // Avoid double allocation on resize, and keep the user's focal point
    // when the browser toolbar hides or shows while inspecting the relief.
    // The screen's own ratio up to two: it only draws when something has changed.
    const dpr=Math.min(devicePixelRatio||1,2,
      Math.sqrt((innerWidth<780?1550000:5300000)/(innerWidth*innerHeight)));
    renderer.setDrawingBufferSize(innerWidth,innerHeight,dpr);
    canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px';
    if(width===innerWidth&&!profile&&!flight&&camera.zoom!==1){
      const zoom=camera.zoom;
      fit();camera.zoom=zoom;camera.updateProjectionMatrix();paint();
    }else reset();
    width=innerWidth;
  };
  addEventListener('resize',resize); resize();
  $('section').onclick=()=>{profile=true;mapView=false;reset(true)};
  $('relief').onclick=()=>{profile=mapView=false;reset(true)};
  $('map').onclick=()=>{mapView=true;profile=false;reset(true)};
  $('reset').onclick=()=>reset();
  pick();
  loadEarth().catch(()=>{removeEventListener('resize',resize);controls.dispose();renderer.dispose();initFlat()});
  // Preserve motion only for the explicit, non-interactive embed. Never rotate a user's reading view.
  if(embedded){
    let onScreen=false,manual=false;
    new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting}).observe(canvas);
    controls.addEventListener('start',()=>{manual=true});
    setInterval(()=>{
      if(fallback||manual||!onScreen||reduce.matches||document.hidden||!elevation)return;
      const azimuth=(innerWidth/innerHeight<.8?-1.34:.14)+.115*Math.sin(performance.now()*.00032);
      const radius=Math.hypot(camera.position.x,camera.position.z);
      camera.position.x=radius*Math.sin(azimuth);camera.position.z=radius*Math.cos(azimuth);
      controls.update();
    },1000/16);
  }
}

function choose(i){
  if(!events.length)return;
  active=(i+events.length)%events.length;
  const q=events[active];
  $('when').title=stamp(q.time);
  $('mag').textContent='M'+q.mag.toFixed(1);$('mag').style.color=hue(q);
  $('place').textContent=q.locality;
  $('when').textContent=Math.round(q.depth)+' km deep · '+stamp(q.time)+(q.quality==='best'?'':' · '+q.quality);
  $('chosen').setAttribute('aria-label', 'Open GeoNet record for M'+q.mag.toFixed(1)+', '+q.locality+', '+Math.round(q.depth)+' km deep, '+stamp(q.time));
  $('chosen').disabled=false;$('chosen').onclick=()=>window.open('https://www.geonet.org.nz/earthquake/'+q.id,'_blank','noopener');
  paint();
}
function show(data){
  const current=events[active]?.id;
  events=data;indexFace();
  dots.clear(); $('rows').replaceChildren();
  events.forEach((q,i)=>{
    const sprite=new T.Sprite(mats.get(hue(q)));sprite.position.set(q.x,q.y,q.z);dots.add(sprite);
    const row=document.createElement('button');
    for(const label of ['M'+q.mag.toFixed(1),q.locality,Math.round(q.depth)+' km']){
      const span=document.createElement('span');span.textContent=label;row.append(span);
    }
    row.firstChild.style.color=hue(q);
    row.onclick=()=>{$('events').close();choose(i)};
    $('rows').append(row);
  });
  const bestBy=k=>events.reduce((best,q,i)=>q[k]>events[best][k]?i:best,0);
  const high=bestBy('mag'),deep=bestBy('depth');
  $('largest').lastChild.textContent=events.length?'M'+events[high].mag.toFixed(1):'—';
  $('deep').lastChild.textContent=events.length?Math.round(events[deep].depth)+' km':'—';
  $('browse').lastChild.textContent=events.length+' ›';
  $('largest').onclick=()=>choose(high);$('deep').onclick=()=>choose(deep);
  for(const id of ['prev','next','largest','deep'])$(id).disabled=events.length===0;
  if(events.length)choose(Math.max(0,events.findIndex(q=>q.id===current)));
  else{
    $('mag').textContent='—';$('place').textContent=lastCheck?'No events in this section':'GeoNet unavailable';
    $('when').textContent='';$('chosen').disabled=true;$('chosen').setAttribute('aria-label',$('place').textContent);
  }
  if(controls&&!fallback&&!current)fit();
  paint();
}
function status(){
  const stale=lastCheck && Date.now()-lastCheck>300000;
  const tag=saved?'Saved GeoNet data · not live':failed||stale?(lastCheck?'Last GeoNet check · stale':'GeoNet unavailable'):lastCheck?'GeoNet checked':'Checking GeoNet…';
  $('current').textContent=lastCheck&&!saved&&!failed&&!stale?'Live':'';
  $('feed').textContent=tag+(lastCheck?' · '+stamp(lastCheck):'');
  $('feed').dataset.state=saved?'saved':failed||stale?'error':'default';
  $('source').textContent=$('eventStatus').textContent=$('feed').textContent+(events.length?'. Latest plotted event: '+stamp(events[0].time)+'.':'');
}
async function refresh(){
  if(loading||document.hidden||performance.now()-attempted<60000)return;
  attempted=performance.now();
  loading=true;
  try{
    const response=await fetch(endpoint,{headers:{Accept:'application/vnd.geo+json;version=2'},cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error();
    const parsed=eventsForBlock(await response.json());
    const issued=Date.parse(response.headers.get('Date'));
    lastCheck=Number.isFinite(issued)?Math.min(Date.now(),issued):Date.now();failed=false;saved=false;
    show(parsed);
  }catch{
    failed=true;
    if(!lastCheck){
      try{
        const snapshot=await (await fetch(new URL('observations.json',root))).json();
        const parsed=eventsForBlock(snapshot);
        lastCheck=Date.parse(snapshot.retrievedAt);saved=true;
        show(parsed);
      }catch{show([])}
    }
  }finally{loading=false;status()}
}
$('next').onclick=()=>choose(active+1);$('prev').onclick=()=>choose(active-1);
$('browse').onclick=()=>$('events').showModal();
$('details').onclick=$('about').onclick=()=>$('info').showModal();
$('btn-share').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);say('Link copied')}catch{say(location.href)}};
function save(url,ext){
 const a=document.createElement('a');a.href=url;a.download='assembl-ruaumoko.'+ext;a.click();
}
$('btn-still').onclick=()=>{draw();save(canvas.toDataURL('image/png'),'png')};
$('btn-rec').onclick=()=>{
  if(recorder){if(recorder.state==='recording')recorder.stop();return}
  if(!window.MediaRecorder||!canvas.captureStream)return say('Recording not supported in this browser.');
  const stream=canvas.captureStream(30),chunks=[];
  try{
    const clip=recorder=new MediaRecorder(stream);
    clip.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    clip.onstop=()=>{
      const url=URL.createObjectURL(new Blob(chunks,{type:clip.mimeType}));
      save(url,clip.mimeType.startsWith('video/mp4')?'mp4':'webm');
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      stream.getTracks().forEach(t=>t.stop());recorder=null;$('btn-rec').setAttribute('aria-pressed','false');$('btn-rec').setAttribute('aria-label','Record up to ten seconds');$('btn-rec').lastChild.textContent='Rec 10s';
    };
    clip.start();paint();$('btn-rec').setAttribute('aria-pressed','true');$('btn-rec').setAttribute('aria-label','Stop recording');$('btn-rec').lastChild.textContent='Stop';
    setTimeout(()=>{if(clip.state==='recording')clip.stop()},10000);
  }catch{stream.getTracks().forEach(t=>t.stop());recorder=null;say('Recording unavailable')}
};
// A long event name, a wrapped source line or a changed font can shift the safe map area.
if(!embedded && typeof ResizeObserver!=='undefined'){
  const reflow=new ResizeObserver(()=>{
    if(!fallback&&controls&&!flight&&camera.zoom===1)fit();
    else paint();
  });
  for(const selector of ['.intro','.dashboard','.views'])reflow.observe(document.querySelector(selector));
}
try{init()}catch{initFlat()}
paint();
refresh();setInterval(refresh,120000);setInterval(status,30000);
addEventListener('visibilitychange',()=>{if(!document.hidden)paint();if(!document.hidden&&(!lastCheck||Date.now()-lastCheck>120000))refresh()});


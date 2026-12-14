// Compact visual studies for the Lab. Never read a visitor's plan or simulate
// vehicle telemetry. Animation time belongs to the gallery, including pause.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const paint=(color,roughness=.72,extra={})=>new T.MeshStandardMaterial({color,roughness,...extra});
function mesh(parent,geometry,material,x=0,y=0,z=0){
  const item=new T.Mesh(geometry,material);
  item.position.set(x,y,z);
  item.castShadow=item.receiveShadow=true;
  parent.add(item);
  return item;
}

// Batching keeps narrow frame pieces and individual boards inexpensive.
function parts(parent){
  const batches=new Map();
  function add(material,geometry,x=0,y=0,z=0){
    if(!batches.has(material))batches.set(material,[]);
    batches.get(material).push((geometry.index?geometry.toNonIndexed():geometry).translate(x,y,z));
  }
  function box(material,x,y,z,w,h,d,r=0){
    add(material,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z);
  }
  function build(){
    for(const [material,geometries] of batches){
      const item=mesh(parent,mergeGeometries(geometries),material);
      item.castShadow=!material.transparent;
    }
    batches.clear();
  }
  return {add,box,build};
}
function sunlight(scene,width,x,y,z){
  const sun=new T.DirectionalLight(0xffe1be,2.5);
  sun.position.set(x,y,z); sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-width,right:width,top:width,bottom:-width,near:.25,far:width*7});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(768,768);
  sun.shadow.normalBias=.002*width;
  sun.shadow.bias=-.00017;
  scene.add(sun,new T.HemisphereLight(0xe0eeff,0xb8a082,1.85));
  return sun;
}

function harbour(scene,camera,renderer,[fleet,station,light],small){
  const {add,box,build}=parts(scene);
  const terminal=station.createFerryBuilding('/auckland/live/data/');
  if(terminal){
    // North-facing frontage, in local metres for the short harbour track.
    terminal.position.set(15,2.32,-69);
    terminal.rotation.y=Math.PI;
    scene.add(terminal);
  }
  const granite=paint('#746e66'),piles=paint('#373938'),rail=paint('#b0a795');
  box(granite,0,1.84,-53,195,1.1,57);
  box(piles,0,1.23,-24.6,195,.38,.61);
  for(let x=-88;x<87;x+=4.5){
    add(piles,new T.CylinderGeometry(.32,.42,3,8),x,.97,-24.13);
    box(rail,x,2.98,-25,.1,1.19,.1);
  }
  box(rail,0,3.53,-25,180,.1,.1);
  build();
  const boat=new T.Group(),panes=[];
  scene.add(boat);
  mesh(boat,fleet.ferryGeometry(!small,panes),paint('#ffffff',.39,{vertexColors:true}));
  if(panes.length){
    mesh(boat,mergeGeometries(panes),paint('#254454',.16,{
      metalness:.15,transparent:true,opacity:.64,depthWrite:false,side:T.DoubleSide
    })).castShadow=false;
  }
  const sun=sunlight(scene,63,-64,49,57);
  const reflection=new T.WebGLRenderTarget(small?160:256,small?90:144);
  const mirror=new T.PerspectiveCamera();
  const uniforms={clock:{value:0},scan:{value:0},sun:{value:sun.position.clone().normalize()},
    ferryPos:{value:new T.Vector2()},reflected:{value:reflection.texture},mirrorMatrix:{value:new T.Matrix4()}};
  // A distant massing study, using the flight's glazing and sky shader.
  // Neutral roof texel rather than any invented aerial imagery or location.
  const texel=new T.DataTexture(new Uint8Array([221,218,207,255]),1,1);
  texel.needsUpdate=true;
  const flat={value:texel};
  const towers=[];
  for(let i=0;i<19;i++){
    const width=18+(i%4)*4,height=17+(i*19%52),depth=20+(i%3)*4;
    const block=new T.BoxGeometry(width,height,depth);
    const {uv,normal}=block.attributes;
    const panel=new T.BufferAttribute(new Float32Array(uv.count*4),4);
    for(let j=0;j<uv.count;j++){
      const span=Math.abs(normal.getX(j))>.5?depth:width;
      panel.setXYZW(j,uv.getX(j)*span,uv.getY(j)*height,(i*.618)%1,height);
    }
    block.setAttribute('panel',panel);
    block.translate(-145+i*32,height*.5,-108-(i%3)*17);
    towers.push(block);
  }
  const backdrop=mesh(scene,mergeGeometries(towers),new T.ShaderMaterial({
    uniforms:{...uniforms,ov:flat,ct:flat,dt:flat,tr:flat,waterfront:flat,shade:flat,
      sunMatrix:{value:new T.Matrix4()}},vertexShader:light.vertex,fragmentShader:light.city
  }));
  backdrop.castShadow=false;
  const sky=mesh(scene,new T.SphereGeometry(355,20,10),new T.ShaderMaterial({
    uniforms,vertexShader:light.vertex,fragmentShader:light.sky,side:T.BackSide,depthWrite:false
  }));
  const water=mesh(scene,new T.PlaneGeometry(530,530).rotateX(-Math.PI/2),
    new T.ShaderMaterial({uniforms,vertexShader:light.vertex,fragmentShader:light.sea}));
  sky.castShadow=water.castShadow=false;
  sky.renderOrder=-1;
  camera.fov=43.8;camera.updateProjectionMatrix();
  let previous=-1;
  return {
    dispose:()=>reflection.dispose(),
    move(t){
      // Short tracking shot of an illustrative crossing. The ferry and its
      // wake share a position, with the quay moving in parallax behind.
      const x=11-24*Math.tanh(.082*t);
      boat.position.set(x,.14+.084*Math.sin(1.9*t),0);
      boat.rotation.set(0,Math.PI/2,.012*Math.cos(t*1.51));
      uniforms.clock.value=t;
      uniforms.ferryPos.value.set(x,0);
      const angle=.49+.23*Math.cos(t*.55);
      camera.position.set(x-43*Math.sin(angle),9.1+.75*Math.sin(t*.7),43*Math.cos(angle));
      camera.lookAt(x,9.2,-4);
      // Refresh a low-resolution planar reflection at most ten times per second.
      if(t<previous||t-previous>=.1){
        mirror.copy(camera);mirror.position.y=-camera.position.y;
        mirror.lookAt(x,-9.2,-4);mirror.updateMatrixWorld();
        uniforms.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
        previous=t;water.visible=false;
        try{renderer.setRenderTarget(reflection);renderer.render(scene,mirror);}
        finally{renderer.setRenderTarget(null);water.visible=true;}
      }
    }
  };
}

function roof(scene,camera,renderer,[{panelPart,laminate}]){
  const sun=sunlight(scene,7,-7,9,8);
  const group=new T.Group();group.rotation.x=.17;scene.add(group);
  const {box,add,build}=parts(group);
  const cladding=paint('#878985',.51,{metalness:.27}),edging=paint('#414445',.33,{metalness:.38});
  const alloy=paint('#c7cacc',.29,{metalness:.61}),oak=paint('#9b7251');
  const cv=document.createElement('canvas');cv.width=600;cv.height=360;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#85919d';ctx.fillRect(0,0,600,360);
  for(let i=0;i<10;i++)for(let j=0;j<6;j++){
    const x=60*i+1,y=60*j+1,b=(i*3+j*2)%8;
    ctx.fillStyle='rgb('+(18+b)+','+(38+b)+','+(62+b)+')';
    ctx.beginPath();ctx.roundRect(x,y,58,58,4);ctx.fill();
    ctx.fillStyle='rgba(202,219,225,.43)';
    for(let k=1;k<=4;k++)ctx.fillRect(x+k*11.6,y+1,.81,56);
    ctx.fillStyle='rgba(215,224,224,.13)';
    for(let k=1;k<18;k++)ctx.fillRect(x+2,y+3.2*k,54,.55);
  }
  const coating=laminate(T,cv),map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const face=new T.MeshPhysicalMaterial({map,roughness:.24,roughnessMap:coating,
    clearcoat:.95,clearcoatRoughness:.16,clearcoatRoughnessMap:coating,metalness:.08});
  // Skylight for the glass. A small environment, built on demand without an HDR download.
  const sky=document.createElement('canvas');sky.width=256;sky.height=128;
  const skyInk=sky.getContext('2d'),gradient=skyInk.createLinearGradient(0,0,0,128);
  for(const [offset,c] of [[0,'#7295b8'],[.26,'#bfd3e3'],[.38,'#fff6e4'],[.52,'#aaafb0'],[1,'#494434']])
    gradient.addColorStop(offset,c);
  skyInk.fillStyle=gradient;skyInk.fillRect(0,0,256,128);
  scene.environment=new T.CanvasTexture(sky);scene.environment.colorSpace=T.SRGBColorSpace;
  scene.environment.mapping=T.EquirectangularReflectionMapping;
  scene.environmentIntensity=.57;
  box(cladding,0,-.09,0,12,.18,7.25);
  for(let i=-19;i<=19;i++)box(edging,i*.30,.018,0,.027,.043,7.24,.006);
  box(edging,0,-.11,3.62,12,.24,.10);
  box(oak,0,-1.60,3.04,11.7,2.85,.13);
  for(let i=-40;i<=40;i++)box(oak,i*.14,-1.62,3.13,.083,2.85,.069,.007);
  for(let j=-1;j<=1;j++){
    const z=1.18*j;
    for(const side of [-1,1])box(edging,0,.079,z+.34*side,9.08,.078,.077);
    for(let i=-2;i<=2;i++){
      const x=i*1.78;
      add(alloy,panelPart(T,1.72,.034,1.13),x,.131,z);
      add(face,panelPart(T,1.688,.009,1.098),x,.15,z);
      for(const side of [-1,1]){
        add(alloy,panelPart(T,1.72,.009,.014),x,.154,z+side*.558);
        add(alloy,panelPart(T,.014,.009,1.102),x+side*.853,.154,z);
        add(alloy,panelPart(T,.047,.018,.045,true),x+side*.848,.161,z+side*.34);
      }
    }
  }
  build();
  return {move(t){
    const phase=t*.58;
    const angle=.29+.4*Math.sin(phase),range=9.04+.52*Math.cos(phase);
    camera.position.set(Math.sin(angle)*range,4.7+1.8*Math.cos(phase),Math.cos(angle)*range);
    camera.lookAt(0,.11,.16);
    sun.position.set(-8*Math.sin(phase),4.6+3.9*Math.cos(phase*.65)**2,-8);
  }};
}

// Compact metre coordinates extracted from the public Waiheke example in
// /plan-studio/twins/drop/hero.plan.json. No need to load its full site grid.
// Axis, line, from, to, then openings [start, end, sill, head].
const waiheke=[
  [0,0,0,11.42,[1.39,3.8,1,2.2],[5.19,6.05,0,2.15],[8.11,10.94,0,2.1]],
  [0,7.7,0,11.42,[0.87,4.47,0,2.08],[5.97,7.06,0,2.08],[8.11,10.94,0,2.1]],
  [1,0,0,7.7,[0.98,2.98,0,2.2],[3.48,4.39,0,2.2],[4.79,6.79,0,2.2]],
  [1,11.42,0,7.7,[0.32,0.72,0,2],[2.44,2.84,0,2],[4.81,5.2,0,2],[6.92,7.32,0,2]],
  [0,3.26,5.15,11.28,[5.15,6.1,0,2.04],[7.3,8.2,0,2.04]],
  [0,4.46,5.15,11.28,[6.22,7.12,0,2.04],[7.3,8.2,0,2.04]],
  [1,8.42,3.31,4.41,[3.47,4.37,0,2.04]],
  [1,7.955,0.14,2.2,[0.36,2.08,0,2.04]],
  [1,7.955,5.53,7.56,[5.64,7.37,0,2.04]],
  [1,7.21,0.14,3.21],
  [1,7.21,4.51,7.56],
  [0,2.2,6.66,8.01],
  [0,5.525,7.16,8.01],
  [1,5.1,0.14,7.56,[3.38,4.29,0,2.04]]
];

function cutaway(scene,camera,renderer,[{relief}]){
  const house=new T.Group();
  house.position.set(-5.15,0,-4);scene.add(house);
  const {box,add,build}=parts(house);
  const sun=sunlight(scene,12,-9,13,-7);
  // Reuse the original study's height functions at a card-sized resolution.
  function textile(color,kind){
    const size=128,texels=new Uint8Array(size*size*4);
    for(let i=0;i<size*size;i++){
      const n=Math.round(181+Math.max(0,relief(kind,(i%size)/size,Math.floor(i/size)/size))*77);
      texels.set([n,n,n,255],4*i);
    }
    const map=new T.DataTexture(texels,size,size);
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
    map.generateMipmaps=true;map.needsUpdate=true;
    return paint(color,kind==='grain'?.63:.91,{map,roughnessMap:map,bumpMap:map,bumpScale:.0012});
  }
  const chalk=paint('#eee9df'),oak=textile('#bd926a','grain'),deck=paint('#af937c');
  const brass=paint('#756353',.36,{metalness:.35}),rail=paint('#393d3f');
  const wool=textile('#778681','fabric'),rug=paint('#c8b7a1'),linen=paint('#f6f1e8');
  const glazing=paint('#8bb2b7',.18,{transparent:true,opacity:.27,depthWrite:false});
  box(paint('#c9c1b3'),5,-.52,4,110,.06,110);
  box(rail,5.71,-.18,3.85,11.42,.32,7.7);
  for(let j=0;j<37;j++)box(oak,5.71,-.01,(j+.5)*7.7/37,11.42,.024,7.7/37-.005);
  for(const [x1,x2,z1,z2] of [[-1.21,6.27,-2.41,0],[-1.21,0,0,7.7],[-1.21,11.37,7.7,9],[-1.21,5.06,9,11.63]]){
    const length=x2-x1,mid=(x2+x1)*.5,rows=Math.ceil((z2-z1)/.16);
    box(brass,mid,-.15,(z1+z2)*.5,length,.22,z2-z1);
    for(let j=0;j<rows;j++)box(deck,mid,-.04,z1+(j+.5)*(z2-z1)/rows,length,.079,(z2-z1)/rows-.012);
  }
  for(const [i,[axis,at,start,end,...openings]] of waiheke.entries()){
    const outside=i<4,thickness=outside?.14:.10;
    function run(mat,a,b,lo,hi,width=thickness){
      if(b-a<.001||hi-lo<.001)return;
      const mid=(a+b)*.5;
      box(mat,axis?at:mid,(lo+hi)*.5,axis?mid:at,axis?width:b-a,hi-lo,axis?b-a:width);
    }
    let from=start;
    for(const [a,b,sill,head] of openings){
      run(chalk,from,a,0,2.42);
      run(chalk,a,b,0,sill);run(chalk,a,b,head,2.42);
      if(outside){
        run(glazing,a,b,sill,head,.025);
        const count=Math.ceil((b-a)/1.17);
        for(let j=0;j<=count;j++){
          const x=a+(b-a)*j/count;
          run(rail,x-.028,x+.028,sill,head,.105);
        }
        run(rail,a,b,head-.052,head);run(rail,a,b,sill,sill+.05);
      }
      from=b;
    }
    run(chalk,from,end,0,2.42);
    run(outside?rail:brass,start,end,2.42,2.46,thickness+.01);
  }
  // Original kitchen extents. The remaining furniture is illustrative.
  box(oak,2.63,.45,.44,4.86,.90,.60);box(linen,2.63,.92,.45,4.90,.04,.62);
  box(rail,1.36,.949,.42,.68,.013,.37,.005);
  box(chalk,2.97,.45,2.085,1.5,.90,.91,.028);
  box(oak,2.97,.922,2.085,1.56,.041,.96,.012);
  for(const z of [1.64,6.05]){
    box(rug,9.7,.022,z,2.43,.04,2.52);
    box(oak,10.2,.19,z,2.07,.34,1.72,.06);
    box(chalk,10.18,.47,z,2.07,.30,1.70,.12);
    box(wool,9.86,.642,z,1.46,.16,1.78,.069);
    for(const sign of [-1,1]){
      box(linen,10.93,.693,z+.4*sign,.46,.17,.73,.077);
      box(oak,10.94,.28,z+1.15*sign,.52,.56,.45,.026);
    }
  }
  box(rug,2.38,.025,6.16,3.02,.045,2.24);
  box(wool,3.66,.39,6.15,.92,.59,2.45,.16);
  for(let j=0;j<3;j++)box(chalk,3.43,.63,5.39+.76*j,.71,.15,.74,.07);
  box(wool,4.01,.81,6.15,.22,.42,2.38,.095);
  for(const [x,z,y,r] of [[2,6.2,.40,.55],[1.93,3.83,.72,.73],[1.9,9.46,.77,.90]]){
    add(brass,new T.CylinderGeometry(.09,.22,y,16),x,y*.5,z);
    add(oak,new T.CylinderGeometry(r,r,.075,30),x,y,z);
    if(y>.5)for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      add(wool,new T.CylinderGeometry(.25,.21,.44,14),x+(r+.23)*Math.cos(a),.22,z+(r+.23)*Math.sin(a));
    }
  }
  build();
  return {move(t){
    const a=.47*Math.sin(t*.53)-.21;
    const distance=17.2+1.55*Math.cos(t*.75);
    const pitch=1.005+.20*Math.sin(t*.62);
    camera.position.set(distance*Math.cos(pitch)*Math.sin(a),distance*Math.sin(pitch),distance*Math.cos(pitch)*Math.cos(a));
    camera.lookAt(0,.47,.26);
    sun.position.z=-7+5*Math.sin(.43*t);
  }};
}

export async function start(kind,canvas,signal){
  signal.throwIfAborted();
  let make,modules;
  switch(kind){
    case 'auckland-live':
      make=harbour;
      modules=await Promise.all([import('../../auckland/live/vehicles.js?v=harbour3'),
        import('../../auckland/live/ferry-building.js'),import('../../landing/light.js?v=3')]);
      break;
    case 'roof-solar':
      make=roof;modules=[await import('../../roof-solar/module-detail.mjs')];break;
    case 'plan-drop':
      make=cutaway;modules=[await import('../../plan-studio/twins/drop/src/finishes.mjs?v=surface2')];break;
    default:throw new RangeError('Unknown site preview');
  }
  signal.throwIfAborted();
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(37,canvas.width/canvas.height,.08,520);
  let view,closed=false;
  function dispose(){
    if(closed)return;
    closed=true;
    signal.removeEventListener('abort',dispose);
    const resources=new Set();
    scene.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.shadow)o.shadow.dispose();
      for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){
        resources.add(m);
        for(const u of Object.values(m.uniforms||{}))
          if(u.value?.isTexture&&!u.value.isRenderTargetTexture)resources.add(u.value);
        for(const value of Object.values(m))if(value?.isTexture)resources.add(value);
      }
    });
    if(scene.environment)resources.add(scene.environment);
    for(const item of resources)item.dispose();
    view?.dispose?.();
    scene.clear();renderer.dispose();renderer.forceContextLoss();
  }
  signal.addEventListener('abort',dispose,{once:true});
  try{
    renderer.setSize(canvas.width,canvas.height,false);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.01;
    scene.background=new T.Color('#d6d1c6');
    view=make(scene,camera,renderer,modules,canvas.width<520);
    return function draw(t){
      if(closed)return;
      view.move(t);
      renderer.render(scene,camera);
    };
  }catch(error){dispose();throw error;}
}

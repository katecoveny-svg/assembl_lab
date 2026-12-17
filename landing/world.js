import * as T from 'three';
import {ferryGeometry} from '../auckland/live/vehicles.js';
import {createFerryBuilding} from '../auckland/live/ferry-building.js';
import {GLTFLoader} from '../assets/vendor/three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../assets/vendor/three/addons/libs/meshopt_decoder.module.js';
import {readGrid,resource,terrain,buildings,leaves,canopyLight} from './survey.js?v=inlet4';
import {vertex,sky,city,ground,sea,backgroundShader} from './light.js?v=inlet4';

const data='/auckland/live/data/';
const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
const V=(x,y,z)=>new T.Vector3(x,y,z);
export async function makeWorld(canvas,small){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:new URLSearchParams(location.search).has("poster"),alpha:false,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.35,15000);
  const meta=await (await resource('/landing/meta.json')).json();
  const [grids,blocks,tower,background,waterfront,context]=await Promise.all([
    Promise.all(['tr','ct','dt','ov'].map(id=>readGrid(meta,id))),
    resource(data+'buildings.bin').then(r=>r.arrayBuffer()),
    resource(data+'landmarks/sky-tower.glb').then(r=>r.arrayBuffer())
      .then(b=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b,'')).catch(()=>null),
    resource(data+'ground-height.bin').then(r=>r.arrayBuffer()),
    resource(data+'waterfront-aerial.webp').then(r=>r.blob()).then(b=>createImageBitmap(b)),
    resource(data+'ground-colour.webp').then(r=>r.blob()).then(b=>createImageBitmap(b,{resizeWidth:small?1024:2048,resizeQuality:'high'}))
  ]);
  const sun=V(-.756,.218,.617).normalize();
  const uniforms={sun:{value:sun},clock:{value:0},scale:{value:600},scan:{value:0},
    sunMatrix:{value:new T.Matrix4()},shade:{value:null},
    mirrorMatrix:{value:new T.Matrix4()},reflected:{value:null}};
  for(const g of grids)uniforms[g.id]={value:g.tex};
  const mesh=(geo,fragmentShader)=>{
    const m=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,side:T.DoubleSide}));
    scene.add(m);return m;
  };
  const cover=new T.Texture(context);cover.flipY=false;cover.needsUpdate=true;
  uniforms.contextMap={value:cover};
  const ferry=createFerryBuilding(data);
  ferry.position.add(V(1296,0,-604));scene.add(ferry);
  const aerial=new T.Texture(waterfront);aerial.flipY=false;aerial.needsUpdate=true;aerial.anisotropy=4;
  uniforms.waterfront={value:aerial};
  // Lower resolution LINZ terrain for distant context only, beyond the central survey.
  const raw=new Int16Array(background);
  const outer=new T.PlaneGeometry(21504,19072,336,298).rotateX(-Math.PI/2).translate(1296,0,-604);
  const pt=outer.attributes.position;
  for(let i=0;i<pt.count;i++){
    const j=Math.floor(i/337)*2*673+i%337*2;
    const edge=Math.max(Math.abs(pt.getX(i)),Math.abs(pt.getZ(i)));
    pt.setY(i,edge<1660?-40:raw[j]/10-2);
  }
  outer.computeVertexNormals();
  const hills=mesh(outer,backgroundShader);
  // The modelled canopy affects light only, never the measured surface.
  uniforms.treeLight={value:canopyLight(grids.find(g=>g.id==='tr'),sun)};
  const floor=mesh(terrain(grids),ground);
  await wait();
  const towers=mesh(buildings(grids,blocks),city);
  const light=new T.DirectionalLight(0xffdaa5,2.6);
  light.position.copy(sun);
  scene.add(light,new T.HemisphereLight(0xdceeff,0x8f8274,1.55));
  if(tower){
    tower.scene.position.set(-890.3,30.3,-388.4);
    tower.scene.traverse(m=>{if(m.isMesh){m.material.metalness*=.3;m.material.roughness=.46;}});
    scene.add(tower.scene);
  }
  // Static orthographic visibility map. The survey and solid buildings cast once.
  const wide=small?1536:2048;
  const shadow=new T.WebGLRenderTarget(wide,wide,{depthTexture:new T.DepthTexture(wide,wide)});
  const sunView=new T.OrthographicCamera(-1900,1900,1900,-1900,20,7400);
  sunView.position.copy(sun).multiplyScalar(3600);sunView.lookAt(0,0,0);sunView.updateMatrixWorld();
  uniforms.sunMatrix.value.multiplyMatrices(sunView.projectionMatrix,sunView.matrixWorldInverse);
  floor.visible=false;hills.visible=false;
  scene.overrideMaterial=new T.MeshDepthMaterial({side:T.DoubleSide});
  renderer.setRenderTarget(shadow);renderer.render(scene,sunView);renderer.setRenderTarget(null);
  floor.visible=true;hills.visible=true;
  scene.overrideMaterial.dispose();scene.overrideMaterial=null;
  uniforms.shade.value=shadow.depthTexture;
  await wait();
  const trees=leaves(grids,uniforms,small);scene.add(trees);
  const stems=trees.userData.stems;
  const wood=new T.InstancedMesh(new T.CylinderGeometry(.12,.27,1,5),new T.MeshLambertMaterial({color:0x483b2e}),stems.length);
  const transform=new T.Matrix4();
  stems.forEach(([x,y,z,h],i)=>wood.setMatrixAt(i,transform.makeScale(1,h,1).setPosition(x,y+h*.5,z)));
  scene.add(wood);
  // Branches beneath the measured crown are illustrative.
  const trunk=new T.MeshStandardMaterial({color:0x54412e});
  const origin=V(401.5,72.1,1087.5);
  function limb(a,b,width){
    const axis=b.clone().sub(a);
    const branch=new T.Mesh(new T.CylinderGeometry(width*.55,width,axis.length(),9),trunk);
    branch.position.lerpVectors(a,b,.5);branch.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());
    scene.add(branch);
  }
  limb(origin,origin.clone().add(V(0,9,0)),.67);
  for(let i=0;i<9;i++){
    const a=i*2.4;
    limb(origin.clone().add(V(0,3+i*.55,0)),origin.clone().add(V(Math.sin(a)*3.8,9+i*.31,Math.cos(a)*3.8)),.27);
  }
  const dome=mesh(new T.SphereGeometry(7700,32,18),sky);
  // Let opaque buildings, the terrain and the sea occlude the expensive sky.
  dome.material.side=T.BackSide;dome.material.depthWrite=false;dome.renderOrder=4;
  // Illustrative crossing in the open channel. No live vessel positions are implied.
  const boat=new T.Mesh(ferryGeometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.47}));
  scene.add(boat);
  uniforms.ferryPos={value:new T.Vector2()};
  const water=mesh(new T.PlaneGeometry(11500,11500).rotateX(-Math.PI/2).translate(0,meta.sea+.44,0),sea);
  water.renderOrder=1;
  const mirror=new T.PerspectiveCamera();
  const reflection=new T.WebGLRenderTarget(small?416:768,small?300:432);
  uniforms.reflected.value=reflection.texture;
  let reflectAt=-1000;
  uniforms.harbourMix={value:0};
  function draw(time,progress,look,scan,force){
    const seconds=time*.001;
    const x=920-((1424+seconds*6.4)%1900);
    boat.visible=progress<.24;
    boat.position.set(x,meta.sea+.46+.09*Math.sin(seconds*1.7),-1510);
    boat.rotation.set(0,Math.PI/2,.008*Math.cos(seconds*1.7));
    uniforms.ferryPos.value.set(boat.visible?x:-9500,-1510);
    uniforms.clock.value=seconds; uniforms.scan.value=scan?1:0;
    uniforms.scale.value=canvas.height*.5*camera.projectionMatrix.elements[5];
    // Fade cleanly to procedural sky as the flight leaves the harbour.
    // The height tint deliberately carries no reflections.
    uniforms.harbourMix.value=scan?0:1-T.MathUtils.smoothstep(progress,.30,.42);
    if(uniforms.harbourMix.value>0&&(force||time-reflectAt>90)){
      reflectAt=time;
      const planeY=meta.sea+.44;
      mirror.copy(camera,false);
      mirror.position.y=2*planeY-camera.position.y;mirror.up.set(0,1,0);
      mirror.lookAt(look[0],2*planeY-look[1],look[2]);mirror.updateMatrixWorld();
      uniforms.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      water.visible=false;floor.visible=false;trees.visible=false;
      renderer.setRenderTarget(reflection);renderer.render(scene,mirror);renderer.setRenderTarget(null);
      water.visible=true;floor.visible=true;trees.visible=true;
    }
    renderer.render(scene,camera);
  }
  return {scene,camera,renderer,meta,draw,stats:{...towers.geometry.userData,skyTower:!!tower,canopy:trees.geometry.attributes.position.count}};
}

import * as T from '/assets/vendor/three/three.module.min.js';
export function studio(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.1,120);
 const sun=new T.DirectionalLight(0xffe2b9,3.6);sun.castShadow=true;sun.shadow.mapSize.setScalar(innerWidth<720?1024:2048);
 Object.assign(sun.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:.2,far:35});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.006;sun.shadow.bias=-.00015;
 scene.add(sun,new T.HemisphereLight(0xfffaff,0xd2ab83,1.78));
 // A broad skylight and a narrow white reflector give powder coat a soft edge.
 const sky=document.createElement('canvas');sky.width=512;sky.height=256;
 const light=sky.getContext('2d'),gradient=light.createLinearGradient(0,0,0,256);
 for(const [at,tint] of [[0,'#a4b1c0'],[.42,'#edf3fa'],[.51,'#625c55'],[1,'#8e7769']])gradient.addColorStop(at,tint);
 light.fillStyle=gradient;light.fillRect(0,0,512,256);
 light.fillStyle='#ffffff';light.fillRect(70,51,115,61);
 const reflection=new T.CanvasTexture(sky);reflection.mapping=T.EquirectangularReflectionMapping;reflection.colorSpace=T.SRGBColorSpace;scene.environment=reflection;
 scene.environmentIntensity=.45;
 const wood=document.createElement('canvas');wood.width=1024;wood.height=256;
 const pen=wood.getContext('2d');pen.fillStyle='#c39d76';pen.fillRect(0,0,1024,256);
 let seed=4;const rng=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<3300;i++){
 const y=rng()*256,x=rng()*1250-250;
 pen.strokeStyle=rng()<.49?'rgba(92,48,17,.12)':'rgba(255,240,196,.13)';
 pen.lineWidth=.4+rng()*1.6;pen.beginPath();pen.moveTo(x,y);pen.quadraticCurveTo(x+120,y+Math.sin(y*.17)*6,x+40+rng()*670,y+rng()*4);pen.stroke()
 }
 const grain=new T.CanvasTexture(wood);grain.colorSpace=T.SRGBColorSpace;grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const coat=new T.MeshStandardMaterial({roughness:.34,metalness:.36});
 const seam=new T.MeshStandardMaterial({color:0x302a22,roughness:.85});
 const led=new T.MeshStandardMaterial({emissive:0xffce86,emissiveIntensity:3});
 const metal=new T.MeshStandardMaterial({color:0x77736d,metalness:.35,roughness:.32});
 const boards=Array.from({length:5},(_,i)=>{const map=grain.clone();map.offset.set(.21*i,.17*i);map.repeat.set(1.6,.48);map.needsUpdate=true;return new T.MeshStandardMaterial({map,roughness:.7,color:[0xeedccc,0xfff7ef,0xe8e4de,0xffecd7,0xf6ede1][i]})});
 const geo=new T.BoxGeometry(),root=new T.Group();scene.add(root);
 function part(x,y,z,w,h,d,mat,parent=root){
  const mesh=new T.Mesh(geo,mat);mesh.scale.set(w,h,d);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh
 }
 const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({opacity:.14}));floor.rotation.x=-Math.PI/2;floor.position.y=-.16;floor.receiveShadow=true;scene.add(floor);
 let key='',blades=[],last='';
 return function show(w,d,a,s,yaw,top,finish,lights,motor){
 const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;
 const state=[W,H,w,d,a,s,yaw,top,finish,lights,motor].join('/');if(state===last)return;
 const ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(2300000/(W*H)));
 if(canvas.width!==Math.floor(W*ratio)||canvas.height!==Math.floor(H*ratio))renderer.setSize(Math.floor(W*ratio),Math.floor(H*ratio),false);
 coat.color.setHex([0x786351,0xeeeae0,0x34383c][finish]||0x886749);
 const id=[w,d,lights,motor].join('/');
 if(id!==key){
 root.clear();blades=[];key=id;
 part(0,-.092,0,w+.72,.12,d+.72,seam);
 const n=Math.ceil((d+.74)/.143),p=(d+.74)/n;
 for(let i=0;i<n;i++)part(0,-.016,(i-(n-1)/2)*p,w+.74,.032,p-.004,boards[(i*7+Math.floor(i/4))%5]);
 for(const side of [-1,1]){
  for(const end of [-1,1]){
   let x=side*(w-.13)/2,z=end*(d-.13)/2;
   part(x,1.19,z,.13,2.38,.13,coat);part(x,.014,z,.184,.028,.184,metal);part(x,2.36,z,.138,.024,.138,seam)
  }
  part(0,2.49,side*(d-.13)/2,w,.22,.13,coat);part(side*(w-.13)/2,2.49,0,.13,.22,d-.26,coat);
  part(0,2.575,side*(d+.002)/2,w-.01,.009,.004,seam);
  if(lights)part(0,2.398,side*(d-.27)/2,w-.28,.018,.02,led);
 }
 if(motor)part(-w/2+.15,2.43,0,.056,.09,d-.34,metal);
 const count=Math.ceil((d-.26)/.19),pitch=(d-.26)/count;
 for(let i=0;i<count;i++){
  const blade=new T.Group();root.add(blade);blades.push(blade);blade.position.set(0,2.51,(i-(count-1)/2)*pitch);
  part(0,0,0,w-.28,.031,pitch-.004,coat,blade);
  part(0,.018,pitch*.43,w-.285,.007,.014,coat,blade);
 }
 }
 blades.forEach(b=>b.rotation.x=a);
 sun.position.set(-9*Math.cos(s),15*Math.sin(s),-12*Math.cos(s));
 const pitch=top?1.565:.48,aspect=W/H;
 camera.aspect=aspect;camera.updateProjectionMatrix();
 const span=Math.hypot(w+.74,d+.74),distance=Math.max(span/(.49*aspect),(span*Math.sin(pitch)+2.75*Math.cos(pitch))/.385)+1;
 camera.position.set(Math.sin(yaw)*Math.cos(pitch)*distance,1.3+Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance);
 camera.lookAt(0,1.3,0);camera.setViewOffset(W,H,0,-H*.06,W,H);renderer.render(scene,camera);last=state
 }
}
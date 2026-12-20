import * as T from '../../../../assets/vendor/three/three.module.min.js'
import {dist,mix} from './shell.mjs'

// Small CPU fallback for browsers with GPU rendering disabled. Clip the same
// room surfaces to the eye plane before projecting them with the Three camera.
export function project(faces,cam,c,W,H){
 cam.updateMatrixWorld()
 const paint=[]
 for(const face of faces){
   const v=face.pts.map(p=>p.clone().applyMatrix4(cam.matrixWorldInverse))
   const poly=[]
   for(let i=0;i<v.length;i++){
     const a=v[i],b=v[(i+1)%v.length]
     if(a.z<-.04)poly.push(a)
     if((a.z<-.04)!==(b.z<-.04))poly.push(a.clone().lerp(b,(-.04-a.z)/(b.z-a.z)))
   }
   if(poly.length<3)continue
   const depth=poly.reduce((s,p)=>s-p.z,0)/poly.length
   let points=poly.map(p=>p.applyMatrix4(cam.projectionMatrix))
   if(['x','y'].some(k=>points.every(p=>p[k]<-1)||points.every(p=>p[k]>1)))continue
   // Bound raster work as faces cross the eye. Near-plane clipping alone
   // can leave polygons several hundred screen widths across on mobile.
   for(const k of ['x','y'])for(const sign of [-1,1]){
     const clipped=[]
     for(let j=0;j<points.length;j++){
       const a=points[j],b=points[(j+1)%points.length],x=sign*a[k],z=sign*b[k]
       if(x<=1)clipped.push(a)
       if((x<=1)!==(z<=1))clipped.push(a.clone().lerp(b,(1-x)/(z-x)))
     }
     points=clipped
   }
   if(points.length<3)continue
   paint.push({d:face.ground?depth+1e5:depth,col:face.col,points})
 }
 const bg=c.createLinearGradient(0,0,0,H)
 bg.addColorStop(0,'#a9cada');bg.addColorStop(.54,'#eaf0e4');bg.addColorStop(.55,'#afba9d');bg.addColorStop(1,'#89967b')
 c.fillStyle=bg;c.fillRect(0,0,W,H)
 for(const f of paint.sort((a,b)=>b.d-a.d)){
   c.beginPath()
   for(const p of f.points)c.lineTo((1+p.x)*W/2,(1-p.y)*H/2)
   c.closePath();c.fillStyle=f.col;c.fill();c.lineWidth=.7;c.strokeStyle=f.col;c.stroke()
 }
}
export function shellScene(model,soft,walk=false){
 const scene=new T.Scene(),faces=[]
 scene.background=new T.Color(0xd9e4e6)
 const [[x0,x1],[z0,z1]]=model.bounds
 const X=(x1+x0)/2,Z=(z1+z0)/2,R=Math.hypot(x1-x0,z1-z0)
 const shades={wall:0xf4efe2,timber:0x8f5c39,glass:0x94c1c8,base:0xd1cebe,lawn:0x879479}
 const mats={},box=new T.BoxGeometry()
 function block([a,b],y,h,w,type,ground=false){
  const l=dist(a,b), angle=-Math.atan2(b[1]-a[1],b[0]-a[0])
  const mid=mix(a,b,.5)
  const colour=shades[type]??type
  if(soft){
    const c=new T.Color(colour),vec=new T.Vector3(0,1,0)
    const count=ground?1:Math.min(90,Math.ceil(l/.45))
    for(let j=0;j<count;j++){
      const corners=[]
      for(const s of [0,1])for(const u of [-1,1])for(const v of [0,1])
        corners.push(new T.Vector3(l*((j+v)/count-.5),s*h,u*w/2).applyAxisAngle(vec,angle).add(new T.Vector3(mid[0],y,mid[1])))
      const sides=[[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5],[0,1,3,2]]
      for(const [i,f] of sides.entries()){
        if((ground&&i!==(y>0?5:0))||(i===3&&j)||(i===4&&j<count-1))continue
        faces.push({pts:f.map(k=>corners[k]),col:c.clone().multiplyScalar([1,.85,.79,.63,.71,.6][i]).getStyle(),ground})
      }
    }
    return
  }
  const mat=mats[type]??=new T.MeshStandardMaterial({color:colour,roughness:.8,transparent:type==='glass',opacity:type==='glass'?.37:1})
  const obj=new T.Mesh(box,mat)
  obj.position.set(mid[0],y+h/2,mid[1]);obj.scale.set(l,h,w);obj.rotation.y=angle
  obj.receiveShadow=true;obj.castShadow=!ground&&type!=='glass'
  scene.add(obj)
 }
 if(!soft)block([[X-2*R,Z],[X+2*R,Z]],-.25,.09,4*R,'lawn',true)
 const n=Math.min(160,Math.ceil((z1-z0)/.19)),bw=(z1-z0)/n
 for(let j=0;j<n;j++){
   const z=z0+(j+.5)*bw
   block([[x0,z],[x1,z]],-.14,.14,bw-.001,[0xcfab84,0xc4a17c,0xc7a381,0xd2b08b,0xc9a584,0xc6a27e,0xcfad88][j%7],true)
 }
 if(walk){
   const height=Math.max(...model.pieces.map(p=>p.y+p.h))
   block([[x0,Z],[x1,Z]],height,.12,z1-z0,0xe8e5db,true)
 }
 for(const p of model.pieces){
   block(p.line,p.y,p.h,p.depth,p.kind)
   if(!p.y&&p.kind==='wall')block(p.line,0,.092,p.depth+.025,'base')
 }
 scene.add(new T.HemisphereLight(0xfff9ee,0xe4d6bd,1.75))
 const key=new T.DirectionalLight(0xffefd1,2.05);key.position.set(X+R,1.55*R,Z-.55*R);key.target.position.set(X,0,Z)
 key.castShadow=true;Object.assign(key.shadow.camera,{left:-R,right:R,top:R,bottom:-R,near:.05,far:4*R})
 key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.018;key.shadow.bias=-.00018
 scene.add(key,key.target)
 return {scene,faces,X,Z,R,dispose(){key.shadow.dispose();box.dispose();Object.values(mats).forEach(m=>m.dispose())}}
}
export function viewer(root,keys,engine){
 let canvas=document.createElement('canvas'),gpu
 try{
  const gl=canvas.getContext('webgl2',{antialias:true})
  if(gl){gpu=new T.WebGLRenderer({canvas,context:gl,antialias:true});gpu.shadowMap.enabled=true;gpu.shadowMap.type=T.PCFSoftShadowMap;gpu.shadowMap.autoUpdate=false}
 }catch{canvas=document.createElement('canvas')}
 const ctx=gpu?null:canvas.getContext('2d')
 root.append(canvas)
 const cam=new T.PerspectiveCamera(61,1,.035,2000),down=new Set()
 let built,model,walking=false,pos,yaw,pitch,zoom,grab,frame,last,active=false
 function draw(){
  if(!active)return
  const {X,Z,R,scene,faces}=built
  if(walking){
   cam.position.set(pos[0],1.55,pos[1]);cam.rotation.set(pitch,yaw,0,'YXZ')
  }else{
   const range=R*zoom/Math.min(1,cam.aspect)
   cam.position.set(X+range*Math.sin(yaw)*Math.cos(pitch),1+range*Math.sin(pitch),Z+range*Math.cos(yaw)*Math.cos(pitch));cam.lookAt(X,1,Z)
  }
  if(gpu)gpu.render(scene,cam)
  else project(faces,cam,ctx,canvas.width,canvas.height)
 }
 function resize(){
  if(!active||!root.clientWidth||!root.clientHeight)return
  const ratio=Math.min(1.65,devicePixelRatio),W=root.clientWidth,H=root.clientHeight
  cam.aspect=W/H;cam.updateProjectionMatrix()
  if(gpu){gpu.setPixelRatio(ratio);gpu.setSize(W,H,false)}
  else{canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio)}
  draw()
 }
 new ResizeObserver(resize).observe(root)
 function reset(i=0){
  pos=model.starts[i];yaw=walking?0:.43;pitch=walking?-.08:.87;zoom=1.05
  draw()
 }
 canvas.onpointerdown=e=>{grab=e;canvas.setPointerCapture(e.pointerId)}
 canvas.onlostpointercapture=()=>grab=null
 canvas.onpointermove=e=>{
   if(!grab||grab.pointerId!==e.pointerId)return
   yaw-=(e.clientX-grab.clientX)*.006
   pitch=Math.max(walking?-1.32:.12,Math.min(walking?1.32:1.56,pitch+(e.clientY-grab.clientY)*(walking?-.005:.005)))
   grab=e;draw()
 }
 canvas.onwheel=e=>{if(!walking){e.preventDefault();zoom=Math.min(3,Math.max(.38,zoom*Math.exp(e.deltaY*.001)));draw()}}
 const map={w:'0,-1',s:'0,1',a:'-1,0',d:'1,0',arrowup:'0,-1',arrowdown:'0,1',arrowleft:'-1,0',arrowright:'1,0'}
 function motion(t){
  frame=0
  if(!active||!walking||!down.size)return
  const dt=Math.min(.08,(t-last)/1000);last=t
  let x=0,z=0
  for(const k of down){let [a,b]=k.split(',').map(Number);x+=a;z+=b}
  const scale=1.5*dt/Math.max(1,Math.hypot(x,z))
  pos=model.move(pos,[(x*Math.cos(yaw)+z*Math.sin(yaw))*scale,(z*Math.cos(yaw)-x*Math.sin(yaw))*scale]);draw()
  frame=requestAnimationFrame(motion)
 }
 function press(k){down.add(k);if(!frame){last=performance.now();frame=requestAnimationFrame(motion)}}
 window.addEventListener('keydown',e=>{const k=map[e.key.toLowerCase()];if(active&&walking&&k&&!e.metaKey&&!e.ctrlKey){e.preventDefault();press(k)}})
 window.addEventListener('keyup',e=>down.delete(map[e.key.toLowerCase()]))
 window.addEventListener('blur',()=>down.clear())
 for(const b of keys.querySelectorAll('button')){
   b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(b.dataset.d)}
   b.onlostpointercapture=()=>down.delete(b.dataset.d)
 }
 return {reset,close(){active=false;down.clear();built?.dispose();built=null},
 open(m,walk){built?.dispose();down.clear();model=m;walking=walk;built=shellScene(m,!gpu,walk);if(gpu)gpu.shadowMap.needsUpdate=true
  engine.textContent=gpu?'Three.js · WebGL 2':'Three.js · simplified CPU view'
  active=true;reset();resize()}}
}

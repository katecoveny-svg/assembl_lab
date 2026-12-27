import {architecturalDetail} from '../../shared/rendering/architecture.mjs?v=1'
import {createTakeoff} from '../shared/measure.mjs'
// Dimensions are in metres. The three floor datums leave an open slot
// between the bedroom plinth and the uphill retaining wall.
import { interiors } from './interiors.mjs?v=light20'
import { RoundedBoxGeometry } from '/assets/vendor/three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from '/assets/vendor/three/addons/utils/BufferGeometryUtils.js'

// Every visitor gets the same shapes, to the last corner: the light in light/ was followed through exactly these (light-tools/), and each
// corner has its own number in it.
export function house({T,scene,renderer,camera,tex,low:phone,shadow,followed}){
  const low=false
  const {PI,sin,cos}=Math
  const V=(...v)=>new T.Vector3(...v)
  let seed=7510
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const asset=(name,linear=false)=>tex('/agency-home/pavilion/assets/'+name+'.webp',1,1,linear)
  const cedar=asset('cedar'),coal=asset('charred'),linen=asset('rough_linen')
  const walnut=tex('/architecture/house/materials/walnut_veneer-diff.webp')
  const concrete=asset('concrete_wall_006'),stone=asset('studio-limestone')
  const oak=tex('/architecture/house/materials/oak_veneer_01-diff.webp')
  const light={value:1},clock={value:1}
  const surface=(color,roughness,metalness=0,map=null,bumpScale=0,extra={})=>
    new T.MeshStandardMaterial({color,roughness,metalness,map,vertexColors:true,
      ...(bumpScale?{bumpMap:map,bumpScale}:{}),...extra})
  const cast=surface(0xffffff,.76,0,concrete,.004)
  const fibre=surface(0xeee6db,.7,0,linen,low?0:.002)
  const trim=surface(0x342e2b,.28,.54), bronz=surface(0xd7ac72,.31,.68)
  const clay=surface(0xffffff,.37), wood=surface(0xffffff,.46,0,walnut,.003)
  const deck=surface(0xffffff,.42,0,oak,.002)
  const fins=surface(0xffffff,.56,0,coal,.006)
  const plaster=surface(0xffffff,.85,0,null,0,{normalMap:asset('plastered_wall_04-n',true),normalScale:new T.Vector2(.28,.28)})
  const travertine=surface(0xffffff,.38,0,stone,.002)
  const glass=surface(0xabc6d0,.075,.05,null,0,{transparent:true,depthWrite:false,opacity:.115,side:T.DoubleSide,forceSinglePass:true})
  const lamp=surface(0xfff2c5,.5,0,null,0,{emissive:0xffbf79,emissiveIntensity:3})
  const fabric=surface(0xfff1d5,.85,0,linen,low?0:.004)
  const paint=surface(0xffffff,.79)
  const wool=surface(0xffffff,.95,0,linen);wool.color.setRGB(1.12,1.16,1.3)
  const glazing=new T.Group(), body=new T.Group()
  body.name='Ridge House';glazing.name='Stacking doors'
  scene.add(body,glazing)
  // Only moving panels have their own batch. Grain tracks the long edge
  // of each board. All other joins are welded into one mesh per finish.
  const movable=[],stores=new Map()
  const takeoff=createTakeoff();let takeoffId=0
  const zone=y=>y===upper?'Upper suite':y===floor?'Living level':'Wine cellar'
  const area=(group,y,w,h,basis)=>takeoff.area(group+'-'+(++takeoffId),group,zone(y),w,h,basis)
  let target=body
  const floor=3.20,upper=6.24,pod=.756
  // Place the existing detailed furniture in the new plan before batching.
  let offsetX=0,offsetZ=0,rotate=0
  // Boards lie edge to edge. The joint between two of them is drawn by the surface, so it stays a fine line however far off it is.
  let board=null
  function place(dx=0,dz=0,angle=0){offsetX=dx;offsetZ=dz;rotate=angle}
  function member(m,g,x,y,z,color=0xffffff,k=1,mapAxes=0){
    const {position:p,normal:n,uv}=g.attributes
    // Keep the existing indices on folded fabric, leaves and round stock.
    // Only flat, non-indexed stock needs a new sequence for the batch.
    if(!g.index){
      const sequence=p.count<65536?new Uint16Array(p.count):new Uint32Array(p.count)
      for(let k=0;k<p.count;k++)sequence[k]=k
      g.setIndex(new T.BufferAttribute(sequence,1))
    }
    const tint=new T.Color(color).multiplyScalar(k),colors=new Float32Array(p.count*3)
    // A stain makes timber lighter or darker. Its own colour comes from the picture of it, and is not laid on twice.
    if(m===wood||m===deck||m===cedarLining||m===fins||m.name==='oak'){
      const depth=color===0xffffff?1:Math.pow((.2126*tint.r+.7152*tint.g+.0722*tint.b)/Math.max(k,1e-6),.55)
      tint.setScalar(k*depth)
    }
    const u0=rand(),v0=rand()
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
      colors[3*i]=tint.r;colors[3*i+1]=tint.g;colors[3*i+2]=tint.b
      if(mapAxes&&(m.map||m.normalMap)){
        const h=Math.abs(n.getY(i))>.61,front=Math.abs(n.getZ(i))>.62
        let u=front||h?a:c,t=h?c:b
        if(mapAxes===2) {u=b;t=front?a:c}
        if(mapAxes===3) {u=c;t=h?a:b}
        if(m===fins&&mapAxes===2){t*=3.25;u*=.81}
        // The grain in the picture of the oak runs up it. On the floor it runs along the board.
        if(m===deck) {u=h?c:b;t=a*.62}
        uv.setXY(i,u*(m===fibre||m===fabric?2.3:m===wool?1:.54)+u0,t*(m===fibre||m===fabric?2.3:m===wool?1:.75)+v0)
      }
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    if(m===cedarLining||m===deck){
      const e=new Float32Array(p.count*4)
      for(let i=0;i<p.count;i++){e[4*i]=p.getX(i);e[4*i+1]=board?board[0]:9;e[4*i+2]=p.getZ(i);e[4*i+3]=board?board[1]:9}
      g.setAttribute('edge',new T.BufferAttribute(e,4))
    }
    g.translate(x,y,z)
    if(rotate)g.rotateY(rotate)
    if(offsetX||offsetZ)g.translate(offsetX,0,offsetZ)
    if(!stores.has(target))stores.set(target,new Map())
    const bin=stores.get(target)
    if(!bin.has(m))bin.set(m,[])
    bin.get(m).push(g)
  }
  function box(m,x,y,z,w,h,d,color=0xffffff,r=0,yaw=0,k=1){
    const g=r>(low?.028:.004)?new RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.48,h*.48,d*.48)):new T.BoxGeometry(w,h,d)
    if(yaw)g.rotateY(yaw)
    const axis=m===cast||m===plaster?1:h>w&&h>d?2:d>w?3:1
    member(m,g,x,y,z,color,k,axis)
  }
  function cylinder(m,x,y,z,r,h,c=0xffffff,rt=r,n=low?12:22){
    member(m,new T.CylinderGeometry(rt,r,h,n),x,y,z,c)
  }
  function turn(m,x,y,z,profile,c){
    member(m,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),low?14:26),x,y,z,c)
  }
  // Once painted a soft dark patch under each piece of furniture. The followed light has the real ones.
  function contact(){}
  function span(m,a,b,y,z,h,d,c){box(m,(a+b)/2,y,z,b-a,h,d,c)}
  const stop=0x1b1512
  // Folded metal pans pick up the open sky along the shallow sightline.
  // Keep the reflection broad and soften it at the standing seams.
  const asphalt=surface(0x565d60,.48,.32)
  asphalt.customProgramCacheKey=()=>'ridge-painted-tray-1'
  asphalt.onBeforeCompile=shader=>{
    shader.uniforms.roofDusk=clock
    shader.vertexShader='varying vec3 roofPoint;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nroofPoint=position;')
    shader.fragmentShader='uniform float roofDusk; varying vec3 roofPoint;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
       vec3 toEye=normalize(cameraPosition-roofPoint);
       float facing=max(0.,dot(normal,viewMatrix[1].xyz));
       float falloff=pow(1.-clamp(toEye.y,0.,1.),3.);
       float phase=roofPoint.y>7.?-10.39:-1.841;
       float pan=(roofPoint.x-phase)/.502;
       float seam=abs(fract(pan+.5)-.5);
       float bevel=1.-smoothstep(.02,.069+fwidth(pan),seam);
       float variation=sin(roofPoint.z*1.37+floor(pan+.5)*4.88);
       float strip=1.+.07*variation+.057*cos(6.283185*pan);
       vec3 skyTone=mix(vec3(.067,.105,.159),vec3(.042,.052,.058),roofDusk);
       outgoingLight*=1.-.26*bevel;
       outgoingLight+=skyTone*facing*(.39+.61*falloff)*strip*(1.-.47*bevel);
       #include <opaque_fragment>
      `)
  }
  const charcoal=surface(0x272320,.34,.28)
  const cedarLining=surface(0xffffff,.52,0,cedar,.002)
  const sheer=surface(0xfff5dc,.87,0,linen,0,{transparent:true,side:T.DoubleSide,depthWrite:false,opacity:.79,forceSinglePass:true})
  // The two drawings are the same section. Keep the three levels and
  // the stepped roof independent. Plan depths and joinery are inferred.
  const polished=surface(0xffffff,.24,0,concrete,.00048)
  // How much of the light each surface sends on. The pictures of timber and stone were all taken in different light, so each is brought to
  // what the real thing measures: walnut 0.25 0.15 0.10, oak 0.40 0.27 0.16, honed concrete 0.30 0.29 0.27.
  for(const [m,r,g,b] of [[cast,3.36,4.1,5.25],[polished,2.8,3.45,4.5],[wood,.96,1.07,1.24],[deck,1.11,1.27,1.58],[cedarLining,1.02,1.02,1.2],[plaster,.82,.82,.82],[travertine,.98,1.02,1.1]])m.color.setRGB(r,g,b)
  for(const [name,m] of Object.entries({cast,polished,fibre,trim,bronz,clay,wood,deck,fins,plaster,travertine,glass,lamp,fabric,paint,asphalt,charcoal,cedarLining,sheer,wool}))m.name=name
  const ridge=-1.62, left=-9.15, end=10.31, wing=6.32
  const ceiling=(x,y)=>y===upper?9.15:y===pod?2.865:x<ridge?5.91:5.71-.022*(x-ridge)
  const head=(x,y)=>ceiling(x,y)-y
  function raked(mat,a,b,y,z,h,d,c=0xffffff,along=1){
    const angle=Math.atan2(-.022,1)
    member(mat,new T.BoxGeometry((b-a)/Math.cos(angle),h,d).rotateZ(angle),
      (a+b)/2,5.71-.022*((a+b)/2-ridge)+y,z,c,1,along)
  }
  function lining(a,b,y,front,back,sloped=false){
    const face=y===upper?3.24:2.77,depth=front-back,mid=(front+back)/2
    const band=(m,u,v,dy,z,h,d,c)=>sloped?raked(m,u,v,dy,z,h,d,c,m===cedarLining?3:1):
      span(m,u,v,ceiling((u+v)/2,y)+dy,z,h,d,c)
    const exposed=sloped||y===upper
    if(exposed){
      band(cast,a,b,.159,mid,.254,depth)
      band(asphalt,a,b,.285,mid,.024,depth-.033)
      for(let u=a+.1;u<b-.04;u+=.502)
        box(asphalt,u,ceiling(u,y)+.307,mid,.026,.036,depth-.044)
      for(const z of [front,back]){
        band(trim,a-.012,b+.012,.17,z,.29,.05)
        band(charcoal,a,b,.021,z+.011,.038,.049)
        band(trim,a-.021,b+.021,.301,z,.034,.064)
      }
    }
    area('soffit',y,b-a,front-face,'Cedar overhang, projected area')
    const count=Math.ceil((b-a)/.224)
    for(let i=0;i<count;i++){
      const u=a+(b-a)*i/count,v=u+(b-a)/count
      board=[(v-u)/2,9]
      band(cedarLining,u,v,.019,mid,.041,depth-.046,rand()>.33?0xffecd6:0xefdac5)
    }
    board=null
    for(let x=a+.79;x<b-.28;x+=2.4)for(const z of [front-.31,1.59,-1.72]){
      const l=ceiling(x,y)
      cylinder(bronz,x,l-.008,z,.053,.015)
      cylinder(charcoal,x,l-.017,z,.044,.008)
      cylinder(lamp,x,l-.021,z,.033,.005)
    }
  }
  function slab(a,b,y,front,back,oakFrom){
    const face=y===upper?3.24:2.77,z=(front+back)/2,d=front-back
    span(cast,a,b,y-.176,z,.297,d)
    span(trim,a,b,y-.299,front,.021,.018)
    span(wood,a,b,y-.039,front,.025,.017,0x876444)
    span(cast,a,b,y-.016,(front+face)/2,.032,front-face)
    for(let u=a+1.2;u<b;u+=1.2){
      box(cast,u,y-.175,front+.001,.005,.25,.003,0x81776f)
      for(const sign of [-1,1])if(u+sign*.18<b)
        member(cast,new T.CylinderGeometry(.012,.012,.004,9).rotateX(PI*.5),u+sign*.18,y-.16,front+.002,0x776f64)
    }
    if(oakFrom>a+.22)span(polished,a,oakFrom,y-.016,(face+back)/2,.032,face-back)
    const l=Math.max(a+.208,oakFrom),r=b-.208
    area('floor',y,r-l,face-back,'Timber sleeping and study zone')
    const rows=Math.ceil((face-back)/.182),pitch=(face-back)/rows
    for(let row=0;row<rows;row++){
      const v=back+(row+.5)*pitch
      for(let u=l;u<r-.001;){
        const end=Math.min(r,u+((u===l)?1+(row%3)*.828:3.2+.45*rand()))
        board=[(end-u)/2,pitch/2]
        box(deck,(u+end)/2,y-.015,v,end-u,.03,pitch,0xffffff,0,0,.824+rand()*.247)
        u=end
      }
    }
    board=null
    for(let i=0;i<3;i++)span(trim,a+.2,b-.2,y+.005,face+.025+i*.046,.009,.009)
  }
  // High suite, supported living end, clear bridge and downhill cantilever.
  slab(left,end,floor,3.5,-3.58,wing)
  slab(-10.145,ridge,upper,3.94,-3.56,-10.145)
  lining(-10.5,ridge,upper,3.94,-3.56)
  lining(left,ridge-.01,floor,3.50,-3.58)
  lining(ridge,end,floor,3.50,-3.58,true)
  // Raked upper return. The angled foot projects beyond the living wall.
  const kick=(m,x0,y0,x1,y1,z,w,d,c)=>{
    const g=new T.BoxGeometry(w,Math.hypot(x1-x0,y1-y0),d)
    g.rotateZ(-Math.atan2(x1-x0,y1-y0))
    member(m,g,(x0+x1)/2,(y0+y1)/2,z,c,1,2)
  }
  kick(wood,-10.036,5.94,-10.393,7.246,.19,.203,7.5,0xb5835b)
  kick(fins,-10.136,5.94,-10.493,7.246,.19,.033,7.5,0x938374)
  // Split the upper return around a recessed garden window. The lower
  // reveal sits above the change of angle in the wall.
  for(const [a,b,lowY,topY] of [[-3.56,-1.21,7.21,9.191],[1.89,3.94,7.21,9.191],[-1.21,1.89,7.21,7.36],[-1.21,1.89,9.015,9.191]]){
    box(cedarLining,-10.39,(lowY+topY)/2,(a+b)/2,.21,topY-lowY,b-a,0xffecd8)
    box(fins,-10.498,(lowY+topY)/2,(a+b)/2,.031,topY-lowY,b-a)
    area('cladding',upper,b-a,topY-lowY,'Upper end around garden opening')
  }
  area('cladding',upper,7.50,Math.hypot(.357,1.306),'Raking west return')
  area('frame',upper,3.012,1.567,'Suite picture window')
  member(glass,new T.PlaneGeometry(3.012,1.567).rotateY(-PI/2),-10.398,8.1875,.34)
  for(const z of [-1.21,1.89])box(trim,-10.393,8.1875,z,.247,1.655,.092)
  for(const y of [7.36,9.015])box(trim,-10.393,y,.34,.246,.092,3.19)
  box(wood,-10.35,7.306,.34,.347,.052,3.13,0xf7d6af)
  // The return behind the raked end is closed all the way to the gable.
  for(const z of [-3.45,3.24]){
    const wedge=new T.BoxGeometry(.52,1.33,.162),pos=wedge.attributes.position
    for(let i=0;i<pos.count;i++)if(pos.getY(i)<0&&pos.getX(i)<0)pos.setX(i,.104)
    wedge.computeVertexNormals()
    member(wood,wedge,-10.22,6.571,z,0xc7996d,1,2)
    box(cedarLining,-10.201,8.18,z,.466,1.974,.162)
  }
  function endWall(x,y,sign,z0,z1,opening){
    const h=head(x,y)
    function pier(a,b,base,top){
      if(b<=a)return
      const height=top-base,z=(a+b)*.5,c=y+base+.5*height
      box(wood,x,c,z,.19,height,b-a,0xcaa37e)
      area('cladding',y,b-a,height,'Horizontal weatherboard returns')
      const rows=Math.ceil(height/.156)
      for(let i=0;i<rows;i++)box(fins,x+sign*.108,y+base+(i+.5)*height/rows,z,.039,height/rows-.005,b-a,0xfff1df,0,0,.78+.19*rand())
    }
    if(!opening){pier(z0,z1,0,h);return}
    const [a,b,base]=opening,top=h-.079
    pier(z0,a,0,h);pier(b,z1,0,h);pier(a,b,0,base);pier(a,b,top,h)
    const w=b-a-.069
    member(glass,new T.PlaneGeometry(w,top-base-.061).rotateY(sign*PI/2),x,y+.5*(base+top),.5*(a+b))
    area('frame',y,w,top-base-.061,'End window')
    for(const z of [a,b])box(trim,x,y+.5*(base+top),z,.23,top-base,.072)
    for(const level of [base,top])box(trim,x,y+level,.5*(a+b),.23,.069,b-a)
  }
  endWall(left+.096,floor,-1,-3.58,3.5,[-1.44,.38,.68])
  endWall(end-.096,floor,1,-3.58,3.5,[.55,2.24,.24])
  endWall(ridge-.096,upper,1,-3.56,3.94,[.14,2.04,.24])
  // Two windows behind the salon match the openings in section.
  const openings=[[-7.71,-5.61],[-5.381,-3.994]]
  function rearPanel(a,b,y,lo,hi){
    const n=Math.ceil((b-a)/.176),step=(b-a)/n
    const avg=hi??head((a+b)*.5,y)
    area('cladding',y,b-a,avg-lo,'Rear skin under roof profile')
    const raking=a>=ridge&&y===floor&&!hi
    if(y===floor){
      const g=new T.BoxGeometry(b-a,avg-lo,.18),v=g.attributes.position
      if(raking)for(let j=0;j<v.count;j++)if(v.getY(j)>0)v.setY(j,v.getY(j)-v.getX(j)*.022)
      member(plaster,g,(a+b)/2,y+(lo+avg)/2,-3.29,0xfff5e5,1,1)
    }
    for(let i=0;i<n;i++){
      const x=a+(i+.5)*step,h=(hi??head(x,y))-lo+.006
      if(y===upper){board=[step/2,9];box(cedarLining,x,y+lo+h/2,-3.29,step,h,.18,0xfff5e4);board=null}
      box(fins,x,y+lo+h/2,-3.482,step+.0001,h,.203,0xf7e4de,0,0,.71+.25*rand())
    }
  }
  for(const [a,b,y] of [[-10.045,ridge,upper],[left,ridge,floor],[ridge,end,floor]]){
    let start=a
    if(a===left)for(const [l,r] of openings){
      rearPanel(start,l,y,0)
      rearPanel(l,r,y,0,.623)
      rearPanel(l,r,y,2.064)
      for(const x of [l,r])box(trim,x,y+1.344,-3.365,.063,1.47,.414)
      for(const dy of [.623,2.064])span(trim,l,r,y+dy,-3.365,.062,.414)
      member(glass,new T.PlaneGeometry(r-l-.057,1.384),(l+r)/2,y+1.344,-3.367)
      area('frame',y,r-l-.057,1.384,'Garden-facing window')
      start=r
    }
    rearPanel(start,b,y,0)
    span(wood,a,b,y+.043,-3.184,.084,.032,0x997150)
    if(a===ridge)raked(lamp,a,b,-.061,-3.11,.013,.027)
    else span(lamp,a,b,ceiling((a+b)/2,y)-.061,-3.11,.013,.027)
  }
  // Infill the change of level behind the fascia and above the sliders.
  box(cedarLining,ridge-.022,5.83,-.035,.096,.254,7.086)
  raked(wood,-1.54,1.831,-.033,2.764,.091,.168,0x7e5538)
  raked(wood,2.006,4.339,-.021,2.764,.064,.168,0x7e5538)
  span(wood,-10.148,-9.961,6.039,.16,.237,7.34,0xcd976b)
  // Timber pivot leaf next to the guest room and a flush cellar hatch.
  box(trim,5.016,4.256,-3.167,1.005,2.116,.074)
  box(wood,4.995,4.252,-3.113,.932,2.089,.071,0xc59d70)
  box(bronz,5.357,4.191,-3.061,.033,.422,.053)
  box(trim,5.75,3.202,-1.391,.754,.006,.961)
  box(polished,5.75,3.205,-1.391,.728,.004,.937)
  box(bronz,5.743,3.209,-1.014,.086,.006,.041)
  // Support the uphill end and recess the concrete cellar behind the facade.
  box(cast,-5.385,1.31,-.41,7.53,3.125,5.74,0xb6afa3)
  for(let j=1;j<9;j++)span(cast,-9.15,ridge,.31*j,2.461,.005,.004,0x82776e)
  const ca=2.91,cb=8.39,ct=2.867
  const plinth=(x,w)=>box(cast,x,.558,-.36,w,4.618,4.77,0xf1eadc)
  plinth(ca+.103,.206);plinth(cb-.103,.206)
  span(cast,ca,cb,pod-.19,-.36,.38,4.77)
  span(cast,ca,cb,(ct+pod)/2,-2.64,ct-pod,.212)
  span(cast,ca,cb,(ct+pod)/2,1.928,ct-pod,.186)
  // Wall of horizontal bottle cradles on the rear concrete wall.
  for(const x of [3.23,4,4.77,5.54])box(wood,x,pod+.95,-2.28,.041,1.90,.466,0xa57755)
  for(let j=0;j<=6;j++){
    const y=pod+.095+j*.292
    span(wood,3.21,5.56,y,-2.279,.031,.471,0xbb8b68)
    if(j===6)continue
    for(let i=0;i<15;i++){
      if(rand()<.16)continue
      const x=3.32+.77*Math.floor(i/5)+(i%5)*.147
      member(clay,new T.CylinderGeometry(.046,.045,.244,low?7:12).rotateX(PI/2),x,y+.064,-2.292,rand()<.55?0x25332b:0x311e1c)
      member(bronz,new T.CylinderGeometry(.019,.04,.092,7).rotateX(PI/2),x,y+.064,-2.129,i%4?0x772b26:0xd2a465)
    }
  }
  for(const x of [3.82,6.25,7.84])cylinder(lamp,x,2.859,-1.53,.056,.014)
  for(let j=0;j<8;j++)span(wood,5.57,6.06,pod+.16+j*.255,-1.807,.042,.086,0xc09364)
  for(const x of [5.57,6.06])kick(wood,x,pod,x,ct,-1.807,.064,.092,0x946a42)
  box(trim,5.75,ct-.002,-1.391,.754,.023,.884)
  box(wood,5.75,ct-.019,-1.391,.728,.022,.804,0xb49368)
  for(const x of [-.82,1.66])cylinder(lamp,x,ct,1.16,.054,.017)
  function slats(a,b,y,z,h,spacing=.116){
    area('cladding',y,b-a,h,'Screen area, gaps included')
    const count=Math.ceil((b-a)/spacing),pitch=(b-a)/count
    span(cedarLining,a,b,y+.5*h,z-.094,h,.112,0xe1ccb0)
    for(let n=0;n<count;n++){
      const x=a+(n+.5)*pitch
      box(fins,x,y+.5*h,z,pitch-.007,h,.083,0xf3e9de,0,0,.71+.28*rand())
      box(fins,x+pitch*.41,y+.5*h,z+.052,.013,h,.057,0xbaa598)
    }
  }
  slats(-10.058,-9.868,upper,3.31,head(-9,upper))
  slats(-6.61,-4.51,upper,3.31,head(-6,upper))
  slats(-2.17,-1.816,upper,3.31,head(-2,upper))
  function panels(a,b,y,z,count,move=0){
    const w=(b-a)/count,H=y===upper?2.91:b<ridge?2.71:b<2.0?2.429:2.377
    // Let each leaf clear the other two tracks, including the bronze pulls.
    for(const h of [.021,H-.021])span(trim,a,b,y+h,z+.052,.041,.172)
    for(let i=0;i<count;i++){
      if(move&&i!==(move>0?count-1:0)){
        target=new T.Group()
        glazing.add(target)
        movable.push([target,(move>0?count-1-i:-i)*w])
      }
      const x=a+(i+.5)*w,q=z+i*.047
      area('frame',y,w-.028,H-.082,'Front glazing pane proxy')
      member(glass,new T.PlaneGeometry(w-.028,H-.082),x,y+H/2,q)
      for(const s of [-1,1]){
        const edge=x+s*(w-.032)*.5
        box(trim,edge,y+H/2,q,.032,H-.039,.042)
        box(trim,x,y+H/2+s*(H-.076)*.5,q,w-.056,.035,.044)
        box(charcoal,edge-s*.018,y+H/2,q,.006,H-.081,.017)
        box(bronz,edge+s*.011,y+H/2,q+.022,.002,H-.077,.004,0x877559)
      }
      if(move&&i===(move>0?0:count-1)){
        const u=x-move*(w*.5-.082),sgn=move>0?-1:1
        box(bronz,u,y+1.023,q+sgn*.068,.017,.522,.024,0xffffff,.004)
        for(const h of [.788,1.259])box(bronz,u,y+h,q+sgn*.039,.02,.019,.069)
        cylinder(bronz,u,y+1.306,q+sgn*.056,.009,.016)
      }
      target=body
    }
  }
  panels(-9.868,-6.61,upper,3.24,2)
  panels(-4.51,-2.17,upper,3.24,2)
  panels(-8.944,-1.735,floor,2.769,3,-1)
  panels(-1.541,1.831,floor,2.767,3,1)
  panels(2.006,4.339,floor,2.77,2)
  // Glazed ribbon over the dark folded skirt on the long elevation.
  const sill=1.649, count=5,spacing=(10.115-4.339)/count
  slats(4.339,10.115,floor,2.84,sill,.232)
  for(let i=0;i<count;i++){
    const x=4.339+spacing*(i+.5),h=head(x,floor)-sill-.069
    const r=new T.PlaneGeometry(spacing-.029,h)
    const p=r.attributes.position
    for(let j=0;j<p.count;j++)if(p.getY(j)>0)p.setY(j,p.getY(j)-p.getX(j)*.022)
    member(glass,r,x,floor+sill+.029+h*.5,2.79)
    area('frame',floor,spacing-.029,h,'Clerestory glazing')
    for(const sign of [-1,1])box(trim,x+sign*spacing*.5,floor+sill+h*.5,2.79,.036,h+.052,.115)
  }
  span(trim,4.339,10.115,floor+sill,2.819,.063,.237)
  raked(trim,4.339,10.115,-.021,2.786,.057,.124)
  for(const x of [ridge,1.91,4.36]){
    const h=head(x,floor)
    box(trim,x,floor+.5*h,2.863,.192,h,.36)
    box(charcoal,x,floor+.5*h,3.045,.119,h,.009)
  }
  // Returns and partitions stop short of the rear opening into each room.
  for(const [x,y] of [[-4.56,upper],[wing,floor]]){
    const h=head(x,y)
    box(wood,x,y+h*.5,-1.035,.139,h,4.336,0xd2a880)
    box(wood,x,y+h*.5,2.516,.139,h,.557,0xd2a880)
    box(wood,x,y+h-.5*(h-2.074),1.684,.139,h-2.074,1.12,0xb89779)
    box(trim,x-.014,y+1.053,1.109,.178,2.106,.044)
    box(trim,x-.014,y+1.053,2.246,.178,2.106,.044)
    box(trim,x-.014,y+2.074,1.677,.178,.038,1.16)
  }
  // A gathered linen curtain is a pleated cloth, with a stitched edge and
  // a weighted hem. Its profile flares slightly as it reaches the floor.
  function drape(x,y,z,w,hand){
    const pleats=Math.round(w/.068)
    const g=new T.PlaneGeometry(1,1,pleats*(low?4:7),low?6:10)
    const {position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const s=uv.getX(i),t=uv.getY(i),r=2*PI*s*pleats+t*.59+.46*sin(t*5+s*9)
      const a=hand*s*w*(1.18-.18*t),b=.041+(head(x,y)-.076)*t+.009*sin(r+.7)*(1-t)
      p.setXYZ(i,a,b,.041*sin(r)+.016*sin(s*19+t*5))
      uv.setXY(i,s*w*2.6,t*3.76)
    }
    g.computeVertexNormals()
    member(sheer,g,x,y,z,0xfff7df)
    box(charcoal,x+hand*w*.57,ceiling(x,y)-.032,z,w*1.21,.018,.05)
  }
  for(const [x,y,z,w,s] of [[-9.84,upper,3.024,.344,1],[-6.583,upper,3.047,.258,-1],[-4.48,upper,3.06,.354,1],[-2.20,upper,3.08,.176,-1]])drape(x,y,z,w,s)
  // Stepping out from the glass leaves the whole bridge open.
  // Slender bronze rail and two dark horizontal returns, tied to posts
  // at each change in pitch. Reuse existing material batches.
  function guard(x){
    const top=(f,j)=>3.20-.183*(12*f+j)
    function link(z,h,z2,h2){
      for(const [y,r,m] of [[.94,.023,bronz],[.58,.009,trim],[.29,.009,trim]]){
        const rail=new T.BoxGeometry(.042*(r/.023),r*1.65,Math.hypot(h2-h,z2-z)+.014)
        rail.rotateX(-Math.atan2(h2-h,z2-z))
        member(m,rail,x,y+(h+h2)/2,(z2+z)/2,0xb89770,1,3)
      }
    }
    for(let f=0;f<3;f++){
      const z=3.5+4.32*f
      const neck=z+1.10
      link(z+(f?.14:0),top(f,0),neck,top(f,0))
      link(neck,top(f,0),neck+3.36,top(f,12))
      for(const j of [0,4,8,12]){
        const q=neck+.28*j,y=top(f,j)
        box(trim,x,y+.435,q,.029,1.0,.033)
        box(bronz,x,y+.017,q,.066,.034,.083)
      }
    }
    box(trim,x,3.65,3.51,.029,.985,.033)
    link(16.6,top(3,0),17.36,top(3,0))
    box(trim,x,top(3,0)+.45,17.36,.029,.98,.033)
  }
  guard(-1.267);guard(.227)
  interiors({place,takeoff,T,scene,tex,low,shadow,PI,sin,cos,V,rand,asset,cedar,coal,linen,walnut,concrete,stone,oak,
    light,clock,surface,cast,fibre,trim,bronz,clay,wood,deck,fins,plaster,travertine,glass,lamp,
    fabric,paint,wool,floor,upper,pod,member,box,cylinder,turn,contact,span,stop,shadeRoom})
  // Light. Everything but the glass is lit by what was followed through the house ahead of time (light.mjs). What is left to do here is what
  // a surface does with it: the weave of a cloth, the boards that concrete was cast in, the saw cuts in a floor.
  function shadeRoom(m,windowPane=false){
    if(windowPane){
      m.customProgramCacheKey=()=>'ridge-glass-3'
      m.onBeforeCompile=s=>{
        Object.assign(s.uniforms,{twilight:clock,coastline:panorama})
        const reflection=`
        vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
        vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
        float cosine=abs(dot(normal,normalize(vViewPosition)));
        float fresnel=.121+.879*pow(max(0.,1.-cosine),5.);
        vec2 dir=ray.xy/max(.14,ray.z)+(p.xy-vec2(.3,4.52))/22.;
        vec2 q=.5+dir*vec2(-.1953,.39065);
        float border=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
        float usable=smoothstep(.08,.44,ray.z)*smoothstep(0.,.087,border);
        vec3 land=texture2D(coastline,clamp(q,.003,.997)).rgb;
        vec3 sceneSpec=reflectedLight.indirectSpecular+reflectedLight.directSpecular;
        vec3 reflected=mix(sceneSpec*3.,land*(1.05+.55*twilight),usable);
        float shade=1.-smoothstep(-.02,.48,ray.y);
        float mullion=1.-smoothstep(0.,.045,abs(abs(fract(p.x*.9)-.5)-.5));
        float thickness=1.+.39*mullion;
        diffuseColor.a=clamp(.061*thickness+.041*shade+.87*fresnel,.104,.88);
        outgoingLight=reflected*fresnel/diffuseColor.a+
          vec3(.015,.022,.032)*(1.-.4*twilight)+sceneSpec*.64;
      `
        s.fragmentShader='uniform float twilight; uniform sampler2D coastline;\n'+s.fragmentShader.replace('#include <opaque_fragment>',reflection+'\n#include <opaque_fragment>')
      }
      return
    }
    const surfaceOf=m===fibre||m===fabric?`
        // Linen slubs and twill fade independently as their projected
        // wavelength drops below two pixels. Use the existing linen map.
        vec2 yarn=vMapUv*vec2(79.,113.);
        vec2 footprint=fwidth(yarn);
        vec2 thread=sin(6.28318*yarn)*(1.-smoothstep(vec2(.18),vec2(.49),footprint));
        float twill=sin(6.28318*(yarn.x+yarn.y)*.37)*(1.-smoothstep(.3,.99,footprint.x+footprint.y));
        float slub=texture2D(map,vMapUv*.41+vec2(.29,.17)).r;
        diffuseColor.rgb*=.898+.17*slub+.078*thread.x+.066*thread.y+.053*twill;
      `:m===cast?`
        float boards=abs(fract((place.y+.034)*4.51)-.5);
        diffuseColor.rgb*=1.-.16*(1.-smoothstep(.005,.026,boards));
      `:m===wool?`
        // Loops of yarn in rows, each row half a loop on from the last. Too far off to see one, it is only the colour of the wool.
        vec2 row=vMapUv/vec2(.0125,.0092);row.x+=.5*mod(floor(row.y),2.);
        vec2 stitch=floor(row),in_=fract(row)-.5;float seen_=1.-smoothstep(.3,.95,max(fwidth(row.x),fwidth(row.y))),luck=fract(sin(dot(stitch,vec2(12.99,78.23)))*43758.5);
        float loop=1.-smoothstep(.08,.55,length(in_*vec2(.86,1.)));
        float batch=.5+.5*sin(stitch.y*.37+2.*sin(stitch.y*.083)),worn=texture2D(map,vMapUv*.31).r/.78;
        diffuseColor.rgb=diffuse*vColor*vec3(.60,.585,.545)*mix(.93,.70+.36*loop+.16*(luck-.5),seen_)*(.955+.06*batch)*mix(1.,worn,.35);
      `:m===cedarLining||m===deck?`
        float joint=max(assemblGap(vEdge.y-abs(vEdge.x),.0034,fwidth(vEdge.x)),assemblGap(vEdge.w-abs(vEdge.z),.0026,fwidth(vEdge.z)));
        diffuseColor.rgb*=1.-.74*joint;
      `:m===polished?`
        // Ground and sealed: the picture of the concrete much quieter than a wall's, slow clouds from the pour, and the fine stone in it.
        // Saw cuts line up with the structure. The sink and the edges have none.
        vec3 plain=diffuse*vColor*vec3(.107,.084,.061);
        float cloud=(texture2D(map,place.xz*.071+.13).g-.31)*1.1+(texture2D(map,place.zx*.19+.57).g-.31)*.7;
        vec2 grit=place.xz*190.;float near_=1.-smoothstep(.35,1.1,max(fwidth(grit.x),fwidth(grit.y))),luck=fract(sin(dot(floor(grit),vec2(12.99,78.23)))*43758.5);
        diffuseColor.rgb=mix(plain,diffuseColor.rgb,.26)*(1.+.42*cloud)*(1.+near_*(smoothstep(.93,1.,luck)*.30-smoothstep(.10,0.,luck)*.24));
        roughnessFactor=clamp(roughnessFactor+.16*cloud,.12,.36);
        float joint=max(assemblJoint(place.x+1.62,2.4,.0045),assemblJoint(place.z+.18,2.95,.0045));
        diffuseColor.rgb*=1.-.55*joint*step(.98,abs(across.y));
      `:''
    followed.lit(m,surfaceOf,{cloth:m===fibre||m===fabric||m===sheer||m===wool,floor:m===polished,boards:m===cedarLining||m===deck,detail:m===polished||m===cedarLining||m===deck?architecturalDetail:''})
  }
  for(const m of [polished,wool,sheer,cedarLining,fins,paint,cast,fibre,plaster,travertine,deck,wood,clay,fabric,trim,bronz])shadeRoom(m)
  shadeRoom(glass,true)
  for(const [root,materials] of stores){
    for(const [m,parts] of materials){
      const mesh=new T.Mesh(mergeGeometries(parts,false),m)
      mesh.name=(root===body?'':'leaf '+glazing.children.indexOf(root)+' ')+m.name
      mesh.castShadow=m!==glass&&m!==lamp&&m!==sheer
      mesh.receiveShadow=mesh.castShadow
      root.add(mesh)
      for(const g of parts)g.dispose()
    }
  }
  stores.clear()
  followed.dress([...body.children,...glazing.children.flatMap(g=>g.children)])
  // A single, wide environment view for the entire seaward facade.
  // Recapture only when the outdoor light changes. Reflection vectors
  // continue to follow the visitor with a parallax correction for the bay.
  const horizon=new T.WebGLRenderTarget(phone?640:1024,phone?320:512,{
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true
  })
  const reflector=new T.PerspectiveCamera(104,2,.066,1800)
  reflector.position.set(.3,4.52,4.02)
  reflector.lookAt(.3,4.52,10)
  const panorama={value:horizon.texture}
  let staticBay=null
  function setBay(source){staticBay=source}
  let reflectionDirty=true
  function reflections(){
    if(!reflectionDirty||!renderer)return
    // The fixed probe sees only landscape. The view-dependent glazing,
    // Fresnel and parallax still run per pixel as the visitor moves.
    if(staticBay&&staticBay.dusk===clock.value){
      panorama.value=staticBay.texture
      reflectionDirty=false
      return
    }
    panorama.value=horizon.texture
    const target=renderer.getRenderTarget(),map=renderer.shadowMap
    const needs=map.needsUpdate
    try{
      body.visible=glazing.visible=false
      map.needsUpdate=false
      renderer.setRenderTarget(horizon)
      renderer.render(scene,reflector)
      reflectionDirty=false
    }finally{
      renderer.setRenderTarget(target)
      body.visible=glazing.visible=true
      map.needsUpdate=needs
    }
  }
  return {reflections,setBay, quantities:takeoff.snapshot(),

    update({cladding,frame,sofa,floor:finish=0,dim,dusk}){
      deck.color.setRGB(...[[1.11,1.27,1.58],[1.17,1.13,1.12],[.36,.37,.51]][finish])
      fins.map=cladding===0?coal:cedar;fins.bumpMap=fins.map
      fins.color.setRGB(...[[1,.95,.92],[.87,.82,.9],[.41,.39,.48]][cladding])
      trim.color.set([0x2d2827,0xa0855f,0xf1e7d9][frame])
      fabric.color.set([0xfff7e6,0xbc653e,0x63775e][sofa])
      if(clock.value!==+dusk)reflectionDirty=true
      clock.value=+dusk
      light.value=(.37+1.03*dusk)*dim/100
      lamp.emissiveIntensity=light.value*3.1
      lamp.color.set(dim>0?0xffedd9:0xa3988f)
    },
    open(progress,refresh=true){
      for(const [panel,dx] of movable)panel.position.x=progress*dx
      if(refresh)shadow()
    },
    dispose(){horizon.dispose();staticBay?.texture.dispose()}
  }
}

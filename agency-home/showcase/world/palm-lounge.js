import {RoundedBoxGeometry,mergeGeometries} from './palm-kit.js?v=ps1'

// A crescent of reeded upholstery wraps around a pair of offset pebble tables.
export function lounge({T,group,low,tex,swatch}){
 const pi=Math.PI, tau=2*pi, {sin,cos,abs,pow}=Math
 const V=(...p)=>new T.Vector3(...p),up=V(0,1,0)
 const gloss=(roughness,rest={})=>new T.MeshStandardMaterial({vertexColors:true,roughness,side:T.DoubleSide,...rest})
 const matPath='/architecture/house/materials/'
 const linen={map:tex('rough_linen.webp'),normalMap:low?null:tex('rough_linen-n.webp',1,1,true),normalScale:new T.Vector2(.31,.31)}
 const materials={
  wood:gloss(.37,{map:tex(matPath+'walnut_veneer-diff.webp')}),
  stone:gloss(.44,{map:tex(matPath+'Travertine009-diff.webp')}),
  brass:gloss(.26,{metalness:.83}),
  hide:gloss(.43,{normalMap:linen.normalMap,normalScale:new T.Vector2(.125,.125)}),
  cloth:gloss(.89,linen),accent:gloss(.84,linen),rug:gloss(.9,{map:tex('studio-wool.webp')}),
  china:gloss(.25), matte:gloss(.7), glow:gloss(.49,{emissive:0xffca88,emissiveIntensity:.6})
 }
 materials.accent.color=swatch
 // One procedural alpha stamp shared by the contact penumbrae, also under
 // moving shadows when the conversation area is sheltered by the roof.
 const alpha=new Uint8Array(48*48*4)
 for(let i=0;i<48*48;i++){
  const d=((i%48-23.5)/24)**2+((Math.floor(i/48)-23.5)/24)**2
  alpha.set([255,255,255,Math.round(255*Math.max(0,1-d)**3)],4*i)
 }
 const stamp=new T.DataTexture(alpha,48,48)
 stamp.minFilter=stamp.magFilter=T.LinearFilter
 stamp.needsUpdate=true
 materials.shadow=gloss(1,{transparent:true,depthWrite:false,map:stamp,opacity:.51})
 const batches=new Map(),frame=new T.Matrix4()
 function anchor(x=0,z=0,angle=0,y=0){frame.makeRotationY(angle).setPosition(x,y,z)}
 function piece(type,g,c,x=0,y=0,z=0,us=1,vs=1,shade=null){
  const {position:p,uv}=g.attributes
  const colors=new Float32Array(p.count*3),color=new T.Color(c)
  for(let i=0;i<p.count;i++){
   const f=shade?shade(i,p.getX(i),p.getY(i),p.getZ(i)):1
   colors[i*3]=color.r*f;colors[i*3+1]=color.g*f;colors[i*3+2]=color.b*f
   uv.setXY(i,uv.getX(i)*us,uv.getY(i)*vs)
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  if(!g.index)g.setIndex(Array.from({length:p.count},(_,i)=>i))
  g.translate(x,y,z).applyMatrix4(frame)
  if(!batches.has(type))batches.set(type,[])
  batches.get(type).push(g)
 }
 function shade(x,y,z,w,d,a=0){
  const g=new T.PlaneGeometry(w,d)
  g.rotateX(-pi*.5).rotateY(a)
  piece('shadow',g,0x160d08,x,y,z)
 }
 function block(type,c,x,y,z,w,h,d,r=0,tilt=0,yaw=0,roll=0){
  const g=r?new RoundedBoxGeometry(w,h,d,low?1:2,r):new T.BoxGeometry(w,h,d)
  g.rotateX(tilt).rotateZ(roll).rotateY(yaw)
  piece(type,g,c,x,y,z,w*1.35,Math.max(h,d)*1.35)
 }
 function ell(type,c,x,y,z,w,h,d,turn=0){
  const g=new T.SphereGeometry(1,low?11:16,low?6:10)
  g.scale(w,h,d).rotateY(turn)
  piece(type,g,c,x,y,z,3*w,2*h)
 }
 function rod(type,c,a,b,r,s=r,n=low?7:10){
  const A=V(...a),B=V(...b),m=A.clone().lerp(B,.5),l=A.distanceTo(B)
  const g=new T.CylinderGeometry(s,r,l,n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,B.sub(A).normalize()))
  piece(type,g,c,...m.toArray(),5*r,l)
 }
 function tube(type,c,path,r,n,close=false){
  const cat=new T.CatmullRomCurve3(path.map(p=>V(...p)),close)
  piece(type,new T.TubeGeometry(cat,n,r,low?5:7,close),c)
 }
 function turn(type,c,x,z,section,n=low?20:30,wide=1,deep=1){
  const g=new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),n)
  g.scale(wide,1,deep)
  piece(type,g,c,x,0,z)
 }
 function grid(m,n,fn){
  const g=new T.PlaneGeometry(1,1,m,n),p=g.attributes.position
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++)p.setXYZ(j*(m+1)+i,...fn(i/m,j/n))
  g.computeVertexNormals()
  return g
 }
 const ivory=0xfff9ef,white=0xffffff,brass=0xd7a765,black=0x2b211d,teal=0x17524e
 const rootX=-4.79,rootZ=-3.19
 anchor(rootX,rootZ,.68)
 // Circular settee. Independently crowned seat pans and a softer continuous back.
 const radial=(a,r,y)=>[sin(a)*r,y,-cos(a)*r]
 const sp=(a,p)=>Math.sign(a)*pow(abs(a),p)
 function sweep(type,c,a,b,r,w,y,h,reed=0){
  const m=reed?(low?125:225):Math.ceil((b-a+1)*12),n=low?14:22
  const g=grid(m,n,(u,v)=>{
   const k=tau*v,q=sp(cos(k),.45),s=sp(sin(k),.45)
   const edge=Math.min(1,Math.min(u,1-u)*(b-a)*24)
   const seam=reed?.015*pow(.5+.5*cos(u*tau*reed),3):0
   const crown=.991+.016*sin(u*pi)-.2*(1-edge)**3
   return radial(a+(b-a)*u,r+q*(w-seam)*crown+(reed?s*.049:0),y+s*h*crown)
  })
  const shade=i=>{
   const u=(i%(m+1))/m,v=Math.floor(i/(m+1))/n
   return (.84+.16*sin(tau*v))*(1-(reed?.23*pow(.5+.5*cos(u*tau*reed),3):.21*(2*u-1)**8))
  }
  for(const end of [0,1]){
   const cap=grid(n,1,(u,v)=>{
    const i=Math.round(n*u)*(m+1)+end*m
    return V().fromBufferAttribute(g.attributes.position,i).lerp(V(...radial(end?b:a,r,y)),v).toArray()
   })
   piece(type,cap,c)
  }
  piece(type,g,c,0,0,0,(b-a)*r*1.5,(w+h)*4,shade)

 }
 for(let j=0;j<11;j++){
  const a=(j-5)*.189,[x,y,z]=radial(a,1.925,.023)
  shade(x,y,z,1.41,1.79,-a)
 }
 sweep('wood',0xb19a89,-1.06,1.06,1.945,.37,.134,.093)
 sweep('cloth',ivory,-1.1,1.1,2.303,.171,.536,.372,45)
 for(let i=0;i<4;i++){
  const a=-1.101+i*.551
  sweep('cloth',white,a,a+.548,1.796,.411,.319,.133)
  tube('cloth',0xdfd5bb,Array.from({length:10},(_,j)=>radial(a+.548*j/9,1.39,.36)),.006,16)
 }
 for(const a of [-.91,-.61,-.05,.59,.87]){
  const [x,y,z]=radial(a,1.989,.635)
  const accent=abs(a)>.8
  block(accent?'accent':'cloth',accent?white:a<-.3?0xc0ad61:a>.3?0x2e6c6c:ivory,x,y,z,.502,.435,.19,.091,-.32,-a,-.14*sin(8*a))
 }
 for(const s of [-1,1]){
  const [x,y,z]=radial(1.057*s,1.8,.52)
  block('cloth',ivory,x,y,z,.164,.301,.865,.079,0,-s*1.057)
 }
 // Slung leather lounge chairs. Tapered walnut X-frames, bentwood rails
 // and a fine welt running around the upholstered sling.
 function chair(x,z,a){
  anchor(x,z,a)
  const tan=0x873e23,mahogany=0xdfaa80
  shade(0,.024,-.025,1.61,1.66)
  for(const side of [-1,1]){
   const k=side*.394
   rod('wood',mahogany,[k,.027,-.415],[k,.556,.292],.027,.039)
   rod('wood',ivory,[k,.027,.385],[k,.565,-.245],.026,.042)
   rod('wood',ivory,[k,.278,-.186],[k,.859,-.449],.035,.028)
   for(const u of [-.415,.385]){
    rod('brass',brass,[k,.015,u],[k,.064,u],.026)
    shade(k,.025,u,.31,.27)
   }
   rod('wood',mahogany,[k,.311,.328],[k,.535,.272],.018,.017)
   rod('brass',brass,[k,.302,-.036],[k+side*.04,.302,-.036],.016)
   block('wood',white,k,.566,.014,.093,.046,.71,.02,-.018)
  }
  for(const [y,v] of [[.32,.325],[.265,-.2],[.803,-.45]])rod('wood',ivory,[-.39,y,v],[.39,y,v],.03)
  const curve=new T.CatmullRomCurve3([[0,.313,.355],[0,.382,.347],[0,.35,.185],[0,.285,-.143],[0,.356,-.265],[0,.62,-.346],[0,.82,-.456],[0,.865,-.412]].map(p=>V(...p)))
  function sling(u,v){
   const p=curve.getPoint(v),k=2*u-1,h=.019*k*k*sin(v*pi)
   return [.351*k,p.y+h,p.z+h*.65]
  }
  piece('hide',grid(14,low?18:30,sling),tan)
  for(const u of [0,1])tube('hide',0x7d4225,Array.from({length:18},(_,i)=>sling(u,i/17)),.006,24)
  block('hide',0xb85e34,0,.398,.05,.685,.115,.584,.057,-.139)
  block('hide',0xad502c,0,.631,-.242,.698,.448,.136,.067,-.309)
  block('hide',0xc56d39,0,.828,-.349,.702,.143,.174,.069,-.31)
 }
 chair(-5.73,-1.51,2.69)
 chair(-2.822,-3.18,-1.93)
 // Broad woven rug, narrow nested border.
 anchor(rootX,rootZ)
 for(const [i,c] of [0xac8a5e,0xfff4dc,0xad915d,0xffebc9].entries()){
  const inset=[0,.051,.13,.151][i]
  block('rug',c,0,.009+i*.001,0,5.21-2*inset,.016,4.85-2*inset,.006)
 }
 // Low centre tables on ogive pedestal bases.
 anchor(rootX-.17,rootZ-.04,.36)
 shade(0,.022,0,2.8,1.91)
 shade(0,.023,0,1.37,1.08)
 shade(.751,.024,.41,1.19,1.19)
 shade(.75,.311,.42,.49,.49)
 shade(.35,.412,.051,.82,.74)
 shade(-.35,.413,-.056,.53,.5)
 shade(-.108,.412,.104,.34,.34)
 turn('wood',ivory,0,0,[[0,.024],[.264,.024],[.281,.05],[.295,.242],[.33,.317],[.46,.337],[0,.35]],32,1.25,.83)
 turn('stone',white,0,0,[[0,.34],[.62,.34],[.709,.357],[.728,.378],[.723,.4],[.694,.411],[0,.411]],low?32:52,1.24,.81)
 turn('wood',ivory,.751,.41,[[0,.021],[.17,.021],[.126,.189],[.147,.247],[.415,.27],[.43,.293],[.417,.309],[0,.309]])
 for(let j=0;j<2;j++){
  const y=.43+j*.038
  block('matte',j?0xe3ae62:teal,.35,y,.051,.304,.037,.379,.002,0,j*.185)
  block('matte',ivory,.35,y,.051,.301,.03,.375,0,0,j*.185)
 }
 turn('china',teal,-.35,-.056,[[.072,.412],[.132,.47],[.139,.57],[.115,.635],[.05,.68],[.04,.787],[.047,.799],[.029,.799],[.028,.683]])
 turn('china',0xd07436,-.108,.104,[[.036,.411],[.088,.441],[.092,.512],[.044,.57],[.031,.61],[.024,.61],[.023,.561]])
 turn('brass',brass,.75,.42,[[.075,.311],[.169,.368],[.173,.388],[.146,.357],[0,.321]])
 for(let j=0;j<4;j++)ell('matte',j===1?0xd7881e:0xeec345,.753+.071*sin(1.57*j),.384,.42+.068*cos(1.57*j),.041,.041,.052,j*.65)
 // Chrome and bronze arc lamp on a vein-cut travertine foot.
 anchor(-7.605,-3.49,-.36)
 shade(0,.003,0,1.17,1.17)
 turn('stone',white,0,0,[[0,0],[.205,0],[.205,.239],[.192,.252],[0,.252]])
 tube('brass',0xae926b,[[0,.245,0],[0,1.22,0],[.055,1.79,0],[.264,2.095,0],[.633,2.198,0],[1.04,2.11,0],[1.265,1.894,0],[1.276,1.825,0]],.017,31)
 turn('brass',brass,1.276,0,[[.302,1.546],[.295,1.639],[.242,1.739],[.168,1.805],[.061,1.835],[.028,1.85],[0,1.85]])
 ell('glow',ivory,1.276,1.565,0,.293,.055,.293)
 const light=new T.PointLight(0xffbe74,.6,3.8,2)
 light.position.copy(V(1.276,1.49,0).applyMatrix4(frame));group.add(light)
 // An indoor rubber tree with broad folded leaves and fine tapered petioles.
 anchor(-7.43,-5.515,.16)
 shade(0,.002,0,1.29,1.29)
 turn('china',0xb75d2d,0,0,[[0,.001],[.184,.001],[.196,.026],[.235,.423],[.232,.462],[.211,.461],[.2,.364]])
 turn('matte',0x271c13,0,0,[[0,.423],[.214,.423]])
 const greens=[0x233d28,0x2e572b,0x3e602c,0x53642a,0x40542c]
 for(let j=0;j<3;j++){
  const ang=2.24*j+.4,len=1.67-.286*j
  function stem(h){
   const r=.053+h*.18+h*h*.12
   return [cos(ang)*r,.39+h*len,sin(ang)*r]
  }
  for(let i=0;i<6;i++)rod('wood',ivory,stem(i/6),stem((i+1)/6),.021-i*.002,.019-i*.002)
  const n=low?10:15
  for(let i=0;i<n;i++){
   const a=i*2.4+ang,base=stem(.24+.76*i/n),s=.91+.16*sin(4.41*i+j)
   const leaf=(u,v)=>{
    const t=v*2-1,w=.084*pow(Math.max(0,sin(u*pi)),.68)*t*s
    const r=.058+u*.301*s
    return [base[0]+cos(a)*r-sin(a)*w,base[1]+.033+u*(.06+.094*i/n)+.036*sin(u*pi)-.027*t*t*sin(u*pi)-.092*u**4,base[2]+sin(a)*r+cos(a)*w]
   }
   rod('matte',0x526228,base,leaf(.05,.5),.004)
   piece('matte',grid(low?5:9,low?2:4,leaf),greens[(j+i)%5],0,0,0,1,1,(k,x,y,z)=>.95+.128*sin(k*3.92))
   if(!low)tube('matte',0x697633,[0,.32,.59,.86].map(u=>leaf(u,.5)),.0012,5)
  }
 }
 for(const [type,list] of batches){
  const geom=mergeGeometries(list)
  const mesh=new T.Mesh(geom,materials[type])
  mesh.name='Conversation • '+type
  mesh.receiveShadow=type!=='shadow';mesh.castShadow=mesh.receiveShadow&&type!=='glow'&&type!=='rug'
  if(type==='shadow')mesh.renderOrder=1
  group.add(mesh)
  for(const g of list)g.dispose()
 }
 return {dispose(){stamp.dispose()},update(t,evening){light.intensity=.46+4.9*evening;materials.glow.emissiveIntensity=1+evening*2.2}}
}

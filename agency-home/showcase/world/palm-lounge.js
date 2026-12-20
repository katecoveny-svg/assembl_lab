import {pillows,upholstery} from './palm-daybed.js?v=ps7'
import {RoundedBoxGeometry,mergeGeometries} from './palm-kit.js?v=ps7'

// A crescent of reeded upholstery wraps around a pair of offset pebble tables.
export function lounge({T,group,low,tex,swatch}){
 const pi=Math.PI, tau=2*pi, {sin,cos,abs,pow}=Math
 const V=(...p)=>new T.Vector3(...p),up=V(0,1,0)
 const gloss=(roughness,rest={})=>new T.MeshStandardMaterial({vertexColors:true,roughness,side:T.DoubleSide,...rest})
 const matPath='/architecture/house/materials/'
 const linen=upholstery(T,tex)
 const materials={
  wood:gloss(.37,{map:tex(matPath+'walnut_veneer-diff.webp')}),
  stone:gloss(.44,{map:tex(matPath+'Travertine009-diff.webp')}),
  brass:gloss(.26,{metalness:.83}),
  hide:gloss(.57,{normalMap:linen.normalMap,normalScale:new T.Vector2(.63,.63)}),
  cloth:new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,...linen,roughness:.92,sheen:.44,sheenColor:new T.Color(0xe4d4bf),sheenRoughness:.81}),accent:gloss(.84,linen),rug:gloss(.9,{map:tex('studio-wool.webp')}),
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
  if(type==='hide'){
   const p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i)
    const finish=Math.cos(19*Y+22*Z)*Math.sin(53*X+12*Z)
    p.setZ(i,Z+.0027*finish);p.setY(i,Y+.002*finish)
   }
  }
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
 const puffAngles=[-.88,-.635,.081,.617,.877]
 function sweep(type,c,a,b,r,w,y,h,reed=0){
  const m=reed?(low?135:180):Math.ceil((b-a+1)*13),n=low?16:20
  const g=grid(m,n,(u,v)=>{
   const k=tau*v,q=sp(cos(k),.45),s=sp(sin(k),.45)
   const edge=Math.min(1,Math.min(u,1-u)*(b-a)*24)
   const seam=reed?.019*pow(.5+.5*cos(u*tau*reed),2):0
   const tuft=reed?.004*sin(7*u+3*s)*sin(tau*u*reed):.004*sin(19*u+7*a)*pow(abs(q),6)
   const crown=.991+.016*sin(u*pi)-.2*(1-edge)**3
   return radial(a+(b-a)*u,r+q*(w-seam+tuft)*crown+(reed?s*.049:0),y+s*h*crown+(reed?.003*sin(31*u):.012*sin(pi*u)*(1-q*q)))
  })
  const shade=i=>{
   const u=(i%(m+1))/m,v=Math.floor(i/(m+1))/n
   const side=sp(cos(tau*v),.45)
   const angle=a+(b-a)*u
   const seat=Math.max(0,1-puffAngles.reduce((d,x)=>Math.min(d,abs(x-angle)),1)*6)
   const ao=reed?1-.4*seat*Math.max(0,-side):1-.42*Math.max(0,side)*(.63+seat)
   return ao*(.78+.22*sin(tau*v))*(1-(reed?.31*pow(.5+.5*cos(u*tau*reed),2):.28*(2*u-1)**8))
  }
  for(const end of [0,1]){
   const cap=grid(n,3,(u,v)=>{
    const i=Math.round(n*u)*(m+1)+end*m
    const q=V().fromBufferAttribute(g.attributes.position,i)
    const theta=end?b:a
    const fullness=(end?1:-1)*(type==='wood'?.0001:.0036)*sin(pi*v*.5)
    q.lerp(V(...radial(theta,r,y)),v)
    return [q.x+fullness*cos(theta),q.y,q.z+fullness*sin(theta)]
   })
   const {position,uv}=cap.attributes
   for(let i=0;i<position.count;i++)uv.setXY(i,Math.hypot(position.getX(i),position.getZ(i)),position.getY(i))
   piece(type,cap,c,0,0,0,2.08,2.08,(i,x,Y)=>.67+.15*(Y-y)/h+.07*i/position.count)
  }
  if(type==='cloth'&&!reed){
   // Bind directly to rings of the cloth, including the minor creases.
   for(const sign of [-1,1]){
    const edge=Array.from({length:m+1},(_,i)=>{
     const k=(n/2+sign)*(m+1)+i
     const p=V().fromBufferAttribute(g.attributes.position,k)
     return [p.x*.998,p.y,p.z*.998]
    })
    tube('cloth',0xd6cabc,edge,.0044,m+4)
   }
  }
  piece(type,g,c,0,0,0,(b-a)*r*2.08,(w+h)*7.6,shade)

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
 }
 // Screen-printed cotton lumbar cushion. Draw the print once in cloth
 // space so the piping, folds and weave stay independent of its colour.
 const screen=document.createElement('canvas')
 screen.width=screen.height=768
 const ink=screen.getContext('2d')
 ink.scale(4,4)
 ink.fillStyle='#fae6be';ink.fillRect(0,0,192,192)
 for(let j=0;j<2;j++)for(let i=0;i<2;i++){
  const x=96*i,y=96*j
  ink.save()
  ink.beginPath();ink.rect(x,y,96,96);ink.clip()
  const colors=['#b95328','#dd852b','#f8d696','#28615a','#402919']
  colors.forEach((color,k)=>{
   ink.fillStyle=color;ink.beginPath()
   ink.arc(x+(j?96:0),y+(i?96:0),95-k*17,0,tau)
   ink.fill()
  })
  ink.restore()
 }
 const print=new T.CanvasTexture(screen)
 print.anisotropy=linen.map.anisotropy
 print.wrapS=print.wrapT=T.RepeatWrapping;print.colorSpace=T.SRGBColorSpace
 materials.cotton=gloss(.84,{...linen,map:print})
 const cushion=pillows(T,low,grid,piece,tube)
 // Two unequal clusters and a quiet space in the middle. Bias each back
 // toward the channel upholstery and leave room for its neighbour.
 const scatter=[
  [-.88,.455,.446,.21,-.44,.18,white],[-.635,.486,.39,.19,-.35,-.134,0x92a7a0],
  [.081,.57,.428,.213,-.365,-.127,ivory],[.617,.466,.452,.193,-.38,.079,0x265e61],
  [.877,.465,.397,.216,-.417,-.18,white]]
 for(const [a,w,h,d,lean,tilt,c] of scatter){
  const [x,y,z]=radial(a,1.946,.454+h*.421)
  cushion(abs(a)>.8?'accent':abs(a)<.1?'cotton':'cloth',c,x,y,z,w,h,d,lean,-a,tilt,a*6)
 }
 for(const s of [-1,1]){
  const [x,y,z]=radial(1.057*s,1.8,.52)
  block('cloth',ivory,x,y,z,.164,.301,.865,.065,0,-s*1.057)
  const welt=Array.from({length:26},(_,i)=>{
   const a=i/26*tau
   const lateral=.052*sp(cos(a),.78),k=s*1.057
   const p=radial(k,1.377,y+.117*sp(sin(a),.58))
   return [p[0]+cos(k)*lateral,p[1],p[2]+sin(k)*lateral]
  })
  tube('cloth',0xd6c3a5,welt,.0038,32,true)
 }
 // Merino throw tucked into the left cushion seam. Follow the seat
 // crown, roll over its front edge and let the folds relax at the hem.
 function blanket(u,v){
  const a=-.31+(u-.5)*.396+.025*sin(5*v+2*u)
  const drape=Math.max(0,(v-.58)/.42)
  const ripple=sin(31*u+2*v+.45*sin(8*v+6*u))+.5*sin(57*u+v*4)+.21*sin(82*u-7*v)
  const radius=1.87-.53*Math.min(1,v/.65)-.036*drape+.012*drape*ripple
  return radial(a,radius,.493+.014*ripple+.016*sin(6*u)-.383*drape+.017*sin(16*u)*drape)
 }
 piece('cloth',grid(54,26,blanket),0x467374,0,0,0,1.4,2,(i)=>{
   const row=Math.floor(i/55)
   return row===22||row===24?1.9:.91+.1*cos(i*1.7)
 })
 for(let j=0;j<44;j++){
  const [x,y,z]=blanket((j+.5)/44,1)
  tube('cloth',0xe6ded1,[[x,y,z],[x+.004,y-.024,z+.003],[x+.01*sin(j),y-.045-.009*sin(8*j),z+.006]],.003,3)
 }
 // Slung leather lounge chairs. Tapered walnut X-frames, bentwood rails
 // and a fine welt running around the upholstered sling.
 function chair(x,z,a){
  anchor(x,z,a)
  const tan=0x70402e,mahogany=0xdfaa80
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
   const p=curve.getPoint(v),k=2*u-1
   // Compression at the stitched edges and sag between the rails.
   const tuck=.005*Math.cos(41*v+4*k)*k**6
   const h=(.036*k*k-.014+tuck)*sin(v*pi)
   return [.351*k,p.y+h,p.z+h*.65]
  }
  piece('hide',grid(20,low?26:38,sling),tan)
  // Double saddle seams follow the sling curvature, inset from the welt.
  for(const side of [.025,.975]){
    const seam=Array.from({length:23},(_,i)=>sling(side,i/22))
    tube('hide',0xb78558,seam,.0021,28)
  }
  for(const u of [0,1])tube('hide',0x7d4225,Array.from({length:18},(_,i)=>sling(u,i/17)),.006,24)
  block('hide',0xb85e34,0,.398,.05,.685,.115,.584,.057,-.139)
  cushion('hide',0x985138,0,.631,-.242,.692,.452,.153,-.309,0,0,a)
  block('hide',0xc56d39,0,.828,-.349,.702,.143,.174,.069,-.31)
 }
 chair(-5.73,-1.51,2.69)
 chair(-2.822,-3.18,-1.93)
 // Broad woven rug, narrow nested border.
 anchor(rootX,rootZ)
 for(const [i,c] of [0x425e5f,0xf3edda,0x607976,0xe5daca].entries()){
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
 // Cut stems sit inside the narrow neck, each with its own folded leaves.
 for(let j=0;j<5;j++){
  const a=j*2.4,r=.121+.042*j
  const stem=t=>[-.35+r*t*t*cos(a),.775+t*(.32+.044*j),-.056+r*t*t*sin(a)]
  tube('matte',0x59492b,[stem(0),stem(.35),stem(.7),stem(1)],.0028,9)
  for(let k=0;k<9;k++){
   const [x,y,z]=stem(.21+.089*k),b=a+2.4*k,w=.018+.007*cos(k)
   const leaf=grid(5,2,(t,v)=>{
    const side=w*(2*v-1)*sin(pi*t),len=t*(.083+.014*sin(j+k))
    return [x+len*cos(b)-side*sin(b),y+.062*t-.045*t*t+abs(side)*.34,z+len*sin(b)+side*cos(b)]
   })
   piece('matte',leaf,[0x41573c,0x617150,0x76906f][k%3])
  }
 }
 // Short wool ends run along the two cut edges of the floor rug.
 anchor(rootX,rootZ)
 for(const sign of [-1,1])for(let i=0;i<112;i++){
  const x=(i-55.5)*.046
  rod('rug',0xe6dbc2,[x,.012,sign*2.412],[x+.011*sin(i),.009,sign*(2.464+.012*cos(i*4))],.005,.003,4)
 }
 // Chrome and bronze arc lamp on a vein-cut travertine foot.
 anchor(-7.605,-2.46,-.825)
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
 // Coral 800, David Trubridge • https://davidtrubridge.com/products/coral
 // Parametric interpretation of the 60 bent bamboo components. A snub
 // dodecahedron gives each piece one long finger to a pentagonal joint and
 // four shorter ones to triangular joints. All dimensions are in metres.
 const px=-4.95,py=2.13,pz=-3.22,roofPitch=.215,drop=3.08+(.65-px)*roofPitch-py
 anchor(px,pz,0,py)
 materials.bamboo=gloss(.52,{side:T.FrontSide,emissive:0xffac56,map:tex('cedar.webp')})
 materials.opal=gloss(.32,{emissive:0xffdcab})
 const axes=[up,V(0,-1,0)],centres=[],joins=[],spokes=[]
 for(let i=0;i<10;i++)axes.push(V(2*cos(pi*i/5),i%2?-1:1,2*sin(pi*i/5)).normalize())
 for(const v of axes){
  const ids=[]
  for(const w of axes)if(abs(w.dot(v)-1/Math.sqrt(5))<1e-6){
   const a=.40561097,b=.39956864
   const ray=w.clone().projectOnPlane(v).normalize().applyAxisAngle(v,b)
   ids.push(centres.length)
   centres.push(v.clone().multiplyScalar(cos(a)).addScaledVector(ray,sin(a)))
   spokes.push([])
  }
  joins.push({axis:v,ids})
 }
 const adjacent=(i,j)=>centres[i].distanceToSquared(centres[j])<.216
 for(let i=0;i<60;i++)for(let j=i+1;j<60;j++)if(adjacent(i,j)){
  for(let k=j+1;k<60;k++)if(adjacent(i,k)&&adjacent(j,k)){
   joins.push({axis:centres[i].clone().add(centres[j]).add(centres[k]).normalize(),ids:[i,j,k]})
  }
 }
 for(const {axis,ids} of joins){
  ids.forEach((id,k)=>spokes[id].push({axis,level:.3975-.0016*k}))
  rod('matte',ivory,axis.clone().multiplyScalar(.398).toArray(),axis.clone().multiplyScalar(.4).toArray(),.005,.0045,low?5:8)
 }
 const silhouettes=[],pos=[],norm=[],uv=[],index=[],shading=[]
 for(const [id,n] of centres.entries()){
  const U=spokes[id][0].axis.clone().projectOnPlane(n).normalize(),W=n.clone().cross(U)
  const polar=a=>U.clone().multiplyScalar(cos(a)).addScaledVector(W,sin(a))
  const arms=spokes[id].map(({axis,level})=>({angle:Math.atan2(axis.dot(W),axis.dot(U)),axis,level})).sort((a,b)=>a.angle-b.angle)
  const outline=[],half=.0175
  const base=n.clone().multiplyScalar(.399)
  for(let k=0;k<5;k++){
   const {angle,axis,level}=arms[k],next=arms[(k+1)%5]
   const end=axis.clone().multiplyScalar(level)
   const a=polar(angle),b=polar(angle+pi/2)
   const flank=s=>base.clone().addScaledVector(a,.053).addScaledVector(b,half*s).setLength(.398)
   outline.push(flank(-1))
   const steps=low?4:7
   for(let j=0;j<=steps;j++)outline.push(end.clone().addScaledVector(polar(angle+pi*(j/steps-.5)),half).setLength(level))
   outline.push(flank(1))
   const theta=((next.angle-angle+tau)%tau)*.5
   const gap=base.clone().addScaledVector(polar(angle+theta),half/sin(theta)+.004).setLength(.399)
   outline.push(gap)
  }
  if(n.y<.09)silhouettes.push(outline)
  // Independent normals on each face preserve the thin charred cut edges
  // without softening the bamboo. Grain runs parallel to the long finger.
  function vertex(p,d,f){
   uv.push(id*.27+p.dot(U)*2.8,id*.17+p.dot(W)*3.8)
   pos.push(...p.toArray());norm.push(...d.toArray());shading.push(f)
   return shading.length-1
  }
  const inner=p=>p.clone().addScaledVector(n,-.00148)
  const ring=[base,...outline]
  for(const inside of [false,true]){
   const start=shading.length
   for(const p of ring)vertex(inside?inner(p):p,p.clone().normalize().multiplyScalar(inside?-1:1),inside?.23:1.12+.075*sin(id*3.79))
   for(let j=0;j<outline.length;j++){
    const s=start+1+j,t=start+1+(j+1)%outline.length
    if(inside)index.push(start,t,s);else index.push(start,s,t)
   }
  }
  for(let j=0;j<outline.length;j++){
   const p=outline[j],q=outline[(j+1)%outline.length],d=q.clone().sub(p).cross(n).normalize()
   const s=vertex(p,d,.16)
   vertex(inner(p),d,.16);vertex(q,d,.16);vertex(inner(q),d,.16)
   index.push(s,s+1,s+2,s+2,s+1,s+3)
  }
 }
 const shell=new T.BufferGeometry()
 shell.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 shell.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 shell.setIndex(index)
 piece('bamboo',shell,0xffebbe,0,0,0,1,1,i=>shading[i]*2.7)
 piece('matte',new T.CylinderGeometry(.066,.066,.043,20).rotateZ(-Math.atan(roofPitch)),black,0,drop-.019,0)
 rod('matte',black,[0,.401,0],[0,drop-.023,0],.0035)
 turn('brass',brass,0,0,[[0,.388],[.023,.39],[.023,.401],[.009,.405],[.007,.421],[0,.422]])
 rod('matte',ivory,[0,.063,0],[0,.394,0],.003)
 turn('brass',brass,0,0,[[0,.039],[.021,.039],[.021,.083],[.008,.09],[0,.09]])
 ell('opal',ivory,0,0,0,.049,.051,.049)
 const pendantLight=new T.PointLight(0xffbc74,0,4.35,2)
 pendantLight.position.set(px,py,pz)
 pendantLight.name='David Trubridge • Coral 800'
 group.add(pendantLight)
 // The shade also acts as a gobo. Project the lower hemisphere of the
 // model once into a small penumbra map. This avoids six shadow passes
 // per frame and preserves sunlight and the independent floor lamp.
 let gobo=null
 {
  const mask=document.createElement('canvas')
  mask.width=mask.height=low?96:192
  const c=mask.getContext('2d')
  if(low)c.scale(.5,.5)
  c.beginPath()
  for(const outline of silhouettes){
   for(const [i,p] of outline.entries()){
    const s=96/(p.length()-p.y)
    if(i===0)c.moveTo(96+p.x*s,96+p.z*s);else c.lineTo(96+p.x*s,96+p.z*s)
   }
   c.closePath()
  }
  c.fillStyle='#fff'
  c.filter=low?'blur(1px)':'blur(1.8px)'
  c.fill()
  gobo=new T.CanvasTexture(mask)
  gobo.flipY=false
  const direct='getPointLightInfo( pointLight, geometryPosition, directLight );'
  const lighting=T.ShaderChunk.lights_fragment_begin.replace(direct,direct+`
   {
    vec3 lampView=(viewMatrix*vec4(coralPos,1.)).xyz;
    if(length(pointLight.position-lampView)<.01){
     vec3 ray=normalize((geometryPosition-lampView)*mat3(viewMatrix));
     vec2 uv=.5+.5*ray.xz/max(.25,1.-ray.y);
     float cut=texture2D(coralGobo,uv).a;
     directLight.color*=1.-cut*.7*(1.-smoothstep(-.34,0.,ray.y));
    }
   }`)
  // Grazing light picks out wool pile and subtle bends in the leather.
  materials.rug.bumpMap=materials.rug.map
  materials.rug.bumpScale=.0032
  for(const m of [materials.rug,materials.stone,materials.cloth,materials.hide,materials.accent,materials.china,materials.cotton]){
   m.onBeforeCompile=shader=>{
    shader.uniforms.coralPos={value:pendantLight.position}
    shader.uniforms.coralGobo={value:gobo}
    shader.fragmentShader='uniform sampler2D coralGobo; uniform vec3 coralPos;\n'+shader.fragmentShader.replace('#include <lights_fragment_begin>',lighting)
   }
  }
 }
 // Cloth repeats every half metre. Resolve the warp and weft only when
 // the screen has sufficient samples to avoid shimmering on a walkthrough.
 for(const m of [materials.cloth,materials.cotton,materials.accent]){
  const original=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-basket1'
  m.onBeforeCompile=function(shader,renderer){
   original.call(this,shader,renderer)
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 yarn=vMapUv*vec2(182.,204.);
    vec2 footprint=fwidth(yarn);
    vec2 resolved=1.-smoothstep(vec2(.21),vec2(.51),footprint);
    vec2 rib=cos(6.283185*yarn)*resolved;
    float over=.5+.5*sin(3.141593*yarn.x)*sin(3.141593*yarn.y);
    float twill=mix(rib.x,rib.y,over);
    diffuseColor.rgb*=1.+.108*twill+.039*min(rib.x,rib.y);
   `)
  }
 }
 let lit=true,hour=0
 function illuminate(){
  pendantLight.intensity=lit?2.4+5.4*hour:0
  materials.bamboo.emissiveIntensity=lit?.235+.225*hour:0
  materials.opal.emissiveIntensity=lit?3+3.5*hour:0
 }
 illuminate()
 for(const [type,list] of batches){
  const geom=mergeGeometries(list)
  const mesh=new T.Mesh(geom,materials[type])
  mesh.name='Conversation • '+type
  mesh.receiveShadow=type!=='shadow';mesh.castShadow=mesh.receiveShadow&&type!=='glow'&&type!=='rug'
  if(type==='shadow')mesh.renderOrder=1
  group.add(mesh)
  for(const g of list)g.dispose()
 }
 return {
  dispose(){stamp.dispose();print.dispose();gobo?.dispose()},
  setLinen(tint){materials.cloth.color.copy(tint)},
  get pendantOn(){return lit},
  pendant(on=!lit){lit=!!on;illuminate();return lit},
  update(t,evening){
   light.intensity=.46+4.9*evening
   materials.glow.emissiveIntensity=1+evening*2.2
   if(hour!==evening){hour=evening;illuminate()}
  }
 }
}

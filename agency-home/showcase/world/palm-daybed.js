import {RoundedBoxGeometry,mergeGeometries} from './palm-kit.js?v=ps1'

// A long, low bench in white oak. Local front faces +X, towards the room.
export function daybed({T,group,low,tex,swatch}){
 const pi=Math.PI, tau=2*pi, {sin,cos,abs,pow}=Math
 const V=(...p)=>new T.Vector3(...p),up=V(0,1,0)
 const gloss=(roughness,rest={})=>new T.MeshStandardMaterial({vertexColors:true,roughness,side:T.DoubleSide,...rest})
 const matPath='/architecture/house/materials/'
 const linen={map:tex('rough_linen.webp'),normalMap:low?null:tex('rough_linen-n.webp',1,1,true),normalScale:new T.Vector2(.31,.31)}
 const materials={
  wood:gloss(.37,{map:tex(matPath+'oak_veneer_01-diff.webp')}),
  stone:gloss(.44,{map:tex(matPath+'Travertine009-diff.webp')}),
  brass:gloss(.26,{metalness:.83}),
  glass:gloss(.11,{transparent:true,opacity:.36,depthWrite:false,metalness:.43,envMapIntensity:1.85}),
  cloth:gloss(.89,linen),accent:gloss(.84,linen),rug:gloss(.9,{map:tex('studio-wool.webp')}),
  glow:gloss(.76,{map:linen.map,emissive:0xffbc74,emissiveIntensity:.19})
 }
 materials.accent.color=swatch
 // A single reusable alpha mask for local contact shadows.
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
 const ivory=0xfffbf2,sand=0xd7ad82,umber=0x795d48,brass=0xb99966,green=0x446660
 anchor(-3.952,-3.451,pi/2)
 // Hand-loomed bound rug. Narrow matching bands and the warp left loose.
 block('rug',0xe4d0b7,0,.008,.746,3.34,.016,2.21,.007)
 for(const side of [-1,1]){
  for(const i of [0,1,2])block('rug',i===0?umber:0xa58e78,side*(1.588-i*.023),.016,.746,i===0?.012:.006,.002,2.18)
  const count=low?42:82
  for(let j=0;j<count;j++){
   const z=.746+2.17*(j/count-.5)
   rod('rug',0xd9c4ad,[side*1.65,.01,z],[side*(1.74+.009*sin(j*3.7)),.004,z+.014*sin(j*4.2)],.009,.006,4)
  }
 }
 // Solid oak base. Curved edges catch backlight along the rails.
 shade(0,.019,.073,4.83,2.63)
 for(const s of [-1,1]){
  block('wood',sand,0,.203,s*.443,2.53,.097,.13,.021)
  block('wood',ivory,s*1.19,.205,0,.139,.096,.783,.02)
  for(const k of [-1,1]){
   const x=s*1.053,z=k*.332
   rod('wood',sand,[x,.014,z],[x,.238,z],.054,.081,15)
   rod('brass',brass,[x,.01,z],[x,.047,z],.055,.058,12)
   shade(x,.02,z,.6,.6)
  }
 }
 for(let i=0;i<14;i++)block('wood',sand,(i-6.5)*.17,.22,0,.131,.048,.91,.007)
 block('wood',sand,.253,.526,-.474,1.958,.603,.083,.039,-.15)
 // A lightly crowned linen seat with two sewn welts along the boxing.
 const pan=new RoundedBoxGeometry(2.47,.231,.998,low?3:6,.089)
 const pos=pan.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const lift=.024*(1-(x/1.24)**2)*(1-(z/.505)**2)*Math.max(y/.116,0)
  pos.setY(i,y+lift)
  pos.setZ(i,z+.0019*sin(22*x+.6*sin(39*x))*sin(y*43))
 }
 pan.computeVertexNormals()
 piece('accent',pan,ivory,0,.354,0,3.2,1.5,(i,x,y,z)=>.87+.12*y/.12+.036*sin(x*8.9+z))
 for(const y of [.285,.417]){
  const path=[]
  for(let j=0;j<4;j++)for(let k=0;k<=5;k++){
   const t=(j+k/5)*pi/2
   path.push([(j===1||j===2?-1:1)*1.136+.096*cos(t),y,(j>=2?-1:1)*.405+.089*sin(t)])
  }
  tube('accent',0xe1d9ca,path,.0039,72,true)
 }
 // Broad, two-sided pinched pillow skins. A small gathering at each side
 // keeps the piped perimeter taut while the centre bows out from it.
 function cushion(type,c,x,y,z,w,h,d,lean,yaw,tilt,variant=0){
  const q=new T.Quaternion().setFromEuler(new T.Euler(lean,yaw,tilt,'YXZ'))
  const m=low?11:18,n=low?9:15
  function pillow(u,v,front){
   const a=2*u-1,b=2*v-1
   const f=Math.max(0,(1-a*a)*(1-b*b))
   const wrinkle=(sin(19*a+3*b+variant)+.3*sin(33*a-5*b)+sin(26*b+5*a))*f**.44*(1-f)**3
   const px=w*.5*a*(1-.062*b**4)+.012*sin(3*b+variant)
   const py=h*.5*b*(1-.084*a**4)-.021*(1-a*a)*b*b+.011*sin(a*5+variant)
   const pz=.59*d*front*(f**.34+.105*wrinkle)+.024*a*b+.013*cos(5*a+2*b+variant)
   return V(px,py,pz).applyQuaternion(q).add(V(x,y,z)).toArray()
  }
  for(const side of [-1,1]){
   const g=grid(m,n,(u,v)=>pillow(u,v,side))
   piece(type,g,c,0,0,0,w*1.7,h*1.7,(i,X,Y,Z)=>{
    const edge=Math.sin(pi*(i%(m+1))/m)*Math.sin(pi*Math.floor(i/(m+1))/n)
    return .77+.23*edge+.16*(Y-y)/h
   })
  }
  const rim=[]
  for(let j=0;j<4;j++)for(let i=0;i<7;i++){
   const t=i/7
   rim.push(pillow(j===0?t:j===2?1-t:+(j===1),j===1?t:j===3?1-t:+(j===2),1))
  }
  tube(type,c,rim,.004,low?32:56,true)
 }
 cushion('accent',ivory,-.227,.703,-.302,.955,.624,.294,-.355,-.03,.022)
 cushion('accent',ivory,.729,.705,-.295,.946,.616,.292,-.36,.046,-.036,2)
 cushion('cloth',green,.802,.653,-.063,.542,.534,.225,-.372,-.162,.142,3)
 cushion('cloth',0xffecce,.284,.613,-.03,.521,.41,.205,-.423,-.11,-.168,2)
 cushion('cloth',0xb8683e,-.495,.626,-.101,.488,.499,.186,-.266,.212,.224,1)
 // Folded wool throw. A continuous section over the eased edge and a
 // returning underside. The fringes start on the displaced edge of the cloth.
 const route=[[-.253,.492],[-.204,.505],[-.101,.516],[.043,.508],[.186,.513],[.346,.498],[.429,.486],[.473,.472],[.504,.45],[.522,.409],[.525,.32],[.531,.238],[.554,.142]]
 const rows=route.length-1,cols=low?32:58
 function cloth(u,v,lower=0){
  const i=Math.min(rows-1,Math.floor(v*rows)),f=v*rows-i
  const z=route[i][0]*(1-f)+route[i+1][0]*f
  const y=route[i][1]*(1-f)+route[i+1][1]*f
  const t=Math.max(0,Math.min(1,(v-.5)*4)),drape=.01*sin(tau*(u*4+.31*v))+.006*cos(11*u*pi+3*v)+.021*sin(3*pi*u+.66*v)
  const x=-.868+(u-.5)*.568+.037*sin(2*v+.8)+.023*cos(13*u)*v
  const bend=(drape+.012+lower)*(.65+.35*t)
  return [x,y+bend*(1-t)+(.021*sin(5*u)+.008*cos(11*u))*t,z+bend*t+.022*(.5-u)]
 }
 for(const depth of [0,-.009]){
  const g=grid(cols,rows,(u,v)=>cloth(u,v,depth))
  piece('rug',g,ivory,0,0,0,.95,1.5,i=>{
   const u=i%(cols+1),v=Math.floor(i/(cols+1))
   return u===3||u===cols-3||v===rows-1?.52:.93+.07*sin(u*.57+.21*v)
  })
 }
 for(const k of [0,1]){
  const edge=grid(rows,1,(u,v)=>cloth(k,u,-.009*v))
  piece('rug',edge,0xd9c9ad)
 }
 const tassels=low?21:36
 for(let i=0;i<tassels;i++){
  const a=cloth((i+.5)/tassels,1),[x,y,z]=a
  const b=[x+.006*sin(3*i),y-.017,z+.005]
  rod('rug',0xddd1bf,a,b,.005,.004,5)
  for(let j=-1;j<=1;j++)rod('rug',ivory,b,[b[0]+.004*j+.007*sin(i),y-.076-.008*sin(i*1.27+j*.5),b[2]+.009*sin(i*.91+j)],.003,.0023,4)
 }
 // A turned oak table with a carved fluted pedestal and softly beveled top.
 const cx=.057,cz=1.294
 shade(cx,.021,cz,2.44,1.82)
 shade(cx,.023,cz,1.29,1.07)
 turn('wood',0xcda87b,cx,cz,[[0,.018],[.26,.018],[.25,.074],[.204,.314],[.227,.346],[0,.36]],36,1.38,.89)
 const flutes=low?30:56
 for(let i=0;i<flutes;i++){
  const a=i*tau/flutes
  rod('wood',sand,[cx+.347*sin(a),.042,cz+.222*cos(a)],[cx+.273*sin(a),.33,cz+.181*cos(a)],.014,.009,6)
 }
 turn('wood',0xe9c79c,cx,cz,[[0,.339],[.343,.339],[.402,.348],[.431,.369],[.443,.393],[.439,.405],[.419,.412],[0,.412]],low?29:52,1.522,.96)
 for(const s of [-1,1]){
  const x=cx+s*.09,z=cz+s*.074
  shade(x,.414,z,.21,.21)
  turn('glass',0xc8e3df,x,z,[[0,.414],[.034,.414],[.036,.424],[.041,.525],[.039,.527],[.037,.526],[.033,.426],[0,.426]],20)
  turn('glass',0xf8faf5,x,z,[[.031,.416],[.037,.418],[.037,.424],[.03,.424]],17)
 }
 // Stacked ceramic forms and fine pleating produce a softly luminous shade.
 const lx=1.603,lz=-.21
 shade(lx,.019,lz,.9,.92)
 turn('stone',0xe8ddc8,lx,lz,[[0,.007],[.205,.007],[.212,.027],[.19,.068],[.084,.113],[.034,.15],[0,.15]])
 rod('brass',brass,[lx,.111,lz],[lx,1.54,lz],.012)
 for(let i=0;i<4;i++){
  const a=.112+i*.257,r=.107-i*.014
  turn('wood',sand,lx,lz,[[.018,a],[r*.66,a+.018],[r,a+.105],[r*.89,a+.164],[r*.58,a+.216],[.023,a+.241]])
 }
 const pleats=low?36:76
 const shell=grid(pleats*2,1,(u,v)=>{
  const r=.308-.085*v+.008*cos(pleats*tau*u)
  return [lx+r*sin(tau*u),1.289+.405*v,lz+r*cos(tau*u)]
 })
 piece('glow',shell,ivory,0,0,0,2.5,.62,i=>i%2?.89:1)
 for(const [y,r] of [[1.291,.307],[1.693,.225]]){
  const ring=Array.from({length:28},(_,i)=>[lx+sin(i*tau/28)*r,y,lz+cos(i*tau/28)*r])
  tube('cloth',sand,ring,.006,48,true)
 }
 const bulb=new T.PointLight(0xffd0a1,.52,3.2,2)
 bulb.position.copy(V(lx,1.355,lz).applyMatrix4(frame))
 group.add(bulb)
 for(const [type,list] of batches){
  const geom=mergeGeometries(list)
  const mesh=new T.Mesh(geom,materials[type])
  mesh.name='Daybed • '+type
  mesh.receiveShadow=!materials[type].transparent
  mesh.castShadow=mesh.receiveShadow&&type!=='glow'&&type!=='rug'
  if(type==='shadow')mesh.renderOrder=1
  if(type==='glass')mesh.renderOrder=2
  group.add(mesh)
  for(const g of list)g.dispose()
 }
 return {dispose(){stamp.dispose()},update(t,evening){bulb.intensity=.43+2*evening;materials.glow.emissiveIntensity=.19+evening*.89}}
}

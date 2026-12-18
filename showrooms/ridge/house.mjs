// Dimensions are in metres. The three floor datums leave an open slot
// between the bedroom plinth and the uphill retaining wall.
import { RoundedBoxGeometry } from '/assets/vendor/three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from '/assets/vendor/three/addons/utils/BufferGeometryUtils.js'

export function house({T,scene,tex,low,shadow}){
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
  const cast=surface(0xeae5e0,.76,0,concrete,.004)
  cast.color.multiplyScalar(1.43)
  const fibre=surface(0xeee6db,.7,0,linen,low?0:.002)
  const trim=surface(0x342e2b,.28,.54), bronz=surface(0xd7ac72,.31,.68)
  const clay=surface(0xffffff,.37), wood=surface(0xffe3bf,.46,0,walnut,.003)
  const deck=surface(0xffedd2,.53,0,oak,.002)
  const fins=surface(0xf4dede,.56,0,coal,.006)
  const plaster=surface(0xffffff,.85,0,null,0,{normalMap:asset('plastered_wall_04-n',true),normalScale:new T.Vector2(.28,.28)})
  const travertine=surface(0xfff4e4,.38,0,stone,.002)
  const glass=surface(0xabc6d0,.075,.05,null,0,{transparent:true,depthWrite:false,opacity:.115,side:T.DoubleSide,forceSinglePass:true})
  const lamp=surface(0xfff2c5,.5,0,null,0,{emissive:0xffbf79,emissiveIntensity:3})
  const fabric=surface(0xfff1d5,.85,0,linen,low?0:.004)
  const paint=surface(0xffffff,.79)
  const glazing=new T.Group(), body=new T.Group()
  body.name='Ridge House';glazing.name='Stacking doors'
  scene.add(body,glazing)
  const soft=new Uint8Array(64*64*2)
  for(let i=0;i<4096;i++){
    const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/31.5
    soft[2*i+1]=Math.floor(255*Math.pow(Math.max(0,1-r*r),2.6))
  }
  const occlusion=new T.DataTexture(soft,64,64,T.RGFormat)
  occlusion.magFilter=occlusion.minFilter=T.LinearFilter;occlusion.needsUpdate=true
  const shade=new T.MeshBasicMaterial({color:0x220f09,vertexColors:true,alphaMap:occlusion,transparent:true,opacity:.69,depthWrite:false})
  // Only moving panels have their own batch. Grain tracks the long edge
  // of each board. All other joins are welded into one mesh per finish.
  const movable=[],stores=new Map()
  let target=body
  const floor=3.20,upper=6.055,pod=.34
  function member(m,g,x,y,z,color=0xffffff,k=1,mapAxes=0){
    if(g.index)g=g.toNonIndexed()
    const {position:p,normal:n,uv}=g.attributes
    const tint=new T.Color(color).multiplyScalar(k),colors=new Float32Array(p.count*3)
    const u0=rand(),v0=rand()
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
      const bottom=n.getY(i)<-.7?.74:1
      const v=k===0?0:bottom*(.95+.05*n.getY(i))
      colors.set([tint.r*v,tint.g*v,tint.b*v],i*3)
      if(mapAxes&&(m.map||m.normalMap)){
        const h=Math.abs(n.getY(i))>.61,front=Math.abs(n.getZ(i))>.62
        let u=front||h?a:c,t=h?c:b
        if(mapAxes===2) {u=b;t=front?a:c}
        if(mapAxes===3) {u=c;t=h?a:b}
        if(m===fins&&mapAxes===2){t*=3.25;u*=.81}
        if(m===deck) {u=a;t=h?c:b}
        uv.setXY(i,u*(m===fibre||m===fabric?2.3:.54)+u0,t*(m===fibre||m===fabric?2.3:.75)+v0)
      }
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    g.translate(x,y,z)
    if(!stores.has(target))stores.set(target,new Map())
    const bin=stores.get(target)
    if(!bin.has(m))bin.set(m,[])
    bin.get(m).push(g)
  }
  function box(m,x,y,z,w,h,d,color=0xffffff,r=0,yaw=0,k=1){
    const g=r&&(!low||r>.028)?new RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.48,h*.48,d*.48)):new T.BoxGeometry(w,h,d)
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
  function contact(x,y,z,w,d){
    member(shade,new T.PlaneGeometry(w,d).rotateX(-PI*.5),x,y+.006,z)
  }
  function span(m,a,b,y,z,h,d,c){box(m,(a+b)/2,y,z,b-a,h,d,c)}
  const stop=0x1b1512
  // The lower and upper boxes project beyond the central pavilion.
  for(const [a,b,y,z,n] of [[-9.69,10.31,floor,3.5,7.08],[-10.5,-2,upper,3.94,7.5],[2.83,8.27,pod,3.13,6.38]]){
    const dz=z-n*.5,depth=y===pod?.45:.79
    span(cast,a,b,y-.142,dz,.254,n)
    span(deck,a+.155,b-.155,y-.013,dz,.026,n-.066)
    span(cast,a,b,y+2.65,dz,.284,n)
    span(plaster,a+.2,b-.2,y+2.489,dz-.3,.04,n-.69,0xffedd4)
    span(wood,a+.1,b-.1,y+2.482,z-.36,.04,.68)
    for(const x of [a+.108,b-.108]){
      box(cast,x,y+1.25,dz,.216,2.528,n)
      box(trim,x,y+2.797,dz,.23,.04,n+.024)
    }
    for(const zf of [z,-3.58])if(y!==pod)span(trim,a,b,y+2.8,zf,.043,.054)
    // Shutter-board joints and recessed ties pick up grazing light.
    for(const h of [-.182,2.693])span(cast,a,b,y+h,z+.004,.006,.004,0x9d9589)
    for(let x=a+.65;x<b-.12;x+=1.22){
      for(const h of [-.104,2.61])member(cast,new T.CylinderGeometry(.012,.012,.004,7).rotateX(PI*.5),x,y+h,z+.002,0x887d71)
    }
    for(let x=a+.78;x<b-.37;x+=2.4){
      for(const l of [z-.32,1.59,-1.72]){
        cylinder(trim,x,y+2.454,l,.058,.02)
        cylinder(lamp,x,y+2.44,l,.043,.012)
      }
    }
    const rear=y===pod?-2.17:-3.28
    span(plaster,a+.15,b-.15,y+1.244,rear,2.508,.16,0xfff4e4)
    span(wood,a+.15,b-.15,y+.045,rear+.088,.086,.025,0x947552)
  }
  box(cast,-5.72,.913,-.37,7.28,4.047,6.36)
  box(cast,5.555,-.65,.45,5.058,1.756,5.012)
  for(let i=0;i<8;i++){
    span(cast,-9.36,-2.08,.273+i*.341,2.815,.008,.012,0x786f64)
    for(let x=-9.08;x<-2.13;x+=1.23)
      member(cast,new T.CylinderGeometry(.015,.015,.007,7).rotateX(PI*.5),x,.448+.341*i,2.817,0x685e59)
  }
  // A deep side reveal wraps the upper volume. Each batten catches sun
  // individually. Front sliding screens are actuated as rigid assemblies.
  function slats(a,b,y,z,side=false){
    const count=Math.ceil((b-a)/.108),pitch=(b-a)/count
    const hit=(m,u,t,w,d,k)=>side?box(m,z+t,y+1.243,u,d,2.48,w,0xffffff,0,0,k):box(m,u,y+1.243,z+t,w,2.48,d,0xffffff,0,0,k)
    hit(paint,(a+b)/2,-.057,b-a,.068,.016)
    for(let n=0;n<count;n++)hit(fins,a+(n+.5)*pitch,0,pitch-.011,.071,.8+.38*rand())
  }
  slats(-7.68,-4.59,upper,3.327)
  slats(3.083,3.8,pod,2.446)
  slats(4.478,8.031,pod,2.446)
  slats(5.92,6.68,floor,2.85)
  slats(-3.46,3.94,upper,-1.85,true)
  for(const [y,x,z] of [[upper,-10.31,.23],[floor,-9.49,.01],[floor,10.12,-.03],[pod,8.065,-.05]]){
    const sign=Math.sign(x)
    if(y===floor&&sign<0)continue
    box(fins,x+sign*.22,y+1.247,z,.045,2.497,y===upper?7.41:y===pod?6.14:6.97)
  }
  function panels(a,b,y,z,count,move=0){
    const w=(b-a)/count
    for(const h of [.018,2.455])span(trim,a,b,y+h,z,.037,.16)
    for(let i=0;i<count;i++){
      if(move&&i!==(move>0?count-1:0)){
        target=new T.Group()
        glazing.add(target)
        movable.push([target,(move>0?count-1-i:-i)*w])
      }
      const x=a+(i+.5)*w,q=z+i*.039
      member(glass,new T.PlaneGeometry(w-.028,2.394),x,y+1.238,q)
      for(const s of [-1,1]){
        box(trim,x+s*(w-.032)*.5,y+1.24,q,.032,2.437,.038)
        box(trim,x,y+1.239+s*1.2,q,w-.056,.032,.044)
      }
      if(move&&i===(move>0?0:count-1)){
        const u=x-move*(w*.5-.082)
        box(bronz,u,y+1.023,q+.067,.017,.522,.024,0xffffff,.004)
        for(const h of [.788,1.259])box(bronz,u,y+h,q+.039,.02,.019,.069)
      }
      target=body
    }
  }
  panels(-10.274,-7.69,upper,3.24,2)
  panels(-4.58,-2.224,upper,3.24,2)
  panels(-9.462,-2.14,floor,2.769,3,-1)
  panels(-1.94,1.795,floor,2.767,3,1)
  panels(1.94,5.92,floor,2.77,2)
  panels(6.68,10.079,floor,2.769,2)
  panels(3.796,4.478,pod,2.39,1)
  for(const x of [-2.072,1.867,6.003])box(trim,x,floor+1.238,2.86,.191,2.475,.36)
  for(const [y,x,z] of [[upper,-6,-.12],[floor,6.19,-.156]]){
    box(plaster,x,y+1.239,z,.148,2.48,6.03,0xfff8e1)
    box(wood,x-.093,y+1.239,z,.047,2.48,5.92,0x846445)
  }
  // Recesses around the entrance and a sunlit stair opening in the slot.
  box(wood,4.218,1.734,1.28,.984,2.492,.093)
  box(bronz,4.457,1.553,1.366,.021,.693,.034)
  // Sheltered stepping stones follow the fall between the two plinths.
  for(let i=0;i<6;i++){
    const x=.42+.43*Math.sin(i*.866),z=2.35-.75*i,h=1.9-.32*z-.114*x
    box(cast,x,h-.121,z,1.42,.412,.617,0xded8c9,.025,.024*i)
    if(i%2===0){
      cylinder(trim,x-.874,h+.228,z,.041,.577)
      cylinder(lamp,x-.874,h+.479,z,.044,.031)
      cylinder(trim,x-.874,h+.516,z,.044,.043)
    }
  }
  // Kitchen. Full-height veneer, lit stone splashback, island and stools.
  box(wood,-9.068,floor+1.245,-.254,.731,2.495,5.71)
  box(travertine,-8.682,floor+1.288,-.254,.032,.8,4.03)
  for(let i=0;i<7;i++){
    const z=-1.99+.578*i
    for(const [h,u] of [[.442,.832],[2.073,.733]])box(wood,-8.56,floor+h,z,.275,u,.568,0xe7caa9,.007,0,.84+.19*rand())
    box(bronz,-8.405,floor+.806,z,.025,.02,.343)
  }
  box(lamp,-8.466,floor+1.69,-.254,.02,.015,3.94)
  box(travertine,-8.498,floor+.907,-.254,.514,.064,4.053)
  box(wood,-7.229,floor+.434,-.1,.744,.857,3.043)
  box(travertine,-7.128,floor+.895,-.1,1.102,.067,3.24,0xffffff,.016)
  box(travertine,-7.128,floor+.441,1.486,1.094,.882,.071)
  box(trim,-7.16,floor+.936,.215,.575,.012,.772)
  for(let i=0;i<3;i++){
    const z=-1.143+i*.957
    for(const a of [-1,1])for(const b of [-1,1])cylinder(trim,-6.438+.13*a,floor+.311,z+.126*b,.012,.612)
    cylinder(wood,-6.438,floor+.625,z,.219,.046)
    cylinder(fibre,-6.438,floor+.665,z,.213,.051,0xc08a55)
    contact(-6.438,floor,z,.86,.71)
  }
  function vase(x,y,z,h,r,c){
    turn(clay,x,y,z,[[0,.003],[r*.59,.003],[r,h*.32],[r*.92,h*.58],[r*.39,h*.82],[r*.44,h],[r*.34,h],[r*.3,h*.89],[0,h*.51]],c)
  }
  function globe(x,y,z,r){
    member(lamp,new T.SphereGeometry(r,16,10),x,y,z)
  }
  function tableLamp(x,y,z){
    cylinder(bronz,x,y+.024,z,.154,.041)
    cylinder(bronz,x,y+.186,z,.018,.34)
    cylinder(lamp,x,y+.375,z,.167,.205,0xffe5b1,.134)
    cylinder(bronz,x,y+.49,z,.018,.024)
  }
  function artwork(x,y,z,w,h,bias){
    box(wood,x,y,z,w+.074,h+.074,.067,0x554637,.006)
    box(fibre,x,y,z+.042,w,h,.022,0xddd5b7)
    const palette=bias?[0x4a4939,0xb68867,0x85634a,0x4e443a]:[0x6d725b,0x655546,0x38443e,0x40382a]
    for(let i=0;i<4;i++){
      const shape=new T.Shape()
      shape.moveTo(-w/2,-h/2)
      for(let j=0;j<=24;j++){
        const t=j/24
        shape.lineTo(w*(t-.5),h*(.169-.146*i+.105*sin(t*5+bias+i*3)+.063*sin(11*t-i*1.7)+.052*rand()))
      }
      shape.lineTo(w/2,-h/2)
      member(paint,new T.ShapeGeometry(shape),x,y,z+.056+.001*i,palette[i])
    }
  }
  function book(x,y,z,w,c,yaw=0){
    box(clay,x,y+.031,z,w,.06,w*.68,c,.003,yaw)
    box(fibre,x,y+.031,z,w*.977,.048,w*.684,0xe1cfb9,0,yaw)
  }
  function sofa(x,z,w,angle=0,count=2){
    const b=(m,u,h,v,W,H,D,c,r=0,pitch=0)=>{
      const g=new RoundedBoxGeometry(W,H,D,low?1:2,r)
      g.rotateX(pitch).rotateY(angle)
      member(m,g,x+u*cos(angle)+v*sin(angle),floor+h,z-u*sin(angle)+v*cos(angle),c,1,1)
    }
    contact(x,floor+.022,z,w*1.5,1.91)
    b(wood,0,.159,0,w-.18,.212,.775,0x856654,.024)
    b(fabric,0,.295,0,w,.23,.915,0xdac6ac,.092)
    b(fabric,0,.603,-.363,w,.598,.245,0xddc8a6,.097,.11)
    for(const s of [-1,1]) b(fabric,s*(w-.151)/2,.485,.021,.158,.452,.871,0xc8b698,.073)
    const q=(w-.311)/count
    for(let i=0;i<count;i++){
      const u=-.5*(w-.311)+(i+.5)*q
      b(fabric,u,.438,.058,q-.009,.165,.745,0xfff4e4,.072)
      b(fabric,u,.71,-.151,q-.018,.537,.201,0xfdf2da,.095,-.14)
    }
    if(w>1.4)b(fibre,(w-.803)*.5,.713,.033,.464,.376,.142,0x825037,.069,-.26)
  }
  box(fibre,-3.231,floor+.016,.03,4.456,.026,3.767,0xf9e3bf,.011)
  sofa(-3.782,-1.27,2.604,0,3)
  sofa(-1.322,.095,2.27,-1.58,2)
  sofa(-4.565,1.239,1.052,2.69,1)
  sofa(-2.622,1.347,.987,-2.76,1)
  contact(-3.055,floor+.033,.153,1.911,1.78)
  cylinder(wood,-3.055,floor+.237,.153,.445,.36,0xefccaa,.316)
  cylinder(wood,-3.055,floor+.438,.153,.688,.08,0xfff3d7)
  book(-3.15,floor+.478,.219,.349,0xb5a781,.14)
  vase(-2.81,floor+.479,.023,.237,.112,0x3a3126)
  artwork(-4.57,floor+1.55,-3.196,1.549,1.35,0)
  artwork(-1.813,floor+1.55,-3.196,1.549,1.35,1)
  // Low walnut credenza and ceramic pieces between the dining and living rooms.
  box(wood,1.515,floor+.377,-2.952,2.817,.538,.454,0xe2c9b3,.015)
  box(travertine,1.515,floor+.672,-2.952,2.862,.051,.493,0xffeed7,.015)
  for(let i=0;i<5;i++){
    box(wood,.389+i*.563,floor+.373,-2.711,.555,.506,.036,0xd4bfab,.008)
    cylinder(bronz,.389+i*.563,floor+.592,-2.683,.012,.023)
  }
  vase(.423,floor+.698,-2.933,.371,.106,0xb17442)
  vase(.678,floor+.698,-2.945,.195,.088,0xe2d6b7)
  book(1.58,floor+.698,-2.929,.374,0xaa9567,.04)
  tableLamp(2.516,floor+.698,-2.952)
  // A branching indoor specimen, in relief against the white return.
  vase(-.545,floor+.01,-1.233,.531,.271,0xb79f87)
  for(let j=0;j<19;j++){
    const t=j*2.399,r=.19+.31*rand(),h=.96+.927*rand()
    const u=-.545+r*cos(t),v=-1.233+r*sin(t)
    const start=V(-.545,floor+.29,-1.233),end=V(u,floor+h,v)
    const delta=end.clone().sub(start),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.clone().normalize())
    member(paint,new T.CylinderGeometry(.006,.012,delta.length(),6).applyQuaternion(q),(u-.545)/2,floor+(h+.29)/2,(v-1.233)/2,0x635a34)
    const leaf=new T.SphereGeometry(1,7,5).scale(.091,.023,.206).rotateX(.32*rand()).rotateY(PI/2-t)
    member(clay,leaf,u+.092*cos(t),floor+h,v+.092*sin(t),j%2?0x44522e:0x7a8043)
  }
  vase(-8.398,floor+.941,-1.168,.338,.092,0x7c7357)
  vase(-8.385,floor+.941,-1.469,.262,.079,0x4f382b)
  for(let i=0;i<4;i++)turn(clay,-8.377,floor+.942+.043*i,.941,[[0,0],[.062,.001],[.163,.069],[.167,.083],[.154,.08],[.075,.035],[0,.024]],0xffecd6)
  for(const z of [-.92,.19,.82]){
    box(wood,-8.618,floor+1.117,z,.042,.366,.224,0xf3d2b6,.021)
    box(wood,-8.618,floor+1.329,z,.027,.108,.063,0xf3d2b6,.014)
  }
  book(-7.012,floor+.931,-1.089,.384,0xb6ab8c,-.04)
  book(-7.018,floor+.991,-1.089,.302,0x49462b,.12)
  for(const side of [-1,1])for(const depth of [-1,1]){
    member(trim,new T.TorusGeometry(.117,.0025,4,28).rotateX(PI*.5),-7.159+.136*side,floor+.944,.215+.17*depth,0x817771)
  }
  // A single thin worktop, a turned pendant and six bentwood chairs.
  const tableX=3.69,tableZ=.041
  box(wood,tableX,floor+.755,tableZ,2.391,.07,1.019,0xffd7ae,.025)
  for(const sign of [-1,1]){
    box(wood,tableX+sign*.81,floor+.36,tableZ,.105,.717,.813)
    for(const off of [-.776,0,.776]){
      const x=tableX+off,z=tableZ+sign*.747
      for(const a of [-1,1])for(const b of [-1,1])cylinder(wood,x+.172*a,floor+.218,z+.168*b,.022,.428)
      box(wood,x,floor+.428,z,.477,.065,.463,0xe4c09c,.027)
      box(fibre,x,floor+.477,z,.453,.062,.432,0xd1baa5,.028)
      box(wood,x,floor+.69,z+sign*.21,.456,.425,.06,0xdfb78d,.025)
      contact(x,floor,z,.893,.86)
    }
  }
  for(let i=0;i<3;i++){
    const x=tableX+(i-1)*.584
    const y=floor+1.751+(i%2)*.122
    cylinder(bronz,x,(floor+2.455+y)/2,tableZ,.007,floor+2.455-y)
    cylinder(bronz,x,y+.141,tableZ,.056,.108)
    globe(x,y,tableZ,.129)
  }
  vase(tableX,floor+.791,tableZ,.214,.131,0xa4704e)
  function suite(x,y,z,w){
    const rear=z-1.014
    contact(x,y,z,3.43,3.64)
    box(fibre,x,y+.286,z,w,.38,2.125,0xc5ae98,.105)
    box(fibre,x,y+.653,rear,w+.18,1.029,.179,0xa89274,.087)
    box(fibre,x,y+.538,z,w+.032,.248,2.164,0xfffaec,.121)
    box(fibre,x,y+.668,z+.496,w+.088,.087,1.148,0xf1e2c8,.041)
    box(fibre,x,y+.731,z+.749,w+.124,.066,.452,0x988570,.03)
    for(const s of [-1,1]){
      box(fibre,x+.391*s,y+.787,z-.568,.738,.291,.535,0xfffbea,.139,.013*s)
      box(fibre,x+.256*s,y+.819,z-.304,.473,.337,.296,0xccb397,.144)
      const q=x+s*(.5*w+.394)
      box(wood,q,y+.291,z-.713,.543,.566,.551,0xedcfae,.018)
      box(wood,q,y+.429,z-.427,.512,.238,.026,0xfff9ed,.01)
      tableLamp(q,y+.575,z-.731)
      contact(q,y,z-.731,.969,.89)
    }
  }
  suite(-8.727,upper,-.185,1.801)
  suite(-3.592,upper,-.781,1.577)
  suite(8.147,floor,-.294,1.795)
  artwork(8.17,floor+1.712,-3.195,1.586,1.077,0)
  artwork(-8.727,upper+1.712,-3.195,1.586,1.077,1)
  // Analytical bounce is evaluated once in each existing material pass.
  // The three lighting zones share the same source positions and dimmer.
  function shadeRoom(m,windowPane=false){
    m.customProgramCacheKey=()=>windowPane?'ridge-window-1':m===cast?'ridge-concrete-1':'ridge-room-1'
    m.onBeforeCompile=s=>{
      s.uniforms.lampLevel=light
      s.uniforms.twilight=clock
      s.fragmentShader='uniform float lampLevel,twilight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',(windowPane?`
        vec3 r=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
        float rim=1.-abs(dot(normal,normalize(vViewPosition)));
        float horizon=smoothstep(-.21,.15,r.y);
        vec3 sky=mix(vec3(.23,.41,.59),vec3(.58,.32,.48),twilight);
        outgoingLight=.22*outgoingLight+.59*reflectedLight.indirectSpecular+sky*(.085+.475*horizon);
        diffuseColor.a=.1+.081*horizon+.62*pow(rim,4.);
      `:`
        vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
        float level=p.y>5.92?6.055:p.y>3.13?3.2:.34;
        float h=p.y-level;
        float edge=level>5.?3.33:level>1.?2.84:2.43;
        float lateral=level>5.?min(p.x+10.33,-2.15-p.x):level>1.?min(p.x+9.5,10.12-p.x):min(p.x-3.,8.09-p.x);
        float inside=smoothstep(-.12,.16,lateral)*smoothstep(-.31,.16,edge-p.z)*smoothstep(-.076,.021,h)*(1.-smoothstep(2.49,2.56,h));
        float x0=level>5.?-9.72:level>1.?-8.91:3.61;
        float x=mod(p.x-x0+1.2,2.4)-1.2;
        float z=min(abs(p.z-1.59),abs(p.z+1.72));
        float distanceToWall=min(abs(p.z+3.18),max(0.,lateral));
        vec3 worldNormal=normal*mat3(viewMatrix);
        float lit=.26+.09*worldNormal.y+.48*smoothstep(.05,.78,h);
        float occlusion=.68+.32*smoothstep(.01,.45,distanceToWall+h*.13);
        float cove=exp(-4.7*max(0.,min(h,2.47-h)));
        float pool=exp(-(.92*x*x+.67*z*z));
        float down=exp(-4.*x*x-.52*(h-1.9)*(h-1.9)) * exp(-2.3*distanceToWall);
        float strip=exp(-4.*abs(h-1.65)-3.*abs(p.x+8.64))*step(-2.32,p.z)*step(p.z,1.88);
        float glow=lit*(.29+.77*pool+1.04*down+.11*cove)+strip*.82;
        float lampHalo=exp(-1.94*length(p-vec3(2.516,4.31,-2.95)));
        glow+=lampHalo*1.18;
        if(level>5.||p.x>6.1){
          float sx=level>5.?(p.x< -6.?-8.727:-3.592):8.147;
          float dz=level>5.?(p.x< -6.?-.92:-1.52):-1.03;
          float beside=length(vec3(abs(p.x-sx)-1.264,h-.927,p.z-dz));
          glow+=1.42*exp(-2.24*beside);
        }
        float entry=exp(-3.1*abs(p.x-4.149)-.5*abs(h-1.2))*step(level,1.);
        float firefly=exp(-3.5*length(vec2(mod(p.x+1.289,2.578)-1.289,h-.94)))*smoothstep(5.8,7.6,abs(p.x));
        glow+=2.*entry+.59*firefly;
        vec3 warmth=vec3(1.,.468,.167);
        outgoingLight*=mix(1.,occlusion*(1.-.15*cove),inside);
        outgoingLight+=inside*lampLevel*warmth*glow*(diffuseColor.rgb*.91+.039)*occlusion;
        vec2 aperture=vec2(x,p.z-(level>5.?3.62:level>1.?3.18:2.81));
        float threshold=exp(-5.4*dot(aperture,aperture))*exp(-2.1*abs(h-2.46));
        outgoingLight+=lampLevel*warmth*(.25*threshold+.078*exp(-3.*abs(p.z-edge))*max(0.,worldNormal.y))*diffuseColor.rgb;
      `)+(m===cast?`
        float tone=dot(diffuseColor.rgb,vec3(.23,.67,.1));
        outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.23,.67,.1))),.39);
        outgoingLight+=vec3(.22,.218,.32)*twilight*(tone*.52+.063);
      `:'')+'\n#include <opaque_fragment>')
    }
  }
  for(const m of [fins,paint,cast,fibre,plaster,travertine,deck,wood,clay,fabric,trim,bronz])shadeRoom(m)
  shadeRoom(glass,true)
  for(const [root,materials] of stores){
    for(const [m,parts] of materials){
      const mesh=new T.Mesh(mergeGeometries(parts,false),m)
      mesh.castShadow=m!==glass&&m!==shade&&m!==lamp
      mesh.receiveShadow=mesh.castShadow
      root.add(mesh)
      for(const g of parts)g.dispose()
    }
  }
  stores.clear()
  return {
    update({cladding,frame,sofa,dim,dusk}){
      fins.map=cladding===0?coal:cedar;fins.bumpMap=fins.map
      fins.color.set([0xf1e7e3,0xdcab87,0x8f7562][cladding])
      trim.color.set([0x2d2827,0xa0855f,0xf1e7d9][frame])
      fabric.color.set([0xfff7e6,0xbc653e,0x63775e][sofa])
      clock.value=dusk
      light.value=(.37+1.03*dusk)*dim/100
      lamp.emissiveIntensity=light.value*3.1
      lamp.color.set(dim>0?0xffedd9:0xa3988f)
    },
    open(progress){
      for(const [panel,dx] of movable)panel.position.x=progress*dx
      shadow()
    },
    dispose(){occlusion.dispose()}
  }
}

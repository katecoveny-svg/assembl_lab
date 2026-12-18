// Desert courtyard. Everything shares one floor datum and a single folded
// roof line. Work in metres, with the open frontage looking down +Z.
import {RoundedBoxGeometry,mergeGeometries} from './palm-kit.js?v=ps7'

export function house({T,group,low,tex,shadow}){
  const pi=Math.PI,turn=2*pi
  const V=(...args)=>new T.Vector3(...args)
  let seed=72519
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const stain=(colour,rough=.6,metal=0,opts={})=>new T.MeshStandardMaterial({
    color:colour,roughness:rough,metalness:metal,vertexColors:true,...opts})
  const path='/architecture/house/materials/'
  const walnutMap=tex(path+'walnut_veneer-diff.webp')
  const redwood=tex('cedar.webp')
  const timber=stain(0xffc191,.43,0,{map:redwood,bumpMap:redwood,bumpScale:.004})
  const walnut=stain(0xffdfb4,.39,0,{map:walnutMap,bumpMap:walnutMap,bumpScale:.003})
  walnut.color.multiplyScalar(1.33)
  const quartz=stain(0xfff7df,.44,0,{map:tex(path+'Travertine009-diff.webp'),normalMap:tex('/agency-home/showcase/tex/limestone-nrm.webp',1,1,true),normalScale:new T.Vector2(.136,.136)})
  const ivory=stain(0xfff8e9,.79,0,{normalMap:tex('plastered_wall_04-n.webp',1,1,true),normalScale:new T.Vector2(.32,.32)})
  const rock=stain(0xffebcf,.83,0,{map:tex('studio-limestone.webp'),normalMap:tex('rock_face_03-normal.webp',1,1,true),normalScale:new T.Vector2(.58,.58)})
  const steel=stain(0x403c2d,.38,.62),brass=stain(0xeabc79,.29,.73)
  const enamel=stain(0x17191b,.28,.27)
  const glass=stain(0xb0d7cc,.055,.05,{transparent:true,depthWrite:false,opacity:.074,side:T.DoubleSide,forceSinglePass:true})
  const porcelain=stain(0xffffff,.26)
  const paint=stain(0xffffff,.77)
  const glow=stain(0xffe2b3,.56,0,{emissive:0xffb76e,emissiveIntensity:.55})
  const batches=new Map(),doorParts=new Map()
  let bin=batches
  const piece=(m,g,x,y,z,tint=1,colour=0xffffff)=>{
    if(g.index)g=g.toNonIndexed()
    const {position,normal,uv}=g.attributes
    const colors=new Float32Array(position.count*3)
    const c=new T.Color(colour).multiplyScalar(tint)
    for(let i=0;i<position.count;i++){
      const k=normal.getY(i)<-.54?.8:1
      colors[3*i]=k*c.r;colors[3*i+1]=k*c.g;colors[3*i+2]=k*c.b
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    if(!uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(position.count*2),2))
    g.translate(x,y,z)
    if(!bin.has(m))bin.set(m,[])
    bin.get(m).push(g)
  }
  // Width, height, depth. Sloping parts shear in Y so each meeting edge
  // remains plumb at the valley and all the joints close from either side.
  function box(m,x,y,z,w,h,d,r=0,tint=1,yaw=0,slope=0,colour){
    const g=r&&(!low||r>.007)?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    const {position:p,normal:n,uv}=g.attributes
    if(m.map||m.normalMap){
      const off=rand(),hop=rand()
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
        const top=Math.abs(n.getY(i))>.6,front=Math.abs(n.getZ(i))>.63
        let u=front||top?a:c,v=top?c:b
        if(m===timber){
          if(d>=w&&d>=h){u=c;v=top?a:b}
          else if(h>w){u=b;v=front?a:c}
        }
        if(m===walnut){u=front||top?a:c;v=top?c:b}
        uv.setXY(i,u*(m===walnut?.72:.49)+off,v*(m===timber?1.03:.66)+hop)
      }
    }
    if(slope)g.applyMatrix4(new T.Matrix4().set(1,0,0,0,slope,1,0,0,0,0,1,0,0,0,0,1))
    if(yaw)g.rotateY(yaw)
    piece(m,g,x,y,z,tint,colour)
  }
  function rod(m,x,y,z,r,h,rt=r,n=low?10:16,tilt=0){
    const g=new T.CylinderGeometry(rt,r,h,n)
    if(tilt)g.rotateX(tilt)
    piece(m,g,x,y,z)
  }
  function line(m,points,r,count=12){
    piece(m,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q=>V(...q))),count,r,low?6:9),0,0,0)
  }
  function vessel(x,y,z,height,width,colour,neck=.5){
    const path=[[0,0],[.66,0],[.78,.033],[.92,.18],[1,.37],[.97,.52],
      [.84,.65],[neck,.81],[neck*.91,.91],[neck,1],[neck-.14,.992],[neck-.2,.77],[0,.37]]
    piece(porcelain,new T.LatheGeometry(path.map(([r,h])=>new T.Vector2(width*r,height*h)),low?12:22),x,y,z,1,colour)
  }
  const valley=.65
  const pitch=x=>x<valley?-.215:.196
  const height=x=>3.08+(x-valley)*pitch(x)
  function rake(m,a,b,y,z,h,d,tint=1){
    const x=(a+b)*.5
    box(m,x,height(x)+y,z,b-a,h,d,0,tint,0,pitch(x))
  }
  function transom(a,b,z,bottom){
    const g=new T.PlaneGeometry(b-a,1)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const x=(a+b)*.5+p.getX(i)
      p.setXYZ(i,x,p.getY(i)>0?height(x)-.061:bottom,0)
    }
    piece(glass,g,0,0,z)
  }

  // Continuous redwood soffit and pale folded aluminium. The negative
  // reveal between the fascia and the steel edge reads as a single line.
  for(const [a,b] of [[-9.46,valley],[valley,9.46]]){
    rake(paint,a,b,.134,-3.055,.198,8.99,.033)
    rake(ivory,a,b,.245,-3.055,.03,9, .88)
    for(const z of [1.45,-7.55]){
      rake(ivory,a,b,.143,z,.205,.075)
      rake(steel,a,b,.016,z,.048,.063)
      rake(brass,a,b,-.007,z,.009,.083)
      rake(timber,a,b,-.043,z-(z>0?.084:-.084),.083,.081)
      rake(steel,a,b,.265,z,.026,.083)
      rake(steel,a,b,-.022,z,.03,.061)
    }
    const n=Math.ceil((b-a)/.144),dx=(b-a)/n
    for(let i=0;i<n;i++)rake(timber,a+dx*i+.001,a+dx*(i+1)-.001,.018,-3.055,.036,8.94,.83+.29*rand())
    for(const z of [-6.938,-.11])rake(steel,a,b,-.059,z,.118,.121)
    for(const z of [-5.77,-2.825,.618])rake(timber,a,b,-.022,z,.045,.058,.62)
  }
  for(const side of [-1,1]){
    const x=side*9.46
    box(ivory,x,height(x)+.126,-3.05,.036,.238,9.022)
    box(steel,x,height(x)+.257,-3.05,.061,.028,9.049)
    box(steel,x,height(x)-.018,-3.05,.051,.036,9.049)
  }
  // Roof beams project beyond the clerestory. Their slim I sections sit
  // directly over the columns, leaving the central walk and pool axis open.
  for(const x of [-8.396,-3.28,2.84,8.396]){
    const h=height(x)-.113
    box(steel,x,h,-3.06,.058,.164,8.94)
    for(const b of [-.078,.078])box(steel,x,h+b,-3.06,.156,.019,8.94)
    for(const z of (Math.abs(x)>8?[-6.85,-.096]:[-.096])){
      box(steel,x,h*.5,z,.103,h,.142,.005)
      box(steel,x,.022,z,.154,.044,.185,.004)
      box(brass,x,.048,z,.114,.009,.156)
    }
  }
  for(const x of [-8.89,-7.11,-5.38,-3.86,-2.12,-.4,1.51,3.58,5.31,7.14,8.9]){
    for(const z of [.95,-6.052]){
      rod(steel,x,height(x)-.007,z,.061,.02)
      rod(glow,x,height(x)-.019,z,.044,.007)
    }
  }
  for(const [a,b] of [[-8.44,valley],[valley,8.44]]){
    for(const z of [-6.89,-.056]){
      box(steel,(a+b)/2,2.82,z,b-a,.093,.106)
      const n=Math.ceil((b-a)/1.94)
      for(let i=0;i<n;i++){
        const u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n,h=height(u)-2.88
        transom(u,v,z,2.864)
        box(steel,u,2.83+h/2,z,.032,h,.056)
      }
    }
  }
  // True side panes, stacked doors on three tracks, recessed brass pulls.
  for(const s of [-1,1]){
    const x=s*8.409,h=height(x)-.139
    for(const c of [-6.86,-5.34,-3.83,-2.32,-.15])
      box(steel,x,h*.5,c,.102,h,.05)
    for(const y of [.028,2.821,h-.035])box(steel,x,y,-3.48,.103,.067,6.83)
    piece(glass,new T.PlaneGeometry(6.69,h-.086).rotateY(pi/2),x,h/2,-3.48)
    for(let i=0;i<3;i++){
      const mid=(7.74-i*.115)*s,z=.02+i*.063
      piece(glass,new T.PlaneGeometry(1.269,2.701),mid,1.393,z)
      for(const j of [-1,1]){
        box(steel,mid+.641*j,1.394,z,.035,2.766,.046)
        box(steel,mid,1.394+j*1.362,z,1.313,.044,.046)
      }
      box(steel,4.92*s,.003,z,6.87,.005,.018)
      if(i===2){
        const u=mid-s*.583
        box(brass,u,1.07,z+.065,.019,.605,.027,.003)
        for(const y of [.79,1.35])box(brass,u,y,z+.042,.024,.024,.052)
      }
    }
    // Perforated concrete elbows rotate in pairs to form an open sunburst.
    // Square webs carry the cap. Real voids let slivers of sunlight through.
    const a=8.501*s,k=.407
    for(let j=0;j<=6;j++){
      box(ivory,a,j*k+.028,-.89,.204,.055,7*k+.055,0,.9)
      if(j===6)break
      for(let i=0;i<=7;i++){
        const c=-.89+k*(i-3.5)
        box(ivory,a,j*k+k*.5+.028,c,.204,k-.055,.055)
        if(i===7)continue
        const angle=((j&1)?2:0)+((i+j)&1?1:0)
        const x=a,y=j*k+.028+k*.5,z=c+k*.5
        // A tube with flat ends, rotated to face outwards.
        const profile=[.119,.128,.17,.18,.18,.17,.128,.119,.119]
        const offsets=[-.077,-.087,-.087,-.078,.078,.087,.087,.077,-.077]
        const part=new T.LatheGeometry(profile.map((r,n)=>new T.Vector2(r,offsets[n])),low?10:16)
        piece(ivory,part.rotateZ(pi/2),x,y,z,.864+.118*rand())
        for(const d of [0,1]){
          const t=angle*pi*.5+d*pi*.5+pi*.25
          piece(ivory,new T.BoxGeometry(.163,.085,.038).rotateX(t),x,y+.202*Math.cos(t),z+.202*Math.sin(t),.9)
        }
      }
    }
    box(quartz,a,2.514,-.89,.232,.057,2.938,.004)
  }

  // The pivot door opens into a recessed arrival garden. Sidelights and a
  // bronze screen frame the long view to the water from the back threshold.
  for(const x of [-1.28,-.755,.755,1.28])box(steel,x,1.397,-6.917,.058,2.794,.124)
  for(const s of [-1,1])piece(glass,new T.PlaneGeometry(.474,2.72),s*1.018,1.4,-6.918)
  box(steel,0,2.752,-6.93,2.576,.078,.146)
  const angle=1.19,dx=Math.cos(angle),dz=-Math.sin(angle)
  const door=(m,u,b,n,w,h,d,colour)=>box(m,-.728+dx*u-dz*n,b,-6.891+dz*u+dx*n,w,h,d,.004,1,angle,0,colour)
  door(paint,.733,1.352,0,1.466,2.694,.077,0xed571c)
  for(const y of [.535,1.07,1.605,2.14])door(paint,.733,y,.039,1.46,.009,.006,0x943014)
  door(brass,1.315,1.125,.116,.034,1.183,.037)
  for(const y of [.601,1.668])door(brass,1.315,y,.082,.039,.042,.067)

  // Honed split-face chimney. Each bed is a separate course with staggered
  // joints, offset faces and a recessed dark fire box on the room side.
  box(ivory,-4.876,1.403,-6.921,7.102,2.806,.159)
  const chimney=-5.796
  box(rock,chimney,2.889,-6.946,2.076,5.778,.703,0,.39)
  box(steel,chimney,5.825,-6.946,2.184,.128,.912,.006)
  box(steel,chimney,5.941,-6.946,1.592,.112,.64)
  box(steel,chimney,6.021,-6.946,1.729,.047,.742)
  const course=5.77/32
  function blocks(a,b,y){
    const n=Math.ceil((b-a)/.48)
    let start=a
    for(let j=0;j<n;j++){
      const end=j===n-1?b:a+(b-a)*(j+1+(rand()-.5)*.59)/n
      const length=end-start-.009,d=.148+.042*rand()
      const g=low?new T.BoxGeometry(length,course-.009,d):new RoundedBoxGeometry(length,course-.009,d,1,.017)
      const {position:p,uv}=g.attributes
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),q=p.getY(i),z=p.getZ(i)
        p.setZ(i,z+.008*Math.sin(41*x+13*q)+.01*Math.sin(q*15+x*21))
        uv.setXY(i,(start+x)*.55,y+q)
      }
      piece(rock,g,chimney+(start+end)*.5,y,-6.638+d*.5,.67+.29*rand())
      start=end
    }
  }
  for(let j=0;j<32;j++){
    const y=course*(j+.5)
    if(j<2||j>=6)blocks(-1.111,1.111,y)
    else for(const s of [-1,1])blocks(s<0?-1.111:.802,s<0?-.802:1.111,y)
    for(const s of [-1,1])box(rock,chimney+1.05*s,y,-7,.123,course-.009,.761,.008,.45+.35*rand())
    box(rock,chimney,y,-7.365,2.197,course-.008,.093,0,.57+.26*rand())
  }
  box(paint,chimney,.721,-6.579,1.62,.759,.049,0,.006)
  for(const s of [-1,1]){
    box(steel,chimney+s*.772,.724,-6.479,.058,.71,.187,.005)
    box(steel,chimney,.72+s*.335,-6.479,1.599,.051,.187,.005)
    box(brass,chimney,.72+s*.322,-6.384,1.559,.009,.012,0,.52)
  }
  box(quartz,chimney,.273,-6.441,2.539,.146,.532,.011)
  box(steel,chimney,.129,-6.58,2.14,.256,.3)
  for(let i=0;i<14;i++){
    const g=new T.DodecahedronGeometry(.055+rand()*.045,0)
    g.scale(1.3,.67,.89)
    piece(rock,g,chimney+(i-6.5)*.102,.436,-6.479,.28+rand()*.44)
  }

  // Walnut sideboard and a large layered hard-edge abstract relief.
  const cabinet=-2.985
  box(walnut,cabinet,.58,-6.678,2.619,.506,.388,.006,.59)
  for(let i=0;i<5;i++){
    const x=cabinet+(i-2)*.518
    box(walnut,x,.579,-6.464,.508,.48,.041,.005,.82+rand()*.12)
    box(brass,x+.177,.596,-6.433,.015,.118,.024,.003)
  }
  box(quartz,cabinet,.849,-6.654,2.65,.041,.451,.005)
  vessel(-3.93,.87,-6.544,.411,.092,0x194e49,.26)
  vessel(-3.73,.87,-6.582,.245,.085,0xffd495,.34)
  box(brass,cabinet,1.857,-6.803,2.335,1.469,.094,.003)
  box(paint,cabinet,1.857,-6.747,2.304,1.441,.019,0,1,0,0,0xf3e6cf)
  function motif(x,y,r,start,end,shade,layer=0){
    const shape=new T.Shape()
    shape.moveTo(0,0)
    shape.absarc(0,0,r,start,end,false)
    shape.lineTo(0,0)
    piece(paint,new T.ShapeGeometry(shape,28),cabinet+x,1.857+y,-6.735+layer*.003,1,shade)
  }
  motif(-.427,.015,.603,0,turn,0xd65a26)
  motif(.226,.025,.603,pi,turn,0x223f39,1)
  motif(.404,.023,.462,0,pi,0xd69b41,2)
  motif(-.491,.035,.457,pi*1.5,pi*2.5,0xedcea4,3)
  motif(.349,.167,.209,0,turn,0x54342b,4)

  // A wall of flush, book-matched casework. The sink aperture is cut into
  // four pieces of stone with an inset bowl, drain and swan-neck mixer.
  // Fisher & Paykel OB60SDPTDX2. Cabinet datum is the bottom of the
  // fascia, with the glazing at z=0. Chassis + fascia depth 565 mm.
  const ox=2.231,oy=.997,oz=-6.403
  const hinge=new T.Group()
  hinge.name='OB60SDPTDX2 • door'
  hinge.position.set(ox,oy+.027,oz)
  group.add(hinge)
  const stainless=stain(0xe3e1d8,.25,.72)
  const ovenLight={value:0}
  const ovenGlass=stain(0x181b1e,.12,.12)
  const enamelLiner=stain(0x494747,.31,.25)
  const tinted=stain(0x172023,.09,.17,{transparent:true,depthWrite:false,opacity:.56,side:T.DoubleSide,forceSinglePass:true})
  function appliance(){
    const panel=(m,x,y,z,w,h,d,r=0)=>box(m,ox+x,oy+y,oz+z,w,h,d,r)
    panel(enamel,0,.294,-.559,.556,.575,.012)
    for(const sign of [-1,1]){
      panel(enamel,sign*.265,.252,-.287,.026,.47,.534)
      panel(enamel,sign*.275,.25,-.021,.046,.466,.008)
      panel(enamelLiner,sign*.248,.245,-.243,.009,.401,.399)
      for(let n=0;n<5;n++)panel(stainless,sign*.237,.114+.065*n,-.238,.013,.006,.36)
    }
    for(const h of [.036,.458]){
      panel(enamelLiner,0,h,-.249,.504,.018,.398)
      panel(enamel,0,h,-.022,.504,.037,.008)
    }
    panel(enamelLiner,0,.247,-.448,.493,.422,.012)
    rod(enamel,ox,oy+.252,oz-.437,.129,.012,.129,28,pi/2)
    for(let i=0;i<6;i++)piece(enamelLiner,new T.TorusGeometry(.034+i*.018,.004,4,24),ox,oy+.252,oz-.428)
    for(const h of [.121,.316]){
      for(let i=-8;i<=8;i++)panel(stainless,.027*i,h,-.229,.003,.004,.34)
      for(const z of [-.059,-.399])panel(stainless,0,h,z,.475,.006,.006)
    }
    // Recessed ceramic socket, grille and clips on the tray runners.
    panel(enamelLiner,.134,.445,-.207,.081,.019,.087,.006)
    for(let i=0;i<8;i++){
      const t=pi*i*.25
      piece(enamelLiner,new T.BoxGeometry(.011,.114,.008).rotateZ(-t),ox+.069*Math.sin(t),oy+.252+.069*Math.cos(t),oz-.422)
    }
    for(const sign of [-1,1])for(const z of [-.083,-.383])
      panel(stainless,sign*.236,.244,z,.005,.31,.005)
    panel(ovenGlass,0,.548,-.01,.596,.1,.02,.002)
    panel(stainless,0,.588,.0005,.596,.02,.003)
    panel(stainless,0,.499,0,.596,.003,.003)
    panel(stainless,0,.006,-.01,.596,.012,.02)
    panel(enamel,0,.492,-.012,.593,.011,.012)
    panel(steel,0,.538,.001,.123,.069,.002)
    panel(ovenGlass,0,.538,.003,.118,.064,.002)
    rod(stainless,ox+.22,oy+.537,oz+.013,.027,.026,.026,24,pi/2)
    rod(steel,ox+.22,oy+.537,oz+.026,.022,.002,.022,24,pi/2)
    panel(stainless,.22,.557,.028,.002,.008,.002)
    for(let n=0;n<24;n++){
      const a=n*pi/12
      panel(stainless,.22+.024*Math.sin(a),.537+.024*Math.cos(a),.026,.001,.001,.0015)
    }
    // A low-power clock in the dark display, with no image texture.
    for(const [i,bits] of [6,91,102,109].entries()){
      const x=(i-1.5)*.015+(i>1?.003:-.003)
      for(const [n,[u,v]] of [[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]].entries())
        if(bits&(1<<n))panel(glow,x+u*.005,.538+v*.01,.0045,u?.001:.009,u?.009:.001,.001)
    }
    for(const y of [.534,.542])panel(glow,0,y,.0045,.002,.002,.001)
    // Local coordinates for a 475 mm drop-down door. Its top edge
    // lands 460 mm beyond the closed plane at ninety degrees.
    bin=doorParts
    for(const sign of [-1,1]){
      box(ovenGlass,sign*.254,.2225,-.01,.088,.475,.020,.002)
      box(ovenGlass,0,.2225+sign*.196,-.01,.42,.083,.02,.002)
      box(stainless,sign*.254,.437,.013,.022,.018,.028,.002)
    }
    box(tinted,0,.2225,-.004,.422,.311,.007)
    for(const sign of [-1,1]){
      box(enamel,.217*sign,.2225,-.022,.018,.326,.009,.003)
      box(enamel,0,.2225+sign*.162,-.022,.434,.018,.009,.003)
    }
    box(stainless,0,.437,.034,.565,.016,.016,.003)
    box(stainless,0,-.006,-.001,.596,.018,.003)
    bin=batches
  }
  box(walnut,5.45,1.392,-6.928,5.826,2.784,.134)
  box(walnut,1.929,1.392,-6.982,1.216,2.784,.016)
  box(steel,4.842,.061,-6.714,6.927,.118,.376)
  const left=2.537,right=7.11,mid=(left+right)*.5
  const workWidth=right-left
  for(const [a,b] of [[1.355,left],[right,8.358]]){
    const x=(a+b)/2,w=(b-a)*.5
    if(x<left){
      box(walnut,1.638,1.449,-6.701,.563,2.68,.488,.006,.52)
      box(walnut,ox,.55,-6.701,.596,.884,.488,0,.55)
      box(walnut,ox,2.195,-6.701,.596,1.185,.488,0,.55)
    }else box(walnut,x,1.449,-6.701,b-a-.009,2.68,.488,.006,.52)
    for(const side of [-1,1]){
      const u=x+side*w*.5
      box(walnut,u,2.486,-6.433,w-.007,.592,.046,.004)
      if(x<left&&side===1){
        appliance()
        box(walnut,ox,.555,-6.434,.596,.867,.046,.004)
        box(walnut,ox,1.893,-6.434,.596,.578,.046,.004)
      }else{
        box(walnut,x<left?u-.008:u,1.147,-6.434,w-.008,2.049,.046,.004,.89+rand()*.15)
        box(brass,x+.061*side,1.137,-6.385,.018,.687,.047,.004)
      }
    }
  }
  box(steel,mid,.459,-6.694,workWidth,.691,.477)
  const units=8,cell=workWidth/units
  for(let i=0;i<units;i++){
    const x=left+(i+.5)*cell
    const rows=(i===3||i===4)?1:3
    for(let j=0;j<rows;j++){
      const h=.756/rows
      box(walnut,x,.12+h*(.5+j),-6.433,cell-.008,h-.01,.041,.006,.8+rand()*.21)
      box(brass,x,.12+h*(j+1)-.017,-6.399,cell*.56,.011,.032)
    }
    box(walnut,x,2.252,-6.719,cell-.008,1.069,.282,.004,.75+rand()*.23)
  }
  box(quartz,mid,1.299,-6.808,workWidth,.842,.094,.004)
  box(brass,mid,1.708,-6.704,workWidth,.026,.316)
  box(glow,mid,1.688,-6.602,workWidth-.116,.011,.024)
  const sink=4.85,basin=-6.596
  for(const s of [-1,1]){
    const u=sink+s*.302,v=basin+s*.166,r=s===1?right:left,b=s===1?-6.361:-6.903
    box(quartz,(u+r)*.5,.899,-6.632,Math.abs(u-r),.048,.542,.005)
    box(quartz,sink,.899,(v+b)*.5,.604,.048,Math.abs(v-b),.004)
    box(steel,u,.847,basin,.012,.107,.33)
    box(steel,sink,.847,v,.602,.107,.012)
  }
  box(enamel,sink,.815,basin,.601,.016,.332)
  rod(brass,4.96,.951,-6.726,.034,.065)
  line(brass,[[4.96,.952,-6.726],[4.96,1.207,-6.726],[4.951,1.272,-6.702],
    [4.868,1.299,-6.625],[4.808,1.263,-6.57],[4.802,1.196,-6.566]],.016,21)
  rod(brass,4.802,1.194,-6.566,.02,.043)
  const hob=3.361
  box(enamel,hob,.929,-6.585,.89,.015,.382,.005)
  for(const a of [-1,1])for(const b of [-1,1]){
    const ring=new T.TorusGeometry(.079,.0025,4,24).rotateX(pi*.5)
    piece(steel,ring,hob+a*.212,.938,-6.585+b*.088,1.84)
  }
  for(const [i,r] of [.044,.051,.039].entries())vessel(6.69-i*.143,.923,-6.594,.209+i*.061,r,
    [0xf9e6bb,0x9e4b21,0x3c493a][i],.47)
  for(let j=0;j<3;j++)vessel(5.956,.923+.029*j,-6.503,.075,.112,0xe8dec5,.98)
  // All geometry is merged in room coordinates. Bake short-range
  // occlusion and recessed fittings into the relevant material passes.
  const dusk={value:0}
  function shade(material,source){
    material.customProgramCacheKey=()=>source
    material.onBeforeCompile=shader=>{
      shader.uniforms.roomDusk=dusk
      shader.uniforms.ovenLight=ovenLight
      shader.vertexShader='varying vec3 roomPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
        'roomPoint=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
      shader.fragmentShader='varying vec3 roomPoint;uniform float roomDusk, ovenLight;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',source+'\n#include <opaque_fragment>')
    }
  }
  // The cavity light is local to its liner, wire shelves and metalwork.
  // Falloff uses the fitting position in metres, including the moving door.
  const lamp=`
    vec3 toBulb=vec3(2.365,1.412,-6.61)-roomPoint;
    float lampD=dot(toBulb,toBulb);
    float beam=max(0.,dot(normal,normalize(mat3(viewMatrix)*toBulb)));
    float shine=max(0.,dot(reflect(-normalize(vViewPosition),normal),normalize(mat3(viewMatrix)*toBulb)));
    vec3 incandescent=vec3(1.,.52,.181)*ovenLight/(lampD+.004);
  `
  shade(enamelLiner,lamp+`
    vec3 corner=max(abs(roomPoint-vec3(2.231,1.244,-6.641))-vec3(.213,.174,.181),vec3(0.));
    float seal=1.-.56*smoothstep(.028,.042,length(corner));
    outgoingLight+=incandescent*(.0014+.008*beam+.09*pow(shine,14.))*seal;
  `)
  shade(stainless,lamp+`
    vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
    float band=exp(-26.*pow(abs(ray.x+.19),2.))+.65*exp(-80.*pow(abs(ray.x-.46),2.));
    outgoingLight+=vec3(.13,.13,.12)*(.39+band)*(1.-.65*roomDusk);
    outgoingLight+=incandescent*(.007+.034*beam+.08*pow(shine,12.));
  `)
  shade(ovenGlass,`
    vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
    float sky=smoothstep(-.18,.34,ray.y+.27*ray.x);
    outgoingLight+=vec3(.014,.019,.021)*sky*(1.-.6*roomDusk);
  `)
  // Warm reflected pools of light on the redwood follow the hanging
  // lamps and downlights. No extra per-frame scene lights or textures.
  shade(timber,`
    if(roomPoint.y>3.0){
      vec2 p=roomPoint.xz;
      vec2 island=p-vec2(clamp(3.38+1.27*floor((p.x-3.38)/1.27+.5),3.38,5.92),-4.57);
      vec2 spot=vec2((fract((p.x+.4)/1.77+.5)-.5)*1.77,min(abs(p.y-.95),abs(p.y+6.052)));
      float bounce=.41*exp(-.83*dot(island,island))+.33*exp(-4.3*dot(spot,spot));
      outgoingLight+=diffuseColor.rgb*vec3(1.,.55,.235)*(.04+roomDusk)*(.104+bounce);
    }
  `)
  shade(glass,`
    float edge=1.-abs(dot(normal,normalize(vViewPosition)));
    diffuseColor.a+=.72*pow(max(0.,edge),4.7)+.063*smoothstep(2.45,3.6,roomPoint.y);
    vec3 bounced=reflectedLight.indirectSpecular+reflectedLight.directSpecular;
    vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
    float upper=smoothstep(-.04,.32,ray.y);
    vec3 tint=mix(vec3(.06,.119,.123),vec3(.3,.49,.64),upper);
    outgoingLight=outgoingLight*.22+bounced/max(diffuseColor.a,.065)+tint*(.4-.29*roomDusk);
    diffuseColor.a+=.024+.036*upper;
  `)
  shade(ivory,`
    if(roomPoint.z < -6.8 && roomPoint.x<0. && roomPoint.y<2.81){
      vec2 p=roomPoint.xy;
      float chimney=max(0.,abs(p.x+5.796)-1.108);
      float frame=length(max(vec2(0.),abs(p-vec2(-2.985,1.82))-vec2(1.167,.745)));
      float cabinet=length(max(vec2(0.),abs(p-vec2(-2.985,.502))-vec2(1.32,.296)));
      float rim=min(min(p.y,2.8-p.y),min(8.41+p.x,-1.33-p.x));
      outgoingLight*=1.-.31*exp(-11.*chimney)-.29*exp(-32.*frame)-.41*exp(-16.*cabinet);
      outgoingLight*=.69+.31*smoothstep(0.,.21,rim);
    }
  `)
  const gallery=`
    if(roomPoint.z<-6.38 && roomPoint.y<3.9){
      vec2 delta=vec2((fract((roomPoint.x+.4)/1.77+.5)-.5)*1.77,roomPoint.y-2.14);
      float spot=exp(-dot(delta*vec2(2.,.89),delta));
      outgoingLight+=diffuseColor.rgb*vec3(1.,.57,.266)*spot*(.051+.66*roomDusk);
    }`
  shade(paint,gallery)
  shade(rock,gallery)
  shade(walnut,gallery+`
    float toe=min(max(0.,roomPoint.y-.114),max(0.,2.812-roomPoint.y));
    outgoingLight*=.62+.38*smoothstep(0.,.127,toe);
  `)
  shade(quartz,`
      float wash=.16+.41*roomDusk;
      float setback=max(0.,abs(roomPoint.x-4.823)-2.12);
      vec3 source=vec3(setback,1.688-roomPoint.y,-6.602-roomPoint.z);
      float range=max(.077,length(source));
      float lightFall=max(0.,dot(normal,mat3(viewMatrix)*(source/range)));
      outgoingLight+=diffuseColor.rgb*vec3(1.,.582,.295)*wash*lightFall*max(0.,source.y/range)/(range+.05);
  `)
  for(const [set,target] of [[batches,group],[doorParts,hinge]])for(const [material,parts] of set){
    const geo=mergeGeometries(parts,false)
    for(const g of parts)g.dispose()
    const mesh=new T.Mesh(geo,material)
    mesh.name='Butterfly house'
    mesh.castShadow=mesh.receiveShadow=material!==glass&&material!==glow&&material!==tinted
    target.add(mesh)
  }
  batches.clear()
  doorParts.clear()
  return {setOven(open){
    if(!!open===!!ovenLight.value)return
    hinge.rotation.x=open?pi*.5:0
    ovenLight.value=open?1:0
    shadow?.()
  },update(t,evening){
    glow.emissiveIntensity=.39+3.6*evening
    dusk.value=evening
  }}
}

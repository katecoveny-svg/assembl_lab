import {createTakeoff} from '../shared/measure.mjs'
// Dimensions are in metres. The three floor datums leave an open slot
// between the bedroom plinth and the uphill retaining wall.
import { interiors } from './interiors.mjs?v=inlet9'
import { RoundedBoxGeometry } from '/assets/vendor/three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from '/assets/vendor/three/addons/utils/BufferGeometryUtils.js'

export function house({T,scene,renderer,camera,tex,low,shadow}){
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
  const takeoff=createTakeoff();let takeoffId=0
  const zone=y=>y===upper?'Upper suite':y===floor?'Living level':'Lower pavilion'
  const area=(group,y,w,h,basis)=>takeoff.area(group+'-'+(++takeoffId),group,zone(y),w,h,basis)
  let target=body
  const floor=3.20,upper=6.055,pod=.34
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
    const u0=rand(),v0=rand()
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
      const bottom=n.getY(i)<-.7?.74:1
      const v=k===0?0:bottom*(.95+.05*n.getY(i))
      colors[3*i]=tint.r*v;colors[3*i+1]=tint.g*v;colors[3*i+2]=tint.b*v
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
  function contact(x,y,z,w,d){
    member(shade,new T.PlaneGeometry(w,d).rotateX(-PI*.5),x,y+.006,z)
  }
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
  const cedarLining=surface(0xffdbad,.52,0,cedar,.002)
  const sheer=surface(0xfff5dc,.87,0,linen,0,{transparent:true,side:T.DoubleSide,depthWrite:false,opacity:.79,forceSinglePass:true})
  // Daylight openings are recessed between concrete cheeks, with rebates,
  // bronze liners and deep vertical timber returns to the western ridge.
  function returnWall(x,y,front,back,hand,opening){
    const dz=(front+back)*.5,width=front-back
    const panel=(a,b,c,h)=>box(cast,x,y+c,(a+b)/2,.212,h,b-a)
    const skin=(a,b,c,h)=>{
      if(b-a<.01)return
      area('cladding',y,b-a,h,'Side return, projected skin module')
      const count=Math.ceil((b-a)/.139)
      const pitch=(b-a)/count
      box(charcoal,x+.118*hand,y+c,(a+b)/2,.04,h,b-a)
      for(let i=0;i<count;i++)
        box(fins,x+.143*hand,y+c,a+(i+.5)*pitch,.046,h,pitch-.009,0xffffff,0,0,.63+.26*rand())
    }
    if(!opening){
      panel(back,front,1.25,2.528)
      skin(back+.026,front-.311,1.25,2.512)
    }else{
      const [a,b]=opening,mid=(a+b)/2
      for(const [start,end] of [[back,a],[b,front]]){
        panel(start,end,1.247,2.525)
        skin(start,end===front?end-.282:end,1.24,2.52)
      }
      panel(a,b,.191,.382);skin(a,b,.191,.382)
      panel(a,b,2.397,.214);skin(a,b,2.397,.214)
      for(const z of [a,b]){
        box(cedarLining,x,y+1.339,z,.276,1.95,.038)
        box(trim,x-hand*.025,y+1.339,z+(z===a?.035:-.035),.09,1.93,.039)
      }
      for(const h of [.412,2.261]){
        box(trim,x-.025*hand,y+h,mid,.079,.054,b-a-.028)
        box(cedarLining,x,y+h+(h<1?-.029:.029),mid,.34,.023,b-a+.054)
      }
      box(trim,x-.025*hand,y+1.332,mid-.127,.079,1.839,.032)
      area('frame',y,b-a-.046,1.836,'Side glazing pane proxy')
      member(glass,new T.PlaneGeometry(b-a-.046,1.836).rotateY(hand*PI/2),x-.025*hand,y+1.339,mid)
    }
    box(trim,x,y+2.813,dz,.312,.045,width+.048)
  }

  // Turn the grain at the mitres. Beyond the glazing line the interior
  // oak stops, with concrete drip grooves and rebated drainage channels.
  for(const [a,b,y,z,n] of [[-9.69,10.31,floor,3.5,7.08],[-10.5,-2,upper,3.94,7.5],[2.83,8.27,pod,3.13,6.38]]){
    const dz=z-n*.5,start=z-n,face=y===upper?3.24:y===pod?2.39:2.769
    const l=a+.208,r=b-.208,width=r-l
    area('floor',y,width,face-start,'Nominal oak plank zone')
    area('soffit',y,width,z-face,'Nominal cedar soffit zone')
    span(cast,a,b,y-.145,dz,.249,n)
    // Only the copper flashing and narrow fly rafter are visible at the edge.
    span(cast,a,b,y+2.652,dz,.291,n)
    if(y!==pod){
      const capStart=y===upper?a:-1.951
      span(asphalt,capStart,b,y+2.799,dz,.027,n-.056)
      for(let x=capStart+.11;x<b-.055;x+=.502)
        box(asphalt,x,y+2.826,dz,.027,.04,n-.082,0xcac3ba)
    }
    for(const end of [z,start]){
      span(trim,a-.028,b+.028,y+2.817,end,.056,.055)
      span(charcoal,a,b,y-.252,end,.021,.011)
      span(cast,a,b,y+2.713,end,.011,.012,0x81766b)
    }
    // Flush oak planks continue under the casework. End joints shift by
    // thirds so the grain stays continuous across the open living spaces.
    const rows=Math.ceil((face-start)/.195),pitch=(face-start)/rows
    for(let row=0;row<rows;row++){
      const v=start+(row+.5)*pitch
      for(let u=l;u<r-.001;){
        const end=Math.min(r,u+((u===l)?1+(row%3)*.828:3.2+.45*rand()))
        box(deck,(u+end)/2,y-.012,v,end-u-.0009,.024,pitch-.0008,0xffffff,0,0,.824+rand()*.247)
        u=end
      }
    }
    span(cast,l,r,y-.008,(z+face)*.5,.022,z-face)
    span(charcoal,l,r,y+.003,face+.174,.01,.046)
    for(let i=0;i<3;i++)span(trim,l,r,y+.008,face+.158+i*.015,.003,.005)
    span(plaster,l,r,y+2.488,(face+start)/2,.042,face-start,0xfff7ed)
    for(const side of [l+.069,r-.069])box(wood,side,y+2.457,(face+start)/2,.118,.014,face-start,0x533d2a)
    for(let i=0;i<6;i++){
      const q=(z-face)/6
      span(cedarLining,l,r,y+2.479,face+q*(.5+i),.055,q-.004,0xf5ddbd)
    }
    returnWall(a+.106,y,z,start,-1,y===upper?[-.066,1.814]:null)
    returnWall(b-.106,y,z,start,1,y===upper?[-.074,1.714]:y===floor?[.042,1.892]:null)
    const widthOfBay=(b-a)/Math.round((b-a)/1.226)
    for(let x=a+widthOfBay*.5;x<b;x+=widthOfBay){
      for(const h of [-.106,2.606]){
        const depression=new T.CylinderGeometry(.013,.013,.004,8).rotateX(PI*.5)
        member(cast,depression,x,y+h,z+.002,0x766b65)
        member(cast,new T.TorusGeometry(.013,.0018,4,8),x,y+h,z+.005,0xeedfc8)
      }
      if(x+widthOfBay*.6<b){
        box(cast,x+widthOfBay/2,y-.145,z+.002,.004,.226,.004,0x7f7569)
        box(cast,x+widthOfBay/2,y+2.652,z+.002,.004,.276,.004,0x7f7569)
      }
    }
    for(let x=a+.78;x<b-.37;x+=2.4){
      for(const s of [z-.32,1.59,-1.72]){
        cylinder(bronz,x,y+2.445,s,.061,.014)
        cylinder(charcoal,x,y+2.436,s,.051,.008)
        cylinder(lamp,x,y+2.43,s,.038,.004)
      }
    }
    const rear=y===pod?-2.17:-3.28
    span(plaster,l,r,y+1.244,rear,2.508,.16,0xfff4e4)
    span(wood,l,r,y+.039,rear+.088,.076,.025,0x947552)
    span(charcoal,l,r,y+2.447,rear+.091,.017,.026)
    // A concealed cove keeps the warm light shallow on the ceiling return.
    span(wood,l,r,y+2.402,rear+.16,.062,.158,0xac8e6d)
    span(lamp,l+.1,r-.1,y+2.437,rear+.188,.006,.024)
    area('cladding',y,b-a-.114,2.535,'Rear cladding module')
    span(fins,a+.057,b-.057,y+1.249,start+.061,2.535,.124)
    for(let x=a+.123;x<b-.08;x+=.174)
      box(fins,x,y+1.254,start-.018,.052,2.521,.039,0x92857c)
  }
  // Board-formed retaining walls and a recessed, grounded plinth.
  box(cast,-5.72,.913,-.37,7.28,4.047,6.36)
  box(cast,5.555,-.668,.542,5.058,1.48,5.016)
  for(let i=0;i<8;i++){
    span(cast,-9.36,-2.08,.273+i*.341,2.815,.008,.012,0x786f64)
    for(let x=-9.08;x<-2.13;x+=1.23)
      member(cast,new T.CylinderGeometry(.016,.016,.005,9).rotateX(PI*.5),x,.448+.341*i,2.817,0x685e59)
  }
  for(let x=-9.285;x<-2.1;x+=1.23)box(cast,x,1.445,2.813,.006,2.904,.006,0x978a7f)

  function slats(a,b,y,z){
    area('cladding',y,b-a,2.481,'Front slat screen coverage')
    const count=Math.ceil((b-a)/.103),pitch=(b-a)/count
    span(charcoal,a,b,y+1.243,z-.067,2.491,.064)
    for(let n=0;n<count;n++){
      const x=a+(n+.5)*pitch
      box(fins,x,y+1.243,z,pitch-.009,2.481,.092,0xf3e9de,0,0,.62+.48*rand())
      box(fins,x+pitch*.409,y+1.243,z+.038,.009,2.48,.024,0xb4a191)
    }
    for(const x of [a,b])box(trim,x,y+1.243,z,.028,2.497,.154)
  }
  slats(-6.666,-4.59,upper,3.327)
  slats(3.083,3.8,pod,2.446)
  slats(4.478,8.031,pod,2.446)
  slats(5.92,6.68,floor,2.85)
  function panels(a,b,y,z,count,move=0){
    const w=(b-a)/count
    // Let each leaf clear the other two tracks, including the bronze pulls.
    for(const h of [.021,2.455])span(trim,a,b,y+h,z+.052,.041,.172)
    for(let i=0;i<count;i++){
      if(move&&i!==(move>0?count-1:0)){
        target=new T.Group()
        glazing.add(target)
        movable.push([target,(move>0?count-1-i:-i)*w])
      }
      const x=a+(i+.5)*w,q=z+i*.047
      area('frame',y,w-.028,2.394,'Front glazing pane proxy')
      member(glass,new T.PlaneGeometry(w-.028,2.394),x,y+1.238,q)
      for(const s of [-1,1]){
        const edge=x+s*(w-.032)*.5
        box(trim,edge,y+1.24,q,.032,2.437,.042)
        box(trim,x,y+1.239+s*1.2,q,w-.056,.035,.044)
        box(charcoal,edge-s*.018,y+1.238,q,.006,2.395,.017)
        box(bronz,edge+s*.011,y+1.24,q+.022,.002,2.399,.004,0x877559)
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
  panels(-10.274,-6.675,upper,3.24,2)
  panels(-4.58,-2.224,upper,3.24,2)
  panels(-9.462,-2.14,floor,2.769,3,-1)
  panels(-1.94,1.795,floor,2.767,3,1)
  panels(1.94,5.92,floor,2.77,2)
  panels(6.68,10.079,floor,2.769,2)
  panels(3.796,4.478,pod,2.39,1)
  for(const x of [-2.072,1.867,6.003]){
    box(trim,x,floor+1.238,2.86,.191,2.475,.36)
    box(charcoal,x,floor+1.238,3.041,.121,2.475,.007)
    for(const h of [.042,2.435])box(trim,x,floor+h,2.86,.217,.083,.373)
  }
  for(const [y,x,z] of [[upper,-6,-.12],[floor,6.19,-.156]]){
    box(plaster,x,y+1.239,z,.148,2.48,6.03,0xfff8e1)
    box(wood,x-.093,y+1.239,z,.047,2.48,5.92,0x846445)
  }
  // A gathered linen curtain is a pleated cloth, with a stitched edge and
  // a weighted hem. Its profile flares slightly as it reaches the floor.
  function drape(x,y,z,w,hand){
    const pleats=Math.round(w/.068)
    const g=new T.PlaneGeometry(1,1,pleats*(low?4:7),low?6:10)
    const {position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const s=uv.getX(i),t=uv.getY(i),r=2*PI*s*pleats+t*.59+.46*sin(t*5+s*9)
      const a=hand*s*w*(1.18-.18*t),b=.041+2.386*t+.009*sin(r+.7)*(1-t)
      p.setXYZ(i,a,b,.041*sin(r)+.016*sin(s*19+t*5))
      uv.setXY(i,s*w*2.6,t*3.76)
    }
    g.computeVertexNormals()
    member(sheer,g,x,y,z,0xfff7df)
    box(charcoal,x+hand*w*.57,y+2.441,z,w*1.21,.018,.05)
  }
  for(const [x,y,z,w,s] of [[-10.22,upper,3.024,.344,1],[-6.583,upper,3.047,.258,-1],[-4.66,upper,3.06,.354,1],[-2.244,upper,3.08,.176,-1],[9.99,floor,2.592,.397,-1],[6.624,floor,2.602,.349,1]])drape(x,y,z,w,s)
  // Recessed oak entrance with a narrow strip of sidelight and pull.
  box(wood,4.218,1.63,1.28,.984,2.492,.093)
  box(bronz,4.457,1.425,1.366,.021,.693,.034)
  for(const x of [3.831,4.438])box(bronz,x,pod+1.217,2.328,.01,2.384,.018)
  for(const x of [4.083,6.846]){
    cylinder(lamp,x,pod+2.439,2.786,.045,.008)
  }
  for(const side of [0,1]){
    const x=side?1.624:-.694
    cylinder(bronz,x,2.916,1.05,.082,.024)
    cylinder(lamp,x,2.898,1.05,.059,.017)
  }
  // Screen the old undercroft behind the entry. The new stone landing
  // meets the front of the living slab, clear of the stacked leaves.
  box(cast,.3,1.45,2.78,4.76,2.96,.23,0xb4aba1)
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
  interiors({takeoff,T,scene,tex,low,shadow,PI,sin,cos,V,rand,asset,cedar,coal,linen,walnut,concrete,stone,oak,
    light,clock,surface,cast,fibre,trim,bronz,clay,wood,deck,fins,plaster,travertine,glass,lamp,
    fabric,paint,shade,floor,upper,pod,member,box,cylinder,turn,contact,span,stop,shadeRoom})
  // The custom light pass runs after physical daylight and before tone
  // mapping. Horizontal offsets keep the lamp grid aligned with each slab.
  function shadeRoom(m,windowPane=false){
    m.customProgramCacheKey=()=>windowPane?'ridge-glass-2':m===fibre||m===fabric?'ridge-weave-1':m===cast?'ridge-slate-2':m===deck?'ridge-oak-2':m===fins?'ridge-char-2':'ridge-body-2'
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{lampLevel:light,twilight:clock,coastline:{value:horizon.texture},
        field:{value:volume.texture},ridgeOrigin:{value:volume.origin},ridgeUV:{value:volume.uv},ridgeScale:{value:volume.step}})
      const common=`
        uniform float lampLevel,twilight;
        uniform sampler2D coastline;
        uniform highp sampler3D field;
        uniform vec3 ridgeOrigin,ridgeUV;
        uniform float ridgeScale;
      `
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
      const lightWash=`
        vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
        vec3 n=normal*mat3(viewMatrix);
        vec3 flatN=nonPerturbedNormal*mat3(viewMatrix);
        vec3 room=(p+ridgeOrigin)*ridgeScale;
        vec3 uv=room*ridgeUV;
        vec3 margin=min(uv,1.-uv);
        float valid=smoothstep(.002,.025,min(min(margin.x,margin.z),margin.y));
        float closeOcclusion=textureLod(field,(room+flatN*1.35)*ridgeUV,1.).r;
        float broadOcclusion=textureLod(field,(room+flatN*3.81)*ridgeUV,3.).r;
        float ao=1.-valid*min(.746,.71*closeOcclusion+1.31*broadOcclusion);
        float level=p.y>5.92?6.055:p.y>3.13?3.2:.34;
        float h=p.y-level;
        float edge=level>5.?3.33:level>1.?2.84:2.43;
        float lateral=level>5.?min(p.x+10.33,-2.15-p.x):level>1.?min(p.x+9.5,10.12-p.x):min(p.x-3.,8.09-p.x);
        float rear=level>1.?-3.19:-2.08;
        float mask=smoothstep(-.06,.11,lateral)*smoothstep(-.21,.12,edge-p.z)*smoothstep(-.095,.008,h)*(1.-smoothstep(2.49,2.56,h))*smoothstep(-.08,.02,p.z-rear);
        float x0=level>5.?-9.72:level>1.?-8.91:3.61;
        float x=mod(p.x-x0+1.2,2.4)-1.2;
        float nearZ=p.z>-.066?1.59:-1.72;
        vec3 lampVector=vec3(-x,2.429-h,nearZ-p.z);
        float length2=max(.0001,dot(lampVector,lampVector));
        vec3 l=lampVector*inversesqrt(length2);
        // Widen the cone at greater distances from the receiving surface.
        vec3 base=room+flatN*1.22;
        vec3 towards=lampVector*ridgeScale;
        float penumbra=textureLod(field,(base+towards*.135)*ridgeUV,1.).r;
        penumbra+=textureLod(field,(base+towards*.283)*ridgeUV,1.).r;
        penumbra+=textureLod(field,(base+towards*.47)*ridgeUV,2.).r;
        penumbra+=textureLod(field,(base+towards*.69)*ridgeUV,2.).r;
        float visibility=1.-min(.91,1.32*penumbra);
        float cone=smoothstep(.24,.94,l.y);
        float spot=visibility*max(0.,dot(n,l))*(.27+1.26*cone)/(length2+.26);
        float wall=min(abs(p.z-rear),max(0.,lateral));
        float edgeLift=exp(-3.2*max(0.,p.z-rear)-5.4*abs(2.26-h));
        float gallery=exp(-2.75*x*x-.69*(h-1.77)*(h-1.77))*exp(-1.84*wall);
        float splash=exp(-4.38*abs(h-1.553)-3.38*abs(p.x+9.04))*step(-2.31,p.z)*step(p.z,1.86);
        float general=.122+.121*max(0.,n.y)+.158*smoothstep(.01,1.3,h);
        float glow=general+.73*gallery+1.21*splash+1.62*spot+.52*edgeLift;
        vec3 pendant=vec3(-7.009-p.x,1.741-h,(p.z<0.?-.76:.724)-p.z);
        float key=max(0.,dot(n,normalize(pendant)));
        glow+=(.043+.48*key*smoothstep(.0,.42,pendant.y))/(.156+dot(pendant,pendant));
        float hood=length(p-vec3(2.516,4.31,-2.95));
        glow+=1.76*exp(-2.74*hood)+1.26*exp(-2.11*length(p-vec3(-1.609,4.863,-1.59)));
        if(level>5.||p.x>6.1){
          float sx=level>5.?(p.x< -6.?-8.29:-4.07):8.147;
          vec3 grace=vec3(1.264-abs(p.x-sx),.927-h,-2.56-p.z);
          grace.x*=sign(p.x-sx);
          float d2=dot(grace,grace);
          float soft=max(.0,dot(n,normalize(grace)));
          glow+=(.064+.46*soft)/(d2+.132)+.58*exp(-2.6*d2);
        }
        float entry=exp(-2.6*abs(p.x-4.116)-.24*abs(h-1.2))*step(level,1.);
        glow+=3.94*entry;
        vec3 warmth=vec3(1.,.478,.201);
        float grain=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        float glowMask=mask*lampLevel;
        vec3 diffuse=diffuseColor.rgb*(.94-.53*metalnessFactor);
        outgoingLight+=glowMask*warmth*glow*(diffuse+vec3(.008));
        vec3 viewDir=normalize(cameraPosition-p);
        float glint=pow(max(0.,dot(normalize(viewDir+l),n)),mix(76.,9.,roughnessFactor));
        outgoingLight+=glowMask*warmth*glint*visibility*clamp(1.-roughnessFactor,.071,.97)*(.18+.68*metalnessFactor);
        float fascia=exp(-3.48*x*x-8.32*pow(abs(p.z-(edge+.31)),2.))*exp(-2.93*abs(h-2.43));
        float threshold=exp(-1.51*x*x-2.38*abs(p.z-edge))*max(0.,n.y);
        float podWash=exp(-3.*abs(p.z-2.47)-2.4*abs(h-2.15))*step(level,1.)*exp(-2.5*abs(p.x-6.85));
        outgoingLight+=lampLevel*warmth*(.79*fascia+.26*threshold+1.22*podWash)*(diffuseColor.rgb+.036);
        float steps=max(0.,1.-abs(p.x-.47)/1.65)*step(p.y,2.87)*step(-1.2,p.z)*step(p.z,2.91);
        float beacon=exp(-1.4*length(p-vec3(.45,1.43,1.18)));
        outgoingLight+=steps*lampLevel*warmth*(.16+.71*beacon)*diffuseColor.rgb;
        outgoingLight*=ao;
      `
      const material=m===cast?`
        float ledge=exp(-9.*abs(p.y-2.918))*step(p.z,3.48);
        float tone=dot(outgoingLight,vec3(.23,.67,.1));
        outgoingLight=mix(outgoingLight,vec3(tone),.49);
        float boards=abs(fract((p.y+.034)*4.51)-.5);
        float shadowEdge=1.-.113*(1.-smoothstep(.005,.026,boards));
        vec3 daylight=vec3(.267,.244,.361)*twilight*(grain*.66+.064);
        outgoingLight=(outgoingLight+daylight*ao*(.72+.28*smoothstep(.4,6.3,p.y)))*(1.-.26*ledge)*shadowEdge;
      `:m===fins?`
        float sheen=pow(max(0.,1.-abs(dot(viewDir,n))),3.);
        outgoingLight+=ao*(.0127+.033*sheen)*vec3(.72,.88,1.14);
        outgoingLight*=.88+.12*smoothstep(.03,.382,min(h,2.51-h));
      `:m===fibre||m===fabric?`
        // Linen slubs and twill fade independently as their projected
        // wavelength drops below two pixels. Use the existing linen map.
        vec2 yarn=vMapUv*vec2(79.,113.);
        vec2 footprint=fwidth(yarn);
        vec2 thread=sin(6.28318*yarn)*(1.-smoothstep(vec2(.18),vec2(.49),footprint));
        float twill=sin(6.28318*(yarn.x+yarn.y)*.37)*(1.-smoothstep(.3,.99,footprint.x+footprint.y));
        float slub=texture2D(map,vMapUv*.41+vec2(.29,.17)).r;
        float rim=pow(clamp(1.-abs(dot(n,viewDir)),0.,1.),3.);
        outgoingLight*=.898+.27*slub+.078*thread.x+.066*thread.y+.053*twill;
        outgoingLight+=ao*rim*(diffuseColor.rgb*.112+vec3(.012,.009,.006))*(.85-.49*twilight);
      `:m===deck?`
        vec3 reflected=reflect(-viewDir,n);
        if(reflected.y>.052){
          vec3 atLamp=p+reflected*((level+2.43-p.y)/reflected.y);
          float distanceAcross=mod(atLamp.x-x0+1.2,2.4)-1.2;
          float distanceAlong=min(abs(atLamp.z-1.59),abs(atLamp.z+1.72));
          float streak=exp(-4.6*distanceAcross*distanceAcross-1.36*distanceAlong*distanceAlong);
          outgoingLight+=streak*warmth*lampLevel*.059*ao;
        }
      `:''
      s.fragmentShader=common+s.fragmentShader.replace('#include <opaque_fragment>',(windowPane?reflection:lightWash+material)+'\n#include <opaque_fragment>')
    }
  }
  for(const m of [sheer,cedarLining,fins,paint,cast,fibre,plaster,travertine,deck,wood,clay,fabric,trim,bronz])shadeRoom(m)
  shadeRoom(glass,true)
  for(const [root,materials] of stores){
    for(const [m,parts] of materials){
      const mesh=new T.Mesh(mergeGeometries(parts,false),m)
      mesh.castShadow=m!==glass&&m!==shade&&m!==lamp&&m!==sheer
      mesh.receiveShadow=mesh.castShadow
      root.add(mesh)
      for(const g of parts)g.dispose()
    }
  }
  stores.clear()
  // Voxelise opaque architectural and furniture surfaces once. The mip
  // pyramid gives successively wider visibility cones in world space.
  // No depth buffer or camera history is needed for contact shadows.
  function visibilityField(){
    const nx=low?176:256,ny=low?80:116,nz=low?72:104
    const field=new Uint8Array(nx*ny*nz),step=nx/22.9
    const origin=V(11.45,.89,4.56)
    const put=(x,y,z)=>{
      if(x>=0&&x<nx&&y>=0&&y<ny&&z>=0&&z<nz)field[(x|0)+nx*((y|0)+ny*(z|0))]=255
    }
    for(const o of body.children){
      if(o.material.transparent||o.material===lamp)continue
      const p=o.geometry.getAttribute('position').array
      const index=o.geometry.index.array
      for(let i=0;i<index.length;i+=3){
        const j=index[i]*3,a=index[i+1]*3,b=index[i+2]*3
        const x=(p[j]+origin.x)*step,y=(p[j+1]+origin.y)*step,z=(p[j+2]+origin.z)*step
        const ax=(p[a]-p[j])*step,ay=(p[a+1]-p[j+1])*step,az=(p[a+2]-p[j+2])*step
        const bx=(p[b]-p[j])*step,by=(p[b+1]-p[j+1])*step,bz=(p[b+2]-p[j+2])*step
        const a2=ax*ax+ay*ay+az*az,b2=bx*bx+by*by+bz*bz
        if(a2+b2<.57){put(x+(.333*(ax+bx)),y+.333*(ay+by),z+.333*(az+bz));continue}
        // Scan parallel to the longest edge to avoid quadratic work on
        // long, narrow timber boards and the legs of chairs.
        const cx=bx-ax,cy=by-ay,cz=bz-az,c2=cx*cx+cy*cy+cz*cz
        const area2=Math.sqrt(Math.max(0,a2*b2-(ax*bx+ay*by+az*bz)**2))
        const len=Math.sqrt(Math.max(a2,b2,c2))
        const n=Math.max(1,Math.ceil(1.26*area2/len))
        const e=c2>=a2&&c2>=b2?2:a2>=b2?0:1
        for(let r=0;r<=n;r++){
          const t=r/n,s=1-t
          const m=Math.max(1,Math.ceil(s*len*1.13))
          let X=x+(e===2?ax*s:e===0?bx*t:ax*t)
          let Y=y+(e===2?ay*s:e===0?by*t:ay*t)
          let Z=z+(e===2?az*s:e===0?bz*t:az*t)
          const dx=(e===2?cx:e===0?ax:bx)*s/m
          const dy=(e===2?cy:e===0?ay:by)*s/m
          const dz=(e===2?cz:e===0?az:bz)*s/m
          for(let k=0;k<=m;k++,X+=dx,Y+=dy,Z+=dz)put(X,Y,Z)
        }
      }
    }
    const texture=new T.Data3DTexture(field,nx,ny,nz)
    texture.format=T.RedFormat;texture.minFilter=T.LinearMipmapNearestFilter
    texture.magFilter=T.LinearFilter;texture.unpackAlignment=1
    texture.generateMipmaps=true;texture.needsUpdate=true
    return {texture,origin,uv:V(1/nx,1/ny,1/nz),step}
  }
  const volume=visibilityField()
  // A single, wide environment view for the entire seaward facade.
  // Recapture only when the outdoor light changes. Reflection vectors
  // continue to follow the visitor with a parallax correction for the bay.
  const horizon=new T.WebGLRenderTarget(low?640:1024,low?320:512,{
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true
  })
  const reflector=new T.PerspectiveCamera(104,2,.066,1800)
  reflector.position.set(.3,4.52,4.02)
  reflector.lookAt(.3,4.52,10)
  let reflectionDirty=true
  function reflections(){
    if(!reflectionDirty||!renderer)return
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
  return {reflections, quantities:takeoff.snapshot(),

    update({cladding,frame,sofa,floor:finish=0,dim,dusk}){
      deck.color.set([0xffedd2,0xe2ad71,0x865c49][finish])
      fins.map=cladding===0?coal:cedar;fins.bumpMap=fins.map
      fins.color.set([0xf1e7e3,0xdcab87,0x8f7562][cladding])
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
    dispose(){occlusion.dispose();volume.texture.dispose();horizon.dispose()}
  }
}

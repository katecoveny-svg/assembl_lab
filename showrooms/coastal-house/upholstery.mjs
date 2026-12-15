// Fabrics are cut into a top, bottom and boxing panel. Independent UVs
// keep the weave the same scale as it turns a corner, including at the back.
import * as T from 'three'
import {vec,geometry,sat,mat} from './workshop.mjs'

const {abs,PI,sin,cos,pow,exp}=Math
const up=vec(0,1,0)
const sofaX=4.865,sofaZ=-2.78,sofaAngle=-1.355

// Walk the rounded edge without duplicating the tangent points.
function profile(w,d,r){
  const result=[],a=w/2-r,b=d/2-r
  let length=0
  function push(x,z){
    if(result.length){
      const p=result.at(-1)
      length+=Math.hypot(x-p.x,z-p.z)
    }
    result.push({x,z,length})
  }
  for(let j=0;j<4;j++){
    const u=j<1||j===3?1:-1,v=j<2?1:-1
    const count=Math.min(28,Math.max(5,Math.ceil((j%2?d:w)/.06)))
    for(let k=0;k<5;k++){
      const t=(j+k/5)*PI/2
      push(u*a+r*cos(t),v*b+r*sin(t))
    }
    for(let k=0;k<count;k++){
      const f=1-2*k/count
      if(j%2)push(u*(a+r),v*b*f)
      else push(u*a*f,v*(b+r))
    }
  }
  push(result[0].x,result[0].z)
  return result
}

function cushion(cut,options){
  const {x,y,z,w,m,phase,pitch=.15,soft=false,curve=0,yaw=0,lean=0,roll=0,vertical=false}=options
  const h=vertical?options.d:options.h,d=vertical?options.h:options.d
  const {add,rail}=cut
  const path=profile(w,d,Math.min(w,d)*(soft?.137:.13))
  const last=path.length-1
  const xyz=[],uv=[],colours=[],idx=[],bead=[]
  const cx=.5*w,cz=.5*d
  const bulge=soft?.023:.005
  const pinch=soft?.093:.023
  const axis=vertical?PI/2-lean:lean
  const rotate=new T.Quaternion().setFromEuler(new T.Euler(axis,yaw,roll,'YXZ'))
  const location=vec(x,y,z)
  const tone=m.vertexColors
  function point(p,s,depth){
    const u=p.x/cx,v=p.z/cz
    const xx=u*s,zz=v*s
    const corner=abs(u*v)
    // Pressure creases deepen at the boxed corners and fade over the crown.
    const t=1-s,g=sin(phase+11*p.length+1.48*t)
    const pull=pow(.5+.5*cos(p.length*68+phase+g*4+5*t),6)
       *(.17+.83*corner)*exp(-t*8)
    const drift=sin(33*p.length+phase)+.46*sin(61*p.length+phase*.8)
    const bow=bulge*pow(s,2)
    const sx=cx*(xx-bow*u*(1-v*v))
    const sz=cz*(zz-bow*v*(1-u*u))
    const pinchDepth=pinch*pull*s**3
    const wobble=(soft?.039:.006)*s**6*drift
    const dent=soft?.057*cos(4*xx+phase)*cos(2*zz+phase*.4):-.022*(1-s*s)
    const sy=h*(depth*(1+dent-pinchDepth)+wobble*.5)
    const k=vec(sx,sy,sz).applyQuaternion(rotate)
    k.z+=curve*xx*xx
    k.add(location)
    return {k,sx,sy,sz,pull,xx,zz}
  }
  function rings(sequence,side){
    for(let i=0;i<sequence.length;i++){
      const [s,height,shade,edge]=sequence[i]
      for(let j=0;j<=last;j++){
        const p=path[j]
        const {k,sx,sy,sz,pull,xx,zz}=point(p,s,height)
        const a=xyz.length/3
        xyz.push(...k.toArray())
        if(side)uv.push(.29+p.length/pitch,.31+sy/pitch)
        else uv.push(.31+sx/pitch,.23+sz/pitch)
        if(tone){
          const contact=vertical?.20*pow(sat(zz),5):.15*pow(sat(-zz),5)
          const value=shade*(1-contact-.25*pull)
          colours.push(value,value,value)
        }
        if(edge&&j<last)bead.push(k)
        if(i&&j){
          const b=a-last-1
          idx.push(b-1,a-1,b,a-1,a,b)
        }
      }
    }
  }
  if(!soft){
    rings([[.001,-.50,.66],[.77,-.50,.68],[.903,-.486,.7],[.957,-.444,.74],[.985,-.345,.79]],false)
    rings([[.985,-.345,.79],[.999,-.231,.89],[1,.068,.97],[.998,.253,.92],[.987,.327,.73,1]],true)
    rings([[.987,.327,.73],[.974,.389,.91],[.946,.444,.96],[.86,.487,1],[.65,.5,1],[.39,.5,1],[.001,.5,1]],false)
  }else{
    const upper=[[1,0,.82,1],[.982,.123,.84],[.957,.227,.89],[.91,.298,.94],
      [.855,.362,.98],[.755,.422,1],[.6,.464,1],[.419,.49,1],[.226,.501,1],[.001,.5,1]]
    const lower=upper.slice(1).reverse().map(([s,h,v])=>[s,-h,v*.92])
    rings([...lower,...upper],false)
  }
  // Seal both central caps with fans, leaving no pinhole on a close pass.
  const top=xyz.length/3-last-1
  for(let j=1;j<last-1;j++)idx.push(0,j,j+1,top,top+j+1,top+j)
  const geo=geometry(xyz,uv,idx,tone?colours:undefined)
  const surface=add(geo,m)
  const piping=cut.piping(m)
  const cord=rail(bead,soft?.0023:.0028,piping,Math.max(64,last*2),5,.94,
    up.clone().applyQuaternion(rotate),true)
  cord.castShadow=false
  return surface
}

function cushionKit(ctx){
  const welts=new Map()
  let phase=0
  function piping(m){
    if(!welts.has(m)){
      const edge=m.clone()
      edge.vertexColors=false
      edge.color.multiplyScalar(.74)
      welts.set(m,edge)
    }
    return welts.get(m)
  }
  return options=>{
    options.m.vertexColors=true
    return cushion({...ctx,piping},{phase:(++phase)*2.39996,...options})
  }
}

export function seating(ctx){
  const {part,cloth,wood,oak,panel,shadow,lathe,metal,felt,local,rail,rod}=ctx
  const pad=cushionKit(ctx)
  const wool=cloth(0xc0ae96),seam=mat(0x574334,.69)
  const saffron=cloth(0xc6904c),umber=cloth(0xa44d30),oat=cloth(0xe4d7bc)
  const hide=cloth(0xa86d4b,true),linen=cloth(0x817259)
  const glides=[]

  part('chair',hide)
  local(2.185,0,-3.56,1.01,()=>{
    shadow(0,.015,0,1.5,1.37,.49)
    // Tapered legs run through the side rails into one continuous steam-
    // bent bow. The front arm does not terminate in mid-air at the seat.
    const arm=[
      [.396,.292,.259],[.409,.437,.292],[.422,.566,.27],[.424,.607,.204],
      [.42,.619,.06],[.404,.626,-.16],[.365,.646,-.296],[.299,.662,-.362],
      [.168,.68,-.397],[0,.686,-.403]
    ]
    const bow=arm.concat(arm.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z]))
    rail(bow,t=>.0243+.0035*sin(PI*t)**2,wood,86,14,.78,vec(1,0,0))
    // A solid seat rail with a flush rebate carries the webbing.
    for(const sign of [-1,1]){
      panel(sign*.353,.265,0,.061,.067,.666,wood,.012,2)
      panel(0,.267,sign*.296,.678,.061,.052,wood,.008,0)
      for(const end of [-1,1]){
        const rear=end===-1
        const x=sign*.399,z=end*(rear?.392:.386)
        const profile=[[x,.024,z],[sign*.388,.087,end*.365],[sign*.357,.252,end*.301],
          ...(rear?[[sign*.358,.398,-.298],[sign*.359,.535,-.307],[sign*.358,.647,-.306]]
                  :[[sign*.362,.285,.29],[sign*.391,.317,.277],[sign*.4,.349,.267]])]
        rail(profile,t=>.019+.011*sin(Math.min(.9,t*(rear?1.96:1.24))*PI),wood,15,14,.96,vec(1,0,0))
        lathe(x,.015,z,[[0,0],[.015,0],[.019,.0035],[.019,.012],[.018,.017],[0,.017]],felt,18)
        shadow(x,.015,z,.19,.173,.57)
        // Flush cross-grain plugs cover through dowels.
        rod([sign*.377,.267,end*.301],[sign*.389,.267,end*.301],.0071,oak)
      }
    }
    for(let j=-3;j<=3;j++){
      panel(j*.088,.28,0,.066,.009,.571,seam,.001)
      panel(0,.273,j*.078,.663,.008,.059,seam,.001)
    }
    pad({x:0,y:.369,z:.042,w:.758,h:.161,d:.721,m:hide})
    pad({x:0,y:.635,z:-.273,w:.71,h:.452,d:.157,m:hide,vertical:true,lean:.202,curve:.033})
    pad({x:.014,y:.532,z:-.089,w:.448,h:.206,d:.171,m:linen,vertical:true,soft:true,lean:.295,roll:-.042})
    // Hand-pulled leather loops secure the back to the actual wooden rail.
    const leather=hide.clone()
    leather.vertexColors=false
    leather.color.multiplyScalar(.73)
    for(const s of [-1,1]){
      const x=s*.211
      rail([[x,.572,-.322],[x,.589,-.337],[x,.61,-.345],[x,.625,-.351],
        [x,.646,-.395],[x,.661,-.417],[x,.682,-.422],[x,.698,-.41],
        [x,.704,-.388],[x,.698,-.365],[x,.669,-.33]],
        .024,leather,31,12,.118,vec(0,0,1))
      rod([x,.608,-.323],[x,.608,-.348],.0035,metal)
      rod([x,.608,-.347],[x,.608,-.350],.0062,metal)
    }
  })

  part('sofa',wool)
  local(sofaX,0,sofaZ,sofaAngle,()=>{
    shadow(0,.015,0,5.08,1.75,.62)
    // The plinth bears on all four glides. Two land outside the pile.
    // Create the separate floor levellers below those feet in room.mjs.
    for(const side of [-1,1])for(const dir of [-1,1]){
      const x=side*1.525,z=dir*.351
      const point=vec(x,0,z).applyAxisAngle(up,sofaAngle).add(vec(sofaX,0,sofaZ))
      const overOak=abs(point.x-3.475)>2.03||abs(point.z+2.62)>1.68
      if(overOak)glides.push(point)
      lathe(x,.015,z,[[0,.008],[.026,.008],[.029,.011],[.033,.066],[.043,.071],[.044,.078],[0,.078]],wood,24)
      lathe(x,.015,z,[[0,0],[.026,0],[.027,.006],[.028,.011],[0,.011]],felt,24)
      lathe(x,.015,z,[[.029,.057],[.035,.06],[.035,.065],[.029,.065]],metal,24)
      shadow(x,overOak?0:.015,z,.218,.20,.69).userData.floorLocked=overOak
    }
    panel(0,.101,0,3.159,.027,.863,seam,.009,0)
    panel(0,.131,0,3.206,.058,.92,wood,.012,0)
    panel(0,.157,0,3.205,.008,.916,seam,.003,0)
    pad({x:0,y:.217,z:0,w:3.27,h:.153,d:.979,m:wool})
    for(const j of [-1,0,1]){
      const px=j*.969
      pad({x:j*.972,y:.537,z:-.405,w:.987,h:.569,d:.187,m:wool,vertical:true})
      pad({x:px,y:.371,z:.095,w:.967,h:.184,d:.794,m:wool})
      pad({x:px+.013*sin(j+1),y:.688,z:-.149,w:.99,h:.55,d:.30,m:wool,soft:true,
           vertical:true,lean:.202+.047*cos(j*3),roll:.036*sin(j*4.2)})
    }
    for(const i of [-1,1]){
      pad({x:i*1.549,y:.433,z:0,w:.205,h:.47,d:.977,m:wool})
    }
    pad({x:-1.184,y:.631,z:.078,w:.465,h:.439,d:.224,m:saffron,soft:true,vertical:true,lean:.38,roll:.29})
    pad({x:1.202,y:.653,z:-.012,w:.486,h:.443,d:.214,m:umber,soft:true,vertical:true,lean:.355,roll:-.21})
    pad({x:1.029,y:.558,z:.206,w:.449,h:.268,d:.193,m:oat,soft:true,vertical:true,lean:.44,roll:.077})
  })

  part('throw')
  local(sofaX,0,sofaZ,sofaAngle,()=>drape(ctx))
  part()
  return {glides,pad}
}

function drape({add,cloth,rail}){
  // Trace the cross-section of the real upholstered arm. The warp falls
  // across the front roll; the hem catches the light at its own tangent.
  const section=new T.CatmullRomCurve3([
    [1.701,.18],[1.69,.395],[1.678,.603],[1.649,.665],[1.584,.681],
    [1.481,.685],[1.438,.642],[1.427,.522],[1.389,.485],[1.271,.479],[1.041,.475]
  ].map(([x,y])=>vec(x,y,0)))
  const g=new T.PlaneGeometry(1,1,84,54),{position:p,uv}=g.attributes,colors=[]
  const length=section.getLength()
  const tassels=[],rim=[]
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)+.5,v=p.getY(i)+.5
    const q=section.getPointAt(u),a=section.getTangentAt(u)
    const wave=cos(v*29+u*5+sin(u*11+v*4))+.29*cos(v*61-u*10)+.29*sin(9*v+u*21)
    const fall=.039+.729*v+.024*sin(u*8)-.066*u
    const drop=sat((fall-.426)*8.55)
    const margin=sat((fall-.543)*5.0)
    const billow=.014*wave+.011+.007*cos(u*18-v*3)
    q.x+=a.y*billow+.009*margin*sin(46*u)
    q.y-=a.x*billow+(fall-.45)*drop*(.89-.56*(1-sat(u*5)))
    q.z=Math.min(.49,fall)+drop*(.038+.026*sin(31*u+v*2)+.024*margin*cos(u*13))
    q.x+=.018*drop
    p.setXYZ(i,q.x,q.y,q.z)
    uv.setXY(i,u*length/.172,v*.729/.172)
    const stripe=v>.937&&v<.961||v>.78&&v<.819
    const tone=(stripe?.47:v>.871&&v<.912?1.22:.95)+.086*wave
    colors.push(tone,tone,tone)
    if(i<85)rim.push(q)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const m=cloth(0x969969)
  m.side=T.DoubleSide;m.vertexColors=true
  const body=add(g,m)
  const edge=m.clone()
  edge.vertexColors=false
  const hem=rail(rim,.0032,edge,154,5)
  hem.castShadow=false
  for(let i=0;i<84;i++)for(let j=0;j<3;j++){
    const a=rim[i].clone().lerp(rim[i+1],j/3)
    const len=.036+.014*sin(i*43+j*18)
    for(let k=0;k<4;k++){
      const b=a.clone().add(vec(.0022*cos(i*9+j+k*2),-len/4,.0021*sin(i+k)))
      tassels.push(...a.toArray(),...b.toArray());a.copy(b)
    }
  }
  const strands=new T.BufferGeometry()
  strands.setAttribute('position',new T.Float32BufferAttribute(tassels,3))
  body.parent.add(new T.LineSegments(strands,new T.LineBasicMaterial({color:0xbfb18e})))
}

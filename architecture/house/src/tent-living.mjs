// A low Scandinavian furniture arrangement, proportioned to the sloping
// walls and the passage around the stair. All furniture dimensions in metres.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {oak,jute} from './loft.mjs?v=linen5'
const {sin,cos,PI,min,max,abs,exp}=Math
const v=(...args)=>new T.Vector3(...args)
const named=(mesh,name)=>{mesh.name=name;return mesh}

// Generate a tile of fine pebbled grain. Two nearest distances give a
// fine recessed network between softly rounded, irregular leather cells.
// The same linear data drives the albedo, relief and specular roughness.
let pebble
function grain(){
  if(pebble)return pebble
  const size=256,grid=48,bytes=new Uint8Array(size*size*4)
  let seed=812
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const dots=Float32Array.from({length:grid*grid*2},()=>.08+random()*.84)
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size*grid,y=j/size*grid
    let d0=10,d1=10
    for(let row=Math.floor(y)-1;row<=Math.floor(y)+1;row++){
      for(let col=Math.floor(x)-1;col<=Math.floor(x)+1;col++){
        const n=2*((col+grid)%grid+grid*((row+grid)%grid))
        const dist=(x-col-dots[n])**2+(y-row-dots[n+1])**2
        if(dist<d0){d1=d0;d0=dist}
        else if(dist<d1)d1=dist
      }
    }
    const g=211+27*Math.min(1,(d1-d0)*5)+15*random()
    bytes[k++]=g;bytes[k++]=g;bytes[k++]=g;bytes[k++]=255
  }
  pebble=new T.DataTexture(bytes,size,size)
  pebble.wrapS=pebble.wrapT=T.RepeatWrapping
  pebble.minFilter=T.LinearMipmapLinearFilter
  pebble.generateMipmaps=true
  pebble.magFilter=T.LinearFilter
  pebble.anisotropy=4
  pebble.needsUpdate=true
  return pebble
}

// Horizontal rings with a rounded rectangle plan. A small number of rings
// can trace a rolled edge or the chamfer under a solid slab without CSG.
function rounded(w,d,r,profile,scale=2.6){
  const pos=[],idx=[],uv=[],steps=12,row=4*(steps+1)+1
  for(const [y,inset] of profile){
    const radius=max(.0003,r-inset)
    for(let j=0;j<row;j++){
      const face=j===row-1?0:Math.floor(j/(steps+1))
      const t=(face+(j===row-1?0:j%(steps+1))/steps)*PI/2
      const x=(face===0||face===3?1:-1)*(w*.5-r)+radius*cos(t)
      const z=(face<2?1:-1)*(d*.5-r)+radius*sin(t)
      const k=pos.length/3
      pos.push(x,y,z);uv.push((x+.4*y)*scale,(z+.4*y)*scale)
      if(j&&k>=row)idx.push(k-row-1,k-1,k,k-row-1,k,k-row)
    }
  }
  const cap=(y,offset,top)=>{
    const c=pos.length/3
    pos.push(0,y,0);uv.push(0,0)
    for(let i=0;i<row-1;i++){
      const k=offset+i
      if(top)idx.push(c,k+1,k)
      else idx.push(c,k,k+1)
    }
  }
  cap(profile[0][0],0,false)
  cap(profile.at(-1)[0],(profile.length-1)*row,true)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// The project photos show low, straight arms and daylight beneath the seat.
// Roll the edges of an indexed box and wrinkle only the loaded faces. The
// same deformation locates the welt, including on the tilted backs.
function upholstery(w,h,d,r,kind,side,pose,parts,piping){
  const seat=kind==='seat',back=kind==='back',cushion=seat||back
  const a=w/2,b=h/2,c=d/2
  const g=new T.BoxGeometry(w,h,d,seat?16:8,back?14:8,cushion?20:10)
  const {position:p,normal:n,uv}=g.attributes,tones=[],shared=new Map()
  const clamp=T.MathUtils.clamp
  const fitted=(x,y,z)=>{
    const core=v(clamp(x,r-a,a-r),clamp(y,r-b,b-r),clamp(z,r-c,c-r))
    const q=v(x,y,z).sub(core).setLength(r).add(core)
    const u=q.z/c,t=back?q.y/b:q.x/a
    const front=max(0,back?-q.x/a:q.y/b)
    const crease=exp(-((abs(u)-.83)**2)*95)*sin(14*t+5*u+side)
    const tension=exp(-((t+(back?.7:-.75))**2)*48)*sin(19*u+side+2*t)
    const billow=(1-u*u)*(1-t*t)
    const settle=exp(-((u-.13*side)**2)*3.5-4*(t-.11)**2)
    const lift=cushion?(.031*billow-(seat?.043:.013)*settle+.006*crease+.0065*tension):.005*billow
    // The pack bows between stitched corners. Uneven tension at the
    // shoulder and the front roll keeps adjacent cushions independent.
    const roll=max(0,1-u*u)
    if(back){
      q.x-=front*lift
      q.y+=max(0,t)**3*roll*(.014+.006*sin(5*u+side))
      q.y-=.008*max(0,front)**2*exp(-((u+.14*side)**2)*3)
    }else{
      q.y+=front*lift
      if(seat){
        const lip=max(0,-t)**3*roll
        q.x-=lip*(.014+.004*cos(5*u+side))
        q.y+=lip*(.009+.003*sin(9*u-1.8*side))
      }
      if(kind==='arm')q.y+=front*(.012*t+.009*t*t)
    }
    return q
  }
  for(let i=0;i<p.count;i++){
    // Concentrate samples at the turn of each radius.
    const point=fitted(a*sin(PI*.5*p.getX(i)/a),b*sin(PI*.5*p.getY(i)/b),c*sin(PI*.5*p.getZ(i)/c))
    const {x,y,z}=point
    const seams=(abs(p.getX(i))>a-1e-6)+(abs(p.getY(i))>b-1e-6)+(abs(p.getZ(i))>c-1e-6)
    if(seams>1){
      const key=[x,y,z].map(v=>Math.round(v*1e5)).join(',')
      if(!shared.has(key))shared.set(key,[])
      shared.get(key).push(i)
    }
    p.setXYZ(i,x,y,z)
    uv.setXY(i,(abs(n.getZ(i))>.5?x:z)*4.6+side*.41,(abs(n.getY(i))>.5?x:y)*4.6)
    const edge=(abs(z)/c)**9
    const pinch=cushion?.21*edge+.19*max(0,back?-y/b:x/a)**5:0
    const tone=(.92+.08*y/b-pinch)*(1+.029*sin(9*x+13*z+side)+.018*cos(17*y-7*z))
    tones.push(tone,tone,tone)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  g.computeVertexNormals()
  // Keep UV seams for the grain but remove hard shading at face boundaries.
  for(const indices of shared.values())if(indices.length>1){
    const avg=v()
    for(const i of indices)avg.add(v().fromBufferAttribute(n,i))
    avg.normalize()
    for(const i of indices)n.setXYZ(i,avg.x,avg.y,avg.z)
  }
  parts.push(g.applyMatrix4(pose))
  if(!cushion)return
  const path=[]
  const edge=(s,t)=>path.push(back?fitted(-a+.52*r,b*s,c*t):fitted(a*s,b-.52*r,c*t))
  for(const sign of [-1,1]){
    for(let i=0;i<14;i++)edge(sign*cos(PI*i/14),sign)
    for(let i=0;i<20;i++)edge(-sign,sign*cos(PI*i/20))
  }
  const cord=new T.TubeGeometry(new T.CatmullRomCurve3(path,true),88,.0023,5,true)
  piping.push(cord.applyMatrix4(pose))
}

// A single non-repeating short hair pattern. The spine is darker, the
// flank markings break into warm white at irregular distances from it.
let hideMap
function hair(){
  if(hideMap)return hideMap
  const size=384,pixels=new Uint8Array(size*size*4)
  let seed=752
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  const strands=Float32Array.from({length:size*size},noise)
  const smooth=T.MathUtils.smoothstep
  for(let j=0,k=0;j<size;j++){
    const t=j/size*2-1,drift=.047*sin(8*t)+.021*cos(17*t)
    for(let i=0;i<size;i++){
      const u=i/size*2-1,x=u-drift
      const wisp=strands[j*size+i]
      const ripple=sin(17*x+sin(13*t))+sin(12*t-8*x)+.55*cos(33*t+16*x)
      const thread=strands[(j>>2)*size+(i+size+Math.round(8*x*t+5*drift))%size]
      const grain=.045*ripple+.028*thread+.018*wisp
      const spine=1-smooth(abs(x)+grain,.055,.54)
      const cream=smooth(abs(x)+grain+.052*cos(6*t+u*3)+.105*t*t,.52,.702)
      const brown=1-.51*spine+.043*ripple
      const glint=1+.14*wisp+.16*thread
      const fur=brown*(1-cream)
      pixels[k++]=min(255,(135*fur+230*cream)*glint)
      pixels[k++]=min(255,(89*fur+215*cream)*glint)
      pixels[k++]=min(255,(60*fur+191*cream)*glint)
      pixels[k++]=255
    }
  }
  hideMap=new T.DataTexture(pixels,size,size)
  hideMap.colorSpace=T.SRGBColorSpace
  hideMap.magFilter=T.LinearFilter
  hideMap.minFilter=T.LinearMipmapLinearFilter
  hideMap.generateMipmaps=true
  hideMap.anisotropy=4
  hideMap.needsUpdate=true
  return hideMap
}

function hideRug(add,living,centre,length,loftDepth){
  const w=min(2.04,living-.24),d=min(length+.33,loftDepth-.33),x=living-.418-w*.5
  // In the shortest houses leave the spiral stair a clear circle.
  const middle=max(centre,-loftDepth+d*.5+.06)
  // Unequal shoulders, narrow waist, four lobes. The rings share a contour
  // down to the underside and continue out as a feathered contact shadow.
  const shape=new T.CatmullRomCurve3([
    [-.05,-.85],[.27,-.78],[.77,-.98],[.89,-.9],[.76,-.52],[.68,-.18],
    [.71,.25],[.97,.72],[.89,.78],[.48,.68],[.29,.85],[.01,.98],
    [-.27,.87],[-.41,.69],[-.87,.84],[-.96,.78],[-.74,.29],[-.72,-.14],
    [-.81,-.55],[-.94,-.87],[-.85,-.97],[-.32,-.78]
  ].map(([u,t])=>v(u*w*.5,0,t*d*.5)),true)
  const count=144,edge=[]
  for(let k=0;k<count;k++){
    const p=shape.getPoint(k/count)
    edge.push(p.multiplyScalar(1+.004*sin(1.71*k)+.002*cos(2.41*k)))
  }
  const radial=(profile,shadow=false)=>{
    const pos=[],uv=[],tone=[],idx=[]
    for(const [r,Y,weight] of profile){
      for(let i=0;i<count;i++){
        const p=edge[i],X=p.x*r,Z=p.z*r
        const k=pos.length/3
        const lift=shadow?0:(.0015+.0015*sin(18*X+21*Z))*r**9
        pos.push(X,Y+lift,Z)
        uv.push(.5+X/w,.5+Z/d)
        if(shadow)tone.push(1,1,1,weight)
        else{
          const light=weight*(1-.24*T.MathUtils.smoothstep(X/w,.32,.5))
          tone.push(light,light,light)
        }
        if(k>=count){
          const next=i===count-1?k-count+1:k+1
          idx.push(k-count,next-count,k,k,next-count,next)
        }
      }
    }
    if(!shadow){
      const center=pos.length/3
      pos.push(0,.005,0);uv.push(.5,.5);tone.push(1,1,1)
      for(let i=0;i<count;i++)idx.push(center,(i+1)%count,i)
    }
    const g=new T.BufferGeometry()
    for(const [key,values,size] of [['position',pos,3],['uv',uv,2],['color',tone,shadow?4:3]])g.setAttribute(key,new T.Float32BufferAttribute(values,size))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  const top=radial([[.64,.005,1],[.88,.0055,1],[.995,.006,1],[1,.003,.81],[1,.0002,.49]])
  const map=hair()
  const pile=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00042,roughness:.88,vertexColors:true})
  named(add(top,pile,x,0,middle),'Hide rug · chestnut and cream').castShadow=false
  const rim=radial([[.98,.0008,.4],[1.001,.0008,.29],[1.02,.0008,0]],true)
  const shadow=new T.MeshBasicMaterial({color:0x2f1b10,vertexColors:true,transparent:true,depthWrite:false})
  const cast=named(add(rim,shadow,x,0,middle),'Hide rug · edge contact')
  cast.castShadow=cast.receiveShadow=false
}

export function loungeSuite({add,room,s,finish,radius,heightAt,loftDepth}){
  const length=min(2.164,loftDepth-.365),rear=-.531-length,centre=rear+length*.5
  const living=min(s.width*.302,radius(rear)*(1-1.06/heightAt(rear))-.456+.1*(-rear))
  const leather=s.fabric==='Espresso leather'
  const skin=leather?new T.MeshStandardMaterial({color:0x503024,roughness:.49,map:grain(),bumpMap:grain(),roughnessMap:grain(),bumpScale:.00067}):room.fabric.clone()
  if(!leather)skin.color.set(s.fabric==='Sage linen'?0x92a187:0xf5f2e8)
  const welt=skin.clone()
  welt.color.multiplyScalar(.62)
  skin.vertexColors=true
  const parts=[],piping=[],feet=[],arm=.139,width=(length-2*arm-.016)*.5
  const pose=(x,y,z,lean=0,tip=0)=>new T.Matrix4().makeRotationFromEuler(new T.Euler(tip,0,lean)).setPosition(x,y,z)
  upholstery(.867,.119,length-.018,.027,'base',0,pose(0,.182,0),parts,piping)
  upholstery(.156,.401,length-.041,.041,'rail',0,pose(.349,.431,0),parts,piping)
  room.shade(living,0,centre,1.44,length+.61,.58)
  for(const side of [-1,1]){
    const z=side*(width+.007)/2
    upholstery(.727,.178,width,.056,'seat',side,pose(-.086,.325,z),parts,piping)
    upholstery(.217,.396,width-.003,.07,'back',side,pose(.148,.568+.004*side,z,-.176+.012*side,.011*side),parts,piping)
    upholstery(.746,.329,arm,.037,'arm',side,pose(-.063,.393,side*(length-arm)/2),parts,piping)
    room.shade(living,0,centre+side*length*.263,1.16,length*.82,.52)
    for(const dir of [-1,1]){
      const fx=dir*.359,fz=side*(length*.5-.084)
      feet.push(new T.CylinderGeometry(.023,.014,.13,12).translate(fx,.065,fz))
      room.shade(living+fx,0,centre+fz,.168,.164,.87)
    }
  }
  const trim=finish('#30251f')
  const legs=new T.MeshStandardMaterial({color:0x282522,metalness:.67,roughness:.32})
  named(add(join(feet),legs,living,0,centre),'Sofa · tapered feet')
  named(add(join(parts),skin,living,0,centre),'Sofa · low arms and cushions')
  named(add(join(piping),welt,living,0,centre),'Sofa · cushion welts')
  hideRug(add,living,centre,length,loftDepth)
  // Opal mushroom lamp on a patinated metal foot.
  const lx=living+.365,lz=-.297
  const opal=new T.MeshStandardMaterial({color:0xfff8e8,roughness:.39,emissive:0xffcf8f,emissiveIntensity:s.lights[2]*1.42})
  room.turn(lx,0,lz,[[0,0],[.105,.002],[.112,.01],[.091,.026],[.052,.062],[.033,.228],[.042,.288],[.032,.309],[0,.31]],trim)
  room.turn(lx,.281,lz,[[0,0],[.136,0],[.155,.007],[.144,.057],[.111,.105],[.063,.132],[0,.139]],opal)
  room.shade(lx,0,lz,.45,.46,.76)
  return {living,lx,lz}
}

// Rounded wishbone chairs in bent oak. Keep all supports in one indexed
// batch. Nothing here changes the quoted shell and finish quantities.
function join(parts){
  const g=mergeGeometries(parts)
  for(const part of parts)part.dispose()
  return g
}

function chair(){
  const timber=[],feet=[]
  function spindle(points,low,high,rows=10,depth=1){
    const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)))
    const g=new T.TubeGeometry(curve,rows,low,9,false)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const t=Math.floor(i/10)/rows,mid=curve.getPointAt(t)
      const k=1+(high/low-1)*t
      p.setXYZ(i,mid.x+(p.getX(i)-mid.x)*k,mid.y+(p.getY(i)-mid.y)*k*depth,mid.z+(p.getZ(i)-mid.z)*k)
    }
    g.computeVertexNormals()
    timber.push(g)
  }
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      const toe=[a*.221,.003,b*.214]
      feet.push(v(...toe))
      const path=[toe,[a*.204,.183,b*.194],[a*.182,.417,b*.169]]
      if(b===1)path.push([a*.196,.579,.185],[a*.213,.744,.166])
      spindle(path,.0137,.0215)
    }
    spindle([[0,.56,.195],[a*.035,.648,.212],[a*.117,.757,.221]],.022,.015)
    spindle([[a*.18,.4,-.177],[a*.185,.393,.009],[a*.184,.4,.18]],.016,.016,8,1.48)
    spindle([[-.188,.404,a*.173],[0,.389,a*.182],[.188,.404,a*.173]],.017,.017,9,1.42)
    spindle([[a*.207,.162,-.199],[a*.206,.162,.198]],.009,.009,2)
    spindle([[a*.183,.419,-.145],[a*.235,.555,-.073],[a*.267,.682,-.036]],.016,.014)
  }
  spindle([[0,.416,.178],[0,.505,.188],[0,.593,.2]],.026,.022)
  spindle([[-.265,.676,-.078],[-.267,.687,.017],[-.219,.734,.163],[-.126,.757,.219],[0,.765,.235],[.126,.757,.219],[.219,.734,.163],[.267,.687,.017],[.265,.676,-.078]],.0175,.0175,52,1.44)
  for(const side of [-1,1])timber.push(new T.SphereGeometry(.0175,10,8).scale(1,1.44,1).translate(side*.265,.676,-.078))
  const cord=rounded(.445,.417,.072,[[.414,.042],[.417,.012],[.426,0],[.447,0],[.457,.012],[.46,.033]],7.2)
  const p=cord.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setY(i,p.getY(i)-.014*max(0,1-(x/.222)**2)*max(0,1-(z/.208)**2))
  }
  cord.computeVertexNormals()
  return {frame:join(timber),cord,feet}
}

function turned(profile,steps=72){
  return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),steps)
}

export function diningSuite({add,room,s}){
  const z=-1.51,back=z-1.035,reach=s.length/.8
  // Allow for the skew, rake and taper at the farthest backrest.
  const centre=-back*min(s.width*.33/s.length,.165)
  const wall=centre-s.width*.5*(1+back/reach-.86*(reach+s.projection)/(s.height*reach))
  const x=max(-min(s.width*.234,1.756),wall+.407)
  const oakFrame=oak(0xc1a17b,'y'),tableTop=oak(0xd4b58f,'x')
  const cord=new T.MeshStandardMaterial({color:0xddcbb0,map:jute(),bumpMap:jute(),bumpScale:.0012,roughness:.98})
  const {frame,cord:seat,feet}=chair()
  const chairs=[],seats=[]
  for(const side of [-1,1]){
    const angle=side===1?.367:PI-.35
    const pose=new T.Matrix4().makeRotationY(angle).setPosition(x+.036,0,z+side*.68)
    chairs.push(frame.clone().applyMatrix4(pose))
    seats.push(seat.clone().applyMatrix4(pose))
    for(const foot of feet){
      const at=foot.clone().applyMatrix4(pose)
      room.shade(at.x,0,at.z,.14,.14,.73)
    }
    room.shade(x+.036,0,z+side*.68,.812,.705,.45)
  }
  frame.dispose()
  seat.dispose()
  named(add(join(chairs),oakFrame),'Steam bent oak · chair frames')
  named(add(join(seats),cord),'Woven paper cord · seats')
  const surface=turned([[0,.693],[.395,.693],[.444,.701],[.48,.718],[.486,.723],[.487,.731],[.485,.736],[.477,.74],[.46,.74],[0,.74]])
  named(add(surface,tableTop,x,0,z),'Pale oak · eased edge dining table')
  const foot=turned([[0,.002],[.185,.002],[.193,.009],[.192,.018],[.139,.129],[.11,.422],[.114,.635],[.13,.662],[.193,.683],[.2,.696],[0,.696]])
  named(add(foot,oakFrame,x,0,z),'Tapered oak pedestal')
  room.shade(x,0,z,1.22,1.22,.51)
  room.shade(x,0,z,.72,.72,.78)
  const clay=new T.MeshStandardMaterial({color:0x948372,side:T.DoubleSide,roughness:.77})
  const bowl=turned([[0,0],[.058,0],[.061,.007],[.099,.018],[.133,.039],[.155,.063],[.156,.069],[.152,.071],[.142,.062],[.12,.044],[.093,.031],[.05,.022],[0,.021]],48)
  named(add(bowl,clay,x+.034,.741,z-.014),'Hand-thrown stoneware')
  room.shade(x+.034,.74,z-.014,.393,.363,.75)
}

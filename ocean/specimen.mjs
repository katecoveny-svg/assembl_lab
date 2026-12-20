// Anatomical measurements in the original 1254-unit profile space.
// x, crown, belly and half-width are in a common local space. The radius
// at the cheek, jaw and peduncle is independent of the lateral silhouette.
const forms=[
  {
    axis:260,nose:12,length:1233,eye:[161,224,24.6],chin:[335,100,354,13,32],
    stations:[[22,300,355,31],[45,272,374,44],[85,224,391,60],[135,177,403,74],[196,128,414,85],[260,99,425,91],[340,78,432,101],[449,74,435,109],[552,85,434,105],[675,112,409,94],[777,154,372,73],[858,189,336,46],[918,212,316,32],[955,219,310,23],[985,216,311,15],[1027,208,318,1.5]],
    dorsal:[351,896,23,2],ventral:[646,871,11,3],fork:[1138,109,403,934],pectoral:[347,297,35,201,71],pelvic:[353,418,119,37]
  },{
    axis:684,nose:16,length:1225,eye:[122,677,29],chin:[708,73,733,8,26],
    stations:[[24,691,724,25],[44,660,746,35],[78,621,772,44],[122,584,793,53],[180,555,815,63],[245,532,835,72],[348,512,856,82],[441,502,864,89],[548,503,861,87],[661,517,836,77],[765,544,798,61],[849,586,766,45],[925,624,739,30],[965,641,731,20],[1010,648,723,8]],
    dorsal:[339,935,35,2],ventral:[524,921,26,3],fork:[1136,523,858,960],pectoral:[276,700,26,174,59],pelvic:[303,837,114,46]
  },{
    axis:1078,nose:8,length:1236,eye:[107,1067,24],chin:[1090,94,1129,10,30],
    stations:[[19,1074,1111,29],[51,1049,1134,40],[109,1020,1156,53],[180,995,1175,68],[277,970,1188,79],[402,954,1193,86],[503,955,1192,82],[635,965,1180,72],[760,983,1158,60],[876,1012,1137,42],[980,1038,1118,24],[1012,1043,1111,17],[1042,1045,1108,9]],
    dorsal:[381,856,22,3],ventral:[661,890,12,3],fork:[1137,921,1243,995],pectoral:[287,1084,22,143,27],pelvic:[338,1177,104,66]
  }
]
const {abs,cos,exp,max,min,PI,sin,sqrt}=Math
const fit=x=>max(0,min(1,x)),mix=(a,b,t)=>a+(b-a)*t
const bell=x=>exp(-x*x)
function station(rows,x){
  const i=max(1,rows.findIndex(q=>q[0]>=x))
  if(x>=rows.at(-1)[0])return rows.at(-1).slice(1)
  const a=rows[i-1],b=rows[i],prev=rows[i-2]||a,next=rows[i+1]||b
  const d=b[0]-a[0],t=fit((x-a[0])/d)
  return [1,2,3].map(k=>mix(a[k],b[k],t*t*(3-2*t))+d*t*(1-t)*
    ((1-t)*(b[k]-prev[k])/(b[0]-prev[0])-t*(next[k]-a[k])/(next[0]-a[0])))
}
export function anatomy(T,index,detailed,compact=false,wide=false){
  const f=forms[index],rows=f.stations,p=[],tex=[],coords=[],parts=[],faces=[]
  const [ex,ey,r]=f.eye,[lip,corner,hinge,thick]=f.chin
  const at=x=>station(rows,x)
  const start=rows[0][0],end=rows.at(-1)[0]
  function sheet(part,n,m,point){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,k=parts.length
      const [x,y,z,tx=x,ty=y,w=0]=point(u,v)
      p.push((x-f.nose)/f.length-.5,(f.axis-y)/f.length,z/f.length)
      tex.push(tx/1254,ty/1254,w)
      coords.push(u,v);parts.push(part)
      if(i*j)faces.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  const orbit=(x,y)=>Math.hypot((x-ex)/r,(y-ey)/r)
  function width(x,y,section=at(x)){
    const [h,b,z]=section
    const a=(2*y-b-h)/(b-h)
    const curve=sqrt(max(0,1-a*a))
    const d=orbit(x,y)
    // Cut a socket into the head, with a raised supraorbital ridge, cheek
    // and bony edge to the gill cover. Close to the spine the keel narrows.
    const jaw=bell((y-lip)/47)*bell((x-corner)/74)
    const cheek=bell((y-ey-39)/67)*bell((x-ex-68)/67)
    const operculum=bell((x-(index===0?322:269)+.0048*(y-ey-12)**2)/11)*bell((y-ey)/112)
    const relief=3.5*bell((d-1.10)/.36)-5*bell(d/.83)+5*cheek+4*jaw+4*operculum
    return (z*(1+a*.067-.16*a*a)+relief*sqrt(fit((x-f.nose)/(start-f.nose))))*curve
  }
  // Resolve the face and fin silhouette at inspection distance. The
  // smaller mesh shares the same atlas and stations for the background.
  const nx=detailed?(wide?48:compact?78:164):(compact?23:37)
  const ny=detailed?(wide?24:compact?40:76):(compact?14:20)
  // Build the upper and lower jaw from the profile of each species.
  // The commissure runs back along the cheek. Only the lower arc opens.
  const nose=f.nose
  const rings=Array.from({length:nx+1},(_,i)=>{
    const u=i/nx,x=mix(nose,end,u*(.095+.905*u))
    const [top,bottom,half]=at(x)
    const roll=sqrt(fit((x-nose)/(start-nose)))
    const h=mix(lip-6,top,roll),b=mix(lip-3,bottom,roll)
    const v=fit((x-nose)/(corner-nose)),seal=1-v*v*(3-2*v)
    // The jaw turns under the snout before sweeping back to the hinge.
    const ridge=mix(lip,hinge,v**1.27)-4.6*seal+1.7*sin(PI*v)*seal
    const tip=1-Math.exp(-.069*(x-nose))
    const centre=mix((h+b)/2,ridge,fit((corner+36-x)/36))
    return {x,h,b,z:half*roll,centre,seal,gap:thick*(.036+.028*tip)*seal}
  })
  function face(i,side,lower,v){
    const {x,h,b,z,centre,seal,gap}=rings[i]
    const rim=centre+(lower?gap:-gap)
    const c=cos(v*PI*.5),a=sin(v*PI*.5)
    const y=mix(rim,lower?b:h,a)
    const cushion=seal*bell((y-centre)/(thick*1.05))
    const flank=width(x,y,[h,b,z])*(1+.09*cushion)
    // Rounded lip with a shadowed fold, continuous into the cheeks.
    const w=max(0,flank-(1-v)**10*seal*min(flank*.11,2.6))
    const weight=lower?seal*c*c:0
    // Parameterise the undistorted body, from belly to dorsal ridge.
    // Both sides share their coordinates at the two keel seams.
    const arc=Math.asin(2*fit((b-y)/(b-h))-1)/PI+.5
    const tx=(x-nose)/f.length
    // Fleshy scales run out in a soft crescent over the caudal rays.
    const fold=fit((x-end+72)/72)
    const edge=x-(index===0?37:23)*fold*fold*(2*arc-1)**2
    return [edge,y,side*w,tx*1254,arc*1254,seal>0?-1-weight:orbit(x,y)]
  }
  const m=Math.max(4,Math.round(ny/4))
  // Draw the near flank first for side-on views from +Z.
  for(const side of [1,-1]){
    for(const lower of [false,true]){
      sheet(0,nx,m,(u,v)=>face(Math.round(nx*u),side,lower,
        (lower===(side>0))?v:1-v))
    }
    const count=rings.findIndex(o=>o.x>=corner)
    sheet(3,count,detailed?5:2,(u,v)=>{
      const i=Math.round(u*count),{x,centre,gap,seal}=rings[i]
      const upper=face(i,side,false,0)[2],lower=face(i,side,true,0)[2]
      const recess=sin(PI*v)*seal
      const z=mix(upper,lower,v)*(1-.20*recess)
      return [x+1.6*recess,centre+gap*(2*v-1),z,x,centre,v*seal]
    })
  }
  for(const x of [end]){
    const [h,b]=at(x)
    sheet(0,detailed?4:1,detailed?24:8,(u,v)=>{
      const y=mix(h,b,v)
      const arc=.5+Math.asin(1-2*v)/PI
      return [x-(index===0?37:23)*(2*arc-1)**2,y,width(x,y)*(2*u-1),1254*(x-nose)/f.length,1254*arc,3]
    })
  }
  for(const side of [-1,1]){
    // A continuous convex cornea and a fleshy rim, seated in the orbit.
    sheet(1,detailed?(wide?16:compact?32:50):13,detailed?(wide?5:compact?11:18):4,(u,v)=>{
      const a=2*PI*u,rr=v*1.11
      const x=ex+r*rr*cos(a),y=ey+r*.923*rr*sin(a)
      const bulge=r*(.35*(1-min(1,rr*rr))+.028*bell((rr-.99)/.19))
      const w=width(x,y)+bulge+4.3*bell(rr/.74)+.62
      return [x,y,side*w,x,y,rr]
    })
  }
  const solid=faces.length
  for(const sign of [-1,1]){
    const [a,b,rays]=sign<0?f.dorsal:f.ventral
    sheet(sign<0?5:9,rays*(detailed?(compact?2:4):1),detailed?(wide?4:compact?8:10):2,(u,v)=>{
      const x=mix(a,b,u),y=at(x)[sign<0?0:1],envelope=sin(PI*u)**.54
      const crest=index===0?27+39*bell((u-.19)/.22)+7*bell((u-.76)/.18):index===1?24+25*bell((u-.78)/.22):63*bell((u-.15)/.17)+37*bell((u-.73)/.16)
      const height=sign<0?crest:((index===0?38:index===1?49:40)*(.61+.56*sin(PI*u)))
      const cuts=(sign<0&&u<.43&&index!==1?.18:.065)*abs(sin(PI*u*rays))**.8
      const px=x+v*envelope*(29+u*80)
      const py=y+sign*(height*v*envelope*(1-cuts)-4*(1-v))
      return [px,py,2.4*cos(u*PI*rays)*v,x,y+sign*((sign<0?12:9)*v-6),envelope]
    })
  }
  const [notch,top,bottom,base]=f.fork
  sheet(6,detailed?(wide?38:compact?76:114):20,wide?6:detailed?13:3,(u,v)=>{
    // Each ray begins inside the peduncle. Upper and lower lobes have
    // different lengths, a rolled tip and a web between successive rays.
    const s=2*u-1,e=abs(s),h=s<0?f.axis-top:bottom-f.axis
    const root=base+42*(1-e*e),t=fit((e-.86)/.14)
    const rim=notch+(1240-notch)*e**1.82-28*t*t-(s>0?14:0)*e
    const edge=rim-2.45*abs(sin(PI*19*u))**.7
    const x=mix(root,edge,v)+12*sin(PI*v)*e
    const sweep=1-(1-v)**1.23
    const y=f.axis+mix(s*(index===0?38:31),s*h*(1-.068*t*t),sweep)+s*4*sin(PI*v)+4*(1-e)
    return [x,y,2.2*sin(PI*s)*v,x,y,1-e]
  })
  for(const side of [-1,1]){
    const [x,y,baseHeight,length,drop]=f.pectoral
    sheet(7,detailed?(wide?10:compact?20:36):7,wide?6:detailed?12:3,(u,v)=>{
      const span=length*(.99-.62*u**1.72+.048*sin(PI*u)),yy=y+u*baseHeight
      const px=x+.049*span*u+span*v
      const py=yy+v*(drop*(.4+.73*u)+26*u*(1-u))+v*(1-v)*12
      const z=width(x,yy)+2+v*(38+21*sin(PI*u))+7*sin(PI*v)
      return [px,py,side*z,px,py,1]
    })
    const [xx,yy,len,h]=f.pelvic
    sheet(8,wide?8:detailed?16:6,detailed?6:2,(u,v)=>{
      const x=xx+42*u+.77*len*v*(1-.52*u)
      const y=at(xx+42*u)[1]-14+h*v*(1.26-.69*u)
      return [x,y,side*(12+v*51),xx,yy,1]
    })
  }
  const g=new T.BufferGeometry()
  for(const [id,data,size] of [['position',p,3],['uv',coords,2],['sectionId',parts,1],['nature',tex,3]]){
    g.setAttribute(id,new T.Float32BufferAttribute(data,size))
  }
  g.setIndex(faces)
  g.addGroup(0,solid,0);g.addGroup(solid,faces.length-solid,1)
  g.computeVertexNormals()
  // Smooth the four sheet seams where they really meet, keeping the
  // two edges of the open mouth independent.
  const n=g.attributes.normal
  const joins=new Map(),normal=new T.Vector3()
  for(let i=0;i<parts.length;i++){
    if(parts[i]!==0)continue
    if(coords[i*2+1]!==0&&coords[i*2+1]!==1&&coords[i*2]!==0)continue
    const key=[0,1,2].map(j=>Math.round(p[i*3+j]*1e5)).join(',')
    if(!joins.has(key))joins.set(key,[])
    joins.get(key).push(i)
  }
  for(const ids of joins.values())if(ids.length>1){
    normal.set(0,0,0)
    for(const k of ids){normal.x+=n.getX(k);normal.y+=n.getY(k);normal.z+=n.getZ(k)}
    normal.normalize()
    for(const k of ids)n.setXYZ(k,normal.x,normal.y,normal.z)
  }
  g.computeBoundingSphere();g.boundingSphere.radius+=.115
  return g
}

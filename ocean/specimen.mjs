// Hand-placed anatomical stations on the three-row 1254 px colour atlas.
// x, crown, belly and half-width are in a common local space. The radius
// at the cheek, jaw and peduncle is independent of the lateral silhouette.
const forms=[
  {
    axis:260,nose:12,length:1233,eye:[158,231,33],chin:[335,100,354,13,32],
    stations:[[22,300,355,31],[45,272,374,44],[85,224,391,60],[135,177,403,74],[196,128,414,85],[260,99,425,91],[340,78,432,101],[449,74,435,109],[552,85,434,105],[675,112,409,94],[777,154,372,73],[858,189,336,46],[925,214,318,30],[959,220,312,22],[997,225,306,8]],
    dorsal:[351,896,23,2],ventral:[646,871,11,3],fork:[1123,89,439,944],pectoral:[347,297,35,201,71],pelvic:[353,418,119,37]
  },{
    axis:684,nose:16,length:1225,eye:[122,677,34],chin:[708,73,733,8,26],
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
export function anatomy(T,index,detailed,compact=false){
  const f=forms[index],rows=f.stations,p=[],tex=[],coords=[],parts=[],faces=[]
  const [ex,ey,r]=f.eye,[lip,corner,hinge,thick,span]=f.chin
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
    const relief=5*bell((d-1.10)/.24)-9*bell(d/.83)+5*cheek+4*jaw+4*operculum
    return (z*(1+a*.067-.16*a*a)+relief)*curve
  }
  // Resolve the face and fin silhouette at inspection distance. The
  // smaller mesh shares the same atlas and stations for the background.
  const nx=detailed?(compact?108:184):(compact?29:44)
  const ny=detailed?(compact?52:80):(compact?14:20)
  const muzzle=(s,c)=>{
    const d=span*.91
    return [f.nose+(.34*d)*s*s,lip+(hinge-lip)*.19*s*s-.32*thick*c,d*s]
  }
  // More rings over the face and fewer over the trunk.
  const rings=Array.from({length:nx+1},(_,i)=>{
    const t=i/nx,x=mix(start,end,t*(.23+.77*t))
    return [x,at(x)]
  })
  sheet(0,nx,ny,(u,v)=>{
    const [x,row]=rings[Math.round(u*nx)],[h,b]=row
    const a=v*PI*2,y=mix(h,b,(1-cos(a))*.5)
    const z=Math.sign(sin(a))*width(x,y,row)
    const edge=fit((x-start)/74)
    const py=mix(h+3,b-3,(1-cos(a))*.5)
    const safeX=x+(.5+.5*abs(cos(a)))*(1-edge)*9
    // Use the lip pigment under the articulated mouth, never a painted gap.
    const u0=fit((x-start)/44),k=u0*u0*(3-2*u0)
    if(u0<1){
      const c=cos(a),s=sin(a)
      const [mx,my,mz]=muzzle(s,c)
      const gap=fit(-c*2.5)*(1-u0)**2
      // At the opening, the two lips are opposite halves of the very
      // same ring. Their surfaces fair straight into the snout and chin.
      const lobe=bell((u0-.163)/.097)
      const q=mix(mx,x,k)-lobe*thick*.24
      const height=mix(my,y,u0**.76)-c*lobe*thick*.22
      return [q,height,mix(mz,z,k)+lobe*2.7*s,
        mix(f.nose+16+21*abs(s),safeX,u0),mix(lip-c*thick*.96,py,u0),-1-gap]
    }
    return [x,y,z,safeX,py,orbit(x,y)]
  })
  for(const x of [end]){
    const [h,b]=at(x)
    sheet(0,detailed?4:1,detailed?24:8,(u,v)=>{
      const y=mix(h,b,v)
      return [x,y,width(x,y)*(2*u-1),x+7,y,3]
    })
  }
  for(const side of [-1,1]){
    // A continuous convex cornea and a fleshy rim, seated in the orbit.
    sheet(1,detailed?(compact?38:56):13,detailed?(compact?12:19):4,(u,v)=>{
      const a=2*PI*u,rr=v*1.11
      const x=ex+r*rr*cos(a),y=ey+r*.953*rr*sin(a)
      const bulge=r*(.52*(1-min(1,rr*rr))+.061*bell((rr-.99)/.09))
      const w=width(x,y)+bulge+7.5*bell(rr/.73)+.72
      return [x,y,side*w,x,y,rr]
    })
  }
  sheet(3,ny/2,detailed?7:2,(u,v)=>{
    const theta=(u-.5)*PI,s=sin(theta),c=cos(theta)
    const [x,y,z]=muzzle(s,c*(1-2*v))
    return [x-1+sin(PI*v)*c*4,y,z,corner,hinge,v*fit(2.5*c)]
  })
  const solid=faces.length
  for(const sign of [-1,1]){
    const [a,b,rays]=sign<0?f.dorsal:f.ventral
    sheet(sign<0?5:9,rays*(detailed?(compact?3:5):1),detailed?(compact?8:10):2,(u,v)=>{
      const x=mix(a,b,u),y=at(x)[sign<0?0:1],envelope=sin(PI*u)**.54
      const crest=index===0?35+48*bell((u-.19)/.23):index===1?24+25*bell((u-.78)/.22):63*bell((u-.15)/.17)+37*bell((u-.73)/.16)
      const height=sign<0?crest:((index===0?38:index===1?49:40)*(.61+.56*sin(PI*u)))
      const cuts=(sign<0&&u<.43&&index!==1?.32:.095)*abs(sin(PI*u*rays))**.8
      const px=x+v*envelope*(29+u*80)
      const py=y+sign*(height*v*envelope*(1-cuts)-4*(1-v))
      return [px,py,2.4*cos(u*PI*rays)*v,x,y+sign*((sign<0?12:9)*v-6),envelope]
    })
  }
  const [notch,top,bottom,base]=f.fork
  sheet(6,detailed?(compact?68:93):20,detailed?13:3,(u,v)=>{
    const s=2*u-1,e=abs(s),h=s<0?f.axis-top:bottom-f.axis
    const root=base+(1219-base)*e**1.22
    const edge=notch+(1240-notch)*e**1.69-2.6*abs(sin(PI*23*u))
    const x=mix(root,edge,v),y=f.axis+s*h*(.94+.06*v)
    return [x,y,3.2*sin(PI*s)*v,x-5*v,y,1-e]
  })
  for(const side of [-1,1]){
    const [x,y,baseHeight,length,drop]=f.pectoral
    sheet(7,detailed?(compact?32:40):7,detailed?12:3,(u,v)=>{
      const span=length*(.99-.62*u**1.72+.048*sin(PI*u)),yy=y+u*baseHeight
      const px=x+.049*span*u+span*v
      const py=yy+v*(drop*(.4+.73*u)+26*u*(1-u))+v*(1-v)*12
      const z=width(x,yy)+2+v*(38+21*sin(PI*u))+7*sin(PI*v)
      return [px,py,side*z,px,py,1]
    })
    const [xx,yy,len,h]=f.pelvic
    sheet(8,detailed?16:6,detailed?6:2,(u,v)=>{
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
  // Join the two normal samples across the dorsal UV seam.
  const n=g.attributes.normal
  for(let i=0;i<=nx;i++){
    const j=i+ny*(nx+1)
    const normal=new T.Vector3().fromBufferAttribute(n,i).add(new T.Vector3().fromBufferAttribute(n,j)).normalize()
    for(const k of [i,j])n.setXYZ(k,normal.x,normal.y,normal.z)
  }
  g.computeBoundingSphere();g.boundingSphere.radius+=.115
  return g
}

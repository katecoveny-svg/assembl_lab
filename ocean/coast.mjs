import {species,profile} from './fish.mjs?v=1'
// Original geometry for Ocean Studio. Each vertex stores position / material,
// normal / seed and colour / bend. Shared interleaved layout for both APIs.
const {PI,sin,cos,exp,sqrt,hypot,abs,max,min}=Math,tau=2*PI
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const unit=a=>{let m=hypot(...a)||1;return a.map(x=>x/m)}
function sample(rows,t){
  const i=max(1,rows.findIndex(r=>r[0]>=t))
  const a=rows[i-1],b=rows[i],p=rows[i-2]||a,q=rows[i+1]||b,d=b[0]-a[0],u=(t-a[0])/d
  return a.map((v,j)=>v+(b[j]-v)*u*u*(3-2*u)+u*(1-u)*d*((1-u)*(b[j]-p[j])/(b[0]-p[0])-u*(q[j]-v)/(q[0]-a[0])))
}
export function build(small=false){
  let state=148
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  let verts=new Float32Array((small?520000:820000)*12),indices=new Uint32Array((small?520000:820000)*6)
  let count=0,end=0
  function point(p,n,c,kind,id,w){
    const k=count++*12
    verts[k]=p[0];verts[k+1]=p[1];verts[k+2]=p[2];verts[k+3]=kind
    verts[k+4]=n[0];verts[k+5]=n[1];verts[k+6]=n[2];verts[k+7]=id
    verts[k+8]=c[0];verts[k+9]=c[1];verts[k+10]=c[2];verts[k+11]=w
  }
  function grid(nx,ny,fn){
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const k=count
      fn(i/nx,j/ny,i,j)
      if(i&&j){indices[end++]=k-nx-2;indices[end++]=k-1;indices[end++]=k
        indices[end++]=k;indices[end++]=k-nx-1;indices[end++]=k-nx-2}
    }
  }
  function skin(k,nx,ny,fn,col,id=0,flip=1){
    grid(nx,ny,(u,v)=>{
      const p=fn(u,v)
      const dv=sub(fn(u,v+.0001),fn(u,v-.0001)),du=sub(fn(min(1,u+.0001),v),fn(max(0,u-.0001),v))
      const n=unit(cross(dv,du)).map(x=>x*flip)
      point(p,n,typeof col==='function'?col(u,v,p,n):col,k,id,v)
    })
  }
  const ball=(k,o,s,col,q=10,id=0)=>skin(k,q,2*q,(u,v)=>{
    const a=(u-.5)*3.14
    return [o[0]+s[0]*sin(a),o[1]+s[1]*cos(a)*cos(v*tau),o[2]+s[2]*cos(a)*sin(v*tau)]
  },col,id)
  const line=(k,a,b,r,col,id=0)=>{
    const d=sub(b,a),x=unit(cross(d,abs(d[0])>.01?[0,1,0]:[1,0,0])),y=unit(cross(d,x))
    grid(1,6,(u,v)=>{
      const n=x.map((m,i)=>m*cos(v*tau)+y[i]*sin(v*tau))
      point(a.map((m,i)=>m+d[i]*u+n[i]*r),n,col,k,id,u)
    })
  }
  const surfaceEnd=()=>end
  // Directional sky, then a concentric sea grid. Sub-decimetre spacing around the eye.
  grid(1,1,(u,v)=>point([u*2-1,v*2-1,0],[0,1,0],[1,1,1],0,0,0))
  grid(small?264:448,small?172:284,(u,v)=>{
    const a=tau*u,r=.012+(.35*v+v*v*32+280*v**12)
    point([r*sin(a),0,r*cos(a)],[0,1,0],[1,1,1],1,0,0)
  })
  const waterEnd=surfaceEnd()
  const body=[[-6.8,.12,.07,.0],[-6,.22,.19,0],[-4.9,.45,.3,.09],[-3.6,.73,.54,.18],[-2.2,.92,.83,.16],[-.4,1.23,1.11,.04],[1.6,1.42,1.27,0],[2.8,1.19,1.13,-.07],[3.7,1.01,1.04,-.15],[4.9,.79,.88,-.19],[5.9,.55,.59,-.185],[6.38,.32,.35,-.16],[6.56,.03,.04,-.16]]
  const dark=[.115,.162,.187],black=[.018,.032,.043],white=[.86,.85,.8]
  for(const k of [2,3]){
    const bodyAt=(u,v)=>{
      const [x,h,w,m]=sample(body,-6.8+13.36*u),a=v*tau
      const groove=x>2.4?.035*max(0,sin(a*37))**3*max(0,-cos(a)):0
      return [x,m+cos(a)*(h-groove),sin(a)*(w-groove)]
    }
    skin(k,k===2?124:70,k===2?132:72,bodyAt,(u,v,p,n)=>{
      const belly=min(1,max(0,(-n[1]-.36+.13*sin(u*26+v*16)+.038*sin(124*v))*3.5))
      return dark.map((x,i)=>x+belly*(.48-i*.022))
    })
    // Sickle dorsal fin and paired flukes with a notched trailing edge.
    skin(k,16,14,(u,v)=>[-2.55-u*.71+cos(tau*v)*(.76*(1-u)**2+.03),1.04+u*.53,.13*(1-u*.96)*sin(tau*v)],dark,0,-1)
    for(const side of [-1,1]){
      skin(k,32,16,(u,v)=>{
        const b=.77*(1-u**2)**.71*(1-.57*exp(-u*20)),a=v*tau
        return [-6.32-u**2*1.39+b*cos(a)-.044*sin(70*u)*max(0,-cos(a)),.16*sin(u*5)+.21*(1-u)*sin(a),side*u*2.56]
      },(u,v,p,n)=>n[1]<-.5&&u<.87?white:dark,0,side)
      // The pectorals taper, curve back and carry scalloped leading edges.
      skin(k,55,20,(u,v)=>{
        const a=tau*v,bulge=(.43+.19*sin(u*PI))*(1-u**3)**.6
        return [1.97-u*2.41+(bulge+max(0,cos(a))*.052*cos(49*u))*cos(a),
          -.25-1.2*sin(u*2.1)+.16*(1-u)*sin(a),side*(.92+3.32*u)]
      },(u,v,p,n)=>u>.21+.14*sin(v*13)?white:dark,0,side)
      for(let j=0;j<44;j++){
        const u=.707+j/44*.284,p=bodyAt(u,side*(.23-.048*(j/44)**1.7))
        const q=bodyAt(u+.007,side*(.23-.048*((j+1)/44)**1.7))
        line(k,p,q,.026,black)
      }
      for(let row=0;row<2;row++)for(let j=0;j<11;j++){
        const p=bodyAt(.777+.019*j,side*(.033+row*.114+.009*sin(11*j)))
        const r=.038+.034*rand()
        ball(k,p,[r*1.35,r,r],[.18,.21,.22],4)
      }
      const eye=bodyAt(.708,side*.241)
      ball(k,eye,[.163,.108,.056],[.058,.079,.08],7)
      eye[2]+=side*.047
      ball(k,eye,[.065,.05,.019],black,6)
      eye[2]+=side*.019;eye[1]+=.02
      ball(k,eye,[.012,.01,.005],white,4)
    }
  }
  // A small sloop. Hull sections narrow to the stem. Both sails have camber,
  // panel seams and a coloured leech. Rig and stanchions share the hull transform.
  const linen=[1,.895,.72],spar=[.29,.26,.21],teak=[.49,.288,.16]
  skin(4,42,32,(u,v)=>{
    const a=v*tau
    return [u*9-4.5,.12+.26*u**3+.74*cos(a),1.46*(1-u**2.5)*(.75+.25*sin(u*PI))*sin(a)]
  },(u,v,p)=>p[1]>.46&&p[1]<.62?dark:linen)
  ball(4,[-.74,.87,0],[1.8,.52,.89],linen)
  for(const s of [-1,1]){
    for(let i=0;i<4;i++)ball(4,[-1.78+i*.62,1.043,s*.817],[.257,.106,.055],black,5)
    line(4,[0,11.8,0],[.12,.8,s*1.18],.021,spar)
    line(4,[-4,1.42,s*.84],[3.8,1.5,s*.43],.02,spar)
    for(let i=0;i<7;i++)line(4,[-4+1.29*i,.5,s*(.84-.068*i)],[-4+1.29*i,1.44,s*(.84-.068*i)],.022,linen)
  }
  line(4,[0,.5,0],[0,12,0],.087,spar)
  line(4,[0,11.93,0],[4.68,.98,0],.026,spar)
  line(4,[0,11.93,0],[-4.32,.98,0],.026,spar)
  line(4,[0,2.16,0],[-4.27,2.37,.46],.08,teak)
  for(const side of [-1,1]){
    const sail=(u,v)=>[side*(.15+(side===1?4.16:4.08)*u*(1-v)+.17*sin(PI*v)),(side===1?1.32:2.29)+(side===1?9.5:9.28)*v+.18*u,.6*(1-v)*sin(u*2.6)]
    grid(24,90,(u,v,i,j)=>point(sail(u,v),[.34*(u-.5),.12,1],i===24?teak:j%11===0?[.85,.72,.57]:linen,4,1,v))
  }
  const boatEnd=end
  // Leave the whole dive path and the school a channel through the forest.
  // The low camera looks along this bed, not through a clump at the lens.
  const bed=(x,z)=>-14.35+.42*cos(x*.57+z*.25)+.22*sin(z*.8)+.56*cos(x*.36-z*.32)+.12*cos(x*1.32+z)
  const corridor=(x,z)=>min(hypot(x+1.4,max(0,5-z,z-16))*.82,hypot(x-3,max(0,1-z,z-13)),hypot(x+5,z-9))
  const rockCount=small?92:148
  const outcrops=[]
  const kelp=[]
  for(let j=0;j<rockCount;j++){
    const x=(rand()-.5)*42,z=(rand()-.47)*32
    const edge=corridor(x,z)
    const r=min(.51+rand()**2*2.8,edge*.46)
    if(r<.27)continue
    outcrops.push([x,z,r])
  }
  // Small crowns grow at the two sides of the channel. Vary stipe length,
  // fluting, blade width and frond count independently within each bed.
  for(let i=0;i<(small?142:234);i++){
    const x=rand()*32-16,z=rand()*27-13,d=corridor(x,z)
    if(d<3.7||outcrops.some(([a,b,r])=>hypot(x-a,z-b)<r*.86))continue
    const h=min(1.4+rand()**1.3*5.2,(d-2)*1.04)
    kelp.push([x,z,h])
  }
  // Taller kelp at the western lip of the gully and behind the school.
  for(const [cx,cz] of [[-3.6,-.45],[.4,-3.8],[5.95,3.85],[9,1.6],[9.4,-7.4],[-6.1,2.3]]){
    for(let i=0;i<(small?4:8);i++){
      const x=cx+rand()*2-1,z=cz+rand()*2-1
      if(outcrops.some(([a,b,r])=>hypot(a-x,b-z)<r*.68))continue
      kelp.push([x,z,3.25+rand()*3.53])
    }
  }
  // Bake soft contact at the sand and the foot of the reef in vertex colour.
  function shelter(x,z){
    let a=1
    for(const [cx,cz,r] of outcrops){
      const dx=(cx-x)/r,dz=(cz-z)/r,d=dx*dx+dz*dz
      if(d<5)a*=1-.85*exp(-d*.94)
    }
    for(const [cx,cz,h] of kelp){
      const dx=cx-x,dz=cz-z,d=dx*dx+dz*dz
      if(d<6)a*=1-.70*exp(-d*1.9/h)
    }
    return .13+.87*a
  }
  const floorRes=small?138:212
  grid(floorRes,floorRes,(u,v)=>{
    const x=32*(u*2-1)**3+17*(u*2-1),z=25*(v*2-1)**3+18*(v*2-1)
    const a=shelter(x,z)
    point([x,bed(x,z),z],unit([bed(x-.1,z)-bed(x+.1,z),.2,bed(x,z-.1)-bed(x,z+.1)]),[.86*a,.74*a,.54*a],5,0,0)
  })
  for(const [x,z,r] of outcrops){
    const h=.54+rand()*.64,tilt=(rand()-.5)*.45
    const crag=(u,v)=>{
      const a=(u-.5)*PI,b=tau*v
      const pow=t=>Math.sign(t)*abs(t)**.73
      const X=pow(cos(a)*cos(b)),Z=pow(cos(a)*sin(b)),Y=pow(sin(a))
      const k=r*(.92+.074*sin(6*X+2*Y+3*Z)+.05*cos(9*Z-6*Y)+.026*sin(11*X-13*Z))
      return [x+k*(X+tilt*Y),bed(x,z)+k*(Y*h+tilt*X)-r*.19,z+k*Z*.82]
    }
    skin(5,small?10:16,small?14:22,crag,(u,v,p)=>{
      const a=.36+.64*min(1,max(0,(p[1]-bed(x,z))/r*1.53))
      return [.38*a,.297*a,.232*a]
    },1,-1)
    // Clumps of grazing urchins, only on exposed foreground ledges.
    if(r<.72||abs(x)>11||abs(z)>11)continue
    for(let j=0;j<3;j++){
      const p=crag(.78+rand()*.19,rand()),size=.07+.079*rand()
      ball(5,p,[size,size*.74,size],[.064,.072,.046],5,2)
      for(let l=0;l<44;l++){
        const a=l*2.39996,b=l/44,o=sqrt(1-b*b),dx=o*cos(a),dz=o*sin(a)
        const e=[p[0]+dx*size*1.51,p[1]+b*size*1.31,p[2]+dz*size*1.51]
        const c=[.22,.197,.095]
        grid(1,1,(u,v)=>point([p[0]+(e[0]-p[0])*v+.008*dz*(2*u-1)*(1-v),p[1]+(e[1]-p[1])*v,p[2]+(e[2]-p[2])*v-.008*dx*(2*u-1)*(1-v)],[dx,b,dz],c,5,2,0))
      }
    }
  }
  for(let i=0;i<kelp.length;i++){
    const [x,z,h]=kelp[i],root=bed(x,z)-.084
    const reach=.47*h
    const stalk=v=>[x+.19*v*sin(4*v+i),root+v*reach,z+.13*v*cos(5*v-i)]
    const near=abs(x)<12&&z>-7
    const segments=near?14:9
    for(let j=0;j<5;j++){
      const a=stalk(j/5),b=stalk((j+1)/5)
      grid(1,5,(v,u)=>point([a[0]*(1-v)+b[0]*v+.025*cos(u*tau),a[1]*(1-v)+b[1]*v,a[2]*(1-v)+b[2]*v+.025*sin(u*tau)],[cos(u*tau),.01,sin(u*tau)],[.23,.118,.027],6,i,((j+v)*.094)**2))
    }
    const pigment=.72+rand()*.72
    for(let b=0;b<(near?11:7);b++){
      const a=b*2.4+i,leaf=h*(.26+rand()*.56),w=.081+rand()*.184,ph=rand()*tau
      const start=.35+.65*b/(near?10:6),origin=stalk(start)
      const ang=.17+rand()*.88+.6*(1-start)
      function blade(u,v){
        const rot=a+.77*sin(4*v+ph),l=2*u-1
        const edge=w*l*(.31+.84*sin(PI*v))*(.87+.13*sin(29*v+i))*(1-v**7)
        const crinkle=w*l*l*(.36+.32*sin(39*v+ph))
        const spread=leaf*v*sin(ang+.45*v)+crinkle
        return [origin[0]+spread*cos(a)+edge*sin(rot)+.122*v*cos(9*v+ph),
          origin[1]+leaf*v*cos(ang+.46*v*v)+crinkle*.52,
          origin[2]+spread*sin(a)-edge*cos(rot)+.136*v*sin(7*v+ph)]
      }
      grid(near?4:2,segments,(u,v)=>{
        const n=unit(cross(sub(blade(u+.003,v),blade(u-.003,v)),sub(blade(u,v+.003),blade(u,v-.003))))
        const m=pigment*(.29+.71*v)*(.86+.14*sin(37*v+i))*(1+.43*abs(2*u-1))
        point(blade(u,v),n,[.89*m,.346*m,.043*m],6,i+u*.49,(start*.47+v*leaf/h)**2)
      })
    }
  }
  // Low, wave-rounded rubble and shell chips beneath the swim-through.
  for(let j=0;j<(small?280:610);j++){
    const x=rand()*19-10,z=rand()*18-2
    const r=.024+rand()**5*.28
    const pigment=rand()>.76?[.86,.697,.55]:[.36,.343,.287]
    ball(5,[x,bed(x,z)-.009,z],[r,.49*r,r*.69],pigment,4,1)
  }
  // The moving film shoal uses the same species profiles as the interactive
  // reef, with fewer segments and the film's positive-X heading.
  for(let i=0;i<(small?94:162);i++){
    const kind=i%11===0?0:i%11<7?1:2
    const f=species[kind],len=f.length*(1.19+.85*rand())
    const end=f.body.at(-1)[0]
    const [back,flank,belly,fin]=[
      [[.81,.24,.17],[.99,.52,.39],[.85,.85,.81],[.78,.39,.31]],
      [[.027,.101,.254],[.085,.53,.982],[.29,.68,.922],[.11,.319,.68]],
      [[.066,.229,.217],[.54,.729,.711],[.92,.94,.91],[.27,.37,.31]]
    ][kind]
    const stations=Array.from({length:25},(_,k)=>profile(f,end*(1-k/24)))
    grid(24,16,(u,v,k)=>{
      const [h,b,w]=stations[k],q=cos(tau*v),z=sin(tau*v)
      const [h0,b0,w0]=stations[max(0,k-1)],[h1,b1,w1]=stations[min(24,k+1)]
      const slope=(q*(h1+b1-h0-b0+q*(h1-b1-h0+b0))*.5+(w1-w0)*z*z)*12/end
      const shade=q>.08?back:belly,m=q>.08?max(0,(q-.08)/.92):min(1,(.08-q)*1.6)
      const col=flank.map((c,j)=>c+(shade[j]-c)*m)
      point([.5-end*(1-u),(h+b+(h-b)*q)*.5,w*z].map(x=>len*x),unit([-slope,q*.64,z]),col,7,i,v)
    })
    grid(16,3,(u,v)=>{
      const s=2*u-1,e=abs(s),root=.742+.227*e**1.65
      const tip=f.fork+(1-f.fork)*e**2.37
      point([len*(.5-root-(tip-root)*v),len*(.006+s*f.tail[0]),0],[0,.2,1],fin,7,i,v)
    })
    for(const side of [-1,1]){
      const [start,stop,height,rays]=side>0?f.crest:f.anal
      grid(22,2,(u,v)=>{
        const x=start+(stop-start)*u,[h,b]=profile(f,x)
        const sail=sin(PI*u)**.59
        const shape=kind===2&&side>0?.25+.75*(sin(2*PI*u)**2):1
        const notch=1-.12*abs(sin(PI*u*rays))
        point([len*(.5-x-.07*v*sail),len*((side>0?h:b)+side*(height*sail*shape*notch*v-.004)),0],[0,.23*side,1],fin,7,i,v)
      })
      const [x,y,r]=f.eye,[h,b,w]=profile(f,x)
      const z=side*len*w*sqrt(1-((2*y-h-b)/(h-b))**2)
      ball(7,[len*(.5-x),len*y,z],[len*r,len*r,len*r*.46],black,4,i)
      ball(7,[len*(.5-x+r*.21),len*(y+.35*r),z+side*r*len*.44],[len*r*.25,len*r*.25,len*r*.17],white,2,i)
      const root=profile(f,.24)[2]
      grid(6,3,(u,v)=>point([len*(.263-.027*u-v*(.181-.092*u)),len*(-.016-.032*u-.052*v),
        len*side*(root+.046*v)],[.03,.24,side],fin,7,i,v))
    }
  }
  const reefEnd=end
  // Camera-facing droplets, entrained air and suspended plankton.
  for(let i=0;i<(small?6100:12700);i++){
    const seed=[rand(),rand(),rand()]
    grid(1,1,(u,v)=>point(seed,[2*u-1,2*v-1,0],white,8,i/(small?6100:12700),0))
  }
  if(count*12>verts.length||end>indices.length)throw Error('geometry capacity')
  return {vertices:verts.slice(0,count*12),indices:indices.slice(0,end),waterEnd,boatEnd,reefEnd}
}

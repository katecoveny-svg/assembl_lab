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
  let verts=new Float32Array((small?395000:640000)*12),indices=new Uint32Array((small?395000:640000)*6)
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
  // Basalt ledges and a sand channel, kept below the low camera path.
  const bed=(x,z)=>-14.2+.48*cos(x*.61+z*.4)+.35*sin(z*1.4)+1.12*cos(x*.28-z*.34)+.25*cos(x*1.3+z)
  grid(136,120,(u,v)=>{
    const x=u*96-48,z=v*84-42
    point([x,bed(x,z),z],unit([bed(x-.1,z)-bed(x+.1,z),.2,bed(x,z-.1)-bed(x,z+.1)]),[.72,.68,.51],5,0,0)
  })
  for(let j=0;j<(small?112:198);j++){
    let x=(rand()-.5)*59,z=(rand()-.54)*44
    if(z>1&&z<11&&abs(x)<6)continue
    const r=.43+rand()*2.26
    skin(5,13,18,(u,v)=>{
      const a=(u-.5)*3.13,b=tau*v,k=r*(.88+.08*cos(4*b+u*9)+.048*sin(7*b-u*17))
      return [x+k*cos(a)*cos(b),bed(x,z)+k*sin(a)*.74,z+k*cos(a)*sin(b)]
    },[.24,.23,.18],1)
  }
  for(let i=0;i<(small?390:665);i++){
    const x=(rand()-.5)*42,z=(rand()-.54)*31
    if((z>2&&z<9&&abs(x)<5.6)||(abs(x-4)<1.75&&z<1))continue
    const h=1.3+rand()*3.64,root=bed(x,z)-.27
    for(let b=0;b<7;b++){
      const a=b*2.4+i,s=sin(a),c=cos(a),length=h*(.42+rand()*.69),w=.064+rand()*.116
      grid(1,12,(u,v)=>{
        const spread=(.4+length*.23)*v
        const l=(u*2-1)*w*(.31+.7*sin(PI*v))*(1+.3*sin(v*29+i))*(1-v**5)
        point([x+c*spread+s*l+.145*sin(v*8+i),root+length*v,z+s*spread-c*l+.17*sin(v*9+b)],unit([c+.6*sin(v*8),.24,s]),[.17+.28*v,.228+.227*v,.075],6,i,v*v)
      })
    }
  }
  // A school of kahawai-like coastal fish. The tail beat is evaluated on the GPU.
  for(let i=0;i<(small?94:162);i++){
    const len=.56+.66*rand()
    skin(7,9,8,(u,v)=>[len*(u-.5),len*sin(PI*u)*(.108+.046*u)*cos(tau*v),len*.076*sin(PI*u)*sin(tau*v)],(u,v)=>cos(tau*v)>.38?[.11,.21,.24]:[.78,.87,.85],i)
    for(const s of [-1,1]){
      grid(1,1,(u,v)=>point([len*(-.443-.176*v+.04*u),len*s*(u*.048+v*(.155-.066*u)),0],[0,.15,1],[.39,.47,.34],7,i,v))
      ball(7,[len*.312,len*.019,s*.04*len],[.021,.021,.01],black,3,i)
    }
  }
  const reefEnd=end
  // Camera-facing droplets, entrained air and suspended plankton.
  for(let i=0;i<(small?4400:8200);i++){
    const seed=[rand(),rand(),rand()]
    grid(1,1,(u,v)=>point(seed,[2*u-1,2*v-1,0],white,8,i/(small?4400:8200),0))
  }
  if(count*12>verts.length||end>indices.length)throw Error('geometry capacity')
  return {vertices:verts.slice(0,count*12),indices:indices.slice(0,end),waterEnd,boatEnd,reefEnd}
}

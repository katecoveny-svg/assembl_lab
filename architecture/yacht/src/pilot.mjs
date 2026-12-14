// Sections in metres. A bent veneer shell supports a separate upholstered pad.
// Each section is traced from port to starboard across the front, then back.
export function sectionPoint(z,u,v,front,pad){
  const shoulder=Math.sin(Math.PI*v)
  const width=.334+.044*shoulder-.062*v**5-(pad?.018:0)
  const height=.784-.085*u**6
  const x=1.112-.103*v+.135*u*u+.062*u**6*shoulder
  const y=2.18+v*height+.022*u*u
  const lumbar=.038*Math.exp(-(((v-.319)/.142)**2))
  const bolster=.046*Math.exp(-(((Math.abs(u)-.84)/.13)**2))
  const crown=(1-u**8)*(.043+lumbar+bolster)*Math.sin(Math.PI*v)**.34
  const flute=.008*Math.cos(8*Math.PI*u)*(1-u**4)*shoulder
  return [x+(pad?.052+(front?.049+crown+flute:0):(front?.052:0)),y,z+width*u]
}

export function shellData(z,pad){
  const pos=[],uv=[],indices=[],N=48,M=18,R=2*(N+1)
  for(let i=0;i<=M;i++){
    for(let j=0;j<R;j++){
      const front=j<=N,u=2*(front?j:R-1-j)/N-1
      pos.push(...sectionPoint(z,u,i/M,front,pad))
      uv.push((u+1)/2,i/M)
      if(i){
        const a=i*R+j,b=i*R+(j+1)%R
        indices.push(a-R,a,b,b,b-R,a-R)
      }
    }
  }
  for(let j=0;j<N;j++){
    const b=R-1-j,t=M*R
    indices.push(j,j+1,b,b,j+1,b-1,t+j,t+b,t+j+1,t+b,t+b-1,t+j+1)
  }
  return {pos,uv,indices}
}

// Full-grain pilot leather. The relief and reflected light use independent
// scales to keep the pores subtle at arm's length.
export function upholstery(T,tint){
  const n=256,pixels=new Uint8Array(n*n*4)
  const noise=(x,y)=>{
    let a=Math.imul(x+103*y,1597334677)
    a=Math.imul(a^(a>>>15),2246822507)
    return ((a^(a>>>16))>>>0)/4294967296
  }
  // Render a repeating irregular grain once per fabric selection.
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=x*48/n,b=y*64/n
    let near=9,next=9
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const u=Math.floor(a)+i,v=Math.floor(b)+j,k=(u+48)%48,l=(v+64)%64
      const d=(u+noise(k,l)-a)**2+(v+noise(l+74,k)-b)**2
      if(d<near){next=near;near=d}else if(d<next)next=d
    }
    const value=174+52*Math.min(1,(next-near)*4.4)+19*noise(x,y)
    const off=(y*n+x)*4
    pixels.fill(Math.round(value),off,off+3);pixels[off+3]=255
  }
  const map=new T.DataTexture(pixels,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(4.5,5)
  map.anisotropy=4
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  const material=new T.MeshStandardMaterial({color:tint,map,bumpMap:map,bumpScale:.00038,
    roughness:.56,roughnessMap:map,side:T.DoubleSide})
  material.userData.ownsMap=true
  return material
}

export function pilotChair(T,z,{root,add,soft,rod,line,trim,carbon,chrome},hide,metal,welt,thread){
  const start=root.children.length
  for(const pad of [false,true]){
    const {pos,uv,indices}=shellData(z,pad)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g,pad?hide:trim)
  }
  const path=(fn,n=24)=>Array.from({length:n+1},(_,i)=>fn(i/n))
  const edge=(fn,r,m,n)=>line(path(fn,n),r,m)
  const threadPos=[],threadFaces=[]
  function stitches(point,n,r=.00085){
    const face=(a,b,c)=>threadFaces.push(a,b,c)
    for(let i=0;i<n;i++){
      const a=point((i+.12)/n),b=point((i+.88)/n)
      const len=Math.hypot(b[1]-a[1],b[2]-a[2])||1
      const y=r*(b[2]-a[2])/len,w=-r*(b[1]-a[1])/len
      const k=threadPos.length/3
      for(const [x,h,t] of [a,b])threadPos.push(x,h+y,t+w,x-r,h,t,x,h-y,t-w)
      face(k,k+1,k+3);face(k+1,k+4,k+3)
      face(k+1,k+2,k+4);face(k+2,k+5,k+4)
    }
  }
  function panel(at,n,m,material){
    const p=[],uv=[],idx=[]
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,k=p.length/3
      p.push(...at(2*u-1,v))
      uv.push(u,v)
      if(i*j)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx);g.computeVertexNormals()
    return add(g,material)
  }
  // The rear hide is inset in a continuous perimeter of steamed timber.
  // A shallow quilt and a recessed document pocket follow the same shell.
  function back(u,v){
    const U=u*(.918-.061*(2*v-1)**8)
    const V=.086+v*.859+.023*u**10*(1-2*v)
    const [x,y,t]=sectionPoint(z,U,V,false,false)
    const crown=Math.pow(Math.max(0,(1-u**8)*4*v*(1-v)),.53)
    const tuft=.0085*(.5+.5*Math.cos(7*Math.PI*u))*Math.sin(Math.PI*v)**.6
    return [x-.004-(.018+tuft)*crown,y,t]
  }
  panel(back,56,32,hide)
  const pocket=(u,v)=>{
    const [x,y,t]=back(u*(.78-.052*(1-v)**7),.072+.364*v+.067*(u*u)*v)
    return [x-.006-.028*(1-u**4)*v,y+.022*(1-v)*u**8,t]
  }
  panel(pocket,40,10,welt)
  // The dark gusset closes the exposed side and bottom of the pocket.
  for(const d of [-1,1])panel((u,v)=>{
    const [x,y,w]=pocket(d,v)
    return [x+.012*(1+u),y,w]
  },2,12,welt)
  panel((u,v)=>{
    const [x,y,w]=pocket(u,0)
    return [x+.02*v,y,w]
  },40,2,welt)
  edge(t=>pocket(2*t-1,1),.005,welt)
  stitches(t=>pocket(1.94*t-.97,.953),69)
  stitches(t=>pocket(1.94*t-.97,.065),70)
  for(const d of [-1,1]){
    const v=d>0?1:0
    edge(t=>back(2*t-1,v),.0042,welt)
    edge(t=>back(d,t),.0042,welt)
    stitches(t=>back(d*.965,t*.968+.016),82)
    stitches(t=>back(1.94*t-.97,d>0?.979:.021),72)
    edge(t=>pocket(d,t),.0031,welt)
    stitches(t=>pocket(.961*d,.872*t+.067),36)
    const [x,h,w]=pocket(.885*d,.861)
    rod([x+.003,h,w],[x-.004,h,w],.0105,metal)
    rod([x-.004,h,w],[x-.005,h,w],.0047,carbon)
  }
  const threadGeo=new T.BufferGeometry()
  threadGeo.setAttribute('position',new T.Float32BufferAttribute(threadPos,3))
  threadGeo.setIndex(threadFaces);threadGeo.computeVertexNormals()
  add(threadGeo,thread).castShadow=false
  edge(t=>sectionPoint(z,2*t-1,1,true,false),.006,metal)
  edge(t=>sectionPoint(z,2*t-1,.055,false,false),.0035,metal)
  // Between the timber cradle and seat, a short travel rail with rubber
  // isolators seats on the spindle. A contrasting welt traces the cushion.
  // Sweep the rear of the base inward to meet the side bolsters. This
  // continues the curvature of the back down to a polished lower lip.
  const cradle=soft(1.49,2.153,z,.737,.103,.703,trim,.049)
  const frame=cradle.geometry.attributes.position
  for(let i=0;i<frame.count;i++){
    const rear=Math.max(0,-frame.getX(i)/.3685)
    frame.setX(i,frame.getX(i)+.103*rear*(frame.getZ(i)/.3515)**2)
    frame.setY(i,frame.getY(i)+.018*rear**2)
  }
  cradle.geometry.computeVertexNormals()
  edge(t=>[1.12+.078*(2*t-1)**2,2.161,z+.306*(2*t-1)],.004,metal)

  for(const d of [-1,1]){
    soft(1.484,2.107,z+d*.149,.554,.036,.047,carbon,.015)
    soft(1.446,2.098,z+d*.149,.365,.023,.057,chrome,.011)
  }
  const squab=soft(1.508,2.242,z,.694,.167,.676,hide,.083)
  const a=squab.geometry.attributes.position
  for(let i=0;i<a.count;i++){
    const u=a.getZ(i)/.338
    const rear=Math.max(0,-a.getX(i)/.347)
    a.setX(i,a.getX(i)+rear*(.048+.164*u*u))
    a.setY(i,a.getY(i)+.022*u**4-.012*(1-u*u)*(1-(a.getX(i)/.347)**2))
  }
  squab.geometry.computeVertexNormals()
  soft(1.17,2.875,z,.18,.195,.485,hide,.089).rotation.z=.12
  for(const d of [-1,1]){
    const flank=z+d*.316
    edge(t=>sectionPoint(z,d*.822,t,true,true),.004,welt)
    line([[1.303,2.554,flank],[1.374,2.368,flank],[1.52,2.312,flank],[1.733,2.29,flank]],.053,hide)
    rod([1.397,2.178,flank],[1.453,2.495,flank],.023,metal)
    soft(1.51,2.495,flank,.44,.047,.106,carbon,.023)
    soft(1.51,2.54,flank,.445,.064,.113,hide,.031)
    edge(t=>[1.314+.389*t,2.529,flank+.055*d],.0024,welt)
  }
  // Bowed grab handle. Flanged stand-offs terminate in the timber frame.
  const grip=u=>[.92+.108*u*u,2.677-.015*(1-u*u),z+.226*u]
  edge(t=>grip(2*t-1),.015,metal)
  edge(t=>grip(1.31*t-.655),.0178,welt)
  for(const d of [-1,1]){
    const [x,y,t]=grip(d)
    const [bx,,bz]=back(.657*d,.658)
    const socket=bx-.012
    line([[x-.023,y,t-d*.025],[x,y,t],[x+.016,y,t+.007*d],[socket,y,bz]],.015,metal)
    rod([socket-.002,y,bz],[socket+.029,y,bz],.032,metal)
    rod([socket+.028,y,bz],[socket+.045,y,bz],.036,carbon)
    rod(grip(.661*d),grip(.69*d),.0187,metal)
  }
  // Each finish is batched into one mesh. Keep the seat as a unit so the
  // flybridge can transform the same detail to its own floor datum.
  const batches=new Map()
  for(const mesh of root.children.slice(start)){
    if(mesh.material===thread)continue
    const batch=batches.get(mesh.material)||[]
    batch.push(mesh);batches.set(mesh.material,batch)
  }
  for(const [mat,parts] of batches){
    if(parts.length<2)continue
    const g=new T.BufferGeometry(),p=[],n=[],uv=[],idx=[]
    for(const part of parts){
      const source=part.geometry,offset=p.length/3
      part.updateMatrix()
      source.applyMatrix4(part.matrix)
      for(const q of source.attributes.position.array)p.push(q)
      for(const q of source.attributes.normal.array)n.push(q)
      for(const q of source.attributes.uv.array)uv.push(q)
      if(source.index)for(const q of source.index.array)idx.push(q+offset)
      else for(let i=0;i<source.attributes.position.count;i++)idx.push(i+offset)
      part.removeFromParent()
      source.dispose()
    }
    for(const [id,values,size] of [['position',p,3],['normal',n,3],['uv',uv,2]])
      g.setAttribute(id,new T.Float32BufferAttribute(values,size))
    g.setIndex(idx)
    add(g,mat)
  }
}

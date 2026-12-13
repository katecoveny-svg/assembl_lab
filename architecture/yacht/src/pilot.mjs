// Sections in metres. A bent veneer shell supports a separate upholstered pad.
// Each section is traced from port to starboard across the front, then back.
export function sectionPoint(z,u,v,front,pad){
  const shoulder=Math.sin(Math.PI*v)
  const width=.334+.044*shoulder-.062*v**5-(pad?.018:0)
  const height=.784-.085*u**6
  const x=1.112-.103*v+.135*u*u+.062*u**6*shoulder
  const y=2.18+v*height+.022*u*u
  const crown=(1-u**8)*(.051+.035*Math.sin(2*Math.PI*v))*Math.sin(Math.PI*v)**.34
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

export function pilotChair(T,z,{add,soft,rod,line,trim,carbon},linen,metal,strip){
  for(const pad of [false,true]){
    const {pos,uv,indices}=shellData(z,pad)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g,pad?linen:trim)
  }
  const curve=(fn,r,m)=>line(Array.from({length:25},(_,i)=>fn(i/24)),r,m)
  curve(t=>sectionPoint(z,2*t-1,1,true,false),.006,metal)
  curve(t=>sectionPoint(z,2*t-1,.21,false,false),.005,strip)
  soft(1.49,2.153,z,.737,.109,.703,trim,.052)
  const cushion=soft(1.508,2.242,z,.694,.167,.676,linen,.083)
  const a=cushion.geometry.attributes.position
  for(let i=0;i<a.count;i++){
    const u=a.getZ(i)/.338
    const rear=Math.max(0,-a.getX(i)/.347)
    a.setX(i,a.getX(i)+rear*(.048+.164*u*u))
  }
  cushion.geometry.computeVertexNormals()
  soft(1.171,2.881,z,.182,.187,.493,linen,.089).rotation.z=.12
  for(const d of [-1,1]){
    const edge=z+d*.316
    curve(t=>sectionPoint(z,d*.84,t,true,true),.004,trim)
    line([[1.303,2.554,edge],[1.374,2.368,edge],[1.52,2.312,edge],[1.733,2.29,edge]],.053,linen)
    rod([1.397,2.178,edge],[1.453,2.495,edge],.023,metal)
    soft(1.51,2.495,edge,.44,.047,.106,carbon,.023)
    soft(1.51,2.54,edge,.445,.064,.113,linen,.031)
  }
  // Handhold follows the convex back, with two stand-offs.
  curve(t=>[.946+.098*(2*t-1)**2,2.676-.018*Math.sin(t*Math.PI),z+.49*(t-.5)],.015,metal)
  for(const d of [-1,1])rod([1.044,2.676,z+d*.245],[1.157,2.676,z+d*.245],.016,metal)
}

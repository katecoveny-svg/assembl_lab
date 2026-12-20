import * as T from 'three'

// Soft full-depth profiles, not rounded boxes: loft rings change width, rake,
// and height around the footprint. The y-up winding produces exterior normals.
const segments=48
const TAU=2*Math.PI
const power=(x,n)=>Math.sign(x)*Math.abs(x)**n

export function loftGeometry(rings,profile){
  const positions=[],uvs=[],indices=[]
  for(const ring of rings)for(let i=0;i<segments;i++){
    const [x,y,z]=profile(TAU*i/segments,ring)
    positions.push(x,y,z)
    uvs.push(x*.53,z*.77+y*.38)
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){
    const a=j*segments+i,b=j*segments+(i+1)%segments
    indices.push(a,a+segments,b,b,a+segments,b+segments)
  }
  for(const [r,top] of [[0,false],[rings.length-1,true]]){
    const start=r*segments
    const c=positions.length/3
    const point=[0,0,0]
    for(let i=0;i<segments;i++)for(let k=0;k<3;k++)point[k]+=positions[3*(start+i)+k]/segments
    positions.push(...point);uvs.push(point[0]*.53,point[2]*.77+point[1]*.38)
    for(let i=0;i<segments;i++){
      const a=start+i,b=start+(i+1)%segments
      if(top)indices.push(c,b,a)
      else indices.push(c,a,b)
    }
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

export function saloonFurniture({L,B,add,line,finish,trim,cloth,carbon,chrome,warmLine,fabric,detail}){
  // Keep seat shading local. The same cloth also covers the helm and
  // bow pads, whose geometry has no pressure or seam attributes.
  cloth=(detail?.linen??cloth).clone()
  cloth.vertexColors=true
  cloth.userData.ownsMap=false
  if(cloth.map){
    cloth.bumpMap=cloth.map
    cloth.bumpScale=.00048
  }
  // Maintain a fixed centre aisle while seating follows the changing beam.
  const k=L/20.4,b=B/5.5
  const shell=[
    [0,.94],[.055,.99],[.19,1],[.82,1],[.94,.985],[1,.94]
  ]
  const padded=[
    [0,.91],[.08,.98],[.19,1],[.78,1],[.92,.982],[.984,.947],[1,.84]
  ]
  const profile=(cx,cy,cz,h,w,d,{n=.53,sweep=0,cap=0,rake=0,withZ=0,top=0}={})=>(a,[t,scale])=>{
    const u=power(Math.cos(a),n)*scale,v=power(Math.sin(a),n)*scale
    return [cx+w*u+rake*(t-.5),cy+h*t+withZ*v+top*(1-u*u),cz+d*v+sweep*u*u+cap*(t-.5)]
  }
  const loft=(material,center,extent,rings,options)=>{
    const p=profile(...center,...extent,options)
    const g=loftGeometry(rings,p)
    if(material===cloth){
      const position=g.attributes.position
      const colours=[]
      const [height,width,depth]=extent
      const [cx,cy,cz]=center
      const back=height>.4,seat=height<.2
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
        const u=Math.abs((x-cx)/width)
        const t=(y-cy)/height
        const v=(z-cz)*Math.sign(cz)/depth
        // Falloff into the seat/back joint and the narrow channels
        // between adjacent squabs. Seam cord follows the original rings.
        const joint=seat?T.MathUtils.smoothstep(v,.06,.81):1-T.MathUtils.smoothstep(t,.08,.46)
        const ends=T.MathUtils.smoothstep(u,.77,1)
        const crease=.94-.28*joint-.19*ends-.14*(1-T.MathUtils.smoothstep(t,0,.29))
        colours.push(crease,crease*.992,crease*.98)
        if(i===position.count-1&&seat)position.setY(i,y-.018)
        if(back&&i<position.count-2){
          // A little more fill across the centre of the backrest.
          const crown=Math.sin(Math.PI*T.MathUtils.clamp(t,0,1))
          position.setZ(i,z-Math.sign(cz)*.016*crown*Math.max(0,1-u*u))
        }
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
      g.computeVertexNormals()
    }
    return {mesh:add(g,material),p}
  }
  const edge=(p,t,scale,r,material)=>{
    const seam=Array.from({length:segments+1},(_,i)=>p(TAU*i/segments,[t,scale]))
    const mesh=line(seam,r,material)
    mesh.castShadow=false
  }
  const tone={Oyster:0xc1a886,Saddle:0x703a25,Sage:0x5d7667,Marine:0x284954}[fabric]
  const seam=finish(tone)
  const throwCloth=detail?null:finish(fabric==='Marine'?0xd1b798:0x8e664e)
  for(const side of [-1,1]){
    const cx=-1.77*k+(side>0?.135:0),cz=side*(.49+.83*b),bow=side*.097
    // Cabinet plinth sits in a recessed dark shadow gap; curved veneer wraps
    // both ends. A continuous rail traces the lower edge, not the upholstery.
    loft(carbon,[cx,1.553,cz],[.142,1.88*k,.322*b],shell,{sweep:bow})
    const plinth=loft(trim,[cx,1.675,cz],[.177,2.04*k,.408*b],shell,{sweep:bow,cap:side*.032})
    edge(plinth.p,.085,1.001,.0065,warmLine)
    // Four independently shaped squabs. The outer two turn inward slightly
    // as the cabinet tapers, so their outline reads as integrated upholstery.
    for(let j=0;j<4;j++){
      const u=(j-1.5)/1.5
      const bump=side*.095*u*u
      const x=cx+(j-1.5)*.966*k
      const z=cz+bump
      const seat=loft(cloth,[x,1.836,z],[.169,.477*k,.429*b],padded,
        {n:.235,sweep:side*.016,withZ:side*.017,top:.019})
      edge(seat.p,.42,1.002,.0048,seam)
      const back=loft(cloth,[x-side*.007,1.951,z+side*.324*b],[.501,.475*k,.126*b],padded,
        {n:.26,sweep:side*.014,cap:side*.102,rake:(j-1.5)*.012,top:.021})
      edge(back.p,.52,1.004,.0048,seam)
    }
    // Tailored end cushions turn into the cabin-side backrest.
    for(const end of [-1,1]){
      const arm=loft(cloth,[cx+end*1.87*k,1.891,cz+side*.08],[.298,.196*k,.279*b],padded,
        {n:.32,sweep:side*.017,cap:side*.027,rake:end*.042,top:.019})
      edge(arm.p,.4,1.007,.005,seam)
    }
    const throwX=cx+side*1.23*k
    if(detail)detail.scatter(cx,cz,side)
    else loft(throwCloth,[throwX,2.011,cz+side*.201*b],[.298,.197,.095],padded,
      {n:.48,rake:side*.11,cap:side*.072,top:.036})
  }
  // Rounded coffee table with subtle inlay and one tapered pedestal. The
  // width is independent of hull beam so the walk-through stays usable.
  const tableX=-1.78*k
  const tabletop=loft(detail?.top??trim,[tableX,1.945,0],[.073,.855*k,.408],shell,
    {n:.74,sweep:.023,rake:.017})
  edge(tabletop.p,.77,1.003,.0055,detail?.metal??chrome)
  loft(carbon,[tableX,1.558,0],[.072,.407,.267],shell,{n:.76})
  loft(trim,[tableX,1.616,0],[.339,.284,.159],shell,{n:.8,rake:.086})
  // Existing table accessories retain their own geometry and light better
  // after the shallower table replaces the single square slab.
  return {tableX,tableTop:2.019}
}

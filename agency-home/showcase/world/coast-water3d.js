// Metres, Y up. Calibrate the pool and the reflected architecture against
// the pavilion lens once. The active camera is free to travel past this pose.
export function makeWater(ctx) {
  const {T,scene,floor,day,dusk,low}=ctx
  const {uniform,vec2,vec3,float,texture,uv,positionGeometry,positionWorld,cameraPosition,
    varying,sin,cos,exp,pow,clamp,max,min,smoothstep,mix,normalize,dot,reflect,refract,length}=T.TSL
  const wl=-.105, clock=uniform(0), mood=ctx.light || uniform(0)
  const taps=Array.from({length:low?1:3},()=>uniform(new T.Vector4(0,0,-10,0)))
  let next=0

  // Lay a regular grid out in world space. The long edges run under the two
  // copings, with a few centimetres of overlap behind their vertical faces.
  const a=floor(135,614,wl), b=floor(404,608,wl)
  const c=floor(2390,870,wl), d=floor(1440,1035,wl)
  const nx=low?26:44, nz=low?88:148
  const geo=new T.PlaneGeometry(1,1,nx,nz).rotateX(-Math.PI/2)
  const left=new T.Vector3(),right=new T.Vector3(),v=new T.Vector3()
  for(let j=0;j<=nz;j++){
    left.lerpVectors(a,d,j/nz)
    right.lerpVectors(b,c,j/nz)
    for(let i=0;i<=nx;i++){
      v.lerpVectors(left,right,i/nx)
      geo.attributes.position.setXYZ(j*(nx+1)+i,v.x,0,v.z)
    }
  }
  geo.computeBoundingSphere()
  geo.boundingSphere.radius+=.04
  const material=new T.MeshBasicNodeMaterial({fog:false})
  const mesh=new T.Mesh(geo,material)
  mesh.name='Pavilion • reflecting pool'
  mesh.position.y=wl

  // Finite-depth dispersion. Sum both height and its analytic gradient at
  // every vertex so a crest changes the silhouette and the reflected ray.
  const P=positionGeometry.xz
  let height=float(0), slope=vec2(0), curvature=float(0)
  const spectrum=[
    [1.52,1.23,.0042],[.89,1.93,.0031],[.67,.68,.0021],
    [.49,1.47,.0015],[.38,2.32,.0011],[.31,1.12,.00086]
  ]
  for(const [lambda,theta,h] of spectrum.slice(0,low?4:6)){
    const k=2*Math.PI/lambda, omega=Math.sqrt(9.81*k*Math.tanh(k*1.28))
    const K=vec2(k*Math.cos(theta),k*Math.sin(theta))
    const phase=dot(P,K).sub(clock.mul(omega)).add(k*.19)
    const crest=sin(phase).mul(h)
    height=height.add(crest)
    curvature=curvature.add(crest.mul(k*k))
    slope=slope.add(K.mul(cos(phase).mul(h)))
  }
  for(const hit of taps){
    const delta=P.sub(hit.xy), r=max(length(delta),.005)
    const age=max(clock.sub(hit.z),0), front=r.sub(age.mul(1.16))
    const envelope=exp(front.mul(front).mul(-14).sub(age.mul(1.42))).mul(hit.w)
    const phase=front.mul(16.8)
    const crest=envelope.mul(sin(phase))
    height=height.add(crest)
    curvature=curvature.add(crest.mul(16.8*16.8))
    const grad=cos(phase).mul(16.8).sub(front.mul(28).mul(sin(phase)))
    slope=slope.add(delta.div(r).mul(grad.mul(envelope)))
  }
  const boundary=min(uv(),vec2(1).sub(uv()))
  const edge=smoothstep(0,.12,min(boundary.x.mul(3),boundary.y.mul(12)))
  material.positionNode=positionGeometry.add(vec3(0,height.mul(edge),0))
  const p=positionWorld, ray=normalize(p.sub(cameraPosition))
  let grad=varying(slope.mul(edge))
  // Short ripples below the vertex spacing only perturb the normal.
  const detail=float(1).sub(smoothstep(5,18,length(p.sub(cameraPosition))).mul(.75))
  for(const [kx,kz,rate,amp] of [[13,39,20.15,.014],[-26,53,24.12,.011],[48,63,27.87,.009]].slice(0,low?2:3)){
    const ph=dot(p.xz,vec2(kx,kz)).sub(clock.mul(rate))
    grad=grad.add(vec2(kx,kz).mul(amp/Math.hypot(kx,kz)).mul(cos(ph)).mul(detail))
  }
  const N=normalize(vec3(grad.x.negate(),1,grad.y.negate()))
  const R=reflect(ray,N), V=clamp(dot(ray.negate(),N),0,1)
  const F=pow(float(1).sub(V),5).mul(.9796).add(.0204)
  const photo=st=>mix(texture(day,st).bias(-.65).rgb,texture(dusk,st).bias(-.65).rgb,mood)
  const project=point=>vec2(.5,492/941).add(
    point.xy.sub(vec2(0,1.52)).mul(vec2(1185/1672,1185/941)).div(max(.25,point.z.negate())))

  // Trace the outgoing ray into the glazing, projecting roof and terrace.
  // All three intersections share one texture lookup per exposure. This
  // avoids a second draw of the whole building and vegetation each frame.
  function wall(start,end){
    const dx=end.x-start.x,dz=end.z-start.z,m=Math.hypot(dx,dz)
    const tangent=vec2(dx/m,dz/m), normal=vec2(dz/m,-dx/m)
    const origin=vec2(start.x,start.z)
    const along=dot(R.xz,normal)
    const distance=dot(origin.sub(p.xz),normal).div(max(.015,along))
    const hit=p.add(R.mul(distance))
    return {hit,distance,along,across:dot(hit.xz.sub(origin),tangent)}
  }
  const facade=wall(floor(650,566,0),floor(1672,668,0))
  const lip=wall(b,c)
  const roofDistance=float(3.27).sub(p.y).div(max(.025,R.y))
  const underRoof=smoothstep(0,.25,facade.distance.sub(roofDistance))
    .mul(smoothstep(0,.28,roofDistance.sub(lip.distance)))
  const panel=mix(facade.hit,p.add(R.mul(roofDistance)),underRoof)
  const building=smoothstep(-.22,.20,facade.across.add(underRoof.mul(5.5)))
    .mul(smoothstep(.05,.25,facade.along))
  const seaUV=vec2(clamp(R.x.mul(.2).add(.36),.18,.36),
    clamp(R.y.mul(.84).add(.47),.45,.90))
  const surfaceUV=clamp(project(panel),vec2(.01,.31),vec2(.994,.975))
  let reflected=photo(mix(seaUV,surfaceUV,building))
  if(ctx.finishes){
    // Classify the ray hit in the same lens as the baked light. The ripples
    // carry the selected stains and fabrics without a second scene render.
    const {wood,deck,cloth}=ctx.finishes
    const u=surfaceUV.x.mul(1672),v=float(1).sub(surfaceUV.y).mul(941)
    const band=(q,a,b)=>smoothstep(a-3,a+3,q).sub(smoothstep(b-3,b+3,q))
    const lounge=band(u,1026,1305).mul(band(v,503,571))
    const chair=band(u,758,884).mul(band(v,515,596))
    const boards=band(v.add(u.mul(.13)),384,433)
    const timber=max(smoothstep(1556,1566,u),max(boards,underRoof))
    const floorHit=smoothstep(558,563,v.sub(u.mul(.081)))
    const stain=mix(mix(vec3(1),wood,timber),deck,floorHit)
    reflected=reflected.mul(mix(vec3(1),mix(stain,cloth,chair.add(lounge)),building))
  }
  const reveal=smoothstep(-.025,.10,lip.hit.y)
  const stone=mix(vec3(.019,.024,.022),vec3(.003,.005,.007),mood)
  const mirror=mix(stone,reflected,reveal)

  // Snell's law on the first intersection with the pool floor. Reproject
  // the bed detail at the reference lens and keep every tap inside water.
  const through=refract(ray,N,.7502)
  const reference=refract(normalize(p.sub(vec3(0,1.52,0))),vec3(0,1,0),.7502)
  const travel=through.xz.div(max(.1,through.y.negate()))
  const refTravel=reference.xz.div(max(.1,reference.y.negate()))
  const delta=travel.sub(refTravel).mul(1.28)
  const st=project(p.add(vec3(delta.x,0,delta.y)))
  const x=clamp(st.x.mul(1672),370,1666)
  const farEdge=max(620,x.sub(404).mul(.137).add(620))
  const nearEdge=min(937,x.sub(220).mul(.322).add(625))
  const y=clamp(float(1).sub(st.y).mul(941),farEdge,nearEdge)
  const bed=photo(vec2(x.div(1672),float(1).sub(y.div(941))))
  const path=float(1.28).div(max(.1,through.y.negate()))
  const transmission=exp(vec3(-.95,-.39,-.31).mul(path))
  const colour=mix(vec3(.009,.077,.070),vec3(.002,.022,.029),mood)
  const floorColour=mix(colour,bed,transmission.mul(.68))
  // The optical power of each moving patch varies with its curvature.
  const focus=clamp(varying(curvature.mul(edge)).mul(.24).add(grad.y.mul(1.8)).add(1),.55,1.7)
  // Derive the solar pattern on the actual refracted bed, never the
  // water plane. Adapted from causticLace (see SHADER-NOTICES.txt).
  const {abs,fwidth}=T.TSL
  const bedPoint=p.xz.add(travel.mul(1.28))
  const cell=bedPoint.mul(vec2(2.78,3.65))
  const footprint=length(fwidth(cell))
  const time=clock.mul(.67)
  const q=cell.add(vec2(sin(cell.y.mul(1.7).add(time)),
    cos(cell.x.mul(1.3).sub(time.mul(.7)))).mul(.22))
  const crossed=sin(q.x.mul(2.9).add(q.y)).add(sin(q.y.mul(2.6).sub(q.x.mul(1.2))).mul(.8))
  const width=clamp(footprint.mul(2),.025,.3)
  const filament=float(1).sub(smoothstep(.055,width.add(.055),abs(crossed)))
  // Average out subpixel strands on a phone and at the far edge.
  const lace=mix(filament,.085,smoothstep(.08,.32,footprint)).sub(.085)
  const sun=float(1).sub(mood).mul(smoothstep(.09,.46,V))
  const submerged=floorColour.mul(focus).mul(float(.84).add(lace.mul(sun).mul(.39)))

  // The water photographs supply local caustics and high-frequency lamp
  // detail. View-dependent reflection dominates as the eye drops lower.
  const bounced=mix(submerged,mirror.mul(1.56),F)
  // The two pendants occupy only a handful of texels. Resolve the lamp
  // highlights analytically so a wave can still catch them at grazing angles.
  const lamp=(x,y,z,spread)=>{
    const gap=R.sub(normalize(vec3(x,y,z).sub(p)))
    const lobe=float(1).div(dot(gap,gap).mul(spread).add(1))
    return lobe.mul(lobe)
  }
  const amber=lamp(4.3,1.67,-11.6,880)
    .add(lamp(5.62,1.87,-11.58,1400).mul(.58))
    .add(lamp(-1.52,2.25,-15.2,250).mul(.34))
    .mul(vec3(1,.45,.12)).mul(mood.mul(.84).add(.11))
  const sparkle=pow(max(0,dot(R,normalize(vec3(-.41,.24,-1)))),930)
    .mul(vec3(.56,.41,.24)).mul(float(1).sub(mood))
  material.colorNode=mix(bounced,bed,float(.39).sub(sun.mul(.16))).add(sparkle).add(amber)
  scene.add(mesh)
  return {
    mesh,
    update(seconds,amount){
      clock.value=seconds
      if(!ctx.light) mood.value=amount
    },
    ripple(point){
      taps[next].value.set(point.x,point.z,clock.value,.013)
      next=(next+1)%taps.length
    },
    dispose(){
      mesh.removeFromParent()
      geo.dispose()
      material.dispose()
    }
  }
}

// The house stands on a bluff 25 metres above a sheltered inlet.
// All coordinates are in metres. Only the initial bearing is calibrated
// to the reference. The coast, the tide line and the swell stay in world space.
const SEA = -25
const TAU = 2 * Math.PI
const clamp01 = x => Math.min(1,Math.max(0,x))
const smooth = x => { x=clamp01(x); return x*x*(3-2*x) }
const lerp = (a,b,t) => a+(b-a)*t
function noise(x,y) {
  const i=Math.floor(x), j=Math.floor(y)
  const a=smooth(x-i), b=smooth(y-j)
  function h(x,y) {
    let v=Math.imul(x,374761393)+Math.imul(y,668265263)
    v=Math.imul(v^(v>>>13),1274126177)
    return ((v^(v>>>16))>>>0)/2147483648-1
  }
  return lerp(lerp(h(i,j),h(i+1,j),a),lerp(h(i,j+1),h(i+1,j+1),a),b)
}
function relief(a,b) {
  return noise(a,b)+.48*noise(a*2.18,b*2.18)+.21*noise(a*4.7,b*4.7)+.12*noise(a*9.5,b*9.5)
}
function profile(points,x) {
  for(let i=1;i<points.length;i++) {
    const [a,h]=points[i-1], [b,k]=points[i]
    if(x<=b)return lerp(h,k,clamp01((x-a)/(b-a)))
  }
  return points.at(-1)[1]
}
// Accumulate disjoint ranges into one draw. Faces run from the sea edge
// inland, with a second slope behind the crest so a moving eye sees depth.
function land(T) {
  const p=[], tc=[], indices=[]
  function grid(cols,rows,vertex) {
    const stride=cols+1
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const n=p.length/3
      const [x,y,z,s,t]=vertex(i/cols,j/rows)
      p.push(x,y,z)
      tc.push(s,t)
      if(i<cols&&j<rows)indices.push(n,n+1,n+stride,n+1,n+stride+1,n+stride)
    }
  }
  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(tc,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  return {grid,geometry}
}

// A periodic pair of wind and chop fields. A small mip chain filters the
// capillary waves towards the far shore, including in a moving viewport.
function seaMap(T){
  const size=128, data=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x*TAU/size, v=y*TAU/size, i=(y*size+x)*4
    const w=Math.sin(3*u+2*v)+.48*Math.cos(7*u-3*v)
    data[i]=128+52*Math.sin(4*v+w)+34*Math.cos(8*v-u+w)+24*Math.sin(13*v+2*u-w)
    data[i+1]=128+44*Math.sin(11*v+5*u+w)+37*Math.cos(24*v-3*u+2*w)+31*Math.cos(17*v+u)
    data[i+2]=128+47*Math.sin(u+2*v)+41*Math.cos(5*u+v)+28*Math.cos(6*v+9*u)
    data[i+3]=255
  }
  const t=new T.DataTexture(data,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.generateMipmaps=true
  t.needsUpdate=true
  return t
}

export function makeShore({T,scene,day,dusk,light,low,at}){
  const {uniform,float,vec2,vec3,texture,uv,positionLocal,positionWorld,cameraPosition,normalWorld,
    mix,normalize,smoothstep,clamp,max,sin,cos,abs,dot,exp}=T.TSL
  const time=uniform(0), chop=seaMap(T)
  const color=hex=>{
    const c=new T.Color(hex)
    return vec3(c.r,c.g,c.b)
  }
  const lightPair=(a,b)=>mix(color(a),color(b),light)
  const photograph=coord=>mix(texture(day,coord).rgb,texture(dusk,coord).rgb,light)
  const coast=new T.Group()
  coast.name='Coastal headlands'
  scene.add(coast)
  function add(name,geometry,node,side=T.DoubleSide){
    const material=new T.MeshBasicNodeMaterial({side,fog:false,toneMapped:false})
    material.colorNode=node
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    coast.add(mesh)
    return mesh
  }

  // Atmosphere. Restrict both exposures to open sky above the soffit and
  // beyond the cabbage tree. Sample by direction, never by screen position.
  const dir=normalize(positionWorld.sub(cameraPosition))
  const height=max(dir.y,0)
  const east=clamp(dot(dir,vec3(-.355,.018,-.934)),0,1)
  const aureole=exp(east.sub(1).mul(8))
  const horizon=mix(lightPair(0xdce1e2,0x637497),lightPair(0xffefd8,0xe49788),aureole.mul(.80))
  const blue=lightPair(0x87add5,0x162d5a)
  const zenith=smoothstep(.01,.69,height)
  // x 668–1164, y 10–171. Soft edges to the windward bank of alto-cumulus.
  const skyCoord=vec2(
    sin(dir.x.mul(1.97).sub(dir.z.mul(.33)).add(time.mul(.005))).mul(.148).add(.548),
    height.mul(.40).add(.818).clamp(.818,.989))
  const clouds=photograph(skyCoord)
  const sky=mix(mix(horizon,blue,zenith),clouds,
    smoothstep(.004,.153,height).mul(float(1).sub(smoothstep(.31,.6,height))).mul(.81))
  const dome=add('Moving cloud shelf',new T.SphereGeometry(2150,32,16),sky,T.BackSide)
  dome.material.depthWrite=false
  dome.frustumCulled=false
  dome.renderOrder=20

  // Parallel eroded ridges. The far watershed is cool and obscured by
  // haze. A shorter spur reaches into the channel on the opposite shore.
  const distant=land(T)
  function ridge(lo,hi,radius,altitude,phase,haze){
    distant.grid(low?96:186,low?6:9,(s,t)=>{
      const theta=lerp(lo,hi,s)
      const along=theta*radius
      const cap=smooth(s*13)*smooth((1-s)*10)
      const fold=relief(along*.006+phase,t*2.19)
      const high=altitude*(.86+.34*fold+.15*Math.sin(theta*14+phase)+.12*relief(along*.039+phase,t*3.65))
      const y=SEA-3.5+cap*high*Math.sin(t*Math.PI)
      const distance=radius+98*t+29*fold+21*Math.sin(17*theta+phase)
      return [distance*Math.sin(theta),y,-distance*Math.cos(theta),haze,fold*.5+.5]
    })
  }
  ridge(-1.63,1.65,1625,40,4,.59)
  ridge(-1.45,-.312,1160,32,8,.22)
  ridge(-.17,1.58,995,61,37,.34)
  const slope=clamp(dot(normalWorld,vec3(-.76,.06,.41)),0,1)
  const remote=lightPair(0x4a6070,0x152f53).mul(slope.mul(.66).add(.6).add(uv().y.mul(.50)))
  const mist=lightPair(0xb8c3d3,0x485c86)
  const foot=float(1).sub(smoothstep(SEA,SEA+24,positionWorld.y))
  add('Successive ranges',distant.geometry(),mix(remote,mist,uv().x.add(foot.mul(.12))))

  // The closer headland. Its ridge follows the reference bearing.
  // The mottled greywacke toes run into the water, under a narrow wave-cut
  // shelf and a bank of coastal scrub. Gullies cross the tilted rock strata.
  const crest=[[302,530],[331,517],[345,516],[375,495],[405,486],[440,479],[456,483],
    [490,473],[515,471],[542,465],[575,459],[610,447],[686,429],[785,411],
    [810,415],[870,396],[982,406],[1060,430],[1187,475],[1270,553]]
  const edge=u=>524+(u-318)*.056+2.9*noise(u*.032,3)+1.6*noise(u*.072,11)
  const depth=u=>1185*(1.52-SEA)/(edge(u)-449)
  const native=land(T)
  function section(u,t){
    const water=depth(u)
    const r=(t-.12)/.59
    const gorge=relief(u*.038,1.31+r*.83)
    const age=relief(u*.128+r*.53,7+r*.79)
    const reach=water+Math.max(0,r)*(57+12*gorge)+2.6*age
    const high=1.52+(449-profile(crest,u))*(water+56)/1185-SEA
    const elevation=r<=1?Math.pow(Math.max(0,r),.77):Math.max(0,1-2.3*(r-1))
    const limit=smooth((u-333)/26)*smooth((1270-u)/65)
    const ridge=Math.min(0,r)*27+high*elevation+clamp01(r*3.8)*(gorge*(1.19+high*.014)+age*.83)
    const y=SEA+lerp(-1.8,ridge,limit)
    const x=at(u,449,reach).x
    // Deliberately stay inside the bare coast in both exposures. This
    // narrow strip contains no house, foliage from the foreground or sky.
    const warp=smooth((u-503)/29)
    const along=Math.max(0,u-525+warp*(4*gorge+2*age+1.1*(y-SEA)))
    const col=along===0?Math.max(325,Math.min(u,525)):525-112*(1-Math.abs((along/112)%2-1))
    const line=profile([[325,521],[346,519],[369,500],[399,491],[415,492],[438,484],
      [458,486],[481,479],[490,476],[505,478],[532,471]],col)
    const waterline=profile([[325,523],[354,523],[398,529],[454,529],[489,533],[532,534]],col)
    const ref=449+(1.52-y)*1185/reach
    const row=lerp(Math.min(waterline,Math.max(line,ref)),lerp(waterline,line,clamp01(Math.pow(Math.max(0,r),.58)*.94+.024*age)),warp)
    return [x,y,-reach,col/1672,1-row/941]
  }
  native.grid(low?175:306,low?16:28,(s,t)=>section(302+968*s,t))
  // Low wind-pruned crowns on the ridge. Pack the small 3D lobes into
  // the terrain buffer so their silhouettes need no alpha or second pass.
  let seed=1337049
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(let i=0;i<(low?74:178);i++){
    const u=363+845*rnd()**1.4
    const [x,y,z]=section(u,.61+rnd()*.11)
    const r=.48+rnd()*1.62
    const tint=rnd()
    native.grid(5,3,(s,t)=>{
      const a=TAU*s, bell=Math.sin(t*Math.PI)*r
      return [x+bell*Math.sin(a),y-r*.58*Math.cos(t*Math.PI),z+bell*Math.cos(a),
        (452+14*tint+2*s)/1672,1-(497+tint*9-t*5)/941]
    })
  }
  // Low abrasion platforms and angular boulders, partially submerged.
  for(let i=0;i<(low?32:76);i++){
    const u=318+314*rnd(), reach=depth(u)-rnd()*13
    const x=at(u,449,reach).x, r=.42+rnd()**2*2.8
    const tilt=rnd()-.5, base=410+91*rnd()
    native.grid(6,3,(s,t)=>{
      const a=TAU*s, bell=Math.sin(t*Math.PI)*r
      const dx=bell*Math.sin(a), dz=bell*Math.cos(a)
      return [x+dx*1.42,SEA+r*(-.15-.62*Math.cos(t*Math.PI))+dx*tilt*.66,-reach+dz,
        (base+dx*2.7)/1672,1-(528+dz-10*t)/941]
    })
  }
  const rock=photograph(uv())
  const ledge=clamp(dot(normalWorld,vec3(-.78,.47,.33)),0,1)
  const wet=smoothstep(SEA+.08,SEA+2.3,positionWorld.y)
  const cap=smoothstep(SEA+4,SEA+14,positionWorld.y)
  const lit=ledge.mul(.78).add(.65)
  const face=rock.mul(lit)
  const shadow=lightPair(0x38454e,0x142238)
  const scrub=lightPair(0x6f713b,0x101d21)
  const grove=texture(chop,positionWorld.xz.mul(.016)).b
  const leaf=scrub.mul(lit).mul(grove.mul(.73).add(.62))
  const cliff=mix(shadow,mix(face,leaf,cap.mul(.44)),wet.mul(.43).add(.53))
  add('Folded greywacke and scrub',native.geometry(),cliff)

  // Concentric water mesh, concentrated in the bay. Interpolate the distance
  // to the uneven toe in metres so the wave wash follows each pocket beach.
  const ocean=land(T)
  ocean.grid(low?92:140,low?40:57,(s,t)=>{
    const angle=s*2-1
    const a=angle*(.9+2.24159265*angle**4), distance=.2+2030*t*t
    const u=836+1185*Math.tan(a)
    const shore=depth(Math.max(302,Math.min(1270,u)))/Math.max(.38,Math.cos(a))
    const local=clamp01((u-300)/55)*clamp01((1270-u)/90)*clamp01(2*Math.cos(a))
    return [distance*Math.sin(a),SEA,-distance*Math.cos(a),shore-distance,local]
  })
  const p=positionWorld.xz
  const waves=texture(chop,p.mul(vec2(.013,.025)).add(time.mul(vec2(.012,-.026))))
  const ripple=texture(chop,p.mul(vec2(.036,.057)).add(time.mul(vec2(-.035,.014))))
  const streak=waves.r.mul(.51).add(ripple.g.mul(.23)).add(waves.b.mul(.26))
  const windward=texture(chop,p.mul(vec2(.0024,.0039)).add(time.mul(.002))).b
  const far=smoothstep(90,850,abs(positionWorld.z))
  const shade=mix(lightPair(0x6b949f,0x2b4977),lightPair(0xb4c9d6,0x4a6080),far)
  const sheltered=uv().y.mul(float(1).sub(smoothstep(-5,63,uv().x.add(streak.mul(17)))))
  const surf=uv().y.mul(float(1).sub(smoothstep(0,5,abs(uv().x.add(waves.g.mul(6)).sub(3)))))
  const reflection=lightPair(0x485549,0x182339)
  const wind=streak.sub(.5).mul(1.1).add(1).mul(waves.g.mul(.22).add(.89))
  const glints=smoothstep(.65,.89,streak).mul(.46).mul(aureole)
  const shimmer=windward.mul(.25).add(.89)
  const colorSea=mix(shade,reflection,sheltered.mul(.64)).mul(wind).mul(shimmer)
    .add(lightPair(0xffedcc,0x796061).mul(glints))
  const sea=add('Swell and shore break',ocean.geometry(),
    mix(colorSea,lightPair(0xc7cecb,0x596377),surf.mul(ripple.r).mul(.85)))
  const swell=sin(positionLocal.z.mul(.24).add(positionLocal.x.mul(.09)).sub(time.mul(.86))).mul(.115)
    .add(cos(positionLocal.z.mul(.17).sub(positionLocal.x.mul(.18)).add(time.mul(.99))).mul(.079))
  sea.renderOrder=10
  sea.material.positionNode=positionLocal.add(vec3(0,swell,0))
  // The renderer releases scene geometry and materials during traversal.
  // Node textures are not included in that sweep, so release the field here.
  let disposed=false
  function dispose(){
    if(!disposed){disposed=true;chop.dispose()}
  }
  sea.material.addEventListener('dispose',dispose)
  return {update(seconds){time.value=seconds},dispose}
}

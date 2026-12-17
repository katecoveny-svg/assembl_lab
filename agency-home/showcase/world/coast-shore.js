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
  function facet(points){
    const start=p.length/3
    for(const [x,y,z,s,t] of points){p.push(x,y,z);tc.push(s,t)}
    for(let i=2;i<points.length;i++)indices.push(start,start+i-1,start+i)
  }
  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(tc,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  return {grid,facet,geometry}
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

// The fractured planes and damp stone are informed by terrain studies 05
// and 33 (Gökay Aydoğan, MIT). The bedding here follows the local folded
// greywacke. Bake the nearest two fracture sites once, outside the shader.
function stoneMap(T,low){
  const size=low?128:192, cells=9, field=new Uint8Array(size*size*4)
  let seed=79071
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  const sites=Array.from({length:cells*cells},()=>({
    x:.16+rand()*.68,y:.16+rand()*.68,tilt:rand()-.5,height:rand()
  }))
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=x*cells/size,b=y*cells/size,i=Math.floor(a),j=Math.floor(b)
    let first=4,second=4,plane=0,tip=0
    for(let v=j-1;v<=j+1;v++)for(let u=i-1;u<=i+1;u++){
      const site=sites[(v+cells)%cells*cells+(u+cells)%cells]
      const dx=a-u-site.x, dy=b-v-site.y
      const d=dx*dx+dy*dy
      if(d<first){
        second=first;first=d
        plane=site.height+dx*site.tilt*.52-dy*.19
        tip=site.tilt+.5
      }else if(d<second)second=d
    }
    const joint=smooth((Math.sqrt(second)-Math.sqrt(first))*9)
    const k=(y*size+x)*4
    field[k]=255*joint
    field[k+1]=255*clamp01(.07+.88*plane)
    field[k+2]=255*tip
    field[k+3]=255*rand()
  }
  const map=new T.DataTexture(field,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

// The waterline and wetness models in landscape-engine (SamG-Coder, MIT)
// adapted to a fixed stretch of shoreline. R retains the latest wash, G
// tracks the water now. Precompute spatial terms of the two travelling
// waves so only four trig calls are needed per tick for the entire field.
const BAY=[-225,-472,368,288]
function washMap(T,low){
  const w=low?96:160,h=low?64:112,n=w*h
  const data=new Uint8Array(4*n)
  const texture=new T.DataTexture(data,w,h)
  texture.magFilter=texture.minFilter=T.LinearFilter
  const phase=new Float32Array(n*4), held=new Float32Array(n), water=new Float32Array(n)
  const shore=new Float32Array(n)
  for(let i=0;i<n;i++){
    const x=BAY[0]+(i%w+.5)*BAY[2]/w, z=BAY[1]+(Math.floor(i/w)+.5)*BAY[3]/h
    const a=.24*z+.09*x, b=.17*z-.18*x
    phase[4*i]=Math.sin(a)*.115;phase[4*i+1]=Math.cos(a)*.115
    phase[4*i+2]=Math.cos(b)*.079;phase[4*i+3]=Math.sin(b)*.079
    shore[i]=.72+.32*noise(x*.084,z*.071)
  }
  let previous=-Infinity
  function update(seconds){
    const elapsed=seconds-previous
    if(elapsed>=0&&elapsed<.09)return
    const memory=elapsed<0?0:Math.exp(-elapsed/8)
    previous=seconds
    const a=Math.cos(seconds*.86),b=Math.sin(seconds*.86)
    const c=Math.cos(seconds*.99),d=Math.sin(seconds*.99)
    for(let i=0;i<n;i++){
      const k=i*4
      water[i]=phase[k]*a-phase[k+1]*b+phase[k+2]*c-phase[k+3]*d
    }
    for(let i=0;i<n;i++){
      const now=water[i]
      const peak=i<w||i>=n-w||i%w===0||i%w===w-1?now:
        Math.max(now,water[i-w],water[i+w],water[i-1],water[i+1])
      const spray=shore[i]*smooth((peak+.05)*4.5)
      const reach=peak+spray
      held[i]=reach+Math.max(0,held[i]-reach)*memory
      const k=i*4
      data[k]=Math.round(32+held[i]*160)
      data[k+1]=Math.round(32+now*160)
      data[k+2]=Math.min(255,spray*255)
      data[k+3]=255
    }
    texture.needsUpdate=true
  }
  update(0)
  return {texture,update}
}

export function makeShore({T,scene,day,dusk,light,low,at}){
  const {uniform,float,vec2,vec3,texture,uv,positionLocal,positionWorld,cameraPosition,normalWorld,
    mix,normalize,smoothstep,clamp,max,sin,cos,abs,dot,exp,pow}=T.TSL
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
    // Recess the breaker notch below the first bed. Lift short shelves
    // along the dip, tapering displacement to zero well below the skyline.
    const toe=smooth((r+.08)*12)*(1-smooth((r-.2)*3.8))
    const cleavage=relief(u*.173+r*1.6,3.9+r*5.8)
    const incision=toe*(1.6*Math.exp(-Math.abs(r)*30)+cleavage*1.43)
    const reach=water+Math.max(0,r)*(57+12*gorge)+2.6*age+incision
    const high=1.52+(449-profile(crest,u))*(water+56)/1185-SEA
    const elevation=r<=1?Math.pow(Math.max(0,r),.77):Math.max(0,1-2.3*(r-1))
    const limit=smooth((u-333)/26)*smooth((1270-u)/65)
    const ridge=Math.min(0,r)*27+high*elevation+clamp01(r*3.8)*(gorge*(1.19+high*.014)+age*.83)
    const y=SEA+lerp(-1.8,ridge+toe*cleavage*.41,limit)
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
  const rows=low?16:28
  native.grid(low?175:306,rows+6,(s,t)=>{
    // More geometry across the wash while preserving the original crest samples.
    const row=t*(rows+6)
    return section(302+968*s,row<rows/4+6?row/(rows+24):(row-6)/rows)
  })
  // Low wind-pruned crowns on the ridge. Pack the small 3D lobes into
  // the terrain buffer so their silhouettes need no alpha or second pass.
  let seed=1337049
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(let i=0;i<(low?74:178);i++){
    const u=363+845*rnd()**1.4
    const [x,y,z]=section(u,.61+rnd()*.11)
    const r=.38+rnd()*1.44
    const tint=rnd()
    native.grid(6,4,(s,t)=>{
      const a=TAU*s, bell=Math.sin(t*Math.PI)*r*(1+.17*noise(u*.71+Math.cos(a),t*4+Math.sin(a)))
      return [x+bell*Math.sin(a),y-r*.58*Math.cos(t*Math.PI),z+bell*Math.cos(a),
        (452+14*tint+2*s)/1672,1-(497+tint*9-t*5)/941]
    })
  }
  // Fracture the foot into low, tilted slabs. Hard arrises have separate
  // vertices, so the wet caps catch light independently of the broken faces.
  const footprint=[[-.95,-.32],[-.44,-.96],[.63,-.69],[1,.31],[.23,.92],[-.83,.62]]
  for(let i=0;i<(low?53:107);i++){
    const u=342+307*rnd(),reach=depth(u)-rnd()*10
    const x=at(u,449,reach).x,r=.62+rnd()**2*2.45
    const tilt=.025+rnd()*.31, angle=.15+rnd()*.83
    const ca=Math.cos(angle),sa=Math.sin(angle)
    const base=408+89*rnd(), lip=r*(.24+rnd()*.41)
    const top=[],bottom=[]
    for(const [a,b] of footprint){
      const dx=r*(a*ca*1.62-b*sa),dz=r*(a*sa*1.62+b*ca)
      const y=lip+tilt*dx-.13*dz
      top.push([x+dx,SEA+y,-reach+dz,(base+dx*2)/1672,1-(519+dz)/941])
      bottom.push([x+dx*.93,SEA-1.4,-reach+dz*.91,(base+dx*2)/1672,1-529/941])
    }
    native.facet(top.slice().reverse())
    for(let j=0;j<top.length;j++){
      const k=(j+1)%top.length
      native.facet([top[j],top[k],bottom[k],bottom[j]])
    }
  }

  const stone=stoneMap(T,low),wash=washMap(T,low)
  const coastUV=positionWorld.xz.sub(vec2(BAY[0],BAY[1])).div(vec2(BAY[2],BAY[3]))
  const waterline=texture(wash.texture,coastUV)
  const retained=waterline.r.mul(255/160).sub(.2)
  const level=waterline.g.mul(255/160).sub(.2)
  const elevation=positionWorld.y.sub(SEA)
  // World-space coordinates across the strike, then down the dipping beds.
  // Neither the bedding nor the fractures slide with a moving eye.
  const strata=vec2(dot(positionWorld,vec3(.028,.004,-.012)),
    dot(positionWorld,vec3(-.009,.043,-.003)))
  const block=texture(stone,strata)
  const chip=texture(stone,strata.mul(vec2(3.2,3.95)).add(block.g.mul(.005)))
  const grain=texture(stone,vec2(dot(positionWorld,vec3(.163,.085,-.091)),
    dot(positionWorld,vec3(.074,-.211,.097))))
  const cavity=block.r.mul(.72).add(chip.r.mul(.28))
  const seam=float(1).sub(cavity)
  const sun=normalize(vec3(-.78,.47,.33))
  const tipped=normalize(normalWorld.add(vec3(block.b.sub(.5).mul(.38),
    chip.g.sub(.5).mul(.31),grain.b.sub(.5).mul(.27))))
  const ledge=clamp(dot(tipped,sun),0,1)
  const lit=ledge.mul(.67).add(.58)
  const cap=smoothstep(3,12,elevation.add(chip.g.mul(2)).add(block.g))
  const warm=block.g.mul(.54).add(chip.g.mul(.28)).add(grain.a.mul(.18))
  const grey=mix(lightPair(0x676263,0x25293a),lightPair(0xb6a993,0x53556a),warm)
  const rock=mix(photograph(uv()),grey,float(1).sub(cap).mul(.48))
  const mineral=block.g.mul(.42).add(chip.g.mul(.39)).add(grain.g.mul(.27)).add(.46)
  const facet=mix(mineral.mul(cavity.mul(.39).add(.61)),grain.g.mul(.37).add(.81),cap)
  const face=rock.mul(lit).mul(facet)
  const scrub=lightPair(0x6f713b,0x101d21)
  const grove=texture(chop,positionWorld.xz.mul(.016)).b
  const leaf=scrub.mul(lit).mul(grove.mul(.73).add(.62)).mul(grain.g.mul(.47).add(.76))
  const dry=mix(face,leaf,cap.mul(.46))

  // Porous stone darkens first. Once saturated, the film pools on flatter
  // ledges. Submerged stone keeps its colour without a second sky reflection.
  const porosity=chip.g.mul(.32).add(.62)
  const fringe=porosity.mul(.17).add(.03)
  const wetHeight=retained.add(fringe).add(seam.mul(.14))
  const wet=float(1).sub(smoothstep(retained,wetHeight,elevation))
  const pores=clamp(wet.div(.6),0,1).mul(porosity)
  const film=smoothstep(.6,1,wet).mul(smoothstep(-.1,0,elevation.sub(level)))
  const pooling=film.mul(smoothstep(.5,.9,normalWorld.y))
  const n=normalize(mix(tipped,normalWorld,pooling))
  const gaze=normalize(cameraPosition.sub(positionWorld))
  const rim=float(1).sub(clamp(dot(n,gaze),0,1))
  const fresnel=pow(rim,5).mul(.24).add(.02)
  const gloss=pow(clamp(dot(n,normalize(gaze.add(sun))),0,1),mix(float(26),float(94),film))
  const reflectionTint=lightPair(0xa3c1d7,0x546886)
  const skyLight=reflectionTint.mul(fresnel).mul(smoothstep(-.16,.58,n.y))
  const shimmerRock=skyLight.add(lightPair(0xffd2a1,0xc6816c).mul(gloss).mul(.65))
  const damp=mix(dry,pow(max(dry,vec3(0)),vec3(1.6)),pores)
  add('Folded greywacke and scrub',native.geometry(),damp.add(shimmerRock.mul(film)))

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
  const gust=texture(chop,p.mul(vec2(.009,.006)).add(time.mul(vec2(.013,-.006)))).rb
  const waves=texture(chop,p.mul(vec2(.013,.025)).add(time.mul(vec2(.012,-.026))).add(gust.mul(.072)))
  const ripple=texture(chop,p.mul(vec2(.036,.057)).add(time.mul(vec2(-.035,.014))))
  const streak=waves.r.mul(.51).add(ripple.g.mul(.23)).add(waves.b.mul(.26))
  const windward=texture(chop,p.mul(vec2(.0024,.0039)).add(time.mul(.002))).b
  const far=smoothstep(90,850,abs(positionWorld.z))
  const shade=mix(lightPair(0x5c919e,0x2b4977),lightPair(0xb4c9d6,0x4a6080),far)
  const sheltered=uv().y.mul(float(1).sub(smoothstep(-5,63,uv().x.add(streak.mul(17)))))
  const breaking=waterline.b
  const distance=uv().x.add(waves.g.mul(5)).sub(3).sub(breaking.mul(2.3))
  const froth=smoothstep(.3,.73,ripple.g.mul(.6).add(waves.r.mul(.4)))
  const surf=uv().y.mul(float(1).sub(smoothstep(1,11,abs(distance))))
    .mul(froth.mul(.65).add(.35)).mul(breaking.mul(.55).add(.45))
  const reflection=lightPair(0x485549,0x182339)
  const wind=streak.sub(.5).mul(1.1).add(1).mul(waves.g.mul(.22).add(.89))
  const glints=smoothstep(.63,.82,streak.add(gust.r.sub(.5).mul(.23))).mul(.61).mul(aureole)
  const sparkle=smoothstep(.4,.8,waves.r).mul(ripple.b).mul(windward)
  const shimmer=windward.mul(.36).add(.78).add(sparkle.mul(.24))
  const colorSea=mix(shade,reflection,sheltered.mul(.64)).mul(wind).mul(shimmer)
    .add(lightPair(0xffedcc,0x796061).mul(glints))
  const sea=add('Swell and shore break',ocean.geometry(),
    mix(colorSea,lightPair(0xc7cecb,0x596377),surf.mul(.82)))
  const swell=sin(positionLocal.z.mul(.24).add(positionLocal.x.mul(.09)).sub(time.mul(.86))).mul(.115)
    .add(cos(positionLocal.z.mul(.17).sub(positionLocal.x.mul(.18)).add(time.mul(.99))).mul(.079))
  sea.renderOrder=10
  sea.material.positionNode=positionLocal.add(vec3(0,swell,0))
  // The renderer releases scene geometry and materials during traversal.
  // Node textures are not included in that sweep, so release the field here.
  let disposed=false
  function dispose(){
    if(!disposed){disposed=true;chop.dispose();stone.dispose();wash.texture.dispose()}
  }
  sea.material.addEventListener('dispose',dispose)
  return {update(seconds){time.value=seconds;wash.update(seconds)},dispose}
}

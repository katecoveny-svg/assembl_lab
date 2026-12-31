// Auckland after dark. The stage below belongs to tamaki-from-the-air/city.
// The light design is illustrative. All illuminated faces come from the
// original building survey or the site's existing landmark meshes.
const illuminatedStages = new WeakMap()
export function addSkyline(T, stage, low = false, points = []) {
  if (!stage?.parts) return
  if (illuminatedStages.has(stage)) return illuminatedStages.get(stage)
  const { houses, landmarks, front } = stage.parts
  const { attribute, vec3 } = T
  const clamp = a => Math.max(0, Math.min(a, 1))
  const hash = x => { const r = Math.sin(x * 42.137) * 45927.75; return r - Math.floor(r) }
  const champagne = [1,.735,.465], peach = [1,.44,.21], silver = [.74,.886,1], ice = [.36,.63,1]
  const phone = !!low
  // Centres in metres. Lens strength is separate from source radiance so
  // a few bright fixtures can catch the eye without a fog over the whole city.
  function glint([x,y,z],color,power,size,flare) {
    points.push({x,y,z,size,ink:color.map(c=>c*power),flare})
  }

  // The original windows remain procedural, filtered by derivatives and
  // responsive to flashes. Temper the uniform amber lighting of the offices
  // without washing colour into the shadows or the masonry on the waterfront.
  if (attribute && vec3 && front?.look?.colorNode) {
    const wall = attribute('wall','vec4')
    const office = wall.z.mul(33).sub(.44).clamp(0,1)
      .mul(wall.w.mul(73.2).fract().mul(.78).add(.22))
    const base = front.look.colorNode
    // Keep the occupancy of adjacent bays coherent at a distance. A soft
    // envelope varies along the wall footprint in metres, fixed to the building.
    const tall = wall.z.mul(66).sub(.36).clamp(0,1)
    const run = wall.x.mul(3276.7), floor = wall.y.mul(3276.7), salt=wall.w.mul(73)
    const officeBay = run.mul(.18).floor().mul(13.83).add(salt)
    const level = floor.mul(.224).floor().mul(1.97)
    const rooms = officeBay.add(level).sin().mul(17.81).fract().mul(1.38).add(.19)
    const fitout = base.r.sub(.025).mul(11).clamp(0,1)
    const contrast = rooms.mul(1.38).sub(1).mul(tall).mul(fitout).add(1)
    front.look.colorNode = base.mul(vec3(1,1,1).add(vec3(-.39,.018,.77).mul(office))).mul(contrast.max(.16))
    front.look.needsUpdate = true
  }

  // Light the existing window strips on the boats. Projected cabin divisions
  // use each hull's local length and lift. Part 3 is the glass, including
  // upper decks. All three instanced hull families share this one material.
  const glassHouse = stage.parts.fleet?.meshes?.[0]?.material
  if (glassHouse?.colorNode && attribute && vec3) {
    const part = attribute('part','float'), model = attribute('position','vec3')
    const size = attribute('size','vec4'), lift = attribute('lift','float')
    const pane = model.x.add(model.z.mul(.62)).mul(size.x).mul(.51).add(size.w)
    const floor = lift.mul(2.95).floor()
    const blinds = pane.fract().sub(.5).abs().mul(-13).add(6.02).clamp(0,1)
    const source = pane.floor().mul(17.29).add(size.w.mul(195)).add(floor.mul(14.2))
      .sin().mul(.5).add(.5)
    const dim = size.w.mul(49).fract().mul(3.1).sub(.5).clamp(.04,1)
    const glow = part.sub(3).abs().mul(-2).add(1).clamp(0,1)
      .mul(blinds).mul(dim).mul(source.mul(source).mul(.46).add(.032))
    glassHouse.colorNode = glassHouse.colorNode.add(vec3(1,.59,.24).mul(glow))
    glassHouse.needsUpdate = true
  }
  // Bake floodlight falloff and colour into additional vertex data on the
  // existing model. The tower retains its original foot and external walkway.
  function wash(mesh, light) {
    if (!attribute || !mesh?.material?.colorNode) return
    const { position, normal, kind } = mesh.geometry.attributes
    const rgb = new Float32Array(position.count * 3)
    for (let i=0; i<position.count; i++) {
      const q = 3*i, p = position.array, n = normal.array
      light(rgb, q, p[q],p[q+1],p[q+2],kind.array[2*i], n[q],n[q+1],n[q+2])
    }
    mesh.geometry.setAttribute('architecturalLight', new T.BufferAttribute(rgb,3))
    const base = mesh.material.colorNode
    mesh.material.colorNode = base.add(attribute('architecturalLight','vec3'))
    mesh.material.needsUpdate = true
  }
  function ink(rgb, i, color, strength) {
    rgb[i]=color[0]*strength; rgb[i+1]=color[1]*strength; rgb[i+2]=color[2]*strength
  }
  const violet = [.55,.31,1], azure = [.108,.36,1], rose = [1,.112,.14]
  wash(landmarks?.tower, (rgb,i,x,y,z,k,nx,ny,nz) => {
    const phi = Math.atan2(z,x)
    const key = .59 + .33*(.56*nx - .83*nz) + .12*ny
    const ribs = .35+.65*Math.pow(.5+.5*Math.cos(8*phi),1.6)
    if (y<49) ink(rgb,i,silver,clamp((y-3)/41)*.46*key*ribs*(k===1?1.35:1))
    if (k===4 && y<194) ink(rgb,i,champagne,key*.48)
  })
  wash(landmarks?.bridge, (rgb,i,x,y,z,k,nx,ny,nz) => {
    const out = Math.abs(nz), axis=Math.abs(x)
    const light = (.34+.55*out+.12*ny) * (.88+.12*Math.cos(x*.064))
    if (k===0 || k===1) {
      const c = axis<100 ? silver : axis<229 ? azure : axis<335 ? violet : ice
      ink(rgb,i,c,light*(k===0?.64:.22)*(y>43?1.25:.59))
    } else if (k===3) {
      ink(rgb,i,axis<162?ice:violet, (.055+.13*clamp(y/18))*out)
    } else if (k===4) ink(rgb,i,champagne,light*.19)
    else if (k===2) ink(rgb,i,champagne,.036)
  })

  // Shared indexed strip batch. HDR vertex colours feed the same mirror and
  // bloom as the buildings. Gradients suggest light spilling down from ceilings.
  const pos=[], colors=[], indices=[]
  function quad(a,b,c,d,col,lo,hi=lo) {
    const i = pos.length / 3
    pos.push(...a,...b,...c,...d)
    for (const v of [lo,lo,hi,hi]) colors.push(col[0]*v,col[1]*v,col[2]*v)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  // At full size the observation floors, service annulus and Sky Deck are
  // distinct silhouettes. Use the original landmark's coordinate frame and
  // keep its buttresses, foundation and external SkyWalk on their own material.
  // Heights below are metres above the skyline model's tower datum.
  let scoreTower=()=>{}
  const tower=landmarks?.tower
  if (tower?.geometry?.index) {
    const source=tower.geometry, survey=source.attributes, kept=[]
    const y=survey.position.array, k=survey.kind.array, ix=source.index.array
    for(let j=0;j<ix.length;j+=3) {
      const a=ix[j],b=ix[j+1],c=ix[j+2]
      const top=Math.max(y[3*a+1],y[3*b+1],y[3*c+1])
      if(top<48.1 || (k[2*a]===4 && top<194)) kept.push(a,b,c)
    }
    const frame=new T.BufferGeometry()
    for(const [key,value] of Object.entries(survey)) frame.setAttribute(key,value)
    frame.setIndex(kept)
    tower.geometry=frame

    // One tightly indexed surface. The same profile and vertical datum
    // are shared by the harbour reflection, all views and the mast salutes.
    const xyz=[],rgb=[],faces=[],lamps=[]
    const N=phone ? 24 : 48, turn=2*Math.PI/N
    const polar=(a,h,r)=>[tower.position.x+r*Math.sin(a),tower.position.y+h,tower.position.z+r*Math.cos(a)]
    const metal=[.52,.65,.88], night=[.029,.082,.119], ember=[1,.574,.266], porphyry=[1,.014,.014]
    // The two sides of the harbour see opposite faces. Light from opposed
    // pylon banks, with falloff into the chamfers and a narrow glancing edge.
    const shade=Array.from({length:N},(_,j)=>{
      const a=j*turn
      const key=.5+.5*Math.cos(2*a-1.05)
      return (.26+.70*key+.26*key**7) * (.85+.15*Math.cos(a*8+.5))
    })
    // A missing colour denotes a luminaire controlled by the show clock.
    // Profiles can step in radius at a common height to form real soffits.
    function profile(rows) {
      let prev
      for(const [h,r,power,col] of rows) {
        const start=xyz.length/3
        if(!col) lamps.push([h,start,power])
        for(let j=0;j<N;j++) {
          const a=turn*j,q=start+j,d=(j+1)%N
          xyz.push(...polar(a,h,r))
          const w=shade[j]*power
          rgb.push(...(col?[w*col[0],w*col[1],w*col[2]]:[0,0,0]))
          if(prev!=null) faces.push(prev+j,prev+d,start+d,prev+j,start+d,q)
        }
        prev=start
      }
    }
    // Taper from the buttress heads to the lift galleries. The concrete
    // runs into a broad underlit collar below a recessed dark glazed drum.
    const shaft=[[45.2,6.6,.093],[47,6.62,.18]]
    const radius=h=>6.62-(h-47)*.0066
    for(let h=50;h<=130;h+=phone?10:5) {
      shaft.push([h,radius(h),.23+.24*clamp((h-50)/28)+.32*clamp((h-106)/24)])
    }
    profile([...shaft,[137,6.25,.78],[142,6.92,.71],[148,7.89,.5],
      [150,8.22,.4],[151,8.33,.32],[151.6,8.42,.28,metal],[152,8.48,.17,metal],
      [154,8.53,.31,metal],[154.45,8.55,.16,metal],[154.6,8.54,.53,night],
      [158.2,8.69,.79,night],[159.5,8.75,1.54,night],[160.4,8.79,1.71,night],
      [163.5,8.85,.77,night],[164.2,8.9,.24,metal],[167.4,9.03,.63],
      [168.3,9.1,.21,metal],[169,9.15,.41,night],[173.3,10.12,.77,night],
      [173.6,10.21,.061,metal],[174,10.23,.42,night],[176.5,10.81,.54,night],
      [176.9,11.6,.12,metal],[177.1,12.73,.46],[177.58,12.97,.88],
      [178.4,12.97,.45,metal],[178.79,11.55,.085,metal],
      [179,11.55,.22,night],[183.2,12.78,.31,night],[183.5,12.94,.061,metal],
      [183.9,13,.53,night],[186.5,13.65,.31,night],
      [186.74,14.22,.13,metal],[187.38,15.45,.48],[187.92,15.58,1.43],
      [188.38,15.58,.79],[188.72,13.68,.096,metal],
      [189,13.33,.4,night],[191.6,13.32,.51,night],[191.97,16.14,.12,metal],
      [192.45,16.22,1.69],[192.78,13.52,.16,metal],[193,13.41,.68,metal],
      [194.15,13.02,.31,metal],[194.9,10.47,.13,metal],[195.25,10.16,.37,night],
      [197.9,10.14,.46,night],[198.1,10.72,.62,metal],[198.55,10.67,.34,metal],
      [198.75,9.94,.91,night],[202.2,9.36,.63,night],[202.6,9.43,.16,metal],
      [203.4,9.22,.82],[208.5,8.63,.78],[214.6,7.99,.32],
      [215.3,8.13,.11,metal],[215.6,7.71,.24,night],
      [217.2,8.43,.55,night],[217.6,9.24,.14,metal],[218.1,9.34,1.77],
      [218.45,8.65,.32,night],[221.3,8.55,.55,night],[221.7,8.67,.24,metal],
      [222.25,8.55,1.55],[223.4,6.72,.38,metal],[224,5.55,.15,night],
      [226,5.05,.28,night],[226.4,5.22,.29,metal],[227.4,4.7,1.36],
      [233,4.17,.84],[235.8,4.06,.5],[236.4,4.38,1.92,silver],
      [237.1,3.22,.09,metal],[237.5,2.9,1.39],[247,2.84,.88],[257.8,2.71,1.09],
      [258.3,3.23,.3,metal],[259.3,3.2,2.23],[259.7,2.36,.14,metal],
      [260.3,2.16,1.29],[273,2.08,.73],[284,1.98,.94],[284.8,2.41,.23,metal],
      [285.6,2.36,.91,silver],[285.95,1.74,3.1,porphyry],[286.85,1.71,2.3,porphyry],
      [287,1.26,.23,metal],[287.8,1.28,.91],[294,1.31,1.13],[297,1.63,.16,metal],
      [298,1.6,1.69,silver],[299.1,1.2,.46,metal],[307.5,1.13,1.03],
      [308.5,1.37,1.9,silver],[309.4,.78,.23,metal],[317,.73,1.16],
      [324.9,.68,1.68],[325.4,.69,.21,metal],[326.2,.88,3.88,porphyry],
      [327.5,.77,5.4,porphyry],[328,.15,3.9,porphyry]])
    // Physical panes rather than pixel-sized markings. Warm light falls from
    // ceiling fixtures across the glass. Leave the projecting floor slabs dark.
    function pane(a,w,h,H,r,R,col,lower,upper) {
      const i=xyz.length/3
      xyz.push(...polar(a-w,h,r),...polar(a+w,h,r),...polar(a+w,H,R),...polar(a-w,H,R))
      for(const f of [lower,lower,upper,upper]) rgb.push(col[0]*f,col[1]*f,col[2]*f)
      faces.push(i,i+1,i+2,i,i+2,i+3)
    }
    // Lift window runs break at each concrete spandrel. Continue them
    // into the splayed shoulder, following the changing diameter.
    for(let j=0;j<8;j++){
      const a=(j+.19)*Math.PI/4
      for(let f=0;f<13;f++) {
        const h=50+f*6.45,H=h+4.42
        pane(a,.112,h,H,radius(h)+.17,radius(H)+.17,night,.083,.43)
      }
      pane(a,.109,134.2,140.3,6.25,6.89,night,.24,.51)
      pane(a,.105,142.4,148.8,7.18,8.21,night,.28,.64)
    }
    // Recessed equipment drum and its seams. Tall glazed panels reflect
    // the cool floodlit collar at oblique angles, fading out near the middle.
    const bays=phone?24:40
    const sea=[.048,.167,.199], cobalt=[.027,.069,.15]
    for(let j=0;j<bays;j++){
      const a=j*2*Math.PI/bays
      const k=.36+.59*Math.cos(a-.37)**2+.46*hash(j+7)
      pane(a,2.77/bays,154.85,159.29,8.72,8.91,cobalt,k*.59,k*.23)
      pane(a,2.77/bays,159.56,163.47,8.91,9.03,sea,k*.29,k*.65)
      if(!phone) {
        pane(a,.016,168.56,176.69,9.29,11.02,metal,.51,.18)
        pane(a,.012,186.12,187.79,13.76,15.67,metal,.083,.61)
        pane(a,.015,194.77,198.11,10.71,10.38,metal,.25,.055)
        pane(a,.008,203.26,214.75,9.37,8.14,metal,.18,.097)
      }
    }
    // The lower observation level and Orbit are glazed, the service band
    // is quieter. Light adjacent bays together, avoiding a solid amber belt.
    for(const [h,H,r,R,gain,chance] of [
      [169,173.16,9.15,10.12,.54,.45],[174.08,176.52,10.23,10.81,.24,.19],
      [179.06,183.12,11.55,12.78,.89,.53],[184,186.45,13,13.65,.65,.38],
      [189.08,191.49,13.33,13.32,.44,.23],[218.61,221.25,8.65,8.55,.74,.47]
    ]) {
      for(let j=0;j<bays;j++) {
        const v=hash(j+Math.floor(h)*19), room=hash(Math.floor(j/2)+h)
        const a=j*2*Math.PI/bays
        const lit=.29*v+.71*room < chance+.04
        const c=lit ? (v<.16 ? silver : room<.26 ? champagne : ember)
                    : (v<.45 ? sea : cobalt)
        const b=lit ? gain*(.47+.81*v) : .195+.33*v+.34*room
        pane(a,2.47/bays,h,H,r+.22,R+.22,c,lit?.034*b:.22*b,lit?1.27*b:.57*b)
      }
    }
    // Circular microwave reflectors on the upper service gantry.
    const dishes=phone?8:12
    for(let j=0;j<dishes;j++) {
      const a=j*2*Math.PI/dishes+.18, r=10.36, h=j%3===0?196.55:200.41
      const size=j%3===0?.83:1.17
      pane(a,.026,h-1.58,h,.965*r,r+.35,metal,.084,.29)
      const i=xyz.length/3
      xyz.push(...polar(a,h,r+.3))
      rgb.push(.19,.23,.32)
      for(let q=0;q<8;q++) {
        const v=q*Math.PI/4, lean=Math.sin(v)
        xyz.push(...polar(a+size*Math.cos(v)/r,h+size*lean,r+.54))
        const k=.16+.14*lean
        rgb.push(k,k*1.15,k*1.47)
        faces.push(i,i+1+q,i+1+(q+1)%8)
      }
    }
    // Glazed observation decks, mast collars and the aircraft warning light.
    // The ring spacing follows the profile above, including the Sky Deck.
    for (const [level, r, count, tone] of [
      [177.55,13.07,12,champagne], [187.94,15.71,16,silver],
      [192.44,16.34,16,champagne], [218.12,9.46,10,silver],
      [236.49,4.52,6,ice], [259.12,3.33,4,silver]
    ]) {
      for(let j=0;j<count;j++) {
        const k=hash(level+j)
        glint(polar(j*Math.PI*2/count,level,r),tone,1.72+2.1*k,.26+.16*k,k>.8?.72:.28)
      }
    }
    glint(polar(0,327.98,0),[1,.106,.039],5.2,.95,1)
    const crown=add('Sky Tower • shaft, galleries and antenna',xyz,rgb,faces)
    // Mesh coordinates are already world metres. Reuse the five active
    // shell lights on the concrete, roof and undersides, including Free Play.
    // Supplying the colour explicitly keeps unlit glass from multiplying the
    // reflection away. Reuse the same material, index and render pass.
    if(attribute && stage.own?.night?.flash) {
      crown.geometry.computeVertexNormals()
      const P=attribute('position','vec3'), N=attribute('normal','vec3').normalize()
      const light=stage.own.night.flash(P,N)
      crown.material.vertexColors=false
      crown.material.colorNode=attribute('color','vec3').add(light.mul(.173))
    }
    const light=crown.geometry.attributes.color
    // Score positions are seconds, measured at the crown. A rising wash
    // precedes each major cue. Resting colours are also the replay reset.
    const moon=[.10,.50,1], aurora=[.06,.76,1], lilac=[.54,.19,1]
    const blush=[1,.072,.29], roseGold=[1,.395,.292], honey=[1,.6,.193]
    const cues=[
      [0,moon,roseGold],[2.5,moon,roseGold],[4.83,aurora,lilac],
      [5.98,honey,champagne],[8.49,blush,aurora],[10.78,lilac,moon],
      [14.5,lilac,moon],[17.32,aurora,blush],[19.4,moon,aurora],
      [22.1,moon,lilac],[24.3,honey,champagne],[27,honey,champagne],
      [29,aurora,lilac],[32,blush,moon],[33.93,lilac,aurora],
      [35.64,honey,champagne],[39,honey,champagne],[42,moon,roseGold]]
    let last
    scoreTower=seconds=>{
      const t=seconds>0 && seconds<42 ? seconds : 0
      if(last===t || (last>0 && t>0 && Math.abs(t-last)<(phone?.05:.033)))return
      last=t
      for(const [h,i,p] of lamps) {
        const up=clamp((h-46)/282)
        const s=t+1.36*(1-up)*Math.min(1,(42-t)/2)
        let q=1
        while(q<cues.length-1 && cues[q][0]<s) q++
        const [when,base,tip]=cues[q-1], [end,b,tone]=cues[q]
        let f=clamp((s-when)/(end-when))
        f=f*f*(3-2*f)
        const u=clamp((up-.4)*2.36)
        // Comet of reflected light crests on the fan and the finale.
        const streak=t<=0 ? 0 : Math.min(Math.abs(s-5.98),Math.abs(s-24.3),Math.abs(s-35.64))
        const w=(t<=0?0:Math.exp(-streak*streak*16))*.91
        for(let channel=0;channel<3;channel++) {
          const lo=base[channel]*(1-u)+tip[channel]*u
          const hi=b[channel]*(1-u)+tone[channel]*u
          const v=p*1.38*(lo+(hi-lo)*f+w*champagne[channel])
          for(let j=0;j<N;j++)light.array[3*(i+j)+channel]=v*shade[j]
        }
      }
      light.needsUpdate=true
    }
    scoreTower(0)
  }

  // Use the visible wall strips, not bounding boxes. The city builder stores
  // stepped walls in columns with a shared perimeter coordinate, encoded in
  // decimetres. Skip gaps, roof triangles, signed offsets without a matching
  // neighbour and slanted eaves. This keeps lights attached in the aerial view.
  const g=houses?.[0]?.geometry
  if (g?.attributes?.wall && stage.buildings) {
    const p=g.attributes.position.array, w=g.attributes.wall.array, marks=g.attributes.mark.array
    const n=p.length/3, buildings=new Map()
    for (const b of stage.buildings) {
      const [x,z]=b.mid
      if (x<-1410 || x>780 || z>460 || z<-1520 || b.style>=8) continue
      // The opening camera looks north. Include southern faces and the
      // blocks behind the tower as well as the skyline seen from the water.
      const core=x>-840 && x<210 && z>-690 && z<360
      const limit=core?(phone?46:36):(phone?72:54)
      if (b.top-b.ground>=limit || (z<-722 && b.top>=13.5 && (b.name || b.top-b.ground>22))) buildings.set(b.seed,b)
    }
    const strip = new Map()
    for (let i=0; i<n-2; i++) {
      if (w[i*4+2]<104 || marks[i*4+3]>=128) continue
      const x=p[i*3],y=p[i*3+1],z=p[i*3+2]
      if (p[i*3+3]!==x || p[i*3+5]!==z || p[i*3+4]<=y) continue
      if (i>0 && p[i*3-3]===x && p[i*3-1]===z && p[i*3-2]<y) continue
      const b=buildings.get(w[i*4+3])
      if (!b) continue
      let j=i+1
      while (j<n && p[j*3]===x && p[j*3+2]===z && p[j*3+1]>p[(j-1)*3+1]) j++
      const k=2*j-i-1
      if (k>=n || w[j*4+3]!==b.seed || w[j*4]<=w[i*4] || Math.abs(p[j*3+1]-y)>.01 || marks[j*4+3]>=128) continue
      const x2=p[j*3],z2=p[j*3+2],height=p[(j-1)*3+1],len=Math.hypot(x2-x,z2-z)
      if (p[3*k]!==x2 || p[3*k+2]!==z2 || Math.abs(height-p[3*k+1])>.02 ||
          Math.abs((w[j*4]-w[i*4])*.1-len)>.18 || len<(phone?8:5) || height-y<4.5) continue
      const id = [b.seed,x,z,x2,z2].join('/')
      if (!strip.has(id) || strip.get(id).top < height)
        strip.set(id,{b,x,y,z,x2,z2,len,top:height})
    }

    const warmWhite=[1,.82,.62], gold=[1,.56,.17], pearl=[.8,.87,1]
    for (const {b,x,y,z,x2,z2,len,top} of strip.values()) {
      const h=b.top-b.ground, seed=b.seed, [bx,bz]=b.mid
      const quay = h<56 && bz<-722
      const dx=(x2-x)/len, dz=(z2-z)/len
      const sign = ((x-bx)*dz-(z-bz)*dx)>0?1:-1
      const nx=dz*sign,nz=-dx*sign
      const at=(u,v,d=.13)=>[x+dx*u+nx*d,v,z+dz*u+nz*d]
      const panel=(u,u2,v,v2,col,k,topK=k,off=.13)=>
        quad(at(u,v,off),at(u2,v,off),at(u2,v2,off),at(u,v2,off),col,k,topK)
      const prime = b.name==='Commercial Bay'
      const coastal = b.name==='Ferry Building'||b.name==='Park Hyatt'||b.name==='Hilton Auckland'
      const office = prime || (b.style===4 || b.style===3) && !quay
      const tint = hash(seed)
      const hue = prime ? warmWhite : coastal ? gold : b.name==='ANZ Centre' ? azure :
          b.name==='Vero Centre' ? ice : tint<.31?pearl:tint<.62?ice:champagne
      // Fixtures on measured parapets and terrace soffits. Vary spacing and
      // colour by building, with a luminous cooler edge on the taller offices.
      if (top>b.top-4 && len>8 && (quay || h>75 || tint<.36)) {
        const lamps=Math.max(1,Math.floor(len/(quay?8.5:12)))
        for(let j=0;j<lamps;j++){
          const k=hash(x*4+z+j*7.7), u=(j+.23)*len/lamps
          if(k<(quay?.12:.26))continue
          glint(at(u,top-.46,.36),hue,1.65+2.31*k,.51+.33*k,k>.86?.88:.35)
        }
      }
      if (prime && (top>155 || (top>85 && z<-650 && z>-716))) {
        // The Commercial Bay tower has three lit blades on the harbour face.
        if (len>13 && nz<-.5) {
          const width=.65, u0=dx>0 ? 0 : len-width
          panel(u0,u0+width,y+.3,top-.2,warmWhite,.55,2.5,.28)
          panel(len-width-u0,len-u0,y+.3,top-.2,warmWhite,.55,2.5,.28)
        }
        if (top>156) panel(0,len,top-1.1,top-.18,warmWhite,1.02,1.93,.26)
      } else if (top>b.top-5 && len>8 && (h>113||coastal||tint<.26)) {
        panel(.18,len-.18,top-(quay?.66:1.12),top-.1,hue,.28,1.14,.22)
        if (h>100 && len>12 && nz<-.3 && tint<.68) {
          const u=hash(x*13+z)*(len-7)
          panel(u,u+6.4,top-4.2,top-2,hue,1.05,1.79,.24)
        }
      }
      if (quay) {
        if (top-y<6.5 || y>b.ground+1.6 || len<9) continue
        const docks = Math.floor(len/5)
        for (let j=0;j<docks;j++) {
          const u=(j+.5)*len/docks
          const c=hash(j+seed+z)>.28?champagne:peach
          const brightness=.39+.75*hash(x+j*7.2)
          if (coastal || brightness>.42)
            panel(u-1.85,u+1.85,y+.55,y+3.7,c,.066,brightness)
          if (j%2===0) {
            panel(u-1.93,u-1.25,y+3.64,y+4.13,c,1.85,3.5,.31)
            glint(at(u-1.59,y+3.88,.43),c,4.4,.78,brightness>.94?.86:.56)
          }
        }
        continue
      }
      if (top-y<16 || len<(phone?12:7)) continue
      // Ground-floor shops throw warm light out along the street. Keep
      // entrances and groups of dark bays between them.
      if (y<b.ground+1 && len>12 && tint<.69) {
        const count=Math.floor(len/5.4)
        for(let j=0;j<count;j++){
          const k=hash(seed+z+19*j)
          if (k<.32) continue
          const u=(j+.5)*len/count
          panel(u-2,u+2,y+.5,y+3.44,champagne,.052,.21+.64*k,.19)
          if (k>.62) glint(at(u+1.64,y+3.43,.31),champagne,2.94,.51,.38)
        }
      }
      const height=[2.8,4.4,3.5,3.7,3.9,3.1,5.4,4.3][b.style] || 3.8
      const step = height*(.94+.14*((seed*.7548)%1))
      const foot=b.ground
      const frontFace = Math.abs(nz)>.64
      // Populate only selected rooms. They share ceiling height and tint
      // across adjacent strips of one office floor, unlike per-pixel glitter.
      for (let f=Math.ceil((y-foot)/step);foot+(f+1)*step<top-1;f++) {
        const v=foot+f*step, occupancy=hash(seed*5+f*.407)
        if (occupancy>(office?.54:.21)*(phone?.73:1)) continue
        const k=hash(f*341+seed)
        const color=office ? (k<.36?ice:k<.85?silver:champagne) : (k<.33?pearl:champagne)
        const intensity=(.16+.65*k)*(frontFace?1:.68)
        const panes=Math.max(1,Math.round(len/(office?4.6:3.8)))
        for (let a=0;a<panes;a++) {
          const rnd=hash(x+z*5+a*41+f)
          if (rnd>(office?.67:.28)) continue
          const u=len*a/panes, m=(.4+rnd*1.1)*intensity
          panel(u+.32,u+len/panes-.32,v+step*.35,v+step*.855,color,m*.17,m*1.52)
          // Choose a tiny fraction of the lit rooms for direct reflections
          // in the glass. Fix them to the room in all cameras.
          if (m>.28 && hash(15*x+14*z+f*9+a*.61)>(phone?.952:.938)) {
            glint(at(u+.63,v+step*.79,.21),color,m*3.3,.48,.52)
          }
        }
      }
    }
  }
  const bridge=landmarks?.bridge
  let track
  if (bridge) {
    // Obtain the 49 deck cross-sections directly from the model.
    const { position,kind } = bridge.geometry.attributes, road=new Map()
    for (let j=0; j<position.count; j++) {
      if (kind.array[j*2]!==4 || position.array[j*3+2]<17) continue
      const x=position.array[j*3], y=position.array[j*3+1]
      road.set(x,Math.max(y,road.get(x)??0))
    }
    const deck=[...road].sort((a,b)=>a[0]-b[0])
    if (deck.length>2) {
      const {x,y,z}=bridge.position, c=Math.cos(bridge.rotation.y),s=Math.sin(bridge.rotation.y)
      track=(f,side,height=0)=>{
        const slot=clamp(f)*(deck.length-1), i=Math.min(Math.floor(slot),deck.length-2),k=slot-i
        const u=deck[i][0]*(1-k)+deck[i+1][0]*k,v=deck[i][1]*(1-k)+deck[i+1][1]*k
        return [x+u*c+side*s,y+v+height,z-u*s+side*c]
      }
      for(let j=1;j<deck.length-1;j++) for(const side of [-16.9,16.9]) {
        const f=j/(deck.length-1), a=.00027
        if(!phone || j%2===0)glint(track(f,side,5.24),champagne,3.1,.98,j%7===0?.76:.34)
        quad(track(f-a,side),track(f+a,side),track(f+a,side,4.65),track(f-a,side,4.65),silver,.04)
        quad(track(f-a*2.6,side,4.65),track(f+a*2.6,side,4.65),track(f+a*2.6,side,5.6),track(f-a*2.6,side,5.6),champagne,1.36,2.45)
      }
    }
  }
  function add(name, xyz, rgb, list) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(xyz),3))
    geo.setAttribute('color',new T.BufferAttribute(new Float32Array(rgb),3))
    geo.setIndex(list)
    const mat=new T.MeshBasicNodeMaterial({vertexColors:true,side:2})
    mat.fog=false
    const mesh=new T.Mesh(geo,mat)
    mesh.name=name
    stage.scene.add(mesh)
    return mesh
  }
  if (pos.length) add('Auckland • office floors, observation deck and waterfront lighting',pos,colors,indices)
  // Traffic advances in metres per second along the measured curved deck.
  // One small dynamic buffer. No independent clock, animation or timers.
  let step=()=>{}
  if (track && !phone) {
    pos.length=colors.length=indices.length=0
    const runs=[]
    for (let i=0;i<28;i++) {
      const d=i%2?1:-1
      runs.push([hash(i*17+3),d*(.018+hash(i*9)*.005),d*11])
      const dark=[0,0,0]
      quad(dark,dark,dark,dark,d>0?rose:silver,.77,2.62)
    }
    const traffic=add('Harbour Bridge • moving lights',pos,colors,indices)
    const a=traffic.geometry.attributes.position
    let last=-Infinity
    step=t=>{
      if (!Number.isFinite(t) || Math.abs(t-last)<.032) return
      last=t
      runs.forEach(([f,s,side],j)=>{
        const raw=f+t*s, u=.004+.992*(raw-Math.floor(raw))
        a.array.set(track(u-.0013,side,.15),12*j)
        a.array.set(track(u+.0013,side,.15),12*j+3)
        a.array.set(track(u+.0013,side,1.02),12*j+6)
        a.array.set(track(u-.0013,side,1.02),12*j+9)
      })
      a.needsUpdate=true
    }
    step(0)
    traffic.geometry.computeBoundingSphere()
    traffic.geometry.boundingSphere.radius+=200
  }
  const update=(t,showTimeSeconds=-1)=>{step(t);scoreTower(showTimeSeconds)}
  illuminatedStages.set(stage,update)
  return update
}

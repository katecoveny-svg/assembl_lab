// Fabricate the steelwork and furnishings in metres. Batch by finish, keeping
// separate normals at the ends of an extrusion and along the rolled edges.
export function workshop(T) {
  const batches = new Map()
  const white = new T.Color()
  function batch(material) {
    if (!batches.has(material)) batches.set(material, { p:[],n:[],uv:[],c:[],i:[] })
    return batches.get(material)
  }
  function vertex(b,p,n,u,v,tint=white,light=1) {
    b.p.push(...p)
    b.n.push(...n)
    b.uv.push(u,v)
    b.c.push(tint.r*light,tint.g*light,tint.b*light)
    return b.p.length/3-1
  }
  // Rounded stock. Textures follow the long axis even on vertical boards.
  function box(material,x,y,z,w,h,d,r=0,tint=white,offset=0) {
    const b=batch(material), size=[w,h,d], centre=[x,y,z]
    const grain=size.indexOf(Math.max(...size))
    r=Math.min(r,Math.min(...size)*.49)
    const points=r ? 4 : 2
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const a=(axis+1)%3, q=(axis+2)%3
      for(let j=0;j<points;j++)for(let i=0;i<points;i++){
        const p=[0,0,0],n=[0,0,0]
        n[axis]=sign
        p[axis]=sign*(size[axis]/2-r)
        p[a]=(i<points*.5?-1:1)*(size[a]/2-r)
        p[q]=(j<points*.5?-1:1)*(size[q]/2-r)
        if(r) {
          n[a]=i===0?-1:i===3?1:0
          n[q]=j===0?-1:j===3?1:0
        }
        const l=Math.hypot(...n)
        for(let k=0;k<3;k++){
          n[k]/=l
          p[k]+=n[k]*r+centre[k]
        }
        const id=vertex(b,p,n,p[grain]*.56+offset*.19,p[grain===a?q:a]*.83+offset,tint)
        if(i&&j){
          const bl=id-points-1, br=id-points, tl=id-1
          if(sign>0)b.i.push(bl,br,id,bl,id,tl)
          else b.i.push(bl,id,br,bl,tl,id)
        }
      }
    }
  }
  function finish(parent,name) {
    for (const [material,b] of batches) {
      const g=new T.BufferGeometry()
      for (const [key,values,components] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['color',b.c,3]])
        g.setAttribute(key,new T.Float32BufferAttribute(values,components))
      g.setIndex(b.i)
      const mesh=new T.Mesh(g,material)
      mesh.name=name+' · '+material.name
      mesh.castShadow=!material.isMeshBasicMaterial
      mesh.receiveShadow=mesh.castShadow
      parent.add(mesh)
    }
    batches.clear()
  }
  return {batch,vertex,box,finish}
}

// A single closed, cambered aluminium profile instanced at the actual pitch.
// Axis of rotation runs parallel to the long beams. The narrow gap between
// adjacent blades allows them to turn independently of the frame.
function section(T,span,pitch){
  const flat=pitch*.49
  const outline=[[-flat,-.001],[-flat+.004,-.007],[-.028,-.013],[.041,-.012],
    [flat-.01,-.006],[flat,-.006],[flat,.001],[flat-.007,.004],
    [.036,.014],[.008,.016],[-.044,.013],[-flat+.012,.007],[-flat+.007,.012],[-flat,.012]]
  const points=outline.map(([z,y])=>new T.Vector2(-z,y))
  const shape=new T.Shape(points)
  shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth:span,bevelEnabled:false})
  g.translate(0,0,-span*.5)
  g.rotateY(Math.PI/2)
  return g
}

export const finishes={Bronze:0x836a51,Chalk:0xede9db,Carbon:0x353c40}

// Reusable in a garden scene. No renderer, DOM, texture requests or own lights.
// Stand on the deck at y=0, centred on x=z=0. Front is +Z.
export function makeRoof(T,config) {
  const group=new T.Group()
  group.name='Louvred canopy'
  const w=+config.width,d=+config.depth
  const x=(w-.13)*.5,z=(d-.13)*.5
  const {box,finish}=workshop(T)
  const powder=new T.MeshStandardMaterial({name:'Satin powder coat',color:finishes[config.finish]??finishes.Bronze,roughness:.35,metalness:.42})
  const reveal=new T.MeshStandardMaterial({name:'Seals and channels',color:0x282421,roughness:.54,metalness:.25})
  const cap=new T.MeshStandardMaterial({name:'Fasteners',color:0x979184,roughness:.3,metalness:.73})
  const bulb=new T.MeshBasicMaterial({name:'Light diffuser',color:new T.Color(4.3,2.2,.68)})
  const count=Math.ceil((d-.26)/.19),pitch=(d-.26)/count
  const blades=new T.InstancedMesh(section(T,w-.324,pitch),powder,count)
  blades.name='Tilting blades'
  blades.castShadow=blades.receiveShadow=true
  group.add(blades)
  const transform=new T.Matrix4()
  function tilt(degrees) {
    transform.makeRotationX(T.MathUtils.degToRad(degrees))
    for(let i=0;i<count;i++){
      transform.setPosition(0,2.491,-d/2+.13+(i+.5)*pitch)
      blades.setMatrixAt(i,transform)
    }
    blades.instanceMatrix.needsUpdate=true
    blades.computeBoundingSphere()
  }
  tilt(config.angle)
  const motor=new T.Group(), lights=new T.Group(),handle=new T.Group()
  for (const side of [-1,1]){
    const dx=x*side,dz=z*side
    for (const end of [-1,1]){
      const p=z*end
      box(powder,dx,1.195,p,.13,2.375,.13,.005)
      // Split cover plates enclose the fixings at the foot of each post.
      box(reveal,dx,.009,p,.147,.018,.147,.002)
      box(powder,dx,.031,p,.144,.035,.144,.002)
      box(reveal,dx,2.378,p,.129,.005,.129)
      box(powder,dx,2.604,p,.128,.008,.128,.002)
      for (const y of [2.415,2.56])box(cap,dx+side*.0655,y,p,.004,.011,.011,.001)
    }
    // Mating fascias, a narrow cap, continuous side gutters and pivot rails.
    box(powder,0,2.49,dz,w-.26,.22,.13,.003)
    box(powder,dx,2.49,0,.13,.22,d,.003)
    box(powder,0,2.605,dz,w-.263,.009,.129,.002)
    box(powder,dx,2.605,0,.129,.009,d-.263,.002)
    box(reveal,dx+side*.065,2.576,0,.0015,.003,d-.014)
    box(reveal,0,2.576,dz+side*.065,w-.264,.003,.0015)
    box(powder,dx-side*.096,2.397,0,.065,.018,d-.26,.003)
    box(powder,dx-side*.122,2.415,0,.01,.047,d-.26,.003)
    box(reveal,dx-side*.076,2.491,0,.026,.073,d-.26,.005)
    for(let i=0;i<count;i++){
      box(cap,dx-side*.092,2.491,-d/2+.13+(i+.5)*pitch,.022,.014,.016,.002)
    }
  }
  finish(group,'Canopy')
  box(powder,-x+.096,2.349,-z+.245,.095,.075,.45,.014)
  box(reveal,-x+.146,2.352,-z+.245,.004,.032,.29)
  finish(motor,'Motor housing')
  box(reveal,-x+.087,2.09,-z,.022,.69,.022,.003)
  box(powder,-x+.128,1.75,-z,.098,.021,.022,.003)
  box(reveal,-x+.169,1.697,-z,.024,.12,.028,.004)
  finish(handle,'Manual winder')
  for(const end of [-1,1]){
    box(reveal,0,2.37,end*z,w-.268,.026,.098,.003)
    box(bulb,0,2.353,end*z,w-.29,.014,.096,.001)
    box(bulb,0,2.36,end*(z+.049),w-.29,.019,.005)
  }
  finish(lights,'LED channels')
  group.add(motor,handle,lights)
  let lastAngle=config.angle
  function adjust(next){
    if(next.angle!==lastAngle){tilt(next.angle);lastAngle=next.angle}
    powder.color.setHex(finishes[next.finish]??finishes.Bronze)
    motor.visible=!!next.motor
    handle.visible=!motor.visible
    lights.visible=!!next.light
  }
  adjust(config)
  group.userData.adjust=adjust
  return group
}

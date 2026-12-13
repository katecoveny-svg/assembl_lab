import * as T from 'three'

// Lemon, Kuutti Siitonen / Poly Haven, CC0: https://polyhaven.com/a/lemon
// Original 4,012 triangles; diffuse, normal and packed AO/roughness maps
// resized and embedded. No request to a third-party service at runtime.
let pending,loaded,glazeMap,footMap
export function loadFruit() {
  return pending ??= import('three/addons/loaders/GLTFLoader.js')
    .then(({GLTFLoader})=>new GLTFLoader().loadAsync(new URL('../assets/summer/lemon.glb', import.meta.url).href))
    .then(({scene}) => loaded=scene.getObjectByName('lemon'))
    .catch(e => { pending = undefined; throw e })
}

function ironGlaze() {
  if(glazeMap)return glazeMap
  const n = 512, pixels = new Uint8Array(n*n*4)
  let seed = 440133
  const rand = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296
  for(let j=0;j<n*n;j++){
    const x=j%n, y=j>>9, r=Math.hypot(x-256,y-256)
    const ring=Math.cos(r*.48+Math.cos(.1*r))+Math.cos(r*.24)
    const a=211+1.7*ring+6*(rand()-.5)+3*Math.sin(.058*x+.027*y)
    const fleck=rand()<.005 ? .12+rand()*.57 : 1
    pixels.set([a*fleck, (a-7)*fleck, (a-19)*fleck, 255],4*j)
  }
  const tex=new T.DataTexture(pixels,n,n)
  tex.colorSpace=T.SRGBColorSpace
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipMapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return glazeMap=tex
}

function dish() {
  // Foot ring, turned underside, iron slip at the rolled lip, shallow well.
  const section=[[0,4],[50,4],[53,3],[54,0],[60,0],[61,4],[88,6],[104,8],[116,11],
    [127,16],[135,22],[142,30],[144,33],[144,34.5],[143,35.6],[141,36],[139,35],[137,32],
    [132,26],[126,21],[116,16],[104,13],[92,12]]
  for(let r=87;r>=0;r-=3)section.push([r,12])
  const geo=new T.LatheGeometry(section.map(([r,h])=>new T.Vector2(r/1000,h/1000)),96)
  const {position:p,uv}=geo.attributes, colors=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z), a=Math.atan2(z,x)
    const k=i%section.length
    const ripple=(Math.cos(3*a)*.0014 + Math.sin(5*a+.6)*.0005 + Math.cos(8*a)*.00032)
    p.setY(i,p.getY(i)+ripple*Math.max(0,(r-.092)/.05))
    uv.setXY(i,.5+x*3.38,.5+z*3.38)
    if(k>=13 && k<=15)colors.set([.39,.252,.16],3*i)
    else colors.set([1,1,1],3*i)
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const map=ironGlaze()
  const mat=new T.MeshPhysicalMaterial({map,bumpMap:map,bumpScale:.00015,
    roughness:.42,clearcoat:.18,clearcoatRoughness:.32,vertexColors:true})
  const plate=new T.Mesh(geo,mat)
  // Soft contact of the lower profile with the countertop.
  const footprint=new T.CircleGeometry(.153,64)
  const ao=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++){
    const d=Math.hypot(i%64-31.5,(i>>6)-31.5)
    ao.set([24,18,8,150*Math.exp(-((d/20)**4))],4*i)
  }
  const shade=footMap??=new T.DataTexture(ao,64,64,T.RGBAFormat)
  shade.needsUpdate=true
  shade.magFilter=T.LinearFilter
  const shadow=new T.Mesh(footprint,new T.MeshBasicMaterial({
    map:shade,transparent:true,depthWrite:false,toneMapped:false
  }))
  shadow.rotation.x=-Math.PI/2
  shadow.position.y=.0004
  plate.add(shadow)
  plate.castShadow=plate.receiveShadow=true
  return plate
}

function contact(plate, fruits) {
  // Contact occlusion on the actual curved receiver; the scene sun still
  // casts moving directional shadows independently. No coplanar decal.
  const {position:p,color:c}=plate.geometry.attributes
  for(let i=0;i<p.count;i++){
    if(p.getY(i)<.011)continue
    let ao=1
    for(const {x,z} of fruits){
      const d2=(x-p.getX(i))**2+(z-p.getZ(i))**2
      ao *= 1-.46*Math.exp(-d2/.00056)-.54*Math.exp(-d2/.00213)
    }
    c.setXYZ(i,c.getX(i)*ao,c.getY(i)*ao,c.getZ(i)*ao)
  }
  c.needsUpdate=true
}

export function summerFood(root,x,y,z) {
  const setting=new T.Group(), plate=dish()
  setting.name='Summer · citrus on iron-speckled stoneware'
  setting.position.set(x,y,z)
  setting.add(plate)
  root.add(setting)
  if(typeof document==='undefined')return
  function arrange(source){
    if(!setting.parent)return
    const contacts=[]
    // All three fruit rest on their measured lowest vertex. Opposite
    // stem directions, varying proportions and colour, shared GPU maps.
    const poses=[
      [-.051, .022,  .60, 1.50, .31, 1.08, .99,0xfff3ca],
      [ .036, .044, -.53,-1.44,1.57, .91, .97,0xffedd0],
      [ .010,-.055, 2.30,-1.47,2.12,1.04,1.12,0xe8ffbc]
    ]
    for(const [cx,cz,yaw,tilt,roll,s,l,tint] of poses){
      const f=new T.Mesh(source.geometry.clone(),source.material.clone())
      f.material.color.setHex(tint)
      f.material.roughness=1
      f.rotation.set(0,yaw,tilt,'YZX')
      f.rotateY(roll)
      f.scale.set(s,l,s)
      f.position.set(cx,0,cz)
      f.updateMatrix()
      const pos=f.geometry.attributes.position, v=new T.Vector3(), low=new T.Vector3(0,Infinity,0)
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(f.matrix)
        if(v.y<low.y)low.copy(v)
      }
      f.position.y=.01185-low.y
      // Occlusion from the plate darkens the underside of the rind, even
      // with the low resolution sun shadow used on phones.
      const rgb=new Float32Array(pos.count*3)
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(f.matrix)
        const ao=1-.88*Math.exp(-(v.y-low.y)/.017)
        rgb.set([ao,ao,ao],3*i)
      }
      f.geometry.setAttribute('color',new T.BufferAttribute(rgb,3))
      f.material.vertexColors=true
      contacts.push(low)
      f.castShadow=f.receiveShadow=true
      setting.add(f)
    }
    contact(plate,contacts)
    return setting
  }
  if(loaded)return arrange(loaded)
  return loadFruit().then(arrange).catch(e=>{console.warn('Summer citrus unavailable; keeping the stoneware.',e)})
}

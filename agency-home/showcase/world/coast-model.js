// Three.js scene in metres. The two exposures supply baked radiance in a fixed
// reference lens. They never follow the animated camera or fill the viewport.
import * as T from '/pavilion/vendor/three.webgpu.min.js'
import {makeWater} from './coast-water3d.js'
import {makePlanting} from './coast-planting.js'
import {makeShore} from './coast-shore.js'
import {makeFittings} from './coast-fittings.js'

const F=1185, H=1.52, W=1672, V=941
const at=(u,v,d)=>new T.Vector3((u-836)*d/F,H+(449-v)*d/F,-d)
const floor=(u,v,y=0)=>at(u,v,(H-y)*F/(v-449))
const {vec2,vec3,texture,mix,positionWorld,normalWorld,cameraPosition,uniform,
  normalize,dot,abs,max,pow,smoothstep,attribute,float}=T.TSL

function build(ctx){
  const {scene,day,dusk,light}=ctx
  const origin=floor(650,566)
  const frame=new T.Matrix4().makeRotationY(-.717365656).setPosition(origin)
  const groups=new Map()
  function add(g,name,{tint=0xffffff,roughness=.8,metalness=0,projection=1}={}){
    if(!g.attributes.normal)g.computeVertexNormals()
    if(!groups.has(name))groups.set(name,{parts:[],tint:new T.Color(tint),roughness,metalness,projection})
    groups.get(name).parts.push(g)
  }
  function block(x,y,z,w,h,d,name,tint,projection=1,roughness=.8){
    const g=new T.BoxGeometry(w,h,d).translate(x,y,z).applyMatrix4(frame)
    add(g,name,{tint,projection,roughness})
  }
  // Cantilever, dark folded fascia, soffit and small recessed shadow joints.
  block(6.16,3.227,-5.1,19.64,.248,13.90,'cedar',0x72472d)
  block(6.16,3.245,1.853,19.67,.289,.041,'fascia',0x242122,.989,.36)
  block(6.16,3.401,1.846,19.68,.016,.074,'drip',0x1a1b1c,.42,.24)
  block(6.16,3.094,1.81,19.66,.018,.078,'reveal',0x211b16,.64)
  for(let i=-3.5;i<16;i+=.164)block(i,3.101,.69,.004,.006,2.14,'soffit',0x452716,.74)
  block(1.02,1.55,-.248,2.04,3.1,.496,'board cast',0xab9480)
  block(2.35,1.55,-.49,.62,3.1,.32,'return',0x524236)
  block(13.03,1.55,-.55,5.76,3.1,.40,'cladding',0x392821)
  for(let x=10.18;x<15.85;x+=.135)block(x,1.55,-.339,.119,3.097,.025,'battens',0x432d22,.98)
  block(8,1.53,-10.05,16,3.18,.21,'back',0x55412c)
  block(15.88,1.53,-5.23,.18,3.16,9.7,'side',0x36231b)
  // Courtyard glazing is set behind the lounge. Its reflections belong
  // to the glazing, not the moving chairs and dining table in front.
  block(.075,1.54,-5.2,.15,3.12,9.7,'courtyard',0x564a31)
  for(let x=1;x<=15;x+=1.25)block(x,1.55,-9.918,.034,3.1,.07,'joinery',0x291f17,.91)
  block(7.94,-.087,-5.12,15.98,.173,9.73,'oak floor',0x68503d)
  for(const x of [2.67,3.83,5.39,5.465,9.54,10.16]){
    block(x,1.54,-.358,.048,3.08,.126,'steel',0x161514,.74,.29)
    block(x-.024,1.54,-.297,.009,3.08,.012,'edge',0x65513e,.83,.32)
  }
  for(const y of [.022,3.048])block(6.425,y,-.346,7.6,y<1?.041:.096,.207,'track',0x251f19,.86,.24)
  for(const [x,w] of [[4.028,2.67],[9.848,.57]])block(x,1.535,-.35,w,3,.012,'glass',0x353831,.994,.11)
  block(5.327,1.06,-.244,.018,.69,.033,'steel',0x151413)
  for(const y of [.73,1.39])block(5.353,y,-.265,.066,.025,.082,'steel',0x151413)
  // Coping follows the pool survey independently of the house grid.
  const loc=(u,v,y)=>floor(u,v,y).applyMatrix4(frame.clone().invert())
  function slab(a,b,back,lower,name,tint){
    const points=[]
    for(const [x,z] of [a,b,[b[0],back],[a[0],back]]){
      for(const y of [0,lower])points.push(x,y,z)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setIndex([0,2,4,0,4,6, 0,1,3,0,3,2, 2,3,5,2,5,4, 4,5,7,4,7,6, 6,7,1,6,1,0])
    add(g.toNonIndexed().applyMatrix4(frame),name,{tint,roughness:.47})
  }
  const p=loc(404,608,-.105),q=loc(2390,876,-.105)
  const edge=x=>p.z+(x-p.x)*(q.z-p.z)/(q.x-p.x)
  slab([.025,edge(.025)+.08],[15.94,edge(15.94)+.08],-.33,-.4,'terrace',0x8e796c)
  const a=loc(135,614,-.105),b=loc(1440,1035,-.105)
  const rim=x=>a.z+(x-a.x)*(b.z-a.z)/(b.x-a.x)
  const lip=new T.BoxGeometry(14,.52,.31)
  lip.rotateY(-Math.atan((b.z-a.z)/(b.x-a.x))).translate(7.4,-.26,rim(7.4)+.065)
  add(lip.applyMatrix4(frame),'coping',{tint:0x615448})
  const fittings=makeFittings({...ctx,add})
  // Interleave finish properties per vertex. The room, loose furniture and
  // joinery share a single opaque draw and one transparent draw for glass.
  function batch(glass){
    const parts=Array.from(groups).filter(([key])=>(key==='glass')===glass)
    let nv=0,ni=0
    for(const [,m] of parts)for(const g of m.parts){
      nv+=g.attributes.position.count
      ni+=g.index?.count||g.attributes.position.count
    }
    const pos=new Float32Array(nv*3),normal=new Float32Array(nv*3)
    const surface=new Float32Array(nv*4),finish=new Float32Array(nv*3)
    const index=nv>65535?new Uint32Array(ni):new Uint16Array(ni)
    let n=0,j=0
    for(const [key,m] of parts)for(const g of m.parts){
      const count=g.attributes.position.count,ix=g.index?.array
      pos.set(g.attributes.position.array,n*3)
      normal.set(g.attributes.normal.array,n*3)
      for(let i=n;i<n+count;i++){
        m.tint.toArray(surface,4*i)
        surface[4*i+3]=m.projection
        finish[3*i]=m.roughness
        finish[3*i+1]=m.metalness
        finish[3*i+2]=['back','courtyard','side','joinery','cedar','oak floor'].includes(key)?1:0
      }
      if(ix)for(let i=0;i<ix.length;i++)index[j++]=n+ix[i]
      else for(let i=0;i<count;i++)index[j++]=n+i
      n+=count
    }
    const geo=new T.BufferGeometry()
    for(const [key,arr,k] of [['position',pos,3],['normal',normal,3],['finish',finish,3],['albedo',surface,4]])
      geo.setAttribute(key,new T.BufferAttribute(arr,k))
    geo.setIndex(new T.BufferAttribute(index,1))
    const mat=new T.MeshBasicNodeMaterial({side:glass?T.FrontSide:T.DoubleSide,transparent:glass,depthWrite:!glass})
    const base=attribute('albedo','vec4'),surfaceType=attribute('finish','vec3')
    const scale=float(F).div(positionWorld.z.negate())
    const st=vec2(positionWorld.x.mul(scale).add(836).div(W),positionWorld.y.sub(H).mul(scale).add(492).div(V))
    // The moving view uncovers a narrow strip behind each door jamb.
    // Continue the adjacent timber into those strips, keeping shadow lines
    // on the actual metal frames rather than painting them on the back wall.
    const px=st.x.mul(W),py=float(1).sub(st.y).mul(V)
    const extend=(u,v,r)=>max(0,float(r).sub(abs(px.sub(u)))).mul(2)
      .mul(smoothstep(v-5,v+3,py)).mul(float(1).sub(smoothstep(632,641,py)))
    const offset=extend(1020,301,11).sub(extend(1469,253,10)).mul(surfaceType.z)
    const uv=vec2(px.add(offset).max(380).div(W),st.y)
    const baked=mix(texture(day,uv).rgb,texture(dusk,uv).rgb,light)
    const source=base.w.mul(float(1).sub(smoothstep(.996,1.014,st.x))).mul(smoothstep(-.012,.003,st.y))
    const eye=normalize(cameraPosition.sub(positionWorld))
    const nDotL=max(0,dot(normalWorld,normalize(vec3(-.79,.52,.32))))
    const sheen=pow(max(0,dot(normalWorld,normalize(eye.add(normalize(vec3(-.79,.52,.32)))))),float(96).sub(surfaceType.x.mul(77)))
    const glancing=pow(float(1).sub(abs(dot(normalWorld,eye))).saturate(),4)
    const fill=base.rgb.mul(nDotL.mul(.71).add(.36)).mul(mix(vec3(1,.97,.9),vec3(.28,.29,.34),light))
    const illumination=mix(fill,baked.mul(nDotL.mul(.055).add(.979)),source)
    const gloss=sheen.mul(float(1).sub(surfaceType.x)).mul(surfaceType.y.add(.11))
    mat.colorNode=illumination.add(vec3(1,.81,.6).mul(gloss).mul(float(1).sub(light.mul(.79))))
      .add(vec3(.63,.74,.89).mul(glancing).mul(glass?.12:.004))
    if(glass)mat.opacityNode=glancing.mul(.27).add(.73)
    const mesh=new T.Mesh(geo,mat)
    mesh.name=glass?'Sliding glass':'Pavilion, terrace and furniture'
    scene.add(mesh)
  }
  batch(false);batch(true)
  // A telescoping pair of panels runs on two tracks behind the fixed pane.
  // Fresnel reflection is evaluated from the observer ray as the glass moves.
  const panels=new T.Group()
  panels.name='Stacking sliders'
  panels.applyMatrix4(frame)
  const paneWidth=2.059
  const metal=new T.MeshStandardMaterial({color:0x2f2720,metalness:.57,roughness:.28})
  const glazing=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
  const gaze=normalize(cameraPosition.sub(positionWorld))
  const reflected=T.TSL.reflect(gaze.negate(),normalWorld)
  const grazing=pow(float(1).sub(abs(dot(normalWorld,gaze))).saturate(),5)
  const reflection=vec2(reflected.z.mul(.15).add(.176),reflected.y.mul(.53).add(.458)).clamp(vec2(.02,.24),vec2(.365,.93))
  glazing.colorNode=mix(texture(day,reflection).rgb,texture(dusk,reflection).rgb,light).mul(vec3(.68,.81,.84))
  glazing.opacityNode=float(.15).add(grazing.mul(.58))
  const rail=new T.BoxGeometry(.038,3.002,.052)
  const sill=new T.BoxGeometry(paneWidth,.036,.052)
  const grip=new T.BoxGeometry(.025,.55,.052)
  const pane=new T.PlaneGeometry(paneWidth-.038,2.966)
  for(let i=0;i<2;i++){
    const panel=new T.Group()
    const insert=(g,x,y,z=0,m=metal)=>{
      const piece=new T.Mesh(g,m)
      piece.position.set(x,y,z)
      panel.add(piece)
    }
    insert(pane,0,1.543,0,glazing)
    for(const side of [-1,1]){
      insert(rail,side*(paneWidth-.038)/2,1.543)
      insert(sill,0,1.543+side*1.483)
    }
    if(i===1)insert(grip,paneWidth/2-.075,1.18,.053)
    panels.add(panel)
  }
  scene.add(panels)
  return {update(seconds,t,camera,slide){
    fittings.update(seconds,t,camera)
    panels.visible=slide>.0001
    panels.children.forEach((panel,i)=>panel.position.set(5.44-paneWidth*.5+(i+1)*2.045*slide,0,-.448-i*.084))
  }}
}

export async function createModel(canvas,forceWebGL=false){
  const renderer=new T.WebGPURenderer({canvas,antialias:true,forceWebGL:forceWebGL||!navigator.gpu})
  const loader=new T.TextureLoader()
  const exposure=async name=>{
    const map=await loader.loadAsync('/showcase/stills/coast-'+name+'-wide.webp')
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return map
  }
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(43,1,.075,2400)
  const light=uniform(0)
  await renderer.init()
  const [day,dusk]=await Promise.all([exposure('day'),exposure('dusk')]).catch(e=>{renderer.dispose();throw e})
  const gpu=!!renderer.backend.isWebGPUBackend
  const gl=gpu?null:renderer.backend.getContext()
  const debug=gl?.getExtension('WEBGL_debug_renderer_info')
  const info=gpu?renderer.backend.device.adapterInfo:null
  const chip=gpu?[info?.architecture,info?.description].join(' '):(debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  const software=!!info?.isFallbackAdapter||/swiftshader|llvmpipe|software/i.test(chip)
  const low=software||matchMedia('(pointer:coarse)').matches||innerWidth<780||(navigator.deviceMemory||8)<=4
  const ctx={T,scene,day,dusk,low,at,floor,light}
  const skyLight=new T.HemisphereLight(),sun=new T.DirectionalLight()
  sun.position.set(-9,6,4)
  scene.add(skyLight,sun)
  const fittings=build(ctx),shore=makeShore(ctx),garden=makePlanting(ctx),pool=makeWater(ctx)
  const ray=new T.Raycaster()
  const night=[0x9eb6e2,0x806f69,0xffa468].map(x=>new T.Color(x))
  let aspect=1,crop=V
  function resize(w,h){
    const ratio=Math.min(devicePixelRatio||1,low?1.65:1.8,Math.sqrt((software?950000:low?1350000:2600000)/(w*h)))
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
    aspect=w/h
    crop=Math.min(W/aspect,V+Math.max(0,1-aspect)*365)
    camera.fov=2*Math.atan(V/(2*F))*180/Math.PI
  }
  function render(s,t,move,zoom,tilt=0,slide=0){
    light.value=t
    skyLight.color.set(0xdcecff).lerp(night[0],t)
    skyLight.groundColor.set(0xb79d87).lerp(night[1],t)
    skyLight.intensity=1.55-.99*t
    sun.color.set(0xffebc4).lerp(night[2],t)
    sun.intensity=2.15-1.90*t
    const narrow=aspect<.88
    const x=move*(narrow?1.16:.92),y=H+tilt*.24+zoom*.105
    camera.position.set(x,y,-zoom*1.68)
    camera.lookAt(narrow?move*3.1+zoom*1.95:move*.36+zoom*1.43,H+tilt*.87,-12.8)
    const h=crop*(1-zoom*.045)
    camera.setViewOffset(W,V,(W-h*aspect)/2,21.5+(V-h)/2,h*aspect,h)
    fittings.update(s,t,camera,slide)
    for(const part of [pool,shore,garden])part.update(s,t,camera,renderer)
    renderer.render(scene,camera)
  }
  const local=new T.Matrix4().makeRotationY(-.717365656).setPosition(floor(650,566)).invert()
  const doorPlane=new T.Plane(new T.Vector3(0,0,1),.35)
  function tap(nx,ny){
    ray.setFromCamera(new T.Vector2(nx*2-1,1-ny*2),camera)
    const p=ray.ray.clone().applyMatrix4(local).intersectPlane(doorPlane,new T.Vector3())
    if(p&&p.x>2.62&&p.x<10.23&&p.y>0&&p.y<3.08)return 'door'
    const hit=ray.intersectObject(pool.mesh,false)[0]
    if(hit)pool.ripple(hit.point)
  }
  function dispose(){
    scene.traverse(o=>{
      o.geometry?.dispose()
      if(o.material){o.material.map?.dispose();o.material.dispose()}
    })
    day.dispose();dusk.dispose();renderer.dispose()
  }
  return {render,resize,tap,dispose,ready:garden.ready,software,backend:gpu?'WebGPU':'WebGL 2',camera,renderer,scene}
}

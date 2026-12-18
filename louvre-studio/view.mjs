import {radiance,daylight} from '/showrooms/grounds/daylight.mjs?v=sun4'
import {desert as coast} from '/agency-home/showcase/world/palm-desert.js?v=bay5'
import {oasis} from '/agency-home/showcase/world/palm-oasis.js?v=bay5'
import * as T from '/assets/vendor/three/three.module.min.js'
import { makeRoof, workshop } from './canopy.mjs?v=deck1'

const { PI, sin, cos, min, max, abs, hypot }=Math
const tau=2*PI, radians=PI/180
const vec=(...v)=>new T.Vector3(...v), tone=c=>new T.Color(c)
const clamp=(v,a,b)=>max(a,min(b,v))

// A tiny studio sky for the powder coat. Broad cool fill above, warm floor
// below and two long luminous panels for grazing-edge reflections.
function probe(){
  const data=new Uint8Array(128*64*4)
  for(let j=0;j<64;j++)for(let i=0;i<128;i++){
    const p=(i+128*j)*4, y=(j+.5)/64
    const panel=y>.48&&y<.92&&(i>38&&i<55||i>90&&i<96)
    const light=panel?244:y<.48?49:88+60*y
    data[p]=light*(y<.48?1.2:.91)
    data[p+1]=light
    data[p+2]=min(255,light*(y<.48?.68:1.12))
    data[p+3]=255
  }
  const env=new T.DataTexture(data,128,64)
  env.mapping=T.EquirectangularReflectionMapping
  env.minFilter=env.magFilter=T.LinearFilter
  env.needsUpdate=true
  return env
}

function palette(renderer,redraw){
  const textures=[],loader=new T.TextureLoader()
  const standard=(name,color,roughness,extra={})=>new T.MeshStandardMaterial({name,color,roughness,vertexColors:true,...extra})
  function surface(material,file,bump){
    const texture=loader.load('/agency-home/pavilion/assets/'+file+'.webp', t=>{
      t.colorSpace=T.SRGBColorSpace
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy())
      material.map=t
      if(bump){material.bumpMap=t;material.bumpScale=bump}
      material.needsUpdate=true
      redraw()
    })
    textures.push(texture)
    return material
  }
  const mat={
    timber:surface(standard('Oiled cedar',0xeee0d1,.59),'cedar',.004),
    chalk:surface(standard('Travertine',0xffffff,.78),'concrete_wall_006',.002),
    frame:standard('Powder coated steel',0x604c38,.45,{metalness:.39}),
    cane:standard('Cane weave',0x99734c,.68),
    cloth:surface(standard('Canvas',0xe6e2d7,.86),'rough_linen',.003),
    clay:standard('Stoneware',0xffffff,.31),
    herb:standard('Foliage',0xffffff,.76,{side:T.DoubleSide}),
    floor:standard('Ground',0xb1aca3,.94,{vertexColors:false,emissive:0x7f7972}),
    gap:standard('End grain',0x503620,.85)
  }
  // Ground the ceramics on the tabletop even where the roof cuts direct sun.
  const cupCentre=new T.Vector2()
  mat.timber.userData.cupCentre=cupCentre
  mat.timber.onBeforeCompile=shader=>{
    shader.uniforms.cupCentre={value:cupCentre}
    shader.vertexShader='varying vec3 timberPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntimberPoint=position;')
    shader.fragmentShader='uniform vec2 cupCentre; varying vec3 timberPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(abs(timberPoint.y-.7595)<.001){
        vec2 q=timberPoint.xz;
        float plate=smoothstep(.054,.15,length(q-vec2(-.185,.016)));
        float vase=smoothstep(.037,.094,length(q-vec2(.148,-.047)));
        float bud=smoothstep(.023,.073,length(q-vec2(.31,.048)));
        float cups=smoothstep(.023,.084,min(length(q-cupCentre),length(q+cupCentre)));
        diffuseColor.rgb*=.39+.61*min(cups,min(plate,min(vase,bud)));
      }
    `)
  }
  return {mat,dispose(){for(const m of Object.values(mat))m.dispose();for(const t of textures)t.dispose()}}
}

function terrace(w,d,mat,stock){
  const group=new T.Group(),{batch,vertex,box,finish}=workshop(T)
  let seed=982671
  const rand=(a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const radial=(p,a,r,h)=>vec(p.x+cos(a)*r,p.y+h,p.z+sin(a)*r)
  const up=vec(0,1,0),right=vec(1,0,0)
  const white=tone(0xffffff),ash=tone(0xd9bea2)
  const width=w+.68,depth=d+.68
  // Contact light loss is baked into one deck-sized mask so that small
  // anchors and chair feet remain grounded as the solar shadow moves.
  const occlusion=document.createElement('canvas')
  occlusion.width=512
  occlusion.height=clamp(Math.floor(512*depth/width),256,768)
  const ctx=occlusion.getContext('2d')
  ctx.setTransform(occlusion.width/width,0,0,occlusion.height/depth,occlusion.width/2,occlusion.height/2)
  let localShadows
  function contact(x,z,r,s=r,density=.5){
    if(localShadows){localShadows.push([x,z,r,s,density]);return}
    ctx.save();ctx.translate(x,z);ctx.scale(r,s)
    const gradient=ctx.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0,'rgba(18,11,6,'+density+')')
    gradient.addColorStop(.36,'rgba(18,11,6,'+density*.46+')')
    gradient.addColorStop(1,'rgba(18,11,6,0)')
    ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  // Size changes move the plants and rows of seats as rigid assemblies.
  // Keep their buffers until the seat count or actual planting changes.
  function place(key,x,z,build){
    let part=stock.get(key)
    if(!part){
      part={object:new T.Group(),contacts:[]}
      localShadows=part.contacts
      build()
      finish(part.object,key)
      localShadows=null
      stock.set(key,part)
    }
    part.object.position.set(x,0,z)
    group.add(part.object)
    for(const [dx,dz,r,s,density] of part.contacts)contact(x+dx,z+dz,r,s,density)
  }
  function pipe(material,a,b,r,s=r,tint=white,n=8){
    const v=b.clone().sub(a),h=v.length()
    if(h<.0001)return
    const u=v.normalize()
    const x=vec().crossVectors(u,abs(u.y)>.98?right:up).normalize()
    const z=vec().crossVectors(u,x)
    const cells=batch(material)
    for(let j=0;j<=n;j++){
      const th=tau*j/n, norm=x.clone().multiplyScalar(cos(th)).addScaledVector(z,sin(th))
      const p=a.clone().addScaledVector(norm,r),q=b.clone().addScaledVector(norm,s)
      const i=vertex(cells,p.toArray(),norm.toArray(),0,j/n,tint)
      vertex(cells,q.toArray(),norm.toArray(),h*.65,j/n,tint)
      if(j)cells.i.push(i-2,i,i+1,i-2,i+1,i-1)
    }
  }
  // Cross-sections are ordered from bottom centre up the external
  // wall, over the rim and down the inside of each vessel.
  function lathe(material,p,rows,tint,n=28){
    const cells=batch(material)
    // Blend tangents across the belly, but keep abrupt turns at the foot
    // and lip. Use unit tangents so short rim segments carry equal weight.
    const profile=rows.slice(1).map(([r,y],i)=>new T.Vector2(y-rows[i][1],rows[i][0]-r).normalize())
    function blend(a,b){
      return !b||a.dot(b)<.35?a:a.clone().add(b).normalize()
    }
    for(let k=1;k<rows.length;k++){
      const [r,y]=rows[k-1],[s,h]=rows[k]
      const lo=blend(profile[k-1],profile[k-2]),hi=blend(profile[k-1],profile[k])
      for(let i=0;i<=n;i++){
        const a=tau*i/n,c=cos(a),v=sin(a)
        const id=vertex(cells,[p.x+r*c,p.y+y,p.z+r*v],[c*lo.x,lo.y,v*lo.x],i/n,y,tint)
        vertex(cells,[p.x+s*c,p.y+h,p.z+s*v],[c*hi.x,hi.y,v*hi.x],i/n,h,tint)
        if(i)cells.i.push(id-2,id-1,id+1,id-2,id+1,id)
      }
    }
  }
  // Timber platform. Vary board cut and tint, with a separate nosing
  // and a recessed base to avoid coplanar edges on the top view.
  const rows=Math.round(depth/.136),pitch=depth/rows
  box(mat.gap,0,-.119,0,width-.034,.15,depth-.034,.004)
  for(let i=0;i<rows;i++){
    const offset=rand(0,10),col=tone(0xcac2ac).multiplyScalar(rand(.78,1.04))
    box(mat.timber,0,-.023,pitch*(i+.5)-depth/2,width,.046,pitch-.004,.0022,col,offset)
  }
  for(const sign of [-1,1]){
    box(mat.timber,0,-.112,sign*(depth-.019)*.5,width-.048,.115,.029,.002,ash,rand())
    box(mat.timber,sign*(width-.019)*.5,-.112,0,.029,.115,depth,.002,ash,rand())
    for(const side of [-1,1]){
      const x=side*(w-.13)*.5,z=sign*(d-.13)*.5
      contact(x,z,.34,.34,.45);contact(x,z,.15,.15,.81)
    }
  }
  contact(0,0,width*.65,depth*.7,.16)
  // Flush stone mowing strip and a full-depth riser around the deck.
  box(mat.gap,0,-.178,0,width-.012,.066,depth-.012,.002)
  const limestone=tone(0xc4b79e)
  for(const sign of [-1,1]){
    const pieces=Math.ceil((width+.84)/.79),run=(width+.84)/pieces
    for(let i=0;i<pieces;i++)box(mat.chalk,(i+.5-pieces/2)*run,-.2,sign*(depth+.42)/2,run-.006,.056,.414,.004,limestone,i*.37)
    const ends=Math.ceil(depth/.76),joint=depth/ends
    for(let j=0;j<ends;j++)box(mat.chalk,sign*(width+.42)/2,-.2,(j+.5-ends/2)*joint,.414,.056,joint-.006,.004,limestone,j*.32)
  }
  // A pair of trestles and an eased, slatted teak dining table.
  const length=clamp(w*.59,1.03,2.36),span=clamp(d*.29,.68,.89)
  mat.timber.userData.cupCentre.set(length>1.64?length*.31:5,span*.24)
  const oak=tone(0xebddc9)
  const count=w>=3.4?3:w>=2.55?2:1
  const tableZ=0
  contact(0,tableZ,length*.88,span*1.25,.36)
  for(let i=0;i<6;i++){
    box(mat.timber,0,.732,tableZ+(i-2.5)*span/6,length,.055,span/6-.0035,.006,oak.clone().multiplyScalar(.96+.055*sin(7.9*i)),rand())
  }
  for(const side of [-1,1]){
    const x=side*length*.345
    box(mat.timber,x,.668,tableZ,.085,.073,span*.91,.007,ash)
    for (const sign of [-1,1]){
      pipe(mat.timber,vec(x,0,tableZ+sign*span*.39),vec(x,.667,tableZ+sign*span*.27),.032,.051,ash,10)
      contact(x,tableZ+sign*span*.39,.141,.115,.83)
    }
  }
  box(mat.timber,0,.453,tableZ,length*.721,.074,.061,.006,ash)
  function chair(x,z,face){
    const pt=(u,y,v)=>vec(x+u,y,z+face*v)
    contact(x,z,.524,.46,.43)
    box(mat.frame,x,.399,z,.46,.044,.411,.019)
    // Crown the linen, pull the sides into a seam and ease each corner.
    const soft=batch(mat.cloth),phase=rand(0,tau),steps=36
    function ring(i,y,radius){
      const a=i*tau/steps,u=cos(a),v=sin(a)
      const m=radius/Math.pow(u**6+v**6,1/6)
      return vec(x+.228*u*m,y,z+.217*v*m)
    }
    const profile=[[.002,.421],[.89,.421],[.97,.428],[1,.447],[.996,.456],[1,.466],[.975,.477],[.83,.488],[.52,.491],[.003,.49]]
    for(let j=0;j<profile.length;j++){
      const [radius,y]=profile[j]
      for(let i=0;i<=steps;i++){
        const q=ring(i,y,radius),a=i*tau/steps
        q.y+=.0023*sin(12*a+phase)*radius**5
        const side=ring(i+.05,y,radius).sub(ring(i-.05,y,radius))
        const [r1,y1]=profile[max(j-1,0)],[r2,y2]=profile[min(j+1,profile.length-1)]
        const N=ring(i,y2,r2).sub(ring(i,y1,r1)).cross(side).normalize()
        const k=vertex(soft,q.toArray(),N.toArray(),q.x*2+phase,q.z*2,white,j===4?.71:1)
        if(i&&j)soft.i.push(k-steps-2,k-1,k,k-steps-2,k,k-steps-1)
      }
    }
    for(let i=0;i<steps;i++)pipe(mat.cloth,ring(i,.456,1),ring(i+1,.456,1),.0025,.0025,tone(0xcab698),5)
    for (const u of [-1,1])for (const v of [-1,1]){
      const a=pt(u*.207,.005,v*.195), b=pt(u*.185,.405,v*.155)
      pipe(mat.frame,a,b,.013,.018)
      contact(a.x,a.z,.097,.093,.85)
    }
    // Bent cane rails with a fan of upright cords.
    function arc(t,h){
      return pt(.234*cos(t),h+.022*sin(t),.062+(.117+h*.058)*sin(t))
    }
    for(let j=0;j<=24;j++){
      const t=PI*j/24
      if(j)for(const h of [.498,.792]){
        const a=arc(t-PI/24,h),b=arc(t,h)
        pipe(mat.timber,a,b,.018,.018,oak,8)
      }
      const weave=tone(j%3?0xe8d6bb:0xd6b58a)
      for(let k=0;k<4;k++){
        const cord=f=>arc(t+.019*sin(PI*f)*(j%2?1:-1),.505+.285*f)
        pipe(mat.cane,cord(k/4),cord((k+1)/4),.0038,.0038,weave,5)
      }
      if(j)for(const h of [.53,.759]){
        pipe(mat.cane,arc(t-PI/24,h),arc(t,h),.0028,.0028,weave,5)
      }
      if(j%12===0)pipe(mat.timber,pt(.192*cos(t),.395,.127*sin(t)+.065),arc(t,.797),.015,.017,ash)
    }
  }
  // Hand-thrown stoneware, two nested side plates and a small stem vase.
  const glaze=tone(0x55716c), porcelain=tone(0xe8e3d4)
  for(let i=0;i<2;i++){
    const p=vec(-.185+.006*i,.76+.012*i,.016)
    lathe(mat.clay,p,[[.061,0],[.068,.002],[.091,.009],[.119,.023],[.118,.026],[.111,.025],[.085,.015],[.06,.009],[0,.009]],i?porcelain:glaze,48)
  }
  for(const [x,z,scale,tint] of [[.148,-.047,1,glaze],[.31,.048,.73,porcelain]]){
    const p=vec(x,.76,z)
    lathe(mat.clay,p,[[0,0],[.045,0],[.055,.008],[.071,.047],[.072,.092],[.063,.132],[.034,.163],[.027,.182],[.026,.207],[.028,.211],[.024,.214],[.021,.212],[.021,.17],[0,.15]].map(([a,b])=>[a*scale,b*scale]),tint,40)
    if(scale===1)for(let k=0;k<5;k++){
      const a=k*2.4,start=vec(x,.96,z),end=radial(start,a,rand(.09,.18),rand(.12,.32))
      pipe(mat.herb,start,end,.002,.0007,tone(0x514b27),5)
      for(let j=0;j<9;j++){
        const tip=start.clone().lerp(end,.18+j*.096)
        leaf(tip,a+(j%2?1:-1)*rand(.75,1.57),rand(.031,.068),.033,.014,.026,tone(j%3?0x48634b:0x829572),5)
      }
    }
  }
  // A turned cup with a hollow lip and a curved handle on the long table.
  if(length>1.64)for(const side of [-1,1]){
    const p=vec(side*length*.31,.76,side*span*.24)
    lathe(mat.clay,p,[[0,0],[.028,0],[.032,.004],[.044,.074],[.044,.079],[.041,.081],[.039,.078],[.028,.012],[0,.011]],porcelain,36)
    const point=a=>vec(p.x+side*(.037+.025*sin(a)),p.y+.044+.026*cos(a),p.z)
    for(let i=0;i<14;i++)pipe(mat.clay,point(PI*i/14),point(PI*(i+1)/14),.004,.004,porcelain)
  }
  const greens=[0x465125,0x4b5834,0x546641,0x858750,0x333d29,0x727d47,0x888c68].map(tone)
  function leaf(p,a,r,h,width,drop,colour,n=4){
    const leaves=batch(mat.herb)
    const roll=rand(-.61,.61), ca=cos(a),sa=sin(a)
    for(let k=0;k<=n;k++){
      const t=k/n
      const y=p.y+h*t-drop*t*t,breadth=width*(.055+.945*Math.pow(sin(PI*t),.68))
      const centre=radial(p,a,t*r,0)
      const slope=(2*drop*t-h)/r,l=hypot(slope,1)
      for(let j=-1;j<=1;j++){
        const s=j*breadth
        const N=vec(ca*slope/l+(roll+j*.29)*sa,1/l,sa*slope/l-(roll+j*.29)*ca).normalize()
        const i=vertex(leaves,[centre.x-sa*s,y+roll*s+abs(s)*.29,centre.z+ca*s],N.toArray(),0,0,colour,.38+t*.82)
        if(k&&j>-1)leaves.i.push(i-4,i-1,i,i-4,i,i-3)
      }
    }
  }
  function planter(x,z,r,h,colour,tree){
    const p=vec(x,0,z)
    contact(x,z,r*2.34,r*2.4,.7);contact(x,z,r*1.36,r*1.36,.85)
    lathe(mat.chalk,p,[[r*.55,0],[r*.64,.015],[r*.89,h*.31],[r,h*.91],[r*.99,h],[r*.938,h],[r*.926,h*.89],[r*.91,h*.84]],colour,32)
    lathe(mat.clay,p,[[r*.932,h*.87],[0,h*.88]],tone(0x413325))
    const base=vec(x,h*.86,z)
    for(let i=0;i<(tree?34:77);i++){
      const a=i*2.39996,t=i/(tree?34:77),s=tree?.54:1
      const origin=radial(base,a,r*.44*(1-t),0)
      leaf(origin,a,r*(1.94-1.5*t)*rand(.67,1)*s,r*(2.27+1.33*t)*rand(.8,1)*s,r*rand(.048,.102),r*(2.75-2.41*t)*s,greens[i%greens.length],7)
    }
    if(!tree)return
    // A lightly pruned olive. Every twig and leaf follows its own parent,
    // so the canopy stays dimensional at grazing angles and from above.
    const stem=tone(0x715c48)
    let prev=base
    const forks=[]
    for(let i=0;i<4;i++){
      const next=radial(base,.93*i,.034,i*.14+.231)
      pipe(mat.timber,prev,next,.036-i*.004,.032-i*.004,stem,9)
      forks.push(next)
      prev=next
    }
    for(let i=0;i<8;i++){
      const a=i*2.39996
      const origin=forks[1+i%3]
      const fork=radial(prev,a,rand(.13,.39),rand(.06,.47)-.096*(i%2))
      const elbow=origin.clone().lerp(fork,rand(.34,.63))
      elbow.add(vec(.035*cos(a),-.061,.041*sin(a)))
      pipe(mat.timber,origin,elbow,.018,.011,stem,6)
      pipe(mat.timber,elbow,fork,.012,.008,stem,6)
      for(let j=0;j<6;j++){
        const tip=radial(fork,a+rand(-1.31,1.31),rand(.08,.255),rand(.121,.355))
        pipe(mat.timber,fork,tip,.006,.0028,stem,5)
        for(let k=0;k<6;k++){
          const th=a+k*2.39996+rand(-.5,.5)
          const start=fork.clone().lerp(tip,.1+.15*k)
          const end=radial(start,th,rand(.055,.171),rand(.031,.127))
          pipe(mat.timber,start,end,.0018,.0008,stem,3)
          for(let q=0;q<9;q++){
            const node=start.clone().lerp(end,q/8)
            leaf(node,th+rand(-1.48,1.48),rand(.04,.102),rand(.001,.092),rand(.009,.017),rand(.006,.045),greens[Math.floor(rand(0,7))],2)
          }
        }
      }
    }
  }
  finish(group,'Terrace')
  for(const side of [-1,1]){
    place('Dining chairs '+side+' × '+count,0,tableZ+side*(span*.5+.185),()=>{
      for(let i=0;i<count;i++)chair((i-(count-1)*.5)*.664,0,side)
    })
  }
  const p=.5*w-.034
  seed=913534
  place('Olive and flax',-p,-d*.15,()=>{
    planter(0,0,.29,.478,tone(0xe3cbad).multiplyScalar(3.65),true)
    planter(0,.537,.209,.331,tone(0xe47e5d).multiplyScalar(2.54),false)
  })
  seed=134873
  if(w>=2.6)place('Corner planter',p,-d*.30,()=>{
    planter(0,0,.245,.42,tone(0xd6c1a6).multiplyScalar(3.42),false)
  })
  const tex=new T.CanvasTexture(occlusion)
  const plane=new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({name:'Contact shade',map:tex,transparent:true,depthWrite:false}))
  plane.rotation.x=-PI/2
  plane.position.y=.001
  group.add(plane)
  // A feathered contact under the platform meets the studio backdrop.
  const base=document.createElement('canvas')
  base.width=base.height=256
  const b=base.getContext('2d')
  b.fillStyle='#1d140d'
  for(const offset of [0,4,11,18,22,24,26,29,30,31]){
    b.globalAlpha=offset>24?.22:.056
    b.filter='blur(7px)'
    b.fillRect(64-offset,64-offset,128+2*offset,128+2*offset)
  }
  const shadow=new T.Mesh(new T.PlaneGeometry(width*1.4,depth*1.4),
    new T.MeshBasicMaterial({name:'Deck contact',map:new T.CanvasTexture(base),transparent:true,depthWrite:false}))
  shadow.position.y=-.169
  shadow.rotation.x=-PI/2
  group.add(shadow)
  return group
}

// Camera distance is solved from the eight corners in projection space. The
// whole roof and deck stay readable at either limit of the size controls.
export async function createView(canvas,initial){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.075,125)
  let sky=probe()
  scene.environment=sky
  scene.background=tone(0xf6efe5)
  renderer.localClippingEnabled=true
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.01
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const low=matchMedia('(pointer:coarse)').matches||innerWidth<680
  const sun=new T.DirectionalLight(0xffdfb6,3.16)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(low?1280:2048)
  sun.shadow.bias=-.00016
  sun.shadow.normalBias=.009
  const hemi=new T.HemisphereLight(0xe4f1fb,0xeaccab,.79)
  const led=[new T.PointLight(0xffb574,0,4),new T.PointLight(0xffb574,0,4)]
  const bounce=new T.DirectionalLight(0xcbd6e4,.87)
  bounce.position.set(7,1.8,1)
  scene.add(sun,sun.target,hemi,bounce,...led)
  let dead=false,frame=0,dirty=true
  const shadeField=daylight({T,low:true})
  let bakeTimer
  function bake(){
    if(dead)return
    const x=values.width/2,z=values.depth/2
    shadeField.bake([base,roof],[],{x:0,z:0,x0:-x,x1:x,z0:-z,z1:z})
    schedule()
  }
  const paletteSet=palette(renderer,()=>schedule(false)),{mat}=paletteSet
  const landscape=new T.Group(),plants=new T.Group(),loader=new T.TextureLoader()
  landscape.position.y=plants.position.y=-.147
  const clip=new T.Plane(vec(0,0,-1),4)
  const tex=file=>{
    const map=loader.load('/agency-home/pavilion/assets/'+file,()=>schedule())
    map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
    return map
  }
  const site=coast({T,group:landscape,low:true,tex,sun,reduced:false,deck:true})
  const garden=oasis({T,group:plants,low:true,tex,sun,deck:true})
  // Hide foreground planting beyond the viewing side of the terrace when orbiting.
  plants.traverse(o=>{if(o.material){o.material.clippingPlanes=[clip];o.castShadow=!o.material.transparent}})
  scene.add(landscape,plants)
  const keep=new Set(Object.values(mat)),stock=new Map()
  function remove(group){
    if(!group)return
    group.removeFromParent()
    const done=new Set()
    group.traverse(obj=>{
      obj.geometry?.dispose()
      if(obj.isInstancedMesh)obj.dispose()
      const material=obj.material
      if(material&&!done.has(material)&&!keep.has(material)){
        material.map?.dispose()
        material.dispose();done.add(material)
      }
    })
  }
  let roof,base,values={},width=1,height=1,yaw=.575,elevation=.27,zoom=1,above=false,seated=false
  function aim(){
    camera.fov=seated?65:34
    camera.far=1900
    if(seated){
      camera.position.set(0,1.17,0).add(vec(sin(yaw),0,cos(yaw)).multiplyScalar(min(values.depth*.5+.12,1.92)))
      camera.lookAt(0,1.17-.47+elevation,0)
      camera.updateProjectionMatrix()
      clip.constant=100
      return
    }
    clip.normal.set(-sin(yaw),0,-cos(yaw))
    clip.constant=above?100:4.1
    const target=vec(0,1.2,0),alt=above?PI/2-.0001:elevation
    const side=above?yaw-.575:yaw
    const back=vec(sin(side)*cos(alt),sin(alt),cos(side)*cos(alt))
    const horizontal=vec(cos(side),0,-sin(side))
    const vertical=vec().crossVectors(back,horizontal)
    const slope=Math.tan(camera.fov*radians/2)
    const xSlope=slope*camera.aspect*.913
    const ySlope=slope*clamp(1-(height>500?152:126)/height,.48,.907)
    let left=0,right=0,top=0,bottom=0
    for(const y of [-.196,2.61])for(const i of [-1,1])for(const j of [-1,1]){
      const edge=y<0?.34:0
      const p=vec(i*(values.width*.5+edge),y,j*(values.depth*.5+edge)).sub(target)
      const a=p.dot(horizontal)/xSlope,b=p.dot(vertical)/ySlope,c=p.dot(back)
      left=max(left,c-a);right=max(right,c+a)
      bottom=max(bottom,c-b);top=max(top,c+b)
    }
    const fit=max(left+right,top+bottom)/2
    target.addScaledVector(horizontal,(right-left)*xSlope/2)
    target.addScaledVector(vertical,(top-bottom)*ySlope/2)
    camera.position.copy(target).addScaledVector(back,fit/zoom)
    camera.lookAt(target)

    camera.updateProjectionMatrix()
  }
  // A quiet, on-demand renderer for the configurator. Only the seated
  // experience needs continuous water and wind. Pause behind other tabs.
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let clock=0,last=0,wake=0,inView=true,evening=0
  function render(){
    if(dead)return
    frame=0
    clearTimeout(wake)
    const now=performance.now()
    const moving=seated&&inView&&!document.hidden&&!motion.matches
    if(moving&&last)clock+=min(.12,(now-last)*.001)
    last=moving?now:0
    garden.update(clock,evening);site.update(clock,evening)
    renderer.shadowMap.needsUpdate=dirty
    dirty=false
    aim()
    renderer.render(scene,camera)
    if(moving)wake=setTimeout(()=>schedule(),low?48:33)
  }
  function schedule(shadows=false){
    if(dead)return
    dirty=dirty||shadows
    if(!frame)frame=requestAnimationFrame(render)
  }
  function resize(){
    if(dead)return
    width=max(1,canvas.clientWidth);height=max(1,canvas.clientHeight)
    const ratio=min(max(1.3,devicePixelRatio||1),low?2.25:2,Math.sqrt((low?1100000:2300000)/(width*height)))
    renderer.setDrawingBufferSize(width,height,ratio)
    camera.aspect=width/height
    schedule()
  }
  function update(next){
    if(dead)return
    const rebuild=next.width!==values.width||next.depth!==values.depth
    if(rebuild){
      for(const part of stock.values())part.object.removeFromParent()
      remove(roof);remove(base)
      roof=makeRoof(T,next)
      base=terrace(next.width,next.depth,mat,stock)
      for(const [key,part] of stock)if(!part.object.parent){
        remove(part.object)
        stock.delete(key)
      }
      scene.add(base,roof)
      const size=max(6.8,hypot(+next.width+.68,+next.depth+.68)*.55+.38)
      Object.assign(sun.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:.5,far:29})
      sun.shadow.camera.updateProjectionMatrix()
    }else roof.userData.adjust(next)
    const t=next.sun*radians,h=cos(t)
    sun.position.set(-.6*h,sin(t),-.8*h).multiplyScalar(14)
    const dusk=clamp((48-next.sun)/33,0,1)
    evening=dusk*.65
    sun.color.setHex(0xffecd3).lerp(tone(0xff995c),dusk)
    sun.intensity=4.12-3.02*dusk
    bounce.intensity=.58-.44*dusk
    hemi.intensity=1.18-.8*dusk
    scene.environmentIntensity=.85-.62*dusk
    led.forEach((item,i)=>{
      item.position.set(0,2.23,(i-.5)*(next.depth-.33))
      item.intensity=next.light?2.9+5.9*dusk:0
    })
    const shade=rebuild||['sun','motor','angle','light'].some(id=>next[id]!==values[id])
    const geometryChanged=rebuild||values.angle!==next.angle
    values={...next}
    if(geometryChanged){
      clearTimeout(bakeTimer)
      // Batch slider events. The live sun shadow follows the blades immediately.
      if(rebuild)bake()
      else bakeTimer=setTimeout(bake,160)
    }
    schedule(shade)
  }
  const contacts=new Map(),controller=new AbortController()
  const bind=(name,fn)=>canvas.addEventListener(name,fn,{signal:controller.signal,passive:false})
  function closer(scale){
    if(seated)return
    zoom=clamp(zoom*scale,.72,2.25)
    schedule()
  }
  bind('pointerdown',e=>{
    if(e.button!==0)return
    contacts.set(e.pointerId,e)
    canvas.setPointerCapture(e.pointerId)
  })
  bind('pointermove',e=>{
    const prev=contacts.get(e.pointerId)
    if(!prev)return
    if(contacts.size===1){
      yaw-=(e.clientX-prev.clientX)*.009
      if(!above)elevation=clamp(elevation+(e.clientY-prev.clientY)*.006,.11,1.49)
      schedule()
    }else{
      const other=Array.from(contacts.values()).find(event=>event.pointerId!==e.pointerId)
      const span=p=>max(1,hypot(other.clientX-p.clientX,other.clientY-p.clientY))
      closer(span(e)/span(prev))
    }
    contacts.set(e.pointerId,e)
  })
  for(const name of ['pointercancel','pointerup','lostpointercapture'])bind(name,e=>contacts.delete(e.pointerId))
  bind('wheel',e=>{
    e.preventDefault()
    closer(Math.exp(-clamp(e.deltaY*(e.deltaMode?.026:.0016),-.24,.24)))
  })
  bind('webglcontextrestored',()=>schedule(true))
  const visible=new IntersectionObserver(entries=>{
    inView=entries[0].isIntersecting
    if(inView)schedule()
  })
  visible.observe(canvas)
  document.addEventListener('visibilitychange',()=>schedule(),{signal:controller.signal})
  motion.addEventListener('change',()=>schedule(),{signal:controller.signal})
  const observer=new ResizeObserver(resize)
  try{
    // Keep the small reflection map until the daylight probe has decoded.
    fetch('/agency-home/pavilion/assets/pavilion-daylight-512.hdr',{signal:controller.signal})
      .then(r=>r.arrayBuffer()).then(data=>{
        if(dead)return
        const hdr=radiance(T,data)
        sky.dispose();scene.environment=sky=hdr
        scene.environmentRotation.y=.7
        schedule()
      }).catch(()=>{})
    update(initial);resize()
    cancelAnimationFrame(frame)
    render()
    observer.observe(canvas)
  }catch(error){dispose();throw error}
  function dispose(){
    if(dead)return
    dead=true;cancelAnimationFrame(frame);clearTimeout(wake);visible.disconnect()
    clearTimeout(bakeTimer);shadeField.dispose();controller.abort();observer.disconnect()
    contacts.clear();stock.clear()
    remove(roof);remove(base)
    remove(landscape);remove(plants);site.dispose();garden.dispose();paletteSet.dispose();sky.dispose()
    sun.shadow.dispose();scene.clear();renderer.dispose()
  }
  return {
    update,
    turn(){yaw+=PI/4;schedule()},
    top(value){above=!!value;seated=false;zoom=1;schedule()},
    seat(value){seated=value;above=false;zoom=1;yaw=value?.095:.575;elevation=.27;schedule()},
    reset(){seated=false;yaw=.575;elevation=.27;zoom=1;above=false;schedule()},
    dispose
  }
}


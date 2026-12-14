import * as T from 'three'
import {poolSurface} from '../../../shared/garden/surface.mjs'
import {passingShower} from '../../../shared/garden/shower.mjs'
import {random} from '../../../shared/garden/random.mjs'

// Garden study only. Keep these dimensions out of the building takeoff.
export function summerPool(s,state,kit,boards){
  const {root,finish,box,sun}=kit
  const z=s.deck+3.56,x=.65
  const pool=poolSurface(new T.PlaneGeometry(6,3.1),{
    x,z,width:3.1,length:6,shape:'Rectangle',depth:1.56,shelf:1.12,lining:s.lining
  })
  pool.rotation.x=-Math.PI/2
  pool.position.set(x,-.349,z)
  root.add(pool)
  const uniforms=pool.material.uniforms
  uniforms.sunward.value.copy(sun.position).normalize()
  uniforms.daylightFactor.value=s.time==='Dusk'?.12:s.time==='Daylight'?1:.69
  const limestone=finish('#dfd6c1'),sand=finish('#cbc2af')
  const rand=random(33)
  for(const side of [-1,1]){
    for(let i=0;i<11;i++)box(x+(i-5)*.61,-.359,z+side*1.73,.606,.118,.36,rand()>.78?sand:limestone)
    for(let i=0;i<5;i++)box(x+side*3.18,-.359,z+(i-2)*.62,.36,.118,.616,rand()>.78?sand:limestone)
  }
  for(let i=-2;i<=2;i++)box(i*.69,-.37,s.deck+1.302,.674,.109,.603,limestone)
  // Keep the sight line across the shallow shelf open. Tall seed heads
  // catch low sun behind it, with smaller flowering stems in front.
  poolBorder(root,x,z,s.bed!=='Clear')
  const wind=s.bed==='Clear'?()=>{}:flowers(root,x-3.78,z-.86)
  const weather=passingShower(s,state,kit,boards,pool.material)
  return time=>{weather(time);wind(time,s.wind,state.rain)}
}

function flowers(root,x,z){
  const rand=random(1597),v=(...a)=>new T.Vector3(...a)
  const data=[],col=[],flex=[],ids=[]
  function point(p,c,h){
    const i=data.length/3
    data.push(...p.toArray());col.push(...c.toArray());flex.push(h)
    return i
  }
  const dark=new T.Color(0x47612e),lime=new T.Color(0x8c9b42),stem=new T.Color(0x685238)
  function ribbon(start,end,bow,across,width,c,rootY,blade=false){
    const n=blade?10:4
    for(let j=0;j<=n;j++){
      const t=j/n,centre=start.clone().lerp(end,t).addScaledVector(bow,t*(1-t)*4)
      const w=width*(blade?Math.pow(1-t,.61):1-.46*t)
      const edge=c.clone().multiplyScalar(.54+.64*t)
      const h=Math.max(0,centre.y-rootY)**1.8
      const i=point(centre.clone().addScaledVector(across,-w),edge,h)
      point(centre.clone().addScaledVector(v(0,1,0),w*.42),edge.clone().multiplyScalar(1.21),h)
      point(centre.clone().addScaledVector(across,w),edge,h)
      if(j)ids.push(i-3,i,i-2,i-2,i,i+1,i-2,i+1,i-1,i-1,i+1,i+2)
    }
  }
  for(let i=0;i<38;i++){
    const a=rand()*6.283
    const origin=i<9?v(x-rand()*.72,-.386,z+rand()*2.88-.44):v(-4.87+rand()*10.7,-.386,z+2.99+rand()*1.34)
    for(let j=0;j<28;j++){
      const angle=a+j*2.4,out=v(Math.cos(angle),0,Math.sin(angle))
      const high=rand(),tip=origin.clone().addScaledVector(out,(.25+.43*(1-high))*(i<9?.6:.96))
      tip.y+=.09+.83*high
      ribbon(origin,tip,v(0,.13+.14*rand(),0),v(-out.z,.13,out.x),.012+.023*rand(),dark.clone().lerp(lime,rand()),origin.y,true)
    }
    if(i%3===0)continue
    for(let j=0;j<4;j++){
      const top=origin.clone().add(v(rand()*.36-.18,.66+rand()*.58,rand()*.44-.22))
      ribbon(origin,top,v(.043,0,0),v(.9,0,.34),.005,stem,origin.y)
      const red=new T.Color().setHSL(.007+.033*rand(),.76,.41+rand()*.13)
      for(let k=0;k<54;k++){
        const angle=k*2.4,tip=top.clone().add(v(Math.sin(angle)*.061,.017+rand()*.084,Math.cos(angle)*.061))
        const side=v(-Math.cos(angle),0,Math.sin(angle))
        ribbon(top,tip,v(0,-.009,0),side,.0018,red,origin.y)
        const h=(tip.y-origin.y)**1.8,gold=new T.Color(0xffb543)
        const p=point(tip.clone().addScaledVector(side,-.0024),gold,h)
        point(tip.clone().addScaledVector(side,.0024),gold,h)
        point(tip.clone().add(v(0,.0046,0)),gold,h)
        ids.push(p,p+1,p+2)
      }
    }
  }
  // Low grass skirt between the formal pool edge and the outer trees.
  // Keep stems low around the inspection camera, on dry land only.
  for(let i=0;i<620;i++){
    const rear=i<245,sign=i%2?1:-1
    const centre=rear?v(rand()*18-9,-.386,z+4.1+rand()*5.8):
      v(.65+sign*(4.43+rand()*4.38),-.386,z+rand()*5.75-.74)
    const height=.22+rand()*.54+.12*Math.cos(centre.x*3.7)
    const tawny=new T.Color(0xe2bd75)
    const shade=dark.clone().lerp(tawny,.13+.5*rand())
    for(let j=0;j<14;j++){
      const a=j*2.4+rand(),r=.14+.35*rand()
      const out=v(Math.cos(a),0,Math.sin(a))
      const tip=centre.clone().addScaledVector(out,r)
      tip.y+=height*(.65+.57*rand())
      const edge=v(-out.z,.11,out.x)
      ribbon(centre,tip,v(0,.083,0),edge,.008+.018*rand(),shade,centre.y)
      if(j===0)ribbon(tip,tip.clone().addScaledVector(out,.086).add(v(0,.12,0)),v(0,.02,0),edge,.012,tawny,centre.y)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,array,n] of [['position',data,3],['color',col,3],['flex',flex,1]])g.setAttribute(name,new T.Float32BufferAttribute(array,n))
  g.setIndex(ids);g.computeVertexNormals()
  const bend={value:0},time={value:0}
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68})
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{bend,botanyTime:time})
    shader.vertexShader='attribute float flex;uniform float bend,botanyTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=dot(position.xz,vec2(.96,.35))+botanyTime*1.91;
      transformed.xz+=flex*bend*vec2(sin(phase)+.23*sin(3.41*phase),.38*cos(.77*phase));
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(!gl_FrontFacing) outgoingLight+=diffuseColor.rgb*.13;
      #include <opaque_fragment>`)
  }
  const mesh=new T.Mesh(g,mat)
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh)
  return (t,wind,rain)=>{
    time.value=t
    bend.value=!t||wind==='Still'?0:(wind==='Gusts'?.061:.027)*(1+.59*rain)
  }
}

// The timber landing meets a band of washed shingle. Place individual
// stones at the lip, grading to a dense, broken carpet of foliage further out.
function poolBorder(root,x,z,planted){
  const rand=random(188)
  const pose=new T.Object3D(),tint=new T.Color()
  const pebble=new T.IcosahedronGeometry(1,0)
  const p=pebble.attributes.position,n=pebble.attributes.normal
  for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i)
    const norm=new T.Vector3().fromBufferAttribute(n,i).lerp(v,.65).normalize()
    n.setXYZ(i,norm.x,norm.y,norm.z)
  }
  const stones=new T.InstancedMesh(pebble,new T.MeshStandardMaterial({roughness:.82}),5400)
  const palette=[0xbfb3a2,0x8b867b,0x827969,0xa79f8f,0x79746e,0x555348,0x56524c]
  let placed=0
  for(let i=0;i<stones.count;i++){
    const side=i%2?1:-1,across=i%4<2
    const t=rand()*2-1,reach=rand()**1.55*(.72+.24*Math.sin(12*t+side))
    const dx=across?t*3.68:side*(3.38+reach),dz=across?side*(1.93+reach):t*2.23
    if(dz<0&&Math.abs(dx)<1.76)continue
    const r=.027+.065*rand()**2
    pose.position.set(x+dx,-.38+.012*rand(),z+dz)
    pose.rotation.set(.25*rand(),6.28*rand(),.32*rand())
    pose.scale.set(r,r*(.29+.25*rand()),r*(.55+.33*rand()))
    pose.updateMatrix()
    stones.setMatrixAt(placed,pose.matrix)
    stones.setColorAt(placed++,tint.set(palette[Math.floor(rand()*palette.length)]).multiplyScalar(.68+rand()*.42))
  }
  stones.count=placed
  stones.receiveShadow=true
  root.add(stones)
  if(!planted)return

  // A single instanced patch. A dark root and sunlit tips give depth even
  // at the limits of the directional shadow map.
  const pos=[],col=[],idx=[]
  for(let b=0;b<68;b++){
    const a=b*2.4,r=Math.sqrt(rand()),h=(1.08-.75*r)*(.42+.58*rand())
    const c=Math.cos(a),s=Math.sin(a),w=.025+rand()*.043
    const start=pos.length/3
    for(let j=0;j<=3;j++){
      const t=j/3,d=r*(.67+.32*t*t),width=w*(1-t**3)
      for(const side of [-1,1]){
        pos.push(d*c-side*width*s,h*(t+.28*Math.sin(t*3.14)),d*s+side*width*c)
        const light=(.12+.87*t)*(.67+.33*rand())
        col.push(light,light,light*.84)
      }
      const k=start+2*j
      if(j)idx.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  const patch=new T.BufferGeometry()
  patch.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  patch.setAttribute('color',new T.Float32BufferAttribute(col,3))
  patch.setIndex(idx);patch.computeVertexNormals()
  const cover=new T.InstancedMesh(patch,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true}),610)
  const olives=[0x929849,0x596438,0x85884b,0x485531,0x78893f,0x88854b]
  for(let i=0;i<cover.count;i++){
    const rear=i<330,side=i%2?1:-1
    const row=i<460?rand()**1.8:rand()
    const t=rand()*2-1
    const dx=rear?t*10:side*(4.06+row*5+.21*Math.sin(t*9))
    const dz=rear?2.71+row*8+.22*Math.sin(t*13):1.7+t*4.12
    const w=.31+row*.97+.29*rand()
    pose.position.set(x+dx,-.396,z+dz)
    pose.rotation.set(0,rand()*6.28,0)
    pose.scale.set(w,(.23+rand()*.34+row*.64)*(.89+.28*Math.sin(dx*2.1+dz)),w*.93)
    pose.updateMatrix()
    cover.setMatrixAt(i,pose.matrix)
    cover.setColorAt(i,tint.set(olives[Math.floor(rand()*olives.length)]))
  }
  cover.receiveShadow=true
  root.add(cover)
}

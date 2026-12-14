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
  const bend={value:0},clock={value:0}
  poolBorder(root,x,z,s.bed!=='Clear',bend,clock)
  const wind=s.bed==='Clear'?()=>{}:flowers(root,x-3.78,z-.86,bend,clock)
  const weather=passingShower(s,state,kit,boards,pool.material)
  return time=>{weather(time);wind(time,s.wind,state.rain)}
}

function flowers(root,x,z,bend,time){
  const rand=random(1597),v=(...a)=>new T.Vector3(...a)
  const data=[],col=[],flex=[],ids=[]
  function point(p,c,h){
    const i=data.length/3
    data.push(...p.toArray());col.push(...c.toArray());flex.push(h)
    return i
  }
  const dark=new T.Color(0x415333),lime=new T.Color(0x808850),stem=new T.Color(0x685238)
  function ribbon(start,end,bow,across,width,c,rootY,blade=false){
    const n=blade?14:4
    for(let j=0;j<=n;j++){
      const t=j/n,centre=start.clone().lerp(end,t).addScaledVector(bow,t*(1-t)*4)
      const w=width*(blade?.012+.988*(1-t**2.54):1-.46*t)
      const roll=blade?.63*Math.sin(3.87*t+start.x+end.z):0
      const span=across.clone().applyAxisAngle(end.clone().sub(start).normalize(),roll)
      const edge=c.clone().multiplyScalar(.54+.64*t)
      const h=Math.max(0,centre.y-rootY)**1.8
      const i=point(centre.clone().addScaledVector(span,-w),edge,h)
      point(centre.clone().addScaledVector(v(0,1,0),w*.42),edge.clone().multiplyScalar(1.21),h)
      point(centre.clone().addScaledVector(span,w),edge,h)
      if(j)ids.push(i-3,i,i-2,i-2,i,i+1,i-2,i+1,i-1,i-1,i+1,i+2)
    }
  }
  for(let i=0;i<38;i++){
    const a=rand()*6.283
    const origin=i<9?v(x-rand()*.72,-.386,z+rand()*2.88-.44):v(-4.87+rand()*10.7,-.386,z+2.99+rand()*1.34)
    const low=i>=9&&origin.x>-5.8&&origin.x<5.4
    for(let j=0;j<33;j++){
      const angle=a+j*2.4,out=v(Math.cos(angle),0,Math.sin(angle))
      const high=rand(),tip=origin.clone().addScaledVector(out,(.25+.43*(1-high))*(i<9?.6:.96))
      tip.y+=.09+(low?.48:.83)*high
      ribbon(origin,tip,v(0,.13+.14*rand(),0),v(-out.z,.13,out.x),.007+.014*rand(),dark.clone().lerp(lime,rand()),origin.y,true)
    }
    if(i%3===0||low&&i%2===0)continue
    for(let j=0;j<4;j++){
      const top=origin.clone().add(v(rand()*.36-.18,(low?.44:.66)+rand()*(low?.32:.58),rand()*.44-.22))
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
  const g=new T.BufferGeometry()
  for(const [name,array,n] of [['position',data,3],['color',col,3],['flex',flex,1]])g.setAttribute(name,new T.Float32BufferAttribute(array,n))
  g.setIndex(ids);g.computeVertexNormals()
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
function poolBorder(root,x,z,planted,bend,time){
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

  const mat=duneMaterial(bend,time)
  for(const layer of ['sedge','straw','low']){
    const low=layer==='low',tall=layer==='straw'
    const count=low?420:tall?242:537
    const cover=new T.InstancedMesh(tussock(tall,low),mat,count)
    const palette=tall?[0xb29464,0x8b754d,0x94905d,0xbda77b]:[0x6f7647,0x63663b,0x525c3c,0x465432,0x677247]
    for(let i=0;i<count;i++){
      const rear=i<count*.6,side=i%2?1:-1
      const row=i<count*.74?rand()**1.69:rand()
      const t=rand()*2-1
      const dx=low?t*7:rear?t*10:side*(4.26+row*5+.19*Math.sin(t*9))
      const dz=low?2.71+row*5.44:rear?2.88+row*8+.21*Math.sin(t*13):1.7+t*4.12
      const w=low?.23+.37*rand():.43+row*.47+.28*rand()
      const approach=x+dx>-5.8&&x+dx<5.4&&dz>.44&&dz<6.44
      const h=(.39+.39*rand()+row*.47)*(.93+.19*Math.sin(dx*2.1+dz))*(tall?1.34:1.)
      pose.position.set(x+dx,-.396,z+dz)
      pose.rotation.set(0,rand()*6.28,0)
      pose.scale.set(w,low?.11+.19*rand():approach?Math.min(h,tall?.58:.49):h,w*.93)
      pose.updateMatrix()
      cover.setMatrixAt(i,pose.matrix)
      cover.setColorAt(i,tint.set(palette[Math.floor(rand()*palette.length)]))
    }
    cover.receiveShadow=true
    root.add(cover)
  }
}

// The fine Carex skirt and the taller seed heads use separate patch
// geometry. Each blade follows a constant-length arc with its own roll.
function tussock(tall,low){
  const rand=random(tall?1937:4119)
  const pos=[],col=[],veins=[],idx=[]
  const {sin,cos,PI}=Math
  const count=low?24:tall?29:53
  const steps=low?5:tall?9:7
  for(let j=0;j<count;j++){
    const maturity=Math.sqrt(rand()),a=j*2.39996+.51*rand()
    const ca=cos(a),sa=sin(a)
    const radius=.18*maturity
    const initial=.06+maturity*.45,arch=.12+maturity*(tall?1.61:2.48)+.21*rand()
    const length=(tall?1.14:.96)*(.69+.47*rand())*(1-.22*maturity)
    const half=(tall?.0032:.0046)+rand()*(tall?.0042:.0068)
    const twist=(rand()-.5)*2.3,spread=(rand()-.5)*.53
    const warm=rand()*.37+.41*maturity
    const exposure=.64+.38*rand()
    let x=ca*radius,y=.001,z=sa*radius
    const base=pos.length/3
    for(let k=0;k<=steps;k++){
      const t=k/steps,angle=a+spread*t
      const lean=initial+arch*t**1.42
      const turn=twist*sin(t*2.1)+cos(j*2.3)*.51
      const c=cos(angle),s=sin(angle)
      if(k){
        const d=length/steps
        x+=d*sin(lean)*c;z+=d*sin(lean)*s
        y=Math.max(.012,y+d*cos(lean))
      }
      const width=half*(.02+.98*(1-t**2.27))
      const dx=width*(cos(turn)*s+sin(turn)*c*cos(lean))
      const dz=width*(-cos(turn)*c+sin(turn)*s*cos(lean))
      const dy=-width*sin(turn)*sin(lean)
      for(const side of [-1,1]){
        pos.push(x+side*dx,y+side*dy,z+side*dz)
        // Crowded root shade, olive mid-blade and weathered tips.
        const light=exposure*(.19+Math.sqrt(t)*.96)*(.93+.083*side)
        const straw=warm*t*t
        col.push(light*(.79+.61*straw),light*(1.-.22*straw),light*(.88+.24*straw))
        veins.push(side,t,j*.371)
      }
      const n=base+k*2
      if(k)idx.push(n-2,n-1,n,n,n-1,n+1)
    }
    if(tall&&j%5===0){
      // Paired spikelets on a tapering culm. Attach each to the actual
      // blade tip and let the entire head bend with the same gust.
      for(let k=0;k<8;k++){
        const side=k%2?1:-1,d=k*.011
        const sx=x+d*ca*.4,sz=z+d*sa*.4
        const n=pos.length/3
        pos.push(sx-.002*sa,y+d,sz+.002*ca,sx+.002*sa,y+d,sz-.002*ca,
          sx+.017*ca+.012*sa*side,y+d+.032,sz+.017*sa-.012*ca*side)
        col.push(1.24,.97,.66,1.14,.93,.69,1.61,1.34,1.)
        veins.push(-1,1,j,1,1,j,0,1,j)
        idx.push(n,n+1,n+2)
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,data] of [['position',pos],['color',col],['blade',veins]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,3))
  g.setIndex(idx);g.computeVertexNormals()
  return g
}

function duneMaterial(bend,clock){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.74})
  m.onBeforeCompile=shader=>{
    shader.uniforms.duneTime=clock
    shader.uniforms.duneBend=bend
    shader.vertexShader='attribute vec3 blade; varying vec3 vBlade; uniform float duneTime,duneBend;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 site=(instanceMatrix*vec4(position,1.)).xyz;
        float phase=dot(site.xz,vec2(1.18,.61))+duneTime*1.83;
        float sweep=sin(phase)+.23*sin(phase*2.36+blade.z);
        float weight=blade.y*blade.y*duneBend;
        vec2 shift=vec2(sweep,.37*cos(.81*phase))*weight;
        mat2 basis=mat2(instanceMatrix[0].xz,instanceMatrix[2].xz);
        transformed.xz+=shift*basis/max(.12,length(basis[0]));
        transformed.y-=abs(sweep)*weight*.23;
        vBlade=blade;
      `)
    shader.fragmentShader='varying vec3 vBlade;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float glint=1.-smoothstep(.04,.28,abs(vBlade.x));
      float detail=1.-smoothstep(.14,1.2,fwidth(vBlade.x));
      diffuseColor.rgb*=1.+detail*(.17*glint+.07*cos(23.*vBlade.x+vBlade.z));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.203,.073),.49*smoothstep(.83,1.,vBlade.y+.06*cos(vBlade.z)));
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float through=max(0.,dot(-normal,directionalLights[0].direction));
        reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.32,.27,.15)*through*vBlade.y*min(1.,directionalLights[0].color.g);
      #endif
    `)
  }
  return m
}

// Tāwhai. Short, alternating leaves grow on horizontal, stepped branchlets.
// One cut-out triangle per leaf. Each crown is built once in its own local
// space so that off-camera trees drop out of both reflection and colour passes.
import * as T from '../lab/v3/r187/three.mjs'
const {PI,sin,cos,sqrt,max,min}=Math, tau=2*PI, golden=2.39996323
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=V(0,1,0),south=V(0,0,1)
function random(n){
  return (a=0,b=1)=>{
    n=(Math.imul(1664525,n)+1013904223)>>>0
    return a+(b-a)*(n/4294967296)
  }
}
function map(w,h,sample){
  const rgba=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    rgba.set(sample((i+.5)/w,(j+.5)/h),(j*w+i)*4)
  }
  const t=new T.DataTexture(rgba,w,h)
  t.generateMipmaps=true
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true
  return t
}
function leafMap(){
  // Rounded blade, shallow paired teeth, pale midrib and fine side veins.
  // Retain colour outside the alpha edge for clean mipmaps at distance.
  return map(64,64,(u,v)=>{
    const x=(u-.5)*1.9,y=v*1.75-.25,a=Math.abs(x)
    const d=Math.hypot(x,y-.5)
    const t=Math.atan2(x,y-.5)
    const edge=.472+.012*cos(t*12)+.004*cos(t*24)+.008*sin(t*5)
    const rib=a<.013*(1.24-y)?30:Math.abs(sin(PI*6*(y-a*.51)))<.13?10:0
    const tone=178+21*y+18*Math.sign(x)+rib-18*d
    return [tone+5,tone,tone*.91,255*min(1,max(0,.5+36*(edge-d)))]
  })
}
function barkMap(){
  // Elongated silver fissures and scattered olive lichens. Integer wave
  // frequencies join on both axes of the trunk texture.
  const r=random(939)
  const tex=map(128,256,(u,v)=>{
    const x=u*tau,y=v*tau
    const p=x+.045*sin(7*x+y)+.016*sin(15*x-3*y)+.009*cos(33*x+11*y)
    const grain=sin(23*p+sin(2*y))*.57+.25*cos(35*p-2*y)+.18*cos(57*p+4*y)
    const fleck=sin(6*x+3*y)+.42*sin(11*x-16*y)+.3*sin(32*x+26*y)
    const g=min(253,169+41*grain-66*max(0,-grain-.31)+r(-31,30))
    return fleck>1.16?[g*.66,g*.81,g*.49,255]:[g,g*.97,g*.95,255]
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}
function leafWind(m,wind){
  m.onBeforeCompile=shader=>{
    shader.uniforms.beechClock=wind
    shader.vertexShader='uniform float beechClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 wp=(modelMatrix*vec4(position,1.)).xyz;
      float phase=dot(wp.xz,vec2(1.7,-1.14))+.77*wp.y;
      float breeze=sin(phase+beechClock*1.22);
      float ripple=sin(phase*4.83-beechClock*3.12);
      float s=uv.y*.009;
      transformed.x+=s*(breeze+.35*ripple);
      transformed.y+=s*(.46*breeze+.57*ripple);
      transformed.z+=s*.47*breeze;
    `)
    if(m.isMeshStandardMaterial){
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          // Thin green lamina transmits low sun. The shadowed face still
          // carries the local occlusion baked at its branch junction.
          vec3 solar=directionalLights[0].direction;
          float back=max(0.,-dot(normal,solar));
          float glow=pow(max(0.,dot(normalize(-vViewPosition),solar)),5.);
          reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*
            vec3(1.25,1.,.51)*back*(.088+.12*glow);
        #endif
      `)
    }
  }
}
function tree(group,{x,y,z,h,seed},bark,foliage,shadow,compact){
  // Scramble adjacent integer seeds before drawing the initial lean.
  seed=Math.imul(seed|0,0x45d9f3b)
  const r=random(seed),leafRand=random(seed^845369),grain=random(seed^25077)
  const vertices=[],colours=[],indices=[],uv=[]
  const count=compact?11:18,limbs=11,shoots=5
  const cap=limbs*4*shoots*3*count*3
  const pos=new Float32Array(3*cap),norm=new Int8Array(3*cap)
  const rgb=new Uint8Array(3*cap),st=new Uint8Array(2*cap)
  let n=0,crown=0
  const root=V(x,y,z),lean=r(0,tau),shift=r(.046,.147)*h
  const width=r(.014,.021)*h
  const barkColour=new T.Color(0xaa9e8b),wood=new T.Color(0x625139)
  const leafGreen=new T.Color(0x345024),spring=new T.Color(0x98b64a)
  const hue=r(-.08,.08),broad=compact?1.54:1.29
  const tip=(o,a,length,rise)=>V(o.x+length*cos(a),o.y+rise,o.z+length*sin(a))
  // Tubes share vertex rings. Transport the cross-section along a bend,
  // rather than flipping the bark UV seam as the tangent crosses vertical.
  function limb(points,base,end,sides,type){
    let ring=0,dist=grain(0,.6),u
    const tone=(type<2?barkColour:wood).clone().multiplyScalar(grain(.72,1.17))
    for(let j=0;j<points.length;j++){
      const p=points[j],k=j/(points.length-1)
      const d=points[min(j+1,points.length-1)].clone().sub(points[max(j-1,0)]).normalize()
      if(!u)u=V().crossVectors(d,Math.abs(d.y)>.88?south:up).normalize()
      else u.addScaledVector(d,-u.dot(d)).normalize()
      const w=V().crossVectors(d,u)
      if(j)dist+=p.distanceTo(points[j-1])
      // The same rings join the root flare to the trunk without a seam.
      const rad=type!==0?base*(1-k)+end*k:
        j===0?base*2.3:j===1?base*1.58:base*(1.09-.98*(j-2)/(points.length-3))
      const occlusion=type===0?.4+.67*min(1,max(0,p.y/(h*.17))):1
      const level=occlusion*(.73+.27*k)
      const row=vertices.length/3
      for(let f=0;f<=sides;f++){
        const a=f/sides*tau,flute=type===0?.094*cos(5*a+k*2)+.062*sin(3*a-k):.048*cos(3*a+k)
        const rr=rad*(1+flute)
        vertices.push(p.x+rr*(u.x*cos(a)+w.x*sin(a)),p.y+rr*(u.y*cos(a)+w.y*sin(a)),p.z+rr*(u.z*cos(a)+w.z*sin(a)))
        const light=level*(1+flute*1.5)
        colours.push(tone.r*light,tone.g*light,tone.b*light)
        uv.push(f/sides,dist*1.43)
        if(j&&f<sides)indices.push(ring+f,ring+f+1,row+f,row+f,ring+f+1,row+f+1)
      }
      ring=row
    }
    // The coarse stems disappear into their collars. Seal the upper end.
    if(type<3)for(let f=1;f<sides-1;f++)indices.push(ring,ring+f,ring+f+1)
  }
  // A short tapered twig and the leaves which attach to it. Each leaf has
  // its own plane, pitch, local colour and tip. Leaf area is compensated
  // on compact devices, keeping the sky gaps through the whole crown.
  function spray(o,az,span,dy,light){
    const len=Math.hypot(span,dy)
    const end=tip(o,az,span,dy)
    // Two crossed slivers meet at the tip. At this thickness the woody
    // centreline is narrower than a pixel except at the closest view.
    const radius=.0024
    for(let j=0;j<2;j++){
      const k=vertices.length/3,dx=j?0:sin(az)*radius,dz=j?0:-cos(az)*radius,dy0=j?radius:0
      vertices.push(o.x+dx,o.y+dy0,o.z+dz,o.x-dx,o.y-dy0,o.z-dz,end.x,end.y,end.z)
      colours.push(.081,.048,.021,.081,.048,.021,.124,.081,.03)
      uv.push(0,0,1,0,.5,1)
      indices.push(k,k+1,k+2)
    }
    const tint=leafGreen.clone().lerp(spring,min(.93,max(.06,hue+leafRand(.01,.53)+light*.2)))
    const lean=leafRand(-.48,.59)
    for(let j=0;j<count;j++){
      const q=(j+leafRand(.2,.87))/count
      const theta=az+(j%2?1:-1)*(leafRand(.5,1.49)-.27*q)
      const pitch=lean+leafRand(-.68,.65)+.25*q,tilt=leafRand(-.62,.62)
      const L=broad*leafRand(.033,.053)*(.88+.2*q)*min(1.1,.62+len*1.8)
      const c=cos(theta),s=sin(theta)
      const l=L/sqrt(1+pitch*pitch),w=L*leafRand(.72,.92)/sqrt(1+tilt*tilt)
      const ax=l*c,ay=l*pitch,az0=l*s,bx=-w*s,by=w*tilt,bz=w*c
      const px=o.x+(end.x-o.x)*q,py=o.y+dy*q,pz=o.z+(end.z-o.z)*q
      const ix=tilt*s-pitch*c,iy=1,iz=-pitch*s-tilt*c
      const inv=127/sqrt(ix*ix+iy+iz*iz)
      const value=light*leafRand(.72,1.28)*(.65+.45*q)
      const red=tint.r*value*leafRand(.87,1.13),green=tint.g*value,blue=tint.b*value
      for(let v=0;v<3;v++){
        const t=v===2?1.5:-.25,a=v===2?0:v===0?-.95:.95,i=n*3,b=v===2?1.14:.84
        pos[i]=px+ax*t+bx*a;pos[i+1]=py+ay*t+by*a;pos[i+2]=pz+az0*t+bz*a
        crown=max(crown,py+ay*t+by*a)
        norm[i]=ix*inv;norm[i+1]=inv;norm[i+2]=iz*inv
        rgb[i]=min(255,255*b*red);rgb[i+1]=min(255,255*b*green);rgb[i+2]=min(255,255*b*blue)
        st[n*2]=v===2?128:v===0?0:255;st[n*2+1]=v===2?255:0
        n++
      }
    }
  }
  // Flared foot and exposed roots. One bent leader, a broken spiral of
  // scaffold branches, then alternating lateral arms and terminal sprays.
  const trunk=[V(0,-.038*h,0),V(),V(.012*h,.05*h,-.004*h)]
  for(let j=0;j<limbs;j++){
    const t=.218+.703*j/(limbs-1)+r(-.02,.02)
    const o=tip(V(),lean,shift*t,h*t)
    o.x+=h*(.046*sin(8*t+lean)*sqrt(t)+r(-.016,.016))
    o.z+=h*(.033*cos(9*t-lean)*sqrt(t)+r(-.015,.015))
    trunk.push(o)
  }
  const sides=compact?9:14
  limb(trunk,width,width*.11,sides,0)
  for(let j=0;j<5;j++){
    const a=lean+j*golden
    limb([trunk[2],tip(V(),a,width*1.72,width*.38),tip(V(),a+.28,width*3.2,-width*.47)],width*.65,.007,compact?4:6,1)
  }
  const phase=r(0,tau)
  for(let j=0;j<limbs;j++){
    const t=j/(limbs-1),start=trunk[j+3],a=phase+j*golden+r(-.54,.54)
    const length=h*r(.168,.255)*(1-.60*t*t)
    const lift=h*r(.056,.17)*(1-.76*t*t)
    const arm=[start],twist=r(-.63,.63)
    for(let k=1;k<=5;k++){
      const f=k/5
      arm.push(tip(start,a+twist*f+r(-.14,.14),length*f,lift*(.74*f+.26*f*f)+h*r(-.018,.018)))
    }
    limb(arm,width*(.46-.34*t),.003,compact?4:6,1)
    for(let k=0;k<4;k++){
      const side=k%2?-1:1,dir=a+twist*(k+2)/5+side*r(.36,1.17)
      const origin=arm[k+2],reach=h*r(.089,.162)*(1-.46*t*t)
      const rise=h*r(-.047,.094)*(1-.67*t)
      const branch=[origin]
      for(let m=1;m<=3;m++)branch.push(tip(origin,dir+r(-.15,.15),reach*m/3,rise*m/3+h*r(-.011,.011)))
      limb(branch,h*(.0038-.0021*t),.0026,compact?3:4,2)
      for(let m=0;m<shoots;m++){
        const f=(m+r(.45,.95))*3/shoots,u=Math.floor(f)
        const root=branch[u].clone().lerp(branch[u+1],f-u)
        const angle=dir+(m%2?-1:1)*r(.42,1.45)
        const size=r(.168,.36)*min(1,h*.3)*(1-.28*t*t)
        const knot=tip(root,angle,size*.48,size*r(-.46,.61))
        const outer=tip(knot,angle+r(-.57,.57),size*.52,size*r(-.28,.6))
        limb(compact?[root,outer]:[root,knot,outer],.0043,.0019,3,3)
        const light=.55+.26*t+.16*(k/3)+.14*(m/shoots)+r(-.13,.15)
        for(let b=0;b<3;b++){
          const bud=b===2?outer:compact?root.clone().lerp(outer,.37+.31*b):
            b===0?root.clone().lerp(knot,.74):knot.clone().lerp(outer,.36)
          const theta=angle+(b===2?r(-.28,.28):(b?1:-1)*r(.6,1.5))
          const spread=r(.17,.30)*min(1,h*.32)*(1-.24*t*t)
          spray(bud,theta,spread,spread*r(-.61,.86),light)
        }
      }
    }
  }
  // Coordinates are local. Pin each root to the surveyed terrain height
  // and fit both batches to the same requested crown height.
  const sy=h/crown
  for(let i=1;i<vertices.length;i+=3)vertices[i]*=sy
  for(let i=1;i<pos.length;i+=3)pos[i]*=sy
  const woodGeom=new T.BufferGeometry(),leaves=new T.BufferGeometry()
  woodGeom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  woodGeom.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  woodGeom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  woodGeom.setIndex(indices)
  woodGeom.computeVertexNormals()
  leaves.setAttribute('position',new T.BufferAttribute(pos,3))
  leaves.setAttribute('normal',new T.BufferAttribute(norm,3,true))
  leaves.setAttribute('color',new T.BufferAttribute(rgb,3,true))
  leaves.setAttribute('uv',new T.BufferAttribute(st,2,true))
  for(const [g,m,label] of [[woodGeom,bark,'limbs'],[leaves,foliage,'leaves']]){
    const mesh=new T.Mesh(g,m)
    mesh.name='Silver beech · '+label
    mesh.position.copy(root)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.raycast=()=>{}
    if(g===leaves)mesh.customDepthMaterial=shadow
    group.add(mesh)
  }
}
export function beech(group,trees,wind,compact){
  const wood=barkMap(),leaf=leafMap()
  const bark=new T.MeshStandardMaterial({side:T.DoubleSide,map:wood,bumpMap:wood,bumpScale:.0024,vertexColors:true,roughness:.94})
  const foliage=new T.MeshStandardMaterial({map:leaf,side:T.DoubleSide,vertexColors:true,alphaTest:.34,roughness:.71})
  const shadow=new T.MeshDepthMaterial({map:leaf,side:T.DoubleSide,alphaTest:.34,depthPacking:T.RGBADepthPacking})
  leafWind(foliage,wind)
  leafWind(shadow,wind)
  for(const t of trees)tree(group,t,bark,foliage,shadow,compact)
}

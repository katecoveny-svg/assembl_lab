// Original branch details for the illustrative visitors. All parts grow
// from the parent twig in local metres, in one draw with the perch. These
// flowering and fruiting studies are not seasonal or priced planting.
import {Color,Vector3,BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,DoubleSide} from 'three'
const V=(...p)=>new Vector3(...p)
const polar=(a,p)=>V(Math.sin(a),p,Math.cos(a)).normalize()
const up=V(0,1,0),pi=Math.PI
export function sprigs(type,h,{vertex,strip,twig}){
  const yellow=new Color(0xffc11c),gold=new Color(0xe78c16)
  const ivory=new Color(0xfff7e5),pink=new Color(0xe88482),wine=new Color(0x8a2930)
  const lichen=new Color(0x77823d),fruit=new Color(0xf49b34)
  const green=[0x67853e,0x94a452,0x495d28,0x354826].map(c=>new Color(c))
  function stem(a,b,r=.001){
    const mid=a.clone().lerp(b,.57)
    mid.y+=a.distanceTo(b)*.087
    twig([[...a,r],[...mid,r*.62],[...b,r*.28]],4,5)
  }
  // A folded lance with a curved midrib. Its two halves catch the sun
  // separately. Low polygon density is reserved for the tiny leaflets.
  function leaf(origin,axis,wide,bend,col,n=4){
    const side=V().crossVectors(axis,up).normalize()
    const point=V()
    for(let j=0;j<=n;j++){
      const t=j/n
      const w=wide*(.026+Math.sin(pi*Math.pow(t,1.18))**.76)
      for(const s of [-1,0,1]){
        point.copy(origin).addScaledVector(axis,t).addScaledVector(side,s*w)
        point.y+=bend*t*t+(s?.38:.02)*w
        vertex(point,col,(.58+t*.51)*(s===0?1.15:s>0?1:.8))
      }
    }
    strip(n,2)
  }
  // Curvilinear, fluted shells. A seed is closed, a blossom opens at
  // the bottom and has a rolled margin with a row of projecting anthers.
  function form(a,d,side,r,l,col,petal=false,n=5,m=8){
    const normal=V().crossVectors(d,side).normalize()
    const point=V()
    for(let j=0;j<=n;j++){
      const t=j/n
      const radius=r*(petal?.68+.51*Math.sin(t*2.93):.02+Math.sin(pi*t)**.76)
      for(let i=0;i<=m;i++){
        const alpha=2*pi*i/m
        const shape=petal?1+.16*Math.cos(alpha*3)*t:1
        const arm=l*t*(petal?1+.08*t*Math.cos(3*alpha):1)
        point.copy(a).addScaledVector(d,arm).addScaledVector(side,radius*Math.cos(alpha)*shape)
          .addScaledVector(normal,radius*Math.sin(alpha)*shape+(petal?l*.24*t*t:0))
        vertex(point,col,(petal?.61+t*.59:.98-.33*t)*(.96+.13*Math.sin(alpha)))
      }
    }
    strip(n,m)
  }
  function raceme(p,angle,k){
    for(let f=0;f<4;f++){
      const a=angle+2.4*f
      const d=polar(a,-2.18+.38*Math.sin(f*4+k)),cross=V().crossVectors(d,up).normalize()
      const base=p.clone().addScaledVector(d,.016+.004*f)
      stem(p,base,.00105)
      form(base,d,cross,.006,.011,lichen,false,3,6)
      const q=base.clone().addScaledVector(d,.006)
      const L=.028+.011*(.52+.47*Math.sin(k*12.1+f*4.34))
      form(q,d,cross,.0066,L,yellow,true,6,10)
      const side=V().crossVectors(d,cross).normalize()
      for(const sign of [-1,1]){
        const tip=q.clone().addScaledVector(cross,sign*.003)
        leaf(tip,d.clone().multiplyScalar(L*.96).addScaledVector(cross,sign*.009),.004,.004,gold)
      }
      const end=q.clone().addScaledVector(d,L).addScaledVector(side,L*.19)
      for(let i=-1;i<=1;i++){
        const tip=end.clone().addScaledVector(d,.009+Math.abs(i)*.003).addScaledVector(cross,i*.0025)
        stem(end,tip,.00052)
        form(tip,d,cross,.00071,.002,gold,false,3,4)
      }
    }
  }
  function kowhai(p,a,k){
    for(let u=0;u<3;u++){
      const d=polar(a+u*2.2,.86-.55*u),side=V().crossVectors(d,up).normalize()
      const tip=p.clone().addScaledVector(d,.113)
      stem(p,tip,.0011)
      for(let j=0;j<15;j++)for(const f of [-1,1]){
        const pos=p.clone().lerp(tip,.13+.056*j)
        pos.y+=.009*Math.sin((.13+.056*j)*pi)
        const axis=side.clone().multiplyScalar(f*.009).addScaledVector(d,.004)
        axis.y+=.004*Math.cos(k+j*.55)
        leaf(pos,axis,.00235,-.0017,green[(j+u+k)%3],3)
      }
      leaf(tip,d.clone().multiplyScalar(.009),.0023,-.002,green[1])
    }
    raceme(p,a,k)
  }
  function manuka(p,a,k){
    for(let j=0;j<13;j++){
      const axis=polar(a+2.399*j,.25+.7*Math.cos(j*.42))
      leaf(p,axis.multiplyScalar(.011+.005*Math.sin(1.3*j)),.0018,-.002,green[(j+k)%4],3)
    }
    for(let j=0;j<4;j++){
      const axis=polar(a+2.39*j,.61+Math.sin(1.75*j+k*.27))
      const dot=p.clone().addScaledVector(axis,.013+.002*j)
      const side=V().crossVectors(axis,up).normalize()
      stem(p,dot,.00072)
      form(dot,axis,side,.0024,.0018,wine,false,4,8)
      const across=V().crossVectors(side,axis)
      for(let m=0;m<5;m++){
        const b=2*pi*m/5+a
        const ray=across.clone().multiplyScalar(.006*Math.cos(b)).addScaledVector(side,.006*Math.sin(b))
        const edge=V().crossVectors(axis,ray).normalize()
        for(let i=0;i<=4;i++){
          const t=i/4,r=.0028*Math.pow(Math.sin(t*pi),.6)
          for(const u of [-1,0,1]){
            const pt=dot.clone().addScaledVector(ray,t).addScaledVector(edge,r*u)
              .addScaledVector(axis,.0003+.002*t*t+.0005*Math.abs(u))
            vertex(pt,t<.27?pink:ivory,.7+t*.48)
          }
        }
        strip(4,2)
        const pollen=dot.clone().addScaledVector(ray,.34).addScaledVector(axis,.0015)
        form(pollen,axis,side,.00039,.0012,gold,false,3,4)
      }
    }
  }
  function karaka(p,a,k){
    for(let j=0;j<6;j++){
      const angle=a+j*2.4
      const axis=polar(angle,.09+.53*Math.cos(j+4*k))
      const length=.082+.048*(.5+.49*Math.cos(j+k*.83))
      const end=p.clone().addScaledVector(axis,.016)
      stem(p,end,.0019)
      leaf(end,axis.multiplyScalar(length),length*.205,-.035,green[(j+k)%4],7)
    }
    for(let j=0;j<5;j++){
      const axis=polar(a+j*2.4,-1.4)
      const end=p.clone().addScaledVector(axis,.034+.013*Math.sin(7*j+k))
      stem(p,end,.00184)
      form(end,axis,V().crossVectors(axis,up).normalize(),.008,.028,j%4?fruit:lichen,false,7,9)
    }
  }
  const add=type==='Tūī'?kowhai:type==='Kererū'?karaka:manuka
  // Keep the landing line between both toes and the swept wing clear.
  const L=type==='Pīwakawaka'?.14:type==='Tūī'?.27:.39
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const a=j*.92+.14*side
    const base=V(-.20,h-.14,.01)
    const elbow=V(-.155+.16*j,h-L*(.65+.27*j),side*L*.48)
    const point=V(-.046+.12*j,h+L*(.06+.25*j-.34*(side<0)),side*L*(.78+.11*j))
    twig([[...base,.008],[...elbow,.0055],[...point,.002]],14,7)
    add(point,a,j+3)
    for(const dir of [-1,1]){
      const end=elbow.clone().lerp(point,.53).addScaledVector(polar(a+dir,dir*.63),L*.29)
      stem(elbow,end,.0023)
      add(end,a+dir,j+7)
    }
  }
}

// A flowering spike beneath the red admiral. The final florets support
// the feet at the marked point. The paired leaves twist along the stem.
export function hebeSpire(){
  const points=[],colours=[],faces=[]
  const violet=new Color(0xb06c9e),pink=new Color(0xeecce1),white=new Color(0xfff1ea)
  const leaf=new Color(0x426235),bud=new Color(0x985878),stem=new Color(0x687544)
  function add(n,m,shape){
    let start=points.length/3
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const [p,c,k]=shape(i/n,j/m)
      points.push(p.x,p.y,p.z)
      colours.push(c.r*k,c.g*k,c.b*k)
      if(i&&j){
        const b=start+i*(m+1)+j
        faces.push(b-m-2,b-m-1,b,b,b-1,b-m-2)
      }
    }
  }
  function shoot(h,x,z,scale){
    const centre=t=>V(x+t*t*.038,-1.06+(1.06+h)*t,z+.013*Math.sin(t*2*pi))
    add(22,7,(t,a)=>{
      const r=.005-.00435*t
      return [centre(t).add(V(Math.cos(2*pi*a)*r,0,Math.sin(2*pi*a)*r)),stem,.7+.27*t]
    })
    for(let j=0;j<12;j++)for(let sign=0;sign<2;sign++){
      const a=sign*pi+1.66*j+1.8*scale
      const along=polar(a,.23+.11*Math.cos(j)),cross=V().crossVectors(along,up)
      const len=(.067+.014*Math.sin(j*5.3))*(.72+.28*Math.cos(j*.53))*scale
      const root=centre(.6+.028*j)
      add(9,4,(t,s)=>{
        const point=root.clone().addScaledVector(along,t*len).addScaledVector(cross,(s-.5)*.42*len*Math.sin(t*pi))
        point.y+=len*(.18*Math.sin(t*pi)-.46*t*t+.1*Math.abs(s-.5))
        return [point,leaf,(s===.5?1.47:.72+.12*s)+.23*t]
      })
    }
    for(let j=0;j<68;j++){
      const t=.927+j*.073/68
      const angle=j*2.4
      const d=polar(angle,.28+.8*j/67),v=V().crossVectors(d,up).normalize(),u=V().crossVectors(d,v)
      const centreline=centre(t)
      const L=scale*(.009-.003*j/67)
      add(3,6,(f,a)=>{
        const r=.00085+.00057*f
        const point=centreline.clone().addScaledVector(d,L*f*.76).addScaledVector(v,r*Math.cos(tau(a))).addScaledVector(u,r*Math.sin(tau(a)))
        return [point,j>59?bud:violet,.71+f*.34]
      })
      if(j>59)continue
      for(let k=0;k<4;k++){
        const phi=k*.5*pi+angle
        const out=v.clone().multiplyScalar(Math.cos(phi)).addScaledVector(u,Math.sin(phi))
        const edge=V().crossVectors(d,out)
        add(4,2,(f,a)=>{
          const p=centreline.clone().addScaledVector(d,L*(.71+.2*f*f+.1*Math.abs(a-.5)))
          p.addScaledVector(out,L*(.04+.36*f)).addScaledVector(edge,L*(a-.5)*.37*Math.sin(pi*f)**.61)
          return [p,f<.35?violet:f<.58?pink:white,.69+.43*f]
        })
      }
      const r=centreline.clone().addScaledVector(d,L)
      add(4,5,(f,a)=>{
        const s=.00048*Math.sin(f*pi)
        return [r.clone().addScaledVector(d,f*.00097).addScaledVector(u,s*Math.sin(tau(a))).addScaledVector(v,s*Math.cos(tau(a))),violet,.88]
      })
    }
  }
  const tau=t=>2*pi*t
  shoot(-.0045,-.038,0,1)
  shoot(-.037,-.104,.026,.85)
  shoot(-.057,.012,-.046,.8)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(points,3))
  g.setAttribute('color',new Float32BufferAttribute(colours,3))
  g.setIndex(faces);g.computeVertexNormals()
  const m=new Mesh(g,new MeshStandardMaterial({vertexColors:true,roughness:.63,side:DoubleSide}))
  m.castShadow=m.receiveShadow=true
  return m
}

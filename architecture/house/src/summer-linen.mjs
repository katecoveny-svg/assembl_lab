// The seam at the foot follows a rounded U in plan. The distance down the
// mattress is measured once along the cloth, even on the corner bisector.
import * as T from 'three'
const {sin,cos,PI,abs,hypot,sqrt,exp,min,max}=Math
const sat=x=>min(1,max(0,x))
const ease=t=>sat(t)**2*(3-2*sat(t))
const bell=(d,w)=>exp(-(d*d)/(w*w))
const edge=.894,front=-1.69
const reverse=(x,z)=>-2.46+.041*sin(4*x+.47)+.028*x+.016*cos(8*x)
const border=(x,z)=>-1.774+.019*sin(4*x+2)+.019*x

// Long, low ridges radiate out of compressed areas. Only a few are
// prominent. The small weave remains in cloth space across the turn.
function linen(x,z){
  const a=x+.47+.53*(z+2.86)+.04*sin(6*z)
  const b=x-.43-.66*(z+2.86)+.073*sin(4*z)
  const c=z+2.84+.18*x+.066*cos(6*x)
  const crease=(d,w)=>bell(d,w)-.53*bell(d+.037,w*1.24)
  return .703+.012*cos(5*x+2*z)+.009*sin(x*3-8*z)+.005*sin(14*x+5*z)
    -.025*(x/.9)**4-.046*ease((-z-3.05)/.33)
    +.022*crease(a,.043)*bell(z+2.84,.36)
    +.027*crease(b,.04)*bell(z+2.98,.32)
    +.014*crease(c,.034)*bell(x-.2,.51)
    +.009*crease(c-.103,.023)*bell(x+.12,.3)
    +.005*sin(39*x-9*z+1.5*sin(5*z))*ease((abs(x)-.54)/.37)
}
function shade(x,z){
  const rolled=reverse(x)-z
  return (.985-.32*bell(z+3.22,.138)-.12*bell(z+3.08,.09)*bell(x,.4))
    *(1-.25*bell(rolled,.035)-.11*bell(rolled,.092)-.24*bell(z-border(x),.023))
}
function surface(){
  const g=new T.BufferGeometry(),p=[],uv=[],color=[],tri=[]
  return {
    add(x,y,z,u,v,ao){
      const i=p.length/3
      p.push(x,y,z)
      uv.push(2.4*u,2.4*v)
      color.push(ao,ao,ao)
      return i
    },
    stitch(a,b){
      for(let i=1;i<a.length;i++)tri.push(a[i-1],b[i-1],a[i],a[i],b[i-1],b[i])
    },
    build(){
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(color,3))
      g.setIndex(tri);g.computeVertexNormals()
      return g
    }
  }
}
export function duvet(){
  const g=surface(),rows=[],rim=[],cols=130,n=110
  for(let j=0;j<=n;j++){
    const row=[]
    for(let i=0;i<=cols;i++){
      const u=edge*(2*i/cols-1),v=-3.558+(front+3.558)*j/n
      const r=.104,a=max(0,abs(u)-edge+r)/r,b=max(0,v-front+r)/r
      const x=u-Math.sign(u)*r*a*(1-sqrt(1-b*b*.5))
      const z=v-r*b*(1-sqrt(1-a*a*.5))
      const k=g.add(x,linen(x,z),z,x,z,shade(x,z))
      row.push(k)
      if(!i||i===cols||j===n){
        const nx=Math.sign(u)*a*sqrt(1-b*b*.5),nz=b*sqrt(1-a*a*.5)
        const ix=!i?j:j===n?n+i:2*n+cols-j
        rim[ix]={k,x,z,nx,nz}
      }
    }
    if(j)g.stitch(rows[j-1],row)
    rows.push(row)
  }
  let prev=rim.map(b=>b.k)
  for(let j=1;j<=27;j++){
    const t=j/27,arc=min(1,t/.45)*PI*.5,drop=ease((t-.68)/.32)
    const next=rim.map(({x,z,nx,nz})=>{
      const at=linen(x,z),corner=abs(2*nx*nz)
      const v=x+z*.63
      const pleat=sin(24*v+3*t)+.39*cos(41*v-t)
      const fall=.382+.007*sin(13*v)+.004*pleat-.017*corner
      const out=.124*sin(arc)+(.009*pleat+.013*corner)*ease((t-.37)/.51)-.014*drop
      const y=at-.118*(1-cos(arc))-(at-.118-fall)*max(0,(t-.45)/.55)
      const distance=.19*min(1,t/.45)+max(0,at-.118-y)
      const ao=shade(x,z)*(.995-.14*t-.1*corner*t-.075*bell(t-.975,.038))
      return g.add(x+nx*out,y,z+nz*out,x+nx*distance,z+nz*distance,ao)
    })
    g.stitch(prev,next);prev=next
  }
  return g.build()
}

// A doubled runner finishes short of the foot and falls over two sides.
// Both turned hems roll back towards the duvet. No crossing edge cords.
export function coverlet(){
  const g=surface(),cols=186,n=72
  let prev
  for(let j=0;j<=n;j++){
    const v=j/n,row=[]
    for(let i=0;i<=cols;i++){
      const u=(i/cols*2-1)*1.383,sign=Math.sign(u),x=sign*min(abs(u),edge)
      const extra=max(0,abs(u)-edge),turn=min(PI*.5,extra/.147),fall=max(0,extra-.147*PI*.5)
      const q=ease(fall/.21)
      const z=reverse(x)+(border(x)-reverse(x))*v+.02*q*sin(5*v+sign)
      const rolled=bell(v-.072,.044)
      const pinch=z+2.24-.065*sin(3.9*x)-.04*x
      const ridge=.027*bell(pinch,.054)-.009*bell(pinch+.079,.043)
        +.014*bell(z+1.924+.045*sin(x*7),.037)*bell(x+.33,.57)
      const slack=.005*cos(14*x+z*8)+.005*cos(7*x-z*16)
      const loft=.036+ridge+slack+.021*rolled-.022*(bell(v,.027)+bell(v-1,.032))
      const flutes=(.015*sin(15*v+sign+.4*q)+.008*sin(27*v+2.4*q))*q
      const y=linen(x,z)+loft*(1-.8*q)-.133*(1-cos(turn))-fall+.013*q*sin(10*v+sign)
      const dx=.149*sin(turn)+flutes+.022*q
      const ao=1-.175*bell(v-.14,.028)-.12*bell(v-.024,.015)-.23*bell(v-.92,.018)
        -.12*bell(v-.956,.013)-.115*bell(abs(u)-1.338,.009)-.13*q
      row.push(g.add(x+sign*dx,y,z,u,v*.685,ao))
    }
    if(j)g.stitch(prev,row)
    prev=row
  }
  return g.build()
}

let flax
function weave(){
  if(flax)return flax
  const n=512,data=new Uint8Array(n*n*4)
  let seed=1673
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const x=2*PI*i/n,y=2*PI*j/n
    const warp=cos(87*x+.27*sin(4*y)),weft=cos(91*y+.32*cos(5*x))
    const slub=sin(19*y+.64*cos(x*2))*sin(41*x-2*y)
    const c=206+12*warp+14*weft+11*slub+23*(seed/4294967296-.5)
    const k=4*(i+n*j)
    data[k]=data[k+1]=data[k+2]=c
    data[k+3]=255
  }
  flax=new T.DataTexture(data,n,n)
  flax.wrapS=flax.wrapT=T.RepeatWrapping
  flax.magFilter=T.LinearFilter;flax.minFilter=T.LinearMipmapLinearFilter
  flax.generateMipmaps=true;flax.anisotropy=8;flax.needsUpdate=true
  return flax
}
export function linenBed(s,x,room,add){
  const cloth=(color,bump=.00035)=>new T.MeshPhysicalMaterial({
    color,map:weave(),bumpMap:weave(),bumpScale:bump,roughness:.95,
    sheen:.27,sheenRoughness:.89,sheenColor:new T.Color(color)
  })
  const white=cloth(0xfffaf1),oat=cloth(0xdbceba),clay=cloth(0x9f5538)
  const quilt=cloth(s.fabric==='Sage linen'?0xd7decb:0xfffcf5)
  const runner=cloth(0x59675c,.00084)
  quilt.vertexColors=runner.vertexColors=true
  quilt.side=runner.side=T.DoubleSide
  add(duvet(),quilt,x).name='Linen duvet'
  add(coverlet(),runner,x).name='Folded flax coverlet'
  for(const sign of [-1,1]){
    room.pillow(x+sign*.457,.853,-3.49,.886,.546,.254,white,.392,.036*sign)
    room.pillow(x+sign*.421,.837,-3.281,.804,.432,.237,oat,.42,-.049*sign)
  }
  room.pillow(x-.023,.803,-3.057,.932,.31,.208,clay,.37,-.026)
}

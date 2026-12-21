// One reusable, metre-high template per habit. All geometry is in local space.
// The material receives (distance across the midrib, length, tissue) in detail.
const {PI,cos,sin,sqrt,min,max}=Math
const turn=PI*(3-sqrt(5))

export function foliage(T,kind,variant=0,compact=false){
  const xyz=[],rgb=[],detail=[],indices=[]
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const radial=(a,d,y=0)=>v(d*cos(a),y,d*sin(a))
  const colour=hex=>new T.Color(hex)
  const habit=variant&3
  let seed=Math.imul(variant+27,747796405)
  const r=(a=0,b=1)=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return a+(b-a)*seed/4294967296
  }
  function point(p,tone,gain,u,t,tissue){
    const i=xyz.length/3
    xyz.push(p.x,p.y,p.z)
    rgb.push(gain*tone.r,gain*tone.g,gain*tone.b)
    detail.push(u,t,tissue)
    return i
  }
  function join(a,b){indices.push(a,b,a+1,a+1,b,b+1)}

  // The strand's transport frame turns with the centre line. Triangular stems
  // stay visible edge-on; all side shoots attach to the actual mesh segments.
  function stem(path,width,tone,gain,across){
    const n=path.length-1
    let previous
    for(let i=0;i<=n;i++){
      const t=i/n,p=path[i]
      const axis=path[min(n,i+1)].clone().sub(path[max(i-1,0)]).normalize()
      const lift=across.clone().cross(axis).normalize()
      across=axis.clone().cross(lift).normalize()
      const start=xyz.length/3,w=width*(1-.82*t)
      for(let k=0;k<3;k++){
        const a=k*PI*2/3
        point(p.clone().addScaledVector(across,cos(a)*w).addScaledVector(lift,sin(a)*w),
          tone,gain*(.34+.78*sqrt(t)),cos(a),t,2)
        if(i){
          const j=(k+1)%3
          indices.push(previous+k,start+k,previous+j,previous+j,start+k,start+j)
        }
      }
      previous=start
    }
  }
  function sample(path,t){
    const q=t*(path.length-1),i=min(path.length-2,Math.floor(q))
    return path[i].clone().lerp(path[i+1],q-i)
  }

  function fern(){
    const count=compact?7:9,pairs=compact?13:17,steps=compact?8:12
    const sweep=r(-.21,.21)
    const spread=[.87,1.04,.96,1.11][habit]
    const old=colour([0x315235,0x3d562e,0x234c36,0x365832][habit])
    const young=colour([0x91ae53,0xa8b65c,0x789654,0x83a147][habit])
    const petiole=colour(0x89904a),dry=colour(0x846542)
    for(let k=0;k<count;k++){
      const age=(k+r(.12,.72))/count
      const a=k*turn+r(-.24,.24)+habit*.41
      const lean=r(-.29,.29),twist=r(-.58,.58),roll=r(-.35,.35)
      const angle=.078+.226*age,arc=(.59+1.98*age)*spread+r(-.13,.13)
      const L=(1+.18*sin(age*PI))*r(.91,1.08)
      const tone=old.clone().lerp(young,.73*(1-age)**1.61+r(.022,.12))
      if(k===count-1)tone.lerp(dry,habit===1?.62:.19)
      const path=[radial(a,.049*age)]
      for(let i=1;i<=steps;i++){
        const f=(i-.5)/steps,b=angle+arc*f**1.22
        const heading=a+lean*f+.083*sin(f*5.1+k)
        const p=path[i-1].clone().add(radial(heading,L*sin(b)/steps,L*cos(b)/steps))
        p.x+=sweep*max(0,p.y)/steps
        path.push(p)
      }
      stem(path,.0088-.002*age,petiole.clone().lerp(dry,age**2),.84,radial(a+PI/2,1))
      const gain=r(.85,1.06)*(1.13-.34*age)
      const space=.76*L/pairs
      for(let j=0;j<pairs;j++)for(let side=-1;side<=1;side+=2){
        const u=(j+(side>0?.28:.66)+r(-.10,.10))/pairs
        const t=.206+.789*(1.22*u-.22*u*u)
        const origin=sample(path,t)
        const dir=sample(path,min(1,t+.035)).sub(sample(path,t-.035)).normalize()
        const cross=radial(a+lean*t+PI/2,1)
        cross.addScaledVector(dir,-cross.dot(dir)).normalize()
        cross.applyAxisAngle(dir,roll+twist*t+.17*sin(7*t+k))
        const up=cross.clone().cross(dir)
        const profile=sin(PI*(.12+.88*u))**.69
        const length=(.175+.022*sin(k))*profile*(1.12-.49*u)*r(.93,1.08)
        const w=min(space*(.414-.17*u),length*.19)
        const tilt=r(.13,.42)-.45*age
        const forward=.19+.53*u
        const fade=gain*r(.85,1.17)*(.76+.26*u)
        const root=point(origin,tone,.55*fade,0,0,1)
        let last
        // Broad upper shoulder, irregular secondary lobes, recurved margin,
        // narrow sickle tip. Opposite sides turn independently in crosslight.
        const sections=compact?4:5
        for(let i=0;i<sections;i++){
          const f=(i+.57)/(sections+.04)
          const mid=origin.clone().addScaledVector(cross,side*length*f)
            .addScaledVector(dir,length*f*(forward+.21*f))
            .addScaledVector(up,length*f*(tilt+.18-.31*f))
          const half=w*(1-.68*f*f)*sin(PI*(.14+.86*f))**.33
          const next=xyz.length/3
          for(let edge=-1;edge<=1;edge+=2){
            const h=half*(1+.097*edge*(i%2?-1:1))
            const p=mid.clone().addScaledVector(dir,edge*h)
              .addScaledVector(cross,-side*edge*h*(forward+.38*f))
              .addScaledVector(up,h*(edge*(.42-.84*f)-.12+.084*sin(19*f+j)))
            point(p,tone,fade*(.67+.54*f+.104*edge),edge,f,1)
          }
          if(i)join(last,next)
          else indices.push(root,next,next+1)
          last=next
        }
        const tip=origin.clone().addScaledVector(cross,side*length)
          .addScaledVector(dir,length*(forward+.21))
          .addScaledVector(up,length*(tilt-.13))
        const end=point(tip,tone,1.19*fade,0,1,1)
        indices.push(last,end,last+1)
      }
    }
    if(habit===0||habit===3){
      const a=r(0,PI*2),h=r(.58,.81),radius=r(.035,.049)
      const curl=[],segments=compact?15:21
      for(let i=0;i<5;i++){
        const t=i/5
        curl.push(radial(a,.084*t*(2-t),h*t))
      }
      for(let i=0;i<=segments;i++){
        const angle=i*PI*2.42/segments,d=radius*Math.exp(-.15*angle)
        curl.push(radial(a,.084+radius-d*cos(angle),h+d*sin(angle)))
      }
      stem(curl,.010,petiole.clone().lerp(young,.51),1,radial(a+PI/2,1))
    }
  }

  function grass(){
    const count=compact?47:60,steps=compact?4:5
    const green=colour([0x667a40,0x737b48,0x486440,0x667334][habit])
    const light=colour(0xaeb76c),dry=colour(0xbc9459)
    const bronze=[.26,.81,.09,.46][habit],wind=r(-.21,.21),bearing=r(0,2*PI)
    for(let i=0;i<count;i++){
      const age=sqrt((i+r())/count),a=i*turn+r(-.31,.31)
      const L=r(.72,1.03)*(1-.1*age**2)
      const base=r(.019,.14)+.39*age**2
      const bend=.35+r(1.82,2.46)*age**2
      const roll=r(-1.3,1.3),twist=r(-.89,.89)
      const width=r(.0041,.0106)*(compact?1.19:1)
      const p=radial(a,.086*age)
      const tone=green.clone().lerp(light,r(.02,.38)).lerp(dry,bronze*age**2)
      const weather=r(.14,.87)*age
      const gain=r(.74,1.14)
      let last
      for(let j=0;j<=steps;j++){
        const f=j/steps
        if(j){
          const t=(j-.5)/steps,b=base+bend*t**1.28
          p.add(radial(a+twist*t*.72,L*sin(b)/steps,L*cos(b)/steps))
          p.add(radial(bearing,wind*t/steps))
          p.y=max(p.y,.017)
        }
        const dye=tone.clone().lerp(dry,weather*f**5)
        if(j===steps){
          const tip=point(p,dye,gain*1.21,0,1,1)
          indices.push(last,tip,last+1)
        }else{
          const b=base+bend*f**1.28,az=a+twist*f*.72
          const across=radial(az+PI/2,1).applyAxisAngle(radial(az,sin(b),cos(b)),roll*f+.35*twist)
          const w=width*(1-.84*f*f)
          const next=xyz.length/3
          for(let edge=-1;edge<=1;edge+=2)
            point(p.clone().addScaledVector(across,edge*w),dye,
              gain*(.17+.97*sqrt(f))*(1+.17*edge),edge,f,1)
          if(j)join(last,next)
          last=next
        }
      }
    }
    const stalk=green.clone().lerp(dry,.57),husk=colour(0xd7bc84)
    const heads=compact?3:4,n=compact?4:5
    for(let i=0;i<heads;i++){
      const a=turn*i+r(-.48,.48),h=r(.81,1.07),reach=r(.13,.43),path=[]
      for(let j=0;j<=n;j++){
        const t=j/n
        path.push(radial(a,reach*t**1.9,h*t*(1.31-.31*t)).add(radial(bearing,wind*t*t)))
      }
      stem(path,.0033,stalk,.85,radial(a+PI/2,1))
      for(let k=0;k<7;k++){
        const t=.76+.24*k/7,o=sample(path,t),b=k*turn+a
        const axis=sample(path,t+.015).sub(o).normalize()
        const l=r(.038,.074)*(1-.053*k),w=r(.0023,.0048)
        const end=o.clone().addScaledVector(axis,l).add(radial(b,l*.49))
        const side=radial(b+PI/2,w),gain=r(.75,1.1)
        const root=point(o,stalk,.67,0,0,2)
        for(const f of [.44,.69]){
          const mid=o.clone().lerp(end,f)
          point(mid.clone().sub(side),husk,.89*gain,-1,f,3)
          point(mid.clone().add(side),husk,1.13*gain,1,f,3)
        }
        point(end,husk,1.09*gain,0,1,3)
        indices.push(root,root+1,root+2)
        join(root+1,root+3)
        indices.push(root+3,root+5,root+4)
      }
    }
  }

  if(kind==='fern')fern()
  else if(kind==='grass')grass()
  else throw new RangeError('Unknown foliage kind')
  const geometry=new T.BufferGeometry()
  for(const [name,data] of [['position',xyz],['color',rgb],['detail',detail]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(data,3))
  geometry.setIndex(indices)
  geometry.computeBoundingBox()
  const scale=1/geometry.boundingBox.max.y
  geometry.scale(scale,scale,scale)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  geometry.boundingSphere.radius+=.12
  return geometry
}

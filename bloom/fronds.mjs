// One reusable, metre-high template per habit. All geometry is in local space.
// The material receives (distance across the midrib, length, tissue) in detail.
const {PI,cos,sin,sqrt,min,max}=Math
const turn=PI*(3-sqrt(5))

export function foliage(T,kind,variant=0,compact=false,close=false){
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
    const count=compact?7:9,steps=compact?9:13
    const sweep=r(-.32,.32)
    const spread=[.93,1.14,.89,1.06][habit],breadth=[.94,1.07,.81,1.18][habit]
    const old=colour([0x295232,0x41552b,0x214a38,0x355435][habit])
    const young=colour([0x85ab53,0xaeba5a,0x6f9e61,0x86ac50][habit])
    const petiole=colour(0x8c9146),dry=colour(0x9b6938)
    for(let k=0;k<count;k++){
      const age=(k+r(.06,.94))/count
      const a=k*turn+r(-.44,.44)+habit*.41
      const lean=r(-.56,.56),twist=r(-1,1),roll=r(-.63,.63)
      const angle=.082+.26*age,arc=min(2.42,(.89+1.8*age)*spread+r(-.31,.31))
      const L=(.89+.24*sin(age*PI))*r(.81,1.17)
      const tone=old.clone().lerp(young,.7*(1-age)**1.72+r(.009,.17))
      const ageSpots=max(0,age-.39)**2
      tone.lerp(dry,ageSpots*r(.12,.73))
      // A curving rachis tips under the weight of the outer pinnae.
      // The degree of uncurling differs even within the same crown.
      const path=[radial(a,.062*age)]
      const hook=r(.15,.89)*(1-age),pitch=r(.93,1.48)
      for(let i=1;i<=steps;i++){
        const f=(i-.5)/steps,b=angle+arc*f**pitch+hook*f**5
        const heading=a+lean*f+.155*sin(f*5.1+k)
        const p=path[i-1].clone().add(radial(heading,L*sin(b)/steps,L*cos(b)/steps))
        p.x+=sweep*max(0,p.y)/steps
        path.push(p)
      }
      stem(path,.0078-.0018*age,petiole.clone().lerp(dry,age**2),.84,radial(a+PI/2,1))
      const gain=r(.86,1.07)*(1.14-.33*age)
      const pairs=Math.round((compact?13:17)*r(.82,1.07))
      const bare=r(.14,.29),space=(1-bare)*L/pairs
      const frondWidth=r(.135,.204)*breadth,arch=r(.06,.37)
      const phase=r(0,2*PI),lift=r(-.16,.23),cup=r(.14,.29)
      for(let j=0;j<pairs;j++)for(let side=-1;side<=1;side+=2){
        // Open gaps, staggered ranks and occasional damaged lower leaflets.
        if(j<pairs*.77&&r()<.013+.135*ageSpots)continue
        const u=(j+(side>0?.26:.69)+r(-.18,.18))/pairs
        const t=bare+(1-bare)*(1.15*u-.15*u*u)
        const origin=sample(path,t)
        const dir=sample(path,min(1,t+.032)).sub(sample(path,t-.032)).normalize()
        const cross=radial(a+lean*t+PI/2,1)
        cross.addScaledVector(dir,-cross.dot(dir)).normalize()
        cross.applyAxisAngle(dir,roll+twist*t+.28*sin(7*t+phase))
        const up=cross.clone().cross(dir)
        const profile=sin(PI*(.048+.952*u))**.71
        const damaged=r()<.018+.17*ageSpots
        const length=frondWidth*profile*(1.21-.52*u)*(damaged?r(.31,.69):r(.84,1.14))
        const w=min(space*(.454-.167*u)*r(.81,1.12),length*.225)
        const tilt=lift+r(.07,.42)-.44*age+.11*sin(j*1.7+phase)
        const forward=arch+.52*u+r(-.13,.08)
        const fade=gain*r(.81,1.17)*(.77+.26*u)
        const dye=tone.clone().lerp(young,r(.007,.12))
        if(damaged)dye.lerp(dry,r(.16,.64))
        const sections=length>.118?(compact?5:6):length>.066?(compact?4:5):3
        const curl=r(.22,.57),hook=r(.06,.33),fold=r(-.54,.63)
        function centre(f){
          return origin.clone().addScaledVector(cross,side*length*f)
            .addScaledVector(dir,length*f*(forward+hook*f))
            .addScaledVector(up,length*f*(tilt+curl*(.53-f)))
        }
        // Keep the same random stream for both meshes, including the
        // smallest terminal pinnae. Switching detail must not move a frond.
        const variation=[]
        for(let i=0;i<sections*2;i++)variation.push(r(-1,1))
        const tip=damaged||ageSpots>r()?dye.clone().lerp(dry,r(.16,.72)):dye
        const root=point(origin,dye,.59*fade,0,0,9)
        let last
        const split=close&&length>.043
        // A gently folded lance with a rolled margin at distance. Near
        // the eye, the same path forms the slender rib and terminal blade.
        const rings=split?4:sections
        for(let i=0;i<rings;i++){
          const f=split?[.074,.37,.67,.817][i]:(i+.62)/(sections+.12)
          const mid=centre(f),next=xyz.length/3
          const half=split?w*[.118,.10,.157,.39][i]:
            w*.87*(1-.69*f*f)*sin(PI*(.11+.89*f))**.43
          for(let edge=-1;edge<=1;edge+=2){
            const h=half*(1+.066*variation[(2*i+(edge+1)/2)%variation.length])
            const p=mid.clone().addScaledVector(dir,edge*h)
              .addScaledVector(cross,-side*edge*h*(forward+2*hook*f))
              .addScaledVector(up,h*(edge*(fold+.48-.83*f)-cup+.074*sin(16*f+j)))
            point(p,dye,fade*(.74+.41*f+.073*edge),edge,f,9)
          }
          if(i)join(last,next)
          else indices.push(root,next,next+1)
          last=next
        }
        const end=point(centre(1),tip,1.14*fade,0,1,9)
        indices.push(last,end,last+1)
        if(!split)continue
        // True second-order divisions. The small blades part at their
        // bases and arch away from the rib in staggered opposite ranks.
        const ranks=length>.125?6:length>.081?5:length>.062?4:3
        for(let i=0;i<ranks;i++)for(let edge=-1;edge<=1;edge+=2){
          const h=variation[(2*i+(edge+1)/2)%variation.length]
          const f=.045+.68*(i+(edge>0?.26:.62)+h*.064)/ranks
          const along=cross.clone().multiplyScalar(side)
            .addScaledVector(dir,forward+2*hook*f)
            .addScaledVector(up,tilt+curl*(.53-2*f)).normalize()
          const out=dir.clone().addScaledVector(along,-along.dot(dir))
            .addScaledVector(up,fold+.48-.83*f).normalize().multiplyScalar(edge)
          const spread=w*(1.32-.66*f)*(1+.112*h)
          const extension=length*(.065+.106*f+.024*h)
          const half=min(.33*length/ranks,.43*spread)*(1-.16*f)
          // Attach to the rendered rib, not to its mathematical curve.
          const lo=f<.074?0:f<.37?.074:.37,hi=f<.074?.074:f<.37?.37:.67
          const base=centre(lo).lerp(centre(hi),(f-lo)/(hi-lo))
          const gain=fade*(.79+.24*f+.08*h)
          const start=point(base,dye,.74*gain,0,0,9)
          for(let m=0;m<2;m++){
            const t=m?.78:.306
            const p=base.clone().addScaledVector(out,spread*t)
              .addScaledVector(along,extension*t*(.79+.21*t))
              .addScaledVector(up,spread*t*(.3+.19*h-.46*t))
            const width=half*(m?.61:1)
            for(let side=-1;side<=1;side+=2){
              const q=p.clone().addScaledVector(along,side*width)
                .addScaledVector(out,-side*width*(.142+.19*t))
                .addScaledVector(up,width*(side*(.19-.37*t+.15*h)-cup))
              point(q,dye,gain*(.89+.22*t+.07*side),side,t,9)
            }
          }
          const end=base.addScaledVector(out,spread).addScaledVector(along,extension)
            .addScaledVector(up,spread*(.19*h-.16))
          point(end,dye,1.19*gain,0,1,9)
          indices.push(start,start+1,start+2)
          join(start+1,start+3)
          indices.push(start+3,start+5,start+4)
        }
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
    // In each tuft, leaves share a few tillers and a prevailing lean.
    // Senescent outer blades curl much further than the new central shoots.
    const count=compact?45:58
    const green=colour([0x697940,0x827537,0x466640,0x777932][habit])
    const light=colour([0xb9bd78,0xd4b56b,0x94b367,0xb8a454][habit])
    const dry=colour([0xc3a469,0xcd9554,0xc7b47d,0xb88453][habit])
    const bronze=[.28,.76,.08,.47][habit],spread=[1,.89,.77,1.12][habit]
    const wind=r(.07,.22),bearing=r(0,2*PI)
    const tillers=Array.from({length:9},(_,i)=>({
      a:i*turn+r(-.34,.34),radius:r(.03,.12),length:r(.77,1),twist:r(-.77,.77)
    }))
    for(let i=0;i<count;i++){
      const tuft=tillers[i%tillers.length],age=(i+r())/count
      const a=tuft.a+r(-.61,.61),L=tuft.length*r(.76,1.07)*(1-.21*age**3)
      const base=r(.02,.23)+age*.35*spread
      const bend=(.27+age*r(1.68,2.67))*spread
      // Spend extra segments along tightly curved tips, not the sheaths.
      const steps=(compact?3:4)+Math.floor(bend*1.22)
      const roll=r(-1.9,1.9),twist=tuft.twist+r(-.54,.54),pitch=r(1.08,1.65)
      const width=r(.0027,.0064)*(1-.31*age)*(compact?1.08:1)
      const p=radial(tuft.a,tuft.radius*(.4+.6*age))
      const tone=green.clone().lerp(light,r(.04,.43)).lerp(dry,bronze*age)
      const weather=r(.27,.84)*age+.11,fade=r(.49,.93)
      const gain=r(.68,1.13)
      let last,prev=0
      for(let j=0;j<=steps;j++){
        const f=(j/steps)**.82
        if(j){
          const t=(f+prev)*.5,b=base+bend*t**pitch,ds=L*(f-prev)
          p.add(radial(a+twist*t,ds*sin(b),ds*cos(b)))
          p.add(radial(bearing,wind*t*ds))
          p.y=max(p.y,.014)
        }
        prev=f
        const dye=tone.clone().lerp(dry,weather*max(0,(f-fade)/(1-fade)))
        if(j===steps){
          const tip=point(p,dye,gain*1.22,0,1,5)
          indices.push(last,tip,last+1)
        }else{
          const b=base+bend*f**pitch,az=a+twist*f
          const across=radial(az+PI/2,1).applyAxisAngle(radial(az,sin(b),cos(b)),roll*f+.46*twist)
          const w=width*(1-f**1.62),next=xyz.length/3
          for(let edge=-1;edge<=1;edge+=2)
            point(p.clone().addScaledVector(across,edge*w),dye,
              gain*(.23+.94*sqrt(f))*(1+.19*edge),edge,f,5)
          if(j)join(last,next)
          last=next
        }
      }
    }
    // Open, nodding panicles. A fine pedicel carries a pair of papery
    // spikelets whose unequal awns fan away from the axis of the culm.
    const stalk=green.clone().lerp(dry,.55)
    const husk=colour([0xddc88c,0xe6c287,0xd7d49b,0xe1b478][habit])
    const heads=compact?2:3,n=compact?5:6,branches=compact?8:9
    for(let i=0;i<heads;i++){
      const a=turn*i+r(-.68,.68),h=r(.83,1.03),reach=r(.16,.49),path=[]
      const droop=r(.17,.52),span=r(.19,.31)
      for(let j=0;j<=n;j++){
        const t=j/n
        path.push(radial(a,reach*t**2,h*t*(1+droop*(1-t))).add(radial(bearing,wind*t*t)))
      }
      stem(path,.00265,stalk,.91,radial(a+PI/2,1))
      for(let k=0;k<branches;k++){
        const f=(k+r(.12,.81))/branches,t=1-span*(1-f)
        const o=sample(path,t),axis=sample(path,min(1,t+.026)).sub(o).normalize()
        const b=k*turn+a+r(-.41,.41)
        const out=radial(b,1)
        out.addScaledVector(axis,-out.dot(axis)).normalize()
        const across=axis.clone().cross(out)
        const l=r(.057,.106)*(1-.66*f)
        const fork=o.clone().addScaledVector(axis,l*.68).addScaledVector(out,l*r(.41,.94))
        const root=point(o.clone().addScaledVector(across,-.00084),stalk,.74,-1,0,2)
        point(o.clone().addScaledVector(across,.00084),stalk,.84,1,0,2)
        point(fork,stalk,.98,0,1,2)
        indices.push(root,root+2,root+1)
        for(let side=-1;side<=1;side+=2){
          const length=r(.028,.067)*(1-.37*f),width=r(.0015,.0029)
          const tip=fork.clone().addScaledVector(axis,length)
            .addScaledVector(out,length*r(-.11,.44)).addScaledVector(across,side*length*r(.1,.46))
          const mid=fork.clone().lerp(tip,r(.23,.42)),gain=r(.77,1.03)
          const edge=across.clone().addScaledVector(out,side*.86).normalize()
          const seed=point(fork,stalk,.91*gain,0,0,6)
          point(mid.clone().addScaledVector(edge,-width),husk,.85*gain,-1,.32,6)
          point(mid.clone().addScaledVector(edge,width),husk,1.1*gain,1,.32,6)
          point(tip,husk,1.15*gain,0,1,6)
          indices.push(seed,seed+1,seed+2,seed+1,seed+3,seed+2)
        }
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

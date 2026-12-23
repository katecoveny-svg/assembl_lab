import * as T from 'three'
import {random} from './random.mjs'
const {sin,cos,PI}=Math
const V=(x,y,z)=>new T.Vector3(x,y,z)
const radial=(a,h,r)=>V(r*cos(a),h,r*sin(a))
const C=n=>new T.Color(n)

// Each specimen is one indexed mesh. Leaves, flower racemes and branches
// share vertex colours, never camera-facing planes or cutout textures.
// A room full of individual leaves and florets is costly at garden scale.
// The optional border profile keeps folded leaves, branches and rosettes
// but joins the smallest structures into sprays at their viewing distance.
// The normal close-study profile is unchanged.
export function plant(kind,seed,age,month,detailed=false,border=false,courtyard=false,mappedBark=false) {
  let rand=random(Math.imul(seed+137,74149))
  const petals=random(Math.imul(seed+271,15731))
  const xyz=[],rgb=[],index=[],woody=[]
  const barkUV=mappedBark?[]:null,seams=[]
  const ribs=detailed&&['Harakeke','Tī kōuka'].includes(kind)?[]:null
  // Give inflorescences their own random stream. A season change must
  // leave every branch and leaf in place. Negative tissue marks petals,
  // fruit and flower stems so neither wood grain nor leaf tint affects them.
  function flower(draw){
    if(!courtyard){draw();return}
    const previous=rand,start=woody.length
    rand=petals
    draw()
    rand=previous
    woody.fill(-1,start)
  }
  function vertex(p,color,light=1){
    woody.push(0)
    if(barkUV)barkUV.push(0,0)
    if(ribs)ribs.push(0,0,0)
    xyz.push(p.x,p.y,p.z)
    rgb.push(color.r*light,color.g*light,color.b*light)
    return xyz.length/3-1
  }
  function join(i,j,k,l){index.push(i,j,k,k,j,l)}
  function stem(base,end,r1,r2,color,sides=5){
    if(border&&r1<.02)sides=3
    const axis=end.clone().sub(base).normalize()
    const u=axis.clone().cross(V(0,0,1)).normalize(),v=u.clone().cross(axis)
    const start=xyz.length/3
    for(let j=0;j<sides;j++){
      const a=2*PI*j/sides,dir=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a))
      const t=.7+.48*rand()
      const i=vertex(base.clone().addScaledVector(dir,r1),color,t)
      vertex(end.clone().addScaledVector(dir,r2),color,t)
      if(courtyard)woody[i]=woody[i+1]=-1
      const next=j===sides-1?start:i+2
      join(i,i+1,next,next+1)
    }
  }
  // Curve along a tapered centreline. Adjacent rings share vertices and
  // their local frame is transported along the arc to avoid twisted elbows.
  function limb(points,base,tip,col,flared=false){
    const path=new T.CatmullRomCurve3(points)
    const steps=border?(base>.06?10:base>.022?5:3):base>.06?26:base>.022?12:6
    const sides=border?(base>.06?12:base>.022?6:4):base>.06?28:base>.022?13:7
    const phase=rand()*PI*2
    if(mappedBark){
      // Preserve the nursery seed stream, including the old colour jitter.
      for(let i=0;i<(steps+1)*sides;i++)rand()
      const n=flared?Math.max(steps,26):base>.045?Math.max(steps,10):steps
      const repeats=kind==='Tī kōuka'?3:kind==='Kōhūhū'?2:1
      const ring=flared?Math.max(sides,24):Math.max(sides,base>.045?10:6)
      const frame=path.computeFrenetFrames(n,false)
      const length=path.getLength(),period=Math.max(.28,2*PI*base)
      for(let k=0;k<=n;k++){
        const t=k/n,p=path.getPointAt(t),foot=Math.exp(-t*9)
        const flare=flared?.89*foot:.29*Math.exp(-((t-.09)**2)*90)
        // Recess the first ring into the parent limb. The swollen collar
        // must not leave a flat cut visible when viewed from underneath.
        const junction=kind==='Tī kōuka'?.88:.53
        const radius=(base*(1-t+flare)+tip*t)*(!flared&&k===0?junction:1)
        const start=woody.length
        for(let j=0;j<=ring;j++){
          const a=(j%ring)*2*PI/ring
          const ridge=.064*sin(3*a+phase-2*t)+.049*sin(5*a-phase+.7*sin(9*t))
          const toe=flared?.21*foot*sin(a*6+phase):0
          // Vertical flutes persist into the fork. Localised knots break
          // the outline of older limbs without ridging the entire trunk.
          const collar=flared||base>.045?.19*Math.exp(-10*(1-cos(a+phase))-230*(t-.51-.17*sin(phase))**2):0
          const r=radius*(1+ridge+toe+collar+.025*cos(a*2+13*t))
          const pos=p.clone().addScaledVector(frame.normals[k],cos(a)*r).addScaledVector(frame.binormals[k],sin(a)*r)
          const i=vertex(pos,col,(.96+ridge+toe-.8*collar)*(1-.41*foot))
          woody[i]=1
          barkUV[i*2]=repeats*j/ring+phase/(2*PI)+.025*sin(5*t+phase)+.03*sin(2*a-4*t)+.24*collar
          barkUV[i*2+1]=length*t/period*(kind==='Kōhūhū'?1.7:1)+phase*.37
          if(k&&j)join(i-ring-2,i-ring-1,i-1,i)
        }
        seams.push(start,start+ring)
        if(k===n){
          // Close exposed tips rather than showing a hollow tube in plan.
          const cap=vertex(p,col,.51)
          woody[cap]=1
          barkUV[cap*2]=barkUV[start*2]+.5
          barkUV[cap*2+1]=barkUV[start*2+1]+.05
          for(let j=0;j<ring;j++)index.push(start+j,start+j+1,cap)
        }
      }
      return
    }
    const frame=path.computeFrenetFrames(steps,false)
    for(let k=0;k<=steps;k++){
      const t=k/steps,p=path.getPointAt(t)
      const R=base*(1-t)+tip*t+(flared?base*.81*Math.exp(-t*9):0)
      const start=xyz.length/3
      for(let j=0;j<sides;j++){
        const a=j*2*PI/sides,furrow=sin(a*7+phase+t*5)*.08+sin(a*3-3*t)*.07
        const r=R*(1+furrow+.018*sin(31*t+a*2))
        const pos=p.clone().addScaledVector(frame.normals[k],cos(a)*r).addScaledVector(frame.binormals[k],sin(a)*r)
        const i=vertex(pos,col,.81+furrow+.18*rand())
        woody[i]=1
        if(k){
          const next=start+(j+1)%sides
          join(i-sides,next-sides,i,next)
        }
      }
    }
  }
  // A cupped leaf with a raised midrib. Tip and stem end in single points.
  function leaf(p,a,l,w,lift,color){
    const tilt=(rand()-.5)*.85
    const side=radial(a+PI/2,tilt,1)
    if(border){
      const tree=kind==='Kōhūhū'||kind==='Pōhutukawa'
      if(tree&&mappedBark){
        // Broader through the shoulder, with a downturn towards the tip.
        // Two differently pitched pairs replace the flat diamond silhouette.
        const len=l*(kind==='Kōhūhū'?1.79:1.52),half=w*(1.69+.23*sin(7*a))
        const start=vertex(p,color,.49)
        const q=p.clone().add(radial(a,len*(.31*lift+.093),.31*len))
        const v=p.clone().add(radial(a,len*(.75*lift+.074),.75*len))
        vertex(q.clone().addScaledVector(side,-half*.92),color,.76)
        vertex(q.addScaledVector(side,half*.92),color,.94)
        side.y+=.22*sin(a*2)
        vertex(v.clone().addScaledVector(side,-half*.82),color,1.13)
        vertex(v.addScaledVector(side,half*.82),color,.98)
        vertex(p.clone().add(radial(a,lift*len,len)),color,1.16)
        // Reuse the bark channel for leaf coordinates. Midrib at zero,
        // signed distance across the blade and fractional stem-to-tip.
        const root=2*start
        barkUV[root+2]=-.92;barkUV[root+4]=.92
        barkUV[root+3]=barkUV[root+5]=.31
        barkUV[root+6]=-.82;barkUV[root+8]=.82
        barkUV[root+7]=barkUV[root+9]=.75
        barkUV[root+11]=1
        index.push(start,start+1,start+2,start+1,start+3,start+2,start+3,start+4,start+2,start+3,start+5,start+4)
        return
      }
      const width=w*(tree?1.97:1.32)
      if(tree)l*=1.38
      const base=vertex(p,color,.53)
      const mid=p.clone().add(radial(a,l*(lift*.55+.11),l*.55))
      const x=vertex(mid.clone().addScaledVector(side,-width),color,.77)
      const y=vertex(mid.clone().addScaledVector(side,width),color,.98)
      const end=vertex(p.clone().add(radial(a,lift*l,l)),color,1.12)
      // Fold the nearest broad leaves over a raised centre vein. Leave
      // the many thousands of small, distant tree leaflets on two faces.
      if(courtyard && kind==='Hebe'){
        const ridge=vertex(mid.clone().add(V(0,width*.34,0)),color,1.14)
        index.push(base,x,ridge,base,ridge,y,ridge,x,end,y,ridge,end)
      }else index.push(base,x,y,y,x,end)
      return
    }
    // Fine leaves are only millimetres across. Keep the fold but use
    // six triangles instead of twelve for these dense crowns.
    if(w<.017){
      const start=vertex(p,color,.48)
      const mid=p.clone().add(radial(a,l*(lift*.51+.1),l*.51))
      const left=vertex(mid.clone().addScaledVector(side,-w),color,.71)
      const ridge=vertex(mid.clone().add(V(0,w*.36,0)),color,1.21)
      const right=vertex(mid.clone().addScaledVector(side,w),color,.86)
      const far=p.clone().add(radial(a,l*(lift*.83+.067),l*.83))
      const a1=vertex(far.clone().addScaledVector(side,-w*.54),color,1.05)
      const a2=vertex(far.clone().addScaledVector(side,w*.54),color,.93)
      const tip=vertex(p.clone().add(radial(a,lift*l,l)),color,1.13)
      index.push(start,left,ridge,start,ridge,right,left,a1,ridge,ridge,a1,a2,ridge,a2,right,a1,tip,a2)
      return
    }
    let prev=vertex(p,color,.47)
    for(let j=1;j<=3;j++){
      const t=j*.25
      const q=p.clone().add(radial(a,l*t*(lift+.49*(1-t)),t*l))
      const width=w*sin(PI*t)**.65*(1+.085*sin(18*t+a))
      const edge=vertex(q.clone().addScaledVector(side,-width),color,.6+.35*t)
      vertex(q.clone().add(V(0,width*.29,0)),color,1.12+.28*t)
      vertex(q.clone().addScaledVector(side,width),color,.66+.46*t)
      if(j===1)index.push(prev,edge,edge+1,prev,edge+1,edge+2)
      else for(let b=0;b<2;b++)join(prev+b,edge+b,prev+b+1,edge+b+1)
      prev=edge
    }
    const tip=vertex(p.clone().add(radial(a,lift*l,l)),color,1.1)
    index.push(prev,tip,prev+1,prev+1,tip,prev+2)
  }
  function sprig(p,a,length,color){
    const top=p.clone().add(radial(a,length,length*.42))
    stem(p,top,.0028,.0008,green,6)
    if(border){
      // A dense, tapering raceme: open four-petalled florets below, tight buds at the tip.
      const count=46,axisUp=top.clone().sub(p).normalize()
      for(let i=0;i<count;i++){
        const t=i/count,o=p.clone().lerp(top,.06+.94*t),angle=i*2.39996
        const reach=(.0125-.0085*t**1.6)*(.86+.28*rand()),out=radial(angle,.20,1).normalize()
        const c=o.clone().addScaledVector(out,reach),side=radial(angle+PI/2,0,1)
        if(t>.80){
          const b=vertex(o,color,.62),w=.0026
          vertex(c.clone().addScaledVector(side,-w),color,.86);vertex(c.clone().addScaledVector(side,w),color,.98)
          vertex(c.clone().addScaledVector(axisUp,.0052),color,1.06);index.push(b,b+1,b+2,b+2,b+1,b+3)
          continue
        }
        const size=(.0069-.0026*t)*(.85+.3*rand()),roll=rand()*PI,heart=vertex(c,color,.60)
        for(let m=0;m<4;m++){
          const a=roll+m*PI/2,dir=(u,k)=>c.clone().addScaledVector(side,k*Math.cos(u)).addScaledVector(axisUp,k*sin(u))
          const n=vertex(dir(a-.52,size*.74).addScaledVector(out,.0010),color,.98)
          vertex(dir(a+.52,size*.74).addScaledVector(out,.0010),color,1.08)
          vertex(dir(a,size*1.12).addScaledVector(out,-.0012),color,1.18)
          index.push(heart,n,n+1,n+1,n,n+2)
        }
      }
      return
    }
    for(let j=0;j<20;j++){
      const q=p.clone().lerp(top,j/20),angle=j*2.4
      const r=.0115-j*.00028
      const dir=radial(angle,.6,1),side=radial(angle+PI/2,0,1)
      const centre=q.clone().addScaledVector(dir,r)
      const aperture=vertex(centre,color,.56)
      const base=vertex(q,color,.65)
      for(let m=0;m<12;m++){
        const theta=m*PI/6
        const reach=r*(m%3===0?.34:.79)
        const petal=centre.clone().addScaledVector(side,cos(theta)*reach)
        petal.y+=sin(theta)*reach
        petal.addScaledVector(dir,reach*.46)
        const edge=vertex(petal,color,1.17)
        const next=aperture+2+(m+1)%12
        index.push(aperture,edge,next,base,next,edge)
      }
    }
  }
  const bloom=month===12||month<=2
  // Indicative NZ flowering windows, with sparse shoulders. Keep the full
  // December display, including the established rock daisy planting.
  const flowers=courtyard?flowering(kind,month):Number(bloom)
  const bark=C(kind==='Kōhūhū'?0x9c9988:0x827f73),green=C(0x365132)
  function crown(origin,a,span,pohutukawa){
    const out=origin.clone().add(radial(a,.16+rand()*.51,span))
    const elbow=origin.clone().lerp(out,.43).add(radial(a+PI/2,-.09,.13))
    limb([origin,elbow,out],mappedBark?.029:.043,mappedBark?.008:.012,bark)
    // Alternate dark twigs and folded, rippled blades. Keep the brighter
    // tips on the outside of the crown and shade the wood at junctions.
    const twig=C(pohutukawa?0x665d46:0x332d2b)
    const shoots=mappedBark?(pohutukawa?6:7):9
    for(let j=0;j<(border?shoots:pohutukawa?17:26);j++){
      const angle=j*2.4+.4*rand()
      const tip=out.clone().add(radial(angle,rand()*.69-.32,.13+.36*rand()))
      if(mappedBark)tip.y+=.17*sin(j*3.4+a)
      const joint=out.clone().lerp(tip,.53).add(radial(angle+1.57,.03,.045))
      stem(out,joint,.007,.0038,twig)
      stem(joint,tip,.0038,.0012,twig)
      for(let d=-1;d<=1;d++){
        const root=d?joint:out
        const end=d?joint.clone().add(radial(angle+d*1.19,.21*rand()-.09,.12+rand()*.13)):joint
        if(d)stem(root,end,.0025,.0009,twig,4)
        const leaves=border?5:pohutukawa?6:9
        for(let k=0;k<leaves;k++){
          const pair=courtyard&&pohutukawa
          const u=pair?(.79+Math.floor(k/2))/Math.ceil(leaves/2):(k+.6)/leaves
          const q=root.clone().lerp(end,u)
          const phi=pair?angle+d*1.19+Math.floor(k/2)*PI*.5+(k%2)*PI+.15*rand():
            angle+d*1.19+(k%2?1:-1)*(1.28-.68*u)+rand()*.57
          const blade=C(u>.79&&rand()<.58?0x8eae4d:rand()<.43?0x44682b:0x203d27)
          blade.multiplyScalar((.52+.76*rand())*(d?1.2:.68))
          const len=pohutukawa?.064+.046*rand():.059+.022*rand()
          leaf(q,phi,len,pohutukawa?.023:.015,rand()-.44,blade)
        }
      }
      const tips=border?5:9
      for(let k=0;k<tips;k++){
        const u=(k+1)/tips
        leaf(joint.clone().lerp(tip,u),angle+k*2.4,pohutukawa?.083:.065,pohutukawa?.022:.011,rand()-.54,C(u>.8?0x83a539:0x446a35))
      }
      if(pohutukawa&&flowers)flower(()=>{
        if(rand()>=.32*flowers)return
        const red=C(rand()<.5?0xe33123:0xb21531)
        for(let k=0;k<(border?12:25);k++){
          const v=tip.clone().add(radial(k*2.4,.018+.063*rand(),.02+.055*rand()))
          stem(tip,v,border&&!mappedBark?.0032:.0018,.0008,red,3)
        }
      })
    }
  }
  // Courtyard trees are viewed from below as well as in plan. Carry
  // foliage along the boughs, with each shoot starting on its parent arc.
  function coastalTree(spreading){
    const shape=random(Math.imul(49309,seed+511))
    const wind=shape()*PI*2,drift=spreading?.46:.19
    const lean=radial(wind,0,drift*(.67+.58*shape()))
    const axis=[
      V(0,-.07,0),
      radial(wind+1.21,.39,.092),
      lean.clone().multiplyScalar(.73).add(radial(wind-.73,.91,.11)),
      lean.clone().add(radial(wind+1.45,1.42,.21)),
      lean.clone().multiplyScalar(1.18).add(radial(wind+.54,spreading?1.85:2.23,.14))
    ]
    const trunk=new T.CatmullRomCurve3(axis),girth=spreading?.148:.114
    limb(axis,girth,.044,bark,true)
    for(let j=0;j<6;j++){
      const a=wind+j*2.4+.41*shape()
      const reach=(.41+.29*shape())*(spreading?1:.77)
      limb([trunk.getPoint(.09+.13*shape()),radial(a,.063,.17),
        radial(a+.19,.022,reach*.68),radial(a-.15,-.055,reach)],.078-.005*j,.009,bark)
      const root=trunk.getPoint(.31+.109*j+.04*shape())
      const span=(spreading?1.59:.89)*(.79+.3*shape())*(1-.065*j)
      const altitude=(spreading?.68:.91)+.64*shape()-.061*j
      const direction=a+.26*sin(4*j+wind)
      const points=[root,
        root.clone().add(radial(direction+.26,altitude*.29,.21*span)),
        root.clone().add(radial(direction-.13,altitude*(.32+.33*shape()),.56*span)),
        root.clone().add(radial(direction+.05,altitude*.78,.79*span)),
        root.clone().add(radial(direction,altitude,span))]
      const bough=new T.CatmullRomCurve3(points)
      limb(points,(spreading?.091:.076)-j*.006,.025,bark)
      for(let i=0;i<4;i++){
        const node=bough.getPoint(.35+.209*i)
        const side=i%2?-1:1
        crown(node,direction+side*(.52+1.17*shape()),.23+.29*shape(),spreading)
      }
      if(spreading)crown(points[4],direction+.38*shape(),.37,spreading)
    }
    for(let i=0;i<4;i++)crown(trunk.getPoint(.81+i*.063),wind+i*2.4,.39,spreading)
  }
  function tree(spreading){
    if(mappedBark)return coastalTree(spreading)
    const fork=V(.05,1.29+rand()*.18,0)
    const waist=V(-.058,.41,.036)
    const axis=fork.clone().add(V(-.11,.61,.095))
    limb([V(0,-.08,0),waist,V(.018,.79,.02),fork,axis],.105,.045,bark,true)
    for(let i=0;i<6;i++){
      const a=i*2.4+rand()*.27,run=(spreading?1.63:.84)*(.62+.5*rand())
      const root=fork.clone().lerp(axis,i*.19)
      const high=.32+rand()*.68
      const finish=root.clone().add(radial(a,high,run))
      limb([root,root.clone().add(radial(a+.38,.2,run*.19)),
        root.clone().add(radial(a-.16,high*.64,run*.71)),finish],.069-i*.005,.028,bark)
      for(let k=-1;k<2;k++)crown(finish,a+k*1.48,.21+rand()*.36,spreading)
      if(!spreading){
        // Laterals at the shoulder of the fork fill the lower silhouette.
        const shoulder=root.clone().lerp(finish,.68).add(radial(a-.86,-.09,.16))
        limb([root,root.clone().lerp(shoulder,.41).add(V(.033,-.038,0)),shoulder],.03,.013,bark)
        crown(shoulder,a-.51,.28,false)
        crown(shoulder,a+.65,.36,false)
        if(!border){
          crown(shoulder,a+1.04,.32,false)
          crown(finish,a-.65,.29,false)
        }
      }
      const base=radial(a,-.034,.47)
      limb([V(0,.23,0),radial(a,.044,.16),base],.068,.015,bark)
    }
    crown(axis,1.8,.2,spreading)
    crown(axis,4.8,.3,spreading)
  }
  // Paper-thin folded bracts surround a pale tube. Break up the
  // repeated spiral pattern by varying each bract and drooping the tip.
  function blossom(tip,base,scale){
    if(border){
      const bract=C(rand()<.45?0xc45467:0xb43a56)
      for(let j=0;j<3;j++)leaf(tip,base+j*2.094,scale*1.28,scale*.33,.63+rand()*.44,bract)
      stem(tip,tip.clone().add(V(0,scale*.87,0)),.004,.006,C(0xffe7b8),3)
      return
    }
    const pick=Math.floor(rand()*5)
    const paper=C([0xa74557,0xc45467,0x902b4e,0xcb756d,0x8e3653][pick])
    for(let petal=0;petal<3;petal++){
      const angle=base+2.094*petal+rand()*.28
      const l=scale*(.76+.48*rand()),w=l*(.38+rand()*.1)
      const cross=radial(angle+PI*.5,rand()-.5,1)
      const lean=.16+rand()*1.01
      const root=vertex(tip,paper,.48)
      let prev
      for(let step=0;step<3;step++){
        const t=[.26,.55,.82][step],span=w*[.79,1,.51][step]
        const q=tip.clone().add(radial(angle,l*t*(lean+.61*(1-t)),l*t))
        const edge=vertex(q.clone().addScaledVector(cross,-span),paper,.54+.4*t)
        vertex(q.clone().add(V(0,.29*span,0)),paper,.94+.34*t)
        vertex(q.clone().addScaledVector(cross,span),paper,.77+.39*t)
        if(!step)index.push(root,edge,edge+1,root,edge+1,edge+2)
        else for(let j=0;j<2;j++)join(prev+j,edge+j,prev+j+1,edge+j+1)
        prev=edge
      }
      const last=vertex(tip.clone().add(radial(angle,l*lean,l)),paper,1.09)
      index.push(prev,last,prev+1,prev+1,last,prev+2)
    }
    const tube=tip.clone().add(radial(base,scale*.71,scale*.15))
    stem(tip,tube,.0014,.003,C(0xf0dfae),4)
  }
  function vine(){
    for(let j=0;j<(border?11:15);j++){
      const a=j*2.4,end=radial(a,.57+.68*rand(),.35+.37*rand())
      const mid=end.clone().multiplyScalar(.56).add(V(0,.12,0))
      limb([V(0,0,0),mid,end],.013,.003,bark)
      if(j%3===1){
        const tail=end.clone().add(radial(a,-.39-rand()*.54,.22))
        tail.z+=.26
        stem(end,tail,.006,.002,green,5)
        const nodes=border?18:detailed?26:37
        for(let b=0;b<nodes;b++){
          const q=end.clone().lerp(tail,b/nodes)
          if(detailed){
            leaf(q,b*2.4+.6*rand(),.086+.054*rand(),.034,.71*rand()-.3,C(rand()<.5?0x49613d:0x2e4531))
            if(flowers)flower(()=>{if(rand()<.58*flowers)blossom(q,b*2.4,.044)})
          }else{
            leaf(q,b*2.4,.15,.048,.22,C(0x226530))
            if(bloom)for(let k=0;k<3;k++)leaf(q,b*2.4+k*.48,.088,.043,.4+rand(),C(k===1?0xf41a85:0xba005c))
          }
        }
      }
      for(let k=0;k<12;k++){
        const u=k/12,q=mid.clone().lerp(end,u)
        const tip=q.clone().add(radial(k*2.4,.19*rand()-.065,.28*rand()))
        stem(q,tip,.003,.001,green,3)
        if(detailed){
          for(let b=0;b<5;b++)leaf(q.clone().lerp(tip,b*.24),b*2.4+.46*rand(),.075+.045*rand(),.036,.04+.65*rand(),C(rand()<.4?0x4e6745:0x364b2d))
          if(courtyard){
            if(flowers)flower(()=>{if(rand()<.77*flowers)blossom(tip,k,.046)})
          }else if((bloom||month===3||month===11)&&rand()<.77)blossom(tip,k,.046)
          continue
        }
        for(let b=0;b<5;b++)leaf(q.clone().lerp(tip,b*.24),b*2.4,.10,.043,.27,C(0x38713b))
        if(bloom||month===3||month===11){
          const pink=C([0xe31073,0xdb0060,0xfc389a,0xba0965][Math.floor(rand()*4)])
          for(let b=0;b<3;b++)leaf(tip,k+b*2.094,.053,.033,.5+rand(),pink)
        }
      }
    }
  }
  function spire(){
    const h=3.2+rand()*.9
    stem(V(0,0,0),V(0,h,0),.063,.001,bark,12)
    for(let j=0;j<(border?360:710);j++){
      const u=.055+.93*rand(),a=j*2.3999
      const p=V(0,u*h,0),radius=(.16+rand()*.083)*sin(PI*u)**.4*(1.2-u*.64)
      const end=p.clone().add(radial(a,.14+rand()*.17,radius))
      const c=C(0x1f4b2f).multiplyScalar(.49+rand()*1.25)
      stem(p,end,.005,.001,c,3)
      for(let b=0;b<8;b++){
        const start=p.clone().lerp(end,b*.135)
        const angle=a+(b%2?1:-1)*(.53+rand()*.46)
        const size=.034+.043*rand()
        leaf(start,angle,size,.016,1.8,c)
      }
    }
  }
  // Marlborough rock daisy. Basal rosettes, thick silver leaves, yellow discs.
  if(kind==='Marlborough rock daisy'){
    const silver=C(0x9aab98),ivory=C(0xf3eedc),gold=C(0xffba12)
    for(let k=0;k<8;k++){
      const o=radial(k*2.4,.08+rand()*.13,rand()*.28)
      stem(V(0,0,0),o,.018,.012,green)
      for(let i=0;i<(border?11:14);i++){
        const angle=i*2.4+k, length=.083+rand()*.107
        const start=xyz.length/3,tilt=rand()*.74+.3
        const upper=C(i<6?0x5b7651:0x70856b)
        const cross=radial(angle+PI/2,.44*sin(k+i),1)
        if(border){
          // A thick, leathery oval blade, folded along its pale midrib.
          for(let j=0;j<=6;j++){
            const t=j/6
            const q=o.clone().add(radial(angle,length*t*(tilt+.52-.91*t),length*t))
            const width=.045*Math.pow(Math.max(0,sin(Math.max(.03,t)**1.25*PI)),.60)+.0015
            for(let m=-1;m<=1;m++){
              const point=q.clone().addScaledVector(cross,width*m);point.y+=width*.20*Math.abs(m)
              const n=vertex(point,m===0?silver:upper,(.46+.58*t)*(m===0?1.12:m>0?1.02:.88))
              if(j&&m>-1)join(n-4,n-3,n-1,n)
            }
          }
          continue
        }
        for(let j=0;j<=9;j++){
          const t=j/9
          const q=o.clone().add(radial(angle,length*t*(tilt+.52-.91*t),length*t))
          const width=.044*Math.pow(Math.max(0,sin(t**1.36*PI)),.59)
          for(let m=-2;m<=2;m++){
            const point=q.clone().addScaledVector(cross,width*m*.5)
            point.y+=width*(.059*m*m+.09*sin(17*t+i)*m)
            const n=vertex(point,m===0||Math.abs(m)===2?silver:upper,(.48+t*.61)*(m===0?1.21:1))
            if(j&&m>-2)join(n-6,n-5,n-1,n)
          }
        }
      }
      if(!flowers)continue
      flower(()=>{
        for(let j=0;j<3;j++){
          if(flowers<1&&rand()>flowers)continue
          const tip=o.clone().add(radial(k+j*2,.19+rand()*.22,.12))
          const lean=.45*sin(k+j*4)
          stem(o,tip,.003,.002,silver)
          for(let i=0;i<28;i++){
            const a=i*PI/14
            const length=.032+rand()*.012,arch=.009*rand()-.005+length*lean*sin(a)
            const edge=radial(a+PI/2,lean*cos(a),1)
            if(border){
              // One short, tapered, two-sided ray per petal. The outer edge
              // arches to the sun and the gold disc remains a solid form.
              const mid=tip.clone().add(radial(a,.003+arch*.7,.73*length))
              const n=vertex(tip.clone().add(radial(a,.002,.009)),ivory,.70)
              vertex(mid.clone().addScaledVector(edge,.0043),ivory,1)
              vertex(mid.clone().addScaledVector(edge,-.0043),ivory,.91)
              const end=tip.clone().add(radial(a,arch,length))
              vertex(end.clone().addScaledVector(edge,.0026),ivory,1.10)
              vertex(end.clone().addScaledVector(edge,-.0026),ivory,1.02)
              index.push(n,n+1,n+2,n+1,n+3,n+2,n+2,n+3,n+4)
              continue
            }
            // A narrow ray floret, bent along the centre and rounded at its tip.
            const start=xyz.length/3
            for(let k=0;k<5;k++){
              const t=[.26,.58,.85,.969,1][k]
              const centre=tip.clone().add(radial(a,t*arch+.004*sin(PI*t),t*length))
              const radius=[.0017,.0037,.0047,.0035,.0009][k]
              vertex(centre.clone().addScaledVector(edge,radius),ivory,.94+.22*t)
              vertex(centre.clone().addScaledVector(edge,-radius),ivory,.74+.34*t)
              const n=start+2*k
              if(k)join(n-2,n-1,n,n+1)
            }
          }
          stem(tip,tip.clone().add(V(0,.009,0)),.017,.013,gold,12)
          stem(tip.clone().add(V(0,.009,0)),tip.clone().add(V(0,.012,0)),.013,0,gold,12)
        }
      })
    }
  }else if(kind==='Pōhutukawa'||kind==='Kōhūhū'){
    tree(kind==='Pōhutukawa')
  }else if(kind==='Bougainvillea'){
    vine()
  }else if(kind==='Italian cypress'){
    spire()
  }else if(kind==='Hebe'){
    for(let i=0;i<(border?29:35);i++){
      const angle=i*2.4,reach=rand()*.48
      const end=radial(angle,.4+rand()*.36-reach*.37,reach)
      stem(V(0,0,0),end,.008,.004,green,3)
      if(courtyard){
        // Seven opposite pairs, quarter-turned at each node. Internodes
        // shorten near the bud, where smaller blades stand more upright.
        for(let node=0;node<7;node++){
          const t=node/6,axis=angle+node*PI/2+.14*rand()
          const root=end.clone().multiplyScalar(.22+.76*(1-(1-t)**1.34))
          for(const sign of [0,PI]){
            const size=1-.37*t**3
            leaf(root,axis+sign,(.084+rand()*.034)*size,.019*size,.27+.69*t,
              C(t>.75?0x839449:rand()<.33?0x576c36:0x375431))
          }
        }
      }else for(let j=0;j<14;j++)leaf(end.clone().multiplyScalar(.24+j*.054),angle+j*1.58,.07+rand()*.05,.019,.62,C(rand()<.3?0x899c42:0x466334))
      if(flowers)flower(()=>{
        if(rand()<.78*flowers)sprig(end,angle,.09+rand()*.09,C(seed%4?0xfff6ed:0xc883b6))
      })
    }
  }else{
    const ti=kind==='Tī kōuka',carex=kind==='Carex testacea'
    const height=ti?1.05+rand()*1.38:0
    const lean=mappedBark&&ti?radial(seed*1.383,0,.14):V()
    const fork=V(.16,height,0).add(lean)
    if(ti)limb([V(0,0,0),V(.02,height*.5,-.05).addScaledVector(lean,.76),fork],.11,.062,bark,true)
    const axis=rand()*PI
    // Keep the flower and trunk seed stream stable as leaf shapes evolve.
    const fanShape=courtyard&&!!ribs,detail=fanShape&&random(seed*4369+83)
    for(let i=0;i<(ti?3:1);i++){
      const origin=ti?radial(i*2.094,height+.48+rand()*.43,.46):V(0,0,0)
      if(ti){
        const elbow=V(origin.x*.54,height+.26,origin.z*.56)
        if(mappedBark){
          const a=i*2.094+seed*1.13
          origin.add(radial(a,.23*sin(a),.19)).add(lean)
          elbow.add(radial(a+.93,.075*cos(a),.136)).add(lean)
        }
        limb([fork,elbow,origin],.06,.036,bark)
      }
      const count=carex?150:ti?96:57
      for(let j=0;j<count;j++){
        const u=j/count,a=ti||carex?j*2.4:axis+j%2*PI+rand()*.4+floorFan(j)
        const length=(carex?.63:ti?1.12:1.43)*(.68+rand()*.46)
        const color=C(carex?(rand()<.5?0xd79745:0x90813d):ti?0x789236:rand()<.5?0x455b31:0x838833).multiplyScalar(.63+rand()*.65)
        // Four offsets form a flax clump. Each has its own upright centre
        // and older outer pairings. Cabbage trees keep their spiral crown.
        const fan=Math.floor(j/15),pair=(j%15)/(fan===3?11:14)
        let lean,arc,reach,spread,skirt,center
        if(fanShape){
          const maturity=ti?u:pair
          center=ti?origin.clone():radial(axis+fan*2.4,-.012,fan ? .13 : 0)
          lean=.055+maturity*(ti?.71:.52)+.11*detail()
          arc=.15+maturity*(ti?2.03:1.81)+.27*detail()
          reach=length*(ti?1.02:1.12-.18*maturity)
          spread=.84+.27*detail()
          // Older cabbage-tree leaves hinge down around the base of a head.
          skirt=ti?Math.max(0,(maturity-.73)/.27):0
          color.lerp(C(ti?0xa3ad62:0x9ba156),.14*(1-maturity))
          if(maturity>.8)color.lerp(C(0x9d713d),(.15+.41*detail())*(maturity-.8)*5)
        }
        const lateral=radial(a+PI/2,0,1)
        function angleAt(t){
          const bend=lean+arc*t*(.38+.62*t)
          return skirt?bend+skirt*(1.13+1.84*(1-(1-t)**4)-bend):bend
        }
        for(let k=0;k<=9;k++){
          const t=k/9
          let curve=t*(.2+.96*u)+t*t*u*(ti?1.18:carex?.88:.65)
          if(fanShape){
            // Integrate the tangent along a fixed-length blade. Rotating
            // the entire tip around the base sends it through the lawn.
            curve=angleAt(t)
            if(k){
              const angle=angleAt((k-.5)/9)
              center.add(radial(a,reach/9*cos(angle),reach/9*sin(angle)))
            }
          }else center=origin.clone().add(radial(a,length*t*cos(curve),length*t*sin(curve)))
          const width=(carex?.006:ti?.021:.045)*(1-t**3)*(fanShape?spread*(.67+.33*sin(PI*t)) : 1)
          if(ribs){
            // Fan leaves fold around a longitudinal keel and twist as
            // they droop. The margin and veins follow the moving leaf.
            const normal=radial(a,-sin(curve),cos(curve))
            const twist=.77*sin(4.91*j+2.*t)*t+(fanShape ? .22*sin(7*a+4*t)*t : 0)
            const cross=lateral.clone().multiplyScalar(cos(twist)).addScaledVector(normal,sin(twist))
            const keel=normal.multiplyScalar(cos(twist)).addScaledVector(lateral,-sin(twist))
            const n=xyz.length/3
            for(const side of [-1,0,1]){
              const position=center.clone().addScaledVector(cross,side*width)
              if(!side)position.addScaledVector(keel,width*(.5-.35*t))
              const at=vertex(position,color,(.29+.83*t)*(side?.87+.13*side:1.15))
              ribs[3*at]=side
              ribs[3*at+1]=t
              ribs[3*at+2]=j+1
            }
            if(k){join(n-3,n-2,n,n+1);join(n-2,n-1,n+1,n+2)}
          }else{
            const n=vertex(center.clone().addScaledVector(lateral,-width),color,.18+.84*t)
            vertex(center.clone().addScaledVector(lateral,width),color,.45+t)
            if(k)join(n-2,n-1,n,n+1)
          }
        }
      }
    }
    if(!ti&&!carex&&flowers)flower(()=>{
      for(let k=0;k<2;k++){
        if(flowers<1&&rand()>flowers)continue
        const top=radial(axis+k*PI,1.52+rand()*.55,.32)
        stem(V(0,0,0),top,.014,.006,C(0x793a21))
        for(let j=0;j<6;j++){
          const base=top.clone().multiplyScalar(.61+j*.065),a=j*2.4
          const tip=base.clone().add(radial(a,.12,.17))
          stem(base,tip,.008,.004,C(0x883219))
          sprig(tip,a,.15,C(0xf74112))
        }
      }
    })
  }
  function floorFan(j){return Math.floor(j/15)*.82}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  if(ribs)g.setAttribute('rib',new T.Float32BufferAttribute(ribs,3))
  g.setAttribute('wood',new T.Float32BufferAttribute(woody,1))
  g.setIndex(index)
  g.computeVertexNormals()
  if(barkUV){
    g.setAttribute('uv',new T.Float32BufferAttribute(barkUV,2))
    // Duplicate UV endpoints need a common normal along the entire join.
    const normal=g.getAttribute('normal'),a=V(),b=V()
    for(let i=0;i<seams.length;i+=2){
      const u=seams[i],v=seams[i+1]
      a.fromBufferAttribute(normal,u).add(b.fromBufferAttribute(normal,v)).normalize()
      normal.setXYZ(u,a.x,a.y,a.z)
      normal.setXYZ(v,a.x,a.y,a.z)
    }
  }
  const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79}))
  m.material.customProgramCacheKey=()=>courtyard?'courtyard-leaf-v2':'plant-v1'
  m.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float wood; varying vec3 localPoint; varying float isBark;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;isBark=wood;')
    shader.fragmentShader=`
      varying vec3 localPoint;
      varying float isBark;
      float hashB(vec2 p){
        vec3 a=fract(p.xyx*vec3(.103,.113,.137));
        a+=dot(a,a.zxy+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float grainB(vec2 p){
        vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
        return mix(mix(hashB(i),hashB(i+vec2(1,0)),f.x),mix(hashB(i+vec2(0,1)),hashB(i+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=localPoint;
      if(isBark>.5){
        vec2 uv=vec2(p.x+.66*p.z,p.y+.27*p.z);
        float blotch=grainB(uv*9.)*.52+grainB(uv*27.)*.31+grainB(uv*97.)*.17;
        float grain=grainB(uv*vec2(220.,53.)+blotch*3.);
        float fleck=grainB(uv*510.);
        diffuseColor.rgb*=.53+blotch*.69+grain*.32+fleck*.24;
        diffuseColor.rgb*=1.-.49*smoothstep(.67,.78,blotch+.08*grain);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.54,.405),.53*smoothstep(.66,.77,1.-blotch));
      }else{
        diffuseColor.rgb*=.75+.27*clamp(p.y,0.,1.)+.14*grainB(p.xz*31.);
      }
    `)
    if(!courtyard)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        // A warm transmission lobe on thin tissue, suppressed on wood.
        float back=clamp(dot(-normal,directionalLights[0].direction),0.,1.);
        float rim=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),3.);
        float tissue=(1.-isBark)*min(1.,localPoint.y*2.);
        reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.85,1.,.47)*back*(.17+.43*rim)*tissue;
      #endif
    `)
  }
  m.scale.setScalar((.87+random(seed*7431)()*.23)*(.38+.62*Math.sqrt(age/7)))
  m.castShadow=m.receiveShadow=true
  return m
}

// Factors describe a visual display, not a flowering forecast.
const display={
  'Marlborough rock daisy':[1,.66,.18,0,0,0,0,0,.08,.28,.69,1],
  Hebe:[.89,.56,.24,.08,0,0,0,0,.1,.42,.78,1],
  Harakeke:[.86,.26,0,0,0,0,0,0,0,.12,.62,1],
  'Pōhutukawa':[.67,.07,0,0,0,0,0,0,0,0,.23,1],
  Bougainvillea:[1,.93,.72,.4,.16,0,0,0,.08,.24,.68,1]
}
export function flowering(kind,month){
  return display[kind==='Harakeke purpureum'?'Harakeke':kind]?.[month-1]??0
}

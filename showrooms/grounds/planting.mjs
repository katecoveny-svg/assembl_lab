import {beds} from './plan.mjs'

// All plants grow from measured root positions outside the paving. Small
// leaflets use botanical cutouts on curved fronds, never camera-facing cards.
const {PI,cos,sin,sqrt,max,min,abs}=Math
const golden=2.39996322972865
const clamp=(v,lo,hi)=>max(lo,min(hi,v))
function random(seed){
  return (a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

export function planting({T,group,low,plan,layout,tex,shadow,reduced}){
  const count=clamp(Math.round(plan.garden?.count||0),0,200)
  if(!count)return {update(){}}
  const roots=beds(layout.deck,count,plan.garden.style)
  group.userData.plants=roots
  const crowded=count>132
  const effort=(low?.52:1)*min(1,(low?95:98)/count)
  const copies=(n,floor=3)=>max(floor,Math.round(n*effort))
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const offset=(p,a,l,h)=>V(p.x+cos(a)*l,p.y+h,p.z+sin(a)*l)
  const newBatch=()=>({p:[],uv:[],colour:[],index:[],grow:[]})
  const wood=newBatch(),leaf=newBatch(),sprays=newBatch(),fern=newBatch()
  const tones=new Map()
  const half=T.DataUtils.toHalfFloat
  let rootX,rootZ,rand,delay
  const pick=a=>a[Math.floor(rand(0,a.length))]
  function vertex(b,p,tint,k,flex=0,u=0,v=0){
    let c=tones.get(tint)
    if(!c){c=new T.Color(tint);tones.set(tint,c)}
    const i=b.p.length/3
    b.p.push(p.x,p.y,p.z)
    b.uv.push(half(u),half(v))
    b.colour.push(half(c.r*k),half(c.g*k),half(c.b*k))
    b.grow.push(rootX,rootZ,delay,flex?half(flex):0)
    return i
  }
  const quad=(b,i,j,k,l)=>b.index.push(i,j,k,j,l,k)
  // Grain follows the bending limb, with a parallel-transport frame and
  // scarred, non-circular sections. Twigs terminate inside their leaf sprays.
  function limb(pts,ra,rb,rings,sides=6,tint=0xc7b09a,b=wood){
    // Flower spurs and young hebe stems are straight. Their two ring
    // centres and shared tangent are already known.
    const straight=pts.length===2&&rings===1
    const curve=straight?null:new T.CatmullRomCurve3(pts)
    const tangent=straight?pts[1].clone().sub(pts[0]).normalize():null
    const frondScars=tint===0xb8a583
    let norm=V(0,0,1),last,p,dist=0
    const phase=rand(0,6.28)
    for(let j=0;j<=rings;j++){
      const t=j/rings,axis=tangent||curve.getTangent(t),c=straight?pts[j]:curve.getPoint(t)
      if(p)dist+=p.distanceTo(c)
      p=c
      if(abs(norm.dot(axis))>.98)norm=V(1,0,0)
      norm.addScaledVector(axis,-norm.dot(axis)).normalize()
      const side=V().crossVectors(axis,norm)
      const radius=rb+(ra-rb)*(1-t)**1.49
      const collar=frondScars?1-.43*t**4:tint===0xe7d9bc?.77+.23*sin(t*PI):1
      const repeat=max(1,Math.round(ra*7))
      const row=b.p.length/3
      for(let i=0;i<=sides;i++){
        const a=i*2*PI/sides
        const flute=sin(a*3+phase+1.2*t)*.082+cos(7*a-3*t)*.034
        const r=radius*(1+flute)
        const q=c.clone().addScaledVector(norm,cos(a)*r).addScaledVector(side,sin(a)*r)
        const value=(.87+flute*1.6+.09*sin(6*a+dist*3))*clamp((q.y+.54)*1.5,.41,1)*collar
        // Old frond attachments corrugate the ponga trunk across its
        // axis. Wood on the other trees splits along its grain.
        const u=i/sides*repeat
        if(frondScars)vertex(b,q,tint,value,0,dist/1.24+.029*sin(4*a+phase+2.4*j),u)
        else vertex(b,q,tint,value,0,u,dist/.88)
        if(j&&i)quad(b,last+i-1,last+i,row+i-1,row+i)
      }
      last=row
    }
    return curve
  }
  // Textured sprays splay in three dimensions from their stem, including
  // the undersides of the canopy. The outer fold shades the midrib.
  function spray(p,a,s,rise,k,tint=0xffffff){
    const which=Math.floor(rand(0,4)),u=(which%2)*.5,v=which>=2?.5:0
    const dir=V(cos(a),rise,sin(a)).normalize()
    const across=V(-sin(a),0,cos(a)).applyAxisAngle(dir,rand(-1.4,1.4))
    const normal=V().crossVectors(dir,across)
    const steps=low||count>125?1:2
    for(let j=0;j<=steps;j++){
      const t=j/steps
      const mid=p.clone().addScaledVector(dir,s*t).addScaledVector(normal,.11*s*sin(t*PI))
      const w=s*(.34+.22*t)
      const value=k*(.48+.69*t)
      const l=vertex(sprays,mid.clone().addScaledVector(across,-w),tint,value,t*.017,u+.004,v+.004+.492*t)
      vertex(sprays,mid.clone().addScaledVector(across,w),tint,value*.91,t*.017,u+.496,v+.004+.492*t)
      if(j)quad(sprays,l-2,l-1,l,l+1)
    }
    return p.clone().addScaledVector(dir,s*.68).addScaledVector(normal,steps>1?.07*s:0)
  }
  // A brush of scarlet filaments with gold pollen over the silver leaves.
  function brush(p,a,s){
    const tint=pick([0xdc351d,0xec3e21,0xb72516])
    const u=V(cos(a),0,sin(a)),v=V(-sin(a),.29,cos(a))
    const cap=p.clone().add(V(0,s*.63,0))
    for(const dx of [-1,1])for(const dz of [-1,1]){
      const q=cap.clone().addScaledVector(u,s*dx).addScaledVector(v,s*dz)
      const m=vertex(fern,q,tint,1.28,.012,dx<0?.502:.748,dz<0?.252:.498)
      if(dx>0&&dz>0)quad(fern,m-3,m-2,m-1,m)
    }
    for(let i=0;i<2;i++){
      const dir=a+PI*i/2
      const d=V(cos(dir),0,sin(dir)).multiplyScalar(s)
      const c=p.clone().addScaledVector(d,.21)
      const l=vertex(fern,c.clone().sub(d),tint,.7,.015,.752,.378)
      vertex(fern,c.clone().add(d),tint,.86,.015,.998,.378)
      c.y+=s
      vertex(fern,c.clone().sub(d),tint,1.68,.02,.752,.498)
      vertex(fern,c.clone().add(d),0xf85c2d,1.63,.02,.998,.498)
      quad(fern,l,l+1,l+2,l+3)
    }
  }
  function pohutukawa(p,h){
    const s=h/5.4
    const fork=offset(p,3.43,.36*s,1.25*s)
    limb([p.clone().add(V(0,-.16,0)),offset(p,3,.07*s,.35*s),fork],.41*s,.25*s,12,14)
    for(let i=0;i<6;i++){
      const a=i*golden
      limb([p.clone().add(V(0,.37*s,0)),offset(p,a,.36*s,.08),offset(p,a,.97*s,-.13)],.19*s,.033*s,5,6)
    }
    // Older seaward limbs carry a long, flatter crown. The lee side is
    // lifted above the terrace so it frames the view under the branches.
    for(const [angle,span,rise] of [[2.99,2.54,1.04],[1.76,1.83,1.83],[4.33,2.01,1.51],[.8,.92,1.74],[5.5,.81,1.37],[3.73,1.03,2.24]]){
      const end=offset(fork,angle,span*s,rise*s)
      const arm=limb([fork,offset(fork,angle+.24,.41*span*s,.19*s),
        offset(fork,angle-.1,.81*span*s,(rise-.8)*s),end],.19*s,.048*s,9,8)
      for(let i=0;i<4;i++){
        const a=angle+(i-1.55)*.87
        const start=arm.getPoint(.55+.14*i)
        const b=offset(start,a,rand(.54,1.28)*s,rand(.56,1.21)*s)
        const branch=limb([start,offset(start,a-.27,.45*s,.34*s),b],.066*s,.021*s,5,5)
        for(let j=0;j<6;j++){
          const az=j*golden+a,heel=branch.getPoint(.32+.133*j)
          const tip=offset(heel,az,s*rand(.33,.67),s*rand(.24,.67))
          limb([heel,heel.clone().lerp(tip,.52).add(V(0,-.07,0)),tip],.025*s,.005*s,2,3)
          const season=rand(),n=low?8:14
          for(let m=0;m<n;m++){
            const f=m/n,phi=az+m*golden
            const base=heel.clone().lerp(tip,.35+.65*f)
            const size=s*rand(.39,.78)*(low?1.16:1)
            const bloomAt=spray(base,phi,size,rand(-.64,1.61),(.67+.63*f)*rand(.81,1.28))
            if(m>n*.65&&season>.67)brush(bloomAt,phi,.076*s*(1+.31*sin(m+j)))
          }
        }
      }
    }
  }
  // Rotate the strap across the tangent of its curve. A vertical plant
  // needs a horizontal crease at the root, rotating up as its tip hangs.
  function blade(p,a,len,w,reach,lift,bow,curl,tint,shade,flex,n,fold=false){
    const turn=rand(-.44,.44),twist=rand(-.95,1.12),drift=rand(-.1,.1)
    const stride=fold?3:2
    const ax=cos(a),az=sin(a)
    for(let j=0;j<=n;j++){
      const f=j/n,m=f*(1-f)
      const c=offset(p,a,len*(reach*f+curl*m),len*(lift*f+bow*m))
      c.x-=az*len*drift*f*f;c.z+=ax*len*drift*f*f
      const width=w*(.48+.15*sin(f*PI))*(1-.965*f**4)
      const tilt=turn+twist*f*(.36+.64*f)
      const dx=reach+curl*(1-2*f),dy=lift+bow*(1-2*f)
      const scale=width/sqrt(dx*dx+dy*dy+1e-7),C=width*cos(tilt),S=scale*sin(tilt)
      const d=V(-az*C-ax*S*dy,S*dx,ax*C-az*S*dy)
      const k=shade*(.12+.97*sqrt(f)),bend=flex*f*f
      const l=vertex(leaf,c.clone().sub(d),tint,k*.73,bend,0,f)
      if(fold){
        const q=scale*(.64-.46*f)
        vertex(leaf,V(c.x-ax*dy*q,c.y+dx*q,c.z-az*dy*q),tint,k*1.24,bend,.5,f)
      }
      vertex(leaf,c.add(d),tint,k,bend,1,f)
      if(j){
        quad(leaf,l-stride,l-stride+1,l,l+1)
        if(fold)quad(leaf,l-2,l-1,l+1,l+2)
      }
    }
  }
  const olive=[0x647235,0x738344,0x495824,0x526739,0x9c954f,0x455830]
  const straw=[0xb89a68,0xc19c5e,0x845435,0x785137,0x79502e,0x9c7d58]
  function ti(p,h){
    // A flowering crown branches again at its tip. Split off the two
    // subordinate heads at the next node, rather than one symmetric fork.
    const s=h/5,az=rand(0,6.28)
    const fork=offset(p,az,.34*s,h*rand(.38,.55))
    const lowStem=offset(p,az+.64,.16*s,h*.23)
    limb([p.clone().add(V(0,-.09,0)),lowStem,fork],.192*s,.113*s,11,10,0xe7d9bc)
    const upper=offset(fork,az-.84,.29*s,h*.17)
    limb([fork,offset(fork,az-.65,.20*s,h*.072),upper],.12*s,.084*s,6,8,0xe7d9bc)
    const sway=rand(-.37,.32)
    for(let i=0;i<4;i++){
      const from=i<2?upper:fork
      const a=az+(i===0?-1.41:i===1?-.03:i===2?1.28:2.97)+rand(-.34,.34)
      const reach=(i<2?rand(.47,.75):rand(.78,1.17))*s
      const top=offset(from,a,reach,h*(.92-i*.072+rand(-.025,.018))-(from.y-p.y))
      top.x+=sway*s
      const elbow=from.clone().lerp(top,.39)
      const neck=offset(top,a,-.082*s,-.39*s)
      limb([from,offset(elbow,a-.21,reach*.27,0),neck,top],(i<2?.076:.088)*s,.05*s,8,7,0xe7d9bc)
      const n=low?(crowded?52:63):87, spread=rand(.92,1.20)
      for(let j=0;j<n;j++){
        const theta=a+j*golden+rand(-.13,.13),age=(j+.5)/n
        const base=offset(top,theta,.041,.15*(.6-age))
        const l=s*spread*rand(.78,1.17)*(.76+.24*sin(PI*age))
        blade(base,theta,l,rand(.029,.059),.09+.86*sin(.08+age*2.81),
          .97-1.96*age+rand(-.13,.10),rand(.42,1.04)+.52*age,.11+.72*age,
          pick(olive),rand(.62,1.33)*(1.2-.72*age),rand(.019,.054),low?5:7,!low&&j%4===0)
      }
      for(let j=0;j<n*.43;j++){
        const theta=j*golden
        blade(offset(top,theta,.039,-rand(.065,.16)),theta,s*rand(.24,.79),rand(.018,.038),
          rand(.04,.32),-1,.14,.45,pick(straw),rand(.32,.66),.019,3)
      }
    }
  }
  function ponga(p,h,tall){
    const crown=tall?offset(p,rand(0,6.28),rand(.12,.38),h*.88):p
    const size=tall?1.78*h**.22:h*1.44
    if(tall){
      const heel=p.clone().add(V(0,-.1,0))
      const bend=p.clone().lerp(crown,.56).add(V(.13,0,-.045))
      limb([heel,bend,crown],.173,.122,9,9,0xb8a583)
      // Old stipes form a shaggy, russet collar below the living crown.
      for(let i=0;i<36;i++){
        const a=golden*i,k=i/36
        const start=offset(crown,a,.098,.018-k*.23)
        blade(start,a,rand(.21,.68),rand(.038,.072),rand(.071,.34),-1,.22,.69,
          pick(straw),rand(.24,.61),.008,3)
      }
      limb([bend.clone().lerp(crown,.8),crown,crown.clone().add(V(0,.21,0))],
        .101,.026,4,8,0x7d6238)
      // New bronze croziers emerge between the older stipes.
      for(let j=0;j<3;j++){
        const a=golden*j,base=offset(crown,a,.034,-.04)
        const c=offset(crown,a,.09,.28+.072*j)
        const points=[base,base.clone().lerp(c,.51)]
        for(let i=0;i<=9;i++){
          const angle=i*.63,radius=.061-i*.0047
          points.push(offset(c,a,-cos(angle)*radius,sin(angle)*radius))
        }
        limb(points,.019,.005,14,4,0x777332,leaf)
      }
    }
    // Each curved rachis carries two ranks of individually angled
    // pinnae. Use only the very fine pinnules from the botanical atlas.
    const n=tall?(low?15:19):copies(13,crowded?5:7)
    const phase=rand(0,6.28)
    for(let j=0;j<n;j++){
      // Mature fronds form a lower, wider arc, hanging
      // well below their point of emergence at the outer end of the arc.
      const age=(j+.5)/n,a=phase+j*golden+rand(-.21,.21)
      const l=size*rand(.89,1.13)*(tall?1.18:1.10)*(.64+.36*sin(PI*age)**.67)
      const tint=pick([0x698236,0x587b3d,0x648537,0x52773b,0x495e2c,0x607d36])
      const k=rand(.84,1.29)*(1.19-.57*age)
      const segments=tall?(low?20:27):(low?8:(crowded?9:11))
      const width=(tall?.148:.19)*rand(.86,1.1)
      const origin=offset(crown,a,tall?.048:.012,tall?.062-.19*age:0)
      // Integrate constant curvature along the frond. An evenly spaced
      // series of pairs continues naturally over the hanging tip.
      const start=1.44-.82*age+rand(-.11,.11)
      const bendAngle=start+(tall?2.28:1.35)*age+.12*sin(phase+17*age)
      const lean=rand(-.23,.23)
      const point=f=>{
        const bend=start-bendAngle*f
        return offset(origin,a+lean*f*f,l*(sin(start)-sin(bend))/bendAngle,l*(cos(bend)-cos(start))/bendAngle)
      }
      const turn=rand(-.53,.53)
      let prev
      for(let i=0;i<=segments;i++){
        const f=i/segments,tip=point(f)
        const twist=a+2*lean*f*f
        const axis=point(f+.013).sub(tip).normalize()
        const w=.018*(1-.66*f)
        const across=V(-sin(twist),0,cos(twist))
        const normal=V().crossVectors(across,axis).normalize()
        const flex=.061*f*f
        // The small, low rosettes are a single folded blade. Their
        // notched leaflets are narrower than one pixel from the house.
        if(!tall){
          const slope=turn*sin(PI*f)+.13*sin(8*f+phase)
          across.addScaledVector(normal,slope).normalize()
          const ridge=l*width*(.52+.48*sin(PI*f))
          const mid=tip.clone().addScaledVector(normal,.13*ridge)
          const u=.002+.496*f,v=j%3===0?.813:.9375
          const light=k*(.28+1.18*sqrt(f))
          const r=vertex(fern,mid.clone().addScaledVector(across,-ridge),tint,light*.9,flex,u,v-.061)
          vertex(fern,tip,tint,light,flex,u,v)
          vertex(fern,mid.addScaledVector(across,ridge),tint,light*.83,flex,u,v+.061)
          if(i){
            quad(fern,prev,prev+1,r,r+1)
            quad(fern,prev+1,prev+2,r+1,r+2)
          }
          prev=r
          continue
        }
        const r=vertex(leaf,tip.clone().addScaledVector(across,w),0x829449,k*.61,flex)
        vertex(leaf,tip.clone().addScaledVector(normal,w),0x879b42,k,flex)
        vertex(leaf,tip.clone().addScaledVector(across,-w),0x556d31,k,flex)
        if(i){
          quad(leaf,prev,prev+1,r,r+1)
          quad(leaf,prev+1,prev+2,r+1,r+2)
        }
        prev=r
        if(i===segments||f<.14)continue
        const broad=l*width*(.07+sin(PI*((f-.068)/.932)**.75)**.69)
        const stride=l/segments
        const tipFlex=turn*sin(PI*f)+.22*sin(f*8+phase)
        for(const side of [-1,1]){
          const length=broad*rand(.82,1.13)
          const foot=tip.clone().addScaledVector(axis,side*stride*.25)
          const across=V(-sin(twist)*side,side*tipFlex,cos(twist)*side).normalize()
          const sweep=length*(.15+.42*f+rand(-.067,.125))
          const drop=length*rand(.11,.44)
          const halfWidth=stride*rand(.55,.83)*(.74+.27*sin(PI*f))
          const airy=rand()<.095
          const u=airy?.502:(rand()>.5?.502:.002),v=airy?.813:.9375
          const light=(.32+.78*sqrt(f))*k
          // Most of the arc is carried by the rachis. Fold each long
          // lateral segment down across its own vein, alternating sides.
          const folds=!low&&i%3===0?2:1
          for(let m=0;m<=folds;m++){
            const q=m/folds,mid=foot.clone().addScaledVector(across,length*q)
              .addScaledVector(axis,sweep*q)
            mid.y-=drop*q*q
            const w=halfWidth*(1-.17*q)
            const strength=light*(.72+.89*q)
            // Trim the transparent heel so each side vein joins the rachis.
            const row=u+.045+q*.451
            const index=vertex(fern,mid.clone().addScaledVector(axis,-w),tint,strength,flex+.015*q,row,v-.061)
            vertex(fern,mid.addScaledVector(axis,w),tint,strength*1.12,flex+.015*q,row,v+.061)
            if(m)quad(fern,index-2,index-1,index,index+1)
          }
        }
      }
    }
  }
  function hebe(p,h){
    const n=copies(22,crowded?6:8),tint=pick([0xd7edb1,0xd7dfbe,0xcbdcb6,0xf0ecad])
    for(let j=0;j<n;j++){
      const a=golden*j,k=sqrt((j+.5)/n)
      const end=offset(p,a,k*h*.70,h*(.83-.54*k*k)*rand(.82,1.16))
      limb([p,end],.015,.004,1,3,0x716146,leaf)
      for(let m=0;m<6;m++){
        const f=.44+m*.11
        const base=p.clone().lerp(end,f)
        spray(base,a+m*golden,rand(.41,.61)*h,rand(-.17,1.33),.75+f*.53,tint)
      }
    }
  }
  function bloom(p,h,red,a){
    const end=offset(p,a,h*rand(.32,.75),h*rand(1.18,1.56))
    const bent=p.clone().lerp(end,.61).add(V(0,.07,0))
    const scape=limb([p,bent,end],red?.021:.006,red?.008:.003,3,3,red?0x673324:0x728042,leaf)
    const count=red?7:5
    for(let j=0;j<count;j++){
      const heel=scape.getPoint(.64+.36*j/count),az=a+j*golden
      const base=offset(heel,az,red?.089:.045,red?.076:.016)
      limb([heel,base],red?.009:.004,red?.004:.0015,1,3,red?0x79351b:0x708123,leaf)
      const col=red?pick([0xaa2e16,0xb15322,0x7d3018]):0xfff3dd
      const k=vertex(leaf,base,red?0xffad37:0xeeb94b,1)
      for(let i=0;i<6;i++){
        const a=i*PI/3
        const tip=offset(base,a,red?.032:.03,red?.064+.022*sin(i*3+j):rand(-.009,.016))
        const d=V(-sin(a),0,cos(a)).multiplyScalar(red?.013:.009)
        const q=vertex(leaf,tip.clone().sub(d),col,.9)
        vertex(leaf,tip.clone().add(d),col,1.08)
        leaf.index.push(k,q,q+1)
      }
    }
  }
  function ground(p,h,kind){
    const flax=kind==='flax',lily=kind==='lily',reed=kind==='oioi'
    const base=rand(0,6.28)
    const n=copies(flax?40:lily?34:86,flax||lily?(crowded?11:15):22)
    for(let i=0;i<n;i++){
      const age=sqrt((i+.5)/n),a=flax?base+(i%2)*PI+(i%3)*1.07+rand(-.24,.24):base+golden*i
      const origin=offset(p,a,age*h*rand(.018,flax?.23:.17),-.005)
      const l=h*rand(.71,1.25)
      if(flax||lily){
        const tint=flax?pick(olive):pick([0x40582d,0x617336,0x405339,0x47623a])
        // Younger leaves clasp the central fan. Older leaves bend under
        // their weight and turn down beyond the upright, folded bases.
        const arch=age*age
        blade(origin,a,l,flax?rand(.06,.096):rand(.045,.076),.085+.88*age,
          1.17-1.13*arch,flax?.1+arch*1.89:.32+arch*1.57,-.27*age,tint,
          rand(.8,1.41)*(1.12-.27*arch),.027,low?4:5,i%(low?4:crowded?3:2)===0)
      }else{
        const spread=rand(.09,1.01)
        const tint=reed?pick([0x967341,0x596535,0xa79457,0x696538]):pick(straw)
        blade(origin,a,l,rand(.007,.018)*(low?1.55:1),spread*(reed?.52:1.09),1.1-spread*spread*(reed?.68:1.20),
          spread*(reed?.43:2.13),.18,tint,rand(.72,1.23),rand(.012,.045),low?3:4)
      }
    }
    if(lily||flax&&rand()>.48){
      const spikes=lily?(effort<.45?1:crowded?2:3):(crowded?1:2)
      for(let j=0;j<spikes;j++)bloom(p,h,flax,base+j*golden)
    }
    // Senescent folds and new side shoots fill the base of a mature fan.
    if(flax&&(!low||count<120)){
      for(let j=0;j<9;j++){
        const a=base+j*golden
        const heel=offset(p,a,rand(.015,.09),.006)
        blade(heel,a,h*rand(.38,.84),rand(.039,.071),.91,rand(.03,.4),1.14,-.12,
          j%3===0?pick(straw):pick(olive),rand(.64,1.11),.015,4)
      }
    }
  }
  for(const [i,item] of roots.entries()){
    rootX=half(item.x)
    rootZ=half(item.z)
    rand=random(item.seed)
    delay=half(.62*(i+rand())/count)
    const p=V(item.x,-.145,item.z),h=item.height
    if(item.kind==='pohutukawa')pohutukawa(p,h)
    else if(item.kind==='ti')ti(p,h)
    else if(item.kind==='ponga'||item.kind==='fern')ponga(p,h,item.kind==='ponga')
    else if(item.kind==='hebe')hebe(p,h)
    else ground(p,h,item.kind)
  }

  // Grow the whole specimen about its root, stiffness inherited from
  // each shoot. Use the same transform in the directional shadow pass.
  const timing={value:V(0,1,0)},depths=[]
  const declarations=`
    uniform vec3 season;
    attribute vec4 rootGrowth;
    varying float tissue;
  `
  const vertexGrowth=`
    float t=season.x;
    float size=smoothstep(rootGrowth.z,rootGrowth.z+.38,season.y);
    vec3 base=vec3(rootGrowth.x,-.145,rootGrowth.y);
    vec3 rest=position-base;
    float wave=t*1.26-dot(position.xz,vec2(.57,.32));
    float gust=.5-.5*cos(wave);
    float edge=sin(5.6*wave+position.y*3.9);
    float weight=rootGrowth.w;
    float breeze=(gust*gust*.92+.24*sin(wave*1.6)+.15*edge*gust)*weight;
    float height=max(0.,rest.y-.46);
    breeze+=.00135*height*height*sin(t*.84-dot(position.xz,vec2(.32,.18)));
    vec3 transformed=base+(rest+vec3(breeze,-.13*breeze,.37*breeze))*size;
    tissue=clamp(weight*42.,0.,1.);
  `
  function applyGrowth(material,pass){
    material.customProgramCacheKey=()=>'grounds-root-'+pass
    material.onBeforeCompile=shader=>{
      shader.uniforms.season=timing
      shader.vertexShader=declarations+shader.vertexShader.replace('#include <begin_vertex>',vertexGrowth)
      if(pass==='foliage'||pass==='blades'){
        shader.fragmentShader='uniform vec3 season; varying float tissue;\n'+shader.fragmentShader.replace(
          '#include <lights_fragment_end>',`#include <lights_fragment_end>
          // Attenuate the light transmitted through thick leaf bases.
          vec3 lightDir=normalize(mat3(viewMatrix)*vec3(-26.,20.-17.2*season.z,12.));
          float back=max(0.,-dot(normal,lightDir));
          vec3 trans=exp(-(1.-.72*tissue)*vec3(1.29,.88,2.16));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*trans*vec3(1.15,.96,.56)
              *(back+.08)*(.32+.68*tissue)*(1.-.86*season.z);
        `)
      }
      if(pass==='blades'){
        // Parallel fibres, a thicker midrib and the fine dry margins of
        // strap leaves. Fade frequencies as they fall below a pixel.
        shader.vertexShader='varying vec2 bladeCoord;\n'+shader.vertexShader.replace(
          '#include <uv_vertex>', '#include <uv_vertex>\nbladeCoord=uv;')
        shader.fragmentShader='varying vec2 bladeCoord;\n'+shader.fragmentShader.replace(
          '#include <color_fragment>',`#include <color_fragment>
          float u=bladeCoord.x, v=bladeCoord.y;
          float pixel=max(.001,fwidth(u));
          float midrib=1.-smoothstep(.012,.029+pixel,abs(u-.5));
          float fibre=sin(u*122.+.61*sin(u*27.+v))*sin(u*58.4);
          float relief=(.15*midrib+.088*fibre)*(1.-smoothstep(.012,.12,pixel));
          float dry=(1.-smoothstep(.004,.024+pixel,min(u,1.-u)))*(1.-smoothstep(.03,.3,pixel));
          diffuseColor.rgb*=1.+smoothstep(.0,.18,v)*(relief+dry*vec3(.22,.055,-.06));
          `)
      }
    }
  }
  // Each plant occludes skylight at the soil, even at blue hour. All
  // footprints are in one batch, inside the flat 2.8m perimeter bed.
  function soilShade(){
    const pos=[],data=[],idx=[]
    const {x0,x1,z0,z1}=layout.deck
    roots.forEach(({x,z,height,kind,seed},i)=>{
      const distance=Math.hypot(max(x0-x,0,x-x1),max(z0-z,0,z-z1))
      const span=min(.79,2.79-distance,.16+height*(kind==='fern'?.68:.47))
      if(span<.018)return
      const d=.62*(i+random(seed)())/count,base=pos.length/3
      for(const a of [-1,1])for(const b of [-1,1]){
        pos.push(x+a*span,-.118,z+b*span)
        data.push(a,b,d)
      }
      idx.push(base,base+1,base+2,base+1,base+3,base+2)
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('shade',new T.Float32BufferAttribute(data,3))
    g.setIndex(idx)
    const mat=new T.ShaderMaterial({
      uniforms:{season:timing},transparent:true,depthWrite:false,
      vertexShader:`
        attribute vec3 shade; varying vec3 vShade;
        void main(){vShade=shade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        uniform vec3 season; varying vec3 vShade;
        void main(){
          float k=smoothstep(vShade.z,vShade.z+.38,season.y);
          float d=dot(vShade.xy,vShade.xy);
          gl_FragColor=vec4(0.011,.008,.004,k*max(0.,.38*exp(-3.7*d)+.21*exp(-15.*d)-.01));
        }
      `
    })
    const mesh=new T.Mesh(g,mat)
    mesh.name='Ambient shade beneath plants'
    mesh.renderOrder=-2
    group.add(mesh)
  }
  soilShade()
  function batch(b,name,options={}){
    if(!b.p.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
    // Leave world positions and normals in full precision. Small-range
    // colours and growth offsets need just half the memory on the GPU.
    for(const [key,arr,n] of [['color',b.colour,3],['rootGrowth',b.grow,4],['uv',b.uv,2]]){
      g.setAttribute(key,new T.Float16BufferAttribute(arr,n))
    }
    g.setIndex(b.index)
    // BufferGeometry owns the packed arrays once uploaded. Release the
    // construction buffers during edits, including on low-memory phones.
    for(const values of Object.values(b))values.length=0
    g.computeVertexNormals()
    const material=new T.MeshStandardMaterial({
      vertexColors:true,side:T.DoubleSide,roughness:.81,envMapIntensity:.59,...options
    })
    applyGrowth(material,b===wood?'bark':b===leaf?'blades':'foliage')
    const mesh=new T.Mesh(g,material)
    mesh.name=name
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
    if(material.alphaTest){depth.map=material.map;depth.alphaTest=material.alphaTest}
    applyGrowth(depth,'depth')
    depths.push(depth)
    mesh.customDepthMaterial=depth
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  batch(wood,'Coastal trunks and branchlets',{map:tex('pohutukawa-bark.webp'),
    normalMap:tex('pohutukawa-bark-n.webp',1,1,true),normalScale:new T.Vector2(.77,.77),roughness:.97})
  batch(leaf,'Tī kōuka, harakeke, rengarenga and grasses')
  batch(sprays,'Pōhutukawa and hebe',{map:tex('pohutukawa-sprays.webp'),alphaTest:.23,alphaToCoverage:true})
  batch(fern,'Fern fronds and flowering brushes',{map:tex('/agency-home/showcase/tex/flora-atlas.webp',1,1,true),alphaTest:.19,alphaToCoverage:true})
  let prior=-1
  return {
    update(t,build,evening){
      timing.value.set(reduced?0:t,build,evening)
      if(prior!==build){prior=build;shadow()}
    },
    dispose(){for(const material of depths)material.dispose()}
  }
}

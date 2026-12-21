// Paint-only botanical forms. Reuse Bloom's instance batches, shadow materials,
// wind and replay clock. Dimensions are relative to one mature specimen.
import * as T from '../lab/v3/r187/three.mjs'
import {greenery as drawFoliage} from './grass.mjs?v=native1'
import {botanics as drawFlowers} from './botanics.mjs?v=native1'
const {PI,sin,cos,sqrt,min,max}=Math,turn=PI*(3-sqrt(5))
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),colour=c=>new T.Color(c)
const radial=(a,r,y=0)=>v(cos(a)*r,y,sin(a)*r)
const between=(a,b,k)=>a+(b-a)*k

// Adapt the lighting kit's arc integration to both soft grass and rigid flax.
// Older leaves bend back towards the soil, the inner spears remain upright.
function blade(start,heading,reach,base,tip,curve,turning,roll,steps,write){
  const centre=start.clone()
  for(let j=0;j<=steps;j++){
    const t=j/steps
    if(j){
      const q=(j-.5)/steps,b=between(base,tip,q**curve)
      centre.add(radial(heading+turning*q,sin(b)*reach/steps,cos(b)*reach/steps))
      centre.y=max(.012,centre.y)
    }
    const az=heading+turning*t,b=between(base,tip,t**curve)
    const axis=radial(az,sin(b),cos(b))
    const side=radial(az+PI/2,1).applyAxisAngle(axis,roll*t)
    write(j,t,centre,side,axis.cross(side))
  }
}

function meadowGrass(mesh,random,compact){
  const r=(lo,hi)=>between(lo,hi,random())
  const n=compact?34:50,steps=compact?4:6
  const baseTone=colour(0x455832).lerp(colour(0x8e9149),random()*.56)
  for(let i=0;i<n;i++){
    const age=sqrt((i+random())/n),ang=i*turn+r(-.31,.31)
    const width=r(.004,.012)*(compact?1.24:1)
    const tone=baseTone.clone().lerp(colour(0xc7b46d),random()*.28+.35*age**5)
    let last
    blade(radial(ang,.064*age,-.016),ang,r(.53,.81),.07+.54*age,
      .38+2.38*age**2+r(-.21,.31),1.36,r(-.94,.94),r(-1.4,1.4),steps,
      (j,t,mid,side)=>{
        const gain=.23+.96*sqrt(t),w=width*(1-.59*t*t)
        if(j===steps){
          const tip=mesh.push(mid,tone,gain,0,1,1,1)
          mesh.indices.push(last,tip,last+1)
        }else{
          const left=mesh.push(mid.clone().addScaledVector(side,-w),tone,gain*.81,-1,t,1,t*t)
          mesh.push(mid.clone().addScaledVector(side,w),tone,gain*1.06,1,t,1,t*t)
          if(j)mesh.strip(last,left)
          last=left
        }
      })
  }
  // A few older culms carry seed. Shape the awns around the rising stalk
  // rather than drawing a second plane oriented to the camera.
  const husk=colour(0xe6cf8d),culm=colour(0xaca55a)
  for(let i=0;i<(compact?3:5);i++){
    const a=i*turn+random(),h=r(.81,1.11),d=r(.1,.39),lean=r(-.27,.27)
    const path=t=>radial(a+lean*t,d*t*t,h*t*(1.21-.21*t))
    mesh.stalk(path,.0048,culm,5,.88)
    for(let j=0;j<(compact?5:8);j++){
      const t=j/(compact?5:8),az=a+turn*j,l=(1-.37*t)*r(.047,.089)
      const s=.80+t*.19,base=path(.8).lerp(path(1),(s-.8)*5)
      const tip=base.clone().add(radial(az,l*.41,l*.81)).add(radial(a,l*d))
      mesh.leaf(base,tip,radial(az+PI/2,1),l*.148,husk,r(.71,1.17),1)
    }
  }
}

function flax({r,variant,compact,distant,grid,vert,stemLine,pointBud}){
  const fans=compact?3:4,count=compact?7:10,steps=compact?6:9
  for(let f=0;f<fans;f++){
    const a=f*turn+r(-.24,.24),base=radial(a,.068*sqrt(f/fans),-.01),size=r(.78,1.04)
    for(let i=0;i<count;i++){
      const age=i/count,heading=a+(i%2?PI:0)+r(-.105,.105)
      const start=base.clone().add(radial(heading,.023*age))
      const width=r(.014,.023),weathered=age>.75&&r()<.46
      const tone=weathered?colour(0x73563d).lerp(colour(0xba9d69),r()):
        colour(0x304f3a).lerp(colour(variant?0x889248:0x9b9c56),r(.03,.84))
      const wax=tone.clone().lerp(colour(0xb8b875),.22)
      const dry=colour(0xb19a5b)
      const rows=[]
      blade(start,heading,size*r(.52,.72),.04+.61*age,
        r(.27,.68)+2.56*age*age,2.37,r(-.35,.35),r(-.79,.79),steps,
        (j,t,mid,side,normal)=>rows.push([mid.clone(),side,normal]))
      // A folded V section, waxy midrib and bronze spent tips. The keel
      // tapers more rapidly than the blade itself.
      const split=distant&&i%3===2?1:2
      grid(steps,split,(u,t,k,j)=>{
        const [mid,side,normal]=rows[j],s=u*2-1
        const w=width*(.71+.29*min(4*t,1))*(1-.991*t**4)
        const pos=mid.clone().addScaledVector(side,w*s)
        if(!s)pos.addScaledVector(normal,-w*(.49-.35*t))
        const kLight=(.29+.83*sqrt(t))*(1-.14*s)
        const tint=(s?tone:wax).clone().lerp(dry,age*t**10*.81)
        vert(pos,tint,kLight,s,t,-1)
      })
    }
  }
  // Off-centre kōrari with short upturned branches. Spent lower flowers
  // darken while fresh tubular ones carry pollen at their tips.
  const red=colour(0xcc3022),wine=colour(0x742523),gold=colour(0xfcca5c)
  const a=variant?2.7:.63,brown=colour(0x694029)
  const main=stemLine(v(),radial(a,.07,.927),.012,.005,brown,6,5,radial(a+1,.01,.028))
  for(let k=0;k<6;k++){
    const foot=main(.556+k*.082),az=k*turn+a,len=.168-.016*k
    const branch=stemLine(foot,foot.clone().add(radial(az,len,.053)),.006,.003,brown,3,3,v(0,-.013,0))
    const n=compact?6:8
    for(let j=0;j<n;j++){
      const origin=branch(.31+.65*j/(n-1)),b=az+(j%2?1:-1)*r(.22,.91)
      const axis=radial(b,r(.18,.65),1).normalize()
      const tip=origin.clone().addScaledVector(axis,r(.031,.063))
      const petal=wine.clone().lerp(red,min(1,r(.12,.85)+k*.095))
      stemLine(origin,tip,.0064,.0081,petal,compact?1:2,4,radial(b,-.004))
      if(!compact||j%2===0){
        const end=tip.clone().addScaledVector(axis,.014)
        stemLine(tip,end,.0017,.0011,red,1,3)
        pointBud(end,axis,.0024,.006,gold)
      }
    }
  }
}

function hebe({r,variant,compact,grid,vert,stemLine,pointBud,rayPetal,axes}){
  // Opposite, decussate leaf pairs build a rounded crown below the racemes.
  const bark=colour(0x6d5739),stem=colour(0x778250)
  const buds=colour(variant?0x8f668d:0x7d6395)
  const corolla=colour(variant?0xf1d3df:0xd9c7f4)
  const shoots=compact?5:7,spikes=compact?3:4
  for(let j=0;j<shoots;j++){
    const a=turn*j+r(-.38,.38),edge=sqrt(j/shoots)
    const y=.71-.31*edge*edge+r(-.048,.052),d=.023+edge*.32
    const end=radial(a,d,y),origin=radial(a,d*.56,y*.36)
    stemLine(v(),origin,.016,.009,bark,1,4)
    const branch=stemLine(origin,end,.009,.004,stem,4,3,radial(a,.018,.021))
    const pairs=compact?5:7
    for(let i=0;i<pairs;i++){
      const maturity=i/(pairs-1),o=branch(.057+.93*maturity)
      const leafAxis=a+i*PI/2+r(-.21,.21)
      for(let side=0;side<2;side++){
        const az=leafAxis+side*PI,L=r(.107,.168)*(1-.54*maturity**4)
        const tone=colour(0x205140).lerp(colour(0x97b665),.07+.46*maturity**3+.11*r())
        const lean=r(.14,.72)+maturity*.54,roll=r(-.35,.35)
        grid(compact?4:5,2,(u,f)=>{
          const t=.5-.5*cos(f*PI)
          const s=u*2-1,w=L*.256*(.014+sin(t*PI)**.45)*(.78+.46*t)
          const p=o.clone().add(radial(az,L*t,L*t*(lean-.24*t)))
          p.add(radial(az+PI/2,s*w,w*(s*roll+s*s*.23)))
          vert(p,tone,(.42+.61*t)*(.66+.53*maturity)*(1+.12*s),s,t,-1)
        })
      }
    }
    if(j>=spikes)continue
    const tip=end.clone().add(radial(a,r(.052,.155),r(.226,.322)))
    const spike=stemLine(end,tip,.0046,.0022,stem,4,3,radial(a,-.012,-.014))
    const N=compact?16:23
    for(let i=0;i<N;i++){
      const t=i/N,origin=spike(.047+.95*t),az=i*turn+a
      const n=radial(az,1,.21+.65*t).normalize(),length=(1-.63*t**2)*r(.042,.058)
      const tint=buds.clone().lerp(corolla,(1-t)*.86)
      pointBud(origin,n,length*.29,length,tint)
      if(t>.77)continue
      const throat=origin.clone().addScaledVector(n,length*.65)
      if(compact)pointBud(throat,n,length*.46,length*.39,corolla)
      else {
        const frame=axes(n)
        for(let k=0;k<4;k++)rayPetal(throat,n,frame,k*PI/2,length*.48,length*.33,.58,-.13,tint,1,1)
        pointBud(throat,n,.0026,length*.49,corolla)
      }
    }
  }
}
const forms=Object.assign(Object.create(null),{hebe,flax})
export function botanics(group,list,clock,compact,distant){
  return drawFlowers(group,list,clock,compact,distant,forms)
}
export function greenery(group,list,clock,compact){
  return drawFoliage(group,list,clock,compact,meadowGrass)
}

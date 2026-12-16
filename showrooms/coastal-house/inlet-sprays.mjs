// Leaf-scale botanical profiles for the bank beside the deck. At eye level
// the broad, distant crown profiles give way to individual leaf pairs and
// blades. The eight cut-outs are drawn from seeded plant instructions once.
import * as T from 'three'
import {seeded,Surface,tau} from './inlet-surface.mjs'
import {bush} from './inlet-bush.mjs?v=limb2'
const tile=288,unit=tile/192

function foliage(){
  const canvas=document.createElement('canvas')
  canvas.width=tile*4
  canvas.height=tile*2
  const pen=canvas.getContext('2d')
  const r=seeded(485103)
  function ink(a,b,c,t){
    pen.fillStyle=pen.strokeStyle='rgb('+[a,b,c].map(x=>Math.floor(x*t)).join(',')+')'
  }
  function leaf(x,y,angle,width,length,t,bloom){
    pen.save();pen.translate(x,y);pen.rotate(angle)
    // A paler folded face, rolled margin and feathered midrib.
    const skew=width*(.08+.24*r())
    pen.beginPath()
    pen.moveTo(0,0)
    pen.bezierCurveTo(-width*.86,length*.29,-width,length*.83,skew,length)
    pen.bezierCurveTo(width*1.12,length*.79,width*.74,length*.26,0,0)
    ink(bloom?182:68,bloom?35:89,bloom?22:65,t)
    if(!bloom){
      const wash=pen.createLinearGradient(-width,0,width,length*.32)
      const rgb=(a,b,c)=>'rgb('+[a,b,c].map(v=>Math.floor(v*t)).join(',')+')'
      wash.addColorStop(0,rgb(102,122,76))
      wash.addColorStop(.57,rgb(69,94,66))
      wash.addColorStop(.85,rgb(49,73,49))
      wash.addColorStop(1,rgb(90,113,72))
      pen.fillStyle=wash
    }
    pen.fill()
    if(length>80)pen.clip()
    ink(bloom?193:95,bloom?28:113,bloom?15:70,t*.93)
    pen.beginPath();pen.moveTo(0,0)
    pen.bezierCurveTo(-width*.86,length*.29,-width,length*.83,skew,length)
    pen.quadraticCurveTo(-skew*.66,length*.48,0,0)
    pen.globalAlpha=bloom?1:.58
    pen.fill()
    pen.globalAlpha=1
    if(!bloom){
      ink(134,144,87,t)
      pen.lineWidth=length*.016
      pen.beginPath();pen.moveTo(0,0)
      pen.quadraticCurveTo(-skew*.66,length*.48,skew,length*.97)
      pen.stroke()
      if(length>80){
        pen.globalAlpha=.46
        pen.lineWidth=1.05
        for(let i=1;i<=11;i++)for(const side of [-1,1]){
          const v=.135+i*.064
          pen.beginPath();pen.moveTo(skew*(2.32*v*v-1.32*v),length*v)
          pen.quadraticCurveTo(width*side*.62,length*(v+.08),width*side*.8,length*(v+.25))
          pen.stroke()
        }
      }
    }
    pen.restore()
  }
  for(let k=0;k<8;k++){
    pen.save()
    pen.translate((k%4)*tile+tile/2,(Math.floor(k/4)+1)*tile)
    pen.scale(unit,-unit)
    if(k<2){
      leaf(0,2,0,k===0?81:67,185,k===0?1.05:.87,false)
    }else if(k<4){
      // Several twig forks with paired, oblique, pale-backed leaves. Leave
      // daylight through the crown, even from well beyond the deck.
      for(let i=0;i<6;i++){
        const reach=(i/5-.5)*2
        const x=reach*(45+r()*18)
        const y=(97+47*r())*(1-.28*Math.abs(reach))
        const tone=.34+.57*r()+.38*(1-Math.abs(reach))
        const px=x*.53+r()*35-17,py=y*(.25+.37*r())
        ink(101,74,43,tone)
        pen.lineWidth=1.7
        pen.beginPath();pen.moveTo(0,1);pen.quadraticCurveTo(px,py,x,y);pen.stroke()
        const count=10+Math.floor(5*r())
        for(let j=0;j<count;j++){
          const t=.19+.81*j/(count-1)
          const a=2*t*(1-t),b=t*t
          const angle=-.61*reach+(j%2?1:-1)*(.43+.63*r())
          const size=.68+.49*r(),value=tone*(.52+t*.42+.29*r())
          leaf(a*px+b*x,a*py+b*y,angle,(k===2?10:9)*size,(k===2?35:32)*size,value)
        }
        if(k===3&&r()<.34)
          for(let j=0;j<23;j++)leaf(x,y,(r()-.5)*2.92,.76,3+9*r(),.59+.52*r(),true)
      }
    }else{
      // A fringe of finer arching leaves between the folded flax fans.
      for(let i=0;i<23;i++){
        const side=(r()-.5)*2,root=(r()-.5)*34
        const end=side*(48+34*r())
        const tall=183-35*r(),reach=tall*(1-.81*Math.abs(side))
        const tint=.53+.7*r()
        const width=.72+1.37*r(),bend=root+(end-root)*.28
        if(k<6)ink(115,94,57,tint)
        else ink(77,92,47,tint)
        pen.beginPath();pen.moveTo(root-width,0)
        pen.quadraticCurveTo(bend-width,tall,end,reach)
        pen.quadraticCurveTo(bend+width,tall,root+width,0);pen.fill()
      }
    }
    pen.restore()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping
  return tex
}

export function sprays(u){
  return bush(u,foliage(),true)
}

export class Sprays extends Surface {
  // Arch selected shoots across their midsection to break the edge-on
  // silhouette. Both halves remain rooted to the supporting twig.
  spray(base,tip,width,angle,value,k,tilt=0,arch=0){
    const dx=Math.cos(angle)*width*.5,dz=Math.sin(angle)*width*.5
    const first=this.points.length/3
    const u=k%4,v=1-Math.floor(k/4)
    if(arch){
      const bend=new T.Vector3().crossVectors(new T.Vector3(dx,0,dz),tip.clone().sub(base)).normalize()
      const middle=base.clone().lerp(tip,.5).addScaledVector(bend,arch)
      for(const [j,pos] of [[0,base],[.5,middle],[1,tip]])for(const side of [-1,1]){
        const f=value*(.19+.81*j)
        this.vertex(pos.x+dx*side,pos.y+tilt*side*j,pos.z+dz*side,
          f*.94,f,f*.91,(u+.5+.491*side)/4,(v+j*.988+.005)/2)
      }
      this.panel(first,first+1,first+3,first+2)
      this.panel(first+2,first+3,first+5,first+4)
      return
    }
    for(let j=0;j<2;j++)for(const side of [-1,1]){
      const pos=j?tip:base,f=value*(j?1:.19)
      this.vertex(pos.x+dx*side,pos.y+tilt*side*j,pos.z+dz*side,
        f*.94,f,f*.91,(u+.5+.491*side)/4,(v+j*.988+.005)/2)
    }
    this.panel(first,first+1,first+3,first+2)
  }
  fan(rng,tip,radius,brightness){
    // Keep exactly the existing bank RNG stream. Secondary shoots use
    // a private stream so they never move the next tree on the hillside.
    const turn=tau*rng(),local=seeded(Math.floor(turn*894511))
    const shoots=Math.abs(tip.x)<14.1&&tip.z>-.7&&tip.y<3.8
    for(let i=0;i<13;i++){
      const a=i*tau/13+turn+.51*(local()-.5)
      const reach=radius*(.46+.68*rng())
      const rise=radius*(-.42+1.52*rng())
      const value=brightness*(.68+.56*rng())
      const k=rng()<.146?3:Math.floor(3*rng())
      const width=radius*(.66+.72*rng())
      const yaw=-a+.4*(rng()-.5)
      const tilt=(rng()-.5)*radius*.58
      const end=tip.clone().add(new T.Vector3(reach*Math.sin(a),rise,reach*Math.cos(a)))
      const joint=tip.clone().lerp(end,.37+.19*local())
      joint.y+=width*(local()-.54)*.23
      // Negative U marks the tapered stem, which needs no cutout.
      const side=new T.Vector3(Math.cos(a),0,-Math.sin(a))
      if(!shoots){
        this.spray(tip,end,width*.79,yaw,value,k===3?3:2,tilt)
        continue
      }
      const start=this.points.length/3
      for(const [p,d,f] of [[tip,.012,.27],[joint,.006,.53]])for(const sign of [-1,1])
        this.vertex(p.x+side.x*d*sign,p.y,p.z+side.z*d*sign,f,f,f,-1,0)
      this.panel(start,start+1,start+3,start+2)
      this.spray(joint,end,width*.63,yaw+local()-.5,value,k===3?3:2,tilt*.48,width*.118)
      const fork=joint.clone().lerp(end,.72)
      fork.addScaledVector(side,width*(local()<.5?-.39:.39))
      fork.y+=width*(local()-.34)*.57
      this.spray(joint,fork,width*.54,yaw+1.42,value*.92,2,-tilt*.63)
      if(i%2)continue
      // Opposing leaf blades at the exposed edge have their own normals.
      // Attach them inside the last visible twig fork.
      for(const sign of [-1,1]){
        const base=joint.clone().lerp(end,.58)
        const length=.079+.067*local()
        const blade=base.clone().lerp(end,.17)
        blade.addScaledVector(side,length*sign)
        blade.y+=length*(local()-.41)
        this.spray(base,blade,length*.8,-a-1.84+.57*local(),value*1.19,local()<.5?0:1,sign*length*.12)
      }
    }
  }
  tuft(rng,x,y,z,h,light,bronze){
    const turn=tau*rng()
    const base=new T.Vector3(x,y,z)
    for(let i=0;i<3;i++){
      const tip=base.clone()
      tip.x+=h*.25*(rng()-.5);tip.y+=h*(.73+.59*rng());tip.z+=h*.31*(rng()-.5)
      this.spray(base,tip,h*(1.3+.62*rng()),turn+i*1.06,light*(.75+.47*rng()),
        (bronze?4:6)+(rng()<.5?0:1))
    }
  }
}

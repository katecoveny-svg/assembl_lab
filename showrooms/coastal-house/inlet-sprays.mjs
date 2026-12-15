// Leaf-scale botanical profiles for the bank beside the deck. At eye level
// the broad, distant crown profiles give way to individual leaf pairs and
// blades. The eight cut-outs are drawn from seeded plant instructions once.
import * as T from 'three'
import {seeded,Surface,tau} from './inlet-surface.mjs'
import {bush} from './inlet-bush.mjs'
const tile=192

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
    ink(bloom?191:70,bloom?37:90,bloom?22:48,t)
    pen.beginPath();pen.moveTo(0,0)
    pen.bezierCurveTo(-width,length*.27,-width,length*.74,0,length)
    pen.bezierCurveTo(width,length*.8,width,length*.24,0,0)
    pen.fill()
    ink(bloom?193:103,bloom?28:129,bloom?15:76,t*.92)
    pen.beginPath();pen.moveTo(0,0)
    pen.bezierCurveTo(-width,length*.27,-width,length*.78,0,length)
    pen.fill()
    pen.restore()
  }
  for(let k=0;k<8;k++){
    pen.save()
    pen.translate((k%4)*tile+tile/2,(Math.floor(k/4)+1)*tile)
    pen.scale(1,-1)
    if(k<4){
      // Several twig forks with paired, oblique, pale-backed leaves. Leave
      // daylight through the crown, even from well beyond the deck.
      for(let i=0;i<17;i++){
        const reach=(i/16-.5)*2
        const x=reach*(55+r()*11)
        const y=(109+45*r())*(1-.28*Math.abs(reach))
        const tone=.34+.57*r()+.38*(1-Math.abs(reach))
        const px=x*.38+r()*21-10,py=y*(.35+.25*r())
        ink(101,74,43,tone)
        pen.lineWidth=1.7
        pen.beginPath();pen.moveTo(0,1);pen.quadraticCurveTo(px,py,x,y);pen.stroke()
        const count=6+Math.floor(5*r())
        for(let j=0;j<count;j++){
          const t=.28+.72*j/(count-1)
          const a=2*t*(1-t),b=t*t
          const angle=-.61*reach+(j%2?1:-1)*(.43+.63*r())
          const size=.68+.49*r(),value=tone*(.52+t*.42+.29*r())
          leaf(a*px+b*x,a*py+b*y,angle,(k===2?4.2:6.1)*size,(k===2?14:18)*size,value)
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
  return bush(u,foliage())
}

export class Sprays extends Surface {
  // Orthogonal spread around the branch axis holds at either end of the
  // deck. Several planes radiate from a common node, never camera billboards.
  spray(base,tip,width,angle,value,k,tilt=0){
    const dx=Math.cos(angle)*width*.5,dz=Math.sin(angle)*width*.5
    const first=this.points.length/3
    const u=k%4,v=1-Math.floor(k/4)
    for(let j=0;j<2;j++)for(const side of [-1,1]){
      const pos=j?tip:base,f=value*(j?1:.19)
      this.vertex(pos.x+dx*side,pos.y+tilt*side*j,pos.z+dz*side,
        f*.94,f,f*.91,(u+.5+.491*side)/4,(v+j*.988+.005)/2)
    }
    this.panel(first,first+1,first+3,first+2)
  }
  fan(rng,tip,radius,brightness){
    const step=tau/13,turn=tau*rng()
    for(let i=0;i<13;i++){
      const a=i*step+turn
      const reach=radius*(.46+.68*rng())
      const b=tip.clone()
      b.x+=reach*Math.sin(a);b.z+=reach*Math.cos(a)
      b.y+=radius*(-.15+1.47*rng())
      const value=brightness*(.68+.56*rng())
      const k=rng()<.146?3:Math.floor(3*rng())
      this.spray(tip,b,radius*(.66+.72*rng()),-a+.4*(rng()-.5),value,k,(rng()-.5)*radius*.58)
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

// Leaf-scale botanical profiles for the bank beside the deck. At eye level
// the broad, distant crown profiles give way to individual leaf pairs and
// blades. The eight cut-outs are drawn from seeded plant instructions once.
import * as T from 'three'
import {seeded,Surface,tau} from './inlet-surface.mjs'
import {bush} from './inlet-bush.mjs?v=grove3'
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
  // A folded, leathery blade. Put the colour break on the midrib and
  // lighten a few turned undersides, without a bright rim around every leaf.
  function leaf(x,y,angle,width,length,t,back=false){
    pen.save();pen.translate(x,y);pen.rotate(angle)
    const skew=width*(r()-.5)*.77
    const vein=width*(r()-.5)*.31
    const tint=back?[105,120,99]:[69,94,65]
    const warm=(r()-.47)*14
    const rgb=(f)=>'rgb('+tint.map((v,i)=>Math.floor((v+(1-i)*warm)*t*f)).join(',')+')'
    const ash=.71+.29*r()
    const wash=pen.createLinearGradient(-width,length*.06,width,length*.06-skew)
    wash.addColorStop(0,rgb(1.06))
    wash.addColorStop(.36,rgb(1.18))
    wash.addColorStop(.51,rgb(.98))
    wash.addColorStop(.54,rgb(.72*ash))
    wash.addColorStop(1,rgb(1.23*ash))
    pen.fillStyle=wash
    pen.beginPath();pen.moveTo(0,0)
    pen.bezierCurveTo(-width*.94,length*.24,-width,length*.91,skew,length)
    pen.bezierCurveTo(width,length*.95,width*.91,length*.29,0,0)
    pen.fill()
    if(length>80)pen.clip()
    pen.strokeStyle=rgb(1.38)
    pen.lineWidth=length*.013
    pen.beginPath();pen.moveTo(0,0)
    pen.quadraticCurveTo(vein,length*.52,skew,length*.95)
    pen.stroke()
    if(length>80){
      pen.globalAlpha=.39
      pen.lineWidth=1.03
      for(let i=1;i<=11;i++)for(const sign of [-1,1]){
        const v=.09+i*.074
        pen.beginPath();pen.moveTo(2*v*(1-v)*vein+v*v*skew,length*v)
        pen.quadraticCurveTo(width*sign*.62,length*(v+.08),width*sign*.8,length*(v+.25))
        pen.stroke()
      }
    }
    pen.restore()
  }
  function stamens(x,y){
    for(let i=0;i<29;i++){
      const a=(r()-.5)*3.32,size=6+10*r(),u=Math.sin(a)*size,v=Math.cos(a)*size
      ink(199,40,33,.55+.62*r())
      pen.lineWidth=.94
      pen.beginPath();pen.moveTo(x,y)
      pen.quadraticCurveTo(x+u*.21,y+v*.81,x+u,y+v);pen.stroke()
      ink(219,123,62,.82+.21*r())
      pen.fillRect(x+u,y+v,.98,1.12)
    }
  }
  function sprig(k){
    // The main stem forks partway along its length. Opposite pairs rotate
    // between nodes. Younger terminal leaves unfold closer to the shoot.
    const n=k===1?5:k===2?7:6,lean=(r()-.5)*37
    const stemX=lean*.41,stemY=32+27*r()
    ink(82,65,43,.87)
    pen.beginPath();pen.moveTo(0,.9);pen.lineTo(stemX,stemY);pen.lineWidth=3.15;pen.stroke()
    for(let i=0;i<n;i++){
      const reach=2*(i+.37+.3*r())/n-1
      const x=reach*63+lean*.59
      const y=(141+11*r())*(1-(.22+.41*r())*Math.abs(reach))+(k===1?13*reach:0)
      const start=.34+.66*r(),sx=stemX*start,sy=stemY*start
      const tone=.59+.46*r()+.11*reach
      const px=x*(.24+.59*r())+7*(r()-.5),py=sy+(y-sy)*(.17+.62*r())
      ink(108,78,54,tone)
      pen.lineWidth=1.65
      pen.beginPath();pen.moveTo(sx,sy);pen.quadraticCurveTo(px,py,x,y);pen.stroke()
      const pairs=4+Math.floor(r()*3)
      const tilt=(r()-.5)*.67
      for(let j=0;j<pairs;j++){
        const t=.14+.86*(j+.33*r())/pairs
        const cx=(1-t)**2*sx+2*t*(1-t)*px+t*t*x
        const cy=(1-t)**2*sy+2*t*(1-t)*py+t*t*y
        const spread=.56+.74*r()+.23*(1-t)
        for(const sign of [-1,1]){
          const angle=-.66*reach+tilt+sign*(spread+.35*(r()-.5))
          // Keep every blade clear of its neighbours in the atlas.
          const length=Math.min(85-Math.abs(cx),181-cy,(k===1?31:25)*(.68+.61*r()))
          const width=length*((k===1?.19:.265)+.16*r())*((i+j)%2?.86:1.04)
          const value=tone*(.64+.37*t+.34*r())
          leaf(cx,cy,angle,width,length,value,r()<.094)
        }
      }
      leaf(x,y,tilt-.42*reach,6.2,19+6*r(),tone*1.12)
      if(k===3&&i%3===1)stamens(x,y)
    }
  }
  for(let k=0;k<8;k++){
    pen.save()
    pen.translate((k%4)*tile+tile/2,(Math.floor(k/4)+1)*tile)
    pen.scale(unit,-unit)
    pen.beginPath();pen.rect(-95,.8,190,190);pen.clip()
    if(k===0){
      leaf(0,2,0,75,185,1.08)
    }else if(k<4){
      sprig(k)
    }else{
      // A fringe of finer arching leaves between the folded flax fans.
      for(let i=0;i<31;i++){
        const side=(r()-.5)*2,root=(r()-.5)*34
        const end=side*(59+31*r())
        const tall=181-48*r(),reach=tall*(1-(k%2?.82:.51)*Math.abs(side))
        const tint=.53+.7*r()
        const width=.85+1.67*r(),bend=root+(end-root)*(.14+.48*r())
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
  // Filtering must mix covered colour with transparent black before
  // the foliage shader restores the edge colour from coverage.
  tex.premultiplyAlpha=true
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
    const flip=((first>>1)^Math.floor(value*1593))&1?-1:1
    const u=k%4,v=1-Math.floor(k/4)
    if(arch){
      const bend=new T.Vector3().crossVectors(new T.Vector3(dx,0,dz),tip.clone().sub(base)).normalize()
      const middle=base.clone().lerp(tip,.5).addScaledVector(bend,arch)
      for(const [j,pos] of [[0,base],[.5,middle],[1,tip]])for(const side of [-1,1]){
        const f=value*(.13+.89*j)
        this.vertex(pos.x+dx*side,pos.y+tilt*side*j,pos.z+dz*side,
          f*.94,f,f*.91,(u+.5+.491*side*flip)/4,(v+j*.988+.005)/2)
      }
      this.panel(first,first+1,first+3,first+2)
      this.panel(first+2,first+3,first+5,first+4)
      return
    }
    for(let j=0;j<2;j++)for(const side of [-1,1]){
      const pos=j?tip:base,f=value*(j?1:.13)
      this.vertex(pos.x+dx*side,pos.y+tilt*side*j,pos.z+dz*side,
        f*.94,f,f*.91,(u+.5+.491*side*flip)/4,(v+j*.988+.005)/2)
    }
    this.panel(first,first+1,first+3,first+2)
  }
  fan(rng,tip,radius,brightness){
    // Keep exactly the existing bank RNG stream. Secondary shoots use
    // a private stream so they never move the next tree on the hillside.
    const turn=tau*rng(),local=seeded(Math.floor(turn*894511)^(Math.round(tip.x*101)<<9))
    const skew=(local()-.5)*1.3,lean=(local()-.5)*.51
    // A low cushion plant is narrower than a hand span on each side.
    // At that scale use the leaf pairs already present in the atlas.
    const shoots=radius>.265&&Math.abs(tip.x)<14.1&&tip.z>-.7&&tip.y<3.8
    for(let i=0;i<13;i++){
      const a=i*2.399963+turn+.59*(local()-.5)
      const reach=radius*(.31+.76*rng())
      const rise=radius*(-.22+1.28*rng()+lean*Math.cos(a))
      const value=brightness*(.68+.56*rng())
      const k=rng()<.146?3:(rng()<.44?1:2)
      const width=radius*(.71+.8*rng())
      const yaw=-a+skew+1.23*(rng()-.5)
      const tilt=(rng()-.5)*radius*.58
      const end=tip.clone().add(new T.Vector3(reach*Math.sin(a),rise,reach*Math.cos(a)))
      const joint=tip.clone().lerp(end,.24+.23*local())
      joint.y+=width*(local()-.54)*.23
      // Negative U marks the tapered stem, which needs no cutout.
      const side=new T.Vector3(Math.cos(a),0,-Math.sin(a))
      if(!shoots){
        this.spray(tip,end,width*.79,yaw,value,k,tilt)
        continue
      }
      const start=this.points.length/3
      for(const [p,d,f] of [[tip,.012,.27],[joint,.006,.53]])for(const sign of [-1,1])
        this.vertex(p.x+side.x*d*sign,p.y,p.z+side.z*d*sign,f,f,f,-1,0)
      this.panel(start,start+1,start+3,start+2)
      this.spray(joint,end,width*.63,yaw+local()-.5,value,k,tilt*.48,width*(local()-.5)*.34)
      const fork=joint.clone().lerp(end,.72)
      fork.addScaledVector(side,width*(local()<.5?-.39:.39))
      fork.y+=width*(local()-.34)*.57
      this.spray(joint,fork,width*.55,yaw+1.12,value*.93,k===1?2:1,-tilt*.63)
      if(i%2)continue
      // Opposing leaf blades at the exposed edge have their own normals.
      // Attach them inside the last visible twig fork.
      for(const sign of [-1,1]){
        const base=joint.clone().lerp(end,.58)
        const length=Math.min(.068+.059*local(),.22*radius)
        const blade=base.clone().lerp(end,.17)
        blade.addScaledVector(side,length*sign)
        blade.y+=length*(local()-.41)
        this.spray(base,blade,length*(.63+.26*local()),-a-1.84+.57*local(),value*1.19,0,sign*length*.12)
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

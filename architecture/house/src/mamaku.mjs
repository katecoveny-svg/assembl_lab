// Local mamaku. The surface bends along the rachis and across its rib.
// Pinnules are cut out on the surface so they keep their separation at
// close range without a separate mesh for each little pair.
import * as T from 'three'
import {instances,strips} from '../../../shared/garden/woodland.mjs?v=plates2'
import {random} from '../../../shared/garden/random.mjs'
const {sin,cos,PI}=Math
let blade,bole
function texture(width,height,paint){
  const c=document.createElement('canvas')
  c.width=width
  c.height=height
  paint(c.getContext('2d'))
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function fernLeaf(ctx){
  const rand=random(112)
  ctx.translate(256,2047)
  ctx.fillStyle='#71694b'
  ctx.beginPath()
  ctx.moveTo(-10,0);ctx.lineTo(-1,-2036);ctx.lineTo(1,-2036);ctx.lineTo(10,0)
  ctx.fill()
  ctx.lineWidth=1.8
  ctx.strokeStyle='#bcb975'
  ctx.stroke()
  for(let j=0;j<39;j++)for(const sign of [-1,1]){
    const u=(j+(sign>0?.48:0)+.17*rand())/39
    const size=(174+48*rand())*sin((.09+.905*u)*PI)**.79*(1.13-.31*u)
    const bend=.14+.67*u+.27*rand()
    const n=Math.ceil(size/8.25)+3
    ctx.save()
    ctx.translate(0,-221-1803*u)
    ctx.scale(sign,1)
    const mid=t=>-size*t*(bend+.18*t)
    const hue=73+rand()*23
    for(let i=0;i<n;i++)for(const dir of [-1,1]){
      const t=(i+.2*dir+.6)/n,x=t*size,y=mid(t)
      const len=(13+rand()*8.3)*(1-.57*t*t)*Math.min(1,size/93)
      const w=3.23+rand()*1.71,end=x+len*(.45+.19*t)
      const tip=y+dir*len-.33*len*bend
      ctx.fillStyle='hsl('+hue+' 39% '+(36+13*t+12*rand()+5*dir)+'%)'
      ctx.beginPath()
      ctx.moveTo(x-w,y+1)
      ctx.quadraticCurveTo(x-1,y+dir*len*.81,end,tip)
      ctx.quadraticCurveTo(x+1.7*w,y+dir*len*.25,x+w,y-1)
      ctx.fill()
    }
    ctx.lineWidth=2
    ctx.strokeStyle='#728349'
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(.5*size,-.5*size*bend,size,mid(1));ctx.stroke()
    ctx.restore()
  }
}
function fibres(ctx){
  const rnd=random(812)
  ctx.fillStyle='#514333'
  ctx.fillRect(0,0,512,1024)
  // Old frond bases leave paired scars under the coarse root fibres.
  for(let j=0;j<13;j++)for(let k=0;k<5;k++){
    const x=28+k*99+32*(j%2)+8*rnd(),y=32+j*77+19*rnd()
    const w=27+13*rnd(),h=34+19*rnd()
    ctx.fillStyle=j%3?'#312920':'#3e3426'
    ctx.strokeStyle='#82674b'
    ctx.lineWidth=4
    ctx.beginPath()
    ctx.moveTo(x-w,y)
    ctx.quadraticCurveTo(x,y-h*.6,x+w,y)
    ctx.quadraticCurveTo(x,y+h*2,x-w,y)
    ctx.fill();ctx.stroke()
  }
  for(let i=0;i<4900;i++){
    const x=rnd()*522-5,y=rnd()*1214-190
    ctx.strokeStyle='hsla('+(22+25*rnd())+',26%,'+(11+35*rnd())+'%,.62)'
    ctx.lineWidth=.55+2.9*rnd()
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+11*rnd()-6,y+26,x+17*rnd()-8,y+33+150*rnd());ctx.stroke()
  }
}
export function treeFerns(add,sites,seed=11){
  blade??=texture(512,2048,fernLeaf)
  bole??=texture(512,1024,fibres)
  bole.wrapT=T.RepeatWrapping
  const green=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:blade,alphaTest:.235})
  // Transmitted sunlight, strongest on new growth viewed from below.
  green.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        // Limit dark fringing as the thin pinnae narrow to a single pixel.
        diffuseColor.rgb*=1.+.86*(1.-diffuseColor.a);`)
      .replace('#include <opaque_fragment>',`
        float skyFill=clamp(length(irradiance)*.8,.09,1.);
        float vein=smoothstep(.12,.43,diffuseColor.g);
        float transmission=.0;
        #if NUM_DIR_LIGHTS > 0
          transmission=.21*max(0.,-dot(normal,directionalLights[0].direction));
        #endif
        vec3 filtered=vec3(.39,.47,.26)*(.81+.34*vein+transmission);
        outgoingLight+=skyFill*diffuseColor.rgb*filtered;
        #include <opaque_fragment>`)
  }
  const bark=new T.MeshLambertMaterial({map:bole})
  bark.userData.anchored=true
  const fibre=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const rand=random(seed),groups=[[],[],[]],stems=[]
  for(const [x,y,z,h,r] of sites){
    // Some older plants retain tall, fresh central fronds while others
    // have a low wind-combed crown. Keep both attached to the same stem.
    const young=h<1,form=young?2:h+1.6*rand()>4.95?0:1
    const width=r*(.82+.18*rand()),height=r*(young?.57+.36*rand():.63+.49*rand())
    groups[form].push([x,y+h,z,width,height])
    if(h>.14)stems.push([x,y-.07,z,(.055+.032*r)*(.89+.32*rand()),h+.089])
  }
  if(stems.length){
    const g=new T.CylinderGeometry(.96,1.27,1,13,8).translate(0,.5,0)
    const {position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const t=p.getY(i)
      const flare=1+.067*sin(t*PI*4)+.27*(1-t)**8+.054*sin(uv.getX(i)*PI*8+t*5)
      p.setX(i,p.getX(i)*flare+.94*sin(t*PI))
      p.setZ(i,p.getZ(i)*flare+.31*sin(t*PI*2))
      uv.setY(i,t*2.4)
    }
    g.computeVertexNormals()
    instances(add,g,bark,stems,rand)
  }
  for(const [form,clump] of groups.entries()){
    if(!clump.length)continue
    const pos=[],uv=[],tint=[],idx=[],ribs=strips()
    const count=[22,17,12][form],rows=form===2?10:16
    for(let j=0;j<count;j++){
      // Older tiers fall away from the centre, with breaks where a frond
      // has shed. Offset each emerging tier towards the brighter side.
      const age=j/(count-1),az=j*2.39996+.65*rand()+.32*sin(j*3.35)
      const lean=(rand()-.5)*.56+.14*sin(az),exposure=.5+.5*cos(az+.8*form)
      const spread=.67+.23*rand()+.14*exposure
      const length=spread*(1-.48*age**5-.19*(1-age)**6)
      const rise=.14+.38*age+.25*rand()+.12*exposure
      const fall=(form===2?.39:.81)*(1-.78*age)+.28*rand()-.08*exposure
      const c=new T.Color(age<.075&&form!==2?0x906c4a:[0xc3c687,0xbfd194,0x9dbc86,0xc9d48b][j%4])
      c.multiplyScalar(.645+.68*age+.09*rand())
      const breadth=(.119+.064*rand())*(.82+.28*length)
      for(let k=0;k<=rows;k++){
        const t=k/rows,r=length*(1.42*t-.42*t*t),a=az+lean*t
        const y=rise*(1-(1-t)**2.46)-fall*t**2.48+.027*t*sin(8*t+j*5.3)
        const roll=.45*sin(4*t+j)+.43*lean+.13*cos(11*t+j)
        for(let w=-1;w<=1;w++){
          const dx=w*breadth*(.37+.63*Math.min(1,4*t))*(1-.35*t*t)
          pos.push(r*cos(a)-dx*sin(a),y+dx*roll-Math.abs(dx)*(.22+.22*t),r*sin(a)+dx*cos(a))
          // The stem starts at the bottom of the canvas. CanvasTexture
          // flips it on upload, so V=0 is the crown and V=1 the fine tip.
          uv.push(.5+.5*w,t)
          const b=(.91+.16*t+.145*rand())*(w===0?1.04:.96)
          tint.push(b*c.r,b*c.g,b*c.b)
          const f=pos.length/3-1
          if(k&&w>-1)idx.push(f-4,f-1,f,f-4,f,f-3)
        }
      }
    }
    const g=new T.BufferGeometry()
    for(const [name,data,n] of [['position',pos,3],['uv',uv,2],['color',tint,3]])g.setAttribute(name,new T.Float32BufferAttribute(data,n))
    g.setIndex(idx)
    g.computeVertexNormals()
    // Use the same orientation for the emerging croziers and the crown.
    const spin=seed+83*form
    instances(add,g,green,clump,random(spin))
    if(form===2)continue
    for(let j=0;j<3;j++){
      const a=j*2.4,h=.32+.37*rand()
      ribs.ribbon((t,w)=>{
        const turn=Math.max(0,t-.6)*21,r=.044*(1-turn/10)
        const d=.14*Math.min(t,.6)+.044-r*cos(turn)
        return [d*cos(a)-w*sin(a),h*Math.min(1,t/.6)+r*sin(turn),d*sin(a)+w*cos(a)]
      },37,.009,new T.Color(0xa4a75d),0)
    }
    for(let j=0;j<39;j++){
      const a=j*2.4,h=.086+.47*rand()**1.55,extent=.041+.145*rand()
      ribs.ribbon((t,w)=>{
        const r=.024+extent*sin(2.54*t)+.024*t*sin(6*t+j)
        const turn=a+.21*sin(3*t+j),edge=w*(1-.82*t*t)
        return [r*cos(turn)-edge*sin(turn),-.005-h*t**1.55,r*sin(turn)+edge*cos(turn)]
      },6,.007+rand()*.017,new T.Color([0x796243,0x926d46,0x5e5034][j%3]),0)
    }
    instances(add,ribs.geometry(),fibre,clump,random(spin))
  }
}

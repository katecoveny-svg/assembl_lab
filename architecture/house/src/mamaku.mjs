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
  ctx.strokeStyle='#9b9f67'
  ctx.stroke()
  for(let j=0;j<39;j++)for(const sign of [-1,1]){
    const u=(j+(sign>0?.46:0)+.36*rand())/39
    const size=(164+55*rand())*sin((.078+.914*u)*PI)**.76*(1.13-.26*u)
    const bend=.17+.48*u+.24*rand()+.08*sin(15*u+sign)
    const n=Math.ceil(size/8.25)+3
    ctx.save()
    ctx.translate(0,-221-1803*u)
    ctx.scale(sign,1)
    const curl=.19+.106*sin(9*u+sign)
    const mid=t=>-size*t*(bend+curl*t)
    const hue=77+rand()*23+3*sin(15*u)
    for(let i=0;i<n;i++)for(const dir of [-1,1]){
      const t=(i+.2*dir+.6)/n,x=t*size,y=mid(t)
      const len=(13+rand()*9.5)*(1-.65*t*t)*Math.min(1,size/88)
      const w=3.23+rand()*1.71,end=x+len*(.45+.19*t)
      const tip=y+dir*len-.33*len*bend
      ctx.fillStyle='hsl('+hue+' 34% '+(37+7*t+10*rand()+4*dir+2*sin(3*u))+'%)'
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
// Tilt and compress each individual crown relative to its trunk. The same
// transform on the croziers keeps every emerging frond in its own centre.
function placeCrowns(add,geometry,material,sites,seed){
  const mesh=instances(add,geometry,material,sites,random(seed))
  const m=new T.Matrix4(),pose=new T.Object3D(),tone=new T.Color()
  for(let i=0;i<sites.length;i++){
    const [x,,z]=sites[i],shape=random(seed^Math.round(x*9769)^Math.round(z*7523))
    mesh.getMatrixAt(i,m)
    m.decompose(pose.position,pose.quaternion,pose.scale)
    pose.rotateX((shape()-.5)*.18)
    pose.rotateZ((shape()-.5)*.14)
    pose.scale.z*=.79+.21*shape()
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
    mesh.getColorAt(i,tone)
    const warmth=shape()-.5
    tone.r*=1+.22*warmth
    tone.b*=1-.26*warmth
    mesh.setColorAt(i,tone)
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
        diffuseColor.rgb*=1.+.61*(1.-diffuseColor.a);`)
      .replace('#include <opaque_fragment>',`
        float skyFill=clamp(length(irradiance)*.8,.09,1.);
        vec3 filtered=skyFill*vec3(.35,.40,.29);
        #if NUM_DIR_LIGHTS > 0
          float backlight=max(0.,-dot(normal,directionalLights[0].direction));
          filtered+=directionalLights[0].color*vec3(.045,.052,.026)*backlight;
        #endif
        outgoingLight+=diffuseColor.rgb*filtered;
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
      // Mature fronds reach furthest. The old outer tier hangs below
      // them and the small inner leaves are still folded along the rib.
      const age=j/(count-1),az=j*2.39996+.79*rand()+.36*sin(j*3.35)
      const opening=Math.max(0,(age-.66)/.34),old=Math.max(0,1-age/.31)
      const lean=(rand()-.5)*.72+.16*sin(az),exposure=.5+.5*cos(az+.8*form)
      const length=(.71+.17*rand()+.098*exposure)*(1-.59*opening**2-.24*old)
      const rise=.14+.26*age+.178*rand()+.068*exposure
      const fall=(form===2?.31:.64)*(1-.76*age)+.175*rand()+.21*old+.07*(1-exposure)
      const c=new T.Color([0xc0cb9b,0xb4c698,0xa2be91,0xc3cd93][j%4])
      c.lerp(new T.Color(0x91724c),old**1.7*(form===2?.34:.89))
      c.multiplyScalar(.81+.18*age+.13*rand()-.29*old)
      const breadth=(.137+.066*rand())*(.8+.25*length)*(1-.36*opening)
      const sweep=.1*sin(az*1.76),twist=.16*cos(az*1.41)
      for(let k=0;k<=rows;k++){
        const t=k/rows,arch=4*t*(1-t)
        const r=length*t*(1+.31*(1-t)),a=az+lean*t+sweep*arch
        const y=rise*(1-(1-t)**2.55)-fall*t**2.32+.023*t*sin(7*t+j*5.3)
        const roll=.37*sin(4*t+j)+.48*lean+twist*sin(8*t)
        const fold=.21+.21*t+.26*opening+.095*cos(6*t+az)
        for(let w=-1;w<=1;w++){
          const dx=w*breadth*(.3+.7*Math.min(1,4*t))*(1-.42*t*t)
          pos.push(r*cos(a)-dx*sin(a),y+dx*roll-Math.abs(dx)*fold,r*sin(a)+dx*cos(a))
          // Mirror alternating pinnae and keep the stem at V = 0.
          uv.push(.5+.5*w*(j%2?1:-1),t)
          const b=(.88+.12*arch+.115*rand()-.085*t**4)*(w===0?1.06:.97)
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
    placeCrowns(add,g,green,clump,spin)
    if(form===2)continue
    for(let j=0;j<3;j++){
      const a=j*2.4+rand()*.65,h=.17+.25*rand()
      const radius=.022+.013*rand(),reach=.068+.085*rand()
      ribs.ribbon((t,w)=>{
        const stem=Math.min(1,t/.59),turn=Math.max(0,t-.59)*20.9
        const r=radius*(1-turn/9.7),d=reach*stem**1.72+radius-r*cos(turn)
        return [d*cos(a)-w*sin(a),h*stem+r*sin(turn),d*sin(a)+w*cos(a)]
      },32,.0068,new T.Color([0x798750,0x889553,0x748351][j]),0)
    }
    for(let j=0;j<39;j++){
      const a=j*2.4,h=.086+.47*rand()**1.55,extent=.041+.145*rand()
      ribs.ribbon((t,w)=>{
        const r=.024+extent*sin(2.54*t)+.024*t*sin(6*t+j)
        const turn=a+.21*sin(3*t+j),edge=w*(1-.82*t*t)
        return [r*cos(turn)-edge*sin(turn),-.005-h*t**1.55,r*sin(turn)+edge*cos(turn)]
      },6,.007+rand()*.017,new T.Color([0x796243,0x926d46,0x5e5034][j%3]),0)
    }
    placeCrowns(add,ribs.geometry(),fibre,clump,spin)
  }
}

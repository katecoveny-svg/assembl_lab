// The loose pieces are separate from the display cabinetry. They move with
// the rug and remain individually selectable in both room entry points.
import * as T from 'three'
import {random} from '../../shared/garden/random.mjs'
import {attr,mat} from './workshop.mjs'

const {sin,cos,PI}=Math
const tx=3.475,tz=-2.36
const TAU=2*PI

function runner({part,add,shadow,panel,painted}){
  const x=tx,z=-2.62,w=4.06,d=3.36
  const fibre=new T.MeshStandardMaterial({
    color:0xd8bd98,map:painted.tidal,bumpMap:painted.tidal,bumpScale:.00139,roughness:.958
  })
  const braid=mat(0x887152,.94)
  part('rug',fibre,braid)
  shadow(x,0,z,w*1.6,d*1.69,.47)
  panel(x,.007,z,w,.014,d,braid,.005)
  const top=add(new T.PlaneGeometry(w-.008,d-.008),fibre,x,.015,z)
  top.rotation.x=-PI/2
  const rng=random(187),ends=[],colours=[]
  for(const side of [-1,1])for(let i=1;i<566;i++){
    const sx=x+side*w/2,sz=z+d*(i/566-.5)
    const l=.037+.027*rng(),t=rng()*.016-.008
    const shade=.55+.42*rng()
    for(let j=0;j<2;j++){
      const k=sz+j*.0018
      ends.push(sx-side*.003,.012,k,sx+side*.014,.003,k+t*.19,
        sx+side*.014,.003,k+t*.19,sx+side*l,.0008,k+t)
      for(let j=0;j<4;j++)colours.push(shade,shade*.77,shade*.46)
    }
  }
  const rim=new T.BufferGeometry()
  rim.setAttribute('position',attr(ends))
  rim.setAttribute('color',attr(colours))
  top.parent.add(new T.LineSegments(rim,new T.LineBasicMaterial({vertexColors:true})))
  part()
}

function binding(){
  // An original one-colour linen book jacket with embossed contour lines.
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=368
  const c=canvas.getContext('2d')
  c.fillStyle='#405a54';c.fillRect(0,0,512,368)
  c.save();c.translate(371,255);c.rotate(-.33)
  c.lineWidth=1.2
  c.strokeStyle='#99a697'
  for(let i=0;i<19;i++){
    c.beginPath()
    for(let k=0;k<160;k++){
      const a=TAU*k/160,r=(41+i*8)*(1+.17*cos(3*a)+.064*sin(5*a))
      c.lineTo(cos(a)*r*1.58,sin(a)*r)
    }
    c.closePath();c.stroke()
  }
  c.restore()
  c.fillStyle='#f3e6ca';c.font='46px Georgia, serif'
  c.fillText('Estuary',40,79)
  c.fillRect(44,101,96,2)
  c.font='14px Arial, sans-serif'
  c.fillText('FIELD NOTES     /     01',44,133)
  c.fillRect(11,0,1.2,368)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshStandardMaterial({map,roughness:.84})
}

function books({local,panel,shadow,add}){
  const paper=mat(0xeee1c9,.94),ink=mat(0x303337,.84),green=mat(0x405a54,.86)
  const foreEdge=mat(0xcfbfaa,.94)
  const jacket=binding()
  const x=tx-.141,z=tz+.018
  shadow(x,.395,z,.55,.406,.68)
  for(let i=0;i<2;i++){
    const cover=i?green:ink
    const y=.395+i*.04
    local(x+.014*i,y,z+.014*i,.176-.381*i,()=>{
      panel(0,.02,0,.258,.033,.178,paper,.001)
      for(const a of [.002,.038])panel(0,a,0,.268,.004,.188,cover,.0015)
      panel(-.131,.02,0,.008,.04,.187,cover,.0025)
      for(const h of [.011,.017,.028,.032])panel(.001,h,.089,.256,.0006,.001,foreEdge,0)
      if(i){
        const print=add(new T.PlaneGeometry(.266,.186),jacket,0,.0402,0)
        print.rotation.order='YXZ';print.rotation.y=PI;print.rotation.x=-PI/2
        print.castShadow=false
      }
    })
  }
  panel(x+.025,.41,z-.107,.018,.002,.066,mat(0xac6746),.0007)
}

function cup({lathe,ring,rail,add,shadow,pot},x,y,z){
  const glaze=pot(0xe4dac5,.29),rim=pot(0xa8754c,.43)
  const coffee=mat(0x854823,.24),cream=mat(0xe4bc89,.39)
  shadow(x,y,z,.228,.22,.58)
  lathe(x,y,z,[[0,0],[.04,0],[.044,.001],[.077,.008],[.084,.014],[.083,.016],[.078,.016],
    [.061,.011],[.042,.006],[.03,.005],[0,.005]],glaze)
  lathe(x,y+.005,z,[[0,0],[.027,0],[.03,.002],[.03,.008],[.037,.014],[.044,.029],[.047,.061],
    [.047,.066],[.046,.068],[.043,.068],[.042,.066],[.04,.036],[.03,.018],[0,.015]],glaze)
  ring(x,y+.0725,z,.044,.00135,rim)
  const curve=[[.043,.064],[.064,.064],[.069,.055],[.066,.043],[.053,.031],[.041,.03]]
  rail(curve.map(([a,b])=>[x+a,y+b,z-.012]),.0045,glaze,21,8)
  add(new T.CircleGeometry(.0422,56),coffee,x,y+.065,z).rotation.x=-PI/2
  ring(x,y+.065,z,.0401,.00155,rim)
  for(let i=0;i<5;i++){
    const o=add(new T.CircleGeometry(.022-i*.0028,16),cream,x,y+.06522,z+.014-i*.006)
    o.scale.y=.088+i*.018
    o.rotation.x=-PI/2;o.rotation.z=-.22
    o.castShadow=false
  }
}

function nesting({part,wood,shadow,lathe,rod,metal,felt,pot,rail}){
  const x=tx-.681,z=tz+.372
  const fruit=pot(0xb9a349,.57),peel=pot(0x9b9b52,.61)
  part('nest')
  shadow(x,.015,z,1.055,1.01,.58)
  for(let j=0;j<3;j++){
    const a=TAU*j/3+.29
    const px=x+cos(a)*.272,pz=z+sin(a)*.272
    shadow(px,.015,pz,.119,.117,.49)
    lathe(px,.015,pz,[[0,0],[.014,0],[.015,.008],[.016,.014],[0,.014]],felt,20)
    rod([px,.026,pz],[x+cos(a)*.18,.268,z+sin(a)*.18],.0144,wood)
    rod([x+cos(a)*.188,.249,z+sin(a)*.188],[x+cos(a)*.18,.265,z+sin(a)*.18],.018,metal)
  }
  lathe(x,.254,z,[[0,0],[.231,0],[.284,.002],[.322,.01],[.326,.014],[.327,.028],
    [.323,.034],[.316,.035],[.295,.027],[0,.027]],wood,72)
  const celadon=pot(0x426662,.24)
  const px=x-.041,pz=z+.024
  const bowl=lathe(px,.281,pz,[[0,0],[.055,0],[.064,.005],[.079,.021],[.139,.05],
    [.158,.063],[.159,.066],[.155,.068],[.141,.061],[.131,.058],[.07,.027],[.043,.016],[0,.015]],celadon,54)
  bowl.scale.z=.87
  shadow(px,.281,pz,.42,.33,.55)
  // Two different turns, weighed into the well of the bowl.
  for(const side of [-1,1]){
    const fx=px+.046*side,fz=pz-.019*side
    const body=lathe(fx,.305,fz,[[0,0],[.018,0],[.032,.007],[.04,.021],[.042,.038],
      [.036,.057],[.024,.073],[.017,.093],[.009,.1],[0,.099]],side===1?fruit:peel,23)
    body.rotation.z=-side*.33
    body.scale.setScalar(side===1?1:.88)
    const x1=fx+side*.03
    rail([[x1,.39+(side-1)*.004,fz],[x1+side*.004,.41+(side-1)*.004,fz],
      [x1+side*.016,.416+(side-1)*.004,fz+.007]],.0024,wood,8,5)
  }
  part()
}

export function setting(ctx){
  const {part,wood,shadow,lathe,metal,ring,felt,pot,palette,kit}=ctx
  runner(ctx)
  nesting(ctx)
  const stone=palette.slab.clone()
  part('table',stone)
  shadow(tx,.015,tz,1.69,1.57,.66)
  shadow(tx,.015,tz,.743,.719,.78)
  lathe(tx,.015,tz,[[0,0],[.179,0],[.184,.002],[.185,.011],[0,.011]],felt,60)
  const pedestal=lathe(tx,.023,tz,[
    [0,0],[.184,0],[.189,.005],[.19,.012],[.187,.02],[.18,.046],
    [.135,.216],[.129,.249],[.129,.266],[.134,.276],[.163,.298],[.217,.308],[0,.308]
  ],wood,240)
  const {position:p}=pedestal.geometry.attributes
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),angle=Math.atan2(p.getX(i),p.getZ(i))
    const fade=Math.min(1,Math.max(0,(y-.008)/.014),Math.max(0,(.289-y)/.014))
    const k=1-.049*fade*(.5+.5*cos(40*angle))
    p.setXYZ(i,p.getX(i)*k,y,p.getZ(i)*k)
  }
  pedestal.geometry.computeVertexNormals()
  ring(tx,.031,tz,.19,.0028,metal,88)
  lathe(tx,.33,tz,[[0,0],[.227,0],[.237,.004],[.239,.012],[0,.012]],felt,64)
  lathe(tx,.34,tz,[[0,0],[.415,0],[.495,.009],[.533,.016],[.548,.021],[.554,.026],
    [.5565,.033],[.556,.041],[.553,.047],[.546,.052],[.539,.055],[.48,.055],[0,.055]],stone,112)
  books(ctx)
  cup(ctx,tx+.112,.395,tz+.157)
  const blue=pot(0x374546,.37)
  const x=tx+.132,z=tz-.111
  shadow(x,.395,z,.308,.291,.73)
  lathe(x,.395,z,[[0,0],[.035,0],[.04,.004],[.054,.007],[.068,.023],[.075,.049],[.077,.068],
    [.074,.088],[.063,.115],[.044,.134],[.029,.149],[.025,.157],[.025,.18],[.03,.184],
    [.03,.19],[.022,.19],[.02,.186],[.019,.157],[.045,.123],[0,.12]],blue,56)
  ring(x,.58,z,.028,.0016,blue)
  kit.cuttings(x,.585,z,.59,27)
  part()
}

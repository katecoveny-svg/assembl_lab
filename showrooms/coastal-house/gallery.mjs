// Fixed gallery, wall-hung display and library. The gallery face must
// retain its gross specification dimensions and its own assignable material.
import * as T from 'three'
import {random} from '../../shared/garden/random.mjs'
import {mat} from './workshop.mjs'

function vessel(c,x,y,z,w,h,m){
  const {lathe,shadow}=c
  const profile=[[0,0],[.44,0],[.52,.01],[.61,.027],[.87,.19],[.975,.31],[1,.437],
    [.97,.536],[.88,.622],[.69,.73],[.449,.795],[.385,.853],[.37,.921],[.41,.965],
    [.41,.99],[.391,1],[.332,1],[.309,.968],[.311,.863],[.402,.768],[.54,.71],[0,.61]]
  lathe(x,y,z,profile.map(([r,b])=>[w*r,h*b]),m,41)
  shadow(x,y,z,w*3.7,w*3.4,.66)
}

export function gallery(c){
  const {add,box,panel,assembly,painted,wood,oak,metal,pot,palette,shadow,kit,trim}=c
  const wall=6.908,z=-2.9,x=wall-.294
  const plaster=mat(0xbcae98,.97)
  plaster.userData.gallery=true
  const black=mat(0x312a24,.79),clay=pot(0x8d5037,.68),paper=pot(0xeae1cb,.76),flint=pot(0x344442,.31)
  const led=mat(0xe5c790,.62)
  led.emissive.set(0xffbc69)
  assembly('cladding',()=>{
    box(wall,1.505,-4,.056,2.97,7.88,plaster)
    panel(wall-.033,.059,-4,.017,.118,7.86,wood,.002,2)
    panel(wall-.03,.122,-4,.01,.01,7.86,trim,0)
  })
  assembly('cabinetry',()=>{
    shadow(x,0,z,1.24,5.13,.72)
    panel(x,.084,z,.314,.168,3.726,black,.002)
    panel(x,.323,z,.426,.359,3.91,wood,.005,2)
    panel(x,.524,z,.465,.044,3.955,palette.slab,.007)
    for(let j=-3;j<=3;j++){
      const p=z+j*.555
      panel(x-.224,.318,p,.029,.33,.548,wood,.004,1)
      panel(x-.249,.452,p,.013,.009,.134,metal,.003)
      for(const end of [-1,1])panel(x-.244,.452,p+end*.053,.018,.009,.008,metal,.002)
    }
  })
  assembly('decor',()=>{
    panel(wall-.061,1.59,z,.057,1.309,2.227,wood,.005,2)
    panel(wall-.096,1.59,z,.018,1.278,2.196,black,.003)
    const linen=mat(0xfff1dc,.9)
    linen.map=painted.estuary;linen.bumpMap=painted.estuary;linen.bumpScale=.00055
    panel(wall-.104,1.59,z,.016,1.242,2.158,paper,.0015)
    const oil=add(new T.PlaneGeometry(2.156,1.24),linen,wall-.113,1.59,z)
    oil.rotation.y=-Math.PI/2
    vessel(c,x,.546,z-1.41,.151,.405,clay)
    kit.cuttings(x,.951,z-1.41,1.22,47)
    vessel(c,x,.546,z-1.13,.08,.253,flint)
    vessel(c,x,.546,z+1.29,.155,.161,flint)
    for(let i=0;i<3;i++){
      const y=.562+i*.032
      panel(x,y,z+.935,.217,.032,.246,[paper,wood,black][i],.002,2).rotation.y=.1-.09*i
    }
  })

  const first=2.233,last=4.455,w=last-first,cx=(first+last)/2,bz=-7.657
  assembly('cabinetry',()=>{
    panel(cx,1.48,bz-.147,w,2.96,.108,wood,.003,1)
    for(const end of [first,last])panel(end,1.48,bz+.013,.042,2.96,.415,wood,.004,1)
    panel(cx,.302,bz+.032,w,.576,.397,black,.002)
    for(let i=0;i<4;i++)panel(first+(i+.5)*w/4,.307,bz+.24,w/4-.008,.522,.041,wood,.003,1)
    for(const y of [.594,1.193,1.792,2.391,2.928]){
      panel(cx,y,bz+.026,w,.046,.409,wood,.003,0)
      if(y>1){
        panel(cx,y-.026,bz+.165,w-.133,.008,.037,trim,.001)
        box(cx,y-.031,bz+.165,w-.154,.004,.019,led)
      }
    }
  })
  const wash=wood.clone()
  const size=128,buffer=new Uint8Array(size*size*4)
  for(let i=0;i<size;i++)for(let j=0;j<size;j++){
    const v=Math.exp(3.92*(i/size-1))*(1-Math.exp(-.19*Math.min(j,size-j)))
    buffer.set([255*v,185*v,111*v,255],4*(i*size+j))
  }
  wash.emissiveMap=new T.DataTexture(buffer,size,size)
  wash.emissiveMap.magFilter=T.LinearFilter
  wash.emissiveMap.needsUpdate=true
  wash.emissive.setHex(0xffbf77)
  assembly('cabinetry',()=>{
    for(const y of [.893,1.492,2.091,2.658]){
      const backing=add(new T.PlaneGeometry(w-.044,y>2.6?.49:.552),wash,cx,y,bz-.091)
      backing.castShadow=false
    }
  })
  assembly('decor',()=>{
    const rng=random(813)
    const bindings=[paper,flint,clay,black,wood]
    for(const [row,offset] of [[0,.08],[1,.55],[2,.13]]){
      let x=first+w*offset
      const y=.617+row*.599
      for(let i=0;i<11;i++){
        const t=.023+.043*rng(),h=.218+.131*rng()
        if(x+t>last-.055)break
        const cover=bindings[(i+row)%5],spine=bz+.171-.021*rng()
        panel(x+t/2,y+h/2-.001,spine-.116,t-.004,h-.002,.201,paper,0)
        panel(x+t/2,y+h/2,spine-.008,t-.001,h,.018,cover,.003)
        for(const end of [-1,1])panel(x+t/2+end*(t/2-.002),y+h/2,spine-.107,.003,h,.199,cover,0)
        for(const j of [.046,h*.767,h*.799]){
          panel(x+t/2,y+j,spine+.001,t*.61,.004,.002,i%5===0?trim:paper,0)
        }
        x+=t
      }
    }
    for(const [row,offset] of [[0,.74],[1,.22],[2,.67]]){
      const x=first+w*offset
      vessel(c,x,.617+row*.599,bz+.054,.108+.012*row,.262+.038*row,bindings[2-row])
    }
    for(let j=0;j<3;j++){
      const book=panel(first+.94,1.815+.017+j*.034,bz+.063,.316,.034,.224,bindings[(2+j)%5],.002)
      book.rotation.y=.15-.155*j
    }
    for(let j=0;j<3;j++)vessel(c,first+1.169+j*.223,2.414,bz+.052,.08+.016*j,[.227,.32,.163][j],bindings[3-j])
  })
  return light=>{
    led.emissiveIntensity=[1.32,2.06,.15][light]
    wash.emissiveIntensity=[.17,.32,.02][light]
  }
}

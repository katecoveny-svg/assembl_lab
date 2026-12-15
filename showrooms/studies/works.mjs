import {group,mesh,box,drum,rod,ring,frame,bake,tree,tuft,rnd,tone as C,slab,material,ribbon,ghost,glow} from './kit.mjs'
import {phase} from '../shared/decision.mjs'
import * as T from 'three'

// A client-facing sequence, without machinery settings or a lift calculation.
function cabin(root){
  const g=group(root)
  box(g,0,.085,0,3,.17,4.22,C.steel)
  box(g,0,1.38,0,2.9,2.57,4.11,C.house)
  for(let i=0;i<27;i++)for(const side of [-1,1])box(g,side*1.476,1.475,-2.012+i*.155,.044,2.52,.137,i%5===1?C.board:C.timber)
  const dark=material(C.window,{metalness:.26,roughness:.21})
  for(const i of [-1,0,1]){
    box(g,i*.839,1.39,2.081,.789,2.33,.087,dark)
    box(g,i*.839-.414,1.39,2.14,.044,2.432,.09,C.ink)
    box(g,i*.839,2.054,2.137,.842,.035,.04,C.ink)
  }
  for(const h of [.19,2.629])box(g,0,h,2.13,2.724,.068,.122,C.ink)
  for(let j=0;j<7;j++)box(g,-1.372+j*.453,2.759,0,.08,.109,4.24,C.board)
  for(let j=0;j<5;j++)box(g,0,2.799,-2.01+j*1.007,2.96,.097,.091,C.timber)
  return bake(g)
}
function truck(root){
  const g=group(root)
  box(g,0,.527,0,2.35,.265,4.4,C.steel,.054)
  box(g,0,.699,0,2.46,.105,4.42,0x915c3d)
  for(let i=0;i<11;i++)box(g,i*.216-1.08,.758,0,.198,.041,4.317,C.board)
  for(const side of [-1,1])for(const pos of [-1.66,1,1.69]){
    drum(g,side*1.077,.321,pos,.355,.355,.28,0x263130,18).rotation.z=1.571
    drum(g,side*1.232,.321,pos,.179,.179,.042,C.pewter,16).rotation.z=1.571
  }
  for(const side of [-1,1])box(g,side*.927,.533,2.224,.217,.103,.066,C.berry)
  return bake(g)
}
function marker(g,x,z){
  box(g,x,.069,z,.297,.061,.297,C.ink)
  drum(g,x,.244,z,.039,.124,.337,0xe1762f,10)
  drum(g,x,.263,z,.072,.087,.063,C.canvas,10)
}
export function construction(root){
  const fixed=group(root),seed=rnd(943)
  slab(fixed,13,12,.35,0xbbb295)
  const earth=group(root),site=group(root)
  box(earth,0,.008,-1.91,9.7,.05,6.721,0xbb976e)
  for(let i=0;i<42;i++)box(earth,-4.66+seed()*9.31,.041,-5.07+seed()*6.23,.083+seed()*.073,.016,.312,C.sandstone)
  for(let j=0;j<6;j++)box(earth,-4.654,.114+j*.104,-1.07,.13,.091,2.933,C.board)
  bake(earth)
  box(site,0,.028,-1.79,9.659,.055,6.291,0x90a469)
  for(let i=0;i<7;i++)box(site,0,.09,1.069+i*.14,6.84,.13,.128,C.board)
  for(let i=0;i<8;i++)tuft(site,-4.216,.032,-4.43+i*.727,.32,C.fern,i+2)
  bake(site)
  box(fixed,0,.002,4.65,13,.056,2.695,0x818783)
  box(fixed,0,.069,2.68,13,.12,1.19,C.linen)
  for(let x=-6;x<=6;x+=1.2)box(fixed,x,.136,2.68,.018,.01,1.16,0xa8a495)
  for(let x=-5.9;x<=6;x+=1.31)box(fixed,x,.033,4.684,.74,.008,.068,C.chalk)
  box(fixed,0,.074,3.31,13,.143,.114,0xc5bcad)
  for(let i=0;i<12;i++)tree(fixed,-5.93+i*1.073,-5.322,.48+seed()*.452,5+i)
  for(const x of [-6.18,6.18])for(let z=-4;z<1.8;z+=.51)tuft(fixed,x,.019,z,.26+.274*seed(),C.fern,Math.round(z*1231))
  for(const sign of [-1,1]){
    box(fixed,sign*6.361,.539,-1.798,.055,1.12,7.521,C.bark)
    for(let j=0;j<11;j++)box(fixed,sign*6.314,.61,-5.463+j*.746,.123,1.25,.108,C.board)
  }
  bake(fixed)
  const gate=[-1,1].map(()=>group(root))
  for(const g of gate){
    box(g,0,.767,0,1,1.5,.069,C.sage)
    for(let j=0;j<3;j++)box(g,0,.184+j*.579,.041,1,.043,.055,C.ink)
    bake(g)
  }
  const posts=[-1,1].map(()=>box(root,0,.83,1.96,.1,1.66,.11,C.ink))
  const pads=[-1,1].map(()=>{
    const pad=group(root)
    for(const x of [-1.24,0,1.24]){
      for(const z of [-1.806,0,1.806])drum(pad,x,.214,z,.135,.135,.38,0xbdb6a6,12)
      box(pad,x,.407,0,.135,.169,4.19,C.bark)
    }
    frame(pad,0,0,3,4.236,.118,0xf8e9ba,.026)
    return bake(pad)
  })
  const bases=[-1,1].map(()=>{const f=group(root);frame(f,0,0,3,4.236,.086,C.cream,.044);return bake(f)})
  const modules=[cabin(root),cabin(root)]
  const roof=group(root)
  box(roof,0,0,0,7.27,.196,4.971,C.ink)
  for(let i=0;i<23;i++)box(roof,-3.59+i*.326,.109,0,.021,.04,4.962,C.steel)
  box(roof,0,-.17,2.337,7.233,.152,.096,C.timber)
  bake(roof)
  const trailer=truck(root)
  const crane=group(root)
  drum(crane,0,.196,0,.596,.65,.248,C.steel)
  drum(crane,0,.491,0,.409,.41,.36,C.gold)
  const mast=6.512
  box(crane,0,1.639,0,.29,2.451,.302,C.gold)
  rod(crane,[0,.513,0],[0,mast,0],.152,C.gold,.123)
  rod(crane,[0,1.19,0],[-.148,mast,-.153],.074,C.steel,.048)
  box(crane,0,mast-.392,-.133,.554,.493,.53,C.gold,.032)
  box(crane,0,mast-.338,.183,.471,.271,.105,C.window)
  const sweep=group(crane,0,mast,0)
  const jib=group(sweep)
  box(jib,0,0,1.71,.17,.207,3.52,C.gold)
  box(sweep,0,.003,-.47,.481,.39,.571,C.steel)
  rod(sweep,[0,.1,-.36],[0,.721,.097],.056,C.gold)
  rod(jib,[0,.721,.097],[0,.103,3.493],.024,C.steel)
  // A single visual attachment follows the module through each transfer.
  // It has no dimensions or equipment data in the customer brief.
  const cable=group(root)
  const rope=drum(cable,0,0,0,.026,.026,1,C.ink,8)
  const sling=group(cable)
  box(sling,0,.468,0,.26,.17,.283,C.gold,.024)
  for(const sx of [-1,1])for(const sz of [-1,1]){
    rod(sling,[0,.474,0],[sx*1.335,.002,sz*1.839],.026,C.steel,.014,7)
  }
  bake(sling)
  const shown=group(root)
  const disc=mesh(shown,new T.CircleGeometry(3.82,80),ghost(0xe27a32,.191),0,.166,0)
  disc.rotation.x=-Math.PI/2
  ring(shown,0,.176,0,3.82,0xce6e2d,.025)
  const queue=group(root)
  for(let i=0;i<8;i++)marker(queue,-2.09+i*.603,3.199)
  bake(queue)
  const front=group(root),hold=group(root),side=group(root)
  ribbon(front,[[-5.9,2.64],[5.9,2.64]],.153,glow(0x165649),.112,.458)
  ribbon(hold,[[-5.9,2.64],[5.9,2.64]],.176,glow(0xb83f20),.112,.458)
  // The illustrative side route runs behind the pads, inside the example site.
  ribbon(side,[[-6,2.64],[-5.84,2.64],[-5.84,-4.51],[5.84,-4.51],[5.84,2.64],[6,2.64]],.173,glow(0x185848),.126,.4)
  const gateEdge=glow(0x19695e)
  const measure=box(root,0,.173,1.965,1,.031,.121,gateEdge)
  return {update(s,d){
    const p=s.t*.01
    earth.visible=p<.905;site.visible=!earth.visible
    const halfGap=(d.w+.118)/2
    for(let i=0;i<2;i++){
      const sign=i?1:-1,x=d.gateX+sign*d.gate/2,limit=sign*(d.working&&s.corridor?5.26:6.36)
      gate[i].position.set((x+limit)*.5,.01,1.96)
      gate[i].scale.x=Math.abs(limit-x)
      posts[i].position.x=x
      gate[i].visible=posts[i].visible=p<.92
      const px=sign*halfGap
      bases[i].position.set(px,.005,-1.47);bases[i].visible=p<.32
      pads[i].position.set(px,.005,-1.47);pads[i].visible=p>=.14
      pads[i].scale.set(d.w/3,Math.max(.018,phase(p,.14,.303)),1)
      bases[i].scale.x=d.w/3
      modules[i].scale.x=d.w/3
    }
    measure.position.x=d.gateX;measure.scale.x=d.gate
    gateEdge.color.setHex(d.spare<0?0xbd3f26:0x27654f)
    measure.visible=p<.92
    for(const [i,module] of modules.entries()){
      const present=i<d.placed
      module.visible=present||d.working&&d.placed===i
      if(present)module.position.set(i?d.otherX:d.targetX,.501,-1.47)
      else module.position.set(d.mx,d.my,d.mz)
    }
    trailer.visible=d.working&&(d.blocked||d.u<.776)
    trailer.position.set(d.gateX,.039,d.trailerZ)
    const roofK=phase(p,.776,.914)
    roof.visible=roofK>.001;roof.position.set(0,3.47+(1-roofK)*2.059,-1.47)
    roof.scale.x=(d.w*2+.68)/7.27
    shown.visible=crane.visible=queue.visible=d.working
    shown.position.set(d.gateX,0,.53)
    crane.position.set(Math.sign(d.gateX)*4.69,0,1.09)
    // Point the rotating boom at the visible module. Its last beats
    // move back over the street for the next arrival.
    const back=phase(d.u,.981,1)
    const dx=d.mx+(d.gateX-d.mx)*back-crane.position.x
    const dz=d.mz+(4.64-d.mz)*back-crane.position.z
    sweep.rotation.y=Math.atan2(dx,dz)
    jib.scale.z=Math.hypot(dx,dz)/3.43
    cable.visible=d.hook
    cable.position.set(d.mx,d.my+2.861,d.mz)
    sling.scale.x=d.w/3
    const length=mast-cable.position.y-.47
    rope.position.y=.47+length*.5
    rope.scale.y=length
    queue.position.x=d.gateX
    front.visible=!d.working;hold.visible=d.working&&!s.corridor;side.visible=d.working&&!!s.corridor
    return {yaw:-28,pitch:35,height:15.71,width:19.83,target:[0,1.28,.06],light:[-.37,.9,.62]}
  }}
}

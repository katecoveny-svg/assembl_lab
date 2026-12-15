import * as T from 'three'
import {group,box,rod,drum,tree,tuft,specimen,bake,tone as C,slab,table,boards,hut,material,frame,rad,rnd,mesh} from './kit.mjs'
import {lot,bladeCentre,stone} from './seasons.mjs'
import {phase} from '../shared/decision.mjs'

export function backyard(root){
  const fixed=group(root),seed=rnd(923)
  slab(fixed,12,10,.37,0x92a276)
  // Three cut edges keep the pool visible. Inner pavement and decking use
  // the same rectangles as the analytic sun samples.
  for(const [x0,x1,z0,z1,h] of lot.walls){
    box(fixed,(x0+x1)/2,h/2,(z0+z1)/2,x1-x0,h,z1-z0,0xbba382)
    for(let i=0;i<6;i++){
      box(fixed,(x0+x1)/2,h*(.08+i*.17),(z0+z1)/2,x1-x0+.024,.066,z1-z0+.024,0x9a825f)
    }
  }
  const [l,r,n,s,h]=lot.house
  const house=hut(fixed,(l+r)/2,(n+s)/2,r-l,s-n,.1,h-.2)
  const pitch=lot.slope*rad,depth=(s-n)/Math.cos(pitch)
  const roof=group(house,0,h+.515,0)
  roof.rotation.x=-pitch
  box(roof,0,0,0,r-l+.32,.083,depth+.22,C.ink)
  for(let i=0;i<30;i++)box(roof,-5.41+i*.371,.046,0,.023,.022,depth+.19,C.steel)
  box(house,0,h+.485,(s-n)*.5,r-l+.1,1.18,.061,C.timber)
  for(const sign of [-1,1])for(let j=0;j<21;j++){
    const rise=(j+.42)/21*1.13
    box(house,sign*(r-l)*.5,h-.072+rise/2,(j-10)*(s-n)/21,.112,rise+.081,(s-n)/21+.002,C.timber)
  }
  for(let i=0;i<7;i++){
    const x=(i-3)*1.29
    box(roof,x,.104,0,1.238,.078,2.63,0x9d9991)
    box(roof,x,.159,0,1.193,.036,2.57,material(0x263d52,{metalness:.23,roughness:.29}))
    for(let j=0;j<4;j++)box(roof,x+(j-1.5)*.241,.179,0,.008,.006,2.55,0x647c85)
    for(let j=0;j<9;j++)box(roof,x,.18,(j-4)*.257,1.186,.006,.009,0x647c85)
  }
  const [x0,x1,z0,z1,y]=lot.deck,w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2
  box(fixed,x,.079,z,w,.155,d,C.bark)
  boards(fixed,x,y-.035,z,w,d,22)
  table(fixed,x,y,z,3)
  frame(fixed,x,z,w,d,lot.height-.02,C.house,.125)
  for(const i of [x0,x1])for(const j of [z0,z1]){
    box(fixed,i,lot.height/2,j,.107,lot.height,.107,C.house)
    box(fixed,i,.232,j,.136,.085,.136,C.steel)
  }
  const louvers=Array.from({length:lot.blades},(_,i)=>box(root,x,lot.height,bladeCentre(i),w-.063,lot.thickness,lot.chord,0xf2ebd6))
  const [a,b,c,e]=lot.pool,px=(a+b)/2,pz=(c+e)/2
  box(fixed,px,.012,pz,b-a+.54,.05,e-c+.54,C.sandstone)
  frame(fixed,px,pz,b-a+.19,e-c+.19,.102,C.linen,.18)
  const water=material(stone[0],{roughness:.21,metalness:.11})
  // A shallow wave field catches a different highlight as the solar angle changes.
  const surface=mesh(root,new T.PlaneGeometry(b-a,e-c,52,64),water,px,.054,pz)
  surface.rotation.x=-Math.PI/2
  const v=surface.geometry.attributes.position
  for(let i=0;i<v.count;i++)v.setZ(i,.009*Math.sin(12*v.getX(i)+9*v.getY(i))+.004*Math.cos(23*v.getY(i)-5*v.getX(i)))
  surface.geometry.computeVertexNormals()
  for(const dz of [-.27,.27]){
    const k=pz-1.71+dz
    rod(fixed,[b-.19,.05,k],[b-.19,.42,k],.029,C.pewter)
    rod(fixed,[b-.19,.42,k],[b+.12,.42,k],.029,C.pewter)
    rod(fixed,[b+.12,.42,k],[b+.12,.1,k],.029,C.pewter)
  }
  for(let i=0;i<4;i++)box(fixed,b-.19,.083+i*.068,pz-1.71,.046,.028,.57,C.pewter)
  for(let i=0;i<7;i++)box(fixed,-4.31+i*.734,.035,-1.66,.713,.07,.57,C.sandstone)
  for(let i=0;i<6;i++)box(fixed,.437,.035,-2.74+i*.78,.56,.07,.71,C.sandstone)
  specimen(fixed,'Tī kōuka',-4.77,-3.961,3.167,19,false)
  specimen(fixed,'Tī kōuka',5.13,.533,2.483,22,false)
  specimen(fixed,'Harakeke',-3.733,-4.018,1.039,46,false)
  specimen(fixed,'Harakeke',5.139,-1.06,1.279,56,false)
  specimen(fixed,'Hebe',-1.725,-4.337,.706,87,false)
  for(const [u,v,scale,k] of [[-2.75,-4.22,.86,33],[5.15,-3.86,.91,8]])tree(fixed,u,v,scale,k,0,false)
  for(let j=0;j<38;j++){
    const x=j<24?-5.51+seed()*5.7:4.7+.96*seed(),z=j<24?-4.53+seed()*.97:-4.53+seed()*6.12
    tuft(fixed,x,.018,z,.22+seed()*.35,[C.fern,C.pine,C.leaf][j%3],j*23)
  }
  for(const x of [-3.2,-1.83]){
    const chair=group(fixed,x,.075,-2.74)
    box(chair,0,.134,0,.73,.074,1.48,C.timber)
    box(chair,0,.21,.21,.69,.12,1.11,C.canvas,.043)
    box(chair,0,.30,-.52,.69,.12,.54,C.sage,.043).rotation.x=.51
    for(const side of [-1,1])for(const sign of [-1,1])box(chair,.292*side,.04,.61*sign,.041,.201,.042,C.steel)
  }
  drum(fixed,-2.54,.204,-2.66,.236,.19,.344,C.clay)
  bake(fixed)
  return {update(s,d){
    for(const blade of louvers)blade.rotation.x=s.open*rad
    water.color.set(stone[s.lining])
    return {light:d.sun.dir,strength:d.sun.light?phase(d.sun.pos.elevation,0,32):0,yaw:-146,pitch:37,height:15.04,width:19.3,target:[0,1.21,0]}
  }}
}

import * as T from 'three'
import {brushedMetal,oiledTeak} from './summer-furnishings.mjs?v=terrace12'
import {random} from '../../../shared/garden/random.mjs'

// Continuous bookmatched stone across the slab, return and splashback.
let quarry
function honed(stone){
  if(!quarry){
    const n=512,bytes=new Uint8Array(n*n*4),r=random(91)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=i*6.283/n,y=j*6.283/n
      const fine=.021*Math.sin(34*x+11*y)+.043*Math.cos(18*y-13*x)+.014*Math.cos(69*y+31*x)
      const w=x+y+.66*Math.sin(y)+.18*Math.cos(3*x+2*y)+.073*Math.sin(7*x-4*y)+fine
      const seam=Math.abs(Math.sin(2*w))
      const a=222+8*Math.sin(5*w)+r()*15-46*Math.exp(-seam*11)-35*Math.exp(-seam*44)-Math.pow(r(),33)*35
      bytes.set([a,a-4-seam*2,a-11-seam*4,255],4*(j*n+i))
    }
    quarry=new T.DataTexture(bytes,n,n)
    quarry.colorSpace=T.SRGBColorSpace
    quarry.wrapS=quarry.wrapT=T.RepeatWrapping
    quarry.magFilter=T.LinearFilter;quarry.minFilter=T.LinearMipmapLinearFilter;quarry.generateMipmaps=true
    quarry.anisotropy=4;quarry.needsUpdate=true
  }
  return new T.MeshPhysicalMaterial({color:stone==='Basalt'?0x655d55:stone==='Marble'?0xfffdfb:0xecd6b6,map:quarry,bumpMap:quarry,bumpScale:.00037,roughness:.35,clearcoat:.21})
}
export function kitchenBay(s,{root,room,finishes,add,box,rod,slab,frontSlab,left,z,canopy,hinge,black,inner,cedar,bright}){
  const stone=finishes?.slab??honed(s.stone),prep=left+.89,mid=left+.486
  const bronze=brushedMetal(0xcf975a,.28),brass=brushedMetal(0xf8d1a0,.26)
  const porcelain=new T.MeshPhysicalMaterial({color:0xf3e4ca,roughness:.38,clearcoat:.34})
  const sage=new T.MeshPhysicalMaterial({color:0x516352,roughness:.25,clearcoat:.44})
  const dusk=s.time==='Dusk'
  const light=new T.MeshStandardMaterial({color:0xffdfad,emissive:0xffae55,emissiveIntensity:dusk?3:1.52})
  // A shadow line, a run of narrow reeded staves, and three continuous pulls.
  for(const [cx,width,ny] of [[left,.75,1],[prep,.977,3]]){
    const n=Math.floor(width/.031)
    for(let row=0;row<ny;row++){
      const yy=ny===1?.462:.226+.238*row
      for(let j=0;j<n;j++){
        const x=cx+width*((j+.5)/n-.5)
        const stave=add(new T.CylinderGeometry(.0147,.0147,ny===1?.634:.222,12),cedar,x,yy,z+.302)
        const uv=stave.geometry.attributes.uv
        for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*.64+randOffset(j),uv.getX(i)*.088+j*.019)
      }
      const y=yy+(ny===1?.244:.082)
      if(ny===1){
        for(const a of [-1,1])rod([cx+.031*a,y-.18,z+.337],[cx+.031*a,y,z+.337],.008,bronze)
        for(const a of [-1,1])for(const h of [y,y-.18])rod([cx+.031*a,h,z+.31],[cx+.031*a,h,z+.34],.006,bronze)
      }else{
        rod([cx-.191,y,z+.345],[cx+.191,y,z+.345],.008,brass)
        for(const a of [-1,1])rod([cx+.162*a,y,z+.31],[cx+.162*a,y,z+.345],.007,bronze)
      }
    }
    box(cx,.114,z+.287,width,.009,.018,light)
  }
  function randOffset(i){return Math.cos(i*17)*.4}
  // The upstand sits behind the full sweep of the lid, including when open.
  const upstand=frontSlab(mid,1.1,z-.576,1.99,1.72,.056,.023,stone)
  const worktop=slab(prep,.872,z-.114,1.053,.069,.822,.014,stone)
  const waterfall=slab(prep+.513,.456,z-.114,.057,.897,.81,.012,stone)
  const cheek=slab(left-.418,.484,z-.114,.057,.946,.81,.01,stone)
  // Unfold the CC0 surface maps over the right mitre. An end panel
  // should read as the next cut from the same slab, even up close.
  if(finishes)for(const part of [worktop,waterfall,cheek,upstand]){
    const {position:p,uv,normal:n}=part.geometry.attributes
    const pitch=finishes.stonePitch
    for(let j=0;j<p.count;j++){
      let a=p.getX(j),b=p.getZ(j)
      if(part===upstand){a+=mid-prep;b+=.82}
      else if(part===waterfall||part===cheek){
        a=(part===waterfall?1:-1)*(.5265+.4505-p.getY(j))
      }else if(Math.abs(n.getZ(j))>.75)b+=Math.sign(b)*(.0345-p.getY(j))
      uv.setXY(j,.5+a/pitch,.5+b/pitch)
    }
  }
  slab(mid,1.646,z-.434,1.99,.042,.271,.012,cedar)
  box(mid,1.621,z-.347,1.951,.009,.012,light)
  box(mid,1.668,z-.307,1.99,.006,.012,bronze)
  for(const a of [-1,1])rod([mid+.91*a,.91,z-.49],[mid+.91*a,1.968,z-.49],.009,bronze)
  // Thermometer sits on the curved face. Tick marks, pointer and bezel
  // are parented to the hinge and move with the stainless hood.
  const onHood=(g,m,x,y,h)=>{const part=add(g,m,x,y,h);hinge.add(part);return part}
  for(const [r,h,m] of [[.054,.553,brass],[.046,.563,inner]]){
    const disc=onHood(new T.CylinderGeometry(r,r,.014,48),m,0,.155,h)
    disc.rotation.x=1.08
  }
  for(let j=-10;j<=10;j++){
    const a=j*.214
    onHood(new T.SphereGeometry(j%5?.0015:.0027,6,5),porcelain,.037*Math.sin(a),.16+.032*Math.cos(a),.576-.017*Math.cos(a))
  }
  const hand=onHood(new T.BoxGeometry(.003,.035,.002),bronze,-.011,.17,.574)
  hand.rotation.set(-.49,0,.73)
  for(let j=0;j<4;j++){
    const x=left+(j-1.5)*.122
    add(new T.TorusGeometry(.029,.002,8,40),bronze,x,.872,z+.33)
    for(let k=-5;k<=5;k++){
      const a=k*.46
      const mark=box(x+.044*Math.sin(a),.872+.044*Math.cos(a),z+.298,.0015,k%5?.005:.011,.002,inner)
      mark.rotation.z=-a
    }
  }
  const clay=(x,y,z,profile,m,flute=0)=>{
    const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),flute?144:44)
    if(flute){
      const p=g.attributes.position
      for(let i=0;i<p.count;i++){
        const k=1+.026*Math.sin(36*Math.atan2(p.getX(i),p.getZ(i)))
        p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)
      }
      g.computeVertexNormals()
    }
    return add(g,m,x,y,z)
  }
  const cup=[[0,.001],[.029,0],[.036,.013],[.042,.081],[.038,.084],[.034,.021],[0,.017]]
  for(let i=0;i<4;i++)clay(left-.232+i*.116,1.667,z-.414,cup,i%2?porcelain:sage,1)
  for(let i=0;i<6;i++)clay(left+.39,1.667+i*.013,z-.424,[[0,0],[.044,0],[.096,.019],[.097,.024],[.048,.009],[0,.009]],porcelain)
  for(let i=0;i<3;i++){
    const x=prep+.095+.124*i
    clay(x,1.667,z-.433,[[0,0],[.052,0],[.056,.014],[.056,.118],[.048,.131],[0,.13]],sage,1)
    slab(x,1.803,z-.433,.1,.013,.1,.048,cedar)
  }
  const boards=oiledTeak(0xffdcad)
  for(let i=0;i<2;i++){
    const x=prep-.285+i*.139,h=.376-i*.096
    frontSlab(x,.907+h*.5,z-.461+i*.034,.245,h,.025,.048,boards)
    frontSlab(x,.907+h+.036,z-.461+i*.034,.065,.104,.025,.025,boards)
    add(new T.TorusGeometry(.011,.002,8,22),bronze,x,.907+h+.064,z-.445+i*.034)
  }
  const vx=prep+.31,vz=z-.282
  clay(vx,.907,vz,[[0,0],[.068,0],[.088,.038],[.099,.142],[.09,.181],[.054,.205],[.041,.246],[.033,.246],[.032,.21],[0,.192]],porcelain,1)
  room.cuttings(vx,1.139,vz,.55,195)
  for(let i=0;i<2;i++){
    const x=prep+.054-i*.096
    clay(x,.907,z-.246,[[0,0],[.039,0],[.042,.01],[.042,.156],[.017,.19],[.017,.232],[0,.232]],i?sage:porcelain)
    add(new T.CylinderGeometry(.015,.015,.02,24),bronze,x,1.144,z-.246)
  }
  wovenPendants(s,canopy,{add,box,rod,black,bronze,brass,light,dusk})
  const linear=new T.PointLight(0xffbd72,dusk?1.74:.81,2.78,1.8)
  linear.position.set(prep-.24,1.524,z-.207);root.add(linear)
}

// Two open-weave shades. Each cane strip is a ruled ribbon that passes
// alternately over and under its neighbours. Width and tint vary by reed.
function wovenPendants(s,canopy,{add,box,rod,black,bronze,brass,light,dusk}){
  const dz=s.deck*.6
  box(canopy,2.37,dz,Math.min(2.55,s.width*.188),.035,.041,black)
  const cane=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
    emissive:0xbc6225,emissiveIntensity:dusk?.24:.042,roughness:.76})
  const binding=new T.MeshStandardMaterial({color:0x94613a,roughness:.66})
  for(const side of [-1,1]){
    const x=canopy+side*.373, y=1.664+.057*side, k=side<0?1.08:.89
    const pos=[],tint=[],tri=[]
    const count=38, turns=12, tau=Math.PI*2
    const shape=new T.SplineCurve([[.212,0],[.237,.025],[.243,.076],[.214,.148],[.144,.206],[.07,.253],[.039,.292]].map(a=>new T.Vector2(...a)))
    // Alternating raised crosses and shadowed crossings in the fibre.
    for(const direction of [-1,1])for(let i=0;i<count;i++){
      const tone=new T.Color(i%3===0?0xc88e55:i%3===1?0xe7b880:0xd3a671)
      const width=.028+.004*Math.sin(i*5)
      for(let j=0;j<=turns*5;j++){
        const t=j/(turns*5)
        const angle=(i+direction*t*turns/2)*tau/count
        const over=direction*Math.cos(t*turns*Math.PI)
        const v=shape.getPoint(t), radius=v.x+.0021*over
        for(const edge of [-1,1]){
          const a=angle+edge*width
          pos.push(radius*Math.cos(a),v.y,radius*Math.sin(a))
          const l=(.86+.12*over+.04*edge)*(.91+.09*Math.sin(j*.71+i))
          tint.push(tone.r*l,tone.g*l,tone.b*l)
        }
        if(j){
          const b=pos.length/3-1
          tri.push(b-3,b-1,b-2,b-2,b-1,b)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    g.setIndex(tri);g.computeVertexNormals()
    add(g,cane,x,y,dz).scale.setScalar(k)
    for(const [r,h,b] of [[.212,.003,.006],[.222,.011,.0035],[.24,.082,.003],[.04,.286,.005]]){
      add(new T.TorusGeometry(r*k,b*k,7,60),binding,x,y+h*k,dz).rotation.x=Math.PI/2
    }
    // Satin opal diffuser, brass ferrule, strain relief and ceiling rose.
    const shell=[[0,.034],[.059,.034],[.089,.043],[.105,.071],[.105,.114],[.088,.146],[.059,.173],[.034,.185],[.026,.189],[0,.19]]
    const diffuser=add(new T.LatheGeometry(shell.map(a=>new T.Vector2(...a)),42),light,x,y,dz)
    diffuser.scale.setScalar(k);diffuser.castShadow=false
    for(const [r,h,b,m] of [[.031,.193,.021,brass],[.019,.238,.086,bronze],[.042,.294,.016,bronze],[.023,.312,.021,brass],[.009,.333,.029,black]]){
      add(new T.CylinderGeometry(r*k,r*k,b*k,24),m,x,y+h*k,dz)
    }
    rod([x,2.34,dz],[x,y+.335*k,dz],.0045,black)
    add(new T.CylinderGeometry(.041,.038,.022,32),bronze,x,2.343,dz)
    add(new T.CylinderGeometry(.011,.008,.021,18),black,x,2.326,dz)
  }
}

// The lower level of the Tent House. The ribbed upholstery has one closed
// section. A second section passes over its outside, around the crown, down
// the front, across the seat and over the front edge. All units are metres.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fine} from './fine.mjs'
import {eased} from './tailoring.mjs'

const {PI,cos,sin,abs,min,max}=Math
const v=(...p)=>new T.Vector3(...p)
const path=points=>new T.CatmullRomCurve3(points.map(p=>v(...p)))
const back=y=>.246+(y-.49)*.246
const named=(mesh,label)=>{mesh.name='Tent House · '+label;return mesh}

// Small, seamless linear tiles. Keep the same GPU resources on every
// finish change. The yarn is a broken twill, with irregular slubs crossing
// the direction of the floats. Mips average the fibres beyond close range.
const tiles=new Map()
function tile(name,n,pixel){
  if(tiles.has(name))return tiles.get(name)
  const bytes=new Uint8ClampedArray(n*n*4)
  let seed=21349
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const value=pixel(i,j,seed/4294967296),k=4*(i+j*n)
    bytes[k]=bytes[k+1]=bytes[k+2]=value
    bytes[k+3]=255
  }
  const map=new T.DataTexture(new Uint8Array(bytes.buffer),n,n)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.anisotropy=8
  map.needsUpdate=true
  tiles.set(name,map)
  return map
}
function woven(m,bump=.00062){
  m.map=m.bumpMap=tile('twill',384,(i,j,q)=>{
    const u=PI*i/192,t=PI*j/192
    const x=64*u+.54*sin(8*t+u)+.25*cos(19*u+2*t)
    const y=64*t+.4*cos(5*u+t)+.41*sin(17*t+u)
    const slash=abs((i%96)-48)*PI/12
    const crossing=.5+.5*cos(16*t+slash)
    const slub=sin(27*t+2*sin(3*u-t))*cos(4*t-u)+sin(45*u+2*t)
    const dye=sin(8*t-3*u)*cos(7*u+t)+cos(11*t+sin(6*u))
    return 189+42*(crossing*cos(x)+(1-crossing)*cos(y))+21*(crossing-.5)
      +18*slub+12*dye+78*(q-.5)+(q>.976?28:q<.041?-44:0)
  })
  m.bumpScale=bump
  m.roughness=.9
  return m
}

// Plainer knotted linen for the ecru cushion and blanket. Neighbouring
// threads have a common drift, with short dark and light fibres between.
function flax(m,bump){
  m.map=m.bumpMap=tile('flax',256,(i,j,q)=>{
    const u=i*PI/128,t=j*PI/128
    const warp=cos(u*64+.65*sin(4*t+u)+.13*sin(23*u+13*t))
    const weft=cos(t*64+.48*cos(3*u+t)+.21*sin(11*u+17*t))
    const slub=sin(33*u+1.3*cos(2*t+u))*sin(5*t+u)+cos(45*t+3*u)
    return 189+24*warp+19*weft+21*slub+14*sin(15*t+sin(4*u))+
      86*(q-.5)+(q<.044?-51:q>.945?30:0)
  })
  m.bumpScale=bump
  return m
}

// Cord follows the actual profile (including the seat/back junction) so
// the piping never draws a straight line through the ends of the channels.
function welts(add,mesh,m){
  const points=mesh.geometry.attributes.position,n=section().length
  const pieces=[]
  for(const start of [points.count-n*2,points.count-n]){
    const loop=[]
    for(let i=0;i<n;i++)loop.push(v().fromBufferAttribute(points,start+i))
    const centre=new T.CatmullRomCurve3(loop,true)
    pieces.push(new T.TubeGeometry(centre,300,.0034,5,true))
  }
  // A turned under-front seam, sewn along the radius of the lowest roll.
  const run=[]
  for(let i=0;i<points.count-n*2;i+=n+1)run.push(v().fromBufferAttribute(points,i+n-3))
  pieces.push(new T.TubeGeometry(new T.CatmullRomCurve3(run),60,.003,5))
  const binding=new T.MeshStandardMaterial({color:m.color.clone().multiplyScalar(.55),roughness:.88})
  named(add(mergeGeometries(pieces),binding,...mesh.position.toArray()),'piped returns')
  for(const g of pieces)g.dispose()
}

function section(){
  const profile=[]
  function point(x,y,gain=1,roll=''){profile.push([x,y,gain,roll])}
  // Closed rear panel and rolled crown, followed by the inner channels.
  point(.311,.345,.67);point(.354,.362,.75);point(.367,.389)
  point(.518,1.009);point(.517,1.032);point(.509,1.053)
  point(.493,1.069);point(.471,1.08);point(.443,1.084)
  point(.419,1.082);point(.399,1.075)
  function rib(t){
    const roll=Math.sin(PI*t)**.61
    return [.039*roll,.43+.59*roll]
  }
  for(let i=0;i<60;i++){
    const y=1.065-.094*i/10,[depth,gain]=rib((i%10)/10)
    point(back(y)-depth,y,gain,'back')
  }
  point(.243,.493,.48);point(.229,.464,.53)
  for(let i=0;i<=60;i++){
    const x=.21-.098*i/10,[depth,gain]=rib((i%10)/10)
    point(x,.437+depth,gain,'seat')
  }
  point(-.389,.44,.79);point(-.405,.443,.89);point(-.418,.435)
  point(-.425,.419);point(-.424,.399);point(-.416,.38,.96)
  point(-.403,.36,.85);point(-.384,.348,.77);point(-.353,.345,.64)
  return profile
}

function sofaBody(length){
  const profile=section(),n=profile.length,rows=54
  const position=[],indices=[],uv=[],tone=[]
  const half=length/2
  // Shade the piping troughs, soften both upholstered end returns and
  // advance the weave by developed length, including each raised flute.
  for(let row=0;row<=rows;row++){
    const edge=min(row,rows-row),ease=[1,.72,.39,.14,.024][edge]??0
    const z=edge<5?Math.sign(row-rows*.5)*(half-[0,.0017,.006,.014,.024][edge]):
      (row-rows*.5)*(length-.075)/(rows-10)
    let u=0
    for(let i=0;i<=n;i++){
      const [x,y,gain,roll]=profile[i%n]
      if(i)u+=Math.hypot(x-profile[i-1][0],y-profile[i-1][1])
      const phase=i===n?0:u
      const pinch=.00132*sin(z*19+phase*5)*sin(z*12-phase*6)+.00063*cos(z*42+phase*12)
      // Turn the padded channels *into* the end panel. Closing convex
      // rolls individually would leave sharp cut-outs at every valley.
      const swell=(gain-.43)/.59
      const dx=roll==='back'?.014+.017*swell:y>.99?(.443-x)*.22:
        x>.29?-.016:x<-.338?min(.019,(-x-.338)*.36):0
      const dy=roll==='seat'?-.012-.017*swell:y>.99?(.99-y)*.176:
        x<-.378?(.395-y)*.27:y<.4?.016:0
      position.push(x+pinch+dx*ease,y+pinch*.75+dy*ease,z)
      const end=1-.15*ease-.09*max(0,1-abs(edge-2)*.6)
      const covered=max(0,min(1,(z+half-.038)*16,(.146+min(.51,length*.256)-z-half)*15))
      const pillow=max(0,min(1,(.418-abs(z-half+.502))*8,(.926-y)*8,(x+.065)*7))
      const contact=roll?1-.22*covered-.31*pillow:1
      const light=gain*end*contact*(1-.037*cos(z*6+u*7))
      tone.push(light,light,light)
      uv.push(u*3.28,z*3.28)
      if(i<n&&row<rows){
        const a=row*(n+1)+i,b=a+n+1
        indices.push(a,a+1,b,b,a+1,b+1)
      }
    }
  }
  // Close the upholstered ends with their actual concave silhouette.
  for(const row of [0,rows]){
    const cap=[],start=position.length/3
    for(let i=0;i<n;i++){
      const p=v().fromArray(position,3*(row*(n+1)+i))
      cap.push(new T.Vector2(p.x,p.y))
      position.push(p.x,p.y,p.z)
      uv.push(p.x*3.28,p.y*3.28)
      const gain=.78+.08*profile[i][2]
      tone.push(gain,gain,gain)
    }
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(cap,[])){
      if(row)indices.push(start+a,start+b,start+c)
      else indices.push(start+c,start+b,start+a)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(tone,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// The throw is set off the envelope of the channels, never their centres.
// Its folds have a positive height measured along the local normal. The
// hanging edge can move more freely than the fabric resting on the seat.
function throwOver({add,room},living,rear,width){
  const guide=path([[.504,.875,0],[.54,1.018,0],[.531,1.069,0],
    [.489,1.095,0],[.439,1.091,0],[.382,1.088,0],[.34,1.049,0],
    [back(.966)-.046,.966,0],[back(.73)-.046,.73,0],[back(.61)-.049,.61,0],
    [.197,.535,0],[.157,.495,0],[.094,.482,0],[-.219,.481,0],[-.35,.483,0],
    [-.404,.485,0],[-.435,.463,0],[-.441,.413,0],[-.444,.337,0],[-.457,.094,0]])
  const columns=100,rows=56,points=guide.getSpacedPoints(columns)
  const cloth=new T.PlaneGeometry(1,1,columns,rows),{position:p,uv}=cloth.attributes
  const tint=[],length=guide.getLength()
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const t=i/columns,u=j/rows,k=i+j*(columns+1)
    const tangent=points[min(columns,i+1)].clone().sub(points[max(0,i-1)]).normalize()
    const run=points[i],tail=max(0,t-.78)/.22
    const phase=23*u+1.67*sin(t*5+u*7)-1.3*cos(t*8-1.2)+.58*sin(u*11+t*6)
    const fold=.5+.5*sin(phase),ripple=.5+.5*sin(u*64+t*8+1.8*sin(u*14-t*6))
    const billow=(.018+.008*cos(t*12)+.024*tail)*(.93+.42*sin(t*6+u*9))
    const edge=.15+.85*min(1,u*11,(1-u)*11)
    const relief=edge*(fold**1.6*billow+.008*ripple**2+.003*(1-cos(u*6+t*13)))
    const x=living+run.x+tangent.y*relief
    const y=run.y-tangent.x*relief+tail*(.011*cos(u*13)+.041*u)
    const z=rear+.093+u*width+.046*sin(t*5+u*1.4)+.026*cos(t*9+u)+.024*u*sin(t*7+2*u)
    p.setXYZ(k,x,y,z)
    uv.setXY(k,t*length*2.65+.095*u*tail,u*width*2.65)
    const stripe=i===90||i===94?.38:i===91||i===95?.53:1
    const gain=stripe*(.74+.19*fold+.08*ripple)
    tint.push(gain,gain*(stripe<1?.94:1),gain*(stripe<1?.86:1))
  }
  cloth.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  cloth.computeVertexNormals()
  const ivory=flax(room.bone.clone(),.00085)
  ivory.side=T.DoubleSide;ivory.vertexColors=true
  ivory.color.setHex(0xf1e6d1)
  ivory.roughness=.96
  const blanket=named(add(cloth,ivory),'woven throw')
  // The hem, knots and fringe are attached to the final row of the cloth.
  const seam=new T.MeshStandardMaterial({color:0xc9b493,roughness:.94,side:T.DoubleSide})
  const point=(i,j)=>v().fromBufferAttribute(p,j*(columns+1)+i)
  const hems=[0,rows].map(j=>new T.TubeGeometry(new T.CatmullRomCurve3(
    Array.from({length:columns+1},(_,i)=>point(i,j))),columns,.0031,5))
  for(const i of [88,92,97,100]){
    const along=Array.from({length:rows+1},(_,j)=>point(i,j).add(v(-.001,0,0)))
    hems.push(new T.TubeGeometry(new T.CatmullRomCurve3(along),rows,i===100?.0028:.0012,5))
  }
  named(add(mergeGeometries(hems),seam),'throw selvedges')
  for(const g of hems)g.dispose()
  const strands=[],faces=[]
  for(let j=0;j<rows;j++){
    const root=point(columns,j),next=point(columns,j+1)
    const knot=root.clone().lerp(next,.5).add(v(-.003,-.009,0))
    for(let strand=0;strand<3;strand++){
      const a=root.clone().lerp(next,(strand+.5)/3)
      const b=knot.clone().add(v(-.003*cos(7*j),-.014,.002*(strand-1)))
      const c=b.clone().add(v(.004*cos(j*7+strand),-.023-.006*sin(j*27+strand),-.003*sin(j*8+strand)))
      for(const pt of [a,knot,b,c]){
        const k=strands.length/3,r=pt===c?.00055:.00124
        strands.push(pt.x,pt.y,pt.z-r,pt.x+.0004,pt.y,pt.z+r)
        if(pt!==a)faces.push(k-2,k-1,k,k,k-1,k+1)
      }
    }
  }
  const thread=new T.BufferGeometry()
  thread.setAttribute('position',new T.Float32BufferAttribute(strands,3))
  thread.setIndex(faces)
  thread.computeVertexNormals()
  const tassels=new T.Mesh(thread,seam)
  tassels.receiveShadow=true
  blanket.add(tassels)
}

// The cut edge stays registered to its existing cord. Gather the filling
// just inside the welt and press the lower corners into the seat.
function dress(cushion,light){
  const g=cushion.geometry,{position:p,color,uv}=g.attributes
  const cord=cushion.children[0]
  const phase=light?.38:2.94
  const crease=(u,v)=>{
    const t=1-abs(v)
    const pleat=sin(u*9+phase+t*2.8+sin(u*8+phase))
    return max(0,1-abs(pleat)*2)**2*Math.exp(-6*t)
  }
  g.computeBoundingBox()
  const span=g.boundingBox.getSize(v())
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)*2/span.x,w=p.getZ(i)*2/span.z
    const fold=crease(u,w)+crease(w,-u)
    const roll=.085*sin(5*u+phase)*cos(4*w+phase)
    const tuck=.26*fold+.116*max(0,w)**4
    p.setY(i,p.getY(i)*(1+roll-tuck))
    const shade=color.getX(i)*(1-.23*fold-.39*max(0,w)**5)
    color.setXYZ(i,shade,shade,shade)
  }
  // Resolve gravity in the cushion's own axes. Both welt and fabric flatten
  // gradually at the high points of the seat instead of cutting through.
  const up=v(0,1,0).applyQuaternion(cushion.quaternion.clone().invert())
  const local=v()
  for(const piece of [g,cord.geometry]){
    const position=piece.attributes.position
    for(let i=0;i<position.count;i++){
      local.fromBufferAttribute(position,i)
      const height=local.dot(up)+cushion.position.y
      if(height>=.523)continue
      const press=.467+max(0,height-.411)**2/.224
      local.addScaledVector(up,press-height)
      position.setXYZ(i,local.x,local.y,local.z)
    }
    piece.computeVertexNormals()
    piece.computeBoundingBox()
  }
  for(let i=0;i<uv.count;i++){
    const scale=light?1.03:1.36
    uv.setXY(i,uv.getX(i)*scale,uv.getY(i)*scale)
  }
  const face=light?flax(cushion.material,.00071):woven(cushion.material,.00063)
  face.color.setHex(light?0xead8bc:0x7f8663)
  cord.material.color.setHex(light?0x805f41:0xb9a37c)
  cord.material.map=cord.material.bumpMap=null
  cord.material.sheen=.08
}

// Use metre-scaled, anisotropically filtered fibres even when looking
// along the rug. Its radial binding is independent of the warp and weft.
function rug(add,room,x,z,r){
  const yarn=woven(new T.MeshStandardMaterial({color:0xe0c399}),.00082)
  const g=new T.CylinderGeometry(r,r,.015,144)
  const {position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)*1.91,p.getZ(i)*2.13)
  yarn.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 rugP=vMapUv/vec2(1.91,2.13);
      float rim=length(rugP);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(.74),.22);
      float feather=max(.0008,.7*fwidth(rim));
      float stitch=sin(815.*rim+.73*sin(63.*rugP.x))*(1.-smoothstep(.001,.005,fwidth(rim)));
      float braid=smoothstep(.941-feather,.941+feather,rim)-smoothstep(.984-feather,.984+feather,rim);
      diffuseColor.rgb*=1.+.061*stitch-.28*braid;
    `)
  }
  yarn.customProgramCacheKey=()=>'tent-flatweave'
  const disk=named(add(g,yarn,x,.0075,z),'bound jute rug')
  disk.castShadow=false
  const binding=new T.MeshStandardMaterial({color:0x806345,roughness:.9})
  const edges=[.004,.013,.051].map(d=>new T.TorusGeometry(r-d,.0038,6,168))
  add(mergeGeometries(edges),binding,x,.013,z).rotation.x=PI/2
  for(const edge of edges)edge.dispose()
  room.shade(x,0,z,r*2.43,r*2.43,.53)
}

// Turn the rim back into the neck. The foot, belly, shoulder and inner
// cavity share one continuous section. The clay darkens below the lip.
function stoneware({add,room},x,z){
  const clay=new T.MeshStandardMaterial({color:0xc6b39b,vertexColors:true,roughness:.62})
  clay.map=clay.bumpMap=tile('sand',192,(i,j,q)=>
    211+6*sin(j*PI/6+sin(i*PI/48))+(q<.024?-99:q>.983?44:47*(q-.5)))
  clay.bumpScale=.00028
  const outer=[[0,0],[.111,0],[.112,.006],[.116,.011],[.126,.014],[.14,.026],
    [.163,.055],[.184,.102],[.2,.161],[.207,.211],[.207,.252],[.201,.302],
    [.187,.353],[.164,.398],[.133,.439],[.101,.477],[.078,.511],[.071,.531],
    [.068,.554],[.067,.58],[.069,.589],[.074,.592],[.075,.598],[.073,.602],
    [.069,.604],[.063,.604]]
  const inner=[[.059,.602],[.058,.598],[.057,.58],[.058,.543],[.063,.519],
    [.087,.476],[.15,.396],[.18,.275],[.164,.133],[.11,.048],[0,.044]]
  const profile=[...outer,...inner],g=new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),68)
  const {position:p,uv}=g.attributes,tone=[]
  for(let i=0;i<p.count;i++){
    const j=i%profile.length,y=p.getY(i)
    const neck=j>=outer.length?max(.088,.85-(.604-y)*14):1
    const value=neck*(j<5?.68:j===20?.61:1)*(.971+.029*cos(470*y))
    tone.push(value,value,value)
    uv.setXY(i,uv.getX(i)*5,y*4)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tone,3))
  add(g,clay,x,0,z).name='Stoneware floor vessel'
  room.shade(x,0,z,.72,.72,.8)
}

// Low, three-footed table. The two stitched covers and their paper blocks
// are real relief, visible as you turn toward the lounge. No brand assets.
function lowTable({add,room,finish,black},x,z){
  const timber=new T.MeshStandardMaterial({color:0x976341,roughness:.44})
  // A sawn face and a deeper, burnished arris. Clamping the bright pores
  // prevents the old unsigned tile from wrapping a highlight to black.
  timber.map=timber.bumpMap=tile('oak',384,(i,j,q)=>{
    const u=i*PI/192,t=j*PI/192
    const bend=1.69*sin(u+t)+.85*sin(2*u-3*t)+.28*cos(u+13*t)
    const ring=22*t+bend+.43*sin(7*t+u)
    const pore=max(0,cos(5*ring+sin(2*u+11*t)))
    return 211+11*sin(ring)+19*sin(ring*.5+1.7*sin(3*t))+7*cos(51*t+bend)
      -31*pore**6-48*(q<.022?1:0)+39*(q-.5)
  })
  timber.bumpScale=.00035
  const top=.292
  const slab=new T.LatheGeometry([[0,top-.041],[.92,top-.041],[.977,top-.035],
    [1,top-.026],[1,top-.009],[.992,top-.003],[.974,top],[.935,top],[0,top]]
    .map(p=>new T.Vector2(...p)),72)
  const {position:p,uv}=slab.attributes
  for(let i=0;i<p.count;i++){
    const angle=Math.atan2(p.getX(i),p.getZ(i))
    const taper=1+.066*cos(3*angle+.17)
    const x=p.getX(i)*taper*.293,z=p.getZ(i)*taper*.391,y=p.getY(i)
    p.setXYZ(i,x,y,z)
    uv.setXY(i,z*1.154,(x+y)*1.48)
  }
  slab.computeVertexNormals()
  named(add(slab,timber,x,0,z),'oak table')
  room.shade(x,.015,z,.974,1.164,.62)
  for(let i=0;i<3;i++){
    const a=i*PI*2/3+.12,px=x+.169*sin(a),pz=z+.236*cos(a)
    const leg=new T.CylinderGeometry(.053,.043,.243,26)
    named(add(leg,black,px,.1365,pz),'table foot')
    room.shade(px,.015,pz,.237,.217,.72)
  }
  const stock=new T.MeshStandardMaterial({color:0xe8d8bc,roughness:.86})
  stock.map=tile('leaves',96,(i,j,q)=>205+20*sin(j*PI*.5)+17*cos(j*PI/4)+19*q)
  const ochre=woven(room.olive.clone(),.00022),umber=woven(room.ink.clone(),.00025)
  ochre.color.setHex(0xba7746)
  umber.color.setHex(0x424033)
  function volume(dx,dz,w,d,y,h,cover,a){
    for(const [lift,b,r,m] of [[.0018,.0036,0,cover],[h/2,h-.006,.006,stock],[h-.0018,.0036,0,cover]]){
      const book=eased(add,x+dx,y+lift,z+dz,w-r,b,d-r,m,.0012)
      book.rotation.y=a
      const uv=book.geometry.attributes.uv
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*6,uv.getY(i)*(m===stock?23:6))
    }
    const spine=eased(add,x+dx-(w/2-.002)*cos(a),y+h/2,z+dz+(w/2-.002)*sin(a),.005,h,d,cover,.0018)
    spine.rotation.y=a
    const uv=spine.geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*6,uv.getY(i)*6)
    // A gilded stepped horizon on the cloth cover and matching spine bands.
    const foil=finish('#d5b78b')
    const mark=[]
    for(const dz of [-d*.36,-d*.32,d*.36])mark.push(new T.BoxGeometry(.0006,h*.82,.0018).translate(-w/2-.0006,h*.5,dz))
    if(cover===ochre){
      for(let i=0;i<11;i++){
        const span=.014+.054*(.46+.54*cos(i*.41+.56))+.013*cos(i*.58)
        mark.push(new T.BoxGeometry(.0024,.0004,span).translate((i-5)*.0057,h+.0001,-.018+span*.5))
      }
    }
    named(add(mergeGeometries(mark),foil,x+dx,y,z+dz),'clothbound folio').rotation.y=a
    for(const g of mark)g.dispose()
  }
  room.shade(x+.007,top,z+.028,.384,.47,.46)
  volume(.007,.028,.193,.268,top,.031,umber,-.22)
  volume(.008,.013,.169,.222,top+.031,.021,ochre,-.105)
}

export function loungeSuite({add,rod,room,s,cream,black,finish,radius,heightAt,loftDepth}){
  // Leave an air gap along the raking wall, including at the rear piping.
  // A short wedge needs a shorter sofa to keep the foot of the stair clear.
  const length=min(1.92,loftDepth-.48),rear=-.75-length,centre=rear+length/2
  const maxX=radius(rear)*(1-1.284/heightAt(rear))
  const living=min(2.19,s.width*.276,maxX-.566)
  const upholstery=woven(room.ink.clone())
  upholstery.color.set(s.fabric==='Sage linen'?0x82917b:0x684735)
  upholstery.vertexColors=true
  upholstery.sheen=.32
  upholstery.roughness=.87
  const steel=new T.MeshStandardMaterial({color:0xe5dcd2,metalness:.76,roughness:.28})
  const rugX=living-.66,rugZ=centre+.036,rugR=.996
  rug(add,room,rugX,rugZ,rugR)
  if(length>1.76&&living>1.45)lowTable({add,room,finish,black},living-1.106,centre+.085)
  room.shade(living,.015,centre,1.64,length+.76,.63)
  const sofa=named(add(sofaBody(length),upholstery,living,0,centre),'channel sofa')
  welts(add,sofa,upholstery)
  // Cross rails tie the front and rear legs together below the seat.
  // Each foot stops at its own substrate. The rear pair stands off the rug.
  const foot=finish('#332c26')
  const ferrules=[]
  for(const side of [-1,1]){
    const z=centre+side*(length*.5-.14)
    for(const dx of [-.329,.313]){
      const x=living+dx
      const floor=Math.hypot(x-rugX,z-rugZ)<rugR?.015:0
      named(add(new T.CylinderGeometry(.019,.018,.009,18),foot,x,floor+.0045,z),'sofa glide')
      named(rod([x,floor+.006,z],[x,.362,z],.014,steel),'sofa leg')
      ferrules.push(new T.CylinderGeometry(.021,.017,.012,18).translate(x,floor+.014,z),
        new T.CylinderGeometry(.023,.017,.026,18).translate(x,.329,z))
      room.shade(x,floor,z,.149,.14,.72)
    }
    rod([living-.329,.337,z],[living+.313,.337,z],.014,steel)
  }
  named(add(mergeGeometries(ferrules),steel),'turned leg ferrules')
  for(const g of ferrules)g.dispose()
  for(const dx of [-.329,.313])rod([living+dx,.337,rear+.14],[living+dx,.337,-.89],.013,steel)
  for(const [dz,tilt,m] of [[.279,.093,room.olive],[.677,-.111,room.bone]]){
    const w=min(.43,length*.244),scale=w/.43
    const light=m===room.bone
    const cushion=room.pillow(living+(light?.073:.13),light?.644:.665,
      -.75-dz*min(1,length/1.8),w,light?.421:.457,.198*scale,m,light?.382:.235,tilt)
    cushion.rotateOnWorldAxis(v(0,1,0),-PI/2+(light?-.087:.052))
    dress(cushion,light)
  }
  throwOver({add,room},living,rear,min(.51,length*.256))
  const lx=living-.051,lz=-.592
  // Turned metal base and opal shade. The stem now runs from the top of
  // the table into the neck of the diffuser, with a small reveal at the lip.
  function turn(section,mat){
    return add(new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),52),mat,lx,0,lz)
  }
  turn([[.145,0],[.147,.013],[.161,.018],[.164,.024],[.164,.484],
    [.162,.49],[.158,.492],[0,.492]],black)
  room.shade(lx,0,lz,.53,.54,.68)
  turn([[.097,.492],[.108,.492],[.111,.495],[.109,.501],[.104,.504],
    [.021,.504],[.014,.509],[.01,.518],[.009,.818],[.016,.831],[.018,.885]],cream)
  const glass=fine(new T.MeshStandardMaterial({color:0xfffefa,side:T.DoubleSide,
    roughness:.42,emissive:0xffdbad,emissiveIntensity:1.18*s.lights[2]}),{edge:.16,broad:.022})
  turn([[0,.816],[.119,.816],[.127,.818],[.129,.823],[.128,.84],
    [.121,.866],[.109,.889],[.092,.909],[.061,.93],[.028,.94],[0,.944]],glass)
  const collar=new T.MeshStandardMaterial({color:0xa68357,roughness:.31,metalness:.68})
  turn([[.016,.505],[.016,.512],[.013,.516],[.012,.524],[.009,.524]],collar)
  turn([[.009,.792],[.012,.793],[.012,.804],[.018,.807],[.018,.819]],collar)
  turn([[.118,.817],[.122,.812],[.126,.812],[.127,.818],[.125,.821]],collar)
  stoneware({add,room},living+.546,-.514)
  return {living,lx,lz}
}

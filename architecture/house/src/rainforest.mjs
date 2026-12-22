// Waiheke bush edge. Tall secondary forest, broken into forked trunks,
// boughs and bent sprays. The camera can move between the layers. The
// fine foliage is drawn once, entirely from a seeded branching rule.
import * as T from 'three'
import {instances} from '../../../shared/garden/woodland.mjs?v=plates2'
import {random} from '../../../shared/garden/random.mjs'
import {barkTubes,barkMaterial} from './bark.mjs?v=plates2'
const {PI,sin,cos}=Math
let spray
function branchMap(){
  if(spray)return spray
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d'),rnd=random(3175)
  // Tapered terminal leaves grow from alternating sides of each twig.
  // Reuse a small pigment ramp instead of constructing a CSS string per leaf.
  const pigment=Array.from({length:96},(_,i)=>{
    const k=.39+1.17*i/95
    return 'rgb('+[165,186,123].map(n=>Math.min(255,Math.round(n*k))).join(',')+')'
  })
  function draw(x,y,a,len,n){
    const u=x+len*sin(a),v=y-len*cos(a)
    ctx.lineWidth=1.45+n*n*.28
    ctx.strokeStyle=n>2?'#615343':'#858254'
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(u,v)
    ctx.stroke()
    if(n){
      draw(u,v,.74*a+rnd()*.71-.345,len*(.615+.19*rnd()),n-1)
      for(const side of [-1,1]){
        const t=.45+.48*rnd()
        draw(x+(u-x)*t,y+(v-y)*t,(a*.77)+side*(.28+1.08*rnd()),len*(.55+.26*rnd()),n-1)
      }
      return
    }
    const base=25+29*rnd()+21*(1-v/512)
    for(let i=0;i<12;i++){
      const t=(i+.65*rnd())/12,az=a+(i%2?1:-1)*(.24+1.15*rnd())
      const reach=2+rnd()*17,ox=x+t*(u-x)+reach*sin(az),oy=y+t*(v-y)-reach*cos(az),r=4.8+11.4*rnd(),w=r*(.23+.17*rnd())
      const dx=sin(az),dy=-cos(az),mx=ox+.55*r*dx,my=oy+.55*r*dy
      if(i%3===0){
        ctx.lineWidth=.88
        ctx.beginPath()
        ctx.moveTo(x+t*(u-x),y+t*(v-y))
        ctx.lineTo(ox+.45*r*dx,oy+.45*r*dy)
        ctx.stroke()
      }
      ctx.fillStyle=pigment[Math.max(0,Math.min(95,Math.floor(base*(.56+.92*rnd()))))]
      ctx.beginPath();ctx.moveTo(ox,oy)
      ctx.quadraticCurveTo(mx-w*dy,my+w*dx,ox+r*dx,oy+r*dy)
      ctx.quadraticCurveTo(mx+.82*w*dy,my-.82*w*dx,ox,oy)
      ctx.fill()
    }
  }
  draw(256,512,-.065,127,5)
  draw(253,451,.92,107,4)
  draw(252,427,-.88,104,4)
  // Fade any leaf tips crossing the tile boundary before mip generation.
  ctx.globalCompositeOperation='destination-in'
  for(const axis of [[512,0],[0,512]]){
    const g=ctx.createLinearGradient(0,0,...axis)
    for(const [u,c] of [[0,0],[.091,1],[.91,1],[1,0]])g.addColorStop(u,'rgba(0,0,0,'+c+')')
    ctx.fillStyle=g
    ctx.fillRect(0,0,512,512)
  }
  spray=new T.CanvasTexture(canvas)
  spray.colorSpace=T.SRGBColorSpace
  spray.anisotropy=2
  return spray
}

// Three offshoots radiate from each node. A folded middle row gives each
// twig its own depth and roll. Six triangles per twig, including the fold.
function leafCluster(){
  const xyz=[],uv=[],tones=[],idx=[]
  for(const [i,[rise,reach,half]] of [[.779,.36,.558],[.54,.63,.492],[.645,.63,.54]].entries()){
    const n=xyz.length/3
    for(let row=0;row<3;row++){
      const t=row*.5,turn=2.19*i+.50*t*sin(i+1),c=cos(turn),s=sin(turn)
      for(const side of row===1?[-1,0,1]:[-1,1]){
        const lateral=half*side*(row===0?.55:row===1?1:1.19)
        const radial=reach*t*(1.42-.42*t)+.104*(1-Math.abs(side))
        const y=rise*t*(1.38-.38*t)+lateral*(.36*cos(i*2.4)+.13*t)
        xyz.push(radial*c-lateral*s,y,radial*s+lateral*c)
        uv.push(.5+.5*side,t)
        const light=(.64+.52*t)*(1-.06*i+.044*side)
        tones.push(light,light,light*(1.08-.13*t))
      }
    }
    for(const k of [0,1,3,0,3,2,3,1,4,2,3,5,3,6,5,3,4,6])idx.push(n+k)
  }
  const g=new T.BufferGeometry()
  for(const [key,values,n] of [['position',xyz,3],['uv',uv,2],['color',tones,3]])g.setAttribute(key,new T.Float32BufferAttribute(values,n))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function rainforest(root,add,s,soil){
  const rand=random(683),chains=[],buds=[],pi2=2*PI
  const v=(...p)=>new T.Vector3(...p)
  const plant=(x,z,h,size,ground=-.78)=>{
    const base=v(x,ground-.32,z)
    const lean=rand()*pi2
    const at=(t,r=0,a=0)=>v(x+t*size*.57*sin(lean)+r*cos(a),ground+h*t,z+t*size*.57*cos(lean)+r*sin(a))
    const sweep=cos(lean*3.7),bow=sin(lean*2.6)
    const foot=at(.063,.062,lean),knee=at(.278+.061*sweep,.13*size,lean+.56)
    const crotch=at(.483+.039*bow,.17*size,lean+1.53)
    const shoulder=at(.614+.055*sweep,.108*size,lean+2.17)
    const leader=at(.754,.09*size,lean+2.8)
    const d=(.015*h+.018*size)*(1+.145*bow)
    chains.push([[base,foot,knee,crotch,shoulder,leader],[1.83*d,1.12*d,.84*d,.64*d,.5*d,.33*d],10,2,'trunk'])
    for(let j=0;j<7;j++){
      const a=j*2.4+lean+.35*rand()
      const start=j<2?knee:j<4?crotch:j<6?shoulder:leader
      const point=at(.42+.079*j+rand()*.109,j===6?.47:size*(.5+.47*rand()),a)
      // A flared collar follows the parent before the branch reaches
      // sideways. A second bend turns the outer fork back into the light.
      const girth=d*(.52-j*.042)
      const collar=start.clone().lerp(point,.14)
      collar.y+=.61*girth
      const mid=start.clone().lerp(point,.5)
      mid.y-=.024*h
      mid.x+=.39*cos(a+1.57)
      mid.z+=.39*sin(a+1.57)
      const elbow=mid.clone().lerp(point,.6)
      elbow.y-=.033*size
      elbow.z+=.12*cos(a)
      chains.push([[start,collar,mid,elbow,point],[girth*1.46,girth,girth*.71,girth*.44,.019],6,1,'limb'])
      const fork=mid.clone().add(v(size*.45*cos(a+1.33),.215*size,size*.45*sin(a+1.33)))
      const spur=mid.clone().lerp(fork,.57)
      spur.y-=.115*size
      if(j%2===0)chains.push([[mid,spur,fork],[girth*.57,girth*.31,.015],5,1,'limb'])
      for(let i=0;i<4;i++){
        const r=size*(.62+.43*rand()),az=a+i*2.4
        const place=i===3?(j%2===0?fork:mid):i===1?elbow:point
        const turn=new T.Euler(i===3?.29+rand()*.58:rand()*.86-.41,az,(rand()-.5)*1.44,'YXZ')
        const tint=new T.Color([0xc1d397,0xc9cb90,0x99ba78,0x9db596,0xdada99][(rand()*5)|0])
        tint.multiplyScalar((.56+.81*rand())*(.79+.051*j))
        // Avoid stacking identical fans at a tip. Only the illuminated
        // leader and the wide bottom forks need a second terminal cluster.
        if(i!==2||j%3===0)buds.push([place,turn,r,tint])
      }
    }
  }
  const north=s.length/.8
  // Every bush on the bank starts at a terrain vertex. Several differently
  // pitched, curved branches share the same root and read in the round.
  const bank=random(8123)
  function thicket(x,y,z,h,n){
    const phase=bank()*pi2
    const colour=new T.Color([0x99b373,0xa7b585,0xacc190,0x84a581,0x9ba86f][Math.floor(bank()*5)])
    const foot=v(x,y-.09,z)
    for(let k=0;k<n;k++){
      const az=phase+k*2.4+.31*bank(),pitch=.12+.97*(k/n)+.23*bank()
      const tint=colour.clone().multiplyScalar((.86+.47*bank())*(1.05-.37*k/n))
      buds.push([foot,new T.Euler(pitch,az,bank()*.61-.3,'YXZ'),h*(.72+.48*bank()),tint])
    }
  }
  const verts=[],tone=[],tri=[],uv=[],columns=180,rows=12
  for(let i=0;i<=columns;i++){
    const a=pi2*i/columns,u=sin(a),w=cos(a)
    const rise=5.22+1.1*sin(a*7)+.65*cos(a*13)+.41*sin(a*39)
    for(let j=0;j<=rows;j++){
      const t=j/rows,r=17.5+15.5*t+.9*sin(a*9+t)
      const x=r*u,z=r*w-1.3-(north-14)*Math.max(-w,0)
      const folds=.34*sin(12*a+t*6)+.23*cos(28*a-t*8)+.14*sin(59*a+t*13)
      const y=-1.16+rise*(1-(1-t)**1.6)+folds*Math.min(1,t*6)
      verts.push(x,y,z)
      uv.push(x/84,z/84)
      const c=new T.Color(0x475037).multiplyScalar(.82+.46*t+.83*folds)
      tone.push(c.r,c.g,c.b)
      const k=verts.length/3-1
      if(i&&j)tri.push(k-rows-2,k,k-1,k-rows-2,k-rows-1,k)
      if(i===columns)continue
      // Stagger the small groups across contour lines. The high western
      // stand stays behind the most distant Profile camera at x = -22.
      if(j%2===1&&(i+j*3)%5===0)thicket(x,y,z,2.1+2.57*bank(),5)
      if(j===9&&x<-24.5&&i%4===0)plant(x,z,7.2+7.1*bank(),2.8+1.45*bank(),y)
      if(j===2&&x<-12&&i%3===1)thicket(x,y,z,3.73+1.96*bank(),6)
    }
  }
  for(let i=0;i<102;i++){
    const a=pi2*i/102,r=14.9+2.6*bank(),x=r*sin(a),z=(r+3)*cos(a)-3
    if(z<0&&z>-north-4&&Math.abs(x)<8)continue
    thicket(x,-.77,z,2.23+3.11*bank(),6)
  }
  const earth=new T.BufferGeometry()
  for(const [name,data,n] of [['position',verts,3],['color',tone,3],['uv',uv,2]])earth.setAttribute(name,new T.Float32BufferAttribute(data,n))
  earth.setIndex(tri)
  earth.computeVertexNormals()
  const humus=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:soil})
  if(soil)humus.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 litter=texture2D(map,vMapUv);
      diffuseColor.rgb*=mix(vec3(.84,.65,.45),vec3(.92,1.02,.73),litter.b)*(.23+1.52*litter.r);
    `)
  }
  const slope=add(earth,humus)
  slope.castShadow=false
  for(let j=0;j<39;j++){
    const a=(j+.51*rand())*pi2/39,r=18+6*rand()
    const x=sin(a)*r,z=cos(a)*(r+3)-4
    // Keep the long section camera's line of sight down the gully.
    if((x<-10&&Math.abs(z+.5*(north-s.deck))<10.5)||(z<0&&z>-north-4&&Math.abs(x)<8))continue
    plant(x,z,10+9*rand(),3.1+1.76*rand())
  }
  for(let j=-4;j<=4;j++){
    plant(j*3.7+rand()*1.8,-north-5-rand()*4,12+rand()*6,3.26+rand())
    plant(j*3.62+rand()*1.6,18+rand()*3,7+rand()*6,2.73+rand())
  }
  for(const sign of [-1,1]){
    const edge=s.width/2+6
    plant(sign*(edge+2.61),6.5,13.3+rand()*2,3.03)
    plant(sign*(edge+2.07),sign<0?8.82:-1.94,14+rand()*2.8,3.2)
    plant(sign*(edge+.38),-north+(sign<0?-3.6:.53),15.8,3.65)
  }
  // Fronting boughs fill the loft outlook without obstructing the deck.
  plant(4.7,16.94,10,2.68)
  plant(-3.4,18.52,11.3,3.22)
  // Low, overlapping patches on the near bank. Leave the side elevation
  // legible above them, with irregular breaks down to exposed forest litter.
  for(let j=0;j<72;j++){
    const x=-10.2-rand()*6,z=-north+rand()*(north+5)
    thicket(x,-.77,z,.83+1.86*rand(),5)
  }
  const bark=barkTubes(chains,{seed:33,tint:[.163,.143,.112]})
  // Fixed patches of moss follow the shaded side of each stem and the
  // upper surfaces of limbs. Keep the existing bark and normal samples.
  const {position:wood,normal:face,color:stain}=bark.attributes
  for(let i=0;i<wood.count;i++){
    const x=wood.getX(i),y=wood.getY(i),z=wood.getZ(i)
    const patch=sin(2.1*x+1.9*y-.8*z)*cos(3.8*z+.83*y)
    const damp=Math.max(0,.29+.39*patch+.44*face.getY(i)-.21*face.getX(i))
    const shade=.88+.22*patch+.08*sin(x*5.9+y*3.2)
    stain.setXYZ(i,stain.getX(i)*shade*(1-.23*damp),stain.getY(i)*shade*(1+.28*damp),stain.getZ(i)*shade*(1-.31*damp))
  }
  const boles=add(bark,barkMaterial({furrow:46,stretch:6}))
  boles.castShadow=false
  // Under the two side stands the stems stay visible through broken,
  // interlocking fans. Their outer tips pick up the clearing light.
  for(const sign of [-1,1])for(let j=0;j<11;j++){
    const x=sign*(s.width/2+5.7+bank()*2.2),z=s.deck+3.8-j*1.78
    if(sign<0&&z<2)continue
    const height=z>1?1.24+2.18*bank():2.04+3.22*bank()
    thicket(x,-.77,z,height,7)
  }
  const g=leafCluster()
  const leaves=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:branchMap(),alphaTest:.246})
  // Transmitted sky light varies with the actual daylight and the angle
  // of the sun. Undo the dark edge left by averaging leaf texels with
  // transparent black in the smaller mip levels.
  leaves.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        diffuseColor.rgb*=1.+.50*(1.-diffuseColor.a);`)
      .replace('#include <opaque_fragment>',`
        float canopyLight=clamp(length(irradiance)*.76,.085,1.);
        float through=.235;
        #if NUM_DIR_LIGHTS > 0
          through+=.20*max(0.,-dot(normal,directionalLights[0].direction));
        #endif
        outgoingLight=outgoingLight*.78+diffuseColor.rgb*vec3(.92,1.,.8)*canopyLight*through;
        #include <opaque_fragment>`)
  }
  const crowns=new T.InstancedMesh(g,leaves,buds.length),pose=new T.Object3D()
  crowns.name='Waiheke · upper canopy'
  // Draw after opaque geometry so the house rejects hidden fragments.
  crowns.renderOrder=3
  crowns.receiveShadow=false
  for(const [i,[xyz,turn,r,tint]] of buds.entries()){
    pose.position.copy(xyz)
    pose.rotation.copy(turn)
    pose.scale.set(r*1.1,r,r)
    pose.updateMatrix()
    crowns.setMatrixAt(i,pose.matrix)
    crowns.setColorAt(i,tint)
  }
  root.add(crowns)
}

// Arching, overlapping fans of small, glossy leaves. Each spray has two
// curved faces along its vein. Grow the shoots out from the base rather
// than repeating the silhouette of a whole shrub on upright planes.
let shoot
function shootMap(){
  if(shoot)return shoot
  const c=document.createElement('canvas'),rnd=random(873)
  c.width=512;c.height=768
  const ctx=c.getContext('2d')
  const twig=(x,y,a,size,n)=>{
    const u=x+sin(a)*size,v=y-cos(a)*size
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v)
    ctx.strokeStyle='#856639'
    ctx.lineWidth=1.4+n
    ctx.stroke()
    if(n>0){
      twig(u,v,.78*a+.38*rnd()-.19,size*.77,n-1)
      for(const side of [-1,1]){
        const f=.32+.58*rnd()
        twig(x+(u-x)*f,y+(v-y)*f,.7*a+side*(.37+.71*rnd()),size*(.48+.26*rnd()),n-1)
      }
    }else{
      for(let j=0;j<10;j++){
        const t=.37+.69*rnd(),l=29+40*rnd(),w=l*(.16+.08*rnd())
        const hue=67+39*rnd(),value=24+23*rnd()+12*(1-v/768)
        ctx.save()
        ctx.translate(x+t*(u-x),y+t*(v-y))
        ctx.rotate(a+(j%2?-1:1)*rnd()*1.43)
        for(const side of [-1,1]){
          ctx.beginPath();ctx.moveTo(0,0)
          ctx.bezierCurveTo(side*.81*w,-l*.17,side*1.62*w,-l*.83,0,-l)
          ctx.fillStyle='hsl('+hue+' 29% '+(value+side*4)+'%)'
          ctx.fill()
        }
        ctx.restore()
      }
    }
  }
  twig(249,767,.07,209,3)
  twig(244,690,-.53,189,2)
  twig(254,695,.68,151,2)
  shoot=new T.CanvasTexture(c)
  shoot.colorSpace=T.SRGBColorSpace
  shoot.anisotropy=4
  return shoot
}
export function scrub(add,sites){
  if(!sites.length)return
  const rand=random(93),xyz=[],uv=[],tint=[],indices=[]
  for(let j=0;j<16;j++){
    const a=2.4*j+.39*rand(),reach=.93-.69*(j/16)+.16*rand(),height=.53+j*.047+.28*rand()
    const tone=new T.Color([0xbed499,0xcbd597,0xabc69c,0xa9b178][j%4])
    const roll=.55*sin(j*4.183)
    for(let i=0;i<=4;i++){
      const t=i*.25,r=reach*t**1.5
      for(let k=-1;k<=1;k++){
        const q=k*.353*(.38+.62*Math.min(1,t*2))
        xyz.push(cos(a)*r-sin(a)*q,height*(1.39*t-.39*t*t)+q*roll-.15*k*k*t,sin(a)*r+cos(a)*q)
        const b=.34+t*.83
        tint.push(tone.r*b,tone.g*b,tone.b*b)
        uv.push(.5+.5*k,t)
        const n=xyz.length/3-1
        if(k>-1&&i)indices.push(n-4,n-1,n,n-4,n,n-3)
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,data,n] of [['position',xyz,3],['uv',uv,2],['color',tint,3]])g.setAttribute(name,new T.Float32BufferAttribute(data,n))
  g.setIndex(indices);g.computeVertexNormals()
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,map:shootMap(),vertexColors:true,alphaTest:.42})
  instances(add,g,mat,sites,rand)
}

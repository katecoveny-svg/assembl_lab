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
  function draw(x,y,a,len,n){
    const u=x+len*sin(a),v=y-len*cos(a)
    ctx.lineWidth=.72+n*n*.23
    ctx.strokeStyle=n>2?'#4a4034':'#77734e'
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.quadraticCurveTo(x+.52*len*sin(a),y-.29*len*cos(a),u,v)
    ctx.stroke()
    if(n>0){
      draw(u,v,.79*a+rnd()*.55-.24,len*(.58+.19*rnd()),n-1)
      for(const side of [-1,1]){
        const t=.46+.49*rnd()
        draw(x+(u-x)*t,y+(v-y)*t,a*.69+side*(.33+.93*rnd()),len*(.55+.29*rnd()),n-1)
      }
    }else{
      const base=.45+.44*rnd()+.21*(1-v/512)
      for(let i=0;i<10;i++){
        const az=i*2.4+rnd(),r=3+34*rnd(),m=base*(.61+1.08*rnd())
        ctx.fillStyle='rgb('+[168*m,184*m,102*m].map(k=>Math.min(255,k|0)).join(',')+')'
        ctx.beginPath()
        ctx.ellipse(u+r*sin(az),v-r*cos(az),1.45+rnd()*1.95,3.7+rnd()*6.6,az+rnd()*.65,0,PI*2)
        ctx.fill()
      }
    }
  }
  draw(261,509,-.04,125,5)
  draw(277,445,.69,113,4)
  draw(252,466,-.89,127,4)
  // Fade any leaf tips crossing the tile boundary before mip generation.
  ctx.globalCompositeOperation='destination-in'
  for(const axis of [[512,0],[0,512]]){
    const g=ctx.createLinearGradient(0,0,...axis)
    for(const [u,c] of [[0,0],[.067,1],[.931,1],[1,0]])g.addColorStop(u,'rgba(0,0,0,'+c+')')
    ctx.fillStyle=g
    ctx.fillRect(0,0,512,512)
  }
  spray=new T.CanvasTexture(canvas)
  spray.colorSpace=T.SRGBColorSpace
  spray.anisotropy=2
  return spray
}

export function rainforest(root,add,s,soil){
  const rand=random(683),chains=[],buds=[],pi2=2*PI
  const v=(...p)=>new T.Vector3(...p)
  const plant=(x,z,h,size,ground=-.78)=>{
    const base=v(x,ground-.32,z)
    const lean=rand()*pi2
    const at=(t,r=0,a=0)=>v(x+t*size*.57*sin(lean)+r*cos(a),ground+h*t,z+t*size*.57*cos(lean)+r*sin(a))
    const foot=at(.12,.09,lean),knee=at(.34,.25,lean+.6),crotch=at(.54,.35,lean+1.4),leader=at(.77,.21,lean+1.8)
    const d=.017*h+.019*size
    chains.push([[base,foot,knee,crotch,leader],[1.78*d,d,.83*d,.68*d,.42*d],8,2,'trunk'])
    for(let j=0;j<7;j++){
      const a=j*2.4+lean+.35*rand()
      const start=j<2?knee:j<5?crotch:leader
      const point=at(.46+.076*j+rand()*.13,j===6?.24:size*(.52+.52*rand()),a)
      const mid=start.clone().lerp(point,.54)
      mid.y-=.038*h
      mid.x+=.33*cos(a+2.1)
      chains.push([[start,mid,point],[d*.57,d*.32,.026],6,2,'limb'])
      // A lower lateral fork supports an irregular skirt below the crown.
      const fork=mid.clone().add(v(size*.43*cos(a+1.1),.12*size,size*.43*sin(a+1.1)))
      if(j%2===0)chains.push([[mid,fork],[d*.24,.019],5,2,'limb'])
      for(let i=0;i<4;i++){
        const r=size*(.65+.48*rand()),az=a+i*2.4
        const place=i===3?(j%2===0?fork:mid):point
        const turn=new T.Euler(i===3?.65+rand()*.64:rand()*1.1-.44,az,(rand()-.5)*1.65,'YXZ')
        const tint=new T.Color([0xc1d397,0xc9cb90,0x99ba78,0x9db596,0xdada99][(rand()*5)|0])
        tint.multiplyScalar((.56+.81*rand())*(.79+.051*j))
        buds.push([place,turn,r,tint])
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
  const boles=add(barkTubes(chains,{seed:33,tint:[.28,.24,.183]}),barkMaterial())
  boles.castShadow=false
  // Under the two side stands the stems stay visible through broken,
  // interlocking fans. Their outer tips pick up the clearing light.
  for(const sign of [-1,1])for(let j=0;j<11;j++){
    const x=sign*(s.width/2+5.7+bank()*2.2),z=s.deck+3.8-j*1.78
    if(sign<0&&z<2)continue
    const height=z>1?1.24+2.18*bank():2.04+3.22*bank()
    thicket(x,-.77,z,height,7)
  }
  const g=new T.PlaneGeometry(1,1,3,3),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),t=p.getY(i)+.5
    p.setXYZ(i,x,t,.28*t*t+.19*sin(x*3)*t-.3*x*x)
  }
  g.computeVertexNormals()
  const leaves=new T.MeshLambertMaterial({side:T.DoubleSide,map:branchMap(),alphaTest:.26})
  // A broadleaf crown has hundreds of differently inclined leaves.
  // Use a diffuse wrap in shade, with small sunlit runs along each shoot.
  leaves.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float sprayKey=smoothstep(.09,.51,dot(diffuseColor.rgb,vec3(.28,.64,.08)));
      outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(.45,.52,.39),.32);
      outgoingLight+=diffuseColor.rgb*(.18+.62*sprayKey)*vec3(1.,.93,.67);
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
    pose.scale.set(r*1.23,r,r)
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

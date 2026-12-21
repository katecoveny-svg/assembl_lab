import * as T from 'three'
import {RoundedBoxGeometry as RoundedBox} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Drawn linen gathered at the two sides of the full-height glazing.
export function rippleCurtains({add,frame,room,s,span,front:f,heightAt,radius}){
  const outer=span*.5*.924,rise=f-3-.32,drawn=span*.5*.41
  const trackAt=x=>3.075+rise*(1-x/outer)
  const floor=3,hem=floor+.018,plane=-.168
  // Warm oat linen, lightly translucent. Single layers read thin and glow
  // with daylight; folds seen edge-on read denser, like real sheer cloth.
  const linen=room.bone.clone()
  linen.color.set(0xeee5d4)
  linen.roughness=.96
  linen.side=T.DoubleSide
  linen.transparent=true
  linen.depthWrite=false
  const glow={Daylight:.52,'Golden hour':.4}[s.time]??.05
  linen.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 curtainEdge;\nvarying vec4 vCurtainEdge;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vCurtainEdge=curtainEdge;')
    shader.fragmentShader='varying vec4 vCurtainEdge;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing=abs(dot(normal,normalize(vViewPosition)));
      float layers=pow(1.-facing,1.4);
      vec3 aa=fwidth(vCurtainEdge.xyz)+1e-4;
      // Daylight arrives from the front left: one slope of each wave catches it.
      float catchLight=1.+.17*vCurtainEdge.w;
      float hemBand=1.-smoothstep(.046-aa.x,.046+aa.x,vCurtainEdge.x);
      float headBand=1.-smoothstep(.064-aa.y,.064+aa.y,vCurtainEdge.y);
      float sideBand=1.-smoothstep(.03-aa.z,.03+aa.z,vCurtainEdge.z);
      float bands=max(hemBand,max(headBand*.85,sideBand*.7));
      diffuseColor.a=clamp(mix(.7,.95,layers)+bands*.18,0.,.97);
      outgoingLight=outgoingLight*catchLight+${glow.toFixed(3)}*diffuseColor.rgb*(1.-.3*layers+.12*bands)*catchLight;
      // Seen from outside, the cloth sits behind the tinted glass.
      if(cameraPosition.z>.02)outgoingLight*=vec3(.64,.72,.75);
      #include <opaque_fragment>`)
  }
  linen.customProgramCacheKey=()=>'ripple-sheer'+glow
  for(const sign of [-1,1]){
    // An even ripple: a whole number of waves across the stacked panel.
    const waves=Math.max(4,Math.round(drawn/.118)),pitch=drawn/waves
    const cols=waves*12,rows=54
    const g=new T.PlaneGeometry(1,1,cols,rows),p=g.attributes.position,uv=g.attributes.uv
    const edge=new Float32Array(p.count*4)
    const maxY=trackAt(.103)-.01,tieY=hem+(maxY-hem)*.27
    // The outer edge follows the track. Cloth gathers into the black tie
    // and then opens out into a wider fan as it descends to the sill.
    const gather=y=>{
      const outerX=Math.min(outer,outer*(1-(y-3.05)/rise))
      const fall=Math.max(0,(tieY-y)/(tieY-hem))
      const lift=Math.max(0,(y-tieY)/(maxY-tieY))
      const width=Math.min(outerX-.04,.154+(drawn-.154)*fall**.78+.43*lift*(1-lift))
      return [outerX,width]
    }
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)+.5,b=p.getY(i)+.5
      const y=hem+(maxY-hem)*b,[sideX,width]=gather(y)
      const x=sideX-a*width
      const run=a*drawn/pitch+.07*Math.sin(5*b+3*a)
      const amp=Math.min(.048,width*.125)*(1+.12*Math.sin(12*a+2*b))
      const z=plane+amp*Math.sin(run*Math.PI*2)
      p.setXYZ(i,sign*x,y,z)
      uv.setXY(i,a*drawn*2.2,y*2.2)
      edge[i*4]=y-hem
      edge[i*4+1]=maxY-y
      edge[i*4+2]=(1-a)*width
      edge[i*4+3]=-sign*Math.cos(run*Math.PI*2)
    }
    g.setAttribute('curtainEdge',new T.BufferAttribute(edge,4))
    g.computeVertexNormals()
    const sheer=add(g,linen)
    sheer.name='Linen · gathered under the eave'
    const [outerTie,bandWidth]=gather(tieY)
    const loop=add(new T.TorusGeometry(.047,.006,7,38),frame,sign*(outerTie-bandWidth*.5),tieY,plane)
    loop.rotation.x=Math.PI/2
    loop.scale.x=(bandWidth+.046)/.094
    // A faint, soft contact line on the floor under the floating hem.
    room.shade(sign*(outer-drawn*.5),floor,plane,drawn*1.06,.2,.2)
    // The slim track runs from the low side to near the apex, about 40 mm
    // below the lining, with two small fixing blocks up into the lining.
    const from=outer+.035,to=.09
    const A=new T.Vector3(sign*from,trackAt(from),plane),B=new T.Vector3(sign*to,trackAt(to),plane)
    const track=add(new T.BoxGeometry(A.distanceTo(B),.016,.026),frame,...A.clone().lerp(B,.5).toArray())
    track.rotation.z=Math.atan2(B.y-A.y,B.x-A.x)
    track.castShadow=false
    for(const x of [from-.03,outer*.62,outer*.3,to+.03]){
      const y=trackAt(x)+.008
      const lining=heightAt(plane)*(1-x/radius(plane))-.114
      const gap=lining-y+.012
      if(gap>.004&&gap<.12){
        const block=add(new T.BoxGeometry(.022,gap,.02),frame,sign*x,y+gap/2,plane)
        block.castShadow=false
      }
    }
  }
}

// World-space pale oak: long grain lines that wander gently along the board,
// fine pores, and a soft broad tone. No UVs or image textures needed.
function oak(color,along){
  const m=new T.MeshStandardMaterial({color,roughness:.62})
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vOakPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vOakPos=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader=`varying vec3 vOakPos;
      float oakHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float oakNoise(vec3 x){
        vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(oakHash(i),oakHash(i+vec3(1,0,0)),f.x),mix(oakHash(i+vec3(0,1,0)),oakHash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(oakHash(i+vec3(0,0,1)),oakHash(i+vec3(1,0,1)),f.x),mix(oakHash(i+vec3(0,1,1)),oakHash(i+1.),f.x),f.y),f.z);
      }
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 q=${along==='x'?'vOakPos.zyx':'vOakPos'};
        float across=q.x+q.y*.73;
        float wander=oakNoise(vec3(across*2.3,q.y*2.,q.z*.55))*1.6+oakNoise(vec3(across*7.,q.y*7.,q.z*1.9))*.35;
        float grain=.5+.5*sin((across*17.+wander)*6.2832);
        grain=pow(grain,3.);
        float pore=oakNoise(vec3(across*240.,q.y*240.,q.z*9.));
        pore=mix(pore,.5,clamp(length(fwidth(q))*160.-.4,0.,1.));
        float broad=oakNoise(q*vec3(3.,3.,.8));
        diffuseColor.rgb*=.95+.07*broad-.075*grain-.05*(pore-.5);`)
  }
  m.customProgramCacheKey=()=>'loft-oak-'+along
  return m
}

// Chunky natural jute flatweave: rows of herringbone strands with loose fibre.
let juteMap
function jute(){
  if(juteMap)return juteMap
  const n=256,bytes=new Uint8Array(n*n*4)
  let seed=917
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const row=Math.floor(y/32),inRow=y%32,dir=row%2?1:-1
    const s=(((x+dir*inRow)%32)+32)%32/32
    const strand=Math.pow(Math.sin(Math.PI*s),.55)
    const edge=Math.pow(Math.sin(Math.PI*(inRow+.5)/32),.35)
    const v=255*(.58+.3*strand*edge+.12*rand()+.03*Math.sin(x*1.9+y*.7))
    bytes.set([v,v,v,255],4*(y*n+x))
  }
  const t=new T.DataTexture(bytes,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.anisotropy=4
  t.needsUpdate=true
  return juteMap=t
}

// Light, fine linen weave with slubs, so pale cloth keeps its brightness.
let linenMap
function linenWeave(){
  if(linenMap)return linenMap
  const n=256,bytes=new Uint8Array(n*n*4)
  let seed=331
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const rows=Array.from({length:n},()=>rand()),cols=Array.from({length:n},()=>rand())
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const weave=Math.cos(Math.PI*x/2)*Math.cos(Math.PI*y/2)
    const slub=(rows[y]-.5)*14*(.5+.5*Math.sin(x*.05+rows[y]*40))+(cols[x]-.5)*8
    const v=226+9*weave+slub+10*(rand()-.5)
    bytes.set([v,v,v,255],4*(y*n+x))
  }
  const t=new T.DataTexture(bytes,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.anisotropy=4
  t.needsUpdate=true
  return linenMap=t
}

// A cloth that lies on a rectangle (x within cx±hw, z from z0 to z1) and
// falls over the sides and foot around a soft roll, with gentle rumples on
// top and folds in the hanging edge that gather at the corners.
export function drape({cx=0,hw,z0,z1,top,side,foot,rumple=.005,seed=1,cols=110,rows=100,headRoll=0,loft=.006}){
  const W=2*(hw+side),L=z1-z0+foot,R=.042
  const g=new T.PlaneGeometry(1,1,cols,rows),p=g.attributes.position,uv=g.attributes.uv
  const shade=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const px=(p.getX(i))*W,pz=z0+(p.getY(i)+.5)*L
    const ex=Math.max(0,Math.abs(px)-hw),ez=Math.max(0,pz-z1),e=Math.hypot(ex,ez)
    const sx=Math.sign(px)||1
    // Soft volume and rumples on the top, fading into the roll.
    const crown=1-Math.min(1,(Math.abs(px)/hw)**4)
    const lie=rumple*(.55*Math.sin(px*6.1+pz*2.3+seed)+.35*Math.sin(-px*3.7+pz*7.9+seed*2.1)+.2*Math.sin(px*13.3+pz*11.1+seed*.7))
    // Soft crease lines that wander, stronger in some places than others.
    const t1=px*9.5+pz*4.1+1.3*Math.sin(pz*3.1+seed),t2=-px*5.3+pz*10.7+1.1*Math.sin(px*4.3+seed*2)
    const mask=.45+.55*(.5+.5*Math.sin(px*2.1+pz*1.7+seed*1.3))
    const wrinkle=rumple*mask*(.9*(1-Math.abs(Math.sin(t1)))**4+.65*(1-Math.abs(Math.sin(t2)))**4)
    const band=((px*.8+pz*.6+seed*.37)%1.1+1.1)%1.1-.55
    const crease=rumple*1.3*Math.exp(-(band*band)/.0012)
    let x=cx+sx*Math.min(Math.abs(px),hw),z=Math.min(pz,z1)
    let y=top+(lie+crease+wrinkle)*(1-Math.min(1,e/R))+loft*crown
    if(headRoll)y-=headRoll*(1-Math.min(1,(pz-z0)/.03))**2
    if(e>0){
      const nx=sx*ex/e,nz=ez/e
      const th=Math.min(e/R,Math.PI/2),rest=Math.max(0,e-R*Math.PI/2)
      // An along-edge coordinate, continuous around the corner.
      const angle=Math.atan2(ez,ex)
      const along=ez===0?pz:ex===0?z1+(hw-Math.abs(px))+Math.PI/2*e:z1+angle*e
      const corner=ex>0&&ez>0?Math.sin(2*angle):0
      const fold=(.011+.024*corner)*Math.min(1,rest/.06)*(Math.sin(along*21+seed+.8*Math.sin(along*5.3))+.4*Math.sin(along*47+seed*3))
      const out=R*Math.sin(th)+.02*rest*rest/.2+fold
      x+=nx*out
      z+=nz*out
      y-=R*(1-Math.cos(th))+rest-.012*Math.sin(along*19+seed)*Math.min(1,rest/.12)
    }
    p.setXYZ(i,x,y,z)
    uv.setXY(i,px*2.6,pz*2.6)
    // Soft depth: valleys and the hanging edge sit a little darker.
    const rest=Math.max(0,e-R*Math.PI/2)
    const tone=Math.min(1,Math.max(.72,.95+3.2*(lie+wrinkle)*(1-Math.min(1,e/R))-.9*rest))
    shade.fill(tone,i*3,i*3+3)
  }
  g.setAttribute('color',new T.BufferAttribute(shade,3))
  g.computeVertexNormals()
  return g
}

// A flatter, naturally stuffed linen pillow: soft corners, edges that bow
// in a little, a crease at the seam and faint wrinkles. Local z is thickness.
function pillowShape(b,h,t,seed){
  const face=new T.PlaneGeometry(1,1,34,26),p=face.attributes.position,uv=face.attributes.uv
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)*2,v=p.getY(i)*2
    const puff=Math.max(0,1-Math.abs(u)**6)**.38*Math.max(0,1-Math.abs(v)**4.5)**.4
    const x=b/2*u*(1-.04*(1-v*v)),y=h/2*v*(1-.07*(1-u*u))
    const wrinkle=.0035*Math.sin(u*7.3+v*4.1+seed)+.002*Math.sin(u*15.7-v*11.3+seed*2)
    p.setXYZ(i,x,y,t/2*puff*(1-.08*Math.abs(u*v))+wrinkle*puff)
    uv.setXY(i,x*2.6,y*2.6)
  }
  const tone=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i)
    const edge=Math.max(Math.abs(u)/(b/2),Math.abs(v)/(h/2))
    tone.fill(.68+.32*Math.min(1,(1-edge)*5)-.10*Math.exp(-Math.pow((edge-.89)/.043,2)),i*3,i*3+3)
  }
  face.setAttribute('color',new T.BufferAttribute(tone,3))
  const back=face.clone().rotateY(Math.PI)
  const g=mergeGeometries([face,back])
  g.computeVertexNormals()
  return g
}

// Soft warm bounce from the oak, linen and lime around the loft: the cool sky
// fill reaching these pieces is tinted warm, plus a little warm light.
export function warm(m,k=.05){
  const base=m.customProgramCacheKey(),prior=m.onBeforeCompile
  m.onBeforeCompile=(shader,renderer)=>{
    prior.call(m,shader,renderer)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <lights_fragment_end>','irradiance*=vec3(1.12,.96,.86);\n iblIrradiance*=vec3(1.12,.96,.86);\n#include <lights_fragment_end>')
      .replace('#include <opaque_fragment>',k?`outgoingLight+=diffuseColor.rgb*vec3(1.,.83,.64)*${k.toFixed(3)};\n#include <opaque_fragment>`:'#include <opaque_fragment>')
  }
  m.customProgramCacheKey=()=>base+'|warm'+k
  return m
}

// Linen weave at its real scale on a box: UVs in metres from each face.
function metricUV(g,scale=2.6){
  const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(Math.abs(n.getY(i))>.5)uv.setXY(i,x*scale,z*scale)
    else if(Math.abs(n.getX(i))>.5)uv.setXY(i,z*scale,y*scale)
    else uv.setXY(i,x*scale,y*scale)
  }
}

// Paper and linen shades: the glow fades towards the rim, as through real paper.
function paperGlow(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance*=.35+.65*pow(abs(dot(normal,normalize(vViewPosition))),1.4);')
}

// The broad dark chevrons are woven across the fabric in cloth coordinates,
// following the rolled edge rather than projecting a flat pattern in world space.
function jacquard(material){
  // Filter the pattern at pixel scale even on the curved pillow seams.
  const base=material.customProgramCacheKey(),prior=material.onBeforeCompile
  material.onBeforeCompile=(shader,renderer)=>{
    prior.call(material,shader,renderer)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 clothUV=vMapUv/2.6;
      float chevron=(clothUV.y+.19*abs(fract(clothUV.x*2.5)*2.-1.))/.35;
      float aa=clamp(fwidth(chevron)*.65,.004,.24);
      float pattern=smoothstep(.235-aa,.235+aa,abs(fract(chevron)-.5));
      pattern=mix(pattern,.53,smoothstep(.26,.8,fwidth(chevron)));
      diffuseColor.rgb*=mix(vec3(.064,.062,.071),vec3(.956,.956,1.),pattern);
    `)
  }
  material.customProgramCacheKey=()=>base+'|woven'
}

export function sleepingLoft({root,axis,add,room,s,finish,fine,loftDepth:l,loftWidth:q,heightAt,radius,lights}){
  const start=root.children.length
  const floor=3,named=(o,label)=>{o.name='Loft · '+label;return o}
  const day={Daylight:1,'Golden hour':.8}[s.time]??.35
  const lining=(x,z)=>heightAt(z)*(1-Math.abs(x)/radius(z))-.114
  const clear=(x0,x1,z0,z1,top,margin=.06)=>[[x0,z0],[x0,z1],[x1,z0],[x1,z1]].every(([x,z])=>lining(x,z)-top>margin)
  const inside=(g,margin)=>{
    const p=g.attributes.position
    for(let i=0;i<p.count;i++)if(lining(p.getX(i),p.getZ(i))-p.getY(i)<margin)return false
    return true
  }
  const bed=Math.min(1.76,q*.86),hw=bed/2,length=2
  // Leave room at the stair head behind the bed and at the glass in front.
  const zm=-Math.min(1.4,Math.max(1.17,l-1.72)),head=zm-length/2,foot=zm+length/2
  // The photos show the bed set across the loft. Its head tracks the
  // raking wall, leaving a passage at the stair. For edited spans where
  // there is insufficient room, keep the lengthwise arrangement.
  const phi=Math.PI/2-Math.atan((axis(-l)+radius(0)-radius(-l))/l)
  const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),phi)
  const offset=new T.Vector3(0,0,-zm).applyQuaternion(turn).add(new T.Vector3(axis(-1.52)-.069,0,-1.52))
  const at=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(turn).add(offset)
  const fits=(x,y,z)=>{
    const p=at(x,y,z)
    return p.z> -l+.06&&p.z<-.12&&lining(p.x-axis(p.z),p.z)>y+.035
  }
  const across=l>=3.17&&[-hw-.08,hw+.08].every(x=>
    fits(x,3.57,head-.055)&&fits(x,3.46,foot+.05))
  const plinthTop=floor+.1,deckTop=plinthTop+.05,mattressTop=deckTop+.21
  const pale=warm(oak(0xd9c7a8,'z'),.05*day),smoked=warm(oak(0x5d4d3f,'z'),.05*day)
  const weave=linenWeave()
  const linen=(hex,depth=true)=>warm(new T.MeshStandardMaterial({color:hex,map:weave,bumpMap:weave,bumpScale:.0012,roughness:.91,vertexColors:depth,side:T.DoubleSide}),.024*day)
  const sand=linen(0xdccdb5,false),oatLinen=linen(0xf6f3ed),chalk=linen(0xf1e9dc),clay=linen(0x393739),ink=linen(0x242428)
  // Jute flatweave rug under the bed, kept clear of the stair head and sheers.
  const rugX=Math.min(across?1.04:1.25,q/2-.05),rugZ0=Math.max(-l+.46,head-.22),rugZ1=-.26
  const juteWeave=jute()
  const rugMat=warm(new T.MeshStandardMaterial({color:0xd8c19b,map:juteWeave,bumpMap:juteWeave,bumpScale:.0021,roughness:1}),.05*day)
  const rugGeo=new RoundedBox(rugX*2,.012,rugZ1-rugZ0,1,.004)
  const rp=rugGeo.attributes.position,ru=rugGeo.attributes.uv
  for(let i=0;i<rp.count;i++)ru.setXY(i,rp.getX(i)/.14,rp.getZ(i)/.14)
  named(add(rugGeo,rugMat,0,floor+.006,(rugZ0+rugZ1)/2),'jute rug').receiveShadow=true
  room.shade(0,floor+.012,(rugZ0+rugZ1)/2,rugX*2+.12,rugZ1-rugZ0+.12,.28)
  // Low platform bed: a recessed smoked plinth under a pale oak deck, so the
  // bed appears to float, with a slim solid oak headboard.
  const rug=floor+.012
  named(add(new RoundedBox(bed-.1,plinthTop-rug,length-.24,1,.004),smoked,0,(plinthTop+rug)/2,zm+.02),'plinth')
  const parts=[]
  parts.push(new RoundedBox(bed+.16,.05,length+.1,2,.006).translate(0,plinthTop+.025,zm+.03))
  const boardTop=Math.min(floor+.53,lining(hw+.08,head-.04)-.12)
  parts.push(new RoundedBox(bed+.16,boardTop-rug,.032,2,.006).translate(0,(boardTop+rug)/2,head-.035))
  named(add(mergeGeometries(parts),pale),'platform bed and headboard')
  room.shade(0,rug+.001,zm,bed+.5,length+.45,.78)
  room.shade(0,rug+.002,zm,bed+.08,length+.02,.5)
  // Mattress in a sand fitted sheet.
  const mattress=new RoundedBox(bed,mattressTop-deckTop,length,4,.05)
  metricUV(mattress)
  named(add(mattress,sand,0,(mattressTop+deckTop)/2,zm),'mattress')
  // Oat duvet lying flat and slightly rumpled, folded back at the head to
  // show a chalk sheet, then a charcoal throw folded across the foot.
  const duvetTop=mattressTop+.029,fold=head+.57
  // Contact at the two actual fold lines, baked into the linen vertices.
  // Keep this local to the bed. The shared drape is also used on the sofa.
  const duvet=drape({hw,z0:fold,z1:foot,top:duvetTop,side:.19,foot:.19,rumple:.017,seed:2.3,loft:.021})
  const {position:cloth,color:tone}=duvet.attributes
  for(let i=0;i<cloth.count;i++){
    const z=cloth.getZ(i)
    const hem=Math.min(Math.abs(z-fold-.3),Math.abs(z-foot+.4))
    const lift=Math.max(-.13,Math.min(.08,5.6*(cloth.getY(i)-duvetTop-.016)))
    const x=cloth.getX(i)
    const u=Math.min(1,Math.max(0,Math.min(z-fold-.27,foot-.39-z)*12))
    const wave=11*x+4*z+1.7*Math.sin(7*z+.9*x)
    const tuck=Math.exp(-14*Math.abs(Math.sin(wave*.48)))
    const ridge=.022*u*Math.sin(wave)-.021*u*tuck
    cloth.setY(i,cloth.getY(i)+ridge)
    const v=tone.getX(i)*(.94+lift+ridge*3-.13*tuck*u-.27*Math.exp(-hem*31))
    tone.setXYZ(i,v,v,v)
  }
  duvet.computeVertexNormals()
  jacquard(oatLinen)
  named(add(duvet,oatLinen),'chevron wool cover')
  named(add(drape({hw:hw+.012,z0:fold,z1:fold+.3,top:duvetTop+.057,loft:.012,side:.17,foot:0,rumple:.011,seed:4.1,rows:24,headRoll:.012}),chalk),'turned-down sheet')
  named(add(drape({hw:hw+.026,z0:foot-.4,z1:foot+.014,top:duvetTop+.058,loft:.011,side:.15,foot:.17,rumple:.011,seed:7.7,cols:80,rows:44,headRoll:.016}),ink),'charcoal throw')
  // Two flat linen pillows leaning on the headboard, a dark linen lumbar.
  const lean=.36,pt=.12,ph=.46
  for(const sign of [-1,1]){
    const o=named(add(pillowShape(Math.min(.68,hw-.04),ph,pt,sign*3.1),chalk,sign*hw*.5,mattressTop+pt*.42+ph/2*Math.sin(lean),head+.035+ph/2*Math.cos(lean)),'linen pillow')
    o.rotation.set(-(Math.PI/2-lean),0,.02*sign)
  }
  if(across){
    for(const sign of [-1,1]){
      const pillow=pillowShape(Math.min(.72,hw-.08),.392,.174,5.6+sign)
      const o=named(add(pillow,oatLinen,sign*hw*.46,mattressTop+.178,head+.446),'chevron cushion')
      o.rotation.set(-.62,sign*.074,sign*.038)
    }
    // Folded steel reading lights with exposed bulbs, mounted on the
    // bedside blocks below the low wall rather than hanging over the bed.
    const metal=finish('#2c2927'),lamp=new T.MeshBasicMaterial({color:s.time==='Dusk'?0xffda97:0xfff6df})
    const lamps=[]
    for(const sign of [-1,1]){
      const x=sign*(hw+.165),z=head+.29
      if(!fits(x,3.72,z-.074)||!fits(x+sign*.135,3.28,z-.135))continue
      named(add(new RoundedBox(.27,.246,.27,2,.01),room.bone,x,3.123,z),'bedside block')
      const pts=[[0,.25,-.054],[0,.66,-.054],[0,.693,-.039],[0,.704,.02],[0,.699,.081],[0,.663,.091]]
      const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)))
      add(new T.TubeGeometry(path,34,.006,7),metal,x,3,z)
      add(new T.CylinderGeometry(.074,.076,.013,32),metal,x,3.254,z-.04)
      add(new T.CylinderGeometry(.016,.019,.04,20),metal,x,3.646,z+.091)
      named(add(new T.SphereGeometry(.035,18,14),lamp,x,3.601,z+.091),'reading light').castShadow=false
      lamps.push(at(x,3.592,z+.163))
    }
    for(const obj of root.children.slice(start)){
      obj.position.applyQuaternion(turn).add(offset)
      obj.quaternion.premultiply(turn)
      if(!obj.matrixAutoUpdate)obj.updateMatrix()
    }
    return {light:(lamps.at(-1)??at(.42,3.66,head+.36)).toArray(),second:lamps.length>1?lamps[0]:null}
  }
  const lumbar=named(add(pillowShape(Math.min(.62,bed*.4),.3,.12,5.3),clay,.03,mattressTop+.04+.15*Math.sin(.95),head+.43+.15*Math.cos(.95)),'ink cushion')
  lumbar.rotation.set(-(Math.PI/2-.95),0,-.03)
  // Low solid oak blocks either side: a small ceramic lamp on one, a single
  // dried branch in a stoneware vase on the other.
  const glaze={speck:.08,broad:.06,edge:.12}
  const ceramic=warm(fine(new T.MeshStandardMaterial({color:0xe7ded1,roughness:.5}),glaze),.04*day)
  const stoneware=warm(fine(new T.MeshStandardMaterial({color:0xc9b7a0,roughness:.72}),glaze),.04*day)
  const bz=head+.4,bh=.26,bw=.3
  for(const sign of [-1,1]){
    const bx=sign*Math.min(hw+.24,q/2-bw/2-.03)
    if(!clear(bx-bw/2,bx+bw/2,bz-.16,bz+.16,rug+bh,.05))continue
    named(add(new RoundedBox(bw,bh,.32,2,.012),pale,bx,rug+bh/2,bz),'oak bedside block')
    room.shade(bx,rug+.001,bz,bw*1.9,.6,.7)
    const lx=bx-sign*.03,ly=rug+bh
    if(!clear(lx-.09,lx+.09,bz-.09,bz+.09,ly+.27,.04))continue
    if(sign<0){
      const body=[[0,0],[.052,0],[.066,.03],[.07,.075],[.058,.115],[.03,.14],[.017,.15],[.017,.16],[0,.16]]
      named(add(new T.LatheGeometry(body.map(([r,y])=>new T.Vector2(r,y)),40),ceramic,lx,ly,bz),'ceramic lamp')
      const shade=room.bone.clone()
      shade.color.set(0xf3ead9)
      shade.side=T.DoubleSide
      shade.emissive.set(0xffd2a0)
      shade.emissiveIntensity=(s.time==='Dusk'?.9:.4)*lights[1]
      shade.onBeforeCompile=paperGlow
      shade.customProgramCacheKey=()=>'loft-paper'
      named(add(new T.CylinderGeometry(.075,.088,.11,40,1,true),shade,lx,ly+.205,bz),'linen lamp shade').castShadow=false
    }else{
      const body=[[0,0],[.05,0],[.07,.05],[.072,.12],[.05,.19],[.022,.235],[.02,.27],[.026,.28],[0,.272]]
      named(add(new T.LatheGeometry(body.map(([r,y])=>new T.Vector2(r,y)),40),stoneware,lx,ly,bz),'stoneware vase')
      // One dried branch leaning in over the bed, clear of the roof lining.
      const twig=finish('#7b6b5a')
      const stems=[]
      const branch=(pts,r0,r1)=>{
        const curve=new T.CatmullRomCurve3(pts.map(([x,y,z])=>new T.Vector3(lx+x*-sign,ly+.25+y,bz+z)))
        const tube=new T.TubeGeometry(curve,14,r0,5,false),tp=tube.attributes.position
        for(let i=0;i<tp.count;i++){
          const t=Math.floor(i/6)/14
          const c=curve.getPointAt(Math.min(1,t)),k=1-(1-r1/r0)*t
          tp.setXYZ(i,c.x+(tp.getX(i)-c.x)*k,c.y+(tp.getY(i)-c.y)*k,c.z+(tp.getZ(i)-c.z)*k)
        }
        stems.push(tube)
      }
      branch([[0,0,0],[.03,.12,.01],[.08,.25,-.02],[.15,.36,.01]],.0045,.0012)
      branch([[.03,.12,.01],[.03,.2,.05],[.05,.27,.07]],.0024,.0008)
      branch([[.08,.25,-.02],[.13,.29,-.07],[.18,.31,-.09]],.002,.0007)
      branch([[.11,.31,0],[.1,.38,.03],[.12,.43,.02]],.0018,.0006)
      const sprig=mergeGeometries(stems)
      if(inside(sprig,.04))named(add(sprig,twig),'dried branch')
    }
  }
  return {light:[Math.min(hw+.11,q*.38),mattressTop+.24,head+.07]}
}

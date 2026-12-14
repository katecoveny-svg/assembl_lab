// Kiwi Summer only. A kōhūhū study: slender rising stems, spreading scaffold,
// small twig-borne sprays. Not a botanical scan. See vendor/procthreetree/.
import * as T from 'three'
import {junction,fitJunction} from './vendor/procthreetree/junction.js'
import {random} from '../../../shared/garden/random.mjs'
const V=(...a)=>new T.Vector3(...a)
const {sin,cos,PI}=Math
const radial=(a,r,y)=>V(r*cos(a),y,r*sin(a))
const ring=(g,name,a,n=3)=>g.setAttribute(name,new T.Float32BufferAttribute(a,n))

// A single shoot has a bent central twig and staggered, separate leaves.
// The same seed and attachments drive every LOD. Reduce the cross section
// and omit smaller shoots in the distance, keeping a solid canopy outline.
function canopy(level){
  const positions=[],colours=[],veins=[],uv=[],indices=[]
  const rows=[5,3,2][level],fold=level===0
  function vertex(p,c,f,across,length,seed,flex){
    const i=positions.length/3
    positions.push(p.x,p.y,p.z)
    colours.push(c.r*f,c.g*f,c.b*f)
    veins.push(across,length,seed)
    uv.push(.5+.5*across,flex)
    return i
  }
  const palette=[0x809356,0x6d844d,0x687f56,0x839351,0x697941,0x8d9a59]
  function shoot(start,end,slot){
    const total=[15,10,7][level]
    const baseColour=new T.Color(palette[slot%palette.length])
    const bark=new T.Color(0x705939)
    for(let i=0;i<total;i++){
      const rand=random(slot*2197+533+i*7789)
      const t=.08+.92*((i*.6180339+rand()*.075)%1)
      const origin=start.clone().lerp(end,t)
      const heading=i*2.4+slot+.43*rand()
      const dir=radial(heading,1,0),cross=radial(heading+PI/2,1,0)
      const reach=(.135+.104*rand())*[1,1.065,1.13][level]
      const rise=rand()*.92-.35,curve=.38*(rand()-.5)
      const at=u=>origin.clone().addScaledVector(dir,u*reach)
        .addScaledVector(cross,reach*curve*u*u)
        .add(V(0,reach*(rise*u+.52*u*(1-u)),0))
      const n=level===0?5:2
      for(let j=0;j<=n;j++){
        const u=j/n,axis=at(u),radius=.0019*(1-.78*u)
        const a=vertex(axis.clone().addScaledVector(cross,-radius),bark,.77,0,u,-1,u)
        vertex(axis.clone().addScaledVector(cross,radius),bark,1.1,0,u,-1,u)
        if(j)indices.push(a-2,a-1,a,a,a-1,a+1)
      }
      const twist=rand()*PI,leaves=level===2?6:8
      for(let j=0;j<leaves;j++){
        const u=.065+.925*(j+rand()*.23)/leaves
        const front=at(u),sign=j%2?1:-1,angle=heading+sign*(.57+rand()*.69)
        const along=radial(angle,1,.51*rand()-.18)
        const side=radial(angle+PI/2,1,0)
        const l=reach*(.168+.109*rand())*[1,1.23,1.54][level]
        const width=l*(.205+.069*rand())
        const roll=.79*sin(4.15*j+twist),droop=.064+.18*rand()
        const seed=.01+rand(),lift=.42*(rand()-.5)
        const dye=baseColour.clone().lerp(new T.Color(0xa4a468),.28*u*seed)
        // The studio applies a common warm tint to retained planting.
        const ao=(.94+.72*t+.48*u)*(.76+.39*rand())
        let prev=vertex(front,dye,ao*.57,0,0,seed,u)
        for(let row=1;row<=rows;row++){
          const v=row/(rows+1),a=roll+lift*v
          const centre=front.clone().addScaledVector(along,l*v)
          centre.y+=l*(.41*v*(1-v)-droop*v*v)
          const w=width*sin(PI*v)**.74*(.84+.34*v)*(1+.074*sin(v*14+seed*24))
          const edge=positions.length/3
          for(const c of fold?[-1,0,1]:[-1,1]){
            const p=centre.clone().addScaledVector(side,c*w*cos(a))
            p.y+=w*(c*sin(a)+(!c?.26:.053*sin(v*18+c*seed)))
            vertex(p,dye,ao*(.79+.19*v+.083*c+(!c?.13:0)),c,v,seed,u+.23*v)
          }
          if(row===1){
            indices.push(prev,edge,edge+1)
            if(fold)indices.push(prev,edge+1,edge+2)
          }else for(let k=0;k<(fold?2:1);k++)indices.push(prev+k,edge+k,prev+k+1,prev+k+1,edge+k,edge+k+1)
          prev=edge
        }
        const tip=front.clone().addScaledVector(along,l)
        tip.y-=l*droop
        const last=vertex(tip,dye,ao*1.08,0,1,seed,u+.23)
        indices.push(prev,last,prev+1)
        if(fold)indices.push(prev+1,last,prev+2)
      }
    }
  }
  function geometry(){
    const g=new T.BufferGeometry()
    ring(g,'position',positions);ring(g,'color',colours)
    ring(g,'venation',veins);ring(g,'uv',uv,2)
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  return {shoot,geometry}
}

// All tiers share trunk, fork positions and spray origins. Tapered sweeps,
// never independent cylinders at the elbows. ProcThreeTree expects UV seams
// and a trunk-first buffer; its collar roots sit just inside the parent.
export function scaffold(level){
  const wood={pos:[],nor:[],tint:[],uv:[]},idx=[],joints=[]
  const leaves=canopy(level),stats={collars:0,secondary:0,primary:0}
  const detail=[16,12,8][level],steps=[24,18,12][level]
  const sample=(path,n)=>new T.CatmullRomCurve3(path).getPoints(n)
  function sweep(points,radius,sides,fit=null,main=false){
    const start=wood.pos.length/3,extra=fit?.extra??0
    let axis=V(1,0,0),travelled=0
    for(let row=-extra;row<points.length;row++){
      const i=Math.max(0,row),p=points[i],t=i/(points.length-1)
      if(i)travelled+=p.distanceTo(points[i-1])
      const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
      if(Math.abs(axis.dot(tangent))>.98)axis=V(0,1,0)
      axis.addScaledVector(tangent,-axis.dot(tangent)).normalize()
      const side=tangent.clone().cross(axis)
      const R=radius*(main?1+.48*Math.exp(-t*17)-.46*t-.51*t**5:1-.96*t**1.22)
      for(let j=0;j<=sides;j++){
        const id=wood.pos.length/3,a=j/sides*2*PI
        const normal=axis.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a))
        const ridge=.095*sin(5*a+t*3)+.064*cos(3*a-t*4)
        p.clone().addScaledVector(normal,R*(1+ridge)).toArray(wood.pos,3*id)
        normal.addScaledVector(tangent,.045).normalize().toArray(wood.nor,3*id)
        const shade=(.79+ridge+.08*sin(7*a+5*t))*(main?.61+.39*Math.min(1,t*5):1)
        wood.tint.push(.157*shade,.122*shade,.088*shade)
        wood.uv.push(j/sides,travelled/.26)
        if(row>-extra&&j){
          const k=id-sides-2
          idx.push(k,k+1,id,k,id,id-1)
        }
      }
    }
    if(fit){
      fitJunction(fit,start,sides,points,.26,joints)
      stats.collars++
    }
    // Close only the minute terminal tip. Roots are below grade or buried.
    const end=wood.pos.length/3-sides-1
    for(let j=1;j<sides-1;j++)idx.push(end,end+j,end+j+1)
  }
  const path=sample([V(0,-.05,0),V(-.038,.29,.017),V(-.011,.58,.064),
    V(.072,.91,.033),V(.041,1.19,.082),V(.121,1.45,.064)],steps)
  sweep(path,.058,detail,null,true)
  const parent={path,sides:detail,wood,loops:1}
  function twigs(points,a,slot){
    const n=points.length-1
    for(let i=0;i<6;i++){
      const base=points[Math.round(n*(.46+i*.099))]
      const b=a+i*2.4+.3
      const end=base.clone().add(radial(b,.23+.095*cos(slot*3+i),.13+.145*sin(i*2.1+slot)))
      // Sampling this straight twig for every spray prevents detached cards.
      sweep([base,end],.0066,level===0?5:3)
      leaves.shoot(base,end,slot*6+i)
      stats.secondary++
    }
  }
  for(let j=0;j<7;j++){
    const a=2.4*j+.31,i=Math.round(steps*(.243+j*.0833)),p=path[i]
    const reach=.63+.081*cos(j*4),rise=.48+.15*sin(j*3.21)+.035*j
    const pts=sample([p,p.clone().add(radial(a,.145,.138)),
      p.clone().add(radial(a+.092,.33,rise*.71)),
      p.clone().add(radial(a-.126,reach*.82,rise*.78)),
      p.clone().add(radial(a,reach,rise))],[11,8,6][level])
    const r=.021-.0013*j
    const fit=junction(parent,i/steps,pts,r)
    if(!fit)throw new Error('Missing summer tree collar: '+j)
    sweep(pts,r,[8,6,5][level],fit)
    stats.primary++
    twigs(pts,a,j)
  }
  twigs(path.slice(Math.floor(steps*.72)),.3,7)
  for(let i=0;i<joints.length;i+=4){
    const [id,u,v,w]=joints.slice(i,i+4)
    wood.uv[2*id]+=w*(u-wood.uv[2*id])
    wood.uv[2*id+1]+=w*(v-wood.uv[2*id+1])
  }
  const bark=new T.BufferGeometry()
  ring(bark,'position',wood.pos);ring(bark,'normal',wood.nor)
  ring(bark,'color',wood.tint);ring(bark,'uv',wood.uv,2)
  bark.setIndex(idx)
  return {bark,leaf:leaves.geometry(),stats}
}

// Noise in branch coordinates stays attached as the wind displaces the
// canopy. Blend away the finest features before they become subpixel.
const grain=`
  float treeHash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.101,.137,.107));
    a+=dot(a,a.yzx+31.91);
    return fract((a.x+a.y)*a.z);
  }
  float treeNoise(vec2 p){
    vec2 cell=floor(p),v=fract(p);
    v=v*v*(3.-2.*v);
    return mix(mix(treeHash(cell),treeHash(cell+vec2(1,0)),v.x),
      mix(treeHash(cell+vec2(0,1)),treeHash(cell+1.),v.x),v.y);
  }
`
function canopyMaterial(bark){
  const mat=new T.MeshStandardMaterial({
    vertexColors:true,roughness:bark?.9:.61,side:bark?T.FrontSide:T.DoubleSide,alphaToCoverage:true
  })
  mat.userData[bark?'anchored':'shoot']=true
  mat.customProgramCacheKey=()=>bark?'summer-bark7':'summer-leaf7'
  mat.onBeforeCompile=shader=>{
    const v='varying vec3 vBotany;\n'
    shader.vertexShader=v+(bark?'':'attribute vec3 venation;\n')+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvBotany='+(bark?'vec3(uv,0.)':'venation')+';')
    shader.fragmentShader=v+grain+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(length(vViewPosition)<1.6) discard;
    `).replace('#include <opaque_fragment>',`
      #include <opaque_fragment>
      gl_FragColor.a*=smoothstep(1.6,2.05,length(vViewPosition));
    `)
    if(bark){
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 grainUV=vBotany.xy;
        float a=grainUV.x*6.2831853,y=grainUV.y;
        vec2 p=vec2(a*5.+.29*sin(7.*a+y)+.58*sin(3.*a-y*2.),y*2.6);
        float ridge=treeNoise(p),split=treeNoise(p*vec2(3.6,2.1)+ridge);
        float flakes=treeNoise(p*vec2(5.,21.));
        float roughBark=.49*ridge+.32*split+.19*flakes;
        float moss=treeNoise(vec2(cos(a)*4.+y,sin(a)*4.-y*.72));
        float close=1.-smoothstep(.012,.18,length(fwidth(grainUV)));
        diffuseColor.rgb*=1.19+close*(1.49*(roughBark-.5)-.42*smoothstep(.63,.84,split));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.159,.165,.107),.61*smoothstep(.66,.82,moss+.15*(flakes-.5)));
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 ridgeSlope=vec2(dFdx(roughBark),dFdy(roughBark));
        normal=normalize(normal+close*vec3(ridgeSlope,.0)*.72);
      `)
    }else{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float x=abs(vBotany.x),y=vBotany.y;
        float micro=1.-smoothstep(.024,.37,length(fwidth(vBotany.xy)));
        float tissue=step(.0,vBotany.z);
        float vein=1.-smoothstep(.017,.09,x);
        float rib=abs(fract((y-.21*x-.06*x*x)*6.8+vBotany.z)-.5);
        float sideVein=(1.-smoothstep(.009,.067,rib))*(1.-x);
        float freckles=treeNoise(vBotany.xy*vec2(7.,21.)+vBotany.z*19.);
        float patina=treeNoise(vBotany.xy*vec2(2.,4.)+vBotany.z*45.);
        float pale=vein*.32+sideVein*.23+.21*smoothstep(.89,1.,x);
        diffuseColor.rgb*=1.+tissue*micro*(pale+.27*(freckles-.5)+.37*(patina-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.091,.029),tissue*micro*.49*smoothstep(.79,.98,freckles+.11*x));
      `).replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          vec3 sunDir=directionalLights[0].direction;
          float through=max(0.,dot(-normal,sunDir));
          float rim=pow(max(0.,dot(-normalize(vViewPosition),sunDir)),4.);
          reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.91,1.,.42)*tissue*through*(.19+.42*rim)*min(1.,directionalLights[0].color.g);
        #endif
      `)
    }
  }
  return mat
}

// Exactly two batches per occupied tier across the surrounding belt.
export function summerWoodland(add,sites){
  const bark=canopyMaterial(true),leaf=canopyMaterial(false)
  const batches=[0,1,2].map(level=>{
    const model=scaffold(level)
    return ['bark','leaf'].map(part=>{
      const g=model[part],mat=part==='bark'?bark:leaf
      const anchor=add(g,mat),m=new T.InstancedMesh(g,mat,sites.length)
      m.name='Kōhūhū '+level+' '+part
      m.userData.stats=model.stats
      anchor.parent.add(m);anchor.removeFromParent()
      m.castShadow=m.receiveShadow=true
      m.count=0
      return m
    })
  })
  const rand=random(349)
  const trees=sites.map(([x,y,z,w,h])=>{
    const obj=new T.Object3D()
    obj.position.set(x,y,z)
    obj.rotation.y=rand()*2*PI
    obj.scale.set(w,h,w*(.79+.3*rand()))
    obj.updateMatrix()
    return {matrix:obj.matrix,centre:V(x,y+h*.8,z),tone:new T.Color().setScalar(.82+.32*rand()),lod:-1}
  })
  function classify(camera){
    let changed=false
    for(const tree of trees){
      const d=tree.centre.distanceTo(camera.position)
      // Keep a thin hysteresis band so an orbit resting on the threshold
      // does not reassign every instance on alternating frames.
      const near=tree.lod===0?5.35:4.95
      const middle=tree.lod===2?12.5:13.25
      const next=d<near?0:d<middle?1:2
      if(tree.lod!==next){tree.lod=next;changed=true}
    }
    if(!changed)return
    for(const pair of batches)for(const m of pair)m.count=0
    for(const t of trees)for(const m of batches[t.lod]){
      m.setMatrixAt(m.count,t.matrix)
      m.setColorAt(m.count++,t.tone)
    }
    for(const pair of batches)for(const m of pair){
      m.visible=m.count>0
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
      m.computeBoundingSphere()
    }
  }
  return classify
}

// Keep a house-facing low orbit in front of the surrounding canopy, rather
// than changing all studios' OrbitControls. Camera moves along its own ray;
// no change to the selected target, field of view or outward-facing studies.
export function guardTerrace(camera,view,width,deck){
  if(!['Terrace','Grove'].includes(view))return
  const eye=camera.position
  if(eye.y>6)return
  const dir=camera.getWorldDirection(V())
  const aim=view==='Grove'?V(0,1.64,-.32):camera.aspect<1?
    V(-width*.318,1.23,deck*.48):V(-width*.323,1.11,deck*.52)
  // Don't hijack an intentional look away from the building after a pan.
  const range=aim.clone().sub(eye).dot(dir)
  if(range<=0||eye.clone().addScaledVector(dir,range).distanceTo(aim)>.85)return
  const limit=width*.5+.25
  let shift=0
  if(Math.abs(eye.x)>limit && Math.sign(eye.x)*dir.x<-.3)
    shift=(Math.sign(eye.x)*limit-eye.x)/dir.x
  if(eye.z>deck+10&&dir.z<-.3)
    shift=Math.max(shift,(deck+10-eye.z)/dir.z)
  if(shift>0&&shift<range-.45){
    const focus=eye.clone().addScaledVector(dir,range)
    eye.addScaledVector(dir,shift)
    // Clear the closed grill at the side of the deck as well as the fronds.
    eye.y=Math.max(eye.y,1.93)
    camera.lookAt(focus)
  }
}

// A light-independent contact field on the existing 94 m ground slab. The
// shadow atlas covers the house, not the outlying trees. Preserve the bump
// map; the studio disposes this clone and its own generated map after edits.
export function underTrees(base,sites,span){
  const n=512,data=new Uint8Array(n*n*4),rand=random(217)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const value=207+22*rand()+6*sin(i*.43+sin(j*.57))*cos(j*.25)
    const k=4*(j*n+i)
    data[k]=data[k+1]=data[k+2]=value;data[k+3]=255
  }
  for(const [x,,z,w] of sites){
    const cx=n*(.5+x/span)-.5,cy=n*(.5-z/span)-.5
    const size=w*n/span
    for(let j=Math.max(0,Math.floor(cy-size));j<=Math.min(n-1,cy+size);j++){
      for(let i=Math.max(0,Math.floor(cx-size));i<=Math.min(n-1,cx+size);i++){
        const r2=((i-cx)**2+(j-cy)**2)/(size*size),k=(j*n+i)*4
        const occlusion=1-.69*Math.exp(-45*r2)-.27*Math.exp(-5*r2)
        data[k]*=occlusion;data[k+1]*=occlusion;data[k+2]*=occlusion
      }
    }
  }
  const m=base.clone()
  m.map=new T.DataTexture(data,n,n)
  m.map.magFilter=T.LinearFilter
  m.map.minFilter=T.LinearMipmapLinearFilter
  m.map.generateMipmaps=true
  m.map.needsUpdate=true
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vSoil;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvSoil=position.xz;')
    shader.fragmentShader='varying vec2 vSoil;\n'+grain+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float pocket=treeNoise(vSoil*.96)+.53*treeNoise(vSoil*5.1);
      float grit=treeNoise(vSoil*67.);
      float nearby=1.-smoothstep(.016,.093,length(fwidth(vSoil)));
      diffuseColor.rgb*=mix(vec3(.58,.49,.38),vec3(1.04,1.15,.83),smoothstep(.23,1.23,pocket));
      diffuseColor.rgb*=1.+.81*nearby*(grit-.5);
    `)
  }
  m.customProgramCacheKey=()=>'summer-soil7'
  m.userData.ownsMap=true
  return m
}

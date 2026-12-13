// Kiwi Summer only. A kōhūhū study: slender rising stems, spreading scaffold,
// small twig-borne sprays. Not a botanical scan. See vendor/procthreetree/.
import * as T from 'three'
import {junction,fitJunction} from './vendor/procthreetree/junction.js'
import {strips,foliageMaterial} from '../../../shared/garden/woodland.mjs'
import {random} from '../../../shared/garden/random.mjs'
const V=(...a)=>new T.Vector3(...a)
const {sin,cos,PI}=Math
const radial=(a,r,y)=>V(r*cos(a),y,r*sin(a))
const ring=(g,name,a,n=3)=>g.setAttribute(name,new T.Float32BufferAttribute(a,n))

// All tiers share trunk, fork positions and spray origins. Tapered sweeps,
// never independent cylinders at the elbows. ProcThreeTree expects UV seams
// and a trunk-first buffer; its collar roots sit just inside the parent.
export function scaffold(level){
  const wood={pos:[],nor:[],tint:[],uv:[]},idx=[],joints=[]
  const leaves=strips(),stats={collars:0,secondary:0,primary:0}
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
  function sprays(start,end,slot){
    const rand=random(slot*2197+533)
    const color=new T.Color([0x8fba5f,0xb9cc80,0x7c9a53,0x91aa64,0xc1ca83][slot%5])
    const count=[19,12,7][level]
    for(let i=0;i<count;i++){
      const t=.13+.87*((i*.6180339+rand()*.12)%1)
      const root=start.clone().lerp(end,t)
      const heading=i*2.4+slot,roll=rand()*1.9-.95
      const length=(.12+.15*rand())*[1,1.19,1.48][level]
      const slope=.56*rand()-.125,turn=.67*(rand()-.5)
      const tint=color.clone().multiplyScalar((.57+.55*t)*(.85+.35*rand()))
      leaves.ribbon((u,w)=>{
        const a=heading+turn*u,reach=length*u,across=w*cos(roll+.5*u)
        return [root.x+reach*cos(a)-across*sin(a),root.y+length*(slope*u+.31*sin(PI*u))+w*sin(roll+.5*u),
          root.z+reach*sin(a)+across*cos(a)]
      },level===0?3:2,length*.31,tint,i%2)
    }
  }
  function twigs(points,a,slot){
    const n=points.length-1
    for(let i=0;i<6;i++){
      const base=points[Math.round(n*(.46+i*.099))]
      const b=a+i*2.4+.3
      const end=base.clone().add(radial(b,.23+.095*cos(slot*3+i),.13+.145*sin(i*2.1+slot)))
      // Sampling this straight twig for every spray prevents detached cards.
      sweep([base,end],.0066,level===0?5:3)
      sprays(base,end,slot*6+i)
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

function barkMaterial(){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,emissive:0x17140f})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 grainUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngrainUV=uv;')
    shader.fragmentShader='varying vec2 grainUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float a=grainUV.x*6.2831853,y=grainUV.y;
      float f=sin(a*17.+sin(y*7.+sin(a*3.))*1.1+.68*sin(y*13.-a*7.));
      float close=1.-smoothstep(.03,.2,length(fwidth(grainUV)));
      float checks=sin(a*51.+f*4.+sin(y*21.))*sin(y*17.+sin(a*37.));
      diffuseColor.rgb*=1.+close*(.22*f+.19*checks-.19*smoothstep(.42,.91,f));
    `)
  }
  return mat
}

// Exactly two batches per occupied tier across the surrounding belt.
export function summerWoodland(add,sites){
  const bark=barkMaterial(),leaf=foliageMaterial(false)
  bark.userData.anchored=true
  leaf.userData.shoot=true
  // Ease only leaf fragments right at the lens, not whole trees. A close
  // inspection must still show the wood, whether or not its fork is tidy.
  const light=leaf.onBeforeCompile
  leaf.onBeforeCompile=function(shader,renderer){
    light.call(this,shader,renderer)
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
      diffuseColor.a*=smoothstep(.55,1.23,length(vViewPosition));
      #include <alphatest_fragment>
    `)
  }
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
      const next=d<5?0:d<13?1:2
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
  m.userData.ownsMap=true
  return m
}

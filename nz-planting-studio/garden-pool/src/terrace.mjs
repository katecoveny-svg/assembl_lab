import {dress,mill} from './craft.mjs?v=atelier4'
import * as T from 'three'
const V=(...args)=>new T.Vector3(...args)
const {sin,cos,PI}=Math

// Piped seams follow the same curved outline as the fabric panels.
export function upholstery(add,cloth,welt,x,y,z,w,h,d,tilt,plump){
  const g=new T.BoxGeometry(w,h,d,32,8,28)
  const r=Math.min(.048,h*.37)
  const extent=V(w*.5-r,h*.5-r,d*.5-r),low=extent.clone().negate()
  function shape(p){
    const inside=p.clone().clamp(low,extent)
    p.sub(inside).setLength(r).add(inside)
    const u=p.x*2/w,v=p.z*2/d
    const fold=.0021*sin(37*u+8*v)*v**8+.0018*cos(52*v-9*u)*u**8
    const crease=sin(44*v+6*u)*Math.exp(-(((Math.abs(u)-.84)/.11)**2))
    p.y+=Math.sign(p.y)*((1-u*u)*(1-v*v)*plump+fold+.0028*crease)
    return p
  }
  const attr=g.attributes.position
  for(let i=0;i<attr.count;i++){
    const v=shape(V().fromBufferAttribute(attr,i))
    attr.setXYZ(i,v.x,v.y,v.z)
  }
  g.computeVertexNormals()
  add(mill(g,cloth,x,y,z),cloth,x,y,z).rotation.x=tilt
  for(const side of [-1,1]){
    const path=[]
    for(let j=0;j<100;j++){
      const angle=2*PI*j/100
      const dx=cos(angle),dz=sin(angle)
      const l=Math.max(Math.abs(dx),Math.abs(dz))
      const p=shape(V(w/2*dx/l,side*(h/2-r*.62),d/2*dz/l))
      path.push(p.multiplyScalar(1.002))
    }
    add(new T.TubeGeometry(new T.CatmullRomCurve3(path,true),120,.0038,6,true),welt,x,y,z).rotation.x=tilt
  }
}

function canvasCloth(stripe){
  const m=new T.MeshStandardMaterial({roughness:.95,side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fibre;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfibre=position;')
    shader.fragmentShader='varying vec3 fibre;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 thread=vec2(fibre.x+fibre.y,fibre.z+fibre.y);
      vec2 weave=sin(thread*1380.);
      float detail=1.-smoothstep(.002,.008,length(fwidth(thread)));
      vec3 flax=vec3(.87,.81,.694);
      ${stripe?'flax=mix(flax,vec3(.192,.229,.167),smoothstep(-.12,.10,sin(fibre.x*58.+sin(fibre.z*8.)*.23)));':''}
      diffuseColor.rgb*=flax*(.98+detail*.16*weave.x*weave.y+.028*sin(thread.y*269.+sin(thread.x*41.))-.12*smoothstep(.78,1.,abs(fibre.x)*2.6));
    `)
  }
  m.customProgramCacheKey=()=>stripe?'striped':'linen'
  return dress(m,'linen')
}
export function terrace(s,{add,box,finish,layer}){
  const white=finish('#ebe7d8'),rim=finish('#b3a48d'),frame=finish('#a4774d',true)
  const steel=new T.MeshStandardMaterial({color:0x928573,roughness:.26,metalness:.87})
  const towelCloth=dress(new T.MeshStandardMaterial({color:0xd2c1a2,vertexColors:true,side:T.DoubleSide}),'linen')
  const linen=canvasCloth(false),stripe=canvasCloth(true)
  function rod(a,b,r,m){
    const p=a.clone().lerp(b,.5)
    const mesh=add(new T.CylinderGeometry(r,r,a.distanceTo(b),14),m,p.x,p.y,p.z)
    mesh.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())
  }
  function shade(x,z){
    const apex=V(x,2.79,z)
    rod(V(x,.1,z),apex,.027,steel)
    add(new T.CylinderGeometry(.32,.34,.08,56),white,x,.13,z)
    add(new T.CylinderGeometry(.05,.06,.24,32),rim,x,.25,z)
    const cloth=dress(new T.MeshStandardMaterial({color:0xf9f2de,side:T.DoubleSide,emissive:0x303335,roughness:.92}),'linen')
    for(const y of [.367,2.092,2.114,2.61])add(new T.CylinderGeometry(.039,.039,.019,18),steel,x,y,z)
    const end=a=>V(x+1.58*cos(a),2.31,z+1.58*sin(a))
    for(let j=0;j<8;j++){
      const p=end(PI*(j+.5)/4),q=end(PI*(j+1.5)/4)
      const xyz=[],idx=[]
      for(let u=0;u<=12;u++)for(let v=0;v<=14;v++){
        const a=u/12,t=v/14
        const point=apex.clone().lerp(p.clone().lerp(q,t),a)
        point.y+=.024*sin(PI*t)*a**4-.056*sin(PI*a)*(.5+.5*sin(PI*t))
        point.y+=.006*sin(PI*8*t)*a**3*sin(PI*t)
        point.lerp(apex,.035*sin(PI*t)*a**4)
        const n=xyz.length/3
        xyz.push(...point.toArray())
        if(u&&v)idx.push(n-16,n-1,n,n-16,n,n-15)
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.setIndex(idx);g.computeVertexNormals()
      const positions=g.attributes.position,uv=[]
      for(let k=0;k<positions.count;k++)uv.push(positions.getX(k)/.3,positions.getZ(k)/.3)
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      add(g,cloth,0,0,0)
      const peak=apex.clone().add(V(0,-.15,0))
      rod(peak,p,.011,rim)
      rod(V(x,2.09,z),peak.clone().lerp(p,.45),.009,steel)
      const hem=Array.from({length:15},(_,k)=>V().fromBufferAttribute(positions,180+k))
      add(new T.TubeGeometry(new T.CatmullRomCurve3(hem),16,.0055,6),rim,0,0,0)
      add(new T.SphereGeometry(.017,10,6),steel,p.x,p.y,p.z)
    }
    add(new T.CylinderGeometry(.055,.066,.055,24),white,x,2.8,z)
  }
  const z=-5+s.deck-1.08
  const count=s.house>=7?2:1
  if(s.deck>=2.5)for(let i=0;i<count;i++){
    const centre=(i-(count-1)/2)*3.55
    layer("shades")
    shade(centre,z+.42)
    layer()
    for(const x of [centre-.81,centre+.81]){
      for(const side of [-1,1]){
        const sx=x+side*.364
        box(sx,.335,z,.05,.056,1.88,frame)
        for(const dz of [-.83,.84]){
          box(sx,.21,z+dz,.045,.245,.048,frame)
          box(sx,.104,z+dz,.048,.029,.052,steel)
        }
        rod(V(sx-.033,.343,z-.276),V(sx+.033,.343,z-.276),.019,steel)
        rod(V(sx,.36,z-.28),V(sx,.81,z-.92),.021,white)
      }
      box(x,.35,z+.31,.754,.028,1.22,frame)
      box(x,.337,z+.927,.76,.047,.043,frame)
      upholstery(add,linen,rim,x,.427,z+.31,.76,.126,1.24,0,.017)
      upholstery(add,linen,rim,x,.645,z-.61,.76,.128,.78,.62,.022)
      upholstery(add,stripe,white,x,.855,z-.711,.56,.134,.27,.62,.045)
      if((i===0)===(x>centre))towel(add,towelCloth,rim,x+(i?.033:-.045),z,i?-1:1)
    }
    const profile=[0,.015,.08,.14,.19,.23,.29,.34,.355].map((y,i)=>new T.Vector2([.155,.17,.159,.116,.096,.105,.142,.18,.18][i],y))
    add(new T.LatheGeometry(profile,48),white,centre,.09,z-.36)
    add(new T.CylinderGeometry(.18,.18,.018,48),white,centre,.452,z-.36)
    const tea=finish('#454e44')
    add(new T.CylinderGeometry(.075,.052,.01,36),rim,centre,.466,z-.36)
    const vessel=[[.023,0],[.032,.003],[.044,.04],[.044,.066],[.04,.066],[.039,.015],[0,.013]]
    add(new T.LatheGeometry(vessel.map(a=>new T.Vector2(...a)),36),white,centre,.471,z-.36)
    add(new T.CylinderGeometry(.039,.039,.002,28),tea,centre,.523,z-.36)
    add(new T.TorusGeometry(.019,.0045,7,22),white,centre+.044,.508,z-.36)
  }
  box(-.55,.206,-4.74,s.house-1.25,.255,.48,white)
  box(-.55,.337,-4.74,s.house-1.29,.017,.44,finish('#414941'))
}

// A loose hand towel, curved through the front arris of the mattress.
// Sample the folds with shared edge paths so both stitched hems stay on it.
function towel(add,material,welt,x,z,flip){
  const verts=[],indices=[],uv=[],colors=[]
  const point=(u,v)=>{
    const run=v*.76,offset=(u-.5)*.39
    const roll=Math.min(Math.PI*.5,Math.max(0,(run-.448)/.059))
    const drop=Math.max(0,run-.448-.059*Math.PI*.5)
    const pleat=.011*sin(5*PI*u+.47*v)+.007*sin(16*PI*u-3*v)+.002*sin(29*PI*u-v)
    const sway=(.55+.44*v)*pleat
    const y=.523-.02*v-.059*(1-cos(roll))-drop+cos(roll)*sway
    const edge=z+.421+Math.min(run,.448)+.059*sin(roll)
    return V(x+offset+flip*.024*v,y,edge+sin(roll)*(.029+sway)+flip*offset*.034+.011*drop*sin(10*u))
  }
  for(let i=0;i<=42;i++)for(let j=0;j<=34;j++){
    const u=j/34,v=i/42,n=verts.length/3
    verts.push(...point(u,v).toArray())
    uv.push(u*2.02,v*3.79)
    const dye=[2,4,36,37,39].includes(i)?.42:.99
    colors.push(dye,dye+.015,dye+.042)
    if(i*j)indices.push(n-36,n-1,n-35,n-35,n-1,n)
  }
  const g=new T.BufferGeometry()
  for(const [name,data,n] of [['position',verts,3],['uv',uv,2],['color',colors,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,n))
  g.setIndex(indices);g.computeVertexNormals()
  add(g,material,0,0,0)
  for(const u of [0,1]){
    const path=Array.from({length:43},(_,j)=>point(u,j/42))
    add(new T.TubeGeometry(new T.CatmullRomCurve3(path),46,.0028,5),welt,0,0,0)
  }
}

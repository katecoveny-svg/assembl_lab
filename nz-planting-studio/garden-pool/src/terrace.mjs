import * as T from 'three'
const V=(...args)=>new T.Vector3(...args)
const {sin,cos,PI}=Math

// Piped seams follow the same curved outline as the fabric panels.
function upholstery(add,cloth,welt,x,y,z,w,h,d,tilt,plump){
  const g=new T.BoxGeometry(w,h,d,40,12,38)
  const r=Math.min(.048,h*.37)
  const extent=V(w*.5-r,h*.5-r,d*.5-r),low=extent.clone().negate()
  function shape(p){
    const inside=p.clone().clamp(low,extent)
    p.sub(inside).setLength(r).add(inside)
    const u=p.x*2/w,v=p.z*2/d
    const fold=.0021*sin(37*u+8*v)*v**8+.0018*cos(52*v-9*u)*u**8
    p.y+=Math.sign(p.y)*((1-u*u)*(1-v*v)*plump+fold)
    return p
  }
  const attr=g.attributes.position
  for(let i=0;i<attr.count;i++){
    const v=shape(V().fromBufferAttribute(attr,i))
    attr.setXYZ(i,v.x,v.y,v.z)
  }
  g.computeVertexNormals()
  add(g,cloth,x,y,z).rotation.x=tilt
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
      vec3 flax=vec3(.94,.93,.88);
      ${stripe?'flax=mix(flax,vec3(.92,.52,.064),smoothstep(-.08,.08,sin(fibre.x*45.)));':''}
      diffuseColor.rgb*=flax*(.98+detail*.16*weave.x*weave.y+.028*sin(thread.y*269.+sin(thread.x*41.))-.12*smoothstep(.78,1.,abs(fibre.x)*2.6));
    `)
  }
  m.customProgramCacheKey=()=>stripe?'striped':'linen'
  return m
}
export function terrace(s,{add,box,finish}){
  const white=finish('#fafaf7'),rim=finish('#c9d0ce'),steel=finish('#99aaa9')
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
    const cloth=new T.MeshStandardMaterial({color:0xfffef8,side:T.DoubleSide,emissive:0x444749,roughness:.92})
    const end=a=>V(x+1.58*cos(a),2.31,z+1.58*sin(a))
    for(let j=0;j<8;j++){
      const p=end(PI*(j+.5)/4),q=end(PI*(j+1.5)/4)
      const xyz=[],idx=[]
      for(let u=0;u<=12;u++)for(let v=0;v<=14;v++){
        const a=u/12,t=v/14
        const point=apex.clone().lerp(p.clone().lerp(q,t),a)
        point.y+=.012*sin(PI*t)*a**4-.051*sin(PI*a)*(.5+.5*sin(PI*t))
        const n=xyz.length/3
        xyz.push(...point.toArray())
        if(u&&v)idx.push(n-16,n-1,n,n-16,n,n-15)
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.setIndex(idx);g.computeVertexNormals()
      add(g,cloth,0,0,0)
      const peak=apex.clone().add(V(0,-.15,0))
      rod(peak,p,.011,rim)
      rod(V(x,2.09,z),peak.clone().lerp(p,.45),.009,steel)
      rod(p,q,.006,white)
    }
    add(new T.CylinderGeometry(.055,.066,.055,24),white,x,2.8,z)
  }
  const z=-5+s.deck-1.08
  const count=s.house>=7?2:1
  if(s.deck>=2.5)for(let i=0;i<count;i++){
    const centre=(i-(count-1)/2)*3.55
    shade(centre,z+.42)
    for(const x of [centre-.81,centre+.81]){
      for(const side of [-1,1]){
        const sx=x+side*.364
        box(sx,.335,z,.05,.056,1.88,white)
        for(const dz of [-.83,.84])box(sx,.21,z+dz,.045,.245,.048,white)
        rod(V(sx,.36,z-.28),V(sx,.81,z-.92),.021,white)
      }
      box(x,.35,z+.31,.754,.028,1.22,white)
      upholstery(add,linen,rim,x,.427,z+.31,.76,.126,1.24,0,.017)
      upholstery(add,linen,rim,x,.645,z-.61,.76,.128,.78,.62,.022)
      upholstery(add,stripe,white,x,.855,z-.711,.56,.134,.27,.62,.045)
    }
    const profile=[0,.015,.08,.14,.19,.23,.29,.34,.355].map((y,i)=>new T.Vector2([.155,.17,.159,.116,.096,.105,.142,.18,.18][i],y))
    add(new T.LatheGeometry(profile,48),white,centre,.09,z-.36)
    add(new T.CylinderGeometry(.18,.18,.018,48),white,centre,.452,z-.36)
  }
  box(-.55,.206,-4.74,s.house-1.25,.255,.48,white)
  box(-.55,.337,-4.74,s.house-1.29,.017,.44,finish('#414941'))
}

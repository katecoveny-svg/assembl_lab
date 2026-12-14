// Illustrative moored sloops give a scale to the anchorage from cabin level.
// One vertex-coloured mesh per boat, with no texture, shadow or light passes.
export function anchorage(T,add,harbour,sea){
  const hull=0xe8e4d8,navy=0x193343,rail=0xa3b3bc,timber=0x765a42
  const sites=harbour?[[38,-41,.76,-.69],[-40,34,.93,-.51],[-66,-27,1,-.61]]:
    [[31,37,.85,-.43],[-40,34,.93,-.51],[38,-41,.73,-.61]]
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const boats=sites.map(([x,z,size,angle],i)=>{
    const p=[],rgb=[],idx=[]
    const point=(xyz,tint)=>{
      p.push(...xyz)
      rgb.push(...new T.Color(tint).toArray())
    }
    function railTube(a,b,r,tint,r2=r){
      const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
      const u=new T.Vector3(Math.abs(v.y)>.85?1:0,Math.abs(v.y)>.85?0:1,0).cross(v).normalize()
      const w=v.clone().cross(u)
      const start=p.length/3
      for(let j=0;j<=6;j++){
        const t=j*Math.PI/3
        const normal=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w,Math.sin(t))
        point(new T.Vector3(...a).addScaledVector(normal,r).toArray(),tint)
        point(new T.Vector3(...b).addScaledVector(normal,r2).toArray(),tint)
        const k=start+2*j
        if(j)idx.push(k-2,k,k+1,k-2,k+1,k-1)
      }
    }
    const section=(t,side,y,b)=>{
      const h=.94+.29*(t-.29)**2+.12*t**5
      const half=1.67*(.63+.37*Math.sin(Math.PI*t))*(1-t**3.6)
      return [(t-.5)*10.25-.41*(1-y)*t,h*y,half*b*side]
    }
    function strip(n,sample,tint){
      const start=p.length/3
      for(let j=0;j<=n;j++){
        const k=start+2*j
        for(const d of [0,1])point(sample(j/n,d),tint)
        if(j)idx.push(k-2,k,k-1,k-1,k,k+1)
      }
    }
    for(const side of [-1,1]){
      strip(26,(t,d)=>section(t,side,d?.75:-.4,d?.98:.72),i===1?navy:hull)
      strip(26,(t,d)=>section(t,side,d?.85:.75,.98),i===1?hull:navy)
      strip(26,(t,d)=>section(t,side,d?1:.85,d?1:.98),hull)
      strip(26,(t,d)=>section(t,side,1,d),timber)
      strip(12,(t,d)=>[-3.8+6.35*t-d*.38,.97+.66*d-.16*t,side*(.96-.13*d)*(.89+.1*Math.sin(t*Math.PI))],hull)
      strip(12,(t,d)=>[-3.63+5.91*t,.995+.46*d-.11*t,side*(.97-.071*d)*(.89+.1*Math.sin(t*Math.PI))],navy)
      for(let j=0;j<8;j++){
        const a=section(j/8,side,1,1)
        railTube(a,[a[0],a[1]+.39,a[2]],.022,rail)
        const b=section((j+1)/8,side,1,1)
        railTube([a[0],a[1]+.39,a[2]],[b[0],b[1]+.39,b[2]],.012,rail)
      }
      railTube([.38,1.05,1.44*side],[.71,6.79,1.06*side],.017,rail)
      railTube([.71,6.79,1.06*side],[.67,13.31,0],.017,rail)
    }
    strip(15,(t,d)=>[-4.18+6.35*t,1.63-.16*t,(d?1:-1)*.83*(.89+.1*Math.sin(t*Math.PI))],hull)
    strip(1,(t,d)=>section(0,t*2-1,d?1:-.3,d?1:.72),hull)
    railTube([.91,.94,0],[.67,13.45,0],.093,rail,.047)
    railTube([.71,6.79,-1.06],[.71,6.79,1.06],.039,rail)
    railTube([-4.18,2.42,0],[.86,2.55,0],.09,rail)
    railTube([-4.18,2.58,0],[.86,2.72,0],.153,i===2?0x674336:navy,.25)
    railTube([-4.18,2.58,0],[.67,13.27,0],.012,rail)
    railTube([5.12,1.15,0],[.67,13.27,0],.036,hull)
    railTube([-5.03,1.07,0],[.67,13.27,0],.017,rail)
    railTube([5.12,1.15,0],[6.9,-.32,0],.018,timber)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(idx);g.computeVertexNormals()
    const mesh=add(g,mat,x,0,z)
    mesh.scale.setScalar(size)
    mesh.rotation.y=angle
    mesh.receiveShadow=mesh.castShadow=false
    return mesh
  })
  const strength=sea==='Calm'?.24:sea==='Chop'?1:.55
  return time=>boats.forEach((mesh,i)=>{
    mesh.position.y=strength*.085*Math.sin(time*1.29+2.82*i)
    mesh.rotation.x=strength*.024*Math.sin(time*.81+2.31*i)
    mesh.rotation.z=strength*.011*Math.sin(time*1.12+i)
  })
}

// The yacht under the moon. It arrives as plain geometry (boat.js) and is finished here with node materials.
import * as T from 'three/webgpu'
import {evening} from './sky.js'
import {vec2,vec3,float,uniform,positionWorld,normalWorld,cameraPosition,normalize,max,dot,pow,mix,smoothstep,texture,uv,reflect,cos,sin} from 'three/tsl'

export function moored(scene,sky,{parts,finishes},low){
 const air=evening(),root=new T.Group(),paint=[],used=[air],hide=uniform(-1e4),turn=uniform(0),at=uniform(new T.Vector3()),below=uniform(0)
 const maps=new Map(),map=p=>{
  if(!p)return null
  if(!maps.has(p)){
   const t=p.data?new T.DataTexture(p.data.data,p.data.width,p.data.height):new T.Texture(p.image)
   t.wrapS=p.wrap[0];t.wrapT=p.wrap[1];t.repeat.fromArray(p.repeat);t.offset.fromArray(p.offset);t.rotation=p.rotation;t.flipY=p.flip;t.colorSpace=p.srgb?T.SRGBColorSpace:T.NoColorSpace
   t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;maps.set(p,t);used.push(t)
  }
  return maps.get(p)
 }
 // Built from the stern forward, and dry below the waterline when the sea is looking at it.
 const p=positionWorld,along=p.x.sub(at.x).mul(cos(turn)).sub(p.z.sub(at.z).mul(sin(turn)))
 const mask=along.lessThan(hide).and(p.y.greaterThan(.01).or(below.lessThan(.5)))
 const v=normalize(cameraPosition.sub(p)),facing=max(dot(normalWorld,v),0)
 const edge=smoothstep(.55,0,hide.sub(along))
 const materials=finishes.map(f=>{
  const C=f.kind==='physical'?T.MeshPhysicalNodeMaterial:f.kind==='basic'?T.MeshBasicNodeMaterial:T.MeshStandardNodeMaterial
  const m=new C({color:new T.Color().fromArray(f.color),transparent:f.transparent,opacity:f.opacity,side:f.side,depthWrite:f.depthWrite,vertexColors:f.vertexColors,blending:f.blending,alphaTest:f.alphaTest||0})
  if(f.map)m.map=map(f.map)
  if(f.kind!=='basic'){
   m.envMap=air;m.envMapIntensity=f.kind==='physical'?1.55:1.15
   m.roughness=f.roughness;m.metalness=f.metalness;if(f.emissive){m.emissive.fromArray(f.emissive);m.emissiveIntensity=f.emissiveIntensity}
   if(f.bump){m.bumpMap=map(f.bump);m.bumpScale=f.bumpScale}
   if(f.normal)m.normalMap=map(f.normal)
   if(f.kind==='physical'){m.clearcoat=Math.max(f.clearcoat||0,.9);m.clearcoatRoughness=.045;m.roughness=Math.min(m.roughness,.34)}
   if(f.transparent){m.roughness=.05;m.metalness=0;m.opacityNode=mix(float(.44),float(.94),pow(float(1).sub(facing),3))}
   // The edge being built is still bright with dust.
   m.emissiveNode=(f.emissive?vec3(...f.emissive).mul(f.emissiveIntensity??1):vec3(0)).add(vec3(.35,.75,1.2).mul(edge).mul(1.6))
   if(f.hull){
    // Light off the waves, moving over the lower topsides.
    const q=p.xz.add(p.y.mul(.6)),n1=texture(sky.noise,q.mul(.085).add(vec2(sky.clock.mul(.012),sky.clock.mul(-.008)))).g,n2=texture(sky.noise,q.mul(.13).sub(vec2(sky.clock.mul(.010),sky.clock.mul(.013)))).b
    const ripple=pow(float(1).sub(n1.sub(n2).abs().mul(3.2)).clamp(0,1),7).mul(smoothstep(1.7,.15,p.y))
    m.emissiveNode=m.emissiveNode.add(vec3(.10,.20,.34).mul(ripple).mul(.85));paint.push(m)
   }
  }else if(!f.transparent)m.colorNode=vec3(...f.color).mul(1.7)
  m.maskNode=mask;m.fog=false;used.push(m);return m
 })
 for(const q of parts){
  const g=new T.BufferGeometry();for(const[k,a]of Object.entries(q.attributes))g.setAttribute(k,new T.BufferAttribute(a.array,a.size,a.normalized))
  if(q.index)g.setIndex(new T.BufferAttribute(q.index,1));if(q.groups)for(const x of q.groups)g.addGroup(x.start,x.count,x.materialIndex)
  const m=q.groups?q.finish.map(i=>materials[i]):materials[q.finish[0]],o=q.count?new T.InstancedMesh(g,m,q.count):new T.Mesh(g,m)
  if(q.count){o.instanceMatrix.array.set(q.instances.subarray(0,q.count*16));if(q.tints)o.instanceColor=new T.InstancedBufferAttribute(q.tints,3)}
  o.matrixAutoUpdate=false;o.matrix.fromArray(q.matrix);o.renderOrder=q.order;o.castShadow=q.cast&&!low;o.receiveShadow=q.receive&&!low;root.add(o);used.push(g)
 }
 // Lamps on: the saloon should read from across the water.
 for(const[x,power]of[[-3.1,30],[-.9,36],[1.5,26]]){const lamp=new T.PointLight(0xffc88c,power,5.2,1.7);lamp.position.set(x,2.82,0);root.add(lamp)}
 // Moonlight over your shoulder, with real shadows under the roof and the rails.
 const lamp=new T.DirectionalLight(0xc6d8ff,1.25),spot=new T.Object3D();lamp.target=spot
 if(!low){lamp.castShadow=true;lamp.shadow.mapSize.set(2048,2048);Object.assign(lamp.shadow.camera,{left:-13,right:13,top:9,bottom:-9,near:1,far:50});lamp.shadow.normalBias=.02;lamp.shadow.bias=-.0002;lamp.shadow.radius=3}
 scene.add(lamp,spot);lamp.visible=false
 root.visible=false;scene.add(root)
 return {lamp,spot,root,paint,hide,turn,at,below,
  colour(hex){for(const m of paint)m.color.setHex(hex)},
  dispose(){scene.remove(root,lamp,spot);lamp.dispose();for(const x of used)x.dispose()}}
}

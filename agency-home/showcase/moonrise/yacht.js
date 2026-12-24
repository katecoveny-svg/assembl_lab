// The yacht under the moon. It arrives as plain geometry (boat.js) and is finished here with node materials.
import * as T from 'three/webgpu'
import {evening} from './sky.js'
import {vec2,vec3,float,uniform,positionWorld,normalWorld,cameraPosition,normalize,max,dot,pow,mix,smoothstep,texture,uv,reflect,cos,sin,lights} from 'three/tsl'

export function moored(scene,sky,{parts,finishes,fitted},low,dusk=false){
 const air=sky.around?sky.around():evening(),root=new T.Group(),paint=[],cloth=[],used=[air],hide=uniform(-1e4),turn=uniform(0),at=uniform(new T.Vector3()),below=uniform(0)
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
 // Lamps on: the saloon should read from across the water. In the evening they belong to her alone, so nothing else in the
 // scene is rebuilt when she comes into view.
 const lamps=(fitted?[[-2.66,2.88,0,3.4,3.84],[.91,2.91,0,2.7,3.84],[-1.42,2.54,0,.5,1.4]]:[[-3.1,2.82,0,30,5.2],[-.9,2.82,0,36,5.2],[1.5,2.82,0,26,5.2]]).map(([x,y,z,power,reach])=>{
  const l=new T.PointLight(fitted?0xffd3a0:0xffc88c,power,reach,fitted?2:1.7);l.position.set(x,y,z);if(dusk)l.layers.set(1);root.add(l);return l})
 const own=dusk?lights(lamps):null
 const materials=finishes.map(f=>{
  const C=f.kind==='physical'?T.MeshPhysicalNodeMaterial:f.kind==='basic'?T.MeshBasicNodeMaterial:T.MeshStandardNodeMaterial
  const m=new C({color:new T.Color().fromArray(f.color),transparent:f.transparent,opacity:f.opacity,side:f.side,depthWrite:f.depthWrite,vertexColors:f.vertexColors,blending:f.blending,alphaTest:f.alphaTest||0})
  if(f.map)m.map=map(f.map)
  if(f.cloth)cloth.push(m)
  if(f.kind!=='basic'){
   m.envMap=air;m.envMapIntensity=sky.around?(f.hull?1.22:1):f.kind==='physical'?1.55:1.15
   m.roughness=f.roughness;m.metalness=f.metalness;if(f.emissive){m.emissive.fromArray(f.emissive);m.emissiveIntensity=f.emissiveIntensity}
   if(f.bump){m.bumpMap=map(f.bump);m.bumpScale=f.bumpScale}
   if(f.normal)m.normalMap=map(f.normal)
   if(f.kind==='physical'){m.clearcoat=Math.max(f.clearcoat||0,.9);m.clearcoatRoughness=.045;m.roughness=Math.min(m.roughness,.34)}
   if(f.transparent){m.roughness=.05;m.metalness=0;m.opacityNode=mix(float(.44),float(.94),pow(float(1).sub(facing),3))}
   // The edge being built is still bright with dust.
   m.emissiveNode=(f.emissive?vec3(...f.emissive).mul(f.emissiveIntensity??1):vec3(0)).add(vec3(...(sky.seam||[.35,.75,1.2])).mul(edge).mul(sky.seam?1:1.6))
   if(f.hull)paint.push(m)
   if(own)m.lightsNode=own
  }else if(!f.transparent)m.colorNode=f.map&&fitted?texture(map(f.map)).rgb.mul(.62):vec3(...f.color).mul(1.7)
  // Under her roof there is less sky to light things by.
  if(fitted&&f.kind!=='basic'){const q=root.worldToLocal?p.sub(at):p,ax=q.x.mul(cos(turn)).sub(q.z.mul(sin(turn))),az=q.x.mul(sin(turn)).add(q.z.mul(cos(turn))),in_=smoothstep(-6.2,-3.4,ax).mul(smoothstep(3.1,2.2,ax)).mul(smoothstep(2.25,1.85,az.abs())).mul(smoothstep(1.5,1.8,p.y)).mul(smoothstep(3.42,3.30,p.y));m.aoNode=mix(float(1),float(.16),in_)}
  m.maskNode=mask;m.fog=false;used.push(m);return m
 })
 for(const q of parts){
  const g=new T.BufferGeometry();for(const[k,a]of Object.entries(q.attributes))g.setAttribute(k,new T.BufferAttribute(a.array,a.size,a.normalized))
  if(q.index)g.setIndex(new T.BufferAttribute(q.index,1));if(q.groups)for(const x of q.groups)g.addGroup(x.start,x.count,x.materialIndex)
  const m=q.groups?q.finish.map(i=>materials[i]):materials[q.finish[0]],o=q.count?new T.InstancedMesh(g,m,q.count):new T.Mesh(g,m)
  if(q.count){o.instanceMatrix.array.set(q.instances.subarray(0,q.count*16));if(q.tints)o.instanceColor=new T.InstancedBufferAttribute(q.tints,3)}
  o.matrixAutoUpdate=false;o.matrix.fromArray(q.matrix);o.renderOrder=q.order;o.castShadow=q.cast&&!low;o.receiveShadow=q.receive&&!low;root.add(o);used.push(g)
 }
 // Moonlight over your shoulder, with real shadows under the roof and the rails. The evening sky lights her without it.
 const lamp=dusk?null:new T.DirectionalLight(0xc6d8ff,1.25),spot=new T.Object3D();if(lamp)lamp.target=spot
 if(lamp&&!low){lamp.castShadow=true;lamp.shadow.mapSize.set(2048,2048);Object.assign(lamp.shadow.camera,{left:-13,right:13,top:9,bottom:-9,near:1,far:50});lamp.shadow.normalBias=.02;lamp.shadow.bias=-.0002;lamp.shadow.radius=3}
 if(lamp){scene.add(lamp,spot);lamp.visible=false}
 root.visible=false;scene.add(root)
 return {lamp,spot,root,paint,hide,turn,at,below,
  colour(hex){for(const m of paint)m.color.setHex(hex)},
  // New covers, changed over about half a second.
  covers:null,dress(hex){this.covers=new T.Color(hex)},settle(dt){if(this.covers)for(const m of cloth)m.color.lerp(this.covers,1-Math.exp(-dt*7))},
  dispose(){scene.remove(root);if(lamp){scene.remove(lamp,spot);lamp.dispose()}for(const x of used)x.dispose()}}
}

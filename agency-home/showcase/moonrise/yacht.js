// The yacht. She arrives as plain geometry (boat.js) and is finished here with node materials, in the evening's own light.
import * as T from 'three/webgpu'
import {vec2,vec3,float,uniform,positionWorld,normalWorld,cameraPosition,normalize,max,dot,abs,pow,mix,smoothstep,texture,uv,reflect,cos,sin,lights} from 'three/tsl'

export async function moored(scene,sky,{parts,finishes,fitted,hollow},pause=()=>{},brush=false){
 const air=sky.around(),root=new T.Group(),paint=[],cloth=[],used=[air],hide=uniform(-1e4),way=uniform(new T.Vector2(1,0)),band=uniform(.55),turn=uniform(0),at=uniform(new T.Vector3()),below=uniform(0),aboard=uniform(0)
 const maps=new Map(),map=p=>{
  if(!p)return null
  if(!maps.has(p)){
   const t=p.data?new T.DataTexture(p.data.data,p.data.width,p.data.height):new T.Texture(p.image)
   t.wrapS=p.wrap[0];t.wrapT=p.wrap[1];t.repeat.fromArray(p.repeat);t.offset.fromArray(p.offset);t.rotation=p.rotation;t.flipY=p.flip;t.colorSpace=p.srgb?T.SRGBColorSpace:T.NoColorSpace
   t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;maps.set(p,t);used.push(t)
  }
  return maps.get(p)
 }
 // Built along a direction the trip chooses (way: along her deck, and up), and dry below the waterline when the sea is looking at it.
 const p=positionWorld,built=p.x.sub(at.x).mul(cos(turn)).sub(p.z.sub(at.z).mul(sin(turn))).mul(way.x).add(p.y.mul(way.y))
 const mask=built.lessThan(hide).and(p.y.greaterThan(.01).or(below.lessThan(.5)))
 const v=normalize(cameraPosition.sub(p)),facing=max(dot(normalWorld,v),0)
 const edge=smoothstep(band,0,hide.sub(built))
 // Lamps on: the saloon should read from across the water. They belong to her alone, so nothing else in the scene is rebuilt when
 // she comes into view.
 // With a saloon of her own (saloon.js) only the glow through the open doors is left to do.
 const lamps=(hollow?[[-5.1,2.1,.3,.8,3.0]]:fitted?[[-2.66,2.88,0,3.4,3.84],[.91,2.91,0,2.7,3.84],[-1.42,2.54,0,.5,1.4]]:[[-3.1,2.82,0,30,5.2],[-.9,2.82,0,36,5.2],[1.5,2.82,0,26,5.2]]).map(([x,y,z,power,reach])=>{
  const l=new T.PointLight(fitted?0xffd3a0:0xffc88c,power,reach,fitted?2:1.7);l.position.set(x,y,z);l.layers.set(1);root.add(l);return l}),own=lights(lamps)
 // A new colour runs along her from where she was touched, wet at its edge (brush). ship: a place in her own measure, x forward, z to starboard.
 const q0=p.sub(at),ship=vec3(q0.x.mul(cos(turn)).sub(q0.z.mul(sin(turn))),p.y,q0.x.mul(sin(turn)).add(q0.z.mul(cos(turn)))),was=uniform(new T.Color()),now=uniform(new T.Color()),front=uniform(99),tap=uniform(new T.Vector3()),run=ship.sub(tap).length()
 const materials=finishes.map(f=>{
  const C=f.kind==='physical'?T.MeshPhysicalNodeMaterial:f.kind==='basic'?T.MeshBasicNodeMaterial:T.MeshStandardNodeMaterial
  const m=new C({color:new T.Color().fromArray(f.color),transparent:f.transparent,opacity:f.opacity,side:f.side,depthWrite:f.depthWrite,vertexColors:f.vertexColors,blending:f.blending,alphaTest:f.alphaTest||0})
  if(f.map)m.map=map(f.map)
  if(f.cloth)cloth.push(m)
  if(f.kind!=='basic'){
   m.envMap=air;m.envMapIntensity=f.hull?1.22:1
   m.roughness=f.roughness;m.metalness=f.metalness;if(f.emissive){m.emissive.fromArray(f.emissive);m.emissiveIntensity=f.emissiveIntensity}
   if(f.bump){m.bumpMap=map(f.bump);m.bumpScale=f.bumpScale}
   if(f.normal)m.normalMap=map(f.normal)
   if(f.kind==='physical'){m.clearcoat=Math.max(f.clearcoat||0,.9);m.clearcoatRoughness=.045;m.roughness=Math.min(m.roughness,.34)}
   if(f.transparent){m.roughness=.05;m.metalness=0;m.opacityNode=mix(mix(float(.44),float(.94),pow(float(1).sub(facing),3)),pow(float(1).sub(abs(dot(normalWorld,v))),4).mul(.42).add(.035),aboard)}
   // The edge being built is still bright with dust.
   m.emissiveNode=(f.emissive?vec3(...f.emissive).mul(f.emissiveIntensity??1):vec3(0)).add(vec3(...sky.seam).mul(edge))
   if(f.hull)paint.push(m)
   if(f.hull&&brush){m.colorNode=mix(now,was,smoothstep(front.sub(.5),front,run));m.emissiveNode=m.emissiveNode.add(mix(now,vec3(1),.55).mul(pow(max(float(1).sub(abs(run.sub(front)).mul(2.4)),0),2)).mul(.55))}
   m.lightsNode=own
  }else if(!f.transparent)m.colorNode=f.map&&fitted?texture(map(f.map)).rgb.mul(.62):vec3(...f.color).mul(1.7)
  // Under her roof there is less sky to light things by.
  if(fitted&&f.kind!=='basic'){const q=root.worldToLocal?p.sub(at):p,ax=q.x.mul(cos(turn)).sub(q.z.mul(sin(turn))),az=q.x.mul(sin(turn)).add(q.z.mul(cos(turn))),in_=smoothstep(-6.2,-3.4,ax).mul(smoothstep(3.1,2.2,ax)).mul(smoothstep(2.25,1.85,az.abs())).mul(smoothstep(1.5,1.8,p.y)).mul(smoothstep(3.42,3.30,p.y));m.aoNode=mix(float(1),float(.16),in_)}
  // The cockpit sits under the roof, and sees less of the sky.
  if(hollow&&f.kind!=='basic'&&!f.transparent){const q=p.sub(at),ax=q.x.mul(cos(turn)).sub(q.z.mul(sin(turn))),az=q.x.mul(sin(turn)).add(q.z.mul(cos(turn)));m.aoNode=mix(float(1),float(.34),smoothstep(-7.6,-5.4,ax).mul(smoothstep(2.6,1.6,ax)).mul(smoothstep(2.35,1.95,az.abs())).mul(smoothstep(3.44,3.34,p.y)))}
  // Black window frames show their inner side now, and that faces a dim room.
  if(hollow&&!f.transparent&&f.kind!=='basic'&&Math.max(...f.color)<.03&&f.metalness<.1){m.envMapIntensity=.32;m.roughness=Math.max(.4,m.roughness)}
  m.maskNode=mask;m.fog=false;used.push(m);return m
 })
 for(const q of parts){
  await pause()
  const g=new T.BufferGeometry();for(const[k,a]of Object.entries(q.attributes))g.setAttribute(k,new T.BufferAttribute(a.array,a.size,a.normalized))
  if(q.index)g.setIndex(new T.BufferAttribute(q.index,1));if(q.groups)for(const x of q.groups)g.addGroup(x.start,x.count,x.materialIndex)
  const m=q.groups?q.finish.map(i=>materials[i]):materials[q.finish[0]],o=q.count?new T.InstancedMesh(g,m,q.count):new T.Mesh(g,m)
  if(q.count){o.instanceMatrix.array.set(q.instances.subarray(0,q.count*16));if(q.tints)o.instanceColor=new T.InstancedBufferAttribute(q.tints,3)}
  o.matrixAutoUpdate=false;o.matrix.fromArray(q.matrix);o.renderOrder=q.order;root.add(o);used.push(g)
 }
 root.visible=false;scene.add(root)
 return {root,air,paint,hide,way,band,turn,at,below,aboard,
  colour(hex){for(const m of paint)m.color.setHex(hex);was.value.setHex(hex);now.value.setHex(hex);front.value=99},
  sweep(hex,x,y,z){was.value.copy(now.value);now.value.setHex(hex);tap.value.set(x,y,z);front.value=0},get wet(){return front.value<26},painted:paint,
  // New covers, changed over about half a second.
  lamps:lamps.map(l=>[l,l.intensity]),covers:null,dress(hex){this.covers=new T.Color(hex)},settle(dt){if(front.value<26)front.value+=dt*(5+front.value*1.5);if(this.covers)for(const m of cloth)m.color.lerp(this.covers,1-Math.exp(-dt*7))},
  dispose(){scene.remove(root);for(const x of used)x.dispose()}}
}

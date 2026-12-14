// Strict static GLB profile for a local review. Keep the original bytes and
// node names in the open tab. No network resolution, scene uploads or caches.
export const glbLimit=24*1024*1024
const natural=(n,limit=glbLimit)=>Number.isSafeInteger(n)&&n>=0&&n<=limit
const fail=message=>{throw new Error(message)}
const invalid='Use a valid GLB 2.0 with embedded geometry and images.'
const compact='Export a smaller static model with fewer objects and triangles.'
function bounded(value,maximum){
  if(!Array.isArray(value)||value.length>maximum)fail(compact)
  return value
}
function pixels(bytes,mime){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(mime==='image/png'&&bytes.length>=24&&view.getUint32(0)===0x89504e47&&view.getUint32(12)===0x49484452)
    return [view.getUint32(16),view.getUint32(20)]
  if(mime==='image/jpeg'&&bytes.length>=12&&view.getUint16(0)===0xffd8){
    let i=2
    while(i+9<bytes.length&&bytes[i]===255){
      const marker=bytes[i+1],length=view.getUint16(i+2)
      if([192,193,194].includes(marker))return [view.getUint16(i+7),view.getUint16(i+5)]
      if(length<2||marker===218)break
      i+=length+2
    }
  }
  fail('Use embedded PNG or JPEG textures only.')
}
export function preflight(bytes){
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<32||bytes.byteLength>glbLimit)fail('Choose a self-contained GLB up to 24 MiB.')
  const view=new DataView(bytes),u=i=>view.getUint32(i,true)
  if(u(0)!==0x46546c67||u(4)!==2||u(8)!==bytes.byteLength||u(16)!==0x4e4f534a)fail(invalid)
  const jsonLength=u(12),start=28+jsonLength
  if(!jsonLength||jsonLength>2883584||start>=bytes.byteLength||u(start-4)!==0x004e4942||
      start+u(start-8)!==bytes.byteLength)fail(invalid)
  let obj
  try{obj=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes,20,jsonLength)))}catch{fail(invalid)}
  if(obj?.asset?.version!=='2.0'||obj.buffers?.length!==1||!natural(obj.buffers[0].byteLength,u(start-8)))fail(invalid)
  const check=[obj]
  while(check.length){
    const node=check.pop()
    if(!node||typeof node!=='object')continue
    for(const [k,v] of Object.entries(node)){
      if(['uri','url','__proto__','prototype','constructor'].includes(k.toLowerCase()))fail('External references are not opened. Embed all assets in a single GLB.')
      if(typeof v==='number'&&!Number.isFinite(v))fail(invalid)
      if(typeof v==='object')check.push(v)
    }
  }
  const ext=bounded(obj.extensionsUsed??[],60)
  if(ext.some(n=>/compression|meshopt|draco|basisu|webp|instancing/i.test(n))||obj.skins?.length||obj.animations?.length)
    fail('Use uncompressed, static meshes and optional perspective cameras.')
  const scenes=bounded(obj.scenes,6),nodes=bounded(obj.nodes,5000),meshes=bounded(obj.meshes,2400)
  const buffers=bounded(obj.bufferViews,16000),access=bounded(obj.accessors,16000)
  bounded(obj.materials??[],256);bounded(obj.textures??[],48);bounded(obj.cameras??[],80)
  for(const b of buffers){
    if(b.buffer!==0||!natural(b.byteLength)||!natural(b.byteOffset??0)||b.byteLength+(b.byteOffset??0)>obj.buffers[0].byteLength||
       b.byteStride!==undefined&&(!natural(b.byteStride,252)||b.byteStride<4||b.byteStride%4))fail(invalid)
  }
  const components={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},shape={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
  for(const a of access){
    const buf=buffers[a.bufferView]
    const size=components[a.componentType]*shape[a.type]
    if(!natural(a.count,1350000)||a.sparse||!size||!buf||!natural(a.byteOffset??0)||
       (a.byteOffset??0)+(a.count-1)*(buf.byteStride??size)+size>buf.byteLength)fail(invalid)
  }
  let pixelCount=0
  for(const img of bounded(obj.images??[],32)){
    const b=buffers[img.bufferView]
    if(!b)fail(invalid)
    const [w,h]=pixels(new Uint8Array(bytes,start+(b.byteOffset??0),b.byteLength),img.mimeType)
    pixelCount+=w*h
    if(!w||!h||w>4096||h>4096||pixelCount>20*1024*1024)fail('Use images up to 4096 px and under 20 megapixels combined.')
  }
  const counts=meshes.map(mesh=>bounded(mesh.primitives,128).reduce((total,p)=>{
    const attr=p.attributes?.POSITION
    if(!access[attr]||access[attr].type!=='VEC3'||p.targets||p.mode!=null&&p.mode!==4)fail('Export plain triangulated surfaces.')
    const count=access[p.indices??attr]?.count
    if(!count||count%3)fail(invalid)
    return total+count/3
  },0))
  let geometry=0,draws=0
  for(const node of nodes){
    if(node.mesh!=null){
      if(!natural(node.mesh,counts.length-1))fail(invalid)
      geometry+=counts[node.mesh];draws+=meshes[node.mesh].primitives.length
    }
  }
  if(!geometry||geometry>450000||draws>3600)fail(compact)
  for(const scene of scenes){
    const seen=new Set()
    const visit=(n,depth)=>{
      if(seen.has(n)||!natural(n,nodes.length-1)||depth>96)fail(invalid)
      seen.add(n)
      for(const c of bounded(nodes[n].children??[],5000))visit(c,depth+1)
    }
    for(const n of bounded(scene.nodes,5000))visit(n,0)
  }
  return {triangles:geometry,draws,materials:obj.materials?.length??0,pixels:pixelCount}
}

export function localCell(value){
  const v=String(value).replace(/[\n\r\t]/g,' ').trim()
  return /^[=+@\-]/.test(v)?"'"+v:v
}

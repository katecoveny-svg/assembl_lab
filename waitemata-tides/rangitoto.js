// Rangitoto and Motutapu, in metres from a fixed viewing point off
// Auckland's eastern bays. See media/SOURCES.md for source and limits.
// A missing survey never falls back to a look-alike cone.
export const viewpoint=Object.freeze({lat:-36.8441,lon:174.8312})
export function terrainData(buffer) {
  const bytes=new DataView(buffer)
  if(bytes.byteLength<12||bytes.getUint32(0,false)!==0x52475431)throw Error('Bad terrain header')
  const count=bytes.getUint32(4,true),faces=bytes.getUint32(8,true)
  if(count!==18266||faces!==34898||buffer.byteLength!==12+6*(count+faces))throw Error('Incomplete terrain')
  const points=new Float32Array(count*3),indices=new Uint16Array(faces*3)
  for(let i=0;i<count;i++){
    const p=12+6*i
    const x=bytes.getInt16(p,true),north=bytes.getInt16(p+2,true),h=bytes.getInt16(p+4,true)*.1
    if(x< -512||x>9712||north<3696||north>12896||h<0||h>260)throw Error('Bad land sample')
    points[3*i]=x
    // Account for curvature in this tangent plane. The 1.85 m offset
    // aligns the illustrated mean surface. It is not a datum conversion.
    points[3*i+1]=h-(x*x+north*north)/12742000+1.85
    points[3*i+2]=-north
  }
  for(let i=0;i<indices.length;i++){
    indices[i]=bytes.getUint16(12+count*6+i*2,true)
    if(indices[i]>=count)throw Error('Bad terrain index')
  }
  return {points,indices}
}
export async function islands(T,signal){
  const r=await fetch(new URL('./data/rangitoto.bin',import.meta.url),{signal})
  if(!r.ok)throw Error('Island terrain unavailable')
  const {points,indices}=terrainData(await r.arrayBuffer())
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(points,3))
  g.setIndex(new T.BufferAttribute(indices,1))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

// The coast lens pans from a fixed location. Render the measured mesh
// once into a cylindrical strip with east/north slopes and distance.
// The sun and reflected rays sample that same geometry at any hour.
export function projectIslands(T,renderer,geometry,small){
  const width=small?2048:3072,height=small?124:184
  const strip=new T.WebGLRenderTarget(width,height,{depthBuffer:true})
  const scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 surface;
      void main(){
        float d=length(position.xz);
        float b=atan(position.x,-position.z);
        float rel=(position.y-3.85)/d;
        surface=vec3(normal.xz*.5+.5,d/16000.);
        gl_Position=vec4((b+.08)*(2./1.08)-1.,rel*40.-1.,d/8000.-1.,1.);
      }`,
    fragmentShader:`
      varying vec3 surface;
      void main(){gl_FragColor=vec4(surface,1.);}`
  })
  const mesh=new T.Mesh(geometry,mat)
  mesh.frustumCulled=false
  scene.add(mesh)
  const bg=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  const prev=renderer.getRenderTarget()
  try{
    renderer.setClearColor(0x000000,0)
    renderer.setRenderTarget(strip)
    renderer.render(scene,eye)
  }finally{
    renderer.setRenderTarget(prev)
    renderer.setClearColor(bg,alpha)
    mat.dispose()
    geometry.dispose()
  }
  return strip
}

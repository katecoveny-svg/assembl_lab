// Deterministic, local source fields. All distances in this scene are metres.
// No network requests, reflection pass, clock or canvas readback during render.
import * as T from 'three'

export const level=-4.9
export const tau=2*Math.PI
export function seeded(seed){
  return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
}
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const mix=(a,b,x)=>a+(b-a)*x
export function smooth(a,b,x){
  x=clamp((x-a)/(b-a));return x*x*(3-2*x)
}
export function pixels(bytes,w,h,tile=true){
  const texture=new T.DataTexture(bytes,w,h,T.RGBAFormat)
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  if(tile)texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.needsUpdate=true
  return texture
}
// Each component in the wave packet has an integer number of periods across
// the tile. Store derivatives of height, so filtering removes unresolved normal
// variation instead of generating isolated pixels far out on the water.
export function windField(){
  const seed=seeded(912056),size=256,bytes=new Uint8Array(size*size*4)
  const ring=new Float32Array(size)
  for(let i=0;i<size;i++)ring[i]=Math.sin(tau*i/size)
  const dx=new Float32Array(size*size),dz=new Float32Array(size*size)
  for(let q=0;q<29;q++){
    const a=(seed()+seed()-1)*1.28,k=3+seed()**1.7*21
    const x=Math.round(k*Math.sin(a)),z=Math.round(k*Math.cos(a))
    const shift=seed()*size|0
    for(let j=0,n=0;j<size;j++){
      let p=j*z+shift
      for(let i=0;i<size;i++,n++,p+=x){
        const slope=ring[p&255]/k
        dx[n]+=x*slope
        dz[n]+=z*slope
      }
    }
  }
  for(let i=0;i<size*size;i++){
    bytes[4*i]=clamp(127.5+dx[i]*19,0,255)
    bytes[4*i+1]=clamp(127.5+dz[i]*13,0,255)
    bytes[4*i+2]=seed()*256
    bytes[4*i+3]=seed()*256
  }
  const field=pixels(bytes,size,size)
  field.anisotropy=1
  return field
}
// Small append-only mesh builder. In particular, a whole intertidal band or a
// field of blade sections can share a program, one upload and one draw.
export class Surface {
  points=[]
  rgb=[]
  uv=[]
  indices=[]
  vertex(x,y,z,r,g,b,u=0,v=0){
    this.points.push(x,y,z)
    this.rgb.push(r,g,b)
    this.uv.push(u,v)
    return this.points.length/3-1
  }
  panel(a,b,c,d){this.indices.push(a,b,c,a,c,d)}
  build(root,name,material,order){
    const geom=new T.BufferGeometry()
    for(const [k,v,size] of [['position',this.points,3],['color',this.rgb,3],['uv',this.uv,2]])
      geom.setAttribute(k,new T.Float32BufferAttribute(v,size))
    if(order==='bank'){
      // Scatter order is random. Pack the bank from west to east, so a
      // single contiguous draw can omit grasses behind the visitor.
      const bins=Array.from({length:38},()=>[])
      const id=this.indices,pos=this.points
      for(let i=0;i<id.length;i+=3){
        const x=pos[id[i]*3]
        bins[clamp(Math.floor(x+19),0,37)].push(id[i],id[i+1],id[i+2])
      }
      let offset=0
      for(const bin of bins)for(const n of bin)id[offset++]=n
    }
    geom.setIndex(this.indices)
    geom.computeVertexNormals()
    const o=mesh(root,name,geom,material)
    if(order)trim(o)
    return o
  }
}
// The long bands run in bearing order around the house. Reject complete
// spans using their real geometry bounds, including the width of leaves.
// This also handles tiled exports, portrait lenses and a full turn outside.
// Changes are scoped to this draw only, leaving the full model exportable.
function trim(o){
  const geometry=o.geometry,ids=geometry.index.array
  const p=geometry.getAttribute('position'),spans=[],v=new T.Vector3()
  const limit=144*3
  for(let i=0;i<ids.length;i+=limit){
    const box=new T.Box3(),end=Math.min(i+limit,ids.length)
    for(let j=i;j<end;j++)box.expandByPoint(v.fromBufferAttribute(p,ids[j]))
    spans.push({box:box.expandByScalar(.08),start:i,end})
  }
  const clip=new T.Matrix4(),volume=new T.Frustum()
  o.onBeforeRender=(renderer,scene,camera)=>{
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(o.matrixWorld)
    volume.setFromProjectionMatrix(clip)
    let first=0,end=0
    for(let i=0;i<spans.length;i++){
      if(!volume.intersectsBox(spans[i].box))continue
      first=spans[i].start
      for(let j=spans.length-1;j>=i;j--)if(volume.intersectsBox(spans[j].box)){
        end=spans[j].end;break
      }
      break
    }
    geometry.setDrawRange(first,end-first)
  }
  o.onAfterRender=()=>geometry.setDrawRange(0,Infinity)
}
export function mesh(root,name,geometry,material){
  const o=new T.Mesh(geometry,material)
  o.name=name
  root.add(o)
  return o
}

const shared=/* glsl */`
  uniform vec3 zenith,haze,sun,glint,sea,shade,day,ambient;
  uniform float moment;
  uniform sampler2D field;
  varying vec3 w,N,tint;
  varying vec2 st;
  const float level=-4.90;
`
const illumination=/* glsl */`
  vec2 noiseAt(vec2 p){return texture2D(field,(p+.5)/256.).ba;}
  float mottled(vec2 p){
    vec2 a=noiseAt(p),b=noiseAt(p*3.3+41.);
    return dot(a,vec2(.47,.22))+dot(b,vec2(.18,.13));
  }
  vec3 air(vec3 c){
    // A stronger, cooler scattering component in the last ridge. Preserve true
    // black in nearby branches and the full luminance range at the waterline.
    float d=length(w-cameraPosition);
    float elevation=max(0.,w.y-level);
    float heightFade=exp(-.018*elevation);
    float veil=1.-exp(-(.00048*d+.00000268*d*d)*(.77+.54*heightFade));
    float forward=pow(max(0.,dot(sun,normalize(w-cameraPosition))),6.);
    vec3 marine=mix(shade*vec3(.67,.82,.97),shade,heightFade);
    vec3 light=mix(marine,haze*.85,(.15+.17*heightFade)*forward);
    return mix(c,light,veil);
  }
`
export function surface(uniforms,body,vertex='',opts={}){
  return new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,vertexColors:true,
    vertexShader:shared+`
      void main(){
        w=(modelMatrix*vec4(position,1.)).xyz;
        N=mat3(modelMatrix)*normal;
        tint=color;
        st=uv;
        ${vertex}
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:shared+illumination+body+`
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    ...opts
  })
}

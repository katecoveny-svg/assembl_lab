// Geometry in metres above the water. The same ridge heights are sampled by
// the reflection shader. No imagery, centre-camera painting or fixed horizon.
import * as T from 'three'
const wave=(x,k)=>.50*Math.sin(x*k)+.24*Math.cos(2.8*k*x+4)+.126*Math.cos(8.1*k*x-1)+.049*Math.sin(24.2*k*x+3)+.026*Math.cos(49*x*k)
function random(){
  let seed=719
  return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
}
const ranges=[
  [301,142,181,27,2],
  [244,113,281,13.6,3],
  [181,123,71,19.6,7],
  [133,4,37,9.3,2],
  [109,114,48,13,8],
  [75,-7,25.6,8.9,5]
]
const scale=768
function profile(b,h,k,a){
  const edge=Math.max(0,1-a*a)**.75
  const shore=.83+.11*Math.cos(7*a+k)+.17*wave(a,13)+.075*wave(a,28)
  return h*edge*shore+.17*wave(a*b,1.6)
}
export function headlands(root,uniforms,material){
  const bytes=new Uint8Array(scale*ranges.length)
  const heights=new T.DataTexture(bytes,scale,ranges.length,T.RedFormat)
  heights.minFilter=heights.magFilter=T.LinearFilter
  const rand=random(),tops=[],ink=[],index=[]
  let base=0
  for(const [row,[z,x0,b,h,k]] of ranges.entries()){
    const verts=[],indices=[]
    for(let i=0;i<scale;i++){
      const a=2*i/(scale-1)-1,x=x0+b*a
      const peak=profile(b,h,k,a)
      bytes[row*scale+i]=Math.round(Math.min(1,Math.max(0,peak/32))*255)
      for(let j=0;j<=7;j++){
        const r=j/7
        const y=-5.24+r*peak+.12*r*wave(x,1.8)
        const v=z+b*(.025*wave(a,14)-.19*(1-r))+.47*wave(r+a,4)
        verts.push(x,y,v)
        if(i&&j){const v=i*8+j;indices.push(v-9,v-8,v,v-9,v,v-1)}
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setIndex(indices)
    const hill=new T.Mesh(g,material(uniforms,forest))
    root.add(hill)
    if(row<2)continue
    // Batches of irregular crowns interrupt the skyline. Local shade across
    // each lobe and a dark understorey keep the canopy out of the water.
    const count=row<4?224:360
    for(let n=0;n<count;n++){
      const a=2*rand()-1,x=x0+b*a,r=n<count*.42?1:.06+.94*rand()
      const peak=profile(b,h,k,a)
      const y=-5.2+peak*r
      if(y<-4.1)continue
      const v=z+b*(.025*wave(a,14)-.19*(1-r))-.22
      const radius=(.32+rand()**2*1.12)*(row===5?.71:1.26)
      const height=radius*(.61+.61*rand())
      const turn=rand()*8,shade=.65+.66*rand()
      for(let j=0;j<3;j++)for(let l=0;l<7;l++){
        const t=turn+l*.897598
        const sz=radius*[.74,1,.56][j]*(.87+.24*rand())
        tops.push(x+Math.sin(t)*sz,y+height*[-.42,.36,.81][j],v+Math.cos(t)*sz)
        ink.push(shade*(.29+.35*j+.17*rand()+.17*Math.sin(t)),shade,r)
        const p=base+7*j+l,q=base+7*j+(l+1)%7
        if(j>0)index.push(p,q,p-7,p-7,q,q-7)
        if(j===2&&l>0&&l<6)index.push(p,q,base+14)
      }
      base+=21
    }
  }
  const grove=new T.BufferGeometry()
  grove.setAttribute('position',new T.Float32BufferAttribute(tops,3))
  grove.setAttribute('color',new T.Float32BufferAttribute(ink,3))
  grove.setIndex(index)
  const crowns=material(uniforms,shrub)
  crowns.vertexColors=true
  crowns.vertexShader='varying vec3 crown;\n'+crowns.vertexShader.replace('void main(){','void main(){ crown=color;')
  root.add(new T.Mesh(grove,crowns))
  heights.needsUpdate=true
  return heights
}
const forest=/* glsl */`
  uniform vec3 leaf;
  void main(){
    vec2 p=w.xy*vec2(.38,.73)+w.z*.047;
    float ridge=fbm(p*.11+1.3*fbm(p*.4));
    float crown=fbm(p*2.+fbm(p*1.16));
    float detail=fbm(p*7.);
    float mist=.028+.42*smoothstep(67.,315.,w.z);
    float foliage=.07+.46*ridge+.59*crown+.31*detail;
    vec3 c=leaf*foliage*mix(.67,1.04,smoothstep(-4.7,-1.,w.y));
    c+=vec3(.04,.037,.016)*smoothstep(.62,.91,crown)*detail;
    float bank=smoothstep(-4.93,-4.79,w.y)-smoothstep(-4.68,-4.19,w.y+detail*.19);
    c=mix(c,vec3(.105,.088,.066)*(.36+.82*ridge)*(.23+.96*haze.b),bank);
    c=mix(c,haze,mist);
`
const shrub=/* glsl */`
  uniform vec3 leaf;
  varying vec3 crown;
  void main(){
    vec2 p=w.xy*vec2(.38,.73)+w.z*.047;
    float rumple=fbm(p*3.91);
    float mist=.028+.42*smoothstep(67.,315.,w.z);
    vec3 c=leaf*(.12+crown.x*(.36+rumple))*
        mix(vec3(.71,.9,.81),vec3(1.28,1.09,.78),crown.y-.44);
    c=mix(c,haze,mist);
`
// Y of the reflected ray where it meets each ridge. The rough water
// perturbs the ray, so the reflected shoreline breaks up at real wave scale.
export const reflection=/* glsl */`
uniform sampler2D ridgeMap;
uniform vec3 leaf;
float rangeAt(vec3 p,vec3 dir,float z,float x0,float b,float row){
  float t=(z-p.z)/max(.025,dir.z);
  float u=(p.x+t*dir.x-x0)/(b*2.)+.5;
  float y=texture2D(ridgeMap,vec2(clamp(u,.001,.999),(row+.5)/6.)).r*32.;
  float inside=step(0.,u)*step(u,1.)*step(0.,t)*step(.1,dir.z);
  return inside*smoothstep(-.35,.35,y-.34-t*dir.y);
}
float shelter(vec3 p,vec3 dir){
  float a=rangeAt(p,dir,301.,142.,181.,0.)*.35;
  a=max(a,rangeAt(p,dir,244.,113.,281.,1.)*.55);
  a=max(a,rangeAt(p,dir,181.,123.,71.,2.)*.76);
  a=max(a,rangeAt(p,dir,133.,4.,37.,3.)*.84);
  a=max(a,rangeAt(p,dir,109.,114.,48.,4.)*.95);
  return max(a,rangeAt(p,dir,75.,-7.,25.6,5.));
}
`

import * as T from 'three'

const {sin,cos,PI}=Math
const smooth=(lo,hi,x)=>T.MathUtils.smoothstep(x,lo,hi)

// A single continuous site beyond the level garden. Sweep once around the
// pavilion, including behind the profile camera. Coordinates are metres.
export function summerSite(add){
  const segments=256,rings=68
  const points=[],colour=[],indices=[]
  const near=new T.Color(0x494d31),leaf=new T.Color(0x374931)
  const sage=new T.Color(0x7b8052),blue=new T.Color(0x4c6668)
  const paint=new T.Color()
  for(let j=0;j<=rings;j++){
    const f=j/rings,r=13+84*f**1.34
    for(let i=0;i<segments;i++){
      const a=2*PI*i/segments
      const x=r*cos(a),z=r*sin(a),square=Math.max(Math.abs(x),Math.abs(z))
      const bank=smooth(18.4,28.1,square)
      const ridge=.46+.27*sin(a*4.0+r*.088)+.21*cos(a*7.0-r*.059)+.09*sin(14*a)
      const crown=.57*sin(x*.79+z*.42)+.41*sin(x*1.31-z*1.17)+.23*sin(31*a+r*2.29)+.22*cos(107*a+r)
      const folds=1.65*sin(x*.126+z*.17)+1.27*cos(.254*z-.079*x)+.47*sin(x*.51-z*.47)
      const rise=2.25+smooth(22,60,r)*(3.8+7.2*ridge)+.7*folds+.47*crown
      points.push(x,-.43+bank*Math.max(.67,rise),z)
      paint.copy(leaf).lerp(sage,smooth(-1.8,2.5,crown*1.2+folds*.53))
        .lerp(blue,smooth(31,89,r)*.7).lerp(near,1-bank)
      colour.push(paint.r,paint.g,paint.b)
      if(j){
        const u=(j-1)*segments+i,v=(j-1)*segments+((i+1)%segments)
        indices.push(u,v,u+segments,v,v+segments,u+segments)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colour,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const land=add(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1}))
  land.castShadow=false
  return land
}

// Small relief study cast in warm plaster. Side-light reveals the cut
// contours in the surface. Neither the frame nor the mat needs a texture fetch.
export function sleepSuite(s,{box,add,room,oak}){
  if(s.width<12.5||s.length<5)return
  const wall=-s.width/2+.092,bed=-s.width*.365
  const plaster=new T.MeshStandardMaterial({color:0xbfae95,roughness:.98})
  const recess=new T.MeshStandardMaterial({color:0x463932,roughness:.83})
  box(wall,s.height/2,-1.99,.052,s.height,3.87,plaster)
  box(wall+.035,.063,-2.002,.018,.125,3.856,oak)
  box(wall+.032,s.height-.151,-2.002,.018,.034,3.852,recess)
  const y=1.604,z=-2.15
  box(wall+.055,y,z,.058,1.214,1.628,oak)
  box(wall+.086,y,z,.012,1.169,1.587,recess)
  const relief=new T.PlaneGeometry(1.55,1.135,110,76)
  const {position,uv}=relief.attributes,colours=[]
  const clay=[0xeddfc6,0xc3b398,0x88785d,0x626a5d,0x354d4c].map(c=>new T.Color(c))
  for(let i=0;i<position.count;i++){
    const x=uv.getX(i),v=uv.getY(i)
    const h0=.56+.08*cos(5*x)+.075*sin(12*x)+.028*sin(26*x)
    const h1=.445+.12*cos(6*x-1.25)+.028*sin(17*x)
    const h2=.30+.045*sin(6*x+1.7)+.08*x
    const h3=.11+.07*sin(4.3*x+2.9)+.14*x
    const layer=Number(v<h0)+Number(v<h1)+Number(v<h2)+Number(v<h3)
    const sun=(x-.691)**2+((v-.727)*.732)**2<.0051
    const c=sun?clay[2]:clay[layer]
    const weave=.962+.028*sin(i*2.6)+.01*sin(19*x+11*v)
    colours.push(c.r*weave,c.g*weave,c.b*weave)
    position.setZ(i,.0048*layer+.0015*sin(x*292)*sin(224*v)+(sun ? .005 : 0))
  }
  relief.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  relief.computeVertexNormals()
  add(relief,new T.MeshStandardMaterial({vertexColors:true,roughness:.93}),wall+.094,y,z).rotation.y=PI/2
  // A bound wool rug extends beyond the foot and both sides of the bed.
  const width=Math.min(3.03,.27*s.width-.32)
  box(bed,.008,-2.22,width,.014,2.48,room.bone)
  for(const i of [-1,1]){
    box(bed+i*(width*.5-.064),.0157,-2.22,.014,.002,2.38,room.olive)
    box(bed,.0157,-2.22+i*1.184,width-.12,.002,.013,room.olive)
    box(bed,.0158,-2.22+i*1.144,width-.12,.002,.005,room.olive)
  }
  room.shade(bed,.017,-2.57,3.05,3.55,.86)
  const lumbar=room.olive.clone()
  lumbar.color.set(0xa76945)
  room.pillow(bed,.793,-3.056,.738,.294,.223,lumbar,.45,-.025)
}

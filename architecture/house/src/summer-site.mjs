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

// Screen print on rag paper. Contours are vector paths and the grain
// is baked once in print space. No separate network request.
let print
function headlands(){
  if(print)return print
  const canvas=document.createElement('canvas')
  canvas.width=1280;canvas.height=936
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  ctx.fillStyle='#f2e7ce'
  ctx.fillRect(0,0,w,h)
  ctx.fillStyle='#bd663f'
  ctx.beginPath();ctx.arc(w*.691,h*.248,86,0,2*PI);ctx.fill()
  const palettes=['#d6bb94','#aaa184','#697d70','#364f4f','#1c3539']
  const profile=[
    [370,315,437,501,456,377,435,539,483],
    [410,477,509,465,486,547,581,558,525],
    [610,564,553,629,636,657,640,565,526],
    [631,674,701,699,733,724,695,610,595],
    [748,803,827,841,799,775,724,683,708]
  ]
  let seed=1693
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  profile.forEach((levels,j)=>{
    ctx.beginPath();ctx.moveTo(0,h)
    for(let i=0;i<=w;i++){
      const t=i/w*8,k=Math.min(7,Math.floor(t)),a=smooth(0,1,t-k)
      const wave=sin(i*.042+j)*3.3+sin(i*.081-j)*1.8+1.4*(random()-.5)
      ctx.lineTo(i,levels[k]*(1-a)+levels[k+1]*a+wave)
    }
    ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=palettes[j];ctx.fill()
  })
  ctx.fillStyle='rgba(236,213,171,.42)'
  for(let i=0;i<88;i++){
    const x=850+(random()-.5)*340
    ctx.fillRect(x,676+random()*60,6+random()*38,1.5)
  }
  const image=ctx.getImageData(0,0,w,h)
  for(let i=0;i<image.data.length;i+=4){
    const grain=14*(random()-.5)
    for(let k=0;k<3;k++)image.data[i+k]+=grain
  }
  ctx.putImageData(image,0,0)
  print=new T.CanvasTexture(canvas)
  print.colorSpace=T.SRGBColorSpace
  print.anisotropy=8
  return print
}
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
  box(wall+.093,y,z,.005,1.132,1.552,new T.MeshStandardMaterial({color:0xf1e9d8,roughness:.91}))
  add(new T.PlaneGeometry(1.39,1.016),new T.MeshStandardMaterial({map:headlands(),roughness:.96}),wall+.098,y,z).rotation.y=PI/2
  // A bound wool rug extends beyond the foot and both sides of the bed.
  const width=Math.min(3.03,.27*s.width-.32)
  const wool=room.bone.clone()
  wool.color.setHex(0xc1b299)
  wool.map=wool.bumpMap
  const rug=box(bed,.008,-2.22,width,.014,2.48,wool)
  const uv=rug.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*5.5,uv.getY(i)*4.5)
  for(const i of [-1,1]){
    box(bed+i*(width*.5-.064),.0157,-2.22,.014,.002,2.38,room.olive)
    box(bed,.0157,-2.22+i*1.184,width-.12,.002,.013,room.olive)
    box(bed,.0158,-2.22+i*1.144,width-.12,.002,.005,room.olive)
  }
  room.shade(bed,.017,-2.57,3.05,3.55,.86)
}

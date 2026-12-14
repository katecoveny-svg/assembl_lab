import * as T from 'three'
import {eased} from './tailoring.mjs'
import {random} from '../../../shared/garden/random.mjs'

const {PI,abs,sin,cos}=Math
const surfaces=new Map()

// Unique, non-tiling surface studies. Generate once per session in sRGB.
function study(id,n,m,sample){
  if(surfaces.has(id))return surfaces.get(id)
  const rgb=new Uint8ClampedArray(n*m*4),rng=random(314)
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const k=(j*n+i)*4
    const [r,g,b]=sample(i/n,j/m,rng()-.5)
    rgb[k]=r;rgb[k+1]=g;rgb[k+2]=b;rgb[k+3]=255
  }
  const map=new T.DataTexture(new Uint8Array(rgb.buffer),n,m)
  map.colorSpace=T.SRGBColorSpace
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
  surfaces.set(id,map)
  return map
}

function estuary(){
  // A floating canvas. Three folded headlands recede into a salt haze.
  const map=study('sound',768,448,(x,y,g)=>{
    const cut=.004*g+.0016*sin(318*x)+.003*sin(126*x+1.4*sin(x*64))
    let c=[223,205,178]
    const key=8*sin(37*y+.94*sin(x*7))+4*cos(281*y+x*7)
    let q=g*26+key+22*y-10
    if((x-.33)**2+((y-.733)*.58)**2<.034**2)c=[253,237,188]
    if(y<.55+.05*sin(x*7)+.04*sin(x*14)+cut+.04*cos(27*x))c=[153,156,138]
    if(y<.48+.056*sin(6*x-1)+.037*sin(17*x)-.042*cos(9*x)+cut)c=[87,107,101]
    if(y<.412){
      c=[117,139,134]
      q+=13*sin(y*432+sin(x*24))+82*Math.exp(-((x-.33)**2)*100)*sin(y*167)**2
    }
    if(y<.385-.95*x+.021*sin(24*x)+cut||y<.34-1.55*(1-x)+.043*sin(12*x)+cut)c=[45,63,53]
    const bank=.102+.124*x+.052*sin(x*6.6)
    if(y<bank+cut)c=[183,144,91]
    if(y<bank-.083+.028*sin(16*x)+cut)c=[54,68,52]
    return c.map(v=>v+q)
  })
  return new T.MeshStandardMaterial({map,roughness:.98,color:0xddd5c9})
}

function handloom(){
  const map=study('loom',1024,768,(x,y,g)=>{
    const u=x+.00085*sin(78*y+11*x),v=y+.0009*sin(69*x)
    const z=Math.min(u,1-u,v*.8,(1-v)*.8)
    const trace=abs(sin(PI*(4*u+1.2*v+.13*sin(PI*v*3))))
    const cut=abs(cos(v*17+2*u))
    const f=trace<.056||cut<.062
    let c=f?[126,103,75]:[174,153,122]
    if(z<.06)c=[145,126,96]
    if(z<.019||abs(z-.046)<.005||abs(z-.062)<.003)c=[77,62,44]
    if(z<.008||abs(z-.024)<.002)c=[202,182,147]
    const q=44*g+sin(u*PI*668)*13+cos(v*PI*510+cos(u*PI*332))*13+7*sin(x*22+y*34)
    return c.map(i=>i+q)
  })
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0015,roughness:.99})
}

export function bay(s,{add,box,rod,line,pad,pillow,shade,turn,cuttings,local,finish,cloth,part,veneer,stone,metal}){
  const half=s.width/2,h=s.height-.16,d=s.length
  const rand=random(813)
  const wood=veneer.clone()
  wood.color.multiplyScalar(.47)
  const dark=finish('#29251f'),clay=finish('#895239'),paper=finish('#cec2a7'),flint=finish('#444c43')
  const panel=(x,y,z,w,b,l,m,r=.005)=>eased(add,x,y,z,w,b,l,m,r,rand())
  const spill=s.lights[2]*1.7+(s.cove??0)*.88
  const ember=new T.MeshStandardMaterial({color:0xd5b181,emissive:0xffbe72,emissiveIntensity:spill})
  const sx=half*.695,tx=sx-1.39,sz=-2.78,tz=-2.36
  // Wool pile and the individual knots along the two selvages.
  const rw=4.06,rd=3.36
  const textile=handloom()
  part?.('rug',textile)
  shade(tx,0,sz+.16,rw*1.65,rd*1.77,.57)
  const warp=add(new T.PlaneGeometry(rw,rd),textile,tx,.015,sz+.16)
  warp.rotation.x=-PI/2
  panel(tx,.007,sz+.16,rw,.014,rd,finish('#69533a'),.006)
  const ends=[]
  for(const side of [-1,1])for(let i=1;i<540;i++){
    const z=sz+.16+rd*(i/540-.5),x=tx+side*rw/2
    ends.push(x,.011,z,x+side*(.038+.031*rand()),.002,z+rand()*.014-.007)
  }
  warp.parent.add(new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(ends,3)),new T.LineBasicMaterial({color:0x907859})))

  // Curved timber cradle with a suspended seat, handrail and a slung wool back.
  const wool=cloth(0x846149),back=cloth(0x98775a)
  part?.('chair',wool,back)
  local(tx-1.29,-3.56,1.01,()=>{
    shade(0,.016,0,1.64,1.41,.68)
    for(const side of [-1,1]){
      for(const k of [-1,1]){
        rod([.418*side,.017,.39*k],[.353*side,.374,.282*k],.026,wood)
        shade(.418*side,.016,.39*k,.183,.144,.43)
      }
      line([[side*.384,.307,.24],[side*.446,.512,.301],[side*.432,.604,.173],[side*.422,.623,-.18],[side*.334,.651,-.346]],.022,wood)
      rod([.356*side,.298,-.275],[.36*side,.639,-.318],.021,wood)
    }
    line([[-.344,.651,-.346],[-.206,.679,-.404],[0,.687,-.417],[.21,.678,-.41],[.344,.651,-.346]],.023,wood)
    panel(0,.264,0,.82,.073,.71,wood,.034)
    pad(0,.363,.034,.829,.159,.749,wool)
    pillow(0,.587,-.245,.78,.535,.229,back,.248,.025)
    pillow(.036,.493,-.074,.527,.227,.171,cloth(0x534633),.28,-.046)
  })

  // Lower nesting table. Its lip passes below the main stone top and the
  // asymmetric ceramic bowl sits clear of the overlap.
  part?.('nest')
  const mx=tx-.681,mz=tz+.372
  const smoked=new T.MeshStandardMaterial({color:0x463425,roughness:.35,metalness:.21})
  shade(mx,.016,mz,1.055,1.08,.61)
  for(let j=0;j<3;j++){
    const a=2*PI*j/3+.29
    rod([mx+cos(a)*.272,.015,mz+sin(a)*.272],[mx+cos(a)*.18,.273,mz+sin(a)*.18],.0145,smoked)
  }
  turn(mx,.255,mz,[[0,0],[.286,0],[.324,.009],[.327,.027],[.32,.034],[.298,.026],[0,.026]],wood)
  const celadon=new T.MeshPhysicalMaterial({color:0x455e57,clearcoat:.42,roughness:.34})
  const bowl=turn(mx-.041,.282,mz+.024,[[.055,0],[.063,.004],[.084,.023],[.151,.058],[.157,.066],[.151,.067],[.129,.057],[.078,.028],[0,.014]],celadon)
  bowl.scale.z=.87
  shade(mx-.041,.282,mz+.024,.42,.33,.71)
  part?.()

  // Dark weatherboards belong outside. Limewash, recessed skirting and a
  // continuous ribbon of low joinery turn the inner cheek of the pavilion.
  const wall=half-.092, artZ=-2.9
  const plaster=new T.MeshStandardMaterial({color:0xa99a81,roughness:.97})
  box(wall,h/2+.01,-d/2,.056,h-.02,d-.12,plaster)
  box(wall-.033,.061,-d/2,.018,.119,d-.14,wood)
  const centre=wall-.294
  shade(centre,0,artZ,1.32,5.11,.73)
  panel(centre,.125,artZ,.33,.159,3.72,dark)
  panel(centre,.325,artZ,.426,.353,3.91,wood)
  panel(centre,.524,artZ,.465,.044,3.955,stone,.012)
  for(let j=-3;j<=3;j++){
    const z=artZ+j*.555
    panel(centre-.224,.318,z,.029,.33,.548,wood)
    panel(centre-.242,.466,z,.012,.012,.12,metal)
  }
  panel(wall-.061,1.59,artZ,.057,1.309,2.227,wood,.008)
  panel(wall-.096,1.59,artZ,.018,1.268,2.186,dark,.003)
  const oil=add(new T.PlaneGeometry(2.156,1.24),estuary(),wall-.109,1.59,artZ)
  oil.rotation.y=-PI/2
  for(const [offset,r,y] of [[-1.41,.151,.405],[-1.13,.08,.253],[1.29,.155,.161]]){
    const z=artZ+offset
    turn(centre,.546,z,[[r*.48,0],[r*.71,.01],[r,y*.42],[r*.86,y*.66],[r*.42,y*.83],[r*.39,y],[r*.32,y],[r*.29,y*.79]],offset===-1.41?clay:flint)
    if(offset===-1.41)cuttings(centre,.545+y,z,1.22,47)
    shade(centre,.547,z,r*3.6,r*3.6,.7)
  }

  // A bookcase fills the actual bay between the tall kitchen joinery and
  // the stone chimney. A shadow reveal keeps the two finishes separate.
  const a=2.835-s.width*.043,b=s.width*.325-.095,z=-d+.343
  if(b-a>.9){
    const w=b-a,c=(a+b)/2
    panel(c,h/2,z-.147,w,h,.108,wood)
    for(const x of [a,b])panel(x,h/2,z+.013,.042,h,.415,wood)
    panel(c,.304,z+.032,w,.55,.397,dark)
    for(let j=0;j<4;j++)panel(a+(j+.5)*w/4,.309,z+.24,w/4-.008,.521,.041,wood)
    for(const y of [.594,1.193,1.792,2.391]){
      if(y>h-.08)break
      panel(c,y,z+.026,w,.046,.409,wood)
      if(y>1)box(c,y-.026,z+.178,w-.144,.009,.021,ember)
    }
    // Local spill on the veneer behind each shelf. Only the light strip
    // responds to the room switch, without a new light pass for every shelf.
    const wash=study('wash',128,64,(u,v,n)=>{
      const x=Math.min(u,1-u),k=(1-Math.exp(-x*18))*Math.exp((v-1)*2.7)*(1+n*.08)
      return [255*k,190*k,106*k]
    })
    const backing=wood.clone()
    backing.emissiveMap=wash
    backing.emissive.set(0xffca86)
    backing.emissiveIntensity=spill*.21
    for(let j=0;j<3;j++){
      const y=.894+j*.599
      if(y+.27<h)add(new T.PlaneGeometry(w-.044,.552),backing,c,y,z-.091)
    }
    const binding=[paper,flint,clay,dark,wood]
    for(const [row,off] of [[0,.09],[1,.56],[2,.13]]){
      let x=a+w*off
      for(let i=0;i<9;i++){
        const bw=.021+.046*rand(),height=.21+.123*rand()
        if(x+bw>b-.055)break
        const y=.617+row*.599
        box(x+bw*.5,y+height/2,z+.061,bw-.002,height,.184,binding[i%5])
        if(i%3!==0)box(x+bw*.5,y+.043,z+.156,bw*.68,.005,.004,paper)
        x+=bw
      }
    }
    for(const [row,off] of [[0,.74],[1,.22],[2,.67]]){
      const x=a+w*off
      turn(x,.617+row*.599,z+.043,[[.06,0],[.09,.02],[.128,.12],[.099,.204],[.04,.252],[.041,.326],[.029,.326],[.027,.255]],binding[2-row])
    }
  }
  return {sx,sz,tx,tz}
}

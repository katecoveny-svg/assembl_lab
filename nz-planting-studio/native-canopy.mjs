// Landscape Paint, metres. Keep the same scaffold in both levels of detail.
// One cutout atlas shared by the five species, including the wood, keeps
// foliage, bloom and stems in one instanced draw per active level.
const turn = Math.PI * 2, {sin, cos} = Math
function seed(n) {
  return () => ((n = Math.imul(1664525, n) + 1013904223 >>> 0) / 4294967296)
}

let atlas
export function canopyAtlas(Texture, srgb) {
  if (atlas) return atlas
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const ctx = c.getContext('2d'), rand = seed(934)
  const line = (x,y,u,v,width,colour) => {
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v)
    ctx.strokeStyle=colour; ctx.lineWidth=width; ctx.stroke()
  }
  // Until the existing 512px ambientCG Bark001 scan decodes, retain grain
  // on the wood. A missing scan never holds up drawing or user input.
  ctx.fillStyle='#968775'; ctx.fillRect(0,0,512,512)
  for(let i=0;i<900;i++) {
    const x=rand()*510,y=rand()*512
    line(x,y,x+.7,y+rand()*60,1+rand()*2,i%3?'#291f1933':'#fff8e430')
  }
  const leaf=(x,y,angle,len,half,shade)=>{
    ctx.save();ctx.translate(x,y);ctx.rotate(angle)
    const lum=shade*(.87+.18*rand())
    function tint(f) {
      const v=Math.min(255,Math.floor(lum*f))
      return 'rgb('+v+','+Math.floor(v*.99)+','+Math.floor(v*(.82+.18*rand()))+')'
    }
    const gradient=ctx.createLinearGradient(-half,0,half,0)
    gradient.addColorStop(0,tint(.79));gradient.addColorStop(.48,tint(.97))
    gradient.addColorStop(.52,tint(.69));gradient.addColorStop(1,tint(1))
    ctx.fillStyle=gradient;ctx.beginPath()
    ctx.moveTo(0,0);ctx.bezierCurveTo(-half,-len*.22,-half*1.32,-len*.81,0,-len)
    ctx.bezierCurveTo(half*.85,-len*.91,half*1.6,-len*.32,0,0);ctx.fill()
    line(0,0,0,-len*.86,.85,tint(1.19))
    ctx.restore()
  }
  // Fern pinnae open in pairs along an arching rachis, then taper.
  ctx.save();ctx.translate(768,503)
  line(0,0,0,-480,5,'#b7ae83')
  for(let k=0;k<18;k++)for(const side of [-1,1]){
    const t=k/18, len=196*Math.pow(sin(.85+t*2.27),.86)*(1-.47*t)
    ctx.save();ctx.translate(0,-48-412*t);ctx.rotate(side*(1.32-.7*t+rand()*.11))
    line(0,0,0,-len,2.1,'#adab8c')
    const pairs=Math.ceil(len/8)
    for(let j=0;j<pairs;j++){
      const q=j/pairs
      for(const dir of [-1,1])leaf(0,-q*len,dir*(1.07-.32*q),2.8+10*(1-q*.67),4.6-q*2,212+rand()*43)
    }
    ctx.restore()
  }
  ctx.restore()
  for(let i=0;i<8;i++){
    ctx.save()
    ctx.translate(128+i%4*256,758+Math.floor(i/4)*256)
    ctx.beginPath();ctx.rect(-124,-244,248,250);ctx.clip()
    if(i<5){
      const fine=i>=3
      function shoot(x,y,angle,len,level){
        const dx=sin(angle)*len,dy=-cos(angle)*len
        line(x,y,x+dx,y+dy,level?2.7:4.2,'#958570')
        const pairs=level?(fine?10:5):5
        for(let j=0;j<pairs;j++){
          const t=(j+.42)/pairs
          for(const side of [-1,1]){
            const b=angle+side*(.4+.75*(1-t)+.35*rand())
            const px=x+dx*t,py=y+dy*t
            if(!level&&j<4)shoot(px,py,b*.83,68+24*rand()-j*6,1)
            else {
              const size=(fine?12:28)*(.6+rand()*.5)
              leaf(px,py,b,size,size*(fine?.32:.236),164+76*t+24*rand())
            }
          }
        }
        leaf(x+dx,y+dy,angle,fine?15:29,6,254)
      }
      shoot(0,0,(rand()-.5)*.22,181,0)
    }else if(i===5){
      for(let n=0;n<220;n++){
        const a=(rand()-.5)*2.65,r=80+rand()*43,x=sin(a)*r,y=-54-cos(a)*r
        line(0,0,x,y,1.2+rand()*1.6,rand()<.6?'#ffedcc':'#be7c6b')
        ctx.fillStyle='#fff7cb';ctx.fillRect(x-1,y-2,2,3)
      }
    }else if(i===6){
      line(0,0,0,-185,4,'#b6ad75')
      for(let j=0;j<9;j++){
        const side=j%2?1:-1
        leaf(0,-15-18*j,side*(.3+.4*rand()),62-j*2,14,246)
      }
    }else{
      // The naturally smooth, ring-scarred nīkau bole needs very
      // different markings to a fissured hardwood trunk.
      const marks=seed(312)
      ctx.fillStyle='#fff';ctx.fillRect(-124,-244,248,250)
      ctx.fillStyle='#a89e88';ctx.fillRect(-120,-240,133,238)
      for(let k=0;k<1900;k++){
        const x=marks()*119-116,y=-239*marks()
        line(x,y,x+marks()*4-2,y+marks()*7,.5+marks()*3,
          marks()>.5?'#34332044':'#eceece4d')
      }
      for(let y=-235;y<-5;y+=7+marks()*7){
        const slant=marks()*6-3
        line(-120,y,12,y+slant,1.7,'#302b2294')
        line(-120,y-1,12,y-1+slant,.96,'#ecf0d6aa')
      }
    }
    ctx.restore()
  }
  atlas=new Texture(c);atlas.colorSpace=srgb;atlas.anisotropy=2
  const bark=new Image()
  bark.onload=()=>{ctx.drawImage(bark,0,0,512,512);atlas.needsUpdate=true}
  bark.src='/shared/garden/bark-col.webp'
  return atlas
}

// The engine supplies its own THREE types so the editor never imports a
// second renderer. Petal offsets are local to the calyx, never to the trunk.
export function nativeCanopy(buf,sp,far,V,Color,Attribute) {
  const h=sp.matureHeight,w=sp.matureSpread
  const palm=sp.id==='nikau'
  const kowhai=sp.id==='kowhai',fern=sp.id==='ponga',cabbage=sp.id==='tikouka'
  const rnd=seed(837+sp.id.length),detail=seed(923)
  const v=(x=0,y=0,z=0)=>new V(x,y,z),up=v(0,1,0)
  const polar=(a,r,y)=>v(cos(a)*r,y,sin(a)*r)
  const uv=[],offsets=[]
  const tint=(c,t)=>new Color(c).multiplyScalar(t)
  const vertex=(pt,col,flex,part,u,t,origin)=>{
    uv.push(u,1-t)
    if(origin)offsets.push(pt.x-origin.x,pt.y-origin.y,pt.z-origin.z)
    else offsets.push(0,0,0)
    return buf.addVertex(pt.x,pt.y,pt.z,0,1,0,col,flex,part)
  }
  const quad=(a,b,c,d)=>{buf.addTri(a,b,c);buf.addTri(b,d,c)}
  const wood = new Color(palm?'#dde0ce':fern?'#887366':cabbage?'#f2eee3':'#d7d4ca')
  function limb(from,to,rad,tip,sides,steps,bend,flex0,flex1,root=false){
    const phase=rnd()*turn, delta=to.clone().sub(from)
    const points=[]
    for(let i=0;i<=steps;i++){
      const t=i/steps
      const p=from.clone().addScaledVector(delta,t).addScaledVector(bend,sin(t*Math.PI))
      p.addScaledVector(polar(phase+t*3,rad*.19,rad*.095),sin(t*turn))
      points.push(p)
    }
    // Seat the branch collar inside its parent, closing the end rings.
    const tangent=to.clone().sub(from).normalize()
    if(!root)points[0].addScaledVector(tangent,-.49*rad)
    let axis=null,start
    for(let i=0;i<=steps;i++){
      const t=i/steps,pt=points[i]
      const dir=points[Math.min(i+1,steps)].clone().sub(points[Math.max(i-1,0)]).normalize()
      if(!axis)axis=Math.abs(dir.y)>.87?v(1):up.clone()
      axis.addScaledVector(dir,-axis.dot(dir)).normalize()
      const cross=v().crossVectors(dir,axis)
      const radius=tip+(rad-tip)*(1-t)**1.38+(palm&&!root?.061*sin(t*Math.PI):0)
      const foot=root?Math.exp(-t*7.5):0
      const ring=uv.length/2
      for(let j=0;j<=sides;j++){
        const a=j/sides*turn
        const ridge=sin(5*a+phase+t*1.2)*.6+cos(a*3-t*2)*.4
        const r=radius*(1+ridge*.105+foot*(.5+ridge*.47))
        const p=pt.clone().addScaledVector(axis,cos(a)*r).addScaledVector(cross,sin(a)*r)
        const shade=(1+ridge*.35)*(.74+.26*t)*(1-.56*foot)
        if(palm){
          vertex(p,tint(root?wood:'#5c7d3d',shade),flex0+(flex1-flex0)*t,0,root?.768+.111*j/sides:.944,.98-.207*t)
        }else{
          vertex(p,tint(wood,shade),flex0+(flex1-flex0)*t,0,.012+.465*j/sides,.48-.46*t)
        }
        if(i&&j)quad(start+j-1,start+j,ring+j-1,ring+j)
      }
      if(rad>.027&&(i===0||i===steps)){
        const mid=pt.clone().addScaledVector(dir,i===0?-radius*.35:radius*.72)
        const center=vertex(mid,tint(wood,.72),flex0+(flex1-flex0)*t,0,.24,.48-.46*t)
        for(let j=0;j<sides;j++){
          if(i===0)buf.addTri(center,ring+j+1,ring+j)
          else buf.addTri(center,ring+j,ring+j+1)
        }
      }
      start=ring
    }
    return points
  }
  // A bent leaf spray has a physical root and an independently moving tip.
  function spray(base,dir,side,width,tile,colour,f0,f1,curve=0,steps=1){
    const flower=tile===5||tile===6
    const origin=flower?base:null,part=flower?2:1
    let last,mid
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=base.clone().addScaledVector(dir,t)
      p.y+=curve*sin(Math.PI*t)
      const U=tile===-1?.51:(tile%4)*.25+.005
      const Y=tile===-1?.492-.48*t:(.741+.25*Math.floor(tile/4))-.236*t
      const a=vertex(p.clone().addScaledVector(side,-width*.5),tint(colour,.64+.36*t),f0+(f1-f0)*t,part,U,Y,origin)
      vertex(p.clone().addScaledVector(side,width*.5),colour,f0+(f1-f0)*t,part,U+(tile===-1?.48:.24),Y,origin)
      if(i)quad(last,last+1,a,a+1)
      last=a
      if(tile===-1){
        // Keep the rachis connected to the crown even when the atlas
        // has been minified to fewer than two pixels across a pinna.
        const radius=(1-t*.95)*(far?.022:.014)
        const left=vertex(p.clone().addScaledVector(side,-radius),colour,f0+(f1-f0)*t,1,.944,.875)
        vertex(p.clone().addScaledVector(side,radius),tint(colour,.67),f0+(f1-f0)*t,1,.944,.875)
        if(i)quad(mid,mid+1,left,left+1)
        mid=left
      }
    }
  }
  if(palm){
    const neck=v(.138,h*.54,-.066), crown=v(.128,h*.685,-.052)
    limb(v(0,-.09),neck,.139,.093,far?8:14,far?7:16,v(.074,0,.066),0,.14,true)
    limb(neck,crown,.094,.074,far?8:12,far?5:10,v(0,.03,.01),.14,.24)
    const count=far?11:16
    for(let i=0;i<count;i++){
      const t=(i+.3)/count,a=i*2.4+.11*rnd()
      const dir=polar(a,w*(.127+.428*Math.sqrt(t)),h*(.31-.376*t))
      const reach=dir.length(),axis=dir.clone().normalize()
      const across=polar(a+Math.PI/2,1,0)
      const shade=tint(t>.72?'#52633a':'#6b873e',.59+rnd()*.54)
      const angle=.115+.22*t
      const at=x=>crown.clone().addScaledVector(dir,x).addScaledVector(up,angle*sin(x*Math.PI))
      const pairs=far?10:22
      let last
      for(let k=0;k<=pairs;k++){
        const x=k/pairs,pt=at(x),flex=.24+x*.59
        const radius=(1-.85*x)*.025
        const stem=vertex(pt.clone().addScaledVector(across,-radius),shade,flex,1,.944,.87)
        vertex(pt.clone().addScaledVector(across,radius),shade,flex,1,.944,.87)
        if(k)quad(last,last+1,stem,stem+1)
        last=stem
        if(x<.14 || k===pairs)continue
        for(const sign of [-1,1]){
          const len=reach*(.21+detail()*.064)*sin(x*Math.PI)**.64
          const end=pt.clone().addScaledVector(across,len*sign)
            .addScaledVector(axis,len*(.28+.56*x)).addScaledVector(up,len*(.54-t*.75))
          const col=tint(shade,.84+.31*detail())
          const mid=pt.clone().lerp(end,.52).addScaledVector(up,.048)
          const half=far?.049:.026
          const base=vertex(pt,col,flex,1,.944,.87)
          vertex(mid.clone().addScaledVector(axis,-half),col,flex+.033,1,.944,.87)
          vertex(mid.clone().addScaledVector(axis,half),tint(col,.8),flex+.033,1,.944,.87)
          vertex(end,col,flex+.092,1,.944,.87)
          buf.addTri(base,base+1,base+2);buf.addTri(base+1,base+3,base+2)
        }
      }
    }
  }else if(fern) {
    const top=v(-.08,h*.68,.075)
    limb(v(0,-.06),top,.148,.107,far?8:16,far?6:14,v(.12,0,-.03),0,.2,true)
    const count=far?12:20
    for(let i=0;i<count;i++){
      const a=i*2.4+rnd()*.22,t=i/count
      const old=t>.73
      const length=old?.72:w*(.54+.13*rnd())*(.65+.35*sin(t*3.3))
      const dir=polar(a,length,old?-.78:h*(.29-.53*t))
      spray(top,dir,polar(a+Math.PI/2,1,.15*rnd()).normalize(),old?.34:.57,-1,
        tint(old?'#846c4c':t>.33?'#73915a':'#98b765',.75+rnd()*.55),.2,.9,old?.09:.37,far?4:9)
    }
  } else if(cabbage) {
    const fork=v(.16,h*.44,-.09)
    limb(v(0,-.08),fork,.16,.106,far?7:14,far?5:15,v(-.16,0,.055),0,.15,true)
    for(let i=0;i<4;i++){
      const a=i*2.4
      const p=fork.clone().add(polar(a,i===0?.19:.68+rnd()*.3,h*(.46-i*.043)))
      limb(fork,p,i===0?.105:.084,.047,far?5:8,far?4:7,polar(a,.245,-.2),.15,.45)
      const count=far?37:101
      for(let k=0;k<count;k++){
        const y=k*2.4+detail()*.5,t=(k+.2)/count
        const dry=t>.84
        const len=(.58+detail()*.29)*(dry?.65:1)
        const tone=tint(dry?'#9d835e':t>.5?'#5a713b':'#7c9447',.68+detail()*.55)
        const origin=p.clone().add(polar(y,.04,-.12*t))
        const start=buf.positions.length
        buf.addBlade({origin,yaw:y,tilt:.05+t*(dry?2.72:1.67),arch:.24+t*.82,
          length:len,baseWidth:far?.08:.043,keel:0,segments:far?3:5,
          baseColor:tint(tone,.52),tipColor:tone,tipBase:.45,tipScale:.49,minY:-10})
        for(let k=start;k<buf.positions.length;k+=3){uv.push(.944,.125);offsets.push(0,0,0)}
      }
    }
  } else {
    const fork=v(kowhai?-.12:.215,h*(kowhai?.31:.196),.05)
    const leader=limb(v(0,-.095),fork,kowhai?.185:.31,kowhai?.105:.17,far?9:16,far?5:10,v(-.072,0,.055),0,.115,true)
    for(let i=0;i<6;i++){
      const a=i*2.4
      limb(polar(a,.094,.245),polar(a,.46+rnd()*.34,-.085),kowhai?.068:.124,.015,far?3:6,far?2:4,
        polar(a,.045,-.067),0,0)
    }
    const count=kowhai?5:7
    for(let i=0;i<count;i++){
      const a=i*2.4+rnd()*.43
      const extent=i===0?.065:.32+.145*rnd()
      const y=h*(i===0?.77:(kowhai?.71:.63)+.062*sin(a*2.25)+rnd()*.094)
      const end=polar(a,w*extent,y)
      const joint=leader[Math.round((leader.length-1)*(1-(i%4)*.095))]
      const center=joint.clone().lerp(end,.52).add(polar(a+.52,w*.097,-h*(.052+.053*cos(a))))
      const rad=(kowhai?.069:.122)*(i===0?1.32:.97)
      limb(joint,center,rad,rad*.63,far?5:9,far?3:7,polar(a-1.37,w*.061,h*.015),.115,.27)
      const forks=kowhai?4:6
      for(let j=0;j<forks;j++){
        const b=a+j*2.4+rnd()*.36
        const dir=j===0?end.clone():end.clone().add(polar(b,w*(.064+.09*rnd()),h*(.18*rnd()-.15)))
        const branch=limb(center,dir,rad*(j===0?.68:.42),.009,far?3:5,far?2:4,
          polar(b-.68,w*.048,-h*(.022+rnd()*.03)),.27,.5)
        const lateral=kowhai?4:5
        for(let k=0;k<lateral;k++){
          const yaw=b+k*2.4
          const start=branch[k===0?branch.length-1:Math.round((.5+.48*rnd())*(branch.length-1))]
          const tip=start.clone().add(polar(yaw,.18+rnd()*.29,(rnd()-.36)*.52))
          // Keep structural sampling independent of leaf detail.
          limb(start,tip,.014,.004,3,far?1:2,v(.02,.056,-.018),.5,.62)
          const sprays=kowhai?(far?8:21):(far?6:15)
          const exposed=Math.max(.32,Math.min(1,tip.y/h))
          for(let n=0;n<sprays;n++){
            const angle=n*2.4+yaw+detail()*.54
            const tilt=detail()*2.26+(kowhai?.78:.23)
            const length=(kowhai?.44:.56)*(.59+.56*detail())*(far?1.32:1)
            const axis=polar(angle,sin(tilt)*length,cos(tilt)*length)
            const side=polar(angle+Math.PI/2,1,(detail()-.5)*1.69).normalize()
            const shade=(.64+detail()*.66)*(.46+exposed*.86)
            const col=kowhai?(n%3?'#96af5b':'#6b873e'):(n%5?n%3?'#577444':'#466950':'#92a764')
            const base=tip.clone().lerp(start,detail()*.6)
            spray(base,axis,side,length*(kowhai?.89:1.08),kowhai?3+n%2:n%3,tint(col,shade),.6,.91,
              kowhai?.094:.062,far?1:2)
            if(n<2&&detail()<(kowhai?.57:.56)){
              const flower=base.clone().addScaledVector(axis,.72)
              flower.y+=far?0:(kowhai?.072:.049)
              spray(flower,polar(angle,.057,kowhai?-.205:.169),side,kowhai?.12:.195,kowhai?6:5,
                tint(kowhai?'#ffc342':'#de2837',.72+detail()*.44),.84,.92)
            }
          }
        }
      }
    }
  }
  const geometry=buf.build(.19)
  geometry.setAttribute('uv',new Attribute(uv,2))
  geometry.setAttribute('aPetalOffset',new Attribute(offsets,3))
  return geometry
}

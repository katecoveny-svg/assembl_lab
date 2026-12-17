import {beds} from './plan.mjs'

// All plants grow from measured root positions outside the paving. Small
// leaflets use botanical cutouts on curved fronds, never camera-facing cards.
const {PI,cos,sin,sqrt,max,min,abs}=Math
const golden=2.39996322972865
const clamp=(v,lo,hi)=>max(lo,min(hi,v))
function random(seed){
  return (a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

export function planting({T,group,low,plan,layout,tex,shadow,reduced}){
  const count=clamp(Math.round(plan.garden?.count||0),0,200)
  if(!count)return {update(){}}
  const roots=beds(layout.deck,count,plan.garden.style)
  group.userData.plants=roots
  const crowded=count>132
  const effort=(low?.52:1)*min(1,(low?95:98)/count)
  const copies=(n,floor=3)=>max(floor,Math.round(n*effort))
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const offset=(p,a,l,h)=>V(p.x+cos(a)*l,p.y+h,p.z+sin(a)*l)
  const newBatch=()=>({p:[],uv:[],colour:[],index:[],grow:[]})
  const wood=newBatch(),leaf=newBatch(),sprays=newBatch(),fern=newBatch()
  const tones=new Map()
  let plant,rand,delay
  const pick=a=>a[Math.floor(rand(0,a.length))]
  function vertex(b,p,tint,k,flex=0,u=0,v=0){
    if(!tones.has(tint))tones.set(tint,new T.Color(tint))
    const c=tones.get(tint),i=b.p.length/3
    b.p.push(p.x,p.y,p.z)
    b.uv.push(u,v)
    b.colour.push(c.r*k,c.g*k,c.b*k)
    b.grow.push(plant.x,plant.z,delay,flex)
    return i
  }
  const quad=(b,i,j,k,l)=>b.index.push(i,j,k,j,l,k)
  // Grain follows the bending limb, with a parallel-transport frame and
  // scarred, non-circular sections. Twigs terminate inside their leaf sprays.
  function limb(pts,ra,rb,rings,sides=6,tint=0xc7b09a,b=wood){
    const curve=new T.CatmullRomCurve3(pts)
    let norm=V(0,0,1),last,p,dist=0
    const phase=rand(0,6.28)
    for(let j=0;j<=rings;j++){
      const t=j/rings,axis=curve.getTangent(t),c=curve.getPoint(t)
      if(p)dist+=p.distanceTo(c)
      p=c
      if(abs(norm.dot(axis))>.98)norm=V(1,0,0)
      norm.addScaledVector(axis,-norm.dot(axis)).normalize()
      const side=V().crossVectors(axis,norm)
      const radius=rb+(ra-rb)*(1-t)**1.49
      const row=b.p.length/3
      for(let i=0;i<=sides;i++){
        const a=i*2*PI/sides
        const flute=sin(a*3+phase+1.2*t)*.082+cos(7*a-3*t)*.034
        const r=radius*(1+flute)
        const q=c.clone().addScaledVector(norm,cos(a)*r).addScaledVector(side,sin(a)*r)
        const value=(.87+flute*1.6+.09*sin(6*a+dist*3))*clamp((q.y+.54)*1.5,.41,1)
        vertex(b,q,tint,value,0,(i/sides)*max(1,Math.round(ra*7)),dist/.88)
        if(j&&i)quad(b,last+i-1,last+i,row+i-1,row+i)
      }
      last=row
    }
    return curve
  }
  // Textured sprays splay in three dimensions from their stem, including
  // the undersides of the canopy. The outer fold shades the midrib.
  function spray(p,a,s,rise,k,tint=0xffffff){
    const which=Math.floor(rand(0,4)),u=(which%2)*.5,v=which>=2?.5:0
    const dir=V(cos(a),rise,sin(a)).normalize()
    const across=V(-sin(a),0,cos(a)).applyAxisAngle(dir,rand(-1.4,1.4))
    const normal=V().crossVectors(dir,across)
    const steps=low||count>125?1:2
    for(let j=0;j<=steps;j++){
      const t=j/steps
      const mid=p.clone().addScaledVector(dir,s*t).addScaledVector(normal,.11*s*sin(t*PI))
      const w=s*(.34+.22*t)
      const value=k*(.48+.69*t)
      const l=vertex(sprays,mid.clone().addScaledVector(across,-w),tint,value,t*.017,u+.004,v+.004+.492*t)
      vertex(sprays,mid.clone().addScaledVector(across,w),tint,value*.91,t*.017,u+.496,v+.004+.492*t)
      if(j)quad(sprays,l-2,l-1,l,l+1)
    }
    return p.clone().addScaledVector(dir,s*.68).addScaledVector(normal,steps>1?.07*s:0)
  }
  // A brush of scarlet filaments with gold pollen over the silver leaves.
  function brush(p,a,s){
    const tint=pick([0xdc351d,0xec3e21,0xb72516])
    const u=V(cos(a),0,sin(a)),v=V(-sin(a),.29,cos(a))
    const cap=p.clone().add(V(0,s*.63,0))
    for(const dx of [-1,1])for(const dz of [-1,1]){
      const q=cap.clone().addScaledVector(u,s*dx).addScaledVector(v,s*dz)
      const m=vertex(fern,q,tint,1.28,.012,dx<0?.502:.748,dz<0?.252:.498)
      if(dx>0&&dz>0)quad(fern,m-3,m-2,m-1,m)
    }
    for(let i=0;i<2;i++){
      const dir=a+PI*i/2
      const d=V(cos(dir),0,sin(dir)).multiplyScalar(s)
      const c=p.clone().addScaledVector(d,.21)
      const l=vertex(fern,c.clone().sub(d),tint,.7,.015,.752,.378)
      vertex(fern,c.clone().add(d),tint,.86,.015,.998,.378)
      c.y+=s
      vertex(fern,c.clone().sub(d),tint,1.68,.02,.752,.498)
      vertex(fern,c.clone().add(d),0xf85c2d,1.63,.02,.998,.498)
      quad(fern,l,l+1,l+2,l+3)
    }
  }
  function pohutukawa(p,h){
    const s=h/5.4
    const fork=offset(p,3.43,.36*s,1.25*s)
    limb([p.clone().add(V(0,-.16,0)),offset(p,3,.07*s,.35*s),fork],.41*s,.25*s,12,14)
    for(let i=0;i<6;i++){
      const a=i*golden
      limb([p.clone().add(V(0,.37*s,0)),offset(p,a,.36*s,.08),offset(p,a,.97*s,-.13)],.19*s,.033*s,5,6)
    }
    // Older seaward limbs carry a long, flatter crown. The lee side is
    // lifted above the terrace so it frames the view under the branches.
    for(const [angle,span,rise] of [[2.99,2.14,1.22],[1.76,1.36,1.91],[4.33,1.83,1.29],[.8,.62,2.15],[5.5,.78,1.92],[3.73,.72,2.48]]){
      const end=offset(fork,angle,span*s,rise*s)
      const arm=limb([fork,offset(fork,angle+.24,.41*span*s,.19*s),
        offset(fork,angle-.1,.81*span*s,(rise-.8)*s),end],.19*s,.048*s,9,8)
      for(let i=0;i<4;i++){
        const a=angle+(i-1.55)*.87
        const start=arm.getPoint(.55+.14*i)
        const b=offset(start,a,rand(.54,1.28)*s,rand(.56,1.21)*s)
        const branch=limb([start,offset(start,a-.27,.45*s,.34*s),b],.066*s,.021*s,5,5)
        for(let j=0;j<6;j++){
          const az=j*golden+a,heel=branch.getPoint(.32+.133*j)
          const tip=offset(heel,az,s*rand(.33,.67),s*rand(.24,.67))
          limb([heel,heel.clone().lerp(tip,.52).add(V(0,-.07,0)),tip],.025*s,.005*s,2,3)
          const season=rand(),n=low?8:14
          for(let m=0;m<n;m++){
            const f=m/n,phi=az+m*golden
            const base=heel.clone().lerp(tip,.35+.65*f)
            const size=s*rand(.39,.78)*(low?1.16:1)
            const bloomAt=spray(base,phi,size,rand(-.64,1.61),(.67+.63*f)*rand(.81,1.28))
            if(m>n*.65&&season>.67)brush(bloomAt,phi,.076*s*(1+.31*sin(m+j)))
          }
        }
      }
    }
  }
  // Strap leaves follow a quadratic arc and twist around a raised central rib.
  function blade(p,a,len,w,reach,lift,bow,curl,tint,shade,flex,n,fold=false){
    const turn=rand(-.44,.44),twist=rand(-.95,1.12),drift=rand(-.1,.1)
    const stride=fold?3:2
    for(let j=0;j<=n;j++){
      const f=j/n,m=f*(1-f)
      const c=offset(p,a,len*(reach*f+curl*m),len*(lift*f+bow*m))
      c.x-=sin(a)*len*drift*f*f;c.z+=cos(a)*len*drift*f*f
      const width=w*(.48+.16*sin(f*PI))*(1-.98*f**3)
      const tilt=turn+twist*f*f
      const d=V(-sin(a)*cos(tilt),sin(tilt),cos(a)*cos(tilt)).multiplyScalar(width)
      const k=shade*(.27+.81*sqrt(f)),bend=flex*f*f
      const l=vertex(leaf,c.clone().sub(d),tint,k*.81,bend,0,f)
      if(fold)vertex(leaf,c.clone().add(V(0,width*.37,0)),tint,k*1.24,bend,.5,f)
      vertex(leaf,c.clone().add(d),tint,k,bend,1,f)
      if(j){
        quad(leaf,l-stride,l-stride+1,l,l+1)
        if(fold)quad(leaf,l-2,l-1,l+1,l+2)
      }
    }
  }
  const olive=[0x566024,0x75803e,0x42491c,0x566722,0x92904b,0x465926]
  const straw=[0xb89a68,0xc19c5e,0x845435,0x785137,0x79502e,0x9c7d58]
  function ti(p,h){
    const s=h/5,c=offset(p,rand(0,6.28),.29*s,h*.47)
    limb([p.clone().add(V(0,-.09,0)),offset(p,2,.08,h*.26),c],.195*s,.105*s,12,11)
    for(let i=0;i<4;i++){
      const az=2.01+i*golden,reach=i===0?.32:rand(.69,1.19)
      const top=offset(c,az,reach*s,h*(.42-.055*i))
      limb([c,offset(c,az-.11,reach*s*.68,h*.116),
        top.clone().add(V(-.05,-.49*s,.06)),top],.099*s,.048*s,9,8)
      const n=low?(crowded?46:54):83
      for(let j=0;j<n;j++){
        const a=az+j*golden+rand(-.12,.12),age=(j+.5)/n
        const base=offset(top,a,.03,.075*(.6-age))
        const l=s*rand(.88,1.24)*(.73+.27*sin(PI*age))
        blade(base,a,l,rand(.032,.061),.07+.93*sin(.07+age*2.97),
          1.03-2.08*age+rand(-.1,.1),rand(.56,1.25)+.46*age,.18+.63*age,
          pick(olive),rand(.68,1.38),rand(.018,.067),low?5:7,!low&&j%4===0)
      }
      for(let j=0;j<n*.63;j++){
        const a=j*golden
        blade(offset(top,a,.041,-rand(.08,.24)),a,s*rand(.34,.91),rand(.017,.04),
          rand(.01,.28),-1,.22,.36,pick(straw),.81,.019,3)
      }
    }
  }
  function ponga(p,h,tall){
    const crown=tall?offset(p,rand(0,6.28),rand(.12,.38),h*.88):p
    const size=tall?1.6*h**.23:h*1.37
    if(tall){
      const heel=p.clone().add(V(0,-.1,0))
      const bend=p.clone().lerp(crown,.56).add(V(.13,0,-.045))
      limb([heel,bend,crown],.188,.104,12,11,0x997151)
      // Old stipes form a shaggy, russet collar below the living crown.
      for(let i=0;i<53;i++){
        const a=golden*i,k=i/53
        const start=offset(crown,a,.08,.025-k*.52)
        blade(start,a,rand(.22,.68),rand(.034,.077),rand(.04,.41),-1,.67,.47,
          pick(straw),rand(.35,.79),.008,3)
      }
      limb([crown.clone().add(V(0,-.32,0)),crown,crown.clone().add(V(0,.21,0))],
        .154,.026,4,8,0x7d6238)
      // New bronze croziers emerge between the older stipes.
      for(let j=0;j<3;j++){
        const a=golden*j,base=offset(crown,a,.034,-.04)
        const c=offset(crown,a,.09,.28+.072*j)
        const points=[base,base.clone().lerp(c,.51)]
        for(let i=0;i<=9;i++){
          const angle=i*.63,radius=.061-i*.0047
          points.push(offset(c,a,-cos(angle)*radius,sin(angle)*radius))
        }
        limb(points,.019,.005,14,4,0x777332,leaf)
      }
    }
    // Each curved rachis carries two ranks of individually angled
    // pinnae. Use only the very fine pinnules from the botanical atlas.
    const n=copies(tall?17:13,tall?11:(crowded?5:6))
    const phase=rand(0,6.28)
    for(let j=0;j<n;j++){
      const age=(j+.55)/n,a=phase+j*golden+rand(-.18,.18),l=size*rand(.76,1.19)
      const tint=pick([0x49713b,0x385d32,0x557034,0x486f43,0x324a27,0x608141])
      const k=rand(.72,1.21)
      const segments=tall?(low?15:20):(low?7:(crowded?9:11))
      const width=(tall?.19:.21)*rand(.77,1.13)
      const origin=offset(crown,a,tall?.063:.012,tall?-.07:0)
      const reach=.28+.89*sqrt(age)
      const lift=(tall?.88:.84)-age*(tall?1.29:1.06)
      const bow=.76+age*1.99
      const lean=rand(-.33,.33)
      const point=f=>offset(origin,a+lean*f*f,reach*f*l,l*(lift*f+bow*f*(1-f)))
      let prev
      for(let i=0;i<=segments;i++){
        const f=.5-.5*cos(PI*i/segments),tip=point(f)
        const v=offset(tip,a+PI*.5,l*(.006-.004*f),0)
        const r=vertex(leaf,v,0x5f6430,k,.063*f*f)
        vertex(leaf,offset(tip,a-PI*.5,l*(.006-.004*f),.003),0x6b7134,k,.063*f*f)
        if(i)quad(leaf,prev,prev+1,r,r+1)
        prev=r
        if(i===segments||i===0||tall&&i<2)continue
        const axis=point(f+.043).sub(tip).normalize()
        const broad=(.12+.91*sin(PI*f**.78)**.66)*l*width
        for(const side of [-1,1]){
          const az=a+lean*f*f+side*(PI*.5-.16-.53*f*f)
          const length=broad*rand(.87,1.16)
          const end=offset(tip,az,length,-length*rand(.11,.54)).addScaledVector(axis,length*(.16+.29*f))
          const half=l*(tall?(low?.058:.043):(low?.089:.069))*rand(.82,1.12)*(.69+sin(f*PI)*.55)
          const foot=tip.clone().addScaledVector(axis,side*.009*l)
          const u=rand()>.5?.502:.002,flex=.063*f*f
          const light=(.72+f*.42)*k
          const v=vertex(fern,foot.clone().addScaledVector(axis,-half),tint,light,flex,u,.876)
          vertex(fern,foot.clone().addScaledVector(axis,half),tint,light*1.14,flex,u,.998)
          vertex(fern,end.clone().addScaledVector(axis,-half*.7),tint,light*1.22,flex+.011,u+.496,.876)
          vertex(fern,end.clone().addScaledVector(axis,half*.7),tint,light*1.39,flex+.011,u+.496,.998)
          quad(fern,v,v+1,v+2,v+3)
        }
      }
    }
  }
  function hebe(p,h){
    const n=copies(24,crowded?6:8),tint=pick([0xd7edb1,0xd7dfbe,0xcbdcb6,0xf0ecad])
    for(let j=0;j<n;j++){
      const a=golden*j,k=sqrt((j+.5)/n)
      const end=offset(p,a,k*h*.63,h*(.75-.42*k*k)*rand(.83,1.08))
      limb([p,end],.015,.004,1,3,0x716146,leaf)
      for(let m=0;m<6;m++){
        const f=.44+m*.11
        const base=p.clone().lerp(end,f)
        spray(base,a+m*golden,rand(.38,.55)*h,rand(.13,1.31),1.06+f*.32,tint)
      }
    }
  }
  function bloom(p,h,red,a){
    const end=offset(p,a,h*rand(.32,.75),h*rand(1.18,1.56))
    const bent=p.clone().lerp(end,.61).add(V(0,.07,0))
    const scape=limb([p,bent,end],red?.017:.006,.003,4,3,red?0x673324:0x728042,leaf)
    const count=red?7:5
    for(let j=0;j<count;j++){
      const heel=scape.getPoint(.64+.36*j/count),az=a+j*golden
      const base=offset(heel,az,red?.089:.045,red?.076:.016)
      limb([heel,base],.004,.0015,1,3,red?0x79351b:0x708123,leaf)
      const col=red?pick([0xaa2e16,0xb15322,0x7d3018]):0xfff3dd
      const k=vertex(leaf,base,red?0xffad37:0xeeb94b,1)
      for(let i=0;i<6;i++){
        const a=i*PI/3
        const tip=offset(base,a,red?.027:.03,red?.043:rand(-.009,.016))
        const d=V(-sin(a),0,cos(a)).multiplyScalar(.009)
        const q=vertex(leaf,tip.clone().sub(d),col,.9)
        vertex(leaf,tip.clone().add(d),col,1.08)
        leaf.index.push(k,q,q+1)
      }
    }
  }
  function ground(p,h,kind){
    const flax=kind==='flax',lily=kind==='lily',reed=kind==='oioi'
    const base=rand(0,6.28)
    const n=copies(flax?28:lily?32:100,flax||lily?(crowded?8:10):21)
    for(let i=0;i<n;i++){
      const age=sqrt((i+.5)/n),a=flax?base+(i%2)*PI+(i%3)*.85+rand(-.16,.16):base+golden*i
      const origin=offset(p,a,age*h*rand(.03,.31),-.005)
      const l=h*rand(.71,1.25)
      if(flax||lily){
        const tint=flax?pick(olive):pick([0x40582d,0x617336,0x405339,0x47623a])
        blade(origin,a,l,flax?rand(.055,.124):rand(.042,.075),.13+.85*age,
          1.17-1.18*age*age,flax?.1+age*.55:.24+age*1.1,.1,tint,rand(.8,1.34),.02,low?4:5,!low&&i%(crowded?3:2)===0)
      }else{
        const spread=rand(.09,1.01)
        const tint=reed?pick([0x967341,0x596535,0xa79457,0x696538]):pick(straw)
        blade(origin,a,l,rand(.005,.014)*(low?1.5:1),spread*(reed?.52:1.09),1.1-spread*spread*(reed?.68:1.38),
          spread*(reed?.43:2.13),.18,tint,rand(.72,1.23),rand(.012,.045),low?3:4)
      }
    }
    if(lily||flax&&rand()>.48){
      const spikes=lily?(effort<.45?1:crowded?2:3):(crowded?1:2)
      for(let j=0;j<spikes;j++)bloom(p,h,flax,base+j*golden)
    }
    // Senescent folds and new side shoots fill the base of a mature fan.
    if(flax&&(!low||count<120)){
      for(let j=0;j<9;j++){
        const a=base+j*golden
        const heel=offset(p,a,rand(.02,.12),.006)
        blade(heel,a,h*rand(.29,.74),rand(.022,.066),.91,rand(.03,.4),.98,.17,
          j%3===0?pick(straw):pick(olive),rand(.64,1.11),.015,4)
      }
    }
  }
  for(const [i,item] of roots.entries()){
    plant=item
    rand=random(item.seed)
    delay=.62*(i+rand())/count
    const p=V(item.x,-.145,item.z),h=item.height
    if(item.kind==='pohutukawa')pohutukawa(p,h)
    else if(item.kind==='ti')ti(p,h)
    else if(item.kind==='ponga'||item.kind==='fern')ponga(p,h,item.kind==='ponga')
    else if(item.kind==='hebe')hebe(p,h)
    else ground(p,h,item.kind)
  }

  // Grow the whole specimen about its root, stiffness inherited from
  // each shoot. Use the same transform in the directional shadow pass.
  const timing={value:V(0,1,0)},depths=[]
  const declarations=`
    uniform vec3 season;
    attribute vec4 rootGrowth;
    varying float tissue;
  `
  const vertexGrowth=`
    float t=season.x;
    float size=smoothstep(rootGrowth.z,rootGrowth.z+.38,season.y);
    vec3 base=vec3(rootGrowth.x,-.145,rootGrowth.y);
    vec3 rest=position-base;
    float wave=t*1.26-dot(position.xz,vec2(.57,.32));
    float gust=.5-.5*cos(wave);
    float edge=sin(5.6*wave+position.y*3.9);
    float weight=rootGrowth.w;
    float breeze=(gust*gust*.92+.24*sin(wave*1.6)+.15*edge*gust)*weight;
    float height=max(0.,rest.y-.46);
    breeze+=.00135*height*height*sin(t*.84-dot(position.xz,vec2(.32,.18)));
    vec3 transformed=base+(rest+vec3(breeze,-.13*breeze,.37*breeze))*size;
    tissue=clamp(weight*42.,0.,1.);
  `
  function applyGrowth(material,pass){
    material.customProgramCacheKey=()=>'grounds-root-'+pass
    material.onBeforeCompile=shader=>{
      shader.uniforms.season=timing
      shader.vertexShader=declarations+shader.vertexShader.replace('#include <begin_vertex>',vertexGrowth)
      if(pass==='foliage'||pass==='blades'){
        shader.fragmentShader='uniform vec3 season; varying float tissue;\n'+shader.fragmentShader.replace(
          '#include <lights_fragment_end>',`#include <lights_fragment_end>
          // Attenuate the light transmitted through thick leaf bases.
          vec3 lightDir=normalize(mat3(viewMatrix)*vec3(-26.,20.-17.2*season.z,12.));
          float back=max(0.,-dot(normal,lightDir));
          vec3 trans=exp(-(1.-.72*tissue)*vec3(1.29,.88,2.16));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*trans*vec3(.81,.67,.42)
              *(back+.08)*(.32+.68*tissue)*(1.-.86*season.z);
        `)
      }
      if(pass==='blades'){
        // Parallel fibres, a thicker midrib and the fine dry margins of
        // strap leaves. Fade frequencies as they fall below a pixel.
        shader.vertexShader='varying vec2 bladeCoord;\n'+shader.vertexShader.replace(
          '#include <uv_vertex>', '#include <uv_vertex>\nbladeCoord=uv;')
        shader.fragmentShader='varying vec2 bladeCoord;\n'+shader.fragmentShader.replace(
          '#include <color_fragment>',`#include <color_fragment>
          float u=bladeCoord.x, v=bladeCoord.y;
          float pixel=max(.001,fwidth(u));
          float midrib=1.-smoothstep(.012,.029+pixel,abs(u-.5));
          float fibre=sin(u*122.+.61*sin(u*27.+v))*sin(u*58.4);
          float relief=(.15*midrib+.088*fibre)*(1.-smoothstep(.012,.12,pixel));
          float dry=(1.-smoothstep(.004,.024+pixel,min(u,1.-u)))*(1.-smoothstep(.03,.3,pixel));
          diffuseColor.rgb*=1.+smoothstep(.0,.18,v)*(relief+dry*vec3(.22,.055,-.06));
          `)
      }
    }
  }
  function batch(b,name,options={}){
    if(!b.p.length)return
    const g=new T.BufferGeometry()
    for(const [key,arr,n] of [['position',b.p,3],['color',b.colour,3],['rootGrowth',b.grow,4],['uv',b.uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(arr,n))
    g.setIndex(b.index)
    // BufferGeometry owns the packed arrays once uploaded. Release the
    // construction buffers during edits, including on low-memory phones.
    for(const values of Object.values(b))values.length=0
    g.computeVertexNormals()
    const material=new T.MeshStandardMaterial({
      vertexColors:true,side:T.DoubleSide,roughness:.81,envMapIntensity:.59,...options
    })
    applyGrowth(material,b===wood?'bark':b===leaf?'blades':'foliage')
    const mesh=new T.Mesh(g,material)
    mesh.name=name
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
    if(material.alphaTest){depth.map=material.map;depth.alphaTest=material.alphaTest}
    applyGrowth(depth,'depth')
    depths.push(depth)
    mesh.customDepthMaterial=depth
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  batch(wood,'Coastal trunks and branchlets',{map:tex('pohutukawa-bark.webp'),
    normalMap:tex('pohutukawa-bark-n.webp',1,1,true),normalScale:new T.Vector2(.77,.77),roughness:.97})
  batch(leaf,'Tī kōuka, harakeke, rengarenga and grasses')
  batch(sprays,'Pōhutukawa and hebe',{map:tex('pohutukawa-sprays.webp'),alphaTest:.37})
  batch(fern,'Fern fronds and flowering brushes',{map:tex('/agency-home/showcase/tex/flora-atlas.webp',1,1,true),alphaTest:.39})
  let prior=-1
  return {
    update(t,build,evening){
      timing.value.set(reduced?0:t,build,evening)
      if(prior!==build){prior=build;shadow()}
    },
    dispose(){for(const material of depths)material.dispose()}
  }
}

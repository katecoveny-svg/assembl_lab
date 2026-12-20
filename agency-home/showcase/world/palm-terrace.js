// Pool terrace, metres. Local X runs from the chaise hinge towards the pool.
import { RoundedBoxGeometry, mergeGeometries } from './palm-kit.js?v=ps7'

export function terrace(ctx){
  const {T,group,tex,low,swatch}=ctx
  const {sin,cos,PI,pow,abs,max,min}=Math, TAU=2*PI
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const mix=(a,b,s)=>a+(b-a)*s
  const batches=new Map()
  const rough=tex('rough_linen.webp')
  const weave=tex('rough_linen-n.webp',1,1,true)
  const oak=tex('cedar.webp')
  const travertine=tex('/architecture/house/materials/Travertine009-diff.webp')
  function material(name,opts={}){
    const m=new T.MeshStandardMaterial({name,vertexColors:true,roughness:.58,side:T.DoubleSide,...opts})
    batches.set(m,[])
    return m
  }
  const wood=material('Oiled teak',{map:oak,roughness:.46})
  const metal=material('Burnished brass',{metalness:.82,roughness:.28})
  const plain=material('Powder coat and ceramics',{roughness:.36})
  const stone=material('Filled travertine',{map:travertine,roughness:.46})
  const linen={map:rough,normalMap:weave,normalScale:new T.Vector2(1.09,1.09),roughness:.89}
  const textile=material('Woven sailcloth',linen)
  const accent=material('Custom colour • marine canvas',linen)
  accent.color=swatch
  const glass=material('Blown glass',{transparent:true,opacity:.23,depthWrite:false,metalness:.16,roughness:.085,envMapIntensity:2.1})
  const ice=material('Ice',{transparent:true,opacity:.52,depthWrite:false,roughness:.16})
  const drink=material('Citrus',{roughness:.21,metalness:.05})
  const ivory=0xfff9ea,warm=0xffebaf,brass=0xe6b96d,ink=0x342924,honey=0xe8ba87,butter=0xffcb4b
  let origin=v(),yaw=0
  const axis=v(0,1,0)
  function add(g,mat,tint=0xffffff){
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    const p=g.attributes.position
    // Retain shared vertices for the swept and draped panels, and share the
    // same GPU linen textures as the lounge by scaling the cut UVs in metres.
    if(mat===textile||mat===accent){
      const uv=g.attributes.uv
      for(let i=0;i<uv.array.length;i++)uv.array[i]*=2.08
    }
    if(!g.attributes.color){
      const c=new T.Color(tint),rgb=new Float32Array(3*p.count)
      for(let i=0;i<p.count;i++)c.toArray(rgb,3*i)
      g.setAttribute('color',new T.BufferAttribute(rgb,3))
    }
    g.rotateY(yaw).translate(origin.x,origin.y,origin.z)
    batches.get(mat).push(g)
  }
  function patch(nx,ny,fn,mat,tint,shading=()=>1,uv=(s,t)=>[s,t]){
    const pos=[],indices=[],colors=[],texel=[]
    const c=new T.Color(tint)
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const s=i/nx,t=j/ny,p=fn(s,t,i,j),factor=shading(s,t)
      pos.push(p.x,p.y,p.z)
      colors.push(c.r*factor,c.g*factor,c.b*factor)
      texel.push(...uv(s,t))
      if(!i||!j)continue
      const k=j*(nx+1)+i
      indices.push(k-nx-2,k-nx-1,k-1,k-1,k-nx-1,k)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(texel,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    add(geo,mat)
  }
  function rod(a,b,r,m,c,top=r,n=low?6:8,caps=false){
    const dir=b.clone().sub(a)
    const g=new T.CylinderGeometry(top,r,dir.length(),n,1,!caps)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis,dir.normalize()))
    g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
    add(g,m,c)
  }
  function ring(center,r,thick,m,c,n=low?16:25,vertical=false){
    const g=new T.TorusGeometry(r,thick,low?3:5,n)
    if(!vertical)g.rotateX(-PI/2)
    g.translate(center.x,center.y,center.z);add(g,m,c)
  }
  function sweep(path,r,m,c,closed=false,n=path.length-1){
    const line=new T.CatmullRomCurve3(path,closed,'centripetal')
    add(new T.TubeGeometry(line,n,r,low?3:5,closed),m,c)
  }
  function turn(x,z,profile,m,c,n=low?14:24){
    patch(n,profile.length-1,(s,t,i,j)=>{
      const [y,r]=profile[j]
      return v(x+r*cos(s*TAU),y,z+r*sin(s*TAU))
    },m,c,(s,t)=>.75+.25*Math.sqrt(t))
  }
  function box(p,w,h,d,r,m,c,angle=0){
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    g.rotateZ(angle).translate(p.x,p.y,p.z)
    add(g,m,c)
  }
  function shade(x,z,w,d,strength,y=.0021){
    patch(low?6:8,low?5:7,(s,t)=>v(x+(s-.5)*w,y,z+(t-.5)*d),ambient,0xffffff,
      (s,t)=>1-strength*pow(max(0,sin(PI*s)*sin(PI*t)),1.22))
  }
  const ambient=new T.MeshBasicMaterial({name:'Furniture contact shade',vertexColors:true,transparent:true,
    blending:T.MultiplyBlending,side:T.DoubleSide,depthWrite:false,toneMapped:false})
  batches.set(ambient,[])

  function parasol(x,z,deep){
    const count=20,r=deep?1.55:1.48
    const crown=deep?2.625:2.535,edge=crown-.52
    const offset=deep?.064:.017

    shade(x,z,1,1,.62)
    turn(x,z,[[.005,.015],[.005,.31],[.045,.309],[.081,.284],[.082,.059],[.19,.049],[.21,.031]],stone,ivory)
    rod(v(x,.168,z),v(x,crown+.063,z),.028,wood,honey,.023,14)
    for(const y of [.21,.25,1.626,1.726,1.963,crown+.03]){
      rod(v(x,y-.014,z),v(x,y+.012,z),.035,metal,brass,.035,12,true)
    }
    turn(x,z,[[1.71,.044],[1.74,.06],[1.79,.064],[1.8,.045]],wood,honey)
    turn(x,z,[[crown,.05],[crown+.039,.04],[crown+.052,.026],[crown+.081,.04],[crown+.103,.032],[crown+.119,.002]],metal,brass)
    const texture=deep?accent:textile,tone=deep?0xffffff:butter
    const piping=deep?textile:accent
    // Each cloth panel bellies between two ribs. Its inner hem, scallop,
    // bias tape and little pull loop all follow the same three-dimensional seam.
    for(let k=0;k<count;k++){
      const a0=TAU*k/count+offset,a1=TAU*(k+1)/count+offset
      const m=k%2?textile:texture,c=k%2?ivory:tone
      const point=(s,u)=>{
        const a=mix(a0,a1,s)
        const arc=sin(s*PI)
        const b=arc*(.008*sin(3*PI*s+1.25*k)+.0038*sin(6*PI*s+u*7+k)*u*u)
        const radius=r*u*(1.-.017*arc-.005*sin(TAU*s)*sin(PI*u))
        return v(x+radius*cos(a),mix(crown,edge,u)+.104*sin(PI*u)-u*(.031*arc+b),z+radius*sin(a))
      }
      const hem=(s,t)=>{
        const a=mix(a0,a1,s)
        const p=point(s,1)
        const f=t*(sin(PI*s)*(.014*sin(TAU*s+k)+.012*sin(3*PI*s-.7*k))-.004+.008*cos(a*3+offset))
        p.x+=cos(a)*f;p.z+=sin(a)*f
        p.y-=t*(.102+.081*pow(max(0,sin(s*PI)),.74))
        return p
      }
      patch(low?6:10,low?4:6,(s,t)=>point(s,.029+.971*t),m,c,
        (s,t)=>.68+.2*t+.18*sin(PI*s),(s,t)=>[(s-.5)*.48*t,t*r])
      patch(low?6:10,2,(s,t)=>hem(s,t),m,c,(s,t)=>.77+.14*t+.12*sin(PI*s),(s,t)=>[s*.45,t*.17])
      patch(low?6:10,1,(s,t)=>{
        const a=mix(a0,a1,s)
        return hem(s,.936+.069*t).add(v(.002*cos(a),0,.002*sin(a)))
      },piping,ivory)
      // Vent cap sits above an airy bronze frame.
      patch(3,2,(s,t)=>{
        const a=mix(a0,a1,s)
        return v(x+.257*t*cos(a),crown+.042-.058*t*t,z+.257*t*sin(a))
      },m,c)
      // Ivory lockstitch binding along the underside of each outer gore.
      if(!low){
        const rimPath=Array.from({length:8},(_,i)=>point(i/7,1).add(v(0,-.001,0)))
        sweep(rimPath,.0024,textile,ivory,false,7)
      }
      if(k%2===0){
        const joint=point(0,.53)
        joint.y-=.029
        rod(v(x,1.758,z),joint,.011,wood,honey,.009,6)
        const anchor=v(x,crown-.035,z)
        const outer=point(0,1);outer.y-=.011
        rod(anchor,joint,.014,wood,honey,.012,6)
        rod(joint,outer,.013,wood,honey,.009,6)
        rod(outer,outer.clone().add(v(.016*cos(a0),-.022,.016*sin(a0))),.011,metal,brass,.009,6,true)
      }
    }
    // Cord and cleat secured to one side of the pole.
    rod(v(x+.028,1.031,z),v(x+.028,1.138,z),.011,metal,brass)
    sweep([v(x+.035,1.72,z),v(x+.042,1.28,z),v(x+.043,1.08,z),v(x+.071,.965,z),v(x+.096,1.059,z),v(x+.035,1.11,z)],.004,textile,ivory,false,14)
  }

  // Cushions are shaped by cross-section. A welt follows the shoulder,
  // and the cotton has a slight crown, pulling inward around the hinge.
  function cushion(map,L,W,h,m,c,piped=true,indent=0){
    const n=low?24:32,round=.058
    const cut=(s,t,margin=0)=>{
      const rx=L*.5-margin,rz=W*.5-margin
      const side=min(3,Math.floor(4*s)), f=side%2?1-(s*4-side):s*4-side
      const a=PI*min(.5,max(0,f-.25))
      const x=(rx-round)*min(1,4*(1-f))+round*cos(a)
      const z=(rz-round)*min(1,4*f)+round*sin(a)
      return [(side===1||side===2?-1:1)*x,(side>1?-1:1)*z]
    }
    const profile=[[.0,.016],[.012,.004],[h*.44,.0],[h-.016,.002],[h-.004,.012],[h,.026]]
    const wall=(s,j)=>{
      const [height,r]=profile[j],q=cut(s,0,r)
      return map(q[0],height,q[1])
    }
    patch(n,5,(s,t,i,j)=>wall(s,j),m,c,(s,t)=>.66+.34*t,(s,t)=>[s*2*(W+L),t*h])
    patch(n,low?3:5,(s,t)=>{
      const q=cut(s,0,.026)
      const x=q[0]*t,z=q[1]*t
      const sink=indent*Math.exp(-38*(x*x+z*z))
      const wrinkle=.0037*pow(t,3)*(1.-pow(t,6))*(sin(35*x+7*z)+.74*cos(31*z-4*x))
      const pull=.004*pow(t,5)*(1.-t)*sin(40*z+15*x)
      return map(x,h+.022*(1.-t*t)-sink+wrinkle+pull,z)
    },m,c,(s,t)=>1-.10*t*t-.12*pow(t,12),(s,t)=>{
      const p=cut(s,0,.026);return [t*p[0],t*p[1]]
    })
    if(piped){
      patch(n,low?3:5,(s,t)=>{
        const [x,z]=cut(s,0,.0017-.0041*cos(t*TAU))
        return map(x,h-.016+.0041*sin(t*TAU),z)
      },textile,0xe7d9ba,()=>1,(s,t)=>[s*2*(W+L),t*.03])
    }
  }
  function chaise(x,z,tilt,withRoll){
    shade(x+.31,z,2.75,1.18,.49)
    const hinge=v(x,.325,z),p=(u,y,w)=>v(x+u,y,z+w)
    const back=(s,h,w)=>hinge.clone().add(v(-s*cos(tilt)+h*sin(tilt),s*sin(tilt)+h*cos(tilt),w))
    for(const side of [-1,1]){
      const w=.385*side
      // Curved solid teak rails and angled folding support strut.
      const rail=[[-.83,.216,.06],[-.74,.238,.069],[-.47,.27,.069],[.132,.264,.065],
        [.612,.274,.062],[1.17,.222,.064],[1.268,.20,.055]]
      patch(6,4,(s,t,i,j)=>{
        const [u,y,width]=rail[i]
        return p(u,y+(j===0||j===3||j===4?0:width),w+side*(j>1&&j<4?.022:-.022))
      },wood,honey,(s,t)=>.95+.08*s)
      for(const [u,y,h] of [rail[0],rail[6]])box(p(u,y+h*.5,w),.006,h,.043,0,wood,honey)
      box(p(-.52,.132,w),.063,.266,.051,.009,wood,honey,.23)
      box(p(1.043,.126,w),.057,.256,.048,.008,wood,honey,-.19)
      for(const f of [-.49,1.02])shade(x+f,z+w,.2,.105,.64)
      rod(back(.012,-.029,w),back(.841,-.029,w),.022,wood,honey,.02,7)
      rod(p(-.67,.262,w),back(.54,-.022,w),.013,metal,brass,.013,6)
      for(const [u,y] of [[-.67,.273],[.024,.294],[1.064,.252]]){
        rod(p(u,y,w),p(u,y,w+.031*side),.014,metal,brass,.013,8,true)
      }
      const axle=p(-.565,.085,w+.053*side)
      rod(p(-.503,.085,w),axle,.016,metal,brass,.016,6)
      ring(axle,.073,.012,plain,ink,low?10:17,true)
      rod(axle.clone().add(v(0,0,-.013)),axle.clone().add(v(0,0,.013)),.071,wood,honey,.071,12,true)
      rod(axle,axle.clone().add(v(0,0,side*.019)),.021,metal,brass,.017,9,true)
    }
    for(const a of [-.725,-.58,-.24,.03,.34,.72,1.03,1.22]){
      const h=a<1?.27:.23
      box(p(a,h,0),.095,.027,.75,0,wood,0xcc9a68)
    }
    cushion((u,h,w)=>p(u+.676,.325-.045*(u+.1)+h,w),1.204,.798,.115,textile,ivory)
    cushion((u,h,w)=>back(u+.466,h,w),.842,.795,.124,textile,ivory)
    if(withRoll){
      // Buttoned head bolster with two contrasting bands.
      const center=back(.684,.224,0)
      const sections=[[-.287,.004],[-.302,.069],[-.281,.096],[-.249,.10],[-.222,.101],
        [.222,.101],[.249,.10],[.281,.096],[.302,.069],[.287,.004]]
      for(let i=1;i<sections.length;i++){
        const [w1,r1]=sections[i-1], [w2,r2]=sections[i]
        const white=i===4||i===6
        patch(low?12:19,i===5?5:1,(s,t)=>{
          const w=mix(w1,w2,t),radius=mix(r1,r2,t)*(1+.012*sin(7*TAU*s+7*w)+.057*max(0,1.-(w/.211)**2))
          return center.clone().add(v(radius*cos(s*TAU),radius*sin(s*TAU),w))
        },white?textile:accent,white?ivory:0xffffff,
        (s,t)=>.88+.12*sin(s*TAU),(s,t)=>[s*.63,mix(w1,w2,t)])
      }
    }else{
      cushion((u,h,w)=>back(.641+u,.136+h,w),.246,.486,.094,accent,0xffffff,false,.013)
    }
  }

  function terry(x,z){
    // A single continuous folded cloth drapes over the outside of the seat.
    const fall=(s,t)=>{
      const u=.61+s*.522+.031*sin(PI*t)+.03*t
      // Match the crowned seat. Keep the pile itself above even the
      // shallow wrinkles, continuing over the rounded outside shoulder.
      const y=.463-.045*(u-.57)-.015*pow(max(0,u-.675)*1.8,2)
      const angle=PI*.5*min(1,max(0,(t-.526)/.093))
      const end=max(0,t-.619)
      const crease=sin(5*TAU*s+.6*cos(9*t))+.47*cos(7*TAU*s-8*t)
      const height=y+.013+.006*crease+.009*sin(PI*min(1,t*1.9))-.071*(1.-cos(angle))-.792*end+.025*end*sin(TAU*s)
      const lateral=-.198+min(.526,t)*1.042+.084*sin(angle)+end*(.074+.035*crease)
      return v(x+u,height,z+lateral)
    }
    const panels=[0,.049,.083,.526,.62,.87,.895,.934,.954,1]
    for(let i=1;i<panels.length;i++){
      const m=[2,6,8].includes(i)?textile:accent
      const a=panels[i-1],b=panels[i]
      patch(low?12:21,max(1,Math.round((b-a)*(low?20:33))),(s,t)=>fall(s,mix(a,b,t)),m,0xffffff,
        (s,t)=>.91+.07*cos(s*PI*8),(s,t)=>[s*.52,mix(a,b,t)])
    }
    for(let i=1;i<=(low?13:24);i++){
      const a=fall((i-.5)/(low?13:24),1)
      rod(a,a.clone().add(v(.005*sin(34*i),-.024+.004*cos(i),.002)),.0029,textile,ivory,.0014,3)
    }
  }
  function roll(x,z){
    // Soft spiral ends of a rolled ivory bath sheet and two woven bands.
    const y=.496
    const profile=[[-.226,.001],[-.226,.054],[-.217,.067],[-.188,.068],[-.17,.068],
      [-.155,.068],[.155,.068],[.17,.068],[.188,.068],[.217,.067],[.226,.054],[.226,.001]]
    for(let i=1;i<profile.length;i++){
      const [a,r0]=profile[i-1],[b,r1]=profile[i]
      patch(low?12:20,1,(s,t)=>{
        const r=mix(r0,r1,t)+.001*sin(TAU*s*3.)
        return v(x+r*sin(s*TAU),y+r*cos(s*TAU),z+mix(a,b,t))
      },i===4||i===8?accent:textile,ivory)
    }
    for(const side of [-1,1]){
      const spiral=Array.from({length:38},(_,i)=>{
        const a=TAU*2.7*i/37,r=.003+.00134*i
        return v(x+r*cos(a),y+r*sin(a),z+side*.226)
      })
      sweep(spiral,.002,textile,0xd3bb8e,false,38)
    }
  }
  function sunHat(x,z){
    const top=.448
    patch(low?19:31,5,(s,t)=>{
      const r=.082+t*.142
      return v(x+r*cos(s*TAU),top+.024*(1-t)+t*t*(.012+.014*sin(2*s*TAU-.3))-.04*r*cos(s*TAU),z+r*.89*sin(s*TAU))
    },textile,0xf5c475)
    turn(x,z,[[top,.103],[top+.034,.098],[top+.089,.086],[top+.096,.071],[top+.096,.005]],textile,0xedb760)
    turn(x,z,[[top+.025,.101],[top+.052,.096]],plain,ink)
    if(!low)for(const radius of [.123,.158,.194]){
      const path=Array.from({length:26},(_,i)=>{
        const a=TAU*i/26,t=(radius-.082)/.142
        return v(x+radius*cos(a),top+.024*(1-t)+t*t*(.012+.014*sin(2*a-.3))-.04*radius*cos(a),z+radius*.89*sin(a))
      })
      sweep(path,.0013,textile,0xd6a357,true,26)
    }
  }

  function magazine(x,y,z){
    box(v(x,y+.004,z),.187,.008,.238,0,plain,ivory)
    box(v(x,y+.009,z),.19,.002,.24,0,plain,0x236e79)
    box(v(x-.028,y+.0108,z+.041),.128,.001,.109,0,textile,0xffe2ad)
    rod(v(x+.022,y+.011,z-.013),v(x+.022,y+.012,z-.013),.058,plain,0xf3713e,.058,20,true)
    for(let j=0;j<3;j++)box(v(x-.02,y+.0115,z-.102+.007*j),.12-j*.026,.001,.0025,0,plain,ivory)
  }
  function highball(x,y,z,amber){
    const r=.036
    shade(x,z,.118,.11,.56,y+.0018)
    turn(x,z,[[y,.003],[y,.031],[y+.012,.032],[y+.144,r],[y+.145,r-.003],[y+.013,.029]],glass,0xdff8ff,low?10:16)
    turn(x,z,[[y+.014,.028],[y+.106,.032],[y+.107,.001]],drink,amber?0xea8836:0xffc559,low?10:16)
    ring(v(x,y+.145,z),r-.001,.0018,plain,0xe6efe9,low?9:18)
    ring(v(x,y+.005,z),.029,.0025,glass,0xfdfbf5,12)
    for(let i=0;i<3;i++){
      const g=new T.BoxGeometry(.022,.022,.023)
      g.rotateY(1.9*i).rotateX(.23*i).translate(x+.018*cos(i*2.1),y+.107+.005*i,z+.017*sin(i*2.1))
      add(g,ice,0xcde9ec)
    }
    const base=v(x+.006,y+.136,z+.029)
    const top=base.clone().add(v(0,0,.007))
    rod(base,top,.027,drink,0xff8b17,.027,low?11:19,true)
    rod(top,top.clone().add(v(0,0,.001)),.024,drink,0xffcd49,.024,low?11:19,true)
    for(let j=0;j<8;j++){
      const a=j*TAU/8
      rod(top.clone().add(v(0,0,.001)),top.clone().add(v(.023*sin(a),.023*cos(a),.001)),.0009,plain,0xffe8bf,.0006,3)
    }
    rod(v(x-.005,y+.024,z),v(x-.049,y+.196,z-.006),.0027,plain,ivory,.0027,5)
  }
  function table(x,z,can){
    const top=.534
    shade(x,z,.68,.68,.49)
    turn(x,z,[[.002,.02],[.002,.17],[.021,.174],[.038,.166],[.078,.137],[.38,.087],[.445,.11],[.5,.177]],plain,0xfff3da)
    ring(v(x,.021,z),.17,.0038,metal,brass)
    ring(v(x,.444,z),.11,.003,metal,brass)
    turn(x,z,[[top-.038,.004],[top-.038,.284],[top-.027,.315],[top-.004,.315],[top,.31]],stone,ivory,low?21:32)
    const uv=(s,t)=>[.31*t*cos(s*TAU),.31*t*sin(s*TAU)]
    patch(low?21:32,1,(s,t)=>{
      const [u,w]=uv(s,t)
      return v(x+u,top,z+w)
    },stone,ivory,()=>1,uv)
    if(can){
      const px=x-.086,pz=z-.055
      shade(px,pz,.22,.22,.55,top+.0018)
      turn(px,pz,[[top,.013],[top,.064],[top+.022,.075],[top+.16,.075],[top+.19,.061],[top+.243,.038],[top+.278,.038],[top+.286,.044]],glass,0xb5e5ef)
      turn(px,pz,[[top+.014,.067],[top+.147,.068],[top+.15,.004]],drink,0xf39934)
      ring(v(px,top+.286,pz),.043,.002,glass,0xdcf8ff)
      sweep([v(px-.06,top+.188,pz),v(px-.127,top+.203,pz),v(px-.151,top+.163,pz),
        v(px-.138,top+.107,pz),v(px-.068,top+.067,pz)],.006,glass,0xedffff,false,9)
      highball(x+.095,top,z+.091,true)
      highball(x+.128,top,z-.072,false)
    }else{
      magazine(x-.097,top,z-.021)
      highball(x+.119,top,z+.082,true)
      shade(x+.098,z-.1,.196,.181,.56,top+.0018)
      turn(x+.098,z-.1,[[top,.023],[top+.037,.079],[top+.044,.078],[top+.026,.007]],plain,ivory,16)
      ring(v(x+.098,top+.044,z-.1),.078,.0025,plain,0x18455f)
      for(let j=0;j<3;j++){
        const g=new T.SphereGeometry(.032,low?7:10,low?4:6)
        g.scale(.87,1,1.2).translate(x+.098+.034*sin(j*2.1),top+.052,z-.10+.034*cos(j*2.1))
        add(g,drink,j===2?0x94a626:0xffbd1a)
      }
    }
  }

  for(const left of [true,false]){
    origin=v(left?-7.89:7.821,0,left?3.625:4.405)
    yaw=left?-.076:PI+.074
    const d=left?.829:.809
    chaise(-.012,-d,left?.56:.37,left)
    chaise(.096,d,left?.41:.68,!left)
    parasol(-.222,.005,left)
    table(.684,.012,!left)
    if(left){
      sunHat(.788,-d)
      terry(.096,d)
    }else{
      magazine(.676,.458,-d)
      roll(1.058,-d)
      terry(.096,d)
    }
  }
  for(const [mat,parts] of batches){
    if(!parts.length)continue
    const geo=mergeGeometries(parts)
    const mesh=new T.Mesh(geo,mat)
    mesh.name='Terrace • '+mat.name
    mesh.castShadow=!mat.transparent
    mesh.receiveShadow=mat!==ambient
    group.add(mesh)
    for(const part of parts)part.dispose()
  }
  return {setLinen(tint){textile.color.copy(tint)}}
}
